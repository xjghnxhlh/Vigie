'use strict';

/* ---------- La coque : menu (la terre), pages (la mer), flux en direct ---------- */
const Pages = {};
const state = { me: null, page: null, key: '', stream: null, timer: null, unread: 0, since: 0 };
const SECTIONS = [
  ['home', T('Accueil', 'Home'), ['overview']],
  ['orders', T('Consignes', 'Orders'), ['orders']],
  ['globe', 'Sites', ['sites', 'traffic', 'files']],
  ['archive', T('Sauvegardes', 'Backups'), ['backups', 'mysql']],
  ['cpu', T('Machine', 'Machine'), ['machine', 'xampp', 'services', 'processes', 'cleanup']],
  ['shield', T('Défense', 'Defence'), ['security', 'audit']],
  ['net', T('Réseau', 'Network'), ['lan', 'connections']],
  ['list', T('Journal', 'Logbook'), ['journal', 'alerts', 'history', 'events']],
  ['sliders', T('Réglages', 'Settings'), ['settings', 'console']]
];

/** Le trait de côte : la terre du menu, puis deux lignes de fond, comme sur une carte marine. */
function coast() {
  const edge = [[0, 14], [70, 22], [130, 10], [200, 18], [250, 30], [310, 24], [380, 8], [450, 14], [520, 27], [590, 20], [650, 9], [730, 17], [800, 31], [870, 22], [940, 11], [1010, 19], [1080, 28], [1150, 15], [1200, 14]];
  const curve = shift => edge.map(([y, x], i) => {
    if (!i) return `${x + shift},0`;
    const [py, px] = edge[i - 1], m = (y - py) / 2;
    return `C${px + shift},${py + m} ${x + shift},${y - m} ${x + shift},${y}`;
  });
  const area = shift => { const c = curve(shift); return `M0,0 L${c[0]} ${c.slice(1).join(' ')} L0,1200Z`; };
  const line = shift => { const c = curve(shift); return `M${c[0]} ${c.slice(1).join(' ')}`; };
  return s('svg', { class: 'coast', viewBox: '0 0 72 1200', preserveAspectRatio: 'xMinYMin slice', 'aria-hidden': 'true' },
    s('path', { d: area(20), class: 'shoal' }), s('path', { d: line(29), class: 'depth' }), s('path', { d: area(0), class: 'land' }), s('path', { d: line(0), class: 'shore' }));
}
/** Le feu des cartes marines : une étoile et sa flamme magenta. Marque la page où l'on est. */
const beacon = () => s('svg', { class: 'beacon', viewBox: '0 0 26 16', 'aria-hidden': 'true' }, s('path', { d: 'M7 8C13 1 21 .5 25 3 22 8 15 11 7 8z', class: 'flare' }), s('path', { d: 'M5 3.5 6.2 6.7 9.6 6.8 6.9 8.9 7.9 12.2 5 10.3 2.1 12.2 3.1 8.9.4 6.8 3.8 6.7z', class: 'star' }));

function buildNav() {
  fill($('#nav'), coast(), h('div', { class: 'nav-in' },
    h('a', { class: 'brand', href: '#overview' }, logo(), h('b', {}, 'Vigie')),
    h('ul', {}, SECTIONS.map(([ico, name, keys]) => h('li', {}, h('a', { href: '#' + keys[0], 'data-keys': keys.join(' '), title: name }, icon(ico), h('span', {}, name), keys.includes('alerts') && h('em', { class: 'count', hidden: true }), beacon())))),
    h('div', { class: 'post' },
      h('div', { class: 'post-name' }, h('i', { class: 'live-dot' }), h('b', { title: location.host }, state.me.machine)),
      h('div', { class: 'post-live', id: 'live' }),
      h('div', { class: 'row tight' },
        desktop && iconButton('monitor', T('Bureau à distance', 'Remote desktop'), () => desktop.postMessage({ type: 'rdp' })),
        iconButton('theme', T('Apparence', 'Appearance'), () => dialog(T('Apparence', 'Appearance'), themePicker(), [CLOSE], true)),
        iconButton('logout', T('Se déconnecter', 'Sign out'), signOut)))));
}
async function signOut() { await api('/api/logout', {}).catch(() => { }); showLogin(); }

function setLive(ok) {
  document.body.classList.toggle('is-off', !ok);
  $('#offline').hidden = ok;
}
function setUnread(n) {
  state.unread = n;
  const el = $('#nav .count');
  if (el) { el.hidden = !n; el.textContent = n > 99 ? '99+' : n; }
}

