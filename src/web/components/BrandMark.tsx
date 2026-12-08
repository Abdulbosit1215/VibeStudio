import React from 'react';

/**
 * VibeStudio mark: the "VS" monogram on its dark tile. The artwork is the favicon
 * (src/web/public/favicon.svg, the same file as brand/vibestudio-mark.svg), loaded as an image
 * so the detailed paths stay out of the JS bundle and the browser caches one copy.
 */
export const BrandMark: React.FC<{ size?: number; title?: string }> = ({ size = 26, title }) => (
  <img
    src="/favicon.svg"
    width={size}
    height={size}
    alt={title ?? ''}
    aria-hidden={title ? undefined : true}
    className="vs-brand-mark"
    draggable={false}
  />
);
