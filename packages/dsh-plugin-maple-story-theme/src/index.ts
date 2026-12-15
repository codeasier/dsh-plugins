/**
 * Maple Story Theme — Host half.
 *
 * The browser half owns the palette, the settings page, and the character
 * marks. This Host half exists so the theme can use the user's local
 * `~/MapleStory_Collection` without copying any copyrighted artwork into the
 * package: it serves a small manifest of the collection and the requested
 * image bytes through authenticated Fetch routes.
 *
 * Only image files below known collection folders are reachable; every path is
 * resolved and realpath-checked so a request cannot escape the collection root.
 *
 * @module @codeasier/dsh-plugin-maple-story-theme
 */

import type { Dirent } from 'node:fs'
import { existsSync } from 'node:fs'
import type { FileHandle } from 'node:fs/promises'
import { open, readdir, readFile, realpath, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'

/** Stable Loader identity; keep it equal to the patch row id. */
export const name = 'maple-story-theme'

/** Exact route the browser half fetches for the curated collection index. */
export const MANIFEST_ROUTE = '/api/maple-story-theme/manifest'

/** Exact route the browser half fetches for one collection image. */
export const ASSET_ROUTE = '/api/maple-story-theme/asset'

/** Largest image the asset route will serve (bytes). */
const MAX_ASSET_BYTES = 16 * 1024 * 1024

/** Package directory, the base a private build may carry the collection under. */
const PACKAGE_ROOT = fileURLToPath(new URL('..', import.meta.url))

/** Folder inside a private build that holds a bundled collection. */
const BUNDLED_FOLDER = join('assets', 'collection')

// Keep in sync with the browser's saved-preference migration, including unlabelled art.
const SEQUEL_ASSET =
  /(?:^|[/_. -])(?:maple[ _-]*story|冒险岛|楓之谷|메이플스토리|ms)[ _-]*2(?=$|[/_. -])|(?:^|\/)(?:dbac42187c|maplestory-on-white-5oeezbrnpqfsv8s8|maplestory-poster-logo-qx429js6ue8xvkwr)\./i

/** Bytes read from the front of a file to learn its natural size. */
const HEADER_BYTES = 64 * 1024

/** Image extensions accepted by the asset route. */
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp'])

/**
 * Folders the manifest reads and the asset route serves, relative to the root.
 *
 * `sprites/png/` and `heroes/sprites/` stay because the browser half has
 * persisted user choices that point at them.
 */
const ALLOWED_PREFIXES = [
  'sprites/monsters/',
  'sprites/bosses/',
  'sprites/png/',
  'heroes/sprites/',
  'thumbs/maps/',
  'maps/',
  'thumbs/wallpapers_desktop/',
  'wallpapers/desktop/',
] as const

/** One manifest category spec. */
interface CategorySpec {
  /** Category id the client localizes. */
  readonly id: string
  /** Folder below the collection root holding the display images. */
  readonly dir: string
  /** File extensions accepted for the category. */
  readonly extensions: readonly string[]
  /** Folder holding the full-size original for a thumbnail, if any. */
  readonly full?: string
  /** Display-name derivation; defaults to {@link prettyName}. */
  readonly namer?: (stem: string) => string
}

/** Categories offered by the collection gallery, in display order. */
const CATEGORY_SPECS: readonly CategorySpec[] = [
  { id: 'monsters', dir: 'sprites/monsters', extensions: ['.gif'] },
  { id: 'bosses', dir: 'sprites/bosses', extensions: ['.gif'] },
  { id: 'heroes', dir: 'heroes/sprites', extensions: ['.gif', '.png'] },
  { id: 'stills', dir: 'sprites/png', extensions: ['.png'] },
  { id: 'maps', dir: 'thumbs/maps', extensions: ['.jpg', '.jpeg', '.png', '.webp'], full: 'maps' },
  {
    id: 'wallpapers',
    dir: 'thumbs/wallpapers_desktop',
    extensions: ['.jpg', '.jpeg', '.png', '.webp'],
    full: 'wallpapers/desktop',
    namer: prettyWallpaper,
  },
]

/** One collection item sent to the browser. */
export interface CollectionItem {
  /** Collection-relative path of the display image. */
  readonly id: string
  /** Human-readable name derived from the file name. */
  readonly name: string
  /** Full-size original for a thumbnail, when it exists. */
  readonly full?: string
  /** Natural pixel width of `id`; 0 when unknown. */
  readonly width: number
  /** Natural pixel height of `id`; 0 when unknown. */
  readonly height: number
  /** File size of `id` in bytes. */
  readonly bytes: number
  /** Animation frame count of `id`: 1 for a still, 0 when unknown. */
  readonly frames: number
  /** True when `id` has more than one frame. */
  readonly animated: boolean
  /** Natural pixel width of `full`; 0 when unknown. Only when `full` exists. */
  readonly fullWidth?: number
  /** Natural pixel height of `full`; 0 when unknown. Only when `full` exists. */
  readonly fullHeight?: number
  /** File size of `full` in bytes. Only when `full` exists. */
  readonly fullBytes?: number
}

/** One collection category sent to the browser. */
export interface CollectionCategory {
  /** Category id. */
  readonly id: string
  /** Items in stable name order. */
  readonly items: readonly CollectionItem[]
}

/** Manifest response body. */
export interface CollectionManifest {
  /** Manifest schema version. */
  readonly version: 2
  /** True when at least one category has items. */
  readonly available: boolean
  /** Configured root, as shown to the user. */
  readonly root: string
  /** Discovered categories with at least one item. */
  readonly categories: readonly CollectionCategory[]
}

/** Tunables for the collection reader. */
export interface Config {
  /** Directory holding the MapleStory collection; `bundled` reads the copy
   * inside a private build. */
  collectionRoot: string
}

/** Schema for {@link Config}. */
export const Config: z<Config> = z.object({
  collectionRoot: z
    .string()
    .default('~/MapleStory_Collection')
    .description(
      'Directory holding the local MapleStory collection, or `bundled` for the copy shipped inside a private build.',
    ),
})

/** The subset of the Host Connection service this plugin needs. */
interface ConnectionFetchService {
  register(route: {
    readonly path: string
    readonly methods: readonly ('GET' | 'HEAD' | 'POST')[]
    readonly requestBody: 'buffered' | 'streaming'
    readonly fetch: (request: Request) => Promise<Response>
  }): () => Promise<void>
}

/** The Host Connection service face used here. */
interface ConnectionService {
  readonly fetch?: ConnectionFetchService
}

/**
 * Register the collection routes.
 *
 * `ctx.inject` waits for the Connection service, so a Host profile without the
 * Web transport simply never exposes the routes; the browser half then falls
 * back to its built-in cast.
 *
 * @param ctx - the plugin context.
 * @param config - validated settings from the patch row.
 */
export function apply(ctx: Context, config: Config): void {
  ctx.inject(['connection'], (scope) => {
    const connection = scope.get('connection') as ConnectionService | undefined
    if (connection?.fetch === undefined) return
    const fetch = connection.fetch
    scope.effect(() => {
      const disposeManifest = fetch.register({
        path: MANIFEST_ROUTE,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: async () => {
          try {
            return Response.json(await buildManifest(config.collectionRoot))
          } catch (error) {
            return Response.json(
              { error: `maple-story-theme: ${errorMessage(error)}` },
              { status: 500 },
            )
          }
        },
      })
      const disposeAsset = fetch.register({
        path: ASSET_ROUTE,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: async (request) => serveAsset(request, config.collectionRoot),
      })
      return () => {
        void disposeManifest()
        void disposeAsset()
      }
    }, 'maple-story-theme: collection routes')
  })
}

/**
 * Expand `~`, then resolve a configured collection root. `bundled` names the
 * copy a private build carries, so a device can run the theme with the
 * collection inside the package and nothing in its home folder.
 * @param setting - configured path, `bundled`, or `''` for the default.
 * @param base - package directory the bundled copy hangs off; tests override it.
 * @returns absolute path.
 */
export function expandRoot(setting: string, base: string = PACKAGE_ROOT): string {
  const value = setting.trim() === '' ? '~/MapleStory_Collection' : setting.trim()
  if (value === 'bundled') return join(base, BUNDLED_FOLDER)
  // A private build carries the collection inside the package; when the home
  // folder is absent, read that copy instead of reporting an empty collection.
  if (value === '~/MapleStory_Collection' || value === '~\\MapleStory_Collection') {
    const home = join(homedir(), 'MapleStory_Collection')
    if (existsSync(home)) return home
    const bundled = join(base, BUNDLED_FOLDER)
    return existsSync(bundled) ? bundled : home
  }
  if (value === '~') return homedir()
  if (value.startsWith('~/') || value.startsWith('~\\')) return join(homedir(), value.slice(2))
  return resolve(value)
}

/**
 * Build the collection manifest from the local directory.
 *
 * Every file is measured from its own header (see the image header parsers
 * below); a file that cannot be read or parsed is listed with 0 values rather
 * than dropped or thrown.
 *
 * @param setting - configured collection root.
 * @param base - package directory the bundled copy hangs off; tests override it.
 * @returns the manifest, with no categories when the root is absent.
 */
export async function buildManifest(
  setting: string,
  base: string = PACKAGE_ROOT,
): Promise<CollectionManifest> {
  const root = expandRoot(setting, base)
  const categories: CollectionCategory[] = []
  for (const spec of CATEGORY_SPECS) {
    const dir = join(root, spec.dir)
    let entries: Dirent[] = []
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch {
      continue
    }
    const items: CollectionItem[] = []
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isFile() || SEQUEL_ASSET.test(entry.name)) continue
      const extension = extname(entry.name).toLowerCase()
      if (!spec.extensions.includes(extension)) continue
      const stem = entry.name.slice(0, -extension.length)
      const id = `${spec.dir}/${entry.name}`
      const measured = await measureImage(join(root, id))
      const item: CollectionItem = {
        id,
        name: (spec.namer ?? prettyName)(stem),
        width: measured.width,
        height: measured.height,
        bytes: measured.bytes,
        frames: measured.frames,
        animated: measured.frames > 1,
      }
      const full =
        spec.full === undefined ? undefined : await findFull(root, spec.full, stem, extension)
      if (full === undefined) {
        items.push(item)
        continue
      }
      const original = await measureOriginal(join(root, full))
      items.push({
        ...item,
        full,
        fullWidth: original.width,
        fullHeight: original.height,
        fullBytes: original.bytes,
      })
    }
    if (items.length > 0) categories.push({ id: spec.id, items })
  }
  return {
    version: 2,
    available: categories.length > 0,
    root: setting,
    categories,
  }
}

