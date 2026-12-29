'use strict';

/* ---------- L'horizon : les 24 dernières heures ---------- */
const SKY = [[0, 'night'], [5.2, 'night'], [7, 'dawn'], [9, 'day'], [17, 'day'], [19, 'dusk'], [21, 'night'], [24, 'night']];
let horizonId = 0;
/** Dégradé ciel ou mer, heure par heure : la couleur dit l'heure qu'il était. */
function hours(id, from, to, X, kind) {
  const first = new Date(from); first.setHours(0, 0, 0, 0);
  const t0 = first.getTime(), days = Math.ceil((to - t0) / 86400000), end = t0 + days * 86400000;
  const g = s('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: X(t0), x2: X(end), y1: 0, y2: 0 });
  for (let d = 0; d < days; d++) for (const [hour, name] of SKY) {
    const stop = s('stop', { offset: (d + hour / 24) / days });
    stop.style.stopColor = `var(--${kind}-${name})`;
    g.append(stop);
  }
  return g;
}
/** Le poste de guet : le logo posé sur son rocher, sa lampe éclaire ce qui vient de passer. */
function tower(x, water, size, level, reach, beam) {
  const top = water - size - 12, lamp = { x: x + size / 2, y: top + size * 13 / 64 };
  return [
    s('polygon', { class: 'beam', points: `${lamp.x},${lamp.y} ${lamp.x - reach},${lamp.y - size * .9} ${lamp.x - reach},${lamp.y + size * .75}`, fill: `url(#${beam})` }),
    s('path', { class: 'rock', d: `M${x - size * .5},${water + 6} C${x - size * .2},${water - 5} ${x - size * .1},${water - 14} ${x + size * .15},${water - 13} L${x + size * .9},${water - 13} C${x + size * 1.15},${water - 13} ${x + size * 1.2},${water - 3} ${x + size * 1.6},${water + 6}Z` }),
    logo({ x, y: top, width: size, height: size, class: 'logo ' + level })];
}
const beamGradient = id => s('linearGradient', { id, x1: 1, x2: 0, y1: 0, y2: 0 }, s('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .75 }), s('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }));

