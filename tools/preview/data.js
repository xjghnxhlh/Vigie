// A made-up server that remembers what you ask it: "Fix everything" fixes, an order you give stays in the list.
// Shared by the local demo (server.js) and the online one (tools/site). Nothing here touches a real machine.
// Names, addresses and MACs come from the ranges reserved for documentation (RFC 2606, 5737, 7042).
'use strict';
/** lang: 'fr' or 'en', the language of the texts a real server would send. */
function createDemo(lang) {
const VERSION = '2.0.0', MACHINE = 'HOMESERVER';
const T = (fr, en) => lang === 'fr' ? fr : en;
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, GB = 1024 ** 3, MB = 1024 ** 2;
const start = Date.now();
const ME = '192.168.1.20';
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = list => list[Math.floor(rnd() * list.length)];
/** The last time it was this hour of the day. */
const at = (h, m = 0) => { const d = new Date(start); d.setHours(h, m, 0, 0); return d.getTime() > start ? d.getTime() - DAY : d.getTime(); };
const time2 = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const sizeText = n => { const u = lang === 'fr' ? ['Mo', 'Go'] : ['MB', 'GB'], big = n >= GB; return (n / (big ? GB : MB)).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB', { maximumFractionDigits: 1 }) + ' ' + u[+big]; };
const hostOf = url => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

/* ---------- Measurements: visits follow the time of day ---------- */
const noise = (t, k) => { const v = Math.sin(t / 1000 * k) * 43758.5453; return v - Math.floor(v); };
function sampleAt(t) {
  const d = new Date(t), h = d.getHours() + d.getMinutes() / 60, bump = (c, w) => Math.exp(-(((h - c + 36) % 24 - 12) ** 2) / w);
  const rps = Math.max(.2, (.5 + 5.5 * bump(12.5, 9) + 8 * bump(20.5, 7) + 2.4 * bump(9, 3)) * (.75 + .5 * noise(t, 1.7)) * (1 + .3 * Math.sin(t / 41000)));
  return {
    t, cpu: Math.round(Math.min(96, 9 + rps * 3.1 + 9 * noise(t, 2.3) + 5 * Math.sin(t / 23000)) * 10) / 10, ram: Math.round((58 + 5 * Math.sin(t / 7200000) + 1.5 * noise(t, .4)) * 10) / 10,
    in: Math.round(rps * 38e3 + 60e3 * noise(t, 3.1)), out: Math.round(rps * 190e3 + 260e3 * noise(t, 2.9)), rps: S.lockdown && t > S.lockdown ? 0 : Math.round(rps * 100) / 100
  };
}
function history(range) {
  const [n, step] = { '1h': [360, 10000], '24h': [288, 300000] }[range] ?? [300, 2000], now = Date.now();
  return Array.from({ length: n }, (_, i) => sampleAt(now - (n - 1 - i) * step));
}

/* ---------- Attacks ---------- */
const RULE = {
  sql: T('Injection SQL', 'SQL injection'), path: T('Traversée de dossiers', 'Path traversal'), scan: T('Scanner de failles', 'Vulnerability scanner'),
  file: T('Recherche de fichier sensible', 'Sensitive file probing'), admin: T("Recherche de panneau d'admin", 'Admin panel probing'), flood: T('Flood de requêtes', 'Request flood')
};
const TRICKS = { sql: ["/product?id=1'+OR+1=1--", '/product?id=1+UNION+SELECT+user'], path: ['/../../etc/passwd', '/download?f=..\\..\\my.ini'], scan: ['/cgi-bin/test', '/vendor/phpunit/phpunit'], file: ['/.env', '/.git/config', '/backup.sql'], admin: ['/wp-login.php', '/phpmyadmin/index.php', '/xmlrpc.php'], flood: ['/?s=1', '/search'] };
const VISITORS = ['192.0.2.10', '192.0.2.24', '192.0.2.31', '192.0.2.47', '192.0.2.58', '192.0.2.76', '192.0.2.93'];
const PATHS = ['/', '/shop/cart', '/product/12', '/css/site.css', '/images/beach.jpg', '/contact', '/articles/summer', '/api/products?page=2'];
const AGENTS = ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/146.0', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0', 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) Safari/604.1', 'Mozilla/5.0 (Linux; Android 16) Chrome/143.0 Mobile', 'Googlebot/2.1 (+http://www.google.com/bot.html)'];
const attack = (ago, ip, kinds, hits, score, banned) => ({ ip, kinds, hits, score, banned, last: start - ago });

/* ---------- What the server remembers ---------- */
const S = {
  tasks: [], news: [], lockdown: 0, terminal: 0, totp: false, ignored: new Set(), fixed: new Set(),
  attackers: [
    attack(47 * MIN, '203.0.113.42', ['admin', 'file'], 40, 240, true), attack(5.1 * HOUR, '198.51.100.17', ['file', 'path'], 18, 165, true),
    attack(1.9 * HOUR, '203.0.113.77', ['admin', 'sql'], 9, 95, false), attack(9.3 * HOUR, '198.51.100.23', ['scan'], 14, 90, false), attack(13.8 * HOUR, '192.0.2.201', ['flood', 'sql'], 61, 310, true)
  ],
  bans: [], alerts: [], actions: [], threats: [],
  components: [
    { id: 'apache', name: T('Apache (serveur web)', 'Apache (web server)'), installed: true, running: true, mode: 'service', service: 'Apache2.4', pids: [4120], memory: 182e6, started: start - 7.1 * HOUR, watched: true, exe: 'C:\\xampp\\apache\\bin\\httpd.exe' },
    { id: 'mysql', name: 'MySQL / MariaDB', installed: true, running: true, mode: 'service', service: 'mysql', pids: [4388], memory: 421e6, started: start - 9.2 * DAY, watched: false, exe: 'C:\\xampp\\mysql\\bin\\mysqld.exe' }
  ],
  sites: [], orders: [], versions: {}, trash: [], sizes: {}, disk: 43 * GB,
  lan: { scanning: false, last: start - 4 * MIN, subnet: '192.168.1.0/24', devices: [
    { online: true, ip: '192.168.1.1', name: T('Box Internet', 'Router'), host: 'router', role: T('box', 'gateway'), mac: '00:00:5E:00:53:01', ports: [80, 443], pingMs: 1 },
    { online: true, ip: '192.168.1.10', name: T('Serveur web', 'Web server'), host: MACHINE, role: T('ce serveur', 'this server'), mac: '00:00:5E:00:53:02', ports: [80, 443, 3306, 9443], pingMs: 0 },
    { online: true, ip: ME, name: T('PC du bureau', 'Desktop PC'), host: 'DESKTOP', role: '', mac: '00:00:5E:00:53:03', ports: [], pingMs: 2 },
    { online: true, ip: '192.168.1.34', name: '', host: '', role: '', mac: '00:00:5E:00:53:04', ports: [32400], pingMs: 5 },
    { online: false, ip: '192.168.1.58', name: T('Téléphone', 'Phone'), host: '', role: '', mac: '00:00:5E:00:53:05', ports: [], pingMs: null, seen: start - 3 * HOUR }] },
  settings: {
    language: 'auto', watchApache: true, watchMySql: false, xamppPath: '', detected: 'C:\\xampp', mySqlUser: 'root', hasMySqlPassword: true, hasDiscordWebhook: true, autoBan: true, banThreshold: 100, banHours: 24, whitelist: ['192.0.2.50'],
    rdpProtection: true, rdpMaxFailures: 6, publicIpCheck: true, lanAutoScan: true, cpuAlert: 90, ramAlert: 90, diskAlert: 90, extraRoots: ['D:\\sites'], backup: { enabled: true, hour: 3, keep: 7, folder: 'C:\\VigieBackups', includeMySql: true }, port: 9443, totp: false
  },
  backup: { running: false, step: '', last: '', files: [] },
  services: [['Apache2.4', 'Apache HTTP Server', 'running', 'auto'], ['mysql', 'MySQL / MariaDB', 'running', 'auto'], ['Spooler', T("Spouleur d'impression", 'Print Spooler'), 'stopped', 'manual'], ['TermService', T('Services Bureau à distance', 'Remote Desktop Services'), 'running', 'manual', true], ['W32Time', T('Temps Windows', 'Windows Time'), 'running', 'auto'], ['WinDefend', T('Antivirus Microsoft Defender', 'Microsoft Defender Antivirus'), 'running', 'auto', true], ['wuauserv', 'Windows Update', 'running', 'manual']]
    .map(([name, display, status, st, locked]) => ({ name, display, status, start: st, protected: !!locked })),
  space: { root: 'C:\\', time: start - 2 * HOUR, until: 0 }
};
const component = id => S.components.find(c => c.id === id);
const shortName = id => id === 'mysql' ? 'MySQL' : id === 'apache' ? 'Apache' : S.services.find(x => x.name === id)?.display ?? id;

const alert = (time, severity, title, message) => { const a = { time, severity, title, message }; S.alerts.push(a); S.alerts.sort((x, y) => y.time - x.time); return a; };
const action = (time, ip, name, detail = '', ok = true) => { S.actions.push({ time, ip, action: name, detail, ok }); S.actions.sort((x, y) => y.time - x.time); };
const did = (name, detail, ok) => action(Date.now(), ME, name, detail, ok);
const later = (ms, run) => S.tasks.push({ at: Date.now() + ms, run });
const tell = (type, data) => S.news.push([type, data]);
const settle = () => { const now = Date.now(); for (const t of S.tasks.filter(t => t.at <= now)) { S.tasks.splice(S.tasks.indexOf(t), 1); t.run(); } };
const banText = (ip, why) => T(`${ip} bloqué 24 h — ${why}`, `${ip} blocked for 24h — ${why}`);
function ban(ip, reason, source, hours = 24, time = Date.now()) {
  S.bans = [{ ip, reason, source, created: time, expires: hours ? time + hours * HOUR : null, error: null }, ...S.bans.filter(b => b.ip !== ip)];
  const a = S.attackers.find(x => x.ip === ip);
  if (a) a.banned = true;
  action(time, source === 'auto' ? 'vigie' : ME, T('bannissement', 'ban'), `${ip} (${reason})`);
}

/* ---------- The last 24 hours ---------- */
for (const a of S.attackers) {
  for (let i = 0; i < a.hits; i++) { const kind = a.kinds[i % a.kinds.length]; S.threats.push({ time: a.last - i * 4000, ip: a.ip, rule: RULE[kind], score: Math.max(25, a.score - i * 5), detail: `GET ${pick(TRICKS[kind])} → ${pick([403, 404])}`, banned: a.banned && !i }); }
  if (a.banned) { const why = a.kinds.map(k => RULE[k]).join(', '); ban(a.ip, why, 'auto', 24, a.last); alert(a.last, 'warning', T('Attaquant banni', 'Attacker banned'), banText(a.ip, why)); }
}
S.threats.sort((a, b) => b.time - a.time);
const LOGINS = [
  ...Array.from({ length: 12 }, (_, i) => ({ time: start - 12.4 * HOUR - i * 9000, success: false, user: ['administrator', 'admin', 'test'][i % 3], ip: '198.51.100.88', machine: 'WIN-XK29' })),
  { time: start - 20 * HOUR, success: true, user: 'Admin', ip: ME, machine: 'DESKTOP' }
];
const DOWN = T('Site en panne', 'Site down'), UP = T('Site de nouveau en ligne', 'Site back online');
alert(start - 4 * MIN, 'warning', T('Disque presque plein', 'Disk almost full'), T('C: est plein à 91 %.', 'C: is 91% full.'));
alert(start - 53 * MIN, 'critical', DOWN, T('https://blog.example.net/ : erreur 500', 'https://blog.example.net/: error 500'));
alert(start - 7.05 * HOUR, 'info', UP, 'https://shop.example.com/');
alert(start - 7.2 * HOUR, 'critical', DOWN, T('https://shop.example.com/ : erreur 503', 'https://shop.example.com/: error 503'));
alert(start - 10.6 * HOUR, 'warning', T('Certificat bientôt expiré', 'Certificate expiring soon'), T('shop.example.com : encore 9 jours.', 'shop.example.com: 9 days left.'));
alert(start - 16.2 * HOUR, 'info', T('Nouvel appareil sur le réseau', 'New device on the network'), '192.168.1.34');
action(start - 5 * MIN, ME, T('connexion', 'login'), T('réussie (Admin)', 'successful (Admin)'));
action(start - 7.1 * HOUR, 'vigie', T('consigne exécutée', 'order carried out'), T('Un site est en panne pendant 3 min → redémarrer Apache, me prévenir', 'A site is down for 3 min → restart Apache, notify me'));
action(start - 7.12 * HOUR, 'vigie', 'restart apache', T('Apache (serveur web) redémarré.', 'Apache (web server) restarted.'));
action(start - 17.6 * HOUR, ME, T('site mis en ligne', 'site deployed'), T('shop.example.com : boutique-v12.zip, 214 fichiers', 'shop.example.com: shop-v12.zip, 214 files'));
action(at(5), 'vigie', T('ménage', 'clean-up'), T('3,2 Go libérés', '3.2 GB freed'));

/* ---------- Backups ---------- */
const stamp = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };
const created = name => name + T(' créée', ' created');
S.backup.files = Array.from({ length: 6 }, (_, i) => ({ name: `vigie-${stamp(at(3) - i * DAY)}.zip`, size: Math.round((1.42 - i * .03) * GB), created: at(3) - i * DAY }));
S.backup.last = created(S.backup.files[0].name);
action(at(3), 'vigie', T('sauvegarde', 'backup'), S.backup.last);
alert(at(3), 'info', T('Sauvegarde terminée', 'Backup completed'), S.backup.last);
function runBackup(by = ME) {
  if (S.backup.running) return false;
  Object.assign(S.backup, { running: true, step: T('Compression de shop', 'Compressing shop') });
  later(2500, () => { S.backup.step = T('Export des bases MySQL', 'Exporting MySQL databases'); tell('backup', S.backup); });
  later(5500, () => {
    const now = Date.now(), name = `vigie-${stamp(now)}.zip`;
    Object.assign(S.backup, { running: false, step: '', last: created(name) });
    S.backup.files.unshift({ name, size: Math.round(1.43 * GB), created: now });
    S.backup.files.splice(S.settings.backup.keep);
    action(now, by, T('sauvegarde', 'backup'), S.backup.last);
    tell('backup', S.backup);
    tell('alert', alert(now, 'info', T('Sauvegarde terminée', 'Backup completed'), S.backup.last));
  });
  return true;
}

/* ---------- Sites ---------- */
const beats = f => Array.from({ length: 60 }, (_, i) => f(i));
const site = (url, more) => ({ url, host: hostOf(url), local: true, manual: false, docRoot: '', managed: false, maintenance: false, state: 'online', code: 200, ms: 90, detail: '', certExpires: 0, certDays: null, certProblem: '', issuer: "Let's Encrypt", dns: '203.0.113.5', pointsHere: true, checked: start, uptime: 100, history: [], ...more });
S.sites = [
  site('https://blog.example.net/', { state: 'error', code: 500, ms: 41, managed: true, uptime: 96.4, certDays: 41, docRoot: 'C:/xampp/htdocs/blog', history: beats(i => i > 33 ? -1 : 90 + Math.round(rnd() * 60)) }),
  site('https://example.com/', { ms: 84, uptime: 99.98, certDays: 62, docRoot: 'C:/xampp/htdocs/www', history: beats(() => 60 + Math.round(rnd() * 60)) }),
  site('https://shop.example.com/', { ms: 212, uptime: 99.4, certDays: 9, managed: true, docRoot: 'C:/xampp/htdocs/shop', history: beats(i => 150 + Math.round(rnd() * 120) + (i % 23 === 4 ? 420 : 0)) }),
  site('https://status.example.org/', { local: false, manual: true, ms: 131, uptime: 99.9, certDays: 77, dns: '198.51.100.200', pointsHere: null, history: beats(() => 110 + Math.round(rnd() * 50)) })
];
const version = (hours, size, note) => ({ id: stamp(start - hours * HOUR), time: start - hours * HOUR, size: size * MB, note });
S.versions = {
  'https://shop.example.com/': [version(17.6, 48, T('Avant la mise en ligne de boutique-v12.zip', 'Before deploying shop-v12.zip')), version(190, 47, T('Avant la mise en ligne de boutique-v11.zip', 'Before deploying shop-v11.zip')), version(410, 45, T('Gardée à la main', 'Kept by hand'))],
  'https://example.com/': [version(260, 12, T('Avant la mise en ligne de site.zip', 'Before deploying site.zip'))]
};
const siteList = () => S.sites.map(x => ({ ...x, state: x.maintenance ? 'maintenance' : component('apache').running || !x.local ? x.state : 'offline', code: component('apache').running || !x.local ? x.code : 0, versions: S.versions[x.url]?.length ?? 0 }));
const findSite = url => S.sites.find(x => x.url === url);
function keep(x, note) { (S.versions[x.url] ??= []).unshift({ id: stamp(Date.now()), time: Date.now(), size: 48 * MB, note }); S.versions[x.url].splice(8); }
function repair(x) { Object.assign(x, { state: 'online', code: 200, ms: 88, checked: Date.now() }); x.history = [...x.history.slice(1), 88]; alert(Date.now(), 'info', UP, x.url); }
function deploy(url, name) {
  const x = findSite(url);
  keep(x, T('Avant la mise en ligne de ', 'Before deploying ') + name);
  did(T('site mis en ligne', 'site deployed'), `${x.host}${T(' : ', ': ')}${name}`);
  if (x.state !== 'online') repair(x);
  return T(`${name} est en ligne sur ${x.host}. La version d'avant est gardée.`, `${name} is live on ${x.host}. The previous version is kept.`);
}
const errorLines = () => [
  { time: start - 6 * MIN, level: 'error', source: 'blog-error.log', message: '[php:error] [client 192.0.2.24:52110] PHP Fatal error:  Uncaught Error: Call to undefined function read_article() in C:/xampp/htdocs/blog/index.php:21' },
  { time: start - 21 * MIN, level: 'error', source: 'blog-error.log', message: '[php:error] [client 192.0.2.58:49822] PHP Fatal error:  Uncaught Error: Call to undefined function read_article() in C:/xampp/htdocs/blog/index.php:21' },
  { time: start - 47 * MIN, level: 'error', source: 'error.log', message: '[client 203.0.113.42:40112] AH01630: client denied by server configuration: C:/xampp/htdocs/www/.env' }
];
function why(url) {
  const x = siteList().find(s => s.url === url), up = component('apache').running, broken = up && x.state === 'error', step = (ok, good, bad, detail = '') => ({ state: ok ? 'ok' : 'critical', text: ok ? good : bad, detail: ok ? '' : detail });
  const steps = [step(up, T('Apache tourne', 'Apache is running'), T('Apache est arrêté', 'Apache is stopped')), step(true, T('Sa configuration est correcte', 'Its configuration is correct')), step(true, T('Le dossier du site existe', 'The site folder exists'))];
  if (x.maintenance) steps.push({ state: 'warning', text: T('Il affiche une page de maintenance', 'It shows a maintenance page'), detail: '' });
  else steps.push(step(up && !broken, T(`Il répond en ${x.ms} ms`, `It answers in ${x.ms} ms`), T('Il ne répond pas correctement', 'It does not answer correctly'), up ? T('erreur 500', 'error 500') : T('aucune réponse', 'no answer')));
  steps.push(step(true, T(`Son nom mène à ${x.dns}`, `Its name leads to ${x.dns}`)));
  if (x.local) steps.push(step(true, T("C'est bien ton adresse Internet", 'This is your Internet address')));
  if (x.certDays) steps.push(step(true, T(`Certificat valable encore ${x.certDays} jours`, `Certificate valid for ${x.certDays} more days`)));
  if (S.lockdown) steps.push({ state: 'critical', text: T('Le mode attaque bloque les visiteurs', 'Lockdown mode blocks visitors'), detail: '' });
  const verdict = !up ? T('Apache est arrêté.', 'Apache is stopped.') : S.lockdown ? T("Le mode attaque coupe le site d'Internet.", 'Lockdown mode cuts the site off from the Internet.') : x.maintenance ? T('Le site est en maintenance.', 'The site is under maintenance.') : broken ? T('Le code du site plante. La dernière erreur est ci-dessous.', "The site's code crashes. The last error is below.")
    : T("Tout va bien de ce côté. Si quelqu'un n'y accède pas de l'extérieur, vérifie que ta box redirige les ports 80 et 443 vers ce serveur.", 'Everything is fine on this side. If someone cannot reach it from outside, check that your router forwards ports 80 and 443 to this server.');
  return { steps, verdict, fix: !up ? 'start:apache' : S.lockdown ? 'lockdown' : broken ? 'site:' + x.url : '', errors: broken ? errorLines().filter(e => e.source.startsWith('blog')) : [] };
}

/* ---------- Clean-up and disk map ---------- */
const CLEAN = [
  ['wintemp', T('Fichiers temporaires de Windows', 'Windows temporary files'), T("Restes d'installations, plus vieux que 2 jours", 'Installer leftovers, older than 2 days'), 3.4, 1284, true],
  ['usertemp', T('Fichiers temporaires des comptes', 'Temporary files of the accounts'), T('Plus vieux que 7 jours', 'Older than 7 days'), 2.1, 3127, true],
  ['logs', T("Journaux d'Apache trop gros", 'Oversized Apache logs'), T('Compressés dans logs\\archives, puis remis à zéro', 'Compressed into logs\\archives, then reset'), 6.8, 4, true],
  ['winupdate', T('Mises à jour Windows déjà installées', 'Windows updates already installed'), T('Téléchargements de plus de 15 jours', 'Downloads older than 15 days'), 8.9, 212, true],
  ['dumps', T('Rapports de plantage', 'Crash reports'), T('Utiles seulement pour analyser une panne récente', 'Only useful to study a recent crash'), 1.2, 9, true],
  ['vigie', T('Corbeille et anciennes copies de Vigie', "Vigie's trash and old copies"), T('Plus vieilles que 7 jours. Elles ne pourront plus être restaurées.', 'Older than 7 days. They can no longer be restored.'), .6, 38, false],
  ['recycle', T('Corbeille de Windows', 'Windows Recycle Bin'), T('Tout son contenu, pour tous les comptes. Définitif.', 'Everything in it, for all accounts. Permanent.'), 4.3, 96, false]
].map(([id, title, detail, size, files, def]) => ({ id, title, detail, size: size * GB, files, default: def }));
function clean(ids) {
  let freed = 0;
  for (const i of CLEAN) if (ids.includes(i.id)) { freed += i.size; Object.assign(i, { size: 0, files: 0 }); }
  S.disk += freed;
  const text = freed ? T(`${sizeText(freed)} libérés`, `${sizeText(freed)} freed`) : T('Rien à nettoyer', 'Nothing to clean');
  if (freed) did(T('ménage', 'clean-up'), text);
  return text + '.';
}
const disks = () => [{ name: 'C:\\', total: 476 * GB, free: S.disk }, { name: 'D:\\', total: 931 * GB, free: 612 * GB }];
const usedC = () => 100 * (476 * GB - S.disk) / (476 * GB);
const TREE = {
  'C:\\': [['xampp', 171], ['Users', 118], ['VigieBackups', 62], ['Windows', 36], ['Program Files', 27], ['Program Files (x86)', 12], ['ProgramData', 5]],
  'C:\\xampp': [['htdocs', 96], ['mysql', 58], ['apache', 9], ['php', 5], ['phpMyAdmin', 3]], 'C:\\xampp\\htdocs': [['shop', 61], ['blog', 22], ['www', 13]], 'C:\\Users': [['Admin', 104], ['Public', 14]]
};
function space() {
  const running = Date.now() < S.space.until, root = S.space.root, key = root.length > 3 ? root.replace(/\\$/, '') : root, list = TREE[key] ?? [['images', 6], ['files', 3], ['cache', 1.4], ['old', .8]];
  if (running) return { running, root, seen: 412000 - Math.round((S.space.until - Date.now()) * 170), total: 0, time: 0, children: [], biggest: [] };
  const children = list.map(([n, g]) => ({ path: key.replace(/\\$/, '') + '\\' + n, size: g * GB, files: Math.round(g * 2100), dir: true })).concat({ path: root, size: 2 * GB, files: 14, dir: false });
  return { running, root, seen: 0, total: children.reduce((n, c) => n + c.size, 0), time: S.space.time, children, biggest: [['C:\\xampp\\htdocs\\shop\\videos\\tour-4k.mp4', 9.8], ['C:\\xampp\\mysql\\data\\shop\\orders.ibd', 7.6], ['C:\\Users\\Admin\\Videos\\holidays.mkv', 6.1], ['C:\\xampp\\apache\\logs\\access.log', 5.2], ['C:\\Users\\Admin\\Downloads\\windows.iso', 4.7]].filter(f => f[0].startsWith(key)).map(([path, g]) => ({ path, size: g * GB, files: 1, dir: false })) };
}

/* ---------- To fix ---------- */
const PHP = T(". L'ancienne version est gardée.", '. The old version is kept.');
const free = () => S.attackers.filter(a => !a.banned);
function issues() {
  const list = [], add = (id, level, title, detail, button, plan, page, more = {}) => S.fixed.has(id) || list.push({ id, level, title, detail, button, plan, safe: false, password: false, page, ignored: S.ignored.has(id), ...more });
  for (const c of S.components) if (!c.running) add('start:' + c.id, c.id === 'apache' ? 'critical' : 'warning', T(`${c.name} est arrêté`, `${c.name} is stopped`), c.id === 'apache' ? T('Aucun site ne répond.', 'No site is answering.') : T('Les sites qui utilisent une base de données ne marchent pas.', 'Sites that use a database do not work.'), T('Démarrer', 'Start'), T(`Démarre ${c.name}.`, `Starts ${c.name}.`), 'xampp', { safe: true });
  for (const x of S.sites) if (x.state === 'error' && component('apache').running) add('site:' + x.url, 'critical', T(`${x.host} est en panne`, `${x.host} is down`), T(`Il répond avec l'erreur ${x.code}.`, `It answers with error ${x.code}.`), T('Redémarrer Apache', 'Restart Apache'), T('Vérifie la configuration, puis redémarre Apache. Tous les sites sont coupés 2 à 5 secondes.', 'Checks the configuration, then restarts Apache. All sites are down for 2 to 5 seconds.'), 'sites');
  add('audit:phpmyadmin', 'critical', T('phpMyAdmin ouvert à tout le monde', 'phpMyAdmin open to everyone'), T('La gestion des bases est accessible depuis Internet.', 'Database management is reachable from the Internet.'), T('Fermer depuis Internet', 'Close from the Internet'), T("phpMyAdmin ne répond plus qu'au réseau local. Apache redémarre.", 'phpMyAdmin only answers the local network. Apache restarts.'), 'audit', { safe: true });
  if (S.lockdown) add('lockdown', 'warning', T("Les sites sont coupés d'Internet", 'The sites are cut off from the Internet'), T('Le mode attaque est actif.', 'Lockdown mode is on.'), T('Rouvrir', 'Reopen'), T('Désactive le mode attaque : les visiteurs reviennent.', 'Turns lockdown mode off: visitors can come back.'), 'security');
  if (free().length) add('ban-all', 'warning', free().length > 1 ? T(`${free().length} attaquants encore libres`, `${free().length} attackers still free`) : T('1 attaquant encore libre', '1 attacker still free'), free().map(a => a.ip).join(', '), T('Les bannir', 'Ban them'), T('Bloque ces adresses 24 h dans le pare-feu.', 'Blocks these addresses for 24 h in the firewall.'), 'security', { safe: true });
  if (usedC() >= 90) add('disk', 'warning', T(`Le disque C: est plein à ${Math.round(usedC())} %`, `Drive C: is ${Math.round(usedC())}% full`), T(`Il reste ${sizeText(S.disk)}.`, `${sizeText(S.disk)} left.`), T('Faire le ménage', 'Clean up'), T("Retire les fichiers temporaires anciens et compresse les gros journaux d'Apache. Ni tes sites ni tes documents.", 'Removes old temporary files and compresses large Apache logs. Not your sites or documents.'), 'cleanup', { safe: true });
  for (const x of S.sites) if (x.certDays < 14 && x.certDays != null) add('cert:' + x.host, 'warning', T(`Le certificat de ${x.host} expire dans ${x.certDays} jours`, `The certificate of ${x.host} expires in ${x.certDays} days`), T("Le renouvellement automatique n'a pas encore eu lieu.", 'Automatic renewal has not happened yet.'), T('Renouveler', 'Renew'), T('Lance win-acme, puis redémarre Apache.', 'Runs win-acme, then restarts Apache.'), 'sites', { password: true });
  add('audit:deny', 'warning', T('Fichiers .env dans htdocs', '.env files in htdocs'), T('shop\\.env : mots de passe et clés lisibles si Apache les sert.', 'shop\\.env: passwords and keys are readable if Apache serves them.'), T('Les bloquer', 'Block them'), T('Apache refuse aux visiteurs les fichiers .env, .git, .sql, .bak et .old de tous les sites. Les fichiers restent en place.', 'Apache refuses .env, .git, .sql, .bak and .old files to visitors on every site. The files stay in place.'), 'audit', { safe: true });
  add('audit:php:display_errors', 'warning', T('Erreurs PHP affichées aux visiteurs', 'PHP errors shown to visitors'), T('Elles révèlent chemins et requêtes SQL.', 'They reveal paths and SQL queries.'), T('Corriger php.ini', 'Fix php.ini'), T('Met display_errors=Off dans php.ini, puis redémarre Apache.', 'Sets display_errors=Off in php.ini, then restarts Apache.'), 'audit', { safe: true });
  if (!S.settings.backup.enabled) add('backup-daily', 'info', T('Pas de sauvegarde automatique', 'No automatic backup'), T("Rien n'est copié tant que tu ne le demandes pas.", 'Nothing is copied until you ask.'), T('Sauvegarder chaque nuit', 'Back up every night'), T('Une copie chaque nuit à 3 h, les 7 dernières sont gardées.', 'One copy every night at 3:00, the last 7 are kept.'), 'backups', { safe: true });
  for (const c of S.components) if (!c.watched) add('watch:' + c.id, 'info', T(`${c.name} ne serait pas relancé après un plantage`, `${c.name} would not be restarted after a crash`), T('La relance automatique est coupée.', 'Automatic restart is off.'), T('Activer la relance', 'Turn on restart'), T("Vigie vérifie toutes les 10 secondes et le relance s'il tombe.", 'Vigie checks every 10 seconds and restarts it if it goes down.'), 'xampp', { safe: true });
  add('audit:tokens', 'info', T("Version d'Apache annoncée", 'Apache version advertised'), T('Les réponses peuvent révéler les versions installées.', 'Responses may reveal the installed versions.'), T('Masquer la version', 'Hide the version'), T('Ajoute ServerTokens Prod et ServerSignature Off, puis redémarre Apache.', 'Adds ServerTokens Prod and ServerSignature Off, then restarts Apache.'), 'audit', { safe: true });
  return list.sort((a, b) => ['critical', 'warning', 'info'].indexOf(a.level) - ['critical', 'warning', 'info'].indexOf(b.level));
}
function fix(id) {
  const [kind, arg] = [id.split(':')[0], id.slice(id.indexOf(':') + 1)], conf = file => { S.fixed.add(id); did(T('configuration corrigée', 'configuration fixed'), file); return T('Corrigé dans ', 'Fixed in ') + file + PHP; };
  if (kind === 'start') return power(arg, 'start');
  if (kind === 'site') { did('restart apache', T('Apache (serveur web) redémarré.', 'Apache (web server) restarted.')); repair(findSite(arg)); return T('Le site répond de nouveau.', 'The site answers again.'); }
  if (kind === 'cert') return renew();
  if (kind === 'disk') return clean(CLEAN.filter(i => i.default).map(i => i.id));
  if (kind === 'lockdown') return lockdown(false);
  if (kind === 'watch') return watch(arg, true);
  if (kind === 'backup-daily') { S.settings.backup.enabled = true; return T('Une sauvegarde sera faite chaque nuit.', 'A backup will be made every night.'); }
  if (kind === 'ban-all') { const list = free(); list.forEach(a => ban(a.ip, a.kinds.map(k => RULE[k]).join(', '), 'manual')); return T(`${list.length} adresses bannies.`, `${list.length} addresses banned.`); }
  return conf({ 'audit:phpmyadmin': 'httpd-xampp.conf', 'audit:php:display_errors': 'php.ini' }[id] ?? 'httpd.conf');
}
function renew() { for (const x of S.sites) if (x.local) x.certDays = 90; did(T('certificats renouvelés', 'certificates renewed'), 'win-acme'); return T('Certificats renouvelés pour 90 jours. Apache a redémarré.', 'Certificates renewed for 90 days. Apache restarted.'); }
function lockdown(on) { S.lockdown = on ? Date.now() : 0; did(T('mode attaque', 'lockdown'), on ? T('activé', 'on') : T('coupé', 'off')); return on ? T('Mode attaque activé.', 'Lockdown mode turned on.') : T('Les sites sont de nouveau ouverts.', 'The sites are open again.'); }
function watch(id, on) { component(id).watched = on; return on ? T('Relance automatique activée.', 'Automatic restart turned on.') : T('Relance automatique désactivée.', 'Automatic restart turned off.'); }
function power(id, what) {
  const c = component(id), running = what !== 'stop', text = `${c.name} ${{ start: T('démarré', 'started'), stop: T('arrêté', 'stopped'), restart: T('redémarré', 'restarted') }[what] ?? T('installé comme service', 'installed as a service')}.`;
  Object.assign(c, { running, started: running ? Date.now() : 0, memory: running ? (id === 'mysql' ? 402e6 : 164e6) : 0 });
  did(`${what} ${id}`, text);
  return text;
}

/* ---------- Inspection ---------- */
const FIXES = {
  'audit:phpmyadmin': ['Apache', T('Dans httpd-xampp.conf, remplace « Require all granted » par « Require local » pour phpMyAdmin.', 'In httpd-xampp.conf, replace "Require all granted" with "Require local" for phpMyAdmin.'), T('phpMyAdmin protégé', 'phpMyAdmin protected'), T('Accès restreint.', 'Restricted access.')],
  'audit:deny': [T('Fichiers', 'Files'), T('Sors-les de htdocs.', 'Move them out of htdocs.'), T('Fichiers sensibles bloqués', 'Sensitive files blocked'), T('3 éléments (.env, .git, copies SQL) refusés aux visiteurs par Vigie.', '3 items (.env, .git, SQL copies) refused to visitors by Vigie.')],
  'audit:php:display_errors': ['PHP', 'php.ini: display_errors=Off', T('Erreurs PHP masquées', 'PHP errors hidden'), T('display_errors désactivé.', 'display_errors is off.')],
  'audit:tokens': ['Apache', T('Ajoute « ServerTokens Prod » et « ServerSignature Off » dans httpd.conf.', 'Add "ServerTokens Prod" and "ServerSignature Off" to httpd.conf.'), T("Version d'Apache masquée", 'Apache version hidden'), '']
};
function audit() {
  const open = issues(), checks = [], ok = (category, title, detail) => checks.push({ level: 'ok', category, title, detail, fix: '', key: '' });
  for (const i of open.filter(i => i.id.startsWith('audit:'))) checks.push({ level: i.level, category: FIXES[i.id][0], title: i.title, detail: i.detail, fix: FIXES[i.id][1], key: i.id.slice(6) });
  for (const x of S.sites) if (x.local && x.certDays < 14) checks.push({ level: 'warning', category: 'HTTPS', title: T(`Certificat bientôt expiré : ${x.host}`, `Certificate expiring soon: ${x.host}`), detail: T(`Encore ${x.certDays} jours.`, `Valid for ${x.certDays} more days.`), fix: T('Lance le renouvellement depuis la page Sites.', 'Run the renewal from the Sites page.'), key: '' });
  if (!S.totp) checks.push({ level: 'info', category: 'Vigie', title: T('Connexion en deux étapes inactive', 'Two-step sign-in is off'), detail: T('Un code du téléphone protège Vigie si ton mot de passe fuite.', 'A code from your phone protects Vigie if your password leaks.'), fix: T('Active-la dans Réglages.', 'Turn it on in Settings.'), key: '' });
  for (const [id, f] of Object.entries(FIXES)) if (S.fixed.has(id)) ok(f[0], f[2], f[3]);
  ok('Windows', T('Pare-feu actif', 'Firewall active'), T('Sur tous les profils.', 'On every profile.'));
  ok('Windows', T('Antivirus actif', 'Antivirus active'), T('Protection en temps réel de Defender.', 'Defender real-time protection.'));
  ok('Windows', T('Windows à jour', 'Windows up to date'), T('Dernière mise à jour il y a 6 jours.', 'Last update 6 days ago.'));
  ok('MySQL', T('Tous les comptes ont un mot de passe', 'Every account has a password'), '');
  ok('Apache', T('Liste des dossiers masquée', 'Directory listing hidden'), T('Aucun « Options Indexes » actif.', 'No active "Options Indexes".'));
  for (const x of S.sites) if (x.local && x.certDays >= 14) ok('HTTPS', T('Certificat valide : ', 'Certificate valid: ') + x.host, T(`Encore ${x.certDays} jours.`, `Valid for ${x.certDays} more days.`));
  const order = ['critical', 'warning', 'info', 'ok'], cost = { critical: 20, warning: 7, info: 1, ok: 0 };
  return { time: S.audited ?? start - 20 * MIN, score: Math.max(0, 100 - checks.reduce((n, c) => n + cost[c.level], 0)), checks: checks.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level)) };
}

