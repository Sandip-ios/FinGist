// App Store "Header and Search Results" artwork (Product Page Information).
// Apple spec: images must be PNG without transparency; logo/text inside the art safe area.
//   header-3840x1646.png   Header tab (21:9)
//   search-3840x2560.png   Search Results tab (3:2)
// Each shows one phone (a screenshot from raw/, name order) beside the logo and tagline, nothing cut off.
// Run: node app/store-assets/header.js
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(__dirname, '../../backend/node_modules/playwright'))); }
const dir = path.join(__dirname, 'raw');
const shots = fs.readdirSync(dir).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const img = (f) => `data:${/\.png$/i.test(f) ? 'image/png' : 'image/jpeg'};base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}`;

// One phone, fully visible, next to the logo and tagline. Everything stays inside `box` (the part
// App Store shows without cropping; the header is cropped at the sides on iPhone).
// box: share of width/height used. phone: phone height as a share of the canvas height.
const ASSETS = [
  { file: 'header-3840x1646', w: 3840, h: 1646, box: { w: 0.6, h: 0.9 }, phone: 0.84, shot: 0,
    text: 'Stock market news<br>in <em>60 words</em>' },
  { file: 'search-3840x2560', w: 3840, h: 2560, box: { w: 0.8, h: 0.88 }, phone: 0.82, shot: 1,
    text: 'Market news &amp;<br><em>company alerts</em>' },
];

const html = (a) => {
  const { w, h } = a;
  const bw = w * a.box.w, bh = h * a.box.h;
  const bx = (w - bw) / 2, by = (h - bh) / 2;
  const phoneH = h * a.phone, phoneW = phoneH / 2.15;
  const textW = bw - phoneW - bw * 0.06;
  const logo = Math.min(textW / 3.5, bh * 0.3);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;font-family:'Inter Display',Inter,sans-serif;-webkit-font-smoothing:antialiased}
.bg{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,#1240c4 0%,#06208f 38%,#03124f 72%,#020a2e 100%)}
.glow{position:absolute;border-radius:50%;filter:blur(${h * 0.08}px);background:#84cc16;opacity:.16;width:${phoneW * 1.6}px;height:${phoneH * 0.9}px;left:${bx + bw - phoneW * 1.3}px;top:${h / 2 - phoneH * 0.45}px}
.wrap{position:absolute;left:${bx}px;top:${by}px;width:${bw}px;height:${bh}px;display:flex;align-items:center;justify-content:space-between}
.text{width:${textW}px;color:#fff}
.logo{font-size:${logo}px;font-weight:900;font-style:italic;letter-spacing:-${logo * 0.025}px;line-height:.95;text-shadow:0 ${logo * 0.04}px ${logo * 0.12}px rgba(0,0,0,.35)}
.logo b{color:#84cc16}
.tag{margin-top:${logo * 0.18}px;font-size:${logo * 0.36}px;font-weight:800;letter-spacing:-${logo * 0.004}px;line-height:1.12}
.tag em{font-style:normal;color:#a3e635}
.device{position:relative;flex:none;width:${phoneW}px;height:${phoneH}px;border-radius:${phoneW * 0.15}px;background:linear-gradient(145deg,#5a6478,#1b2030 40%,#0d1018 60%,#4a5266);padding:${phoneW * 0.014}px;box-shadow:0 ${h * 0.02}px ${h * 0.06}px rgba(0,0,0,.55)}
.bezel{width:100%;height:100%;border-radius:${phoneW * 0.136}px;background:#000;padding:${phoneW * 0.024}px;position:relative}
.screen{width:100%;height:100%;border-radius:${phoneW * 0.112}px;overflow:hidden;background:#fff}
.screen img{width:100%;display:block}
.island{position:absolute;top:${phoneW * 0.035}px;left:50%;transform:translateX(-50%);width:${phoneW * 0.25}px;height:${phoneW * 0.07}px;border-radius:${phoneW * 0.04}px;background:#000;z-index:3}
</style></head><body><div class="bg"></div><div class="glow"></div>
<div class="wrap"><div class="text"><div class="logo">Fin<b>Gist</b></div><div class="tag">${a.text}</div></div>
<div class="device"><div class="bezel"><div class="island"></div><div class="screen"><img src="${img(shots[a.shot])}"></div></div></div></div>
</body></html>`;
};

(async () => {
  const b = await chromium.launch();
  for (const a of ASSETS) {
    const p = await b.newPage({ viewport: { width: a.w / 2, height: a.h / 2 }, deviceScaleFactor: 2 });
    await p.setContent(html({ ...a, w: a.w / 2, h: a.h / 2 }), { waitUntil: 'load' });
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
