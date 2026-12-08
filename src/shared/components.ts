/**
 * Component picker library, shared by the in-chat MCP App view and the MCP server. Pure: no Node or
 * DOM APIs. Each variant's `css` is exactly what the user sees in the preview and exactly what the
 * agent receives, written against a small set of theme variables so it fits any project.
 */

export interface PickerTheme {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  /** CSS font family name, e.g. "Inter". */
  font: string;
  /** Corner radius in px for buttons, fields and cards. */
  radius: number;
  /** Product name used in previews, e.g. "Relay". */
  brand: string;
}

export interface ComponentVariant {
  id: string;
  name: string;
  /** One line: when this variant is the right choice. */
  best: string;
  /** Layout note for section-sized components. */
  structure?: string;
  css: string;
  /** Preview markup. `{{brand}}` is replaced with the escaped brand name. */
  html: string;
}

export interface ComponentSpec {
  id: string;
  label: string;
  /** Section-sized previews are drawn at desktop width and scaled down. */
  section?: boolean;
  variants: ComponentVariant[];
}

export interface PicksState {
  target: string;
  theme: PickerTheme;
  requested: string[];
  /** component id -> variant id */
  picks: Record<string, string>;
  updatedAt: string;
}

export const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export const DEFAULT_THEME: PickerTheme = {
  bg: '#ffffff',
  surface: '#f6f6f7',
  ink: '#18181b',
  muted: '#6b6b73',
  accent: '#18181b',
  font: 'system-ui',
  radius: 8,
  brand: 'Acme',
};

export function normalizeTheme(input: Partial<PickerTheme> | undefined): PickerTheme {
  const t = { ...DEFAULT_THEME };
  if (!input) return t;
  for (const key of ['bg', 'surface', 'ink', 'muted', 'accent'] as const) {
    const v = input[key];
    if (typeof v === 'string' && HEX_COLOR.test(v)) t[key] = v;
  }
  if (typeof input.font === 'string' && /^[A-Za-z0-9 -]{2,40}$/.test(input.font.trim())) t.font = input.font.trim();
  if (typeof input.radius === 'number' && Number.isFinite(input.radius)) t.radius = Math.min(Math.max(Math.round(input.radius), 0), 32);
  if (typeof input.brand === 'string' && input.brand.trim()) t.brand = input.brand.trim().slice(0, 24);
  return t;
}

