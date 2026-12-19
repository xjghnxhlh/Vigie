// Online demo: answers the interface's requests inside the browser, with the data of tools/preview/data.js.
// Loaded before app.js. Nothing is sent anywhere.
'use strict';
const vigieDemo = createDemo(window.vigieWords);
const vigieFetch = window.fetch.bind(window);

window.fetch = async (input, options = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.origin);
  if (!url.pathname.startsWith('/api/')) return vigieFetch(input, options);
  const { status, body } = vigieDemo.answer(options.method || 'GET', url.pathname, url.searchParams);
  return new Response(body, { status, headers: { 'Content-Type': 'application/json' } });
};

window.EventSource = class extends EventTarget {
  static CLOSED = 2;
  constructor() {
    super();
    this.readyState = 1;
    let step = 0;
    setTimeout(() => this.onopen?.());
    this.timer = setInterval(() => this.dispatchEvent(new MessageEvent('tick', { data: vigieDemo.tick(++step) })), 2000);
  }
  close() { this.readyState = 2; clearInterval(this.timer); }
};

// There is no file to download here.
const vigieNoDownload = () => toast(vigieText.download);
document.addEventListener('click', e => {
  if (!e.target.closest?.('a[href^="/api/"]')) return;
  e.preventDefault();
  vigieNoDownload();
}, true);
