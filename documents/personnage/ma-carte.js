// Génère Mon-portrait.docx : la version personnelle des cartes d'Alex, à imprimer
const fs = require('fs'), path = require('path');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType,
  BorderStyle, TableLayoutType, ImageRun, VerticalAlign, PageBreak } = require('docx');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'exemples.json'), 'utf8'));
const F = 'Calibri', W = 9360;
const C = { bleu: '004983', lime: '7AA32B', gris: '596273', ligne: 'C9CFD8' };
const MOI = { traits: 'Qui suis-je, au fond?', habiletes: 'Qu\'est-ce que je sais faire?', experiences: 'Qu\'est-ce que j\'ai vécu?' };
const hex = c => c.replace('#', '');
const t = (x, o = {}) => new TextRun({ text: x, font: F, ...o });
const p = (k, o = {}) => new Paragraph({ children: Array.isArray(k) ? k : [t(k)], spacing: { after: 80, line: 264 }, ...o });
const fine = { style: BorderStyle.SINGLE, size: 4, color: C.ligne };
const grid = { top: fine, bottom: fine, left: fine, right: fine, insideHorizontal: fine, insideVertical: fine };
// Lignes pointillées pour écrire (un petit paragraphe sans bordure entre deux lignes, sinon Word les fusionne)
const lignes = n => Array.from({ length: n }, () => [new Paragraph({ children: [t(' ')], spacing: { after: 0, line: 400 },
  border: { bottom: { style: BorderStyle.DOTTED, size: 6, color: '9AA2AE', space: 1 } } }), new Paragraph({ children: [t(' ', { size: 2 })], spacing: { after: 0, line: 60, lineRule: 'exact' } })]).flat();
const ecrire = (question, n = 2) => new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], layout: TableLayoutType.FIXED, borders: grid,
  rows: [new TableRow({ cantSplit: true, children: [new TableCell({ width: { size: W, type: WidthType.DXA }, margins: { top: 80, bottom: 120, left: 160, right: 160 },
    children: [p([t(question, { bold: true })], { spacing: { after: 40 } }), ...lignes(n)] })] })] });
const esp = (n = 80) => new Paragraph({ children: [], spacing: { after: n } });

// Une section par couleur : bandeau, puis un carré par élément avec quelques exemples et des lignes pour écrire
const section = (no, premier) => {
  const coul = hex(no.coul), bloc = [];
  bloc.push(new Paragraph({ pageBreakBefore: !premier, children: [], spacing: { after: 0 } }));
  bloc.push(new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], layout: TableLayoutType.FIXED,
    rows: [new TableRow({ children: [new TableCell({ width: { size: W, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, color: 'auto', fill: coul },
      margins: { top: 120, bottom: 120, left: 200, right: 200 }, borders: { top: fine, bottom: fine, left: fine, right: fine },
      children: [p([t(no.nom.toUpperCase(), { bold: true, color: 'FFFFFF', size: 30 })], { spacing: { after: 20 } }),
        p([t(MOI[no.id], { color: 'FFFFFF', italics: true })], { spacing: { after: 0 } })] })] })] }));
  bloc.push(esp(100));
  no.elements.forEach(el => {
    const ex = el.continuum ? el.exemples.map(x => x.replace('|', ' ou ')).slice(0, 4).join(' · ') : el.exemples.slice(0, 5).join(' · ');
    bloc.push(new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], layout: TableLayoutType.FIXED,
      borders: { top: { style: BorderStyle.SINGLE, size: 12, color: coul }, bottom: { style: BorderStyle.SINGLE, size: 12, color: coul }, left: { style: BorderStyle.SINGLE, size: 12, color: coul }, right: { style: BorderStyle.SINGLE, size: 12, color: coul } },
      rows: [new TableRow({ cantSplit: true, children: [new TableCell({ width: { size: W, type: WidthType.DXA }, margins: { top: 100, bottom: 120, left: 180, right: 180 },
        children: [p([t(el.nom, { bold: true, size: 26, color: coul }), t('   ' + el.def, { size: 19, color: C.gris })], { spacing: { after: 40 } }),
          p([t('Exemples : ', { bold: true, size: 18, color: coul }), t(ex + '…', { italics: true, size: 18, color: C.gris })], { spacing: { after: 40 } }),
          ...lignes(no.elements.length > 4 ? 2 : 3)] })] })] }));
    bloc.push(esp(120));
  });
  return bloc;
};

const doc = new Document({
  creator: 'Conseillère pédagogique, CFGA De La Jonquière', title: 'Mon portrait',
  styles: { default: { document: { run: { font: F, size: 22 } } } },
  sections: [{ properties: { page: { margin: { top: 800, bottom: 800, left: 1300, right: 1300 } } }, children: [
    new Paragraph({ children: [new ImageRun({ type: 'png', data: fs.readFileSync(path.join(__dirname, 'logo-160.png')), transformation: { width: 60, height: 60 } })], spacing: { after: 80 } }),
    p([t('LE PERSONNAGE DU GROUPE · MA VERSION À MOI', { bold: true, size: 18, color: C.lime, characterSpacing: 30 })], { spacing: { after: 40 } }),
    p([t('Mon portrait', { bold: true, size: 44, color: C.bleu })], { spacing: { after: 60 } }),
    p([t('En équipe, vous avez donné vie à Alex. Maintenant, fais la même chose pour toi. Cette feuille est pour toi : tu choisis ce que tu partages.', { italics: true, color: C.gris })], { spacing: { after: 140 } }),
    ecrire('Avant : quelle couleur te semble la plus naturelle à remplir pour toi? Pourquoi?', 2),
    esp(160),
    ...data.notions.flatMap((no, k) => section(no, k === 0)),
    new Paragraph({ pageBreakBefore: true, children: [], spacing: { after: 0 } }),
    p([t('Pour finir', { bold: true, size: 32, color: C.bleu })], { spacing: { after: 120 } }),
    ecrire('Après : qu\'est-ce que tu as découvert sur toi en faisant ton portrait?', 4), esp(160),
    ecrire('Entre Alex et toi : un point en commun, une différence.', 3), esp(160),
    ecrire('Une chose de ton portrait dont tu es fier·ère :', 3),
    p([t('Si je bloque : je regarde les exemples, puis la carte de mon équipe sur Alex, je demande à un·e pair, puis à mon enseignant·e.', { italics: true, size: 18, color: C.gris })], { spacing: { before: 160 } }),
  ] }],
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(path.join(__dirname, 'Mon-portrait.docx'), b); console.log('ok'); });
