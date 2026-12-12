import type {
  AgentActivity,
  AgentClientStatus,
  AnnotationMark,
  FeedbackCategory,
  FeedbackPacket,
  FeedbackSeverity,
  MediaAsset,
  ProjectInfo,
  SyncResult,
  TimelineProject,
  VisualEdit,
} from '../../shared/types';

export interface ProjectResponse {
  project: ProjectInfo;
  nearbyProjects: Array<{ name: string; path: string }>;
}

export async function fetchProject(): Promise<ProjectResponse> {
  const res = await fetch('/api/project');
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function switchProject(payload: {
  rootDir?: string;
  devUrl?: string;
}): Promise<ProjectResponse> {
  const res = await fetch('/api/project/switch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function fetchVisualEdits(): Promise<VisualEdit[]> {
  const res = await fetch('/api/edits');
  const data = await res.json();
  return data.edits || [];
}

export async function saveVisualEditsApi(edits: VisualEdit[]): Promise<void> {
  await fetch('/api/edits', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ edits }),
  });
}

export async function syncVisualEditsApi(
  edits: VisualEdit[],
): Promise<{ result: SyncResult; edits: VisualEdit[] }> {
  const res = await fetch('/api/edits/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ edits }),
  });
  return res.json();
}

export async function fetchTimeline(): Promise<TimelineProject> {
  const res = await fetch('/api/timeline');
  const data = await res.json();
  return data.timeline;
}

export async function saveTimelineApi(timeline: TimelineProject): Promise<TimelineProject> {
  const res = await fetch('/api/timeline', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ timeline }),
  });
  const data = await res.json();
  return data.timeline;
}

export async function syncTimelineApi(
  timeline: TimelineProject,
): Promise<{ result: SyncResult; timeline: TimelineProject }> {
  const res = await fetch('/api/timeline/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ timeline }),
  });
  return res.json();
}

export async function fetchFfmpegCommand(): Promise<string> {
  const res = await fetch('/api/timeline/ffmpeg');
  const data = await res.json();
  return data.command || '';
}

export async function uploadMediaFile(file: File): Promise<MediaAsset> {
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch('/api/media/upload', { method: 'POST', body: fd });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return data.asset;
}

export async function fetchFeedback(status = 'all'): Promise<FeedbackPacket[]> {
  const res = await fetch(`/api/feedback?status=${encodeURIComponent(status)}`);
  const data = await res.json();
  return data.feedback || [];
}

export async function createFeedbackApi(payload: {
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
  beforeDataUrl?: string;
}): Promise<FeedbackPacket> {
  const res = await fetch('/api/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return data.packet;
}

export async function resolveFeedbackApi(id: string, summary: string): Promise<FeedbackPacket> {
  const res = await fetch(`/api/feedback/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'resolved', summary, resolvedBy: 'user' }),
  });
  if (!res.ok) throw new Error(await errorText(res));
  const data = await res.json();
  return data.packet;
}

/** The server's error message, without the JSON wrapping. */
async function errorText(res: Response): Promise<string> {
  const text = await res.text();
  try {
    return JSON.parse(text).error || text;
  } catch {
    return text || `Request failed (${res.status})`;
  }
}

/** Save the studio's capture of the page after the agent's fix. */
export async function uploadAfterShotApi(
  id: string,
  dataUrl: string,
  viewport: { width: number; height: number; preset: string },
): Promise<FeedbackPacket> {
  const res = await fetch(`/api/feedback/${encodeURIComponent(id)}/after`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl, viewport }),
  });
  if (!res.ok) throw new Error(await errorText(res));
  return (await res.json()).packet;
}

/** Approve the agent's fix, or reopen it with what is still wrong. */
export async function reviewFeedbackApi(
  id: string,
  verdict: 'approved' | 'reopened',
  note?: string,
): Promise<FeedbackPacket> {
  const res = await fetch(`/api/feedback/${encodeURIComponent(id)}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verdict, note }),
  });
  if (!res.ok) throw new Error(await errorText(res));
  return (await res.json()).packet;
}

