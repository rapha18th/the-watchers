# THE WATCHERS

**You type your email into a checkout form. A ghost hand types it too, for someone else.**

THE WATCHERS is a Chrome extension. It shows, live and on the page, what session-replay and ad scripts hear while you type. A pale hand retypes your words one beat behind. A label names who heard them. When your words leave the page before you press Submit, the ghost turns red and says where they went. Click "Reject all" and watch whether the hand stops.

![The ghost retypes an email the recorder heard, and turns red when it leaves](docs/ghost.png)

## What you see

- **The ghost hand.** For every text field a third-party script listens to, a ghost copy of the field types what that script heard.
- **The ghost cursor.** Scripts that follow your mouse get a cursor of their own, trailing yours, tethered to their name.
- **The red turn.** When a typed value shows up in an outgoing request, the ghost turns red: "Your email left before Submit. → pixel.localhost, sha256, by beacon."
- **Reject all, held to its word.** After you reject cookies, anything still listening is marked "Still watching after Reject all".
- **The Possession Log.** Click the toolbar button, the chip, or press Alt+Shift+W for every watcher on the page: what it heard, what it took, and what it did after you said no.

![The Possession Log](docs/possession-log.png)

## How it works

Five scripts run in the page's main world at `document_start`, before any page script.

- **Listeners.** `addEventListener` is wrapped. Each keyboard, input or mouse listener is attributed to the script that registered it by reading the call stack. Third-party listeners are wrapped once; when they fire, the ghost sees exactly what they saw.
- **Requests.** `fetch`, XHR, `sendBeacon`, `WebSocket.send` and image pixels are wrapped. So are the addresses a script can load: script and iframe `src`, link `href`, and `setAttribute` for `src` and a link's `href`. Each URL and a decoded copy of each body (text, form data, blobs, gzip, whole-body base64) are searched for anything you typed, written plainly, JSON-escaped, URL-encoded, or hashed with SHA-256 the way ad pixels hash emails.
- **Page copies.** A payload that carries the page's title and kilobytes more is a copy of the page.
- **Names.** Watchers are named from a short list shipped inside the extension. During development a Kiro MCP server checks new domains against [DuckDuckGo Tracker Radar](https://github.com/duckduckgo/tracker-radar).

## It never becomes a watcher

- No permissions. No host permissions. No network requests of its own.
- Typed values stay in the tab's memory. No storage, no cookies, no remote code.
- Password fields show dots.
- Every hook calls the page's original API. It observes and never blocks or changes a request.

The end-to-end test loads the demo page with and without the extension and asserts the same request hosts. `tools/privacy-scan.js` fails the build on any permission or network call of our own.

## Try it

```bash
npm install
npm run demo
```

1. Open `chrome://extensions`, turn on Developer mode, click **Load unpacked** and pick the `extension` folder.
2. Open `http://hollowoak.localhost:5173/`.
3. Type an email. Tab to the next field. Click **Reject all**. Keep typing.

The demo shop runs two third parties on their own names: a self-hosted [rrweb](https://github.com/rrweb-io/rrweb) recorder with input masking off, and an ad pixel that hashes your email when the field changes. Both load before consent, as on many real shops. The extension works the same on any site.

## Tests

```bash
npm test          # fast-check properties for attribution and the matcher
npm run test:e2e  # the real extension in a browser, typing into the demo checkout
npm run privacy   # the privacy scan
```

## Built with Kiro

`.kiro/` holds the project's spec, steering and hooks.

- **Spec.** `specs/the-watchers/` has EARS requirements (R1 to R6), the design and the task plan. Test names carry the requirement IDs.
- **Steering.** `privacy.md` is always included and forbids the extension from ever sending data. `ghost-voice.md` applies only to the overlay and sets its words and motion.
- **Hooks.** Saving any extension file runs the privacy scan; saving a pure module runs the property tests; every agent stop runs the browser test; editing the watcher list asks the agent to verify new domains with the MCP server.
- **MCP.** `tools/radar-mcp` is a small MCP server that names tracking domains from DuckDuckGo Tracker Radar.

R6 was built in Kiro on the web with Build with spec. It went from an EARS requirement to the design, the tasks, the hooks, the tests and a tested pull request. It catches leaks through script, iframe and link URLs.

## Prior work

Researchers found these leaks with crawlers: [Leaky Forms](https://www.usenix.org/conference/usenixsecurity22/presentation/senol) (USENIX Security 2022) found trackers receiving email addresses before submission on thousands of the top 100,000 sites, and Princeton's [No Boundaries](https://freedom-to-tinker.com/2017/11/15/no-boundaries-exfiltration-of-personal-data-by-session-replay-scripts/) (2017) showed session-replay scripts recording what people type. THE WATCHERS puts that view in the page, live, for anyone.

## License

MIT
