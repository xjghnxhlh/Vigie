'use strict';

/* ---------- Outils DOM : le texte venant du serveur passe toujours par textContent ---------- */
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
  el.append(...children.flat(Infinity).filter(c => c != null && c !== false).map(c => c instanceof Node ? c : document.createTextNode(String(c))));
  return el;
}
const SVG = 'http://www.w3.org/2000/svg';
function s(tag, attrs, ...children) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
  el.append(...children);
  return el;
}
const $ = sel => document.querySelector(sel);
const fill = (el, ...children) => el.replaceChildren(...children.flat(Infinity).filter(c => c != null && c !== false));

/* ---------- Thèmes ---------- */
const THEMES = [
  ['auto', () => t('theme.auto'), () => t('theme.autoDesc')],
  ['clair', () => t('theme.light'), () => t('theme.lightDesc')],
  ['sombre', () => t('theme.dark'), () => t('theme.darkDesc')],
  ['graphite', () => t('theme.graphite'), () => t('theme.graphiteDesc')],
  ['marine', () => t('theme.navy'), () => t('theme.navyDesc')]
];
const darkMedia = window.matchMedia('(prefers-color-scheme: dark)');
const themePref = () => { const v = localStorage.getItem('vigie-theme'); return THEMES.some(t => t[0] === v) ? v : 'clair'; };
function applyTheme() {
  const pref = themePref();
  document.documentElement.dataset.theme = pref === 'auto' ? (darkMedia.matches ? 'sombre' : 'clair') : pref;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--nav-bg').trim());
}
function setTheme(pref) { localStorage.setItem('vigie-theme', pref); applyTheme(); }
darkMedia.addEventListener('change', applyTheme);
applyTheme();

/** Grille d'aperçus : un clic applique le thème. */
function themePicker() {
  const tiles = [];
  const mark = () => tiles.forEach(([id, el]) => el.setAttribute('aria-pressed', String(id === themePref())));
  const mini = id => h('div', { class: 'pv', 'data-theme': id }, h('div', { class: 'pn' }), h('div', { class: 'pm' }, h('i'), h('i', { class: 'a' })));
  const grid = h('div', { class: 'themes', role: 'group', 'aria-label': t('nav.appearance') }, THEMES.map(([id, name, note]) => {
    const el = h('button', { type: 'button', class: 'theme-tile', onclick: () => { setTheme(id); mark(); } },
      id === 'auto' ? h('div', { class: 'pv auto' }, mini('clair'), mini('sombre')) : mini(id),
      h('div', {}, h('b', {}, name()), h('small', {}, note())));
    tiles.push([id, el]);
    return el;
  }));
  mark();
  return grid;
}
const openThemes = () => dialog(t('nav.appearance'), h('div', { class: 'stack' },
  h('p', { class: 'muted' }, t('theme.desc')), themePicker()), [{ label: t('common.close'), main: true }]);

