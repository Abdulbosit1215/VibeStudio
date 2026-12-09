import fs from 'node:fs';
import path from 'node:path';
import type { SyncResult, VisualEdit } from '../shared/types.js';

function camelToKebab(prop: string): string {
  return prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

/** A CSS property name: letters and dashes, or a custom property. */
const SAFE_PROP = /^(--[A-Za-z0-9_-]+|-?[A-Za-z][A-Za-z-]*)$/;

/**
 * True when a declaration value can sit inside one CSS rule without ending it, opening a new rule,
 * hiding the rest in a comment, or pulling in remote code.
 */
function isSafeCssValue(text: string): boolean {
  return !/[{}<>;\\]|\/\*|\*\//.test(text) && !/@import|expression\s*\(|javascript:/i.test(text);
}

/** Same for a selector, which may use the > combinator and backslash escapes (.md\:flex). */
function isSafeCssSelector(text: string): boolean {
  return text.length > 0 && !/[{}<;]|\/\*|\*\//.test(text) && !/@import|javascript:/i.test(text);
}

/**
 * Text for markup and JSX/Vue/Svelte source: entities for the characters that would start a tag,
 * an entity or a template expression ({...} in JSX and Svelte, {{...}} in Vue). All four frameworks
 * decode these entities back to the same text on screen.
 */
function escapeMarkupText(text: string): string {
  return text.replace(/[&<>{}]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '{': '&#123;', '}': '&#125;' })[c]!);
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function backupFile(rootDir: string, filePath: string, backupDir: string) {
  if (!fs.existsSync(filePath)) return;
  const rel = path.relative(rootDir, filePath);
  const dst = path.join(backupDir, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  if (!fs.existsSync(dst)) {
    fs.copyFileSync(filePath, dst);
  }
}

function findProjectFiles(rootDir: string, exts: string[], maxFiles = 120): string[] {
  const results: string[] = [];
  const skip = new Set(['node_modules', '.git', '.vibestudio', 'dist', 'build', '.next']);

  const walk = (dir: string, depth: number) => {
    if (depth > 4 || results.length >= maxFiles) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (skip.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, depth + 1);
      } else if (entry.isFile()) {
        const lower = entry.name.toLowerCase();
        if (exts.some((ext) => lower.endsWith(ext))) {
          results.push(full);
        }
      }
    }
  };

  walk(rootDir, 0);
  return results;
}

export function getEditsFilePath(rootDir: string): string {
  return path.join(rootDir, '.vibestudio', 'edits.json');
}

