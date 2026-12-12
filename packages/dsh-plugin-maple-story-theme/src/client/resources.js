// Mounted views and in-flight requests are never eviction candidates.
export function trimAssets(cache, pinned, maxItems = 32, maxChars = 12 * 1024 * 1024) {
  let count = 0,
    chars = 0
  for (const path of [...cache.keys()].reverse()) {
    const entry = cache.get(path)
    if (entry.status === 'loading' || pinned(path)) continue
    const size = entry.url?.length ?? 0
    if (count >= maxItems || chars + size > maxChars) {
      cache.delete(path)
      continue
    }
    count++
    chars += size
  }
}

export function keyedListeners(onRelease) {
  const groups = new Map()
  return {
    has: (path) => groups.has(path),
    subscribe(path, listener) {
      if (!path) return () => {}
      const group = groups.get(path) ?? new Set()
      groups.set(path, group)
      group.add(listener)
      return () => {
        group.delete(listener)
        if (!group.size) {
          groups.delete(path)
          onRelease()
        }
      }
    },
    emit(path) {
      for (const fn of [...(groups.get(path) ?? [])]) fn()
    },
  }
}

export function boundedMap(limit) {
  const cache = new Map()
  return {
    get: (key) => cache.get(key),
    has: (key) => cache.has(key),
    delete: (key) => cache.delete(key),
    clear: () => cache.clear(),
    set(key, value) {
      cache.delete(key)
      cache.set(key, value)
      if (cache.size > limit) cache.delete(cache.keys().next().value)
    },
  }
}
