import { getSecret, getVaultDir, setSecret } from './secret-vault.js';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Drops trailing slashes in one linear pass (a trailing-slash regex is quadratic on long runs of slashes). */
function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) end--;
  return value.slice(0, end);
}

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

export interface AiSettings {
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
  apiKey?: string;
}

export type AiPublicSettings = Omit<AiSettings, 'apiKey'> & {
  hasApiKey: boolean;
};

export interface GeneratedImageResult {
  id: string;
  filename: string;
  relativePath: string;
  url: string;
  prompt: string;
  style: ImageStylePreset;
  width: number;
  height: number;
  sizeBytes: number;
  providerUsed: string;
  createdAt: string;
  /** Seconds until the keyless free service accepts another image (0 when a key is set). */
  cooldownSec?: number;
}

export interface AiStatus {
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
  generatedImages: GeneratedImageResult[];
}

export interface AiChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface AiChatRequest {
  messages: AiChatMessage[];
  provider?: AiPreferredProvider;
  model?: string;
  projectContext?: {
    projectName?: string;
    selectedElementSummary?: string;
    activeTab?: string;
  };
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

export interface GenerateImageOptions {
  prompt: string;
  style?: ImageStylePreset;
  aspectRatio?: ImageAspectRatio;
  model?: string;
  seed?: number;
}

const DEFAULT_OMNIROUTE_FREE_COMBOS = [
  'free-pool',
  'free-coding',
  'free-reasoning',
  'free-fast',
];

const POLLINATIONS_TEXT_ENDPOINT = 'https://text.pollinations.ai/openai';
const POLLINATIONS_IMAGE_BASE = 'https://image.pollinations.ai/prompt';
const POLLINATIONS_TEXT_MODELS = ['openai-fast', 'openai', 'mistral', 'deepseek'];
const POLLINATIONS_IMAGE_MODELS = ['sana', 'flux', 'turbo'];

const DEFAULT_AI_SETTINGS: AiSettings = {
  provider: 'auto',
  omnirouteUrl: 'http://127.0.0.1:20128',
  omnirouteModel: 'free-coding',
  ollamaUrl: 'http://127.0.0.1:11434',
  ollamaModel: '',
  pollinationsModel: 'openai-fast',
  pollinationsImageModel: 'sana',
  openrouterModel: 'meta-llama/llama-3.3-70b-instruct:free',
  customBaseUrl: '',
  customModel: '',
};

const VALID_PROVIDERS = new Set<AiPreferredProvider>([
  'auto',
  'omniroute',
  'pollinations',
  'ollama',
  'openrouter',
  'custom',
]);

const VALID_STYLES = new Set<ImageStylePreset>([
  'apple-product',
  '3d-glass',
  'editorial-photo',
  'minimal-illustration',
  'abstract-mesh',
  'none',
]);

const VALID_ASPECT_RATIOS = new Set<ImageAspectRatio>(['16:9', '1:1', '9:16', '4:3']);

const ASPECT_RATIO_DIMENSIONS: Record<ImageAspectRatio, { width: number; height: number }> = {
  '16:9': { width: 1280, height: 720 },
  '1:1': { width: 1024, height: 1024 },
  '9:16': { width: 768, height: 1344 },
  '4:3': { width: 1152, height: 864 },
};

const STYLE_PROMPT_ENHANCERS: Record<ImageStylePreset, string> = {
  'apple-product':
    'clean Cupertino studio product photography, soft diffused directional key light, subtle contact shadow, anodized aluminum and matte ceramic surfaces, ultra-crisp minimal composition, high resolution, no text overlays',
  '3d-glass':
    'translucent frosted glass 3D object, refined specular refraction, soft volumetric rim lighting, deep obsidian studio backdrop, architectural minimalism, cinema-grade 3D render, no text',
  'editorial-photo':
    'high-craft editorial magazine photography, natural directional window light, 50mm lens shallow depth of field, authentic subtle film grain, refined neutral color grading, art-directed framing',
  'minimal-illustration':
    'modern editorial flat vector illustration, generous negative space, restrained cohesive color palette, crisp geometric shapes, subtle tactile paper grain, clean composition, no watermarks',
  'abstract-mesh':
    'refined atmospheric silk mesh backdrop, soft low-noise organic light transitions, calm architectural depth, modern product UI hero background, clean unobstructed canvas, no text',
  none: '',
};

function getSettingsFilePath(): string {
  return path.join(getVaultDir(), 'ai-settings.json');
}

function normalizeUrl(raw: string | undefined, fallback: string): string {
  const trimmed = trimTrailingSlashes((raw || '').trim());
  return trimmed || fallback;
}

/** Which vault entry a provider authenticates with (each provider only ever sees its own key). */
function providerKey(provider: 'openrouter' | 'custom' | 'omniroute' | 'pollinations'): string | undefined {
  return getSecret(provider);
}

export function maskAiSettings(settings: AiSettings): AiPublicSettings {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { apiKey: _never, ...rest } = settings;
  return {
    ...rest,
    hasApiKey: Boolean(providerKey('openrouter')),
  };
}

/** One-time migration: move a legacy plaintext `apiKey` from ai-settings.json into the encrypted vault. */
function migrateLegacyKey(raw: Record<string, unknown>, filePath: string): void {
  const legacy = typeof raw.apiKey === 'string' ? raw.apiKey.trim() : '';
  if (!('apiKey' in raw)) return;
  try {
    if (legacy) {
      const target = legacy.startsWith('sk-or-') ? 'openrouter' : 'custom';
      if (!getSecret(target)) setSecret(target, legacy);
    }
  } catch {
    // keep going: the plaintext copy is removed below regardless
  }
  delete raw.apiKey;
  fs.writeFileSync(filePath, JSON.stringify(raw, null, 2), { encoding: 'utf8', mode: 0o600 });
}

export function loadAiSettings(): AiSettings {
  const filePath = getSettingsFilePath();
  if (!fs.existsSync(filePath)) {
    return { ...DEFAULT_AI_SETTINGS };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<AiSettings>;
    migrateLegacyKey(raw as Record<string, unknown>, filePath);
    const provider =
      raw.provider && VALID_PROVIDERS.has(raw.provider)
        ? raw.provider
        : DEFAULT_AI_SETTINGS.provider;
    return {
      provider,
      omnirouteUrl: normalizeUrl(raw.omnirouteUrl, DEFAULT_AI_SETTINGS.omnirouteUrl),
      omnirouteModel:
        typeof raw.omnirouteModel === 'string' && raw.omnirouteModel.trim()
          ? raw.omnirouteModel.trim()
          : DEFAULT_AI_SETTINGS.omnirouteModel,
      ollamaUrl: normalizeUrl(raw.ollamaUrl, DEFAULT_AI_SETTINGS.ollamaUrl),
      ollamaModel: typeof raw.ollamaModel === 'string' ? raw.ollamaModel.trim() : '',
      pollinationsModel:
        typeof raw.pollinationsModel === 'string' && raw.pollinationsModel.trim()
          ? raw.pollinationsModel.trim()
          : DEFAULT_AI_SETTINGS.pollinationsModel,
      pollinationsImageModel:
        typeof raw.pollinationsImageModel === 'string' && raw.pollinationsImageModel.trim()
          ? raw.pollinationsImageModel.trim()
          : DEFAULT_AI_SETTINGS.pollinationsImageModel,
      openrouterModel:
        typeof raw.openrouterModel === 'string' && raw.openrouterModel.trim()
          ? raw.openrouterModel.trim()
          : DEFAULT_AI_SETTINGS.openrouterModel,
      customBaseUrl: typeof raw.customBaseUrl === 'string' ? trimTrailingSlashes(raw.customBaseUrl.trim()) : '',
      customModel: typeof raw.customModel === 'string' ? raw.customModel.trim() : '',
    };
  } catch {
    return { ...DEFAULT_AI_SETTINGS };
  }
}

export function saveAiSettings(
  patch: Partial<AiSettings> & { clearApiKey?: boolean },
): AiPublicSettings {
  const current = loadAiSettings();
  const next: AiSettings = { ...current };

  if (patch.provider && VALID_PROVIDERS.has(patch.provider)) {
    next.provider = patch.provider;
  }
  if (typeof patch.omnirouteUrl === 'string') {
    next.omnirouteUrl = normalizeUrl(patch.omnirouteUrl, DEFAULT_AI_SETTINGS.omnirouteUrl);
  }
  if (typeof patch.omnirouteModel === 'string' && patch.omnirouteModel.trim()) {
    next.omnirouteModel = patch.omnirouteModel.trim();
  }
  if (typeof patch.ollamaUrl === 'string') {
    next.ollamaUrl = normalizeUrl(patch.ollamaUrl, DEFAULT_AI_SETTINGS.ollamaUrl);
  }
  if (typeof patch.ollamaModel === 'string') {
    next.ollamaModel = patch.ollamaModel.trim();
  }
  if (typeof patch.pollinationsModel === 'string' && patch.pollinationsModel.trim()) {
    next.pollinationsModel = patch.pollinationsModel.trim();
  }
  if (typeof patch.pollinationsImageModel === 'string' && patch.pollinationsImageModel.trim()) {
    next.pollinationsImageModel = patch.pollinationsImageModel.trim();
  }
  if (typeof patch.openrouterModel === 'string' && patch.openrouterModel.trim()) {
    next.openrouterModel = patch.openrouterModel.trim();
  }
  if (typeof patch.customBaseUrl === 'string') {
    next.customBaseUrl = trimTrailingSlashes(patch.customBaseUrl.trim());
  }
  if (typeof patch.customModel === 'string') {
    next.customModel = patch.customModel.trim();
  }

  // Legacy single-key field from older clients → store in the vault for the chosen provider.
  if (typeof patch.apiKey === 'string' && patch.apiKey.trim().length > 0) {
    const target = next.provider === 'custom' ? 'custom' : next.provider === 'omniroute' ? 'omniroute' : 'openrouter';
    setSecret(target, patch.apiKey);
  }
  delete next.apiKey;

  const filePath = getSettingsFilePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
  return maskAiSettings(next);
}

function findOmniRouteBinary(): string | null {
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA;
    const candidates: string[] = [];
    if (appData) {
      candidates.push(path.join(appData, 'npm', 'omniroute.cmd'));
      candidates.push(path.join(appData, 'npm', 'omniroute.ps1'));
    }
    const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
    for (const dir of pathDirs) {
      candidates.push(path.join(dir, 'omniroute.cmd'));
      candidates.push(path.join(dir, 'omniroute.exe'));
    }
    for (const candidate of candidates) {
      try {
        if (fs.existsSync(candidate)) return candidate;
      } catch {
        // ignore
      }
    }
    return null;
  }

  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    const candidate = path.join(dir, 'omniroute');
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch {
      // ignore
    }
  }
  return null;
}

