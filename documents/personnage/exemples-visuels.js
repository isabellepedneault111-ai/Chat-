// Rend un visuel JPEG 1600 × 900 par élément (exemples concrets) : node exemples-visuels.js
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'exemples.json'), 'utf8'));
const fonts = path.join(__dirname, '..', 'z101', 'visuels', 'fonts');
const b64 = f => fs.readFileSync(path.join(fonts, f)).toString('base64');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const page = (no, el, k, n) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:M;font-weight:800;src:url(data:font/woff2;base64,${b64('Montserrat-800-latin.woff2')})}
@font-face{font-family:M;font-weight:600;src:url(data:font/woff2;base64,${b64('Montserrat-700-latin.woff2')})}
@font-face{font-family:L;src:url(data:font/woff2;base64,${b64('LeagueGothic-400-latin.woff2')})}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1600px;height:900px;font-family:M,sans-serif;background:#F7F5EF;display:grid;grid-template-columns:520px 1fr}
.g{background:${no.coul};color:#fff;padding:70px 56px;display:flex;flex-direction:column;gap:22px}
.sur{font-weight:800;font-size:22px;letter-spacing:.24em;text-transform:uppercase;opacity:.85}
h1{font-family:L;font-weight:400;font-size:150px;line-height:.86;text-transform:uppercase;overflow-wrap:normal}
.def{font-size:30px;font-weight:600;line-height:1.35;margin-top:auto}
.num{font-size:20px;font-weight:800;opacity:.8}
.d{padding:56px 70px 50px;display:flex;flex-direction:column;gap:22px}
.d h2{font-weight:800;font-size:30px;color:${no.coul};letter-spacing:.06em;text-transform:uppercase}
.chips{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.chip{background:#fff;border:3px solid ${no.coul}33;border-left:12px solid ${no.coul};border-radius:16px;padding:18px 22px;font-size:29px;font-weight:600;color:#1A1D24;line-height:1.25}
.cont{display:grid;gap:20px;margin-top:4px}
.row{display:grid;grid-template-columns:250px 1fr 250px;gap:22px;align-items:center;font-size:30px;font-weight:800;color:#1A1D24}
.row span:last-child{text-align:right}
.bar{height:16px;border-radius:8px;background:linear-gradient(90deg,${no.coul}55,${no.coul});position:relative}
.bar i{position:absolute;top:50%;width:26px;height:26px;border-radius:50%;background:#fff;border:5px solid ${no.coul};transform:translate(-50%,-50%)}
.ajout{margin-top:auto;height:200px;border:4px dashed ${no.coul}88;border-radius:18px;padding:14px 22px;font-size:22px;font-weight:800;color:${no.coul};letter-spacing:.08em;text-transform:uppercase;background:#fff}
</style></head><body>
<div class="g"><div class="sur">${esc(no.nom)}</div><h1>${esc(el.nom)}</h1><div class="def">${esc(el.def)}</div><div class="num">Exemples ${k} sur ${n}</div></div>
<div class="d">${el.continuum
  ? `<h2>Où te situes-tu?</h2><div class="cont">${el.exemples.map(x => { const [a, b] = x.split('|'); return `<div class="row"><span>${esc(a)}</span><div class="bar"><i style="left:20%"></i><i style="left:50%"></i><i style="left:80%"></i></div><span>${esc(b)}</span></div>`; }).join('')}</div>`
  : `<h2>Par exemple…</h2><div class="chips">${el.exemples.slice(0, 8).map(x => `<div class="chip">${esc(x)}</div>`).join('')}</div>`}
<div class="ajout">Nos idées à nous</div></div></body></html>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  for (const no of data.notions) for (const [k, el] of no.elements.entries()) {
    await p.setContent(page(no, el, k + 1, no.elements.length)); await p.evaluate(() => document.fonts.ready);
    // Réduit le titre jusqu'à ce qu'il tienne dans la bande de couleur
    await p.evaluate(() => { const h = document.querySelector('h1'), max = 408; let f = 150; while (f > 60 && [...h.childNodes].length && h.scrollWidth > max) { f -= 4; h.style.fontSize = f + 'px'; } });
    const trop = await p.evaluate(() => document.body.scrollHeight > 900 || document.querySelector('.d').scrollHeight > 900); if (trop) console.log('Débordement :', el.id);
    const png = path.join(__dirname, 'exemples', `${no.id}-${el.id}.png`);
    await p.screenshot({ path: png });
    const r = await p.evaluate(() => { const b = document.querySelector('.ajout').getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round); }); console.log(el.id, 'zone', r.join(','));
  }
  await b.close();
})();
