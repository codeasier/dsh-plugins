import { ORNAMENTS } from './materials.js'

/**
 * Ring-only silhouettes. They are original geometric shapes drawn for this
 * theme: a speech tail, channel badges and broadcast marks. They live here
 * rather than in the scene ornaments because no scene preset uses them.
 */
const RING_MARKS = Object.freeze({
  // Bottom-right speech tail. Its free edges are the right and bottom sides,
  // so the shadow filter can outline them without drawing a seam where the
  // tail meets the bubble.
  tail: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M0 0H16C17 8 20 16 24 22C16 20 8 17 0 12Z'/></svg>",
  speech:
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill-rule='evenodd' d='M4 3H20Q22 3 22 5V15Q22 17 20 17H12L6 22V17H4Q2 17 2 15V5Q2 3 4 3ZM7 8H9.4V10.4H7ZM10.8 8H13.2V10.4H10.8ZM14.6 8H17V10.4H14.6Z'/></svg>",
  whisper:
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill-rule='evenodd' d='M3 4H21Q23 4 23 6V16Q23 18 21 18H12L6 23V18H3Q1 18 1 16V6Q1 4 3 4ZM6 9Q9 6 12 9T18 9V11Q9 7 6 11Z'/></svg>",
  party:
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M5 2H7V22H5Z'/><path d='M8 4H21L17.5 8.5L21 13H8Z'/></svg>",
  friend:
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M12 21Q3 15 3 8.8Q3 4.2 7.2 4.2Q10.2 4.2 12 7Q13.8 4.2 16.8 4.2Q21 4.2 21 8.8Q21 15 12 21Z'/></svg>",
  guild:
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill-rule='evenodd' d='M12 2L21 5V12Q21 18 12 22Q3 18 3 12V5ZM12 7L13.4 10.4L17 10.8L14.2 13.1L15.1 16.6L12 14.7L8.9 16.6L9.8 13.1L7 10.8L10.6 10.4Z'/></svg>",
  alliance:
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M3 19L1.5 7L7 11L12 4L17 11L22.5 7L21 19ZM4 20.5H20V22H4Z'/></svg>",
  megaphone:
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M2 9H6L16 4V20L6 15H2Q0 15 0 12Q0 9 2 9ZM7 16L9 22H12L10 16Z'/><path d='M19 7Q23 12 19 17H21Q25 12 21 7Z'/></svg>",
  signal:
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill='none' stroke='black' stroke-width='2' stroke-linecap='round' d='M4 9Q1 12 4 15M8 7Q4 12 8 17M12 5Q7 12 12 19'/></svg>",
})

/** Turn an ornament or ring silhouette into a mask URL a CSS variable can carry. */
const mask = (name) =>
  `url("data:image/svg+xml,${encodeURIComponent(RING_MARKS[name] ?? ORNAMENTS[name] ?? ORNAMENTS.leaf)}")`

/** A border, icon, or tail outline that keeps its channel hue in both modes. */
const outline = (deep) => `color-mix(in srgb, ${deep} 66%, var(--m-ink, #3b2a18))`

/**
 * Shared bubble geometry and surface. Every value is a custom property so the
 * settings preview can mount the same rules with a ring's variables inline,
 * while the live page receives the equipped ring's variables on `<body>`.
 * The plain bubble has a tidy speech corner and no loose tail; the classic
 * chat rings use the bottom-right stud slot for a short tail pointing at the
 * player's portrait, and the top-left stud slot for their channel badge.
 */
