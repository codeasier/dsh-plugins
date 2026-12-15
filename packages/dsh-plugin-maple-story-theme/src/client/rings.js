import { ORNAMENTS } from './materials.js'

/** Turn an ornament silhouette into a mask URL a CSS variable can carry. */
const mask = (name) =>
  `url("data:image/svg+xml,${encodeURIComponent(ORNAMENTS[name] ?? ORNAMENTS.leaf)}")`

/**
 * Shared bubble geometry and surface. Every value is a custom property so the
 * settings preview can mount the same rules with a ring's variables inline,
 * while the live page receives the equipped ring's variables on `<body>`.
 * The last line of the bubble is the speech corner; there is no loose tail, so
 * the bottom-right corner stays clean in every ring and scene.
 */
const BUBBLE_VARS = Object.freeze({
  '--m-ring-border': 'var(--m-frame, 1px solid #d5bfa8)',
  '--m-ring-radius': 'var(--m-radius, 16px)',
  '--m-ring-corner': '5px',
  '--m-ring-shape': 'var(--m-shape, round)',
  '--m-ring-fill':
    'var(--m-corner, none), linear-gradient(165deg, var(--m-bubble-hi, #efd2a0), var(--m-bubble, #f7e4be) 80%)',
  '--m-ring-shadow': 'var(--m-polish, inset 0 1px #ffffffcc), var(--m-float, 0 2px 6px #6b462026)',
  '--m-ring-ink': 'inherit',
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

/**
 * The six rings and the plain bubble. Each ring sets its own band, surface
 * tint, corner shape and two studs; the plain bubble keeps the scene's frame
 * and corner treatment with a tidy speech corner instead of a loose tail.
 */
const RING_FRAMES = Object.freeze({
  leaf: Object.freeze({
    '--m-ring-border': '2px solid #8f3324',
    '--m-ring-radius': '16px 16px 9px 16px',
    '--m-ring-corner': '9px',
    '--m-ring-fill':
      'linear-gradient(152deg, color-mix(in srgb, var(--m-bubble-hi, #efd2a0) 72%, #fff4dd), color-mix(in srgb, var(--m-bubble, #f7e4be) 76%, #e8b56e))',
    '--m-ring-shadow':
      '0 0 0 2px #e6b45c, 0 0 0 3px #7e2b1d, 0 2px 8px #5a2a1a33, inset 0 1px 0 #fff6e2cc',
    '--m-ring-jewel-mask': mask('leaf'),
    '--m-ring-jewel-color': '#b53a26',
    '--m-ring-jewel-size': '24px',
    '--m-ring-jewel-right': '-7px',
    '--m-ring-jewel-bottom': '-9px',
    '--m-ring-jewel-turn': '-12deg',
    '--m-ring-crest-mask': mask('leaf'),
    '--m-ring-crest-color': '#d29a3f',
    '--m-ring-crest-size': '15px',
    '--m-ring-crest-left': '-6px',
    '--m-ring-crest-top': '-8px',
    '--m-ring-crest-turn': '-20deg',
  }),
  snow: Object.freeze({
    '--m-ring-border': '2px solid #6aaed0',
    '--m-ring-radius': '13px 13px 7px 13px',
    '--m-ring-corner': '7px',
    '--m-ring-shape': 'superellipse(.8)',
    '--m-ring-fill':
      'linear-gradient(152deg, color-mix(in srgb, var(--m-bubble-hi, #efd2a0) 68%, #ecf9ff), color-mix(in srgb, var(--m-bubble, #f7e4be) 74%, #b9e2f4))',
    '--m-ring-shadow':
      '0 0 0 2px #eefaff, 0 0 0 3px #4f8fb3, 0 0 14px #8fd4f266, inset 0 1px 0 #ffffffdd',
    '--m-ring-jewel-mask': mask('snow'),
    '--m-ring-jewel-color': '#3e8fb8',
    '--m-ring-jewel-size': '22px',
    '--m-ring-jewel-right': '-6px',
    '--m-ring-jewel-bottom': '-8px',
    '--m-ring-crest-mask': mask('snow'),
    '--m-ring-crest-color': '#66b1d5',
    '--m-ring-crest-size': '15px',
    '--m-ring-crest-left': '-6px',
    '--m-ring-crest-top': '-8px',
  }),
  petal: Object.freeze({
    '--m-ring-border': '2px solid #c96081',
    '--m-ring-radius': '20px 20px 10px 20px',
    '--m-ring-corner': '10px',
    '--m-ring-fill':
      'linear-gradient(152deg, color-mix(in srgb, var(--m-bubble-hi, #efd2a0) 68%, #fff0f4), color-mix(in srgb, var(--m-bubble, #f7e4be) 74%, #f4b8c9))',
    '--m-ring-shadow':
      '0 0 0 2px #ffe1ea, 0 0 0 3px #b24d6e, 0 2px 9px #c05d7f33, inset 0 1px 0 #fff7f9cc',
    '--m-ring-jewel-mask': mask('petal'),
    '--m-ring-jewel-color': '#d65f87',
    '--m-ring-jewel-size': '22px',
    '--m-ring-jewel-right': '-6px',
    '--m-ring-jewel-bottom': '-8px',
    '--m-ring-jewel-turn': '18deg',
    '--m-ring-crest-mask': mask('petal'),
    '--m-ring-crest-color': '#e890ac',
    '--m-ring-crest-size': '15px',
    '--m-ring-crest-left': '-6px',
    '--m-ring-crest-top': '-8px',
    '--m-ring-crest-turn': '-22deg',
  }),
  star: Object.freeze({
    '--m-ring-border': '2px solid #d9aa3e',
    '--m-ring-radius': '15px 15px 8px 15px',
    '--m-ring-corner': '8px',
    '--m-ring-shape': 'squircle',
    '--m-ring-fill':
      'linear-gradient(152deg, color-mix(in srgb, var(--m-bubble-hi, #efd2a0) 66%, #ece6ff), color-mix(in srgb, var(--m-bubble, #f7e4be) 72%, #b7a9f0))',
    '--m-ring-shadow':
      '0 0 0 2px #2f2a4f, 0 0 0 3px #f7e08a, 0 0 14px #ffd86b55, inset 0 1px 0 #fff8d8dd',
    '--m-ring-jewel-mask': mask('star'),
    '--m-ring-jewel-color': '#f2c14e',
    '--m-ring-jewel-size': '24px',
    '--m-ring-jewel-right': '-7px',
    '--m-ring-jewel-bottom': '-9px',
    '--m-ring-jewel-filter': 'drop-shadow(0 0 5px #ffd86bcc) drop-shadow(0 1px 1px #3a2a0a88)',
    '--m-ring-crest-mask': mask('spark'),
    '--m-ring-crest-color': '#e8b23c',
    '--m-ring-crest-size': '15px',
    '--m-ring-crest-left': '-6px',
    '--m-ring-crest-top': '-8px',
  }),
  clock: Object.freeze({
    '--m-ring-border': '2px solid #8f6939',
    '--m-ring-radius': '11px 11px 6px 11px',
    '--m-ring-corner': '6px',
    '--m-ring-shape': 'bevel',
    '--m-ring-fill':
      'linear-gradient(152deg, color-mix(in srgb, var(--m-bubble-hi, #efd2a0) 72%, #fff2d2), color-mix(in srgb, var(--m-bubble, #f7e4be) 78%, #d8b980))',
    '--m-ring-shadow':
      '0 0 0 2px #e9cb8c, 0 0 0 3px #6e4d26, 0 2px 8px #5a432633, inset 0 1px 0 #fff4dacc',
    '--m-ring-jewel-mask': mask('clock'),
    '--m-ring-jewel-color': '#7c5a2e',
    '--m-ring-jewel-size': '23px',
    '--m-ring-jewel-right': '-7px',
    '--m-ring-jewel-bottom': '-9px',
    '--m-ring-crest-mask': mask('clock'),
    '--m-ring-crest-color': '#b98d4e',
    '--m-ring-crest-size': '15px',
    '--m-ring-crest-left': '-6px',
    '--m-ring-crest-top': '-8px',
  }),
  neon: Object.freeze({
    '--m-ring-border': '2px solid #27d6e8',
    '--m-ring-radius': '9px 9px 5px 9px',
    '--m-ring-corner': '5px',
    '--m-ring-fill':
      'linear-gradient(152deg, color-mix(in srgb, var(--m-bubble-hi, #efd2a0) 72%, #dff9ff), color-mix(in srgb, var(--m-bubble, #f7e4be) 70%, #b79cff))',
    '--m-ring-shadow':
      '0 0 0 2px #ff6ac1, 0 0 0 4px #1b1238, 0 0 16px #39d9ff66, inset 0 1px 0 #ffffff55',
    '--m-ring-jewel-mask': mask('bolt'),
    '--m-ring-jewel-color': '#ff6ac1',
    '--m-ring-jewel-size': '22px',
    '--m-ring-jewel-right': '-7px',
    '--m-ring-jewel-bottom': '-9px',
    '--m-ring-jewel-filter': 'drop-shadow(0 0 5px #ff6ac1cc) drop-shadow(0 1px 1px #1b123888)',
    '--m-ring-crest-mask': mask('spark'),
    '--m-ring-crest-color': '#3fd8dc',
    '--m-ring-crest-size': '16px',
    '--m-ring-crest-left': '-6px',
    '--m-ring-crest-top': '-8px',
  }),
})

/** Ring ids in the order the settings page shows them. */
export const CHAT_RINGS = Object.freeze(['none', 'leaf', 'snow', 'petal', 'star', 'clock', 'neon'])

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
        'border:var(--m-ring-border,var(--m-frame,1px solid #d5bfa8));' +
        'border-radius:var(--m-ring-radius,var(--m-radius,16px));' +
        'border-bottom-right-radius:var(--m-ring-corner,5px);' +
        'corner-shape:var(--m-ring-shape,var(--m-shape,round));' +
        'background:var(--m-ring-fill,var(--m-corner,none),linear-gradient(165deg,var(--m-bubble-hi,#efd2a0),var(--m-bubble,#f7e4be) 80%));' +
        'box-shadow:var(--m-ring-shadow,0 2px 6px #6b462026);' +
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
    '.m-ring-sample { display:inline-block; padding:8px 12px; font-size:12px; line-height:1.35; white-space:nowrap; }',
    ...bubbleRules('.m-ring-sample').map(
      ([selector, declarations]) => `${selector} { ${declarations} }`,
    ),
  ].join('\n')
}