function expandHex(hex: string): string {
  return hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join('')}` : hex.toLowerCase();
}

/** Readable text colour on a filled accent: near-black on light accents, white on dark ones. */
export function onColor(hex: string): string {
  const h = expandHex(HEX_COLOR.test(hex) ? hex : '#000000');
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? '#111111' : '#ffffff';
}

/** The CSS variables every variant uses. */
export function themeVariables(t: PickerTheme): string {
  const font = /^(system-ui|sans-serif|serif|monospace)$/.test(t.font) ? t.font : `"${t.font}", system-ui, sans-serif`;
  return [
    `--bg: ${t.bg}`,
    `--surface: ${t.surface}`,
    `--ink: ${t.ink}`,
    `--muted: ${t.muted}`,
    `--line: color-mix(in srgb, ${t.ink} 14%, transparent)`,
    `--accent: ${t.accent}`,
    `--on-accent: ${onColor(t.accent)}`,
    `--radius: ${t.radius}px`,
    `--font: ${font}`,
  ].join('; ');
}

const focus = (sel: string) => `${sel}:focus-visible{outline:2px solid var(--accent);outline-offset:3px}`;

export const COMPONENT_LIBRARY: ComponentSpec[] = [
  {
    id: 'button',
    label: 'Primary button',
    variants: [
      {
        id: 'solid',
        name: 'Solid',
        best: 'One clear main action per screen.',
        css: `.btn{display:inline-flex;align-items:center;justify-content:center;height:40px;padding:0 18px;border:0;border-radius:var(--radius);background:var(--accent);color:var(--on-accent);font:600 14px/1 var(--font);cursor:pointer;transition:filter .15s}.btn:hover{filter:brightness(1.1)}${focus('.btn')}`,
        html: '<button class="btn">Start free</button>',
      },
      {
        id: 'outline',
        name: 'Outline',
        best: 'Calm pages that save colour for one highlight.',
        css: `.btn{display:inline-flex;align-items:center;justify-content:center;height:40px;padding:0 18px;border:1px solid color-mix(in srgb,var(--ink) 24%,transparent);border-radius:var(--radius);background:transparent;color:var(--ink);font:600 14px/1 var(--font);cursor:pointer;transition:border-color .15s}.btn:hover{border-color:var(--ink)}${focus('.btn')}`,
        html: '<button class="btn">Start free</button>',
      },
      {
        id: 'link',
        name: 'Text link',
        best: 'Secondary actions and quiet, editorial pages.',
        css: `.btn{display:inline-flex;padding:2px 0;border:0;background:none;color:var(--ink);font:600 14px/1.4 var(--font);text-decoration:underline;text-decoration-color:var(--accent);text-decoration-thickness:2px;text-underline-offset:6px;cursor:pointer}.btn:hover{text-decoration-thickness:3px}${focus('.btn')}`,
        html: '<button class="btn">Start free</button>',
      },
    ],
  },
  {
    id: 'input',
    label: 'Text field',
    variants: [
      {
        id: 'boxed',
        name: 'Boxed',
        best: 'Forms with several fields; the clearest affordance.',
        css: `.field{display:grid;gap:6px;max-width:300px;font-family:var(--font)}.field label{font-size:13px;font-weight:500;color:var(--ink)}.field input{height:40px;padding:0 12px;border:1px solid color-mix(in srgb,var(--ink) 22%,transparent);border-radius:var(--radius);background:var(--bg);color:var(--ink);font:14px var(--font)}.field input:focus{outline:2px solid var(--accent);outline-offset:1px}`,
        html: '<div class="field"><label for="f">Work email</label><input id="f" placeholder="ana@company.com"></div>',
      },
      {
        id: 'filled',
        name: 'Filled',
        best: 'Dense app screens where borders would add noise.',
        css: `.field{display:grid;gap:6px;max-width:300px;font-family:var(--font)}.field label{font-size:13px;font-weight:500;color:var(--muted)}.field input{height:40px;padding:0 12px;border:0;border-bottom:2px solid transparent;border-radius:var(--radius) var(--radius) 2px 2px;background:var(--surface);color:var(--ink);font:14px var(--font)}.field input:focus{outline:none;border-bottom-color:var(--accent)}`,
        html: '<div class="field"><label for="f">Work email</label><input id="f" placeholder="ana@company.com"></div>',
      },
      {
        id: 'underline',
        name: 'Underline',
        best: 'One or two fields on an editorial page.',
        css: `.field{display:grid;gap:2px;max-width:300px;font-family:var(--font)}.field label{font-size:12px;font-weight:500;color:var(--muted)}.field input{height:36px;padding:0;border:0;border-bottom:1px solid color-mix(in srgb,var(--ink) 30%,transparent);background:transparent;color:var(--ink);font:15px var(--font)}.field input:focus{outline:none;border-bottom:2px solid var(--accent)}`,
        html: '<div class="field"><label for="f">Work email</label><input id="f" placeholder="ana@company.com"></div>',
      },
    ],
  },
  {
    id: 'card',
    label: 'Card',
    variants: [
      {
        id: 'hairline',
        name: 'Hairline',
        best: 'Grids of equal items; flat and precise.',
        css: `.card{display:grid;gap:6px;max-width:260px;padding:18px;border:1px solid var(--line);border-radius:var(--radius);background:var(--bg);font-family:var(--font)}.card h3{margin:0;font-size:15px;font-weight:600;color:var(--ink)}.card p{margin:0;font-size:13px;line-height:1.5;color:var(--muted)}.card b{margin-top:6px;font-size:22px;font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums}`,
        html: '<article class="card"><h3>Monthly report</h3><p>Revenue grew in 9 of 12 regions.</p><b>$48,200</b></article>',
      },
      {
        id: 'raised',
        name: 'Raised',
        best: 'A few important items that should lift off the page.',
        css: `.card{display:grid;gap:6px;max-width:260px;padding:18px;border-radius:calc(var(--radius) + 4px);background:var(--surface);box-shadow:0 1px 2px rgb(0 0 0/.06),0 8px 24px -12px rgb(0 0 0/.18);font-family:var(--font)}.card h3{margin:0;font-size:15px;font-weight:600;color:var(--ink)}.card p{margin:0;font-size:13px;line-height:1.5;color:var(--muted)}.card b{margin-top:6px;font-size:22px;font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums}`,
        html: '<article class="card"><h3>Monthly report</h3><p>Revenue grew in 9 of 12 regions.</p><b>$48,200</b></article>',
      },
      {
        id: 'ruled',
        name: 'Ruled',
        best: 'Lists and editorial layouts; no box at all.',
        css: `.card{display:grid;gap:6px;max-width:260px;padding:14px 0 0;border-top:2px solid var(--ink);font-family:var(--font)}.card h3{margin:0;font-size:15px;font-weight:600;color:var(--ink)}.card p{margin:0;font-size:13px;line-height:1.5;color:var(--muted)}.card b{margin-top:6px;font-size:22px;font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums}`,
        html: '<article class="card"><h3>Monthly report</h3><p>Revenue grew in 9 of 12 regions.</p><b>$48,200</b></article>',
      },
    ],
  },
  {
    id: 'nav',
    label: 'Navigation',
    section: true,
    variants: [
      {
        id: 'inline',
        name: 'Links beside the logo',
        best: 'Product sites with three to five sections.',
        structure: 'Wordmark, then links right after it; sign-in and one button pushed to the right. Wraps on narrow screens.',
        css: `.nav{display:flex;flex-wrap:wrap;align-items:center;gap:12px 28px;padding:18px 0;font:500 14px var(--font);color:var(--ink)}.nav .mark{font-weight:700;font-size:16px}.nav .links{display:flex;gap:22px;margin-right:auto;color:var(--muted)}.nav .cta{padding:8px 14px;border-radius:var(--radius);background:var(--accent);color:var(--on-accent)}`,
        html: '<header class="nav"><span class="mark">{{brand}}</span><nav class="links"><span>Product</span><span>Pricing</span><span>Docs</span></nav><span>Sign in</span><span class="cta">Start free</span></header>',
      },
      {
        id: 'split',
        name: 'Logo left, all else right',
        best: 'Simple marketing pages; the most familiar layout.',
        structure: 'Wordmark alone on the left; links, sign-in and the button grouped on the right.',
        css: `.nav{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 28px;padding:18px 0;font:500 14px var(--font);color:var(--ink)}.nav .mark{font-weight:700;font-size:16px}.nav .right{display:flex;flex-wrap:wrap;align-items:center;gap:22px}.nav .links{display:flex;gap:22px;color:var(--muted)}.nav .cta{padding:8px 14px;border-radius:var(--radius);border:1px solid var(--line)}`,
        html: '<header class="nav"><span class="mark">{{brand}}</span><div class="right"><nav class="links"><span>Product</span><span>Pricing</span><span>Docs</span></nav><span class="cta">Start free</span></div></header>',
      },
      {
        id: 'minimal',
        name: 'Wordmark and one action',
        best: 'Single-purpose pages where links would distract.',
        structure: 'Only the wordmark and one button; section links move to the footer.',
        css: `.nav{display:flex;align-items:center;justify-content:space-between;padding:22px 0;font:500 14px var(--font);color:var(--ink);border-bottom:1px solid var(--line)}.nav .mark{font-weight:700;font-size:18px;letter-spacing:-.01em}.nav .cta{font-weight:600;text-decoration:underline;text-decoration-color:var(--accent);text-decoration-thickness:2px;text-underline-offset:5px}`,
        html: '<header class="nav"><span class="mark">{{brand}}</span><span class="cta">Start free</span></header>',
      },
    ],
  },
  {
    id: 'hero',
    label: 'Hero',
    section: true,
    variants: [
      {
        id: 'statement',
        name: 'Statement',
        best: 'A strong sentence carries the page; no visual needed.',
        structure: 'Left-aligned headline up to about 16 words wide, one supporting line, two actions. Nothing beside it.',
        css: `.hero{padding:56px 0;font-family:var(--font);color:var(--ink)}.hero h1{max-width:16ch;margin:0;font-size:56px;line-height:1.02;letter-spacing:-.04em;font-weight:600;text-wrap:balance}.hero p{max-width:48ch;margin:20px 0 0;font-size:18px;line-height:1.5;color:var(--muted)}.hero .actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}.hero .a1{padding:11px 18px;border-radius:var(--radius);background:var(--accent);color:var(--on-accent);font-weight:600}.hero .a2{padding:11px 18px;border-radius:var(--radius);border:1px solid var(--line);font-weight:600}`,
        html: '<section class="hero"><h1>The one tab your team keeps open all day.</h1><p>{{brand}} keeps the pipeline, the inbox and follow-ups in one window.</p><div class="actions"><span class="a1">Start free</span><span class="a2">See it live</span></div></section>',
      },
      {
        id: 'split',
        name: 'Text and visual',
        best: 'When one image or screen explains the product fast.',
        structure: 'Two columns when the container is at least about 600px wide: text left, visual right. Below that it stacks, visual second.',
        css: `.hero{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:40px;align-items:center;padding:48px 0;font-family:var(--font);color:var(--ink)}.hero h1{margin:0;font-size:44px;line-height:1.05;letter-spacing:-.035em;font-weight:600;text-wrap:balance}.hero p{margin:16px 0 0;font-size:17px;line-height:1.5;color:var(--muted)}.hero .actions{display:flex;gap:12px;margin-top:24px}.hero .a1{padding:10px 16px;border-radius:var(--radius);background:var(--accent);color:var(--on-accent);font-weight:600}.hero .visual{aspect-ratio:4/3;border-radius:calc(var(--radius) + 6px);background:var(--surface);border:1px solid var(--line)}`,
        html: '<section class="hero"><div><h1>The one tab your team keeps open all day.</h1><p>{{brand}} keeps the pipeline, the inbox and follow-ups in one window.</p><div class="actions"><span class="a1">Start free</span></div></div><div class="visual"></div></section>',
      },
      {
        id: 'product',
        name: 'Product first',
        best: 'A live demo or screenshot is the strongest proof.',
        structure: 'Short headline and actions on top, then a wide product frame directly below that takes most of the first screen.',
        css: `.hero{padding:40px 0 0;font-family:var(--font);color:var(--ink)}.hero h1{max-width:20ch;margin:0;font-size:40px;line-height:1.05;letter-spacing:-.035em;font-weight:600}.hero .actions{display:flex;gap:12px;margin-top:20px}.hero .a1{padding:10px 16px;border-radius:var(--radius);background:var(--accent);color:var(--on-accent);font-weight:600}.hero .frame{height:190px;margin-top:32px;border-radius:calc(var(--radius) + 8px) calc(var(--radius) + 8px) 0 0;border:1px solid var(--line);border-bottom:0;background:var(--surface)}`,
        html: '<section class="hero"><h1>The one tab your team keeps open all day.</h1><div class="actions"><span class="a1">Start free</span></div><div class="frame"></div></section>',
      },
    ],
  },
  {
    id: 'features',
    label: 'Feature section',
    section: true,
    variants: [
      {
        id: 'rows',
        name: 'Editorial rows',
        best: 'Three to five features that each need a sentence or two.',
        structure: 'Full-width rows split by hairlines: title on the left, text on the right, one fact at the far right.',
        css: `.features{font-family:var(--font);color:var(--ink);border-top:1px solid var(--line)}.features .row{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:12px 32px;padding:20px 0;border-bottom:1px solid var(--line)}.features h3{margin:0;font-size:17px;font-weight:600}.features p{margin:0;font-size:14px;line-height:1.55;color:var(--muted)}.features b{font-size:20px;font-weight:600;font-variant-numeric:tabular-nums}`,
        html: '<section class="features"><div class="row"><h3>Weighted forecast</h3><p>Each stage carries a win probability, so the total updates as deals move.</p><b>$181,850</b></div><div class="row"><h3>Shared inbox</h3><p>Tickets sit next to the deals they belong to.</p><b>2 min reply</b></div></section>',
      },
      {
        id: 'grid',
        name: 'Three columns',
        best: 'Short, parallel points that read at a glance.',
        structure: 'Three equal text columns, each opened by a short rule; no icons, no boxes.',
        css: `.features{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:28px;font-family:var(--font);color:var(--ink)}.features .item{padding-top:14px;border-top:2px solid var(--ink)}.features h3{margin:0;font-size:16px;font-weight:600}.features p{margin:8px 0 0;font-size:14px;line-height:1.55;color:var(--muted)}`,
        html: '<section class="features"><div class="item"><h3>Weighted forecast</h3><p>The total updates as deals move.</p></div><div class="item"><h3>Shared inbox</h3><p>Tickets next to their deals.</p></div><div class="item"><h3>Overdue first</h3><p>Late tasks rise to the top.</p></div></section>',
      },
      {
        id: 'alternate',
        name: 'Text and image, alternating',
        best: 'Features that are best shown, one screen each.',
        structure: 'Each feature is a two-column row of text and visual; the visual swaps sides on every row and stacks on small screens.',
        css: `.features{display:grid;gap:28px;font-family:var(--font);color:var(--ink)}.features .row{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:28px;align-items:center}.features .row:nth-child(even) .visual{order:-1}.features h3{margin:0;font-size:20px;font-weight:600;letter-spacing:-.02em}.features p{margin:8px 0 0;font-size:14px;line-height:1.55;color:var(--muted)}.features .visual{aspect-ratio:16/9;border-radius:calc(var(--radius) + 4px);background:var(--surface);border:1px solid var(--line)}`,
        html: '<section class="features"><div class="row"><div><h3>Weighted forecast</h3><p>The total updates as deals move.</p></div><div class="visual"></div></div><div class="row"><div><h3>Shared inbox</h3><p>Tickets next to their deals.</p></div><div class="visual"></div></div></section>',
      },
    ],
  },
  {
    id: 'pricing',
    label: 'Pricing',
    section: true,
    variants: [
      {
        id: 'strip',
        name: 'One strip',
        best: 'Two to four plans that differ by a few lines.',
        structure: 'Plans side by side inside one bordered strip split by hairlines; the usual plan gets a tinted background, not a glow.',
        css: `.pricing{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:calc(var(--radius) + 6px);overflow:hidden;font-family:var(--font);color:var(--ink)}.pricing .plan{display:grid;gap:8px;align-content:start;padding:20px;background:var(--bg)}.pricing .plan.main{background:var(--surface)}.pricing h3{margin:0;font-size:14px;font-weight:600}.pricing b{font-size:30px;font-weight:600;letter-spacing:-.03em}.pricing p{margin:0;font-size:13px;color:var(--muted)}`,
        html: '<section class="pricing"><div class="plan"><h3>Free</h3><b>$0</b><p>Up to 3 people</p></div><div class="plan main"><h3>Team</h3><b>$12</b><p>Per person, monthly</p></div><div class="plan"><h3>Business</h3><b>$24</b><p>SSO and audit log</p></div></section>',
      },
      {
        id: 'table',
        name: 'Comparison table',
        best: 'Buyers comparing many features across plans.',
        structure: 'A real table: plans as columns, features as rows, prices in the header row. Wrap it in an element with overflow-x: auto so it scrolls sideways on small screens.',
        css: `.pricing{width:100%;border-collapse:collapse;font:14px var(--font);color:var(--ink)}.pricing th,.pricing td{padding:12px 10px;text-align:left;border-bottom:1px solid var(--line)}.pricing thead th{font-size:13px;font-weight:600}.pricing thead b{display:block;font-size:22px;font-weight:600}.pricing td{color:var(--muted)}.pricing td:first-child{color:var(--ink)}`,
        html: '<table class="pricing"><thead><tr><th></th><th>Free<b>$0</b></th><th>Team<b>$12</b></th><th>Business<b>$24</b></th></tr></thead><tbody><tr><td>People</td><td>3</td><td>30</td><td>Unlimited</td></tr><tr><td>Shared inbox</td><td>Yes</td><td>Yes</td><td>Yes</td></tr></tbody></table>',
      },
      {
        id: 'single',
        name: 'One plan, plainly',
        best: 'Most buyers need one plan; the rest is a footnote.',
        structure: 'One large price with what it includes, and a single line underneath for the free and business options.',
        css: `.pricing{display:grid;gap:14px;max-width:440px;font-family:var(--font);color:var(--ink)}.pricing .price{display:flex;align-items:baseline;gap:8px}.pricing b{font-size:52px;font-weight:600;letter-spacing:-.04em}.pricing .per{color:var(--muted);font-size:14px}.pricing ul{margin:0;padding:0;list-style:none;display:grid;gap:6px;font-size:14px}.pricing .other{font-size:13px;color:var(--muted);padding-top:12px;border-top:1px solid var(--line)}`,
        html: '<section class="pricing"><div class="price"><b>$12</b><span class="per">per person, monthly</span></div><ul><li>Pipeline, inbox and tasks</li><li>Up to 30 people</li></ul><p class="other">Free for up to 3 people. Business with SSO is $24.</p></section>',
      },
    ],
  },
  {
    id: 'faq',
    label: 'FAQ',
    section: true,
    variants: [
      {
        id: 'accordion',
        name: 'Accordion',
        best: 'Five or more questions; keeps the page short.',
        structure: 'Native <details> elements, one per question, split by hairlines, with a plus that turns into a cross.',
        css: `.faq{font-family:var(--font);color:var(--ink);border-top:1px solid var(--line)}.faq details{border-bottom:1px solid var(--line)}.faq summary{display:flex;justify-content:space-between;gap:16px;padding:14px 0;font-size:15px;font-weight:500;cursor:pointer;list-style:none}.faq summary::-webkit-details-marker{display:none}.faq summary::after{content:"+";color:var(--muted)}.faq details[open] summary::after{content:"×"}.faq p{margin:0 0 14px;font-size:14px;line-height:1.55;color:var(--muted)}`,
        html: '<section class="faq"><details open><summary>Can I export my data?</summary><p>Yes. Contacts export to CSV in one click.</p></details><details><summary>Does it work offline?</summary><p>Yes.</p></details><details><summary>Can I host it myself?</summary><p>Yes.</p></details></section>',
      },
      {
        id: 'columns',
        name: 'Question and answer side by side',
        best: 'Three or four answers people should read without clicking.',
        structure: 'Each row: question on the left, answer on the right, always open; rows split by hairlines; stacks on small screens.',
        css: `.faq{font-family:var(--font);color:var(--ink)}.faq .qa{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:6px 32px;padding:14px 0;border-bottom:1px solid var(--line)}.faq h3{margin:0;font-size:15px;font-weight:600}.faq p{margin:0;font-size:14px;line-height:1.55;color:var(--muted)}`,
        html: '<section class="faq"><div class="qa"><h3>Can I export my data?</h3><p>Yes. Contacts export to CSV in one click.</p></div><div class="qa"><h3>Does it work offline?</h3><p>Yes. Everything runs in the browser.</p></div></section>',
      },
      {
        id: 'grid',
        name: 'Two-column grid',
        best: 'Many short answers that scan well.',
        structure: 'Questions and answers in a two-column grid of plain text blocks; one column on small screens.',
        css: `.faq{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:24px 36px;font-family:var(--font);color:var(--ink)}.faq h3{margin:0;font-size:15px;font-weight:600}.faq p{margin:6px 0 0;font-size:14px;line-height:1.55;color:var(--muted)}`,
        html: '<section class="faq"><div><h3>Can I export my data?</h3><p>Yes, to CSV in one click.</p></div><div><h3>Does it work offline?</h3><p>Yes, it runs in the browser.</p></div><div><h3>Can I host it myself?</h3><p>Yes, it is one HTML file.</p></div><div><h3>Where is data stored?</h3><p>In your browser.</p></div></section>',
      },
    ],
  },
];

export const COMPONENT_IDS = COMPONENT_LIBRARY.map((c) => c.id) as [string, ...string[]];

export function findComponent(id: string): ComponentSpec | undefined {
  return COMPONENT_LIBRARY.find((c) => c.id === id);
}

/** The spec handed to the agent: theme variables once, then only the picked components. Short on purpose. */
export function picksSpec(state: PicksState): string {
  const picked = state.requested.filter((id) => state.picks[id]);
  const waiting = state.requested.filter((id) => !state.picks[id]);
  const lines: string[] = [];
  if (picked.length > 0) {
    lines.push(`Theme variables (map to your own tokens): ${themeVariables(state.theme)}`);
    for (const id of picked) {
      const comp = findComponent(id);
      const variant = comp?.variants.find((v) => v.id === state.picks[id]);
      if (!comp || !variant) continue;
      lines.push(`\n${comp.label}: ${variant.name}.${variant.structure ? ` ${variant.structure}` : ''}\n${variant.css}`);
    }
  }
  if (waiting.length > 0) {
    lines.push(
      `\nNot picked yet: ${waiting.join(', ')}. Build other parts first; if you reach one before it is picked, use its first variant and check again before you finish.`,
    );
  }
  return lines.join('\n') || 'Nothing requested yet.';
}

/** Plain-text menu for hosts that cannot show the picker inline. */
export function picksMenu(requested: string[]): string {
  return requested
    .map((id) => {
      const comp = findComponent(id);
      return comp ? `${comp.id}: ${comp.variants.map((v) => `${v.id} (${v.name}: ${v.best})`).join(' | ')}` : '';
    })
    .filter(Boolean)
    .join('\n');
}
