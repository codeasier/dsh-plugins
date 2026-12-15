---
'@codeasier/dsh-plugin-maple-story-theme': patch
---

Let a private build carry the local collection. `collectionRoot: bundled` makes the Host read `assets/collection` inside the installed package, and `node scripts/pack-collection.mjs` produces a private tarball with the artwork inside it for installing on another device of your own. The published package still ships no Nexon artwork: keep that tarball private and do not publish or redistribute it.
