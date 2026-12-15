// Google Play phone screenshots from the screenshots in raw/ (name order, same slides as frame.js for the App Store).
//   play/phone-1.png … phone-5.png   1080 × 2160 (1:2, the tallest Play accepts)
// Same layout and spacing as the App Store set (label, headline, subline, phone), with a generic Android phone
// (punch-hole camera, side buttons, gesture bar) and an Android status bar in place of the iPhone one.
// The feature graphic and icon in play/ are separate files and are not changed by this script.
// Run: node app/store-assets/play.js
const fs = require('fs');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(__dirname, '../../backend/node_modules/playwright'))); }
const dir = path.join(__dirname, 'raw');
const out = path.join(__dirname, 'play');
fs.mkdirSync(out, { recursive: true });
const shots = fs.readdirSync(dir).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const img = (f) => `data:${/\.png$/i.test(f) ? 'image/png' : 'image/jpeg'};base64,${fs.readFileSync(f).toString('base64')}`;
/** Share of the screenshot width taken by the iPhone status bar (trimmed off and replaced). */
const STATUS_BAR = 0.122;

// [label, headline, subline, status bar colour, dark status icons?] — text as in frame.js (App Store).
const slides = [
  ['Stock market news', 'Market news<br>in <em>60 words</em>', 'Indian and global share market news,<br>made short and simple.', '#eff3f8', true],
  ['Follow companies', 'Follow the stocks<br><em>you care about</em>', 'Their news in one tab, with an alert<br>when something happens.', '#eff3f8', true],
  ['Global markets', 'Dalal Street to<br><em>Wall Street</em>', 'India and world markets in one app.<br>Light or Night theme.', '#060b17', false],
  ['Smart search', 'Find any<br><em>company</em> fast', 'Suggestions as you type for companies,<br>stock symbols and topics.', '#eff3f8', true],
  ['Market alerts', 'Alerts that<br><em>matter</em>', 'Morning mood, market open, evening wrap<br>and major news. You choose.', '#bdc1c6', true],
];

// The App Store layout is 1290 wide; everything is scaled to 1080.
const k = 1080 / 1290;
const px = (v) => `${Math.round(v * k)}px`;
const DEVICE_W = 820, DEVICE_TOP = 712, FRAME = 9, BEZEL = 16;
const SCREEN_W = DEVICE_W - 2 * (FRAME + BEZEL);
const STATUS_H = 64;

const statusIcons = (c) => `<svg width="112" height="30" viewBox="0 0 112 30" fill="${c}">
  <svg x="0" y="2" width="26" height="26" viewBox="0 0 24 24"><path d="M12 21 23.6 6.5C23.15 6.16 18.67 2.5 12 2.5S.85 6.16.4 6.5L12 21z"/></svg>
  <svg x="32" y="2" width="26" height="26" viewBox="0 0 24 24"><path d="M2 22h20V2z"/></svg>
  <rect x="68" y="7" width="34" height="17" rx="4" fill="none" stroke="${c}" stroke-width="2.4"/><rect x="71" y="10" width="24" height="11" rx="2"/><rect x="103" y="12" width="3" height="7" rx="1.5"/>
</svg>`;

const phoneHtml = ([label, head, sub, barBg, darkIcons], shot, i) => {
  const ink = darkIcons ? '#0b1530' : '#f1f5f9';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}html,body{margin:0;width:1080px;height:2160px;overflow:hidden;font-family:'Inter Display',Inter,Roboto,sans-serif;-webkit-font-smoothing:antialiased}
