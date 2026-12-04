/*
 * THE WATCHERS: background.
 * Sets the toolbar badge and opens the Possession Log. It has no network permission and makes no requests.
 */
chrome.runtime.onMessage.addListener(function (msg, sender) {
  if (!msg || msg.type !== 'count' || !sender.tab) return;
  var n = Math.max(0, Math.min(99, Number(msg.n) || 0));
  chrome.action.setBadgeText({ tabId: sender.tab.id, text: n ? String(n) : '' });
  chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#b3122a' });
});

chrome.action.onClicked.addListener(function (tab) {
  if (tab && tab.id != null) chrome.tabs.sendMessage(tab.id, { type: 'toggle-log' }).catch(function () {});
});
