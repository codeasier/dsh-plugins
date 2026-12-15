---
'@codeasier/dsh-plugin-maple-story-theme': patch
---

Make a device without the local collection explain itself instead of reading as a failure. The gallery tab now says the collection is optional, shows the folder it looks for, points at `collectionRoot` when the folder lives elsewhere, and offers a jump to the built-in cast; the summary line names the preset backdrop and the built-in portrait rather than a failed image load. The collection is local artwork and is not shipped with the plugin, so a second device starts without it until the folder is copied over.
