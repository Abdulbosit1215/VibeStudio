import React, { useId, useState } from 'react';
import { CheckCircle2, ClipboardCopy, Crosshair, Film, Inbox, Send, SplitSquareHorizontal, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { ActivityLog, FixReview, reviewState } from './AgentReview';
import type {
  ActiveClipSnapshot,
  AgentActivity,
  AnnotationMark,
  FeedbackCategory,
  FeedbackPacket,
  FeedbackSeverity,
  SourceHint,
  VisualEdit,
} from '../../shared/types';

export interface ShowAgentDraft {
  workspace: 'web' | 'video';
  title: string;
  targetUrl?: string;
  viewport?: { width: number; height: number; preset: string };
  element?: {
    selector: string;
    tag: string;
    textPreview?: string;
    computedStyles?: Record<string, string>;
    sourceHint?: SourceHint;
    outerHtmlPreview?: string;
  };
  videoContext?: {
    timecodeSec: number;
    formattedTimecode: string;
    frameNumber: number;
    fps: number;
    activeClips: ActiveClipSnapshot[];
    selectedClipId?: string;
  };
  marks: AnnotationMark[];
  attachedEdits?: VisualEdit[];
  timelineDiffSummary?: string[];
  screenshotDataUrl?: string;
  /** The same capture without marks, saved as the "before" for reviewing the fix. */
  beforeDataUrl?: string;
}

interface ShowAgentModalProps {
  draft: ShowAgentDraft;
  onClose: () => void;
  onSubmit: (payload: {
    workspace: 'web' | 'video';
    category: FeedbackCategory;
    severity: FeedbackSeverity;
    title: string;
    note: string;
    targetUrl?: string;
    viewport?: ShowAgentDraft['viewport'];
    element?: ShowAgentDraft['element'];
    videoContext?: ShowAgentDraft['videoContext'];
    marks: AnnotationMark[];
    attachedEdits: VisualEdit[];
    timelineDiffSummary?: string[];
    screenshotDataUrl?: string;
    beforeDataUrl?: string;
  }) => Promise<void>;
}

const CATEGORIES: Array<{ id: FeedbackCategory; label: string }> = [
  { id: 'design', label: 'Design' },
  { id: 'layout', label: 'Layout' },
  { id: 'copy', label: 'Text' },
  { id: 'bug', label: 'Bug' },
  { id: 'video-timing', label: 'Timing or cut' },
  { id: 'audio', label: 'Audio' },
  { id: 'other', label: 'Other' },
];

const categoryLabel = (id: FeedbackCategory) => CATEGORIES.find((c) => c.id === id)?.label ?? id;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const ShowAgentModal: React.FC<ShowAgentModalProps> = ({
  draft,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState(draft.title);
  const [note, setNote] = useState('');
  const [category, setCategory] = useState<FeedbackCategory>(
    draft.workspace === 'video' ? 'video-timing' : 'design',
  );
  const [severity, setSeverity] = useState<FeedbackSeverity>('medium');
  const [submitting, setSubmitting] = useState(false);
  const ids = { title: useId(), priority: useId(), note: useId(), cat: useId() };

  const handleSend = async () => {
    setSubmitting(true);
    try {
      await onSubmit({
        workspace: draft.workspace,
        category,
        severity,
        title: title.trim() || draft.title,
        note: note.trim(),
        targetUrl: draft.targetUrl,
        viewport: draft.viewport,
        element: draft.element,
        videoContext: draft.videoContext,
        marks: draft.marks,
        attachedEdits: draft.attachedEdits || [],
        timelineDiffSummary: draft.timelineDiffSummary,
        screenshotDataUrl: draft.screenshotDataUrl,
        beforeDataUrl: draft.beforeDataUrl,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const attached: string[] = [];
  if (draft.element) attached.push(`Element ${draft.element.selector}`);
  if (draft.videoContext)
    attached.push(`Frame ${draft.videoContext.formattedTimecode}, ${plural(draft.videoContext.activeClips.length, 'layer', 'layers')}`);
  if (draft.marks.length) attached.push(plural(draft.marks.length, 'mark', 'marks'));
  if (draft.attachedEdits?.length) attached.push(plural(draft.attachedEdits.length, 'visual edit', 'visual edits'));

  return (
    <Modal
      title="Show my agent"
      icon={<Send size={15} aria-hidden />}
      onClose={onClose}
      footer={
        <>
          <span className="vs-sa-hint">Saved to your agent inbox and copied, ready to paste.</span>
          <button className="vs-btn" onClick={onClose}>
            Cancel
          </button>
          <button className="vs-btn vs-btn-agent" disabled={submitting} onClick={handleSend}>
            <Send size={13} aria-hidden /> {submitting ? 'Sending…' : 'Send to agent'}
          </button>
        </>
      }
    >
      {draft.screenshotDataUrl && (
        <figure className="vs-sa-shot">
          <img src={draft.screenshotDataUrl} alt="Capture of what you marked" />
        </figure>
      )}

      {attached.length > 0 && (
        <p className="vs-sa-attached">
          <span>Attached:</span> {attached.join(' · ')}
        </p>
      )}

      <div className="vs-field">
        <span className="vs-field-label" id={ids.cat}>What kind of change</span>
        <div className="vs-sa-cats" role="radiogroup" aria-labelledby={ids.cat}>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              role="radio"
              aria-checked={category === c.id}
              className={`vs-btn vs-btn-sm ${category === c.id ? 'active' : ''}`}
              onClick={() => setCategory(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="vs-grid-2">
        <div className="vs-field">
          <label htmlFor={ids.title}>Title</label>
          <input
            id={ids.title}
            className="vs-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Make the signup button stand out"
          />
        </div>
        <div className="vs-field">
          <label htmlFor={ids.priority}>Priority</label>
          <select
            id={ids.priority}
            className="vs-select"
            value={severity}
            onChange={(e) => setSeverity(e.target.value as FeedbackSeverity)}
          >
            <option value="high">High, fix it first</option>
            <option value="medium">Medium</option>
            <option value="low">Low, polish</option>
          </select>
        </div>
      </div>

      <div className="vs-field">
        <label htmlFor={ids.note}>What should change?</label>
        <textarea
          id={ids.note}
          rows={3}
          className="vs-textarea"
          autoFocus
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Make this button match my edit, set the text to bold, and fix the overlap I boxed."
        />
      </div>
    </Modal>
  );
};

interface AgentInboxProps {
  feedback: FeedbackPacket[];
  activityLog: AgentActivity[];
  /** The note whose before/after review is open, if any. */
  reviewingId: string | null;
  reviewBusy: boolean;
  onReviewingChange: (id: string | null) => void;
  onCaptureAfter: (packet: FeedbackPacket) => void;
  onApprove: (id: string) => Promise<void>;
  onReopen: (id: string, note: string) => Promise<void>;
  onClearActivity: () => Promise<void>;
  onCopyPrompt: (packet: FeedbackPacket) => void;
  onResolve: (id: string) => void;
  onDelete: (id: string) => void;
  onJumpToFeedback: (packet: FeedbackPacket) => void;
}

type NoteFilter = 'all' | 'open' | 'review' | 'resolved';

const FILTERS: Array<{ id: NoteFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'review', label: 'To review' },
  { id: 'resolved', label: 'Resolved' },
];

const BADGES: Record<ReturnType<typeof reviewState>, { label: string; tone: string }> = {
  open: { label: 'Open', tone: 'open' },
  reopened: { label: 'Reopened', tone: 'open' },
  'to-review': { label: 'To review', tone: 'info' },
  approved: { label: 'Approved', tone: 'resolved' },
  resolved: { label: 'Resolved', tone: 'resolved' },
};

const EMPTY_TITLES: Record<NoteFilter, string> = {
  all: 'No notes yet',
  open: 'No open notes',
  review: 'Nothing to review',
  resolved: 'Nothing resolved yet',
};

export const AgentInboxView: React.FC<AgentInboxProps> = ({
  feedback,
  activityLog,
  reviewingId,
  reviewBusy,
  onReviewingChange,
  onCaptureAfter,
  onApprove,
  onReopen,
  onClearActivity,
  onCopyPrompt,
  onResolve,
  onDelete,
  onJumpToFeedback,
}) => {
  const [tab, setTab] = useState<'notes' | 'activity'>('notes');
  const [filter, setFilter] = useState<NoteFilter>('all');
  const tabsId = useId();

  const items = feedback.filter((f) => {
    const state = reviewState(f);
    if (filter === 'open') return f.status !== 'resolved';
    if (filter === 'review') return state === 'to-review';
    if (filter === 'resolved') return f.status === 'resolved';
    return true;
  });
  const openCount = feedback.filter((f) => f.status !== 'resolved').length;
  const reviewCount = feedback.filter((f) => reviewState(f) === 'to-review').length;
  const reviewing = reviewingId ? feedback.find((f) => f.id === reviewingId) : undefined;

  const openNote = (id: string) => {
    setTab('notes');
    setFilter('all');
    // Wait for the notes list to render, then bring the note into view.
    requestAnimationFrame(() => {
      const el = document.getElementById(`vs-note-${id}`);
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el?.focus({ preventScroll: true });
    });
  };

  const tabs = [
    { id: 'notes' as const, label: 'Notes', count: openCount },
    { id: 'activity' as const, label: 'Activity', count: 0 },
  ];

  return (
    <div className="vs-workspace vs-inbox">
      <div className="vs-inbox-inner">
        <header className="vs-inbox-head">
          <div>
            <h1>Agent inbox</h1>
            <p>
              Notes you pinned for your coding agent, and what it did with them. Connected agents read notes with{' '}
              <code className="vs-mono">vibestudio_get_feedback</code>. For an agent in a browser chat, copy a note and
              paste it.
            </p>
          </div>
        </header>

        <div className="vs-inbox-toolbar">
          <div className="vs-inbox-tabs" role="tablist" aria-label="Inbox sections">
            {tabs.map((t) => (
              <button
                key={t.id}
                id={`${tabsId}-${t.id}`}
                role="tab"
                aria-selected={tab === t.id}
                aria-controls={`${tabsId}-${t.id}-panel`}
                tabIndex={tab === t.id ? 0 : -1}
                className={`vs-inbox-tab ${tab === t.id ? 'active' : ''}`}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                  const next = t.id === 'notes' ? 'activity' : 'notes';
                  setTab(next);
                  document.getElementById(`${tabsId}-${next}`)?.focus();
                }}
              >
                {t.label}
                {t.count > 0 && <span className="vs-inbox-count">{t.count}</span>}
              </button>
            ))}
          </div>
          {tab === 'notes' && (
            <div className="vs-segmented" role="group" aria-label="Show notes">
              {FILTERS.map((f) => {
                const count = f.id === 'open' ? openCount : f.id === 'review' ? reviewCount : 0;
                return (
                  <button
                    key={f.id}
                    className={`vs-seg-btn ${filter === f.id ? 'active' : ''}`}
                    aria-pressed={filter === f.id}
                    onClick={() => setFilter(f.id)}
                  >
                    {f.label}
                    {count > 0 && <span className="vs-inbox-count">{count}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div
          role="tabpanel"
          id={`${tabsId}-${tab}-panel`}
          aria-labelledby={`${tabsId}-${tab}`}
          className="vs-inbox-panel"
        >
          {tab === 'activity' ? (
            <ActivityLog log={activityLog} feedback={feedback} onOpenNote={openNote} onClear={onClearActivity} />
          ) : items.length === 0 ? (
            <div className="vs-empty">
              <div className="vs-empty-icon">
                <Inbox size={20} aria-hidden />
              </div>
              <h3>{EMPTY_TITLES[filter]}</h3>
              <p>
                {filter === 'review'
                  ? 'When your agent marks a note fixed, it waits here until you compare the before and after and approve it.'
                  : 'Pin, box or arrow anything on your site or on a video frame, then press Show my agent. The note shows up here and in your coding agent.'}
              </p>
            </div>
          ) : (
            <ul className="vs-inbox-list">
              {items.map((item) => {
                const resolved = item.status === 'resolved';
                const state = reviewState(item);
                const badge = BADGES[state];
                const meta: string[] = [item.workspace === 'web' ? 'Website' : 'Video', categoryLabel(item.category)];
                if (item.videoContext) meta.push(`${item.videoContext.formattedTimecode}, frame ${item.videoContext.frameNumber}`);
                if (item.attachedEdits.length) meta.push(plural(item.attachedEdits.length, 'visual edit', 'visual edits'));
                if (item.afterShot) meta.push('After shot saved');
                else if (item.screenshotPath) meta.push('Screenshot saved');
                const thumb = item.afterShot?.url ?? item.screenshotUrl;
                return (
                  <li
                    key={item.id}
                    id={`vs-note-${item.id}`}
                    tabIndex={-1}
                    className={`vs-inbox-item ${thumb ? 'has-shot' : ''}`}
                  >
                    {thumb && (
                      <div className="vs-inbox-shot">
                        <img src={thumb} alt="" />
                        {item.afterShot && <span className="vs-inbox-shot-tag">After</span>}
                      </div>
                    )}
                    <div className="vs-inbox-body">
                      <div className="vs-inbox-title">
                        <span className={`vs-badge ${badge.tone}`}>{badge.label}</span>
                        <h2>{item.title}</h2>
                      </div>
                      <p className="vs-inbox-meta">{meta.join(' · ')}</p>
                      {item.note && <p className="vs-inbox-note">{item.note}</p>}
                      {item.element && (
                        <code className="vs-mono vs-inbox-selector" title="Element on the page">
                          {item.element.selector}
                        </code>
                      )}
                      {item.resolution && resolved && (
                        <p className="vs-inbox-resolution">
                          <CheckCircle2 size={13} aria-hidden />
                          <span>
                            <strong>Resolved{item.resolution.resolvedBy ? ` by ${item.resolution.resolvedBy}` : ''}.</strong>{' '}
                            {item.resolution.summary}
                          </span>
                        </p>
                      )}
                      <div className="vs-inbox-actions">
                        {resolved ? (
                          <button className="vs-btn vs-btn-primary vs-btn-sm" onClick={() => onReviewingChange(item.id)}>
                            <SplitSquareHorizontal size={12} aria-hidden /> {state === 'to-review' ? 'Review fix' : 'Before and after'}
                          </button>
                        ) : (
                          <button className="vs-btn vs-btn-primary vs-btn-sm" onClick={() => onCopyPrompt(item)}>
                            <ClipboardCopy size={12} aria-hidden /> Copy for agent
                          </button>
                        )}
                        <button className="vs-btn vs-btn-sm" onClick={() => onJumpToFeedback(item)}>
                          {item.workspace === 'web' ? <Crosshair size={12} aria-hidden /> : <Film size={12} aria-hidden />}{' '}
                          Show where
                        </button>
                        {resolved ? (
                          <button className="vs-btn vs-btn-sm" onClick={() => onCopyPrompt(item)}>
                            <ClipboardCopy size={12} aria-hidden /> Copy for agent
                          </button>
                        ) : (
                          <button className="vs-btn vs-btn-sm" onClick={() => onResolve(item.id)}>
                            <CheckCircle2 size={12} aria-hidden /> Mark resolved
                          </button>
                        )}
                        <button
                          className="vs-btn vs-btn-icon vs-inbox-delete"
                          aria-label={`Delete note: ${item.title}`}
                          title="Delete note"
                          onClick={() => onDelete(item.id)}
                        >
                          <Trash2 size={13} aria-hidden />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {reviewing && (
        <FixReview
          packet={reviewing}
          busy={reviewBusy}
          onClose={() => onReviewingChange(null)}
          onCaptureAfter={() => onCaptureAfter(reviewing)}
          onApprove={() => onApprove(reviewing.id)}
          onReopen={(note) => onReopen(reviewing.id, note)}
          onShowWhere={() => {
            onReviewingChange(null);
            onJumpToFeedback(reviewing);
          }}
        />
      )}
    </div>
  );
};
