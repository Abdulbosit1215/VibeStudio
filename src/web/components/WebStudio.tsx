import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { domToPng } from 'modern-screenshot';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowUpRight,
  Bold,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  Layers,
  MapPin,
  Maximize2,
  Minus,
  Monitor,
  MousePointerClick,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  SlidersHorizontal,
  Smartphone,
  Square,
  Tablet,
  Trash2,
  X,
  Undo2,
  Redo2,
} from 'lucide-react';
import type {
  AnnotationMark,
  DomLayerNode,
  HoveredElementInfo,
  ProjectInfo,
  SelectedElementInfo,
  VisualEdit,
} from '../../shared/types';
import { compositeMarksOnDataUrl, rgbToHex } from '../lib/api';
import { AnnotationOverlay, type AnnotationTool } from './AnnotationOverlay';
import { ColorPickerTrigger } from './ColorPickerPopover';
import { useScrollEdges } from '../lib/useScrollEdges';

export interface LiveMarketPreview {
  label: string;
  cssText?: string;
  font?: {
    id: string;
    family: string;
    cdnCssUrl: string;
  };
  agentPromptNote: string;
}

interface WebStudioProps {
  project: ProjectInfo;
  editsRestore?: { seq: number; prev: VisualEdit[]; next: VisualEdit[] } | null;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  edits: VisualEdit[];
  onChangeEdits: (edits: VisualEdit[]) => void;
  onSyncEdits: () => Promise<void>;
  highlightSelector?: string | null;
  onClearHighlight?: () => void;
  liveMarketPreview?: LiveMarketPreview | null;
  onClearLiveMarketPreview?: () => void;
  pendingEffectStyles?: { name: string; styles: Record<string, string> } | null;
  onConsumedPendingEffect?: () => void;
  onOpenMarket?: () => void;
  onSendPreviewToAgent?: () => Promise<void>;
  onSelectedElementSummary?: (summary: string | undefined) => void;
  onOpenShowAgent: (draft: {
    workspace: 'web';
    title: string;
    targetUrl: string;
    viewport: { width: number; height: number; preset: string };
    element?: {
      selector: string;
      tag: string;
      textPreview?: string;
      computedStyles?: Record<string, string>;
      sourceHint?: SelectedElementInfo['sourceHint'];
      outerHtmlPreview?: string;
    };
    marks: AnnotationMark[];
    attachedEdits: VisualEdit[];
    screenshotDataUrl?: string;
    beforeDataUrl?: string;
  }) => void;
  onToast: (msg: string) => void;
  /** Set to take an "after" shot of the fixed page, at the viewport the note was made in. */
  afterCaptureRequest?: { id: string; viewport?: { width: number; height: number; preset: string } } | null;
  /** Called once per request: the shot, or null if the page could not be captured. */
  onAfterCaptured?: (
    id: string,
    shot: { dataUrl: string; viewport: { width: number; height: number; preset: string } } | null,
  ) => void;
}

/**
 * The colour a browser paints behind the page. Captures are PNGs, so without it any area the
 * site leaves unpainted comes out transparent and looks black on a dark background.
 */
function pageBackground(doc: Document): string {
  const view = doc.defaultView;
  const isPainted = (c: string | undefined) => !!c && c !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(c);
  for (const el of [doc.body, doc.documentElement]) {
    const color = el && view ? view.getComputedStyle(el).backgroundColor : undefined;
    if (isPainted(color)) return color!;
  }
  // Nothing painted: browsers show white, or the dark canvas when the page opts into dark.
  const scheme = view ? view.getComputedStyle(doc.documentElement).colorScheme : '';
  return /^dark\b/.test(scheme || '') ? '#121212' : '#ffffff';
}

/** How long to wait for the reloaded page before giving up on an after shot. */
const AFTER_CAPTURE_TIMEOUT_MS = 15_000;
/** Time for web fonts, images and entrance animations to settle before the after shot. */
const AFTER_CAPTURE_SETTLE_MS = 700;

type ViewportPresetId = 'full' | 'desktop' | 'tablet' | 'mobile';

const VIEWPORT_PRESETS: Array<{
  id: ViewportPresetId;
  label: string;
  width: number;
  height: number;
  icon: React.ComponentType<{ size?: number }>;
}> = [
  { id: 'full', label: 'Full screen', width: 0, height: 0, icon: Maximize2 },
  { id: 'desktop', label: 'Desktop', width: 1440, height: 900, icon: Monitor },
  { id: 'tablet', label: 'Tablet', width: 768, height: 1024, icon: Tablet },
  { id: 'mobile', label: 'Phone', width: 390, height: 844, icon: Smartphone },
];

const FONT_CARDS = [
  { label: 'Modern Sans', family: 'Inter, system-ui, sans-serif', sample: 'Clean & modern' },
  { label: 'Geometric', family: '"Space Grotesk", "Plus Jakarta Sans", sans-serif', sample: 'Bold & crisp' },
  { label: 'Editorial', family: 'Georgia, "Playfair Display", serif', sample: 'Classic serif' },
  { label: 'Technical', family: '"JetBrains Mono", monospace', sample: 'Mono & data' },
];

const RADIUS_PRESETS = [
  { label: 'Sharp', value: '0px' },
  { label: 'Soft', value: '8px' },
  { label: 'Round', value: '16px' },
  { label: 'Pill', value: '999px' },
];

const SHADOW_PRESETS = [
  { label: 'Flat', value: 'none' },
  { label: 'Soft', value: '0 4px 14px rgba(0, 0, 0, 0.16)' },
  { label: 'Floating', value: '0 14px 36px rgba(0, 0, 0, 0.34)' },
  { label: 'Glow', value: '0 0 26px rgba(59, 130, 246, 0.45)' },
];

const PADDING_PRESETS = [
  { label: 'None', value: '0px' },
  { label: 'Tight', value: '8px 12px' },
  { label: 'Cozy', value: '14px 20px' },
  { label: 'Roomy', value: '24px 32px' },
];