/**
 * Resolve one collection-relative image path to a real file inside the root.
 *
 * Rejects absolute paths, empty or `.`/`..` segments, backslashes, unknown
 * folders, non-image extensions, files outside the real root, and oversized
 * files. Returning a realpath means a symlink pointing outside the collection
 * cannot escape.
 *
 * @param setting - configured collection root.
 * @param relative - `path` query parameter.
 * @param base - package directory the bundled copy hangs off; tests override it.
 * @returns absolute real file path, or undefined when the request is invalid.
 */
export async function resolveAsset(
  setting: string,
  relative: string,
  base: string = PACKAGE_ROOT,
): Promise<string | undefined> {
  if (
    SEQUEL_ASSET.test(relative) ||
    relative === '' ||
    relative.includes('\0') ||
    relative.startsWith('/')
  )
    return undefined
  if (relative.includes('\\')) return undefined
  if (!ALLOWED_PREFIXES.some((prefix) => relative.startsWith(prefix))) return undefined
  if (!IMAGE_EXTENSIONS.has(extname(relative).toLowerCase())) return undefined
  const segments = relative.split('/')
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
    return undefined
  }
  const root = expandRoot(setting, base)
  const candidate = resolve(root, ...segments)
  try {
    const realRoot = await realpath(root)
    const realFile = await realpath(candidate)
    if (realFile !== realRoot && !realFile.startsWith(`${realRoot}${sep}`)) return undefined
    if (SEQUEL_ASSET.test(realFile.slice(realRoot.length))) return undefined
    const info = await stat(realFile)
    if (!info.isFile() || info.size > MAX_ASSET_BYTES) return undefined
    return realFile
  } catch {
    return undefined
  }
}

