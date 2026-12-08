import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Box,
  Camera,
  Check,
  Copy,
  Cpu,
  Crosshair,
  Film,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Loader2,
  MessageSquare,
  Paintbrush,
  Palette,
  Play,
  RefreshCw,
  Send,
  Settings2,
  Shapes,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { ApiKeysPanel } from './ApiKeysPanel';
import { BrandMark } from './BrandMark';

export type AiProviderId = 'omniroute' | 'pollinations' | 'ollama' | 'openrouter' | 'custom';
export type AiPreferredProvider = 'auto' | AiProviderId;

export type ImageStylePreset =
  | 'apple-product'
  | '3d-glass'
  | 'editorial-photo'
  | 'minimal-illustration'
  | 'abstract-mesh'
  | 'none';

export type ImageAspectRatio = '16:9' | '1:1' | '9:16' | '4:3';

export interface AiPublicSettings {
  provider: AiPreferredProvider;
  omnirouteUrl: string;
  omnirouteModel: string;
  ollamaUrl: string;
  ollamaModel: string;
  pollinationsModel: string;
  pollinationsImageModel: string;
  openrouterModel: string;
  customBaseUrl: string;
  customModel: string;
  hasApiKey: boolean;
}

export interface GeneratedImageItem {
  id: string;
  filename: string;
  relativePath: string;
  url: string;
  prompt: string;
  style: ImageStylePreset;
  width: number;
  height: number;
  sizeBytes?: number;
  providerUsed: string;
  createdAt: string;
  cooldownSec?: number;
}

export interface AiStatusResponse {
  activeProvider: AiProviderId;
  activeModel: string;
  hasApiKey: boolean;
  settings: AiPublicSettings;
  providers: {
    omniroute: {
      online: boolean;
      installed: boolean;
      url: string;
      models: string[];
      freeCombos: string[];
    };
    ollama: {
      online: boolean;
      url: string;
      models: string[];
    };
    pollinations: {
      available: boolean;
      textEndpoint: string;
      imageEndpoint: string;
      models: string[];
      imageModels: string[];
    };
    openrouter: {
      configured: boolean;
      model: string;
    };
    custom: {
      configured: boolean;
      baseUrl: string;
      model: string;
    };
  };
  generatedImages: GeneratedImageItem[];
}

export type AiActionSuggestion =
  | {
      type: 'apply-css';
      label: string;
      styles: Record<string, string>;
      description?: string;
    }
  | {
      type: 'apply-theme';
      label: string;
      cssText: string;
      description?: string;
    }
  | {
      type: 'generate-image';
      label: string;
      prompt: string;
      style?: ImageStylePreset;
      aspectRatio?: ImageAspectRatio;
    }
  | {
      type: 'send-to-agent';
      label: string;
      title: string;
      note: string;
    };

export interface AiChatResponse {
  reply: string;
  providerUsed: AiProviderId;
  modelUsed: string;
  actions: AiActionSuggestion[];
  fallbackUsed?: boolean;
  fallbackReason?: string;
}

interface ChatEntry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  providerUsed?: AiProviderId;
  modelUsed?: string;
  actions?: AiActionSuggestion[];
  fallbackReason?: string;
  error?: boolean;
}

export interface AiAssistantPanelProps {
  open: boolean;
  initialTab?: 'chat' | 'image';
  initialPrompt?: string;
  onClose: () => void;
  projectName: string;
  selectedElementSummary?: string;
  onApplyCssStyles: (styles: Record<string, string>, label: string) => void;
  onApplySiteTheme: (cssText: string, label: string) => void;
  onSendToAgent: (title: string, note: string) => Promise<void>;
  onImageGenerated: (asset: {
    id: string;
    name: string;
    relativePath: string;
    url: string;
    kind: 'image';
    sizeBytes: number;
    ext: string;
  }) => void;
  onToast: (msg: string) => void;
}

const STARTER_CHIPS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Give me 3 ambitious ideas for this site',
    prompt: 'Give me 3 ambitious, high-craft visual and UX upgrade ideas for this site with concrete actions I can try right away.',
  },
  {
    label: 'Make selected button look like Apple',
    prompt: 'Restyle the currently selected button or element with crisp Apple Cupertino liquid-glass polish and refined typography.',
  },
  {
    label: 'Rewrite hero headline to convert better',
    prompt: 'Rewrite my hero headline and subheadline to be sharper, clearer, and higher-converting — give me 3 strong options without generic marketing fluff.',
  },
  {
    label: 'Audit this page for generic AI slop',
    prompt: 'Audit this page design for generic AI slop (overused gradients, cluttered cards, noisy typography, weak hierarchy) and give me concrete studio-grade fixes.',
  },
];

const STYLE_PRESETS: Array<{
  id: ImageStylePreset;
  label: string;
  hint: string;
  icon: React.FC<{ size?: number }>;
}> = [
  { id: 'apple-product', label: 'Apple Product Studio', hint: 'Clean studio light', icon: Box },
  { id: '3d-glass', label: '3D Frosted Glass', hint: 'Refracted depth', icon: Layers },
  { id: 'editorial-photo', label: 'Editorial Photo', hint: 'Natural 50mm film', icon: Camera },
  { id: 'abstract-mesh', label: 'Abstract Mesh', hint: 'Calm hero backdrop', icon: Palette },
  { id: 'minimal-illustration', label: 'Minimal Vector', hint: 'Crisp editorial art', icon: Shapes },
  { id: 'none', label: 'Raw Prompt', hint: 'No style suffix', icon: Wand2 },
];

const ASPECT_OPTIONS: Array<{
  id: ImageAspectRatio;
  label: string;
  dims: string;
}> = [
  { id: '16:9', label: '16:9 Hero', dims: '1280×720' },
  { id: '1:1', label: '1:1 Square', dims: '1024×1024' },
  { id: '9:16', label: '9:16 Reels', dims: '768×1344' },
  { id: '4:3', label: '4:3 Card', dims: '1152×864' },
];

