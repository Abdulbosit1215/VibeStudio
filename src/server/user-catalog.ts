/**
 * User-extensible store catalog.
 *
 * Storage: ~/.vibestudio/store/catalog.json (per OS user, outside every project/repo).
 * Trade-off: this is a local, single-user app, so items, sources and ratings live on this machine.
 * "Community" signals come from GitHub (stars, license) — there is no shared backend to pool
 * ratings across people. Export/import bundles let users share catalogs by hand.
 *
 * GitHub import only ever talks to api.github.com and raw.githubusercontent.com.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CatalogItem,
  CatalogItemType,
  CatalogSource,
  CatalogSourceKind,
  UserCatalog,
} from '../shared/store-types.js';
import { CATALOG_ITEM_TYPES } from '../shared/store-types.js';
import { getSecret, getVaultDir, redactSecrets } from './secret-vault.js';

const MAX_ITEMS = 5000;
const MAX_IMPORT_PER_SOURCE = 300;
const MAX_SKILL_FETCHES = 60;
const MAX_TEXT = 20000;

const catalogPath = () => path.join(getVaultDir(), 'store', 'catalog.json');

const emptyCatalog = (): UserCatalog => ({ version: 1, sources: [], items: [], collections: [], ratings: {} });

export function loadUserCatalog(): UserCatalog {
  try {
    const raw = JSON.parse(fs.readFileSync(catalogPath(), 'utf8')) as UserCatalog;
    if (raw && raw.version === 1) {
      return {
        version: 1,
        sources: Array.isArray(raw.sources) ? raw.sources : [],
        items: Array.isArray(raw.items) ? raw.items : [],
        collections: Array.isArray(raw.collections) ? raw.collections : [],
        ratings: raw.ratings && typeof raw.ratings === 'object' ? raw.ratings : {},
      };
    }
  } catch {
    // first run
  }
  return emptyCatalog();
}

function saveUserCatalog(c: UserCatalog): UserCatalog {
  const file = catalogPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(c, null, 2), 'utf8');
  fs.renameSync(tmp, file);
  return c;
}

const now = () => new Date().toISOString();
const newId = (prefix: string) => `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'item';

function clip(v: unknown, max = 400): string | undefined {
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t ? t.slice(0, max) : undefined;
}

function safeHttpUrl(v: unknown): string | undefined {
  if (typeof v !== 'string' || !v.trim()) return undefined;
  try {
    const u = new URL(v.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

/** Keep only JSON-safe primitives/arrays/objects, cap string sizes, depth 4. */
function sanitizeData(v: unknown, depth = 0): unknown {
  if (depth > 4) return undefined;
  if (typeof v === 'string') return v.slice(0, MAX_TEXT);
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'boolean' || v === null) return v;
  if (Array.isArray(v)) return v.slice(0, 50).map((x) => sanitizeData(x, depth + 1));
  if (typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>).slice(0, 60)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      const s = sanitizeData(val, depth + 1);
      if (s !== undefined) out[k.slice(0, 60)] = s;
    }
    return out;
  }
  return undefined;
}

function normalizeItem(input: Partial<CatalogItem>, existing?: CatalogItem): CatalogItem {
  const type = input.type ?? existing?.type;
  if (!type || !CATALOG_ITEM_TYPES.includes(type)) throw new Error('Unknown item type');
  const title = clip(input.title ?? existing?.title, 120);
  if (!title) throw new Error('Title is required');
  const ts = now();
  return {
    id: existing?.id ?? newId(type),
    type,
    title,
    summary: clip(input.summary ?? existing?.summary, 600),
    tags: (Array.isArray(input.tags) ? input.tags : existing?.tags ?? [])
      .map((t) => clip(t, 32))
      .filter((t): t is string => Boolean(t))
      .slice(0, 12),
    collection: clip(input.collection ?? existing?.collection, 60),
    sourceId: existing?.sourceId ?? input.sourceId,
    url: safeHttpUrl(input.url ?? existing?.url),
    license: input.license !== undefined ? clip(input.license, 60) ?? null : existing?.license ?? null,
    attribution: clip(input.attribution ?? existing?.attribution, 300),
    origin: existing?.origin ?? (input.origin === 'imported' ? 'imported' : 'user'),
    data: (sanitizeData(input.data ?? existing?.data ?? {}) as Record<string, unknown>) || {},
    createdAt: existing?.createdAt ?? ts,
    updatedAt: ts,
  };
}

