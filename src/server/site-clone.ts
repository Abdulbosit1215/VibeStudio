/**
 * Copy a public web page from its link into the current project as a static,
 * self-contained snapshot, and extract its design tokens.
 *
 * - Only http(s) URLs on public hosts: every hop (including redirects) is DNS
 *   resolved and refused when it points at loopback, private, link-local or
 *   metadata addresses (SSRF guard).
 * - Stylesheets are fetched and inlined (with one level of @import); relative
 *   asset URLs in HTML and CSS are made absolute so images/fonts still load.
 * - Scripts, <base>, CSP meta tags and SRI attributes are removed: the copy is a
 *   static reference, not a running app.
 * - Size and count limits keep a hostile page from exhausting memory or disk.
 */
import dns from 'node:dns/promises';
import dnsCb from 'node:dns';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import path from 'node:path';
import type { BrandStyleData } from '../shared/store-types.js';

const MAX_HTML = 3 * 1024 * 1024;
const MAX_CSS = 1.5 * 1024 * 1024;
const MAX_STYLESHEETS = 14;
const TIMEOUT_MS = 15_000;
const UA = 'Mozilla/5.0 (compatible; VibeStudio-SiteCopy/0.3; +local)';

export interface CloneTokens {
  palette: Array<{ hex: string; count: number }>;
  fonts: string[];
  radius: number | null;
  cssVars: Array<{ name: string; value: string }>;
}
export interface CloneResult {
  url: string;
  finalUrl: string;
  title: string;
  folder: string;
  relFolder: string;
  previewPath: string;
  bytes: number;
  stylesheets: number;
  images: number;
  scriptsRemoved: number;
  tokens: CloneTokens;
  brand: BrandStyleData;
  outline: string[];
  brief: string;
}

/* ------------------------------------------------------------------ */
/* SSRF guard                                                            */
/* ------------------------------------------------------------------ */
function isPrivateIpv4(ip: string): boolean {
  const [a, b] = ip.split('.').map(Number);
  return (
    a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) || a >= 224
  );
}

/** Expands any IPv6 spelling (::, embedded dotted IPv4, zone id) to eight 16-bit groups. */
function ipv6Groups(ip: string): number[] | null {
  let v = ip.toLowerCase().replace(/%.*$/, '');
  const dotted = v.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    if (!net.isIPv4(dotted[2])) return null;
    const [w, x, y, z] = dotted[2].split('.').map(Number);
    v = `${dotted[1]}${((w << 8) | x).toString(16)}:${((y << 8) | z).toString(16)}`;
  }
  const halves = v.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  if (fill < 0 || (halves.length === 1 && head.length !== 8)) return null;
  const groups = [...head, ...Array(fill).fill('0'), ...tail].map((g) => parseInt(g, 16));
  return groups.length === 8 && groups.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? groups : null;
}

/**
 * True for loopback, private, link-local, CGNAT, multicast, metadata and reserved addresses,
 * including IPv4 hidden inside IPv6 (::ffff:7f00:1, ::127.0.0.1, 64:ff9b::a00:1).
 */
