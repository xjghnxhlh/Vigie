'use strict';

const SITE_STATE = { 'en ligne': 'good', 'maintenance': 'warn', 'protégé': 'info', 'erreur': 'crit', 'hors ligne': 'crit' };
const AUDIT_LEVEL = { critique: 'crit', attention: 'warn', info: 'info', ok: 'good' };
const ALERT_LEVEL = { critical: ['crit', 'critique'], warning: ['warn', 'attention'], info: ['info', 'info'] };

const throttle = (fn, ms) => {
  let waiting = false;
  return () => {
    if (waiting) return;
    waiting = true;
    setTimeout(() => { waiting = false; fn(); }, ms);
  };
};

async function banDialog(ip = '') {
  const r = await ask('Bannir une adresse', [
    { name: 'ip', label: 'Adresse IP', value: ip },
    { name: 'hours', label: 'Durée', value: '24', options: [['1', '1 heure'], ['24', '24 heures'], ['168', '7 jours'], ['720', '30 jours'], ['', 'Définitif']] },
    { name: 'reason', label: 'Raison', value: 'Bannissement manuel' }
  ], 'Bannir');
  if (r) await act('/api/bans', { ip: r.ip.trim(), hours: r.hours ? Number(r.hours) : null, reason: r.reason });
}
const banButton = ip => button('Bannir', () => banDialog(ip), 'small danger');

async function toggleLockdown(active) {
  if (!active && !await confirmBox('Activer le mode attaque ?',
    'Tes sites ne répondront plus qu\'au réseau local : tous les visiteurs venant d\'Internet seront coupés jusqu\'à désactivation.', 'Activer')) return;
  await act('/api/lockdown', { on: !active });
}

const componentAction = async (c, action, btn) => {
  if (action === 'stop' && !await confirmBox(`Arrêter ${c.name} ?`, 'Les sites qui en dépendent ne fonctionneront plus.', 'Arrêter')) return;
  await act(`/api/xampp/${c.id}/${action}`, { force: false }, btn);
};

function componentRow(c, extra) {
  return h('div', { class: 'row comp' },
    h('div', { class: 'grow' }, badge(c.running ? 'good' : 'crit', c.name),
      h('div', { class: 'muted' }, c.running ? `démarré (${c.mode}) · ${bytes(c.memory)}${c.started ? ' · depuis ' + duration((Date.now() - c.started) / 1000) : ''}` : 'arrêté')),
    !c.running && button('Démarrer', b => componentAction(c, 'start', b), 'small primary'),
    c.running && button('Redémarrer', b => componentAction(c, 'restart', b), 'small'),
    c.running && button('Arrêter', b => componentAction(c, 'stop', b), 'small danger'),
    extra);
}

const alertRows = list => table([
  { label: 'Quand', class: 'nowrap', render: a => dateTime(a.time) },
  { label: 'Niveau', render: a => badge(...ALERT_LEVEL[a.severity]) },
  { label: 'Alerte', render: a => [h('div', {}, a.title), h('div', { class: 'muted' }, a.message)] }
], list, { empty: 'Aucune alerte. Tout est calme.' });

