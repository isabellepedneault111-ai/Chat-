// Tout le contenu pédagogique et musical est ici, séparé du code.
// Pour ajouter un exercice, une progression, une piste ou un défi : modifier ce fichier seulement.
// (Voir .claude/skills/diapason/SKILL.md pour le format détaillé.)

// Les modules de la voix (accord, miroir, tessiture…) : leur nom, leur couleur et leur promesse en une phrase.
export const MODULES = [
  { id: 'accord', num: '★', name: 'Voix + piano', color: 'var(--rec)', tagline: 'Les claviers de Frog coachent la voix de Zaza, accord par accord.' },
  { id: 'miroir', num: '01', name: 'Miroir', color: 'var(--c-miroir)', tagline: 'La voix, dessinée en direct.' },
  { id: 'tessiture', num: '02', name: 'Empreinte', color: 'var(--c-empreinte)', tagline: 'L’étendue de chaque voix, et la zone du duo.' },
  { id: 'gym', num: '03', name: 'Gym vocal', color: 'var(--c-gym)', tagline: 'Échauffements transposés, notés en direct.' },
  { id: 'mots', num: '04', name: 'Mots sur la grille', color: 'var(--c-paroles)', tagline: 'Un thème, tes mots-clés : des lignes qui tombent sur les temps et les accords, chantées.' },
  { id: 'labo', num: '∿', name: 'Le labo', color: 'var(--c-labo)', tagline: 'Rythme ↔ note : quand un polyrythme devient un accord.' },
  { id: 'cathedrale', num: '✶', name: 'La cathédrale', color: 'var(--c-labo)', tagline: 'Quelques nombres, tout un orchestre.' },
  { id: 'studio', num: '', name: 'Jouer', color: 'var(--c-studio)', tagline: 'Beat, accords, instrument, scène, clip.' },
  { id: 'paroles', num: '', name: 'Paroles', color: 'var(--c-paroles)', tagline: 'Syllabes, rimes, synonymes : écrire pour être chanté.' },
  { id: 'carnet', num: '', name: 'Le mur', color: 'var(--c-carnet)', tagline: 'Toutes nos idées, et où elles s’en vont.' },
  { id: 'relais', num: '', name: 'Nos échanges', color: 'var(--rec)', tagline: 'Se lancer des sons entre deux sessions, et répondre par-dessus.' },
  { id: 'jeux', num: '', name: 'Le grimoire', color: 'var(--c-paroles)', tagline: 'Rituels d’écriture : nos mots, une carte tirée dans les braises, le cadavre exquis.' },
  { id: 'coffre', num: '', name: 'Le coffre', color: 'var(--rec)', tagline: 'Nos petites perles : le mot d’accueil, la visite, ce qu’on y dépose.' },
  { id: 'lexique', num: '', name: 'Notre lexique', color: 'var(--rec)', tagline: 'Les mots de FLIP, et ce qu’ils font bouger.' },
  { id: 'ecrire', num: '', name: 'Écrire', color: 'var(--c-paroles)', tagline: 'Notre journal, la séance d’atelier, le grimoire, les paroles.' },
  { id: 'atelier', num: '', name: 'Séance d’atelier', color: 'var(--c-paroles)', tagline: 'Quatre temps guidés pour écrire.' },
  { id: 'bilan', num: '', name: 'Notre bilan', color: 'var(--rec)', tagline: 'Où on est rendus, et ce que la recherche dit de faire ensuite.' },
  { id: 'session', num: '', name: 'Session', color: 'var(--rec)', tagline: 'La séance guidée, du check-in à la prise.' },
];

