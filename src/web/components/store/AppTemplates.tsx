import React, { useEffect, useState } from 'react';
import { Download, ExternalLink, Loader2, PencilRuler } from 'lucide-react';
import type { StoreActions } from './StoreViews';

interface TemplateInfo {
  id: string;
  title: string;
  summary: string;
  views: string[];
  features: string[];
  tags: string[];
  previewPath: string;
}

interface Installed {
  folder: string;
  relFolder: string;
  previewPath: string;
}

/** Complete, working app templates the user can try in place and copy into their project. */
export const AppTemplates: React.FC<{ a: StoreActions; onOpenFolderInEditor?: (folder: string) => void }> = ({ a, onOpenFolderInEditor }) => {
  const [list, setList] = useState<TemplateInfo[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [installed, setInstalled] = useState<Record<string, Installed>>({});

  useEffect(() => {
    let live = true;
    fetch('/api/templates')
      .then((r) => r.json())
      .then((b) => live && setList(b.templates || []))
      .catch(() => live && setList([]));
    return () => {
      live = false;
    };
  }, []);

  const install = async (t: TemplateInfo) => {
    setBusy(t.id);
    try {
      const res = await fetch(`/api/templates/${t.id}/install`, { method: 'POST' });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Copy failed');
      setInstalled((m) => ({ ...m, [t.id]: body }));
      a.onToast(`${t.title} copied to ${body.relFolder}/index.html`);
    } catch (err) {
      a.onToast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  if (list === null) return <p className="st-note">Loading templates…</p>;
  if (!list.length) return null;

  return (
    <section className="st-apps" aria-labelledby="st-apps-title">
      <div className="st-apps-intro">
        <h2 id="st-apps-title">Complete CRM apps</h2>
        <p>Working apps with sample data. Click around in the preview, then copy one into your project and make it yours.</p>
      </div>
      {list.map((t) => {
        const done = installed[t.id];
        return (
          <article key={t.id} className="st-app">
            <div className="st-app-frame">
              <iframe src={t.previewPath} title={`${t.title} preview`} loading="lazy" />
            </div>
            <div className="st-app-info">
              <h3>{t.title}</h3>
              <p>{t.summary}</p>
              <p className="st-app-views">
                {t.views.map((v) => (
                  <span key={v} className="st-chip">
                    {v}
                  </span>
                ))}
              </p>
              <ul className="st-app-features">
                {t.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              <div className="st-actions">
                <button type="button" className="st-btn primary" onClick={() => void install(t)} disabled={busy === t.id}>
                  {busy === t.id ? <Loader2 size={13} className="st-spin" /> : <Download size={13} />} Copy into my project
                </button>
                <a className="st-btn" href={t.previewPath} target="_blank" rel="noreferrer">
                  <ExternalLink size={13} /> Open full size
                </a>
              </div>
              {done && (
                <p className="st-note">
                  Saved to <code>{done.relFolder}/index.html</code>.{' '}
                  <a href={done.previewPath} target="_blank" rel="noreferrer">
                    Open it
                  </a>
                  {onOpenFolderInEditor && (
                    <>
                      {' or '}
                      <button type="button" className="st-link-btn" onClick={() => onOpenFolderInEditor(done.folder)}>
                        <PencilRuler size={12} /> edit it in the studio
                      </button>
                    </>
                  )}
                </p>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
};
