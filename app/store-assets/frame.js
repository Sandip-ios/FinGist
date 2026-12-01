// Frames real app screenshots into App Store images.
//   Input:  raw/ — 5 iPhone screenshots (PNG or JPG). Any names: they are used in name order,
//           so AirDrop names (IMG_1234.PNG …) work if taken in the order of the slides below.
//   Output: FinGist-1.jpg … FinGist-5.jpg      1290 × 2796 (iPhone 6.9")
//           iphone-6.3/FinGist-1.jpg …         1179 × 2556 (iPhone 6.1" / 6.3", made with macOS `sips`)
// Run: node app/store-assets/frame.js   (once before: cd backend && npx playwright install chromium)
const fs = require('fs');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(__dirname, '../../backend/node_modules/playwright'))); }
const { execSync } = require('child_process');
const dir = path.join(__dirname, 'raw');

// [screenshot, small label, headline (<em> = highlighted), subline]
const slides = [
  ['raw1.png', 'Stock market news', 'Market news<br>in <em>60 words</em>', 'Indian and global share market news,<br>made short and simple.'],
  ['raw2.png', 'Follow companies', 'Follow the stocks<br><em>you care about</em>', 'Their news in one tab, with an alert<br>when something happens.'],
  ['raw3.png', 'Global markets', 'Dalal Street to<br><em>Wall Street</em>', 'India and world markets in one app.<br>Light or Night theme.'],
  ['raw4.png', 'Smart search', 'Find any<br><em>company</em> fast', 'Suggestions as you type for companies,<br>stock symbols and topics.'],
  ['raw5.png', 'Market alerts', 'Alerts that<br><em>matter</em>', 'Morning mood, market open, evening wrap<br>and major news. You choose.'],
];

const shots = fs.readdirSync(dir).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
if (shots.length < slides.length) { console.error(`Put ${slides.length} screenshots in ${dir} (found ${shots.length}).`); process.exit(1); }
slides.forEach((s, i) => { s[0] = shots[i]; });
console.log('Using:', shots.slice(0, slides.length).join(', '));
const mime = (f) => (/\.png$/i.test(f) ? 'image/png' : 'image/jpeg');
const img = (f) => `data:${mime(f)};base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}`;

const html = ([shot, label, head, sub], i) => `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}
html,body{margin:0;width:1290px;height:2796px;overflow:hidden;font-family:'Inter Display',Inter,sans-serif;-webkit-font-smoothing:antialiased}
.bg{position:absolute;inset:0;background:linear-gradient(175deg,#061a6b 0%,#04124f 42%,#020a2e 100%)}
.orb{position:absolute;border-radius:50%;filter:blur(120px)}
.o1{width:900px;height:900px;background:#84cc16;opacity:.22;left:${i % 2 ? 620 : -380}px;top:-360px}
.o2{width:1100px;height:1100px;background:#2f6bff;opacity:.35;left:${i % 2 ? -500 : 520}px;top:1300px}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 2px,transparent 2px);background-size:46px 46px;mask-image:linear-gradient(180deg,#000 0%,transparent 38%)}
.top{position:absolute;top:130px;left:0;right:0;text-align:center;color:#fff}
.label{display:inline-flex;align-items:center;gap:14px;padding:16px 34px;border-radius:60px;background:rgba(132,204,22,.14);border:2px solid rgba(132,204,22,.45);color:#a3e635;font-size:36px;font-weight:700;letter-spacing:4px;text-transform:uppercase}
.label i{width:14px;height:14px;border-radius:50%;background:#a3e635;box-shadow:0 0 18px #a3e635}
h1{font-size:124px;line-height:1.04;font-weight:800;letter-spacing:-3.5px;margin:46px 60px 0}
h1 em{font-style:normal;background:linear-gradient(90deg,#a3e635,#4ade80);-webkit-background-clip:text;background-clip:text;color:transparent}
p{font-size:48px;line-height:1.35;color:#b9c6f5;font-weight:500;margin:38px 0 0}
.device{position:absolute;left:50%;transform:translateX(-50%);top:850px;width:980px;height:2105px;border-radius:146px;
  background:linear-gradient(145deg,#4b5468,#1b2030 40%,#0d1018 60%,#3a4256);padding:14px;box-shadow:0 80px 160px rgba(0,0,0,.6),0 0 0 2px rgba(255,255,255,.08)}
.bezel{width:100%;height:100%;border-radius:133px;background:#000;padding:24px;position:relative}
.screen{width:100%;height:100%;border-radius:110px;overflow:hidden;background:#fff;position:relative}
.screen img{width:100%;display:block}
.island{position:absolute;top:34px;left:50%;transform:translateX(-50%);width:250px;height:72px;border-radius:40px;background:#000;z-index:3}
.btn{position:absolute;width:10px;border-radius:6px;background:#2a3142}
.b1{left:-10px;top:330px;height:110px}.b2{left:-10px;top:480px;height:170px}.b3{left:-10px;top:680px;height:170px}.b4{right:-10px;top:520px;height:260px}
.brand{position:absolute;bottom:0;left:0;right:0;height:10px}
</style></head><body>
<div class="bg"></div><div class="orb o1"></div><div class="orb o2"></div><div class="dots"></div>
<div class="top"><div class="label"><i></i>${label}</div><h1>${head}</h1><p>${sub}</p></div>
<div class="device"><span class="btn b1"></span><span class="btn b2"></span><span class="btn b3"></span><span class="btn b4"></span>
<div class="bezel"><div class="island"></div><div class="screen"><img src="${img(shot)}"></div></div></div>
</body></html>`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1290, height: 2796 }, deviceScaleFactor: 1 });
  for (let i = 0; i < slides.length; i++) {
    await p.setContent(html(slides[i], i), { waitUntil: 'load' });
    await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(__dirname, `FinGist-${i + 1}.jpg`), type: 'jpeg', quality: 93 });
  }
  await b.close();
  // Smaller set for the 6.1" / 6.3" slot.
  const small = path.join(__dirname, 'iphone-6.3');
  fs.mkdirSync(small, { recursive: true });
  for (let i = 1; i <= slides.length; i++) {
    const src = path.join(__dirname, `FinGist-${i}.jpg`);
    const dst = path.join(small, `FinGist-${i}.jpg`);
    if (process.platform === 'darwin') execSync(`sips -z 2556 1179 "${src}" --out "${dst}"`, { stdio: 'ignore' });
  }
  console.log('Done: FinGist-1..5.jpg (1290 × 2796)' + (process.platform === 'darwin' ? ' and iphone-6.3/ (1179 × 2556)' : ''));
})();