function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) return isPrivateIpv4(ip);
  const g = ipv6Groups(ip);
  if (!g) return true; // unparseable: refuse
  const v4 = (hi: number, lo: number) => `${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`;
  const firstFiveZero = g.slice(0, 5).every((x) => x === 0);
  if (firstFiveZero && (g[5] === 0xffff || g[5] === 0)) {
    if (g[5] === 0 && g[6] === 0 && (g[7] === 0 || g[7] === 1)) return true; // :: and ::1
    return isPrivateIpv4(v4(g[6], g[7])); // IPv4-mapped / IPv4-compatible
  }
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) return isPrivateIpv4(v4(g[6], g[7])); // NAT64
  if ((g[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((g[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((g[0] & 0xff00) === 0xff00) return true; // multicast
  return false;
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new CloneError('Enter a full link, like https://example.com');
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new CloneError('Only http and https links can be copied');
  if (u.username || u.password) throw new CloneError('Links with embedded credentials are not allowed');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (/^(localhost|.*\.localhost|.*\.local|.*\.internal)$/i.test(host)) throw new CloneError('Local addresses cannot be copied');
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true }).catch(() => []);
  if (!addrs.length) throw new CloneError(`Could not find ${host}. Check the link.`);
  if (addrs.some((a) => isPrivateIp(a.address))) throw new CloneError('That link points to a private or local network address');
  return u;
}

export class CloneError extends Error {}

/**
 * DNS lookup used for the actual connection. Checking the name once and then letting fetch resolve
 * it again would let a hostile DNS server answer "public" for the check and "127.0.0.1" for the
 * download, so every address is checked here, at connect time.
 */
const guardedLookup = ((hostname: string, options: dnsCb.LookupOptions, callback: (...args: unknown[]) => void) => {
  dnsCb.lookup(hostname, options, (err, address, family) => {
    if (err) return callback(err, address, family);
    const list = Array.isArray(address) ? address : [{ address, family }];
    if (list.some((a) => isPrivateIp(String((a as { address: string }).address)))) {
      return callback(Object.assign(new Error('blocked private address'), { code: 'EVSPRIVATE' }), address, family);
    }
    callback(null, address, family);
  });
}) as unknown as net.LookupFunction;

interface RawResponse {
  status: number;
  location?: string;
  type: string;
  length: number;
  body: http.IncomingMessage;
}

function request(u: URL, accept: string, signal: AbortSignal): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.request(
      u,
      { method: 'GET', headers: { 'User-Agent': UA, Accept: accept, 'Accept-Encoding': 'identity' }, lookup: guardedLookup, signal },
      (res) =>
        resolve({
          status: res.statusCode ?? 0,
          location: typeof res.headers.location === 'string' ? res.headers.location : undefined,
          type: String(res.headers['content-type'] || ''),
          length: Number(res.headers['content-length'] || 0),
          body: res,
        }),
    );
    req.on('error', reject);
    req.end();
  });
}

async function fetchText(raw: string, limit: number, accept: string): Promise<{ text: string; url: string; type: string }> {
  let current = raw;
  for (let hop = 0; hop < 6; hop++) {
    const u = await assertPublicUrl(current);
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      let res: RawResponse;
      try {
        res = await request(u, accept, ctrl.signal);
      } catch (e) {
        if ((e as { code?: string }).code === 'EVSPRIVATE') throw new CloneError('That link points to a private or local network address');
        throw new CloneError(ctrl.signal.aborted ? 'The site took too long to respond' : `Could not reach ${u.hostname}`);
      }
      if (res.status >= 300 && res.status < 400 && res.location) {
        res.body.resume();
        current = new URL(res.location, u).toString();
        continue;
      }
      if (res.status < 200 || res.status >= 300) {
        res.body.resume();
        throw new CloneError(`${u.hostname} answered ${res.status}${res.status === 403 ? ' (it blocks automated copies)' : ''}`);
      }
      if (res.length > limit) {
        res.body.destroy();
        throw new CloneError('That page is too large to copy');
      }
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of res.body as AsyncIterable<Buffer>) {
        size += chunk.byteLength;
        if (size > limit) {
          res.body.destroy();
          throw new CloneError('That page is too large to copy');
        }
        chunks.push(chunk);
      }
      return { text: Buffer.concat(chunks).toString('utf8'), url: u.toString(), type: res.type };
    } catch (e) {
      if (e instanceof CloneError) throw e;
      throw new CloneError(ctrl.signal.aborted ? 'The site took too long to respond' : `Could not reach ${u.hostname}`);
    } finally {
      clearTimeout(t);
    }
  }
  throw new CloneError('Too many redirects');
}