/* ---------- Barre d'état ---------- */
const hostOf = url => url.replace(/^https?:\/\//, '').replace(/\/$/, '');
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
function renderHero(el, o) {
  const problems = [];
  for (const c of o.components) if (c.installed !== false && !c.running) problems.push(['crit', `${c.name} est arrêté`, '#xampp']);
  for (const x of o.sites) {
    if (x.state === 'erreur' || x.state === 'hors ligne') problems.push(['crit', `${hostOf(x.url)} ne répond pas`, '#sites']);
    else if (x.certDays != null && x.certDays < 0) problems.push(['crit', `Certificat expiré : ${hostOf(x.url)}`, '#sites']);
    else if (x.certDays != null && x.certDays < 14) problems.push(['warn', `Certificat de ${hostOf(x.url)} : ${x.certDays} j`, '#sites']);
  }
  for (const d of o.disks) {
    const used = Math.round(100 * (d.total - d.free) / d.total), name = d.name.replace(/\\$/, '');
    if (used >= 95) problems.push(['crit', `Disque ${name} plein à ${used} %`, '#files']);
    else if (used >= 85) problems.push(['warn', `Disque ${name} rempli à ${used} %`, '#files']);
  }
  if (o.lockdown) problems.push(['warn', 'Mode attaque actif : sites coupés depuis Internet', '#security']);
  if (o.sample.cpu >= 90) problems.push(['warn', `Processeur à ${Math.round(o.sample.cpu)} %`, '#processes']);
  if (o.sample.ram >= 90) problems.push(['warn', `Mémoire à ${Math.round(o.sample.ram)} %`, '#processes']);

  const level = problems.some(p => p[0] === 'crit') ? 'crit' : problems.length ? 'warn' : 'good';
  const up = o.sites.filter(x => x.state === 'en ligne' || x.state === 'protégé').length;
  const running = o.components.filter(c => c.running).length;
  const title = level === 'good' ? 'Tout est calme'
    : level === 'crit' ? plural(problems.length, 'point à traiter', 'points à traiter') : plural(problems.length, 'point à surveiller', 'points à surveiller');
  const items = level === 'good'
    ? [`${running}/${o.components.length} services actifs`, `${up}/${o.sites.length} sites en ligne`, plural(o.attacks, 'attaque', 'attaques') + ' en 24 h',
      plural(o.bans, 'adresse bannie', 'adresses bannies'), `allumé depuis ${duration(o.uptime)}`].map(t => h('span', {}, t))
    : [...problems.slice(0, 5).map(([, text, href]) => h('a', { href, title: 'Ouvrir la page concernée' }, text)),
      problems.length > 5 && h('span', {}, `+ ${problems.length - 5} autre(s)`)];
  el.dataset.level = level;
  fill(el, h('span', { class: 'seal' }, icon(level === 'good' ? 'okc' : 'alert')), h('h2', {}, title), h('div', { class: 'items' }, items));
}

/* ---------- Vue d'ensemble ---------- */
Pages.overview = {
  title: t('page.overview'), group: t('grp.monitoring'), icon: 'home',
  async mount(root) {
    const tiles = {
      cpu: tile('Processeur'), ram: tile('Mémoire'), net: tile('Réseau'), rps: tile('Requêtes web'),
      attacks: tile('Attaques (24 h)'), bans: tile('Adresses bannies')
    };
    let range = '10m', samples = [], overview = null;
    const load = lineChart({ series: [{ name: 'Processeur', color: 'var(--s1)', get: d => d.cpu }, { name: 'Mémoire', color: 'var(--s2)', get: d => d.ram }], max: 100, format: v => `${Math.round(v)} %` });
    const net = lineChart({ series: [{ name: 'Reçu', color: 'var(--s1)', get: d => d.in }, { name: 'Envoyé', color: 'var(--s2)', get: d => d.out }], byteScale: true, format: rate });
    const rps = lineChart({ series: [{ name: 'Requêtes par seconde', color: 'var(--s1)', get: d => d.rps }], format: v => v.toLocaleString('fr-FR', { maximumFractionDigits: v >= 10 ? 0 : 2 }), height: 130 });
    const charts = [load, net, rps];
    const draw = () => {
      charts.forEach(c => c.set(samples));
      const recent = samples.slice(-60);
      tiles.cpu.trend(recent.map(d => d.cpu));
      tiles.ram.trend(recent.map(d => d.ram));
      tiles.net.trend(recent.map(d => d.in + d.out));
      tiles.rps.trend(recent.map(d => d.rps));
    };
    const loadHistory = async () => { samples = await api('/api/history?range=' + range); draw(); };
    const rangeSelect = h('select', { 'aria-label': 'Période', onchange: e => { range = e.target.value; loadHistory(); } },
      h('option', { value: '10m' }, '10 dernières minutes (direct)'), h('option', { value: '1h' }, 'Dernière heure'), h('option', { value: '24h' }, 'Dernières 24 heures'));
    const tableButton = button('Voir en tableau', () => dialog('Mesures',
      table([
        { label: 'Heure', render: d => clock(d.t) }, { label: 'CPU', num: true, render: d => d.cpu + ' %' },
        { label: 'RAM', num: true, render: d => d.ram + ' %' }, { label: 'Reçu', num: true, render: d => rate(d.in) },
        { label: 'Envoyé', num: true, render: d => rate(d.out) }, { label: 'Req/s', num: true, render: d => d.rps }
      ], samples.slice(-200).reverse()), [{ label: 'Fermer', main: true }], true), 'small');
    const components = h('div', { class: 'stack' }), sites = h('div'), disks = h('div', { class: 'stack' }), alerts = h('div');
    const lockButton = button('Mode attaque', () => toggleLockdown(overview?.lockdown));
    const hero = h('section', { class: 'hero', 'data-level': 'good' });

    root.append(
      hero,
      h('div', { class: 'tiles' }, Object.values(tiles).map(t => t.el)),
      h('div', { class: 'toolbar' },
        button('Redémarrer Apache', b => act('/api/xampp/apache/restart', { force: false }, b)),
        button('Redémarrer MySQL', async b => { if (await confirmBox('Redémarrer MySQL ?', 'Les sites perdront leur base de données pendant quelques secondes.', 'Redémarrer')) act('/api/xampp/mysql/restart', { force: false }, b); }),
        button('Sauvegarder maintenant', b => act('/api/backups/run', {}, b)),
        lockButton, h('span', { class: 'spacer' }), rangeSelect, tableButton),
      h('div', { class: 'grid' }, card('Processeur et mémoire', load.el), card('Trafic réseau', net.el)),
      card('Activité web', rps.el),
      h('div', { class: 'grid' }, card('Services XAMPP', components), card('Sites', sites), card('Disques', disks)),
      card('Dernières alertes', alerts));

    async function update() {
      const o = overview = await api('/api/overview');
      renderHero(hero, o);
      tiles.attacks.set(String(o.attacks), `${o.loginFailures} échec(s) de connexion Windows`);
      tiles.bans.set(String(o.bans), o.lockdown ? 'mode attaque actif' : 'dans le pare-feu');
      lockButton.textContent = o.lockdown ? 'Désactiver le mode attaque' : 'Mode attaque';
      lockButton.className = 'btn ' + (o.lockdown ? 'on' : '');
      live(o.sample);
      tiles.ram.set(`${Math.round(o.sample.ram)} %`, `${bytes(o.totalMemory - o.freeMemory)} sur ${bytes(o.totalMemory)}`, o.sample.ram);
      tiles.net.set(rate(o.sample.in + o.sample.out), `${o.established} connexions établies`);
      fill(components, o.components.length ? o.components.map(c => componentRow(c)) : h('div', { class: 'empty' }, 'XAMPP non détecté.'));
      fill(sites, table([
        { label: 'Site', class: 'break', render: s => hostOf(s.url) },
        { label: 'État', render: s => badge(SITE_STATE[s.state] || 'info', s.state) },
        { label: 'Certificat', class: 'nowrap', render: s => s.certDays == null ? '—' : s.certDays < 0 ? badge('crit', 'expiré') : badge(s.certDays < 14 ? 'warn' : 'good', s.certDays + ' j') }
      ], o.sites, { empty: 'Aucun site détecté.' }));
      fill(disks, o.disks.map(d => {
        const used = 100 * (d.total - d.free) / d.total, shown = Math.round(used), bar = h('i');
        bar.style.width = Math.min(100, used) + '%';
        return h('div', { class: 'disk ' + (shown >= 95 ? 'crit' : shown >= 85 ? 'warn' : '') },
          h('div', { class: 'row' }, h('b', { class: 'grow' }, d.name.replace(/\\$/, '')), h('span', { class: 'muted' }, `${bytes(d.free)} libres sur ${bytes(d.total)}`), h('b', {}, `${Math.round(used)} %`)),
          h('div', { class: 'meter' }, bar));
      }), h('div', { class: 'muted' }, `Allumé depuis ${duration(o.uptime)} · ${o.processCount} processus · ${o.cores} cœurs`));
      fill(alerts, alertRows(o.alerts));
      if (range !== '10m') await loadHistory();
    }
    function live(t) {
      tiles.cpu.set(`${Math.round(t.cpu)} %`, '', t.cpu);
      tiles.ram.set(`${Math.round(t.ram)} %`, overview ? `${bytes(overview.totalMemory * t.ram / 100)} sur ${bytes(overview.totalMemory)}` : '', t.ram);
      tiles.net.set(rate(t.in + t.out), overview ? `${overview.established} connexions établies` : '');
      tiles.rps.set(t.rps.toLocaleString('fr-FR') + ' /s', 'moyenne sur 10 secondes');
    }
    await loadHistory();
    return {
      update, every: 6000,
      on: {
        tick(t) { live(t); if (range === '10m') { samples.push(t); if (samples.length > 600) samples.shift(); draw(); } },
        alert: throttle(refresh, 1500)
      }
    };
  }
};

/* ---------- Trafic web ---------- */
Pages.traffic = {
  title: t('page.traffic'), group: t('grp.monitoring'), icon: 'traffic',
  async mount(root) {
    let minutes = 60, filter = '', paused = false, rows = [];
    const tiles = { total: tile('Requêtes'), visitors: tile('Visiteurs (IP)'), data: tile('Données envoyées'), e4: tile('Erreurs client (4xx)'), e5: tile('Erreurs serveur (5xx)') };
    const timeline = stackedChart({
      series: [
        { name: 'Réussies (2xx)', color: 'var(--s1)', get: d => d.ok }, { name: 'Redirections (3xx)', color: 'var(--c3)', get: d => d.redirect },
        { name: 'Erreurs client (4xx)', color: 'var(--c4)', get: d => d.clientError }, { name: 'Erreurs serveur (5xx)', color: 'var(--crit)', get: d => d.serverError }
      ]
    });
    const ips = h('div'), paths = h('div'), agents = h('div'), errors = h('div'), live = h('div');
    const logTable = () => fill(live, table([
      { label: 'Heure', class: 'nowrap', render: e => clock(e.time) },
      { label: 'Adresse', class: 'mono nowrap', render: e => e.ip },
      { label: 'Code', render: e => badge(e.status >= 500 ? 'crit' : e.status >= 400 ? 'warn' : 'good', e.status) },
      { label: 'Requête', class: 'mono break', render: e => [`${e.method} ${e.path}`, e.threat && h('div', {}, badge('crit', e.threat))] },
      { label: 'Taille', num: true, render: e => bytes(e.bytes) },
      { label: 'Navigateur', class: 'muted break', render: e => e.agent.slice(0, 90) },
      { label: '', class: 'actions', render: e => banButton(e.ip) }
    ], rows.slice(0, 150), { empty: 'En attente de visites…', rowClass: e => e.threat ? 'threat' : '' }));
    const reload = async () => { rows = await api(`/api/web/access?count=150&filter=${encodeURIComponent(filter)}`); logTable(); };
    const search = h('input', { placeholder: 'Filtrer : IP, page, code, navigateur…', class: 'grow', oninput: throttle(() => { filter = search.value; reload(); }, 300) });
    const pause = button('Pause', () => { paused = !paused; pause.textContent = paused ? 'Reprendre' : 'Pause'; if (!paused) reload(); }, 'small');
    const period = h('select', { 'aria-label': 'Période', onchange: e => { minutes = Number(e.target.value); update(); } },
      [[15, '15 minutes'], [60, '1 heure'], [360, '6 heures'], [1440, '24 heures']].map(([v, l]) => h('option', { value: v, selected: v === 60 }, l)));

    root.append(h('div', { class: 'row' }, period),
      h('div', { class: 'tiles' }, Object.values(tiles).map(t => t.el)),
      card('Requêtes dans le temps', timeline.el),
      h('div', { class: 'grid' }, card('Adresses les plus actives', ips), card('Pages les plus demandées', paths), card('Navigateurs et robots', agents)),
      card('Visites en direct', h('div', { class: 'stack' }, h('div', { class: 'row' }, search, pause), live)),
      card('Journal d\'erreurs Apache / PHP', errors));

    async function update() {
      const stats = await api('/api/web/stats?minutes=' + minutes);
      tiles.total.set(String(stats.total));
      tiles.visitors.set(String(stats.visitors));
      tiles.data.set(bytes(stats.bytes));
      tiles.e4.set(String(stats.clientError));
      tiles.e5.set(String(stats.serverError));
      timeline.set(stats.timeline);
      const ranked = (label, list, extra) => table([
        { label, class: extra ? 'mono nowrap' : 'break', render: r => r.key || '—' },
        { label: 'Requêtes', num: true, render: r => r.count },
        { label: 'Erreurs', num: true, render: r => r.errors },
        ...(extra ? [{ label: '', class: 'actions', render: r => banButton(r.key) }] : [])
      ], list);
      fill(ips, ranked('Adresse', stats.ips, true));
      fill(paths, ranked('Page', stats.paths));
      fill(agents, ranked('Navigateur', stats.agents));
      const log = await api('/api/web/errors');
      fill(errors, log.lines.length ? h('pre', {}, log.lines.slice(0, 120).map(l => `${dateTime(l.time)}  [${l.level}]  ${l.message}`).join('\n'))
        : h('div', { class: 'empty' }, log.files.length ? 'Aucune erreur récente.' : 'Aucun journal Apache trouvé (vérifie le dossier XAMPP dans les réglages).'));
    }
    await reload();
    const redraw = throttle(logTable, 800);
    return {
      update, every: 5000,
      on: {
        access(e) {
          if (paused) return;
          const q = filter.toLowerCase();
          if (q && !`${e.ip} ${e.path} ${e.agent} ${e.status} ${e.threat || ''}`.toLowerCase().includes(q)) return;
          rows.unshift(e);
          if (rows.length > 150) rows.pop();
          redraw();
        }
      }
    };
  }
};

/* ---------- Connexions ---------- */
Pages.connections = {
  title: t('page.connections'), group: t('grp.monitoring'), icon: 'plug',
  async mount(root) {
    let filter = '', mode = 'ÉTABLI', list = [];
    const top = h('div'), all = h('div'), nics = h('div');
    const search = h('input', { placeholder: 'Filtrer : adresse, port, programme…', class: 'grow', oninput: () => { filter = search.value.toLowerCase(); draw(); } });
    const select = h('select', { 'aria-label': 'État', onchange: e => { mode = e.target.value; draw(); } },
      h('option', { value: 'ÉTABLI' }, 'Établies'), h('option', { value: 'ÉCOUTE' }, 'Ports en écoute'), h('option', { value: '' }, 'Tout'));
    function draw() {
      const rows = list.filter(c => (!mode || c.state === mode) && (!filter || `${c.remote} ${c.localPort} ${c.remotePort} ${c.process} ${c.local}`.toLowerCase().includes(filter)))
        .sort((a, b) => a.localPort - b.localPort);
      fill(all, table([
        { label: 'Protocole', render: c => c.proto },
        { label: 'Local', class: 'mono', render: c => `${c.local}:${c.localPort}` },
        { label: 'Distant', class: 'mono', render: c => c.remotePort ? `${c.remote}:${c.remotePort}` : '—' },
        { label: 'État', render: c => c.state },
        { label: 'Programme', render: c => `${c.process} (${c.pid})` }
      ], rows.slice(0, 400)));
      const groups = {};
      for (const c of list) if (c.state === 'ÉTABLI' && !['127.0.0.1', '::1'].includes(c.remote)) {
        const g = groups[c.remote] ??= { ip: c.remote, count: 0, ports: new Set(), programs: new Set() };
        g.count++; g.ports.add(c.localPort); g.programs.add(c.process);
      }
      fill(top, table([
        { label: 'Adresse distante', class: 'mono', render: g => g.ip },
        { label: 'Connexions', num: true, render: g => g.count },
        { label: 'Programmes', render: g => [...g.programs].join(', ') },
        { label: 'Ports locaux', class: 'muted', render: g => [...g.ports].slice(0, 6).join(', ') },
        { label: '', class: 'actions', render: g => banButton(g.ip) }
      ], Object.values(groups).sort((a, b) => b.count - a.count).slice(0, 30), { empty: 'Aucune connexion distante.' }));
    }
    root.append(card('Qui est connecté au serveur', top), card('Toutes les connexions', h('div', { class: 'stack' }, h('div', { class: 'row' }, search, select), all)), card('Cartes réseau', nics));
    return {
      every: 4000,
      async update() {
        list = await api('/api/connections');
        const o = await api('/api/overview');
        fill(nics, table([
          { label: 'Carte', render: n => n.name }, { label: 'Adresse', class: 'mono', render: n => n.address },
          { label: 'Débit du lien', num: true, render: n => n.speed > 0 ? `${Math.round(n.speed / 1e6)} Mbit/s` : '—' },
          { label: 'Reçu', num: true, render: n => `${rate(n.rateIn)} (${bytes(n.totalIn)})` },
          { label: 'Envoyé', num: true, render: n => `${rate(n.rateOut)} (${bytes(n.totalOut)})` }
        ], o.interfaces));
        draw();
      }
    };
  }
};

/* ---------- Processus ---------- */
Pages.processes = {
  title: t('page.processes'), group: t('grp.monitoring'), icon: 'cpu',
  async mount(root) {
    let list = [], filter = '', sort = 'cpu';
    const out = h('div');
    const search = h('input', { placeholder: 'Chercher un programme…', class: 'grow', oninput: () => { filter = search.value.toLowerCase(); draw(); } });
    const by = key => () => { sort = key; draw(); };
    function draw() {
      const rows = list.filter(p => !filter || `${p.name} ${p.path} ${p.pid}`.toLowerCase().includes(filter))
        .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : b[sort] - a[sort] || b.memory - a.memory);
      fill(out, table([
        { label: 'Programme', sort: by('name'), render: p => [p.name, h('div', { class: 'muted break mono' }, p.path)] },
        { label: 'PID', num: true, render: p => p.pid },
        { label: 'CPU ▾', num: true, sort: by('cpu'), render: p => p.cpu.toFixed(1) + ' %' },
        { label: 'Mémoire ▾', num: true, sort: by('memory'), render: p => bytes(p.memory) },
        { label: 'Fils', num: true, render: p => p.threads },
        {
          label: '', class: 'actions', render: p => p.protected ? h('span', { class: 'muted' }, 'protégé') : button('Arrêter', async b => {
            if (await confirmBox(`Arrêter ${p.name} ?`, `Le processus ${p.pid} et ses enfants seront fermés immédiatement. Les données non enregistrées seront perdues.`, 'Arrêter'))
              act('/api/processes/kill', { pid: p.pid, name: p.name }, b);
          }, 'small danger')
        }
      ], rows));
    }
    root.append(card('', h('div', { class: 'stack' }, h('div', { class: 'row' }, search), out)));
    return { every: 3000, async update() { list = await api('/api/processes'); if (!out.matches(':hover')) draw(); } };
  }
};

