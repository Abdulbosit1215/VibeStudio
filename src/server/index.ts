import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { Readable } from 'node:stream';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { WebSocketServer, WebSocket } from 'ws';
import type { StudioWsEvent, TimelineProject, VisualEdit } from '../shared/types.js';
import { getAgentStatuses, getGenericMcpSnippet, runAgentSetup } from './agent-setup.js';
import { getBridgeScript } from './bridge-script.js';
import { getBuiltinCatalog, getVerifiedSources } from './catalog-builtins.js';
import {
  addGithubSource,
  deleteItem,
  exportBundle,
  importBundle,
  loadUserCatalog,
  rateItem,
  removeSource,
  setCollections,
  syncSource,
  upsertItem,
} from './user-catalog.js';
import { CloneError, cloneSite } from './site-clone.js';
import { APP_TEMPLATES, installAppTemplate, readAppTemplate } from './app-templates.js';
import { deleteSecret, isSecretProvider, listSecretStatuses, redactSecrets, setSecret } from './secret-vault.js';
import { loadVisualEdits, saveVisualEdits, syncVisualEditsToCode } from './code-sync.js';
import {
  createFeedbackPacket,
  deleteFeedbackPacket,
  getCapturesDir,
  loadFeedbackPackets,
  reviewFeedback,
  setAfterShot,
  updateFeedbackStatus,
  writeActiveSession,
} from './feedback-store.js';
import { appendAgentLog, clearAgentLog, loadAgentLog } from './agent-log.js';
import { detectProject, resolveProjectFile } from './project-detector.js';
import {
  generateFfmpegExportScript,
  loadTimelineProject,
  saveTimelineState,
  syncTimelineToProject,
} from './timeline-io.js';
import {
  browseDirectory,
  loadRecentProjects,
  openNativeFolderPicker,
  recordRecentProject,
  scanRunningDevServers,
} from './fs-browser.js';
import {
  getBrandDesignMdContent,
  getExternalWebStores,
  getLiveCssEffects,
  loadBrandDesignSystems,
  loadComponentRegistries,
  loadTweakcnThemes,
  searchFontsourceFonts,
  searchIconifyIcons,
} from './marketplace.js';
import {
  getDesignSkillsCatalog,
  getExternalAudioLibraries,
  getGenerativeBackgrounds,
  getMicroAudioPresets,
  getSectionBlueprints,
  getSpecialistLibraries,
  getStorePrompts,
} from './store-extras.js';
import {
  generateFreeImage,
  ImageRateLimitError,
  getAiStatus,
  runAiChat,
  saveAiSettings,
  startOmniRouteGateway,
} from './ai-service.js';

/** Drops trailing slashes in one linear pass (a trailing-slash regex is quadratic on long runs of slashes). */
function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) end--;
  return value.slice(0, end);
}

const LOOPBACK_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);
const VITE_DEV_UI_PORT = '5179';

function hostnameOf(hostHeader: string): string {
  // "[::1]:4177" -> "[::1]", "localhost:4177" -> "localhost"
  if (hostHeader.startsWith('[')) return hostHeader.slice(0, hostHeader.indexOf(']') + 1);
  return hostHeader.split(':')[0];
}

function isLoopbackHost(hostHeader: string | undefined): boolean {
  if (!hostHeader) return true; // HTTP/1.0 clients (curl, MCP fetch) on the loopback socket
  const name = hostnameOf(hostHeader.toLowerCase());
  return LOOPBACK_HOSTNAMES.has(name) || name.endsWith('.localhost');
}

/**
 * A dev server URL the /proxy route may forward to: http(s) on this machine, on a port other than
 * the studio's own. Anything else (a LAN device, cloud metadata at 169.254.169.254, a public site,
 * the studio itself) is refused, so the proxy cannot be turned into a door to other hosts.
 */
function safeDevUrl(raw: string, studioPort: number): string | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  if (u.username || u.password) return null;
  if (!isLoopbackHost(u.hostname)) return null;
  const portNum = Number(u.port || (u.protocol === 'https:' ? 443 : 80));
  if (portNum === studioPort) return null;
  return trimTrailingSlashes(`${u.protocol}//${u.host}${u.pathname}`);
}

/** Same-origin requests, requests with no Origin (CLI, MCP, curl), and the Vite dev UI are allowed. */
function isAllowedOrigin(origin: string | undefined, hostHeader: string | undefined): boolean {
  if (!origin || origin === 'null') return !origin;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (!isLoopbackHost(parsed.host)) return false;
  if (hostHeader && parsed.host.toLowerCase() === hostHeader.toLowerCase()) return true;
  return parsed.port === VITE_DEV_UI_PORT;
}

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'proxy-connection',
  'te',
  'trailer',
  'content-encoding', // fetch() already decompressed the body
  'content-length',
  'content-security-policy', // would block the injected bridge script
  'x-frame-options', // would block the studio iframe
]);

