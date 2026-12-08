import React, { useState } from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  Crosshair,
  Film,
  Inbox,
  Send,
  Trash2,
  X,
  Inbox as InboxIcon,
} from 'lucide-react';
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
  { id: 'design', label: 'Design / Style' },
  { id: 'layout', label: 'Wrong Layout' },
  { id: 'copy', label: 'Text / Font' },
  { id: 'bug', label: 'Broken / Bug' },
  { id: 'video-timing', label: 'Video Timing / Cut' },
  { id: 'audio', label: 'Audio / Sound' },
  { id: 'other', label: 'Other' },
];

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

  return (
    <div className="vs-modal-backdrop" onClick={onClose}>
      <div className="vs-modal" onClick={(e) => e.stopPropagation()}>
        <div className="vs-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Send size={15} color="#ef4444" />
            <strong>One-Click Show My Agent</strong>
            <span className="vs-badge">
              {draft.workspace === 'web' ? 'Web Studio' : 'Video Studio'}
            </span>
          </div>
          <button className="vs-btn vs-btn-icon" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="vs-modal-body">
          {draft.screenshotDataUrl && (
            <div
              style={{
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 8,
                overflow: 'hidden',
                maxHeight: 220,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img
                src={draft.screenshotDataUrl}
                alt="Annotated Capture"
                style={{ maxWidth: '100%', maxHeight: 220, objectFit: 'contain' }}
              />
            </div>
          )}

          {/* Auto-attached exact context summary */}
          <div
            style={{
              background: 'var(--bg-control)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 7,
              padding: '8px 10px',
              fontSize: 11.5,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            {draft.element && (
              <span className="vs-badge vs-mono" style={{ color: 'var(--accent-text)' }}>
                Element: {draft.element.selector}
              </span>
            )}
            {draft.videoContext && (
              <span className="vs-badge vs-mono" style={{ color: '#fde68a' }}>
                Frame: {draft.videoContext.formattedTimecode} (#{draft.videoContext.frameNumber}) ·{' '}
                {draft.videoContext.activeClips.length} active layers
              </span>
            )}
            {draft.marks.length > 0 && (
              <span className="vs-badge open">{draft.marks.length} red canvas mark(s)</span>
            )}
            {draft.attachedEdits && draft.attachedEdits.length > 0 && (
              <span className="vs-badge resolved">
                {draft.attachedEdits.length} live visual diff(s) attached
              </span>
            )}
          </div>

          <div className="vs-field">
            <label>Category</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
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
              <label>Short Title</label>
              <input
                className="vs-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Change CTA button color & font"
              />
            </div>
            <div className="vs-field">
              <label>Priority</label>
              <select
                className="vs-select"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as FeedbackSeverity)}
              >
                <option value="high">High — Fix right away</option>
                <option value="medium">Medium — Standard change</option>
                <option value="low">Low — Nice polish</option>
              </select>
            </div>
          </div>

          <div className="vs-field">
            <label>Tell your coding agent what you didn&apos;t like &amp; what to change</label>
            <textarea
              rows={3}
              className="vs-textarea"
              autoFocus
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Example: I don't like this dark button color — make it match my tested diff, bump font weight to 700, and fix the overlap I boxed in red."
            />
          </div>
        </div>

        <div className="vs-modal-footer">
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)', marginRight: 'auto' }}>
            Saves to live MCP queue (Antigravity / Claude Code / Codex / OpenCode) + copies prompt to clipboard.
          </span>
          <button className="vs-btn" onClick={onClose}>
            Cancel
          </button>
          <button className="vs-btn vs-btn-agent" disabled={submitting} onClick={handleSend}>
            <Send size={13} /> {submitting ? 'Sending...' : 'Send to Agent & Copy Prompt'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface AgentInboxProps {
  feedback: FeedbackPacket[];
  onCopyPrompt: (packet: FeedbackPacket) => void;
  onResolve: (id: string) => void;
  onDelete: (id: string) => void;
  onJumpToFeedback: (packet: FeedbackPacket) => void;
}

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

  return (
    <div className="vs-workspace" style={{ flexDirection: 'column', padding: 18, overflowY: 'auto' }}>
      <div
        style={{
          maxWidth: 1080,
          width: '100%',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ fontSize: 17, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Inbox size={18} color="currentColor" /> Agent Feedback Queue (MCP + Clipboard)
            </h2>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
              Every item here is live-accessible to Antigravity, Claude Code, Codex, OpenCode, and Cursor via{' '}
              <code className="vs-mono" style={{ color: 'var(--accent-text)' }}>
                vibestudio_get_feedback
              </code>
              , or copy any prompt in 1 click for web Claude.
            </p>
          </div>
          <div className="vs-segmented">
            {(['all', 'open', 'resolved'] as const).map((k) => (
              <button
                key={k}
                className={`vs-seg-btn ${filter === k ? 'active' : ''}`}
                style={{ textTransform: 'capitalize' }}
                onClick={() => setFilter(k)}
              >
                {k}
              </button>
            ))}
          </div>
        </div>

        {items.length === 0 ? (
          <div className="vs-empty">
            <div className="vs-empty-icon">
              <InboxIcon size={20} />
            </div>
            <h3>{filter === 'resolved' ? 'Nothing resolved yet' : 'Your agent inbox is empty'}</h3>
            <p>
              Pin, box, or arrow anything on your site or on a video frame, then press <b>Show My Agent</b>. Each note lands
              here and in your coding agent through MCP.
            </p>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 10,
                padding: 14,
                display: 'grid',
                gridTemplateColumns: item.screenshotUrl ? '230px 1fr' : '1fr',
                gap: 14,
              }}
            >
              {item.screenshotUrl && (
                <div
                  style={{
                    background: 'var(--bg-canvas)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 7,
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    maxHeight: 165,
                  }}
                >
                  <img
                    src={item.screenshotUrl}
                    alt={item.title}
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    <span className={`vs-badge ${item.status === 'resolved' ? 'resolved' : 'open'}`}>
                      {item.status.toUpperCase()}
                    </span>
                    <span className="vs-badge">{item.workspace === 'web' ? 'Web' : 'Video'}</span>
                    <span className="vs-badge">{item.category}</span>
                    <strong style={{ fontSize: 13.5 }}>{item.title}</strong>
                  </div>
                  <span className="vs-mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                    {item.id}
                  </span>
                </div>

                {item.note && (
                  <p style={{ fontSize: 12.5, color: 'var(--text-primary)', lineHeight: 1.5 }}>
                    {item.note}
                  </p>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {item.element && (
                    <span className="vs-badge vs-mono" style={{ color: 'var(--accent-text)' }}>
                      {item.element.selector}
                    </span>
                  )}
                  {item.videoContext && (
                    <span className="vs-badge vs-mono" style={{ color: '#fde68a' }}>
                      {item.videoContext.formattedTimecode} (Frame #{item.videoContext.frameNumber})
                    </span>
                  )}
                  {item.attachedEdits.length > 0 && (
                    <span className="vs-badge">{item.attachedEdits.length} visual diff(s)</span>
                  )}
                  {item.screenshotPath && (
                    <span className="vs-badge vs-mono" title={item.screenshotPath}>
                      PNG capture saved
                    </span>
                  )}
                </div>

                {item.resolution && (
                  <div
                    style={{
                      background: 'rgba(16, 185, 129, 0.1)',
                      border: '1px solid rgba(16, 185, 129, 0.35)',
                      borderRadius: 6,
                      padding: '6px 9px',
                      fontSize: 12,
                      color: 'var(--accent-success-text)',
                    }}
                  >
                    <strong>Resolved{item.resolution.resolvedBy ? ` by ${item.resolution.resolvedBy}` : ''}:</strong>{' '}
                    {item.resolution.summary}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 4 }}>
                  <button
                    className="vs-btn vs-btn-primary vs-btn-sm"
                    onClick={() => onCopyPrompt(item)}
                  >
                    <ClipboardCopy size={12} /> Copy Agent Prompt
                  </button>
                  <button
                    className="vs-btn vs-btn-sm"
                    onClick={() => onJumpToFeedback(item)}
                  >
                    {item.workspace === 'web' ? <Crosshair size={12} /> : <Film size={12} />} Jump to Location
                  </button>
                  {item.status !== 'resolved' && (
                    <button
                      className="vs-btn vs-btn-emerald vs-btn-sm"
                      onClick={() => onResolve(item.id)}
                    >
                      <CheckCircle2 size={12} /> Mark Resolved
                    </button>
                  )}
                  <button
                    className="vs-btn vs-btn-icon"
                    style={{ marginLeft: 'auto' }}
                    title="Delete feedback item"
                    onClick={() => onDelete(item.id)}
                  >
                    <Trash2 size={12} color="#f87171" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