/* ------------------------------------------------------------------ */
/* Rewriting                                                             */
/* ------------------------------------------------------------------ */
const absolutize = (ref: string, base: string): string => {
  const r = ref.trim();
  if (!r || /^(data:|blob:|#|mailto:|tel:)/i.test(r)) return r;
  if (/^(javascript|vbscript):/i.test(r)) return '#';
  try {
    return new URL(r, base).toString();
  } catch {
    return r;
  }
};

function rewriteCssUrls(css: string, base: string): string {
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (_m, q, ref) => `url(${q}${absolutize(ref, base)}${q})`);
}

async function expandImports(css: string, base: string, depth = 0): Promise<string> {
  if (depth > 1) return css;
  const imports = [...css.matchAll(/@import\s+(?:url\()?\s*['"]?([^'")\s;]+)['"]?\s*\)?[^;]*;/gi)].slice(0, 6);
  let out = css;
  for (const m of imports) {
    try {
      const href = absolutize(m[1], base);
      const { text, url } = await fetchText(href, MAX_CSS, 'text/css,*/*;q=0.1');
      out = out.replace(m[0], await expandImports(rewriteCssUrls(text, url), url, depth + 1));
    } catch {
      /* keep the @import; the browser may still load it */
    }
  }
  return out;
}

const attr = (tag: string, name: string): string | null => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? (m[2] ?? m[3] ?? m[4] ?? '') : null;
};

