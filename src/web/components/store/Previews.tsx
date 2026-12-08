import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, Minus, Plus, Star } from 'lucide-react';
import type { BackgroundData, BrandStyleData, PromptDemoKind, SchemePalette } from '../../../shared/store-types';
import { backgroundCss, brandShadow, contrastRatio, readableOn } from '../../lib/store-api';

/* ------------------------------------------------------------------ */
/* Rating                                                               */
/* ------------------------------------------------------------------ */
export const RatingStars: React.FC<{ value?: number; onRate?: (n: number) => void; size?: number; label?: string }> = ({
  value = 0,
  onRate,
  size = 13,
  label = 'Your rating',
}) => {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="st-stars" role={onRate ? 'radiogroup' : undefined} aria-label={label} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role={onRate ? 'radio' : undefined}
          aria-checked={onRate ? value === n : undefined}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          disabled={!onRate}
          className={`st-star ${n <= shown ? 'on' : ''}`}
          onMouseEnter={() => onRate && setHover(n)}
          onClick={() => onRate?.(value === n ? 0 : n)}
        >
          <Star size={size} />
        </button>
      ))}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Brand preview — a tiny themed landing page                           */
/* ------------------------------------------------------------------ */
export const BrandPreview: React.FC<{ b: BrandStyleData; compact?: boolean }> = ({ b, compact }) => {
  const hard = b.shadow === 'hard';
  return (
    <div
      className={`st-brand-preview ${compact ? 'compact' : ''}`}
      style={{ background: b.canvas, color: b.text, fontFamily: b.fontSans, borderColor: b.border }}
    >
      <div className="st-bp-nav" style={{ borderColor: b.border }}>
        <span style={{ fontFamily: b.fontDisplay, fontWeight: 700 }}>Brand</span>
        <span className="st-bp-links" style={{ color: b.muted }}>
          Product · Pricing
        </span>
      </div>
      <div className="st-bp-hero">
        <div className="st-bp-title" style={{ fontFamily: b.fontDisplay }}>
          Make it yours
        </div>
        {!compact && (
          <div className="st-bp-sub" style={{ color: b.muted }}>
            A preview of type, color, radius and depth.
          </div>
        )}
        <div className="st-bp-ctas">
          <span
            className="st-bp-btn"
            style={{
              background: b.primary,
              color: readableOn(b.primary),
              borderRadius: b.radius,
              border: hard ? `2px solid ${b.text}` : 'none',
              boxShadow: hard ? `3px 3px 0 ${b.text}` : 'none',
            }}
          >
            Get started
          </span>
          <span className="st-bp-btn ghost" style={{ color: b.text, borderRadius: b.radius, borderColor: b.border }}>
            Learn more
          </span>
        </div>
      </div>
      <div className="st-bp-cards">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="st-bp-card"
            style={{
              background: b.surface,
              borderColor: hard ? b.text : b.border,
              borderRadius: Math.round(b.radius * 1.3),
              boxShadow: hard ? `3px 3px 0 ${b.text}` : brandShadow(b.shadow),
            }}
          >
            <span className="st-bp-dot" style={{ background: i === 1 ? b.accent : b.primary }} />
            <span className="st-bp-line" style={{ background: b.text, opacity: 0.8 }} />
            <span className="st-bp-line short" style={{ background: b.muted, opacity: 0.6 }} />
          </div>
        ))}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Scheme swatch strip + rich preview page                              */
/* ------------------------------------------------------------------ */
export const SchemeStrip: React.FC<{ p: SchemePalette }> = ({ p }) => (
  <div className="st-scheme-strip" aria-hidden="true">
    {[p.bg, p.surface, p.border, p.muted, p.text, p.primary, p.accent].map((c, i) => (
      <span key={i} style={{ background: c }} />
    ))}
  </div>
);

const ContrastBadge: React.FC<{ fg: string; bg: string; label: string }> = ({ fg, bg, label }) => {
  const r = contrastRatio(fg, bg);
  const grade = r === null ? '—' : r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'AA Large' : 'Fail';
  return (
    <div className={`st-contrast ${grade === 'Fail' ? 'fail' : ''}`}>
      <span className="st-contrast-sample" style={{ background: bg, color: fg }}>
        Aa
      </span>
      <span>
        <b>{label}</b>
        <small>
          {r ?? '—'}:1 · {grade}
        </small>
      </span>
    </div>
  );
};

