import { mkdir, mkdtemp, open, rm, symlink, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import type { Context } from '@deepseek-ai/cordis'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  ASSET_ROUTE,
  apply,
  buildManifest,
  type CollectionItem,
  expandRoot,
  MANIFEST_ROUTE,
  name,
  prettyName,
  prettyWallpaper,
  resolveAsset,
  serveAsset,
} from './index.js'

interface RegisteredRoute {
  path: string
  methods: readonly string[]
  requestBody: string
  fetch: (request: Request) => Promise<Response>
}

/** Same cap as the asset route; a GIF above it is not counted. */
const MAX_ASSET_BYTES = 16 * 1024 * 1024

/** Bytes the manifest reads from the front of a file for its natural size. */
const HEADER_BYTES = 64 * 1024

/** A realistic collection with every category. */
let root: string

/** One file per image-header case, plus the route fixtures. */
let lab: string

/** Write a fixture file below `base`, creating its directory. */
async function fixture(
  relative: string,
  bytes: string | Uint8Array,
  base: string = root,
): Promise<void> {
  const path = join(base, relative)
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, bytes)
}

/** ASCII bytes of `text`. */
function ascii(text: string): number[] {
  return [...text].map((char) => char.charCodeAt(0))
}

/** Big-endian uint16. */
function be16(value: number): number[] {
  return [(value >>> 8) & 0xff, value & 0xff]
}

/** Big-endian uint32. */
function be32(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]
}

/** Little-endian uint16. */
function le16(value: number): number[] {
  return [value & 0xff, (value >>> 8) & 0xff]
}

/** Little-endian uint24. */
function le24(value: number): number[] {
  return [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff]
}

/** Little-endian uint32. */
function le32(value: number): number[] {
  return [...le24(value), (value >>> 24) & 0xff]
}

/** A minimal PNG: the signature and an IHDR chunk carrying the size. */
function png(width: number, height: number): Uint8Array {
  return Uint8Array.from([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a, // signature
    ...be32(13),
    ...ascii('IHDR'),
    ...be32(width),
    ...be32(height),
    8,
    6,
    0,
    0,
    0, // bit depth, colour type, compression, filter, interlace
    0,
    0,
    0,
    0, // CRC, which the parser does not verify
  ])
}

interface GifOptions {
  /** Header signature; defaults to `GIF89a`. */
  readonly signature?: 'GIF87a' | 'GIF89a'
  /** Give every frame a local colour table. */
  readonly localTable?: boolean
  /** End the file with the 0x3B trailer; defaults to true. */
  readonly trailer?: boolean
}

/** A GIF with a two-entry global colour table and `frames` image descriptors. */
function gif(width: number, height: number, frames: number, options: GifOptions = {}): Uint8Array {
  const signature = options.signature ?? 'GIF89a'
  const bytes: number[] = [
    ...ascii(signature),
    ...le16(width),
    ...le16(height),
    0x80,
    0x00,
    0x00, // packed: two-entry global colour table; background; aspect
    0x00,
    0x00,
    0x00,
    0xff,
    0xff,
    0xff, // global colour table
  ]
  for (let index = 0; index < frames; index += 1) {
    // Graphic control extension: introducer, label, one four-byte sub-block,
    // terminator.
    if (signature === 'GIF89a') bytes.push(0x21, 0xf9, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00)
    // Image descriptor: one pixel at the origin, then an optional four-entry
    // local colour table. A one-pixel frame makes the two-byte LZW stream
    // below a complete frame that any decoder accepts.
    bytes.push(
      0x2c,
      ...le16(0),
      ...le16(0),
      ...le16(1),
      ...le16(1),
      options.localTable === true ? 0x81 : 0x00,
    )
    if (options.localTable === true) {
      bytes.push(0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255)
    }
    // LZW minimum code size, one two-byte sub-block, terminator.
    bytes.push(0x02, 0x02, 0x44, 0x01, 0x00)
  }
  if (options.trailer !== false) bytes.push(0x3b)
  return Uint8Array.from(bytes)
}

