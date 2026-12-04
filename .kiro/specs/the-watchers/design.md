# Design: THE WATCHERS

## Overview

A Manifest V3 Chrome extension. Five scripts run in the page's MAIN world at `document_start`, before any page script, so every listener and request a tracker makes passes through our hooks first. A sixth script in the isolated world carries a watcher count to the toolbar badge.

```
page scripts ──addEventListener──▶ hooks.js ──wrap + attribute──▶ original API
             ──fetch/xhr/beacon/ws/img/script/iframe/link/setAttribute──▶ hooks.js ──inspect copy──▶ original API
                                              │
                                        emit(events)
                                              ▼
                                         overlay.js  (closed shadow root: ghosts, cursors, labels, log)
                                              │ count only
                                              ▼
                                bridge.js (isolated) ──▶ background.js (badge)
```

## Components

| File | Role | Pure? |
|---|---|---|
| `src/core.js` | Stack attribution, first vs third party, watcher keys, event kinds, Reject-all labels, URL channel names | yes |
| `src/matcher.js` | Disguises of a typed value (plain, JSON-escaped, URL-encoded, base64, SHA-256) and the leak search | yes |
| `src/radar.js` | Owner and kind for known tracking domains | yes |
| `src/hooks.js` | Wraps `EventTarget.addEventListener`, `fetch`, XHR, `sendBeacon`, `WebSocket.send`, `HTMLImageElement.src`, `HTMLScriptElement.src`, `HTMLIFrameElement.src`, `HTMLLinkElement.href`, `Element.setAttribute` for `src` and `href`; remembers typed values; detects Reject all | no |
| `src/overlay.js` | The ghost hand, ghost cursor, tethers, labels, Possession Log | no |
| `src/bridge.js`, `background.js` | Badge count and toolbar toggle | no |

## Key decisions

**Attribution by stack.** When a listener is registered we read `new Error().stack` with a raised `Error.stackTraceLimit` (restored at once). The first `http(s)` frame is the script that asked. Extension frames are `chrome-extension://` and never match. This is how we tell `clarity.ms` from the shop.

**Wrap, do not replace.** Each third-party listener is wrapped once per (type, capture) in a `WeakMap`, so `removeEventListener` still works. The wrapper observes, then calls the original listener with the original `this`. Every network hook inspects a copy of the body and calls the saved original.

**One keystroke counts once.** A keystroke fires keydown, input and keyup. We count a keystroke for a watcher only when the field's value differs from the last value that watcher heard.

**Our own ears first.** At `document_start` we add capture-phase `input` and `change` listeners with the saved original `addEventListener`, so we know each field's value before any tracker hears it. We keep the last 24 values per field and their SHA-256 hashes (as typed and normalised).

**Leak search.** For each outgoing request to a third party we decode the body (string, `URLSearchParams`, `FormData`, `Blob`, `ArrayBuffer`, gzip via `DecompressionStream`), append the URL, and run `findLeaks` over every remembered value, longest first.

**URL channels.** Ad tags also leak by setting an address: `script.src`, `iframe.src`, `link.href`, or `setAttribute('src' | 'href', url)` (a `<link rel=prefetch>` href goes either way). `hooks.js` wraps those setters the way it wraps `HTMLImageElement.src`: it passes the URL to `sent()` with a channel from the pure `urlChannel(tag, attr)` in `core.js` (`script`, `iframe`, `attribute`; a link's `href` is `attribute`), then calls the original with the original arguments and `this`. As with the image hook, the watcher is the URL's third-party host. `setAttribute` is hot, so any name other than `src` or `href` returns to the original at once. An `href` counts only on `<link>`: rrweb resolves every URL it records by setting it as the `href` of a detached `<a>`, and counting anchors reported each script URL twice. We never block or alter the URL and never fetch it ourselves.

**Page copies.** rrweb takes pristine `MutationObserver` instances from a clean iframe, so constructor hooks miss it. We detect the copy where it matters: a payload that carries the page title and more than 2 KB.

**The view.** A custom element with a closed shadow root, `pointer-events: none` except the chip and the log. One ghost per field, offset like a double exposure. The ghost types toward the latest heard value at 55 ms per character after a 320 ms beat. Labels drip in. Tethers are dashed SVG lines to the watcher's badge. Only the active field shows its label; others dim.

## Testing strategy

- **Property tests** (`tests/unit.test.js`, fast-check) for every pure requirement: R1.1 to R1.4, R2.1 to R2.6, R3.1, R6.2, R6.3 and the matcher half of R6.1.
- **End to end** (`tests/e2e.test.js`, Playwright with the unpacked extension): types into the demo checkout and asserts R1.5, R1.6, R2.7, R2.8, R3.2, R3.3; then loads the page with and without the extension and asserts the same request hosts (R5.2). The same run asserts R6.1 and R6.4 against the demo pixel's script tag.
- **Privacy scan** (`tools/privacy-scan.js`) for R5.1, R5.3, R5.4 on every save of an extension file.

## Demo world

`demo/server.js` serves three sites on one port, told apart by `*.localhost` names: the Hollow Oak candle shop, a self-hosted rrweb recorder with input masking off, and an ad pixel that hashes your email on change and also sends the hash in a `<script src>` URL. Both third parties load before consent, as on many real shops.
