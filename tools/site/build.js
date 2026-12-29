// Builds the website into _site/: the pages of site/pages, plus the interface running with the demo data.
// Usage: node tools/site/build.js [--serve]
//        node tools/site/build.js --announce   tells search engines about the pages, once they are online
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const out = path.join(root, '_site');
const BASE = 'https://xjghnxhlh.github.io/Vigie/';
const REPO = 'https://github.com/xjghnxhlh/Vigie';
const VIDEO = 'WUv8QILIIJY';
const VERSION = '2.0.0'; // the release that the pages offer
const PICTURES = ['home-day', 'orders', 'why', 'security', 'audit'];
const INDEXNOW_KEY = 'e77dadda711911b16177a2b976fa1579'; // public by design: proves to search engines that the site announces its own pages

const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');
const write = (file, text) => { const f = path.join(out, file); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const copy = (from, to) => { const f = path.join(out, to); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.copyFileSync(path.join(root, from), f); };
/** Replaces text that must be there, so that a change in the interface cannot silently break the demo. */
const swap = (text, from, to) => { if (!text.includes(from)) throw new Error('not found: ' + from); return text.replaceAll(from, to); };
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const UI = {
  en: {
    home: '', demo: 'demo/', release: `${REPO}/releases/tag/v${VERSION}`, readme: REPO,
    nav: { demo: 'Live demo', features: 'Features', install: 'Install', guides: 'Guides' },
    footer: 'Vigie is free. The interface and the tools are open source under the MIT license.',
    issues: 'Report a problem', download: 'Download', skip: 'Skip to content',
    demoBar: 'Demo with made-up data', demoGet: 'Get Vigie', demoText: 'Demo: there is no file to download.'
  },
  fr: {
    home: 'fr/', demo: 'fr/demo/', release: `${REPO}/releases/tag/v${VERSION}`, readme: `${REPO}/blob/main/README.fr.md`,
    nav: { demo: 'Démo en ligne', features: 'Fonctions', install: 'Installer', guides: 'Guides' },
    footer: "Vigie est gratuit. L'interface et les outils sont open source, sous licence MIT.",
    issues: 'Signaler un problème', download: 'Télécharger', skip: 'Aller au contenu',
    demoBar: 'Démo avec des données fictives', demoGet: 'Obtenir Vigie', demoText: "Démo : il n'y a pas de fichier à télécharger."
  }
};

/** The coastline of the interface, lying down: the land above, the sea below. */
const COAST = (() => {
  const line = down => { let d = ''; for (let x = 0; x <= 1440; x += 12) d += `${x ? 'L' : 'M'}${x} ${(30 + down + 9 * Math.sin(x / 71) + 6 * Math.sin(x / 29 + 1) + 5 * Math.sin(x / 173 + 2)).toFixed(1)}`; return d; };
  return `<svg class="coast" viewBox="0 0 1440 84" preserveAspectRatio="none" aria-hidden="true"><path class="shoal" d="${line(17)}V0H0Z"/><path class="land" d="${line(0)}V0H0Z"/><path class="shore" d="${line(0)}"/><path class="depth" d="${line(26)}"/></svg>`;
})();

/* ---------- Pages ---------- */
function pages() {
  const list = [];
  for (const lang of ['en', 'fr']) {
    const dir = path.join(root, 'site', 'pages', lang === 'fr' ? 'fr' : '');
    for (const sub of ['', 'guides']) {
      const folder = path.join(dir, sub);
      for (const file of fs.readdirSync(folder).filter(f => f.endsWith('.html'))) {
        const [, meta, body] = fs.readFileSync(path.join(folder, file), 'utf8').match(/^<!--(\{[\s\S]*?\})-->\r?\n([\s\S]*)$/);
        const name = file.replace('.html', '');
        const id = [sub, name === 'index' ? '' : name].filter(Boolean).join('/');
        list.push({ lang, id, url: UI[lang].home + (id ? id + '/' : ''), body, ...JSON.parse(meta) });
      }
    }
  }
  return list;
}

function layout(page, all) {
  const t = UI[page.lang], other = page.lang === 'en' ? 'fr' : 'en';
  const twin = all.find(p => p.lang === other && p.key === page.key);
  const up = '../'.repeat(page.url.split('/').length - 1) || './';
  const home = up + t.home, image = `${BASE}img/share-${page.lang}.jpg`;
  const data = page.key === 'home' ? [{
    '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Vigie', description: page.description, url: BASE + page.url,
    applicationCategory: 'UtilitiesApplication', operatingSystem: 'Windows 10, Windows 11, Windows Server', softwareVersion: VERSION, inLanguage: ['en', 'fr'],
    downloadUrl: t.release, screenshot: `${BASE}img/${page.lang}/home-day.webp`, license: `${REPO}/blob/main/LICENSE`, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
  }] : [{
    '@context': 'https://schema.org', '@type': 'TechArticle', headline: page.title, description: page.description, inLanguage: page.lang,
    datePublished: '2026-12-19', dateModified: '2026-12-29', image, mainEntityOfPage: BASE + page.url
  }];
  const body = page.body.replace(/\{\{(\w+)\}\}/g, (_, k) => ({ up, home, coast: COAST, repo: REPO, release: t.release, readme: t.readme, demo: up + t.demo, video: VIDEO })[k] ?? (() => { throw new Error(`unknown {{${k}}} in ${page.url}`); })());
  return `<!DOCTYPE html>
<html lang="${page.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
<link rel="canonical" href="${BASE}${page.url}">
<link rel="alternate" hreflang="${page.lang}" href="${BASE}${page.url}">
<link rel="alternate" hreflang="${other}" href="${BASE}${twin.url}">
<link rel="alternate" hreflang="x-default" href="${BASE}${page.lang === 'en' ? page.url : twin.url}">
<meta property="og:type" content="${page.key === 'home' ? 'website' : 'article'}">
<meta property="og:site_name" content="Vigie">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${BASE}${page.url}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${up}icon.svg">
<link rel="stylesheet" href="${up}site.css">
<script src="${up}site.js"></script>
<script type="application/ld+json">${JSON.stringify(data)}</script>
</head>
<body>
<a class="skip" href="#content">${t.skip}</a>
<header class="top">
  <a class="brand" href="${home}"><img src="${up}icon.svg" width="26" height="26" alt="">Vigie</a>
  <nav>
    <a href="${home}#demo">${t.nav.demo}</a>
    <a href="${home}#features">${t.nav.features}</a>
    <a href="${home}#install">${t.nav.install}</a>
    <a href="${home}#guides">${t.nav.guides}</a>
    <a href="${t.readme}">GitHub</a>
  </nav>
  <a class="lang" href="${up}${twin.url}" hreflang="${other}" lang="${other}">${other.toUpperCase()}</a>
</header>
<main id="content">
${page.key === 'home' ? '' : COAST}${body}</main>
<footer>
  <p>${t.footer}</p>
  <p><a href="${t.readme}">GitHub</a> <a href="${t.release}">${t.download}</a> <a href="https://www.youtube.com/watch?v=${VIDEO}">YouTube</a> <a href="${REPO}/issues">${t.issues}</a></p>
</footer>
</body>
</html>
`;
}

/** IndexNow: Bing, Yandex, Seznam and others then visit the pages within days instead of weeks. */
async function announce() {
  const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(BASE).host, key: INDEXNOW_KEY, keyLocation: `${BASE}${INDEXNOW_KEY}.txt`, urlList: pages().map(p => BASE + p.url) })
  });
  console.log('IndexNow:', response.status, await response.text());
  if (!response.ok) process.exitCode = 1;
}

