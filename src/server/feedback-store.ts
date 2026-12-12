import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  AnnotationMark,
  FeedbackCategory,
  FeedbackPacket,
  FeedbackSeverity,
  FeedbackStatus,
  ReviewShot,
  VisualEdit,
} from '../shared/types.js';

export interface CreateFeedbackInput {
  workspace: 'web' | 'video';
  category: FeedbackCategory;
  severity: FeedbackSeverity;
  title: string;
  note: string;
  targetUrl?: string;
  viewport?: FeedbackPacket['viewport'];
  element?: FeedbackPacket['element'];
  videoContext?: FeedbackPacket['videoContext'];
  marks?: AnnotationMark[];
  attachedEdits?: VisualEdit[];
  timelineDiffSummary?: string[];
  screenshotDataUrl?: string;
  /** The same capture without the user's marks, kept as the "before" for review. */
  beforeDataUrl?: string;
}

/** Largest screenshot accepted, decoded. A full-page 4K PNG stays well under this. */
const MAX_CAPTURE_BYTES = 15 * 1024 * 1024;

/**
 * Save a data-URL image into the project's captures folder as `<baseName>.<ext>`.
 * Returns null for anything that is not a PNG, JPEG or WebP data URL, or is too large.
 */
function saveCapture(
  rootDir: string,
  baseName: string,
  dataUrl: string | undefined,
): { path: string; url: string } | null {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length === 0 || bytes.length > MAX_CAPTURE_BYTES) return null;
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const capturesDir = getCapturesDir(rootDir);
  fs.mkdirSync(capturesDir, { recursive: true });
  const fileName = `${baseName}.${ext}`;
  const filePath = path.join(capturesDir, fileName);
  fs.writeFileSync(filePath, bytes);
  return { path: filePath, url: `/api/captures/${encodeURIComponent(fileName)}` };
}

/** Remove a capture file, but only one inside this project's captures folder. */
function removeCapture(rootDir: string, filePath: string | undefined): void {
  if (!filePath) return;
  const dir = path.resolve(getCapturesDir(rootDir));
  const target = path.resolve(filePath);
  if (path.dirname(target) !== dir) return;
  try {
    fs.rmSync(target, { force: true });
  } catch {}
}

export function getFeedbackFilePath(rootDir: string): string {
  return path.join(rootDir, '.vibestudio', 'feedback.json');
}

export function getCapturesDir(rootDir: string): string {
  return path.join(rootDir, '.vibestudio', 'captures');
}

export function getActiveSessionPath(): string {
  return path.join(os.homedir(), '.vibestudio', 'active-session.json');
}

export interface ActiveSessionRecord {
  rootDir: string;
  studioUrl: string;
  port: number;
  devUrl?: string;
  updatedAt: string;
}

export function writeActiveSession(session: ActiveSessionRecord): void {
  const p = getActiveSessionPath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(session, null, 2), 'utf8');
}

export function readActiveSession(): ActiveSessionRecord | null {
  const p = getActiveSessionPath();
  if (!fs.existsSync(p)) return null;
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8')) as ActiveSessionRecord;
  } catch {
    return null;
  }
}

