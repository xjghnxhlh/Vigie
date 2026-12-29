// Opens the interface in headless Edge, then takes the pictures of the README and the website, or checks every page.
// Uses the demo server, or another address with --base.
// Usage: node tools/preview/screenshots.js [outDir] [--fr] [--only name,name] [--port 9611]
//        node tools/preview/screenshots.js --share [--fr]   the picture shown when the website is shared
//        node tools/preview/screenshots.js --film framesDir [--fr]   then python tools/preview/film.py framesDir film.gif
//        node tools/preview/screenshots.js --check [--fr] [--base http://127.0.0.1:9602/Vigie/demo/]
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const elsewhere = option('--base'), only = option('--only')?.split(','), port = option('--port') || '9601'; // server.js reads the port too
const base = elsewhere || 'http://127.0.0.1:' + port;
const check = args.includes('--check'), film = args.includes('--film'), share = args.includes('--share'), lang = args.includes('--fr') ? 'fr' : 'en';
const outDir = path.resolve(args.find(a => !a.startsWith('--')) || (lang === 'fr' ? 'assets/fr' : 'assets'));
const BROWSER = process.env.BROWSER_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

// The horizon shows the last 24 hours: pictures are always taken at 9:40 pm, so that they show a whole day.
const evening = new Date(); evening.setHours(21, 40, 0, 0);
const shift = check ? 0 : evening - Date.now();
const moveClock = by => { const Real = Date; globalThis.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(Real.now() + by); } static now() { return Real.now() + by; } }; };
if (shift) moveClock(shift);

const PAGES = ['overview', 'orders', 'sites', 'traffic', 'files', 'backups', 'mysql', 'machine', 'xampp', 'services', 'processes', 'cleanup', 'security', 'audit', 'lan', 'connections', 'journal', 'alerts', 'history', 'events', 'settings', 'console'];
const PALETTE = word => `openPalette(); setTimeout(() => { const i = document.querySelector('.palette input'); i.value = '${word}'; i.dispatchEvent(new Event('input')); }, 300)`;
const SHOTS = [
  { file: 'home-day', page: 'overview', theme: 'jour' }, { file: 'home-dusk', page: 'overview', theme: 'crepuscule' }, { file: 'home-night', page: 'overview', theme: 'nuit' },
  { file: 'fix-all', page: 'overview', theme: 'jour', run: 'fixAll()' }, { file: 'orders', page: 'orders', theme: 'jour', run: "document.querySelector('.page-orders .btn.primary').click(); setTimeout(() => scrollTo(0, 0), 200)" }, { file: 'sites', page: 'sites', theme: 'jour' },
  { file: 'why', page: 'sites', theme: 'jour', run: "whySite(state.page && { url: 'https://blog.example.net/', host: 'blog.example.net', state: 'error' })" },
  { file: 'security', page: 'security', theme: 'nuit' }, { file: 'audit', page: 'audit', theme: 'jour' }, { file: 'cleanup', page: 'cleanup', theme: 'crepuscule', run: "document.querySelector('.treemap').scrollIntoView({ block: 'center' })" }, { file: 'backups', page: 'backups', theme: 'jour' }, { file: 'journal', page: 'journal', theme: 'jour' },
  { file: 'traffic', page: 'traffic', theme: 'nuit' }, { file: 'ask', page: 'overview', theme: 'nuit', run: PALETTE('site') }, { file: 'signin', page: 'overview', theme: 'nuit', run: 'showLogin()' }
];

if (!elsewhere) require('./server.js');

const real = () => performance.now(), sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(what, test) {
  for (const end = real() + 20000; real() < end; await sleep(100)) { const value = await test(); if (value) return value; }
  throw new Error('timed out waiting for ' + what);
}

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'vigie-shots-'));
  const browser = spawn(BROWSER, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    // Cached pages would keep their live stream open and use up the 6 connections allowed per host.
    '--disable-features=BackForwardCache', '--lang=en-US', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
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
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('vigie-lang', '${lang}'); } catch { }${shift ? `(${moveClock})(${shift});` : ''}` });
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: check ? 1 : 1.5, mobile: false });

    async function open(page, theme) {
      errors = [];
      await send('Page.navigate', { url: 'about:blank' });
      await send('Page.navigate', { url: base });
      await until('the app', () => evaluate("document.readyState === 'complete' && !!document.querySelector('#nav a')"));
      await evaluate(`setTheme('${theme}'); location.hash = '#${page}'`);
      await until('page ' + page, () => evaluate(`state.key === '${page}' && document.title.startsWith(Pages['${page}'].title) && !document.querySelector('#page .wait') && document.querySelector('#page').innerText.trim().length > 20`));
      await sleep(check ? 400 : 2500); // let the charts and transitions settle
    }

    const capture = async (format = 'webp', quality = 90) => Buffer.from((await send('Page.captureScreenshot', format === 'webp' ? { format, quality } : { format })).data, 'base64');
    if (film) await require('./film.js')({ open, evaluate, capture, sleep, outDir });
    else if (share) {
      await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
      await send('Page.navigate', { url: require('url').pathToFileURL(path.join(__dirname, '..', 'site', 'share.html')).href + (lang === 'fr' ? '?fr' : '') });
      await until('the picture', () => evaluate("document.readyState === 'complete' && document.querySelector('.sky img').naturalWidth > 0"));
      await capture();
      const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
      fs.writeFileSync(path.join(__dirname, '..', '..', 'site', 'img', `share-${lang}.jpg`), Buffer.from(data, 'base64'));
    } else if (check) {
      for (const page of PAGES.filter(x => !only || only.includes(x))) {
        await open(page, 'jour');
        const problem = await evaluate("[...document.querySelectorAll('.toast[data-level=crit], #page .note.crit')].map(t => t.innerText).join(' | ')");
        if (problem) errors.push(problem);
        const wide = await evaluate('document.documentElement.scrollWidth - innerWidth');
        if (wide > 0) errors.push(`wider than the window by ${wide} px`);
        failed ||= errors.length > 0;
        console.log(`${errors.length ? 'FAIL' : 'ok  '} ${page}${errors.map(e => '\n       ' + e).join('')}`);
      }
    } else {
      fs.mkdirSync(outDir, { recursive: true });
      for (const shot of SHOTS.filter(x => !only || only.includes(x.file))) {
        await open(shot.page, shot.theme);
        if (shot.run) { await evaluate(shot.run + '; 0'); await sleep(1200); }
        await capture(); // the first capture after a window opens can be incomplete
        fs.writeFileSync(path.join(outDir, shot.file + '.webp'), await capture());
        failed ||= errors.length > 0;
        console.log(`${shot.file}.webp${errors.map(e => '\n       ' + e).join('')}`);
      }
    }
    send('Browser.close');
  } catch (e) { failed = true; console.error(e.message); browser.kill(); }
  await Promise.race([closed, sleep(5000)]);
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the browser may still hold a lock */ }
  process.exit(failed ? 1 : 0);
})();
