import React, { useEffect, useMemo, useState } from 'react';
import { Copy, ExternalLink, Save, Send, Star } from 'lucide-react';
import { FilterBar, SectionHead, type StoreActions } from './StoreViews';

interface Entry {
  id: string;
  name: string;
  section: number;
  url: string | null;
  api: string | null;
  licenseKind: 'o' | 'c' | 'f' | 'r';
  license: string;
  summary: string;
  install: string | null;
  topPick: boolean;
}
interface Catalog {
  source: string;
  sections: Record<string, string>;
  entries: Entry[];
  notes?: { title: string; text: string }[];
  startHere?: { title: string; section: number; text: string }[];
}

const KIND_LABEL: Record<Entry['licenseKind'], string> = {
  o: 'Open license',
  c: 'Free with conditions',
  f: 'Free tier / paid',
  r: 'Reference',
};

/** Searchable open-source catalog from the research doc, grouped by category. */
export const ResearchCatalog: React.FC<{ a: StoreActions }> = ({ a }) => {
  const [data, setData] = useState<Catalog | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const [section, setSection] = useState('all');

  useEffect(() => {
    fetch('/api/store/research')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setData)
      .catch(() => setFailed(true));
  }, []);

  const list = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return data.entries.filter((e) => {
      if (section !== 'all' && String(e.section) !== section) return false;
      if (kind === 'top' && !e.topPick) return false;
      if (kind !== 'all' && kind !== 'top' && e.licenseKind !== kind) return false;
      if (!needle) return true;
      return `${e.name} ${e.summary} ${e.license} ${e.install ?? ''}`.toLowerCase().includes(needle);
    });
  }, [data, q, kind, section]);

  if (failed) return <p className="st-note">The catalog could not be loaded. Rebuild the app and reload.</p>;
  if (!data) return <p className="st-note">Loading catalog…</p>;

  const sections = Object.entries(data.sections);
  const grouped = sections
    .map(([id, title]) => ({ id, title, items: list.filter((e) => String(e.section) === id) }))
    .filter((g) => g.items.length);

  const save = (e: Entry) =>
    a.store.save(
      {
        type: 'link',
        title: e.name,
        summary: e.summary,
        tags: ['catalog', data.sections[String(e.section)].toLowerCase()],
        url: e.url ?? undefined,
        license: e.licenseKind === 'o' ? e.license : null,
        attribution: `${e.license}. From the research catalog; check the license before shipping.`,
        data: { url: e.url, promptSpec: e.install ?? '' },
      },
      `${e.name} saved to My Library`,
    );

  const brief = (e: Entry) =>
    [
      `Add ${e.name} to this project${e.url ? ` (${e.url})` : ''}.`,
      e.summary,
      e.install ? `Install: ${e.install}` : '',
      e.api ? `API: ${e.api}` : '',
      `License: ${e.license}. Confirm the current license in the repository before shipping and keep any required notice.`,
    ]
      .filter(Boolean)
      .join('\n');

  return (
    <section className="st-section">
      <SectionHead
        title="Open-source catalog"
        sub={`${data.entries.length} libraries, APIs, assets and agent skills in ${sections.length} categories, from your Gemini research. Licenses are as reported there; check each one before you ship.`}
      />
      <FilterBar
        query={q}
        setQuery={setQ}
        placeholder="Search the catalog"
        value={kind}
        onChange={setKind}
        options={[
          { id: 'all', label: 'All' },
          { id: 'top', label: 'Top picks' },
          { id: 'o', label: 'Open license' },
          { id: 'c', label: 'Free with conditions' },
          { id: 'f', label: 'Free tier / paid' },
          { id: 'r', label: 'Reference' },
        ]}
      />
      <div className="st-cat-sections" role="tablist" aria-label="Category">
        {[['all', 'All categories'] as [string, string], ...sections].map(([id, title]) => (
          <button key={id} type="button" role="tab" aria-selected={section === id} className={`st-chip lg ${section === id ? 'accent' : ''}`} onClick={() => setSection(id)}>
            {title}
          </button>
        ))}
      </div>
      {kind === 'all' && section === 'all' && !q.trim() && (data.startHere?.length || data.notes?.length) ? (
        <div className="st-cat-intro">
          {data.startHere?.length ? (
            <div>
              <h3>Start here</h3>
              <ol className="st-cat-start">
                {data.startHere.map((s) => (
                  <li key={s.title}>
                    <button type="button" onClick={() => setSection(String(s.section))} title={`Show ${data.sections[String(s.section)]}`}>
                      <b>{s.title}</b>
                      <span>{s.text}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
          {data.notes?.length ? (
            <div>
              <h3>Before you ship</h3>
              <dl className="st-cat-notes">
                {data.notes.map((n) => (
                  <div key={n.title}>
                    <dt>{n.title}</dt>
                    <dd>{n.text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
        </div>
      ) : null}
      {!grouped.length && <p className="st-note">Nothing matches. Clear the search or pick another filter.</p>}
      {grouped.map((g) => (
        <div key={g.id} className="st-cat-group">
          <h3>
            {g.title} <span className="st-note">{g.items.length}</span>
          </h3>
          <ul className="st-cat-list">
            {g.items.map((e) => (
              <li key={e.id} className="st-cat-row">
                <div className="st-cat-main">
                  <div className="st-cat-title">
                    {e.url ? (
                      <a href={e.url} target="_blank" rel="noreferrer">
                        {e.name} <ExternalLink size={11} aria-hidden="true" />
                      </a>
                    ) : (
                      <b>{e.name}</b>
                    )}
                    {e.topPick && (
                      <span className="st-chip accent" title="In the research's top 15 integrations">
                        <Star size={10} aria-hidden="true" /> Top pick
                      </span>
                    )}
                    <span className={`st-chip ${e.licenseKind === 'o' ? '' : 'warn'}`} title={e.license}>
                      {KIND_LABEL[e.licenseKind]}
                    </span>
                  </div>
                  <p>{e.summary}</p>
                  <p className="st-cat-license">{e.license}</p>
                  {e.install && (
                    <button type="button" className="st-cat-cmd" onClick={() => void navigator.clipboard?.writeText(e.install!).then(() => a.onToast('Copied'))} title="Copy">
                      <code>{e.install}</code>
                      <Copy size={12} aria-hidden="true" />
                    </button>
                  )}
                </div>
                <div className="st-cat-actions">
                  <button type="button" className="st-btn sm" onClick={() => save(e)}>
                    <Save size={12} /> Save
                  </button>
                  <button type="button" className="st-btn sm" onClick={() => a.onSendToAgent(`Add ${e.name}`, brief(e))}>
                    <Send size={12} /> Send to agent
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="st-note">{data.source}</p>
    </section>
  );
};
