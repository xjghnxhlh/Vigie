'use strict';

const SITE_STATE = { online: 'good', maintenance: 'warn', protected: 'info', error: 'crit', offline: 'crit' };
const AUDIT_LEVEL = { critical: 'crit', warning: 'warn', info: 'info', ok: 'good' };
const ALERT_LEVEL = { critical: ['crit', 'critical'], warning: ['warn', 'warning'], info: ['info', 'info'] };

const throttle = (fn, ms) => {
  let waiting = false;
  return () => {
    if (waiting) return;
    waiting = true;
    setTimeout(() => { waiting = false; fn(); }, ms);
  };
};

async function banDialog(ip = '') {
  const r = await ask('Ban an address', [
    { name: 'ip', label: 'IP address', value: ip },
    { name: 'hours', label: 'Duration', value: '24', options: [['1', '1 hour'], ['24', '24 hours'], ['168', '7 days'], ['720', '30 days'], ['', 'Permanent']] },
    { name: 'reason', label: 'Reason', value: 'Manual ban' }
  ], 'Ban');
  if (r) await act('/api/bans', { ip: r.ip.trim(), hours: r.hours ? Number(r.hours) : null, reason: r.reason });
}
const banButton = ip => button('Ban', () => banDialog(ip), 'small danger');

async function toggleLockdown(active) {
  if (!active && !await confirmBox('Turn on lockdown mode?',
    'Your sites will only answer the local network: every visitor coming from the Internet will be cut off until you turn it back off.', 'Turn on')) return;
  await act('/api/lockdown', { on: !active });
}

const componentAction = async (c, action, btn) => {
  if (action === 'stop' && !await confirmBox(`Stop ${c.name}?`, 'Sites that depend on it will stop working.', 'Stop')) return;
  await act(`/api/xampp/${c.id}/${action}`, { force: false }, btn);
};

function componentRow(c, extra) {
  return h('div', { class: 'row comp' },
    h('div', { class: 'grow' }, badge(c.running ? 'good' : 'crit', c.name),
      h('div', { class: 'muted' }, c.running ? `running (${c.mode}) · ${bytes(c.memory)}${c.started ? ' · up for ' + duration((Date.now() - c.started) / 1000) : ''}` : 'stopped')),
    !c.running && button('Start', b => componentAction(c, 'start', b), 'small primary'),
    c.running && button('Restart', b => componentAction(c, 'restart', b), 'small'),
    c.running && button('Stop', b => componentAction(c, 'stop', b), 'small danger'),
    extra);
}

const alertRows = list => table([
  { label: 'When', class: 'nowrap', render: a => dateTime(a.time) },
  { label: 'Level', render: a => badge(...ALERT_LEVEL[a.severity]) },
  { label: 'Alert', render: a => [h('div', {}, a.title), h('div', { class: 'muted' }, a.message)] }
], list, { empty: 'No alerts. All quiet.' });

