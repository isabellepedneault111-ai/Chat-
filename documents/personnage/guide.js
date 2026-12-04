// Génère Guide-personnage-du-groupe.docx (guide pour l'enseignant·e) : node guide.js
const fs = require('fs'), path = require('path');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType,
  HeadingLevel, BorderStyle, LevelFormat, Footer, PageNumber, TableLayoutType, ImageRun, VerticalAlign, ExternalHyperlink } = require('docx');

const C = { bleu: '004983', bleu2: '1F64A6', lime: '7AA32B', encre: '1A1D24', gris: '596273', ligne: 'C9CFD8', pale: 'EEF4E4' };
const FONT = 'Calibri', W = 9360;
const t = (text, o = {}) => new TextRun({ text, font: FONT, ...o });
const rich = (s, o = {}) => s.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(x => x.startsWith('**') ? t(x.slice(2, -2), { bold: true, ...o }) : t(x, o));
const p = (s, o = {}) => new Paragraph({ children: typeof s === 'string' ? rich(s) : s, spacing: { after: 100, line: 276 }, ...o });
const puce = s => new Paragraph({ children: rich(s), numbering: { reference: 'puces', level: 0 }, spacing: { after: 50, line: 264 } });
const h1 = s => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [t(s)], spacing: { before: 280, after: 120 }, keepNext: true,
  border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: C.lime, space: 4 } } });
const h2 = s => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [t(s)], spacing: { before: 180, after: 60 }, keepNext: true });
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
  ['Traits de personnalité', '1F64A6', 'Alex est curieux·se et patient·e, et rêve d\'ouvrir un petit café.', 'Au plateau de la cantine, une personne calme garde le cap quand il y a beaucoup de clients.', '« Quel mot décrit la façon d\'être d\'Alex? Qu\'est-ce qu\'Alex souhaite pour plus tard? »'],
  ['Habiletés', '5E8A1E', 'Alex sait réparer de petits meubles et organiser une cuisine.', 'Plier et classer les vêtements par taille au grenier demande une habileté organisationnelle.', '« Qu\'est-ce qu\'Alex fait bien avec ses mains? Avec les autres? Avec sa tête? »'],
  ['Expériences', 'B7790B', 'Alex a travaillé deux étés dans un dépanneur et a aidé sa grand-mère à la maison.', 'Avoir fait du bénévolat à une banque alimentaire aide à l\'atelier d\'ensachage.', '« Qu\'est-ce qu\'Alex a vécu en famille, à l\'école, au travail ou dans sa communauté? »'],
  ['Facteurs de délimitation', '6B4E9B', 'Alex a de la difficulté à se concentrer longtemps et se décourage vite quand ça va mal.', 'Une personne qui a de la difficulté à lire peut avoir besoin de pictogrammes sur sa fiche de tâche.', '« Qu\'est-ce qui pourrait ralentir Alex? Qu\'est-ce qui l\'aiderait malgré tout? »'],
  ['Motivation intrinsèque', 'C0502F', 'Alex est fier·ère quand une recette est réussie et aime apprendre de nouvelles choses.', 'Se sentir capable de servir un client seul·e donne envie de revenir.', '« Qu\'est-ce qu\'Alex ressent à l\'intérieur qui lui donne envie de continuer? »'],
  ['Motivation extrinsèque', '1F7A8C', 'Les encouragements de son intervenante et une attestation à la fin motivent Alex.', 'Un mot de reconnaissance d\'un membre du personnel après un service au centre.', '« Qui ou quoi, autour d\'Alex, l\'aide à avancer? »'],
];