const BUBBLE_VARS = Object.freeze({
  '--m-ring-border': 'var(--m-bubble-border, var(--m-frame, 1px solid #d5bfa8))',
  '--m-ring-radius': 'var(--m-bubble-radius, var(--m-radius, 16px))',
  '--m-ring-corner': 'var(--m-bubble-corner, 5px)',
  '--m-ring-shape': 'var(--m-bubble-shape, var(--m-shape, round))',
  '--m-ring-fill':
    'var(--m-bubble-fill, var(--m-corner, none), linear-gradient(165deg, var(--m-bubble-hi, #efd2a0), var(--m-ring-tail, var(--m-bubble, #f7e4be)) 80%))',
  '--m-ring-shadow':
    'var(--m-bubble-shadow, var(--m-polish, inset 0 1px #ffffffcc), var(--m-float, 0 2px 6px #6b462026))',
  '--m-ring-ink': 'inherit',
  '--m-ring-outline': 'var(--m-edge, #c9aa86)',
  '--m-ring-tail': 'var(--m-bubble, #f7e4be)',
  '--m-ring-jewel-mask': 'linear-gradient(transparent, transparent)',
  '--m-ring-jewel-color': 'transparent',
  '--m-ring-jewel-size': '22px',
  '--m-ring-jewel-right': '-7px',
  '--m-ring-jewel-bottom': '-8px',
  '--m-ring-jewel-turn': '0deg',
  '--m-ring-jewel-filter': 'drop-shadow(0 1px 1px rgba(0,0,0,.28))',
  '--m-ring-crest-mask': 'linear-gradient(transparent, transparent)',
  '--m-ring-crest-color': 'transparent',
  '--m-ring-crest-size': '15px',
  '--m-ring-crest-left': '-6px',
  '--m-ring-crest-top': '-8px',
  '--m-ring-crest-turn': '0deg',
  '--m-ring-crest-filter': 'drop-shadow(0 1px 1px rgba(0,0,0,.24))',
})

/** Shared pieces for the classic chat rings. */
const tailFilter = (deep) =>
  `drop-shadow(1.5px 0 0 ${outline(deep)}) drop-shadow(0 1.5px 0 ${outline(deep)}) drop-shadow(0 3px 2px rgba(0,0,0,.2))`

const tailVars = (deep, size, right, bottom) => ({
  '--m-ring-jewel-mask': mask('tail'),
  '--m-ring-jewel-color': 'var(--m-ring-tail)',
  '--m-ring-jewel-size': `${size}px`,
  '--m-ring-jewel-right': `${right}px`,
  '--m-ring-jewel-bottom': `${bottom}px`,
  '--m-ring-jewel-turn': '0deg',
  '--m-ring-jewel-filter': tailFilter(deep),
})

const crestVars = (mark, deep, size, left, top) => ({
  '--m-ring-crest-mask': mask(mark),
  '--m-ring-crest-color': outline(deep),
  '--m-ring-crest-size': `${size}px`,
  '--m-ring-crest-left': `${left}px`,
  '--m-ring-crest-top': `${top}px`,
  '--m-ring-crest-turn': '0deg',
  '--m-ring-crest-filter': 'drop-shadow(0 1px 1px rgba(0,0,0,.26))',
})

const chatFill = (deep, tint = deep) => ({
  '--m-ring-outline': outline(deep),
  '--m-ring-border': `2px solid ${outline(deep)}`,
  '--m-ring-tail': `color-mix(in srgb, var(--m-bubble, #f7e4be) var(--m-ring-fill-bottom, 82%), ${tint})`,
  '--m-ring-fill': `linear-gradient(165deg, color-mix(in srgb, var(--m-bubble-hi, #efd2a0) var(--m-ring-fill-top, 84%), ${tint}), var(--m-ring-tail) 80%)`,
})

/** Scene-ring surface: mostly the scene's own bubble, with enough of the
 * ring's accent to tint it without lifting dark bubbles into gray. */
const sceneFill = (tint) =>
  `linear-gradient(152deg, color-mix(in srgb, var(--m-bubble-hi, #efd2a0) var(--m-ring-fill-top, 84%), ${tint}), color-mix(in srgb, var(--m-bubble, #f7e4be) var(--m-ring-fill-bottom, 82%), ${tint}))`

/**
 * The classic chat bubbles. Each copies a channel's cues from old MapleStory
 * chat — the cream Say bubble, the Whisper dashed rim, the blue Party bubble,
 * the Friend heart, the Guild shield, the Alliance twin shields, and the two
 * broadcast banners — but all shapes, icons and colors are drawn for this
 * theme rather than lifted from game art. Fills are mixed from the scene's own
 * bubble colors so light and dark modes keep readable ink.
 */