/** A GIF header and global colour table followed by a block the walker cannot know. */
function gifWithUnknownBlock(width: number, height: number): Uint8Array {
  return Uint8Array.from([...gif(width, height, 0, { trailer: false }), 0x2a, 0x00, 0x00])
}

/** A JPEG frame header segment carrying the size. */
function jpegFrame(width: number, height: number, marker = 0xc0): number[] {
  return [
    0xff,
    marker,
    ...be16(11),
    0x08, // sample precision
    ...be16(height),
    ...be16(width),
    0x01,
    0x11,
    0x00, // one component
  ]
}

/** A JPEG with an APP0 segment and a DHT segment, then a frame header. */
function jpeg(width: number, height: number, marker = 0xc0): Uint8Array {
  return Uint8Array.from([
    0xff,
    0xd8, // SOI
    0xff,
    0xe0,
    ...be16(4),
    0x00,
    0x00, // APP0
    0xff,
    0xc4,
    ...be16(3),
    0x00, // DHT: carries no size
    ...jpegFrame(width, height, marker),
    0xff,
    0xd9, // EOI
  ])
}

/** A JPEG whose scan starts without any frame header. */
function jpegWithoutFrameHeader(): Uint8Array {
  return Uint8Array.from([
    0xff,
    0xd8, // SOI
    0xff,
    0xe0,
    ...be16(4),
    0x00,
    0x00, // APP0
    0xff,
    0xda,
    ...be16(8),
    0x01,
    0x01,
    0x00,
    0x00,
    0x3f,
    0x00, // SOS
    0x12,
    0xff,
    0x00,
    0x34,
    0xff,
    0xd0,
    0x56, // entropy-coded data
    0xff,
    0xd9, // EOI
  ])
}

/** A JPEG whose frame header sits behind a 64 KiB APP1 segment. */
function jpegBehindLargeSegment(width: number, height: number): Uint8Array {
  return Uint8Array.from([
    0xff,
    0xd8, // SOI
    0xff,
    0xe1,
    ...be16(0xffff),
    ...new Array<number>(0xfffd).fill(0x41), // APP1
    ...jpegFrame(width, height),
    0xff,
    0xd9, // EOI
  ])
}

/** A RIFF/WEBP container with one chunk. */
function webp(chunk: string, payload: number[]): Uint8Array {
  return Uint8Array.from([
    ...ascii('RIFF'),
    ...le32(4 + 8 + payload.length),
    ...ascii('WEBP'),
    ...ascii(chunk),
    ...le32(payload.length),
    ...payload,
  ])
}

/** A lossy WebP: 14-bit width-1 and height-1 at offsets 26 and 28. */
function webpLossy(width: number, height: number): Uint8Array {
  return webp('VP8 ', [
    0x00,
    0x00,
    0x00, // frame tag
    0x9d,
    0x01,
    0x2a, // start code
    ...le16(width - 1),
    ...le16(height - 1),
    0x00,
    0x00,
  ])
}

/** A lossless WebP: 14-bit width-1 and height-1 packed at offset 21. */
function webpLossless(width: number, height: number): Uint8Array {
  return webp('VP8L', [0x2f, ...le32((width - 1) | ((height - 1) << 14))])
}

/** An extended WebP: 24-bit width-1 at offset 24, height-1 at offset 27. */
function webpExtended(width: number, height: number): Uint8Array {
  return webp('VP8X', [0x10, 0x00, 0x00, 0x00, ...le24(width - 1), ...le24(height - 1)])
}

/** A GIF header followed by a hole, so the file is larger than the asset cap. */
async function oversizedGif(path: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  const handle = await open(path, 'w')
  try {
    await handle.write(gif(70, 80, 0, { trailer: false }))
    await handle.truncate(MAX_ASSET_BYTES + 1)
  } finally {
    await handle.close()
  }
}

/** Every manifest item below `base`, keyed by its collection-relative path. */
async function itemsById(base: string): Promise<Map<string, CollectionItem>> {
  const manifest = await buildManifest(base)
  return new Map(
    manifest.categories.flatMap((category) => category.items).map((item) => [item.id, item]),
  )
}

