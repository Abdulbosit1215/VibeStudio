import fs from 'node:fs';
import path from 'node:path';
import type {
  MediaAsset,
  SyncResult,
  TimelineClip,
  TimelineMarker,
  TimelineProject,
  TimelineTrack,
} from '../shared/types.js';
import { normalizeRelPath } from './project-detector.js';

function mediaUrlFor(relPath: string): string {
  const norm = normalizeRelPath(relPath);
  return `/media/${norm.split('/').map(encodeURIComponent).join('/')}`;
}

export function getTimelineFilePath(rootDir: string): string {
  return path.join(rootDir, '.vibestudio', 'timeline.json');
}

function defaultTracks(): TimelineTrack[] {
  return [
    {
      id: 'track-v2',
      name: 'V2 · Overlays',
      kind: 'graphics',
      order: 0,
      muted: false,
      solo: false,
      locked: false,
      visible: true,
      volumeDb: 0,
      pan: 0,
      channelMode: 'stereo',
      color: '#f43f5e',
    },
    {
      id: 'track-v1',
      name: 'V1 · Video',
      kind: 'video',
      order: 1,
      muted: false,
      solo: false,
      locked: false,
      visible: true,
      volumeDb: 0,
      pan: 0,
      channelMode: 'stereo',
      color: '#3b82f6',
    },
    {
      id: 'track-t1',
      name: 'T1 · Titles',
      kind: 'text',
      order: 2,
      muted: false,
      solo: false,
      locked: false,
      visible: true,
      volumeDb: 0,
      pan: 0,
      channelMode: 'stereo',
      color: '#f59e0b',
    },
    {
      id: 'track-a1',
      name: 'A1 · Voice',
      kind: 'audio',
      order: 3,
      muted: false,
      solo: false,
      locked: false,
      visible: true,
      volumeDb: 0,
      pan: 0,
      channelMode: 'stereo',
      color: '#10b981',
    },
    {
      id: 'track-a2',
      name: 'A2 · Music',
      kind: 'audio',
      order: 4,
      muted: false,
      solo: false,
      locked: false,
      visible: true,
      volumeDb: -6,
      pan: 0,
      channelMode: 'stereo',
      color: '#06b6d4',
    },
    {
      id: 'track-a3',
      name: 'A3 · Sound FX',
      kind: 'audio',
      order: 5,
      muted: false,
      solo: false,
      locked: false,
      visible: true,
      volumeDb: -3,
      pan: 0,
      channelMode: 'stereo',
      color: '#ec4899',
    },
  ];
}

