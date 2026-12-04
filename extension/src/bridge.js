/*
 * THE WATCHERS: bridge (isolated world).
 * Carries two things only: a watcher count up to the toolbar badge,
 * and a "toggle the log" tap down from the toolbar button.
 */
(function () {
  'use strict';
  window.addEventListener('message', function (e) {
    if (e.source !== window || !e.data || e.data.__watchers !== 'count') return;
    var n = Number(e.data.n) || 0;
    try { chrome.runtime.sendMessage({ type: 'count', n: n }); } catch (err) { /* extension reloaded */ }
  });
  chrome.runtime.onMessage.addListener(function (msg) {
    if (msg && msg.type === 'toggle-log') window.postMessage({ __watchers: 'toggle-log' }, '*');
  });
})();
