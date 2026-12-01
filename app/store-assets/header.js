// App Store "Header" artwork (Product Page → Header and Search Results).
// Makes header-5244x2950.jpg and header-3840x1646.jpg from the screenshots in raw/ (first three, name order).
// Run: node app/store-assets/header.js
const fs = require('fs');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(__dirname, '../../backend/node_modules/playwright'))); }
const dir = path.join(__dirname, 'raw');
const shots = fs.readdirSync(dir).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const img = (f) => `data:${/\.png$/i.test(f) ? 'image/png' : 'image/jpeg'};base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}`;
// Phones in the middle: Following (left), Markets (centre), Global night (right).
const order = [shots[1], shots[0], shots[2]];

const html = (w, h) => {
  const wide = w / h > 2;
  const phoneW = wide ? h * 0.36 : h * 0.33;       // CSS px
  const phoneH = phoneW * 2.15;
  const top = wide ? h * 0.40 : h * 0.43;
  const gap = phoneW * 0.78;
  const phone = (f, dx, rot, z, scale) => `<div class="device" style="width:${phoneW}px;height:${phoneH}px;left:${w / 2 - phoneW / 2 + dx}px;top:${top}px;transform:rotate(${rot}deg) scale(${scale});z-index:${z}">
    <div class="bezel"><div class="island"></div><div class="screen"><img src="${img(f)}"></div></div></div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;font-family:'Inter Display',Inter,sans-serif;-webkit-font-smoothing:antialiased}
.bg{position:absolute;inset:0;background:linear-gradient(170deg,#061a6b 0%,#04124f 45%,#020a2e 100%)}
.orb{position:absolute;border-radius:50%;filter:blur(${h * 0.12}px)}
.o1{width:${h * 1.1}px;height:${h * 1.1}px;background:#84cc16;opacity:.22;left:${w * 0.08}px;top:${-h * 0.55}px}
.o2{width:${h * 1.3}px;height:${h * 1.3}px;background:#2f6bff;opacity:.38;left:${w * 0.55}px;top:${h * 0.25}px}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 1.5px,transparent 1.5px);background-size:${h * 0.028}px ${h * 0.028}px;mask-image:linear-gradient(180deg,#000,transparent 55%)}
.head{position:absolute;left:0;right:0;top:${wide ? h * 0.07 : h * 0.08}px;text-align:center;color:#fff;z-index:10}
.logo{font-size:${h * (wide ? 0.15 : 0.13)}px;font-weight:900;font-style:italic;letter-spacing:-${h * 0.004}px;line-height:1}
.logo b{color:#84cc16}
.tag{margin-top:${h * 0.018}px;font-size:${h * (wide ? 0.052 : 0.045)}px;font-weight:600;color:#c9d6ff}
.tag em{font-style:normal;color:#a3e635}
.device{position:absolute;border-radius:${phoneW * 0.15}px;background:linear-gradient(145deg,#4b5468,#1b2030 40%,#0d1018 60%,#3a4256);padding:${phoneW * 0.014}px;
  box-shadow:0 ${h * 0.03}px ${h * 0.07}px rgba(0,0,0,.6);transform-origin:50% 100%}
.bezel{width:100%;height:100%;border-radius:${phoneW * 0.136}px;background:#000;padding:${phoneW * 0.024}px;position:relative}
.screen{width:100%;height:100%;border-radius:${phoneW * 0.112}px;overflow:hidden;background:#fff}
.screen img{width:100%;display:block}
.island{position:absolute;top:${phoneW * 0.035}px;left:50%;transform:translateX(-50%);width:${phoneW * 0.25}px;height:${phoneW * 0.07}px;border-radius:${phoneW * 0.04}px;background:#000;z-index:3}
</style></head><body><div class="bg"></div><div class="orb o1"></div><div class="orb o2"></div><div class="dots"></div>
<div class="head"><div class="logo">Fin<b>Gist</b></div><div class="tag">Stock market news in <em>60 words</em></div></div>
${phone(order[0], -gap, -8, 1, 0.92)}${phone(order[2], gap, 8, 1, 0.92)}${phone(order[1], 0, 0, 2, 1)}
</body></html>`;
};

(async () => {
  const b = await chromium.launch();
  for (const [w, h, cssW, cssH, dpr] of [[5244, 2950, 2622, 1475, 2], [3840, 1646, 1920, 823, 2]]) {
    const p = await b.newPage({ viewport: { width: cssW, height: cssH }, deviceScaleFactor: dpr });
    await p.setContent(html(cssW, cssH), { waitUntil: 'load' });
    await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(__dirname, `header-${w}x${h}.jpg`), type: 'jpeg', quality: 92 });
    await p.close();
  }
  await b.close();
  console.log('Done: header-5244x2950.jpg and header-3840x1646.jpg');
})();
