/*
 * THE WATCHERS: who is watching.
 * A short, hand-kept list of who runs common recording and tracking domains.
 * During development the Kiro MCP server (tools/radar-mcp) checks unknown domains
 * against DuckDuckGo Tracker Radar. The extension itself never looks anything up online.
 */
(function (root) {
  'use strict';

  var R = {
    // Session replay: they record what you type and where you move.
    'clarity.ms': ['Microsoft Clarity', 'session replay'],
    'hotjar.com': ['Hotjar', 'session replay'],
    'hotjar.io': ['Hotjar', 'session replay'],
    'fullstory.com': ['FullStory', 'session replay'],
    'contentsquare.net': ['Contentsquare', 'session replay'],
    'mouseflow.com': ['Mouseflow', 'session replay'],
    'smartlook.com': ['Smartlook', 'session replay'],
    'smartlook.cloud': ['Smartlook', 'session replay'],
    'logrocket.io': ['LogRocket', 'session replay'],
    'lr-ingest.io': ['LogRocket', 'session replay'],
    'lr-ingest.com': ['LogRocket', 'session replay'],
    'quantummetric.com': ['Quantum Metric', 'session replay'],
    'inspectlet.com': ['Inspectlet', 'session replay'],
    'luckyorange.com': ['Lucky Orange', 'session replay'],
    'luckyorange.net': ['Lucky Orange', 'session replay'],
    'yandex.ru': ['Yandex Metrica', 'session replay'],
    'posthog.com': ['PostHog', 'session replay'],
    'heapanalytics.com': ['Heap', 'analytics'],
    'heap.io': ['Heap', 'analytics'],
    // Analytics and advertising.
    'google-analytics.com': ['Google Analytics', 'analytics'],
    'googletagmanager.com': ['Google Tag Manager', 'analytics'],
    'doubleclick.net': ['Google Ads', 'advertising'],
    'googleadservices.com': ['Google Ads', 'advertising'],
    'facebook.net': ['Meta Pixel', 'advertising'],
    'facebook.com': ['Meta', 'advertising'],
    'tiktok.com': ['TikTok Pixel', 'advertising'],
    'sc-static.net': ['Snap Pixel', 'advertising'],
    'snapchat.com': ['Snap', 'advertising'],
    'bing.com': ['Microsoft Advertising', 'advertising'],
    'licdn.com': ['LinkedIn Insight', 'advertising'],
    'linkedin.com': ['LinkedIn', 'advertising'],
    'pinimg.com': ['Pinterest Tag', 'advertising'],
    'pinterest.com': ['Pinterest', 'advertising'],
    'ads-twitter.com': ['X Ads', 'advertising'],
    'criteo.com': ['Criteo', 'advertising'],
    'criteo.net': ['Criteo', 'advertising'],
    'taboola.com': ['Taboola', 'advertising'],
    'outbrain.com': ['Outbrain', 'advertising'],
    'klaviyo.com': ['Klaviyo', 'marketing'],
    'segment.com': ['Segment', 'analytics'],
    'segment.io': ['Segment', 'analytics'],
    'amplitude.com': ['Amplitude', 'analytics'],
    'mixpanel.com': ['Mixpanel', 'analytics'],
    'sentry.io': ['Sentry', 'error monitoring'],
    'datadoghq.com': ['Datadog RUM', 'analytics'],
    'nr-data.net': ['New Relic', 'analytics'],
    'newrelic.com': ['New Relic', 'analytics'],
    // The demo shop in this repo.
    'ghostreplay.localhost': ['rrweb recorder (demo)', 'session replay'],
    'pixel.localhost': ['Ad pixel (demo)', 'advertising']
  };

  /** Look up a watcher key, then each parent domain. */
  function lookup(key) {
    var k = String(key || '').toLowerCase();
    while (k) {
      if (R[k]) return { owner: R[k][0], kind: R[k][1] };
      var dot = k.indexOf('.');
      if (dot === -1) break;
      k = k.slice(dot + 1);
    }
    return { owner: null, kind: 'unknown' };
  }

  var api = { lookup: lookup, size: Object.keys(R).length };
  root.__WATCHERS_RADAR__ = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
