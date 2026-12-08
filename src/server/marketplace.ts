import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface BrandDesignSystem {
  id: string;
  name: string;
  description: string;
  colors: Record<string, string>;
  primaryColor: string;
  canvasColor: string;
  surfaceColor: string;
  textColor: string;
  fontFamily: string;
  isDark: boolean;
  tags: string[];
  designMdPath: string;
}

export interface FontsourceItem {
  id: string;
  family: string;
  category: string;
  variable: boolean;
  weights: number[];
  version: string;
  cdnCssUrl: string;
  npmPackage: string;
}

export interface TweakcnThemeItem {
  id: string;
  title: string;
  description: string;
  fontSans: string;
  fontMono: string;
  radius: string;
  light: Record<string, string>;
  dark: Record<string, string>;
}

export interface RegistryComponentItem {
  id: string;
  title: string;
  description: string;
  store: 'react-bits' | 'shadcn' | 'magic-ui' | 'uiverse';
  category: string;
  installCommand: string;
  docsUrl: string;
  dependencies: string[];
}

export interface LiveCssEffectItem {
  id: string;
  name: string;
  category: 'glass' | 'button' | 'card' | 'text' | 'surface';
  description: string;
  previewStyle: Record<string, string>;
  applyStyles: Record<string, string>;
  cssSnippet: string;
}

export interface ExternalStoreLink {
  id: string;
  name: string;
  category: string;
  description: string;
  url: string;
  highlight: string;
}

// Simple TTL caches so browsing the Marketplace is instant
let cachedFontsource: { at: number; items: FontsourceItem[] } | null = null;
let cachedTweakcn: { at: number; items: TweakcnThemeItem[] } | null = null;
let cachedComponents: { at: number; items: RegistryComponentItem[] } | null = null;
let cachedBrands: { at: number; items: BrandDesignSystem[] } | null = null;
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 min

function isDarkHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.45;
}

