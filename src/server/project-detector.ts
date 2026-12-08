import fs from 'node:fs';
import path from 'node:path';
import type { MediaAsset, ProjectInfo, ProjectType } from '../shared/types.js';

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.vibestudio',
  '.next',
  '.nuxt',
  '.svelte-kit',
  'dist',
  'build',
  'target',
  '__pycache__',
  '.venv',
  'venv',
  '.hyperframes',
]);

const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.mkv', '.m4v']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif']);
const AUDIO_EXTS = new Set(['.wav', '.mp3', '.ogg', '.m4a', '.aac', '.flac']);

function classifyExt(ext: string): MediaAsset['kind'] | null {
  const lower = ext.toLowerCase();
  if (VIDEO_EXTS.has(lower)) return 'video';
  if (IMAGE_EXTS.has(lower)) return 'image';
  if (AUDIO_EXTS.has(lower)) return 'audio';
  return null;
}

export function normalizeRelPath(p: string): string {
  return p.replace(/\\/g, '/').replace(/^\/+/, '');
}

/**
 * Safely resolve a project-relative media path. Also checks sibling `../audio`
 * when the project root is a `film/` subfolder (common in HyperFrames/EDL projects).
 */
export function resolveProjectFile(rootDir: string, relPath: string): string | null {
  const cleaned = normalizeRelPath(relPath);
  if (!cleaned || cleaned.includes('..') || path.isAbsolute(cleaned)) {
    return null;
  }

  const rootResolved = path.resolve(rootDir);
  const direct = path.resolve(rootResolved, cleaned);
  if (direct.startsWith(rootResolved + path.sep) || direct === rootResolved) {
    if (fs.existsSync(direct) && fs.statSync(direct).isFile()) {
      return direct;
    }
  }

  // Fallback for film/ subfolder referencing parent audio/ or assets/
  const parentDir = path.dirname(rootResolved);
  if (
    path.basename(rootResolved).toLowerCase() === 'film' &&
    (cleaned.startsWith('audio/') || cleaned.startsWith('assets/') || cleaned.startsWith('capture/'))
  ) {
    const parentCandidate = path.resolve(parentDir, cleaned);
    if (
      parentCandidate.startsWith(parentDir + path.sep) &&
      fs.existsSync(parentCandidate) &&
      fs.statSync(parentCandidate).isFile()
    ) {
      return parentCandidate;
    }
  }

  return null;
}

function scanMediaFiles(rootDir: string, maxFiles = 300): MediaAsset[] {
  const assets: MediaAsset[] = [];
  const seen = new Set<string>();

  const walk = (dir: string, relPrefix: string, depth: number) => {
    if (depth > 5 || assets.length >= maxFiles) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (assets.length >= maxFiles) break;
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(fullPath, rel, depth + 1);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        let kind = classifyExt(ext);
        if (!kind && ext === '.html' && rel.toLowerCase().startsWith('compositions/')) {
          kind = 'composition';
        }
        if (!kind) continue;
        const normalized = normalizeRelPath(rel);
        if (seen.has(normalized)) continue;
        seen.add(normalized);
        let sizeBytes = 0;
        try {
          sizeBytes = fs.statSync(fullPath).size;
        } catch {
          // ignore
        }
        assets.push({
          id: `asset_${Buffer.from(normalized).toString('base64url').slice(0, 20)}`,
          name: entry.name,
          relativePath: normalized,
          url: `/media/${normalized.split('/').map(encodeURIComponent).join('/')}`,
          kind,
          sizeBytes,
          ext,
        });
      }
    }
  };

  walk(rootDir, '', 0);

  // Also include sibling ../audio if this is a film/ directory
  if (path.basename(rootDir).toLowerCase() === 'film') {
    const parentAudio = path.join(path.dirname(rootDir), 'audio');
    if (fs.existsSync(parentAudio) && fs.statSync(parentAudio).isDirectory()) {
      walk(parentAudio, 'audio', 1);
    }
  }

  return assets.sort((a, b) => a.kind.localeCompare(b.kind) || a.relativePath.localeCompare(b.relativePath));
}

function extractCssVariables(rootDir: string): Record<string, string> {
  const vars: Record<string, string> = {};
  const candidates: string[] = [];

  const collectCss = (dir: string, depth: number) => {
    if (depth > 3 || candidates.length >= 20) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        collectCss(full, depth + 1);
      } else if (entry.isFile()) {
        const lower = entry.name.toLowerCase();
        if (lower.endsWith('.css') || lower === 'index.html') {
          candidates.push(full);
        }
      }
    }
  };

  collectCss(rootDir, 0);

  const varRegex = /(--[a-zA-Z0-9_-]+)\s*:\s*([^;{}]+);/g;
  for (const file of candidates) {
    try {
      const content = fs.readFileSync(file, 'utf8');
      let m: RegExpExecArray | null;
      while ((m = varRegex.exec(content)) !== null) {
        const key = m[1].trim();
        const val = m[2].trim();
        if (val.length <= 120 && !vars[key]) {
          vars[key] = val;
        }
      }
    } catch {
      // ignore
    }
  }
  return vars;
}

export function detectProject(rootDir: string, studioUrl: string, devUrl?: string): ProjectInfo {
  const resolved = path.resolve(rootDir);
  const name = path.basename(resolved);

  const indexCandidates = ['index.html', 'public/index.html', 'src/index.html'];
  let entryHtml: string | undefined;
  for (const rel of indexCandidates) {
    if (fs.existsSync(path.join(resolved, rel))) {
      entryHtml = rel;
      break;
    }
  }

  const hasIndexHtml = Boolean(entryHtml);
  const hasEdlJson = fs.existsSync(path.join(resolved, 'edl.json'));
  const hasHyperframes = fs.existsSync(path.join(resolved, 'hyperframes.json'));

  let hasRemotion = false;
  const pkgPath = path.join(resolved, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      if ('remotion' in allDeps || '@remotion/cli' in allDeps) {
        hasRemotion = true;
      }
    } catch {
      // ignore
    }
  }

  const mediaFiles = scanMediaFiles(resolved);
  const hasVideoOrAudio = mediaFiles.some((m) => m.kind === 'video' || m.kind === 'audio');

  let type: ProjectType = 'web';
  if (hasHyperframes || hasEdlJson) {
    type = hasIndexHtml && !hasHyperframes ? 'hybrid' : 'hyperframes';
  } else if (hasRemotion) {
    type = 'remotion';
  } else if (hasIndexHtml && hasVideoOrAudio) {
    type = 'hybrid';
  } else if (hasIndexHtml || devUrl) {
    type = 'web';
  } else if (hasVideoOrAudio) {
    type = 'media';
  }

  return {
    rootDir: resolved,
    name,
    type,
    hasIndexHtml,
    hasEdlJson,
    hasHyperframes,
    entryHtml,
    devUrl,
    cssVariables: extractCssVariables(resolved),
    mediaFiles,
    studioUrl,
  };
}
