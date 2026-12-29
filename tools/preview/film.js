// The short film of the README: one click on "Fix everything", and the lamp of the lighthouse turns green.
// Called by screenshots.js --film. Each picture is named after its number and how long it stays, in ms.
'use strict';
const fs = require('fs');
const path = require('path');

module.exports = async ({ open, evaluate, capture, sleep, outDir }) => {
  fs.mkdirSync(outDir, { recursive: true });
  let n = 0;
  const frame = async ms => { const picture = await capture('png'); fs.writeFileSync(path.join(outDir, `${String(++n).padStart(3, '0')}-${ms}.png`), picture); };
  await open('overview', 'jour');
  // Two of the made-up problems need a decision of their own: the film leaves them out.
  await evaluate("Promise.all(['site:https://blog.example.net/', 'cert:shop.example.com'].map(id => api('/api/todo/fix', { id }))).then(refresh); 0");
  await sleep(1500);
  await evaluate(`{ const p = document.createElement('div'); p.id = 'pointer'; p.popover = 'manual'; p.style.cssText = 'position:fixed;inset:auto;margin:0;padding:0;border:0;background:none;overflow:visible;pointer-events:none;width:26px;height:26px';
    p.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M4 2l15 12h-8l-4 7z" fill="#fff" stroke="#13262f" stroke-width="1.6" stroke-linejoin="round"/></svg>'; document.body.append(p); p.showPopover(); window.pointer = p; } 0`);
  let at = [980, 620];
  const show = () => evaluate(`pointer.hidePopover(); pointer.showPopover(); pointer.style.left = '${at[0]}px'; pointer.style.top = '${at[1]}px'; 0`);
  async function go(selector, steps = 7) {
    const [x, y] = await evaluate(`(() => { const r = [...document.querySelectorAll(${JSON.stringify(selector)})].pop().getBoundingClientRect(); return [r.left + r.width * .6, r.top + r.height * .55]; })()`), from = at;
    for (let i = 1; i <= steps; i++) { const k = (1 - Math.cos(Math.PI * i / steps)) / 2; at = [from[0] + (x - from[0]) * k, from[1] + (y - from[1]) * k]; await show(); await frame(50); }
    await frame(350);
  }
  await show();
  await frame(1900);
  await go('.page-overview .btn.primary.big');
  await evaluate('fixAll(); 0');
  await sleep(500);
  await show();
  await frame(2400);
  await go('dialog .btn.primary');
  await evaluate("document.querySelector('dialog .btn.primary').click(); 0");
  await sleep(400);
  await show();
  await frame(1100);
  await sleep(1700);
  await show();
  await frame(2800);
  await go('dialog [type=submit]');
  await evaluate("document.querySelector('dialog [type=submit]').click(); 0");
  await sleep(1500);
  await show();
  await frame(3800);
  console.log(n + ' pictures');
};
