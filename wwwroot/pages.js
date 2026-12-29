'use strict';

/* ---------- Sauvegardes ---------- */
async function restoreBackup(f) {
  const out = h('div', { class: 'stack' }, h('p', { class: 'muted' }, T('Lecture de la sauvegarde…', 'Reading the backup…'))), picked = { folders: new Set(), databases: new Set() };
  const pass = h('input', { type: 'password', autocomplete: 'current-password' });
  api('/api/backups/contents?name=' + encodeURIComponent(f.name)).then(c => {
    const group = (title, rows) => rows.length > 0 && [h('h3', {}, title), h('div', { class: 'lines' }, rows)];
    const row = (set, id, name, note, size) => { const k = check(false, name, note); k.box.onchange = () => k.box.checked ? set.add(id) : set.delete(id); return h('div', { class: 'line' }, h('div', { class: 'grow' }, k.el), size && h('span', { class: 'muted' }, size)); };
    fill(out, h('p', {}, T('Choisis ce qui doit revenir. L’état actuel est gardé : les dossiers vont à la corbeille, les bases sont copiées avant.', 'Choose what should come back. The current state is kept: folders go to the trash, databases are copied first.')),
      group(T('Dossiers', 'Folders'), c.folders.map(x => row(picked.folders, x.id, x.name, x.exists ? T('remplace celui en place', 'replaces the current one') : T('n’existe plus sur le serveur', 'no longer on the server'), bytes(x.size)))),
      group(T('Bases de données', 'Databases'), c.databases.map(d => row(picked.databases, d, d))), !c.folders.length && !c.databases.length && empty(T('Cette sauvegarde est vide.', 'This backup is empty.')), field(T('Mot de passe', 'Password'), pass));
  }).catch(e => fill(out, empty(e.message)));
  await dialog(T(`Remettre depuis le ${dateTime(f.created)}`, `Bring back from ${dateTime(f.created)}`), out, [CANCEL, {
    label: T('Remettre en place', 'Bring back'), class: 'primary', main: true, value: async () => {
      if (!picked.folders.size && !picked.databases.size) return void toast(T('Coche au moins un dossier ou une base.', 'Tick at least one folder or database.'), 'warn');
      return await act('/api/backups/restore', { name: f.name, folders: [...picked.folders], databases: [...picked.databases], password: pass.value }) ? true : undefined;
    }
  }], true);
}
Pages.backups = {
  title: T('Sauvegardes', 'Backups'),
  async mount(root) {
    const step = h('div'), list = h('div'), form = h('div'), run = button(T('Sauvegarder maintenant', 'Back up now'), b => act('/api/backups/run', {}, b), 'primary big');
    let built = false;
    function build(c) {
      const on = check(c.enabled, T('Sauvegarder chaque jour', 'Back up every day')), db = check(c.includeMySql, T('Avec toutes les bases MySQL', 'With all MySQL databases'));
      const hour = h('input', { type: 'number', min: 0, max: 23, value: c.hour }), keep = h('input', { type: 'number', min: 1, max: 90, value: c.keep }), folder = h('input', { value: c.folder, spellcheck: 'false' });
      fill(form, h('div', { class: 'stack' }, on.el, db.el, h('div', { class: 'form' }, field(T('À quelle heure (0 à 23)', 'At what hour (0 to 23)'), hour), field(T('Combien en garder', 'How many to keep'), keep), field(T('Dossier sur le serveur', 'Folder on the server'), folder)),
        h('div', { class: 'row' }, button(T('Enregistrer', 'Save'), async b => {
          const body = { backupEnabled: on.box.checked, backupMySql: db.box.checked, backupHour: Number(hour.value), backupKeep: Number(keep.value), backupFolder: folder.value };
          if (folder.value !== c.folder && !(body.password = await askPassword(T('Changer le dossier des sauvegardes', 'Change the backup folder'), folder.value))) return;
          if (await act('/api/settings', body, b)) c.folder = folder.value;
        }))));
    }
    root.append(h('div', { class: 'intro' }, h('p', {}, T('Tes sites, leurs bases et la configuration d’Apache et de PHP, dans un zip par jour. Télécharges-en un de temps en temps : si le disque du serveur lâche, ses sauvegardes partent avec.', 'Your sites, their databases, and the Apache and PHP configuration, in one zip per day. Download one now and then: if the server’s disk fails, its backups go with it.')), run), step, list, section(T('Réglages', 'Settings'), form));
    return {
      every: 5000, on: { backup: () => refresh() },
      async update() {
        const d = await api('/api/backups');
        if (!built) { built = true; build(d.settings); }
        run.disabled = d.running;
        fill(step, d.running ? status('info', d.step || T('Sauvegarde en cours…', 'Backing up…')) : d.last && status(/^(Failed|Échec)/.test(d.last) ? 'crit' : 'ok', d.last));
        fill(list, table([{ label: T('Faite le', 'Made on'), class: 'nowrap', render: f => dateTime(f.created) }, { label: T('Fichier', 'File'), class: 'mono break', render: f => f.name }, { label: T('Taille', 'Size'), num: true, render: f => bytes(f.size) },
          { label: '', class: 'actions', render: f => [button(T('Remettre…', 'Bring back…'), () => restoreBackup(f), 'small'), h('a', { class: 'btn small', href: '/api/backups/download?name=' + encodeURIComponent(f.name), download: f.name }, T('Télécharger', 'Download')), button(T('Supprimer', 'Delete'), async b => { if (await confirmBox(T('Supprimer cette sauvegarde ?', 'Delete this backup?'), T(`${f.name} sera effacée pour de bon.`, `${f.name} will be gone for good.`), T('Supprimer', 'Delete'))) act('/api/backups/remove', { name: f.name }, b); }, 'small quiet')] }
        ], d.files, { none: T('Aucune sauvegarde pour l’instant.', 'No backups yet.') }));
      }
    };
  }
};

