export const LIBRARY_KEY = 'dsh.maple-story-theme.library.v1'
export const FORMAT = 'maple-outfit/1'
export const LIMIT = 24

export function remember(ids, id) {
  return [id, ...ids.filter((value) => value !== id)].slice(0, 36)
}

export function galleryItems(items, filter, library, query) {
  const needle = query.trim().toLowerCase()
  const matching = items.filter((item) => item.name.toLowerCase().includes(needle))
  if (filter === 'all') return matching
  const byId = new Map(matching.map((item) => [item.id, item]))
  return library[filter].map((id) => byId.get(id)).filter(Boolean)
}

export function shuffleLook(state, scenes, categories, random = Math.random) {
  const pick = (items) => items[Math.floor(random() * items.length)]
  const scene = pick(scenes.filter((entry) => entry.id !== state.theme))
  const sprite = (id) => pick(categories.find((category) => category.id === id)?.items ?? [])?.id
  return {
    theme: scene.id,
    wallpaperLinked: true,
    sceneryAsset: scene.wallpaper,
    mascotAsset: sprite('heroes') ?? state.mascotAsset,
    monsters: [sprite('monsters') ?? state.monsters[0], sprite('bosses') ?? state.monsters[1]],
  }
}

export function validPath(path) {
  return (
    typeof path === 'string' &&
    path.length <= 512 &&
    !/[\\:%?#\p{Cc}]/u.test(path) &&
    path.split('/').every((part) => part && part !== '.' && part !== '..') &&
    /\.(gif|png|webp|jpe?g)$/i.test(path)
  )
}

export function parseOutfit(data, normalize) {
  if (data?.format !== FORMAT || typeof data.name !== 'string') return null
  const name = data.name.trim()
  if (!name || name.length > 32 || !data.state || typeof data.state !== 'object') return null
  const state = normalize(data.state)
  for (const [key, value] of Object.entries(state)) {
    if (
      ['assistantAsset', 'assistant', 'petAsset'].includes(key) &&
      !Object.hasOwn(data.state, key)
    )
      continue
    // Outfits saved before chat rings existed carry no `ring` field.
    if (key === 'ring' && !Object.hasOwn(data.state, key) && value === 'none') continue
    if (JSON.stringify(value) !== JSON.stringify(data.state[key])) return null
  }
  if (
    ![
      state.sceneryAsset,
      state.mascotAsset,
      state.assistantAsset ?? null,
      state.petAsset ?? null,
      ...state.monsters,
    ].every((path) => path === null || validPath(path))
  )
    return null
  return { format: FORMAT, name, state }
}

export function loadLibrary(storage, normalize, retired) {
  const library = { favorites: [], recent: [], outfits: [] }
  try {
    const data = JSON.parse(storage?.getItem(LIBRARY_KEY) ?? '{}')
    for (const key of ['favorites', 'recent']) {
      if (Array.isArray(data[key]))
        library[key] = [...new Set(data[key].filter((id) => validPath(id) && !retired.test(id)))]
    }
    if (Array.isArray(data.outfits))
      for (const entry of data.outfits.slice(0, LIMIT)) {
        const outfit = parseOutfit(entry, normalize)
        if (outfit && !library.outfits.some((item) => item.name === outfit.name))
          library.outfits.push(outfit)
      }
  } catch {
    /* A damaged library never changes the active theme. */
  }
  return library
}

// A scene and its wallpaper form one choice. Never restore half of that choice.
export function undoLook(change, current) {
  if (!change) return null
  const { before, after } = change
  const groups = [
    ['theme', 'sceneryAsset', 'wallpaperLinked'],
    ['mascot', 'mascotAsset'],
  ]
  const grouped = new Set(groups.flat())
  for (const key of Object.keys(before))
    if (!grouped.has(key) && key !== 'monsters') groups.push([key])
  const patch = {}
  for (const keys of groups) {
    if (keys.every((key) => current[key] === after[key])) {
      for (const key of keys) if (before[key] !== after[key]) patch[key] = before[key]
    }
  }
  const slots = current.monsters.map((item, i) =>
    item === after.monsters[i] ? before.monsters[i] : item,
  )
  if (slots.some((item, i) => item !== current.monsters[i])) patch.monsters = slots
  return Object.keys(patch).length ? patch : null
}
