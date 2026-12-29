'use strict';

/* ---------- Langue : suit Windows, sauf choix dans les réglages ---------- */
const langPref = () => { const v = localStorage.getItem('vigie-lang'); return v === 'fr' || v === 'en' ? v : 'auto'; };
const FR = langPref() === 'auto' ? /^fr/i.test(navigator.language) : langPref() === 'fr';
const LOCALE = FR ? 'fr-FR' : 'en-GB';
const T = (fr, en) => FR ? fr : en;
document.documentElement.lang = FR ? 'fr' : 'en';

/* ---------- DOM : les textes du serveur passent toujours par textContent ---------- */
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'hidden') el[k] = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...nodes(children));
  return el;
}
const nodes = list => list.flat(Infinity).filter(c => c != null && c !== false && c !== '').map(c => c instanceof Node ? c : document.createTextNode(String(c)));
const SVG = 'http://www.w3.org/2000/svg';
function s(tag, attrs, ...children) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
  el.append(...nodes(children));
  return el;
}
const $ = sel => document.querySelector(sel);
const fill = (el, ...children) => el.replaceChildren(...nodes(children));

/* ---------- Palettes : les trois éclairages des cartes marines électroniques ---------- */
const THEMES = [
  ['auto', T('Comme Windows', 'Like Windows'), T('Jour ou nuit selon ton PC', 'Day or night, like your PC')],
  ['heure', T("Selon l'heure", 'By the clock'), T('Jour, crépuscule, puis nuit', 'Day, dusk, then night')],
  ['jour', T('Jour', 'Day'), T('La carte papier', 'The paper chart')],
  ['crepuscule', T('Crépuscule', 'Dusk'), T('Contraste doux', 'Soft contrast')],
  ['nuit', T('Nuit', 'Night'), T("Pour les yeux dans le noir", 'For eyes in the dark')]
];
const darkMedia = matchMedia('(prefers-color-scheme: dark)');
const OLD_THEMES = { clair: 'jour', light: 'jour', sombre: 'nuit', dark: 'nuit', graphite: 'nuit', marine: 'crepuscule', navy: 'crepuscule' };
const themePref = () => {
  const saved = localStorage.getItem('vigie-theme'), id = OLD_THEMES[saved] ?? saved;
  return THEMES.some(t => t[0] === id) ? id : 'auto';
};
function themeNow(pref = themePref()) {
  if (pref === 'auto') return darkMedia.matches ? 'nuit' : 'jour';
  if (pref !== 'heure') return pref;
  const t = new Date().getHours();
  return t >= 8 && t < 18 ? 'jour' : t >= 6 && t < 21 ? 'crepuscule' : 'nuit';
}
const desktop = window.chrome?.webview ?? null; // présent dans l'app Windows
function applyTheme() {
  const id = themeNow();
  document.documentElement.dataset.theme = id;
  const css = getComputedStyle(document.documentElement), color = n => css.getPropertyValue(n).trim();
  $('meta[name="theme-color"]')?.setAttribute('content', color('--land'));
  desktop?.postMessage({ type: 'theme', dark: id === 'jour' ? 'no' : 'yes', back: color('--land'), ink: color('--ink') });
}
const setTheme = pref => { localStorage.setItem('vigie-theme', pref); applyTheme(); };
darkMedia.addEventListener('change', applyTheme);
setInterval(() => themePref() === 'heure' && document.documentElement.dataset.theme !== themeNow() && applyTheme(), 60000);
applyTheme();

function themePicker() {
  const tiles = [];
  const mark = () => tiles.forEach(([id, el]) => el.setAttribute('aria-pressed', String(id === themePref())));
  const mini = id => h('span', { class: 'mini', 'data-theme': id }, h('i'), h('b'));
  const el = h('div', { class: 'themes', role: 'group', 'aria-label': T('Apparence', 'Appearance') }, THEMES.map(([id, name, note]) => {
    const tile = h('button', { type: 'button', class: 'theme', onclick: () => { setTheme(id); mark(); } },
      h('span', { class: 'minis' }, (id === 'auto' ? ['jour', 'nuit'] : id === 'heure' ? ['jour', 'crepuscule', 'nuit'] : [id]).map(mini)), h('b', {}, name), h('small', {}, note));
    tiles.push([id, tile]);
    return tile;
  }));
  mark();
  return el;
}

