/*
 * THE WATCHERS: core.
 * Pure helpers shared by every hook. Runs in the page (MAIN world) and in Node tests.
 * Nothing in this file talks to the network.
 */
(function (root) {
  'use strict';

  // A stack frame looks like "at fn (https://host/path.js:1:2)" or "at https://host/path.js:1:2".
  var FRAME_URL = /(https?:\/\/[^\s)]+?):\d+:\d+/g;

  /**
   * Return the first script URL in a stack trace that is not ours.
   * Our own frames are chrome-extension:// URLs, which the pattern never matches.
   */
  function scriptFromStack(stack) {
    if (!stack) return null;
    var m;
    FRAME_URL.lastIndex = 0;
    while ((m = FRAME_URL.exec(String(stack))) !== null) {
      return m[1];
    }
    return null;
  }

  function hostOf(url) {
    try { return new URL(url).host; } catch (e) { return null; }
  }

  // Registrable-ish domain: last two labels, enough to tell first party from third.
  function siteOf(host) {
    if (!host) return null;
    var name = host.split(':')[0];
    if (/^\d+\.\d+\.\d+\.\d+$/.test(name)) return name;
    var parts = name.split('.');
    return parts.slice(-2).join('.');
  }

  /** True when a script host belongs to someone other than the page. */
  function isThirdParty(scriptHost, pageHost) {
    if (!scriptHost || !pageHost) return false;
    if (scriptHost === pageHost) return false;
    var a = scriptHost.split(':')[0], b = pageHost.split(':')[0];
    // *.localhost names are separate sites in Chrome, so compare full names there.
    if (/\.localhost$/.test(a) || /\.localhost$/.test(b)) return a !== b;
    return siteOf(scriptHost) !== siteOf(pageHost);
  }

  /** The name a watcher goes by: its site, or the full name for *.localhost and IPs. */
  function watcherKey(host) {
    if (!host) return null;
    var name = host.split(':')[0].toLowerCase();
    if (/\.localhost$/.test(name) || /^\d+\.\d+\.\d+\.\d+$/.test(name)) return name;
    return siteOf(name);
  }

  var KEY_EVENTS = { keydown: 1, keyup: 1, keypress: 1, input: 1, beforeinput: 1, change: 1, paste: 1 };
  var POINTER_EVENTS = { mousemove: 1, pointermove: 1, touchmove: 1 };
  var OTHER_EVENTS = { click: 1, mousedown: 1, mouseup: 1, scroll: 1, focus: 1, blur: 1, focusin: 1, focusout: 1, submit: 1, selectionchange: 1 };

  /** Which bucket a listener type counts toward, or null when we ignore it. */
  function kindOf(type) {
    type = String(type).toLowerCase();
    if (KEY_EVENTS[type]) return 'keys';
    if (POINTER_EVENTS[type]) return 'moves';
    if (OTHER_EVENTS[type]) return 'other';
    return null;
  }

  function isTextField(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.isContentEditable) return true;
    if (el.tagName !== 'INPUT') return false;
    var t = (el.type || 'text').toLowerCase();
    return ['text', 'email', 'tel', 'search', 'url', 'password', 'number', ''].indexOf(t) !== -1;
  }

  var REJECT = /\b(reject( all)?|decline( all)?|refuse( all)?|deny( all)?|necessary only|only necessary|do not consent|don'?t allow)\b/i;
  function isRejectLabel(text) {
    return REJECT.test(String(text || '').replace(/\s+/g, ' ').trim());
  }

  /**
   * Which channel an address set on an element travels by, or null when it is not one we read.
   * setAttribute of src is "attribute" whatever the tag. An href only loads anything on a link element
   * (stylesheet, prefetch, preload), so href counts there alone, by setter or setAttribute.
   * An anchor's href sends nothing; rrweb resolves every URL it records through a detached <a>,
   * and counting that would report one URL twice.
   */
  function urlChannel(tag, attr, viaSetAttribute) {
    var a = String(attr || '').toLowerCase();
    if (a !== 'src' && a !== 'href') return null;
    var t = String(tag || '').toLowerCase();
    if (a === 'href' && t !== 'link') return null;
    if (viaSetAttribute) return 'attribute';
    if (a === 'src' && t === 'script') return 'script';
    if (a === 'src' && t === 'iframe') return 'iframe';
    if (a === 'href' && t === 'link') return 'attribute';
    return null;
  }

  var api = {
    scriptFromStack: scriptFromStack,
    hostOf: hostOf,
    siteOf: siteOf,
    isThirdParty: isThirdParty,
    watcherKey: watcherKey,
    kindOf: kindOf,
    isTextField: isTextField,
    isRejectLabel: isRejectLabel,
    urlChannel: urlChannel
  };

  root.__WATCHERS_CORE__ = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
