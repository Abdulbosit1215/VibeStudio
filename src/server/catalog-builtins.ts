/**
 * Built-in store catalog (ships with VibeStudio, read-only; users duplicate to edit).
 *
 * Provenance:
 * - Brand style presets, original color schemes, backgrounds, blueprints, CRM templates/components,
 *   interactive components and motion prompts are original VibeStudio content.
 * - Open-source palettes reproduce published color values with attribution; each repository's
 *   license was checked against the GitHub API (see data/verified-sources.json).
 * - Prompt-library layout and "prompt + visual demo" pairing are structurally inspired by
 *   motion-prompt galleries; no third-party prompt text or media is reproduced.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  BackgroundData,
  BrandStyleData,
  CatalogItem,
  PromptData,
  SchemeData,
  SchemePalette,
  SpecData,
  VerifiedSource,
} from '../shared/store-types.js';

const T = '2026-12-08T00:00:00.000Z';
function item(p: Omit<CatalogItem, 'origin' | 'createdAt' | 'updatedAt' | 'tags'> & { tags?: string[] }): CatalogItem {
  return { tags: [], origin: 'builtin', createdAt: T, updatedAt: T, ...p };
}

/* ------------------------------------------------------------------ */
/* Brand style presets (original)                                        */
/* ------------------------------------------------------------------ */
type B = [id: string, title: string, summary: string, tags: string[], d: BrandStyleData];
const SANS = "'Inter', system-ui, sans-serif";
const brand = (
  canvas: string, surface: string, text: string, muted: string, primary: string, accent: string, border: string,
  radius: number, fontSans: string, fontDisplay: string, shadow: BrandStyleData['shadow'], isDark: boolean,
): BrandStyleData => ({ canvas, surface, text, muted, primary, accent, border, radius, fontSans, fontDisplay, shadow, isDark });

const BRANDS: B[] = [
  ['nordic-minimal', 'Nordic Minimal', 'Quiet off-white canvas, ink type, one cool accent. Lots of air.', ['minimal', 'light', 'saas'],
    brand('#f7f7f5', '#ffffff', '#1d1d1f', '#6e6e73', '#2f6fed', '#14b8a6', '#e5e5e2', 10, SANS, "'Inter Tight', 'Inter', sans-serif", 'soft', false)],
  ['editorial-serif', 'Editorial Serif', 'Magazine rhythm: serif display, warm paper, burgundy links.', ['editorial', 'serif', 'light'],
    brand('#fbf8f3', '#ffffff', '#1b1a17', '#6b665c', '#8a1c2b', '#c08a2d', '#e8e1d5', 4, "'Source Serif 4', Georgia, serif", "'Playfair Display', Georgia, serif", 'none', false)],
  ['neo-brutalist', 'Neo-Brutalist', 'Hard black borders, offset shadows, loud yellow and blunt type.', ['brutalist', 'bold', 'light'],
    brand('#fffdf2', '#ffffff', '#0a0a0a', '#3f3f3f', '#ffd400', '#ff4f3a', '#0a0a0a', 0, "'Space Grotesk', system-ui, sans-serif", "'Archivo Black', 'Space Grotesk', sans-serif", 'hard', false)],
  ['glass-aurora', 'Glass Aurora', 'Deep night canvas, frosted panels, cobalt-to-cyan glow.', ['glass', 'dark', 'gradient'],
    brand('#070712', '#14142a', '#eef0ff', '#9aa0c8', '#3b82f6', '#22d3ee', '#2a2a4a', 16, SANS, "'Sora', 'Inter', sans-serif", 'lifted', true)],
  ['fintech-trust', 'Fintech Trust', 'Navy and emerald, tabular numbers, dense but calm.', ['finance', 'trust', 'light'],
    brand('#f5f7fb', '#ffffff', '#0b1b33', '#5a6b85', '#0b5cff', '#10b981', '#dfe5ef', 8, "'IBM Plex Sans', system-ui, sans-serif", "'IBM Plex Sans', sans-serif", 'soft', false)],
  ['developer-terminal', 'Developer Terminal', 'Monospace everything, phosphor green on charcoal.', ['developer', 'mono', 'dark'],
    brand('#0d1117', '#161b22', '#e6edf3', '#8b949e', '#3fb950', '#d29922', '#30363d', 6, "'JetBrains Mono', ui-monospace, monospace", "'JetBrains Mono', monospace", 'none', true)],
  ['luxury-noir', 'Luxury Noir', 'Black lacquer, champagne gold, wide-tracked caps.', ['luxury', 'dark', 'premium'],
    brand('#0b0a09', '#16140f', '#f4efe6', '#a39b8b', '#c9a45c', '#e8d5a8', '#2b271f', 2, "'Cormorant Garamond', Georgia, serif", "'Cormorant Garamond', serif", 'none', true)],
  ['playful-pop', 'Playful Pop', 'Bubbly radii, candy palette, bouncy feel.', ['playful', 'colorful', 'light'],
    brand('#fff7fb', '#ffffff', '#2a1440', '#7a6390', '#ff3d8b', '#0ea5e9', '#f3dcea', 22, "'Nunito', system-ui, sans-serif", "'Fredoka', 'Nunito', sans-serif", 'lifted', false)],
  ['organic-wellness', 'Organic Wellness', 'Sage, clay and oat. Soft corners, gentle shadows.', ['wellness', 'organic', 'light'],
    brand('#f6f3ec', '#fffdf8', '#2e3a2f', '#6f7a68', '#5a7d5a', '#c47b5a', '#e4ddcf', 18, "'DM Sans', system-ui, sans-serif", "'Fraunces', Georgia, serif", 'soft', false)],
  ['corporate-clean', 'Corporate Clean', 'Neutral greys, confident blue, conventional grid.', ['corporate', 'b2b', 'light'],
    brand('#f8fafc', '#ffffff', '#0f172a', '#64748b', '#1d4ed8', '#0ea5e9', '#e2e8f0', 8, SANS, SANS, 'soft', false)],
  ['gaming-neon', 'Gaming Neon', 'Black stage, acid green and hot magenta, sharp edges.', ['gaming', 'neon', 'dark'],
    brand('#050508', '#11111a', '#f5f5ff', '#8c8ca6', '#39ff88', '#ff2bd6', '#26263a', 4, "'Rajdhani', 'Inter', sans-serif", "'Orbitron', 'Rajdhani', sans-serif", 'lifted', true)],
  ['swiss-grid', 'Swiss Grid', 'Red, black, white. Strict grid and big grotesk.', ['swiss', 'typographic', 'light'],
    brand('#ffffff', '#f4f4f4', '#000000', '#555555', '#e30613', '#000000', '#dddddd', 0, "'Helvetica Neue', Arial, sans-serif", "'Helvetica Neue', Arial, sans-serif", 'none', false)],
  ['retro-paper', 'Retro Paper', 'Cream stock, faded teal and tomato, typewriter details.', ['retro', 'warm', 'light'],
    brand('#f3ead7', '#fbf5e8', '#2b2620', '#7a6f60', '#2f7f7a', '#d9533b', '#ddd0b6', 6, "'Courier Prime', 'Courier New', monospace", "'Abril Fatface', Georgia, serif", 'none', false)],
  ['medical-calm', 'Medical Calm', 'Clinical whites, reassuring teal, accessible contrast.', ['health', 'calm', 'light'],
    brand('#f4f9fa', '#ffffff', '#0e2a33', '#5b7680', '#0f8b8d', '#3b82f6', '#d9e8eb', 12, "'Source Sans 3', system-ui, sans-serif", "'Source Sans 3', sans-serif", 'soft', false)],
  ['creator-gradient', 'Creator Gradient', 'Sunset gradient CTAs on near-black, friendly rounded type.', ['creator', 'gradient', 'dark'],
    brand('#0e0b14', '#1a1524', '#fbf7ff', '#a99cbd', '#ff6a3d', '#ff3d9a', '#2d2440', 14, "'Plus Jakarta Sans', system-ui, sans-serif", "'Plus Jakarta Sans', sans-serif", 'lifted', true)],
  ['architect-mono', 'Architect Mono', 'Concrete greys, hairlines, one safety-orange accent.', ['architecture', 'mono', 'light'],
    brand('#ededeb', '#f7f7f5', '#111111', '#6b6b68', '#ff5a1f', '#111111', '#cfcfcb', 0, "'Manrope', system-ui, sans-serif", "'Manrope', sans-serif", 'none', false)],
  ['eco-earth', 'Eco Earth', 'Forest greens and soil browns for climate and outdoor brands.', ['eco', 'nature', 'dark'],
    brand('#10170f', '#1a241a', '#eef3e8', '#9cab95', '#7cc26b', '#d6a45c', '#2a3829', 12, "'Work Sans', system-ui, sans-serif", "'Bricolage Grotesque', 'Work Sans', sans-serif", 'soft', true)],
  ['kids-bright', 'Kids Bright', 'Primary colors, chunky buttons, very round.', ['kids', 'education', 'light'],
    brand('#fffaf0', '#ffffff', '#1f2a44', '#5d6884', '#2f80ed', '#ffb703', '#ffe8c2', 24, "'Baloo 2', system-ui, sans-serif", "'Baloo 2', sans-serif", 'hard', false)],
  ['space-deep', 'Space Deep', 'Ink-blue void, starlight text, electric cobalt.', ['space', 'tech', 'dark'],
    brand('#03060f', '#0b1222', '#e7ecff', '#8590b3', '#3d7bff', '#9b6bff', '#1b2540', 10, "'Space Grotesk', system-ui, sans-serif", "'Space Grotesk', sans-serif", 'lifted', true)],
  ['law-finance', 'Law & Finance', 'Oxblood, ivory and slate — traditional and serious.', ['legal', 'traditional', 'light'],
    brand('#faf8f4', '#ffffff', '#1c1f24', '#5f6670', '#6b1d2a', '#2f4858', '#e6e1d8', 3, "'Libre Franklin', system-ui, sans-serif", "'Libre Baskerville', Georgia, serif", 'none', false)],
  ['fashion-editorial', 'Fashion Editorial', 'High-contrast black/white with a single blush tone.', ['fashion', 'editorial', 'light'],
    brand('#ffffff', '#f7f3f1', '#0a0a0a', '#6d6d6d', '#0a0a0a', '#e8b4b8', '#e9e4e1', 0, "'Jost', system-ui, sans-serif", "'Bodoni Moda', Georgia, serif", 'none', false)],
  ['food-warm', 'Food Warm', 'Tomato, butter and basil on warm cream.', ['food', 'warm', 'light'],
    brand('#fff8ef', '#ffffff', '#2d1d12', '#7d6655', '#e4572e', '#3f8f4f', '#f1e2cf', 14, "'Outfit', system-ui, sans-serif", "'Recoleta', 'Fraunces', Georgia, serif", 'soft', false)],
  ['coastal-estate', 'Coastal Estate', 'Sand, sea-glass and navy for property and travel.', ['real-estate', 'travel', 'light'],
    brand('#f5f2ec', '#ffffff', '#13263a', '#64748b', '#1f4e79', '#4fb3a9', '#e3ddd2', 10, "'Lato', system-ui, sans-serif", "'Marcellus', Georgia, serif", 'soft', false)],
  ['saas-indigo', 'SaaS Cobalt', 'Cobalt primary, slate neutrals, crisp product UI.', ['saas', 'product', 'light'],
    brand('#f7f8fc', '#ffffff', '#111827', '#6b7280', '#2563eb', '#06b6d4', '#e5e7eb', 10, SANS, "'Inter Tight', 'Inter', sans-serif", 'soft', false)],
];

