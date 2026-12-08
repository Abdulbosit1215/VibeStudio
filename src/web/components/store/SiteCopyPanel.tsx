import React, { useState } from 'react';
import { Copy, ExternalLink, Eye, Link2, Loader2, PencilRuler, Save, Send } from 'lucide-react';
import type { BrandStyleData } from '../../../shared/store-types';
import { brandSiteCss } from '../../lib/store-api';
import type { StoreActions } from './StoreViews';

interface CloneResult {
  finalUrl: string;
  title: string;
  folder: string;
  relFolder: string;
  previewPath: string;
  bytes: number;
  stylesheets: number;
  images: number;
  scriptsRemoved: number;
  tokens: { palette: Array<{ hex: string; count: number }>; fonts: string[]; radius: number | null; cssVars: Array<{ name: string; value: string }> };
  brand: BrandStyleData;
  outline: string[];
  brief: string;
}

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

/** Paste a link → static copy in the project + extracted style the user can save, try or hand to an agent. */
export const SiteCopyPanel: React.FC<{ a: StoreActions; onOpenCopyInEditor?: (folder: string) => void }> = ({ a, onOpenCopyInEditor }) => {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CloneResult | null>(null);

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    let target = url.trim();
    if (!target) return;
    if (!/^https?:\/\//i.test(target)) target = `https://${target}`;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/clone', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: target }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Copy failed');
      setResult(body);
      a.onToast(`Copied ${new URL(body.finalUrl).hostname} into ${body.relFolder}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setResult(null);
    } finally {
      setBusy(false);
    }
  };

  const host = result ? new URL(result.finalUrl).hostname.replace(/^www\./, '') : '';
  const b = result?.brand;

  return (
    <section className="st-copy" aria-labelledby="st-copy-title">
      <div className="st-copy-intro">
        <h2 id="st-copy-title">Copy a site from its link</h2>
        <p>
          Saves a static copy of the page into your project and pulls out its colors, fonts and layout, so you can reuse the style or ask your agent to
          rebuild it with your own content.
        </p>
      </div>
      <form className="st-copy-form" onSubmit={run}>
        <label className="st-copy-input">
          <Link2 size={15} aria-hidden="true" />
          <input
            type="text"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            aria-label="Link to the page you want to copy"
            spellCheck={false}
            autoComplete="off"
          />
        </label>
        <button type="submit" className="st-btn primary" disabled={busy || !url.trim()}>
          {busy ? <Loader2 size={14} className="st-spin" /> : <Copy size={14} />} {busy ? 'Copying…' : 'Copy site'}
        </button>
      </form>
      <p className="st-note">For sites you own or have permission to reuse. Scripts are removed; images and fonts still load from the original site.</p>
      {error && (
        <p className="st-error" role="alert">
          {error}
        </p>
      )}

      {result && b && (
        <div className="st-copy-result">
          <div className="st-copy-summary">
            <div>
              <h3>{result.title}</h3>
              <p className="st-note">
                Saved to <code>{result.relFolder}/index.html</code> ({kb(result.bytes)}, {result.stylesheets} stylesheets inlined, {result.scriptsRemoved} scripts removed)
              </p>
            </div>
            <div className="st-actions">
              <a className="st-btn sm" href={result.previewPath} target="_blank" rel="noreferrer">
                <ExternalLink size={12} /> Open copy
              </a>
              {onOpenCopyInEditor && (
                <button type="button" className="st-btn sm" onClick={() => onOpenCopyInEditor(result.folder)}>
                  <PencilRuler size={12} /> Edit copy
                </button>
              )}
            </div>
          </div>

          <div className="st-copy-grid">
            <div className="st-panel">
              <h3>Colors used most</h3>
              <div className="st-copy-palette">
                {result.tokens.palette.slice(0, 12).map((p) => (
                  <button
                    key={p.hex}
                    type="button"
                    className="st-copy-swatch"
                    title={`Copy ${p.hex} (used ${p.count}×)`}
                    onClick={() => navigator.clipboard?.writeText(p.hex).then(() => a.onToast(`Copied ${p.hex}`))}
                  >
                    <span style={{ background: p.hex }} />
                    <code>{p.hex}</code>
                  </button>
                ))}
              </div>
              <dl className="st-meta">
                <dt>Fonts</dt>
                <dd>{result.tokens.fonts.length ? result.tokens.fonts.map((f) => f.split(',')[0].replace(/["']/g, '')).join(', ') : 'System fonts'}</dd>
                <dt>Corner radius</dt>
                <dd>{result.tokens.radius !== null ? `${result.tokens.radius}px (median)` : 'Square corners'}</dd>
                <dt>CSS variables</dt>
                <dd>{result.tokens.cssVars.length ? `${result.tokens.cssVars.length} found` : 'None'}</dd>
              </dl>
            </div>
            <div className="st-panel">
              <h3>Page structure</h3>
              {result.outline.length ? (
                <ol className="st-copy-outline">
                  {result.outline.slice(0, 14).map((o, i) => (
                    <li key={i}>{o}</li>
                  ))}
                </ol>
              ) : (
                <p className="st-note">No landmarks found. The page is probably built with scripts.</p>
              )}
            </div>
          </div>

          <div className="st-actions">
            <button type="button" className="st-btn" onClick={() => a.onPreviewCss(`${host} style`, brandSiteCss(b), result.brief)}>
              <Eye size={13} /> Try this style on my site
            </button>
            <button
              type="button"
              className="st-btn"
              onClick={() =>
                a.store.save(
                  {
                    type: 'brand',
                    title: `${host} style`,
                    summary: `Extracted from ${result.finalUrl}`,
                    tags: ['copied', host],
                    url: result.finalUrl,
                    attribution: `Style extracted from ${result.finalUrl}. Design belongs to its owner.`,
                    data: b as unknown as Record<string, unknown>,
                  },
                  'Style saved to Brand Styles',
                )
              }
            >
              <Save size={13} /> Save style to library
            </button>
            <button type="button" className="st-btn primary" onClick={() => a.onSendToAgent(`Rebuild ${host}`, result.brief)}>
              <Send size={13} /> Send rebuild brief to agent
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
