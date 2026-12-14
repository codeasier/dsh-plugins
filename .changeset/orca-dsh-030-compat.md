---
'@codeasier/dsh-plugin-orca-projects': patch
---

Keep the Orca sidebar loading on DeepSeek Harness 0.3. The Client half now reads the Session status table from the nested `uiSession.sessionStatus` service introduced in 0.2.2-rc.2 instead of the guarded `uiSession` property, falls back to the older property shape only when that service is unavailable, and declares `engines.dsh` as `>=0.2.2-rc.1 <0.4.0` so the fixed release installs on 0.3.x.
