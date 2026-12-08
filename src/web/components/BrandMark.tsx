import React from 'react';

/**
 * VibeStudio mark: a V whose right stroke is a playhead with a square
 * selection handle — pointing at a live page and cutting a timeline.
 * Source files live in /brand (SVG + PNG sizes); favicon uses the same geometry.
 */
export const BrandMark: React.FC<{ size?: number; tile?: boolean; title?: string }> = ({ size = 26, tile = true, title }) => (
  <svg
    width={size}
    height={size}
    viewBox={tile ? '0 0 64 64' : '8 6 48 46'}
    role={title ? 'img' : undefined}
    aria-hidden={title ? undefined : true}
    aria-label={title}
    className="vs-brand-mark"
  >
    {tile && <rect width="64" height="64" rx="15" fill="#141217" />}
    <path d="M17 18 30.5 47" stroke={tile ? '#F4F2F7' : 'currentColor'} strokeWidth="7.5" strokeLinecap="round" />
    <path d="M46 24 32.5 47" stroke="#7C6CFF" strokeWidth="7.5" strokeLinecap="round" />
    <rect x="41.5" y="9.5" width="10" height="10" rx="2.5" fill="#7C6CFF" />
  </svg>
);
