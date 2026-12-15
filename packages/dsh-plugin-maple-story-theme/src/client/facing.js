import { validPath } from './wardrobe.js'

/**
 * Which way a collection sprite looks.
 *
 * The collection has no facing metadata, but the folders follow the game's own
 * drawing convention: monsters and bosses face left toward the player, heroes
 * face right. Those become the per-category default, and a sprite that breaks
 * the convention can be given its own value from the gallery; `front` marks a
 * symmetric drawing that must never be mirrored.
 */
export const FACING_KEY = 'dsh.maple-story-theme.facing.v1'

/** Every facing a sprite can declare, in gallery order. */
export const FACINGS = Object.freeze(['left', 'right', 'front'])

/** Most overrides kept; the collection itself is smaller than this. */
export const FACING_LIMIT = 256

/** The side each portrait has to look at: the assistant stands left of the
 * reply and the player right of their own message, so both look inward. */
export const PORTRAIT_FACING = Object.freeze({ assistant: 'right', user: 'left' })

/** Default facing per collection category. */
const CATEGORY_FACING = Object.freeze({
  monsters: 'left',
  bosses: 'left',
  heroes: 'right',
  stills: 'front',
})

/** Collection folder to category, longest first so nested folders resolve. */
const CATEGORY_PREFIXES = Object.freeze([
  ['thumbs/wallpapers_desktop/', 'wallpapers'],
  ['wallpapers/desktop/', 'wallpapers'],
  ['sprites/monsters/', 'monsters'],
  ['sprites/bosses/', 'bosses'],
  ['heroes/sprites/', 'heroes'],
  ['sprites/png/', 'stills'],
  ['thumbs/maps/', 'maps'],
  ['maps/', 'maps'],
])

/**
 * The collection category a saved path belongs to.
 * @param path - Collection-relative image path.
 * @returns The category id, or `''` when the path is outside the collection.
 */
export function categoryOf(path) {
  if (typeof path !== 'string') return ''
  for (const [prefix, category] of CATEGORY_PREFIXES) {
    if (path.startsWith(prefix)) return category
  }
  return ''
}

/**
 * The facing the artwork itself follows without an override.
 * @param category - Collection category id.
 * @returns `left`, `right`, or `front`.
 */
export function defaultFacing(category) {
  return CATEGORY_FACING[category] ?? 'front'
}

/**
 * The facing a sprite is shown with: an explicit override wins over the
 * category default; a path the collection does not own stays `front`.
 * @param path - Collection-relative image path.
 * @param overrides - Saved override map.
 * @param category - Category of `path`; derived from the path when omitted.
 * @returns The resolved facing.
 */
export function facingFor(path, overrides, category = categoryOf(path)) {
  if (typeof path !== 'string' || path === '') return 'front'
  const override = overrides?.[path]
  if (FACINGS.includes(override)) return override
  return category === '' ? 'front' : defaultFacing(category)
}

/**
 * Whether a portrait role has to mirror a sprite that looks the wrong way.
 * @param role - Portrait slot: `assistant` or `user`.
 * @param facing - The sprite's resolved facing.
 * @returns True when the image must be mirrored horizontally.
 */
export function portraitFlip(role, facing) {
  const target = PORTRAIT_FACING[role]
  if (target === undefined || facing === 'front') return false
  return facing !== target
}

/**
 * A copy of the override map with one sprite's facing saved.
 * @param overrides - The current map.
 * @param path - Collection-relative image path.
 * @param facing - One of {@link FACINGS}, or `null` to drop the override.
 * @returns The new map, or the same map when nothing changes.
 */
export function withFacing(overrides, path, facing) {
  if (typeof path !== 'string' || !validPath(path)) return overrides
  const current = overrides?.[path]
  if (facing === null || facing === undefined) {
    if (current === undefined) return overrides
    const next = { ...overrides }
    delete next[path]
    return next
  }
  if (!FACINGS.includes(facing) || current === facing) return overrides
  return { ...overrides, [path]: facing }
}

/**
 * Read the saved overrides, dropping anything an older or foreign build wrote.
 * @param storage - Browser storage, when available.
 * @returns A safe override map.
 */
export function readFacing(storage) {
  const result = {}
  let raw
  try {
    raw = storage?.getItem(FACING_KEY)
  } catch {
    return result
  }
  if (typeof raw !== 'string' || raw === '') return result
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return result
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return result
  for (const [path, facing] of Object.entries(parsed)) {
    if (Object.keys(result).length >= FACING_LIMIT) break
    if (!validPath(path) || !FACINGS.includes(facing)) continue
    result[path] = facing
  }
  return result
}

/**
 * Persist the override map; a blocked or full storage must not break the page.
 * @param storage - Browser storage, when available.
 * @param overrides - The map to save.
 */
export function writeFacing(storage, overrides) {
  try {
    storage?.setItem(FACING_KEY, JSON.stringify(overrides ?? {}))
  } catch {
    /* Session only. */
  }
}