function importFromEdl(rootDir: string): TimelineProject | null {
  const edlPath = path.join(rootDir, 'edl.json');
  if (!fs.existsSync(edlPath)) return null;
  try {
    const edl = JSON.parse(fs.readFileSync(edlPath, 'utf8'));
    const tracks = defaultTracks();
    const clips: TimelineClip[] = [];
    const markers: TimelineMarker[] = [];

    const scenes = Array.isArray(edl.scenes) ? edl.scenes : [];
    let clipCounter = 1;

    for (const scene of scenes) {
      const sceneStart = Number(scene.start) || 0;
      const sceneDur = Number(scene.duration) || 5;
      const sceneId = String(scene.id || `scene_${clipCounter}`);

      // Scene title/composition block on T1
      clips.push({
        id: `scene_${sceneId}`,
        trackId: 'track-t1',
        name: String(scene.title || sceneId),
        kind: 'composition',
        src: `compositions/${sceneId}.html`,
        url: mediaUrlFor(`compositions/${sceneId}.html`),
        start: sceneStart,
        duration: sceneDur,
        mediaStart: 0,
        rate: 1,
        volume: 1,
        fadeIn: 0,
        fadeOut: 0,
        opacity: 1,
        scale: 1,
        offsetX: 0,
        offsetY: 0,
        blendMode: 'normal',
        text: String(scene.title || sceneId),
        sceneId,
      });

      // Video & still media layers on V1
      const mediaItems = Array.isArray(scene.media) ? scene.media : [];
      for (const item of mediaItems) {
        const src = normalizeRelPath(String(item.src || ''));
        const ext = path.extname(src).toLowerCase();
        const isImg = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext);
        clips.push({
          id: `clip_v_${clipCounter++}`,
          trackId: 'track-v1',
          name: path.basename(src) || `Clip ${clipCounter}`,
          kind: isImg ? 'image' : 'video',
          src,
          url: mediaUrlFor(src),
          start: sceneStart + (Number(item.local_start) || 0),
          duration: Number(item.duration) || sceneDur,
          mediaStart: Number(item.media_start) || 0,
          rate: Number(item.rate) || 1,
          volume: 0,
          fadeIn: 0,
          fadeOut: 0,
          opacity: 1,
          scale: 1,
          offsetX: 0,
          offsetY: 0,
          blendMode: 'normal',
          sceneId,
        });
      }

      // Voiceover cues on A1
      const voCues = Array.isArray(scene.vo_cues) ? scene.vo_cues : [];
      for (const vo of voCues) {
        const src = normalizeRelPath(String(vo.wav || vo.src || ''));
        clips.push({
          id: String(vo.id || `clip_vo_${clipCounter++}`),
          trackId: 'track-a1',
          name: String(vo.id || path.basename(src)),
          kind: 'audio',
          src,
          url: mediaUrlFor(src),
          start: Number(vo.abs_start) || sceneStart,
          duration: Number(vo.duration_s) || 4,
          mediaStart: 0,
          rate: 1,
          volume: 1,
          fadeIn: 0.05,
          fadeOut: 0.08,
          opacity: 1,
          scale: 1,
          offsetX: 0,
          offsetY: 0,
          blendMode: 'normal',
          sceneId,
        });
      }

      // Montage cuts as timeline markers
      const cuts = Array.isArray(scene.montage_cuts) ? scene.montage_cuts : [];
      for (const cut of cuts) {
        markers.push({
          id: `mk_${clipCounter++}`,
          time: sceneStart + (Number(cut.local_t) || 0),
          label: String(cut.label || 'Cut'),
          color: '#ef4444',
        });
      }
    }

    // Background music on A2
    const totalDur =
      Number(edl.duration_s) ||
      Math.max(30, ...clips.map((c) => c.start + c.duration));
    if (edl.bgm && edl.bgm.path) {
      const bgmSrc = normalizeRelPath(String(edl.bgm.path));
      clips.push({
        id: 'clip_bgm_main',
        trackId: 'track-a2',
        name: String(edl.bgm.original_title || path.basename(bgmSrc)),
        kind: 'audio',
        src: bgmSrc,
        url: mediaUrlFor(bgmSrc),
        start: 0,
        duration: totalDur,
        mediaStart: 0,
        rate: 1,
        volume: 0.45,
        fadeIn: 0.5,
        fadeOut: 1.5,
        opacity: 1,
        scale: 1,
        offsetX: 0,
        offsetY: 0,
        blendMode: 'normal',
      });
    }

    return {
      version: 1,
      title: String(edl.title || path.basename(rootDir)),
      sourceFormat: 'hyperframes-edl',
      fps: Number(edl.fps) || 30,
      width: Number(edl.width) || 1920,
      height: Number(edl.height) || 1080,
      duration: totalDur,
      bpm: edl.bpm ? Number(edl.bpm) : undefined,
      tracks,
      clips,
      markers,
      dirty: false,
    };
  } catch {
    return null;
  }
}

