'use strict';

/* ---------- Le PC serveur ---------- */
Pages.machine = {
  title: T('Vue générale', 'Overview'),
  async mount(root) {
    let range = '10m', samples = [];
    const load = lineChart({ series: [{ name: T('Processeur', 'Processor'), color: 'var(--s1)', get: d => d.cpu }, { name: T('Mémoire', 'Memory'), color: 'var(--s2)', get: d => d.ram }], max: 100, format: percent });
    const net = lineChart({ series: [{ name: T('Reçu', 'Received'), color: 'var(--s1)', get: d => d.in }, { name: T('Envoyé', 'Sent'), color: 'var(--s2)', get: d => d.out }], byteScale: true, format: rate });
    const web = lineChart({ series: [{ name: T('Requêtes par seconde', 'Requests per second'), color: 'var(--s1)', get: d => d.rps }], format: v => num(v, v >= 10 ? 0 : 1), height: 130 });
    const draw = () => [load, net, web].forEach(c => c.set(samples)), loadHistory = async () => { samples = await api('/api/history?range=' + range); draw(); };
    const period = h('select', { 'aria-label': T('Période', 'Period'), onchange: e => { range = e.target.value; loadHistory(); } }, h('option', { value: '10m' }, T('10 minutes, en direct', '10 minutes, live')), h('option', { value: '1h' }, T('1 heure', '1 hour')), h('option', { value: '24h' }, T('24 heures', '24 hours')));
    const numbers = button(T('Voir les chiffres', 'See the numbers'), () => dialog(T('Mesures', 'Measurements'), table([
      { label: T('Heure', 'Time'), render: d => clock(d.t) }, { label: T('Processeur', 'Processor'), num: true, render: d => percent(d.cpu) }, { label: T('Mémoire', 'Memory'), num: true, render: d => percent(d.ram) },
      { label: T('Reçu', 'Received'), num: true, render: d => rate(d.in) }, { label: T('Envoyé', 'Sent'), num: true, render: d => rate(d.out) }, { label: T('Requêtes/s', 'Requests/s'), num: true, render: d => num(d.rps, 1) }], samples.slice(-200).reverse()), [CLOSE], true), 'quiet');
    const disks = h('div', { class: 'lines' }), facts = h('p', { class: 'muted' });
    async function power(action, title, text) { const password = await askPassword(title, text, title); if (password) act('/api/power', { action, password }); }
    root.append(h('div', { class: 'row' }, period, numbers, facts), h('div', { class: 'cols' }, section(T('Processeur et mémoire', 'Processor and memory'), load.el), section(T('Réseau', 'Network'), net.el)), h('div', { class: 'cols' }, section(T('Disques', 'Disks'), disks, link(T('Faire de la place', 'Free some space'), '#cleanup')), section(T('Visites des sites', 'Site visits'), web.el)),
      section(T('Alimentation du serveur', 'Server power'), h('div', { class: 'row' },
        button(T('Redémarrer le serveur', 'Restart the server'), () => power('restart', T('Redémarrer le serveur', 'Restart the server'), T('Tes sites seront coupés quelques minutes. Le serveur attend 30 secondes avant de redémarrer.', 'Your sites will be down for a few minutes. The server waits 30 seconds before restarting.')), 'danger'),
        button(T('Éteindre le serveur', 'Shut down the server'), () => power('shutdown', T('Éteindre le serveur', 'Shut down the server'), T('Tes sites seront coupés. Pour le rallumer, il faudra le bouton du PC ou « Allumer le serveur » dans l’app Windows.', 'Your sites will go down. To turn it back on you will need the PC’s button or "Turn the server on" in the Windows app.')), 'danger'),
        button(T('Annuler l’arrêt prévu', 'Cancel the planned shutdown'), b => act('/api/power', { action: 'cancel' }, b), 'quiet'))));
    await loadHistory();
    return {
      every: 6000,
      async update() {
        const o = await api('/api/overview');
        facts.textContent = T(`Allumé depuis ${duration(o.uptime)}, ${o.processCount} programmes, ${o.cores} cœurs, ${bytes(o.totalMemory)} de mémoire.`, `Up for ${duration(o.uptime)}, ${o.processCount} programs, ${o.cores} cores, ${bytes(o.totalMemory)} of memory.`);
        fill(disks, o.disks.map(d => { const used = 100 * (d.total - d.free) / d.total; return h('div', { class: 'disk' }, h('div', { class: 'row' }, h('b', { class: 'grow' }, d.name.replace(/\\$/, '')), h('span', {}, T(`${bytes(d.free)} libres sur ${bytes(d.total)}`, `${bytes(d.free)} free of ${bytes(d.total)}`)), h('b', {}, percent(used))), gauge(used)); }));
        if (range !== '10m') await loadHistory();
      },
      on: { tick(t) { if (range !== '10m') return; samples.push(t); if (samples.length > 600) samples.shift(); draw(); } }
    };
  }
};

