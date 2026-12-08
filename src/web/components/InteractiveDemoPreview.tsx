import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  Command,
  Compass,
  Cpu,
  Globe,
  Layers,
  MousePointerClick,
  Play,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Terminal,
  Wand2,
  X,
  Zap,
} from 'lucide-react';

export interface InteractiveDemoPreviewProps {
  demoType: string;
  title: string;
  accent?: string;
  height?: number;
  compact?: boolean;
}

/**
 * Maps any dynamically fetched component, specialist, background, or blueprint
 * to the richest matching live interactive preview.
 */
export function inferDemoType(title: string, category?: string, explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim().toLowerCase();
  const s = `${title} ${category || ''}`.toLowerCase();

  // Exact blueprint matches
  if (s.includes('apple-product-hero') || (s.includes('apple') && s.includes('hero'))) return 'apple-product-hero';
  if (s.includes('bento-feature') || s.includes('bento')) return 'bento-grid';
  if (s.includes('floating-glass-navbar') || s.includes('navbar') || s.includes('navigation menu')) return 'floating-glass-navbar';
  if (s.includes('pricing')) return 'interactive-pricing-matrix';
  if (s.includes('analytics-dashboard') || s.includes('dashboard') || s.includes('chart')) return 'analytics-dashboard-hero';
  if (s.includes('before-after') || s.includes('compare') || s.includes('split')) {
    if (s.includes('text')) return 'split-text';
    return 'split-before-after';
  }
  if (s.includes('faq')) return 'faq-accordion-clean';
  if (s.includes('cta-footer') || s.includes('footer')) return 'editorial-cta-footer';
  if (s.includes('generative-ambient')) return 'generative-ambient-hero';
  if (s.includes('marquee') || s.includes('ticker') && s.includes('logo')) return 'marquee';

  // Specialists
  if (s.includes('sonner') || s.includes('toast')) return 'sonner-toast';
  if (s.includes('vaul') || s.includes('drawer') || s.includes('sheet')) return 'vaul-drawer';
  if (s.includes('cmdk') || s.includes('command')) return 'cmdk-menu';
  if (s.includes('numberflow') || s.includes('number-flow') || s.includes('number ticker') || s.includes('count')) return 'number-flow';

  // Backgrounds & Shaders
  if (s.includes('flow-field') || s.includes('flow field') || s.includes('algorithmic')) return 'flow-field';
  if (s.includes('aurora') || s.includes('nebula') || s.includes('mesh')) return 'aurora';
  if (s.includes('liquid') || s.includes('chrome') || s.includes('iridesc') || s.includes('silk') || s.includes('balatro')) return 'liquid-chrome';
  if (s.includes('beam') && (s.includes('animated') || s.includes('flow') || s.includes('connect'))) return 'animated-beam';
  if (s.includes('border-beam') || s.includes('border beam')) return 'border-beam';
  if (s.includes('beams') || s.includes('light ray') || s.includes('prism')) return 'beams';
  if (s.includes('particle') || s.includes('galaxy') || s.includes('hyperspeed') || s.includes('star') || s.includes('dot')) return 'particles';
  if (s.includes('grain') || s.includes('noise') || s.includes('texture')) return 'film-grain';
  if (s.includes('blueprint') || s.includes('grid')) return 'architectural-grid';
  if (s.includes('pearl') || s.includes('cupertino')) return 'apple-pearl';
  if (s.includes('paper') || s.includes('editorial') && s.includes('warm')) return 'warm-paper';
  if (s.includes('globe') || s.includes('3d') || s.includes('orb')) return 'globe';

  // Interactive Cards & Motion
  if (s.includes('spotlight') || s.includes('magic card') || s.includes('magic-card')) return 'spotlight-card';
  if (s.includes('tilt') || s.includes('3d card') || s.includes('perspective') || s.includes('stack') || s.includes('bounce')) return 'tilted-card';
  if (s.includes('shimmer') || s.includes('magnet') || s.includes('shiny button')) return 'shimmer-button';
  if (s.includes('dock') || s.includes('cursor') || s.includes('pill nav') || s.includes('gooey')) return 'dock';
  if (s.includes('iphone') || s.includes('safari') || s.includes('mockup') || s.includes('device')) return 'device-mockup';

  // Typography animations
  if (s.includes('decrypt') || s.includes('scramble') || s.includes('cipher')) return 'decrypted-text';
  if (s.includes('glitch') || s.includes('fuzzy')) return 'glitch-text';
  if (s.includes('blur') && s.includes('text')) return 'blur-text';
  if (s.includes('shiny') || s.includes('gradient text') || s.includes('metallic')) return 'shiny-text';
  if (s.includes('text') || s.includes('type') || s.includes('font') || s.includes('scroll velocity')) return 'split-text';

  // Foundation UI widgets
  if (s.includes('accordion') || s.includes('collapsible')) return 'accordion';
  if (s.includes('tab')) return 'tabs';
  if (s.includes('dialog') || s.includes('modal') || s.includes('alert') || s.includes('popover')) return 'dialog';
  if (s.includes('switch') || s.includes('toggle') || s.includes('checkbox')) return 'switch';
  if (s.includes('slider') || s.includes('progress') || s.includes('range')) return 'slider';
  if (s.includes('button') || s.includes('badge')) return 'button';
  if (s.includes('card') || s.includes('hover')) return 'card';

  // Category fallbacks
  if (s.includes('background') || s.includes('shader') || s.includes('wave')) return 'aurora';
  if (s.includes('navigation') || s.includes('menu')) return 'dock';
  if (s.includes('motion') || s.includes('animation')) return 'border-beam';
  return 'spotlight-card';
}

/* ============================================================
   SHARED VIEWPORT-AWARE CANVAS HOOK (60fps when visible, 0fps offscreen)
   ============================================================ */
function useCanvasAnimation(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, mouse: { x: number; y: number; active: boolean }) => void,
  mouseRef: React.RefObject<{ x: number; y: number; active: boolean }>,
) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let visible = true;
    let raf = 0;
    let start = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(10, Math.floor(rect.width));
      const h = Math.max(10, Math.floor(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    };

    const obs = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    obs.observe(canvas);

    const frame = (now: number) => {
      if (visible) {
        const { w, h } = resize();
        const t = reducedMotion ? 1.2 : (now - start) / 1000;
        draw(ctx, w, h, t, mouseRef.current || { x: 0.5, y: 0.5, active: false });
      }
      if (!reducedMotion) {
        raf = requestAnimationFrame(frame);
      }
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
    };
  }, [canvasRef, draw, mouseRef]);
}

/* ============================================================
   INDIVIDUAL LIVE DEMOS
   ============================================================ */

const SpotlightCardDemo: React.FC<{ title: string; accent: string }> = ({ title, accent }) => {
  const [pos, setPos] = useState({ x: 52, y: 42, active: false });
  return (
    <div
      className="vs-mk-demo-center"
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setPos({
          x: ((e.clientX - r.left) / r.width) * 100,
          y: ((e.clientY - r.top) / r.height) * 100,
          active: true,
        });
      }}
      onMouseLeave={() => setPos((p) => ({ ...p, active: false }))}
    >
      <div
        className="vs-mk-spotlight-box"
        style={{
          background: `radial-gradient(150px circle at ${pos.x}% ${pos.y}%, ${accent}38, rgba(20,23,32,0.92) 72%)`,
          borderColor: pos.active ? `${accent}80` : 'rgba(255,255,255,0.12)',
        }}
      >
        <div
          className="vs-mk-spotlight-ring"
          style={{
            background: `radial-gradient(90px circle at ${pos.x}% ${pos.y}%, ${accent}55, transparent 70%)`,
          }}
        />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span className="vs-mk-mini-icon-pill" style={{ color: accent, background: `${accent}1f` }}>
              <Sparkles size={12} />
            </span>
            <span style={{ fontSize: 10.5, color: 'rgba(244,246,250,0.55)' }}>
              {pos.active ? 'Tracking cursor' : 'Move cursor here'}
            </span>
          </div>
          <div style={{ fontWeight: 600, fontSize: 12.5, color: '#f4f6fa', marginBottom: 3 }}>
            {title.slice(0, 26)}
          </div>
          <div style={{ fontSize: 11, color: 'rgba(244,246,250,0.62)' }}>
            Specular radial illumination follows pointer depth.
          </div>
        </div>
      </div>
    </div>
  );
};

