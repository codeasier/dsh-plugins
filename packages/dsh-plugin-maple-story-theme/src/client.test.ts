import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { LEAF_COLOR, LEAF_PATH, LEAF_TRANSFORM, LEAF_VIEWBOX } from './client/brand.js'
import { HUD_CSS } from './client/gauges.js'

/** Minimal `Storage` stand-in; `writeState` only needs getItem/setItem. */
interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

interface Preference {
  enabled: boolean
  artwork: boolean
  pixel: boolean
  skin: boolean
  mascot: string
  assistantAsset: string | null
  petAsset: string | null
  assistant: boolean
  mascotAsset: string | null
  sceneryAsset: string | null
  wallpaperLinked: boolean
  theme: string
  backdrop: 'frame' | 'hero' | 'off'
  blur: number
  glass: number
  scrim: number
  bright: number
  parallax: boolean
  breathe: boolean
  particles: boolean
  lite: boolean
  paletteFollow: boolean
  frames: boolean
  hud: boolean
  pets: boolean
  monsters: readonly (string | null)[]
  avatar: boolean
  ring: string
}

interface PaletteValue {
  light: string
  dark: string
}

interface Scene {
  id: string
  town?: boolean
  wallpaper: string
  geometry: {
    radii: readonly number[]
    corner: string
    scrollbar: number
    thumb: number
    track: number
    shadow: number
    glass: readonly number[]
  }
  frame: {
    hero: number
    wide: number
    position: string
    wash: readonly number[]
  }
  light: Record<string, string>
  dark: Record<string, string>
}

interface BackdropStats {
  accent: string
  secondary: string
  luminance: number
  spread: number
  samples: readonly string[]
  key: string
}

interface AssetEntry {
  status: string
  url?: string
  error?: string
}

interface CollectionItem {
  id: string
  name: string
  full?: string
  width?: number
  height?: number
  bytes?: number
  frames?: number
  animated?: boolean
}

type SkinRule = readonly [string, string]

/** The HP panel's figures: occupancy plus the three-way context split. */
interface ContextSplit {
  percent: number
  used: number
  window: number
  segments: readonly { key: string; width: number }[]
  rows: readonly { key: string; label: string; tokens: number }[] | null
}

interface SkinOptions {
  backdrop?: boolean
  blur?: boolean
  frames?: boolean
  pets?: boolean
  assistant?: boolean
  assistantUrl?: string
  assistantFlip?: boolean
  userAvatar?: boolean
}

interface ClientInternals {
  PACKAGE_ID: string
  ROW_ID: string
  STORAGE_KEY: string
  MAPLE_TOKENS: Record<string, PaletteValue>
  SHAPE_TOKENS: Record<string, PaletteValue>
  SCENES: readonly Scene[]
  TOWN_SCENES: readonly Scene[]
  ALL_SCENES: readonly Scene[]
  SCENE_BY_ID: Record<string, Scene>
  SCENE_FALLBACK: Scene
  THEME_IDS: readonly string[]
  BACKDROPS: readonly string[]
  PERSISTED_KEYS: readonly string[]
  paletteFor(
    theme?: string,
    stats?: BackdropStats | null,
    frame?: boolean,
  ): Record<string, PaletteValue>
  shapeFor(theme?: string): Record<string, PaletteValue>
  composeTokens(scene: Scene, mode: 'light' | 'dark', frame?: boolean): Record<string, string>
  selectScene(id: string): void
  selectBackdrop(path: string | null): void
  restoreSceneWallpaper(): void
  hexToRgb(hex: string): [number, number, number]
  rgbToHex(rgb: readonly number[]): string
  rgbToHsl(rgb: readonly number[]): [number, number, number]
  hslToRgb(hsl: readonly number[]): [number, number, number]
  contrastRatio(a: string, b: string): number
  withLightness(hex: string, lightness: number): string
  ensureContrast(color: string, backdrop: string, ratio: number, direction: number): string
  fitLightness(hex: string, low: number, high: number): string
  analyzePixels(data: ArrayLike<number>): BackdropStats | null
  analyzeImage(url: string): Promise<BackdropStats | null>
  displayCopy(path: string, url: string): Promise<string>
  deriveRoles(
    base: Record<string, string>,
    stats: BackdropStats,
    mode: 'light' | 'dark',
  ): Record<string, string>
  withStats(scene: Scene, stats: BackdropStats | null): Scene
  feedbackStep(
    previous: unknown,
    sessionId: string,
    turns: number | null,
    hp: number | null,
  ): { event: string | null }
  particleTile(kind: string, seed?: number): string | null
  frameArtUrl(material: string): string
  FRAME_ART: Record<string, Record<string, string>>
  FRAME_MATERIALS: Record<string, string>
  wallpaperCss(url: string, scene: Scene): string
  backdropCss(
    state: Preference,
    scene: Scene,
    stats: BackdropStats | null,
    analysis: BackdropStats | null,
    tile: string | null,
  ): string
  alphaFloor(ink: string, surface: string, samples: readonly string[], ratio: number): number
  glassFloors(
    role: Record<string, string>,
    stats: BackdropStats | null,
  ): { flow: number; soft: number }
  tripleAttributes(template: string): string
  backdropRules(blur: boolean): readonly SkinRule[]
  FRAME_RULES: readonly SkinRule[]
  PRESS_RULES: readonly SkinRule[]
  PET_RULES: readonly SkinRule[]
  LIGHT_TOKENS: Record<string, string>
  DARK_TOKENS: Record<string, string>
  SWATCHES: readonly { key: string; token: string }[]
  SKINS: Record<
    string,
    { frame: number; lip: number; gloss: number[]; glow: number; ornament: string }
  >
  ORNAMENTS: Record<string, string>
  SKIN_MODULES: Record<string, readonly string[] | { prefix: string; members: readonly string[] }>
  SKIN_RULES: readonly SkinRule[]
  CHAT_RINGS: readonly string[]
  RING_GROUPS: readonly { id: string; rings: readonly string[] }[]
  RING_IDS: readonly string[]
  RING_VARS: readonly string[]
  ringVariables(id: string): Record<string, string>
  ringPreviewCss(): string
  FACING_KEY: string
  FACINGS: readonly string[]
  PORTRAIT_FACING: Record<string, string>
  categoryOf(path: string): string
  defaultFacing(category: string): string
  facingFor(path: string, overrides: Record<string, string>, category?: string): string
  portraitFlip(role: string, facing: string): boolean
  withFacing(
    overrides: Record<string, string>,
    path: string,
    facing: string | null,
  ): Record<string, string>
  readFacing(storage: { getItem(key: string): string | null } | undefined): Record<string, string>
  writeFacing(
    storage: { setItem(key: string, value: string): void } | undefined,
    overrides: Record<string, string>,
  ): void
  changeFacing(path: string, facing: string | null): void
  readClassToken(token: string): { module: string; name: string }[]
  indexClassNames(selectorTexts: readonly string[]): Map<string, Map<string, string>>
  createSkinResolver(
    modules: Map<string, Map<string, string>>,
  ): (key: string, name: string) => string | undefined
  resolveSelector(
    template: string,
    classOf: (key: string, name: string) => string | undefined,
  ): string | undefined
  relativeLuminance(hex: string): number
  inkOn(hex: string): string
  blendHex(from: string, percent: number, to: string): string
  skinVariables(scene: Scene, mode: 'light' | 'dark', frosted?: boolean): Record<string, string>
  composeSkin(
    scene: Scene,
    classOf: (key: string, name: string) => string | undefined,
    dropped?: string[],
    options?: SkinOptions,
  ): string
  DEFAULT_STATE: Preference
  en: Record<string, string>
  zh: Record<string, string>
  CAST: readonly { id: string; art: unknown }[]
  CollectionCard: React.ComponentType<{
    t: (key: string) => string
    initialTab?: string
    openParty?: () => void
  }>
  MaplePanel: React.ComponentType<{ title: string; children?: React.ReactNode }>
  Slider: React.ComponentType<{
    label: string
    value: number
    min: number
    max: number
    step: number
    format: (value: number) => string
    onChange: (value: number) => void
  }>
  Segmented: React.ComponentType<{
    label: string
    value: string
    options: readonly { value: string; label: string }[]
    onChange: (value: string) => void
  }>
  SpriteInspector: React.ComponentType<{
    t: (key: string) => string
    item: CollectionItem | null
    entry: AssetEntry | undefined
    backdrop?: boolean
    role?: 'user' | 'assistant' | undefined
  }>
  LivePreview: React.ComponentType<{ t: (key: string) => string; entry: AssetEntry | undefined }>
  MoodSensor: React.ComponentType<{ session?: { running?: boolean }; useProjection?: unknown }>
  StatusBars: React.ComponentType<{ useProjection?: unknown; t?: (key: string) => string }>
  ContextPanel: React.ComponentType<{ split: ContextSplit; say: (key: string) => string }>
  LedgerPanel: React.ComponentType<{
    ledger: {
      level: number
      turns: number | null
      steps: number | null
      turnSteps: number
      total: number
      cacheRate: number | null
      speed: number | null
    }
    say: (key: string) => string
  }>
  PetLayer: React.ComponentType<Record<string, never>>
  Pet: React.ComponentType<{
    kind: string
    index?: number
    path: string | null
    mascot?: string
    mood: string
  }>
  contextOccupancy(pressure: unknown): { percent: number; used: number; window: number } | null
  turnFill(steps: number): number
  countTurnSteps(
    seen: { turns: number | null; steps: number; count: number },
    turns: number | null,
    steps: number | null,
  ): { turns: number | null; steps: number; count: number }
  contextSplit(pressure: unknown, breakdown?: unknown): ContextSplit | null
  tokenTotals(usage?: Record<string, number>): {
    input: number
    output: number
    total: number
    cacheRate: number | null
  }
  formatTokens(value: number): string
  fill(template: string, params?: Record<string, string | number>): string
  anchorRect(node: unknown): { left: number; top: number } | null
  placeOver(rect?: { left: number; top: number }): { left: string; bottom: string }
  petSize(width: number, height: number): { width: number; height: number; smooth: boolean }
  isDefaultState(state: Preference): boolean
  setMood(next: string): void
  setBackdropStats(next: BackdropStats | null): void
  seedAsset(path: string, url: string): void
  setCollection(state: {
    status: string
    available: boolean
    categories: readonly { id: string; items: readonly CollectionItem[] }[]
    root?: string
    error?: string
  }): void
  CAST_BY_ID: Record<string, { id: string; art: unknown }>
  heroSceneParts(size?: number): {
    edge: number
    scene: boolean
    main: number
    showLeaf: boolean
    leaf: number
  }
  readState(storage: StorageLike | undefined): Preference
  writeState(storage: StorageLike | undefined, state: Preference): void
  getStore(): {
    get(): Preference
    set(patch: Partial<Preference>): void
    subscribe(listener: () => void): () => void
  }
  createStore(initial: Preference): {
    get(): Preference
    set(patch: Partial<Preference>): void
    subscribe(listener: () => void): () => void
  }
}

interface ClientInstance {
  inject: readonly string[]
  apply(ctx: unknown): void
  __internals: ClientInternals
}

interface Registration {
  name: string
  id?: string | undefined
  priority?: number | undefined
  component: unknown
}

/** The parts of a `<style>` element the skin touches. */
interface FakeStyle {
  attributes: Record<string, string>
  textContent: string
  setAttribute(name: string, value: string): void
  remove(): void
}

/** Run with a minimal `document` whose stylesheets hold the given selectors. */
async function withFakeDocument(
  selectorTexts: readonly string[],
  run: (styles: FakeStyle[]) => void | Promise<void>,
): Promise<void> {
  const styles: FakeStyle[] = []
  const document = {
    head: {
      appendChild(element: FakeStyle): void {
        styles.push(element)
      },
    },
    styleSheets: [{ cssRules: selectorTexts.map((selectorText) => ({ selectorText })) }],
    createElement(): FakeStyle {
      const element: FakeStyle = {
        attributes: {},
        textContent: '',
        setAttribute(name, value) {
          element.attributes[name] = value
        },
        remove() {
          const index = styles.indexOf(element)
          if (index >= 0) styles.splice(index, 1)
        },
      }
      return element
    },
  }
  Object.defineProperty(globalThis, 'document', {
    value: document,
    configurable: true,
    writable: true,
  })
  try {
    await run(styles)
  } finally {
    Reflect.deleteProperty(globalThis, 'document')
  }
}

type SkinModuleSpec = readonly string[] | { prefix: string; members: readonly string[] }

function isMemberList(spec: SkinModuleSpec): spec is readonly string[] {
  return Array.isArray(spec)
}

/** The members and class prefix of one declared skin module. */
function skinModule(
  spec: SkinModuleSpec,
  index: number,
): { prefix: string; members: readonly string[] } {
  return isMemberList(spec)
    ? { prefix: `M${index}x_`, members: spec }
    : { prefix: spec.prefix, members: spec.members }
}

/** One selector per declared skin class, as a page that has every module. */
function selectorsForEveryModule(): string[] {
  return Object.values(internals.SKIN_MODULES).flatMap((spec, index) => {
    const { prefix, members } = skinModule(spec, index)
    return members.map((member: string) => `.${prefix}${member}`)
  })
}

/** Evaluated client.js descriptor. `require` mirrors the loader's frozen table. */
const descriptor = { id: '', factory: undefined as unknown as (require: unknown) => ClientInstance }

const stubs = {
  __MAPLE_THEME_TEST__: true,
}

Object.assign(globalThis, stubs)

const entry = '../client.js'
const register = (module: { id: string; factory: (require: unknown) => ClientInstance }): void => {
  descriptor.id = module.id
  descriptor.factory = module.factory
}
vi.stubGlobal('window', { __ModuleLoader__: { load: register } })
await import(entry)
vi.unstubAllGlobals()

const instance = descriptor.factory((id: string) => {
  if (id === 'react') return React
  throw new Error(`unexpected module request: ${id}`)
})
const internals = instance.__internals
/** The default scene's backdrop; a fresh preference points at it. */
const SCENE_WALLPAPER = internals.SCENE_BY_ID.henesys?.wallpaper ?? ''
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='
internals.seedAsset(SCENE_WALLPAPER, PIXEL)

/** A second invocation of the lazy factory, with its own store and caches. */
function freshInstance(): ClientInstance {
  return descriptor.factory((id: string) => {
    if (id === 'react') return React
    throw new Error(`unexpected module request: ${id}`)
  })
}