/** The manifest item for one lab file. */
async function labItem(file: string): Promise<CollectionItem> {
  const item = (await itemsById(lab)).get(`heroes/sprites/${file}`)
  if (item === undefined) throw new Error(`missing lab fixture ${file}`)
  return item
}

interface LabCase {
  readonly file: string
  readonly bytes: Uint8Array
  readonly width: number
  readonly height: number
  readonly frames: number
}

/** Header cases in `heroes/sprites`, which accepts `.gif` and `.png` names. */
const LAB_CASES: readonly LabCase[] = [
  { file: 'png-minimal.png', bytes: png(64, 48), width: 64, height: 48, frames: 1 },
  { file: 'gif-two-frames.gif', bytes: gif(35, 34, 2), width: 35, height: 34, frames: 2 },
  { file: 'gif-one-frame.gif', bytes: gif(35, 34, 1), width: 35, height: 34, frames: 1 },
  { file: 'png-named-gif.gif', bytes: png(35, 34), width: 35, height: 34, frames: 1 },
  {
    file: 'gif87a.gif',
    bytes: gif(40, 50, 1, { signature: 'GIF87a' }),
    width: 40,
    height: 50,
    frames: 1,
  },
  {
    file: 'gif-local-table.gif',
    bytes: gif(120, 90, 2, { localTable: true }),
    width: 120,
    height: 90,
    frames: 2,
  },
  {
    file: 'gif-truncated.gif',
    bytes: gif(70, 80, 2).subarray(0, 40),
    width: 70,
    height: 80,
    frames: 0,
  },
  {
    file: 'gif-no-trailer.gif',
    bytes: gif(70, 80, 1, { trailer: false }),
    width: 70,
    height: 80,
    frames: 0,
  },
  {
    file: 'gif-unknown-block.gif',
    bytes: gifWithUnknownBlock(70, 80),
    width: 70,
    height: 80,
    frames: 0,
  },
  { file: 'png-truncated.png', bytes: png(64, 48).subarray(0, 20), width: 0, height: 0, frames: 0 },
  {
    file: 'jpeg-truncated.png',
    bytes: jpeg(480, 270).subarray(0, 21),
    width: 0,
    height: 0,
    frames: 0,
  },
  {
    file: 'garbage.gif',
    bytes: Uint8Array.from(ascii('not an image at all')),
    width: 0,
    height: 0,
    frames: 0,
  },
  { file: 'empty.gif', bytes: new Uint8Array(0), width: 0, height: 0, frames: 0 },
  { file: 'jpeg-sof0.png', bytes: jpeg(480, 270, 0xc0), width: 480, height: 270, frames: 1 },
  { file: 'jpeg-sof2.png', bytes: jpeg(480, 270, 0xc2), width: 480, height: 270, frames: 1 },
  { file: 'jpeg-sof15.png', bytes: jpeg(480, 270, 0xcf), width: 480, height: 270, frames: 1 },
  {
    file: 'jpeg-no-frame-header.png',
    bytes: jpegWithoutFrameHeader(),
    width: 0,
    height: 0,
    frames: 0,
  },
  { file: 'webp-lossy.png', bytes: webpLossy(1280, 720), width: 1280, height: 720, frames: 1 },
  { file: 'webp-lossless.png', bytes: webpLossless(640, 480), width: 640, height: 480, frames: 1 },
  {
    file: 'webp-extended.png',
    bytes: webpExtended(2560, 1440),
    width: 2560,
    height: 1440,
    frames: 1,
  },
  {
    file: 'webp-truncated.png',
    bytes: webpLossy(1280, 720).subarray(0, 20),
    width: 0,
    height: 0,
    frames: 0,
  },
  {
    file: 'jpeg-late-frame-header.png',
    bytes: jpegBehindLargeSegment(480, 270),
    width: 0,
    height: 0,
    frames: 0,
  },
]

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'maple-collection-'))
  lab = await mkdtemp(join(tmpdir(), 'maple-lab-'))

  await fixture('sprites/monsters/100004_orange_mushroom.gif', gif(35, 34, 2))
  await fixture('sprites/monsters/100006_slime.gif', gif(50, 40, 1))
  await fixture('sprites/bosses/8800000_zakum.gif', gif(1192, 1156, 3))
  await fixture('sprites/bosses/8830000_balrog.gif', gif(800, 900, 6))
  await fixture('sprites/bosses/notes.txt', 'not an image')
  await fixture('heroes/sprites/Aran_1105013.gif', gif(64, 64, 4))
  await fixture('heroes/sprites/Cygnus_1101000.png', png(48, 60))
  await fixture('sprites/png/100004_orange_mushroom.png', png(105, 102))
  await fixture('sprites/png/100006_slime.png', png(150, 120))
  await fixture('sprites/png/notes.txt', 'not an image')
  await fixture('thumbs/maps/10000_Maple_Tree_Hill.jpg', jpeg(640, 360))
  await fixture('thumbs/maps/100000000_Henesys.jpg', jpeg(480, 270))
  await fixture('maps/100000000_Henesys.png', png(7200, 1224))
  await fixture('thumbs/wallpapers_desktop/0077e373c8.jpg', jpeg(1920, 1080))
  await fixture(
    'thumbs/wallpapers_desktop/green-trees-maplestory-abc123.webp',
    webpLossy(1280, 720),
  )
  for (const file of [
    'MapleStory-2-example',
    '冒险岛2',
    'dbac42187c',
    'maplestory-on-white-5oeezbrnpqfsv8s8',
    'maplestory-poster-logo-qx429js6ue8xvkwr',
  ]) {
    await fixture(`thumbs/wallpapers_desktop/${file}.jpg`, jpeg(640, 360))
    await fixture(`wallpapers/desktop/${file}.jpg`, jpeg(1920, 1080))
  }
  await fixture('wallpapers/desktop/0077e373c8.jpg', jpeg(3840, 2160))
  await fixture('wallpapers/desktop/green-trees-maplestory-abc123.webp', webpExtended(2560, 1440))
  await fixture('README.md', 'outside the allowed folders')
  if (process.platform !== 'win32') {
    await symlink('/etc/hosts', join(root, 'sprites/png/escape.png'))
  }

  for (const { file, bytes } of LAB_CASES) {
    await fixture(`heroes/sprites/${file}`, bytes, lab)
  }
  await oversizedGif(join(lab, 'heroes/sprites/gif-oversized.gif'))
  await fixture('sprites/monsters/x.gif', gif(35, 34, 2), lab)
  await fixture('sprites/bosses/x.gif', gif(800, 900, 2), lab)
  await fixture('sprites/evil/x.gif', gif(35, 34, 2), lab)
  await fixture('sprites/monsters/x.txt', 'not an image', lab)
})