/* ------------------------------------------------------------------ */
/* Color schemes                                                        */
/* ------------------------------------------------------------------ */
const pal = (bg: string, surface: string, text: string, muted: string, primary: string, accent: string, border: string): SchemePalette =>
  ({ bg, surface, text, muted, primary, accent, border });

interface S { id: string; title: string; summary: string; tags: string[]; d: SchemeData; repo?: string; license?: string }
const SCHEMES: S[] = [
  // Open-source palettes (values as published by each project; licenses verified via GitHub API)
  { id: 'nord', title: 'Nord', summary: 'Arctic, north-bluish palette with frost accents.', tags: ['cool', 'calm', 'open-source'], repo: 'nordtheme/nord', license: 'MIT',
    d: { light: pal('#eceff4', '#e5e9f0', '#2e3440', '#4c566a', '#5e81ac', '#b48ead', '#d8dee9'), dark: pal('#2e3440', '#3b4252', '#eceff4', '#d8dee9', '#88c0d0', '#b48ead', '#4c566a') } },
  { id: 'dracula', title: 'Dracula', summary: 'Purple-forward dark theme with pink and cyan highlights.', tags: ['purple', 'contrast', 'open-source'], repo: 'dracula/dracula-theme', license: 'MIT',
    d: { light: pal('#fffbeb', '#f5f0dc', '#1f1f1f', '#635d97', '#644ac9', '#a3144d', '#e0dbc4'), dark: pal('#282a36', '#343746', '#f8f8f2', '#6272a4', '#bd93f9', '#ff79c6', '#44475a') } },
  { id: 'solarized', title: 'Solarized', summary: 'Precision colors with fixed lightness relationships.', tags: ['classic', 'balanced', 'open-source'], repo: 'altercation/solarized', license: 'MIT',
    d: { light: pal('#fdf6e3', '#eee8d5', '#586e75', '#93a1a1', '#268bd2', '#d33682', '#e4ddc8'), dark: pal('#002b36', '#073642', '#93a1a1', '#586e75', '#268bd2', '#2aa198', '#0b4452') } },
  { id: 'catppuccin', title: 'Catppuccin (Latte / Mocha)', summary: 'Soothing pastels: Latte for light, Mocha for dark.', tags: ['pastel', 'soft', 'open-source'], repo: 'catppuccin/catppuccin', license: 'MIT',
    d: { light: pal('#eff1f5', '#e6e9ef', '#4c4f69', '#6c6f85', '#8839ef', '#ea76cb', '#ccd0da'), dark: pal('#1e1e2e', '#181825', '#cdd6f4', '#a6adc8', '#cba6f7', '#f5c2e7', '#313244') } },
  { id: 'rose-pine', title: 'Rosé Pine (Dawn / Main)', summary: 'All natural pine, faux fur and a bit of soho vibes.', tags: ['muted', 'elegant', 'open-source'], repo: 'rose-pine/rose-pine-theme', license: 'MIT',
    d: { light: pal('#faf4ed', '#fffaf3', '#575279', '#9893a5', '#907aa9', '#b4637a', '#f2e9e1'), dark: pal('#191724', '#1f1d2e', '#e0def4', '#908caa', '#c4a7e7', '#eb6f92', '#26233a') } },
  { id: 'tokyo-night', title: 'Tokyo Night (Day / Night)', summary: 'Neon-lit city at night; crisp blue and violet.', tags: ['blue', 'neon', 'open-source'], repo: 'tokyo-night/tokyo-night-vscode-theme', license: 'MIT',
    d: { light: pal('#e1e2e7', '#d5d6db', '#3760bf', '#6172b0', '#2e7de9', '#9854f1', '#c4c8da'), dark: pal('#1a1b26', '#24283b', '#c0caf5', '#565f89', '#7aa2f7', '#bb9af7', '#292e42') } },
  { id: 'everforest', title: 'Everforest', summary: 'Green-based, low-contrast and easy on the eyes.', tags: ['green', 'nature', 'open-source'], repo: 'sainnhe/everforest', license: 'MIT',
    d: { light: pal('#fdf6e3', '#f4f0d9', '#5c6a72', '#939f91', '#8da101', '#35a77c', '#e6e2cc'), dark: pal('#2d353b', '#343f44', '#d3c6aa', '#859289', '#a7c080', '#83c092', '#475258') } },
  { id: 'flexoki', title: 'Flexoki', summary: 'Inky analog palette inspired by printing on paper.', tags: ['ink', 'paper', 'open-source'], repo: 'kepano/flexoki', license: 'MIT',
    d: { light: pal('#fffcf0', '#f2f0e5', '#100f0f', '#6f6e69', '#205ea6', '#a02f6f', '#e6e4d9'), dark: pal('#100f0f', '#1c1b1a', '#cecdc3', '#878580', '#4385be', '#ce5d97', '#282726') } },
  { id: 'kanagawa', title: 'Kanagawa (Lotus / Wave)', summary: 'Inspired by the colors of a famous woodblock wave print.', tags: ['japanese', 'warm', 'open-source'], repo: 'rebelot/kanagawa.nvim', license: 'MIT',
    d: { light: pal('#f2ecbc', '#e5ddb0', '#545464', '#8a8980', '#4d699b', '#b35b79', '#dcd5ac'), dark: pal('#1f1f28', '#2a2a37', '#dcd7ba', '#727169', '#7e9cd8', '#d27e99', '#363646') } },
  // Original VibeStudio schemes
  { id: 'graphite-iris', title: 'Graphite Cobalt', summary: 'VibeStudio’s own palette: graphite neutrals with the logo’s cobalt blue.', tags: ['neutral', 'product'],
    d: { light: pal('#f3f3f5', '#ffffff', '#18181c', '#55555f', '#2563eb', '#0ea5e9', '#e1e1e6'), dark: pal('#0c0c0e', '#18181c', '#f3f3f5', '#a4a4ad', '#3b82f6', '#22d3ee', '#26262c') } },
  { id: 'sandstone', title: 'Sandstone', summary: 'Desert neutrals with terracotta and sage.', tags: ['warm', 'earthy'],
    d: { light: pal('#f7f1e8', '#fffaf2', '#2f2620', '#7b6c5e', '#c2643c', '#6f8f6a', '#e8dccb'), dark: pal('#1c1814', '#26201b', '#f1e8dc', '#a8998a', '#e08a5f', '#93b48d', '#3a3129') } },
  { id: 'glacier', title: 'Glacier', summary: 'Icy blues and crisp whites, very airy.', tags: ['cool', 'clean'],
    d: { light: pal('#f2f8fc', '#ffffff', '#0d2436', '#5a7387', '#1683d8', '#4fd1c5', '#d9e8f2'), dark: pal('#07131d', '#0e1f2d', '#e3f1fb', '#88a3b8', '#4aa8f0', '#5eead4', '#18303f') } },
  { id: 'moss', title: 'Moss', summary: 'Mossy greens with a sunflower highlight.', tags: ['green', 'organic'],
    d: { light: pal('#f4f6ef', '#ffffff', '#1f2a1c', '#66735f', '#4c7a34', '#e0a526', '#dfe5d5'), dark: pal('#11160f', '#1a2117', '#e5ecdc', '#97a48d', '#86bb64', '#f2c14e', '#2a3424') } },
  { id: 'ember', title: 'Ember', summary: 'Charcoal and glowing orange for bold launches.', tags: ['bold', 'warm'],
    d: { light: pal('#faf6f3', '#ffffff', '#1f1612', '#77655b', '#e8590c', '#c2255c', '#eee2da'), dark: pal('#120d0b', '#1d1512', '#f7ece6', '#a89489', '#ff7a2f', '#f0568c', '#34261f') } },
  { id: 'lagoon', title: 'Lagoon', summary: 'Tropical teal with coral pops.', tags: ['fresh', 'colorful'],
    d: { light: pal('#effaf8', '#ffffff', '#0b2b2a', '#55787a', '#0e9f97', '#ff6f61', '#d3ece8'), dark: pal('#061716', '#0c2422', '#ddf5f2', '#80a9a6', '#2dd4bf', '#ff8a7a', '#163a37') } },
  { id: 'plum-noir', title: 'Plum Noir', summary: 'Velvet plum darks with rose gold.', tags: ['luxury', 'moody'],
    d: { light: pal('#f8f3f7', '#ffffff', '#2a1426', '#7a6176', '#8e2c7f', '#c9876b', '#eadbe6'), dark: pal('#130a12', '#1f111d', '#f5e8f2', '#a98da4', '#d36ac2', '#e3a487', '#36202f') } },
  { id: 'citrus-pop', title: 'Citrus Pop', summary: 'Lime, tangerine and grape — high energy.', tags: ['playful', 'vivid'],
    d: { light: pal('#fbfdf2', '#ffffff', '#1d2410', '#677253', '#65a30d', '#f97316', '#e7eed2'), dark: pal('#0e1207', '#171e0c', '#eff6dc', '#9fae84', '#a3e635', '#fb923c', '#283318') } },
  { id: 'mono-ink', title: 'Mono Ink', summary: 'Pure grayscale with ink-black accents. Content first.', tags: ['monochrome', 'minimal'],
    d: { light: pal('#fafafa', '#ffffff', '#0a0a0a', '#666666', '#0a0a0a', '#555555', '#e5e5e5'), dark: pal('#0a0a0a', '#151515', '#f5f5f5', '#9a9a9a', '#f5f5f5', '#bdbdbd', '#262626') } },
  { id: 'coral-reef', title: 'Coral Reef', summary: 'Coral, ocean blue and sand.', tags: ['marine', 'friendly'],
    d: { light: pal('#fff7f3', '#ffffff', '#2a1b1a', '#7a6360', '#f25f5c', '#247ba0', '#f3e0d9'), dark: pal('#140c0b', '#211514', '#fbeae6', '#ad938f', '#ff7a77', '#4fa3c7', '#3a2523') } },
  { id: 'midnight-teal', title: 'Midnight Teal', summary: 'Deep teal night with mint highlights.', tags: ['dark-first', 'calm'],
    d: { light: pal('#eef6f6', '#ffffff', '#082226', '#4f6f73', '#0f766e', '#0284c7', '#d4e6e6'), dark: pal('#041416', '#0a2225', '#d8f1f0', '#79a3a5', '#34d399', '#38bdf8', '#13363a') } },
  { id: 'sakura-dawn', title: 'Sakura Dawn', summary: 'Cherry-blossom pinks with indigo ink.', tags: ['soft', 'pink'],
    d: { light: pal('#fff5f8', '#ffffff', '#2a1830', '#7d6680', '#e0457b', '#3f51b5', '#f6dde6'), dark: pal('#150b12', '#22121d', '#fbe7ef', '#b096a7', '#ff6b9d', '#7986cb', '#3b2232') } },
];

