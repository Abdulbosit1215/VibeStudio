import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  BackgroundData,
  BrandStyleData,
  CatalogItem,
  CatalogItemType,
  SchemePalette,
  StoreCatalogResponse,
  UserCatalog,
} from '../../shared/store-types';

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error || `Request failed (${res.status})`);
  return body as T;
}
const send = (method: string, url: string, body?: unknown) =>
  fetch(url, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

export const storeApi = {
  catalog: () => fetch('/api/store/catalog').then((r) => json<StoreCatalogResponse>(r)),
  saveItem: (item: Partial<CatalogItem>) =>
    send(item.id ? 'PUT' : 'POST', item.id ? `/api/store/items/${encodeURIComponent(item.id)}` : '/api/store/items', item).then((r) =>
      json<{ item: CatalogItem; catalog: UserCatalog }>(r),
    ),
  deleteItem: (id: string) => send('DELETE', `/api/store/items/${encodeURIComponent(id)}`).then((r) => json<{ catalog: UserCatalog }>(r)),
  rate: (id: string, stars: number) =>
    send('PUT', `/api/store/ratings/${encodeURIComponent(id)}`, { stars }).then((r) => json<{ catalog: UserCatalog }>(r)),
  setCollections: (collections: string[]) => send('PUT', '/api/store/collections', { collections }).then((r) => json<{ catalog: UserCatalog }>(r)),
  addSource: (url: string, importAs: CatalogItemType) =>
    send('POST', '/api/store/sources', { url, importAs }).then((r) => json<{ catalog: UserCatalog }>(r)),
  syncSource: (id: string) => send('POST', `/api/store/sources/${encodeURIComponent(id)}/sync`).then((r) => json<{ catalog: UserCatalog }>(r)),
  removeSource: (id: string, keepItems: boolean) =>
    send('DELETE', `/api/store/sources/${encodeURIComponent(id)}?keepItems=${keepItems ? 1 : 0}`).then((r) => json<{ catalog: UserCatalog }>(r)),
  importBundle: (bundle: unknown) => send('POST', '/api/store/import', bundle).then((r) => json<{ added: number; catalog: UserCatalog }>(r)),
};

export interface SecretStatus {
  provider: string;
  label: string;
  hint: string;
  configured: boolean;
  masked: string | null;
  updatedAt: string | null;
}
export const secretsApi = {
  list: () => fetch('/api/secrets').then((r) => json<{ secrets: SecretStatus[] }>(r)),
  set: (provider: string, value: string) => send('PUT', `/api/secrets/${provider}`, { value }).then((r) => json<{ secret: SecretStatus }>(r)),
  remove: (provider: string) => send('DELETE', `/api/secrets/${provider}`).then((r) => json<{ secret: SecretStatus }>(r)),
};

/** Shared catalog state for every store view. */
export function useStoreCatalog(onToast: (m: string) => void) {
  const [data, setData] = useState<StoreCatalogResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    storeApi
      .catalog()
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(String(e.message || e)));
  }, []);
  useEffect(reload, [reload]);

  const applyUser = useCallback((user: UserCatalog) => setData((d) => (d ? { ...d, user } : d)), []);

  const run = useCallback(
    async <T extends { catalog: UserCatalog }>(p: Promise<T>, ok?: string): Promise<T | null> => {
      try {
        const r = await p;
        applyUser(r.catalog);
        if (ok) onToast(ok);
        return r;
      } catch (e) {
        onToast(e instanceof Error ? e.message : String(e));
        return null;
      }
    },
    [applyUser, onToast],
  );

  const all = useMemo(() => (data ? [...data.user.items, ...data.builtins] : []), [data]);
  const byType = useCallback((t: CatalogItemType) => all.filter((i) => i.type === t), [all]);

  return {
    data,
    error,
    reload,
    all,
    byType,
    ratings: data?.user.ratings ?? {},
    rate: (id: string, stars: number) => run(storeApi.rate(id, stars)),
    save: (item: Partial<CatalogItem>, ok = 'Saved to your library') => run(storeApi.saveItem(item), ok),
    remove: (id: string) => run(storeApi.deleteItem(id), 'Removed'),
    run,
  };
}
export type StoreCatalogApi = ReturnType<typeof useStoreCatalog>;