/* ---------- XAMPP ---------- */
const CONFIG_FILES = [['apache', 'httpd.conf', 'Apache', 'httpd.conf'], ['apache', 'extra\\httpd-vhosts.conf', 'Sites', 'httpd-vhosts.conf'], ['apache', 'extra\\httpd-ssl.conf', 'HTTPS', 'httpd-ssl.conf'], ['apache', 'extra\\httpd-xampp.conf', 'phpMyAdmin', 'httpd-xampp.conf'], ['php', 'php.ini', 'PHP', 'php.ini'], ['mysqlbin', 'my.ini', 'MySQL', 'my.ini']];
Pages.xampp = {
  title: 'XAMPP',
  async mount(root) {
    const list = h('div', { class: 'lines' }), info = h('p', { class: 'muted' }), test = h('div', { class: 'stack' });
    root.append(info, section('Services', list), section('Configuration', h('div', { class: 'stack' },
      h('p', { class: 'muted' }, T('Chaque changement garde une copie. Si Apache refuse un fichier, Vigie remet l’ancien.', 'Every change keeps a copy. If Apache rejects a file, Vigie puts the old one back.')),
      h('div', { class: 'row' }, CONFIG_FILES.map(([r, p, name, file]) => h('button', { type: 'button', class: 'btn two', onclick: () => editFile(r, p) }, h('b', {}, name), h('small', {}, file)))), test),
      button(T('Tester la configuration d’Apache', 'Test the Apache configuration'), async b => {
        b.disabled = true;
        try { const r = await api('/api/xampp/configtest', {}); fill(test, status(r.ok ? 'ok' : 'crit', r.ok ? T('Configuration correcte', 'Configuration correct') : T('Configuration refusée', 'Configuration rejected')), !r.ok && h('pre', {}, r.message)); } catch (e) { toast(e.message, 'crit'); }
        b.disabled = false;
      })));
    return {
      every: 4000,
      async update() {
        const d = await api('/api/xampp');
        info.textContent = d.root ? T(`Dossier ${d.root}, sites servis sur ${d.ports.length > 1 ? 'les ports' : 'le port'} ${d.ports.join(', ')}.`, `Folder ${d.root}, sites served on port${d.ports.length > 1 ? 's' : ''} ${d.ports.join(', ')}.`) : T('XAMPP introuvable. Indique son dossier dans Réglages.', 'XAMPP not found. Enter its folder in Settings.');
        fill(list, d.components.filter(c => c.installed).map(c => componentRow(c, (c.id === 'apache' || c.id === 'mysql') && [
          h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: c.watched, onchange: e => act('/api/xampp/watch', { id: c.id, on: e.target.checked }) }), T('Relancer s’il plante', 'Restart if it crashes')),
          !c.service && button(T('Démarrer avec Windows', 'Start with Windows'), async b => { if (await confirmBox(T(`Démarrer ${c.name} avec Windows ?`, `Start ${c.name} with Windows?`), T(`${c.name} va redémarrer, puis se lancera tout seul à chaque allumage du serveur.`, `${c.name} will restart, then start by itself every time the server boots.`), T('Installer', 'Install'), false)) act(`/api/xampp/${c.id}/install-service`, { force: false }, b); })])));
      }
    };
  }
};

