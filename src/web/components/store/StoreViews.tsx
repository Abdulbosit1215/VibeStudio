import React, { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  ExternalLink,
  Eye,
  FolderPlus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { GithubIcon } from '../GithubIcon';
import type {
  BackgroundData,
  BackgroundKind,
  BrandStyleData,
  CatalogItem,
  CatalogItemType,
  PromptData,
  PromptDemoKind,
  SchemeData,
  SchemePalette,
  SpecData,
} from '../../../shared/store-types';
import { CATALOG_ITEM_TYPES } from '../../../shared/store-types';
import { blueprintVars, withBlueprintColor } from '../../lib/blueprintColor';
import {
  backgroundSiteCss,
  brandSiteCss,
  schemeSiteCss,
  storeApi,
  type StoreCatalogApi,
} from '../../lib/store-api';
import {
  BackgroundSwatch,
  BrandPreview,
  LiveDemo,
  PromptDemo,
  RatingStars,
  SchemePreviewPage,
  SchemeStrip,
} from './Previews';

export interface StoreActions {
  store: StoreCatalogApi;
  onToast: (m: string) => void;
  onPreviewCss: (label: string, cssText: string, agentNote: string) => void;
  onSendToAgent: (title: string, note: string) => void;
  onRunPrompt?: (text: string, title: string) => void;
}

/* ------------------------------------------------------------------ */
/* Shared bits                                                          */
/* ------------------------------------------------------------------ */
const copyText = async (text: string, onToast: (m: string) => void, label = 'Copied') => {
  try {
    await navigator.clipboard.writeText(text);
    onToast(label);
  } catch {
    onToast('Clipboard unavailable in this browser');
  }
};

const isUserItem = (i: CatalogItem) => i.origin !== 'builtin';

const OriginChip: React.FC<{ item: CatalogItem }> = ({ item }) =>
  item.origin === 'builtin' ? null : <span className="st-chip accent">{item.origin === 'user' ? 'Yours' : 'Imported'}</span>;

const License: React.FC<{ item: CatalogItem }> = ({ item }) =>
  item.license || item.attribution ? (
    <p className="st-license" title={item.attribution}>
      {item.license && <span className="st-chip">{item.license}</span>}
      {item.attribution && <span className="st-attr">{item.attribution}</span>}
    </p>
  ) : null;

export const SectionHead: React.FC<{ title: string; sub: string; children?: React.ReactNode }> = ({ title, sub, children }) => (
  <div className="st-head">
    <div>
      <h2>{title}</h2>
      <p>{sub}</p>
    </div>
    {children && <div className="st-head-actions">{children}</div>}
  </div>
);

export const FilterBar: React.FC<{
  query: string;
  setQuery: (q: string) => void;
  options?: Array<{ id: string; label: string }>;
  value?: string;
  onChange?: (id: string) => void;
  placeholder?: string;
}> = ({ query, setQuery, options, value, onChange, placeholder = 'Search' }) => (
  <div className="st-filterbar">
    <label className="st-search">
      <Search size={14} />
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
    {options && (
      <div className="st-pills" role="tablist">
        {options.map((o) => (
          <button key={o.id} type="button" role="tab" aria-selected={value === o.id} className={value === o.id ? 'on' : ''} onClick={() => onChange?.(o.id)}>
            {o.label}
          </button>
        ))}
      </div>
    )}
  </div>
);

/** Items whose data can drive the visual preview for their type; others are listed as links. */
const hasVisual = (i: CatalogItem): boolean => {
  const d = (i.data ?? {}) as Record<string, any>;
  switch (i.type) {
    case 'brand':
      return typeof d.canvas === 'string' && typeof d.primary === 'string';
    case 'scheme':
      return !!(d.light?.bg && d.dark?.bg);
    case 'background':
      return typeof d.css === 'string' && d.css.length > 0;
    case 'prompt':
      return typeof d.prompt === 'string';
    default:
      return true;
  }
};

/** Linked open-source libraries / imported references for a visual type. */
const ResourceStrip: React.FC<{ items: CatalogItem[]; a: StoreActions; title?: string }> = ({ items, a, title = 'Open-source libraries & references' }) =>
  items.length === 0 ? null : (
    <div className="st-panel">
      <h3>{title}</h3>
      <div className="st-table">
        {items.map((i) => {
          const href = i.url || String((i.data as { url?: string }).url ?? '');
          return (
            <div key={i.id} className="st-tr">
              <span className="st-td-main">
                {href ? (
                  <a href={href} target="_blank" rel="noreferrer noopener">
                    {i.title}
                  </a>
                ) : (
                  <b>{i.title}</b>
                )}
                <small>{i.summary || i.attribution}</small>
              </span>
              {i.license && <span className="st-chip">{i.license}</span>}
              <RatingStars value={a.store.ratings[i.id]} onRate={(n) => a.store.rate(i.id, n)} />
            </div>
          );
        })}
      </div>
    </div>
  );

const matches = (i: CatalogItem, q: string) =>
  !q.trim() || `${i.title} ${i.summary ?? ''} ${i.tags.join(' ')} ${i.collection ?? ''}`.toLowerCase().includes(q.trim().toLowerCase());

const ItemFooter: React.FC<{ item: CatalogItem; a: StoreActions; onEdit?: () => void }> = ({ item, a, onEdit }) => (
  <div className="st-card-foot">
    <RatingStars value={a.store.ratings[item.id]} onRate={(n) => a.store.rate(item.id, n)} />
    <span className="st-spacer" />
    {onEdit && (
      <button type="button" className="st-icon-btn" aria-label={`Edit ${item.title}`} title={isUserItem(item) ? 'Edit' : 'Duplicate & edit'} onClick={onEdit}>
        <Pencil size={13} />
      </button>
    )}
    {isUserItem(item) && (
      <button
        type="button"
        className="st-icon-btn danger"
        aria-label={`Delete ${item.title}`}
        onClick={() => {
          if (window.confirm(`Remove “${item.title}” from your library?`)) a.store.remove(item.id);
        }}
      >
        <Trash2 size={13} />
      </button>
    )}
  </div>
);

/** Modal shell used by every editor. */
const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }> = ({ title, onClose, children, wide }) => (
  <div className="st-modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <div className={`st-modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="st-modal-head">
        <h3>{title}</h3>
        <button type="button" className="st-icon-btn" aria-label="Close" onClick={onClose}>
          <X size={15} />
        </button>
      </div>
      {children}
    </div>
  </div>
);

const Field: React.FC<{ label: string; children: React.ReactNode; hint?: string }> = ({ label, children, hint }) => (
  <label className="st-field">
    <span>{label}</span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
);

