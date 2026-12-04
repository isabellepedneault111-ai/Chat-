// Génère Consignes-devoir-Teams.docx : texte à coller dans le devoir Teams (s'adresse aux élèves)
const fs = require('fs'), path = require('path');
const { Document, Packer, Paragraph, TextRun, ImageRun, AlignmentType, BorderStyle, LevelFormat, ExternalHyperlink } = require('docx');
const C = { bleu: '004983', lime: '7AA32B', gris: '596273' }, F = 'Calibri';
const t = (x, o = {}) => new TextRun({ text: x, font: F, ...o });
const rich = s => s.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(x => x.startsWith('**') ? t(x.slice(2, -2), { bold: true }) : t(x));
const num = s => new Paragraph({ children: typeof s === 'string' ? rich(s) : s, numbering: { reference: 'n', level: 0 }, spacing: { after: 120, line: 300 } });
const LIEN = 'https://mon-style-affirmation.netlify.app';
const doc = new Document({
  creator: 'Conseillère pédagogique, CFGA De La Jonquière', title: 'Consignes du devoir : Mon style d\'affirmation',
  styles: { default: { document: { run: { font: F, size: 24 } } } },
  numbering: { config: [{ reference: 'n', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 400, hanging: 320 } } } }] }] },
  sections: [{ properties: { page: { margin: { top: 1000, bottom: 1000, left: 1440, right: 1440 } } }, children: [
    new Paragraph({ children: [new ImageRun({ type: 'png', data: fs.readFileSync(path.join(__dirname, '..', 'z101', 'visuels', 'logo-cfga.png')), transformation: { width: 64, height: 64 } })], spacing: { after: 100 } }),
    new Paragraph({ children: [t('TEXTE À COLLER DANS LE DEVOIR TEAMS', { bold: true, size: 18, color: C.lime, characterSpacing: 30 })], spacing: { after: 60 } }),
    new Paragraph({ children: [t('Mon style d\'affirmation', { bold: true, size: 40, color: C.bleu })], spacing: { after: 200 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: C.lime, space: 6 } } }),
    num([t('Ouvre le questionnaire : '), new ExternalHyperlink({ link: LIEN, children: [t(LIEN, { color: '1F64A6', underline: {} })] })]),
    num('Réponds à ton rythme (environ 20 minutes). Réponds selon ce que tu ferais **vraiment**.'),
    num('À la fin, écris ton prénom et clique sur **Télécharger mon bilan (Word)**.'),
    num('Reviens ici, clique sur **Ajouter un travail**, puis **Charger à partir de cet appareil**, choisis ton fichier « Bilan-affirmation » et clique sur **Remettre**.'),
    new Paragraph({ children: [t('Ton enseignant·e lira ton bilan : écris seulement ce que tu es à l\'aise de partager.', { italics: true, color: C.gris })], spacing: { before: 200 } }),
  ] }],
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(path.join(__dirname, 'Consignes-devoir-Teams.docx'), b); console.log('ok'); });