function importFromHyperframesHtml(rootDir: string): TimelineProject | null {
  const indexPath = path.join(rootDir, 'index.html');
  if (!fs.existsSync(indexPath)) return null;
  const html = fs.readFileSync(indexPath, 'utf8');
  if (!html.includes('data-composition-id') && !html.includes('data-track-index')) {
    return null;
  }

  const tracks = defaultTracks();
  const clips: TimelineClip[] = [];

  const rootDurMatch = html.match(/id="root"[^>]*data-duration="([^"]+)"/);
  const widthMatch = html.match(/id="root"[^>]*data-width="([^"]+)"/);
  const heightMatch = html.match(/id="root"[^>]*data-height="([^"]+)"/);

  // Match clip div or audio tags
  const tagRegex = /<(div|audio|video)\b([^>]*class="[^"]*clip[^"]*"[^>]*)>/gi;
  let m: RegExpExecArray | null;
  let idx = 1;
  while ((m = tagRegex.exec(html)) !== null) {
    const tag = m[1].toLowerCase();
    const attrs = m[2];
    const getAttr = (name: string) => {
      const am = attrs.match(new RegExp(`${name}="([^"]*)"`, 'i'));
      return am ? am[1] : undefined;
    };

    const id = getAttr('id') || `hf_clip_${idx++}`;
    const start = Number(getAttr('data-start') || 0);
    const duration = Number(getAttr('data-duration') || 5);
    const trackKind = getAttr('data-track-kind') || (tag === 'audio' ? 'audio' : 'graphics');
    const src = getAttr('src') || getAttr('data-composition-src');

    let trackId = 'track-v1';
    let kind: TimelineClip['kind'] = 'composition';
    if (tag === 'audio' || trackKind === 'audio') {
      trackId = 'track-a1';
      kind = 'audio';
    } else if (trackKind === 'captions') {
      trackId = 'track-v2';
      kind = 'composition';
    }

    clips.push({
      id,
      trackId,
      name: id,
      kind,
      src: src ? normalizeRelPath(src) : undefined,
      url: src ? mediaUrlFor(src) : undefined,
      start,
      duration,
      mediaStart: 0,
      rate: 1,
      volume: Number(getAttr('data-volume') || 1),
      fadeIn: 0,
      fadeOut: 0,
      opacity: 1,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      blendMode: 'normal',
    });
  }

  const totalDur =
    Number(rootDurMatch?.[1]) ||
    Math.max(30, ...clips.map((c) => c.start + c.duration));

  return {
    version: 1,
    title: path.basename(rootDir),
    sourceFormat: 'hyperframes-html',
    fps: 30,
    width: Number(widthMatch?.[1]) || 1920,
    height: Number(heightMatch?.[1]) || 1080,
    duration: totalDur,
    tracks,
    clips,
    markers: [],
    dirty: false,
  };
}

export function loadTimelineProject(rootDir: string, mediaAssets: MediaAsset[]): TimelineProject {
  const savedPath = getTimelineFilePath(rootDir);
  if (fs.existsSync(savedPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(savedPath, 'utf8')) as TimelineProject;
      if (parsed && Array.isArray(parsed.tracks) && Array.isArray(parsed.clips)) {
        return parsed;
      }
    } catch {
      // fall through to auto-import
    }
  }

  const fromEdl = importFromEdl(rootDir);
  if (fromEdl) return fromEdl;

  const fromHtml = importFromHyperframesHtml(rootDir);
  if (fromHtml) return fromHtml;

  // Build starter timeline seeded with first few discovered videos/images/audio
  const tracks = defaultTracks();
  const clips: TimelineClip[] = [];
  let videoCursor = 0;
  let audioCursor = 0;
  let idx = 1;

  for (const asset of mediaAssets.slice(0, 12)) {
    if (asset.kind === 'video' || asset.kind === 'image') {
      const dur = asset.kind === 'video' ? 6 : 4;
      clips.push({
        id: `clip_${idx++}`,
        trackId: 'track-v1',
        name: asset.name,
        kind: asset.kind,
        src: asset.relativePath,
        url: asset.url,
        start: videoCursor,
        duration: dur,
        mediaStart: 0,
        rate: 1,
        volume: 1,
        fadeIn: 0,
        fadeOut: 0,
        opacity: 1,
        scale: 1,
        offsetX: 0,
        offsetY: 0,
        blendMode: 'normal',
      });
      videoCursor += dur;
    } else if (asset.kind === 'audio') {
      const dur = 10;
      clips.push({
        id: `clip_${idx++}`,
        trackId: 'track-a1',
        name: asset.name,
        kind: 'audio',
        src: asset.relativePath,
        url: asset.url,
        start: audioCursor,
        duration: dur,
        mediaStart: 0,
        rate: 1,
        volume: 1,
        fadeIn: 0.1,
        fadeOut: 0.2,
        opacity: 1,
        scale: 1,
        offsetX: 0,
        offsetY: 0,
        blendMode: 'normal',
      });
      audioCursor += dur;
    }
  }

  return {
    version: 1,
    title: path.basename(rootDir),
    sourceFormat: 'vibestudio',
    fps: 30,
    width: 1920,
    height: 1080,
    duration: Math.max(30, videoCursor + 5, audioCursor + 5),
    tracks,
    clips,
    markers: [],
    dirty: false,
  };
}