/* ------------------------------------------------------------------ */
/* Backgrounds (original CSS)                                            */
/* ------------------------------------------------------------------ */
const GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E\")";
const WAVES = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='24' viewBox='0 0 120 24'%3E%3Cpath d='M0 12c20 0 20-10 40-10s20 10 40 10 20-10 40-10' fill='none' stroke='%2394a3b8' stroke-opacity='.35' stroke-width='1.5'/%3E%3C/svg%3E\")";
const TOPO = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200' viewBox='0 0 200 200'%3E%3Cg fill='none' stroke='%23a3a3a3' stroke-opacity='.28'%3E%3Cpath d='M20 100c0-44 36-80 80-80s80 36 80 80-36 80-80 80-80-36-80-80Z'/%3E%3Cpath d='M45 100c0-30 25-55 55-55s55 25 55 55-25 55-55 55-55-25-55-55Z'/%3E%3Cpath d='M70 100c0-17 13-30 30-30s30 13 30 30-13 30-30 30-30-13-30-30Z'/%3E%3C/g%3E%3C/svg%3E\")";
type G = [id: string, title: string, summary: string, d: BackgroundData];
const BACKGROUNDS: G[] = [
  ['grad-sunset', 'Sunset Linear', 'Warm three-stop linear gradient.', { kind: 'gradient', base: '#ff7e5f', dark: true, css: 'linear-gradient(135deg, #ff7e5f 0%, #feb47b 50%, #ffd194 100%)' }],
  ['grad-ocean-depth', 'Ocean Depth', 'Vertical navy-to-teal fade.', { kind: 'gradient', base: '#0f2027', dark: true, css: 'linear-gradient(180deg, #0f2027 0%, #203a43 55%, #2c5364 100%)' }],
  ['grad-spotlight', 'Radial Spotlight', 'Soft top spotlight on a dark stage.', { kind: 'gradient', base: '#09090b', dark: true, css: 'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(59,130,246,.45), transparent 60%), #09090b' }],
  ['grad-conic-sweep', 'Conic Sweep', 'Iridescent conic sweep.', { kind: 'gradient', base: '#111', dark: true, css: 'conic-gradient(from 210deg at 50% 50%, #3b82f6, #ec4899, #f59e0b, #22c55e, #06b6d4, #3b82f6)' }],
  ['grad-duotone-mint', 'Duotone Mint', 'Two-tone mint and ink diagonal.', { kind: 'gradient', base: '#d1fae5', dark: false, css: 'linear-gradient(120deg, #d1fae5 0%, #a7f3d0 45%, #bae6fd 100%)' }],
  ['mesh-peach', 'Peach Mesh', 'Four blended radial blobs in peach, sky and rose.', { kind: 'mesh', base: '#fff1eb', dark: false, css: 'radial-gradient(at 12% 18%, #ffd6c9 0, transparent 55%), radial-gradient(at 88% 12%, #bae6fd 0, transparent 50%), radial-gradient(at 75% 85%, #fecdd3 0, transparent 55%), radial-gradient(at 18% 82%, #fde68a 0, transparent 50%), #fff1eb' }],
  ['mesh-ocean', 'Ocean Mesh', 'Cool blues and aqua mesh on navy.', { kind: 'mesh', base: '#0b1530', dark: true, css: 'radial-gradient(at 20% 25%, #1e40af 0, transparent 50%), radial-gradient(at 80% 20%, #0891b2 0, transparent 45%), radial-gradient(at 60% 85%, #1d4ed8 0, transparent 55%), #0b1530' }],
  ['mesh-lavender', 'Ice Mist', 'Pale ice blue and sky mesh.', { kind: 'mesh', base: '#f0f7ff', dark: false, css: 'radial-gradient(at 0% 0%, #bfdbfe 0, transparent 50%), radial-gradient(at 100% 0%, #bae6fd 0, transparent 50%), radial-gradient(at 50% 100%, #fbcfe8 0, transparent 55%), #f0f7ff' }],
  ['mesh-forest', 'Forest Mesh', 'Deep greens with a warm glow.', { kind: 'mesh', base: '#0b1a12', dark: true, css: 'radial-gradient(at 25% 20%, #166534 0, transparent 55%), radial-gradient(at 85% 70%, #a16207 0, transparent 50%), radial-gradient(at 10% 90%, #065f46 0, transparent 50%), #0b1a12' }],
  ['pat-dot-grid', 'Dot Grid', 'Subtle dot matrix.', { kind: 'pattern', base: '#ffffff', dark: false, size: '20px 20px', css: 'radial-gradient(circle, rgba(15,23,42,.18) 1px, transparent 1.5px), #ffffff' }],
  ['pat-line-grid', 'Blueprint Grid', 'Fine graph-paper lines.', { kind: 'pattern', base: '#0b1220', dark: true, size: '28px 28px', css: 'linear-gradient(rgba(148,163,184,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,.12) 1px, transparent 1px), #0b1220' }],
  ['pat-diagonal', 'Diagonal Stripes', 'Thin 45° stripes.', { kind: 'pattern', base: '#fafafa', dark: false, css: 'repeating-linear-gradient(45deg, rgba(0,0,0,.05) 0 2px, transparent 2px 12px), #fafafa' }],
  ['pat-checker', 'Soft Checker', 'Low-contrast checkerboard.', { kind: 'pattern', base: '#f4f4f5', dark: false, size: '32px 32px', css: 'conic-gradient(rgba(0,0,0,.04) 25%, transparent 0 50%, rgba(0,0,0,.04) 0 75%, transparent 0), #f4f4f5' }],
  ['pat-plus', 'Plus Field', 'Tiny plus marks on a grid.', { kind: 'pattern', base: '#111113', dark: true, size: '26px 26px', css: 'linear-gradient(rgba(255,255,255,.14) 1px, transparent 1px) 12px 9px / 26px 26px, linear-gradient(90deg, rgba(255,255,255,.14) 1px, transparent 1px) 9px 12px / 26px 26px, #111113' }],
  ['pat-waves', 'Line Waves', 'Repeating hand-drawn waves (inline SVG).', { kind: 'pattern', base: '#f8fafc', dark: false, size: '120px 24px', css: `${WAVES}, #f8fafc` }],
  ['pat-topo', 'Topography Rings', 'Concentric contour rings (inline SVG).', { kind: 'pattern', base: '#fafaf9', dark: false, size: '200px 200px', css: `${TOPO}, #fafaf9` }],
  ['noise-paper', 'Paper Grain', 'Fine monochrome grain on warm paper.', { kind: 'noise', base: '#f6f1e7', dark: false, size: '160px 160px', css: `${GRAIN}, #f6f1e7` }],
  ['noise-ink', 'Ink Grain', 'Film grain on near-black.', { kind: 'noise', base: '#0d0d0f', dark: true, size: '160px 160px', css: `${GRAIN}, #0d0d0f` }],
  ['noise-gradient', 'Grainy Gradient', 'Gradient with grain overlay for a printed look.', { kind: 'noise', base: '#2563eb', dark: true, size: '160px 160px, cover', css: `${GRAIN}, linear-gradient(135deg, #2563eb, #db2777)` }],
  ['layer-vignette-grid', 'Grid + Vignette', 'Blueprint grid fading into a vignette.', { kind: 'layered', base: '#0a0a0c', dark: true, size: 'cover, 32px 32px, 32px 32px', css: 'radial-gradient(ellipse at center, transparent 30%, #0a0a0c 80%), linear-gradient(rgba(255,255,255,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.07) 1px, transparent 1px), #0a0a0c' }],
  ['layer-glow-dots', 'Glow + Dots', 'Accent glow over a dot field.', { kind: 'layered', base: '#0b0b14', dark: true, size: 'cover, 18px 18px', css: 'radial-gradient(circle at 50% 0%, rgba(59,130,246,.45), transparent 55%), radial-gradient(circle, rgba(255,255,255,.12) 1px, transparent 1.5px), #0b0b14' }],
  ['layer-surface-stack', 'Layered Surfaces', 'Stacked translucent planes for depth.', { kind: 'layered', base: '#eef2ff', dark: false, css: 'linear-gradient(160deg, rgba(255,255,255,.7) 0 30%, transparent 30%), linear-gradient(200deg, rgba(199,210,254,.6) 0 45%, transparent 45%), linear-gradient(180deg, #eef2ff, #e0e7ff)' }],
  ['aurora-boreal', 'Aurora Borealis', 'Large blurred green and cyan ribbons.', { kind: 'aurora', base: '#050816', dark: true, css: 'radial-gradient(60% 40% at 30% 30%, rgba(34,197,94,.45), transparent 70%), radial-gradient(50% 35% at 70% 40%, rgba(14,165,233,.45), transparent 70%), radial-gradient(70% 50% at 50% 100%, rgba(6,182,212,.35), transparent 70%), #050816' }],
  ['aurora-dawn', 'Dawn Aurora', 'Light pastel aurora for airy pages.', { kind: 'aurora', base: '#fffaf5', dark: false, css: 'radial-gradient(55% 45% at 20% 20%, rgba(251,191,36,.35), transparent 70%), radial-gradient(50% 40% at 80% 30%, rgba(244,114,182,.3), transparent 70%), radial-gradient(60% 50% at 50% 100%, rgba(96,165,250,.3), transparent 70%), #fffaf5' }],
];