export const SchemePreviewPage: React.FC<{ p: SchemePalette; name: string }> = ({ p, name }) => (
  <div className="st-scheme-page" style={{ background: p.bg, color: p.text, borderColor: p.border }}>
    <div className="st-sp-nav" style={{ borderColor: p.border }}>
      <b>{name}</b>
      <span style={{ color: p.muted }}>Docs · Pricing · Blog</span>
      <span className="st-sp-btn" style={{ background: p.primary, color: readableOn(p.primary) }}>
        Sign up
      </span>
    </div>
    <div className="st-sp-hero">
      <h3>Ship a calmer product</h3>
      <p style={{ color: p.muted }}>Every token in this scheme, applied to real interface parts.</p>
      <div className="st-sp-row">
        <span className="st-sp-btn" style={{ background: p.primary, color: readableOn(p.primary) }}>
          Primary
        </span>
        <span className="st-sp-btn" style={{ background: p.accent, color: readableOn(p.accent) }}>
          Accent
        </span>
        <span className="st-sp-btn outline" style={{ borderColor: p.border, color: p.text }}>
          Outline
        </span>
      </div>
    </div>
    <div className="st-sp-grid">
      <div className="st-sp-card" style={{ background: p.surface, borderColor: p.border }}>
        <small style={{ color: p.muted }}>Revenue</small>
        <b className="st-num">$48,210</b>
        <div className="st-sp-bars">
          {[40, 65, 52, 80, 70, 92].map((h, i) => (
            <span key={i} style={{ height: `${h}%`, background: i === 5 ? p.primary : p.border }} />
          ))}
        </div>
      </div>
      <div className="st-sp-card" style={{ background: p.surface, borderColor: p.border }}>
        <small style={{ color: p.muted }}>Newsletter</small>
        <span className="st-sp-input" style={{ borderColor: p.border, color: p.muted, background: p.bg }}>
          you@company.com
        </span>
        <span className="st-sp-alert" style={{ borderColor: p.accent, color: p.text }}>
          <span style={{ background: p.accent }} /> Subscribed — check your inbox.
        </span>
      </div>
      <div className="st-sp-card" style={{ background: p.surface, borderColor: p.border }}>
        <small style={{ color: p.muted }}>Team</small>
        {['Ada', 'Lin', 'Sam'].map((n, i) => (
          <div key={n} className="st-sp-list" style={{ borderColor: p.border }}>
            <span className="st-sp-avatar" style={{ background: i === 0 ? p.primary : i === 1 ? p.accent : p.muted }} />
            {n}
            <span style={{ color: p.muted, marginLeft: 'auto' }}>{['Owner', 'Editor', 'Viewer'][i]}</span>
          </div>
        ))}
      </div>
    </div>
    <div className="st-contrast-row">
      <ContrastBadge fg={p.text} bg={p.bg} label="Text / background" />
      <ContrastBadge fg={p.muted} bg={p.bg} label="Muted / background" />
      <ContrastBadge fg={p.text} bg={p.surface} label="Text / surface" />
      <ContrastBadge fg={readableOn(p.primary)} bg={p.primary} label="Button label" />
    </div>
  </div>
);

export const BackgroundSwatch: React.FC<{ b: BackgroundData; label?: string; tall?: boolean }> = ({ b, label, tall }) => (
  <div className={`st-bg-swatch ${tall ? 'tall' : ''}`}>
    <div className="st-bg-fill" style={styleFromCss(backgroundCss(b))} />
    {label && <span className={`st-bg-label ${b.dark ? 'dark' : ''}`}>{label}</span>}
  </div>
);

