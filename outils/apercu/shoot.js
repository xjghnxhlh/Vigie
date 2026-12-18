// Captures d'écran via Edge headless (profil isolé) + collecte des erreurs JS.
// Usage: node shoot.js <outDir> <baseUrl> <pages comma sep> [width=1440] [prefix=shot] [debugPort=9333]
'use strict';
const { spawn, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const [outDir, baseUrl, pagesArg, widthArg, prefixArg, portArg] = process.argv.slice(2);
const width = Number(widthArg || 1440), prefix = prefixArg || 'shot', port = Number(portArg || 9333);
const pages = pagesArg.split(',');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const profile = path.join(outDir, '_profile_' + port);
fs.mkdirSync(outDir, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJson = url => new Promise((res, rej) => http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej));

(async () => {
  const child = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`,
    '--no-first-run', ...(process.env.INSECURE ? ['--ignore-certificate-errors'] : []), '--no-default-browser-check', '--disable-extensions', '--force-device-scale-factor=1', 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 50; i++) { try { targets = await getJson(`http://127.0.0.1:${port}/json/list`); if (targets.length) break; } catch { } await sleep(200); }
  const target = targets.find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pending = new Map(); const errors = [];
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errors.push(m.params.type.toUpperCase() + ' ' + m.params.args.map(a => a.value ?? a.description).join(' '));
  });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable'); await send('Page.enable');

  try {
    const SNIPPETS = {
      palette: "openPalette(); const i = document.querySelector('.palette input'); i.value = 'sec'; i.dispatchEvent(new Event('input'))",
      palette0: "openPalette()",
      collapsed: "setCollapsed(true)",
      themes: "openThemes()",
      'ts-clair': "setTheme('clair')", 'ts-sombre': "setTheme('sombre')", 'ts-graphite': "setTheme('graphite')", 'ts-marine': "setTheme('marine')",
      confirm: "confirmBox('Redémarrer MySQL ?', 'Les sites perdront leur base de données pendant quelques secondes.', 'Redémarrer')",
      toasts: "toast('Apache redémarré avec succès.'); toast('Disque presque plein : C: rempli à 97 % (24 Go libres).', 'warn-toast'); toast('MySQL injoignable : connexion refusée.', 'error-toast')",
      ban: "banDialog('185.220.101.4')",
      hover: "(() => { const s = document.querySelector('.chart svg'); const r = s.getBoundingClientRect(); s.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + r.width * .55, clientY: r.top + 60, bubbles: true })); })()"
    };
    for (const spec of pages) {
      const [p, snip] = spec.split('~');
      errors.length = 0;
      await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
      await send('Page.navigate', { url: 'about:blank' }); await sleep(150);
      await send('Page.navigate', { url: `${baseUrl}#${p}` });
      await sleep(3200);
      if (snip) { await send('Runtime.evaluate', { expression: SNIPPETS[snip] }); await sleep(900); }
      const h = (await send('Runtime.evaluate', { expression: 'Math.min(4200, Math.max(900, document.documentElement.scrollHeight, document.body.scrollHeight))', returnByValue: true })).result.result.value;
      await send('Emulation.setDeviceMetricsOverride', { width, height: h, deviceScaleFactor: 1, mobile: false });
      await sleep(900);
      const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
      const file = path.join(outDir, `${prefix}-${p}${snip ? '-' + snip : ''}.png`);
      fs.writeFileSync(file, Buffer.from(shot.result.data, 'base64'));
      console.log(`${spec}: ${file} (${width}x${h})` + (errors.length ? `\n   JS: ${[...new Set(errors)].slice(0, 6).join('\n   JS: ')}` : ''));
    }
  } finally {
    try { await send('Browser.close'); } catch { }
    await sleep(500);
    try { execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' }); } catch { }
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
