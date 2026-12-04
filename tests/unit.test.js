/*
 * Property tests for the pure parts: attribution and the payload matcher.
 * Each property maps to an EARS requirement in .kiro/specs/the-watchers/requirements.md.
 */
const { test } = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const fc = require('fast-check');
const C = require('../extension/src/core.js');
const M = require('../extension/src/matcher.js');
const R = require('../extension/src/radar.js');

const value = fc.string({ minLength: M.MIN_LEN, maxLength: 40 }).filter((s) => s.trim().length >= M.MIN_LEN);
const noise = fc.string({ maxLength: 200 });
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

test('R2.1 a typed value inside any payload is found as plain', () => {
  fc.assert(fc.property(value, noise, noise, (v, a, b) => {
    const hits = M.findLeaks(a + v + b, [{ id: 'f1', value: v }]);
    return hits.length === 1 && hits[0].id === 'f1';
  }));
});

test('R2.2 a URL-encoded value is found', () => {
  fc.assert(fc.property(value, noise, (v, a) => {
    const hits = M.findLeaks('https://t.example/c?x=' + encodeURIComponent(v) + '&' + encodeURIComponent(a), [{ id: 'f', value: v }]);
    return hits.length === 1;
  }));
});

test('R2.3 a payload sent whole as base64 is decoded and searched', () => {
  fc.assert(fc.property(value, noise, (v, a) => {
    const payload = Buffer.from(JSON.stringify({ a, v }), 'utf8').toString('base64');
    const hits = M.findLeaks(payload, [{ id: 'f', value: v }]);
    return hits.length === 1;
  }));
});

test('R2.4 a SHA-256 of the normalised email is found when its hash is known', () => {
  fc.assert(fc.property(fc.emailAddress(), (email) => {
    const shown = '  ' + email.toUpperCase() + ' ';
    const norm = shown.trim().toLowerCase();
    const payload = JSON.stringify({ ev: 'AddPaymentInfo', ud: { em: sha(norm) } });
    const hits = M.findLeaks(payload, [{ id: 'f', value: shown, hashes: { 'sha256 (lowercased)': sha(norm) } }]);
    return hits.length === 1 && hits[0].form.startsWith('sha256');
  }));
});

test('R2.5 short values never match, so single letters do not cry wolf', () => {
  fc.assert(fc.property(fc.string({ maxLength: M.MIN_LEN - 1 }), noise, (v, a) => {
    return M.findLeaks(a + v + a, [{ id: 'f', value: v }]).length === 0;
  }));
});

test('R2.6 a value that is not in the payload is never reported', () => {
  fc.assert(fc.property(value, noise, (v, a) => {
    fc.pre(!a.toLowerCase().includes(v.trim().toLowerCase()));
    fc.pre(!a.toLowerCase().includes(encodeURIComponent(v.trim()).toLowerCase()));
    return M.findLeaks(a, [{ id: 'f', value: v }]).length === 0;
  }));
});

test('R1.2 attribution names the first web script on the stack, never the extension', () => {
  const stack = [
    'Error',
    '    at callerKey (chrome-extension://abc/src/hooks.js:60:17)',
    '    at EventTarget.addEventListener (chrome-extension://abc/src/hooks.js:120:15)',
    '    at Ss (https://www.clarity.ms/s/0.8.9/clarity.js:1:4410)',
    '    at https://shop.example/app.js:3:9'
  ].join('\n');
  assert.strictEqual(C.scriptFromStack(stack), 'https://www.clarity.ms/s/0.8.9/clarity.js');
  assert.strictEqual(C.scriptFromStack('Error\n    at chrome-extension://abc/x.js:1:1'), null);
});

test('R1.3 first and third parties are told apart', () => {
  assert.strictEqual(C.isThirdParty('cdn.shop.example', 'www.shop.example'), false);
  assert.strictEqual(C.isThirdParty('www.clarity.ms', 'www.shop.example'), true);
  assert.strictEqual(C.isThirdParty('ghostreplay.localhost:5173', 'hollowoak.localhost:5173'), true);
  assert.strictEqual(C.isThirdParty('hollowoak.localhost:5173', 'hollowoak.localhost:5173'), false);
  fc.assert(fc.property(fc.domain(), (d) => C.isThirdParty(d, d) === false));
});