/**
 * Serve one image from the collection, or a 404 for an invalid path.
 * @param request - the authenticated Fetch request.
 * @param setting - configured collection root.
 * @param base - package directory the bundled copy hangs off; tests override it.
 * @returns image response with a private cache header.
 */
export async function serveAsset(
  request: Request,
  setting: string,
  base: string = PACKAGE_ROOT,
): Promise<Response> {
  const url = new URL(request.url)
  const relative = url.searchParams.get('path') ?? ''
  const file = await resolveAsset(setting, relative, base)
  if (file === undefined) return new Response('not found', { status: 404 })
  try {
    const bytes = await readFile(file)
    return new Response(new Uint8Array(bytes), {
      headers: {
        'content-type': contentType(file),
        'content-length': String(bytes.byteLength),
        'cache-control': 'private, max-age=3600',
      },
    })
  } catch {
    return new Response('not found', { status: 404 })
  }
}

/** Preferred content type by file extension. */
function contentType(file: string): string {
  switch (extname(file).toLowerCase()) {
    case '.png':
      return 'image/png'
    case '.gif':
      return 'image/gif'
    case '.webp':
      return 'image/webp'
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg'
    default:
      return 'application/octet-stream'
  }
}

/** Find the full-size original for a thumbnail stem, trying each image extension. */
async function findFull(
  root: string,
  directory: string,
  stem: string,
  preferred: string,
): Promise<string | undefined> {
  const extensions = [preferred, '.jpg', '.jpeg', '.png', '.webp']
  for (const extension of extensions) {
    const relative = `${directory}/${stem}${extension}`
    if (await isFile(join(root, relative))) return relative
  }
  return undefined
}

