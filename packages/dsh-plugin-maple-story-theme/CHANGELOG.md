# @codeasier/dsh-plugin-maple-story-theme

## 0.1.11

### Patch Changes

- d9cb0bb: Add classic MapleStory chat bubbles and polish every scene. The rings page now groups the plain bubble, eight classic chat bubbles modeled on old MapleStory chat — Say, Whisper, Party, Friend, Guild, Alliance, Megaphone and Super Megaphone — and the six scene rings. The six chat channels get original badges and short down-right speech tails; the two megaphones become striped broadcast banners; all fills mix the channel or ring accent into the current scene bubble at a mode-aware share so dark themes keep readable ink. Each scene's plain bubble now carries its own frame weight, brand-tinted outline, speech corner, gloss streak and halo, and selected rows and tabs pick up the scene glow. Palettes, corners, crops and border art were recalibrated to separate neighbouring scenes while links, primary fills, the Go gradient, input borders, Q&A headers and focus rings meet stronger contrast targets; the sidebar column now frosts the wallpaper like the chat column.

## 0.1.10

### Patch Changes

- c45860d: Style the assistant question and user answer block. The client renders the recorded reply through a user bubble that carries no chat-bubble marker, so it fell back to the plain client surface; it now receives the same ring and quest-paper frame as other user bubbles. Inside, each question gets a brand-tinted header tag and Q marker, answers sit in a highlighted answer plate with an A marker, and multiple questions are separated by a dashed rule.

## 0.1.9

### Patch Changes

- 2cff209: Align the chat content boxes on one axis. The chat column now reserves a portrait gutter on each side, so the assistant reply card, tool and edited-file cards, the player's bubble and the composer share the same left and right content edges instead of each being offset by a portrait; the column adds both gutters whenever either portrait is enabled, so toggling one does not shift the content sideways. The assistant portrait now hangs off the response row itself, which also shows it while a reply streams and removes its dependence on the settled selection marker.

## 0.1.8

### Patch Changes

- 481c9e9: Let a private build carry the local collection. `collectionRoot: bundled` makes the Host read `assets/collection` inside the installed package, and `node scripts/pack-collection.mjs` produces a private tarball with the artwork inside it for installing on another device of your own. The published package still ships no Nexon artwork: keep that tarball private and do not publish or redistribute it.

## 0.1.7

### Patch Changes

- 53a51a3: Make a device without the local collection explain itself instead of reading as a failure. The gallery tab now says the collection is optional, shows the folder it looks for, points at `collectionRoot` when the folder lives elsewhere, and offers a jump to the built-in cast; the summary line names the preset backdrop and the built-in portrait rather than a failed image load. The collection is local artwork and is not shipped with the plugin, so a second device starts without it until the folder is copied over.

## 0.1.6

### Patch Changes

- c6ca4f3: Preview the portrait result in the collection inspector. The sprite is shown mirrored or kept exactly as the selected portrait slot will draw it, with the outcome named underneath, so switching between left, right and front is visible immediately. Choosing the facing the folder already implies now clears the exception instead of storing a duplicate one, which previously made **Restore default** appear without changing the picture.

## 0.1.5

### Patch Changes

- 5090abb: Give collection sprites a facing. The gallery inspector shows the folder default — monsters and bosses look left, heroes look right — and can set one sprite to left, right or front; the exceptions persist in `dsh.maple-story-theme.facing.v1`. The assistant portrait now looks right and my own portrait looks left, so a sprite drawn the other way is mirrored as a portrait, a front-facing drawing is never flipped, and the party preview shows the same orientation as the chat.

## 0.1.4

### Patch Changes

- 9446c12: Give reading Markdown a Maple Story layer: assistant replies sit on a translucent quest-paper card with scene corners and a faint corner seal; headings become an ornamented chapter rule, a ribboned section bar, a side-bar subsection and a small tag; unordered bullets use the scene ornament; quotes become scroll cards; tables become ruled ledgers with a plate header, zebra rows and hover traces; bold runs carry a scene-tinted marker stroke; task checkboxes, inline code, links, rules, images and footnotes follow the same plates. Compact reasoning rows keep the lighter base sheet; Markdown in documents, plans and tools gets the same reading type without the card, and wide tables scroll inside the reply card.
- 9446c12: Place each user message at the upper-left of the player portrait, with the timestamp/copy/rewind row below the bubble, and finish the bubble's speech corner cleanly instead of drawing a loose tail. Add equippable chat bubble rings under Settings → Maple Story Theme → Rings (maple leaf, snow crystal, blossom, starlight, clockwork and neon): each ring changes the bubble border, tint and corner studs, while No ring keeps the plain bubble. The original layout returns when the portrait is turned off.