export async function fetchAgentActivity(): Promise<{ activity: AgentActivity | null; log: AgentActivity[] }> {
  const res = await fetch('/api/agent/activity');
  if (!res.ok) throw new Error(await errorText(res));
  return res.json();
}

export async function clearAgentActivityApi(): Promise<void> {
  const res = await fetch('/api/agent/activity', { method: 'DELETE' });
  if (!res.ok) throw new Error(await errorText(res));
}

export async function deleteFeedbackApi(id: string): Promise<void> {
  await fetch(`/api/feedback/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function fetchAgentStatus(): Promise<{
  clients: AgentClientStatus[];
  genericMcpJson: string;
}> {
  const res = await fetch('/api/agents/status');
  return res.json();
}

export async function setupAgentsApi(clients?: string[]): Promise<{
  clients: AgentClientStatus[];
  results: Array<{ display: string; action: string; message?: string }>;
}> {
  const res = await fetch('/api/agents/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ allDetected: !clients?.length, clients }),
  });
  return res.json();
}

export function formatTimecode(seconds: number, fps = 30): string {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const frames = Math.floor((s - Math.floor(s)) * fps);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

export function rgbToHex(color: string | undefined): string {
  if (!color) return '#000000';
  const trimmed = color.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed;
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
    return (
      '#' +
      trimmed[1] +
      trimmed[1] +
      trimmed[2] +
      trimmed[2] +
      trimmed[3] +
      trimmed[3]
    );
  }
  const m = trimmed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!m) return '#000000';
  const hex = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
  return `#${hex(m[1])}${hex(m[2])}${hex(m[3])}`;
}

/**
 * Burns the user's red pins, rectangles, and arrows directly onto a PNG dataUrl
 * so every coding agent sees the exact visual annotations when inspecting the screenshot.
 */
export async function compositeMarksOnDataUrl(
  baseDataUrl: string,
  marks: AnnotationMark[],
): Promise<string> {
  if (!marks.length) return baseDataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 1280;
      canvas.height = img.naturalHeight || 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(baseDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      marks.forEach((mark, idx) => {
        const col = mark.color || '#ef4444';
        ctx.strokeStyle = col;
        ctx.fillStyle = col;
        ctx.lineWidth = Math.max(3, Math.round(canvas.width * 0.003));

        if (mark.kind === 'rect') {
          const x = mark.x * canvas.width;
          const y = mark.y * canvas.height;
          const w = (mark.width || 0.1) * canvas.width;
          const h = (mark.height || 0.08) * canvas.height;
          ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
          ctx.fillRect(x, y, w, h);
          ctx.strokeRect(x, y, w, h);
          drawBadge(ctx, x, Math.max(14, y - 10), `#${idx + 1}${mark.label ? ' ' + mark.label : ''}`, col);
        } else if (mark.kind === 'arrow') {
          const x1 = mark.x * canvas.width;
          const y1 = mark.y * canvas.height;
          const x2 = (mark.x2 ?? mark.x + 0.08) * canvas.width;
          const y2 = (mark.y2 ?? mark.y + 0.08) * canvas.height;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          const angle = Math.atan2(y2 - y1, x2 - x1);
          const headLen = Math.max(14, canvas.width * 0.015);
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
          ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
          ctx.closePath();
          ctx.fill();
          drawBadge(ctx, x1, Math.max(14, y1 - 8), `#${idx + 1}${mark.label ? ' ' + mark.label : ''}`, col);
        } else {
          const x = mark.x * canvas.width;
          const y = mark.y * canvas.height;
          const r = Math.max(13, canvas.width * 0.012);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = `bold ${Math.round(r * 1.1)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(idx + 1), x, y);
        }
      });

      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(baseDataUrl);
    img.src = baseDataUrl;
  });
}

function drawBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  color: string,
) {
  ctx.font = 'bold 13px system-ui, sans-serif';
  const metrics = ctx.measureText(text);
  const padX = 7;
  const h = 22;
  const w = metrics.width + padX * 2;
  ctx.fillStyle = color;
  ctx.fillRect(x, y - h + 4, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y - h / 2 + 4);
}
