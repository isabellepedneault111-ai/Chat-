// Génère Mon-portrait.pdf (4 pages, format lettre) à partir de exemples.json : node mon-portrait.js
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'exemples.json'), 'utf8'));
const fonts = path.join(__dirname, '..', 'z101', 'visuels', 'fonts');
const b64 = f => fs.readFileSync(path.join(fonts, f)).toString('base64');
const logo = fs.readFileSync(path.join(__dirname, 'logo-160.png')).toString('base64');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const TEINTE = { traits: '#E6EEF8', habiletes: '#EDF3E2', experiences: '#F9EFDD' };
const MOI = { traits: 'Qui suis-je, au fond?', habiletes: 'Qu\'est-ce que je sais faire?', experiences: 'Qu\'est-ce que j\'ai vécu?' };
const [traits, habiletes, experiences] = data.notions;

const lignes = n => `<div class="lignes">${'<i></i>'.repeat(n)}</div>`;
const bandeau = no => `<div class="band" style="background:${no.coul}"><b>${esc(no.nom)}</b><span>${MOI[no.id]}</span></div>`;
const carre = (no, el, n) => `<div class="carre" style="--c:${no.coul};--t:${TEINTE[no.id]}">
  <div class="tete"><h3>${esc(el.nom)}</h3><p>${esc(el.def)}</p></div>
  ${el.continuum
    ? `<div class="corps"><div class="cons">Encercle où tu te situes entre les deux.</div><div class="echelle">${el.exemples.map(x => { const [a, b] = x.split('|');
        return `<span class="g">${esc(a)}</span><span class="ronds"><i></i><i></i><i></i><i></i><i></i></span><span>${esc(b)}</span>`; }).join('')}</div></div>`
    : `<div class="corps"><div class="ex"><em>Par exemple</em>${el.exemples.slice(0, 4).map(x => `<span>${esc(x)}</span>`).join('')}</div>
       <div class="moi">Moi :</div>${lignes(n)}</div>`}
</div>`;
const question = (q, n, c = '#004983') => `<div class="q" style="--c:${c}"><div class="qt">${q}</div>${lignes(n)}</div>`;

