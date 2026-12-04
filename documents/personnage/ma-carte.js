// Génère Ma-carte-a-moi.docx : fiche individuelle pour le carnet de l'élève
const fs = require('fs'), path = require('path');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType,
  BorderStyle, TableLayoutType, ImageRun, VerticalAlign } = require('docx');
const F = 'Calibri', W = 9360;
const C = { bleu: '004983', lime: '7AA32B', gris: '596273', ligne: 'C9CFD8' };
const t = (x, o = {}) => new TextRun({ text: x, font: F, ...o });
const p = (k, o = {}) => new Paragraph({ children: Array.isArray(k) ? k : [t(k)], spacing: { after: 80, line: 264 }, ...o });
const titre = x => new Paragraph({ children: [t(x, { bold: true, size: 26, color: C.bleu })], spacing: { before: 220, after: 80 }, keepNext: true,
  border: { bottom: { style: BorderStyle.SINGLE, size: 10, color: C.lime, space: 3 } } });
const fine = { style: BorderStyle.SINGLE, size: 4, color: C.ligne };
const grid = { top: fine, bottom: fine, left: fine, right: fine, insideHorizontal: fine, insideVertical: fine };
// Case d'écriture : lignes vides pour que l'élève écrive
const lignes = n => Array.from({ length: n }, () => new Paragraph({ children: [t(' ')], spacing: { after: 0, line: 360 } }));
const ecrire = (question, n = 3) => new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], layout: TableLayoutType.FIXED, borders: grid,
  rows: [new TableRow({ cantSplit: true, children: [new TableCell({ width: { size: W, type: WidthType.DXA }, margins: { top: 80, bottom: 80, left: 140, right: 140 },
    children: [p([t(question, { bold: true })], { spacing: { after: 40 } }), ...lignes(n)] })] })] });
const esp = () => new Paragraph({ children: [], spacing: { after: 60 } });

const NOTIONS = [
  ['Traits de personnalité', '1F64A6', 'Mes aspirations, mes champs d\'intérêt, mon tempérament.'],
  ['Habiletés', '5E8A1E', 'Ce que je sais faire : intellectuel, social, manuel, artistique, organisationnel.'],
  ['Expériences', 'B7790B', 'Ce que j\'ai vécu : en famille, à l\'école, au travail, dans ma communauté.'],
  ['Facteurs de délimitation', '6B4E9B', 'Ce qui peut me limiter ou me ralentir. Seulement si tu le souhaites : cette case est pour toi.'],
  ['Motivation intrinsèque', 'C0502F', 'Ce qui me pousse de l\'intérieur : plaisir, fierté, sentiment d\'être capable.'],
  ['Motivation extrinsèque', '1F7A8C', 'Ce qui me pousse de l\'extérieur : récompense, encouragements, soutien des autres.'],
];
const cW = [2700, 6660];
const tableau = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: cW, layout: TableLayoutType.FIXED, borders: grid,
  rows: NOTIONS.map(([nom, coul, aide]) => new TableRow({ cantSplit: true, children: [
    new TableCell({ width: { size: cW[0], type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, color: 'auto', fill: coul }, verticalAlign: VerticalAlign.TOP,
      margins: { top: 100, bottom: 100, left: 140, right: 140 },
      children: [p([t(nom, { bold: true, color: 'FFFFFF', size: 24 })], { spacing: { after: 60 } }), p([t(aide, { color: 'FFFFFF', size: 18 })], { spacing: { after: 0 } })] }),
    new TableCell({ width: { size: cW[1], type: WidthType.DXA }, margins: { top: 100, bottom: 100, left: 140, right: 140 },
      children: [p([t('Moi :', { bold: true, color: coul })], { spacing: { after: 0 } }), ...lignes(4)] }) ] })) });

const doc = new Document({
  creator: 'Conseillère pédagogique, CFGA De La Jonquière', title: 'Ma carte à moi',
  styles: { default: { document: { run: { font: F, size: 22 } } } },
  sections: [{ properties: { page: { margin: { top: 900, bottom: 900, left: 1440, right: 1440 } } }, children: [
    new Paragraph({ children: [new ImageRun({ type: 'png', data: fs.readFileSync(path.join(__dirname, 'logo-160.png')), transformation: { width: 60, height: 60 } })], spacing: { after: 80 } }),
    p([t('LE PERSONNAGE DU GROUPE · À COLLER DANS MON CARNET', { bold: true, size: 18, color: C.lime, characterSpacing: 30 })], { spacing: { after: 40 } }),
    p([t('Ma carte à moi', { bold: true, size: 44, color: C.bleu })], { spacing: { after: 60 } }),
    p([t('Tu as aidé à donner vie à Alex. Maintenant, applique les mêmes notions à toi. Cette carte est pour toi : tu choisis ce que tu partages.', { italics: true, color: C.gris })], { spacing: { after: 160 } }),
    titre('Avant'),
    ecrire('Une notion qui me semble déjà claire :', 1), esp(),
    ecrire('Une notion encore un peu floue pour moi :', 1),
    titre('Ma carte'),
    tableau,
    titre('Pendant'),
    ecrire('Une carte écrite par quelqu\'un d\'autre qui m\'a aidé·e à comprendre une notion. Laquelle, et pourquoi?', 2),
    titre('Après'),
    ecrire('Ce que j\'ai compris de nouveau :', 2), esp(),
    ecrire('En ce moment, ma motivation est surtout intrinsèque ou extrinsèque? Donne un exemple.', 2), esp(),
    ecrire('Une question qu\'il me reste :', 1),
    p([t('Si je bloque : je relis l\'aide-mémoire de ma carte, puis mes traces, je demande à un·e pair, je vois une personne-ressource du centre, puis mon enseignant·e.', { italics: true, size: 18, color: C.gris })], { spacing: { before: 160 } }),
  ] }],
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(path.join(__dirname, 'Ma-carte-a-moi.docx'), b); console.log('ok'); });
