import { useCallback, useState } from 'react';
import type React from 'react';

/**
 * One colour for every section blueprint: it recolours the live previews and is written into
 * every brief that leaves the store (Send to agent, Run in AI Studio, Copy), so what gets built
 * matches what was shown. Kept in this browser's localStorage.
 */
const KEY = 'vibestudio.blueprintColor';
export const BLUEPRINT_DEFAULT = '#3b82f6';

export const BLUEPRINT_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Sky', hex: '#0ea5e9' },
  { name: 'Teal', hex: '#14b8a6' },
  { name: 'Green', hex: '#22c55e' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Orange', hex: '#f97316' },
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Graphite', hex: '#52525b' },
];

const HEX = /^#[0-9a-f]{6}$/i;

export function normalizeHex(v: string): string | null {
  let s = v.trim().toLowerCase();
  if (!s.startsWith('#')) s = `#${s}`;
  if (/^#[0-9a-f]{3}$/.test(s)) s = `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  return HEX.test(s) ? s : null;
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** White or near-black, whichever reads better on the colour. */
export function textOn(hex: string): '#ffffff' | '#0b0b0f' {
  const l = luminance(hex);
  const white = 1.05 / (l + 0.05);
  const dark = (l + 0.05) / (luminance('#0b0b0f') + 0.05);
  return white >= dark ? '#ffffff' : '#0b0b0f';
}

/** Scoped CSS variables so the store's own demos pick the colour up. */
export function blueprintVars(hex: string): React.CSSProperties {
  const [r, g, b] = rgb(hex);
  return {
    ['--accent-rgb' as string]: `${r} ${g} ${b}`,
    ['--accent-primary' as string]: hex,
    ['--accent-primary-hover' as string]: hex,
    ['--accent-text' as string]: hex,
    ['--on-accent' as string]: textOn(hex),
  };
}

/** Appends the colour to a brief so the agent builds what the preview showed. */
export function withBlueprintColor(spec: string, hex: string): string {
  return `${spec.trimEnd()}\n\nSECTION COLOUR: use ${hex} as this section's accent (main button, highlights, active and focus states) with ${textOn(hex)} text on it. Keep every other colour from the site's existing palette, and keep text contrast at 4.5:1 or better.`;
}

function read(): string {
  try {
    return normalizeHex(window.localStorage.getItem(KEY) ?? '') ?? BLUEPRINT_DEFAULT;
  } catch {
    return BLUEPRINT_DEFAULT;
  }
}

export function useBlueprintColor(): [string, (hex: string) => void] {
  const [color, setColorState] = useState(read);
  const setColor = useCallback((hex: string) => {
    const next = normalizeHex(hex);
    if (!next) return;
    setColorState(next);
    try {
      if (next === BLUEPRINT_DEFAULT) window.localStorage.removeItem(KEY);
      else window.localStorage.setItem(KEY, next);
    } catch {
      // storage blocked: the colour still applies for this visit
    }
  }, []);
  return [color, setColor];
}
