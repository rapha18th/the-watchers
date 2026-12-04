#!/usr/bin/env node
/*
 * Tracker Radar MCP server, for development in Kiro.
 * One tool, name_watcher(domain): the extension's own list first, then DuckDuckGo Tracker Radar
 * (github.com/duckduckgo/tracker-radar, CC BY-NC-SA 4.0) for owner, categories and prevalence.
 * Kiro uses it to name unknown domains before they go into extension/src/radar.js.
 * This runs on the developer's machine only. The extension never calls it.
 */
const readline = require('readline');
const radar = require('../../extension/src/radar.js');

const TOOL = {
  name: 'name_watcher',
  description: 'Who runs this tracking domain? Returns owner, categories and prevalence from DuckDuckGo Tracker Radar, plus whether extension/src/radar.js already knows it.',
  inputSchema: { type: 'object', properties: { domain: { type: 'string', description: 'e.g. clarity.ms' } }, required: ['domain'] }
};

async function nameWatcher(domain) {
  const d = String(domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
  const local = radar.lookup(d);
  const out = { domain: d, inExtension: local.owner != null, extension: local };
  const parts = d.split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    const candidate = parts.slice(i).join('.');
    try {
      const res = await fetch(`https://raw.githubusercontent.com/duckduckgo/tracker-radar/main/domains/US/${candidate}.json`);
      if (!res.ok) continue;
      const j = await res.json();
      out.trackerRadar = {
        domain: candidate,
        owner: j.owner && (j.owner.displayName || j.owner.name),
        categories: j.categories || [],
        prevalence: j.prevalence,
        sites: j.sites
      };
      break;
    } catch (e) { out.error = String(e.message || e); }
  }
  return out;
}

function reply(id, result) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n'); }
function fail(id, code, message) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n'); }

readline.createInterface({ input: process.stdin }).on('line', async (line) => {
  let msg;
  try { msg = JSON.parse(line.replace(/^\uFEFF/, '')); } catch (e) { return; }
  const { id, method, params } = msg;
  if (method === 'initialize') {
    return reply(id, { protocolVersion: (params && params.protocolVersion) || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'tracker-radar', version: '1.0.0' } });
  }
  if (method === 'notifications/initialized' || id === undefined) return;
  if (method === 'ping') return reply(id, {});
  if (method === 'tools/list') return reply(id, { tools: [TOOL] });
  if (method === 'tools/call') {
    if (!params || params.name !== TOOL.name) return fail(id, -32602, 'unknown tool');
    const result = await nameWatcher(params.arguments && params.arguments.domain);
    return reply(id, { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] });
  }
  return fail(id, -32601, 'method not found');
});
