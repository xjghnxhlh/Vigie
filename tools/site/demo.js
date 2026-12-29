// Online demo: the made-up server of tools/preview/data.js runs inside the browser and answers the interface.
// Loaded before core.js. Nothing you type or drop here leaves the page.
'use strict';
const vigieServer = createDemo(vigieLang);
const vigieFetch = window.fetch.bind(window);
const vigieWait = ms => new Promise(r => setTimeout(r, ms));
const vigieAnswer = (method, input, body) => { const url = new URL(input, location.origin); return vigieServer.answer(method, url.pathname, url.searchParams, body); };

window.fetch = async (input, options = {}) => {
  if (!new URL(input, location.origin).pathname.startsWith('/api/')) return vigieFetch(input, options);
  const { status, body, wait } = vigieAnswer(options.method || 'GET', input, options.body ? JSON.parse(options.body) : {});
  await vigieWait(wait);
  return new Response(body, { status, headers: { 'Content-Type': 'application/json' } });
};

window.EventSource = class extends EventTarget {
  static CLOSED = 2;
  constructor() {
    super();
    this.readyState = 1;
    let step = 0;
    setTimeout(() => this.onopen?.());
    this.timer = setInterval(() => { for (const [type, data] of vigieServer.live(++step)) this.dispatchEvent(new MessageEvent(type, { data: JSON.stringify(data) })); }, 2000);
  }
  close() { this.readyState = 2; clearInterval(this.timer); }
};

// Uploads: the bar fills up, but the file stays in the browser.
window.XMLHttpRequest = class {
  upload = {};
  status = 0;
  responseText = '';
  open(method, path) { this.path = path; }
  setRequestHeader() { }
  async send() {
    for (let i = 1; i <= 8; i++) { await vigieWait(90); this.upload.onprogress?.({ lengthComputable: true, loaded: i, total: 8 }); }
    await vigieWait(700);
    const { status, body } = vigieAnswer('POST', this.path, {});
    Object.assign(this, { status, responseText: body });
    this.onload?.();
  }
};

// Inside the home page, the text around the frame already says that the data is made up.
if (self !== top) document.documentElement.classList.add('embedded');

const vigieNoDownload = () => toast(vigieText.download, 'info');
document.addEventListener('click', e => {
  if (!e.target.closest?.('a[href^="/api/"]')) return;
  e.preventDefault();
  vigieNoDownload();
}, true);
