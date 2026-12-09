#!/usr/bin/env node
// Starts the MCP server and checks it answers the way an MCP directory (Glama) introspects it:
// initialize, then tools/list. Pass the command to start it, or nothing for the local build.
//
//   node scripts/mcp-smoke.mjs                                   (runs node dist/cli.js mcp)
//   node scripts/mcp-smoke.mjs docker run -i --rm vibestudio-mcp

import { spawn } from 'node:child_process';
import fs from 'node:fs';

const EXPECTED_TOOLS = 11;
const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const [cmd, ...args] = process.argv.length > 2 ? process.argv.slice(2) : ['node', 'dist/cli.js', 'mcp'];

const child = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'inherit'] });
const pending = new Map();
let buffer = '';

child.stdout.on('data', (chunk) => {
  buffer += chunk;
  let nl;
  while ((nl = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, nl).trim();
    buffer = buffer.slice(nl + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (msg.id !== undefined && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  }
});

let nextId = 1;
function request(method, params = {}) {
  const id = nextId++;
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  return new Promise((resolve, reject) => {
    pending.set(id, (msg) => (msg.error ? reject(new Error(`${method}: ${msg.error.message}`)) : resolve(msg.result)));
  });
}

function fail(message) {
  console.error(`MCP SMOKE FAILED: ${message}`);
  child.kill();
  process.exit(1);
}

const timer = setTimeout(() => fail('no answer within 60 seconds'), 60_000);
child.on('exit', (code) => {
  if (pending.size) fail(`server exited with code ${code} before answering`);
});

try {
  const init = await request('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'vibestudio-smoke', version: '1.0.0' },
  });
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const { tools } = await request('tools/list');

  if (init.serverInfo?.name !== 'vibestudio') fail(`server name is ${init.serverInfo?.name}`);
  if (init.serverInfo?.version !== pkg.version) fail(`server version ${init.serverInfo?.version} is not ${pkg.version}`);
  // Tools marked visibility ['app'] are for the MCP Apps picker view only, not for the model.
  const modelTools = tools.filter((t) => {
    const visibility = t._meta?.ui?.visibility;
    return !Array.isArray(visibility) || visibility.includes('model');
  });
  if (modelTools.length !== EXPECTED_TOOLS) {
    fail(`expected ${EXPECTED_TOOLS} model tools, got ${modelTools.length}: ${modelTools.map((t) => t.name).join(', ')}`);
  }

  console.log(
    `MCP SMOKE PASSED: ${init.serverInfo.name} ${init.serverInfo.version}, ${modelTools.length} tools (+${tools.length - modelTools.length} app-only)`,
  );
  clearTimeout(timer);
  child.kill();
  process.exit(0);
} catch (err) {
  fail(err.message);
}
