---
inclusion: always
---

# Privacy: we never become a watcher

This extension sees every character a person types on every site. Treat that as the whole risk of the project.

- The extension makes **no network request of its own**. Not for analytics, not for crash reports, not for tracker lookups, not for updates.
- `manifest.json` asks for **no permissions and no host permissions**. If a feature seems to need one, the feature is wrong.
- Typed values live in the tab's memory only. Never write them to `chrome.storage`, `localStorage`, cookies, IndexedDB, the console, or the background worker.
- Only a watcher **count** crosses from the page to the background, for the badge. Never names, never values.
- Password fields show dots in the ghost. Never draw the characters.
- Every hook calls the page's saved original API with the original arguments and `this`. We observe; we never block, change or delay what the page sends.
- No `eval`, no `new Function`, no remote code.
- Domain names come from `extension/src/radar.js`, shipped with the extension. The `tracker-radar` MCP server is for development in Kiro only.

`tools/privacy-scan.js` enforces these rules on every save, and `tests/e2e.test.js` proves the page makes the same requests with and without the extension. A change that fails either is not done.