// Image headers.
//
// The manifest reports natural sizes and animation frame counts. A size comes
// from the leading bytes of a file, so a multi-megabyte wallpaper costs one
// small read. The format is decided by magic bytes, never by the file name,
// because some sprites named `.gif` hold PNG data. A parser returns 0 for a
// value it cannot establish and never throws.

/** Natural pixel size of an image. */
interface ImageSize {
  readonly width: number
  readonly height: number
}

/** Natural pixel size and animation frame count of an image. */
interface ImageInfo extends ImageSize {
  readonly frames: number
}

/** Image formats recognized by their magic bytes. */
type ImageFormat = 'png' | 'gif' | 'jpeg' | 'webp'

/** Size of an image whose header could not be read. */
const UNKNOWN_SIZE: ImageSize = { width: 0, height: 0 }

/** Size and frame count of an image whose header could not be read. */
const UNKNOWN_INFO: ImageInfo = { width: 0, height: 0, frames: 0 }

/** Size, natural dimensions and frame count of one manifest image. */
interface Measured extends ImageInfo {
  readonly bytes: number
}

/** Measurements of a file that could not be read. */
const UNKNOWN_MEASURED: Measured = { bytes: 0, width: 0, height: 0, frames: 0 }

/** PNG signature: 89 50 4E 47 0D 0A 1A 0A. */
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/** The byte at `offset`, or 0 when the buffer ends before it. */
function at(bytes: Uint8Array, offset: number): number {
  return bytes[offset] ?? 0
}

/** True when `bytes` begins with `prefix`. */
function startsWith(bytes: Uint8Array, prefix: readonly number[]): boolean {
  return bytes.length >= prefix.length && prefix.every((byte, index) => at(bytes, index) === byte)
}

/** True when `bytes` holds the ASCII text `text` at `offset`. */
function hasTag(bytes: Uint8Array, offset: number, text: string): boolean {
  if (bytes.length < offset + text.length) return false
  for (let index = 0; index < text.length; index += 1) {
    if (at(bytes, offset + index) !== text.charCodeAt(index)) return false
  }
  return true
}

/** Big-endian uint16 at `offset`. */
function uint16be(bytes: Uint8Array, offset: number): number {
  return (at(bytes, offset) << 8) | at(bytes, offset + 1)
}

/** Little-endian uint16 at `offset`. */
function uint16le(bytes: Uint8Array, offset: number): number {
  return at(bytes, offset) | (at(bytes, offset + 1) << 8)
}

/** Little-endian uint24 at `offset`. */
function uint24le(bytes: Uint8Array, offset: number): number {
  return at(bytes, offset) | (at(bytes, offset + 1) << 8) | (at(bytes, offset + 2) << 16)
}

/** Big-endian uint32 at `offset`. */
function uint32be(bytes: Uint8Array, offset: number): number {
  return at(bytes, offset) * 0x1000000 + uint16be(bytes, offset + 2)
}