afterAll(async () => {
  await rm(root, { recursive: true, force: true })
  await rm(lab, { recursive: true, force: true })
})

describe('collection root', () => {
  it('expands the home folder, absolute paths and the bundled copy', () => {
    expect(expandRoot('', '/pkg')).toBe(join(homedir(), 'MapleStory_Collection'))
    expect(expandRoot('   ', '/pkg')).toBe(join(homedir(), 'MapleStory_Collection'))
    expect(expandRoot('~/art', '/pkg')).toBe(join(homedir(), 'art'))
    expect(expandRoot('/tmp/art', '/pkg')).toBe('/tmp/art')
    expect(expandRoot('bundled', '/pkg')).toBe(join('/pkg', 'assets', 'collection'))
  })

  it('reads a collection carried inside a private build', async () => {
    const base = await mkdtemp(join(tmpdir(), 'maple-bundled-'))
    try {
      await fixture('assets/collection/sprites/monsters/100002_red_snail.gif', gif(35, 34, 1), base)
      await fixture('assets/collection/heroes/sprites/Adele_3001950.gif', gif(55, 69, 2), base)
      const manifest = await buildManifest('bundled', base)
      expect(manifest.available).toBe(true)
      expect(manifest.root).toBe('bundled')
      expect(manifest.categories.map((category) => category.id)).toEqual(['monsters', 'heroes'])
      expect(manifest.categories[0]?.items[0]).toMatchObject({
        id: 'sprites/monsters/100002_red_snail.gif',
        name: 'Red Snail',
        width: 35,
        height: 34,
      })
      // The asset route reads the same copy inside the package.
      const request = new Request(
        `http://host${ASSET_ROUTE}?path=sprites/monsters/100002_red_snail.gif`,
      )
      const response = await serveAsset(request, 'bundled', base)
      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toBe('image/gif')
    } finally {
      await rm(base, { recursive: true, force: true })
    }
  })

  it('falls back to the bundled copy when the home folder is absent', async () => {
    const home = await mkdtemp(join(tmpdir(), 'maple-home-'))
    const base = await mkdtemp(join(tmpdir(), 'maple-pkg-'))
    const previous = process.env.HOME
    try {
      process.env.HOME = home
      expect(expandRoot('', base)).toBe(join(home, 'MapleStory_Collection'))
      await fixture('assets/collection/sprites/monsters/100006_slime.gif', gif(35, 34, 1), base)
      expect(expandRoot('', base)).toBe(join(base, 'assets', 'collection'))
      // An explicit path is never redirected, and `bundled` always wins.
      expect(expandRoot('/tmp/art', base)).toBe('/tmp/art')
      expect(expandRoot('bundled', base)).toBe(join(base, 'assets', 'collection'))
    } finally {
      if (previous === undefined) delete process.env.HOME
      else process.env.HOME = previous
      await rm(home, { recursive: true, force: true })
      await rm(base, { recursive: true, force: true })
    }
  })
})