/* ---------- Formats ---------- */
const UNITS = FR ? ['o', 'Ko', 'Mo', 'Go', 'To'] : ['B', 'KB', 'MB', 'GB', 'TB'];
const num = (n, digits = 0) => Number(n).toLocaleString(LOCALE, { maximumFractionDigits: digits });
const bytes = n => {
  if (!n) return '0 ' + UNITS[0];
  const i = Math.min(UNITS.length - 1, Math.floor(Math.log(n) / Math.log(1024))), v = n / 1024 ** i;
  return `${num(v, v >= 100 || i === 0 ? 0 : 1)} ${UNITS[i]}`;
};
const rate = n => bytes(n) + '/s';
const percent = n => num(Math.round(n)) + (FR ? ' %' : '%');
const clock = t => new Date(t).toLocaleTimeString(LOCALE);
const hm = t => new Date(t).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
const day = t => new Date(t).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
const dateTime = t => {
  if (!t) return '—';
  const d = new Date(t), today = new Date().toDateString() === d.toDateString();
  return today ? clock(t) : d.toLocaleString(LOCALE, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};
const duration = sec => {
  if (sec < 60) return `${Math.floor(sec)} s`;
  const d = Math.floor(sec / 86400), hh = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
  return d ? `${d} ${T('j', 'd')} ${hh} h` : hh ? `${hh} h ${m} min` : `${m} min`;
};
const ago = t => !t ? '—' : Date.now() - t < 5000 ? T("à l'instant", 'just now') : T('il y a ' + duration((Date.now() - t) / 1000), duration((Date.now() - t) / 1000) + ' ago');
const plural = (n, one, many) => `${num(n)} ${n >= 2 || (!FR && n === 0) ? many : one}`;
const hostOf = url => url.replace(/^https?:\/\//, '').replace(/\/$/, '');
const throttle = (fn, ms) => { let waiting = false; return () => { if (waiting) return; waiting = true; setTimeout(() => { waiting = false; fn(); }, ms); }; };

/* ---------- Serveur ---------- */
class ApiError extends Error { constructor(message, status, data) { super(message); this.status = status; this.data = data; } }
async function api(path, body, options = {}) {
  const init = { headers: { 'X-Vigie': '1', 'X-Vigie-Lang': FR ? 'fr' : 'en' }, credentials: 'same-origin' };
  if (body !== undefined) Object.assign(init, { method: 'POST', body: JSON.stringify(body) }), init.headers['Content-Type'] = 'application/json';
  let response;
  try { response = await fetch(path, { ...init, ...options, headers: { ...init.headers, ...options.headers } }); }
  catch { throw new ApiError(T('Le serveur ne répond pas.', 'The server is not answering.'), 0); }
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* réponse sans JSON */ }
  if (response.status === 401 && path !== '/api/login') { showLogin(); throw new ApiError(T('Session expirée.', 'Session expired.'), 401); }
  if (!response.ok) throw new ApiError(data?.error || T(`Erreur ${response.status}`, `Error ${response.status}`), response.status, data);
  return data;
}

/** Envoi d'un gros fichier avec progression. */
function send(path, blob, headers = {}, progress = () => { }) {
  return new Promise((ok, ko) => {
    const x = new XMLHttpRequest();
    x.open('POST', path);
    for (const [k, v] of Object.entries({ 'X-Vigie': '1', 'X-Vigie-Lang': FR ? 'fr' : 'en', 'Content-Type': 'application/octet-stream', ...headers })) x.setRequestHeader(k, v);
    x.upload.onprogress = e => e.lengthComputable && progress(e.loaded / e.total);
    x.onerror = () => ko(new ApiError(T("L'envoi a été interrompu.", 'The upload was interrupted.'), 0));
    x.onload = () => {
      let data = null;
      try { data = JSON.parse(x.responseText); } catch { /* vide */ }
      if (x.status === 401) showLogin();
      x.status < 300 ? ok(data ?? {}) : ko(new ApiError(data?.error || T(`Erreur ${x.status}`, `Error ${x.status}`), x.status));
    };
    x.send(blob);
  });
}

function toast(message, level = 'ok') {
  const el = h('div', { class: 'toast', 'data-level': level }, mark(level), h('div', {}, message));
  $('#toasts').append(el);
  setTimeout(() => el.remove(), level === 'crit' ? 12000 : 6000);
  el.addEventListener('click', () => el.remove());
}

/** Lance une action et montre son résultat. */
async function act(path, body, button) {
  if (button) { button.disabled = true; button.classList.add('busy'); }
  try {
    const data = await api(path, body ?? {});
    if (data?.message) toast(data.message);
    refresh();
    return data ?? {};
  } catch (e) {
    if (e.status !== 401) toast(e.message, 'crit');
    return null;
  } finally {
    if (button) { button.disabled = false; button.classList.remove('busy'); }
  }
}

/* ---------- Fenêtres ---------- */
function dialog(title, content, buttons, wide) {
  return new Promise(resolve => {
    const el = h('dialog', { class: wide ? 'wide' : '', 'aria-label': title });
    const close = value => { el.close(); el.remove(); resolve(value); };
    async function run(b) {
      const value = b.value ? await b.value() : true;
      if (value !== undefined) close(value);
    }
    el.append(h('form', { onsubmit: e => { e.preventDefault(); const main = buttons.find(b => b.main); if (main) run(main); } },
      h('h2', {}, title), h('div', { class: 'dialog-body stack' }, content),
      h('div', { class: 'dialog-buttons' }, buttons.map(b => h('button', { type: b.main ? 'submit' : 'button', class: 'btn ' + (b.class || ''), onclick: b.main ? null : () => run(b) }, b.label)))));
    // Échap passe par le bouton de retour : un éditeur peut ainsi prévenir avant de perdre des changements.
    el.addEventListener('cancel', e => { e.preventDefault(); const back = buttons.find(b => !b.main); back ? run(back) : close(null); });
    document.body.append(el);
    el.showModal();
  });
}
const CANCEL = { label: T('Annuler', 'Cancel'), value: () => null };
const CLOSE = { label: T('Fermer', 'Close'), main: true };
const confirmBox = (title, text, label, danger = true) => dialog(title, h('p', {}, text), [CANCEL, { label, class: danger ? 'danger' : 'primary', main: true }]);

/** fields : [{name, label, type, value, placeholder, options, hint, check}] ; renvoie un objet, ou null. */
function ask(title, fields, label, text = '') {
  const inputs = {};
  const content = [text && h('p', {}, text), fields.map(f => {
    if (f.check) {
      const box = inputs[f.name] = h('input', { type: 'checkbox', checked: f.value });
      return h('label', { class: 'check' }, box, h('span', {}, f.label, f.hint && h('small', {}, f.hint)));
    }
    const input = inputs[f.name] = f.options ? h('select', {}, f.options.map(([v, l]) => h('option', { value: v }, l)))
      : h(f.type === 'area' ? 'textarea' : 'input', { type: f.type === 'area' ? null : f.type || 'text', rows: f.type === 'area' ? 3 : null, placeholder: f.placeholder, spellcheck: 'false', autocomplete: f.type === 'password' ? 'current-password' : 'off' });
    if (f.value != null) input.value = f.value;
    return h('label', {}, f.label, input, f.hint && h('small', {}, f.hint));
  })];
  return dialog(title, content, [CANCEL, { label, class: 'primary', main: true, value: () => Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, v.type === 'checkbox' ? v.checked : v.value])) }]);
}
const askPassword = (title, text, label = T('Confirmer', 'Confirm')) =>
  ask(title, [{ name: 'password', label: T('Mot de passe', 'Password'), type: 'password' }], label, text).then(r => r?.password || null);