/* ---------- Demo ---------- */
const SCRIPTS = ['core.js', 'shell.js', 'home.js', 'sites.js', 'machine.js', 'pages.js'];
function demo(lang) {
  const t = UI[lang], dir = t.demo, up = '../'.repeat(dir.split('/').length - 1), other = lang === 'fr' ? 'en' : 'fr';
  let html = read('wwwroot', 'index.html');
  html = swap(html, '<html lang="fr">', `<html lang="${lang}">`);
  html = swap(html, 'href="/', 'href="');
  html = swap(html, 'src="/', 'src="');
  html = swap(html, '<title>Vigie</title>', `<title>Vigie — ${t.nav.demo}</title>\n<meta name="robots" content="noindex">`);
  html = swap(html, '<script src="core.js"></script>', `<script>const vigieLang = '${lang}', vigieText = ${JSON.stringify({ download: t.demoText })};</script>\n<script src="data.js"></script>\n<script src="demo.js"></script>\n<script src="core.js"></script>`);
  html = swap(html, '</body>', `<p class="demo-note">${t.demoBar}&nbsp;· <a href="${up}${t.home}" target="_top">${t.demoGet}</a></p>\n</body>`);
  write(dir + 'index.html', html);
  const changes = {
    // The address decides the language here, not the computer.
    'core.js': [["const langPref = () => { const v = localStorage.getItem('vigie-lang'); return v === 'fr' || v === 'en' ? v : 'auto'; };", `const langPref = () => '${lang}';`]],
    'shell.js': [['location.host', "'192.168.1.10:9443'"]],
    'sites.js': [['else location.href = `/api/files/download?${query(join(f.name))}`;', 'else vigieNoDownload();']],
    'pages.js': [["localStorage.setItem('vigie-lang', language.value); await api('/api/settings', { language: language.value }).catch(() => { }); location.reload();", `if (language.value === '${other}') location.href = '${up}${UI[other].demo}#settings'; else language.value = '${lang}';`]]
  };
  for (const file of SCRIPTS) write(dir + file, (changes[file] ?? []).reduce((text, [from, to]) => swap(text, from, to), read('wwwroot', file)));
  write(dir + 'app.css', read('wwwroot', 'app.css') + '\n' + read('tools', 'site', 'demo.css'));
  copy('wwwroot/icon.svg', dir + 'icon.svg');
  copy('tools/preview/data.js', dir + 'data.js');
  copy('tools/site/demo.js', dir + 'demo.js');
}