export function upsertItem(input: Partial<CatalogItem>): { item: CatalogItem; catalog: UserCatalog } {
  const c = loadUserCatalog();
  const idx = input.id ? c.items.findIndex((i) => i.id === input.id) : -1;
  if (idx === -1 && c.items.length >= MAX_ITEMS) throw new Error('Catalog is full');
  const item = normalizeItem(input, idx >= 0 ? c.items[idx] : undefined);
  if (idx >= 0) c.items[idx] = item;
  else c.items.unshift(item);
  if (item.collection && !c.collections.includes(item.collection)) c.collections.push(item.collection);
  return { item, catalog: saveUserCatalog(c) };
}

export function deleteItem(id: string): UserCatalog {
  const c = loadUserCatalog();
  c.items = c.items.filter((i) => i.id !== id);
  delete c.ratings[id];
  return saveUserCatalog(c);
}

export function rateItem(id: string, stars: number): UserCatalog {
  const c = loadUserCatalog();
  if (!id || id.length > 200) throw new Error('Invalid item id');
  if (stars === 0) delete c.ratings[id];
  else if (Number.isInteger(stars) && stars >= 1 && stars <= 5) c.ratings[id] = stars;
  else throw new Error('Rating must be 1–5 (or 0 to clear)');
  return saveUserCatalog(c);
}

export function setCollections(collections: string[]): UserCatalog {
  const c = loadUserCatalog();
  c.collections = Array.from(new Set(collections.map((x) => clip(x, 60)).filter((x): x is string => Boolean(x)))).slice(0, 50);
  return saveUserCatalog(c);
}

/* ------------------------------------------------------------------ */
/* GitHub sources                                                       */
/* ------------------------------------------------------------------ */

function parseGithubUrl(input: string): { owner: string; repo: string; branch?: string; subPath?: string } {
  let u: URL;
  try {
    u = new URL(input.trim().replace(/^github\.com\//i, 'https://github.com/'));
  } catch {
    // "owner/repo" shorthand
    const m = input.trim().match(/^([\w.-]+)\/([\w.-]+)$/);
    if (m) return { owner: m[1], repo: m[2].replace(/\.git$/, '') };
    throw new Error('Paste a GitHub repository URL, e.g. https://github.com/owner/repo');
  }
  if (u.hostname !== 'github.com' && u.hostname !== 'www.github.com') {
    throw new Error('Only github.com repositories can be imported');
  }
  const parts = u.pathname.split('/').filter(Boolean);
  if (parts.length < 2) throw new Error('URL must point to a repository (github.com/owner/repo)');
  const [owner, rawRepo, kind, branch, ...rest] = parts;
  return {
    owner,
    repo: rawRepo.replace(/\.git$/, ''),
    branch: kind === 'tree' || kind === 'blob' ? branch : undefined,
    subPath: kind === 'tree' && rest.length ? rest.join('/') : undefined,
  };
}

async function gh<T>(apiPath: string): Promise<T> {
  const token = getSecret('github');
  const res = await fetch(`https://api.github.com${apiPath}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'VibeStudio-Store',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal: AbortSignal.timeout(15000),
  });
  if (res.status === 403 || res.status === 429) {
    throw new Error(
      token
        ? 'GitHub rate limit reached — try again later.'
        : 'GitHub rate limit reached (60 requests/hour without a token). Add a read-only GitHub token under API keys to sync more.',
    );
  }
  if (res.status === 404) throw new Error('Repository not found (or it is private).');
  if (!res.ok) throw new Error(`GitHub responded ${res.status}`);
  return (await res.json()) as T;
}

async function rawFile(owner: string, repo: string, branch: string, filePath: string): Promise<string> {
  const res = await fetch(
    `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(branch)}/${filePath.split('/').map(encodeURIComponent).join('/')}`,
    { headers: { 'User-Agent': 'VibeStudio-Store' }, signal: AbortSignal.timeout(15000) },
  );
  if (!res.ok) throw new Error(`Could not read ${filePath} (${res.status})`);
  const text = await res.text();
  return text.slice(0, 200_000);
}

function frontmatter(md: string): Record<string, string> {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out: Record<string, string> = {};
  if (!m) return out;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) out[kv[1].toLowerCase()] = kv[2].replace(/^["']|["']$/g, '').trim();
  }
  return out;
}

/** Parses "- [Name](https://…) - description" entries from an awesome-list README. */
export function parseAwesomeList(md: string): Array<{ title: string; url: string; summary: string; section: string }> {
  const out: Array<{ title: string; url: string; summary: string; section: string }> = [];
  let section = 'General';
  const seen = new Set<string>();
  for (const line of md.split(/\r?\n/)) {
    const h = line.match(/^#{2,4}\s+(.+?)\s*#*$/);
    if (h) {
      section = h[1].replace(/[[\]()*_`]/g, '').trim().slice(0, 40) || section;
      continue;
    }
    // Meta sections of awesome-lists are not resources.
    if (/^(license|licence|contributing|contributors|contribute|code of conduct|footnotes|related lists?|sponsors?|backers)$/i.test(section)) continue;
    const m = line.match(/^\s*[-*+]\s+\[([^\]]{1,120})\]\((https?:\/\/[^)\s]+)\)\s*(?:[-–—:]\s*)?(.*)$/);
    if (!m) continue;
    const url = m[2];
    if (seen.has(url) || /#/.test(url.replace(/^https?:\/\/[^/]+/, '').slice(0, 1))) continue;
    if (/^(contents|table of contents|back to top)$/i.test(m[1])) continue;
    seen.add(url);
    out.push({
      title: m[1].replace(/[*_`]/g, '').trim(),
      url,
      summary: m[3].replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`]/g, '').trim().slice(0, 300),
      section,
    });
    if (out.length >= MAX_IMPORT_PER_SOURCE) break;
  }
  return out;
}

