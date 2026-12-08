// BYOK vault + editable store checks. Runs a real server against a throwaway
// VIBESTUDIO_HOME so the developer's own ~/.vibestudio is never touched.
// Test keys below are fake values built at runtime; none is a real credential.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const distCli = path.resolve('dist/cli.js');
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'vibestudio-home-'));
const site = fs.mkdtempSync(path.join(os.tmpdir(), 'vibestudio-site-'));
fs.writeFileSync(path.join(site, 'index.html'), '<!doctype html><title>t</title><h1>t</h1>');

const fakeKey = (prefix) => `${prefix}${'x'.repeat(4)}TEST${Date.now().toString(36)}abcd9z7Q`;
const legacyKey = fakeKey('sk-or-v1-');
const vaultKey = fakeKey('sk-ant-');

// Legacy plaintext settings file, as written by v0.1 — must be migrated into the vault.
fs.writeFileSync(path.join(home, 'ai-settings.json'), JSON.stringify({ provider: 'openrouter', apiKey: legacyKey }));

const port = 4393;
const srv = spawn(process.execPath, [distCli, 'open', site, '--port', String(port)], {
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, VIBESTUDIO_HOME: home },
});
let serverLog = '';
srv.stdout.on('data', (d) => (serverLog += d));
srv.stderr.on('data', (d) => (serverLog += d));

const base = `http://127.0.0.1:${port}`;
const j = async (method, url, body) => {
  const res = await fetch(base + url, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, text, json: text ? JSON.parse(text) : null };
};