/* ---------- MySQL ---------- */
Pages.mysql = {
  title: T('Bases MySQL', 'MySQL databases'),
  async mount(root) {
    const out = h('div', { class: 'stack' }), stats = {}, box = h('div', { class: 'soundings wide' });
    const LABEL = { Threads_connected: T('Connexions', 'Connections'), Threads_running: T('Requêtes en cours', 'Running queries'), Questions: T('Requêtes traitées', 'Queries handled'), Slow_queries: T('Requêtes lentes', 'Slow queries'), Aborted_connects: T('Connexions refusées', 'Refused connections'), Max_used_connections: T('Pic de connexions', 'Connection peak') };
    for (const [k, l] of Object.entries(LABEL)) box.append((stats[k] = sounding(l)).el);
    root.append(out);
    const col = (d, name) => d.columns.indexOf(name), INTERNAL = /^(information_schema|performance_schema|mysql|sys|phpmyadmin)$/i;
    return {
      every: 5000,
      async update() {
        const d = await api('/api/mysql');
        if (d.error) return fill(out, h('div', { class: 'note crit' }, mark('crit'), h('div', {}, h('b', {}, T('MySQL ne répond pas', 'MySQL is not answering')), h('pre', {}, d.error), h('p', {}, T('Vérifie qu’il tourne, et que son mot de passe est bon dans Réglages.', 'Check that it is running, and that its password is right in Settings.'))), button(T('Démarrer MySQL', 'Start MySQL'), b => act('/api/xampp/mysql/start', { force: false }, b), 'primary')));
        for (const [k, t] of Object.entries(stats)) t.set(d.status[k] == null ? '—' : num(d.status[k]));
        const db = d.databases, pr = d.processes;
        fill(out, box, section(T('Bases', 'Databases'), db ? table([
          { label: T('Base', 'Database'), render: r => h('b', {}, r[col(db, 'Name')]) }, { label: 'Tables', num: true, render: r => num(r[col(db, 'TableCount')]) }, { label: T('Taille', 'Size'), num: true, render: r => bytes(Number(r[col(db, 'Bytes')])) },
          { label: '', class: 'actions', render: r => !INTERNAL.test(r[col(db, 'Name')]) && h('a', { class: 'btn small', href: '/api/mysql/export?db=' + encodeURIComponent(r[col(db, 'Name')]), download: '' }, T('Télécharger en .sql', 'Download as .sql')) }], db.rows) : empty(T('Liste indisponible.', 'List unavailable.')),
          button(T('Vérifier et réparer les tables', 'Check and repair the tables'), b => act('/api/mysql/repair', {}, b))),
        section(T('Connexions en cours', 'Current connections'), pr ? table([
          { label: T('Compte', 'Account'), render: r => r[col(pr, 'User')] }, { label: T('Base', 'Database'), render: r => [null, undefined, '', 'NULL'].includes(r[col(pr, 'db')]) ? '—' : r[col(pr, 'db')] }, { label: T('Depuis', 'For'), num: true, render: r => duration(Number(r[col(pr, 'Time')]) || 0) }, { label: T('Requête', 'Query'), class: 'mono break', render: r => { const q = r[col(pr, 'Info')]; return !q || q === 'NULL' ? '—' : q.slice(0, 300); } },
          { label: '', class: 'actions', render: r => button(T('Couper', 'Kill'), async b => { const id = Number(r[col(pr, 'Id')]); if (await confirmBox(T('Couper cette connexion ?', 'Kill this connection?'), T(`Connexion ${id}`, `Connection ${id}`), T('Couper', 'Kill'))) act('/api/mysql/kill', { id }, b); }, 'small') }], pr.rows) : empty(T('Liste indisponible.', 'List unavailable.'))));
      }
    };
  }
};