/* ---------- Sécurité ---------- */
Pages.security = {
  title: t('page.security'), group: t('grp.protection'), icon: 'shield',
  async mount(root) {
    const tiles = { attacks: tile('Menaces détectées'), bans: tile('Adresses bannies'), logins: tile('Échecs de connexion Windows'), auto: tile('Bannissement automatique') };
    const attackers = h('div'), events = h('div'), bans = h('div'), logins = h('div'), note = h('p', { class: 'muted' });
    let lockdown = false;
    const lock = button('Mode attaque', () => toggleLockdown(lockdown));
    root.append(
      h('div', { class: 'tiles' }, Object.values(tiles).map(t => t.el)),
      h('div', { class: 'row' }, button('Bannir une adresse…', () => banDialog(), 'primary'), lock,
        h('span', { class: 'muted' }, 'Le mode attaque coupe les sites depuis Internet (le réseau local reste servi).')),
      card('Adresses bloquées par le pare-feu', bans),
      card('Attaquants repérés', attackers),
      card('Détections en direct', events),
      card('Connexions Windows et Bureau à distance', h('div', { class: 'stack' }, note, logins)));

    async function update() {
      const d = await api('/api/security');
      lockdown = d.lockdown;
      lock.textContent = lockdown ? 'Désactiver le mode attaque' : 'Activer le mode attaque';
      lock.className = 'btn ' + (lockdown ? 'on' : 'danger');
      tiles.attacks.set(String(d.events.length), 'dernières détections');
      tiles.bans.set(String(d.bans.length));
      tiles.logins.set(String(d.logins.filter(x => !x.success).length), '24 dernières heures');
      tiles.auto.set(d.autoBan ? 'Activé' : 'Coupé', d.rdpProtection ? 'Bureau à distance protégé' : 'Bureau à distance non protégé');
      note.textContent = d.problem || `Ton IP publique : ${d.publicIp || 'inconnue'}. Les adresses du réseau local ne sont jamais bannies automatiquement.`;
      fill(bans, table([
        { label: 'Adresse', class: 'mono', render: b => b.ip },
        { label: 'Raison', class: 'break', render: b => [b.reason, b.error && h('div', {}, badge('crit', 'Pare-feu : ' + b.error))] },
        { label: 'Origine', render: b => b.source },
        { label: 'Depuis', class: 'nowrap', render: b => dateTime(b.created) },
        { label: 'Jusqu\'à', class: 'nowrap', render: b => b.expires ? dateTime(b.expires) : 'définitif' },
        { label: '', class: 'actions', render: b => button('Débloquer', x => act('/api/bans/remove', { ip: b.ip }, x), 'small') }
      ], d.bans, { empty: 'Aucune adresse bannie.' }));
      fill(attackers, table([
        { label: 'Adresse', class: 'mono', render: a => a.ip },
        { label: 'Score', num: true, render: a => a.score },
        { label: 'Détections', num: true, render: a => a.hits },
        { label: 'Techniques', render: a => a.rules.join(', ') },
        { label: 'Dernière requête', class: 'mono break', render: a => a.lastPath },
        { label: 'Vu', class: 'nowrap', render: a => ago(a.last) },
        { label: '', class: 'actions', render: a => a.banned ? badge('good', 'bannie') : a.exempt ? badge('info', 'exemptée') : banButton(a.ip) }
      ], d.attackers, { empty: 'Personne ne t\'attaque pour le moment.' }));
      fill(events, table([
        { label: 'Quand', class: 'nowrap', render: e => dateTime(e.time) },
        { label: 'Adresse', class: 'mono', render: e => e.ip },
        { label: 'Type', render: e => badge(e.score >= 100 ? 'crit' : 'warn', e.rule) },
        { label: 'Requête', class: 'mono break', render: e => e.detail },
        { label: '', render: e => e.banned ? badge('good', 'bannie') : '' }
      ], d.events.slice(0, 100), { empty: 'Aucune détection.' }));
      fill(logins, table([
        { label: 'Quand', class: 'nowrap', render: e => dateTime(e.time) },
        { label: 'Résultat', render: e => badge(e.success ? 'good' : 'crit', e.success ? 'connecté (RDP)' : 'refusé') },
        { label: 'Compte', render: e => e.user },
        { label: 'Adresse', class: 'mono', render: e => e.ip },
        { label: 'Machine', render: e => e.machine },
        { label: '', class: 'actions', render: e => !e.success && banButton(e.ip) }
      ], d.logins, { empty: 'Aucune connexion enregistrée.' }));
    }
    const later = throttle(update, 2000);
    return { update, every: 8000, on: { threat: later, security: later, bans: later } };
  }
};

