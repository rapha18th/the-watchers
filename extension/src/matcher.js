/*
 * THE WATCHERS: payload matcher.
 * Given what you typed and what a page sent, say whether your words left, and in what disguise.
 * Pure and synchronous except sha256, which takes a hash function so Node and the browser share it.
 */
(function (root) {
  'use strict';

  var MIN_LEN = 5;

  function normalize(v) {
    return String(v == null ? '' : v).trim();
  }

  function toBase64(s) {
    try {
      // UTF-8 safe base64.
      var bytes = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s) : null;
      if (bytes) {
        var bin = '';
        for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return typeof btoa !== 'undefined' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64');
      }
    } catch (e) { /* fall through */ }
    return null;
  }

  /**
   * The disguises a typed value can wear in a payload, cheapest first.
   * hashes: optional map of form -> hex digest, computed ahead of time (sha256 is async in browsers).
   */
  function disguises(value, hashes) {
    var v = normalize(value);
    if (v.length < MIN_LEN) return [];
    var out = [{ form: 'plain', needle: v.toLowerCase() }];
    var json = JSON.stringify(v).slice(1, -1);
    if (json !== v) out.push({ form: 'plain', needle: json.toLowerCase() });
    var enc = encodeURIComponent(v);
    if (enc !== v) out.push({ form: 'url-encoded', needle: enc.toLowerCase() });
    var b64 = toBase64(v);
    // Base64 of a value only lines up in a payload when it starts on a 3-byte boundary,
    // so match the stable middle: drop the padding and the last partial group.
    if (b64) {
      var core = b64.replace(/=+$/, '');
      core = core.slice(0, core.length - (core.length % 4));
      if (core.length >= 8) out.push({ form: 'base64', needle: core, caseSensitive: true });
    }
    if (hashes) {
      Object.keys(hashes).forEach(function (k) {
        if (hashes[k]) out.push({ form: k, needle: String(hashes[k]).toLowerCase() });
      });
    }
    return out;
  }

  /**
   * Find every typed value hidden in a payload.
   * fields: [{ id, value, hashes }]. Returns [{ id, form }], one per field at most.
   */
  function findLeaks(payload, fields) {
    if (payload == null) return [];
    var text = String(payload);
    if (!text) return [];
    // A whole payload sent as base64: decode it and look inside too.
    var decoded = decodeBase64Payload(text);
    if (decoded) text = text + '\n' + decoded;
    var lower = text.toLowerCase();
    var hits = [];
    (fields || []).forEach(function (f) {
      var ds = disguises(f.value, f.hashes);
      for (var i = 0; i < ds.length; i++) {
        var d = ds[i];
        var found = d.caseSensitive ? text.indexOf(d.needle) !== -1 : lower.indexOf(d.needle) !== -1;
        if (found) { hits.push({ id: f.id, form: d.form }); break; }
      }
    });
    return hits;
  }

  function decodeBase64Payload(text) {
    var t = text.trim();
    if (t.length < 12 || t.length > 2000000 || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(t)) return null;
    try {
      var std = t.replace(/-/g, '+').replace(/_/g, '/');
      var bin = typeof atob !== 'undefined' ? atob(std) : Buffer.from(std, 'base64').toString('binary');
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    } catch (e) { return null; }
  }

  /** The forms trackers hash before sending: Meta and Google normalise emails to trimmed lowercase. */
  function hashInputs(value) {
    var v = normalize(value);
    var lower = v.toLowerCase();
    return lower === v ? [['sha256', v]] : [['sha256', v], ['sha256 (lowercased)', lower]];
  }

  var api = { MIN_LEN: MIN_LEN, disguises: disguises, decodeBase64Payload: decodeBase64Payload, findLeaks: findLeaks, hashInputs: hashInputs, toBase64: toBase64 };
  root.__WATCHERS_MATCHER__ = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
