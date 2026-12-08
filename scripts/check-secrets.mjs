#!/usr/bin/env node
/**
 * Secret hygiene gate. Fails (exit 1) if any tracked or staged file contains something that
 * looks like an API key / token, or if a secret-bearing file is tracked.
 *   node scripts/check-secrets.mjs            # scan all tracked + staged files
 *   node scripts/check-secrets.mjs --staged   # pre-commit: staged content only
 */
import { execFileSync } from 'node:child_process';

const staged = process.argv.includes('--staged');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

const PATTERNS = [
  ['OpenAI/OpenRouter/Anthropic key', /\bsk-(?:or-v1-|ant-[a-z0-9]+-|proj-)?[A-Za-z0-9_-]{24,}/],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{20,}/],
  ['Private key block', /-----BEGIN (?:RSA |EC |OPENSSH |)PRIVATE KEY-----/],
  ['Hard-coded bearer token', /Authorization['"]?\s*[:=]\s*['"`]Bearer [A-Za-z0-9._-]{20,}['"`]/],
];
const FORBIDDEN_FILES = [/(^|\/)\.env(\.(?!example$)[^/]+)?$/, /(^|\/)vault\.json$/, /(^|\/)\.vault-key$/, /(^|\/)ai-settings\.json$/, /\.(pem|key|p12|pfx)$/];
const ALLOW_FILES = [/^scripts\/check-secrets\.mjs$/, /^tests\/.*\.mjs$/, /^package-lock\.json$/];

const files = staged
  ? git('diff', '--cached', '--name-only', '--diff-filter=ACMR').split('\n').filter(Boolean)
  : [...new Set([...git('ls-files').split('\n'), ...git('diff', '--cached', '--name-only').split('\n')])].filter(Boolean);

const problems = [];
for (const file of files) {
  if (FORBIDDEN_FILES.some((re) => re.test(file))) problems.push(`${file}: secret-bearing file must not be committed`);
  if (ALLOW_FILES.some((re) => re.test(file))) continue;
  let text;
  try {
    text = git('show', `:${file}`); // index content = what would be committed
  } catch {
    continue; // deleted / binary / not in index
  }
  if (!text || text.includes('\u0000')) continue;
  text.split('\n').forEach((line, i) => {
    for (const [label, re] of PATTERNS) {
      if (re.test(line)) problems.push(`${file}:${i + 1}: possible ${label}`);
    }
  });
}

if (problems.length) {
  console.error('✖ Secret check failed — remove these before committing:\n  ' + problems.join('\n  '));
  console.error('\nKeys belong in the VibeStudio vault (AI Studio → API keys), never in the repo.');
  process.exit(1);
}
console.log(`✔ Secret check passed (${files.length} file${files.length === 1 ? '' : 's'} scanned).`);