/* ---------- Défense ---------- */
Pages.security = {
  title: T('Attaques', 'Attacks'),
  async mount(root) {
    const seen = sounding(T('Tentatives vues', 'Attempts seen')), banned = sounding(T('Adresses bannies', 'Addresses banned')), refused = sounding(T('Mots de passe refusés', 'Passwords refused'));
    const gate = h('section', { class: 'gate' }), attackers = h('div'), bans = h('div'), events = h('div'), logins = h('div'), note = h('p', { class: 'muted' });
    root.append(gate, h('div', { class: 'soundings wide' }, seen.el, banned.el, refused.el),
      section(T('Qui attaque', 'Who is attacking'), attackers), section(T('Bannies par le pare-feu', 'Banned by the firewall'), bans, button(T('Bannir une adresse…', 'Ban an address…'), () => banDialog())),
      section(T('Tentatives, une par une', 'Attempts, one by one'), events), section(T('Connexions à Windows et au Bureau à distance', 'Windows and Remote Desktop sign-ins'), h('div', { class: 'stack' }, note, logins)));
    const until = b => b.expires ? dateTime(b.expires) : T('toujours', 'forever');
    async function update() {
      const d = await api('/api/security'), failed = d.logins.filter(x => !x.success).length;
      gate.dataset.shut = d.lockdown;
      fill(gate, h('div', { class: 'grow' }, h('h2', {}, d.lockdown ? T('Les sites sont coupés d’Internet', 'The sites are cut off from the Internet') : T('Les sites sont ouverts', 'The sites are open')), h('p', {}, d.lockdown ? T('Seul ton réseau local y accède.', 'Only your local network can reach them.') : T('Pendant une grosse attaque, tu peux tout fermer d’un geste. Ton réseau local garde l’accès.', 'During a big attack you can shut everything in one move. Your local network keeps access.'))),
        button(d.lockdown ? T('Rouvrir les sites', 'Reopen the sites') : T('Couper d’Internet', 'Cut off'), () => setLockdown(!d.lockdown), d.lockdown ? 'primary big' : 'danger big'));
      seen.set(num(d.events.length), d.autoBan ? T('bannissement automatique actif', 'automatic banning on') : T('bannissement automatique coupé', 'automatic banning off'));
      banned.set(num(d.bans.length));
      refused.set(num(failed), d.rdpProtection ? T('Bureau à distance protégé', 'Remote Desktop protected') : T('Bureau à distance non protégé', 'Remote Desktop not protected'));
      note.textContent = d.problem || T(`Ton adresse Internet : ${d.publicIp || 'inconnue'}. Les adresses du réseau local ne sont jamais bannies automatiquement.`, `Your Internet address: ${d.publicIp || 'unknown'}. Local network addresses are never banned automatically.`);
      fill(attackers, table([{ label: T('Adresse', 'Address'), class: 'mono', render: a => h('a', { href: '#traffic/' + a.ip, title: T('Voir ses visites', 'See its visits') }, a.ip) }, { label: T('Ce qu’elle essaie', 'What it tries'), render: a => a.rules.join(', ') }, { label: T('Dernière demande', 'Last request'), class: 'mono break', render: a => a.lastPath }, { label: T('Tentatives', 'Attempts'), num: true, render: a => num(a.hits) }, { label: T('Danger', 'Danger'), num: true, render: a => num(a.score) }, { label: T('Vue', 'Seen'), class: 'nowrap', render: a => ago(a.last) },
        { label: '', class: 'actions', render: a => a.banned ? status('ok', T('bannie', 'banned')) : a.exempt ? status('info', T('jamais bannie', 'never banned')) : banButton(a.ip) }], d.attackers, { none: T('Personne n’attaque en ce moment.', 'Nobody is attacking right now.') }));
      fill(bans, table([{ label: T('Adresse', 'Address'), class: 'mono', render: b => b.ip }, { label: T('Raison', 'Reason'), class: 'break', render: b => [b.reason, b.error && h('div', {}, status('crit', T('Pare-feu : ', 'Firewall: ') + b.error))] }, { label: T('Par', 'By'), render: b => b.source === 'manual' ? T('toi', 'you') : 'Vigie' }, { label: T('Depuis', 'Since'), class: 'nowrap', render: b => dateTime(b.created) }, { label: T('Jusqu’à', 'Until'), class: 'nowrap', render: until },
        { label: '', class: 'actions', render: b => button(T('Débloquer', 'Unblock'), x => act('/api/bans/remove', { ip: b.ip }, x), 'small') }], d.bans, { none: T('Aucune adresse bannie.', 'No banned addresses.') }));
      fill(events, table([{ label: T('Quand', 'When'), class: 'nowrap', render: e => dateTime(e.time) }, { label: T('Adresse', 'Address'), class: 'mono', render: e => e.ip }, { label: T('Quoi', 'What'), render: e => status(e.score >= 100 ? 'crit' : 'warn', e.rule) }, { label: T('Demande', 'Request'), class: 'mono break', render: e => e.detail }, { label: '', render: e => e.banned && status('ok', T('bannie', 'banned')) }], d.events.slice(0, 100), { none: T('Aucune tentative.', 'No attempts.') }));
      fill(logins, table([{ label: T('Quand', 'When'), class: 'nowrap', render: e => dateTime(e.time) }, { label: T('Résultat', 'Result'), render: e => status(e.success ? 'ok' : 'crit', e.success ? T('entré (Bureau à distance)', 'signed in (Remote Desktop)') : T('refusé', 'refused')) }, { label: T('Compte', 'Account'), render: e => e.user }, { label: T('Adresse', 'Address'), class: 'mono', render: e => e.ip }, { label: 'PC', render: e => e.machine }, { label: '', class: 'actions', render: e => !e.success && e.ip && banButton(e.ip) }], d.logins, { none: T('Aucune connexion notée.', 'No sign-ins recorded.') }));
    }
    const later = throttle(() => refresh(), 2000);
    return { update, every: 8000, on: { threat: later, security: later, bans: later } };
  }
};

/* ---------- Audit ---------- */
Pages.audit = {
  title: T('Inspection', 'Inspection'),
  async mount(root) {
    const out = h('div', { class: 'stack' });
    async function show(report) {
      const issues = await api('/api/todo').catch(() => []), level = report.score >= 85 ? 'ok' : report.score >= 60 ? 'warn' : 'crit';
      const row = c => { const fix = c.key && issues.find(i => i.id === 'audit:' + c.key && i.button); return h('li', { class: 'issue ' + (LEVEL[c.level] ?? 'ok') }, mark(LEVEL[c.level] ?? 'ok'), h('div', { class: 'issue-text' }, h('b', {}, c.title), c.detail && h('p', { class: 'break' }, c.detail), c.fix && !fix && h('p', { class: 'advice' }, c.fix)), fix && button(fix.button, async b => { await fixIssue(fix, b); again(b); }, 'primary')); };
      const bad = report.checks.filter(c => c.level !== 'ok'), good = report.checks.filter(c => c.level === 'ok');
      fill(out, h('section', { class: 'score ' + level }, h('strong', {}, report.score), h('div', { class: 'grow' }, h('h2', {}, level === 'ok' ? T('Bien protégé', 'Well protected') : level === 'warn' ? T('À améliorer', 'Could be better') : T('À corriger vite', 'Fix soon')), h('p', { class: 'muted' }, T(`${good.length} points sur ${report.checks.length} sont bons. Inspecté ${ago(report.time)}.`, `${good.length} of ${report.checks.length} checks are fine. Inspected ${ago(report.time)}.`)), gauge(report.score, level)), button(T('Inspecter de nouveau', 'Inspect again'), again)),
        bad.length > 0 && h('ul', { class: 'issues' }, bad.map(row)), h('details', { class: 'later' }, h('summary', {}, T(`Ce qui va bien (${good.length})`, `What is fine (${good.length})`)), h('ul', { class: 'issues' }, good.map(row))));
    }
    async function again(b) {
      if (b) { b.disabled = true; b.classList.add('busy'); }
      try { await show(await api('/api/audit/run', {})); } catch (e) { toast(e.message, 'crit'); }
      if (b) { b.disabled = false; b.classList.remove('busy'); }
    }
    root.append(out);
    await show(await api('/api/audit'));
  }
};

