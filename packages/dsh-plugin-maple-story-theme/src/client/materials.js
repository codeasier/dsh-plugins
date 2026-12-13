import { LEAF_PATH, LEAF_TRANSFORM, LEAF_VIEWBOX } from './brand.js'

/** Skin knobs per scene: frame weight, button lip, gloss, rim glow and
 * the ornament that marks tabs and bullets. */
const SKINS = Object.freeze({
  henesys: Object.freeze({ frame: 2, lip: 3, gloss: [0.55, 0.22], glow: 0, ornament: 'leaf' }),
  ellinia: Object.freeze({
    frame: 2,
    lip: 2,
    gloss: [0.5, 0.2],
    glow: 0.12,
    ornament: 'flame',
  }),
  blackmage: Object.freeze({
    frame: 1,
    lip: 2,
    gloss: [0.32, 0.1],
    glow: 0.3,
    ornament: 'moon',
  }),
  kerning: Object.freeze({
    frame: 1,
    lip: 0,
    gloss: [0.35, 0.12],
    glow: 0.7,
    ornament: 'bolt',
  }),
  elnath: Object.freeze({ frame: 1, lip: 0, gloss: [0.6, 0.22], glow: 0.4, ornament: 'snow' }),
  sakura: Object.freeze({
    frame: 2,
    lip: 2,
    gloss: [0.55, 0.2],
    glow: 0.08,
    ornament: 'petal',
  }),
  'town-henesys': Object.freeze({
    frame: 2,
    lip: 3,
    gloss: [0.55, 0.22],
    glow: 0,
    ornament: 'house',
  }),
  'town-ellinia': Object.freeze({
    frame: 2,
    lip: 2,
    gloss: [0.5, 0.2],
    glow: 0.12,
    ornament: 'sprout',
  }),
  'town-orbis': Object.freeze({
    frame: 1,
    lip: 2,
    gloss: [0.6, 0.24],
    glow: 0.2,
    ornament: 'star',
  }),
  'town-ludibrium': Object.freeze({
    frame: 2,
    lip: 3,
    gloss: [0.6, 0.24],
    glow: 0,
    ornament: 'block',
  }),
  'town-time': Object.freeze({
    frame: 1,
    lip: 2,
    gloss: [0.4, 0.14],
    glow: 0.25,
    ornament: 'clock',
  }),
})

/** Window-frame materials: the seven colors one 24x24 pixel-art frame is
 * drawn from. Outline, bevel highlight, band, bevel shade, inner line,
 * trim line, corner studs. */
const FRAME_ART = Object.freeze({
  obsidian: Object.freeze({
    line: '#120f20',
    hi: '#887291',
    mid: '#332941',
    lo: '#20182e',
    inner: '#100e1b',
    trim: '#d3a650',
    stud: '#fff1aa',
  }),
  cedar: Object.freeze({
    line: '#402115',
    hi: '#ffc787',
    mid: '#c76536',
    lo: '#85391f',
    inner: '#602c17',
    trim: '#f9d984',
    stud: '#fff7ce',
  }),
  vine: Object.freeze({
    line: '#142a28',
    hi: '#b2d388',
    mid: '#527c62',
    lo: '#33534c',
    inner: '#213436',
    trim: '#d0e8a1',
    stud: '#e0ffb6',
  }),
  bronze: Object.freeze({
    line: '#211b31',
    hi: '#f1c785',
    mid: '#986338',
    lo: '#593f37',
    inner: '#312636',
    trim: '#5ccdc1',
    stud: '#ffe5ae',
  }),
  wood: Object.freeze({
    line: '#2b1a0c',
    hi: '#e2b06a',
    mid: '#b9813f',
    lo: '#7a4f22',
    inner: '#4a2e12',
    trim: '#f2c14e',
    stud: '#fff1b8',
  }),
  moss: Object.freeze({
    line: '#1c1626',
    hi: '#a58bd0',
    mid: '#5d4a86',
    lo: '#3a2d59',
    inner: '#241b3a',
    trim: '#9fe0c8',
    stud: '#e6dcff',
  }),
  gold: Object.freeze({
    line: '#2a1f08',
    hi: '#fff0b0',
    mid: '#d9a93a',
    lo: '#9a7220',
    inner: '#5a420e',
    trim: '#fff6cf',
    stud: '#ffffff',
  }),
  neon: Object.freeze({
    line: '#0b0710',
    hi: '#ff7fc0',
    mid: '#2a1f3a',
    lo: '#15101f',
    inner: '#0b0710',
    trim: '#3fd8dc',
    stud: '#ff7fc0',
  }),
  ice: Object.freeze({
    line: '#17303c',
    hi: '#ffffff',
    mid: '#bfe2f2',
    lo: '#7fb3cc',
    inner: '#3f6f88',
    trim: '#e8f8ff',
    stud: '#ffffff',
  }),
  lacquer: Object.freeze({
    line: '#3a1a24',
    hi: '#ffd9e2',
    mid: '#c96a84',
    lo: '#8f3f58',
    inner: '#5a2235',
    trim: '#ffe9a8',
    stud: '#fff5f7',
  }),
  toy: Object.freeze({
    line: '#10243a',
    hi: '#8fc8ff',
    mid: '#2f7fd6',
    lo: '#1c4f8f',
    inner: '#12305a',
    trim: '#ffd23f',
    stud: '#ff6b4a',
  }),
})