function parsePx(val: string | undefined, fallback = 16): number {
  if (!val) return fallback;
  const n = parseFloat(val);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

/** The parts of a selection that change with the screen size. */
interface SelectionStyles {
  selector: string;
  rect: SelectedElementInfo['rect'];
  computedStyles: Record<string, string>;
  inlineStyles: Record<string, string>;
  cssSnippet: string;
}

function pickStyles(s: SelectionStyles): Pick<SelectedElementInfo, 'rect' | 'computedStyles' | 'inlineStyles' | 'cssSnippet'> {
  return { rect: s.rect, computedStyles: s.computedStyles, inlineStyles: s.inlineStyles, cssSnippet: s.cssSnippet };
}

export const WebStudio: React.FC<WebStudioProps> = ({
  project,
  edits,
  onChangeEdits,
  onSyncEdits,
  highlightSelector,
  onClearHighlight,
  liveMarketPreview,
  onClearLiveMarketPreview,
  pendingEffectStyles,
  onConsumedPendingEffect,
  onOpenMarket,
  onSendPreviewToAgent,
  onSelectedElementSummary,
  onOpenShowAgent,
  onToast,
  afterCaptureRequest,
  onAfterCaptured,
  editsRestore,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  // Capture asks the page for the selection's current styles; replies are matched by request id.
  const styleRequestsRef = useRef(new Map<string, (styles: SelectionStyles | null) => void>());
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);

  // Full-screen first: drawers stay closed until user clicks an element or opens them!
  const [showOutlineDrawer, setShowOutlineDrawer] = useState(false);
  const dockRef = useScrollEdges<HTMLDivElement>();
  const [outlineTab, setOutlineTab] = useState<'sections' | 'theme'>('sections');
  const [showCustomizeDrawer, setShowCustomizeDrawer] = useState(false);
  const [customizeTab, setCustomizeTab] = useState<'style' | 'changes'>('style');
  const [showCodePeek, setShowCodePeek] = useState(true);
  const [codePeekTab, setCodePeekTab] = useState<'html' | 'css'>('html');
  const [drawerCodeOpen, setDrawerCodeOpen] = useState(false);

  const [bridgeMode, setBridgeMode] = useState<'inspect' | 'interact'>('inspect');
  const [annotationTool, setAnnotationTool] = useState<AnnotationTool>('off');
  const [marks, setMarks] = useState<AnnotationMark[]>([]);
  const [presetId, setPresetId] = useState<ViewportPresetId>('full');
  const [containerSize, setContainerSize] = useState({ width: 1280, height: 800 });
  const [reloadKey, setReloadKey] = useState(0);

  const [domTree, setDomTree] = useState<DomLayerNode | null>(null);
  const [pageColors, setPageColors] = useState<string[]>([]);
  const [treeSearch, setTreeSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set(['body']));
  const [hoveredEl, setHoveredEl] = useState<HoveredElementInfo | null>(null);
  const [selectedEl, setSelectedEl] = useState<SelectedElementInfo | null>(null);
  const [textDraft, setTextDraft] = useState('');
  const [cssVars, setCssVars] = useState<Record<string, string>>(project.cssVariables || {});
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    setCssVars(project.cssVariables || {});
    setSelectedEl(null);
    setHoveredEl(null);
    setShowCustomizeDrawer(false);
    onSelectedElementSummary?.(undefined);
  }, [project.rootDir, project.cssVariables, onSelectedElementSummary]);

  useEffect(() => {
    if (!selectedEl) {
      onSelectedElementSummary?.(undefined);
      return;
    }
    onSelectedElementSummary?.(
      `${selectedEl.friendlyName} (${selectedEl.selector}) | size ${selectedEl.rect.width}x${selectedEl.rect.height}px | bg ${selectedEl.computedStyles.backgroundColor || 'transparent'} | color ${selectedEl.computedStyles.color || 'inherit'} | font ${selectedEl.computedStyles.fontFamily || 'sans'} ${selectedEl.computedStyles.fontSize || ''}`,
    );
  }, [selectedEl, onSelectedElementSummary]);

  // Measure canvas container so device frames ALWAYS auto-fit with zero clipping!
  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r) setContainerSize({ width: r.width, height: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const activePreset = useMemo(
    () => VIEWPORT_PRESETS.find((p) => p.id === presetId) || VIEWPORT_PRESETS[0],
    [presetId],
  );

  // Auto-fit scale when viewing Desktop/Tablet/Phone inside the workspace
  const deviceScale = useMemo(() => {
    if (presetId === 'full') return 1;
    const availW = Math.max(320, containerSize.width - 40);
    const availH = Math.max(320, containerSize.height - 102);
    return Math.min(1, availW / activePreset.width, availH / activePreset.height);
  }, [activePreset.height, activePreset.width, containerSize.height, containerSize.width, presetId]);

  const iframeSrc = useMemo(() => {
    if (project.devUrl) return `/proxy/?_vs=${reloadKey}`;
    return `/preview/?_vs=${reloadKey}`;
  }, [project.devUrl, project.rootDir, reloadKey]);

  const sendToBridge = useCallback((type: string, payload?: unknown) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ target: 'vibestudio-bridge', type, payload }, '*');
  }, []);

  const reapplyAllEdits = useCallback(() => {
    for (const edit of edits) {
      if (edit.mode === 'css-var' && edit.property) {
        sendToBridge('vs:apply-css-var', { name: edit.property, value: edit.after });
      } else if (edit.mode === 'style' && edit.property) {
        sendToBridge('vs:apply-style', {
          selector: edit.selector,
          property: edit.property,
          value: edit.after,
        });
      } else if (edit.mode === 'text') {
        sendToBridge('vs:apply-text', { selector: edit.selector, value: edit.after });
      }
    }
  }, [edits, sendToBridge]);

  // After undo/redo: revert edits that disappeared, then re-apply the restored list on the live page.
  useEffect(() => {
    if (!editsRestore) return;
    const keyOf = (e: VisualEdit) => `${e.mode}|${e.selector}|${e.property || ''}`;
    const nextById = new Map(editsRestore.next.map((e) => [e.id, e]));
    const removed = editsRestore.prev.filter((e) => {
      const match = nextById.get(e.id);
      return !match || match.after !== e.after;
    });
    for (const edit of [...removed].reverse()) {
      if (editsRestore.next.some((n) => keyOf(n) === keyOf(edit) && n.id === edit.id)) continue;
      if (edit.mode === 'css-var' && edit.property) {
        sendToBridge('vs:apply-css-var', { name: edit.property, value: edit.before });
        setCssVars((prev) => ({ ...prev, [edit.property!]: edit.before }));
      } else if (edit.mode === 'style' && edit.property) {
        sendToBridge('vs:apply-style', { selector: edit.selector, property: edit.property, value: '' });
      } else if (edit.mode === 'text') {
        sendToBridge('vs:apply-text', { selector: edit.selector, value: edit.before });
      }
    }
    for (const edit of editsRestore.next) {
      if (edit.mode === 'css-var' && edit.property) {
        sendToBridge('vs:apply-css-var', { name: edit.property, value: edit.after });
        setCssVars((prev) => ({ ...prev, [edit.property!]: edit.after }));
      } else if (edit.mode === 'style' && edit.property) {
        sendToBridge('vs:apply-style', { selector: edit.selector, property: edit.property, value: edit.after });
      } else if (edit.mode === 'text') {
        sendToBridge('vs:apply-text', { selector: edit.selector, value: edit.after });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editsRestore?.seq]);

  // Push live Market Brand Style / Color Scheme / Fontsource Font into the website preview
  const applyLiveMarketPreview = useCallback(() => {
    if (!liveMarketPreview) {
      sendToBridge('vs:apply-site-theme', { cssText: '' });
      return;
    }
    if (liveMarketPreview.cssText) {
      sendToBridge('vs:apply-site-theme', { cssText: liveMarketPreview.cssText });
    }
    if (liveMarketPreview.font) {
      sendToBridge('vs:load-font', {
        ...liveMarketPreview.font,
        scope: 'site',
      });
    }
  }, [liveMarketPreview, sendToBridge]);

  useEffect(() => {
    applyLiveMarketPreview();
  }, [applyLiveMarketPreview]);

  // Apply chosen live CSS effect to selected element
  useEffect(() => {
    if (pendingEffectStyles && selectedEl) {
      sendToBridge('vs:apply-effect', { styles: pendingEffectStyles.styles });
      const newEdits: VisualEdit[] = Object.entries(pendingEffectStyles.styles).map(
        ([prop, val], idx) => ({
          id: `ed_fx_${Date.now().toString(36)}_${idx}`,
          selector: selectedEl.selector,
          elementLabel: selectedEl.friendlyName || selectedEl.tag,
          timestamp: new Date().toISOString(),
          mode: 'style',
          property: prop,
          before: selectedEl.computedStyles[prop] || '',
          after: val,
          synced: false,
        }),
      );
      onChangeEdits([...edits, ...newEdits]);
      onToast(`Applied "${pendingEffectStyles.name}" to ${selectedEl.roleLabel}`);
      onConsumedPendingEffect?.();
    }
  }, [edits, onChangeEdits, onConsumedPendingEffect, onToast, pendingEffectStyles, selectedEl, sendToBridge]);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      // Only the previewed page's own window may talk to the studio; any other frame is ignored.
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const msg = event.data;
      if (!msg || msg.source !== 'vibestudio-bridge') return;

      if (msg.type === 'bridge:ready') {
        sendToBridge('vs:set-mode', { mode: bridgeMode });
        sendToBridge('vs:get-tree');
        if (Array.isArray(msg.payload?.pageColors)) {
          setPageColors(msg.payload.pageColors);
        }
        reapplyAllEdits();
        applyLiveMarketPreview();
        takeAfterShotWhenReady();
      } else if (msg.type === 'dom:tree') {
        setDomTree(msg.payload?.tree || null);
        if (Array.isArray(msg.payload?.pageColors)) {
          setPageColors(msg.payload.pageColors);
        }
      } else if (msg.type === 'element:hovered') {
        setHoveredEl(msg.payload as HoveredElementInfo | null);
      } else if (msg.type === 'element:selected') {
        const info = msg.payload as SelectedElementInfo;
        setSelectedEl(info);
        setTextDraft(info.textContent || '');
        setShowCustomizeDrawer(true);
        setCustomizeTab('style');
      } else if (msg.type === 'element:rect') {
        setSelectedEl((prev) => (prev ? { ...prev, rect: msg.payload } : null));
      } else if (msg.type === 'element:styles') {
        const payload = (msg.payload || {}) as Partial<SelectionStyles> & { requestId?: string };
        const styles = payload.selector && payload.computedStyles ? (payload as SelectionStyles) : null;
        if (styles) {
          setSelectedEl((prev) => (prev && prev.selector === styles.selector ? { ...prev, ...pickStyles(styles) } : prev));
        }
        if (payload.requestId) {
          const resolve = styleRequestsRef.current.get(payload.requestId);
          styleRequestsRef.current.delete(payload.requestId);
          resolve?.(styles);
        }
      } else if (msg.type === 'key:history') {
        if (msg.payload?.redo) onRedo?.();
        else onUndo?.();
      } else if (msg.type === 'element:text-edited') {
        const { selector, elementLabel, before, after } = msg.payload || {};
        if (!selector || before === after) return;
        const nextEdit: VisualEdit = {
          id: `ed_${Date.now().toString(36)}`,
          selector,
          elementLabel: elementLabel || selector,
          timestamp: new Date().toISOString(),
          mode: 'text',
          before,
          after,
          synced: false,
        };
        onChangeEdits([...edits, nextEdit]);
        onToast('Text updated on page');
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [bridgeMode, edits, onChangeEdits, onToast, onUndo, onRedo, reapplyAllEdits, sendToBridge]);

  useEffect(() => {
    sendToBridge('vs:set-mode', { mode: annotationTool !== 'off' ? 'interact' : bridgeMode });
  }, [bridgeMode, annotationTool, sendToBridge]);

  useEffect(() => {
    if (highlightSelector) {
      sendToBridge('vs:select-selector', { selector: highlightSelector, scroll: true });
      onClearHighlight?.();
    }
  }, [highlightSelector, onClearHighlight, sendToBridge]);

  // Escape clears selection / closes annotation mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (annotationTool !== 'off') {
          setAnnotationTool('off');
        } else if (selectedEl) {
          setSelectedEl(null);
          setShowCustomizeDrawer(false);
          sendToBridge('vs:clear-selection');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [annotationTool, selectedEl, sendToBridge]);

  const recordStyleEdit = (property: string, value: string) => {
    if (!selectedEl) return;
    const before =
      selectedEl.inlineStyles[property] || selectedEl.computedStyles[property] || '';
    sendToBridge('vs:apply-style', { selector: selectedEl.selector, property, value });

    const existingIdx = edits.findIndex(
      (e) => e.mode === 'style' && e.selector === selectedEl.selector && e.property === property,
    );
    const label = selectedEl.friendlyName || selectedEl.tag;
    if (existingIdx >= 0) {
      const updated = [...edits];
      updated[existingIdx] = {
        ...updated[existingIdx],
        after: value,
        timestamp: new Date().toISOString(),
        synced: false,
      };
      onChangeEdits(updated);
    } else {
      onChangeEdits([
        ...edits,
        {
          id: `ed_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          selector: selectedEl.selector,
          elementLabel: label,
          timestamp: new Date().toISOString(),
          mode: 'style',
          property,
          before,
          after: value,
          synced: false,
        },
      ]);
    }
  };

  const recordTextEdit = () => {
    if (!selectedEl) return;
    const before = selectedEl.textContent || '';
    const after = textDraft;
    if (before === after) return;
    sendToBridge('vs:apply-text', { selector: selectedEl.selector, value: after });
    onChangeEdits([
      ...edits,
      {
        id: `ed_${Date.now().toString(36)}`,
        selector: selectedEl.selector,
        elementLabel: selectedEl.friendlyName || selectedEl.tag,
        timestamp: new Date().toISOString(),
        mode: 'text',
        before,
        after,
        synced: false,
      },
    ]);
    onToast('Text updated — click Save Changes to write it to your files');
  };

  const recordCssVarEdit = (varName: string, nextVal: string) => {
    const before = cssVars[varName] || '';
    setCssVars((prev) => ({ ...prev, [varName]: nextVal }));
    sendToBridge('vs:apply-css-var', { name: varName, value: nextVal });

    const existingIdx = edits.findIndex(
      (e) => e.mode === 'css-var' && e.property === varName,
    );
    if (existingIdx >= 0) {
      const updated = [...edits];
      updated[existingIdx] = {
        ...updated[existingIdx],
        after: nextVal,
        timestamp: new Date().toISOString(),
        synced: false,
      };
      onChangeEdits(updated);
    } else {
      onChangeEdits([
        ...edits,
        {
          id: `ed_${Date.now().toString(36)}`,
          selector: ':root',
          elementLabel: `Theme color (${varName})`,
          timestamp: new Date().toISOString(),
          mode: 'css-var',
          property: varName,
          before,
          after: nextVal,
          synced: false,
        },
      ]);
    }
  };

  const revertEdit = (edit: VisualEdit) => {
    if (edit.mode === 'css-var' && edit.property) {
      sendToBridge('vs:apply-css-var', { name: edit.property, value: edit.before });
      setCssVars((prev) => ({ ...prev, [edit.property!]: edit.before }));
    } else if (edit.mode === 'style' && edit.property) {
      sendToBridge('vs:apply-style', {
        selector: edit.selector,
        property: edit.property,
        value: '',
      });
    } else if (edit.mode === 'text') {
      sendToBridge('vs:apply-text', { selector: edit.selector, value: edit.before });
    }
    onChangeEdits(edits.filter((e) => e.id !== edit.id));
  };

  /** The previewed page as a PNG, without the studio's own overlays. Null if it cannot be read. */
  const capturePage = async (width: number, height: number): Promise<string | null> => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc?.documentElement) return null;
    sendToBridge('vs:hide-overlays', { hidden: true });
    try {
      await new Promise((r) => setTimeout(r, 40));
      return await domToPng(doc.documentElement, {
        width,
        height,
        scale: 1,
        backgroundColor: pageBackground(doc),
        filter: (node) => !(node instanceof Element && node.hasAttribute('data-vibestudio-internal')),
      });
    } catch (err) {
      console.warn('[VibeStudio] Page capture failed:', err);
      return null;
    } finally {
      sendToBridge('vs:hide-overlays', { hidden: false });
    }
  };

  // Reads the selected element's styles again from the live page, so a note sent after a
  // screen-size switch describes the same breakpoint as its screenshot (#6).
  const refreshSelectionStyles = (): Promise<SelectionStyles | null> =>
    new Promise((resolve) => {
      const requestId = `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const timer = window.setTimeout(() => {
        styleRequestsRef.current.delete(requestId);
        resolve(null);
      }, 800);
      styleRequestsRef.current.set(requestId, (styles) => {
        window.clearTimeout(timer);
        resolve(styles);
      });
      sendToBridge('vs:refresh-selection', { requestId });
    });

  const captureAndShowAgent = async () => {
    setCapturing(true);
    let element = selectedEl;
    if (element) {
      const fresh = await refreshSelectionStyles();
      if (fresh && fresh.selector === element.selector) {
        element = { ...element, ...pickStyles(fresh) };
      }
    }
    let screenshotDataUrl: string | undefined;
    let beforeDataUrl: string | undefined;
    const captureW = presetId === 'full' ? Math.round(containerSize.width) : activePreset.width;
    const captureH = presetId === 'full' ? Math.round(containerSize.height) : activePreset.height;

    try {
      const rawPng = await capturePage(captureW, captureH);
      if (rawPng) {
        // The clean page is the fair "before" for reviewing the fix; the marked copy goes to the agent.
        beforeDataUrl = rawPng;
        screenshotDataUrl = await compositeMarksOnDataUrl(rawPng, marks);
      }
    } catch {
      // A failed capture still sends the note, just without a picture.
    } finally {
      setCapturing(false);
    }

    onOpenShowAgent({
      workspace: 'web',
      title: element
        ? `Update ${element.friendlyName}`
        : 'Visual change on website',
      targetUrl: project.devUrl || project.entryHtml || 'index.html',
      viewport: {
        width: captureW,
        height: captureH,
        preset: activePreset.label,
      },
      element: element
        ? {
            selector: element.selector,
            tag: element.tag,
            textPreview: element.textContent,
            computedStyles: element.computedStyles,
            sourceHint: element.sourceHint,
            outerHtmlPreview: element.outerHtmlPreview,
          }
        : undefined,
      marks,
      attachedEdits: edits,
      screenshotDataUrl,
      beforeDataUrl,
    });
  };

  // After shot: match the note's viewport, reload so the agent's code change is live,
  // wait for the page to report in and settle, then capture it without marks.
  const afterPendingRef = useRef<{ id: string; viewport: { width: number; height: number; preset: string } } | null>(null);
  const afterTimerRef = useRef<number | undefined>(undefined);
  const onAfterCapturedRef = useRef(onAfterCaptured);
  onAfterCapturedRef.current = onAfterCaptured;
  const containerSizeRef = useRef(containerSize);
  containerSizeRef.current = containerSize;

  const finishAfterCapture = useCallback(
    (shot: { dataUrl: string; viewport: { width: number; height: number; preset: string } } | null) => {
      const pending = afterPendingRef.current;
      if (!pending) return;
      afterPendingRef.current = null;
      window.clearTimeout(afterTimerRef.current);
      onAfterCapturedRef.current?.(pending.id, shot);
    },
    [],
  );

  useEffect(() => {
    if (!afterCaptureRequest) return;
    const wanted = afterCaptureRequest.viewport;
    const preset =
      (wanted && VIEWPORT_PRESETS.find((p) => p.id !== 'full' && p.width === wanted.width && p.height === wanted.height)) ||
      VIEWPORT_PRESETS[0];
    afterPendingRef.current = {
      id: afterCaptureRequest.id,
      viewport:
        preset.id === 'full'
          ? { width: 0, height: 0, preset: preset.label } // filled in from the canvas size at capture time
          : { width: preset.width, height: preset.height, preset: preset.label },
    };
    setPresetId(preset.id);
    setAnnotationTool('off');
    setReloadKey((k) => k + 1);
    window.clearTimeout(afterTimerRef.current);
    afterTimerRef.current = window.setTimeout(() => finishAfterCapture(null), AFTER_CAPTURE_TIMEOUT_MS);
    return () => window.clearTimeout(afterTimerRef.current);
  }, [afterCaptureRequest, finishAfterCapture]);

  // Leaving the Editor drops a pending after shot here; the App tells the user it was cancelled.
  // Without this, the settle timer below fired after unmount and reported a false failure.
  const settleTimerRef = useRef<number | undefined>(undefined);
  useEffect(
    () => () => {
      afterPendingRef.current = null;
      window.clearTimeout(afterTimerRef.current);
      window.clearTimeout(settleTimerRef.current);
    },
    [],
  );

  const takeAfterShotWhenReady = () => {
    const pending = afterPendingRef.current;
    if (!pending) return;
    window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(async () => {
      if (afterPendingRef.current !== pending) return;
      const viewport =
        pending.viewport.width > 0
          ? pending.viewport
          : {
              width: Math.round(containerSizeRef.current.width),
              height: Math.round(containerSizeRef.current.height),
              preset: pending.viewport.preset,
            };
      const dataUrl = await capturePage(viewport.width, viewport.height);
      finishAfterCapture(dataUrl ? { dataUrl, viewport } : null);
    }, AFTER_CAPTURE_SETTLE_MS);
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderTree = (node: DomLayerNode, depth = 0): React.ReactNode => {
    const query = treeSearch.trim().toLowerCase();
    const selfMatch =
      !query ||
      node.tag.toLowerCase().includes(query) ||
      (node.textPreview || '').toLowerCase().includes(query) ||
      (node.domId || '').toLowerCase().includes(query);

    const renderedChildren = node.children.map((c) => renderTree(c, depth + 1)).filter(Boolean);
    if (!selfMatch && renderedChildren.length === 0) return null;

    const isExpanded = expandedIds.has(node.id) || depth < 2 || Boolean(query);
    const isSelected = selectedEl?.selector === node.selector;

    return (
      <div key={node.id}>
        <div
          className={`vs-tree-row ${isSelected ? 'selected' : ''}`}
          style={{ paddingLeft: 6 + depth * 12 }}
          onClick={() => sendToBridge('vs:select-selector', { selector: node.selector, scroll: true })}
        >
          <span
            style={{ width: 14, display: 'inline-flex', justifyContent: 'center', flexShrink: 0 }}
            onClick={(e) => {
              e.stopPropagation();
              toggleExpand(node.id);
            }}
          >
            {node.children.length > 0 ? (
              isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />
            ) : null}
          </span>
          <span style={{ fontWeight: 500, color: isSelected ? '#ffffff' : 'var(--text-primary)' }}>
            {node.tag}
          </span>
          {node.textPreview && (
            <span
              style={{
                fontSize: 11,
                color: 'var(--text-muted)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              “{node.textPreview}”
            </span>
          )}
          <span style={{ flex: 1 }} />
          <button
            title={node.hidden ? 'Show item' : 'Hide item'}
            className="vs-icon-btn-sm"
            style={{ width: 20, height: 20, opacity: node.hidden ? 1 : 0.45 }}
            onClick={(e) => {
              e.stopPropagation();
              sendToBridge('vs:toggle-visibility', { selector: node.selector });
            }}
          >
            {node.hidden ? <EyeOff size={11} /> : <Eye size={11} />}
          </button>
        </div>
        {isExpanded && renderedChildren}
      </div>
    );
  };

  // Compute floating Quick-Edit bar coordinates right above the selected element
  const quickBarPos = useMemo(() => {
    if (!selectedEl || annotationTool !== 'off') return null;
    const r = selectedEl.rect;
    if (r.width === 0 && r.height === 0) return null;
    const top = r.y > 58 ? r.y - 48 : Math.min(containerSize.height - 130, r.y + r.height + 10);
    const left = Math.max(12, Math.min(containerSize.width - 420, r.x));
    return { top, left };
  }, [annotationTool, containerSize.height, containerSize.width, selectedEl]);

  const cs = selectedEl?.computedStyles || {};
  const fontSizePx = parsePx(selectedEl?.inlineStyles.fontSize || cs.fontSize, 16);
  const radiusPx = parsePx(selectedEl?.inlineStyles.borderRadius || cs.borderRadius, 0);
  const padPx = parsePx(selectedEl?.inlineStyles.paddingTop || cs.paddingTop, 0);
  const unsyncedCount = edits.filter((e) => !e.synced).length;
  const liveCodeTarget = hoveredEl || (selectedEl ? {
    selector: selectedEl.selector,
    friendlyName: selectedEl.friendlyName,
    roleLabel: selectedEl.roleLabel,
    tag: selectedEl.tag,
    rect: selectedEl.rect,
    formattedCode: selectedEl.formattedCode,
    cssSnippet: selectedEl.cssSnippet,
    sourceHint: selectedEl.sourceHint,
    color: cs.color || '',
    backgroundColor: cs.backgroundColor || '',
    fontFamily: (cs.fontFamily || '').split(',')[0].replace(/['"]/g, ''),
    fontSize: cs.fontSize || '',
  } : null);

  return (
    <div className="vs-workspace">
      {/* OPTIONAL LEFT DRAWER: Friendly Page Outline & Site Theme Colors */}
      {showOutlineDrawer && (
        <aside className="vs-drawer vs-drawer-left">
          <div className="vs-drawer-header">
            <div className="vs-segmented" style={{ flex: 1 }}>
              <button
                className={`vs-seg-btn ${outlineTab === 'sections' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setOutlineTab('sections')}
              >
                <Layers size={13} /> Sections
              </button>
              <button
                className={`vs-seg-btn ${outlineTab === 'theme' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setOutlineTab('theme')}
              >
                <Palette size={13} /> Site Colors
              </button>
            </div>
            <button
              className="vs-icon-btn-sm"
              title="Close panel"
              onClick={() => setShowOutlineDrawer(false)}
            >
              <X size={14} />
            </button>
          </div>

          {outlineTab === 'sections' ? (
            <>
              <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', gap: 6 }}>
                <input
                  className="vs-input"
                  style={{ flex: 1 }}
                  placeholder="Find button, title, card..."
                  value={treeSearch}
                  onChange={(e) => setTreeSearch(e.target.value)}
                />
                <button
                  className="vs-btn vs-btn-icon"
                  title="Refresh page outline"
                  onClick={() => sendToBridge('vs:get-tree')}
                >
                  <RefreshCw size={13} />
                </button>
              </div>
              <div className="vs-drawer-scroll" style={{ padding: 8 }}>
                {domTree ? (
                  renderTree(domTree)
                ) : (
                  <div style={{ padding: 14, color: 'var(--text-muted)', fontSize: 12 }}>
                    Loading your website outline...
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="vs-drawer-scroll">
              <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>
                Change your site&apos;s global theme colors in one click. Every matching button, surface, and accent updates live.
              </p>
              {Object.keys(cssVars).length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                  No global color variables found yet — click any element directly on your website to recolor it.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {Object.entries(cssVars)
                    .filter(([, v]) => v.startsWith('#') || v.startsWith('rgb') || v.startsWith('hsl'))
                    .map(([name, val]) => {
                      const friendly = name
                        .replace(/^--/, '')
                        .replace(/[-_]+/g, ' ')
                        .replace(/\b\w/g, (c) => c.toUpperCase());
                      return (
                        <ColorPickerTrigger
                          key={name}
                          label={friendly}
                          value={val}
                          pageColors={pageColors}
                          onChangeSolid={(next) => recordCssVarEdit(name, next)}
                        />
                      );
                    })}
                </div>
              )}
            </div>
          )}
        </aside>
      )}

      {/* CENTER STAGE: FULL-SCREEN EDGE-TO-EDGE LIVE WEBSITE */}
      <main className="vs-web-stage">
        <div
          ref={canvasWrapRef}
          className={`vs-web-canvas-area ${presetId === 'full' ? 'full-mode' : 'device-mode'}`}
        >
          {/* Floating Live Preview Banner when trying a Brand Style / Fontsource Font / Theme from Market */}
          {liveMarketPreview && (
            <div className="vs-live-preview-banner">
              <span style={{ fontWeight: 600 }}>Previewing {liveMarketPreview.label}</span>
              <button
                className="vs-btn vs-btn-primary vs-btn-sm"
                onClick={() => onSendPreviewToAgent?.()}
              >
                <Send size={12} /> Upgrade Site with AI
              </button>
              <button
                className="vs-btn vs-btn-sm"
                onClick={() => {
                  sendToBridge('vs:apply-site-theme', { cssText: '' });
                  onClearLiveMarketPreview?.();
                  setReloadKey((k) => k + 1);
                }}
              >
                Reset
              </button>
            </div>
          )}
          <div
            className={`vs-site-frame-shell ${presetId === 'full' ? 'full-mode' : 'device-mode'}`}
            style={
              presetId === 'full'
                ? undefined
                : {
                    width: Math.round(activePreset.width * deviceScale),
                    height: Math.round(activePreset.height * deviceScale),
                  }
            }
          >
            <div
              style={
                presetId === 'full'
                  ? { width: '100%', height: '100%', position: 'relative' }
                  : {
                      width: activePreset.width,
                      height: activePreset.height,
                      transform: `scale(${deviceScale})`,
                      transformOrigin: 'top left',
                      position: 'relative',
                    }
              }
            >
              <iframe
                key={`${project.rootDir}::${project.devUrl || ''}::${reloadKey}`}
                ref={iframeRef}
                src={iframeSrc}
                title="Live Website Preview"
              />
              <AnnotationOverlay
                tool={annotationTool}
                marks={marks}
                onChangeMarks={setMarks}
              />

              {/* FLOATING CANVA/FIGMA-STYLE QUICK-EDIT BAR RIGHT ABOVE SELECTED ELEMENT */}
              {quickBarPos && selectedEl && (
                <div
                  className="vs-quick-bar"
                  style={{ top: quickBarPos.top, left: quickBarPos.left }}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <ColorPickerTrigger
                    compact
                    label="Fill"
                    value={selectedEl.inlineStyles.backgroundColor || cs.backgroundColor || 'transparent'}
                    pageColors={pageColors}
                    allowGradient
                    onChangeSolid={(col) => {
                      recordStyleEdit('backgroundImage', 'none');
                      recordStyleEdit('backgroundColor', col);
                    }}
                    onChangeGradient={(grad) => recordStyleEdit('backgroundImage', grad)}
                    onReset={() => {
                      recordStyleEdit('backgroundColor', '');
                      recordStyleEdit('backgroundImage', '');
                    }}
                  />
                  <ColorPickerTrigger
                    compact
                    label="Text"
                    value={selectedEl.inlineStyles.color || cs.color || '#ffffff'}
                    pageColors={pageColors}
                    onChangeSolid={(col) => recordStyleEdit('color', col)}
                    onReset={() => recordStyleEdit('color', '')}
                  />

                  <span className="vs-quick-divider" />

                  <button
                    type="button"
                    className="vs-icon-btn-sm"
                    title="Smaller text"
                    onClick={() => recordStyleEdit('fontSize', `${Math.max(10, fontSizePx - 2)}px`)}
                  >
                    <Minus size={13} />
                  </button>
                  <span className="vs-mono" style={{ fontSize: 11, color: 'var(--text-secondary)', minWidth: 28, textAlign: 'center' }}>
                    {fontSizePx}
                  </span>
                  <button
                    type="button"
                    className="vs-icon-btn-sm"
                    title="Larger text"
                    onClick={() => recordStyleEdit('fontSize', `${Math.min(110, fontSizePx + 2)}px`)}
                  >
                    <Plus size={13} />
                  </button>
                  <button
                    type="button"
                    className="vs-icon-btn-sm"
                    title="Toggle bold"
                    onClick={() =>
                      recordStyleEdit(
                        'fontWeight',
                        Number(cs.fontWeight) >= 600 ? '400' : '700',
                      )
                    }
                  >
                    <Bold size={13} />
                  </button>

                  <span className="vs-quick-divider" />

                  <button
                    type="button"
                    className={`vs-btn vs-btn-sm ${showCodePeek ? 'active' : ''}`}
                    title="Show or hide live code"
                    onClick={() => setShowCodePeek((v) => !v)}
                  >
                    <Code2 size={12} /> Code
                  </button>

                  <button
                    type="button"
                    className={`vs-btn vs-btn-sm ${showCustomizeDrawer ? 'active' : ''}`}
                    title="Open more style options"
                    onClick={() => setShowCustomizeDrawer((v) => !v)}
                  >
                    <SlidersHorizontal size={12} /> More
                  </button>

                  <button
                    type="button"
                    className="vs-btn vs-btn-agent vs-btn-sm"
                    disabled={capturing}
                    onClick={captureAndShowAgent}
                  >
                    <Send size={11} /> Fix with AI
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* CHROME DEVTOOLS-STYLE LIVE HOVER SPOTLIGHT & CODE PEEK CARD */}
          {showCodePeek && liveCodeTarget && bridgeMode === 'inspect' && (
            <div className="vs-hover-code-card">
              <div className="vs-hover-code-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                  <Code2 size={14} color="currentColor" />
                  <span
                    style={{
                      fontWeight: 600,
                      fontSize: 12,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {liveCodeTarget.friendlyName}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <div className="vs-segmented" style={{ padding: 2 }}>
                    <button
                      className={`vs-seg-btn ${codePeekTab === 'html' ? 'active' : ''}`}
                      style={{ padding: '2px 7px', fontSize: 11 }}
                      onClick={() => setCodePeekTab('html')}
                    >
                      HTML
                    </button>
                    <button
                      className={`vs-seg-btn ${codePeekTab === 'css' ? 'active' : ''}`}
                      style={{ padding: '2px 7px', fontSize: 11 }}
                      onClick={() => setCodePeekTab('css')}
                    >
                      Styles
                    </button>
                  </div>
                  <button
                    className="vs-icon-btn-sm"
                    title="Copy snippet"
                    onClick={() => {
                      navigator.clipboard.writeText(
                        codePeekTab === 'html' ? liveCodeTarget.formattedCode : liveCodeTarget.cssSnippet,
                      );
                      onToast('Copied code snippet');
                    }}
                  >
                    <Copy size={12} />
                  </button>
                  <button
                    className="vs-icon-btn-sm"
                    title="Hide code peek"
                    onClick={() => setShowCodePeek(false)}
                  >
                    <X size={12} />
                  </button>
                </div>
              </div>

              <div className="vs-hover-code-body">
                {/* Human-readable visual summary row (colors + font + size) */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span
                      className="vs-swatch-dot"
                      style={{ width: 13, height: 13, background: liveCodeTarget.backgroundColor || 'transparent' }}
                    />
                    Fill
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span
                      className="vs-swatch-dot"
                      style={{ width: 13, height: 13, background: liveCodeTarget.color || '#ffffff' }}
                    />
                    Text
                  </span>
                  <span>
                    {liveCodeTarget.fontFamily || 'Sans'} {liveCodeTarget.fontSize}
                  </span>
                  <span className="vs-mono" style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>
                    {liveCodeTarget.rect.width}×{liveCodeTarget.rect.height}px
                  </span>
                </div>

                <pre className="vs-code-pre">
                  {codePeekTab === 'html'
                    ? liveCodeTarget.formattedCode
                    : liveCodeTarget.cssSnippet}
                </pre>
              </div>
            </div>
          )}

          {/* FLOATING BOTTOM STUDIO DOCK (Never clips, always reachable) */}
          <div className="vs-bottom-dock" ref={dockRef} role="group" aria-label="Editor tools">
            <button
              className={`vs-btn vs-btn-sm ${showOutlineDrawer ? 'active' : ''}`}
              title="Page sections & theme colors"
              onClick={() => setShowOutlineDrawer((v) => !v)}
            >
              <Layers size={13} /> Sections
            </button>

            <div className="vs-segmented">
              <button
                className={`vs-seg-btn ${bridgeMode === 'inspect' && annotationTool === 'off' ? 'active' : ''}`}
                onClick={() => {
                  setBridgeMode('inspect');
                  setAnnotationTool('off');
                }}
              >
                <Crosshair size={13} /> Point & Edit
              </button>
              <button
                className={`vs-seg-btn ${bridgeMode === 'interact' && annotationTool === 'off' ? 'active' : ''}`}
                onClick={() => {
                  setBridgeMode('interact');
                  setAnnotationTool('off');
                }}
              >
                <MousePointerClick size={13} /> Browse site
              </button>
            </div>

            <div className="vs-segmented" title="Mark an area to show your AI agent">
              <button
                className={`vs-seg-btn ${annotationTool === 'pin' ? 'active' : ''}`}
                onClick={() => setAnnotationTool(annotationTool === 'pin' ? 'off' : 'pin')}
              >
                <MapPin size={12} /> Pin
              </button>
              <button
                className={`vs-seg-btn ${annotationTool === 'rect' ? 'active' : ''}`}
                onClick={() => setAnnotationTool(annotationTool === 'rect' ? 'off' : 'rect')}
              >
                <Square size={12} /> Box
              </button>
              <button
                className={`vs-seg-btn ${annotationTool === 'arrow' ? 'active' : ''}`}
                onClick={() => setAnnotationTool(annotationTool === 'arrow' ? 'off' : 'arrow')}
              >
                <ArrowUpRight size={12} /> Arrow
              </button>
            </div>

            {marks.length > 0 && (
              <button
                className="vs-btn vs-btn-sm"
                onClick={() => setMarks([])}
                title="Clear drawn marks"
              >
                <Trash2 size={12} /> {marks.length}
              </button>
            )}

            <div className="vs-segmented" title="Switch screen size">
              {VIEWPORT_PRESETS.map((p) => {
                const Icon = p.icon;
                return (
                  <button
                    key={p.id}
                    className={`vs-seg-btn ${presetId === p.id ? 'active' : ''}`}
                    title={p.label}
                    style={{ padding: '5px 8px' }}
                    onClick={() => setPresetId(p.id)}
                  >
                    <Icon size={13} />
                  </button>
                );
              })}
            </div>

            <button
              className={`vs-btn vs-btn-sm ${showCodePeek ? 'active' : ''}`}
              title="Show HTML & CSS for the element under your cursor"
              onClick={() => setShowCodePeek((v) => !v)}
            >
              <Code2 size={13} /> Code peek
            </button>

            <button
              className="vs-btn vs-btn-icon"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              disabled={!canUndo}
              onClick={onUndo}
            >
              <Undo2 size={13} />
            </button>
            <button
              className="vs-btn vs-btn-icon"
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo"
              disabled={!canRedo}
              onClick={onRedo}
            >
              <Redo2 size={13} />
            </button>

            <button
              className="vs-btn vs-btn-icon"
              title="Reload website"
              onClick={() => setReloadKey((k) => k + 1)}
            >
              <RefreshCw size={13} />
            </button>

            {edits.length > 0 && (
              <button
                className="vs-btn vs-btn-emerald vs-btn-sm"
                onClick={onSyncEdits}
                title="Save your visual changes into project files"
              >
                <Save size={13} /> Save {unsyncedCount > 0 ? `(${unsyncedCount})` : ''}
              </button>
            )}

            <button
              className="vs-btn vs-btn-agent vs-btn-sm"
              disabled={capturing}
              onClick={captureAndShowAgent}
            >
              <Send size={13} /> {capturing ? 'Capturing…' : 'Show my agent'}
            </button>
          </div>
        </div>
      </main>

      {/* COLLAPSIBLE RIGHT CUSTOMIZE DRAWER (Non-Coder Friendly!) */}
      {showCustomizeDrawer && (
        <aside className="vs-drawer">
          <div className="vs-drawer-header">
            <div className="vs-segmented" style={{ flex: 1 }}>
              <button
                className={`vs-seg-btn ${customizeTab === 'style' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setCustomizeTab('style')}
              >
                Customize
              </button>
              <button
                className={`vs-seg-btn ${customizeTab === 'changes' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setCustomizeTab('changes')}
              >
                Changes {edits.length > 0 && <span className="vs-pill-count">{edits.length}</span>}
              </button>
            </div>
            <button
              className="vs-icon-btn-sm"
              title="Close customize panel to see full screen"
              onClick={() => setShowCustomizeDrawer(false)}
            >
              <X size={14} />
            </button>
          </div>

          {customizeTab === 'style' ? (
            <div className="vs-drawer-scroll">
              {!selectedEl ? (
                <div style={{ padding: '28px 10px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  <Crosshair size={26} style={{ opacity: 0.45, marginBottom: 10 }} />
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                    Click anything on your site
                  </div>
                  <p style={{ fontSize: 12, lineHeight: 1.55, color: 'var(--text-muted)' }}>
                    Change button colors with color palettes & gradients, edit text, pick fonts, round corners, or mark what looks wrong for your AI agent.
                  </p>
                </div>
              ) : (
                <>
                  {/* Friendly Selected Item Header + Optional Code Accordion */}
                  <div className="vs-section">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>
                          {selectedEl.roleLabel}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 1 }}>
                          {selectedEl.rect.width} × {selectedEl.rect.height} px
                          {selectedEl.sourceHint?.file ? ` · ${selectedEl.sourceHint.file}` : ''}
                        </div>
                      </div>
                      <button
                        className={`vs-btn vs-btn-sm ${drawerCodeOpen ? 'active' : ''}`}
                        onClick={() => setDrawerCodeOpen((v) => !v)}
                      >
                        <Code2 size={12} /> {drawerCodeOpen ? 'Hide code' : 'See code'}
                      </button>
                    </div>

                    {drawerCodeOpen && (
                      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <pre className="vs-code-pre">{selectedEl.formattedCode}</pre>
                        <pre className="vs-code-pre">{selectedEl.cssSnippet}</pre>
                      </div>
                    )}
                  </div>

                  {/* Direct Text Editor */}
                  {selectedEl.isLeafText && (
                    <div className="vs-section">
                      <div className="vs-section-heading">
                        <span>Text</span>
                        <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--text-muted)' }}>
                          or double-click on site
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <textarea
                          rows={2}
                          className="vs-textarea"
                          value={textDraft}
                          onChange={(e) => setTextDraft(e.target.value)}
                          placeholder="Edit text..."
                        />
                        <button className="vs-btn vs-btn-primary vs-btn-sm" onClick={recordTextEdit}>
                          Apply text
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Rich Visual Color Menus */}
                  <div className="vs-section">
                    <div className="vs-section-heading">Color and fill</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <ColorPickerTrigger
                        label="Background"
                        value={selectedEl.inlineStyles.backgroundColor || cs.backgroundColor || 'transparent'}
                        pageColors={pageColors}
                        allowGradient
                        onChangeSolid={(col) => {
                          recordStyleEdit('backgroundImage', 'none');
                          recordStyleEdit('backgroundColor', col);
                        }}
                        onChangeGradient={(grad) => recordStyleEdit('backgroundImage', grad)}
                        onReset={() => {
                          recordStyleEdit('backgroundColor', '');
                          recordStyleEdit('backgroundImage', '');
                        }}
                      />
                      <ColorPickerTrigger
                        label="Text color"
                        value={selectedEl.inlineStyles.color || cs.color || '#ffffff'}
                        pageColors={pageColors}
                        onChangeSolid={(col) => recordStyleEdit('color', col)}
                        onReset={() => recordStyleEdit('color', '')}
                      />
                    </div>
                  </div>

                  {/* Visual Typography */}
                  <div className="vs-section">
                    <div className="vs-section-heading">
                      <span>Font &amp; Text Style</span>
                      {onOpenMarket && (
                        <button
                          type="button"
                          className="vs-link-btn"
                          onClick={onOpenMarket}
                        >
                          2,193 Fontsource fonts
                        </button>
                      )}
                    </div>
                    <div className="vs-font-grid" style={{ marginBottom: 10 }}>
                      {FONT_CARDS.map((f) => {
                        const active = (cs.fontFamily || '').toLowerCase().includes(f.family.split(',')[0].replace(/"/g, '').toLowerCase());
                        return (
                          <button
                            key={f.label}
                            type="button"
                            className={`vs-font-card ${active ? 'active' : ''}`}
                            onClick={() => recordStyleEdit('fontFamily', f.family)}
                          >
                            <div style={{ fontFamily: f.family, fontSize: 13.5, fontWeight: 600 }}>
                              {f.label}
                            </div>
                            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                              {f.sample}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="vs-field" style={{ marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-secondary)' }}>
                        <span>Text size</span>
                        <span className="vs-mono">{fontSizePx} px</span>
                      </div>
                      <input
                        type="range"
                        min="11"
                        max="88"
                        value={Math.min(88, Math.max(11, fontSizePx))}
                        onChange={(e) => recordStyleEdit('fontSize', `${e.target.value}px`)}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <div className="vs-preset-row" style={{ flex: 1 }}>
                        {[
                          { label: 'Light', val: '300' },
                          { label: 'Normal', val: '400' },
                          { label: 'Semi', val: '600' },
                          { label: 'Bold', val: '700' },
                        ].map((w) => (
                          <button
                            key={w.val}
                            type="button"
                            className={`vs-preset-chip ${String(cs.fontWeight) === w.val ? 'active' : ''}`}
                            onClick={() => recordStyleEdit('fontWeight', w.val)}
                          >
                            {w.label}
                          </button>
                        ))}
                      </div>
                      <div className="vs-segmented" style={{ padding: 2 }}>
                        {[
                          { id: 'left', icon: AlignLeft },
                          { id: 'center', icon: AlignCenter },
                          { id: 'right', icon: AlignRight },
                        ].map((a) => {
                          const Icon = a.icon;
                          return (
                            <button
                              key={a.id}
                              type="button"
                              className={`vs-seg-btn ${cs.textAlign === a.id ? 'active' : ''}`}
                              style={{ padding: 5 }}
                              onClick={() => recordStyleEdit('textAlign', a.id)}
                            >
                              <Icon size={12} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Shape, Corners, Shadow & Border */}
                  <div className="vs-section">
                    <div className="vs-section-heading">Corners and depth</div>
                    <div className="vs-field" style={{ marginBottom: 9 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-secondary)' }}>
                        <span>Corner radius</span>
                        <span className="vs-mono">{radiusPx} px</span>
                      </div>
                      <div className="vs-preset-row" style={{ marginBottom: 5 }}>
                        {RADIUS_PRESETS.map((rp) => (
                          <button
                            key={rp.label}
                            type="button"
                            className={`vs-preset-chip ${cs.borderRadius === rp.value ? 'active' : ''}`}
                            onClick={() => recordStyleEdit('borderRadius', rp.value)}
                          >
                            {rp.label}
                          </button>
                        ))}
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="48"
                        value={Math.min(48, radiusPx)}
                        onChange={(e) => recordStyleEdit('borderRadius', `${e.target.value}px`)}
                      />
                    </div>

                    <div className="vs-field" style={{ marginBottom: 10 }}>
                      <label>Shadow</label>
                      <div className="vs-preset-row">
                        {SHADOW_PRESETS.map((sp) => (
                          <button
                            key={sp.label}
                            type="button"
                            className={`vs-preset-chip ${selectedEl.inlineStyles.boxShadow === sp.value ? 'active' : ''}`}
                            onClick={() => recordStyleEdit('boxShadow', sp.value)}
                          >
                            {sp.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <ColorPickerTrigger
                      label="Border color"
                      value={selectedEl.inlineStyles.borderColor || cs.borderColor || 'transparent'}
                      pageColors={pageColors}
                      onChangeSolid={(col) => {
                        if (parsePx(cs.borderWidth, 0) === 0) {
                          recordStyleEdit('borderWidth', '1.5px');
                          recordStyleEdit('borderStyle', 'solid');
                        }
                        recordStyleEdit('borderColor', col);
                      }}
                      onReset={() => {
                        recordStyleEdit('borderWidth', '0px');
                        recordStyleEdit('borderColor', 'transparent');
                      }}
                    />
                  </div>

                  {/* Spacing & Transparency */}
                  <div className="vs-section">
                    <div className="vs-section-heading">Spacing & Opacity</div>
                    <div className="vs-field" style={{ marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-secondary)' }}>
                        <span>Padding</span>
                        <span className="vs-mono">{padPx} px</span>
                      </div>
                      <div className="vs-preset-row" style={{ marginBottom: 5 }}>
                        {PADDING_PRESETS.map((pp) => (
                          <button
                            key={pp.label}
                            type="button"
                            className="vs-preset-chip"
                            onClick={() => recordStyleEdit('padding', pp.value)}
                          >
                            {pp.label}
                          </button>
                        ))}
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="56"
                        value={Math.min(56, padPx)}
                        onChange={(e) => recordStyleEdit('padding', `${e.target.value}px`)}
                      />
                    </div>

                    <div className="vs-field">
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-secondary)' }}>
                        <span>Visibility (Opacity)</span>
                        <span className="vs-mono">{Math.round(Number(cs.opacity || 1) * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0.05"
                        max="1"
                        step="0.05"
                        value={Number(selectedEl.inlineStyles.opacity ?? cs.opacity ?? 1)}
                        onChange={(e) => recordStyleEdit('opacity', e.target.value)}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            /* Friendly Changes List */
            <div className="vs-drawer-scroll">
              <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
                <button
                  className="vs-btn vs-btn-emerald vs-btn-sm"
                  style={{ flex: 1 }}
                  disabled={edits.length === 0}
                  onClick={onSyncEdits}
                >
                  <Save size={12} /> Save Changes {unsyncedCount > 0 ? `(${unsyncedCount})` : ''}
                </button>
                <button
                  className="vs-btn vs-btn-agent vs-btn-sm"
                  style={{ flex: 1 }}
                  disabled={edits.length === 0 || capturing}
                  onClick={captureAndShowAgent}
                >
                  <Send size={12} /> Send to Agent
                </button>
              </div>

              {edits.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 12, padding: '14px 4px' }}>
                  No edits yet. Click any button, heading, or card on your site and try picking a new color or font.
                </div>
              ) : (
                edits.map((ed) => (
                  <div
                    key={ed.id}
                    style={{
                      background: 'var(--bg-control)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 8,
                      padding: 9,
                      marginBottom: 8,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                        {ed.elementLabel}
                      </span>
                      <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                        <span className={`vs-badge ${ed.synced ? 'resolved' : 'open'}`}>
                          {ed.synced ? 'Saved' : 'Unsaved'}
                        </span>
                        <button
                          className="vs-icon-btn-sm"
                          title="Undo this change"
                          onClick={() => revertEdit(ed)}
                        >
                          <RotateCcw size={12} />
                        </button>
                      </div>
                    </div>
                    <div className="vs-mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {ed.mode === 'text' ? 'Text' : ed.property}:{' '}
                      <span style={{ color: '#fda4af', textDecoration: 'line-through' }}>
                        {ed.before || 'default'}
                      </span>{' '}
                      → <span style={{ color: 'var(--accent-success-text)' }}>{ed.after}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </aside>
      )}
    </div>
  );
};