const RING_FRAMES = Object.freeze({
  say: Object.freeze({
    ...chatFill('#3a2a1b', '#c9a46e'),
    '--m-ring-radius': '16px 16px 8px 16px',
    '--m-ring-corner': '6px',
    '--m-ring-shape': 'round',
    '--m-ring-shadow':
      'var(--m-polish, inset 0 1px #ffffffcc), 0 0 0 2px color-mix(in srgb, #fff6e6 70%, transparent), 0 2px 8px color-mix(in srgb, #3a2a1b 22%, transparent)',
    ...tailVars('#3a2a1b', 26, -6, -11),
    ...crestVars('speech', '#3a2a1b', 20, -8, -10),
  }),
  whisper: Object.freeze({
    ...chatFill('#b54882', '#c4689a'),
    '--m-ring-border': `2px dashed ${outline('#b54882')}`,
    '--m-ring-radius': '18px 18px 9px 18px',
    '--m-ring-corner': '9px',
    '--m-ring-shape': 'squircle',
    '--m-ring-shadow':
      'var(--m-polish, inset 0 1px #ffffffcc), 0 0 0 2px color-mix(in srgb, #ffe2f0 70%, transparent), 0 0 13px color-mix(in srgb, #f08cc0 32%, transparent), 0 3px 9px color-mix(in srgb, #b54882 20%, transparent)',
    ...tailVars('#b54882', 25, -6, -10),
    ...crestVars('whisper', '#b54882', 20, -8, -10),
  }),
  party: Object.freeze({
    ...chatFill('#2f6fb8', '#3b80cc'),
    '--m-ring-radius': '14px 14px 5px 14px',
    '--m-ring-corner': '5px',
    '--m-ring-shape': 'round',
    '--m-ring-shadow':
      'var(--m-polish, inset 0 1px #ffffffcc), 0 0 0 2px color-mix(in srgb, #bfe2ff 72%, transparent), 0 3px 9px color-mix(in srgb, #1f4a7a 24%, transparent)',
    ...tailVars('#2f6fb8', 26, -6, -11),
    ...crestVars('party', '#2f6fb8', 20, -8, -10),
  }),
  friend: Object.freeze({
    ...chatFill('#2b8a78'),
    '--m-ring-radius': '20px 20px 9px 20px',
    '--m-ring-corner': '9px',
    '--m-ring-shape': 'superellipse(.8)',
    '--m-ring-shadow':
      'var(--m-polish, inset 0 1px #ffffffcc), 0 0 0 2px color-mix(in srgb, #c9f5e6 72%, transparent), 0 0 12px color-mix(in srgb, #6fd9c0 26%, transparent), 0 3px 9px color-mix(in srgb, #1f5a4d 22%, transparent)',
    ...tailVars('#2b8a78', 26, -6, -11),
    ...crestVars('friend', '#2b8a78', 19, -8, -10),
  }),
  guild: Object.freeze({
    ...chatFill('#2f7a4a', '#3a9159'),
    '--m-ring-radius': '12px 12px 5px 12px',
    '--m-ring-corner': '5px',
    '--m-ring-shape': 'bevel',
    '--m-ring-shadow':
      'var(--m-polish, inset 0 1px #ffffffcc), 0 0 0 2px color-mix(in srgb, #f0c45c 74%, transparent), 0 0 0 3px color-mix(in srgb, #2f7a4a 38%, transparent), 0 3px 9px color-mix(in srgb, #234a2c 24%, transparent)',
    ...tailVars('#2f7a4a', 26, -6, -11),
    '--m-ring-crest-mask': mask('guild'),
    '--m-ring-crest-color': outline('#b8862e'),
    '--m-ring-crest-size': '20px',
    '--m-ring-crest-left': '-8px',
    '--m-ring-crest-top': '-10px',
    '--m-ring-crest-turn': '0deg',
    '--m-ring-crest-filter': 'drop-shadow(0 1px 1px rgba(0,0,0,.28))',
  }),
  alliance: Object.freeze({
    ...chatFill('#9a6218', '#ad7220'),
    '--m-ring-radius': '12px 12px 5px 12px',
    '--m-ring-corner': '5px',
    '--m-ring-shape': 'squircle',
    '--m-ring-shadow':
      'var(--m-polish, inset 0 1px #ffffffcc), 0 0 0 2px color-mix(in srgb, #ffe6ad 74%, transparent), 0 0 0 3px color-mix(in srgb, #5b3e12 54%, var(--m-ink, #3b2a18)), 0 0 13px color-mix(in srgb, #e8b23c 24%, transparent)',
    ...tailVars('#9a6218', 26, -6, -11),
    ...crestVars('alliance', '#9a6218', 20, -8, -10),
  }),
  megaphone: Object.freeze({
    ...chatFill('#bf3a2c', '#dd5a3a'),
    '--m-ring-radius': '10px 10px 5px 10px',
    '--m-ring-corner': '5px',
    '--m-ring-shape': 'round',
    '--m-ring-fill':
      'linear-gradient(180deg, #bf3a2c 0 5px, color-mix(in srgb, #ffd9c7 72%, var(--m-ink, #3b2a18)) 5px 6px, transparent 6px), linear-gradient(160deg, color-mix(in srgb, var(--m-bubble-hi, #efd2a0) var(--m-ring-fill-top, 84%), #dd5a3a), color-mix(in srgb, var(--m-bubble, #f7e4be) var(--m-ring-fill-bottom, 82%), #dd5a3a) 82%)',
    '--m-ring-shadow':
      'var(--m-polish, inset 0 1px #ffffffcc), 0 0 0 2px color-mix(in srgb, #7c231a 58%, var(--m-ink, #3b2a18)), 0 0 12px color-mix(in srgb, #e2583e 28%, transparent), 0 3px 9px color-mix(in srgb, #6a1c12 28%, transparent)',
    '--m-ring-jewel-mask': mask('signal'),
    '--m-ring-jewel-color': outline('#bf3a2c'),
    '--m-ring-jewel-size': '19px',
    '--m-ring-jewel-right': '-8px',
    '--m-ring-jewel-bottom': '-8px',
    '--m-ring-jewel-turn': '0deg',
    '--m-ring-jewel-filter': 'drop-shadow(0 1px 1px rgba(0,0,0,.24))',
    ...crestVars('megaphone', '#bf3a2c', 24, -10, -14),
  }),
  smega: Object.freeze({
    ...chatFill('#1f5fa6', '#3b82cb'),
    '--m-ring-radius': '9px 9px 4px 9px',
    '--m-ring-corner': '4px',
    '--m-ring-shape': 'bevel',
    '--m-ring-fill':
      'linear-gradient(180deg, #1f5fa6 0 6px, #f2c45c 6px 7px, transparent 7px), linear-gradient(160deg, color-mix(in srgb, var(--m-bubble-hi, #efd2a0) var(--m-ring-fill-top, 84%), #3b82cb), color-mix(in srgb, var(--m-bubble, #f7e4be) var(--m-ring-fill-bottom, 82%), #3b82cb) 82%)',
    '--m-ring-shadow':
      'var(--m-polish, inset 0 1px #ffffffcc), 0 0 0 2px color-mix(in srgb, #f2c45c 74%, transparent), 0 0 0 3px color-mix(in srgb, #143d6e 62%, var(--m-ink, #3b2a18)), 0 0 15px color-mix(in srgb, #4fb3ff 30%, transparent), 0 3px 9px color-mix(in srgb, #143d6e 30%, transparent)',
    '--m-ring-jewel-mask': mask('star'),
    '--m-ring-jewel-color': outline('#c99a2e'),
    '--m-ring-jewel-size': '18px',
    '--m-ring-jewel-right': '-7px',
    '--m-ring-jewel-bottom': '-8px',
    '--m-ring-jewel-turn': '0deg',
    '--m-ring-jewel-filter':
      'drop-shadow(0 0 5px color-mix(in srgb, #f2c45c 72%, transparent)) drop-shadow(0 1px 1px rgba(0,0,0,.3))',
    '--m-ring-crest-mask': mask('megaphone'),
    '--m-ring-crest-color': outline('#c99a2e'),
    '--m-ring-crest-size': '25px',
    '--m-ring-crest-left': '-11px',
    '--m-ring-crest-top': '-15px',
    '--m-ring-crest-turn': '0deg',
    '--m-ring-crest-filter':
      'drop-shadow(0 0 6px color-mix(in srgb, #f2c45c 62%, transparent)) drop-shadow(0 1px 1px rgba(0,0,0,.3))',
  }),
  leaf: Object.freeze({
    '--m-ring-outline': outline('#8f3324'),
    '--m-ring-border': `2px solid ${outline('#8f3324')}`,
    '--m-ring-radius': '16px 16px 9px 16px',
    '--m-ring-corner': '9px',
    '--m-ring-fill': sceneFill('#cc6335'),
    '--m-ring-shadow':
      'var(--m-polish, inset 0 1px #ffffffcc), 0 0 0 2px color-mix(in srgb, #e6b45c 72%, transparent), 0 0 0 3px color-mix(in srgb, #7e2b1d 62%, var(--m-ink, #3b2a18)), 0 2px 8px color-mix(in srgb, #5a2a1a 24%, transparent)',
    '--m-ring-jewel-mask': mask('leaf'),
    '--m-ring-jewel-color': outline('#b53a26'),
    '--m-ring-jewel-size': '24px',
    '--m-ring-jewel-right': '-7px',
    '--m-ring-jewel-bottom': '-9px',
    '--m-ring-jewel-turn': '-12deg',
    '--m-ring-crest-mask': mask('leaf'),
    '--m-ring-crest-color': outline('#b8862e'),
    '--m-ring-crest-size': '15px',
    '--m-ring-crest-left': '-6px',
    '--m-ring-crest-top': '-8px',
    '--m-ring-crest-turn': '-20deg',
  }),
  snow: Object.freeze({
    '--m-ring-outline': outline('#4f8fb3'),
    '--m-ring-border': `2px solid ${outline('#4f8fb3')}`,
    '--m-ring-radius': '13px 13px 7px 13px',
    '--m-ring-corner': '7px',
    '--m-ring-shape': 'superellipse(.8)',
    '--m-ring-fill': sceneFill('#4f8fb3'),
    '--m-ring-shadow':
      'var(--m-polish, inset 0 1px #ffffffcc), 0 0 0 2px color-mix(in srgb, #eefaff 70%, transparent), 0 0 0 3px color-mix(in srgb, #4f8fb3 64%, var(--m-ink, #3b2a18)), 0 0 14px color-mix(in srgb, #8fd4f2 40%, transparent)',
    '--m-ring-jewel-mask': mask('snow'),
    '--m-ring-jewel-color': outline('#3e8fb8'),
    '--m-ring-jewel-size': '22px',
    '--m-ring-jewel-right': '-6px',
    '--m-ring-jewel-bottom': '-8px',
    '--m-ring-crest-mask': mask('snow'),
    '--m-ring-crest-color': outline('#3e8fb8'),
    '--m-ring-crest-size': '15px',
    '--m-ring-crest-left': '-6px',
    '--m-ring-crest-top': '-8px',
  }),
  petal: Object.freeze({
    '--m-ring-outline': outline('#b24d6e'),
    '--m-ring-border': `2px solid ${outline('#b24d6e')}`,
    '--m-ring-radius': '20px 20px 10px 20px',
    '--m-ring-corner': '10px',
    '--m-ring-fill': sceneFill('#cd6a8d'),
    '--m-ring-shadow':
      'var(--m-polish, inset 0 1px #ffffffcc), 0 0 0 2px color-mix(in srgb, #ffe1ea 70%, transparent), 0 0 0 3px color-mix(in srgb, #b24d6e 64%, var(--m-ink, #3b2a18)), 0 2px 9px color-mix(in srgb, #c05d7f 24%, transparent)',
    '--m-ring-jewel-mask': mask('petal'),
    '--m-ring-jewel-color': outline('#c24d74'),
    '--m-ring-jewel-size': '22px',
    '--m-ring-jewel-right': '-6px',
    '--m-ring-jewel-bottom': '-8px',
    '--m-ring-jewel-turn': '18deg',
    '--m-ring-crest-mask': mask('petal'),
    '--m-ring-crest-color': outline('#b24d6e'),
    '--m-ring-crest-size': '15px',
    '--m-ring-crest-left': '-6px',
    '--m-ring-crest-top': '-8px',
    '--m-ring-crest-turn': '-22deg',
  }),
  star: Object.freeze({
    '--m-ring-outline': outline('#b8862e'),
    '--m-ring-border': `2px solid ${outline('#b8862e')}`,
    '--m-ring-radius': '15px 15px 8px 15px',
    '--m-ring-corner': '8px',
    '--m-ring-shape': 'squircle',
    '--m-ring-fill': sceneFill('#b8862e'),
    '--m-ring-shadow':
      'var(--m-polish, inset 0 1px #ffffffcc), 0 0 0 2px color-mix(in srgb, #2f2a4f 70%, transparent), 0 0 0 3px color-mix(in srgb, #f7e08a 72%, transparent), 0 0 14px color-mix(in srgb, #ffd86b 36%, transparent)',
    '--m-ring-jewel-mask': mask('star'),
    '--m-ring-jewel-color': outline('#c99a2e'),
    '--m-ring-jewel-size': '24px',
    '--m-ring-jewel-right': '-7px',
    '--m-ring-jewel-bottom': '-9px',
    '--m-ring-jewel-filter':
      'drop-shadow(0 0 5px color-mix(in srgb, #ffd86b 62%, transparent)) drop-shadow(0 1px 1px rgba(0,0,0,.28))',
    '--m-ring-crest-mask': mask('spark'),
    '--m-ring-crest-color': outline('#c99a2e'),
    '--m-ring-crest-size': '15px',
    '--m-ring-crest-left': '-6px',
    '--m-ring-crest-top': '-8px',
  }),
  clock: Object.freeze({
    '--m-ring-outline': outline('#6e4d26'),
    '--m-ring-border': `2px solid ${outline('#6e4d26')}`,
    '--m-ring-radius': '11px 11px 6px 11px',
    '--m-ring-corner': '6px',
    '--m-ring-shape': 'bevel',
    '--m-ring-fill': sceneFill('#9c7747'),
    '--m-ring-shadow':
      'var(--m-polish, inset 0 1px #ffffffcc), 0 0 0 2px color-mix(in srgb, #e9cb8c 72%, transparent), 0 0 0 3px color-mix(in srgb, #6e4d26 64%, var(--m-ink, #3b2a18)), 0 2px 8px color-mix(in srgb, #5a4326 24%, transparent)',
    '--m-ring-jewel-mask': mask('clock'),
    '--m-ring-jewel-color': outline('#8f6939'),
    '--m-ring-jewel-size': '23px',
    '--m-ring-jewel-right': '-7px',
    '--m-ring-jewel-bottom': '-9px',
    '--m-ring-crest-mask': mask('clock'),
    '--m-ring-crest-color': outline('#8f6939'),
    '--m-ring-crest-size': '15px',
    '--m-ring-crest-left': '-6px',
    '--m-ring-crest-top': '-8px',
  }),
  neon: Object.freeze({
    '--m-ring-outline': outline('#1b8d9c'),
    '--m-ring-border': `2px solid ${outline('#1b8d9c')}`,
    '--m-ring-radius': '9px 9px 5px 9px',
    '--m-ring-corner': '5px',
    '--m-ring-fill': sceneFill('#27a6b8'),
    '--m-ring-shadow':
      'var(--m-polish, inset 0 1px #ffffffcc), 0 0 0 2px color-mix(in srgb, #ff6ac1 78%, transparent), 0 0 0 4px color-mix(in srgb, #1b1238 62%, var(--m-ink, #3b2a18)), 0 0 16px color-mix(in srgb, #39d9ff 40%, transparent)',
    '--m-ring-jewel-mask': mask('bolt'),
    '--m-ring-jewel-color': outline('#d61f8f'),
    '--m-ring-jewel-size': '22px',
    '--m-ring-jewel-right': '-7px',
    '--m-ring-jewel-bottom': '-9px',
    '--m-ring-jewel-filter':
      'drop-shadow(0 0 5px color-mix(in srgb, #ff6ac1 76%, transparent)) drop-shadow(0 1px 1px rgba(0,0,0,.28))',
    '--m-ring-crest-mask': mask('spark'),
    '--m-ring-crest-color': outline('#1b8d9c'),
    '--m-ring-crest-size': '16px',
    '--m-ring-crest-left': '-6px',
    '--m-ring-crest-top': '-8px',
  }),
})

