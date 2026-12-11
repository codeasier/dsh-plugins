/**
 * Maple Story Theme — browser half.
 *
 * A skin, not a second theme registry entry: `ctx.theme.overrideTokens` stacks a
 * Maple Story palette over whichever built-in theme (light, dark, or system) the
 * user picked in Settings → General → Appearance, so the Appearance control and
 * the `prefers-color-scheme` listener keep working unchanged. A second layer
 * moves component geometry with the scene, and a third — the component skin —
 * restyles the interface parts themselves. A backdrop sheet paints the chosen
 * picture behind glass panels. The plugin also renders its own settings page,
 * the character marks, and the status bars and companions on the composer.
 *
 * Loader contract: this file only registers the lazy factory; every resource is
 * created inside `apply` and released through `ctx.effect`.
 */
window.__ModuleLoader__.load({
  id: '@codeasier/dsh-plugin-maple-story-theme',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    // The status bars hang their context panel off the document body, so the
    // server half of `react-dom` is not enough. A loader without it (tests, an
    // older shell) still gets the bars themselves.
    let ReactDOM = null
    try {
      ReactDOM = require('react-dom')
    } catch {
      ReactDOM = null
    }

    const PACKAGE_ID = '@codeasier/dsh-plugin-maple-story-theme'
    const ROW_ID = 'maple-story-theme'
    const NS = 'mapleTheme'
    const STORAGE_KEY = 'dsh.maple-story-theme.v1'
    const MANIFEST_ROUTE = '/api/maple-story-theme/manifest'
    const ASSET_ROUTE = '/api/maple-story-theme/asset'
    const inject = ['slots', 'locale', 'theme']

    /* ------------------------------------------------------------------ *
     * Palette
     *
     * Eleven scene packages: six wallpapers and five town panoramas. A scene
     * is a picture from the local collection plus the colors that artwork
     * suggests, split into ~25 design roles per mode. `composeTokens` expands those roles into the 136 alias tokens the
     * client reads, so surfaces, controls, code blocks, menus and status
     * colors all stay in balance instead of drifting apart. `geometry` is the
     * component layer: radii, corner treatment, scrollbar gauge and shadow
     * depth move with the scene too.
     * ------------------------------------------------------------------ */

    /** Split a `#rgb`/`#rrggbb` literal into an `r, g, b` channel string. */
    function hexChannels(hex) {
      const value = String(hex).replace('#', '')
      const full =
        value.length === 3
          ? value
              .split('')
              .map((part) => part + part)
              .join('')
          : value
      const int = Number.parseInt(full, 16)
      return `${(int >> 16) & 255}, ${(int >> 8) & 255}, ${int & 255}`
    }

    /** Translucent variant of a scene role. */
    const rgba = (hex, alpha) => `rgba(${hexChannels(hex)}, ${alpha})`

    /** Weighted blend expressed as a CSS color-mix (works in both modes). */
    const mix = (from, percent, to) => `color-mix(in srgb, ${from} ${percent}%, ${to})`

    /** A geometry value that is identical in both modes. */
    const pair = (value) => ({ light: value, dark: value })

    /* ------------------------------------------------------------------ *
     * Color math
     *
     * Hex in, hex out. These helpers back the map-to-palette mapping: a
     * wallpaper's dominant colors become interface roles that still clear
     * the contrast ratios the preset palettes were hand-tuned to.
     * ------------------------------------------------------------------ */

    /** `#rgb`/`#rrggbb` to `[r, g, b]`. */
    function hexToRgb(hex) {
      const value = String(hex).replace('#', '')
      const full =
        value.length === 3
          ? value
              .split('')
              .map((part) => part + part)
              .join('')
          : value
      const int = Number.parseInt(full, 16)
      return [(int >> 16) & 255, (int >> 8) & 255, int & 255]
    }

    /** `[r, g, b]` to a `#rrggbb` literal. */
    function rgbToHex(rgb) {
      return `#${rgb
        .map((channel) =>
          Math.max(0, Math.min(255, Math.round(channel)))
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')}`
    }

    /** `[r, g, b]` (0-255) to `[hue, saturation, lightness]` (degrees, 0-1, 0-1). */
    function rgbToHsl([r, g, b]) {
      const red = r / 255
      const green = g / 255
      const blue = b / 255
      const max = Math.max(red, green, blue)
      const min = Math.min(red, green, blue)
      const delta = max - min
      const lightness = (max + min) / 2
      if (delta === 0) return [0, 0, lightness]
      const saturation = delta / (1 - Math.abs(2 * lightness - 1))
      let hue
      if (max === red) hue = (green - blue) / delta
      else if (max === green) hue = (blue - red) / delta + 2
      else hue = (red - green) / delta + 4
      return [(hue * 60 + 360) % 360, saturation, lightness]
    }

    /** `[hue, saturation, lightness]` to `[r, g, b]`. */
    function hslToRgb([hue, saturation, lightness]) {
      const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation
      const sector = (((hue % 360) + 360) % 360) / 60
      const second = chroma * (1 - Math.abs((sector % 2) - 1))
      const rgb =
        sector < 1
          ? [chroma, second, 0]
          : sector < 2
            ? [second, chroma, 0]
            : sector < 3
              ? [0, chroma, second]
              : sector < 4
                ? [0, second, chroma]
                : sector < 5
                  ? [second, 0, chroma]
                  : [chroma, 0, second]
      const offset = lightness - chroma / 2
      return rgb.map((channel) => (channel + offset) * 255)
    }

    /** WCAG relative luminance of an `[r, g, b]` triple. */
    function luminanceOf(rgb) {
      const channel = (raw) => {
        const s = raw / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2])
    }

    /** WCAG contrast ratio between two hex literals. */
    function contrastRatio(a, b) {
      const first = relativeLuminance(a)
      const second = relativeLuminance(b)
      return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05)
    }

    /** The same hue and saturation at a new lightness. */
    function withLightness(hex, lightness) {
      const [hue, saturation] = rgbToHsl(hexToRgb(hex))
      return rgbToHex(hslToRgb([hue, saturation, Math.max(0, Math.min(1, lightness))]))
    }

    /** The lightness a hex literal currently has. */
    function lightnessOf(hex) {
      return rgbToHsl(hexToRgb(hex))[2]
    }

    /** Move a color toward black (`direction` < 0) or white until it clears a
     * contrast ratio against a fixed backdrop. */
    function ensureContrast(color, backdrop, ratio, direction) {
      if (contrastRatio(color, backdrop) >= ratio) return color
      let candidate = color
      for (let step = 0; step < 30; step += 1) {
        const [hue, saturation, lightness] = rgbToHsl(hexToRgb(candidate))
        const next = lightness + (direction > 0 ? 0.03 : -0.03)
        if (next <= 0 || next >= 1) break
        candidate = rgbToHex(hslToRgb([hue, saturation, next]))
        if (contrastRatio(candidate, backdrop) >= ratio) return candidate
      }
      return candidate
    }

    /** Bring a sampled color into a usable lightness window, keeping enough
     * chroma that a washed-out wallpaper still yields a readable accent. */
    function fitLightness(hex, low, high) {
      const [hue, saturation, lightness] = rgbToHsl(hexToRgb(hex))
      return rgbToHex(
        hslToRgb([hue, Math.max(saturation, 0.42), Math.max(low, Math.min(high, lightness))]),
      )
    }

    /**
     * Scene packages, in display order. `light`/`dark` are design roles, not
     * tokens: `bg`, `surface`, `sunken` and `deep` are the four surface steps;
     * `line` is the border ink; `brand`/`accent` are the two accents;
     * `success`/`warn`/`error`/`done` are status inks. Everything else in the
     * palette is derived in `composeTokens`.
     */
    const SCENES = Object.freeze([
      Object.freeze({
        id: 'henesys',
        wallpaper: 'wallpapers/desktop/maplestory-2-8vw1n06suvorhiyx.jpg',
        geometry: Object.freeze({
          radii: [3, 6, 9, 13, 17, 18],
          corner: 'bevel',
          scrollbar: 10,
          thumb: 2,
          track: 2,
          shadow: 1.0,
          glass: [0.72, 0.66],
        }),
        frame: Object.freeze({
          hero: 0.14,
          wide: 0.09,
          position: 'center 62%',
          wash: [0, 26, 74, 100],
        }),
        light: Object.freeze({
          bg: '#FAF3E3',
          surface: '#FFFDF6',
          sunken: '#F3E7CD',
          deep: '#EADCC0',
          ink: '#3B2A18',
          inkSoft: '#6F5232',
          inkMuted: '#836641',
          line: '#A49988',
          brand: '#A9501B',
          brandHover: '#8E4317',
          brandText: '#A9501B',
          brandSoft: '#EFDCC7',
          onBrand: '#FFFFFF',
          accent: '#2E7957',
          success: '#337941',
          warn: '#91630D',
          error: '#B4402C',
          done: '#7A4FA8',
          ring: '#2F7D5A',
          sidebar: '#F3E7CC',
          sidebarActive: '#EAD8B5',
          bubble: '#F7E4BE',
          bubbleHi: '#EFD2A0',
          input: '#FFFCF4',
          code: '#FBF5E9',
          shadow: '#6B4620',
        }),
        dark: Object.freeze({
          bg: '#171310',
          surface: '#211B16',
          sunken: '#2A231C',
          deep: '#332A21',
          ink: '#F4E6D0',
          inkSoft: '#CBB28C',
          inkMuted: '#A38A66',
          line: '#585553',
          brand: '#F2A24A',
          brandHover: '#F4B36B',
          brandText: '#F2AE62',
          brandSoft: '#43301C',
          onBrand: '#111111',
          accent: '#7FD3A0',
          success: '#5CC97E',
          warn: '#F0B23C',
          error: '#FF7A66',
          done: '#B79BEA',
          ring: '#7FD3A0',
          sidebar: '#1D1813',
          sidebarActive: '#332A21',
          bubble: '#2E251C',
          bubbleHi: '#3A2E22',
          input: '#241E18',
          code: '#1F1A15',
          shadow: '#000000',
        }),
      }),
      Object.freeze({
        id: 'ellinia',
        wallpaper: 'wallpapers/desktop/maplestory-creatures-c665aef68v5q018b.jpg',
        geometry: Object.freeze({
          radii: [5, 9, 13, 18, 22, 24],
          corner: 'scoop',
          scrollbar: 10,
          thumb: 2,
          track: 2,
          shadow: 1.05,
          glass: [0.74, 0.68],
        }),
        frame: Object.freeze({
          hero: 0.15,
          wide: 0.1,
          position: 'center 42%',
          wash: [0, 24, 72, 100],
        }),
        light: Object.freeze({
          bg: '#F7F1F8',
          surface: '#FEFBFF',
          sunken: '#EFE6F2',
          deep: '#E5D9EC',
          ink: '#2E2438',
          inkSoft: '#5F4E6E',
          inkMuted: '#756383',
          line: '#9D95A2',
          brand: '#6B4FA8',
          brandHover: '#5A428D',
          brandText: '#6B4FA8',
          brandSoft: '#E3DAED',
          onBrand: '#FFFFFF',
          accent: '#9C5C1C',
          success: '#35765A',
          warn: '#896310',
          error: '#B4405A',
          done: '#8254BC',
          ring: '#8A5FC0',
          sidebar: '#F2EAF5',
          sidebarActive: '#E7DAEE',
          bubble: '#F2E5F6',
          bubbleHi: '#E8D3F0',
          input: '#FEFBFF',
          code: '#FBF6FF',
          shadow: '#3A2A55',
        }),
        dark: Object.freeze({
          bg: '#171224',
          surface: '#211A30',
          sunken: '#2A2139',
          deep: '#342A46',
          ink: '#EDE7F7',
          inkSoft: '#B9AECB',
          inkMuted: '#958AA8',
          line: '#585461',
          brand: '#B79BEA',
          brandHover: '#C4ADEE',
          brandText: '#C4ACF2',
          brandSoft: '#372D4C',
          onBrand: '#111111',
          accent: '#E8A15C',
          success: '#63C99B',
          warn: '#E9B84C',
          error: '#FF8A9E',
          done: '#CDB7F5',
          ring: '#B79BEA',
          sidebar: '#1B1528',
          sidebarActive: '#2A2139',
          bubble: '#2D2440',
          bubbleHi: '#3A2F4F',
          input: '#211A30',
          code: '#14101C',
          shadow: '#050310',
        }),
      }),
      Object.freeze({
        id: 'blackmage',
        wallpaper: 'wallpapers/desktop/ecb0b7b846.jpg',
        geometry: Object.freeze({
          radii: [2, 4, 6, 9, 12, 12],
          corner: 'notch',
          scrollbar: 8,
          thumb: 2,
          track: 1,
          shadow: 1.25,
          glass: [0.84, 0.8],
        }),
        frame: Object.freeze({
          hero: 0.17,
          wide: 0.11,
          position: 'center 34%',
          wash: [0, 22, 70, 100],
        }),
        light: Object.freeze({
          bg: '#F5F1E7',
          surface: '#FFFDF7',
          sunken: '#EBE3D2',
          deep: '#DFD4BD',
          ink: '#1C1913',
          inkSoft: '#564B38',
          inkMuted: '#77694F',
          line: '#939088',
          brand: '#7A5A10',
          brandHover: '#664C0D',
          brandText: '#6E5110',
          brandSoft: '#E4DCC9',
          onBrand: '#FFFFFF',
          accent: '#8A3030',
          success: '#3C7748',
          warn: '#8C630F',
          error: '#A33124',
          done: '#5B4C9A',
          ring: '#7A5A10',
          sidebar: '#EDE7D8',
          sidebarActive: '#E1D7C0',
          bubble: '#F0E8D5',
          bubbleHi: '#E6D9BF',
          input: '#FFFDF7',
          code: '#F8F3E6',
          shadow: '#40300E',
        }),
        dark: Object.freeze({
          bg: '#0C0D12',
          surface: '#14161D',
          sunken: '#1B1E27',
          deep: '#232732',
          ink: '#F3EBD8',
          inkSoft: '#C9BC9C',
          inkMuted: '#9C906F',
          line: '#505154',
          brand: '#FFC24A',
          brandHover: '#FFCD6B',
          brandText: '#FFC24A',
          brandSoft: '#3D311D',
          onBrand: '#111111',
          accent: '#8FB8E0',
          success: '#6BCB8A',
          warn: '#F0B23C',
          error: '#FF7A66',
          done: '#B79BEA',
          ring: '#FFC24A',
          sidebar: '#101218',
          sidebarActive: '#232732',
          bubble: '#1B1E27',
          bubbleHi: '#262A36',
          input: '#14161D',
          code: '#0A0B0F',
          shadow: '#000000',
        }),
      }),
      Object.freeze({
        id: 'kerning',
        wallpaper: 'wallpapers/desktop/guy-on-box-maplestory-0tdu3l7rgp58os4c.jpg',
        geometry: Object.freeze({
          radii: [4, 8, 12, 16, 20, 22],
          corner: 'round',
          scrollbar: 9,
          thumb: 2,
          track: 2,
          shadow: 1.1,
          glass: [0.76, 0.7],
        }),
        frame: Object.freeze({
          hero: 0.15,
          wide: 0.1,
          position: 'center 46%',
          wash: [0, 26, 74, 100],
        }),
        light: Object.freeze({
          bg: '#F4F1F2',
          surface: '#FDFBFC',
          sunken: '#EAE4E8',
          deep: '#DED6DC',
          ink: '#221A20',
          inkSoft: '#5A4A55',
          inkMuted: '#75656F',
          line: '#969094',
          brand: '#A82B66',
          brandHover: '#8D2456',
          brandText: '#A82B66',
          brandSoft: '#E9D5DE',
          onBrand: '#FFFFFF',
          accent: '#0D737D',
          success: '#297755',
          warn: '#8B620E',
          error: '#B23A3A',
          done: '#7A4FA8',
          ring: '#A82B66',
          sidebar: '#EFE9ED',
          sidebarActive: '#E3DAE1',
          bubble: '#F7E6EE',
          bubbleHi: '#EFD3E0',
          input: '#FDFBFC',
          code: '#FAF6F9',
          shadow: '#3A1B2A',
        }),
        dark: Object.freeze({
          bg: '#131116',
          surface: '#1C1921',
          sunken: '#241F2A',
          deep: '#2D2735',
          ink: '#F2ECF3',
          inkSoft: '#C0B4C4',
          inkMuted: '#948899',
          line: '#555457',
          brand: '#FF6FA8',
          brandHover: '#FF89B8',
          brandText: '#FF85B5',
          brandSoft: '#422433',
          onBrand: '#111111',
          accent: '#3FD8DC',
          success: '#5FD39B',
          warn: '#F0B23C',
          error: '#FF7A7A',
          done: '#B79BEA',
          ring: '#3FD8DC',
          sidebar: '#17141C',
          sidebarActive: '#2A2333',
          bubble: '#261D30',
          bubbleHi: '#332640',
          input: '#1C1921',
          code: '#100E13',
          shadow: '#000000',
        }),
      }),
      Object.freeze({
        id: 'elnath',
        wallpaper: 'wallpapers/desktop/ice-slide-maplestory-n4u979qjsqd8ek34.jpg',
        geometry: Object.freeze({
          radii: [3, 7, 11, 15, 19, 20],
          corner: 'round',
          scrollbar: 8,
          thumb: 2,
          track: 2,
          shadow: 0.85,
          glass: [0.7, 0.64],
        }),
        frame: Object.freeze({
          hero: 0.14,
          wide: 0.09,
          position: 'center 30%',
          wash: [0, 24, 72, 100],
        }),
        light: Object.freeze({
          bg: '#F0F7FB',
          surface: '#FFFFFF',
          sunken: '#E3EFF6',
          deep: '#D5E7F1',
          ink: '#10242E',
          inkSoft: '#3F5C6A',
          inkMuted: '#52707E',
          line: '#8B989F',
          brand: '#0B6E9E',
          brandHover: '#095C85',
          brandText: '#0B6E9E',
          brandSoft: '#D0E4EE',
          onBrand: '#FFFFFF',
          accent: '#0E788C',
          success: '#2A7358',
          warn: '#7E5808',
          error: '#9E3030',
          done: '#6A5ACD',
          ring: '#0B6E9E',
          sidebar: '#E9F3F8',
          sidebarActive: '#DBEBF3',
          bubble: '#E6F2F8',
          bubbleHi: '#D8EAF3',
          input: '#FFFFFF',
          code: '#F7FBFD',
          shadow: '#1B3A48',
        }),
        dark: Object.freeze({
          bg: '#0B1620',
          surface: '#122230',
          sunken: '#182B3B',
          deep: '#1F3548',
          ink: '#E6F4FA',
          inkSoft: '#AFCBD9',
          inkMuted: '#86A4B3',
          line: '#4F575E',
          brand: '#6FD3FF',
          brandHover: '#89DBFF',
          brandText: '#7FDBFF',
          brandSoft: '#1F3C4D',
          onBrand: '#111111',
          accent: '#7FE0E8',
          success: '#5FD3A8',
          warn: '#F0C05A',
          error: '#FF8A8A',
          done: '#A9A0F5',
          ring: '#6FD3FF',
          sidebar: '#0E1B26',
          sidebarActive: '#1F3548',
          bubble: '#14293A',
          bubbleHi: '#1C3648',
          input: '#122230',
          code: '#08121A',
          shadow: '#000B12',
        }),
      }),
      Object.freeze({
        id: 'sakura',
        wallpaper: 'wallpapers/desktop/mountains-maplestory-48jq6it4dmg9cwb0.jpg',
        geometry: Object.freeze({
          radii: [7, 11, 15, 20, 24, 26],
          corner: 'round',
          scrollbar: 12,
          thumb: 3,
          track: 3,
          shadow: 0.8,
          glass: [0.74, 0.68],
        }),
        frame: Object.freeze({
          hero: 0.13,
          wide: 0.08,
          position: 'center 46%',
          wash: [0, 26, 74, 100],
        }),
        light: Object.freeze({
          bg: '#FDF2F1',
          surface: '#FFFFFF',
          sunken: '#F8E6E6',
          deep: '#F0D8DA',
          ink: '#3A2027',
          inkSoft: '#6E4C57',
          inkMuted: '#85626D',
          line: '#A59496',
          brand: '#B5486A',
          brandHover: '#983C59',
          brandText: '#B14768',
          brandSoft: '#F3DADE',
          onBrand: '#FFFFFF',
          accent: '#356FAF',
          success: '#2A7354',
          warn: '#7E5808',
          error: '#9E3030',
          done: '#775CAE',
          ring: '#4A86C8',
          sidebar: '#FBEDEC',
          sidebarActive: '#F6DEDD',
          bubble: '#FBE7E7',
          bubbleHi: '#F6D5D7',
          input: '#FFFFFF',
          code: '#FEF7F7',
          shadow: '#5A2632',
        }),
        dark: Object.freeze({
          bg: '#1C1316',
          surface: '#261A1F',
          sunken: '#302129',
          deep: '#3A2A33',
          ink: '#F8E9EC',
          inkSoft: '#D0B3BC',
          inkMuted: '#A78A94',
          line: '#5C5557',
          brand: '#FF9EBB',
          brandHover: '#FFAFC7',
          brandText: '#FFB0C8',
          brandSoft: '#492F37',
          onBrand: '#111111',
          accent: '#8FBCF0',
          success: '#5FD39B',
          warn: '#F0C05A',
          error: '#FF8A8A',
          done: '#C0A8F0',
          ring: '#8FBCF0',
          sidebar: '#20161A',
          sidebarActive: '#362732',
          bubble: '#2A1D24',
          bubbleHi: '#38262F',
          input: '#261A1F',
          code: '#161013',
          shadow: '#000000',
        }),
      }),
    ])

    /**
     * Classic town presets: a rendered town panorama from the collection
     * paired with a hand-tuned palette, so the five best-known maps read
     * as themselves instead of as "whatever the image averaged to".
     */
    const TOWN_SCENES = Object.freeze([
      Object.freeze({
        id: 'town-henesys',
        town: true,
        wallpaper: 'maps/100000000_Henesys.png',
        geometry: Object.freeze({
          radii: [4, 8, 12, 16, 20, 22],
          corner: 'round',
          scrollbar: 10,
          thumb: 2,
          track: 2,
          shadow: 1.0,
          glass: [0.74, 0.68],
        }),
        frame: Object.freeze({
          hero: 0.5,
          wide: 0.4,
          position: 'center 62%',
          wash: [0, 26, 72, 100],
        }),
        light: Object.freeze({
          bg: '#F4F6E6',
          surface: '#FCFDF4',
          sunken: '#E9EED3',
          deep: '#DCE4C0',
          ink: '#26301A',
          inkSoft: '#4F5D3A',
          inkMuted: '#6A7850',
          line: '#959C84',
          brand: '#3F7D2E',
          brandHover: '#346A26',
          brandText: '#3A742B',
          brandSoft: '#DDEBCF',
          onBrand: '#FFFFFF',
          accent: '#B8741A',
          success: '#2F7A46',
          warn: '#8A6410',
          error: '#B0402C',
          done: '#6B5BA8',
          ring: '#3F7D2E',
          sidebar: '#ECF0DA',
          sidebarActive: '#DEE7C4',
          bubble: '#E6F0CF',
          bubbleHi: '#D8E8BA',
          input: '#FCFDF4',
          code: '#F6F9EA',
          shadow: '#2F4A1E',
        }),
        dark: Object.freeze({
          bg: '#10140C',
          surface: '#171D11',
          sunken: '#1E2617',
          deep: '#26301D',
          ink: '#EAF2DC',
          inkSoft: '#BCCBA4',
          inkMuted: '#93A37B',
          line: '#52574B',
          brand: '#8FD46A',
          brandHover: '#A3DE82',
          brandText: '#9ADA76',
          brandSoft: '#26381D',
          onBrand: '#111111',
          accent: '#F0B25A',
          success: '#63C98A',
          warn: '#F0C05A',
          error: '#FF8A70',
          done: '#B7A6EA',
          ring: '#8FD46A',
          sidebar: '#131810',
          sidebarActive: '#26301D',
          bubble: '#1F2918',
          bubbleHi: '#2A3621',
          input: '#171D11',
          code: '#0C1009',
          shadow: '#000000',
        }),
      }),
      Object.freeze({
        id: 'town-ellinia',
        town: true,
        wallpaper: 'maps/101000000_Ellinia.png',
        geometry: Object.freeze({
          radii: [5, 9, 13, 18, 22, 24],
          corner: 'scoop',
          scrollbar: 10,
          thumb: 2,
          track: 2,
          shadow: 1.05,
          glass: [0.74, 0.68],
        }),
        frame: Object.freeze({
          hero: 0.5,
          wide: 0.4,
          position: 'center 48%',
          wash: [0, 24, 72, 100],
        }),
        light: Object.freeze({
          bg: '#F3F0F8',
          surface: '#FBFAFE',
          sunken: '#E7E1F0',
          deep: '#DAD1E8',
          ink: '#241B33',
          inkSoft: '#52446A',
          inkMuted: '#6C5D84',
          line: '#958DA3',
          brand: '#5B3FA0',
          brandHover: '#4C3588',
          brandText: '#553A96',
          brandSoft: '#DDD3EE',
          onBrand: '#FFFFFF',
          accent: '#2E8C7A',
          success: '#2F7A5E',
          warn: '#8A6410',
          error: '#A83A5E',
          done: '#8254BC',
          ring: '#5B3FA0',
          sidebar: '#ECE7F4',
          sidebarActive: '#DFD6EC',
          bubble: '#E8DFF4',
          bubbleHi: '#DACDEE',
          input: '#FBFAFE',
          code: '#F6F3FB',
          shadow: '#2E1F55',
        }),
        dark: Object.freeze({
          bg: '#0E0B18',
          surface: '#151124',
          sunken: '#1C1730',
          deep: '#241E3C',
          ink: '#EAE5F7',
          inkSoft: '#B8AECB',
          inkMuted: '#9388A8',
          line: '#55515F',
          brand: '#A98BEA',
          brandHover: '#B99EF0',
          brandText: '#B29AEF',
          brandSoft: '#2E2648',
          onBrand: '#111111',
          accent: '#5FD3B4',
          success: '#63C99B',
          warn: '#E9B84C',
          error: '#FF8A9E',
          done: '#CDB7F5',
          ring: '#A98BEA',
          sidebar: '#120E1D',
          sidebarActive: '#241E3C',
          bubble: '#211B38',
          bubbleHi: '#2C2547',
          input: '#151124',
          code: '#0A0812',
          shadow: '#000000',
        }),
      }),
      Object.freeze({
        id: 'town-orbis',
        town: true,
        wallpaper: 'maps/200000000_Orbis.png',
        geometry: Object.freeze({
          radii: [3, 6, 10, 14, 18, 18],
          corner: 'bevel',
          scrollbar: 9,
          thumb: 2,
          track: 2,
          shadow: 0.95,
          glass: [0.76, 0.7],
        }),
        frame: Object.freeze({
          hero: 0.5,
          wide: 0.4,
          position: 'center 55%',
          wash: [0, 26, 72, 100],
        }),
        light: Object.freeze({
          bg: '#FBFAF5',
          surface: '#FFFFFF',
          sunken: '#F3EFE2',
          deep: '#E8E2CF',
          ink: '#2B2618',
          inkSoft: '#645A3E',
          inkMuted: '#80754F',
          line: '#A39C88',
          brand: '#8F6A0B',
          brandHover: '#7A5A0A',
          brandText: '#8F6A0B',
          brandSoft: '#EFE3BF',
          onBrand: '#FFFFFF',
          accent: '#4A90C8',
          success: '#3C7D55',
          warn: '#8C630F',
          error: '#B0402C',
          done: '#7A5FB0',
          ring: '#B8860B',
          sidebar: '#F6F3E8',
          sidebarActive: '#ECE6D3',
          bubble: '#F7F0D8',
          bubbleHi: '#F0E4BE',
          input: '#FFFFFF',
          code: '#FBF9F2',
          shadow: '#6B5A20',
        }),
        dark: Object.freeze({
          bg: '#12110D',
          surface: '#1B1A14',
          sunken: '#24221A',
          deep: '#2E2B21',
          ink: '#F7F1DF',
          inkSoft: '#CFC4A2',
          inkMuted: '#A3997A',
          line: '#585650',
          brand: '#FFD257',
          brandHover: '#FFDC7A',
          brandText: '#FFD76A',
          brandSoft: '#3D3418',
          onBrand: '#111111',
          accent: '#7FB8E8',
          success: '#6BCB8A',
          warn: '#F0B23C',
          error: '#FF7A66',
          done: '#B79BEA',
          ring: '#FFD257',
          sidebar: '#16150F',
          sidebarActive: '#2E2B21',
          bubble: '#26231A',
          bubbleHi: '#322E23',
          input: '#1B1A14',
          code: '#0D0C09',
          shadow: '#000000',
        }),
      }),
      Object.freeze({
        id: 'town-ludibrium',
        town: true,
        wallpaper: 'maps/220000000_Ludibrium.png',
        geometry: Object.freeze({
          radii: [4, 8, 12, 16, 20, 22],
          corner: 'round',
          scrollbar: 11,
          thumb: 3,
          track: 2,
          shadow: 0.9,
          glass: [0.74, 0.68],
        }),
        frame: Object.freeze({
          hero: 0.5,
          wide: 0.4,
          position: 'center 58%',
          wash: [0, 26, 72, 100],
        }),
        light: Object.freeze({
          bg: '#F0F6FC',
          surface: '#FFFFFF',
          sunken: '#E1EDF8',
          deep: '#D2E3F3',
          ink: '#12263A',
          inkSoft: '#3E5870',
          inkMuted: '#566F86',
          line: '#8C9AA6',
          brand: '#1E6FD0',
          brandHover: '#195DB0',
          brandText: '#1B68C4',
          brandSoft: '#D3E4F8',
          onBrand: '#FFFFFF',
          accent: '#E0562B',
          success: '#2A7A55',
          warn: '#8A6410',
          error: '#C23A3A',
          done: '#7A5FB0',
          ring: '#1E6FD0',
          sidebar: '#E8F1FA',
          sidebarActive: '#D9E8F6',
          bubble: '#DCEBFA',
          bubbleHi: '#CBE0F7',
          input: '#FFFFFF',
          code: '#F6FAFE',
          shadow: '#1B3A5A',
        }),
        dark: Object.freeze({
          bg: '#0B1420',
          surface: '#111E2E',
          sunken: '#17273A',
          deep: '#1E3249',
          ink: '#E6F1FB',
          inkSoft: '#AEC6DA',
          inkMuted: '#86A0B6',
          line: '#4F5861',
          brand: '#5FB0FF',
          brandHover: '#7CC0FF',
          brandText: '#6DB6FF',
          brandSoft: '#1D3550',
          onBrand: '#111111',
          accent: '#FF8A5C',
          success: '#5FD39B',
          warn: '#F0C05A',
          error: '#FF8A8A',
          done: '#A9A0F5',
          ring: '#5FB0FF',
          sidebar: '#0D1824',
          sidebarActive: '#1E3249',
          bubble: '#16273B',
          bubbleHi: '#1D334B',
          input: '#111E2E',
          code: '#08101A',
          shadow: '#000000',
        }),
      }),
      Object.freeze({
        id: 'town-time',
        town: true,
        wallpaper: 'maps/270000000_Temple_of_Time.png',
        geometry: Object.freeze({
          radii: [2, 4, 7, 10, 13, 13],
          corner: 'notch',
          scrollbar: 8,
          thumb: 2,
          track: 1,
          shadow: 1.2,
          glass: [0.8, 0.76],
        }),
        frame: Object.freeze({
          hero: 0.5,
          wide: 0.4,
          position: 'center 50%',
          wash: [0, 24, 70, 100],
        }),
        light: Object.freeze({
          bg: '#EEF1F6',
          surface: '#F9FAFC',
          sunken: '#DFE5EE',
          deep: '#CFD8E5',
          ink: '#141C2B',
          inkSoft: '#445068',
          inkMuted: '#5C6A82',
          line: '#8A94A3',
          brand: '#2B3F7A',
          brandHover: '#223466',
          brandText: '#283A70',
          brandSoft: '#D5DDEC',
          onBrand: '#FFFFFF',
          accent: '#A8822C',
          success: '#2F6F58',
          warn: '#8A6410',
          error: '#A83A3A',
          done: '#6A5ACD',
          ring: '#2B3F7A',
          sidebar: '#E6EAF2',
          sidebarActive: '#D6DEEB',
          bubble: '#DDE4F0',
          bubbleHi: '#CED8E8',
          input: '#F9FAFC',
          code: '#F4F6FA',
          shadow: '#1A2748',
        }),
        dark: Object.freeze({
          bg: '#080C16',
          surface: '#0F1524',
          sunken: '#151D30',
          deep: '#1C263D',
          ink: '#E4EAF6',
          inkSoft: '#AAB7CE',
          inkMuted: '#8290A8',
          line: '#4C5462',
          brand: '#8AA4F0',
          brandHover: '#A2B8F5',
          brandText: '#94ACF2',
          brandSoft: '#1F2A48',
          onBrand: '#111111',
          accent: '#E8C36A',
          success: '#63C99B',
          warn: '#F0C05A',
          error: '#FF8A8A',
          done: '#A9A0F5',
          ring: '#8AA4F0',
          sidebar: '#0B101C',
          sidebarActive: '#1C263D',
          bubble: '#162038',
          bubbleHi: '#1E2B47',
          input: '#0F1524',
          code: '#060910',
          shadow: '#000000',
        }),
      }),
    ])

    /** Every scene package, in display order: wallpaper scenes, then towns. */
    const ALL_SCENES = Object.freeze([...SCENES, ...TOWN_SCENES])

    const SCENE_BY_ID = Object.freeze(
      Object.fromEntries(ALL_SCENES.map((scene) => [scene.id, scene])),
    )

    /** Unknown ids fall back to the first scene instead of an unthemed page. */
    const SCENE_FALLBACK = SCENE_BY_ID.henesys

    /** Scene ids in display order. */
    const THEME_IDS = Object.freeze(ALL_SCENES.map((scene) => scene.id))

    /**
     * Expand one scene's design roles into the full alias palette. Every token
     * is generated, so no scene inherits a stray color from another preset.
     * With `frame`, the page canvas turns transparent and the sidebar takes
     * its fill from the backdrop sheet's glass variable, so the wallpaper
     * shows through every column.
     */
    function composeTokens(scene, mode, frame = false) {
      const role = scene[mode]
      const light = mode === 'light'
      const depth = scene.geometry.shadow
      const hud = light ? role.surface : role.ink
      const hovercard = light ? mix(role.ink, 74, '#000000') : mix(role.deep, 52, '#000000')
      const shadow = (alpha) =>
        rgba(light ? role.shadow : '#000000', Number((alpha * depth).toFixed(3)))
      const onSurface = (color, percent) =>
        light ? mix(color, percent, role.surface) : mix(color, percent, '#FFFFFF')

      return {
        '--dsw-alias-bg-base': frame ? 'transparent' : role.bg,
        '--dsw-alias-bg-layer-1': role.surface,
        '--dsw-alias-bg-layer-2': role.sunken,
        '--dsw-alias-bg-layer-3': role.deep,
        '--dsw-alias-bg-overlay': role.surface,
        '--dsw-alias-bg-skeleton': rgba(role.line, light ? 0.08 : 0.1),
        '--dsw-alias-bg-multi-select': mix(role.sunken, 85, role.brandSoft),
        '--dsw-alias-bg-module-platform': mix(role.sunken, 65, role.bg),
        '--dsw-alias-bg-document-preview': role.sunken,
        '--dsw-alias-label-document-preview': role.inkSoft,
        '--dsw-alias-bg-document-selection': mix(role.brand, 40, 'transparent'),
        '--dsw-alias-border-l1': rgba(role.line, light ? 0.12 : 0.08),
        '--dsw-alias-border-l2': rgba(role.line, light ? 0.22 : 0.15),
        '--dsw-alias-border-l3': rgba(role.line, light ? 0.3 : 0.2),
        '--dsw-alias-border-l4': rgba(role.line, light ? 0.38 : 0.26),
        '--dsw-alias-border-selected': role.brand,
        '--dsw-alias-brand-primary': role.brand,
        '--dsw-alias-brand-primary-invert': role.onBrand,
        '--dsw-alias-brand-primary-new-colorprimary-new-color': role.brandHover,
        '--dsw-alias-brand-text': role.ink,
        '--dsw-alias-button-primary-fill': role.brand,
        '--dsw-alias-button-primary-hover': role.brandHover,
        '--dsw-alias-button-primary-dimmed': role.brandSoft,
        '--dsw-alias-button-info-fill': role.accent,
        '--dsw-alias-button-info-hover': onSurface(role.accent, 88),
        '--dsw-alias-button-contrast-fill': role.ink,
        '--dsw-alias-button-elevated-fill': role.surface,
        '--dsw-alias-button-floating-fill': role.surface,
        '--dsw-alias-button-floating-hover': role.sunken,
        '--dsw-alias-button-ghost-active-fill': mix(role.surface, 60, role.sunken),
        '--dsw-alias-button-ghost-active-hover': role.sunken,
        '--dsw-alias-button-ghost-active-border': mix(role.line, 55, role.brand),
        '--dsw-alias-label-primary': role.ink,
        '--dsw-focus-ring-color': role.ring,
        '--dsw-elevation-stroke-color': rgba(role.line, light ? 0.38 : 0.26),
        '--dsw-shadow-lv1': `0 2px 4px 0 ${shadow(light ? 0.08 : 0.32)}`,
        '--dsw-shadow-lv1-blur': `0 4px 12px 0 ${shadow(light ? 0.05 : 0.22)}`,
        '--dsw-shadow-lv2': `0 4px 12px 0 ${shadow(light ? 0.05 : 0.22)}, 0 2px 8px 0 ${shadow(
          light ? 0.07 : 0.28,
        )}`,
        '--dsw-shadow-lv3': `0 0 1px 0 ${shadow(light ? 0.28 : 0.5)}, 0 0 4px 0 ${shadow(
          light ? 0.04 : 0.2,
        )}, 0 12px 32px 0 ${shadow(light ? 0.14 : 0.45)}`,
        '--dsw-linear-gradient-think': `linear-gradient(180deg, ${role.surface} 20.19%, transparent 100%)`,
        '--dsw-linear-think-select': `linear-gradient(180deg, ${role.sunken} 20.19%, transparent 100%)`,
        '--dsw-alias-label-primary-dimmed': light
          ? mix(role.ink, 80, '#000000')
          : mix(role.ink, 86, role.sunken),
        '--dsw-alias-label-primary-inverted': role.bg,
        '--dsw-alias-label-primary-foreground': role.bg,
        '--dsw-alias-label-primary-bluish': role.ink,
        '--dsw-alias-label-secondary': role.inkSoft,
        '--dsw-alias-label-tertiary': mix(role.inkSoft, 55, role.inkMuted),
        '--dsw-alias-label-caption': role.inkMuted,
        '--dsw-alias-label-dimmed': light
          ? mix(role.line, 55, role.bg)
          : mix(role.line, 70, role.bg),
        '--dsw-alias-label-on-color': role.onBrand,
        '--dsw-alias-label-shimmer': light
          ? mix(role.ink, 30, 'transparent')
          : mix(hud, 45, 'transparent'),
        '--dsw-alias-label-deep-diving': light
          ? mix(role.brand, 68, role.ink)
          : mix(role.brand, 55, role.inkSoft),
        '--dsw-alias-label-deep-diving-shimmer': light
          ? mix(role.accent, 30, role.ink)
          : mix(role.brand, 65, role.inkSoft),
        '--dsw-alias-menu-icon': mix(role.inkSoft, 60, role.line),
        '--dsw-alias-link': role.brandText,
        '--dsw-alias-state-business-primary': role.accent,
        '--dsw-alias-state-business-tertiary': mix(role.bg, 86, role.accent),
        '--dsw-alias-state-error-primary': role.error,
        '--dsw-alias-state-error-secondary': onSurface(role.error, 62),
        '--dsw-alias-state-warn-primary': role.warn,
        '--dsw-alias-state-warn-secondary': onSurface(role.warn, 62),
        '--dsw-alias-state-warn-tertiary': mix(role.bg, 90, role.warn),
        '--dsw-alias-state-warn-label': mix(role.warn, 82, role.ink),
        '--dsw-alias-state-success-primary': role.success,
        '--dsw-alias-state-success-secondary': onSurface(role.success, 62),
        '--dsw-alias-state-success-tertiary': mix(role.bg, 88, role.success),
        '--dsw-alias-state-idle-primary': mix(role.line, 60, role.bg),
        '--dsw-alias-state-done-primary': role.done,
        '--dsw-alias-hovercard-bg': hovercard,
        '--dsw-alias-hovercard-label-primary': hud,
        '--dsw-alias-hovercard-label-secondary': light
          ? role.inkSoft
          : mix(role.inkSoft, 75, role.bg),
        '--dsw-alias-hovercard-label-tertiary': light
          ? mix(role.inkSoft, 60, role.bg)
          : mix(role.inkSoft, 45, role.bg),
        '--dsw-alias-hovercard-state-done': light ? mix(role.done, 65, role.surface) : role.done,
        '--dsw-alias-hovercard-state-error': light ? mix(role.error, 65, role.surface) : role.error,
        '--dsw-alias-card-fill': mix(role.surface, 62, role.sunken),
        '--dsw-alias-card-fill-hover': role.sunken,
        '--dsw-alias-card-tile-fill': rgba('#FFFFFF', light ? 0.55 : 0.05),
        '--dsw-alias-interactive-bg-hover': rgba(role.line, light ? 0.07 : 0.08),
        '--dsw-alias-interactive-bg-active': rgba(role.line, light ? 0.12 : 0.14),
        '--dsw-alias-interactive-bg-hover-accent': rgba(role.line, light ? 0.16 : 0.22),
        '--dsw-alias-interactive-bg-hover-solid': role.sunken,
        '--dsw-alias-switch-thumb': light ? role.surface : mix(role.surface, 65, role.ink),
        '--dsw-alias-scrollbar-bg-l1': mix(role.bg, light ? 86 : 78, role.line),
        '--dsw-alias-scrollbar-bg-l2': mix(role.bg, light ? 86 : 78, role.line),
        '--dsw-alias-scrollbar-hover-l1': mix(role.bg, light ? 70 : 62, role.line),
        '--dsw-alias-scrollbar-hover-l2': mix(role.bg, light ? 70 : 62, role.line),
        '--dsw-alias-tooltip-bg': hovercard,
        '--dsw-alias-tooltip-key-bg': mix(hovercard, 82, hud),
        '--dsw-alias-tooltip-label': hud,
        '--dsw-alias-toast-bg': hovercard,
        '--dsw-alias-toast-label': hud,
        '--dsw-alias-toast-action': light ? mix(role.brand, 72, role.surface) : role.brand,
        '--dsw-alias-markdown-inline-code': mix(role.sunken, 62, role.surface),
        '--dsw-alias-markdown-code-block': role.code,
        '--dsw-alias-markdown-code-block-banner': mix(role.code, 62, role.sunken),
        '--dsw-alias-markdown-code-segment-selected': role.surface,
        '--dsw-alias-markdown-code-segment-unselected': mix(role.sunken, 62, role.surface),
        '--dsw-alias-markdown-placeholder': role.sunken,
        '--dsw-alias-markdown-tag': mix(role.sunken, 88, role.brandSoft),
        '--dsw-alias-markdown-citation': mix(role.sunken, 90, role.brandSoft),
        '--dsw-alias-turn-trigger-bg': mix(role.code, 62, role.sunken),
        '--dsw-alias-turn-trigger-bg-hover': rgba(role.line, light ? 0.07 : 0.12),
        '--dsw-alias-chart-messages': role.brand,
        '--dsw-alias-chart-system': role.inkMuted,
        '--dsw-alias-chart-tools': role.done,
        '--dsw-alias-trajectory-accent': role.brandHover,
        '--dsw-alias-illustration-background': mix(role.bg, 50, role.surface),
        '--dsw-alias-illustration-backing': mix(role.line, 50, role.bg),
        '--dsw-alias-illustration-detail': mix(role.line, 30, role.bg),
        '--dsw-alias-illustration-inset': role.sunken,
        '--dsw-alias-illustration-shadow': role.sunken,
        '--dsw-alias-illustration-surface': role.sunken,
        '--dsw-specific-sidebar-fill': frame ? 'var(--m-glass-sidebar)' : role.sidebar,
        '--dsw-specific-sidebar-nav-item-active': role.sidebarActive,
        '--dsw-specific-sidebar-nav-item-active-accent': mix(role.sidebarActive, 88, role.brand),
        '--dsw-specific-sidebar-right-flash': role.brand,
        '--dsw-specific-sidebar-glass-fill': rgba('#FFFFFF', light ? 0.55 : 0.12),
        '--dsw-specific-sidebar-glass-hover': rgba('#FFFFFF', light ? 0.3 : 0.18),
        '--dsw-specific-sidebar-glass-collapsed-fill': light
          ? 'transparent'
          : rgba('#FFFFFF', 0.12),
        '--dsw-specific-sidebar-glass-collapsed-hover': light
          ? rgba(role.line, 0.07)
          : rgba('#FFFFFF', 0.18),
        '--dsw-specific-sidebar-tint': frame
          ? 'var(--m-glass-sidebar)'
          : `color-mix(in srgb, ${role.sidebar} ${light ? 42 : 50}%, transparent)`,
        '--dsw-specific-sidebar-wash-top': rgba(role.brand, light ? 0.1 : 0.08),
        '--dsw-specific-sidebar-wash-top-clear': rgba(role.brand, 0),
        '--dsw-specific-sidebar-wash-bottom': rgba(role.shadow, light ? 0.09 : 0.07),
        '--dsw-specific-sidebar-wash-bottom-clear': rgba(role.shadow, 0),
        '--dsw-specific-bubble': role.bubble,
        '--dsw-specific-bubble-highlight': role.bubbleHi,
        '--dsw-specific-input-major': role.input,
        '--dsw-specific-login-input': role.input,
        '--dsw-specific-selector': mix(role.sunken, 65, role.surface),
        '--dsw-specific-tip': mix(role.sunken, 85, role.brandSoft),
        '--dsw-specific-guide-hero': role.deep,
        '--dsw-specific-file-upload-track': light ? rgba(role.line, 0.1) : rgba('#000000', 0.28),
        '--dsw-menu-surface-fill': mix(light ? role.surface : role.sunken, 97, role.bg),
        '--dsw-alias-menu-group-header-fill': mix(light ? role.surface : role.sunken, 94, role.bg),
        '--dsw-specific-menu': mix(light ? role.surface : role.sunken, 94, role.bg),
      }
    }

    /** Zip two palettes into the `{ light, dark }` pairs the theme service
     * requires. A token present in only one map would go illegible when the
     * user flips schemes, so the fallback is the light value and the test
     * asserts the key sets match. */
    function toOverridePairs(light, dark) {
      const pairs = {}
      for (const name of Object.keys(light)) {
        const darkValue = Object.hasOwn(dark, name) ? dark[name] : light[name]
        pairs[name] = { light: light[name], dark: darkValue }
      }
      return Object.freeze(pairs)
    }

    /** Compose (and memoize) one scene's override layer. `stats` re-derives
     * the accent roles from a custom backdrop; `frame` opens the canvas. */
    const paletteCache = new Map()
    function paletteFor(theme, stats, frame = false) {
      const scene = withStats(SCENE_BY_ID[theme] ?? SCENE_FALLBACK, stats)
      const key = `${scene.id}|${stats?.key ?? ''}|${frame ? 'frame' : 'solid'}`
      let pairs = paletteCache.get(key)
      if (pairs === undefined) {
        pairs = toOverridePairs(
          composeTokens(scene, 'light', frame),
          composeTokens(scene, 'dark', frame),
        )
        paletteCache.set(key, pairs)
      }
      return pairs
    }

    /** The component geometry layer for one scene. */
    function shapeFor(theme) {
      const scene = SCENE_BY_ID[theme] ?? SCENE_FALLBACK
      const g = scene.geometry
      return Object.freeze({
        '--dsw-radius-xs': pair(`${g.radii[0]}px`),
        '--dsw-radius-sm': pair(`${g.radii[1]}px`),
        '--dsw-radius-md': pair(`${g.radii[2]}px`),
        '--dsw-radius-lg': pair(`${g.radii[3]}px`),
        '--dsw-radius-xl': pair(`${g.radii[4]}px`),
        '--dsw-radius-panel': pair(`${g.radii[5]}px`),
        '--dsw-corner-shape': pair(g.corner),
        '--dsh-scrollbar-width': pair(`${g.scrollbar}px`),
        '--dsh-scrollbar-thumb-border': pair(`${g.thumb}px`),
        '--dsh-scrollbar-track-margin': pair(`${g.track}px`),
      })
    }

    /** Henesys is the reference palette the other scenes are composed beside. */
    const LIGHT_TOKENS = Object.freeze(composeTokens(SCENE_FALLBACK, 'light'))
    const DARK_TOKENS = Object.freeze(composeTokens(SCENE_FALLBACK, 'dark'))
    const MAPLE_TOKENS = paletteFor(SCENE_FALLBACK.id)
    const SHAPE_TOKENS = shapeFor(SCENE_FALLBACK.id)

    /** Swatches shown on the settings page; both modes stay visible. */
    const SWATCHES = Object.freeze([
      { key: 'base', token: '--dsw-alias-bg-base' },
      { key: 'surface', token: '--dsw-alias-bg-layer-2' },
      { key: 'maple', token: '--dsw-alias-brand-primary' },
      { key: 'leaf', token: '--dsw-alias-state-success-primary' },
      { key: 'gold', token: '--dsw-alias-state-warn-primary' },
      { key: 'berry', token: '--dsw-alias-state-error-primary' },
    ])

    /* ------------------------------------------------------------------ *
     * Component skin
     *
     * Palette and geometry only reach what the client's alias tokens cover.
     * The skin is the third layer: it restyles the parts themselves — the
     * sidebar rows, the chat bubble, tool rows, code blocks, the composer,
     * menus and dialogs — with the frames, plates and bevels of the game's
     * windows.
     *
     * The client hashes its CSS-module class names at build time, so the
     * skin never spells one. `indexClassNames` reads every selector in the
     * page's stylesheets and groups the class tokens by module; a rule asks
     * for `{sidebar.newSession}` and gets the real class, or nothing when
     * this build does not have it. A rule that names something the page
     * lacks is dropped, so a client upgrade loses one rule at a time
     * instead of the whole sheet. Stable hooks (data-slot, data-*, role,
     * aria-*) are used directly wherever the client offers them.
     * ------------------------------------------------------------------ */

    /** Skin knobs per scene: frame weight, button lip, gloss, rim glow and
     * the ornament that marks tabs and bullets. */
    const SKINS = Object.freeze({
      henesys: Object.freeze({ frame: 2, lip: 3, gloss: [0.55, 0.22], glow: 0, ornament: 'leaf' }),
      ellinia: Object.freeze({ frame: 2, lip: 2, gloss: [0.5, 0.2], glow: 0.12, ornament: 'leaf' }),
      blackmage: Object.freeze({
        frame: 1,
        lip: 2,
        gloss: [0.32, 0.1],
        glow: 0.3,
        ornament: 'star',
      }),
      kerning: Object.freeze({
        frame: 1,
        lip: 0,
        gloss: [0.35, 0.12],
        glow: 0.7,
        ornament: 'spark',
      }),
      elnath: Object.freeze({ frame: 1, lip: 0, gloss: [0.6, 0.22], glow: 0.4, ornament: 'snow' }),
      sakura: Object.freeze({
        frame: 2,
        lip: 2,
        gloss: [0.55, 0.2],
        glow: 0.08,
        ornament: 'petal',
      }),
      'town-henesys': Object.freeze({
        frame: 2,
        lip: 3,
        gloss: [0.55, 0.22],
        glow: 0,
        ornament: 'leaf',
      }),
      'town-ellinia': Object.freeze({
        frame: 2,
        lip: 2,
        gloss: [0.5, 0.2],
        glow: 0.12,
        ornament: 'leaf',
      }),
      'town-orbis': Object.freeze({
        frame: 1,
        lip: 2,
        gloss: [0.6, 0.24],
        glow: 0.2,
        ornament: 'star',
      }),
      'town-ludibrium': Object.freeze({
        frame: 2,
        lip: 3,
        gloss: [0.6, 0.24],
        glow: 0,
        ornament: 'spark',
      }),
      'town-time': Object.freeze({
        frame: 1,
        lip: 2,
        gloss: [0.4, 0.14],
        glow: 0.25,
        ornament: 'star',
      }),
    })

    /** Window-frame materials: the eight colors one 24x24 pixel-art frame is
     * drawn from. Outline, bevel highlight, band, bevel shade, inner line,
     * trim line, corner studs. */
    const FRAME_ART = Object.freeze({
      wood: Object.freeze({
        line: '#2b1a0c',
        hi: '#e2b06a',
        mid: '#b9813f',
        lo: '#7a4f22',
        inner: '#4a2e12',
        trim: '#f2c14e',
        stud: '#fff1b8',
      }),
      moss: Object.freeze({
        line: '#1c1626',
        hi: '#a58bd0',
        mid: '#5d4a86',
        lo: '#3a2d59',
        inner: '#241b3a',
        trim: '#9fe0c8',
        stud: '#e6dcff',
      }),
      gold: Object.freeze({
        line: '#2a1f08',
        hi: '#fff0b0',
        mid: '#d9a93a',
        lo: '#9a7220',
        inner: '#5a420e',
        trim: '#fff6cf',
        stud: '#ffffff',
      }),
      neon: Object.freeze({
        line: '#0b0710',
        hi: '#ff7fc0',
        mid: '#2a1f3a',
        lo: '#15101f',
        inner: '#0b0710',
        trim: '#3fd8dc',
        stud: '#ff7fc0',
      }),
      ice: Object.freeze({
        line: '#17303c',
        hi: '#ffffff',
        mid: '#bfe2f2',
        lo: '#7fb3cc',
        inner: '#3f6f88',
        trim: '#e8f8ff',
        stud: '#ffffff',
      }),
      lacquer: Object.freeze({
        line: '#3a1a24',
        hi: '#ffd9e2',
        mid: '#c96a84',
        lo: '#8f3f58',
        inner: '#5a2235',
        trim: '#ffe9a8',
        stud: '#fff5f7',
      }),
      toy: Object.freeze({
        line: '#10243a',
        hi: '#8fc8ff',
        mid: '#2f7fd6',
        lo: '#1c4f8f',
        inner: '#12305a',
        trim: '#ffd23f',
        stud: '#ff6b4a',
      }),
    })

    /** The frame material each scene's windows are built from. */
    const FRAME_MATERIALS = Object.freeze({
      henesys: 'wood',
      ellinia: 'moss',
      blackmage: 'gold',
      kerning: 'neon',
      elnath: 'ice',
      sakura: 'lacquer',
      'town-henesys': 'wood',
      'town-ellinia': 'moss',
      'town-orbis': 'gold',
      'town-ludibrium': 'toy',
      'town-time': 'gold',
    })

    /**
     * One window frame as a nine-slice image: an 8px corner band (outline,
     * bevel, body, inner line, trim) around an unpainted center, so
     * `border-image: var(--m-frame-art) 8 / 16px / 0 round` tiles it along
     * every edge at whole-pixel scale.
     * @param material - key of {@link FRAME_ART}.
     * @returns a CSS `url()` with the frame as an SVG data URL.
     */
    function frameArtUrl(material) {
      const paint = FRAME_ART[material] ?? FRAME_ART.wood
      const svg =
        "<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' shape-rendering='crispEdges'>" +
        `<rect width='24' height='24' fill='${paint.line}'/>` +
        `<rect x='1' y='1' width='22' height='22' fill='${paint.mid}'/>` +
        `<path d='M1 1h22v1H1zM1 2h1v21H1z' fill='${paint.hi}'/>` +
        `<path d='M1 22h22v1H1zM22 1h1v22h-1z' fill='${paint.lo}'/>` +
        `<path d='M3 3h3v1H3zM10 2h4v1h-4zM17 3h3v1h-3zM2 11h1v4H2zM21 9h1v5h-1zM4 21h5v1H4zM13 21h3v1h-3z' fill='${paint.lo}' opacity='.5'/>` +
        `<rect x='6' y='6' width='12' height='12' fill='${paint.inner}'/>` +
        `<rect x='7' y='7' width='10' height='10' fill='${paint.trim}'/>` +
        `<path d='M2 2h2v2H2zM20 2h2v2h-2zM2 20h2v2H2zM20 20h2v2h-2z' fill='${paint.stud}'/>` +
        '</svg>'
      return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
    }

    /** Ornament silhouettes, drawn as masks so CSS paints them in any role. */
    const ORNAMENTS = Object.freeze({
      leaf: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M12 1.6 14.3 7.1 19.8 5.2 17.6 10.4 22.4 12.2 17.6 14 19.8 19.2 14.3 17.3 12 22.8 9.7 17.3 4.2 19.2 6.4 14 1.6 12.2 6.4 10.4 4.2 5.2 9.7 7.1Z'/></svg>",
      star: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M12 1.5 14.3 9.7 22.5 12 14.3 14.3 12 22.5 9.7 14.3 1.5 12 9.7 9.7Z'/></svg>",
      snow: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M11 2h2v20h-2z'/><path d='M11 2h2v20h-2z' transform='rotate(60 12 12)'/><path d='M11 2h2v20h-2z' transform='rotate(120 12 12)'/></svg>",
      petal:
        "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M12 2.6c1 1.7 2.4 3 4.2 4.2 1.9 1.9 2.8 4.4 2.8 7.2 0 4-3.1 7.4-7 7.4s-7-3.4-7-7.4c0-2.8.9-5.3 2.8-7.2C9.6 5.6 11 4.3 12 2.6Z'/></svg>",
      spark:
        "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M12 2 20 12 12 22 4 12Z'/></svg>",
    })

    /**
     * The classes the skin asks for, by module. Each module is named by a
     * handful of its member classes; the module whose stylesheet defines the
     * most of them is the one the skin binds to. A `{ prefix, members }`
     * entry names a plugin whose classes are plain (the orca project
     * sidebar): its members are looked up with that prefix.
     */
    const SKIN_MODULES = Object.freeze({
      layout: ['frame', 'sidebarCol', 'centerCol', 'rightbarCol', 'overlayLayer', 'handle'],
      sidebar: [
        'root',
        'logoRow',
        'newSession',
        'newSessionRow',
        'panelList',
        'panelRow',
        'panelGlyph',
        'panelTitle',
        'scrollArea',
        'scrollRegion',
        'footArea',
        'settingsArea',
        'brand',
        'topStrip',
      ],
      browser: [
        'root',
        'sectionHeader',
        'search',
        'searchInput',
        'listArea',
        'treeBody',
        'list',
        'groupSection',
      ],
      rows: [
        'projectRow',
        'sessionRow',
        'slot',
        'title',
        'time',
        'rowResting',
        'rowActions',
        'iconButton',
        'pinIndicator',
        'projectText',
        'chevron',
        'folder',
        'rowQuickActions',
        'selected',
        'archived',
      ],
      orca: {
        prefix: 'orca-',
        members: [
          'root',
          'title',
          'icon-button',
          'count',
          'project-switcher',
          'switcher-tabs',
          'switcher-tab',
          'switcher-context',
          'switcher-branch',
          'switcher-sessions',
          'session',
          'session-main',
          'session-line',
          'session-subline',
          'session-title',
          'session-time',
          'session-actions',
          'status-dot',
          'spinner',
          'worktree',
          'worktree-label',
          'group-head',
          'group-title',
          'group-body',
          'project',
          'project-head',
          'project-title',
          'project-folder',
          'project-body',
          'pinned-group',
          'pinned-head',
          'pinned-body',
          'flat',
          'search',
          'search-field',
          'session-hint',
          'session-project',
          'session-pin',
          'chevron',
          'menu',
          'menu-item',
          'dialog',
          'dialog-overlay',
          'dialog-title',
          'button',
          'button--primary',
          'toast',
        ],
      },
      conversation: [
        'root',
        'header',
        'titleRow',
        'titleCluster',
        'crumbs',
        'crumb',
        'tabs',
        'viewTabs',
        'tab',
        'tabLabel',
        'body',
        'scrollBody',
        'composerSeat',
        'composerStack',
        'heroWorkspaceRow',
        'widthHandle',
        'headerActions',
        'headerUtilities',
        'headerCorner',
      ],
      hero: ['root', 'stack', 'headline', 'body', 'workspace', 'fishHitbox', 'titleGroup'],
      composer: [
        'root',
        'card',
        'scroll',
        'grow',
        'input',
        'placeholder',
        'row',
        'tools',
        'trailing',
        'add',
        'primary',
        'dock',
        'notice',
        'standardControls',
        'activity',
        'sendingSpinner',
        'hero',
      ],
      model: ['root', 'trigger', 'triggerIcon', 'triggerLabel', 'chevron', 'menu'],
      permission: ['trigger', 'triggerIcon', 'triggerLabel', 'chevron', 'chevronOpen'],
      plan: ['wrap', 'chip', 'glyph', 'error'],
      todo: [
        'root',
        'body',
        'header',
        'lead',
        'title',
        'progress',
        'chevron',
        'list',
        'item',
        'glyph',
        'content',
      ],
      queue: [
        'dock',
        'panel',
        'header',
        'lead',
        'count',
        'status',
        'chevron',
        'list',
        'row',
        'preview',
        'actions',
        'action',
      ],
      meter: ['root', 'trigger', 'track', 'fill', 'panel'],
      user: ['userRow', 'userStack', 'attachmentRow', 'fileCard', 'retrySummary'],
      process: [
        'root',
        'title',
        'leading',
        'activityIcon',
        'chevron',
        'label',
        'body',
        'content',
        'expandedBody',
      ],
      reasoning: [
        'root',
        'row',
        'leading',
        'title',
        'separator',
        'summary',
        'summaryText',
        'thinkBody',
      ],
      toolrow: [
        'root',
        'row',
        'leading',
        'title',
        'sep',
        'summary',
        'bodyWrap',
        'ioCard',
        'ioSection',
        'ioLabel',
        'ioText',
        'bodyScroll',
        'codeBody',
        'terminalBody',
        'diffBody',
        'readBody',
        'searchBody',
        'webBody',
        'fileLink',
        'diffStat',
        'inspectButton',
      ],
      bash: [
        'card',
        'root',
        'leading',
        'title',
        'sep',
        'summary',
        'bodyWrap',
        'terminal',
        'ioCard',
      ],
      turntrigger: [
        'root',
        'header',
        'icon',
        'title',
        'time',
        'chevron',
        'body',
        'explanation',
        'content',
      ],
      statpill: ['anchor', 'pill', 'label', 'sep'],
      turnprocess: ['root', 'label', 'chevron', 'durationNumber'],
      disclosure: ['root', 'header', 'row', 'leading', 'title', 'iconIdle', 'chevronHover'],
      team: ['board', 'header', 'chevron', 'title', 'progress', 'tasks', 'task', 'taskRow'],
      approval: ['root', 'card', 'strip', 'body', 'heading', 'headline', 'withSubject'],
      questions: [
        'frame',
        'card',
        'header',
        'headingBlock',
        'eyebrow',
        'title',
        'headerActions',
        'body',
        'footer',
        'cardMinimized',
      ],
      planreview: ['frame', 'card', 'strip', 'title', 'footer'],
      goal: ['dock', 'bar', 'goalGlyph', 'label', 'objective', 'error', 'actions', 'iconBtn'],
      button: ['button', 'md', 'sm', 'primary', 'ghost', 'outline', 'toolbar', 'icon'],
      input: ['wrap', 'icon', 'input'],
      switch: ['switch', 'thumb'],
      toast: ['toast', 'icon', 'text', 'action', 'success'],
      dialog: [
        'root',
        'mask',
        'dialog',
        'content',
        'header',
        'title',
        'close',
        'description',
        'body',
        'footer',
        'warning',
      ],
      markdown: [
        'markdown',
        'compact',
        'tableScroll',
        'tableFill',
        'fenceSeat',
        'fileLink',
        'fileMention',
        'linkIcon',
      ],
      rightbar: [
        'session',
        'panel',
        'panelBody',
        'tabBody',
        'tabTitle',
        'iconButton',
        'collapseGlyph',
        'unavailable',
      ],
      dockkit: [
        'tabStrip',
        'stripTabs',
        'tab',
        'tabActive',
        'tabTitle',
        'tabClose',
        'addTab',
        'stripFill',
        'stripChrome',
        'pane',
        'tabHost',
        'paneBody',
      ],
    })

    /** Every reading of one class token as `{ module, name }`. A token can
     * read several ways — `_root_70kcw_1` is a name in one module and part
     * of a hash in another — so all readings are offered and the module
     * that matches the most requested names wins. */
    function readClassToken(token) {
      const parts = token.split('_')
      const readings = [{ module: '', name: token }]
      if (parts.length >= 2 && parts[0] !== '') {
        readings.push({ module: parts[0], name: parts.slice(1).join('_') })
      }
      if (parts.length >= 3) {
        readings.push({ module: parts[1], name: parts.slice(2).join('_') })
        // A hash may itself contain an underscore (`SJRB_q_trigger`).
        readings.push({ module: `${parts[0]}_${parts[1]}`, name: parts.slice(2).join('_') })
        if (parts[0] === '' && /^\d+$/.test(parts[parts.length - 1])) {
          readings.push({ module: parts[parts.length - 2], name: parts[1] })
        }
      }
      return readings
    }

    /** Group every class token in the given selector texts by module. */
    function indexClassNames(selectorTexts) {
      const modules = new Map()
      const seen = new Set()
      for (const text of selectorTexts) {
        for (const match of text.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)) {
          const token = match[1]
          if (seen.has(token)) continue
          seen.add(token)
          for (const reading of readClassToken(token)) {
            let names = modules.get(reading.module)
            if (names === undefined) {
              names = new Map()
              modules.set(reading.module, names)
            }
            if (!names.has(reading.name)) names.set(reading.name, token)
          }
        }
      }
      return modules
    }

    /** Bind the skin's module keys to the page's real modules. */
    function createSkinResolver(modules) {
      const bound = new Map()
      return (key, name) => {
        let entry = bound.get(key)
        if (entry === undefined) {
          const spec = SKIN_MODULES[key]
          const members = Array.isArray(spec) ? spec : (spec?.members ?? [])
          const prefix = Array.isArray(spec) ? '' : (spec?.prefix ?? '')
          let best = 0
          let table = new Map()
          for (const candidate of modules.values()) {
            let score = 0
            for (const member of members) if (candidate.has(prefix + member)) score += 1
            if (score > best) {
              best = score
              table = candidate
            }
          }
          const bound2 = members.length > 0 && best >= Math.min(3, members.length)
          entry = { prefix, table: bound2 ? table : new Map() }
          bound.set(key, entry)
        }
        return entry.table.get(entry.prefix + name)
      }
    }

    /** Turn `{module.name}` placeholders into real class selectors. A
     * selector with an unresolvable placeholder is dropped. Each class is
     * repeated three times so a skin rule outranks the client's own
     * single- or attribute-qualified rule whatever the source order. */
    function resolveSelector(template, classOf) {
      let missing = false
      const selector = template.replace(/\{([a-z]+)\.([A-Za-z][\w-]*)\}/g, (_, key, name) => {
        const token = classOf(key, name)
        if (token === undefined) {
          missing = true
          return ''
        }
        const safe = token.replace(/^(\d)/, '\\3$1 ')
        return `.${safe}.${safe}.${safe}`
      })
      return missing ? undefined : selector
    }

    /** Every selector text in the page's stylesheets. */
    function collectSelectorTexts() {
      const texts = []
      const visit = (rules) => {
        for (const rule of rules) {
          if (typeof rule.selectorText === 'string') texts.push(rule.selectorText)
          else if (rule.cssRules) visit(rule.cssRules)
        }
      }
      for (const sheet of document.styleSheets) {
        try {
          visit(sheet.cssRules)
        } catch {
          // A cross-origin sheet cannot be read; it is not one of ours.
        }
      }
      return texts
    }

    /** WCAG relative luminance of a `#rgb`/`#rrggbb` literal. */
    function relativeLuminance(hex) {
      const value = String(hex).replace('#', '')
      const full =
        value.length === 3
          ? value
              .split('')
              .map((part) => part + part)
              .join('')
          : value
      const int = Number.parseInt(full, 16)
      const channel = (raw) => {
        const s = raw / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      }
      return (
        0.2126 * channel((int >> 16) & 255) +
        0.7152 * channel((int >> 8) & 255) +
        0.0722 * channel(int & 255)
      )
    }

    /** The label ink that reads on a filled control. */
    function inkOn(hex) {
      const luminance = relativeLuminance(hex)
      return 1.05 / (luminance + 0.05) >= (luminance + 0.05) / 0.0567 ? '#FFFFFF' : '#1B120A'
    }

    /** Weighted blend of two hex literals, as a hex literal. */
    function blendHex(from, percent, to) {
      const parse = (hex) => {
        const value = String(hex).replace('#', '')
        const full =
          value.length === 3
            ? value
                .split('')
                .map((part) => part + part)
                .join('')
            : value
        const int = Number.parseInt(full, 16)
        return [(int >> 16) & 255, (int >> 8) & 255, int & 255]
      }
      const a = parse(from)
      const b = parse(to)
      const weight = percent / 100
      const mixed = a.map((channel, index) =>
        Math.round(channel * weight + b[index] * (1 - weight)),
      )
      return `#${mixed.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
    }

    /** The skin's own custom properties for one scene and mode. */
    function skinVariables(scene, mode, frosted = true) {
      const role = scene[mode]
      const skin = SKINS[scene.id] ?? SKINS[SCENE_FALLBACK.id]
      const light = mode === 'light'
      const ink = light ? role.ink : blendHex(role.inkMuted, 72, role.line)
      const { frame, lip, glow } = skin
      return {
        '--m-ink': ink,
        '--m-ink-2': rgba(ink, 0.5),
        '--m-ink-3': rgba(ink, 0.2),
        '--m-ink-soft': role.inkSoft,
        '--m-brand': role.brand,
        '--m-fw': `${frame}px`,
        '--m-lip': `${lip}px`,
        '--m-frame': `${frame}px solid ${ink}`,
        '--m-gloss': String(skin.gloss[light ? 0 : 1]),
        '--m-bevel': `inset 0 1px 0 rgba(255, 255, 255, ${light ? 0.8 : 0.1}), inset 0 -1px 0 rgba(0, 0, 0, ${light ? 0.12 : 0.34})`,
        '--m-slot-bevel': `inset 0 1px 0 rgba(0, 0, 0, ${light ? 0.14 : 0.4}), inset 0 -1px 0 rgba(255, 255, 255, ${light ? 0.8 : 0.08}), 0 0 0 1px ${rgba(ink, 0.2)}`,
        '--m-lip-shadow': lip > 0 ? `0 ${lip}px 0 ${ink}` : '0 0 0 0 transparent',
        '--m-glow-shadow':
          glow > 0
            ? `0 0 0 1px ${rgba(role.brand, Number((glow * 0.45).toFixed(2)))}, 0 0 ${Math.round(8 + glow * 10)}px ${rgba(role.brand, Number((glow * 0.4).toFixed(2)))}`
            : '0 0 0 0 transparent',
        '--m-drop': rgba(role.shadow, light ? 0.22 : 0.5),
        '--m-plate-1': light ? mix(role.brand, 76, '#FFFFFF') : role.brandHover,
        '--m-plate-2': light ? role.brandHover : role.brand,
        '--m-plate-ink': role.onBrand,
        '--m-plate-soft': mix(role.brand, light ? 10 : 16, role.surface),
        '--m-plate-soft-2': mix(role.brand, light ? 20 : 28, role.surface),
        '--m-surf': role.surface,
        '--m-surf-hi': mix(role.surface, 70, light ? '#FFFFFF' : role.deep),
        '--m-slot': role.sunken,
        '--m-bubble': role.bubble,
        '--m-bubble-hi': role.bubbleHi,
        '--m-go-1': mix(role.accent, 78, '#FFFFFF'),
        '--m-go-2': light ? mix(role.accent, 84, '#000000') : mix(role.accent, 80, role.sunken),
        '--m-go-ink': inkOn(role.accent),
        '--m-gold': light ? '#D9A520' : '#FFD257',
        '--m-frame-art': frameArtUrl(FRAME_MATERIALS[scene.id] ?? 'wood'),
        '--m-ornament': `url("data:image/svg+xml,${encodeURIComponent(ORNAMENTS[skin.ornament] ?? ORNAMENTS.leaf)}")`,
        '--dsw-menu-backdrop-filter': frosted ? 'blur(12px) saturate(1.06)' : 'none',
      }
    }

    /** Mask shorthand that paints an ornament silhouette in any color. */
    const ORNAMENT_MASK =
      'mask: var(--m-ornament) center / contain no-repeat; -webkit-mask: var(--m-ornament) center / contain no-repeat;'

    /**
     * The skin sheet: `[selector, declarations]`, in cascade order. A
     * selector may list alternatives; each is resolved on its own. `@hover `
     * moves a rule into the hover media query.
     */
    const SKIN_RULES = [
      /* Sidebar column and chrome */
      [
        '[data-slot="sidebar"] {layout.sidebarCol}',
        'border-right: var(--m-fw) solid var(--m-ink-2);',
      ],
      [
        '[data-slot="sidebar.session.action"] {sidebar.newSession}',
        'background: linear-gradient(180deg, var(--m-plate-1), var(--m-plate-2));' +
          'border: var(--m-frame);' +
          'color: var(--m-plate-ink);' +
          'box-shadow: var(--m-bevel), var(--m-lip-shadow);' +
          'font-weight: 700;' +
          'text-shadow: 0 1px 0 rgba(0, 0, 0, 0.3);',
      ],
      [
        '@hover [data-slot="sidebar.session.action"] {sidebar.newSession}:hover',
        'filter: brightness(1.08) saturate(1.04);',
      ],
      [
        '[data-slot="sidebar.session.action"] {sidebar.newSession}:active',
        'transform: translateY(calc(var(--m-lip) - 1px)); box-shadow: var(--m-bevel), 0 1px 0 var(--m-ink);',
      ],
      ['button:has(> {sidebar.panelGlyph})', 'border-radius: var(--dsw-radius-md);'],
      [
        `${tripleAttributes('[data-slot="sidebar.brand.mark"]')} img, ${tripleAttributes('[data-slot="sidebar.brand.mark"]')} svg`,
        'display: block; transform: translateY(1px);',
      ],
      [
        '{sidebar.panelGlyph}',
        'width: 26px; height: 26px; border-radius: 8px;' +
          'background: var(--m-slot);' +
          'box-shadow: var(--m-slot-bevel);' +
          'color: var(--m-ink-soft);',
      ],
      ['@hover button:has(> {sidebar.panelGlyph}):hover', 'background: var(--m-plate-soft);'],
      [
        '@hover button:has(> {sidebar.panelGlyph}):hover {sidebar.panelGlyph}',
        'background: var(--m-plate-soft-2); color: var(--m-brand);',
      ],
      ['{sidebar.settingsArea}', 'border-top: 1px solid var(--m-ink-3); padding-top: 4px;'],

      /* Sidebar session list — the orca project sidebar */
      [
        '{orca.root} {orca.title}',
        'display: inline-flex; align-items: center; gap: 6px; color: var(--m-ink-soft);',
      ],
      [
        '{orca.root} {orca.title}::before',
        `content: ""; width: 11px; height: 11px; background: var(--m-brand); ${ORNAMENT_MASK}`,
      ],
      [
        '{orca.root} {orca.project-switcher}',
        'border: 1px solid var(--m-ink-2);' +
          'background: linear-gradient(180deg, var(--m-surf-hi), var(--m-surf));' +
          'box-shadow: var(--m-bevel), 0 2px 0 var(--m-ink-3);',
      ],
      ['@hover {orca.root} {orca.project-switcher}:hover', 'background: var(--m-plate-soft);'],
      [
        '{orca.root} {orca.switcher-tabs}',
        'padding: 3px; background: var(--m-slot); box-shadow: var(--m-slot-bevel);',
      ],
      ['{orca.root} {orca.switcher-tab}', 'font-weight: 600; color: var(--m-ink-soft);'],
      [
        '{orca.root} {orca.switcher-tab}.is-active',
        'background: linear-gradient(180deg, var(--m-plate-1), var(--m-plate-2));' +
          'color: var(--m-plate-ink); font-weight: 700;' +
          'box-shadow: inset 0 1px 0 rgba(255, 255, 255, var(--m-gloss)), 0 1px 0 var(--m-ink);',
      ],
      ['{orca.root} {orca.session}', 'margin-bottom: 3px; border: 1px solid transparent;'],
      [
        '@hover {orca.root} {orca.session}:hover',
        'background: var(--m-plate-soft); border-color: var(--m-ink-3);',
      ],
      [
        '{orca.root} {orca.session}.is-current',
        'background: linear-gradient(180deg, var(--m-plate-soft-2), var(--m-plate-soft));' +
          'border-color: var(--m-ink-2);' +
          'box-shadow: inset 3px 0 0 var(--m-brand), var(--m-bevel);',
      ],
      ['{orca.root} {orca.session}.is-current {orca.session-title}', 'font-weight: 700;'],
      [
        '{orca.root} {orca.status-dot}',
        'width: 8px; height: 8px; margin: 2px; border-radius: 2px; opacity: 0.85; box-shadow: 0 0 0 1px var(--m-ink-3);',
      ],
      ['{orca.root} {orca.session-time}', 'color: var(--m-ink-soft);'],
      ['{orca.root} {orca.worktree}', 'border: 1px dashed var(--m-ink-3);'],
      [
        '{orca.root} {orca.session-actions}',
        'background: var(--m-surf); border: 1px solid var(--m-ink-2); box-shadow: var(--m-bevel), 0 2px 6px var(--m-drop);',
      ],
      [
        '{orca.root} {orca.group-head}, {orca.root} {orca.project}, {orca.root} {orca.pinned-group}',
        'border: 1px solid var(--m-ink-3); box-shadow: var(--m-bevel);',
      ],

      /* Sidebar session list — the client's own workspace browser */
      ['{rows.sessionRow}', 'border-radius: var(--dsw-radius-md);'],
      ['@hover {rows.sessionRow}:hover', 'background: var(--m-plate-soft);'],
      [
        '{rows.sessionRow}{rows.selected}',
        'background: linear-gradient(180deg, var(--m-plate-soft-2), var(--m-plate-soft));' +
          'box-shadow: inset 0 0 0 1px var(--m-ink-2), inset 3px 0 0 var(--m-brand);',
      ],
      ['{rows.sessionRow}{rows.selected} {rows.title}', 'font-weight: 700;'],
      ['{rows.projectRow} {rows.title}', 'font-weight: 700;'],

      /* Conversation column */
      [
        '{conversation.header}',
        'border-bottom: 1px solid var(--m-ink-3);' +
          'background: color-mix(in srgb, var(--dsw-alias-bg-base) 80%, transparent);',
      ],
      [
        '[data-conversation-tabs] button[role="tab"][aria-selected="true"]',
        'color: var(--m-brand); font-weight: 700;',
      ],
      [
        '[data-conversation-tabs] button[role="tab"][aria-selected="true"]::after',
        'background: var(--m-brand); height: 3px;',
      ],
      [
        '{user.userRow}:has([data-maple-avatar])',
        'display: grid; grid-template-columns: minmax(0, 1fr) auto auto; justify-items: end;' +
          'align-items: end; column-gap: 8px; row-gap: 6px;',
      ],
      ['{user.userRow}:has([data-maple-avatar]) > *', 'grid-column: 2;'],
      [
        '{user.userRow}:has([data-maple-avatar]) {user.userStack}',
        'max-width: calc(var(--dsh-chat-content-width, 748px) * 0.702);',
      ],
      ['{user.userRow} [data-maple-avatar]', 'grid-column: 3; grid-row: 1;'],
      [
        '[data-message-bubble]',
        'position: relative;' +
          'background: linear-gradient(180deg, var(--m-bubble-hi), var(--m-bubble));' +
          'border: var(--m-frame);' +
          'border-radius: 16px 16px 5px 16px;' +
          'box-shadow: var(--m-bevel), 0 2px 0 var(--m-ink-3);',
      ],
      [
        '[data-message-bubble]::after',
        'content: ""; position: absolute; right: 18px; bottom: -5px; width: 10px; height: 10px;' +
          'background: var(--m-bubble);' +
          'border-right: var(--m-fw) solid var(--m-ink); border-bottom: var(--m-fw) solid var(--m-ink);' +
          'border-bottom-right-radius: 3px; transform: rotate(45deg);',
      ],
      [
        '[data-step-process] button[data-process-activity]',
        'display: inline-flex; align-items: center; gap: 6px; width: fit-content;' +
          'padding: 1px 4px; border: 0; border-radius: 0; background: none; box-shadow: none;' +
          'color: color-mix(in srgb, var(--m-ink) 78%, transparent);' +
          'font-size: 13px; font-weight: 400; letter-spacing: 0;',
      ],
      [
        `${tripleAttributes('[data-step-process] button[data-process-activity]')} span`,
        'font-size: inherit; font-weight: inherit;',
      ],
      [
        '@hover [data-step-process] button[data-process-activity]:hover',
        'color: var(--m-ink); background: none;',
      ],
      [
        '[data-step-process-icon]',
        'width: 18px; height: 18px; border-radius: 0; background: none; box-shadow: none; color: inherit;',
      ],
      ['button[data-turn-process]', 'width: fit-content; border: 0; background: none;'],
      [
        'button[data-turn-process] {turnprocess.label}',
        'padding: 2px 12px; border: 1px solid var(--m-ink-2); border-radius: 999px;' +
          'background: linear-gradient(180deg, var(--m-plate-soft-2), var(--m-plate-soft));' +
          'color: var(--m-ink); font-weight: 700; box-shadow: var(--m-bevel), 0 1px 0 var(--m-ink-3);',
      ],
      [
        '[data-turn-trigger]',
        'display: inline-flex; width: fit-content; border: 1px solid var(--m-ink-2);' +
          'border-radius: 999px; background: var(--m-plate-soft);' +
          'box-shadow: var(--m-bevel), 0 1px 0 var(--m-ink-3); color: var(--m-ink);',
      ],
      [
        '@hover [data-turn-trigger]:hover, @hover button[data-turn-process]:hover {turnprocess.label}',
        'background: var(--m-plate-soft-2);',
      ],
      [
        '[data-variant="think"][data-expanded]',
        'border-left: 2px solid var(--m-ink-3); padding-left: 10px;',
      ],

      /* Tool, thinking and context rows: parchment plates with a slot plaque */
      [
        '[data-step-process] [data-disclosure-row], [data-chat-flow] [data-disclosure-row], [data-slot="tool.call.toolview"] [data-disclosure-row], [data-variant="bash"][data-expandable]',
        'border: 0; border-radius: 0; padding: 1px 4px; min-height: 22px; background: none; box-shadow: none;' +
          'color: color-mix(in srgb, var(--m-ink) 68%, transparent);',
      ],
      [
        `${tripleAttributes('[data-step-process] [data-disclosure-row]')} span, ${tripleAttributes('[data-chat-flow] [data-disclosure-row]')} span, ${tripleAttributes('[data-slot="tool.call.toolview"] [data-disclosure-row]')} span`,
        'color: inherit;',
      ],
      [
        '[data-variant="think"] [data-disclosure-row]',
        'color: color-mix(in srgb, var(--dsw-static-blue-500) 90%, transparent);',
      ],
      [
        '@hover [data-step-process] [data-disclosure-row]:hover, @hover [data-chat-flow] [data-disclosure-row]:hover, @hover [data-variant="bash"][data-expandable]:hover, @hover [data-variant="think"] [data-disclosure-row]:hover',
        'color: var(--m-ink);',
      ],
      [
        '{disclosure.leading}, {bash.leading}',
        'display: inline-grid; place-items: center; flex: none; width: 18px; height: 18px;' +
          'border-radius: 0; background: none; box-shadow: none; color: inherit; opacity: 0.9;',
      ],
      [
        '[data-slot="tool.call.toolview"] [data-variant][aria-expanded="true"], [data-disclosure-row][aria-expanded="true"]',
        'color: var(--m-ink); background: none; box-shadow: none;',
      ],
      [
        '{toolrow.bodyWrap}, {bash.bodyWrap}',
        'border: 0; border-left: 2px solid var(--m-ink-3); border-radius: 0 4px 4px 0;' +
          'margin-left: 6px; background: color-mix(in srgb, var(--m-slot) 55%, transparent);',
      ],
      [
        '[data-slot="tool.call.toolview"] [data-variant][data-state="error"] [data-disclosure-row], [data-slot="tool.call.toolview"] [data-variant="bash"][data-state="error"]',
        'box-shadow: inset 3px 0 0 var(--dsw-alias-state-error-primary), inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, transparent);',
      ],
      [
        '[data-slot="tool.call.toolview"] [data-variant][data-state="running"] [data-disclosure-row], [data-slot="tool.call.toolview"] [data-variant="bash"][data-state="running"]',
        'box-shadow: inset 3px 0 0 var(--m-brand), inset 0 0 0 1px color-mix(in srgb, var(--m-brand) 40%, transparent);',
      ],

      /* Assistant markdown */
      [
        '{markdown.markdown} h1, {markdown.markdown} h2, {markdown.markdown} h3, {markdown.markdown} h4',
        'color: var(--m-ink);',
      ],
      ['{markdown.markdown} h2', 'display: flex; align-items: center; gap: 8px;'],
      [
        '{markdown.markdown} h2::before',
        `content: ""; flex: none; width: 15px; height: 15px; background: var(--m-brand); ${ORNAMENT_MASK}`,
      ],
      [
        '{markdown.markdown} :not(pre) > code',
        'border: 1px solid var(--m-ink-3); background: var(--m-slot); box-shadow: inset 0 1px 0 var(--m-bevel-lo);',
      ],
      [
        '{markdown.markdown} blockquote',
        'border-left: 3px solid var(--m-brand); background: var(--m-plate-soft);' +
          'border-radius: 0 8px 8px 0; padding: 6px 12px;',
      ],
      ['{markdown.markdown} hr', 'border-top: 2px dotted var(--m-ink-3);'],
      ['{markdown.markdown} th', 'background: var(--m-plate-soft);'],
      ['{markdown.markdown} li::marker', 'color: var(--m-brand);'],
      [
        '.md-code-block.md-code-block',
        'border: var(--m-frame); border-radius: var(--dsw-radius-lg); overflow: hidden;' +
          'box-shadow: var(--m-bevel), var(--m-lip-shadow);',
      ],
      [
        '[data-code-block-banner]',
        'background: linear-gradient(180deg, var(--m-plate-1), var(--m-plate-2));' +
          'color: var(--m-plate-ink); border-bottom: var(--m-fw) solid var(--m-ink); font-weight: 700;',
      ],
      ['[data-code-block-banner] *', 'color: inherit;'],

      /* Composer */
      [
        '[data-composer-card]',
        'position: relative;' +
          'background: linear-gradient(180deg, var(--m-surf-hi), var(--m-surf));' +
          'border: var(--m-frame);' +
          'box-shadow: var(--m-bevel), var(--m-lip-shadow), var(--m-glow-shadow);',
      ],
      ['[data-composer-card]:focus-within', 'border-color: var(--m-brand);'],
      [
        '{composer.primary}',
        'border: var(--m-frame); border-radius: 7px;' +
          'background: linear-gradient(180deg, var(--m-go-1), var(--m-go-2));' +
          'color: var(--m-go-ink);' +
          'box-shadow: inset 0 1px 0 rgba(255, 255, 255, var(--m-gloss)), 0 2px 0 var(--m-ink);',
      ],
      ['@hover {composer.primary}:hover:not(:disabled)', 'filter: brightness(1.08);'],
      [
        '{composer.primary}:active:not(:disabled)',
        'transform: translateY(0); box-shadow: inset 0 1px 0 rgba(255, 255, 255, var(--m-gloss)), 0 0 0 var(--m-ink);',
      ],
      [
        '{composer.add}, {model.trigger}, {permission.trigger}',
        'border-radius: 5px; background: var(--m-slot); box-shadow: var(--m-slot-bevel);',
      ],
      [
        '@hover {composer.add}:hover:not(:disabled), @hover {model.trigger}:hover:not(:disabled), @hover {permission.trigger}:hover:not(:disabled)',
        'background: var(--m-plate-soft-2);',
      ],
      [
        '[data-composer-card] button[aria-haspopup]:not([aria-label^="选择模型"])',
        'border-radius: 5px; padding: 0 7px; height: 26px;' +
          'background: var(--m-slot); box-shadow: var(--m-slot-bevel); color: var(--m-ink-soft);',
      ],
      [
        '@hover [data-composer-card] button[aria-haspopup]:not([aria-label^="选择模型"]):hover',
        'background: var(--m-plate-soft-2); color: var(--m-ink);',
      ],
      [
        '[data-composer-card] button[aria-label^="选择模型"]',
        'border-radius: 5px; border: 1px solid var(--m-ink-3); background: var(--m-surf);' +
          'box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.5); font-weight: 600;',
      ],
      ['{meter.track}', 'background: var(--m-slot); box-shadow: var(--m-slot-bevel);'],
      ['{meter.fill}', 'background: linear-gradient(90deg, var(--m-go-2), var(--m-go-1));'],
      [
        '[data-composer-stat] {statpill.pill}',
        'border: 1px solid var(--m-ink-3); background: var(--m-plate-soft);',
      ],
      [
        '{goal.bar}, [data-testid="todo-panel"], {queue.panel}',
        'border: 2px solid var(--m-ink); border-radius: 6px;' +
          'background: linear-gradient(180deg, var(--m-surf-hi), var(--m-surf));' +
          'box-shadow: var(--m-bevel), 0 2px 0 var(--m-ink-3); color: var(--m-ink);',
      ],

      /* In-conversation panels */
      [
        '[data-team-panel]',
        'border: 1px dashed var(--m-ink-2); border-radius: var(--dsw-radius-lg); background: var(--m-plate-soft);',
      ],
      /* Deliverables: the changed-files card and the presented-files row */
      [
        `${tripleAttributes('[data-changed-files]')}, ${tripleAttributes('[data-presented-files-row]')}`,
        'border: 2px solid var(--m-ink); border-radius: 6px; padding: 8px;' +
          'background: linear-gradient(180deg, var(--m-surf-hi), var(--m-surf));' +
          'box-shadow: var(--m-bevel), 0 2px 0 var(--m-ink-3);',
      ],
      [
        `${tripleAttributes('[data-changed-files]')} li > button`,
        'border: 1px solid var(--m-ink-2); border-radius: 5px; padding: 3px 8px;' +
          'background: var(--m-plate-soft); color: var(--m-ink);',
      ],
      [
        `@hover ${tripleAttributes('[data-changed-files]')} li > button:hover`,
        'background: var(--m-plate-soft-2); border-color: var(--m-ink-2);',
      ],
      [
        tripleAttributes('[data-presented-file]'),
        'border: 1px solid var(--m-ink-2); border-radius: 5px; padding: 4px;' +
          'background: var(--m-plate-soft); box-shadow: var(--m-bevel);',
      ],
      [
        `@hover ${tripleAttributes('[data-presented-file]')}:hover`,
        'background: var(--m-plate-soft-2); border-color: var(--m-ink-2);',
      ],
      [`${tripleAttributes('[data-presented-file]')} button`, 'border-radius: 4px;'],
      [
        `${tripleAttributes('[data-presented-files-row]')} > button[aria-expanded]`,
        'border: 1px solid var(--m-ink-3); border-radius: 999px; background: var(--m-plate-soft);' +
          'box-shadow: var(--m-bevel); color: var(--m-ink-soft); font-weight: 600;',
      ],
      [
        '{approval.card}, {questions.card}, {planreview.card}',
        'border: var(--m-frame); background: var(--m-surf); box-shadow: var(--m-bevel), var(--m-lip-shadow);',
      ],

      /* Menus, tooltips, toasts, dialogs */
      [
        '[data-menu-material]',
        'border: var(--m-frame);' +
          'box-shadow: var(--m-bevel), 0 3px 0 var(--m-ink-3), var(--dsw-elevation-prominent);',
      ],
      [
        '[data-menu-material] button[role="menuitem"]:hover:not(:disabled):not([aria-disabled="true"]), [data-menu-material] button[role="menuitem"]:focus-visible:not(:disabled)',
        'background: var(--m-plate-soft-2); box-shadow: inset 0 0 0 1px var(--m-ink-3);',
      ],
      [
        '[data-menu-material] [data-menu-group-heading]',
        'color: var(--m-brand); font-weight: 700; letter-spacing: 0.04em;',
      ],
      [
        'span[role="tooltip"]',
        'border: 1px solid color-mix(in srgb, var(--dsw-alias-tooltip-label) 28%, transparent); box-shadow: 0 2px 0 rgba(0, 0, 0, 0.25);',
      ],
      [
        '{toast.toast}',
        'border: var(--m-frame); box-shadow: var(--m-bevel), 0 3px 0 var(--m-ink-3), var(--dsw-shadow-lv3);',
      ],
      [
        '{dialog.dialog}',
        'border: var(--m-frame); box-shadow: var(--m-bevel), 0 4px 0 var(--m-ink-3), var(--dsw-elevation-prominent);',
      ],
      [
        '{dialog.header}',
        'background: linear-gradient(180deg, var(--m-plate-1), var(--m-plate-2));' +
          'color: var(--m-plate-ink); border-bottom: var(--m-fw) solid var(--m-ink);',
      ],
      ['{dialog.header} {dialog.close}', 'color: inherit;'],
      ['{dialog.title}', 'font-weight: 700; text-shadow: 0 1px 0 rgba(0, 0, 0, 0.3);'],
      [
        '[data-shortcut-modal="settings"]',
        'border: var(--m-frame); box-shadow: var(--m-bevel), 0 4px 0 var(--m-ink-3), var(--dsw-elevation-prominent);',
      ],
      [
        '[data-shortcut-modal="settings"] nav button[aria-current="true"]',
        'background: linear-gradient(180deg, var(--m-plate-soft-2), var(--m-plate-soft));' +
          'box-shadow: inset 3px 0 0 var(--m-brand); font-weight: 700;',
      ],

      /* Controls */
      [
        '{button.button}{button.primary}',
        'background: linear-gradient(180deg, var(--m-plate-1), var(--m-plate-2));' +
          'border: var(--m-frame); color: var(--m-plate-ink); font-weight: 700;' +
          'box-shadow: var(--m-bevel), var(--m-lip-shadow);',
      ],
      ['@hover {button.button}{button.primary}:hover:not(:disabled)', 'filter: brightness(1.08);'],
      [
        '{button.button}{button.primary}:active:not(:disabled)',
        'transform: translateY(calc(var(--m-lip) - 1px)); box-shadow: var(--m-bevel), 0 1px 0 var(--m-ink);',
      ],
      [
        '{button.button}{button.outline}',
        'border: var(--m-frame); background: linear-gradient(180deg, var(--m-surf-hi), var(--m-surf));' +
          'box-shadow: var(--m-bevel), 0 2px 0 var(--m-ink-3);',
      ],
      [
        '@hover {button.button}{button.ghost}:hover:not(:disabled), @hover {button.button}{button.toolbar}:hover:not(:disabled)',
        'background: var(--m-plate-soft);',
      ],
      [
        '{input.wrap}',
        'border: 1px solid var(--m-ink-2); background: var(--m-slot); box-shadow: var(--m-slot-bevel);',
      ],
      [
        '{input.wrap}:focus-within',
        'border-color: var(--m-brand); box-shadow: var(--m-slot-bevel), 0 0 0 2px color-mix(in srgb, var(--m-brand) 22%, transparent);',
      ],
      ['button[role="switch"]', 'border: 1px solid var(--m-ink-2);'],
      [
        'button[role="switch"][aria-checked="true"]',
        'background: linear-gradient(180deg, var(--m-plate-1), var(--m-plate-2));',
      ],
      ['{switch.thumb}', 'box-shadow: 0 1px 0 var(--m-ink-3);'],

      /* Right sidebar */
      [
        '[data-sidebar-right-panel]:not([aria-hidden="true"])',
        'border-left: var(--m-fw) solid var(--m-ink-2);',
      ],
      ['[data-dockkit-tab][aria-selected="true"]', 'color: var(--m-brand); font-weight: 700;'],
    ]

    /** Repeat every attribute selector in a template three times, so a rule
     * built from stable hooks outranks a single-class rule from the client
     * whatever the source order. */
    function tripleAttributes(template) {
      return template.replace(/\[[a-z-]+(?:="[^"]*")?\]/g, (selector) => selector.repeat(3))
    }

    /**
     * Glass panels for the frame-wide backdrop. `blur` is false in the
     * performance mode, where the panels are plain translucent fills.
     * @param blur - whether the panels blur what is behind them.
     * @returns skin rules.
     */
    function backdropRules(blur) {
      const glass = blur
        ? ' -webkit-backdrop-filter: blur(var(--m-blur)) saturate(1.12);' +
          ' backdrop-filter: blur(var(--m-blur)) saturate(1.12);'
        : ''
      return [
        [
          tripleAttributes(
            '[data-slot="root"], [data-slot="main"], [data-slot="main.conversation"], [data-slot="conversation.view"], [data-slot="conversation.session"], [data-slot="rightbar"]',
          ),
          'background: transparent;',
        ],
        [tripleAttributes('[data-slot="sidebar"]'), `background: var(--m-glass-sidebar);${glass}`],
        ...(blur
          ? [
              [
                `${tripleAttributes('[data-slot="sidebar"]')} > div`,
                '-webkit-backdrop-filter: blur(var(--m-blur)) saturate(1.1);' +
                  ' backdrop-filter: blur(var(--m-blur)) saturate(1.1);',
              ],
            ]
          : []),
        [
          tripleAttributes('[data-conversation-scroll]'),
          `background: var(--m-glass-flow);${glass}`,
        ],
        [
          tripleAttributes('[data-composer-card]'),
          `background: linear-gradient(180deg, var(--m-glass-card-hi), var(--m-glass-card));${glass}`,
        ],
        ['{conversation.header}', `background: var(--m-glass-header);${glass}`],
        [
          tripleAttributes('[data-sidebar-right-panel]:not([aria-hidden="true"])'),
          `background: var(--m-glass-sidebar);${glass}`,
        ],
      ]
    }

    /** Classic window frames: the nine-slice frame art on dialogs and cards. */
    const FRAME_RULES = [
      [
        `{dialog.dialog}, ${tripleAttributes('[data-shortcut-modal="settings"]')}`,
        'border: 12px solid transparent;' +
          'border-image: var(--m-frame-art) 6 / 12px / 0 round;' +
          'border-radius: 0;' +
          'box-shadow: 0 6px 0 var(--m-ink-3), var(--dsw-elevation-prominent);' +
          'image-rendering: pixelated;',
      ],
      [
        '{approval.card}, {questions.card}, {planreview.card}',
        'border: 6px solid transparent;' +
          'border-image: var(--m-frame-art) 6 / 6px / 0 round;' +
          'border-radius: 0;' +
          'image-rendering: pixelated;',
      ],
      [
        '{dialog.header}',
        'box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45), inset 0 -2px 0 rgba(0, 0, 0, 0.28);',
      ],
    ]

    /** Physical press feedback and the warm gold highlight on the controls
     * that send, switch and switch tabs. */
    const PRESS_RULES = [
      ['{composer.primary}:active:not(:disabled)', 'transform: translateY(1px);'],
      ['{button.button}:active:not(:disabled)', 'transform: translateY(1px);'],
      ['button[role="switch"]:active', 'transform: translateY(1px);'],
      ['button[role="switch"]:active {switch.thumb}', 'transform: scale(0.9);'],
      [
        `${tripleAttributes('[data-conversation-tabs]')} button[role="tab"]:active`,
        'transform: translateY(1px);',
      ],
      [
        '@hover {composer.primary}:hover:not(:disabled), @hover {button.button}:hover:not(:disabled), @hover button[role="switch"]:hover, @hover [data-conversation-tabs] button[role="tab"]:hover',
        'outline: 2px solid var(--m-gold); outline-offset: 1px;',
      ],
    ]

    /** Room for the companions: the conversation keeps a gutter at its end so
     * the last row never hides behind a standing sprite, and the composer
     * sheds its corner ornament. */
    const PET_RULES = [
      [`${tripleAttributes('[data-slot="conversation.view"]')} > *`, 'padding-bottom: 124px;'],
      [`${tripleAttributes('[data-composer-card]')}::before`, 'content: none;'],
      // On the blank-session screen the workspace and preset chips sit right
      // above the composer, so the composer takes a top band for the sprites.
      ['{composer.hero}', 'padding-top: 66px;'],
    ]

    /** Compose the whole skin sheet for one scene. `dropped`, when given,
     * collects the rule templates this page could not resolve. `options`
     * selects the optional layers: the glass panels of the frame-wide
     * backdrop, the classic window frames, and the assistant avatar. */
    function composeSkin(scene, classOf, dropped, options = {}) {
      const lines = [`/* ${PACKAGE_ID} component skin: ${scene.id} */`]
      for (const mode of ['light', 'dark']) {
        const declarations = Object.entries(skinVariables(scene, mode, options.blur !== false))
          .map(([name, value]) => `${name}: ${value};`)
          .join(' ')
        lines.push(`${mode === 'light' ? 'body' : 'body[data-ds-dark-theme]'} { ${declarations} }`)
      }
      const rules = [...SKIN_RULES, ...PRESS_RULES]
      if (options.backdrop) rules.push(...backdropRules(options.blur !== false))
      if (options.frames) rules.push(...FRAME_RULES)
      if (options.pets) rules.push(...PET_RULES)
      for (const [template, declarations] of rules) {
        const plain = []
        const hover = []
        for (const part of template.split(',').map((entry) => entry.trim())) {
          const isHover = part.startsWith('@hover ')
          const selector = resolveSelector(isHover ? part.slice(7) : part, classOf)
          if (selector === undefined) dropped?.push(part)
          else (isHover ? hover : plain).push(selector)
        }
        if (plain.length > 0) lines.push(`${plain.join(', ')} { ${declarations} }`)
        if (hover.length > 0) {
          lines.push(`@media (hover: hover) { ${hover.join(', ')} { ${declarations} } }`)
        }
      }
      return lines.join('\n')
    }

    /* ------------------------------------------------------------------ *
     * Backdrop sheet
     *
     * Two stylesheets: one carries the wallpaper image (rewritten only when
     * the picture changes), the other the tunables and the fixed layers
     * behind the app — the wallpaper with its scrim, and the particle
     * sheets. Nothing is appended to the document body.
     * ------------------------------------------------------------------ */

    /** The scene with its accent roles re-derived from a custom backdrop. */
    function withStats(scene, stats) {
      return stats
        ? {
            ...scene,
            light: deriveRoles(scene.light, stats, 'light'),
            dark: deriveRoles(scene.dark, stats, 'dark'),
          }
        : scene
    }

    /** What the active custom backdrop is made of; null for a preset backdrop. */
    let backdropStats = null
    const statsListeners = new Set()

    function setBackdropStats(next) {
      if ((next?.key ?? null) === (backdropStats?.key ?? null)) return
      backdropStats = next
      for (const listener of statsListeners) listener()
    }

    function subscribeStats(listener) {
      statsListeners.add(listener)
      return () => statsListeners.delete(listener)
    }

    function useBackdropStats() {
      return React.useSyncExternalStore(
        subscribeStats,
        () => backdropStats,
        () => backdropStats,
      )
    }

    /** The wallpaper image variable; emitted only when the picture changes. */
    function wallpaperCss(url, scene) {
      return `/* ${PACKAGE_ID} wallpaper */\nbody { --m-wallpaper: url("${url}"); --m-wall-pos: ${scene.frame.position}; }`
    }

    /**
     * Tunables, scrim, glass variables and the fixed layers behind the app.
     * @param state - the current preference.
     * @param scene - the active scene package.
     * @param stats - summary the palette follows (a custom backdrop), or null.
     * @param analysis - summary of the active backdrop, or null; sets the
     *   opacity floors that keep text readable over it.
     * @param tile - particle sheet data URL, or null.
     * @returns one stylesheet.
     */
    function backdropCss(state, scene, stats, analysis, tile) {
      const light = withStats(scene, stats).light
      const dark = withStats(scene, stats).dark
      const day = glassFloors(light, analysis)
      const night = glassFloors(dark, analysis)
      const lines = [
        `/* ${PACKAGE_ID} backdrop: ${scene.id} */`,
        `body { --m-blur: ${state.lite ? 0 : state.blur}px; --m-glass: ${state.glass}; --m-scrim: ${state.scrim};` +
          ` --m-bright: ${state.bright}; --m-zoom: 1.05;` +
          ` --m-floor: ${day.flow}; --m-floor-soft: ${day.soft};` +
          ` --m-scrim-ink: ${light.shadow};` +
          ` --m-sidebar-alpha: max(calc(var(--m-glass) * 0.86), var(--m-floor-soft));` +
          ` --m-glass-sidebar: color-mix(in srgb, ${light.sidebar} calc(var(--m-sidebar-alpha) * 100%), transparent);` +
          ` --m-flow-alpha: max(var(--m-glass), var(--m-floor));` +
          ` --m-glass-flow: color-mix(in srgb, var(--dsw-alias-bg-layer-1) calc(var(--m-flow-alpha) * 100%), transparent);` +
          ` --m-glass-card: color-mix(in srgb, var(--dsw-alias-bg-layer-1) calc(max(var(--m-glass), 0.9) * 100%), transparent);` +
          ` --m-glass-card-hi: color-mix(in srgb, var(--dsw-alias-bg-layer-1) calc(min(1, max(var(--m-glass), 0.9) + 0.05) * 100%), transparent);` +
          ` --m-glass-header: color-mix(in srgb, var(--dsw-alias-bg-layer-1) calc(min(1, var(--m-glass) + 0.06) * 100%), transparent);` +
          ` --m-scrim-edge: color-mix(in srgb, var(--m-scrim-ink) calc(var(--m-scrim) * 100%), transparent);` +
          ` --m-scrim-top: color-mix(in srgb, var(--m-scrim-ink) calc(var(--m-scrim) * 70%), transparent);` +
          ` --m-scrim-bottom: color-mix(in srgb, var(--m-scrim-ink) calc(var(--m-scrim) * 115%), transparent);` +
          ` --m-wall-bright: var(--m-bright); --m-wall-sat: 1;` +
          ` --m-particles: ${tile ? `url("${tile}")` : 'none'}; }`,
        `body[data-ds-dark-theme] { --m-scrim-ink: #000000; --m-wall-bright: calc(var(--m-bright) * 0.62); --m-wall-sat: 0.9;` +
          ` --m-floor: ${night.flow}; --m-floor-soft: ${night.soft};` +
          ` --m-glass-sidebar: color-mix(in srgb, ${dark.sidebar} calc(var(--m-sidebar-alpha) * 100%), transparent); }`,
      ]
      if (state.backdrop !== 'frame') return lines.join('\n')
      lines.push(
        `:root { background: ${light.bg}; }`,
        `:root:has(body[data-ds-dark-theme]) { background: ${dark.bg}; }`,
        `body::before { content: ""; position: fixed; inset: -4%; z-index: -3; pointer-events: none;` +
          ` background: linear-gradient(180deg, var(--m-scrim-top) 0%, transparent 24%, transparent 62%, var(--m-scrim-bottom) 100%),` +
          ` radial-gradient(125% 100% at 50% 42%, transparent 48%, var(--m-scrim-edge) 100%),` +
          ` var(--m-wallpaper, none) var(--m-wall-pos, center) / cover no-repeat;` +
          ` filter: saturate(var(--m-wall-sat)) brightness(var(--m-wall-bright));` +
          ` transform: translate3d(var(--m-px, 0px), var(--m-py, 0px), 0); scale: var(--m-zoom);` +
          ` will-change: transform, scale; }`,
      )
      if (state.breathe && !state.lite) {
        lines.push(
          '@media (prefers-reduced-motion: no-preference) { body::before { animation: maple-breathe 38s ease-in-out infinite alternate; } }',
          '@keyframes maple-breathe { to { scale: calc(var(--m-zoom) + 0.05); } }',
        )
      }
      if (state.particles && !state.lite && tile) {
        lines.push(
          '@media (prefers-reduced-motion: no-preference) {' +
            ' html::before { content: ""; position: fixed; inset: -320px; z-index: -2; pointer-events: none;' +
            ' background: var(--m-particles) 0 0 / 320px 320px repeat; opacity: 0.8;' +
            ' animation: maple-drift 48s linear infinite; will-change: transform; }' +
            ' body::after { content: ""; position: fixed; inset: -520px; z-index: -1; pointer-events: none;' +
            ' background: var(--m-particles) 0 0 / 520px 520px repeat; opacity: 0.5;' +
            ' animation: maple-drift-near 30s linear infinite; will-change: transform; } }',
          '@keyframes maple-drift { to { transform: translate3d(-320px, 320px, 0); } }',
          '@keyframes maple-drift-near { to { transform: translate3d(-520px, 520px, 0); } }',
        )
      }
      return lines.join('\n')
    }

    /* ------------------------------------------------------------------ *
     * Locale
     * ------------------------------------------------------------------ */

    const en = {
      'settings.nav': 'Maple Story Theme',
      'settings.title': 'Maple Story Theme',
      'settings.description':
        'A Maple Story theme for the DSH Web client. Eleven scene presets — six wallpapers and five classic towns — each bring a backdrop from your collection, a matching palette and a matching component style, so one click restyles the whole page. Light, dark, or system still follows Appearance.',
      'settings.theme': 'Scene presets',
      'settings.themeHint':
        "A preset switches its backdrop, palette and component geometry together. Choosing a scene's own picture below switches to that scene; any other image keeps the preset's surfaces and lets the colors follow the picture.",
      'settings.sceneGroup.wallpaper': 'Wallpaper scenes',
      'settings.sceneGroup.town': 'Classic towns',
      'settings.theme.henesys': 'Henesys sundial',
      'settings.theme.ellinia': 'Ellinia ember night',
      'settings.theme.blackmage': 'Black Heaven gold',
      'settings.theme.kerning': 'Kerning neon rain',
      'settings.theme.elnath': 'El Nath aurora',
      'settings.theme.sakura': 'Sakura shrine road',
      'settings.theme.town-henesys': 'Henesys — sunlit greens',
      'settings.theme.town-ellinia': 'Ellinia — deep grove violet',
      'settings.theme.town-orbis': 'Orbis — gilded clouds',
      'settings.theme.town-ludibrium': 'Ludibrium — toy-block blue',
      'settings.theme.town-time': 'Temple of Time — old starlight',
      'settings.sceneTagline.henesys': 'Parchment, orange roofs and noon light',
      'settings.sceneTagline.ellinia': 'Violet canopy, campfire and fireflies',
      'settings.sceneTagline.blackmage': 'Ink black, gold leaf and moonlight',
      'settings.sceneTagline.kerning': 'Neon signs over the back streets',
      'settings.sceneTagline.elnath': 'Frozen tundra under an aurora',
      'settings.sceneTagline.sakura': 'Blossom haze on the shrine road',
      'settings.sceneTagline.town-henesys': 'Warm sun over grass and timber',
      'settings.sceneTagline.town-ellinia': 'Violet hush under the great trees',
      'settings.sceneTagline.town-orbis': 'White towers and gold leaf above the clouds',
      'settings.sceneTagline.town-ludibrium': 'Bright blocks, clockwork and balloons',
      'settings.sceneTagline.town-time': 'Indigo stone under a clockwork sky',
      'settings.sceneStyle.henesys': 'Bevel · chunky',
      'settings.sceneStyle.ellinia': 'Scoop · airy',
      'settings.sceneStyle.blackmage': 'Notch · hairline',
      'settings.sceneStyle.kerning': 'Round · neon rim',
      'settings.sceneStyle.elnath': 'Round · frost',
      'settings.sceneStyle.sakura': 'Round · soft',
      'settings.sceneStyle.town-henesys': 'Round · timber',
      'settings.sceneStyle.town-ellinia': 'Scoop · moss',
      'settings.sceneStyle.town-orbis': 'Bevel · gilt',
      'settings.sceneStyle.town-ludibrium': 'Round · toy',
      'settings.sceneStyle.town-time': 'Notch · bronze',
      'settings.sceneLinked': 'Preset backdrop',
      'settings.sceneCustom': 'Custom backdrop',
      'settings.sceneRestore': 'Use the preset backdrop',
      'settings.sceneMissing':
        'The preset backdrop is not in the collection; colors and component styles still apply.',
      'settings.palette': 'Components and palette',
      'settings.paletteHint':
        'Buttons, inputs and cards rendered from the same scene roles in both modes.',
      'settings.mode.light': 'Light',
      'settings.mode.dark': 'Dark',
      'swatch.base': 'Background',
      'swatch.surface': 'Surface',
      'swatch.maple': 'Maple orange',
      'swatch.leaf': 'Leaf green',
      'swatch.gold': 'Gold',
      'swatch.berry': 'Berry red',
      'settings.backdrop': 'Backdrop and glass',
      'settings.backdropMode': 'Backdrop reach',
      'settings.backdrop.frame': 'Whole window',
      'settings.backdrop.hero': 'Blank session only',
      'settings.backdrop.off': 'Off',
      'settings.backdropOffHint':
        'The backdrop is off, so these four change nothing until it is back on.',
      'settings.paletteFollow': 'Colors follow the backdrop',
      'settings.paletteFollowHint':
        'A custom backdrop sets the accent, highlight, bubble and scrollbar colors; a preset keeps its own palette.',
      'settings.parallax': 'Mouse parallax',
      'settings.parallaxHint': 'The backdrop leans a few pixels against the pointer.',
      'settings.breathe': 'Slow breathing zoom',
      'settings.breatheHint': 'The backdrop swells and settles over about forty seconds.',
      'settings.particles': 'Falling particles',
      'settings.particlesHint': 'Leaves, snow, petals or sparks, matching the scene.',
      'settings.lite': 'Performance mode',
      'settings.liteHint':
        'Turns off the live blur, parallax and particles. Panels stay translucent.',
      'settings.derived': 'Colors sampled from this backdrop',
      'settings.layers': 'Layers',
      'settings.enable': 'Use the Maple Story palette',
      'settings.enableHint': 'Turns every Maple Story layer on or off without removing the plugin.',
      'settings.artwork': 'Show character artwork',
      'settings.artworkHint':
        'Draws the selected character as the sidebar logo and new-session mark.',
      'settings.pixel': 'Scene component styling',
      'settings.pixelHint':
        "Applies the preset's corner treatment, radius scale, scrollbar gauge and shadow depth to panels, buttons and menus.",
      'settings.skin': 'Deep component skin',
      'settings.skinHint':
        'Frames the sidebar rows, chat bubble, tool rows, code blocks, composer, menus and dialogs like the game windows, and turns the panels into glass over the backdrop. Turn off for palette and geometry only.',
      'settings.frames': 'Classic window frames',
      'settings.framesHint':
        'Frames dialogs, cards and this page like the game windows. Needs the component skin.',
      'settings.hud': 'HP / EXP status bars',
      'settings.hudHint':
        'Context left under the composer, plus the session ledger: level, turns and steps, tokens spent and the cached share.',
      'settings.pets': 'Companions on the composer',
      'settings.petsHint':
        'The hero stands on the composer; chosen monsters patrol its edge and react while you chat.',
      'settings.avatar': 'Hero beside your messages',
      'settings.avatarHint': 'Shows the chosen hero sprite next to each message you send.',
      'settings.collection': 'Local collection',
      'settings.collectionHint':
        'Pick a sprite for the hero or for a pet slot. Sprites and maps are read from ~/MapleStory_Collection and stay on this machine.',
      'settings.collectionBackdropHint':
        'Pick a map or wallpaper. It applies to the page at once; the preview shows the glass, scrim and colors.',
      'settings.collectionMissing': 'Collection not found at ~/MapleStory_Collection.',
      'settings.collectionError': 'Could not read the collection.',
      'settings.collectionRetry': 'Retry',
      'settings.collectionCurrent': 'Current',
      'settings.collectionStatusLoading': 'loading…',
      'settings.collectionStatusReady': 'ready',
      'settings.collectionStatusError': 'failed:',
      'settings.collectionRetryImage': 'Retry image',
      'settings.collectionBuiltInCurrent': 'Built-in character',
      'settings.collectionLoading': 'Loading the collection…',
      'settings.collection.monsters': 'Monsters',
      'settings.collection.bosses': 'Bosses',
      'settings.collection.heroes': 'Heroes',
      'settings.collection.stills': 'Stills',
      'settings.collection.maps': 'Maps',
      'settings.collection.wallpapers': 'Wallpapers',
      'settings.collectionBuiltIn': 'Built-in',
      'settings.collectionNoBackdrop': 'No backdrop',
      'settings.collectionCopyright':
        'MapleStory artwork © Nexon. Personal fan use only; not redistributed with this plugin.',
      'settings.search': 'Search the collection',
      'settings.searchEmpty': 'Nothing matches that search.',
      'settings.slot': 'Assign to',
      'settings.slot.hero': 'Hero',
      'settings.slot.m0': 'Pet 1',
      'settings.slot.m1': 'Pet 2',
      'settings.slot.none': 'None',
      'settings.inspectorHint':
        'Point at a sprite to see it at pixel scale with its size and frame count.',
      'settings.frameCount': 'frames',
      'settings.livePreview': 'Preview of the page with this backdrop',
      'settings.blur': 'Wallpaper blur',
      'settings.scrim': 'Scrim strength',
      'settings.glass': 'Panel opacity',
      'settings.bright': 'Wallpaper brightness',
      'settings.cast': 'Built-in cast',
      'settings.castHint':
        'Fallback characters used when the collection is unavailable or no collection asset is chosen.',
      'settings.castShuffle': 'Surprise me',
      'cast.orange-mushroom': 'Orange mushroom',
      'cast.green-slime': 'Green slime',
      'cast.blue-snail': 'Blue snail',
      'cast.piglet': 'Piglet',
      'cast.stump': 'Stump',
      'cast.swordsman': 'Swordsman',
      'cast.magician': 'Magician',
      'cast.bowman': 'Bowman',
      'cast.rogue': 'Rogue',
      'cast.pirate': 'Pirate',
      'settings.reset': 'Restore defaults',
      'settings.stored': 'Preferences are stored in this browser.',
      'settings.notStored': 'This browser is not storing preferences; changes last for this page.',
      'settings.disabledNote': 'The palette is off. Turn it back on here whenever you like.',
      'hud.label': 'Session status',
      'hud.hp': 'HP',
      'hud.exp': 'EXP',
      'hud.unknown': '—',
      'hud.level': 'Lv.{level}',
      'hud.turnStep': 'Turn {turns} · Step {steps}',
      'hud.tokenTotal': '{value} tok',
      'hud.turnNow': '{steps} steps',
      'hud.cacheRate': '{percent}%',
      'hud.speed': '{value} tok/s',
      'hud.hpHint': 'Context left — click for what fills it',
      'hud.hpAria':
        'Context left: {percent}%, about {used} of {window} tokens. Open the breakdown.',
      'hud.hpUnknown': 'Context usage is not reported yet',
      'hud.expHint': 'Turns so far; the bar fills with this turn’s steps — click for the ledger',
      'hud.expUnknown': 'The session has no completed step yet',
      'hud.expAria': 'Level {level}: {steps} steps into this turn. Open the session ledger.',
      'hud.ledgerTitle': 'Session ledger',
      'hud.rowTurnStep': 'Turns · steps',
      'hud.rowTurnNow': 'This turn',
      'hud.rowTokens': 'Tokens spent',
      'hud.rowCache': 'Cache hit',
      'hud.rowSpeed': 'Decode speed',
      'hud.contextTitle': 'Context used',
      'hud.contextAria': '{percent}% of the context window used',
      'hud.contextFigure': '~{used} / {window}',
      'hud.contextSystem': 'System prompt',
      'hud.contextTools': 'Tool definitions',
      'hud.contextMessages': 'Messages',
      'hud.contextUnknown': 'The composition is not reported yet',
      'pet.hero': 'Hero companion',
      'pet.monster': 'Pet',
    }

    const zh = {
      'settings.nav': '冒险岛主题',
      'settings.title': '冒险岛主题',
      'settings.description':
        '为 DSH Web 客户端准备的冒险岛主题。十一套场景预设（六套壁纸、五座经典主城）各自带一张本地背景、配套配色与组件样式，切一套就换整个界面；明暗仍跟随「通用 → 外观」。',
      'settings.theme': '场景预设',
      'settings.themeHint':
        '每套预设会同时切换背景、配色和组件样式。在下面素材库选中某套预设自己的图片会切到那套场景；其他图片保留预设的底色，色调跟随图片。',
      'settings.sceneGroup.wallpaper': '壁纸场景',
      'settings.sceneGroup.town': '经典主城',
      'settings.theme.henesys': '射手村暖阳',
      'settings.theme.ellinia': '魔法密林篝火',
      'settings.theme.blackmage': '黑色天堂暗金',
      'settings.theme.kerning': '废弃都市霓虹',
      'settings.theme.elnath': '冰封雪原极光',
      'settings.theme.sakura': '樱花神社山道',
      'settings.theme.town-henesys': '射手村 · 暖阳草木绿',
      'settings.theme.town-ellinia': '魔法密林 · 幽邃秘境紫',
      'settings.theme.town-orbis': '天空之城 · 云端鎏金白',
      'settings.theme.town-ludibrium': '玩具城 · 明快积木蓝',
      'settings.theme.town-time': '时间神殿 · 复古星夜蓝',
      'settings.sceneTagline.henesys': '羊皮纸、橙瓦与正午阳光',
      'settings.sceneTagline.ellinia': '紫色树冠、篝火与萤火',
      'settings.sceneTagline.blackmage': '墨黑、金箔与月光',
      'settings.sceneTagline.kerning': '后巷招牌上的霓虹雨',
      'settings.sceneTagline.elnath': '极光下的冰封雪原',
      'settings.sceneTagline.sakura': '神社山道的樱花薄雾',
      'settings.sceneTagline.town-henesys': '草木与木屋上的暖阳',
      'settings.sceneTagline.town-ellinia': '巨树之下的紫色幽静',
      'settings.sceneTagline.town-orbis': '云层之上的白塔与金箔',
      'settings.sceneTagline.town-ludibrium': '积木、发条与气球',
      'settings.sceneTagline.town-time': '发条天空下的靛蓝石殿',
      'settings.sceneStyle.henesys': '斜切 · 厚边',
      'settings.sceneStyle.ellinia': '叶形切角 · 轻盈',
      'settings.sceneStyle.blackmage': '锐角 · 细金线',
      'settings.sceneStyle.kerning': '圆角 · 霓虹冷光',
      'settings.sceneStyle.elnath': '圆角 · 霜面',
      'settings.sceneStyle.sakura': '大圆角 · 柔雾',
      'settings.sceneStyle.town-henesys': '圆角 · 木纹',
      'settings.sceneStyle.town-ellinia': '叶形切角 · 苔色',
      'settings.sceneStyle.town-orbis': '斜切 · 鎏金',
      'settings.sceneStyle.town-ludibrium': '圆角 · 积木',
      'settings.sceneStyle.town-time': '锐角 · 古铜',
      'settings.sceneLinked': '预设背景',
      'settings.sceneCustom': '自定义背景',
      'settings.sceneRestore': '换回预设背景',
      'settings.sceneMissing': '素材库里没有这张预设背景；配色与组件样式仍然生效。',
      'settings.palette': '组件与配色预览',
      'settings.paletteHint': '用同一组场景角色在明暗两种模式下渲染按钮、输入框与卡片。',
      'settings.mode.light': '浅色',
      'settings.mode.dark': '深色',
      'swatch.base': '背景',
      'swatch.surface': '面板',
      'swatch.maple': '枫叶橙',
      'swatch.leaf': '叶绿',
      'swatch.gold': '金黄',
      'swatch.berry': '浆果红',
      'settings.backdrop': '背景与玻璃',
      'settings.backdropMode': '背景范围',
      'settings.backdrop.frame': '整个窗口',
      'settings.backdrop.hero': '仅空白新会话页',
      'settings.backdrop.off': '关闭',
      'settings.backdropOffHint': '背景已关闭，重新开启后这四项才会生效。',
      'settings.paletteFollow': '色调跟随壁纸',
      'settings.paletteFollowHint':
        '自定义背景会决定强调色、高亮边框、用户气泡和滚动条颜色；预设背景保留自己的配色。',
      'settings.parallax': '鼠标视差',
      'settings.parallaxHint': '背景随指针反向偏移几个像素。',
      'settings.breathe': '缓慢呼吸缩放',
      'settings.breatheHint': '背景大约每四十秒起伏一次。',
      'settings.particles': '飘落粒子',
      'settings.particlesHint': '按场景飘落枫叶、雪花、花瓣或光点。',
      'settings.lite': '性能模式',
      'settings.liteHint': '关闭实时模糊、视差和粒子，面板仍保持半透明。',
      'settings.derived': '从这张背景取出的颜色',
      'settings.layers': '图层开关',
      'settings.enable': '使用冒险岛配色',
      'settings.enableHint': '开启或关闭所有冒险岛效果，无需卸载插件。',
      'settings.artwork': '显示角色装饰',
      'settings.artworkHint': '把选中的角色显示为侧边栏标志与新会话页标记。',
      'settings.pixel': '游戏化组件样式',
      'settings.pixelHint': '按当前预设设置面板切角、圆角大小、滚动条粗细与阴影层次。',
      'settings.skin': '深度组件皮肤',
      'settings.skinHint':
        '给侧边栏会话行、对话气泡、工具行、代码块、输入框、菜单与对话框加上游戏窗口式的边框、标题条与高光，并让面板在背景上变成玻璃；关闭后只保留配色与几何样式。',
      'settings.frames': '经典窗口边框',
      'settings.framesHint': '给对话框、卡片和本页套上游戏窗口的边框；需要开启深度组件皮肤。',
      'settings.hud': 'HP / EXP 状态槽',
      'settings.hudHint': 'HP 是上下文剩余，EXP 是会话轮数；点开各自弹出详情卡片。',
      'settings.pets': '输入框上的陪伴精灵',
      'settings.petsHint': '英雄站在输入框上，选中的怪物沿边框巡逻，并在对话时做出反应。',
      'settings.avatar': '英雄作为消息头像',
      'settings.avatarHint': '在你自己发出的每条消息旁显示选中的英雄精灵。',
      'settings.collection': '本地素材库',
      'settings.collectionHint':
        '为英雄或宠物槽位挑选精灵。精灵与地图从 ~/MapleStory_Collection 读取，仅保留在本机。',
      'settings.collectionBackdropHint':
        '选择地图或壁纸，会立即应用到页面；右侧预览显示玻璃、遮罩和色调。',
      'settings.collectionMissing': '未找到 ~/MapleStory_Collection。',
      'settings.collectionError': '无法读取素材库。',
      'settings.collectionRetry': '重试',
      'settings.collectionCurrent': '当前',
      'settings.collectionStatusLoading': '加载中…',
      'settings.collectionStatusReady': '已加载',
      'settings.collectionStatusError': '加载失败：',
      'settings.collectionRetryImage': '重试图片',
      'settings.collectionBuiltInCurrent': '内置角色',
      'settings.collectionLoading': '正在载入素材库…',
      'settings.collection.monsters': '怪物',
      'settings.collection.bosses': 'BOSS',
      'settings.collection.heroes': '英雄',
      'settings.collection.stills': '静态图',
      'settings.collection.maps': '地图',
      'settings.collection.wallpapers': '壁纸',
      'settings.collectionBuiltIn': '内置',
      'settings.collectionNoBackdrop': '无背景',
      'settings.collectionCopyright':
        '冒险岛素材版权归 Nexon 所有，仅供个人同人使用，不随本插件分发。',
      'settings.search': '搜索素材',
      'settings.searchEmpty': '没有匹配的素材。',
      'settings.slot': '分配到',
      'settings.slot.hero': '英雄',
      'settings.slot.m0': '宠物 1',
      'settings.slot.m1': '宠物 2',
      'settings.slot.none': '无',
      'settings.inspectorHint': '指向某个精灵即可按像素比例查看，并显示尺寸与帧数。',
      'settings.frameCount': '帧',
      'settings.livePreview': '使用这张背景时的页面预览',
      'settings.blur': '壁纸模糊度',
      'settings.scrim': '背景遮罩浓度',
      'settings.glass': '界面透明度',
      'settings.bright': '壁纸亮度',
      'settings.cast': '内置角色',
      'settings.castHint': '素材库不可用或未选择素材时使用的内置角色。',
      'settings.castShuffle': '随机选一个',
      'cast.orange-mushroom': '橙蘑菇',
      'cast.green-slime': '绿水灵',
      'cast.blue-snail': '蓝蜗牛',
      'cast.piglet': '小猪',
      'cast.stump': '树桩怪',
      'cast.swordsman': '剑士',
      'cast.magician': '法师',
      'cast.bowman': '弓箭手',
      'cast.rogue': '飞侠',
      'cast.pirate': '海盗',
      'settings.reset': '恢复默认',
      'settings.stored': '偏好保存在当前浏览器中。',
      'settings.notStored': '当前浏览器无法保存偏好，修改仅在本次页面生效。',
      'settings.disabledNote': '配色已关闭，可随时在这里重新开启。',
      'hud.label': '会话状态',
      'hud.hp': 'HP',
      'hud.exp': 'EXP',
      'hud.unknown': '—',
      'hud.level': 'Lv.{level}',
      'hud.turnStep': '{turns} 轮 · {steps} 步',
      'hud.tokenTotal': '{value} tok',
      'hud.turnNow': '{steps} 步',
      'hud.cacheRate': '{percent}%',
      'hud.speed': '{value} tok/s',
      'hud.hpHint': '上下文剩余，点击查看占用明细',
      'hud.hpAria': '上下文剩余 {percent}%，约 {used} / {window} token。打开占用明细。',
      'hud.hpUnknown': '尚未报告上下文用量',
      'hud.expHint': '本次会话的轮数；进度条随本轮步骤推进，点击查看会话账本',
      'hud.expUnknown': '本次会话还没有完成的步骤',
      'hud.expAria': '等级 {level}：本轮已 {steps} 步。打开会话账本。',
      'hud.ledgerTitle': '会话账本',
      'hud.rowTurnStep': '轮次 · 步数',
      'hud.rowTurnNow': '本轮',
      'hud.rowTokens': '总 token',
      'hud.rowCache': '缓存命中',
      'hud.rowSpeed': '解码速度',
      'hud.contextTitle': '上下文已用',
      'hud.contextAria': '上下文已用 {percent}%',
      'hud.contextFigure': '~{used} / {window}',
      'hud.contextSystem': '系统提示词',
      'hud.contextTools': '工具定义',
      'hud.contextMessages': '对话消息',
      'hud.contextUnknown': '尚未报告上下文构成',
      'pet.hero': '英雄伙伴',
      'pet.monster': '宠物',
    }

    /* ------------------------------------------------------------------ *
     * Preference store
     * ------------------------------------------------------------------ */

    /** How far a backdrop reaches: the whole frame, the blank home only, or nowhere. */
    const BACKDROPS = Object.freeze(['frame', 'hero', 'off'])

    /** Keys written to storage; everything in the preference is persisted. */
    const PERSISTED_KEYS = Object.freeze([
      'enabled',
      'artwork',
      'pixel',
      'skin',
      'mascot',
      'mascotAsset',
      'sceneryAsset',
      'wallpaperLinked',
      'theme',
      'backdrop',
      'blur',
      'glass',
      'scrim',
      'bright',
      'parallax',
      'breathe',
      'particles',
      'lite',
      'paletteFollow',
      'frames',
      'hud',
      'pets',
      'monsters',
      'avatar',
    ])

    const DEFAULT_STATE = Object.freeze({
      enabled: true,
      artwork: true,
      pixel: true,
      skin: true,
      mascot: 'orange-mushroom',
      mascotAsset: null,
      sceneryAsset: SCENE_FALLBACK.wallpaper,
      wallpaperLinked: true,
      theme: SCENE_FALLBACK.id,
      // Backdrop and glass
      backdrop: 'frame',
      blur: 14,
      glass: 0.62,
      scrim: 0.3,
      bright: 1,
      parallax: true,
      breathe: false,
      particles: true,
      lite: false,
      paletteFollow: true,
      // Interface
      frames: true,
      hud: true,
      pets: true,
      monsters: Object.freeze([null, null]),
      avatar: true,
    })

    /** Read the persisted preference, falling back to the defaults. Unknown
     * keys are ignored and missing ones take their default, so a snapshot
     * from any earlier version loads. */
    function readState(storage) {
      const fallback = () => ({ ...DEFAULT_STATE, monsters: [...DEFAULT_STATE.monsters] })
      if (!storage) return fallback()
      try {
        const raw = storage.getItem(STORAGE_KEY)
        if (typeof raw !== 'string' || raw === '') return fallback()
        const parsed = JSON.parse(raw)
        if (!parsed || typeof parsed !== 'object') return fallback()
        const flag = (key) => (typeof parsed[key] === 'boolean' ? parsed[key] : DEFAULT_STATE[key])
        const number = (key, low, high) => {
          const value = parsed[key]
          return typeof value === 'number' && Number.isFinite(value)
            ? Math.max(low, Math.min(high, value))
            : DEFAULT_STATE[key]
        }
        const asset = (value) => (typeof value === 'string' && value !== '' ? value : null)
        const theme =
          typeof parsed.theme === 'string' && Object.hasOwn(SCENE_BY_ID, parsed.theme)
            ? parsed.theme
            : DEFAULT_STATE.theme
        const scenery =
          parsed.sceneryAsset === undefined
            ? DEFAULT_STATE.sceneryAsset
            : asset(parsed.sceneryAsset)
        // Older snapshots predate `wallpaperLinked`: treat a backdrop that is a
        // preset wallpaper (or no backdrop at all) as linked, anything else as a
        // deliberate custom choice.
        const linked =
          typeof parsed.wallpaperLinked === 'boolean'
            ? parsed.wallpaperLinked
            : scenery === null || ALL_SCENES.some((scene) => scene.wallpaper === scenery)
        return {
          enabled: flag('enabled'),
          artwork: flag('artwork'),
          pixel: flag('pixel'),
          skin: flag('skin'),
          mascot:
            typeof parsed.mascot === 'string' && Object.hasOwn(CAST_BY_ID, parsed.mascot)
              ? parsed.mascot
              : DEFAULT_STATE.mascot,
          mascotAsset: asset(parsed.mascotAsset),
          sceneryAsset: scenery,
          wallpaperLinked: linked,
          theme,
          backdrop: BACKDROPS.includes(parsed.backdrop) ? parsed.backdrop : DEFAULT_STATE.backdrop,
          blur: number('blur', 0, 32),
          // 0.78 was the first shipped default; a snapshot that still holds
          // it never chose it, so it moves with the default.
          glass: parsed.glass === 0.78 ? DEFAULT_STATE.glass : number('glass', 0.45, 0.95),
          scrim: number('scrim', 0, 0.8),
          bright: number('bright', 0.4, 1.1),
          parallax: flag('parallax'),
          breathe: flag('breathe'),
          particles: flag('particles'),
          lite: flag('lite'),
          paletteFollow: flag('paletteFollow'),
          frames: flag('frames'),
          hud: flag('hud'),
          pets: flag('pets'),
          monsters: [0, 1].map((index) =>
            asset(Array.isArray(parsed.monsters) ? parsed.monsters[index] : null),
          ),
          avatar: flag('avatar'),
        }
      } catch {
        return fallback()
      }
    }

    /** Persist one preference snapshot; storage failures must not break the UI. */
    function writeState(storage, state) {
      if (!storage) return
      try {
        const snapshot = {}
        for (const key of PERSISTED_KEYS) snapshot[key] = state[key]
        storage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
      } catch {
        // Private mode or a full quota: the palette still applies for this page.
      }
    }

    /** Small external store so the settings page and the artwork read one state. */
    function createStore(initial) {
      let state = { ...initial }
      const listeners = new Set()
      // Arrays (the pet slots) compare by value, so writing the same slots
      // again is not a change.
      const same = (a, b) =>
        Object.is(a, b) ||
        (Array.isArray(a) &&
          Array.isArray(b) &&
          a.length === b.length &&
          a.every((item, index) => Object.is(item, b[index])))
      return {
        get: () => state,
        set(patch) {
          const next = { ...state, ...patch }
          if (Object.keys(next).every((key) => same(next[key], state[key]))) return
          state = next
          for (const listener of listeners) listener()
        },
        subscribe(listener) {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
      }
    }

    /* ------------------------------------------------------------------ *
     * Local collection: manifest and image cache
     * ------------------------------------------------------------------ */

    let collection = Object.freeze({
      status: 'idle',
      available: false,
      categories: [],
      root: undefined,
      error: undefined,
    })
    const collectionListeners = new Set()
    let collectionRequested = false

    function setCollection(next) {
      collection = Object.freeze(next)
      for (const listener of collectionListeners) listener()
    }

    function subscribeCollection(listener) {
      collectionListeners.add(listener)
      return () => collectionListeners.delete(listener)
    }

    function useCollection() {
      return React.useSyncExternalStore(
        subscribeCollection,
        () => collection,
        () => collection,
      )
    }

    function describeError(error) {
      return error instanceof Error ? error.message : String(error)
    }

    /** Fetch the Host's collection manifest once; `retry` re-requests it. */
    function loadCollection(retry) {
      if (typeof fetch !== 'function') return
      if (collectionRequested && retry !== true) return
      if (collection.status === 'loading') return
      collectionRequested = true
      setCollection({
        status: 'loading',
        available: false,
        categories: [],
        root: collection.root,
        error: undefined,
      })
      fetch(MANIFEST_ROUTE, { credentials: 'same-origin' })
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          return response.json()
        })
        .then((manifest) => {
          const root = typeof manifest?.root === 'string' ? manifest.root : undefined
          if (manifest?.available !== true || !Array.isArray(manifest.categories)) {
            setCollection({
              status: 'missing',
              available: false,
              categories: [],
              root,
              error: undefined,
            })
            return
          }
          setCollection({
            status: 'ready',
            available: true,
            categories: manifest.categories,
            root,
            error: undefined,
          })
        })
        .catch((error) => {
          setCollection({
            status: 'error',
            available: false,
            categories: [],
            root: collection.root,
            error: describeError(error),
          })
        })
    }

    const assetCache = new Map()
    const assetListeners = new Set()
    let assetRevision = 0

    function notifyAssets() {
      assetRevision += 1
      for (const listener of assetListeners) listener()
    }

    function subscribeAssets(listener) {
      assetListeners.add(listener)
      return () => assetListeners.delete(listener)
    }

    function blobDataUrl(blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(reader.error ?? new Error('could not read image'))
        reader.readAsDataURL(blob)
      })
    }

    /** Load one collection image once and cache its data URL. Data URLs keep
     * working regardless of the page's CSP for blob: or cross-origin images. */
    function ensureAsset(path) {
      if (typeof path !== 'string' || path === '' || assetCache.has(path)) return
      if (typeof fetch !== 'function') return
      assetCache.set(path, { status: 'loading' })
      fetch(`${ASSET_ROUTE}?path=${encodeURIComponent(path)}`, { credentials: 'same-origin' })
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          return response.blob()
        })
        .then(blobDataUrl)
        .then((url) => {
          assetCache.set(path, { status: 'ready', url })
          notifyAssets()
        })
        .catch((error) => {
          assetCache.set(path, { status: 'error', error: describeError(error) })
          notifyAssets()
        })
    }

    /** Drop one cached entry and fetch it again. */
    function retryAsset(path) {
      if (typeof path !== 'string' || path === '') return
      assetCache.delete(path)
      ensureAsset(path)
      notifyAssets()
    }

    /** Seed one ready asset for render tests (no network). */
    function seedAsset(path, url) {
      assetCache.set(path, { status: 'ready', url })
      notifyAssets()
    }

    /** The scene package the current preference points at. */
    function currentScene() {
      return SCENE_BY_ID[store.get().theme] ?? SCENE_FALLBACK
    }

    /** Make a preset the active package: palette, geometry and its backdrop. */
    function selectScene(id) {
      const scene = SCENE_BY_ID[id] ?? SCENE_FALLBACK
      nextState({
        theme: scene.id,
        sceneryAsset: scene.wallpaper,
        wallpaperLinked: true,
      })
      ensureAsset(scene.wallpaper)
    }

    /** Put the active preset's own backdrop back after a custom choice. */
    function restoreSceneWallpaper() {
      const scene = currentScene()
      nextState({ sceneryAsset: scene.wallpaper, wallpaperLinked: true })
      ensureAsset(scene.wallpaper)
    }

    /** Choose a backdrop from the collection. Choosing a scene's own
     * backdrop switches to that scene, so palette, geometry and picture stay
     * paired; any other image is a deliberate custom pick whose colors the
     * palette follows. A backdrop that was switched off comes back. */
    function selectBackdrop(path) {
      const matched =
        typeof path === 'string' ? ALL_SCENES.find((scene) => scene.wallpaper === path) : undefined
      const reach = store.get().backdrop
      nextState({
        ...(matched === undefined ? {} : { theme: matched.id }),
        sceneryAsset: path,
        wallpaperLinked: matched !== undefined,
        backdrop: reach === 'off' ? 'frame' : reach,
      })
      if (matched !== undefined) ensureAsset(matched.wallpaper)
    }

    function useAsset(path) {
      React.useSyncExternalStore(
        subscribeAssets,
        () => assetRevision,
        () => assetRevision,
      )
      const entry = typeof path === 'string' && path !== '' ? assetCache.get(path) : undefined
      React.useEffect(() => {
        ensureAsset(path)
      }, [path])
      return entry
    }

    /** One image from the collection, with a skeleton while it loads. */
    function AssetImage({ path, size, alt, fit = 'contain', wide = false }) {
      const asset = useAsset(path)
      const width = wide ? Math.round(size * 1.5) : size
      if (asset?.status === 'ready') {
        return h('img', {
          src: asset.url,
          alt,
          draggable: false,
          style: {
            display: 'block',
            width,
            height: size,
            objectFit: fit,
            borderRadius: 'var(--dsw-radius-xs)',
          },
        })
      }
      return h('span', {
        'aria-hidden': true,
        style: {
          display: 'block',
          width,
          height: size,
          borderRadius: 'var(--dsw-radius-xs)',
          background: 'var(--dsw-alias-bg-skeleton)',
        },
      })
    }

    /* ------------------------------------------------------------------ *
     * Backdrop intelligence
     *
     * What a wallpaper is made of: its dominant colors, how bright it is
     * and how busy it is. The palette follows the colors, the glass floor
     * follows the busyness, and the particles follow the scene's ornament.
     * ------------------------------------------------------------------ */

    /** Small deterministic generator, so a particle sheet is the same on every load. */
    function seeded(seed) {
      let state = seed >>> 0
      return () => {
        state = (state + 0x6d2b79f5) >>> 0
        let value = state
        value = Math.imul(value ^ (value >>> 15), value | 1)
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296
      }
    }

    /**
     * Summarize one RGBA pixel list: the two most characterful colors, the
     * mean luminance, and how far pixels stray from it (how busy the picture
     * is). Near-black, near-white and gray pixels never become an accent.
     * @param data - RGBA bytes.
     * @returns the summary, or null when nothing opaque was sampled.
     */
    function analyzePixels(data) {
      const bins = new Map()
      const pixels = []
      for (let index = 0; index + 3 < data.length; index += 4) {
        if (data[index + 3] < 128) continue
        const rgb = [data[index], data[index + 1], data[index + 2]]
        const [hue, saturation, lightness] = rgbToHsl(rgb)
        pixels.push({ luminance: luminanceOf(rgb), rgb })
        if (saturation < 0.22 || lightness < 0.14 || lightness > 0.88) continue
        const band = lightness > 0.66 ? 2 : lightness > 0.36 ? 1 : 0
        const key = `${Math.round(hue / 20)}:${saturation > 0.55 ? 2 : 1}:${band}`
        const bin = bins.get(key) ?? { hue, weight: 0, r: 0, g: 0, b: 0, count: 0 }
        bin.weight += saturation * (1 - Math.abs(lightness - 0.5) * 1.1)
        bin.r += rgb[0]
        bin.g += rgb[1]
        bin.b += rgb[2]
        bin.count += 1
        bins.set(key, bin)
      }
      if (pixels.length === 0) return null
      const luminances = pixels.map((pixel) => pixel.luminance)
      const mean = luminances.reduce((sum, value) => sum + value, 0) / luminances.length
      const variance =
        luminances.reduce((sum, value) => sum + (value - mean) ** 2, 0) / luminances.length
      // The darkest, middle and brightest pixels stand in for the whole picture
      // when a panel's opacity has to keep text readable over it.
      const sorted = [...pixels].sort((a, b) => a.luminance - b.luminance)
      const sampleAt = (fraction) =>
        rgbToHex(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))].rgb)
      const samples = [sampleAt(0.05), sampleAt(0.5), sampleAt(0.95)]
      const ranked = [...bins.values()].sort((a, b) => b.weight - a.weight)
      const primary = ranked[0]
      const accent = primary
        ? rgbToHex([
            primary.r / primary.count,
            primary.g / primary.count,
            primary.b / primary.count,
          ])
        : rgbToHex(hslToRgb([38, 0.5, mean > 0.4 ? 0.4 : 0.7]))
      const far = primary
        ? ranked.find((bin) => Math.abs(((bin.hue - primary.hue + 540) % 360) - 180) >= 40)
        : undefined
      const secondary = far
        ? rgbToHex([far.r / far.count, far.g / far.count, far.b / far.count])
        : withLightness(
            accent,
            lightnessOf(accent) > 0.5 ? lightnessOf(accent) - 0.18 : lightnessOf(accent) + 0.18,
          )
      return {
        accent,
        secondary,
        luminance: mean,
        spread: Math.sqrt(variance),
        samples,
        key: `${accent}${secondary}`,
      }
    }

    /**
     * How opaque a panel over a backdrop must be for `ink` to stay readable
     * on it: the smallest alpha at which the panel color, mixed over each
     * sampled pixel, still clears a contrast ratio.
     * @param ink - the text color.
     * @param surface - the panel color.
     * @param samples - representative backdrop pixels.
     * @param ratio - the contrast ratio to clear.
     * @returns an alpha between 0 and 0.97.
     */
    function alphaFloor(ink, surface, samples, ratio) {
      let floor = 0
      for (const sample of samples) {
        let alpha = 0
        while (alpha < 0.97 && contrastRatio(ink, blendHex(surface, alpha * 100, sample)) < ratio) {
          alpha += 0.03
        }
        floor = Math.max(floor, Math.min(0.97, alpha))
      }
      return Number(floor.toFixed(2))
    }

    /**
     * Opacity floors for one mode: the chat flow (long text, 7:1) and the
     * sidebar (sparse rows, 4.5:1). A busy picture raises both a little.
     * @param role - the scene roles for one mode.
     * @param stats - backdrop summary, or null.
     * @returns the two alphas.
     */
    function glassFloors(role, stats) {
      const samples = stats?.samples ?? []
      const busy = stats ? Math.min(0.35, stats.spread * 1.1) : 0
      const known = samples.length > 0
      return {
        flow: Number(
          Math.max(known ? alphaFloor(role.ink, role.surface, samples, 7) : 0.6, busy).toFixed(2),
        ),
        soft: Number(
          Math.max(
            known ? alphaFloor(role.ink, role.sidebar, samples, 4.5) : 0.45,
            busy * 0.6,
          ).toFixed(2),
        ),
      }
    }

    /** The largest backdrop the page paints, in pixels. */
    const BACKDROP_MAX = Object.freeze({ width: 2560, height: 1440 })

    /** A data URL longer than this is refused by the stylesheet (the URL
     * limit is 2 MB of characters), so larger pictures are re-encoded. */
    const BACKDROP_URL_CHARS = 1_500_000

    const displayCache = new Map()

    /**
     * A paint-sized copy of one backdrop. A multi-megabyte data URL is
     * refused by the stylesheet, and a 7000px panorama is needless work for
     * the compositor, so a large picture is redrawn to fit the window and
     * re-encoded (WebP keeps the transparency of the town maps).
     * @param path - collection path, used as the cache key.
     * @param url - the original image as a data URL.
     * @returns the URL to paint: the original when it is already small.
     */
    function displayCopy(path, url) {
      const cached = displayCache.get(path)
      if (cached !== undefined) return cached
      const pending = new Promise((resolve) => {
        if (typeof Image !== 'function' || typeof document === 'undefined') {
          resolve(url)
          return
        }
        const image = new Image()
        image.onload = () => {
          try {
            if (
              url.length < BACKDROP_URL_CHARS &&
              image.naturalWidth <= BACKDROP_MAX.width &&
              image.naturalHeight <= BACKDROP_MAX.height
            ) {
              resolve(url)
              return
            }
            const encode = (limit, quality) => {
              const scale = Math.min(
                1,
                limit.width / image.naturalWidth,
                limit.height / image.naturalHeight,
              )
              const canvas = document.createElement('canvas')
              canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
              canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
              const context = canvas.getContext('2d')
              if (!context) return null
              context.drawImage(image, 0, 0, canvas.width, canvas.height)
              return canvas.toDataURL('image/webp', quality)
            }
            const copy = encode(BACKDROP_MAX, 0.86) ?? encode({ width: 1920, height: 1080 }, 0.8)
            resolve(copy !== null && copy.length < url.length ? copy : url)
          } catch {
            resolve(url)
          }
        }
        image.onerror = () => resolve(url)
        image.src = url
      })
      displayCache.set(path, pending)
      return pending
    }

    /** Read one image's summary from a 40x40 canvas; null when it cannot be read. */
    function analyzeImage(url) {
      return new Promise((resolve) => {
        if (typeof Image !== 'function' || typeof document === 'undefined') {
          resolve(null)
          return
        }
        const image = new Image()
        image.onload = () => {
          try {
            const size = 40
            const canvas = document.createElement('canvas')
            canvas.width = size
            canvas.height = size
            const context = canvas.getContext('2d', { willReadFrequently: true })
            if (!context) {
              resolve(null)
              return
            }
            context.drawImage(image, 0, 0, size, size)
            resolve(analyzePixels(context.getImageData(0, 0, size, size).data))
          } catch {
            resolve(null)
          }
        }
        image.onerror = () => resolve(null)
        image.src = url
      })
    }

    const analysisCache = new Map()

    /** Analyze one backdrop once; a failed analysis is not cached. */
    function analyzeBackdrop(path, url) {
      const cached = analysisCache.get(path)
      if (cached !== undefined) return cached
      const pending = analyzeImage(url).then((stats) => {
        if (stats === null) analysisCache.delete(path)
        return stats
      })
      analysisCache.set(path, pending)
      return pending
    }

    /**
     * Re-derive the accent roles of one mode from a backdrop's colors. The
     * surfaces, inks and status colors stay the preset's; they only take a
     * trace of the accent so the whole page breathes with the picture.
     * @param base - the preset's roles for one mode.
     * @param stats - summary from {@link analyzePixels}.
     * @param mode - `'light'` or `'dark'`.
     * @returns a complete role set.
     */
    function deriveRoles(base, stats, mode) {
      const light = mode === 'light'
      const surface = blendHex(base.surface, light ? 97 : 94, stats.accent)
      const brand = ensureContrast(
        fitLightness(stats.accent, light ? 0.34 : 0.6, light ? 0.46 : 0.74),
        surface,
        4.5,
        light ? -1 : 1,
      )
      const accent = ensureContrast(
        fitLightness(stats.secondary, light ? 0.32 : 0.58, light ? 0.5 : 0.76),
        surface,
        3,
        light ? -1 : 1,
      )
      const tint = (hex, percent) => blendHex(hex, percent, brand)
      return {
        ...base,
        bg: tint(base.bg, light ? 95 : 92),
        surface,
        sunken: tint(base.sunken, light ? 92 : 90),
        deep: tint(base.deep, light ? 88 : 86),
        line: tint(base.line, 84),
        brand,
        brandHover: withLightness(brand, lightnessOf(brand) + (light ? -0.05 : 0.06)),
        brandText: brand,
        brandSoft: tint(surface, light ? 84 : 80),
        onBrand: inkOn(brand),
        accent,
        ring: accent,
        sidebar: tint(base.sidebar, light ? 94 : 92),
        sidebarActive: tint(base.sidebarActive, light ? 78 : 74),
        bubble: tint(surface, light ? 80 : 76),
        bubbleHi: tint(surface, light ? 68 : 64),
        input: surface,
        code: tint(base.code, light ? 95 : 92),
      }
    }

    /** Particle colors per scene ornament. */
    const PARTICLE_COLORS = Object.freeze({
      leaf: ['#F2A24A', '#E2572B', '#F6C445', '#C8432B'],
      star: ['#FFE9A8', '#FFC24A', '#FFF6D8'],
      snow: ['#FFFFFF', '#E8F6FF'],
      petal: ['#FFC2D4', '#FF9EBB', '#FFE1EA'],
      spark: ['#3FD8DC', '#FF6FA8', '#FFE36B'],
    })

    /** Draw one particle shape at the origin of the current transform. */
    function drawParticle(context, kind, size, color) {
      context.fillStyle = color
      if (kind === 'snow') {
        context.beginPath()
        context.arc(0, 0, size * 0.32, 0, Math.PI * 2)
        context.fill()
        return
      }
      if (kind === 'petal') {
        context.beginPath()
        context.ellipse(0, 0, size * 0.55, size * 0.3, 0, 0, Math.PI * 2)
        context.fill()
        return
      }
      const points = kind === 'spark' ? 4 : kind === 'star' ? 4 : 5
      const inner = kind === 'leaf' ? 0.42 : 0.3
      context.beginPath()
      for (let step = 0; step < points * 2; step += 1) {
        const radius = step % 2 === 0 ? size * 0.6 : size * 0.6 * inner
        const angle = (step / (points * 2)) * Math.PI * 2 - Math.PI / 2
        const x = Math.cos(angle) * radius
        const y = Math.sin(angle) * radius
        if (step === 0) context.moveTo(x, y)
        else context.lineTo(x, y)
      }
      context.closePath()
      context.fill()
    }

    /**
     * One tileable particle sheet for a scene ornament.
     * @param kind - ornament key (`leaf`, `star`, `snow`, `petal`, `spark`).
     * @param seed - generator seed.
     * @returns a PNG data URL, or null where canvas is unavailable.
     */
    function particleTile(kind, seed = 7) {
      if (typeof document === 'undefined') return null
      const canvas = document.createElement('canvas')
      canvas.width = 320
      canvas.height = 320
      const context = canvas.getContext?.('2d')
      if (!context) return null
      const random = seeded(seed)
      const colors = PARTICLE_COLORS[kind] ?? PARTICLE_COLORS.leaf
      for (let index = 0; index < 12; index += 1) {
        const x = random() * 320
        const y = random() * 320
        const size = 6 + random() * 10
        const angle = random() * Math.PI * 2
        const color = colors[Math.floor(random() * colors.length)]
        context.globalAlpha = 0.5 + random() * 0.4
        // Every particle is drawn at its wrapped positions so the sheet tiles.
        for (const dx of [-320, 0, 320]) {
          for (const dy of [-320, 0, 320]) {
            context.save()
            context.translate(x + dx, y + dy)
            context.rotate(angle)
            drawParticle(context, kind, size, color)
            context.restore()
          }
        }
      }
      try {
        return canvas.toDataURL('image/png')
      } catch {
        return null
      }
    }

    /* ------------------------------------------------------------------ *
     * Artwork
     * ------------------------------------------------------------------ */

    /** The Maple Story orange mushroom, drawn once and reused at every size.
     * Below 26px it drops the face, shadow, and third spot and thickens the
     * outlines so the glyph stays legible in the settings navigation. */
    function Mushroom({ size = 48, title }) {
      const compact = size < 26
      const detailed = size >= 30
      const stroke = compact ? 3.4 : 2
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 48 48',
          role: title ? 'img' : undefined,
          'aria-label': title || undefined,
          'aria-hidden': title ? undefined : true,
          focusable: 'false',
          style: { display: 'block', flex: 'none' },
        },
        compact
          ? null
          : h('ellipse', { cx: 24, cy: 43.4, rx: 9.4, ry: 1.7, fill: 'rgba(90, 50, 20, 0.16)' }),
        h('path', {
          d: 'M5 25C5 13.5 13.5 6 24 6s19 7.5 19 19c0 2.6-4 4-19 4S5 27.6 5 25Z',
          fill: '#E2792C',
          stroke: '#8A4A1C',
          strokeWidth: stroke,
          strokeLinejoin: 'round',
        }),
        compact
          ? null
          : h('path', {
              d: 'M11.5 17.2C13.4 12.6 17.4 9.4 22.4 8.5',
              fill: 'none',
              stroke: '#F4A260',
              strokeWidth: 2.4,
              strokeLinecap: 'round',
            }),
        h('ellipse', {
          cx: 15.6,
          cy: 17.4,
          rx: 4.2,
          ry: 3.3,
          fill: '#FBEBC9',
          transform: 'rotate(-18 15.6 17.4)',
        }),
        h('ellipse', {
          cx: 26.2,
          cy: 12.4,
          rx: 3.5,
          ry: 2.7,
          fill: '#FBEBC9',
          transform: 'rotate(9 26.2 12.4)',
        }),
        compact
          ? null
          : h('ellipse', {
              cx: 34.2,
              cy: 19.6,
              rx: 3.1,
              ry: 2.5,
              fill: '#FBEBC9',
              transform: 'rotate(22 34.2 19.6)',
            }),
        h('path', {
          d: 'M18.6 27.6v8.9c0 3.4 2.4 5.7 5.4 5.7s5.4-2.3 5.4-5.7v-8.9Z',
          fill: '#FBF0D6',
          stroke: '#8A4A1C',
          strokeWidth: stroke,
          strokeLinejoin: 'round',
        }),
        compact ? null : h('ellipse', { cx: 21.6, cy: 34.2, rx: 1.5, ry: 1.9, fill: '#3B2A18' }),
        compact ? null : h('ellipse', { cx: 26.4, cy: 34.2, rx: 1.5, ry: 1.9, fill: '#3B2A18' }),
        detailed
          ? h('path', {
              d: 'M22.3 37.7q1.7 1.3 3.4 0',
              fill: 'none',
              stroke: '#3B2A18',
              strokeWidth: 1.3,
              strokeLinecap: 'round',
            })
          : null,
      )
    }

    /** A Henesys slime: the small green companion in the hero scene. */
    function Slime({ size = 24 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 32 28',
          'aria-hidden': true,
          focusable: 'false',
          style: { display: 'block' },
        },
        h('ellipse', { cx: 16, cy: 25.2, rx: 11, ry: 2, fill: 'rgba(40, 70, 20, 0.18)' }),
        h('path', {
          d: 'M4 22C4 11.5 9 4.5 16 4.5S28 11.5 28 22c0 2.2-2.2 3.4-12 3.4S4 24.2 4 22Z',
          fill: '#7AC943',
          stroke: '#3E7A22',
          strokeWidth: 1.8,
          strokeLinejoin: 'round',
        }),
        h('ellipse', {
          cx: 11.5,
          cy: 11.5,
          rx: 3.4,
          ry: 2.6,
          fill: '#C9F59B',
          transform: 'rotate(-18 11.5 11.5)',
        }),
        h('ellipse', { cx: 12.4, cy: 18, rx: 1.5, ry: 1.9, fill: '#203016' }),
        h('ellipse', { cx: 19.6, cy: 18, rx: 1.5, ry: 1.9, fill: '#203016' }),
        h('path', {
          d: 'M14.2 21.4q1.8 1.4 3.6 0',
          fill: 'none',
          stroke: '#203016',
          strokeWidth: 1.2,
          strokeLinecap: 'round',
        }),
      )
    }

    /** A small maple leaf used as a frame ornament and divider accent. */
    function MapleLeaf({ size = 16 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          'aria-hidden': true,
          focusable: 'false',
          style: { display: 'block' },
        },
        h('path', {
          d: 'M12 1.6 14.3 7.1 19.8 5.2 17.6 10.4 22.4 12.2 17.6 14 19.8 19.2 14.3 17.3 12 22.8 9.7 17.3 4.2 19.2 6.4 14 1.6 12.2 6.4 10.4 4.2 5.2 9.7 7.1Z',
          fill: '#D2762A',
          stroke: '#8A4A1C',
          strokeWidth: 1.1,
          strokeLinejoin: 'round',
        }),
        h('path', {
          d: 'M12 8.6v9.2',
          fill: 'none',
          stroke: '#8A4A1C',
          strokeWidth: 1,
          strokeLinecap: 'round',
          opacity: 0.55,
        }),
      )
    }

    /** Shared 64x64 chibi canvas for the cast. */
    function Character({ size = 64, children }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 64 64',
          'aria-hidden': true,
          focusable: 'false',
          style: { display: 'block' },
        },
        children,
      )
    }

    /** A swordsman: steel helm, blue tunic, and a raised blade. */
    function Swordsman({ size = 64 }) {
      return h(
        Character,
        { size },
        h(
          'g',
          { stroke: '#4A2E12', strokeWidth: 2, strokeLinejoin: 'round' },
          h(
            'g',
            { transform: 'rotate(16 51 28)' },
            h('rect', { x: 49, y: 8, width: 4, height: 26, rx: 1.5, fill: '#DCE3EA' }),
            h('rect', { x: 44.5, y: 33, width: 13, height: 3.5, rx: 1.5, fill: '#C9A978' }),
            h('rect', { x: 50, y: 36, width: 2, height: 7, rx: 1, fill: '#8A5A2B' }),
          ),
          h('rect', { x: 26, y: 49, width: 5.5, height: 8, rx: 2, fill: '#3B4A5A' }),
          h('rect', { x: 33, y: 49, width: 5.5, height: 8, rx: 2, fill: '#3B4A5A' }),
          h('path', { d: 'M23 34h18v16a4 4 0 0 1-4 4H27a4 4 0 0 1-4-4z', fill: '#5B7FA6' }),
          h('rect', { x: 23, y: 44, width: 18, height: 4, fill: '#8A5A2B', stroke: 'none' }),
          h('rect', { x: 19, y: 35, width: 5, height: 12, rx: 2.5, fill: '#5B7FA6' }),
          h('rect', { x: 40, y: 35, width: 5, height: 12, rx: 2.5, fill: '#5B7FA6' }),
          h('circle', { cx: 32, cy: 22, r: 11, fill: '#F7D7B2' }),
          h('path', { d: 'M20.5 19a11.5 11.5 0 0 1 23 0v3h-23z', fill: '#B9C4CF' }),
          h('rect', { x: 19.5, y: 21, width: 25, height: 3.5, rx: 1.75, fill: '#8FA0AE' }),
          h('path', {
            d: 'M32 6c-3 0-5 2-5 5 2-2 5-2 7 0 0-3-1-5-2-5z',
            fill: '#D24B3E',
            stroke: 'none',
          }),
          h('circle', { cx: 28, cy: 28, r: 1.4, fill: '#3B2A18', stroke: 'none' }),
          h('circle', { cx: 36, cy: 28, r: 1.4, fill: '#3B2A18', stroke: 'none' }),
          h('path', {
            d: 'M30 31.5q2 1.4 4 0',
            fill: 'none',
            stroke: '#3B2A18',
            strokeWidth: 1.4,
            strokeLinecap: 'round',
          }),
        ),
      )
    }

    /** A magician: pointed hat, robe, and a staff with a glowing orb. */
    function Magician({ size = 64 }) {
      return h(
        Character,
        { size },
        h(
          'g',
          { stroke: '#4A2E12', strokeWidth: 2, strokeLinejoin: 'round' },
          h('rect', { x: 49, y: 22, width: 3, height: 34, rx: 1.5, fill: '#8A5A2B' }),
          h('circle', { cx: 50.5, cy: 17, r: 5.5, fill: '#F2C14E' }),
          h('path', { d: 'M24 34h16l5 22H19z', fill: '#8A6BBE' }),
          h('path', {
            d: 'M20 55h24',
            fill: 'none',
            stroke: '#C9A978',
            strokeWidth: 3,
            strokeLinecap: 'round',
          }),
          h('rect', { x: 25, y: 52, width: 6, height: 5, rx: 2, fill: '#4A3B66' }),
          h('rect', { x: 33, y: 52, width: 6, height: 5, rx: 2, fill: '#4A3B66' }),
          h('circle', { cx: 32, cy: 24, r: 10, fill: '#F7D7B2' }),
          h('ellipse', { cx: 32, cy: 16, rx: 15, ry: 3.5, fill: '#5B3A85' }),
          h('path', { d: 'M20 16 32 2l12 14z', fill: '#7A4FA8' }),
          h('path', {
            d: 'M37 9.5l1.2 2.4 2.4 1.2-2.4 1.2L37 16.7l-1.2-2.4-2.4-1.2 2.4-1.2z',
            fill: '#F2C14E',
            stroke: 'none',
          }),
          h('circle', { cx: 28.5, cy: 27, r: 1.3, fill: '#3B2A18', stroke: 'none' }),
          h('circle', { cx: 35.5, cy: 27, r: 1.3, fill: '#3B2A18', stroke: 'none' }),
          h('path', {
            d: 'M30 30q2 1.2 4 0',
            fill: 'none',
            stroke: '#3B2A18',
            strokeWidth: 1.3,
            strokeLinecap: 'round',
          }),
        ),
      )
    }

    /** A bowman: green hood, leather vest, and a longbow. */
    function Bowman({ size = 64 }) {
      return h(
        Character,
        { size },
        h(
          'g',
          { stroke: '#4A2E12', strokeWidth: 2, strokeLinejoin: 'round' },
          h('path', { d: 'M50 10q12 22 0 44', fill: 'none', strokeWidth: 3 }),
          h('path', { d: 'M50 10v44', fill: 'none', strokeWidth: 1.2 }),
          h('path', { d: 'M40 32h18', fill: 'none', strokeWidth: 1.6 }),
          h('path', { d: 'M58 32l-4-3v6z', fill: '#C9A978', stroke: 'none' }),
          h('path', { d: 'M40 32l-4-2m4 2l-4 2', fill: 'none', strokeWidth: 1.4 }),
          h('rect', { x: 26, y: 50, width: 5, height: 7, rx: 2, fill: '#5A4126' }),
          h('rect', { x: 33, y: 50, width: 5, height: 7, rx: 2, fill: '#5A4126' }),
          h('path', { d: 'M23 34h18v18a4 4 0 0 1-4 4H27a4 4 0 0 1-4-4z', fill: '#3B8B4B' }),
          h('path', { d: 'M23 34l9 8 9-8', fill: 'none', stroke: '#2E6B3A', strokeWidth: 2 }),
          h('rect', { x: 23, y: 45, width: 18, height: 3.5, fill: '#8A5A2B', stroke: 'none' }),
          h('circle', { cx: 32, cy: 22, r: 10.5, fill: '#F7D7B2' }),
          h('path', {
            d: 'M20.5 24c0-7 5-12 11.5-12s11.5 5 11.5 12c0 2-1 3.5-3 4-1-6-4-9-8.5-9s-7.5 3-8.5 9c-2-.5-3-2-3-4z',
            fill: '#2E6B3A',
          }),
          h('circle', { cx: 28, cy: 28, r: 1.3, fill: '#3B2A18', stroke: 'none' }),
          h('circle', { cx: 36, cy: 28, r: 1.3, fill: '#3B2A18', stroke: 'none' }),
          h('path', {
            d: 'M30 31.5q2 1.3 4 0',
            fill: 'none',
            stroke: '#3B2A18',
            strokeWidth: 1.3,
            strokeLinecap: 'round',
          }),
        ),
      )
    }

    /** A rogue: dark hood, red scarf, and twin daggers. */
    function Rogue({ size = 64 }) {
      return h(
        Character,
        { size },
        h(
          'g',
          { stroke: '#4A2E12', strokeWidth: 2, strokeLinejoin: 'round' },
          h('rect', { x: 41, y: 34, width: 10, height: 4, rx: 2, fill: '#3F3552' }),
          h('path', { d: 'M52 30l5 0-2 11h-2z', fill: '#DCE3EA' }),
          h('path', { d: 'M50 41h8', fill: 'none', strokeWidth: 2.4 }),
          h('path', { d: 'M54 41v7', fill: 'none', stroke: '#8A5A2B', strokeWidth: 2.6 }),
          h('circle', { cx: 54, cy: 49, r: 1.5, fill: '#C9A978' }),
          h('path', { d: 'M22 34h20l4 22H18z', fill: '#3F3552' }),
          h('rect', { x: 22, y: 44, width: 20, height: 4, fill: '#C0392B', stroke: 'none' }),
          h('rect', { x: 26, y: 50, width: 5, height: 7, rx: 2, fill: '#2E2638' }),
          h('rect', { x: 33, y: 50, width: 5, height: 7, rx: 2, fill: '#2E2638' }),
          h('circle', { cx: 32, cy: 22, r: 10.5, fill: '#F7D7B2' }),
          h('path', {
            d: 'M19 25c0-9 6-15 13-15s13 6 13 15c0 3-2 4-4 4-1-7-4-11-9-11s-8 4-9 11c-2 0-4-1-4-4z',
            fill: '#2E2638',
          }),
          h('path', { d: 'M23 32h18v4H23z', fill: '#C0392B' }),
          h('circle', { cx: 28, cy: 27, r: 1.4, fill: '#3B2A18', stroke: 'none' }),
          h('circle', { cx: 36, cy: 27, r: 1.4, fill: '#3B2A18', stroke: 'none' }),
        ),
      )
    }

    /** A pirate: bandana, eyepatch, blue coat, and a cutlass. */
    function Pirate({ size = 64 }) {
      return h(
        Character,
        { size },
        h(
          'g',
          { stroke: '#4A2E12', strokeWidth: 2, strokeLinejoin: 'round' },
          h('path', { d: 'M50 16q9 5 6 15l-4-1q2-8-4-12z', fill: '#DCE3EA' }),
          h('path', { d: 'M22 34h20l4 20H18z', fill: '#3B6FB0' }),
          h('path', { d: 'M22 34l10 7 10-7', fill: 'none', stroke: '#2A4F80', strokeWidth: 2 }),
          h('rect', { x: 26, y: 50, width: 5, height: 7, rx: 2, fill: '#2E2638' }),
          h('rect', { x: 33, y: 50, width: 5, height: 7, rx: 2, fill: '#2E2638' }),
          h('circle', { cx: 32, cy: 22, r: 10.5, fill: '#F7D7B2' }),
          h('path', { d: 'M21 20c0-6 5-10 11-10s11 4 11 10z', fill: '#C0392B' }),
          h('path', { d: 'M43 19l6 2-5 3z', fill: '#C0392B' }),
          h('path', { d: 'M27 21h7l-1 4h-5z', fill: '#2E2638' }),
          h('path', { d: 'M33 22l8-2', fill: 'none', stroke: '#2E2638', strokeWidth: 1.4 }),
          h('circle', { cx: 37.5, cy: 26, r: 1.4, fill: '#3B2A18', stroke: 'none' }),
          h('path', {
            d: 'M31 30q2 1.2 4 0',
            fill: 'none',
            stroke: '#3B2A18',
            strokeWidth: 1.3,
            strokeLinecap: 'round',
          }),
        ),
      )
    }

    /** A blue snail: soft foot, spiral shell on the back, and long eye stalks. */
    function BlueSnail({ size = 64 }) {
      return h(
        Character,
        { size },
        h(
          'g',
          { stroke: '#4A2E12', strokeWidth: 2, strokeLinejoin: 'round' },
          h('path', { d: 'M10 50q0-8 10-8h24q10 0 10 8v3q0 4-6 4H16q-6 0-6-4z', fill: '#9CC3E8' }),
          h('circle', { cx: 40, cy: 34, r: 13, fill: '#3B6FB0' }),
          h('path', {
            d: 'M40 26a8 8 0 1 1-8 8 5 5 0 1 0 5-5',
            fill: 'none',
            stroke: '#2A4F80',
            strokeWidth: 2.2,
          }),
          h('path', { d: 'M18 44q0-12 8-12t8 12z', fill: '#9CC3E8' }),
          h('path', { d: 'M21 34V21M27 34V23', fill: 'none', strokeWidth: 2.2 }),
          h('circle', { cx: 21, cy: 20, r: 3.4, fill: '#FBF0D6' }),
          h('circle', { cx: 21, cy: 20, r: 1.4, fill: '#3B2A18', stroke: 'none' }),
          h('circle', { cx: 27, cy: 22, r: 3, fill: '#FBF0D6' }),
          h('circle', { cx: 27, cy: 22, r: 1.2, fill: '#3B2A18', stroke: 'none' }),
          h('path', {
            d: 'M22 40q3 2 6 0',
            fill: 'none',
            strokeWidth: 1.4,
            strokeLinecap: 'round',
          }),
        ),
      )
    }

    /** A piglet: pink body, snout, and four trotters. */
    function Piglet({ size = 64 }) {
      return h(
        Character,
        { size },
        h(
          'g',
          { stroke: '#4A2E12', strokeWidth: 2, strokeLinejoin: 'round' },
          h('rect', { x: 22, y: 50, width: 5, height: 6, rx: 2, fill: '#E07A93' }),
          h('rect', { x: 29, y: 50, width: 5, height: 6, rx: 2, fill: '#E07A93' }),
          h('rect', { x: 36, y: 50, width: 5, height: 6, rx: 2, fill: '#E07A93' }),
          h('rect', { x: 42, y: 50, width: 5, height: 6, rx: 2, fill: '#E07A93' }),
          h('ellipse', { cx: 32, cy: 40, rx: 19, ry: 14, fill: '#F2A6B8' }),
          h('circle', { cx: 32, cy: 26, r: 12, fill: '#F2A6B8' }),
          h('path', { d: 'M22 18l-3-7 8 3z', fill: '#E07A93' }),
          h('path', { d: 'M42 18l3-7-8 3z', fill: '#E07A93' }),
          h('ellipse', { cx: 32, cy: 28, rx: 6, ry: 4, fill: '#E07A93' }),
          h('circle', { cx: 30, cy: 28, r: 1, fill: '#8A3A50', stroke: 'none' }),
          h('circle', { cx: 34, cy: 28, r: 1, fill: '#8A3A50', stroke: 'none' }),
          h('circle', { cx: 27, cy: 23, r: 1.3, fill: '#3B2A18', stroke: 'none' }),
          h('circle', { cx: 37, cy: 23, r: 1.3, fill: '#3B2A18', stroke: 'none' }),
          h('path', {
            d: 'M47 40q5 0 4 5',
            fill: 'none',
            stroke: '#E07A93',
            strokeWidth: 2.4,
            strokeLinecap: 'round',
          }),
        ),
      )
    }

    /** A stump: a log with a face and a fresh sprout. */
    function Stump({ size = 64 }) {
      return h(
        Character,
        { size },
        h(
          'g',
          { stroke: '#4A2E12', strokeWidth: 2, strokeLinejoin: 'round' },
          h('path', { d: 'M17 52V34q0-8 8-8h14q8 0 8 8v18z', fill: '#9A6B3F' }),
          h('ellipse', { cx: 32, cy: 26, rx: 15, ry: 6, fill: '#C49A6C' }),
          h('path', { d: 'M24 26q8-4 16 0', fill: 'none', stroke: '#8A5A2B', strokeWidth: 1.4 }),
          h('path', { d: 'M32 20v-7', fill: 'none', stroke: '#2E6B3A', strokeWidth: 2 }),
          h('path', { d: 'M32 15c-5 0-7-4-5-7 3 0 5 3 5 7z', fill: '#3B8B4B' }),
          h('path', { d: 'M32 13c4-1 6-4 4-7-3 0-4 3-4 7z', fill: '#3B8B4B' }),
          h('circle', { cx: 27, cy: 38, r: 1.5, fill: '#3B2A18', stroke: 'none' }),
          h('circle', { cx: 37, cy: 38, r: 1.5, fill: '#3B2A18', stroke: 'none' }),
          h('path', {
            d: 'M29 43q3 2 6 0',
            fill: 'none',
            stroke: '#3B2A18',
            strokeWidth: 1.4,
            strokeLinecap: 'round',
          }),
        ),
      )
    }

    /**
     * The cast: five job heroes and five classic critters, drawn for this
     * plugin. `art` is rendered at any square size; `id` is the persisted
     * preference value and the locale key suffix.
     */
    const CAST = Object.freeze([
      { id: 'orange-mushroom', art: Mushroom },
      { id: 'green-slime', art: Slime },
      { id: 'blue-snail', art: BlueSnail },
      { id: 'piglet', art: Piglet },
      { id: 'stump', art: Stump },
      { id: 'swordsman', art: Swordsman },
      { id: 'magician', art: Magician },
      { id: 'bowman', art: Bowman },
      { id: 'rogue', art: Rogue },
      { id: 'pirate', art: Pirate },
    ])

    const CAST_BY_ID = Object.freeze(Object.fromEntries(CAST.map((entry) => [entry.id, entry])))

    /** Render one cast member, falling back to the default mushroom. */
    function Mascot({ id, size = 48 }) {
      const entry = CAST_BY_ID[id] ?? CAST_BY_ID[DEFAULT_STATE.mascot]
      return h(entry.art, { size })
    }

    /** Selected mascot: a collection image when it is ready, else the
     * built-in SVG art (also the loading and failure fallback). */
    function MascotView({ size }) {
      const state = useMapleState()
      const asset = useAsset(state.mascotAsset)
      if (state.mascotAsset && asset?.status === 'ready') {
        return h('img', {
          src: asset.url,
          width: size,
          height: size,
          alt: '',
          draggable: false,
          style: { display: 'block', objectFit: 'contain' },
        })
      }
      return h(Mascot, { id: state.mascot, size })
    }

    /** Compute the hero-scene geometry for one requested square edge. */
    function heroSceneParts(size) {
      const edge = typeof size === 'number' && size > 0 ? size : 56
      const scene = edge >= 32
      return {
        edge,
        scene,
        main: scene ? Math.round(edge * 0.84) : edge,
        showLeaf: scene,
        leaf: Math.round(edge * 0.24),
      }
    }

    /** Selected cast scene on the blank-session hero. The owner asks for a square
     * edge and supplies the surrounding geometry class; honor both. The mark is
     * decorative (the headline names the page), so it stays hidden from
     * assistive technology like the shipped mark. */
    function HeroBrandMark({ size, className }) {
      const { edge, main, showLeaf, leaf } = heroSceneParts(size)
      const centered = {
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }
      return h(
        'span',
        {
          className,
          style: {
            position: 'relative',
            display: 'inline-block',
            width: edge,
            height: edge,
          },
          'data-maple-artwork': 'hero',
        },
        h('span', { style: centered }, h(MascotView, { size: main })),
        showLeaf
          ? h(
              'span',
              {
                style: {
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  transform: 'rotate(-14deg)',
                  lineHeight: 0,
                },
              },
              h(MapleLeaf, { size: leaf }),
            )
          : null,
      )
    }

    /** Selected cast member replacing the sidebar logo; the owner supplies the edge. */
    function SidebarBrandMark({ size }) {
      const edge = typeof size === 'number' && size > 0 ? size : 28
      return h(
        'span',
        {
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: edge,
            height: edge,
          },
          'data-maple-artwork': 'brand',
        },
        h(MascotView, { size: edge }),
      )
    }

    /** Blank-home backdrop: the selected collection map, painted below the
     * conversation content in the same isolated stacking context as the
     * shipped frame layer. The wrapper is layout-neutral (`display: contents`). */
    function SceneryFrame({ hero, children }) {
      const state = useMapleState()
      const scene = SCENE_BY_ID[state.theme] ?? SCENE_FALLBACK
      const enabled = state.backdrop === 'hero' && hero === true
      const asset = useAsset(enabled ? state.sceneryAsset : undefined)
      const show = enabled && typeof state.sceneryAsset === 'string' && asset?.status === 'ready'
      if (!show) {
        // Layout-neutral while inactive.
        return h('div', { style: { display: 'contents' } }, children)
      }
      const frame = scene.frame
      const [top, fadeIn, fadeOut, bottom] = frame.wash
      return h(
        'div',
        {
          'data-maple-scene': scene.id,
          style: {
            position: 'relative',
            isolation: 'isolate',
            display: 'flex',
            flexDirection: 'column',
            flex: '1 1 auto',
            minHeight: 0,
          },
        },
        h('img', {
          'aria-hidden': true,
          alt: '',
          'data-maple-scenery': '',
          src: asset.url,
          draggable: false,
          style: {
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: frame.position,
            filter: 'saturate(0.94)',
            opacity: hero === true ? frame.hero : frame.wide,
            pointerEvents: 'none',
          },
        }),
        h('div', {
          'aria-hidden': true,
          style: {
            position: 'absolute',
            inset: 0,
            zIndex: 1,
            pointerEvents: 'none',
            background: `linear-gradient(180deg, var(--dsw-alias-bg-base) ${top}%, transparent ${fadeIn}%, transparent ${fadeOut}%, var(--dsw-alias-bg-base) ${bottom}%)`,
          },
        }),
        h('div', {
          'aria-hidden': true,
          style: {
            position: 'absolute',
            inset: 0,
            zIndex: 1,
            pointerEvents: 'none',
            background:
              'radial-gradient(135% 105% at 50% 36%, transparent 58%, color-mix(in srgb, var(--dsw-alias-bg-base) 34%, transparent) 100%)',
          },
        }),
        h(
          'div',
          {
            style: {
              position: 'relative',
              zIndex: 2,
              display: 'flex',
              flexDirection: 'column',
              flex: '1 1 auto',
              minHeight: 0,
            },
          },
          children,
        ),
      )
    }

    /** The hero beside the user's own messages: the collection sprite when
     * one is chosen, otherwise the built-in mascot art. */
    function UserAvatar() {
      const state = useMapleState()
      const asset = useAsset(state.mascotAsset ?? undefined)
      if (!state.enabled || !state.avatar) return null
      const ready = typeof state.mascotAsset === 'string' && asset?.status === 'ready'
      return h(
        'span',
        {
          'data-maple-avatar': '',
          style: { display: 'inline-flex', alignItems: 'flex-end', marginBottom: 2 },
        },
        ready
          ? h('img', {
              src: asset.url,
              alt: '',
              draggable: false,
              'data-maple-sprite': '',
              style: { display: 'block', width: '36px', height: '36px', objectFit: 'contain' },
            })
          : h(MascotView, { size: 30 }),
      )
    }

    /** Mushroom glyph in the settings navigation; the owner supplies the size. */
    function SettingsIcon({ size }) {
      const edge = typeof size === 'number' && size > 0 ? size : 16
      return h(Mushroom, { size: edge })
    }

    /* ------------------------------------------------------------------ *
     * Companions: mood sensor, status bars, pets
     *
     * The sensor reads the Session through the composer dock's own props
     * and publishes one mood for every pet. The status bars turn the
     * Session's context left into HP and its token ledger into EXP. The
     * pets stand on the composer's top edge and react to the mood.
     * ------------------------------------------------------------------ */

    /** The plugin's own translate, set in `apply`; a slot entry without a
     * locale seat falls back to it. */
    let translate = (key) => key

    /** What the pets are doing: `idle`, `think`, `stream` or `cheer`. */
    let mood = 'idle'
    const moodListeners = new Set()

    function setMood(next) {
      if (next === mood) return
      mood = next
      for (const listener of moodListeners) listener()
    }

    function subscribeMood(listener) {
      moodListeners.add(listener)
      return () => moodListeners.delete(listener)
    }

    function useMood() {
      return React.useSyncExternalStore(
        subscribeMood,
        () => mood,
        () => mood,
      )
    }

    /**
     * Publish the mood from the Session's own state. Running with decoded
     * tokens still flowing is streaming; running without them is thinking;
     * the moment a run ends the pets cheer once.
     */
    function MoodSensor({ session, useProjection }) {
      const project = typeof useProjection === 'function' ? useProjection : () => undefined
      const stats = project('sessionStats')
      const running = session?.running === true
      const tokens = typeof stats?.decodeTokens === 'number' ? stats.decodeTokens : null
      const seen = React.useRef({ tokens: null, at: 0, running: false })
      React.useEffect(() => {
        const now = Date.now()
        const last = seen.current
        if (tokens !== null && tokens !== last.tokens) {
          last.tokens = tokens
          last.at = now
        }
        if (!running) {
          if (!last.running) {
            setMood('idle')
            return undefined
          }
          last.running = false
          setMood('cheer')
          const timer = setTimeout(() => setMood('idle'), 2200)
          return () => clearTimeout(timer)
        }
        last.running = true
        const apply = () => setMood(Date.now() - last.at < 1500 ? 'stream' : 'think')
        apply()
        const timer = setInterval(apply, 400)
        return () => clearInterval(timer)
      }, [running, tokens])
      React.useEffect(() => () => setMood('idle'), [])
      return null
    }

    /** Context occupancy from the token-meter projection; null until known. */
    function contextOccupancy(pressure) {
      const used = pressure?.projectedTokens ?? pressure?.pressureTokens
      const window = pressure?.contextWindow
      if (typeof used !== 'number' || typeof window !== 'number' || window <= 0) return null
      return { percent: Math.min(100, Math.round((used / window) * 100)), used, window }
    }

    /** A compact token figure: 940 / 12.3K / 1.2M, the client's own scale. */
    function formatTokens(value) {
      const scaled = (part) =>
        part >= 100 ? String(Math.round(part)) : String(Math.round(part * 10) / 10)
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return '0'
      if (value < 1000) return String(Math.round(value))
      if (value < 1e6) return `${scaled(value / 1000)}K`
      return `${scaled(value / 1e6)}M`
    }

    /** Every token the session has billed, and the cache share of its input. */
    function tokenTotals(usage) {
      const read = (key) => (typeof usage?.[key] === 'number' ? usage[key] : 0)
      const input = read('uncachedInputTokens') + read('cacheReadTokens') + read('cacheWriteTokens')
      const output = read('outputTokens')
      const cached = read('cacheReadTokens')
      return {
        input,
        output,
        total: input + output,
        cacheRate: input > 0 ? Math.round((cached / input) * 100) : null,
      }
    }

    /** Fill the `{name}` slots the locale service fills. The fallback translator
     * hands back the template verbatim, so the HUD interpolates its own. */
    function fill(template, params) {
      if (typeof template !== 'string' || params === undefined) return template
      return template.replace(/\{(\w+)\}/g, (match, name) =>
        Object.hasOwn(params, name) ? String(params[name]) : match,
      )
    }

    /** Context occupancy split the way the composer's own context meter splits
     * it: the three retained buckets share the fill in proportion. */
    function contextSplit(pressure, breakdown) {
      const context = contextOccupancy(pressure)
      if (context === null) return null
      const keys = ['system', 'tools', 'messages']
      const labels = ['hud.contextSystem', 'hud.contextTools', 'hud.contextMessages']
      const counts = [breakdown?.systemTokens, breakdown?.toolsTokens, breakdown?.messageTokens]
      if (!counts.every((count) => typeof count === 'number' && count >= 0)) {
        return { ...context, segments: [{ key: 'total', width: context.percent }], rows: null }
      }
      const sum = counts[0] + counts[1] + counts[2]
      const segments =
        sum > 0
          ? counts
              .map((count, index) => ({ key: keys[index], width: (context.percent * count) / sum }))
              .filter((segment) => segment.width > 0)
          : [{ key: 'total', width: context.percent }]
      return {
        ...context,
        segments,
        rows: counts.map((count, index) => ({
          key: keys[index],
          label: labels[index],
          tokens: count,
        })),
      }
    }

    /** An anchor's box, whether the caller passes the element or its rect. */
    function anchorRect(node) {
      if (node === null || node === undefined) return null
      return typeof node.getBoundingClientRect === 'function' ? node.getBoundingClientRect() : node
    }

    /** Fixed placement above an anchor's top edge, clamped to the viewport. */
    function placeOver(rect) {
      const width = 292
      const measurable = typeof window !== 'undefined' && typeof window.innerWidth === 'number'
      const viewport = measurable ? window : { innerWidth: 1280, innerHeight: 800 }
      const left = Math.max(12, Math.min(rect?.left ?? 12, viewport.innerWidth - width - 12))
      const bottom = Math.max(12, viewport.innerHeight - (rect?.top ?? viewport.innerHeight) + 8)
      return { left: `${left}px`, bottom: `${bottom}px` }
    }

    const HUD_CSS = `
/* The composer's own stat chips and context ring report what HP and EXP carry
   now, so the Maple bars replace them while they are mounted. */
[data-slot="conversation.composer.dock"]:has([data-maple-hud]) > [data-composer-stat] { display: none; }
[data-composer-dock]:has([data-maple-hud]) > span:has(> button[aria-haspopup="dialog"]),
[data-composer-dock]:has([data-maple-hud]) > .JObwrW_root { display: none; }
[data-maple-hud] { display: flex; flex-wrap: nowrap; align-items: center; gap: 10px; padding: 0 0 0 2px; overflow: hidden; font-size: 10px; line-height: 1; color: var(--dsw-alias-label-secondary); }
[data-maple-hud] .m-bar { display: inline-flex; flex: 0 0 auto; align-items: center; gap: 4px; min-width: 0; white-space: nowrap; margin: 0; padding: 0; border: 0; background: none; font: inherit; color: inherit; }
[data-maple-hud] button.m-bar { cursor: pointer; padding: 1px 3px; margin: -1px -3px; border-radius: 2px; }
[data-maple-hud] button.m-bar:disabled { cursor: default; }
[data-maple-hud] button.m-bar[aria-expanded="true"] { background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.08)); }
@media (hover: hover) { [data-maple-hud] button.m-bar:not(:disabled):hover { background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.08)); } }
[data-maple-hud] .m-bar:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 1px; }
[data-maple-hud] .m-bar-tag { flex: none; white-space: nowrap; font-size: 9px; font-weight: 800; letter-spacing: 0.04em; padding: 2px 3px 1px; border-radius: 2px; background: var(--m-slot, var(--dsw-alias-bg-layer-3)); box-shadow: inset 0 0 0 1px var(--m-ink-3, transparent); color: var(--dsw-alias-label-primary); }
[data-maple-hud] .m-bar-track { position: relative; width: 46px; height: 8px; overflow: hidden; border: 1px solid var(--m-ink, var(--dsw-alias-label-primary)); border-radius: 3px; background: var(--m-slot, var(--dsw-alias-bg-layer-3)); box-shadow: inset 0 1px 0 rgba(0, 0, 0, 0.18); }
[data-maple-hud] .m-bar-fill { display: block; height: 100%; transition: width 240ms ease; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.4); }
[data-maple-hud] .m-bar[data-bar="hp"] .m-bar-fill { background: linear-gradient(180deg, #ff8a7a, #e0312b 55%, #a81c1c); }
[data-maple-hud] .m-bar[data-bar="exp"] .m-bar-fill { background: linear-gradient(180deg, #fff3a0, #f2c230 55%, #b98a12); }
[data-maple-hud] .m-bar-num { flex: none; min-width: 24px; white-space: nowrap; font-size: 10px; font-variant-numeric: tabular-nums; }
[data-maple-hud] .m-level { flex: none; font-size: 10px; font-weight: 800; letter-spacing: 0.02em; font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-primary); }
[data-maple-hud] .m-bar[data-low="true"] .m-bar-track { animation: maple-hud-low 900ms steps(2) infinite; }
@media (max-width: 959px) { [data-maple-hud] .m-bar-track { width: 40px; } }
@media (max-width: 819px) { [data-maple-hud] .m-bar-tag { display: none; } }
@keyframes maple-hud-low { 50% { border-color: #e0312b; } }
[data-maple-tip-holder] { position: fixed; z-index: 1200; }
[data-maple-tip] { box-sizing: border-box; width: min(292px, 100vw - 24px); padding: 9px 10px 10px; border: 2px solid var(--m-ink, #2b1a0c); border-radius: 3px; background: var(--dsw-specific-menu, #fdf6e3); color: var(--dsw-alias-label-secondary); box-shadow: 0 3px 0 var(--m-ink, #2b1a0c), 0 10px 22px rgba(0, 0, 0, 0.26); font-size: 11px; line-height: 1.5; animation: maple-tip-in 120ms ease-out; }
[data-maple-tip] .m-tip-head { display: flex; align-items: baseline; gap: 6px; }
[data-maple-tip] .m-tip-title { flex: none; font-weight: 700; letter-spacing: 0.02em; color: var(--dsw-alias-label-primary); }
[data-maple-tip] .m-tip-percent { flex: none; font-weight: 800; font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-primary); }
[data-maple-tip] .m-tip-figures { margin-left: auto; white-space: nowrap; font-variant-numeric: tabular-nums; font-weight: 700; color: var(--dsw-alias-label-primary); }
[data-maple-tip] .m-tip-bar { display: flex; gap: 1px; height: 7px; margin: 8px 0 9px; padding: 1px; border: 1px solid var(--m-ink, #2b1a0c); border-radius: 2px; background: var(--m-slot, rgba(0, 0, 0, 0.06)); overflow: hidden; }
[data-maple-tip] .m-tip-seg { display: block; height: 100%; min-width: 2px; }
[data-maple-tip] .m-tip-seg[data-seg="total"] { background: var(--dsw-alias-label-tertiary); }
[data-maple-tip] .m-tip-seg[data-seg="system"], [data-maple-tip] .m-tip-swatch[data-seg="system"] { background: var(--dsw-alias-chart-system); }
[data-maple-tip] .m-tip-seg[data-seg="tools"], [data-maple-tip] .m-tip-swatch[data-seg="tools"] { background: var(--dsw-alias-chart-tools); }
[data-maple-tip] .m-tip-seg[data-seg="messages"], [data-maple-tip] .m-tip-swatch[data-seg="messages"] { background: var(--dsw-alias-chart-messages); }
[data-maple-tip] .m-tip-rows { margin: 0; }
[data-maple-tip] .m-tip-head + .m-tip-rows { margin-top: 8px; }
[data-maple-tip] .m-tip-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 1px 0; }
[data-maple-tip] .m-tip-row dt { display: inline-flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary); }
[data-maple-tip] .m-tip-row dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-primary); }
[data-maple-tip] .m-tip-swatch { flex: none; width: 8px; height: 8px; border-radius: 2px; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.22); }
[data-maple-tip] .m-tip-empty { margin: 0; color: var(--dsw-alias-label-tertiary); }
@keyframes maple-tip-in { from { opacity: 0; transform: translateY(5px); } }
`

    /** Advance the turn-in-progress counter: a new turn starts it over, and
     * each settled step adds the steps the fold counted since the last look. */
    function countTurnSteps(seen, turns, steps) {
      if (turns === null || steps === null) return seen
      const growth = Math.max(0, steps - seen.steps)
      // The first look at a session starts the counter at 0; a new turn keeps
      // the steps that arrived between the two looks, since a turn only counts
      // once its first step has closed.
      if (seen.turns === null) return { turns, steps, count: 0 }
      if (seen.turns !== turns) return { turns, steps, count: growth }
      if (growth === 0) return seen
      return { turns, steps, count: seen.count + growth }
    }

    /** EXP's fill for the turn in progress: every step adds less than the last,
     * so the bar keeps moving without a fixed step budget and never overflows.
     * Eight steps fill half of it. */
    function turnFill(steps) {
      if (!Number.isFinite(steps) || steps <= 0) return 0
      return Math.round((steps / (steps + 8)) * 100)
    }

    /** The context card: the same figures as the composer's own context meter. */
    function ContextPanel({ split, say }) {
      const text = (key, params) => fill(say(key), params)
      return h(
        'div',
        {
          className: 'm-tip',
          role: 'dialog',
          'data-maple-tip': '',
          'aria-label': text('hud.contextAria', { percent: split.percent }),
        },
        h(
          'div',
          { className: 'm-tip-head' },
          h('span', { className: 'm-tip-title' }, say('hud.contextTitle')),
          h('span', { className: 'm-tip-percent' }, `${split.percent}%`),
          h(
            'span',
            { className: 'm-tip-figures' },
            text('hud.contextFigure', {
              used: formatTokens(split.used),
              window: formatTokens(split.window),
            }),
          ),
        ),
        h(
          'div',
          { className: 'm-tip-bar', 'aria-hidden': true },
          split.segments.map((segment) =>
            h('span', {
              key: segment.key,
              className: 'm-tip-seg',
              'data-seg': segment.key,
              style: { width: `${segment.width}%` },
            }),
          ),
        ),
        split.rows === null || split.rows === undefined
          ? h('p', { className: 'm-tip-empty' }, say('hud.contextUnknown'))
          : h(
              'dl',
              { className: 'm-tip-rows' },
              split.rows.map((row) =>
                h(
                  'div',
                  { className: 'm-tip-row', key: row.key },
                  h(
                    'dt',
                    null,
                    h('span', {
                      className: 'm-tip-swatch',
                      'data-seg': row.key,
                      'aria-hidden': true,
                    }),
                    say(row.label),
                  ),
                  h('dd', null, `~${formatTokens(row.tokens)}`),
                ),
              ),
            ),
      )
    }

    /** EXP's card: the ledger the bar no longer spells out — turns and steps,
     * this turn's steps, the token bill, the cache share and decode speed. */
    function LedgerPanel({ ledger, say }) {
      const text = (key, params) => fill(say(key), params)
      const rows = []
      if (ledger.turns !== null && ledger.steps !== null) {
        rows.push({
          key: 'turns',
          label: 'hud.rowTurnStep',
          value: text('hud.turnStep', { turns: ledger.turns, steps: ledger.steps }),
        })
        if (ledger.turnSteps > 0) {
          rows.push({
            key: 'now',
            label: 'hud.rowTurnNow',
            value: text('hud.turnNow', { steps: ledger.turnSteps }),
          })
        }
      }
      if (ledger.total > 0) {
        rows.push({
          key: 'tokens',
          label: 'hud.rowTokens',
          value: text('hud.tokenTotal', { value: formatTokens(ledger.total) }),
        })
      }
      if (ledger.cacheRate !== null) {
        rows.push({
          key: 'cache',
          label: 'hud.rowCache',
          value: text('hud.cacheRate', { percent: ledger.cacheRate }),
        })
      }
      if (ledger.speed !== null) {
        rows.push({
          key: 'speed',
          label: 'hud.rowSpeed',
          value: text('hud.speed', { value: ledger.speed }),
        })
      }
      return h(
        'div',
        {
          className: 'm-tip',
          role: 'dialog',
          'data-maple-tip': '',
          'aria-label': say('hud.ledgerTitle'),
        },
        h(
          'div',
          { className: 'm-tip-head' },
          h('span', { className: 'm-tip-title' }, say('hud.ledgerTitle')),
          h('span', { className: 'm-tip-figures' }, text('hud.level', { level: ledger.level })),
        ),
        h(
          'dl',
          { className: 'm-tip-rows' },
          rows.map((row) =>
            h(
              'div',
              { className: 'm-tip-row', key: row.key },
              h('dt', null, say(row.label)),
              h('dd', null, row.value),
            ),
          ),
        ),
      )
    }

    /** Keeps a card above its anchor and closes it on the usual gestures. */
    function TipPopover({ anchor, onClose, children }) {
      const panelRef = React.useRef(null)
      const [placement, setPlacement] = React.useState(() => placeOver(anchorRect(anchor.current)))
      const close = React.useCallback(() => onClose(), [onClose])
      React.useEffect(() => {
        const onPointer = (event) => {
          if (panelRef.current?.contains(event.target) === true) return
          if (anchor.current?.contains(event.target) === true) return
          close()
        }
        const onKey = (event) => {
          if (event.key === 'Escape') close()
        }
        const onMove = () => setPlacement(placeOver(anchorRect(anchor.current)))
        onMove()
        document.addEventListener('pointerdown', onPointer, true)
        document.addEventListener('keydown', onKey)
        window.addEventListener('resize', onMove)
        window.addEventListener('scroll', onMove, true)
        return () => {
          document.removeEventListener('pointerdown', onPointer, true)
          document.removeEventListener('keydown', onKey)
          window.removeEventListener('resize', onMove)
          window.removeEventListener('scroll', onMove, true)
        }
      }, [anchor, close])
      return h(
        'div',
        { className: 'm-tip-holder', 'data-maple-tip-holder': '', ref: panelRef, style: placement },
        children,
      )
    }

    /** A body-level card, so no composer clip or stack context can cut it off. */
    function tipPortal(node) {
      if (ReactDOM === null || typeof document === 'undefined') return node
      return ReactDOM.createPortal(node, document.body)
    }

    /** HP is the context left; EXP is the turn count, and its bar fills with the
     * steps of the turn in progress. Both open a maple card: HP the context
     * split, EXP the session ledger. */
    function StatusBars({ useProjection, t }) {
      const state = useMapleState()
      const project = typeof useProjection === 'function' ? useProjection : () => undefined
      const pressure = project('contextPressure')
      const breakdown = project('contextBreakdown')
      const usage = project('tokenUsage')
      const stats = project('sessionStats')
      const [open, setOpen] = React.useState(null)
      const hpRef = React.useRef(null)
      const expRef = React.useRef(null)
      const [turnSteps, setTurnSteps] = React.useState(0)
      const seen = React.useRef({ turns: null, steps: 0, count: 0 })
      const turns = typeof stats?.turns === 'number' ? stats.turns : null
      const steps = typeof stats?.steps === 'number' ? stats.steps : null
      const speed =
        typeof stats?.decodeMs === 'number' &&
        typeof stats?.decodeTokens === 'number' &&
        stats.decodeMs > 0 &&
        stats.decodeTokens > 0
          ? Math.round(stats.decodeTokens / (stats.decodeMs / 1000))
          : null
      // The projection only carries whole-session counts, so the turn in
      // progress is counted from the deltas since the last `turn/start`.
      React.useEffect(() => {
        const next = countTurnSteps(seen.current, turns, steps)
        if (next === seen.current) return
        seen.current = next
        setTurnSteps(next.count)
      }, [turns, steps])
      if (!state.enabled || !state.hud) return null
      const say = typeof t === 'function' ? t : translate
      const text = (key, params) => fill(say(key), params)
      const context = contextSplit(pressure, breakdown)
      const hp = context === null ? null : Math.max(0, 100 - context.percent)
      const totals = tokenTotals(usage)
      const expPercent = turnFill(turnSteps)
      const levelText = turns === null ? null : text('hud.level', { level: turns })
      const reading = turns === null ? '' : text('hud.expAria', { level: turns, steps: turnSteps })
      const ledger = {
        level: turns,
        turns,
        steps,
        turnSteps,
        total: totals.total,
        cacheRate: totals.cacheRate,
        speed,
      }
      return h(
        'div',
        { 'data-maple-hud': '', role: 'group', 'aria-label': say('hud.label') },
        h('style', null, HUD_CSS),
        h(
          'button',
          {
            type: 'button',
            ref: hpRef,
            className: 'm-bar',
            'data-bar': 'hp',
            'data-low': hp !== null && hp <= 20 ? 'true' : undefined,
            disabled: context === null,
            'aria-haspopup': 'dialog',
            'aria-expanded': context === null ? undefined : open === 'hp',
            'aria-label':
              context === null
                ? say('hud.hpUnknown')
                : text('hud.hpAria', {
                    percent: hp,
                    used: formatTokens(context.used),
                    window: formatTokens(context.window),
                  }),
            title: context === null ? say('hud.hpUnknown') : say('hud.hpHint'),
            onClick: () => setOpen((value) => (value === 'hp' ? null : 'hp')),
          },
          h('span', { className: 'm-bar-tag', 'aria-hidden': true }, say('hud.hp')),
          h(
            'span',
            { className: 'm-bar-track', 'aria-hidden': true },
            h('span', { className: 'm-bar-fill', style: { width: `${hp ?? 0}%` } }),
          ),
          h(
            'span',
            { className: 'm-bar-num', 'aria-hidden': true },
            hp === null ? say('hud.unknown') : `${hp}%`,
          ),
        ),
        h(
          'button',
          {
            type: 'button',
            ref: expRef,
            className: 'm-bar',
            'data-bar': 'exp',
            disabled: turns === null,
            'aria-haspopup': 'dialog',
            'aria-expanded': turns === null ? undefined : open === 'exp',
            'aria-label': turns === null ? say('hud.expUnknown') : reading,
            title: say('hud.expHint'),
            onClick: () => setOpen((value) => (value === 'exp' ? null : 'exp')),
          },
          h('span', { className: 'm-bar-tag', 'aria-hidden': true }, say('hud.exp')),
          turns === null
            ? h('span', { className: 'm-bar-num', 'aria-hidden': true }, say('hud.unknown'))
            : h('span', { className: 'm-level', 'aria-hidden': true }, levelText),
          h(
            'span',
            { className: 'm-bar-track', 'aria-hidden': true },
            h('span', { className: 'm-bar-fill', style: { width: `${expPercent}%` } }),
          ),
        ),
        context !== null && open === 'hp'
          ? tipPortal(
              h(
                TipPopover,
                { anchor: hpRef, onClose: () => setOpen(null) },
                h(ContextPanel, { split: context, say }),
              ),
            )
          : null,
        turns !== null && open === 'exp'
          ? tipPortal(
              h(
                TipPopover,
                { anchor: expRef, onClose: () => setOpen(null) },
                h(LedgerPanel, { ledger, say }),
              ),
            )
          : null,
      )
    }

    const PET_CSS = `
[data-maple-pets] { position: absolute; left: 0; right: 0; top: 0; height: 0; z-index: 3; pointer-events: none; container-type: inline-size; }
[data-maple-pets] .m-pet { position: absolute; left: var(--m-pet-x, 0px); bottom: 0; margin: 0; padding: 0; border: 0; background: none; appearance: none; cursor: pointer; line-height: 0; pointer-events: auto; }
[data-maple-pets] .m-pet:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; }
[data-maple-pets] .m-pet[data-kind="monster"] { animation: maple-patrol var(--m-walk, 26s) linear var(--m-walk-delay, 0s) infinite; }
[data-maple-pets] .m-pet-body { display: block; position: relative; transform-origin: 50% 100%; }
[data-maple-pets] .m-pet img { display: block; image-rendering: pixelated; filter: drop-shadow(0 2px 0 rgba(0, 0, 0, 0.16)); }
[data-maple-pets] .m-pet img[data-smooth="true"] { image-rendering: auto; }
[data-maple-pets] .m-pet[data-mood="idle"] .m-pet-body { animation: maple-bob 2.4s ease-in-out infinite; }
[data-maple-pets] .m-pet[data-mood="think"] .m-pet-body, [data-maple-pets] .m-pet[data-mood="cheer"] .m-pet-body { animation: maple-hop 0.5s ease-in-out 2; }
[data-maple-pets] .m-pet[data-mood="stream"] .m-pet-body { animation: maple-wiggle 0.26s ease-in-out infinite alternate; }
[data-maple-pets] .m-pet[data-hit="1"] .m-pet-body { animation: maple-hit 0.3s ease-out; }
[data-maple-pets] .m-pet-bubble { position: absolute; left: 50%; bottom: 100%; transform: translateX(-50%); margin-bottom: 5px; padding: 2px 6px; border: 2px solid #2b1a0c; border-radius: 6px; background: #fffdf6; color: #2b1a0c; font: 700 11px/1.2 ui-monospace, Menlo, monospace; white-space: nowrap; pointer-events: none; }
[data-maple-pets] .m-pet-bubble::after { content: ""; position: absolute; left: 50%; top: 100%; width: 6px; height: 6px; margin: -1px 0 0 -3px; border-right: 2px solid #2b1a0c; border-bottom: 2px solid #2b1a0c; background: #fffdf6; transform: rotate(45deg); }
[data-maple-pets] .m-fx { position: absolute; left: 50%; bottom: 100%; pointer-events: none; font: 900 18px/1 ui-rounded, "Arial Black", system-ui, sans-serif; white-space: nowrap; }
[data-maple-pets] .m-fx span { display: inline-block; -webkit-text-stroke: 3px #5a1400; paint-order: stroke fill; animation: maple-dmg 0.9s ease-out forwards; }
[data-maple-pets] .m-fx[data-fx="miss"] span { color: #cfe8ff; -webkit-text-stroke-color: #1c3f7a; }
[data-maple-pets] .m-fx[data-fx="love"] span { color: #ff8fb8; -webkit-text-stroke-color: #7a1c4a; }
@keyframes maple-patrol {
  0%, 49.99% { transform: translateX(0) scaleX(var(--m-face, 1)); }
  50%, 99.99% { transform: translateX(calc(100cqw - var(--m-pet-w) - var(--m-pet-x))) scaleX(calc(var(--m-face, 1) * -1)); }
  100% { transform: translateX(0) scaleX(var(--m-face, 1)); }
}
@keyframes maple-bob { 50% { transform: translateY(-2px); } }
@keyframes maple-hop { 0%, 100% { transform: translateY(0) scale(1, 1); } 30% { transform: translateY(2px) scale(1.06, 0.94); } 60% { transform: translateY(-12px) scale(0.96, 1.05); } }
@keyframes maple-wiggle { from { transform: rotate(-5deg); } to { transform: rotate(5deg); } }
@keyframes maple-hit { 0% { transform: scale(1, 1); filter: brightness(2); } 40% { transform: scale(1.15, 0.8); } 100% { transform: scale(1, 1); filter: none; } }
@keyframes maple-dmg { 0% { transform: translateY(6px) scale(0.6); opacity: 0; } 18% { transform: translateY(-10px) scale(1.15); opacity: 1; } 70% { opacity: 1; } 100% { transform: translateY(-34px) scale(1); opacity: 0; } }
`

    /** Whole-pixel display size for one sprite: 2x or 3x for small sprites,
     * fitted for large ones (a downscale stays smooth so thin lines survive).
     * The 72px ceiling keeps a standing sprite below the conversation gutter. */
    const PET_CEILING = 72
    function petSize(width, height) {
      const source = height > 0 ? height : 48
      const wide = width > 0 ? width : 48
      const scale = source <= 24 ? 3 : source <= 36 ? 2 : 1
      if (source * scale <= PET_CEILING)
        return { width: wide * scale, height: source * scale, smooth: false }
      return {
        width: Math.round((wide * PET_CEILING) / source),
        height: PET_CEILING,
        smooth: true,
      }
    }

    /** What a pet says above its head in each mood. */
    function petBubble(mood) {
      if (mood === 'think') return '...'
      if (mood === 'stream') return '!'
      if (mood === 'cheer') return '♥'
      return null
    }

    /**
     * One companion standing on the composer's top edge. The hero keeps its
     * post; a monster patrols the edge and turns at each end. A click plays
     * the hit animation and floats a damage number, MISS or LOVE.
     */
    function Pet({ kind, index, path, mascot, mood }) {
      const asset = useAsset(path)
      const [size, setSize] = React.useState(null)
      const [hit, setHit] = React.useState(0)
      const [effects, setEffects] = React.useState([])
      const say = translate
      const label = kind === 'hero' ? say('pet.hero') : `${say('pet.monster')} ${index + 1}`
      const ready = typeof path === 'string' && asset?.status === 'ready'
      const sprite = ready
        ? h('img', {
            src: asset.url,
            alt: '',
            draggable: false,
            'data-maple-sprite': '',
            'data-smooth': size?.smooth ? 'true' : undefined,
            width: size?.width,
            height: size?.height,
            onLoad: (event) => {
              const image = event.currentTarget
              setSize(petSize(image.naturalWidth, image.naturalHeight))
            },
          })
        : kind === 'hero'
          ? h(Mascot, { id: mascot, size: 44 })
          : null
      if (sprite === null) return null
      const width = size?.width ?? 44
      const bubble = petBubble(mood)
      const poke = () => {
        setHit(1)
        const roll = Math.random()
        const effect = roll < 0.6 ? 'dmg' : roll < 0.8 ? 'miss' : 'love'
        const text =
          effect === 'dmg' ? String(1 + Math.floor(Math.random() * 9999)) : effect.toUpperCase()
        setEffects((current) => [
          ...current.slice(-5),
          { id: Date.now() + Math.random(), effect, text },
        ])
      }
      const drop = (id) => setEffects((current) => current.filter((entry) => entry.id !== id))
      return h(
        'button',
        {
          type: 'button',
          className: 'm-pet',
          'data-maple-pet': kind,
          'data-kind': kind,
          'data-mood': mood,
          'data-hit': hit === 1 ? '1' : undefined,
          'aria-label': label,
          title: label,
          style: {
            '--m-pet-w': `${width}px`,
            '--m-pet-x': kind === 'hero' ? '10px' : `${96 + index * 76}px`,
            '--m-walk': `${26 + index * 9}s`,
            '--m-walk-delay': `${index * -11}s`,
          },
          onClick: poke,
        },
        h(
          'span',
          {
            className: 'm-pet-body',
            onAnimationEnd: (event) => {
              if (event.animationName === 'maple-hit') setHit(0)
            },
          },
          sprite,
          bubble === null
            ? null
            : h('span', { className: 'm-pet-bubble', 'aria-hidden': true }, bubble),
        ),
        effects.map((entry) =>
          h(
            'span',
            { key: entry.id, className: 'm-fx', 'data-fx': entry.effect, 'aria-hidden': true },
            [...entry.text].map((character, position) =>
              h(
                'span',
                {
                  key: position,
                  style: { animationDelay: `${position * 55}ms` },
                  onAnimationEnd:
                    position === entry.text.length - 1 ? () => drop(entry.id) : undefined,
                },
                character,
              ),
            ),
          ),
        ),
      )
    }

    /** Every companion the preference asks for, on the composer's top edge. */
    function PetLayer() {
      const state = useMapleState()
      const mood = useMood()
      if (!state.enabled || !state.pets) return null
      const monsters = Array.isArray(state.monsters) ? state.monsters : []
      return h(
        'div',
        { 'data-maple-pets': '' },
        h('style', null, PET_CSS),
        h(Pet, { kind: 'hero', path: state.mascotAsset, mascot: state.mascot, mood }),
        monsters.map((path, index) =>
          typeof path === 'string' && path !== ''
            ? h(Pet, { key: `${index}:${path}`, kind: 'monster', index, path, mood })
            : null,
        ),
      )
    }

    /* ------------------------------------------------------------------ *
     * Settings page
     * ------------------------------------------------------------------ */

    const styles = {
      page: {
        display: 'grid',
        gap: '16px',
        padding: '0 0 8px',
        color: 'var(--dsw-alias-label-primary)',
      },
      hero: {
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        padding: '18px',
        overflow: 'hidden',
        border: '1px solid var(--dsw-alias-border-l2)',
        borderRadius: 'var(--dsw-radius-md)',
        background:
          'linear-gradient(135deg, var(--dsw-alias-bg-layer-2), var(--dsw-alias-bg-layer-1) 70%)',
        boxShadow: '0 3px 0 var(--dsw-alias-border-l2)',
      },
      heroArt: { position: 'relative', flex: 'none', display: 'block', lineHeight: 0 },
      heroText: { display: 'grid', gap: '6px', minWidth: 0 },
      heroLeaf: {
        position: 'absolute',
        top: '10px',
        right: '14px',
        transform: 'rotate(14deg)',
        opacity: 0.9,
        lineHeight: 0,
      },
      title: { margin: 0, fontSize: '18px', lineHeight: 1.35, fontWeight: 600 },
      description: {
        margin: 0,
        fontSize: '13px',
        lineHeight: 1.65,
        color: 'var(--dsw-alias-label-tertiary)',
      },
      card: {
        display: 'grid',
        gap: '14px',
        padding: '16px',
        border: '0.5px solid var(--dsw-alias-border-l1)',
        borderRadius: 'var(--dsw-radius-md)',
        background: 'var(--dsw-alias-bg-layer-1)',
      },
      cardFramed: {
        gap: '12px',
        padding: '14px',
        border: '6px solid transparent',
        borderImage: 'var(--m-frame-art) 6 / 6px / 0 round',
        borderRadius: 0,
        background: 'var(--m-surf, var(--dsw-alias-bg-layer-1))',
        imageRendering: 'pixelated',
      },
      nameplate: {
        justifySelf: 'start',
        display: 'inline-flex',
        alignItems: 'center',
        padding: '4px 14px',
        border: 'var(--m-fw, 2px) solid var(--m-ink, var(--dsw-alias-label-primary))',
        borderRadius: 'var(--dsw-radius-sm)',
        background:
          'linear-gradient(180deg, var(--m-plate-1, var(--dsw-alias-brand-primary)), var(--m-plate-2, var(--dsw-alias-brand-primary)))',
        color: 'var(--m-plate-ink, var(--dsw-alias-brand-primary-invert))',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.45), inset 0 -2px 0 rgba(0, 0, 0, 0.25), 0 2px 0 var(--m-ink-3, transparent)',
        fontSize: '12px',
        lineHeight: 1.4,
        fontWeight: 700,
        letterSpacing: '0.04em',
      },
      segmented: {
        display: 'inline-flex',
        flexWrap: 'wrap',
        gap: '3px',
        padding: '3px',
        border: '1px solid var(--m-ink-3, var(--dsw-alias-border-l2))',
        borderRadius: '5px',
        background: 'var(--m-slot, var(--dsw-alias-bg-layer-2))',
      },
      segment: {
        appearance: 'none',
        padding: '3px 11px',
        border: '1px solid transparent',
        borderRadius: '4px',
        background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)',
        fontFamily: 'inherit',
        fontSize: '12px',
        cursor: 'pointer',
      },
      segmentActive: {
        borderColor: 'var(--m-ink, var(--dsw-alias-label-primary))',
        background:
          'linear-gradient(180deg, var(--m-plate-1, var(--dsw-alias-brand-primary)), var(--m-plate-2, var(--dsw-alias-brand-primary)))',
        color: 'var(--m-plate-ink, var(--dsw-alias-brand-primary-invert))',
        fontWeight: 700,
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.35)',
      },
      sliderRow: {
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) minmax(90px, 1.5fr) 44px',
        alignItems: 'center',
        gap: '10px',
        fontSize: '12px',
      },
      sliderLabel: { color: 'var(--dsw-alias-label-secondary)' },
      slider: { width: '100%', accentColor: 'var(--dsw-alias-brand-primary)' },
      sliderValue: {
        textAlign: 'right',
        color: 'var(--dsw-alias-label-tertiary)',
        fontVariantNumeric: 'tabular-nums',
      },
      sceneGroupTitle: {
        marginTop: '4px',
        fontSize: '12px',
        fontWeight: 600,
        color: 'var(--dsw-alias-label-secondary)',
      },
      galleryLayout: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
        gap: '12px',
        alignItems: 'start',
      },
      galleryMain: { display: 'grid', gap: '8px', minWidth: 0 },
      gallerySide: { display: 'grid', gap: '8px', minWidth: 0 },
      search: {
        width: '100%',
        boxSizing: 'border-box',
        padding: '6px 10px',
        border: '0.5px solid var(--dsw-alias-border-l3)',
        borderRadius: 'var(--dsw-radius-sm)',
        background: 'var(--dsw-alias-bg-layer-1)',
        color: 'var(--dsw-alias-label-primary)',
        fontFamily: 'inherit',
        fontSize: '12px',
      },
      inspector: { display: 'grid', gap: '6px', minWidth: 0 },
      inspectorArt: {
        display: 'grid',
        placeItems: 'center',
        minHeight: '120px',
        padding: '8px',
        overflow: 'hidden',
        border: '0.5px solid var(--dsw-alias-border-l2)',
        borderRadius: 'var(--dsw-radius-sm)',
        backgroundColor: 'var(--dsw-alias-bg-layer-2)',
        backgroundImage:
          'linear-gradient(45deg, rgba(0, 0, 0, 0.06) 25%, transparent 25%, transparent 75%, rgba(0, 0, 0, 0.06) 75%), linear-gradient(45deg, rgba(0, 0, 0, 0.06) 25%, transparent 25%, transparent 75%, rgba(0, 0, 0, 0.06) 75%)',
        backgroundPosition: '0 0, 6px 6px',
        backgroundSize: '12px 12px',
      },
      inspectorName: { fontSize: '12px', fontWeight: 600, overflowWrap: 'anywhere' },
      inspectorMeta: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '4px 10px',
        fontSize: '11px',
        color: 'var(--dsw-alias-label-tertiary)',
      },
      livePreview: {
        position: 'relative',
        aspectRatio: '16 / 10',
        overflow: 'hidden',
        border: '0.5px solid var(--dsw-alias-border-l2)',
        borderRadius: 'var(--dsw-radius-sm)',
      },
      liveWall: {
        position: 'absolute',
        inset: 0,
        backgroundSize: 'cover',
        backgroundRepeat: 'no-repeat',
      },
      liveScrim: { position: 'absolute', inset: 0 },
      liveApp: { position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: '26% 1fr' },
      liveSidebar: { display: 'grid', alignContent: 'start', gap: '6px', padding: '10px 8px' },
      liveRow: {
        display: 'block',
        height: '8px',
        borderRadius: '3px',
        background: 'rgba(128, 128, 128, 0.28)',
      },
      liveMain: {
        display: 'grid',
        gridTemplateRows: '1fr auto',
        gap: '6px',
        padding: '10px 8px 8px',
        minWidth: 0,
      },
      liveFlow: {
        display: 'grid',
        alignContent: 'start',
        gap: '6px',
        padding: '8px',
        borderRadius: '6px',
      },
      liveLine: { display: 'block', height: '6px', borderRadius: '3px' },
      liveBubble: {
        justifySelf: 'end',
        width: '46%',
        height: '18px',
        borderRadius: '9px 9px 3px 9px',
      },
      liveComposer: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        padding: '6px 8px',
        borderRadius: '6px',
      },
      liveSend: {
        display: 'block',
        flex: 'none',
        width: '14px',
        height: '14px',
        borderRadius: '50%',
      },
      derivedSwatches: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' },
      derivedSwatch: {
        width: '22px',
        height: '22px',
        borderRadius: 'var(--dsw-radius-xs)',
        border: '0.5px solid var(--dsw-alias-border-l3)',
      },
      row: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' },
      rowText: { display: 'grid', gap: '4px', minWidth: 0 },
      rowTitle: { fontSize: '14px', lineHeight: 1.45, fontWeight: 400 },
      rowHint: { fontSize: '12px', lineHeight: 1.6, color: 'var(--dsw-alias-label-tertiary)' },
      cardTitle: {
        fontSize: '11px',
        lineHeight: 1.4,
        fontWeight: 500,
        color: 'var(--dsw-alias-label-tertiary)',
      },
      stripLabel: { fontSize: '12px', color: 'var(--dsw-alias-label-secondary)' },
      chips: { display: 'flex', flexWrap: 'wrap', gap: '6px' },
      chip: {
        width: '34px',
        height: '22px',
        borderRadius: 'var(--dsw-radius-xs)',
        border: '0.5px solid var(--dsw-alias-border-l3)',
      },
      sampleGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
        gap: '10px',
      },
      sampleGroup: {
        display: 'grid',
        gap: '6px',
        padding: '10px',
        borderRadius: 'var(--dsw-radius-sm)',
        background: 'var(--dsw-alias-bg-layer-2)',
      },
      sample: { display: 'grid', gap: '6px', padding: '8px', border: '0.5px solid' },
      sampleRow: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '5px' },
      sampleButton: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: '34px',
        height: '20px',
        padding: '0 9px',
        border: '2px solid var(--m-ink, var(--dsw-alias-label-primary))',
        borderRadius: '4px',
        background:
          'linear-gradient(180deg, var(--m-plate-1, var(--dsw-alias-brand-primary)), var(--m-plate-2, var(--dsw-alias-brand-primary)))',
        color: 'var(--m-plate-ink, var(--dsw-alias-label-primary))',
        fontSize: '10.5px',
        fontWeight: 700,
      },
      samplePill: {
        display: 'inline-flex',
        alignItems: 'center',
        padding: '1px 7px',
        border: '0.5px solid',
        fontSize: '10px',
      },
      sampleDot: {
        width: '9px',
        height: '9px',
        borderRadius: '50%',
        cornerShape: 'round',
      },
      sampleField: {
        display: 'flex',
        alignItems: 'center',
        height: '22px',
        padding: '0 7px',
        border: '0.5px solid',
        fontSize: '10.5px',
      },
      sampleCard: { display: 'grid', gap: '4px', padding: '6px', border: '0.5px solid' },
      sampleLine: { display: 'block', width: '42%', height: '4px', borderRadius: '2px' },
      castHeader: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
      },
      castShuffle: {
        appearance: 'none',
        flex: 'none',
        whiteSpace: 'nowrap',
        padding: '2px 6px',
        border: 0,
        borderRadius: 'var(--dsw-radius-xs)',
        background: 'transparent',
        color: 'var(--dsw-alias-link)',
        fontSize: '12px',
        cursor: 'pointer',
      },
      castGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
        gap: '8px',
      },
      castItem: {
        display: 'grid',
        justifyItems: 'center',
        gap: '4px',
        padding: '8px 4px 6px',
        border: '0.5px solid var(--dsw-alias-border-l1)',
        borderRadius: 'var(--dsw-radius-sm)',
        background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)',
        fontFamily: 'inherit',
        fontSize: '11px',
        cursor: 'pointer',
      },
      castItemSelected: {
        borderColor: 'var(--dsw-alias-border-selected)',
        background: 'var(--dsw-alias-state-business-tertiary)',
        color: 'var(--dsw-alias-label-primary)',
      },
      castItemHover: { background: 'var(--dsw-alias-interactive-bg-hover)' },
      sceneGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(188px, 1fr))',
        gap: '8px',
      },
      sceneCard: {
        position: 'relative',
        display: 'grid',
        gap: '4px',
        padding: '6px',
        overflow: 'hidden',
        border: '1px solid var(--m-ink-3, var(--dsw-alias-border-l1))',
        borderRadius: '5px',
        background: 'var(--m-surf, var(--dsw-alias-card-fill))',
        color: 'var(--dsw-alias-label-primary)',
        fontFamily: 'inherit',
        fontSize: '11px',
        textAlign: 'left',
        cursor: 'pointer',
      },
      sceneCardSelected: {
        borderColor: 'var(--m-ink, var(--dsw-alias-border-selected))',
        boxShadow:
          'inset 0 0 0 1px var(--m-ink, transparent), 0 0 0 2px var(--m-gold, transparent)',
      },
      sceneArt: {
        position: 'relative',
        display: 'block',
        height: '64px',
        overflow: 'hidden',
        borderRadius: 'var(--dsw-radius-xs)',
        background: 'var(--dsw-alias-bg-layer-2)',
      },
      sceneArtImage: {
        position: 'absolute',
        inset: 0,
        display: 'block',
        width: '100%',
        height: '100%',
        objectFit: 'cover',
      },
      sceneArtFallback: { position: 'absolute', inset: 0, display: 'block' },
      sceneArtWash: { position: 'absolute', inset: 0, display: 'block' },
      sceneStyleTag: {
        position: 'absolute',
        left: '5px',
        bottom: '5px',
        padding: '1px 6px',
        borderRadius: '999px',
        cornerShape: 'round',
        background: 'rgb(0 0 0 / 0.46)',
        color: '#FFFFFF',
        fontSize: '9.5px',
        lineHeight: 1.5,
      },
      sceneCheck: {
        position: 'absolute',
        top: '5px',
        right: '5px',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '16px',
        height: '16px',
        borderRadius: '50%',
        cornerShape: 'round',
        background: 'var(--dsw-alias-brand-primary)',
        color: 'var(--dsw-alias-label-on-color)',
        fontSize: '10px',
        fontWeight: 700,
      },
      sceneName: { fontSize: '12px', fontWeight: 600, lineHeight: 1.4 },
      sceneTagline: {
        display: '-webkit-box',
        overflow: 'hidden',
        fontSize: '10px',
        lineHeight: 1.45,
        color: 'var(--dsw-alias-label-secondary)',
        WebkitBoxOrient: 'vertical',
        WebkitLineClamp: 2,
      },
      sceneSwatches: { display: 'flex', alignItems: 'center', gap: '3px', marginTop: '1px' },
      sceneSwatch: {
        width: '14px',
        height: '10px',
        borderRadius: '2px',
        border: '0.5px solid var(--dsw-alias-border-l2)',
      },
      sceneMeta: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '8px',
        marginTop: '8px',
        paddingTop: '8px',
        borderTop: '0.5px dashed var(--dsw-alias-border-l2)',
        fontSize: '11px',
        color: 'var(--dsw-alias-label-secondary)',
      },
      sceneMetaText: { flex: '1 1 auto', minWidth: 0 },
      sceneRestore: {
        appearance: 'none',
        padding: '2px 9px',
        border: '0.5px solid var(--dsw-alias-border-selected)',
        borderRadius: '999px',
        cornerShape: 'round',
        background: 'transparent',
        color: 'var(--dsw-alias-link)',
        fontFamily: 'inherit',
        fontSize: '10.5px',
        cursor: 'pointer',
      },
      collectionNote: {
        display: 'grid',
        gap: '4px',
        padding: '10px 12px',
        borderRadius: 'var(--dsw-radius-sm)',
        background: 'var(--dsw-alias-bg-layer-2)',
        fontSize: '12px',
        lineHeight: 1.6,
        color: 'var(--dsw-alias-label-secondary)',
      },
      tabs: { display: 'flex', flexWrap: 'wrap', gap: '4px' },
      tab: {
        appearance: 'none',
        padding: '3px 10px',
        border: '1px solid var(--m-ink-3, var(--dsw-alias-border-l2))',
        borderRadius: '4px',
        background: 'var(--m-slot, transparent)',
        color: 'var(--dsw-alias-label-secondary)',
        fontFamily: 'inherit',
        fontSize: '12px',
        cursor: 'pointer',
      },
      tabActive: {
        borderColor: 'var(--m-ink, var(--dsw-alias-border-selected))',
        background:
          'linear-gradient(180deg, var(--m-plate-1, var(--dsw-alias-brand-primary)), var(--m-plate-2, var(--dsw-alias-brand-primary)))',
        color: 'var(--m-plate-ink, var(--dsw-alias-brand-primary-invert))',
        fontWeight: 700,
      },
      collectionGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))',
        gap: '8px',
        maxHeight: '360px',
        overflowY: 'auto',
        paddingRight: '2px',
      },
      collectionItem: {
        display: 'grid',
        justifyItems: 'center',
        alignContent: 'start',
        gap: '4px',
        minWidth: 0,
        padding: '6px 4px',
        border: '1px solid var(--m-ink-3, var(--dsw-alias-border-l1))',
        borderRadius: '4px',
        background: 'var(--m-surf, transparent)',
        color: 'var(--dsw-alias-label-secondary)',
        fontFamily: 'inherit',
        fontSize: '11px',
        cursor: 'pointer',
      },
      collectionItemSelected: {
        borderColor: 'var(--m-ink, var(--dsw-alias-border-selected))',
        background:
          'linear-gradient(180deg, var(--m-plate-soft-2, var(--dsw-alias-state-business-tertiary)), var(--m-plate-soft, var(--dsw-alias-state-business-tertiary)))',
        color: 'var(--m-ink, var(--dsw-alias-label-primary))',
        boxShadow: 'inset 0 0 0 1px var(--m-ink-3, transparent)',
      },
      collectionArt: { lineHeight: 0 },
      collectionName: {
        maxWidth: '100%',
        display: '-webkit-box',
        WebkitBoxOrient: 'vertical',
        WebkitLineClamp: 2,
        overflow: 'hidden',
        overflowWrap: 'anywhere',
        fontSize: '10.5px',
        lineHeight: 1.3,
        textAlign: 'center',
      },
      backdropPreview: {
        position: 'relative',
        height: '132px',
        overflow: 'hidden',
        border: '0.5px solid var(--dsw-alias-border-l2)',
        borderRadius: 'var(--dsw-radius-sm)',
        background: 'var(--dsw-alias-bg-skeleton)',
      },
      backdropPreviewImage: {
        display: 'block',
        width: '100%',
        height: '100%',
        objectFit: 'cover',
      },
      backdropPreviewEmpty: {
        display: 'grid',
        placeItems: 'center',
        width: '100%',
        height: '100%',
        fontSize: '12px',
        color: 'var(--dsw-alias-label-tertiary)',
      },
      collectionNone: {
        display: 'grid',
        placeItems: 'center',
        width: '66px',
        height: '44px',
        border: '1px dashed var(--dsw-alias-border-l3)',
        borderRadius: 'var(--dsw-radius-xs)',
        color: 'var(--dsw-alias-label-tertiary)',
        fontSize: '16px',
      },
      copyright: { fontSize: '11px', lineHeight: 1.5, color: 'var(--dsw-alias-label-caption)' },
      collectionStatus: {
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '8px',
        padding: '8px 10px',
        borderRadius: 'var(--dsw-radius-sm)',
        background: 'var(--dsw-alias-bg-layer-2)',
      },
      collectionStatusLabel: { fontSize: '11px', color: 'var(--dsw-alias-label-tertiary)' },
      collectionStatusValue: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        minWidth: 0,
        fontSize: '12px',
        color: 'var(--dsw-alias-label-secondary)',
      },
      collectionStatusError: { color: 'var(--dsw-alias-state-error-primary)' },
      castArt: { lineHeight: 0 },
      castName: { fontSize: '11px', lineHeight: 1.3, textAlign: 'center' },
      note: {
        display: 'flex',
        gap: '10px',
        alignItems: 'center',
        padding: '12px 14px',
        border: '0.5px solid var(--dsw-alias-border-l1)',
        borderRadius: 'var(--dsw-radius-sm)',
        background: 'var(--dsw-alias-bg-layer-1)',
        fontSize: '12px',
        lineHeight: 1.6,
        color: 'var(--dsw-alias-label-secondary)',
      },
      footer: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
      },
      hint: { fontSize: '12px', color: 'var(--dsw-alias-label-tertiary)' },
      reset: {
        appearance: 'none',
        padding: '4px 6px',
        borderRadius: 'var(--dsw-radius-xs)',
        border: 0,
        background: 'transparent',
        color: 'var(--dsw-alias-link)',
        fontSize: '12px',
        cursor: 'pointer',
      },
      resetDisabled: { color: 'var(--dsw-alias-label-caption)', cursor: 'default' },
    }

    /** Keyboard focus ring; inline styles cannot express `:focus-visible` directly. */
    function useFocusRing() {
      const [ringed, setRinged] = React.useState(false)
      return [
        ringed,
        {
          onFocus: (event) => setRinged(event.currentTarget.matches(':focus-visible')),
          onBlur: () => setRinged(false),
        },
      ]
    }

    function focusRingStyle(ringed) {
      return ringed
        ? {
            outline:
              'var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary))',
            outlineOffset: '2px',
          }
        : {}
    }

    /** The shell's switch metrics (36x20, borderless) with palette colors. */
    function Switch({ checked, onChange, label, describedBy }) {
      const [ringed, focus] = useFocusRing()
      return h(
        'button',
        {
          type: 'button',
          role: 'switch',
          'aria-checked': checked,
          'aria-label': label,
          'aria-describedby': describedBy,
          onClick: () => onChange(!checked),
          ...focus,
          style: {
            position: 'relative',
            flex: 'none',
            width: '36px',
            height: '20px',
            padding: 0,
            border: 0,
            borderRadius: '999px',
            cornerShape: 'round',
            background: checked
              ? 'var(--dsw-alias-button-primary-fill)'
              : 'var(--dsw-alias-bg-layer-3)',
            cursor: 'pointer',
            transition: 'background-color 140ms ease',
            ...focusRingStyle(ringed),
          },
        },
        h('span', {
          'aria-hidden': true,
          style: {
            position: 'absolute',
            top: '2px',
            left: checked ? '18px' : '2px',
            width: '16px',
            height: '16px',
            borderRadius: '50%',
            cornerShape: 'round',
            background: checked
              ? 'var(--dsw-alias-label-primary-foreground)'
              : 'var(--dsw-alias-switch-thumb)',
            transition: 'left 140ms ease',
          },
        }),
      )
    }

    function ToggleRow({ title, hint, hintId, checked, onChange }) {
      return h(
        'div',
        { style: styles.row },
        h(
          'div',
          { style: styles.rowText },
          h('div', { style: styles.rowTitle }, title),
          h('div', { id: hintId, style: styles.rowHint }, hint),
        ),
        h(Switch, { checked, onChange, label: title, describedBy: hintId }),
      )
    }

    /** One scene's controls, painted from its design roles rather than from the
     * live page, so the preview shows what that preset would look like. */
    function componentSample(scene, mode) {
      const role = scene[mode]
      const g = scene.geometry
      const radius = `${Math.min(g.radii[2], 10)}px`
      const hairline = `${role.line}55`
      return h(
        'div',
        {
          style: {
            ...styles.sample,
            background: role.bg,
            color: role.ink,
            borderColor: hairline,
            borderRadius: `${g.radii[4]}px`,
            cornerShape: g.corner,
          },
        },
        h(
          'div',
          { style: styles.sampleRow },
          h(
            'span',
            {
              style: {
                ...styles.sampleButton,
                background: role.brand,
                color: role.onBrand,
                borderRadius: radius,
                cornerShape: g.corner,
              },
            },
            'OK',
          ),
          h(
            'span',
            {
              style: {
                ...styles.samplePill,
                background: role.surface,
                color: role.inkSoft,
                borderColor: hairline,
                borderRadius: `${g.radii[1]}px`,
              },
            },
            'Aa',
          ),
          h('span', {
            style: { ...styles.sampleDot, background: role.success },
          }),
          h('span', { style: { ...styles.sampleDot, background: role.warn } }),
          h('span', { style: { ...styles.sampleDot, background: role.error } }),
        ),
        h(
          'span',
          {
            style: {
              ...styles.sampleField,
              background: role.input,
              borderColor: hairline,
              borderRadius: `${g.radii[0]}px`,
              color: role.inkMuted,
            },
          },
          'Aa',
        ),
        h(
          'span',
          {
            style: {
              ...styles.sampleCard,
              background: role.surface,
              borderColor: hairline,
              borderRadius: `${g.radii[1]}px`,
            },
          },
          h('span', { style: { ...styles.sampleLine, background: role.brand } }),
          h('span', { style: { ...styles.sampleLine, width: '64%', background: role.inkMuted } }),
        ),
      )
    }

    /** Palette preview: swatches and live-looking controls for the active scene. */
    function PalettePreview({ t }) {
      const state = useMapleState()
      const stats = useBackdropStats()
      const scene = withStats(SCENE_BY_ID[state.theme] ?? SCENE_FALLBACK, stats)
      const palette = paletteFor(scene.id, stats)
      const column = (mode) =>
        h(
          'div',
          {
            key: mode,
            style: styles.sampleGroup,
            role: 'group',
            'aria-label': t(`settings.mode.${mode}`),
          },
          h('span', { style: styles.stripLabel }, t(`settings.mode.${mode}`)),
          componentSample(scene, mode),
          h(
            'div',
            { style: styles.chips },
            SWATCHES.map((swatch) =>
              h('span', {
                key: `${mode}-${swatch.key}`,
                role: 'img',
                'aria-label': t(`swatch.${swatch.key}`),
                title: t(`swatch.${swatch.key}`),
                style: {
                  ...styles.chip,
                  background: palette[swatch.token]?.[mode] ?? 'transparent',
                },
              }),
            ),
          ),
        )
      return h(
        MaplePanel,
        { title: t('settings.palette') },
        h('div', { style: styles.sampleGrid }, column('light'), column('dark')),
        h('div', { style: styles.hint }, t('settings.paletteHint')),
      )
    }

    /** One roster cell with a token-based hover fill. */
    function CastButton({ selected, onClick, label, children }) {
      const [hover, setHover] = React.useState(false)
      return h(
        'button',
        {
          type: 'button',
          'aria-pressed': selected,
          'aria-label': label,
          onClick,
          onMouseEnter: () => setHover(true),
          onMouseLeave: () => setHover(false),
          style: {
            ...styles.castItem,
            ...(selected ? styles.castItemSelected : {}),
            ...(hover && !selected ? styles.castItemHover : {}),
          },
        },
        children,
      )
    }

    /** One choice cell in the collection grid. */
    function CollectionChoice({ selected, label, art, onClick }) {
      return h(
        'button',
        {
          type: 'button',
          'aria-pressed': selected,
          onClick,
          style: { ...styles.collectionItem, ...(selected ? styles.collectionItemSelected : {}) },
        },
        h('span', { style: styles.collectionArt }, art),
        h('span', { style: styles.collectionName }, label),
      )
    }

    /** Readable asset state for the current-selection line. */
    function assetStatusText(entry, t) {
      if (entry === undefined || entry.status === 'loading')
        return t('settings.collectionStatusLoading')
      if (entry.status === 'ready') return t('settings.collectionStatusReady')
      return `${t('settings.collectionStatusError')} ${entry.error ?? ''}`
    }

    /** Maple slider skin: a sunken track with a bevelled square thumb. */
    const SLIDER_CSS = `
.m-range { -webkit-appearance: none; appearance: none; width: 100%; height: 18px; margin: 0; background: transparent; cursor: pointer; }
.m-range::-webkit-slider-runnable-track { height: 8px; border-radius: 4px; border: 1px solid var(--m-ink, var(--dsw-alias-label-primary)); background: var(--m-slot, var(--dsw-alias-bg-layer-3)); box-shadow: inset 0 1px 0 rgba(0, 0, 0, 0.2); }
.m-range::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 14px; height: 14px; margin-top: -4px; border-radius: 3px; border: 2px solid var(--m-ink, var(--dsw-alias-label-primary)); background: linear-gradient(180deg, var(--m-plate-1, var(--dsw-alias-brand-primary)), var(--m-plate-2, var(--dsw-alias-brand-primary))); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45); }
.m-range:focus-visible::-webkit-slider-thumb { outline: 2px solid var(--m-gold, var(--dsw-alias-brand-primary)); outline-offset: 1px; }
.m-range::-moz-range-track { height: 8px; border-radius: 4px; border: 1px solid var(--m-ink, var(--dsw-alias-label-primary)); background: var(--m-slot, var(--dsw-alias-bg-layer-3)); }
.m-range::-moz-range-thumb { width: 12px; height: 12px; border-radius: 3px; border: 2px solid var(--m-ink, var(--dsw-alias-label-primary)); background: var(--m-plate-2, var(--dsw-alias-brand-primary)); }
`

    /** One labelled range control. */
    function Slider({ label, value, min, max, step, format, onChange }) {
      const id = React.useId()
      return h(
        'div',
        { style: styles.sliderRow },
        h('label', { htmlFor: id, style: styles.sliderLabel }, label),
        h('input', {
          id,
          className: 'm-range',
          type: 'range',
          min,
          max,
          step,
          value,
          onChange: (event) => onChange(Number(event.target.value)),
          style: styles.slider,
        }),
        h('span', { style: styles.sliderValue }, format(value)),
      )
    }

    /** The four backdrop tunables. They read and write the one live
     * preference, so every place that shows them stays in step. */
    function BackdropSliders({ t }) {
      const state = useMapleState()
      const percent = (value) => Math.round(value * 100)
      return [
        h(Slider, {
          key: 'blur',
          label: t('settings.blur'),
          value: state.blur,
          min: 0,
          max: 32,
          step: 1,
          format: (value) => `${value}px`,
          onChange: (blur) => nextState({ blur }),
        }),
        h(Slider, {
          key: 'scrim',
          label: t('settings.scrim'),
          value: percent(state.scrim),
          min: 0,
          max: 80,
          step: 1,
          format: (value) => `${value}%`,
          onChange: (value) => nextState({ scrim: value / 100 }),
        }),
        h(Slider, {
          key: 'glass',
          label: t('settings.glass'),
          value: percent(state.glass),
          min: 45,
          max: 95,
          step: 1,
          format: (value) => `${value}%`,
          onChange: (value) => nextState({ glass: value / 100 }),
        }),
        h(Slider, {
          key: 'bright',
          label: t('settings.bright'),
          value: percent(state.bright),
          min: 40,
          max: 110,
          step: 1,
          format: (value) => `${value}%`,
          onChange: (value) => nextState({ bright: value / 100 }),
        }),
      ]
    }

    /** One exclusive choice, as a radio group of buttons. */
    function Segmented({ label, value, options, onChange }) {
      return h(
        'div',
        { role: 'radiogroup', 'aria-label': label, style: styles.segmented },
        options.map((option) =>
          h(
            'button',
            {
              key: option.value,
              type: 'button',
              role: 'radio',
              'aria-checked': value === option.value,
              onClick: () => onChange(option.value),
              style: {
                ...styles.segment,
                ...(value === option.value ? styles.segmentActive : {}),
              },
            },
            option.label,
          ),
        ),
      )
    }

    /** A settings card: a nameplate title over the content, framed like one
     * of the game's windows while the skin is on. */
    function MaplePanel({ title, children }) {
      const state = useMapleState()
      const framed = state.enabled && state.skin && state.frames
      return h(
        'section',
        { style: framed ? { ...styles.card, ...styles.cardFramed } : styles.card },
        h('div', { style: framed ? styles.nameplate : styles.cardTitle }, title),
        children,
      )
    }

    /** The hovered sprite at whole-pixel scale, with its size and frame count. */
    function SpriteInspector({ t, item, entry }) {
      const width = item?.width ?? 0
      const height = item?.height ?? 0
      const scale =
        width > 0 && height > 0
          ? Math.max(1, Math.min(6, Math.floor(196 / Math.max(width, height))))
          : 2
      return h(
        'div',
        { style: styles.inspector },
        h(
          'div',
          { style: styles.inspectorArt },
          entry?.status === 'ready'
            ? h('img', {
                src: entry.url,
                alt: item.name,
                draggable: false,
                'data-maple-sprite': '',
                style: {
                  display: 'block',
                  width: width > 0 ? width * scale : undefined,
                  height: height > 0 ? height * scale : undefined,
                  maxWidth: '100%',
                  maxHeight: '196px',
                  objectFit: 'contain',
                  imageRendering: 'pixelated',
                },
              })
            : h('span', { style: styles.hint }, t('settings.collectionStatusLoading')),
        ),
        h('div', { style: styles.inspectorName }, item?.name ?? ''),
        h(
          'div',
          { style: styles.inspectorMeta },
          width > 0 && height > 0 ? `${width} × ${height} px` : null,
          item?.bytes ? `${Math.max(1, Math.round(item.bytes / 1024))} KB` : null,
          item?.animated ? `${item.frames} ${t('settings.frameCount')}` : null,
        ),
      )
    }

    /** A miniature of the real page — sidebar, chat and composer — over the
     * chosen backdrop, painted with the live glass, scrim and palette. */
    function LivePreview({ t, entry }) {
      const state = useMapleState()
      const stats = useBackdropStats()
      const derived = state.paletteFollow && !state.wallpaperLinked ? stats : null
      const scene = withStats(SCENE_BY_ID[state.theme] ?? SCENE_FALLBACK, derived)
      const light = scene.light
      const skin = SKINS[scene.id] ?? SKINS[SCENE_FALLBACK.id]
      const url = entry?.status === 'ready' ? entry.url : null
      const blur = state.lite ? 0 : Math.round(state.blur / 2)
      const filter = blur > 0 ? `blur(${blur}px)` : 'none'
      const floors = glassFloors(light, stats)
      const flow = Math.max(state.glass, floors.flow)
      const sidebarAlpha = Math.max(state.glass * 0.86, floors.soft)
      const scrim = (amount) => rgba(light.shadow, Math.min(1, amount))
      const frame = `${skin.frame}px solid ${light.ink}`
      return h(
        'div',
        {
          role: 'img',
          'aria-label': t('settings.livePreview'),
          style: { ...styles.livePreview, background: light.bg },
        },
        h('div', {
          style: {
            ...styles.liveWall,
            backgroundImage: url === null ? 'none' : `url("${url}")`,
            backgroundPosition: scene.frame.position,
            filter: `brightness(${state.bright}) saturate(0.96)`,
          },
        }),
        h('div', {
          style: {
            ...styles.liveScrim,
            background:
              `linear-gradient(180deg, ${scrim(state.scrim * 0.7)} 0%, transparent 24%, transparent 62%, ${scrim(state.scrim * 1.15)} 100%),` +
              ` radial-gradient(125% 100% at 50% 42%, transparent 48%, ${scrim(state.scrim)} 100%)`,
          },
        }),
        h(
          'div',
          { style: styles.liveApp },
          h(
            'div',
            {
              style: {
                ...styles.liveSidebar,
                background: rgba(light.sidebar, sidebarAlpha),
                backdropFilter: filter,
              },
            },
            [0, 1, 2].map((row) =>
              h('span', {
                key: row,
                style: {
                  ...styles.liveRow,
                  ...(row === 0 ? { background: light.sidebarActive } : {}),
                },
              }),
            ),
          ),
          h(
            'div',
            { style: styles.liveMain },
            h(
              'div',
              {
                style: {
                  ...styles.liveFlow,
                  background: rgba(light.surface, flow),
                  backdropFilter: filter,
                },
              },
              h('span', {
                style: { ...styles.liveLine, width: '58%', background: light.inkMuted },
              }),
              h('span', {
                style: { ...styles.liveLine, width: '44%', background: light.inkMuted },
              }),
              h('span', {
                style: { ...styles.liveBubble, background: light.bubble, border: frame },
              }),
            ),
            h(
              'div',
              {
                style: {
                  ...styles.liveComposer,
                  background: rgba(light.surface, state.glass),
                  border: frame,
                  backdropFilter: filter,
                },
              },
              h('span', {
                style: { ...styles.liveLine, width: '40%', background: light.inkMuted },
              }),
              h('span', { style: { ...styles.liveSend, background: light.accent } }),
            ),
          ),
        ),
      )
    }

    /** Gallery tabs, in display order; a tab shows only when the manifest has it. */
    const GALLERY_TABS = Object.freeze(['monsters', 'bosses', 'heroes', 'maps', 'wallpapers'])

    /** Local collection gallery: sprites for the companions, maps and
     * wallpapers for the backdrop, with an inspector beside the grid. */
    function CollectionCard({ t, initialTab }) {
      const collection = useCollection()
      const state = useMapleState()
      const [tab, setTab] = React.useState(initialTab ?? 'monsters')
      const [query, setQuery] = React.useState('')
      const [slot, setSlot] = React.useState('hero')
      const [inspected, setInspected] = React.useState(null)
      React.useEffect(() => {
        loadCollection()
      }, [])
      const categories = collection.categories
      const tabs = GALLERY_TABS.filter((id) => categories.some((entry) => entry.id === id))
      const active = tabs.includes(tab) ? tab : (tabs[0] ?? tab)
      const category = categories.find((entry) => entry.id === active)
      const backdrop = active === 'maps' || active === 'wallpapers'
      const needle = query.trim().toLowerCase()
      const items = (category?.items ?? []).filter(
        (item) => needle === '' || item.name.toLowerCase().includes(needle),
      )
      const allItems = categories.flatMap((entry) => entry.items)
      const nameOf = (path) =>
        allItems.find((item) => item.id === path || item.full === path)?.name ?? path
      const previewPath = state.sceneryAsset
        ? (allItems.find(
            (item) => item.full === state.sceneryAsset || item.id === state.sceneryAsset,
          )?.id ?? state.sceneryAsset)
        : undefined
      const previewEntry = useAsset(previewPath)
      const inspectedEntry = useAsset(inspected?.id)
      const sceneryEntry = useAsset(state.sceneryAsset)
      const monsters = [state.monsters?.[0] ?? null, state.monsters?.[1] ?? null]
      const slotIndex = slot === 'm1' ? 1 : 0
      const assign = (item) => {
        if (backdrop) {
          selectBackdrop(item === null ? null : (item.full ?? item.id))
          return
        }
        if (slot === 'hero') {
          nextState(item === null ? { mascotAsset: null } : { mascotAsset: item.id, artwork: true })
          return
        }
        const next = [...monsters]
        next[slotIndex] = item === null ? null : item.id
        nextState({ monsters: next, pets: true })
      }
      const assigned = (item) => {
        if (backdrop) return state.sceneryAsset === (item.full ?? item.id)
        if (slot === 'hero') return state.mascotAsset === item.id
        return monsters[slotIndex] === item.id
      }
      const noneSelected = backdrop
        ? state.sceneryAsset === null
        : slot === 'hero'
          ? state.mascotAsset === null
          : monsters[slotIndex] === null
      return h(
        MaplePanel,
        { title: t('settings.collection') },
        h(
          'div',
          { style: styles.castHeader },
          h(
            'span',
            { style: styles.hint },
            backdrop ? t('settings.collectionBackdropHint') : t('settings.collectionHint'),
          ),
          h(
            'button',
            { type: 'button', style: styles.castShuffle, onClick: () => loadCollection(true) },
            t('settings.collectionRetry'),
          ),
        ),
        collection.status === 'loading'
          ? h('div', { style: styles.hint }, t('settings.collectionLoading'))
          : null,
        collection.status === 'missing' || collection.status === 'error'
          ? h(
              'div',
              { style: styles.collectionNote },
              h(
                'span',
                null,
                collection.status === 'missing'
                  ? t('settings.collectionMissing')
                  : `${t('settings.collectionError')} ${collection.error ?? ''}`,
              ),
              h('span', { style: styles.hint }, collection.root ?? '~/MapleStory_Collection'),
            )
          : null,
        collection.status === 'ready'
          ? h(
              'div',
              { style: styles.tabs, role: 'tablist', 'aria-label': t('settings.collection') },
              tabs.map((id) =>
                h(
                  'button',
                  {
                    key: id,
                    type: 'button',
                    role: 'tab',
                    'aria-selected': active === id,
                    onClick: () => setTab(id),
                    style: { ...styles.tab, ...(active === id ? styles.tabActive : {}) },
                  },
                  t(`settings.collection.${id}`),
                ),
              ),
            )
          : null,
        collection.status === 'ready' && category !== undefined
          ? h(
              'div',
              { style: styles.galleryLayout },
              h(
                'div',
                { style: styles.galleryMain },
                backdrop
                  ? null
                  : h(Segmented, {
                      label: t('settings.slot'),
                      value: slot,
                      options: [
                        { value: 'hero', label: t('settings.slot.hero') },
                        { value: 'm0', label: t('settings.slot.m0') },
                        { value: 'm1', label: t('settings.slot.m1') },
                      ],
                      onChange: setSlot,
                    }),
                h('input', {
                  type: 'search',
                  value: query,
                  placeholder: t('settings.search'),
                  'aria-label': t('settings.search'),
                  onChange: (event) => setQuery(event.target.value),
                  style: styles.search,
                }),
                items.length === 0
                  ? h('div', { style: styles.hint }, t('settings.searchEmpty'))
                  : h(
                      'div',
                      {
                        style: styles.collectionGrid,
                        role: 'group',
                        'aria-label': t(`settings.collection.${category.id}`),
                      },
                      h(CollectionChoice, {
                        selected: noneSelected,
                        label: backdrop
                          ? t('settings.collectionNoBackdrop')
                          : slot === 'hero'
                            ? t('settings.collectionBuiltIn')
                            : t('settings.slot.none'),
                        art:
                          !backdrop && slot === 'hero'
                            ? h(Mascot, { id: state.mascot, size: 40 })
                            : h('span', { style: styles.collectionNone }, '—'),
                        onClick: () => assign(null),
                      }),
                      items.map((item) =>
                        h(
                          'button',
                          {
                            key: item.id,
                            type: 'button',
                            'aria-pressed': assigned(item),
                            title: item.name,
                            onClick: () => {
                              assign(item)
                              setInspected(item)
                            },
                            onMouseEnter: () => setInspected(item),
                            onFocus: () => setInspected(item),
                            style: {
                              ...styles.collectionItem,
                              ...(assigned(item) ? styles.collectionItemSelected : {}),
                            },
                          },
                          h(AssetImage, {
                            path: item.id,
                            size: 48,
                            alt: item.name,
                            fit: backdrop ? 'cover' : 'contain',
                            wide: backdrop,
                          }),
                          h('span', { style: styles.collectionName }, item.name),
                        ),
                      ),
                    ),
              ),
              h(
                'div',
                { style: styles.gallerySide },
                backdrop
                  ? [
                      h(LivePreview, { key: 'preview', t, entry: previewEntry }),
                      h(BackdropSliders, { key: 'sliders', t }),
                    ]
                  : inspected === null
                    ? h('div', { style: styles.hint }, t('settings.inspectorHint'))
                    : h(SpriteInspector, { t, item: inspected, entry: inspectedEntry }),
              ),
            )
          : null,
        h(
          'div',
          { style: styles.collectionStatus },
          h('span', { style: styles.collectionStatusLabel }, t('settings.collectionCurrent')),
          h(
            'span',
            { style: styles.collectionStatusValue },
            state.sceneryAsset === null
              ? t('settings.collectionNoBackdrop')
              : `${nameOf(state.sceneryAsset)} · ${assetStatusText(sceneryEntry, t)}`,
          ),
          h(
            'span',
            { style: styles.collectionStatusValue },
            `${t('settings.slot.hero')}: ${state.mascotAsset === null ? t('settings.collectionBuiltInCurrent') : nameOf(state.mascotAsset)}`,
          ),
          [0, 1].map((index) =>
            h(
              'span',
              { key: index, style: styles.collectionStatusValue },
              `${t(index === 0 ? 'settings.slot.m0' : 'settings.slot.m1')}: ${monsters[index] === null ? t('settings.slot.none') : nameOf(monsters[index])}`,
            ),
          ),
          sceneryEntry?.status === 'error'
            ? h(
                'button',
                {
                  type: 'button',
                  style: styles.castShuffle,
                  onClick: () => retryAsset(state.sceneryAsset),
                },
                t('settings.collectionRetryImage'),
              )
            : null,
        ),
        collection.status === 'ready'
          ? h('div', { style: styles.copyright }, t('settings.collectionCopyright'))
          : null,
      )
    }

    /** Pick a random cast id for the Surprise me action. */
    function randomMascot(current) {
      const pool = CAST.filter((entry) => entry.id !== current)
      return (pool[Math.floor(Math.random() * pool.length)] ?? CAST[0]).id
    }

    /** Human name for a scene wallpaper, resolved from the manifest if ready. */
    function sceneWallpaperName(scene, collection) {
      const item = collection.categories
        .flatMap((entry) => entry.items)
        .find((entry) => entry.full === scene.wallpaper || entry.id === scene.wallpaper)
      if (item !== undefined) return item.name
      const file = scene.wallpaper.split('/').pop() ?? scene.wallpaper
      return file.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ')
    }

    /** One scene package: wallpaper strip, palette roles and a style tag. */
    function SceneCard({ t, scene, selected, onSelect }) {
      const art = useAsset(scene.wallpaper)
      const light = scene.light
      return h(
        'button',
        {
          type: 'button',
          'aria-pressed': selected,
          'aria-label': `${t(`settings.theme.${scene.id}`)} — ${t(`settings.sceneStyle.${scene.id}`)}`,
          onClick: onSelect,
          style: {
            ...styles.sceneCard,
            ...(selected ? styles.sceneCardSelected : {}),
            cornerShape: scene.geometry.corner,
          },
        },
        h(
          'span',
          { style: styles.sceneArt },
          art?.status === 'ready'
            ? h('img', {
                src: art.url,
                alt: '',
                draggable: false,
                style: { ...styles.sceneArtImage, objectPosition: scene.frame.position },
              })
            : h('span', {
                style: {
                  ...styles.sceneArtFallback,
                  background: `linear-gradient(140deg, ${light.surface}, ${light.sunken})`,
                },
              }),
          h('span', {
            style: {
              ...styles.sceneArtWash,
              background:
                'linear-gradient(180deg, transparent 28%, var(--dsw-alias-card-fill) 100%)',
            },
          }),
          h('span', { style: styles.sceneStyleTag }, t(`settings.sceneStyle.${scene.id}`)),
          selected ? h('span', { style: styles.sceneCheck }, '✓') : null,
        ),
        h('span', { style: styles.sceneName }, t(`settings.theme.${scene.id}`)),
        h('span', { style: styles.sceneTagline }, t(`settings.sceneTagline.${scene.id}`)),
        h(
          'span',
          { style: styles.sceneSwatches },
          [light.bg, light.surface, light.brand, light.accent, scene.dark.bg].map((color, index) =>
            h('span', { key: index, style: { ...styles.sceneSwatch, background: color } }),
          ),
        ),
      )
    }

    /** True when the preference equals the shipped defaults. */
    function isDefaultState(state) {
      return PERSISTED_KEYS.every((key) =>
        key === 'monsters'
          ? JSON.stringify(state.monsters) === JSON.stringify(DEFAULT_STATE.monsters)
          : Object.is(state[key], DEFAULT_STATE[key]),
      )
    }

    function MapleSettings({ t }) {
      const state = useMapleState()
      const collection = useCollection()
      const stats = useBackdropStats()
      const scene = SCENE_BY_ID[state.theme] ?? SCENE_FALLBACK
      const isDefault = isDefaultState(state)
      const [ringed, focus] = useFocusRing()
      const group = (title, scenes) => [
        h('div', { key: title, style: styles.sceneGroupTitle }, title),
        h(
          'div',
          {
            key: `${title}-grid`,
            style: styles.sceneGrid,
            role: 'group',
            'aria-label': title,
          },
          scenes.map((entry) =>
            h(SceneCard, {
              key: entry.id,
              t,
              scene: entry,
              selected: state.theme === entry.id,
              onSelect: () => selectScene(entry.id),
            }),
          ),
        ),
      ]
      const toggle = (key, titleKey) =>
        h(ToggleRow, {
          key,
          title: t(titleKey),
          hint: t(`${titleKey}Hint`),
          hintId: `maple-theme-${key}-hint`,
          checked: state[key],
          onChange: (value) => nextState({ [key]: value }),
        })
      return h(
        'section',
        { style: styles.page, 'data-maple-theme': 'settings' },
        h('style', { key: 'slider-css' }, SLIDER_CSS),
        h(
          'header',
          { style: styles.hero },
          h('span', { style: styles.heroArt }, h(MascotView, { size: 68 })),
          h(
            'span',
            { style: styles.heroText },
            h('h2', { style: styles.title }, t('settings.title')),
            h('p', { style: styles.description }, t('settings.description')),
          ),
          h('span', { style: styles.heroLeaf }, h(MapleLeaf, { size: 20 })),
        ),
        h(
          MaplePanel,
          { title: t('settings.theme') },
          group(t('settings.sceneGroup.wallpaper'), SCENES),
          group(t('settings.sceneGroup.town'), TOWN_SCENES),
          h('div', { style: styles.hint }, t('settings.themeHint')),
          h(
            'div',
            { style: styles.sceneMeta },
            h(
              'span',
              { style: styles.sceneMetaText },
              t(state.wallpaperLinked ? 'settings.sceneLinked' : 'settings.sceneCustom'),
              ' · ',
              sceneWallpaperName(scene, collection),
            ),
            state.wallpaperLinked
              ? null
              : h(
                  'button',
                  {
                    type: 'button',
                    onClick: restoreSceneWallpaper,
                    ...focus,
                    style: { ...styles.sceneRestore, ...focusRingStyle(ringed) },
                  },
                  t('settings.sceneRestore'),
                ),
          ),
          collection.status === 'missing' || collection.status === 'error'
            ? h('div', { style: styles.hint }, t('settings.sceneMissing'))
            : null,
        ),
        h(
          MaplePanel,
          { title: t('settings.backdrop') },
          h(Segmented, {
            label: t('settings.backdropMode'),
            value: state.backdrop,
            options: BACKDROPS.map((id) => ({
              value: id,
              label: t(`settings.backdrop.${id}`),
            })),
            onChange: (backdrop) => nextState({ backdrop }),
          }),
          h(BackdropSliders, { t }),
          state.backdrop === 'off'
            ? h('div', { style: styles.hint }, t('settings.backdropOffHint'))
            : null,
          toggle('paletteFollow', 'settings.paletteFollow'),
          toggle('parallax', 'settings.parallax'),
          toggle('breathe', 'settings.breathe'),
          toggle('particles', 'settings.particles'),
          toggle('lite', 'settings.lite'),
          stats === null || !state.paletteFollow || state.wallpaperLinked
            ? null
            : h(
                'div',
                { style: styles.derivedSwatches },
                h('span', { style: styles.hint }, t('settings.derived')),
                [stats.accent, stats.secondary].map((color) =>
                  h('span', {
                    key: color,
                    role: 'img',
                    'aria-label': color,
                    title: color,
                    style: { ...styles.derivedSwatch, background: color },
                  }),
                ),
              ),
        ),
        h(
          MaplePanel,
          { title: t('settings.layers') },
          toggle('enabled', 'settings.enable'),
          toggle('artwork', 'settings.artwork'),
          toggle('pixel', 'settings.pixel'),
          toggle('skin', 'settings.skin'),
          toggle('frames', 'settings.frames'),
          toggle('hud', 'settings.hud'),
          toggle('pets', 'settings.pets'),
          toggle('avatar', 'settings.avatar'),
        ),
        h(CollectionCard, { t }),
        h(
          MaplePanel,
          { title: t('settings.cast') },
          h(
            'div',
            { style: styles.castHeader },
            h('span', { style: styles.hint }, t('settings.castHint')),
            h(
              'button',
              {
                type: 'button',
                style: styles.castShuffle,
                onClick: () => nextState({ mascot: randomMascot(state.mascot) }),
              },
              t('settings.castShuffle'),
            ),
          ),
          h(
            'div',
            { style: styles.castGrid, role: 'group', 'aria-label': t('settings.cast') },
            CAST.map((entry) =>
              h(
                CastButton,
                {
                  key: entry.id,
                  selected: state.mascot === entry.id,
                  label: t(`cast.${entry.id}`),
                  onClick: () => nextState({ mascot: entry.id }),
                },
                h('span', { style: styles.castArt }, h(entry.art, { size: 44 })),
                h('span', { style: styles.castName }, t(`cast.${entry.id}`)),
              ),
            ),
          ),
        ),
        h(PalettePreview, { t }),
        state.enabled
          ? null
          : h(
              'div',
              { style: styles.note, role: 'status' },
              h(Mushroom, { size: 22 }),
              h('span', null, t('settings.disabledNote')),
            ),
        h(
          'div',
          { style: styles.footer },
          h(
            'span',
            { style: styles.hint },
            storage ? t('settings.stored') : t('settings.notStored'),
          ),
          h(
            'button',
            {
              type: 'button',
              disabled: isDefault,
              onClick: () => nextState({ ...DEFAULT_STATE, monsters: [...DEFAULT_STATE.monsters] }),
              ...focus,
              style: {
                ...styles.reset,
                ...(isDefault ? styles.resetDisabled : {}),
                ...focusRingStyle(ringed),
              },
            },
            t('settings.reset'),
          ),
        ),
      )
    }

    /* ------------------------------------------------------------------ *
     * Plugin wiring
     * ------------------------------------------------------------------ */

    /** Module-scoped so every slot component reads the same live preference. */
    let store = createStore(DEFAULT_STATE)
    let storage

    /** The one write path for the settings UI; the store subscription below
     * persists the new preference and re-applies or retracts the palette. */
    function nextState(patch) {
      store.set(patch)
    }

    function useMapleState() {
      return React.useSyncExternalStore(store.subscribe, store.get, store.get)
    }

    /** Read the browser store without letting a blocked or throwing
     * `localStorage` access take the plugin down. */
    function detectStorage() {
      try {
        return typeof localStorage === 'undefined' ? undefined : localStorage
      } catch {
        return undefined
      }
    }

    function apply(ctx) {
      storage = detectStorage()
      store = createStore(readState(storage))
      translate = ctx.locale.bind(NS)
      if (typeof window !== 'undefined') loadCollection()
      const themeService = ctx.theme
      let layerDispose
      let shapeDispose
      let appliedPaletteKey
      let shapedTheme
      let skinElement
      let skinIndex
      let skinTimer
      let wallpaperElement
      let backdropElement
      let particleUrl
      let particleKind
      let parallaxDispose
      let assetKey = ''
      const displayUrls = new Map()

      /** True when a picture covers the whole frame. */
      const framed = () => {
        const state = store.get()
        return state.enabled && state.backdrop === 'frame' && state.sceneryAsset !== null
      }

      // The hero-only backdrop is tuned on the daylight surfaces; the same
      // image reads far stronger on the dark scheme, so it is dimmed there.
      ctx.effect(() => {
        if (typeof document === 'undefined' || !document.head) return
        const tone = document.createElement('style')
        tone.setAttribute('data-maple-scenery', '')
        tone.textContent =
          'body[data-ds-dark-theme] img[data-maple-scenery]{filter:saturate(0.9) brightness(0.6)}'
        document.head.appendChild(tone)
        return () => tone.remove()
      }, 'maple-story-theme: backdrop tone')

      /** Mount or retract the component-skin stylesheet. The class index is
       * rebuilt whenever the page gains a stylesheet, so modules that load
       * after the plugin still get their rules. */
      const syncSkin = () => {
        const state = store.get()
        const wanted = state.enabled && state.skin
        if (!wanted || typeof document === 'undefined' || !document.head) {
          skinElement?.remove()
          skinElement = undefined
          return
        }
        if (!skinElement) {
          skinElement = document.createElement('style')
          skinElement.setAttribute('data-maple-skin', '')
          document.head.appendChild(skinElement)
        }
        skinIndex ??= indexClassNames(collectSelectorTexts())
        const dropped = []
        const css = composeSkin(
          withStats(currentScene(), derivedStats()),
          createSkinResolver(skinIndex),
          dropped,
          {
            backdrop: framed(),
            blur: !state.lite,
            frames: state.frames,
            pets: state.pets,
          },
        )
        if (skinElement.textContent !== css) skinElement.textContent = css
        skinElement.setAttribute('data-maple-skin-dropped', dropped.join(' '))
      }

      /** Apply or retract the palette layer to match the current preference.
       * The key covers the preset, the colors derived from a custom backdrop
       * and whether the canvas is open, so unrelated changes (a slider, a
       * toggle) never recompose the palette. */
      const syncPalette = () => {
        const state = store.get()
        const key = state.enabled
          ? `${state.theme}|${derivedStats()?.key ?? ''}|${framed() ? 'frame' : 'solid'}`
          : ''
        if (key === appliedPaletteKey) return
        if (layerDispose) {
          layerDispose()
          layerDispose = undefined
        }
        appliedPaletteKey = undefined
        if (!state.enabled) return
        layerDispose = themeService?.overrideTokens(
          PACKAGE_ID,
          paletteFor(state.theme, derivedStats(), framed()),
        )
        appliedPaletteKey = key
      }

      /** Apply or retract the geometry layer for the active scene. */
      const syncShapes = () => {
        const wanted = store.get().enabled && store.get().pixel
        const theme = store.get().theme
        if (wanted === Boolean(shapeDispose) && (!wanted || shapedTheme === theme)) return
        if (shapeDispose) {
          shapeDispose()
          shapeDispose = undefined
        }
        shapedTheme = undefined
        if (!wanted) return
        shapeDispose = themeService?.overrideTokens(`${PACKAGE_ID}/shapes`, shapeFor(theme))
        shapedTheme = theme
      }

      /** Mount or retract the wallpaper image sheet and the backdrop sheet. */
      const syncBackdrop = () => {
        const state = store.get()
        const scene = currentScene()
        const wanted = framed()
        const entry = wanted ? assetCache.get(state.sceneryAsset) : undefined
        if (wanted && entry === undefined) ensureAsset(state.sceneryAsset)
        if (typeof document === 'undefined' || !document.head) return
        const url = entry?.status === 'ready' ? displayUrls.get(state.sceneryAsset) : undefined
        if (url === undefined) {
          wallpaperElement?.remove()
          wallpaperElement = undefined
        } else {
          if (!wallpaperElement) {
            wallpaperElement = document.createElement('style')
            wallpaperElement.setAttribute('data-maple-wallpaper', '')
            document.head.appendChild(wallpaperElement)
          }
          const css = wallpaperCss(url, scene)
          if (wallpaperElement.textContent !== css) wallpaperElement.textContent = css
        }
        if (!wanted) {
          backdropElement?.remove()
          backdropElement = undefined
          return
        }
        const skin = SKINS[scene.id] ?? SKINS[SCENE_FALLBACK.id]
        if (particleKind !== skin.ornament) {
          particleKind = skin.ornament
          particleUrl = particleTile(skin.ornament, 7)
        }
        if (!backdropElement) {
          backdropElement = document.createElement('style')
          backdropElement.setAttribute('data-maple-backdrop', '')
          document.head.appendChild(backdropElement)
        }
        const css = backdropCss(state, scene, derivedStats(), backdropStats, particleUrl)
        if (backdropElement.textContent !== css) backdropElement.textContent = css
      }

      /** Prepare the paint-sized copy of the active backdrop. */
      const syncDisplayCopy = () => {
        const state = store.get()
        const path = state.sceneryAsset
        if (!framed() || path === null || displayUrls.has(path)) return
        const entry = assetCache.get(path)
        if (entry?.status !== 'ready') return
        displayCopy(path, entry.url).then((url) => {
          displayUrls.set(path, url)
          syncBackdrop()
        })
      }

      /** Analyze the active backdrop once its image is ready. Every backdrop
       * is summarized (the glass floor follows how busy it is); only a custom
       * one may also drive the palette. */
      const syncBackdropStats = () => {
        const state = store.get()
        const path = state.sceneryAsset
        if (!state.enabled || path === null) {
          setBackdropStats(null)
          return
        }
        const entry = assetCache.get(path)
        if (entry === undefined) {
          ensureAsset(path)
          return
        }
        if (entry.status !== 'ready') return
        analyzeBackdrop(path, entry.url).then((stats) => {
          if (store.get().sceneryAsset === path) setBackdropStats(stats)
        })
      }

      /** The summary the palette follows: a custom backdrop, while the switch is on. */
      const derivedStats = () => {
        const state = store.get()
        return state.paletteFollow && !state.wallpaperLinked ? backdropStats : null
      }

      /** Pointer parallax: the wallpaper leans a few pixels against the pointer. */
      const syncParallax = () => {
        parallaxDispose?.()
        parallaxDispose = undefined
        const state = store.get()
        if (!state.parallax || state.lite || !framed()) return
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        let frame = 0
        const onMove = (event) => {
          if (frame !== 0) return
          frame = requestAnimationFrame(() => {
            frame = 0
            const x = (event.clientX / window.innerWidth - 0.5) * -18
            const y = (event.clientY / window.innerHeight - 0.5) * -18
            document.documentElement.style.setProperty('--m-px', `${x.toFixed(1)}px`)
            document.documentElement.style.setProperty('--m-py', `${y.toFixed(1)}px`)
          })
        }
        window.addEventListener('pointermove', onMove, { passive: true })
        parallaxDispose = () => {
          window.removeEventListener('pointermove', onMove)
          if (frame !== 0) cancelAnimationFrame(frame)
          document.documentElement.style.removeProperty('--m-px')
          document.documentElement.style.removeProperty('--m-py')
        }
      }

      // Seats only hold our entries while they are wanted: an occupant
      // suppresses the shell's fallback, so disposing it restores the shipped
      // hero mark and sidebar logo when the switch turns off. `priority: -1`
      // makes the sidebar mark win over the shipped logo while it is mounted.
      const seats = [
        {
          slot: 'conversation.hero.frame',
          component: SceneryFrame,
          options: { id: ROW_ID, order: 10 },
          wanted: () => true,
        },
        {
          slot: 'conversation.chat.user.before',
          component: UserAvatar,
          options: { id: ROW_ID, select: () => true },
          wanted: () => true,
        },
        {
          slot: 'conversation.input.dock',
          component: MoodSensor,
          options: { id: `${ROW_ID}-sensor`, order: 90 },
          wanted: () => store.get().enabled && store.get().pets,
        },
        {
          slot: 'conversation.composer.dock',
          component: StatusBars,
          options: { id: `${ROW_ID}-hud`, order: 50, locale: NS },
          wanted: () => store.get().enabled && store.get().hud,
        },
        {
          slot: 'conversation.input.overlay',
          component: PetLayer,
          options: { id: `${ROW_ID}-pets`, order: 10, locale: NS },
          wanted: () => store.get().enabled && store.get().pets,
        },
        {
          slot: 'conversation.hero.brand.mark',
          component: HeroBrandMark,
          options: {},
          wanted: () => store.get().enabled && store.get().artwork,
        },
        {
          slot: 'sidebar.brand.mark',
          component: SidebarBrandMark,
          options: { priority: -1 },
          wanted: () => store.get().enabled && store.get().artwork,
        },
      ].map((seat) => ({ ...seat, available: false, dispose: undefined }))
      const syncSeats = () => {
        for (const seat of seats) {
          if (!seat.available) continue
          if (seat.wanted()) {
            if (!seat.dispose) {
              seat.dispose = ctx.slots.register(
                { name: seat.slot, ...seat.options },
                seat.component,
              )
            }
          } else if (seat.dispose) {
            seat.dispose()
            seat.dispose = undefined
          }
        }
      }

      const refresh = () => {
        syncPalette()
        syncShapes()
        syncSkin()
        syncDisplayCopy()
        syncBackdrop()
        syncSeats()
        syncParallax()
      }

      ctx.effect(() => {
        refresh()
        return () => {
          if (layerDispose) {
            layerDispose()
            layerDispose = undefined
          }
          appliedPaletteKey = undefined
          if (shapeDispose) {
            shapeDispose()
            shapeDispose = undefined
          }
          shapedTheme = undefined
          skinElement?.remove()
          skinElement = undefined
          wallpaperElement?.remove()
          wallpaperElement = undefined
          backdropElement?.remove()
          backdropElement = undefined
          parallaxDispose?.()
          parallaxDispose = undefined
        }
      }, 'maple-story-theme: layers')
      ctx.effect(
        () => () => {
          for (const seat of seats) {
            seat.dispose?.()
            seat.dispose = undefined
          }
          setMood('idle')
        },
        'maple-story-theme: seats',
      )
      if (
        typeof document !== 'undefined' &&
        document.head &&
        typeof MutationObserver === 'function'
      ) {
        const observer = new MutationObserver(() => {
          skinIndex = undefined
          clearTimeout(skinTimer)
          skinTimer = setTimeout(syncSkin, 120)
        })
        observer.observe(document.head, { childList: true })
        ctx.effect(
          () => () => {
            observer.disconnect()
            clearTimeout(skinTimer)
          },
          'maple-story-theme: skin watcher',
        )
      }
      ctx.effect(
        () =>
          store.subscribe(() => {
            writeState(storage, store.get())
            syncBackdropStats()
            refresh()
          }),
        'maple-story-theme: preference',
      )
      ctx.effect(
        () =>
          subscribeAssets(() => {
            const state = store.get()
            const backdrop = state.sceneryAsset ? assetCache.get(state.sceneryAsset)?.status : ''
            const hero = state.mascotAsset ? assetCache.get(state.mascotAsset)?.status : ''
            // The paths belong in the key: a backdrop that was never loaded
            // becomes ready without its status differing from the last one's.
            const key = `${state.sceneryAsset}:${backdrop}|${state.mascotAsset}:${hero}`
            if (key === assetKey) return
            assetKey = key
            syncBackdropStats()
            refresh()
          }),
        'maple-story-theme: assets',
      )
      ctx.effect(() => subscribeStats(refresh), 'maple-story-theme: derived palette')
      ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'maple-story-theme: dictionaries')

      // Another tab writing the same key is the only external preference write.
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        ctx.effect(() => {
          const onStorage = (event) => {
            if (event.key !== null && event.key !== STORAGE_KEY) return
            store.set(readState(storage))
          }
          window.addEventListener('storage', onStorage)
          return () => window.removeEventListener('storage', onStorage)
        }, 'maple-story-theme: storage sync')
      }

      for (const seat of seats) {
        ctx.slots.inject(seat.slot, () => {
          seat.available = true
          syncSeats()
          return () => {
            seat.available = false
            seat.dispose?.()
            seat.dispose = undefined
          }
        })
      }
      ctx.slots.inject('settings.section', () =>
        ctx.slots.register(
          {
            name: 'settings.section',
            id: ROW_ID,
            order: 62,
            label: () => ctx.locale.bind(NS)('settings.nav'),
            locale: NS,
          },
          MapleSettings,
        ),
      )
      ctx.slots.inject('settings.section.icon', () =>
        ctx.slots.register(
          {
            name: 'settings.section.icon',
            id: ROW_ID,
            order: 62,
            locale: NS,
          },
          SettingsIcon,
        ),
      )
    }

    const internals = {
      PACKAGE_ID,
      ROW_ID,
      NS,
      STORAGE_KEY,
      MAPLE_TOKENS,
      SHAPE_TOKENS,
      SCENES,
      TOWN_SCENES,
      ALL_SCENES,
      SCENE_BY_ID,
      SCENE_FALLBACK,
      THEME_IDS,
      BACKDROPS,
      PERSISTED_KEYS,
      paletteFor,
      shapeFor,
      composeTokens,
      selectScene,
      selectBackdrop,
      restoreSceneWallpaper,
      hexToRgb,
      rgbToHex,
      rgbToHsl,
      hslToRgb,
      contrastRatio,
      withLightness,
      ensureContrast,
      fitLightness,
      analyzePixels,
      analyzeImage,
      displayCopy,
      deriveRoles,
      alphaFloor,
      glassFloors,
      withStats,
      particleTile,
      frameArtUrl,
      FRAME_ART,
      FRAME_MATERIALS,
      wallpaperCss,
      backdropCss,
      tripleAttributes,
      backdropRules,
      FRAME_RULES,
      PRESS_RULES,
      PET_RULES,
      LIGHT_TOKENS,
      DARK_TOKENS,
      SWATCHES,
      SKINS,
      ORNAMENTS,
      SKIN_MODULES,
      SKIN_RULES,
      readClassToken,
      indexClassNames,
      createSkinResolver,
      resolveSelector,
      relativeLuminance,
      inkOn,
      blendHex,
      skinVariables,
      composeSkin,
      DEFAULT_STATE,
      en,
      zh,
      CAST,
      CAST_BY_ID,
      CollectionCard,
      MaplePanel,
      Slider,
      Segmented,
      SpriteInspector,
      LivePreview,
      MoodSensor,
      StatusBars,
      ContextPanel,
      LedgerPanel,
      TipPopover,
      formatTokens,
      tokenTotals,
      contextSplit,
      fill,
      anchorRect,
      placeOver,
      PetLayer,
      Pet,
      contextOccupancy,
      turnFill,
      countTurnSteps,
      petSize,
      isDefaultState,
      setMood,
      setBackdropStats,
      seedAsset,
      setCollection,
      heroSceneParts,
      readState,
      writeState,
      createStore,
      getStore: () => store,
    }

    return {
      inject,
      apply,
      ...(globalThis.__MAPLE_THEME_TEST__ ? { __internals: internals } : {}),
    }
  },
})