function horizon() {
  const svg = s('svg', { role: 'img', 'aria-label': T('Les 24 dernières heures : ce qui a été vu, ce qui a été fait', 'The last 24 hours: what was seen, what was done') });
  const buttons = h('div', { class: 'horizon-hits' }), box = h('div', { class: 'horizon' }, svg, buttons), uid = 'hz' + ++horizonId;
  let entries = [], samples = [], level = 'ok';
  function draw() {
    const W = box.clientWidth, H = 252, water = 150, right = Math.max(96, Math.min(150, W * .13)), end = W - right, to = Date.now(), from = to - 86400000;
    if (!W) return;
    const X = t => end * (t - from) / 86400000;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('height', H);
    const sun = new Date(to); sun.setHours(13, 0, 0, 0);
    const noon = sun.getTime() > to ? sun.getTime() - 86400000 : sun.getTime(), moon = noon - 43200000 > from ? noon - 43200000 : noon + 43200000;
    // La houle : le trafic des sites
    const slots = 96, sums = Array(slots + 1).fill(0), counts = Array(slots + 1).fill(0);
    for (const d of samples) { const i = Math.round((d.t - from) / 86400000 * slots); if (i >= 0 && i <= slots) { sums[i] += d.rps; counts[i]++; } }
    const flow = sums.map((v, i) => counts[i] ? v / counts[i] : 0), top = Math.max(.5, ...flow);
    const swell = i => 30 * Math.sqrt((flow[Math.max(0, Math.min(slots, i))]) / top) + 1.6 * Math.sin(i * 1.3);
    let sea = `M0,${water - swell(0)}`;
    for (let i = 1; i <= slots; i++) { const x0 = end * (i - 1) / slots, x1 = end * i / slots, m = (x0 + x1) / 2; sea += ` C${m},${water - swell(i - 1)} ${m},${water - swell(i)} ${x1},${water - swell(i)}`; }
    const crest = sea;
    sea += ` L${W},${water} L${W},${H - 26} L0,${H - 26}Z`;
    fill(svg,
      s('defs', {}, hours(uid + 's', from, to, X, 'sky'), hours(uid + 'm', from, to, X, 'sea'), beamGradient(uid + 'b')),
      s('g', { class: 'scene' },
      s('rect', { width: W, height: H - 26, fill: `url(#${uid}s)` }),
      s('circle', { cx: X(noon), cy: 40, r: 17, class: 'sun' }),
      s('path', { d: `M${X(moon) + 5},${25} a13 13 0 1 0 8 19 a11 11 0 0 1 -8 -19z`, class: 'moon' }),
      s('path', { d: sea, fill: `url(#${uid}m)` }), s('path', { d: crest, class: 'crest' }),
      [18, 40, 60].map((dy, k) => s('path', { class: 'ripple', d: Array.from({ length: Math.ceil(W / 90) }, (_, i) => `M${i * 90 + k * 34},${water + dy} q11,-5 22,0 t22,0`).join(' ') }))),
      tower(end + right * .28, water, Math.min(64, right * .5), level, Math.min(560, W * .5), uid + 'b'));
    // L'échelle graduée du cadre : une case par heure
    const hour = new Date(from); hour.setMinutes(0, 0, 0);
    for (let t = hour.getTime(); t < to; t += 3600000) {
      const x0 = Math.max(0, X(t)), x1 = Math.min(end, X(t + 3600000)), hh = new Date(t).getHours();
      svg.append(s('rect', { x: x0, y: H - 26, width: Math.max(0, x1 - x0), height: 6, class: hh % 2 ? 'scale-on' : 'scale-off' }));
      if (hh % (W < 700 ? 6 : 3) === 0 && x1 - x0 > 1 && X(t) > 8 && X(t) < end - 24) svg.append(s('text', { x: X(t), y: H - 4, 'text-anchor': 'middle' }, hh + ' h'));
    }
    svg.append(s('text', { x: end + right * .28 + Math.min(64, right * .5) / 2, y: H - 4, 'text-anchor': 'middle', class: 'now' }, T('maintenant', 'now')));
    // Un signe par demi-heure : au-dessus de l'eau ce qui a été vu, dessous ce qui a été fait
    const groups = new Map();
    for (const e of entries) {
      if (e.time < from) continue;
      const slot = Math.floor((e.time - from) / 1800000), g = groups.get(slot) ?? { slot, seen: [], done: [] };
      g[e.kind].push(e);
      groups.set(slot, g);
    }
    const hits = [];
    for (const g of groups.values()) {
      const x = end * (g.slot + .5) / 48, at = i => water - swell(Math.round(i * slots / 48 + 1));
      if (g.seen.length) {
        const worst = g.seen.some(e => e.level === 'critical') ? 'crit' : g.seen.some(e => e.level === 'warning') ? 'warn' : 'info', n = g.seen.reduce((a, e) => a + e.count, 0);
        const y = at(g.slot) - 24 - Math.min(34, Math.log2(n + 1) * 6), size = worst === 'info' ? 11 : 16, m = mark(worst);
        for (const [k, v] of Object.entries({ x: x - size / 2, y: y - size / 2, width: size, height: size })) m.setAttribute(k, v);
        svg.append(s('line', { x1: x, x2: x, y1: y + size / 2, y2: at(g.slot), class: 'stem' }), m);
      }
      if (g.done.length) {
        const failed = g.done.some(e => !e.ok), auto = g.done.some(e => e.by === 'vigie');
        svg.append(s('line', { x1: x, x2: x, y1: at(g.slot), y2: water + 26, class: 'stem' }), s('circle', { cx: x, cy: water + 32, r: 5.5, class: 'done ' + (failed ? 'crit' : auto ? 'auto' : 'you') }));
      }
      const time = `${hm(from + g.slot * 1800000)} – ${hm(from + (g.slot + 1) * 1800000)}`;
      const tip = e => {
        const r = e.currentTarget.getBoundingClientRect(), lines = (list, title) => list.length > 0 && [h('div', { class: 'tip-head' }, title), list.slice(0, 4).map(v => h('div', { class: 'tip-line' }, mark(v.kind === 'done' ? v.ok ? 'ok' : 'crit' : LEVEL[v.level]), h('span', {}, v.title + (v.count > 1 ? ` × ${v.count}` : ''), v.detail && h('small', {}, v.detail.slice(0, 90))))), list.length > 4 && h('small', {}, T(`et ${list.length - 4} autres`, `and ${list.length - 4} more`))];
        tooltip(e.clientX || r.left + r.width, e.clientY || r.top + 90, [h('b', {}, time), lines(g.seen, T('Vu', 'Seen')), lines(g.done, T('Fait', 'Done'))]);
      };
      const b = h('a', { href: '#journal/' + Math.round(from + (g.slot + 1) * 1800000), 'aria-label': `${time} : ${plural(g.seen.length, T('élément vu', 'thing seen'), T('éléments vus', 'things seen'))}, ${plural(g.done.length, T('action', 'action'), 'actions')}`, onpointermove: tip, onfocus: tip, onpointerleave: () => tooltip(), onblur: () => tooltip() });
      b.style.left = 100 * end * g.slot / 48 / W + '%';
      b.style.width = 100 * end / 48 / W + '%';
      hits.push([g.slot, b]);
    }
    fill(buttons, hits.sort((a, b) => a[0] - b[0]).map(x => x[1]));
  }
  new ResizeObserver(draw).observe(box);
  return { el: box, set(d) { if (d.entries) entries = d.entries; if (d.samples) samples = d.samples; if (d.level) level = d.level; draw(); } };
}