/* ---------- Audit ---------- */
function scoreRing(score, level) {
  const gauge = ring(112, 10);
  const wrap = h('div', { class: 'score-wrap' }, gauge.el, h('div', { class: 'score' }, score));
  wrap.style.setProperty('--ring', `var(--${level})`);
  requestAnimationFrame(() => requestAnimationFrame(() => gauge.set(score)));
  return wrap;
}

Pages.audit = {
  title: t('page.audit'), group: t('grp.protection'), icon: 'check',
  async mount(root) {
    const out = h('div', { class: 'stack' });
    const show = report => {
      const color = report.score >= 85 ? 'good' : report.score >= 60 ? 'warn' : 'crit';
      fill(out,
        card('Note de sécurité', h('div', { class: 'row' }, scoreRing(report.score, color), h('div', { class: 'muted' }, '/ 100'),
          badge(color, color === 'good' ? 'bon' : color === 'warn' ? 'à améliorer' : 'à corriger vite'), h('span', { class: 'muted' }, `Analyse du ${dateTime(report.time)}`))),
        card('Points vérifiés', report.checks.map(c => h('div', { class: 'check-item' },
          badge(AUDIT_LEVEL[c.level], c.level),
          h('div', {}, h('div', {}, h('b', {}, c.title), h('span', { class: 'muted' }, ` · ${c.category}`)),
            c.detail && h('div', { class: 'muted break' }, c.detail), c.fix && h('div', { class: 'fix' }, '→ ' + c.fix))))));
    };
    root.append(h('div', { class: 'row' }, button('Relancer l\'analyse', async b => {
      b.disabled = true;
      try { show(await api('/api/audit/run', {})); } catch (e) { toast(e.message, 'error-toast'); }
      b.disabled = false;
    }, 'primary')), out);
    fill(out, h('div', { class: 'empty' }, 'Analyse en cours…'));
    show(await api('/api/audit'));
  }
};

/* ---------- XAMPP ---------- */
const CONFIG_FILES = [
  ['apache', 'httpd.conf', 'Apache (httpd.conf)'], ['apache', 'extra\\httpd-vhosts.conf', 'Sites (vhosts)'], ['apache', 'extra\\httpd-ssl.conf', 'HTTPS (ssl)'],
  ['apache', 'extra\\httpd-xampp.conf', 'XAMPP / phpMyAdmin'], ['php', 'php.ini', 'PHP (php.ini)'], ['mysqlbin', 'my.ini', 'MySQL (my.ini)']
];

async function editFile(root, path, onSaved) {
  let content;
  try { content = (await api(`/api/files/text?root=${root}&path=${encodeURIComponent(path)}`)).content; }
  catch (e) { toast(e.message, 'error-toast'); return; }
  const crlf = content.includes('\r\n');
  const area = h('textarea', { class: 'editor', spellcheck: 'false', 'aria-label': path });
  area.value = content;
  await dialog(path, area, [
    { label: 'Fermer', value: async () => area.value.replace(/\n/g, crlf ? '\r\n' : '\n') === content || await confirmBox('Abandonner les modifications ?', 'Le fichier ne sera pas enregistré.', 'Abandonner') ? null : undefined },
    {
      label: 'Enregistrer', class: 'primary', value: async () => {
        const text = crlf ? area.value.replace(/\n/g, '\r\n') : area.value;
        const saved = await act('/api/files/text', { root, path, content: text });
        if (!saved) return undefined;
        onSaved?.();
        return true;
      }
    }
  ], true);
}

Pages.xampp = {
  title: t('page.xampp'), group: t('grp.admin'), icon: 'server',
  async mount(root) {
    const list = h('div', { class: 'stack' }), info = h('p', { class: 'muted' }), test = h('div');
    root.append(
      card('Services', h('div', { class: 'stack' }, info, list)),
      card('Configuration', h('div', { class: 'stack' },
        h('p', { class: 'muted' }, 'Chaque modification garde une copie. Une configuration Apache refusée est annulée automatiquement.'),
        h('div', { class: 'row' }, CONFIG_FILES.map(([r, p, label]) => button(label, () => editFile(r, p)))),
        h('div', { class: 'row' }, button('Tester la configuration Apache', async b => {
          b.disabled = true;
          try {
            const r = await api('/api/xampp/configtest', {});
            fill(test, badge(r.ok ? 'good' : 'crit', r.ok ? 'Configuration valide' : 'Configuration invalide'), h('pre', {}, r.message));
          } catch (e) { toast(e.message, 'error-toast'); }
          b.disabled = false;
        }, 'primary')), test)));
    return {
      every: 4000,
      async update() {
        const d = await api('/api/xampp');
        info.textContent = d.root ? `Dossier : ${d.root} · ports web : ${d.ports.join(', ')}` : 'XAMPP introuvable : indique son dossier dans les réglages.';
        fill(list, d.components.filter(c => c.installed).map(c => h('div', { class: 'card' }, componentRow(c, [
          (c.id === 'apache' || c.id === 'mysql') && h('label', { class: 'check' },
            h('input', { type: 'checkbox', checked: c.watched, onchange: e => act('/api/xampp/watch', { id: c.id, on: e.target.checked }) }), 'Relancer si ça plante'),
          (c.id === 'apache' || c.id === 'mysql') && !c.service && button('Démarrer avec Windows', async b => {
            if (await confirmBox('Installer en service ?', `${c.name} sera redémarré puis lancé automatiquement à chaque démarrage du serveur.`, 'Installer', false))
              act(`/api/xampp/${c.id}/install-service`, { force: false }, b);
          }, 'small')
        ]))));
      }
    };
  }
};

/* ---------- Services Windows ---------- */
Pages.services = {
  title: t('page.services'), group: t('grp.admin'), icon: 'layers',
  async mount(root) {
    let list = [], filter = '';
    const out = h('div');
    const search = h('input', { placeholder: 'Chercher un service…', class: 'grow', oninput: () => { filter = search.value.toLowerCase(); draw(); } });
    const run = (s, action, label) => button(label, async b => {
      if (action !== 'start' && !await confirmBox(`${label} « ${s.display} » ?`, 'Ce service sera interrompu.', label)) return;
      if (await act('/api/services', { name: s.name, action }, b)) load();
    }, 'small' + (action === 'stop' ? ' danger' : ''));
    function draw() {
      fill(out, table([
        { label: 'Service', render: s => [s.display, h('div', { class: 'muted mono' }, s.name)] },
        { label: 'État', render: s => badge(s.status === 'démarré' ? 'good' : 'info', s.status) },
        { label: 'Démarrage', render: s => s.start },
        {
          label: '', class: 'actions', render: s => s.status === 'démarré'
            ? (s.protected ? h('span', { class: 'muted' }, 'protégé') : [run(s, 'restart', 'Redémarrer'), run(s, 'stop', 'Arrêter')])
            : run(s, 'start', 'Démarrer')
        }
      ], list.filter(s => !filter || `${s.name} ${s.display} ${s.status}`.toLowerCase().includes(filter))));
    }
    const load = async () => { list = await api('/api/services'); draw(); };
    root.append(card('', h('div', { class: 'stack' }, h('div', { class: 'row' }, search, button('Actualiser', load)), out)));
    await load();
  }
};