.bg{position:absolute;inset:0;background:linear-gradient(175deg,#061a6b 0%,#04124f 42%,#020a2e 100%)}
.orb{position:absolute;border-radius:50%;filter:blur(100px)}
.o1{width:${px(900)};height:${px(900)};background:#84cc16;opacity:.22;left:${i % 2 ? px(620) : px(-380)};top:${px(-360)}}
.o2{width:${px(1100)};height:${px(1100)};background:#2f6bff;opacity:.35;left:${i % 2 ? px(-500) : px(520)};top:${px(1300)}}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 2px,transparent 2px);background-size:40px 40px;mask-image:linear-gradient(180deg,#000 0%,transparent 34%)}
.top{position:absolute;top:${px(130)};left:0;right:0;text-align:center;color:#fff}
.label{display:inline-flex;align-items:center;gap:12px;padding:${px(16)} ${px(34)};border-radius:60px;background:rgba(132,204,22,.14);border:2px solid rgba(132,204,22,.45);color:#a3e635;font-size:${px(36)};font-weight:700;letter-spacing:3.4px;text-transform:uppercase}
.label i{width:12px;height:12px;border-radius:50%;background:#a3e635;box-shadow:0 0 16px #a3e635}
h1{font-size:${px(124)};line-height:1.04;font-weight:800;letter-spacing:-3px;margin:${px(46)} 50px 0}
h1 em{font-style:normal;background:linear-gradient(90deg,#a3e635,#4ade80);-webkit-background-clip:text;background-clip:text;color:transparent}
p{font-size:${px(48)};line-height:1.35;color:#b9c6f5;font-weight:500;margin:${px(38)} 0 0}
/* Generic Android phone: thin even bezel, rounded corners, buttons on the right. */
.device{position:absolute;left:50%;transform:translateX(-50%);top:${DEVICE_TOP}px;width:${DEVICE_W}px;height:1760px;border-radius:96px;
  background:linear-gradient(145deg,#5a6275,#262c3a 38%,#141824 62%,#474f63);padding:${FRAME}px;box-shadow:0 70px 150px rgba(0,0,0,.6),0 0 0 2px rgba(255,255,255,.08)}
.bezel{width:100%;height:100%;border-radius:${96 - FRAME}px;background:#05070b;padding:${BEZEL}px;position:relative}
.screen{width:100%;height:100%;border-radius:${96 - FRAME - BEZEL}px;overflow:hidden;background:${barBg};position:relative}
.bar{height:${STATUS_H}px;display:flex;align-items:center;justify-content:space-between;padding:0 40px 0 46px;background:${barBg};color:${ink};font:600 27px Roboto,Inter,sans-serif;letter-spacing:.3px}
.cam{position:absolute;top:22px;left:50%;transform:translateX(-50%);width:28px;height:28px;border-radius:50%;background:#000;box-shadow:inset 0 0 0 4px #10141d}
.clip{overflow:hidden;height:${Math.round(SCREEN_W * (2000 / 923 - STATUS_BAR))}px}
.clip img{width:100%;display:block;margin-top:-${Math.round(SCREEN_W * STATUS_BAR)}px}
.btn{position:absolute;right:-7px;width:8px;border-radius:0 5px 5px 0;background:#3a4152}
.b1{top:300px;height:130px}.b2{top:480px;height:230px}
</style></head><body>
<div class="bg"></div><div class="orb o1"></div><div class="orb o2"></div><div class="dots"></div>
<div class="top"><div class="label"><i></i>${label}</div><h1>${head}</h1><p>${sub}</p></div>
<div class="device"><span class="btn b1"></span><span class="btn b2"></span>
  <div class="bezel"><div class="screen">
    <div class="bar"><span>10:24</span>${statusIcons(ink)}</div><div class="cam"></div>
    <div class="clip"><img src="${img(shot)}"></div>
  </div></div>
</div>
</body></html>`;
};

(async () => {
  if (shots.length < slides.length) { console.error(`Put ${slides.length} screenshots in ${dir}.`); process.exit(1); }
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 2160 }, deviceScaleFactor: 1 });
  for (let i = 0; i < slides.length; i++) {
    await p.setContent(phoneHtml(slides[i], path.join(dir, shots[i]), i), { waitUntil: 'load' });
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(out, `phone-${i + 1}.png`) });
  }
  await b.close();
  console.log('Done: play/phone-1..5.png (1080 × 2160)');
})();
