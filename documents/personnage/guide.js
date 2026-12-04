// Génère Guide-personnage-du-groupe.docx (guide pour l'enseignant·e) : node guide.js
const fs = require('fs'), path = require('path');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType,
  HeadingLevel, BorderStyle, LevelFormat, Footer, PageNumber, TableLayoutType, ImageRun, VerticalAlign, ExternalHyperlink } = require('docx');

const C = { bleu: '004983', bleu2: '1F64A6', lime: '7AA32B', encre: '1A1D24', gris: '596273', ligne: 'C9CFD8', pale: 'EEF4E4' };
const { CORPS, DEMI, TITRE, fonts } = require('./polices');
const FONT = CORPS, W = 9360;
const t = (text, o = {}) => { const { bold, ...r } = o; return new TextRun({ text, font: bold ? DEMI : FONT, ...r }); };
const rich = (s, o = {}) => s.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(x => x.startsWith('**') ? t(x.slice(2, -2), { bold: true, ...o }) : t(x, o));
const p = (s, o = {}) => new Paragraph({ children: typeof s === 'string' ? rich(s) : s, spacing: { after: 100, line: 276 }, ...o });
const puce = s => new Paragraph({ children: rich(s), numbering: { reference: 'puces', level: 0 }, spacing: { after: 50, line: 264 } });
const h1 = s => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: s, font: TITRE, size: 28, color: C.bleu })], spacing: { before: 280, after: 120 }, keepNext: true,
  border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: C.lime, space: 4 } } });
const h2 = s => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: s, font: TITRE, size: 22, color: C.bleu2 })], spacing: { before: 180, after: 60 }, keepNext: true });
const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const fine = { style: BorderStyle.SINGLE, size: 4, color: C.ligne };
const grid = { top: fine, bottom: fine, left: fine, right: fine, insideHorizontal: fine, insideVertical: fine };
const cell = (kids, w, fill, couleurTexte) => new TableCell({ width: { size: w, type: WidthType.DXA }, margins: { top: 80, bottom: 80, left: 120, right: 120 },
  shading: fill ? { type: ShadingType.CLEAR, color: 'auto', fill } : undefined, verticalAlign: VerticalAlign.TOP,
  children: typeof kids === 'string' ? [p(rich(kids, couleurTexte ? { color: couleurTexte } : {}), { spacing: { after: 0, line: 252 } })] : kids });
const tableau = (widths, head, rows, col1 = C.pale) => new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: widths, layout: TableLayoutType.FIXED, borders: grid, rows: [
  new TableRow({ tableHeader: true, children: head.map((h, i) => cell([p([t(h, { bold: true, color: 'FFFFFF' })], { spacing: { after: 0 } })], widths[i], C.bleu)) }),
  ...rows.map(r => new TableRow({ cantSplit: true, children: r.map((c, i) => Array.isArray(c) ? cell(c[0], widths[i], c[1], 'FFFFFF') : cell(c, widths[i], i === 0 ? col1 : undefined)) })) ] });
const encadre = (titre, lignes) => new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], layout: TableLayoutType.FIXED,
  rows: [new TableRow({ cantSplit: true, children: [new TableCell({ width: { size: W, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.pale },
    margins: { top: 120, bottom: 80, left: 240, right: 200 }, borders: { top: NONE, bottom: NONE, right: NONE, left: { style: BorderStyle.SINGLE, size: 36, color: C.lime } },
    children: [p([t(titre, { bold: true, color: C.bleu })], { spacing: { after: 60 } }), ...lignes.map(l => p(l, { spacing: { after: 60 } }))] })] })] });
const esp = () => new Paragraph({ children: [], spacing: { after: 80 } });
const lien = (texte, url) => new Paragraph({ spacing: { after: 60 }, numbering: { reference: 'puces', level: 0 },
  children: [new ExternalHyperlink({ link: url, children: [t(texte, { color: C.bleu2, underline: {} })] })] });

