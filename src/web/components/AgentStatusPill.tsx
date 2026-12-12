import React, { useEffect, useState } from 'react';
import type { AgentActivity, FeedbackPacket } from '../../shared/types';
import { AgentOrb, moodForTool } from './AgentOrb';
import { TOOL_VERBS, agentName } from '../lib/agent-activity';

/** How long after its last tool call the agent still counts as working. */
const WORKING_WINDOW_MS = 30_000;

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

/** `text` is the full sentence; `short` fits medium screens, where the top bar is tight. */
type PillState =
  | { kind: 'working'; text: string; short: string }
  | { kind: 'review'; text: string; short: string; count: number }
  | { kind: 'waiting'; text: string; short: string; count: number }
  | { kind: 'idle'; text: string; short: string };

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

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
  // null until the project is known, so old fixes never flash as "to review" on load.
  const [seenAt, setSeenAt] = useState<number | null>(null);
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

  const toReview =
    seenAt === null
      ? 0
      : feedback.filter(
          (f) => f.status === 'resolved' && f.resolution && Date.parse(f.resolution.resolvedAt) > seenAt,
        ).length;
  const waiting = feedback.filter((f) => f.status !== 'resolved').length;
  const working = activity !== null && now - activityAt < WORKING_WINDOW_MS;
  const name = agentName(activity?.client);

  let state: PillState | null = null;
  if (working && activity) {
    const verb = TOOL_VERBS[activity.tool] ?? 'working';
    state = { kind: 'working', text: `${name} is ${verb}`, short: capitalise(verb) };
  } else if (toReview > 0) {
    const text = `${plural(toReview, 'fix', 'fixes')} to review`;
    state = { kind: 'review', text, short: text, count: toReview };
  } else if (waiting > 0) {
    const notes = `${plural(waiting, 'note', 'notes')} waiting`;
    const text = `${notes} for ${name === 'Your agent' ? 'your agent' : name}`;
    state = { kind: 'waiting', text, short: notes, count: waiting };
  } else if (activity) {
    state = { kind: 'idle', text: 'Up to date', short: 'Up to date' };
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
          <span className="vs-agent-pill-full">{state.text}</span>
          <span className="vs-agent-pill-short">{state.short}</span>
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