/** Turns "background: …; background-size: …;" into a React style object. */
export function styleFromCss(css: string): React.CSSProperties {
  const out: Record<string, string> = {};
  // split on ; that are not inside parentheses or quotes
  let depth = 0;
  let quote = '';
  let cur = '';
  const parts: string[] = [];
  for (const ch of css) {
    if (quote) {
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (ch === ';' && depth === 0 && !quote) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  for (const part of parts) {
    const i = part.indexOf(':');
    if (i < 0) continue;
    const key = part.slice(0, i).trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    out[key] = part.slice(i + 1).trim();
  }
  return out as React.CSSProperties;
}

/* ------------------------------------------------------------------ */
/* Live demos for specs (CRM, blueprints, interactive components)       */
/* ------------------------------------------------------------------ */
const STAGES = ['Lead', 'Qualified', 'Proposal', 'Won'] as const;

const PipelineDemo: React.FC = () => {
  const [deals, setDeals] = useState([
    { id: 1, name: 'Acme', value: 12, stage: 0 },
    { id: 2, name: 'Globex', value: 30, stage: 1 },
    { id: 3, name: 'Initech', value: 8, stage: 1 },
    { id: 4, name: 'Umbrella', value: 45, stage: 2 },
    { id: 5, name: 'Hooli', value: 22, stage: 3 },
  ]);
  return (
    <div className="dm-pipeline">
      {STAGES.map((s, si) => {
        const list = deals.filter((d) => d.stage === si);
        return (
          <div key={s} className="dm-col">
            <div className="dm-col-head">
              {s} <span className="st-num">${list.reduce((a, d) => a + d.value, 0)}k</span>
            </div>
            {list.map((d) => (
              <button
                key={d.id}
                type="button"
                className="dm-deal"
                title={si < 3 ? `Advance to ${STAGES[si + 1]}` : 'Won'}
                onClick={() => setDeals((all) => all.map((x) => (x.id === d.id ? { ...x, stage: (x.stage + 1) % 4 } : x)))}
              >
                <b>{d.name}</b>
                <span className="st-num">${d.value}k</span>
              </button>
            ))}
          </div>
        );
      })}
    </div>
  );
};

const ContactsDemo: React.FC = () => {
  const [sortKey, setSortKey] = useState<'name' | 'stage'>('name');
  const rows = [
    { name: 'Ada Park', company: 'Acme', stage: 'Qualified' },
    { name: 'Ben Ito', company: 'Globex', stage: 'Lead' },
    { name: 'Cara Diaz', company: 'Initech', stage: 'Won' },
  ].sort((a, b) => a[sortKey].localeCompare(b[sortKey]));
  return (
    <div className="dm-table" role="table">
      <div className="dm-tr head" role="row">
        <button type="button" onClick={() => setSortKey('name')} className={sortKey === 'name' ? 'on' : ''}>
          Name ↕
        </button>
        <span>Company</span>
        <button type="button" onClick={() => setSortKey('stage')} className={sortKey === 'stage' ? 'on' : ''}>
          Stage ↕
        </button>
      </div>
      {rows.map((r) => (
        <div key={r.name} className="dm-tr" role="row">
          <span className="dm-person">
            <i />
            {r.name}
          </span>
          <span>{r.company}</span>
          <span className={`dm-badge s-${r.stage.toLowerCase()}`}>{r.stage}</span>
        </div>
      ))}
    </div>
  );
};

const Kpi: React.FC<{ label: string; value: string; delta: string; up?: boolean }> = ({ label, value, delta, up = true }) => (
  <div className="dm-kpi">
    <small>{label}</small>
    <b className="st-num">{value}</b>
    <span className={up ? 'up' : 'down'}>
      {up ? '▲' : '▼'} {delta}
    </span>
    <svg viewBox="0 0 60 18" aria-hidden="true">
      <polyline fill="none" stroke="currentColor" strokeWidth="1.5" points={up ? '0,14 12,11 24,12 36,7 48,8 60,3' : '0,4 12,6 24,5 36,10 48,9 60,14'} />
    </svg>
  </div>
);

const StageStepper: React.FC = () => {
  const [stage, setStage] = useState(1);
  return (
    <div className="dm-stepper">
      <div className="dm-stepper-track">
        <span style={{ transform: `scaleX(${stage / 3})` }} />
      </div>
      <div className="dm-stepper-steps">
        {STAGES.map((s, i) => (
          <button key={s} type="button" className={i <= stage ? 'on' : ''} onClick={() => setStage(i)}>
            {s}
          </button>
        ))}
      </div>
    </div>
  );
};

const Accordion: React.FC<{ items: string[] }> = ({ items }) => {
  const [open, setOpen] = useState(0);
  return (
    <div className="dm-acc">
      {items.map((q, i) => (
        <div key={q} className={`dm-acc-item ${open === i ? 'open' : ''}`}>
          <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
            {q} <ChevronDown size={13} />
          </button>
          <div className="dm-acc-panel">
            <div>Short, clear answer that expands smoothly with a grid-row transition.</div>
          </div>
        </div>
      ))}
    </div>
  );
};

const Segmented: React.FC = () => {
  const opts = ['Day', 'Week', 'Month'];
  const [i, setI] = useState(1);
  return (
    <div className="dm-seg" role="tablist" style={{ ['--i' as string]: i } as React.CSSProperties}>
      <span className="dm-seg-pill" aria-hidden="true" />
      {opts.map((o, idx) => (
        <button key={o} role="tab" aria-selected={i === idx} type="button" onClick={() => setI(idx)}>
          {o}
        </button>
      ))}
    </div>
  );
};

const Switch: React.FC = () => {
  const [on, setOn] = useState(true);
  return (
    <button type="button" role="switch" aria-checked={on} className={`dm-switch ${on ? 'on' : ''}`} onClick={() => setOn(!on)}>
      <span />
    </button>
  );
};

const Magnetic: React.FC = () => {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      type="button"
      className="dm-magnetic"
      onPointerMove={(e) => {
        const el = ref.current;
        if (!el || e.pointerType !== 'mouse') return;
        const r = el.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width - 0.5) * 16;
        const y = ((e.clientY - r.top) / r.height - 0.5) * 16;
        el.style.transform = `translate(${x}px, ${y}px)`;
      }}
      onPointerLeave={() => {
        if (ref.current) ref.current.style.transform = '';
      }}
    >
      Hover me
    </button>
  );
};