interface RepoMeta {
  full_name: string;
  name: string;
  owner: { login: string };
  description: string | null;
  homepage: string | null;
  stargazers_count: number;
  license: { spdx_id: string | null } | null;
  topics?: string[];
  default_branch: string;
  html_url: string;
}

async function importFromGithub(
  source: Pick<CatalogSource, 'owner' | 'repo' | 'importAs'> & { branch?: string; subPath?: string; id?: string },
): Promise<{ source: Omit<CatalogSource, 'addedAt' | 'id'>; items: CatalogItem[] }> {
  const meta = await gh<RepoMeta>(`/repos/${source.owner}/${source.repo}`);
  const branch = source.branch || meta.default_branch;
  const license = meta.license?.spdx_id && meta.license.spdx_id !== 'NOASSERTION' ? meta.license.spdx_id : meta.license?.spdx_id ?? null;
  const sourceId = source.id || `src_${slug(meta.full_name)}`;
  const attribution = `${meta.full_name} on GitHub${license ? ` · ${license}` : ' · license not detected — check the repo before reuse'}`;
  const ts = now();
  const base = (partial: Partial<CatalogItem> & Pick<CatalogItem, 'id' | 'type' | 'title'>): CatalogItem => ({
    tags: [],
    origin: 'imported',
    data: {},
    createdAt: ts,
    updatedAt: ts,
    sourceId,
    license,
    attribution,
    ...partial,
  });

  // 1) Skills repo? Look for SKILL.md files.
  let kind: CatalogSourceKind = 'github-repo';
  let items: CatalogItem[] = [];
  try {
    const tree = await gh<{ tree: Array<{ path: string; type: string }>; truncated: boolean }>(
      `/repos/${meta.owner.login}/${meta.name}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    );
    const skillFiles = tree.tree
      .filter((t) => t.type === 'blob' && /(^|\/)SKILL\.md$/i.test(t.path))
      .filter((t) => !source.subPath || t.path.startsWith(`${source.subPath}/`))
      .slice(0, MAX_SKILL_FETCHES);
    if (skillFiles.length) {
      kind = 'skills-repo';
      const results = await mapLimit(skillFiles, 6, async (f) => {
        const md = await rawFile(meta.owner.login, meta.name, branch, f.path).catch(() => '');
        const fm = frontmatter(md);
        const dir = f.path.replace(/\/?SKILL\.md$/i, '');
        const name = fm.name || dir.split('/').pop() || meta.name;
        return base({
          id: `${sourceId}:${slug(dir || name)}`,
          type: 'skill',
          title: name,
          summary: (fm.description || '').slice(0, 600) || undefined,
          tags: ['skill', ...(dir.split('/').slice(0, -1).filter(Boolean).slice(-1))],
          url: `${meta.html_url}/tree/${branch}/${dir}`,
          license: fm.license || license,
          data: {
            repoUrl: meta.html_url,
            path: dir,
            author: meta.owner.login,
            stars: meta.stargazers_count,
            installHint: `Copy ${dir || 'the skill folder'}/ into ~/.claude/skills/ (or your agent's skills folder)`,
            playbook: md.replace(/^---[\s\S]*?---\s*/, '').slice(0, 4000),
          },
        });
      });
      items = results;
    }
  } catch (err) {
    // Tree listing can fail on huge repos; fall through to other strategies.
    if (err instanceof Error && /rate limit/i.test(err.message)) throw err;
  }

  // 2) Awesome list?
  const looksAwesome = /awesome/i.test(meta.name) || (meta.topics || []).some((t) => /awesome/i.test(t));
  if (!items.length && looksAwesome) {
    kind = 'awesome-list';
    const readme = await gh<{ content: string; encoding: string }>(`/repos/${meta.owner.login}/${meta.name}/readme`);
    const md = Buffer.from(readme.content, readme.encoding === 'base64' ? 'base64' : 'utf8').toString('utf8');
    items = parseAwesomeList(md).map((e) =>
      base({
        id: `${sourceId}:${slug(e.url)}`,
        type: source.importAs === 'skill' ? 'skill' : source.importAs === 'prompt' ? 'link' : source.importAs,
        title: e.title,
        summary: e.summary || undefined,
        tags: [e.section.toLowerCase()],
        collection: e.section,
        url: e.url,
        attribution: `Listed in ${meta.full_name}${license ? ` (${license})` : ''} — check the linked project's own license`,
        license: null,
        data: { url: e.url, promptSpec: `Evaluate and integrate ${e.title} (${e.url}) where it fits this project. ${e.summary}`.trim() },
      }),
    );
  }

  // 3) Plain repository → one entry.
  if (!items.length) {
    items = [
      base({
        id: `${sourceId}:repo`,
        type: source.importAs,
        title: meta.name,
        summary: meta.description || undefined,
        tags: (meta.topics || []).slice(0, 6),
        url: meta.html_url,
        data: {
          url: meta.homepage || meta.html_url,
          repoUrl: meta.html_url,
          stars: meta.stargazers_count,
          promptSpec: `Use ${meta.full_name} (${meta.html_url}${license ? `, ${license}` : ''}) for this project where it fits. Follow its README for installation and keep its license notice.`,
        },
      }),
    ];
  }

  return {
    source: {
      kind,
      url: meta.html_url,
      name: meta.full_name,
      owner: meta.owner.login,
      repo: meta.name,
      description: meta.description || undefined,
      license,
      stars: meta.stargazers_count,
      homepage: meta.homepage,
      topics: (meta.topics || []).slice(0, 8),
      importAs: source.importAs,
      lastSyncedAt: ts,
      itemCount: items.length,
      status: 'ok',
    },
    items,
  };
}

