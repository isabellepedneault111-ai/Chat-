// Où faire quoi? Une seule page pour ne jamais se perdre : chaque chose qu'on peut faire, rangée par envie, avec
// son symbole (le même partout dans l'app), une ligne qui dit à quoi elle sert, et un bouton pour y aller.
// En bas : ce que veulent dire les boutons du haut et les petits ronds qui flottent. Une recherche filtre tout.

const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// [symbole, nom, à quoi ça sert, adresse, mots pour la recherche]
export const ENVIES = [
  ['Commencer', [
    ['☼', 'Aujourd’hui', 'Quoi faire maintenant, ce que l’autre a ajouté, le défi éclair du jour.', '#/', 'accueil à faire défi'],
  ]],
  ['Jouer', [
    ['●', 'Enregistrer', 'Le bouton rouge en haut : tout ce qui joue est gardé, chaque son sur sa piste. Un clic pour arrêter, puis écouter et garder.', null, 'rec prise enregistrement garder'],
    ['🥁', 'Jammer', 'Le kit de percussion (8 pads) et ton clavier MIDI, sur le beat qui tourne. Les notes sûres s’affichent.', '#/jammer', 'kit percu batterie pads jam jammer improviser midi clavier'],
    ['♪', 'Jouer (le beat)', 'Un rythme et des accords qui tournent ; on joue ou on chante par-dessus. « Prise sur la boucle » garde ta voix sur le beat.', '#/studio', 'beat batterie accords boucle tempo grille séquenceur'],
    ['∿', 'Le labo', 'Le synthé du rythme : accélère un rythme jusqu’à ce qu’il devienne une note, et joue avec.', '#/labo', 'rythme note expérience'],
    ['▣', 'Telidon', 'L’écran dessine la musique en direct (formes, couleurs, mouvement). À projeter.', '#/telidon', 'image visuel projecteur vidéo mapping'],
    ['○', 'Le cercle', 'Des jeux de rythme et de voix à plusieurs, même sans savoir jouer.', '#/cercle', 'groupe classe percussion choeur jam'],
    ['✶', 'La cathédrale', 'Quelques accords deviennent tout un orchestre, qu’on transforme en changeant des nombres.', '#/cathedrale', 'orchestre accords arrangement'],
    ['⌂', 'Mon studio', 'Brancher la console, les claviers, le pont (toutes les voies de la Xone).', '#/materiel', 'xone asio pont midi carte de son brancher'],
    ['◉', 'Se lancer', 'Une séance guidée et minutée, seul ou à deux : une cible, des étapes, une prise à la fin.', '#/session', 'session séance guidée minuteur'],
  ]],
  ['Écrire', [
    ['✎', 'Le journal', 'Écrire librement, ou piger une carte pour partir.', '#/ecrire', 'journal texte carte'],
    ['¶', 'Paroles', 'Sections, syllabes, rimes, synonymes.', '#/paroles', 'paroles rimes couplet refrain'],
    ['▦', 'Mots sur la grille', 'La grille d’une chanson, et des idées de mots qui tombent sur les temps.', '#/mots', 'grille accords idées mots chanter'],
    ['↧', 'Placer mes paroles', 'Voir où tombent tes syllabes sur une pièce de Frog.', '#/placer', 'syllabes accents mélodie'],
    ['✺', 'Le grimoire', 'Des jeux pour délier l’écriture.', '#/jeux', 'jeux écriture cartes'],
  ]],
  ['Retrouver', [
    ['▦', 'Le mur', 'Tout ce qu’on a gardé : sons, textes, photos. Et ce qu’on en fait.', '#/carnet', 'mur idées sons textes photos nos idées'],
    ['⚒', 'Le chantier', 'Réviser une chanson : commentaires écrits ou vocaux, à la seconde près.', '#/chantier', 'chanson commentaires réviser travailler'],
    ['✧', 'Le coffre', 'Nos petites perles, la visite d’accueil.', '#/coffre', 'perles souvenirs visite'],
  ]],
  ['Apprendre', [
    ['♫', 'Ma voix', 'La voix avec le piano : justesse, tessiture, exercices.', '#/accord', 'chant justesse tessiture exercices'],
    ['♨', 'Gym vocal', 'Des échauffements par objectif (réveil, aigus, impro…), en 3 niveaux. Écouter, puis chanter.', '#/gym', 'échauffement exercices niveau'],
    ['◐', 'Quel type de voix?', 'Chanter une chanson connue dans 5 tons : ton type de voix.', '#/typevoix', 'soprano alto contralto ténor test'],
    ['◎', 'L’oreille', 'Dépose une pièce : son tempo, sa tonalité, ses accords. Puis jouer par-dessus.', '#/oreille', 'analyse accords tempo tonalité fichier'],
    ['Aa', 'Notre lexique', 'Chaque mot de l’app, expliqué.', '#/lexique', 'mots définitions aide'],
    ['🗝', 'L’évasion', 'Découvrir l’app en jouant.', '#/evasion', 'escape jeu découvrir'],
  ]],
  ['Se relier', [
    ['⇄', 'Nos échanges', 'Se lancer des sons et des mots quand on n’est pas ensemble.', '#/relais', 'relais tresse échanges écrire'],
    ['◷', 'Calendrier', 'Proposer une plage, voir nos rencontres.', '#/calendrier', 'plage rencontre date horaire planifier'],
    ['✦', 'Notre projet', 'Notre cap et notre plan de six mois.', '#/projet', 'plan vision objectifs'],
    ['☾', 'Nos lunes', 'Le rituel de la nouvelle lune.', '#/passage', 'lune cycle intention rituel'],
    ['↗', 'Notre bilan', 'Où on est rendus, ce qui progresse.', '#/bilan', 'bilan progrès'],
  ]],
];
const HAUT = [
  ['●', 'Enregistrer', 'Tout enregistrer, sur toutes les pages. Rouge plein = ça enregistre.'],
  ['◉', 'Se lancer', 'Une séance guidée (pas un enregistrement).'],
  ['🎙', 'Micro', 'Ouvre le micro pour que l’app entende ta voix (rien n’est enregistré).'],
  ['⏚', 'Branché', 'Ce qui est branché en ce moment. Le chiffre = appareils actifs. Un clic : Mon studio.'],
  ['⌇', 'Filet', 'Garde toujours la dernière minute. Touché, il fige cette minute pour la garder.'],
  ['?', 'Où faire quoi?', 'Cette page.'],
  ['⋯', 'Plus d’outils', 'La taille du texte, l’arbre de l’app, le coffre, pourquoi ça marche.'],
  ['⛶', 'Plein écran', 'Cache la barre du navigateur.'],
  ['🔥', 'L’étincelle (en bas à gauche)', 'Déposer une idée en trois secondes, où que tu sois.'],
  ['■', 'Arrêter le son (flotte quand ça joue)', 'Coupe tout ce qui joue, partout.'],
];

