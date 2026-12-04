// Génère Le-personnage-du-groupe.pptx : révision en grand groupe + cartes d'équipe sur Alex
// Exécuter depuis un dossier où pptxgenjs est installé : node personnage-pptx.js <dossier du projet>
const pptxgen = require('pptxgenjs');
const fs = require('fs'), path = require('path');
const ici = process.argv[2] || __dirname;
const data = JSON.parse(fs.readFileSync(path.join(ici, 'exemples.json'), 'utf8'));
const LOGO = path.join(ici, 'logo-160.png');
const F = 'Segoe UI', EQUIPES = 9; // un seul fichier pour les deux cours : 18 élèves, 9 équipes de deux
const C = { bleu: '004983', nuit: '0E2440', creme: 'F7F5EF', gris: '5B6474', ligne: 'C9CFD8' };
const hex = c => c.replace('#', '');

// Numéros de diapos calculés d'avance, pour les liens internes
let num = 3; // 1 : Qui est Alex?  2 : Comment ça marche
const plan = data.notions.map(no => {
  const revision = num++; const ex = {}; no.elements.forEach(el => { ex[el.id] = num++; });
  const cartes = num; num += EQUIPES; const consensus = num++; return { no, revision, ex, cartes, consensus };
});

const p = new pptxgen(); p.layout = 'LAYOUT_WIDE'; // 13,33 × 7,5 po
p.title = 'Le personnage du groupe';

// 1. Qui est Alex?
let s = p.addSlide(); s.background = { color: C.nuit };
s.addImage({ path: LOGO, x: 11.75, y: .4, w: 1.1, h: 1.1 });
s.addText('LE PERSONNAGE DU GROUPE', { x: .6, y: .45, w: 10, h: .5, fontFace: F, fontSize: 16, bold: true, color: 'F2B33D', charSpacing: 4 });
s.addText('Qui est Alex?', { x: .6, y: .9, w: 10, h: 1.1, fontFace: F, fontSize: 50, bold: true, color: 'FFFFFF' });
s.addText('On le décide ensemble, au début de l\'activité.', { x: .6, y: 1.95, w: 10, h: .5, fontFace: F, fontSize: 18, color: 'C9D8EA' });
[['Âge', 'Alex a … ans.'], ['En ce moment', 'En ce moment, Alex…'], ['Ce qu\'Alex adore', 'Alex adore…'], ['Un détail de plus', 'Écris un détail qui rend Alex vivant.']].forEach(([e, inv], k) => {
  const x = .6 + (k % 2) * 6.15, y = 2.8 + Math.floor(k / 2) * 2.15;
  s.addText(e, { x, y, w: 5.9, h: .4, fontFace: F, fontSize: 15, bold: true, color: 'F2B33D' });
  s.addText(inv, { x, y: y + .42, w: 5.9, h: 1.45, fontFace: F, fontSize: 20, italic: true, color: '8A8F99', valign: 'top', fill: { color: 'FFFFFF' }, margin: 12, shape: p.ShapeType.roundRect, rectRadius: .08 });
});

// 2. Comment ça marche
s = p.addSlide(); s.background = { color: C.creme };
s.addText('Comment ça marche', { x: .6, y: .45, w: 12, h: .9, fontFace: F, fontSize: 36, bold: true, color: C.bleu });
s.addText('Pour chaque couleur :', { x: .6, y: 1.35, w: 12, h: .5, fontFace: F, fontSize: 20, color: C.gris });
[['On révise ensemble', 'On clique sur chaque carré pour voir des exemples.'], ['En équipe de deux, puis tous ensemble', 'Chaque équipe remplit sa carte sur Alex, puis le groupe choisit ce qu\'il garde : le consensus.'], ['Plus tard, pour toi', 'Tu feras la même chose pour toi, sur une feuille.']].forEach(([t1, t2], k) => {
  const y = 2.1 + k * 1.55;
  s.addShape(p.ShapeType.ellipse, { x: .7, y, w: .8, h: .8, fill: { color: hex(data.notions[k].coul) } });
  s.addText(String(k + 1), { x: .7, y, w: .8, h: .8, align: 'center', valign: 'middle', fontFace: F, bold: true, fontSize: 26, color: 'FFFFFF' });
  s.addText(t1, { x: 1.75, y: y - .05, w: 10.5, h: .5, fontFace: F, fontSize: 24, bold: true, color: '1A1D24' });
  s.addText(t2, { x: 1.75, y: y + .42, w: 10.5, h: .5, fontFace: F, fontSize: 18, color: C.gris });
});
s.addText('Couleurs : ' + data.notions.map(no => no.nom).join(' · '), { x: .6, y: 6.7, w: 12, h: .45, fontFace: F, fontSize: 15, italic: true, color: C.gris });