const doc = new Document({
  creator: 'Conseillère pédagogique, CFGA De La Jonquière', title: 'Le personnage du groupe : guide d\'accompagnement',
  styles: { default: { document: { run: { font: FONT, size: 22, color: C.encre } } }, paragraphStyles: [
    { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 28, bold: true, color: C.bleu }, paragraph: { outlineLevel: 0 } },
    { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 23, bold: true, color: C.bleu2 }, paragraph: { outlineLevel: 1 } }] },
  numbering: { config: [{ reference: 'puces', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 300, hanging: 220 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1000, bottom: 1000, left: 1440, right: 1440 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [t('Le personnage du groupe · guide d\'accompagnement · page ', { size: 16, color: C.gris }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: C.gris })] })] }) },
    children: [
      new Paragraph({ children: [new ImageRun({ type: 'png', data: fs.readFileSync(path.join(__dirname, 'logo-160.png')), transformation: { width: 72, height: 72 } })], spacing: { after: 100 } }),
      p([t('PARTICIPATION SOCIALE · RÉVISION EN ÉQUIPE', { bold: true, size: 18, color: C.lime, characterSpacing: 30 })], { spacing: { after: 40 } }),
      p([t('Le personnage du groupe', { bold: true, size: 44, color: C.bleu })], { spacing: { after: 40 } }),
      p([t('Guide d\'accompagnement', { italics: true, size: 22, color: C.gris })], { spacing: { after: 200 } }),

      encadre('En bref', [
        'Les élèves révisent les **dispositions personnelles et sociales** et les **facteurs de motivation** en donnant vie, ensemble, à un personnage fictif : **Alex**.',
        'Chaque élève remplit une carte dans un **PowerPoint partagé** dans Teams. Ensemble, les 24 cartes forment le portrait complet d\'Alex. Chaque élève applique ensuite les notions à soi, en privé, dans son carnet.',
        '**Durée :** environ 70 minutes. **Matériel :** TNI, portables, PowerPoint dans les Fichiers de l\'équipe, fiche « Ma carte à moi » imprimée.',
      ]),

      h1('1. Les notions révisées'),
      p('Les cartes reprennent les savoirs essentiels du programme d\'études Participation sociale, tels qu\'ils ont été vus en classe.'),
      tableau([2900, 6460], ['Notion', 'Ce que précise le programme'], [
        ['**Traits de personnalité**', 'Aspirations, champs d\'intérêt; tempérament.'],
        ['**Habiletés**', 'Intellectuelles, sociales, manuelles, artistiques, organisationnelles.'],
        ['**Expériences**', 'Familiales, scolaires, professionnelles, socioculturelles.'],
        ['**Facteurs de délimitation**', 'Handicaps physiques, intellectuels; problèmes de santé, de comportement; difficultés d\'adaptation, d\'apprentissage; vulnérabilité émotionnelle; difficultés relationnelles.'],
        ['**Facteurs de motivation**', 'Efforts, persévérance; sentiment d\'appartenance, de compétence; soutien et aide. Les cartes les regroupent en motivation **intrinsèque** (de l\'intérieur) et **extrinsèque** (de l\'extérieur), comme vu en classe.'],
      ]),

      h1('2. Avant l\'activité'),
      puce('Déposer **« Le-personnage-du-groupe.pptx »** dans l\'onglet **Fichiers** de l\'équipe Teams des élèves.'),
      puce('Imprimer la fiche **« Ma carte à moi »**, une par élève, à coller dans le carnet.'),
      puce('Ouvrir la présentation au TNI : **le-personnage-du-groupe.netlify.app**, puis appuyer sur F pour le plein écran.'),
      puce('Vérifier que les portables sont chargés et que les élèves peuvent ouvrir Teams.'),

      h1('3. Déroulement'),
      tableau([1900, 1100, 6360], ['Moment', 'Durée', 'Ce qui se passe'], [
        ['**Le défi**', '3 min', 'La présentation montre Alex, encore une silhouette grise : « Chaque carte va lui donner une qualité, un souvenir, une raison d\'avancer. »'],
        ['**Qui est Alex?**', '5 min', 'Trois votes à main levée : l\'âge d\'Alex, pourquoi Alex revient aux études, ce qu\'Alex adore. Les choix sont tapés dans la première diapo du PowerPoint, au TNI.'],
        ['**Les six notions**', '5 min', 'Les six couleurs apparaissent une à une. On rappelle chaque notion en une phrase, avec un exemple dit à voix haute.'],
        ['**La pige**', '5 min', 'Chaque élève touche la boule au TNI pour piger son numéro de carte. La notion s\'affiche dans sa couleur.'],
        ['**Les cartes**', '25 min', 'Chaque élève ouvre le PowerPoint, trouve sa carte, lit l\'aide-mémoire et remplit les trois zones : la notion avec ses mots, un exemple chez Alex, un exemple de la vraie vie.'],
        ['**La révélation**', '15 min', 'On lit les cartes une couleur à la fois. Pour chaque couleur, le groupe résume en une phrase ce qu\'il a appris sur Alex, tapée dans la diapo « Alex prend forme ».'],
        ['**Et ensuite?**', '2 min', 'Ouverture sur la suite du cours : habitudes de vie, fonctionnement en groupe, milieux d\'appartenance.'],
        ['**Ma carte à moi**', '10 min', 'Chaque élève remplit sa fiche dans son carnet : les six notions appliquées à soi. Personne ne lit la fiche d\'un·e autre sans son accord.'],
      ]),

      h1('4. Exemples de cartes complétées'),
      p('Ces exemples peuvent être dits à voix haute pour débloquer un élève, sans lui donner la réponse de sa propre carte.', { keepNext: true }),
      tableau([2100, 2700, 2700, 1860], ['Notion', 'Chez Alex', 'Dans la vraie vie', 'Question de relance'],
        NOTIONS.map(([nom, coul, alex, vie, q]) => [[`**${nom}**`, coul], alex, vie, q])),

      h1('5. Points de vigilance'),
      puce('**Les facteurs de délimitation** s\'appliquent d\'abord à Alex : personne n\'a à parler de ses propres limites devant le groupe. Dans la fiche personnelle, cette case est facultative.'),
      puce('**Une carte incomplète** n\'est pas une erreur : « pas encore ». Pendant la révélation, le groupe peut l\'enrichir ensemble.'),
      puce('**Plus de 24 élèves :** deux élèves partagent une carte et se répartissent les zones. **Moins de 24 :** les cartes restantes se complètent pendant la révélation, ou on les saute.'),
      puce('**Un élève bloqué** suit l\'autonomie en cascade : relire l\'aide-mémoire, regarder une autre carte de la même couleur, demander à un·e pair, puis à la personne qui anime.'),

      h1('6. Questions d\'objectivation'),
      tableau([1900, 7460], ['Moment', 'Questions'], [
        ['**Avant**', '« Quelle notion vous semble déjà claire? Laquelle est encore floue? » (écrit dans la fiche)'],
        ['**Pendant**', '« Quelle carte d\'un·e autre élève vous a aidé·e à comprendre une notion? »'],
        ['**Après**', '« Qu\'avez-vous compris de nouveau? Votre motivation, en ce moment, est-elle surtout intrinsèque ou extrinsèque? »'],
      ]),

      h1('7. Pour aller plus loin'),
      puce('**Réutiliser Alex :** la diapo « Alex prend forme » devient une fiche-synthèse pour introduire la suite du cours, puis les composantes du projet (buts, partenaires, conditions de réussite).'),
      puce('**Garder des traces :** la fiche « Ma carte à moi » peut servir de pièce au portfolio de l\'élève ou de point de départ à une entrevue guidée.'),
      esp(),
      p([t('Liens', { bold: true, color: C.bleu })], { spacing: { after: 40 } }),
      lien('Présentation au TNI : le-personnage-du-groupe.netlify.app', 'https://le-personnage-du-groupe.netlify.app'),
      lien('Programme d\'études Participation sociale, ministère de l\'Éducation du Québec', 'https://cdn-contenu.quebec.ca/cdn-contenu/education/formation-generale-adultes/programmes/FGA-integration-sociale-programme-participation-sociale.pdf'),
    ],
  }],
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(path.join(__dirname, 'Guide-personnage-du-groupe.docx'), b); console.log('ok'); });
