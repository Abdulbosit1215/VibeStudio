import React, { useEffect, useId, useMemo, useState } from 'react';
import { Camera, Check, CheckCircle2, Columns2, History, RotateCcw, SplitSquareHorizontal, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { AgentOrb, moodForTool } from './AgentOrb';
import { agentName, describeTool } from '../lib/agent-activity';
import type { AgentActivity, FeedbackPacket } from '../../shared/types';

/* ------------------------------------------------------------------ */
/* Before / after review                                               */
/* ------------------------------------------------------------------ */

type CompareView = 'slider' | 'split';
const VIEW_KEY = 'vibestudio:review-view';

function readView(): CompareView {
  try {
    return localStorage.getItem(VIEW_KEY) === 'split' ? 'split' : 'slider';
  } catch {
    return 'slider';
  }
}

/** The fairest "before" a note has: the clean page if saved, else the marked capture. */
export function beforeImage(packet: FeedbackPacket): { url: string; marked: boolean } | null {
  if (packet.beforeShotUrl) return { url: packet.beforeShotUrl, marked: false };
  if (packet.screenshotUrl) return { url: packet.screenshotUrl, marked: true };
  return null;
}

/** Where a note stands in review, for its badge and the "To review" filter. */
export function reviewState(packet: FeedbackPacket): 'open' | 'reopened' | 'to-review' | 'approved' | 'resolved' {
  if (packet.status !== 'resolved') return packet.review?.verdict === 'reopened' ? 'reopened' : 'open';
  if (packet.review?.verdict === 'approved') return 'approved';
  // You marked it resolved yourself: there is no agent fix waiting for your review.
  return packet.resolution?.resolvedBy === 'user' ? 'resolved' : 'to-review';
}

const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

interface FixReviewProps {
  packet: FeedbackPacket;
  /** True while an after shot is being taken or a verdict is being saved. */
  busy: boolean;
  onClose: () => void;
  onCaptureAfter: () => void;
  onApprove: () => void;
  onReopen: (note: string) => void;
  onShowWhere: () => void;
}

/**
 * Compare the page before and after the agent's fix, then approve it or send it back.
 * A slider overlays the two shots; "Side by side" puts them next to each other.
 */
export const FixReview: React.FC<FixReviewProps> = ({
  packet,
  busy,
  onClose,
  onCaptureAfter,
  onApprove,
  onReopen,
  onShowWhere,
}) => {
  const [view, setView] = useState<CompareView>(readView);
  const [split, setSplit] = useState(50);
  const [reopening, setReopening] = useState(false);
  const [reason, setReason] = useState('');
  const reasonId = useId();

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {}
  }, [view]);

  const before = beforeImage(packet);
  const after = packet.afterShot;
  const isWeb = packet.workspace === 'web';
  const resolution = packet.resolution;
  const sizeMismatch =
    after && packet.viewport && (after.viewport.width !== packet.viewport.width || after.viewport.height !== packet.viewport.height);

  const footer = reopening ? (
    <>
      <button className="vs-btn" onClick={() => setReopening(false)} disabled={busy}>
        Cancel
      </button>
      <button
        className="vs-btn vs-btn-primary"
        onClick={() => onReopen(reason.trim())}
        disabled={busy || !reason.trim()}
      >
        <RotateCcw size={13} aria-hidden /> Send back to agent
      </button>
    </>
  ) : (
    <>
      {isWeb && after && (
        <button className="vs-btn vs-review-retake" onClick={onCaptureAfter} disabled={busy}>
          <Camera size={13} aria-hidden /> Retake after shot
        </button>
      )}
      <button className="vs-btn" onClick={() => setReopening(true)} disabled={busy}>
        <RotateCcw size={13} aria-hidden /> Reopen
      </button>
      <button className="vs-btn vs-btn-primary" onClick={onApprove} disabled={busy || packet.review?.verdict === 'approved'}>
        <Check size={13} aria-hidden /> {packet.review?.verdict === 'approved' ? 'Approved' : 'Approve fix'}
      </button>
    </>
  );

  return (
    <Modal
      title={`Review: ${packet.title}`}
      icon={<SplitSquareHorizontal size={15} aria-hidden />}
      onClose={onClose}
      width={980}
      className="vs-review"
      footer={footer}
    >
      <div className="vs-review-summary">
        {resolution ? (
          <p>
            <strong>
              {resolution.resolvedBy === 'user' ? 'You marked it resolved:' : `${resolution.resolvedBy || 'Your agent'} says:`}
            </strong>{' '}
            {resolution.summary}
          </p>
        ) : (
          <p>This note is still open. The before shot is below; take an after shot once your agent has made the change.</p>
        )}
        {resolution?.filesChanged && resolution.filesChanged.length > 0 && (
          <ul className="vs-review-files" aria-label="Files changed">
            {resolution.filesChanged.map((f) => (
              <li key={f}>
                <code className="vs-mono">{f}</code>
              </li>
            ))}
          </ul>
        )}
        {packet.review && (
          <p className={`vs-review-verdict is-${packet.review.verdict}`}>
            {packet.review.verdict === 'approved' ? <CheckCircle2 size={13} aria-hidden /> : <RotateCcw size={13} aria-hidden />}
            <span>
              {packet.review.verdict === 'approved' ? 'You approved this fix' : 'You sent this back'} on {formatWhen(packet.review.at)}
              {packet.review.note ? `: ${packet.review.note}` : '.'}
            </span>
          </p>
        )}
      </div>

      {before && after ? (
        <>
          <div className="vs-review-bar">
            <div className="vs-segmented" role="group" aria-label="Compare view">
              <button className={`vs-seg-btn ${view === 'slider' ? 'active' : ''}`} aria-pressed={view === 'slider'} onClick={() => setView('slider')}>
                <SplitSquareHorizontal size={12} aria-hidden /> Slider
              </button>
              <button className={`vs-seg-btn ${view === 'split' ? 'active' : ''}`} aria-pressed={view === 'split'} onClick={() => setView('split')}>
                <Columns2 size={12} aria-hidden /> Side by side
              </button>
            </div>
            <p className="vs-review-meta">
              After shot {formatWhen(after.capturedAt)} · {after.viewport.preset}, {after.viewport.width}×{after.viewport.height}
            </p>
          </div>

          {view === 'slider' ? (
            <div className="vs-compare" style={{ '--split': `${split}%` } as React.CSSProperties}>
              <img className="vs-compare-before" src={before.url} alt={`Before: ${packet.title}`} draggable={false} />
              <img className="vs-compare-after" src={after.url} alt={`After: ${packet.title}`} draggable={false} />
              <span className="vs-compare-label is-before" aria-hidden="true">Before</span>
              <span className="vs-compare-label is-after" aria-hidden="true">After</span>
              <input
                className="vs-compare-range"
                type="range"
                min={0}
                max={100}
                step={1}
                value={split}
                onChange={(e) => setSplit(Number(e.target.value))}
                aria-label="Drag to compare before and after"
                aria-valuetext={`${split}% before, ${100 - split}% after`}
              />
              <span className="vs-compare-handle" aria-hidden="true" />
            </div>
          ) : (
            <div className="vs-compare-split">
              <figure>
                <img src={before.url} alt={`Before: ${packet.title}`} />
                <figcaption>Before{before.marked ? ', with your marks' : ''}</figcaption>
              </figure>
              <figure>
                <img src={after.url} alt={`After: ${packet.title}`} />
                <figcaption>After</figcaption>
              </figure>
            </div>
          )}
          {(before.marked || sizeMismatch) && (
            <p className="vs-review-hint">
              {before.marked && 'This note was made before clean shots were saved, so "before" includes your marks. '}
              {sizeMismatch &&
                `The note was made at ${packet.viewport!.width}×${packet.viewport!.height}; retake the after shot at that size for an exact match.`}
            </p>
          )}
        </>
      ) : (
        <div className="vs-compare-split">
          <figure>
            {before ? <img src={before.url} alt={`Before: ${packet.title}`} /> : <div className="vs-review-empty">No before shot was saved with this note.</div>}
            <figcaption>Before</figcaption>
          </figure>
          <figure>
            <div className="vs-review-empty">
              {isWeb ? (
                <>
                  <p>No after shot yet. VibeStudio reloads your page at the same size and captures it.</p>
                  <button className="vs-btn vs-btn-primary vs-btn-sm" onClick={onCaptureAfter} disabled={busy}>
                    <Camera size={12} aria-hidden /> Take after shot
                  </button>
                </>
              ) : (
                <>
                  <p>Video notes have no after shot. Check the frame in the Video studio.</p>
                  <button className="vs-btn vs-btn-sm" onClick={onShowWhere}>
                    Show where
                  </button>
                </>
              )}
            </div>
            <figcaption>After</figcaption>
          </figure>
        </div>
      )}

      {reopening && (
        <div className="vs-field">
          <label htmlFor={reasonId}>What is still wrong?</label>
          <textarea
            id={reasonId}
            className="vs-textarea"
            rows={3}
            autoFocus
            maxLength={2000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="The button is still too close to the heading on phones."
          />
          <p className="vs-review-hint">Your note is added to the brief and the item goes back to Open, so your agent picks it up again.</p>
        </div>
      )}
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Activity log                                                        */
/* ------------------------------------------------------------------ */

const LIVE_WINDOW_MS = 30_000;

function dayLabel(d: Date, now: Date): string {
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(now) - start(d)) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

interface ActivityLogProps {
  log: AgentActivity[];
  feedback: FeedbackPacket[];
  onOpenNote: (id: string) => void;
  onClear: () => Promise<void>;
}

/** Every VibeStudio tool call the agent made in this project, newest first, grouped by day. */
export const ActivityLog: React.FC<ActivityLogProps> = ({ log, feedback, onOpenNote, onClear }) => {
  const [confirming, setConfirming] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Keep "live" and relative times honest while the view is open.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => setNow(Date.now()), [log]);

  const groups = useMemo(() => {
    const today = new Date(now);
    const out: Array<{ label: string; items: AgentActivity[] }> = [];
    for (const entry of log) {
      const label = dayLabel(new Date(entry.at), today);
      const last = out[out.length - 1];
      if (last?.label === label) last.items.push(entry);
      else out.push({ label, items: [entry] });
    }
    return out;
  }, [log, now]);

  const noteIds = useMemo(() => new Set(feedback.map((f) => f.id)), [feedback]);

  if (log.length === 0) {
    return (
      <div className="vs-empty">
        <div className="vs-empty-icon">
          <History size={20} aria-hidden />
        </div>
        <h3>No agent activity yet</h3>
        <p>
          When your coding agent uses a VibeStudio tool, such as reading your notes or marking a fix done, it shows up here with
          the time and what it was about.
        </p>
      </div>
    );
  }

  return (
    <section className="vs-activity" aria-label="Agent activity">
      <div className="vs-activity-head">
        <p>
          {log.length === 1 ? '1 entry' : `${log.length} entries`}, newest first. Saved in{' '}
          <code className="vs-mono">.vibestudio/agent-log.json</code>.
        </p>
        {confirming ? (
          <div className="vs-activity-confirm" role="group" aria-label="Clear the activity log?">
            <span>Clear the whole log?</span>
            <button className="vs-btn vs-btn-sm" onClick={() => setConfirming(false)}>
              Keep
            </button>
            <button
              className="vs-btn vs-btn-sm vs-btn-danger"
              onClick={async () => {
                await onClear();
                setConfirming(false);
              }}
            >
              Clear log
            </button>
          </div>
        ) : (
          <button className="vs-btn vs-btn-sm" onClick={() => setConfirming(true)}>
            <Trash2 size={12} aria-hidden /> Clear log
          </button>
        )}
      </div>

      {groups.map((group) => (
        <div key={group.label} className="vs-activity-day">
          <h2>{group.label}</h2>
          <ol className="vs-activity-list">
            {group.items.map((entry) => {
              const live = now - Date.parse(entry.at) < LIVE_WINDOW_MS;
              const mood = moodForTool(entry.tool);
              const hasNote = entry.feedbackId && noteIds.has(entry.feedbackId);
              return (
                <li key={entry.id} className={`vs-activity-row is-${mood}`}>
                  <time dateTime={entry.at} title={new Date(entry.at).toLocaleString()}>
                    {new Date(entry.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                  </time>
                  <span className="vs-activity-mark" aria-hidden="true">
                    {live ? <AgentOrb mood={mood} size={12} /> : <span className="vs-activity-dot" />}
                  </span>
                  <p className="vs-activity-text">
                    <strong>{agentName(entry.client)}</strong> {describeTool(entry.tool)}
                    {entry.target && <span className="vs-activity-target">{entry.target}</span>}
                    {entry.count > 1 && (
                      <span className="vs-activity-count" title={`${entry.count} calls in a row`}>
                        ×{entry.count}
                      </span>
                    )}
                  </p>
                  {hasNote && (
                    <button className="vs-btn vs-btn-sm vs-activity-open" onClick={() => onOpenNote(entry.feedbackId!)}>
                      Open note
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </section>
  );
};
