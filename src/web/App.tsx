import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Film,
  FolderOpen,
  Globe,
  Inbox,
  Monitor,
  Moon,
  Sun,
  Layout,
  Plug,
  Sparkles,
  Store,
} from 'lucide-react';
import type {
  AgentActivity,
  FeedbackPacket,
  MediaAsset,
  ProjectInfo,
  StudioWsEvent,
  TimelineProject,
  VisualEdit,
} from '../shared/types';
import {
  createFeedbackApi,
  deleteFeedbackApi,
  fetchFeedback,
  fetchProject,
  fetchTimeline,
  fetchVisualEdits,
  resolveFeedbackApi,
  uploadAfterShotApi,
  reviewFeedbackApi,
  fetchAgentActivity,
  clearAgentActivityApi,
  saveTimelineApi,
  saveVisualEditsApi,
  switchProject,
  syncTimelineApi,
  syncVisualEditsApi,
} from './lib/api';
import { AgentConnectModal } from './components/AgentConnectModal';
import { AgentStatusPill } from './components/AgentStatusPill';
import { AiAssistantPanel } from './components/AiAssistantPanel';
import {
  AgentInboxView,
  ShowAgentModal,
  type ShowAgentDraft,
} from './components/FeedbackHub';
import { ProjectBrowserModal } from './components/ProjectBrowserModal';
import { WebStudio, type LiveMarketPreview } from './components/WebStudio';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BrandMark } from './components/BrandMark';
import { isTypingTarget, useUndoHistory } from './lib/history';
import { useTheme } from './lib/theme';

// Heavy workspaces load on first visit so the editor opens fast.
const MarketplaceView = lazy(() =>
  import('./components/MarketplaceView').then((m) => ({ default: m.MarketplaceView })),
);
const VideoStudio = lazy(() => import('./components/VideoStudio').then((m) => ({ default: m.VideoStudio })));

type WorkspaceMode = 'web' | 'video' | 'market' | 'inbox';

