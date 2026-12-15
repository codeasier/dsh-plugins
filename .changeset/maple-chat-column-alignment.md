---
'@codeasier/dsh-plugin-maple-story-theme': patch
---

Align the chat content boxes on one axis. The chat column now reserves a portrait gutter on each side, so the assistant reply card, tool and edited-file cards, the player's bubble and the composer share the same left and right content edges instead of each being offset by a portrait; the column adds both gutters whenever either portrait is enabled, so toggling one does not shift the content sideways. The assistant portrait now hangs off the response row itself, which also shows it while a reply streams and removes its dependence on the settled selection marker.