const PANEL_STYLES = `
.vs-ai-drawer {
  position: fixed;
  top: 48px;
  right: 0;
  bottom: 0;
  width: 448px;
  max-width: calc(100vw - 12px);
  z-index: 60;
  background: var(--bg-chrome);
  border-left: 1px solid var(--border-strong);
  box-shadow: var(--shadow-float);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: vsAiSlideIn 180ms cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes vsAiSlideIn {
  from {
    opacity: 0;
    transform: translateX(20px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes vsAiSpin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes vsAiPulse {
  0%, 100% {
    opacity: 0.45;
  }
  50% {
    opacity: 0.9;
  }
}

.vs-ai-spin {
  animation: vsAiSpin 900ms linear infinite;
}

.vs-ai-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px 10px;
  border-bottom: 1px solid var(--border-subtle);
  background: var(--bg-chrome);
  flex-shrink: 0;
}

.vs-ai-title-wrap {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.vs-ai-logo-badge {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: none;
  overflow: hidden;
  border: 1px solid rgb(var(--accent-rgb) / 0.32);
  color: var(--accent-text);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.vs-ai-title {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.015em;
  line-height: 1.2;
}

.vs-ai-subtitle {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 220px;
}

.vs-ai-tabs-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px 8px;
  background: var(--bg-chrome);
  flex-shrink: 0;
}

.vs-ai-status-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 14px 10px;
  border-bottom: 1px solid var(--border-subtle);
  flex-shrink: 0;
}

.vs-ai-provider-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 10px;
  border-radius: 99px;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  font-size: 11.5px;
  font-weight: 500;
  color: var(--text-secondary);
  min-width: 0;
  max-width: 100%;
}

.vs-ai-provider-dot {
  width: 7px;
  height: 7px;
  border-radius: 99px;
  flex-shrink: 0;
}

.vs-ai-settings-drawer {
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-strong);
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex-shrink: 0;
  max-height: 320px;
  overflow-y: auto;
}

.vs-ai-settings-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.vs-ai-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.vs-ai-field-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
}

.vs-ai-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.vs-ai-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.vs-ai-context-chip {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 10px;
  border-radius: 8px;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  font-size: 11.5px;
  color: var(--text-secondary);
  flex-shrink: 0;
}

.vs-ai-welcome-card {
  padding: 6px 2px 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.vs-ai-welcome-card h3 {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.vs-ai-welcome-card > p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--text-secondary);
}

/* Starter prompts: one list of plain rows, no boxes inside a box. */
.vs-ai-starter-list {
  display: flex;
  flex-direction: column;
  margin-top: 6px;
  border-top: 1px solid var(--border-subtle);
}

.vs-ai-starter-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  text-align: left;
  padding: 11px 4px;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--border-subtle);
  border-radius: 0;
  color: var(--text-primary);
  font-size: 12.5px;
  font-weight: 500;
  transition: color 140ms ease, padding 140ms ease;
}

.vs-ai-starter-chip svg { color: var(--text-muted); transition: color 140ms ease; }

.vs-ai-starter-chip:hover:not(:disabled) { color: var(--accent-text); padding-left: 8px; }
.vs-ai-starter-chip:hover:not(:disabled) svg { color: var(--accent-text); }

.vs-ai-msg {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 100%;
}

.vs-ai-msg-user {
  align-items: flex-end;
}

.vs-ai-msg-assistant {
  align-items: flex-start;
}

.vs-ai-bubble-user {
  background: rgb(var(--accent-rgb) / 0.18);
  border: 1px solid rgb(var(--accent-rgb) / 0.34);
  color: var(--text-primary);
  padding: 9px 12px;
  border-radius: 12px 12px 4px 12px;
  font-size: 12.5px;
  line-height: 1.5;
  max-width: 90%;
  white-space: pre-wrap;
  word-break: break-word;
}

.vs-ai-bubble-assistant {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  padding: 11px 13px;
  border-radius: 12px 12px 12px 4px;
  font-size: 12.5px;
  line-height: 1.55;
  width: 100%;
  word-break: break-word;
}

.vs-ai-bubble-error {
  border-color: rgba(225, 29, 72, 0.45);
  background: rgba(225, 29, 72, 0.1);
}

.vs-ai-msg-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10.5px;
  color: var(--text-muted);
  padding: 0 2px;
}

.vs-ai-actions-stack {
  display: flex;
  flex-direction: column;
  gap: 7px;
  width: 100%;
  margin-top: 2px;
}

.vs-ai-action-card {
  background: var(--bg-control);
  border: 1px solid var(--border-subtle);
  border-radius: 10px;
  padding: 10px 11px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  transition: border-color 140ms ease;
}

.vs-ai-action-card:hover {
  border-color: var(--border-strong);
}

.vs-ai-action-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.vs-ai-action-title {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
  min-width: 0;
}

.vs-ai-action-preview {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-secondary);
  background: var(--bg-canvas);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 6px 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}

.vs-ai-composer {
  padding: 10px 14px 12px;
  border-top: 1px solid var(--border-subtle);
  background: var(--bg-chrome);
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
}

.vs-ai-composer-box {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  background: var(--bg-canvas);
  border: 1px solid var(--border-subtle);
  border-radius: 10px;
  padding: 7px 8px 7px 11px;
  transition: border-color 140ms ease;
}

.vs-ai-composer-box:focus-within {
  border-color: var(--accent-text);
}

.vs-ai-composer-input {
  flex: 1;
  min-height: 22px;
  max-height: 116px;
  resize: none;
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 12.5px;
  line-height: 1.45;
  outline: none;
}

.vs-ai-composer-input::placeholder {
  color: var(--text-muted);
}

.vs-ai-style-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}

.vs-ai-style-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 9px;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  text-align: left;
  transition: background 140ms ease, border-color 140ms ease;
}

.vs-ai-style-chip:hover {
  background: var(--bg-control);
  border-color: var(--border-strong);
}

.vs-ai-style-chip.active {
  background: rgb(var(--accent-rgb) / 0.14);
  border-color: rgb(var(--accent-rgb) / 0.55);
}

.vs-ai-ratio-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.vs-ai-ratio-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 7px 6px;
  border-radius: 8px;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-secondary);
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}

.vs-ai-ratio-btn:hover {
  background: var(--bg-control);
  color: var(--text-primary);
}

.vs-ai-ratio-btn.active {
  background: rgb(var(--accent-rgb) / 0.16);
  border-color: rgb(var(--accent-rgb) / 0.55);
  color: var(--text-primary);
}

.vs-ai-loading-card {
  border-radius: 11px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  padding: 18px 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  text-align: center;
}

.vs-ai-loading-bar {
  width: 100%;
  height: 110px;
  border-radius: 8px;
  background: var(--bg-control);
  animation: vsAiPulse 1.4s ease-in-out infinite;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.vs-ai-gallery {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.vs-ai-image-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 11px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: border-color 140ms ease;
}

.vs-ai-image-card:hover {
  border-color: var(--border-strong);
}

.vs-ai-image-stage {
  position: relative;
  width: 100%;
  background: var(--bg-canvas);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  max-height: 230px;
}

.vs-ai-image-stage img {
  width: 100%;
  height: auto;
  max-height: 230px;
  object-fit: cover;
  display: block;
}

.vs-ai-image-badge {
  position: absolute;
  bottom: 8px;
  right: 8px;
  padding: 2px 7px;
  border-radius: 6px;
  background: rgba(11, 12, 15, 0.78);
  border: 1px solid rgb(var(--ink) / 0.14);
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--text-primary);
}

.vs-ai-image-info {
  padding: 10px 11px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.vs-ai-image-prompt {
  font-size: 12px;
  color: var(--text-primary);
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.vs-ai-image-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.vs-ai-inline-code {
  font-family: var(--font-mono);
  font-size: 11.5px;
  background: var(--bg-canvas);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  padding: 1px 5px;
  color: var(--text-primary);
}

.vs-ai-code-block {
  font-family: var(--font-mono);
  font-size: 11px;
  background: var(--bg-canvas);
  border: 1px solid var(--border-subtle);
  border-radius: 7px;
  padding: 8px 10px;
  overflow-x: auto;
  margin: 6px 0;
  color: var(--text-secondary);
  white-space: pre;
}
`;