/**
 * Ring families, in the order the settings page shows them. `plain` holds the
 * unadorned scene bubble; `chat` holds the eight classic chat bubbles; `scene`
 * holds the six ornamental rings tied to the scene presets.
 */
export const RING_GROUPS = Object.freeze([
  Object.freeze({ id: 'plain', rings: Object.freeze(['none']) }),
  Object.freeze({
    id: 'chat',
    rings: Object.freeze([
      'say',
      'whisper',
      'party',
      'friend',
      'guild',
      'alliance',
      'megaphone',
      'smega',
    ]),
  }),
  Object.freeze({
    id: 'scene',
    rings: Object.freeze(['leaf', 'snow', 'petal', 'star', 'clock', 'neon']),
  }),
])

/** Every ring id in settings order. */
export const RING_IDS = Object.freeze(RING_GROUPS.flatMap((group) => group.rings))

/**
 * Older code imported `CHAT_RINGS` for the full list. Keep that name as the
 * flat ring list so saved preferences and callers continue to validate, while
 * the new `RING_GROUPS` carries the family split.
 */
export const CHAT_RINGS = RING_IDS

/** Every custom property the ring layer drives; clearing them restores the base. */
export const RING_VARS = Object.freeze(Object.keys(BUBBLE_VARS))

/** The custom properties for one ring, complete with the plain-bubble base. */
export function ringVariables(id) {
  if (!Object.hasOwn(RING_FRAMES, id)) return { ...BUBBLE_VARS }
  return { ...BUBBLE_VARS, ...RING_FRAMES[id] }
}