/* ---------- Services Windows ---------- */
const SERVICE_STATE = { running: T('tourne', 'running'), stopped: T('arrêté', 'stopped'), paused: T('en pause', 'paused') };
const SERVICE_START = { automatic: T('avec Windows', 'with Windows'), auto: T('avec Windows', 'with Windows'), manual: T('à la demande', 'on demand'), disabled: T('désactivé', 'disabled') };
Pages.services = {
  title: T('Services Windows', 'Windows services'),
  async mount(root) {
    let list = [], filter = '';
    const out = h('div');
    const run = (x, action, label) => button(label, async b => { if (action !== 'start' && !await confirmBox(`${label} « ${x.display} » ?`, T('Ce qui en dépend sera interrompu.', 'What depends on it will be interrupted.'), label)) return; if (await act('/api/services', { name: x.name, action }, b)) load(); }, 'small' + (action === 'stop' ? ' quiet' : ''));
    const draw = () => fill(out, table([
      { label: 'Service', render: x => [x.display, h('div', { class: 'muted mono' }, x.name)] }, { label: T('État', 'State'), render: x => status(x.status === 'running' ? 'ok' : 'info', SERVICE_STATE[x.status] ?? x.status) }, { label: T('Démarrage', 'Startup'), class: 'nowrap', render: x => SERVICE_START[x.start?.toLowerCase()] ?? x.start },
      { label: '', class: 'actions', render: x => x.status !== 'running' ? run(x, 'start', T('Démarrer', 'Start')) : x.protected ? h('span', { class: 'muted' }, T('protégé', 'protected')) : [run(x, 'restart', T('Redémarrer', 'Restart')), run(x, 'stop', T('Arrêter', 'Stop'))] }
    ], list.filter(x => !filter || `${x.name} ${x.display} ${x.status} ${SERVICE_STATE[x.status] ?? ''}`.toLowerCase().includes(filter)), { none: T('Aucun service de ce nom.', 'No service by that name.') }));
    const load = async () => { list = await api('/api/services'); draw(); };
    root.append(h('div', { class: 'row' }, searchBox(T('Chercher un service…', 'Search for a service…'), v => { filter = v; draw(); }), button(T('Actualiser', 'Refresh'), load)), out);
    await load();
  }
};

/* ---------- Programmes ---------- */
Pages.processes = {
  title: T('Programmes', 'Programs'),
  async mount(root) {
    let list = [], filter = '', sort = 'cpu';
    const out = h('div'), by = key => () => { sort = key; draw(); };
    const draw = () => fill(out, table([
      { label: T('Programme', 'Program'), sort: by('name'), sorted: sort === 'name', render: p => [p.name, h('div', { class: 'muted break mono' }, p.path)] }, { label: T('Processeur', 'Processor'), num: true, sort: by('cpu'), sorted: sort === 'cpu', render: p => num(p.cpu, 1) + ' %' },
      { label: T('Mémoire', 'Memory'), num: true, sort: by('memory'), sorted: sort === 'memory', render: p => bytes(p.memory) }, { label: 'PID', num: true, render: p => p.pid }, { label: 'Threads', num: true, render: p => p.threads },
      { label: '', class: 'actions', render: p => p.protected ? h('span', { class: 'muted' }, T('protégé', 'protected')) : button(T('Fermer', 'Close'), async b => { if (await confirmBox(T(`Fermer ${p.name} ?`, `Close ${p.name}?`), T(`Le programme ${p.pid} et ceux qu’il a lancés s’arrêtent tout de suite. Ce qui n’est pas enregistré est perdu.`, `Program ${p.pid} and those it started stop right away. Anything unsaved is lost.`), T('Fermer le programme', 'Close the program'))) act('/api/processes/kill', { pid: p.pid, name: p.name }, b); }, 'small') }
    ], list.filter(p => !filter || `${p.name} ${p.path} ${p.pid}`.toLowerCase().includes(filter)).sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : b[sort] - a[sort] || b.memory - a.memory), { none: T('Aucun programme de ce nom.', 'No program by that name.') }));
    root.append(h('div', { class: 'row' }, searchBox(T('Chercher un programme…', 'Search for a program…'), v => { filter = v; draw(); })), out);
    return { every: 3000, async update() { list = await api('/api/processes'); if (!out.matches(':hover')) draw(); } };
  }
};

