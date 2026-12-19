// Fake Vigie agent: serves the interface with made-up data, nothing to install.
// Usage: node tools/preview/server.js [port] [--login] [--fr]
// Names, addresses and MACs all come from the ranges reserved for documentation (RFC 2606, 5737, 7042).
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const french = process.argv.includes('--fr');
// The French interface only has the files that contain text: the others come from wwwroot.
const roots = (french ? ['wwwroot-fr', 'wwwroot'] : ['wwwroot']).map(d => path.join(__dirname, '..', '..', d));
const port = Number(process.argv.slice(2).find(a => /^\d+$/.test(a)) || 9601);
const loginMode = process.argv.includes('--login');
const VERSION = '1.2.0';

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let now = Date.now(); // refreshed on every request
const MIN = 60000;

const wave = (i, n, base, amp, noise) => Math.max(0, base + amp * Math.sin(i / n * Math.PI * 4) + amp * 0.4 * Math.sin(i / n * Math.PI * 13) + (rnd() - 0.5) * noise);
function sampleAt(i, total, t) {
  return {
    t,
    cpu: Math.min(100, Math.round(wave(i, total, 34, 20, 12) * 10) / 10),
    ram: Math.min(100, Math.round(wave(i, total, 61, 6, 2) * 10) / 10),
    in: Math.round(wave(i, total, 380e3, 300e3, 160e3) * (i % 97 === 0 ? 4 : 1)),
    out: Math.round(wave(i, total, 1.1e6, 800e3, 400e3)),
    rps: Math.round(wave(i, total, 6, 5, 3) * 100) / 100
  };
}
function history(range) {
  const n = range === '10m' ? 300 : range === '1h' ? 360 : 288;
  const step = range === '10m' ? 2000 : range === '1h' ? 10000 : 300000;
  return Array.from({ length: n }, (_, i) => sampleAt(i, n, now - (n - 1 - i) * step));
}

