'use strict';

/* ---------- Un zip fait dans la page : déposer un dossier suffit ---------- */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function crc32(data) { let c = 0xFFFFFFFF; for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
async function zipOf(items, progress) {
  const parts = [], index = [];
  let offset = 0, done = 0;
  for (const { file, name } of items) {
    const data = new Uint8Array(await file.arrayBuffer()), label = new TextEncoder().encode(name.replaceAll('\\', '/')), d = new Date(file.lastModified || Date.now());
    const common = new DataView(new ArrayBuffer(26));
    [[0, 20], [2, 0x800], [4, 0], [6, d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1], [8, Math.max(0, d.getFullYear() - 1980) << 9 | d.getMonth() + 1 << 5 | d.getDate()]].forEach(([at, v]) => common.setUint16(at, v, true));
    [[10, crc32(data)], [14, data.length], [18, data.length]].forEach(([at, v]) => common.setUint32(at, v, true));
    common.setUint16(22, label.length, true);
    parts.push(new Uint8Array([80, 75, 3, 4]), common.buffer, label, data);
    const tail = new DataView(new ArrayBuffer(14));
    tail.setUint32(10, offset, true);
    index.push(new Uint8Array([80, 75, 1, 2, 20, 0]), common.buffer, tail.buffer, label);
    offset += 30 + label.length + data.length;
    if (offset > 4e9) throw new Error(T('Ce dossier dépasse 4 Go : passe par la page Fichiers.', 'This folder is over 4 GB: use the Files page.'));
    progress?.(++done / items.length);
  }
  const size = index.reduce((n, p) => n + (p.byteLength ?? p.length), 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, items.length, true);
  end.setUint16(10, items.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  if (items.length > 65000) throw new Error(T('Trop de fichiers : fais un zip toi-même.', 'Too many files: make a zip yourself.'));
  return new Blob([...parts, ...index, end.buffer], { type: 'application/zip' });
}

/** Fichiers et dossiers glissés depuis Windows, à plat : [{file, name}]. */
async function droppedFiles(e) {
  const into = [];
  async function walk(entry, prefix) {
    if (entry.isFile) return into.push({ file: await new Promise((ok, ko) => entry.file(ok, ko)), name: prefix + entry.name });
    const reader = entry.createReader();
    for (;;) {
      const batch = await new Promise((ok, ko) => reader.readEntries(ok, ko));
      if (!batch.length) break;
      for (const child of batch) await walk(child, prefix + entry.name + '/');
    }
  }
  for (const entry of [...e.dataTransfer.items].map(i => i.webkitGetAsEntry()).filter(Boolean)) await walk(entry, '');
  return into;
}
function dropZone(el, onDrop) {
  el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) el.classList.remove('over'); });
  el.addEventListener('drop', async e => { e.preventDefault(); el.classList.remove('over'); const files = await droppedFiles(e); if (files.length) onDrop(files); });
  return el;
}

