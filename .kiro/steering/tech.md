---
inclusion: always
---

# Tech

- Manifest V3. Content scripts in the **MAIN world** at `document_start`, so our hooks are in place before any page script runs.
- Plain ES5-compatible JavaScript in `extension/src/`, no build step, no bundler, no dependencies at runtime. Each pure module also exports for Node so tests import it directly.
- Pure logic lives in `core.js`, `matcher.js`, `radar.js`. Anything that touches the DOM or the network lives in `hooks.js` or `overlay.js`.
- A broken view must never break the page: every hook body is wrapped in `try/catch`, and every hook calls the original.
- Tests: `node --test`. Property tests use fast-check. End-to-end tests drive the unpacked extension in Chromium-based Edge with Playwright against `demo/server.js`.
- Commands: `npm run demo`, `npm test`, `npm run test:e2e`, `npm run privacy`, `npm run check`.
