// Demo server: the interface of wwwroot/ with the made-up server of data.js. Nothing to install.
// Usage: node tools/preview/server.js [port] [--login]
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const createDemo = require('./data.js');

const root = path.join(__dirname, '..', '..', 'wwwroot');
const port = Number(process.argv.slice(2).find(a => /^\d+$/.test(a)) || 9601);
let signedIn = !process.argv.includes('--login');
// One made-up server per language: the interface says which one it wants.
const demos = {};
const demoFor = lang => demos[lang] ??= createDemo(lang);
let last = 'en';

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/stream') {
    const demo = demoFor(last);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(': ok\n\n');
    let step = 0;
    const timer = setInterval(() => { for (const [type, data] of demo.live(++step)) res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`); }, 2000);
    req.on('close', () => clearInterval(timer));
    return;
  }
  if (url.pathname.startsWith('/api/')) {
    if (req.headers['x-vigie-lang']) last = req.headers['x-vigie-lang'] === 'fr' ? 'fr' : 'en';
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      if (url.pathname === '/api/login') signedIn = true;
      if (url.pathname === '/api/logout') signedIn = false;
      const json = /json/.test(req.headers['content-type']) ? JSON.parse(Buffer.concat(chunks).toString() || '{}') : {};
      const { status, body, wait } = signedIn || url.pathname === '/api/health' ? demoFor(last).answer(req.method, url.pathname, url.searchParams, json) : { status: 401, body: '{"error":"not signed in"}', wait: 0 };
      setTimeout(() => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(body); }, wait);
    });
    return;
  }
  const file = path.join(root, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`Vigie demo: http://127.0.0.1:${port}`));
