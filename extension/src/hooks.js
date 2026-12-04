/*
 * THE WATCHERS: hooks.
 * Runs in the page at document_start, before any page script.
 * Every hook calls the original and never changes what the page does.
 * Typed values stay in this tab's memory. Nothing here sends anything anywhere.
 */
(function () {
  'use strict';
  if (window.__WATCHERS__) return;

  var C = window.__WATCHERS_CORE__;
  var M = window.__WATCHERS_MATCHER__;
  var R = window.__WATCHERS_RADAR__;
  var PAGE_HOST = location.host;

  // ---- state -------------------------------------------------------------
  var watchers = {};          // key -> watcher record
  var fieldIds = new WeakMap(); // element -> id
  var fields = {};            // id -> { el, values: [], hashes: {}, secret }
  var subscribers = [];
  var nextField = 1;
  var rejectedAt = 0;

  function emit(type, data) {
    for (var i = 0; i < subscribers.length; i++) {
      try { subscribers[i](type, data); } catch (e) { /* a broken view must never break the page */ }
    }
  }

  function watcher(key) {
    if (!watchers[key]) {
      var who = R.lookup(key);
      watchers[key] = {
        key: key, owner: who.owner, kind: who.kind,
        listeners: 0, keys: 0, moves: 0, other: 0, copiesPage: false,
        requests: 0, bytes: 0, leaks: [],
        afterReject: { keys: 0, moves: 0, requests: 0 },
        lastValue: new WeakMap(), seenEvents: new WeakSet()
      };
      emit('watcher', watchers[key]);
    }
    return watchers[key];
  }

  function fieldOf(el) {
    var id = fieldIds.get(el);
    if (!id) {
      id = 'f' + nextField++;
      fieldIds.set(el, id);
      fields[id] = { id: id, el: el, values: [], hashes: {}, secret: (el.type || '').toLowerCase() === 'password' };
    }
    return fields[id];
  }

  // Who is calling us right now? Read the stack without leaving a mark on the page.
  function callerKey() {
    var limit = Error.stackTraceLimit;
    Error.stackTraceLimit = 40;
    var stack = new Error().stack;
    Error.stackTraceLimit = limit;
    var url = C.scriptFromStack(stack);
    var host = url && C.hostOf(url);
    if (!host || !C.isThirdParty(host, PAGE_HOST)) return null;
    return C.watcherKey(host);
  }

  // ---- what you type ------------------------------------------------------
  var hexOf = function (buf) {
    var b = new Uint8Array(buf), s = '';
    for (var i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16);
    return s;
  };

  function remember(el) {
    if (!C.isTextField(el)) return;
    var f = fieldOf(el);
    var v = el.isContentEditable ? el.textContent : el.value;
    v = String(v || '');
    if (v.length >= M.MIN_LEN && f.values[f.values.length - 1] !== v) {
      f.values.push(v);
      if (f.values.length > 24) f.values.shift();
      if (window.crypto && crypto.subtle && window.isSecureContext) {
        M.hashInputs(v).forEach(function (pair) {
          crypto.subtle.digest('SHA-256', new TextEncoder().encode(pair[1])).then(function (d) {
            f.hashes[pair[1]] = hexOf(d);
          }, function () {});
        });
      }
    }
  }

  var origAdd = EventTarget.prototype.addEventListener;
  var origRemove = EventTarget.prototype.removeEventListener;

  // Our own ears: capture every value as it changes, before anyone else hears it.
  origAdd.call(document, 'input', function (ev) { remember(ev.target); }, true);
  origAdd.call(document, 'change', function (ev) { remember(ev.target); }, true);

  // "Reject all" is a promise. Note when the page made it.
  origAdd.call(document, 'click', function (ev) {
    var t = ev.target && ev.target.closest && ev.target.closest('button, a, [role="button"], input[type="button"], input[type="submit"]');
    if (!t) return;
    if (C.isRejectLabel(t.innerText || t.value || t.getAttribute('aria-label'))) {
      rejectedAt = Date.now();
      emit('reject', { at: rejectedAt });
    }
  }, true);

  function observe(w, kind, ev) {
    if (w.seenEvents.has(ev)) return;
    w.seenEvents.add(ev);
    var after = rejectedAt && Date.now() > rejectedAt;
    if (kind === 'keys') {
      var el = ev.target;
      if (!C.isTextField(el)) return;
      var v = String((el.isContentEditable ? el.textContent : el.value) || '');
      if (w.lastValue.get(el) === v) return; // keydown, input and keyup of one keystroke count once
      w.lastValue.set(el, v);
      w.keys++;
      if (after) w.afterReject.keys++;
      var f = fieldOf(el);
      emit('saw-key', { watcher: w, field: f, value: f.secret ? v.replace(/./g, '•') : v, after: !!after });
    } else if (kind === 'moves') {
      w.moves++;
      if (after) w.afterReject.moves++;
      emit('saw-move', { watcher: w, x: ev.clientX, y: ev.clientY, after: !!after });
    } else {
      w.other++;
    }
  }

  var wrapped = new WeakMap(); // listener -> { "type|capture": wrapper }
  function captureOf(options) {
    return typeof options === 'boolean' ? options : !!(options && options.capture);
  }

  EventTarget.prototype.addEventListener = function (type, listener, options) {
    var kind = listener ? C.kindOf(type) : null;
    var key = kind ? callerKey() : null;
    if (!key) return origAdd.call(this, type, listener, options);
    var slot = type + '|' + captureOf(options);
    var map = wrapped.get(listener);
    if (!map) { map = {}; wrapped.set(listener, map); }
    if (!map[slot]) {
      var w = watcher(key);
      w.listeners++;
      map[slot] = function (ev) {
        try { observe(w, kind, ev); } catch (e) { /* never break the page */ }
        return typeof listener === 'function' ? listener.apply(this, arguments) : listener.handleEvent(ev);
      };
      emit('update', w);
    }
    return origAdd.call(this, type, map[slot], options);
  };

  EventTarget.prototype.removeEventListener = function (type, listener, options) {
    var map = listener && wrapped.get(listener);
    var slot = type + '|' + captureOf(options);
    if (map && map[slot]) origRemove.call(this, type, map[slot], options);
    return origRemove.call(this, type, listener, options);
  };

  // A MutationObserver from a third party is how replay scripts copy the page.
  var OrigMO = window.MutationObserver;
  if (OrigMO) {
    var MO = function (cb) {
      var key = callerKey();
      if (key) { var w = watcher(key); w.copiesPage = true; emit('update', w); }
      return new OrigMO(cb);
    };
    MO.prototype = OrigMO.prototype;
    window.MutationObserver = MO;
  }

  // ---- what leaves --------------------------------------------------------
  function destKey(url) {
    var u;
    try { u = new URL(url, location.href); } catch (e) { return null; }
    if (!/^(https?|wss?):$/.test(u.protocol)) return null;
    if (!C.isThirdParty(u.host, PAGE_HOST)) return null;
    return C.watcherKey(u.host);
  }

  function gunzipIfNeeded(bytes) {
    if (bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b && typeof DecompressionStream !== 'undefined') {
      var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Response(stream).text().catch(function () { return ''; });
    }
    return Promise.resolve(new TextDecoder().decode(bytes));
  }

  function bodyText(body) {
    try {
      if (body == null) return Promise.resolve('');
      if (typeof body === 'string') return Promise.resolve(body);
      if (body instanceof URLSearchParams) return Promise.resolve(body.toString());
      if (typeof FormData !== 'undefined' && body instanceof FormData) {
        var parts = [];
        body.forEach(function (v, k) { parts.push(k + '=' + (typeof v === 'string' ? v : '')); });
        return Promise.resolve(parts.join('&'));
      }
      if (body instanceof Blob) return body.arrayBuffer().then(function (b) { return gunzipIfNeeded(new Uint8Array(b)); });
      if (body instanceof ArrayBuffer) return gunzipIfNeeded(new Uint8Array(body));
      if (ArrayBuffer.isView(body)) return gunzipIfNeeded(new Uint8Array(body.buffer, body.byteOffset, body.byteLength));
    } catch (e) { /* unknown body */ }
    return Promise.resolve('');
  }

  function fieldList() {
    var list = [];
    Object.keys(fields).forEach(function (id) {
      var f = fields[id];
      // Longest first: the most complete value is the clearest proof.
      for (var i = f.values.length - 1; i >= 0; i--) {
        var hashes = {};
        var h1 = f.hashes[f.values[i]], h2 = f.hashes[f.values[i].trim().toLowerCase()];
        if (h1) hashes['sha256'] = h1;
        if (h2 && h2 !== h1) hashes['sha256 (lowercased)'] = h2;
        list.push({ id: id, value: f.values[i], hashes: hashes });
      }
    });
    return list;
  }

  function sent(channel, url, body) {
    var key = destKey(url);
    if (!key) return;
    var w = watcher(key);
    var after = rejectedAt && Date.now() > rejectedAt;
    w.requests++;
    if (after) w.afterReject.requests++;
    bodyText(body).then(function (text) {
      w.bytes += text.length + String(url).length;
      // A payload that carries the page's own title and a lot more is a copy of the page.
      var title = document.title || '';
      if (!w.copiesPage && text.length > 2000 && title.length >= 8 && text.indexOf(title) !== -1) {
        w.copiesPage = true;
        emit('update', w);
      }
      var hits = M.findLeaks(String(url) + '\n' + text, fieldList());
      var seen = {};
      hits.forEach(function (h) {
        if (seen[h.id]) return;
        seen[h.id] = 1;
        var f = fields[h.id];
        var leak = { field: f, form: h.form, channel: channel, after: !!after, at: Date.now() };
        w.leaks.push(leak);
        emit('leak', { watcher: w, leak: leak });
      });
      emit('sent', { watcher: w, channel: channel, after: !!after });
    });
  }

  var origFetch = window.fetch;
  if (origFetch) {
    window.fetch = function (input, init) {
      try {
        var url = typeof input === 'string' || input instanceof URL ? String(input) : input && input.url;
        var body = init && init.body;
        if (body == null && input instanceof Request && input.method !== 'GET' && input.method !== 'HEAD') {
          input.clone().arrayBuffer().then(function (b) { sent('fetch', url, b); }, function () {});
        } else {
          sent('fetch', url, body);
        }
      } catch (e) { /* never break the page */ }
      return origFetch.apply(this, arguments);
    };
  }

  var origOpen = XMLHttpRequest.prototype.open;
  var origSend = XMLHttpRequest.prototype.send;
  var xhrUrl = new WeakMap();
  XMLHttpRequest.prototype.open = function (method, url) {
    try { xhrUrl.set(this, String(url)); } catch (e) {}
    return origOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    try { sent('xhr', xhrUrl.get(this), body); } catch (e) {}
    return origSend.apply(this, arguments);
  };

  if (navigator.sendBeacon) {
    var origBeacon = navigator.sendBeacon;
    navigator.sendBeacon = function (url, data) {
      try { sent('beacon', url, data); } catch (e) {}
      return origBeacon.apply(this, arguments);
    };
  }

  if (window.WebSocket) {
    var origWsSend = WebSocket.prototype.send;
    WebSocket.prototype.send = function (data) {
      try { sent('websocket', this.url, data); } catch (e) {}
      return origWsSend.apply(this, arguments);
    };
  }

  // Pixels: a 1x1 image whose address carries the data.
  var srcDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  if (srcDesc && srcDesc.set) {
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      configurable: true, enumerable: srcDesc.enumerable,
      get: srcDesc.get,
      set: function (v) {
        try { sent('pixel', String(v), null); } catch (e) {}
        return srcDesc.set.call(this, v);
      }
    });
  }

  // Scripts, frames and links: an ad tag can carry a typed value in the address it loads.
  function hookUrl(proto, prop, channel) {
    var d = proto && Object.getOwnPropertyDescriptor(proto, prop);
    if (!d || !d.set || !channel) return;
    Object.defineProperty(proto, prop, {
      configurable: true, enumerable: d.enumerable,
      get: d.get,
      set: function (v) {
        try { sent(channel, String(v), null); } catch (e) {}
        return d.set.call(this, v);
      }
    });
  }
  hookUrl(window.HTMLScriptElement && HTMLScriptElement.prototype, 'src', C.urlChannel('script', 'src'));
  hookUrl(window.HTMLIFrameElement && HTMLIFrameElement.prototype, 'src', C.urlChannel('iframe', 'src'));
  hookUrl(window.HTMLLinkElement && HTMLLinkElement.prototype, 'href', C.urlChannel('link', 'href'));

  // setAttribute('src' | 'href', url): the same leak without the property setter, including link prefetch.
  var origSetAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    try {
      var channel = C.urlChannel(this.tagName, name, true);
      if (channel) sent(channel, String(value), null);
    } catch (e) {}
    return origSetAttribute.apply(this, arguments);
  };

  // ---- the view's door ----------------------------------------------------
  window.__WATCHERS__ = {
    on: function (fn) { subscribers.push(fn); },
    watchers: function () { return Object.keys(watchers).map(function (k) { return watchers[k]; }); },
    rejectedAt: function () { return rejectedAt; },
    addListener: function (target, type, fn, opts) { return origAdd.call(target, type, fn, opts); }
  };
})();