/* ------------------------------------------------------------------ */
/* Token extraction                                                      */
/* ------------------------------------------------------------------ */
const toHex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
function normColor(c: string): string | null {
  const s = c.trim().toLowerCase();
  let m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})([0-9a-f]{2})?$/);
  if (m) {
    const h = m[1].length === 3 ? m[1].split('').map((x) => x + x).join('') : m[1];
    if (m[2] && parseInt(m[2], 16) < 128) return null;
    return `#${h}`;
  }
  m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) {
    if (m[4] !== undefined) {
      const a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      if (a < 0.5) return null;
    }
    return toHex(+m[1], +m[2], +m[3]);
  }
  return null;
}
const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const lum = (hex: string) => {
  const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = rgbOf(hex);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const sat = (hex: string) => {
  const [r, g, b] = rgbOf(hex).map((v) => v / 255);
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  return mx === 0 ? 0 : (mx - mn) / mx;
};

function firstDecl(css: string, selectorRe: RegExp, prop: string): string | null {
  const re = new RegExp(`(^|[},])\\s*([^{}]*?)\\{([^{}]*)\\}`, 'g');
  for (const m of css.matchAll(re)) {
    if (!selectorRe.test(m[2])) continue;
    const d = m[3].match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;!]+)`, 'i'));
    if (d) return d[1].trim();
  }
  return null;
}

export function extractTokens(css: string, html: string): { tokens: CloneTokens; brand: BrandStyleData } {
  const counts = new Map<string, number>();
  for (const m of css.matchAll(/#[0-9a-f]{3,8}\b|rgba?\([^)]{5,40}\)/gi)) {
    const hex = normColor(m[0]);
    if (hex) counts.set(hex, (counts.get(hex) ?? 0) + 1);
  }
  const palette = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 16).map(([hex, count]) => ({ hex, count }));

  const fontsRaw = [...css.matchAll(/font-family\s*:\s*([^;}]+)/gi)].map((m) => m[1].trim().replace(/\s*!important/, ''));
  const fontCounts = new Map<string, number>();
  for (const f of fontsRaw) {
    if (/var\(|inherit|initial|unset/.test(f)) continue;
    if (/icon|awesome|glyph|symbol|fontello|dashicons|swiper/i.test(f)) continue; // icon fonts are not type
    if (/^(sans-serif|serif|monospace|system-ui|cursive|fantasy)$/i.test(f.trim())) continue; // bare generics
    fontCounts.set(f, (fontCounts.get(f) ?? 0) + 1);
  }
  const fonts = [...fontCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([f]) => f);

  const radii = [...css.matchAll(/border-radius\s*:\s*([\d.]+)(px|rem)/gi)].map((m) => (m[2] === 'rem' ? +m[1] * 16 : +m[1])).filter((n) => n > 0 && n < 64).sort((a, b) => a - b);
  const radius = radii.length ? Math.round(radii[Math.floor(radii.length / 2)]) : null;

  const cssVars = [...css.matchAll(/(--[\w-]{2,40})\s*:\s*([^;}{]{1,80})/g)].slice(0, 400);
  const seenVars = new Set<string>();
  const vars = cssVars.filter((m) => !seenVars.has(m[1]) && seenVars.add(m[1])).slice(0, 40).map((m) => ({ name: m[1], value: m[2].trim() }));

  const bodyBg = normColor(firstDecl(css, /(^|,)\s*(html|body|:root)\s*($|,)/i, 'background(?:-color)?')?.split(/\s+/)[0] ?? '') ?? null;
  const bodyFg = normColor(firstDecl(css, /(^|,)\s*(html|body|:root)\s*($|,)/i, 'color') ?? '') ?? null;
  const neutrals = palette.filter((p) => sat(p.hex) < 0.12);
  const chroma = palette.filter((p) => sat(p.hex) >= 0.25 && lum(p.hex) > 0.03 && lum(p.hex) < 0.9);
  const canvas = bodyBg ?? neutrals.find((p) => lum(p.hex) > 0.85)?.hex ?? '#ffffff';
  const isDark = lum(canvas) < 0.2;
  const text = bodyFg ?? (isDark ? neutrals.find((p) => lum(p.hex) > 0.7)?.hex : neutrals.find((p) => lum(p.hex) < 0.05)?.hex) ?? (isDark ? '#f4f4f5' : '#111114');
  const mid = neutrals.filter((p) => lum(p.hex) > 0.12 && lum(p.hex) < 0.5);
  const surface = neutrals.find((p) => p.hex !== canvas && Math.abs(lum(p.hex) - lum(canvas)) < 0.08)?.hex ?? canvas;
  const border = neutrals.find((p) => p.hex !== canvas && p.hex !== surface && Math.abs(lum(p.hex) - lum(canvas)) < 0.25)?.hex ?? (isDark ? '#2a2a30' : '#e4e4e7');
  const bodyFont = firstDecl(css, /(^|,)\s*(html|body)\s*($|,)/i, 'font-family');
  const usableBody = bodyFont && !/var\(|icon/i.test(bodyFont) ? bodyFont : null;
  const fontStack = (usableBody ?? fonts[0] ?? 'system-ui, sans-serif').replace(/\s*!important/, '').slice(0, 120);
  const displayFont = (firstDecl(css, /(^|,)\s*h1\b/i, 'font-family') ?? fonts[1] ?? fontStack).slice(0, 120);
  const titleShadow = /box-shadow\s*:\s*(?!none)[^;]*\d/i.test(css);

  const brand: BrandStyleData = {
    canvas,
    surface,
    text,
    muted: mid[0]?.hex ?? (isDark ? '#9a9aa5' : '#6b6b76'),
    primary: chroma[0]?.hex ?? (isDark ? '#f4f4f5' : '#111114'),
    accent: chroma[1]?.hex ?? chroma[0]?.hex ?? '#3b82f6',
    border,
    radius: radius ?? 8,
    fontSans: fontStack,
    fontDisplay: /var\(/.test(displayFont) ? fontStack : displayFont,
    shadow: titleShadow ? 'soft' : 'none',
    isDark,
  };
  void html;
  return { tokens: { palette, fonts, radius, cssVars: vars }, brand };
}

const ACTIVE_ELEMENTS = 'script|iframe|frame|frameset|object|embed|applet|portal';
const URL_ATTRS = 'href|src|action|formaction|xlink:href|poster|data|background|ping|codebase';

/** Decodes the entity and whitespace tricks browsers undo before reading a URL (jav&#x61;script:). */
function urlScheme(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);?/g, (_m, d) => String.fromCodePoint(Number(d)))
    .replace(/&(tab|newline);/gi, '')
    .replace(/&colon;/gi, ':')
    .replace(/[\u0000-\u0020\u007f]+/g, '')
    .toLowerCase();
}

/**
 * Removes everything in a copied page that could run code when the copy is opened in the studio:
 * script-like elements (including loose end tags such as </script >), every on* handler (quoted
 * or not), srcdoc, and javascript:/vbscript:/data:text/html URLs. It repeats until the page stops
 * changing, so pieces that join into a new tag after one pass (<scr<script></script>ipt>) are
 * caught too.
 */
export function stripActiveContent(input: string): string {
  let html = input;
  for (let pass = 0; pass < 20; pass++) {
    const before = html;
    html = html
      .replace(new RegExp(`<(${ACTIVE_ELEMENTS})\\b[\\s\\S]*?<\\/\\1\\b[^>]*>`, 'gi'), '')
      .replace(new RegExp(`<\\/?(${ACTIVE_ELEMENTS})\\b[^>]*>?`, 'gi'), '')
      .replace(/([\s"'/])on[a-z0-9_:-]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '$1')
      .replace(/([\s"'/])srcdoc\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '$1')
      .replace(new RegExp(`([\\s"'/])(${URL_ATTRS})\\s*=\\s*("[^"]*"|'[^']*'|[^\\s>]+)`, 'gi'), (m, lead, name, raw) => {
        const value = /^["']/.test(raw) ? raw.slice(1, -1) : raw;
        return /^(javascript|vbscript|livescript|data:text\/html|data:image\/svg)/.test(urlScheme(value)) ? `${lead}${name}="#"` : m;
      });
    if (html === before) return html;
  }
  // Still changing after 20 passes: something is fighting the cleanup, so drop every tag that could run.
  return html.replace(/<[^>]*(script|on[a-z]+\s*=|javascript:)[^>]*>/gi, '');
}