try {
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Server start timeout')), 8000);
    const check = () => serverLog.includes('VibeStudio running at') && (clearTimeout(t), resolve());
    srv.stdout.on('data', check);
    srv.on('exit', (c) => reject(new Error(`server exited ${c}`)));
  });

  // ---- legacy migration -------------------------------------------------
  const status = await j('GET', '/api/ai/status');
  assert.equal(status.status, 200);
  assert.ok(!status.text.includes(legacyKey), 'AI status never echoes the key');
  const settingsOnDisk = fs.readFileSync(path.join(home, 'ai-settings.json'), 'utf8');
  assert.ok(!settingsOnDisk.includes(legacyKey), 'plaintext key removed from ai-settings.json');
  assert.ok(!/"apiKey"/.test(settingsOnDisk), 'apiKey field gone from settings file');

  // ---- secrets API is write-only + masked --------------------------------
  let list = await j('GET', '/api/secrets');
  const or = list.json.secrets.find((s) => s.provider === 'openrouter');
  assert.equal(or.configured, true, 'legacy key migrated into vault');
  assert.equal(or.masked, `••••${legacyKey.slice(-4)}`);
  assert.ok(!list.text.includes(legacyKey));

  const bad = await j('PUT', '/api/secrets/anthropic', { value: 'not-a-claude-key' });
  assert.equal(bad.status, 400, 'prefix validation rejects wrong key shapes');
  const badProvider = await j('PUT', '/api/secrets/__proto__', { value: vaultKey });
  assert.equal(badProvider.status, 400, 'unknown provider rejected');

  const put = await j('PUT', '/api/secrets/anthropic', { value: vaultKey });
  assert.equal(put.status, 200);
  assert.ok(!put.text.includes(vaultKey), 'PUT response never echoes the key');
  list = await j('GET', '/api/secrets');
  assert.ok(!list.text.includes(vaultKey), 'GET never returns plaintext');
  assert.equal(list.json.secrets.find((s) => s.provider === 'anthropic').masked, `••••${vaultKey.slice(-4)}`);

  const vaultRaw = fs.readFileSync(path.join(home, 'vault.json'), 'utf8');
  assert.ok(!vaultRaw.includes(vaultKey) && !vaultRaw.includes(legacyKey), 'vault on disk is encrypted');
  assert.ok(fs.existsSync(path.join(home, '.vault-key')), 'data key stored separately');
  assert.ok(fs.readFileSync(path.join(home, '.gitignore'), 'utf8').split(String.fromCharCode(10)).map((l) => l.trim()).includes('*'), 'vault folder ignores itself');
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(path.join(home, 'vault.json')).mode & 0o077, 0, 'vault is owner-only');
  }

  const del = await j('DELETE', '/api/secrets/anthropic');
  assert.equal(del.status, 200);
  assert.equal(del.json.secret.configured, false);

  // Cross-origin pages cannot read or write secrets.
  const xo = await fetch(`${base}/api/secrets`, { headers: { Origin: 'https://evil.example' } });
  assert.equal(xo.status, 403, 'cross-origin request blocked');

  // ---- store catalog ------------------------------------------------------
  const cat = await j('GET', '/api/store/catalog');
  assert.equal(cat.status, 200);
  const types = new Set(cat.json.builtins.map((i) => i.type));
  for (const t of ['brand', 'scheme', 'background', 'component', 'blueprint', 'crm', 'prompt', 'skill']) {
    assert.ok(types.has(t), `built-in catalog has ${t} items`);
  }
  const oss = cat.json.builtins.filter((i) => i.id.startsWith('res:') || i.type === 'scheme' && i.license);
  assert.ok(oss.length > 0 && oss.every((i) => i.attribution), 'open-source entries carry attribution');
  assert.ok(cat.json.builtins.filter((i) => i.type === 'prompt').every((i) => i.data.demo), 'every prompt has a demo');

  // create → rate → edit → collection → export → delete → import
  const created = await j('POST', '/api/store/items', {
    type: 'brand',
    title: 'Test Brand',
    tags: ['qa'],
    data: { canvas: '#ffffff', surface: '#f4f4f4', text: '#111111', muted: '#666666', primary: '#3355ff', accent: '#ff8800', border: '#dddddd', radius: 8, fontSans: 'Inter', fontDisplay: 'Inter', shadow: 'soft', isDark: false, __proto__: { polluted: true } },
    url: 'javascript:alert(1)',
  });
  assert.equal(created.status, 200, created.text);
  const id = created.json.item.id;
  assert.equal(created.json.item.origin, 'user');
  assert.equal(created.json.item.url, undefined, 'non-http URLs stripped');
  assert.equal({}.polluted, undefined, 'no prototype pollution');

  const rated = await j('PUT', `/api/store/ratings/${encodeURIComponent(id)}`, { stars: 4 });
  assert.equal(rated.json.catalog.ratings[id], 4);
  const badRate = await j('PUT', `/api/store/ratings/${encodeURIComponent(id)}`, { stars: 9 });
  assert.equal(badRate.status, 400, 'ratings limited to 0–5');

  await j('PUT', '/api/store/collections', { collections: ['Client A'] });
  const edited = await j('PUT', `/api/store/items/${encodeURIComponent(id)}`, { ...created.json.item, title: 'Renamed', collection: 'Client A' });
  assert.equal(edited.json.item.title, 'Renamed');
  assert.equal(edited.json.item.collection, 'Client A');

  const builtinEdit = await j('PUT', `/api/store/items/${encodeURIComponent(cat.json.builtins[0].id)}`, { title: 'hijack' });
  assert.notEqual(builtinEdit.status, 200, 'built-in items are read-only');

  const exported = await j('GET', '/api/store/export');
  assert.equal(exported.json.format, 'vibestudio-catalog');
  assert.equal(exported.json.items.length, 1);
  assert.ok(!exported.text.includes(legacyKey) && !exported.text.includes('vault'), 'exports never include secrets');

  await j('DELETE', `/api/store/items/${encodeURIComponent(id)}`);
  let after = await j('GET', '/api/store/catalog');
  assert.equal(after.json.user.items.length, 0);

  const imported = await j('POST', '/api/store/import', exported.json);
  assert.equal(imported.json.added, 1);
  const badImport = await j('POST', '/api/store/import', { format: 'nope', items: [] });
  assert.equal(badImport.status, 400);

  // GitHub import only accepts github.com repo URLs (no network needed for these).
  const notGithub = await j('POST', '/api/store/sources', { url: 'https://example.com/a/b', importAs: 'link' });
  assert.equal(notGithub.status, 400);
  const ssrf = await j('POST', '/api/store/sources', { url: 'http://127.0.0.1:22/x/y', importAs: 'link' });
  assert.equal(ssrf.status, 400);

  // Persisted to the throwaway home, never the project.
  assert.ok(fs.existsSync(path.join(home, 'store', 'catalog.json')));
  assert.ok(!fs.readdirSync(site).some((f) => /vault|catalog|ai-settings/.test(f)), 'nothing private written into the project');
  assert.ok(!serverLog.includes(legacyKey) && !serverLog.includes(vaultKey), 'keys never logged');

  // ---- awesome-list parser (pure function) -------------------------------
  const { parseAwesomeList } = await import(new URL('../dist/server/user-catalog.js', import.meta.url));
  const parsed = parseAwesomeList(
    '# Awesome X\n\n## Contents\n- [Tools](#tools)\n\n## Tools\n- [Alpha](https://github.com/a/alpha) - Fast thing.\n- [Beta](https://beta.dev) — Other.\n\n## License\n- [CC0](https://creativecommons.org)\n',
  );
  assert.deepEqual(
    parsed.map((p) => [p.title, p.section]),
    [
      ['Alpha', 'Tools'],
      ['Beta', 'Tools'],
    ],
    'anchors and license sections skipped, sections kept',
  );
  assert.equal(parsed[0].summary, 'Fast thing.');

  // ---- site copy: input validation + SSRF guard (no outbound fetch needed) ----
  assert.equal((await j('POST', '/api/clone', {})).status, 400, 'empty link rejected');
  assert.equal((await j('POST', '/api/clone', { url: 'not a url' })).status, 400, 'garbage link rejected');
  assert.equal((await j('POST', '/api/clone', { url: 'file:///etc/passwd' })).status, 400, 'non-http scheme rejected');
  for (const internal of ['http://127.0.0.1:' + port + '/', 'http://localhost/', 'http://169.254.169.254/latest/meta-data/', 'http://10.0.0.1/', 'http://[::1]/']) {
    const r = await j('POST', '/api/clone', { url: internal });
    assert.equal(r.status, 400, `internal address refused: ${internal}`);
  }
  assert.ok(!fs.existsSync(path.join(site, 'vibestudio-clones')), 'nothing written for refused copies');

  // ---- app templates: list, preview, install without overwriting -------------
  const tpl = await j('GET', '/api/templates');
  assert.equal(tpl.status, 200);
  const ids = tpl.json.templates.map((t) => t.id);
  assert.ok(ids.includes('relay-crm') && ids.includes('ledger-crm'), 'both CRM templates listed');
  assert.ok(tpl.json.templates.every((t) => !('file' in t)), 'server file names not exposed');
  for (const id of ids) {
    const prev = await fetch(`${base}/api/templates/${id}/preview`);
    const html = await prev.text();
    assert.equal(prev.status, 200);
    assert.ok(html.startsWith('<!doctype html>') && html.includes('localStorage'), `${id} preview is a full app`);
  }
  const bogus = await fetch(`${base}/api/templates/${encodeURIComponent('../package.json')}/preview`);
  assert.equal(bogus.status, 404, 'template ids are looked up, never used as paths');
  assert.ok(!(await bogus.text()).includes('"dependencies"'));
  assert.equal((await j('POST', '/api/templates/nope/install')).status, 404, 'unknown template rejected');
  const inst1 = await j('POST', '/api/templates/relay-crm/install');
  const inst2 = await j('POST', '/api/templates/relay-crm/install');
  assert.equal(inst1.json.relFolder, 'relay-crm');
  assert.equal(inst2.json.relFolder, 'relay-crm-2', 'second install does not overwrite the first');
  assert.ok(fs.existsSync(path.join(site, 'relay-crm', 'index.html')));
  const served = await fetch(`${base}${inst1.json.previewPath}`);
  assert.equal(served.status, 200, 'installed template is served by the project preview');

  // ---- inspiration galleries are link-only references ------------------------
  const inspoCat = await j('GET', '/api/store/catalog');
  const inspo = inspoCat.json.builtins.filter((i) => i.id?.startsWith('inspo:'));
  assert.equal(inspo.length, 4, 'four inspiration galleries listed');
  assert.ok(inspo.every((i) => i.type === 'link' && i.data.linkOnly && /belong to their owners/.test(i.attribution)), 'galleries marked reference-only');

  // ---- research catalog: shipped, English, licenses labelled ---------------------
  const research = await j('GET', '/api/store/research');
  assert.equal(research.status, 200);
  assert.equal(research.json.entries.length, 169, 'all research entries present');
  assert.equal(Object.keys(research.json.sections).length, 10);
  const cyr = /[\u0400-\u04FF]/;
  for (const e of research.json.entries) {
    assert.ok(e.url?.startsWith('http'), `${e.name} has a link`);
    assert.ok(['o', 'c', 'f', 'r'].includes(e.licenseKind) && e.license, `${e.name} has a license note`);
    assert.ok(![e.summary, e.license, e.api ?? '', e.install ?? ''].some((v) => cyr.test(v)), `${e.name} is in English`);
  }
  assert.equal(research.json.entries.filter((e) => e.topPick).length, 45);

  // ---- optional Pollinations key slot is part of the write-only vault -------------
  const slots = await j('GET', '/api/secrets');
  assert.ok(slots.json.secrets.some((x) => x.provider === 'pollinations'), 'pollinations key slot listed');

  console.log('STORE + BYOK CHECKS PASSED');
} catch (e) {
  console.error(serverLog.slice(-2000));
  throw e;
} finally {
  srv.kill();
  fs.rmSync(home, { recursive: true, force: true });
  fs.rmSync(site, { recursive: true, force: true });
}
