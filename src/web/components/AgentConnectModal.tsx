import React, { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCopy, Plug, RefreshCw } from 'lucide-react';
import { Modal } from './Modal';
import type { AgentClientStatus } from '../../shared/types';
import { fetchAgentStatus, setupAgentsApi } from '../lib/api';

interface AgentConnectModalProps {
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const AgentConnectModal: React.FC<AgentConnectModalProps> = ({
  onClose,
  onToast,
}) => {
  const [clients, setClients] = useState<AgentClientStatus[]>([]);
  const [snippet, setSnippet] = useState('');
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchAgentStatus();
      setClients(data.clients);
      setSnippet(data.genericMcpJson);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const connectAll = async (specific?: string[]) => {
    setConnecting(true);
    try {
      const res = await setupAgentsApi(specific);
      setClients(res.clients);
      const okCount = res.results.filter((r) => r.action === 'configured').length;
      onToast(
        okCount === 1
          ? 'Connected 1 agent app. Restart it to load the VibeStudio tools.'
          : `Connected ${okCount} agent apps. Restart them to load the VibeStudio tools.`,
      );
    } finally {
      setConnecting(false);
    }
  };

  const statusOf = (c: AgentClientStatus) => {
    if (c.mcpRegistered && c.skillInstalled)
      return { badge: <span className="vs-badge resolved"><CheckCircle2 size={11} aria-hidden /> Connected</span>, action: 'Update' };
    if (c.mcpRegistered) return { badge: <span className="vs-badge info">Skill missing</span>, action: 'Finish setup' };
    if (c.detected) return { badge: <span className="vs-badge info">Found</span>, action: 'Connect' };
    return { badge: <span className="vs-badge">Not installed</span>, action: 'Connect' };
  };

  return (
    <Modal
      title="Connect coding agents"
      icon={<Plug size={15} aria-hidden />}
      onClose={onClose}
      footer={
        <>
          <button className="vs-btn vs-btn-sm" onClick={load} disabled={loading}>
            <RefreshCw size={12} aria-hidden /> {loading ? 'Checking…' : 'Check again'}
          </button>
          <button
            className="vs-btn vs-btn-primary vs-btn-sm"
            disabled={connecting || loading}
            onClick={() => connectAll()}
          >
            <Plug size={12} aria-hidden /> {connecting ? 'Connecting…' : 'Connect all found'}
          </button>
        </>
      }
    >
      <p className="vs-ac-intro">
        Adds VibeStudio's tools and skill to the agent apps on this computer, so they can read your notes and edits.
        Each app's settings file is backed up before it changes.
      </p>

      {loading && clients.length === 0 ? (
        <p className="vs-ac-empty" role="status">Looking for agent apps…</p>
      ) : (
        <ul className="vs-ac-list" aria-label="Agent apps">
          {clients.map((c) => {
            const st = statusOf(c);
            return (
              <li key={c.id} className="vs-ac-row">
                <div className="vs-ac-main">
                  <div className="vs-ac-name">
                    {c.display}
                    {st.badge}
                  </div>
                  <div className="vs-ac-path vs-mono" title={c.configPath}>{c.configPath}</div>
                </div>
                <button
                  className="vs-btn vs-btn-sm"
                  disabled={connecting}
                  onClick={() => connectAll([c.id])}
                  aria-label={`${st.action} ${c.display}`}
                >
                  {st.action}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <section className="vs-ac-manual" aria-labelledby="vs-ac-manual-h">
        <div className="vs-ac-manual-head">
          <h3 id="vs-ac-manual-h">Other apps</h3>
          <button
            className="vs-btn vs-btn-sm"
            onClick={() => {
              navigator.clipboard.writeText(snippet);
              onToast("Config copied. Paste it into your app's MCP settings.");
            }}
          >
            <ClipboardCopy size={12} aria-hidden /> Copy config
          </button>
        </div>
        <p>For Claude Desktop or any other MCP app, paste this into its MCP settings.</p>
        <pre className="vs-mono vs-ac-code" tabIndex={0} aria-label="MCP config">{snippet}</pre>
      </section>
    </Modal>
  );
};