async function probeOmniRoute(
  baseUrl: string,
  apiKey?: string,
): Promise<{ online: boolean; models: string[] }> {
  const endpoint = `${normalizeUrl(baseUrl, DEFAULT_AI_SETTINGS.omnirouteUrl)}/v1/models`;

  const tryFetch = async (withAuth: boolean): Promise<Response> => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (withAuth && apiKey && !apiKey.startsWith('sk-or-')) {
      headers.Authorization = `Bearer ${apiKey}`;
    }
    return fetch(endpoint, { headers, signal: AbortSignal.timeout(800) });
  };

  try {
    let res = await tryFetch(false);
    if (res.status === 401 && apiKey && !apiKey.startsWith('sk-or-')) {
      res = await tryFetch(true);
    }
    if (!res.ok) {
      // Even a 401/403 from the port means the gateway itself is alive, but check carefully
      if (res.status === 401 || res.status === 403) {
        return { online: true, models: [...DEFAULT_OMNIROUTE_FREE_COMBOS] };
      }
      return { online: false, models: [...DEFAULT_OMNIROUTE_FREE_COMBOS] };
    }
    const payload = (await res.json().catch(() => ({}))) as {
      data?: Array<{ id?: string; name?: string }>;
      models?: Array<{ id?: string; name?: string } | string>;
    };
    const found: string[] = [];
    if (Array.isArray(payload.data)) {
      for (const item of payload.data) {
        if (typeof item?.id === 'string' && item.id.trim()) found.push(item.id.trim());
      }
    }
    if (Array.isArray(payload.models)) {
      for (const item of payload.models) {
        if (typeof item === 'string' && item.trim()) found.push(item.trim());
        else if (typeof item === 'object' && item) {
          const id = item.id || item.name;
          if (typeof id === 'string' && id.trim()) found.push(id.trim());
        }
      }
    }
    const merged = Array.from(new Set([...DEFAULT_OMNIROUTE_FREE_COMBOS, ...found]));
    return { online: true, models: merged };
  } catch {
    return { online: false, models: [...DEFAULT_OMNIROUTE_FREE_COMBOS] };
  }
}