/* ---------- Réseau ---------- */
Pages.lan = {
  title: T('Appareils', 'Devices'),
  async mount(root) {
    const info = h('p', { class: 'grow' }), devices = h('div'), output = h('pre', { hidden: true }), host = h('input', { class: 'grow', placeholder: T('Adresse ou nom, par exemple 192.168.1.1', 'Address or name, for example 192.168.1.1'), 'aria-label': T('Cible', 'Target'), spellcheck: 'false' }), port = h('input', { type: 'number', value: '443', min: 1, max: 65535, 'aria-label': 'Port' });
    const run = (tool, label) => button(label, async b => {
      if (!host.value.trim()) return toast(T('Indique une adresse ou un nom.', 'Enter an address or a name.'), 'warn');
      b.disabled = true; output.hidden = false; output.textContent = '…';
      try { output.textContent = (await api('/api/tools', { tool, host: host.value.trim(), port: Number(port.value) || 0 })).output; } catch (e) { output.textContent = e.message; }
      b.disabled = false;
    });
    const scan = button(T('Chercher les appareils', 'Look for devices'), b => act('/api/lan/scan', {}, b), 'primary');
    root.append(h('div', { class: 'intro' }, info, scan), devices, section(T('Tester depuis le serveur', 'Test from the server'), h('div', { class: 'stack' }, h('div', { class: 'row' }, host, port, run('ping', 'Ping'), run('port', T('Tester le port', 'Test the port')), run('dns', T('Chercher le nom (DNS)', 'Look up the name (DNS)')), run('trace', T('Tracer la route', 'Trace the route'))), output)));
    const web = (ip, p) => [80, 443, 8080, 9443, 32400].includes(p) ? h('a', { href: `${p === 443 || p === 9443 ? 'https' : 'http'}://${ip}:${p}`, target: '_blank', rel: 'noopener noreferrer' }, p) : p;
    return {
      every: 5000, on: { lan: () => refresh() },
      async update() {
        const d = await api('/api/lan'), on = d.devices.filter(x => x.online).length;
        scan.disabled = d.scanning;
        scan.textContent = d.scanning ? T('Recherche…', 'Looking…') : T('Chercher les appareils', 'Look for devices');
        info.textContent = d.last ? T(`${plural(on, 'appareil allumé', 'appareils allumés')} sur ${d.subnet}, vu ${ago(d.last)}.`, `${plural(on, 'device on', 'devices on')} on ${d.subnet}, seen ${ago(d.last)}.`) : d.scanning ? T('Première recherche, environ 20 secondes…', 'First search, about 20 seconds…') : T('Trouve ce qui est branché sur le même réseau que le serveur.', 'Finds what is on the same network as the server.');
        fill(devices, table([{ label: T('Appareil', 'Device'), render: x => h('div', { class: 'named' }, mark(x.online ? 'ok' : 'info'), h('div', {}, h('b', {}, x.name || x.host || T('inconnu', 'unknown')), h('div', { class: 'muted' }, [x.role, x.name && x.host, !x.online && T('éteint', 'off')].filter(Boolean).join(', ')))) }, { label: T('Adresse', 'Address'), class: 'mono', render: x => [x.ip, h('div', { class: 'muted' }, x.mac)] },
          { label: T('Ports ouverts', 'Open ports'), render: x => x.ports.length ? x.ports.flatMap((p, i) => [i ? ', ' : '', web(x.ip, p)]) : '—' }, { label: 'Ping', num: true, render: x => x.pingMs == null ? '—' : x.pingMs + ' ms' }, { label: T('Vu', 'Seen'), class: 'nowrap', render: x => ago(x.lastSeen) },
          { label: '', class: 'actions', render: x => [button(T('Nommer', 'Name'), async () => { const r = await ask(T('Nommer cet appareil', 'Name this device'), [{ name: 'name', label: x.ip, value: x.name }], T('Enregistrer', 'Save')); if (r) act('/api/lan/name', { mac: x.mac, name: r.name }); }, 'small'), !x.online && button(T('Allumer', 'Wake'), b => act('/api/lan/wake', { mac: x.mac }, b), 'small'), !x.online && button(T('Oublier', 'Forget'), b => act('/api/lan/forget', { mac: x.mac }, b), 'small quiet')] }
        ], d.devices, { none: T('Aucun appareil trouvé pour l’instant.', 'No devices found yet.') }));
      }
    };
  }
};
Pages.connections = {
  title: T('Connexions', 'Connections'),
  async mount(root) {
    let filter = '', mode = 'ESTABLISHED', list = [];
    const top = h('div'), all = h('div'), nics = h('div'), select = h('select', { 'aria-label': T('État', 'State'), onchange: e => { mode = e.target.value; draw(); } }, h('option', { value: 'ESTABLISHED' }, T('En cours', 'Active')), h('option', { value: 'LISTENING' }, T('Ports à l’écoute', 'Listening ports')), h('option', { value: '' }, T('Toutes', 'All')));
    const STATE = { ESTABLISHED: T('en cours', 'active'), LISTENING: T('à l’écoute', 'listening'), TIME_WAIT: T('se ferme', 'closing'), CLOSE_WAIT: T('se ferme', 'closing') };
    function draw() {
      const rows = list.filter(c => (!mode || c.state === mode) && (!filter || `${c.remote} ${c.localPort} ${c.remotePort} ${c.process} ${c.local}`.toLowerCase().includes(filter))).sort((a, b) => a.localPort - b.localPort);
      fill(all, table([{ label: T('Programme', 'Program'), render: c => `${c.process} (${c.pid})` }, { label: T('Ici', 'Here'), class: 'mono', render: c => `${c.local}:${c.localPort}` }, { label: T('En face', 'Other side'), class: 'mono', render: c => c.remotePort ? `${c.remote}:${c.remotePort}` : '—' }, { label: T('État', 'State'), render: c => STATE[c.state] ?? c.state.toLowerCase() }, { label: T('Protocole', 'Protocol'), render: c => c.proto }], rows.slice(0, 400)));
      const groups = {};
      for (const c of list) if (c.state === 'ESTABLISHED' && !['127.0.0.1', '::1'].includes(c.remote)) { const g = groups[c.remote] ??= { ip: c.remote, count: 0, ports: new Set(), programs: new Set() }; g.count++; g.ports.add(c.localPort); g.programs.add(c.process); }
      fill(top, table([{ label: T('Adresse', 'Address'), class: 'mono', render: g => g.ip }, { label: T('Connexions', 'Connections'), num: true, render: g => g.count }, { label: T('Programmes', 'Programs'), render: g => [...g.programs].join(', ') }, { label: T('Ports du serveur', 'Server ports'), render: g => [...g.ports].slice(0, 6).join(', ') }, { label: '', class: 'actions', render: g => banButton(g.ip) }], Object.values(groups).sort((a, b) => b.count - a.count).slice(0, 30), { none: T('Personne n’est connecté.', 'Nobody is connected.') }));
    }
    root.append(section(T('Qui est connecté au serveur', 'Who is connected to the server'), top), section(T('Toutes les connexions', 'All connections'), h('div', { class: 'stack' }, h('div', { class: 'row' }, searchBox(T('Filtrer : adresse, port, programme…', 'Filter: address, port, program…'), v => { filter = v; draw(); }), select), all)), section(T('Cartes réseau', 'Network adapters'), nics));
    return { every: 4000, async update() {
      const [c, o] = await Promise.all([api('/api/connections'), api('/api/overview')]);
      list = c;
      fill(nics, table([{ label: T('Carte', 'Adapter'), render: n => n.name }, { label: T('Adresse', 'Address'), class: 'mono', render: n => n.address }, { label: T('Vitesse', 'Speed'), num: true, render: n => n.speed > 0 ? `${num(n.speed / 1e6)} Mbit/s` : '—' }, { label: T('Reçu', 'Received'), num: true, render: n => `${rate(n.rateIn)} (${bytes(n.totalIn)})` }, { label: T('Envoyé', 'Sent'), num: true, render: n => `${rate(n.rateOut)} (${bytes(n.totalOut)})` }], o.interfaces));
      if (!all.matches(':hover')) draw();
    } };
  }
};

