import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useDialogFocus } from './Modal';
import {
  ArrowUp,
  ChevronRight,
  Clock,
  Film,
  Folder,
  FolderOpen,
  Globe,
  HardDrive,
  Layers,
  Layout,
  Radio,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';

interface FolderEntry {
  name: string;
  path: string;
  projectKind: 'website' | 'video' | 'hybrid' | 'folder';
  hasIndexHtml: boolean;
  hasPackageJson: boolean;
  hasVideoEdl: boolean;
}

interface BrowseResult {
  currentDir: string;
  parentDir: string | null;
  breadcrumbs: Array<{ label: string; path: string }>;
  quickPlaces: Array<{ label: string; path: string }>;
  folders: FolderEntry[];
}

interface RecentProject {
  name: string;
  path: string;
  devUrl?: string;
  projectKind: 'website' | 'video' | 'hybrid' | 'folder';
  lastOpened: string;
}

interface RunningServer {
  port: number;
  url: string;
  title?: string;
}

interface ProjectBrowserModalProps {
  currentRootDir: string;
  currentDevUrl?: string;
  onSelect: (opts: { rootDir?: string; devUrl?: string }) => Promise<void>;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const ProjectBrowserModal: React.FC<ProjectBrowserModalProps> = ({
  currentRootDir,
  currentDevUrl,
  onSelect,
  onClose,
  onToast,
}) => {
  const [browse, setBrowse] = useState<BrowseResult | null>(null);
  const [recent, setRecent] = useState<RecentProject[]>([]);
  const [servers, setServers] = useState<RunningServer[]>([]);
  const [search, setSearch] = useState('');
  const [devUrlDraft, setDevUrlDraft] = useState(currentDevUrl || '');
  const [loading, setLoading] = useState(true);
  const [pickingNative, setPickingNative] = useState(false);

  const loadDir = useCallback(async (dir?: string) => {
    setLoading(true);
    try {
      const qs = dir ? `?dir=${encodeURIComponent(dir)}` : '';
      const res = await fetch(`/api/fs/browse${qs}`);
      if (res.ok) setBrowse(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshMeta = useCallback(async () => {
    const [recRes, srvRes] = await Promise.all([
      fetch('/api/fs/recent').then((r) => r.json()).catch(() => ({ recent: [] })),
      fetch('/api/fs/running-servers').then((r) => r.json()).catch(() => ({ servers: [] })),
    ]);
    setRecent(recRes.recent || []);
    setServers(srvRes.servers || []);
  }, []);

  useEffect(() => {
    // Start inside parent folder if current dir is a project, otherwise currentDir
    loadDir(currentRootDir);
    refreshMeta();
  }, [currentRootDir, loadDir, refreshMeta]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleNativePick = async () => {
    setPickingNative(true);
    try {
      const res = await fetch('/api/fs/pick-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initialDir: browse?.currentDir || currentRootDir }),
      });
      const data = await res.json();
      if (data.path) {
        await onSelect({ rootDir: data.path, devUrl: '' });
      }
    } catch {
      onToast('Could not open native folder picker — browse folders below instead.');
    } finally {
      setPickingNative(false);
    }
  };

  const filteredFolders = (browse?.folders || []).filter((f) =>
    !search.trim() || f.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, onClose);

  const renderKindBadge = (kind: FolderEntry['projectKind']) => {
    if (kind === 'website') return <span className="vs-kind-badge web">Website</span>;
    if (kind === 'video') return <span className="vs-kind-badge video">Video</span>;
    if (kind === 'hybrid') return <span className="vs-kind-badge hybrid">Web + Video</span>;
    return null;
  };

  return (
    <div className="vs-modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="vs-project-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vs-project-modal-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="vs-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <FolderOpen size={16} color="currentColor" />
            <h2 id="vs-project-modal-title" className="vs-modal-title">Open a project</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              className="vs-btn vs-btn-sm"
              disabled={pickingNative}
              onClick={handleNativePick}
            >
              <HardDrive size={13} /> {pickingNative ? 'Waiting for the folder picker…' : 'Choose a folder…'}
            </button>
            <button className="vs-icon-btn-sm" onClick={onClose} aria-label="Close">
              <X size={15} />
            </button>
          </div>
        </div>

        {/* 2-Column Body */}
        <div className="vs-project-modal-body">
          {/* Left Rail: Quick Places, Running Servers, Recent */}
          <aside className="vs-project-rail">
            <div className="vs-rail-group">
              <div className="vs-rail-label">Places</div>
              {(browse?.quickPlaces || []).map((qp) => (
                <button
                  key={qp.path}
                  className={`vs-rail-item ${browse?.currentDir === qp.path ? 'active' : ''}`}
                  onClick={() => loadDir(qp.path)}
                >
                  <Folder size={13} />
                  <span>{qp.label}</span>
                </button>
              ))}
            </div>

            <div className="vs-rail-group">
              <div className="vs-rail-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Running dev servers</span>
                <button className="vs-icon-btn-sm" style={{ width: 20, height: 20 }} title="Rescan ports" onClick={refreshMeta}>
                  <RefreshCw size={11} />
                </button>
              </div>
              {servers.length === 0 ? (
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', padding: '4px 8px' }}>
                  No dev servers running on localhost right now.
                </div>
              ) : (
                servers.map((srv) => (
                  <button
                    key={srv.port}
                    className="vs-rail-item"
                    onClick={() => onSelect({ devUrl: srv.url })}
                  >
                    <Radio size={13} color="#10b981" />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {srv.title || `localhost:${srv.port}`}
                    </span>
                    <span className="vs-mono" style={{ marginLeft: 'auto', fontSize: 10.5, color: 'var(--accent-success-text)' }}>
                      :{srv.port}
                    </span>
                  </button>
                ))
              )}
            </div>

            {recent.length > 0 && (
              <div className="vs-rail-group">
                <div className="vs-rail-label">Recent</div>
                {recent.slice(0, 6).map((r) => (
                  <button
                    key={r.path}
                    className={`vs-rail-item ${currentRootDir === r.path ? 'active' : ''}`}
                    onClick={() => onSelect({ rootDir: r.path, devUrl: r.devUrl || '' })}
                  >
                    <Clock size={12} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</span>
                  </button>
                ))}
              </div>
            )}
          </aside>

          {/* Main Visual Folder Explorer */}
          <div className="vs-project-explorer">
            {/* Breadcrumb & Search Row */}
            <div className="vs-explorer-toolbar">
              <div className="vs-breadcrumbs">
                <button
                  className="vs-icon-btn-sm"
                  disabled={!browse?.parentDir}
                  title="Up one folder"
                  onClick={() => browse?.parentDir && loadDir(browse.parentDir)}
                >
                  <ArrowUp size={13} />
                </button>
                {(browse?.breadcrumbs || []).slice(-4).map((bc, idx, arr) => (
                  <React.Fragment key={bc.path}>
                    <button
                      className={`vs-crumb ${idx === arr.length - 1 ? 'current' : ''}`}
                      onClick={() => loadDir(bc.path)}
                    >
                      {bc.label}
                    </button>
                    {idx < arr.length - 1 && <ChevronRight size={12} color="var(--text-muted)" />}
                  </React.Fragment>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <div className="vs-search-box">
                  <Search size={13} color="var(--text-muted)" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter folders..."
                  />
                </div>
                {browse && (
                  <button
                    className="vs-btn vs-btn-primary vs-btn-sm"
                    onClick={() => onSelect({ rootDir: browse.currentDir, devUrl: '' })}
                  >
                    Open this folder
                  </button>
                )}
              </div>
            </div>

            {/* Folder & Project Cards Grid */}
            <div className="vs-explorer-grid-wrap">
              {loading ? (
                <div style={{ padding: 30, textAlign: 'center', color: 'var(--text-muted)' }}>
                  Scanning folder...
                </div>
              ) : filteredFolders.length === 0 ? (
                <div style={{ padding: 30, textAlign: 'center', color: 'var(--text-muted)' }}>
                  No folders inside. Use <b>Open this folder</b> to open this one.
                </div>
              ) : (
                <div className="vs-explorer-grid">
                  {filteredFolders.map((item) => {
                    const isProject = item.projectKind !== 'folder';
                    const isCurrent = item.path.toLowerCase() === currentRootDir.toLowerCase();
                    return (
                      <div
                        key={item.path}
                        className={`vs-folder-card ${isCurrent ? 'current' : ''}`}
                        onClick={() => {
                          if (isProject) {
                            onSelect({ rootDir: item.path, devUrl: '' });
                          } else {
                            loadDir(item.path);
                          }
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                          <div className={`vs-folder-icon ${item.projectKind}`}>
                            {item.projectKind === 'website' ? (
                              <Layout size={15} />
                            ) : item.projectKind === 'video' ? (
                              <Film size={15} />
                            ) : item.projectKind === 'hybrid' ? (
                              <Layers size={15} />
                            ) : (
                              <Folder size={15} />
                            )}
                          </div>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div className="vs-folder-name">{item.name}</div>
                            <div style={{ display: 'flex', gap: 5, marginTop: 3, alignItems: 'center' }}>
                              {renderKindBadge(item.projectKind)}
                              {isCurrent && <span className="vs-badge resolved">Active</span>}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                          {isProject && (
                            <button
                              className="vs-icon-btn-sm"
                              title="Browse subfolders inside"
                              onClick={(e) => {
                                e.stopPropagation();
                                loadDir(item.path);
                              }}
                            >
                              <ChevronRight size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom Live URL Connect Bar */}
            <form
              className="vs-explorer-url-bar"
              onSubmit={(e) => {
                e.preventDefault();
                if (devUrlDraft.trim()) onSelect({ devUrl: devUrlDraft.trim() });
              }}
            >
              <Globe size={14} color="currentColor" />
              <input
                className="vs-input vs-mono"
                style={{ flex: 1, fontSize: 12 }}
                value={devUrlDraft}
                onChange={(e) => setDevUrlDraft(e.target.value)}
                placeholder="Or open a running dev server, like http://localhost:5173"
                aria-label="Dev server address"
              />
              <button type="submit" className="vs-btn vs-btn-sm" disabled={!devUrlDraft.trim()}>
                Open
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