/** L'écran de connexion : la mer à l'heure qu'il est, le poste allumé. */
function loginScene(el) {
  const W = 1600, H = 1000, water = 640, now = Date.now(), half = 5400000, X = t => W * (t - now + half) / (2 * half);
  const wave = (y, a) => `M0,${y} ` + Array.from({ length: 8 }, (_, i) => `q50,${-a} 100,0 t100,0`).join(' ') + ` L${W},${H} L0,${H}Z`;
  const hour = new Date().getHours(), light = hour >= 8 && hour < 19;
  fill(el, s('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMid slice' },
    s('defs', {}, hours('ls', now - half, now + half, X, 'sky'), hours('lm', now - half, now + half, X, 'sea'), beamGradient('lb')),
    s('g', { class: 'scene' }, s('rect', { width: W, height: H, fill: 'url(#ls)' }), light ? s('circle', { cx: 330, cy: 210, r: 60, class: 'sun' }) : s('path', { d: 'M340,150 a54 54 0 1 0 60 84 a46 46 0 0 1 -60 -84z', class: 'moon' }),
    s('path', { d: wave(water, 9), fill: 'url(#lm)' })), tower(1130, water, 200, 'ok', 1100, 'lb'),
    s('path', { d: wave(water + 70, 14), class: 'deep' }), s('path', { d: wave(water + 170, 20), class: 'deep' })));
}

/* ---------- À régler ---------- */
async function fixIssue(issue, btn) {
  const body = { id: issue.id };
  if (issue.password) { body.password = await askPassword(issue.title, issue.plan, issue.button); if (!body.password) return; }
  else if (!issue.safe && !await confirmBox(issue.title, issue.plan, issue.button, false)) return;
  await act('/api/todo/fix', body, btn);
}
async function fixAll() {
  const list = (await api('/api/todo')).filter(i => i.safe && !i.ignored);
  if (!list.length) return toast(T("Rien à régler d'un coup : ce qui reste demande ton accord.", 'Nothing to fix in one go: what is left needs your go-ahead.'), 'info');
  const ok = await dialog(T('Tout régler ?', 'Fix everything?'), [h('p', {}, T('Vigie va faire ceci, dans cet ordre. Chaque fichier modifié est gardé en double.', 'Vigie will do this, in this order. A copy of every changed file is kept.')),
    h('ol', { class: 'plan' }, list.map(i => h('li', {}, h('b', {}, i.title), h('span', {}, i.plan))))], [CANCEL, { label: T('Tout régler', 'Fix everything'), class: 'primary', main: true }], true);
  if (!ok) return;
  const wait = h('dialog', { class: 'working' }, h('div', { class: 'row' }, logo({ width: 44, height: 44 }), h('b', {}, T('Vigie s’en occupe…', 'Vigie is on it…'))));
  wait.addEventListener('cancel', e => e.preventDefault());
  document.body.append(wait);
  wait.showModal();
  let results = null, error = '';
  try { results = await api('/api/todo/fix-all', {}); } catch (e) { error = e.message; }
  wait.remove();
  refresh();
  if (!results) return toast(error, 'crit');
  const bad = results.filter(r => !r.ok).length;
  await dialog(bad ? T(`${results.length - bad} réglés, ${bad} à revoir`, `${results.length - bad} fixed, ${bad} to review`) : T('C’est réglé', 'All fixed'), h('ul', { class: 'plan results' }, results.map(r => h('li', {}, mark(r.ok ? 'ok' : 'crit'), h('b', {}, r.title), h('span', {}, r.message)))), [CLOSE], true);
}
function issueRow(i) {
  const level = LEVEL[i.level];
  return h('li', { class: 'issue ' + level },
    mark(level), h('div', { class: 'issue-text' }, h('b', {}, i.title), h('p', {}, i.detail)),
    h('div', { class: 'row' }, i.button && Object.assign(button(i.button, b => fixIssue(i, b), level === 'crit' ? 'primary' : ''), { title: i.plan }),
      i.page && !i.button && link(T('Voir', 'View'), '#' + i.page),
      iconButton(i.ignored ? 'back' : 'hide', i.ignored ? T('Suivre de nouveau', 'Track again') : T('Mettre de côté', 'Set aside'), b => act('/api/todo/ignore', { id: i.id, on: !i.ignored }, b))));
}