/* ---------- Signes : une forme par état, jamais la couleur seule ---------- */
const LEVEL = { critical: 'crit', warning: 'warn', info: 'info', ok: 'ok', error: 'crit' };
function mark(level) {
  const el = s('svg', { class: 'mark ' + level, viewBox: '0 0 16 16', 'aria-hidden': 'true' });
  el.append(level === 'crit' ? s('path', { d: 'M8 .8 15.2 8 8 15.2 .8 8z' }) : level === 'warn' ? s('path', { d: 'M8 1.5 15.2 14.5H.8z' })
    : level === 'info' ? s('circle', { cx: 8, cy: 8, r: 5.2, class: 'hollow' }) : s('circle', { cx: 8, cy: 8, r: 6 }));
  return el;
}
const status = (level, text) => h('span', { class: 'status ' + level }, mark(level), h('span', {}, text));

/* ---------- Pièces ---------- */
const button = (label, onclick, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', onclick: e => onclick(e.currentTarget) }, label);
const link = (label, href, cls = '') => h('a', { class: 'btn ' + cls, href }, label);
const section = (title, body, ...actions) => h('section', { class: 'sec' }, title || actions.length ? h('div', { class: 'sec-head' }, title && h('h2', {}, title), h('div', { class: 'row' }, actions)) : null, body);
const empty = text => h('p', { class: 'empty' }, text);
const field = (label, el, hint) => h('label', {}, label, el, hint && h('small', {}, hint));
const check = (value, label, hint) => { const box = h('input', { type: 'checkbox', checked: value }); return { box, el: h('label', { class: 'check' }, box, h('span', {}, label, hint && h('small', {}, hint))) }; };
const searchBox = (placeholder, onInput) => { const el = h('input', { type: 'search', class: 'grow', placeholder, 'aria-label': placeholder, spellcheck: 'false', oninput: () => onInput(el.value.trim().toLowerCase()) }); return el; };

function table(columns, rows, { none = T('Rien ici.', 'Nothing here.'), rowClass } = {}) {
  if (!rows.length) return empty(none);
  return h('div', { class: 'table-wrap' }, h('table', {},
    h('thead', {}, h('tr', {}, columns.map(c => h('th', { class: c.num ? 'num' : null, 'aria-sort': c.sorted ? 'descending' : null }, c.sort ? h('button', { type: 'button', onclick: c.sort }, c.label) : c.label)))),
    h('tbody', {}, rows.map(r => h('tr', { class: rowClass?.(r) }, columns.map(c => h('td', { class: [c.num && 'num', c.class].filter(Boolean).join(' ') || null }, c.render(r))))))));
}

/** Jauge graduée, comme le cadre d'une carte marine. */
function gauge(value, level) {
  const bar = h('i');
  bar.style.width = Math.min(100, Math.max(0, value)) + '%';
  return h('div', { class: 'gauge ' + (level ?? (value >= 95 ? 'crit' : value >= 85 ? 'warn' : '')) }, bar);
}

/** Une mesure en grand, avec sa courbe. */
function sounding(label, href) {
  const value = h('strong', {}, '—'), sub = h('small'), spark = s('svg', { class: 'spark', viewBox: '0 0 120 30', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const el = h(href ? 'a' : 'div', { class: 'sounding', href }, h('span', {}, label), value, spark, sub);
  return {
    el,
    set(v, note = '', p = null) { value.textContent = v; sub.textContent = note; el.dataset.level = p == null ? '' : p >= 90 ? 'crit' : p >= 75 ? 'warn' : ''; },
    trend(values, top) {
      if (values.length < 2) return;
      const step = Math.max(1, Math.ceil(values.length / 60)), pts = [];
      for (let i = 0; i < values.length; i += step) { const part = values.slice(i, i + step); pts.push(part.reduce((a, b) => a + b, 0) / part.length); }
      const max = top ?? Math.max(...pts, 1e-6), xy = pts.map((v, i) => `${(120 * i / (pts.length - 1)).toFixed(1)},${(29 - 27 * Math.min(1, v / max)).toFixed(1)}`).join(' ');
      spark.replaceChildren(s('polygon', { points: `0,30 ${xy} 120,30` }), s('polyline', { points: xy }));
    }
  };
}

/* ---------- Graphiques ---------- */
function tooltip(x, y, content) {
  const tip = $('#tooltip');
  if (!content) { tip.hidden = true; return; }
  fill(tip, content);
  tip.hidden = false;
  const r = tip.getBoundingClientRect();
  tip.style.left = Math.max(8, x + 16 + r.width > innerWidth - 8 ? x - r.width - 16 : x + 16) + 'px';
  tip.style.top = Math.max(8, Math.min(y - r.height / 2, innerHeight - r.height - 8)) + 'px';
}
function niceScale(max, bytesScale) {
  let unit = 1;
  while (bytesScale && max / unit >= 1024) unit *= 1024;
  const raw = max / unit / 4, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p, step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p * unit;
  return { step, top: step * Math.ceil(max / step - 1e-9) };
}
const swatch = x => { const i = h('i', { class: 'swatch' }); i.style.background = x.color; return i; };

/** Courbes sur un seul axe. series : [{name, color, get}] */
function lineChart({ series, max, format, height = 190, byteScale }) {
  const values = series.map(() => h('b', {}, '—'));
  const svg = s('svg', { height, role: 'img', 'aria-label': series.map(x => x.name).join(', ') }), box = h('div', { class: 'chart' }, svg);
  let data = [], hover = null;
  const pad = { l: 62, r: 6, t: 8, b: 22 };
  function draw() {
    const w = box.clientWidth || 500;
    svg.setAttribute('viewBox', `0 0 ${w} ${height}`);
    svg.replaceChildren();
    if (data.length < 2) { svg.append(s('text', { x: w / 2, y: height / 2, 'text-anchor': 'middle' }, T('Premières mesures…', 'First measurements…'))); return; }
    const { step, top } = max != null ? { step: max / 4, top: max } : niceScale(Math.max(...data.flatMap(d => series.map(x => x.get(d))), byteScale ? 10240 : 1), byteScale);
    const t0 = data[0].t, t1 = data[data.length - 1].t;
    const X = t => pad.l + (w - pad.l - pad.r) * (t - t0) / Math.max(1, t1 - t0), Y = v => pad.t + (height - pad.t - pad.b) * (1 - Math.min(v, top) / top);
    for (let i = 0, n = Math.round(top / step); i <= n; i++) {
      const y = Math.round(Y(i * step)) + .5;
      svg.append(s('line', { x1: pad.l, x2: w - pad.r, y1: y, y2: y, class: i ? 'grid' : 'axis' }), s('text', { x: pad.l - 8, y: y + 4, 'text-anchor': 'end' }, format(i * step)));
    }
    const ticks = Math.max(2, Math.min(7, Math.floor((w - pad.l) / 110)));
    for (let i = 0; i < ticks; i++) {
      const t = t0 + (t1 - t0) * i / (ticks - 1);
      svg.append(s('text', { x: X(t), y: height - 4, 'text-anchor': i === 0 ? 'start' : i === ticks - 1 ? 'end' : 'middle' }, t1 - t0 < ticks * 60000 ? clock(t) : hm(t)));
    }
    series.forEach((x, i) => {
      const pts = data.map(d => `${X(d.t).toFixed(1)},${Y(x.get(d)).toFixed(1)}`).join(' ');
      if (!i) svg.append(s('polygon', { points: `${pad.l},${Y(0)} ${pts} ${w - pad.r},${Y(0)}`, fill: x.color, opacity: .12 }));
      svg.append(s('polyline', { points: pts, fill: 'none', stroke: x.color, 'stroke-width': 1.8, 'stroke-linejoin': 'round' }));
    });
    if (!hover) return;
    const rect = svg.getBoundingClientRect(), px = (hover.x - rect.left) * w / rect.width;
    let best = data[0];
    for (const d of data) if (Math.abs(X(d.t) - px) < Math.abs(X(best.t) - px)) best = d;
    svg.append(s('line', { x1: X(best.t), x2: X(best.t), y1: pad.t, y2: height - pad.b, class: 'cursor' }));
    for (const x of series) svg.append(s('circle', { cx: X(best.t), cy: Y(x.get(best)), r: 4, fill: 'var(--sea)', stroke: x.color, 'stroke-width': 2 }));
    tooltip(hover.x, hover.y, [h('div', { class: 'muted' }, clock(best.t)), series.map(x => h('div', {}, swatch(x), h('b', {}, format(x.get(best))), ' ', x.name))]);
  }
  svg.addEventListener('pointermove', e => { hover = { x: e.clientX, y: e.clientY }; draw(); });
  svg.addEventListener('pointerleave', () => { hover = null; tooltip(); draw(); });
  new ResizeObserver(draw).observe(box);
  return {
    el: h('div', {}, h('div', { class: 'legend' }, series.map((x, i) => h('span', {}, swatch(x), x.name, ' ', values[i]))), box),
    set(rows) { data = rows; const last = rows[rows.length - 1]; if (last) series.forEach((x, i) => { values[i].textContent = format(x.get(last)); }); draw(); }
  };
}

/** Barres empilées (requêtes par tranche de temps). */
function stackedChart({ series, height = 180 }) {
  const svg = s('svg', { height, role: 'img', 'aria-label': series.map(x => x.name).join(', ') }), box = h('div', { class: 'chart' }, svg);
  let data = [];
  function draw() {
    const w = box.clientWidth || 500, l = 44, r = 4, t = 8, b = 22;
    svg.setAttribute('viewBox', `0 0 ${w} ${height}`);
    svg.replaceChildren();
    if (!data.length) return;
    const { step, top } = niceScale(Math.max(4, ...data.map(d => series.reduce((n, x) => n + x.get(d), 0)))), Y = v => t + (height - t - b) * (1 - v / top);
    for (let i = 0, n = Math.round(top / step); i <= n; i++) {
      const y = Math.round(Y(i * step)) + .5;
      svg.append(s('line', { x1: l, x2: w - r, y1: y, y2: y, class: i ? 'grid' : 'axis' }), s('text', { x: l - 8, y: y + 4, 'text-anchor': 'end' }, num(i * step)));
    }
    const slot = (w - l - r) / data.length, width = Math.max(1, Math.min(26, slot - 2));
    data.forEach((d, i) => {
      let base = 0;
      for (const x of series) {
        const v = x.get(d);
        if (v <= 0) continue;
        const y = Y(base + v);
        svg.append(s('rect', { x: l + i * slot + (slot - width) / 2, y, width, height: Math.max(1, Y(base) - y - (base ? 1 : 0)), fill: x.color }));
        base += v;
      }
      const hit = s('rect', { x: l + i * slot, y: t, width: slot, height: height - t - b, fill: 'transparent' });
      hit.addEventListener('pointermove', e => tooltip(e.clientX, e.clientY, [h('div', { class: 'muted' }, hm(d.t)), series.map(x => h('div', {}, swatch(x), h('b', {}, num(x.get(d))), ' ', x.name))]));
      hit.addEventListener('pointerleave', () => tooltip());
      svg.append(hit);
    });
    [[0, 'start', l], [data.length - 1, 'end', w - r]].forEach(([i, a, x]) => svg.append(s('text', { x, y: height - 4, 'text-anchor': a }, hm(data[i].t))));
  }
  new ResizeObserver(draw).observe(box);
  return { el: h('div', {}, h('div', { class: 'legend' }, series.map(x => h('span', {}, swatch(x), x.name))), box), set(rows) { data = rows; draw(); } };
}

/** Deux heures de vérifications d'un site : la hauteur est le temps de réponse, le rouge une panne. */
function beats(values) {
  const w = 240, n = 60, last = values.slice(-n), top = Math.max(60, ...last), step = w / n;
  return s('svg', { class: 'beats', viewBox: `0 0 ${w} 30`, preserveAspectRatio: 'none', role: 'img', 'aria-label': T('Dernières vérifications', 'Latest checks') },
    Array.from({ length: n - last.length }, (_, i) => s('rect', { x: i * step, y: 28, width: step - 1.2, height: 2, class: 'none' })),
    last.map((v, i) => { const y = v < 0 ? 30 : Math.max(3, v / top * 28); return s('rect', { x: (n - last.length + i) * step, y: 30 - y, width: step - 1.2, height: y, class: v < 0 ? 'down' : 'up' }); }));
}

const ICONS = {
  home: 'M3 14h18M12 14V9M8 5h8l-4 5zM5 18h14', orders: 'M5 4h14v16H5zM8 9h8M8 13h8M8 17h4', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  archive: 'M4 8h16v12H4zM3 4h18v4H3zM10 12h4', cpu: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  net: 'M12 4v5M6 20v-5h12v5M12 9v6M9 4h6v5H9z', list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6',
  folder: 'M3 6h6l2 2h10v11H3z', file: 'M6 3h8l4 4v14H6zM14 3v4h4', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M20 20l-4-4', monitor: 'M3 5h18v11H3zM8 20h8M12 16v4',
  logout: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9', theme: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 3v18', zap: 'M13 3 5 14h6l-1 7 8-11h-6z', remove: 'M6 6l12 12M18 6 6 18', hide: 'M4 4l16 16M10 6.2A9.5 9.5 0 0 1 21 12a11 11 0 0 1-2.5 3.3M6.5 7.8A11 11 0 0 0 3 12c2 3.700 5.3 6 9 6 1.4 0 2.7-.3 3.9-.9M10 10.1a2.8 2.8 0 0 0 3.9 3.9', back: 'M4 9h11a5 5 0 0 1 0 10h-3M8 5 4 9l4 4', ban: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M5.6 5.6l12.8 12.8'
};
const icon = name => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'ico' }, s('path', { d: ICONS[name] || ICONS.zap }));
const iconButton = (name, label, onclick) => h('button', { class: 'icon-btn', type: 'button', title: label, 'aria-label': label, onclick: e => onclick(e.currentTarget) }, icon(name));
/** Le logo, tel quel. Seule la lampe change de couleur quand quelque chose ne va pas. */
const logo = attrs => s('svg', { viewBox: '0 0 64 64', class: 'logo', 'aria-hidden': 'true', ...attrs },
  s('rect', { width: 64, height: 64, rx: 14, fill: '#0067c0' }), s('path', { d: 'M15 23H23L32 38.9L41 23H49L32 53Z', fill: '#fff' }), s('circle', { class: 'lamp', cx: 32, cy: 13, r: 4.4 }));
