// Playtest + screenshot harness for Letterfall (dev only, never shipped in game/).
// Serves game/ on localhost, drives chrome-headless-shell over CDP.
//   node tools/harness.mjs shot <name> screenshots/<n>-<name>.jpg
//   node tools/harness.mjs playtest
//   node tools/harness.mjs selftest
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME = path.join(ROOT, 'game');
const SHOTS = path.join(ROOT, 'screenshots');
const CHROME = '/home/hatch/workspace/makefun/browsers/chrome-headless-shell-linux64/chrome-headless-shell';
const PORT = 8932;
const CDP_PORT = 9334;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

function serve() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let p = decodeURIComponent(url.pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(GAME, path.normalize(p));
    if (!file.startsWith(GAME)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('nf'); return; }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  }).listen(PORT, '127.0.0.1');
}
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function cdpConnect() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch (e) { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('CDP did not come up');
}
function wsCall(ws, method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++wsCall.id;
    wsCall.pending[id] = { resolve, reject };
    ws.send(JSON.stringify({ id, method, params }));
  });
}
wsCall.id = 0;
wsCall.pending = {};

async function main() {
  const mode = process.argv[2];
  const server = serve();
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    `--remote-debugging-port=${CDP_PORT}`, '--window-size=1280,800', 'about:blank',
  ], { stdio: 'ignore' });
  let ws;
  try {
    const url = await cdpConnect();
    ws = new WebSocket(url);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const requests = [];
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === 'Network.requestWillBeSent') requests.push(msg.params.request.url);
      if (msg.id && wsCall.pending[msg.id]) {
        const p = wsCall.pending[msg.id];
        delete wsCall.pending[msg.id];
        msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
      }
    };
    await wsCall(ws, 'Page.enable');
    await wsCall(ws, 'Runtime.enable');
    await wsCall(ws, 'Network.enable');
    await wsCall(ws, 'Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    const evalJs = async (expr) => {
      const r = await wsCall(ws, 'Runtime.evaluate', { expression: expr, returnByValue: true });
      return r.result ? r.result.value : undefined;
    };
    const key = async (code, keyName) => {
      await wsCall(ws, 'Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyName });
      await wsCall(ws, 'Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyName });
    };
    const shot = async (out) => {
      const s = await wsCall(ws, 'Page.captureScreenshot', { format: 'jpeg', quality: 88 });
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, Buffer.from(s.data, 'base64'));
      console.log('WROTE', out, fs.statSync(out).size, 'bytes');
    };

    if (mode === 'shot') {
      const scene = process.argv[3];
      const out = process.argv[4];
      await wsCall(ws, 'Page.navigate', { url: `http://127.0.0.1:${PORT}/?shot=${scene}&seed=7` });
      let ready = false;
      for (let i = 0; i < 60; i++) {
        await sleep(500);
        if (await evalJs('window.__shotReady === true')) { ready = true; break; }
      }
      if (!ready) throw new Error('shot never became ready: ' + scene);
      await sleep(600);
      console.log('GAME', await evalJs('JSON.stringify(window.__game())'));
      console.log('ERRORS', await evalJs('JSON.stringify(window.__errors)'));
      await shot(out);
      console.log('REQUESTS', JSON.stringify(requests));
    } else if (mode === 'playtest') {
      // Real keyboard playtest: start, catch a full word by typing, click a tile, check scoring.
      await wsCall(ws, 'Page.navigate', { url: `http://127.0.0.1:${PORT}/?seed=7` });
      await sleep(1200);
      console.log('TITLE', await evalJs('JSON.stringify(window.__game())'));
      await key('Enter', 'Enter');
      await sleep(800);
      console.log('STARTED', await evalJs('JSON.stringify(window.__game())'));
      const t0 = Date.now();
      let lastWord = '';
      while (Date.now() - t0 < 60000) {
        const g = JSON.parse(await evalJs('JSON.stringify(window.__game())'));
        if (g.state === 'worddone') {
          console.log('WORD DONE', JSON.stringify(g));
          await sleep(1800);
          continue;
        }
        if (g.state !== 'playing') break;
        if (g.word !== lastWord) { lastWord = g.word; console.log('NEW WORD', g.word, 'score', g.score); }
        // wait until the needed letter is falling, then type it
        if (g.next && g.tiles.some((t) => t.startsWith(g.next + '@'))) {
          await key('Key' + g.next, g.next.toLowerCase());
          await sleep(150);
        } else {
          await sleep(300);
        }
        const g2 = JSON.parse(await evalJs('JSON.stringify(window.__game())'));
        if (g2.wordIdx >= 2) break;
      }
      console.log('FINAL', await evalJs('JSON.stringify(window.__game())'));
      console.log('ERRORS', await evalJs('JSON.stringify(window.__errors)'));
      console.log('REQUESTS', JSON.stringify(requests));
      await shot('/tmp/letterfall-playtest.jpg');
    } else if (mode === 'selftest') {
      await wsCall(ws, 'Page.navigate', { url: `http://127.0.0.1:${PORT}/?seed=7&selftest=1` });
      let done = false;
      for (let i = 0; i < 120; i++) {
        await sleep(500);
        if (await evalJs('window.__selftest && window.__selftest.done')) { done = true; break; }
      }
      console.log('SELFTEST', await evalJs('JSON.stringify(window.__selftest)'));
      console.log('REQUESTS', JSON.stringify(requests));
      if (!done) throw new Error('selftest did not finish');
    } else {
      throw new Error('unknown mode: ' + mode);
    }
  } finally {
    if (ws) ws.close();
    chrome.kill();
    server.close();
  }
}
main().catch((e) => { console.error('HARNESS FAIL:', e.message); process.exit(1); });