function tunnelUpgradeToDevServer(
  devUrl: string,
  req: http.IncomingMessage,
  socket: import('node:stream').Duplex,
  head: Buffer,
): void {
  const target = new URL(devUrl);
  const upstream = net.connect(Number(target.port) || 80, target.hostname, () => {
    const lines = [`${req.method} ${req.url} HTTP/1.1`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const name = req.rawHeaders[i];
      if (name.toLowerCase() === 'host') continue;
      if (name.toLowerCase() === 'origin') continue;
      lines.push(`${name}: ${req.rawHeaders[i + 1]}`);
    }
    lines.push(`Host: ${target.host}`);
    upstream.write(lines.join('\r\n') + '\r\n\r\n');
    if (head.length) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  const close = () => {
    upstream.destroy();
    socket.destroy();
  };
  upstream.on('error', close);
  socket.on('error', close);
}

export interface StudioServerOptions {
  rootDir: string;
  port: number;
  devUrl?: string;
}

export interface StudioServerHandle {
  url: string;
  port: number;
  close: () => Promise<void>;
}

function injectBridgeIntoHtml(html: string, proxyMode = false): string {
  let out = html;
  if (proxyMode) {
    // Rewrite root-absolute href="/..." and src="/..." so assets resolve through /proxy/
    out = out.replace(
      /(\b(?:src|href|action)=["'])\/(?!\/|proxy\/|__vibestudio\/)/gi,
      '$1/proxy/',
    );
  }
  const tag = `\n<script src="/__vibestudio/bridge.js" data-vibestudio-internal="true"></script>\n`;
  if (/<\/body>/i.test(out)) {
    return out.replace(/<\/body>/i, `${tag}</body>`);
  }
  if (/<\/html>/i.test(out)) {
    return out.replace(/<\/html>/i, `${tag}</html>`);
  }
  return out + tag;
}

function listNearbyProjects(currentRoot: string): Array<{ name: string; path: string }> {
  const parent = path.dirname(path.resolve(currentRoot));
  const out: Array<{ name: string; path: string }> = [];
  try {
    for (const entry of fs.readdirSync(parent, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const full = path.join(parent, entry.name);
      // Include directories that look like web/video projects
      if (
        fs.existsSync(path.join(full, 'index.html')) ||
        fs.existsSync(path.join(full, 'package.json')) ||
        fs.existsSync(path.join(full, 'edl.json')) ||
        fs.existsSync(path.join(full, 'film', 'edl.json')) ||
        fs.existsSync(path.join(full, 'film', 'index.html'))
      ) {
        out.push({ name: entry.name, path: full });
        if (fs.existsSync(path.join(full, 'film', 'edl.json'))) {
          out.push({ name: `${entry.name}/film`, path: path.join(full, 'film') });
        }
      }
    }
  } catch {
    // ignore
  }
  return out.slice(0, 30);
}

export async function startStudioServer(options: StudioServerOptions): Promise<StudioServerHandle> {
  let activeRootDir = path.resolve(options.rootDir);
  let activeDevUrl = options.devUrl ? trimTrailingSlashes(options.devUrl) : undefined;
  const port = options.port;
  const studioUrl = `http://127.0.0.1:${port}`;

  const app = express();
  app.disable('x-powered-by');
  // Security: only VibeStudio's own page (or the Vite dev UI) may talk to this server.
  // Blocks other websites in the user's browser (CSRF) and DNS-rebinding attacks.
  app.use((req, res, next) => {
    if (!isLoopbackHost(req.headers.host)) {
      res.status(403).send('VibeStudio only accepts requests addressed to localhost.');
      return;
    }
    if (!isAllowedOrigin(req.headers.origin, req.headers.host)) {
      res.status(403).json({ error: 'Cross-origin request blocked by VibeStudio.' });
      return;
    }
    next();
  });
  app.use(
    cors({
      origin: (origin, cb) => cb(null, origin ? isAllowedOrigin(origin, undefined) : true),
    }),
  );
  app.use(express.json({ limit: '30mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    if (!isLoopbackHost(req.headers.host) || !isAllowedOrigin(req.headers.origin, req.headers.host)) {
      socket.destroy();
      return;
    }
    const reqPath = (req.url || '/').split('?')[0];
    if (reqPath === '/ws') {
      wss.handleUpgrade(req, socket, head, (client) => wss.emit('connection', client, req));
      return;
    }
    // Everything else (e.g. Vite / Next.js HMR sockets) tunnels to the live dev server.
    if (activeDevUrl) {
      tunnelUpgradeToDevServer(activeDevUrl, req, socket, head);
      return;
    }
    socket.destroy();
  });

  const broadcast = (event: StudioWsEvent) => {
    const raw = JSON.stringify(event);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(raw);
      }
    }
  };

  const syncSessionFile = () => {
    writeActiveSession({
      rootDir: activeRootDir,
      studioUrl,
      port,
      devUrl: activeDevUrl,
      updatedAt: new Date().toISOString(),
    });
    recordRecentProject(activeRootDir, activeDevUrl);
  };
  syncSessionFile();

  // Dynamic file upload into active project assets/vibestudio/
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = path.join(activeRootDir, 'assets', 'vibestudio');
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, file, cb) => {
      const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      cb(null, `${Date.now()}_${safe}`);
    },
  });
  const upload = multer({ storage, limits: { fileSize: 500 * 1024 * 1024 } });

  // 1. Bridge script endpoint
  app.get('/__vibestudio/bridge.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(getBridgeScript());
  });

  // 2. Health & project API
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, version: '0.1.0', rootDir: activeRootDir, devUrl: activeDevUrl, studioUrl });
  });

  app.get('/api/project', (_req, res) => {
    const project = detectProject(activeRootDir, studioUrl, activeDevUrl);
    res.json({
      project,
      nearbyProjects: listNearbyProjects(activeRootDir),
    });
  });

  app.post('/api/project/switch', (req, res) => {
    const { rootDir, devUrl } = req.body || {};
    // Check both inputs before changing anything, so a refused request leaves the session as it was.
    let nextRoot = activeRootDir;
    if (typeof rootDir === 'string' && rootDir.trim()) {
      const candidate = path.resolve(rootDir.trim());
      if (!fs.existsSync(candidate) || !fs.statSync(candidate).isDirectory()) {
        res.status(400).json({ error: `Directory does not exist: ${candidate}` });
        return;
      }
      nextRoot = candidate;
    }
    let nextDevUrl = activeDevUrl;
    if (devUrl !== undefined) {
      if (typeof devUrl === 'string' && devUrl.trim()) {
        const checked = safeDevUrl(devUrl.trim(), port);
        if (!checked) {
          res.status(400).json({
            error: 'The dev server must run on this computer (localhost or 127.0.0.1) and on a different port than VibeStudio.',
          });
          return;
        }
        nextDevUrl = checked;
      } else {
        nextDevUrl = undefined;
      }
    }
    activeRootDir = nextRoot;
    activeDevUrl = nextDevUrl;
    syncSessionFile();
    const project = detectProject(activeRootDir, studioUrl, activeDevUrl);
    broadcast({ type: 'project:changed', payload: project });
    res.json({ project, nearbyProjects: listNearbyProjects(activeRootDir) });
  });

  // 3. Upload media files directly into the project bin
  app.post('/api/media/upload', upload.single('file'), (req, res) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }
    const rel = path.relative(activeRootDir, file.path).replace(/\\/g, '/');
    const ext = path.extname(file.originalname).toLowerCase();
    const kind = ['.mp4', '.webm', '.mov', '.mkv'].includes(ext)
      ? 'video'
      : ['.wav', '.mp3', '.ogg', '.m4a', '.aac', '.flac'].includes(ext)
        ? 'audio'
        : 'image';
    res.json({
      asset: {
        id: `asset_${Date.now().toString(36)}`,
        name: file.originalname,
        relativePath: rel,
        url: `/media/${rel.split('/').map(encodeURIComponent).join('/')}`,
        kind,
        sizeBytes: file.size,
        ext,
      },
    });
  });

  // 4. Visual edits (Figma Web Studio) & Hybrid Direct Code Sync
  app.get('/api/edits', (_req, res) => {
    res.json({ edits: loadVisualEdits(activeRootDir) });
  });

  app.put('/api/edits', (req, res) => {
    const edits = Array.isArray(req.body?.edits) ? (req.body.edits as VisualEdit[]) : [];
    saveVisualEdits(activeRootDir, edits);
    broadcast({ type: 'edits:updated', payload: edits });
    res.json({ ok: true, edits });
  });

  app.post('/api/edits/sync', (req, res) => {
    const edits = Array.isArray(req.body?.edits)
      ? (req.body.edits as VisualEdit[])
      : loadVisualEdits(activeRootDir);
    const result = syncVisualEditsToCode(activeRootDir, edits);
    const updated = loadVisualEdits(activeRootDir);
    broadcast({ type: 'edits:updated', payload: updated });
    res.json({ result, edits: updated });
  });

  // 5. Video & Audio Timeline (Premiere NLE Studio)
  app.get('/api/timeline', (_req, res) => {
    const info = detectProject(activeRootDir, studioUrl, activeDevUrl);
    const timeline = loadTimelineProject(activeRootDir, info.mediaFiles);
    res.json({ timeline });
  });

  app.put('/api/timeline', (req, res) => {
    const timeline = req.body?.timeline as TimelineProject | undefined;
    if (!timeline || !Array.isArray(timeline.tracks) || !Array.isArray(timeline.clips)) {
      res.status(400).json({ error: 'Invalid timeline payload' });
      return;
    }
    const saved = saveTimelineState(activeRootDir, timeline);
    broadcast({ type: 'timeline:updated', payload: saved });
    res.json({ ok: true, timeline: saved });
  });

  app.post('/api/timeline/sync', (req, res) => {
    const timeline = req.body?.timeline as TimelineProject | undefined;
    const info = detectProject(activeRootDir, studioUrl, activeDevUrl);
    const current = timeline || loadTimelineProject(activeRootDir, info.mediaFiles);
    const result = syncTimelineToProject(activeRootDir, current);
    const refreshed = loadTimelineProject(activeRootDir, info.mediaFiles);
    broadcast({ type: 'timeline:updated', payload: refreshed });
    res.json({ result, timeline: refreshed });
  });

  app.get('/api/timeline/ffmpeg', (_req, res) => {
    const info = detectProject(activeRootDir, studioUrl, activeDevUrl);
    const timeline = loadTimelineProject(activeRootDir, info.mediaFiles);
    res.json({ command: generateFfmpegExportScript(timeline) });
  });

  // 6. One-Click "Show My Agent" Feedback Queue & Captures
  app.get('/api/feedback', (req, res) => {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : undefined;
    let items = loadFeedbackPackets(activeRootDir);
    if (statusFilter && statusFilter !== 'all') {
      items = items.filter((f) => f.status === statusFilter);
    }
    res.json({ feedback: items });
  });

  app.post('/api/feedback', (req, res) => {
    try {
      const packet = createFeedbackPacket(activeRootDir, req.body || {});
      broadcast({ type: 'feedback:created', payload: packet });
      res.status(201).json({ packet });
    } catch (err) {
      res.status(400).json({ error: redactSecrets(String(err)) });
    }
  });

  app.patch('/api/feedback/:id', (req, res) => {
    const { status, summary, resolvedBy, filesChanged } = req.body || {};
    const updated = updateFeedbackStatus(
      activeRootDir,
      req.params.id,
      status || 'resolved',
      summary ? { summary, resolvedBy, filesChanged } : undefined,
    );
    if (!updated) {
      res.status(404).json({ error: 'Feedback packet not found' });
      return;
    }
    broadcast({ type: 'feedback:updated', payload: updated });
    res.json({ packet: updated });
  });

  app.delete('/api/feedback/:id', (req, res) => {
    const removed = deleteFeedbackPacket(activeRootDir, req.params.id);
    if (!removed) {
      res.status(404).json({ error: 'Feedback packet not found' });
      return;
    }
    broadcast({ type: 'feedback:deleted', payload: { id: req.params.id } });
    res.json({ ok: true });
  });

  app.get('/api/captures/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename);
    const filePath = path.join(getCapturesDir(activeRootDir), safeName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Capture not found' });
      return;
    }
    res.sendFile(filePath, { dotfiles: 'allow' });
  });

  // 7. Live agent -> studio UI commands (highlight element / seek video)
  app.post('/api/studio/highlight', (req, res) => {
    const { selector, timecodeSec, message } = req.body || {};
    if (selector) {
      broadcast({ type: 'studio:highlight', payload: { selector, message } });
    }
    if (typeof timecodeSec === 'number') {
      broadcast({ type: 'studio:seek', payload: { timecodeSec, message } });
    }
    res.json({ ok: true });
  });

  // 7b. Agent activity: every MCP tool call is reported here. It drives the status pill
  // (latest entry) and the activity log in the Inbox (saved per project, newest first).
  const cleanText = (value: unknown, max: number): string | undefined => {
    if (typeof value !== 'string') return undefined;
    // Letters, numbers, spaces and common punctuation only: no markup, no control characters.
    const text = value.replace(/[^\p{L}\p{N} .,:;!?'"#()\[\]\/_*+=@&%-]/gu, '').replace(/\s+/g, ' ').trim();
    return text ? text.slice(0, max) : undefined;
  };
  app.get('/api/agent/activity', (_req, res) => {
    const log = loadAgentLog(activeRootDir);
    res.json({ activity: log[0] ?? null, log: log.slice(0, 100) });
  });
  app.post('/api/agent/activity', (req, res) => {
    const { tool, client, target, feedbackId } = req.body || {};
    if (typeof tool !== 'string' || !/^vibestudio_[a-z_]{1,48}$/.test(tool)) {
      res.status(400).json({ error: 'Unknown tool name.' });
      return;
    }
    const entry = appendAgentLog(activeRootDir, {
      tool,
      client: cleanText(client, 40)?.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || undefined,
      target: cleanText(target, 120),
      feedbackId: typeof feedbackId === 'string' && /^fb_[a-z0-9_]{1,40}$/.test(feedbackId) ? feedbackId : undefined,
    });
    broadcast({ type: 'agent:activity', payload: entry });
    res.json({ ok: true, entry });
  });
  app.delete('/api/agent/activity', (_req, res) => {
    clearAgentLog(activeRootDir);
    broadcast({ type: 'agent:log-cleared', payload: null });
    res.json({ ok: true });
  });

  // 7c. Before/after review: the studio uploads its capture of the fixed page,
  // then the user approves the fix or reopens it with a reason for the agent.
  app.post('/api/feedback/:id/after', (req, res) => {
    const { dataUrl, viewport } = req.body || {};
    const w = Number(viewport?.width);
    const h = Number(viewport?.height);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1 || w > 10000 || h > 10000) {
      res.status(400).json({ error: 'Send the viewport the after shot was taken at.' });
      return;
    }
    const result = setAfterShot(activeRootDir, req.params.id, dataUrl, {
      width: Math.round(w),
      height: Math.round(h),
      preset: cleanText(viewport?.preset, 40) || 'Custom',
    });
    if (result === null) {
      res.status(404).json({ error: 'Feedback packet not found' });
      return;
    }
    if (result === 'invalid') {
      res.status(400).json({ error: 'The after shot must be a PNG, JPEG or WebP image under 15 MB.' });
      return;
    }
    broadcast({ type: 'feedback:updated', payload: result });
    res.json({ packet: result });
  });
  app.post('/api/feedback/:id/review', (req, res) => {
    const { verdict, note } = req.body || {};
    if (verdict !== 'approved' && verdict !== 'reopened') {
      res.status(400).json({ error: 'Verdict must be "approved" or "reopened".' });
      return;
    }
    if (verdict === 'reopened' && !(typeof note === 'string' && note.trim())) {
      res.status(400).json({ error: 'Say what is still wrong, so your agent knows what to fix.' });
      return;
    }
    const updated = reviewFeedback(activeRootDir, req.params.id, verdict, typeof note === 'string' ? note : undefined);
    if (!updated) {
      res.status(404).json({ error: 'Feedback packet not found' });
      return;
    }
    broadcast({ type: 'feedback:updated', payload: updated });
    res.json({ packet: updated });
  });

  // 8. Universal Multi-Agent Setup API
  app.get('/api/agents/status', (_req, res) => {
    res.json({
      clients: getAgentStatuses(),
      genericMcpJson: getGenericMcpSnippet(),
    });
  });

  app.post('/api/agents/setup', (req, res) => {
    const { clients, allDetected = true, dryRun = false } = req.body || {};
    const results = runAgentSetup({ clients, allDetected, dryRun });
    res.json({
      results,
      clients: getAgentStatuses(),
    });
  });

  // 8b. Visual Folder Browser, Native OS Picker, Recent Projects & Live Localhost Server Scanner
  app.get('/api/fs/browse', (req, res) => {
    const dir = typeof req.query.dir === 'string' ? req.query.dir : undefined;
    res.json(browseDirectory(dir));
  });

  app.get('/api/fs/recent', (_req, res) => {
    res.json({ recent: loadRecentProjects() });
  });

  app.post('/api/fs/pick-folder', async (req, res) => {
    const initialDir = typeof req.body?.initialDir === 'string' ? req.body.initialDir : activeRootDir;
    const picked = await openNativeFolderPicker(initialDir);
    res.json({ path: picked });
  });

  app.get('/api/fs/running-servers', async (_req, res) => {
    const servers = await scanRunningDevServers(port);
    res.json({ servers });
  });

  // 8c. Upgrade Marketplace (Fontsource, Iconify, Brand DESIGN.md, Tweakcn, React Bits, shadcn, CSS Effects)
  app.get('/api/market/brands', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const items = loadBrandDesignSystems(q);
    res.json({ total: items.length, items });
  });

  app.get('/api/market/brands/:id', (req, res) => {
    const detail = getBrandDesignMdContent(req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Brand design system not found' });
      return;
    }
    res.json(detail);
  });

  app.get('/api/market/fonts', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const variableOnly = req.query.variable === 'true';
    const limit = req.query.limit ? Number(req.query.limit) : 36;
    const result = await searchFontsourceFonts({ query: q, category, variableOnly, limit });
    res.json(result);
  });

  app.get('/api/market/themes', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const items = await loadTweakcnThemes(q);
    res.json({ total: items.length, items });
  });

  app.get('/api/market/icons', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : 'sparkles';
    const prefix = typeof req.query.prefix === 'string' ? req.query.prefix : 'all';
    const limit = req.query.limit ? Number(req.query.limit) : 42;
    const items = await searchIconifyIcons({ query: q, prefix, limit });
    res.json({ total: items.length, items });
  });

  app.get('/api/market/icon-svg', async (req, res) => {
    const prefix = typeof req.query.prefix === 'string' ? req.query.prefix : '';
    const name = typeof req.query.name === 'string' ? req.query.name : '';
    const color = typeof req.query.color === 'string' ? req.query.color : '';
    if (!prefix || !name) {
      res.status(400).json({ error: 'Missing prefix or name' });
      return;
    }
    try {
      const target = `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg${color ? `?color=${encodeURIComponent(color)}` : ''}`;
      const upstream = await fetch(target, { signal: AbortSignal.timeout(6000) });
      const svg = await upstream.text();
      res.json({ svg });
    } catch (err) {
      res.status(502).json({ error: redactSecrets(String(err)) });
    }
  });

  app.get('/api/market/components', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const store = typeof req.query.store === 'string' ? req.query.store : 'all';
    const items = await loadComponentRegistries({ query: q, store });
    res.json({ total: items.length, items });
  });

  app.get('/api/market/effects', (_req, res) => {
    res.json({ items: getLiveCssEffects() });
  });

  app.get('/api/market/stores', (_req, res) => {
    res.json({ items: getExternalWebStores() });
  });

  app.get('/api/market/prompts', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const items = getStorePrompts(q, category);
    res.json({ total: items.length, items });
  });

  app.get('/api/market/skills', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const items = getDesignSkillsCatalog(q);
    res.json({ total: items.length, items });
  });

  app.get('/api/market/specialists', (_req, res) => {
    const items = getSpecialistLibraries();
    res.json({ total: items.length, items });
  });

  app.get('/api/market/blueprints', (_req, res) => {
    const items = getSectionBlueprints();
    res.json({ total: items.length, items });
  });

  app.get('/api/market/backgrounds', (_req, res) => {
    const items = getGenerativeBackgrounds();
    res.json({ total: items.length, items });
  });

  app.get('/api/market/audio-sfx', (_req, res) => {
    res.json({
      items: getMicroAudioPresets(),
      libraries: getExternalAudioLibraries(),
    });
  });

  // 8d. Built-in Free Open-Source AI Co-Pilot & Free Image Studio (OmniRoute + Pollinations + Ollama + OpenRouter)
  // Extensible store catalog (built-ins + user items, sources, ratings)
  const fail = (res: express.Response, err: unknown, code = 400) =>
    res.status(code).json({ error: redactSecrets(err instanceof Error ? err.message : String(err)) });
  app.get('/api/store/catalog', (_req, res) => {
    res.json({
      builtins: getBuiltinCatalog(),
      user: loadUserCatalog(),
      verified: getVerifiedSources(),
      githubTokenConfigured: listSecretStatuses().some((x) => x.provider === 'github' && x.configured),
    });
  });
  app.post('/api/store/items', (req, res) => {
    try {
      res.json(upsertItem({ ...(req.body || {}), id: undefined }));
    } catch (err) {
      fail(res, err);
    }
  });
  app.put('/api/store/items/:id', (req, res) => {
    try {
      res.json(upsertItem({ ...(req.body || {}), id: req.params.id }));
    } catch (err) {
      fail(res, err);
    }
  });
  app.delete('/api/store/items/:id', (req, res) => {
    res.json({ catalog: deleteItem(req.params.id) });
  });
  app.put('/api/store/ratings/:id', (req, res) => {
    try {
      res.json({ catalog: rateItem(req.params.id, Number((req.body || {}).stars)) });
    } catch (err) {
      fail(res, err);
    }
  });
  app.put('/api/store/collections', (req, res) => {
    const list = (req.body || {}).collections;
    res.json({ catalog: setCollections(Array.isArray(list) ? list : []) });
  });
  app.post('/api/store/sources', async (req, res) => {
    try {
      const { url, importAs } = req.body || {};
      if (typeof url !== 'string') throw new Error('Send { "url": "https://github.com/owner/repo" }');
      res.json(await addGithubSource(url, importAs));
    } catch (err) {
      fail(res, err);
    }
  });
  app.post('/api/store/sources/:id/sync', async (req, res) => {
    try {
      res.json(await syncSource(req.params.id));
    } catch (err) {
      fail(res, err, 502);
    }
  });
  app.delete('/api/store/sources/:id', (req, res) => {
    res.json({ catalog: removeSource(req.params.id, req.query.keepItems === '1') });
  });
  // Open-source catalog compiled from the Gemini research doc (read-only, shipped with the build)
  let researchCache: unknown = null;
  app.get('/api/store/research', (_req, res) => {
    if (!researchCache) {
      const here = path.dirname(fileURLToPath(import.meta.url));
      for (const p of [path.join(here, 'data', 'research-catalog.json'), path.join(here, '..', '..', 'src', 'server', 'data', 'research-catalog.json')]) {
        if (fs.existsSync(p)) {
          researchCache = JSON.parse(fs.readFileSync(p, 'utf8'));
          break;
        }
      }
    }
    if (!researchCache) {
      res.status(404).json({ error: 'Catalog not found' });
      return;
    }
    res.json(researchCache);
  });
  app.get('/api/store/export', (_req, res) => {
    res.setHeader('Content-Disposition', 'attachment; filename="vibestudio-catalog.json"');
    res.json(exportBundle());
  });
  app.post('/api/store/import', (req, res) => {
    try {
      res.json(importBundle(req.body));
    } catch (err) {
      fail(res, err);
    }
  });

  // BYOK key vault — write-only. Responses carry masked hints, never key values.
  const noStore = (res: express.Response) => res.setHeader('Cache-Control', 'no-store');
  // Copy a public page from its link into the project (static snapshot + design tokens)
  app.post('/api/clone', async (req, res) => {
    const url = typeof req.body?.url === 'string' ? req.body.url : '';
    if (!url.trim()) {
      res.status(400).json({ error: 'Paste a link to copy' });
      return;
    }
    try {
      const result = await cloneSite(url, activeRootDir);
      res.json(result);
    } catch (err) {
      const status = err instanceof CloneError ? 400 : 500;
      res.status(status).json({ error: err instanceof CloneError ? err.message : redactSecrets(String(err)) });
    }
  });

  // Ready-to-run app templates (CRM etc.): list, preview, copy into the project
  app.get('/api/templates', (_req, res) => {
    res.json({ templates: APP_TEMPLATES.map(({ file: _f, ...t }) => ({ ...t, previewPath: `/api/templates/${t.id}/preview` })) });
  });
  app.get('/api/templates/:id/preview', (req, res) => {
    const html = readAppTemplate(req.params.id);
    if (html === null) {
      res.status(404).send('Template not found');
      return;
    }
    res.type('html').send(html);
  });
  app.post('/api/templates/:id/install', (req, res) => {
    if (!APP_TEMPLATES.some((t) => t.id === req.params.id)) {
      res.status(404).json({ error: 'Template not found' });
      return;
    }
    try {
      const out = installAppTemplate(req.params.id, activeRootDir);
      res.json({ ...out, previewPath: `/preview/${out.relFolder}/index.html` });
    } catch (err) {
      res.status(500).json({ error: redactSecrets(String(err)) });
    }
  });

  app.get('/api/secrets', (_req, res) => {
    noStore(res);
    res.json({ secrets: listSecretStatuses() });
  });
  app.put('/api/secrets/:provider', (req, res) => {
    noStore(res);
    const { provider } = req.params;
    const value = (req.body as { value?: unknown })?.value;
    if (!isSecretProvider(provider)) {
      res.status(400).json({ error: 'Unknown provider' });
      return;
    }
    if (typeof value !== 'string') {
      res.status(400).json({ error: 'Send { "value": "<your key>" }' });
      return;
    }
    try {
      res.json({ secret: setSecret(provider, value) });
    } catch (err) {
      res.status(400).json({ error: redactSecrets(err instanceof Error ? err.message : String(err)) });
    }
  });
  app.delete('/api/secrets/:provider', (req, res) => {
    noStore(res);
    if (!isSecretProvider(req.params.provider)) {
      res.status(400).json({ error: 'Unknown provider' });
      return;
    }
    res.json({ secret: deleteSecret(req.params.provider) });
  });

  app.get('/api/ai/status', async (_req, res) => {
    try {
      res.json(await getAiStatus(activeRootDir));
    } catch (err) {
      res.status(500).json({ error: redactSecrets(String(err)) });
    }
  });

  app.put('/api/ai/settings', async (req, res) => {
    try {
      const settings = saveAiSettings(req.body || {});
      const status = await getAiStatus(activeRootDir);
      res.json({ settings, status });
    } catch (err) {
      res.status(400).json({ error: redactSecrets(String(err)) });
    }
  });

  app.post('/api/ai/omniroute/start', async (_req, res) => {
    try {
      const result = await startOmniRouteGateway();
      res.json(result);
    } catch (err) {
      res.status(500).json({ ok: false, online: false, message: redactSecrets(String(err)) });
    }
  });

  app.post('/api/ai/chat', async (req, res) => {
    try {
      const result = await runAiChat(req.body || {});
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: redactSecrets(String(err)) });
    }
  });

  app.post('/api/ai/image', async (req, res) => {
    try {
      const image = await generateFreeImage(activeRootDir, req.body || {});
      res.json({ image });
    } catch (err) {
      if (err instanceof ImageRateLimitError) {
        res.setHeader('Retry-After', String(err.retryAfterSec));
        res.status(429).json({ error: err.message, retryAfter: err.retryAfterSec });
        return;
      }
      res.status(500).json({ error: redactSecrets(err instanceof Error ? err.message : String(err)) });
    }
  });

  // 9. Media streaming (supports HTTP Range requests for video/audio scrubbing!)
  app.use('/media', (req, res) => {
    const rel = decodeURIComponent(req.path.replace(/^\/+/, ''));
    const fullPath = resolveProjectFile(activeRootDir, rel);
    if (!fullPath) {
      res.status(404).send('Media file not found');
      return;
    }
    res.sendFile(fullPath, { dotfiles: 'allow' });
  });

  // 10. Local static project preview with bridge script injection
  app.use('/preview', (req, res) => {
    let rel = decodeURIComponent(req.path.replace(/^\/+/, ''));
    if (!rel) {
      const info = detectProject(activeRootDir, studioUrl, activeDevUrl);
      rel = info.entryHtml || 'index.html';
    }
    const fullPath = resolveProjectFile(activeRootDir, rel);
    if (!fullPath) {
      // Plain text: the path comes from the URL, so it must never be read as HTML.
      res.status(404).type('text/plain').set('X-Content-Type-Options', 'nosniff').send(`File not found in project: ${rel}`);
      return;
    }
    if (fullPath.toLowerCase().endsWith('.html')) {
      const html = fs.readFileSync(fullPath, 'utf8');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(injectBridgeIntoHtml(html, false));
      return;
    }
    res.sendFile(fullPath, { dotfiles: 'allow' });
  });

  // 11. Same-origin reverse proxy for live dev servers (Vite, Next.js, React, etc.)
  const forwardToDevServer = async (req: express.Request, res: express.Response, upstreamPath: string) => {
    if (!activeDevUrl) {
      res.status(400).send('No live dev URL configured. Set a URL in VibeStudio top bar.');
      return;
    }
    try {
      const headers: Record<string, string> = {};
      for (const [name, value] of Object.entries(req.headers)) {
        if (value === undefined) continue;
        const lower = name.toLowerCase();
        if (lower === 'host' || lower === 'origin' || lower === 'referer' || HOP_BY_HOP_HEADERS.has(lower)) continue;
        if (lower === 'accept-encoding') continue; // let fetch negotiate & decompress
        headers[lower] = Array.isArray(value) ? value.join(', ') : value;
      }
      const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
      let body: RequestInit['body'];
      if (hasBody) {
        // express.json() may already have consumed a JSON body; otherwise stream the raw request.
        body = req.body && typeof req.body === 'object' && Object.keys(req.body).length && req.is('application/json')
          ? JSON.stringify(req.body)
          : (Readable.toWeb(req) as unknown as RequestInit['body']);
      }
      const upstream = await fetch(`${activeDevUrl}${upstreamPath}`, {
        method: req.method,
        headers,
        body,
        redirect: 'manual',
        ...(body && typeof body !== 'string' ? { duplex: 'half' } : {}),
      } as RequestInit);

      res.status(upstream.status);
      upstream.headers.forEach((value, name) => {
        const lower = name.toLowerCase();
        if (HOP_BY_HOP_HEADERS.has(lower) || lower === 'set-cookie') return;
        if (lower === 'location' && value.startsWith(activeDevUrl!)) {
          res.setHeader('location', `/proxy${value.slice(activeDevUrl!.length) || '/'}`);
          return;
        }
        res.setHeader(name, value);
      });
      const cookies = upstream.headers.getSetCookie?.() ?? [];
      if (cookies.length) res.setHeader('set-cookie', cookies);
      res.setHeader('Cache-Control', 'no-store');

      const contentType = upstream.headers.get('content-type') || '';
      if (contentType.includes('text/html')) {
        res.send(injectBridgeIntoHtml(await upstream.text(), true));
        return;
      }
      res.send(Buffer.from(await upstream.arrayBuffer()));
    } catch (err) {
      if (!res.headersSent)
        res
          .status(502)
          .type('text/plain')
          .set('X-Content-Type-Options', 'nosniff')
          .send(`VibeStudio could not reach ${activeDevUrl}: ${redactSecrets(String(err))}`);
    }
  };
  app.use('/proxy', (req, res) => forwardToDevServer(req, res, req.url));

  // Serves a file from the static project (used when a previewed page asks for "/style.css").
  const sendProjectFile = (res: express.Response, rel: string): boolean => {
    const fullPath = resolveProjectFile(activeRootDir, rel);
    if (!fullPath) return false;
    if (fullPath.toLowerCase().endsWith('.html')) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(injectBridgeIntoHtml(fs.readFileSync(fullPath, 'utf8'), false));
      return true;
    }
    res.sendFile(fullPath, { dotfiles: 'allow' });
    return true;
  };

  // 12. Serve built React Studio UI
  const here = path.dirname(fileURLToPath(import.meta.url));
  const webDist = path.resolve(here, '..', 'web');
  const studioIndex = path.join(webDist, 'index.html');
  if (fs.existsSync(webDist)) {
    app.use(express.static(webDist, { dotfiles: 'allow', index: false }));
  }
  const sendStudio = (res: express.Response) => {
    if (fs.existsSync(studioIndex)) res.sendFile(studioIndex, { dotfiles: 'allow' });
    else res.status(404).send('Studio web UI not built yet. Run `npm run build`.');
  };
  const STUDIO_ROUTE = /^\/(?:api|preview|proxy|media|__vibestudio|ws)(?:\/|$)/;

  // 13. Catch-all: the studio shell lives at "/", but previewed pages also request root-absolute
  // URLs ("/@vite/client", "/src/main.tsx", "/_next/...", "/style.css") that must reach the project.
  app.use((req, res) => {
    const reqPath = req.path;
    if (STUDIO_ROUTE.test(reqPath)) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    const isStudioShell =
      (reqPath === '/' || reqPath === '/index.html') && req.headers['sec-fetch-dest'] !== 'iframe' &&
      !String(req.headers.referer || '').match(/\/(?:proxy|preview)\//);
    if (isStudioShell && req.method === 'GET') {
      sendStudio(res);
      return;
    }
    if (activeDevUrl) {
      void forwardToDevServer(req, res, req.url);
      return;
    }
    if (req.method === 'GET' && sendProjectFile(res, decodeURIComponent(reqPath.replace(/^\/+/, '')))) return;
    if (req.method === 'GET' && req.accepts('html') && !req.headers.referer) {
      sendStudio(res);
      return;
    }
    res.status(404).send('Not found');
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve());
  });

  return {
    url: studioUrl,
    port,
    close: () =>
      new Promise<void>((resolve) => {
        wss.close();
        server.close(() => resolve());
      }),
  };
}