const Tilt: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      className="dm-tilt"
      onPointerMove={(e) => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--rx', `${(0.5 - py) * 14}deg`);
        el.style.setProperty('--ry', `${(px - 0.5) * 14}deg`);
        el.style.setProperty('--mx', `${px * 100}%`);
        el.style.setProperty('--my', `${py * 100}%`);
      }}
      onPointerLeave={() => {
        ref.current?.style.setProperty('--rx', '0deg');
        ref.current?.style.setProperty('--ry', '0deg');
      }}
    >
      <b>Tilt card</b>
      <small>Move your pointer</small>
    </div>
  );
};

const CopyMorph: React.FC = () => {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => setDone(false), 1600);
    return () => window.clearTimeout(t);
  }, [done]);
  return (
    <button type="button" className={`dm-copy ${done ? 'done' : ''}`} onClick={() => setDone(true)} aria-live="polite">
      <span className="a">
        <Copy size={14} />
      </span>
      <span className="b">
        <Check size={14} />
      </span>
      {done ? 'Copied' : 'Copy'}
    </button>
  );
};

const UnderlineTabs: React.FC = () => {
  const tabs = ['Overview', 'Activity', 'Settings'];
  const [i, setI] = useState(0);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const [box, setBox] = useState({ x: 0, w: 0 });
  useEffect(() => {
    const el = refs.current[i];
    if (el) setBox({ x: el.offsetLeft, w: el.offsetWidth });
  }, [i]);
  return (
    <div className="dm-tabs" role="tablist">
      {tabs.map((t, idx) => (
        <button key={t} ref={(el) => {
            refs.current[idx] = el;
          }} type="button" role="tab" aria-selected={i === idx} onClick={() => setI(idx)}>
          {t}
        </button>
      ))}
      <span className="dm-tabs-line" style={{ transform: `translateX(${box.x}px) scaleX(${box.w})` }} />
    </div>
  );
};