/* ---------- Build ---------- */
if (process.argv.includes('--announce')) return announce();
fs.rmSync(out, { recursive: true, force: true });
const all = pages();
for (const page of all) write(page.url + 'index.html', layout(page, all));
demo('en');
demo('fr');
// The site uses the themes of the interface itself.
const themes = read('wwwroot', 'app.css').match(/(:root, )?\[data-theme=(jour|crepuscule|nuit)\] \{[^}]*\}/g);
if (themes?.length !== 3) throw new Error('expected 3 themes in app.css');
write('site.css', themes.join('\n') + '\n' + read('site', 'site.css'));
copy('site/site.js', 'site.js');
copy('wwwroot/icon.svg', 'icon.svg');
fs.cpSync(path.join(root, 'site', 'img'), path.join(out, 'img'), { recursive: true });
for (const name of PICTURES) { copy(`assets/${name}.webp`, `img/en/${name}.webp`); copy(`assets/fr/${name}.webp`, `img/fr/${name}.webp`); }
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.map(p => `<url><loc>${BASE}${p.url}</loc></url>`).join('\n')}\n</urlset>\n`);
write(INDEXNOW_KEY + '.txt', INDEXNOW_KEY);
write('404.html', `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Page not found — Vigie</title><link rel="stylesheet" href="/Vigie/site.css"><script src="/Vigie/site.js"></script><main class="lost"><h1>Page not found</h1><p><a href="/Vigie/">Go to the Vigie home page</a></p></main></html>\n`);
console.log(`${all.length} pages and 2 demos in _site/`);

if (process.argv.includes('--serve')) {
  const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.xml': 'application/xml', '.txt': 'text/plain' };
  require('http').createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/Vigie\//, '/');
    const file = path.join(out, name.endsWith('/') ? name + 'index.html' : name);
    if (!file.startsWith(out + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  }).listen(9602, '127.0.0.1', () => console.log('http://127.0.0.1:9602/Vigie/'));
}
