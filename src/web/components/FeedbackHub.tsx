import React, { useId, useState } from 'react';
import { CheckCircle2, ClipboardCopy, Crosshair, Film, Inbox, Send, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import type {
  ActiveClipSnapshot,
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
  onCopyPrompt: (packet: FeedbackPacket) => void;
  onResolve: (id: string) => void;
  onDelete: (id: string) => void;
  onJumpToFeedback: (packet: FeedbackPacket) => void;
}

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'resolved', label: 'Resolved' },
] as const;

export const AgentInboxView: React.FC<AgentInboxProps> = ({
  feedback,
  onCopyPrompt,
  onResolve,
  onDelete,
  onJumpToFeedback,
}) => {
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('all');

  const items = feedback.filter((f) => {
    if (filter === 'open') return f.status !== 'resolved';
    if (filter === 'resolved') return f.status === 'resolved';
    return true;
  });
  const openCount = feedback.filter((f) => f.status !== 'resolved').length;

  return (
    <div className="vs-workspace vs-inbox">
      <div className="vs-inbox-inner">
        <header className="vs-inbox-head">
          <div>
            <h1>Agent inbox</h1>
            <p>
              Notes you pinned for your coding agent. Connected agents read them with{' '}
              <code className="vs-mono">vibestudio_get_feedback</code>. For an agent in a browser chat, copy a note and
              paste it.
            </p>
          </div>
          <div className="vs-segmented" role="group" aria-label="Show notes">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                className={`vs-seg-btn ${filter === f.id ? 'active' : ''}`}
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
                {f.id === 'open' && openCount > 0 && <span className="vs-inbox-count">{openCount}</span>}
              </button>
            ))}
          </div>
        </header>

        {items.length === 0 ? (
          <div className="vs-empty">
            <div className="vs-empty-icon">
              <Inbox size={20} aria-hidden />
            </div>
            <h3>
              {filter === 'resolved' ? 'Nothing resolved yet' : filter === 'open' ? 'No open notes' : 'No notes yet'}
            </h3>
            <p>
              Pin, box or arrow anything on your site or on a video frame, then press <b>Show my agent</b>. The note
              shows up here and in your coding agent.
            </p>
          </div>
        ) : (
          <ul className="vs-inbox-list">
            {items.map((item) => {
              const resolved = item.status === 'resolved';
              const meta: string[] = [item.workspace === 'web' ? 'Website' : 'Video', categoryLabel(item.category)];
              if (item.videoContext) meta.push(`${item.videoContext.formattedTimecode}, frame ${item.videoContext.frameNumber}`);
              if (item.attachedEdits.length) meta.push(plural(item.attachedEdits.length, 'visual edit', 'visual edits'));
              if (item.screenshotPath) meta.push('Screenshot saved');
              return (
                <li key={item.id} className={`vs-inbox-item ${item.screenshotUrl ? 'has-shot' : ''}`}>
                  {item.screenshotUrl && (
                    <div className="vs-inbox-shot">
                      <img src={item.screenshotUrl} alt="" />
                    </div>
                  )}
                  <div className="vs-inbox-body">
                    <div className="vs-inbox-title">
                      <span className={`vs-badge ${resolved ? 'resolved' : 'open'}`}>{resolved ? 'Resolved' : 'Open'}</span>
                      <h2>{item.title}</h2>
                    </div>
                    <p className="vs-inbox-meta">{meta.join(' · ')}</p>
                    {item.note && <p className="vs-inbox-note">{item.note}</p>}
                    {item.element && (
                      <code className="vs-mono vs-inbox-selector" title="Element on the page">
                        {item.element.selector}
                      </code>
                    )}
                    {item.resolution && (
                      <p className="vs-inbox-resolution">
                        <CheckCircle2 size={13} aria-hidden />
                        <span>
                          <strong>Resolved{item.resolution.resolvedBy ? ` by ${item.resolution.resolvedBy}` : ''}.</strong>{' '}
                          {item.resolution.summary}
                        </span>
                      </p>
                    )}
                    <div className="vs-inbox-actions">
                      <button className="vs-btn vs-btn-primary vs-btn-sm" onClick={() => onCopyPrompt(item)}>
                        <ClipboardCopy size={12} aria-hidden /> Copy for agent
                      </button>
                      <button className="vs-btn vs-btn-sm" onClick={() => onJumpToFeedback(item)}>
                        {item.workspace === 'web' ? <Crosshair size={12} aria-hidden /> : <Film size={12} aria-hidden />}{' '}
                        Show where
                      </button>
                      {!resolved && (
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
  );
};