async function probeOllama(baseUrl: string): Promise<{ online: boolean; models: string[] }> {
  const endpoint = `${normalizeUrl(baseUrl, DEFAULT_AI_SETTINGS.ollamaUrl)}/api/tags`;
  try {
    const res = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(600),
    });
    if (!res.ok) return { online: false, models: [] };
    const payload = (await res.json().catch(() => ({}))) as {
      models?: Array<{ name?: string; model?: string }>;
    };
    const models = Array.isArray(payload.models)
      ? payload.models
          .map((m) => (typeof m?.name === 'string' ? m.name : typeof m?.model === 'string' ? m.model : ''))
          .filter(Boolean)
      : [];
    return { online: true, models };
  } catch {
    return { online: false, models: [] };
  }
}

function getGeneratedImagesDir(rootDir: string): string {
  return path.join(path.resolve(rootDir), 'assets', 'ai-generated');
}

function readGeneratedImagesIndex(dir: string): Map<string, GeneratedImageResult> {
  const map = new Map<string, GeneratedImageResult>();
  const indexPath = path.join(dir, 'index.json');
  if (!fs.existsSync(indexPath)) return map;
  try {
    const parsed = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item.filename === 'string') {
          map.set(item.filename, item as GeneratedImageResult);
        }
      }
    }
  } catch {
    // ignore corrupt index
  }
  return map;
}

function writeGeneratedImagesIndex(dir: string, items: GeneratedImageResult[]): void {
  try {
    const indexPath = path.join(dir, 'index.json');
    fs.writeFileSync(indexPath, JSON.stringify(items.slice(0, 120), null, 2), 'utf8');
  } catch {
    // non-fatal metadata error
  }
}