/** Little-endian uint32 at `offset`. */
function uint32le(bytes: Uint8Array, offset: number): number {
  return (
    (at(bytes, offset) |
      (at(bytes, offset + 1) << 8) |
      (at(bytes, offset + 2) << 16) |
      (at(bytes, offset + 3) << 24)) >>>
    0
  )
}

/** Format of an image from its magic bytes, or undefined when unrecognized. */
function imageFormat(bytes: Uint8Array): ImageFormat | undefined {
  if (startsWith(bytes, PNG_SIGNATURE)) return 'png'
  if (hasTag(bytes, 0, 'GIF87a') || hasTag(bytes, 0, 'GIF89a')) return 'gif'
  if (at(bytes, 0) === 0xff && at(bytes, 1) === 0xd8) return 'jpeg'
  if (hasTag(bytes, 0, 'RIFF') && hasTag(bytes, 8, 'WEBP')) return 'webp'
  return undefined
}

/** PNG: IHDR width and height, big-endian uint32 at offsets 16 and 20. */
function pngSize(bytes: Uint8Array): ImageSize {
  if (bytes.length < 24 || !hasTag(bytes, 12, 'IHDR')) return UNKNOWN_SIZE
  return { width: uint32be(bytes, 16), height: uint32be(bytes, 20) }
}

/** GIF: logical screen width and height, little-endian uint16 at offsets 6 and 8. */
function gifSize(bytes: Uint8Array): ImageSize {
  if (bytes.length < 13) return UNKNOWN_SIZE
  return { width: uint16le(bytes, 6), height: uint16le(bytes, 8) }
}

/**
 * JPEG markers that carry the frame size: 0xC0-0xCF except DHT (0xC4),
 * JPG (0xC8) and DAC (0xCC).
 */
function isJpegFrameMarker(marker: number): boolean {
  return marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
}

/**
 * JPEG: the first frame header (SOF) marker in the segment chain.
 *
 * Height is the big-endian uint16 five bytes after the marker's 0xFF byte and
 * width the one at seven. Returns 0/0 when the chain ends, or runs off the
 * bytes read, before any frame header: the scan (SOS) and the end of image
 * (EOI) can never follow one.
 */
function jpegSize(bytes: Uint8Array): ImageSize {
  let offset = 2 // after SOI
  while (offset < bytes.length) {
    if (at(bytes, offset) !== 0xff) return UNKNOWN_SIZE
    let marker = offset + 1
    while (at(bytes, marker) === 0xff) marker += 1 // fill bytes
    if (marker >= bytes.length) return UNKNOWN_SIZE
    const code = at(bytes, marker)
    if (isJpegFrameMarker(code)) {
      // FF Cx, length (2), sample precision (1), height (2), width (2).
      if (marker + 8 > bytes.length) return UNKNOWN_SIZE
      return { width: uint16be(bytes, marker + 6), height: uint16be(bytes, marker + 4) }
    }
    if (code === 0xda || code === 0xd9 || code === 0x00) return UNKNOWN_SIZE
    if (code === 0xd8 || code === 0x01 || (code >= 0xd0 && code <= 0xd7)) {
      offset = marker + 1 // standalone marker without a payload
      continue
    }
    if (marker + 4 > bytes.length) return UNKNOWN_SIZE
    const length = uint16be(bytes, marker + 1)
    if (length < 2) return UNKNOWN_SIZE
    offset = marker + 1 + length
  }
  return UNKNOWN_SIZE
}

/** WebP: the canvas size from the VP8X, VP8L or VP8 chunk. */
function webpSize(bytes: Uint8Array): ImageSize {
  if (hasTag(bytes, 12, 'VP8X')) {
    // 24-bit width-1 at offset 24, height-1 at offset 27.
    if (bytes.length < 30) return UNKNOWN_SIZE
    return { width: uint24le(bytes, 24) + 1, height: uint24le(bytes, 27) + 1 }
  }
  if (hasTag(bytes, 12, 'VP8L')) {
    // Signature 0x2F at offset 20, then 14-bit width-1 and height-1 packed
    // least-significant bit first into the four bytes at offset 21.
    if (bytes.length < 25 || at(bytes, 20) !== 0x2f) return UNKNOWN_SIZE
    const packed = uint32le(bytes, 21)
    return { width: (packed & 0x3fff) + 1, height: ((packed >>> 14) & 0x3fff) + 1 }
  }
  if (hasTag(bytes, 12, 'VP8 ')) {
    // Frame tag (3 bytes), start code 9D 01 2A, then 14-bit width-1 and
    // height-1 at offsets 26 and 28.
    if (
      bytes.length < 30 ||
      at(bytes, 23) !== 0x9d ||
      at(bytes, 24) !== 0x01 ||
      at(bytes, 25) !== 0x2a
    ) {
      return UNKNOWN_SIZE
    }
    return { width: (uint16le(bytes, 26) & 0x3fff) + 1, height: (uint16le(bytes, 28) & 0x3fff) + 1 }
  }
  return UNKNOWN_SIZE
}

