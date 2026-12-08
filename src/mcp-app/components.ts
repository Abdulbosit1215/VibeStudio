import { App, applyDocumentTheme, applyHostFonts, applyHostStyleVariables, type McpUiHostContext } from '@modelcontextprotocol/ext-apps';
import {
  findComponent,
  normalizeTheme,
  themeVariables,
  type ComponentSpec,
  type ComponentVariant,
  type PickerTheme,
} from '../shared/components';

// Runs inline in the agent's chat (an MCP App). The user picks one variant per component while the agent
// keeps working; each pick is saved through the app-only tool vibestudio_record_pick and summarised into
// the model's context, so the agent reads it with vibestudio_get_picks before styling that component.

const SECTION_WIDTH = 720;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const titleEl = $('title');
const countEl = $('count');
const stepsEl = $<HTMLOListElement>('steps');
const stageTitle = $('stage-title');
const stageHint = $('stage-hint');
const optionsEl = $('options');
const sendEl = $<HTMLButtonElement>('send');
const statusEl = $('status');

let app: App | null = null;
let target = '';
let theme: PickerTheme = normalizeTheme(undefined);
let order: ComponentSpec[] = [];
let picks: Record<string, string> = {};
let current = '';
let projectDir: string | undefined;
/** True when this call passed its own theme; otherwise the theme saved on the server is used. */
let themeFromArgs = false;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const SYSTEM_FONTS = /^(system-ui|ui-sans-serif|ui-serif|sans-serif|serif|monospace|arial|helvetica|georgia|segoe ui|roboto)$/i;
const loadedFonts = new Set<string>();
/** Load the project's webfont so previews use the real face; falls back to the system font offline. */
function loadFont(family: string): void {
  if (!family || loadedFonts.has(family) || SYSTEM_FONTS.test(family)) return;
  loadedFonts.add(family);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:wght@400;500;600;700&display=swap`;
  link.addEventListener('load', () => requestAnimationFrame(fitSections));
  document.head.appendChild(link);
}

/** Draws a variant in its own shadow root with exactly the CSS the agent will receive. */
function drawPreview(frame: HTMLElement, comp: ComponentSpec, variant: ComponentVariant): void {
  const root = frame.attachShadow({ mode: 'open' });
  const stage = comp.section
    ? `.stage{position:absolute;top:0;left:0;width:${SECTION_WIDTH}px;padding:8px 28px;transform-origin:0 0}`
    : '.stage{display:grid;place-items:center;min-height:116px;padding:16px 12px}';
  root.innerHTML =
    `<style>:host{display:block;${themeVariables(theme)}}*{box-sizing:border-box}` +
    `.stage{background:var(--bg);color:var(--ink);font-family:var(--font)}${stage}${variant.css}</style>` +
    `<div class="stage">${variant.html.replaceAll('{{brand}}', escapeHtml(theme.brand))}</div>`;
}

/** Section previews are laid out at desktop width, then scaled to the card. All three share one height. */
function fitSections(): void {
  const frames = [...optionsEl.querySelectorAll<HTMLElement>('.frame.section')];
  if (frames.length === 0) return;
  let tallest = 0;
  for (const frame of frames) {
    const stage = frame.shadowRoot?.querySelector<HTMLElement>('.stage');
    if (!stage) continue;
    const scale = frame.clientWidth / SECTION_WIDTH;
    stage.style.transform = `scale(${scale})`;
    tallest = Math.max(tallest, stage.offsetHeight * scale);
  }
  for (const frame of frames) frame.style.height = `${Math.ceil(tallest)}px`;
}
new ResizeObserver(() => fitSections()).observe(optionsEl);

function variantName(compId: string): string {
  const comp = findComponent(compId);
  return comp?.variants.find((v) => v.id === picks[compId])?.name ?? '';
}

function renderSteps(): void {
  stepsEl.replaceChildren(
    ...order.map((comp) => {
      const li = el('li');
      const btn = el('button', `step${picks[comp.id] ? ' done' : ''}`);
      btn.type = 'button';
      btn.append(el('span', '', comp.label), el('small', '', picks[comp.id] ? variantName(comp.id) : 'Not picked'));
      if (comp.id === current) btn.setAttribute('aria-current', 'step');
      btn.addEventListener('click', () => show(comp.id, true));
      li.append(btn);
      return li;
    }),
  );
  const done = order.filter((c) => picks[c.id]).length;
  countEl.textContent = order.length ? `${done} of ${order.length} picked` : '';
  sendEl.disabled = done === 0;
}

function show(compId: string, focus = false): void {
  const comp = findComponent(compId);
  if (!comp) return;
  current = compId;
  stageTitle.textContent = comp.label;
  stageHint.textContent = picks[compId] ? `Picked: ${variantName(compId)}. Click another to change it.` : 'Pick one.';
  optionsEl.replaceChildren(
    ...comp.variants.map((variant, i) => {
      const card = el('button', 'option');
      card.type = 'button';
      card.setAttribute('aria-pressed', String(picks[compId] === variant.id));
      const frame = el('span', `frame${comp.section ? ' section' : ''}`);
      frame.inert = true;
      drawPreview(frame, comp, variant);
      const meta = el('span', 'meta');
      // The ring and aria-pressed mark the pick; no extra line, so the layout never shifts under the cursor
      meta.append(el('span', 'name', `${i + 1}. ${variant.name}`), el('span', 'best', variant.best));
      card.append(frame, meta);
      card.addEventListener('click', () => void pick(comp, variant));
      return card;
    }),
  );
  renderSteps();
  requestAnimationFrame(fitSections);
  if (focus) stageTitle.focus();
}

function summary(): string {
  const chosen = order.filter((c) => picks[c.id]).map((c) => `${c.id}=${picks[c.id]}`);
  const waiting = order.filter((c) => !picks[c.id]).map((c) => c.id);
  return [
    `Component picks for ${target || 'this task'}: ${chosen.join(', ') || 'none yet'}.`,
    waiting.length ? `Not picked yet: ${waiting.join(', ')}.` : '',
    'Call vibestudio_get_picks for the CSS before styling these.',
  ]
    .filter(Boolean)
    .join(' ');
}

async function pick(comp: ComponentSpec, variant: ComponentVariant): Promise<void> {
  picks = { ...picks, [comp.id]: variant.id };
  const next = order.find((c, i) => i > order.indexOf(comp) && !picks[c.id]) ?? order.find((c) => !picks[c.id]);
  show(comp.id);
  try {
    if (app) {
      const result = await app.callServerTool({
        name: 'vibestudio_record_pick',
        arguments: { component: comp.id, variant: variant.id, ...(projectDir ? { projectDir } : {}) },
      });
      if (result.isError) throw new Error(result.content?.map((c) => ('text' in c ? c.text : '')).join(' ') || 'not saved');
      await app.updateModelContext({ content: [{ type: 'text', text: summary() }] }).catch(() => undefined);
    }
    statusEl.textContent = next
      ? `Saved ${variant.name} for ${comp.label}. Next: ${next.label}.`
      : 'All picked. Your agent reads them before styling, or send them now.';
  } catch (err) {
    statusEl.textContent = `Could not save ${comp.label}: ${err instanceof Error ? err.message : String(err)}. Click it again to retry.`;
    return;
  }
  // A short pause so the user sees the pick land before the next component replaces it
  if (next) setTimeout(() => current === comp.id && show(next.id), 450);
}

sendEl.addEventListener('click', async () => {
  if (!app) return;
  sendEl.disabled = true;
  try {
    const res = await app.sendMessage({ role: 'user', content: [{ type: 'text', text: summary() }] });
    statusEl.textContent = res?.isError ? 'The chat did not accept the message. Your picks are saved; tell your agent "apply my picks".' : 'Sent to your agent.';
  } catch {
    statusEl.textContent = 'The chat did not accept the message. Your picks are saved; tell your agent "apply my picks".';
  } finally {
    sendEl.disabled = false;
  }
});

/** Merges server state into the view. Returns true when something visible changed. */
function mergeState(value: unknown): boolean {
  const state = value as { picks?: unknown; theme?: Partial<PickerTheme> } | null;
  let changed = false;
  if (!themeFromArgs && state?.theme && typeof state.theme === 'object') {
    const next = normalizeTheme(state.theme);
    if (JSON.stringify(next) !== JSON.stringify(theme)) {
      theme = next;
      loadFont(theme.font);
      changed = true;
    }
  }
  const incoming = state?.picks;
  if (incoming && typeof incoming === 'object') {
    for (const [id, variant] of Object.entries(incoming as Record<string, unknown>)) {
      if (typeof variant === 'string' && findComponent(id)?.variants.some((v) => v.id === variant) && !picks[id]) {
        picks[id] = variant;
        changed = true;
      }
    }
  }
  return changed;
}

function setup(args: Record<string, unknown>): void {
  const ids = Array.isArray(args.components) ? args.components.filter((id): id is string => typeof id === 'string') : [];
  order = [...new Set(ids)].map((id) => findComponent(id)).filter((c): c is ComponentSpec => Boolean(c));
  if (order.length === 0) return;
  target = typeof args.target === 'string' ? args.target.slice(0, 80) : '';
  themeFromArgs = Boolean(args.theme && typeof args.theme === 'object');
  theme = normalizeTheme(args.theme as Partial<PickerTheme> | undefined);
  projectDir = typeof args.projectDir === 'string' ? args.projectDir : undefined;
  titleEl.textContent = target ? `Pick components for ${target}` : 'Pick components';
  loadFont(theme.font);
  show((order.find((c) => !picks[c.id]) ?? order[0]).id);
}

function applyHost(ctx: McpUiHostContext | undefined): void {
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (ctx?.styles?.css?.fonts) applyHostFonts(ctx.styles.css.fonts);
}

async function start(): Promise<void> {
  if (window.parent === window) {
    stageTitle.textContent = 'Open this from an agent chat';
    stageHint.textContent = 'The picker appears when your agent calls vibestudio_pick_components.';
    return;
  }
  app = new App({ name: 'vibestudio-component-picker', version: '1.0.0' }, {}, { autoResize: true });
  app.ontoolinput = (params) => {
    setup(params.arguments ?? {});
    // Earlier picks (from this or a previous round) are on disk; show them as already done
    void app
      ?.callServerTool({ name: 'vibestudio_record_pick', arguments: projectDir ? { projectDir } : {} })
      .then((res) => {
        if (res.isError) return;
        if (mergeState(res.structuredContent) && order.length) show((order.find((c) => !picks[c.id]) ?? order[0]).id);
      })
      .catch(() => undefined);
  };
  app.ontoolresult = (result) => {
    if (mergeState(result.structuredContent) && order.length) show(current || order[0].id);
  };
  app.onhostcontextchanged = (ctx) => applyHost(ctx);
  await app.connect();
  applyHost(app.getHostContext());
}

start().catch((err) => {
  statusEl.textContent = `The picker could not start: ${err instanceof Error ? err.message : String(err)}`;
});