export function loadVisualEdits(rootDir: string): VisualEdit[] {
  const p = getEditsFilePath(rootDir);
  if (!fs.existsSync(p)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveVisualEdits(rootDir: string, edits: VisualEdit[]): void {
  const p = getEditsFilePath(rootDir);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(edits, null, 2), 'utf8');
}

/**
 * Hybrid Direct Code Sync:
 * 1. Patches `:root` CSS variables directly in the file where they are defined (with backups).
 * 2. Writes element style overrides cleanly into `vibestudio.overrides.css` and links it in `index.html`.
 * 3. Applies safe, unambiguous direct text edits in HTML/JSX/TSX files when a unique `>oldText<` match exists.
 * 4. Persists all edits in `.vibestudio/edits.json` so any coding agent can read & refactor them cleanly.
 */
export function syncVisualEditsToCode(rootDir: string, edits: VisualEdit[]): SyncResult {
  const resolved = path.resolve(rootDir);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(resolved, '.vibestudio', 'backups', stamp);
  const filesModified = new Set<string>();
  const warnings: string[] = [];

  if (edits.length === 0) {
    return {
      ok: true,
      filesModified: [],
      summary: 'No visual edits to sync.',
      warnings: [],
    };
  }

  // Deduplicate latest edit per (mode, selector, property)
  const latestMap = new Map<string, VisualEdit>();
  for (const edit of edits) {
    const key = `${edit.mode}::${edit.selector}::${edit.property || ''}`;
    latestMap.set(key, edit);
  }
  const latestEdits = Array.from(latestMap.values());

  const cssVarEdits = latestEdits.filter((e) => e.mode === 'css-var' && e.property);
  const styleEdits = latestEdits.filter((e) => e.mode === 'style' && e.property);
  const textEdits = latestEdits.filter((e) => e.mode === 'text');

  // 1. Patch CSS variables directly where declared
  if (cssVarEdits.length > 0) {
    const cssFiles = findProjectFiles(resolved, ['.css', '.html']);
    for (const edit of cssVarEdits) {
      const varName = edit.property!;
      if (!SAFE_PROP.test(varName) || !isSafeCssValue(edit.after)) {
        warnings.push(`Skipped ${varName}: the value contains characters that could break the stylesheet.`);
        continue;
      }
      let patched = false;
      const re = new RegExp(`(${escapeRegExp(varName)}\\s*:\\s*)([^;{}]+)(;)`);
      for (const file of cssFiles) {
        if (path.basename(file) === 'vibestudio.overrides.css') continue;
        const content = fs.readFileSync(file, 'utf8');
        if (re.test(content)) {
          backupFile(resolved, file, backupDir);
          const next = content.replace(re, (_m, lead: string, _old: string, end: string) => `${lead}${edit.after}${end}`);
          fs.writeFileSync(file, next, 'utf8');
          filesModified.add(path.relative(resolved, file));
          edit.synced = true;
          edit.sourceFile = path.relative(resolved, file);
          patched = true;
          break;
        }
      }
      if (!patched) {
        // Fall back to writing :root override in vibestudio.overrides.css
        styleEdits.push({
          ...edit,
          selector: ':root',
          mode: 'style',
        });
      }
    }
  }

  // 2. Write grouped CSS overrides into vibestudio.overrides.css and auto-link in index.html
  if (styleEdits.length > 0) {
    const bySelector = new Map<string, Array<{ prop: string; val: string }>>();
    for (const edit of styleEdits) {
      const prop = edit.property!.startsWith('--') ? edit.property! : camelToKebab(edit.property!);
      if (!SAFE_PROP.test(prop) || !isSafeCssValue(edit.after) || !isSafeCssSelector(edit.selector)) {
        warnings.push(`Skipped ${edit.selector.slice(0, 40)} ${prop.slice(0, 40)}: it contains characters that could break the stylesheet.`);
        continue;
      }
      const list = bySelector.get(edit.selector) || [];
      list.push({ prop, val: edit.after });
      bySelector.set(edit.selector, list);
      edit.synced = true;
    }

    const lines: string[] = [
      '/* Generated by VibeStudio Hybrid Direct Code Sync */',
      `/* Updated: ${new Date().toISOString()} */`,
      '/* Any coding agent can read .vibestudio/edits.json or refactor these rules into component styles. */',
      '',
    ];
    for (const [selector, decls] of bySelector.entries()) {
      lines.push(`${selector} {`);
      for (const d of decls) {
        const important = d.prop.startsWith('--') ? '' : ' !important';
        lines.push(`  ${d.prop}: ${d.val}${important};`);
      }
      lines.push('}');
      lines.push('');
    }

    const overrideFile = path.join(resolved, 'vibestudio.overrides.css');
    if (fs.existsSync(overrideFile)) {
      backupFile(resolved, overrideFile, backupDir);
    }
    fs.writeFileSync(overrideFile, lines.join('\n'), 'utf8');
    filesModified.add('vibestudio.overrides.css');

    // Auto-link in index.html if present
    const indexCandidates = ['index.html', 'public/index.html'];
    let linked = false;
    for (const rel of indexCandidates) {
      const idxPath = path.join(resolved, rel);
      if (fs.existsSync(idxPath)) {
        const html = fs.readFileSync(idxPath, 'utf8');
        if (!html.includes('vibestudio.overrides.css')) {
          backupFile(resolved, idxPath, backupDir);
          const tag = `  <link rel="stylesheet" href="vibestudio.overrides.css" data-vibestudio="overrides" />\n`;
          const next = html.includes('</head>')
            ? html.replace('</head>', `${tag}</head>`)
            : `${html}\n${tag}`;
          fs.writeFileSync(idxPath, next, 'utf8');
          filesModified.add(rel);
        }
        linked = true;
        break;
      }
    }
    if (!linked) {
      warnings.push(
        'Created vibestudio.overrides.css, but no root index.html was found to auto-link it. Import it or send edits to your coding agent via MCP.',
      );
    }
  }

  // 3. Safe unambiguous direct text patching in HTML/JSX/TSX/Vue files
  if (textEdits.length > 0) {
    const markupFiles = findProjectFiles(resolved, ['.html', '.tsx', '.jsx', '.vue', '.svelte']);
    for (const edit of textEdits) {
      const before = edit.before.trim();
      const after = edit.after.trim();
      if (!before || before === after) continue;

      const pattern = new RegExp(`(>\\s*)${escapeRegExp(before)}(\\s*<)`, 'g');
      const hits: Array<{ file: string; count: number }> = [];
      for (const file of markupFiles) {
        const content = fs.readFileSync(file, 'utf8');
        const matches = content.match(pattern);
        if (matches && matches.length > 0) {
          hits.push({ file, count: matches.length });
        }
      }

      if (hits.length === 1 && hits[0].count === 1) {
        const targetFile = hits[0].file;
        backupFile(resolved, targetFile, backupDir);
        const content = fs.readFileSync(targetFile, 'utf8');
        const safeAfter = escapeMarkupText(after);
        const updated = content.replace(pattern, (_m, lead: string, end: string) => `${lead}${safeAfter}${end}`);
        fs.writeFileSync(targetFile, updated, 'utf8');
        filesModified.add(path.relative(resolved, targetFile));
        edit.synced = true;
        edit.sourceFile = path.relative(resolved, targetFile);
      } else {
        warnings.push(
          `Text edit "${before.slice(0, 32)}..." -> "${after.slice(0, 32)}..." matched ${hits.length} file(s); kept in .vibestudio/edits.json for your coding agent to apply cleanly.`,
        );
      }
    }
  }

  // Persist synced flags back to edits.json
  const syncedKeys = new Set(
    latestEdits
      .filter((e) => e.synced)
      .map((e) => `${e.mode}::${e.selector}::${e.property || ''}`),
  );
  const updatedAll = edits.map((e) => ({
    ...e,
    synced: e.synced || syncedKeys.has(`${e.mode}::${e.selector}::${e.property || ''}`),
  }));
  saveVisualEdits(resolved, updatedAll);

  const modifiedList = Array.from(filesModified);
  return {
    ok: true,
    filesModified: modifiedList,
    backupDir: modifiedList.length > 0 && fs.existsSync(backupDir) ? backupDir : undefined,
    summary:
      modifiedList.length > 0
        ? `Synced ${latestEdits.length} visual edit(s) to ${modifiedList.join(', ')}.`
        : 'Edits saved to .vibestudio/edits.json (send to agent to apply into framework source).',
    warnings,
  };
}
