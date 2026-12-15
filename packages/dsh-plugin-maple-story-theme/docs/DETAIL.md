The plugin stacks three layers: the 136-token alias palette, the per-scene
geometry layer, and a deep component skin that restyles the parts themselves —
sidebar rows, the chat bubble, tool rows, code blocks, the composer, menus and
dialogs — with the game's window frames, plates and highlights.

Eleven scene presets (six wallpaper scenes and five classic towns) each bring a
picture from the local collection. A chosen map or wallpaper can cover the
whole window behind translucent glass panels that blur it, under a vignette and
gradient scrim, with sliders for wallpaper blur, scrim strength, panel opacity
and brightness; a custom picture also sets the accent, highlight, bubble and
scrollbar colors.

HP and EXP bars under the composer: HP is the context left, and clicking it
opens the same breakdown the client's own context meter shows; EXP is the turn
count, its bar fills with the steps of the turn in progress, and clicking it
opens the session ledger — turns and steps, tokens spent, cache share and
decode speed. The client's stat chips and context ring hide while the bars are
on. The hero and up to two monsters stand on the composer's edge
and react to the session. The collection gallery adds search, slot assignment
and a sprite inspector with a per-sprite facing: the inspector reads the
folder convention (monsters and bosses look left, heroes look right) and saves
an exception for one sprite. The chat portraits look toward the conversation,
so the assistant portrait faces right and the player's portrait faces left,
mirroring a sprite drawn the other way. The inspector previews that result for
the selected portrait slot, and picking the folder default clears the exception.
Both portraits sit in dedicated gutters of the chat column, so the assistant
reply, tool and edited-file cards, the player's bubble and the composer stay on
one content axis while the assistant portrait is also visible during streaming.
Assistant question prompts and the player's recorded answers use the same
quest-paper card language: a tagged question with a Q marker and a highlighted
answer plate with an A marker, under the equipped bubble ring.

Each scene's plain bubble carries its own finish: frame weight, brand-tinted
outline, speech corner, gloss streak and halo. Selected rows and tabs use the
scene glow and brand-mixed ink, and the sidebar column frosts the wallpaper like
the chat column. The palettes were recalibrated so neighbouring scenes separate
more clearly while links, primary fills, the Go gradient and input borders keep
readable contrast in both modes.

Chat bubble rings come in three groups: the plain bubble; eight classic chat
bubbles modeled on old MapleStory's Say, Whisper, Party, Friend, Guild, Alliance,
Megaphone and Super Megaphone channels; and six scene rings (maple leaf, snow
crystal, blossom, starlight, clockwork and neon). The classic rings use original
channel badges, short down-right speech tails for the six chat channels and
broadcast headers for the two megaphones; broadcast fills still mix in the
scene's bubble colors, so the same card works in light and dark themes. Scene
rings keep their ornaments and tint the scene bubble at a mode-aware share.

The Host reads the artwork from `~/MapleStory_Collection`; a private build made
with `scripts/pack-collection.mjs` can carry the same folder under
`assets/collection`, which the Host uses when the home folder is absent
(`collectionRoot: bundled` forces it).

![The chat bubble rings page](rings.jpg)

![The settings page with its scene presets](preview.jpg)
