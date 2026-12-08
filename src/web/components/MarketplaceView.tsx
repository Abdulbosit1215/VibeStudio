import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Blocks,
  BookOpen,
  Boxes,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  MessageSquareText,
  Moon,
  Palette,
  Play,
  Search,
  Send,
  Shapes,
  Sparkles,
  Sun,
  Terminal,
  Type,
  Volume2,
  Wand2,
  Briefcase,
  Library,
} from 'lucide-react';
import { useStoreCatalog } from '../lib/store-api';
import {
  AiSkillsView,
  BackgroundGallery,
  BrandStudio,
  LibraryView,
  PromptLibrary,
  SchemeGallery,
  SpecGallery,
  InspirationList,
  type StoreActions,
} from './store/StoreViews';
import { SiteCopyPanel } from './store/SiteCopyPanel';
import { AppTemplates } from './store/AppTemplates';
import { ResearchCatalog } from './store/ResearchCatalog';
import { ColorPickerTrigger } from './ColorPickerPopover';
import {
  InteractiveDemoPreview,
  inferDemoType,
} from './InteractiveDemoPreview';
import { BlueprintColorBar } from './store/BlueprintColor';
import { useBlueprintColor, withBlueprintColor } from '../lib/blueprintColor';

/* ============================================================
   DATA INTERFACES (Existing /api/market/* + New store-extras.ts)
   ============================================================ */
interface BrandSystem {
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

interface FontsourceItem {
  id: string;
  family: string;
  category: string;
  variable: boolean;
  weights: number[];
  version: string;
  cdnCssUrl: string;
  npmPackage: string;
}

interface TweakcnTheme {
  id: string;
  title: string;
  description: string;
  fontSans: string;
  fontMono: string;
  radius: string;
  light: Record<string, string>;
  dark: Record<string, string>;
}

interface IconifyResult {
  id: string;
  prefix: string;
  name: string;
  svgUrl: string;
}

interface RegistryComponent {
  id: string;
  title: string;
  description: string;
  store: 'react-bits' | 'shadcn' | 'magic-ui' | 'uiverse';
  category: string;
  installCommand: string;
  docsUrl: string;
  dependencies: string[];
}

interface LiveCssEffect {
  id: string;
  name: string;
  category: string;
  description: string;
  previewStyle: Record<string, string>;
  applyStyles: Record<string, string>;
  cssSnippet: string;
}

interface ExternalStore {
  id: string;
  name: string;
  category: string;
  description: string;
  url: string;
  highlight: string;
}

interface StorePromptItem {
  id: string;
  title: string;
  category: string;
  badge: 'Quick Win' | 'Studio Upgrade' | 'Agency Level' | string;
  summary: string;
  prompt: string;
  bestFor?: string;
  tags?: string[];
}

interface DesignSkillItem {
  id: string;
  name: string;
  author: string;
  category: string;
  summary: string;
  repoUrl: string;
  installHint?: string;
  agentPlaybook?: string;
  tags?: string[];
}

interface SpecialistLibraryItem {
  id: string;
  name: string;
  tier: 'Foundation' | 'Specialist' | 'Design Standout' | string;
  demoType: string;
  tagline: string;
  description: string;
  installCommand: string;
  url: string;
}

interface SectionBlueprintItem {
  id: string;
  name: string;
  category: string;
  demoType: string;
  description: string;
  promptSpec: string;
  tags?: string[];
}

interface GenerativeBackgroundItem {
  id: string;
  name: string;
  kind: 'shader' | 'texture' | 'gradient' | 'canvas' | string;
  demoType: string;
  description: string;
  previewStyle?: Record<string, string>;
  siteCssText: string;
}

interface MicroAudioPreset {
  id: string;
  name: string;
  category?: string;
  description: string;
  durationMs?: number;
  snippet?: string;
  codeSnippet?: string;
  jsSnippet?: string;
  synth?: {
    masterGain?: number;
    steps?: Array<{
      wave: 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise';
      startFreq: number;
      endFreq?: number;
      delaySec: number;
      durationSec: number;
      gain: number;
      filterType?: BiquadFilterType;
      filterStartFreq?: number;
      filterEndFreq?: number;
      filterQ?: number;
    }>;
    waveform?: OscillatorType;
    type?: OscillatorType;
    startFreq?: number;
    endFreq?: number;
    frequency?: number;
    duration?: number;
    durationMs?: number;
    gain?: number;
    noise?: boolean;
    notes?: number[];
  };
}

type MarketTab =
  | 'discover'
  | 'brands'
  | 'components'
  | 'blueprints'
  | 'prompts'
  | 'skills'
  | 'fonts'
  | 'themes'
  | 'icons'
  | 'backgrounds'
  | 'effects'
  | 'stores'
  | 'crm'
  | 'catalog'
  | 'library';

export interface MarketplaceViewProps {
  onPreviewBrandLive: (brand: any) => void;
  onPreviewThemeLive: (theme: any, mode: 'light' | 'dark') => void;
  onPreviewFontLive: (font: any) => void;
  onApplyEffectLive: (effect: any) => void;
  onPreviewBackgroundLive?: (bg: { name: string; siteCssText: string; description: string }) => void;
  /** Live-preview arbitrary site CSS from the store catalog (brands, schemes, backgrounds). */
  onPreviewCssLive?: (label: string, cssText: string, agentPromptNote: string) => void;
  /** Switch the editor to a folder (used to edit a copied site). */
  onOpenFolderInEditor?: (folder: string) => void;
  onRunPromptInAi?: (promptText: string, title: string) => void;
  onOpenAiImageStudio?: (initialPrompt?: string) => void;
  onSendUpgradeToAgent: (payload: {
    title: string;
    note: string;
    category: 'design' | 'layout' | 'copy' | 'other';
  }) => Promise<void>;
  onToast: (msg: string) => void;
}

/* ============================================================
   RESILIENT FALLBACKS (shown seamlessly if extras API not mounted yet)
   ============================================================ */
const FALLBACK_SPECIALISTS: SpecialistLibraryItem[] = [
  {
    id: 'sonner',
    name: 'Sonner',
    tier: 'Specialist',
    demoType: 'sonner-toast',
    tagline: 'Opinionated stacked toast notifications',
    description: 'Smooth spring stacking, swipe-to-dismiss, promise loading states, and zero boilerplate.',
    installCommand: 'npm install sonner',
    url: 'https://sonner.emilkowal.ski',
  },
  {
    id: 'vaul',
    name: 'Vaul',
    tier: 'Specialist',
    demoType: 'vaul-drawer',
    tagline: 'Native-feeling mobile swipe drawers',
    description: 'Accessible bottom sheets with momentum physics, snap points, and background scaling.',
    installCommand: 'npm install vaul',
    url: 'https://vaul.emilkowal.ski',
  },
  {
    id: 'cmdk',
    name: 'cmdk',
    tier: 'Specialist',
    demoType: 'cmdk-menu',
    tagline: 'Fast composable command menu',
    description: 'Instant fuzzy filtering, keyboard navigation, and sub-pages used by Linear, Vercel, and Raycast.',
    installCommand: 'npm install cmdk',
    url: 'https://cmdk.paco.me',
  },
  {
    id: 'number-flow',
    name: 'NumberFlow',
    tier: 'Specialist',
    demoType: 'number-flow',
    tagline: 'Silky rolling numeric transitions',
    description: 'Spring-interpolated currency, KPI, and pricing counters that animate digit by digit.',
    installCommand: 'npm install @number-flow/react',
    url: 'https://number-flow.barvian.me',
  },
  {
    id: 'react-bits',
    name: 'React Bits',
    tier: 'Design Standout',
    demoType: 'spotlight-card',
    tagline: '130+ animated React interactions & shaders',
    description: 'Text reveals, WebGL backdrops, spotlight cards, and kinetic micro-interactions.',
    installCommand: 'npx shadcn@latest add "https://reactbits.dev/r/SpotlightCard-TS-TW.json"',
    url: 'https://reactbits.dev',
  },
  {
    id: 'magic-ui',
    name: 'Magic UI',
    tier: 'Design Standout',
    demoType: 'border-beam',
    tagline: 'Design-engineer landing blocks',
    description: 'Border beams, animated flow connectors, macOS docks, bento grids, and shimmer CTAs.',
    installCommand: 'npx shadcn@latest add "https://magicui.design/r/border-beam"',
    url: 'https://magicui.design',
  },
  {
    id: 'shadcn-ui',
    name: 'shadcn/ui',
    tier: 'Foundation',
    demoType: 'tabs',
    tagline: 'Owned, accessible UI foundations',
    description: 'Copy-owned primitives styled cleanly for the calm 90% of every interface.',
    installCommand: 'npx shadcn@latest init',
    url: 'https://ui.shadcn.com',
  },
  {
    id: 'base-ui',
    name: 'Base UI',
    tier: 'Foundation',
    demoType: 'switch',
    tagline: 'Unstyled accessible components from MUI & Radix creators',
    description: 'Rock-solid keyboard and screen-reader behavior with total styling freedom.',
    installCommand: 'npm install @base-ui-components/react',
    url: 'https://base-ui.com',
  },
];

const FALLBACK_AUDIO: MicroAudioPreset[] = [
  {
    id: 'tactile-click',
    name: 'Tactile Studio Click',
    category: 'Controls',
    description: 'Crisp 28ms mechanical micro-click for primary buttons and toggles.',
    durationMs: 32,
  },
  {
    id: 'soft-glass-pop',
    name: 'Soft Glass Pop',
    category: 'Feedback',
    description: 'Warm rising sine pop for opening drawers, menus, and popovers.',
    durationMs: 95,
  },
  {
    id: 'success-chime',
    name: 'Studio Success Chime',
    category: 'Confirmation',
    description: 'Clean two-note harmonic fifth confirming saves and publishes.',
    durationMs: 260,
  },
  {
    id: 'hover-tick',
    name: 'Subtle Hover Tick',
    category: 'Micro-Interaction',
    description: 'Whisper-quiet high-frequency tick for dock magnification and sliders.',
    durationMs: 18,
  },
  {
    id: 'whoosh-transition',
    name: 'Airy Whoosh Transition',
    category: 'Film & Motion',
    description: 'Filtered noise sweep ideal for modal reveals and video cuts.',
    durationMs: 240,
  },
  {
    id: 'notification-ping',
    name: 'Calm Notification Ping',
    category: 'Alerts',
    description: 'Gentle crystalline bell tailored for Sonner toast notifications.',
    durationMs: 220,
  },
];

/* ============================================================
   WEB AUDIO SYNTHESIZER (Zero-Dependency Live Preview)
   ============================================================ */
function buildWebAudioSnippet(preset: MicroAudioPreset): string {
  if (preset.snippet) return preset.snippet;
  if (preset.codeSnippet) return preset.codeSnippet;
  if (preset.jsSnippet) return preset.jsSnippet;
  const f1 = preset.synth?.startFreq || preset.synth?.frequency || 520;
  const f2 = preset.synth?.endFreq || Math.round(f1 * 1.4);
  const dur = ((preset.synth?.durationMs || preset.durationMs || 85) / 1000).toFixed(3);
  const wave = preset.synth?.waveform || preset.synth?.type || 'sine';
  return `export function play${preset.id.replace(/[^a-zA-Z0-9]+(.)/g, (_, c) => c.toUpperCase()).replace(/^./, (c) => c.toUpperCase())}() {\n  const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();\n  const osc = ctx.createOscillator();\n  const gain = ctx.createGain();\n  osc.type = '${wave}';\n  osc.frequency.setValueAtTime(${f1}, ctx.currentTime);\n  osc.frequency.exponentialRampToValueAtTime(${f2}, ctx.currentTime + ${dur});\n  gain.gain.setValueAtTime(0.14, ctx.currentTime);\n  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + ${dur});\n  osc.connect(gain).connect(ctx.destination);\n  osc.start();\n  osc.stop(ctx.currentTime + ${dur});\n}`;
}

function playSynthAudio(ctx: AudioContext, preset: MicroAudioPreset) {
  const now = ctx.currentTime;
  const id = `${preset.id} ${preset.name}`.toLowerCase();
  const s = preset.synth;

  // Multi-step studio synth recipe from store-extras.ts
  if (s?.steps && s.steps.length > 0) {
    const master = ctx.createGain();
    master.gain.value = s.masterGain ?? 0.25;
    master.connect(ctx.destination);

    for (const step of s.steps) {
      const t0 = now + (step.delaySec || 0);
      const dur = Math.max(0.012, step.durationSec || 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(Math.max(0.01, step.gain), t0 + Math.min(0.012, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      let outNode: AudioNode = g;
      if (step.filterType) {
        const filter = ctx.createBiquadFilter();
        filter.type = step.filterType;
        filter.frequency.setValueAtTime(step.filterStartFreq || step.startFreq || 1200, t0);
        if (step.filterEndFreq) {
          filter.frequency.exponentialRampToValueAtTime(Math.max(20, step.filterEndFreq), t0 + dur);
        }
        if (step.filterQ) filter.Q.value = step.filterQ;
        filter.connect(g);
        outNode = filter;
      }
      g.connect(master);

      if (step.wave === 'noise') {
        const len = Math.max(64, Math.floor(ctx.sampleRate * dur));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(outNode);
        src.start(t0);
        src.stop(t0 + dur + 0.02);
      } else {
        const osc = ctx.createOscillator();
        osc.type = step.wave;
        osc.frequency.setValueAtTime(Math.max(20, step.startFreq || 440), t0);
        if (step.endFreq) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, step.endFreq), t0 + dur);
        }
        osc.connect(outNode);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      }
    }
    return;
  }

  // Filtered noise whoosh
  if (s?.noise || id.includes('whoosh') || id.includes('sweep')) {
    const dur = (s?.durationMs || preset.durationMs || 240) / 1000;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + dur * 0.45);
    filter.frequency.exponentialRampToValueAtTime(420, now + dur);
    filter.Q.value = 1.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + dur * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + dur);
    return;
  }

  // Multi-note chime
  if (s?.notes?.length || id.includes('chime') || id.includes('success')) {
    const notes = s?.notes?.length ? s.notes : [587.33, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + i * 0.085;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.14, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.25);
    });
    return;
  }

  // Sub-drop
  if (id.includes('sub') || id.includes('drop') || id.includes('bass')) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
    return;
  }

  // Ping / notification
  if (id.includes('ping') || id.includes('notif')) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046.5, now);
    osc.frequency.exponentialRampToValueAtTime(1318.5, now + 0.06);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
    return;
  }

  // Pop
  if (id.includes('pop') || id.includes('glass')) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.085);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
    return;
  }

  // Click / tick / typewriter / parameterized fallback
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const isTick = id.includes('tick') || id.includes('hover') || id.includes('type');
  const startFreq = s?.startFreq || s?.frequency || (isTick ? 1400 : 640);
  const endFreq = s?.endFreq || (isTick ? 920 : 180);
  const durSec = s?.duration || (s?.durationMs || preset.durationMs || (isTick ? 24 : 38)) / 1000;
  osc.type = s?.waveform || s?.type || (isTick ? 'triangle' : 'sine');
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durSec);
  gain.gain.setValueAtTime(s?.gain || (isTick ? 0.09 : 0.16), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durSec);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durSec + 0.01);
}

