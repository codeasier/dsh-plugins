#!/usr/bin/env node
/**
 * Build a private tarball of the Maple Story theme with the local collection
 * inside it.
 *
 * The published package deliberately carries no Nexon artwork, so a second
 * device has nothing to read until the folder is copied over. This script packs
 * the collection into the tarball under `assets/collection` and points the
 * bundle patch at `collectionRoot: bundled`, which makes that one tarball an
 * offline install. The result is private: do not publish it to npm, do not
 * commit it, and do not hand it out to third parties.
 *
 * Usage:
 *   node scripts/pack-collection.mjs
 *   node scripts/pack-collection.mjs --source ~/Games/MapleStory_Collection
 *   node scripts/pack-collection.mjs --out /tmp --no-build
 *
 * Install the result on another device with:
 *   dsh plugin --profile <profile> add <tarball>
 */

import { execFileSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { ROOT, readPackages, run } from './lib/workspace.mjs'

const PACKAGE = '@codeasier/dsh-plugin-maple-story-theme'
const BUNDLED_FOLDER = 'assets/collection'
const DEFAULT_OUT = join(ROOT, '.pack')

const parsed = parseArgs(process.argv.slice(2))
const pkg = readPackages().find((entry) => entry.name === PACKAGE)
if (pkg === undefined) fail(`cannot find ${PACKAGE} in packages/`)
const source = resolve(expandHome(parsed.source))
if (!existsSync(source)) {
  fail(
    `collection folder not found: ${source}\nPass --source <dir> if it lives elsewhere; the plugin's collectionRoot does not matter here.`,
  )
}
const outDir = resolve(expandHome(parsed.out ?? DEFAULT_OUT))
mkdirSync(outDir, { recursive: true })

if (!parsed.noBuild) {
  console.log('\nBuilding workspace packages...')
  run('pnpm', ['build'])
}

const stagingRoot = mkdtempSync(join(tmpdir(), 'dsh-collection-pack-'))
try {
  // Start from a normal pack so the private tarball differs from a release only
  // by the collection folder and the patch config.
  const releaseDir = join(stagingRoot, 'release')
  const stageDir = join(stagingRoot, 'package')
  mkdirSync(releaseDir, { recursive: true })
  mkdirSync(stageDir, { recursive: true })
  console.log(`\nPacking ${PACKAGE} without the collection...`)
  execFileSync('pnpm', ['pack', '--pack-destination', releaseDir], {
    cwd: pkg.dir,
    stdio: 'inherit',
  })
  const releaseTarball = singleTarball(releaseDir)
  execFileSync('tar', ['-xzf', releaseTarball, '-C', stageDir, '--strip-components', '1'], {
    stdio: 'inherit',
  })

  console.log(`\nCopying ${source} into ${BUNDLED_FOLDER}...`)
  const bundled = join(stageDir, BUNDLED_FOLDER)
  cpSync(source, bundled, { recursive: true, dereference: true })
  const copied = countFiles(bundled)
  if (copied === 0) fail(`no files copied from ${source}`)

  // Include the new folder; the Host falls back to it when the home folder is
  // absent, so the installed tarball needs no config at all.
  const manifestPath = join(stageDir, 'package.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  manifest.files = [...new Set([...(manifest.files ?? []), BUNDLED_FOLDER])]
  manifest.description = `${manifest.description} Private build with the local collection.`
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)

  const before = new Set(readdirSync(outDir).filter((name) => name.endsWith('.tgz')))
  console.log(`\nPacking the tarball with ${copied} collection files...`)
  execFileSync('npm', ['pack', '--pack-destination', outDir], { cwd: stageDir, stdio: 'inherit' })
  const created = readdirSync(outDir)
    .filter((name) => name.endsWith('.tgz') && !before.has(name))
    .map((name) => join(outDir, name))
  const tarball = created[0] ?? newestTarball(outDir)
  if (tarball === undefined) fail('npm pack produced no tarball')

  const files = tarballFiles(tarball)
  const assets = files.filter((file) => file.startsWith(`package/${BUNDLED_FOLDER}/`))
  if (assets.length !== copied) {
    fail(`tarball holds ${assets.length} collection files, expected ${copied}`)
  }
  if (!files.includes('package/cordis.patch.yml')) fail('tarball has no bundle patch')

  console.log(`
Private tarball ready:
  ${tarball}
  ${formatBytes(statSync(tarball).size)} · ${assets.length} collection files

Install it on the other device:
  dsh plugin --profile <profile> add "${tarball}"

Keep it private: the collection is © NEXON Korea / MapleStory and is for personal
fan use. Do not publish this tarball to npm, commit it, or redistribute it.
`)
} finally {
  rmSync(stagingRoot, { recursive: true, force: true })
}

/** Parse command-line options. */
function parseArgs(argv) {
  const result = {
    source: join(homedir(), 'MapleStory_Collection'),
    out: undefined,
    noBuild: false,
  }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--source') {
      const value = argv[index + 1]
      if (value === undefined) fail('--source needs a directory')
      result.source = value
      index += 1
    } else if (arg === '--out') {
      const value = argv[index + 1]
      if (value === undefined) fail('--out needs a directory')
      result.out = value
      index += 1
    } else if (arg === '--no-build') result.noBuild = true
    else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node scripts/pack-collection.mjs [--source <dir>] [--out <dir>] [--no-build]',
      )
      process.exit(0)
    } else fail(`unknown argument: ${arg}`)
  }
  return result
}

/** Expand a leading `~` the way the plugin's configuration does. */
function expandHome(value) {
  if (value === '~') return homedir()
  if (value.startsWith('~/') || value.startsWith('~\\')) return join(homedir(), value.slice(2))
  return value
}

/** The only tarball a directory holds, or a failure. */
function singleTarball(directory) {
  const names = readdirSync(directory).filter((name) => name.endsWith('.tgz'))
  if (names.length !== 1) fail(`expected one tarball in ${directory}, found ${names.length}`)
  return join(directory, names[0])
}

/** Most recently written tarball, used when the packed name cannot be predicted. */
function newestTarball(directory) {
  const names = readdirSync(directory)
    .filter((name) => name.endsWith('.tgz'))
    .map((name) => join(directory, name))
    .sort((left, right) => statSync(right).mtimeMs - statSync(left).mtimeMs)
  return names[0]
}

/** Every file below a directory, skipping dotfiles npm never packs. */
function countFiles(directory) {
  let total = 0
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    if (entry.isDirectory()) total += countFiles(join(directory, entry.name))
    else total += 1
  }
  return total
}

/** File names inside a tarball. */
function tarballFiles(tarball) {
  const output = execFileSync('tar', ['-tzf', tarball], { encoding: 'utf8' })
  return output.split('\n').filter(Boolean)
}

/** Human byte size. */
function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`
}

/** Fail with a readable message. */
function fail(message) {
  console.error(`\npack-collection: ${message}\n`)
  process.exit(1)
}