/* ---------- Mettre en ligne ---------- */
const SKIPPED = /(^|\/)(\.git|node_modules|\.vs|\.idea)\//;
async function deploySite(x, files) {
  const picker = h('input', { type: 'file', accept: '.zip', hidden: true }), folder = h('input', { type: 'file', webkitdirectory: true, hidden: true });
  const chosen = h('p', { class: 'chosen' }), bar = gauge(0, ''), replace = check(true, T('Remplacer tout le site', 'Replace the whole site'), T('Décoché : les fichiers s’ajoutent à ceux déjà en place.', 'Unticked: the files are added to those already there.'));
  let items = files ?? [];
  const show = () => {
    const kept = items.filter(i => !SKIPPED.test('/' + i.name)), size = kept.reduce((n, i) => n + i.file.size, 0);
    chosen.textContent = !items.length ? T('Dépose un zip ou le dossier du site ici.', 'Drop a zip or the site folder here.') : items.length === 1 ? `${items[0].name}, ${bytes(size)}` : T(`${num(kept.length)} fichiers, ${bytes(size)}`, `${num(kept.length)} files, ${bytes(size)}`) + (kept.length < items.length ? T(' (.git et node_modules laissés de côté)', ' (.git and node_modules left out)') : '');
  };
  picker.onchange = () => { items = [...picker.files].map(f => ({ file: f, name: f.name })); show(); };
  folder.onchange = () => { items = [...folder.files].map(f => ({ file: f, name: f.webkitRelativePath })); show(); };
  const zone = dropZone(h('div', { class: 'drop' }, chosen, h('div', { class: 'row' }, button(T('Choisir un zip', 'Choose a zip'), () => picker.click()), button(T('Choisir un dossier', 'Choose a folder'), () => folder.click()), picker, folder), bar), list => { items = list; show(); });
  bar.hidden = true;
  show();
  let sending = false;
  await dialog(T(`Mettre en ligne sur ${x.host}`, `Publish to ${x.host}`), [zone, replace.el,
    h('p', { class: 'muted' }, T('Vigie garde la version actuelle, met la nouvelle en place, puis ouvre le site. S’il plante, elle remet l’ancienne toute seule.', 'Vigie keeps the current version, puts the new one in place, then opens the site. If it crashes, it puts the old one back by itself.'))], [
    { label: T('Annuler', 'Cancel'), value: () => sending ? undefined : null },
    {
      label: T('Mettre en ligne', 'Publish'), class: 'primary', main: true, value: async () => {
        if (sending) return undefined;
        const kept = items.filter(i => !SKIPPED.test('/' + i.name));
        if (!kept.length) return void toast(T('Choisis d’abord un zip ou un dossier.', 'Choose a zip or a folder first.'), 'warn');
        const step = v => { bar.firstChild.style.width = v * 100 + '%'; };
        sending = true;
        bar.hidden = false;
        try {
          const ready = kept.length === 1 && /\.zip$/i.test(kept[0].name), blob = ready ? kept[0].file : await zipOf(kept, step), name = ready ? kept[0].name : kept[0].name.split('/')[0] + '.zip';
          const r = await send(`/api/sites/deploy?url=${encodeURIComponent(x.url)}&name=${encodeURIComponent(name)}&replace=${replace.box.checked}`, blob, {}, v => { step(v); if (v === 1) chosen.textContent = T('Mise en place et vérification du site…', 'Putting in place and checking the site…'); });
          toast(r.message ?? T('Site en ligne.', 'Site published.'));
          refresh();
          return true;
        } catch (e) { toast(e.message, 'crit'); show(); bar.hidden = true; refresh(); return undefined; } finally { sending = false; }
      }
    }], true);
}

async function siteVersions(x) {
  const list = await api('/api/sites/versions?url=' + encodeURIComponent(x.url)).catch(e => { toast(e.message, 'crit'); return null; });
  if (!list) return;
  await dialog(T(`Versions de ${x.host}`, `Versions of ${x.host}`), [h('p', {}, T('Vigie garde les 8 dernières versions du site. En remettre une garde aussi celle d’aujourd’hui.', 'Vigie keeps the last 8 versions of the site. Putting one back also keeps today’s.')),
    table([
      { label: T('Gardée le', 'Kept on'), class: 'nowrap', render: v => dateTime(v.time) }, { label: T('Pourquoi', 'Why'), class: 'break', render: v => v.note }, { label: T('Taille', 'Size'), num: true, render: v => bytes(v.size) },
      { label: '', class: 'actions', render: v => button(T('Remettre', 'Put back'), async b => { if (await confirmBox(T('Remettre cette version ?', 'Put this version back?'), T(`${x.host} redevient comme le ${dateTime(v.time)}.`, `${x.host} goes back to how it was on ${dateTime(v.time)}.`), T('Remettre', 'Put back'), false) && await act('/api/sites/rollback', { url: x.url, id: v.id }, b)) b.closest('dialog').querySelector('[type=submit]').click(); }) }
    ], list, { none: T('Aucune version gardée pour l’instant. La première le sera à la prochaine mise en ligne.', 'No version kept yet. The first one will be at the next publication.') })],
    [{ label: T('Garder la version actuelle', 'Keep the current version'), value: async () => { await act('/api/sites/snapshot', { url: x.url }); return true; } }, CLOSE], true);
}