/* ---------- Orders ---------- */
const DAYS = T(['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
function sentence(o) {
  const w = o.when, hold = w.minutes > 0 ? T(` pendant ${w.minutes} min`, ` for ${w.minutes} min`) : '';
  const when = {
    'site-down': () => (w.target ? hostOf(w.target) : T('un site', 'a site')) + T(' est en panne', ' is down') + hold, 'service-down': () => shortName(w.target) + T(' est arrêté', ' is stopped') + hold,
    cpu: () => T(`le processeur dépasse ${w.value} %`, `the CPU is above ${w.value}%`) + hold, ram: () => T(`la mémoire dépasse ${w.value} %`, `the memory is above ${w.value}%`) + hold, disk: () => T(`un disque dépasse ${w.value} %`, `a drive is above ${w.value}%`),
    traffic: () => T(`le trafic dépasse ${w.value} requêtes/s`, `traffic is above ${w.value} requests/s`) + hold, attacks: () => T(`${w.value} attaques en ${w.minutes || 1} min`, `${w.value} attacks in ${w.minutes || 1} min`), cert: () => T(`un certificat expire dans moins de ${w.value} jours`, `a certificate expires in less than ${w.value} days`),
    time: () => T('à ', 'at ') + w.at + (w.days?.length ? T(' le ', ' on ') + [...w.days].sort((a, b) => (a + 6) % 7 - (b + 6) % 7).map(d => DAYS[d]).join(', ') : T(' tous les jours', ' every day'))
  }[w.type]();
  const name = d => ({ restart: T('redémarrer ', 'restart ') + shortName(d.target), start: T('démarrer ', 'start ') + shortName(d.target), clean: T('faire le ménage', 'clean up'), backup: T('sauvegarder', 'back up'), lockdown: T(`couper Internet ${d.minutes} min`, `cut the Internet for ${d.minutes} min`), renew: T('renouveler les certificats', 'renew the certificates'), maintenance: T('mettre en maintenance ', 'put under maintenance ') + hostOf(d.target ?? ''), alert: T('me prévenir', 'notify me'), report: T('envoyer le bilan', 'send the report'), 'restart-server': T('redémarrer le serveur', 'restart the server') })[d.type];
  return when[0].toUpperCase() + when.slice(1) + ' → ' + o.do.map(name).join(', ');
}
let orderId = 0;
const order = (when, dos, more) => ({ id: 'o' + ++orderId, on: true, when: { target: '', value: 0, minutes: 0, at: '', days: [], ...when }, do: dos.map(d => ({ target: '', minutes: 0, ...d })), created: start - 12 * DAY, lastRun: 0, runs: 0, lastOk: true, lastResult: '', ...more });
S.orders = [
  order({ type: 'site-down', minutes: 3 }, [{ type: 'restart', target: 'apache' }, { type: 'alert' }], { lastRun: start - 7.1 * HOUR, runs: 2, lastResult: T('Apache (serveur web) redémarré.', 'Apache (web server) restarted.') }),
  order({ type: 'attacks', value: 200, minutes: 5 }, [{ type: 'lockdown', minutes: 30 }, { type: 'alert' }]),
  order({ type: 'time', at: '05:00' }, [{ type: 'clean' }], { lastRun: at(5), runs: 12, lastResult: T('3,2 Go libérés', '3.2 GB freed') })
];

/* ---------- Files ---------- */
const file = (name, size, days, content) => ({ name, dir: false, size, modified: start - days * DAY, content }), folder = (name, days) => ({ name, dir: true, size: 0, modified: start - days * DAY });
const INDEX = "<?php\n$title = 'Example shop';\nrequire 'inc/header.php';\n?>\n<h1><?= htmlspecialchars($title) ?></h1>\n<p>Welcome aboard.</p>\n";
const FILES = {
  'htdocs|': [folder('blog', 3), folder('shop', .7), folder('www', 9), file('index.php', 412, 40, INDEX), file('robots.txt', 58, 90, 'User-agent: *\nDisallow: /admin/\n'), file('archive-2025.zip', 184e6, 40)],
  'htdocs|shop': [folder('css', 20), folder('images', 2), folder('inc', 20), file('.env', 96, 60, 'APP_ENV=production\nDB_NAME=shop\n'), file('index.php', 1840, .7, INDEX), file('cart.php', 5320, .7, "<?php\nsession_start();\n$cart = $_SESSION['cart'] ?? [];\n")],
  'htdocs|blog': [file('index.php', 2210, 1, "<?php\nrequire 'inc/db.php';\n$article = read_article($_GET['id'] ?? 1);\n")], 'htdocs|www': [file('index.html', 980, 9, '<!DOCTYPE html>\n<title>Example</title>\n<h1>Example</h1>\n'), folder('css', 9)]
};
const CONFIG = { 'httpd.conf': 'ServerRoot "C:/xampp/apache"\nListen 80\nDocumentRoot "C:/xampp/htdocs"\n<Directory "C:/xampp/htdocs">\n    AllowOverride All\n    Require all granted\n</Directory>\n', 'php.ini': '[PHP]\ndisplay_errors=On\nmemory_limit=512M\nupload_max_filesize=64M\n', 'my.ini': '[mysqld]\nport=3306\nbind-address="127.0.0.1"\n' };
const list = (root, path) => FILES[`${root}|${path}`] ??= [];
const split = path => { const i = path.lastIndexOf('\\'); return i < 0 ? ['', path] : [path.slice(0, i), path.slice(i + 1)]; };
const entry = (root, path) => { const [dir, name] = split(path); return list(root, dir).find(f => f.name === name); };
function put(root, path, content, size) { const [dir, name] = split(path), f = entry(root, path), v = { size: size ?? content.length, content, modified: Date.now() }; f ? Object.assign(f, v) : list(root, dir).push({ name, dir: false, ...v }); }

/* ---------- Pages ---------- */
const accessRow = (time, attacker) => {
  if (attacker) { const kind = pick(attacker.kinds); return { time, ip: attacker.ip, vhost: '', method: 'GET', path: pick(TRICKS[kind]), status: pick([403, 404]), bytes: 196, referer: '-', agent: pick(['python-requests/2.32', 'sqlmap/1.9', 'zgrab/0.x']), source: 'access.log', threat: RULE[kind] }; }
  const v = rnd();
  return { time, ip: pick(VISITORS), vhost: '', method: rnd() > .88 ? 'POST' : 'GET', path: pick(PATHS), status: v > .985 ? 500 : v > .95 ? 404 : v > .9 ? 304 : 200, bytes: Math.floor(400 + rnd() * 90000), referer: '-', agent: pick(AGENTS), source: 'access.log', threat: null };
};
const access = Array.from({ length: 150 }, (_, i) => accessRow(start - i * 6500, i % 13 === 5 ? S.attackers[2] : null));
function webStats(minutes) {
  const n = 60, now = Date.now(), step = minutes * MIN / n, timeline = Array.from({ length: n }, (_, i) => { const t = now - (n - 1 - i) * step, k = sampleAt(t).rps * step / 1000; return { t, ok: Math.round(k * .84), redirect: Math.round(k * .08), clientError: Math.round(k * (i % 19 === 7 ? .3 : .05)), serverError: i > 40 && i % 7 === 0 ? Math.ceil(k * .02) : 0 }; });
  const sum = k => timeline.reduce((a, d) => a + d[k], 0), total = sum('ok') + sum('redirect') + sum('clientError') + sum('serverError'), rank = (keys, share) => keys.map((key, i) => ({ key, count: Math.max(1, Math.round(total * share / (i + 1.4))), bytes: Math.round(total * share * 21e3 / (i + 1)), errors: Math.round(total * share * .04 / (i + 1)) }));
  return { total, visitors: Math.round(total / 14), bytes: total * 31e3, ok: sum('ok'), redirect: sum('redirect'), clientError: sum('clientError'), serverError: sum('serverError'), timeline, ips: rank([...VISITORS, '203.0.113.77'], .12), paths: rank(PATHS, .3), agents: rank(AGENTS, .42) };
}
const DESCRIBE = { start: T('démarré', 'started'), stop: T('arrêté', 'stopped'), restart: T('redémarré', 'restarted'), 'install-service': T('installé comme service', 'installed as a service') };
function timeline(from) {
  const out = S.alerts.map(a => ({ time: a.time, kind: 'seen', level: a.severity, by: 'vigie', title: a.title, detail: a.message, count: 1, ok: true }));
  for (const a of S.actions) { const m = /^(start|stop|restart|install-service) (apache|mysql)$/.exec(a.action); out.push({ time: a.time, kind: 'done', level: a.ok ? 'ok' : 'warning', by: a.ip === 'vigie' ? 'vigie' : 'you', title: m ? `${shortName(m[2])} ${DESCRIBE[m[1]]}` : a.action[0].toUpperCase() + a.action.slice(1), detail: a.detail, count: 1, ok: a.ok }); }
  const group = (rows, title) => { const g = new Map(); for (const r of rows) { const k = r.ip + Math.floor(r.time / 1800000), e = g.get(k); e ? e.count++ : g.set(k, { time: r.time, kind: 'seen', level: 'warning', by: 'vigie', title: title ?? r.rule, detail: r.ip, count: 1, ok: true }); } out.push(...g.values()); };
  group(S.threats);
  group(LOGINS.filter(l => !l.success), T('Mots de passe Windows essayés', 'Windows passwords tried'));
  return out.filter(e => e.time >= from).sort((a, b) => b.time - a.time);
}
const PROGRAMS = [['httpd.exe', 'C:\\xampp\\apache\\bin', 182, 7.2], ['mysqld.exe', 'C:\\xampp\\mysql\\bin', 421, 4.1], ['VigieServeur.exe', 'C:\\Program Files\\Vigie', 96, .8], ['php-cgi.exe', 'C:\\xampp\\php', 74, 2.6], ['MsMpEng.exe', 'C:\\ProgramData\\Microsoft\\Windows Defender', 238, 1.4, 1], ['explorer.exe', 'C:\\Windows', 143, .3], ['svchost.exe', 'C:\\Windows\\System32', 61, .2, 1], ['System', '', 12, .5, 1], ['node.exe', 'C:\\Program Files\\nodejs', 118, 1.1], ['TeamSpeak.exe', 'C:\\Program Files\\TeamSpeak', 64, .4], ['spoolsv.exe', 'C:\\Windows\\System32', 14, 0]];
const killed = new Set();
const J = {
  '/api/health': () => ({ app: 'Vigie', version: VERSION, name: MACHINE, lang }),
  '/api/me': () => ({ machine: MACHINE, version: VERSION, account: 'Admin', os: 'Windows 11', lang, langChoice: 'auto', simulate: false, client: ME, totp: S.totp, terminalUntil: S.terminal, publicIp: '203.0.113.5', xampp: 'C:\\xampp', service: true }),
  '/api/overview': () => ({
    sample: sampleAt(Date.now()), totalMemory: 16 * GB, freeMemory: 6.4 * GB, disks: disks(), uptime: 9.2 * 86400 + (Date.now() - start) / 1000, cores: 8, processCount: 214, established: 38, listening: 41, components: S.components, sites: siteList(), bans: S.bans.length, lockdown: !!S.lockdown, attacks: S.threats.length, loginFailures: 12, alerts: S.alerts.slice(0, 8),
    interfaces: [{ name: 'Ethernet', type: 'Ethernet', address: '192.168.1.10', speed: 1e9, rateIn: sampleAt(Date.now()).in, rateOut: sampleAt(Date.now()).out, totalIn: 83 * GB, totalOut: 212 * GB }]
  }),
  '/api/history': q => history(q.get('range')),
  '/api/todo': issues,
  '/api/timeline': q => ({ entries: timeline(Number(q.get('from')) || Date.now() - DAY) }),
  '/api/watch': q => {
    const from = Number(q.get('from')) || Date.now() - DAY, seen = S.threats.filter(t => t.time >= from);
    return { from, to: Date.now(), attacks: seen.length, attackers: new Set(seen.map(t => t.ip)).size, banned: S.bans.filter(b => b.created >= from).length, failures: LOGINS.filter(l => !l.success && l.time >= from).length, handled: S.actions.filter(a => a.ip === 'vigie' && a.time >= from).length, alerts: S.alerts.filter(a => a.severity !== 'info' && a.time >= from).length, sites: S.sites.length, sitesDown: S.sites.filter(x => x.state === 'error').length };
  },
  '/api/orders': () => ({ items: S.orders.map(o => ({ ...o, text: sentence(o) })), lockdownUntil: 0 }),
  '/api/sites': () => ({ sites: siteList(), acme: { kind: 'win-acme', path: 'C:\\win-acme\\wacs.exe' } }),
  '/api/sites/versions': q => S.versions[q.get('url')] ?? [], '/api/sites/why': q => why(q.get('url')),
  '/api/security': () => ({ attackers: [...S.attackers].sort((a, b) => b.last - a.last).map(a => ({ ip: a.ip, score: a.score, hits: a.hits, first: a.last - a.hits * 4000, last: a.last, rules: a.kinds.map(k => RULE[k]), lastPath: TRICKS[a.kinds[0]][0], banned: a.banned, exempt: false })), events: S.threats.slice(0, 100), bans: S.bans, lockdown: !!S.lockdown, autoBan: S.settings.autoBan, rdpProtection: S.settings.rdpProtection, logins: LOGINS, problem: null, publicIp: '203.0.113.5' }),
  '/api/audit': audit,
  '/api/backups': () => ({ ...S.backup, settings: S.settings.backup }),
  '/api/backups/contents': () => ({ folders: [['htdocs/blog', 'blog', 96, 412], ['htdocs/shop', 'shop', 812, 2140], ['htdocs/www', 'www', 44, 118], ['apache/conf', T('Configuration Apache', 'Apache configuration'), .4, 21]].map(([id, name, size, files]) => ({ id, name, size: size * MB, files, exists: true })), databases: ['blog', 'shop'] }),
  '/api/mysql': () => component('mysql').running ? {
    status: { Uptime: 794880, Threads_connected: 7, Threads_running: 2, Questions: 4820113 + Math.round((Date.now() - start) / 40), Slow_queries: 3, Aborted_connects: 11, Max_used_connections: 42 },
    databases: { columns: ['Name', 'TableCount', 'Bytes'], rows: [['shop', '42', '181234688'], ['blog', '18', '23412224'], ['mysql', '31', '2621440']] },
    processes: { columns: ['Id', 'User', 'db', 'Command', 'Time', 'Info'], rows: [['12', 'shop', 'shop', 'Query', '0', 'SELECT * FROM products WHERE stock > 0 ORDER BY sold DESC LIMIT 24'], ['15', 'blog', 'blog', 'Sleep', '124', 'NULL']] }
  } : { error: "ERROR 2002 (HY000): Can't connect to MySQL server on '127.0.0.1' (10061)" },
  '/api/xampp': () => ({ root: 'C:\\xampp', components: S.components, ports: [80, 443] }), '/api/clean': () => CLEAN, '/api/space': space,
  '/api/lan': () => ({ ...S.lan, devices: S.lan.devices.map(d => ({ ...d, lastSeen: d.online ? S.lan.last : d.seen })) }),
  '/api/settings': () => ({ ...S.settings, totp: S.totp }), '/api/services': () => S.services,
  '/api/processes': () => PROGRAMS.map(([name, path, memory, cpu, locked], i) => ({ pid: 400 + i * 733, name, cpu: Math.round(cpu * (.6 + .8 * rnd()) * 10) / 10, memory: Math.round(memory * MB * (.97 + .06 * rnd())), threads: 6 + i * 5, started: start - DAY, path: path && path + '\\' + name, protected: !!locked })).filter(p => !killed.has(p.pid)),
  '/api/connections': () => Array.from({ length: 28 }, (_, i) => { const listen = i < 5; return { proto: 'TCP', local: '192.168.1.10', localPort: [80, 443, 3306, 9443, 3389][listen ? i : i % 2], remote: listen ? '0.0.0.0' : i % 9 === 0 ? ME : VISITORS[i % VISITORS.length], remotePort: listen ? 0 : 40000 + i * 311, state: listen ? 'LISTENING' : 'ESTABLISHED', pid: 400, process: listen ? ['httpd', 'httpd', 'mysqld', 'VigieServeur', 'svchost'][i] : i % 9 === 0 ? 'VigieServeur' : 'httpd' }; }),
  '/api/web/stats': q => webStats(Number(q.get('minutes')) || 60),
  '/api/web/access': q => { const f = (q.get('filter') || '').toLowerCase(); return access.filter(e => !f || `${e.ip} ${e.path} ${e.agent} ${e.status} ${e.threat ?? ''}`.toLowerCase().includes(f)).slice(0, Number(q.get('count')) || 150); },
  '/api/web/errors': () => ({ files: ['C:\\xampp\\apache\\logs\\error.log'], lines: errorLines() }), '/api/alerts': () => S.alerts, '/api/actions': () => S.actions,
  '/api/events': () => ({ system: [...Array.from({ length: 4 }, (_, i) => ({ time: start - (7 + i) * HOUR, level: 'error', source: 'Service Control Manager', id: 7031, message: T("Le service Spouleur d'impression s'est arrêté de manière inattendue.", 'The Print Spooler service stopped unexpectedly.') })), { time: start - 15 * HOUR, level: 'warning', source: 'Disk', id: 153, message: T("L'opération sur le disque 1 a été relancée.", 'The IO operation on disk 1 was retried.') }] }),
  '/api/files/roots': () => [{ id: 'htdocs', label: 'Sites (htdocs)', path: 'C:\\xampp\\htdocs' }, { id: 'extra0', label: 'D:\\sites', path: 'D:\\sites' }],
  '/api/files/list': q => list(q.get('root'), q.get('path') ?? '').map(({ content, ...f }) => f).sort((a, b) => b.dir - a.dir || a.name.localeCompare(b.name)),
  '/api/files/text': q => ({ content: entry(q.get('root'), q.get('path'))?.content ?? CONFIG[split(q.get('path'))[1]] ?? `# ${split(q.get('path'))[1]}\n` }), '/api/files/trash': () => S.trash
};
const REAL = T('Démo : rien n’est fait pour de vrai.', 'Demo: nothing is done for real.');
const say = message => ({ message });
/** What the buttons do: each one changes what the server remembers, and answers like the real one. */
const DO = {
  '/api/login': () => ({}), '/api/logout': () => ({}), '/api/audit/run': () => { S.audited = Date.now(); return audit(); },
  '/api/todo/fix': b => say(fix(b.id)), '/api/todo/fix-all': () => issues().filter(i => i.safe && !i.ignored).map(i => ({ id: i.id, title: i.title, ok: true, message: fix(i.id) })),
  '/api/todo/ignore': b => { b.on ? S.ignored.add(b.id) : S.ignored.delete(b.id); return say(b.on ? T('Mis de côté.', 'Set aside.') : T('De nouveau suivi.', 'Tracked again.')); },
  '/api/lockdown': b => say(lockdown(b.on)), '/api/xampp/watch': b => say(watch(b.id, b.on)), '/api/xampp/configtest': () => ({ ok: true, message: 'Syntax OK' }),
  '/api/orders/save': b => { const old = S.orders.find(o => o.id === b.id), o = old ?? order(b.when, b.do, { created: Date.now() }); if (old) Object.assign(old, { when: b.when, do: b.do }); else S.orders.unshift(o); did(T('consigne enregistrée', 'order saved'), sentence(o)); return say(T('Consigne enregistrée.', 'Order saved.')); },
  '/api/orders/toggle': b => { S.orders.find(o => o.id === b.id).on = b.on; return say(b.on ? T('Consigne activée.', 'Order turned on.') : T('Consigne en pause.', 'Order paused.')); },
  '/api/orders/delete': b => { S.orders = S.orders.filter(o => o.id !== b.id); return say(T('Consigne supprimée.', 'Order deleted.')); },
  '/api/orders/run': b => {
    const o = S.orders.find(x => x.id === b.id), run = { restart: d => component(d.target) ? power(d.target, 'restart') : REAL, start: d => component(d.target) ? power(d.target, 'start') : REAL, clean: () => clean(CLEAN.filter(i => i.default).map(i => i.id)), backup: () => { runBackup(); return T('sauvegarde lancée', 'backup started'); }, lockdown: () => lockdown(true), renew: () => renew(), maintenance: d => { findSite(d.target).maintenance = true; return hostOf(d.target); }, alert: () => T('prévenu', 'notified'), report: () => T('bilan envoyé', 'report sent') };
    const text = o.do.map(d => run[d.type]?.(d) ?? REAL).join(' ');
    Object.assign(o, { lastRun: Date.now(), runs: o.runs + 1, lastOk: true, lastResult: text });
    return say(text);
  },
  '/api/sites/check': () => say(T('Sites vérifiés.', 'Sites checked.')),
  '/api/sites/create': b => { const x = site(`http://${b.domain.replace(/^https?:\/\//, '').toLowerCase()}/`, { managed: true, ms: 12, docRoot: 'C:/xampp/htdocs/' + (b.folder || b.domain), dns: '', pointsHere: null, history: [12] }); S.sites.push(x); did(T('site créé', 'site created'), x.host); return say(T(`${x.host} est créé et répond sur ce serveur.`, `${x.host} is created and answers on this server.`)); },
  '/api/sites/delete': b => { const x = findSite(b.url); S.sites = S.sites.filter(s => s !== x); did(T('site retiré', 'site removed'), x.host); return say(T(`${x.host} est retiré.`, `${x.host} is removed.`)); },
  '/api/sites/add': b => { const url = /^https?:/.test(b.url) ? b.url : 'https://' + b.url; S.sites.push(site(url.replace(/\/?$/, '/'), { local: false, manual: true, dns: '', pointsHere: null, history: [95] })); return say(T('Site ajouté.', 'Site added.')); },
  '/api/sites/remove': b => { S.sites = S.sites.filter(x => x.url !== b.url); return say(T('Site retiré.', 'Site removed.')); },
  '/api/sites/maintenance': b => { const x = findSite(b.url); x.maintenance = b.on; did(b.on ? 'maintenance' : T('maintenance terminée', 'maintenance ended'), x.host); return say(b.on ? T(`${x.host} affiche la page de maintenance. Toi, sur le réseau local, tu vois toujours le vrai site.`, `${x.host} shows the maintenance page. On the local network, you still see the real site.`) : T(`${x.host} est de nouveau ouvert.`, `${x.host} is open again.`)); },
  '/api/sites/snapshot': b => { const x = findSite(b.url); keep(x, T('Gardée à la main', 'Kept by hand')); return say(T(`Version de ${x.host} gardée.`, `Version of ${x.host} kept.`)); },
  '/api/sites/rollback': b => { const x = findSite(b.url); keep(x, T('Avant un retour en arrière', 'Before a rollback')); if (x.state !== 'online') repair(x); did(T('retour à une version', 'rolled back'), x.host); return say(T(`${x.host} est revenu à cette version.`, `${x.host} is back to this version.`)); },
  '/api/sites/renew': () => say(renew()), '/api/sites/deploy': (b, q) => say(deploy(q.get('url'), q.get('name'))),
  '/api/bans': b => { ban(b.ip, b.reason, 'manual', b.hours); return say(T('Adresse bannie.', 'Address banned.')); },
  '/api/bans/remove': b => { S.bans = S.bans.filter(x => x.ip !== b.ip); const a = S.attackers.find(x => x.ip === b.ip); if (a) a.banned = false; return say(T('Adresse débloquée.', 'Address unblocked.')); },
  '/api/backups/run': () => say(runBackup() ? T('Sauvegarde lancée.', 'Backup started.') : T('Une sauvegarde est déjà en cours.', 'A backup is already running.')),
  '/api/backups/remove': b => { S.backup.files = S.backup.files.filter(f => f.name !== b.name); return say(T('Sauvegarde supprimée.', 'Backup deleted.')); },
  '/api/backups/restore': b => { const what = [...b.folders.map(f => f.split('/').pop()), ...b.databases].join(', '); did(T('restauré depuis une sauvegarde', 'restored from a backup'), `${what} (${b.name})`); if (b.folders.includes('htdocs/blog')) { const x = findSite('https://blog.example.net/'); if (x?.state === 'error') repair(x); } return say(T('Restauré : ', 'Restored: ') + what + T(". L'état d'avant est gardé.", '. The previous state is kept.')); },
  '/api/clean': b => say(clean(b.ids)), '/api/space/scan': b => { Object.assign(S.space, { root: b.path || 'C:\\', until: Date.now() + 2400, time: Date.now() + 2400 }); return say(T('Analyse lancée.', 'Scan started.')); }, '/api/space/cancel': () => { S.space.until = 0; return say(T('Analyse arrêtée.', 'Scan stopped.')); },
  '/api/services': b => { const x = S.services.find(s => s.name === b.name); x.status = b.action === 'stop' ? 'stopped' : 'running'; did('service ' + b.action, x.display); return say(REAL); },
  '/api/processes/kill': b => { killed.add(b.pid); return say(T('Processus arrêté.', 'Process stopped.')); },
  '/api/files/text': b => { put(b.root, b.path, b.content); return say(T('Enregistré. Une copie de l’ancien est gardée.', 'Saved. A copy of the old one is kept.')); },
  '/api/files/upload': (b, q) => { put(q.get('root'), [q.get('path'), q.get('name').replaceAll('/', '\\')].filter(Boolean).join('\\'), undefined, 2048); return say(T('Fichier envoyé.', 'File uploaded.')); },
  '/api/files/mkdir': b => { const [dir, name] = split(b.path); list(b.root, dir).push({ name, dir: true, size: 0, modified: Date.now() }); return say(T('Dossier créé.', 'Folder created.')); },
  '/api/files/rename': b => { entry(b.root, b.path).name = b.name; return say(T('Renommé.', 'Renamed.')); }, '/api/files/extract': () => say(REAL),
  '/api/files/delete': b => { const [dir, name] = split(b.path), f = entry(b.root, b.path); S.trash.unshift({ id: 't' + Date.now(), name, original: b.path, deleted: Date.now(), root: b.root, f }); FILES[`${b.root}|${dir}`] = list(b.root, dir).filter(x => x !== f); return say(T('Mis à la corbeille.', 'Moved to the trash.')); },
  '/api/files/restore': b => { const t = S.trash.find(x => x.id === b.id); S.trash = S.trash.filter(x => x !== t); list(t.root, split(t.original)[0]).push(t.f); return say(T('Remis à sa place.', 'Put back in place.')); },
  '/api/lan/scan': () => { S.lan.scanning = true; later(2500, () => { Object.assign(S.lan, { scanning: false, last: Date.now() }); tell('lan', {}); }); return say(T('Recherche lancée.', 'Search started.')); },
  '/api/lan/name': b => { S.lan.devices.find(d => d.mac === b.mac).name = b.name; return say(T('Nom enregistré.', 'Name saved.')); }, '/api/lan/forget': b => { S.lan.devices = S.lan.devices.filter(d => d.mac !== b.mac); return say(T('Appareil oublié.', 'Device forgotten.')); },
  '/api/lan/wake': b => { later(3000, () => { Object.assign(S.lan.devices.find(d => d.mac === b.mac), { online: true, pingMs: 8 }); tell('lan', {}); }); return say(T('Signal de réveil envoyé.', 'Wake signal sent.')); },
  '/api/tools': b => ({ output: { ping: Array.from({ length: 4 }, () => T(`Réponse de ${b.host} : temps=${4 + Math.floor(rnd() * 9)} ms`, `Reply from ${b.host}: time=${4 + Math.floor(rnd() * 9)} ms`)).join('\n'), port: T(`Le port ${b.port} de ${b.host} est ouvert.`, `Port ${b.port} on ${b.host} is open.`), dns: `${b.host} → 203.0.113.5`, trace: `1   1 ms  192.168.1.1\n2   8 ms  198.51.100.1\n3  12 ms  ${b.host}` }[b.tool] }),
  '/api/settings': b => { const { backupEnabled, backupMySql, backupHour, backupKeep, backupFolder, password, mySqlPassword, discordWebhook, ...rest } = b, k = S.settings.backup; Object.assign(S.settings, rest); if (backupHour != null) Object.assign(k, { enabled: backupEnabled, includeMySql: backupMySql, hour: backupHour, keep: backupKeep, folder: backupFolder }); return say(T('Réglages enregistrés.', 'Settings saved.')); },
  '/api/alerts/clear': () => { S.alerts.length = 0; return say(T('Alertes effacées.', 'Alerts cleared.')); }, '/api/alerts/test': () => say(REAL),
  '/api/terminal/enable': () => { S.terminal = Date.now() + 30 * MIN; return say(T('Console ouverte pour 30 minutes.', 'Console opened for 30 minutes.')); }, '/api/terminal/disable': () => { S.terminal = 0; return say(T('Console fermée.', 'Console closed.')); },
  '/api/terminal/run': b => ({ output: T('Démo : la commande n’est pas lancée.\n', 'Demo: the command is not run.\n') }), '/api/totp/setup': () => ({ secret: 'DEMODEMODEMODEMO' }),
  '/api/totp/enable': () => { S.totp = true; return say(T('Double authentification activée.', 'Two-factor authentication turned on.')); }, '/api/totp/disable': () => { S.totp = false; return say(T('Double authentification désactivée.', 'Two-factor authentication turned off.')); }
};

/* ---------- Live events ---------- */
const NEWCOMERS = ['192.0.2.214', '198.51.100.140', '203.0.113.150', '198.51.100.66'];
function live(step) {
  settle();
  const now = Date.now(), out = [['tick', sampleAt(now)], ...S.news.splice(0)], seen = row => { access.unshift(row); if (access.length > 400) access.pop(); out.push(['access', row]); };
  if (!S.lockdown && component('apache').running) for (let i = 0; i < 1 + Math.floor(rnd() * 3); i++) seen(accessRow(now, null));
  // A newcomer tries its luck after 25 seconds, then every three minutes: Vigie bans it.
  if (step % 90 === 12 && S.settings.autoBan && !S.lockdown) {
    const kinds = pick([['sql'], ['file'], ['admin'], ['path']]), a = { ip: NEWCOMERS[Math.floor(step / 90) % NEWCOMERS.length], kinds, hits: 6, score: 150, banned: true, last: now }, name = RULE[kinds[0]];
    for (let i = 0; i < 3; i++) { const row = accessRow(now, a), t = { time: now, ip: a.ip, rule: name, score: 150, detail: `GET ${row.path} → ${row.status}`, banned: i === 2 }; seen(row); S.threats.unshift(t); out.push(['threat', t]); }
    S.attackers = [a, ...S.attackers.filter(x => x.ip !== a.ip)];
    ban(a.ip, name, 'auto');
    out.push(['bans', {}], ['alert', alert(now, 'warning', T('Attaquant banni', 'Attacker banned'), banText(a.ip, name))]);
  }
  return out;
}

return {
  /** Answer of the made-up server: { status, body, wait } where wait is how long the real one would take, in ms. */
  answer(method, path, params, body = {}) {
    settle();
    const act = method === 'POST' && (DO[path] ?? (/^\/api\/xampp\/(apache|mysql)\/(start|stop|restart|install-service)$/.test(path) ? () => say(power(...path.split('/').slice(3))) : () => say(REAL)));
    const run = act || J[path];
    if (!run) return { status: 404, body: '{"error":"unknown"}', wait: 0 };
    return { status: 200, body: JSON.stringify(act ? act(body, params) : run(params)), wait: path === '/api/todo/fix-all' ? 1600 : act ? 250 : 0 };
  },
  /** What happened since the last call: a list of [type, data]. Call it every 2 seconds with a growing number. */
  live
};
}
if (typeof module === 'object') module.exports = createDemo;
