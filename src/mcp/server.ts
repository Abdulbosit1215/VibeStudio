import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { loadVisualEdits } from '../server/code-sync.js';
import {
  getCapturesDir,
  loadFeedbackPackets,
  readActiveSession,
  updateFeedbackStatus,
} from '../server/feedback-store.js';
import { detectProject } from '../server/project-detector.js';
import { loadTimelineProject, saveTimelineState } from '../server/timeline-io.js';
import { startStudioServer } from '../server/index.js';
import type { TimelineClip } from '../shared/types.js';
import { COMPONENT_IDS, HEX_COLOR, picksMenu, picksSpec } from '../shared/components.js';
import { getComponentsHtmlPath, loadPicks, requestPicks, savePicks } from '../server/picks-store.js';
import {
  getUiCapability,
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from '@modelcontextprotocol/ext-apps/server';

function resolveProjectRoot(explicitDir?: string): { rootDir: string; studioUrl?: string } {
  if (explicitDir && fs.existsSync(explicitDir)) {
    const active = readActiveSession();
    return {
      rootDir: path.resolve(explicitDir),
      studioUrl: active?.rootDir === path.resolve(explicitDir) ? active.studioUrl : undefined,
    };
  }
  const active = readActiveSession();
  if (active && fs.existsSync(active.rootDir)) {
    return { rootDir: active.rootDir, studioUrl: active.studioUrl };
  }
  return { rootDir: process.cwd() };
}

async function notifyStudioServer(
  studioUrl: string | undefined,
  endpoint: string,
  method: 'POST' | 'PATCH' | 'PUT',
  body: unknown,
): Promise<boolean> {
  if (!studioUrl) return false;
  try {
    const res = await fetch(`${studioUrl}${endpoint}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(1500),
    });
    return res.ok;
  } catch {
    // Studio server may not be running; disk state is authoritative
    return false;
  }
}

// Behaviour hints for clients (MCP tool annotations). Hints only, not a security boundary.
const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const;

/** The package version, read from package.json (two levels up from both src/mcp and dist/mcp). */
function packageVersion(): string {
  try {
    const pkgPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'package.json');
    return JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

/**
 * The screenshot path stored in a feedback packet, only if it is an image inside this project's
 * captures folder. feedback.json is a plain file anyone can edit, so a path such as ~/.ssh/id_rsa
 * must never be read and handed to the agent.
 */
function captureFile(rootDir: string, stored: string | undefined): string | null {
  if (!stored || !/\.(png|jpe?g)$/i.test(stored)) return null;
  try {
    const dir = fs.realpathSync(getCapturesDir(rootDir));
    const file = fs.realpathSync(path.resolve(dir, stored));
    const rel = path.relative(dir, file);
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
    return fs.statSync(file).isFile() ? file : null;
  } catch {
    return null;
  }
}

/**
 * What a tool call was about, in a few words, for the studio's activity log: the note's
 * title for feedback tools, the selector or timecode it pointed at, the clip it changed.
 */
function describeCall(rootDir: string, args: unknown): { target?: string; feedbackId?: string } {
  if (!args || typeof args !== 'object') return {};
  const a = args as Record<string, unknown>;
  if (typeof a.id === 'string') {
    const packet = loadFeedbackPackets(rootDir).find((f) => f.id === a.id);
    return { feedbackId: a.id, target: packet?.title };
  }
  if (typeof a.selector === 'string') return { target: a.selector };
  if (typeof a.timecodeSec === 'number') return { target: `${a.timecodeSec.toFixed(1)} s` };
  if (typeof a.clipId === 'string') return { target: a.clipId };
  if (typeof a.projectDir === 'string') return { target: path.basename(a.projectDir) };
  return {};
}

export async function runMcpServer(defaultProjectDir?: string): Promise<void> {
  let embeddedStudioUrl: string | undefined;

  const server = new McpServer({
    name: 'vibestudio',
    version: packageVersion(),
  });

  // Tell the studio which tool the agent just called, for the status pill in its top bar.
  // Fire and forget: the tool answers at once whether or not a studio is running.
  const reportActivity = (tool: string, args: unknown) => {
    try {
      const { rootDir, studioUrl } = resolveProjectRoot(defaultProjectDir);
      const studio = studioUrl || embeddedStudioUrl;
      if (!studio) return;
      const client = server.server.getClientVersion();
      void notifyStudioServer(studio, '/api/agent/activity', 'POST', {
        tool,
        client: client?.title || client?.name,
        ...describeCall(rootDir, args),
      });
    } catch {
      // Reporting is a courtesy to the studio UI; it must never break a tool call.
    }
  };
  // Every tool, the picker's app tools included, is registered through registerTool.
  const registerTool = server.registerTool.bind(server);
  server.registerTool = ((name: string, config: unknown, callback: (...args: unknown[]) => unknown) =>
    registerTool(name, config as never, ((...args: unknown[]) => {
      const hasInputs = !!(config as { inputSchema?: unknown } | undefined)?.inputSchema;
      reportActivity(name, hasInputs ? args[0] : undefined);
      return callback(...args);
    }) as never)) as typeof server.registerTool;

  server.registerTool(
    'vibestudio_status',
    {
      title: 'VibeStudio status',
      description:
        'Returns a snapshot of the VibeStudio project: root folder, project name and type, studio URL (null when no studio is running), open and total feedback counts, staged visual edits, and timeline clip, track and duration counts. ' +
        'Call it first in a session to see whether a studio is running and whether there is work waiting. ' +
        'It returns counts only: use vibestudio_get_feedback to list feedback items and vibestudio_get_visual_edits for the edits themselves. ' +
        'openFeedbackCount includes items that are in_progress. Reads files only and changes nothing.',
      inputSchema: {
        projectDir: z
          .string()
          .optional()
          .describe('Absolute project folder. Defaults to the active VibeStudio session, then the MCP server working folder.'),
      },
      annotations: { title: 'VibeStudio status', ...READ_ONLY },
    },
    async ({ projectDir }) => {
      const { rootDir, studioUrl } = resolveProjectRoot(projectDir || defaultProjectDir);
      const effectiveUrl = studioUrl || embeddedStudioUrl || 'http://127.0.0.1:4177';
      const project = detectProject(rootDir, effectiveUrl);
      const feedback = loadFeedbackPackets(rootDir);
      const openFeedback = feedback.filter((f) => f.status !== 'resolved');
      const edits = loadVisualEdits(rootDir);
      const timeline = loadTimelineProject(rootDir, project.mediaFiles);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                rootDir: project.rootDir,
                projectName: project.name,
                projectType: project.type,
                studioUrl: studioUrl || embeddedStudioUrl || null,
                openFeedbackCount: openFeedback.length,
                totalFeedbackCount: feedback.length,
                stagedVisualEdits: edits.length,
                timelineClips: timeline.clips.length,
                timelineTracks: timeline.tracks.length,
                timelineDurationSec: timeline.duration,
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  server.registerTool(
    'vibestudio_open',
    {
      title: 'Open project in VibeStudio',
      description:
        'Opens a project folder in the VibeStudio studio and returns the studio URL to give the user. ' +
        'If a studio is already running on the port, it switches that studio to this project; otherwise it starts one inside this MCP process, which stops when the agent session ends. ' +
        'Skip this when vibestudio_status already shows a studioUrl for the same project. ' +
        'Pass devUrl to preview a running dev server; leave it out for plain static files, which also clears any dev URL left from the project the studio showed before. ' +
        'It serves the studio on 127.0.0.1 only and never changes project files. Calling it again with the same folder and devUrl returns the same URL.',
      inputSchema: {
        projectDir: z
          .string()
          .describe('Absolute path to the project folder. Relative paths resolve against the MCP server folder, not your workspace.'),
        devUrl: z
          .string()
          .optional()
          .describe('URL of a dev server running on this computer, e.g. http://localhost:5173, on a different port than the studio. Leave out for plain static files; leaving it out also clears the previous dev URL.'),
        port: z.number().int().min(1024).max(65535).optional().describe('Studio HTTP port (default 4177).'),
      },
      annotations: {
        title: 'Open project in VibeStudio',
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ projectDir, devUrl, port = 4177 }) => {
      const resolved = path.resolve(projectDir);
      if (!fs.existsSync(resolved)) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Project directory not found: ${resolved}` }],
        };
      }

      // Check if VibeStudio is already running on that port
      const url = `http://127.0.0.1:${port}`;
      try {
        const res = await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(1000) });
        if (res.ok) {
          await fetch(`${url}/api/project/switch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            // An omitted devUrl means plain static files, so send '' to clear any dev URL
            // left over from the project this studio was showing before the switch.
            body: JSON.stringify({ rootDir: resolved, devUrl: devUrl ?? '' }),
          });
          embeddedStudioUrl = url;
          return {
            content: [
              {
                type: 'text',
                text: `VibeStudio switched to ${resolved}${devUrl ? ` (${devUrl})` : ''}.\nOpen in browser: ${url}`,
              },
            ],
          };
        }
      } catch {
        // Not running yet; start embedded server
      }

      const handle = await startStudioServer({ rootDir: resolved, port, devUrl });
      embeddedStudioUrl = handle.url;
      return {
        content: [
          {
            type: 'text',
            text: `VibeStudio started for ${resolved}${devUrl ? ` (${devUrl})` : ''}.\nOpen in browser: ${handle.url}`,
          },
        ],
      };
    },
  );

  server.registerTool(
    'vibestudio_get_feedback',
    {
      title: 'List VibeStudio feedback',
      description:
        'List the feedback the user marked (id, status, title, note, selector, timecode, screenshotPath). Use it to see what to work on, then read each item with vibestudio_get_feedback_detail before changing code: this list has no styles, source hint or screenshot.',
      inputSchema: {
        projectDir: z.string().optional().describe('Absolute project folder. Defaults to the active VibeStudio session.'),
        status: z
          .enum(['open', 'in_progress', 'resolved', 'all'])
          .optional()
          .default('open')
          .describe('Which items to list. Default "open"; use "all" to include in_progress and resolved items.'),
      },
      annotations: { title: 'List VibeStudio feedback', ...READ_ONLY },
    },
    async ({ projectDir, status }) => {
      const { rootDir } = resolveProjectRoot(projectDir || defaultProjectDir);
      let items = loadFeedbackPackets(rootDir);
      if (status !== 'all') {
        items = items.filter((f) => f.status === status);
      }
      const summary = items.map((f) => ({
        id: f.id,
        status: f.status,
        workspace: f.workspace,
        category: f.category,
        severity: f.severity,
        title: f.title,
        note: f.note,
        selector: f.element?.selector,
        timecode: f.videoContext?.formattedTimecode,
        screenshotPath: f.screenshotPath,
        editsCount: f.attachedEdits.length,
        createdAt: f.createdAt,
      }));
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ rootDir, count: summary.length, items: summary }, null, 2),
          },
        ],
      };
    },
  );

  server.registerTool(
    'vibestudio_get_feedback_detail',
    {
      title: 'Read one feedback item',
      description:
        'Everything about one feedback item: a ready-to-act brief (selector, source file hint, computed styles, before/after edits, viewport, video timecode), the raw packet, and the annotated screenshot. Call it before fixing each item and look at the screenshot.',
      inputSchema: {
        id: z.string().describe('Feedback item id from vibestudio_get_feedback, e.g. fb_...'),
        projectDir: z.string().optional().describe('Absolute project folder. Defaults to the active VibeStudio session.'),
      },
      annotations: { title: 'Read one feedback item', ...READ_ONLY },
    },
    async ({ id, projectDir }) => {
      const { rootDir } = resolveProjectRoot(projectDir || defaultProjectDir);
      const packet = loadFeedbackPackets(rootDir).find((f) => f.id === id);
      if (!packet) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Feedback packet "${id}" not found in ${rootDir}` }],
        };
      }

      const content: Array<
        { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string }
      > = [
        { type: 'text', text: packet.agentPrompt },
        { type: 'text', text: `\n--- RAW STRUCTURED PACKET ---\n${JSON.stringify(packet, null, 2)}` },
      ];

      const shot = captureFile(rootDir, packet.screenshotPath);
      if (shot) {
        const ext = path.extname(shot).toLowerCase();
        const mimeType = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
        const data = fs.readFileSync(shot).toString('base64');
        content.push({ type: 'image', data, mimeType });
      }

      return { content };
    },
  );

  server.registerTool(
    'vibestudio_resolve_feedback',
    {
      title: 'Resolve a feedback item',
      description:
        'Mark one feedback item resolved after its fix is saved in source; updates the studio live. Not before the fix exists, and not for items you could not fix (leave those open). Give each item its own specific one-line summary.',
      inputSchema: {
        id: z.string().describe('Feedback item id to resolve.'),
        summary: z
          .string()
          .describe('One specific line of what changed, e.g. "Headline capped at 17ch with text-wrap: balance". Not "fixed".'),
        filesChanged: z.array(z.string()).optional().describe('Project-relative paths of the files you changed.'),
        resolvedBy: z.string().optional().describe('Name of the coding agent (e.g. Antigravity, Claude Code, Codex).'),
        projectDir: z.string().optional().describe('Absolute project folder. Defaults to the active VibeStudio session.'),
      },
      annotations: {
        title: 'Resolve a feedback item',
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ id, summary, filesChanged, resolvedBy, projectDir }) => {
      const { rootDir, studioUrl } = resolveProjectRoot(projectDir || defaultProjectDir);
      const updated = updateFeedbackStatus(rootDir, id, 'resolved', {
        summary,
        resolvedBy,
        filesChanged,
      });
      if (!updated) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Feedback packet "${id}" not found.` }],
        };
      }
      await notifyStudioServer(studioUrl || embeddedStudioUrl, `/api/feedback/${encodeURIComponent(id)}`, 'PATCH', {
        status: 'resolved',
        summary,
        resolvedBy,
        filesChanged,
      });
      return {
        content: [{ type: 'text', text: `Resolved feedback ${id}: ${summary}` }],
      };
    },
  );

  server.registerTool(
    'vibestudio_get_visual_edits',
    {
      title: 'Read visual edits',
      description:
        'Style, text and CSS-variable tweaks the user made by hand in the studio (selector, mode, property, before, after). Use when they say they tweaked something or status shows stagedVisualEdits > 0. Fold each into the real source rule or token, not !important overrides; the last edit per selector+property wins.',
      inputSchema: {
        projectDir: z.string().optional().describe('Absolute project folder. Defaults to the active VibeStudio session.'),
      },
      annotations: { title: 'Read visual edits', ...READ_ONLY },
    },
    async ({ projectDir }) => {
      const { rootDir } = resolveProjectRoot(projectDir || defaultProjectDir);
      const edits = loadVisualEdits(rootDir);
      return {
        content: [{ type: 'text', text: JSON.stringify({ rootDir, count: edits.length, edits }, null, 2) }],
      };
    },
  );

  server.registerTool(
    'vibestudio_get_timeline',
    {
      title: 'Read the video timeline',
      description:
        'The full video timeline JSON: tracks, clips (id, trackId, kind, start, duration, text) and markers. Read it once before changing clips to get real ids. Large: do not repeat it, and skip it for web work.',
      inputSchema: {
        projectDir: z.string().optional().describe('Absolute project folder. Defaults to the active VibeStudio session.'),
      },
      annotations: { title: 'Read the video timeline', ...READ_ONLY },
    },
    async ({ projectDir }) => {
      const { rootDir, studioUrl } = resolveProjectRoot(projectDir || defaultProjectDir);
      const project = detectProject(rootDir, studioUrl || 'http://127.0.0.1:4177');
      const timeline = loadTimelineProject(rootDir, project.mediaFiles);
      return {
        content: [{ type: 'text', text: JSON.stringify(timeline, null, 2) }],
      };
    },
  );

  server.registerTool(
    'vibestudio_update_timeline_clip',
    {
      title: 'Change or add a timeline clip',
      description:
        'Change one timeline clip (only the fields you pass), or add one: an unknown clipId inserts a new clip, so check the reply says "Updated". When adding, pass trackId, kind, start and duration. trackId must exist (read vibestudio_get_timeline). Saves .vibestudio/timeline.json only, not edl.json.',
      inputSchema: {
        clipId: z.string().describe('Existing clip id to update, or a new id to insert a clip.'),
        trackId: z
          .string()
          .optional()
          .describe('Track id from vibestudio_get_timeline. New projects have track-v2, track-v1, track-t1 (titles), track-a1, track-a2, track-a3.'),
        name: z.string().optional().describe('Clip name shown in the studio.'),
        kind: z.enum(['video', 'image', 'audio', 'composition', 'text']).optional().describe('Clip type. Pass it when adding a clip.'),
        src: z.string().optional().describe('Project-relative path to the video, image or audio file.'),
        start: z.number().min(0).optional().describe('Timeline start time in seconds.'),
        duration: z.number().positive().optional().describe('Clip duration in seconds.'),
        mediaStart: z.number().min(0).optional().describe('Source media in-point in seconds.'),
        rate: z.number().positive().optional().describe('Playback speed: 1 is normal, 0.5 half speed, 1.5 faster.'),
        volume: z.number().min(0).max(2).optional().describe('Clip volume multiplier from 0 to 2 (1 is unchanged).'),
        text: z.string().optional().describe('Text content for text clips.'),
        projectDir: z.string().optional().describe('Absolute project folder. Defaults to the active VibeStudio session.'),
      },
      annotations: {
        title: 'Change or add a timeline clip',
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      const { rootDir, studioUrl } = resolveProjectRoot(args.projectDir || defaultProjectDir);
      const project = detectProject(rootDir, studioUrl || 'http://127.0.0.1:4177');
      const timeline = loadTimelineProject(rootDir, project.mediaFiles);

      if (args.trackId && !timeline.tracks.some((t) => t.id === args.trackId)) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Track "${args.trackId}" is not in this timeline. Valid track ids: ${timeline.tracks
                .map((t) => `${t.id} (${t.kind})`)
                .join(', ')}. Nothing was changed.`,
            },
          ],
        };
      }

      const idx = timeline.clips.findIndex((c) => c.id === args.clipId);
      if (idx >= 0) {
        const cur = timeline.clips[idx];
        timeline.clips[idx] = {
          ...cur,
          ...(args.trackId ? { trackId: args.trackId } : {}),
          ...(args.name ? { name: args.name } : {}),
          ...(args.kind ? { kind: args.kind } : {}),
          ...(args.src
            ? {
                src: args.src,
                url: `/media/${args.src.replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/')}`,
              }
            : {}),
          ...(args.start !== undefined ? { start: args.start } : {}),
          ...(args.duration !== undefined ? { duration: args.duration } : {}),
          ...(args.mediaStart !== undefined ? { mediaStart: args.mediaStart } : {}),
          ...(args.rate !== undefined ? { rate: args.rate } : {}),
          ...(args.volume !== undefined ? { volume: args.volume } : {}),
          ...(args.text !== undefined ? { text: args.text } : {}),
        };
      } else {
        const newClip: TimelineClip = {
          id: args.clipId,
          trackId: args.trackId || (args.kind === 'audio' ? 'track-a1' : 'track-v1'),
          name: args.name || args.clipId,
          kind: args.kind || 'text',
          src: args.src,
          url: args.src
            ? `/media/${args.src.replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/')}`
            : undefined,
          start: args.start ?? 0,
          duration: args.duration ?? 5,
          mediaStart: args.mediaStart ?? 0,
          rate: args.rate ?? 1,
          volume: args.volume ?? 1,
          fadeIn: 0,
          fadeOut: 0,
          opacity: 1,
          scale: 1,
          offsetX: 0,
          offsetY: 0,
          blendMode: 'normal',
          text: args.text,
        };
        timeline.clips.push(newClip);
      }

      timeline.dirty = true;
      const saved = saveTimelineState(rootDir, timeline);
      await notifyStudioServer(studioUrl || embeddedStudioUrl, '/api/timeline', 'PUT', {
        timeline: saved,
      });

      const verb = idx >= 0 ? 'Updated' : 'Added new';
      return {
        content: [
          {
            type: 'text',
            text: `${verb} clip "${args.clipId}" in the VibeStudio timeline (${saved.clips.length} total clips).${
              idx >= 0 ? '' : ' No clip had this id, so a new one was inserted.'
            }`,
          },
        ],
      };
    },
  );

  server.registerTool(
    'vibestudio_highlight_in_studio',
    {
      title: 'Point at something in the studio',
      description:
        'Show the user where to look in the open studio: select and scroll to a CSS selector, or move the video playhead, with an optional toast. Needs a running studio (else call vibestudio_open). Changes only the view and does not prove a fix works.',
      inputSchema: {
        selector: z
          .string()
          .optional()
          .describe('CSS selector that matches one element, e.g. "#hero-title" or the selector from a feedback item.'),
        timecodeSec: z.number().min(0).optional().describe('Time in seconds to move the Video Studio playhead to.'),
        message: z.string().optional().describe('Short toast message shown to the user, e.g. "New headline, ready for review".'),
      },
      annotations: { title: 'Point at something in the studio', ...READ_ONLY, idempotentHint: true },
    },
    async ({ selector, timecodeSec, message }) => {
      const active = readActiveSession();
      const targetUrl = active?.studioUrl || embeddedStudioUrl;
      if (!targetUrl) {
        return {
          isError: true,
          content: [
            { type: 'text', text: 'No running VibeStudio session detected. Call vibestudio_open with the project folder first.' },
          ],
        };
      }
      const delivered = await notifyStudioServer(targetUrl, '/api/studio/highlight', 'POST', {
        selector,
        timecodeSec,
        message,
      });
      if (!delivered) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Could not reach VibeStudio at ${targetUrl}. It may have stopped: call vibestudio_open with the project folder, then try again.`,
            },
          ],
        };
      }
      return {
        content: [{ type: 'text', text: `Highlight sent to VibeStudio at ${targetUrl}.` }],
      };
    },
  );

  // Component picker: an MCP App shown inline in the chat. The user picks one component at a time while
  // the agent keeps building; picks are saved to .vibestudio/picks.json and read with vibestudio_get_picks.
  const COMPONENTS_URI = 'ui://vibestudio/components.html';
  const COMPONENTS_CSP = { resourceDomains: ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'] };
  const hex = z.string().regex(HEX_COLOR, 'Use a hex color such as #1b1b1f.');
  const componentId = z.enum(COMPONENT_IDS);
  const supportsInline = () =>
    Boolean(getUiCapability(server.server.getClientCapabilities())?.mimeTypes?.includes(RESOURCE_MIME_TYPE));

  registerAppResource(
    server,
    'VibeStudio component picker',
    COMPONENTS_URI,
    { description: 'Live previews of 3 variants per component, drawn with the project tokens; the user picks one per component.', _meta: { ui: { csp: COMPONENTS_CSP } } },
    async () => {
      const file = getComponentsHtmlPath();
      const html = fs.existsSync(file)
        ? fs.readFileSync(file, 'utf8')
        : '<!doctype html><p>Component picker not built yet. Run <code>npm run build</code> in VibeStudio.</p>';
      return { contents: [{ uri: COMPONENTS_URI, mimeType: RESOURCE_MIME_TYPE, text: html, _meta: { ui: { csp: COMPONENTS_CSP } } }] };
    },
  );

  registerAppTool(
    server,
    'vibestudio_pick_components',
    {
      title: 'Let the user pick components',
      description:
        'Show the user live previews of 3 variants per component, in your plan tokens, inline in the chat. Call once after the plan with only the components this task builds, then keep working: do not wait. Read picks with vibestudio_get_picks before styling those components.',
      inputSchema: {
        components: z.array(componentId).min(1).max(8).describe('Only the components this task builds, in page order.'),
        target: z.string().max(80).optional().describe('What is being built, e.g. "Relay pricing page".'),
        theme: z
          .object({
            bg: hex.optional(),
            surface: hex.optional(),
            ink: hex.optional(),
            muted: hex.optional(),
            accent: hex.optional(),
            font: z.string().max(40).optional().describe('Font family, e.g. "Inter" (Google Fonts load in the preview).'),
            radius: z.number().int().min(0).max(32).optional(),
            brand: z.string().max(24).optional().describe('Product name shown in the previews.'),
          })
          .optional()
          .describe('Your plan tokens, so the previews look like the project.'),
        projectDir: z.string().optional().describe('Absolute project folder. Defaults to the active VibeStudio session.'),
      },
      annotations: {
        title: 'Let the user pick components',
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: { ui: { resourceUri: COMPONENTS_URI, visibility: ['model', 'app'] } },
    },
    async ({ components, target, theme, projectDir }) => {
      const { rootDir } = resolveProjectRoot(projectDir || defaultProjectDir);
      const state = requestPicks(rootDir, { target, components, theme });
      const waiting = components.filter((id) => !state.picks[id]);

      if (!supportsInline()) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `This chat cannot show the picker. Ask the user to reply with one option per component, keep building meanwhile, then call vibestudio_get_picks with set to record the reply. Unpicked components use the first option.\n${picksMenu(waiting.length > 0 ? waiting : components)}`,
            },
          ],
        };
      }
      return {
        content: [
          {
            type: 'text' as const,
            text:
              waiting.length > 0
                ? `The picker is open in the chat for: ${waiting.join(', ')}. Do not wait. Build structure and content now; call vibestudio_get_picks before you style these components.`
                : `All of these are already picked. Call vibestudio_get_picks for their CSS.`,
          },
        ],
        structuredContent: { target: state.target, theme: state.theme, requested: state.requested, picks: state.picks },
      };
    },
  );

  server.registerTool(
    'vibestudio_get_picks',
    {
      title: 'Read component picks',
      description:
        'CSS and layout note for each component the user picked, plus the ones still unpicked. Call before styling a picked component and once before finishing. set records picks from a chat reply.',
      inputSchema: {
        set: z
          .record(z.string().max(24), z.string().max(24))
          .refine((picks) => Object.keys(picks).length <= 16, 'At most 16 picks at once.')
          .optional()
          .describe('Picks from a chat reply, as component to variant id, e.g. {"button":"outline","hero":"split"}.'),
        projectDir: z.string().optional().describe('Absolute project folder. Defaults to the active VibeStudio session.'),
      },
      annotations: { title: 'Read component picks', readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ set, projectDir }) => {
      const { rootDir } = resolveProjectRoot(projectDir || defaultProjectDir);
      try {
        const state = set && Object.keys(set).length > 0 ? savePicks(rootDir, set) : loadPicks(rootDir);
        if (!state || state.requested.length === 0) {
          return { isError: true, content: [{ type: 'text' as const, text: 'Nothing to pick yet. Call vibestudio_pick_components first.' }] };
        }
        return { content: [{ type: 'text' as const, text: picksSpec(state) }] };
      } catch (err) {
        return { isError: true, content: [{ type: 'text' as const, text: (err as Error).message }] };
      }
    },
  );

  // Called only by the picker view (hidden from the model): saves one pick, or returns the state when empty.
  registerAppTool(
    server,
    'vibestudio_record_pick',
    {
      title: 'Record a component pick (picker view only)',
      description:
        'Saves one choice the user made in the inline component picker, or returns the current pick state when component or variant is left out. ' +
        'Only the picker view calls this tool; it is hidden from the model in clients that support MCP Apps. ' +
        'Agents should not call it: to record picks from a chat reply, call vibestudio_get_picks with set, and to read picks, call vibestudio_get_picks. ' +
        'Writes .vibestudio/picks.json in the project folder; saving the same pick again leaves the picks the same. ' +
        'Returns "N of M picked" plus the target, theme, requested components and picks so far. Fails for an unknown component or variant, and when reading before vibestudio_pick_components has run for this project.',
      inputSchema: {
        component: componentId
          .optional()
          .describe('Component the user picked for, one of the ids requested by vibestudio_pick_components, e.g. "button". Leave out with variant to read the current state.'),
        variant: z
          .string()
          .max(24)
          .optional()
          .describe('Variant id the user chose for that component, e.g. "outline". Give it together with component; with only one of the two, the tool just reads the current state.'),
        projectDir: z
          .string()
          .optional()
          .describe('Absolute project folder. Defaults to the active VibeStudio session.'),
      },
      annotations: {
        title: 'Record a component pick (picker view only)',
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: { ui: { resourceUri: COMPONENTS_URI, visibility: ['app'] } },
    },
    async ({ component, variant, projectDir }) => {
      const { rootDir } = resolveProjectRoot(projectDir || defaultProjectDir);
      try {
        const state = component && variant ? savePicks(rootDir, { [component]: variant }) : loadPicks(rootDir);
        if (!state) return { isError: true, content: [{ type: 'text' as const, text: 'Nothing to pick yet.' }] };
        const picked = Object.keys(state.picks).length;
        return {
          content: [{ type: 'text' as const, text: `${picked} of ${state.requested.length} picked.` }],
          structuredContent: { target: state.target, theme: state.theme, requested: state.requested, picks: state.picks },
        };
      } catch (err) {
        return { isError: true, content: [{ type: 'text' as const, text: (err as Error).message }] };
      }
    },
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
