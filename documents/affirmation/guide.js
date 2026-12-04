// Génère Guide-affirmation-de-soi.docx (guide pour l'enseignant·e) : node guide.js
const fs = require('fs'), path = require('path');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType,
  HeadingLevel, BorderStyle, LevelFormat, Footer, PageNumber, TableLayoutType, ImageRun, VerticalAlign, ExternalHyperlink } = require('docx');

const C = { bleu: '004983', bleu2: '1F64A6', lime: '7AA32B', encre: '1A1D24', gris: '596273', ligne: 'C9CFD8', pale: 'EEF4E4' };
const FONT = 'Calibri', W = 9360;
const LOGO = fs.readFileSync(path.join(__dirname, '..', 'z101', 'visuels', 'logo-cfga.png'));
const t = (text, o = {}) => new TextRun({ text, font: FONT, ...o });
const rich = (s, o = {}) => s.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(x => x.startsWith('**') ? t(x.slice(2, -2), { bold: true, ...o }) : t(x, o));
const p = (s, o = {}) => new Paragraph({ children: typeof s === 'string' ? rich(s) : s, spacing: { after: 100, line: 276 }, ...o });
const puce = s => new Paragraph({ children: rich(s), numbering: { reference: 'puces', level: 0 }, spacing: { after: 50, line: 264 } });
const h1 = (s, saut) => new Paragraph({ pageBreakBefore: !!saut, heading: HeadingLevel.HEADING_1, children: [t(s)], spacing: { before: 280, after: 120 }, keepNext: true,
  border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: C.lime, space: 4 } } });
const h2 = s => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [t(s)], spacing: { before: 180, after: 60 }, keepNext: true });
const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const fine = { style: BorderStyle.SINGLE, size: 4, color: C.ligne };
const grid = { top: fine, bottom: fine, left: fine, right: fine, insideHorizontal: fine, insideVertical: fine };
const cell = (kids, w, o = {}) => new TableCell({ width: { size: w, type: WidthType.DXA }, margins: { top: 80, bottom: 80, left: 120, right: 120 },
  shading: o.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: o.fill } : undefined, verticalAlign: VerticalAlign.TOP,
  children: typeof kids === 'string' ? [p(kids, { spacing: { after: 0, line: 252 } })] : kids });
const tableau = (widths, head, rows) => new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: widths, layout: TableLayoutType.FIXED, borders: grid, rows: [
  new TableRow({ tableHeader: true, children: head.map((h, i) => cell([p([t(h, { bold: true, color: 'FFFFFF' })], { spacing: { after: 0 } })], widths[i], { fill: C.bleu })) }),
  ...rows.map(r => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, widths[i], { fill: i === 0 ? C.pale : undefined })) })) ] });
const encadre = (titre, lignes) => new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], layout: TableLayoutType.FIXED,
  rows: [new TableRow({ cantSplit: true, children: [new TableCell({ width: { size: W, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.pale },
    margins: { top: 120, bottom: 80, left: 240, right: 200 }, borders: { top: NONE, bottom: NONE, right: NONE, left: { style: BorderStyle.SINGLE, size: 36, color: C.lime } },
    children: [p([t(titre, { bold: true, color: C.bleu })], { spacing: { after: 60 } }), ...lignes.map(l => p(l, { spacing: { after: 60 } }))] })] })] });
const lien = (texte, url) => new Paragraph({ spacing: { after: 60 }, numbering: { reference: 'puces', level: 0 },
  children: [new ExternalHyperlink({ link: url, children: [t(texte, { color: C.bleu2, underline: {} })] })] });