/* ---------- Journal ---------- */
Pages.journal = {
  title: T('Chronologie', 'Timeline'),
  async mount(root) {
    let kind = '', entries = [], target = Number(state.arg) || 0;
    const out = h('div', { class: 'log' }), tabs = h('div', { class: 'choice', role: 'group', 'aria-label': T('Afficher', 'Show') }), days = h('select', { 'aria-label': T('Période', 'Period'), onchange: () => refresh() }, h('option', { value: 1 }, T('24 heures', '24 hours')), h('option', { value: 7 }, T('7 jours', '7 days')), h('option', { value: 30 }, T('30 jours', '30 days')));
    const drawTabs = () => fill(tabs, [['', T('Tout', 'All')], ['seen', T('Vu', 'Seen')], ['done', T('Fait', 'Done')]].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(kind === k), onclick: () => { kind = k; drawTabs(); draw(); } }, l)));
    function draw() {
      const rows = entries.filter(e => !kind || e.kind === kind), groups = new Map();
      for (const e of rows.slice(0, 600)) { const d = new Date(e.time).toDateString(); (groups.get(d) ?? groups.set(d, []).get(d)).push(e); }
      fill(out, rows.length ? [...groups.values()].map(list => [h('h2', {}, day(list[0].time)), h('ol', {}, list.map(e => h('li', { class: e.kind, 'data-time': e.time }, h('time', {}, hm(e.time)), mark(e.kind === 'done' ? e.ok ? 'ok' : 'crit' : LEVEL[e.level] ?? 'info'), h('div', {}, h('b', {}, e.title + (e.count > 1 ? ` × ${e.count}` : '')), e.detail && h('p', { class: 'break' }, e.detail)), h('span', { class: 'who' }, e.kind === 'seen' ? T('vu', 'seen') : e.by === 'you' ? T('fait par toi', 'done by you') : T('fait par Vigie', 'done by Vigie')))))]) : empty(T('Rien dans cette période.', 'Nothing in this period.')));
      if (target) { const el = [...out.querySelectorAll('li')].find(li => Number(li.dataset.time) <= target); target = 0; if (el) { el.classList.add('here'); requestAnimationFrame(() => el.scrollIntoView({ block: 'center' })); } }
    }
    drawTabs();
    root.append(h('div', { class: 'row' }, tabs, days), out);
    return { every: 10000, async update() { entries = (await api('/api/timeline?from=' + (Date.now() - days.value * 86400000))).entries; draw(); }, on: { alert: throttle(() => refresh(), 1500) } };
  }
};
Pages.alerts = {
  title: T('Alertes', 'Alerts'),
  async mount(root) {
    const out = h('div');
    setUnread(0);
    root.append(h('div', { class: 'row' }, button(T('Tester la notification Discord', 'Test the Discord notification'), b => act('/api/alerts/test', {}, b)), button(T('Tout effacer', 'Clear all'), async b => { if (await confirmBox(T('Effacer les alertes ?', 'Clear the alerts?'), T('L’historique des actions est gardé.', 'The action history is kept.'), T('Effacer', 'Clear'))) act('/api/alerts/clear', {}, b); }, 'quiet')), out);
    return { every: 10000, on: { alert: () => { setUnread(0); refresh(); } }, async update() { fill(out, table([{ label: T('Quand', 'When'), class: 'nowrap', render: a => dateTime(a.time) }, { label: T('Alerte', 'Alert'), render: a => h('div', { class: 'named' }, mark(LEVEL[a.severity]), h('div', {}, h('b', {}, a.title), h('div', { class: 'muted break' }, a.message))) }], await api('/api/alerts'), { none: T('Aucune alerte.', 'No alerts.') })); } };
  }
};
Pages.history = {
  title: T('Actions', 'Actions'),
  async mount(root) {
    const out = h('div'), you = ip => /^[\d.]+$|:/.test(ip);
    root.append(out);
    return { every: 10000, async update() { fill(out, table([{ label: T('Quand', 'When'), class: 'nowrap', render: a => dateTime(a.time) }, { label: T('Action', 'Action'), render: a => status(a.ok ? 'ok' : 'crit', a.action) }, { label: T('Détail', 'Detail'), class: 'break', render: a => a.detail }, { label: T('Par', 'By'), class: 'mono', render: a => you(a.ip) ? a.ip : 'Vigie' }], await api('/api/actions'), { none: T('Aucune action pour l’instant.', 'No actions yet.') })); } };
  }
};
Pages.events = {
  title: T('Erreurs de Windows', 'Windows errors'),
  async mount(root) {
    const d = await api('/api/events'), groups = new Map();
    // La même erreur répétée cent fois tient sur une ligne : la liste arrive de la plus récente à la plus ancienne.
    for (const e of d.system) {
      const key = [e.source, e.id, e.level, e.message].join('\n'), g = groups.get(key);
      if (g) { g.count++; g.time = Math.max(g.time, e.time); } else groups.set(key, { ...e, count: 1 });
    }
    root.append(h('p', { class: 'muted' }, T('Ce que Windows a signalé sur le serveur ces dernières 24 heures.', 'What Windows reported on the server in the last 24 hours.')), table([
      { label: T('Dernière fois', 'Last time'), class: 'nowrap', render: e => dateTime(e.time) },
      { label: 'Source', render: e => status(LEVEL[e.level] ?? 'warn', `${e.source} (${e.id})`) },
      { label: T('Fois', 'Times'), num: true, render: e => num(e.count) },
      { label: 'Message', class: 'break', render: e => e.message || h('span', { class: 'muted' }, T('sans explication', 'no explanation')) }
    ], [...groups.values()], { none: T('Aucune erreur.', 'No errors.') }));
  }
};