/* ---------- Ménage ---------- */
/** Découpe un rectangle en surfaces proportionnelles, les plus carrées possible. */
function treemap(items, W, H) {
  const out = [], total = items.reduce((n, i) => n + i.size, 0);
  let x = 0, y = 0, w = W, h2 = H, rest = items.map(i => ({ ...i, area: i.size / total * W * H })).filter(i => i.area > 0);
  const worst = (row, side) => { const sum = row.reduce((n, i) => n + i.area, 0); return Math.max(...row.map(i => Math.max(side * side * i.area / (sum * sum), sum * sum / (side * side * i.area)))); };
  while (rest.length) {
    const side = Math.min(w, h2), row = [rest[0]];
    let i = 1;
    while (i < rest.length && worst([...row, rest[i]], side) <= worst(row, side)) row.push(rest[i++]);
    const thick = row.reduce((n, r) => n + r.area, 0) / side;
    let at = 0;
    for (const r of row) { const len = r.area / thick; out.push(w < h2 ? { ...r, x: x + at, y, w: len, h: thick } : { ...r, x, y: y + at, w: thick, h: len }); at += len; }
    if (w < h2) { y += thick; h2 -= thick; } else { x += thick; w -= thick; }
    rest = rest.slice(i);
  }
  return out;
}
Pages.cleanup = {
  title: T('Ménage', 'Clean-up'),
  async mount(root) {
    const list = h('div', { class: 'lines' }), disks = h('div', { class: 'lines' }), map = h('div', { class: 'treemap' }), path = h('div', { class: 'crumbs' }), big = h('div'), chosen = new Set();
    let items = null, space = null, drawn = '';
    const go = button(T('Faire le ménage', 'Clean up'), async b => {
      const picked = items.filter(i => chosen.has(i.id)), sum = picked.reduce((n, i) => n + i.size, 0);
      if (picked.some(i => i.id === 'recycle') && !await confirmBox(T('Vider aussi la corbeille de Windows ?', 'Empty the Windows recycle bin too?'), T('Ce qu’elle contient sera perdu pour de bon.', 'What it contains will be gone for good.'), T('Faire le ménage', 'Clean up'))) return;
      if (await act('/api/clean', { ids: picked.map(i => i.id) }, b)) analyse();
      return sum;
    }, 'primary big');
    const drawList = () => {
      const sum = items.filter(i => chosen.has(i.id)).reduce((n, i) => n + i.size, 0);
      go.textContent = sum ? T(`Libérer ${bytes(sum)}`, `Free ${bytes(sum)}`) : T('Faire le ménage', 'Clean up');
      go.disabled = !sum;
    };
    async function analyse() {
      go.disabled = true;
      fill(list, empty(T('Vigie cherche ce qui peut partir…', 'Vigie is looking for what can go…')));
      items = await api('/api/clean');
      chosen.clear();
      items.filter(i => i.default && i.size).forEach(i => chosen.add(i.id));
      fill(list, items.map(i => { const c = check(chosen.has(i.id), i.title, i.detail); c.box.disabled = !i.size; c.box.onchange = () => { c.box.checked ? chosen.add(i.id) : chosen.delete(i.id); drawList(); }; return h('div', { class: 'line' }, h('div', { class: 'grow' }, c.el), h('span', { class: 'muted' }, i.files ? plural(i.files, T('fichier', 'file'), T('fichiers', 'files')) : ''), h('b', { class: 'num' }, i.size ? bytes(i.size) : T('rien', 'nothing'))); }));
      drawList();
    }
    const scan = p => act('/api/space/scan', { path: p });
    const scanButton = button(T('Regarder ce qui prend la place', 'See what takes up space'), () => space?.running ? act('/api/space/cancel') : scan(space?.root || null));
    const short = p => p.replace(/\\$/, '').split('\\').pop() || p;
    function drawMap() {
      const W = map.clientWidth || 800, H = 360, key = space.time + '/' + W;
      if (key === drawn || !space.children.length) return;
      drawn = key;
      map.style.height = H + 'px';
      const top = space.children[0].size;
      fill(map, treemap(space.children.filter(c => c.size > space.total / 2000), W, H).map(c => {
        const el = h('button', { type: 'button', class: c.w > 90 && c.h > 40 ? '' : 'bare', disabled: !c.dir, onclick: () => scan(c.path), title: `${c.path}\n${bytes(c.size)}, ${plural(c.files, T('fichier', 'file'), T('fichiers', 'files'))}` }, h('b', {}, c.dir ? short(c.path) : T('fichiers seuls', 'loose files')), h('span', {}, bytes(c.size)));
        Object.assign(el.style, { left: c.x + 'px', top: c.y + 'px', width: c.w - 2 + 'px', height: c.h - 2 + 'px' });
        el.style.setProperty('--fill', Math.round(18 + 62 * Math.sqrt(c.size / top)) + '%');
        return el;
      }));
    }
    root.append(disks, section(T('Ce qui peut partir sans risque', 'What can go safely'), h('div', { class: 'stack' }, list, h('p', { class: 'muted' }, T('Vigie ne touche ni à tes sites, ni à tes bases, ni à tes sauvegardes, ni aux fichiers en cours d’utilisation.', 'Vigie never touches your sites, your databases, your backups, or files in use.'))), go),
      section(T('Carte du disque', 'Disk map'), h('div', { class: 'stack' }, path, map, big), scanButton));
    analyse().catch(e => fill(list, empty(e.message)));
    new ResizeObserver(() => space && drawMap()).observe(map);
    return {
      every: 1500,
      async update() {
        const [o, sp] = await Promise.all([api('/api/overview'), api('/api/space')]);
        space = sp;
        fill(disks, o.disks.map(d => { const used = 100 * (d.total - d.free) / d.total; return h('div', { class: 'disk' }, h('div', { class: 'row' }, h('b', { class: 'grow' }, T('Disque ', 'Drive ') + d.name.replace(/\\$/, '')), h('span', {}, T(`${bytes(d.free)} libres sur ${bytes(d.total)}`, `${bytes(d.free)} free of ${bytes(d.total)}`))), gauge(used)); }));
        scanButton.textContent = sp.running ? T(`Arrêter (${num(sp.seen)} fichiers vus)`, `Stop (${num(sp.seen)} files seen)`) : sp.time ? T('Refaire la carte', 'Redraw the map') : T('Regarder ce qui prend la place', 'See what takes up space');
        const parts = sp.root ? sp.root.replace(/\\$/, '').split('\\') : [];
        fill(path, parts.map((p, i) => [i > 0 && '\\', button(p, () => scan(parts.slice(0, i + 1).join('\\') + (i ? '' : '\\')), 'quiet')]), sp.running ? h('span', { class: 'muted' }, T('Vigie parcourt les dossiers. Sur un gros disque, cela prend quelques minutes ; tu peux changer de page.', 'Vigie is going through the folders. On a big drive this takes a few minutes; you can leave this page.')) : sp.time > 0 && h('span', { class: 'muted' }, T(`${bytes(sp.total)}, vu ${ago(sp.time)}`, `${bytes(sp.total)}, seen ${ago(sp.time)}`)));
        map.hidden = !sp.children.length;
        if (!sp.running && sp.children.length) {
          drawMap();
          if (big.dataset.time !== String(sp.time)) {
            big.dataset.time = sp.time;
            fill(big, sp.biggest.length > 0 && [h('h3', {}, T('Les plus gros fichiers', 'The biggest files')), table([{ label: T('Fichier', 'File'), class: 'mono break', render: f => f.path }, { label: T('Taille', 'Size'), num: true, render: f => bytes(f.size) }], sp.biggest.slice(0, 15))]);
          }
        }
      }
    };
  }
};
