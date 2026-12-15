# @codeasier/dsh-plugin-maple-story-theme

A Maple Story-inspired theme for the [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)
(`dsh`) Web and Desktop client. It ships eleven scene presets — six wallpaper
scenes and five classic towns — each pairing a picture from the local
collection with its own light/dark palette and its own component geometry. A
chosen map or wallpaper can cover the whole window behind translucent glass
panels, a pet and up to two monsters keep company on the composer, and the
HP and EXP bars carry the session's state — context left on one, the turn count
on the other, each opening a maple card with its figures. A chosen hero or monster
appears beside your messages and on the blank new-session screen; the built-in cast
covers machines without the collection.

This is a community plugin for
[codeasier/dsh-plugins](https://github.com/codeasier/dsh-plugins). It ships a
bundle patch, localized display metadata, an original icon, and an
[`engines.dsh`](https://github.com/codeasier/dsh-plugins/blob/main/docs/manifest-reference.md#compatibility)
compatibility range, so it installs, updates, and is versioned independently of
every other plugin in this repository.

> Unofficial fan theme. It is not affiliated with, endorsed by, or licensed by
> Nexon. The built-in cast is original artwork; the brand mark redraws the
> classic six-lobed leaf from the public-domain MapleStory wordmark (below the
> threshold of originality, and a Nexon trademark used only to label this fan
> theme). The optional local collection contains MapleStory assets © Nexon and is
> read from the user's disk, never bundled with or redistributed by this plugin.

## Install

### DeepSeek Harness CLI

```sh
dsh plugin --profile web add @codeasier/dsh-plugin-maple-story-theme
```

Restart the app when the profile does not run with HMR.

### DeepSeek Harness Desktop

Open **Plugins** in the Desktop window and install `@codeasier/dsh-plugin-maple-story-theme`, or use
the command runtime bundled with the app. The npm `dsh` CLI cannot manage the
Electron-owned `desktop` profile. See
[Install on Desktop](https://github.com/codeasier/dsh-plugins/blob/main/docs/install/desktop.md).

### From this checkout

```sh
pnpm install && pnpm build
pnpm install:local dsh-plugin-maple-story-theme --profile web
```

## What it does

The plugin is a skin, not a replacement theme registry. It calls
`ctx.theme.overrideTokens` with a curated alias-token palette covering the
surface, text, state, code, sidebar, and control tokens the client reads, so
the **Light**, **Dark**, and **System** choices in **Settings → General → Appearance** keep
working, the operating-system color scheme still flips the interface, and the
Appearance control keeps showing the real preference.

- **A cast of heroes and monsters.** Ten original chibi characters: five job
  heroes (swordsman, magician, bowman, rogue, pirate) and five critters
  (mushroom, slime, snail, piglet, stump), all drawn as flat SVG for this
  plugin. Pick one under **Built-in cast** on the settings page; it becomes the
  user portrait and the blank-session mark, and **Surprise me** shuffles the
  roster. The cast stands in whenever the collection is missing or no
  collection sprite is chosen.
- **Eleven scene presets.** Each card on the settings page is a complete scene: a
  picture from `~/MapleStory_Collection`, a 136-token light/dark palette derived
  from that artwork, and a component geometry (corner treatment, radius scale,
  scrollbar gauge, shadow depth). Choosing a card switches all three at once and
  sets that picture as the backdrop. Choosing a different picture afterwards
  keeps the preset's surfaces and marks the backdrop as custom, with a **Use the
  preset backdrop** action to link it again. Choosing another scene's own
  picture from the gallery switches to that scene; any other image keeps the
  current preset.
- **Backdrop and glass.** A chosen map or wallpaper can cover the whole window:
  a fixed layer behind the app, with the sidebar, the conversation, the
  composer, the header, the right sidebar and the client's global pages (Plugins,
  Plugin market and the like) turned into translucent glass
  panels that blur it (`backdrop-filter`). A soft vignette and a top/bottom
  gradient scrim sit on the wallpaper. Four sliders in the **Backdrop and glass**
  panel apply live: wallpaper blur (0–32 px, default 14), scrim strength (0–80 %, default
  30 %), panel opacity (45–95 %, default 62 %) and wallpaper brightness
  (40–110 %, default 100 %). The page also measures the picture and raises the
  panel opacity only as far as text contrast requires, so a busy picture gets a
  denser chat panel and a calm one stays see-through. Pictures too large to
  paint directly (a stylesheet refuses a data URL over about 2 MB) are redrawn
  to at most 2560×1440 and re-encoded as WebP, which keeps the transparency of
  the town maps. **Backdrop reach** has three values: whole window (default),
  blank session only, off.
- **Colors follow the picture.** A custom (non-preset) backdrop sets the accent,
  highlight border, user-bubble and scrollbar colors, re-derived with contrast
  clamps, while surfaces and text keep the preset's; the two sampled colors are
  shown on the settings page. Presets keep their hand-tuned palette. The switch
  **Colors follow the backdrop** turns this off.
- **Motion.** Mouse parallax (the wallpaper leans a few pixels against the
  pointer), a slow breathing zoom (off until it is switched on) and falling
  particles that match the scene (leaf, star, snowflake, petal, spark).
  **Performance mode** turns off the live blur, parallax and particles while
  panels stay translucent. All animation is CSS transforms on fixed layers;
  nothing is appended to `document.body`.
- **Classic window look.** Each scene has its own corner artwork, surface highlights,
  shadows and plain-bubble finish — frame weight, brand-tinted outline, speech corner,
  gloss streak and halo — and its palette is tuned apart from its nearest twin.
  Selected rows and tabs pick up the scene glow, and the sidebar column frosts the
  wallpaper like the chat column. The composer uses a focus halo, file icons sit in
  type-colored slots, and text and tool activity stay unframed. Sprites are shown at
  whole-pixel scale with `image-rendering: pixelated`.
- **Status bars.** Two bars in the composer's own dock, and the row they use
  is otherwise ours: the client's stat chips and its context ring hide while the
  bars are on, and come back with them off.
  - **HP** is the context left. Clicking it opens a maple card with the same
    figures as the client's own context meter — used and window tokens, plus the
    system prompt / tool definitions / messages split.
  - **EXP** is the turn count: the level is how many turns the session has run,
    and the bar fills with the steps of the turn in progress, restarting at 0
    on every new turn (each step adds less than the last, so the bar keeps
    moving without a fixed step budget). Clicking it opens the session ledger:
    turns and steps, this turn's steps, tokens spent, the cache-hit share and
    decode speed.
- **Companions.** The main pet stands on the composer's top edge; up to two
  chosen monsters patrol that edge and turn at its ends. They breathe when
  idle; while the session runs they hop with a `...` bubble while waiting and
  wiggle with a `!` while tokens stream; they cheer once when a run ends.
  Clicking one plays a hit animation and floats a damage number, MISS or LOVE.
  **My portrait** stands below and to the right of each message you send, so
  the bubble floats at its upper-left while the time and action row sits below,
  like a player speaking; it uses the client's own
  `conversation.chat.user.before` seat. Both portraits sit in dedicated side
  gutters, so the assistant's reply card, tool and edited-file cards, your
  bubble and the composer share one content axis; the assistant portrait also
  shows while a reply is still streaming. **Chat bubble rings** (Settings → Maple
  Story Theme → Rings) come in three groups: the plain bubble; eight classic chat
  bubbles modeled on old MapleStory’s Say, Whisper, Party, Friend, Guild, Alliance,
  Megaphone and Super Megaphone channels; and six scene rings — maple leaf, snow
  crystal, blossom, starlight, clockwork and neon. The classic rings add original
  channel badges, short speech tails for the six chat channels and striped
  broadcast banners for the two megaphones; every shape is drawn for this theme.
  **No ring** keeps the plain scene bubble.
- **Question blocks.** When the assistant asks you to choose and you answer,
  the recorded reply is drawn as a quest-paper card rather than a plain client
  bubble: each question gets a small header tag and a `Q` marker, and each
  answer sits in a highlighted plate with an `A` marker. The card uses the
  equipped bubble ring and follows the same left/right content axis as the
  surrounding messages.
- **Local collection gallery.** When `~/MapleStory_Collection` exists, **Local
  collection** on the settings page lists its monsters (15 animated GIFs),
  bosses (31 animated GIFs), heroes (26), maps (23) and wallpapers in tabs.
  Each preset previews its own frame, emblem and palette. Known MapleStory 2 assets
  are excluded without deleting local files. Retired backgrounds revert to the
  current scene’s wallpaper. A search box filters by name; names wrap to two lines instead of being
  cut off. The sprite tabs assign the clicked sprite to you, the assistant, the main pet, pet 1 or pet
  2. Pointing at a sprite shows it in an inspector at pixel scale with its
  pixel size, file size and frame count. Each sprite also carries a **facing**:
  the inspector reads the folder's
  convention (monsters and bosses look left, heroes look right) and lets one
  sprite be set to left, right or front. The two portrait slots use it to look
  toward the conversation — the assistant portrait faces right and my own
  portrait faces left — so a sprite drawn the other way is mirrored, while a
  front-facing drawing is never flipped. The inspector previews the selected
  portrait slot: the artwork is shown mirrored or kept exactly as the chat will
  draw it, with the result named underneath, and choosing the folder default
  clears an exception instead of storing a duplicate. The party preview shows
  the same orientation the chat will. The Maps and Wallpapers tabs show a
  miniature sidebar + chat + composer over the chosen picture with the same four
  sliders. The Host reads the images through two authenticated
  `/api/maple-story-theme/*` routes; the browser converts each image to a data
  URL on demand. Nothing is copied into the package or the repository, and the
  UI falls back to the built-in cast when the collection is absent or a chosen
  file fails to load. On a device without the folder, the gallery tab explains
  how to add it, names the fallback backdrop and offers a jump to the built-in
  cast instead of reporting a load failure.
- **Outfits.** Star items or filter each gallery tab by recent picks. Save up to 24 named
  looks locally and undo the last shuffle or outfit switch while settings stay open.
  Copy a saved outfit as JSON and paste it to import under an unused name. Import
  never equips automatically. Images, favorites and history are not included.
- **Eleven coordinated palettes.** **Henesys sundial** (parchment, terracotta
  and fountain teal), **Ellinia ember night** (indigo night and firelight
  amber), **Black Heaven gold** (ink black, leaf gold and moonlight steel),
  **Kerning neon rain** (charcoal plum with magenta and cyan signage), **El
  Nath aurora** (glacier white, polar navy and cyan light) and **Sakura shrine
  road** (blossom cream, rose and sky blue), plus the five classic towns, each
  using a rendered town panorama from the collection: **Henesys — sunlit
  greens** (`maps/100000000_Henesys.png`; warm sun over grass and timber),
  **Ellinia — deep grove violet** (`maps/101000000_Ellinia.png`; violet hush
  under the great trees), **Orbis — gilded clouds** (`maps/200000000_Orbis.png`;
  white towers and gold leaf above the clouds), **Ludibrium — toy-block blue**
  (`maps/220000000_Ludibrium.png`; bright blocks, clockwork and balloons) and
  **Temple of Time — old starlight** (`maps/270000000_Temple_of_Time.png`;
  indigo stone under a clockwork sky). Every scene supplies both modes, and the
  **Light**, **Dark**, or **System** choice in Appearance still decides which
  one is used.
- **Layer switches.** The **Layers** card turns each layer on or off on its
  own: the palette, the character artwork, the scene component styling, the
  deep component skin, the classic window frames, the status bars, the
  companions and the message avatar. The glass panels and the window frames
  are drawn by the component skin, so they follow its switch.
- **Component styling, not only colors.** Every surface, border, button, menu,
  code block, tooltip and state color comes from the scene roles, and the
  geometry layer moves the radius scale, `corner-shape` (bevel, scoop, notch or
  round), scrollbar gauge and shadow depth with the scene. **Scene component
  styling** on the settings page turns the geometry layer off while keeping the
  palette.
- **A deep component skin.** A third layer restyles the parts themselves. The
  sidebar's new-session button becomes a glossy plate with an ink frame and a
  bottom lip, panel icons sit in beveled slots, and the current session row,
  the switcher tabs and the project card each become a plate. The chat bubble
  gets a ring frame and corner studs, with the selected character below-right
  of it. Tool rows,
  process groups, code blocks (with a title plate), the composer (an ornament
  resting on its frame, cleared where the companions stand), the send button,
  menus, dialogs, toasts, switches and inputs all take the game's window frame,
  plates and highlights. Frame weight, lip, gloss, rim glow and the ornament
  (leaf, star, snowflake, petal, spark) differ per scene, and **Deep component
  skin** on the settings page turns the layer off on its own. The skin never
  spells a client class name: it reads the page's stylesheets, finds each
  module by its member names, and drops the rules whose classes a build does
  not have, so a client upgrade loses one rule at a time instead of the whole
  sheet.
- **Markdown reading style.** Assistant replies sit on a translucent quest-paper
  card with the scene's corner artwork and a faint corner seal. Headings become
  an ornamented chapter rule, a ribboned section bar, a side-bar subsection and
  a small tag; unordered bullets use the scene ornament (a maple leaf,
  snowflake, petal, star, clock or bolt, depending on the scene); quotes read as
  scroll cards, tables as ruled ledgers with zebra rows and images as framed
  windows. Bold runs carry a scene-colored marker stroke, task checkboxes use
  the brand plate, and inline code, links, rules and footnotes follow the same
  plates. Compact reasoning rows keep the lighter base sheet; Markdown in
  documents, plans and tools gets the same typography without the reply card,
  and wide tables scroll inside the reply card instead of breaking out of it.
- **Wardrobe.** Open **Settings → Maple Story Theme** for scenes, companions,
  interface, backdrop and gallery. Hover or focus a scene to try it, then click
  to save it. The light/dark preview does not change the host appearance.
  Each section has a reset button alongside the global restore option.
- **Character artwork.** The sidebar shows the classic MapleStory maple leaf. Choose separate portraits for your
  messages and assistant responses in the gallery. Drag any pet to a position in
  the window; double-click it to return it to the composer or reset all pets
  from Party. Positions are stored locally, independently of outfits.
- **Persistence.** Every switch, the scene, the chosen built-in character, the
  hero and pet sprites, the backdrop, the four backdrop values and whether the
  backdrop is the scene's own picture are stored in `localStorage` under
  `dsh.maple-story-theme.v1` for the current DSH origin. The key is unchanged
  from earlier versions: a snapshot written by an older version loads, and the
  fields it lacks take their defaults. Removing the plugin removes every
  layer; the stored preference is ignored while the plugin is absent.
- **Safe fallback.** Turning **Use the Maple Story palette** off retracts every
  layer at once — palette, geometry, skin, backdrop sheets, status bars,
  companions and artwork — and leaves the plugin installed; the settings page
  stays available so the theme can be turned back on.

The palette covers the token groups the client actually reads: background and
surface layers, borders, brand and button fills, label hierarchy, semantic state
colors, cards, Markdown and code surfaces, tooltips, toasts, scrollbars,
menus, the sidebar (including the macOS glass washes), message bubbles, the
composer, illustrations, and chart accents.

## Configuration

The Host declares one optional key:

| Key | Type | Default | Meaning |
|---|---|---|---|
| `collectionRoot` | string | `~/MapleStory_Collection` | Directory the collection routes read, or `bundled` for the copy inside a private build. `~` expands to the home directory. |

Override it in the profile's `cordis.patch.yml` when the collection lives
elsewhere:

```yaml
- id: maple-story-theme
  name: '@codeasier/dsh-plugin-maple-story-theme'
  config:
    collectionRoot: /Users/me/MapleStory_Collection
```

`config` is replaced wholesale, never deep-merged.

### Private build with the collection

The published package never carries the artwork, so a second device starts
without a collection. To make a one-file offline install for devices you own,
run this from the repository checkout:

```sh
node scripts/pack-collection.mjs            # reads ~/MapleStory_Collection
node scripts/pack-collection.mjs --source /path/to/MapleStory_Collection
```

The script packs the normal release file list, copies the collection into
`assets/collection`, and writes a private tarball to `.pack/`. Install it on the
other device with `dsh plugin --profile <profile> add <tarball>`: the Host reads
the bundled copy automatically when `~/MapleStory_Collection` is absent, and
`collectionRoot: bundled` forces it even when the home folder exists. The
bundled copy is read-only and goes through the same path checks as a folder on
disk.

Keep the tarball private: it contains Nexon artwork that is not covered by this
package's MIT license, so do not publish it, commit it, or hand it out.

The Host registers two read-only routes. `GET /api/maple-story-theme/manifest`
returns manifest version 2 with the categories `monsters`, `bosses`, `heroes`,
`stills`, `maps` and `wallpapers`; every item carries its width, height, byte
size, frame count and an animated flag, and maps and wallpapers also carry the
full-size original's size. `GET /api/maple-story-theme/asset?path=...` serves
one image from `sprites/monsters`, `sprites/bosses`, `sprites/png`,
`heroes/sprites`, `thumbs/maps`, `maps`, `thumbs/wallpapers_desktop` and
`wallpapers/desktop`. Both accept only allowed folders and image extensions,
reject `..`, absolute paths, and backslashes, and confirm the realpath stays
inside the collection root. Image responses are private-cached for one hour.
There is no external network request and no model-facing behavior.

**Asset notice.** The collection's characters, monsters, maps, and wallpapers
are © NEXON Korea / MapleStory and are collected for personal fan use. They are
not part of this package, are not covered by its MIT license, and must not be
redistributed or sold.

## Compatibility

| Plugin | DeepSeek Harness | Node.js |
|---|---|---|
| `0.1.x` | `>=0.2.2-rc.5 <0.4.0` | `>=22.18.0` |

DeepSeek Harness 0.3 wraps each list-slot entry in a `[data-slot-item]`
anchor; the theme's dock, task rail, pet gutter and Markdown selectors accept
both the 0.2.x and 0.3.x layouts. Verified against the 0.2.2-rc.5 DOM and the
0.3.0-rc.1 slot layout in a rendered fixture.

## Develop

```sh
pnpm --filter @codeasier/dsh-plugin-maple-story-theme build
pnpm --filter @codeasier/dsh-plugin-maple-story-theme test
pnpm --filter @codeasier/dsh-plugin-maple-story-theme typecheck
```

`pnpm build` bundles `client.js` and the modules in `src/client/` into the single loader script `dist/client.iife.js`. Read
[Client UI](https://github.com/codeasier/dsh-plugins/blob/main/docs/client-ui.md)
before changing it. `src/client.test.ts` loads the source entry through a fake
`window.__ModuleLoader__`, and `src/index.test.ts` drives the Host routes
against a temporary collection, so palette completeness, slot registration and
the manifest are covered without a browser.

What was checked for this version: the window-wide backdrop with glass panels
(light mode), the status bars, the companions on the composer, the assistant
avatar, the window frames on the settings dialog, the settings page with
search, slot assignment and inspector, and the collection manifest v2 were
exercised on a live DSH Desktop page. Dark mode, a town map behind the glass, a
custom wallpaper with derived colors and the full settings page in those states
were exercised on a static fixture built from that page's own DOM and
stylesheets. Not checked: frame rate (the app window was hidden during
testing, so animation frames could not be measured) and the hover, press and
focus feedback in motion. The 123 unit tests pass.

## License

MIT