/* ---------- Console ---------- */
const consoleState = { output: '', history: [] };
Pages.console = {
  title: 'Console',
  async mount(root) {
    async function render() {
      state.me = await api('/api/me');
      if (state.me.terminalUntil < Date.now()) return fill(root, h('div', { class: 'note' }, h('div', {}, h('b', {}, T('La console est fermée', 'The console is closed')), h('p', {}, T('Elle lance des commandes PowerShell sur le serveur, avec tous les droits. Elle se referme seule au bout de 30 minutes.', 'It runs PowerShell commands on the server with full rights. It closes by itself after 30 minutes.'))), button(T('Ouvrir la console', 'Open the console'), async () => { const password = await askPassword(T('Ouvrir la console', 'Open the console'), ''); if (password && await act('/api/terminal/enable', { password })) render(); }, 'primary')));
      const screen = h('pre', { class: 'screen', tabindex: 0 }, consoleState.output || T('PowerShell est prêt.\n', 'PowerShell is ready.\n')), input = h('input', { class: 'grow mono', placeholder: T('Commande, puis Entrée', 'Command, then Enter'), 'aria-label': T('Commande', 'Command'), autocomplete: 'off', spellcheck: 'false' });
      let index = consoleState.history.length, busy = false;
      async function run(command) {
        if (busy || !command.trim()) return;
        busy = true;
        consoleState.history.push(command);
        index = consoleState.history.length;
        consoleState.output += `\nPS> ${command}\n`;
        screen.textContent = consoleState.output + '…';
        input.value = '';
        try { consoleState.output += (await api('/api/terminal/run', { command })).output; } catch (e) { consoleState.output += e.message + '\n'; if (e.status === 403) { busy = false; return render(); } }
        consoleState.output = consoleState.output.slice(-60000);
        screen.textContent = consoleState.output;
        screen.scrollTop = screen.scrollHeight;
        busy = false;
        input.focus();
      }
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') run(input.value);
        else if (e.key === 'ArrowUp' && index > 0) { input.value = consoleState.history[--index]; e.preventDefault(); }
        else if (e.key === 'ArrowDown') input.value = consoleState.history[++index] || '';
      });
      const quick = [[T('Adresses IP', 'IP addresses'), 'ipconfig /all'], [T('Ports ouverts', 'Open ports'), 'netstat -ano | Select-String LISTENING'], [T('Infos du système', 'System info'), 'systeminfo'], [T('Sessions ouvertes', 'Open sessions'), 'quser']];
      fill(root, h('div', { class: 'row' }, quick.map(([l, c]) => button(l, () => run(c), 'small'))), screen, h('div', { class: 'row' }, input, button(T('Lancer', 'Run'), () => run(input.value), 'primary'), button(T('Vider', 'Clear'), () => { consoleState.output = ''; screen.textContent = ''; }), button(T('Fermer la console', 'Close the console'), async () => { if (await act('/api/terminal/disable')) render(); })),
        h('p', { class: 'muted' }, T(`Ouverte jusqu’à ${hm(state.me.terminalUntil)}. Chaque commande est notée dans le journal. Les programmes qui posent une question ne marchent pas ici.`, `Open until ${hm(state.me.terminalUntil)}. Every command is written in the log. Programs that ask a question do not work here.`)));
      input.focus();
    }
    await render();
  }
};

