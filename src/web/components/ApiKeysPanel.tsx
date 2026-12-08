import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, Trash2 } from 'lucide-react';
import { secretsApi, type SecretStatus } from '../lib/store-api';

/**
 * Bring-your-own-key manager. Keys are write-only from the browser: they are
 * sent once to the local server, encrypted into ~/.vibestudio/vault.json (outside
 * any repository) and only ever shown back as a masked suffix. Nothing is kept
 * in React state beyond the field you are typing in, and nothing touches
 * localStorage.
 */
export const ApiKeysPanel: React.FC<{ onToast: (m: string) => void; onChanged?: () => void }> = ({ onToast, onChanged }) => {
  const [rows, setRows] = useState<SecretStatus[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    secretsApi
      .list()
      .then((r) => setRows(r.secrets))
      .catch(() => onToast('Could not load API key status'));
  }, [onToast]);
  useEffect(load, [load]);

  const close = () => {
    setEditing(null);
    setDraft('');
  };

  const save = async (provider: string) => {
    if (!draft.trim()) return;
    setBusy(true);
    try {
      const { secret } = await secretsApi.set(provider, draft);
      setRows((r) => r.map((x) => (x.provider === provider ? secret : x)));
      onToast(`${secret.label} key saved (${secret.masked})`);
      close();
      onChanged?.();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Could not save key');
    } finally {
      setDraft('');
      setBusy(false);
    }
  };

  const remove = async (row: SecretStatus) => {
    if (!window.confirm(`Delete your saved ${row.label} key from this computer?`)) return;
    setBusy(true);
    try {
      const { secret } = await secretsApi.remove(row.provider);
      setRows((r) => r.map((x) => (x.provider === row.provider ? secret : x)));
      onToast(`${row.label} key removed`);
      onChanged?.();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Could not remove key');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="st-keys" aria-label="API keys">
      <div className="vs-ai-field-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <KeyRound size={13} /> API keys (bring your own)
      </div>
      <p className="st-note">
        <ShieldCheck size={12} style={{ verticalAlign: '-2px' }} /> Each key is yours alone: encrypted in your user folder (~/.vibestudio), never written to
        the project, never sent back to the browser — only the last four characters are shown.
      </p>
      {rows.map((row) => (
        <div key={row.provider} className="st-key-row">
          <div>
            <b>{row.label}</b>
            <small>{row.configured ? `Saved ${row.updatedAt ? new Date(row.updatedAt).toLocaleDateString() : ''}` : row.hint}</small>
          </div>
          {row.configured && <span className="st-key-masked">{row.masked}</span>}
          {editing !== row.provider && (
            <button
              type="button"
              className="vs-btn vs-btn-sm"
              disabled={busy}
              onClick={() => {
                setDraft('');
                setEditing(row.provider);
              }}
            >
              {row.configured ? 'Replace' : 'Add key'}
            </button>
          )}
          {row.configured && (
            <button type="button" className="st-icon-btn danger" aria-label={`Delete ${row.label} key`} disabled={busy} onClick={() => remove(row)}>
              <Trash2 size={13} />
            </button>
          )}
          {editing === row.provider && (
            <form
              className="st-key-form"
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                void save(row.provider);
              }}
            >
              <input
                type="password"
                name={`vs-key-${row.provider}`}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-1p-ignore
                data-lpignore="true"
                placeholder={row.hint}
                aria-label={`${row.label} key`}
                value={draft}
                autoFocus
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && close()}
              />
              <button type="submit" className="vs-btn vs-btn-primary vs-btn-sm" disabled={busy || !draft.trim()}>
                Save
              </button>
              <button type="button" className="vs-btn vs-btn-sm" onClick={close}>
                Cancel
              </button>
            </form>
          )}
        </div>
      ))}
    </div>
  );
};
