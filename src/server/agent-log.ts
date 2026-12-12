import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AgentActivity } from '../shared/types.js';

/** Entries kept per project; older ones drop off. */
const MAX_ENTRIES = 200;
/** The same call again within this time adds to the last entry instead of a new line. */
const MERGE_WINDOW_MS = 20_000;

/** Logs for project folders that no longer exist: kept in memory so a deleted folder is never recreated. */
const volatile = new Map<string, AgentActivity[]>();

export function getAgentLogPath(rootDir: string): string {
  return path.join(rootDir, '.vibestudio', 'agent-log.json');
}

/** Newest first. A missing or damaged file reads as an empty log. */
export function loadAgentLog(rootDir: string): AgentActivity[] {
  if (!fs.existsSync(rootDir)) return volatile.get(rootDir) ?? [];
  try {
    const parsed = JSON.parse(fs.readFileSync(getAgentLogPath(rootDir), 'utf8'));
    return Array.isArray(parsed) ? parsed.filter((e) => e && typeof e.tool === 'string') : [];
  } catch {
    return [];
  }
}

function saveAgentLog(rootDir: string, entries: AgentActivity[]): void {
  if (!fs.existsSync(rootDir)) {
    volatile.set(rootDir, entries.slice(0, MAX_ENTRIES));
    return;
  }
  const p = getAgentLogPath(rootDir);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(entries.slice(0, MAX_ENTRIES), null, 2), 'utf8');
}

/**
 * Add one tool call to the log and return the entry it landed in. Agents often repeat a
 * call (polling for feedback), so a repeat of the latest entry within a short time raises
 * its count rather than filling the log with copies.
 */
export function appendAgentLog(
  rootDir: string,
  call: { tool: string; client?: string; target?: string; feedbackId?: string },
): AgentActivity {
  const entries = loadAgentLog(rootDir);
  const now = new Date();
  const latest = entries[0];
  if (
    latest &&
    latest.tool === call.tool &&
    latest.client === call.client &&
    latest.target === call.target &&
    latest.feedbackId === call.feedbackId &&
    now.getTime() - Date.parse(latest.at) < MERGE_WINDOW_MS
  ) {
    const merged: AgentActivity = { ...latest, at: now.toISOString(), count: (latest.count || 1) + 1 };
    entries[0] = merged;
    saveAgentLog(rootDir, entries);
    return merged;
  }
  const entry: AgentActivity = {
    id: `act_${now.getTime().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    tool: call.tool,
    client: call.client,
    target: call.target,
    feedbackId: call.feedbackId,
    at: now.toISOString(),
    count: 1,
  };
  saveAgentLog(rootDir, [entry, ...entries]);
  return entry;
}

export function clearAgentLog(rootDir: string): void {
  volatile.delete(rootDir);
  try {
    fs.rmSync(getAgentLogPath(rootDir), { force: true });
  } catch {}
}