## 0.1.3

### Patch Changes

- ef4d223: Keep the theme working on DeepSeek Harness 0.3. The client now wraps each list-slot entry in a `[data-slot-item]` anchor, so the composer HUD matches the native stat pills as descendants and hides them again; the compact task rail, pet clearances and conversation bottom gutter accept both the old and wrapped outlet. Markdown styles now resolve the 0.3 CSS-module hash naming, and `engines.dsh` widens to `>=0.2.2-rc.5 <0.4.0` so the release installs on 0.3.x.
- ef4d223: Give the client's global pages — Plugins, Plugin market, and every other page mounted in the main slot — the same glass panel as the conversation, and frost the Plugins page's sticky bar while its rows scroll under it.

## 0.1.2

### Patch Changes

- 84fdacb: Refresh the settings-page screenshots shipped in `docs/`: they now show the
  current wardrobe layout with the classic maple leaf header, the equipped-scene
  preview card and the full eleven-preset grid, in both languages.

## 0.1.1

### Patch Changes

- 97c331c: Use the classic MapleStory maple leaf for every brand mark instead of the 🍁
  emoji: the sidebar logo, the blank-session hero corner, the settings header and
  the leaf ornament silhouette now share one six-lobed path traced from the
  public-domain MapleStory wordmark. The mark keeps its classic red on light
  surfaces and switches to a lightened red on the dark scheme so it stays legible.

Changes to this package are documented here by Changesets. See the repository
[CHANGELOG conventions](../../CONTRIBUTING.md#changesets).

## 0.1.0

- Ship eleven scene presets — six wallpaper scenes and five classic towns — each
  pairing a picture from the local collection with its own light/dark palette
  (136 alias tokens) and its own component geometry: corner treatment, radius
  scale, scrollbar gauge and shadow depth, so one click restyles the whole
  client while light/dark still follows Settings → Appearance.
- Paint a chosen map or wallpaper over the whole window behind translucent glass
  panels, with live sliders for wallpaper blur, scrim strength, panel opacity and
  brightness, plus mouse parallax, a slow breathing zoom and scene particles. A
  custom picture drives the accent, highlight, bubble and scrollbar colors with
  contrast clamps, and the panel opacity is raised only as far as text contrast
  over the picture requires.
- Restyle the interface parts themselves: plate-and-frame window chrome, pixel
  nine-slice frames on dialogs and cards, pressed send/switch/tab states, a chat
  bubble with a tail, code blocks, menus, the command palette and a readable
  composer, all in light and dark mode.
- Stand a chosen hero and up to two chosen monsters on the composer: they breathe
  while idle, hop with a `...` bubble while waiting, wiggle with a `!` while
  tokens stream, cheer when a run ends, and answer clicks with a hit animation
  and a damage number, MISS or LOVE. The same hero can appear beside the
  messages you send.
- Put HP and EXP bars in the composer dock. HP is the context left, and clicking
  it opens a card with the same figures as the client's context meter (used and
  window tokens, and the system prompt / tool definitions / messages split). EXP
  is the turn count: the level is how many turns the session has run, and the bar
  fills with the steps of the turn in progress; clicking it opens the session
  ledger — turns and steps, this turn's steps, tokens spent, cache-hit share and
  decode speed. The client's own stat chips and context ring hide while the bars
  are on.
- Browse `~/MapleStory_Collection` from the settings page: monsters, bosses,
  heroes, maps and wallpapers with search, wrapped names, hero and pet slot
  assignment, a sprite inspector (pixel size, bytes, frame count) and a live
  preview. Animated sprites stay animated, and a built-in cast covers machines
  without the collection.
- Serve the collection from the host half: a manifest with dimensions, byte size
  and frame count per item, image routes with downscaling, and an asset cache.
- Keep every preference — scene, backdrop reach, sliders, frames, bars,
  companions, avatar — in the browser's local storage, with one-click restore to
  the defaults and no residue when the plugin is disabled.
