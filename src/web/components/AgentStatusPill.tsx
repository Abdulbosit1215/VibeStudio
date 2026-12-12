import React, { useEffect, useState } from 'react';
import type { AgentActivity, FeedbackPacket } from '../../shared/types';
import { AgentOrb, moodForTool } from './AgentOrb';

/** How long after its last tool call the agent still counts as working. */
const WORKING_WINDOW_MS = 30_000;

/** What the agent is doing, in words, for each VibeStudio tool. */
const TOOL_VERBS: Record<string, string> = {
  vibestudio_status: 'checking the studio',
  vibestudio_open: 'opening a project',
  vibestudio_get_feedback: 'reading your notes',
  vibestudio_get_feedback_detail: 'reading a note',
  vibestudio_resolve_feedback: 'marking a fix done',
  vibestudio_get_visual_edits: 'reading your edits',
  vibestudio_get_timeline: 'reading the timeline',
  vibestudio_update_timeline_clip: 'editing the timeline',
  vibestudio_highlight_in_studio: 'pointing something out',
  vibestudio_pick_components: 'opening the component picker',
  vibestudio_get_picks: 'reading your picks',
  vibestudio_record_pick: 'saving your picks',
};

/** MCP clients report ids like "claude-code"; show the product name people know. */
const CLIENT_NAMES: Record<string, string> = {
  'claude-code': 'Claude Code',
  'claude-ai': 'Claude',
  claude: 'Claude',
  cursor: 'Cursor',
  'cursor-vscode': 'Cursor',
  codex: 'Codex',
  'codex-mcp-client': 'Codex',
  antigravity: 'Antigravity',
  windsurf: 'Windsurf',
  'gemini-cli': 'Gemini CLI',
  cline: 'Cline',
  vscode: 'VS Code',
  'visual-studio-code': 'VS Code',
};

function agentName(client: string | undefined): string {
  if (!client) return 'Your agent';
  const known = CLIENT_NAMES[client.toLowerCase().replace(/\s+/g, '-')];
  if (known) return known;
  // A display name ("My Agent") reads fine as is; a bare id ("mcp-client-x") does not.
  return /\s|[A-Z]/.test(client) ? client : 'Your agent';
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

const seenKey = (rootDir: string) => `vibestudio:inbox-seen:${rootDir}`;

function readSeen(rootDir: string): number {
  try {
    const raw = localStorage.getItem(seenKey(rootDir));
    if (raw) return Number(raw) || 0;
    // First visit: fixes made before today's session are not news.
    const now = Date.now();
    localStorage.setItem(seenKey(rootDir), String(now));
    return now;
  } catch {
    return 0;
  }
}

type PillState =
  | { kind: 'working'; text: string }
  | { kind: 'review'; text: string; count: number }
  | { kind: 'waiting'; text: string; count: number }
  | { kind: 'idle'; text: string };

interface AgentStatusPillProps {
  rootDir: string | undefined;
  feedback: FeedbackPacket[];
  activity: AgentActivity | null;
  inboxOpen: boolean;
  onOpenInbox: () => void;
}

/**
 * A small live indicator in the top bar: what the coding agent is doing right now,
 * how many fixes wait for review, or how many notes wait for the agent.
 */
export const AgentStatusPill: React.FC<AgentStatusPillProps> = ({
  rootDir,
  feedback,
  activity,
  inboxOpen,
  onOpenInbox,
}) => {
  const [seenAt, setSeenAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (rootDir) setSeenAt(readSeen(rootDir));
  }, [rootDir]);

  // Opening the Inbox counts as reviewing what the agent fixed.
  useEffect(() => {
    if (!inboxOpen || !rootDir) return;
    const t = Date.now();
    setSeenAt(t);
    try {
      localStorage.setItem(seenKey(rootDir), String(t));
    } catch {}
  }, [inboxOpen, rootDir, feedback]);

  // Re-render when the working window ends, so the pill moves on without a new event.
  const activityAt = activity ? Date.parse(activity.at) : 0;
  useEffect(() => {
    setNow(Date.now());
    const left = activityAt + WORKING_WINDOW_MS - Date.now();
    if (left <= 0) return;
    const timer = window.setTimeout(() => setNow(Date.now()), left + 50);
    return () => window.clearTimeout(timer);
  }, [activityAt]);

  const toReview = feedback.filter(
    (f) => f.status === 'resolved' && f.resolution && Date.parse(f.resolution.resolvedAt) > seenAt,
  ).length;
  const waiting = feedback.filter((f) => f.status !== 'resolved').length;
  const working = activity !== null && now - activityAt < WORKING_WINDOW_MS;
  const name = agentName(activity?.client);

  let state: PillState | null = null;
  if (working && activity) {
    state = { kind: 'working', text: `${name} is ${TOOL_VERBS[activity.tool] ?? 'working'}` };
  } else if (toReview > 0) {
    state = { kind: 'review', text: `${plural(toReview, 'fix', 'fixes')} to review`, count: toReview };
  } else if (waiting > 0) {
    state = { kind: 'waiting', text: `${plural(waiting, 'note', 'notes')} waiting for ${name === 'Your agent' ? 'your agent' : name}`, count: waiting };
  } else if (activity) {
    state = { kind: 'idle', text: 'Up to date' };
  }

  // No agent has connected and nothing is waiting: the Connect button already covers this.
  if (!state) return null;

  return (
    <>
      <button
        type="button"
        className={`vs-agent-pill is-${state.kind}`}
        onClick={onOpenInbox}
        title={`${state.text}. Open the Agent Inbox.`}
        aria-label={`${state.text}. Open the Agent Inbox.`}
      >
        {state.kind === 'working' ? (
          <AgentOrb mood={moodForTool(activity?.tool)} size={14} />
        ) : (
          <span className="vs-agent-pill-dot" aria-hidden="true" />
        )}
        <span className="vs-agent-pill-text" aria-hidden="true">
          {state.text}
        </span>
        {'count' in state && (
          <span className="vs-agent-pill-count" aria-hidden="true">
            {state.count}
          </span>
        )}
      </button>
      {/* Announced on change at every screen size, even when the label is hidden. */}
      <span className="vs-sr-only" role="status">
        {state.text}
      </span>
    </>
  );
};