test('R1.4 watchers go by their site', () => {
  assert.strictEqual(C.watcherKey('k.clarity.ms'), 'clarity.ms');
  assert.strictEqual(C.watcherKey('ghostreplay.localhost:5173'), 'ghostreplay.localhost');
  assert.deepStrictEqual(R.lookup('clarity.ms'), { owner: 'Microsoft Clarity', kind: 'session replay' });
  assert.strictEqual(R.lookup('static.hotjar.com').owner, 'Hotjar');
  assert.strictEqual(R.lookup('nobody.example').owner, null);
});

test('R3.1 Reject all is recognised in the words sites use', () => {
  ['Reject all', 'REJECT ALL', 'Decline', 'Refuse all', 'Necessary only', 'Only necessary cookies', 'Deny'].forEach((t) => assert.ok(C.isRejectLabel(t), t));
  ['Accept all', 'Allow all', 'Settings', 'Continue to payment'].forEach((t) => assert.ok(!C.isRejectLabel(t), t));
});

test('R1.1 event kinds sort into keys, moves and other', () => {
  assert.strictEqual(C.kindOf('input'), 'keys');
  assert.strictEqual(C.kindOf('KeyDown'), 'keys');
  assert.strictEqual(C.kindOf('mousemove'), 'moves');
  assert.strictEqual(C.kindOf('scroll'), 'other');
  assert.strictEqual(C.kindOf('load'), null);
});

test('R6.1 a typed value in a script, iframe or attribute URL is found in every disguise', () => {
  fc.assert(fc.property(fc.emailAddress(), (email) => {
    const norm = email.trim().toLowerCase();
    const h = sha(norm);
    const field = [{ id: 'f', value: email, hashes: { 'sha256 (lowercased)': h } }];
    const urls = [
      'https://ads.example/t.js?e=' + email,
      'https://ads.example/t.js?e=' + encodeURIComponent(email),
      'https://ads.example/frame.html?q=' + Buffer.from(JSON.stringify({ e: email }), 'utf8').toString('base64'),
      'https://ads.example/sync.js?em=' + h
    ];
    return urls.every((u) => M.findLeaks(u, field).length === 1);
  }));
});

test('R6.2 channels are named script, iframe and attribute', () => {
  assert.strictEqual(C.urlChannel('SCRIPT', 'src'), 'script');
  assert.strictEqual(C.urlChannel('IFRAME', 'src'), 'iframe');
  fc.assert(fc.property(fc.constantFrom('SCRIPT', 'IFRAME', 'LINK', 'A', 'IMG', 'DIV'), fc.constantFrom('src', 'SRC'), (tag, name) => {
    return C.urlChannel(tag, name, true) === 'attribute';
  }));
  assert.strictEqual(C.urlChannel('LINK', 'Href', true), 'attribute');
  assert.strictEqual(C.urlChannel('LINK', 'href', true), 'attribute');
  assert.strictEqual(C.urlChannel('LINK', 'href'), 'attribute', 'link.href = url is an attribute channel');
});

test('R6.3 other attributes and setters are ignored, and a URL without the value reports nothing', () => {
  fc.assert(fc.property(fc.string().filter((n) => !/^(src|href)$/i.test(n)), (n) => {
    return C.urlChannel('SCRIPT', n, true) === null && C.urlChannel('SCRIPT', n) === null;
  }));
  assert.strictEqual(C.urlChannel('SCRIPT', 'href'), null);
  ['A', 'DIV', 'SCRIPT', 'IFRAME'].forEach((t) => assert.strictEqual(C.urlChannel(t, 'href', true), null, t + ' href sends nothing'));
  assert.strictEqual(C.urlChannel('LINK', 'src'), null);
  assert.strictEqual(C.urlChannel('IMG', 'src'), null);
  fc.assert(fc.property(value, (v) => {
    fc.pre(!'https://ads.example/t.js?ev=PageView'.toLowerCase().includes(v.trim().toLowerCase()));
    return M.findLeaks('https://ads.example/t.js?ev=PageView', [{ id: 'f', value: v }]).length === 0;
  }));
});