const ColorField: React.FC<{ label: string; value: string; onChange: (v: string) => void }> = ({ label, value, onChange }) => (
  <label className="st-color">
    <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value)} aria-label={label} />
    <span>{label}</span>
    <input className="st-hex" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label} hex`} spellCheck={false} />
  </label>
);

const MetaFields: React.FC<{
  item: Partial<CatalogItem>;
  set: (p: Partial<CatalogItem>) => void;
  collections: string[];
}> = ({ item, set, collections }) => (
  <div className="st-form-grid">
    <Field label="Name">
      <input value={item.title ?? ''} onChange={(e) => set({ title: e.target.value })} maxLength={120} required />
    </Field>
    <Field label="Collection">
      <input list="st-collections" value={item.collection ?? ''} onChange={(e) => set({ collection: e.target.value })} maxLength={60} />
      <datalist id="st-collections">
        {collections.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
    </Field>
    <Field label="Summary">
      <input value={item.summary ?? ''} onChange={(e) => set({ summary: e.target.value })} maxLength={400} />
    </Field>
    <Field label="Tags" hint="Comma separated">
      <input value={(item.tags ?? []).join(', ')} onChange={(e) => set({ tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) })} />
    </Field>
  </div>
);

/** Builtins become new user items when edited; user items are updated in place. */
function draftFrom<T>(item: CatalogItem | null, type: CatalogItemType, data: T, title = 'Untitled'): Partial<CatalogItem> {
  if (item && isUserItem(item)) return { ...item, data: { ...(item.data as object) } };
  return {
    type,
    title: item ? `${item.title} (custom)` : title,
    summary: item?.summary,
    tags: item ? [...item.tags.filter((t) => t !== 'open-source')] : [],
    attribution: item?.license ? `Based on ${item.title}${item.attribution ? ` — ${item.attribution}` : ''}` : undefined,
    license: item?.license ?? undefined,
    data: (item?.data as Record<string, unknown>) ?? (data as unknown as Record<string, unknown>),
  };
}

const EditorActions: React.FC<{ onCancel: () => void; onSave: () => void; saving?: boolean }> = ({ onCancel, onSave, saving }) => (
  <div className="st-modal-foot">
    <button type="button" className="st-btn" onClick={onCancel}>
      Cancel
    </button>
    <button type="button" className="st-btn primary" disabled={saving} onClick={onSave}>
      {saving ? 'Saving…' : 'Save to library'}
    </button>
  </div>
);

function useSaver(a: StoreActions, onDone: () => void) {
  const [saving, setSaving] = useState(false);
  return {
    saving,
    save: async (draft: Partial<CatalogItem>) => {
      if (!draft.title?.trim()) {
        a.onToast('Give it a name first');
        return;
      }
      setSaving(true);
      const r = await a.store.save(draft);
      setSaving(false);
      if (r) onDone();
    },
  };
}

/* ------------------------------------------------------------------ */
/* Brand styles                                                          */
/* ------------------------------------------------------------------ */
const BLANK_BRAND: BrandStyleData = {
  canvas: '#ffffff',
  surface: '#f6f6f8',
  text: '#111114',
  muted: '#6b6b76',
  primary: '#5b5bf0',
  accent: '#f59e0b',
  border: '#e4e4ea',
  radius: 10,
  fontSans: 'Inter, system-ui, sans-serif',
  fontDisplay: 'Inter, system-ui, sans-serif',
  shadow: 'soft',
  isDark: false,
};
const FONT_CHOICES = [
  'Inter, system-ui, sans-serif',
  'Geist, system-ui, sans-serif',
  '"Plus Jakarta Sans", system-ui, sans-serif',
  '"DM Sans", system-ui, sans-serif',
  '"Space Grotesk", system-ui, sans-serif',
  'Georgia, "Times New Roman", serif',
  '"Playfair Display", Georgia, serif',
  '"IBM Plex Mono", ui-monospace, monospace',
  'system-ui, sans-serif',
];

const brandNote = (title: string, b: BrandStyleData) =>
  `Restyle the site with the “${title}” brand style. Tokens: canvas ${b.canvas}, surface ${b.surface}, text ${b.text}, muted ${b.muted}, primary ${b.primary}, accent ${b.accent}, border ${b.border}, radius ${b.radius}px, shadow ${b.shadow}, body font ${b.fontSans}, display font ${b.fontDisplay}. Map these onto the project's existing CSS variables/Tailwind theme, keep layouts responsive at every breakpoint, and keep text contrast at WCAG AA or better.`;

