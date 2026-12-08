import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { BLUEPRINT_DEFAULT, BLUEPRINT_SWATCHES, normalizeHex, textOn } from '../../lib/blueprintColor';

/** Colour picker for section blueprints: swatches, a custom colour and a hex field. */
export const BlueprintColorBar: React.FC<{ color: string; onChange: (hex: string) => void }> = ({ color, onChange }) => {
  const [draft, setDraft] = useState(color);
  useEffect(() => setDraft(color), [color]);
  const commit = () => {
    const next = normalizeHex(draft);
    if (next) onChange(next);
    else setDraft(color);
  };
  const isCustom = !BLUEPRINT_SWATCHES.some((s) => s.hex === color);

  return (
    <div className="vs-bp-color" role="group" aria-label="Section colour">
      <div className="vs-bp-color-text">
        <strong>Section colour</strong>
        <span>Recolours every preview, and your agent builds with it.</span>
      </div>
      <div className="vs-bp-color-controls">
        <div className="vs-bp-swatches">
          {BLUEPRINT_SWATCHES.map((s) => (
            <button
              key={s.hex}
              type="button"
              className={`vs-bp-swatch${s.hex === color ? ' on' : ''}`}
              style={{ background: s.hex, color: textOn(s.hex) }}
              aria-label={s.name}
              aria-pressed={s.hex === color}
              title={s.name}
              onClick={() => onChange(s.hex)}
            >
              {s.hex === color && <Check size={13} strokeWidth={3} />}
            </button>
          ))}
          <label
            className={`vs-bp-swatch vs-bp-custom${isCustom ? ' on' : ''}`}
            title="Custom colour"
            style={isCustom ? { background: color, color: textOn(color) } : undefined}
          >
            {isCustom ? <Check size={13} strokeWidth={3} /> : <span aria-hidden="true">+</span>}
            <input
              type="color"
              value={color}
              aria-label="Custom colour"
              onChange={(e) => onChange(e.target.value)}
            />
          </label>
        </div>
        <input
          className="vs-bp-hex"
          value={draft}
          spellCheck={false}
          maxLength={7}
          aria-label="Hex colour"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
          }}
        />
        {color !== BLUEPRINT_DEFAULT && (
          <button type="button" className="vs-bp-reset" onClick={() => onChange(BLUEPRINT_DEFAULT)}>
            Reset
          </button>
        )}
      </div>
    </div>
  );
};