export default {
  id: 'guide',
  mount(el) {
    el.innerHTML = `
      <div class="mod-head"><div>
        <p class="eyebrow">Aide</p>
        <h1>Où faire quoi?</h1>
        <p class="muted">Tout ce qu’on peut faire dans Diapason, rangé comme le menu du haut : par verbe. Chaque symbole est le même partout dans l’app.</p>
      </div></div>
      <p><button type="button" class="btn primary" data-gd-tour>▶ Tour éclair (60 s)</button></p>
      <label class="gd-cherche"><span>Je cherche…</span><input type="search" placeholder="ex. : enregistrer, accords, projecteur, rimes" aria-label="Chercher dans l’aide"></label>
      ${ENVIES.map(([titre, L]) => `<section class="gd-groupe"><h2>${esc(titre)}</h2><div class="gd-liste">${L.map(([sym, nom, d, href, mots]) => `<${href ? `a href="${href}"` : 'button type="button" data-gd-enr'} class="gd-item" data-mots="${esc(`${nom} ${d} ${mots}`.toLowerCase())}"><span class="gd-sym" aria-hidden="true">${sym}</span><span class="gd-txt"><b>${esc(nom)}</b><span>${esc(d)}</span></span><span class="gd-go" aria-hidden="true">→</span></${href ? 'a' : 'button'}>`).join('')}</div></section>`).join('')}
      <section class="gd-groupe gd-haut"><h2>Les boutons du haut, et ce qui flotte</h2><div class="gd-liste">${HAUT.map(([sym, nom, d]) => `<div class="gd-item gd-fixe" data-mots="${esc(`${nom} ${d}`.toLowerCase())}"><span class="gd-sym" aria-hidden="true">${sym}</span><span class="gd-txt"><b>${esc(nom)}</b><span>${esc(d)}</span></span></div>`).join('')}</div></section>
      <p class="muted small gd-vide" hidden>Rien trouvé. Essaie un autre mot, ou regarde le lexique.</p>`;
    const champ = el.querySelector('.gd-cherche input');
    champ.addEventListener('input', () => {
      const m = champ.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      let vus = 0;
      el.querySelectorAll('.gd-item').forEach((it) => { const ok = !m || it.dataset.mots.normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(m); it.hidden = !ok; if (ok) vus++; });
      el.querySelectorAll('.gd-groupe').forEach((g) => { g.hidden = ![...g.querySelectorAll('.gd-item')].some((x) => !x.hidden); });
      el.querySelector('.gd-vide').hidden = vus > 0;
    });
    el.addEventListener('click', (e) => { if (e.target.closest('[data-gd-enr]')) document.getElementById('enrBtn')?.click(); if (e.target.closest('[data-gd-tour]')) import('../tour-eclair.js').then((t) => t.lancerTourEclair()); });
  },
};