/* ---------- Sites ---------- */
Pages.sites = {
  title: t('page.sites'), group: t('grp.admin'), icon: 'globe',
  async mount(root) {
    const grid = h('div', { class: 'grid' }), renew = h('div', { class: 'stack' });
    const url = h('input', { placeholder: 'https://mon-autre-site.fr', class: 'grow', 'aria-label': 'Adresse d\'un site' });
    root.append(
      h('div', { class: 'row' }, button('Vérifier maintenant', async b => { await act('/api/sites/check', {}, b); }, 'primary'), url,
        button('Surveiller ce site', async b => { if (url.value.trim() && await act('/api/sites/add', { url: url.value }, b)) url.value = ''; })),
      grid, card('Certificat HTTPS', renew));
    async function update() {
      const d = await api('/api/sites');
      fill(grid, d.sites.length ? d.sites.map(s => card('', h('div', { class: 'stack site s-' + (SITE_STATE[s.state] || 'info') },
        h('div', { class: 'row' }, h('h3', { class: 'grow' }, s.url.replace(/\/$/, '')), badge(SITE_STATE[s.state] || 'info', s.state)),
        h('div', { class: 'muted' }, s.code ? `Code ${s.code} · ${s.ms} ms · disponibilité ${s.uptime} %` : s.detail || 'En attente du premier contrôle'),
        s.code > 0 && s.detail && h('div', { class: 'muted break' }, s.detail),
        sparkline(s.history, 290, 34),
        s.certDays != null && h('div', {}, badge(s.certDays < 0 || s.certProblem ? 'crit' : s.certDays < 14 ? 'warn' : 'good',
          s.certDays < 0 ? `Certificat expiré depuis ${-s.certDays} jour(s)` : `Certificat : ${s.certDays} jour(s) restants${s.certProblem ? ' — ' + s.certProblem : ''}`),
          h('div', { class: 'muted' }, `${s.issuer} · jusqu'au ${new Date(s.certExpires).toLocaleDateString('fr-FR')}`)),
        !s.certDays && s.certProblem && h('div', {}, badge('crit', 'Certificat ' + s.certProblem)),
        h('div', { class: 'muted' }, 'DNS : ' + (s.dns || '—'), s.pointsHere === false ? [' ', badge('warn', 'ne pointe pas ici')] : ''),
        s.docRoot && h('div', { class: 'muted mono break' }, s.docRoot),
        h('div', { class: 'row' }, h('a', { class: 'btn small', href: s.url, target: '_blank', rel: 'noopener noreferrer' }, 'Ouvrir'),
          s.manual && button('Retirer', b => act('/api/sites/remove', { url: s.url }, b), 'small danger'))))) : h('div', { class: 'empty' }, 'Aucun site détecté dans la configuration Apache.'));
      fill(renew, d.acme ? [
        h('p', {}, `${d.acme.kind} trouvé : `, h('span', { class: 'mono' }, d.acme.path)),
        h('div', { class: 'row' }, button('Renouveler le certificat', async b => {
          const password = await askPassword('Renouveler le certificat ?', `${d.acme.path} va être exécuté sur le serveur, puis Apache redémarré.`);
          if (!password) return;
          b.disabled = true;
          toast('Renouvellement en cours, cela peut prendre une minute…');
          try {
            const r = await api('/api/sites/renew', { password });
            await dialog('Résultat', h('pre', {}, r.message), [{ label: 'Fermer', main: true }], true);
          } catch (e) { await dialog('Échec', h('pre', {}, e.message), [{ label: 'Fermer', main: true }], true); }
          b.disabled = false;
          update();
        }, 'primary'))
      ] : h('p', { class: 'muted' }, 'Ni win-acme ni certbot détectés. Pour obtenir un certificat gratuit : télécharge win-acme (win-acme.com) sur le serveur dans C:\\win-acme, lance wacs.exe en administrateur et suis l\'assistant. Ce bouton apparaîtra ensuite.'));
    }
    return { update, every: 15000 };
  }
};

/* ---------- Réseau local ---------- */
Pages.lan = {
  title: t('page.lan'), group: t('grp.network'), icon: 'net',
  async mount(root) {
    const info = h('span', { class: 'muted' }), devices = h('div'), output = h('pre', { hidden: true });
    const host = h('input', { placeholder: 'Adresse ou nom (ex. 192.168.1.1, google.fr)', class: 'grow', 'aria-label': 'Cible' });
    const port = h('input', { type: 'number', value: '443', min: '1', max: '65535', 'aria-label': 'Port' });
    const run = tool => async b => {
      if (!host.value.trim()) return toast('Indique une cible.', 'warn-toast');
      b.disabled = true;
      output.hidden = false;
      output.textContent = 'En cours…';
      try { output.textContent = (await api('/api/tools', { tool, host: host.value, port: Number(port.value) || 0 })).output; }
      catch (e) { output.textContent = e.message; }
      b.disabled = false;
    };
    const scan = button('Scanner le réseau', b => act('/api/lan/scan', {}, b), 'primary');
    root.append(h('div', { class: 'row' }, scan, info), card('Appareils', devices),
      card('Outils réseau (lancés depuis le serveur)', h('div', { class: 'stack' },
        h('div', { class: 'row' }, host, port, button('Ping', run('ping')), button('Tracer la route', run('trace')), button('DNS', run('dns')), button('Tester le port', run('port'))), output)));
    async function update() {
      const d = await api('/api/lan');
      scan.disabled = d.scanning;
      scan.textContent = d.scanning ? 'Scan en cours…' : 'Scanner le réseau';
      info.textContent = d.last ? `${d.devices.filter(x => x.online).length} appareils en ligne sur ${d.subnet} · scan ${ago(d.last)}` : 'Premier scan en cours…';
      const link = (ip, p) => [80, 443, 8080, 9443, 32400].includes(p)
        ? h('a', { href: `${p === 443 || p === 9443 ? 'https' : 'http'}://${ip}:${p}`, target: '_blank', rel: 'noopener noreferrer' }, p) : p;
      fill(devices, table([
        { label: 'État', render: x => badge(x.online ? 'good' : 'info', x.online ? 'en ligne' : 'absent') },
        { label: 'Adresse', class: 'mono', render: x => x.ip },
        { label: 'Nom', render: x => [x.name || x.host || h('span', { class: 'muted' }, 'inconnu'), x.role && h('span', { class: 'muted' }, ` (${x.role})`), x.name && x.host && h('div', { class: 'muted' }, x.host)] },
        { label: 'MAC', class: 'mono', render: x => x.mac },
        { label: 'Ports ouverts', render: x => x.ports.length ? x.ports.flatMap((p, i) => [i ? ', ' : '', link(x.ip, p)]) : h('span', { class: 'muted' }, '—') },
        { label: 'Ping', num: true, render: x => x.pingMs == null ? '—' : x.pingMs + ' ms' },
        { label: 'Vu', class: 'nowrap', render: x => ago(x.lastSeen) },
        {
          label: '', class: 'actions', render: x => [
            button('Nommer', async () => { const r = await ask('Nommer l\'appareil', [{ name: 'name', label: x.mac, value: x.name }]); if (r) act('/api/lan/name', { mac: x.mac, name: r.name }); }, 'small'),
            !x.online && button('Réveiller', b => act('/api/lan/wake', { mac: x.mac }, b), 'small'),
            !x.online && button('Oublier', b => act('/api/lan/forget', { mac: x.mac }, b), 'small danger')
          ]
        }
      ], d.devices, { empty: 'Aucun appareil pour le moment.' }));
    }
    return { update, every: 5000, on: { lan: () => update() } };
  }
};

/* ---------- Fichiers ---------- */
const TEXT_EXT = /\.(php|phtml|html?|css|js|mjs|json|txt|md|xml|ini|conf|cfg|htaccess|env|sql|log|yml|yaml|csv|lua|sh|bat|cmd|ps1|twig|vue|ts)$|^\.[\w-]+$/i;
const filesState = { root: null, path: '' };

