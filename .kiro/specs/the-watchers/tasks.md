# Implementation plan: THE WATCHERS

- [x] 1. Pure core
  - [x] 1.1 `scriptFromStack`, `isThirdParty`, `watcherKey`, `kindOf`, `isRejectLabel` in `src/core.js`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 3.1_
  - [x] 1.2 Property tests for attribution and party detection
    - _Requirements: 1.2, 1.3_

- [x] 2. Payload matcher
  - [x] 2.1 `disguises` and `findLeaks` with plain, JSON-escaped, URL-encoded, base64 and SHA-256 forms
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.6_
  - [x] 2.2 Property tests: found when present, never when absent, never under five characters
    - _Requirements: 2.2 to 2.6_
  - [x] 2.3 Fix found by fast-check: values with quotes or backslashes were missed inside JSON. Added the JSON-escaped disguise
    - _Requirements: 2.2_

- [x] 3. Page hooks (`src/hooks.js`)
  - [x] 3.1 Wrap `addEventListener` and `removeEventListener`, attribute by stack, count keys once per value change
    - _Requirements: 1.1, 1.2, 1.5, 1.6_
  - [x] 3.2 Our own capture listeners remember field values and hashes
    - _Requirements: 2.1, 2.4_
  - [x] 3.3 Hook fetch, XHR, sendBeacon, WebSocket and image pixels; decode bodies including gzip
    - _Requirements: 2.1, 2.3, 5.4_
  - [x] 3.4 Detect page copies by title and size (rrweb bypasses MutationObserver hooks)
    - _Requirements: 2.8_
  - [x] 3.5 Record Reject all and count everything after it
    - _Requirements: 3.1, 3.2_

- [x] 4. The view (`src/overlay.js`)
  - [x] 4.1 Closed shadow root layer, badges, chip
    - _Requirements: 4.3, 5.5_
  - [x] 4.2 Ghost per field: double exposure, typing one beat behind, ghost hand
    - _Requirements: 1.5, 1.7_
  - [x] 4.3 Ghost cursor with tether; labels that drip in; red on leak; "Still watching after Reject all"
    - _Requirements: 1.6, 2.7, 3.3_
  - [x] 4.4 Possession Log with deduplicated leak lines
    - _Requirements: 4.1, 4.2_

- [x] 5. Demo world
  - [x] 5.1 Hollow Oak checkout, rrweb recorder with masking off, hashing ad pixel, cookie banner
  - [x] 5.2 End-to-end test with the unpacked extension
    - _Requirements: 1.5, 1.6, 2.7, 2.8, 3.2, 3.3_
  - [x] 5.3 With and without extension: same request hosts
    - _Requirements: 5.2_

- [x] 6. Guards
  - [x] 6.1 `tools/privacy-scan.js` and the save hook that runs it
    - _Requirements: 5.1, 5.3, 5.4_
  - [x] 6.2 Tracker Radar MCP server for naming new domains during development
    - _Requirements: 1.4_

- [x] 7. Script, iframe and attribute URLs
  - [x] 7.1 `urlChannel` in `src/core.js`, with property tests
    - _Requirements: 6.2, 6.3_
  - [x] 7.2 Wrap `HTMLScriptElement.src`, `HTMLIFrameElement.src`, `HTMLLinkElement.href` and `Element.setAttribute` (`src`, `href`) in `src/hooks.js`; always call the original
    - _Requirements: 6.1, 6.4_
  - [x] 7.3 Demo pixel sends the hashed email in a script `src`; server answers `/sync.js`
    - _Requirements: 6.1_
  - [x] 7.4 Unit tests for the matcher on URLs and an end-to-end test for the script channel
    - _Requirements: 6.1, 6.3, 6.4_