async function setLockdown(on) {
  if (on && !await confirmBox(T("Couper les sites d'Internet ?", 'Cut the sites off from the Internet?'), T('Les visiteurs venant d’Internet ne verront plus rien jusqu’à ce que tu rouvres. Ton réseau local garde l’accès.', 'Visitors from the Internet will see nothing until you reopen. Your local network keeps access.'), T('Couper', 'Cut off'))) return;
  await act('/api/lockdown', { on });
}
async function componentAction(c, action, btn) {
  if (action === 'stop' && !await confirmBox(T(`Arrêter ${c.name} ?`, `Stop ${c.name}?`), T('Les sites qui en dépendent ne marcheront plus.', 'Sites that depend on it will stop working.'), T('Arrêter', 'Stop'))) return;
  await act(`/api/xampp/${c.id}/${action}`, { force: false }, btn);
}
const componentRow = (c, extra) => h('div', { class: 'line' }, mark(c.running ? 'ok' : 'crit'),
  h('div', { class: 'grow' }, h('b', {}, c.name), h('p', {}, c.running ? T(`tourne depuis ${duration((Date.now() - c.started) / 1000)}, ${bytes(c.memory)}`, `running for ${duration((Date.now() - c.started) / 1000)}, ${bytes(c.memory)}`) : T('arrêté', 'stopped'))),
  h('div', { class: 'row' }, extra, c.running ? [button(T('Redémarrer', 'Restart'), b => componentAction(c, 'restart', b)), button(T('Arrêter', 'Stop'), b => componentAction(c, 'stop', b), 'quiet')] : button(T('Démarrer', 'Start'), b => componentAction(c, 'start', b), 'primary')));

const SITE_LEVEL = { online: 'ok', protected: 'ok', maintenance: 'warn', error: 'crit', offline: 'crit', pending: 'info' };
const siteState = x => ({ online: T('en ligne', 'online'), protected: T('en ligne, accès protégé', 'online, protected'), maintenance: T('en maintenance', 'under maintenance'), error: T(`erreur ${x.code}`, `error ${x.code}`), offline: T('ne répond pas', 'not answering'), pending: T('première vérification…', 'first check…') })[x.state] ?? x.state;