/* ------------------------------------------------------------------ */
/* Specs: CRM templates, CRM components, blueprints, interactive parts   */
/* ------------------------------------------------------------------ */
type P = [id: string, title: string, summary: string, tags: string[], demo: string, spec: string];
const RESPONSIVE = 'Fluid layout (CSS grid auto-fit / clamp) that works from 360px phones to wide desktops without device-specific overrides; respect prefers-reduced-motion; WCAG AA contrast; keyboard reachable.';

const CRM_TEMPLATES: P[] = [
  ['crm-pipeline', 'Deal Pipeline Board', 'Kanban stages with deal cards, totals per stage and drag-to-advance.', ['crm', 'kanban', 'sales'], 'crm-pipeline',
    `Build a CRM deal pipeline board: columns Lead → Qualified → Proposal → Won (+ Lost collapsed). Each column header shows count and summed value (tabular numbers). Deal cards: company, deal name, value, owner avatar, next step + due date, stage-age chip turning amber after 14 days. Drag cards between columns (with keyboard alternative: "Move to…" menu). Optimistic update with undo toast. ${RESPONSIVE}`],
  ['crm-contacts', 'Contacts Table', 'Searchable, sortable contacts with tags, owner and last-touch.', ['crm', 'table', 'contacts'], 'crm-contacts',
    `Build a contacts table: sticky header, columns Name (avatar + email), Company, Stage badge, Owner, Last contacted (relative time), Tags. Global search, column sort, multi-select with bulk actions (assign owner, add tag, export CSV). Row click opens a side sheet. Collapse to stacked cards when narrow. Use a headless table (e.g. TanStack Table, MIT). ${RESPONSIVE}`],
  ['crm-deal-detail', 'Deal Detail Workspace', 'Two-pane record: summary, stage stepper, activity and notes.', ['crm', 'record', 'detail'], 'crm-deal',
    `Build a deal detail page: header with deal name, value, stage stepper (clickable, confirms backward moves), owner and close date. Left: key fields in an editable definition list (inline edit on click, Enter to save, Esc to cancel). Right: activity timeline (calls, emails, notes, stage changes) with composer for notes. ${RESPONSIVE}`],
  ['crm-dashboard', 'Sales Dashboard', 'KPI tiles, pipeline-by-stage bars and a forecast line.', ['crm', 'dashboard', 'analytics'], 'crm-dashboard',
    `Build a sales dashboard: 4 KPI tiles (pipeline value, win rate, avg deal size, sales cycle) each with delta vs last period and sparkline. Below: pipeline value by stage (horizontal bars), monthly forecast vs target (line), top deals list. Date-range segmented control. Accessible charts (labels, not color alone). ${RESPONSIVE}`],
  ['crm-activity', 'Activity Feed', 'Chronological timeline of calls, emails, meetings and tasks.', ['crm', 'timeline', 'activity'], 'crm-activity',
    `Build a CRM activity feed: grouped by day, each entry with type icon, actor, object link, short summary and time. Filter chips by type; "only mine" toggle; infinite scroll with skeletons. New items animate in with a short fade/slide (transform/opacity only). ${RESPONSIVE}`],
  ['crm-lead-form', 'Lead Capture Form', 'Two-step lead form with validation and success state.', ['crm', 'form', 'marketing'], 'crm-lead-form',
    `Build a lead capture form: step 1 name, work email, company; step 2 team size (segmented), interest (chips), message. Inline validation on blur, clear error text, disabled submit until valid, success state with next steps. Progress indicator. ${RESPONSIVE}`],
  ['crm-inbox', 'Shared Inbox', 'Conversation list + thread + customer context sidebar.', ['crm', 'support', 'inbox'], 'crm-inbox',
    `Build a shared CRM inbox: three panes (conversations list with unread dots and assignee, thread view with reply composer, customer sidebar with company, plan, open deals). Panes collapse progressively as width shrinks (list → thread → sidebar as a sheet). Keyboard: j/k to move, r to reply. ${RESPONSIVE}`],
  ['crm-tasks', 'Tasks & Follow-ups', 'Due-today list with snooze, complete and priority.', ['crm', 'tasks', 'productivity'], 'crm-tasks',
    `Build a follow-up task list: sections Overdue / Today / Upcoming, each task with checkbox, title, linked contact, due time, priority dot. Complete animates a strike + collapse; snooze offers 1h / tomorrow / next week. ${RESPONSIVE}`],
];

