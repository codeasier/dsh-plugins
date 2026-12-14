---
'@codeasier/dsh-plugin-maple-story-theme': patch
---

Keep the theme working on DeepSeek Harness 0.3. The client now wraps each list-slot entry in a `[data-slot-item]` anchor, so the composer HUD matches the native stat pills as descendants and hides them again; the compact task rail, pet clearances and conversation bottom gutter accept both the old and wrapped outlet. Markdown styles now resolve the 0.3 CSS-module hash naming, and `engines.dsh` widens to `>=0.2.2-rc.5 <0.4.0` so the release installs on 0.3.x.