Pages.files = {
  title: t('page.files'), group: t('grp.admin'), icon: 'folder',
  async mount(root) {
    const roots = await api('/api/files/roots');
    if (!roots.length) { root.append(card('', h('div', { class: 'empty' }, 'Aucun dossier accessible : XAMPP introuvable.'))); return; }
    if (!roots.some(r => r.id === filesState.root)) Object.assign(filesState, { root: roots[0].id, path: '' });
    const crumbs = h('div', { class: 'row' }), out = h('div'), progress = h('div', { class: 'muted' });
    const join = name => filesState.path ? `${filesState.path}\\${name}` : name;
    const query = path => `root=${filesState.root}&path=${encodeURIComponent(path)}`;
    const go = path => { filesState.path = path; load(); };
    const select = h('select', { 'aria-label': 'Dossier', onchange: e => { filesState.root = e.target.value; go(''); } },
      roots.map(r => h('option', { value: r.id, selected: r.id === filesState.root }, r.label)));

    async function upload(items) { // [{ file, name }]
      let done = 0, failed = 0;
      for (const { file, name } of items) {
        progress.textContent = `Envoi ${++done} / ${items.length} : ${name} (${bytes(file.size)})`;
        try {
          await api(`/api/files/upload?${query(filesState.path)}&name=${encodeURIComponent(name)}`, undefined,
            { method: 'POST', body: file, headers: { 'Content-Type': 'application/octet-stream' } });
        } catch (e) { failed++; toast(`${name} : ${e.message}`, 'error-toast'); }
      }
      progress.textContent = '';
      toast(`${items.length - failed} fichier(s) envoyé(s)${failed ? `, ${failed} en échec` : ''}.`);
      load();
    }
    const picker = h('input', { type: 'file', multiple: true, hidden: true, onchange: () => { upload([...picker.files].map(f => ({ file: f, name: f.name }))); } });
    const folderPicker = h('input', { type: 'file', webkitdirectory: true, hidden: true, onchange: () => { upload([...folderPicker.files].map(f => ({ file: f, name: f.webkitRelativePath }))); } });

    // Glisser-déposer, dossiers compris.
    async function walk(entry, prefix, into) {
      if (entry.isFile) into.push({ file: await new Promise((ok, ko) => entry.file(ok, ko)), name: prefix + entry.name });
      else {
        const reader = entry.createReader();
        for (;;) {
          const batch = await new Promise((ok, ko) => reader.readEntries(ok, ko));
          if (!batch.length) break;
          for (const child of batch) await walk(child, prefix + entry.name + '/', into);
        }
      }
    }
    const drop = h('div', {
      class: 'drop',
      ondragover: e => { e.preventDefault(); drop.classList.add('over'); },
      ondragleave: () => drop.classList.remove('over'),
      ondrop: async e => {
        e.preventDefault();
        drop.classList.remove('over');
        const entries = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry()).filter(Boolean);
        const items = [];
        for (const entry of entries) await walk(entry, '', items);
        if (items.length) upload(items);
      }
    }, 'Glisse ici des fichiers ou des dossiers de ton PC pour les envoyer sur le serveur.');

    async function load() {
      let items;
      try { items = await api('/api/files/list?' + query(filesState.path)); }
      catch (e) {
        if (filesState.path) return go('');
        toast(e.message, 'error-toast');
        return;
      }
      const parts = filesState.path.split('\\').filter(Boolean);
      fill(crumbs, button(roots.find(r => r.id === filesState.root).label, () => go(''), 'small'),
        parts.map((p, i) => ['›', button(p, () => go(parts.slice(0, i + 1).join('\\')), 'small')]));
      fill(out, table([
        { label: 'Nom', class: 'break', render: f => h('a', { href: '#files', onclick: e => { e.preventDefault(); open(f); } }, icon(f.dir ? 'folder' : 'file'), f.name) },
        { label: 'Taille', num: true, render: f => f.dir ? '—' : bytes(f.size) },
        { label: 'Modifié', class: 'nowrap', render: f => dateTime(f.modified) },
        {
          label: '', class: 'actions', render: f => [
            h('a', { class: 'btn small', href: `/api/files/download?${query(join(f.name))}`, download: f.dir ? f.name + '.zip' : f.name }, 'Télécharger'),
            /\.zip$/i.test(f.name) && !f.dir && button('Extraire', async b => {
              if (await confirmBox('Extraire l\'archive ?', 'Les fichiers du même nom seront remplacés (une copie est gardée).', 'Extraire', false))
                if (await act('/api/files/extract', { root: filesState.root, path: join(f.name) }, b)) load();
            }, 'small'),
            button('Renommer', async () => {
              const r = await ask('Renommer', [{ name: 'name', label: 'Nouveau nom', value: f.name }]);
              if (r && await act('/api/files/rename', { root: filesState.root, path: join(f.name), name: r.name })) load();
            }, 'small'),
            button('Supprimer', async b => {
              if (await confirmBox(`Supprimer « ${f.name} » ?`, 'Il ira dans la corbeille de Vigie (30 jours).', 'Supprimer'))
                if (await act('/api/files/delete', { root: filesState.root, path: join(f.name) }, b)) load();
            }, 'small danger')
          ]
        }
      ], items, { empty: 'Dossier vide.' }));
    }
    function open(f) {
      if (f.dir) go(join(f.name));
      else if (TEXT_EXT.test(f.name) && f.size <= 2_000_000) editFile(filesState.root, join(f.name), load);
      else location.href = `/api/files/download?${query(join(f.name))}`;
    }
    async function trash() {
      const items = await api('/api/files/trash');
      await dialog('Corbeille', table([
        { label: 'Nom', class: 'break', render: t => [t.name, h('div', { class: 'muted mono' }, t.original)] },
        { label: 'Supprimé le', class: 'nowrap', render: t => dateTime(t.deleted) },
        { label: '', class: 'actions', render: t => button('Restaurer', async b => { if (await act('/api/files/restore', { id: t.id }, b)) { b.closest('tr').remove(); load(); } }, 'small') }
      ], items, { empty: 'La corbeille est vide.' }), [{ label: 'Fermer', main: true }], true);
    }
    root.append(card('', h('div', { class: 'stack' },
      h('div', { class: 'row' }, select,
        button('Envoyer des fichiers', () => picker.click(), 'primary'), button('Envoyer un dossier', () => folderPicker.click()),
        button('Nouveau dossier', async () => {
          const r = await ask('Nouveau dossier', [{ name: 'name', label: 'Nom' }]);
          if (r?.name && await act('/api/files/mkdir', { root: filesState.root, path: join(r.name) })) load();
        }),
        button('Nouveau fichier', async () => {
          const r = await ask('Nouveau fichier', [{ name: 'name', label: 'Nom', placeholder: 'page.php' }]);
          if (r?.name && await act('/api/files/text', { root: filesState.root, path: join(r.name), content: '' })) { await load(); editFile(filesState.root, join(r.name), load); }
        }),
        button('Actualiser', load), button('Corbeille', trash), picker, folderPicker),
      crumbs, drop, progress, out)));
    await load();
  }
};

/* ---------- Sauvegardes ---------- */
Pages.backups = {
  title: t('page.backups'), group: t('grp.admin'), icon: 'archive',
  async mount(root) {
    const status = h('div'), list = h('div'), form = h('div');
    const run = button('Sauvegarder maintenant', b => act('/api/backups/run', {}, b), 'primary');
    let built = false;
    function buildForm(c) {
      const enabled = h('input', { type: 'checkbox', checked: c.enabled }), mysql = h('input', { type: 'checkbox', checked: c.includeMySql });
      const hour = h('input', { type: 'number', min: 0, max: 23, value: c.hour }), keep = h('input', { type: 'number', min: 1, max: 90, value: c.keep });
      const folder = h('input', { value: c.folder });
      fill(form, h('div', { class: 'stack' },
        h('label', { class: 'check' }, enabled, 'Sauvegarde automatique chaque jour'),
        h('label', { class: 'check' }, mysql, 'Inclure toutes les bases MySQL'),
        h('div', { class: 'form' }, h('label', {}, 'Heure (0 à 23)', hour), h('label', {}, 'Nombre de sauvegardes gardées', keep), h('label', {}, 'Dossier sur le serveur', folder)),
        h('div', { class: 'row' }, button('Enregistrer', async b => {
          const body = { backupEnabled: enabled.checked, backupMySql: mysql.checked, backupHour: Number(hour.value), backupKeep: Number(keep.value), backupFolder: folder.value };
          if (folder.value !== c.folder) {
            body.password = await askPassword('Changer le dossier de sauvegarde', 'Confirme avec ton mot de passe.');
            if (!body.password) return;
          }
          if (await act('/api/settings', body, b)) c.folder = folder.value;
        }))));
    }
    root.append(h('div', { class: 'row' }, run, status),
      card('Sauvegardes disponibles', list), card('Réglages', form),
      h('p', { class: 'muted' }, 'Contenu : htdocs, configuration Apache, php.ini, my.ini, dossiers ajoutés et bases MySQL. Télécharge une copie sur ton PC de temps en temps : un disque qui lâche emporte aussi ses sauvegardes.'));
    async function update() {
      const d = await api('/api/backups');
      if (!built) { built = true; buildForm(d.settings); }
      run.disabled = d.running;
      fill(status, d.running ? badge('warn', d.step || 'En cours…') : d.last ? badge(d.last.startsWith('Échec') ? 'crit' : 'good', d.last) : null);
      fill(list, table([
        { label: 'Fichier', class: 'mono', render: f => f.name },
        { label: 'Taille', num: true, render: f => bytes(f.size) },
        { label: 'Créée le', class: 'nowrap', render: f => dateTime(f.created) },
        {
          label: '', class: 'actions', render: f => [
            h('a', { class: 'btn small', href: '/api/backups/download?name=' + encodeURIComponent(f.name), download: f.name }, 'Télécharger sur ce PC'),
            button('Supprimer', async b => { if (await confirmBox('Supprimer la sauvegarde ?', f.name, 'Supprimer')) act('/api/backups/remove', { name: f.name }, b); }, 'small danger')
          ]
        }
      ], d.files, { empty: 'Aucune sauvegarde pour le moment.' }));
    }
    return { update, every: 5000, on: { backup: () => update() } };
  }
};