const CRM_COMPONENTS: P[] = [
  ['crmc-deal-card', 'Deal Card', 'Compact card with value, owner, next step and stage age.', ['crm', 'card'], 'crm-deal-card',
    `Create a DealCard component: props company, title, value, currency, owner {name, avatarUrl}, nextStep, dueDate, stageAgeDays. Value uses tabular-nums; stage age chip turns amber ≥14 days, red ≥30. Hover lifts 2px (transform) with a 160ms ease-out. ${RESPONSIVE}`],
  ['crmc-stage-badge', 'Stage Badge & Stepper', 'Color-coded stage badge and clickable stepper.', ['crm', 'badge', 'stepper'], 'crm-stage',
    `Create StageBadge (Lead, Qualified, Proposal, Won, Lost) with accessible color + icon pairs, and a StageStepper that animates the progress bar width with a spring-like ease. ${RESPONSIVE}`],
  ['crmc-kpi-tile', 'KPI Tile', 'Metric, delta and sparkline.', ['crm', 'metric'], 'crm-kpi',
    `Create a KpiTile: label, value (animated count-up on first view, disabled for reduced motion), delta with ▲/▼ and color, inline SVG sparkline. ${RESPONSIVE}`],
  ['crmc-avatar-stack', 'Owner Avatar Stack', 'Overlapping avatars with +N overflow and tooltip.', ['crm', 'avatar'], 'crm-avatars',
    `Create an AvatarStack: overlapping 28px avatars with 2px ring in surface color, +N overflow chip, names in an accessible tooltip/list. ${RESPONSIVE}`],
  ['crmc-filter-bar', 'Filter Bar', 'Search, owner, stage and date filters as chips.', ['crm', 'filters'], 'crm-filters',
    `Create a CRM FilterBar: search input, filter chips (Owner, Stage, Value range, Created) that open popovers, active filter count, "Clear all". Wraps onto multiple lines when narrow. ${RESPONSIVE}`],
];

