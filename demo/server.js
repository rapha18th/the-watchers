/*
 * Demo world for THE WATCHERS. One port, three sites, told apart by name:
 *   hollowoak.localhost   a candle shop checkout (first party)
 *   ghostreplay.localhost a self-hosted rrweb session recorder (third party)
 *   pixel.localhost       an ad pixel that hashes your email, the way "advanced matching" pixels do
 * Chrome resolves every *.localhost name to this machine, so no hosts file is needed.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 5173);
const ROOT = __dirname;
const RRWEB = path.join(ROOT, '..', 'node_modules', 'rrweb', 'dist', 'rrweb.umd.min.cjs');
const received = { replay: 0, replayBytes: 0, pixel: 0 };

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

function send(res, code, body, type, extra) {
  res.writeHead(code, Object.assign({ 'content-type': type || 'text/plain', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }, extra || {}));
  res.end(body);
}

function file(res, p) {
  fs.readFile(p, (err, buf) => err ? send(res, 404, 'not found') : send(res, 200, buf, TYPES[path.extname(p)] || 'application/octet-stream'));
}

function drain(req, cb) {
  let n = 0;
  req.on('data', (c) => { n += c.length; });
  req.on('end', () => cb(n));
}

http.createServer((req, res) => {
  const host = String(req.headers.host || '').split(':')[0];
  const url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204, '', 'text/plain', { 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, GET' });

  if (host === 'ghostreplay.localhost') {
    if (url.pathname === '/rrweb.js') return file(res, RRWEB);
    if (url.pathname === '/recorder.js') return file(res, path.join(ROOT, 'third', 'recorder.js'));
    if (url.pathname === '/ingest') return drain(req, (n) => { received.replay++; received.replayBytes += n; send(res, 204, ''); });
    return send(res, 404, 'not found');
  }
  if (host === 'pixel.localhost') {
    if (url.pathname === '/pixel.js') return file(res, path.join(ROOT, 'third', 'pixel.js'));
    if (url.pathname === '/sync.js') { received.pixel++; return send(res, 200, '/* synced */', 'text/javascript; charset=utf-8'); }
    if (url.pathname === '/p.gif') { received.pixel++; return send(res, 200, GIF, 'image/gif'); }
    if (url.pathname === '/collect') return drain(req, () => { received.pixel++; send(res, 204, ''); });
    return send(res, 404, 'not found');
  }
  // Anything else is the shop.
  if (url.pathname === '/__received') return send(res, 200, JSON.stringify(received), 'application/json');
  const p = path.normalize(path.join(ROOT, 'shop', url.pathname === '/' ? 'index.html' : url.pathname));
  if (!p.startsWith(path.join(ROOT, 'shop'))) return send(res, 403, 'no');
  return file(res, p);
}).listen(PORT, () => {
  console.log(`Hollow Oak checkout: http://hollowoak.localhost:${PORT}/`);
});