// Carrés répartis dans une grille, selon le nombre d'éléments
const grille = (n, x0, y0, w, h) => {
  const cols = n <= 3 ? n : 3, rows = Math.ceil(n / cols), gap = .25;
  const cw = (w - gap * (cols - 1)) / cols, ch = (h - gap * (rows - 1)) / rows;
  return Array.from({ length: n }, (_, k) => { const r = Math.floor(k / cols), c = k % cols, rowN = Math.min(cols, n - r * cols);
    const dx = (cols - rowN) * (cw + gap) / 2; return { x: x0 + dx + c * (cw + gap), y: y0 + r * (ch + gap), w: cw, h: ch }; });
};

plan.forEach(({ no, revision, ex, cartes, consensus }) => {
  const coul = hex(no.coul);
  // Révision en grand groupe : un carré cliquable par élément
  s = p.addSlide(); s.background = { color: C.creme };
  s.addShape(p.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 1.25, fill: { color: coul } });
  s.addText('RÉVISION EN GRAND GROUPE', { x: .5, y: .15, w: 8, h: .4, fontFace: F, fontSize: 14, bold: true, color: 'FFFFFF', charSpacing: 3 });
  s.addText(no.nom, { x: .5, y: .5, w: 12, h: .65, fontFace: F, fontSize: 32, bold: true, color: 'FFFFFF' });
  s.addText('Cliquez sur un carré pour voir des exemples.', { x: .5, y: 1.45, w: 12, h: .45, fontFace: F, fontSize: 18, italic: true, color: C.gris });
  grille(no.elements.length, .5, 2.1, 12.3, 4.9).forEach((g, k) => {
    const el = no.elements[k];
    s.addShape(p.ShapeType.roundRect, { ...g, fill: { color: coul }, rectRadius: .12, hyperlink: { slide: ex[el.id], tooltip: 'Voir des exemples' } });
    s.addText([{ text: el.nom, options: { bold: true, fontSize: el.nom.length > 14 ? 23 : 28, breakLine: true } }, { text: el.def, options: { fontSize: 18, breakLine: true } }, { text: 'Voir des exemples →', options: { fontSize: 17, bold: true, hyperlink: { slide: ex[el.id] } } }],
      { ...g, fontFace: F, color: 'FFFFFF', valign: 'middle', align: 'center', margin: 14 });
  });
  // Diapos d'exemples : le visuel JPEG en plein écran, avec un bouton de retour
  no.elements.forEach(el => {
    s = p.addSlide();
    s.addImage({ path: path.join(ici, 'exemples', `${no.id}-${el.id}.jpg`), x: 0, y: 0, w: 13.33, h: 7.5 });
    s.addText('← Retour à la révision', { x: 9.9, y: .15, w: 3.2, h: .45, fontFace: F, fontSize: 14, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle',
      fill: { color: C.nuit }, shape: p.ShapeType.roundRect, rectRadius: .2, hyperlink: { slide: revision, tooltip: 'Retour à la révision' } });
    // Zone « Nos idées à nous » du visuel : une boîte où le groupe écrit ses propres exemples
    s.addText('Cliquez ici et ajoutez vos idées…', { x: 5.07, y: 5.8, w: 7.53, h: 1.18, fontFace: F, fontSize: 18, italic: true, color: '8A8F99', valign: 'top', margin: 4 });
  });
  // Cartes d'équipe sur Alex : les mêmes carrés, à remplir
  for (let e = 1; e <= EQUIPES; e++) {
    s = p.addSlide(); s.background = { color: C.creme };
    s.addShape(p.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 1.05, fill: { color: coul } });
    s.addText(`ÉQUIPE ${e}`, { x: .5, y: .12, w: 3, h: .35, fontFace: F, fontSize: 14, bold: true, color: 'FFFFFF', charSpacing: 3 });
    s.addText(`${no.nom} d'Alex`, { x: .5, y: .42, w: 7.6, h: .55, fontFace: F, fontSize: 26, bold: true, color: 'FFFFFF' });
    s.addText('Nos prénoms :', { x: 8.2, y: .3, w: 1.6, h: .45, fontFace: F, fontSize: 13, bold: true, color: 'FFFFFF', valign: 'middle' });
    s.addText('vos prénoms', { x: 9.8, y: .27, w: 3.1, h: .52, fontFace: F, fontSize: 14, italic: true, color: '8A8F99', valign: 'middle', fill: { color: 'FFFFFF' }, margin: 8 });
    s.addText(no.question, { x: .5, y: 1.15, w: 12, h: .45, fontFace: F, fontSize: 18, bold: true, color: coul });
    grille(no.elements.length, .5, 1.7, 12.3, 5.5).forEach((g, k) => {
      const el = no.elements[k];
      s.addShape(p.ShapeType.roundRect, { ...g, fill: { color: 'FFFFFF' }, line: { color: coul, width: 2.5 }, rectRadius: .1 });
      s.addText(el.nom, { x: g.x + .15, y: g.y + .1, w: g.w - .3, h: .45, fontFace: F, fontSize: 17, bold: true, color: coul });
      s.addText('Exemples →', { x: g.x + g.w - 1.75, y: g.y + g.h - .52, w: 1.6, h: .4, fontFace: F, fontSize: 12, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle',
        fill: { color: coul }, shape: p.ShapeType.roundRect, rectRadius: .2, hyperlink: { slide: ex[el.id], tooltip: 'Voir des exemples' } });
      s.addText(`Clique ici et écris pour Alex…`, { x: g.x + .15, y: g.y + .6, w: g.w - .3, h: g.h - 1.2, fontFace: F, fontSize: 16, italic: true, color: '8A8F99', valign: 'top', margin: 6 });
    });
  }
  // Consensus : ce que tout le groupe garde pour Alex
  s = p.addSlide(); s.background = { color: C.creme };
  s.addShape(p.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 1.05, fill: { color: coul } });
  s.addText('CONSENSUS · TOUT LE GROUPE', { x: .5, y: .12, w: 8, h: .35, fontFace: F, fontSize: 14, bold: true, color: 'FFFFFF', charSpacing: 3 });
  s.addText(`${no.nom} d'Alex : notre version`, { x: .5, y: .42, w: 12, h: .55, fontFace: F, fontSize: 26, bold: true, color: 'FFFFFF' });
  s.addText('On relit les cartes des équipes et on garde, pour chaque carré, ce qui décrit le mieux Alex.', { x: .5, y: 1.15, w: 12.3, h: .45, fontFace: F, fontSize: 17, italic: true, color: C.gris });
  grille(no.elements.length, .5, 1.7, 12.3, 5.5).forEach((g, k) => {
    const el = no.elements[k];
    s.addShape(p.ShapeType.roundRect, { ...g, fill: { color: 'FFFFFF' }, line: { color: coul, width: 3.5 }, rectRadius: .1 });
    s.addShape(p.ShapeType.rect, { x: g.x + .04, y: g.y + .04, w: g.w - .08, h: .5, fill: { color: coul } });
    s.addText(el.nom, { x: g.x + .15, y: g.y + .04, w: g.w - .3, h: .5, fontFace: F, fontSize: 17, bold: true, color: 'FFFFFF', valign: 'middle' });
    s.addText('Ce que le groupe retient…', { x: g.x + .15, y: g.y + .65, w: g.w - .3, h: g.h - .8, fontFace: F, fontSize: 16, italic: true, color: '8A8F99', valign: 'top', margin: 6 });
  });
});

