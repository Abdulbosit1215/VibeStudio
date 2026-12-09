import { execFile } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

export interface FolderEntry {
  name: string;
  path: string;
  projectKind: 'website' | 'video' | 'hybrid' | 'folder';
  hasIndexHtml: boolean;
  hasPackageJson: boolean;
  hasVideoEdl: boolean;
}

export interface BrowseResult {
  currentDir: string;
  parentDir: string | null;
  breadcrumbs: Array<{ label: string; path: string }>;
  quickPlaces: Array<{ label: string; path: string }>;
  folders: FolderEntry[];
}

export interface RecentProjectEntry {
  name: string;
  path: string;
  devUrl?: string;
  projectKind: 'website' | 'video' | 'hybrid' | 'folder';
  lastOpened: string;
}

export interface RunningDevServer {
  port: number;
  url: string;
  title?: string;
}

function getRecentFilePath(): string {
  return path.join(os.homedir(), '.vibestudio', 'recent-projects.json');
}

export function classifyDirectory(dirPath: string): {
  projectKind: FolderEntry['projectKind'];
  hasIndexHtml: boolean;
  hasPackageJson: boolean;
  hasVideoEdl: boolean;
} {
  const hasIndexHtml =
    fs.existsSync(path.join(dirPath, 'index.html')) ||
    fs.existsSync(path.join(dirPath, 'public', 'index.html'));
  const hasPackageJson = fs.existsSync(path.join(dirPath, 'package.json'));
  const hasVideoEdl =
    fs.existsSync(path.join(dirPath, 'edl.json')) ||
    fs.existsSync(path.join(dirPath, 'hyperframes.json')) ||
    fs.existsSync(path.join(dirPath, 'film', 'edl.json'));

  let projectKind: FolderEntry['projectKind'] = 'folder';
  if (hasVideoEdl && (hasIndexHtml || hasPackageJson)) {
    projectKind = fs.existsSync(path.join(dirPath, 'hyperframes.json')) ? 'video' : 'hybrid';
  } else if (hasVideoEdl) {
    projectKind = 'video';
  } else if (hasIndexHtml || hasPackageJson) {
    projectKind = 'website';
  }
  return { projectKind, hasIndexHtml, hasPackageJson, hasVideoEdl };
}

export function getQuickPlaces(): Array<{ label: string; path: string }> {
  const home = os.homedir();
  const candidates = [
    { label: 'Antigravity scratch', path: path.join(home, '.gemini', 'antigravity', 'scratch') },
    { label: 'Desktop', path: path.join(home, 'Desktop') },
    { label: 'Documents', path: path.join(home, 'Documents') },
    { label: 'Downloads', path: path.join(home, 'Downloads') },
    { label: 'Home', path: home },
  ];
  return candidates.filter((c) => fs.existsSync(c.path));
}

export function browseDirectory(dir?: string): BrowseResult {
  const fallback =
    getQuickPlaces()[0]?.path || os.homedir();
  const resolved = path.resolve(dir && fs.existsSync(dir) ? dir : fallback);

  // Build clickable breadcrumbs
  const parts = resolved.split(path.sep).filter(Boolean);
  const breadcrumbs: Array<{ label: string; path: string }> = [];
  let acc = '';
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (i === 0 && part.endsWith(':')) {
      acc = `${part}${path.sep}`;
    } else if (!acc) {
      acc = path.sep + part;
    } else {
      acc = path.join(acc, part);
    }
    breadcrumbs.push({ label: part, path: acc });
  }

  const parent = path.dirname(resolved);
  const parentDir = parent !== resolved ? parent : null;

  const folders: FolderEntry[] = [];
  try {
    const entries = fs.readdirSync(resolved, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '$RECYCLE.BIN' || entry.name === 'System Volume Information') {
        continue;
      }
      const full = path.join(resolved, entry.name);
      const cls = classifyDirectory(full);
      folders.push({
        name: entry.name,
        path: full,
        ...cls,
      });
    }
  } catch {
    // Permission error on restricted OS dir
  }

  // Sort detected projects first, then alphabetically
  const rank = (k: FolderEntry['projectKind']) =>
    k === 'website' ? 0 : k === 'hybrid' ? 1 : k === 'video' ? 2 : 3;
  folders.sort((a, b) => rank(a.projectKind) - rank(b.projectKind) || a.name.localeCompare(b.name));

  return {
    currentDir: resolved,
    parentDir,
    breadcrumbs,
    quickPlaces: getQuickPlaces(),
    folders: folders.slice(0, 120),
  };
}

