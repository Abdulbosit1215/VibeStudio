import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Pipette, RotateCcw, Sparkles, X } from 'lucide-react';
import { rgbToHex } from '../lib/api';

const CURATED_SWATCHES: Array<{ name: string; shades: string[] }> = [
  {
    name: 'Neutrals',
    shades: ['#ffffff', '#f8fafc', '#e2e8f0', '#94a3b8', '#64748b', '#334155', '#1e293b', '#0f172a', '#020617'],
  },
  {
    name: 'Ocean & Sky',
    shades: ['#e0f2fe', '#7dd3fc', '#38bdf8', '#0ea5e9', '#3b82f6', '#2563eb', '#1d4ed8', '#1e3a8a', '#172554'],
  },
  {
    name: 'Violet & Plum',
    shades: ['#f3e8ff', '#d8b4fe', '#c084fc', '#a855f7', '#8b5cf6', '#7c3aed', '#6d28d9', '#4c1d95', '#2e1065'],
  },
  {
    name: 'Coral & Rose',
    shades: ['#ffe4e6', '#fda4af', '#fb7185', '#f43f5e', '#ef4444', '#dc2626', '#b91c1c', '#881337', '#4c0519'],
  },
  {
    name: 'Warm Gold',
    shades: ['#fef3c7', '#fde68a', '#fcd34d', '#fbbf24', '#f59e0b', '#d97706', '#ea580c', '#9a3412', '#451a03'],
  },
  {
    name: 'Emerald & Mint',
    shades: ['#d1fae5', '#6ee7b7', '#34d399', '#10b981', '#059669', '#0d9488', '#0f766e', '#065f46', '#022c22'],
  },
];

const CURATED_GRADIENTS: Array<{ name: string; value: string }> = [
  { name: 'Cobalt Glow', value: 'linear-gradient(135deg, #2563eb 0%, #38bdf8 100%)' },
  { name: 'Sunset Flame', value: 'linear-gradient(135deg, #f43f5e 0%, #fb923c 100%)' },
  { name: 'Deep Nebula', value: 'linear-gradient(135deg, #1e1b4b 0%, #4338ca 55%, #0ea5e9 100%)' },
  { name: 'Aurora Mint', value: 'linear-gradient(135deg, #059669 0%, #06b6d4 100%)' },
  { name: 'Obsidian Glass', value: 'linear-gradient(180deg, #1e293b 0%, #090d16 100%)' },
  { name: 'Royal Velvet', value: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)' },
  { name: 'Amber Gold', value: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)' },
  { name: 'Soft Pearl', value: 'linear-gradient(135deg, #ffffff 0%, #e2e8f0 100%)' },
  { name: 'Midnight Sea', value: 'linear-gradient(135deg, #0f172a 0%, #1d4ed8 100%)' },
  { name: 'Peach Silk', value: 'linear-gradient(135deg, #fda4af 0%, #fde68a 100%)' },
  { name: 'Slate Mist', value: 'linear-gradient(135deg, #334155 0%, #0f172a 100%)' },
  { name: 'Electric Teal', value: 'linear-gradient(135deg, #0d9488 0%, #3b82f6 100%)' },
];

function hexToRgba(hex: string, alpha: number): string {
  const clean = rgbToHex(hex).replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (alpha >= 0.99) return `#${clean}`;
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
}

function parseAlpha(color: string | undefined): number {
  if (!color) return 1;
  if (color === 'transparent') return 0;
  const m = color.match(/rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*([\d.]+)\s*\)/i);
  return m ? Math.max(0, Math.min(1, Number(m[1]))) : 1;
}

interface ColorPickerTriggerProps {
  label: string;
  value: string;
  pageColors?: string[];
  allowGradient?: boolean;
  onChangeSolid: (color: string) => void;
  onChangeGradient?: (gradient: string) => void;
  onReset?: () => void;
  compact?: boolean;
}