export function saveTimelineState(rootDir: string, timeline: TimelineProject): TimelineProject {
  const p = getTimelineFilePath(rootDir);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const maxEnd = timeline.clips.reduce((acc, c) => Math.max(acc, c.start + c.duration), 15);
  const normalized: TimelineProject = {
    ...timeline,
    duration: Math.max(timeline.duration, Math.ceil(maxEnd * 1000) / 1000),
  };
  fs.writeFileSync(p, JSON.stringify(normalized, null, 2), 'utf8');
  return normalized;
}

/**
 * Sync timeline back into edl.json and/or HyperFrames index.html (with backups!)
 * plus persists .vibestudio/timeline.json.
 */
export function syncTimelineToProject(rootDir: string, timeline: TimelineProject): SyncResult {
  const resolved = path.resolve(rootDir);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(resolved, '.vibestudio', 'backups', stamp);
  const filesModified: string[] = [];
  const warnings: string[] = [];

  const backup = (filePath: string) => {
    if (!fs.existsSync(filePath)) return;
    const rel = path.relative(resolved, filePath);
    const dst = path.join(backupDir, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(filePath, dst);
  };

  // Always persist .vibestudio/timeline.json
  const saved = saveTimelineState(resolved, {
    ...timeline,
    dirty: false,
    lastSyncedAt: new Date().toISOString(),
  });
  filesModified.push('.vibestudio/timeline.json');

  // Sync back to edl.json when present
  const edlPath = path.join(resolved, 'edl.json');
  if (fs.existsSync(edlPath)) {
    try {
      const edl = JSON.parse(fs.readFileSync(edlPath, 'utf8'));
      backup(edlPath);

      const scenes = Array.isArray(edl.scenes) ? edl.scenes : [];
      const sceneClips = saved.clips.filter((c) => c.kind === 'composition' && c.sceneId);
      for (const scene of scenes) {
        const scClip = sceneClips.find((c) => c.sceneId === scene.id);
        if (scClip) {
          scene.start = Number(scClip.start.toFixed(3));
          scene.duration = Number(scClip.duration.toFixed(3));
        }

        const sceneStart = Number(scene.start) || 0;
        const sceneEnd = sceneStart + (Number(scene.duration) || 0);

        // Rebuild media items assigned to this scene or overlapping its range on V1/V2
        const visualClips = saved.clips
          .filter(
            (c) =>
              (c.kind === 'video' || c.kind === 'image') &&
              (c.sceneId === scene.id ||
                (!c.sceneId && c.start >= sceneStart - 0.01 && c.start < sceneEnd)),
          )
          .sort((a, b) => a.start - b.start);

        if (visualClips.length > 0) {
          scene.media = visualClips.map((vc) => ({
            src: vc.src || '',
            ...(vc.kind === 'video' ? { media_start: Number(vc.mediaStart.toFixed(3)) } : {}),
            local_start: Number(Math.max(0, vc.start - sceneStart).toFixed(3)),
            duration: Number(vc.duration.toFixed(3)),
            ...(vc.kind === 'video' ? { rate: Number(vc.rate.toFixed(3)) } : {}),
          }));
        }

        // Sync VO cues
        const voClips = saved.clips
          .filter((c) => c.kind === 'audio' && c.trackId === 'track-a1' && c.sceneId === scene.id)
          .sort((a, b) => a.start - b.start);
        if (voClips.length > 0) {
          scene.vo_cues = voClips.map((vo) => ({
            id: vo.id,
            abs_start: Number(vo.start.toFixed(3)),
            duration_s: Number(vo.duration.toFixed(3)),
            wav: vo.src || '',
          }));
        }
      }

      edl.duration_s = Number(saved.duration.toFixed(3));
      fs.writeFileSync(edlPath, JSON.stringify(edl, null, 2), 'utf8');
      filesModified.push('edl.json');
    } catch (err) {
      warnings.push(`Could not sync edl.json: ${String(err)}`);
    }
  }

  // Sync matching data-start / data-duration / data-volume back to HyperFrames index.html
  const indexPath = path.join(resolved, 'index.html');
  if (fs.existsSync(indexPath)) {
    const html = fs.readFileSync(indexPath, 'utf8');
    if (html.includes('data-composition-id') || html.includes('data-track-index')) {
      let nextHtml = html;
      let changed = false;
      for (const clip of saved.clips) {
        const targetId = clip.sceneId || clip.id;
        const idRe = new RegExp(`(<(?:div|audio|video)\\b[^>]*\\bid="${targetId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>)`, 'i');
        const match = nextHtml.match(idRe);
        if (match) {
          let tagStr = match[1];
          const updatedTag = tagStr
            .replace(/data-start="[^"]*"/, `data-start="${clip.start.toFixed(3)}"`)
            .replace(/data-duration="[^"]*"/, `data-duration="${clip.duration.toFixed(3)}"`)
            .replace(/data-volume="[^"]*"/, `data-volume="${clip.volume.toFixed(2)}"`);
          if (updatedTag !== tagStr) {
            nextHtml = nextHtml.replace(tagStr, updatedTag);
            changed = true;
          }
        }
      }
      if (changed) {
        backup(indexPath);
        fs.writeFileSync(indexPath, nextHtml, 'utf8');
        filesModified.push('index.html');
      }
    }
  }

  return {
    ok: true,
    filesModified,
    backupDir: fs.existsSync(backupDir) ? backupDir : undefined,
    summary: `Synced timeline (${saved.clips.length} clips across ${saved.tracks.length} tracks) to ${filesModified.join(', ')}.`,
    warnings,
  };
}

/** Single-quotes a value for a POSIX shell, so file names with quotes, $ or backticks stay literal. */
function shellQuote(value: string | undefined): string {
  return "'" + String(value ?? '').replace(/'/g, "'\\''") + "'";
}

/** A finite number, or the fallback: timeline files are user-editable JSON, so nothing is trusted to be numeric. */
function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function generateFfmpegExportScript(timeline: TimelineProject): string {
  const visualClips = timeline.clips
    .filter((c) => (c.kind === 'video' || c.kind === 'image') && c.src)
    .sort((a, b) => a.start - b.start);
  const audioClips = timeline.clips
    .filter((c) => c.kind === 'audio' && c.src)
    .sort((a, b) => a.start - b.start);

  const trackMap = new Map(timeline.tracks.map((t) => [t.id, t]));
  const anySolo = timeline.tracks.some((t) => t.kind === 'audio' && t.solo);

  const inputs: string[] = [];
  const filters: string[] = [];
  let idx = 0;
  const width = Math.round(num(timeline.width, 1920));
  const height = Math.round(num(timeline.height, 1080));
  const fps = num(timeline.fps, 30);

  filters.push(
    `color=c=black:s=${width}x${height}:r=${fps}:d=${num(timeline.duration).toFixed(3)}[base0]`,
  );

  let prevV = 'base0';
  for (const clip of visualClips) {
    const track = trackMap.get(clip.trackId);
    if (track && !track.visible) continue;
    const i = idx++;
    if (clip.kind === 'image') {
      inputs.push(`-loop 1 -t ${clip.duration.toFixed(3)} -i ${shellQuote(clip.src)}`);
    } else {
      inputs.push(
        `-ss ${clip.mediaStart.toFixed(3)} -t ${(clip.duration * clip.rate).toFixed(3)} -i ${shellQuote(clip.src)}`,
      );
    }
    const ptsExpr =
      clip.kind === 'video' && clip.rate !== 1
        ? `setpts=(PTS-STARTPTS)/${clip.rate.toFixed(3)}+${clip.start.toFixed(3)}/TB`
        : `setpts=PTS-STARTPTS+${clip.start.toFixed(3)}/TB`;
    const scaled = `v${i}`;
    const out = `ov${i}`;
    filters.push(
      `[${i}:v]scale=${Math.round(width * num(clip.scale, 1))}:-2,format=rgba,colorchannelmixer=aa=${clip.opacity.toFixed(2)},${ptsExpr}[${scaled}]`,
    );
    filters.push(
      `[${prevV}][${scaled}]overlay=x=(W-w)/2+${Math.round(clip.offsetX)}:y=(H-h)/2+${Math.round(clip.offsetY)}:enable='between(t,${clip.start.toFixed(3)},${(clip.start + clip.duration).toFixed(3)})'[${out}]`,
    );
    prevV = out;
  }

  const audioLabels: string[] = [];
  for (const clip of audioClips) {
    const track = trackMap.get(clip.trackId);
    if (track?.muted) continue;
    if (anySolo && !track?.solo) continue;
    const i = idx++;
    inputs.push(
      `-ss ${clip.mediaStart.toFixed(3)} -t ${clip.duration.toFixed(3)} -i ${shellQuote(clip.src)}`,
    );
    const dbGain = track ? Math.pow(10, track.volumeDb / 20) : 1;
    const gain = Math.max(0, clip.volume * dbGain);
    const delayMs = Math.round(clip.start * 1000);
    const label = `a${i}`;
    const fades: string[] = [];
    if (clip.fadeIn > 0) fades.push(`afade=t=in:st=0:d=${clip.fadeIn.toFixed(2)}`);
    if (clip.fadeOut > 0) {
      fades.push(
        `afade=t=out:st=${Math.max(0, clip.duration - clip.fadeOut).toFixed(2)}:d=${clip.fadeOut.toFixed(2)}`,
      );
    }
    const fadeChain = fades.length ? `,${fades.join(',')}` : '';
    filters.push(
      `[${i}:a]volume=${gain.toFixed(3)}${fadeChain},adelay=${delayMs}|${delayMs}[${label}]`,
    );
    audioLabels.push(`[${label}]`);
  }

  let audioMap = '';
  if (audioLabels.length > 0) {
    filters.push(`${audioLabels.join('')}amix=inputs=${audioLabels.length}:duration=longest:normalize=0[aout]`);
    audioMap = '-map "[aout]" -c:a aac -b:a 192k ';
  }

  return [
    '# VibeStudio FFmpeg Multi-Track Render Command',
    `ffmpeg -y \\`,
    ...inputs.map((inp) => `  ${inp} \\`),
    `  -filter_complex "${filters.join('; ')}" \\`,
    `  -map "[${prevV}]" ${audioMap}-c:v libx264 -pix_fmt yuv420p -r ${fps} "vibestudio-export.mp4"`,
  ].join('\n');
}