describe('collection manifest', () => {
  it('publishes every category in manifest order', async () => {
    const manifest = await buildManifest(root)
    expect(manifest.version).toBe(2)
    expect(manifest.available).toBe(true)
    expect(manifest.root).toBe(root)
    expect(manifest.categories.map((category) => category.id)).toEqual([
      'monsters',
      'bosses',
      'heroes',
      'stills',
      'maps',
      'wallpapers',
    ])
    expect(manifest.categories.map((category) => category.items.map((item) => item.name))).toEqual([
      ['Orange Mushroom', 'Slime'],
      ['Zakum', 'Balrog'],
      ['Aran', 'Cygnus'],
      ['Orange Mushroom', 'Slime'],
      ['Maple Tree Hill', 'Henesys'],
      ['Wallpaper 0077E373', 'Green Trees'],
    ])
  })

  it('measures every sprite: natural size, bytes, frames and animated', async () => {
    const items = await itemsById(root)
    expect(items.get('sprites/monsters/100004_orange_mushroom.gif')).toEqual({
      id: 'sprites/monsters/100004_orange_mushroom.gif',
      name: 'Orange Mushroom',
      width: 35,
      height: 34,
      bytes: gif(35, 34, 2).byteLength,
      frames: 2,
      animated: true,
    })
    expect(items.get('sprites/monsters/100006_slime.gif')).toEqual({
      id: 'sprites/monsters/100006_slime.gif',
      name: 'Slime',
      width: 50,
      height: 40,
      bytes: gif(50, 40, 1).byteLength,
      frames: 1,
      animated: false,
    })
    expect(items.get('sprites/bosses/8800000_zakum.gif')).toMatchObject({
      width: 1192,
      height: 1156,
      frames: 3,
      animated: true,
    })
    expect(items.get('heroes/sprites/Aran_1105013.gif')).toMatchObject({
      name: 'Aran',
      width: 64,
      height: 64,
      frames: 4,
      animated: true,
    })
    expect(items.get('heroes/sprites/Cygnus_1101000.png')).toMatchObject({
      name: 'Cygnus',
      width: 48,
      height: 60,
      frames: 1,
      animated: false,
    })
    expect(items.get('sprites/png/100004_orange_mushroom.png')).toMatchObject({
      name: 'Orange Mushroom',
      width: 105,
      height: 102,
      frames: 1,
      animated: false,
    })
  })

  it('measures the full-size original of maps and wallpapers', async () => {
    const items = await itemsById(root)
    expect(items.get('thumbs/maps/100000000_Henesys.jpg')).toEqual({
      id: 'thumbs/maps/100000000_Henesys.jpg',
      name: 'Henesys',
      width: 480,
      height: 270,
      bytes: jpeg(480, 270).byteLength,
      frames: 1,
      animated: false,
      full: 'maps/100000000_Henesys.png',
      fullWidth: 7200,
      fullHeight: 1224,
      fullBytes: png(7200, 1224).byteLength,
    })
    expect(items.get('thumbs/wallpapers_desktop/green-trees-maplestory-abc123.webp')).toEqual({
      id: 'thumbs/wallpapers_desktop/green-trees-maplestory-abc123.webp',
      name: 'Green Trees',
      width: 1280,
      height: 720,
      bytes: webpLossy(1280, 720).byteLength,
      frames: 1,
      animated: false,
      full: 'wallpapers/desktop/green-trees-maplestory-abc123.webp',
      fullWidth: 2560,
      fullHeight: 1440,
      fullBytes: webpExtended(2560, 1440).byteLength,
    })
  })

  it('omits full-size fields when no original exists', async () => {
    const items = await itemsById(root)
    expect(items.get('thumbs/maps/10000_Maple_Tree_Hill.jpg')).toEqual({
      id: 'thumbs/maps/10000_Maple_Tree_Hill.jpg',
      name: 'Maple Tree Hill',
      width: 640,
      height: 360,
      bytes: jpeg(640, 360).byteLength,
      frames: 1,
      animated: false,
    })
    expect(items.get('sprites/monsters/100006_slime.gif')).not.toHaveProperty('full')
  })

  it('omits a category with no items', async () => {
    const sparse = await mkdtemp(join(tmpdir(), 'maple-sparse-'))
    try {
      await fixture('sprites/bosses/8800000_zakum.gif', gif(300, 400, 2), sparse)
      await fixture('sprites/monsters/notes.txt', 'not an image', sparse)
      const manifest = await buildManifest(sparse)
      expect(manifest.available).toBe(true)
      expect(manifest.categories.map((category) => category.id)).toEqual(['bosses'])
    } finally {
      await rm(sparse, { recursive: true, force: true })
    }
  })

  it('reports an absent collection without throwing', async () => {
    const manifest = await buildManifest(join(root, 'missing'))
    expect(manifest.version).toBe(2)
    expect(manifest.available).toBe(false)
    expect(manifest.categories).toEqual([])
  })

  it('derives readable names from file stems', () => {
    expect(prettyName('10000_Maple_Tree_Hill')).toBe('Maple Tree Hill')
    expect(prettyName('Dreaming_Lucid')).toBe('Dreaming Lucid')
    expect(prettyName('100004_orange_mushroom')).toBe('Orange Mushroom')
    expect(prettyName('Aran_1105013')).toBe('Aran')
  })

  it('strips release words and download hashes from wallpaper names', () => {
    expect(prettyWallpaper('guy-on-box-maplestory-0tdu3l7rgp58os4c')).toBe('Guy on Box')
    expect(prettyWallpaper('ice-slide-maplestory-n4u979qjsqd8ek34')).toBe('Ice Slide')
    expect(prettyWallpaper('maplestory-creatures-c665aef68v5q018b')).toBe('Creatures')
    expect(prettyWallpaper('maplestory-2-8vw1n06suvorhiyx')).toBe('MapleStory 2')
    expect(prettyWallpaper('ecb0b7b846')).toBe('Wallpaper ECB0B7B8')
    expect(prettyWallpaper('sunset_view_official_1920x1080')).toBe('Sunset View')
  })
})

