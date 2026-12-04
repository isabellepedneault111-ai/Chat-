// Génère Le-personnage-du-groupe.pptx : PowerPoint collaboratif (Teams) pour la révision
// Exécuter depuis un dossier où pptxgenjs est installé : node personnage-pptx.js <dossier de sortie>
const pptxgen = require('pptxgenjs');
const path = require('path');
const sortie = process.argv[2] || __dirname;
const LOGO = path.join(__dirname, 'logo-160.png');
const F = 'Segoe UI';
const C = { bleu: '004983', nuit: '0E2440', creme: 'F7F5EF', gris: '5B6474', ligne: 'C9CFD8' };

// Six notions, quatre cartes chacune (24 cartes)
const NOTIONS = [
  { nom: 'Traits de personnalité', coul: '1F64A6', aide: 'Ce qui fait qu\'Alex est Alex : ses aspirations (ce qu\'Alex souhaite), ses champs d\'intérêt (ce qui l\'intéresse) et son tempérament (sa façon d\'être : calme, énergique, réservé…).' },
  { nom: 'Habiletés', coul: '5E8A1E', aide: 'Ce qu\'Alex sait faire. Les habiletés peuvent être intellectuelles, sociales, manuelles, artistiques ou organisationnelles.' },
  { nom: 'Expériences', coul: 'B7790B', aide: 'Ce qu\'Alex a vécu : en famille, à l\'école, au travail ou dans sa communauté (culture, loisirs, bénévolat).' },
  { nom: 'Facteurs de délimitation', coul: '6B4E9B', aide: 'Ce qui peut limiter ou ralentir Alex : un problème de santé, une difficulté d\'apprentissage, une difficulté dans ses relations, une grande sensibilité aux émotions…' },
  { nom: 'Motivation intrinsèque', coul: 'C0502F', aide: 'Ce qui pousse Alex de l\'intérieur : le plaisir, la fierté, le sentiment d\'être capable, ses valeurs, l\'envie de persévérer.' },
  { nom: 'Motivation extrinsèque', coul: '1F7A8C', aide: 'Ce qui pousse Alex de l\'extérieur : une récompense, un salaire, les encouragements, le soutien et l\'aide des autres.' },
];

const p = new pptxgen(); p.layout = 'LAYOUT_WIDE'; // 13,33 × 7,5 po
p.title = 'Le personnage du groupe';

const zone = (s, x, y, w, h, etiquette, invite, coul) => {
  s.addText(etiquette, { x, y, w, h: .38, fontFace: F, fontSize: 14, bold: true, color: coul });
  s.addText(invite, { x, y: y + .4, w, h: h - .4, fontFace: F, fontSize: 18, italic: true, color: '8A8F99', valign: 'top',
    fill: { color: 'FFFFFF' }, line: { color: coul, width: 2 }, margin: 10, shape: p.ShapeType.roundRect, rectRadius: .08 });
};

// 1. Le décor : qui est Alex?
let s = p.addSlide(); s.background = { color: C.nuit };
s.addImage({ path: LOGO, x: 11.75, y: .4, w: 1.1, h: 1.1 });
s.addText('LE PERSONNAGE DU GROUPE', { x: .6, y: .45, w: 10, h: .5, fontFace: F, fontSize: 16, bold: true, color: 'F2B33D', charSpacing: 4 });
s.addText('Qui est Alex?', { x: .6, y: .9, w: 10, h: 1.1, fontFace: F, fontSize: 50, bold: true, color: 'FFFFFF' });
s.addText('On le décide ensemble, au début de l\'activité.', { x: .6, y: 1.95, w: 10, h: .5, fontFace: F, fontSize: 18, color: 'C9D8EA' });
[['Âge', 'Alex a … ans.'], ['Situation', 'Alex revient aux études pour…'], ['Ce qu\'Alex adore', 'Alex adore…'], ['Un détail de plus', 'Écris un détail qui rend Alex vivant.']].forEach(([e, inv], k) => {
  const x = .6 + (k % 2) * 6.15, y = 2.8 + Math.floor(k / 2) * 2.15;
  s.addText(e, { x, y, w: 5.9, h: .4, fontFace: F, fontSize: 15, bold: true, color: 'F2B33D' });
  s.addText(inv, { x, y: y + .42, w: 5.9, h: 1.45, fontFace: F, fontSize: 20, italic: true, color: '8A8F99', valign: 'top', fill: { color: 'FFFFFF' }, margin: 12, shape: p.ShapeType.roundRect, rectRadius: .08 });
});