function outlineOf(html: string): string[] {
  const out: string[] = [];
  const body = stripActiveContent(html).replace(/<style\b[\s\S]*?<\/style\b[^>]*>/gi, '');
  for (const m of body.matchAll(/<(header|nav|main|section|article|aside|footer|h1|h2|h3)\b[^>]*>([\s\S]{0,400}?)<\/\1>|<(header|nav|section|footer)\b/gi)) {
    const tag = (m[1] || m[3]).toLowerCase();
    if (/^h[1-3]$/.test(tag)) {
      const text = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (text) out.push(`${tag}: ${text.slice(0, 90)}`);
    } else out.push(`<${tag}>`);
    if (out.length >= 40) break;
  }
  return out.filter((v, i, a) => !(v.startsWith('<') && a[i - 1] === v));
}

/* ------------------------------------------------------------------ */
/* Main                                                                  */
/* ------------------------------------------------------------------ */
export async function cloneSite(rawUrl: string, rootDir: string): Promise<CloneResult> {
  const page = await fetchText(rawUrl.trim(), MAX_HTML, 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1');
  if (!/html|xml/i.test(page.type) && !/<html|<!doctype/i.test(page.text.slice(0, 2000))) throw new CloneError('That link is not a web page');
  const base = (() => {
    const b = page.text.match(/<base\b[^>]*href\s*=\s*["']([^"']+)["']/i);
    return b ? absolutize(b[1], page.url) : page.url;
  })();
  let html = page.text;
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? new URL(page.url).hostname).replace(/\s+/g, ' ').trim().slice(0, 120);

  // Stylesheets → inline
  const cssParts: string[] = [];
  let stylesheets = 0;
  const linkTags = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]).filter((t) => /rel\s*=\s*["']?[^"'>]*stylesheet/i.test(t));
  for (const tag of linkTags) {
    const href = attr(tag, 'href');
    if (!href || stylesheets >= MAX_STYLESHEETS) {
      html = html.replace(tag, '');
      continue;
    }
    const media = attr(tag, 'media');
    try {
      const abs = absolutize(href, base);
      const { text, url } = await fetchText(abs, MAX_CSS, 'text/css,*/*;q=0.1');
      const css = await expandImports(rewriteCssUrls(text, url), url);
      cssParts.push(css);
      stylesheets++;
      html = html.replace(tag, `<style data-vs-from="${abs.replace(/"/g, '&quot;')}">${media && media !== 'all' ? `@media ${media}{${css}}` : css}</style>`);
    } catch {
      html = html.replace(tag, tag.replace(/href\s*=\s*(["']?)([^"'\s>]+)\1/i, (_m, q, h) => `href=${q || '"'}${absolutize(h, base)}${q || '"'}`));
    }
  }
  // Inline <style> blocks: rewrite urls, collect for tokens
  html = html.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (m, attrs, css) => {
    if (/data-vs-from/.test(attrs)) return m;
    const fixed = rewriteCssUrls(css, base);
    cssParts.push(fixed);
    return `<style${attrs}>${fixed}</style>`;
  });

  // Remove scripts and things that would break or phone home from a static copy
  const scriptsRemoved = (html.match(/<script\b/gi) || []).length;
  html = html
    .replace(/<noscript\b[^>]*>([\s\S]*?)<\/noscript\s*>/gi, '$1')
    .replace(/<base\b[^>]*>/gi, '')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?(content-security-policy|refresh)["']?[^>]*>/gi, '')
    .replace(/<link\b[^>]*rel\s*=\s*["']?(preload|modulepreload|prefetch|dns-prefetch|preconnect|manifest|import)["']?[^>]*>/gi, '')
    .replace(/\s(integrity|nonce)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  html = stripActiveContent(html);

  // Absolute asset URLs
  let images = 0;
  html = html.replace(/\s(src|href|poster|action|data-src)\s*=\s*("([^"]*)"|'([^']*)')/gi, (_m, name, _q, d, s) => {
    const v = d ?? s ?? '';
    if (name.toLowerCase() === 'src') images++;
    return ` ${name}="${absolutize(v, base).replace(/"/g, '&quot;')}"`;
  });
  html = html.replace(/\s(srcset|data-srcset)\s*=\s*("([^"]*)"|'([^']*)')/gi, (_m, name, _q, d, s) => {
    const v = (d ?? s ?? '')
      .split(',')
      .map((part: string) => {
        const [u, ...rest] = part.trim().split(/\s+/);
        return [absolutize(u, base), ...rest].join(' ');
      })
      .join(', ');
    return ` ${name}="${v.replace(/"/g, '&quot;')}"`;
  });
  html = html.replace(/\sstyle\s*=\s*"([^"]*url\([^"]*)"/gi, (_m, css) => ` style="${rewriteCssUrls(css, base)}"`);

  const stamp = new Date().toISOString();
  const header = `<!-- Static copy of ${page.url} made by VibeStudio on ${stamp}. Scripts removed; images and fonts load from the original site. Use only with permission from the site owner. -->\n`;
  html = header + html;

  const host = new URL(page.url).hostname.replace(/^www\./, '').replace(/[^a-z0-9.-]/gi, '-');
  const slug = `${host}-${stamp.slice(0, 16).replace(/[-:T]/g, '')}`;
  const relFolder = `vibestudio-clones/${slug}`;
  const folder = path.join(rootDir, 'vibestudio-clones', slug);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'index.html'), html, 'utf8');
  fs.writeFileSync(
    path.join(folder, 'SOURCE.md'),
    `# ${title}\n\nCopied from ${page.url} on ${stamp} by VibeStudio for reference.\n\nThe original design, text and images belong to their owners. Use this copy only for sites you own or have permission to reuse; otherwise treat it as inspiration and rebuild with your own content.\n`,
    'utf8',
  );

  const allCss = cssParts.join('\n');
  const { tokens, brand } = extractTokens(allCss, html);
  const outline = outlineOf(page.text);
  const brief = [
    `Rebuild the layout and visual style of ${page.url} ("${title}") in this project's own stack and components, using our own copy and images.`,
    `A static reference copy is in ${relFolder}/index.html.`,
    `Design tokens: canvas ${brand.canvas}, text ${brand.text}, primary ${brand.primary}, accent ${brand.accent}, border ${brand.border}, radius ${brand.radius}px, body font ${brand.fontSans}, display font ${brand.fontDisplay}.`,
    outline.length ? `Page structure, top to bottom:\n- ${outline.slice(0, 24).join('\n- ')}` : '',
    'Keep it responsive at every width, keep text contrast at WCAG AA, and do not copy third-party logos, photos or text.',
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    url: rawUrl,
    finalUrl: page.url,
    title,
    folder,
    relFolder,
    previewPath: `/preview/${relFolder}/index.html`,
    bytes: Buffer.byteLength(html),
    stylesheets,
    images,
    scriptsRemoved,
    tokens,
    brand,
    outline,
    brief,
  };
}

export const __test = { isPrivateIp, assertPublicUrl, rewriteCssUrls, stripActiveContent };
