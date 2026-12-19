// Fake Vigie agent: serves the interface with made-up data (data.js), nothing to install.
// Usage: node tools/preview/server.js [port] [--login] [--fr]
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const french = process.argv.includes('--fr');
// The French interface only has the files that contain text: the others come from wwwroot.
const roots = (french ? ['wwwroot-fr', 'wwwroot'] : ['wwwroot']).map(d => path.join(__dirname, '..', '..', d));
const port = Number(process.argv.slice(2).find(a => /^\d+$/.test(a)) || 9601);
const loginMode = process.argv.includes('--login');
const demo = require('./data.js')(french ? require('./fr.json') : null);

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/stream') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(': ok\n\n');
    let step = 0;
    const timer = setInterval(() => res.write(`event: tick\ndata: ${demo.tick(++step)}\n\n`), 2000);
    req.on('close', () => clearInterval(timer));
    return;
  }
  if (url.pathname.startsWith('/api/')) {
    const answer = loginMode && url.pathname === '/api/me' ? { status: 401, body: '{"error":"not logged in"}' } : demo.answer(req.method, url.pathname, url.searchParams);
    res.writeHead(answer.status, { 'Content-Type': 'application/json' });
    return res.end(answer.body);
  }
  const file = roots.map(r => [r, path.join(r, url.pathname === '/' ? 'index.html' : url.pathname)]).find(([r, f]) => f.startsWith(r + path.sep) && fs.existsSync(f))?.[1];
  if (!file) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`Vigie demo: http://127.0.0.1:${port}`));