const Stepper: React.FC = () => {
  const [n, setN] = useState(3);
  const [dir, setDir] = useState<'up' | 'down'>('up');
  return (
    <div className="dm-num">
      <button type="button" aria-label="Decrease" disabled={n <= 0} onClick={() => (setDir('down'), setN(n - 1))}>
        <Minus size={13} />
      </button>
      <span className="dm-num-win" aria-live="polite">
        <span key={n} className={`dm-num-val ${dir}`}>
          {n}
        </span>
      </span>
      <button type="button" aria-label="Increase" disabled={n >= 9} onClick={() => (setDir('up'), setN(n + 1))}>
        <Plus size={13} />
      </button>
    </div>
  );
};

const Pricing: React.FC = () => {
  const [yearly, setYearly] = useState(false);
  return (
    <div className="dm-pricing">
      <button type="button" className={`dm-switch small ${yearly ? 'on' : ''}`} role="switch" aria-checked={yearly} onClick={() => setYearly(!yearly)}>
        <span />
      </button>
      <small>{yearly ? 'Yearly · save 20%' : 'Monthly'}</small>
      <div className="dm-tiers">
        {[9, 29, 79].map((p, i) => (
          <div key={p} className={`dm-tier ${i === 1 ? 'hl' : ''}`}>
            <small>{['Starter', 'Pro', 'Team'][i]}</small>
            <b className="st-num" key={`${p}-${yearly}`}>
              ${yearly ? Math.round(p * 0.8) : p}
            </b>
          </div>
        ))}
      </div>
    </div>
  );
};