// Étendues indicatives (MIDI). Un portrait du jour, jamais une étiquette.
export const VOICE_TYPES = [
  { id: 'basse', name: 'Basse', low: 40, high: 64, desc: 'Une voix qui résonne dans le grave, chaude et profonde. Elle porte l’harmonie comme les fondations d’une maison.' },
  { id: 'baryton', name: 'Baryton', low: 45, high: 69, desc: 'Le registre du milieu des voix graves : polyvalent, idéal en pop, folk et rock. Une voix qui raconte.' },
  { id: 'tenor', name: 'Ténor', low: 48, high: 72, desc: 'Une voix grave qui aime monter. Brillante dans les refrains qui « décollent ».' },
  { id: 'alto', name: 'Alto', low: 53, high: 77, desc: 'Une voix aiguë riche dans le médium, avec de l’épaisseur. Parfaite en soul, R&B et harmonies.' },
  { id: 'mezzo', name: 'Mezzo', low: 57, high: 81, desc: 'Une voix aiguë souple et lumineuse, très mélodique.' },
  { id: 'soprano', name: 'Soprano', low: 60, high: 84, desc: 'Une voix haut perchée et légère, qui brille dans les mélodies aériennes. Le soutien du souffle est sa meilleure amie.' },
];

// pattern : [demi-tons depuis la note de départ, durée en temps]
export const EXERCISES = [
  {
    id: 'sirene', name: 'La sirène', level: 'Échauffement', but: 'reveil', syl: 'ou', bpm: 70,
    pattern: [[0, 1], [4, 1], [7, 1], [12, 2], [7, 1], [4, 1], [0, 2]],
    tip: 'Pense « ouuuu » comme une sirène de pompier. Garde le menton à l’horizontale : c’est le son qui monte, pas ta tête.',
  },
  {
    id: 'cinq', name: 'Escalier de 5', level: 'Débutant', but: 'justesse', syl: 'ma-mé-mi-mo-mou-mo-mi-mé-ma', bpm: 90,
    pattern: [[0, 1], [2, 1], [4, 1], [5, 1], [7, 2], [5, 1], [4, 1], [2, 1], [0, 2]],
    tip: 'Une syllabe par marche : « ma-mé-mi-mo-mou ». La mâchoire reste molle, comme si tu bâillais un peu.',
  },
  {
    id: 'arpege', name: 'Arpège majeur', level: 'Intermédiaire', but: 'aigus', syl: 'yo', bpm: 84,
    pattern: [[0, 1], [4, 1], [7, 1], [12, 2], [7, 1], [4, 1], [0, 2]],
    tip: 'En montant, imagine que le son « plonge » vers l’avant au lieu de grimper. Le ventre soutient, la gorge reste libre.',
  },
  {
    id: 'riff', name: 'Riff R&B', level: 'Avancé', but: 'impro', syl: 'ya', bpm: 100,
    pattern: [[0, 0.5], [3, 0.5], [5, 0.5], [7, 0.5], [10, 1], [7, 0.5], [5, 0.5], [3, 0.5], [0, 2]],
    tip: 'L’agilité vient de la détente. Ne pousse pas plus d’air : pense à de petits rebonds très légers.',
  },
  {
    id: 'trille', name: 'Trille', level: 'Avancé', but: 'agilite', syl: 'la', bpm: 96,
    pattern: [[0, 0.5], [2, 0.5], [0, 0.5], [2, 0.5], [0, 0.5], [2, 0.5], [0, 0.5], [2, 0.5], [0, 2]],
    tip: 'Deux notes voisines, régulières comme un métronome. Si ça bloque, détends la base de la langue.',
  },
  {
    id: 'saut', name: 'Le grand saut', level: 'Défi', but: 'aigus', syl: 'oh', bpm: 72,
    pattern: [[0, 1], [12, 1], [11, 1], [7, 1], [4, 1], [0, 2]],
    tip: 'Saut d’octave! Prépare la note du haut dans ta tête avant de la chanter. L’oreille d’abord, la voix ensuite.',
  },
  {
    id: 'brrr', name: 'Les lèvres qui vibrent', level: 'Échauffement', but: 'reveil', syl: 'brrr', bpm: 80,
    pattern: [[0, 1], [2, 1], [4, 1], [5, 1], [7, 2], [5, 1], [4, 1], [2, 1], [0, 2]],
    tip: 'Lèvres molles, elles vibrent comme un moteur de bateau (« brrrr »). Si ça coince, appuie un doigt sur chaque joue. Ça réveille la voix sans la fatiguer.',
  },
  {
    id: 'mmm', name: 'Le mmm qui résonne', level: 'Échauffement', but: 'reveil', syl: 'mmm', bpm: 60,
    pattern: [[0, 2], [2, 2], [4, 2], [2, 2], [0, 3]],
    tip: 'Bouche fermée, dents décollées : le son vibre dans le nez et les lèvres. Tu dois sentir un chatouillement.',
  },
  {
    id: 'staccato', name: 'Ha ha ha (le ventre)', level: 'Débutant', but: 'soutien', syl: 'ha', bpm: 96,
    pattern: [[0, 0.5], [4, 0.5], [7, 0.5], [12, 1], [7, 0.5], [4, 0.5], [0, 1.5]],
    tip: 'Des « ha » courts et légers, comme un rire. La main sur le ventre : il rebondit à chaque note, la gorge ne pousse pas.',
  },
  {
    id: 'tierces', name: 'Les tierces', level: 'Intermédiaire', but: 'justesse', syl: 'no', bpm: 84,
    pattern: [[0, 1], [4, 1], [2, 1], [5, 1], [4, 1], [7, 1], [5, 1], [9, 1], [7, 1], [12, 2]],
    tip: 'Un pas en arrière, deux en avant. Chaque saut de tierce s’entend dans ta tête avant de sortir.',
  },
  {
    id: 'penta', name: 'La gamme de l’impro', level: 'Intermédiaire', but: 'impro', syl: 'da', bpm: 92,
    pattern: [[0, 1], [3, 1], [5, 1], [7, 1], [10, 1], [12, 2], [10, 1], [7, 1], [5, 1], [3, 1], [0, 2]],
    tip: 'La pentatonique mineure : les 5 notes « sûres » pour improviser sur presque tout. Apprends-la par cœur, puis joue avec dans Jouer et L’oreille.',
  },
  {
    id: 'nay', name: 'Né né né (voix mixte)', level: 'Avancé', but: 'aigus', syl: 'né', bpm: 108,
    pattern: [[0, 0.5], [4, 0.5], [7, 0.5], [12, 0.5], [16, 1], [12, 0.5], [7, 0.5], [4, 0.5], [0, 1.5]],
    tip: 'Un « né » un peu nasillard, comme une chèvre gentille : ça aide à monter sans crier. Le son reste devant, dans le masque.',
  },
  {
    id: 'grave', name: 'La descente grave', level: 'Débutant', but: 'graves', syl: 'mo', bpm: 70,
    pattern: [[7, 1], [5, 1], [4, 1], [2, 1], [0, 1], [-1, 1], [-3, 1], [-5, 2]],
    tip: 'Descends sans écraser : la voix s’allège en bas, elle ne grossit pas. Arrête-toi avant que ça gratte.',
  },
];
export const BUTS = [['tout', 'Tout'], ['reveil', 'Réveiller la voix'], ['justesse', 'Justesse'], ['soutien', 'Le souffle'], ['agilite', 'Agilité'], ['aigus', 'Les aigus'], ['graves', 'Les graves'], ['impro', 'Pour improviser']];

