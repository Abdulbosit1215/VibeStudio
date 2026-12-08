import React, { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCopy, Plug, RefreshCw, X } from 'lucide-react';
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
        `Connected VibeStudio MCP + Skill to ${okCount} agent(s). Restart/reconnect your agent app to load the tools.`,
      );
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="vs-modal-backdrop" onClick={onClose}>
      <div className="vs-modal" onClick={(e) => e.stopPropagation()}>
        <div className="vs-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Plug size={15} color="currentColor" />
            <strong>Connect Coding Agents (Universal MCP + Skill)</strong>
          </div>
          <button className="vs-btn vs-btn-icon" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="vs-modal-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Registers VibeStudio MCP server + installs <code className="vs-mono">SKILL.md</code> safely with automatic backups.
            </span>
            <button
              className="vs-btn vs-btn-primary vs-btn-sm"
              disabled={connecting || loading}
              onClick={() => connectAll()}
            >
              <Plug size={12} /> {connecting ? 'Connecting...' : 'Connect All Detected'}
            </button>
          </div>

          {loading ? (
            <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>
              Scanning installed agents...
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {clients.map((c) => (
                <div
                  key={c.id}
                  style={{
                    background: 'var(--bg-control)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 7,
                    padding: '8px 10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {c.display}
                      {c.mcpRegistered && c.skillInstalled ? (
                        <span className="vs-badge resolved">
                          <CheckCircle2 size={11} /> Connected
                        </span>
                      ) : c.detected ? (
                        <span className="vs-badge open">Detected · Ready</span>
                      ) : (
                        <span className="vs-badge">Not detected</span>
                      )}
                    </div>
                    <div className="vs-mono" style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      {c.configPath}
                    </div>
                  </div>
                  <button
                    className="vs-btn vs-btn-sm"
                    disabled={connecting}
                    onClick={() => connectAll([c.id])}
                  >
                    {c.mcpRegistered ? 'Re-sync' : 'Connect'}
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="vs-field" style={{ marginTop: 6 }}>
            <label>Manual MCP Config (works with Claude Desktop or any other MCP host)</label>
            <pre
              className="vs-mono"
              style={{
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 6,
                padding: 10,
                fontSize: 11,
                overflowX: 'auto',
              }}
            >
              {snippet}
            </pre>
          </div>
        </div>

        <div className="vs-modal-footer">
          <button className="vs-btn vs-btn-sm" onClick={load}>
            <RefreshCw size={12} /> Refresh
          </button>
          <button
            className="vs-btn vs-btn-primary vs-btn-sm"
            onClick={() => {
              navigator.clipboard.writeText(snippet);
              onToast('Copied MCP JSON config to clipboard');
            }}
          >
            <ClipboardCopy size={12} /> Copy MCP JSON
          </button>
        </div>
      </div>
    </div>
  );
};
