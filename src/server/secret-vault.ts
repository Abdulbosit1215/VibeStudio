/**
 * Bring-Your-Own-Key vault.
 *
 * - One key per provider (an OpenRouter key is never sent to OmniRoute, a custom endpoint, etc.).
 * - Stored OUTSIDE every project and repository: ~/.vibestudio/vault.json, encrypted with
 *   AES-256-GCM. The data key lives in a separate file (~/.vibestudio/.vault-key), so a copied
 *   or accidentally committed vault file is useless on its own.
 * - Files are owner-only: mode 0600 on macOS/Linux, and on Windows the inherited ACL is replaced
 *   with a grant for the current user only (icacls).
 * - ~/.vibestudio/.gitignore contains "*", so even a version-controlled home directory will not
 *   pick these files up.
 * - Values are write-only over the API: callers get { configured, hint: "••••abcd" } — never the key.
 */
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const SECRET_PROVIDERS = ['openrouter', 'openai', 'anthropic', 'custom', 'omniroute', 'github', 'pollinations'] as const;
export type SecretProvider = (typeof SECRET_PROVIDERS)[number];

export const SECRET_PROVIDER_INFO: Record<SecretProvider, { label: string; hint: string; prefix?: RegExp }> = {
  openrouter: { label: 'OpenRouter', hint: 'sk-or-…', prefix: /^sk-or-/ },
  openai: { label: 'OpenAI-compatible', hint: 'sk-…' },
  anthropic: { label: 'Anthropic (Claude)', hint: 'sk-ant-…', prefix: /^sk-ant-/ },
  custom: { label: 'Custom endpoint', hint: 'Bearer token for your custom base URL' },
  omniroute: { label: 'OmniRoute gateway', hint: 'Local gateway key (optional)' },
  github: { label: 'GitHub (store sync)', hint: 'Fine-grained token, public-repo read only' },
  pollinations: { label: 'Pollinations (images)', hint: 'Optional key from enter.pollinations.ai. Removes the 45-second free limit.' },
};

export interface SecretStatus {
  provider: SecretProvider;
  label: string;
  hint: string;
  configured: boolean;
  /** Last 4 characters only, e.g. "••••9f2c". */
  masked: string | null;
  updatedAt: string | null;
}

interface VaultFile {
  version: 1;
  entries: Partial<Record<SecretProvider, { iv: string; tag: string; data: string; last4: string; updatedAt: string }>>;
}

const MAX_SECRET_LENGTH = 512;

export function getVaultDir(): string {
  return process.env.VIBESTUDIO_HOME || path.join(os.homedir(), '.vibestudio');
}
const vaultPath = () => path.join(getVaultDir(), 'vault.json');
const keyPath = () => path.join(getVaultDir(), '.vault-key');

function restrictToOwner(file: string): void {
  try {
    fs.chmodSync(file, 0o600);
  } catch {
    // ignore
  }
  if (process.platform === 'win32' && process.env.USERNAME) {
    // Drop inherited ACEs and grant full control to the current user only. Best effort.
    execFile('icacls', [file, '/inheritance:r', '/grant:r', `${process.env.USERNAME}:F`], { windowsHide: true }, () => {});
  }
}

function ensureVaultDir(): void {
  const dir = getVaultDir();
  fs.mkdirSync(dir, { recursive: true });
  const gi = path.join(dir, '.gitignore');
  if (!fs.existsSync(gi)) {
    fs.writeFileSync(gi, '# VibeStudio private data — never commit\n*\n', 'utf8');
  }
}

function loadDataKey(): Buffer {
  ensureVaultDir();
  const file = keyPath();
  if (fs.existsSync(file)) {
    const buf = Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'base64');
    if (buf.length === 32) return buf;
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(file, key.toString('base64'), { encoding: 'utf8', mode: 0o600 });
  restrictToOwner(file);
  return key;
}

function readVault(): VaultFile {
  try {
    const raw = JSON.parse(fs.readFileSync(vaultPath(), 'utf8')) as VaultFile;
    if (raw && raw.version === 1 && raw.entries && typeof raw.entries === 'object') return raw;
  } catch {
    // missing or corrupt → start fresh
  }
  return { version: 1, entries: {} };
}

function writeVault(v: VaultFile): void {
  ensureVaultDir();
  const file = vaultPath();
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(v, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, file);
  restrictToOwner(file);
}

export function isSecretProvider(v: unknown): v is SecretProvider {
  return typeof v === 'string' && (SECRET_PROVIDERS as readonly string[]).includes(v);
}

export function setSecret(provider: SecretProvider, value: string): SecretStatus {
  const clean = value.trim();
  if (!clean) throw new Error('Key is empty');
  if (clean.length > MAX_SECRET_LENGTH) throw new Error('Key is too long');
  if (/\s/.test(clean)) throw new Error('Key must not contain spaces or line breaks');
  const info = SECRET_PROVIDER_INFO[provider];
  if (info.prefix && !info.prefix.test(clean)) {
    throw new Error(`That does not look like a ${info.label} key (expected ${info.hint})`);
  }
  const key = loadDataKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const v = readVault();
  v.entries[provider] = {
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
    last4: clean.slice(-4),
    updatedAt: new Date().toISOString(),
  };
  writeVault(v);
  return getSecretStatus(provider);
}

/** Server-side only. Never send the return value to a client, log it, or write it elsewhere. */
export function getSecret(provider: SecretProvider): string | undefined {
  const entry = readVault().entries[provider];
  if (!entry) return undefined;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', loadDataKey(), Buffer.from(entry.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(entry.tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(entry.data, 'base64')), decipher.final()]).toString('utf8');
  } catch {
    return undefined; // tampered or key rotated
  }
}

export function deleteSecret(provider: SecretProvider): SecretStatus {
  const v = readVault();
  delete v.entries[provider];
  writeVault(v);
  return getSecretStatus(provider);
}

export function getSecretStatus(provider: SecretProvider): SecretStatus {
  const entry = readVault().entries[provider];
  const info = SECRET_PROVIDER_INFO[provider];
  return {
    provider,
    label: info.label,
    hint: info.hint,
    configured: Boolean(entry),
    masked: entry ? `••••${entry.last4}` : null,
    updatedAt: entry?.updatedAt ?? null,
  };
}

export function listSecretStatuses(): SecretStatus[] {
  return SECRET_PROVIDERS.map(getSecretStatus);
}

/** Removes any stored key values from a string (error messages, upstream responses). */
export function redactSecrets(text: string): string {
  let out = text;
  for (const p of SECRET_PROVIDERS) {
    const s = getSecret(p);
    if (s && s.length >= 8) out = out.split(s).join(`[redacted ${p} key]`);
  }
  return out
    .replace(/\b(sk-(?:or-|ant-)?[A-Za-z0-9_-]{12,})/g, '[redacted key]')
    .replace(/\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g, '[redacted token]')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]{12,}/gi, '$1[redacted]');
}