const ACTIVITES = [
  ['Le message au « je » en situations réelles', 'Stratégies d\'affirmation : affirmation au « je »; contrôle de ses propos',
    'L\'élève reprend la situation choisie dans son bilan et rédige son message dans son carnet : « Quand…, je me sens…, j\'aimerais… ». Exemple : « Quand le ménage du plateau reste à faire, je me sens dépassé·e. J\'aimerais qu\'on se le partage. » L\'élève peut ensuite le pratiquer à voix basse avec un·e pair, s\'il le souhaite.'],
  ['Banque de formulations pour dire non', 'Manifestations d\'une affirmation saine; établissement de ses limites',
    'L\'élève choisit dans une banque trois formulations qui lui ressemblent et les note dans son carnet : « Non merci, ça ne m\'intéresse pas. » « Je préfère ne pas le faire. » « Pas cette fois-ci, mais merci d\'avoir pensé à moi. » « J\'ai besoin d\'y réfléchir avant de répondre. »'],
  ['La sollicitation téléphonique', 'Types d\'affirmation (verbale); obstacles (peur de déplaire)',
    'Situation donnée en exemple dans le programme. L\'élève lit un court script d\'appel et écrit sa réponse en trois versions : effacement, agressivité, affirmation saine. Il ou elle encercle la version à garder et explique pourquoi.'],
  ['Le corps parle aussi', 'Types d\'affirmation (non verbale)',
    'L\'élève associe des descriptions de postures à une façon de réagir : regard au sol et épaules basses (effacement), doigt pointé et voix forte (agressivité), regard franc et voix calme (affirmation saine). Variante à deux, seulement pour les élèves volontaires : une personne prend une posture, l\'autre la nomme.'],
  ['Analyse d\'un cas fictif', 'Obstacles à l\'affirmation; manifestations saines et malsaines',
    'Un personnage fictif (par exemple, Marc, qui accepte toujours de faire les heures de ses collègues) permet de parler d\'affirmation sans que personne s\'expose. L\'élève nomme les obstacles de Marc, puis propose une réponse affirmée.'],
  ['Mes situations au plateau de travail', 'Lien entre le respect de soi et le respect d\'autrui',
    'Trois situations authentiques des plateaux : demander de l\'aide pour une tâche inconnue (« Pourriez-vous me montrer la première fois? »), refuser une tâche dangereuse, recevoir un commentaire sur son travail. L\'élève écrit ce qu\'il ou elle dirait.'],
  ['Le carnet de succès', 'Outils facilitateurs : carnet de succès, journal',
    'Chaque semaine, l\'élève note dans son carnet une situation où il ou elle s\'est affirmé·e, même petite : ce qui s\'est passé, ce que j\'ai dit, comment je me suis senti·e. Après quelques semaines, l\'élève relit ses traces et constate son progrès.'],
  ['Refaire le questionnaire plus tard', 'Autoévaluation; vision globale de soi',
    'Après quelques semaines, l\'élève refait le questionnaire et compare ses deux bilans dans son carnet. Question d\'objectivation : « Qu\'est-ce qui a changé dans ma façon de réagir? »'],
];

