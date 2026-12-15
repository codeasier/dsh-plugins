import { expect, it, vi } from 'vitest'
import { assistantCss, dragHandlers, readPositions } from './client/identity.js'
import { FORMAT, parseOutfit } from './client/wardrobe.js'

it('restores normalized points and ignores invalid coordinates', () => {
  expect(
    readPositions({ getItem: () => JSON.stringify({ pet: [0, 1], m0: [3, 4], m1: ['x', 0] }) }),
  ).toEqual({ pet: [0, 1] })
})
it('separates clicks and drags, clamping the whole pet within the viewport', () => {
  vi.stubGlobal('window', { innerWidth: 500, innerHeight: 300 })
  try {
    const poke = vi.fn(),
      commit = vi.fn(),
      events = dragHandlers({ current: null }, commit, poke)
    const e = {
      button: 0,
      isPrimary: true,
      pointerId: 1,
      clientX: 30,
      clientY: 30,
      currentTarget: {
        setPointerCapture() {},
        getBoundingClientRect: () => ({ left: 10, top: 10, width: 40, height: 40 }),
        style: {},
      },
    }
    events.onPointerDown(e)
    events.onPointerUp(e)
    expect(poke).toHaveBeenCalledTimes(1)
    events.onPointerDown(e)
    events.onPointerMove({ ...e, clientX: 800, clientY: -10 })
    events.onPointerUp(e)
    expect(commit).toHaveBeenCalledWith([1, 0])
    expect(poke).toHaveBeenCalledTimes(1)
  } finally {
    vi.unstubAllGlobals()
  }
})
it('uses the assistant image only for response rows', () => {
  expect(assistantCss('data:image/gif;base64,AA')).toContain('data-chat-flow-kind="assistant-step"')
  expect(assistantCss()).toContain('🧙')
})
it('places the portrait on the response row, streaming or settled', () => {
  const css = assistantCss('data:image/gif;base64,AA')
  expect(css).toContain(
    '[data-chat-flow-kind="assistant-step"][data-chat-group-part="response"]{position:relative;min-height:36px}',
  )
  // The row itself carries the portrait, so no selection marker is needed and
  // the portrait does not move when a streaming reply settles.
  expect(css).not.toContain('data-text-interaction-source')
  expect(css).toMatch(/::before\{content:/)
  expect(css).toContain('@media(max-width:680px)')
})
it('mirrors an assistant portrait that looks the other way', () => {
  expect(assistantCss('data:image/gif;base64,AA', true)).toContain('transform:scaleX(-1)')
  expect(assistantCss('data:image/gif;base64,AA', false)).not.toContain('scaleX(-1)')
  // The built-in emoji fallback has no artwork to mirror.
  expect(assistantCss(undefined, true)).toContain('🧙')
  expect(assistantCss(undefined, true)).not.toContain('scaleX(-1)')
})
it('migrates legacy outfits without accepting external avatar references', () => {
  const legacy = {
    name: 'Winter',
    format: FORMAT,
    state: { mascotAsset: null, sceneryAsset: null, monsters: [null, null] },
  }
  const normalize = (state) => ({ assistant: true, assistantAsset: null, petAsset: null, ...state })
  expect(parseOutfit(legacy, normalize)?.state.assistant).toBe(true)
  expect(
    parseOutfit(
      { ...legacy, state: { ...legacy.state, assistantAsset: 'https://example.org/a.png' } },
      normalize,
    ),
  ).toBeNull()
})