/* ---------- Accueil ---------- */
Pages.overview = {
  title: T('Accueil', 'Home'),
  async mount(root) {
    const headline = h('h2', {}, T('Vigie regarde autour…', 'Vigie is looking around…')), report = h('p', { class: 'report' }), sky = horizon();
    const todo = h('ul', { class: 'issues' }), later = h('details', { class: 'later' }), all = button(T('Tout régler', 'Fix everything'), () => fixAll(), 'primary big');
    const count = h('h2', {}, T('À régler', 'To fix'));
    const cpu = sounding(T('Processeur', 'Processor'), '#processes'), ram = sounding(T('Mémoire', 'Memory'), '#processes'), disk = sounding(T('Disque', 'Disk'), '#cleanup'), web = sounding(T('Visites', 'Visits'), '#traffic');
    const services = h('div', { class: 'lines' }), sites = h('div', { class: 'lines' });
    let samples = [], overview = null;
    all.hidden = true;
    fill(todo, h('li', { class: 'empty' }, T('Vigie fait le tour des services, des sites et des réglages…', 'Vigie is checking the services, the sites and the settings…')));
    root.append(
      h('header', { class: 'watch' }, headline, report), sky.el,
      h('p', { class: 'caption' }, T('Au-dessus de l’eau, ce que Vigie a vu. Dessous, ce qui a été fait : ', 'Above the water, what Vigie saw. Below, what was done: '), h('i', { class: 'dot auto' }), T(' par Vigie, ', ' by Vigie, '), h('i', { class: 'dot you' }), T(' par toi. La houle suit les visites de tes sites.', ' by you. The swell follows the visits to your sites.')),
      h('div', { class: 'home-grid' },
        h('section', { class: 'sec' }, h('div', { class: 'sec-head' }, count, all), todo, later),
        h('aside', { class: 'stack' }, h('div', { class: 'soundings' }, cpu.el, ram.el, disk.el, web.el),
          section(T('Sites', 'Sites'), sites, link(T('Gérer', 'Manage'), '#sites', 'quiet')), section('Services', services, button(T('Sauvegarder', 'Back up'), b => act('/api/backups/run', {}, b), 'quiet')))));

    function measure(t) {
      cpu.set(percent(t.cpu), overview ? T(`${overview.cores} cœurs`, `${overview.cores} cores`) : '', t.cpu);
      ram.set(percent(t.ram), overview ? T(`${bytes(overview.totalMemory * (1 - t.ram / 100))} libres`, `${bytes(overview.totalMemory * (1 - t.ram / 100))} free`) : '', t.ram);
      web.set(num(t.rps, t.rps < 10 ? 1 : 0) + '/s', T(`${rate(t.out)} envoyés`, `${rate(t.out)} sent`));
      const last = samples.slice(-120);
      cpu.trend(last.map(d => d.cpu), 100);
      ram.trend(last.map(d => d.ram), 100);
      web.trend(last.map(d => d.rps));
    }
    async function loadTodo() {
      const list = await api('/api/todo'), open = list.filter(i => !i.ignored), aside = list.filter(i => i.ignored);
      const crit = open.filter(i => i.level === 'critical').length, warn = open.filter(i => i.level === 'warning').length, safe = open.filter(i => i.safe).length;
      headline.textContent = crit ? plural(crit, T('problème grave', 'serious problem'), T('problèmes graves', 'serious problems')) : warn ? plural(warn, T('point à surveiller', 'thing to watch'), T('points à surveiller', 'things to watch')) : T('Rien à signaler', 'All clear');
      headline.dataset.level = crit ? 'crit' : warn ? 'warn' : 'ok';
      sky.set({ level: crit ? 'crit' : warn ? 'warn' : 'ok' });
      all.hidden = safe < 2;
      all.textContent = T(`Régler les ${safe} d’un coup`, `Fix all ${safe} at once`);
      const full = todo.classList.contains('full'), shown = full ? open : open.slice(0, 7);
      fill(todo, open.length ? shown.map(issueRow) : h('li', { class: 'clear' }, logo({ width: 40, height: 40 }), h('div', {}, h('b', {}, T('Tout est en ordre.', 'Everything is in order.')), h('p', {}, T('Vigie continue de vérifier. Tu peux lui confier d’autres tâches dans les consignes.', 'Vigie keeps checking. You can give it more tasks in the orders.'))), link(T('Voir les consignes', 'See the orders'), '#orders')),
        open.length > shown.length && h('li', { class: 'more' }, button(T(`Voir les ${open.length - shown.length} autres`, `See the ${open.length - shown.length} others`), () => { todo.classList.add('full'); loadTodo(); }, 'quiet')));
      later.hidden = !aside.length;
      const wasOpen = later.open;
      fill(later, h('summary', {}, T(`Mis de côté (${aside.length})`, `Set aside (${aside.length})`)), h('ul', { class: 'issues' }, aside.map(issueRow)));
      later.open = wasOpen;
    }
    async function update() {
      const [o, line, day24, watch] = await Promise.all([api('/api/overview'), api('/api/timeline'), api('/api/history?range=24h'), api('/api/watch?from=' + (state.since || Date.now() - 86400000))]);
      overview = o;
      sky.set({ entries: line.entries, samples: day24 });
      measure(o.sample);
      const full = o.disks.map(d => ({ ...d, used: 100 * (d.total - d.free) / d.total })).sort((a, b) => b.used - a.used)[0];
      if (full) disk.set(percent(full.used), T(`${bytes(full.free)} libres sur ${full.name.replace('\\', '')}`, `${bytes(full.free)} free on ${full.name.replace('\\', '')}`), full.used);
      const parts = [watch.attacks && plural(watch.attacks, T('attaque vue', 'attack seen'), T('attaques vues', 'attacks seen')), watch.banned && plural(watch.banned, T('adresse bannie', 'address banned'), T('adresses bannies', 'addresses banned')), watch.failures && plural(watch.failures, T('mot de passe Windows refusé', 'Windows password refused'), T('mots de passe Windows refusés', 'Windows passwords refused')), watch.handled && plural(watch.handled, T('action faite par Vigie', 'action done by Vigie'), T('actions faites par Vigie', 'actions done by Vigie'))].filter(Boolean);
      const span = state.since ? T(`Depuis ta dernière visite, ${ago(state.since)} : `, `Since your last visit, ${ago(state.since)}: `) : T('Ces dernières 24 heures : ', 'In the last 24 hours: ');
      report.textContent = span + (parts.length ? parts.join(', ') : T('rien de particulier', 'nothing special')) + '.' + T(` Serveur allumé depuis ${duration(o.uptime)}.`, ` Server up for ${duration(o.uptime)}.`);
      fill(services, o.components.length ? o.components.map(c => componentRow(c)) : empty(T('XAMPP introuvable. Indique son dossier dans Réglages.', 'XAMPP not found. Enter its folder in Settings.')));
      fill(sites, o.sites.length ? o.sites.map(x => h('a', { class: 'line', href: '#sites' }, mark(SITE_LEVEL[x.state] ?? 'info'), h('div', { class: 'grow' }, h('b', {}, x.host), h('p', {}, siteState(x) + (x.code && x.state === 'online' ? `, ${x.ms} ms` : ''))), beats(x.history))) : empty(T('Aucun site dans Apache.', 'No site in Apache.')));
    }
    samples = await api('/api/history?range=10m');
    loadTodo().catch(e => e.status !== 401 && fill(todo, h('li', { class: 'empty' }, e.message)));
    let turn = 0;
    return {
      every: 6000,
      async update() { await update(); if (turn++) await loadTodo(); },
      on: { tick(t) { samples.push(t); if (samples.length > 600) samples.shift(); measure(t); }, alert: throttle(refresh, 1500), orders: throttle(refresh, 1500), backup: d => { if (!d.running) refresh(); } }
    };
  }
};