/* ---------- Réglages ---------- */
Pages.settings = {
  title: T('Réglages', 'Settings'),
  async mount(root) {
    const x = await api('/api/settings'), input = (value, attrs = {}) => h('input', { ...attrs, value: value ?? '' }), number = (value, min, max) => input(value, { type: 'number', min, max });
    const area = (list, placeholder) => { const el = h('textarea', { rows: 3, placeholder, spellcheck: 'false' }); el.value = list.join('\n'); return el; }, lines = el => el.value.split('\n').map(v => v.trim()).filter(Boolean), same = (a, b) => a.join('\n') === b.join('\n');
    async function save(body, btn, secret) {
      if (secret && !(body.password = await askPassword(T('Réglage sensible', 'Sensitive setting'), T('Confirme avec ton mot de passe.', 'Confirm with your password.')))) return;
      if (await act('/api/settings', body, btn)) route();
    }
    const saver = fn => h('div', { class: 'row' }, button(T('Enregistrer', 'Save'), fn, 'primary')), saved = T('enregistré ; vide = inchangé, « - » = retirer', 'saved; empty = unchanged, "-" = remove');

    const language = h('select', {}, [['auto', T('Comme Windows', 'Like Windows')], ['fr', 'Français'], ['en', 'English']].map(([v, l]) => h('option', { value: v }, l)));
    language.value = langPref();
    language.onchange = async () => { localStorage.setItem('vigie-lang', language.value); await api('/api/settings', { language: language.value }).catch(() => { }); location.reload(); };

    const ban = check(x.autoBan, T('Bannir automatiquement ceux qui attaquent les sites', 'Automatically ban those who attack the sites')), rdp = check(x.rdpProtection, T('Bannir ceux qui essaient des mots de passe Windows', 'Ban those who try Windows passwords'));
    const threshold = number(x.banThreshold, 30, 1000), hours = number(x.banHours, 1, 8760), failures = number(x.rdpMaxFailures, 3, 50), whitelist = area(x.whitelist, '203.0.113.5');
    const xampp = input(x.xamppPath, { placeholder: x.detected || 'C:\\xampp', spellcheck: 'false' }), user = input(x.mySqlUser), pass = input('', { type: 'password', autocomplete: 'new-password', placeholder: x.hasMySqlPassword ? saved : T('aucun', 'none') }), extra = area(x.extraRoots, 'D:\\jeu');
    const hook = input('', { type: 'password', autocomplete: 'off', placeholder: x.hasDiscordWebhook ? saved : 'https://discord.com/api/webhooks/…' }), cpu = number(x.cpuAlert, 1, 100), ram = number(x.ramAlert, 1, 100), disk = number(x.diskAlert, 1, 100);
    const ip = check(x.publicIpCheck, T('Vérifier que les noms de domaine mènent bien ici', 'Check that domain names lead here'), T('Demande ton adresse Internet à api.ipify.org.', 'Asks api.ipify.org for your Internet address.')), lan = check(x.lanAutoScan, T('Chercher les appareils du réseau toutes les 10 minutes', 'Look for network devices every 10 minutes'));
    const now = input('', { type: 'password', autocomplete: 'current-password' }), next = input('', { type: 'password', autocomplete: 'new-password' }), again = input('', { type: 'password', autocomplete: 'new-password' }), file = h('input', { type: 'file', accept: '.exe', 'aria-label': 'VigieServeur.exe' }), bar = gauge(0, '');
    bar.hidden = true;

    async function twoFactor() {
      const password = await askPassword(T('Connexion en deux étapes', 'Two-step sign-in'), T('Confirme d’abord ton mot de passe.', 'Confirm your password first.'));
      if (!password) return;
      let setup;
      try { setup = await api('/api/totp/setup', { password }); } catch (e) { return toast(e.message, 'crit'); }
      const code = input('', { inputmode: 'numeric', maxlength: 7, autocomplete: 'one-time-code' });
      await dialog(T('Ajoute Vigie à ton téléphone', 'Add Vigie to your phone'), [h('p', {}, T('Dans Google Authenticator ou Authy, choisis « Saisir une clé de configuration » et recopie :', 'In Google Authenticator or Authy, choose "Enter a setup key" and copy:')), h('pre', {}, setup.secret.match(/.{1,4}/g).join(' ')), field(T('Code à 6 chiffres affiché par le téléphone', '6-digit code shown on the phone'), code)], [CANCEL, { label: T('Activer', 'Turn on'), class: 'primary', main: true, value: async () => await act('/api/totp/enable', { code: code.value }) ? true : undefined }]);
      route();
    }
    async function update(btn) {
      if (!file.files[0]) return toast(T('Choisis d’abord le nouveau VigieServeur.exe.', 'Choose the new VigieServeur.exe first.'), 'warn');
      const password = await askPassword(T('Mettre à jour Vigie', 'Update Vigie'), T('Vigie redémarre sur le serveur. Tes sites continuent de tourner.', 'Vigie restarts on the server. Your sites keep running.'), T('Mettre à jour', 'Update'));
      if (!password) return;
      btn.disabled = true;
      bar.hidden = false;
      try {
        const encoded = btoa(String.fromCharCode(...new TextEncoder().encode(password)));
        const r = await send('/api/update', file.files[0], { 'X-Vigie-Password': encoded }, v => { bar.firstChild.style.width = v * 100 + '%'; });
        toast(r.message);
        setTimeout(() => location.reload(), 30000);
      } catch (e) { toast(e.message, 'crit'); bar.hidden = true; btn.disabled = false; }
    }
    root.append(...nodes([
      section(T('Apparence', 'Appearance'), h('div', { class: 'stack' }, themePicker(), h('div', { class: 'form' }, field(T('Langue', 'Language'), language)))),
      section(T('Défense', 'Defence'), h('div', { class: 'stack' }, ban.el, rdp.el, h('div', { class: 'form' }, field(T('Danger à partir duquel bannir', 'Danger level that triggers a ban'), threshold), field(T('Durée du bannissement (heures)', 'Ban length (hours)'), hours), field(T('Mots de passe Windows ratés tolérés', 'Wrong Windows passwords tolerated'), failures)), field(T('Jamais bannies : une adresse ou une plage par ligne', 'Never banned: one address or range per line'), whitelist),
        saver(b => save({ autoBan: ban.box.checked, rdpProtection: rdp.box.checked, banThreshold: Number(threshold.value), banHours: Number(hours.value), rdpMaxFailures: Number(failures.value), whitelist: lines(whitelist) }, b, !same(lines(whitelist), x.whitelist))))),
      section(T('Alertes', 'Alerts'), h('div', { class: 'stack' }, h('div', { class: 'form' }, field(T('Webhook Discord', 'Discord webhook'), hook), field(T('Processeur au-dessus de (%)', 'Processor above (%)'), cpu), field(T('Mémoire au-dessus de (%)', 'Memory above (%)'), ram), field(T('Disque au-dessus de (%)', 'Disk above (%)'), disk)), saver(b => save({ discordWebhook: hook.value, cpuAlert: Number(cpu.value), ramAlert: Number(ram.value), diskAlert: Number(disk.value) }, b, !!hook.value)))),
      section(T('Serveur', 'Server'), h('div', { class: 'stack' }, h('div', { class: 'form' }, field(T('Dossier de XAMPP', 'XAMPP folder'), xampp, x.detected && T(`trouvé tout seul : ${x.detected}`, `found automatically: ${x.detected}`)), field(T('Compte MySQL', 'MySQL account'), user), field(T('Mot de passe MySQL', 'MySQL password'), pass)), field(T('Autres dossiers à gérer et à sauvegarder, un par ligne', 'Other folders to manage and back up, one per line'), extra), ip.el, lan.el,
        saver(b => { const body = { mySqlUser: user.value, mySqlPassword: pass.value, publicIpCheck: ip.box.checked, lanAutoScan: lan.box.checked }; if (xampp.value !== x.xamppPath) body.xamppPath = xampp.value; if (!same(lines(extra), x.extraRoots)) body.extraRoots = lines(extra); save(body, b, body.xamppPath != null || body.extraRoots); }))),
      section(T('Accès à Vigie', 'Access to Vigie'), h('div', { class: 'stack' }, h('p', { class: 'muted' }, state.me.account ? T(`Tu es entré avec le compte Windows « ${state.me.account} ». Tu peux aussi créer un mot de passe propre à Vigie : laisse alors le compte vide en te connectant.`, `You signed in with the Windows account "${state.me.account}". You can also create a password just for Vigie: then leave the account empty when signing in.`) : T('Tu es entré avec le mot de passe de Vigie.', 'You signed in with the Vigie password.')),
        h('div', { class: 'form' }, field(T('Mot de passe actuel', 'Current password'), now), field(T('Nouveau mot de passe de Vigie', 'New Vigie password'), next, T('10 caractères au moins', 'at least 10 characters')), field(T('Encore une fois', 'Once more'), again)),
        h('div', { class: 'row' }, button(T('Changer le mot de passe', 'Change the password'), async b => { if (next.value !== again.value) return toast(T('Les deux nouveaux mots de passe sont différents.', 'The two new passwords are different.'), 'warn'); if (await act('/api/password', { current: now.value, next: next.value }, b)) now.value = next.value = again.value = ''; })),
        h('div', { class: 'row' }, status(x.totp ? 'ok' : 'warn', x.totp ? T('Connexion en deux étapes active', 'Two-step sign-in on') : T('Connexion en deux étapes inactive', 'Two-step sign-in off')), x.totp ? button(T('Désactiver', 'Turn off'), async () => { const password = await askPassword(T('Désactiver la connexion en deux étapes', 'Turn off two-step sign-in'), T('Ton mot de passe suffira pour entrer.', 'Your password alone will be enough to sign in.')); if (password && await act('/api/totp/disable', { password })) route(); }) : button(T('Activer', 'Turn on'), twoFactor)))),
      desktop && section(T('L’app sur ce PC', 'The app on this PC'), h('div', { class: 'stack' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: appInfo.autostart, onchange: e => { appInfo.autostart = e.target.checked; desktop.postMessage({ type: 'autostart', on: e.target.checked ? 'yes' : 'no' }); } }), T('Lancer Vigie avec Windows, près de l’horloge', 'Start Vigie with Windows, next to the clock')),
        h('div', { class: 'row' }, button(T('Adresse du serveur…', 'Server address…'), () => desktop.postMessage({ type: 'settings' })), button(T('Installer sur un autre serveur…', 'Install on another server…'), () => desktop.postMessage({ type: 'install' }), 'quiet')))),
      section(T('Mettre Vigie à jour', 'Update Vigie'), h('div', { class: 'stack' }, h('p', { class: 'muted' }, T(`Version installée : ${state.me.version}. Choisis le nouveau VigieServeur.exe sur ce PC. S’il ne démarre pas, le serveur remet l’ancien.`, `Installed version: ${state.me.version}. Choose the new VigieServeur.exe on this PC. If it does not start, the server puts the old one back.`)), h('div', { class: 'row' }, file, button(T('Mettre à jour', 'Update'), update, 'primary')), bar))]));
  }
};
