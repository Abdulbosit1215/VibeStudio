import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import path from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';

const distCli = path.resolve('dist/cli.js');
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vibestudio-e2e-'));

try {
  // 1. Seed a mini hybrid Web + EDL project in temp dir
  fs.writeFileSync(
    path.join(tmpRoot, 'index.html'),
    `<!doctype html><html><head><style>:root { --brand: #111111; }</style></head><body><button id="cta">Buy Now</button></body></html>`,
    'utf8',
  );
  fs.writeFileSync(
    path.join(tmpRoot, 'edl.json'),
    JSON.stringify(
      {
        title: 'Test Film',
        fps: 30,
        width: 1920,
        height: 1080,
        duration_s: 12,
        scenes: [
          {
            id: 's01',
            title: 'Opening Scene',
            start: 0,
            duration: 12,
            media: [{ src: 'clip1.mp4', media_start: 1.5, local_start: 0, duration: 6, rate: 1 }],
            vo_cues: [{ id: 'vo_1', abs_start: 0.5, duration_s: 4, wav: 'vo1.wav' }],
          },
        ],
      },
      null,
      2,
    ),
    'utf8',
  );

  // 2. Start VibeStudio server on an ephemeral port
  const port = 4391;
  const srv = spawn(process.execPath, [distCli, 'open', tmpRoot, '--port', String(port)], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Server start timeout')), 8000);
    srv.stdout.on('data', (d) => {
      if (d.toString().includes('VibeStudio running at')) {
        clearTimeout(timer);
        resolve();
      }
    });
    srv.stderr.on('data', (d) => console.error('[srv stderr]', d.toString()));
    srv.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited early with code ${code}`));
    });
  });

  const base = `http://127.0.0.1:${port}`;

  // Test /api/health & studio UI HTML
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.ok, true);
  const uiHtml = await (await fetch(`${base}/`)).text();
  assert.ok(uiHtml.includes('VibeStudio'), 'Studio UI index.html served');

  // Test /preview/ injects bridge.js
  const previewHtml = await (await fetch(`${base}/preview/`)).text();
  assert.ok(previewHtml.includes('/__vibestudio/bridge.js'), 'Bridge script injected into preview');

  // Test Hybrid Direct Code Sync (CSS var + style + text)
  const syncRes = await (
    await fetch(`${base}/api/edits/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        edits: [
          {
            id: 'e1',
            selector: ':root',
            elementLabel: '--brand',
            timestamp: new Date().toISOString(),
            mode: 'css-var',
            property: '--brand',
            before: '#111111',
            after: '#ef4444',
          },
          {
            id: 'e2',
            selector: '#cta',
            elementLabel: 'button#cta',
            timestamp: new Date().toISOString(),
            mode: 'style',
            property: 'borderRadius',
            before: '4px',
            after: '16px',
          },
          {
            id: 'e3',
            selector: '#cta',
            elementLabel: 'button#cta',
            timestamp: new Date().toISOString(),
            mode: 'text',
            before: 'Buy Now',
            after: 'Start Free',
          },
        ],
      }),
    })
  ).json();

  assert.equal(syncRes.result.ok, true);
  const patchedHtml = fs.readFileSync(path.join(tmpRoot, 'index.html'), 'utf8');
  assert.ok(patchedHtml.includes('--brand: #ef4444;'), 'CSS variable synced directly');
  assert.ok(patchedHtml.includes('>Start Free<'), 'Text content synced directly');
  assert.ok(patchedHtml.includes('vibestudio.overrides.css'), 'Overrides CSS auto-linked');
  const overridesCss = fs.readFileSync(path.join(tmpRoot, 'vibestudio.overrides.css'), 'utf8');
  assert.ok(overridesCss.includes('border-radius: 16px !important;'), 'Style override written');

  // Test Video Timeline EDL auto-import + Sync back to edl.json
  const tlRes = await (await fetch(`${base}/api/timeline`)).json();
  assert.equal(tlRes.timeline.sourceFormat, 'hyperframes-edl');
  assert.ok(tlRes.timeline.clips.length >= 3, 'Imported scene, video clip, and VO cue');
  const vClip = tlRes.timeline.clips.find((c) => c.kind === 'video');
  vClip.start = 2.0;
  vClip.duration = 7.5;
  const tlSync = await (
    await fetch(`${base}/api/timeline/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ timeline: tlRes.timeline }),
    })
  ).json();
  assert.equal(tlSync.result.ok, true);
  const updatedEdl = JSON.parse(fs.readFileSync(path.join(tmpRoot, 'edl.json'), 'utf8'));
  assert.equal(updatedEdl.scenes[0].media[0].local_start, 2);
  assert.equal(updatedEdl.scenes[0].media[0].duration, 7.5);

  // Test One-Click "Show My Agent" feedback packet with PNG capture
  const tinyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const fbCreated = await (
    await fetch(`${base}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspace: 'web',
        category: 'design',
        severity: 'high',
        title: 'Button needs stronger contrast',
        note: 'Make CTA button bright blue with white bold text.',
        element: { selector: '#cta', tag: 'button', textPreview: 'Start Free' },
        marks: [{ id: 'm1', kind: 'rect', x: 0.1, y: 0.2, width: 0.2, height: 0.1, color: '#ef4444' }],
        screenshotDataUrl: tinyPng,
      }),
    })
  ).json();

  assert.ok(fbCreated.packet.id.startsWith('fb_'));
  assert.ok(fs.existsSync(fbCreated.packet.screenshotPath), 'Annotated PNG screenshot saved to disk');
  assert.ok(fbCreated.packet.agentPrompt.includes('#cta'), 'Agent prompt contains exact selector');

  // 3. Test Universal MCP Server over stdio JSON-RPC!
  const mcp = spawn(process.execPath, [distCli, 'mcp', '--project', tmpRoot], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const rpcResponses = [];
  let buf = '';
  mcp.stdout.on('data', (chunk) => {
    buf += chunk.toString();
    let nl;
    while ((nl = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line) rpcResponses.push(JSON.parse(line));
    }
  });

  const sendRpc = (msg) => mcp.stdin.write(JSON.stringify(msg) + '\n');
  const waitForId = async (id) => {
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const found = rpcResponses.find((r) => r.id === id);
      if (found) return found;
      await new Promise((r) => setTimeout(r, 40));
    }
    throw new Error(`Timed out waiting for MCP response id=${id}`);
  };

  sendRpc({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'e2e-test', version: '1.0.0' },
    },
  });
  const initResp = await waitForId(1);
  assert.equal(initResp.result.serverInfo.name, 'vibestudio');
  sendRpc({ jsonrpc: '2.0', method: 'notifications/initialized' });

  sendRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
  const toolsResp = await waitForId(2);
  const toolNames = toolsResp.result.tools.map((t) => t.name);
  assert.ok(toolNames.includes('vibestudio_get_feedback'), 'MCP lists vibestudio_get_feedback');
  assert.ok(toolNames.includes('vibestudio_get_feedback_detail'), 'MCP lists vibestudio_get_feedback_detail');
  assert.ok(toolNames.includes('vibestudio_get_timeline'), 'MCP lists vibestudio_get_timeline');
  const pickTool = toolsResp.result.tools.find((t) => t.name === 'vibestudio_pick_components');
  assert.equal(pickTool?._meta?.ui?.resourceUri, 'ui://vibestudio/components.html', 'Component picker tool points at its MCP App view');
  const recordTool = toolsResp.result.tools.find((t) => t.name === 'vibestudio_record_pick');
  assert.deepEqual(recordTool?._meta?.ui?.visibility, ['app'], 'record_pick is for the picker view only');
  assert.ok(toolNames.includes('vibestudio_get_picks'), 'MCP lists vibestudio_get_picks');

  // Component picker, plain chat (no MCP Apps): options come back as text, picks arrive through get_picks
  const callTool = async (id, name, args) => {
    sendRpc({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } });
    const resp = await waitForId(id);
    return resp.result ?? { isError: true, content: [{ type: 'text', text: resp.error?.message ?? '' }] };
  };
  const textOf = (result) => result.content.map((c) => c.text ?? '').join('\n');
  const plainPick = await callTool(20, 'vibestudio_pick_components', {
    components: ['button', 'hero'],
    target: 'Test page',
    theme: { accent: '#2f5d50', font: 'Inter', radius: 99, bg: 'javascript:1' },
    projectDir: tmpRoot,
  });
  assert.equal(plainPick.isError, true, 'Out-of-range radius and bad colours are rejected by the schema');
  const plainPick2 = await callTool(21, 'vibestudio_pick_components', {
    components: ['button', 'hero'],
    target: 'Test page',
    theme: { accent: '#2f5d50', font: 'Inter', radius: 6 },
    projectDir: tmpRoot,
  });
  assert.ok(textOf(plainPick2).includes('cannot show the picker'), 'Plain chats get the options as text');
  assert.ok(textOf(plainPick2).includes('button: solid'), 'Text menu lists the variants');
  assert.equal(plainPick2.structuredContent, undefined, 'No view data for chats that cannot show it');
  const early = await callTool(22, 'vibestudio_get_picks', { projectDir: tmpRoot });
  assert.ok(textOf(early).includes('Not picked yet: button, hero'), 'Nothing picked yet');
  const fromChat = await callTool(23, 'vibestudio_get_picks', { set: { button: 'outline', bogus: 'x' }, projectDir: tmpRoot });
  assert.ok(textOf(fromChat).includes('Primary button: Outline'), 'Chat reply recorded');
  assert.ok(textOf(fromChat).includes('.btn{'), 'Picked component comes with its CSS');
  assert.ok(textOf(fromChat).includes('--accent: #2f5d50'), 'Theme variables use the plan tokens');
  assert.ok(!textOf(fromChat).includes('.hero{'), 'Unpicked components send no CSS');
  const badPick = await callTool(24, 'vibestudio_record_pick', { component: 'hero', variant: 'nope', projectDir: tmpRoot });
  assert.equal(badPick.isError, true, 'Unknown variant is rejected');
  const viewPick = await callTool(25, 'vibestudio_record_pick', { component: 'hero', variant: 'split', projectDir: tmpRoot });
  assert.deepEqual(viewPick.structuredContent.picks, { button: 'outline', hero: 'split' }, 'View pick merged with earlier picks');
  const onDisk = JSON.parse(fs.readFileSync(path.join(tmpRoot, '.vibestudio', 'picks.json'), 'utf8'));
  assert.equal(onDisk.picks.hero, 'split', 'Picks saved to .vibestudio/picks.json');
  sendRpc({ jsonrpc: '2.0', id: 26, method: 'resources/read', params: { uri: 'ui://vibestudio/components.html' } });
  const view = (await waitForId(26)).result.contents[0];
  assert.equal(view.mimeType, 'text/html;profile=mcp-app', 'View served as an MCP App');
  assert.ok(view.text.includes('Pick components'), 'View is the built component picker');

  // Component picker, chat that renders MCP Apps: short "keep working" reply plus data for the view
  const uiMcp = spawn(process.execPath, [distCli, 'mcp', '--project', tmpRoot], { stdio: ['pipe', 'pipe', 'pipe'] });
  try {
    const uiResponses = [];
    let uiBuf = '';
    uiMcp.stdout.on('data', (chunk) => {
      uiBuf += chunk.toString();
      let nl;
      while ((nl = uiBuf.indexOf('\n')) !== -1) {
        const line = uiBuf.slice(0, nl).trim();
        uiBuf = uiBuf.slice(nl + 1);
        if (line) uiResponses.push(JSON.parse(line));
      }
    });
    const uiSend = (msg) => uiMcp.stdin.write(JSON.stringify(msg) + '\n');
    const uiWait = async (id) => {
      const deadline = Date.now() + 5000;
      while (Date.now() < deadline) {
        const found = uiResponses.find((r) => r.id === id);
        if (found) return found;
        await new Promise((r) => setTimeout(r, 40));
      }
      throw new Error(`Timed out waiting for UI MCP response id=${id}`);
    };
    uiSend({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-03-26',
        capabilities: { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } },
        clientInfo: { name: 'e2e-ui-host', version: '1.0.0' },
      },
    });
    await uiWait(1);
    uiSend({ jsonrpc: '2.0', method: 'notifications/initialized' });
    uiSend({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'vibestudio_pick_components', arguments: { components: ['hero', 'faq'], projectDir: tmpRoot } },
    });
    const inline = (await uiWait(2)).result;
    assert.ok(textOf(inline).includes('Do not wait'), 'Inline reply tells the agent to keep working');
    assert.ok(textOf(inline).includes('faq') && !textOf(inline).includes('hero,'), 'Only unpicked components are listed');
    assert.equal(inline.structuredContent.picks.hero, 'split', 'Earlier picks reach the view');
    assert.equal(inline.structuredContent.theme.accent, '#2f5d50', 'Theme from the earlier round is kept');
    assert.ok(JSON.stringify(inline.structuredContent).length < 600, 'View data stays small (no CSS)');
  } finally {
    uiMcp.kill();
  }

  sendRpc({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: {
      name: 'vibestudio_get_feedback_detail',
      arguments: { id: fbCreated.packet.id, projectDir: tmpRoot },
    },
  });
  const detailResp = await waitForId(3);
  assert.ok(
    detailResp.result.content.some((c) => c.type === 'image' && c.mimeType === 'image/png'),
    'MCP returns multimodal annotated PNG image directly to coding agents!',
  );

  // Resolve feedback via MCP and confirm disk update
  sendRpc({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'vibestudio_resolve_feedback',
      arguments: {
        id: fbCreated.packet.id,
        summary: 'Updated #cta contrast and typography',
        resolvedBy: 'e2e-agent',
        projectDir: tmpRoot,
      },
    },
  });
  await waitForId(4);
  const fbAfter = await (await fetch(`${base}/api/feedback?status=resolved`)).json();
  assert.equal(fbAfter.feedback.length, 1, 'Feedback marked resolved via MCP');

  // 4. Security: other websites must not be able to drive the local API
  const evil = await fetch(`${base}/api/project`, { headers: { Origin: 'https://evil.example' } });
  assert.equal(evil.status, 403, 'Cross-origin request from another website is blocked');
  // fetch() won't let us forge Host, so use a raw request (what a DNS-rebinding page would send)
  const reboundStatus = await new Promise((resolve, reject) => {
    const r = http.request(
      { host: '127.0.0.1', port, path: '/api/project', headers: { Host: 'attacker.example:4391' } },
      (res) => {
        res.resume();
        resolve(res.statusCode);
      },
    );
    r.on('error', reject);
    r.end();
  });
  assert.equal(reboundStatus, 403, 'DNS-rebinding Host header is blocked');
  const sameOrigin = await fetch(`${base}/api/project`, { headers: { Origin: base } });
  assert.equal(sameOrigin.status, 200, 'Studio UI (same origin) is allowed');

  // 5. Static preview: root-absolute asset paths ("/style.css") resolve from the project
  fs.writeFileSync(path.join(tmpRoot, 'style.css'), 'body{color:red}', 'utf8');
  const rootCss = await fetch(`${base}/style.css`, { headers: { Referer: `${base}/preview/` } });
  assert.equal(rootCss.status, 200);
  assert.equal(await rootCss.text(), 'body{color:red}', 'Root-absolute CSS served from project');

  // 6. Live dev-server proxy: module imports, POST bodies and HMR websockets reach the dev server
  const devPort = 4392;
  const devServer = http.createServer((req, res) => {
    if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html');
      res.end('<html><body><script type="module" src="/src/main.js"></script></body></html>');
    } else if (req.url === '/src/main.js') {
      res.setHeader('Content-Type', 'text/javascript');
      res.end("import '/src/dep.js';");
    } else if (req.url === '/src/dep.js') {
      res.setHeader('Content-Type', 'text/javascript');
      res.end('export const dep = 42;');
    } else if (req.url === '/api/echo' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => res.end(`echo:${body}`));
    } else {
      res.statusCode = 404;
      res.end('nope');
    }
  });
  const devWss = new WebSocketServer({ server: devServer });
  devWss.on('connection', (sock) => sock.send('hmr-hello'));
  await new Promise((r) => devServer.listen(devPort, '127.0.0.1', r));
  // A second, static project for the root-only switch regression below.
  // Resolve once: MCP echoes the absolute path, and a relative TMPDIR would otherwise
  // make the assertion below fail against the raw fixture path.
  const staticRoot = path.resolve(fs.mkdtempSync(path.join(os.tmpdir(), 'vibestudio-static-b-')));
  fs.writeFileSync(
    path.join(staticRoot, 'index.html'),
    '<!doctype html><html><body><h1 id="b">STATIC B</h1></body></html>',
    'utf8',
  );
  try {
    const sw = await fetch(`${base}/api/project/switch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rootDir: tmpRoot, devUrl: `http://127.0.0.1:${devPort}` }),
    });
    assert.equal(sw.status, 200);
    const proxied = await (await fetch(`${base}/proxy/`)).text();
    assert.ok(proxied.includes('src="/proxy/src/main.js"'), 'HTML asset paths rewritten through /proxy/');
    assert.ok(proxied.includes('/__vibestudio/bridge.js'), 'Bridge injected into proxied page');
    const dep = await fetch(`${base}/src/dep.js`, { headers: { Referer: `${base}/proxy/src/main.js` } });
    assert.equal(await dep.text(), 'export const dep = 42;', 'Root-absolute module import reaches dev server');
    // /api/* is reserved for the studio, so a dev app's own API calls go through /proxy/
    const echoProxied = await (
      await fetch(`${base}/proxy/api/echo`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'ping' })
    ).text();
    assert.equal(echoProxied, 'echo:ping', 'POST body forwarded to dev server');
    const hmrMsg = await new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/`, 'vite-hmr', { headers: { Origin: base } });
      const t = setTimeout(() => reject(new Error('HMR websocket tunnel timeout')), 4000);
      ws.on('message', (m) => {
        clearTimeout(t);
        ws.close();
        resolve(m.toString());
      });
      ws.on('error', reject);
    });
    assert.equal(hmrMsg, 'hmr-hello', 'HMR websocket tunneled to dev server');

    // Opening static B through MCP without devUrl must clear A's live dev URL.
    // Regression: the switch used to omit devUrl, so the studio kept proxying A
    // while its root and feedback queue said B.
    const opened = await callTool(30, 'vibestudio_open', { projectDir: staticRoot, port });
    assert.ok(textOf(opened).includes(`VibeStudio switched to ${staticRoot}`), 'MCP reports the switch to static B');
    const afterSwitch = await (await fetch(`${base}/api/project`)).json();
    assert.equal(afterSwitch.project.rootDir, staticRoot, 'Studio root moved to static B');
    assert.equal(afterSwitch.project.devUrl, undefined, 'Omitting devUrl clears the previous live dev URL');
    const staticPreview = await (await fetch(`${base}/preview/`)).text();
    assert.ok(staticPreview.includes('STATIC B'), 'Preview serves static B');
    assert.ok(!staticPreview.includes('src="/proxy/src/main.js"'), 'Preview no longer shows the live dev page');
    const proxyAfter = await fetch(`${base}/proxy/`);
    assert.equal(proxyAfter.status, 400, 'Proxy is disabled after switching to a static project');
    assert.ok((await proxyAfter.text()).includes('No live dev URL configured'), 'Proxy no longer reaches A');
  } finally {
    devWss.close();
    devServer.close();
    fs.rmSync(staticRoot, { recursive: true, force: true });
  }

  // ---- Agent activity log ----
  const json = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const getLog = async () => (await (await fetch(`${base}/api/agent/activity`)).json()).log;
  const waitForLog = async (match) => {
    for (let i = 0; i < 30; i++) {
      const log = await getLog();
      const hit = log.find(match);
      if (hit) return hit;
      await new Promise((r) => setTimeout(r, 100));
    }
    return null;
  };

  // The studio still points at static B, whose folder was deleted above: a tool call must not recreate it.
  await callTool(31, 'vibestudio_status', {});
  assert.ok(await waitForLog((e) => e.tool === 'vibestudio_status'), 'Activity is reported for a project that is gone');
  assert.equal(fs.existsSync(staticRoot), false, 'Logging activity never recreates a deleted project folder');

  const back = await fetch(`${base}/api/project/switch`, json({ rootDir: tmpRoot }));
  assert.equal(back.status, 200, 'Studio switches back to the test project');

  await callTool(32, 'vibestudio_status', {});
  const first = await waitForLog((e) => e.tool === 'vibestudio_status');
  assert.ok(first, 'MCP tool call is reported as agent activity');
  assert.match(first.id, /^act_/, 'Log entry has an id');
  assert.equal(first.count, 1, 'A first call counts once');
  assert.ok(!Number.isNaN(Date.parse(first.at)), 'Log entry has a timestamp');
  assert.ok(fs.existsSync(path.join(tmpRoot, '.vibestudio', 'agent-log.json')), 'The log is saved in the project');
  await callTool(33, 'vibestudio_status', {});
  const merged = await waitForLog((e) => e.id === first.id && e.count === 2);
  assert.ok(merged, 'A repeated call raises the count of its entry instead of adding a line');

  await callTool(34, 'vibestudio_get_feedback_detail', { id: fbCreated.packet.id });
  const detail = await waitForLog((e) => e.tool === 'vibestudio_get_feedback_detail');
  assert.equal(detail?.feedbackId, fbCreated.packet.id, 'A call about a note links to the note');
  assert.equal(detail?.target, fbCreated.packet.title, 'A call about a note names the note');

  const badTool = await fetch(`${base}/api/agent/activity`, json({ tool: 'rm -rf', client: 'x' }));
  assert.equal(badTool.status, 400, 'Activity endpoint refuses names that are not VibeStudio tools');
  const named = await fetch(
    `${base}/api/agent/activity`,
    json({
      tool: 'vibestudio_get_feedback',
      client: '<img src=x onerror=alert(1)>Claude Code',
      target: '<script>alert(1)</script>Hero title',
      feedbackId: '../../etc/passwd',
    }),
  );
  assert.equal(named.status, 200, 'Activity endpoint accepts a VibeStudio tool');
  const latest = (await (await fetch(`${base}/api/agent/activity`)).json()).activity;
  assert.ok(!/[<>=()]/.test(latest.client), 'Agent name is stripped of markup characters');
  assert.ok(!/[<>]/.test(latest.target), 'Target is stripped of markup characters');
  assert.equal(latest.feedbackId, undefined, 'A feedback id that is not a note id is dropped');
  await fetch(`${base}/api/agent/activity`, json({ tool: 'vibestudio_get_timeline', client: '<>()' }));
  await fetch(`${base}/api/agent/activity`, json({ tool: 'vibestudio_get_timeline' }));
  const blank = (await getLog())[0];
  assert.equal(blank.client, undefined, 'An agent name with nothing left after cleaning counts as unknown');
  assert.equal(blank.count, 2, 'An unknown agent and a cleaned-away name fold into one line');

  // ---- Before/after review ----
  const PNG =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  const shotNote = (
    await (
      await fetch(
        `${base}/api/feedback`,
        json({
          workspace: 'web',
          category: 'layout',
          severity: 'medium',
          title: 'Review flow check',
          note: 'Button overlaps the heading.',
          viewport: { width: 390, height: 844, preset: 'Phone' },
          screenshotDataUrl: PNG,
          beforeDataUrl: PNG,
        }),
      )
    ).json()
  ).packet;
  assert.ok(shotNote.beforeShotUrl, 'A clean before shot is saved with the note');
  assert.equal((await fetch(`${base}${shotNote.beforeShotUrl}`)).status, 200, 'The before shot is served');

  const afterUrl = `${base}/api/feedback/${shotNote.id}/after`;
  assert.equal(
    (await fetch(afterUrl, json({ dataUrl: 'data:text/html;base64,PGgxPg==', viewport: { width: 390, height: 844 } }))).status,
    400,
    'An after shot that is not an image is refused',
  );
  assert.equal(
    (await fetch(afterUrl, json({ dataUrl: PNG, viewport: { width: -1, height: 844 } }))).status,
    400,
    'An after shot without a real viewport is refused',
  );
  assert.equal(
    (await fetch(`${base}/api/feedback/fb_missing/after`, json({ dataUrl: PNG, viewport: { width: 1, height: 1 } }))).status,
    404,
    'An after shot for an unknown note is a 404',
  );
  const after1 = (await (await fetch(afterUrl, json({ dataUrl: PNG, viewport: { width: 390, height: 844, preset: 'Phone' } }))).json()).packet;
  assert.equal(after1.afterShot.viewport.width, 390, 'The after shot keeps its viewport');
  assert.equal((await fetch(`${base}${after1.afterShot.url}`)).status, 200, 'The after shot is served');
  const after2 = (await (await fetch(afterUrl, json({ dataUrl: PNG, viewport: { width: 390, height: 844, preset: 'Phone' } }))).json()).packet;
  assert.notEqual(after2.afterShot.url, after1.afterShot.url, 'A retake gets a new file name');
  assert.equal((await fetch(`${base}${after1.afterShot.url}`)).status, 404, 'A retake removes the older after shot');

  const reviewUrl = `${base}/api/feedback/${shotNote.id}/review`;
  assert.equal((await fetch(reviewUrl, json({ verdict: 'maybe' }))).status, 400, 'An unknown verdict is refused');
  assert.equal((await fetch(reviewUrl, json({ verdict: 'reopened', note: '  ' }))).status, 400, 'Reopening needs a reason');
  const approved = (await (await fetch(reviewUrl, json({ verdict: 'approved' }))).json()).packet;
  assert.equal(approved.review.verdict, 'approved', 'A fix can be approved');
  const reopened = (await (await fetch(reviewUrl, json({ verdict: 'reopened', note: 'Still overlaps on phones.' }))).json()).packet;
  assert.equal(reopened.status, 'open', 'Reopening sends the note back to open');
  assert.ok(reopened.note.includes('Reopened after review: Still overlaps on phones.'), 'The reason is added to the note');
  assert.ok(reopened.agentPrompt.includes('Still overlaps on phones.'), 'The reason reaches the agent brief');
  const fixedAgain = (
    await (
      await fetch(`${base}/api/feedback/${shotNote.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'resolved', summary: 'Moved the button below the heading.', resolvedBy: 'Claude Code' }),
      })
    ).json()
  ).packet;
  assert.equal(fixedAgain.review, undefined, 'A new fix clears the old verdict so it is reviewed again');

  const shotUrls = [fixedAgain.screenshotUrl, fixedAgain.beforeShotUrl, fixedAgain.afterShot.url];
  assert.equal((await fetch(`${base}/api/feedback/${shotNote.id}`, { method: 'DELETE' })).status, 200);
  for (const u of shotUrls) {
    assert.equal((await fetch(`${base}${u}`)).status, 404, `Deleting a note removes its captures (${u.split('/').pop()})`);
  }

  // Clearing the log empties it for the studio and the file.
  assert.equal((await fetch(`${base}/api/agent/activity`, { method: 'DELETE' })).status, 200);
  assert.deepEqual(await getLog(), [], 'The activity log can be cleared');

  mcp.kill();
  srv.kill();
  console.log('ALL E2E CHECKS PASSED:', {
    mcpTools: toolNames.length,
    syncedFiles: syncRes.result.filesModified,
    edlSynced: tlSync.result.filesModified,
    feedbackId: fbCreated.packet.id,
  });
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
