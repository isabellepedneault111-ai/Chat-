// Pour ne jamais se demander « où je clique? » ni « qu'est-ce que je peux faire ici? ».
// 1. Sur l'accueil : « Qu'est-ce qu'on fait? », huit grosses portes, un verbe et une ligne chacune.
// 2. En haut des pages principales : « Ici, tu peux », trois gestes, dont les boutons font vraiment la chose.

const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Une action : un lien (va), un bouton de la page à toucher (touche), ou un endroit de la page à montrer (voir).
const PORTES = [
  { t: '● Enregistrer ce qu’on joue', d: 'Un clic, tout est gardé : chaque son sur sa piste. Un autre clic pour arrêter et écouter.', touche: '#enrBtn', rouge: true },
  { t: 'Faire un beat et jammer', d: 'Un rythme, des accords qui tournent : on joue ou on chante par-dessus.', va: '#/studio?tab=beat' },
  { t: 'Tripper avec l’image', d: 'Telidon : l’écran dessine la musique en direct. À projeter.', va: '#/telidon' },
  { t: 'Jouer en cercle', d: 'Des jeux de rythme et de voix à plusieurs, même sans savoir jouer.', va: '#/cercle' },
  { t: 'Écrire', d: 'Le journal : une phrase, un mot, une carte à piger pour partir.', va: '#/ecrire' },
  { t: 'Nos idées', d: 'Tout ce qu’on a gardé (sons, textes, photos), et ce qu’on en fait.', va: '#/carnet' },
  { t: 'Brancher le studio', d: 'La console, les claviers, le pont pour toutes les voies de la Xone.', va: '#/materiel' },
  { t: 'Tester ma voix', d: 'Chanter une chanson connue dans 5 tons : ton type de voix.', va: '#/typevoix' },
];

export function lanceurHTML() {
  return `<section class="lanceur" aria-labelledby="lanceur-t">
    <h2 id="lanceur-t">Qu’est-ce qu’on fait?</h2>
    <div class="lanceur-g">${PORTES.map((p, i) => `${p.va ? `<a class="porte${p.rouge ? ' rouge' : ''}" href="${p.va}">` : `<button type="button" class="porte${p.rouge ? ' rouge' : ''}" data-ici-porte="${i}">`}<b>${esc(p.t)}</b><span>${esc(p.d)}</span>${p.va ? '</a>' : '</button>'}`).join('')}</div>
  </section>`;
}

// Les trois gestes de chaque page principale.
const ICI = {
  studio: [{ t: '▶ Lancer le beat', touche: '[data-act=play]' }, { t: 'Changer le rythme (la grille)', touche: '[data-saut=beat]' }, { t: '● Enregistrer', touche: '#enrBtn' }],
  telidon: [{ t: 'Faire réagir l’image (groove)', touche: '[data-tl=groove]' }, { t: 'Ouvrir le micro', touche: '[data-tl=micro]' }, { t: 'Plein écran', touche: '[data-tl=plein]' }],
  materiel: [{ t: 'Brancher la Xone (le pont)', voir: '.m-pont' }, { t: 'Détecter mon matériel', touche: '[data-m=detecter]' }, { t: '● Enregistrer', touche: '#enrBtn' }],
  cercle: [{ t: 'Choisir une activité (commence par la première)' }, { t: 'La lancer : suivez le rythme ensemble' }, { t: '● Enregistrer', touche: '#enrBtn' }],
  carnet: [{ t: 'Écouter et lire ce qu’on a gardé' }, { t: 'Ajouter une idée : texte, son, photo' }, { t: 'Faire avancer une idée vers une chanson' }],
  ecrire: [{ t: 'Écrire librement dans le journal' }, { t: 'Piger une carte pour partir', touche: '[data-e=piger]' }, { t: 'Tout est gardé dans Nos idées', va: '#/carnet' }],
  oreille: [{ t: 'Déposer un fichier son (ou un bout du filet)' }, { t: 'Lire son tempo, sa tonalité, ses accords' }, { t: 'Jouer ou chanter par-dessus' }],
  cathedrale: [{ t: 'Jouer ou choisir des accords' }, { t: 'Changer les nombres : l’orchestre change' }, { t: '● Enregistrer ce qui sort', touche: '#enrBtn' }],
  typevoix: [{ t: '1. Écouter la chanson' }, { t: '2. La chanter (le micro écoute)' }, { t: '3. Dire si c’était facile : ton type de voix' }],
};

// Ajoute « Ici, tu peux » en haut d'une page principale (rien sur les autres).
export function bandeauIci(id, host) {
  const L = ICI[id]; if (!L) return;
  const b = document.createElement('nav'); b.className = 'ici'; b.setAttribute('aria-label', 'Ce que tu peux faire ici');
  b.innerHTML = `<span class="ici-k">Ici, tu peux :</span>${L.map((x, i) => (x.touche || x.voir || x.va ? `<button type="button" class="ici-b" data-ici="${i}">${esc(x.t)}</button>` : `<span class="ici-t">${esc(x.t)}</span>`)).join('<span class="ici-sep" aria-hidden="true">→</span>')}`;
  b.addEventListener('click', (e) => { const k = e.target.closest('[data-ici]')?.dataset.ici; if (k != null) agir(L[+k], host); });
  host.prepend(b);
}

function agir(x, host) {
  if (x.va) { location.hash = x.va; return; }
  const cible = document.querySelector(x.touche || x.voir) || host.querySelector(x.touche || x.voir);
  if (!cible) return;
  cible.scrollIntoView({ behavior: 'smooth', block: 'center' });
  cible.classList.add('ici-vise'); setTimeout(() => cible.classList.remove('ici-vise'), 1800);
  if (x.touche) cible.click();
}

// Les portes de l'accueil qui sont des gestes (Enregistrer).
document.addEventListener('click', (e) => { const i = e.target.closest('[data-ici-porte]')?.dataset.iciPorte; if (i != null) agir(PORTES[+i], document); });