export const ColorPickerTrigger: React.FC<ColorPickerTriggerProps> = ({
  label,
  value,
  pageColors = [],
  allowGradient = false,
  onChangeSolid,
  onChangeGradient,
  onReset,
  compact = false,
}) => {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'palette' | 'gradients' | 'custom'>('palette');
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 80, left: 80 });
  const [hexDraft, setHexDraft] = useState(() => rgbToHex(value));
  const [alpha, setAlpha] = useState(() => parseAlpha(value));

  useEffect(() => {
    setHexDraft(rgbToHex(value));
    setAlpha(parseAlpha(value));
  }, [value]);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const r = triggerRef.current.getBoundingClientRect();
    const popW = 286;
    const popH = 385;
    let left = r.left;
    let top = r.bottom + 8;
    if (left + popW > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - popW - 12);
    }
    if (top + popH > window.innerHeight - 12) {
      top = Math.max(12, r.top - popH - 8);
    }
    setPos({ top, left });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const applyColor = (hex: string, nextAlpha = alpha) => {
    setHexDraft(hex);
    setAlpha(nextAlpha);
    onChangeSolid(hexToRgba(hex, nextAlpha));
  };

  const handleEyeDropper = async () => {
    const EyeDropperApi = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
    if (!EyeDropperApi) return;
    try {
      const picker = new EyeDropperApi();
      const result = await picker.open();
      if (result?.sRGBHex) {
        applyColor(result.sRGBHex, 1);
      }
    } catch {
      // cancelled
    }
  };

  const isTransparent = value === 'transparent' || value === 'rgba(0, 0, 0, 0)';
  const currentHex = rgbToHex(value);
  const supportsEyeDropper = typeof window !== 'undefined' && 'EyeDropper' in window;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={compact ? 'vs-color-pill-compact' : 'vs-color-pill'}
        onClick={() => setOpen((o) => !o)}
        title={`Pick ${label.toLowerCase()}`}
        aria-label={`Pick ${label.toLowerCase()}`}
      >
        <span
          className="vs-swatch-dot"
          style={{
            background: isTransparent
              ? 'repeating-conic-gradient(#334155 0% 25%, #1e293b 0% 50%) 50% / 8px 8px'
              : value,
          }}
        />
        {!compact && (
          <>
            <span className="vs-color-pill-label">{label}</span>
            <span className="vs-color-pill-hex vs-mono">
              {isTransparent ? 'Clear' : currentHex.toUpperCase()}
            </span>
          </>
        )}
        {compact && <span style={{ fontSize: 11.5 }}>{label}</span>}
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            className="vs-color-popover"
            style={{ top: pos.top, left: pos.left }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="vs-color-pop-header">
              <span style={{ fontWeight: 600, fontSize: 12.5 }}>{label}</span>
              <div style={{ display: 'flex', gap: 4 }}>
                {supportsEyeDropper && (
                  <button
                    type="button"
                    className="vs-icon-btn-sm"
                    title="Pick color from screen"
                    onClick={handleEyeDropper}
                  >
                    <Pipette size={13} />
                  </button>
                )}
                {onReset && (
                  <button
                    type="button"
                    className="vs-icon-btn-sm"
                    title="Reset to original"
                    onClick={() => {
                      onReset();
                      setOpen(false);
                    }}
                  >
                    <RotateCcw size={13} />
                  </button>
                )}
                <button
                  type="button"
                  className="vs-icon-btn-sm"
                  title="Close"
                  onClick={() => setOpen(false)}
                >
                  <X size={13} />
                </button>
              </div>
            </div>

            <div className="vs-color-pop-tabs">
              <button
                type="button"
                className={tab === 'palette' ? 'active' : ''}
                onClick={() => setTab('palette')}
              >
                Swatches
              </button>
              {allowGradient && onChangeGradient && (
                <button
                  type="button"
                  className={tab === 'gradients' ? 'active' : ''}
                  onClick={() => setTab('gradients')}
                >
                  <Sparkles size={11} /> Gradients
                </button>
              )}
              <button
                type="button"
                className={tab === 'custom' ? 'active' : ''}
                onClick={() => setTab('custom')}
              >
                Custom
              </button>
            </div>

            {tab === 'palette' && (
              <div className="vs-color-pop-body">
                {pageColors.length > 0 && (
                  <div style={{ marginBottom: 10 }}>
                    <div className="vs-color-group-label">Colors on this page</div>
                    <div className="vs-swatch-row-wrap">
                      <button
                        type="button"
                        className={`vs-swatch-cell ${isTransparent ? 'active' : ''}`}
                        title="Transparent / None"
                        style={{
                          background:
                            'repeating-conic-gradient(#475569 0% 25%, #1e293b 0% 50%) 50% / 8px 8px',
                        }}
                        onClick={() => onChangeSolid('transparent')}
                      />
                      {pageColors.slice(0, 12).map((col) => {
                        const active = currentHex.toLowerCase() === col.toLowerCase() && !isTransparent;
                        return (
                          <button
                            key={col}
                            type="button"
                            className={`vs-swatch-cell ${active ? 'active' : ''}`}
                            style={{ background: col }}
                            title={col}
                            onClick={() => applyColor(col, 1)}
                          >
                            {active && <Check size={11} color="#fff" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="vs-color-group-label">Studio palette</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {CURATED_SWATCHES.map((group) => (
                    <div key={group.name} className="vs-swatch-strip" title={group.name}>
                      {group.shades.map((hex) => {
                        const active = currentHex.toLowerCase() === hex.toLowerCase() && !isTransparent;
                        return (
                          <button
                            key={hex}
                            type="button"
                            className={`vs-swatch-cell ${active ? 'active' : ''}`}
                            style={{ background: hex }}
                            title={`${group.name} · ${hex}`}
                            onClick={() => applyColor(hex, 1)}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'gradients' && onChangeGradient && (
              <div className="vs-color-pop-body">
                <div className="vs-color-group-label">One-click gradients</div>
                <div className="vs-gradient-grid">
                  {CURATED_GRADIENTS.map((g) => (
                    <button
                      key={g.name}
                      type="button"
                      className="vs-gradient-tile"
                      style={{ background: g.value }}
                      onClick={() => onChangeGradient(g.value)}
                      title={g.name}
                    >
                      <span>{g.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tab === 'custom' && (
              <div className="vs-color-pop-body">
                <div className="vs-color-group-label">Pick any shade</div>
                <label className="vs-native-color-well" style={{ background: hexDraft }}>
                  <input
                    type="color"
                    value={hexDraft}
                    onChange={(e) => applyColor(e.target.value, alpha)}
                  />
                  <span>Click to open color wheel</span>
                </label>

                <div className="vs-field" style={{ marginTop: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    <span>Transparency</span>
                    <span className="vs-mono">{Math.round(alpha * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.02"
                    value={alpha}
                    onChange={(e) => applyColor(hexDraft, Number(e.target.value))}
                  />
                </div>
              </div>
            )}

            <div className="vs-color-pop-footer">
              <span
                className="vs-swatch-dot"
                style={{
                  background: isTransparent ? 'transparent' : hexToRgba(hexDraft, alpha),
                }}
              />
              <input
                className="vs-input vs-mono"
                style={{ flex: 1, height: 28, fontSize: 11.5 }}
                value={hexDraft}
                onChange={(e) => {
                  setHexDraft(e.target.value);
                  if (/^#[0-9a-f]{6}$/i.test(e.target.value.trim())) {
                    applyColor(e.target.value.trim(), alpha);
                  }
                }}
                placeholder="#3b82f6"
              />
              <button
                type="button"
                className="vs-btn vs-btn-sm"
                onClick={() => setOpen(false)}
              >
                Done
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