/* ---------- Formats ---------- */
const bytes = n => {
  if (!n) return '0 o';
  const u = ['o', 'Ko', 'Mo', 'Go', 'To'];
  const i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  const v = n / 1024 ** i;
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1).replace('.', ',')} ${u[i]}`;
};
const rate = n => bytes(n) + '/s';
const clock = t => new Date(t).toLocaleTimeString(LOCALE);
const dateTime = t => t ? new Date(t).toLocaleString(LOCALE, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';
const duration = sec => {
  if (sec < 60) return `${Math.floor(sec)} s`;
  const d = Math.floor(sec / 86400), hh = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
  return d ? `${d} j ${hh} h` : hh ? `${hh} h ${m} min` : `${m} min`;
};
const ago = t => t ? `il y a ${duration((Date.now() - t) / 1000)}` : '—';

/* ---------- Serveur ---------- */
class ApiError extends Error {
  constructor(message, status, data) { super(message); this.status = status; this.data = data; }
}
async function api(path, body, options = {}) {
  const init = { headers: { 'X-Vigie': '1' }, credentials: 'same-origin' };
  if (body !== undefined) {
    init.method = 'POST';
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const response = await fetch(path, { ...init, ...options, headers: { ...init.headers, ...options.headers } });
  if (response.ok) state.lastOk = Date.now();
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (response.status === 401 && path !== '/api/login') { showLogin(); throw new ApiError('Session expirée.', 401); }
  if (!response.ok) throw new ApiError(data?.error || `Erreur ${response.status}`, response.status, data);
  return data;
}

function toast(message, kind = '') {
  const el = h('div', { class: 'toast ' + kind },
    h('span', { class: 'ti' }, icon(kind ? 'alert' : 'okc')), h('div', { class: 'tt' }, message));
  $('#toasts').append(el);
  const life = kind === 'error-toast' ? 11000 : 5000;
  setTimeout(() => el.classList.add('bye'), life - 300);
  setTimeout(() => el.remove(), life);
}

/** Exécute une action et affiche le résultat. */
async function act(path, body, button) {
  if (button) button.disabled = true;
  try {
    const data = await api(path, body ?? {});
    if (data?.message) toast(data.message);
    refresh();
    return data ?? {};
  } catch (e) {
    toast(e.message, 'error-toast');
    return null;
  } finally {
    if (button) button.disabled = false;
  }
}

/* ---------- Fenêtres de dialogue ---------- */
function dialog(title, content, buttons, wide) {
  return new Promise(resolve => {
    const el = h('dialog', { class: wide ? 'wide' : '' });
    const close = value => { el.close(); el.remove(); resolve(value); };
    const form = h('form', {
      class: 'stack',
      onsubmit: e => { e.preventDefault(); const main = buttons.find(b => b.main); if (main) run(main); }
    });
    async function run(b) {
      const value = b.value ? await b.value() : true;
      if (value !== undefined) close(value);
    }
    fill(form, h('h2', {}, title), content,
      h('div', { class: 'buttons' }, buttons.map(b => h('button', {
        type: b.main ? 'submit' : 'button', class: `btn ${b.class || ''}`,
        onclick: b.main ? null : () => run(b)
      }, b.label))));
    el.append(form);
    // Échap passe par le bouton « Annuler / Fermer » : l'éditeur peut ainsi prévenir avant de perdre des modifications.
    el.addEventListener('cancel', e => { e.preventDefault(); const back = buttons.find(b => !b.main); back ? run(back) : close(null); });
    document.body.append(el);
    el.showModal();
  });
}

const confirmBox = (title, text, label = t('common.confirm'), danger = true) =>
  dialog(title, h('p', {}, text), [
    { label: t('common.cancel'), value: () => null },
    { label, class: danger ? 'danger' : 'primary', main: true }
  ]);

/** fields : [{name,label,type,value,placeholder,options}] ; renvoie un objet ou null. */
function ask(title, fields, label = 'Valider', text = '') {
  const inputs = {};
  const content = h('div', { class: 'stack' }, text && h('p', { class: 'muted' }, text), fields.map(f => {
    const input = f.options
      ? h('select', {}, f.options.map(([v, l]) => h('option', { value: v }, l)))
      : h('input', { type: f.type || 'text', placeholder: f.placeholder, autocomplete: f.type === 'password' ? 'current-password' : 'off' });
    if (f.value != null) input.value = f.value;
    inputs[f.name] = input;
    return h('label', {}, f.label, input);
  }));
  return dialog(title, content, [
    { label: t('common.cancel'), value: () => null },
    { label, class: 'primary', main: true, value: () => Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, v.value])) }
  ]);
}

const askPassword = (title, text) =>
  ask(title, [{ name: 'password', label: t('login.password'), type: 'password' }], t('common.confirm'), text).then(r => r?.password || null);

/* ---------- Composants ---------- */
const badge = (kind, text) => h('span', { class: 'badge ' + kind }, text);
const button = (label, onclick, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', onclick: e => onclick(e.currentTarget) }, label);
const card = (title, body, ...actions) =>
  h('section', { class: 'card' }, title || actions.length ? h('div', { class: 'head' }, h('h2', {}, title), h('div', { class: 'row' }, actions)) : null, body);

function table(columns, rows, { empty = 'Rien à afficher.', rowClass } = {}) {
  if (!rows.length) return h('div', { class: 'empty' }, empty);
  return h('div', { class: 'table-wrap' }, h('table', {},
    h('thead', {}, h('tr', {}, columns.map(c => h('th', { class: (c.num ? 'num ' : '') + (c.sort ? 'sort' : ''), onclick: c.sort || null }, c.label)))),
    h('tbody', {}, rows.map(r => h('tr', { class: rowClass?.(r) }, columns.map(c =>
      h('td', { class: c.class || (c.num ? 'num' : '') }, c.render(r))))))));
}

/** Anneau de jauge (0-100). */
function ring(size = 60, stroke = 7) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, mid = size / 2;
  const bar = s('circle', { cx: mid, cy: mid, r, 'stroke-width': stroke, class: 'ring-bar', transform: `rotate(-90 ${mid} ${mid})` });
  bar.style.strokeDasharray = `0 ${c}`;
  const svg = s('svg', { viewBox: `0 0 ${size} ${size}`, width: size, height: size, class: 'ring', 'aria-hidden': 'true' },
    s('circle', { cx: mid, cy: mid, r, 'stroke-width': stroke, class: 'ring-track' }), bar);
  return { el: svg, set: p => { bar.style.strokeDasharray = `${c * Math.min(100, Math.max(0, p)) / 100} ${c}`; } };
}

/* ---------- Indicateurs ---------- */
/** Sépare « 52 % » ou « 2,4 Mo/s » en nombre et unité ; tout autre texte reste entier. */
const splitUnit = v => {
  const m = /^(-?\d[\d\s.,]*?)\s*(%|[^\d\s.,]+(?:\/[^\d\s]+)?)$/.exec(String(v));
  return m ? [m[1], m[2]] : [String(v), ''];
};

function tile(label) {
  const value = h('div', { class: 'value' }, '—'), sub = h('div', { class: 'sub' });
  const spark = s('svg', { class: 'spark', width: 84, height: 28, viewBox: '0 0 84 28', 'aria-hidden': 'true' });
  spark.setAttribute('hidden', '');
  const el = h('div', { class: 'tile' }, h('div', { class: 'label' }, label), h('div', { class: 'body' }, value, spark), sub);
  return {
    el,
    set(v, subText = '', percent = null) {
      const [num, unit] = splitUnit(v);
      fill(value, num, unit && h('small', {}, unit));
      sub.textContent = subText;
      el.dataset.level = percent == null ? '' : percent >= 90 ? 'crit' : percent >= 75 ? 'warn' : '';
    },
    /** Mini-courbe des dernières mesures (facultative). */
    trend(values) {
      if (values.length < 2) { spark.setAttribute('hidden', ''); return; }
      const step = Math.max(1, Math.ceil(values.length / 42)), pts = [];
      for (let i = 0; i < values.length; i += step) { const part = values.slice(i, i + step); pts.push(part.reduce((a, b) => a + b, 0) / part.length); }
      const hi0 = Math.max(...pts), lo0 = Math.min(...pts), span = Math.max(hi0 - lo0, Math.abs(hi0) * .1, 1e-6), mid = (hi0 + lo0) / 2;
      const X = i => 2 + 80 * i / (pts.length - 1), Y = v => 26 - 24 * (v - (mid - span / 2)) / span;
      spark.replaceChildren(s('polyline', { points: pts.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ') }));
      spark.removeAttribute('hidden');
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
  tip.style.left = Math.min(x + 16, innerWidth - r.width - 8) + 'px';
  tip.style.top = Math.max(8, Math.min(y - r.height / 2, innerHeight - r.height - 8)) + 'px';
}

/** Graduations rondes (1, 2 ou 5 × 10ⁿ) : renvoie le pas et le sommet de l'axe. */
function niceScale(max, steps = 4) {
  const raw = max / steps, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  return { step, top: step * Math.ceil(max / step - 1e-9) };
}
function axisScale(max, byteScale) {
  if (!byteScale) return niceScale(max);
  let unit = 1;
  while (max / unit >= 1024) unit *= 1024;
  const { step, top } = niceScale(max / unit);
  return { step: step * unit, top: top * unit };
}

/** Courbes fines avec axes, grille et info-bulle. series : [{name, color, get}] ; un seul axe. */
function lineChart({ series, max, format, height = 170, byteScale }) {
  const box = h('div', { class: 'chart' });
  const values = series.map(() => h('b', {}, '—'));
  const legend = h('div', { class: 'legend' }, series.map((x, i) => {
    const key = h('i'); key.style.background = x.color;
    return h('span', {}, key, x.name, values[i]);
  }));
  const svg = s('svg', { height, role: 'img', 'aria-label': series.map(x => x.name).join(', ') });
  box.append(svg);
  let data = [], hover = null;
  const pad = { l: 58, r: 12, t: 8, b: 20 };

  function draw() {
    const w = box.clientWidth || 500;
    svg.setAttribute('viewBox', `0 0 ${w} ${height}`);
    svg.replaceChildren();
    if (data.length < 2) {
      svg.append(s('text', { x: w / 2, y: height / 2, 'text-anchor': 'middle' }, 'Collecte des mesures…'));
      return;
    }
    const peak = Math.max(...data.flatMap(d => series.map(x => x.get(d))), byteScale ? 10240 : 1);
    const { step, top } = max != null ? { step: max / 4, top: max } : axisScale(peak, byteScale);
    const t0 = data[0].t, t1 = data[data.length - 1].t;
    const X = t => pad.l + (w - pad.l - pad.r) * (t - t0) / Math.max(1, t1 - t0);
    const Y = v => pad.t + (height - pad.t - pad.b) * (1 - Math.min(v, top) / top);
    const crisp = y => Math.round(y) + .5;
    for (let i = 0, n = Math.round(top / step); i <= n; i++) {
      const v = i * step;
      svg.append(s('line', { x1: pad.l, x2: w - pad.r, y1: crisp(Y(v)), y2: crisp(Y(v)), stroke: i ? 'var(--grid)' : 'var(--line2)' }));
      svg.append(s('text', { x: pad.l - 8, y: Y(v) + 4, 'text-anchor': 'end' }, format(v)));
    }
    const label = t => new Date(t).toLocaleTimeString(LOCALE, t1 - t0 > 3_600_000 ? { hour: '2-digit', minute: '2-digit' } : undefined);
    const ticks = Math.max(2, Math.min(7, Math.floor((w - pad.l - pad.r) / 96)));
    for (let i = 0; i < ticks; i++) {
      const t = t0 + (t1 - t0) * i / (ticks - 1);
      svg.append(s('text', { x: X(t), y: height - 4, 'text-anchor': i === 0 ? 'start' : i === ticks - 1 ? 'end' : 'middle' }, label(t)));
    }
    for (const serie of series)
      svg.append(s('polyline', { points: data.map(d => `${X(d.t).toFixed(1)},${Y(serie.get(d)).toFixed(1)}`).join(' '), fill: 'none', stroke: serie.color, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }));
    if (!hover) return;
    const rect = svg.getBoundingClientRect();
    const px = (hover.x - rect.left) * w / rect.width;
    let best = data[0];
    for (const d of data) if (Math.abs(X(d.t) - px) < Math.abs(X(best.t) - px)) best = d;
    svg.append(s('line', { x1: crisp(X(best.t)), x2: crisp(X(best.t)), y1: pad.t, y2: height - pad.b, stroke: 'var(--faint)', 'stroke-dasharray': '3 3' }));
    for (const serie of series)
      svg.append(s('circle', { cx: X(best.t), cy: Y(serie.get(best)), r: 3.5, fill: 'var(--panel)', stroke: serie.color, 'stroke-width': 1.5 }));
    tooltip(hover.x, hover.y, [h('div', { class: 'muted' }, clock(best.t)), ...series.map(x => {
      const key = h('i'); key.style.background = x.color;
      return h('div', {}, key, h('b', {}, format(x.get(best))), ' ', h('span', { class: 'muted' }, x.name));
    })]);
  }
  svg.addEventListener('pointermove', e => { hover = { x: e.clientX, y: e.clientY }; draw(); });
  svg.addEventListener('pointerleave', () => { hover = null; tooltip(); draw(); });
  new ResizeObserver(() => draw()).observe(box);
  return {
    el: h('div', { class: 'stack' }, legend, box),
    set(rows) {
      data = rows;
      const last = rows[rows.length - 1];
      if (last) series.forEach((x, i) => { values[i].textContent = format(x.get(last)); });
      draw();
    }
  };
}

/** Barres empilées (requêtes par tranche de temps). */
function stackedChart({ series, height = 160 }) {
  const box = h('div', { class: 'chart' });
  const svg = s('svg', { height, role: 'img', 'aria-label': 'Requêtes par tranche de temps' });
  box.append(svg);
  const legend = h('div', { class: 'legend boxes' }, series.map(x => {
    const key = h('i'); key.style.background = x.color;
    return h('span', {}, key, x.name);
  }));
  let data = [];
  function draw() {
    const w = box.clientWidth || 500, l = 40, r = 8, t = 8, b = 20;
    svg.setAttribute('viewBox', `0 0 ${w} ${height}`);
    svg.replaceChildren();
    if (!data.length) return;
    const { step, top } = niceScale(Math.max(4, ...data.map(d => series.reduce((n, x) => n + x.get(d), 0))));
    const Y = v => t + (height - t - b) * (1 - v / top);
    for (let i = 0, n = Math.round(top / step); i <= n; i++) {
      const v = i * step, y = Math.round(Y(v)) + .5;
      svg.append(s('line', { x1: l, x2: w - r, y1: y, y2: y, stroke: i ? 'var(--grid)' : 'var(--line2)' }));
      svg.append(s('text', { x: l - 8, y: Y(v) + 4, 'text-anchor': 'end' }, String(Math.round(v))));
    }
    const slot = (w - l - r) / data.length, width = Math.max(1, Math.min(24, slot - 2));
    data.forEach((d, i) => {
      const x = l + i * slot + (slot - width) / 2;
      let base = 0;
      for (const se of series) {
        const v = se.get(d);
        if (v <= 0) continue;
        const y = Y(base + v);
        svg.append(s('rect', { x, y, width, height: Math.max(1, Y(base) - y - (base ? 1 : 0)), fill: se.color }));
        base += v;
      }
      const hit = s('rect', { x: l + i * slot, y: t, width: slot, height: height - t - b, fill: 'transparent' });
      hit.addEventListener('pointermove', e => tooltip(e.clientX, e.clientY,
        [h('div', { class: 'muted' }, clock(d.t)), ...series.map(se => h('div', {}, h('b', {}, se.get(d)), ' ', h('span', { class: 'muted' }, se.name)))]));
      hit.addEventListener('pointerleave', () => tooltip());
      svg.append(hit);
    });
    [[0, 'start', l], [data.length - 1, 'end', w - r]].forEach(([i, a, x]) =>
      svg.append(s('text', { x, y: height - 4, 'text-anchor': a }, clock(data[i].t))));
  }
  new ResizeObserver(() => draw()).observe(box);
  return { el: h('div', { class: 'stack' }, legend, box), set(rows) { data = rows; draw(); } };
}

function sparkline(values, width = 140, height = 30) {
  const svg = s('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': 'Temps de réponse récents' });
  if (!values.length) return svg;
  const top = Math.max(50, ...values);
  const step = width / Math.max(30, values.length);
  values.forEach((v, i) => {
    const hgt = v < 0 ? height : Math.max(2, v / top * (height - 2));
    svg.append(s('rect', { x: i * step, y: height - hgt, width: Math.max(1, step - 1.5), height: hgt, fill: v < 0 ? 'var(--crit)' : 'var(--s1)', opacity: v < 0 ? 1 : .8 }));
  });
  return svg;
}

/* ---------- Application ---------- */
const Pages = {};
const state = { me: null, page: null, stream: null, timer: null, unread: 0 };
/** Présent quand la page est affichée dans l'application Windows. */
const desktop = window.chrome?.webview ?? null;

const ICONS = {
  home: 'M3 11 12 4l9 7v9H3zM9 20v-6h6v6', traffic: 'M3 20h18M5 16l4-6 4 3 6-8', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  plug: 'M9 3v6M15 3v6M6 9h12v2a6 6 0 0 1-12 0zM12 17v4', cpu: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  server: 'M4 4h16v7H4zM4 13h16v7H4zM7 7.5h.01M7 16.5h.01', gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', net: 'M12 4v5M6 20v-5h12v5M12 9v6M9 4h6v5H9z',
  folder: 'M3 6h6l2 2h10v11H3z', archive: 'M4 8h16v12H4zM3 4h18v4H3zM10 12h4', db: 'M5 6c0-4 14-4 14 0s-14 4-14 0v12c0 4 14 4 14 0V6M5 12c0 4 14 4 14 0',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', check: 'M9 12l2 2 4-5M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
  bell: 'M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4', term: 'M4 5h16v14H4zM7 9l3 3-3 3M12 15h5', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2',
  layers: 'M12 3 3 8l9 5 9-5zM3 13l9 5 9-5', sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6',
  memory: 'M4 8h16v8H4zM8 16v3M12 16v3M16 16v3M8 8V5M12 8V5M16 8V5', ban: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M5.6 5.6l12.8 12.8',
  alert: 'M12 4 3 20h18zM12 10v4M12 17h.01', shieldok: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5', zap: 'M13 3 5 14h6l-1 7 8-11h-6z',
  disk: 'M4 7c0-2.500 16-2.500 16 0v10c0 2.500-16 2.500-16 0zM4 12c0 2.500 16 2.500 16 0', okc: 'M5 13l4 4L19 7', file: 'M6 3h8l4 4v14H6zM14 3v4h4',
  down: 'M12 5v14M6 13l6 6 6-6', up: 'M12 19V5M6 11l6-6 6 6', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M20 20l-4-4',
  logout: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9', monitor: 'M3 5h18v11H3zM8 20h8M12 16v4', collapse: 'M11 7l-5 5 5 5M18 7l-5 5 5 5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 20c0-4 3.600-6 8-6s8 2 8 6', theme: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 3v18'
};
const icon = name => { const svg = s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'ico' }); svg.append(s('path', { d: ICONS[name] || ICONS.zap })); return svg; };

const LOGO = () => {
  const svg = s('svg', { viewBox: '0 0 64 64', 'aria-hidden': 'true' });
  svg.append(s('rect', { width: 64, height: 64, rx: 14, fill: 'var(--accent)' }), s('path', { d: 'M15 23H23L32 38.9L41 23H49L32 53Z', fill: 'var(--on-accent)' }), s('circle', { class: 'dot', cx: 32, cy: 13, r: 4.4 }));
  return svg;
};
const iconButton = (name, label, onclick, extra = '') =>
  h('button', { class: 'icon-btn ' + extra, type: 'button', title: label, 'aria-label': label, onclick }, icon(name));

function buildNav() {
  const nav = $('#nav');
  const groups = {};
  for (const [key, page] of Object.entries(Pages)) (groups[page.group] ??= []).push([key, page]);
  fill(nav,
    h('div', { class: 'brand' }, LOGO(), h('b', {}, 'Vigie')),
    h('div', { class: 'srv', title: t('nav.srvTitle') }, h('i', { class: 'pulse' }), h('div', {}, h('b', {}, state.me.machine), h('small', { id: 'srv-state' }, location.host || t('nav.srvFallback')))),
    h('div', { class: 'links' }, Object.entries(groups).map(([group, list]) => [
      h('div', { class: 'group' }, group),
      list.map(([key, page]) => h('a', { href: '#' + key, 'data-page': key, title: page.title }, icon(page.icon), h('span', { class: 't' }, page.title), h('span', { class: 'count', hidden: true })))
    ])),
    h('div', { class: 'foot' },
      h('div', { class: 'who', title: t('nav.account') }, icon('user'), h('span', {}, state.me.account || t('nav.accountFallback'))),
      desktop && iconButton('monitor', t('nav.rdp'), () => desktop.postMessage({ type: 'rdp' })),
      iconButton('theme', t('nav.appearance'), openThemes),
      iconButton('logout', t('nav.logout'), async () => { await api('/api/logout', {}).catch(() => { }); showLogin(); }),
      iconButton('collapse', t('nav.collapse'), () => setCollapsed(!document.body.classList.contains('nav-collapsed')), 'collapse')));
}

function setCollapsed(on) {
  document.body.classList.toggle('nav-collapsed', on);
  localStorage.setItem('vigie-nav', on ? '1' : '');
}

function setLive(ok) {
  document.body.classList.toggle('is-off', !ok);
  const label = $('#srv-state');
  if (label) label.textContent = ok ? (location.host || t('nav.srvFallback')) : t('status.connLostEllipsis');
  $('#sb-conn').textContent = ok ? t('status.connected') : t('status.connLost');
}

function setUnread(n) {
  state.unread = n;
  const count = $('nav a[data-page="alerts"] .count');
  if (count) { count.hidden = !n; count.textContent = n > 99 ? '99+' : n; }
}

let generation = 0;
async function route() {
  const key = Pages[location.hash.slice(1)] ? location.hash.slice(1) : 'overview';
  const page = Pages[key];
  const mine = ++generation;
  clearInterval(state.timer);
  tooltip();
  state.page = null;
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('active', a.dataset.page === key));
  $('#title').textContent = page.title;
  $('#crumb').textContent = page.group;
  scrollTo(0, 0);
  const root = h('div', { class: 'stack loading' });
  const skel = h('div', { class: 'skel' }, h('div', { class: 'sk sk-strip' }), h('div', { class: 'sk sk-card' }), h('div', { class: 'sk sk-card sm' }));
  root.append(skel);
  fill($('#page'), root);
  const ready = () => { root.classList.remove('loading'); skel.remove(); };
  try {
    const view = (await page.mount(root)) || {};
    if (mine !== generation) return;
    state.page = view;
    if (!view.update) ready();
    if (view.update) {
      await view.update();
      if (mine !== generation) return;
      ready();
      let busy = false;
      state.timer = setInterval(async () => {
        if (busy || document.hidden) return;
        busy = true;
        try { await view.update(); } catch { /* la bannière hors ligne suffit */ }
        busy = false;
      }, view.every || 5000);
    }
  } catch (e) {
    if (mine === generation) { ready(); if (e.status !== 401) root.append(card('Erreur', h('p', {}, e.message))); }
  }
}
const refresh = () => state.page?.update?.().catch(() => { });

function connect() {
  state.stream?.close();
  const stream = state.stream = new EventSource('/api/stream');
  stream.onopen = () => { $('#offline').hidden = true; setLive(true); };
  stream.onerror = () => {
    $('#offline').hidden = false;
    setLive(false);
    // Le serveur a peut-être redémarré : la session doit alors être rouverte.
    api('/api/me').then(() => { if (stream.readyState === EventSource.CLOSED) setTimeout(connect, 3000); })
      .catch(e => { if (e.status !== 401) setTimeout(() => stream === state.stream && stream.readyState === EventSource.CLOSED && connect(), 3000); });
  };
  for (const type of ['tick', 'access', 'weberror', 'threat', 'security', 'alert', 'bans', 'lan', 'backup'])
    stream.addEventListener(type, e => {
      const data = JSON.parse(e.data);
      if (type === 'tick') { state.lastOk = Date.now(); header(data); }
      if (type === 'alert') onAlert(data);
      state.page?.on?.[type]?.(data);
    });
}

function header(tick) {
  const level = v => v >= 90 ? 'crit' : v >= 75 ? 'warn' : '';
  fill($('#live'),
    h('span', { class: 'chip', title: t('chip.cpu') }, icon('cpu'), h('b', { class: level(tick.cpu) }, `${Math.round(tick.cpu)} %`)),
    h('span', { class: 'chip', title: t('chip.ram') }, icon('memory'), h('b', { class: level(tick.ram) }, `${Math.round(tick.ram)} %`)),
    h('span', { class: 'chip', title: t('chip.down') }, icon('down'), h('b', {}, rate(tick.in))),
    h('span', { class: 'chip', title: t('chip.up') }, icon('up'), h('b', {}, rate(tick.out))),
    state.me.simulate && badge('warn', t('status.simMode')));
}

function onAlert(a) {
  if (a.severity !== 'info') {
    setUnread(state.unread + 1);
    toast(`${a.title}\n${a.message}`, a.severity === 'critical' ? 'error-toast' : 'warn-toast');
  }
  desktop?.postMessage({ type: 'alert', severity: a.severity, title: a.title, message: a.message });
}

function showLogin() {
  state.stream?.close();
  state.stream = null;
  state.page = null;
  generation++;
  clearInterval(state.timer);
  tooltip();
  document.querySelectorAll('dialog').forEach(d => d.remove());
  $('#app').hidden = true;
  $('#statusbar').hidden = true;
  $('#login').hidden = false;
  fetch('/api/health').then(r => r.json()).then(d => { $('#login-machine').textContent = d.name; }).catch(() => { });
  const user = $('#login-user');
  if (!user.value) user.value = localStorage.getItem('vigie-user') ?? window.vigieUser ?? '';
  (user.value ? $('#login-password') : user).focus();
}

async function start() {
  state.me = await api('/api/me');
  $('#login').hidden = true;
  $('#app').hidden = false;
  $('#statusbar').hidden = false;
  document.body.classList.toggle('nav-collapsed', !!localStorage.getItem('vigie-nav'));
  fill($('#search-btn'), icon('search'), h('span', {}, t('search.placeholder')), h('kbd', {}, 'Ctrl K'));
  $('#sb-host').textContent = location.host ? `${t('nav.srvFallback')} ${location.host}` : '';
  $('#sb-ver').textContent = `Vigie ${state.me.version}`;
  buildNav();
  connect();
  await route();
}

$('#login-form').addEventListener('submit', async e => {
  e.preventDefault();
  $('#login-error').textContent = '';
  try {
    const user = $('#login-user').value.trim();
    await api('/api/login', { user, password: $('#login-password').value, code: $('#login-code').value });
    localStorage.setItem('vigie-user', user);
    $('#login-password').value = '';
    $('#login-code').value = '';
    await start();
  } catch (error) {
    $('#login-error').textContent = error.message;
    if (error.data?.needCode) { $('#login-code-row').hidden = false; $('#login-code').focus(); }
  }
});
/* ---------- Palette de commandes (Ctrl + K) ---------- */
const plain = v => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function openPalette() {
  if ($('#app').hidden || document.querySelector('dialog.palette')) return;
  const items = [
    ...Object.entries(Pages).map(([key, p]) => ({ icon: p.icon, label: p.title, hint: p.group, run: () => { location.hash = '#' + key; } })),
    ...THEMES.map(([id, name]) => ({ icon: 'theme', label: t('palette.themePrefix') + name(), hint: t('nav.appearance'), run: () => setTheme(id) })),
    { icon: 'logout', label: t('nav.logout'), hint: t('nav.account'), run: async () => { await api('/api/logout', {}).catch(() => { }); showLogin(); } }
  ];
  let shown = items, sel = 0;
  const input = h('input', { placeholder: t('palette.placeholder'), 'aria-label': t('search.placeholder'), autocomplete: 'off', spellcheck: 'false' });
  const list = h('ul', { role: 'listbox' });
  const el = h('dialog', { class: 'palette' },
    h('div', { class: 'pi' }, icon('search'), input, h('kbd', {}, t('palette.escape'))), list,
    h('div', { class: 'hints' }, h('span', {}, t('palette.navigate')), h('span', {}, t('palette.open'))));
  const go = item => { el.close(); item.run(); };
  const draw = () => {
    fill(list, shown.length
      ? shown.map((it, i) => h('li', { class: i === sel ? 'sel' : '', role: 'option', onclick: () => go(it), onmousemove: () => { if (sel !== i) { sel = i; draw(); } } }, icon(it.icon), it.label, h('small', {}, it.hint)))
      : h('div', { class: 'none' }, t('palette.none')));
    list.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  };
  input.addEventListener('input', () => {
    const q = plain(input.value.trim());
    shown = items.filter(it => !q || plain(`${it.label} ${it.hint}`).includes(q));
    sel = 0;
    draw();
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { sel = Math.min(shown.length - 1, sel + 1); draw(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); }
    else if (e.key === 'Enter' && shown[sel]) { e.preventDefault(); go(shown[sel]); }
  });
  el.addEventListener('close', () => el.remove());
  el.addEventListener('click', e => { if (e.target === el) el.close(); });
  document.body.append(el);
  el.showModal();
  draw();
  input.focus();
}
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
});
$('#search-btn').addEventListener('click', openPalette);
setInterval(() => {
  if (!state.me || $('#app').hidden) return;
  $('#sb-refresh').textContent = state.lastOk ? t('status.dataFrom') + new Date(state.lastOk).toLocaleTimeString(LOCALE) : '';
}, 1000);

addEventListener('hashchange', () => state.me && !$('#app').hidden && route());
addEventListener('DOMContentLoaded', () => start().catch(() => showLogin()));
