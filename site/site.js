'use strict';
// Same themes, and same saved choice, as the interface. Without a choice, follows the system.
const THEMES = ['jour', 'crepuscule', 'nuit'];
const system = matchMedia('(prefers-color-scheme: dark)');
const theme = () => { const saved = localStorage.getItem('vigie-theme'); return THEMES.includes(saved) ? saved : system.matches ? 'nuit' : 'jour'; };
function paint() {
  document.documentElement.dataset.theme = theme();
  document.querySelectorAll('[data-set-theme]').forEach(b => b.setAttribute('aria-pressed', b.dataset.setTheme === theme()));
}
paint();
system.addEventListener('change', paint);

document.addEventListener('DOMContentLoaded', () => {
  paint();
  const frame = document.querySelector('#demo-frame');
  document.querySelectorAll('[data-set-theme]').forEach(button => button.addEventListener('click', () => {
    localStorage.setItem('vigie-theme', button.dataset.setTheme);
    paint();
    frame?.contentWindow?.applyTheme?.();
  }));
  document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => {
    if (!frame?.offsetParent) return location.assign(frame.src.split('#')[0] + '#' + button.dataset.page);
    frame.contentWindow.location.replace(frame.src.split('#')[0] + '#' + button.dataset.page);
    document.querySelectorAll('[data-page]').forEach(b => b.setAttribute('aria-pressed', b === button));
  }));
});
