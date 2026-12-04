# Requirements: THE WATCHERS

## Introduction

Session-replay and ad scripts listen to checkout forms as you type. They record keystrokes, mouse moves and a copy of the page, and many send your email before you press Submit. Clicking "Reject all" often changes nothing. THE WATCHERS makes this visible where it happens: a ghost hand retypes, one beat behind, exactly what each watcher heard, and turns red when your words leave the page.

Every requirement below is written in EARS form. Test IDs in `tests/` carry the same numbers.

## Requirement 1: Hear who is listening

**User story:** As a shopper, I want to know which third parties listen to my typing, so that I can see who watches a form before I trust it.

1. WHEN a script registers a keyboard, input or change listener, THE extension SHALL count that listener toward the watcher that registered it. *(R1.1)*
2. WHEN a listener is registered, THE extension SHALL attribute it to the first web script on the call stack and never to the extension itself. *(R1.2)*
3. IF the registering script is served from the page's own site, THEN THE extension SHALL ignore it. *(R1.3)*
4. THE extension SHALL name each watcher by its site and, where known, by the company that runs it. *(R1.4)*
5. WHEN a third-party listener hears a keystroke in a text field, THE extension SHALL draw a ghost that retypes the field's value one beat behind. *(R1.5)*
6. WHEN a third-party listener hears a mouse move, THE extension SHALL move a ghost cursor for that watcher, tethered to its name. *(R1.6)*
7. WHERE the field is a password field, THE ghost SHALL show dots and never the characters. *(R1.7)*

## Requirement 2: See what leaves

**User story:** As a shopper, I want to know when my words leave the page before I press Submit, so that "before you submit" means something.

1. WHEN a page sends a request to a third party by fetch, XHR, beacon, WebSocket or image pixel, THE extension SHALL search the URL and body for any value typed into a field on the page. *(R2.1)*
2. THE matcher SHALL find a typed value written plainly, JSON-escaped, or URL-encoded. *(R2.2)*
3. WHEN a body is gzip-compressed or sent whole as base64, THE matcher SHALL decode it before searching. *(R2.3)*
4. THE matcher SHALL find the SHA-256 hash of the value as typed and of its trimmed, lowercased form, because ad pixels hash emails that way. *(R2.4)*
5. IF a value is shorter than five characters, THEN THE matcher SHALL not report it. *(R2.5)*
6. THE matcher SHALL never report a value that is not in the payload. *(R2.6)*
7. WHEN a typed value is found in an outgoing payload, THE ghost for that field SHALL turn red and say where it went, in which form and by which channel. *(R2.7)*
8. WHEN a payload carries the page's title and more than 2 KB of content, THE extension SHALL report that the watcher took a copy of the page. *(R2.8)*

## Requirement 3: Hold "Reject all" to its word

**User story:** As a shopper, I want to know whether "Reject all" stopped anything, so that I can tell a real choice from a decoration.

1. WHEN the user clicks a control labelled Reject all, Decline, Refuse, Deny or Necessary only, THE extension SHALL record the time. *(R3.1)*
2. WHILE a reject time is recorded, THE extension SHALL count every keystroke heard, mouse move heard and request sent by each watcher after it. *(R3.2)*
3. IF any watcher hears or sends after Reject all, THEN THE ghost label SHALL say "Still watching after Reject all". *(R3.3)*

## Requirement 4: The Possession Log

**User story:** As a shopper, I want one place that lists every watcher and what it took.

1. WHEN the user clicks the toolbar button, the on-page chip or presses Alt+Shift+W, THE extension SHALL open the Possession Log. *(R4.1)*
2. THE Possession Log SHALL list, per watcher: owner, site, kind, keystrokes, mouse moves, clicks and scrolls, requests, bytes, each field it took and in what form, and everything after Reject all. *(R4.2)*
3. THE toolbar badge SHALL show the number of watchers on the tab. *(R4.3)*

## Requirement 5: Never become a watcher

**User story:** As a shopper, I want the tool that watches the watchers to never watch me.

1. THE extension SHALL request no permissions and no host permissions. *(R5.1)*
2. THE extension SHALL make no network request of its own; a page SHALL produce the same set of request hosts with and without it. *(R5.2)*
3. THE extension SHALL keep typed values in the tab's memory only, and SHALL not use storage, cookies or remote code. *(R5.3)*
4. THE extension SHALL always call the page's original APIs and SHALL never change what the page sends or receives. *(R5.4)*
5. THE extension's view SHALL live in a closed shadow root so the page can neither read nor restyle it. *(R5.5)*

## Requirement 6: See what leaves through script, iframe and attribute URLs

**User story:** As a shopper, I want to know when an ad tag puts my typing into the address of a script, frame or link, so that a leak without fetch or an image still turns the ghost red.

1. WHEN a page script sets the `src` of a script element or an iframe, the `href` of a link element, or a `src` (any element) or a link's `href` with `setAttribute`, to a third-party URL that contains a typed value in any form the matcher knows, THE ghost for that field SHALL turn red and name the channel as `script`, `iframe` or `attribute`. *(R6.1)*
2. THE extension SHALL name the channel `script` for a script element's `src`, `iframe` for an iframe's `src`, and `attribute` for a link element's `href` and for every `setAttribute` call, including a link's prefetch `href`. *(R6.2)*
3. IF the URL is first-party, is an `href` on anything but a link element (an anchor's `href` sends nothing, and rrweb resolves URLs through a detached anchor), is not http or https, or carries no typed value, THEN THE extension SHALL report no leak for it. *(R6.3)*
4. THE extension SHALL call the original setter or `setAttribute` with the original arguments and `this`, and SHALL not block, change, delay or add any request. *(R6.4)*