async function mapLimit<T, R>(list: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(list.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, list.length) }, async () => {
      while (i < list.length) {
        const idx = i++;
        out[idx] = await fn(list[idx]);
      }
    }),
  );
  return out;
}

function mergeSourceItems(c: UserCatalog, sourceId: string, items: CatalogItem[]): void {
  const previous = new Map(c.items.filter((i) => i.sourceId === sourceId).map((i) => [i.id, i]));
  const kept = c.items.filter((i) => i.sourceId !== sourceId);
  // Preserve the user's edits to collection/tags on re-sync.
  const merged = items.map((it) => {
    const prev = previous.get(it.id);
    return prev ? { ...it, collection: prev.collection ?? it.collection, createdAt: prev.createdAt } : it;
  });
  c.items = [...kept, ...merged].slice(0, MAX_ITEMS);
}

export async function addGithubSource(url: string, importAs: CatalogItemType = 'link'): Promise<{ source: CatalogSource; catalog: UserCatalog }> {
  if (!CATALOG_ITEM_TYPES.includes(importAs)) throw new Error('Unknown import type');
  const parsed = parseGithubUrl(url);
  const c = loadUserCatalog();
  const existing = c.sources.find(
    (s) => s.owner.toLowerCase() === parsed.owner.toLowerCase() && s.repo.toLowerCase() === parsed.repo.toLowerCase(),
  );
  if (existing) return syncSource(existing.id);
  try {
    const { source, items } = await importFromGithub({ ...parsed, importAs });
    const full: CatalogSource = { ...source, id: `src_${slug(source.name)}`, addedAt: now() };
    const fresh = loadUserCatalog();
    fresh.sources.push(full);
    mergeSourceItems(fresh, full.id, items);
    return { source: full, catalog: saveUserCatalog(fresh) };
  } catch (err) {
    throw new Error(redactSecrets(err instanceof Error ? err.message : String(err)));
  }
}