const TiltedCardDemo: React.FC<{ title: string; accent: string }> = ({ title, accent }) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  return (
    <div
      className="vs-mk-demo-center"
      style={{ perspective: 620 }}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width;
        const ny = (e.clientY - r.top) / r.height;
        setTilt({
          rx: (0.5 - ny) * 22,
          ry: (nx - 0.5) * 26,
          gx: nx * 100,
          gy: ny * 100,
          active: true,
        });
      }}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false })}
    >
      <div
        className="vs-mk-tilt-card"
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${tilt.active ? 1.03 : 1})`,
          background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.16), transparent 62%), linear-gradient(145deg, #1b2030 0%, #0f121b 100%)`,
        }}
      >
        <div className="vs-mk-tilt-inner">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ width: 22, height: 22, borderRadius: 6, background: accent, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
              <Layers size={12} />
            </span>
            <span style={{ fontSize: 10, color: 'rgba(244,246,250,0.58)' }}>3D tilt</span>
          </div>
          <div style={{ marginTop: 18 }}>
            <div style={{ fontWeight: 700, fontSize: 12.5, color: '#f8fafc' }}>{title.slice(0, 22)}</div>
            <div style={{ fontSize: 10.5, color: 'rgba(244,246,250,0.58)', marginTop: 2 }}>
              Hover to tilt in perspective
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const ShimmerButtonDemo: React.FC<{ accent: string }> = ({ accent }) => {
  const [clicks, setClicks] = useState(0);
  return (
    <div className="vs-mk-demo-center" style={{ flexDirection: 'column', gap: 10 }}>
      <button
        type="button"
        className="vs-mk-shimmer-btn"
        style={{ boxShadow: `0 8px 26px ${accent}38` }}
        onClick={(e) => {
          e.stopPropagation();
          setClicks((c) => c + 1);
        }}
      >
        <span className="vs-mk-shimmer-sweep" />
        <Sparkles size={13} />
        <span>Launch Prototype</span>
      </button>
      <span style={{ fontSize: 11, color: 'rgba(244,246,250,0.52)' }}>
        {clicks > 0 ? `Triggered ${clicks} ${clicks === 1 ? 'time' : 'times'}` : 'Click to test tactile press'}
      </span>
    </div>
  );
};

const BorderBeamDemo: React.FC<{ title: string; accent: string }> = ({ title, accent }) => (
  <div className="vs-mk-demo-center">
    <div className="vs-mk-beam-outer" style={{ ['--beam-accent' as string]: accent }}>
      <div className="vs-mk-beam-spinner" />
      <div className="vs-mk-beam-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <Zap size={13} color={accent} />
          <span style={{ fontWeight: 600, fontSize: 12.5, color: '#f4f6fa' }}>{title.slice(0, 22)}</span>
        </div>
        <div style={{ fontSize: 10.5, color: 'rgba(244,246,250,0.58)', marginTop: 5 }}>
          Continuous orbital beam traveling along card geometry.
        </div>
      </div>
    </div>
  </div>
);

const DockDemo: React.FC = () => {
  const [hovered, setHovered] = useState<number | null>(null);
  const items = [
    { icon: Compass, label: 'Explore', color: '#3b82f6' },
    { icon: Layers, label: 'Layers', color: '#10b981' },
    { icon: Sparkles, label: 'Effects', color: '#f97316' },
    { icon: Terminal, label: 'Code', color: '#f59e0b' },
    { icon: Sliders, label: 'Tune', color: '#ec4899' },
  ];
  return (
    <div className="vs-mk-demo-center" style={{ flexDirection: 'column', gap: 10 }}>
      <div style={{ fontSize: 10.5, color: 'rgba(244,246,250,0.52)', height: 15 }}>
        {hovered !== null ? items[hovered].label : 'Hover icons to magnify'}
      </div>
      <div className="vs-mk-dock-bar" onMouseLeave={() => setHovered(null)}>
        {items.map((item, idx) => {
          const Icon = item.icon;
          const dist = hovered === null ? 99 : Math.abs(hovered - idx);
          const scale = dist === 0 ? 1.42 : dist === 1 ? 1.18 : 1;
          const lift = dist === 0 ? -8 : dist === 1 ? -3 : 0;
          return (
            <button
              key={item.label}
              type="button"
              className="vs-mk-dock-item"
              onMouseEnter={() => setHovered(idx)}
              style={{
                transform: `translateY(${lift}px) scale(${scale})`,
                background: `${item.color}22`,
                borderColor: dist === 0 ? `${item.color}99` : 'rgba(255,255,255,0.14)',
                color: item.color,
              }}
              aria-label={item.label}
            >
              <Icon size={15} />
            </button>
          );
        })}
      </div>
    </div>
  );
};

const MarqueeDemo: React.FC = () => {
  const pills = ['Apple HIG', 'Linear Dark', 'Stripe Grid', 'Vercel Geist', 'Raycast', 'Figma Tokens', 'Framer Motion'];
  return (
    <div className="vs-mk-demo-center" style={{ flexDirection: 'column', gap: 8, overflow: 'hidden', padding: 0 }}>
      <div className="vs-mk-marquee-track">
        <div className="vs-mk-marquee-row">
          {[...pills, ...pills].map((label, i) => (
            <span key={i} className="vs-mk-marquee-pill">{label}</span>
          ))}
        </div>
      </div>
      <div className="vs-mk-marquee-track">
        <div className="vs-mk-marquee-row reverse">
          {[...pills.slice(3), ...pills.slice(0, 3), ...pills.slice(3), ...pills.slice(0, 3)].map((label, i) => (
            <span key={i} className="vs-mk-marquee-pill subtle">{label}</span>
          ))}
        </div>
      </div>
    </div>
  );
};

const BentoGridDemo: React.FC<{ accent: string }> = ({ accent }) => {
  const [activeTile, setActiveTile] = useState(0);
  return (
    <div className="vs-mk-bento-stage">
      <div
        className={`vs-mk-bento-tile wide ${activeTile === 0 ? 'lit' : ''}`}
        onMouseEnter={() => setActiveTile(0)}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 10.5, fontWeight: 600, color: '#f4f6fa' }}>Live Telemetry</span>
          <span style={{ width: 6, height: 6, borderRadius: 99, background: '#10b981' }} />
        </div>
        <div className="vs-mk-mini-bars">
          {[38, 62, 50, 84, 72, 95, 88].map((h, i) => (
            <span
              key={i}
              style={{
                height: `${h}%`,
                background: i === 5 ? accent : 'rgba(255,255,255,0.2)',
              }}
            />
          ))}
        </div>
      </div>
      <div
        className={`vs-mk-bento-tile ${activeTile === 1 ? 'lit' : ''}`}
        onMouseEnter={() => setActiveTile(1)}
      >
        <Zap size={12} color={accent} />
        <div style={{ fontSize: 11, fontWeight: 700, color: '#f4f6fa', marginTop: 'auto' }}>60 fps</div>
        <div style={{ fontSize: 9.5, color: 'rgba(244,246,250,0.52)' }}>GPU motion</div>
      </div>
      <div
        className={`vs-mk-bento-tile ${activeTile === 2 ? 'lit' : ''}`}
        onMouseEnter={() => setActiveTile(2)}
      >
        <Layers size={12} color="#34d399" />
        <div style={{ fontSize: 11, fontWeight: 700, color: '#f4f6fa', marginTop: 'auto' }}>Modular</div>
        <div style={{ fontSize: 9.5, color: 'rgba(244,246,250,0.52)' }}>Auto grid</div>
      </div>
    </div>
  );
};