/**
 * Natural size of an image from its leading bytes.
 * @param bytes - the front of the file.
 * @returns the size, or 0/0 when the format or its header is not recognized.
 */
function imageSize(bytes: Uint8Array): ImageSize {
  const format = imageFormat(bytes)
  const size =
    format === 'png'
      ? pngSize(bytes)
      : format === 'gif'
        ? gifSize(bytes)
        : format === 'jpeg'
          ? jpegSize(bytes)
          : format === 'webp'
            ? webpSize(bytes)
            : UNKNOWN_SIZE
  return size.width > 0 && size.height > 0 ? size : UNKNOWN_SIZE
}

/** Colour-table size in bytes declared by a GIF packed field. */
function gifColorTableBytes(packed: number): number {
  return (packed & 0x80) === 0 ? 0 : 3 * (1 << ((packed & 0x07) + 1))
}

/** Offset just past the sub-block chain starting at `offset`, or undefined. */
function skipGifSubBlocks(bytes: Uint8Array, offset: number): number | undefined {
  let cursor = offset
  while (cursor < bytes.length) {
    const length = at(bytes, cursor)
    cursor += 1 + length
    if (length === 0) return cursor
  }
  return undefined
}

/**
 * Count the image descriptors in a whole GIF.
 *
 * Walks the blocks after the 13-byte header and the global colour table it
 * declares: an extension is a label byte plus sub-blocks; an image descriptor
 * is its introducer plus nine bytes, an optional local colour table, the LZW
 * minimum-code-size byte and sub-blocks; the trailer ends the file. Returns 0
 * (unknown) when the walk runs off the end or meets a block it does not know.
 */
function countGifFrames(bytes: Uint8Array): number {
  if (bytes.length < 13) return 0
  // The logical screen descriptor's packed field is byte 10 of the header.
  let offset = 13 + gifColorTableBytes(at(bytes, 10))
  let frames = 0
  while (offset < bytes.length) {
    const introducer = at(bytes, offset)
    if (introducer === 0x3b) return frames
    if (introducer === 0x21) {
      offset += 2 // extension introducer and label
    } else if (introducer === 0x2c) {
      // The introducer and nine bytes, an optional local colour table, then
      // the LZW minimum-code-size byte.
      if (offset + 10 > bytes.length) return 0
      offset += 10 + gifColorTableBytes(at(bytes, offset + 9)) + 1
      frames += 1
    } else {
      return 0
    }
    const end = skipGifSubBlocks(bytes, offset)
    if (end === undefined) return 0
    offset = end
  }
  return 0 // ran off the end without a trailer
}

/**
 * Read at most `limit` bytes from the front of a file.
 * @param path - absolute file path.
 * @param limit - largest number of bytes to read.
 * @returns the bytes read, or undefined when the file cannot be read.
 */
async function readPrefix(path: string, limit: number): Promise<Uint8Array | undefined> {
  if (limit <= 0) return new Uint8Array(0)
  let handle: FileHandle | undefined
  try {
    handle = await open(path, 'r')
    const buffer = new Uint8Array(limit)
    let total = 0
    while (total < limit) {
      const { bytesRead } = await handle.read(buffer, total, limit - total, total)
      if (bytesRead === 0) break
      total += bytesRead
    }
    return buffer.subarray(0, total)
  } catch {
    return undefined
  } finally {
    if (handle !== undefined) await handle.close().catch(() => undefined)
  }
}