async function maintenance(x) {
  if (x.maintenance) return act('/api/sites/maintenance', { url: x.url, on: false });
  const r = await ask(T(`Mettre ${x.host} en maintenance ?`, `Put ${x.host} under maintenance?`), [{ name: 'message', label: T('Message affiché aux visiteurs', 'Message shown to visitors'), type: 'area', value: T('Le site revient dans quelques minutes.', 'The site will be back in a few minutes.') }], T('Fermer le site', 'Close the site'), T('Les visiteurs verront cette page à la place du site. Tes fichiers ne bougent pas.', 'Visitors will see this page instead of the site. Your files stay as they are.'));
  if (r) await act('/api/sites/maintenance', { url: x.url, on: true, message: r.message });
}

/** « Pourquoi ? » : la chaîne entière est vérifiée, du serveur au nom de domaine. */
async function whySite(x) {
  const out = h('div', { class: 'why' }, h('p', { class: 'muted' }, T('Vigie remonte la chaîne, d’Apache au nom de domaine…', 'Vigie is checking the chain, from Apache to the domain name…')));
  const done = dialog(SITE_LEVEL[x.state] === 'ok' ? T(`${x.host}, maillon par maillon`, `${x.host}, link by link`) : T(`Pourquoi ${x.host} ne marche pas ?`, `Why is ${x.host} not working?`), out, [CLOSE], true);
  try {
    const d = await api('/api/sites/why?url=' + encodeURIComponent(x.url));
    const fixes = { 'start:apache': T('Démarrer Apache', 'Start Apache'), disk: T('Faire de la place', 'Free some space'), lockdown: T('Rouvrir les sites', 'Reopen the sites') };
    const label = fixes[d.fix] ?? (d.fix.startsWith('cert:') ? T('Renouveler le certificat', 'Renew the certificate') : T('Relancer Apache', 'Restart Apache'));
    fill(out, h('p', { class: 'verdict' }, d.verdict), d.fix && button(label, async b => {
      let password;
      if (d.fix.startsWith('cert:')) { password = await askPassword(label, x.host); if (!password) return; }
      if (await act('/api/todo/fix', { id: d.fix, password }, b)) { b.closest('dialog').querySelector('[type=submit]').click(); whySite(x); }
    }, 'primary'),
    h('ol', { class: 'chain' }, d.steps.map(st => h('li', { class: LEVEL[st.state] ?? 'ok' }, mark(LEVEL[st.state] ?? 'ok'), h('div', {}, h('b', {}, st.text), st.detail && h('pre', {}, st.detail))))),
    d.errors?.length > 0 && [h('h3', {}, T('Dernières erreurs écrites par le site', 'Latest errors written by the site')), h('pre', {}, d.errors.map(e => typeof e === 'string' ? e : `${dateTime(e.time)}  ${e.message}`).join('\n'))]);
  } catch (e) { fill(out, h('p', {}, e.message)); }
  await done;
}

async function createSite() {
  const r = await ask(T('Créer un site', 'Create a site'), [
    { name: 'domain', label: T('Nom de domaine', 'Domain name'), placeholder: T('mon-site.fr', 'my-site.com') },
    { name: 'folder', label: T('Dossier dans htdocs', 'Folder in htdocs'), placeholder: T('vide = le nom du domaine', 'empty = the domain name') },
    { name: 'www', label: T('Répondre aussi à www.', 'Also answer to www.'), check: true, value: true }
  ], T('Créer le site', 'Create the site'), T('Vigie crée le dossier et règle Apache. Elle teste la configuration avant de l’appliquer.', 'Vigie creates the folder and sets up Apache. It tests the configuration before applying it.'));
  if (!r?.domain.trim()) return;
  if (await act('/api/sites/create', { domain: r.domain.trim(), folder: r.folder.trim() || null, www: r.www }) && state.key !== 'sites') location.hash = '#sites';
}
async function deleteSite(x) {
  const r = await ask(T(`Retirer ${x.host} ?`, `Remove ${x.host}?`), [{ name: 'files', label: T('Mettre aussi ses fichiers à la corbeille (30 jours)', 'Also move its files to the trash (30 days)'), check: true, value: false }, { name: 'password', label: T('Mot de passe', 'Password'), type: 'password' }], T('Retirer le site', 'Remove the site'), T('Apache arrête de le servir.', 'Apache stops serving it.'));
  if (r?.password) await act('/api/sites/delete', { url: x.url, files: r.files, password: r.password });
}
async function renewCertificate(acme, btn) {
  const password = await askPassword(T('Renouveler les certificats', 'Renew the certificates'), T(`Le serveur lance ${acme.path}, puis redémarre Apache. Cela prend une minute environ.`, `The server runs ${acme.path}, then restarts Apache. It takes about a minute.`));
  if (!password) return;
  btn.disabled = true;
  btn.classList.add('busy');
  let result, title = T('Certificats renouvelés', 'Certificates renewed');
  try { result = (await api('/api/sites/renew', { password })).message; } catch (e) { result = e.message; title = T('Le renouvellement a échoué', 'The renewal failed'); }
  btn.disabled = false;
  btn.classList.remove('busy');
  refresh();
  dialog(title, h('pre', {}, result), [CLOSE], true);
}