/** The frame material each scene's windows are built from. */
const FRAME_MATERIALS = Object.freeze({
  henesys: 'wood',
  ellinia: 'moss',
  blackmage: 'obsidian',
  kerning: 'neon',
  elnath: 'ice',
  sakura: 'lacquer',
  'town-henesys': 'cedar',
  'town-ellinia': 'vine',
  'town-orbis': 'gold',
  'town-ludibrium': 'toy',
  'town-time': 'bronze',
})

// One 12px repeat per edge. Rotate the inlay rather than stretching the corners.
const INLAYS = Object.freeze({
  wood: 'M6 3h5v1H6zM13 2h3v1h-3z',
  moss: 'M8 3h1v1H8zM12 2h2v2h-2zM16 3h1v1h-1z',
  obsidian: 'M6 3h4l2-2 2 2h4v1h-5l-1-1-1 1H6z',
  neon: 'M6 3h6l1-1h3v1h-2l-1 1H6z',
  ice: 'M7 2h3L8 5H6zM13 2h2l-2 2h-2z',
  lacquer: 'M8 3h2v1H8zM11 2h2v2h-2zM14 3h2v1h-2z',
  cedar: 'M6 2h1v3H6zM9 3h6v1H9z',
  vine: 'M6 4h3V3h2V2h3v1h-2v1h-2v1H6zM15 3h2v2h-2z',
  gold: 'M6 3h3V2h6v1h3v1h-4V3h-4v1H6z',
  toy: 'M7 2h4v2H7zM13 2h4v2h-4z',
  bronze: 'M6 2h1v3H6zM9 3h1v2H9zM12 3h1v2h-1zM15 3h1v2h-1z',
})

/** Six-pixel nine-slice band around the window's unpainted center. */
function frameArtUrl(material) {
  const paint = FRAME_ART[material] ?? FRAME_ART.wood
  const svg =
    "<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' shape-rendering='crispEdges'>" +
    `<rect width='24' height='24' fill='${paint.line}'/>` +
    `<rect x='1' y='1' width='22' height='22' fill='${paint.mid}'/>` +
    `<path d='M1 1h22v1H1zM1 2h1v21H1z' fill='${paint.hi}'/>` +
    `<path d='M1 22h22v1H1zM22 1h1v22h-1z' fill='${paint.lo}'/>` +
    [0, 90, 180, 270]
      .map(
        (angle) =>
          `<g transform='rotate(${angle} 12 12)'><path d='${INLAYS[material] ?? INLAYS.wood}' fill='${paint.trim}' opacity='.75'/><path d='M1 5h22v1H1z' fill='${paint.inner}'/></g>`,
      )
      .join('') +
    `<path d='M2 2h2v2H2zM20 2h2v2h-2zM2 20h2v2H2zM20 20h2v2h-2z' fill='${paint.stud}'/>` +
    '</svg>'
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

/** The classic six-lobed leaf as a mask silhouette, cropped to its own box so
 * `contain` fills the whole 13px slot the ornament rules give it. */
const LEAF_EMBLEM = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${LEAF_VIEWBOX}'><g transform='${LEAF_TRANSFORM}'><path d='${LEAF_PATH}'/></g></svg>`

/** Ornament silhouettes, drawn as masks so CSS paints them in any role. */
function emblem(path) {
  return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill-rule='evenodd' d='${path}'/></svg>`
}
const ORNAMENTS = Object.freeze({
  flame: emblem('M10 1Q21 9 20 15A8 8 0 0 1 4 15L6 8L9 12Q12 9 10 1M12 13Q6 20 12 21Q18 20 12 13'),
  moon: emblem(
    'M16 2A10 10 0 1 0 22 16A9 9 0 0 1 16 2M18 5L19 8L22 9L19 10L18 13L17 10L14 9L17 8Z',
  ),
  bolt: emblem('M13 1H21L14 10H20L5 23L10 14H4Z'),
  house: emblem('M1 12L12 2L23 12H20V21H14V15H10V21H4V12Z'),
  sprout: emblem('M11 22V14Q1 14 1 5Q10 4 12 12Q12 2 23 2Q23 13 14 14V22Z'),
  block: emblem('M2 7H5V3H10V7H14V3H19V7H22V21H2ZM5 10V12H19V10Z'),
  clock: emblem(
    'M12 1A11 11 0 1 0 12 23A11 11 0 1 0 12 1M12 4A8 8 0 1 1 12 20A8 8 0 1 1 12 4M11 6H13V11L18 14L16 16L11 13Z',
  ),
  leaf: LEAF_EMBLEM,
  star: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M12 1.5 14.3 9.7 22.5 12 14.3 14.3 12 22.5 9.7 14.3 1.5 12 9.7 9.7Z'/></svg>",
  snow: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M11 2h2v20h-2z'/><path d='M11 2h2v20h-2z' transform='rotate(60 12 12)'/><path d='M11 2h2v20h-2z' transform='rotate(120 12 12)'/></svg>",
  petal:
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M12 2.6c1 1.7 2.4 3 4.2 4.2 1.9 1.9 2.8 4.4 2.8 7.2 0 4-3.1 7.4-7 7.4s-7-3.4-7-7.4c0-2.8.9-5.3 2.8-7.2C9.6 5.6 11 4.3 12 2.6Z'/></svg>",
  spark:
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M12 2 20 12 12 22 4 12Z'/></svg>",
})

export { FRAME_ART, FRAME_MATERIALS, frameArtUrl, INLAYS, ORNAMENTS, SKINS }
