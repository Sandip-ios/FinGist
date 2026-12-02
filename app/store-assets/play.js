// Google Play graphics from the screenshots in raw/ (name order, same order as frame.js).
//   play/icon-512.png               App icon, 512 × 512
//   play/feature-1024x500.png       Feature graphic, 1024 × 500 (no transparency)
//   play/phone-1.png … phone-5.png  Phone screenshots, 1080 × 1920 (9:16)
// The iPhone status bar is trimmed and no phone frame is drawn, so nothing points to another platform.
// Run: node app/store-assets/play.js
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(__dirname, '../../backend/node_modules/playwright'))); }
const dir = path.join(__dirname, 'raw');
const out = path.join(__dirname, 'play');
fs.mkdirSync(out, { recursive: true });
const shots = fs.readdirSync(dir).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const img = (f) => `data:${/\.(png)$/i.test(f) ? 'image/png' : 'image/jpeg'};base64,${fs.readFileSync(f).toString('base64')}`;
/** Share of the screenshot width taken by the iPhone status bar (trimmed off). */
const STATUS_BAR = 0.122;

const slides = [
  ['Stock market news', 'Market news<br>in <em>60 words</em>', 'Indian and global share market news,<br>made short and simple.'],
  ['Follow companies', 'Follow the stocks<br><em>you care about</em>', 'Their news in one tab, with an alert<br>when something happens.'],
  ['Global markets', 'Dalal Street to<br><em>Wall Street</em>', 'India and world markets in one app.<br>Light or Night theme.'],
  ['Smart search', 'Find any<br><em>company</em> fast', 'Suggestions as you type for companies,<br>stock symbols and topics.'],
  ['Market alerts', 'Alerts that<br><em>matter</em>', 'Morning mood, market open, evening wrap<br>and major news. You choose.'],
];

const base = `*{box-sizing:border-box}html,body{margin:0;overflow:hidden;font-family:'Inter Display',Inter,sans-serif;-webkit-font-smoothing:antialiased}
.bg{position:absolute;inset:0;background:linear-gradient(175deg,#061a6b 0%,#04124f 45%,#020a2e 100%)}
.orb{position:absolute;border-radius:50%;filter:blur(90px)}
em{font-style:normal;background:linear-gradient(90deg,#a3e635,#4ade80);-webkit-background-clip:text;background-clip:text;color:transparent}`;

// The app screen fills most of the image: short header (label + 2-line headline), screen below it, nothing cut off.
const ASPECT = 2000 / 923 - STATUS_BAR;          // height / width of the screenshot after trimming the status bar
const CARD_TOP = 300, CARD_BOTTOM_GAP = 28;
const CARD_H = 1920 - CARD_TOP - CARD_BOTTOM_GAP, CARD_W = Math.round(CARD_H / ASPECT);
const phoneHtml = ([label, head], shot, i) => `<!doctype html><html><head><meta charset="utf-8"><style>${base}
html,body{width:1080px;height:1920px}
.o1{width:700px;height:700px;background:#84cc16;opacity:.2;left:${i % 2 ? 480 : -300}px;top:-320px}
.o2{width:900px;height:900px;background:#2f6bff;opacity:.35;left:${i % 2 ? -420 : 440}px;top:900px}
.top{position:absolute;top:46px;left:0;right:0;text-align:center;color:#fff}
.label{display:inline-flex;align-items:center;gap:10px;padding:9px 22px;border-radius:40px;background:rgba(132,204,22,.14);border:2px solid rgba(132,204,22,.45);color:#a3e635;font-size:24px;font-weight:700;letter-spacing:3px;text-transform:uppercase}
.label i{width:9px;height:9px;border-radius:50%;background:#a3e635;box-shadow:0 0 12px #a3e635}
h1{font-size:78px;line-height:1.02;font-weight:800;letter-spacing:-2.2px;margin:18px 30px 0}
.card{position:absolute;left:50%;transform:translateX(-50%);top:${CARD_TOP}px;width:${CARD_W}px;height:${CARD_H}px;border-radius:46px;overflow:hidden;background:#fff;
  box-shadow:0 40px 90px rgba(0,0,0,.55),0 0 0 8px rgba(255,255,255,.09)}
.card img{width:100%;display:block;margin-top:-${STATUS_BAR * 100}%}
</style></head><body><div class="bg"></div><div class="orb o1"></div><div class="orb o2"></div>
<div class="top"><div class="label"><i></i>${label}</div><h1>${head}</h1></div>
<div class="card"><img src="${img(path.join(dir, shot))}"></div></body></html>`;

const featureHtml = `<!doctype html><html><head><meta charset="utf-8"><style>${base}
html,body{width:1024px;height:500px}
.bg{background:radial-gradient(ellipse at 50% 50%,#1240c4 0%,#06208f 38%,#03124f 72%,#020a2e 100%)}
.o1{width:520px;height:300px;background:#84cc16;opacity:.18;left:252px;top:100px;filter:blur(80px)}
.c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-align:center}
.logo{font-size:150px;font-weight:900;font-style:italic;letter-spacing:-4px;line-height:1}
.logo b{color:#84cc16}
.tag{margin-top:14px;font-size:44px;font-weight:800;letter-spacing:-.5px}
.chips{display:flex;gap:14px;margin-top:30px}
.chip{padding:10px 22px;border-radius:30px;background:rgba(255,255,255,.1);border:1.5px solid rgba(255,255,255,.22);font-size:22px;font-weight:700;color:#dbe4ff}
</style></head><body><div class="bg"></div><div class="orb o1"></div>
<div class="c"><div class="logo">Fin<b>Gist</b></div><div class="tag">Stock market news in <em>60 words</em></div>
<div class="chips"><span class="chip">📈 Markets</span><span class="chip">⭐ Follow companies</span><span class="chip">🔔 Market alerts</span></div></div></body></html>`;

/** Saves a screenshot as PNG without transparency (JPEG first, then PNG). */
async function shoot(p, file) {
  const jpg = `${file}.tmp.jpg`;
  await p.screenshot({ path: jpg, type: 'jpeg', quality: 95 });
  if (process.platform === 'darwin') execSync(`sips -s format png "${jpg}" --out "${file}"`, { stdio: 'ignore' });
  else execSync(`python3 -c "from PIL import Image; Image.open('${jpg}').convert('RGB').save('${file}', optimize=True)"`);
  fs.unlinkSync(jpg);
}

(async () => {
  const b = await chromium.launch();
  let p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  for (let i = 0; i < slides.length; i++) {
    await p.setContent(phoneHtml(slides[i], shots[i], i), { waitUntil: 'load' });
    await p.waitForTimeout(300);
    await shoot(p, path.join(out, `phone-${i + 1}.png`));
  }
  await p.close();
  p = await b.newPage({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
  await p.setContent(featureHtml, { waitUntil: 'load' });
  await p.waitForTimeout(300);
  await shoot(p, path.join(out, 'feature-1024x500.png'));
  // App icon 512 × 512 from the app's own icon.
  await p.setViewportSize({ width: 512, height: 512 });
  await p.setContent(`<html><body style="margin:0"><img src="${img(path.join(__dirname, '../assets/icon.png'))}" style="width:512px;height:512px;display:block"></body></html>`, { waitUntil: 'load' });
  await shoot(p, path.join(out, 'icon-512.png'));
  await b.close();
  console.log('Done: play/icon-512.png, play/feature-1024x500.png, play/phone-1..5.png');
})();