Pages.sites = {
  title: T('Mes sites', 'My sites'),
  async mount(root) {
    const list = h('div', { class: 'sites' }), certs = h('div'), url = h('input', { class: 'grow', placeholder: 'https://…', 'aria-label': T('Adresse à surveiller', 'Address to watch') });
    root.append(h('div', { class: 'intro' }, h('p', {}, T('Glisse un zip ou un dossier sur un site pour le mettre en ligne.', 'Drag a zip or a folder onto a site to publish it.')), button(T('Tout vérifier', 'Check all'), b => act('/api/sites/check', {}, b)), button(T('Créer un site', 'Create a site'), () => createSite(), 'primary big')), list,
      h('div', { class: 'cols' }, section(T('Surveiller un site hébergé ailleurs', 'Watch a site hosted elsewhere'), h('form', { class: 'row', onsubmit: async e => { e.preventDefault(); if (url.value.trim() && await act('/api/sites/add', { url: url.value.trim() })) url.value = ''; } }, url, h('button', { class: 'btn', type: 'submit' }, T('Surveiller', 'Watch')))), section(T('Certificats HTTPS', 'HTTPS certificates'), certs)));
    const cert = x => {
      if (x.certProblem || x.certDays < 0) return status('crit', x.certDays < 0 ? T(`certificat expiré depuis ${-x.certDays} j`, `certificate expired ${-x.certDays} d ago`) : T('certificat ', 'certificate ') + x.certProblem);
      return x.certDays == null ? null : status(x.certDays < 14 ? 'warn' : 'ok', T(`certificat : encore ${x.certDays} jours`, `certificate: ${x.certDays} days left`));
    };
    return {
      every: 8000,
      async update() {
        const d = await api('/api/sites');
        if (list.querySelector('.over')) return;
        fill(list, d.sites.length ? d.sites.map(x => {
          const level = SITE_LEVEL[x.state] ?? 'info', bad = level === 'crit';
          const el = h('article', { class: 'site ' + level },
            h('header', {}, mark(level), h('h2', {}, h('a', { href: x.url, target: '_blank', rel: 'noopener noreferrer', title: T('Ouvrir dans le navigateur', 'Open in the browser') }, x.host)), h('span', { class: 'state' }, siteState(x))),
            h('div', { class: 'site-beats' }, beats(x.history), h('small', {}, x.code ? T(`${x.ms} ms, en ligne ${num(x.uptime, 1)} % du temps vérifié`, `${x.ms} ms, online ${num(x.uptime, 1)}% of checks`) : x.detail || T('première vérification…', 'first check…'))),
            h('div', { class: 'facts' }, cert(x), x.dns && status(x.pointsHere === false ? 'warn' : 'ok', x.pointsHere === false ? T(`le nom mène à ${x.dns}, pas ici`, `the name leads to ${x.dns}, not here`) : T(`le nom mène à ${x.dns}`, `the name leads to ${x.dns}`)), !x.local && status('info', T('hébergé ailleurs', 'hosted elsewhere')), x.docRoot && h('code', {}, x.docRoot)),
            h('footer', { class: 'row' }, button(bad ? T('Pourquoi ?', 'Why?') : T('Vérifier la chaîne', 'Check the chain'), () => whySite(x), bad ? 'primary' : 'quiet order-last'),
              x.local && [button(T('Mettre en ligne…', 'Publish…'), () => deploySite(x)), button(x.versions ? T(`Versions (${x.versions})`, `Versions (${x.versions})`) : 'Versions', () => siteVersions(x)), button(x.maintenance ? T('Rouvrir le site', 'Reopen the site') : T('Maintenance', 'Maintenance'), b => x.maintenance ? act('/api/sites/maintenance', { url: x.url, on: false }, b) : maintenance(x))],
              x.managed && button(T('Retirer', 'Remove'), () => deleteSite(x), 'quiet'), x.manual && button(T('Ne plus surveiller', 'Stop watching'), b => act('/api/sites/remove', { url: x.url }, b), 'quiet')));
          return x.local ? dropZone(el, files => deploySite(x, files)) : el;
        }) : empty(T('Aucun site dans la configuration d’Apache. Crée le premier.', 'No site in the Apache configuration. Create the first one.')));
        fill(certs, d.acme ? h('div', { class: 'row' }, h('p', { class: 'grow' }, T(`${d.acme.kind} est installé sur le serveur.`, `${d.acme.kind} is installed on the server.`)), button(T('Renouveler maintenant', 'Renew now'), b => renewCertificate(d.acme, b)))
          : h('p', { class: 'muted' }, T('Aucun outil de certificat trouvé. Pour du HTTPS gratuit, installe win-acme (win-acme.com) dans C:\\win-acme sur le serveur et suis son assistant : Vigie s’occupera ensuite des renouvellements.', 'No certificate tool found. For free HTTPS, install win-acme (win-acme.com) in C:\\win-acme on the server and follow its wizard: Vigie will then handle renewals.')));
      }
    };
  }
};