const BrandEditor: React.FC<{ a: StoreActions; base: CatalogItem | null; onClose: () => void }> = ({ a, base, onClose }) => {
  const [draft, setDraft] = useState<Partial<CatalogItem>>(() => draftFrom(base, 'brand', BLANK_BRAND, 'My brand'));
  const b = { ...BLANK_BRAND, ...(draft.data as Partial<BrandStyleData>) };
  const setB = (p: Partial<BrandStyleData>) => setDraft((d) => ({ ...d, data: { ...b, ...p } }));
  const { save, saving } = useSaver(a, onClose);
  return (
    <Modal title={base && isUserItem(base) ? `Edit ${base.title}` : 'Create brand style'} onClose={onClose} wide>
      <div className="st-editor">
        <div className="st-editor-form">
          <MetaFields item={draft} set={(p) => setDraft((d) => ({ ...d, ...p }))} collections={a.store.data?.user.collections ?? []} />
          <div className="st-color-grid">
            {(['canvas', 'surface', 'text', 'muted', 'primary', 'accent', 'border'] as const).map((k) => (
              <ColorField key={k} label={k} value={b[k]} onChange={(v) => setB({ [k]: v })} />
            ))}
          </div>
          <div className="st-form-grid">
            <Field label={`Radius · ${b.radius}px`}>
              <input type="range" min={0} max={28} value={b.radius} onChange={(e) => setB({ radius: Number(e.target.value) })} />
            </Field>
            <Field label="Depth">
              <select value={b.shadow} onChange={(e) => setB({ shadow: e.target.value as BrandStyleData['shadow'] })}>
                <option value="none">Flat</option>
                <option value="soft">Soft</option>
                <option value="lifted">Lifted</option>
                <option value="hard">Hard offset</option>
              </select>
            </Field>
            <Field label="Body font">
              <select value={b.fontSans} onChange={(e) => setB({ fontSans: e.target.value })}>
                {[b.fontSans, ...FONT_CHOICES.filter((f) => f !== b.fontSans)].map((f) => (
                  <option key={f} value={f}>
                    {f.split(',')[0].replace(/"/g, '')}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Display font">
              <select value={b.fontDisplay} onChange={(e) => setB({ fontDisplay: e.target.value })}>
                {[b.fontDisplay, ...FONT_CHOICES.filter((f) => f !== b.fontDisplay)].map((f) => (
                  <option key={f} value={f}>
                    {f.split(',')[0].replace(/"/g, '')}
                  </option>
                ))}
              </select>
            </Field>
            <label className="st-check">
              <input type="checkbox" checked={b.isDark} onChange={(e) => setB({ isDark: e.target.checked })} /> Dark style
            </label>
          </div>
        </div>
        <div className="st-editor-preview">
          <BrandPreview b={b} />
          <button type="button" className="st-btn" onClick={() => a.onPreviewCss(draft.title || 'Custom brand', brandSiteCss(b), brandNote(draft.title || 'Custom brand', b))}>
            <Eye size={13} /> Try on my site
          </button>
        </div>
      </div>
      <EditorActions onCancel={onClose} onSave={() => save(draft)} saving={saving} />
    </Modal>
  );
};

export const BrandStudio: React.FC<{ a: StoreActions }> = ({ a }) => {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState<CatalogItem | null | undefined>(undefined);
  const refs = a.store.byType('brand').filter((i) => !hasVisual(i) && matches(i, q));
  const list = a.store
    .byType('brand')
    .filter(hasVisual)
    .filter((i) => matches(i, q))
    .filter((i) => {
      const d = i.data as unknown as BrandStyleData;
      if (filter === 'mine') return isUserItem(i);
      if (filter === 'light') return !d.isDark;
      if (filter === 'dark') return d.isDark;
      return true;
    });
  return (
    <section className="st-section">
      <SectionHead title="Brand style studio" sub="Original presets plus your own styles. Edit any preset to make it yours, preview it on your site, then hand the tokens to your agent.">
        <button type="button" className="st-btn primary" onClick={() => setEditing(null)}>
          <Plus size={13} /> New style
        </button>
      </SectionHead>
      <FilterBar
        query={q}
        setQuery={setQ}
        placeholder="Search styles"
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'all', label: 'All' },
          { id: 'mine', label: 'Mine' },
          { id: 'light', label: 'Light' },
          { id: 'dark', label: 'Dark' },
        ]}
      />
      {list.length === 0 ? (
        <div className="st-empty">No styles match. Create one with “New style”.</div>
      ) : (
        <div className="st-grid">
          {list.map((item) => {
            const b = item.data as unknown as BrandStyleData;
            return (
              <article key={item.id} className="st-card">
                <BrandPreview b={b} compact />
                <div className="st-card-body">
                  <div className="st-card-title">
                    <h3>{item.title}</h3>
                    <OriginChip item={item} />
                  </div>
                  {item.summary && <p className="st-desc">{item.summary}</p>}
                  <div className="st-actions">
                    <button type="button" className="st-btn sm" onClick={() => a.onPreviewCss(item.title, brandSiteCss(b), brandNote(item.title, b))}>
                      <Eye size={12} /> Try live
                    </button>
                    <button type="button" className="st-btn sm" onClick={() => a.onSendToAgent(`Brand style: ${item.title}`, brandNote(item.title, b))}>
                      <Send size={12} /> Send to agent
                    </button>
                  </div>
                  <ItemFooter item={item} a={a} onEdit={() => setEditing(item)} />
                </div>
              </article>
            );
          })}
        </div>
      )}
      <ResourceStrip items={refs} a={a} />
      {editing !== undefined && <BrandEditor a={a} base={editing} onClose={() => setEditing(undefined)} />}
    </section>
  );
};

/* ------------------------------------------------------------------ */
/* Color schemes                                                         */
/* ------------------------------------------------------------------ */
const BLANK_SCHEME: SchemeData = {
  light: { bg: '#ffffff', surface: '#f5f5f7', text: '#16161a', muted: '#6e6e78', primary: '#2563eb', accent: '#0ea5e9', border: '#e2e2e8' },
  dark: { bg: '#0f0f13', surface: '#1a1a20', text: '#f2f2f5', muted: '#9a9aa6', primary: '#60a5fa', accent: '#38bdf8', border: '#2a2a33' },
};
const schemeNote = (title: string, s: SchemeData) =>
  `Apply the “${title}” color scheme with both modes. Light: ${JSON.stringify(s.light)}. Dark: ${JSON.stringify(s.dark)}. Wire them to CSS variables switched by prefers-color-scheme and a [data-theme] attribute, and keep text contrast at WCAG AA or better.`;

const SchemeEditor: React.FC<{ a: StoreActions; base: CatalogItem | null; onClose: () => void }> = ({ a, base, onClose }) => {
  const [draft, setDraft] = useState<Partial<CatalogItem>>(() => draftFrom(base, 'scheme', BLANK_SCHEME, 'My scheme'));
  const [mode, setMode] = useState<'light' | 'dark'>('light');
  const s = { ...BLANK_SCHEME, ...(draft.data as Partial<SchemeData>) };
  const p = s[mode];
  const setP = (patch: Partial<SchemePalette>) => setDraft((d) => ({ ...d, data: { ...s, [mode]: { ...p, ...patch } } }));
  const { save, saving } = useSaver(a, onClose);
  return (
    <Modal title={base && isUserItem(base) ? `Edit ${base.title}` : 'Create color scheme'} onClose={onClose} wide>
      <div className="st-editor">
        <div className="st-editor-form">
          <MetaFields item={draft} set={(x) => setDraft((d) => ({ ...d, ...x }))} collections={a.store.data?.user.collections ?? []} />
          <div className="st-pills" role="tablist">
            {(['light', 'dark'] as const).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
                {m === 'light' ? 'Light mode' : 'Dark mode'}
              </button>
            ))}
          </div>
          <div className="st-color-grid">
            {(Object.keys(p) as Array<keyof SchemePalette>).map((k) => (
              <ColorField key={k} label={k} value={p[k]} onChange={(v) => setP({ [k]: v })} />
            ))}
          </div>
        </div>
        <div className="st-editor-preview">
          <SchemePreviewPage p={p} name={draft.title || 'Scheme'} />
        </div>
      </div>
      <EditorActions onCancel={onClose} onSave={() => save(draft)} saving={saving} />
    </Modal>
  );
};

export const SchemeGallery: React.FC<{ a: StoreActions }> = ({ a }) => {
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<'light' | 'dark'>('light');
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<CatalogItem | null | undefined>(undefined);
  const refs = a.store.byType('scheme').filter((i) => !hasVisual(i) && matches(i, q));
  const list = a.store
    .byType('scheme')
    .filter(hasVisual)
    .filter((i) => matches(i, q))
    .filter((i) => (filter === 'mine' ? isUserItem(i) : filter === 'oss' ? !!i.license : true));
  const open = list.find((i) => i.id === openId) ?? list[0];
  const openData = open ? (open.data as unknown as SchemeData) : null;
  return (
    <section className="st-section">
      <SectionHead title="Color scheme library" sub="Open-source palettes (credited with their licenses) and originals, each with light and dark modes. Open one to see it on a full sample page with contrast checks.">
        <div className="st-pills" role="tablist" aria-label="Preview mode">
          {(['light', 'dark'] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
              {m === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </div>
        <button type="button" className="st-btn primary" onClick={() => setEditing(null)}>
          <Plus size={13} /> New scheme
        </button>
      </SectionHead>
      <FilterBar
        query={q}
        setQuery={setQ}
        placeholder="Search schemes"
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'all', label: 'All' },
          { id: 'oss', label: 'Open source' },
          { id: 'mine', label: 'Mine' },
        ]}
      />
      {open && openData && (
        <div className="st-scheme-detail">
          <SchemePreviewPage p={openData[mode]} name={open.title} />
          <div className="st-scheme-detail-side">
            <div className="st-card-title">
              <h3>{open.title}</h3>
              <OriginChip item={open} />
            </div>
            {open.summary && <p className="st-desc">{open.summary}</p>}
            <License item={open} />
            <div className="st-actions col">
              <button type="button" className="st-btn" onClick={() => a.onPreviewCss(`${open.title} (${mode})`, schemeSiteCss(openData[mode]), schemeNote(open.title, openData))}>
                <Eye size={13} /> Try {mode} on my site
              </button>
              <button type="button" className="st-btn primary" onClick={() => a.onSendToAgent(`Color scheme: ${open.title}`, schemeNote(open.title, openData))}>
                <Send size={13} /> Send to agent
              </button>
              <button type="button" className="st-btn" onClick={() => copyText(JSON.stringify(openData, null, 2), a.onToast, 'Copied palette JSON')}>
                <Copy size={13} /> Copy JSON
              </button>
            </div>
            <ItemFooter item={open} a={a} onEdit={() => setEditing(open)} />
          </div>
        </div>
      )}
      <div className="st-grid dense">
        {list.map((item) => {
          const s = item.data as unknown as SchemeData;
          const p = s[mode];
          return (
            <button key={item.id} type="button" className={`st-scheme-tile ${open?.id === item.id ? 'on' : ''}`} onClick={() => setOpenId(item.id)} style={{ background: p.bg, color: p.text, borderColor: p.border }}>
              <SchemeStrip p={p} />
              <span className="st-scheme-name">
                {item.title}
                {item.license && <small style={{ color: p.muted }}>{item.license}</small>}
              </span>
            </button>
          );
        })}
      </div>
      {list.length === 0 && <div className="st-empty">No schemes match.</div>}
      <ResourceStrip items={refs} a={a} title="Open-source color systems" />
      {editing !== undefined && <SchemeEditor a={a} base={editing} onClose={() => setEditing(undefined)} />}
    </section>
  );
};

/* ------------------------------------------------------------------ */
/* Backgrounds                                                           */
/* ------------------------------------------------------------------ */
const BG_KINDS: BackgroundKind[] = ['gradient', 'mesh', 'pattern', 'noise', 'layered', 'aurora'];
const BLANK_BG: BackgroundData = {
  kind: 'mesh',
  css: 'radial-gradient(at 20% 20%, #3b82f6 0, transparent 50%), radial-gradient(at 80% 30%, #38bdf8 0, transparent 50%), radial-gradient(at 50% 90%, #f472b6 0, transparent 50%), #0f0f17',
  base: '#0f0f17',
  dark: true,
};

/** Simple builder: produces a mesh / linear / dotted / grid background from a few colors. */
function buildBackground(kind: BackgroundKind, c1: string, c2: string, c3: string, base: string, angle: number): Pick<BackgroundData, 'css' | 'size'> {
  switch (kind) {
    case 'gradient':
      return { css: `linear-gradient(${angle}deg, ${c1}, ${c2} 55%, ${c3})` };
    case 'pattern':
      return { css: `radial-gradient(${c1} 1px, transparent 1.5px), ${base}`, size: '18px 18px, auto' };
    case 'layered':
      return {
        css: `linear-gradient(${c1}22 1px, transparent 1px), linear-gradient(90deg, ${c1}22 1px, transparent 1px), radial-gradient(ellipse at top, ${c2}55, transparent 60%), ${base}`,
        size: '32px 32px, 32px 32px, auto, auto',
      };
    case 'aurora':
      return { css: `conic-gradient(from ${angle}deg at 50% 120%, ${c1}, ${c2}, ${c3}, ${c1}), ${base}` };
    case 'noise':
      return {
        css: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.18'/%3E%3C/svg%3E"), linear-gradient(${angle}deg, ${c1}, ${c2})`,
      };
    default:
      return {
        css: `radial-gradient(at 18% 22%, ${c1} 0, transparent 52%), radial-gradient(at 82% 28%, ${c2} 0, transparent 50%), radial-gradient(at 50% 92%, ${c3} 0, transparent 55%), ${base}`,
      };
  }
}

const BackgroundEditor: React.FC<{ a: StoreActions; base: CatalogItem | null; onClose: () => void }> = ({ a, base, onClose }) => {
  const [draft, setDraft] = useState<Partial<CatalogItem>>(() => draftFrom(base, 'background', BLANK_BG, 'My background'));
  const bg = { ...BLANK_BG, ...(draft.data as Partial<BackgroundData>) };
  const [cols, setCols] = useState({ c1: '#3b82f6', c2: '#38bdf8', c3: '#f472b6', angle: 135 });
  const [advanced, setAdvanced] = useState(!!base);
  const setBg = (p: Partial<BackgroundData>) => setDraft((d) => ({ ...d, data: { ...bg, ...p } }));
  const rebuild = (kind = bg.kind, c = cols, baseColor = bg.base) => setBg({ kind, base: baseColor, ...buildBackground(kind, c.c1, c.c2, c.c3, baseColor, c.angle), ...(kind !== 'pattern' && kind !== 'layered' ? { size: undefined } : {}) });
  const { save, saving } = useSaver(a, onClose);
  return (
    <Modal title={base && isUserItem(base) ? `Edit ${base.title}` : 'Create background'} onClose={onClose} wide>
      <div className="st-editor">
        <div className="st-editor-form">
          <MetaFields item={draft} set={(x) => setDraft((d) => ({ ...d, ...x }))} collections={a.store.data?.user.collections ?? []} />
          <div className="st-pills" role="tablist" aria-label="Kind">
            {BG_KINDS.map((k) => (
              <button key={k} type="button" role="tab" aria-selected={bg.kind === k} className={bg.kind === k ? 'on' : ''} onClick={() => rebuild(k)}>
                {k}
              </button>
            ))}
          </div>
          <div className="st-color-grid">
            {(['c1', 'c2', 'c3'] as const).map((k, i) => (
              <ColorField
                key={k}
                label={`Color ${i + 1}`}
                value={cols[k]}
                onChange={(v) => {
                  const next = { ...cols, [k]: v };
                  setCols(next);
                  rebuild(bg.kind, next);
                }}
              />
            ))}
            <ColorField label="Base" value={bg.base} onChange={(v) => rebuild(bg.kind, cols, v)} />
          </div>
          <div className="st-form-grid">
            <Field label={`Angle · ${cols.angle}°`}>
              <input
                type="range"
                min={0}
                max={360}
                value={cols.angle}
                onChange={(e) => {
                  const next = { ...cols, angle: Number(e.target.value) };
                  setCols(next);
                  rebuild(bg.kind, next);
                }}
              />
            </Field>
            <label className="st-check">
              <input type="checkbox" checked={bg.dark} onChange={(e) => setBg({ dark: e.target.checked })} /> Light text on top
            </label>
          </div>
          <button type="button" className="st-link-btn" onClick={() => setAdvanced(!advanced)}>
            {advanced ? 'Hide' : 'Show'} raw CSS
          </button>
          {advanced && (
            <div className="st-form-grid one">
              <Field label="background" hint="Any CSS background value; layers separated by commas">
                <textarea rows={4} value={bg.css} onChange={(e) => setBg({ css: e.target.value })} spellCheck={false} />
              </Field>
              <Field label="background-size (optional)">
                <input value={bg.size ?? ''} onChange={(e) => setBg({ size: e.target.value || undefined })} spellCheck={false} />
              </Field>
            </div>
          )}
        </div>
        <div className="st-editor-preview">
          <BackgroundSwatch b={bg} label={draft.title || 'Preview'} tall />
          <button type="button" className="st-btn" onClick={() => a.onPreviewCss(draft.title || 'Custom background', backgroundSiteCss(bg), `Use this page background: ${bg.css}${bg.size ? ` (background-size: ${bg.size})` : ''}`)}>
            <Eye size={13} /> Try on my site
          </button>
        </div>
      </div>
      <EditorActions onCancel={onClose} onSave={() => save(draft)} saving={saving} />
    </Modal>
  );
};

export const BackgroundGallery: React.FC<{ a: StoreActions }> = ({ a }) => {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const [editing, setEditing] = useState<CatalogItem | null | undefined>(undefined);
  const refs = a.store.byType('background').filter((i) => !hasVisual(i) && matches(i, q));
  const list = a.store
    .byType('background')
    .filter(hasVisual)
    .filter((i) => matches(i, q))
    .filter((i) => kind === 'all' || (kind === 'mine' ? isUserItem(i) : (i.data as unknown as BackgroundData).kind === kind));
  return (
    <section className="st-section">
      <SectionHead title="Background library" sub="Gradients, meshes, patterns, grain, layered surfaces and aurora fields — pure CSS, so they cost nothing at runtime. Build your own from a few colors.">
        <button type="button" className="st-btn primary" onClick={() => setEditing(null)}>
          <Plus size={13} /> New background
        </button>
      </SectionHead>
      <FilterBar
        query={q}
        setQuery={setQ}
        placeholder="Search backgrounds"
        value={kind}
        onChange={setKind}
        options={[{ id: 'all', label: 'All' }, ...BG_KINDS.map((k) => ({ id: k, label: k[0].toUpperCase() + k.slice(1) })), { id: 'mine', label: 'Mine' }]}
      />
      <div className="st-grid">
        {list.map((item) => {
          const b = item.data as unknown as BackgroundData;
          return (
            <article key={item.id} className="st-card">
              <BackgroundSwatch b={b} label={b.kind} />
              <div className="st-card-body">
                <div className="st-card-title">
                  <h3>{item.title}</h3>
                  <OriginChip item={item} />
                </div>
                <div className="st-actions">
                  <button
                    type="button"
                    className="st-btn sm"
                    onClick={() => a.onPreviewCss(item.title, backgroundSiteCss(b), `Use the “${item.title}” background: ${b.css}${b.size ? ` (background-size: ${b.size})` : ''}`)}
                  >
                    <Eye size={12} /> Try live
                  </button>
                  <button type="button" className="st-btn sm" onClick={() => copyText(`background: ${b.css};${b.size ? `\nbackground-size: ${b.size};` : ''}`, a.onToast, 'Copied CSS')}>
                    <Copy size={12} /> CSS
                  </button>
                </div>
                <ItemFooter item={item} a={a} onEdit={() => setEditing(item)} />
              </div>
            </article>
          );
        })}
      </div>
      {list.length === 0 && <div className="st-empty">No backgrounds match.</div>}
      <ResourceStrip items={refs} a={a} />
      {editing !== undefined && <BackgroundEditor a={a} base={editing} onClose={() => setEditing(undefined)} />}
    </section>
  );
};

/* ------------------------------------------------------------------ */
/* Specs: CRM templates/components, section blueprints, interactive parts */
/* ------------------------------------------------------------------ */
const SpecEditor: React.FC<{ a: StoreActions; type: CatalogItemType; base: CatalogItem | null; onClose: () => void }> = ({ a, type, base, onClose }) => {
  const [draft, setDraft] = useState<Partial<CatalogItem>>(() => draftFrom<SpecData>(base, type, { promptSpec: '' }, 'New spec'));
  const d = (draft.data ?? {}) as unknown as SpecData;
  const setD = (p: Partial<SpecData>) => setDraft((x) => ({ ...x, data: { ...d, ...p } }));
  const { save, saving } = useSaver(a, onClose);
  return (
    <Modal title={base && isUserItem(base) ? `Edit ${base.title}` : 'Create spec'} onClose={onClose}>
      <MetaFields item={draft} set={(x) => setDraft((y) => ({ ...y, ...x }))} collections={a.store.data?.user.collections ?? []} />
      <div className="st-form-grid one">
        <Field label="Agent brief" hint="What your coding agent should build. Be concrete about layout, states, motion and accessibility.">
          <textarea rows={9} value={d.promptSpec ?? ''} onChange={(e) => setD({ promptSpec: e.target.value })} />
        </Field>
        <Field label="Reference URL (optional)">
          <input type="url" value={d.url ?? ''} onChange={(e) => setD({ url: e.target.value || undefined })} placeholder="https://" />
        </Field>
      </div>
      <EditorActions onCancel={onClose} onSave={() => save(draft)} saving={saving} />
    </Modal>
  );
};

export const SpecGallery: React.FC<{
  a: StoreActions;
  types: CatalogItemType[];
  title: string;
  sub: string;
  newType: CatalogItemType;
  /** Section colour for blueprint demos and briefs. */
  demoAccent?: string;
  /** Shown under the heading, above the search. */
  toolbar?: React.ReactNode;
}> = ({ a, types, title, sub, newType, demoAccent, toolbar }) => {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState<CatalogItem | null | undefined>(undefined);
  const all = a.store.all.filter((i) => types.includes(i.type));
  const hasRefs = all.some((i) => i.id.startsWith('res:'));
  const list = all
    .filter((i) => matches(i, q))
    .filter((i) => {
      if (filter === 'mine') return isUserItem(i);
      if (filter === 'live') return !!(i.data as unknown as SpecData).demo;
      if (filter === 'oss') return i.id.startsWith('res:');
      return true;
    });
  return (
    <section className="st-section">
      <SectionHead title={title} sub={sub}>
        <button type="button" className="st-btn primary" onClick={() => setEditing(null)}>
          <Plus size={13} /> New
        </button>
      </SectionHead>
      {toolbar}
      <FilterBar
        query={q}
        setQuery={setQ}
        placeholder={`Search ${title.toLowerCase()}`}
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'all', label: 'All' },
          { id: 'live', label: 'Live demos' },
          ...(hasRefs ? [{ id: 'oss', label: 'Open-source libraries' }] : []),
          { id: 'mine', label: 'Mine' },
        ]}
      />
      <div className="st-grid">
        {list.map((item) => {
          const d = item.data as unknown as SpecData & { linkOnly?: boolean; url?: string; repoUrl?: string };
          const ref = item.id.startsWith('res:');
          const brief = d.promptSpec && demoAccent ? withBlueprintColor(d.promptSpec, demoAccent) : d.promptSpec;
          return (
            <article key={item.id} className="st-card">
              {ref ? (
                <div className="st-ref-head">
                  <GithubIcon size={18} />
                  <span>{item.attribution?.split(' · ')[0]}</span>
                </div>
              ) : (
                <div className="st-demo" style={demoAccent ? blueprintVars(demoAccent) : undefined}>
                  <LiveDemo demo={d.demo} />
                </div>
              )}
              <div className="st-card-body">
                <div className="st-card-title">
                  <h3>{item.title}</h3>
                  <OriginChip item={item} />
                  {d.linkOnly && <span className="st-chip warn">Reference only</span>}
                </div>
                {item.summary && <p className="st-desc">{item.summary}</p>}
                <License item={item} />
                <div className="st-actions">
                  {d.promptSpec && !d.linkOnly && (
                    <button type="button" className="st-btn sm" onClick={() => a.onSendToAgent(item.title, brief)}>
                      <Send size={12} /> Send to agent
                    </button>
                  )}
                  {d.promptSpec && (
                    <button type="button" className="st-btn sm" onClick={() => copyText(brief, a.onToast, 'Copied brief')}>
                      <Copy size={12} /> Brief
                    </button>
                  )}
                  {(item.url || d.url) && (
                    <a className="st-btn sm" href={item.url || d.url} target="_blank" rel="noreferrer noopener">
                      <ExternalLink size={12} /> Open
                    </a>
                  )}
                </div>
                <ItemFooter item={item} a={a} onEdit={ref ? undefined : () => setEditing(item)} />
              </div>
            </article>
          );
        })}
      </div>
      {list.length === 0 && <div className="st-empty">Nothing matches.</div>}
      {editing !== undefined && <SpecEditor a={a} type={editing?.type ?? newType} base={editing} onClose={() => setEditing(undefined)} />}
    </section>
  );
};

