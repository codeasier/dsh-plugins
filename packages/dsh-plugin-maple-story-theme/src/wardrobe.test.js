import { describe, expect, it } from 'vitest'
import {
  FORMAT,
  galleryItems,
  loadLibrary,
  parseOutfit,
  remember,
  shuffleLook,
  undoLook,
} from './client/wardrobe.js'

describe('wardrobe library', () => {
  const state = {
    theme: 'snow',
    mascotAsset: 'heroes/a.gif',
    monsters: [null, null],
    sceneryAsset: null,
  }
  const original = { format: FORMAT, name: 'Ice', state }
  const normalize = (input) => ({ ...state, mascotAsset: input.mascotAsset })
  it('preserves exact settings and rejects incompatible or unsafe imports', () => {
    expect(parseOutfit(original, normalize)).toEqual(original)
    expect(parseOutfit({ ...original, format: 'future' }, normalize)).toBeNull()
    for (const mascotAsset of ['../a.gif', 'https://x/a.gif', '/test.png', '%2e%2e/test.png'])
      expect(parseOutfit({ ...original, state: { ...state, mascotAsset } }, normalize)).toBeNull()
    expect(
      parseOutfit({ ...original, state: { ...state, theme: 'unknown' } }, normalize),
    ).toBeNull()
  })
  it('loads outfits saved before chat rings existed', () => {
    const withRing = (input) => ({
      ...state,
      ring: input.ring ?? 'none',
      mascotAsset: input.mascotAsset,
    })
    expect(parseOutfit(original, withRing)).toEqual({
      format: FORMAT,
      name: 'Ice',
      state: { ...state, ring: 'none' },
    })
    const ringed = { ...original, state: { ...state, ring: 'snow' } }
    expect(parseOutfit(ringed, withRing)).toEqual(ringed)
  })
  it('restores valid entries once and discards retired favorites', () => {
    const data = { outfits: [original, {}, original], favorites: ['a.gif', 'a.gif', 'retired.png'] }
    expect(loadLibrary({ getItem: () => JSON.stringify(data) }, normalize, /retired/)).toEqual({
      outfits: [original],
      favorites: ['a.gif'],
      recent: [],
    })
  })
  it('intersects history with category and search without losing order', () => {
    const recent = remember(['x', 'a', 'b'], 'b')
    expect(recent).toEqual(['b', 'x', 'a'])
    expect(
      galleryItems(
        [
          { id: 'a', name: 'Ice' },
          { id: 'b', name: 'ICE CAVE' },
        ],
        'recent',
        { recent },
        'ice',
      ).map((i) => i.id),
    ).toEqual(['b', 'a'])
    expect(
      remember(
        Array.from({ length: 50 }, (_, i) => i),
        'new',
      ),
    ).toHaveLength(36)
  })
  it('changes scene without disturbing glass and retains missing slots', () => {
    const patch = shuffleLook(
      state,
      [{ id: 'snow' }, { id: 'town', wallpaper: 'town.jpg' }],
      [{ id: 'bosses', items: [{ id: 'boss.gif' }] }],
    )
    expect(patch).toEqual({
      theme: 'town',
      sceneryAsset: 'town.jpg',
      wallpaperLinked: true,
      mascotAsset: 'heroes/a.gif',
      monsters: [null, 'boss.gif'],
    })
  })
})

it('undo preserves subsequent sliders, custom wallpaper and individual companions', () => {
  const before = { theme: 'a', sceneryAsset: 'a.jpg', glass: 0.5, monsters: ['a', 'b'] }
  const after = { theme: 'b', sceneryAsset: 'b.jpg', glass: 0.7, monsters: ['c', 'd'] }
  const change = { before, after }
  expect(undoLook(change, after)).toEqual(before)
  expect(
    undoLook(change, { ...after, glass: 0.8, sceneryAsset: 'custom.jpg', monsters: ['e', 'd'] }),
  ).toEqual({ monsters: ['e', 'b'] })
  expect(undoLook(change, before)).toBeNull()
  expect(undoLook({ before, after: before }, before)).toBeNull()
})