/* ---------- Consignes ---------- */
const DAYS = FR ? ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WHEN = {
  'site-down': [T('un site est en panne', 'a site is down'), { site: true, minutes: 2 }],
  'service-down': [T('un service est arrêté', 'a service is stopped'), { service: true, minutes: 0 }],
  time: [T('il est', 'it is'), { at: '05:00' }],
  attacks: [T('des attaques arrivent', 'attacks come in'), { value: 50, unit: T('attaques en', 'attacks in'), minutes: 10, window: true }],
  cpu: [T('le processeur dépasse', 'the processor goes above'), { value: 95, unit: '%', minutes: 10 }],
  ram: [T('la mémoire dépasse', 'memory goes above'), { value: 92, unit: '%', minutes: 10 }],
  disk: [T('un disque dépasse', 'a drive goes above'), { value: 90, unit: '%' }],
  traffic: [T('le trafic dépasse', 'traffic goes above'), { value: 50, unit: T('requêtes/s', 'requests/s'), minutes: 5 }],
  cert: [T('un certificat expire dans moins de', 'a certificate expires in less than'), { value: 10, unit: T('jours', 'days') }]
};
const DO = {
  restart: [T('redémarrer', 'restart'), { service: true }], start: [T('démarrer', 'start'), { service: true }],
  alert: [T('me prévenir', 'notify me'), {}], backup: [T('sauvegarder', 'back up'), {}], clean: [T('faire le ménage du disque', 'clean up the disk'), {}],
  lockdown: [T("couper les sites d'Internet pendant", 'cut the sites off from the Internet for'), { minutes: 30 }], maintenance: [T('mettre en maintenance', 'put under maintenance'), { site: true }],
  renew: [T('renouveler les certificats', 'renew the certificates'), {}], report: [T('envoyer le bilan des 24 h', 'send the 24 h report'), {}], 'restart-server': [T('redémarrer le serveur', 'restart the server'), {}]
};
const IDEAS = [
  [T('Relancer Apache si un site tombe', 'Restart Apache if a site goes down'), { type: 'site-down', target: '', minutes: 3 }, [{ type: 'restart', target: 'apache' }, { type: 'alert' }]],
  [T('Relancer MySQL s’il s’arrête', 'Restart MySQL if it stops'), { type: 'service-down', target: 'mysql', minutes: 1 }, [{ type: 'start', target: 'mysql' }, { type: 'alert' }]],
  [T('Se barricader pendant une grosse attaque', 'Shut the gates during a big attack'), { type: 'attacks', value: 200, minutes: 5 }, [{ type: 'lockdown', minutes: 30 }, { type: 'alert' }]],
  [T('Ménage chaque dimanche matin', 'Clean up every Sunday morning'), { type: 'time', at: '05:00', days: [0] }, [{ type: 'clean' }]],
  [T('Ménage quand le disque se remplit', 'Clean up when the disk fills up'), { type: 'disk', value: 90 }, [{ type: 'clean' }, { type: 'alert' }]],
  [T('Bilan du soir', 'Evening report'), { type: 'time', at: '20:00', days: [] }, [{ type: 'report' }]],
  [T('Renouveler les certificats à temps', 'Renew certificates in time'), { type: 'cert', value: 10 }, [{ type: 'renew' }, { type: 'alert' }]]
];
Pages.orders = {
  title: T('Consignes', 'Orders'),
  async mount(root) {
    const list = h('ul', { class: 'orders' }), ideas = h('div', { class: 'ideas' }), slot = h('div');
    const [{ sites }, services] = await Promise.all([api('/api/sites'), api('/api/services').catch(() => [])]);
    const serviceOptions = [['apache', 'Apache'], ['mysql', 'MySQL'], ...services.filter(x => !x.protected && x.start !== 'disabled').map(x => [x.name, x.display])];
    const pick = (options, value, label) => { const el = h('select', { 'aria-label': label }, options.map(([v, l]) => h('option', { value: v }, l))); if (value != null) el.value = value; if (el.selectedIndex < 0) el.selectedIndex = 0; return el; };
    const number = (value, label, max = 1440) => h('input', { type: 'number', min: 0, max, value, 'aria-label': label });

    /** La consigne s'écrit comme une phrase à trous. */
    function editor(order) {
      const when = structuredClone(order?.when ?? { type: 'site-down', target: '', minutes: 3 }), dos = structuredClone(order?.do ?? [{ type: 'restart', target: 'apache' }, { type: 'alert' }]);
      const line1 = h('div', { class: 'phrase' }), line2 = h('div', { class: 'phrase then' });
      function drawWhen() {
        const spec = WHEN[when.type][1], type = pick(Object.entries(WHEN).map(([k, v]) => [k, v[0]]), when.type, T('Quand', 'When'));
        type.onchange = () => { const n = WHEN[type.value][1]; Object.assign(when, { type: type.value, target: n.service ? 'apache' : '', value: n.value ?? 0, minutes: n.minutes ?? 0, at: n.at ?? '', days: [] }); drawWhen(); };
        const parts = [h('b', {}, T('Quand', 'When')), type];
        const bind = (el, key, parse = v => v) => { el.addEventListener('input', () => { when[key] = parse(el.value); }); return el; };
        if (spec.site) parts.push(bind(pick([['', T("n'importe lequel", 'any of them')], ...sites.map(x => [x.url, x.host])], when.target, 'Site'), 'target'));
        if (spec.service) parts.push(bind(pick(serviceOptions, when.target, 'Service'), 'target'));
        if (spec.value) parts.push(bind(number(when.value, T('Seuil', 'Threshold'), 100000), 'value', Number), spec.unit);
        if (spec.minutes != null) parts.push(!spec.window && T('pendant', 'for'), bind(number(when.minutes, T('Minutes', 'Minutes')), 'minutes', Number), T('minutes', 'minutes'));
        if (spec.at) {
          parts.push(bind(h('input', { type: 'time', value: when.at, 'aria-label': T('Heure', 'Time') }), 'at'), h('span', { class: 'days', role: 'group', 'aria-label': T('Jours', 'Days') }, [1, 2, 3, 4, 5, 6, 0].map(d => h('button', { type: 'button', 'aria-pressed': String(when.days?.includes(d) ?? false), onclick: e => { const on = !when.days.includes(d); when.days = on ? [...when.days, d] : when.days.filter(x => x !== d); e.currentTarget.setAttribute('aria-pressed', String(on)); hint.textContent = dayText(); } }, DAYS[d]))));
          const dayText = () => when.days.length ? '' : T('tous les jours', 'every day'), hint = h('small', {}, dayText());
          when.days ??= [];
          parts.push(hint);
        }
        fill(line1, parts);
      }
      function drawDo() {
        fill(line2, h('b', {}, T('alors', 'then')), dos.map((d, i) => {
          const spec = DO[d.type][1], type = pick(Object.entries(DO).map(([k, v]) => [k, v[0]]), d.type, T('Action', 'Action'));
          type.onchange = () => { const n = DO[type.value][1]; dos[i] = { type: type.value, target: n.service ? 'apache' : n.site ? sites.find(x => x.local)?.url ?? '' : '', minutes: n.minutes ?? 0 }; drawDo(); };
          const target = spec.service ? pick(serviceOptions, d.target, 'Service') : spec.site ? pick(sites.filter(x => x.local).map(x => [x.url, x.host]), d.target, 'Site') : null;
          if (target) target.onchange = () => { d.target = target.value; };
          const minutes = spec.minutes != null && number(d.minutes, 'Minutes');
          if (minutes) minutes.oninput = () => { d.minutes = Number(minutes.value); };
          return h('span', { class: 'do' }, i > 0 && T('et', 'and'), type, target, minutes, minutes && 'minutes', dos.length > 1 && iconButton('remove', T('Retirer cette action', 'Remove this action'), () => { dos.splice(i, 1); drawDo(); }));
        }), dos.length < 4 && button(T('+ autre chose', '+ something else'), () => { dos.push({ type: 'alert', target: '', minutes: 0 }); drawDo(); }, 'quiet'));
      }
      drawWhen();
      drawDo();
      fill(slot, h('section', { class: 'editor-box' }, h('h2', {}, order?.id ? T('Modifier la consigne', 'Edit the order') : T('Nouvelle consigne', 'New order')), line1, line2, h('div', { class: 'row' },
        button(T('Donner la consigne', 'Give the order'), async b => {
          const body = { id: order?.id, when, do: dos };
          if (dos.some(d => d.type === 'restart-server')) { body.password = await askPassword(T('Consigne sensible', 'Sensitive order'), T('Cette consigne redémarre tout le serveur.', 'This order restarts the whole server.')); if (!body.password) return; }
          if (await act('/api/orders/save', body, b)) fill(slot);
        }, 'primary'), button(T('Annuler', 'Cancel'), () => fill(slot), 'quiet'))));
      slot.scrollIntoView({ block: 'center' });
    }
    root.append(h('div', { class: 'intro' }, h('p', {}, T('Dis à Vigie quoi faire, et quand. Les consignes tournent sur le serveur, même quand cette app est fermée et ton PC éteint.', 'Tell Vigie what to do, and when. Orders run on the server, even when this app is closed and your PC is off.')), button(T('Nouvelle consigne', 'New order'), () => editor(), 'primary big')), slot, list,
      section(T('Des idées, prêtes à donner', 'Ideas, ready to give'), ideas));
    return {
      every: 5000,
      async update() {
        const d = await api('/api/orders');
        fill(list, d.items.length ? d.items.map(o => {
          const [when, then] = o.text.split(' → '), last = o.lastRun ? T(`Dernière fois ${ago(o.lastRun)}, ${o.runs} fois en tout. ${o.lastResult}`, `Last time ${ago(o.lastRun)}, ${o.runs} times in all. ${o.lastResult}`) : T('Pas encore eu à agir.', 'Has not had to act yet.');
          return h('li', { class: o.on ? '' : 'off' },
            h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': String(o.on), 'aria-label': o.text, onclick: e => act('/api/orders/toggle', { id: o.id, on: !o.on }, e.currentTarget) }),
            h('div', { class: 'grow' }, h('p', { class: 'say' }, when, h('span', {}, ' → '), h('b', {}, then)), h('small', { class: o.lastOk ? '' : 'bad' }, last)),
            h('div', { class: 'row' }, button(T('Essayer', 'Try it'), async b => {
              const sure = await confirmBox(T('Lancer maintenant ?', 'Run it now?'), T('Vigie fait tout de suite : ', 'Vigie will do this right away: ') + then + '.', T('Lancer', 'Run'), false);
              if (!sure) return;
              const body = { id: o.id };
              if (o.do.some(x => x.type === 'restart-server')) { body.password = await askPassword(T('Redémarrer le serveur', 'Restart the server'), then); if (!body.password) return; }
              act('/api/orders/run', body, b);
            }), button(T('Modifier', 'Edit'), () => editor(o)), button(T('Supprimer', 'Delete'), async b => { if (await confirmBox(T('Supprimer cette consigne ?', 'Delete this order?'), o.text, T('Supprimer', 'Delete'))) act('/api/orders/delete', { id: o.id }, b); }, 'quiet')));
        }) : empty(T('Aucune consigne pour l’instant. Prends une idée ci-dessous ou écris la tienne.', 'No orders yet. Pick an idea below or write your own.')));
        const taken = new Set(d.items.map(o => o.when.type + o.do.map(x => x.type).join()));
        fill(ideas, IDEAS.filter(i => !taken.has(i[1].type + i[2].map(x => x.type).join())).map(([name, when, dos]) => h('button', { type: 'button', class: 'idea', onclick: e => act('/api/orders/save', { when: { target: '', value: 0, minutes: 0, at: '', days: [], ...when }, do: dos.map(x => ({ target: '', minutes: 0, ...x })) }, e.currentTarget) }, h('b', {}, name), h('span', {}, T('Donner', 'Give')))));
      },
      on: { orders: () => refresh() }
    };
  }
};