function listGeneratedImages(activeRootDir: string): GeneratedImageResult[] {
  if (!activeRootDir) return [];
  const dir = getGeneratedImagesDir(activeRootDir);
  if (!fs.existsSync(dir)) return [];

  const metaMap = readGeneratedImagesIndex(dir);
  const results: GeneratedImageResult[] = [];

  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      if (!/\.(png|jpe?g|webp|gif)$/i.test(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      let stat: fs.Stats;
      try {
        stat = fs.statSync(fullPath);
      } catch {
        continue;
      }
      const existing = metaMap.get(entry.name);
      const relativePath = `assets/ai-generated/${entry.name}`;
      const url = `/media/assets/ai-generated/${encodeURIComponent(entry.name)}`;
      if (existing) {
        results.push({
          ...existing,
          filename: entry.name,
          relativePath,
          url,
          sizeBytes: stat.size,
        });
      } else {
        results.push({
          id: `aiimg_${Buffer.from(entry.name).toString('base64url').slice(0, 16)}`,
          filename: entry.name,
          relativePath,
          url,
          prompt: entry.name.replace(/^ai_\d+_?/, '').replace(/\.[^.]+$/, '') || 'AI Generated Image',
          style: 'none',
          width: 1280,
          height: 720,
          sizeBytes: stat.size,
          providerUsed: 'pollinations',
          createdAt: stat.mtime.toISOString(),
        });
      }
    }
  } catch {
    return [];
  }

  return results.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function resolveActiveProvider(
  settings: AiSettings,
  omni: { online: boolean; models: string[] },
  ollama: { online: boolean; models: string[] },
): { activeProvider: AiProviderId; activeModel: string } {
  const hasKey = Boolean(providerKey('openrouter'));

  if (settings.provider === 'omniroute') {
    if (omni.online) {
      return {
        activeProvider: 'omniroute',
        activeModel: settings.omnirouteModel || 'free-coding',
      };
    }
    return {
      activeProvider: 'pollinations',
      activeModel: settings.pollinationsModel || 'openai-fast',
    };
  }

  if (settings.provider === 'ollama') {
    if (ollama.online && ollama.models.length > 0) {
      return {
        activeProvider: 'ollama',
        activeModel: settings.ollamaModel || ollama.models[0],
      };
    }
    return {
      activeProvider: 'pollinations',
      activeModel: settings.pollinationsModel || 'openai-fast',
    };
  }

  if (settings.provider === 'openrouter' && hasKey) {
    return {
      activeProvider: 'openrouter',
      activeModel: settings.openrouterModel || DEFAULT_AI_SETTINGS.openrouterModel,
    };
  }

  if (settings.provider === 'custom' && settings.customBaseUrl) {
    return {
      activeProvider: 'custom',
      activeModel: settings.customModel || 'default',
    };
  }

  if (settings.provider === 'pollinations') {
    return {
      activeProvider: 'pollinations',
      activeModel: settings.pollinationsModel || 'openai-fast',
    };
  }

  // Default 'auto': OmniRoute -> Ollama -> Pollinations Free
  if (omni.online) {
    return {
      activeProvider: 'omniroute',
      activeModel: settings.omnirouteModel || 'free-coding',
    };
  }
  if (ollama.online && ollama.models.length > 0) {
    return {
      activeProvider: 'ollama',
      activeModel: settings.ollamaModel || ollama.models[0],
    };
  }
  return {
    activeProvider: 'pollinations',
    activeModel: settings.pollinationsModel || 'openai-fast',
  };
}

export async function getAiStatus(activeRootDir: string): Promise<AiStatus> {
  const settings = loadAiSettings();
  const [omni, ollama] = await Promise.all([
    probeOmniRoute(settings.omnirouteUrl, providerKey('omniroute')),
    probeOllama(settings.ollamaUrl),
  ]);

  const { activeProvider, activeModel } = resolveActiveProvider(settings, omni, ollama);
  const publicSettings = maskAiSettings(settings);
  const installed = omni.online || findOmniRouteBinary() !== null;

  return {
    activeProvider,
    activeModel,
    hasApiKey: publicSettings.hasApiKey,
    settings: publicSettings,
    providers: {
      omniroute: {
        online: omni.online,
        installed,
        url: settings.omnirouteUrl,
        models: omni.models,
        freeCombos: [...DEFAULT_OMNIROUTE_FREE_COMBOS],
      },
      ollama: {
        online: ollama.online,
        url: settings.ollamaUrl,
        models: ollama.models,
      },
      pollinations: {
        available: true,
        textEndpoint: POLLINATIONS_TEXT_ENDPOINT,
        imageEndpoint: POLLINATIONS_IMAGE_BASE,
        models: [...POLLINATIONS_TEXT_MODELS],
        imageModels: [...POLLINATIONS_IMAGE_MODELS],
      },
      openrouter: {
        configured: publicSettings.hasApiKey,
        model: settings.openrouterModel,
      },
      custom: {
        configured: Boolean(settings.customBaseUrl && settings.customModel),
        baseUrl: settings.customBaseUrl,
        model: settings.customModel,
      },
    },
    generatedImages: listGeneratedImages(activeRootDir),
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function startOmniRouteGateway(): Promise<{
  ok: boolean;
  online: boolean;
  message: string;
}> {
  const settings = loadAiSettings();
  const already = await probeOmniRoute(settings.omnirouteUrl, providerKey('omniroute'));
  if (already.online) {
    return {
      ok: true,
      online: true,
      message: `OmniRoute gateway is already running at ${settings.omnirouteUrl}.`,
    };
  }

  const binary = findOmniRouteBinary();
  let launched = false;

  if (process.platform === 'win32') {
    const targetCmd = binary && binary.toLowerCase().endsWith('.cmd') ? binary : null;
    try {
      if (targetCmd) {
        const safePath = targetCmd.replace(/'/g, "''");
        const psCmd = `Start-Process -FilePath '${safePath}' -ArgumentList 'serve','--no-open','--no-tray' -WindowStyle Hidden`;
        const child = spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', psCmd], {
          detached: true,
          stdio: 'ignore',
          windowsHide: true,
        });
        child.unref();
        launched = true;
      } else {
        const psCmd =
          "Start-Process -FilePath 'omniroute' -ArgumentList 'serve','--no-open','--no-tray' -WindowStyle Hidden";
        const child = spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', psCmd], {
          detached: true,
          stdio: 'ignore',
          windowsHide: true,
        });
        child.unref();
        launched = true;
      }
    } catch {
      launched = false;
    }
  } else {
    try {
      const child = spawn(binary || 'omniroute', ['serve', '--no-open', '--no-tray'], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
      launched = true;
    } catch {
      launched = false;
    }
  }

  if (!launched) {
    return {
      ok: false,
      online: false,
      message:
        'Could not launch OmniRoute CLI. Install it with `npm i -g omniroute` — Pollinations Free ($0) is ready to use right now.',
    };
  }

  const deadline = Date.now() + 4000;
  while (Date.now() < deadline) {
    await sleep(400);
    const check = await probeOmniRoute(settings.omnirouteUrl, providerKey('omniroute'));
    if (check.online) {
      return {
        ok: true,
        online: true,
        message: `OmniRoute Free gateway is now online at ${settings.omnirouteUrl}.`,
      };
    }
  }

  return {
    ok: false,
    online: false,
    message: binary
      ? 'OmniRoute is starting up in the background. Give it a few more seconds and click Refresh — Pollinations Free ($0) works immediately in the meantime.'
      : 'OmniRoute did not respond on 127.0.0.1:20128. If it is not installed yet, run `npm i -g omniroute`. Pollinations Free ($0) works right away.',
  };
}

function buildSystemPrompt(context?: AiChatRequest['projectContext']): string {
  const ctxLines: string[] = [];
  if (context?.projectName) {
    ctxLines.push(`Active project: ${context.projectName}`);
  }
  if (context?.activeTab) {
    ctxLines.push(`Current studio workspace: ${context.activeTab}`);
  }
  if (context?.selectedElementSummary) {
    ctxLines.push(`Currently selected element on canvas: ${context.selectedElementSummary}`);
  }

  return [
    'You are VibeStudio AI, a friendly, world-class Website & Video Design Co-Pilot built directly inside VibeStudio.',
    'Many users are non-coders or founders who want agency-level design craft (Apple, Linear, Stripe, Framer taste) without fighting CSS syntax.',
    '',
    'Communication & Craft Rules:',
    '- Speak in warm, plain, jargon-free English. Keep answers concise, structured, and directly actionable.',
    '- Champion genuine visual craft: clear typographic hierarchy, generous whitespace, one restrained accent color, crisp contrast, subtle elevation.',
    '- Avoid generic "AI slop": no rainbow text gradients, no ALL-CAPS tracked-out eyebrow labels, no cluttered identical 3-column icon grids, no neon glow overload.',
    '',
    'Interactive 1-Click Actions:',
    'Whenever you suggest concrete visual edits, a full theme preview, custom artwork, or multi-file coding work, include one or more fenced ```vibestudio-action JSON blocks so the user gets 1-Click buttons right in the chat.',
    'Use ONLY valid JSON inside ```vibestudio-action blocks. Supported action types:',
    '1) Live CSS styles on the currently selected element:',
    '```vibestudio-action',
    '{ "type": "apply-css", "label": "Apple Liquid Glass", "styles": { "background": "rgba(255, 255, 255, 0.12)", "backdropFilter": "blur(18px)", "border": "1px solid rgba(255, 255, 255, 0.22)", "borderRadius": "14px" } }',
    '```',
    '2) Live site-wide CSS theme preview:',
    '```vibestudio-action',
    '{ "type": "apply-theme", "label": "Obsidian Minimal Theme", "cssText": "html, body { background: #0b0c0f !important; color: #f4f6fa !important; }" }',
    '```',
    '3) Generate a free AI image straight into the project:',
    '```vibestudio-action',
    '{ "type": "generate-image", "label": "Generate Hero Visual", "prompt": "Minimalist anodized aluminum laptop on matte slate pedestal, soft studio key light", "style": "apple-product", "aspectRatio": "16:9" }',
    '```',
    '4) Hand off a structural, layout, or multi-file upgrade to the user\'s connected Coding Agent (Claude Code, Antigravity, Codex, Cursor, etc.):',
    '```vibestudio-action',
    '{ "type": "send-to-agent", "label": "Ask Coding Agent", "title": "Upgrade hero layout and typography", "note": "Clear, specific implementation brief for the coding agent..." }',
    '```',
    '',
    ctxLines.length > 0 ? `Live Studio Context:\n${ctxLines.join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function tryParseJsonLoose(raw: string): unknown | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    // Tolerate trailing commas occasionally produced by open-source models
    try {
      const cleaned = trimmed.replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(cleaned);
    } catch {
      return null;
    }
  }
}

function normalizeAction(item: unknown): AiActionSuggestion | null {
  if (!item || typeof item !== 'object') return null;
  const obj = item as Record<string, unknown>;
  const type = typeof obj.type === 'string' ? obj.type.trim().toLowerCase() : '';

  if (type === 'apply-css') {
    const rawStyles = obj.styles;
    if (!rawStyles || typeof rawStyles !== 'object' || Array.isArray(rawStyles)) return null;
    const styles: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawStyles as Record<string, unknown>)) {
      if (typeof v === 'string' && v.trim()) {
        styles[k] = v.trim();
      } else if (typeof v === 'number') {
        styles[k] = String(v);
      }
    }
    if (Object.keys(styles).length === 0) return null;
    return {
      type: 'apply-css',
      label: typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : 'Apply Style Live',
      styles,
      description: typeof obj.description === 'string' ? obj.description.trim() : undefined,
    };
  }

  if (type === 'apply-theme') {
    const cssText = typeof obj.cssText === 'string' ? obj.cssText.trim() : '';
    if (!cssText) return null;
    return {
      type: 'apply-theme',
      label: typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : 'Preview Theme Live',
      cssText,
      description: typeof obj.description === 'string' ? obj.description.trim() : undefined,
    };
  }

  if (type === 'generate-image') {
    const prompt = typeof obj.prompt === 'string' ? obj.prompt.trim() : '';
    if (!prompt) return null;
    const rawStyle = typeof obj.style === 'string' ? (obj.style.trim() as ImageStylePreset) : undefined;
    const rawRatio =
      typeof obj.aspectRatio === 'string' ? (obj.aspectRatio.trim() as ImageAspectRatio) : undefined;
    return {
      type: 'generate-image',
      label:
        typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : 'Generate Free Image',
      prompt,
      style: rawStyle && VALID_STYLES.has(rawStyle) ? rawStyle : undefined,
      aspectRatio: rawRatio && VALID_ASPECT_RATIOS.has(rawRatio) ? rawRatio : undefined,
    };
  }

  if (type === 'send-to-agent') {
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    const note = typeof obj.note === 'string' ? obj.note.trim() : '';
    if (!title && !note) return null;
    return {
      type: 'send-to-agent',
      label:
        typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : 'Ask Coding Agent',
      title: title || 'Design Upgrade Request',
      note: note || title,
    };
  }

  return null;
}

export function parseAiActions(rawText: string): {
  cleanReply: string;
  actions: AiActionSuggestion[];
} {
  const actions: AiActionSuggestion[] = [];
  const blockRegex = /```(?:vibestudio-action|vibestudio_action)\s*([\s\S]*?)```/gi;

  const cleanReply = rawText
    .replace(blockRegex, (fullMatch, inner: string) => {
      const parsed = tryParseJsonLoose(inner);
      if (!parsed) return fullMatch;
      const items = Array.isArray(parsed) ? parsed : [parsed];
      let added = 0;
      for (const candidate of items) {
        const normalized = normalizeAction(candidate);
        if (normalized) {
          actions.push(normalized);
          added++;
        }
      }
      return added > 0 ? '' : fullMatch;
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    cleanReply:
      cleanReply ||
      (actions.length > 0
        ? 'Here are ready-to-apply suggestions for your project:'
        : rawText.trim()),
    actions,
  };
}

function extractChatContent(json: unknown): string {
  if (!json || typeof json !== 'object') return '';
  const data = json as Record<string, unknown>;
  const choices = data.choices;
  if (Array.isArray(choices) && choices.length > 0) {
    const first = choices[0] as Record<string, unknown>;
    const message = first?.message as Record<string, unknown> | undefined;
    if (typeof message?.content === 'string') return message.content;
    if (Array.isArray(message?.content)) {
      return message.content
        .map((part) => (typeof part === 'object' && part && 'text' in part ? String((part as { text: unknown }).text) : ''))
        .join('');
    }
    if (typeof first?.text === 'string') return first.text;
  }
  const msg = data.message as Record<string, unknown> | undefined;
  if (typeof msg?.content === 'string') return msg.content;
  if (typeof data.response === 'string') return data.response;
  return '';
}

async function callOpenAiCompatibleChat(opts: {
  url: string;
  model: string;
  messages: AiChatMessage[];
  apiKey?: string;
  extraHeaders?: Record<string, string>;
  timeoutMs?: number;
}): Promise<string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(opts.extraHeaders || {}),
  };
  if (opts.apiKey) {
    headers.Authorization = `Bearer ${opts.apiKey}`;
  }

  const res = await fetch(opts.url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: opts.model,
      messages: opts.messages,
      temperature: 0.7,
      stream: false,
    }),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 35000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}${errText ? `: ${errText.slice(0, 180)}` : ''}`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const json = await res.json();
    const text = extractChatContent(json);
    if (!text.trim()) throw new Error('Empty response from model');
    return text;
  }

  const text = await res.text();
  // Some OpenAI-compatible gateways return JSON without application/json content-type
  if (text.trim().startsWith('{')) {
    const parsed = tryParseJsonLoose(text);
    const extracted = extractChatContent(parsed);
    if (extracted.trim()) return extracted;
  }
  if (!text.trim()) throw new Error('Empty text response from model');
  return text;
}

async function callPollinationsText(
  messages: AiChatMessage[],
  preferredModel: string,
): Promise<{ text: string; modelUsed: string }> {
  const candidates = Array.from(new Set([preferredModel || 'openai-fast', 'openai-fast', 'openai']));
  let lastErr: unknown;

  for (const model of candidates) {
    try {
      const text = await callOpenAiCompatibleChat({
        url: POLLINATIONS_TEXT_ENDPOINT,
        model,
        messages,
        timeoutMs: 30000,
      });
      return { text, modelUsed: model };
    } catch (err) {
      lastErr = err;
    }
  }

  // Last-resort Pollinations plain POST fallback
  try {
    const res = await fetch('https://text.pollinations.ai/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages,
        model: 'openai-fast',
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (res.ok) {
      const text = await res.text();
      if (text.trim()) {
        return { text, modelUsed: 'openai-fast' };
      }
    }
  } catch (err) {
    lastErr = err;
  }

  throw lastErr instanceof Error ? lastErr : new Error('Pollinations Free text request failed');
}

async function callOllamaChat(
  baseUrl: string,
  model: string,
  messages: AiChatMessage[],
): Promise<string> {
  const endpoint = `${normalizeUrl(baseUrl, DEFAULT_AI_SETTINGS.ollamaUrl)}/api/chat`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages,
      stream: false,
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Ollama HTTP ${res.status}${errText ? `: ${errText.slice(0, 140)}` : ''}`);
  }
  const json = await res.json();
  const content = extractChatContent(json);
  if (!content.trim()) throw new Error('Ollama returned an empty response');
  return content;
}

export async function runAiChat(req: AiChatRequest): Promise<AiChatResponse> {
  const settings = loadAiSettings();
  const userMessages = Array.isArray(req.messages)
    ? req.messages.filter((m) => m && typeof m.content === 'string' && m.content.trim().length > 0)
    : [];

  if (userMessages.length === 0) {
    throw new Error('Please enter a message for the AI Co-Pilot.');
  }

  const systemPrompt = buildSystemPrompt(req.projectContext);
  const fullMessages: AiChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...userMessages.filter((m) => m.role !== 'system').slice(-18),
  ];

  const desiredProvider: AiPreferredProvider = req.provider || settings.provider || 'auto';

  let primaryProvider: AiProviderId = 'pollinations';
  let primaryModel = req.model || settings.pollinationsModel || 'openai-fast';

  if (desiredProvider === 'auto') {
    const [omni, ollama] = await Promise.all([
      probeOmniRoute(settings.omnirouteUrl, providerKey('omniroute')),
      probeOllama(settings.ollamaUrl),
    ]);
    if (omni.online) {
      primaryProvider = 'omniroute';
      primaryModel = req.model || settings.omnirouteModel || 'free-coding';
    } else if (ollama.online && ollama.models.length > 0) {
      primaryProvider = 'ollama';
      primaryModel = req.model || settings.ollamaModel || ollama.models[0];
    } else {
      primaryProvider = 'pollinations';
      primaryModel = req.model || settings.pollinationsModel || 'openai-fast';
    }
  } else {
    primaryProvider = desiredProvider;
    if (desiredProvider === 'omniroute') {
      primaryModel = req.model || settings.omnirouteModel || 'free-coding';
    } else if (desiredProvider === 'ollama') {
      const ollama = await probeOllama(settings.ollamaUrl);
      primaryModel = req.model || settings.ollamaModel || ollama.models[0] || 'llama3.2';
    } else if (desiredProvider === 'openrouter') {
      primaryModel = req.model || settings.openrouterModel || DEFAULT_AI_SETTINGS.openrouterModel;
    } else if (desiredProvider === 'custom') {
      primaryModel = req.model || settings.customModel || 'default';
    } else {
      primaryModel = req.model || settings.pollinationsModel || 'openai-fast';
    }
  }

  const runProvider = async (
    provider: AiProviderId,
    model: string,
  ): Promise<{ rawText: string; modelUsed: string }> => {
    if (provider === 'omniroute') {
      const endpoint = `${normalizeUrl(settings.omnirouteUrl, DEFAULT_AI_SETTINGS.omnirouteUrl)}/v1/chat/completions`;
      const localKey = providerKey('omniroute');
      const modelsToTry = Array.from(new Set([model, 'free-coding', 'free-pool']));
      let lastErr: unknown;
      for (const candidateModel of modelsToTry) {
        try {
          const text = await callOpenAiCompatibleChat({
            url: endpoint,
            model: candidateModel,
            messages: fullMessages,
            apiKey: localKey,
            timeoutMs: 35000,
          });
          return { rawText: text, modelUsed: candidateModel };
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr instanceof Error ? lastErr : new Error('OmniRoute request failed');
    }

    if (provider === 'ollama') {
      const text = await callOllamaChat(settings.ollamaUrl, model, fullMessages);
      return { rawText: text, modelUsed: model };
    }

    if (provider === 'openrouter') {
      const openrouterKey = providerKey('openrouter');
      if (!openrouterKey) {
        throw new Error('Add your own OpenRouter key in AI Studio → Settings → API keys (BYOK).');
      }
      const text = await callOpenAiCompatibleChat({
        url: 'https://openrouter.ai/api/v1/chat/completions',
        model,
        messages: fullMessages,
        apiKey: openrouterKey,
        extraHeaders: {
          'HTTP-Referer': 'http://127.0.0.1',
          'X-Title': 'VibeStudio',
        },
        timeoutMs: 35000,
      });
      return { rawText: text, modelUsed: model };
    }

    if (provider === 'custom') {
      if (!settings.customBaseUrl) {
        throw new Error('Custom endpoint URL is not configured');
      }
      const base = trimTrailingSlashes(settings.customBaseUrl);
      const endpoint = base.endsWith('/chat/completions')
        ? base
        : base.endsWith('/v1')
          ? `${base}/chat/completions`
          : `${base}/v1/chat/completions`;
      const text = await callOpenAiCompatibleChat({
        url: endpoint,
        model,
        messages: fullMessages,
        apiKey: providerKey('custom'),
        timeoutMs: 35000,
      });
      return { rawText: text, modelUsed: model };
    }

    const res = await callPollinationsText(fullMessages, model);
    return { rawText: res.text, modelUsed: res.modelUsed };
  };

  try {
    const result = await runProvider(primaryProvider, primaryModel);
    const { cleanReply, actions } = parseAiActions(result.rawText);
    return {
      reply: cleanReply,
      providerUsed: primaryProvider,
      modelUsed: result.modelUsed,
      actions,
    };
  } catch (primaryErr) {
    // Fall back to Pollinations Free only in Auto. A provider the user picked by name (often a local
    // model or their own endpoint) must never quietly hand the conversation to a public service.
    if (desiredProvider === 'auto' && primaryProvider !== 'pollinations') {
      const reason =
        primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      const fallback = await callPollinationsText(
        fullMessages,
        settings.pollinationsModel || 'openai-fast',
      );
      const { cleanReply, actions } = parseAiActions(fallback.text);
      return {
        reply: cleanReply,
        providerUsed: 'pollinations',
        modelUsed: fallback.modelUsed,
        actions,
        fallbackUsed: true,
        fallbackReason: `${primaryProvider} unavailable (${reason.slice(0, 90)}) — switched to Pollinations Free`,
      };
    }
    throw primaryErr;
  }
}

function detectImageExt(contentType: string, buf: Buffer): '.png' | '.jpg' | '.webp' {
  const ct = contentType.toLowerCase();
  if (ct.includes('jpeg') || ct.includes('jpg')) return '.jpg';
  if (ct.includes('webp')) return '.webp';
  if (ct.includes('png')) return '.png';
  // Fallback to magic bytes
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }
  return '.png';
}

function looksLikeValidImage(contentType: string, buf: Buffer): boolean {
  if (buf.length < 512) return false;
  const ct = contentType.toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/json')) return false;
  // Check common magic bytes (PNG, JPEG, WEBP, GIF)
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp =
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP';
  const isGif = buf.subarray(0, 3).toString('ascii') === 'GIF';
  return isPng || isJpg || isWebp || isGif || ct.startsWith('image/');
}

async function tryOmniRouteImage(opts: {
  baseUrl: string;
  apiKey?: string;
  prompt: string;
  width: number;
  height: number;
  model?: string;
}): Promise<{ buffer: Buffer; contentType: string; providerLabel: string } | null> {
  const endpoint = `${normalizeUrl(opts.baseUrl, DEFAULT_AI_SETTINGS.omnirouteUrl)}/v1/images/generations`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (opts.apiKey && !opts.apiKey.startsWith('sk-or-')) {
    headers.Authorization = `Bearer ${opts.apiKey}`;
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: opts.model || 'free-image',
        prompt: opts.prompt,
        size: `${opts.width}x${opts.height}`,
        n: 1,
        response_format: 'b64_json',
      }),
      signal: AbortSignal.timeout(14000),
    });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as {
      data?: Array<{ b64_json?: string; url?: string }>;
    } | null;
    const first = json?.data?.[0];
    if (!first) return null;

    if (typeof first.b64_json === 'string' && first.b64_json.length > 100) {
      const buffer = Buffer.from(first.b64_json, 'base64');
      if (looksLikeValidImage('image/png', buffer)) {
        return { buffer, contentType: 'image/png', providerLabel: 'omniroute' };
      }
    }

    if (typeof first.url === 'string' && /^https?:\/\//i.test(first.url)) {
      const imgRes = await fetch(first.url, { signal: AbortSignal.timeout(20000) });
      if (imgRes.ok) {
        const ct = imgRes.headers.get('content-type') || 'image/png';
        const buffer = Buffer.from(await imgRes.arrayBuffer());
        if (looksLikeValidImage(ct, buffer)) {
          return { buffer, contentType: ct, providerLabel: 'omniroute' };
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

/** Thrown when the anonymous Pollinations allowance (1 image per ~45 s per IP) is used up. */
export class ImageRateLimitError extends Error {
  constructor(public retryAfterSec: number, message?: string) {
    super(
      message ??
        `The free image service allows one image every 45 seconds without a key. Try again in ${retryAfterSec} s, ` +
          'or add a free Pollinations key under AI Studio settings → API keys to remove the limit.',
    );
    this.name = 'ImageRateLimitError';
  }
}

async function fetchPollinationsImage(opts: {
  fullPrompt: string;
  width: number;
  height: number;
  seed: number;
  preferredModel?: string;
}): Promise<{ buffer: Buffer; contentType: string; providerLabel: string }> {
  const key = providerKey('pollinations');
  // Without a key every extra request inside 45 s is refused, so retrying other models only
  // burns the allowance. Make one attempt (default model unless the user picked one).
  const attempts: Array<string | undefined> = [];
  if (key) {
    const firstModel = (opts.preferredModel || 'flux').trim();
    attempts.push(firstModel);
    if (firstModel !== 'flux') attempts.push('flux');
    attempts.push(undefined);
  } else {
    attempts.push(opts.preferredModel && opts.preferredModel !== 'sana' ? opts.preferredModel : undefined);
  }

  let lastErr = 'Image service did not return a valid image';

  for (const model of attempts) {
    const params = new URLSearchParams({
      width: String(opts.width),
      height: String(opts.height),
      seed: String(opts.seed),
      nologo: 'true',
    });
    if (model) {
      params.set('model', model);
    }
    const targetUrl = `${POLLINATIONS_IMAGE_BASE}/${encodeURIComponent(opts.fullPrompt)}?${params.toString()}`;
    try {
      const headers: Record<string, string> = {
        Accept: 'image/png,image/jpeg,image/webp,image/*;q=0.9',
        'User-Agent': 'VibeStudio/1.0',
      };
      if (key) headers.Authorization = `Bearer ${key}`;
      const res = await fetch(targetUrl, { headers, signal: AbortSignal.timeout(60000) });
      if (res.status === 402 || res.status === 429) {
        const body = await res.text().catch(() => '');
        const m = /retry after (\d+)\s*s/i.exec(body);
        const retry = m ? Number(m[1]) : Number(res.headers.get('retry-after')) || 45;
        if (key) {
          lastErr = res.status === 402 ? 'Your Pollinations key has no image credit left' : `Rate limited (retry in ${retry} s)`;
          break;
        }
        throw new ImageRateLimitError(retry);
      }
      if (!res.ok) {
        if (!key) {
          // The failed request still counts against the keyless allowance, so ask the UI to wait.
          throw new ImageRateLimitError(
            45,
            `The free image service is busy (HTTP ${res.status}). It allows one try every 45 seconds without a key, so wait for the countdown and try again.`,
          );
        }
        lastErr = `The image service returned HTTP ${res.status}${model ? ` for ${model}` : ''}`;
        continue;
      }
      const contentType = res.headers.get('content-type') || 'image/png';
      const buffer = Buffer.from(await res.arrayBuffer());
      if (!looksLikeValidImage(contentType, buffer)) {
        lastErr = `The image service sent something that is not an image${model ? ` (${model})` : ''}`;
        continue;
      }
      return {
        buffer,
        contentType,
        providerLabel: model ? `pollinations/${model}` : 'pollinations/default',
      };
    } catch (err) {
      if (err instanceof ImageRateLimitError) throw err;
      lastErr = err instanceof Error ? (err.name === 'TimeoutError' ? 'The image service took too long to answer' : err.message) : String(err);
    }
  }

  throw new Error(`Free image generation failed: ${lastErr}`);
}

export async function generateFreeImage(
  rootDir: string,
  opts: GenerateImageOptions,
): Promise<GeneratedImageResult> {
  const cleanPrompt = (opts.prompt || '').trim();
  if (!cleanPrompt) {
    throw new Error('Please describe the image you want to generate.');
  }

  const style: ImageStylePreset =
    opts.style && VALID_STYLES.has(opts.style) ? opts.style : 'none';
  const aspectRatio: ImageAspectRatio =
    opts.aspectRatio && VALID_ASPECT_RATIOS.has(opts.aspectRatio) ? opts.aspectRatio : '16:9';
  const { width, height } = ASPECT_RATIO_DIMENSIONS[aspectRatio];

  const enhancer = STYLE_PROMPT_ENHANCERS[style];
  const fullPrompt = enhancer ? `${cleanPrompt}, ${enhancer}` : cleanPrompt;
  const seed =
    typeof opts.seed === 'number' && Number.isFinite(opts.seed)
      ? Math.floor(Math.abs(opts.seed))
      : Math.floor(Math.random() * 9_000_000) + 100_000;

  const settings = loadAiSettings();

  let imageData: { buffer: Buffer; contentType: string; providerLabel: string } | null = null;

  // Try OmniRoute /v1/images/generations if user explicitly chose OmniRoute and gateway is online
  if (settings.provider === 'omniroute') {
    const omni = await probeOmniRoute(settings.omnirouteUrl, providerKey('omniroute'));
    if (omni.online) {
      imageData = await tryOmniRouteImage({
        baseUrl: settings.omnirouteUrl,
        apiKey: providerKey('omniroute'),
        prompt: fullPrompt,
        width,
        height,
        model: opts.model,
      });
    }
  }

  // OmniRoute was chosen by name: report its failure instead of sending the prompt to Pollinations.
  if (!imageData && settings.provider === 'omniroute') {
    throw new Error('OmniRoute could not generate the image. Check that the gateway is running, or switch the provider to Auto or Pollinations.');
  }

  // Zero-key free open-source Pollinations image generation
  if (!imageData) {
    imageData = await fetchPollinationsImage({
      fullPrompt,
      width,
      height,
      seed,
      preferredModel: opts.model || settings.pollinationsImageModel || undefined,
    });
  }

  const dir = getGeneratedImagesDir(rootDir);
  fs.mkdirSync(dir, { recursive: true });

  const ext = detectImageExt(imageData.contentType, imageData.buffer);
  const stamp = Date.now();
  const filename = `ai_${stamp}${ext}`;
  const fullPath = path.join(dir, filename);
  fs.writeFileSync(fullPath, imageData.buffer);

  const result: GeneratedImageResult = {
    id: `aiimg_${stamp.toString(36)}`,
    filename,
    relativePath: `assets/ai-generated/${filename}`,
    url: `/media/assets/ai-generated/${encodeURIComponent(filename)}`,
    prompt: cleanPrompt,
    style,
    width,
    height,
    sizeBytes: imageData.buffer.length,
    providerUsed: imageData.providerLabel,
    cooldownSec: imageData.providerLabel.startsWith('pollinations') && !providerKey('pollinations') ? 45 : 0,
    createdAt: new Date(stamp).toISOString(),
  };

  // Persist lightweight gallery metadata alongside images
  const existing = listGeneratedImages(rootDir).filter((item) => item.filename !== filename);
  writeGeneratedImagesIndex(dir, [result, ...existing]);

  return result;
}