/* ---------- Status banner ---------- */
const hostOf = url => url.replace(/^https?:\/\//, '').replace(/\/$/, '');
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
function renderHero(el, o) {
  const problems = [];
  for (const c of o.components) if (c.installed !== false && !c.running) problems.push(['crit', `${c.name} is stopped`, '#xampp']);
  for (const x of o.sites) {
    if (x.state === 'error' || x.state === 'offline') problems.push(['crit', `${hostOf(x.url)} is not responding`, '#sites']);
    else if (x.certDays != null && x.certDays < 0) problems.push(['crit', `Certificate expired: ${hostOf(x.url)}`, '#sites']);
    else if (x.certDays != null && x.certDays < 14) problems.push(['warn', `Certificate for ${hostOf(x.url)}: ${x.certDays} d`, '#sites']);
  }
  for (const d of o.disks) {
    const used = Math.round(100 * (d.total - d.free) / d.total), name = d.name.replace(/\\$/, '');
    if (used >= 95) problems.push(['crit', `Disk ${name} is full (${used}%)`, '#files']);
    else if (used >= 85) problems.push(['warn', `Disk ${name} is filling up (${used}%)`, '#files']);
  }
  if (o.lockdown) problems.push(['warn', 'Lockdown mode active: sites are cut off from the Internet', '#security']);
  if (o.sample.cpu >= 90) problems.push(['warn', `CPU at ${Math.round(o.sample.cpu)}%`, '#processes']);
  if (o.sample.ram >= 90) problems.push(['warn', `Memory at ${Math.round(o.sample.ram)}%`, '#processes']);

  const level = problems.some(p => p[0] === 'crit') ? 'crit' : problems.length ? 'warn' : 'good';
  const up = o.sites.filter(x => x.state === 'online' || x.state === 'protected').length;
  const running = o.components.filter(c => c.running).length;
  const title = level === 'good' ? 'All quiet'
    : level === 'crit' ? plural(problems.length, 'issue to fix', 'issues to fix') : plural(problems.length, 'point to watch', 'points to watch');
  const items = level === 'good'
    ? [`${running}/${o.components.length} services running`, `${up}/${o.sites.length} sites online`, plural(o.attacks, 'attack', 'attacks') + ' in 24h',
      plural(o.bans, 'banned address', 'banned addresses'), `up for ${duration(o.uptime)}`].map(t => h('span', {}, t))
    : [...problems.slice(0, 5).map(([, text, href]) => h('a', { href, title: 'Open the related page' }, text)),
      problems.length > 5 && h('span', {}, `+ ${problems.length - 5} more`)];
  el.dataset.level = level;
  fill(el, h('span', { class: 'seal' }, icon(level === 'good' ? 'okc' : 'alert')), h('h2', {}, title), h('div', { class: 'items' }, items));
}

/* ---------- Overview ---------- */
Pages.overview = {
  title: t('page.overview'), group: t('grp.monitoring'), icon: 'home',
  async mount(root) {
    const tiles = {
      cpu: tile('CPU'), ram: tile('Memory'), net: tile('Network'), rps: tile('Web requests'),
      attacks: tile('Attacks (24h)'), bans: tile('Banned addresses')
    };
    let range = '10m', samples = [], overview = null;
    const load = lineChart({ series: [{ name: 'CPU', color: 'var(--s1)', get: d => d.cpu }, { name: 'Memory', color: 'var(--s2)', get: d => d.ram }], max: 100, format: v => `${Math.round(v)} %` });
    const net = lineChart({ series: [{ name: 'Received', color: 'var(--s1)', get: d => d.in }, { name: 'Sent', color: 'var(--s2)', get: d => d.out }], byteScale: true, format: rate });
    const rps = lineChart({ series: [{ name: 'Requests per second', color: 'var(--s1)', get: d => d.rps }], format: v => v.toLocaleString('en-US', { maximumFractionDigits: v >= 10 ? 0 : 2 }), height: 130 });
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
    const rangeSelect = h('select', { 'aria-label': 'Time range', onchange: e => { range = e.target.value; loadHistory(); } },
      h('option', { value: '10m' }, 'Last 10 minutes (live)'), h('option', { value: '1h' }, 'Last hour'), h('option', { value: '24h' }, 'Last 24 hours'));
    const tableButton = button('View as table', () => dialog('Measurements',
      table([
        { label: 'Time', render: d => clock(d.t) }, { label: 'CPU', num: true, render: d => d.cpu + ' %' },
        { label: 'RAM', num: true, render: d => d.ram + ' %' }, { label: 'Received', num: true, render: d => rate(d.in) },
        { label: 'Sent', num: true, render: d => rate(d.out) }, { label: 'Req/s', num: true, render: d => d.rps }
      ], samples.slice(-200).reverse()), [{ label: 'Close', main: true }], true), 'small');
    const components = h('div', { class: 'stack' }), sites = h('div'), disks = h('div', { class: 'stack' }), alerts = h('div');
    const lockButton = button('Lockdown mode', () => toggleLockdown(overview?.lockdown));
    const hero = h('section', { class: 'hero', 'data-level': 'good' });

    root.append(
      hero,
      h('div', { class: 'tiles' }, Object.values(tiles).map(t => t.el)),
      h('div', { class: 'toolbar' },
        button('Restart Apache', b => act('/api/xampp/apache/restart', { force: false }, b)),
        button('Restart MySQL', async b => { if (await confirmBox('Restart MySQL?', 'Sites will lose their database for a few seconds.', 'Restart')) act('/api/xampp/mysql/restart', { force: false }, b); }),
        button('Back up now', b => act('/api/backups/run', {}, b)),
        lockButton, h('span', { class: 'spacer' }), rangeSelect, tableButton),
      h('div', { class: 'grid' }, card('CPU and memory', load.el), card('Network traffic', net.el)),
      card('Web activity', rps.el),
      h('div', { class: 'grid' }, card('XAMPP services', components), card('Sites', sites), card('Disks', disks)),
      card('Latest alerts', alerts));

    async function update() {
      const o = overview = await api('/api/overview');
      renderHero(hero, o);
      tiles.attacks.set(String(o.attacks), `${o.loginFailures} Windows login failure(s)`);
      tiles.bans.set(String(o.bans), o.lockdown ? 'lockdown mode active' : 'in the firewall');
      lockButton.textContent = o.lockdown ? 'Turn off lockdown mode' : 'Lockdown mode';
      lockButton.className = 'btn ' + (o.lockdown ? 'on' : '');
      live(o.sample);
      tiles.ram.set(`${Math.round(o.sample.ram)} %`, `${bytes(o.totalMemory - o.freeMemory)} of ${bytes(o.totalMemory)}`, o.sample.ram);
      tiles.net.set(rate(o.sample.in + o.sample.out), `${o.established} established connections`);
      fill(components, o.components.length ? o.components.map(c => componentRow(c)) : h('div', { class: 'empty' }, 'XAMPP not detected.'));
      fill(sites, table([
        { label: 'Site', class: 'break', render: s => hostOf(s.url) },
        { label: 'State', render: s => badge(SITE_STATE[s.state] || 'info', s.state) },
        { label: 'Certificate', class: 'nowrap', render: s => s.certDays == null ? '—' : s.certDays < 0 ? badge('crit', 'expired') : badge(s.certDays < 14 ? 'warn' : 'good', s.certDays + ' d') }
      ], o.sites, { empty: 'No site detected.' }));
      fill(disks, o.disks.map(d => {
        const used = 100 * (d.total - d.free) / d.total, shown = Math.round(used), bar = h('i');
        bar.style.width = Math.min(100, used) + '%';
        return h('div', { class: 'disk ' + (shown >= 95 ? 'crit' : shown >= 85 ? 'warn' : '') },
          h('div', { class: 'row' }, h('b', { class: 'grow' }, d.name.replace(/\\$/, '')), h('span', { class: 'muted' }, `${bytes(d.free)} free of ${bytes(d.total)}`), h('b', {}, `${Math.round(used)} %`)),
          h('div', { class: 'meter' }, bar));
      }), h('div', { class: 'muted' }, `Up for ${duration(o.uptime)} · ${o.processCount} processes · ${o.cores} cores`));
      fill(alerts, alertRows(o.alerts));
      if (range !== '10m') await loadHistory();
    }
    function live(t) {
      tiles.cpu.set(`${Math.round(t.cpu)} %`, '', t.cpu);
      tiles.ram.set(`${Math.round(t.ram)} %`, overview ? `${bytes(overview.totalMemory * t.ram / 100)} of ${bytes(overview.totalMemory)}` : '', t.ram);
      tiles.net.set(rate(t.in + t.out), overview ? `${overview.established} established connections` : '');
      tiles.rps.set(t.rps.toLocaleString('en-US') + ' /s', 'average over 10 seconds');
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

/* ---------- Web traffic ---------- */
Pages.traffic = {
  title: t('page.traffic'), group: t('grp.monitoring'), icon: 'traffic',
  async mount(root) {
    let minutes = 60, filter = '', paused = false, rows = [];
    const tiles = { total: tile('Requests'), visitors: tile('Visitors (IP)'), data: tile('Data sent'), e4: tile('Client errors (4xx)'), e5: tile('Server errors (5xx)') };
    const timeline = stackedChart({
      series: [
        { name: 'Success (2xx)', color: 'var(--s1)', get: d => d.ok }, { name: 'Redirects (3xx)', color: 'var(--c3)', get: d => d.redirect },
        { name: 'Client errors (4xx)', color: 'var(--c4)', get: d => d.clientError }, { name: 'Server errors (5xx)', color: 'var(--crit)', get: d => d.serverError }
      ]
    });
    const ips = h('div'), paths = h('div'), agents = h('div'), errors = h('div'), live = h('div');
    const logTable = () => fill(live, table([
      { label: 'Time', class: 'nowrap', render: e => clock(e.time) },
      { label: 'Address', class: 'mono nowrap', render: e => e.ip },
      { label: 'Code', render: e => badge(e.status >= 500 ? 'crit' : e.status >= 400 ? 'warn' : 'good', e.status) },
      { label: 'Request', class: 'mono break', render: e => [`${e.method} ${e.path}`, e.threat && h('div', {}, badge('crit', e.threat))] },
      { label: 'Size', num: true, render: e => bytes(e.bytes) },
      { label: 'Browser', class: 'muted break', render: e => e.agent.slice(0, 90) },
      { label: '', class: 'actions', render: e => banButton(e.ip) }
    ], rows.slice(0, 150), { empty: 'Waiting for visits…', rowClass: e => e.threat ? 'threat' : '' }));
    const reload = async () => { rows = await api(`/api/web/access?count=150&filter=${encodeURIComponent(filter)}`); logTable(); };
    const search = h('input', { placeholder: 'Filter: IP, page, code, browser…', class: 'grow', oninput: throttle(() => { filter = search.value; reload(); }, 300) });
    const pause = button('Pause', () => { paused = !paused; pause.textContent = paused ? 'Resume' : 'Pause'; if (!paused) reload(); }, 'small');
    const period = h('select', { 'aria-label': 'Time range', onchange: e => { minutes = Number(e.target.value); update(); } },
      [[15, '15 minutes'], [60, '1 hour'], [360, '6 hours'], [1440, '24 hours']].map(([v, l]) => h('option', { value: v, selected: v === 60 }, l)));

    root.append(h('div', { class: 'row' }, period),
      h('div', { class: 'tiles' }, Object.values(tiles).map(t => t.el)),
      card('Requests over time', timeline.el),
      h('div', { class: 'grid' }, card('Most active addresses', ips), card('Most requested pages', paths), card('Browsers and bots', agents)),
      card('Live visits', h('div', { class: 'stack' }, h('div', { class: 'row' }, search, pause), live)),
      card('Apache / PHP error log', errors));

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
        { label: 'Requests', num: true, render: r => r.count },
        { label: 'Errors', num: true, render: r => r.errors },
        ...(extra ? [{ label: '', class: 'actions', render: r => banButton(r.key) }] : [])
      ], list);
      fill(ips, ranked('Address', stats.ips, true));
      fill(paths, ranked('Page', stats.paths));
      fill(agents, ranked('Browser', stats.agents));
      const log = await api('/api/web/errors');
      fill(errors, log.lines.length ? h('pre', {}, log.lines.slice(0, 120).map(l => `${dateTime(l.time)}  [${l.level}]  ${l.message}`).join('\n'))
        : h('div', { class: 'empty' }, log.files.length ? 'No recent errors.' : 'No Apache log found (check the XAMPP folder in Settings).'));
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

/* ---------- Connections ---------- */
Pages.connections = {
  title: t('page.connections'), group: t('grp.monitoring'), icon: 'plug',
  async mount(root) {
    let filter = '', mode = 'ESTABLISHED', list = [];
    const top = h('div'), all = h('div'), nics = h('div');
    const search = h('input', { placeholder: 'Filter: address, port, program…', class: 'grow', oninput: () => { filter = search.value.toLowerCase(); draw(); } });
    const select = h('select', { 'aria-label': 'State', onchange: e => { mode = e.target.value; draw(); } },
      h('option', { value: 'ESTABLISHED' }, 'Established'), h('option', { value: 'LISTENING' }, 'Listening ports'), h('option', { value: '' }, 'All'));
    function draw() {
      const rows = list.filter(c => (!mode || c.state === mode) && (!filter || `${c.remote} ${c.localPort} ${c.remotePort} ${c.process} ${c.local}`.toLowerCase().includes(filter)))
        .sort((a, b) => a.localPort - b.localPort);
      fill(all, table([
        { label: 'Protocol', render: c => c.proto },
        { label: 'Local', class: 'mono', render: c => `${c.local}:${c.localPort}` },
        { label: 'Remote', class: 'mono', render: c => c.remotePort ? `${c.remote}:${c.remotePort}` : '—' },
        { label: 'State', render: c => c.state },
        { label: 'Program', render: c => `${c.process} (${c.pid})` }
      ], rows.slice(0, 400)));
      const groups = {};
      for (const c of list) if (c.state === 'ESTABLISHED' && !['127.0.0.1', '::1'].includes(c.remote)) {
        const g = groups[c.remote] ??= { ip: c.remote, count: 0, ports: new Set(), programs: new Set() };
        g.count++; g.ports.add(c.localPort); g.programs.add(c.process);
      }
      fill(top, table([
        { label: 'Remote address', class: 'mono', render: g => g.ip },
        { label: 'Connections', num: true, render: g => g.count },
        { label: 'Programs', render: g => [...g.programs].join(', ') },
        { label: 'Local ports', class: 'muted', render: g => [...g.ports].slice(0, 6).join(', ') },
        { label: '', class: 'actions', render: g => banButton(g.ip) }
      ], Object.values(groups).sort((a, b) => b.count - a.count).slice(0, 30), { empty: 'No remote connections.' }));
    }
    root.append(card('Who is connected to the server', top), card('All connections', h('div', { class: 'stack' }, h('div', { class: 'row' }, search, select), all)), card('Network adapters', nics));
    return {
      every: 4000,
      async update() {
        list = await api('/api/connections');
        const o = await api('/api/overview');
        fill(nics, table([
          { label: 'Adapter', render: n => n.name }, { label: 'Address', class: 'mono', render: n => n.address },
          { label: 'Link speed', num: true, render: n => n.speed > 0 ? `${Math.round(n.speed / 1e6)} Mbit/s` : '—' },
          { label: 'Received', num: true, render: n => `${rate(n.rateIn)} (${bytes(n.totalIn)})` },
          { label: 'Sent', num: true, render: n => `${rate(n.rateOut)} (${bytes(n.totalOut)})` }
        ], o.interfaces));
        draw();
      }
    };
  }
};

/* ---------- Processes ---------- */
Pages.processes = {
  title: t('page.processes'), group: t('grp.monitoring'), icon: 'cpu',
  async mount(root) {
    let list = [], filter = '', sort = 'cpu';
    const out = h('div');
    const search = h('input', { placeholder: 'Search for a program…', class: 'grow', oninput: () => { filter = search.value.toLowerCase(); draw(); } });
    const by = key => () => { sort = key; draw(); };
    function draw() {
      const rows = list.filter(p => !filter || `${p.name} ${p.path} ${p.pid}`.toLowerCase().includes(filter))
        .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : b[sort] - a[sort] || b.memory - a.memory);
      fill(out, table([
        { label: 'Program', sort: by('name'), render: p => [p.name, h('div', { class: 'muted break mono' }, p.path)] },
        { label: 'PID', num: true, render: p => p.pid },
        { label: 'CPU ▾', num: true, sort: by('cpu'), render: p => p.cpu.toFixed(1) + ' %' },
        { label: 'Memory ▾', num: true, sort: by('memory'), render: p => bytes(p.memory) },
        { label: 'Threads', num: true, render: p => p.threads },
        {
          label: '', class: 'actions', render: p => p.protected ? h('span', { class: 'muted' }, 'protected') : button('Stop', async b => {
            if (await confirmBox(`Stop ${p.name}?`, `Process ${p.pid} and its children will be closed immediately. Unsaved data will be lost.`, 'Stop'))
              act('/api/processes/kill', { pid: p.pid, name: p.name }, b);
          }, 'small danger')
        }
      ], rows));
    }
    root.append(card('', h('div', { class: 'stack' }, h('div', { class: 'row' }, search), out)));
    return { every: 3000, async update() { list = await api('/api/processes'); if (!out.matches(':hover')) draw(); } };
  }
};

/* ---------- Security ---------- */
Pages.security = {
  title: t('page.security'), group: t('grp.protection'), icon: 'shield',
  async mount(root) {
    const tiles = { attacks: tile('Threats detected'), bans: tile('Banned addresses'), logins: tile('Windows login failures'), auto: tile('Automatic banning') };
    const attackers = h('div'), events = h('div'), bans = h('div'), logins = h('div'), note = h('p', { class: 'muted' });
    let lockdown = false;
    const lock = button('Lockdown mode', () => toggleLockdown(lockdown));
    root.append(
      h('div', { class: 'tiles' }, Object.values(tiles).map(t => t.el)),
      h('div', { class: 'row' }, button('Ban an address…', () => banDialog(), 'primary'), lock,
        h('span', { class: 'muted' }, 'Lockdown mode cuts sites off from the Internet (the local network is still served).')),
      card('Addresses blocked by the firewall', bans),
      card('Attackers spotted', attackers),
      card('Live detections', events),
      card('Windows and Remote Desktop logins', h('div', { class: 'stack' }, note, logins)));

    async function update() {
      const d = await api('/api/security');
      lockdown = d.lockdown;
      lock.textContent = lockdown ? 'Turn off lockdown mode' : 'Turn on lockdown mode';
      lock.className = 'btn ' + (lockdown ? 'on' : 'danger');
      tiles.attacks.set(String(d.events.length), 'latest detections');
      tiles.bans.set(String(d.bans.length));
      tiles.logins.set(String(d.logins.filter(x => !x.success).length), 'last 24 hours');
      tiles.auto.set(d.autoBan ? 'On' : 'Off', d.rdpProtection ? 'Remote Desktop protected' : 'Remote Desktop not protected');
      note.textContent = d.problem || `Your public IP: ${d.publicIp || 'unknown'}. Local network addresses are never banned automatically.`;
      fill(bans, table([
        { label: 'Address', class: 'mono', render: b => b.ip },
        { label: 'Reason', class: 'break', render: b => [b.reason, b.error && h('div', {}, badge('crit', 'Firewall: ' + b.error))] },
        { label: 'Source', render: b => b.source },
        { label: 'Since', class: 'nowrap', render: b => dateTime(b.created) },
        { label: 'Until', class: 'nowrap', render: b => b.expires ? dateTime(b.expires) : 'permanent' },
        { label: '', class: 'actions', render: b => button('Unblock', x => act('/api/bans/remove', { ip: b.ip }, x), 'small') }
      ], d.bans, { empty: 'No banned addresses.' }));
      fill(attackers, table([
        { label: 'Address', class: 'mono', render: a => a.ip },
        { label: 'Score', num: true, render: a => a.score },
        { label: 'Detections', num: true, render: a => a.hits },
        { label: 'Techniques', render: a => a.rules.join(', ') },
        { label: 'Last request', class: 'mono break', render: a => a.lastPath },
        { label: 'Seen', class: 'nowrap', render: a => ago(a.last) },
        { label: '', class: 'actions', render: a => a.banned ? badge('good', 'banned') : a.exempt ? badge('info', 'exempt') : banButton(a.ip) }
      ], d.attackers, { empty: 'Nobody is attacking you right now.' }));
      fill(events, table([
        { label: 'When', class: 'nowrap', render: e => dateTime(e.time) },
        { label: 'Address', class: 'mono', render: e => e.ip },
        { label: 'Type', render: e => badge(e.score >= 100 ? 'crit' : 'warn', e.rule) },
        { label: 'Request', class: 'mono break', render: e => e.detail },
        { label: '', render: e => e.banned ? badge('good', 'banned') : '' }
      ], d.events.slice(0, 100), { empty: 'No detections.' }));
      fill(logins, table([
        { label: 'When', class: 'nowrap', render: e => dateTime(e.time) },
        { label: 'Result', render: e => badge(e.success ? 'good' : 'crit', e.success ? 'logged in (RDP)' : 'denied') },
        { label: 'Account', render: e => e.user },
        { label: 'Address', class: 'mono', render: e => e.ip },
        { label: 'Machine', render: e => e.machine },
        { label: '', class: 'actions', render: e => !e.success && banButton(e.ip) }
      ], d.logins, { empty: 'No logins recorded.' }));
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
        card('Security score', h('div', { class: 'row' }, scoreRing(report.score, color), h('div', { class: 'muted' }, '/ 100'),
          badge(color, color === 'good' ? 'good' : color === 'warn' ? 'needs improvement' : 'fix urgently'), h('span', { class: 'muted' }, `Scanned on ${dateTime(report.time)}`))),
        card('Checks performed', report.checks.map(c => h('div', { class: 'check-item' },
          badge(AUDIT_LEVEL[c.level], c.level),
          h('div', {}, h('div', {}, h('b', {}, c.title), h('span', { class: 'muted' }, ` · ${c.category}`)),
            c.detail && h('div', { class: 'muted break' }, c.detail), c.fix && h('div', { class: 'fix' }, '→ ' + c.fix))))));
    };
    root.append(h('div', { class: 'row' }, button('Run the scan again', async b => {
      b.disabled = true;
      try { show(await api('/api/audit/run', {})); } catch (e) { toast(e.message, 'error-toast'); }
      b.disabled = false;
    }, 'primary')), out);
    fill(out, h('div', { class: 'empty' }, 'Scanning…'));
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
    { label: 'Close', value: async () => area.value.replace(/\n/g, crlf ? '\r\n' : '\n') === content || await confirmBox('Discard changes?', 'The file will not be saved.', 'Discard') ? null : undefined },
    {
      label: 'Save', class: 'primary', value: async () => {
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
        h('p', { class: 'muted' }, 'Every change keeps a backup copy. An Apache configuration that gets rejected is rolled back automatically.'),
        h('div', { class: 'row' }, CONFIG_FILES.map(([r, p, label]) => button(label, () => editFile(r, p)))),
        h('div', { class: 'row' }, button('Test Apache configuration', async b => {
          b.disabled = true;
          try {
            const r = await api('/api/xampp/configtest', {});
            fill(test, badge(r.ok ? 'good' : 'crit', r.ok ? 'Configuration valid' : 'Configuration invalid'), h('pre', {}, r.message));
          } catch (e) { toast(e.message, 'error-toast'); }
          b.disabled = false;
        }, 'primary')), test)));
    return {
      every: 4000,
      async update() {
        const d = await api('/api/xampp');
        info.textContent = d.root ? `Folder: ${d.root} · web ports: ${d.ports.join(', ')}` : 'XAMPP not found: point to its folder in Settings.';
        fill(list, d.components.filter(c => c.installed).map(c => h('div', { class: 'card' }, componentRow(c, [
          (c.id === 'apache' || c.id === 'mysql') && h('label', { class: 'check' },
            h('input', { type: 'checkbox', checked: c.watched, onchange: e => act('/api/xampp/watch', { id: c.id, on: e.target.checked }) }), 'Restart it if it crashes'),
          (c.id === 'apache' || c.id === 'mysql') && !c.service && button('Start with Windows', async b => {
            if (await confirmBox('Install as a service?', `${c.name} will be restarted and then started automatically every time the server boots.`, 'Install', false))
              act(`/api/xampp/${c.id}/install-service`, { force: false }, b);
          }, 'small')
        ]))));
      }
    };
  }
};

/* ---------- Windows services ---------- */
Pages.services = {
  title: t('page.services'), group: t('grp.admin'), icon: 'layers',
  async mount(root) {
    let list = [], filter = '';
    const out = h('div');
    const search = h('input', { placeholder: 'Search for a service…', class: 'grow', oninput: () => { filter = search.value.toLowerCase(); draw(); } });
    const run = (s, action, label) => button(label, async b => {
      if (action !== 'start' && !await confirmBox(`${label} "${s.display}"?`, 'This service will be interrupted.', label)) return;
      if (await act('/api/services', { name: s.name, action }, b)) load();
    }, 'small' + (action === 'stop' ? ' danger' : ''));
    function draw() {
      fill(out, table([
        { label: 'Service', render: s => [s.display, h('div', { class: 'muted mono' }, s.name)] },
        { label: 'State', render: s => badge(s.status === 'running' ? 'good' : 'info', s.status) },
        { label: 'Startup', render: s => s.start },
        {
          label: '', class: 'actions', render: s => s.status === 'running'
            ? (s.protected ? h('span', { class: 'muted' }, 'protected') : [run(s, 'restart', 'Restart'), run(s, 'stop', 'Stop')])
            : run(s, 'start', 'Start')
        }
      ], list.filter(s => !filter || `${s.name} ${s.display} ${s.status}`.toLowerCase().includes(filter))));
    }
    const load = async () => { list = await api('/api/services'); draw(); };
    root.append(card('', h('div', { class: 'stack' }, h('div', { class: 'row' }, search, button('Refresh', load)), out)));
    await load();
  }
};

/* ---------- Sites ---------- */
Pages.sites = {
  title: t('page.sites'), group: t('grp.admin'), icon: 'globe',
  async mount(root) {
    const grid = h('div', { class: 'grid' }), renew = h('div', { class: 'stack' });
    const url = h('input', { placeholder: 'https://my-other-site.com', class: 'grow', 'aria-label': 'Site address' });
    root.append(
      h('div', { class: 'row' }, button('Check now', async b => { await act('/api/sites/check', {}, b); }, 'primary'), url,
        button('Watch this site', async b => { if (url.value.trim() && await act('/api/sites/add', { url: url.value }, b)) url.value = ''; })),
      grid, card('HTTPS certificate', renew));
    async function update() {
      const d = await api('/api/sites');
      fill(grid, d.sites.length ? d.sites.map(s => card('', h('div', { class: 'stack site s-' + (SITE_STATE[s.state] || 'info') },
        h('div', { class: 'row' }, h('h3', { class: 'grow' }, s.url.replace(/\/$/, '')), badge(SITE_STATE[s.state] || 'info', s.state)),
        h('div', { class: 'muted' }, s.code ? `Code ${s.code} · ${s.ms} ms · ${s.uptime}% uptime` : s.detail || 'Waiting for the first check'),
        s.code > 0 && s.detail && h('div', { class: 'muted break' }, s.detail),
        sparkline(s.history, 290, 34),
        s.certDays != null && h('div', {}, badge(s.certDays < 0 || s.certProblem ? 'crit' : s.certDays < 14 ? 'warn' : 'good',
          s.certDays < 0 ? `Certificate expired ${-s.certDays} day(s) ago` : `Certificate: ${s.certDays} day(s) left${s.certProblem ? ' — ' + s.certProblem : ''}`),
          h('div', { class: 'muted' }, `${s.issuer} · until ${new Date(s.certExpires).toLocaleDateString('en-US')}`)),
        !s.certDays && s.certProblem && h('div', {}, badge('crit', 'Certificate ' + s.certProblem)),
        h('div', { class: 'muted' }, 'DNS: ' + (s.dns || '—'), s.pointsHere === false ? [' ', badge('warn', 'does not point here')] : ''),
        s.docRoot && h('div', { class: 'muted mono break' }, s.docRoot),
        h('div', { class: 'row' }, h('a', { class: 'btn small', href: s.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open'),
          s.manual && button('Remove', b => act('/api/sites/remove', { url: s.url }, b), 'small danger'))))) : h('div', { class: 'empty' }, 'No site detected in the Apache configuration.'));
      fill(renew, d.acme ? [
        h('p', {}, `${d.acme.kind} found: `, h('span', { class: 'mono' }, d.acme.path)),
        h('div', { class: 'row' }, button('Renew the certificate', async b => {
          const password = await askPassword('Renew the certificate?', `${d.acme.path} will be run on the server, then Apache will restart.`);
          if (!password) return;
          b.disabled = true;
          toast('Renewing, this can take a minute…');
          try {
            const r = await api('/api/sites/renew', { password });
            await dialog('Result', h('pre', {}, r.message), [{ label: 'Close', main: true }], true);
          } catch (e) { await dialog('Failed', h('pre', {}, e.message), [{ label: 'Close', main: true }], true); }
          b.disabled = false;
          update();
        }, 'primary'))
      ] : h('p', { class: 'muted' }, 'Neither win-acme nor certbot detected. To get a free certificate: download win-acme (win-acme.com) to the server into C:\\win-acme, run wacs.exe as administrator and follow the wizard. This button will then appear.'));
    }
    return { update, every: 15000 };
  }
};

/* ---------- Local network ---------- */
Pages.lan = {
  title: t('page.lan'), group: t('grp.network'), icon: 'net',
  async mount(root) {
    const info = h('span', { class: 'muted' }), devices = h('div'), output = h('pre', { hidden: true });
    const host = h('input', { placeholder: 'Address or name (e.g. 192.168.1.1, example.com)', class: 'grow', 'aria-label': 'Target' });
    const port = h('input', { type: 'number', value: '443', min: '1', max: '65535', 'aria-label': 'Port' });
    const run = tool => async b => {
      if (!host.value.trim()) return toast('Enter a target.', 'warn-toast');
      b.disabled = true;
      output.hidden = false;
      output.textContent = 'Running…';
      try { output.textContent = (await api('/api/tools', { tool, host: host.value, port: Number(port.value) || 0 })).output; }
      catch (e) { output.textContent = e.message; }
      b.disabled = false;
    };
    const scan = button('Scan the network', b => act('/api/lan/scan', {}, b), 'primary');
    root.append(h('div', { class: 'row' }, scan, info), card('Devices', devices),
      card('Network tools (run from the server)', h('div', { class: 'stack' },
        h('div', { class: 'row' }, host, port, button('Ping', run('ping')), button('Trace route', run('trace')), button('DNS', run('dns')), button('Test port', run('port'))), output)));
    async function update() {
      const d = await api('/api/lan');
      scan.disabled = d.scanning;
      scan.textContent = d.scanning ? 'Scanning…' : 'Scan the network';
      info.textContent = d.last ? `${d.devices.filter(x => x.online).length} devices online on ${d.subnet} · scanned ${ago(d.last)}` : 'First scan in progress…';
      const link = (ip, p) => [80, 443, 8080, 9443, 32400].includes(p)
        ? h('a', { href: `${p === 443 || p === 9443 ? 'https' : 'http'}://${ip}:${p}`, target: '_blank', rel: 'noopener noreferrer' }, p) : p;
      fill(devices, table([
        { label: 'State', render: x => badge(x.online ? 'good' : 'info', x.online ? 'online' : 'offline') },
        { label: 'Address', class: 'mono', render: x => x.ip },
        { label: 'Name', render: x => [x.name || x.host || h('span', { class: 'muted' }, 'unknown'), x.role && h('span', { class: 'muted' }, ` (${x.role})`), x.name && x.host && h('div', { class: 'muted' }, x.host)] },
        { label: 'MAC', class: 'mono', render: x => x.mac },
        { label: 'Open ports', render: x => x.ports.length ? x.ports.flatMap((p, i) => [i ? ', ' : '', link(x.ip, p)]) : h('span', { class: 'muted' }, '—') },
        { label: 'Ping', num: true, render: x => x.pingMs == null ? '—' : x.pingMs + ' ms' },
        { label: 'Seen', class: 'nowrap', render: x => ago(x.lastSeen) },
        {
          label: '', class: 'actions', render: x => [
            button('Name', async () => { const r = await ask('Name this device', [{ name: 'name', label: x.mac, value: x.name }]); if (r) act('/api/lan/name', { mac: x.mac, name: r.name }); }, 'small'),
            !x.online && button('Wake', b => act('/api/lan/wake', { mac: x.mac }, b), 'small'),
            !x.online && button('Forget', b => act('/api/lan/forget', { mac: x.mac }, b), 'small danger')
          ]
        }
      ], d.devices, { empty: 'No devices yet.' }));
    }
    return { update, every: 5000, on: { lan: () => update() } };
  }
};

/* ---------- Files ---------- */
const TEXT_EXT = /\.(php|phtml|html?|css|js|mjs|json|txt|md|xml|ini|conf|cfg|htaccess|env|sql|log|yml|yaml|csv|lua|sh|bat|cmd|ps1|twig|vue|ts)$|^\.[\w-]+$/i;
const filesState = { root: null, path: '' };

Pages.files = {
  title: t('page.files'), group: t('grp.admin'), icon: 'folder',
  async mount(root) {
    const roots = await api('/api/files/roots');
    if (!roots.length) { root.append(card('', h('div', { class: 'empty' }, 'No accessible folder: XAMPP not found.'))); return; }
    if (!roots.some(r => r.id === filesState.root)) Object.assign(filesState, { root: roots[0].id, path: '' });
    const crumbs = h('div', { class: 'row' }), out = h('div'), progress = h('div', { class: 'muted' });
    const join = name => filesState.path ? `${filesState.path}\\${name}` : name;
    const query = path => `root=${filesState.root}&path=${encodeURIComponent(path)}`;
    const go = path => { filesState.path = path; load(); };
    const select = h('select', { 'aria-label': 'Folder', onchange: e => { filesState.root = e.target.value; go(''); } },
      roots.map(r => h('option', { value: r.id, selected: r.id === filesState.root }, r.label)));

    async function upload(items) { // [{ file, name }]
      let done = 0, failed = 0;
      for (const { file, name } of items) {
        progress.textContent = `Uploading ${++done} / ${items.length}: ${name} (${bytes(file.size)})`;
        try {
          await api(`/api/files/upload?${query(filesState.path)}&name=${encodeURIComponent(name)}`, undefined,
            { method: 'POST', body: file, headers: { 'Content-Type': 'application/octet-stream' } });
        } catch (e) { failed++; toast(`${name}: ${e.message}`, 'error-toast'); }
      }
      progress.textContent = '';
      toast(`${items.length - failed} file(s) uploaded${failed ? `, ${failed} failed` : ''}.`);
      load();
    }
    const picker = h('input', { type: 'file', multiple: true, hidden: true, onchange: () => { upload([...picker.files].map(f => ({ file: f, name: f.name }))); } });
    const folderPicker = h('input', { type: 'file', webkitdirectory: true, hidden: true, onchange: () => { upload([...folderPicker.files].map(f => ({ file: f, name: f.webkitRelativePath }))); } });

    // Drag and drop, including folders.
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
    }, 'Drag files or folders from your PC here to upload them to the server.');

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
        { label: 'Name', class: 'break', render: f => h('a', { href: '#files', onclick: e => { e.preventDefault(); open(f); } }, icon(f.dir ? 'folder' : 'file'), f.name) },
        { label: 'Size', num: true, render: f => f.dir ? '—' : bytes(f.size) },
        { label: 'Modified', class: 'nowrap', render: f => dateTime(f.modified) },
        {
          label: '', class: 'actions', render: f => [
            h('a', { class: 'btn small', href: `/api/files/download?${query(join(f.name))}`, download: f.dir ? f.name + '.zip' : f.name }, 'Download'),
            /\.zip$/i.test(f.name) && !f.dir && button('Extract', async b => {
              if (await confirmBox('Extract the archive?', 'Files with the same name will be overwritten (a copy is kept).', 'Extract', false))
                if (await act('/api/files/extract', { root: filesState.root, path: join(f.name) }, b)) load();
            }, 'small'),
            button('Rename', async () => {
              const r = await ask('Rename', [{ name: 'name', label: 'New name', value: f.name }]);
              if (r && await act('/api/files/rename', { root: filesState.root, path: join(f.name), name: r.name })) load();
            }, 'small'),
            button('Delete', async b => {
              if (await confirmBox(`Delete "${f.name}"?`, 'It will go to Vigie\'s trash (30 days).', 'Delete'))
                if (await act('/api/files/delete', { root: filesState.root, path: join(f.name) }, b)) load();
            }, 'small danger')
          ]
        }
      ], items, { empty: 'Empty folder.' }));
    }
    function open(f) {
      if (f.dir) go(join(f.name));
      else if (TEXT_EXT.test(f.name) && f.size <= 2_000_000) editFile(filesState.root, join(f.name), load);
      else location.href = `/api/files/download?${query(join(f.name))}`;
    }
    async function trash() {
      const items = await api('/api/files/trash');
      await dialog('Trash', table([
        { label: 'Name', class: 'break', render: t => [t.name, h('div', { class: 'muted mono' }, t.original)] },
        { label: 'Deleted on', class: 'nowrap', render: t => dateTime(t.deleted) },
        { label: '', class: 'actions', render: t => button('Restore', async b => { if (await act('/api/files/restore', { id: t.id }, b)) { b.closest('tr').remove(); load(); } }, 'small') }
      ], items, { empty: 'The trash is empty.' }), [{ label: 'Close', main: true }], true);
    }
    root.append(card('', h('div', { class: 'stack' },
      h('div', { class: 'row' }, select,
        button('Upload files', () => picker.click(), 'primary'), button('Upload a folder', () => folderPicker.click()),
        button('New folder', async () => {
          const r = await ask('New folder', [{ name: 'name', label: 'Name' }]);
          if (r?.name && await act('/api/files/mkdir', { root: filesState.root, path: join(r.name) })) load();
        }),
        button('New file', async () => {
          const r = await ask('New file', [{ name: 'name', label: 'Name', placeholder: 'page.php' }]);
          if (r?.name && await act('/api/files/text', { root: filesState.root, path: join(r.name), content: '' })) { await load(); editFile(filesState.root, join(r.name), load); }
        }),
        button('Refresh', load), button('Trash', trash), picker, folderPicker),
      crumbs, drop, progress, out)));
    await load();
  }
};