let generation = 0;
async function route() {
  const [name, arg] = location.hash.slice(1).split('/');
  const key = Pages[name] ? name : 'overview', page = Pages[key], mine = ++generation;
  clearInterval(state.timer);
  tooltip();
  Object.assign(state, { page: null, key, arg: arg ? decodeURIComponent(arg) : '' });
  const group = SECTIONS.find(x => x[2].includes(key));
  document.querySelectorAll('#nav li a').forEach(a => { const on = a.dataset.keys.split(' ').includes(key); a.toggleAttribute('aria-current', on); });
  document.body.dataset.page = key;
  $('#title').textContent = group[2].length > 1 ? group[1] : page.title;
  fill($('#tabs'), group[2].length > 1 && group[2].map(k => h('a', { href: '#' + k, 'aria-current': k === key ? 'page' : null }, Pages[k].title)));
  document.title = page.title + ' · Vigie';
  scrollTo(0, 0);
  const root = h('div', { class: 'stack page-' + key }), wait = h('div', { class: 'wait' }, T('Lecture en cours…', 'Reading…'));
  fill($('#page'), wait, root);
  try {
    const view = (await page.mount(root)) || {};
    if (mine !== generation) return;
    state.page = view;
    if (view.update) await view.update();
    if (mine !== generation) return;
    wait.remove();
    if (!view.update) return;
    let busy = false;
    state.timer = setInterval(async () => {
      if (busy || document.hidden || document.querySelector('dialog')) return;
      busy = true;
      try { await view.update(); } catch { /* le bandeau « connexion perdue » suffit */ }
      busy = false;
    }, view.every || 5000);
  } catch (e) {
    if (mine !== generation) return;
    wait.remove();
    if (e.status !== 401) root.append(h('div', { class: 'note crit' }, mark('crit'), h('div', {}, h('b', {}, T('Cette page ne se charge pas', 'This page does not load')), h('p', {}, e.message)), button(T('Réessayer', 'Try again'), route)));
  }
}
const refresh = () => state.page?.update?.().catch(() => { });

function connect() {
  state.stream?.close();
  const stream = state.stream = new EventSource('/api/stream');
  stream.onopen = () => setLive(true);
  stream.onerror = () => {
    setLive(false);
    const again = () => setTimeout(() => stream === state.stream && stream.readyState === EventSource.CLOSED && connect(), 3000);
    api('/api/me').then(again).catch(e => { if (e.status !== 401) again(); });
  };
  for (const type of ['tick', 'access', 'weberror', 'threat', 'security', 'alert', 'bans', 'lan', 'backup', 'orders'])
    stream.addEventListener(type, e => {
      const data = JSON.parse(e.data);
      if (type === 'tick') live(data);
      if (type === 'alert') onAlert(data);
      state.page?.on?.[type]?.(data);
    });
}
function live(t) {
  const level = v => v >= 90 ? 'crit' : v >= 75 ? 'warn' : '';
  fill($('#live'), h('span', { class: level(t.cpu) }, 'CPU ', h('b', {}, percent(t.cpu))), h('span', { class: level(t.ram) }, T('Mém. ', 'Mem. '), h('b', {}, percent(t.ram))), state.me.simulate && h('span', { class: 'warn' }, 'simulation'));
}
function onAlert(a) {
  if (a.severity !== 'info') {
    if (state.key !== 'alerts') setUnread(state.unread + 1);
    toast(h('span', {}, h('b', {}, a.title), h('br'), a.message), LEVEL[a.severity]);
  }
  desktop?.postMessage({ type: 'alert', severity: a.severity, title: a.title, message: a.message });
}

/* ---------- L'app Windows : actions demandées depuis l'horloge, état pour son icône ---------- */
const appInfo = {};
desktop?.addEventListener('message', async e => {
  if (e.data?.type === 'app') return void Object.assign(appInfo, e.data);
  if (e.data?.type !== 'do' || $('#app').hidden) return;
  if (e.data.what === 'fix') return void ($('dialog') || fixAll());
  const path = { backup: '/api/backups/run', apache: '/api/xampp/apache/restart' }[e.data.what];
  if (!path) return;
  try { desktop.postMessage({ type: 'alert', severity: 'info', title: 'Vigie', message: (await api(path, { force: false })).message ?? '' }); }
  catch (error) { desktop.postMessage({ type: 'alert', severity: 'warning', title: 'Vigie', message: error.message }); }
  refresh();
});
async function reportState() {
  if (!desktop || !state.me || $('#app').hidden) return;
  const list = await api('/api/todo').catch(() => null);
  if (list) desktop.postMessage({ type: 'state', critical: list.filter(i => !i.ignored && i.level === 'critical').length });
}
desktop?.postMessage({ type: 'hello' });
if (desktop) setInterval(reportState, 120000);