const BLUEPRINTS: P[] = [
  ['bp-pricing-toggle', 'Pricing with Billing Toggle', 'Three tiers, monthly/yearly toggle with animated price.', ['pricing', 'saas'], 'bp-pricing',
    `Build a pricing section: monthly/yearly segmented toggle (save badge), three tiers with the middle highlighted, prices animate on toggle (number roll or crossfade), feature lists with check icons, FAQ link. ${RESPONSIVE}`],
  ['bp-faq', 'FAQ Accordion', 'Grouped questions with smooth height animation.', ['faq', 'support'], 'bp-faq',
    `Build an FAQ section: two-column on wide screens (heading + accordion), one column when narrow. Accordion uses <details>/<summary> or ARIA disclosure, animates height with grid-template-rows 0fr→1fr and a 260ms ease-in-out. ${RESPONSIVE}`],
  ['bp-testimonial-wall', 'Testimonial Wall', 'Masonry quotes with avatars and company logos.', ['social-proof'], 'bp-testimonials',
    `Build a testimonial wall: CSS columns masonry of quote cards (avatar, name, role, company), one featured large quote, subtle fade-in on scroll. ${RESPONSIVE}`],
  ['bp-logo-marquee', 'Logo Cloud Marquee', 'Infinite, pausable logo marquee with edge fade.', ['logos', 'marquee'], 'bp-logos',
    `Build a logo cloud: infinite marquee (duplicated track, translateX keyframes, linear), pauses on hover/focus, edge fade via mask-image, static grid for reduced motion. ${RESPONSIVE}`],
  ['bp-stats-band', 'Stats Band', 'Big numbers with count-up and captions.', ['stats', 'metrics'], 'bp-stats',
    `Build a stats band: 3–4 large numbers with short captions, count-up when scrolled into view (IntersectionObserver), separators between items, tabular numbers. ${RESPONSIVE}`],
  ['bp-cta-band', 'CTA Band', 'Full-width call to action with background treatment.', ['cta', 'conversion'], 'bp-cta',
    `Build a closing CTA band: headline, one-line subcopy, primary + secondary button, layered background (gradient + grain), generous padding via clamp(). ${RESPONSIVE}`],
  ['bp-comparison', 'Comparison Table', 'Us vs alternatives with sticky header.', ['comparison', 'table'], 'bp-comparison',
    `Build a feature comparison table: sticky header with plan names, rows grouped by category, check/minus icons with text alternatives, horizontal scroll container with sticky first column when narrow. ${RESPONSIVE}`],
  ['bp-changelog', 'Changelog Timeline', 'Dated releases with tags and media.', ['changelog', 'timeline'], 'bp-changelog',
    `Build a changelog: vertical timeline, each release with date, version tag, title, rich text and optional image; filter by tag; anchor links per release. ${RESPONSIVE}`],
  ['bp-team-grid', 'Team Grid', 'Portrait grid with role and links.', ['team', 'about'], 'bp-team',
    `Build a team grid: auto-fit portrait cards (4:5), name, role, social links; hover reveals a short bio with a 200ms fade. ${RESPONSIVE}`],
  ['bp-mega-footer', 'Mega Footer', 'Multi-column links, newsletter and legal row.', ['footer', 'navigation'], 'bp-footer',
    `Build a mega footer: brand + newsletter form, 4 link columns that become disclosure groups when narrow, legal row with locale switcher. ${RESPONSIVE}`],
  // Navbar and footer patterns: the most common types catalogued on navbar.gallery and footer.design (patterns only, no copied designs)
  ['bp-nav-mega', 'Mega Menu Navbar', 'Top bar whose product link opens a wide panel of grouped links.', ['navbar', 'navigation', 'mega-menu'], 'bp-nav-mega',
    `Build a navbar with a mega menu: logo, 3-5 top links, primary button. "Product" opens a full-width panel with 2-3 labelled link groups (icon, name, one-line description) and one featured card. Opens on click and on hover-intent (150ms delay), closes on Escape and outside click, focus moves into the panel and returns to the trigger. When space runs out the links collapse into a menu button that shows the same groups as disclosure sections. ${RESPONSIVE}`],
  ['bp-nav-overlay', 'Full-screen Menu', 'Minimal bar with a Menu button that opens an overlay of large links.', ['navbar', 'navigation', 'overlay'], 'bp-nav-overlay',
    `Build a full-screen menu navbar: logo and a "Menu" button only. The button opens an overlay covering the viewport with 4-6 very large links (clamp() type), a small contact/social row and a "Close" button in the same spot as "Menu". Lock page scroll while open, trap focus, close on Escape, and reveal links with a short staggered fade (transform/opacity only). ${RESPONSIVE}`],
  ['bp-nav-announce', 'Announcement Bar + Navbar', 'Dismissible notice above a standard navbar.', ['navbar', 'announcement', 'banner'], 'bp-nav-announce',
    `Build an announcement bar above a standard navbar: one short sentence with a link, dismiss button that remembers the choice in localStorage, and the navbar below that becomes sticky with a subtle border once the page scrolls. The bar never pushes content after it is dismissed (no layout jump on reload). ${RESPONSIVE}`],
  ['bp-nav-side', 'Sidebar Navigation', 'App-style vertical nav with sections, counts and a collapsed state.', ['navbar', 'sidebar', 'app'], 'bp-nav-side',
    `Build sidebar navigation for an app: workspace switcher at top, grouped links with icons and optional counts, current page marked with aria-current, user menu at the bottom. It collapses to icons with tooltips, and becomes a top bar with a drawer when the container is narrow (container queries, not device breakpoints). ${RESPONSIVE}`],
  ['bp-footer-wordmark', 'Wordmark Footer', 'Link columns above an oversized brand wordmark.', ['footer', 'large-type', 'brand'], 'bp-footer-wordmark',
    `Build a large-type footer: compact link columns and legal row, then the brand name set edge to edge (font-size from clamp() or fitted with container units so it always spans the width without overflowing). Keep link text at normal size and contrast; the wordmark is decorative (aria-hidden) because the brand is already named in the logo. ${RESPONSIVE}`],
  ['bp-footer-minimal', 'Minimal Footer', 'One quiet row: copyright, a few links, status.', ['footer', 'small-type', 'minimal'], 'bp-footer-minimal',
    `Build a minimal footer: a single row with copyright on one side and 3-5 small links on the other, plus an optional system-status dot. It wraps to two centered lines when narrow. Small type but at least 13px and AA contrast. ${RESPONSIVE}`],
];

/** Design-inspiration galleries. Link-only: the designs they show belong to the sites they were captured from. */
const INSPIRATION_SITES: Array<[id: string, title: string, url: string, summary: string, tags: string[]]> = [
  ['footer-design', 'Footer Design', 'https://www.footer.design/', 'Gallery of real website footers, filterable by style: grid, large type, small type, illustrative, animated, cards, dark. Use it to pick a footer direction, then build it from the Wordmark, Minimal or Mega footer blueprints.', ['footer', 'gallery', 'free']],
  ['navbar-gallery', 'Navbar Gallery', 'https://www.navbar.gallery/', 'Hundreds of navbars captured from live sites, desktop and mobile side by side, filterable by type (mega menu, dropdown, full screen, sidebar, announcement), industry and platform.', ['navbar', 'gallery', 'free']],
  ['godly', 'Godly', 'https://godly.design/', 'Curated web design gallery with separate libraries for whole sites, hero sections, CTAs, footers, logos, app icons and OG images. Good for judging section-level ideas.', ['gallery', 'websites', 'hero', 'free']],
  ['refero', 'Refero', 'https://refero.design/', 'Searchable library of real product screens, user flows (onboarding, checkout, settings) and UI patterns, sorted by page type and industry. Account required for full access; also offers an MCP server and a Figma plugin.', ['gallery', 'product-ui', 'flows', 'account']],
];

const INTERACTIVE: P[] = [
  ['ui-segmented', 'Segmented Control (sliding)', 'Indicator glides between options with a spring curve.', ['control', 'motion'], 'ui-segmented',
    `Create a segmented control whose active pill slides via transform: translateX with cubic-bezier(.34,1.56,.64,1) 320ms; role="tablist", arrow-key navigation. ${RESPONSIVE}`],
  ['ui-magnetic', 'Magnetic Button', 'Button gently follows the pointer, springs back.', ['button', 'motion'], 'ui-magnetic',
    `Create a magnetic button: on pointermove translate up to 8px toward the cursor (transform only), spring back on leave with 400ms ease-out-back. Disabled under reduced motion and for coarse pointers. ${RESPONSIVE}`],
  ['ui-tilt', 'Tilt Card', '3D tilt with specular highlight following the pointer.', ['card', '3d'], 'ui-tilt',
    `Create a tilt card: perspective(800px) rotateX/rotateY ≤ 8°, radial highlight follows pointer via CSS variables, resets with 500ms ease-out. ${RESPONSIVE}`],
  ['ui-accordion', 'Spring Accordion', 'Height animates with grid rows; chevron rotates.', ['disclosure'], 'ui-accordion',
    `Create an accordion that animates grid-template-rows 0fr→1fr (260ms ease-in-out) and rotates the chevron; aria-expanded/aria-controls wired. ${RESPONSIVE}`],
  ['ui-switch', 'Toggle Switch', 'Thumb slides with overshoot; track color crossfades.', ['form', 'switch'], 'ui-switch',
    `Create a toggle switch (role="switch") with the thumb translating via an overshoot curve and the track color crossfading over 200ms. ${RESPONSIVE}`],
  ['ui-copy', 'Copy Button Morph', 'Copy icon morphs into a check, then resets.', ['button', 'feedback'], 'ui-copy',
    `Create a copy button: icon crossfades/scales from copy → check (180ms), announces "Copied" via aria-live, resets after 1.6s. ${RESPONSIVE}`],
  ['ui-tabs', 'Tabs with Underline', 'Underline stretches and moves to the active tab.', ['tabs', 'navigation'], 'ui-tabs',
    `Create tabs whose underline animates left/width via transform: translateX + scaleX (FLIP), 280ms cubic-bezier(.22,1,.36,1). ${RESPONSIVE}`],
  ['ui-stepper', 'Number Stepper', 'Digits roll up/down on change.', ['input', 'numbers'], 'ui-stepper',
    `Create a number stepper where the value rolls vertically (translateY) on increment/decrement; long-press repeats; min/max with disabled states. ${RESPONSIVE}`],
];

/* ------------------------------------------------------------------ */
/* Motion prompt library (original prompts, each paired with a live demo) */
/* ------------------------------------------------------------------ */
type M = [id: string, title: string, category: string, demo: PromptData['demo'], bestFor: string, easing: string, duration: string, tags: string[], prompt: string];
const block = (goal: string, layout: string, motion: string, timing: string, guard: string) =>
  `GOAL\n${goal}\n\nLAYOUT\n${layout}\n\nMOTION\n${motion}\n\nTIMING & EASING\n${timing}\n\nACCESSIBILITY & GUARDRAILS\n${guard}\n- Animate only transform and opacity (GPU-friendly); no layout-thrashing properties.\n- Honor prefers-reduced-motion: replace movement with a short opacity fade or none.\n- Must work fluidly from 360px to wide screens without device-specific overrides.`;