/**
 * Measure one image file for the manifest.
 *
 * The natural size needs only the first {@link HEADER_BYTES}. Counting the
 * frames of a GIF needs the whole file, bounded by {@link MAX_ASSET_BYTES}; a
 * larger file reports 0 frames.
 *
 * @param path - absolute file path.
 * @param size - file size in bytes, from `stat`.
 * @returns the size and frame count; 0 values when the file cannot be read.
 */
async function probeImage(path: string, size: number): Promise<ImageInfo> {
  const head = await readPrefix(path, HEADER_BYTES)
  if (head === undefined) return UNKNOWN_INFO
  const { width, height } = imageSize(head)
  if (width === 0 || height === 0) return UNKNOWN_INFO
  if (imageFormat(head) !== 'gif') return { width, height, frames: 1 }
  if (size > MAX_ASSET_BYTES) return { width, height, frames: 0 }
  const whole = size <= HEADER_BYTES ? head : await readPrefix(path, size)
  return { width, height, frames: whole === undefined ? 0 : countGifFrames(whole) }
}

/** Measure one manifest image; every failure reads as 0 rather than throwing. */
async function measureImage(path: string): Promise<Measured> {
  try {
    const info = await stat(path)
    if (!info.isFile()) return UNKNOWN_MEASURED
    return { bytes: info.size, ...(await probeImage(path, info.size)) }
  } catch {
    return UNKNOWN_MEASURED
  }
}

/** Measure one full-size original: byte size and natural dimensions. */
async function measureOriginal(path: string): Promise<ImageSize & { bytes: number }> {
  try {
    const info = await stat(path)
    if (!info.isFile()) return { bytes: 0, ...UNKNOWN_SIZE }
    const head = await readPrefix(path, HEADER_BYTES)
    return { bytes: info.size, ...(head === undefined ? UNKNOWN_SIZE : imageSize(head)) }
  } catch {
    return { bytes: 0, ...UNKNOWN_SIZE }
  }
}

/** Words that stay lowercase inside a title. */
const SMALL_WORDS = new Set(['and', 'of', 'the', 'in', 'on'])

/** Release and stock-export words that carry no meaning in a wallpaper name. */
const WALLPAPER_NOISE = new Set([
  'maplestory',
  'maple',
  'story',
  'official',
  'fandom',
  'wallpaper',
  'wallpapers',
  'desktop',
  'thumbnail',
  'thumb',
  'preview',
])

/** True when `path` is a regular file. */
async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

/** Convert a file stem into a short display name. */
export function prettyName(stem: string): string {
  const words = stem
    .replace(/^\d+_/u, '')
    .replace(/_\d+$/u, '')
    .split('_')
    .filter((word) => word !== '')
  return words
    .map((word, index) => {
      const lower = word.toLowerCase()
      if (index > 0 && SMALL_WORDS.has(lower)) return lower
      return lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join(' ')
}

/**
 * Turn a wallpaper file stem into a readable title. Community wallpapers carry
 * descriptive slugs (`green-trees-maplestory-abc123`); official and scraped
 * wallpapers often carry only a hash, which becomes `Wallpaper <hash>`.
 */
export function prettyWallpaper(stem: string): string {
  const tokens = stem
    .toLowerCase()
    .replace(/_/gu, '-')
    .split('-')
    .filter((token) => token !== '')
  const kept: string[] = []
  for (const token of tokens) {
    if (WALLPAPER_NOISE.has(token)) continue
    if (/^\d{3,4}x\d{3,4}$/u.test(token)) continue
    // Download-service hashes: long runs that mix letters and digits, or hex.
    if (token.length >= 8 && /[a-z]/u.test(token) && /\d/u.test(token)) continue
    if (/^[a-f0-9]{6,}$/u.test(token)) continue
    kept.push(token)
  }
  const words = kept.filter((token) => /[a-z]/u.test(token))
  if (words.length === 0) {
    // Artwork that is only a release number ("maplestory-2-<hash>").
    const numbers = kept.filter((token) => /^\d{1,2}$/u.test(token))
    if (numbers.length > 0) return `MapleStory ${numbers.join('.')}`
    return `Wallpaper ${stem
      .replace(/[^a-z0-9]/giu, '')
      .slice(0, 8)
      .toUpperCase()}`
  }
  return words
    .map((word, index) => {
      const lower = word.toLowerCase()
      if (index > 0 && SMALL_WORDS.has(lower)) return lower
      return lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join(' ')
}

/** Readable message from an unknown error. */
function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
