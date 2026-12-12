// A single hand-drawn upper-left facet. Mirror it around the panel, never tile it
// along the edge or clip the contents (pet overhangs and focus rings need space).
const corners = {
  henesys: ['14px', 'squircle', 'M3 14V7H5V5H7V3H19V5H9V7H7V9H5V14Z M8 8H11V11H8Z'],
  ellinia: ['22px 8px', 'round', 'M3 21Q4 3 22 3Q17 12 8 13L17 6Q9 8 3 21Z'],
  blackmage: ['9px', 'bevel', 'M2 12L12 2H23L13 4L4 13L2 23Z M9 12L12 8L15 12L12 16Z'],
  kerning: ['5px 15px', 'bevel', 'M2 20V3H19V5H4V20Z M7 13V8H12V10H9V13Z'],
  elnath: [
    '16px',
    'superellipse(.7)',
    'M2 16L6 7L16 2L24 2L9 9Z M3 18L10 10L8 16Z M12 8L22 4L16 8Z',
  ],
  sakura: [
    '23px 13px',
    'round',
    'M5 15Q4 7 11 6L10 9L14 6Q13 13 5 15Z M13 13Q15 7 21 9Q18 14 13 13Z',
  ],
  'town-henesys': [
    '10px',
    'squircle',
    'M3 13V6L6 3H22V5H7L5 7V13Z M8 10a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  ],
  'town-ellinia': ['8px 20px', 'round', 'M2 22Q2 4 21 3Q6 7 4 22Z M7 13Q9 6 18 8Q15 14 7 13Z'],
  'town-orbis': [
    '18px',
    'superellipse(.8)',
    'M2 19Q3 3 21 2Q6 6 2 19Z M12 6L14 10L18 12L14 13L12 18L11 13L7 12L11 10Z',
  ],
  'town-ludibrium': ['13px', 'squircle', 'M4 5H9V10H4Z M11 5H16V10H11Z M4 12H9V17H4Z'],
  'town-time': [
    '12px',
    'bevel',
    'M3 20A17 17 0 0 1 20 3V5A15 15 0 0 0 5 20Z M9 9L11 8L14 13L13 14Z M15 7H17V10H15Z M7 15H10V17H7Z',
  ],
}

// Horizontal inlays occupy the rim only, clear of text and action buttons.
const inlays = {
  henesys: 'M0 4H10V2H18V4H30V6H18V4 M34 4H44',
  ellinia: 'M0 6Q9 1 18 4T36 3L44 2M12 3Q16 0 21 2Q17 5 12 3',
  blackmage: 'M0 4H13L17 1L21 4L17 7L13 4M21 4H30L33 1L36 4H44',
  kerning: 'M0 6H8L12 2H27M18 6H32L36 2H44',
  elnath: 'M0 4H12L16 1L20 4L16 7L12 4M20 4H44M25 1L28 4L25 7M30 1L33 4L30 7',
  sakura: 'M0 5Q11 1 19 5Q17 1 21 1L23 4Q28 0 29 4Q26 7 19 5T44 4',
  'town-henesys': 'M0 3H10V6H16V3H44M24 6H38',
  'town-ellinia': 'M0 5Q7 0 14 5T28 5T42 5M7 3L10 6M28 5L31 1',
  'town-orbis': 'M0 4H15L20 3L22 1L24 3L29 4L24 5L22 7L20 5L15 4M29 4H44',
  'town-ludibrium': 'M0 2H6V6H0ZM10 2H20V6H10ZM24 2H30V6H24ZM34 2H44V6H34Z',
  'town-time': 'M0 5H44M6 5V2M12 5V3M18 5V3M24 5V1M30 5V3M36 5V3',
}

export function surfaceTokens(scene, mode) {
  const [radius, shape, path] = corners[scene.id]
  const role = scene[mode]
  const day = mode === 'light'
  const color = scene.id === 'elnath' ? (day ? '#359AAF' : '#73D9C8') : role.accent
  const tiles = [
    '',
    'translate(26 0) scale(-1 1)',
    'translate(0 26) scale(1 -1)',
    'translate(26 26) scale(-1 -1)',
  ].map((transform, i) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 26 26"><path transform="${transform}" d="${path}" fill="${color}" opacity=".42"/></svg>`
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${i % 2 ? 'right' : 'left'} ${i < 2 ? 'top' : 'bottom'} / 21px 21px no-repeat`
  })
  const rim = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 8"><path d="${inlays[scene.id]}" fill="none" stroke="${color}" stroke-width="1.3" opacity=".68"/></svg>`
  return {
    '--m-inlay': `url("data:image/svg+xml,${encodeURIComponent(rim)}") center bottom / 44px 8px no-repeat`,
    '--m-corner': tiles[0].replace('21px 21px', '15px 15px'),
    '--m-cap': tiles.slice(0, 2).join(', '),
    '--m-radius': radius,
    '--m-shape': shape,
    '--m-facets': tiles.join(', '),
    '--m-light': color,
    '--m-edge': `color-mix(in srgb, ${role.brand} ${day ? 27 : 34}%, ${role.line}55)`,
    '--m-reading-light': `linear-gradient(90deg, transparent, ${role.surface}24 17%, ${role.surface}24 83%, transparent)`,
    '--m-side-light': `linear-gradient(155deg, ${role.sidebar}52, ${role.sidebar}26 62%, ${role.sidebar}40)`,
    '--m-sill': `0 2px 0 ${role.brand}${day ? '30' : '40'}`,
    '--m-float': `0 2px 6px ${role.shadow}${day ? '16' : '32'}`,
    '--m-depth': `0 2px 3px ${role.shadow}12, 0 9px 26px ${role.shadow}${day ? '19' : '55'}`,
    '--m-polish': `inset 0 1px ${day ? '#ffffffed' : '#ffffff29'}, inset 0 -2px ${role.brand}15`,
    '--m-halo': `0 0 0 3px ${color}1c, 0 5px 22px ${color}21`,
    '--m-paper': `linear-gradient(150deg, ${role.surface}, ${role.bg})`,
    '--m-code': role.code,
    '--m-reflection': `linear-gradient(117deg, ${color}12, transparent 26%, transparent 75%, ${role.brand}0d)`,
  }
}