/** Parse a persisted snapshot without trusting its shape. */
function storedPreference(raw: string | undefined): unknown {
  if (raw === undefined) return undefined
  try {
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

/** WCAG relative luminance of one `#rrggbb` literal. */
function luminance(hex: string): number {
  const value = Number.parseInt(hex.slice(1), 16)
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const v = channel / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio for two `#rrggbb` literals. */
function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

const HEX = /^#[0-9a-f]{6}$/i

/** One saturated backdrop summary, as `analyzePixels` would return it. */
const STATS: BackdropStats = {
  accent: '#E2572B',
  secondary: '#1E6FD0',
  luminance: 0.4,
  spread: 0.2,
  samples: ['#101010', '#808080', '#F0F0F0'],
  key: '#E2572B#1E6FD0',
}

/** A preference with every default, as a fresh store would hold it. */
function defaultPreference(): Preference {
  return internals.readState(undefined)
}

/** Recording context: every service the browser half uses. */
function createContext(): {
  ctx: unknown
  registrations: Registration[]
  injections: string[]
  effects: (() => void)[]
  overrides: { source: string; tokens: Record<string, PaletteValue> }[]
  disposers: Map<string, () => void>
} {
  const registrations: Registration[] = []
  const injections: string[] = []
  const effects: (() => void)[] = []
  const overrides: { source: string; tokens: Record<string, PaletteValue> }[] = []
  const localizations: { ns: string; dicts: Record<string, Record<string, string>> }[] = []
  const disposers = new Map<string, () => void>()

  const ctx = {
    effect(callback: () => (() => void) | undefined): () => void {
      const dispose = callback()
      const cleanup = typeof dispose === 'function' ? dispose : () => {}
      effects.push(cleanup)
      return cleanup
    },
    locale: {
      register(ns: string, dicts: Record<string, Record<string, string>>): () => void {
        localizations.push({ ns, dicts })
        return () => {}
      },
      bind(ns: string): (key: string) => string {
        return (key: string) => {
          const dict = localizations.find((entry) => entry.ns === ns)?.dicts
          return dict?.en?.[key] ?? key
        }
      },
    },
    theme: {
      overrideTokens(source: string, tokens: Record<string, PaletteValue>): () => void {
        overrides.push({ source, tokens })
        return () => {
          const index = overrides.findIndex((entry) => entry.source === source)
          if (index >= 0) overrides.splice(index, 1)
        }
      },
    },
    slots: {
      inject(name: string, callback: () => (() => void) | undefined): void {
        injections.push(name)
        const dispose = callback()
        if (typeof dispose === 'function') disposers.set(name, dispose)
      },
      register(
        options: { name: string; id?: string; priority?: number },
        component: unknown,
      ): () => void {
        const entry: Registration = {
          name: options.name,
          id: options.id,
          priority: options.priority,
          component,
        }
        registrations.push(entry)
        return () => {
          const index = registrations.indexOf(entry)
          if (index >= 0) registrations.splice(index, 1)
        }
      },
    },
  }

  return { ctx, registrations, injections, effects, overrides, disposers }
}

describe('loader contract', () => {
  it('registers the factory under the package name', () => {
    expect(descriptor.id).toBe('@codeasier/dsh-plugin-maple-story-theme')
  })

  it('waits for the theme, locale, and slot services', () => {
    expect(instance.inject).toEqual(['slots', 'locale', 'theme'])
  })
})

describe('palette', () => {
  it('has a { light, dark } pair for every token', () => {
    const names = Object.keys(internals.MAPLE_TOKENS)
    expect(names.length).toBeGreaterThan(80)
    for (const name of names) {
      expect(name.startsWith('--dsw-'), name).toBe(true)
      const pair = internals.MAPLE_TOKENS[name]
      expect(pair, name).toBeDefined()
      expect(typeof pair?.light, name).toBe('string')
      expect(typeof pair?.dark, name).toBe('string')
      expect(pair?.light.length ?? 0, name).toBeGreaterThan(0)
      expect(pair?.dark.length ?? 0, name).toBeGreaterThan(0)
    }
  })

  it('defines the same tokens in both palettes', () => {
    expect(Object.keys(internals.DARK_TOKENS).sort()).toEqual(
      Object.keys(internals.LIGHT_TOKENS).sort(),
    )
  })

  it('defines the geometry layer for both modes', () => {
    const names = Object.keys(internals.SHAPE_TOKENS)
    expect(names).toContain('--dsw-corner-shape')
    expect(names).toContain('--dsw-radius-md')
    expect(names).toContain('--dsh-scrollbar-width')
    for (const name of names) {
      const pair = internals.SHAPE_TOKENS[name]
      expect(pair?.light, name).toBe(pair?.dark)
    }
  })

  it('previews the palette through existing tokens', () => {
    expect(internals.SWATCHES.length).toBeGreaterThanOrEqual(4)
    for (const swatch of internals.SWATCHES) {
      expect(internals.MAPLE_TOKENS[swatch.token], swatch.key).toBeDefined()
    }
  })

  it('opens the canvas for a frame-wide backdrop and closes it again', () => {
    const solid = internals.composeTokens(internals.SCENE_FALLBACK, 'light')
    const framed = internals.composeTokens(internals.SCENE_FALLBACK, 'light', true)
    expect(solid['--dsw-alias-bg-base']).toBe('#FAF3E3')
    expect(solid['--dsw-specific-sidebar-fill']).toBe('#F3E7CC')
    expect(framed['--dsw-alias-bg-base']).toBe('transparent')
    expect(framed['--dsw-specific-sidebar-fill']).toBe('var(--m-glass-sidebar)')
    expect(Object.keys(framed).sort()).toEqual(Object.keys(solid).sort())
  })
})

describe('color math', () => {
  it('round-trips a color through RGB and HSL', () => {
    for (const hex of ['#000000', '#FFFFFF', '#A9501B', '#2E7957', '#6FD3FF']) {
      const rgb = internals.hexToRgb(hex)
      expect(internals.rgbToHex(rgb).toUpperCase(), hex).toBe(hex)
      const [hue, saturation, lightness] = internals.rgbToHsl(rgb)
      expect(hue).toBeGreaterThanOrEqual(0)
      expect(hue).toBeLessThan(360)
      expect(saturation).toBeGreaterThanOrEqual(0)
      expect(saturation).toBeLessThanOrEqual(1)
      expect(lightness).toBeGreaterThanOrEqual(0)
      expect(lightness).toBeLessThanOrEqual(1)
      expect(
        internals.rgbToHex(internals.hslToRgb([hue, saturation, lightness])).toUpperCase(),
        hex,
      ).toBe(hex)
    }
  })

  it('measures contrast and moves a color until it clears a ratio', () => {
    expect(internals.contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5)
    expect(internals.contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5)
    const darker = internals.ensureContrast('#B0B0B0', '#FFFFFF', 4.5, -1)
    expect(internals.contrastRatio(darker, '#FFFFFF')).toBeGreaterThanOrEqual(4.5)
    const lighter = internals.ensureContrast('#505050', '#000000', 4.5, 1)
    expect(internals.contrastRatio(lighter, '#000000')).toBeGreaterThanOrEqual(4.5)
    const already = '#A9501B'
    expect(internals.ensureContrast(already, '#FAF3E3', 4.5, -1)).toBe(already)
  })

  it('fits a sampled color into a lightness window with real chroma', () => {
    const fitted = internals.fitLightness('#F2A24A', 0.34, 0.46)
    const [, saturation, lightness] = internals.rgbToHsl(internals.hexToRgb(fitted))
    expect(lightness).toBeGreaterThanOrEqual(0.34)
    expect(lightness).toBeLessThan(0.47)
    expect(saturation).toBeGreaterThanOrEqual(0.42)
    expect(internals.withLightness('#808080', 0.25)).toMatch(HEX)
  })
})

describe('session feedback', () => {
  it('does not replay upgrades on mount, rewind or session changes', () => {
    const step = internals.feedbackStep
    const first = step(null, 'a', 9, 70)
    expect(first.event).toBeNull()
    expect(step(first, 'a', 10, 70).event).toBe('level')
    expect(step(first, 'b', 10, 70).event).toBeNull()
    expect(step(first, 'a', 8, 70).event).toBeNull()
  })
  it('prioritizes low HP and rearms only after recovery', () => {
    const step = internals.feedbackStep
    const low = step(step(null, 'a', 1, 50), 'a', 2, 20)
    expect(low.event).toBe('low')
    expect(step(step(low, 'a', 2, 21), 'a', 2, 19).event).toBeNull()
    expect(step(step(low, 'a', 2, 26), 'a', 2, 20).event).toBe('low')
    expect(step(null, 'a', 2, 12).event).toBeNull()
  })
})

describe('scene presets', () => {
  it('gives each scene its own window, inlay and emblem in both modes', () => {
    for (const mode of ['light', 'dark'] as const) {
      const skins = internals.ALL_SCENES.map((scene) => internals.skinVariables(scene, mode))
      for (const key of [
        '--m-frame-art',
        '--m-plate-fill',
        '--m-ornament',
        '--m-facets',
        '--m-inlay',
        '--m-corner',
      ]) {
        expect(new Set(skins.map((skin) => skin[key])).size, key).toBe(skins.length)
      }
    }
  })

  it('relinks retired wallpapers without resetting the rest of the scene', () => {
    for (const file of [
      'maplestory-2-8vw1n06suvorhiyx',
      'dbac42187c',
      'maplestory-on-white-5oeezbrnpqfsv8s8',
      'maplestory-poster-logo-qx429js6ue8xvkwr',
    ]) {
      const state = internals.readState({
        getItem: () =>
          JSON.stringify({
            theme: 'elnath',
            sceneryAsset: `wallpapers/desktop/${file}.jpg`,
            wallpaperLinked: false,
            blur: 2,
            glass: 0.49,
          }),
        setItem: () => {},
      })
      expect(state).toMatchObject({
        theme: 'elnath',
        sceneryAsset: internals.SCENE_BY_ID.elnath?.wallpaper,
        wallpaperLinked: true,
        blur: 2,
        glass: 0.49,
      })
    }
    expect(internals.SCENE_BY_ID.henesys?.wallpaper).toBe('wallpapers/desktop/694124f2f5.jpg')
  })

  it('ships six wallpaper scenes and five classic towns', () => {
    expect(internals.THEME_IDS).toHaveLength(11)
    expect(internals.SCENES).toHaveLength(6)
    expect(internals.TOWN_SCENES).toHaveLength(5)
    expect(internals.ALL_SCENES).toHaveLength(11)
    for (const scene of internals.SCENES) {
      expect(scene.wallpaper.startsWith('wallpapers/desktop/'), scene.id).toBe(true)
    }
    for (const scene of internals.TOWN_SCENES) {
      expect(scene.town, scene.id).toBe(true)
      expect(scene.wallpaper.startsWith('maps/'), scene.id).toBe(true)
    }
    for (const scene of internals.ALL_SCENES) {
      expect(internals.en[`settings.theme.${scene.id}`], scene.id).toBeTruthy()
      expect(internals.zh[`settings.theme.${scene.id}`], scene.id).toBeTruthy()
      expect(internals.en[`settings.sceneTagline.${scene.id}`], scene.id).toBeTruthy()
      expect(internals.zh[`settings.sceneStyle.${scene.id}`], scene.id).toBeTruthy()
      expect(internals.SKINS[scene.id], scene.id).toBeDefined()
      expect(internals.FRAME_MATERIALS[scene.id], scene.id).toBeTruthy()
    }
    expect(new Set(internals.ALL_SCENES.map((scene) => scene.wallpaper)).size).toBe(11)
    expect(new Set(internals.ALL_SCENES.map((scene) => scene.id)).size).toBe(11)
  })

  it('gives every scene its own geometry and backdrop treatment', () => {
    const corners = new Set(internals.ALL_SCENES.map((scene) => scene.geometry.corner))
    expect(corners.size).toBeGreaterThanOrEqual(3)
    const radii = new Set(internals.ALL_SCENES.map((scene) => scene.geometry.radii.join(',')))
    expect(radii.size).toBeGreaterThanOrEqual(8)
    for (const scene of internals.SCENES) {
      expect(scene.frame.hero).toBeGreaterThan(0.1)
      expect(scene.frame.hero).toBeLessThan(0.2)
      expect(scene.frame.wide).toBeGreaterThan(0.05)
      expect(scene.frame.wide).toBeLessThan(0.13)
    }
    for (const scene of internals.ALL_SCENES) {
      expect(scene.geometry.radii).toHaveLength(6)
      expect(scene.geometry.glass).toHaveLength(2)
      expect(scene.frame.wash).toHaveLength(4)
    }
  })

  it('keeps text and status colors readable on every scene surface', () => {
    for (const scene of internals.ALL_SCENES) {
      for (const mode of ['light', 'dark'] as const) {
        const tokens = internals.composeTokens(scene, mode)
        const value = (name: string): string => tokens[name] ?? ''
        const base = value('--dsw-alias-bg-base')
        const pairs: [string, string, number][] = [
          ['--dsw-alias-label-primary', base, 10],
          ['--dsw-alias-label-primary', '--dsw-alias-bg-layer-1', 9],
          ['--dsw-alias-label-secondary', base, 5.5],
          ['--dsw-alias-label-tertiary', '--dsw-alias-bg-layer-1', 4],
          ['--dsw-alias-brand-text', base, 4.5],
          ['--dsw-alias-link', base, 4.5],
          ['--dsw-alias-state-success-primary', base, 4.5],
          ['--dsw-alias-state-warn-primary', base, 4.5],
          ['--dsw-alias-state-error-primary', base, 4.5],
          ['--dsw-alias-label-on-color', '--dsw-alias-brand-primary', 4.5],
        ]
        for (const [token, against, minimum] of pairs) {
          const foreground = value(token)
          const background = against.startsWith('--') ? value(against) : against
          if (!HEX.test(foreground) || !HEX.test(background)) continue
          expect(
            contrast(foreground, background),
            `${scene.id} ${mode} ${token}`,
          ).toBeGreaterThanOrEqual(minimum)
        }
      }
    }
  })

  it('composes a full palette per scene and falls back for unknown ids', () => {
    const base = Object.keys(internals.MAPLE_TOKENS).length
    for (const id of internals.THEME_IDS) {
      const palette = internals.paletteFor(id)
      expect(Object.keys(palette), id).toHaveLength(base)
      expect(palette['--dsw-alias-bg-base']?.light).toBe(internals.SCENE_BY_ID[id]?.light.bg)
      expect(palette['--dsw-alias-bg-base']?.dark).toBe(internals.SCENE_BY_ID[id]?.dark.bg)
    }
    expect(internals.paletteFor('nope')['--dsw-alias-bg-base']?.light).toBe('#FAF3E3')
    expect(internals.paletteFor('blackmage')['--dsw-alias-bg-base']?.dark).toBe('#0C0D12')
    expect(internals.paletteFor('town-orbis')['--dsw-alias-brand-primary']?.light).toBe('#8F6A0B')
  })

  it('selects a scene together with its backdrop and restores it', () => {
    const store = internals.getStore()
    store.set({ theme: 'henesys', sceneryAsset: 'maps/x.png', wallpaperLinked: false })
    internals.selectScene('elnath')
    expect(store.get()).toMatchObject({
      theme: 'elnath',
      sceneryAsset: internals.SCENE_BY_ID.elnath?.wallpaper,
      wallpaperLinked: true,
    })
    internals.selectBackdrop('wallpapers/desktop/custom.jpg')
    expect(store.get()).toMatchObject({
      theme: 'elnath',
      sceneryAsset: 'wallpapers/desktop/custom.jpg',
      wallpaperLinked: false,
    })
    internals.selectBackdrop(internals.SCENE_BY_ID.sakura?.wallpaper ?? '')
    expect(store.get()).toMatchObject({
      theme: 'sakura',
      sceneryAsset: internals.SCENE_BY_ID.sakura?.wallpaper,
      wallpaperLinked: true,
    })
    internals.selectBackdrop(internals.SCENE_BY_ID['town-time']?.wallpaper ?? '')
    expect(store.get()).toMatchObject({
      theme: 'town-time',
      sceneryAsset: 'maps/270000000_Temple_of_Time.png',
      wallpaperLinked: true,
    })
    internals.restoreSceneWallpaper()
    expect(store.get()).toMatchObject({
      theme: 'town-time',
      sceneryAsset: internals.SCENE_BY_ID['town-time']?.wallpaper,
      wallpaperLinked: true,
    })
  })

  it('brings a switched-off backdrop back when one is chosen', () => {
    const store = internals.getStore()
    store.set({ backdrop: 'off' })
    internals.selectBackdrop('wallpapers/desktop/custom.jpg')
    expect(store.get().backdrop).toBe('frame')
    store.set({ backdrop: 'hero' })
    internals.selectBackdrop('wallpapers/desktop/other.jpg')
    expect(store.get().backdrop).toBe('hero')
    internals.selectBackdrop(null)
    expect(store.get().sceneryAsset).toBeNull()
  })

  it('stores the scene link instead of the retired follow switch', () => {
    const values = new Map<string, string>()
    const storage: StorageLike = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => {
        values.set(key, value)
      },
    }
    internals.writeState(storage, internals.DEFAULT_STATE)
    const stored = storedPreference(values.get(internals.STORAGE_KEY))
    expect(stored).not.toHaveProperty('themeFollowWallpaper')
    expect(stored).not.toHaveProperty('backdropEverywhere')
  })
})

describe('backdrop intelligence', () => {
  /** An RGBA buffer that is one flat color for the first half and another for the rest. */
  function twoTone(first: string, second: string, each = 40): number[] {
    const pixels: number[] = []
    for (const [hex, count] of [
      [first, each],
      [second, each],
    ] as [string, number][]) {
      const [r, g, b] = internals.hexToRgb(hex)
      for (let index = 0; index < count; index += 1) pixels.push(r, g, b, 255)
    }
    return pixels
  }

  it('finds the two characterful colors of a picture', () => {
    const stats = internals.analyzePixels(twoTone('#F2A24A', '#0D737D'))
    expect(stats).not.toBeNull()
    const pair = [stats?.accent, stats?.secondary]
    expect(pair).toContain('#f2a24a')
    expect(pair).toContain('#0d737d')
    expect(stats?.luminance).toBeGreaterThan(0)
    expect(stats?.luminance).toBeLessThan(1)
    expect(stats?.spread).toBeGreaterThan(0)
    expect(stats?.samples).toHaveLength(3)
    expect(stats?.samples?.[0]).toMatch(HEX)
    expect(stats?.key).toBe(`${stats?.accent}${stats?.secondary}`)
  })

  it('ignores transparent pixels and survives a picture with no color', () => {
    expect(internals.analyzePixels([0, 0, 0, 0, 255, 255, 255, 0])).toBeNull()
    const gray = internals.analyzePixels(twoTone('#808080', '#9A9A9A'))
    expect(gray).not.toBeNull()
    expect(gray?.accent).toMatch(HEX)
    expect(gray?.secondary).toMatch(HEX)
    expect(gray?.spread).toBeGreaterThan(0)
  })

  it('floors the panel opacity by the contrast text needs over the picture', () => {
    const light = ['#FFFFFF', '#F0F0F0', '#E0E0E0']
    const mixed = ['#101010', '#808080', '#F0F0F0']
    expect(internals.alphaFloor('#000000', '#FFFFFF', light, 7)).toBe(0)
    expect(internals.alphaFloor('#000000', '#FFFFFF', mixed, 7)).toBeGreaterThan(0.4)
    expect(internals.alphaFloor('#000000', '#FFFFFF', mixed, 21)).toBe(0.97)
    const role = internals.SCENE_FALLBACK.light
    const calm = internals.glassFloors(role, { ...STATS, samples: light, spread: 0.05 })
    const busy = internals.glassFloors(role, { ...STATS, samples: mixed, spread: 0.3 })
    expect(calm.flow).toBeLessThan(busy.flow)
    expect(calm.soft).toBeLessThanOrEqual(calm.flow)
    expect(internals.glassFloors(role, null)).toEqual({ flow: 0.6, soft: 0.45 })
  })

  it('reads no image without a browser image decoder', async () => {
    await expect(internals.analyzeImage(PIXEL)).resolves.toBeNull()
  })

  it('paints the original backdrop when there is no canvas to redraw it', async () => {
    const path = 'maps/huge.png'
    await expect(internals.displayCopy(path, PIXEL)).resolves.toBe(PIXEL)
    // One copy per path: the same promise is handed out again.
    expect(internals.displayCopy(path, 'data:other')).toBe(internals.displayCopy(path, PIXEL))
  })

  it('derives readable roles from a backdrop on every scene', () => {
    for (const scene of internals.ALL_SCENES) {
      for (const mode of ['light', 'dark'] as const) {
        const base = scene[mode]
        const roles = internals.deriveRoles(base, STATS, mode)
        expect(Object.keys(roles).sort(), scene.id).toEqual(Object.keys(base).sort())
        for (const [name, value] of Object.entries(roles)) {
          expect(HEX.test(value), `${scene.id} ${mode} ${name} ${value}`).toBe(true)
        }
        const surface = roles.surface ?? ''
        const ink = roles.ink ?? ''
        expect(
          contrast(roles.brandText ?? '', surface),
          `${scene.id} ${mode} brandText`,
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          contrast(roles.onBrand ?? '', roles.brand ?? ''),
          `${scene.id} ${mode} onBrand`,
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          contrast(roles.ring ?? '', surface),
          `${scene.id} ${mode} ring`,
        ).toBeGreaterThanOrEqual(3)
        expect(
          contrast(ink, roles.bubble ?? ''),
          `${scene.id} ${mode} bubble`,
        ).toBeGreaterThanOrEqual(7)
        expect(
          contrast(ink, roles.sidebar ?? ''),
          `${scene.id} ${mode} sidebar`,
        ).toBeGreaterThanOrEqual(7)
        // The accent really comes from the picture, not from the preset.
        expect(roles.brand, `${scene.id} ${mode}`).not.toBe(base.brand)
      }
    }
  })

  it('composes a derived palette with the same tokens as the preset', () => {
    const preset = internals.paletteFor('henesys')
    const derived = internals.paletteFor('henesys', STATS, true)
    expect(Object.keys(derived).sort()).toEqual(Object.keys(preset).sort())
    expect(derived['--dsw-alias-bg-base']?.light).toBe('transparent')
    expect(derived['--dsw-alias-brand-primary']?.light).not.toBe(
      preset['--dsw-alias-brand-primary']?.light,
    )
    expect(derived['--dsw-specific-bubble']?.light).not.toBe(preset['--dsw-specific-bubble']?.light)
    expect(derived['--dsw-alias-scrollbar-bg-l1']?.light).not.toBe(
      preset['--dsw-alias-scrollbar-bg-l1']?.light,
    )
    expect(internals.paletteFor('henesys', STATS)).toEqual(internals.paletteFor('henesys', STATS))
    expect(internals.withStats(internals.SCENE_FALLBACK, null)).toBe(internals.SCENE_FALLBACK)
    expect(internals.withStats(internals.SCENE_FALLBACK, STATS).light.brand).toBe(
      internals.deriveRoles(internals.SCENE_FALLBACK.light, STATS, 'light').brand,
    )
  })
})

describe('backdrop sheet', () => {
  it('scopes both depths to the root and varies weather across all eleven scenes', () => {
    const sheets = internals.ALL_SCENES.map((scene) =>
      internals.backdropCss(defaultPreference(), scene, null, null, PIXEL),
    )
    for (const css of sheets) {
      expect(css).toContain(':root { --m-particles:url(')
      expect(css).toContain('--m-sky:')
      expect(css).toContain('maple-drift-near')
      expect(css).not.toContain('undefined')
    }
    expect(new Set(sheets.map((css) => css.split('--m-sky:')[1]?.split(';')[0])).size).toBe(11)
    expect(sheets.some((css) => css.includes('translate3d(0px,-320px,0)'))).toBe(true)
  })

  it('paints the wallpaper layer, scrim and glass variables', () => {
    const css = internals.backdropCss(
      defaultPreference(),
      internals.SCENE_FALLBACK,
      null,
      null,
      null,
    )
    expect(css).toContain('body::before')
    expect(css).toContain('z-index: -3')
    expect(css).toContain('--m-blur: 14px')
    expect(css).toContain('--m-glass: 0.62')
    expect(css).toContain('--m-floor: 0.6')
    expect(css).toContain(
      '--m-sidebar-alpha: max(calc(var(--m-glass) * 0.86), var(--m-floor-soft))',
    )
    expect(css).toContain('--m-glass-flow')
    expect(css).toContain('--m-scrim-edge')
    expect(css).toContain('var(--m-wallpaper, none)')
    expect(css).toContain('body[data-ds-dark-theme]')
    expect(css).toContain(':root:has(body[data-ds-dark-theme])')
    expect(css).not.toContain('maple-drift')
    expect(internals.wallpaperCss(PIXEL, internals.SCENE_FALLBACK)).toContain(`url("${PIXEL}")`)
    expect(internals.wallpaperCss(PIXEL, internals.SCENE_FALLBACK)).toContain('center 62%')
  })

  it('follows the preference for reach, motion and performance', () => {
    const base = defaultPreference()
    const scene = internals.SCENE_FALLBACK
    const hero = internals.backdropCss({ ...base, backdrop: 'hero' }, scene, null, null, PIXEL)
    expect(hero).not.toContain('body::before')
    const off = internals.backdropCss({ ...base, backdrop: 'off' }, scene, null, null, PIXEL)
    expect(off).not.toContain('body::before')
    const moving = internals.backdropCss({ ...base, breathe: true }, scene, null, null, PIXEL)
    expect(moving).toContain('maple-breathe')
    expect(moving).toContain('html::before')
    expect(moving).toContain('body::after')
    expect(moving).toContain('prefers-reduced-motion')
    const quiet = internals.backdropCss({ ...base, particles: false }, scene, null, null, PIXEL)
    expect(quiet).not.toContain('maple-drift')
    const lite = internals.backdropCss(
      { ...base, lite: true, breathe: true },
      scene,
      null,
      null,
      PIXEL,
    )
    expect(lite).toContain('--m-blur: 0px')
    expect(lite).not.toContain('maple-breathe')
    expect(lite).not.toContain('maple-drift')
    expect(lite).not.toContain('--m-sky:')
    expect(quiet).not.toContain('--m-particles:')
    const busy = internals.backdropCss(base, scene, null, { ...STATS, spread: 0.3 }, null)
    expect(busy).toMatch(/--m-floor: 0\.[5-9]\d?;/)
    expect(busy).toContain('--m-flow-alpha: max(var(--m-glass), var(--m-floor))')
  })

  it('draws no particle sheet without a canvas', () => {
    expect(internals.particleTile('leaf')).toBeNull()
  })
})

describe('window frames', () => {
  it('draws each material as a nine-slice image', () => {
    for (const material of Object.keys(internals.FRAME_ART)) {
      const url = internals.frameArtUrl(material)
      expect(url.startsWith('url("data:image/svg+xml,'), material).toBe(true)
      const paint = internals.FRAME_ART[material]
      expect(url, material).toContain(encodeURIComponent(paint?.mid ?? ''))
      expect(url, material).toContain(encodeURIComponent(paint?.trim ?? ''))
    }
    expect(internals.frameArtUrl('nope')).toBe(internals.frameArtUrl('wood'))
  })
})

describe('cast', () => {
  it('offers ten distinct heroes and monsters', () => {
    expect(internals.CAST).toHaveLength(10)
    const ids = internals.CAST.map((entry) => entry.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const entry of internals.CAST) {
      expect(typeof entry.art).toBe('function')
      expect(internals.en[`cast.${entry.id}`]).toBeTruthy()
      expect(internals.zh[`cast.${entry.id}`]).toBeTruthy()
    }
  })

  it('falls back to the default mushroom for an unknown id', () => {
    expect(internals.CAST_BY_ID['orange-mushroom']).toBeDefined()
    expect(Object.hasOwn(internals.CAST_BY_ID, 'nope')).toBe(false)
  })
})

describe('localization', () => {
  it('ships the same message keys in English and Chinese', () => {
    expect(Object.keys(internals.zh).sort()).toEqual(Object.keys(internals.en).sort())
    expect(internals.en['settings.nav']).toBe('Maple Story Theme')
    expect(internals.zh['settings.nav']).toBe('冒险岛主题')
  })

  it('names every scene, tab and backdrop reach', () => {
    for (const scene of internals.ALL_SCENES) {
      for (const prefix of ['settings.theme', 'settings.sceneTagline', 'settings.sceneStyle']) {
        expect(internals.en[`${prefix}.${scene.id}`], `${prefix}.${scene.id}`).toBeTruthy()
      }
    }
    for (const id of ['monsters', 'bosses', 'heroes', 'maps', 'wallpapers']) {
      expect(internals.zh[`settings.collection.${id}`], id).toBeTruthy()
    }
    for (const reach of internals.BACKDROPS) {
      expect(internals.en[`settings.backdrop.${reach}`], reach).toBeTruthy()
    }
    for (const key of [
      'hud.hp',
      'hud.exp',
      'hud.level',
      'hud.turnStep',
      'hud.turnNow',
      'hud.tokenTotal',
      'hud.cacheRate',
      'hud.speed',
      'hud.expHint',
      'hud.ledgerTitle',
      'hud.rowTurnStep',
      'hud.rowTurnNow',
      'hud.rowTokens',
      'hud.rowCache',
      'hud.rowSpeed',
      'hud.contextTitle',
      'hud.contextSystem',
      'hud.contextTools',
      'hud.contextMessages',
      'pet.hero',
      'pet.monster',
    ]) {
      expect(internals.en[key], key).toBeTruthy()
      expect(internals.zh[key], key).toBeTruthy()
    }
    // MP moved into EXP, so its keys are gone rather than left behind.
    expect(internals.en['hud.mp']).toBeUndefined()
    expect(internals.en['hud.expTasks']).toBeUndefined()
  })
})

describe('preferences', () => {
  it('falls back to the defaults for missing or invalid storage', () => {
    expect(internals.readState(undefined)).toEqual(internals.DEFAULT_STATE)
    const broken: StorageLike = {
      getItem: () => '{not json',
      setItem: () => {},
    }
    expect(internals.readState(broken)).toEqual(internals.DEFAULT_STATE)
    const empty: StorageLike = {
      getItem: () => null,
      setItem: () => {},
    }
    expect(internals.readState(empty)).toEqual(internals.DEFAULT_STATE)
  })

  it('merges partial snapshots over the defaults', () => {
    const storage: StorageLike = {
      getItem: () => JSON.stringify({ enabled: false }),
      setItem: () => {},
    }
    expect(internals.readState(storage)).toEqual({ ...internals.DEFAULT_STATE, enabled: false })
  })

  it('clamps numbers and drops unknown values', () => {
    const storage: StorageLike = {
      getItem: () =>
        JSON.stringify({
          theme: 'not-a-theme',
          mascot: 'not-a-character',
          backdrop: 'sideways',
          blur: 900,
          glass: 0.1,
          scrim: -3,
          bright: 'x',
          monsters: ['sprites/monsters/a.gif', 7, 'sprites/bosses/b.gif'],
          sceneryAsset: '',
          mascotAsset: 12,
        }),
      setItem: () => {},
    }
    const state = internals.readState(storage)
    expect(state.theme).toBe('henesys')
    expect(state.mascot).toBe('orange-mushroom')
    expect(state.backdrop).toBe('frame')
    expect(state.blur).toBe(32)
    expect(state.glass).toBe(0.45)
    expect(
      internals.readState({
        getItem: () => JSON.stringify({ glass: 0.78 }),
        setItem: () => {},
      }).glass,
    ).toBe(internals.DEFAULT_STATE.glass)
    expect(
      internals.readState({
        getItem: () => JSON.stringify({ glass: 0.7 }),
        setItem: () => {},
      }).glass,
    ).toBe(0.7)
    expect(state.scrim).toBe(0)
    expect(state.bright).toBe(1)
    expect(state.monsters).toEqual(['sprites/monsters/a.gif', null])
    expect(state.sceneryAsset).toBeNull()
    expect(state.mascotAsset).toBeNull()
    expect(state.wallpaperLinked).toBe(true)
  })

  it('treats legacy snapshots without a link flag as linked only when appropriate', () => {
    const legacy = (snapshot: Record<string, unknown>): Preference =>
      internals.readState({
        getItem: () => JSON.stringify(snapshot),
        setItem: () => {},
      })
    expect(legacy({ theme: 'ellinia', sceneryAsset: null }).wallpaperLinked).toBe(true)
    expect(
      legacy({ theme: 'ellinia', sceneryAsset: internals.SCENE_BY_ID.ellinia?.wallpaper })
        .wallpaperLinked,
    ).toBe(true)
    expect(
      legacy({ theme: 'ellinia', sceneryAsset: 'wallpapers/desktop/custom.jpg' }).wallpaperLinked,
    ).toBe(false)
    expect(legacy({ theme: 'ellinia', backdropEverywhere: true }).backdrop).toBe('frame')
  })

  it('defaults the chat ring for snapshots written before rings existed', () => {
    const read = (snapshot: Record<string, unknown>): Preference =>
      internals.readState({
        getItem: () => JSON.stringify(snapshot),
        setItem: () => {},
      })
    expect(read({ theme: 'elnath' }).ring).toBe('none')
    expect(read({ theme: 'elnath', ring: 'leaf' }).ring).toBe('leaf')
    expect(read({ theme: 'elnath', ring: 'say' }).ring).toBe('say')
    expect(read({ theme: 'elnath', ring: 'smega' }).ring).toBe('smega')
    expect(read({ theme: 'elnath', ring: 'ruby' }).ring).toBe('none')
  })

  it('round-trips through storage', () => {
    const values = new Map<string, string>()
    const storage: StorageLike = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => {
        values.set(key, value)
      },
    }
    const state: Preference = {
      ...internals.DEFAULT_STATE,
      enabled: false,
      artwork: false,
      pixel: false,
      skin: false,
      mascot: 'swordsman',
      mascotAsset: 'sprites/png/100004_orange_mushroom.png',
      sceneryAsset: 'maps/100000000_Henesys.png',
      wallpaperLinked: false,
      theme: 'blackmage',
      backdrop: 'hero',
      blur: 4,
      glass: 0.6,
      scrim: 0.5,
      bright: 0.8,
      parallax: false,
      breathe: true,
      particles: false,
      lite: true,
      paletteFollow: false,
      frames: false,
      hud: false,
      pets: false,
      monsters: ['sprites/monsters/100006_slime.gif', null],
      avatar: false,
      ring: 'leaf',
    }
    internals.writeState(storage, state)
    expect(storedPreference(values.get(internals.STORAGE_KEY))).toEqual(state)
    expect(internals.readState(storage)).toEqual(state)
    expect(Object.keys(storedPreference(values.get(internals.STORAGE_KEY)) as object)).toEqual([
      ...internals.PERSISTED_KEYS,
    ])
  })

  it('notifies subscribers only when a value changes', () => {
    const store = internals.createStore(defaultPreference())
    let notifications = 0
    const unsubscribe = store.subscribe(() => {
      notifications += 1
    })
    store.set({ enabled: true })
    expect(notifications).toBe(0)
    store.set({ enabled: false })
    expect(store.get().enabled).toBe(false)
    expect(notifications).toBe(1)
    store.set({ monsters: [null, null] })
    expect(notifications).toBe(1)
    store.set({ monsters: ['sprites/monsters/a.gif', null] })
    expect(notifications).toBe(2)
    unsubscribe()
    store.set({ artwork: false })
    expect(notifications).toBe(2)
  })

  it('knows when the preference equals the defaults', () => {
    expect(internals.isDefaultState(defaultPreference())).toBe(true)
    expect(internals.isDefaultState({ ...defaultPreference(), monsters: [null, null] })).toBe(true)
    expect(internals.isDefaultState({ ...defaultPreference(), blur: 2 })).toBe(false)
    expect(internals.isDefaultState({ ...defaultPreference(), monsters: [null, 'x'] })).toBe(false)
  })
})

describe('hero scene', () => {
  it('scales the scene for the edge its owner requests', () => {
    expect(internals.heroSceneParts(34)).toEqual({
      edge: 34,
      scene: true,
      main: 29,
      showLeaf: true,
      leaf: 8,
    })
    expect(internals.heroSceneParts(24).scene).toBe(false)
    expect(internals.heroSceneParts(64)).toMatchObject({
      main: 54,
      showLeaf: true,
      leaf: 15,
    })
  })
})

describe('companions', () => {
  it('reads context occupancy from the token-meter projection', () => {
    expect(internals.contextOccupancy(undefined)).toBeNull()
    expect(internals.contextOccupancy({ contextWindow: 0, projectedTokens: 5 })).toBeNull()
    expect(internals.contextOccupancy({ contextWindow: 100 })).toBeNull()
    expect(internals.contextOccupancy({ contextWindow: 100000, projectedTokens: 25000 })).toEqual({
      percent: 25,
      used: 25000,
      window: 100000,
    })
    expect(internals.contextOccupancy({ contextWindow: 100, pressureTokens: 250 })).toEqual({
      percent: 100,
      used: 250,
      window: 100,
    })
  })

  it('fills the EXP bar with the steps of the turn in progress', () => {
    expect(internals.turnFill(0)).toBe(0)
    expect(internals.turnFill(Number.NaN)).toBe(0)
    expect(internals.turnFill(1)).toBe(11)
    expect(internals.turnFill(8)).toBe(50)
    expect(internals.turnFill(24)).toBe(75)
    expect(internals.turnFill(999)).toBe(99)
  })

  it('restarts the turn counter on a new turn', () => {
    let seen: { turns: number | null; steps: number; count: number } = {
      turns: null,
      steps: 0,
      count: 0,
    }
    // The first look at a session starts the counter at 0, whatever its totals.
    seen = internals.countTurnSteps(seen, 3, 40)
    expect(seen.count).toBe(0)
    seen = internals.countTurnSteps(seen, 3, 41)
    expect(seen.count).toBe(1)
    seen = internals.countTurnSteps(seen, 3, 45)
    expect(seen.count).toBe(5)
    // The next turn starts over, keeping the step that closed the old one.
    seen = internals.countTurnSteps(seen, 4, 46)
    expect(seen.count).toBe(1)
    seen = internals.countTurnSteps(seen, 4, 48)
    expect(seen.count).toBe(3)
    // Unknown figures leave the reading alone.
    expect(internals.countTurnSteps(seen, null, null)).toBe(seen)
  })

  it('sizes a sprite at whole pixels, or fits a large one', () => {
    expect(internals.petSize(35, 34)).toEqual({ width: 70, height: 68, smooth: false })
    expect(internals.petSize(63, 61)).toEqual({ width: 63, height: 61, smooth: false })
    expect(internals.petSize(100, 100)).toEqual({ width: 72, height: 72, smooth: true })
    expect(internals.petSize(544, 719)).toEqual({ width: 54, height: 72, smooth: true })
    expect(internals.petSize(0, 0)).toEqual({ width: 48, height: 48, smooth: false })
  })

  it('renders the two bars: context left and the turn level', () => {
    const projections: Record<string, unknown> = {
      contextPressure: { projectedTokens: 25000, contextWindow: 100000 },
      contextBreakdown: { systemTokens: 2000, toolsTokens: 3000, messageTokens: 20000 },
      tokenUsage: {
        uncachedInputTokens: 1000,
        cacheReadTokens: 3000,
        cacheWriteTokens: 0,
        outputTokens: 500,
      },
      sessionStats: {
        turns: 31,
        steps: 1487,
        llmMs: 0,
        toolMs: 0,
        ttftMs: 0,
        ttftSteps: 0,
        decodeMs: 2000,
        decodeTokens: 400,
      },
    }
    const project = (key: string): unknown => projections[key]
    instance.apply(createContext().ctx)
    const markup = renderToStaticMarkup(
      React.createElement(internals.StatusBars, {
        useProjection: project,
        t: (key: string) => key,
      }),
    )
    expect(markup).toContain('data-maple-hud')
    expect(markup).toContain('data-bar="hp"')
    expect(markup).toContain('data-bar="exp"')
    expect(markup).not.toContain('data-bar="mp"')
    // Both bars are buttons that open a card.
    expect(markup.match(/aria-haspopup="dialog"/g)).toHaveLength(2)
    expect(markup.match(/aria-expanded="false"/g)).toHaveLength(2)
    // The level is the turn count, and the bar itself carries no figures.
    expect(markup).toContain('hud.level')
    expect(markup).not.toContain('hud.turnStep')
    expect(markup).not.toContain('hud.tokenTotal')
    expect(markup).not.toContain('hud.cacheRate')
    expect(markup).not.toContain('data-fig')
    // A static render has not seen a step move yet, so the fill is empty.
    expect(markup).toContain('width:0%')
    // The native chips and context ring repeat these figures, so the HUD hides
    // them while it is mounted. DSH 0.3 mounts each dock entry in a
    // [data-slot-item] anchor, so the counters are descendants, not children.
    expect(markup).toContain('[data-composer-stat]')
    expect(markup).toContain('[data-composer-dock]:has([data-maple-hud])')
    expect(HUD_CSS).toContain(
      '[data-slot="conversation.composer.dock"]:has([data-maple-hud]) [data-composer-stat]',
    )
    expect(HUD_CSS).not.toContain(
      '[data-slot="conversation.composer.dock"]:has([data-maple-hud]) > [data-composer-stat]',
    )
    expect(markup).not.toContain('data-low="true"')

    delete projections.sessionStats
    delete projections.contextBreakdown
    projections.tokenUsage = { uncachedInputTokens: 1000, cacheReadTokens: 0, outputTokens: 500 }
    const bare = renderToStaticMarkup(
      React.createElement(internals.StatusBars, {
        useProjection: project,
        t: (key: string) => key,
      }),
    )
    expect(bare).toContain('hud.unknown')
    expect(bare).toContain('disabled')

    const empty = renderToStaticMarkup(
      React.createElement(internals.StatusBars, { t: (key: string) => key }),
    )
    expect(empty).toContain('data-maple-hud')
    expect(empty).toContain('hud.hpUnknown')
    expect(empty).toContain('hud.expUnknown')

    internals.getStore().set({ hud: false })
    expect(
      renderToStaticMarkup(React.createElement(internals.StatusBars, { useProjection: project })),
    ).toBe('')
  })

  it('lists the session ledger in the EXP card', () => {
    const say = (key: string): string => internals.en[key] ?? key
    const markup = renderToStaticMarkup(
      React.createElement(internals.LedgerPanel, {
        ledger: {
          level: 31,
          turns: 31,
          steps: 1487,
          turnSteps: 12,
          total: 424000000,
          cacheRate: 99,
          speed: 201,
        },
        say,
      }),
    )
    expect(markup).toContain('role="dialog"')
    expect(markup).toContain('data-maple-tip')
    expect(markup).toContain(internals.en['hud.ledgerTitle'] ?? '')
    expect(markup).toContain('Lv.31')
    expect(markup).toContain('Turn 31 · Step 1487')
    expect(markup).toContain('12 steps')
    expect(markup).toContain('424M tok')
    expect(markup).toContain('99%')
    expect(markup).toContain('201 tok/s')
    for (const key of [
      'hud.rowTurnStep',
      'hud.rowTurnNow',
      'hud.rowTokens',
      'hud.rowCache',
      'hud.rowSpeed',
    ]) {
      expect(markup).toContain(internals.en[key] ?? '')
    }

    // A session with no settled step yet keeps only the figures it has.
    const bare = renderToStaticMarkup(
      React.createElement(internals.LedgerPanel, {
        ledger: {
          level: 0,
          turns: 0,
          steps: 0,
          turnSteps: 0,
          total: 0,
          cacheRate: null,
          speed: null,
        },
        say,
      }),
    )
    expect(bare).toContain('Lv.0')
    expect(bare).toContain(internals.en['hud.rowTurnStep'] ?? '')
    // Nothing has settled in this turn yet, so the bar has no progress row.
    expect(bare).not.toContain(internals.en['hud.rowTurnNow'] ?? '')
    expect(bare).not.toContain(internals.en['hud.rowTokens'] ?? '')
    expect(bare).not.toContain(internals.en['hud.rowCache'] ?? '')
  })

  it('lists the context split in the HP panel', () => {
    const say = (key: string): string => internals.en[key] ?? key
    const split = internals.contextSplit(
      { projectedTokens: 25000, contextWindow: 100000 },
      { systemTokens: 2000, toolsTokens: 3000, messageTokens: 20000 },
    )
    if (split === null) throw new Error('the split should be known')
    const markup = renderToStaticMarkup(React.createElement(internals.ContextPanel, { split, say }))
    expect(markup).toContain('role="dialog"')
    expect(markup).toContain('data-maple-tip')
    expect(markup).toContain(internals.en['hud.contextTitle'] ?? '')
    expect(markup).toContain('25%')
    expect(markup).toContain('~25K / 100K')
    for (const key of ['hud.contextSystem', 'hud.contextTools', 'hud.contextMessages']) {
      expect(markup).toContain(internals.en[key] ?? '')
    }
    expect(markup).toContain('~20K')
    expect(markup).not.toContain(internals.en['hud.contextUnknown'] ?? '')

    const bare = internals.contextSplit({ projectedTokens: 25000, contextWindow: 100000 })
    if (bare === null) throw new Error('the occupancy should be known')
    const plain = renderToStaticMarkup(
      React.createElement(internals.ContextPanel, { split: bare, say }),
    )
    expect(plain).toContain(internals.en['hud.contextUnknown'] ?? '')
    expect(plain).toContain('data-seg="total"')
  })

  it('formats token figures and fills its own templates', () => {
    expect(internals.formatTokens(0)).toBe('0')
    expect(internals.formatTokens(Number.NaN)).toBe('0')
    expect(internals.formatTokens(940)).toBe('940')
    expect(internals.formatTokens(1234)).toBe('1.2K')
    expect(internals.formatTokens(150000)).toBe('150K')
    expect(internals.formatTokens(8617203)).toBe('8.6M')
    expect(internals.fill('Lv. {level}', { level: 13 })).toBe('Lv. 13')
    expect(internals.fill('{a} then {b}', { a: 'x' })).toBe('x then {b}')
    expect(internals.fill('plain')).toBe('plain')
  })

  it('adds up the session bill and its cache share', () => {
    expect(internals.tokenTotals(undefined)).toEqual({
      input: 0,
      output: 0,
      total: 0,
      cacheRate: null,
    })
    expect(
      internals.tokenTotals({
        uncachedInputTokens: 1000,
        cacheReadTokens: 3000,
        cacheWriteTokens: 0,
        outputTokens: 500,
      }),
    ).toEqual({ input: 4000, output: 500, total: 4500, cacheRate: 75 })
  })

  it('splits the context window the way the composer meter does', () => {
    expect(internals.contextSplit(undefined, undefined)).toBeNull()
    const single = internals.contextSplit({
      projectedTokens: 25000,
      contextWindow: 100000,
    })
    if (single === null) throw new Error('the occupancy should be known')
    expect(single.rows).toBeNull()
    expect(single.segments).toEqual([{ key: 'total', width: 25 }])

    const split = internals.contextSplit(
      { projectedTokens: 25000, contextWindow: 100000 },
      { systemTokens: 2000, toolsTokens: 3000, messageTokens: 20000 },
    )
    if (split === null) throw new Error('the split should be known')
    expect(split.rows).toEqual([
      { key: 'system', label: 'hud.contextSystem', tokens: 2000 },
      { key: 'tools', label: 'hud.contextTools', tokens: 3000 },
      { key: 'messages', label: 'hud.contextMessages', tokens: 20000 },
    ])
    expect(split.segments.map((segment) => [segment.key, Math.round(segment.width)])).toEqual([
      ['system', 2],
      ['tools', 3],
      ['messages', 20],
    ])
  })

  it('measures the anchor it is given', () => {
    expect(internals.anchorRect(null)).toBeNull()
    expect(internals.anchorRect(undefined)).toBeNull()
    const box = { left: 702, top: 978 }
    expect(internals.anchorRect(box)).toBe(box)
    expect(internals.anchorRect({ getBoundingClientRect: () => box })).toBe(box)
  })

  it('keeps the HP panel inside the viewport', () => {
    // Without a window the placement falls back to 1280x800.
    const clamped = internals.placeOver({ left: 1580, top: 980 })
    expect(clamped.left).toBe('976px')
    expect(clamped.bottom).toBe('12px')
    const far = internals.placeOver({ left: 40, top: 100 })
    expect(far.left).toBe('40px')
    expect(far.bottom).toBe('708px')
  })

  it('flags low context and renders nothing from the sensor', () => {
    const project = (key: string): unknown =>
      key === 'contextPressure' ? { projectedTokens: 95000, contextWindow: 100000 } : undefined
    instance.apply(createContext().ctx)
    const markup = renderToStaticMarkup(
      React.createElement(internals.StatusBars, {
        useProjection: project,
        t: (key: string) => key,
      }),
    )
    expect(markup).toContain('data-low="true"')
    expect(
      renderToStaticMarkup(
        React.createElement(internals.MoodSensor, { session: { running: true } }),
      ),
    ).toBe('')
  })

  it('keeps the sidebar leaf and pet independent of the user portrait', () => {
    const { ctx, registrations } = createContext()
    instance.apply(ctx)
    const render = (name: string) =>
      renderToStaticMarkup(
        React.createElement(
          registrations.find((entry) => entry.name === name)?.component as React.ComponentType<
            Record<string, unknown>
          >,
          { size: 28 },
        ),
      )
    internals.seedAsset('heroes/me.gif', PIXEL)
    internals
      .getStore()
      .set({ mascotAsset: 'heroes/me.gif', assistantAsset: 'heroes/guide.gif', petAsset: null })
    expect(render('conversation.chat.user.before')).toContain(PIXEL)
    const brand = render('sidebar.brand.mark')
    expect(brand).toContain(LEAF_PATH)
    expect(brand).toContain(LEAF_COLOR)
    expect(brand).not.toContain('🍁')
    expect(render('conversation.input.overlay')).not.toContain(PIXEL)
  })

  it('turns my portrait toward the chat and follows a saved facing', () => {
    const { ctx, registrations } = createContext()
    instance.apply(ctx)
    const avatar = () =>
      renderToStaticMarkup(
        React.createElement(
          registrations.find((entry) => entry.name === 'conversation.chat.user.before')
            ?.component as React.ComponentType<Record<string, unknown>>,
          {},
        ),
      )
    const hero = 'heroes/sprites/Adele_3001950.gif'
    const monster = 'sprites/monsters/100002_red_snail.gif'
    internals.seedAsset(hero, PIXEL)
    internals.seedAsset(monster, PIXEL)

    // A hero sprite looks right, so my portrait mirrors it to look left.
    internals.getStore().set({ mascotAsset: hero })
    expect(avatar()).toContain('transform:scaleX(-1)')
    expect(avatar()).toContain('data-maple-flip')
    // A monster already looks left and stays as drawn.
    internals.getStore().set({ mascotAsset: monster })
    expect(avatar()).not.toContain('scaleX(-1)')
    // The gallery can flip an exception the other way.
    internals.changeFacing(monster, 'right')
    expect(avatar()).toContain('transform:scaleX(-1)')
    internals.changeFacing(monster, null)
    expect(avatar()).not.toContain('scaleX(-1)')
  })

  it('draws the classic leaf from the wordmark geometry at any edge', () => {
    const { ctx, registrations } = createContext()
    instance.apply(ctx)
    const mark = registrations.find((entry) => entry.name === 'sidebar.brand.mark')?.component
    const small = renderToStaticMarkup(React.createElement(mark as never, { size: 18 }))
    const large = renderToStaticMarkup(React.createElement(mark as never, { size: 40 }))
    for (const markup of [small, large]) {
      expect(markup).toContain(LEAF_PATH)
      expect(markup).toContain(`viewBox="${LEAF_VIEWBOX}"`)
      expect(markup).toContain(LEAF_TRANSFORM)
    }
    expect(small).toContain('width="17"')
    expect(large).toContain('width="37"')
    expect(small).not.toContain('stroke')
  })

  it('stands the hero and the chosen monsters on the composer', () => {
    const slime = 'sprites/monsters/100006_slime.gif'
    internals.seedAsset(slime, PIXEL)
    instance.apply(createContext().ctx)
    internals.getStore().set({ monsters: [slime, null] })
    const markup = renderToStaticMarkup(React.createElement(internals.PetLayer, {}))
    expect(markup).toContain('data-maple-pets')
    expect(markup).toContain('data-maple-pet="hero"')
    expect(markup).toContain('data-maple-pet="monster"')
    expect(markup).toContain(PIXEL)
    expect(markup).toContain('data-mood="idle"')
    expect(markup).toContain('maple-patrol')

    internals.setMood('think')
    expect(renderToStaticMarkup(React.createElement(internals.PetLayer, {}))).toContain('...')
    internals.setMood('stream')
    expect(renderToStaticMarkup(React.createElement(internals.PetLayer, {}))).toContain('!')
    internals.setMood('cheer')
    expect(renderToStaticMarkup(React.createElement(internals.PetLayer, {}))).toContain('♥')
    internals.setMood('idle')

    internals.getStore().set({ pets: false })
    expect(renderToStaticMarkup(React.createElement(internals.PetLayer, {}))).toBe('')
    internals.getStore().set({ pets: true, enabled: false })
    expect(renderToStaticMarkup(React.createElement(internals.PetLayer, {}))).toBe('')
  })
})

describe('render', () => {
  it('renders the settings page and every registered slot component', () => {
    const { ctx, registrations } = createContext()
    instance.apply(ctx)
    const component = (name: string): React.ComponentType<Record<string, unknown>> => {
      const entry = registrations.find((candidate) => candidate.name === name)
      if (entry === undefined) throw new Error(`missing registration: ${name}`)
      return entry.component as React.ComponentType<Record<string, unknown>>
    }

    const settings = renderToStaticMarkup(
      React.createElement(component('settings.section'), { t: (key: string) => key }),
    )
    expect(settings).toContain('data-maple-theme="settings"')
    expect(settings).toContain('settings.theme')
    expect(settings).toContain('settings.sceneGroup.town')
    expect(settings).toContain('settings.backdrop')
    expect(settings).toContain('settings.layers')
    expect(settings).toContain('settings.wardrobe.gallery')
    expect(settings).toContain('settings.rings.title')
    expect(settings).toContain('data-maple-ring="leaf"')
    expect(settings).toContain('m-ring-sample')
    expect(settings).not.toContain('settings.collection')
    expect(settings).toContain('role="radiogroup"')

    for (const [name, props] of [
      ['conversation.hero.frame', { hero: true }],
      ['conversation.hero.brand.mark', { size: 34 }],
      ['sidebar.brand.mark', { size: 28 }],
      ['settings.section.icon', { size: 16 }],
      ['conversation.input.dock', { session: { running: false } }],
      ['conversation.composer.dock', {}],
      ['conversation.input.overlay', {}],
    ] as [string, Record<string, unknown>][]) {
      expect(() =>
        renderToStaticMarkup(React.createElement(component(name), props, null)),
      ).not.toThrow()
    }
  })

  it('keeps the four backdrop sliders on the settings page whatever the gallery shows', () => {
    internals.setCollection({ status: 'missing', available: false, categories: [] })
    internals.getStore().set({ backdrop: 'frame' })
    const { ctx, registrations } = createContext()
    instance.apply(ctx)
    const page = registrations.find((entry) => entry.name === 'settings.section')
      ?.component as React.ComponentType<Record<string, unknown>>
    const render = (): string =>
      renderToStaticMarkup(React.createElement(page, { t: (key: string) => key }))

    const markup = render()
    for (const key of ['settings.blur', 'settings.scrim', 'settings.glass', 'settings.bright']) {
      expect(markup).toContain(key)
    }
    expect(markup.match(/data-maple-page="/g)).toHaveLength(7)
    expect(markup).toContain('data-maple-page="outfits"')
    expect(markup).toContain('data-maple-page="rings"')
    expect(markup.match(/data-maple-choice="/g)).toHaveLength(11 + internals.CHAT_RINGS.length)
    expect(markup).toContain('settings.ringGroup.plain')
    expect(markup).toContain('settings.ringGroup.chat')
    expect(markup).toContain('settings.ringGroup.scene')
    expect(markup).toContain('data-maple-ring="say"')
    expect(markup).toContain('data-maple-ring="smega"')
    expect(markup).toContain('data-maple-ring="leaf"')
    expect(markup).toContain('data-maple-preview=')
    expect(markup.match(/type="range"/g)).toHaveLength(4)
    expect(markup).not.toContain('settings.backdropOffHint')

    internals.getStore().set({ backdrop: 'off' })
    expect(render()).toContain('settings.backdropOffHint')
    internals.getStore().set({ backdrop: 'frame' })
  })

  it('frames the settings cards only while the skin and frames are on', () => {
    instance.apply(createContext().ctx)
    const panel = renderToStaticMarkup(
      React.createElement(internals.MaplePanel, { title: 'Title' }, 'Body'),
    )
    expect(panel).toContain('border-image')
    internals.getStore().set({ frames: false })
    const plain = renderToStaticMarkup(
      React.createElement(internals.MaplePanel, { title: 'Title' }, 'Body'),
    )
    expect(plain).not.toContain('border-image')
    expect(plain).toContain('Title')
    expect(plain).toContain('Body')
  })

  it('shows a localized town sign only on the decorated blank home and preserves the draft slot', () => {
    const { ctx, registrations } = createContext()
    instance.apply(ctx)
    const frame = registrations.find((entry) => entry.name === 'conversation.hero.frame')
      ?.component as React.ComponentType<Record<string, unknown>>
    const render = (hero: boolean) =>
      renderToStaticMarkup(
        React.createElement(frame, { hero, t: (key: string) => key }, 'composer-draft'),
      )
    internals.getStore().set({ theme: 'elnath', backdrop: 'frame', skin: true, artwork: true })
    const home = render(true)
    expect(home).toContain('data-maple-departure="elnath"')
    expect(home).toContain('settings.theme.elnath')
    expect(home).toContain('departure.next')
    expect(home.match(/composer-draft/g)).toHaveLength(1)
    expect(render(false)).not.toContain('data-maple-departure')
    internals.getStore().set({ artwork: false })
    expect(render(true)).not.toContain('data-maple-departure')
    expect(render(true)).toContain('composer-draft')
  })

  it('paints the hero-only backdrop only on a blank session', () => {
    const path = 'wallpapers/desktop/test.jpg'
    internals.seedAsset(path, PIXEL)
    const { ctx, registrations } = createContext()
    instance.apply(ctx)
    const frame = registrations.find((entry) => entry.name === 'conversation.hero.frame')
      ?.component as React.ComponentType<Record<string, unknown>>

    internals.getStore().set({ sceneryAsset: path, backdrop: 'hero' })
    const session = renderToStaticMarkup(React.createElement(frame, { hero: false }, null))
    expect(session).not.toContain('<img')
    const home = renderToStaticMarkup(React.createElement(frame, { hero: true }, null))
    expect(home).toContain('<img')
    expect(home).toContain(PIXEL)

    internals.getStore().set({ backdrop: 'frame' })
    const framed = renderToStaticMarkup(React.createElement(frame, { hero: true }, null))
    expect(framed).not.toContain('<img')

    internals.getStore().set({ backdrop: 'off' })
    expect(renderToStaticMarkup(React.createElement(frame, { hero: true }, null))).not.toContain(
      '<img',
    )
  })

  it('explains a device without the collection instead of failing', () => {
    internals.setCollection({ status: 'missing', available: false, categories: [] })
    const t = (key: string) => key
    const markup = renderToStaticMarkup(
      React.createElement(internals.CollectionCard, { t, openParty: () => {} }),
    )
    expect(markup).toContain('data-collection-state="missing"')
    expect(markup).toContain('settings.collectionMissing')
    expect(markup).toContain('settings.collectionMissingHint')
    expect(markup).toContain('settings.collectionMissingRoot')
    expect(markup).toContain('settings.collectionUseCast')
    expect(markup).toContain('~/MapleStory_Collection')
    expect(markup).not.toContain('settings.collectionErrorHint')
    // The summary names the fallbacks instead of reporting a failed image load.
    expect(markup).toContain('settings.collectionBuiltInBackdrop')
    expect(markup).toContain('settings.collectionBuiltInCurrent')
    expect(markup).not.toContain('settings.collectionRetryImage')

    internals.setCollection({
      status: 'error',
      available: false,
      categories: [],
      error: 'HTTP 500',
    })
    const failed = renderToStaticMarkup(React.createElement(internals.CollectionCard, { t }))
    expect(failed).toContain('data-collection-state="error"')
    expect(failed).toContain('HTTP 500')
    expect(failed).toContain('settings.collectionErrorHint')
    expect(failed).not.toContain('settings.collectionMissingHint')
  })

  it('renders the ready collection with search, slots and the live preview', () => {
    internals.setCollection({
      status: 'ready',
      available: true,
      root: '~/MapleStory_Collection',
      categories: [
        {
          id: 'monsters',
          items: [
            {
              id: 'sprites/monsters/a.gif',
              name: 'Slime',
              width: 71,
              height: 51,
              bytes: 2048,
              frames: 6,
              animated: true,
            },
          ],
        },
        { id: 'bosses', items: [{ id: 'sprites/bosses/b.gif', name: 'Mushmom' }] },
        { id: 'heroes', items: [{ id: 'heroes/sprites/c.gif', name: 'Aran' }] },
        {
          id: 'maps',
          items: [{ id: 'thumbs/maps/d.jpg', name: 'Henesys', full: 'maps/d.png' }],
        },
        {
          id: 'wallpapers',
          items: [
            {
              id: 'thumbs/wallpapers_desktop/e.jpg',
              name: 'Green Trees',
              full: 'wallpapers/desktop/e.jpg',
            },
          ],
        },
      ],
    })
    const t = (key: string) => key
    instance.apply(createContext().ctx)
    const monsters = renderToStaticMarkup(React.createElement(internals.CollectionCard, { t }))
    expect(monsters).toContain('settings.collection.monsters')
    expect(monsters).toContain('settings.collection.bosses')
    expect(monsters).toContain('Slime')
    expect(monsters).toContain('settings.wardrobe.favorites')
    expect(monsters).toContain('settings.wardrobe.recent')
    expect(monsters).toContain('type="search"')
    expect(monsters).toContain('settings.slot.m1')
    expect(monsters).toContain('settings.slot.assistant')
    expect(monsters).toContain('settings.slot.pet')
    expect(monsters).toContain('settings.inspectorHint')
    expect(monsters).not.toContain('settings.collection.stills')

    const maps = renderToStaticMarkup(
      React.createElement(internals.CollectionCard, { t, initialTab: 'maps' }),
    )
    expect(maps).toContain('Henesys')
    expect(maps).toContain('settings.collectionNoBackdrop')
    expect(maps).toContain('settings.livePreview')
    expect(maps).toContain('settings.blur')
    expect(maps).toContain('settings.scrim')
    expect(maps).toContain('settings.glass')
    expect(maps).toContain('type="range"')

    const wallpapers = renderToStaticMarkup(
      React.createElement(internals.CollectionCard, { t, initialTab: 'wallpapers' }),
    )
    expect(wallpapers).toContain('Green Trees')
  })

  it('shows a sprite in the inspector at whole-pixel scale', () => {
    const t = (key: string) => key
    const item: CollectionItem = {
      id: 'sprites/monsters/a.gif',
      name: 'Slime',
      width: 71,
      height: 51,
      bytes: 2048,
      frames: 6,
      animated: true,
    }
    const markup = renderToStaticMarkup(
      React.createElement(internals.SpriteInspector, {
        t,
        item,
        entry: { status: 'ready', url: PIXEL },
      }),
    )
    expect(markup).toContain('width:142px')
    expect(markup).toContain('height:102px')
    expect(markup).toContain('image-rendering:pixelated')
    expect(markup).toContain('71 × 51 px')
    expect(markup).toContain('2 KB')
    expect(markup).toContain('6 settings.frameCount')
    const loading = renderToStaticMarkup(
      React.createElement(internals.SpriteInspector, { t, item, entry: undefined }),
    )
    expect(loading).toContain('settings.collectionStatusLoading')
  })

  it('renders the slider and the segmented choice with their labels', () => {
    const slider = renderToStaticMarkup(
      React.createElement(internals.Slider, {
        label: 'Blur',
        value: 14,
        min: 0,
        max: 32,
        step: 1,
        format: (value: number) => `${value}px`,
        onChange: () => {},
      }),
    )
    expect(slider).toContain('type="range"')
    expect(slider).toContain('14px')
    const segmented = renderToStaticMarkup(
      React.createElement(internals.Segmented, {
        label: 'Reach',
        value: 'frame',
        options: [
          { value: 'frame', label: 'Window' },
          { value: 'off', label: 'Off' },
        ],
        onChange: () => {},
      }),
    )
    expect(segmented).toContain('role="radiogroup"')
    expect(segmented).toContain('aria-checked="true"')
    expect(segmented).toContain('Off')
  })
})

describe('component skin', () => {
  const modules = internals.indexClassNames([
    '.kB3qhq_root .kB3qhq_newSession:hover .kB3qhq_panelGlyph',
    '.JoiKIa_sessionRow.JoiKIa_selected .JoiKIa_title',
    '._button_1ulci_2._md_1ulci_23._sm_1ulci_28._primary_1ulci_36._ghost_1ulci_46',
    '.SJRB_q_trigger .SJRB_q_triggerIcon .SJRB_q_triggerLabel .SJRB_q_chevron',
    '.orca-root .orca-session.is-current .orca-session-title',
    '.h_iMMG_page .h_iMMG_header',
    '._root_l4nv8_9 ._header_l4nv8_16 ._row_l4nv8_26 ._leading_l4nv8_52 ._title_l4nv8_104',
    '._8_ESW_markdown ._8_ESW_compact ._8_ESW_tableScroll ._8_ESW_tableFill ._8_ESW_fenceSeat ._8_ESW_fileLink ._8_ESW_fileMention ._8_ESW_linkIcon',
    '.AkCqbG_userRow .AkCqbG_userStack .AkCqbG_attachmentRow .AkCqbG_fileCard',
    '.RZvdfa_row .RZvdfa_bubbleWidth .RZvdfa_bubble .RZvdfa_text .RZvdfa_details .RZvdfa_question .RZvdfa_header .RZvdfa_answer .RZvdfa_actions .RZvdfa_time .RZvdfa_action',
  ])
  const classOf = internals.createSkinResolver(modules)

  it('reads a class token as every module it could belong to', () => {
    expect(internals.readClassToken('kB3qhq_root')).toContainEqual({
      module: 'kB3qhq',
      name: 'root',
    })
    expect(internals.readClassToken('_button_1ulci_2')).toContainEqual({
      module: '1ulci',
      name: 'button',
    })
    expect(internals.readClassToken('_77Pn0W_triggerRow')).toContainEqual({
      module: '77Pn0W',
      name: 'triggerRow',
    })
    expect(internals.readClassToken('SJRB_q_trigger')).toContainEqual({
      module: 'SJRB_q',
      name: 'trigger',
    })
    // DSH 0.3 hashes class names as `_<hash>_<local>`; the hash may contain
    // an underscore and a digit-leading hash starts with an underscore.
    expect(internals.readClassToken('_8_ESW_markdown')).toContainEqual({
      module: '_8_ESW',
      name: 'markdown',
    })
    expect(internals.readClassToken('orca-session')).toEqual([{ module: '', name: 'orca-session' }])
  })

  it('binds each skin module to the page module that defines its members', () => {
    expect(classOf('sidebar', 'newSession')).toBe('kB3qhq_newSession')
    expect(classOf('rows', 'sessionRow')).toBe('JoiKIa_sessionRow')
    expect(classOf('button', 'primary')).toBe('_primary_1ulci_36')
    expect(classOf('permission', 'trigger')).toBe('SJRB_q_trigger')
    expect(classOf('orca', 'session')).toBe('orca-session')
    expect(classOf('disclosure', 'leading')).toBe('_leading_l4nv8_52')
    expect(classOf('markdown', 'markdown')).toBe('_8_ESW_markdown')
    expect(classOf('markdown', 'compact')).toBe('_8_ESW_compact')
    expect(classOf('markdown', 'fileMention')).toBe('_8_ESW_fileMention')
    expect(classOf('markdown', 'nope')).toBeUndefined()
    expect(classOf('sidebar', 'nope')).toBeUndefined()
    expect(classOf('nope', 'root')).toBeUndefined()
  })

  it('resolves a selector or drops it when the page lacks the class', () => {
    expect(internals.resolveSelector('{sidebar.newSession}:hover', classOf)).toBe(
      '.kB3qhq_newSession.kB3qhq_newSession.kB3qhq_newSession:hover',
    )
    expect(internals.resolveSelector('{sidebar.missing}', classOf)).toBeUndefined()
  })

  it('names only declared module members in its rules', () => {
    const rules = [
      ...internals.SKIN_RULES,
      ...internals.FRAME_RULES,
      ...internals.PRESS_RULES,
      ...internals.PET_RULES,
      ...internals.backdropRules(true),
    ]
    for (const [template] of rules) {
      for (const match of template.matchAll(/\{([a-z]+)\.([A-Za-z][\w-]*)\}/g)) {
        const spec = internals.SKIN_MODULES[match[1] ?? '']
        expect(spec, match[0]).toBeDefined()
        if (spec === undefined) continue
        expect(skinModule(spec, 0).members, match[0]).toContain(match[2])
      }
    }
  })

  it('emits every rule for a page that has the modules', () => {
    const dropped: string[] = []
    const css = internals.composeSkin(
      internals.SCENE_FALLBACK,
      internals.createSkinResolver(internals.indexClassNames(selectorsForEveryModule())),
      dropped,
    )
    expect(dropped).toEqual([])
    expect(css).not.toMatch(/\{[a-z]+\./)
    expect(css).toContain('body[data-ds-dark-theme] {')
    expect(css).toContain('component skin: henesys')
    expect(css).toContain('.orca-session.orca-session.orca-session.is-current')
    expect(css).toContain('@media (hover: hover)')
    expect(css).toContain('translateY(1px)')
    expect(css).toContain('--m-gold')
    expect(css).toContain('--m-frame-art')
    expect(css).not.toContain('-webkit-backdrop-filter')
    expect(css).not.toContain('border-image')
  })

  it('sits the user bubble above-left of the portrait', () => {
    const css = internals.composeSkin(internals.SCENE_FALLBACK, classOf, [])
    // Newer clients wrap UserContent in a display:contents factory outlet, so
    // the stack needs its own grid placement for the actions to fall below it.
    expect(css).toContain(
      '.AkCqbG_userRow.AkCqbG_userRow.AkCqbG_userRow:has([data-maple-avatar]) .AkCqbG_userStack.AkCqbG_userStack.AkCqbG_userStack { grid-column: 2; grid-row: 1; max-width: calc(var(--dsh-chat-content-width, 748px) * 0.702); }',
    )
    expect(css).toContain(
      '.AkCqbG_userRow.AkCqbG_userRow.AkCqbG_userRow [data-maple-avatar] { grid-column: 3; grid-row: 2; align-self: end; }',
    )
    // The plain bubble has a clean speech corner driven by the ring layer;
    // the two stud slots belong to the ring frame, and classic chat rings
    // may use the bottom-right slot for a short speech tail.
    expect(css).toContain(
      '[data-message-bubble][data-message-bubble][data-message-bubble] { position:relative;border:var(--m-ring-border,',
    )
    expect(css).toContain(
      'border-bottom-right-radius:var(--m-ring-corner,var(--m-bubble-corner,5px))',
    )
    expect(css).toContain(
      '[data-message-bubble][data-message-bubble][data-message-bubble]::before {',
    )
    expect(css).toContain(
      '[data-message-bubble][data-message-bubble][data-message-bubble]::after {',
    )
    expect(css).not.toContain('right:-5px;bottom:10px;')
  })

  it('keeps every chat row on the portrait-free content axis', () => {
    const both = internals.composeSkin(internals.SCENE_FALLBACK, classOf, [], {
      assistant: true,
      assistantUrl: PIXEL,
      userAvatar: true,
    })
    expect(both).toContain(
      '[data-chat-flow=""]:not([data-step-process-content]){--m-chat-left-gutter:44px;--m-chat-right-gutter:44px;max-width:calc(var(--dsh-chat-content-width, 748px) + 88px)}',
    )
    expect(both).toContain(
      '@media(max-width:680px){[data-chat-flow=""]:not([data-step-process-content]){--m-chat-left-gutter:31px;max-width:calc(var(--dsh-chat-content-width, 748px) + 75px)}}',
    )
    expect(both).toContain(
      '[data-slot="conversation.chat.flow"] > :is([data-chat-flow-kind], [data-chat-group-key], [data-chat-running]):not([data-chat-flow-kind="user"]):not([data-chat-flow-kind="steering"]):not([data-chat-flow-kind="question-reply"]){padding-inline-start:var(--m-chat-left-gutter,0px);padding-inline-end:var(--m-chat-right-gutter,0px)}',
    )
    expect(both).toContain(
      '[data-slot="conversation.chat.flow"] > :is([data-chat-flow-kind="user"], [data-chat-flow-kind="steering"]):not(:has([data-maple-avatar])){padding-inline-end:var(--m-chat-right-gutter,0px)}',
    )
    expect(both).toContain(
      '[data-slot="conversation.chat.flow"] > :is([data-chat-flow-kind="question-reply"], [data-pending-steering], [data-submission-echo]){padding-inline-end:var(--m-chat-right-gutter,0px)}',
    )

    const assistantOnly = internals.composeSkin(internals.SCENE_FALLBACK, classOf, [], {
      assistant: true,
      assistantUrl: PIXEL,
    })
    // One portrait still reserves both gutters so the content axis holds still.
    expect(assistantOnly).toContain(
      '--m-chat-left-gutter:44px;--m-chat-right-gutter:44px;max-width:calc(var(--dsh-chat-content-width, 748px) + 88px)',
    )
    expect(assistantOnly).toContain(
      '[data-chat-flow-kind="assistant-step"][data-chat-group-part="response"]::before{content:',
    )
    const userOnly = internals.composeSkin(internals.SCENE_FALLBACK, classOf, [], {
      userAvatar: true,
    })
    expect(userOnly).toContain(
      '--m-chat-left-gutter:44px;--m-chat-right-gutter:44px;max-width:calc(var(--dsh-chat-content-width, 748px) + 88px)',
    )
    expect(userOnly).not.toContain('::before{content:"🧙"')
    // With neither portrait there is nothing to reserve.
    expect(internals.composeSkin(internals.SCENE_FALLBACK, classOf, [])).not.toContain(
      '--m-chat-left-gutter',
    )
  })

  it('turns the assistant question and user answer into a quest-paper block', () => {
    const css = internals.composeSkin(internals.SCENE_FALLBACK, classOf, [])
    // The client renders the reply through UserMessageBubble without the
    // chat-bubble marker, so the theme has to give it the ring surface itself.
    expect(css).toContain(
      '.RZvdfa_bubble.RZvdfa_bubble.RZvdfa_bubble { position:relative;border:var(--m-ring-border,',
    )
    expect(css).toContain('.RZvdfa_bubble.RZvdfa_bubble.RZvdfa_bubble { padding: 13px 16px 14px; }')
    expect(css).toContain(
      '.RZvdfa_question.RZvdfa_question.RZvdfa_question::before { content: "Q";',
    )
    expect(css).toContain('.RZvdfa_answer.RZvdfa_answer.RZvdfa_answer::before { content: "A";')
    expect(css).toContain('.RZvdfa_header.RZvdfa_header.RZvdfa_header {')
    expect(css).toContain('color: color-mix(in srgb, var(--m-brand) 80%, var(--m-ink))')
    expect(css).toContain('border-inline-start: 3px solid var(--m-brand)')
    expect(css).toContain(
      '@media (hover: hover) { .RZvdfa_action.RZvdfa_action.RZvdfa_action:hover {',
    )
  })

  it('equips the classic chat bubbles and the scene rings', () => {
    expect(internals.RING_GROUPS.map((group) => [group.id, [...group.rings]])).toEqual([
      ['plain', ['none']],
      ['chat', ['say', 'whisper', 'party', 'friend', 'guild', 'alliance', 'megaphone', 'smega']],
      ['scene', ['leaf', 'snow', 'petal', 'star', 'clock', 'neon']],
    ])
    expect(internals.RING_IDS).toEqual(internals.RING_GROUPS.flatMap((group) => group.rings))
    expect(internals.CHAT_RINGS).toEqual(internals.RING_IDS)
    expect(new Set(internals.RING_IDS).size).toBe(internals.RING_IDS.length)
    const plain = internals.ringVariables('none')
    expect(Object.keys(plain).sort()).toEqual([...internals.RING_VARS].sort())
    expect(plain['--m-ring-jewel-color']).toBe('transparent')
    expect(plain['--m-ring-outline']).toBe('var(--m-edge, #c9aa86)')
    expect(internals.ringVariables('missing')).toEqual(plain)
    for (const id of internals.RING_IDS) {
      const vars = internals.ringVariables(id) as Record<string, string>
      expect(Object.keys(vars).sort(), id).toEqual([...internals.RING_VARS].sort())
      for (const [name, value] of Object.entries(vars)) {
        expect(value, `${id} ${name}`).not.toContain('undefined')
      }
      if (id === 'none') continue
      expect(vars['--m-ring-border'], id).not.toBe(plain['--m-ring-border'])
      expect(vars['--m-ring-fill'], id).not.toBe(plain['--m-ring-fill'])
      expect(vars['--m-ring-outline'], id).not.toBe(plain['--m-ring-outline'])
      expect(vars['--m-ring-jewel-mask'], id).toContain('data:image/svg+xml')
      expect(vars['--m-ring-jewel-color'], id).not.toBe('transparent')
      expect(vars['--m-ring-crest-mask'], id).toContain('data:image/svg+xml')
    }
    // The six speech channels fill the bottom-right stud with a speech tail
    // that matches the bubble's low gradient stop. The two broadcast rings
    // keep the slot for a signal/star mark and draw a top strip instead.
    for (const id of ['say', 'whisper', 'party', 'friend', 'guild', 'alliance']) {
      const vars = internals.ringVariables(id) as Record<string, string>
      expect(vars['--m-ring-jewel-color'], id).toBe('var(--m-ring-tail)')
      expect(vars['--m-ring-jewel-filter'], id).toContain('drop-shadow(1.5px 0 0')
    }
    expect(internals.ringVariables('megaphone')['--m-ring-fill']).toContain('#bf3a2c 0 5px')
    expect(internals.ringVariables('smega')['--m-ring-fill']).toContain('#1f5fa6 0 6px')
    expect(internals.ringVariables('party')['--m-ring-fill']).toContain(
      'var(--m-ring-fill-top, 84%)',
    )
    const preview = internals.ringPreviewCss()
    expect(preview).toContain('.m-ring-sample {')
    expect(preview).toContain('.m-ring-sample::before {')
    expect(preview).toContain('.m-ring-sample::after {')
  })

  it('dresses reading markdown with a reply card and scene ornaments', () => {
    const css = internals.composeSkin(internals.SCENE_FALLBACK, classOf, [])
    const rich =
      '._8_ESW_markdown._8_ESW_markdown._8_ESW_markdown:not(._8_ESW_compact._8_ESW_compact._8_ESW_compact):not([data-markdown-variant="compact"])'
    const reply = `[data-chat-flow-kind="assistant-step"][data-chat-group-part="response"] ${rich}`

    // The quest-paper card belongs to assistant responses only.
    expect(css).toContain(`${reply} { position:relative;isolation:isolate;box-sizing:border-box;`)
    expect(css).toContain(
      'background:var(--m-facets),var(--m-reflection),linear-gradient(180deg,color-mix(in srgb,var(--m-surf) 90%,transparent),color-mix(in srgb,var(--m-surf) 78%,transparent));',
    )
    const cardRules = css
      .split('\n')
      .filter((line) => line.includes('{ position:relative;isolation:isolate;'))
    expect(cardRules).toHaveLength(1)
    expect(cardRules[0]).toContain(reply)
    // Compact reasoning rows and document Markdown keep the plain base sheet.
    expect(css).toContain(
      '._8_ESW_markdown._8_ESW_markdown._8_ESW_markdown:not(._8_ESW_compact._8_ESW_compact._8_ESW_compact):not([data-markdown-variant="compact"]) h1:not(.sr-only) {',
    )
    // Headings, bold, inline code, quotes, rules and tables carry the skin.
    expect(css).toContain(
      `${rich} h2:not(.sr-only) { position:relative;display:block;margin:20px 0 10px;`,
    )
    expect(css).toContain(`${rich} h4:not(.sr-only) { display:block;width:fit-content;`)
    // Footnote labels stay hidden under their screen-reader utility class.
    expect(css).toContain(`${rich} h2:not(.sr-only)::before {`)
    expect(css).toContain(
      `${rich} strong { font-weight:700;color:var(--m-ink);background:linear-gradient(180deg,transparent 58%,`,
    )
    expect(css).toContain(`${rich} :not(pre) > code { border:1px solid color-mix`)
    expect(css).toContain(`${rich} blockquote::before { content:"“";`)
    expect(css).toContain(`${rich} hr::after {`)
    expect(css).toContain(
      `${rich} th { background:linear-gradient(180deg,var(--m-plate-soft-2),var(--m-plate-soft));`,
    )
    expect(css).toContain(
      `${rich} tbody tr:nth-child(even) td { background:color-mix(in srgb,var(--m-plate-soft) 42%,transparent); }`,
    )
    // Unordered bullets and the checkbox use the scene ornament and plate.
    expect(css).toContain(
      `${rich} ul:not(.contains-task-list) > li::before { content:"";position:absolute;left:1px;top:.44em;width:12px;height:12px;background:var(--m-brand);mask: var(--m-ornament)`,
    )
    expect(css).toContain(`${rich} input[type="checkbox"]:checked::after {`)
    // The chip and plaque highlights use the low bevel token the sheet defines.
    expect(css).toContain('--m-bevel-lo: inset 0 1px 0')
    // Wide tables stay inside the reply card instead of breaking out to the
    // chat column.
    expect(css).toContain(
      `${reply} .md-table-wide { width:100%;max-width:100%;margin-left:0;padding-left:0; }`,
    )
  })

  it('resolves the reading layer for legacy markdown classes', () => {
    const markdownIndex = Object.keys(internals.SKIN_MODULES).indexOf('markdown')
    const legacy =
      '._markdown_13jw0_5 ._compact_13jw0_351 ._tableScroll_13jw0_199 ._tableFill_13jw0_252 ._fenceSeat_13jw0_146 ._fileLink_13jw0_59 ._fileMention_13jw0_92 ._linkIcon_13jw0_101'
    const selectors = [
      ...selectorsForEveryModule().filter(
        (selector) => !selector.startsWith(`.M${markdownIndex}x_`),
      ),
      legacy,
    ]
    const legacyOf = internals.createSkinResolver(internals.indexClassNames(selectors))
    const dropped: string[] = []
    const css = internals.composeSkin(internals.SCENE_FALLBACK, legacyOf, dropped)
    expect(dropped).toEqual([])
    expect(legacyOf('markdown', 'markdown')).toBe('_markdown_13jw0_5')
    expect(css).toContain(
      '[data-chat-flow-kind="assistant-step"][data-chat-group-part="response"] ._markdown_13jw0_5._markdown_13jw0_5._markdown_13jw0_5:not(._compact_13jw0_351._compact_13jw0_351._compact_13jw0_351):not([data-markdown-variant="compact"]) {',
    )
    expect(css).toContain(
      '._markdown_13jw0_5._markdown_13jw0_5._markdown_13jw0_5:not(._compact_13jw0_351._compact_13jw0_351._compact_13jw0_351):not([data-markdown-variant="compact"]) ul:not(.contains-task-list) > li::before {',
    )
  })

  it('adds the glass, frame and avatar layers on request', () => {
    const classOfEvery = internals.createSkinResolver(
      internals.indexClassNames(selectorsForEveryModule()),
    )
    const dropped: string[] = []
    const css = internals.composeSkin(internals.SCENE_FALLBACK, classOfEvery, dropped, {
      backdrop: true,
      blur: true,
      frames: true,
      pets: true,
    })
    expect(dropped).toEqual([])
    expect(css).toContain('backdrop-filter: blur(var(--m-blur))')
    expect(css).toContain('[data-slot="sidebar"][data-slot="sidebar"][data-slot="sidebar"]')
    expect(css).toContain(
      '.M0x_sidebarCol.M0x_sidebarCol.M0x_sidebarCol { background:var(--m-side-light),var(--m-glass-sidebar);',
    )
    expect(css).toContain('[data-conversation-scroll][data-conversation-scroll]')
    expect(css).toContain('background:var(--m-inlay),var(--m-cap),var(--m-plate-fill)')
    expect(css).toContain(
      'background:var(--m-ring-fill,var(--m-bubble-fill,var(--m-corner,none),linear-gradient(165deg',
    )
    expect(css).toContain('background:var(--m-inlay),var(--m-corner),var(--m-reflection)')
    expect(css).toContain('background:var(--m-inlay),var(--m-cap),var(--m-paper)')
    expect(css).toContain(
      ':focus-visible:not(:disabled):not([aria-disabled="true"]):not([data-disabled])',
    )
    expect(css).toContain(':has([data-maple-pets])')
    expect(css).not.toContain('border-image: var(--m-frame-art)')
    expect(css).toContain('var(--m-reading-light),var(--m-glass-flow)')
    expect(css).toContain('var(--m-side-light),var(--m-glass-sidebar)')
    expect(css).toContain(
      '[data-conversation-tabs] button[role="tab"][aria-selected="true"] { color: color-mix(in srgb, var(--m-brand) 78%, var(--m-ink)); font-weight: 700; }',
    )
    expect(css).toContain(':not(:hover):not(:focus-within):not(:has([aria-expanded="true"]))')
    expect(css).toContain('var(--m-sill),var(--m-halo)')
    expect(css).toContain('var(--m-code)')
    expect(css).toContain('@container maple-seat scroll-state(stuck: bottom)')
    expect(css).toContain('inset:-24px 0 0;pointer-events:none;z-index:-1')
    expect(internals.composeSkin(internals.SCENE_FALLBACK, classOfEvery, [], {})).not.toContain(
      'maple-seat',
    )
    expect(css).toContain('padding-bottom: 124px')
    expect(css).toContain('[data-slot="conversation.view"] > [data-slot-item] > *')
    expect(css).toContain('@container maple-stack (min-width: 460px)')
    expect(css).toContain('[data-testid="todo-panel"]:only-child button[aria-expanded="false"]')
    expect(css).toContain(
      '[data-slot="conversation.input.dock"] > [data-slot-item]:not(:empty) > [data-testid="todo-panel"]:only-child',
    )
    expect(css).toContain(
      '[data-slot="conversation.input.dock"]:has([data-testid="todo-panel"]) + [data-slot="conversation.composer.bar"]',
    )
    expect(css).toContain('> [data-slot-item] > [data-testid="todo-panel"]')
    expect(css).toContain(':not(:has([data-maple-pets] [data-kind="monster"]))')
    expect(css).toContain('margin-top:6px')
    const lite = internals.composeSkin(internals.SCENE_FALLBACK, classOfEvery, [], {
      backdrop: true,
      blur: false,
    })
    expect(lite).toContain('var(--m-glass-sidebar)')
    expect(lite).not.toContain('-webkit-backdrop-filter')
    expect(lite).toContain('--dsw-menu-backdrop-filter: none')
  })

  it('repeats attribute selectors and drops the blur in performance mode', () => {
    expect(internals.tripleAttributes('[data-slot="sidebar"] {sidebar.root}')).toBe(
      '[data-slot="sidebar"][data-slot="sidebar"][data-slot="sidebar"] {sidebar.root}',
    )
    const blurred = internals.backdropRules(true).map(([, declarations]) => declarations)
    const plain = internals.backdropRules(false).map(([, declarations]) => declarations)
    expect(blurred.filter((entry) => entry.includes('backdrop-filter')).length).toBeGreaterThan(3)
    expect(plain.some((entry) => entry.includes('backdrop-filter'))).toBe(false)
    // One rule exists only with a blur: the sticky bar's fading edge.
    expect(blurred.filter((entry) => entry.includes('mask')).length).toBe(1)
    expect(plain).toHaveLength(blurred.length - 1)
    expect(
      internals
        .backdropRules(true)
        .filter(([selector]) => selector.includes('[data-slot="sidebar"]')),
    ).toHaveLength(1)
  })

  it('glazes a global panel and the sticky bar of the plugins page', () => {
    const rules = internals.backdropRules(true)
    const panel = rules.find(
      ([selector]) => selector === '[data-global-panel][data-global-panel][data-global-panel]',
    )
    const layer = rules.find(([selector]) => selector.includes('::before'))
    const bar = rules.find(([selector]) => selector.includes('[data-plugin-bar]'))
    // The glass is a layer behind the page, never a filter on the panel itself:
    // that would make the panel a backdrop root and hide the rows from the bar.
    expect(panel?.[1]).toContain('isolation: isolate')
    expect(panel?.[1]).not.toContain('backdrop-filter')
    expect(layer?.[0]).toBe('[data-global-panel][data-global-panel][data-global-panel]::before')
    expect(layer?.[1]).toContain('z-index:-1')
    expect(layer?.[1]).toContain('var(--m-reading-light),var(--m-glass-flow)')
    expect(layer?.[1]).toContain('backdrop-filter')
    expect(bar?.[0]).toBe('[data-plugin-bar][data-plugin-bar][data-plugin-bar]::before')
    expect(bar?.[1]).toContain('background: transparent')
    expect(bar?.[1]).not.toContain('backdrop-filter')
    const scrolled = rules.find(([selector]) => selector.includes('[data-scrolled]'))
    expect(scrolled?.[0]).toBe(
      '[data-plugin-bar][data-plugin-bar][data-plugin-bar][data-scrolled]::before',
    )
    // Frosted, not filled: an opaque strip would read as a white band over the glass.
    expect(scrolled?.[1]).toContain('background: transparent')
    expect(scrolled?.[1]).toContain('backdrop-filter: blur(24px)')
    expect(scrolled?.[1]).not.toContain('var(--m-glass-card)')
    expect(scrolled?.[1]).not.toContain('mask')
    // The fading edge belongs to the collapsing bar only; the collapsed bar
    // ends at the client's own hairline.
    const fading = rules.find(([selector]) => selector.includes(':not([data-compact])'))
    expect(fading?.[0]).toBe(
      '[data-plugin-bar][data-plugin-bar][data-plugin-bar][data-scrolled]:not([data-compact])::before',
    )
    expect(fading?.[1]).toContain('mask: linear-gradient(180deg')
    const plain = internals.backdropRules(false)
    expect(plain.find(([selector]) => selector.includes('::before'))?.[1]).not.toContain(
      'backdrop-filter',
    )
    expect(plain.some(([selector]) => selector.includes(':not([data-compact])'))).toBe(false)
    // Without a blur to hide the rows, the strip falls back to an opaque fill.
    expect(plain.find(([selector]) => selector.includes('[data-scrolled]'))?.[1]).toContain(
      'var(--m-glass-card)',
    )
    const classOfEvery = internals.createSkinResolver(
      internals.indexClassNames(selectorsForEveryModule()),
    )
    const css = internals.composeSkin(internals.SCENE_FALLBACK, classOfEvery, [], {
      backdrop: true,
      blur: true,
    })
    expect(css).toContain('[data-global-panel][data-global-panel][data-global-panel] {')
    expect(css).toContain('[data-global-panel][data-global-panel][data-global-panel]::before {')
    expect(css).toContain('[data-plugin-bar][data-plugin-bar][data-plugin-bar]::before {')
    expect(internals.composeSkin(internals.SCENE_FALLBACK, classOfEvery, [], {})).not.toContain(
      'data-global-panel',
    )
  })

  it('emits only the variables for a page that has none of them', () => {
    const dropped: string[] = []
    const css = internals.composeSkin(
      internals.SCENE_FALLBACK,
      internals.createSkinResolver(internals.indexClassNames([])),
      dropped,
    )
    const rules = [...internals.SKIN_RULES, ...internals.PRESS_RULES]
    const named = rules
      .flatMap(([template]) => template.split(',').map((part) => part.trim()))
      .filter((part) => part.includes('{'))
    const attributeOnly = rules.filter(([template]) =>
      template.split(',').some((part) => !part.includes('{')),
    ).length
    expect(dropped).toHaveLength(named.length)
    expect(css).not.toMatch(/\{[a-z]+\./)
    // One comment, the two variable blocks, and one line per hook-only rule.
    expect(css).toContain('@starting-style')
    expect(css.split('\n@media (prefers-reduced-motion:')[0]?.split('\n').length).toBe(
      3 + attributeOnly,
    )
  })

  it('gives every scene its own frame, plate and ornament in both modes', () => {
    const ornaments = new Set<string>()
    const frames = new Set<string>()
    for (const scene of internals.ALL_SCENES) {
      const skin = internals.SKINS[scene.id]
      expect(skin, scene.id).toBeDefined()
      const light = internals.skinVariables(scene, 'light')
      const dark = internals.skinVariables(scene, 'dark')
      expect(Object.keys(dark).sort()).toEqual(Object.keys(light).sort())
      expect(light['--m-ink'], scene.id).toMatch(HEX)
      expect(dark['--m-ink'], scene.id).toMatch(HEX)
      expect(light['--m-fw']).toBe(`${skin?.frame}px`)
      expect(light['--m-lip']).toBe(`${skin?.lip}px`)
      expect(light['--m-ornament']).toContain(
        encodeURIComponent(internals.ORNAMENTS[skin?.ornament ?? ''] ?? ''),
      )
      expect(light['--m-frame-art']).toBe(
        internals.frameArtUrl(internals.FRAME_MATERIALS[scene.id] ?? ''),
      )
      expect(light['--m-plate-ink']).toBe(scene.light.onBrand)
      expect(dark['--m-plate-ink']).toBe(scene.dark.onBrand)
      ornaments.add(skin?.ornament ?? '')
      frames.add(`${skin?.frame}/${skin?.lip}/${skin?.glow}`)
    }
    expect(ornaments.size).toBeGreaterThanOrEqual(4)
    expect(frames.size).toBeGreaterThanOrEqual(8)
  })

  it('keeps the plate and button inks readable on their fills', () => {
    expect(internals.blendHex('#000000', 50, '#ffffff')).toBe('#808080')
    expect(internals.inkOn('#FFFFFF')).toBe('#1B120A')
    expect(internals.inkOn('#000000')).toBe('#FFFFFF')
    expect(internals.relativeLuminance('#FFFFFF')).toBeCloseTo(1, 5)
    for (const scene of internals.ALL_SCENES) {
      for (const mode of ['light', 'dark'] as const) {
        const role = scene[mode]
        const accent = role.accent ?? ''
        const brand = role.brand ?? ''
        expect(
          contrast(internals.inkOn(accent), accent),
          `${scene.id} ${mode} go`,
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          contrast(role.onBrand ?? '', brand),
          `${scene.id} ${mode} plate`,
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('keeps the real plate and Go gradient stops readable in both modes', () => {
    for (const scene of internals.ALL_SCENES) {
      for (const mode of ['light', 'dark'] as const) {
        const vars = internals.skinVariables(scene, mode)
        const label = `${scene.id} ${mode}`
        for (const stop of ['--m-plate-1', '--m-plate-2']) {
          expect(vars[stop], `${label} ${stop}`).toMatch(HEX)
          expect(
            contrast(vars['--m-plate-ink'] ?? '', vars[stop] ?? ''),
            `${label} ${stop}`,
          ).toBeGreaterThanOrEqual(4.5)
        }
        for (const stop of ['--m-go-1', '--m-go-2']) {
          expect(vars[stop], `${label} ${stop}`).toMatch(HEX)
          expect(
            contrast(vars['--m-go-ink'] ?? '', vars[stop] ?? ''),
            `${label} ${stop}`,
          ).toBeGreaterThanOrEqual(4.5)
        }
      }
    }
  })

  it('keeps links and focus rings legible on tinted scene surfaces', () => {
    for (const scene of internals.ALL_SCENES) {
      for (const mode of ['light', 'dark'] as const) {
        const role = scene[mode]
        for (const [fg, bg, minimum] of [
          ['brandText', 'brandSoft', 4.5],
          ['brandText', 'bubble', 4.5],
          ['brandText', 'sunken', 4.5],
          ['brandText', 'sidebar', 4.5],
          ['ring', 'bubble', 3],
          ['ring', 'sunken', 3],
          ['ring', 'sidebar', 3],
        ] as const) {
          expect(
            contrast(role[fg] ?? '', role[bg] ?? ''),
            `${scene.id} ${mode} ${fg}/${bg}`,
          ).toBeGreaterThanOrEqual(minimum)
        }
      }
    }
  })

  it('finishes each scene bubble and wires its frame and ring shares', () => {
    for (const scene of internals.ALL_SCENES) {
      const skin = internals.SKINS[scene.id]
      const light = internals.skinVariables(scene, 'light')
      const dark = internals.skinVariables(scene, 'dark')
      expect(light['--m-frame'], scene.id).toBe(`${skin?.frame}px solid var(--m-edge)`)
      expect(light['--m-bubble-border'], scene.id).toMatch(
        new RegExp(`^${skin?.frame}px solid #[0-9A-Fa-f]{6}$`),
      )
      expect(light['--m-bubble-corner'], scene.id).toMatch(/^\d+px$/)
      expect(light['--m-bubble-fill'], scene.id).toContain('var(--m-corner, none)')
      expect(light['--m-bubble-fill'], scene.id).toContain('linear-gradient(165deg')
      expect(light['--m-bubble-shadow'], scene.id).toContain('var(--m-glow-shadow)')
      expect(light['--m-ring-fill-top'], scene.id).toBe('72%')
      expect(light['--m-ring-fill-bottom'], scene.id).toBe('70%')
      expect(dark['--m-ring-fill-top'], scene.id).toBe('86%')
      expect(dark['--m-ring-fill-bottom'], scene.id).toBe('84%')
    }
  })

  it('mirrors only a collection portrait that looks the other way', () => {
    const classOfEvery = internals.createSkinResolver(
      internals.indexClassNames(selectorsForEveryModule()),
    )
    const upright = internals.composeSkin(internals.SCENE_FALLBACK, classOfEvery, [], {
      assistant: true,
      assistantUrl: 'data:image/gif;base64,AA',
    })
    expect(upright).toContain('data-chat-flow-kind="assistant-step"')
    expect(upright).not.toContain('scaleX(-1)')
    const mirrored = internals.composeSkin(internals.SCENE_FALLBACK, classOfEvery, [], {
      assistant: true,
      assistantUrl: 'data:image/gif;base64,AA',
      assistantFlip: true,
    })
    expect(mirrored).toContain('transform:scaleX(-1)')
    // The built-in emoji fallback has no image to mirror.
    const fallback = internals.composeSkin(internals.SCENE_FALLBACK, classOfEvery, [], {
      assistant: true,
      assistantFlip: true,
    })
    expect(fallback).toContain('🧙')
    expect(fallback).not.toContain('scaleX(-1)')
  })

  it('mounts, recomposes and retracts the sheet with the preference', async () => {
    await withFakeDocument(selectorsForEveryModule(), (styles) => {
      instance.apply(createContext().ctx)
      const sheet = () => styles.find((style) => style.attributes['data-maple-skin'] !== undefined)
      expect(sheet()?.textContent).toContain('component skin: henesys')
      expect(sheet()?.attributes['data-maple-skin-dropped']).toBe('')

      internals.getStore().set({ theme: 'kerning' })
      expect(sheet()?.textContent).toContain('component skin: kerning')

      internals.getStore().set({ skin: false })
      expect(sheet()).toBeUndefined()

      internals.getStore().set({ skin: true })
      expect(sheet()).toBeDefined()

      internals.getStore().set({ enabled: false })
      expect(sheet()).toBeUndefined()
    })
  })
})

describe('sprite facing', () => {
  it('reads a sprite facing from the collection folder it came from', () => {
    expect(internals.FACINGS).toEqual(['left', 'right', 'front'])
    expect(internals.PORTRAIT_FACING).toEqual({ assistant: 'right', user: 'left' })
    expect(internals.categoryOf('sprites/monsters/100002_red_snail.gif')).toBe('monsters')
    expect(internals.categoryOf('sprites/bosses/Black_Mage_1520029.gif')).toBe('bosses')
    expect(internals.categoryOf('heroes/sprites/Adele_3001950.gif')).toBe('heroes')
    expect(internals.categoryOf('sprites/png/100004_orange_mushroom.png')).toBe('stills')
    expect(internals.categoryOf('maps/100000000_Henesys.png')).toBe('maps')
    expect(internals.categoryOf('elsewhere/x.gif')).toBe('')
    expect(internals.categoryOf(undefined as unknown as string)).toBe('')
    // The game draws monsters and bosses looking left, heroes looking right.
    expect(internals.defaultFacing('monsters')).toBe('left')
    expect(internals.defaultFacing('bosses')).toBe('left')
    expect(internals.defaultFacing('heroes')).toBe('right')
    expect(internals.defaultFacing('stills')).toBe('front')
    expect(internals.defaultFacing('maps')).toBe('front')
    expect(internals.defaultFacing('unknown')).toBe('front')
  })

  it('mirrors only the portrait that would look away from the chat', () => {
    // The assistant portrait stands left of the reply and looks right.
    expect(internals.portraitFlip('assistant', 'left')).toBe(true)
    expect(internals.portraitFlip('assistant', 'right')).toBe(false)
    // My portrait stands right of the message and looks left.
    expect(internals.portraitFlip('user', 'right')).toBe(true)
    expect(internals.portraitFlip('user', 'left')).toBe(false)
    // A symmetric drawing never mirrors, and neither does an unrelated slot.
    expect(internals.portraitFlip('assistant', 'front')).toBe(false)
    expect(internals.portraitFlip('user', 'front')).toBe(false)
    expect(internals.portraitFlip('pet', 'left')).toBe(false)
  })

  it('lets one sprite override the folder convention and survives storage', () => {
    const hero = 'heroes/sprites/Adele_3001950.gif'
    const monster = 'sprites/monsters/100002_red_snail.gif'
    expect(internals.facingFor(hero, {})).toBe('right')
    expect(internals.facingFor(monster, {})).toBe('left')
    expect(internals.facingFor('elsewhere/x.gif', {})).toBe('front')
    const overrides = internals.withFacing({}, hero, 'left')
    expect(overrides).toEqual({ [hero]: 'left' })
    expect(internals.facingFor(hero, overrides)).toBe('left')
    expect(internals.withFacing(overrides, hero, 'left')).toBe(overrides)
    expect(internals.withFacing(overrides, hero, null)).toEqual({})
    expect(internals.withFacing({}, '../escape.gif', 'left')).toEqual({})
    expect(internals.withFacing({}, hero, 'sideways')).toEqual({})

    const raw = JSON.stringify({ [hero]: 'left', '../escape.gif': 'left', [monster]: 'up' })
    expect(internals.readFacing({ getItem: () => raw })).toEqual({ [hero]: 'left' })
    expect(internals.readFacing({ getItem: () => 'not json' })).toEqual({})
    expect(internals.readFacing({ getItem: () => '[]' })).toEqual({})
    expect(
      internals.readFacing({
        getItem: () => {
          throw new Error('blocked')
        },
      }),
    ).toEqual({})
    const writes: [string, string][] = []
    internals.writeFacing(
      {
        setItem: (key: string, value: string) => {
          writes.push([key, value])
        },
      },
      { [hero]: 'left' },
    )
    expect(writes).toEqual([[internals.FACING_KEY, JSON.stringify({ [hero]: 'left' })]])
  })

  it('shows the facing control for a sprite but not for a backdrop', () => {
    instance.apply(createContext().ctx)
    const t = (key: string) => key
    const monster = {
      id: 'sprites/monsters/100002_red_snail.gif',
      name: 'Red Snail',
      width: 35,
      height: 34,
      bytes: 2048,
      frames: 1,
      animated: false,
    } as CollectionItem
    const markup = renderToStaticMarkup(
      React.createElement(internals.SpriteInspector, { t, item: monster, entry: undefined }),
    )
    expect(markup).toContain('settings.facing')
    expect(markup).toContain('settings.facing.left')
    expect(markup).toContain('settings.facing.right')
    expect(markup).toContain('settings.facing.front')
    expect(markup).toContain('settings.facingHint')
    const backdrop = renderToStaticMarkup(
      React.createElement(internals.SpriteInspector, {
        t,
        item: { id: 'maps/100000000_Henesys.png', name: 'Henesys' } as CollectionItem,
        entry: undefined,
        backdrop: true,
      }),
    )
    expect(backdrop).not.toContain('settings.facing')
  })

  it('previews the portrait result for the selected slot', () => {
    instance.apply(createContext().ctx)
    const t = (key: string) => key
    const entry = { status: 'ready', url: PIXEL }
    const item = (id: string): CollectionItem =>
      ({ id, name: id, width: 40, height: 40, bytes: 2048, frames: 1, animated: false }) as never
    const hero = item('heroes/sprites/Adele_3001950.gif')
    const monster = item('sprites/monsters/100002_red_snail.gif')
    const render = (sprite: CollectionItem, role?: 'user' | 'assistant') =>
      renderToStaticMarkup(
        React.createElement(internals.SpriteInspector, { t, item: sprite, entry, role }),
      )

    // My portrait looks left: a right-facing hero is mirrored, a left-facing
    // monster stays as drawn.
    const mirrored = render(hero, 'user')
    expect(mirrored).toContain('settings.facingRule.userFlip')
    expect(mirrored).toContain('data-maple-flip-rule="flip"')
    expect(mirrored).toContain('transform:scaleX(-1)')
    const kept = render(monster, 'user')
    expect(kept).toContain('settings.facingRule.userKeep')
    expect(kept).toContain('data-maple-flip-rule="keep"')
    expect(kept).not.toContain('transform:scaleX(-1)')
    // The assistant portrait looks right.
    expect(render(monster, 'assistant')).toContain('settings.facingRule.assistantFlip')
    expect(render(hero, 'assistant')).toContain('settings.facingRule.assistantKeep')
    // Companions keep the artwork as drawn.
    const companion = render(hero)
    expect(companion).toContain('settings.facingRule.pet')
    expect(companion).toContain('data-maple-flip-rule="keep"')
  })

  it('drops an exception that only repeats the folder default', () => {
    instance.apply(createContext().ctx)
    const t = (key: string) => key
    const monster = {
      id: 'sprites/monsters/100002_red_snail.gif',
      name: 'Red Snail',
      width: 35,
      height: 34,
      bytes: 2048,
      frames: 1,
      animated: false,
    } as CollectionItem
    const inspector = () =>
      renderToStaticMarkup(
        React.createElement(internals.SpriteInspector, { t, item: monster, entry: undefined }),
      )
    // The folder already says left, so choosing it stores nothing.
    internals.changeFacing(monster.id, 'left')
    expect(inspector()).not.toContain('settings.facingDefault')
    internals.changeFacing(monster.id, 'right')
    expect(inspector()).toContain('settings.facingDefault')
    // Choosing the default again clears the exception.
    internals.changeFacing(monster.id, 'left')
    expect(inspector()).not.toContain('settings.facingDefault')
  })
})

describe('apply', () => {
  it('stacks the palette and retracts it on disposal', () => {
    const { ctx, effects, overrides } = createContext()
    instance.apply(ctx)

    expect(overrides.map((entry) => entry.source)).toEqual([
      internals.PACKAGE_ID,
      `${internals.PACKAGE_ID}/shapes`,
    ])
    expect(Object.keys(overrides[0]?.tokens ?? {}).length).toBe(
      Object.keys(internals.MAPLE_TOKENS).length,
    )
    expect(Object.keys(overrides[1]?.tokens ?? {}).length).toBe(
      Object.keys(internals.SHAPE_TOKENS).length,
    )

    for (const dispose of effects) dispose()
    expect(overrides).toHaveLength(0)
  })

  it('mirrors a left-looking assistant portrait in the skin sheet', async () => {
    await withFakeDocument(selectorsForEveryModule(), (styles) => {
      instance.apply(createContext().ctx)
      const sheet = () => styles.find((style) => style.attributes['data-maple-skin'] !== undefined)
      const monster = 'sprites/monsters/100002_red_snail.gif'
      const hero = 'heroes/sprites/Adele_3001950.gif'
      internals.seedAsset(monster, PIXEL)
      internals.seedAsset(hero, PIXEL)

      // The reply sits to the right of the portrait, so a monster mirror-flips.
      internals.getStore().set({ assistantAsset: monster })
      expect(sheet()?.textContent).toContain('transform:scaleX(-1)')
      // A hero sprite already looks right.
      internals.getStore().set({ assistantAsset: hero })
      expect(sheet()?.textContent).not.toContain('scaleX(-1)')
      // The saved facing wins over the folder convention.
      internals.changeFacing(hero, 'left')
      expect(sheet()?.textContent).toContain('transform:scaleX(-1)')
      internals.changeFacing(hero, null)
      expect(sheet()?.textContent).not.toContain('scaleX(-1)')
      internals.getStore().set({ assistantAsset: null })
    })
  })

  it('rebuilds the palette and the geometry when the scene changes', () => {
    const { ctx, overrides } = createContext()
    instance.apply(ctx)
    internals.getStore().set({ backdrop: 'off' })
    const layer = (source: string) => overrides.find((entry) => entry.source === source)
    const palette = () => layer(internals.PACKAGE_ID)
    const shapes = () => layer(`${internals.PACKAGE_ID}/shapes`)
    expect(palette()?.tokens['--dsw-alias-bg-base']?.dark).toBe('#171310')
    expect(shapes()?.tokens['--dsw-corner-shape']?.dark).toBe('bevel')

    internals.getStore().set({ theme: 'blackmage' })
    expect(palette()?.tokens['--dsw-alias-bg-base']?.dark).toBe('#0C0D12')
    expect(shapes()?.tokens['--dsw-corner-shape']?.dark).toBe('notch')
    expect(shapes()?.tokens['--dsw-radius-panel']?.light).toBe('12px')
    expect(overrides).toHaveLength(2)
  })

  it('opens the canvas with a frame-wide backdrop and closes it otherwise', () => {
    const { ctx, overrides } = createContext()
    instance.apply(ctx)
    const palette = () => overrides.find((entry) => entry.source === internals.PACKAGE_ID)?.tokens
    expect(palette()?.['--dsw-alias-bg-base']?.light).toBe('transparent')

    internals.getStore().set({ backdrop: 'hero' })
    expect(palette()?.['--dsw-alias-bg-base']?.light).toBe('#FAF3E3')

    internals.getStore().set({ backdrop: 'frame', sceneryAsset: null })
    expect(palette()?.['--dsw-alias-bg-base']?.light).toBe('#FAF3E3')

    internals.getStore().set({ sceneryAsset: SCENE_WALLPAPER, blur: 3 })
    expect(palette()?.['--dsw-alias-bg-base']?.light).toBe('transparent')
    expect(overrides).toHaveLength(2)
  })

  it('retracts and restores the palette when the preference toggles', () => {
    const { ctx, overrides } = createContext()
    instance.apply(ctx)
    const store = internals.getStore()
    expect(overrides).toHaveLength(2)

    store.set({ enabled: false })
    expect(overrides).toHaveLength(0)

    store.set({ enabled: true })
    expect(overrides).toHaveLength(2)

    store.set({ pixel: false })
    expect(overrides.map((entry) => entry.source)).toEqual([internals.PACKAGE_ID])

    store.set({ pixel: true })
    expect(overrides).toHaveLength(2)
  })

  it('persists preference changes to the browser store', () => {
    const values = new Map<string, string>()
    const storage: StorageLike = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => {
        values.set(key, value)
      },
    }
    Object.defineProperty(globalThis, 'localStorage', {
      value: storage,
      configurable: true,
      writable: true,
    })
    try {
      instance.apply(createContext().ctx)
      internals.getStore().set({ artwork: false })
      expect(storedPreference(values.get(internals.STORAGE_KEY))).toEqual({
        ...internals.DEFAULT_STATE,
        artwork: false,
        monsters: [null, null],
      })
    } finally {
      Reflect.deleteProperty(globalThis, 'localStorage')
    }
  })

  it('applies its layers on every activation', () => {
    const first = createContext()
    const second = createContext()
    instance.apply(first.ctx)
    instance.apply(second.ctx)
    expect(first.overrides).toHaveLength(2)
    expect(second.overrides).toHaveLength(2)
  })

  it('wins the sidebar mark with priority -1 and restores it on collapse', () => {
    const { ctx, registrations, disposers } = createContext()
    instance.apply(ctx)
    const brand = registrations.find((entry) => entry.name === 'sidebar.brand.mark')
    expect(brand?.priority).toBe(-1)

    disposers.get('sidebar.brand.mark')?.()
    expect(registrations.some((entry) => entry.name === 'sidebar.brand.mark')).toBe(false)
  })

  it('keeps the hero mark only while the artwork switch is on', () => {
    const { ctx, registrations } = createContext()
    instance.apply(ctx)
    const artwork = () =>
      registrations.filter(
        (entry) =>
          entry.name === 'conversation.hero.brand.mark' || entry.name === 'sidebar.brand.mark',
      )
    expect(artwork()).toHaveLength(2)

    internals.getStore().set({ artwork: false })
    expect(artwork()).toHaveLength(0)

    internals.getStore().set({ artwork: true })
    expect(artwork()).toHaveLength(2)

    internals.getStore().set({ enabled: false })
    expect(artwork()).toHaveLength(0)
  })

  it('registers the settings page, its icon, the companions and the artwork', () => {
    const { ctx, registrations, injections } = createContext()
    instance.apply(ctx)

    expect(injections).toEqual([
      'conversation.hero.frame',
      'conversation.chat.user.before',
      'conversation.input.dock',
      'conversation.composer.dock',
      'conversation.input.overlay',
      'conversation.hero.brand.mark',
      'sidebar.brand.mark',
      'settings.section',
      'settings.section.icon',
    ])
    expect(registrations.map((entry) => entry.name)).toEqual([
      'conversation.hero.frame',
      'conversation.chat.user.before',
      'conversation.input.dock',
      'conversation.composer.dock',
      'conversation.input.overlay',
      'conversation.hero.brand.mark',
      'sidebar.brand.mark',
      'settings.section',
      'settings.section.icon',
    ])
    const page = registrations.find((entry) => entry.name === 'settings.section')
    expect(page?.id).toBe('maple-story-theme')
    expect(typeof page?.component).toBe('function')
    for (const entry of registrations) expect(typeof entry.component).toBe('function')
  })

  it('mounts the companions only while their switches are on', () => {
    const { ctx, registrations } = createContext()
    instance.apply(ctx)
    const names = () => registrations.map((entry) => entry.name)
    const companions = () =>
      names().filter((name) =>
        [
          'conversation.input.dock',
          'conversation.composer.dock',
          'conversation.input.overlay',
        ].includes(name),
      )
    expect(companions()).toHaveLength(3)

    internals.getStore().set({ hud: false })
    expect(companions()).toEqual(['conversation.input.dock', 'conversation.input.overlay'])

    internals.getStore().set({ pets: false })
    expect(companions()).toEqual([])

    internals.getStore().set({ hud: true, pets: true, enabled: false })
    expect(companions()).toEqual([])
    expect(names()).toEqual([
      'conversation.hero.frame',
      'conversation.chat.user.before',
      'settings.section',
      'settings.section.icon',
    ])
  })

  it('mounts the backdrop sheets and leaves nothing behind when switched off', async () => {
    await withFakeDocument(selectorsForEveryModule(), async (styles) => {
      const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
      // A fresh evaluation: earlier activations in this file still listen to
      // their own asset caches and would answer the notifications below.
      const fresh = freshInstance()
      const own = fresh.__internals
      own.seedAsset(SCENE_WALLPAPER, PIXEL)
      const { ctx, effects } = createContext()
      fresh.apply(ctx)
      const sheet = (name: string) => styles.find((style) => style.attributes[name] !== undefined)
      // The wallpaper sheet waits for the paint-sized copy of the picture.
      expect(sheet('data-maple-wallpaper')).toBeUndefined()
      expect(sheet('data-maple-backdrop')?.textContent).toContain('body::before')
      await tick()
      expect(sheet('data-maple-wallpaper')?.textContent).toContain(`url("${PIXEL}")`)

      own.getStore().set({ blur: 2, particles: false })
      expect(sheet('data-maple-backdrop')?.textContent).toContain('--m-blur: 2px')

      own.getStore().set({ backdrop: 'off' })
      expect(sheet('data-maple-wallpaper')).toBeUndefined()
      expect(sheet('data-maple-backdrop')).toBeUndefined()

      own.getStore().set({ backdrop: 'frame' })
      expect(sheet('data-maple-backdrop')).toBeDefined()
      await tick()
      expect(sheet('data-maple-wallpaper')).toBeDefined()

      // A backdrop that was never loaded still gets its sheet once it is
      // ready, even though the previous one was ready too.
      const other = 'maps/other.png'
      own.getStore().set({ sceneryAsset: other })
      await tick()
      expect(sheet('data-maple-wallpaper')).toBeUndefined()
      own.seedAsset(other, 'data:image/gif;base64,other')
      await tick()
      expect(sheet('data-maple-wallpaper')?.textContent).toContain('data:image/gif;base64,other')

      own.getStore().set({ enabled: false })
      expect(styles.some((style) => style.attributes['data-maple-skin'] !== undefined)).toBe(false)
      expect(styles.some((style) => style.attributes['data-maple-wallpaper'] !== undefined)).toBe(
        false,
      )
      expect(styles.some((style) => style.attributes['data-maple-backdrop'] !== undefined)).toBe(
        false,
      )

      own.getStore().set({ enabled: true })
      for (const dispose of effects) dispose()
      expect(styles).toHaveLength(0)
    })
  })

  it('re-derives the palette when a custom backdrop is analyzed', () => {
    const { ctx, overrides } = createContext()
    instance.apply(ctx)
    const custom = 'wallpapers/desktop/custom.jpg'
    internals.seedAsset(custom, PIXEL)
    internals.getStore().set({ sceneryAsset: custom, wallpaperLinked: false })
    const palette = () => overrides.find((entry) => entry.source === internals.PACKAGE_ID)?.tokens
    const before = palette()?.['--dsw-alias-brand-primary']?.light

    internals.setBackdropStats(STATS)
    const after = palette()?.['--dsw-alias-brand-primary']?.light
    expect(after).not.toBe(before)
    expect(after).toBe(internals.deriveRoles(internals.SCENE_FALLBACK.light, STATS, 'light').brand)

    internals.setBackdropStats(null)
    expect(palette()?.['--dsw-alias-brand-primary']?.light).toBe(before)
  })

  it('summarizes a preset backdrop for the glass floor without moving the palette', () => {
    const { ctx, overrides } = createContext()
    instance.apply(ctx)
    const palette = () => overrides.find((entry) => entry.source === internals.PACKAGE_ID)?.tokens
    const before = palette()?.['--dsw-alias-brand-primary']?.light

    internals.setBackdropStats(STATS)
    expect(palette()?.['--dsw-alias-brand-primary']?.light).toBe(before)

    internals.getStore().set({ paletteFollow: false, sceneryAsset: 'wallpapers/desktop/x.jpg' })
    expect(palette()?.['--dsw-alias-brand-primary']?.light).toBe(before)

    internals.setBackdropStats(null)
  })
})