/* ---------- Backups ---------- */
Pages.backups = {
  title: t('page.backups'), group: t('grp.admin'), icon: 'archive',
  async mount(root) {
    const status = h('div'), list = h('div'), form = h('div');
    const run = button('Back up now', b => act('/api/backups/run', {}, b), 'primary');
    let built = false;
    function buildForm(c) {
      const enabled = h('input', { type: 'checkbox', checked: c.enabled }), mysql = h('input', { type: 'checkbox', checked: c.includeMySql });
      const hour = h('input', { type: 'number', min: 0, max: 23, value: c.hour }), keep = h('input', { type: 'number', min: 1, max: 90, value: c.keep });
      const folder = h('input', { value: c.folder });
      fill(form, h('div', { class: 'stack' },
        h('label', { class: 'check' }, enabled, 'Automatic daily backup'),
        h('label', { class: 'check' }, mysql, 'Include all MySQL databases'),
        h('div', { class: 'form' }, h('label', {}, 'Hour (0 to 23)', hour), h('label', {}, 'Number of backups kept', keep), h('label', {}, 'Folder on the server', folder)),
        h('div', { class: 'row' }, button('Save', async b => {
          const body = { backupEnabled: enabled.checked, backupMySql: mysql.checked, backupHour: Number(hour.value), backupKeep: Number(keep.value), backupFolder: folder.value };
          if (folder.value !== c.folder) {
            body.password = await askPassword('Change the backup folder', 'Confirm with your password.');
            if (!body.password) return;
          }
          if (await act('/api/settings', body, b)) c.folder = folder.value;
        }))));
    }
    root.append(h('div', { class: 'row' }, run, status),
      card('Available backups', list), card('Settings', form),
      h('p', { class: 'muted' }, 'Contents: htdocs, Apache configuration, php.ini, my.ini, added folders and MySQL databases. Download a copy to your PC now and then: a failed disk takes its backups down with it.'));
    async function update() {
      const d = await api('/api/backups');
      if (!built) { built = true; buildForm(d.settings); }
      run.disabled = d.running;
      fill(status, d.running ? badge('warn', d.step || 'Running…') : d.last ? badge(d.last.startsWith('Failed') ? 'crit' : 'good', d.last) : null);
      fill(list, table([
        { label: 'File', class: 'mono', render: f => f.name },
        { label: 'Size', num: true, render: f => bytes(f.size) },
        { label: 'Created on', class: 'nowrap', render: f => dateTime(f.created) },
        {
          label: '', class: 'actions', render: f => [
            h('a', { class: 'btn small', href: '/api/backups/download?name=' + encodeURIComponent(f.name), download: f.name }, 'Download to this PC'),
            button('Delete', async b => { if (await confirmBox('Delete the backup?', f.name, 'Delete')) act('/api/backups/remove', { name: f.name }, b); }, 'small danger')
          ]
        }
      ], d.files, { empty: 'No backups yet.' }));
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
    const label = { Uptime: 'Up for', Threads_connected: 'Connections', Threads_running: 'Running queries', Questions: 'Queries processed', Slow_queries: 'Slow queries', Aborted_connects: 'Refused connections', Max_used_connections: 'Connection peak' };
    return {
      every: 5000,
      async update() {
        const d = await api('/api/mysql');
        if (d.error) { fill(out, card('MySQL unreachable', h('div', { class: 'stack' }, h('pre', {}, d.error), h('p', { class: 'muted' }, 'Check that MySQL is running (XAMPP page) and that the password is set in Settings.')))); return; }
        const tiles = Object.entries(label).filter(([k]) => d.status[k] != null).map(([k, l]) => {
          const t = tile(l);
          t.set(k === 'Uptime' ? duration(Number(d.status[k])) : Number(d.status[k]).toLocaleString('en-US'));
          return t.el;
        });
        const generic = (data, actions) => data ? table([
          ...data.columns.map((c, i) => ({ label: c, class: 'break', render: r => c === 'Bytes' ? bytes(Number(r[i])) : (r[i] ?? '').slice(0, 300) })),
          ...(actions ? [actions(data)] : [])
        ], data.rows) : h('div', { class: 'empty' }, 'Unavailable.');
        fill(out, h('div', { class: 'tiles' }, tiles), card('Databases', generic(d.databases)),
          card('Running queries and connections', generic(d.processes, data => ({
            label: '', class: 'actions', render: r => button('Kill', async b => {
              const id = Number(r[data.columns.indexOf('Id')]);
              if (await confirmBox('Kill this connection?', `Connection ${id}`, 'Kill')) act('/api/mysql/kill', { id }, b);
            }, 'small danger')
          }))));
      }
    };
  }
};

/* ---------- Windows event logs ---------- */
Pages.events = {
  title: t('page.logs'), group: t('grp.tracking'), icon: 'list',
  async mount(root) {
    const out = h('div');
    root.append(card('System errors from the last 24 hours', out));
    const d = await api('/api/events');
    fill(out, table([
      { label: 'When', class: 'nowrap', render: e => dateTime(e.time) },
      { label: 'Level', render: e => badge(e.level === 'critical' ? 'crit' : 'warn', e.level) },
      { label: 'Source', render: e => `${e.source} (${e.id})` },
      { label: 'Message', class: 'break', render: e => e.message }
    ], d.system, { empty: 'No system errors. All good.' }));
  }
};

/* ---------- Alerts ---------- */
Pages.alerts = {
  title: t('page.alerts'), group: t('grp.tracking'), icon: 'bell',
  async mount(root) {
    const out = h('div');
    root.append(h('div', { class: 'row' },
      button('Clear all', async b => { if (await confirmBox('Clear the alerts?', 'The action history is kept.', 'Clear')) act('/api/alerts/clear', {}, b); }),
      button('Test the Discord notification', b => act('/api/alerts/test', {}, b))), card('', out));
    setUnread(0);
    const update = async () => fill(out, alertRows(await api('/api/alerts')));
    return { update, every: 10000, on: { alert: () => { setUnread(0); update(); } } };
  }
};

/* ---------- Action history ---------- */
Pages.history = {
  title: t('page.history'), group: t('grp.tracking'), icon: 'clock',
  async mount(root) {
    const out = h('div');
    root.append(card('', out));
    return {
      every: 10000,
      async update() {
        fill(out, table([
          { label: 'When', class: 'nowrap', render: a => dateTime(a.time) },
          { label: 'From', class: 'mono', render: a => a.ip },
          { label: 'Action', render: a => badge(a.ok ? 'good' : 'crit', a.action) },
          { label: 'Detail', class: 'break', render: a => a.detail }
        ], await api('/api/actions'), { empty: 'No actions yet.' }));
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
        fill(out, card('Console closed', h('div', { class: 'stack' },
          h('p', {}, 'The console runs PowerShell commands on the server with full rights. It stays closed for safety and closes itself again after 30 minutes.'),
          h('div', { class: 'row' }, button('Open the console', async () => {
            const password = await askPassword('Open the console', 'Confirm your password.');
            if (password && await act('/api/terminal/enable', { password })) render();
          }, 'primary')))));
        return;
      }
      const screen = h('pre', {}, consoleState.output || 'PowerShell ready.\n');
      const input = h('input', { class: 'grow mono', placeholder: 'PowerShell command (Enter to run)', 'aria-label': 'Command' });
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
      const quick = [['IP addresses', 'ipconfig /all'], ['Open ports', 'netstat -ano | Select-String LISTENING'],
        ['System info', 'systeminfo'], ['Open sessions', 'quser'], ['Largest htdocs folders', 'Get-ChildItem C:\\xampp\\htdocs -Directory | ForEach-Object { [pscustomobject]@{Folder=$_.Name; MB=[math]::Round((Get-ChildItem $_.FullName -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum/1MB,1)} } | Sort-Object MB -Descending | Format-Table']];
      fill(out, card('PowerShell (system rights)', h('div', { class: 'stack' },
        h('div', { class: 'row' }, quick.map(([l, c]) => button(l, () => send(c), 'small'))),
        screen, h('div', { class: 'row' }, input, button('Run', () => send(input.value), 'primary'),
          button('Clear', () => { consoleState.output = ''; screen.textContent = ''; }),
          button('Close the console', async () => { if (await act('/api/terminal/disable')) render(); }, 'danger')),
        h('p', { class: 'muted' }, `Open until ${clock(state.me.terminalUntil)}. Every command is recorded in the history. Programs that wait for input don't work here.`))));
      input.focus();
    }
    await render();
  }
};

/* ---------- Settings ---------- */
Pages.settings = {
  title: t('page.settings'), group: t('grp.tools'), icon: 'sliders',
  async mount(root) {
    const x = await api('/api/settings');
    const input = (value, attrs = {}) => h('input', { ...attrs, value: value ?? '' });
    const check = (value, label) => { const box = h('input', { type: 'checkbox', checked: value }); return { box, el: h('label', { class: 'check' }, box, label) }; };
    const field = (label, el) => h('label', {}, label, el);
    async function save(body, btn, needsPassword) {
      if (needsPassword) {
        body.password = await askPassword('Sensitive setting', 'Confirm with your password.');
        if (!body.password) return;
      }
      if (await act('/api/settings', body, btn)) route();
    }

    const autoBan = check(x.autoBan, 'Automatically ban attackers targeting the site');
    const rdp = check(x.rdpProtection, 'Ban attacks on Remote Desktop');
    const publicIp = check(x.publicIpCheck, 'Check the public IP (api.ipify.org) to monitor DNS');
    const lanScan = check(x.lanAutoScan, 'Scan the local network every 10 minutes');
    const threshold = input(x.banThreshold, { type: 'number', min: 30, max: 1000 });
    const hours = input(x.banHours, { type: 'number', min: 1, max: 8760 });
    const failures = input(x.rdpMaxFailures, { type: 'number', min: 3, max: 50 });
    const whitelist = h('textarea', { rows: 3, placeholder: 'One address or range per line, e.g. 90.1.2.3 or 90.1.2.0/24' });
    whitelist.value = x.whitelist.join('\n');
    const lines = area => area.value.split('\n').map(v => v.trim()).filter(Boolean);
    const same = (a, b) => a.join('\n') === b.join('\n');

    const xamppPath = input(x.xamppPath, { placeholder: x.detected || 'C:\\xampp' });
    const mysqlUser = input(x.mySqlUser);
    const mysqlPassword = input('', { type: 'password', autocomplete: 'new-password', placeholder: x.hasMySqlPassword ? '(saved) — empty = unchanged, "-" = none' : 'none' });
    const webhook = input('', { type: 'password', autocomplete: 'off', placeholder: x.hasDiscordWebhook ? '(saved) — empty = unchanged, "-" = remove' : 'https://discord.com/api/webhooks/…' });
    const cpu = input(x.cpuAlert, { type: 'number' }), ram = input(x.ramAlert, { type: 'number' }), disk = input(x.diskAlert, { type: 'number' });
    const extra = h('textarea', { rows: 3, placeholder: 'One folder per line, e.g. D:\\game-server' });
    extra.value = x.extraRoots.join('\n');

    const current = input('', { type: 'password', autocomplete: 'current-password' });
    const next = input('', { type: 'password', autocomplete: 'new-password' });
    const again = input('', { type: 'password', autocomplete: 'new-password' });
    const updateFile = h('input', { type: 'file', accept: '.exe' });

    async function enableTotp() {
      const password = await askPassword('Two-factor authentication', 'Confirm your password.');
      if (!password) return;
      let setup;
      try { setup = await api('/api/totp/setup', { password }); } catch (e) { return toast(e.message, 'error-toast'); }
      const code = input('', { inputmode: 'numeric', maxlength: 7 });
      await dialog('Add Vigie to your phone', h('div', { class: 'stack' },
        h('p', {}, 'In Google Authenticator or Authy: "Add" → "Enter a setup key", then copy this in:'),
        h('pre', {}, setup.secret.match(/.{1,4}/g).join(' ')),
        field('6-digit code shown on your phone', code)), [
        { label: 'Cancel', value: () => null },
        { label: 'Turn on', class: 'primary', main: true, value: async () => (await act('/api/totp/enable', { code: code.value })) ? true : undefined }
      ]);
      route();
    }
    async function update(btn) {
      const file = updateFile.files[0];
      if (!file) return toast('Choose the VigieServeur.exe file first.', 'warn-toast');
      const password = await askPassword('Update Vigie', 'The service will restart on the server. Confirm your password.');
      if (!password) return;
      btn.disabled = true;
      toast('Uploading the update…');
      try {
        const encoded = btoa(String.fromCharCode(...new TextEncoder().encode(password)));
        const r = await api('/api/update', undefined, { method: 'POST', body: file, headers: { 'Content-Type': 'application/octet-stream', 'X-Vigie-Password': encoded } });
        toast(r.message);
        setTimeout(() => location.reload(), 30000);
      } catch (e) { toast(e.message, 'error-toast'); }
      btn.disabled = false;
    }
    async function power(action, label) {
      const password = await askPassword(`${label} the server?`, 'Sites will go down. The server waits 30 seconds before acting.' + (action === 'shutdown' ? ' Once off, only Wake-on-LAN or the PC\'s power button will turn it back on.' : ''));
      if (password) act('/api/power', { action, password });
    }

    root.append(
      card('Appearance', h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'The theme applies right away and is remembered on this device.'), themePicker())),
      card('Protection', h('div', { class: 'stack' }, autoBan.el, rdp.el,
        h('div', { class: 'form' }, field('Score that triggers a ban', threshold), field('Ban duration (hours)', hours), field('Tolerated Windows login failures', failures)),
        field('Whitelist (never banned)', whitelist),
        h('div', { class: 'row' }, button('Save', b => save({ autoBan: autoBan.box.checked, rdpProtection: rdp.box.checked, banThreshold: Number(threshold.value), banHours: Number(hours.value), rdpMaxFailures: Number(failures.value), whitelist: lines(whitelist) }, b, !same(lines(whitelist), x.whitelist)), 'primary')))),
      card('Server and notifications', h('div', { class: 'stack' },
        h('div', { class: 'form' }, field(`XAMPP folder${x.detected ? ' (detected: ' + x.detected + ')' : ''}`, xamppPath), field('MySQL user', mysqlUser), field('MySQL password', mysqlPassword),
          field('Discord webhook for alerts', webhook), field('CPU alert (%)', cpu), field('Memory alert (%)', ram), field('Disk alert (%)', disk)),
        field('Extra accessible folders (files and backups)', extra), publicIp.el, lanScan.el,
        h('div', { class: 'row' }, button('Save', b => {
          const body = { mySqlUser: mysqlUser.value, mySqlPassword: mysqlPassword.value, discordWebhook: webhook.value, cpuAlert: Number(cpu.value), ramAlert: Number(ram.value), diskAlert: Number(disk.value), publicIpCheck: publicIp.box.checked, lanAutoScan: lanScan.box.checked };
          if (xamppPath.value !== x.xamppPath) body.xamppPath = xamppPath.value;
          if (!same(lines(extra), x.extraRoots)) body.extraRoots = lines(extra);
          save(body, b, webhook.value || body.xamppPath != null || body.extraRoots);
        }, 'primary')))),
      card('Access to Vigie', h('div', { class: 'stack' },
        h('p', { class: 'muted' }, `Signed in with ${state.me.account ? 'the Windows account "' + state.me.account + '"' : 'the Vigie password'}. You can also set a password specific to Vigie (leave the account blank when signing in).`),
        h('div', { class: 'form' }, field('Current login password', current), field('Vigie password (10 characters minimum)', next), field('Type the new one again', again)),
        h('div', { class: 'row' }, button('Save the Vigie password', async b => {
          if (next.value !== again.value) return toast('The two entries don\'t match.', 'warn-toast');
          if (await act('/api/password', { current: current.value, next: next.value }, b)) current.value = next.value = again.value = '';
        })),
        h('div', { class: 'row' }, badge(x.totp ? 'good' : 'warn', x.totp ? 'Two-factor authentication on' : 'Two-factor authentication off'),
          x.totp ? button('Turn off', async () => { const password = await askPassword('Turn off two-factor authentication', ''); if (password && await act('/api/totp/disable', { password })) route(); }, 'danger')
            : button('Turn on', enableTotp, 'primary')))),
      card('Server power', h('div', { class: 'row' },
        button('Restart', () => power('restart', 'Restart'), 'danger'), button('Shut down', () => power('shutdown', 'Shut down'), 'danger'),
        button('Cancel the scheduled shutdown', () => act('/api/power', { action: 'cancel' })))),
      card('Update Vigie', h('div', { class: 'stack' },
        h('p', { class: 'muted' }, `Installed version: ${state.me.version}. Choose the new VigieServeur.exe on this PC: the server updates itself (and reverts to the previous version if it fails to start).`),
        h('div', { class: 'row' }, updateFile, button('Update', update)))));
  }
};