export async function syncSource(id: string): Promise<{ source: CatalogSource; catalog: UserCatalog }> {
  const c = loadUserCatalog();
  const src = c.sources.find((s) => s.id === id);
  if (!src) throw new Error('Source not found');
  try {
    const { source, items } = await importFromGithub({ id: src.id, owner: src.owner, repo: src.repo, importAs: src.importAs });
    const fresh = loadUserCatalog();
    const updated: CatalogSource = { ...src, ...source, id: src.id, addedAt: src.addedAt };
    fresh.sources = fresh.sources.map((s) => (s.id === id ? updated : s));
    mergeSourceItems(fresh, id, items);
    return { source: updated, catalog: saveUserCatalog(fresh) };
  } catch (err) {
    const message = redactSecrets(err instanceof Error ? err.message : String(err));
    const fresh = loadUserCatalog();
    fresh.sources = fresh.sources.map((s) => (s.id === id ? { ...s, status: 'error', error: message } : s));
    saveUserCatalog(fresh);
    throw new Error(message);
  }
}

export function removeSource(id: string, keepItems: boolean): UserCatalog {
  const c = loadUserCatalog();
  c.sources = c.sources.filter((s) => s.id !== id);
  if (keepItems) {
    c.items = c.items.map((i) => (i.sourceId === id ? { ...i, sourceId: undefined, origin: 'user' } : i));
  } else {
    const removed = new Set(c.items.filter((i) => i.sourceId === id).map((i) => i.id));
    c.items = c.items.filter((i) => !removed.has(i.id));
    for (const rid of removed) delete c.ratings[rid];
  }
  return saveUserCatalog(c);
}

/* ------------------------------------------------------------------ */
/* Bundles                                                              */
/* ------------------------------------------------------------------ */

export function exportBundle(): { format: 'vibestudio-catalog'; version: 1; exportedAt: string; items: CatalogItem[]; collections: string[] } {
  const c = loadUserCatalog();
  return {
    format: 'vibestudio-catalog',
    version: 1,
    exportedAt: now(),
    items: c.items.filter((i) => i.origin === 'user'),
    collections: c.collections,
  };
}

export function importBundle(bundle: unknown): { added: number; catalog: UserCatalog } {
  const b = bundle as { format?: string; items?: unknown[]; collections?: unknown[] };
  if (!b || b.format !== 'vibestudio-catalog' || !Array.isArray(b.items)) {
    throw new Error('Not a VibeStudio catalog file');
  }
  const c = loadUserCatalog();
  let added = 0;
  for (const raw of b.items.slice(0, 1000)) {
    try {
      const item = normalizeItem({ ...(raw as Partial<CatalogItem>), id: undefined, origin: 'user' });
      c.items.unshift(item);
      added++;
    } catch {
      // skip invalid rows
    }
  }
  for (const col of (b.collections || []).slice(0, 50)) {
    const name = clip(col, 60);
    if (name && !c.collections.includes(name)) c.collections.push(name);
  }
  c.items = c.items.slice(0, MAX_ITEMS);
  return { added, catalog: saveUserCatalog(c) };
}