function showLogin() {
  state.stream?.close();
  Object.assign(state, { stream: null, page: null });
  generation++;
  clearInterval(state.timer);
  tooltip();
  document.querySelectorAll('dialog').forEach(d => d.remove());
  $('#app').hidden = true;
  $('#login').hidden = false;
  $('#l-user').textContent = T('Compte Windows du serveur', "Server's Windows account");
  $('#login-user').placeholder = T('le même que pour le Bureau à distance', 'the same as for Remote Desktop');
  $('#l-pass').textContent = T('Mot de passe', 'Password');
  $('#l-code').textContent = T('Code à 6 chiffres', '6-digit code');
  $('#l-go').textContent = T('Entrer', 'Sign in');
  loginScene($('#login-scene'));
  fetch('/api/health').then(r => r.json()).then(d => { $('#login-machine').textContent = T(`Serveur ${d.name}`, `Server ${d.name}`); }).catch(() => { });
  const user = $('#login-user');
  if (!user.value) user.value = localStorage.getItem('vigie-user') ?? window.vigieUser ?? '';
  (user.value ? $('#login-password') : user).focus();
}

/** Heure de la dernière visite, pour dire ce qui s'est passé entre-temps. */
function rememberVisit() {
  const last = Number(localStorage.getItem('vigie-last')) || 0, now = Date.now();
  state.since = Number(sessionStorage.getItem('vigie-since')) || (last && now - last > 600000 ? last : 0);
  sessionStorage.setItem('vigie-since', state.since);
  const save = () => localStorage.setItem('vigie-last', Date.now());
  save();
  setInterval(save, 60000);
}

async function start() {
  state.me = await api('/api/me');
  $('#login').hidden = true;
  $('#app').hidden = false;
  fill($('#search-btn'), icon('search'), h('span', {}, T('Demander à Vigie…', 'Ask Vigie…')), h('kbd', {}, 'Ctrl K'));
  $('#offline').textContent = T('Connexion au serveur perdue. Vigie réessaie toutes les 3 secondes.', 'Connection to the server lost. Vigie retries every 3 seconds.');
  buildNav();
  rememberVisit();
  connect();
  reportState();
  await route();
}

$('#login-form').addEventListener('submit', async e => {
  e.preventDefault();
  $('#login-error').textContent = '';
  try {
    const user = $('#login-user').value.trim();
    await api('/api/login', { user, password: $('#login-password').value, code: $('#login-code').value });
    localStorage.setItem('vigie-user', user);
    $('#login-password').value = $('#login-code').value = '';
    await start();
  } catch (error) {
    $('#login-error').textContent = error.message;
    if (error.data?.needCode) { $('#login-code-row').hidden = false; $('#login-code').focus(); }
  }
});