describe('image headers', () => {
  it.each(LAB_CASES)(
    '$file reads as $width x $height with $frames frame(s)',
    async ({ file, bytes, width, height, frames }) => {
      const item = await labItem(file)
      expect({
        width: item.width,
        height: item.height,
        frames: item.frames,
        animated: item.animated,
        bytes: item.bytes,
      }).toEqual({ width, height, frames, animated: frames > 1, bytes: bytes.byteLength })
    },
  )

  it('detects a PNG stored under a .gif name', async () => {
    const item = await labItem('png-named-gif.gif')
    expect(item.id).toBe('heroes/sprites/png-named-gif.gif')
    expect([item.width, item.height, item.frames, item.animated]).toEqual([35, 34, 1, false])
  })

  it('counts GIF frames only when the block walk completes', async () => {
    const two = await labItem('gif-two-frames.gif')
    const one = await labItem('gif-one-frame.gif')
    const truncated = await labItem('gif-truncated.gif')
    const noTrailer = await labItem('gif-no-trailer.gif')
    const unknownBlock = await labItem('gif-unknown-block.gif')
    expect([two.frames, two.animated]).toEqual([2, true])
    expect([one.frames, one.animated]).toEqual([1, false])
    expect([truncated.frames, noTrailer.frames, unknownBlock.frames]).toEqual([0, 0, 0])
    expect([truncated.width, truncated.height]).toEqual([70, 80])
  })

  it('reports 0 for truncated and garbage files without throwing', async () => {
    const manifest = await buildManifest(lab)
    const items = manifest.categories.flatMap((category) => category.items)
    const unknown = items.filter((item) => item.width === 0)
    expect(unknown.map((item) => item.id).sort()).toEqual(
      [
        'heroes/sprites/empty.gif',
        'heroes/sprites/garbage.gif',
        'heroes/sprites/jpeg-late-frame-header.png',
        'heroes/sprites/jpeg-no-frame-header.png',
        'heroes/sprites/jpeg-truncated.png',
        'heroes/sprites/png-truncated.png',
        'heroes/sprites/webp-truncated.png',
      ].sort(),
    )
    for (const item of unknown) {
      expect([item.height, item.frames, item.animated]).toEqual([0, 0, false])
      expect(item.bytes).toBeGreaterThanOrEqual(0)
    }
  })

  it('reads at most the first 64 KiB of a file', async () => {
    const late = await labItem('jpeg-late-frame-header.png')
    expect(late.bytes).toBe(jpegBehindLargeSegment(480, 270).byteLength)
    expect(late.bytes).toBeGreaterThan(HEADER_BYTES)
    expect([late.width, late.height, late.frames]).toEqual([0, 0, 0])
  })

  it('skips frame counting for a GIF above the asset size cap', async () => {
    const oversized = await labItem('gif-oversized.gif')
    expect(oversized.bytes).toBe(MAX_ASSET_BYTES + 1)
    expect([oversized.width, oversized.height, oversized.frames, oversized.animated]).toEqual([
      70,
      80,
      0,
      false,
    ])
  })
})