const PROMPTS: M[] = [
  ['mp-stagger-hero', 'Staggered Hero Entrance', 'Hero', 'stagger-hero', 'Landing pages, product launches', 'cubic-bezier(.22,1,.36,1)', '700ms, 80ms stagger', ['hero', 'entrance', 'stagger'],
    block('Make the first screen feel composed and alive within one second.', 'Eyebrow-free hero: headline (clamp 2.4–4.5rem, tight tracking), one-sentence subhead, primary + quiet secondary CTA, product visual below or beside.', 'On load, headline lines rise 16px and fade in, then subhead, then CTAs, then the visual scales from 0.96 to 1.', 'Each element 700ms with ease-out-expo cubic-bezier(.22,1,.36,1); 80ms stagger between items; visual starts at 240ms.', '- Content must be readable instantly if JS fails (animate from a visible state set by a class).')],
  ['mp-scroll-reveal', 'Scroll Reveal Sections', 'Scroll', 'scroll-reveal', 'Long-form marketing, docs landing', 'cubic-bezier(.16,1,.3,1)', '600ms', ['scroll', 'reveal', 'intersection-observer'],
    block('Reveal content as it enters, so long pages feel paced instead of dumped.', 'Alternating media/text sections with a consistent 12-column rhythm.', 'Use IntersectionObserver (threshold .2) to add an "in" class once; children translateY(24px)→0 and fade 0→1 with a small stagger.', '600ms cubic-bezier(.16,1,.3,1); 60ms child stagger; never re-animate on scroll up.', '- Do not hide content from screen readers; use opacity, not display:none.')],
  ['mp-marquee', 'Infinite Logo Marquee', 'Social proof', 'marquee', 'Customer logos, press mentions', 'linear', '30–40s loop', ['marquee', 'logos', 'loop'],
    block('Show many logos in little space with calm, continuous motion.', 'Single row, logos grayscale at 60% opacity, edge fade with mask-image linear-gradient.', 'Duplicate the track and translateX from 0 to -50% in a seamless loop; pause on hover and focus-within.', 'Linear timing, 30–40s per loop depending on track length.', '- Reduced motion: show a static wrapped grid instead.')],
  ['mp-bento-hover', 'Bento Grid with Hover Depth', 'Features', 'bento-hover', 'Feature overviews, dashboards marketing', 'cubic-bezier(.34,1.56,.64,1)', '240ms', ['bento', 'grid', 'hover'],
    block('Present 5–7 features with hierarchy and tactile hover feedback.', 'CSS grid bento: one 2×2 hero tile, mixed 2×1 and 1×1 tiles; collapses naturally with auto-fit.', 'On hover/focus a tile lifts 4px, its inner illustration scales 1.03 and a border highlight fades in; siblings dim to 90% opacity.', '240ms with a gentle overshoot cubic-bezier(.34,1.56,.64,1) for lift; 160ms ease-out for opacity.', '- Tiles are links or buttons with visible focus rings.')],
  ['mp-text-mask', 'Masked Headline Reveal', 'Typography', 'text-mask', 'Editorial heroes, section intros', 'cubic-bezier(.77,0,.175,1)', '900ms', ['text', 'mask', 'editorial'],
    block('Give a headline a cinematic, line-by-line unveiling.', 'Split headline into lines (wrap each in an overflow:hidden span).', 'Each line translates from 110% to 0 within its mask; a thin accent rule draws in underneath via scaleX.', '900ms ease-in-out-quart cubic-bezier(.77,0,.175,1); 90ms between lines; rule starts at 400ms.', '- Keep the real text in the DOM as one heading for screen readers (aria-label on the wrapper if split).')],
  ['mp-spotlight', 'Cursor Spotlight Cards', 'Interaction', 'spotlight', 'Pricing cards, feature grids on dark UIs', 'linear (pointer-driven)', 'real-time', ['cursor', 'spotlight', 'dark'],
    block('Make dark card grids respond to the pointer with a soft light.', 'Grid of cards on a dark surface with 1px borders.', 'Track pointer position in CSS variables per card; draw a radial-gradient highlight at that point on both the background and the border (via mask).', 'Pointer-driven, updated with requestAnimationFrame; fades out over 300ms on leave.', '- Disable on touch devices; keep text contrast unaffected by the glow.')],
  ['mp-gradient-orbit', 'Orbiting Gradient Glow', 'Background', 'gradient-orbit', 'AI products, hero backdrops', 'linear', '18s loop', ['gradient', 'ambient', 'background'],
    block('Add depth behind a hero without distracting from the copy.', 'Two or three large blurred color blobs behind content, contained in an overflow-hidden layer.', 'Blobs slowly orbit and drift (transform: rotate + translate) at different speeds; never pass behind the headline at full intensity.', '18s and 26s linear loops, opposite directions.', '- Keep blob opacity ≤ .5; reduced motion freezes them in a pleasing position.')],
  ['mp-kinetic-type', 'Kinetic Word Swap', 'Typography', 'kinetic-type', 'Hero taglines with rotating audiences', 'cubic-bezier(.65,0,.35,1)', '2.4s per word', ['text', 'rotation', 'tagline'],
    block('Rotate one keyword in a headline to speak to several audiences.', '“Built for [designers]” with the keyword in an inline-grid slot sized to the longest word.', 'Outgoing word slides up and fades; incoming slides up from below; slot width animates to the new word.', 'Swap every 2.4s; 450ms cubic-bezier(.65,0,.35,1).', '- Provide the full list in visually-hidden text; pause rotation on hover/focus.')],
  ['mp-counter', 'Count-Up Metrics', 'Data', 'counter', 'Stats bands, investor pages', 'cubic-bezier(.16,1,.3,1)', '1600ms', ['numbers', 'stats'],
    block('Make key numbers land with emphasis when they appear.', '3–4 stat blocks with large tabular numbers and short captions.', 'When visible, numbers count from 0 to target with an ease-out curve; units fade in after.', '1600ms ease-out-expo; captions fade at 1200ms.', '- Render the final number in HTML; animate only enhancement. Reduced motion shows final values immediately.')],
  ['mp-tabs-indicator', 'Shared-Indicator Tabs', 'Navigation', 'tabs-indicator', 'Product tours, settings pages', 'cubic-bezier(.22,1,.36,1)', '320ms', ['tabs', 'indicator', 'flip'],
    block('Make tab switches feel connected instead of abrupt.', 'Tab list with a single absolutely-positioned indicator; panels below.', 'Indicator moves and resizes to the active tab (FLIP: translateX + scaleX); panel content crossfades with a 6px slide in the direction of travel.', '320ms ease-out-expo for indicator; 200ms for panel crossfade.', '- Full ARIA tabs pattern with arrow keys and Home/End.')],
  ['mp-card-stack', 'Stacked Cards Carousel', 'Showcase', 'card-stack', 'Testimonials, case studies', 'cubic-bezier(.34,1.3,.64,1)', '500ms', ['cards', 'carousel', 'stack'],
    block('Show one story at a time with a tangible, physical feel.', 'Three cards stacked with slight offsets and scale (1, .95, .9).', 'Next: top card flies right and rotates 6°, others advance one slot; the old card re-enters at the back.', '500ms with slight overshoot cubic-bezier(.34,1.3,.64,1); 40ms offset per card.', '- Buttons + swipe + arrow keys; announce slide changes politely.')],
  ['mp-parallax-layers', 'Layered Parallax Hero', 'Scroll', 'parallax-layers', 'Storytelling, travel, games', 'scroll-linked (linear)', 'scroll-driven', ['parallax', 'depth', 'scroll'],
    block('Create depth in a hero using 3–4 layers moving at different rates.', 'Foreground subject, midground shapes, background sky/gradient, copy on its own layer.', 'Use scroll-driven animations (animation-timeline: scroll()) or a rAF loop to translate layers at 0.1×–0.6× scroll speed.', 'Linear, tied to scroll progress over the hero height.', '- Keep total movement subtle (≤ 80px); disable for reduced motion.')],
];