/* ------------------------------------------------------------------ */
/* CSS generators for live previews on the user's site                  */
/* ------------------------------------------------------------------ */
const SHADOWS: Record<BrandStyleData['shadow'], string> = {
  none: 'none',
  soft: '0 1px 2px rgba(0,0,0,.06), 0 4px 16px rgba(0,0,0,.06)',
  lifted: '0 10px 30px rgba(0,0,0,.18), 0 2px 6px rgba(0,0,0,.1)',
  hard: '4px 4px 0 0 currentColor',
};
export const brandShadow = (s: BrandStyleData['shadow']) => SHADOWS[s] ?? SHADOWS.soft;

export function brandSiteCss(b: BrandStyleData): string {
  return [
    `:root { --background: ${b.canvas}; --foreground: ${b.text}; --primary: ${b.primary}; --accent: ${b.accent}; --muted: ${b.muted}; --border: ${b.border}; --radius: ${b.radius}px; }`,
    `html, body { background: ${b.canvas} !important; color: ${b.text} !important; font-family: ${b.fontSans} !important; }`,
    `h1, h2, h3, h4 { font-family: ${b.fontDisplay} !important; color: ${b.text} !important; }`,
    `p, li, small { color: color-mix(in srgb, ${b.text} 82%, ${b.canvas}) ; }`,
    `a { color: ${b.primary}; }`,
    `button, .button, .btn, [role="button"], input[type="submit"] { background: ${b.primary} !important; color: ${readableOn(b.primary)} !important; border-radius: ${b.radius}px !important; border: 1px solid ${b.shadow === 'hard' ? b.text : 'transparent'} !important; box-shadow: ${b.shadow === 'hard' ? `3px 3px 0 0 ${b.text}` : 'none'} !important; }`,
    `article, .card, section > div[class*="card"], [class*="card"] { background: ${b.surface} !important; border: 1px solid ${b.border} !important; border-radius: ${Math.round(b.radius * 1.4)}px !important; box-shadow: ${b.shadow === 'hard' ? `5px 5px 0 0 ${b.text}` : brandShadow(b.shadow)} !important; }`,
    `header, nav, footer { border-color: ${b.border} !important; }`,
  ].join('\n');
}

export function schemeSiteCss(p: SchemePalette, radius = 10): string {
  return [
    `:root { --background: ${p.bg}; --foreground: ${p.text}; --primary: ${p.primary}; --accent: ${p.accent}; --muted: ${p.muted}; --border: ${p.border}; --card: ${p.surface}; }`,
    `html, body { background: ${p.bg} !important; color: ${p.text} !important; }`,
    `h1, h2, h3, h4 { color: ${p.text} !important; }`,
    `a { color: ${p.primary}; }`,
    `button, .button, .btn { background: ${p.primary} !important; color: ${readableOn(p.primary)} !important; border-radius: ${radius}px !important; border-color: transparent !important; }`,
    `article, .card, [class*="card"] { background: ${p.surface} !important; color: ${p.text} !important; border: 1px solid ${p.border} !important; }`,
  ].join('\n');
}

export function backgroundCss(b: BackgroundData): string {
  return `background: ${b.css};${b.size ? ` background-size: ${b.size};` : ''}`;
}
export function backgroundSiteCss(b: BackgroundData): string {
  return `html, body { ${backgroundCss(b)} background-attachment: fixed; color: ${b.dark ? '#f5f5f7' : '#111114'} !important; }`;
}

/* ------------------------------------------------------------------ */
/* Color utilities                                                       */
/* ------------------------------------------------------------------ */
export function hexToRgb(hex: string): [number, number, number] | null {
  const m = hex.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function luminance([r, g, b]: [number, number, number]): number {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
/** WCAG 2.x contrast ratio, or null when either color is not a hex value. */
export function contrastRatio(a: string, b: string): number | null {
  const ra = hexToRgb(a);
  const rb = hexToRgb(b);
  if (!ra || !rb) return null;
  const [l1, l2] = [luminance(ra), luminance(rb)].sort((x, y) => y - x);
  return Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100;
}
export function readableOn(bg: string): string {
  const rgb = hexToRgb(bg);
  if (!rgb) return '#ffffff';
  return luminance(rgb) > 0.45 ? '#111114' : '#ffffff';
}