/* ---------- Bannir ---------- */
async function banDialog(ip = '') {
  const r = await ask(T('Bannir une adresse', 'Ban an address'), [
    { name: 'ip', label: T('Adresse IP', 'IP address'), value: ip },
    { name: 'hours', label: T('Pendant', 'For'), value: '24', options: [['1', T('1 heure', '1 hour')], ['24', T('24 heures', '24 hours')], ['168', T('7 jours', '7 days')], ['720', T('30 jours', '30 days')], ['', T('toujours', 'ever')]] },
    { name: 'reason', label: T('Raison', 'Reason'), value: T('Bannie à la main', 'Banned by hand') }
  ], T('Bannir', 'Ban'), T('Le pare-feu du serveur refusera tout ce qui vient de cette adresse.', 'The server firewall will refuse everything from this address.'));
  if (r?.ip.trim()) await act('/api/bans', { ip: r.ip.trim(), hours: r.hours ? Number(r.hours) : null, reason: r.reason });
}
const banButton = ip => button(T('Bannir', 'Ban'), () => banDialog(ip), 'small');

/* ---------- Visites ---------- */
Pages.traffic = {
  title: T('Visites', 'Visits'),
  async mount(root) {
    let minutes = 60, filter = state.arg, paused = false, rows = [];
    const total = sounding(T('Requêtes', 'Requests')), visitors = sounding(T('Visiteurs', 'Visitors')), data = sounding(T('Envoyé', 'Sent')), e4 = sounding(T('Pages refusées ou absentes', 'Refused or missing pages')), e5 = sounding(T('Plantages du site', 'Site crashes'));
    const timeline = stackedChart({ series: [
      { name: T('Réussies', 'Successful'), color: 'var(--s1)', get: d => d.ok }, { name: T('Redirigées', 'Redirected'), color: 'var(--s3)', get: d => d.redirect },
      { name: T('Refusées ou absentes (4xx)', 'Refused or missing (4xx)'), color: 'var(--s4)', get: d => d.clientError }, { name: T('Plantages (5xx)', 'Crashes (5xx)'), color: 'var(--crit)', get: d => d.serverError }] });
    const ips = h('div'), paths = h('div'), agents = h('div'), errors = h('div'), live = h('div');
    const drawLive = () => fill(live, table([
      { label: T('Heure', 'Time'), class: 'nowrap', render: e => clock(e.time) }, { label: T('Adresse', 'Address'), class: 'mono nowrap', render: e => e.ip },
      { label: 'Code', render: e => status(e.status >= 500 ? 'crit' : e.status >= 400 ? 'warn' : 'ok', e.status) },
      { label: T('Page demandée', 'Page requested'), class: 'mono break', render: e => [`${e.method} ${e.path}`, e.threat && h('div', {}, status('crit', e.threat))] },
      { label: T('Taille', 'Size'), num: true, render: e => bytes(e.bytes) }, { label: T('Navigateur', 'Browser'), class: 'muted break', render: e => e.agent.slice(0, 80) }, { label: '', class: 'actions', render: e => banButton(e.ip) }
    ], rows.slice(0, 150), { none: filter ? T('Aucune visite ne correspond.', 'No visit matches.') : T('En attente de visites…', 'Waiting for visits…'), rowClass: e => e.threat ? 'threat' : '' }));
    const reload = async () => { rows = await api(`/api/web/access?count=150&filter=${encodeURIComponent(filter)}`); drawLive(); };
    let typing;
    const search = searchBox(T('Filtrer : adresse, page, code, navigateur…', 'Filter: address, page, code, browser…'), v => { filter = v; clearTimeout(typing); typing = setTimeout(reload, 250); });
    search.value = filter;
    const pause = button('Pause', () => { paused = !paused; pause.textContent = paused ? T('Reprendre', 'Resume') : 'Pause'; if (!paused) reload(); });
    const period = h('select', { 'aria-label': T('Période', 'Period'), onchange: e => { minutes = Number(e.target.value); update(); } }, [[15, '15 min'], [60, T('1 heure', '1 hour')], [360, T('6 heures', '6 hours')], [1440, T('24 heures', '24 hours')]].map(([v, l]) => h('option', { value: v }, l)));
    period.value = '60';
    root.append(h('div', { class: 'soundings wide' }, total.el, visitors.el, data.el, e4.el, e5.el), section(T('Requêtes dans le temps', 'Requests over time'), timeline.el, period),
      section(T('En direct', 'Live'), h('div', { class: 'stack' }, h('div', { class: 'row' }, search, pause), live)),
      h('div', { class: 'cols three' }, section(T('Qui visite le plus', 'Top visitors'), ips), section(T('Pages les plus demandées', 'Top pages'), paths), section(T('Navigateurs et robots', 'Browsers and bots'), agents)), section(T('Erreurs d’Apache et de PHP', 'Apache and PHP errors'), errors));
    const ranked = (label, list, isIp) => table([{ label, class: isIp ? 'mono nowrap' : 'break', render: r => r.key || '—' }, { label: T('Requêtes', 'Requests'), num: true, render: r => num(r.count) }, { label: T('Erreurs', 'Errors'), num: true, render: r => num(r.errors) }, ...(isIp ? [{ label: '', class: 'actions', render: r => banButton(r.key) }] : [])], list);
    async function update() {
      const [st, log] = await Promise.all([api('/api/web/stats?minutes=' + minutes), api('/api/web/errors')]);
      total.set(num(st.total)); visitors.set(num(st.visitors), T('adresses différentes', 'distinct addresses')); data.set(bytes(st.bytes)); e4.set(num(st.clientError)); e5.set(num(st.serverError), '', st.serverError ? 90 : 0);
      timeline.set(st.timeline);
      fill(ips, ranked(T('Adresse', 'Address'), st.ips, true));
      fill(paths, ranked(T('Page', 'Page'), st.paths));
      fill(agents, ranked(T('Navigateur', 'Browser'), st.agents));
      fill(errors, log.lines.length ? h('pre', { class: 'tall' }, log.lines.slice(0, 120).map(l => `${dateTime(l.time)}  ${l.message}`).join('\n')) : empty(log.files.length ? T('Aucune erreur récente.', 'No recent errors.') : T('Journal d’Apache introuvable. Vérifie le dossier de XAMPP dans Réglages.', 'Apache log not found. Check the XAMPP folder in Settings.')));
    }
    await reload();
    const redraw = throttle(drawLive, 800);
    return {
      update, every: 5000,
      on: { access(e) {
        if (paused || filter && !`${e.ip} ${e.path} ${e.agent} ${e.status} ${e.threat || ''}`.toLowerCase().includes(filter.toLowerCase())) return;
        rows.unshift(e);
        if (rows.length > 150) rows.pop();
        redraw();
      } }
    };
  }
};