/** Navbar pattern demos (mega menu, full-screen overlay, announcement bar, sidebar). */
const NavDemo: React.FC<{ kind: string }> = ({ kind }) => {
  const [open, setOpen] = useState(kind === 'bp-nav-mega');
  return (
    <div className={`dm-nav ${kind}`} aria-hidden="true">
      {kind === 'bp-nav-announce' && <div className="dm-nav-bar">New: version 2 is out</div>}
      {kind === 'bp-nav-side' ? (
        <div className="dm-nav-side">
          <nav>
            {['Home', 'Projects', 'Reports', 'Settings'].map((l, i) => (
              <span key={l} className={i === 1 ? 'on' : ''}>
                {l}
              </span>
            ))}
          </nav>
          <Wire rows={['title', 'line', 'line']} />
        </div>
      ) : (
        <div className="dm-nav-row">
          <b>Acme</b>
          {kind !== 'bp-nav-overlay' && (
            <span className="dm-nav-links">
              <span onMouseEnter={() => setOpen(true)} className={open ? 'on' : ''}>
                Product
              </span>
              <span>Pricing</span>
              <span>Docs</span>
            </span>
          )}
          <button type="button" tabIndex={-1} className="dm-nav-btn" onClick={() => setOpen((o) => !o)}>
            {kind === 'bp-nav-overlay' ? (open ? 'Close' : 'Menu') : 'Sign in'}
          </button>
        </div>
      )}
      {open && kind === 'bp-nav-mega' && (
        <div className="dm-nav-mega">
          {['Analytics', 'Automation', 'Integrations', 'Security', 'API', 'Changelog'].map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
      )}
      {open && kind === 'bp-nav-overlay' && (
        <div className="dm-nav-overlay">
          {['Work', 'Studio', 'Journal', 'Contact'].map((l) => (
            <b key={l}>{l}</b>
          ))}
        </div>
      )}
    </div>
  );
};

const Wire: React.FC<{ rows: Array<'title' | 'line' | 'grid' | 'cards' | 'timeline' | 'logos' | 'stats' | 'cols'> }> = ({ rows }) => (
  <div className="dm-wire" aria-hidden="true">
    {rows.map((r, i) => {
      if (r === 'title') return <span key={i} className="w-title" />;
      if (r === 'line') return <span key={i} className="w-line" />;
      if (r === 'logos')
        return (
          <div key={i} className="w-marquee">
            <div>
              {Array.from({ length: 12 }).map((_, j) => (
                <span key={j} />
              ))}
            </div>
          </div>
        );
      if (r === 'stats')
        return (
          <div key={i} className="w-stats">
            {['12k', '98%', '4.9'].map((s) => (
              <b key={s} className="st-num">
                {s}
              </b>
            ))}
          </div>
        );
      if (r === 'timeline')
        return (
          <div key={i} className="w-timeline">
            {[0, 1, 2].map((j) => (
              <span key={j} />
            ))}
          </div>
        );
      const n = r === 'cards' ? 3 : r === 'cols' ? 4 : 6;
      return (
        <div key={i} className={`w-grid w-${r}`}>
          {Array.from({ length: n }).map((_, j) => (
            <span key={j} />
          ))}
        </div>
      );
    })}
  </div>
);

export const LiveDemo: React.FC<{ demo?: string }> = ({ demo }) => {
  switch (demo) {
    case 'crm-pipeline':
      return <PipelineDemo />;
    case 'crm-contacts':
      return <ContactsDemo />;
    case 'crm-dashboard':
      return (
        <div className="dm-kpis">
          <Kpi label="Pipeline" value="$1.2M" delta="12%" />
          <Kpi label="Win rate" value="31%" delta="3pt" />
          <Kpi label="Cycle" value="24d" delta="2d" up={false} />
        </div>
      );
    case 'crm-kpi':
      return (
        <div className="dm-kpis single">
          <Kpi label="Avg deal" value="$18.4k" delta="8%" />
        </div>
      );
    case 'crm-deal':
    case 'crm-stage':
      return <StageStepper />;
    case 'crm-deal-card':
      return (
        <div className="dm-dealcard">
          <div>
            <small>Globex</small>
            <b>Expansion · 40 seats</b>
          </div>
          <b className="st-num">$30,000</b>
          <div className="dm-dealcard-foot">
            <span className="dm-person">
              <i />
              Ada
            </span>
            <span className="dm-age">16d in stage</span>
          </div>
        </div>
      );
    case 'crm-avatars':
      return (
        <div className="dm-avatars">
          {['#7c6cff', '#22c55e', '#f59e0b', '#ef4444'].map((c) => (
            <i key={c} style={{ background: c }} />
          ))}
          <span>+3</span>
        </div>
      );
    case 'crm-activity':
    case 'crm-tasks':
      return (
        <div className="dm-feed">
          {['Call with Acme · 2m', 'Email opened · Globex', 'Stage → Proposal · Umbrella'].map((t, i) => (
            <div key={t} className="dm-feed-item" style={{ animationDelay: `${i * 90}ms` }}>
              <span className={`dm-feed-dot d${i}`} />
              {t}
            </div>
          ))}
        </div>
      );
    case 'crm-lead-form':
      return (
        <div className="dm-form">
          <span className="dm-input">Work email</span>
          <div className="dm-chips">
            {['1–10', '11–50', '51+'].map((c, i) => (
              <span key={c} className={i === 1 ? 'on' : ''}>
                {c}
              </span>
            ))}
          </div>
          <span className="dm-submit">Continue →</span>
        </div>
      );
    case 'crm-inbox':
      return <Wire rows={['cols', 'line', 'line']} />;
    case 'crm-filters':
      return (
        <div className="dm-chips wrap">
          {['Owner: me', 'Stage: Proposal', '> $10k', 'This quarter'].map((c) => (
            <span key={c} className="on">
              {c} ×
            </span>
          ))}
        </div>
      );
    case 'bp-pricing':
      return <Pricing />;
    case 'bp-faq':
    case 'ui-accordion':
      return <Accordion items={['How does billing work?', 'Can I cancel anytime?']} />;
    case 'bp-logos':
      return <Wire rows={['line', 'logos']} />;
    case 'bp-stats':
      return <Wire rows={['stats']} />;
    case 'bp-changelog':
      return <Wire rows={['timeline']} />;
    case 'bp-testimonials':
      return <Wire rows={['cards', 'line']} />;
    case 'bp-team':
      return <Wire rows={['cols']} />;
    case 'bp-footer':
      return <Wire rows={['cols', 'line']} />;
    case 'bp-cta':
      return <Wire rows={['title', 'line']} />;
    case 'bp-nav-mega':
    case 'bp-nav-overlay':
    case 'bp-nav-announce':
    case 'bp-nav-side':
      return <NavDemo kind={demo} />;
    case 'bp-footer-wordmark':
      return (
        <div className="dm-foot-word" aria-hidden="true">
          <Wire rows={['line']} />
          <b>Acme</b>
        </div>
      );
    case 'bp-footer-minimal':
      return (
        <div className="dm-foot-min" aria-hidden="true">
          <span>© Acme</span>
          <span>Privacy · Terms · Status</span>
        </div>
      );
    case 'bp-comparison':
      return <Wire rows={['grid', 'grid']} />;
    case 'ui-segmented':
      return <Segmented />;
    case 'ui-switch':
      return <Switch />;
    case 'ui-magnetic':
      return <Magnetic />;
    case 'ui-tilt':
      return <Tilt />;
    case 'ui-copy':
      return <CopyMorph />;
    case 'ui-tabs':
      return <UnderlineTabs />;
    case 'ui-stepper':
      return <Stepper />;
    default:
      return <Wire rows={['title', 'line', 'cards']} />;
  }
};

/* ------------------------------------------------------------------ */
/* Motion prompt demos — looping CSS animations (transform/opacity only)  */
/* ------------------------------------------------------------------ */
export const PromptDemo: React.FC<{ kind: PromptDemoKind; mediaUrl?: string; mediaType?: 'image' | 'video'; title: string }> = ({
  kind,
  mediaUrl,
  mediaType,
  title,
}) => {
  if (mediaUrl) {
    return mediaType === 'video' ? (
      <video className="pd-media" src={mediaUrl} muted loop playsInline autoPlay aria-label={`${title} preview`} />
    ) : (
      <img className="pd-media" src={mediaUrl} alt={`${title} preview`} loading="lazy" referrerPolicy="no-referrer" />
    );
  }
  return (
    <div className={`pd pd-${kind}`} aria-hidden="true">
      {kind === 'stagger-hero' && (
        <>
          <span className="pd-l l1" />
          <span className="pd-l l2" />
          <span className="pd-l l3" />
          <span className="pd-btn" />
          <span className="pd-visual" />
        </>
      )}
      {kind === 'scroll-reveal' && (
        <div className="pd-scroll">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} style={{ animationDelay: `${i * 0.35}s` }} />
          ))}
        </div>
      )}
      {kind === 'marquee' && (
        <div className="pd-marquee">
          <div>
            {Array.from({ length: 14 }).map((_, i) => (
              <span key={i} />
            ))}
          </div>
        </div>
      )}
      {kind === 'bento-hover' && (
        <div className="pd-bento">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} />
          ))}
        </div>
      )}
      {kind === 'text-mask' && (
        <div className="pd-mask">
          {['Design', 'in motion'].map((w, i) => (
            <span key={w}>
              <b style={{ animationDelay: `${i * 0.12}s` }}>{w}</b>
            </span>
          ))}
          <i />
        </div>
      )}
      {kind === 'spotlight' && (
        <div className="pd-spot">
          {[0, 1, 2].map((i) => (
            <span key={i} />
          ))}
        </div>
      )}
      {kind === 'gradient-orbit' && (
        <div className="pd-orbit">
          <span className="o1" />
          <span className="o2" />
          <b>Aurora</b>
        </div>
      )}
      {kind === 'kinetic-type' && (
        <div className="pd-kinetic">
          Built for
          <span className="pd-words">
            <b>designers</b>
            <b>founders</b>
            <b>teams</b>
          </span>
        </div>
      )}
      {kind === 'counter' && (
        <div className="pd-counter">
          <b className="st-num">
            <span className="pd-count" />
          </b>
          <small>active users</small>
        </div>
      )}
      {kind === 'tabs-indicator' && (
        <div className="pd-tabs">
          <span>One</span>
          <span>Two</span>
          <span>Three</span>
          <i />
        </div>
      )}
      {kind === 'card-stack' && (
        <div className="pd-stack">
          {[0, 1, 2].map((i) => (
            <span key={i} className={`c${i}`} />
          ))}
        </div>
      )}
      {kind === 'parallax-layers' && (
        <div className="pd-parallax">
          <span className="p1" />
          <span className="p2" />
          <span className="p3" />
        </div>
      )}
      {kind === 'none' && <div className="pd-none">No preview</div>}
    </div>
  );
};
