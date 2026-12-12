import { expect, it, vi } from 'vitest'
import { boundedMap, keyedListeners, trimAssets } from './client/resources.js'

it('retains active and pending assets outside the idle budget', () => {
  const cache = new Map([
    ['hero', { url: 'hero' }],
    ['old', { url: '123' }],
    ['pending', { status: 'loading' }],
    ['large', { url: '12345' }],
    ['new', { url: 'abc' }],
  ])
  trimAssets(cache, (path) => path === 'hero', 32, 4)
  expect([...cache.keys()]).toEqual(['hero', 'pending', 'new'])
  trimAssets(cache, () => false, 1)
  expect([...cache.keys()]).toEqual(['pending', 'new'])
})
it('notifies only the requested sprite and releases the last observer', () => {
  const release = vi.fn(),
    one = vi.fn(),
    two = vi.fn(),
    watch = keyedListeners(release)
  const off = watch.subscribe('a', one),
    other = watch.subscribe('a', two)
  watch.subscribe('b', two)
  off()
  expect(release).not.toHaveBeenCalled()
  watch.emit('a')
  other()
  watch.emit('a')
  expect(one).not.toHaveBeenCalled()
  expect(two).toHaveBeenCalledTimes(1)
  expect(release).toHaveBeenCalledTimes(1)
  expect(watch.has('a')).toBe(false)
})
it('limits prepared copies and clears them on teardown', () => {
  const cache = boundedMap(2)
  cache.set('a', 1)
  cache.set('b', 2)
  cache.set('a', 3)
  cache.set('c', 4)
  expect(cache.get('a')).toBe(3)
  expect(cache.has('b')).toBe(false)
  cache.clear()
  expect(cache.has('c')).toBe(false)
})