/* ---------- MySQL ---------- */
Pages.mysql = {
  title: t('page.database'), group: t('grp.admin'), icon: 'db',
  async mount(root) {
    const out = h('div', { class: 'stack' });
    root.append(out);
    const label = { Uptime: 'Allumée depuis', Threads_connected: 'Connexions', Threads_running: 'Requêtes en cours', Questions: 'Requêtes traitées', Slow_queries: 'Requêtes lentes', Aborted_connects: 'Connexions refusées', Max_used_connections: 'Pic de connexions' };
    return {
      every: 5000,
      async update() {
        const d = await api('/api/mysql');
        if (d.error) { fill(out, card('MySQL injoignable', h('div', { class: 'stack' }, h('pre', {}, d.error), h('p', { class: 'muted' }, 'Vérifie que MySQL est démarré (page XAMPP) et que le mot de passe est renseigné dans les réglages.')))); return; }
        const tiles = Object.entries(label).filter(([k]) => d.status[k] != null).map(([k, l]) => {
          const t = tile(l);
          t.set(k === 'Uptime' ? duration(Number(d.status[k])) : Number(d.status[k]).toLocaleString('fr-FR'));
          return t.el;
        });
        const generic = (data, actions) => data ? table([
          ...data.columns.map((c, i) => ({ label: c, class: 'break', render: r => c === 'octets' ? bytes(Number(r[i])) : (r[i] ?? '').slice(0, 300) })),
          ...(actions ? [actions(data)] : [])
        ], data.rows) : h('div', { class: 'empty' }, 'Indisponible.');
        fill(out, h('div', { class: 'tiles' }, tiles), card('Bases', generic(d.databases)),
          card('Requêtes et connexions en cours', generic(d.processes, data => ({
            label: '', class: 'actions', render: r => button('Interrompre', async b => {
              const id = Number(r[data.columns.indexOf('Id')]);
              if (await confirmBox('Interrompre cette connexion ?', `Connexion ${id}`, 'Interrompre')) act('/api/mysql/kill', { id }, b);
            }, 'small danger')
          }))));
      }
    };
  }
};

/* ---------- Journaux Windows ---------- */
Pages.events = {
  title: t('page.logs'), group: t('grp.tracking'), icon: 'list',
  async mount(root) {
    const out = h('div');
    root.append(card('Erreurs système des dernières 24 heures', out));
    const d = await api('/api/events');
    fill(out, table([
      { label: 'Quand', class: 'nowrap', render: e => dateTime(e.time) },
      { label: 'Niveau', render: e => badge(e.level === 'critique' ? 'crit' : 'warn', e.level) },
      { label: 'Source', render: e => `${e.source} (${e.id})` },
      { label: 'Message', class: 'break', render: e => e.message }
    ], d.system, { empty: 'Aucune erreur système. Parfait.' }));
  }
};

/* ---------- Alertes ---------- */
Pages.alerts = {
  title: t('page.alerts'), group: t('grp.tracking'), icon: 'bell',
  async mount(root) {
    const out = h('div');
    root.append(h('div', { class: 'row' },
      button('Tout effacer', async b => { if (await confirmBox('Effacer les alertes ?', 'L\'historique des actions reste conservé.', 'Effacer')) act('/api/alerts/clear', {}, b); }),
      button('Tester la notification Discord', b => act('/api/alerts/test', {}, b))), card('', out));
    setUnread(0);
    const update = async () => fill(out, alertRows(await api('/api/alerts')));
    return { update, every: 10000, on: { alert: () => { setUnread(0); update(); } } };
  }
};

/* ---------- Historique des actions ---------- */
Pages.history = {
  title: t('page.history'), group: t('grp.tracking'), icon: 'clock',
  async mount(root) {
    const out = h('div');
    root.append(card('', out));
    return {
      every: 10000,
      async update() {
        fill(out, table([
          { label: 'Quand', class: 'nowrap', render: a => dateTime(a.time) },
          { label: 'Depuis', class: 'mono', render: a => a.ip },
          { label: 'Action', render: a => badge(a.ok ? 'good' : 'crit', a.action) },
          { label: 'Détail', class: 'break', render: a => a.detail }
        ], await api('/api/actions'), { empty: 'Aucune action pour le moment.' }));
      }
    };
  }
};

/* ---------- Console ---------- */
const consoleState = { output: '', history: [] };
Pages.console = {
  title: t('page.console'), group: t('grp.tools'), icon: 'term',
  async mount(root) {
    const out = h('div', { class: 'stack' });
    root.append(out);
    async function render() {
      state.me = await api('/api/me');
      if (state.me.terminalUntil < Date.now()) {
        fill(out, card('Console fermée', h('div', { class: 'stack' },
          h('p', {}, 'La console exécute des commandes PowerShell sur le serveur avec tous les droits. Elle reste fermée par sécurité et se referme seule au bout de 30 minutes.'),
          h('div', { class: 'row' }, button('Ouvrir la console', async () => {
            const password = await askPassword('Ouvrir la console', 'Confirme ton mot de passe.');
            if (password && await act('/api/terminal/enable', { password })) render();
          }, 'primary')))));
        return;
      }
      const screen = h('pre', {}, consoleState.output || 'PowerShell prêt.\n');
      const input = h('input', { class: 'grow mono', placeholder: 'Commande PowerShell (Entrée pour lancer)', 'aria-label': 'Commande' });
      let index = consoleState.history.length, busy = false;
      async function send(command) {
        if (busy || !command.trim()) return;
        busy = true;
        consoleState.history.push(command);
        index = consoleState.history.length;
        consoleState.output += `\nPS> ${command}\n`;
        screen.textContent = consoleState.output + '…';
        input.value = '';
        try { consoleState.output += (await api('/api/terminal/run', { command })).output; }
        catch (e) { consoleState.output += e.message + '\n'; if (e.status === 403) { busy = false; return render(); } }
        consoleState.output = consoleState.output.slice(-60000);
        screen.textContent = consoleState.output;
        screen.scrollTop = screen.scrollHeight;
        busy = false;
        input.focus();
      }
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') send(input.value);
        else if (e.key === 'ArrowUp' && index > 0) { input.value = consoleState.history[--index]; e.preventDefault(); }
        else if (e.key === 'ArrowDown') input.value = consoleState.history[++index] || '';
      });
      const quick = [['Adresses IP', 'ipconfig /all'], ['Ports ouverts', 'netstat -ano | Select-String LISTENING'],
        ['Info système', 'systeminfo'], ['Sessions ouvertes', 'quser'], ['Plus gros dossiers htdocs', 'Get-ChildItem C:\\xampp\\htdocs -Directory | ForEach-Object { [pscustomobject]@{Dossier=$_.Name; Mo=[math]::Round((Get-ChildItem $_.FullName -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum/1MB,1)} } | Sort-Object Mo -Descending | Format-Table']];
      fill(out, card('PowerShell (droits système)', h('div', { class: 'stack' },
        h('div', { class: 'row' }, quick.map(([l, c]) => button(l, () => send(c), 'small'))),
        screen, h('div', { class: 'row' }, input, button('Lancer', () => send(input.value), 'primary'),
          button('Vider', () => { consoleState.output = ''; screen.textContent = ''; }),
          button('Fermer la console', async () => { if (await act('/api/terminal/disable')) render(); }, 'danger')),
        h('p', { class: 'muted' }, `Ouverte jusqu'à ${clock(state.me.terminalUntil)}. Chaque commande est inscrite dans l'historique. Les programmes qui attendent une réponse ne fonctionnent pas ici.`))));
      input.focus();
    }
    await render();
  }
};