/* ------------------------------------------------------------------ */
/* Skill sources & verified resource links                               */
/* ------------------------------------------------------------------ */
const SKILL_SOURCES: Array<[repo: string, title: string, summary: string, license: string]> = [
  ['anthropics/skills', 'Anthropic Agent Skills', 'Official example skills for Claude (documents, design, dev tooling). Sync to import every SKILL.md as a rated entry.', 'Per-skill (see each SKILL.md)'],
  ['VoltAgent/awesome-design-md', 'Awesome DESIGN.md', 'Brand DESIGN.md specs used by VibeStudio’s Brand Styles. Sync to pull new brands as links.', 'MIT'],
];

const RESOURCE_LINKS: Array<[repo: string, type: CatalogItem['type'], tags: string[]]> = [
  ['radix-ui/primitives', 'component', ['headless', 'react', 'a11y']],
  ['shadcn-ui/ui', 'component', ['react', 'tailwind', 'copy-paste']],
  ['mui/base-ui', 'component', ['headless', 'react']],
  ['emilkowalski/sonner', 'component', ['toast', 'react']],
  ['emilkowalski/vaul', 'component', ['drawer', 'react']],
  ['dip/cmdk', 'component', ['command-menu', 'react']],
  ['barvian/number-flow', 'component', ['numbers', 'animation']],
  ['magicuidesign/magicui', 'component', ['animated', 'react']],
  ['motiondivision/motion', 'component', ['animation', 'react', 'springs']],
  ['juliangarnier/anime', 'component', ['animation', 'js']],
  ['darkroomengineering/lenis', 'component', ['smooth-scroll']],
  ['tremorlabs/tremor', 'crm', ['dashboard', 'charts', 'react']],
  ['TanStack/table', 'crm', ['table', 'headless']],
  ['refinedev/refine', 'crm', ['admin', 'crud', 'react']],
  ['marmelab/atomic-crm', 'crm', ['crm', 'react-admin']],
  ['krayin/laravel-crm', 'crm', ['crm', 'laravel']],
  ['radix-ui/colors', 'scheme', ['palette', 'a11y']],
  ['primer/primitives', 'scheme', ['tokens', 'palette']],
  ['sindresorhus/awesome', 'link', ['awesome-list']],
  ['brillout/awesome-react-components', 'link', ['awesome-list', 'react']],
  ['awesome-css-group/awesome-css', 'link', ['awesome-list', 'css']],
];
/** Verified but not permissively licensed (or license not detected): listed as link-only references. */
const LINK_ONLY_NOTES: Record<string, string> = {
  'DavidHDev/react-bits': 'License is MIT + Commons Clause — check terms before commercial reuse.',
  'twentyhq/twenty': 'Open-source CRM under AGPL-3.0 / commercial terms — use as design reference, do not copy code into closed products.',
  'morhetz/gruvbox': 'No license file detected by GitHub — reference only.',
};

function loadVerified(): { verifiedAt: string; method: string; repos: VerifiedSource[] } {
  const here = path.dirname(fileURLToPath(import.meta.url));
  for (const p of [path.join(here, 'data', 'verified-sources.json'), path.join(here, '..', '..', 'src', 'server', 'data', 'verified-sources.json')]) {
    try {
      return JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch {
      // try next
    }
  }
  return { verifiedAt: '', method: '', repos: [] };
}

let cache: CatalogItem[] | null = null;
export const getVerifiedSources = loadVerified;

export function getBuiltinCatalog(): CatalogItem[] {
  if (cache) return cache;
  const verified = new Map(loadVerified().repos.map((r) => [r.repo.toLowerCase(), r]));
  const out: CatalogItem[] = [];

  for (const [id, title, summary, tags, d] of BRANDS) {
    out.push(item({ id: `brand:${id}`, type: 'brand', title, summary, tags, data: d as unknown as Record<string, unknown> }));
  }
  for (const s of SCHEMES) {
    const v = s.repo ? verified.get(s.repo.toLowerCase()) : undefined;
    out.push(item({
      id: `scheme:${s.id}`, type: 'scheme', title: s.title, summary: s.summary, tags: s.tags,
      url: s.repo ? `https://github.com/${s.repo}` : undefined,
      license: s.license ?? null,
      attribution: s.repo ? `Palette from ${s.repo}${v ? ` (${v.license}, ★${v.stars.toLocaleString('en-US')})` : ''}` : 'Original VibeStudio palette',
      data: s.d as unknown as Record<string, unknown>,
    }));
  }
  for (const [id, title, summary, d] of BACKGROUNDS) {
    out.push(item({ id: `bg:${id}`, type: 'background', title, summary, tags: [d.kind, d.dark ? 'dark' : 'light'], data: d as unknown as Record<string, unknown> }));
  }
  const spec = (type: CatalogItem['type'], list: P[]) => {
    for (const [id, title, summary, tags, demo, promptSpec] of list) {
      const data: SpecData = { promptSpec, demo };
      out.push(item({ id: `${type}:${id}`, type, title, summary, tags, data: data as unknown as Record<string, unknown> }));
    }
  };
  spec('crm', CRM_TEMPLATES);
  spec('crm', CRM_COMPONENTS.map(([a, b, c, t, d, e]) => [a, b, c, [...t, 'component'], d, e] as P));
  spec('blueprint', BLUEPRINTS);
  spec('component', INTERACTIVE);

  for (const [id, title, category, demo, bestFor, easing, duration, tags, prompt] of PROMPTS) {
    const data: PromptData = { prompt, category, demo, bestFor, agents: ['Claude Code', 'Cursor', 'Codex', 'Antigravity'], motion: { easing, duration } };
    out.push(item({ id: `prompt:${id}`, type: 'prompt', title, summary: bestFor, tags, data: data as unknown as Record<string, unknown> }));
  }

  for (const [repo, title, summary, license] of SKILL_SOURCES) {
    const v = verified.get(repo.toLowerCase());
    out.push(item({
      id: `skill-source:${repo.toLowerCase()}`, type: 'skill', title, summary, tags: ['source', 'syncable'],
      url: `https://github.com/${repo}`, license,
      attribution: `${repo}${v ? ` · ★${v.stars.toLocaleString('en-US')}` : ''}`,
      data: { repoUrl: `https://github.com/${repo}`, stars: v?.stars, syncable: true, installHint: 'Use “Sync” to import its skills into your catalog.' },
    }));
  }

  for (const [repo, type, tags] of RESOURCE_LINKS) {
    const v = verified.get(repo.toLowerCase());
    if (!v) continue; // only list sources we actually verified
    out.push(item({
      id: `res:${repo.toLowerCase()}`, type, title: repo.split('/')[1], summary: v.description ?? undefined, tags: [...tags, 'open-source'],
      url: `https://github.com/${v.repo}`, license: v.license,
      attribution: `${v.repo} · ${v.license} · ★${v.stars.toLocaleString('en-US')} (verified ${loadVerified().verifiedAt})`,
      data: { url: v.homepage || `https://github.com/${v.repo}`, repoUrl: `https://github.com/${v.repo}`, stars: v.stars, promptSpec: `Use ${v.repo} (${v.license}) where it fits. Install per its README and keep the license notice.` },
    }));
  }
  for (const [repo, note] of Object.entries(LINK_ONLY_NOTES)) {
    const v = verified.get(repo.toLowerCase());
    if (!v) continue;
    out.push(item({
      id: `res:${repo.toLowerCase()}`, type: repo.includes('twenty') ? 'crm' : 'link', title: repo.split('/')[1], summary: note, tags: ['reference-only'],
      url: `https://github.com/${v.repo}`, license: v.license, attribution: `${v.repo} · ★${v.stars.toLocaleString('en-US')} · ${note}`,
      data: { url: `https://github.com/${v.repo}`, stars: v.stars, linkOnly: true },
    }));
  }
  for (const [id, title, url, summary, tags] of INSPIRATION_SITES) {
    out.push(item({
      id: `inspo:${id}`, type: 'link', title, summary, tags: [...tags, 'inspiration', 'reference-only'], url, license: null,
      attribution: `${new URL(url).hostname.replace(/^www\./, '')} · showcased designs belong to their owners; use for reference, do not copy assets`,
      data: { url, linkOnly: true, promptSpec: `Browse ${url} for reference only. Describe the pattern you like (layout, hierarchy, motion) and rebuild it with our own content, colors and type. Do not copy images, copy text or code from the showcased sites.` },
    }));
  }
  cache = out;
  return out;
}