/* ------------------------------------------------------------------ */
/* Prompt library                                                         */
/* ------------------------------------------------------------------ */
const DEMO_KINDS: PromptDemoKind[] = [
  'stagger-hero',
  'scroll-reveal',
  'marquee',
  'bento-hover',
  'text-mask',
  'spotlight',
  'gradient-orbit',
  'kinetic-type',
  'counter',
  'tabs-indicator',
  'card-stack',
  'parallax-layers',
  'none',
];
const BLANK_PROMPT: PromptData = {
  prompt: 'GOAL:\n\nLAYOUT:\n\nMOTION:\n\nTIMING & EASING:\n\nACCESSIBILITY:\nRespect prefers-reduced-motion; animate transform and opacity only.',
  category: 'Hero',
  demo: 'stagger-hero',
};

const PromptEditor: React.FC<{ a: StoreActions; base: CatalogItem | null; onClose: () => void }> = ({ a, base, onClose }) => {
  const [draft, setDraft] = useState<Partial<CatalogItem>>(() => draftFrom(base, 'prompt', BLANK_PROMPT, 'New prompt'));
  const d = { ...BLANK_PROMPT, ...(draft.data as Partial<PromptData>) };
  const setD = (p: Partial<PromptData>) => setDraft((x) => ({ ...x, data: { ...d, ...p } }));
  const { save, saving } = useSaver(a, onClose);
  const mediaOk = !d.mediaUrl || /^https:\/\//i.test(d.mediaUrl);
  return (
    <Modal title={base && isUserItem(base) ? `Edit ${base.title}` : 'Create prompt'} onClose={onClose} wide>
      <div className="st-editor">
        <div className="st-editor-form">
          <MetaFields item={draft} set={(x) => setDraft((y) => ({ ...y, ...x }))} collections={a.store.data?.user.collections ?? []} />
          <div className="st-form-grid">
            <Field label="Category">
              <input value={d.category} onChange={(e) => setD({ category: e.target.value })} maxLength={40} />
            </Field>
            <Field label="Built-in demo">
              <select value={d.demo} onChange={(e) => setD({ demo: e.target.value as PromptDemoKind })}>
                {DEMO_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Preview media URL (optional)" hint="https only — an image or video you own or may use">
              <input type="url" value={d.mediaUrl ?? ''} onChange={(e) => setD({ mediaUrl: e.target.value || undefined })} placeholder="https://" aria-invalid={!mediaOk} />
            </Field>
            <Field label="Media type">
              <select value={d.mediaType ?? 'image'} onChange={(e) => setD({ mediaType: e.target.value as 'image' | 'video' })}>
                <option value="image">Image / GIF</option>
                <option value="video">Video (mp4/webm)</option>
              </select>
            </Field>
            <Field label="Best for">
              <input value={d.bestFor ?? ''} onChange={(e) => setD({ bestFor: e.target.value })} maxLength={160} />
            </Field>
            <Field label="Easing / duration">
              <input
                value={d.motion ? `${d.motion.easing} · ${d.motion.duration}` : ''}
                onChange={(e) => {
                  const [easing = '', duration = ''] = e.target.value.split('·').map((s) => s.trim());
                  setD({ motion: { easing, duration } });
                }}
                placeholder="cubic-bezier(.22,1,.36,1) · 600ms"
              />
            </Field>
          </div>
          <div className="st-form-grid one">
            <Field label="Prompt">
              <textarea rows={10} value={d.prompt} onChange={(e) => setD({ prompt: e.target.value })} />
            </Field>
          </div>
        </div>
        <div className="st-editor-preview">
          <div className="st-prompt-stage">
            <PromptDemo kind={d.demo} mediaUrl={mediaOk ? d.mediaUrl : undefined} mediaType={d.mediaType} title={draft.title || 'Prompt'} />
          </div>
          {!mediaOk && <small className="st-error">Media URL must start with https://</small>}
        </div>
      </div>
      <EditorActions onCancel={onClose} onSave={() => (mediaOk ? save(draft) : a.onToast('Media URL must use https'))} saving={saving} />
    </Modal>
  );
};

export const PromptLibrary: React.FC<{ a: StoreActions; legacy?: React.ReactNode }> = ({ a, legacy }) => {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [sort, setSort] = useState<'featured' | 'rating' | 'new'>('featured');
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<CatalogItem | null | undefined>(undefined);
  const allPrompts = a.store.byType('prompt');
  const prompts = allPrompts.filter(hasVisual);
  const refs = allPrompts.filter((i) => !hasVisual(i) && matches(i, q));
  const cats = useMemo(() => Array.from(new Set(prompts.map((p) => (p.data as unknown as PromptData).category).filter(Boolean))), [prompts]);
  const list = prompts
    .filter((i) => matches(i, q))
    .filter((i) => cat === 'all' || (cat === 'mine' ? isUserItem(i) : (i.data as unknown as PromptData).category === cat))
    .sort((x, y) => {
      if (sort === 'rating') return (a.store.ratings[y.id] ?? 0) - (a.store.ratings[x.id] ?? 0);
      if (sort === 'new') return y.updatedAt.localeCompare(x.updatedAt);
      return 0;
    });
  const open = prompts.find((p) => p.id === openId) ?? null;
  const od = open ? (open.data as unknown as PromptData) : null;
  return (
    <section className="st-section">
      <SectionHead title="Motion prompt library" sub="Structured prompts (goal, layout, motion, timing and accessibility), each paired with a live preview. Attach your own image or video demo to any prompt you create.">
        <button type="button" className="st-btn primary" onClick={() => setEditing(null)}>
          <Plus size={13} /> New prompt
        </button>
      </SectionHead>
      <FilterBar
        query={q}
        setQuery={setQ}
        placeholder="Search prompts"
        value={cat}
        onChange={setCat}
        options={[{ id: 'all', label: 'All' }, ...cats.map((c) => ({ id: c, label: c })), { id: 'mine', label: 'Mine' }]}
      />
      <div className="st-sortbar">
        <span>Sort</span>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort prompts">
          <option value="featured">Featured</option>
          <option value="rating">My rating</option>
          <option value="new">Recently updated</option>
        </select>
      </div>
      <div className="st-grid">
        {list.map((item) => {
          const d = item.data as unknown as PromptData;
          return (
            <article key={item.id} className="st-card st-prompt-card">
              <button type="button" className="st-prompt-stage" onClick={() => setOpenId(item.id)} aria-label={`Open ${item.title}`}>
                <PromptDemo kind={d.demo} mediaUrl={d.mediaUrl} mediaType={d.mediaType} title={item.title} />
              </button>
              <div className="st-card-body">
                <div className="st-card-title">
                  <h3>{item.title}</h3>
                  <span className="st-chip">{d.category}</span>
                  <OriginChip item={item} />
                </div>
                {d.bestFor && <p className="st-desc">{d.bestFor}</p>}
                <div className="st-actions">
                  <button type="button" className="st-btn sm" onClick={() => copyText(d.prompt, a.onToast, 'Copied prompt')}>
                    <Copy size={12} /> Copy
                  </button>
                  <button type="button" className="st-btn sm" onClick={() => setOpenId(item.id)}>
                    <Eye size={12} /> Details
                  </button>
                </div>
                <ItemFooter item={item} a={a} onEdit={() => setEditing(item)} />
              </div>
            </article>
          );
        })}
      </div>
      {list.length === 0 && <div className="st-empty">No prompts match.</div>}
      <ResourceStrip items={refs} a={a} title="Prompt collections" />
      {legacy}
      {open && od && (
        <Modal title={open.title} onClose={() => setOpenId(null)} wide>
          <div className="st-editor">
            <div className="st-editor-preview">
              <div className="st-prompt-stage big">
                <PromptDemo kind={od.demo} mediaUrl={od.mediaUrl} mediaType={od.mediaType} title={open.title} />
              </div>
              <dl className="st-meta">
                {od.bestFor && (
                  <>
                    <dt>Best for</dt>
                    <dd>{od.bestFor}</dd>
                  </>
                )}
                {od.motion && (
                  <>
                    <dt>Motion</dt>
                    <dd>
                      <code>{od.motion.easing}</code> · {od.motion.duration}
                    </dd>
                  </>
                )}
                {od.agents && (
                  <>
                    <dt>Works with</dt>
                    <dd>{od.agents.join(', ')}</dd>
                  </>
                )}
                <dt>Tags</dt>
                <dd>{open.tags.join(', ') || '—'}</dd>
              </dl>
              <RatingStars value={a.store.ratings[open.id]} onRate={(n) => a.store.rate(open.id, n)} size={16} />
            </div>
            <div className="st-editor-form">
              <pre className="st-prompt-text">{od.prompt}</pre>
              <div className="st-actions">
                <button type="button" className="st-btn" onClick={() => copyText(od.prompt, a.onToast, 'Copied prompt')}>
                  <Copy size={13} /> Copy
                </button>
                {a.onRunPrompt && (
                  <button type="button" className="st-btn" onClick={() => a.onRunPrompt?.(od.prompt, open.title)}>
                    Run in AI Studio
                  </button>
                )}
                <button type="button" className="st-btn primary" onClick={() => a.onSendToAgent(open.title, od.prompt)}>
                  <Send size={13} /> Send to agent
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}
      {editing !== undefined && <PromptEditor a={a} base={editing} onClose={() => setEditing(undefined)} />}
    </section>
  );
};

/* ------------------------------------------------------------------ */
/* AI skills — renewable via GitHub sync                                 */
/* ------------------------------------------------------------------ */
export const AiSkillsView: React.FC<{ a: StoreActions; legacy?: React.ReactNode }> = ({ a, legacy }) => {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'rating' | 'stars' | 'name' | 'new'>('rating');
  const [busy, setBusy] = useState<string | null>(null);
  const [repo, setRepo] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const sources = a.store.data?.user.sources ?? [];
  const skillSources = sources.filter((s) => s.kind === 'skills-repo' || s.importAs === 'skill');
  const builtinSources = a.store.byType('skill').filter((i) => (i.data as { syncable?: boolean }).syncable);
  const skills = a.store
    .byType('skill')
    .filter((i) => !(i.data as { syncable?: boolean }).syncable)
    .filter((i) => matches(i, q))
    .sort((x, y) => {
      if (sort === 'rating') return (a.store.ratings[y.id] ?? 0) - (a.store.ratings[x.id] ?? 0) || x.title.localeCompare(y.title);
      if (sort === 'stars') return (Number((y.data as { stars?: number }).stars) || 0) - (Number((x.data as { stars?: number }).stars) || 0);
      if (sort === 'new') return y.updatedAt.localeCompare(x.updatedAt);
      return x.title.localeCompare(y.title);
    });

  const sourceFor = (url: string) => sources.find((s) => s.url.toLowerCase().replace(/\/$/, '') === url.toLowerCase().replace(/\/$/, ''));
  const syncRepo = async (url: string) => {
    setBusy(url);
    const existing = sourceFor(url);
    await a.store.run(existing ? storeApi.syncSource(existing.id) : storeApi.addSource(url, 'skill'), existing ? 'Synced' : 'Imported skills');
    setBusy(null);
  };
  const refreshAll = async () => {
    setBusy('all');
    for (const s of skillSources) await a.store.run(storeApi.syncSource(s.id));
    setBusy(null);
    a.onToast(`Refreshed ${skillSources.length} source${skillSources.length === 1 ? '' : 's'}`);
  };
  const open = skills.find((s) => s.id === openId);
  return (
    <section className="st-section">
      <SectionHead
        title="AI skills"
        sub="Agent skills synced from GitHub (SKILL.md repos). Sources stay current with one click; stars and licenses come from GitHub, ratings are yours."
      >
        <button type="button" className="st-btn" disabled={busy !== null || skillSources.length === 0} onClick={refreshAll}>
          <RefreshCw size={13} className={busy === 'all' ? 'st-spin' : ''} /> Refresh all
        </button>
      </SectionHead>
      <div className="st-source-row">
        {builtinSources.map((s) => {
          const url = String((s.data as { repoUrl?: string }).repoUrl ?? s.url);
          const linked = sourceFor(url);
          return (
            <div key={s.id} className="st-source">
              <GithubIcon size={16} />
              <div>
                <b>{s.title}</b>
                <small>
                  {s.attribution} {s.license ? `· ${s.license}` : ''} {linked?.lastSyncedAt ? `· synced ${new Date(linked.lastSyncedAt).toLocaleDateString()}` : ''}
                </small>
              </div>
              <button type="button" className="st-btn sm" disabled={busy !== null} onClick={() => syncRepo(url)}>
                <RefreshCw size={12} className={busy === url ? 'st-spin' : ''} /> {linked ? 'Sync' : 'Import'}
              </button>
            </div>
          );
        })}
        {skillSources
          .filter((s) => !builtinSources.some((b) => String((b.data as { repoUrl?: string }).repoUrl).toLowerCase() === s.url.toLowerCase()))
          .map((s) => (
            <div key={s.id} className="st-source">
              <GithubIcon size={16} />
              <div>
                <b>
                  {s.owner}/{s.repo}
                </b>
                <small>
                  {s.itemCount} skills · {s.license ?? 'no license'} · ★{s.stars.toLocaleString()}
                  {s.status === 'error' ? ` · ${s.error}` : ''}
                </small>
              </div>
              <button type="button" className="st-btn sm" disabled={busy !== null} onClick={() => syncRepo(s.url)}>
                <RefreshCw size={12} className={busy === s.url ? 'st-spin' : ''} /> Sync
              </button>
            </div>
          ))}
        <form
          className="st-source add"
          onSubmit={(e) => {
            e.preventDefault();
            if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+/i.test(repo.trim())) {
              a.onToast('Enter a github.com repository URL');
              return;
            }
            syncRepo(repo.trim()).then(() => setRepo(''));
          }}
        >
          <Plus size={16} />
          <input value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="https://github.com/owner/skills-repo" aria-label="Skills repository URL" />
          <button type="submit" className="st-btn sm primary" disabled={busy !== null}>
            Add
          </button>
        </form>
      </div>
      {!a.store.data?.githubTokenConfigured && (
        <p className="st-note">GitHub allows 60 unauthenticated requests an hour. Add an optional GitHub token in AI Studio → Settings → API keys for larger syncs.</p>
      )}
      <FilterBar query={q} setQuery={setQ} placeholder="Search skills" />
      <div className="st-sortbar">
        <span>Sort</span>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort skills">
          <option value="rating">My rating</option>
          <option value="stars">GitHub stars</option>
          <option value="name">Name</option>
          <option value="new">Recently synced</option>
        </select>
      </div>
      {skills.length === 0 ? (
        <div className="st-empty">No synced skills yet. Import a source above to pull its SKILL.md files.</div>
      ) : (
        <div className="st-grid">
          {skills.map((item) => {
            const d = item.data as { installHint?: string; stars?: number; author?: string; playbook?: string };
            return (
              <article key={item.id} className="st-card">
                <div className="st-card-body">
                  <div className="st-card-title">
                    <h3>{item.title}</h3>
                    {d.stars ? <span className="st-chip">★{d.stars.toLocaleString()}</span> : null}
                  </div>
                  {item.summary && <p className="st-desc clamp">{item.summary}</p>}
                  <License item={item} />
                  <div className="st-actions">
                    <button type="button" className="st-btn sm" onClick={() => setOpenId(item.id)}>
                      <Eye size={12} /> Playbook
                    </button>
                    <button
                      type="button"
                      className="st-btn sm"
                      onClick={() => a.onSendToAgent(`Skill: ${item.title}`, `${d.installHint ?? ''}\n\nSource: ${item.url ?? ''} (${item.license ?? 'check license'})\n\n${d.playbook ?? item.summary ?? ''}`)}
                    >
                      <Send size={12} /> Send to agent
                    </button>
                  </div>
                  <ItemFooter item={item} a={a} />
                </div>
              </article>
            );
          })}
        </div>
      )}
      {open && (
        <Modal title={open.title} onClose={() => setOpenId(null)} wide>
          <License item={open} />
          <p className="st-note">{(open.data as { installHint?: string }).installHint}</p>
          <pre className="st-prompt-text">{(open.data as { playbook?: string }).playbook || open.summary}</pre>
          <div className="st-modal-foot">
            {open.url && (
              <a className="st-btn" href={open.url} target="_blank" rel="noreferrer noopener">
                <ExternalLink size={13} /> View on GitHub
              </a>
            )}
          </div>
        </Modal>
      )}
      {legacy}
    </section>
  );
};

/* ------------------------------------------------------------------ */
/* Library: sources, my items, collections, import/export                */
/* ------------------------------------------------------------------ */
const GenericEditor: React.FC<{ a: StoreActions; base: CatalogItem | null; onClose: () => void }> = ({ a, base, onClose }) => {
  const [draft, setDraft] = useState<Partial<CatalogItem>>(() => (base ? { ...base } : { type: 'link', title: '', tags: [], data: {} }));
  const [dataText, setDataText] = useState(() => JSON.stringify(base?.data ?? {}, null, 2));
  const { save, saving } = useSaver(a, onClose);
  return (
    <Modal title={base ? `Edit ${base.title}` : 'Add item'} onClose={onClose}>
      <MetaFields item={draft} set={(x) => setDraft((y) => ({ ...y, ...x }))} collections={a.store.data?.user.collections ?? []} />
      <div className="st-form-grid">
        <Field label="Type">
          <select value={draft.type} onChange={(e) => setDraft((d) => ({ ...d, type: e.target.value as CatalogItemType }))}>
            {CATALOG_ITEM_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
        <Field label="URL">
          <input type="url" value={draft.url ?? ''} onChange={(e) => setDraft((d) => ({ ...d, url: e.target.value || undefined }))} placeholder="https://" />
        </Field>
        <Field label="License">
          <input value={draft.license ?? ''} onChange={(e) => setDraft((d) => ({ ...d, license: e.target.value || null }))} placeholder="MIT, Apache-2.0…" />
        </Field>
        <Field label="Attribution">
          <input value={draft.attribution ?? ''} onChange={(e) => setDraft((d) => ({ ...d, attribution: e.target.value || undefined }))} />
        </Field>
      </div>
      <div className="st-form-grid one">
        <Field label="Data (JSON)" hint="Type-specific fields, e.g. promptSpec for specs or prompt for prompts">
          <textarea rows={6} value={dataText} onChange={(e) => setDataText(e.target.value)} spellCheck={false} />
        </Field>
      </div>
      <EditorActions
        onCancel={onClose}
        saving={saving}
        onSave={() => {
          try {
            const data = JSON.parse(dataText || '{}');
            save({ ...draft, data });
          } catch {
            a.onToast('Data must be valid JSON');
          }
        }}
      />
    </Modal>
  );
};

export const LibraryView: React.FC<{ a: StoreActions }> = ({ a }) => {
  const [url, setUrl] = useState('');
  const [importAs, setImportAs] = useState<CatalogItemType>('link');
  const [busy, setBusy] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [col, setCol] = useState('all');
  const [newCol, setNewCol] = useState('');
  const [editing, setEditing] = useState<CatalogItem | null | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);
  const user = a.store.data?.user;
  const verified = a.store.data?.verified;
  const items = (user?.items ?? []).filter((i) => matches(i, q)).filter((i) => col === 'all' || (col === 'none' ? !i.collection : i.collection === col));

  const addSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+/i.test(url.trim())) {
      a.onToast('Only github.com repository URLs can be imported');
      return;
    }
    setBusy('add');
    const r = await a.store.run(storeApi.addSource(url.trim(), importAs), 'Source imported');
    setBusy(null);
    if (r) setUrl('');
  };
  const exportAll = async () => {
    try {
      const res = await fetch('/api/store/export');
      const blob = new Blob([await res.text()], { type: 'application/json' });
      const href = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = href;
      link.download = `vibestudio-library-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(href);
    } catch {
      a.onToast('Export failed');
    }
  };
  const importFile = async (f: File) => {
    try {
      const bundle = JSON.parse(await f.text());
      const r = await a.store.run(storeApi.importBundle(bundle));
      if (r) a.onToast(`Imported ${(r as { added: number }).added} items`);
    } catch {
      a.onToast('That file is not a VibeStudio library export');
    }
  };

  return (
    <section className="st-section">
      <SectionHead title="My library" sub="Everything you created or imported lives on this computer (~/.vibestudio/store). Add GitHub repos or awesome-lists as sources, organize items into collections, and share them as export files.">
        <button type="button" className="st-btn" onClick={exportAll}>
          <Download size={13} /> Export
        </button>
        <button type="button" className="st-btn" onClick={() => fileRef.current?.click()}>
          <Upload size={13} /> Import
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importFile(f);
            e.target.value = '';
          }}
        />
        <button type="button" className="st-btn primary" onClick={() => setEditing(null)}>
          <Plus size={13} /> Add item
        </button>
      </SectionHead>

      <div className="st-panel">
        <h3>Sources</h3>
        <form className="st-add-source" onSubmit={addSource}>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://github.com/owner/awesome-something" aria-label="GitHub repository URL" />
          <select value={importAs} onChange={(e) => setImportAs(e.target.value as CatalogItemType)} aria-label="Import entries as">
            {CATALOG_ITEM_TYPES.map((t) => (
              <option key={t} value={t}>
                as {t}
              </option>
            ))}
          </select>
          <button type="submit" className="st-btn primary" disabled={busy !== null}>
            <GithubIcon size={13} /> {busy === 'add' ? 'Importing…' : 'Add source'}
          </button>
        </form>
        <p className="st-note">Skills repos (SKILL.md) are detected automatically. Awesome-lists become one item per link, grouped by section. Each item keeps the repo's license and a link back.</p>
        {(user?.sources ?? []).length === 0 ? (
          <div className="st-empty small">No sources yet.</div>
        ) : (
          <div className="st-table">
            {user!.sources.map((s) => (
              <div key={s.id} className="st-tr">
                <span className="st-td-main">
                  <a href={s.url} target="_blank" rel="noreferrer noopener">
                    {s.owner}/{s.repo}
                  </a>
                  <small>
                    {s.kind} · {s.itemCount} items · {s.license ?? 'no license — reference only'} · ★{s.stars.toLocaleString()}
                    {s.lastSyncedAt ? ` · synced ${new Date(s.lastSyncedAt).toLocaleString()}` : ''}
                  </small>
                  {s.status === 'error' && <small className="st-error">{s.error}</small>}
                </span>
                <span className="st-td-actions">
                  <button
                    type="button"
                    className="st-icon-btn"
                    aria-label={`Sync ${s.repo}`}
                    disabled={busy !== null}
                    onClick={async () => {
                      setBusy(s.id);
                      await a.store.run(storeApi.syncSource(s.id), 'Synced');
                      setBusy(null);
                    }}
                  >
                    <RefreshCw size={13} className={busy === s.id ? 'st-spin' : ''} />
                  </button>
                  <button
                    type="button"
                    className="st-icon-btn danger"
                    aria-label={`Remove ${s.repo}`}
                    onClick={() => {
                      if (!window.confirm(`Remove source ${s.owner}/${s.repo}?`)) return;
                      const keep = window.confirm('Keep the items it imported? (OK = keep, Cancel = remove them too)');
                      a.store.run(storeApi.removeSource(s.id, keep), 'Source removed');
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="st-panel">
        <h3>Collections</h3>
        <div className="st-chips-row">
          {(user?.collections ?? []).map((c) => (
            <span key={c} className="st-chip lg">
              {c}
              <button
                type="button"
                aria-label={`Delete collection ${c}`}
                onClick={() => a.store.run(storeApi.setCollections((user?.collections ?? []).filter((x) => x !== c)))}
              >
                <X size={11} />
              </button>
            </span>
          ))}
          <form
            className="st-inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              const name = newCol.trim();
              if (!name) return;
              a.store.run(storeApi.setCollections([...(user?.collections ?? []), name]), 'Collection added');
              setNewCol('');
            }}
          >
            <input value={newCol} onChange={(e) => setNewCol(e.target.value)} placeholder="New collection" aria-label="New collection name" maxLength={60} />
            <button type="submit" className="st-icon-btn" aria-label="Add collection">
              <FolderPlus size={13} />
            </button>
          </form>
        </div>
      </div>

      <FilterBar
        query={q}
        setQuery={setQ}
        placeholder="Search my items"
        value={col}
        onChange={setCol}
        options={[{ id: 'all', label: `All (${user?.items.length ?? 0})` }, ...(user?.collections ?? []).map((c) => ({ id: c, label: c })), { id: 'none', label: 'Unsorted' }]}
      />
      {items.length === 0 ? (
        <div className="st-empty">Your library is empty. Create items in any store tab, add a source, or import a file.</div>
      ) : (
        <div className="st-table">
          {items.map((i) => (
            <div key={i.id} className="st-tr">
              <span className="st-chip">{i.type}</span>
              <span className="st-td-main">
                <b>{i.title}</b>
                <small>
                  {i.collection ? `${i.collection} · ` : ''}
                  {i.origin}
                  {i.license ? ` · ${i.license}` : ''}
                </small>
              </span>
              <select
                className="st-td-select"
                value={i.collection ?? ''}
                aria-label={`Collection for ${i.title}`}
                onChange={(e) => a.store.save({ ...i, collection: e.target.value || undefined }, 'Moved')}
              >
                <option value="">Unsorted</option>
                {(user?.collections ?? []).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <RatingStars value={a.store.ratings[i.id]} onRate={(n) => a.store.rate(i.id, n)} />
              <span className="st-td-actions">
                <button type="button" className="st-icon-btn" aria-label={`Edit ${i.title}`} onClick={() => setEditing(i)}>
                  <Pencil size={13} />
                </button>
                <button
                  type="button"
                  className="st-icon-btn danger"
                  aria-label={`Delete ${i.title}`}
                  onClick={() => window.confirm(`Delete “${i.title}”?`) && a.store.remove(i.id)}
                >
                  <Trash2 size={13} />
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      {verified && (
        <details className="st-panel">
          <summary>
            <h3>Verified open-source sources ({verified.repos.length})</h3>
          </summary>
          <p className="st-note">
            Checked {verified.verifiedAt} via {verified.method}. Licenses shown as reported by GitHub; respect each project's terms.
          </p>
          <div className="st-table">
            {verified.repos.map((r) => (
              <div key={r.repo} className="st-tr">
                <span className="st-td-main">
                  <a href={`https://github.com/${r.repo}`} target="_blank" rel="noreferrer noopener">
                    {r.repo}
                  </a>
                  <small>{r.description}</small>
                </span>
                <span className="st-chip">{r.license ?? 'none'}</span>
                <span className="st-num">★{r.stars.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </details>
      )}
      {editing !== undefined && <GenericEditor a={a} base={editing} onClose={() => setEditing(undefined)} />}
    </section>
  );
};

/* ------------------------------------------------------------------ */
/* Inspiration galleries (link-only references)                         */
/* ------------------------------------------------------------------ */
export const InspirationList: React.FC<{ a: StoreActions }> = ({ a }) => {
  const list = a.store.all.filter((i) => i.type === 'link' && i.tags.includes('inspiration'));
  if (!list.length) return null;
  return (
    <section className="st-inspo" aria-labelledby="st-inspo-title">
      <div>
        <h2 id="st-inspo-title">Where to look for ideas</h2>
        <p className="st-note">Galleries of real sites. Find a pattern you like, then copy the page above or build it from a blueprint. The designs belong to their owners.</p>
      </div>
      <ul>
        {list.map((item) => {
          const url = item.url ?? '';
          return (
            <li key={item.id}>
              <a href={url} target="_blank" rel="noreferrer">
                <b>{item.title}</b>
                <span className="st-inspo-host">{url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
              {item.summary && <p>{item.summary}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
