export type ProjectType = 'web' | 'hyperframes' | 'remotion' | 'video-edl' | 'media' | 'hybrid';

export interface MediaAsset {
  id: string;
  name: string;
  relativePath: string;
  url: string;
  kind: 'video' | 'image' | 'audio' | 'composition';
  sizeBytes: number;
  ext: string;
}

export interface ProjectInfo {
  rootDir: string;
  name: string;
  type: ProjectType;
  hasIndexHtml: boolean;
  hasEdlJson: boolean;
  hasHyperframes: boolean;
  entryHtml?: string;
  devUrl?: string;
  cssVariables: Record<string, string>;
  mediaFiles: MediaAsset[];
  studioUrl: string;
}

export interface DomRectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DomLayerNode {
  id: string;
  tag: string;
  domId?: string;
  classes: string[];
  selector: string;
  textPreview?: string;
  childCount: number;
  children: DomLayerNode[];
  hidden?: boolean;
  rect?: DomRectBox;
}

export interface SourceHint {
  file?: string;
  line?: number;
  component?: string;
}

export interface SelectedElementInfo {
  selector: string;
  friendlyName: string;
  roleLabel: string;
  tag: string;
  domId?: string;
  classes: string[];
  textContent: string;
  isLeafText: boolean;
  outerHtmlPreview: string;
  formattedCode: string;
  cssSnippet: string;
  sourceHint?: SourceHint;
  rect: DomRectBox;
  computedStyles: Record<string, string>;
  inlineStyles: Record<string, string>;
}

export interface HoveredElementInfo {
  selector: string;
  friendlyName: string;
  roleLabel: string;
  tag: string;
  rect: DomRectBox;
  formattedCode: string;
  cssSnippet: string;
  sourceHint?: SourceHint;
  color: string;
  backgroundColor: string;
  fontFamily: string;
  fontSize: string;
}

export interface VisualEdit {
  id: string;
  selector: string;
  elementLabel: string;
  timestamp: string;
  mode: 'style' | 'text' | 'css-var';
  property?: string;
  before: string;
  after: string;
  synced?: boolean;
  sourceFile?: string;
}

export interface AnnotationMark {
  id: string;
  kind: 'pin' | 'rect' | 'arrow';
  /** Normalized 0..1 coordinates relative to captured canvas/viewport */
  x: number;
  y: number;
  width?: number;
  height?: number;
  x2?: number;
  y2?: number;
  color: string;
  label?: string;
}

export type FeedbackCategory =
  | 'design'
  | 'layout'
  | 'bug'
  | 'copy'
  | 'video-timing'
  | 'audio'
  | 'other';

export type FeedbackSeverity = 'high' | 'medium' | 'low';
export type FeedbackStatus = 'open' | 'in_progress' | 'resolved';

export interface ActiveClipSnapshot {
  id: string;
  trackId: string;
  trackName: string;
  name: string;
  kind: TimelineClip['kind'];
  src?: string;
  start: number;
  duration: number;
}

export interface FeedbackPacket {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: FeedbackStatus;
  workspace: 'web' | 'video';
  category: FeedbackCategory;
  severity: FeedbackSeverity;
  title: string;
  note: string;
  targetUrl?: string;
  viewport?: {
    width: number;
    height: number;
    preset: string;
  };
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
  attachedEdits: VisualEdit[];
  timelineDiffSummary?: string[];
  screenshotPath?: string;
  screenshotUrl?: string;
  /** The page as it was, without the user's marks: the fair "before" for a review. */
  beforeShotPath?: string;
  beforeShotUrl?: string;
  /** The page after the agent's fix, captured by the studio. */
  afterShot?: ReviewShot;
  agentPrompt: string;
  resolution?: {
    resolvedAt: string;
    resolvedBy?: string;
    summary: string;
    filesChanged?: string[];
  };
  /** The user's verdict on the agent's fix. Reopening also sets status back to open. */
  review?: {
    verdict: 'approved' | 'reopened';
    at: string;
    note?: string;
  };
}

export interface ReviewShot {
  path: string;
  url: string;
  capturedAt: string;
  viewport: { width: number; height: number; preset: string };
}

export type TrackKind = 'video' | 'graphics' | 'text' | 'audio';

export interface TimelineTrack {
  id: string;
  name: string;
  kind: TrackKind;
  order: number;
  muted: boolean;
  solo: boolean;
  locked: boolean;
  visible: boolean;
  volumeDb: number;
  pan: number;
  channelMode: 'stereo' | 'mono' | 'left' | 'right';
  color: string;
}

export interface ClipTextStyle {
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  color: string;
  backgroundColor?: string;
  align: 'left' | 'center' | 'right';
}

export interface TimelineClip {
  id: string;
  trackId: string;
  name: string;
  kind: 'video' | 'image' | 'audio' | 'composition' | 'text';
  src?: string;
  url?: string;
  start: number;
  duration: number;
  mediaStart: number;
  mediaDuration?: number;
  rate: number;
  volume: number;
  fadeIn: number;
  fadeOut: number;
  opacity: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  blendMode: 'normal' | 'screen' | 'multiply' | 'overlay';
  text?: string;
  textStyle?: ClipTextStyle;
  sceneId?: string;
  meta?: Record<string, unknown>;
}

export interface TimelineMarker {
  id: string;
  time: number;
  label: string;
  color: string;
}

export interface TimelineProject {
  version: 1;
  title: string;
  sourceFormat: 'hyperframes-edl' | 'hyperframes-html' | 'vibestudio';
  fps: number;
  width: number;
  height: number;
  duration: number;
  bpm?: number;
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  markers: TimelineMarker[];
  dirty: boolean;
  lastSyncedAt?: string;
}

export interface SyncResult {
  ok: boolean;
  filesModified: string[];
  backupDir?: string;
  summary: string;
  warnings: string[];
}

export interface StudioWsEvent {
  type:
    | 'feedback:created'
    | 'feedback:updated'
    | 'feedback:deleted'
    | 'edits:updated'
    | 'timeline:updated'
    | 'studio:highlight'
    | 'studio:seek'
    | 'project:changed'
    | 'agent:activity'
    | 'agent:log-cleared';
  payload: unknown;
}

/** One VibeStudio tool call by a coding agent: drives the status pill and the activity log. */
export interface AgentActivity {
  /** Log entry id. Repeated calls in a row share one entry and raise `count`. */
  id: string;
  /** MCP tool name, e.g. vibestudio_get_feedback. */
  tool: string;
  /** The agent's name as its MCP client reports it, e.g. Claude Code. */
  client?: string;
  /** What the call was about, in a few words: a note title, a selector, a clip. */
  target?: string;
  /** The feedback item the call was about, so the log can jump to it. */
  feedbackId?: string;
  /** ISO time of the latest call in this entry. */
  at: string;
  /** How many calls in a row this entry stands for. */
  count: number;
}

export interface AgentClientStatus {
  id: string;
  display: string;
  detected: boolean;
  configPath: string;
  skillsDir: string;
  mcpRegistered: boolean;
  skillInstalled: boolean;
}