function renderInlineSpans(line: string, keyPrefix: string): React.ReactNode[] {
  const tokens = line.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((tok, idx) => {
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code key={`${keyPrefix}-${idx}`} className="vs-ai-inline-code">
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return <strong key={`${keyPrefix}-${idx}`}>{tok.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={`${keyPrefix}-${idx}`}>{tok}</React.Fragment>;
  });
}

function renderFormattedReply(text: string): React.ReactNode {
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts.map((segment, segIdx) => {
    if (segment.startsWith('```') && segment.endsWith('```')) {
      const inner = segment.replace(/^```[a-zA-Z0-9_-]*\n?/, '').replace(/```$/, '').trim();
      return (
        <pre key={`code-${segIdx}`} className="vs-ai-code-block">
          {inner}
        </pre>
      );
    }
    const lines = segment.split('\n');
    return (
      <div key={`txt-${segIdx}`} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {lines.map((rawLine, lineIdx) => {
          const line = rawLine.trimEnd();
          if (!line.trim()) {
            return <div key={`sp-${lineIdx}`} style={{ height: 4 }} />;
          }
          const bulletMatch = line.match(/^\s*[-*•]\s+(.*)$/);
          if (bulletMatch) {
            return (
              <div key={`b-${lineIdx}`} style={{ display: 'flex', gap: 7, paddingLeft: 4 }}>
                <span style={{ color: 'var(--accent-text)', fontWeight: 700 }}>·</span>
                <span>{renderInlineSpans(bulletMatch[1], `${segIdx}-${lineIdx}`)}</span>
              </div>
            );
          }
          const numMatch = line.match(/^\s*(\d+)\.\s+(.*)$/);
          if (numMatch) {
            return (
              <div key={`n-${lineIdx}`} style={{ display: 'flex', gap: 7, paddingLeft: 2 }}>
                <span
                  className="vs-mono"
                  style={{ color: 'var(--accent-text)', fontWeight: 600, fontSize: 11.5 }}
                >
                  {numMatch[1]}.
                </span>
                <span>{renderInlineSpans(numMatch[2], `${segIdx}-${lineIdx}`)}</span>
              </div>
            );
          }
          const headingMatch = line.match(/^#{1,3}\s+(.*)$/);
          if (headingMatch) {
            return (
              <div
                key={`h-${lineIdx}`}
                style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-primary)', marginTop: 4 }}
              >
                {renderInlineSpans(headingMatch[1], `${segIdx}-${lineIdx}`)}
              </div>
            );
          }
          return (
            <div key={`p-${lineIdx}`}>
              {renderInlineSpans(line, `${segIdx}-${lineIdx}`)}
            </div>
          );
        })}
      </div>
    );
  });
}

function getProviderDisplayLabel(status: AiStatusResponse | null): {
  text: string;
  dotColor: string;
} {
  if (!status) {
    return { text: 'Checking free AI engines...', dotColor: 'var(--text-muted)' };
  }
  switch (status.activeProvider) {
    case 'omniroute':
      return {
        text: `OmniRoute Free · ${status.activeModel}`,
        dotColor: 'var(--accent-success, #10b981)',
      };
    case 'ollama':
      return {
        text: `Ollama Local · ${status.activeModel}`,
        dotColor: 'var(--accent-success, #10b981)',
      };
    case 'openrouter':
      return {
        text: `OpenRouter · ${status.activeModel.split('/').pop() || status.activeModel}`,
        dotColor: 'var(--accent-primary)',
      };
    case 'custom':
      return {
        text: `Custom · ${status.activeModel}`,
        dotColor: 'var(--accent-primary)',
      };
    default:
      return {
        text: 'Pollinations Free ($0)',
        dotColor: 'var(--accent-success, #10b981)',
      };
  }
}

function getExtFromFilename(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '.png';
}

export const AiAssistantPanel: React.FC<AiAssistantPanelProps> = ({
  open,
  initialTab,
  initialPrompt,
  onClose,
  projectName,
  selectedElementSummary,
  onApplyCssStyles,
  onApplySiteTheme,
  onSendToAgent,
  onImageGenerated,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<'chat' | 'image'>(initialTab || 'chat');
  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [startingOmni, setStartingOmni] = useState(false);

  // Settings panel state
  const [showSettings, setShowSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [draftProvider, setDraftProvider] = useState<AiPreferredProvider>('auto');
  const [draftOmniUrl, setDraftOmniUrl] = useState('http://127.0.0.1:20128');
  const [draftOmniModel, setDraftOmniModel] = useState('free-coding');
  const [draftOllamaUrl, setDraftOllamaUrl] = useState('http://127.0.0.1:11434');
  const [draftOllamaModel, setDraftOllamaModel] = useState('');
  const [draftPollinationsModel, setDraftPollinationsModel] = useState('openai-fast');
  const [draftOpenRouterModel, setDraftOpenRouterModel] = useState(
    'meta-llama/llama-3.3-70b-instruct:free',
  );
  const [draftCustomUrl, setDraftCustomUrl] = useState('');
  const [draftCustomModel, setDraftCustomModel] = useState('');

  // Chat state
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [completedActions, setCompletedActions] = useState<Record<string, boolean>>({});
  const [busyActionKey, setBusyActionKey] = useState<string | null>(null);

  // Image Studio state
  const [imagePrompt, setImagePrompt] = useState('');
  const [imageStyle, setImageStyle] = useState<ImageStylePreset>('apple-product');
  const [imageAspect, setImageAspect] = useState<ImageAspectRatio>('16:9');
  const [generatingImage, setGeneratingImage] = useState(false);
  // Seconds left before the keyless image service accepts another request (0 = ready)
  const [imageCooldown, setImageCooldown] = useState(0);
  const [imageError, setImageError] = useState<string | null>(null);
  useEffect(() => {
    if (imageCooldown <= 0) return;
    const t = window.setTimeout(() => setImageCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [imageCooldown]);
  const [gallery, setGallery] = useState<GeneratedImageItem[]>([]);
  const [copiedPathId, setCopiedPathId] = useState<string | null>(null);
  const [sendingImageId, setSendingImageId] = useState<string | null>(null);

  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLTextAreaElement | null>(null);
  const lastConsumedPromptRef = useRef<string>('');
  const messagesRef = useRef<ChatEntry[]>(messages);
  messagesRef.current = messages;

  const syncDraftSettings = useCallback((nextStatus: AiStatusResponse) => {
    const s = nextStatus.settings;
    if (!s) return;
    setDraftProvider(s.provider || 'auto');
    setDraftOmniUrl(s.omnirouteUrl || 'http://127.0.0.1:20128');
    setDraftOmniModel(s.omnirouteModel || 'free-coding');
    setDraftOllamaUrl(s.ollamaUrl || 'http://127.0.0.1:11434');
    setDraftOllamaModel(s.ollamaModel || '');
    setDraftPollinationsModel(s.pollinationsModel || 'openai-fast');
    setDraftOpenRouterModel(s.openrouterModel || 'meta-llama/llama-3.3-70b-instruct:free');
    setDraftCustomUrl(s.customBaseUrl || '');
    setDraftCustomModel(s.customModel || '');
  }, []);

  const refreshStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/ai/status');
      if (!res.ok) throw new Error(await res.text());
      const raw = await res.json();
      const next: AiStatusResponse = raw?.status ? raw.status : raw;
      setStatus(next);
      syncDraftSettings(next);
      if (Array.isArray(next.generatedImages)) {
        setGallery(next.generatedImages);
      }
    } catch {
      // Keep UI usable even if status endpoint hasn't loaded yet
    } finally {
      setLoadingStatus(false);
    }
  }, [syncDraftSettings]);

  // Refresh provider status & gallery when opened or project changes
  useEffect(() => {
    if (open) {
      refreshStatus();
    }
  }, [open, projectName, refreshStatus]);

  // Escape closes drawer when open
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Auto-scroll chat feed
  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, chatBusy]);

  const sendChatMessage = useCallback(
    async (textOverride?: string) => {
      const text = (textOverride ?? chatInput).trim();
      if (!text || chatBusy) return;

      const userEntry: ChatEntry = {
        id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        content: text,
      };
      const nextHistory = [...messagesRef.current, userEntry];
      setMessages(nextHistory);
      if (textOverride === undefined) {
        setChatInput('');
      }
      setChatBusy(true);

      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: nextHistory
              .filter((m) => !m.error)
              .map((m) => ({ role: m.role, content: m.content })),
            projectContext: {
              projectName,
              selectedElementSummary,
              activeTab,
            },
          }),
        });
        if (!res.ok) {
          const errBody = await res.text();
          let message = errBody;
          try {
            const parsed = JSON.parse(errBody);
            message = parsed.error || errBody;
          } catch {
            // plain text
          }
          throw new Error(message || `Request failed (${res.status})`);
        }
        const data = (await res.json()) as AiChatResponse;
        const assistantEntry: ChatEntry = {
          id: `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          content: data.reply || 'Done.',
          providerUsed: data.providerUsed,
          modelUsed: data.modelUsed,
          actions: Array.isArray(data.actions) ? data.actions : [],
          fallbackReason: data.fallbackUsed ? data.fallbackReason : undefined,
        };
        setMessages((prev) => [...prev, assistantEntry]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'assistant',
            content: `Could not reach the AI engine: ${msg}. You can switch providers via the gear icon or retry in a moment.`,
            error: true,
          },
        ]);
        onToast(`AI error: ${msg}`);
      } finally {
        setChatBusy(false);
      }
    },
    [activeTab, chatBusy, chatInput, onToast, projectName, selectedElementSummary],
  );

  const handleGenerateImage = useCallback(
    async (overrides?: {
      prompt?: string;
      style?: ImageStylePreset;
      aspectRatio?: ImageAspectRatio;
    }) => {
      const promptToUse = (overrides?.prompt ?? imagePrompt).trim();
      const styleToUse = overrides?.style ?? imageStyle;
      const ratioToUse = overrides?.aspectRatio ?? imageAspect;

      if (!promptToUse || generatingImage || imageCooldown > 0) return;
      setGeneratingImage(true);
      setImageError(null);
      try {
        const res = await fetch('/api/ai/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: promptToUse,
            style: styleToUse,
            aspectRatio: ratioToUse,
          }),
        });
        if (!res.ok) {
          const errBody = await res.text();
          let message = errBody;
          let retryAfter = 0;
          try {
            const parsed = JSON.parse(errBody);
            message = parsed.error || errBody;
            retryAfter = Number(parsed.retryAfter) || 0;
          } catch {
            // plain text
          }
          if (res.status === 429) setImageCooldown(retryAfter || 45);
          throw new Error(message || `Image generation failed (${res.status})`);
        }
        const raw = await res.json();
        const created: GeneratedImageItem = raw?.image ? raw.image : raw;
        setGallery((prev) => [created, ...prev.filter((g) => g.filename !== created.filename)]);
        onImageGenerated({
          id: created.id,
          name: created.filename,
          relativePath: created.relativePath,
          url: created.url,
          kind: 'image',
          sizeBytes: created.sizeBytes ?? 0,
          ext: getExtFromFilename(created.filename),
        });
        onToast(`Saved free AI image to ${created.relativePath}`);
        // Keyless use allows one image per ~45 s; show the wait up front instead of failing next time
        if (created.cooldownSec) setImageCooldown(created.cooldownSec);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setImageError(msg);
      } finally {
        setGeneratingImage(false);
      }
    },
    [generatingImage, imageAspect, imageCooldown, imagePrompt, imageStyle, onImageGenerated, onToast],
  );

  // Sync initialTab & initialPrompt when drawer opens or receives a new prompt from Prompts Store
  // Apply the requested tab only when the drawer opens or the request changes. This must not
  // depend on sendChatMessage (which changes with activeTab), or a user's tab click gets undone.
  useEffect(() => {
    if (open && initialTab) setActiveTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const targetTab = initialTab || 'chat';

    const trimmedPrompt = (initialPrompt || '').trim();
    if (!trimmedPrompt) {
      lastConsumedPromptRef.current = '';
      return;
    }

    const promptKey = `${targetTab}::${trimmedPrompt}`;
    if (lastConsumedPromptRef.current === promptKey) return;
    lastConsumedPromptRef.current = promptKey;

    if (targetTab === 'image') {
      setImagePrompt(trimmedPrompt);
      window.setTimeout(() => imageInputRef.current?.focus(), 60);
    } else {
      // Run Master Prompt directly in Co-pilot with 1 click
      setChatInput('');
      sendChatMessage(trimmedPrompt);
    }
  }, [open, initialTab, initialPrompt, sendChatMessage]);

  const handleStartOmniRoute = async () => {
    if (startingOmni) return;
    setStartingOmni(true);
    try {
      const res = await fetch('/api/ai/omniroute/start', { method: 'POST' });
      const data = (await res.json()) as { ok: boolean; online: boolean; message: string };
      onToast(data.message || (data.online ? 'OmniRoute Free is online.' : 'OmniRoute did not start.'));
      await refreshStatus();
    } catch (err) {
      onToast(`Could not start OmniRoute: ${String(err)}`);
    } finally {
      setStartingOmni(false);
    }
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      const payload: Record<string, unknown> = {
        provider: draftProvider,
        omnirouteUrl: draftOmniUrl,
        omnirouteModel: draftOmniModel,
        ollamaUrl: draftOllamaUrl,
        ollamaModel: draftOllamaModel,
        pollinationsModel: draftPollinationsModel,
        openrouterModel: draftOpenRouterModel,
        customBaseUrl: draftCustomUrl,
        customModel: draftCustomModel,
      };
      const res = await fetch('/api/ai/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(await res.text());
      const raw = await res.json();
      if (raw?.status) {
        setStatus(raw.status);
        syncDraftSettings(raw.status);
      } else {
        await refreshStatus();
      }
      onToast('AI provider settings saved.');
    } catch (err) {
      onToast(`Could not save AI settings: ${String(err)}`);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRunAction = async (msgId: string, idx: number, action: AiActionSuggestion) => {
    const key = `${msgId}-${idx}`;
    if (action.type === 'apply-css') {
      onApplyCssStyles(action.styles, action.label);
      setCompletedActions((prev) => ({ ...prev, [key]: true }));
      onToast(`Applied "${action.label}" live`);
      return;
    }

    if (action.type === 'apply-theme') {
      onApplySiteTheme(action.cssText, action.label);
      setCompletedActions((prev) => ({ ...prev, [key]: true }));
      onToast(`Previewing "${action.label}" theme live`);
      return;
    }

    if (action.type === 'generate-image') {
      const nextStyle = action.style || imageStyle;
      const nextRatio = action.aspectRatio || imageAspect;
      setImagePrompt(action.prompt);
      if (action.style) setImageStyle(action.style);
      if (action.aspectRatio) setImageAspect(action.aspectRatio);
      setActiveTab('image');
      setCompletedActions((prev) => ({ ...prev, [key]: true }));
      await handleGenerateImage({
        prompt: action.prompt,
        style: nextStyle,
        aspectRatio: nextRatio,
      });
      return;
    }

    if (action.type === 'send-to-agent') {
      setBusyActionKey(key);
      try {
        await onSendToAgent(action.title, action.note);
        setCompletedActions((prev) => ({ ...prev, [key]: true }));
      } finally {
        setBusyActionKey(null);
      }
    }
  };

  const handleUseImageOnSite = async (img: GeneratedImageItem) => {
    setSendingImageId(img.id);
    try {
      await onSendToAgent(
        `Add generated artwork (${img.filename}) to website`,
        [
          `Integrate the AI-generated image saved at \`${img.relativePath}\` (${img.width}×${img.height}, style: \`${img.style}\`) into the website.`,
          `Artwork description: "${img.prompt}".`,
          selectedElementSummary ? `Target area / selected element: ${selectedElementSummary}.` : '',
          'Ensure crisp aspect ratio framing (`object-fit: cover`), responsive sizing, and clean visual balance with surrounding typography.',
        ]
          .filter(Boolean)
          .join('\n\n'),
      );
    } finally {
      setSendingImageId(null);
    }
  };

  const handleAddImageToBin = (img: GeneratedImageItem) => {
    onImageGenerated({
      id: img.id,
      name: img.filename,
      relativePath: img.relativePath,
      url: img.url,
      kind: 'image',
      sizeBytes: img.sizeBytes ?? 0,
      ext: getExtFromFilename(img.filename),
    });
    onToast(`Added ${img.filename} to Video & Media Bin`);
  };

  const handleCopyImagePath = async (img: GeneratedImageItem) => {
    try {
      await navigator.clipboard.writeText(img.relativePath);
      setCopiedPathId(img.id);
      onToast(`Copied ${img.relativePath}`);
      window.setTimeout(() => {
        setCopiedPathId((curr) => (curr === img.id ? null : curr));
      }, 1800);
    } catch {
      onToast(img.relativePath);
    }
  };

  if (!open) return null;

  const providerPill = getProviderDisplayLabel(status);
  const omniOnline = Boolean(status?.providers.omniroute.online);
  const omniModels = status?.providers.omniroute.models || [
    'free-coding',
    'free-pool',
    'free-reasoning',
    'free-fast',
  ];
  const ollamaModels = status?.providers.ollama.models || [];

  return (
    <>
      <style>{PANEL_STYLES}</style>
      <aside
        className="vs-ai-drawer"
        role="complementary"
        aria-label="AI Studio"
      >
        {/* Drawer Header */}
        <div className="vs-ai-header">
          <div className="vs-ai-title-wrap">
            <div className="vs-ai-logo-badge">
              <BrandMark size={28} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="vs-ai-title">AI Studio</div>
              <div className="vs-ai-subtitle">
                {projectName} · free models
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className={`vs-btn vs-btn-icon ${showSettings ? 'active' : ''}`}
              onClick={() => setShowSettings((v) => !v)}
              title="AI Provider Settings"
              aria-label="Toggle AI Provider Settings"
            >
              <Settings2 size={14} />
            </button>
            <button
              type="button"
              className="vs-btn vs-btn-icon"
              onClick={onClose}
              title="Close AI Studio (Esc)"
              aria-label="Close AI Studio"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Two Crisp Tabs */}
        <div className="vs-ai-tabs-row">
          <div className="vs-segmented" style={{ width: '100%' }}>
            <button
              type="button"
              className={`vs-seg-btn ${activeTab === 'chat' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setActiveTab('chat')}
            >
              <MessageSquare size={13} /> Co-pilot
            </button>
            <button
              type="button"
              className={`vs-seg-btn ${activeTab === 'image' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setActiveTab('image')}
            >
              <ImageIcon size={13} /> Image studio
              {gallery.length > 0 && (
                <span
                  className="vs-mono"
                  style={{
                    fontSize: 10.5,
                    color: 'var(--text-muted)',
                    marginLeft: 2,
                  }}
                >
                  {gallery.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Live Provider Status Strip */}
        <div className="vs-ai-status-bar">
          <div className="vs-ai-provider-pill" title="Currently active AI engine">
            <span
              className="vs-ai-provider-dot"
              style={{ background: providerPill.dotColor }}
            />
            <span
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {providerPill.text}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
            {!omniOnline && (
              <button
                type="button"
                className="vs-btn vs-btn-sm vs-btn-emerald"
                disabled={startingOmni}
                onClick={handleStartOmniRoute}
                title="Launch local OmniRoute free model gateway on 127.0.0.1:20128"
              >
                {startingOmni ? (
                  <Loader2 size={12} className="vs-ai-spin" />
                ) : (
                  <Play size={11} />
                )}
                {startingOmni ? 'Starting…' : 'Start OmniRoute'}
              </button>
            )}
            <button
              type="button"
              className="vs-icon-btn-sm"
              disabled={loadingStatus}
              onClick={refreshStatus}
              title="Refresh local providers (OmniRoute, Ollama)"
              aria-label="Refresh provider status"
            >
              <RefreshCw size={12} className={loadingStatus ? 'vs-ai-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Collapsible Provider Settings Drawer */}
        {showSettings && (
          <div className="vs-ai-settings-drawer">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 12 }}>
                <Cpu size={13} color="var(--accent-text)" />
                Provider &amp; Free Model Settings
              </div>
              {status?.hasApiKey && (
                <span
                  style={{
                    fontSize: 11,
                    color: 'var(--accent-success, #10b981)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <KeyRound size={11} /> Key saved
                </span>
              )}
            </div>

            <div className="vs-ai-field">
              <label className="vs-ai-field-label" htmlFor="vs-ai-provider-select">
                Active Engine
              </label>
              <select
                id="vs-ai-provider-select"
                className="vs-select"
                value={draftProvider}
                onChange={(e) => setDraftProvider(e.target.value as AiPreferredProvider)}
              >
                <option value="auto">Auto (OmniRoute → Ollama → Pollinations Free)</option>
                <option value="omniroute">
                  OmniRoute Local Free {omniOnline ? '(Online)' : '(Offline)'}
                </option>
                <option value="pollinations">Pollinations Free ($0 · Zero Key)</option>
                <option value="ollama">
                  Ollama Local {status?.providers.ollama.online ? `(${ollamaModels.length} models)` : '(Offline)'}
                </option>
                <option value="openrouter">OpenRouter (Free Tier API Key)</option>
                <option value="custom">Custom OpenAI-Compatible Endpoint</option>
              </select>
            </div>

            {(draftProvider === 'auto' || draftProvider === 'omniroute') && (
              <div className="vs-ai-settings-grid">
                <div className="vs-ai-field">
                  <label className="vs-ai-field-label" htmlFor="vs-ai-omni-model">
                    OmniRoute Combo
                  </label>
                  <select
                    id="vs-ai-omni-model"
                    className="vs-select"
                    value={draftOmniModel}
                    onChange={(e) => setDraftOmniModel(e.target.value)}
                  >
                    {omniModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="vs-ai-field">
                  <label className="vs-ai-field-label" htmlFor="vs-ai-omni-url">
                    OmniRoute URL
                  </label>
                  <input
                    id="vs-ai-omni-url"
                    className="vs-input vs-mono"
                    value={draftOmniUrl}
                    onChange={(e) => setDraftOmniUrl(e.target.value)}
                    placeholder="http://127.0.0.1:20128"
                  />
                </div>
              </div>
            )}

            {draftProvider === 'pollinations' && (
              <div className="vs-ai-field">
                <label className="vs-ai-field-label" htmlFor="vs-ai-poll-model">
                  Pollinations Model
                </label>
                <select
                  id="vs-ai-poll-model"
                  className="vs-select"
                  value={draftPollinationsModel}
                  onChange={(e) => setDraftPollinationsModel(e.target.value)}
                >
                  {(status?.providers.pollinations.models || ['openai-fast', 'openai', 'mistral', 'deepseek']).map(
                    (m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ),
                  )}
                </select>
              </div>
            )}

            {draftProvider === 'ollama' && (
              <div className="vs-ai-settings-grid">
                <div className="vs-ai-field">
                  <label className="vs-ai-field-label" htmlFor="vs-ai-ollama-model">
                    Ollama Model
                  </label>
                  {ollamaModels.length > 0 ? (
                    <select
                      id="vs-ai-ollama-model"
                      className="vs-select"
                      value={draftOllamaModel || ollamaModels[0]}
                      onChange={(e) => setDraftOllamaModel(e.target.value)}
                    >
                      {ollamaModels.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="vs-ai-ollama-model"
                      className="vs-input vs-mono"
                      value={draftOllamaModel}
                      onChange={(e) => setDraftOllamaModel(e.target.value)}
                      placeholder="llama3.2"
                    />
                  )}
                </div>
                <div className="vs-ai-field">
                  <label className="vs-ai-field-label" htmlFor="vs-ai-ollama-url">
                    Ollama URL
                  </label>
                  <input
                    id="vs-ai-ollama-url"
                    className="vs-input vs-mono"
                    value={draftOllamaUrl}
                    onChange={(e) => setDraftOllamaUrl(e.target.value)}
                    placeholder="http://127.0.0.1:11434"
                  />
                </div>
              </div>
            )}

            {draftProvider === 'openrouter' && (
              <div className="vs-ai-settings-grid">
                <div className="vs-ai-field">
                  <label className="vs-ai-field-label" htmlFor="vs-ai-or-model">
                    OpenRouter Model
                  </label>
                  <input
                    id="vs-ai-or-model"
                    className="vs-input vs-mono"
                    value={draftOpenRouterModel}
                    onChange={(e) => setDraftOpenRouterModel(e.target.value)}
                    placeholder="meta-llama/llama-3.3-70b-instruct:free"
                  />
                </div>              </div>
            )}

            {draftProvider === 'custom' && (
              <>
                <div className="vs-ai-settings-grid">
                  <div className="vs-ai-field">
                    <label className="vs-ai-field-label" htmlFor="vs-ai-custom-url">
                      Base URL
                    </label>
                    <input
                      id="vs-ai-custom-url"
                      className="vs-input vs-mono"
                      value={draftCustomUrl}
                      onChange={(e) => setDraftCustomUrl(e.target.value)}
                      placeholder="https://api.example.com/v1"
                    />
                  </div>
                  <div className="vs-ai-field">
                    <label className="vs-ai-field-label" htmlFor="vs-ai-custom-model">
                      Model Name
                    </label>
                    <input
                      id="vs-ai-custom-model"
                      className="vs-input vs-mono"
                      value={draftCustomModel}
                      onChange={(e) => setDraftCustomModel(e.target.value)}
                      placeholder="qwen2.5-coder"
                    />
                  </div>
                </div>
              </>
            )}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="vs-btn vs-btn-primary vs-btn-sm"
                disabled={savingSettings}
                onClick={() => handleSaveSettings()}
              >
                {savingSettings ? <Loader2 size={12} className="vs-ai-spin" /> : <Check size={12} />}
                Save Settings
              </button>
            </div>

            <ApiKeysPanel onToast={onToast} onChanged={() => void refreshStatus()} />
          </div>
        )}

        {/* TAB 1: AI CO-PILOT */}
        {activeTab === 'chat' ? (
          <div className="vs-ai-body">
            <div ref={chatScrollRef} className="vs-ai-scroll">
              {selectedElementSummary && (
                <div className="vs-ai-context-chip" title="Live canvas selection shared with AI">
                  <Crosshair size={13} color="var(--accent-text)" style={{ flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    Selected: <strong style={{ color: 'var(--text-primary)' }}>{selectedElementSummary}</strong>
                  </span>
                </div>
              )}

              {messages.length === 0 ? (
                <div className="vs-ai-welcome-card">
                  <h3>
                    <Wand2 size={15} color="var(--accent-text)" aria-hidden />
                    Design and copy co-pilot
                  </h3>
                  <p>
                    Ask in plain words: restyle the selected element, rewrite text, review the layout, or write a
                    brief for your coding agent.
                  </p>
                  <div className="vs-ai-starter-list">
                    {STARTER_CHIPS.map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        className="vs-ai-starter-chip"
                        disabled={chatBusy}
                        onClick={() => sendChatMessage(chip.prompt)}
                      >
                        <span>{chip.label}</span>
                        <ArrowRight size={13} aria-hidden style={{ flexShrink: 0 }} />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`vs-ai-msg ${msg.role === 'user' ? 'vs-ai-msg-user' : 'vs-ai-msg-assistant'}`}
                  >
                    <div
                      className={
                        msg.role === 'user'
                          ? 'vs-ai-bubble-user'
                          : `vs-ai-bubble-assistant ${msg.error ? 'vs-ai-bubble-error' : ''}`
                      }
                    >
                      {msg.role === 'user' ? (
                        msg.content
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {msg.error && (
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                color: 'var(--accent-action)',
                                fontWeight: 600,
                                fontSize: 12,
                              }}
                            >
                              <AlertCircle size={13} /> Connection notice
                            </div>
                          )}
                          {renderFormattedReply(msg.content)}
                        </div>
                      )}
                    </div>

                    {/* 1-Click Action Cards */}
                    {msg.role === 'assistant' && msg.actions && msg.actions.length > 0 && (
                      <div className="vs-ai-actions-stack">
                        {msg.actions.map((action, idx) => {
                          const key = `${msg.id}-${idx}`;
                          const done = Boolean(completedActions[key]);
                          const busy = busyActionKey === key;

                          const icon =
                            action.type === 'apply-css' ? (
                              <Paintbrush size={13} color="var(--accent-text)" />
                            ) : action.type === 'apply-theme' ? (
                              <Palette size={13} color="var(--accent-text)" />
                            ) : action.type === 'generate-image' ? (
                              <ImageIcon size={13} color="var(--accent-success, #10b981)" />
                            ) : (
                              <Send size={13} color="var(--accent-action)" />
                            );

                          const previewText =
                            action.type === 'apply-css'
                              ? Object.entries(action.styles)
                                  .slice(0, 5)
                                  .map(([k, v]) => `${k}: ${v}`)
                                  .join(' · ')
                              : action.type === 'apply-theme'
                                ? action.cssText.slice(0, 150)
                                : action.type === 'generate-image'
                                  ? action.prompt
                                  : `${action.title} — ${action.note}`;

                          const ctaLabel =
                            action.type === 'apply-css'
                              ? done
                                ? 'Applied Live'
                                : 'Apply Live'
                              : action.type === 'apply-theme'
                                ? done
                                  ? 'Previewing Live'
                                  : 'Apply Live'
                                : action.type === 'generate-image'
                                  ? 'Generate Image'
                                  : done
                                    ? 'Sent to Agent'
                                    : 'Send to Coding Agent';

                          const btnClass =
                            action.type === 'send-to-agent'
                              ? 'vs-btn vs-btn-sm vs-btn-agent'
                              : action.type === 'generate-image'
                                ? 'vs-btn vs-btn-sm vs-btn-emerald'
                                : 'vs-btn vs-btn-sm vs-btn-primary';

                          return (
                            <div key={key} className="vs-ai-action-card">
                              <div className="vs-ai-action-head">
                                <div className="vs-ai-action-title">
                                  {icon}
                                  <span
                                    style={{
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    {action.label}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  className={btnClass}
                                  disabled={busy || (action.type === 'generate-image' && generatingImage)}
                                  onClick={() => handleRunAction(msg.id, idx, action)}
                                >
                                  {busy ? (
                                    <Loader2 size={12} className="vs-ai-spin" />
                                  ) : done ? (
                                    <Check size={12} />
                                  ) : null}
                                  {ctaLabel}
                                </button>
                              </div>
                              <div className="vs-ai-action-preview">{previewText}</div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {msg.role === 'assistant' && msg.providerUsed && (
                      <div className="vs-ai-msg-meta">
                        <span>
                          {msg.providerUsed === 'omniroute'
                            ? `OmniRoute Free · ${msg.modelUsed}`
                            : msg.providerUsed === 'pollinations'
                              ? `Pollinations Free ($0) · ${msg.modelUsed}`
                              : `${msg.providerUsed} · ${msg.modelUsed}`}
                        </span>
                        {msg.fallbackReason && (
                          <span title={msg.fallbackReason} style={{ color: 'var(--accent-warn, #f59e0b)' }}>
                            · Auto-fallback
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}

              {chatBusy && (
                <div className="vs-ai-msg vs-ai-msg-assistant">
                  <div
                    className="vs-ai-bubble-assistant"
                    style={{ display: 'flex', alignItems: 'center', gap: 9, color: 'var(--text-secondary)' }}
                  >
                    <Loader2 size={14} className="vs-ai-spin" color="var(--accent-text)" />
                    <span>Thinking through your design...</span>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Chat Composer */}
            <div className="vs-ai-composer">
              <div className="vs-ai-composer-box">
                <textarea
                  ref={chatInputRef}
                  rows={2}
                  className="vs-ai-composer-input"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendChatMessage();
                    }
                  }}
                  placeholder="Ask to polish styles, write sharper copy, or generate an image..."
                />
                <button
                  type="button"
                  className="vs-btn vs-btn-primary vs-btn-icon"
                  disabled={chatBusy || !chatInput.trim()}
                  onClick={() => sendChatMessage()}
                  title="Send message (Enter)"
                  aria-label="Send message"
                >
                  {chatBusy ? <Loader2 size={14} className="vs-ai-spin" /> : <Send size={14} />}
                </button>
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 11,
                  color: 'var(--text-muted)',
                }}
              >
                <span>Enter to send · Shift+Enter for new line</span>
                {messages.length > 0 && (
                  <button
                    type="button"
                    className="vs-icon-btn-sm"
                    style={{ width: 'auto', padding: '0 6px', gap: 4, fontSize: 11 }}
                    onClick={() => {
                      setMessages([]);
                      setCompletedActions({});
                    }}
                  >
                    <Trash2 size={11} /> Clear
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* TAB 2: FREE IMAGE STUDIO */
          <div className="vs-ai-body">
            <div className="vs-ai-scroll">
              <div className="vs-ai-field">
                <label className="vs-ai-field-label" htmlFor="vs-ai-img-prompt">
                  Describe your image
                </label>
                <textarea
                  id="vs-ai-img-prompt"
                  ref={imageInputRef}
                  rows={3}
                  className="vs-textarea"
                  style={{ resize: 'vertical', lineHeight: 1.45 }}
                  value={imagePrompt}
                  onChange={(e) => setImagePrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      handleGenerateImage();
                    }
                  }}
                  placeholder="e.g. Sleek matte titanium smart headphones floating above dark slate with soft rim lighting"
                />
              </div>

              <div className="vs-ai-field">
                <span className="vs-ai-field-label">Style</span>
                <div className="vs-ai-style-grid">
                  {STYLE_PRESETS.map((preset) => {
                    const Icon = preset.icon;
                    const active = imageStyle === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`vs-ai-style-chip ${active ? 'active' : ''}`}
                        onClick={() => setImageStyle(preset.id)}
                      >
                        <Icon size={14} />
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 11.5,
                              fontWeight: 600,
                              color: 'var(--text-primary)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {preset.label}
                          </div>
                          <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                            {preset.hint}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="vs-ai-field">
                <span className="vs-ai-field-label">Aspect ratio</span>
                <div className="vs-ai-ratio-row">
                  {ASPECT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`vs-ai-ratio-btn ${imageAspect === opt.id ? 'active' : ''}`}
                      onClick={() => setImageAspect(opt.id)}
                    >
                      <span>{opt.label}</span>
                      <span
                        className="vs-mono"
                        style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 400 }}
                      >
                        {opt.dims}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className="vs-btn vs-btn-primary"
                style={{ width: '100%', padding: '9px 12px', fontWeight: 600 }}
                disabled={generatingImage || !imagePrompt.trim() || imageCooldown > 0}
                onClick={() => handleGenerateImage()}
              >
                {generatingImage ? (
                  <>
                    <Loader2 size={14} className="vs-ai-spin" />
                    Generating image…
                  </>
                ) : imageCooldown > 0 ? (
                  <>Next free image in {imageCooldown} s</>
                ) : (
                  <>
                    <ImageIcon size={14} />
                    Generate image
                  </>
                )}
              </button>
              {imageError && (
                <p className="vs-ai-image-error" role="alert">
                  {imageError}
                </p>
              )}
              {imageCooldown > 0 && !imageError && (
                <p className="vs-ai-image-hint">Without a key the free service makes one image every 45 seconds. Add a Pollinations key in settings to remove the wait.</p>
              )}

              {generatingImage && (
                <div className="vs-ai-loading-card">
                  <div className="vs-ai-loading-bar">
                    <Loader2 size={22} className="vs-ai-spin" color="var(--accent-text)" />
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    Rendering high-resolution artwork directly into{' '}
                    <code className="vs-ai-inline-code">assets/ai-generated/</code>
                  </div>
                </div>
              )}

              {/* Project Generated Gallery */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 4,
                }}
              >
                <span className="vs-ai-field-label" style={{ fontSize: 12 }}>
                  Project AI Gallery ({gallery.length})
                </span>
                <span className="vs-mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                  assets/ai-generated/
                </span>
              </div>

              {gallery.length === 0 ? (
                <div
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 10,
                    padding: '18px 14px',
                    textAlign: 'center',
                    color: 'var(--text-muted)',
                    fontSize: 12,
                    lineHeight: 1.5,
                  }}
                >
                  Generated images are saved directly inside your project folder so you can place
                  them on your website or drop them onto your video timeline.
                </div>
              ) : (
                <div className="vs-ai-gallery">
                  {gallery.map((img) => (
                    <div key={img.id || img.filename} className="vs-ai-image-card">
                      <div className="vs-ai-image-stage">
                        <img src={img.url} alt={img.prompt} loading="lazy" />
                        <span className="vs-ai-image-badge">
                          {img.width}×{img.height}
                        </span>
                      </div>
                      <div className="vs-ai-image-info">
                        <div className="vs-ai-image-prompt" title={img.prompt}>
                          {img.prompt}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            fontSize: 10.5,
                            color: 'var(--text-muted)',
                          }}
                        >
                          <span className="vs-mono">{img.filename}</span>
                          <span>{img.providerUsed}</span>
                        </div>
                        <div className="vs-ai-image-actions">
                          <button
                            type="button"
                            className="vs-btn vs-btn-sm vs-btn-agent"
                            disabled={sendingImageId === img.id}
                            onClick={() => handleUseImageOnSite(img)}
                          >
                            {sendingImageId === img.id ? (
                              <Loader2 size={11} className="vs-ai-spin" />
                            ) : (
                              <Globe size={11} />
                            )}
                            Use on Website (AI Agent)
                          </button>
                          <button
                            type="button"
                            className="vs-btn vs-btn-sm"
                            onClick={() => handleAddImageToBin(img)}
                          >
                            <Film size={11} /> Add to Video Bin
                          </button>
                          <button
                            type="button"
                            className="vs-btn vs-btn-sm"
                            onClick={() => handleCopyImagePath(img)}
                          >
                            {copiedPathId === img.id ? (
                              <Check size={11} color="var(--accent-success, #10b981)" />
                            ) : (
                              <Copy size={11} />
                            )}
                            {copiedPathId === img.id ? 'Copied' : 'Copy Path'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </aside>
    </>
  );
};