export function loadRecentProjects(): RecentProjectEntry[] {
  const p = getRecentFilePath();
  if (!fs.existsSync(p)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item?.path && fs.existsSync(item.path)).slice(0, 12);
  } catch {
    return [];
  }
}

export function recordRecentProject(rootDir: string, devUrl?: string): RecentProjectEntry[] {
  const resolved = path.resolve(rootDir);
  const cls = classifyDirectory(resolved);
  const entry: RecentProjectEntry = {
    name: path.basename(resolved),
    path: resolved,
    devUrl,
    projectKind: cls.projectKind,
    lastOpened: new Date().toISOString(),
  };
  const existing = loadRecentProjects().filter((r) => r.path.toLowerCase() !== resolved.toLowerCase());
  const next = [entry, ...existing].slice(0, 12);
  const p = getRecentFilePath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(next, null, 2), 'utf8');
  return next;
}

/**
 * Opens the native OS folder chooser dialog (Windows PowerShell FolderBrowserDialog)
 * so non-coders can pick any project folder visually.
 */
export function openNativeFolderPicker(initialDir?: string): Promise<string | null> {
  if (process.platform !== 'win32') {
    return Promise.resolve(null);
  }
  // The starting folder travels in an environment variable, never inside the script text:
  // PowerShell also ends strings at curly quotes, so escaping ' alone cannot make a path safe.
  const initDir = initialDir || os.homedir();
  const script = `
Add-Type -AssemblyName System.Windows.Forms
$dlg = New-Object System.Windows.Forms.FolderBrowserDialog
$dlg.Description = "Choose a website or video project folder for VibeStudio"
$dlg.SelectedPath = $env:VIBESTUDIO_PICKER_START
$dlg.ShowNewFolderButton = $false
$top = New-Object System.Windows.Forms.Form
$top.TopMost = $true
$top.WindowState = 'Minimized'
$res = $dlg.ShowDialog($top)
$top.Dispose()
if ($res -eq [System.Windows.Forms.DialogResult]::OK) {
  Write-Output $dlg.SelectedPath
}
`;
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-STA', '-Command', script],
      { timeout: 120000, env: { ...process.env, VIBESTUDIO_PICKER_START: initDir } },
      (err, stdout) => {
        if (err) {
          resolve(null);
          return;
        }
        const picked = stdout.trim();
        resolve(picked && fs.existsSync(picked) ? picked : null);
      },
    );
  });
}

function probePort(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    const done = (open: boolean) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(250);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

export async function scanRunningDevServers(excludePort: number): Promise<RunningDevServer[]> {
  const ports = [3000, 3001, 4321, 5173, 5174, 5175, 8000, 8080, 8081];
  const results = await Promise.all(
    ports
      .filter((p) => p !== excludePort)
      .map(async (port): Promise<RunningDevServer | null> => {
        const open = await probePort(port);
        if (!open) return null;
        const url = `http://127.0.0.1:${port}`;
        let title: string | undefined;
        try {
          const res = await fetch(url, { signal: AbortSignal.timeout(700) });
          const ct = res.headers.get('content-type') || '';
          if (ct.includes('text/html')) {
            const html = await res.text();
            const m = html.match(/<title[^>]*>([^<]+)<\/title>/i);
            if (m) title = m[1].trim().slice(0, 60);
          }
        } catch {
          // ignore
        }
        return { port, url, title };
      }),
  );
  return results.filter((x): x is RunningDevServer => x !== null);
}