describe('asset resolution', () => {
  it('resolves an allowed image inside the collection', async () => {
    expect(await resolveAsset(root, 'sprites/png/100004_orange_mushroom.png')).toContain(root)
  })

  it('resolves monster and boss sprites', async () => {
    expect(await resolveAsset(lab, 'sprites/monsters/x.gif')).toContain(lab)
    expect(await resolveAsset(lab, 'sprites/bosses/x.gif')).toContain(lab)
  })

  it('excludes sequel art from the gallery and direct requests', async () => {
    const items = await itemsById(root)
    for (const file of [
      'MapleStory-2-example',
      '冒险岛2',
      'dbac42187c',
      'maplestory-on-white-5oeezbrnpqfsv8s8',
      'maplestory-poster-logo-qx429js6ue8xvkwr',
    ]) {
      const thumb = `thumbs/wallpapers_desktop/${file}.jpg`
      expect(items.has(thumb)).toBe(false)
      expect(await resolveAsset(root, thumb)).toBeUndefined()
      expect(await resolveAsset(root, `wallpapers/desktop/${file}.jpg`)).toBeUndefined()
    }
  })

  it('resolves wallpaper thumbnails and full-size wallpapers', async () => {
    expect(await resolveAsset(root, 'thumbs/wallpapers_desktop/0077e373c8.jpg')).toContain(root)
    expect(await resolveAsset(root, 'wallpapers/desktop/0077e373c8.jpg')).toContain(root)
  })

  it('rejects traversal, absolute paths, foreign folders, and non-images', async () => {
    expect(await resolveAsset(root, '../README.md')).toBeUndefined()
    expect(await resolveAsset(root, 'sprites/png/../README.md')).toBeUndefined()
    expect(await resolveAsset(root, '/etc/hosts')).toBeUndefined()
    expect(await resolveAsset(root, 'README.md')).toBeUndefined()
    expect(await resolveAsset(root, 'sprites/png/notes.txt')).toBeUndefined()
    expect(await resolveAsset(root, 'sprites/png/missing.png')).toBeUndefined()
  })

  it('rejects foreign sprite folders, traversal, non-images, absolute and backslash paths', async () => {
    const rejected = [
      'sprites/evil/x.gif',
      'sprites/monsters/../../etc/passwd',
      'sprites/monsters/../bosses/x.gif',
      'sprites/monsters/x.txt',
      '/etc/passwd',
      '/sprites/monsters/x.gif',
      'sprites\\monsters\\x.gif',
      'sprites/monsters\\x.gif',
      'sprites/monsters/x.gif\0',
      '',
    ]
    for (const path of rejected) {
      expect(await resolveAsset(lab, path), path).toBeUndefined()
    }
  })

  it.skipIf(process.platform === 'win32')(
    'rejects a symlink that escapes the collection',
    async () => {
      expect(await resolveAsset(root, 'sprites/png/escape.png')).toBeUndefined()
    },
  )

  it('serves image bytes with a private cache header', async () => {
    const response = await serveAsset(
      new Request(`http://localhost${ASSET_ROUTE}?path=sprites%2Fpng%2F100004_orange_mushroom.png`),
      root,
    )
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/png')
    expect(response.headers.get('cache-control')).toContain('private')
    expect((await response.arrayBuffer()).byteLength).toBe(png(105, 102).byteLength)
  })

  it('serves monster and boss sprites', async () => {
    const response = await serveAsset(
      new Request(`http://localhost${ASSET_ROUTE}?path=sprites%2Fbosses%2Fx.gif`),
      lab,
    )
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/gif')
    expect((await response.arrayBuffer()).byteLength).toBe(gif(800, 900, 2).byteLength)
  })

  it('returns 404 for a rejected path', async () => {
    const response = await serveAsset(
      new Request(`http://localhost${ASSET_ROUTE}?path=..%2FREADME.md`),
      root,
    )
    expect(response.status).toBe(404)
  })
})