function findAwesomeDesignMdDir(): string | null {
  const home = os.homedir();
  const candidates = [
    path.join(home, '.gemini', 'config', 'skills', 'awesome-design-md', 'references', 'design-md'),
    path.join(home, '.agents', 'skills', 'awesome-design-md', 'references', 'design-md'),
    path.join(home, '.claude', 'skills', 'awesome-design-md', 'references', 'design-md'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function parseDesignMdFrontmatter(raw: string, id: string, filePath: string): BrandDesignSystem {
  const prettyName = id
    .replace(/\.app$|\.ai$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

  const colors: Record<string, string> = {};
  let description = '';
  let fontFamily = 'Inter, system-ui, sans-serif';

  // Extract frontmatter if present
  const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const fm = fmMatch ? fmMatch[1] : raw.slice(0, 2200);

  const descMatch = fm.match(/^description:\s*(.+)$/m);
  if (descMatch) {
    description = descMatch[1].replace(/^["']|["']$/g, '').trim();
  }

  // Extract hex colors from YAML or body
  const kvColorRe = /^\s*([a-zA-Z0-9_-]+)\s*:\s*["']?(#[0-9a-fA-F]{6})["']?/gm;
  let m: RegExpExecArray | null;
  while ((m = kvColorRe.exec(fm)) !== null) {
    if (Object.keys(colors).length < 16) {
      colors[m[1].toLowerCase()] = m[2].toLowerCase();
    }
  }
  if (Object.keys(colors).length < 3) {
    const bodyHexes = Array.from(new Set(raw.match(/#[0-9a-fA-F]{6}\b/g) || [])).slice(0, 10);
    bodyHexes.forEach((h, i) => {
      colors[`swatch-${i + 1}`] = h.toLowerCase();
    });
  }

  const fontMatch = raw.match(/fontFamily:\s*["']([^"']+)["']/i) || raw.match(/font-family:\s*([^;\n]+)/i);
  if (fontMatch) {
    fontFamily = fontMatch[1].trim();
  }

  const pickColor = (keys: string[], fallback: string): string => {
    for (const k of keys) {
      for (const [ck, cv] of Object.entries(colors)) {
        if (ck.includes(k)) return cv;
      }
    }
    return fallback;
  };

  const primaryColor = pickColor(['primary', 'accent', 'brand', 'action', 'blue', 'green', 'red'], Object.values(colors)[0] || '#3b82f6');
  const canvasColor = pickColor(['canvas', 'background', 'bg', 'black', 'white'], '#ffffff');
  const surfaceColor = pickColor(['surface', 'card', 'tile', 'parchment', 'panel'], canvasColor);
  const dark = isDarkHex(canvasColor);
  const textColor = pickColor(
    dark ? ['body-on-dark', 'on-dark', 'foreground', 'text', 'ink'] : ['ink', 'body', 'foreground', 'text'],
    dark ? '#f8fafc' : '#1d1d1f',
  );

  if (!description) {
    const para = raw
      .replace(/^---[\s\S]*?---/, '')
      .split(/\r?\n\r?\n/)
      .map((s) => s.replace(/^#+\s*/, '').trim())
      .find((s) => s.length > 35 && !s.startsWith('|') && !s.startsWith('```'));
    description = (para || `${prettyName} design system tokens, typography, and layout principles.`).slice(0, 210);
  }

  const tags: string[] = [dark ? 'Dark' : 'Light'];
  if (['apple', 'airbnb', 'notion', 'stripe', 'figma', 'framer'].includes(id)) tags.push('Featured');
  if (['linear.app', 'vercel', 'cursor', 'supabase', 'raycast', 'resend', 'claude'].includes(id)) tags.push('Developer');
  if (['ferrari', 'bmw', 'tesla', 'spacex', 'dji', 'nike', 'spotify'].includes(id)) tags.push('Consumer');

  return {
    id,
    name: prettyName,
    description,
    colors,
    primaryColor,
    canvasColor,
    surfaceColor,
    textColor,
    fontFamily,
    isDark: dark,
    tags,
    designMdPath: filePath,
  };
}

export function loadBrandDesignSystems(query?: string): BrandDesignSystem[] {
  if (!cachedBrands || Date.now() - cachedBrands.at > CACHE_TTL_MS) {
    const dir = findAwesomeDesignMdDir();
    const items: BrandDesignSystem[] = [];
    if (dir) {
      const dirs = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory());
      for (const d of dirs) {
        const mdPath = path.join(dir, d.name, 'DESIGN.md');
        if (!fs.existsSync(mdPath)) continue;
        try {
          const raw = fs.readFileSync(mdPath, 'utf8');
          items.push(parseDesignMdFrontmatter(raw, d.name, mdPath));
        } catch {
          // ignore
        }
      }
    }

    // Put flagship inspiration brands first (Apple, Linear, Stripe, Figma, Framer, Notion, Vercel, Raycast, Spotify, Airbnb)
    const featuredOrder = [
      'apple', 'linear.app', 'stripe', 'figma', 'framer', 'vercel', 'notion',
      'raycast', 'airbnb', 'spotify', 'claude', 'cursor', 'supabase', 'resend',
      'shopify', 'nike', 'spacex', 'tesla', 'revolut', 'uber', 'webflow',
    ];
    items.sort((a, b) => {
      const ia = featuredOrder.indexOf(a.id);
      const ib = featuredOrder.indexOf(b.id);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.name.localeCompare(b.name);
    });
    cachedBrands = { at: Date.now(), items };
  }

  let list = cachedBrands.items;
  if (query && query.trim()) {
    const q = query.trim().toLowerCase();
    list = list.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }
  return list;
}

export function getBrandDesignMdContent(brandId: string): { brand: BrandDesignSystem; markdown: string } | null {
  const all = loadBrandDesignSystems();
  const brand = all.find((b) => b.id === brandId);
  if (!brand || !fs.existsSync(brand.designMdPath)) return null;
  const markdown = fs.readFileSync(brand.designMdPath, 'utf8');
  return { brand, markdown };
}

const FEATURED_FONT_IDS = [
  'plus-jakarta-sans', 'geist', 'inter', 'instrument-sans', 'dm-sans', 'manrope',
  'space-grotesk', 'bricolage-grotesque', 'sora', 'outfit', 'figtree', 'urbanist',
  'playfair-display', 'instrument-serif', 'fraunces', 'newsreader', 'lora', 'cormorant-garamond',
  'syne', 'archivo-black', 'bebas-neue', 'unbounded',
  'jetbrains-mono', 'geist-mono', 'ibm-plex-mono', 'fira-code',
];

export async function searchFontsourceFonts(opts: {
  query?: string;
  category?: string;
  variableOnly?: boolean;
  limit?: number;
}): Promise<{ total: number; items: FontsourceItem[] }> {
  if (!cachedFontsource || Date.now() - cachedFontsource.at > CACHE_TTL_MS) {
    try {
      const res = await fetch('https://api.fontsource.org/v1/fonts', {
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const raw = (await res.json()) as Array<{
        id: string;
        family: string;
        category: string;
        variable: boolean;
        weights: number[];
        version?: string;
      }>;
      const items: FontsourceItem[] = raw.map((f) => ({
        id: f.id,
        family: f.family,
        category: f.category || 'sans-serif',
        variable: Boolean(f.variable),
        weights: Array.isArray(f.weights) ? f.weights : [400],
        version: f.version || 'latest',
        cdnCssUrl: f.variable
          ? `https://cdn.jsdelivr.net/fontsource/css/${f.id}:vf@latest/index.css`
          : `https://cdn.jsdelivr.net/fontsource/css/${f.id}@latest/index.css`,
        npmPackage: f.variable ? `@fontsource-variable/${f.id}` : `@fontsource/${f.id}`,
      }));

      items.sort((a, b) => {
        const ia = FEATURED_FONT_IDS.indexOf(a.id);
        const ib = FEATURED_FONT_IDS.indexOf(b.id);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        if (a.variable !== b.variable) return a.variable ? -1 : 1;
        return a.family.localeCompare(b.family);
      });
      cachedFontsource = { at: Date.now(), items };
    } catch {
      // Fallback curated list if offline
      const fallback: FontsourceItem[] = FEATURED_FONT_IDS.map((id) => ({
        id,
        family: id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        category: id.includes('mono') || id.includes('code') ? 'monospace' : id.includes('serif') || id.includes('playfair') || id.includes('lora') ? 'serif' : 'sans-serif',
        variable: true,
        weights: [400, 500, 600, 700],
        version: 'latest',
        cdnCssUrl: `https://cdn.jsdelivr.net/fontsource/css/${id}:vf@latest/index.css`,
        npmPackage: `@fontsource-variable/${id}`,
      }));
      cachedFontsource = { at: Date.now(), items: fallback };
    }
  }

  let list = cachedFontsource.items;
  if (opts.category && opts.category !== 'all') {
    list = list.filter((f) => f.category.toLowerCase() === opts.category!.toLowerCase());
  }
  if (opts.variableOnly) {
    list = list.filter((f) => f.variable);
  }
  if (opts.query && opts.query.trim()) {
    const q = opts.query.trim().toLowerCase();
    list = list.filter(
      (f) => f.family.toLowerCase().includes(q) || f.id.toLowerCase().includes(q),
    );
  }

  const limit = Math.min(80, Math.max(12, opts.limit || 36));
  return { total: list.length, items: list.slice(0, limit) };
}

export async function loadTweakcnThemes(query?: string): Promise<TweakcnThemeItem[]> {
  if (!cachedTweakcn || Date.now() - cachedTweakcn.at > CACHE_TTL_MS) {
    try {
      const res = await fetch('https://tweakcn.com/r/themes/registry.json', {
        signal: AbortSignal.timeout(9000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { items?: Array<any> };
      const items: TweakcnThemeItem[] = (json.items || []).map((it) => ({
        id: String(it.name || ''),
        title: String(it.title || it.name || ''),
        description: String(it.description || ''),
        fontSans: String(it.cssVars?.theme?.['font-sans'] || it.cssVars?.light?.['font-sans'] || 'Inter, sans-serif'),
        fontMono: String(it.cssVars?.theme?.['font-mono'] || it.cssVars?.light?.['font-mono'] || 'JetBrains Mono, monospace'),
        radius: String(it.cssVars?.theme?.radius || it.cssVars?.light?.radius || '0.5rem'),
        light: (it.cssVars?.light || {}) as Record<string, string>,
        dark: (it.cssVars?.dark || {}) as Record<string, string>,
      }));
      cachedTweakcn = { at: Date.now(), items };
    } catch {
      cachedTweakcn = { at: Date.now(), items: [] };
    }
  }

  let list = cachedTweakcn.items;
  if (query && query.trim()) {
    const q = query.trim().toLowerCase();
    list = list.filter(
      (t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q),
    );
  }
  return list;
}

export async function searchIconifyIcons(opts: {
  query: string;
  prefix?: string;
  limit?: number;
}): Promise<Array<{ id: string; prefix: string; name: string; svgUrl: string }>> {
  const q = (opts.query || 'sparkles').trim();
  const limit = Math.min(64, Math.max(12, opts.limit || 42));
  const prefixParam = opts.prefix && opts.prefix !== 'all' ? `&prefixes=${encodeURIComponent(opts.prefix)}` : '&prefixes=solar,lucide,ph,tabler,material-symbols,heroicons';
  const url = `https://api.iconify.design/search?query=${encodeURIComponent(q)}&limit=${limit}${prefixParam}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!res.ok) return [];
    const data = (await res.json()) as { icons?: string[] };
    return (data.icons || []).map((fullId) => {
      const [prefix, ...rest] = fullId.split(':');
      const name = rest.join(':');
      return {
        id: fullId,
        prefix,
        name,
        svgUrl: `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg`,
      };
    });
  } catch {
    return [];
  }
}

export async function loadComponentRegistries(opts: {
  query?: string;
  store?: string;
}): Promise<RegistryComponentItem[]> {
  if (!cachedComponents || Date.now() - cachedComponents.at > CACHE_TTL_MS) {
    const all: RegistryComponentItem[] = [];

    // 1. Live React Bits animated components & backgrounds
    try {
      const res = await fetch('https://reactbits.dev/r/registry.json', {
        signal: AbortSignal.timeout(9000),
      });
      if (res.ok) {
        const data = (await res.json()) as { items?: Array<any> };
        const seenTitles = new Set<string>();
        for (const item of data.items || []) {
          const title = String(item.title || item.name || '');
          if (!title || seenTitles.has(title)) continue;
          // Prefer Tailwind/TS variant when available
          if (item.name && !item.name.endsWith('-TS-TW') && !item.name.endsWith('-JS-TW')) {
            continue;
          }
          seenTitles.add(title);
          const lower = `${title} ${item.description || ''}`.toLowerCase();
          const category = lower.includes('text')
            ? 'Text Effects'
            : lower.includes('background') || lower.includes('aurora') || lower.includes('particles') || lower.includes('shader') || lower.includes('beams') || lower.includes('waves')
              ? 'Animated Backgrounds'
              : lower.includes('card') || lower.includes('tilt') || lower.includes('spotlight')
                ? 'Interactive Cards'
                : lower.includes('cursor') || lower.includes('dock') || lower.includes('menu') || lower.includes('nav')
                  ? 'Navigation & Cursor'
                  : 'Animations & Motion';

          all.push({
            id: `rb_${item.name}`,
            title,
            description: String(item.description || 'Animated interactive React component from React Bits.'),
            store: 'react-bits',
            category,
            installCommand: `npx shadcn@latest add "https://reactbits.dev/r/${item.name}.json"`,
            docsUrl: `https://reactbits.dev`,
            dependencies: Array.isArray(item.dependencies) ? item.dependencies : [],
          });
        }
      }
    } catch {
      // ignore offline
    }

    // 2. Live shadcn/ui official components
    try {
      const res = await fetch('https://ui.shadcn.com/r/index.json', {
        signal: AbortSignal.timeout(7000),
      });
      if (res.ok) {
        const arr = (await res.json()) as Array<any>;
        for (const item of arr || []) {
          const name = String(item.name || '');
          if (!name) continue;
          const pretty = name.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
          all.push({
            id: `shadcn_${name}`,
            title: pretty,
            description: `Accessible production UI component (${name}) from shadcn/ui.`,
            store: 'shadcn',
            category: 'Core UI Components',
            installCommand: `npx shadcn@latest add ${name}`,
            docsUrl: item.meta?.links?.radix?.docs || `https://ui.shadcn.com/docs/components/${name}`,
            dependencies: Array.isArray(item.dependencies) ? item.dependencies : [],
          });
        }
      }
    } catch {
      // ignore offline
    }

    // 3. Curated Magic UI flagship design-engineering components
    const magicHighlights: Array<[string, string, string, string]> = [
      ['bento-grid', 'Bento Grid', 'Apple-style asymmetric feature showcase grid with animated hover reveals.', 'Sections & Layouts'],
      ['shimmer-button', 'Shimmer Button', 'High-craft CTA button with animated light shimmer sweeping around its edge.', 'Buttons & Actions'],
      ['marquee', 'Infinite Marquee', 'Silky-smooth horizontal or vertical looping logo/testimonial strip.', 'Sections & Layouts'],
      ['magic-card', 'Magic Spotlight Card', 'Interactive card with cursor-following radial spotlight border illumination.', 'Interactive Cards'],
      ['dock', 'macOS Floating Dock', 'Apple macOS-inspired magnetic magnification dock bar.', 'Navigation & Cursor'],
      ['number-ticker', 'Number Ticker', 'Spring-animated rolling KPI stat counter for dashboards & hero proof.', 'Text Effects'],
      ['border-beam', 'Border Beam', 'Animated luminous light beam traveling smoothly along any card border.', 'Animations & Motion'],
      ['globe', 'Interactive 3D Globe', 'Lightweight WebGL interactive globe with glowing location markers.', 'Animated Backgrounds'],
      ['animated-beam', 'Animated Beam Flow', 'Glowing curved connectors visualizing integrations and AI workflows.', 'Animations & Motion'],
      ['iphone-15-pro', 'Apple Device Mockup', 'Crisp vector iPhone / Safari frame to showcase app previews cleanly.', 'Sections & Layouts'],
    ];
    for (const [slug, title, description, category] of magicHighlights) {
      all.push({
        id: `magic_${slug}`,
        title,
        description,
        store: 'magic-ui',
        category,
        installCommand: `npx shadcn@latest add "https://magicui.design/r/${slug}"`,
        docsUrl: `https://magicui.design/docs/components/${slug}`,
        dependencies: ['motion'],
      });
    }

    cachedComponents = { at: Date.now(), items: all };
  }

  let list = cachedComponents.items;
  if (opts.store && opts.store !== 'all') {
    list = list.filter((c) => c.store === opts.store);
  }
  if (opts.query && opts.query.trim()) {
    const q = opts.query.trim().toLowerCase();
    list = list.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q),
    );
  }
  return list.slice(0, 120);
}

export function getLiveCssEffects(): LiveCssEffectItem[] {
  return [
    {
      id: 'apple-liquid-glass',
      name: 'Apple Liquid Glass',
      category: 'glass',
      description: 'Translucent frosted glass surface with luminous edge highlight and deep backdrop saturation.',
      previewStyle: {
        background: 'rgba(255, 255, 255, 0.14)',
        backdropFilter: 'blur(20px) saturate(180%)',
        border: '1px solid rgba(255, 255, 255, 0.28)',
        borderRadius: '18px',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.35)',
        color: '#ffffff',
      },
      applyStyles: {
        backgroundColor: 'rgba(255, 255, 255, 0.12)',
        backdropFilter: 'blur(20px) saturate(180%)',
        border: '1px solid rgba(255, 255, 255, 0.25)',
        borderRadius: '18px',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.32)',
      },
      cssSnippet: `background: rgba(255,255,255,0.12);\nbackdrop-filter: blur(20px) saturate(180%);\nborder: 1px solid rgba(255,255,255,0.25);\nborder-radius: 18px;\nbox-shadow: 0 12px 32px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.32);`,
    },
    {
      id: 'apple-action-pill',
      name: 'Apple Action Blue Pill',
      category: 'button',
      description: 'Signature Cupertino rounded pill button with crisp white type and clean hover polish.',
      previewStyle: {
        background: '#0071e3',
        color: '#ffffff',
        borderRadius: '999px',
        padding: '10px 22px',
        fontWeight: '600',
        border: '1px solid rgba(255,255,255,0.14)',
        boxShadow: '0 6px 20px rgba(0, 113, 227, 0.35)',
      },
      applyStyles: {
        backgroundImage: 'none',
        backgroundColor: '#0071e3',
        color: '#ffffff',
        borderRadius: '999px',
        padding: '12px 24px',
        fontWeight: '600',
        border: 'none',
        boxShadow: '0 6px 20px rgba(0, 113, 227, 0.35)',
      },
      cssSnippet: `background: #0071e3;\ncolor: #ffffff;\nborder-radius: 999px;\npadding: 12px 24px;\nfont-weight: 600;\nbox-shadow: 0 6px 20px rgba(0,113,227,0.35);`,
    },
    {
      id: 'linear-chrome-card',
      name: 'Linear Precision Card',
      category: 'card',
      description: 'Ultra-refined dark bento card with subtle top specular hairline and crisp elevation.',
      previewStyle: {
        background: 'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 100%)',
        border: '1px solid rgba(255, 255, 255, 0.11)',
        borderRadius: '14px',
        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255,255,255,0.12)',
        color: '#f8fafc',
      },
      applyStyles: {
        backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 100%)',
        backgroundColor: '#13151c',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: '14px',
        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255,255,255,0.12)',
      },
      cssSnippet: `background: linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02));\nborder: 1px solid rgba(255,255,255,0.12);\nborder-radius: 14px;\nbox-shadow: 0 16px 40px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.12);`,
    },
    {
      id: 'cobalt-glow-cta',
      name: 'Cobalt Glow CTA',
      category: 'button',
      description: 'High-contrast vibrant gradient button with diffused blue glow for hero calls to action.',
      previewStyle: {
        background: 'linear-gradient(135deg, #2563eb 0%, #38bdf8 100%)',
        color: '#ffffff',
        borderRadius: '12px',
        padding: '10px 20px',
        fontWeight: '600',
        boxShadow: '0 10px 28px rgba(37, 99, 235, 0.48)',
      },
      applyStyles: {
        backgroundImage: 'linear-gradient(135deg, #2563eb 0%, #38bdf8 100%)',
        color: '#ffffff',
        borderRadius: '12px',
        padding: '12px 24px',
        fontWeight: '600',
        border: 'none',
        boxShadow: '0 10px 28px rgba(37, 99, 235, 0.48)',
      },
      cssSnippet: `background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);\ncolor: #ffffff;\nborder-radius: 12px;\nbox-shadow: 0 10px 28px rgba(37,99,235,0.48);`,
    },
    {
      id: 'stripe-clean-surface',
      name: 'Stripe Light Elevated Card',
      category: 'card',
      description: 'Crisp pure white SaaS card with multi-layered soft shadow and subtle cool hairline.',
      previewStyle: {
        background: '#ffffff',
        color: '#0f172a',
        borderRadius: '14px',
        border: '1px solid rgba(15, 23, 42, 0.08)',
        boxShadow: '0 12px 30px rgba(15, 23, 42, 0.12), 0 2px 6px rgba(15, 23, 42, 0.06)',
      },
      applyStyles: {
        backgroundImage: 'none',
        backgroundColor: '#ffffff',
        color: '#0f172a',
        borderRadius: '14px',
        border: '1px solid rgba(15, 23, 42, 0.08)',
        boxShadow: '0 12px 30px rgba(15, 23, 42, 0.12), 0 2px 6px rgba(15, 23, 42, 0.06)',
      },
      cssSnippet: `background: #ffffff;\ncolor: #0f172a;\nborder-radius: 14px;\nborder: 1px solid rgba(15,23,42,0.08);\nbox-shadow: 0 12px 30px rgba(15,23,42,0.12);`,
    },
    {
      id: 'aurora-mesh-surface',
      name: 'Aurora Mesh Backdrop',
      category: 'surface',
      description: 'Layered radial mesh gradient backdrop ideal for hero banners and featured callouts.',
      previewStyle: {
        background: 'radial-gradient(at 15% 20%, rgba(59,130,246,0.45) 0px, transparent 55%), radial-gradient(at 85% 80%, rgba(14,165,233,0.4) 0px, transparent 55%), #0c1020',
        borderRadius: '16px',
        border: '1px solid rgba(255,255,255,0.12)',
        color: '#f8fafc',
      },
      applyStyles: {
        backgroundImage: 'radial-gradient(at 15% 20%, rgba(59,130,246,0.42) 0px, transparent 55%), radial-gradient(at 85% 80%, rgba(14,165,233,0.38) 0px, transparent 55%)',
        backgroundColor: '#0c1020',
        borderRadius: '16px',
      },
      cssSnippet: `background-color: #0c1020;\nbackground-image: radial-gradient(at 15% 20%, rgba(59,130,246,0.42), transparent 55%), radial-gradient(at 85% 80%, rgba(14,165,233,0.38), transparent 55%);`,
    },
    {
      id: 'editorial-headline',
      name: 'Apple Display Headline',
      category: 'text',
      description: 'Tight display letter-spacing and confident semi-bold weight for hero headlines.',
      previewStyle: {
        fontWeight: '700',
        letterSpacing: '-0.035em',
        lineHeight: '1.05',
        color: '#f8fafc',
      },
      applyStyles: {
        fontWeight: '700',
        letterSpacing: '-0.035em',
        lineHeight: '1.05',
      },
      cssSnippet: `font-weight: 700;\nletter-spacing: -0.035em;\nline-height: 1.05;`,
    },
    {
      id: 'soft-pill-badge',
      name: 'Soft Tinted Pill Tag',
      category: 'button',
      description: 'Clean translucent accent chip for labels, feature badges, and status indicators.',
      previewStyle: {
        background: 'rgba(59, 130, 246, 0.16)',
        color: '#93c5fd',
        border: '1px solid rgba(59, 130, 246, 0.35)',
        borderRadius: '999px',
        padding: '5px 12px',
        fontWeight: '600',
      },
      applyStyles: {
        backgroundImage: 'none',
        backgroundColor: 'rgba(59, 130, 246, 0.16)',
        color: '#93c5fd',
        border: '1px solid rgba(59, 130, 246, 0.35)',
        borderRadius: '999px',
        padding: '5px 14px',
        fontWeight: '600',
      },
      cssSnippet: `background: rgba(59,130,246,0.16);\ncolor: #93c5fd;\nborder: 1px solid rgba(59,130,246,0.35);\nborder-radius: 999px;`,
    },
  ];
}

export function getExternalWebStores(): ExternalStoreLink[] {
  return [
    { id: 'fontsource', name: 'Fontsource', category: 'Fonts', description: '2,193+ self-hosted open-source variable & static fonts with npm packages and CDN CSS.', url: 'https://fontsource.org', highlight: 'Integrated live in Fonts tab' },
    { id: 'iconify', name: 'Iconify', category: 'Icons', description: '200,000+ open-source SVG icons (Solar, Lucide, Phosphor, Tabler, Material Symbols, Heroicons).', url: 'https://icon-sets.iconify.design', highlight: 'Integrated live in Icons tab' },
    { id: 'awesome-design-md', name: 'Awesome DESIGN.md', category: 'Brand Design Systems', description: '84 real brand design specifications (Apple, Linear, Stripe, Figma, Framer, Notion, Vercel, Spotify).', url: 'https://github.com/VoltAgent/awesome-design-md', highlight: 'Integrated live in Brand Styles tab' },
    { id: 'tweakcn', name: 'tweakcn Themes', category: 'Color Schemes & Themes', description: 'Visual theme editor & registry with 42+ Light/Dark color schemes, typography, and shadows.', url: 'https://tweakcn.com', highlight: 'Integrated live in Color Schemes tab' },
    { id: 'reactbits', name: 'React Bits', category: 'Animated Interactive Parts', description: '130+ open-source animated React components, text effects, shaders, cursors, and backgrounds.', url: 'https://reactbits.dev', highlight: 'Integrated live in Components tab' },
    { id: 'magicui', name: 'Magic UI', category: 'Design-Engineering Blocks', description: 'Bento grids, macOS docks, border beams, marquees, shimmer buttons, and landing-page effects.', url: 'https://magicui.design', highlight: 'Integrated live in Components tab' },
    { id: 'shadcn', name: 'shadcn/ui & Registry Directory', category: 'UI Components', description: 'The open registry standard for accessible React components, dashboards, and full page blocks.', url: 'https://ui.shadcn.com', highlight: 'Integrated live in Components tab' },
    { id: 'uiverse', name: 'Uiverse.io', category: 'Pure CSS Elements', description: '6,000+ community-made HTML/CSS buttons, toggles, cards, checkboxes, and loaders — zero JS needed.', url: 'https://uiverse.io', highlight: 'Pure HTML + CSS copy/paste' },
    { id: 'aceternity', name: 'Aceternity UI', category: '3D & Spotlight Effects', description: '3D hover cards, parallax hero sections, spotlight effects, and dramatic interactive components.', url: 'https://ui.aceternity.com', highlight: 'Copy-paste React + Tailwind' },
    { id: 'originui', name: 'Origin UI', category: 'Forms & Inputs', description: 'Hundreds of refined buttons, inputs, tables, navbars, sliders, and micro-components.', url: 'https://originui.com', highlight: 'Production form controls' },
    { id: 'tailark', name: 'Tailark & Shadcn Blocks', category: 'Page Templates & Sections', description: 'Ready-made SaaS hero sections, pricing tables, feature grids, and complete landing templates.', url: 'https://tailark.com', highlight: 'Full page section blueprints' },
    { id: 'radix-colors', name: 'Radix Colors & Open Color', category: 'Color Palettes', description: 'Perceptually uniform, WCAG-accessible 12-step color scales crafted for Light and Dark UIs.', url: 'https://www.radix-ui.com/colors', highlight: 'Accessible UI palettes' },
    { id: 'haikei', name: 'Haikei & Hero Patterns', category: 'SVG Backgrounds & Waves', description: 'Procedural SVG blobs, mesh gradients, layered waves, and subtle geometric textures.', url: 'https://haikei.app', highlight: 'Crisp scalable backgrounds' },
    { id: 'lottiefiles', name: 'LottieFiles & Motion', category: 'Interactive Motion', description: 'Lightweight JSON vector animations and spring physics for interactive onboarding and icons.', url: 'https://lottiefiles.com', highlight: 'Interactive vector animations' },
  ];
}
