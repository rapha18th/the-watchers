/*
 * End to end: load the real extension into Chromium, open the demo checkout, type like a person.
 * Asserts the ghost appears, the leak is caught, Reject all is seen through,
 * and the extension adds zero network requests of its own.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const PORT = 5173; // the shop's HTML names this port
const SHOP = `http://hollowoak.localhost:${PORT}/`;
const EXT = path.join(__dirname, '..', 'extension');
let server;

before(async () => {
  server = spawn(process.execPath, [path.join(__dirname, '..', 'demo', 'server.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'pipe' });
  await new Promise((r) => server.stdout.once('data', r));
});
after(() => server && server.kill());

async function open(withExtension) {
  const args = withExtension ? [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] : [];
  const ctx = await chromium.launchPersistentContext('', { channel: process.env.PW_CHANNEL || 'msedge', headless: !process.env.HEADED, args, viewport: { width: 1280, height: 800 } });
  const requests = [];
  ctx.on('request', (r) => requests.push(r.url()));
  const page = ctx.pages()[0] || await ctx.newPage();
  return { ctx, page, requests };
}

async function act(page) {
  await page.goto(SHOP);
  await page.waitForTimeout(600);
  await page.mouse.move(300, 300);
  await page.mouse.move(600, 420, { steps: 12 });
  await page.click('#email');
  await page.keyboard.type('jane@example.com', { delay: 60 });
  await page.keyboard.press('Tab');
  await page.waitForTimeout(2600);
}

test('a ghost types what the recorder hears, and the leak turns it red', async () => {
  const { ctx, page } = await open(true);
  try {
    await act(page);
    const state = await page.evaluate(() => window.__WATCHERS__.watchers().map((w) => ({
      key: w.key, owner: w.owner, keys: w.keys, moves: w.moves, copiesPage: w.copiesPage, leaks: w.leaks.map((l) => l.form + '/' + l.channel)
    })));
    const replay = state.find((w) => w.key === 'ghostreplay.localhost');
    const pixel = state.find((w) => w.key === 'pixel.localhost');
    assert.ok(replay, 'recorder is named: ' + JSON.stringify(state));
    assert.ok(replay.keys >= 10, 'recorder heard the keystrokes: ' + replay.keys);
    assert.ok(replay.moves > 0, 'recorder heard the mouse');
    assert.ok(replay.copiesPage, 'recorder copies the page');
    assert.ok(replay.leaks.some((l) => l.startsWith('plain/')), 'the plain email left in the replay batch: ' + replay.leaks);
    assert.ok(pixel && pixel.leaks.some((l) => l.startsWith('sha256')), 'the pixel sent the hashed email: ' + JSON.stringify(pixel));
    assert.ok(pixel.leaks.some((l) => l.endsWith('/script')), 'R6.1 the pixel sent the hashed email in a script src: ' + JSON.stringify(pixel.leaks));
    await page.screenshot({ path: path.join(__dirname, 'out', 'ghost.png') });

    // Reject all, then keep typing: the watchers keep listening.
    await page.click('text=Reject all');
    await page.click('input[name="given-name"]');
    await page.keyboard.type('Jane', { delay: 60 });
    await page.waitForTimeout(2400);
    const late = await page.evaluate(() => window.__WATCHERS__.watchers().find((w) => w.key === 'ghostreplay.localhost').afterReject);
    assert.ok(late.keys >= 3, 'still heard keys after Reject all: ' + JSON.stringify(late));
    assert.ok(late.requests >= 1, 'still sent after Reject all');
    await page.screenshot({ path: path.join(__dirname, 'out', 'after-reject.png') });
    await page.keyboard.press('Alt+Shift+W');
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(__dirname, 'out', 'possession-log.png') });
  } finally { await ctx.close(); }
});

test('the extension sends nothing of its own', async () => {
  const a = await open(false);
  await act(a.page); await a.ctx.close();
  const b = await open(true);
  await act(b.page); await b.ctx.close();
  const hosts = (list) => [...new Set(list.map((u) => new URL(u).host))].sort();
  assert.deepStrictEqual(hosts(b.requests), hosts(a.requests), 'same hosts with and without the extension');
  assert.ok(!b.requests.some((u) => u.startsWith('chrome-extension://') === false && /watchers/i.test(u)), 'no request mentions us');
});

test('R6.1 R6.2 R6.3 R6.4 iframe and attribute URLs turn the ghost red, and the page still gets its URL', async () => {
  const { ctx, page, requests } = await open(true);
  try {
    await act(page);
    const out = await page.evaluate(() => {
      const email = document.querySelector('#email').value;
      const third = 'http://pixel.localhost:' + location.port;
      const f = document.createElement('iframe');
      f.src = third + '/p.gif?q=' + encodeURIComponent(email);
      const l = document.createElement('link');
      l.setAttribute('rel', 'prefetch');
      l.setAttribute('href', third + '/p.gif?pf=' + encodeURIComponent(email));
      const l2 = document.createElement('link');
      l2.rel = 'prefetch';
      l2.href = third + '/p.gif?lk=' + encodeURIComponent(email);
      const own = document.createElement('script');
      own.setAttribute('src', '/__received?e=' + encodeURIComponent(email));
      const quiet = document.createElement('script');
      quiet.setAttribute('src', third + '/sync.js?ev=PageView');
      return { lhref: l2.getAttribute('href'), href: l.getAttribute('href'), src: f.getAttribute('src'), own: own.getAttribute('src'), quiet: quiet.getAttribute('src') };
    });
    await page.waitForTimeout(400);
    const pixel = await page.evaluate(() => window.__WATCHERS__.watchers().find((w) => w.key === 'pixel.localhost').leaks.map((x) => x.channel));
    assert.ok(pixel.includes('iframe'), 'R6.2 iframe channel: ' + pixel);
    assert.ok(pixel.includes('attribute'), 'R6.2 attribute channel: ' + pixel);
    const n = pixel.filter((c) => c === 'attribute').length;
    assert.strictEqual(n, 2, 'R6.1 R6.3 setAttribute and link.href each count once, not the first-party or quiet ones: ' + pixel);
    assert.ok(out.lhref.includes('lk=') && out.href.includes('pf=') && out.src.includes('q=') && out.own.startsWith('/__received') && out.quiet.endsWith('ev=PageView'), 'R6.4 the page set exactly what it asked for: ' + JSON.stringify(out));
    assert.ok(requests.some((u) => u.includes('/sync.js?em=')), 'R6.4 the script request still went out');
  } finally { await ctx.close(); }
});

