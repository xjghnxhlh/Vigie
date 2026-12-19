'use strict';
// Same themes, and same saved choice, as the interface. Without a choice, follows the system.
const THEMES = ['light', 'dark', 'graphite', 'navy'];
const system = matchMedia('(prefers-color-scheme: dark)');
const theme = () => { const saved = localStorage.getItem('vigie-theme'); return THEMES.includes(saved) ? saved : system.matches ? 'dark' : 'light'; };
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
  // The YouTube player is only loaded when asked for.
  document.querySelector('#play')?.addEventListener('click', e => {
    e.preventDefault();
    const player = document.createElement('iframe');
    player.src = `https://www.youtube-nocookie.com/embed/${e.currentTarget.dataset.video}?autoplay=1`;
    player.title = e.currentTarget.getAttribute('aria-label');
    player.allow = 'autoplay; fullscreen; picture-in-picture';
    player.allowFullscreen = true;
    e.currentTarget.replaceWith(player);
    player.focus();
  });
});
