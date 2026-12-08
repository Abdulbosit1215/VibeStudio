import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findComponent, normalizeTheme, type PickerTheme, type PicksState } from '../shared/components.js';

/** What the agent asked the user to pick, and what they picked, live in `.vibestudio/picks.json`. */
export function getPicksFilePath(rootDir: string): string {
  return path.join(rootDir, '.vibestudio', 'picks.json');
}

/** The built single-file component picker (dist/mcp-app/components.html), served as the MCP App view. */
export function getComponentsHtmlPath(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, '..', 'mcp-app', 'components.html');
}

export function loadPicks(rootDir: string): PicksState | null {
  const file = getPicksFilePath(rootDir);
  if (!fs.existsSync(file)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<PicksState>;
    return {
      target: typeof raw.target === 'string' ? raw.target : '',
      theme: normalizeTheme(raw.theme),
      requested: Array.isArray(raw.requested) ? raw.requested.filter((id) => typeof id === 'string' && findComponent(id)) : [],
      picks: sanitizePicks(raw.picks),
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
    };
  } catch {
    return null;
  }
}

function sanitizePicks(input: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!input || typeof input !== 'object') return out;
  for (const [component, variant] of Object.entries(input as Record<string, unknown>)) {
    if (typeof variant === 'string' && findComponent(component)?.variants.some((v) => v.id === variant)) out[component] = variant;
  }
  return out;
}

function write(rootDir: string, state: PicksState): PicksState {
  const next = { ...state, updatedAt: new Date().toISOString() };
  const file = getPicksFilePath(rootDir);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(next, null, 2), 'utf8');
  return next;
}

/**
 * Starts or extends a picking round. Earlier picks are kept, so the agent can ask for more components
 * later without the user picking again. A new theme replaces the old one.
 */
export function requestPicks(
  rootDir: string,
  input: { target?: string; components: string[]; theme?: Partial<PickerTheme> },
): PicksState {
  const prev = loadPicks(rootDir);
  const requested = [...new Set([...(prev?.requested ?? []), ...input.components.filter((id) => findComponent(id))])];
  return write(rootDir, {
    target: input.target?.trim().slice(0, 80) || prev?.target || '',
    theme: input.theme ? normalizeTheme(input.theme) : (prev?.theme ?? normalizeTheme(undefined)),
    requested,
    picks: prev?.picks ?? {},
    updatedAt: '',
  });
}

/** Stores one or more picks after checking each against the library. Returns the saved state. */
export function savePicks(rootDir: string, picks: Record<string, string>): PicksState {
  const prev = loadPicks(rootDir) ?? {
    target: '',
    theme: normalizeTheme(undefined),
    requested: [],
    picks: {},
    updatedAt: '',
  };
  const valid = sanitizePicks(picks);
  const unknown = Object.keys(picks).filter((k) => !(k in valid));
  if (unknown.length > 0 && Object.keys(valid).length === 0) {
    throw new Error(`Unknown component or variant: ${unknown.join(', ')}.`);
  }
  const requested = [...new Set([...prev.requested, ...Object.keys(valid)])];
  return write(rootDir, { ...prev, requested, picks: { ...prev.picks, ...valid } });
}