/* ============================================================
   MINIATURE BROWSER BRAND PREVIEW CARD
   ============================================================ */
const BrandBrowserPreview: React.FC<{ brand: BrandSystem }> = ({ brand }) => {
  const swatches = Array.from(new Set(Object.values(brand.colors || {}))).slice(0, 5);
  const borderCol = brand.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.1)';
  const subtleBg = brand.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)';
  return (
    <div
      className="vs-mk-brand-stage"
      style={{
        background: brand.canvasColor,
        color: brand.textColor,
        fontFamily: brand.fontFamily,
      }}
    >
      {/* Miniature browser bar */}
      <div className="vs-mk-browser-chrome" style={{ borderBottomColor: borderCol }}>
        <div style={{ display: 'flex', gap: 4 }}>
          <span style={{ width: 6, height: 6, borderRadius: 99, background: borderCol }} />
          <span style={{ width: 6, height: 6, borderRadius: 99, background: borderCol }} />
          <span style={{ width: 6, height: 6, borderRadius: 99, background: borderCol }} />
        </div>
        <span style={{ fontSize: 9.5, opacity: 0.55, fontWeight: 500 }}>{brand.id}</span>
        <span
          style={{
            background: brand.primaryColor,
            color: '#ffffff',
            fontSize: 8.5,
            fontWeight: 600,
            padding: '2px 7px',
            borderRadius: 99,
          }}
        >
          Start
        </span>
      </div>

      {/* Miniature hero + card composition */}
      <div style={{ padding: '12px 14px 10px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, letterSpacing: '-0.025em', lineHeight: 1.15 }}>
            {brand.name}
          </div>
          <div style={{ fontSize: 10, opacity: 0.68, marginTop: 3 }}>
            {brand.fontFamily.split(',')[0].replace(/["']/g, '')}
          </div>
        </div>

        <div
          style={{
            background: brand.surfaceColor !== brand.canvasColor ? brand.surfaceColor : subtleBg,
            border: `1px solid ${borderCol}`,
            borderRadius: 8,
            padding: '8px 10px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', gap: 5 }}>
            {swatches.map((hex) => (
              <span
                key={hex}
                title={hex}
                style={{
                  width: 15,
                  height: 15,
                  borderRadius: 4,
                  background: hex,
                  border: `1px solid ${borderCol}`,
                }}
              />
            ))}
          </div>
          <span
            style={{
              background: brand.primaryColor,
              color: '#ffffff',
              padding: '3px 9px',
              borderRadius: 99,
              fontSize: 9.5,
              fontWeight: 600,
            }}
          >
            Action
          </span>
        </div>
      </div>
    </div>
  );
};

/* ============================================================
   HELPER: SAFE JSON LIST FETCHER
   ============================================================ */
async function fetchList<T>(url: string): Promise<{ items: T[]; total?: number }> {
  try {
    const res = await fetch(url);
    if (!res.ok) return { items: [] };
    const data = await res.json();
    if (Array.isArray(data)) return { items: data as T[], total: data.length };
    return {
      items: Array.isArray(data?.items) ? (data.items as T[]) : [],
      total: typeof data?.total === 'number' ? data.total : undefined,
    };
  } catch {
    return { items: [] };
  }
}

/* ============================================================
   MAIN REDESIGNED UPGRADE STORE COMPONENT
   ============================================================ */
export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  onPreviewBrandLive,
  onPreviewThemeLive,
  onPreviewFontLive,
  onApplyEffectLive,
  onPreviewBackgroundLive,
  onPreviewCssLive,
  onOpenFolderInEditor,
  onRunPromptInAi,
  onOpenAiImageStudio,
  onSendUpgradeToAgent,
  onToast,
}) => {
  const [tab, setTab] = useState<MarketTab>('discover');
  const store = useStoreCatalog(onToast);
  const storeActions: StoreActions = {
    store,
    onToast,
    onPreviewCss: (label, cssText, agentNote) => {
      if (onPreviewCssLive) onPreviewCssLive(label, cssText, agentNote);
      else onPreviewBackgroundLive?.({ name: label, siteCssText: cssText, description: agentNote });
    },
    onSendToAgent: (title, note) => {
      void onSendUpgradeToAgent({ title, note, category: 'design' }).catch(() => onToast('Could not reach the agent'));
    },
    onRunPrompt: onRunPromptInAi,
  };
  const [query, setQuery] = useState('');

  // Existing catalogs
  const [brands, setBrands] = useState<BrandSystem[]>([]);
  const [brandFilter, setBrandFilter] = useState<'all' | 'light' | 'dark' | 'featured'>('all');
  const [loadingBrands, setLoadingBrands] = useState(false);

  const [themes, setThemes] = useState<TweakcnTheme[]>([]);
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');
  const [loadingThemes, setLoadingThemes] = useState(false);

  const [fonts, setFonts] = useState<FontsourceItem[]>([]);
  const [fontsTotal, setFontsTotal] = useState(0);
  const [fontCategory, setFontCategory] = useState('all');
  const [fontPreviewSample, setFontPreviewSample] = useState('Craft websites that feel unmistakable.');
  const [loadingFonts, setLoadingFonts] = useState(false);

  const [icons, setIcons] = useState<IconifyResult[]>([]);
  const [iconQuery, setIconQuery] = useState('');
  const [iconPrefix, setIconPrefix] = useState('solar');
  const [iconColor, setIconColor] = useState('#a1a1aa');
  const [loadingIcons, setLoadingIcons] = useState(false);

  const [components, setComponents] = useState<RegistryComponent[]>([]);
  const [compFilter, setCompFilter] = useState<'all' | 'specialists' | 'standout' | 'foundations' | 'react-bits' | 'magic-ui' | 'shadcn'>('all');
  const [loadingComps, setLoadingComps] = useState(false);

  const [effects, setEffects] = useState<LiveCssEffect[]>([]);
  const [stores, setStores] = useState<ExternalStore[]>([]);

  // New store-extras.ts catalogs
  const [prompts, setPrompts] = useState<StorePromptItem[]>([]);
  const [promptCategory, setPromptCategory] = useState('all');
  const [expandedPromptId, setExpandedPromptId] = useState<string | null>(null);
  const [loadingPrompts, setLoadingPrompts] = useState(false);

  const [skills, setSkills] = useState<DesignSkillItem[]>([]);
  const [expandedSkillId, setExpandedSkillId] = useState<string | null>(null);
  const [loadingSkills, setLoadingSkills] = useState(false);

  const [specialists, setSpecialists] = useState<SpecialistLibraryItem[]>([]);
  const [blueprints, setBlueprints] = useState<SectionBlueprintItem[]>([]);
  const [bpColor, setBpColor] = useBlueprintColor();
  const [backgrounds, setBackgrounds] = useState<GenerativeBackgroundItem[]>([]);
  const [audioPresets, setAudioPresets] = useState<MicroAudioPreset[]>([]);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = useCallback(
    (id: string, text: string, label: string) => {
      navigator.clipboard.writeText(text);
      setCopiedId(id);
      onToast(`Copied ${label}`);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    },
    [onToast],
  );

  // Preload Discover highlights once
  useEffect(() => {
    fetchList<BrandSystem>('/api/market/brands').then((d) => {
      if (d.items.length) setBrands(d.items);
    });
    fetchList<SpecialistLibraryItem>('/api/market/specialists').then((d) => {
      setSpecialists(d.items.length ? d.items : FALLBACK_SPECIALISTS);
    });
    fetchList<SectionBlueprintItem>('/api/market/blueprints').then((d) => {
      if (d.items.length) setBlueprints(d.items);
    });
    fetchList<StorePromptItem>('/api/market/prompts').then((d) => {
      if (d.items.length) setPrompts(d.items);
    });
  }, []);

  // Load Brands on search
  useEffect(() => {
    if (tab !== 'brands') return;
    setLoadingBrands(true);
    fetchList<BrandSystem>(`/api/market/brands?q=${encodeURIComponent(query)}`)
      .then((d) => setBrands(d.items))
      .finally(() => setLoadingBrands(false));
  }, [tab, query]);

  // Load Themes
  useEffect(() => {
    if (tab !== 'themes') return;
    setLoadingThemes(true);
    fetchList<TweakcnTheme>(`/api/market/themes?q=${encodeURIComponent(query)}`)
      .then((d) => setThemes(d.items))
      .finally(() => setLoadingThemes(false));
  }, [tab, query]);

  // Load Fonts
  useEffect(() => {
    if (tab !== 'fonts') return;
    const t = setTimeout(() => {
      setLoadingFonts(true);
      fetchList<FontsourceItem>(
        `/api/market/fonts?q=${encodeURIComponent(query)}&category=${encodeURIComponent(fontCategory)}&limit=32`,
      )
        .then((d) => {
          setFonts(d.items);
          setFontsTotal(d.total || d.items.length);
        })
        .finally(() => setLoadingFonts(false));
    }, 160);
    return () => clearTimeout(t);
  }, [tab, query, fontCategory]);

  // Inject real Fontsource stylesheets for visible font specimens
  useEffect(() => {
    if (tab !== 'fonts') return;
    for (const f of fonts.slice(0, 24)) {
      const id = `vs-market-font-${f.id}`;
      if (!document.getElementById(id)) {
        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = f.cdnCssUrl;
        document.head.appendChild(link);
      }
    }
  }, [tab, fonts]);

  // Load Icons
  useEffect(() => {
    if (tab !== 'icons') return;
    const q = iconQuery.trim();
    if (!q) {
      // Nothing is shown until the user searches.
      setIcons([]);
      setLoadingIcons(false);
      return;
    }
    const t = setTimeout(() => {
      setLoadingIcons(true);
      fetchList<IconifyResult>(
        `/api/market/icons?q=${encodeURIComponent(q)}&prefix=${encodeURIComponent(iconPrefix)}&limit=48`,
      )
        .then((d) => setIcons(d.items))
        .finally(() => setLoadingIcons(false));
    }, 200);
    return () => clearTimeout(t);
  }, [tab, iconQuery, iconPrefix]);

  // Load Components + Specialists
  useEffect(() => {
    if (tab !== 'components') return;
    setLoadingComps(true);
    const storeParam =
      compFilter === 'react-bits' || compFilter === 'magic-ui' || compFilter === 'shadcn'
        ? compFilter
        : 'all';
    fetchList<RegistryComponent>(
      `/api/market/components?q=${encodeURIComponent(query)}&store=${encodeURIComponent(storeParam)}`,
    )
      .then((d) => setComponents(d.items))
      .finally(() => setLoadingComps(false));
  }, [tab, query, compFilter]);

  // Load Prompts
  useEffect(() => {
    if (tab !== 'prompts') return;
    setLoadingPrompts(true);
    const catParam = promptCategory === 'all' ? '' : promptCategory;
    fetchList<StorePromptItem>(
      `/api/market/prompts?q=${encodeURIComponent(query)}&category=${encodeURIComponent(catParam)}`,
    )
      .then((d) => setPrompts(d.items))
      .finally(() => setLoadingPrompts(false));
  }, [tab, query, promptCategory]);

  // Load Design Skills
  useEffect(() => {
    if (tab !== 'skills') return;
    setLoadingSkills(true);
    fetchList<DesignSkillItem>(`/api/market/skills?q=${encodeURIComponent(query)}`)
      .then((d) => setSkills(d.items))
      .finally(() => setLoadingSkills(false));
  }, [tab, query]);

  // Load Blueprints, Backgrounds, Effects, Audio, Stores on demand
  useEffect(() => {
    if (tab === 'blueprints' && blueprints.length === 0) {
      fetchList<SectionBlueprintItem>('/api/market/blueprints').then((d) => setBlueprints(d.items));
    } else if (tab === 'backgrounds' && backgrounds.length === 0) {
      fetchList<GenerativeBackgroundItem>('/api/market/backgrounds').then((d) => setBackgrounds(d.items));
    } else if (tab === 'effects') {
      if (effects.length === 0) {
        fetchList<LiveCssEffect>('/api/market/effects').then((d) => setEffects(d.items));
      }
      if (audioPresets.length === 0) {
        fetchList<MicroAudioPreset>('/api/market/audio-sfx').then((d) =>
          setAudioPresets(d.items.length ? d.items : FALLBACK_AUDIO),
        );
      }
    } else if (tab === 'stores' && stores.length === 0) {
      fetchList<ExternalStore>('/api/market/stores').then((d) => setStores(d.items));
    }
  }, [tab, blueprints.length, backgrounds.length, effects.length, audioPresets.length, stores.length]);

  const handleTryAppleLive = useCallback(() => {
    const apple = brands.find((b) => b.id === 'apple' || b.name.toLowerCase().includes('apple')) || brands[0];
    if (apple) {
      onPreviewBrandLive(apple);
    } else {
      setTab('brands');
      onToast('Opened Brand Styles gallery');
    }
  }, [brands, onPreviewBrandLive, onToast]);

  const handleUpgradeWithBrand = async (brand: BrandSystem) => {
    try {
      const res = await fetch(`/api/market/brands/${encodeURIComponent(brand.id)}`);
      const detail = await res.json();
      const excerpt = String(detail.markdown || '').slice(0, 3500);
      await onSendUpgradeToAgent({
        title: `Redesign website in ${brand.name} style`,
        category: 'design',
        note: [
          `Upgrade this website to follow the **${brand.name}** design system (sourced from \`${brand.designMdPath}\`).`,
          `Core palette: Canvas \`${brand.canvasColor}\`, Surface \`${brand.surfaceColor}\`, Primary Accent \`${brand.primaryColor}\`, Text \`${brand.textColor}\`.`,
          `Typography: \`${brand.fontFamily}\`.`,
          '',
          'Key design rules (read the full DESIGN.md file path above for complete details):',
          excerpt,
        ].join('\n'),
      });
    } catch {
      onToast('Could not read brand DESIGN.md');
    }
  };

  const handleCopyOrSendIcon = async (icon: IconifyResult, sendToAgent: boolean) => {
    try {
      const res = await fetch(
        `/api/market/icon-svg?prefix=${encodeURIComponent(icon.prefix)}&name=${encodeURIComponent(icon.name)}&color=${encodeURIComponent(iconColor)}`,
      );
      const data = await res.json();
      if (!data.svg) return;
      if (sendToAgent) {
        await onSendUpgradeToAgent({
          title: `Add icon "${icon.id}" from Iconify`,
          category: 'design',
          note: `Add this Iconify SVG icon (\`${icon.id}\`, color \`${iconColor}\`) to the website:\n\n\`\`\`svg\n${data.svg}\n\`\`\``,
        });
      } else {
        copyText(icon.id, data.svg, `${icon.name} SVG`);
      }
    } catch {
      onToast('Could not fetch icon SVG');
    }
  };

  const handlePlayAudio = (preset: MicroAudioPreset) => {
    try {
      if (!audioCtxRef.current) {
        const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtxRef.current = new AudioCtor();
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
      playSynthAudio(audioCtxRef.current, preset);
      setPlayingAudioId(preset.id);
      const ms = Math.max(260, preset.durationMs || 320);
      setTimeout(() => setPlayingAudioId((cur) => (cur === preset.id ? null : cur)), ms);
    } catch {
      onToast('Audio playback unavailable in this browser');
    }
  };

  const handleRunPrompt = (promptText: string, title: string) => {
    if (onRunPromptInAi) {
      onRunPromptInAi(promptText, title);
    } else {
      onSendUpgradeToAgent({
        title,
        category: 'design',
        note: promptText,
      });
    }
  };

  const handlePreviewBackground = (bg: GenerativeBackgroundItem) => {
    if (onPreviewBackgroundLive) {
      onPreviewBackgroundLive({
        name: bg.name,
        siteCssText: bg.siteCssText,
        description: bg.description,
      });
    } else {
      copyText(bg.id, bg.siteCssText, `${bg.name} CSS`);
    }
  };

  const navItems: Array<{
    id: MarketTab;
    label: string;
    icon: React.ComponentType<{ size?: number }>;
  }> = useMemo(
    () => [
      { id: 'discover', label: 'Discover', icon: Compass },
      { id: 'brands', label: 'Brand Styles', icon: Sparkles },
      { id: 'components', label: 'Interactive Parts', icon: Blocks },
      { id: 'blueprints', label: 'Section Blueprints', icon: LayoutTemplate },
      { id: 'prompts', label: 'Prompts', icon: MessageSquareText },
      { id: 'skills', label: 'AI Skills', icon: BookOpen },
      { id: 'crm', label: 'CRM', icon: Briefcase },
      { id: 'fonts', label: 'Fonts', icon: Type },
      { id: 'themes', label: 'Color Schemes', icon: Palette },
      { id: 'icons', label: 'Icons', icon: Shapes },
      { id: 'backgrounds', label: 'Backgrounds', icon: Layers },
      { id: 'effects', label: 'Effects & Sounds', icon: Volume2 },
      { id: 'stores', label: 'Web Ecosystem', icon: Globe },
      { id: 'catalog', label: 'Catalog', icon: Boxes },
      { id: 'library', label: 'My Library', icon: Library },
    ],
    [],
  );

  const filteredBrands = useMemo(() => {
    if (brandFilter === 'light') return brands.filter((b) => !b.isDark);
    if (brandFilter === 'dark') return brands.filter((b) => b.isDark);
    if (brandFilter === 'featured') return brands.filter((b) => b.tags?.includes('Featured'));
    return brands;
  }, [brands, brandFilter]);

  const filteredSpecialists = useMemo(() => {
    const q = query.trim().toLowerCase();
    return specialists.filter((s) => {
      if (q && !`${s.name} ${s.tagline} ${s.description} ${s.tier}`.toLowerCase().includes(q)) {
        return false;
      }
      if (compFilter === 'specialists') return s.tier.toLowerCase().includes('specialist');
      if (compFilter === 'standout') return s.tier.toLowerCase().includes('standout');
      if (compFilter === 'foundations') return s.tier.toLowerCase().includes('foundation');
      if (compFilter === 'react-bits' || compFilter === 'magic-ui' || compFilter === 'shadcn') return false;
      return true;
    });
  }, [specialists, query, compFilter]);

  const filteredBlueprints = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return blueprints;
    return blueprints.filter((b) =>
      `${b.name} ${b.category} ${b.description} ${(b.tags || []).join(' ')}`.toLowerCase().includes(q),
    );
  }, [blueprints, query]);

  const filteredBackgrounds = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return backgrounds;
    return backgrounds.filter((b) =>
      `${b.name} ${b.kind} ${b.description}`.toLowerCase().includes(q),
    );
  }, [backgrounds, query]);

  const showToolbar = tab !== 'discover' && tab !== 'effects' && tab !== 'stores' && tab !== 'crm' && tab !== 'catalog' && tab !== 'library';

  const getBadgeTone = (badge: string) => {
    const lower = badge.toLowerCase();
    if (lower.includes('quick')) return 'emerald';
    if (lower.includes('agency')) return 'amber';
    return 'cobalt';
  };

  return (
    <div className="vs-mk-root">
      <style id="vs-mk-store-styles">{STORE_SCOPED_CSS}</style>

      {/* STICKY EDITORIAL CATEGORY SHELF */}
      <header className="vs-mk-shelf">
        <nav className="vs-mk-tabs" aria-label="Upgrade Store categories">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`vs-mk-tab ${active ? 'active' : ''}`}
                onClick={() => {
                  setTab(item.id);
                  setQuery('');
                }}
              >
                <Icon size={14} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {showToolbar && (
          <div className="vs-mk-toolbar">
            {tab === 'icons' ? (
              <>
                <div className="vs-mk-search">
                  <Search size={14} />
                  <input
                    value={iconQuery}
                    onChange={(e) => setIconQuery(e.target.value)}
                    placeholder="Search 200,000+ open-source icons"
                  />
                </div>
                <div className="vs-mk-pills">
                  {[
                    { id: 'solar', label: 'Solar' },
                    { id: 'lucide', label: 'Lucide' },
                    { id: 'ph', label: 'Phosphor' },
                    { id: 'tabler', label: 'Tabler' },
                    { id: 'material-symbols', label: 'Material' },
                    { id: 'all', label: 'All Sets' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`vs-mk-filter-pill ${iconPrefix === s.id ? 'active' : ''}`}
                      onClick={() => setIconPrefix(s.id)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <ColorPickerTrigger compact label="Tint" value={iconColor} onChangeSolid={setIconColor} />
              </>
            ) : (
              <>
                <div className="vs-mk-search">
                  <Search size={14} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      tab === 'brands'
                        ? 'Search Apple, Linear, Stripe, Figma, Framer, Notion...'
                        : tab === 'components'
                          ? 'Search Sonner, Vaul, spotlight, dock, aurora, tilt...'
                          : tab === 'blueprints'
                            ? 'Search hero, bento, pricing, dashboard, navbar...'
                            : tab === 'prompts'
                              ? 'Search studio prompts (Apple, hero, anti-slop, film...)'
                              : tab === 'skills'
                                ? 'Search agent skills (Taste, Algorithmic Art, DESIGN.md...)'
                                : tab === 'fonts'
                                  ? `Search ${fontsTotal || '2,193'} Fontsource fonts...`
                                  : tab === 'themes'
                                    ? 'Search 42 Tweakcn Light & Dark schemes...'
                                    : 'Search flow fields, textures, shaders...'
                    }
                  />
                </div>

                {tab === 'brands' && (
                  <div className="vs-mk-pills">
                    {[
                      { id: 'all', label: 'All 84' },
                      { id: 'featured', label: 'Featured' },
                      { id: 'light', label: 'Light' },
                      { id: 'dark', label: 'Dark' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`vs-mk-filter-pill ${brandFilter === f.id ? 'active' : ''}`}
                        onClick={() => setBrandFilter(f.id as typeof brandFilter)}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                )}

                {tab === 'components' && (
                  <div className="vs-mk-pills">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'specialists', label: 'Specialists' },
                      { id: 'standout', label: 'Standout Motion' },
                      { id: 'foundations', label: 'Foundations' },
                      { id: 'react-bits', label: 'React Bits' },
                      { id: 'magic-ui', label: 'Magic UI' },
                      { id: 'shadcn', label: 'shadcn/ui' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`vs-mk-filter-pill ${compFilter === f.id ? 'active' : ''}`}
                        onClick={() => setCompFilter(f.id as typeof compFilter)}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                )}

                {tab === 'prompts' && (
                  <div className="vs-mk-pills">
                    {[
                      { id: 'all', label: 'All Prompts' },
                      { id: 'full-makeover', label: 'Full Makeover' },
                      { id: 'hero-art-direction', label: 'Hero Art' },
                      { id: 'design-system', label: 'DESIGN.md' },
                      { id: 'motion-3d', label: 'Motion & 3D' },
                      { id: 'ban-ai-slop', label: 'Ban AI Slop' },
                      { id: 'video-film', label: 'Video & Film' },
                      { id: 'conversion-ux', label: 'Conversion UX' },
                    ].map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={`vs-mk-filter-pill ${promptCategory === c.id ? 'active' : ''}`}
                        onClick={() => setPromptCategory(c.id)}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                )}

                {tab === 'themes' && (
                  <div className="vs-mk-pills">
                    <button
                      type="button"
                      className={`vs-mk-filter-pill ${themeMode === 'dark' ? 'active' : ''}`}
                      onClick={() => setThemeMode('dark')}
                    >
                      <Moon size={12} /> Dark Mode
                    </button>
                    <button
                      type="button"
                      className={`vs-mk-filter-pill ${themeMode === 'light' ? 'active' : ''}`}
                      onClick={() => setThemeMode('light')}
                    >
                      <Sun size={12} /> Light Mode
                    </button>
                  </div>
                )}

                {tab === 'fonts' && (
                  <>
                    <div className="vs-mk-pills">
                      {['all', 'sans-serif', 'serif', 'display', 'monospace'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`vs-mk-filter-pill ${fontCategory === c ? 'active' : ''}`}
                          onClick={() => setFontCategory(c)}
                        >
                          {c === 'all' ? 'All' : c === 'sans-serif' ? 'Sans' : c.charAt(0).toUpperCase() + c.slice(1)}
                        </button>
                      ))}
                    </div>
                    <input
                      className="vs-mk-sample-input"
                      value={fontPreviewSample}
                      onChange={(e) => setFontPreviewSample(e.target.value)}
                      placeholder="Type live headline specimen..."
                    />
                  </>
                )}
              </>
            )}
          </div>
        )}
      </header>

      {/* MAIN SCROLLING EDITORIAL SHOWROOM */}
      <main className="vs-mk-scroll">
        <div className="vs-mk-container">
          {/* =======================================================
              1. DISCOVER (site copy + highlights)
              ======================================================= */}
          {tab === 'discover' && (
            <div className="vs-mk-discover">
              <SiteCopyPanel a={storeActions} onOpenCopyInEditor={onOpenFolderInEditor} />
              <InspirationList a={storeActions} />

              {/* Curated Brand Styles Strip */}
              <section className="vs-mk-section">
                <div className="vs-mk-section-head">
                  <div>
                    <h2>Styles from popular products</h2>
                    <p>Type, color and surface tokens taken from each product's DESIGN.md. Try one on your page.</p>
                  </div>
                  <button type="button" className="vs-mk-link-btn" onClick={() => setTab('brands')}>
                    All {brands.length || 84} styles <ArrowUpRight size={14} />
                  </button>
                </div>
                <div className="vs-mk-grid-4">
                  {brands.slice(0, 4).map((brand) => (
                    <article key={brand.id} className="vs-mk-card">
                      <BrandBrowserPreview brand={brand} />
                      <div className="vs-mk-card-body">
                        <div className="vs-mk-card-head">
                          <h3>{brand.name}</h3>
                          <span className="vs-mk-chip">{brand.isDark ? 'Dark' : 'Light'}</span>
                        </div>
                        <p className="vs-mk-desc">{brand.description}</p>
                        <div className="vs-mk-actions">
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            style={{ flex: 1 }}
                            onClick={() => onPreviewBrandLive(brand)}
                          >
                            <Eye size={12} /> Try Live
                          </button>
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() => handleUpgradeWithBrand(brand)}
                          >
                            <Send size={12} /> Send to agent
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              {/* Live Interactive Demo Highlights */}
              <section className="vs-mk-section">
                <div className="vs-mk-section-head">
                  <div>
                    <h2>Interactive parts</h2>
                    <p>Toasts, drawers, command menus and other widgets. Each preview works, so try it before you add it.</p>
                  </div>
                  <button type="button" className="vs-mk-link-btn" onClick={() => setTab('components')}>
                    All interactive parts <ArrowUpRight size={14} />
                  </button>
                </div>
                <div className="vs-mk-grid-3">
                  {[
                    { id: 'hl-sonner', title: 'Sonner Stacked Toasts', tier: 'Specialist', demoType: 'sonner-toast', desc: 'Click inside the preview to fire spring-stacked notifications.', cmd: 'npm install sonner' },
                    { id: 'hl-vaul', title: 'Vaul Swipe Drawer', tier: 'Specialist', demoType: 'vaul-drawer', desc: 'Mobile-grade bottom sheet with tactile open and dismiss physics.', cmd: 'npm install vaul' },
                    { id: 'hl-cmdk', title: 'cmdk Command Menu', tier: 'Specialist', demoType: 'cmdk-menu', desc: 'Instant keyboard-first command palette inspired by Linear & Raycast.', cmd: 'npm install cmdk' },
                    { id: 'hl-number', title: 'NumberFlow Rolling Digits', tier: 'Specialist', demoType: 'number-flow', desc: 'Click Roll value to watch KPI metrics interpolate smoothly.', cmd: 'npm install @number-flow/react' },
                    { id: 'hl-spotlight', title: 'Magic Spotlight Card', tier: 'Design Standout', demoType: 'spotlight-card', desc: 'Move your cursor across the card to illuminate its specular border.', cmd: 'npx shadcn@latest add "https://magicui.design/r/magic-card"' },
                    { id: 'hl-dock', title: 'macOS Magnifying Dock', tier: 'Design Standout', demoType: 'dock', desc: 'Hover across icons to test smooth proximity magnification.', cmd: 'npx shadcn@latest add "https://magicui.design/r/dock"' },
                  ].map((item) => (
                    <article key={item.id} className="vs-mk-card">
                      <InteractiveDemoPreview demoType={item.demoType} title={item.title} height={162} />
                      <div className="vs-mk-card-body">
                        <div className="vs-mk-card-head">
                          <h3>{item.title}</h3>
                          <span className="vs-mk-chip">{item.tier}</span>
                        </div>
                        <p className="vs-mk-desc">{item.desc}</p>
                        <div className="vs-mk-actions">
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() => copyText(item.id, item.cmd, 'install command')}
                          >
                            {copiedId === item.id ? <Check size={12} /> : <Copy size={12} />} CLI
                          </button>
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() =>
                              onSendUpgradeToAgent({
                                title: `Add ${item.title} to site`,
                                category: 'design',
                                note: `Add **${item.title}** (${item.tier}) to this project.\n\nInstall command:\n\`\`\`bash\n${item.cmd}\n\`\`\`\n${item.desc}`,
                              })
                            }
                          >
                            <Send size={12} /> Send to agent
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              {/* Featured Section Blueprints */}
              <section className="vs-mk-section">
                <div className="vs-mk-section-head">
                  <div>
                    <h2>Page sections</h2>
                    <p>Heroes, feature grids and pricing tables your agent can build into your page.</p>
                  </div>
                  <button type="button" className="vs-mk-link-btn" onClick={() => setTab('blueprints')}>
                    View all {blueprints.length || 10} blueprints <ArrowUpRight size={14} />
                  </button>
                </div>
                <div className="vs-mk-grid-3">
                  {(blueprints.length
                    ? blueprints.slice(0, 3)
                    : [
                        { id: 'apple-product-hero', name: 'Apple Product Hero', category: 'Hero', demoType: 'apple-product-hero', description: 'Edge-to-edge gallery canvas with tight display type and one primary action pill.', promptSpec: 'Build an Apple-inspired editorial product hero with calm spacing, tight display tracking, one primary blue pill button, and a clean showcase frame.' },
                        { id: 'interactive-pricing-matrix', name: 'Interactive Pricing Matrix', category: 'Pricing', demoType: 'interactive-pricing-matrix', description: 'Three clear tiers with a live Monthly / Yearly toggle and highlighted Studio plan.', promptSpec: 'Build a clean 3-tier pricing section with an interactive Monthly/Yearly billing switch and elevated center plan.' },
                        { id: 'split-before-after', name: 'Split Before & After Showcase', category: 'Showcase', demoType: 'split-before-after', description: 'Interactive drag comparison revealing wireframe versus studio-polished execution.', promptSpec: 'Build an interactive split-screen before/after visual comparison slider.' },
                      ]
                  ).map((bp) => (
                    <article key={bp.id} className="vs-mk-card">
                      <InteractiveDemoPreview demoType={bp.demoType} title={bp.name} height={172} accent={bpColor} />
                      <div className="vs-mk-card-body">
                        <div className="vs-mk-card-head">
                          <h3>{bp.name}</h3>
                          <span className="vs-mk-chip">{bp.category}</span>
                        </div>
                        <p className="vs-mk-desc">{bp.description}</p>
                        <div className="vs-mk-actions">
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() =>
                              onSendUpgradeToAgent({
                                title: `Build "${bp.name}" section`,
                                category: 'layout',
                                note: `Add the **${bp.name}** section blueprint to this page:\n\n${withBlueprintColor(bp.promptSpec, bpColor)}`,
                              })
                            }
                          >
                            <Send size={12} /> Send to agent
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              {/* Bottom Asymmetric Feature Split: Top Prompts + Free AI Asset Studio */}
              <section className="vs-mk-discover-split">
                <div className="vs-mk-panel">
                  <div className="vs-mk-section-head" style={{ marginBottom: 14 }}>
                    <div>
                      <h2>Prompts</h2>
                      <p>Design briefs you can run in AI Studio or send to your agent.</p>
                    </div>
                    <button type="button" className="vs-mk-link-btn" onClick={() => setTab('prompts')}>
                      All prompts <ArrowUpRight size={14} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {(prompts.length
                      ? prompts.slice(0, 3)
                      : [
                          {
                            id: 'apple-museum',
                            title: 'Apple Museum Gallery Redesign',
                            category: 'full-makeover',
                            badge: 'Studio Upgrade',
                            summary: 'Transform crowded layouts into calm Cupertino product storytelling with crisp typography.',
                            prompt: 'Redesign this page using Apple gallery discipline: generous breathing room, crisp display typography with tight negative tracking, one single blue primary CTA accent, and zero decorative gradients.',
                          },
                          {
                            id: 'ban-slop',
                            title: 'Ban the AI Slop Complete Audit',
                            category: 'ban-ai-slop',
                            badge: 'Quick Win',
                            summary: 'Strip generic ALL-CAPS eyebrows, rainbow gradients, and cookie-cutter card grids.',
                            prompt: 'Audit this page and remove AI-generated design clichés: replace identical 3-column icon cards with varied editorial rhythm, remove rainbow gradients and decorative eyebrows, and sharpen typographic hierarchy.',
                          },
                          {
                            id: 'one-standout',
                            title: 'The One-Standout Rule Upgrade',
                            category: 'design-system',
                            badge: 'Agency Level',
                            summary: 'Keep 90% of the page calm and focused, and invest craft into one unforgettable interactive centerpiece.',
                            prompt: 'Refine this site following the One-Standout Rule: keep navigation, cards, and copy calm and minimal, then craft one memorable interactive centerpiece in the hero.',
                          },
                        ]
                    ).map((pr) => (
                      <div key={pr.id} className="vs-mk-prompt-mini">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <strong style={{ fontSize: 13 }}>{pr.title}</strong>
                          <span className={`vs-mk-tier-pill ${getBadgeTone(pr.badge)}`}>{pr.badge}</span>
                        </div>
                        <p className="vs-mk-desc" style={{ marginTop: 4 }}>{pr.summary}</p>
                        <div style={{ display: 'flex', gap: 7, marginTop: 9 }}>
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() => handleRunPrompt(pr.prompt, pr.title)}
                          >
                            Run in AI Studio
                          </button>
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm vs-mk-btn-icon"
                            aria-label="Copy prompt"
                            title="Copy prompt"
                            onClick={() => copyText(pr.id, pr.prompt, 'prompt')}
                          >
                            {copiedId === pr.id ? <Check size={12} /> : <Copy size={12} />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Free AI Image & Asset Studio Callout */}
                <div className="vs-mk-panel vs-mk-asset-callout">
                  <div className="vs-mk-asset-visual">
                    <InteractiveDemoPreview demoType="flow-field" title="Free AI Asset Studio" height={154} />
                  </div>
                  <div style={{ padding: '18px 20px 20px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <h2 style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em' }}>
                        Free AI Image Studio
                      </h2>
                      <span className="vs-mk-tier-pill emerald">Zero API Key</span>
                    </div>
                    <p className="vs-mk-desc" style={{ marginTop: 6 }}>
                      Never leave hero slots empty. Generate bespoke product renders, frosted 3D glass art, or editorial photography straight into your project folder.
                    </p>

                    <div className="vs-mk-starter-chips">
                      {[
                        'Minimalist dark aluminum hardware floating on obsidian studio pedestal, soft rim lighting',
                        'Translucent frosted glass geometric sculpture with cobalt light refraction, clean dark backdrop',
                        'Editorial architectural workspace photograph in soft morning sunlight, shallow depth of field',
                      ].map((idea, idx) => (
                        <button
                          key={idx}
                          type="button"
                          className="vs-mk-starter-chip"
                          onClick={() => {
                            if (onOpenAiImageStudio) {
                              onOpenAiImageStudio(idea);
                            } else {
                              copyText(`img-idea-${idx}`, idea, 'image prompt');
                            }
                          }}
                        >
                          <ImageIcon size={12} />
                          <span>
                            {idx === 0
                              ? 'Apple-style product render'
                              : idx === 1
                                ? '3D frosted glass sculpture'
                                : 'Editorial studio photography'}
                          </span>
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      className="vs-mk-btn vs-mk-btn-primary"
                      style={{ marginTop: 'auto', width: '100%' }}
                      onClick={() => {
                        if (onOpenAiImageStudio) {
                          onOpenAiImageStudio();
                        } else {
                          onToast('Open Built-in AI Studio in the top bar to generate images');
                        }
                      }}
                    >
                      <Wand2 size={14} /> Open Free AI Image Generator
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* =======================================================
              2. BRAND DESIGN SYSTEMS (84 REAL SPECS AS BROWSER MOCKUPS)
              ======================================================= */}
          {tab === 'brands' && <BrandStudio a={storeActions} />}
          {tab === 'brands' && (
            <section className="vs-mk-section">
              <div className="vs-mk-section-head">
                <div>
                  <h2>Styles from popular products</h2>
                  <p>{brands.length || 84} DESIGN.md specs. Try one on your page or send the full spec to your agent.</p>
                </div>
              </div>
              {loadingBrands ? (
                <div className="vs-mk-empty">Loading 84 brand design systems...</div>
              ) : filteredBrands.length === 0 ? (
                <div className="vs-mk-empty">No matching brand systems found. Try clearing your search filter.</div>
              ) : (
                <div className="vs-mk-grid-3">
                  {filteredBrands.map((brand) => (
                    <article key={brand.id} className="vs-mk-card">
                      <BrandBrowserPreview brand={brand} />
                      <div className="vs-mk-card-body">
                        <div className="vs-mk-card-head">
                          <h3>{brand.name} Style</h3>
                          <span className="vs-mk-chip">{brand.isDark ? 'Dark' : 'Light'}</span>
                        </div>
                        <p className="vs-mk-desc">{brand.description}</p>
                        <div className="vs-mk-actions">
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            style={{ flex: 1 }}
                            onClick={() => onPreviewBrandLive(brand)}
                          >
                            <Eye size={12} /> Try Live
                          </button>
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() => handleUpgradeWithBrand(brand)}
                          >
                            <Send size={12} /> Send to agent
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* =======================================================
              3. INTERACTIVE PARTS (SPECIALISTS + STANDOUT + FOUNDATIONS)
              ======================================================= */}
          {tab === 'components' && (
            <SpecGallery a={storeActions} types={['component']} newType="component" title="Interactive components" sub="Hand-built interactive parts with live demos and copy-ready agent briefs, plus verified open-source component libraries." />
          )}
          {tab === 'components' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
              {/* Curated 3-Tier Specialists & Libraries with LIVE Interactive Demos */}
              {filteredSpecialists.length > 0 && (
                <section className="vs-mk-section">
                  <div className="vs-mk-section-head">
                    <div>
                      <h2>Widget libraries</h2>
                      <p>Use plain foundations for most of the UI, a specialist library for hard widgets, and at most one standout effect.</p>
                    </div>
                  </div>
                  <div className="vs-mk-grid-3">
                    {filteredSpecialists.map((lib) => (
                      <article key={lib.id} className="vs-mk-card">
                        <InteractiveDemoPreview
                          demoType={inferDemoType(lib.name, lib.tagline, lib.demoType)}
                          title={lib.name}
                          height={166}
                        />
                        <div className="vs-mk-card-body">
                          <div className="vs-mk-card-head">
                            <h3>{lib.name}</h3>
                            <span
                              className={`vs-mk-tier-pill ${
                                lib.tier.toLowerCase().includes('specialist')
                                  ? 'emerald'
                                  : lib.tier.toLowerCase().includes('standout')
                                    ? 'cobalt'
                                    : 'neutral'
                              }`}
                            >
                              {lib.tier}
                            </span>
                          </div>
                          <div style={{ fontSize: 12, fontWeight: 500, color: '#cbd5e1' }}>{lib.tagline}</div>
                          <p className="vs-mk-desc">{lib.description}</p>
                          <div className="vs-mk-actions">
                            <button
                              type="button"
                              className="vs-mk-btn vs-mk-btn-sm"
                              onClick={() => copyText(lib.id, lib.installCommand, 'install command')}
                            >
                              {copiedId === lib.id ? <Check size={12} /> : <Copy size={12} />} CLI
                            </button>
                            <a
                              href={lib.url}
                              target="_blank"
                              rel="noreferrer"
                              className="vs-mk-btn vs-mk-btn-sm"
                              style={{ textDecoration: 'none' }}
                              title={`Open ${lib.name} docs`}
                            >
                              <ExternalLink size={12} />
                            </a>
                            <button
                              type="button"
                              className="vs-mk-btn vs-mk-btn-sm"
                                onClick={() =>
                                onSendUpgradeToAgent({
                                  title: `Install & integrate ${lib.name} (${lib.tier})`,
                                  category: 'design',
                                  note: `Add **${lib.name}** (${lib.tier} — ${lib.tagline}) to this project.\n\nDescription: ${lib.description}\nInstall command:\n\`\`\`bash\n${lib.installCommand}\n\`\`\`\nDocs: ${lib.url}`,
                                })
                              }
                            >
                              <Send size={12} /> Send to agent
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {/* Live Component Registries (React Bits, Magic UI, shadcn/ui) with Live Auto-Matched Demos */}
              {compFilter !== 'specialists' && compFilter !== 'standout' && compFilter !== 'foundations' && (
                <section className="vs-mk-section">
                  <div className="vs-mk-section-head">
                    <div>
                      <h2>Component registries</h2>
                      <p>Open-source components from React Bits, Magic UI and shadcn/ui, loaded live.</p>
                    </div>
                  </div>
                  {loadingComps ? (
                    <div className="vs-mk-empty">Loading live React Bits, Magic UI &amp; shadcn registries...</div>
                  ) : components.length === 0 ? (
                    <div className="vs-mk-empty">No components matched your search.</div>
                  ) : (
                    <div className="vs-mk-grid-3">
                      {components.slice(0, 60).map((comp) => (
                        <article key={comp.id} className="vs-mk-card">
                          <InteractiveDemoPreview
                            demoType={inferDemoType(comp.title, comp.category)}
                            title={comp.title}
                            height={158}
                          />
                          <div className="vs-mk-card-body">
                            <div className="vs-mk-card-head">
                              <h3>{comp.title}</h3>
                              <span className="vs-mk-chip">{comp.store}</span>
                            </div>
                            <div style={{ fontSize: 11.5, color: '#93c5fd', fontWeight: 500 }}>{comp.category}</div>
                            <p className="vs-mk-desc">{comp.description}</p>
                            <div className="vs-mk-actions">
                              <button
                                type="button"
                                className="vs-mk-btn vs-mk-btn-sm"
                                onClick={() => copyText(comp.id, comp.installCommand, 'install command')}
                              >
                                {copiedId === comp.id ? <Check size={12} /> : <Copy size={12} />} CLI
                              </button>
                              <button
                                type="button"
                                className="vs-mk-btn vs-mk-btn-sm"
                                    onClick={() =>
                                  onSendUpgradeToAgent({
                                    title: `Add "${comp.title}" from ${comp.store}`,
                                    category: 'design',
                                    note: `Upgrade this website by adding **${comp.title}** (${comp.category}) from **${comp.store}**.\n\nDescription: ${comp.description}\nRegistry install command:\n\`\`\`bash\n${comp.installCommand}\n\`\`\`\nReference docs: ${comp.docsUrl}`,
                                  })
                                }
                              >
                                <Send size={12} /> Send to agent
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {/* =======================================================
              4. SECTION BLUEPRINTS (10 ARCHITECTURAL MINIATURES)
              ======================================================= */}
          {tab === 'blueprints' && (
            <SpecGallery demoAccent={bpColor} toolbar={<BlueprintColorBar color={bpColor} onChange={setBpColor} />} a={storeActions} types={['blueprint']} newType="blueprint" title="Section blueprints" sub="Reusable page sections — pricing, FAQ, testimonials, stats, changelog and more — each with a responsive, motion-aware brief." />
          )}
          {tab === 'blueprints' && (
            <section className="vs-mk-section">
              <div className="vs-mk-section-head">
                <div>
                  <h2>More page sections</h2>
                  <p>Small working layouts. Pick one and your agent builds it into your site.</p>
                </div>
              </div>
              {filteredBlueprints.length === 0 ? (
                <div className="vs-mk-empty">Loading section blueprints...</div>
              ) : (
                <div className="vs-mk-grid-2">
                  {filteredBlueprints.map((bp) => (
                    <article key={bp.id} className="vs-mk-card">
                      <InteractiveDemoPreview
                        demoType={inferDemoType(bp.name, bp.category, bp.demoType)}
                        title={bp.name}
                        height={196}
                        accent={bpColor}
                      />
                      <div className="vs-mk-card-body">
                        <div className="vs-mk-card-head">
                          <h3>{bp.name}</h3>
                          <span className="vs-mk-chip">{bp.category}</span>
                        </div>
                        <p className="vs-mk-desc">{bp.description}</p>
                        {bp.tags && bp.tags.length > 0 && (
                          <div className="vs-mk-tag-row">
                            {bp.tags.slice(0, 4).map((t) => (
                              <span key={t} className="vs-mk-tag">{t}</span>
                            ))}
                          </div>
                        )}
                        <div className="vs-mk-actions">
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() => copyText(bp.id, withBlueprintColor(bp.promptSpec, bpColor), 'blueprint spec')}
                          >
                            {copiedId === bp.id ? <Check size={12} /> : <Copy size={12} />} Copy spec
                          </button>
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() => handleRunPrompt(withBlueprintColor(bp.promptSpec, bpColor), `Build ${bp.name}`)}
                          >
                            Run in AI Studio
                          </button>
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() =>
                              onSendUpgradeToAgent({
                                title: `Build "${bp.name}" section`,
                                category: 'layout',
                                note: `Build and integrate the **${bp.name}** (${bp.category}) section blueprint into this site:\n\n${withBlueprintColor(bp.promptSpec, bpColor)}`,
                              })
                            }
                          >
                            <Send size={12} /> Send to agent
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* =======================================================
              5. MASTER PROMPTS STORE
              ======================================================= */}
          {tab === 'prompts' && <PromptLibrary a={storeActions} />}
          {tab === 'prompts' && (
            <section className="vs-mk-section">
              <div className="vs-mk-section-head">
                <div>
                  <h2>Art-direction prompts</h2>
                  <p>Longer briefs for restyling a whole page.</p>
                </div>
              </div>
              {loadingPrompts ? (
                <div className="vs-mk-empty">Loading studio prompts...</div>
              ) : prompts.length === 0 ? (
                <div className="vs-mk-empty">No prompts matched your filter. Try selecting All Prompts.</div>
              ) : (
                <div className="vs-mk-grid-2">
                  {prompts.map((pr) => {
                    const expanded = expandedPromptId === pr.id;
                    return (
                      <article key={pr.id} className="vs-mk-card">
                        <div className="vs-mk-card-body" style={{ padding: 18 }}>
                          <div className="vs-mk-card-head">
                            <h3 style={{ fontSize: 15 }}>{pr.title}</h3>
                            <span className={`vs-mk-tier-pill ${getBadgeTone(pr.badge)}`}>{pr.badge}</span>
                          </div>
                          <p className="vs-mk-desc" style={{ WebkitLineClamp: 'unset' }}>{pr.summary}</p>
                          {pr.bestFor && (
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              Best for <span style={{ color: 'var(--text-secondary)' }}>{pr.bestFor}</span>
                            </div>
                          )}

                          {/* Expandable Prompt Inspector */}
                          <button
                            type="button"
                            className="vs-mk-expand-btn"
                            onClick={() => setExpandedPromptId(expanded ? null : pr.id)}
                          >
                            <span>{expanded ? 'Hide full prompt' : 'Show prompt'}</span>
                            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          </button>

                          {expanded && (
                            <pre className="vs-mk-prompt-box">{pr.prompt}</pre>
                          )}

                          <div className="vs-mk-actions" style={{ paddingTop: 10 }}>
                            <button
                              type="button"
                              className="vs-mk-btn vs-mk-btn-sm"
                              onClick={() => handleRunPrompt(pr.prompt, pr.title)}
                            >
                              Run in AI Studio
                            </button>
                            <button
                              type="button"
                              className="vs-mk-btn vs-mk-btn-sm"
                              onClick={() =>
                                onSendUpgradeToAgent({
                                  title: pr.title,
                                  category: 'design',
                                  note: pr.prompt,
                                })
                              }
                            >
                              <Send size={12} /> Send to agent
                            </button>
                            <button
                              type="button"
                              className="vs-mk-btn vs-mk-btn-sm vs-mk-btn-icon"
                            aria-label="Copy prompt"
                            title="Copy prompt"
                              onClick={() => copyText(pr.id, pr.prompt, 'prompt')}
                            >
                              {copiedId === pr.id ? <Check size={12} /> : <Copy size={12} />}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* =======================================================
              6. OPEN-SOURCE AGENT DESIGN SKILLS
              ======================================================= */}
          {tab === 'skills' && <AiSkillsView a={storeActions} />}
          {tab === 'skills' && (
            <section className="vs-mk-section">
              <div className="vs-mk-section-head">
                <div>
                  <h2>Design skills in this project</h2>
                  <p>Skill playbooks found locally. Works with Antigravity, Claude Code, Codex and Cursor.</p>
                </div>
              </div>
              {loadingSkills ? (
                <div className="vs-mk-empty">Loading open-source design skills...</div>
              ) : skills.length === 0 ? (
                <div className="vs-mk-empty">No design skills matched your search.</div>
              ) : (
                <div className="vs-mk-grid-2">
                  {skills.map((sk) => {
                    const expanded = expandedSkillId === sk.id;
                    return (
                      <article key={sk.id} className="vs-mk-card">
                        <div className="vs-mk-card-body" style={{ padding: 18 }}>
                          <div className="vs-mk-card-head">
                            <div>
                              <h3 style={{ fontSize: 15 }}>{sk.name}</h3>
                              <div style={{ fontSize: 11.5, color: '#949cae', marginTop: 2 }}>
                                by {sk.author}
                              </div>
                            </div>
                            <span className="vs-mk-chip">{sk.category}</span>
                          </div>
                          <p className="vs-mk-desc" style={{ WebkitLineClamp: 'unset' }}>{sk.summary}</p>

                          {sk.installHint && (
                            <div className="vs-mk-cli-line">
                              <Terminal size={12} color="#60a5fa" />
                              <code>{sk.installHint}</code>
                              <button
                                type="button"
                                className="vs-icon-btn-sm"
                                title="Copy install hint"
                                onClick={() => copyText(`${sk.id}-cli`, sk.installHint || '', 'install command')}
                              >
                                {copiedId === `${sk.id}-cli` ? <Check size={12} /> : <Copy size={12} />}
                              </button>
                            </div>
                          )}

                          {sk.agentPlaybook && (
                            <>
                              <button
                                type="button"
                                className="vs-mk-expand-btn"
                                onClick={() => setExpandedSkillId(expanded ? null : sk.id)}
                              >
                                <span>{expanded ? 'Hide skill playbook' : 'Preview agent playbook'}</span>
                                {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                              </button>
                              {expanded && <pre className="vs-mk-prompt-box">{sk.agentPlaybook}</pre>}
                            </>
                          )}

                          <div className="vs-mk-actions" style={{ paddingTop: 10 }}>
                            <button
                              type="button"
                              className="vs-mk-btn vs-mk-btn-primary vs-mk-btn-sm"
                              style={{ flex: 1 }}
                              onClick={() =>
                                onSendUpgradeToAgent({
                                  title: `Apply "${sk.name}" design skill`,
                                  category: 'design',
                                  note: [
                                    `Follow the **${sk.name}** open-source design skill by ${sk.author} (${sk.repoUrl}):`,
                                    '',
                                    sk.agentPlaybook || sk.summary,
                                    sk.installHint ? `\nInstall hint: \`${sk.installHint}\`` : '',
                                  ].join('\n'),
                                })
                              }
                            >
                              <Send size={12} /> Send Playbook to Agent
                            </button>
                            <a
                              href={sk.repoUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="vs-mk-btn vs-mk-btn-sm"
                              style={{ textDecoration: 'none' }}
                            >
                              GitHub <ExternalLink size={12} />
                            </a>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* =======================================================
              7. FONTSOURCE LIVE FONT SPECIMENS (2,193 FONTS)
              ======================================================= */}
          {tab === 'fonts' && (
            <section className="vs-mk-section">
              <div className="vs-mk-section-head">
                <div>
                  <h1>Fonts</h1>
                  <p>Every sample uses the real font from Fontsource. Type your own text above to compare.</p>
                </div>
              </div>
              {loadingFonts ? (
                <div className="vs-mk-empty">Searching Fontsource.org catalog...</div>
              ) : (
                <div className="vs-mk-grid-2">
                  {fonts.map((font) => (
                    <article key={font.id} className="vs-mk-card">
                      <div className="vs-mk-card-body" style={{ padding: 16 }}>
                        <div className="vs-mk-card-head">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <h3 style={{ fontSize: 14.5 }}>{font.family}</h3>
                            <span className="vs-mk-chip">{font.category}</span>
                            {font.variable && <span className="vs-mk-tier-pill emerald">Variable</span>}
                          </div>
                          <a
                            href={`https://fontsource.org/fonts/${font.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="vs-icon-btn-sm"
                            title="Open on Fontsource.org"
                          >
                            <ExternalLink size={13} />
                          </a>
                        </div>

                        <div
                          className="vs-mk-font-specimen"
                          style={{ fontFamily: `"${font.family}", sans-serif` }}
                        >
                          {fontPreviewSample || 'Craft websites that feel unmistakable.'}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#949cae' }}>
                          <span>{font.weights.length} weights</span>
                          <span className="vs-mono" style={{ fontSize: 10.5 }}>{font.npmPackage}</span>
                        </div>

                        <div className="vs-mk-actions">
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            style={{ flex: 1 }}
                            onClick={() => onPreviewFontLive(font)}
                          >
                            <Eye size={12} /> Try on My Site
                          </button>
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-primary vs-mk-btn-sm"
                            style={{ flex: 1 }}
                            onClick={() =>
                              onSendUpgradeToAgent({
                                title: `Switch site font to ${font.family} (Fontsource)`,
                                category: 'design',
                                note: `Install and apply **${font.family}** from Fontsource:\n- npm package: \`npm install ${font.npmPackage}\`\n- CDN link (for static HTML): \`<link rel="stylesheet" href="${font.cdnCssUrl}">\`\n- CSS: \`font-family: "${font.family}", ${font.category};\``,
                              })
                            }
                          >
                            <Send size={12} /> Install with AI
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* =======================================================
              8. COLOR SCHEMES (42 TWEAKCN LIGHT & DARK)
              ======================================================= */}
          {tab === 'themes' && <SchemeGallery a={storeActions} />}
          {tab === 'themes' && (
            <section className="vs-mk-section">
              <div className="vs-mk-section-head">
                <div>
                  <h2>Tweakcn themes</h2>
                  <p>Light and dark shadcn themes with matching surface, text, radius and accent tokens.</p>
                </div>
              </div>
              {loadingThemes ? (
                <div className="vs-mk-empty">Fetching 42 live color schemes from tweakcn.com...</div>
              ) : (
                <div className="vs-mk-grid-3">
                  {themes.map((th) => {
                    const palette = themeMode === 'dark' ? th.dark : th.light;
                    const bg = palette.background || (themeMode === 'dark' ? '#0f172a' : '#ffffff');
                    const fg = palette.foreground || (themeMode === 'dark' ? '#f8fafc' : '#0f172a');
                    const card = palette.card || bg;
                    const primary = palette.primary || '#3b82f6';
                    const accent = palette.accent || primary;
                    const border = palette.border || 'rgba(128,128,128,0.25)';

                    return (
                      <article key={th.id} className="vs-mk-card">
                        <div
                          className="vs-mk-theme-stage"
                          style={{ background: bg, color: fg, borderBottom: `1px solid ${border}` }}
                        >
                          <div
                            style={{
                              background: card,
                              border: `1px solid ${border}`,
                              borderRadius: th.radius || '10px',
                              padding: '12px 13px',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 10,
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 13 }}>{th.title}</div>
                                <div style={{ fontSize: 10, opacity: 0.68 }}>{th.fontSans.split(',')[0]}</div>
                              </div>
                              <span
                                style={{
                                  background: primary,
                                  color: palette['primary-foreground'] || '#ffffff',
                                  padding: '4px 10px',
                                  borderRadius: th.radius || '7px',
                                  fontSize: 10,
                                  fontWeight: 600,
                                }}
                              >
                                Action
                              </span>
                            </div>
                            <div style={{ display: 'flex', gap: 5 }}>
                              {[bg, card, primary, accent, fg].map((col, idx) => (
                                <span
                                  key={idx}
                                  style={{
                                    width: 18,
                                    height: 18,
                                    borderRadius: 5,
                                    background: col,
                                    border: `1px solid ${border}`,
                                  }}
                                />
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="vs-mk-card-body">
                          <h3>{th.title}</h3>
                          <p className="vs-mk-desc">{th.description || 'Balanced Light & Dark token palette from Tweakcn.'}</p>
                          <div className="vs-mk-actions">
                            <button
                              type="button"
                              className="vs-mk-btn vs-mk-btn-sm"
                              style={{ flex: 1 }}
                              onClick={() => onPreviewThemeLive(th, themeMode)}
                            >
                              <Eye size={12} /> Try Live
                            </button>
                            <button
                              type="button"
                              className="vs-mk-btn vs-mk-btn-primary vs-mk-btn-sm"
                              style={{ flex: 1 }}
                              onClick={() =>
                                onSendUpgradeToAgent({
                                  title: `Apply "${th.title}" color scheme (${themeMode})`,
                                  category: 'design',
                                  note: `Apply the **${th.title}** color theme from Tweakcn (${themeMode} mode) across this site.\n\nCSS tokens:\n\`\`\`css\n:root {\n  --background: ${bg};\n  --foreground: ${fg};\n  --card: ${card};\n  --primary: ${primary};\n  --accent: ${accent};\n  --border: ${border};\n  --radius: ${th.radius};\n}\n\`\`\``,
                                })
                              }
                            >
                              <Send size={12} /> Apply with AI
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* =======================================================
              9. LIVE ICONIFY SVG ICONS (200,000+ ICONS)
              ======================================================= */}
          {tab === 'icons' && (
            <section className="vs-mk-section">
              <div className="vs-mk-section-head">
                <div>
                  <h1>Icons</h1>
                  <p>Search Solar, Lucide, Phosphor, Tabler and Material icons, then copy an SVG or send it to your agent.</p>
                </div>
              </div>
              {!iconQuery.trim() ? null : loadingIcons ? (
                <div className="vs-mk-empty">Searching…</div>
              ) : icons.length === 0 ? (
                <div className="vs-mk-empty">No icons match “{iconQuery.trim()}”. Try a shorter word.</div>
              ) : (
                <div className="vs-mk-icon-grid">
                  {icons.map((ic) => (
                    <div key={ic.id} className="vs-mk-icon-card">
                      <div className="vs-mk-icon-stage">
                        <img
                          src={`${ic.svgUrl}?color=${encodeURIComponent(iconColor)}&width=32&height=32`}
                          alt={ic.name}
                          width={32}
                          height={32}
                          loading="lazy"
                        />
                      </div>
                      <div className="vs-mk-icon-name" title={ic.id}>{ic.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{ic.prefix}</div>
                      <div style={{ display: 'flex', gap: 5, width: '100%', marginTop: 8 }}>
                        <button
                          type="button"
                          className="vs-mk-btn vs-mk-btn-sm"
                          style={{ flex: 1 }}
                          title="Copy SVG"
                          onClick={() => handleCopyOrSendIcon(ic, false)}
                        >
                          {copiedId === ic.id ? <Check size={11} /> : <Copy size={11} />} Copy
                        </button>
                        <button
                          type="button"
                          className="vs-mk-btn vs-mk-btn-sm vs-mk-btn-icon"
                          aria-label="Send icon to agent"
                          title="Send to agent"
                          onClick={() => handleCopyOrSendIcon(ic, true)}
                        >
                          <Send size={11} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* =======================================================
              10. BACKGROUNDS, TEXTURES & SHADERS
              ======================================================= */}
          {tab === 'backgrounds' && <BackgroundGallery a={storeActions} />}
          {tab === 'backgrounds' && (
            <section className="vs-mk-section">
              <div className="vs-mk-section-head">
                <div>
                  <h2>Textures and shaders</h2>
                  <p>Grain, grids and animated flow fields.</p>
                </div>
              </div>
              {filteredBackgrounds.length === 0 ? (
                <div className="vs-mk-empty">Loading backgrounds and shader surfaces...</div>
              ) : (
                <div className="vs-mk-grid-2">
                  {filteredBackgrounds.map((bg) => (
                    <article key={bg.id} className="vs-mk-card">
                      <InteractiveDemoPreview
                        demoType={inferDemoType(bg.name, bg.kind, bg.demoType)}
                        title={bg.name}
                        height={186}
                      />
                      <div className="vs-mk-card-body">
                        <div className="vs-mk-card-head">
                          <h3>{bg.name}</h3>
                          <span className="vs-mk-chip" style={{ textTransform: 'capitalize' }}>{bg.kind}</span>
                        </div>
                        <p className="vs-mk-desc">{bg.description}</p>
                        <div className="vs-mk-actions">
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() => handlePreviewBackground(bg)}
                          >
                            <Eye size={12} /> Try Live on My Site
                          </button>
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() => copyText(bg.id, bg.siteCssText, 'background CSS')}
                          >
                            {copiedId === bg.id ? <Check size={12} /> : <Copy size={12} />} CSS
                          </button>
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() =>
                              onSendUpgradeToAgent({
                                title: `Add "${bg.name}" background texture`,
                                category: 'design',
                                note: `Apply the **${bg.name}** (${bg.kind}) background surface to this site.\n\nDescription: ${bg.description}\n\n\`\`\`css\n${bg.siteCssText}\n\`\`\``,
                              })
                            }
                          >
                            <Send size={12} /> Send to agent
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* =======================================================
              11. CSS EFFECTS & PLAYABLE WEB AUDIO MICRO-SFX
              ======================================================= */}
          {tab === 'effects' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 34 }}>
              {/* Live Try-On CSS Effects */}
              <section className="vs-mk-section">
                <div className="vs-mk-section-head">
                  <div>
                    <h1>Effects</h1>
                    <p>Select an element on your site, then apply glass, card surfaces or headline styles to it.</p>
                  </div>
                </div>
                <div className="vs-mk-grid-3">
                  {effects.map((eff) => (
                    <article key={eff.id} className="vs-mk-card">
                      <div className="vs-mk-effect-stage">
                        <div style={{ padding: '13px 20px', fontSize: 13, ...eff.previewStyle }}>
                          {eff.name}
                        </div>
                      </div>
                      <div className="vs-mk-card-body">
                        <div className="vs-mk-card-head">
                          <h3>{eff.name}</h3>
                          <span className="vs-mk-chip" style={{ textTransform: 'capitalize' }}>{eff.category}</span>
                        </div>
                        <p className="vs-mk-desc">{eff.description}</p>
                        <div className="vs-mk-actions">
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() => onApplyEffectLive(eff)}
                          >
                            <Wand2 size={12} /> Try Live
                          </button>
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() => copyText(eff.id, eff.cssSnippet, 'CSS snippet')}
                          >
                            {copiedId === eff.id ? <Check size={12} /> : <Copy size={12} />} CSS
                          </button>
                          <button
                            type="button"
                            className="vs-mk-btn vs-mk-btn-sm"
                            onClick={() =>
                              onSendUpgradeToAgent({
                                title: `Apply "${eff.name}" effect`,
                                category: 'design',
                                note: `Apply the **${eff.name}** visual effect (${eff.description}):\n\n\`\`\`css\n${eff.cssSnippet}\n\`\`\``,
                              })
                            }
                          >
                            <Send size={12} /> Send to agent
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              {/* Playable Web Audio Micro-SFX Synthesizer */}
              <section className="vs-mk-section">
                <div className="vs-mk-section-head">
                  <div>
                    <h2>Interface sounds</h2>
                    <p>Short sounds made with Web Audio, no files needed. Press play to hear one.</p>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {[
                      { label: 'Freesound', url: 'https://freesound.org' },
                      { label: 'Mixkit SFX', url: 'https://mixkit.co/free-sound-effects/' },
                      { label: 'ElevenLabs SFX', url: 'https://elevenlabs.io/sound-effects' },
                    ].map((link) => (
                      <a
                        key={link.label}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="vs-mk-btn vs-mk-btn-sm"
                        style={{ textDecoration: 'none' }}
                      >
                        {link.label} <ExternalLink size={11} />
                      </a>
                    ))}
                  </div>
                </div>
                <div className="vs-mk-grid-3">
                  {audioPresets.map((sfx) => {
                    const isPlaying = playingAudioId === sfx.id;
                    const snippet = buildWebAudioSnippet(sfx);
                    return (
                      <article key={sfx.id} className="vs-mk-card">
                        <div className="vs-mk-audio-stage">
                          <div className={`vs-mk-eq ${isPlaying ? 'playing' : ''}`} aria-hidden="true">
                            {[34, 68, 92, 54, 84, 62, 40].map((h, i) => (
                              <span key={i} style={{ height: `${h}%`, animationDelay: `${i * 55}ms` }} />
                            ))}
                          </div>
                          <button
                            type="button"
                            className={`vs-mk-audio-play ${isPlaying ? 'active' : ''}`}
                            onClick={() => handlePlayAudio(sfx)}
                          >
                            <Play size={13} fill="currentColor" />
                            <span>{isPlaying ? 'Playing' : 'Play sound'}</span>
                          </button>
                        </div>
                        <div className="vs-mk-card-body">
                          <div className="vs-mk-card-head">
                            <h3>{sfx.name}</h3>
                            {sfx.durationMs && (
                              <span className="vs-mono" style={{ fontSize: 10.5, color: '#949cae' }}>
                                {sfx.durationMs}ms
                              </span>
                            )}
                          </div>
                          <p className="vs-mk-desc">{sfx.description}</p>
                          <div className="vs-mk-actions">
                            <button
                              type="button"
                              className="vs-mk-btn vs-mk-btn-sm"
                              onClick={() => copyText(sfx.id, snippet, 'Web Audio snippet')}
                            >
                              {copiedId === sfx.id ? <Check size={12} /> : <Copy size={12} />} Copy code
                            </button>
                            <button
                              type="button"
                              className="vs-mk-btn vs-mk-btn-sm"
                                onClick={() =>
                                onSendUpgradeToAgent({
                                  title: `Add "${sfx.name}" UI sound effect`,
                                  category: 'other',
                                  note: `Add the zero-dependency Web Audio **${sfx.name}** micro-sound (${sfx.description}) to key interactions:\n\n\`\`\`ts\n${snippet}\n\`\`\``,
                                })
                              }
                            >
                              <Send size={12} /> Send to agent
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* =======================================================
              12. WEB ECOSYSTEM DIRECTORY
              ======================================================= */}
          {tab === 'crm' && (
            <>
              <AppTemplates a={storeActions} onOpenFolderInEditor={onOpenFolderInEditor} />
              <SpecGallery a={storeActions} types={['crm']} newType="crm" title="CRM screens and parts" sub="Single screens and the components they are built from. Try the demo, then send the brief to your agent to build it in your stack." />
            </>
          )}
          {tab === 'catalog' && <ResearchCatalog a={storeActions} />}
          {tab === 'library' && <LibraryView a={storeActions} />}

          {tab === 'stores' && (
            <section className="vs-mk-section">
              <div className="vs-mk-section-head">
                <div>
                  <h1>Web ecosystem</h1>
                  <p>Component registries, icon sets, shader tools and block libraries worth knowing.</p>
                </div>
              </div>
              <div className="vs-mk-grid-2">
                {stores.map((st) => (
                  <article key={st.id} className="vs-mk-card">
                    <div className="vs-mk-card-body" style={{ padding: 18 }}>
                      <div className="vs-mk-card-head">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <h3 style={{ fontSize: 15 }}>{st.name}</h3>
                          <span className="vs-mk-chip">{st.category}</span>
                        </div>
                        <a
                          href={st.url}
                          target="_blank"
                          rel="noreferrer"
                          className="vs-mk-btn vs-mk-btn-sm"
                          style={{ textDecoration: 'none' }}
                        >
                          Visit <ExternalLink size={11} />
                        </a>
                      </div>
                      <p className="vs-mk-desc" style={{ WebkitLineClamp: 'unset' }}>{st.description}</p>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 'auto', paddingTop: 8 }}>
                        <span style={{ fontSize: 11.5, color: '#34d399', fontWeight: 500 }}>{st.highlight}</span>
                        <button
                          type="button"
                          className="vs-mk-btn vs-mk-btn-sm"
                          onClick={() =>
                            onSendUpgradeToAgent({
                              title: `Upgrade site using ${st.name} (${st.category})`,
                              category: 'design',
                              note: `Upgrade this project's **${st.category}** using ready-made resources from **${st.name}** (${st.url}). ${st.description}`,
                            })
                          }
                        >
                          <Send size={11} /> Ask AI to Use
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
};

/* ============================================================
   SCOPED STUDIO SHOWROOM STYLES (Craft-floor compliant:
   No ALL-CAPS eyebrows, no left-border bars, no gradient text)
   ============================================================ */
const STORE_SCOPED_CSS = `
.vs-mk-root {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg-canvas);
  color: var(--text-primary);
  overflow: hidden;
}

.vs-mk-shelf {
  background: var(--bg-chrome-glass);
  border-bottom: 1px solid rgb(var(--ink) / 0.08);
  padding: 10px 22px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex-shrink: 0;
  z-index: 20;
}

.vs-mk-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
  padding-bottom: 1px;
}
.vs-mk-tabs::-webkit-scrollbar { display: none; }

.vs-mk-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 12px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-secondary);
  white-space: nowrap;
  transition: background 150ms ease, color 150ms ease;
}
.vs-mk-tab:hover {
  color: var(--text-primary);
  background: rgb(var(--ink) / 0.06);
}
.vs-mk-tab.active {
  background: var(--text-primary);
  color: var(--bg-canvas);
  font-weight: 600;
}

.vs-mk-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.vs-mk-search {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--bg-canvas);
  border: 1px solid rgb(var(--ink) / 0.1);
  border-radius: 9px;
  padding: 0 11px;
  height: 34px;
  flex: 1;
  min-width: 220px;
  max-width: 390px;
  color: var(--text-secondary);
}
.vs-mk-search:focus-within {
  border-color: var(--accent-text);
}
.vs-mk-search input {
  width: 100%;
  background: transparent;
  border: none;
  outline: none;
  color: var(--text-primary);
  font-size: 12.5px;
}

.vs-mk-pills {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.vs-mk-filter-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
  background: rgb(var(--ink) / 0.04);
  border: 1px solid rgb(var(--ink) / 0.08);
  transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
}
.vs-mk-filter-pill:hover {
  color: var(--text-primary);
  background: rgb(var(--ink) / 0.08);
}
.vs-mk-filter-pill.active {
  background: rgb(var(--ink) / 0.1);
  border-color: rgb(var(--ink) / 0.16);
  color: var(--text-primary);
}

.vs-mk-sample-input {
  background: var(--bg-canvas);
  border: 1px solid rgb(var(--ink) / 0.1);
  border-radius: 9px;
  padding: 0 11px;
  height: 34px;
  width: 240px;
  font-size: 12px;
  color: var(--text-primary);
}

.vs-mk-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 26px 28px 48px;
}

.vs-mk-container {
  max-width: 1380px;
  margin: 0 auto;
}

/* Editorial Hero */
.vs-mk-discover {
  display: flex;
  flex-direction: column;
  gap: 38px;
}

.vs-mk-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(320px, 0.95fr);
  gap: 28px;
  align-items: stretch;
  background: var(--bg-surface);
  border: 1px solid rgb(var(--ink) / 0.09);
  border-radius: 20px;
  padding: 28px 30px;
  box-shadow: inset 0 1px 0 rgb(var(--ink) / 0.06);
}

@media (max-width: 980px) {
  .vs-mk-hero {
    grid-template-columns: 1fr;
    padding: 22px;
  }
}

.vs-mk-hero-copy {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 16px;
}

.vs-mk-hero-title {
  font-size: clamp(26px, 2.7vw, 38px);
  font-weight: 700;
  letter-spacing: -0.035em;
  line-height: 1.08;
  color: var(--text-primary);
  max-width: 17ch;
}

.vs-mk-hero-lead {
  font-size: 14.5px;
  line-height: 1.55;
  color: var(--text-secondary);
  max-width: 52ch;
}

.vs-mk-hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: 6px;
}

/* Hero Interactive Stage */
.vs-mk-hero-stage {
  position: relative;
  min-height: 290px;
  border-radius: 15px;
  overflow: hidden;
  border: 1px solid rgb(var(--ink) / 0.12);
  background: var(--bg-canvas);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.vs-mk-hero-card-wrap {
  position: relative;
  z-index: 2;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px 22px 12px;
}

.vs-mk-hero-glass-card {
  width: 100%;
  max-width: 340px;
  border-radius: 16px;
  padding: 16px 18px;
  border: 1px solid rgb(var(--ink) / 0.22);
  backdrop-filter: blur(20px) saturate(165%);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgb(var(--ink) / 0.28);
  transition: transform 140ms ease-out;
}

.vs-mk-hero-dot-icon {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: rgb(var(--accent-rgb) / 0.24);
  border: 1px solid rgba(147, 197, 253, 0.35);
  color: var(--accent-text);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.vs-mk-live-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 600;
  color: var(--accent-success-text);
  background: rgba(16, 185, 129, 0.16);
  border: 1px solid rgba(52, 211, 153, 0.32);
  border-radius: 999px;
  padding: 2px 9px;
}

.vs-mk-live-dot {
  width: 6px;
  height: 6px;
  border-radius: 99px;
  background: var(--accent-success-text);
}

.vs-mk-hero-mini-metrics {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid rgb(var(--ink) / 0.12);
}
.vs-mk-hero-mini-metrics span {
  display: block;
  font-size: 10px;
  color: rgba(244, 246, 250, 0.62);
}
.vs-mk-hero-mini-metrics strong {
  display: block;
  font-size: 15px;
  font-weight: 700;
  color: #ffffff;
  margin-top: 2px;
  font-variant-numeric: tabular-nums;
}

.vs-mk-hero-card-cta {
  flex: 1;
  background: var(--accent-primary-hover);
  color: var(--on-accent);
  font-size: 11.5px;
  font-weight: 600;
  padding: 7px 11px;
  border-radius: 999px;
  transition: background 150ms ease;
}
.vs-mk-hero-card-cta:hover { background: var(--accent-primary-hover); }

.vs-mk-hero-card-ghost {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: rgb(var(--ink) / 0.1);
  border: 1px solid rgb(var(--ink) / 0.18);
  color: var(--text-primary);
  font-size: 11.5px;
  font-weight: 500;
  padding: 7px 11px;
  border-radius: 999px;
}
.vs-mk-hero-card-ghost:hover { background: rgb(var(--ink) / 0.16); }

.vs-mk-hero-stage-bar {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px;
  background: rgba(9, 11, 18, 0.72);
  backdrop-filter: blur(10px);
  border-top: 1px solid rgb(var(--ink) / 0.08);
}

.vs-mk-hero-mode-pills {
  display: inline-flex;
  gap: 4px;
}
.vs-mk-hero-mode-btn {
  font-size: 11px;
  font-weight: 500;
  color: var(--text-secondary);
  padding: 4px 10px;
  border-radius: 999px;
  transition: background 140ms ease, color 140ms ease;
}
.vs-mk-hero-mode-btn:hover { color: var(--text-primary); }
.vs-mk-hero-mode-btn.active {
  background: rgb(var(--ink) / 0.14);
  color: #ffffff;
}
.vs-mk-hero-cursor-note {
  font-size: 10.5px;
  color: rgba(244, 246, 250, 0.48);
}

/* Sections & Grids */
.vs-mk-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.vs-mk-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.vs-mk-section-head h1,
.vs-mk-section-head h2 {
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: var(--text-primary);
}
.vs-mk-section-head p {
  font-size: 13px;
  color: var(--text-secondary);
  margin-top: 3px;
  max-width: 66ch;
}

.vs-mk-link-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--accent-text);
  padding: 6px 10px;
  border-radius: 8px;
}
.vs-mk-link-btn:hover {
  background: rgb(var(--accent-rgb) / 0.12);
}

.vs-mk-grid-4 {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}
.vs-mk-grid-3 {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 16px;
}
.vs-mk-grid-2 {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(430px, 1fr));
  gap: 16px;
}
@media (max-width: 640px) {
  .vs-mk-grid-2 { grid-template-columns: 1fr; }
}

.vs-mk-discover-split {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(300px, 0.85fr);
  gap: 18px;
  align-items: stretch;
}
@media (max-width: 960px) {
  .vs-mk-discover-split { grid-template-columns: 1fr; }
}

.vs-mk-panel {
  background: var(--bg-surface);
  border: 1px solid rgb(var(--ink) / 0.08);
  border-radius: 16px;
  padding: 20px;
  display: flex;
  flex-direction: column;
}
.vs-mk-asset-callout {
  padding: 0;
  overflow: hidden;
}
.vs-mk-asset-visual {
  border-bottom: 1px solid rgb(var(--ink) / 0.08);
}

/* Rows inside the panel, split by hairlines: no cards inside cards. */
.vs-mk-prompt-mini {
  padding: 14px 0;
}
.vs-mk-prompt-mini:first-child { padding-top: 4px; }
.vs-mk-prompt-mini:last-child { padding-bottom: 0; }
.vs-mk-prompt-mini + .vs-mk-prompt-mini { border-top: 1px solid var(--border-subtle); }

.vs-mk-starter-chips {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 14px 0 16px;
}
.vs-mk-starter-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 -10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: none;
  border: 0;
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 500;
  text-align: left;
  transition: background 140ms ease, border-color 140ms ease;
}
.vs-mk-starter-chip:hover { background: rgb(var(--ink) / 0.06); }
.vs-mk-starter-chip:focus-visible { outline: 2px solid var(--accent-primary); outline-offset: 0; }

/* Gallery Cards */
.vs-mk-card {
  background: var(--bg-surface);
  border: 1px solid rgb(var(--ink) / 0.08);
  border-radius: 15px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: border-color 150ms ease, box-shadow 150ms ease;
}
.vs-mk-card:hover {
  border-color: rgb(var(--ink) / 0.18);
}

.vs-mk-card-body {
  padding: 14px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
}

.vs-mk-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.vs-mk-card-head h3 {
  font-size: 14px;
  font-weight: 650;
  letter-spacing: -0.015em;
  color: var(--text-primary);
}

.vs-mk-desc {
  font-size: 12.2px;
  color: var(--text-secondary);
  line-height: 1.52;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.vs-mk-chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  background: rgb(var(--ink) / 0.06);
  color: var(--text-secondary);
  border: 1px solid rgb(var(--ink) / 0.08);
  white-space: nowrap;
}

.vs-mk-tier-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  color: var(--text-secondary);
  background: rgb(var(--ink) / 0.06);
  border: 1px solid transparent;
}
.vs-mk-tier-pill.emerald,
.vs-mk-tier-pill.cobalt,
.vs-mk-tier-pill.amber { color: var(--text-secondary); background: rgb(var(--ink) / 0.06); }
.vs-mk-tier-pill.neutral {
  background: rgb(var(--ink) / 0.06);
  color: var(--text-secondary);
  border: 1px solid rgb(var(--ink) / 0.1);
}

.vs-mk-tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.vs-mk-tag {
  font-size: 10.5px;
  color: var(--text-secondary);
  background: rgb(var(--ink) / 0.04);
  padding: 2px 7px;
  border-radius: 6px;
}

.vs-mk-actions {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: auto;
  padding-top: 8px;
}

/* Unified buttons: one quiet style. The blue fill is kept for the single main action on a screen. */
.vs-mk-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-primary);
  background: transparent;
  border: 1px solid rgb(var(--ink) / 0.12);
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
  white-space: nowrap;
}
.vs-mk-btn svg { color: var(--text-secondary); flex-shrink: 0; }
.vs-mk-btn:hover {
  background: rgb(var(--ink) / 0.06);
  border-color: rgb(var(--ink) / 0.18);
}
.vs-mk-btn:hover svg { color: var(--text-primary); }
.vs-mk-btn:disabled { opacity: 0.45; cursor: default; }
.vs-mk-btn-primary {
  background: var(--accent-primary);
  border-color: transparent;
  color: var(--on-accent);
}
.vs-mk-btn-primary svg, .vs-mk-btn-primary:hover svg { color: currentColor; }
.vs-mk-btn-primary:hover {
  background: var(--accent-primary-hover);
  border-color: transparent;
}
.vs-mk-btn-sm {
  height: 28px;
  padding: 0 10px;
  font-size: 12px;
  border-radius: 7px;
}
.vs-mk-btn-icon { width: 28px; padding: 0; }
.vs-mk-btn:focus-visible { outline: 2px solid rgb(var(--accent-rgb) / 0.7); outline-offset: 2px; }

/* Brand Miniature Browser */
.vs-mk-brand-stage {
  border-bottom: 1px solid rgb(var(--ink) / 0.08);
  min-height: 146px;
  display: flex;
  flex-direction: column;
}
.vs-mk-browser-chrome {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 7px 11px;
  border-bottom: 1px solid rgba(128, 128, 128, 0.18);
}

/* Theme & Font & Icon & Effect & Audio Stages */
.vs-mk-theme-stage {
  padding: 15px;
}

.vs-mk-font-specimen {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.24;
  color: var(--text-primary);
  padding: 16px 14px;
  background: var(--bg-canvas);
  border: 1px solid rgb(var(--ink) / 0.07);
  border-radius: 10px;
  letter-spacing: -0.015em;
}

.vs-mk-icon-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(136px, 1fr));
  gap: 11px;
}
.vs-mk-icon-card {
  background: var(--bg-surface);
  border: 1px solid rgb(var(--ink) / 0.08);
  border-radius: 12px;
  padding: 13px 10px 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.vs-mk-icon-card:hover { border-color: rgb(var(--ink) / 0.18); }
.vs-mk-icon-stage {
  width: 54px;
  height: 54px;
  border-radius: 12px;
  background: var(--bg-canvas);
  border: 1px solid rgb(var(--ink) / 0.07);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 8px;
}
.vs-mk-icon-name {
  font-size: 11.5px;
  font-weight: 500;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vs-mk-effect-stage {
  height: 128px;
  background: radial-gradient(rgb(255 255 255 / 0.13) 1px, transparent 1.2px) 0 0 / 14px 14px, #19171d;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  border-bottom: 1px solid rgb(var(--ink) / 0.08);
}

.vs-mk-audio-stage {
  height: 116px;
  background: var(--bg-elevated);
  border-bottom: 1px solid rgb(var(--ink) / 0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 14px;
}
.vs-mk-eq {
  height: 28px;
  display: flex;
  align-items: flex-end;
  gap: 5px;
}
.vs-mk-eq span {
  width: 4px;
  border-radius: 99px;
  background: rgba(148, 163, 184, 0.35);
  transition: background 150ms ease;
}
.vs-mk-eq.playing span {
  background: var(--accent-success-text);
  animation: vsMkEqLevel 420ms cubic-bezier(0.22, 1, 0.36, 1) infinite alternate;
}
@keyframes vsMkEqLevel {
  from { transform: scaleY(0.35); }
  to { transform: scaleY(1.1); }
}

.vs-mk-audio-play {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  background: rgb(var(--ink) / 0.08);
  border: 1px solid rgb(var(--ink) / 0.16);
  color: var(--text-primary);
}
.vs-mk-audio-play:hover { background: rgb(var(--ink) / 0.14); }
.vs-mk-audio-play.active {
  background: rgba(16, 185, 129, 0.22);
  border-color: rgba(52, 211, 153, 0.5);
  color: var(--accent-success-text);
}

/* Prompts & Skills Inspectors */
.vs-mk-expand-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
  width: fit-content;
  margin-top: 2px;
}
.vs-mk-expand-btn:hover { color: var(--text-primary); }

.vs-mk-prompt-box {
  background: var(--bg-canvas);
  border: 1px solid rgb(var(--ink) / 0.08);
  border-radius: 10px;
  padding: 12px 13px;
  font-family: var(--font-mono);
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--text-secondary);
  white-space: pre-wrap;
  max-height: 220px;
  overflow-y: auto;
}

.vs-mk-cli-line {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--bg-canvas);
  border: 1px solid rgb(var(--ink) / 0.08);
  border-radius: 8px;
  padding: 6px 8px 6px 10px;
}
.vs-mk-cli-line code {
  flex: 1;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vs-mk-empty {
  padding: 56px 20px;
  text-align: center;
  color: var(--text-secondary);
  font-size: 13.5px;
}

/* ============================================================
   INTERACTIVE DEMO PREVIEW STAGE STYLES
   ============================================================ */
.vs-mk-demo-stage {
  position: relative;
  width: 100%;
  background: var(--bg-canvas);
  border-bottom: 1px solid rgb(var(--ink) / 0.08);
  overflow: hidden;
  user-select: none;
}

.vs-mk-demo-center {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.vs-mk-canvas-wrap {
  position: relative;
  width: 100%;
  height: 100%;
}
.vs-mk-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}
.vs-mk-stage-corner-hint {
  position: absolute;
  right: 10px;
  bottom: 8px;
  font-size: 10px;
  color: rgba(244, 246, 250, 0.52);
  background: rgba(9, 11, 18, 0.68);
  padding: 2px 7px;
  border-radius: 999px;
  pointer-events: none;
}

/* Spotlight Card */
.vs-mk-spotlight-box {
  position: relative;
  width: 100%;
  max-width: 248px;
  border-radius: 12px;
  padding: 13px 14px;
  border: 1px solid rgb(var(--ink) / 0.12);
  overflow: hidden;
  transition: border-color 140ms ease;
}
.vs-mk-spotlight-ring {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.vs-mk-mini-icon-pill {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* 3D Tilted Card */
.vs-mk-tilt-card {
  width: 196px;
  height: 112px;
  border-radius: 13px;
  border: 1px solid rgb(var(--ink) / 0.16);
  padding: 12px 14px;
  box-shadow: 0 18px 34px rgba(0, 0, 0, 0.45);
  transition: transform 120ms ease-out;
  transform-style: preserve-3d;
}
.vs-mk-tilt-inner {
  transform: translateZ(16px);
}

/* Shimmer Button */
.vs-mk-shimmer-btn {
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 10px 20px;
  border-radius: 999px;
  background: #172554;
  border: 1px solid rgba(96, 165, 250, 0.55);
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 600;
  transition: transform 100ms ease;
}
.vs-mk-shimmer-btn:active { transform: scale(0.96); }
.vs-mk-shimmer-sweep {
  position: absolute;
  inset: 0;
  background: linear-gradient(110deg, transparent 28%, rgb(var(--ink) / 0.38) 50%, transparent 72%);
  transform: translateX(-120%);
  animation: vsMkShimmer 2.4s ease-in-out infinite;
}
@keyframes vsMkShimmer {
  0% { transform: translateX(-120%); }
  60%, 100% { transform: translateX(130%); }
}

/* Border Beam */
.vs-mk-beam-outer {
  position: relative;
  width: 230px;
  padding: 1.5px;
  border-radius: 13px;
  overflow: hidden;
  background: rgb(var(--ink) / 0.08);
}
.vs-mk-beam-spinner {
  position: absolute;
  inset: -60%;
  background: conic-gradient(from 0deg, transparent 0deg, transparent 275deg, var(--beam-accent, var(--accent-primary)) 330deg, var(--accent-text) 355deg, transparent 360deg);
  animation: vsMkSpin 3.4s linear infinite;
}
@keyframes vsMkSpin {
  to { transform: rotate(360deg); }
}
.vs-mk-beam-inner {
  position: relative;
  z-index: 1;
  background: var(--bg-surface);
  border-radius: 11.5px;
  padding: 14px;
}

/* macOS Dock */
.vs-mk-dock-bar {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 16px;
  background: rgb(var(--ink) / 0.06);
  border: 1px solid rgb(var(--ink) / 0.14);
  backdrop-filter: blur(12px);
}
.vs-mk-dock-item {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid rgb(var(--ink) / 0.14);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1), border-color 150ms ease;
}

/* Marquee */
.vs-mk-marquee-track {
  width: 100%;
  overflow: hidden;
  mask-image: linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent);
}
.vs-mk-marquee-row {
  display: flex;
  gap: 8px;
  width: max-content;
  animation: vsMkMarquee 16s linear infinite;
}
.vs-mk-marquee-row.reverse {
  animation-direction: reverse;
  animation-duration: 20s;
}
.vs-mk-demo-stage:hover .vs-mk-marquee-row {
  animation-play-state: paused;
}
@keyframes vsMkMarquee {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}
.vs-mk-marquee-pill {
  padding: 5px 11px;
  border-radius: 999px;
  background: rgb(var(--ink) / 0.07);
  border: 1px solid rgb(var(--ink) / 0.12);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
}
.vs-mk-marquee-pill.subtle {
  color: var(--text-secondary);
  background: rgb(var(--ink) / 0.03);
}

/* Bento Grid */
.vs-mk-bento-stage {
  width: 100%;
  height: 100%;
  padding: 13px;
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  grid-template-rows: 1fr 1fr;
  gap: 8px;
}
.vs-mk-bento-tile {
  background: rgb(var(--ink) / 0.04);
  border: 1px solid rgb(var(--ink) / 0.09);
  border-radius: 10px;
  padding: 9px 10px;
  display: flex;
  flex-direction: column;
  transition: border-color 150ms ease, background 150ms ease;
}
.vs-mk-bento-tile.wide {
  grid-row: span 2;
  justify-content: space-between;
}
.vs-mk-bento-tile.lit {
  border-color: rgb(var(--accent-rgb) / 0.55);
  background: rgb(var(--accent-rgb) / 0.1);
}
.vs-mk-mini-bars {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 62px;
}
.vs-mk-mini-bars span {
  flex: 1;
  border-radius: 3px 3px 0 0;
  transition: height 220ms ease;
}

/* Aurora, Beams, Grain, Grid, Pearl, Paper */
.vs-mk-aurora-stage {
  position: relative;
  width: 100%;
  height: 100%;
  background: #080b14;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.vs-mk-aurora-blob {
  position: absolute;
  width: 190px;
  height: 120px;
  border-radius: 999px;
  filter: blur(36px);
  opacity: 0.65;
  animation: vsMkDrift 7s ease-in-out infinite alternate;
}
.vs-mk-aurora-blob.a {
  background: var(--accent-primary-hover);
  top: -20px;
  left: 10%;
}
.vs-mk-aurora-blob.b {
  background: #0ea5e9;
  bottom: -24px;
  right: 8%;
  animation-delay: -3s;
}
@keyframes vsMkDrift {
  from { transform: translate(0, 0) scale(1); }
  to { transform: translate(26px, 14px) scale(1.16); }
}
.vs-mk-aurora-glass {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.62);
  border: 1px solid rgb(var(--ink) / 0.18);
  backdrop-filter: blur(12px);
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
}

.vs-mk-beams-stage {
  position: relative;
  width: 100%;
  height: 100%;
  background: #080a10;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.vs-mk-beam-ray {
  position: absolute;
  top: -40%;
  width: 64px;
  height: 220%;
  transform: rotate(22deg);
  background: linear-gradient(180deg, rgba(96, 165, 250, 0.32), transparent 82%);
  filter: blur(12px);
  animation: vsMkRay 5s ease-in-out infinite alternate;
}
.vs-mk-beam-ray.r1 { left: 18%; }
.vs-mk-beam-ray.r2 { left: 46%; opacity: 0.85; animation-delay: -1.8s; }
.vs-mk-beam-ray.r3 { left: 72%; opacity: 0.6; animation-delay: -3.2s; }
@keyframes vsMkRay {
  from { transform: rotate(20deg) translateX(-10px); }
  to { transform: rotate(24deg) translateX(14px); }
}

.vs-mk-grain-stage {
  position: relative;
  width: 100%;
  height: 100%;
  background: radial-gradient(circle at 30% 25%, #1e293b, #0c0e14 75%);
  display: flex;
  align-items: center;
  justify-content: center;
}
.vs-mk-grain-overlay {
  position: absolute;
  inset: 0;
  opacity: 0.24;
  background-image: radial-gradient(rgb(var(--ink) / 0.32) 0.7px, transparent 0.7px);
  background-size: 4px 4px;
}

.vs-mk-grid-stage {
  width: 100%;
  height: 100%;
  background-color: #0b0e16;
  background-image: radial-gradient(rgba(148, 163, 184, 0.24) 1px, transparent 1px);
  background-size: 20px 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.vs-mk-grid-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 14px;
  border-radius: 10px;
  background: rgba(11, 14, 22, 0.88);
  border: 1px solid rgba(96, 165, 250, 0.35);
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
}

.vs-mk-pearl-stage {
  width: 100%;
  height: 100%;
  background: #f5f5f7;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.vs-mk-paper-stage {
  width: 100%;
  height: 100%;
  background: #f6f3ec;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

/* Animated Text Demos */
.vs-mk-split-text,
.vs-mk-blur-text {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: var(--text-primary);
}
.vs-mk-split-word {
  display: inline-block;
  opacity: 0;
  animation: vsMkSplitRise 460ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
@keyframes vsMkSplitRise {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
}

.vs-mk-blur-word {
  display: inline-block;
  opacity: 0;
  animation: vsMkBlurIn 540ms ease forwards;
}
@keyframes vsMkBlurIn {
  from { opacity: 0; filter: blur(9px); transform: translateY(5px); }
  to { opacity: 1; filter: blur(0); transform: translateY(0); }
}

.vs-mk-shiny-pill {
  position: relative;
  overflow: hidden;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgb(var(--ink) / 0.05);
  border: 1px solid rgb(var(--ink) / 0.12);
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.02em;
}
.vs-mk-shiny-glint {
  position: absolute;
  inset: 0;
  background: linear-gradient(105deg, transparent 30%, rgb(var(--ink) / 0.32) 50%, transparent 70%);
  transform: translateX(-120%);
  animation: vsMkShimmer 2.6s ease-in-out infinite;
}

.vs-mk-decrypt-text {
  font-family: var(--font-mono);
  font-size: 16px;
  font-weight: 700;
  color: var(--accent-text);
  letter-spacing: 0.08em;
}

.vs-mk-glitch-text {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
  text-shadow: -2px 0 rgba(56, 189, 248, 0.7), 2px 0 rgba(244, 63, 94, 0.65);
}

.vs-mk-replay-hint {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  color: rgba(244, 246, 250, 0.45);
}

.vs-mk-number-readout {
  font-size: 30px;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
}

.vs-mk-mini-pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-primary);
  background: rgb(var(--ink) / 0.08);
  border: 1px solid rgb(var(--ink) / 0.14);
}
.vs-mk-mini-pill-btn:hover { background: rgb(var(--ink) / 0.14); }

/* Sonner, Vaul, cmdk, Animated Beam */
.vs-mk-sonner-stack {
  position: relative;
  width: 100%;
  max-width: 236px;
  height: 52px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.vs-mk-sonner-item {
  position: absolute;
  bottom: 0;
  width: 100%;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 11px;
  border-radius: 10px;
  background: #171b26;
  border: 1px solid rgb(var(--ink) / 0.14);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);
  font-size: 11px;
  font-weight: 500;
  color: var(--text-primary);
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease;
}

.vs-mk-vaul-stage {
  position: relative;
  width: 100%;
  height: 100%;
  background: #0a0c12;
  overflow: hidden;
}
.vs-mk-vaul-bg {
  padding-top: 22px;
  display: flex;
  justify-content: center;
}
.vs-mk-vaul-sheet {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 0;
  background: var(--bg-control);
  border: 1px solid rgb(var(--ink) / 0.15);
  border-bottom: none;
  border-radius: 14px 14px 0 0;
  padding: 8px 14px 14px;
  transform: translateY(105%);
  transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
  cursor: pointer;
}
.vs-mk-vaul-sheet.open {
  transform: translateY(0);
}
.vs-mk-vaul-handle {
  width: 30px;
  height: 3.5px;
  border-radius: 99px;
  background: rgb(var(--ink) / 0.24);
  margin: 0 auto 8px;
}

.vs-mk-cmdk-box {
  width: 100%;
  max-width: 244px;
  background: var(--bg-surface);
  border: 1px solid rgb(var(--ink) / 0.14);
  border-radius: 11px;
  overflow: hidden;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
}
.vs-mk-cmdk-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 10px;
  border-bottom: 1px solid rgb(var(--ink) / 0.08);
  font-size: 10.5px;
  color: rgba(244, 246, 250, 0.5);
}
.vs-mk-cmdk-head span { flex: 1; }
.vs-mk-kbd {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 9.5px;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgb(var(--ink) / 0.08);
  color: var(--text-secondary);
}
.vs-mk-cmdk-list {
  padding: 4px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.vs-mk-cmdk-row {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 8px;
  border-radius: 7px;
  font-size: 10.5px;
  color: var(--text-secondary);
}
.vs-mk-cmdk-row.active {
  background: rgb(var(--accent-rgb) / 0.2);
  color: #ffffff;
}

.vs-mk-beam-svg {
  width: 100%;
  max-width: 270px;
  height: 114px;
}
.vs-mk-svg-flow {
  stroke-dasharray: 38 140;
  animation: vsMkDash 2.1s linear infinite;
}
.vs-mk-svg-flow.delay { animation-delay: -0.7s; }
.vs-mk-svg-flow.delay2 { animation-delay: -1.35s; }
@keyframes vsMkDash {
  from { stroke-dashoffset: 178; }
  to { stroke-dashoffset: 0; }
}

/* Foundation Mini Widgets */
.vs-mk-mini-panel {
  width: 100%;
  max-width: 244px;
  background: var(--bg-surface);
  border: 1px solid rgb(var(--ink) / 0.12);
  border-radius: 11px;
  overflow: hidden;
}
.vs-mk-acc-row { border-bottom: 1px solid rgb(var(--ink) / 0.07); }
.vs-mk-acc-row:last-child { border-bottom: none; }
.vs-mk-acc-trigger {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 11px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-primary);
}
.vs-mk-acc-body {
  padding: 0 11px 9px;
  font-size: 10px;
  color: var(--text-secondary);
  line-height: 1.45;
}
.vs-mk-mini-tabbar {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3px;
  background: var(--bg-canvas);
  padding: 3px;
  border-radius: 8px;
}
.vs-mk-mini-tab {
  font-size: 10.5px;
  font-weight: 500;
  padding: 4px 6px;
  border-radius: 6px;
  color: var(--text-secondary);
}
.vs-mk-mini-tab.active {
  background: #232838;
  color: #ffffff;
}
.vs-mk-mini-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(6, 8, 14, 0.72);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
}
.vs-mk-mini-dialog {
  width: 204px;
  background: var(--bg-control);
  border: 1px solid rgb(var(--ink) / 0.16);
  border-radius: 11px;
  padding: 11px 12px;
}
.vs-mk-switch-row {
  width: 222px;
  background: var(--bg-surface);
  border: 1px solid rgb(var(--ink) / 0.12);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.vs-mk-switch-track {
  width: 38px;
  height: 22px;
  border-radius: 999px;
  padding: 2px;
  display: flex;
  align-items: center;
  transition: background 160ms ease;
}
.vs-mk-switch-thumb {
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: #ffffff;
  transition: transform 160ms ease;
}
.vs-mk-switch-track.on .vs-mk-switch-thumb {
  transform: translateX(16px);
}
.vs-mk-iphone-frame {
  width: 114px;
  height: 132px;
  border-radius: 18px;
  background: var(--bg-surface);
  border: 2px solid rgb(var(--ink) / 0.22);
  padding: 8px 9px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.vs-mk-iphone-island {
  width: 34px;
  height: 7px;
  border-radius: 99px;
  background: #050608;
}

/* Blueprints */
.vs-mk-bp-stage {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #0d1018;
  overflow: hidden;
}
.vs-mk-bp-stage.light {
  background: #f5f5f7;
}
.vs-mk-bp-topnav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 7px 12px;
  border-bottom: 1px solid rgb(var(--ink) / 0.08);
}
.vs-mk-bp-topnav.light {
  border-bottom-color: rgba(0, 0, 0, 0.08);
  background: rgb(var(--ink) / 0.72);
}
.vs-mk-glass-nav-pill {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 5px 8px 5px 12px;
  border-radius: 999px;
  background: rgb(var(--ink) / 0.08);
  border: 1px solid rgb(var(--ink) / 0.18);
  backdrop-filter: blur(12px);
}
.vs-mk-glass-nav-link {
  font-size: 9.5px;
  color: var(--text-secondary);
  padding: 3px 8px;
  border-radius: 999px;
}
.vs-mk-glass-nav-link.active {
  background: rgb(var(--ink) / 0.16);
  color: #ffffff;
}
.vs-mk-price-toggle {
  display: inline-flex;
  background: rgb(var(--ink) / 0.06);
  border: 1px solid rgb(var(--ink) / 0.1);
  border-radius: 999px;
  padding: 2px;
  font-size: 9.5px;
  color: var(--text-secondary);
}
.vs-mk-price-toggle span {
  padding: 3px 9px;
  border-radius: 999px;
}
.vs-mk-price-toggle span.active {
  background: var(--accent-primary-hover);
  color: var(--on-accent);
  font-weight: 600;
}
.vs-mk-split-handle {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: var(--accent-text);
  pointer-events: none;
}
.vs-mk-split-handle span {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: var(--accent-primary-hover);
  border: 2px solid #ffffff;
}
`;