describe('apply', () => {
  it('registers the manifest and asset routes on the Host', async () => {
    const routes: RegisteredRoute[] = []
    const cleanups: (() => void)[] = []
    const ctx = {
      inject(_deps: string[], callback: (scope: unknown) => void): void {
        callback({
          get: () => ({
            fetch: {
              register(route: RegisteredRoute): () => Promise<void> {
                routes.push(route)
                return async () => {}
              },
            },
          }),
          effect(callback: () => (() => void) | undefined): void {
            const cleanup = callback()
            if (cleanup !== undefined) cleanups.push(cleanup)
          },
        })
      },
    }

    apply(ctx as unknown as Context, { collectionRoot: root })

    expect(routes.map((route) => route.path)).toEqual([MANIFEST_ROUTE, ASSET_ROUTE])
    expect(routes.every((route) => route.methods.join() === 'GET')).toBe(true)

    const manifestResponse = await routes[0]?.fetch(
      new Request(`http://localhost${MANIFEST_ROUTE}`),
    )
    expect(manifestResponse?.status).toBe(200)
    const manifest = (await manifestResponse?.json()) as { version: number; available: boolean }
    expect(manifest.version).toBe(2)
    expect(manifest.available).toBe(true)

    expect(cleanups).toHaveLength(1)
    cleanups[0]?.()
  })

  it('stays inert without the Connection service', () => {
    const ctx = {
      inject(_deps: string[], callback: (scope: unknown) => void): void {
        callback({ get: () => undefined, effect: () => {} })
      },
    }
    expect(() => {
      apply(ctx as unknown as Context, { collectionRoot: root })
    }).not.toThrow()
  })

  it('keeps the Loader identity equal to the patch row', async () => {
    expect(name).toBe('maple-story-theme')
    const { readFile } = await import('node:fs/promises')
    const patch = await readFile(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
    expect(patch).toContain('id: maple-story-theme')
    expect(patch.match(/^ {4}- id:/gmu)).toHaveLength(1)
    expect(patch).toContain('name: "@codeasier/dsh-plugin-maple-story-theme"')
  })
})
