#!/usr/bin/env node
/*
 * Privacy guard. Fails the build if the extension could send anything anywhere.
 * Rules (see .kiro/steering/privacy.md):
 *  1. The manifest asks for no permissions and no host permissions.
 *  2. Outside hooks.js, no file names a network API at all.
 *  3. Inside hooks.js, network APIs are only ever called through the saved original, on the page's behalf.
 *  4. Nothing uses chrome.storage, cookies or remote code.
 */
const fs = require('fs');
const path = require('path');

const EXT = path.join(__dirname, '..', 'extension');
const problems = [];

const manifest = JSON.parse(fs.readFileSync(path.join(EXT, 'manifest.json'), 'utf8'));
if ((manifest.permissions || []).length) problems.push('manifest asks for permissions: ' + manifest.permissions.join(', '));
if ((manifest.host_permissions || []).length) problems.push('manifest asks for host permissions');
if (manifest.externally_connectable) problems.push('manifest is externally connectable');
if (manifest.content_security_policy) problems.push('manifest changes the CSP');

const NET = /\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts|RTCPeerConnection)\b/;
const NEVER = /\b(chrome\.storage|chrome\.cookies|eval\s*\(|new Function\s*\()/;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]);
}

for (const file of walk(EXT).filter((f) => f.endsWith('.js'))) {
  const rel = path.relative(EXT, file).replace(/\\/g, '/');
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    const code = line.replace(/\/\/.*$/, '').replace(/^\s*\*.*$/, '');
    if (NEVER.test(code)) problems.push(`${rel}:${i + 1} uses a forbidden API: ${line.trim()}`);
    if (!NET.test(code)) return;
    if (rel !== 'src/hooks.js') return problems.push(`${rel}:${i + 1} names a network API: ${line.trim()}`);
    // In hooks.js a network name may appear only in a hook definition or a call to the saved original.
    const allowed = /(var orig\w+ = |window\.fetch = function|origFetch|navigator\.sendBeacon = function|navigator\.sendBeacon\)|WebSocket\.prototype\.send|if \(window\.WebSocket\)|XMLHttpRequest\.prototype\.(open|send)|sent\('(fetch|xhr|beacon|websocket)'|input\.clone\(\)|var origBeacon)/;
    if (!allowed.test(code)) problems.push(`${rel}:${i + 1} uses a network API outside a page hook: ${line.trim()}`);
  });
}

if (problems.length) {
  console.error('Privacy scan FAILED:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log('Privacy scan passed: no permissions, no network calls of our own.');