const doc = new Document({
  creator: 'Conseillère pédagogique, CFGA De La Jonquière', title: 'S\'affirmer sainement : guide d\'accompagnement',
  styles: { default: { document: { run: { font: FONT, size: 22, color: C.encre } } }, paragraphStyles: [
    { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 28, bold: true, color: C.bleu }, paragraph: { outlineLevel: 0 } },
    { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 23, bold: true, color: C.bleu2 }, paragraph: { outlineLevel: 1 } }] },
  numbering: { config: [{ reference: 'puces', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 300, hanging: 220 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1000, bottom: 1000, left: 1440, right: 1440 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [t('S\'affirmer sainement · guide d\'accompagnement · page ', { size: 16, color: C.gris }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: C.gris })] })] }) },
    children: [
      new Paragraph({ children: [new ImageRun({ type: 'png', data: LOGO, transformation: { width: 72, height: 72 } })], spacing: { after: 100 } }),
      p([t('PARTICIPATION SOCIALE · AFFIRMATION DE SOI', { bold: true, size: 18, color: C.lime, characterSpacing: 30 })], { spacing: { after: 40 } }),
      p([t('S\'affirmer sainement', { bold: true, size: 44, color: C.bleu })], { spacing: { after: 40 } }),
      p([t('Guide d\'accompagnement du questionnaire « Mon style d\'affirmation »', { italics: true, size: 22, color: C.gris })], { spacing: { after: 200 } }),

      encadre('En bref', [
        'Le questionnaire se fait **en autonomie, sur portable, en 20 minutes environ**. Le site n\'envoie ni n\'enregistre aucune réponse : l\'élève choisit ce qu\'il ou elle remet.',
        'Il aide les élèves à **différencier les types d\'affirmation de soi**, à reconnaître leurs **obstacles** et à pratiquer une **stratégie** : le message au « je ».',
        'À la fin, l\'élève **copie son bilan dans son carnet** ou le **télécharge en Word** pour le remettre dans un devoir Teams. C\'est un outil d\'exploration, pas une évaluation.',
      ]),

      h1('1. Ce que dit le programme officiel'),
      p('Dans le programme d\'études Participation sociale du ministère de l\'Éducation, l\'affirmation de soi est un **savoir essentiel du cours Réseau social sain**. La notion revient aussi dans d\'autres cours du programme : Sexualité et respect, Conduites à risque, Interactions au quotidien et Vie en cohabitation.'),
      h2('Les savoirs essentiels prescrits'),
      tableau([2700, 6660], ['Savoir', 'Contenu (programme officiel)'], [
        ['Types d\'affirmation de soi', 'Saine, malsaine; verbale, non verbale.'],
        ['Obstacles', 'Peur de ne pas être aimé, de déplaire, de blesser, de perdre; peur du jugement, de l\'échec, de l\'erreur; timidité.'],
        ['Manifestations d\'une affirmation saine', 'Expression de ses besoins, opinions, sentiments, goûts; respect de l\'autre.'],
        ['Manifestations d\'une affirmation malsaine', 'Effacement, reniement; dévalorisation; agressivité, inopportunité.'],
        ['Stratégies d\'affirmation', 'Écoute de ses émotions, ses sentiments; établissement de ses limites; affirmation au « je »; contrôle de ses propos, communication positive.'],
        ['Outils facilitateurs', 'Liste, questionnaire, journal intime, carnet de succès, boîte à estime, lecture.'],
      ]),
      p(' ', { spacing: { after: 40 } }),
      p('**Attente de fin de cours :** l\'adulte « différencie des types d\'affirmation de soi, nomme des obstacles pouvant la brimer et distingue les manifestations d\'une affirmation saine de celles d\'une affirmation malsaine ». Il ou elle « applique des stratégies d\'affirmation de soi » et établit des liens entre le respect de soi et le respect d\'autrui.'),

      h1('2. Comment le questionnaire couvre ces savoirs'),
      tableau([2500, 3360, 3500], ['Étape du questionnaire', 'Ce que fait l\'élève', 'Savoir visé'], [
        ['1. Avant', 'Dit comment il ou elle se sent face à l\'affirmation et la définit avec ses mots.', 'Objectivation de départ'],
        ['2. Situations', 'Choisit sa réaction dans 12 situations de la vie adulte (plateau, voisin, médecin, amis, famille).', 'Manifestations saines et malsaines : effacement, agressivité, inopportunité'],
        ['3. Verbal ou non verbal', 'Classe 8 exemples selon ce qui lui semble juste, sans rétroaction : les choix sont repris en discussion.', 'Types : verbale, non verbale; saine, malsaine'],
        ['4. Ce qui me freine', 'Coche ses obstacles et donne un exemple.', 'Obstacles à l\'affirmation'],
        ['5. Message au « je »', 'Rédige un message pour une vraie situation et lit cinq stratégies.', 'Stratégies d\'affirmation'],
        ['6. Bilan', 'Voit son profil, répond aux questions d\'objectivation, puis copie ou télécharge son bilan.', 'Outil facilitateur : questionnaire'],
      ]),
      p(' ', { spacing: { after: 40 } }),
      p('Les quatre réponses de chaque situation correspondent toujours à une affirmation saine, à l\'effacement, à l\'agressivité et à une réaction au mauvais moment (inopportunité). Leur ordre est mélangé pour éviter de deviner la réponse attendue.'),

      h1('3. Utiliser le questionnaire en classe'),
      puce('L\'élève ouvre le lien sur un portable et avance seul·e, à son rythme. Aucune animation en grand groupe n\'est nécessaire.'),
      puce('Le bilan montre des **façons de réagir**, jamais une étiquette : on peut toujours choisir une autre façon de faire.'),
      puce('L\'élève colle son bilan dans son **carnet**, pour garder toutes ses traces au même endroit.'),
      puce('Si un élève a besoin d\'aide, le questionnaire propose l\'autonomie en cascade : relire ses traces, pratiquer seul·e, en parler à un·e pair, voir une personne-ressource du centre, puis l\'enseignant·e.'),
      h2('Questions d\'objectivation pour un retour individuel'),
      puce('Avant : « Qu\'est-ce que s\'affirmer veut dire pour vous? »'),
      puce('Pendant : « Quelle situation vous a fait le plus réfléchir? Pourquoi? »'),
      puce('Après : « Dans quelle situation de votre vie aimeriez-vous essayer votre message au « je »? »'),

      h2('Remettre le bilan dans un devoir Teams'),
      p('Le bouton « Télécharger mon bilan (Word) » produit un document au nom de l\'élève, avec toutes ses réponses. Le prénom est facultatif, et le questionnaire prévient l\'élève que l\'enseignant·e lira le bilan remis.'),
      p('**Pour créer le devoir :**', { spacing: { after: 40 } }),
      puce('Dans l\'équipe Teams de la classe, ouvrir l\'onglet **Devoirs**, puis **Créer** et **Devoir**.'),
      puce('Titre suggéré : « Mon style d\'affirmation ». Coller les consignes et le lien du questionnaire dans les instructions.'),
      puce('Dans les paramètres, choisir de **publier les notifications dans le canal Réseau social sain**, pour que le devoir y apparaisse.'),
      puce('Ne pas attribuer de points : c\'est une démarche d\'exploration. Une date d\'échéance souple convient.'),
      p('**Ce que fait l\'élève :** faire le questionnaire, télécharger son bilan, ouvrir le devoir, cliquer sur **Ajouter un travail**, puis **Charger à partir de cet appareil**, choisir le fichier « Bilan-affirmation » et cliquer sur **Remettre**.', { spacing: { before: 60 } }),

      h1('4. Activités associées'),
      p('Chaque activité s\'appuie sur un savoir prescrit et se fait dans le carnet de l\'élève.', { keepNext: true }),
      tableau([2500, 2400, 4460], ['Activité', 'Savoir visé', 'Déroulement et exemples'], ACTIVITES.map(a => [`**${a[0]}**`, a[1], a[2]])),

      h1('5. Sources'),
      lien('Programme d\'études Participation sociale, ministère de l\'Éducation du Québec', 'https://cdn-contenu.quebec.ca/cdn-contenu/education/formation-generale-adultes/programmes/FGA-integration-sociale-programme-participation-sociale.pdf'),
      lien('Page du programme Participation sociale sur Québec.ca', 'https://www.quebec.ca/education/formation-professionnelle-education-adultes/formation-generale-adultes/programmes-formation-generale-adultes/participation-sociale'),
    ],
  }],
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(path.join(__dirname, 'Guide-affirmation-de-soi.docx'), b); console.log('ok'); });