const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>
@font-face{font-family:M;font-weight:500;src:url(data:font/woff2;base64,${b64('Montserrat-500-latin.woff2')})}
@font-face{font-family:M;font-weight:700;src:url(data:font/woff2;base64,${b64('Montserrat-700-latin.woff2')})}
@font-face{font-family:M;font-weight:800;src:url(data:font/woff2;base64,${b64('Montserrat-800-latin.woff2')})}
@page{size:8.5in 11in;margin:0}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:M,sans-serif;font-weight:500;color:#1A1D24;font-size:12.5pt;line-height:1.35}
.page{width:8.5in;height:11in;padding:.42in .55in;display:flex;flex-direction:column;gap:.12in;page-break-after:always;overflow:hidden;position:relative}
.page>*{flex-shrink:0}
.page:last-child{page-break-after:auto}
.pied{position:absolute;bottom:.25in;right:.55in;font-size:8.5pt;color:#8A919C}
header{display:flex;align-items:center;gap:.2in}
header img{width:.65in;height:.65in}
.sur{font-weight:800;font-size:9.5pt;letter-spacing:.18em;color:#7AA32B}
h1{font-weight:800;font-size:32pt;line-height:1;color:#004983}
.prenom{display:flex;align-items:flex-end;gap:10px;font-weight:700;color:#004983;font-size:13pt}
.prenom i{flex:0 0 3.2in;border-bottom:1.5px solid #9AA2AE;height:22px}
.intro{color:#4F5866}
.band{border-radius:14px;color:#fff;padding:.13in .22in;display:flex;align-items:baseline;justify-content:space-between;gap:.2in}
.band b{font-weight:800;font-size:22pt;text-transform:uppercase;letter-spacing:.02em}
.band span{font-weight:700;font-size:13pt;opacity:.95}
.carre{border:2.5px solid var(--c);border-radius:14px;overflow:hidden;break-inside:avoid}
.tete{background:var(--t);padding:.08in .18in .07in;display:flex;align-items:baseline;gap:.15in;flex-wrap:wrap}
.tete h3{font-weight:800;font-size:16pt;color:var(--c)}
.tete p{font-size:11.5pt}
.corps{padding:.08in .18in .1in}
.ex{display:flex;flex-wrap:wrap;gap:5px 6px;align-items:center;font-size:10.5pt}
.ex em{font-style:normal;font-weight:800;color:var(--c);margin-right:4px}
.ex span{background:var(--t);border-radius:999px;padding:1px 10px;color:#3A414D}
.moi{font-weight:800;color:var(--c);font-size:12pt;height:0;position:relative;top:.14in}
.lignes i{display:block;height:.34in;border-bottom:1.5px dotted #8E96A3}
.cons{font-weight:700;color:#4F5866;font-size:11pt;margin-bottom:.05in}
.echelle{display:grid;grid-template-columns:1.9in auto 1.9in;gap:.02in .25in;align-items:center;font-weight:700;font-size:12.5pt;justify-content:center}
.echelle .g{text-align:right}
.ronds{display:flex;gap:.2in}
.ronds i{width:.22in;height:.22in;border-radius:50%;border:2.5px solid var(--c)}
.q{border:2.5px solid var(--c);border-radius:14px;padding:.1in .18in .12in}
.qt{font-weight:800;color:var(--c);font-size:13pt}
h2{font-weight:800;font-size:28pt;color:#004983}
.cascade{font-size:10.5pt;color:#4F5866;margin-top:auto;border-top:1.5px solid #D5D9E0;padding-top:.1in}
.cascade b{font-weight:800}
</style></head><body>
<section class="page">
  <header><img src="data:image/png;base64,${logo}" alt=""><div><div class="sur">LE PERSONNAGE DU GROUPE · MA VERSION À MOI</div><h1>Mon portrait</h1></div></header>
  <div class="prenom">Prénom :<i></i></div>
  <p class="intro">En équipe, vous avez donné vie à Alex. Maintenant, c'est ton tour : les mêmes carrés, mais pour toi. Tu choisis ce que tu écris.</p>
  ${question('Avant : quelle couleur te semble la plus naturelle à remplir pour toi?', 1)}
  ${bandeau(traits)}
  ${traits.elements.map(el => carre(traits, el, 2)).join('')}
  <div class="pied">Mon portrait · 1</div>
</section>
<section class="page">
  ${bandeau(habiletes)}
  ${habiletes.elements.map(el => carre(habiletes, el, 2)).join('')}
  <div class="pied">Mon portrait · 2</div>
</section>
<section class="page">
  ${bandeau(experiences)}
  ${experiences.elements.map(el => carre(experiences, el, 2)).join('')}
  <div class="pied">Mon portrait · 3</div>
</section>
<section class="page">
  <h2>Pour finir</h2>
  ${question('Après : qu\'est-ce que tu as découvert sur toi en faisant ton portrait?', 4)}
  ${question('Entre Alex et toi : un point en commun, une différence.', 3, traits.coul)}
  ${question('Une chose de ton portrait dont tu es fier·ère :', 3, habiletes.coul)}
  ${question('Une couleur que j\'aimerais développer, et comment :', 3, experiences.coul)}
  <p class="cascade"><b>Si je bloque :</b> je relis les exemples, je regarde la carte de mon équipe sur Alex, je demande à un·e pair, puis à mon enseignant·e.</p>
  <div class="pied">Mon portrait · 4</div>
</section>
</body></html>`;

(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(html); await p.evaluate(() => document.fonts.ready);
  // Vérifie qu'aucune page ne déborde
  const trop = await p.evaluate(() => [...document.querySelectorAll('.page')].map((s, k) => s.scrollHeight > s.clientHeight + 1 ? (k + 1) + ' (+' + (s.scrollHeight - s.clientHeight) + 'px)' : 0).filter(Boolean));
  if (trop.length) console.log('Débordement, page(s) :', trop.join(', '));
  await p.pdf({ path: path.join(__dirname, 'Mon-portrait.pdf'), width: '8.5in', height: '11in', printBackground: true });
  await b.close(); console.log('ok');
})();