// 2. Comment remplir ma carte
s = p.addSlide(); s.background = { color: C.creme };
s.addText('Comment remplir ma carte', { x: .6, y: .45, w: 12, h: .9, fontFace: F, fontSize: 36, bold: true, color: C.bleu });
['Trouve la carte dont tu as pigé le numéro.', 'Lis l\'aide-mémoire de ta notion.', 'Écris ce que la notion veut dire, avec tes mots.', 'Invente un exemple dans la vie d\'Alex.', 'Trouve un exemple dans la vraie vie : au plateau, au centre, dans le quartier.', 'Écris ton prénom en haut de ta carte.'].forEach((t, k) => {
  const y = 1.6 + k * .85;
  s.addShape(p.ShapeType.ellipse, { x: .7, y, w: .6, h: .6, fill: { color: NOTIONS[k].coul } });
  s.addText(String(k + 1), { x: .7, y, w: .6, h: .6, align: 'center', valign: 'middle', fontFace: F, bold: true, fontSize: 20, color: 'FFFFFF' });
  s.addText(t, { x: 1.55, y: y - .05, w: 11, h: .7, fontFace: F, fontSize: 22, valign: 'middle', color: '1A1D24' });
});
s.addText('Ne touche pas aux cartes des autres. Bloqué·e? Relis l\'aide-mémoire, puis demande à un·e pair.', { x: .7, y: 6.75, w: 12, h: .45, fontFace: F, fontSize: 15, italic: true, color: C.gris });

// 3. Les 24 cartes
let n = 0;
NOTIONS.forEach(no => {
  for (let k = 0; k < 4; k++) {
    n++; s = p.addSlide(); s.background = { color: C.creme };
    s.addShape(p.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 1.05, fill: { color: no.coul } });
    s.addText(`CARTE ${n}`, { x: .5, y: .12, w: 3, h: .35, fontFace: F, fontSize: 14, bold: true, color: 'FFFFFF', charSpacing: 3 });
    s.addText(no.nom, { x: .5, y: .42, w: 7.5, h: .55, fontFace: F, fontSize: 28, bold: true, color: 'FFFFFF' });
    s.addText('Carte remplie par :', { x: 8.2, y: .3, w: 1.9, h: .45, fontFace: F, fontSize: 13, bold: true, color: 'FFFFFF', valign: 'middle' });
    s.addText('ton prénom', { x: 10.1, y: .27, w: 2.8, h: .52, fontFace: F, fontSize: 15, italic: true, color: '8A8F99', valign: 'middle', fill: { color: 'FFFFFF' }, margin: 8 });
    s.addText([{ text: 'Aide-mémoire : ', options: { bold: true, color: no.coul } }, { text: no.aide, options: { color: '3A4050' } }],
      { x: .5, y: 1.2, w: 12.3, h: .8, fontFace: F, fontSize: 14, valign: 'middle', fill: { color: 'FFFFFF' }, line: { color: C.ligne, width: 1 }, margin: 10 });
    zone(s, .5, 2.15, 12.3, 1.45, 'Ce que ça veut dire, avec mes mots', 'Clique ici et écris…', no.coul);
    zone(s, .5, 3.75, 6.05, 3.35, 'Chez Alex : un exemple', 'Clique ici et invente un exemple dans la vie d\'Alex…', no.coul);
    zone(s, 6.75, 3.75, 6.05, 3.35, 'Dans la vraie vie : un exemple', 'Clique ici et écris un exemple de la vraie vie…', no.coul);
  }
});

// 4. Alex prend forme
s = p.addSlide(); s.background = { color: C.nuit };
s.addText('Alex prend forme', { x: .6, y: .4, w: 12, h: .9, fontFace: F, fontSize: 40, bold: true, color: 'FFFFFF' });
s.addText('Ce que le groupe a découvert sur Alex, une notion à la fois.', { x: .6, y: 1.2, w: 12, h: .45, fontFace: F, fontSize: 18, color: 'C9D8EA' });
NOTIONS.forEach((no, k) => {
  const x = .6 + (k % 3) * 4.1, y = 1.95 + Math.floor(k / 3) * 2.65;
  s.addShape(p.ShapeType.rect, { x, y, w: 3.9, h: .5, fill: { color: no.coul } });
  s.addText(no.nom, { x, y, w: 3.9, h: .5, fontFace: F, fontSize: 15, bold: true, color: 'FFFFFF', margin: 8, valign: 'middle' });
  s.addText('À compléter ensemble…', { x, y: y + .5, w: 3.9, h: 1.95, fontFace: F, fontSize: 15, italic: true, color: '8A8F99', valign: 'top', fill: { color: 'FFFFFF' }, margin: 10 });
});

// 5. Et maintenant?
s = p.addSlide(); s.background = { color: C.creme };
s.addText('Qu\'est-ce qui manque encore à Alex?', { x: .6, y: .5, w: 12, h: .9, fontFace: F, fontSize: 36, bold: true, color: C.bleu });
s.addText('Pour bâtir son projet, Alex a aussi besoin de bonnes habitudes de vie, de savoir fonctionner en groupe et de milieux où se sentir chez soi. On y arrive bientôt!', { x: .6, y: 1.45, w: 12, h: .9, fontFace: F, fontSize: 18, color: C.gris });
s.addText('Écrivez ici vos idées…', { x: .6, y: 2.6, w: 12.1, h: 4.3, fontFace: F, fontSize: 20, italic: true, color: '8A8F99', valign: 'top', fill: { color: 'FFFFFF' }, line: { color: C.bleu, width: 2 }, margin: 14 });

p.writeFile({ fileName: path.join(sortie, 'Le-personnage-du-groupe.pptx') }).then(f => console.log('ok', f));