const NOTIONS = [
  ['Traits de personnalité', '1F64A6', 'Alex rêve d\'avoir son appart (aspiration), adore la cuisine (champ d\'intérêt) et est plutôt calme et jasant·e (tempérament).', '« Qu\'est-ce qu\'Alex souhaite pour sa vie? Qu\'est-ce qu\'Alex aime faire de son temps? Calme ou énergique? »'],
  ['Habiletés', '5E8A1E', 'Alex calcule vite la monnaie (intellectuelle), sait calmer une chicane (sociale) et répare des vélos (manuelle).', '« Qu\'est-ce qu\'Alex fait bien avec sa tête? Avec les autres? Avec ses mains? Pour créer? Pour s\'organiser? »'],
  ['Expériences', 'B7790B', 'Alex garde ses petits frères (en famille), a fait une présentation orale réussie (à l\'école), a travaillé au dépanneur (au travail), va à la maison des jeunes (dans sa communauté).', '« Qu\'est-ce qu\'Alex a vécu en famille? À l\'école? Au travail? Dans sa communauté? »'],
];

const doc = new Document({
  creator: 'Conseillère pédagogique, CFGA De La Jonquière', title: 'Le personnage du groupe : guide d\'accompagnement',
  fonts, styles: { default: { document: { run: { font: FONT, size: 20, color: C.encre } } }, paragraphStyles: [
    { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: TITRE, size: 28, color: C.bleu }, paragraph: { outlineLevel: 0 } },
    { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: TITRE, size: 22, color: C.bleu2 }, paragraph: { outlineLevel: 1 } }] },
  numbering: { config: [{ reference: 'puces', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 300, hanging: 220 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1000, bottom: 1000, left: 1440, right: 1440 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [t('Le personnage du groupe · guide d\'accompagnement · page ', { size: 16, color: C.gris }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: C.gris })] })] }) },
    children: [
      new Paragraph({ children: [new ImageRun({ type: 'png', data: fs.readFileSync(path.join(__dirname, 'logo-160.png')), transformation: { width: 72, height: 72 } })], spacing: { after: 100 } }),
      p([t('PARTICIPATION SOCIALE · RÉVISION EN ÉQUIPE', { bold: true, size: 18, color: C.lime, characterSpacing: 30 })], { spacing: { after: 40 } }),
      p([new TextRun({ text: 'Le personnage du groupe', font: TITRE, size: 44, color: C.bleu })], { spacing: { after: 40 } }),
      p([t('Guide d\'accompagnement', { italics: true, size: 22, color: C.gris })], { spacing: { after: 200 } }),

      encadre('En bref', [
        'Les élèves révisent trois notions, **une couleur à la fois** : les **traits de personnalité**, les **habiletés** et les **expériences**. Le groupe invente ensemble un personnage fictif, **Alex**, puis lui donne vie.',
        'Pour chaque couleur : **révision en grand groupe** (on clique sur chaque carré pour voir des exemples et on ajoute les idées du groupe), **travail en équipe de deux** sur la carte d\'Alex, puis **consensus** : le groupe choisit ce qu\'il garde. À la fin, chaque élève fait **son propre portrait** sur une feuille imprimée, avec les mêmes carrés.',
        '**Un seul PowerPoint pour les deux groupes :** les deux cours construisent le même Alex, dans le même fichier. **Durée :** environ 85 minutes pour Alex, et 20 minutes pour le portrait personnel. **Matériel :** TNI, portables, le PowerPoint dans les Fichiers de l\'équipe Teams, la feuille « Mon portrait » imprimée.',
      ]),

      h1('1. Les notions révisées'),
      p('Les carrés reprennent les éléments du programme d\'études Participation sociale, tels qu\'ils sont présentés aux élèves.'),
      tableau([2900, 6460], ['Couleur', 'Les carrés'], [
        [['**Traits de personnalité**', '1F64A6'], 'Aspirations · Champs d\'intérêt · Tempérament'],
        [['**Habiletés**', '5E8A1E'], 'Intellectuelles · Sociales · Manuelles · Artistiques · Organisationnelles'],
        [['**Expériences**', 'B7790B'], 'En famille · À l\'école · Au travail · Dans ma communauté (familiales, scolaires, professionnelles, socioculturelles)'],
      ]),
      p('Chaque carré mène à un visuel d\'exemples pensés pour des jeunes de 16 à 24 ans : avoir son appart, obtenir son permis, un emploi au dépanneur, la maison des jeunes, etc. Les élèves ne reformulent jamais les définitions : ils les appliquent directement à Alex, puis à eux-mêmes.', { spacing: { before: 100, after: 100 } }),

      h1('2. Avant l\'activité'),
      puce('**Un seul PowerPoint pour tout le monde.** Le déposer une seule fois dans les Fichiers de l\'équipe Teams. Les deux groupes y travaillent : le premier cours lance Alex, le deuxième le découvre et le complète.'),
      puce('**Former les équipes :** 9 équipes de deux pour les 18 élèves. Le PowerPoint contient 9 cartes par couleur (Équipe 1 à 9). Exemple : les équipes 1 à 5 pour le premier cours, 6 à 9 pour le deuxième. Les élèves écrivent leurs prénoms sur leur carte. Les cartes en trop restent vides.'),
      puce('**Imprimer** la feuille « Mon portrait » (PDF), une par élève : 4 pages, une couleur par page, recto verso possible.'),
      puce('**Tester les liens au TNI :** en mode diaporama, un clic sur un carré ouvre les exemples, et le bouton « Retour à la révision » ramène au tableau des carrés.'),

      h1('3. Déroulement'),
      tableau([2100, 1100, 6160], ['Moment', 'Durée', 'Ce qui se passe'], [
        ['**Qui est Alex?**', '5 min', 'Le groupe décide à main levée l\'âge d\'Alex, ce qu\'Alex vit en ce moment, ce qu\'Alex adore et un détail de plus. On tape les réponses dans la diapo 1.'],
        ['**Comment ça marche**', '2 min', 'On présente le rythme : révision ensemble, travail en équipe de deux, puis, plus tard, chacun pour soi.'],
        [['**Traits de personnalité**', '1F64A6'], '22 min', '**Révision (7 min) :** on clique sur Aspirations, Champs d\'intérêt et Tempérament; on lit les exemples et on tape les idées du groupe dans la zone « Nos idées à nous ». **En équipe (10 min) :** chaque équipe remplit sa carte « Traits de personnalité d\'Alex ». Les boutons « Exemples » restent accessibles. **Consensus (5 min) :** on relit les cartes et on tape, dans la diapo « notre version », ce que le groupe garde.'],
        [['**Habiletés**', '5E8A1E'], '24 min', 'Même rythme : révision des cinq carrés, carte d\'équipe, consensus.'],
        [['**Expériences**', 'B7790B'], '22 min', 'Même rythme : révision des quatre carrés, carte d\'équipe, consensus.'],
        ['**Alex prend forme**', '8 min', 'À partir des trois diapos de consensus, le groupe résume Alex en deux ou trois idées par couleur, tapées dans la dernière diapo. Le deuxième cours peut relire ce que le premier a écrit et le compléter.'],
        ['**Mon portrait**', '20 min', 'Chaque élève remplit sa feuille : les mêmes carrés, appliqués à soi, avec des exemples sous chaque carré et une échelle à encercler pour le tempérament. Personne ne lit la feuille d\'un·e autre sans son accord.'],
      ]),

      h1('4. Pour relancer une équipe'),
      p('Ces exemples peuvent être dits à voix haute pour débloquer une équipe, sans lui donner la réponse.', { keepNext: true }),
      tableau([2300, 3800, 3260], ['Couleur', 'Exemple chez Alex', 'Question de relance'],
        NOTIONS.map(([nom, coul, alex, q]) => [[`**${nom}**`, coul], alex, q])),

      h1('5. L\'infographie d\'Alex'),
      p('Une fois les cartes remplies, Alex peut devenir une infographie à afficher en classe.'),
      puce('Sur la page **le-personnage-du-groupe.netlify.app**, section « L\'infographie d\'Alex », transcrire les idées des équipes dans les cases (on peut copier-coller du PowerPoint).'),
      puce('Choisir un style (affiche, bande dessinée, carte mentale, fiche de personnage de jeu vidéo), puis cliquer sur **« Créer le prompt »** et **« Copier le prompt »**.'),
      puce('Coller le prompt dans **Gemini** ou **ChatGPT**, avec le compte permis par le centre pour la création d\'images.'),
      puce('**Si des mots sortent mal écrits :** répondre « Corrige l\'orthographe des mots en français, sans changer le reste. » Variante : projeter l\'image et demander aux élèves de repérer les fautes ou ce qui manque par rapport aux cartes.'),
      p('Les cases restent remplies sur l\'ordinateur utilisé, même si la page est fermée. Le bouton « Tout effacer » permet de recommencer avec l\'autre cours.', { spacing: { before: 80 } }),

      h1('6. Points de vigilance'),
      puce('**Alex d\'abord, soi ensuite :** le personnage fictif permet de réviser sans s\'exposer. Dans « Mon portrait », chaque élève choisit ce qu\'il ou elle partage.'),
      puce('**Une carte incomplète** n\'est pas une erreur : « pas encore ». Pendant le consensus, le groupe peut l\'enrichir ensemble.'),
      puce('**Deux groupes, un seul Alex :** au début du deuxième cours, prendre deux minutes pour relire ce que le premier groupe a écrit. Les élèves ajoutent leurs idées sans effacer celles des autres.'),
      puce('**Le tempérament** se décrit en nuances : « plutôt calme », « un peu des deux ». Les barres du visuel d\'exemples aident à le montrer.'),
      puce('**Une équipe bloquée** suit l\'autonomie en cascade : cliquer sur « Exemples », regarder la carte d\'une autre équipe, demander à un·e pair, puis à la personne qui anime.'),

      h1('7. Questions d\'objectivation'),
      tableau([1900, 7460], ['Moment', 'Questions'], [
        ['**Avant**', '« Quelle couleur vous semble la plus naturelle à remplir? Laquelle est encore floue? »'],
        ['**Pendant**', '« Quel exemple d\'une autre équipe vous a aidé·e à comprendre une notion? »'],
        ['**Après**', '« Qu\'avez-vous découvert sur vous en faisant votre portrait? Quel point commun avez-vous avec Alex? »'],
      ]),

      h1('8. Pour aller plus loin'),
      puce('**La suite d\'Alex :** les facteurs de délimitation et les facteurs de motivation pourront être révisés plus tard avec le même personnage et le même format.'),
      puce('**Garder des traces :** la feuille « Mon portrait » peut servir de pièce au portfolio de l\'élève ou de point de départ à une entrevue guidée.'),
      esp(),
      p([t('Liens', { bold: true, color: C.bleu })], { spacing: { after: 40 } }),
      lien('Fichiers et fabrique d\'infographie : le-personnage-du-groupe.netlify.app', 'https://le-personnage-du-groupe.netlify.app'),
      lien('Programme d\'études Participation sociale, ministère de l\'Éducation du Québec', 'https://cdn-contenu.quebec.ca/cdn-contenu/education/formation-generale-adultes/programmes/FGA-integration-sociale-programme-participation-sociale.pdf'),
    ],
  }],
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(path.join(__dirname, 'Guide-personnage-du-groupe.docx'), b); console.log('ok'); });