/**
 * The bubble surface and its two ring studs, written against a selector so
 * the live message bubble and the settings preview share one rule set.
 */
export function bubbleRules(selector = '[data-message-bubble]') {
  return [
    [
      selector,
      'position:relative;' +
        'border:var(--m-ring-border,var(--m-bubble-border,var(--m-frame,1px solid #d5bfa8)));' +
        'border-radius:var(--m-ring-radius,var(--m-bubble-radius,var(--m-radius,16px)));' +
        'border-bottom-right-radius:var(--m-ring-corner,var(--m-bubble-corner,5px));' +
        'corner-shape:var(--m-ring-shape,var(--m-bubble-shape,var(--m-shape,round)));' +
        'background:var(--m-ring-fill,var(--m-bubble-fill,var(--m-corner,none),linear-gradient(165deg,var(--m-bubble-hi,#efd2a0),var(--m-ring-tail,var(--m-bubble,#f7e4be)) 80%)));' +
        'box-shadow:var(--m-ring-shadow,var(--m-bubble-shadow,var(--m-polish,inset 0 1px #ffffffcc),var(--m-float,0 2px 6px #6b462026)));' +
        'color:var(--m-ring-ink,inherit);',
    ],
    [
      `${selector}::before`,
      'content:"";position:absolute;z-index:2;pointer-events:none;' +
        'right:var(--m-ring-jewel-right,-7px);bottom:var(--m-ring-jewel-bottom,-8px);' +
        'width:var(--m-ring-jewel-size,22px);height:var(--m-ring-jewel-size,22px);' +
        'background:var(--m-ring-jewel-color,transparent);' +
        '-webkit-mask:var(--m-ring-jewel-mask,linear-gradient(transparent,transparent)) center / contain no-repeat;' +
        'mask:var(--m-ring-jewel-mask,linear-gradient(transparent,transparent)) center / contain no-repeat;' +
        'transform:rotate(var(--m-ring-jewel-turn,0deg));' +
        'filter:var(--m-ring-jewel-filter,drop-shadow(0 1px 1px rgba(0,0,0,.28)));',
    ],
    [
      `${selector}::after`,
      'content:"";position:absolute;z-index:2;pointer-events:none;' +
        'left:var(--m-ring-crest-left,-6px);top:var(--m-ring-crest-top,-8px);' +
        'width:var(--m-ring-crest-size,15px);height:var(--m-ring-crest-size,15px);' +
        'background:var(--m-ring-crest-color,transparent);' +
        '-webkit-mask:var(--m-ring-crest-mask,linear-gradient(transparent,transparent)) center / contain no-repeat;' +
        'mask:var(--m-ring-crest-mask,linear-gradient(transparent,transparent)) center / contain no-repeat;' +
        'transform:rotate(var(--m-ring-crest-turn,0deg));' +
        'filter:var(--m-ring-crest-filter,drop-shadow(0 1px 1px rgba(0,0,0,.24)));',
    ],
  ]
}

/** Preview sheet for the ring picker: the same rules on a sample bubble. */
export function ringPreviewCss() {
  return [
    '.m-ring-sample { display:inline-block; padding:10px 14px; font-size:12px; line-height:1.35; white-space:nowrap; }',
    ...bubbleRules('.m-ring-sample').map(
      ([selector, declarations]) => `${selector} { ${declarations} }`,
    ),
  ].join('\n')
}