// chords : [degré en demi-tons depuis la tonique, qualité]
export const PROGRESSIONS = [
  { id: 'pop', name: 'La pop éternelle', roman: 'I – V – vi – IV', chords: [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M']], note: 'Des centaines de succès reposent sur ces 4 accords.' },
  { id: 'emo', name: 'Mélancolie', roman: 'vi – IV – I – V', chords: [[9, 'm'], [5, 'M'], [0, 'M'], [7, 'M']], note: 'Les mêmes accords que la pop… commencés ailleurs. Écoute comme l’humeur change.' },
  { id: 'cinquante', name: 'Années 50', roman: 'I – vi – IV – V', chords: [[0, 'M'], [9, 'm'], [5, 'M'], [7, 'M']], note: 'La progression « doo-wop ».' },
  { id: 'jazz', name: 'Jazz feutré', roman: 'ii7 – V7 – Imaj7 – Imaj7', chords: [[2, 'm7'], [7, '7'], [0, 'maj7'], [0, 'maj7']], note: 'Le moteur du jazz : tension → résolution.' },
  { id: 'reve', name: 'Rêverie', roman: 'Imaj7 – IVmaj7', chords: [[0, 'maj7'], [5, 'maj7'], [0, 'maj7'], [5, 'maj7']], note: 'Deux accords qui flottent. Parfait pour improviser sans peur.' },
  { id: 'andalouse', name: 'Cadence andalouse', roman: 'vi – V – IV – III', chords: [[9, 'm'], [7, 'M'], [5, 'M'], [4, 'M']], note: 'Flamenco, rock, musique de film : une descente dramatique.' },
  // Pour improviser : peu d'accords, une couleur forte, rien à suivre.
  { id: 'bourdon', name: 'Impro · Bourdon', roman: 'I5 en boucle', impro: true, chords: [[0, '5'], [0, '5'], [0, '5'], [0, '5']], note: 'Une seule couleur, sans fin. L’impro la plus libre : rien à suivre, tout à écouter.' },
  { id: 'dorien', name: 'Impro · Vamp dorien', roman: 'ii7 – V', impro: true, chords: [[2, 'm7'], [7, 'M'], [2, 'm7'], [7, 'M']], note: 'Le vamp du funk et de « So What » : deux accords, une gamme, impossible de se tromper.' },
  { id: 'suspendu', name: 'Impro · Jamais résolu', roman: 'Isus2 – IVsus2 – Vsus4 – visus2', impro: true, chords: [[0, 'sus2'], [5, 'sus2'], [7, 'sus4'], [9, 'sus2']], note: 'Rien ne se pose : idéal pour une voix qui cherche sa phrase.' },
  { id: 'quartes', name: 'Impro · Accords en quartes', roman: 'ii – I – vi – V en quartes', impro: true, chords: [[2, 'q'], [0, 'q'], [9, 'q'], [7, 'q']], note: 'Ni majeur ni mineur : l’impro devient un paysage (McCoy Tyner, musiques de film).' },
  { id: 'hasard', name: 'Impro · Le hasard', roman: 'change à chaque tour', impro: true, hasard: true, chords: [[0, 'M'], [9, 'm'], [5, 'M'], [7, 'M']], note: 'La boucle se réinvente à chaque tour, dans la tonalité. L’impro ne s’endort jamais.' },
  // Hors des sentiers battus
  { id: 'lydien', name: 'Lydien rêveur', roman: 'Imaj7 – II', chords: [[0, 'maj7'], [2, 'M'], [0, 'maj7'], [2, 'M']], note: 'La couleur des films qui s’envolent : la quarte augmentée tire vers le haut.' },
  { id: 'phrygien', name: 'Phrygien', roman: 'iii – IV', chords: [[4, 'm'], [5, 'M'], [4, 'm'], [5, 'M']], note: 'Le demi-ton qui frissonne : flamenco, désert, métal.' },
  { id: 'mixo', name: 'Mixolydien', roman: 'I – ♭VII – IV – I', chords: [[0, 'M'], [10, 'M'], [5, 'M'], [0, 'M']], note: 'Le ♭VII qui ne demande pas la permission : folk, rock de grange.' },
  { id: 'neosoul', name: 'Néo-soul', roman: 'IVmaj7 – iii7 – ii9 – Iadd9', chords: [[5, 'maj7'], [4, 'm7'], [2, 'm9'], [0, 'add9']], note: 'Une descente moelleuse, accords enrichis (D’Angelo, Erykah Badu).' },
  { id: 'gospel', name: 'Descente gospel', roman: 'IV – iii – ii – I', chords: [[5, 'M'], [4, 'm'], [2, 'm'], [0, 'M']], note: 'Chaque accord, une marche plus bas, jusqu’à la maison.' },
];
// Des défis pour improviser : un nouveau tous les deux tours de boucle.
export const DEFIS_IMPRO = [
  'Une seule note. Trois rythmes différents.',
  'Chante seulement sur les temps faibles.',
  'Réponds à la phrase d’avant, comme une conversation.',
  'Une langue inventée : des sons, pas de mots.',
  'Imite un instrument : une trompette, un violoncelle.',
  'Chuchote ce tour-ci, chante fort le suivant.',
  'Commence chaque phrase par la même note.',
  'Laisse un tour entier de silence. Puis reviens.',
  'Monte, toujours monter, jusqu’au bout du tour.',
  'Trois mots seulement, répétés autrement à chaque fois.',
  'Joue en retard sur le temps, exprès.',
  'Une phrase triste sur des accords joyeux.',
];

// Grilles de 16 pas : k = grosse caisse, s = caisse claire, h = charleston, c = claps
export const DRUM_PRESETS = {
  'Pop': { k: '1000000010100000', s: '0000100000001000', h: '1010101010101010', c: '0000000000000000' },
  'Boom bap': { k: '1000000101000000', s: '0000100000001000', h: '1010101010101011', c: '0000000000000000' },
  'Dembow': { k: '1000100010001000', s: '0001001000010010', h: '1111111111111111', c: '0000000000000000' },
  'House': { k: '1000100010001000', s: '0000000000000000', h: '0010001000100010', c: '0000100000001000' },
  'Ballade': { k: '1000000000100000', s: '0000000010000000', h: '1000100010001000', c: '0000000000000000' },
  'Bossa': { k: '1000001010000010', s: '1001001000101000', h: '1010101010101010', c: '0000000000000000' },
  'Afrobeat': { k: '1000001010000100', s: '0000100000001010', h: '1011101110111011', c: '0000000000000000' },
  'One drop': { k: '0000000010000000', s: '0000000010000000', h: '0010001000100010', c: '0000000000000000' },
  'Breakbeat': { k: '1000001000100000', s: '0000100100001000', h: '1010101010101010', c: '0000000000000000' },
  'Motorik': { k: '1000100010001000', s: '0000100000001000', h: '1111111111111111', c: '0000000000000000' },
  'Trap lent': { k: '1000000000100100', s: '0000000010000000', h: '1010101011101010', c: '0000000000000000' },
  'Clave 3-2': { k: '1000000010000000', s: '0000000000000000', h: '0000000000000000', c: '1001001000101000' },
  'Cœur qui bat': { k: '1100000011000000', s: '0000000000000000', h: '0000000000000000', c: '0000000000000000' },
  'Vide': { k: '0000000000000000', s: '0000000000000000', h: '0000000000000000', c: '0000000000000000' },
};

// Les rapports de pulsation de la cathédrale rythmique, du plus simple au plus riche.
export const RATIO_PRESETS = [
  { id: 'uni', name: 'Une seule pulsation', ratios: [1], label: '1', rhythm: 'Un battement régulier, comme un cœur.', pitch: 'Une seule note.' },
  { id: 'oct', name: 'Octave', ratios: [1, 2], label: '1 : 2', rhythm: 'Un disque tourne deux fois plus vite : noires et croches.', pitch: 'Deux notes si semblables qu’elles portent le même nom.' },
  { id: 'quinte', name: 'Quinte / hémiole', ratios: [2, 3], label: '2 : 3', rhythm: 'Le « 3 contre 2 » des musiques africaines, du flamenco et de la valse.', pitch: 'Une quinte juste : Do et Sol. Le son des chants de puissance.' },
  { id: 'quarte', name: 'Quarte', ratios: [3, 4], label: '3 : 4', rhythm: 'Polyrythme 4 contre 3 : ça tourne, ça déroute.', pitch: 'Une quarte : le début de « Ô Canada » et de nombreux hymnes.' },
  { id: 'maj', name: 'Accord majeur', ratios: [4, 5, 6], label: '4 : 5 : 6', rhythm: 'Trois rythmes qui ne se retrouvent qu’une fois par cycle.', pitch: 'Un accord majeur « pur » : lumineux, stable.' },
  { id: 'min', name: 'Accord mineur', ratios: [10, 12, 15], label: '10 : 12 : 15', rhythm: 'Un polyrythme complexe : ils se retrouvent rarement.', pitch: 'Un accord mineur : plus sombre, plus tendu.' },
  { id: 'triton', name: 'Triton', ratios: [5, 7], label: '5 : 7', rhythm: 'Un 5 contre 7 : presque impossible à taper.', pitch: 'Le « diabolus in musica » : instable, il veut bouger.' },
];


// ---------- Carnet partagé ----------
export const CARNET_TYPES = [
  { id: 'note', label: 'Note', aide: 'Une idée, un lien, une consigne, un mot pour ton duo.', placeholder: 'Ex. : Idée de titre pour la chanson 2' },
  { id: 'texte', label: 'Écrit', aide: 'Un brouillon, un poème, un bout de texte à proposer. Pour écrire une chanson complète, utilise l’atelier de paroles.', placeholder: 'Ex. : Premier jet du couplet' },
  { id: 'audio', label: 'Audio', aide: 'Un mémo vocal du cellulaire, une prise d’instrument, une idée de mélodie. Ton duo peut l’écouter tout de suite.', placeholder: 'Ex. : Riff de guitare pour le refrain' },
  { id: 'essai', label: 'Essai', aide: 'Ce que vous avez tenté : ce qui a marché, ce qui n’a pas marché. Les essais ratés sont précieux.', placeholder: 'Ex. : Refrain une octave plus haut' },
  { id: 'bilan', label: 'Bilan', aide: 'À la fin de chaque séance : 3 minutes, à deux, pour garder la trace et décider de la suite.', placeholder: 'Bilan du jour' },
  { id: 'bravo', label: 'Bravo', aide: 'Un mot positif pour l’autre : ce qu’il ou elle a fait de bien, précisément. Ça compte.', placeholder: 'Ex. : ton intro au Rhodes, wow' },
  { id: 'evaluation', label: 'Évaluation', aide: 'Chacun évalue sur les mêmes critères : comparez, c’est là que ça parle.', placeholder: 'Ex. : Bilan du mois 1' },
];

// Le bilan de séance : on regarde le produit ET la collaboration.
export const BILAN_QUESTIONS = [
  'Qu’avons-nous créé ou appris aujourd’hui?',
  'Un moment où on s’est vraiment écoutés',
  'Ce qui a bloqué (et comment on s’en est sortis)',
  'Notre prochaine étape, concrètement',
];

// Les critères de l’autoévaluation, chacun avec une phrase « je » pour se situer.
export const EVAL_CRITERES = [
  { label: 'Justesse et contrôle vocal', aide: 'Je tiens mes notes, je respire, je ne force pas.' },
  { label: 'Rythme et synchronisation', aide: 'On reste ensemble sur le tempo.' },
  { label: 'Écoute mutuelle', aide: 'Je laisse de l’espace, je réponds à ce que j’entends.' },
  { label: 'Invention', aide: 'J’ose des idées, je les transforme.' },
  { label: 'Texte', aide: 'Les mots servent l’émotion et entrent dans la musique.' },
  { label: 'Démarche', aide: 'On fait des essais, on garde des traces, on s’améliore.' },
];

// ---------- Atelier de paroles ----------
export const SECTION_KINDS = [
  { id: 'intro', label: 'Intro', hint: 'Quelques mots pour installer l’ambiance (ou rien du tout!)' },
  { id: 'couplet', label: 'Couplet', numbered: true, hint: 'Le couplet raconte : un lieu, un moment, un détail concret.' },
  { id: 'precouplet', label: 'Pré-refrain', hint: 'La montée : on prépare le refrain, la tension grandit.' },
  { id: 'refrain', label: 'Refrain', hint: 'La phrase que tout le monde va chanter. Courte, répétable, vraie.' },
  { id: 'pont', label: 'Pont', hint: 'Un changement de point de vue, une surprise avant le dernier refrain.' },
  { id: 'outro', label: 'Outro', hint: 'Comment on quitte la chanson.' },
];