/* ---------- CANVAS SHADERS & GENERATIVE FIELDS ---------- */
const FlowFieldCanvasDemo: React.FC<{ variant: 'flow-field' | 'particles' | 'liquid-chrome' | 'globe' }> = ({ variant }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });

  const particles = useMemo(() => {
    const arr: Array<{ x: number; y: number; vx: number; vy: number; seed: number }> = [];
    for (let i = 0; i < 42; i++) {
      arr.push({
        x: ((i * 73) % 100) / 100,
        y: ((i * 41 + 17) % 100) / 100,
        vx: (((i * 29) % 100) / 100 - 0.5) * 0.0028,
        vy: (((i * 61) % 100) / 100 - 0.5) * 0.0028,
        seed: i * 0.37,
      });
    }
    return arr;
  }, []);

  const draw = useMemo(() => {
    return (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      mouse: { x: number; y: number; active: boolean },
    ) => {
      if (variant === 'flow-field') {
        ctx.fillStyle = '#090c14';
        ctx.fillRect(0, 0, w, h);

        const cols = 18;
        const rows = 8;
        for (let r = 0; r < rows; r++) {
          ctx.beginPath();
          for (let c = 0; c <= cols; c++) {
            const nx = c / cols;
            const ny = (r + 0.5) / rows;
            const dx = nx - mouse.x;
            const dy = ny - mouse.y;
            const dist = Math.hypot(dx, dy);
            const push = mouse.active && dist < 0.35 ? (0.35 - dist) * 26 : 0;
            const x = nx * w;
            const wave = Math.sin(nx * 5.2 + t * 1.15 + r * 0.7) * 10 + Math.cos(ny * 4 - t * 0.8) * 6;
            const y = ny * h + wave + (dy >= 0 ? push : -push);
            if (c === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = r % 2 === 0 ? 'rgba(59, 130, 246, 0.48)' : 'rgba(56, 189, 248, 0.28)';
          ctx.lineWidth = r % 3 === 0 ? 1.5 : 1;
          ctx.stroke();
        }
        // Flowing bright motes
        for (let i = 0; i < 16; i++) {
          const px = ((i * 0.13 + t * 0.09) % 1) * w;
          const py = ((i * 0.27) % 0.8 + 0.1) * h + Math.sin(px * 0.02 + t * 1.5 + i) * 10;
          ctx.fillStyle = 'rgba(147, 197, 253, 0.85)';
          ctx.beginPath();
          ctx.arc(px, py, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (variant === 'particles') {
        ctx.fillStyle = '#090b10';
        ctx.fillRect(0, 0, w, h);
        const mx = mouse.x * w;
        const my = mouse.y * h;
        const pts = particles.map((p) => {
          const x = ((p.x + t * p.vx * 14 + 10) % 1) * w;
          const y = ((p.y + t * p.vy * 14 + 10) % 1) * h;
          return { x, y };
        });
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
            if (d < 54) {
              ctx.strokeStyle = `rgba(96, 165, 250, ${(1 - d / 54) * 0.32})`;
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              ctx.moveTo(pts[i].x, pts[i].y);
              ctx.lineTo(pts[j].x, pts[j].y);
              ctx.stroke();
            }
          }
          if (mouse.active) {
            const md = Math.hypot(pts[i].x - mx, pts[i].y - my);
            if (md < 72) {
              ctx.strokeStyle = `rgba(147, 197, 253, ${(1 - md / 72) * 0.6})`;
              ctx.beginPath();
              ctx.moveTo(pts[i].x, pts[i].y);
              ctx.lineTo(mx, my);
              ctx.stroke();
            }
          }
          ctx.fillStyle = '#93c5fd';
          ctx.beginPath();
          ctx.arc(pts[i].x, pts[i].y, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (variant === 'liquid-chrome') {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#0d111d');
        g.addColorStop(0.5, '#172038');
        g.addColorStop(1, '#090b12');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        for (let layer = 0; layer < 5; layer++) {
          ctx.beginPath();
          const baseY = h * (0.28 + layer * 0.13);
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 8) {
            const phase = x * 0.018 + t * (1.2 + layer * 0.22) + (mouse.active ? mouse.x * 2.4 : 0);
            const y = baseY + Math.sin(phase) * (10 + layer * 2.5) + Math.cos(phase * 0.55 - t) * 6;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          const lg = ctx.createLinearGradient(0, baseY - 14, w, baseY + 26);
          lg.addColorStop(0, `rgba(148, 163, 184, ${0.14 + layer * 0.04})`);
          lg.addColorStop(0.5, `rgba(96, 165, 250, ${0.18 + layer * 0.04})`);
          lg.addColorStop(1, `rgba(226, 232, 240, ${0.1 + layer * 0.03})`);
          ctx.fillStyle = lg;
          ctx.fill();
        }
      } else {
        // Spinning 3D wireframe globe
        ctx.fillStyle = '#080b12';
        ctx.fillRect(0, 0, w, h);
        const cx = w / 2;
        const cy = h / 2;
        const R = Math.min(w, h) * 0.39;

        const glow = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.25);
        glow.addColorStop(0, 'rgba(59, 130, 246, 0.24)');
        glow.addColorStop(1, 'transparent');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.25, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(147, 197, 253, 0.26)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.stroke();

        // Latitudes
        for (let lat = -2; lat <= 2; lat++) {
          const ry = (lat / 3) * R;
          const rx = Math.sqrt(Math.max(1, R * R - ry * ry));
          ctx.beginPath();
          ctx.ellipse(cx, cy + ry, rx, rx * 0.22, 0, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
          ctx.stroke();
        }
        // Rotating meridians
        const spin = t * 0.55 + (mouse.active ? mouse.x * 2 : 0);
        for (let i = 0; i < 6; i++) {
          const angle = spin + (i * Math.PI) / 6;
          const rx = Math.abs(Math.cos(angle)) * R;
          ctx.beginPath();
          ctx.ellipse(cx, cy, Math.max(1.5, rx), R, 0, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(96, 165, 250, 0.25)';
          ctx.stroke();
        }
        // Pulsing city nodes
        for (let k = 0; k < 5; k++) {
          const a = spin * 1.1 + k * 1.3;
          const px = cx + Math.sin(a) * R * 0.72;
          const py = cy + Math.cos(k * 2.1) * R * 0.45;
          if (Math.cos(a) > -0.15) {
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(px, py, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    };
  }, [variant, particles]);

  useCanvasAnimation(canvasRef, draw, mouseRef);

  return (
    <div
      className="vs-mk-canvas-wrap"
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mouseRef.current = {
          x: (e.clientX - r.left) / r.width,
          y: (e.clientY - r.top) / r.height,
          active: true,
        };
      }}
      onMouseLeave={() => {
        mouseRef.current.active = false;
      }}
    >
      <canvas ref={canvasRef} className="vs-mk-canvas" />
      <span className="vs-mk-stage-corner-hint">Interactive canvas</span>
    </div>
  );
};

/* ---------- TYPOGRAPHY ANIMATIONS ---------- */
const AnimatedTextDemo: React.FC<{
  mode: 'split-text' | 'blur-text' | 'shiny-text' | 'decrypted-text' | 'glitch-text';
}> = ({ mode }) => {
  const [runKey, setRunKey] = useState(0);
  const phrase = mode === 'decrypted-text' ? 'STUDIO READY' : mode === 'glitch-text' ? 'Signal Locked' : 'Craft that feels alive';
  const [decoded, setDecoded] = useState(phrase);

  useEffect(() => {
    if (mode !== 'decrypted-text') return;
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789#$%';
    let step = 0;
    const timer = window.setInterval(() => {
      step += 1;
      setDecoded(
        phrase
          .split('')
          .map((ch, idx) => {
            if (ch === ' ') return ' ';
            if (idx < step / 2) return ch;
            return chars[(idx * 7 + step * 3) % chars.length];
          })
          .join(''),
      );
      if (step > phrase.length * 2 + 2) {
        setDecoded(phrase);
        window.clearInterval(timer);
      }
    }, 36);
    return () => window.clearInterval(timer);
  }, [mode, runKey, phrase]);

  return (
    <div
      className="vs-mk-demo-center"
      style={{ flexDirection: 'column', gap: 10, cursor: 'pointer' }}
      onClick={() => setRunKey((k) => k + 1)}
      title="Click to replay animation"
    >
      {mode === 'split-text' && (
        <div key={runKey} className="vs-mk-split-text">
          {phrase.split(' ').map((word, idx) => (
            <span key={idx} className="vs-mk-split-word" style={{ animationDelay: `${idx * 85}ms` }}>
              {word}
            </span>
          ))}
        </div>
      )}
      {mode === 'blur-text' && (
        <div key={runKey} className="vs-mk-blur-text">
          {phrase.split(' ').map((word, idx) => (
            <span key={idx} className="vs-mk-blur-word" style={{ animationDelay: `${idx * 110}ms` }}>
              {word}
            </span>
          ))}
        </div>
      )}
      {mode === 'shiny-text' && (
        <div className="vs-mk-shiny-pill">
          <span>{phrase}</span>
          <span className="vs-mk-shiny-glint" />
        </div>
      )}
      {mode === 'decrypted-text' && (
        <div className="vs-mk-decrypt-text">{decoded}</div>
      )}
      {mode === 'glitch-text' && (
        <div key={runKey} className="vs-mk-glitch-text" data-text={phrase}>
          {phrase}
        </div>
      )}
      <span className="vs-mk-replay-hint">
        <RotateCcw size={10} /> Click to replay
      </span>
    </div>
  );
};

const NumberFlowDemo: React.FC<{ accent: string }> = ({ accent }) => {
  const presets = [12840, 48920, 94610, 31450];
  const [idx, setIdx] = useState(0);
  const [display, setDisplay] = useState(presets[0]);

  useEffect(() => {
    const target = presets[idx];
    const startVal = display;
    const startTime = performance.now();
    const duration = 520;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(startVal + (target - startVal) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [idx]);

  return (
    <div className="vs-mk-demo-center" style={{ flexDirection: 'column', gap: 10 }}>
      <div className="vs-mk-number-readout">
        <span style={{ color: 'rgba(244,246,250,0.48)', fontSize: 18, marginRight: 2 }}>$</span>
        {display.toLocaleString()}
      </div>
      <button
        type="button"
        className="vs-mk-mini-pill-btn"
        style={{ borderColor: `${accent}66`, color: '#eff6ff', background: `${accent}24` }}
        onClick={(e) => {
          e.stopPropagation();
          setIdx((i) => (i + 1) % presets.length);
        }}
      >
        <Play size={10} /> Roll value
      </button>
    </div>
  );
};

/* ---------- SPECIALISTS: SONNER, VAUL, CMDK, ANIMATED BEAM ---------- */
const SonnerToastDemo: React.FC = () => {
  const [toasts, setToasts] = useState<Array<{ id: number; text: string }>>([
    { id: 1, text: 'Design tokens synced live' },
  ]);
  const samples = [
    'Apple Liquid Glass applied',
    'Brand palette saved to project',
    'Hero layout sent to agent',
    'Typography updated to Jakarta',
  ];
  const trigger = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextId = Date.now();
    const msg = samples[Math.floor(Math.random() * samples.length)];
    setToasts((prev) => [{ id: nextId, text: msg }, ...prev].slice(0, 3));
  };
  return (
    <div className="vs-mk-demo-center" style={{ flexDirection: 'column', justifyContent: 'space-between', padding: '14px 14px 12px' }}>
      <button type="button" className="vs-mk-mini-pill-btn" onClick={trigger}>
        <Bell size={11} /> Trigger stacked toast
      </button>
      <div className="vs-mk-sonner-stack">
        {toasts.map((t, i) => (
          <div
            key={t.id}
            className="vs-mk-sonner-item"
            style={{
              transform: `translateY(${i * -6}px) scale(${1 - i * 0.055})`,
              opacity: 1 - i * 0.24,
              zIndex: 3 - i,
            }}
          >
            <Check size={11} color="#34d399" />
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const VaulDrawerDemo: React.FC = () => {
  const [open, setOpen] = useState(true);
  return (
    <div className="vs-mk-vaul-stage">
      <div className="vs-mk-vaul-bg">
        <button
          type="button"
          className="vs-mk-mini-pill-btn"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((v) => !v);
          }}
        >
          {open ? 'Close drawer' : 'Open Vaul drawer'}
        </button>
      </div>
      <div
        className={`vs-mk-vaul-sheet ${open ? 'open' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(false);
        }}
      >
        <div className="vs-mk-vaul-handle" />
        <div style={{ fontWeight: 600, fontSize: 11.5, color: '#f4f6fa' }}>Quick Publish</div>
        <div style={{ fontSize: 10, color: 'rgba(244,246,250,0.58)', marginTop: 2 }}>
          Spring-physics bottom sheet for mobile &amp; desktop.
        </div>
      </div>
    </div>
  );
};

const CmdkDemo: React.FC = () => {
  const [selected, setSelected] = useState(0);
  const actions = [
    { icon: Sparkles, label: 'Apply Apple style', kbd: 'G A' },
    { icon: Wand2, label: 'Generate hero image', kbd: 'G I' },
    { icon: Terminal, label: 'Send brief to agent', kbd: '↵' },
  ];
  return (
    <div className="vs-mk-demo-center" style={{ padding: 12 }}>
      <div className="vs-mk-cmdk-box">
        <div className="vs-mk-cmdk-head">
          <Search size={11} color="rgba(244,246,250,0.5)" />
          <span>Type a command...</span>
          <kbd className="vs-mk-kbd">
            <Command size={9} />K
          </kbd>
        </div>
        <div className="vs-mk-cmdk-list">
          {actions.map((a, idx) => {
            const Icon = a.icon;
            return (
              <button
                key={a.label}
                type="button"
                className={`vs-mk-cmdk-row ${selected === idx ? 'active' : ''}`}
                onMouseEnter={() => setSelected(idx)}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelected(idx);
                }}
              >
                <Icon size={11} />
                <span style={{ flex: 1, textAlign: 'left' }}>{a.label}</span>
                <span style={{ fontSize: 9.5, opacity: 0.6 }}>{a.kbd}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const AnimatedBeamDemo: React.FC<{ accent: string }> = ({ accent }) => (
  <div className="vs-mk-demo-center" style={{ padding: 12 }}>
    <svg viewBox="0 0 260 110" className="vs-mk-beam-svg" aria-hidden="true">
      <defs>
        <linearGradient id="vsMkBeamPulse" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={accent} stopOpacity="0" />
          <stop offset="50%" stopColor="#60a5fa" stopOpacity="1" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M 38 26 C 85 26, 90 55, 130 55" stroke="rgba(255,255,255,0.12)" strokeWidth="2" fill="none" />
      <path d="M 38 84 C 85 84, 90 55, 130 55" stroke="rgba(255,255,255,0.12)" strokeWidth="2" fill="none" />
      <path d="M 130 55 C 170 55, 175 55, 222 55" stroke="rgba(255,255,255,0.12)" strokeWidth="2" fill="none" />

      <path d="M 38 26 C 85 26, 90 55, 130 55" stroke="url(#vsMkBeamPulse)" strokeWidth="2.4" fill="none" className="vs-mk-svg-flow" />
      <path d="M 38 84 C 85 84, 90 55, 130 55" stroke="url(#vsMkBeamPulse)" strokeWidth="2.4" fill="none" className="vs-mk-svg-flow delay" />
      <path d="M 130 55 C 170 55, 175 55, 222 55" stroke="url(#vsMkBeamPulse)" strokeWidth="2.4" fill="none" className="vs-mk-svg-flow delay2" />

      <circle cx="38" cy="26" r="13" fill="#181c28" stroke="rgba(255,255,255,0.22)" />
      <circle cx="38" cy="84" r="13" fill="#181c28" stroke="rgba(255,255,255,0.22)" />
      <circle cx="130" cy="55" r="17" fill="#172554" stroke="#60a5fa" strokeWidth="1.5" />
      <circle cx="222" cy="55" r="14" fill="#064e3b" stroke="#34d399" strokeWidth="1.4" />

      <text x="38" y="30" textAnchor="middle" fill="#cbd5e1" fontSize="9" fontWeight="600">UI</text>
      <text x="38" y="88" textAnchor="middle" fill="#cbd5e1" fontSize="9" fontWeight="600">CSS</text>
      <text x="130" y="59" textAnchor="middle" fill="#eff6ff" fontSize="10" fontWeight="700">AI</text>
      <text x="222" y="59" textAnchor="middle" fill="#a7f3d0" fontSize="9" fontWeight="700">Live</text>
    </svg>
  </div>
);

/* ---------- FOUNDATION UI PRIMITIVES ---------- */
const FoundationWidgetDemo: React.FC<{
  kind: 'accordion' | 'tabs' | 'dialog' | 'button' | 'card' | 'switch' | 'slider' | 'device-mockup';
  accent: string;
}> = ({ kind, accent }) => {
  const [openAcc, setOpenAcc] = useState(0);
  const [tabIdx, setTabIdx] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [switched, setSwitched] = useState(true);
  const [sliderVal, setSliderVal] = useState(68);
  const [saved, setSaved] = useState(false);
  const [btnHit, setBtnHit] = useState('Primary');

  if (kind === 'accordion') {
    const rows = [
      { q: 'Accessible keyboard focus?', a: 'Built on WAI-ARIA patterns out of the box.' },
      { q: 'Works with custom themes?', a: 'Adapts cleanly to your DESIGN.md tokens.' },
    ];
    return (
      <div className="vs-mk-demo-center" style={{ padding: 12 }}>
        <div className="vs-mk-mini-panel">
          {rows.map((r, i) => (
            <div key={r.q} className="vs-mk-acc-row">
              <button
                type="button"
                className="vs-mk-acc-trigger"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenAcc(openAcc === i ? -1 : i);
                }}
              >
                <span>{r.q}</span>
                <ChevronDown size={11} style={{ transform: openAcc === i ? 'rotate(180deg)' : 'none', transition: 'transform 160ms' }} />
              </button>
              {openAcc === i && <div className="vs-mk-acc-body">{r.a}</div>}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'tabs') {
    const labels = ['Overview', 'Tokens', 'Motion'];
    const bodies = [
      'Clean segmented navigation with keyboard navigation.',
      'Palette, radius, and type scale synced across views.',
      'Crisp 160ms state transition with reduced-motion support.',
    ];
    return (
      <div className="vs-mk-demo-center" style={{ padding: 14 }}>
        <div className="vs-mk-mini-panel" style={{ padding: 10 }}>
          <div className="vs-mk-mini-tabbar">
            {labels.map((l, i) => (
              <button
                key={l}
                type="button"
                className={`vs-mk-mini-tab ${tabIdx === i ? 'active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setTabIdx(i);
                }}
              >
                {l}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 10.5, color: 'rgba(244,246,250,0.72)', marginTop: 9, lineHeight: 1.45 }}>
            {bodies[tabIdx]}
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'dialog') {
    return (
      <div className="vs-mk-demo-center" style={{ position: 'relative' }}>
        <button
          type="button"
          className="vs-mk-mini-pill-btn"
          style={{ background: accent, color: '#fff', borderColor: 'transparent' }}
          onClick={(e) => {
            e.stopPropagation();
            setDialogOpen(true);
          }}
        >
          Open dialog
        </button>
        {dialogOpen && (
          <div
            className="vs-mk-mini-backdrop"
            onClick={(e) => {
              e.stopPropagation();
              setDialogOpen(false);
            }}
          >
            <div className="vs-mk-mini-dialog" onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 11.5, color: '#f4f6fa' }}>Publish changes</strong>
                <button type="button" onClick={() => setDialogOpen(false)} style={{ color: '#94a3b8' }}>
                  <X size={11} />
                </button>
              </div>
              <p style={{ fontSize: 10, color: 'rgba(244,246,250,0.62)', margin: '5px 0 8px' }}>
                Focus trap &amp; Escape dismissal built in.
              </p>
              <button
                type="button"
                className="vs-mk-mini-pill-btn"
                style={{ width: '100%', background: accent, color: '#fff', borderColor: 'transparent' }}
                onClick={() => setDialogOpen(false)}
              >
                Confirm
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (kind === 'switch') {
    return (
      <div className="vs-mk-demo-center" style={{ flexDirection: 'column', gap: 10 }}>
        <div className="vs-mk-switch-row">
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: '#f4f6fa' }}>Live preview</div>
            <div style={{ fontSize: 10, color: 'rgba(244,246,250,0.55)' }}>
              {switched ? 'Synced to canvas' : 'Paused'}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={switched}
            className={`vs-mk-switch-track ${switched ? 'on' : ''}`}
            style={{ background: switched ? accent : 'rgba(255,255,255,0.16)' }}
            onClick={(e) => {
              e.stopPropagation();
              setSwitched((v) => !v);
            }}
          >
            <span className="vs-mk-switch-thumb" />
          </button>
        </div>
      </div>
    );
  }

  if (kind === 'slider') {
    return (
      <div className="vs-mk-demo-center" style={{ flexDirection: 'column', gap: 10, padding: '0 22px' }}>
        <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#cbd5e1' }}>
          <span>Surface gloss</span>
          <span className="vs-mono" style={{ fontSize: 11, color: '#93c5fd' }}>{sliderVal}%</span>
        </div>
        <input
          type="range"
          min={10}
          max={100}
          value={sliderVal}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => setSliderVal(Number(e.target.value))}
          style={{ width: '100%', accentColor: accent, cursor: 'pointer' }}
        />
        <div
          style={{
            width: '100%',
            height: 20,
            borderRadius: 6,
            border: '1px solid rgba(255,255,255,0.12)',
            background: `linear-gradient(90deg, ${accent}${Math.round(sliderVal * 2.2).toString(16).padStart(2, '0')} 0%, rgba(255,255,255,0.04) 100%)`,
          }}
        />
      </div>
    );
  }

  if (kind === 'button') {
    return (
      <div className="vs-mk-demo-center" style={{ flexDirection: 'column', gap: 9 }}>
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            type="button"
            className="vs-mk-mini-pill-btn"
            style={{ background: accent, color: '#fff', borderColor: 'transparent' }}
            onClick={(e) => {
              e.stopPropagation();
              setBtnHit('Primary clicked');
            }}
          >
            Primary
          </button>
          <button
            type="button"
            className="vs-mk-mini-pill-btn"
            onClick={(e) => {
              e.stopPropagation();
              setBtnHit('Secondary clicked');
            }}
          >
            Outline
          </button>
          <button
            type="button"
            className="vs-mk-mini-pill-btn"
            style={{ background: 'transparent', borderColor: 'transparent' }}
            onClick={(e) => {
              e.stopPropagation();
              setBtnHit('Ghost clicked');
            }}
          >
            Ghost
          </button>
        </div>
        <span style={{ fontSize: 10.5, color: 'rgba(244,246,250,0.52)' }}>{btnHit}</span>
      </div>
    );
  }

  if (kind === 'device-mockup') {
    return (
      <div className="vs-mk-demo-center">
        <div className="vs-mk-iphone-frame">
          <div className="vs-mk-iphone-island" />
          <div style={{ marginTop: 14, fontWeight: 700, fontSize: 10.5, color: '#f8fafc' }}>Studio App</div>
          <div style={{ width: '100%', height: 28, borderRadius: 6, background: `${accent}35`, border: `1px solid ${accent}60`, marginTop: 6 }} />
          <div style={{ display: 'flex', gap: 4, width: '100%', marginTop: 5 }}>
            <div style={{ flex: 1, height: 18, borderRadius: 5, background: 'rgba(255,255,255,0.08)' }} />
            <div style={{ flex: 1, height: 18, borderRadius: 5, background: 'rgba(255,255,255,0.08)' }} />
          </div>
        </div>
      </div>
    );
  }

  // Default card widget
  return (
    <div className="vs-mk-demo-center" style={{ padding: 14 }}>
      <div className="vs-mk-mini-panel" style={{ padding: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontWeight: 600, fontSize: 12, color: '#f4f6fa' }}>Pro Plan</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSaved((v) => !v);
            }}
            style={{ color: saved ? accent : 'rgba(244,246,250,0.48)' }}
            aria-label="Toggle bookmark"
          >
            <Bookmark size={13} fill={saved ? accent : 'none'} />
          </button>
        </div>
        <div style={{ fontSize: 10.5, color: 'rgba(244,246,250,0.6)', marginTop: 4 }}>
          Crisp hairline border and balanced padding.
        </div>
      </div>
    </div>
  );
};

/* ---------- SECTION BLUEPRINTS (10 ARCHITECTURAL MINIATURES) ---------- */
const BlueprintDemo: React.FC<{ kind: string; accent: string }> = ({ kind, accent }) => {
  const [yearly, setYearly] = useState(true);
  const [splitPos, setSplitPos] = useState(52);
  const [activeNav, setActiveNav] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);

  if (kind === 'apple-product-hero') {
    return (
      <div className="vs-mk-bp-stage light">
        <div className="vs-mk-bp-topnav light">
          <span style={{ fontWeight: 700, fontSize: 9.5, color: '#1d1d1f' }}>Studio</span>
          <div style={{ display: 'flex', gap: 8, fontSize: 8.5, color: '#6e6e73' }}>
            <span>Overview</span><span>Specs</span><span>Gallery</span>
          </div>
        </div>
        <div style={{ textAlign: 'center', padding: '12px 14px 6px' }}>
          <div style={{ fontWeight: 700, fontSize: 15, letterSpacing: '-0.03em', color: '#1d1d1f', lineHeight: 1.1 }}>
            Designed for clarity.
          </div>
          <div style={{ fontSize: 9.5, color: '#6e6e73', marginTop: 3 }}>
            Edge-to-edge canvas with disciplined hierarchy.
          </div>
          <div style={{ marginTop: 8, display: 'inline-flex', gap: 6 }}>
            <span style={{ background: '#0071e3', color: '#fff', fontSize: 9, fontWeight: 600, padding: '3px 10px', borderRadius: 99 }}>
              Explore
            </span>
            <span style={{ color: '#0071e3', fontSize: 9, fontWeight: 600, padding: '3px 6px' }}>
              Watch film
            </span>
          </div>
        </div>
        <div style={{ margin: '6px 18px 0', height: 42, borderRadius: '10px 10px 0 0', background: 'linear-gradient(180deg, #1d1d1f 0%, #34363c 100%)', border: '1px solid rgba(0,0,0,0.12)' }} />
      </div>
    );
  }

  if (kind === 'floating-glass-navbar') {
    const items = ['Work', 'Studio', 'Pricing'];
    return (
      <div className="vs-mk-bp-stage" style={{ background: 'radial-gradient(circle at 50% 0%, rgba(59,130,246,0.28), #0b0d14 68%)', padding: 14, justifyContent: 'flex-start' }}>
        <div className="vs-mk-glass-nav-pill">
          <span style={{ fontWeight: 700, fontSize: 10, color: '#fff' }}>Acme</span>
          <div style={{ display: 'flex', gap: 3 }}>
            {items.map((it, i) => (
              <button
                key={it}
                type="button"
                className={`vs-mk-glass-nav-link ${activeNav === i ? 'active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveNav(i);
                }}
              >
                {it}
              </button>
            ))}
          </div>
          <span style={{ background: accent, color: '#fff', fontSize: 9, fontWeight: 600, padding: '3px 8px', borderRadius: 99 }}>
            Start
          </span>
        </div>
        <div style={{ marginTop: 18, width: '78%', height: 10, borderRadius: 99, background: 'rgba(255,255,255,0.14)' }} />
        <div style={{ marginTop: 7, width: '56%', height: 7, borderRadius: 99, background: 'rgba(255,255,255,0.08)' }} />
        <div style={{ marginTop: 16, width: '100%', flex: 1, borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }} />
      </div>
    );
  }

  if (kind === 'interactive-pricing-matrix') {
    const prices = yearly ? ['$0', '$19', '$49'] : ['$0', '$24', '$64'];
    return (
      <div className="vs-mk-bp-stage" style={{ padding: 11, gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <button
            type="button"
            className="vs-mk-price-toggle"
            onClick={(e) => {
              e.stopPropagation();
              setYearly((v) => !v);
            }}
          >
            <span className={!yearly ? 'active' : ''}>Monthly</span>
            <span className={yearly ? 'active' : ''}>Yearly -20%</span>
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, width: '100%', flex: 1 }}>
          {['Starter', 'Studio', 'Scale'].map((tier, idx) => (
            <div
              key={tier}
              style={{
                borderRadius: 8,
                padding: '8px 7px',
                background: idx === 1 ? 'rgba(59,130,246,0.16)' : 'rgba(255,255,255,0.04)',
                border: `1px solid ${idx === 1 ? 'rgba(59,130,246,0.55)' : 'rgba(255,255,255,0.09)'}`,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ fontSize: 9.5, color: idx === 1 ? '#93c5fd' : '#94a3b8', fontWeight: 600 }}>{tier}</span>
              <strong style={{ fontSize: 14, color: '#f8fafc', fontVariantNumeric: 'tabular-nums' }}>{prices[idx]}</strong>
              <span style={{ height: 4, borderRadius: 99, background: idx === 1 ? accent : 'rgba(255,255,255,0.16)' }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'analytics-dashboard-hero') {
    return (
      <div className="vs-mk-bp-stage" style={{ padding: 11, gap: 7 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, width: '100%' }}>
          {[
            { label: 'Conversion', val: '4.8%', up: true },
            { label: 'Visitors', val: '28.4k', up: true },
            { label: 'Speed', val: '0.4s', up: false },
          ].map((kpi) => (
            <div key={kpi.label} style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 7, padding: '6px 7px' }}>
              <div style={{ fontSize: 8.5, color: '#94a3b8' }}>{kpi.label}</div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#f4f6fa', marginTop: 2 }}>{kpi.val}</div>
            </div>
          ))}
        </div>
        <div style={{ flex: 1, width: '100%', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '8px 10px', display: 'flex', alignItems: 'flex-end', gap: 5 }}>
          {[32, 48, 42, 65, 58, 82, 74, 94, 86, 100].map((v, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: `${v}%`,
                borderRadius: '3px 3px 0 0',
                background: i >= 7 ? accent : 'rgba(148,163,184,0.24)',
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'split-before-after') {
    return (
      <div
        className="vs-mk-bp-stage"
        style={{ position: 'relative', cursor: 'ew-resize', padding: 0 }}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setSplitPos(Math.max(12, Math.min(88, ((e.clientX - r.left) / r.width) * 100)));
        }}
      >
        {/* After (Right / Full) */}
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 75% 25%, rgba(59,130,246,0.34), #0c101b 68%)', padding: 14, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-end' }}>
          <span style={{ fontSize: 9.5, color: '#93c5fd', fontWeight: 600 }}>After: Studio Polish</span>
          <strong style={{ fontSize: 14, color: '#f8fafc', marginTop: 3 }}>Refined Hierarchy</strong>
          <span style={{ marginTop: 6, background: accent, color: '#fff', fontSize: 9, padding: '3px 9px', borderRadius: 99 }}>Launch</span>
        </div>
        {/* Before (Left Clipped) */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            clipPath: `inset(0 ${100 - splitPos}% 0 0)`,
            background: '#1c1f27',
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'flex-start',
          }}
        >
          <span style={{ fontSize: 9.5, color: '#94a3b8' }}>Before: Wireframe</span>
          <strong style={{ fontSize: 13.5, color: '#cbd5e1', marginTop: 3 }}>Plain Prototype</strong>
          <span style={{ marginTop: 6, border: '1px solid #64748b', color: '#cbd5e1', fontSize: 9, padding: '3px 8px', borderRadius: 4 }}>Button</span>
        </div>
        <div className="vs-mk-split-handle" style={{ left: `${splitPos}%` }}>
          <span />
        </div>
      </div>
    );
  }

  if (kind === 'faq-accordion-clean') {
    const faqs = ['Can I apply styles without coding?', 'Does it work with my existing site?'];
    return (
      <div className="vs-mk-bp-stage" style={{ padding: 12, justifyContent: 'center', gap: 6 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: '#f4f6fa', textAlign: 'center', marginBottom: 2 }}>
          Frequently asked
        </div>
        {faqs.map((q, i) => (
          <button
            key={q}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setOpenFaq(openFaq === i ? -1 : i);
            }}
            style={{
              width: '100%',
              textAlign: 'left',
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.09)',
              borderRadius: 7,
              padding: '6px 9px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10, fontWeight: 600, color: '#e2e8f0' }}>
              <span>{q}</span>
              <ChevronDown size={10} style={{ transform: openFaq === i ? 'rotate(180deg)' : 'none' }} />
            </div>
            {openFaq === i && (
              <div style={{ fontSize: 9.5, color: '#94a3b8', marginTop: 4 }}>
                Yes — preview live and send directly to your coding agent.
              </div>
            )}
          </button>
        ))}
      </div>
    );
  }

  if (kind === 'editorial-cta-footer') {
    return (
      <div className="vs-mk-bp-stage" style={{ padding: 11, justifyContent: 'space-between' }}>
        <div style={{ background: 'linear-gradient(135deg, rgba(37,99,235,0.28), rgba(15,23,42,0.9))', border: '1px solid rgba(96,165,250,0.28)', borderRadius: 9, padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 12, color: '#fff' }}>Ready to ship?</div>
            <div style={{ fontSize: 9.5, color: '#cbd5e1' }}>Elevate your prototype today.</div>
          </div>
          <span style={{ background: '#fff', color: '#0f172a', fontSize: 9.5, fontWeight: 700, padding: '4px 10px', borderRadius: 99 }}>
            Start now
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, padding: '6px 4px 2px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          {['Product', 'Design', 'Docs', 'Studio'].map((col) => (
            <div key={col} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: 8.5, fontWeight: 600, color: '#cbd5e1' }}>{col}</span>
              <span style={{ height: 3, width: '70%', borderRadius: 99, background: 'rgba(255,255,255,0.14)' }} />
              <span style={{ height: 3, width: '55%', borderRadius: 99, background: 'rgba(255,255,255,0.1)' }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'generative-ambient-hero') {
    return (
      <div className="vs-mk-bp-stage" style={{ position: 'relative', padding: 0 }}>
        <FlowFieldCanvasDemo variant="flow-field" />
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 16, pointerEvents: 'none', background: 'linear-gradient(90deg, rgba(9,12,20,0.86) 0%, rgba(9,12,20,0.22) 100%)' }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: '#f8fafc', letterSpacing: '-0.02em', maxWidth: 160, lineHeight: 1.15 }}>
            Living generative canvas
          </div>
          <div style={{ fontSize: 9.5, color: '#cbd5e1', marginTop: 4 }}>Subtle motion beneath calm type.</div>
          <span style={{ marginTop: 8, width: 'fit-content', background: accent, color: '#fff', fontSize: 9, fontWeight: 600, padding: '3px 10px', borderRadius: 99 }}>
            Explore work
          </span>
        </div>
      </div>
    );
  }

  return <BentoGridDemo accent={accent} />;
};

/* ============================================================
   MAIN EXPORTED COMPONENT: <InteractiveDemoPreview />
   ============================================================ */
export const InteractiveDemoPreview: React.FC<InteractiveDemoPreviewProps> = ({
  demoType,
  title,
  accent = '#3b82f6',
  height = 168,
}) => {
  const resolved = inferDemoType(title, undefined, demoType);

  const renderContent = () => {
    switch (resolved) {
      case 'spotlight-card':
      case 'magic-card':
        return <SpotlightCardDemo title={title} accent={accent} />;
      case 'tilted-card':
        return <TiltedCardDemo title={title} accent={accent} />;
      case 'shimmer-button':
        return <ShimmerButtonDemo accent={accent} />;
      case 'border-beam':
        return <BorderBeamDemo title={title} accent={accent} />;
      case 'dock':
        return <DockDemo />;
      case 'marquee':
      case 'logo-testimonial-marquee':
        return <MarqueeDemo />;
      case 'bento-grid':
      case 'bento-feature-showcase':
        return <BentoGridDemo accent={accent} />;
      case 'flow-field':
      case 'flow-field-canvas':
        return <FlowFieldCanvasDemo variant="flow-field" />;
      case 'particles':
        return <FlowFieldCanvasDemo variant="particles" />;
      case 'liquid-chrome':
        return <FlowFieldCanvasDemo variant="liquid-chrome" />;
      case 'globe':
        return <FlowFieldCanvasDemo variant="globe" />;
      case 'aurora':
      case 'aurora-mesh-dark':
      case 'deep-nebula-glow':
        return (
          <div className="vs-mk-aurora-stage">
            <div className="vs-mk-aurora-blob a" />
            <div className="vs-mk-aurora-blob b" />
            <div className="vs-mk-aurora-glass">
              <Sparkles size={13} color="#93c5fd" />
              <span>{title.slice(0, 26)}</span>
            </div>
          </div>
        );
      case 'beams':
      case 'spotlight-stage':
        return (
          <div className="vs-mk-beams-stage">
            <div className="vs-mk-beam-ray r1" />
            <div className="vs-mk-beam-ray r2" />
            <div className="vs-mk-beam-ray r3" />
            <div style={{ position: 'relative', zIndex: 2, textAlign: 'center' }}>
              <div style={{ fontWeight: 700, fontSize: 13.5, color: '#f8fafc', letterSpacing: '-0.02em' }}>
                Studio Illumination
              </div>
              <div style={{ fontSize: 10, color: 'rgba(244,246,250,0.6)', marginTop: 2 }}>
                Volumetric overhead light rays
              </div>
            </div>
          </div>
        );
      case 'film-grain':
      case 'film-grain-noise':
        return (
          <div className="vs-mk-grain-stage">
            <div className="vs-mk-grain-overlay" />
            <div style={{ position: 'relative', zIndex: 2, textAlign: 'center' }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: '#f4f6fa', letterSpacing: '-0.02em' }}>
                Tactile Film Grain
              </div>
              <div style={{ fontSize: 10.5, color: 'rgba(244,246,250,0.62)', marginTop: 3 }}>
                Adds organic analog warmth over flat surfaces
              </div>
            </div>
          </div>
        );
      case 'architectural-grid':
        return (
          <div className="vs-mk-grid-stage">
            <div className="vs-mk-grid-badge">
              <Cpu size={12} color="#60a5fa" />
              <span>24px Precision Grid</span>
            </div>
          </div>
        );
      case 'apple-pearl':
      case 'apple-pearl-light':
        return (
          <div className="vs-mk-pearl-stage">
            <div style={{ fontWeight: 700, fontSize: 14.5, color: '#1d1d1f', letterSpacing: '-0.025em' }}>
              Cupertino Pearl
            </div>
            <div style={{ fontSize: 10.5, color: '#6e6e73', marginTop: 2 }}>#f5f5f7 soft gallery canvas</div>
            <span style={{ marginTop: 10, background: '#0071e3', color: '#fff', fontSize: 10, fontWeight: 600, padding: '4px 12px', borderRadius: 99 }}>
              Learn more
            </span>
          </div>
        );
      case 'warm-paper':
      case 'warm-editorial-paper':
        return (
          <div className="vs-mk-paper-stage">
            <div style={{ fontWeight: 700, fontSize: 15, color: '#1c1917', letterSpacing: '-0.02em' }}>
              Editorial Paper
            </div>
            <div style={{ fontSize: 10.5, color: '#57534e', marginTop: 3 }}>Warm linen tone with deep ink contrast</div>
          </div>
        );
      case 'split-text':
      case 'blur-text':
      case 'shiny-text':
      case 'decrypted-text':
      case 'glitch-text':
        return <AnimatedTextDemo mode={resolved} />;
      case 'number-flow':
        return <NumberFlowDemo accent={accent} />;
      case 'sonner-toast':
        return <SonnerToastDemo />;
      case 'vaul-drawer':
        return <VaulDrawerDemo />;
      case 'cmdk-menu':
        return <CmdkDemo />;
      case 'animated-beam':
        return <AnimatedBeamDemo accent={accent} />;
      case 'accordion':
      case 'tabs':
      case 'dialog':
      case 'button':
      case 'card':
      case 'switch':
      case 'slider':
      case 'device-mockup':
        return <FoundationWidgetDemo kind={resolved} accent={accent} />;
      case 'apple-product-hero':
      case 'floating-glass-navbar':
      case 'interactive-pricing-matrix':
      case 'analytics-dashboard-hero':
      case 'split-before-after':
      case 'faq-accordion-clean':
      case 'editorial-cta-footer':
      case 'generative-ambient-hero':
        return <BlueprintDemo kind={resolved} accent={accent} />;
      default:
        return <SpotlightCardDemo title={title} accent={accent} />;
    }
  };

  return (
    <div className="vs-mk-demo-stage" style={{ height }}>
      {renderContent()}
    </div>
  );
};

/* ============================================================
   HERO LIVE INTERACTIVE MINI-STAGE
   (Apple Liquid Glass + Cursor Spotlight + Live Flow Field)
   ============================================================ */
export const HeroShowcaseStage: React.FC<{
  onTryApple: () => void;
  onExploreDemos: () => void;
}> = ({ onTryApple, onExploreDemos }) => {
  const [mode, setMode] = useState<'glass' | 'flow' | 'tilt'>('glass');
  const [cursor, setCursor] = useState({ x: 58, y: 38, rx: 0, ry: 0, active: false });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mouseRef = useRef({ x: 0.55, y: 0.45, active: false });

  const drawHeroField = useMemo(() => {
    return (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      mouse: { x: number; y: number; active: boolean },
    ) => {
      ctx.fillStyle = '#090b12';
      ctx.fillRect(0, 0, w, h);

      // Soft ambient studio glow
      const gx = (mouse.active ? mouse.x : 0.52 + Math.sin(t * 0.4) * 0.14) * w;
      const gy = (mouse.active ? mouse.y : 0.42 + Math.cos(t * 0.3) * 0.1) * h;
      const rad = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.max(w, h) * 0.65);
      rad.addColorStop(0, mode === 'flow' ? 'rgba(56, 189, 248, 0.34)' : 'rgba(59, 130, 246, 0.32)');
      rad.addColorStop(0.55, 'rgba(30, 58, 138, 0.12)');
      rad.addColorStop(1, 'transparent');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);

      // Flowing studio ribbons
      const lines = mode === 'flow' ? 12 : 7;
      for (let i = 0; i < lines; i++) {
        ctx.beginPath();
        const yBase = ((i + 0.6) / lines) * h;
        for (let x = 0; x <= w; x += 10) {
          const nx = x / w;
          const dx = nx - mouse.x;
          const dy = yBase / h - mouse.y;
          const dist = Math.hypot(dx, dy);
          const deflect = mouse.active && dist < 0.38 ? (0.38 - dist) * 38 * (dy >= 0 ? 1 : -1) : 0;
          const y = yBase + Math.sin(nx * 4.5 + t * 0.9 + i * 0.6) * 14 + deflect;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(96, 165, 250, 0.35)' : 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = i % 3 === 0 ? 1.4 : 0.9;
        ctx.stroke();
      }
    };
  }, [mode]);

  useCanvasAnimation(canvasRef, drawHeroField, mouseRef);

  return (
    <div
      className="vs-mk-hero-stage"
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width;
        const ny = (e.clientY - r.top) / r.height;
        mouseRef.current = { x: nx, y: ny, active: true };
        setCursor({
          x: nx * 100,
          y: ny * 100,
          rx: (0.5 - ny) * (mode === 'tilt' ? 18 : 7),
          ry: (nx - 0.5) * (mode === 'tilt' ? 20 : 8),
          active: true,
        });
      }}
      onMouseLeave={() => {
        mouseRef.current.active = false;
        setCursor({ x: 58, y: 38, rx: 0, ry: 0, active: false });
      }}
    >
      <canvas ref={canvasRef} className="vs-mk-canvas" />

      {/* Live floating Apple Liquid Glass card */}
      <div className="vs-mk-hero-card-wrap">
        <div
          className="vs-mk-hero-glass-card"
          style={{
            transform: `perspective(720px) rotateX(${cursor.rx}deg) rotateY(${cursor.ry}deg)`,
            background:
              mode === 'glass'
                ? `radial-gradient(200px circle at ${cursor.x}% ${cursor.y}%, rgba(255,255,255,0.22), rgba(255,255,255,0.06) 65%)`
                : mode === 'tilt'
                  ? `radial-gradient(180px circle at ${cursor.x}% ${cursor.y}%, rgba(59,130,246,0.34), rgba(15,18,28,0.86) 68%)`
                  : 'rgba(12, 16, 28, 0.56)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="vs-mk-hero-dot-icon">
                <Globe size={13} />
              </span>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#ffffff' }}>Live Studio Stage</div>
                <div style={{ fontSize: 11, color: 'rgba(244,246,250,0.68)' }}>
                  {mode === 'glass'
                    ? 'Apple Liquid Glass + Spotlight'
                    : mode === 'flow'
                      ? 'Algorithmic Canvas Flow Field'
                      : '3D Perspective Specular Tilt'}
                </div>
              </div>
            </div>
            <span className="vs-mk-live-pill">
              <span className="vs-mk-live-dot" /> Live
            </span>
          </div>

          <div className="vs-mk-hero-mini-metrics">
            <div>
              <span>Design systems</span>
              <strong>84</strong>
            </div>
            <div>
              <span>Live fonts</span>
              <strong>2,193</strong>
            </div>
            <div>
              <span>Vector icons</span>
              <strong>200k+</strong>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button
              type="button"
              className="vs-mk-hero-card-cta"
              onClick={onTryApple}
            >
              Preview Apple Style
            </button>
            <button
              type="button"
              className="vs-mk-hero-card-ghost"
              onClick={onExploreDemos}
            >
              <MousePointerClick size={12} /> Test demos
            </button>
          </div>
        </div>
      </div>

      {/* Stage Mode Switcher */}
      <div className="vs-mk-hero-stage-bar">
        <div className="vs-mk-hero-mode-pills">
          {[
            { id: 'glass', label: 'Liquid Glass' },
            { id: 'flow', label: 'Flow Field' },
            { id: 'tilt', label: '3D Spotlight' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              className={`vs-mk-hero-mode-btn ${mode === m.id ? 'active' : ''}`}
              onClick={() => setMode(m.id as 'glass' | 'flow' | 'tilt')}
            >
              {m.label}
            </button>
          ))}
        </div>
        <span className="vs-mk-hero-cursor-note">Move cursor over stage</span>
      </div>
    </div>
  );
};