export function loadFeedbackPackets(rootDir: string): FeedbackPacket[] {
  const p = getFeedbackFilePath(rootDir);
  if (!fs.existsSync(p)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFeedbackPackets(rootDir: string, packets: FeedbackPacket[]): void {
  const p = getFeedbackFilePath(rootDir);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(packets, null, 2), 'utf8');
}

export function buildAgentPrompt(
  rootDir: string,
  packet: Omit<FeedbackPacket, 'agentPrompt'>,
): string {
  const lines: string[] = [];
  lines.push(`# VibeStudio Visual Feedback [${packet.id}]`);
  lines.push(`- **Project**: \`${rootDir}\``);
  lines.push(
    `- **Workspace**: ${packet.workspace === 'web' ? 'Web / App UI' : 'Video / Audio Timeline'} | **Category**: \`${packet.category}\` | **Severity**: \`${packet.severity}\``,
  );
  lines.push(`- **Issue**: ${packet.title}`);
  lines.push('');
  lines.push('## What I want changed / What looks wrong');
  lines.push(packet.note || '(See annotated screenshot and diffs below)');
  lines.push('');

  if (packet.screenshotPath) {
    lines.push('## Annotated Visual Capture');
    lines.push(`Inspect the marked screenshot directly at: \`${packet.screenshotPath}\``);
    lines.push('');
  }

  if (packet.workspace === 'web') {
    if (packet.targetUrl || packet.viewport) {
      lines.push('## Target Context');
      if (packet.targetUrl) lines.push(`- **URL**: ${packet.targetUrl}`);
      if (packet.viewport) {
        lines.push(
          `- **Viewport**: ${packet.viewport.width}×${packet.viewport.height} (${packet.viewport.preset})`,
        );
      }
      lines.push('');
    }
    if (packet.element) {
      lines.push('## Selected Element');
      lines.push(`- **CSS Selector**: \`${packet.element.selector}\``);
      lines.push(`- **Tag**: \`<${packet.element.tag}>\``);
      if (packet.element.textPreview) {
        lines.push(`- **Text**: "${packet.element.textPreview.slice(0, 140)}"`);
      }
      if (packet.element.sourceHint?.file) {
        lines.push(
          `- **Source Hint**: \`${packet.element.sourceHint.file}${packet.element.sourceHint.line ? ':' + packet.element.sourceHint.line : ''}\`${packet.element.sourceHint.component ? ` (${packet.element.sourceHint.component})` : ''}`,
        );
      } else if (packet.element.sourceHint?.component) {
        lines.push(`- **Component**: \`${packet.element.sourceHint.component}\``);
      }
      if (packet.element.computedStyles) {
        const s = packet.element.computedStyles;
        const summary = [
          s.color && `color=${s.color}`,
          s.backgroundColor && `bg=${s.backgroundColor}`,
          s.fontFamily && `font=${s.fontFamily}`,
          s.fontSize && `size=${s.fontSize}`,
          s.fontWeight && `weight=${s.fontWeight}`,
          s.borderRadius && `radius=${s.borderRadius}`,
        ]
          .filter(Boolean)
          .join(', ');
        if (summary) lines.push(`- **Computed Styles**: ${summary}`);
      }
      lines.push('');
    }
  }

  if (packet.workspace === 'video' && packet.videoContext) {
    const vc = packet.videoContext;
    lines.push('## Video Frame & Layer Context');
    lines.push(
      `- **Timecode**: \`${vc.formattedTimecode}\` (${vc.timecodeSec.toFixed(3)}s · Frame #${vc.frameNumber} @ ${vc.fps}fps)`,
    );
    if (vc.selectedClipId) {
      lines.push(`- **Selected Clip ID**: \`${vc.selectedClipId}\``);
    }
    if (vc.activeClips.length > 0) {
      lines.push('- **Active Layers at this Frame**:');
      for (const c of vc.activeClips) {
        lines.push(
          `  - [${c.trackName}] \`${c.name}\` (${c.kind}${c.src ? ` · ${c.src}` : ''}) · ${c.start.toFixed(2)}s → ${(c.start + c.duration).toFixed(2)}s`,
        );
      }
    }
    lines.push('');
  }

  if (packet.marks.length > 0) {
    lines.push('## On-Canvas Marks');
    for (const m of packet.marks) {
      const pctX = Math.round(m.x * 100);
      const pctY = Math.round(m.y * 100);
      lines.push(
        `- **${m.kind.toUpperCase()}** at (${pctX}%, ${pctY}%)${m.label ? `: "${m.label}"` : ''}`,
      );
    }
    lines.push('');
  }

  if (packet.attachedEdits.length > 0) {
    lines.push('## Live Visual Diffs Already Tested in Studio');
    for (const edit of packet.attachedEdits) {
      if (edit.mode === 'text') {
        lines.push(
          `- \`${edit.selector}\` text: \`"${edit.before}"\` → \`"${edit.after}"\``,
        );
      } else {
        lines.push(
          `- \`${edit.selector}\` \`${edit.property}\`: \`${edit.before || '(unset)'}\` → \`${edit.after}\``,
        );
      }
    }
    lines.push('');
  }

  if (packet.timelineDiffSummary && packet.timelineDiffSummary.length > 0) {
    lines.push('## Timeline & Audio Layer Changes');
    for (const item of packet.timelineDiffSummary) {
      lines.push(`- ${item}`);
    }
    lines.push('');
  }

  lines.push(
    `After applying the fix in code, call \`vibestudio_resolve_feedback\` with \`id="${packet.id}"\` (if MCP is connected) so VibeStudio updates automatically.`,
  );
  return lines.join('\n');
}

export function createFeedbackPacket(
  rootDir: string,
  input: CreateFeedbackInput,
): FeedbackPacket {
  const id = `fb_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date().toISOString();

  const shot = saveCapture(rootDir, id, input.screenshotDataUrl);
  const before = saveCapture(rootDir, `${id}-before`, input.beforeDataUrl);

  const base: Omit<FeedbackPacket, 'agentPrompt'> = {
    id,
    createdAt: now,
    updatedAt: now,
    status: 'open',
    workspace: input.workspace,
    category: input.category,
    severity: input.severity,
    title: input.title.trim() || 'Visual change requested',
    note: input.note.trim(),
    targetUrl: input.targetUrl,
    viewport: input.viewport,
    element: input.element,
    videoContext: input.videoContext,
    marks: input.marks || [],
    attachedEdits: input.attachedEdits || [],
    timelineDiffSummary: input.timelineDiffSummary,
    screenshotPath: shot?.path,
    screenshotUrl: shot?.url,
    beforeShotPath: before?.path,
    beforeShotUrl: before?.url,
  };

  const packet: FeedbackPacket = {
    ...base,
    agentPrompt: buildAgentPrompt(rootDir, base),
  };

  const all = loadFeedbackPackets(rootDir);
  all.unshift(packet);
  saveFeedbackPackets(rootDir, all);
  return packet;
}

export function updateFeedbackStatus(
  rootDir: string,
  id: string,
  status: FeedbackStatus,
  resolution?: { summary: string; resolvedBy?: string; filesChanged?: string[] },
): FeedbackPacket | null {
  const all = loadFeedbackPackets(rootDir);
  const idx = all.findIndex((f) => f.id === id);
  if (idx === -1) return null;

  const updated: FeedbackPacket = {
    ...all[idx],
    status,
    updatedAt: new Date().toISOString(),
    resolution:
      status === 'resolved' && resolution
        ? {
            resolvedAt: new Date().toISOString(),
            resolvedBy: resolution.resolvedBy,
            summary: resolution.summary,
            filesChanged: resolution.filesChanged,
          }
        : all[idx].resolution,
    // A new fix needs a new review: an earlier verdict was about the previous attempt.
    review: status === 'resolved' ? undefined : all[idx].review,
  };

  all[idx] = updated;
  saveFeedbackPackets(rootDir, all);
  return updated;
}

/** Store the studio's capture of the page after the agent's fix, replacing any earlier one. */
export function setAfterShot(
  rootDir: string,
  id: string,
  dataUrl: unknown,
  viewport: ReviewShot['viewport'],
): FeedbackPacket | null | 'invalid' {
  const all = loadFeedbackPackets(rootDir);
  const idx = all.findIndex((f) => f.id === id);
  if (idx === -1) return null;
  const previous = all[idx].afterShot?.path;
  // A new name each time, so the browser never shows a cached older shot.
  const saved = saveCapture(rootDir, `${id}-after-${Date.now().toString(36)}`, dataUrl as string);
  if (!saved) return 'invalid';
  if (previous && previous !== saved.path) removeCapture(rootDir, previous);
  const updated: FeedbackPacket = {
    ...all[idx],
    updatedAt: new Date().toISOString(),
    afterShot: { ...saved, capturedAt: new Date().toISOString(), viewport },
  };
  all[idx] = updated;
  saveFeedbackPackets(rootDir, all);
  return updated;
}

/**
 * Record the user's verdict on a fix. Reopening sends the item back to the agent:
 * status returns to open and the reason is added to the note and the agent brief.
 */
export function reviewFeedback(
  rootDir: string,
  id: string,
  verdict: 'approved' | 'reopened',
  note?: string,
): FeedbackPacket | null {
  const all = loadFeedbackPackets(rootDir);
  const idx = all.findIndex((f) => f.id === id);
  if (idx === -1) return null;
  const now = new Date().toISOString();
  const reason = note?.trim().slice(0, 2000) || undefined;
  const current = all[idx];
  const { agentPrompt: _prompt, ...rest } = current;
  const base: Omit<FeedbackPacket, 'agentPrompt'> =
    verdict === 'reopened'
      ? {
          ...rest,
          status: 'open',
          updatedAt: now,
          note: reason
            ? `${current.note ? `${current.note}\n\n` : ''}Reopened after review: ${reason}`
            : current.note,
          review: { verdict, at: now, note: reason },
        }
      : { ...rest, updatedAt: now, review: { verdict, at: now, note: reason } };
  const updated: FeedbackPacket = { ...base, agentPrompt: buildAgentPrompt(rootDir, base) };
  all[idx] = updated;
  saveFeedbackPackets(rootDir, all);
  return updated;
}

export function deleteFeedbackPacket(rootDir: string, id: string): boolean {
  const all = loadFeedbackPackets(rootDir);
  const target = all.find((f) => f.id === id);
  if (!target) return false;
  saveFeedbackPackets(rootDir, all.filter((f) => f.id !== id));
  // Its screenshots go with it, so deleted notes leave nothing behind in captures/.
  removeCapture(rootDir, target.screenshotPath);
  removeCapture(rootDir, target.beforeShotPath);
  removeCapture(rootDir, target.afterShot?.path);
  return true;
}