/* ---------- Ctrl + K : aller quelque part, ou faire faire quelque chose ---------- */
const plain = v => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
async function openPalette() {
  if ($('#app').hidden || $('dialog')) return;
  const go = key => () => { location.hash = '#' + key; };
  const did = T('Action', 'Action'), page = T('Page', 'Page');
  let items = [
    { icon: 'zap', label: T('Tout régler', 'Fix everything'), words: 'reparer fix', hint: did, run: () => fixAll() },
    { icon: 'archive', label: T('Sauvegarder maintenant', 'Back up now'), words: 'backup', hint: did, run: () => act('/api/backups/run') },
    { icon: 'zap', label: T('Redémarrer Apache', 'Restart Apache'), words: 'web relancer', hint: did, run: () => act('/api/xampp/apache/restart', { force: false }) },
    { icon: 'zap', label: T('Redémarrer MySQL', 'Restart MySQL'), words: 'base relancer', hint: did, run: () => act('/api/xampp/mysql/restart', { force: false }) },
    { icon: 'zap', label: T('Faire le ménage du disque', 'Clean up the disk'), words: 'nettoyer place', hint: did, run: go('cleanup') },
    { icon: 'shield', label: T("Couper les sites d'Internet", 'Cut the sites off from the Internet'), words: 'mode attaque lockdown', hint: did, run: () => setLockdown(true) },
    { icon: 'shield', label: T('Rouvrir les sites', 'Reopen the sites'), words: 'mode attaque lockdown', hint: did, run: () => setLockdown(false) },
    { icon: 'globe', label: T('Créer un site', 'Create a site'), words: 'nouveau vhost', hint: did, run: () => createSite() },
    { icon: 'ban', label: T('Bannir une adresse', 'Ban an address'), words: 'ip bloquer', hint: did, run: () => banDialog() },
    ...SECTIONS.flatMap(([ico, name, keys]) => keys.map(k => ({ icon: ico, label: Pages[k].title, words: name, hint: page, run: go(k) }))),
    ...THEMES.map(([id, name]) => ({ icon: 'theme', label: T('Couleurs : ', 'Colours: ') + name, words: 'theme apparence', hint: did, run: () => setTheme(id) })),
    { icon: 'logout', label: T('Se déconnecter', 'Sign out'), words: '', hint: did, run: signOut }
  ];
  let shown = items, sel = 0;
  const input = h('input', { placeholder: T('Une page, un site, une action, une adresse IP…', 'A page, a site, an action, an IP address…'), 'aria-label': T('Demander à Vigie', 'Ask Vigie'), autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'palette-list' });
  const list = h('ul', { role: 'listbox', id: 'palette-list' }), el = h('dialog', { class: 'palette', 'aria-label': T('Demander à Vigie', 'Ask Vigie') }, h('div', { class: 'palette-in' }, icon('search'), input), list);
  const run = item => { el.close(); item.run(); };
  const draw = () => {
    fill(list, shown.length ? shown.map((it, i) => h('li', { role: 'option', 'aria-selected': String(i === sel), onclick: () => run(it), onpointermove: () => { if (sel !== i) { sel = i; draw(); } } }, icon(it.icon), h('span', {}, it.label), h('small', {}, it.hint)))
      : h('li', { class: 'none' }, T('Rien de ce nom.', 'Nothing by that name.')));
    list.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  };
  const search = () => {
    const raw = input.value.trim(), words = plain(raw).split(/\s+/).filter(Boolean), ip = /(\d{1,3}(?:\.\d{1,3}){3})/.exec(raw)?.[1];
    shown = items.filter(it => words.every(w => plain(`${it.label} ${it.words} ${it.hint}`).includes(w)));
    if (ip) shown = [{ icon: 'ban', label: T(`Bannir ${ip}`, `Ban ${ip}`), hint: did, run: () => banDialog(ip) }, { icon: 'list', label: T(`Voir ce qu'a fait ${ip}`, `See what ${ip} did`), hint: page, run: go('traffic/' + ip) }];
    sel = 0;
    draw();
  };
  input.addEventListener('input', search);
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { sel = Math.max(0, Math.min(shown.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); draw(); e.preventDefault(); }
    else if (e.key === 'Enter' && shown[sel]) { e.preventDefault(); run(shown[sel]); }
  });
  el.addEventListener('close', () => el.remove());
  el.addEventListener('click', e => { if (e.target === el) el.close(); });
  document.body.append(el);
  el.showModal();
  draw();
  input.focus();
  const d = await api('/api/sites').catch(() => null);
  if (d) {
    items = [...items, ...d.sites.flatMap(x => [
      { icon: 'globe', label: T(`Pourquoi ${x.host} ne marche pas ?`, `Why is ${x.host} not working?`), words: 'diagnostic panne', hint: x.host, run: () => whySite(x) },
      x.local && { icon: 'globe', label: x.maintenance ? T(`Rouvrir ${x.host}`, `Reopen ${x.host}`) : T(`Mettre ${x.host} en maintenance`, `Put ${x.host} under maintenance`), words: '', hint: x.host, run: () => maintenance(x) },
      { icon: 'globe', label: T(`Ouvrir ${x.host}`, `Open ${x.host}`), words: 'visiter', hint: x.host, run: () => open(x.url, '_blank', 'noopener') }].filter(Boolean))];
    search();
  }
}
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); } });
$('#search-btn').addEventListener('click', openPalette);
addEventListener('hashchange', () => state.me && !$('#app').hidden && route());
addEventListener('DOMContentLoaded', () => start().catch(() => showLogin()));