const GB = 1024 ** 3;
const overview = () => ({
  attacks: 47, loginFailures: 12, bans: 5, lockdown: false,
  sample: sampleAt(5, 10, Date.now()),
  totalMemory: 16 * GB, freeMemory: 6.1 * GB, established: 38, uptime: 9 * 86400 + 4 * 3600, processCount: 214, cores: 8,
  components: [
    { id: 'apache', name: 'Apache', installed: true, running: true, mode: 'service', memory: 182e6, started: Date.now() - 3 * 86400000, watched: true, service: true },
    { id: 'mysql', name: 'MySQL', installed: true, running: true, mode: 'service', memory: 421e6, started: Date.now() - 3 * 86400000, watched: true, service: true }
  ],
  sites: [
    { url: 'https://example.com/', state: 'online', certDays: 62 },
    { url: 'https://shop.example.com/', state: 'online', certDays: 9 },
    { url: 'http://192.168.1.10/', state: 'protected', certDays: null },
    { url: 'https://old-blog.example.net/', state: 'error', certDays: -3 }
  ],
  disks: [{ name: 'C:\\', total: 476 * GB, free: 24 * GB }, { name: 'D:\\', total: 931 * GB, free: 612 * GB }],
  alerts: alerts(),
  interfaces: [{ name: 'Ethernet', address: '192.168.1.10', speed: 1e9, rateIn: 412e3, rateOut: 1.3e6, totalIn: 83 * GB, totalOut: 212 * GB }]
});
function alerts() {
  return [
    { time: now - 4 * MIN, severity: 'warning', title: 'Disk almost full', message: 'C:\\ is 95% full (24 GB free).' },
    { time: now - 47 * MIN, severity: 'critical', title: 'Attack detected', message: '203.0.113.42 tried 40 passwords on wp-login.php — banned for 24h.' },
    { time: now - 3 * 3600000, severity: 'info', title: 'Backup completed', message: 'vigie-20261218-030000.zip (1.4 GB).' },
    { time: now - 9 * 3600000, severity: 'warning', title: 'Certificate expiring soon', message: 'shop.example.com: 9 days left.' }
  ];
}
const IPS = ['203.0.113.42', '198.51.100.17', '192.0.2.201', '203.0.113.77', '198.51.100.23', '192.0.2.10', '192.0.2.11'];
const PATHS = ['/wp-login.php', '/.env', '/phpmyadmin/index.php', '/', '/shop/cart', '/api/products?page=2', '/admin', '/css/site.css', '/images/logo.png', '/contact'];
const AGENTS = ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0', 'Googlebot/2.1 (+http://www.google.com/bot.html)', 'python-requests/2.31.0', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5) Safari/604.1', 'curl/8.4.0', 'zgrab/0.x'];
const accessRows = (n) => Array.from({ length: n }, (_, i) => {
  const p = PATHS[Math.floor(rnd() * PATHS.length)], threat = /wp-login|\.env|phpmyadmin|admin/.test(p) && rnd() > .3;
  const status = threat ? [401, 403, 404][Math.floor(rnd() * 3)] : rnd() > .93 ? 500 : rnd() > .85 ? 404 : rnd() > .8 ? 301 : 200;
  return { time: now - i * 7000, ip: IPS[Math.floor(rnd() * IPS.length)], status, method: rnd() > .8 ? 'POST' : 'GET', path: p, bytes: Math.floor(rnd() * 90000), agent: AGENTS[Math.floor(rnd() * AGENTS.length)], threat: threat ? ['Sensitive file probing', 'Request flood', 'Admin panel probing'][Math.floor(rnd() * 3)] : null };
});
const rank = (keys, base) => keys.map((k, i) => ({ key: k, count: Math.round(base / (i + 1) * (0.8 + rnd() * .4)), errors: Math.round(base / (i + 1) / (6 + i * 3)) }));
const webStats = () => ({
  total: 18432, visitors: 1284, bytes: 2.7 * GB, clientError: 612, serverError: 14,
  timeline: Array.from({ length: 48 }, (_, i) => ({ t: now - (47 - i) * 75000, ok: Math.round(wave(i, 48, 260, 120, 60)), redirect: Math.round(wave(i, 48, 40, 20, 12)), clientError: Math.round(wave(i, 48, 12, 8, 6)), serverError: i % 17 === 0 ? 3 : 0 })),
  ips: rank(IPS, 4200), paths: rank(PATHS, 6500), agents: rank(AGENTS.map(a => a.slice(0, 48)), 9000)
});

const security = () => ({
  lockdown: false, autoBan: true, rdpProtection: true, publicIp: '203.0.113.5', problem: null,
  events: accessRows(40).filter(e => e.threat).map(e => ({ time: e.time, ip: e.ip, rule: e.threat, score: rnd() > .6 ? 120 : 45, detail: `${e.method} ${e.path}`, banned: rnd() > .5 })),
  bans: [
    { ip: '203.0.113.42', reason: 'Brute force on wp-login.php', source: 'auto', created: now - 47 * MIN, expires: now + 23 * 3600000 },
    { ip: '198.51.100.17', reason: 'Sensitive file probing', source: 'auto', created: now - 5 * 3600000, expires: now + 19 * 3600000 },
    { ip: '192.0.2.201', reason: 'Manual ban', source: 'manual', created: now - 2 * 86400000, expires: null }
  ],
  attackers: [
    { ip: '203.0.113.42', score: 240, hits: 38, rules: ['Brute force', 'Admin panel probing'], lastPath: '/wp-login.php', last: now - 3 * MIN, banned: true },
    { ip: '198.51.100.17', score: 130, hits: 12, rules: ['Sensitive file probing'], lastPath: '/.env', last: now - 21 * MIN, banned: true },
    { ip: '203.0.113.77', score: 60, hits: 4, rules: ['Admin panel probing'], lastPath: '/phpmyadmin/index.php', last: now - 2 * 3600000, banned: false },
    { ip: '198.51.100.23', score: 35, hits: 2, rules: ['Vulnerability scanner'], lastPath: '/admin', last: now - 5 * 3600000, banned: false, exempt: true }
  ],
  logins: [
    { time: now - 12 * MIN, success: false, user: 'administrator', ip: '198.51.100.88', machine: 'WIN-XK29' },
    { time: now - 14 * MIN, success: false, user: 'admin', ip: '198.51.100.88', machine: 'WIN-XK29' },
    { time: now - 5 * 3600000, success: true, user: 'Admin', ip: '192.168.1.20', machine: 'DESKTOP' }
  ]
});

const audit = () => ({
  score: 78, time: now - 20 * MIN,
  checks: [
    { level: 'critical', title: 'MySQL is listening on the whole network', category: 'Database', detail: 'Port 3306 is reachable from the local network.', fix: 'In my.ini, add bind-address=127.0.0.1 then restart MySQL.' },
    { level: 'warning', title: 'System disk almost full', category: 'System', detail: 'C:\\ is 95% full.', fix: 'Free up space or move backups to D:\\.' },
    { level: 'warning', title: 'Certificate expiring soon', category: 'HTTPS', detail: 'shop.example.com: 9 days.', fix: 'Run the renewal from the Websites page.' },
    { level: 'ok', title: 'Firewall active', category: 'System', detail: '', fix: '' },
    { level: 'ok', title: 'Windows up to date', category: 'System', detail: '', fix: '' },
    { level: 'info', title: 'Two-factor authentication disabled', category: 'Vigie access', detail: '', fix: 'Turn it on in Settings.' }
  ]
});

const sites = () => ({
  acme: { kind: 'win-acme', path: 'C:\\win-acme\\wacs.exe' },
  sites: [
    { url: 'https://example.com/', state: 'online', code: 200, ms: 84, uptime: 99.98, history: Array.from({ length: 30 }, () => 60 + Math.round(rnd() * 70)), certDays: 62, certExpires: now + 62 * 86400000, issuer: "Let's Encrypt R11", dns: '203.0.113.5', pointsHere: true, docRoot: 'C:\\xampp\\htdocs\\www' },
    { url: 'https://shop.example.com/', state: 'online', code: 200, ms: 212, uptime: 99.4, history: Array.from({ length: 30 }, (_, i) => i === 12 ? 900 : 150 + Math.round(rnd() * 120)), certDays: 9, certExpires: now + 9 * 86400000, issuer: "Let's Encrypt R11", dns: '203.0.113.5', pointsHere: true, docRoot: 'C:\\xampp\\htdocs\\shop' },
    { url: 'http://192.168.1.10/', state: 'protected', code: 403, ms: 12, uptime: 100, history: Array.from({ length: 30 }, () => 8 + Math.round(rnd() * 8)), certDays: null, docRoot: 'C:\\xampp\\htdocs' },
    { url: 'https://old-blog.example.net/', state: 'error', code: 502, ms: 0, uptime: 71.2, detail: 'Bad gateway', history: Array.from({ length: 30 }, (_, i) => i % 4 === 0 ? -1 : 200), certDays: -3, certExpires: now - 3 * 86400000, issuer: "Let's Encrypt", dns: '203.0.113.99', pointsHere: false, manual: true }
  ]
});

const lan = () => ({
  scanning: false, last: now - 4 * MIN, subnet: '192.168.1.0/24',
  devices: [
    { online: true, ip: '192.168.1.1', name: 'Router', host: 'router', role: 'gateway', mac: '00:00:5E:00:53:01', ports: [80, 443], pingMs: 1, lastSeen: now },
    { online: true, ip: '192.168.1.10', name: 'Web server', host: 'SERVER', role: 'this server', mac: '00:00:5E:00:53:02', ports: [80, 443, 3306, 9443], pingMs: 0, lastSeen: now },
    { online: true, ip: '192.168.1.20', name: 'Desktop PC', host: 'DESKTOP', mac: '00:00:5E:00:53:03', ports: [], pingMs: 2, lastSeen: now },
    { online: true, ip: '192.168.1.34', name: '', host: '', mac: '00:00:5E:00:53:04', ports: [32400], pingMs: 5, lastSeen: now },
    { online: false, ip: '192.168.1.58', name: 'Phone', host: '', mac: '00:00:5E:00:53:05', ports: [], pingMs: null, lastSeen: now - 3 * 3600000 }
  ]
});

const processes = () => ['httpd.exe', 'mysqld.exe', 'VigieServeur.exe', 'svchost.exe', 'System', 'MsMpEng.exe', 'explorer.exe', 'php-cgi.exe', 'chrome.exe', 'Teams.exe', 'powershell.exe', 'wacs.exe'].map((n, i) => ({
  name: n, path: `C:\\Windows\\System32\\${n}`, pid: 400 + i * 733, cpu: Math.round(rnd() * 180) / 10, memory: Math.round(20e6 + rnd() * 600e6), threads: 4 + Math.floor(rnd() * 60), protected: ['System', 'svchost.exe'].includes(n)
}));
const connections = () => Array.from({ length: 24 }, (_, i) => ({ proto: 'TCP', local: '192.168.1.10', localPort: [80, 443, 443, 3306, 9443][i % 5], remote: i % 6 === 0 ? '127.0.0.1' : IPS[i % IPS.length], remotePort: 40000 + i * 311, state: i % 7 === 0 ? 'LISTENING' : 'ESTABLISHED', process: ['httpd.exe', 'mysqld.exe', 'VigieServeur.exe'][i % 3], pid: 1200 + (i % 3) * 400 }));
const services = () => ['Apache2.4', 'wuauserv', 'MySQL', 'Spooler', 'W32Time', 'WinDefend', 'TermService'].map((n, i) => ({ name: n, display: ['Apache HTTP Server', 'Windows Update', 'MySQL Database', 'Print Spooler', 'Windows Time', 'Microsoft Defender Antivirus', 'Remote Desktop Services'][i], status: i === 3 ? 'stopped' : 'running', start: i === 3 ? 'manual' : 'auto', protected: i > 4 }));
const backups = () => ({
  running: false, last: 'vigie-20261218-030000.zip created',
  settings: { enabled: true, includeMySql: true, hour: 3, keep: 7, folder: 'C:\\VigieBackups' },
  files: Array.from({ length: 5 }, (_, i) => ({ name: `vigie-202612${18 - i}-030000.zip`, size: (1.4 - i * .03) * GB, created: now - (3 + i * 24) * 3600000 }))
});
const xampp = () => ({ root: 'C:\\xampp', ports: [80, 443], components: [
  { id: 'apache', name: 'Apache', installed: true, running: true, mode: 'service', memory: 182e6, started: now - 3 * 86400000, watched: true, service: true },
  { id: 'mysql', name: 'MySQL', installed: true, running: true, mode: 'service', memory: 421e6, started: now - 3 * 86400000, watched: true, service: false }
] });
const actions = () => [
  { time: now - 5 * MIN, ip: '192.168.1.20', ok: true, action: 'login', detail: 'successful (Admin)' },
  { time: now - 3 * 3600000, ip: '192.168.1.20', ok: true, action: 'apache restart', detail: 'Apache (web server) restarted.' },
  { time: now - 5 * 3600000, ip: '192.168.1.99', ok: false, action: 'login', detail: 'denied (admin)' }
];
const settings = () => ({
  autoBan: true, rdpProtection: true, publicIpCheck: true, lanAutoScan: true, banThreshold: 100, banHours: 24, rdpMaxFailures: 5, whitelist: ['192.0.2.50'],
  xamppPath: '', detected: 'C:\\xampp', mySqlUser: 'root', hasMySqlPassword: true, hasDiscordWebhook: true, cpuAlert: 90, ramAlert: 90, diskAlert: 90, extraRoots: ['C:\\xampp\\sites'], totp: false
});
const mysql = () => ({
  status: { Uptime: 259200, Threads_connected: 7, Threads_running: 2, Questions: 4820113, Slow_queries: 3, Aborted_connects: 11, Max_used_connections: 42 },
  databases: { columns: ['Name', 'TableCount', 'Bytes'], rows: [['shop', '42', '181234688'], ['blog', '18', '23412224'], ['mysql', '31', '2621440']] },
  processes: { columns: ['Id', 'User', 'db', 'Command', 'Time'], rows: [['12', 'shop', 'shop', 'Query', '0'], ['15', 'root', 'null', 'Sleep', '124']] }
});

const J = {
  '/api/health': () => ({ app: 'Vigie', version: VERSION, name: 'SERVER' }),
  '/api/me': () => ({ machine: 'SERVER', version: VERSION, account: 'Admin', simulate: false, terminalUntil: 0, totp: false }),
  '/api/overview': overview, '/api/security': security, '/api/audit': audit, '/api/sites': sites, '/api/lan': lan,
  '/api/processes': processes, '/api/connections': connections, '/api/services': services, '/api/backups': backups, '/api/xampp': xampp,
  '/api/alerts': alerts, '/api/actions': actions, '/api/settings': settings, '/api/mysql': mysql,
  '/api/web/stats': webStats, '/api/web/access': () => accessRows(60),
  '/api/web/errors': () => ({ files: ['error.log'], lines: [
    { time: now - 2 * MIN, level: 'error', message: '[client 203.0.113.42] File does not exist: C:/xampp/htdocs/.env' },
    { time: now - 9 * MIN, level: 'warn', message: 'PHP Warning:  Undefined variable $total in C:\\xampp\\htdocs\\shop\\cart.php on line 42' },
    { time: now - 31 * MIN, level: 'error', message: 'AH01630: client denied by server configuration: C:/xampp/htdocs/admin' }
  ] }),
  '/api/events': () => ({ system: [{ time: now - 7 * 3600000, level: 'critical', source: 'Disk', id: 7, message: 'Device \\Device\\Harddisk1 has a bad block.' }, { time: now - 10 * 3600000, level: 'error', source: 'Service Control Manager', id: 7031, message: 'The Print Spooler service stopped unexpectedly.' }] }),
  '/api/files/roots': () => [{ id: 'htdocs', label: 'Websites (htdocs)' }, { id: 'sites', label: 'C:\\xampp\\sites' }],
  '/api/files/list': () => [{ name: 'shop', dir: true, size: 0, modified: now - 86400000 }, { name: 'www', dir: true, size: 0, modified: now - 3600000 }, { name: 'index.php', dir: false, size: 4096, modified: now - 5 * 86400000 }, { name: 'archive-2025.zip', dir: false, size: 184e6, modified: now - 40 * 86400000 }, { name: 'robots.txt', dir: false, size: 112, modified: now - 90 * 86400000 }],
  '/api/files/trash': () => []
};

// Translates the demo values: fr.json has the common ones under "*", then the ones specific to a path.
const words = french ? require('./fr.json') : null;
const body = (pathname, value) => JSON.stringify(value, !words ? undefined : (_, v) => typeof v === 'string' ? words[pathname]?.[v] ?? words['*'][v] ?? v : v);

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  now = Date.now();
  if (url.pathname === '/api/stream') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(': ok\n\n');
    let step = 0; // carries on from the end of the 10-minute history, one sample every 2 seconds
    const timer = setInterval(() => res.write(`event: tick\ndata: ${JSON.stringify(sampleAt(++step % 300, 300, Date.now()))}\n\n`), 2000);
    req.on('close', () => clearInterval(timer));
    return;
  }
  if (url.pathname.startsWith('/api/')) {
    if (loginMode && url.pathname === '/api/me') { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end('{"error":"not logged in"}'); }
    if (url.pathname === '/api/history') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(history(url.searchParams.get('range') || '10m'))); }
    if (req.method === 'POST' && !J[url.pathname]) { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(body(url.pathname, { message: 'Demo: nothing was changed.' })); }
    const fn = J[url.pathname];
    res.writeHead(fn ? 200 : 404, { 'Content-Type': 'application/json' });
    return res.end(body(url.pathname, fn ? fn() : { error: 'unknown' }));
  }
  const file = roots.map(r => [r, path.join(r, url.pathname === '/' ? 'index.html' : url.pathname)]).find(([r, f]) => f.startsWith(r + path.sep) && fs.existsSync(f))?.[1];
  if (!file) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`Vigie demo: http://127.0.0.1:${port}`));
