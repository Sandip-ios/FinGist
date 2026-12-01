// App Store "Header and Search Results" artwork (Product Page Information).
// Apple spec: images must be PNG without transparency; logo/text inside the art safe area.
//   header-3840x1646.png   Header tab (21:9)          safe area 1646 × 661, centred
//   search-3840x2560.png   Search Results tab (3:2)   safe area 2168 × 1030, centred
// Phones (screenshots from raw/, name order) sit outside the safe area as background art.
// Run: node app/store-assets/header.js
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(__dirname, '../../backend/node_modules/playwright'))); }
const dir = path.join(__dirname, 'raw');
const shots = fs.readdirSync(dir).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const img = (f) => `data:${/\.png$/i.test(f) ? 'image/png' : 'image/jpeg'};base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}`;

const ASSETS = [
  { file: 'header-3840x1646', w: 3840, h: 1646, safe: { w: 1646, h: 661 }, tag: 'Stock market news<br>in <em>60 words</em>' },
  { file: 'search-3840x2560', w: 3840, h: 2560, safe: { w: 2168, h: 1030 }, tag: 'Market news &amp; <em>company alerts</em>' },
];

const html = ({ w, h, safe, tag }) => {
  const sx = (w - safe.w) / 2, sy = (h - safe.h) / 2;
  const side = sx;                                   // free width each side of the safe area
  // Phones stay (almost) outside the safe area: two per side, the front one next to the safe area.
  const phoneW = Math.min(side * 0.62, (h * 0.86) / 2.15);
  const phoneH = phoneW * 2.15;
  const ph = (f, cx, cy, rot, z) => `<div class="device" style="width:${phoneW}px;height:${phoneH}px;left:${cx - phoneW / 2}px;top:${cy - phoneH / 2}px;transform:rotate(${rot}deg);z-index:${z}">
    <div class="bezel"><div class="island"></div><div class="screen"><img src="${img(f)}"></div></div></div>`;
  const cy = h / 2 + phoneH * 0.06;
  const L2 = side - phoneW * 0.56, L1 = L2 - phoneW * 0.62, R2 = w - L2, R1 = w - L1;
  const logo = Math.min(safe.h * 0.5, safe.w * 0.2);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;font-family:'Inter Display',Inter,sans-serif;-webkit-font-smoothing:antialiased}
.bg{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,#0a2a9a 0%,#04124f 50%,#020a2e 100%)}
.orb{position:absolute;border-radius:50%;filter:blur(${h * 0.1}px)}
.o1{width:${safe.w * 1.1}px;height:${safe.w * 1.1}px;background:#84cc16;opacity:.16;left:${w / 2 - safe.w * 0.55}px;top:${h / 2 - safe.w * 0.55}px}
.o2{width:${h * 0.9}px;height:${h * 0.9}px;background:#2f6bff;opacity:.35;left:${-h * 0.2}px;top:${h * 0.3}px}
.o3{width:${h * 0.9}px;height:${h * 0.9}px;background:#2f6bff;opacity:.35;right:${-h * 0.2}px;top:${-h * 0.2}px}
.safe{position:absolute;left:${sx}px;top:${sy}px;width:${safe.w}px;height:${safe.h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#fff;z-index:10}
.logo{font-size:${logo}px;font-weight:900;font-style:italic;letter-spacing:-${logo * 0.02}px;line-height:1}
.logo b{color:#84cc16}
.tag{margin-top:${logo * 0.16}px;font-size:${logo * 0.3}px;font-weight:700;line-height:1.15}
.tag em{font-style:normal;color:#a3e635}
.device{position:absolute;border-radius:${phoneW * 0.15}px;background:linear-gradient(145deg,#4b5468,#1b2030 40%,#0d1018 60%,#3a4256);padding:${phoneW * 0.014}px;box-shadow:0 ${h * 0.02}px ${h * 0.05}px rgba(0,0,0,.6)}
.bezel{width:100%;height:100%;border-radius:${phoneW * 0.136}px;background:#000;padding:${phoneW * 0.024}px;position:relative}
.screen{width:100%;height:100%;border-radius:${phoneW * 0.112}px;overflow:hidden;background:#fff}
.screen img{width:100%;display:block}
.island{position:absolute;top:${phoneW * 0.035}px;left:50%;transform:translateX(-50%);width:${phoneW * 0.25}px;height:${phoneW * 0.07}px;border-radius:${phoneW * 0.04}px;background:#000;z-index:3}
</style></head><body><div class="bg"></div><div class="orb o1"></div><div class="orb o2"></div><div class="orb o3"></div>
${ph(shots[1], L2, cy + phoneH * 0.05, -6, 2)}${ph(shots[3] ?? shots[0], L1, cy + phoneH * 0.12, -10, 1)}
${ph(shots[2], R2, cy + phoneH * 0.05, 6, 2)}${ph(shots[4] ?? shots[0], R1, cy + phoneH * 0.12, 10, 1)}
<div class="safe"><div class="logo">Fin<b>Gist</b></div><div class="tag">${tag}</div></div>
</body></html>`;
};

(async () => {
  const b = await chromium.launch();
  for (const a of ASSETS) {
    const p = await b.newPage({ viewport: { width: a.w / 2, height: a.h / 2 }, deviceScaleFactor: 2 });
    await p.setContent(html({ w: a.w / 2, h: a.h / 2, safe: { w: a.safe.w / 2, h: a.safe.h / 2 }, tag: a.tag }), { waitUntil: 'load' });
    await p.waitForTimeout(500);
    // JPEG first (no alpha channel), then PNG: Apple wants PNG without transparency.
    const jpg = path.join(__dirname, `${a.file}.tmp.jpg`);
    await p.screenshot({ path: jpg, type: 'jpeg', quality: 95 });
    const png = path.join(__dirname, `${a.file}.png`);
    if (process.platform === 'darwin') execSync(`sips -s format png "${jpg}" --out "${png}"`, { stdio: 'ignore' });
    else execSync(`python3 -c "from PIL import Image; Image.open('${jpg}').convert('RGB').save('${png}', optimize=True)"`);
    fs.unlinkSync(jpg);
    await p.close();
  }
  await b.close();
  console.log('Done:', ASSETS.map((a) => `${a.file}.png`).join(', '));
})();
