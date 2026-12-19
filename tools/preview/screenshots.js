// Opens the interface in headless Edge, then takes screenshots or checks every page for JavaScript errors.
// Uses the demo server, or a running agent with --base.
// Usage: node tools/preview/screenshots.js [outDir] [--fr]
//        node tools/preview/screenshots.js --check [--fr] [--base https://127.0.0.1:9443 --cookie name=value]
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const agent = option('--base'), cookie = option('--cookie');
const base = agent || 'http://127.0.0.1:9601';
const check = args.includes('--check');
const outDir = path.resolve(args.find(a => !a.startsWith('--')) || (args.includes('--fr') ? 'assets/fr' : 'assets'));
const BROWSER = process.env.BROWSER_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const PAGES = ['overview', 'traffic', 'connections', 'processes', 'security', 'audit', 'xampp', 'services', 'sites', 'lan', 'files', 'backups', 'mysql', 'events', 'alerts', 'history', 'console', 'settings'];
const SHOTS = [
  { file: 'overview-light', page: 'overview', theme: 'light' },
  { file: 'overview-dark', page: 'overview', theme: 'dark' },
  { file: 'overview-graphite', page: 'overview', theme: 'graphite' },
  { file: 'overview-navy', page: 'overview', theme: 'navy' },
  { file: 'traffic', page: 'traffic', theme: 'dark' },
  { file: 'security', page: 'security', theme: 'dark' },
  { file: 'audit', page: 'audit', theme: 'light' },
  { file: 'sites', page: 'sites', theme: 'light' },
  { file: 'command-palette', page: 'overview', theme: 'dark', run: "openPalette(); const i = document.querySelector('.palette input'); i.value = 's'; i.dispatchEvent(new Event('input'));" }
];

if (!agent) require('./server.js');

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(what, test) {
  for (const end = Date.now() + 20000; Date.now() < end; await sleep(100)) { const value = await test(); if (value) return value; }
  throw new Error('timed out waiting for ' + what);
}

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'vigie-shots-'));
  const browser = spawn(BROWSER, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    // Cached pages would keep their live stream open and use up the 6 connections allowed per host.
    '--disable-features=BackForwardCache', '--lang=en-US', '--remote-debugging-port=0', `--user-data-dir=${profile}`, ...(base.startsWith('https') ? ['--ignore-certificate-errors'] : []), 'about:blank'], { stdio: 'ignore' });
  const closed = new Promise(r => browser.on('exit', r));
  let failed = false;
  try {
    const portFile = path.join(profile, 'DevToolsActivePort');
    const port = await until('the browser', () => fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').split('\n')[0]);
    const target = await until('a tab', async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'));
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise(r => socket.addEventListener('open', r));
    let id = 0, errors = [];
    const pending = new Map();
    socket.addEventListener('message', event => {
      const m = JSON.parse(event.data);
      if (pending.has(m.id)) { pending.get(m.id)(m.result || {}); pending.delete(m.id); }
      else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    });
    const send = (method, params = {}) => new Promise(r => { pending.set(++id, r); socket.send(JSON.stringify({ id, method, params })); });
    const evaluate = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.value;
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: check ? 1 : 1.5, mobile: false });
    if (cookie) { const [name, value] = cookie.split(/=(.*)/s); await send('Network.setCookie', { url: base, name, value, path: '/', secure: true, httpOnly: true, sameSite: 'Strict' }); }

    async function open(page, theme) {
      errors = [];
      await send('Page.navigate', { url: 'about:blank' });
      await send('Page.navigate', { url: base });
      await until('the app', () => evaluate("document.readyState === 'complete' && !!document.querySelector('#nav a')"));
      await evaluate(`localStorage.setItem('vigie-theme', '${theme}'); applyTheme(); location.hash = '#${page}'`);
      await until('page ' + page, () => evaluate(`location.hash === '#${page}' && document.querySelector('#title').textContent === Pages['${page}'].title && document.querySelector('#page').innerText.trim().length > 20`));
      await sleep(check ? 400 : 2500); // let the charts and transitions settle
    }

    if (check) {
      for (const page of PAGES) {
        await open(page, 'light');
        const problem = await evaluate("[...document.querySelectorAll('.toast.error-toast')].map(t => t.innerText).join(' | ') || [...document.querySelectorAll('#page h2, #page h3')].filter(t => ['Error', 'Erreur'].includes(t.textContent)).map(t => t.parentElement.innerText).join(' | ')");
        if (problem) errors.push(problem);
        failed ||= errors.length > 0;
        console.log(`${errors.length ? 'FAIL' : 'ok  '} ${page}${errors.map(e => '\n       ' + e).join('')}`);
      }
    } else {
      fs.mkdirSync(outDir, { recursive: true });
      for (const shot of SHOTS) {
        await open(shot.page, shot.theme);
        if (shot.run) { await evaluate(shot.run); await sleep(500); }
        await send('Page.captureScreenshot', { format: 'png' }); // the first capture after an overlay opens can be incomplete
        const { data } = await send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(outDir, shot.file + '.png'), Buffer.from(data, 'base64'));
        failed ||= errors.length > 0;
        console.log(`${shot.file}.png${errors.map(e => '\n       ' + e).join('')}`);
      }
    }
    send('Browser.close');
  } catch (e) { failed = true; console.error(e.message); browser.kill(); }
  await Promise.race([closed, sleep(5000)]);
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the browser may still hold a lock */ }
  process.exit(failed ? 1 : 0);
})();