/* ---------- Réglages ---------- */
Pages.settings = {
  title: t('page.settings'), group: t('grp.tools'), icon: 'sliders',
  async mount(root) {
    const x = await api('/api/settings');
    const input = (value, attrs = {}) => h('input', { ...attrs, value: value ?? '' });
    const check = (value, label) => { const box = h('input', { type: 'checkbox', checked: value }); return { box, el: h('label', { class: 'check' }, box, label) }; };
    const field = (label, el) => h('label', {}, label, el);
    async function save(body, btn, needsPassword) {
      if (needsPassword) {
        body.password = await askPassword('Réglage sensible', 'Confirme avec ton mot de passe.');
        if (!body.password) return;
      }
      if (await act('/api/settings', body, btn)) route();
    }

    const autoBan = check(x.autoBan, 'Bannir automatiquement les attaquants du site');
    const rdp = check(x.rdpProtection, 'Bannir les attaques sur le Bureau à distance');
    const publicIp = check(x.publicIpCheck, 'Vérifier l\'IP publique (api.ipify.org) pour contrôler le DNS');
    const lanScan = check(x.lanAutoScan, 'Scanner le réseau local toutes les 10 minutes');
    const threshold = input(x.banThreshold, { type: 'number', min: 30, max: 1000 });
    const hours = input(x.banHours, { type: 'number', min: 1, max: 8760 });
    const failures = input(x.rdpMaxFailures, { type: 'number', min: 3, max: 50 });
    const whitelist = h('textarea', { rows: 3, placeholder: 'Une adresse ou plage par ligne, ex. 90.1.2.3 ou 90.1.2.0/24' });
    whitelist.value = x.whitelist.join('\n');
    const lines = area => area.value.split('\n').map(v => v.trim()).filter(Boolean);
    const same = (a, b) => a.join('\n') === b.join('\n');

    const xamppPath = input(x.xamppPath, { placeholder: x.detected || 'C:\\xampp' });
    const mysqlUser = input(x.mySqlUser);
    const mysqlPassword = input('', { type: 'password', autocomplete: 'new-password', placeholder: x.hasMySqlPassword ? '(enregistré) — vide = inchangé, « - » = aucun' : 'aucun' });
    const webhook = input('', { type: 'password', autocomplete: 'off', placeholder: x.hasDiscordWebhook ? '(enregistré) — vide = inchangé, « - » = retirer' : 'https://discord.com/api/webhooks/…' });
    const cpu = input(x.cpuAlert, { type: 'number' }), ram = input(x.ramAlert, { type: 'number' }), disk = input(x.diskAlert, { type: 'number' });
    const extra = h('textarea', { rows: 3, placeholder: 'Un dossier par ligne, ex. D:\\serveur-jeu' });
    extra.value = x.extraRoots.join('\n');

    const current = input('', { type: 'password', autocomplete: 'current-password' });
    const next = input('', { type: 'password', autocomplete: 'new-password' });
    const again = input('', { type: 'password', autocomplete: 'new-password' });
    const updateFile = h('input', { type: 'file', accept: '.exe' });

    async function enableTotp() {
      const password = await askPassword('Double authentification', 'Confirme ton mot de passe.');
      if (!password) return;
      let setup;
      try { setup = await api('/api/totp/setup', { password }); } catch (e) { return toast(e.message, 'error-toast'); }
      const code = input('', { inputmode: 'numeric', maxlength: 7 });
      await dialog('Ajouter Vigie dans ton téléphone', h('div', { class: 'stack' },
        h('p', {}, 'Dans Google Authenticator ou Authy : « Ajouter » → « Saisir une clé », puis recopie :'),
        h('pre', {}, setup.secret.match(/.{1,4}/g).join(' ')),
        field('Code à 6 chiffres affiché par le téléphone', code)), [
        { label: 'Annuler', value: () => null },
        { label: 'Activer', class: 'primary', main: true, value: async () => (await act('/api/totp/enable', { code: code.value })) ? true : undefined }
      ]);
      route();
    }
    async function update(btn) {
      const file = updateFile.files[0];
      if (!file) return toast('Choisis d\'abord le fichier VigieServeur.exe.', 'warn-toast');
      const password = await askPassword('Mettre à jour Vigie', 'Le service redémarrera sur le serveur. Confirme ton mot de passe.');
      if (!password) return;
      btn.disabled = true;
      toast('Envoi de la mise à jour…');
      try {
        const encoded = btoa(String.fromCharCode(...new TextEncoder().encode(password)));
        const r = await api('/api/update', undefined, { method: 'POST', body: file, headers: { 'Content-Type': 'application/octet-stream', 'X-Vigie-Password': encoded } });
        toast(r.message);
        setTimeout(() => location.reload(), 30000);
      } catch (e) { toast(e.message, 'error-toast'); }
      btn.disabled = false;
    }
    async function power(action, label) {
      const password = await askPassword(`${label} le serveur ?`, 'Les sites seront coupés. Le serveur attend 30 secondes avant d\'agir.' + (action === 'shutdown' ? ' Une fois éteint, seul un réveil réseau ou le bouton du PC le rallumera.' : ''));
      if (password) act('/api/power', { action, password });
    }

    root.append(
      card('Apparence', h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Le thème s\'applique tout de suite et reste mémorisé sur ce poste.'), themePicker())),
      card('Protection', h('div', { class: 'stack' }, autoBan.el, rdp.el,
        h('div', { class: 'form' }, field('Score qui déclenche le bannissement', threshold), field('Durée d\'un bannissement (heures)', hours), field('Échecs de connexion Windows tolérés', failures)),
        field('Liste blanche (jamais bannis)', whitelist),
        h('div', { class: 'row' }, button('Enregistrer', b => save({ autoBan: autoBan.box.checked, rdpProtection: rdp.box.checked, banThreshold: Number(threshold.value), banHours: Number(hours.value), rdpMaxFailures: Number(failures.value), whitelist: lines(whitelist) }, b, !same(lines(whitelist), x.whitelist)), 'primary')))),
      card('Serveur et notifications', h('div', { class: 'stack' },
        h('div', { class: 'form' }, field(`Dossier XAMPP${x.detected ? ' (détecté : ' + x.detected + ')' : ''}`, xamppPath), field('Utilisateur MySQL', mysqlUser), field('Mot de passe MySQL', mysqlPassword),
          field('Webhook Discord pour les alertes', webhook), field('Alerte CPU (%)', cpu), field('Alerte mémoire (%)', ram), field('Alerte disque (%)', disk)),
        field('Dossiers supplémentaires accessibles (fichiers et sauvegardes)', extra), publicIp.el, lanScan.el,
        h('div', { class: 'row' }, button('Enregistrer', b => {
          const body = { mySqlUser: mysqlUser.value, mySqlPassword: mysqlPassword.value, discordWebhook: webhook.value, cpuAlert: Number(cpu.value), ramAlert: Number(ram.value), diskAlert: Number(disk.value), publicIpCheck: publicIp.box.checked, lanAutoScan: lanScan.box.checked };
          if (xamppPath.value !== x.xamppPath) body.xamppPath = xamppPath.value;
          if (!same(lines(extra), x.extraRoots)) body.extraRoots = lines(extra);
          save(body, b, webhook.value || body.xamppPath != null || body.extraRoots);
        }, 'primary')))),
      card('Accès à Vigie', h('div', { class: 'stack' },
        h('p', { class: 'muted' }, `Connecté avec ${state.me.account ? 'le compte Windows « ' + state.me.account + ' »' : 'le mot de passe Vigie'}. Tu peux aussi définir un mot de passe propre à Vigie (compte laissé vide à la connexion).`),
        h('div', { class: 'form' }, field('Mot de passe de connexion actuel', current), field('Mot de passe Vigie (10 caractères minimum)', next), field('Retape le nouveau', again)),
        h('div', { class: 'row' }, button('Enregistrer le mot de passe Vigie', async b => {
          if (next.value !== again.value) return toast('Les deux saisies sont différentes.', 'warn-toast');
          if (await act('/api/password', { current: current.value, next: next.value }, b)) current.value = next.value = again.value = '';
        })),
        h('div', { class: 'row' }, badge(x.totp ? 'good' : 'warn', x.totp ? 'Double authentification activée' : 'Double authentification désactivée'),
          x.totp ? button('Désactiver', async () => { const password = await askPassword('Désactiver la double authentification', ''); if (password && await act('/api/totp/disable', { password })) route(); }, 'danger')
            : button('Activer', enableTotp, 'primary')))),
      card('Alimentation du serveur', h('div', { class: 'row' },
        button('Redémarrer', () => power('restart', 'Redémarrer'), 'danger'), button('Éteindre', () => power('shutdown', 'Éteindre'), 'danger'),
        button('Annuler l\'arrêt programmé', () => act('/api/power', { action: 'cancel' })))),
      card('Mettre à jour Vigie', h('div', { class: 'stack' },
        h('p', { class: 'muted' }, `Version installée : ${state.me.version}. Choisis le nouveau VigieServeur.exe sur ce PC : le serveur se met à jour tout seul (et revient à l'ancien s'il ne démarre pas).`),
        h('div', { class: 'row' }, updateFile, button('Mettre à jour', update)))));
  }
};