// Alex prend forme
s = p.addSlide(); s.background = { color: C.nuit };
s.addText('Alex prend forme', { x: .6, y: .4, w: 12, h: .9, fontFace: F, fontSize: 40, bold: true, color: 'FFFFFF' });
s.addText('Ce que le groupe a découvert sur Alex, une couleur à la fois.', { x: .6, y: 1.2, w: 12, h: .45, fontFace: F, fontSize: 18, color: 'C9D8EA' });
data.notions.forEach((no, k) => {
  const x = .6 + k * 4.1, y = 1.95;
  s.addShape(p.ShapeType.rect, { x, y, w: 3.9, h: .55, fill: { color: hex(no.coul) } });
  s.addText(no.nom, { x, y, w: 3.9, h: .55, fontFace: F, fontSize: 16, bold: true, color: 'FFFFFF', margin: 8, valign: 'middle' });
  s.addText('À compléter ensemble…', { x, y: y + .55, w: 3.9, h: 4.1, fontFace: F, fontSize: 15, italic: true, color: '8A8F99', valign: 'top', fill: { color: 'FFFFFF' }, margin: 10 });
});

s.addText('Créer l\'infographie d\'Alex →', { x: 8.4, y: 6.8, w: 4.33, h: .5, fontFace: F, fontSize: 15, bold: true, color: C.nuit, align: 'center', valign: 'middle',
  fill: { color: 'F2B33D' }, shape: p.ShapeType.roundRect, rectRadius: .25, hyperlink: { url: 'https://le-personnage-du-groupe.netlify.app/#infographie', tooltip: 'Fabriquer le prompt de l\'infographie' } });
s.addText('Puis chacun·e fait son propre portrait, sur la feuille.', { x: .6, y: 6.8, w: 7.6, h: .5, fontFace: F, fontSize: 15, italic: true, color: 'C9D8EA', valign: 'middle' });

p.writeFile({ fileName: path.join(ici, 'Le-personnage-du-groupe.pptx') }).then(f => console.log('ok', f, '·', num - 1 + 1, 'diapos'));
