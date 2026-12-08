#!/usr/bin/env node
import path from 'node:path';
import { getAgentStatuses, runAgentSetup } from './server/agent-setup.js';
import { loadFeedbackPackets, readActiveSession, updateFeedbackStatus } from './server/feedback-store.js';
import { startStudioServer } from './server/index.js';
import { runMcpServer } from './mcp/server.js';

function printHelp() {
  console.log(`VibeStudio — Universal Visual Studio & Agent Feedback Bridge

Usage:
  vibestudio open [projectDir] [--url http://localhost:5173] [--port 4177]
  vibestudio mcp [--project projectDir]
  vibestudio setup [--all-detected] [--client antigravity,claude_code,codex,opencode] [--dry-run]
  vibestudio doctor
  vibestudio feedback list [--project projectDir] [--status open|resolved|all]
  vibestudio feedback resolve <id> --summary "Fixed button color" [--project projectDir]
`);
}

function getFlag(args: string[], name: string): string | undefined {
  const idx = args.indexOf(name);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args[idx + 1];
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0] || 'help';

  if (cmd === 'help' || cmd === '--help' || cmd === '-h') {
    printHelp();
    return;
  }

  if (cmd === 'mcp') {
    const projectDir = getFlag(args, '--project');
    await runMcpServer(projectDir);
    return;
  }

  if (cmd === 'open' || cmd === 'start' || cmd === 'serve') {
    const positional = args.slice(1).find((a) => !a.startsWith('--'));
    const rootDir = path.resolve(positional || process.cwd());
    const devUrl = getFlag(args, '--url');
    const port = Number(getFlag(args, '--port') || 4177);

    const handle = await startStudioServer({ rootDir, port, devUrl });
    console.log(`VibeStudio running at ${handle.url}`);
    console.log(`  Project: ${rootDir}`);
    if (devUrl) console.log(`  Dev URL: ${devUrl}`);
    console.log('  Press Ctrl+C to stop.');

    process.on('SIGINT', async () => {
      await handle.close();
      process.exit(0);
    });
    return;
  }

  if (cmd === 'setup') {
    const allDetected = args.includes('--all-detected') || !getFlag(args, '--client');
    const clientFlag = getFlag(args, '--client');
    const clients = clientFlag ? clientFlag.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
    const dryRun = args.includes('--dry-run');
    const results = runAgentSetup({ allDetected, clients, dryRun });
    console.log(JSON.stringify({ dryRun, results }, null, 2));
    return;
  }

  if (cmd === 'doctor') {
    const statuses = getAgentStatuses();
    const active = readActiveSession();
    console.log(JSON.stringify({ healthy: true, activeSession: active, agents: statuses }, null, 2));
    return;
  }

  if (cmd === 'feedback') {
    const sub = args[1] || 'list';
    const projectArg = getFlag(args, '--project');
    const rootDir = path.resolve(projectArg || readActiveSession()?.rootDir || process.cwd());

    if (sub === 'list') {
      const status = getFlag(args, '--status') || 'open';
      let items = loadFeedbackPackets(rootDir);
      if (status !== 'all') items = items.filter((f) => f.status === status);
      console.log(JSON.stringify({ rootDir, count: items.length, items }, null, 2));
      return;
    }

    if (sub === 'resolve') {
      const id = args[2];
      const summary = getFlag(args, '--summary') || 'Resolved via CLI';
      if (!id) {
        console.error('Missing feedback id. Usage: vibestudio feedback resolve <id> --summary "..."');
        process.exit(1);
      }
      const updated = updateFeedbackStatus(rootDir, id, 'resolved', { summary, resolvedBy: 'cli' });
      if (!updated) {
        console.error(`Feedback "${id}" not found in ${rootDir}`);
        process.exit(1);
      }
      console.log(JSON.stringify({ ok: true, packet: updated }, null, 2));
      return;
    }
  }

  printHelp();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
