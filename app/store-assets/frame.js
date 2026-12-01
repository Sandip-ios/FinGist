const { chromium } = require('playwright');
const path = require('path');
// Frames raw app screenshots (raw/raw1.png … raw5.png) into App Store images (1290 × 2796).
// Run: node app/store-assets/frame.js   (needs Playwright: npx playwright install chromium)
const dir = path.join(__dirname, 'raw');
const slides = [
  ['raw1.png', 'Stock market news<br>in 60 words', 'Indian and global markets. Swipe to read.'],
  ['raw2.png', 'Follow your<br>companies', 'Their news in one tab, with alerts.'],
  ['raw3.png', 'Market alerts<br>on your terms', 'Morning mood, market open, evening wrap.'],
  ['raw4.png', 'Find any company<br>or topic', 'Smart suggestions as you type.'],
  ['raw5.png', 'Easy reading,<br>day or night', 'Light, Night or Auto theme.'],
];
const html = (img, h, s, i) => `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:1290px;height:2796px;overflow:hidden;font-family:Inter,'Helvetica Neue',Arial,sans-serif}
.bg{position:absolute;inset:0;background:${i % 2 ? 'linear-gradient(160deg,#0b2a8f 0%,#01208e 45%,#0a1550 100%)' : 'linear-gradient(160deg,#1239b8 0%,#01208e 55%,#0a1550 100%)'}}
.glow{position:absolute;width:1400px;height:1400px;border-radius:50%;background:radial-gradient(circle,rgba(132,204,22,.28),rgba(132,204,22,0) 60%);left:-300px;top:-520px}
.cap{position:absolute;top:150px;left:0;right:0;text-align:center;color:#fff}
.cap h1{font-size:118px;line-height:1.08;margin:0;font-weight:900;letter-spacing:-2px}
.cap p{font-size:52px;margin:34px 0 0;color:#c9d6ff;font-weight:600}
.cap .brand{display:inline-block;font-size:44px;font-weight:900;font-style:italic;color:#fff;margin-bottom:40px;letter-spacing:-.5px}
.cap .brand b{color:#84cc16}
.phone{position:absolute;left:50%;transform:translateX(-50%);top:820px;width:904px;height:1914px;border-radius:110px;background:#0b0f1e;padding:26px;box-sizing:border-box;box-shadow:0 60px 120px rgba(0,0,0,.45)}
.screen{width:100%;height:100%;border-radius:86px;overflow:hidden;background:#fff}
.screen img{width:100%;display:block}
</style></head><body><div class="bg"></div><div class="glow"></div>
<div class="cap"><div class="brand">Fin<b>Gist</b></div><h1>${h}</h1><p>${s}</p></div>
<div class="phone"><div class="screen"><img src="data:image/png;base64,${require('fs').readFileSync(path.join(dir, img)).toString('base64')}"></div></div></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1290, height: 2796 }, deviceScaleFactor: 1 });
  for (let i = 0; i < slides.length; i++) {
    const [img, h, s] = slides[i];
    await p.setContent(html(img, h, s, i), { waitUntil: 'load' });
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(__dirname, `FinGist-${i + 1}.jpg`), type: 'jpeg', quality: 92 });
  }
  await b.close();
})();