/* ---------- Fichiers ---------- */
const TEXT_EXT = /\.(php|phtml|html?|css|js|mjs|json|txt|md|xml|ini|conf|cfg|htaccess|env|sql|log|yml|yaml|csv|lua|sh|bat|cmd|ps1|twig|vue|ts)$|^\.[\w-]+$/i;
const filesState = { root: null, path: '' };
async function editFile(root, path, onSaved) {
  let content;
  try { content = (await api(`/api/files/text?root=${root}&path=${encodeURIComponent(path)}`)).content; } catch (e) { return toast(e.message, 'crit'); }
  const crlf = content.includes('\r\n'), area = h('textarea', { class: 'editor', spellcheck: 'false', 'aria-label': path }), text = () => crlf ? area.value.replace(/\n/g, '\r\n') : area.value;
  area.value = content;
  area.addEventListener('keydown', e => {
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); area.setRangeText('  ', area.selectionStart, area.selectionEnd, 'end'); }
    if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
  });
  const save = async () => { const t = text(); if (!await act('/api/files/text', { root, path, content: t })) return undefined; content = t; onSaved?.(); return undefined; };
  await dialog(path, area, [
    { label: T('Fermer', 'Close'), value: async () => text() === content || await confirmBox(T('Fermer sans enregistrer ?', 'Close without saving?'), T('Tes changements seront perdus.', 'Your changes will be lost.'), T('Fermer sans enregistrer', 'Close without saving')) ? null : undefined },
    { label: T('Enregistrer (Ctrl S)', 'Save (Ctrl S)'), class: 'primary', value: save }], true);
}
Pages.files = {
  title: T('Fichiers', 'Files'),
  async mount(root) {
    const roots = await api('/api/files/roots');
    if (!roots.length) return void root.append(empty(T('Aucun dossier accessible : XAMPP est introuvable. Indique son dossier dans Réglages.', 'No accessible folder: XAMPP not found. Enter its folder in Settings.')));
    if (!roots.some(r => r.id === filesState.root)) Object.assign(filesState, { root: roots[0].id, path: '' });
    const crumbs = h('div', { class: 'crumbs' }), out = h('div'), progress = h('p', { class: 'muted', role: 'status' });
    const join = name => filesState.path ? `${filesState.path}\\${name}` : name, query = path => `root=${filesState.root}&path=${encodeURIComponent(path)}`, go = path => { filesState.path = path; load(); };
    const select = h('select', { 'aria-label': T('Dossier', 'Folder'), onchange: e => { filesState.root = e.target.value; go(''); } }, roots.map(r => h('option', { value: r.id }, r.label)));
    select.value = filesState.root;
    async function upload(items) {
      let done = 0, failed = 0;
      for (const { file, name } of items) {
        progress.textContent = T(`Envoi ${++done} sur ${items.length} : ${name}`, `Uploading ${done} of ${items.length}: ${name}`);
        try { await send(`/api/files/upload?${query(filesState.path)}&name=${encodeURIComponent(name)}`, file); } catch (e) { failed++; toast(`${name} : ${e.message}`, 'crit'); }
      }
      progress.textContent = '';
      toast(plural(items.length - failed, T('fichier envoyé', 'file uploaded'), T('fichiers envoyés', 'files uploaded')) + (failed ? T(`, ${failed} en échec`, `, ${failed} failed`) : '') + '.', failed ? 'warn' : 'ok');
      load();
    }
    const picker = h('input', { type: 'file', multiple: true, hidden: true, onchange: () => upload([...picker.files].map(f => ({ file: f, name: f.name }))) }), folderPicker = h('input', { type: 'file', webkitdirectory: true, hidden: true, onchange: () => upload([...folderPicker.files].map(f => ({ file: f, name: f.webkitRelativePath }))) });
    async function load() {
      let items;
      try { items = await api('/api/files/list?' + query(filesState.path)); } catch (e) { if (filesState.path) return go(''); return toast(e.message, 'crit'); }
      const parts = filesState.path.split('\\').filter(Boolean);
      fill(crumbs, button(roots.find(r => r.id === filesState.root).label, () => go(''), 'quiet'), parts.map((p, i) => ['/', button(p, () => go(parts.slice(0, i + 1).join('\\')), 'quiet')]));
      fill(out, table([
        { label: T('Nom', 'Name'), class: 'break', render: f => h('button', { type: 'button', class: 'file', onclick: () => open(f) }, icon(f.dir ? 'folder' : 'file'), f.name) }, { label: T('Taille', 'Size'), num: true, render: f => f.dir ? '—' : bytes(f.size) }, { label: T('Modifié', 'Modified'), class: 'nowrap', render: f => dateTime(f.modified) },
        { label: '', class: 'actions', render: f => [h('a', { class: 'btn small', href: `/api/files/download?${query(join(f.name))}`, download: f.dir ? f.name + '.zip' : f.name }, T('Télécharger', 'Download')),
          /\.zip$/i.test(f.name) && !f.dir && button(T('Extraire', 'Extract'), async b => { if (await confirmBox(T('Extraire cette archive ?', 'Extract this archive?'), T('Les fichiers du même nom sont remplacés, une copie est gardée.', 'Files with the same name are replaced, a copy is kept.'), T('Extraire', 'Extract'), false) && await act('/api/files/extract', { root: filesState.root, path: join(f.name) }, b)) load(); }, 'small'),
          button(T('Renommer', 'Rename'), async () => { const r = await ask(T('Renommer', 'Rename'), [{ name: 'name', label: T('Nouveau nom', 'New name'), value: f.name }], T('Renommer', 'Rename')); if (r?.name && await act('/api/files/rename', { root: filesState.root, path: join(f.name), name: r.name })) load(); }, 'small'),
          button(T('Supprimer', 'Delete'), async b => { if (await confirmBox(T(`Supprimer « ${f.name} » ?`, `Delete "${f.name}"?`), T('Il reste 30 jours dans la corbeille de Vigie.', 'It stays 30 days in Vigie’s trash.'), T('Supprimer', 'Delete')) && await act('/api/files/delete', { root: filesState.root, path: join(f.name) }, b)) load(); }, 'small quiet')] }
      ], items, { none: T('Ce dossier est vide. Glisse des fichiers ici.', 'This folder is empty. Drag files here.') }));
    }
    function open(f) {
      if (f.dir) go(join(f.name));
      else if (TEXT_EXT.test(f.name) && f.size <= 2e6) editFile(filesState.root, join(f.name), load);
      else location.href = `/api/files/download?${query(join(f.name))}`;
    }
    async function trash() {
      const items = await api('/api/files/trash').catch(e => { toast(e.message, 'crit'); return null; });
      if (items) await dialog(T('Corbeille', 'Trash'), table([{ label: T('Nom', 'Name'), class: 'break', render: t => [t.name, h('div', { class: 'muted mono' }, t.original)] }, { label: T('Supprimé', 'Deleted'), class: 'nowrap', render: t => dateTime(t.deleted) }, { label: '', class: 'actions', render: t => button(T('Remettre', 'Restore'), async b => { if (await act('/api/files/restore', { id: t.id }, b)) { b.closest('tr').remove(); load(); } }, 'small') }], items, { none: T('La corbeille est vide.', 'The trash is empty.') }), [CLOSE], true);
    }
    const make = (title, label, run) => async () => { const r = await ask(title, [{ name: 'name', label }], T('Créer', 'Create')); if (r?.name) run(r.name); };
    root.append(dropZone(h('section', { class: 'sec files' }, h('div', { class: 'row' }, select, button(T('Envoyer des fichiers', 'Upload files'), () => picker.click(), 'primary'), button(T('Envoyer un dossier', 'Upload a folder'), () => folderPicker.click()),
      button(T('Nouveau dossier', 'New folder'), make(T('Nouveau dossier', 'New folder'), T('Nom', 'Name'), async n => await act('/api/files/mkdir', { root: filesState.root, path: join(n) }) && load())),
      button(T('Nouveau fichier', 'New file'), make(T('Nouveau fichier', 'New file'), T('Nom, avec son extension', 'Name, with its extension'), async n => { if (await act('/api/files/text', { root: filesState.root, path: join(n), content: '' })) { await load(); editFile(filesState.root, join(n), load); } })), button(T('Corbeille', 'Trash'), trash, 'quiet'), picker, folderPicker), crumbs, progress, out), upload));
    await load();
  }
};