export const App: React.FC = () => {
  const theme = useTheme();
  const [project, setProject] = useState<ProjectInfo | null>(null);
  const [mode, setMode] = useState<WorkspaceMode>(() => {
    const q = new URLSearchParams(window.location.search).get('tab');
    if (q === 'web' || q === 'video' || q === 'market' || q === 'inbox') return q;
    return 'web';
  });
  const [showProjectBrowser, setShowProjectBrowser] = useState(false);

  const [edits, setEdits] = useState<VisualEdit[]>([]);
  const [timeline, setTimeline] = useState<TimelineProject | null>(null);
  const [timelineDiffs, setTimelineDiffs] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<FeedbackPacket[]>([]);

  const [liveMarketPreview, setLiveMarketPreview] = useState<LiveMarketPreview | null>(null);
  const [pendingEffectStyles, setPendingEffectStyles] = useState<{
    name: string;
    styles: Record<string, string>;
  } | null>(null);
  const [selectedElementSummary, setSelectedElementSummary] = useState<string | undefined>(undefined);

  // Built-in Free AI Assistant & Image studio drawer state
  const [aiOpen, setAiOpen] = useState(() => new URLSearchParams(window.location.search).get('ai') === '1');
  const [aiTab, setAiTab] = useState<'chat' | 'image'>(() =>
    new URLSearchParams(window.location.search).get('aiTab') === 'image' ? 'image' : 'chat',
  );
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | undefined>(undefined);

  const [showAgentDraft, setShowAgentDraft] = useState<ShowAgentDraft | null>(null);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [highlightSelector, setHighlightSelector] = useState<string | null>(null);
  const [seekTargetSec, setSeekTargetSec] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [agentActivity, setAgentActivity] = useState<AgentActivity | null>(null);
  const [activityLog, setActivityLog] = useState<AgentActivity[]>([]);
  /** Before/after review: which note is open, and a pending request for an after shot. */
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [afterCaptureRequest, setAfterCaptureRequest] = useState<{
    id: string;
    viewport?: { width: number; height: number; preset: string };
  } | null>(null);
  const feedbackRef = useRef<FeedbackPacket[]>([]);

  const editsHistory = useUndoHistory<VisualEdit[]>();
  const timelineHistory = useUndoHistory<TimelineProject>();
  /** Tells WebStudio to re-sync the live page after an undo/redo replaced the edit list. */
  const [editsRestore, setEditsRestore] = useState<{ seq: number; prev: VisualEdit[]; next: VisualEdit[] } | null>(null);

  const toastTimer = useRef<number | null>(null);
  const timelineSaveTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  const loadAll = useCallback(async () => {
    const [projRes, editsList, tl, fbList] = await Promise.all([
      fetchProject(),
      fetchVisualEdits(),
      fetchTimeline(),
      fetchFeedback('all'),
    ]);
    setProject(projRes.project);
    setEdits(editsList);
    setTimeline(tl);
    setFeedback(fbList);
    if (
      (projRes.project.type === 'hyperframes' || projRes.project.type === 'media') &&
      !projRes.project.devUrl
    ) {
      setMode('video');
    }
  }, []);

  useEffect(() => {
    loadAll().catch((err) => showToast(`Could not load project: ${String(err)}`));
  }, [loadAll, showToast]);

  feedbackRef.current = feedback;

  // The agent's activity for this project: the pill's latest call and the Inbox log.
  // Fetched again when the project changes, since each project keeps its own log.
  const projectRoot = project?.rootDir;
  useEffect(() => {
    let cancelled = false;
    fetchAgentActivity()
      .then((data) => {
        if (cancelled) return;
        setAgentActivity(data.activity ?? null);
        setActivityLog(data.log ?? []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [projectRoot]);

  const handleCaptureAfter = useCallback(
    (pkt: FeedbackPacket) => {
      if (pkt.workspace !== 'web') return;
      setReviewingId(null);
      setReviewBusy(true);
      setAfterCaptureRequest({ id: pkt.id, viewport: pkt.viewport });
      setMode('web');
      showToast('Reloading your page to take the after shot…');
    },
    [showToast],
  );

  // Leaving the Editor before the after shot is taken cancels it, so the review never stays
  // busy and the shot does not fire later when the Editor opens again.
  useEffect(() => {
    if (!afterCaptureRequest || mode === 'web') return;
    const id = afterCaptureRequest.id;
    setAfterCaptureRequest(null);
    setReviewBusy(false);
    showToast('After shot cancelled.');
    setReviewingId((current) => current ?? (mode === 'inbox' ? id : null));
  }, [afterCaptureRequest, mode, showToast]);

  const handleAfterCaptured = useCallback(
    async (
      id: string,
      shot: { dataUrl: string; viewport: { width: number; height: number; preset: string } } | null,
    ) => {
      setAfterCaptureRequest(null);
      try {
        if (!shot) throw new Error('The page did not load in time, or it blocks screenshots.');
        const updated = await uploadAfterShotApi(id, shot.dataUrl, shot.viewport);
        setFeedback((prev) => prev.map((f) => (f.id === id ? updated : f)));
      } catch (err) {
        showToast(`Couldn't take the after shot. ${err instanceof Error ? err.message : ''}`.trim());
      } finally {
        setReviewBusy(false);
        setMode('inbox');
        setReviewingId(id);
      }
    },
    [showToast],
  );

  const handleReview = useCallback(
    async (id: string, verdict: 'approved' | 'reopened', note?: string) => {
      setReviewBusy(true);
      try {
        const updated = await reviewFeedbackApi(id, verdict, note);
        setFeedback((prev) => prev.map((f) => (f.id === id ? updated : f)));
        setReviewingId(null);
        showToast(verdict === 'approved' ? 'Fix approved.' : 'Sent back to your agent. The note is open again.');
      } catch (err) {
        showToast(`Couldn't save your review. ${err instanceof Error ? err.message : ''}`.trim());
      } finally {
        setReviewBusy(false);
      }
    },
    [showToast],
  );

  // Ctrl+K opens the Project Browser modal; Ctrl+J toggles Built-in Free AI Studio
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowProjectBrowser((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setAiOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Real-time WebSocket sync
  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${window.location.host}/ws`);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as StudioWsEvent;
        if (msg.type === 'feedback:created') {
          const pkt = msg.payload as FeedbackPacket;
          setFeedback((prev) => [pkt, ...prev.filter((f) => f.id !== pkt.id)]);
        } else if (msg.type === 'feedback:updated') {
          const pkt = msg.payload as FeedbackPacket;
          const before = feedbackRef.current.find((f) => f.id === pkt.id);
          setFeedback((prev) => prev.map((f) => (f.id === pkt.id ? pkt : f)));
          // Only the change to resolved is news; after shots and reviews also update resolved notes.
          if (pkt.status === 'resolved' && before && before.status !== 'resolved' && pkt.resolution?.resolvedBy !== 'user') {
            showToast(`Agent finished: ${pkt.title}`);
          }
        } else if (msg.type === 'feedback:deleted') {
          const { id } = msg.payload as { id: string };
          setFeedback((prev) => prev.filter((f) => f.id !== id));
        } else if (msg.type === 'edits:updated') {
          setEdits(msg.payload as VisualEdit[]);
        } else if (msg.type === 'timeline:updated') {
          setTimeline(msg.payload as TimelineProject);
        } else if (msg.type === 'studio:highlight') {
          const { selector, message } = msg.payload as { selector: string; message?: string };
          setMode('web');
          setHighlightSelector(selector);
          if (message) showToast(message);
        } else if (msg.type === 'studio:seek') {
          const { timecodeSec, message } = msg.payload as { timecodeSec: number; message?: string };
          setMode('video');
          setSeekTargetSec(timecodeSec);
          if (message) showToast(message);
        } else if (msg.type === 'agent:activity') {
          const entry = msg.payload as AgentActivity;
          setAgentActivity(entry);
          // A repeated call updates its entry in place; anything else is a new line on top.
          setActivityLog((prev) => [entry, ...prev.filter((e) => e.id !== entry.id)].slice(0, 100));
        } else if (msg.type === 'agent:log-cleared') {
          setAgentActivity(null);
          setActivityLog([]);
        } else if (msg.type === 'project:changed') {
          loadAll().catch(() => {});
        }
      } catch {}
    };
    return () => ws.close();
  }, [loadAll, showToast]);

  const handleSwitchProject = async (opts: { rootDir?: string; devUrl?: string }) => {
    try {
      const res = await switchProject(opts);
      setProject(res.project);
      setShowProjectBrowser(false);
      setLiveMarketPreview(null);
      const [editsList, tl, fbList] = await Promise.all([
        fetchVisualEdits(),
        fetchTimeline(),
        fetchFeedback('all'),
      ]);
      setEdits(editsList);
      setTimeline(tl);
      setTimelineDiffs([]);
      setFeedback(fbList);
      editsHistory.reset();
      timelineHistory.reset();
      if (res.project.type === 'hyperframes' && !res.project.devUrl) {
        setMode('video');
      } else {
        setMode('web');
      }
      showToast(opts.devUrl ? `Connected to ${opts.devUrl}` : `Opened ${res.project.name}`);
    } catch (err) {
      showToast(`Could not open project: ${String(err)}`);
    }
  };

  const handleChangeEdits = (next: VisualEdit[]) => {
    editsHistory.record(edits);
    setEdits(next);
    saveVisualEditsApi(next).catch(() => {});
  };

  const handleSyncEdits = async () => {
    const { result, edits: updated } = await syncVisualEditsApi(edits);
    setEdits(updated);
    showToast(result.summary);
  };

  const handleChangeTimeline = (next: TimelineProject, diffNote?: string) => {
    if (timeline) timelineHistory.record(timeline);
    setTimeline(next);
    if (diffNote) {
      setTimelineDiffs((prev) => [...prev.slice(-24), diffNote]);
    }
    if (timelineSaveTimer.current) window.clearTimeout(timelineSaveTimer.current);
    timelineSaveTimer.current = window.setTimeout(() => {
      saveTimelineApi(next).catch(() => {});
    }, 350);
  };

  const persistTimelineSoon = (next: TimelineProject) => {
    if (timelineSaveTimer.current) window.clearTimeout(timelineSaveTimer.current);
    timelineSaveTimer.current = window.setTimeout(() => {
      saveTimelineApi(next).catch(() => {});
    }, 350);
  };

  const applyEditsHistory = (direction: 'undo' | 'redo') => {
    const restored = direction === 'undo' ? editsHistory.undo(edits) : editsHistory.redo(edits);
    if (!restored) return false;
    setEditsRestore({ seq: Date.now(), prev: edits, next: restored });
    setEdits(restored);
    saveVisualEditsApi(restored).catch(() => {});
    return true;
  };

  const applyTimelineHistory = (direction: 'undo' | 'redo') => {
    if (!timeline) return false;
    const restored = direction === 'undo' ? timelineHistory.undo(timeline) : timelineHistory.redo(timeline);
    if (!restored) return false;
    setTimeline(restored);
    setTimelineDiffs((prev) => [...prev.slice(-24), direction === 'undo' ? 'Undo' : 'Redo']);
    persistTimelineSoon(restored);
    return true;
  };

  const handleHistory = (direction: 'undo' | 'redo') => {
    const ok = mode === 'video' ? applyTimelineHistory(direction) : applyEditsHistory(direction);
    showToast(ok ? (direction === 'undo' ? 'Undone' : 'Redone') : direction === 'undo' ? 'Nothing to undo' : 'Nothing to redo');
  };
  const handleHistoryRef = useRef(handleHistory);
  handleHistoryRef.current = handleHistory;

  // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y — undo & redo in the Website Editor and the Video timeline
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || isTypingTarget(e.target)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' || key === 'y') {
        e.preventDefault();
        handleHistoryRef.current(key === 'y' || e.shiftKey ? 'redo' : 'undo');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleSyncTimeline = async () => {
    if (!timeline) return;
    const { result, timeline: refreshed } = await syncTimelineApi(timeline);
    setTimeline(refreshed);
    showToast(result.summary);
  };

  const handleMediaUploaded = (asset: MediaAsset) => {
    setProject((prev) =>
      prev ? { ...prev, mediaFiles: [asset, ...prev.mediaFiles] } : prev,
    );
  };

  const handleSubmitFeedback = async (
    payload: Parameters<typeof createFeedbackApi>[0],
  ) => {
    const packet = await createFeedbackApi(payload);
    setFeedback((prev) => [packet, ...prev.filter((f) => f.id !== packet.id)]);
    try {
      await navigator.clipboard.writeText(packet.agentPrompt);
      showToast('Sent to your coding agent (MCP) & copied brief to clipboard.');
    } catch {
      showToast('Saved to your coding agent MCP inbox.');
    }
  };

  const handleMarketUpgradeToAgent = async (payload: {
    title: string;
    note: string;
    category: 'design' | 'layout' | 'copy' | 'other';
  }) => {
    await handleSubmitFeedback({
      workspace: 'web',
      category: payload.category,
      severity: 'medium',
      title: payload.title,
      note: payload.note,
      targetUrl: project?.devUrl || project?.entryHtml || 'index.html',
      marks: [],
      attachedEdits: edits,
    });
  };

  const openCount = feedback.filter((f) => f.status !== 'resolved').length;
  const projectKindLabel = project?.devUrl
    ? 'Live URL'
    : project?.type === 'hyperframes' || project?.type === 'media'
      ? 'Video'
      : 'Website';

  return (
    <div className={`vs-shell ${aiOpen ? 'ai-open' : ''}`}>
      <header className="vs-topbar">
        <div className="vs-topbar-left">
          <div className="vs-logo" aria-label="VibeStudio">
            <span className="vs-logo-mark" aria-hidden="true">
              <BrandMark size={26} />
            </span>
            <span className="vs-logo-text">VibeStudio</span>
          </div>

          <button
            className="vs-project-pill"
            onClick={() => setShowProjectBrowser(true)}
            title={`${project?.rootDir || ''}
Switch project (Ctrl+K)`}
          >
            <span className={`vs-project-pill-icon kind-${project?.devUrl ? 'live' : projectKindLabel === 'Video' ? 'video' : 'web'}`}>
              {project?.devUrl ? <Globe size={13} /> : projectKindLabel === 'Video' ? <Film size={13} /> : <FolderOpen size={13} />}
            </span>
            <span className="vs-project-pill-name">{project ? project.name : 'Loading…'}</span>
            <span className="vs-project-pill-kind">{projectKindLabel}</span>
            <ChevronDown size={13} className="vs-project-pill-chevron" />
          </button>
        </div>

        <nav className="vs-topbar-center" aria-label="Workspaces">
          <div className="vs-nav" role="tablist">
            {(
              [
                { id: 'web', label: 'Editor', full: 'Website Editor', Icon: Layout },
                { id: 'video', label: 'Video', full: 'Video & Audio', Icon: Film },
                { id: 'market', label: 'Styles', full: 'Store & Styles', Icon: Store },
                { id: 'inbox', label: 'Inbox', full: 'Agent Inbox', Icon: Inbox },
              ] as const
            ).map(({ id, label, full, Icon }) => (
              <button
                key={id}
                role="tab"
                aria-selected={mode === id}
                className={`vs-nav-btn ${mode === id ? 'active' : ''}`}
                onClick={() => setMode(id)}
                title={full}
              >
                <Icon size={14} />
                <span className="vs-nav-label">{label}</span>
                {id === 'inbox' && openCount > 0 && <span className="vs-pill-count">{openCount}</span>}
              </button>
            ))}
          </div>
        </nav>

        <div className="vs-topbar-right">
          <AgentStatusPill
            rootDir={project?.rootDir}
            feedback={feedback}
            activity={agentActivity}
            inboxOpen={mode === 'inbox'}
            onOpenInbox={() => setMode('inbox')}
          />
          <button
            className={`vs-btn vs-btn-sm vs-btn-ai ${aiOpen ? 'active' : ''}`}
            onClick={() => {
              setAiTab('chat');
              setAiOpen((v) => !v);
            }}
            title="AI co-pilot & image generator (Ctrl+J)"
          >
            <Sparkles size={14} />
            <span className="vs-hide-narrow">AI Studio</span>
            <span className="vs-kbd vs-hide-narrow">Ctrl J</span>
          </button>
          <button className="vs-btn vs-btn-sm" onClick={() => setShowConnectModal(true)} title="Connect coding agents (MCP)">
            <Plug size={14} />
            <span className="vs-hide-narrow">Connect</span>
          </button>
          <button
            className="vs-btn vs-btn-icon vs-btn-ghost"
            onClick={theme.cycle}
            title={`Theme: ${theme.preference} (click to change)`}
            aria-label={`Theme: ${theme.preference}`}
          >
            {theme.preference === 'system' ? <Monitor size={15} /> : theme.preference === 'light' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <ErrorBoundary resetKey={mode}>
      <Suspense fallback={<div className="vs-workspace vs-workspace-loading">Loading…</div>}>
      {!project ? (
        <div
          className="vs-workspace"
          style={{ alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}
        >
          Loading your studio...
        </div>
      ) : mode === 'web' ? (
        <WebStudio
          project={project}
          edits={edits}
          onChangeEdits={handleChangeEdits}
          onSyncEdits={handleSyncEdits}
          highlightSelector={highlightSelector}
          onClearHighlight={() => setHighlightSelector(null)}
          liveMarketPreview={liveMarketPreview}
          onClearLiveMarketPreview={() => setLiveMarketPreview(null)}
          pendingEffectStyles={pendingEffectStyles}
          onConsumedPendingEffect={() => setPendingEffectStyles(null)}
          onOpenMarket={() => setMode('market')}
          onSelectedElementSummary={setSelectedElementSummary}
          onSendPreviewToAgent={async () => {
            if (!liveMarketPreview) return;
            await handleMarketUpgradeToAgent({
              title: `Upgrade site with ${liveMarketPreview.label}`,
              category: 'design',
              note: liveMarketPreview.agentPromptNote,
            });
          }}
          onOpenShowAgent={(draft) => setShowAgentDraft(draft)}
          onToast={showToast}
          afterCaptureRequest={afterCaptureRequest}
          onAfterCaptured={handleAfterCaptured}
          editsRestore={editsRestore}
          onUndo={() => handleHistory('undo')}
          onRedo={() => handleHistory('redo')}
          canUndo={editsHistory.canUndo}
          canRedo={editsHistory.canRedo}
        />
      ) : mode === 'video' && timeline ? (
        <VideoStudio
          project={project}
          timeline={timeline}
          onChangeTimeline={handleChangeTimeline}
          onSyncTimeline={handleSyncTimeline}
          timelineDiffs={timelineDiffs}
          seekTargetSec={seekTargetSec}
          onClearSeek={() => setSeekTargetSec(null)}
          onMediaUploaded={handleMediaUploaded}
          onOpenShowAgent={(draft) => setShowAgentDraft(draft)}
          onToast={showToast}
          onUndo={() => handleHistory('undo')}
          onRedo={() => handleHistory('redo')}
          canUndo={timelineHistory.canUndo}
          canRedo={timelineHistory.canRedo}
        />
      ) : mode === 'market' ? (
        <MarketplaceView
          onPreviewBrandLive={(brand) => {
            const cssText = [
              `html, body { background: ${brand.canvasColor} !important; color: ${brand.textColor} !important; font-family: ${brand.fontFamily} !important; }`,
              `header, nav, section, main, footer { color: ${brand.textColor}; }`,
              `button, .button, .button-primary, a.button { background: ${brand.primaryColor} !important; color: #ffffff !important; border-radius: 999px !important; border-color: transparent !important; }`,
              `a { color: ${brand.primaryColor}; }`,
              `article, .card, .metric-card, .chart-card, .insight-card, .dashboard-app { background: ${brand.surfaceColor} !important; color: ${brand.textColor} !important; border-color: rgba(128,128,128,0.22) !important; }`,
            ].join('\n');
            setLiveMarketPreview({
              label: `${brand.name} Style`,
              cssText,
              agentPromptNote: `Redesign this website in **${brand.name}** style (full specification in \`${brand.designMdPath}\`). Canvas: \`${brand.canvasColor}\`, Surface: \`${brand.surfaceColor}\`, Accent: \`${brand.primaryColor}\`, Text: \`${brand.textColor}\`, Font: \`${brand.fontFamily}\`.`,
            });
            setMode('web');
            showToast(`Live previewing ${brand.name} Style on your website`);
          }}
          onPreviewThemeLive={(th, themeMode) => {
            const p = themeMode === 'dark' ? th.dark : th.light;
            const bg = p.background || (themeMode === 'dark' ? '#0f172a' : '#ffffff');
            const fg = p.foreground || (themeMode === 'dark' ? '#f8fafc' : '#0f172a');
            const card = p.card || bg;
            const primary = p.primary || '#3b82f6';
            const border = p.border || 'rgba(128,128,128,0.25)';
            const cssText = [
              `:root { --bg: ${bg}; --background: ${bg}; --foreground: ${fg}; --primary: ${primary}; --accent: ${primary}; --radius: ${th.radius}; }`,
              `html, body { background: ${bg} !important; color: ${fg} !important; font-family: ${th.fontSans} !important; }`,
              `button, .button, .button-primary { background: ${primary} !important; color: ${p['primary-foreground'] || '#ffffff'} !important; border-radius: ${th.radius} !important; }`,
              `article, .card, .metric-card, .chart-card, .insight-card { background: ${card} !important; color: ${fg} !important; border-color: ${border} !important; border-radius: ${th.radius} !important; }`,
            ].join('\n');
            setLiveMarketPreview({
              label: `${th.title} (${themeMode})`,
              cssText,
              agentPromptNote: `Apply the **${th.title}** color scheme (${themeMode} mode) from Tweakcn: background \`${bg}\`, card \`${card}\`, foreground \`${fg}\`, primary \`${primary}\`, radius \`${th.radius}\`, font \`${th.fontSans}\`.`,
            });
            setMode('web');
            showToast(`Live previewing "${th.title}" color scheme`);
          }}
          onPreviewFontLive={(font) => {
            setLiveMarketPreview({
              label: `${font.family} Font`,
              font: {
                id: font.id,
                family: font.family,
                cdnCssUrl: font.cdnCssUrl,
              },
              agentPromptNote: `Update the website typography to **${font.family}** from Fontsource (\`npm install ${font.npmPackage}\` or CDN \`${font.cdnCssUrl}\`).`,
            });
            setMode('web');
            showToast(`Loaded "${font.family}" from Fontsource onto your website`);
          }}
          onApplyEffectLive={(eff) => {
            setPendingEffectStyles({ name: eff.name, styles: eff.applyStyles });
            setMode('web');
            showToast(`Click any element to apply "${eff.name}" (or applied to selected element)`);
          }}
          onPreviewBackgroundLive={(bg) => {
            setLiveMarketPreview({
              label: bg.name,
              cssText: bg.siteCssText,
              agentPromptNote: `Apply the **${bg.name}** background / surface treatment (${bg.description}):\n\n\`\`\`css\n${bg.siteCssText}\n\`\`\``,
            });
            setMode('web');
            showToast(`Previewing "${bg.name}" live on your website`);
          }}
          onOpenFolderInEditor={async (folder) => {
            await handleSwitchProject({ rootDir: folder, devUrl: '' });
            setMode('web');
          }}
          onPreviewCssLive={(label, cssText, agentPromptNote) => {
            setLiveMarketPreview({ label, cssText, agentPromptNote });
            setMode('web');
            showToast(`Previewing "${label}" live on your website`);
          }}
          onRunPromptInAi={(promptText) => {
            setAiInitialPrompt(promptText);
            setAiTab('chat');
            setAiOpen(true);
          }}
          onOpenAiImageStudio={(initialPrompt) => {
            if (initialPrompt) setAiInitialPrompt(initialPrompt);
            setAiTab('image');
            setAiOpen(true);
          }}
          onSendUpgradeToAgent={handleMarketUpgradeToAgent}
          onToast={showToast}
        />
      ) : (
        <AgentInboxView
          feedback={feedback}
          activityLog={activityLog}
          reviewingId={reviewingId}
          reviewBusy={reviewBusy}
          onReviewingChange={setReviewingId}
          onCaptureAfter={handleCaptureAfter}
          onApprove={(id) => handleReview(id, 'approved')}
          onReopen={(id, note) => handleReview(id, 'reopened', note)}
          onClearActivity={async () => {
            try {
              await clearAgentActivityApi();
              setActivityLog([]);
              setAgentActivity(null);
              showToast('Activity log cleared.');
            } catch {
              showToast("Couldn't clear the activity log.");
            }
          }}
          onCopyPrompt={(pkt) => {
            navigator.clipboard.writeText(pkt.agentPrompt);
            showToast('Copied agent brief to clipboard.');
          }}
          onResolve={async (id) => {
            try {
              const updated = await resolveFeedbackApi(id, 'Marked resolved in VibeStudio');
              setFeedback((prev) => prev.map((f) => (f.id === id ? updated : f)));
              showToast('Marked as resolved.');
            } catch {
              showToast("Couldn't mark it resolved. Is VibeStudio still running?");
            }
          }}
          onDelete={async (id) => {
            await deleteFeedbackApi(id);
            setFeedback((prev) => prev.filter((f) => f.id !== id));
            showToast('Removed feedback item.');
          }}
          onJumpToFeedback={(pkt) => {
            if (pkt.workspace === 'web' && pkt.element?.selector) {
              setMode('web');
              setHighlightSelector(pkt.element.selector);
            } else if (pkt.workspace === 'video' && pkt.videoContext) {
              setMode('video');
              setSeekTargetSec(pkt.videoContext.timecodeSec);
            }
          }}
        />
      )}

      </Suspense>
      </ErrorBoundary>

      {/* BUILT-IN FREE OPEN-SOURCE AI CO-PILOT & IMAGE STUDIO DRAWER */}
      <AiAssistantPanel
        open={aiOpen}
        initialTab={aiTab}
        initialPrompt={aiInitialPrompt}
        onClose={() => setAiOpen(false)}
        projectName={project?.name || 'Project'}
        selectedElementSummary={selectedElementSummary}
        onApplyCssStyles={(styles, label) => {
          setPendingEffectStyles({ name: label, styles });
          setMode('web');
          showToast(`Applying AI style "${label}" live`);
        }}
        onApplySiteTheme={(cssText, label) => {
          setLiveMarketPreview({
            label,
            cssText,
            agentPromptNote: `Apply the AI-designed theme "${label}":\n\n\`\`\`css\n${cssText}\n\`\`\``,
          });
          setMode('web');
          showToast(`Previewing AI theme "${label}" live`);
        }}
        onSendToAgent={async (title, note) => {
          await handleMarketUpgradeToAgent({ title, note, category: 'design' });
        }}
        onImageGenerated={(asset) => {
          handleMediaUploaded(asset);
          showToast(`Generated free AI image "${asset.name}" — saved to assets & Video Media Bin!`);
        }}
        onToast={showToast}
      />

      {/* UPGRADED VISUAL PROJECT BROWSER MODAL */}
      {showProjectBrowser && project && (
        <ProjectBrowserModal
          currentRootDir={project.rootDir}
          currentDevUrl={project.devUrl}
          onSelect={handleSwitchProject}
          onClose={() => setShowProjectBrowser(false)}
          onToast={showToast}
        />
      )}

      {showAgentDraft && (
        <ShowAgentModal
          draft={showAgentDraft}
          onClose={() => setShowAgentDraft(null)}
          onSubmit={handleSubmitFeedback}
        />
      )}

      {showConnectModal && (
        <AgentConnectModal
          onClose={() => setShowConnectModal(false)}
          onToast={showToast}
        />
      )}

      {toast && (
        <div className="vs-toast" role="status" aria-live="polite">
          <CheckCircle2 size={15} color="currentColor" style={{ flexShrink: 0 }} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};
