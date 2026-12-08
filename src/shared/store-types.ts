/** Types shared by the store server (user catalog + built-ins) and the Store UI. */

export type CatalogItemType =
  | 'brand'
  | 'scheme'
  | 'background'
  | 'component'
  | 'blueprint'
  | 'crm'
  | 'prompt'
  | 'skill'
  | 'link';

export const CATALOG_ITEM_TYPES: CatalogItemType[] = [
  'brand',
  'scheme',
  'background',
  'component',
  'blueprint',
  'crm',
  'prompt',
  'skill',
  'link',
];

export type CatalogOrigin = 'builtin' | 'user' | 'imported';

export interface BrandStyleData {
  canvas: string;
  surface: string;
  text: string;
  muted: string;
  primary: string;
  accent: string;
  border: string;
  /** Corner radius in px for buttons/cards. */
  radius: number;
  fontSans: string;
  fontDisplay: string;
  shadow: 'none' | 'soft' | 'lifted' | 'hard';
  isDark: boolean;
}

export interface SchemePalette {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  primary: string;
  accent: string;
  border: string;
}

export interface SchemeData {
  light: SchemePalette;
  dark: SchemePalette;
}

export type BackgroundKind = 'gradient' | 'mesh' | 'pattern' | 'noise' | 'layered' | 'aurora';

export interface BackgroundData {
  kind: BackgroundKind;
  /** CSS `background` shorthand (may contain several comma-separated layers). */
  css: string;
  /** Optional `background-size` per layer. */
  size?: string;
  /** Base color under transparent layers. */
  base: string;
  /** True when foreground text should be light. */
  dark: boolean;
}

export type PromptDemoKind =
  | 'stagger-hero'
  | 'scroll-reveal'
  | 'marquee'
  | 'bento-hover'
  | 'text-mask'
  | 'spotlight'
  | 'gradient-orbit'
  | 'kinetic-type'
  | 'counter'
  | 'tabs-indicator'
  | 'card-stack'
  | 'parallax-layers'
  | 'none';

export interface PromptData {
  prompt: string;
  category: string;
  demo: PromptDemoKind;
  /** Optional user-supplied preview (https URL to an image or video they own or may use). */
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  bestFor?: string;
  agents?: string[];
  motion?: { easing: string; duration: string };
}

export interface SkillData {
  repoUrl: string;
  path?: string;
  author?: string;
  installHint?: string;
  playbook?: string;
  stars?: number;
}

export interface SpecData {
  /** Copy-ready brief for a coding agent. */
  promptSpec: string;
  /** Key of an in-app live preview, when one exists. */
  demo?: string;
  url?: string;
}

export interface CatalogItem {
  id: string;
  type: CatalogItemType;
  title: string;
  summary?: string;
  tags: string[];
  collection?: string;
  sourceId?: string;
  url?: string;
  license?: string | null;
  attribution?: string;
  origin: CatalogOrigin;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export type CatalogSourceKind = 'github-repo' | 'awesome-list' | 'skills-repo';

export interface CatalogSource {
  id: string;
  kind: CatalogSourceKind;
  url: string;
  name: string;
  owner: string;
  repo: string;
  description?: string;
  license: string | null;
  stars: number;
  homepage?: string | null;
  topics: string[];
  /** Item type imported entries get (for plain repos and awesome lists). */
  importAs: CatalogItemType;
  addedAt: string;
  lastSyncedAt?: string;
  itemCount: number;
  status: 'ok' | 'error';
  error?: string;
}

export interface UserCatalog {
  version: 1;
  sources: CatalogSource[];
  items: CatalogItem[];
  collections: string[];
  /** itemId → your rating (1–5). */
  ratings: Record<string, number>;
}

export interface VerifiedSource {
  repo: string;
  license: string | null;
  stars: number;
  archived: boolean;
  description: string | null;
  homepage: string | null;
  topics: string[];
  pushed: string;
}

export interface StoreCatalogResponse {
  builtins: CatalogItem[];
  user: UserCatalog;
  verified: { verifiedAt: string; method: string; repos: VerifiedSource[] };
  githubTokenConfigured: boolean;
}
