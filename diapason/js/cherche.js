// 🔍 Chercher : un mot (tapé ou dit) et on arrive où on veut. Les pages, les recoins des pages (le clavier MIDI,
// le mot secret, les enceintes de Frog…), les gestes (ouvrir le micro, enregistrer) et nos affaires (chansons,
// idées du mur). Chaque résultat dit aussi OÙ c'est, « Apprendre › L'oreille » : à force, on apprend la carte.
// Raccourcis : « / » ou Ctrl+K partout. Tolère les fautes (« orielle », « midy ») et les accents oubliés.
import { ENVIES } from './views/guide.js';
import { espace } from './espace.js';
import { store } from './ui.js';

const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, ' ');
const mots = (s) => norm(s).split(/[^a-z0-9+#]+/).filter(Boolean).map((m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m));

// Les recoins : ce qui est DANS une page. cible = l'élément à faire briller ; clic = ce qu'on touche avant (un onglet, un ⚙).
const RECOINS = [
  { sym: '🎼', nom: 'Voir ce que je joue au clavier MIDI (accords, tonalité)', d: 'L’oreille › 🎹 Mon clavier MIDI : chaque accord nommé en direct, la tonalité, le fil. Marche aussi pendant que GarageBand joue.', href: '#/oreille', cible: '[data-o="midi-direct"]', page: 'oreille', mots: 'midi clavier keyboard synthé piano brancher connecter usb instrument controleur accords tonalité voir écran garageband reconnaitre détecter oreille' },
  { sym: '⌂', nom: 'Voir ce qui est branché (MIDI, cartes de son)', d: 'Mon studio : chaque appareil détecté apparaît dans la pièce, avec son témoin.', href: '#/materiel?onglet=appareils', page: 'materiel', mots: 'midi brancher branché appareils détecter carte de son interface usb studio' },
  { sym: '🎸', nom: 'Écouter mon instrument (guitare, piano au micro)', d: 'Le beat › Mon instrument : l’app reconnaît tes accords et la tonalité.', href: '#/studio?tab=instrument', cible: '[data-i="listen"]', page: 'studio', mots: 'guitare instrument accords reconnaitre jouer ukulele piano écouter' },
  { sym: '🔊', nom: 'Jouer dans les enceintes de Frog', d: 'Mon studio › 🔊 Frog et la console : ce que FLIP joue ici sort chez l’autre.', href: '#/materiel?onglet=relier', cible: '.m-liaison', page: 'materiel', mots: 'enceintes haut-parleurs speakers son distance frog envoyer recevoir liaison sortie direct jouer à deux' },
  { sym: '⏚', nom: 'Le pont ASIO (toutes les voies de la Xone)', d: 'Mon studio › 🔊 Frog et la console › le pont : chaque voie de la console devient une piste.', href: '#/materiel?onglet=relier', cible: '.m-pont', page: 'materiel', mots: 'asio pont xone console voies table de mixage python' },
  { sym: '🔑', nom: 'Le mot secret du duo (le changer)', d: 'Le mur › ⚙ Réglages › Mot secret. L’ancien ne se récupère pas : on en choisit un nouveau.', href: '#/carnet', clic: '[data-c="settings"]', cible: '[data-s="secret"]', page: 'carnet', mots: 'mot secret mot de passe password oublié connexion entrer duo code' },
  { sym: '✉', nom: 'Inviter Frog (le lien)', d: 'Le mur › ⚙ Réglages › Inviter.', href: '#/carnet', clic: '[data-c="settings"]', cible: '[data-c="share"]', page: 'carnet', mots: 'inviter lien partager rejoindre frog invitation' },
  { sym: '🎹', nom: 'Clavier et repères (pendant que je chante)', d: 'Mots sur la grille › 🎹 : tonalité, accords, note maison, le clavier qui s’allume.', href: '#/mots', cible: '.mo-repere-btn', page: 'mots', mots: 'clavier repères tonalité gamme accords degrés note maison bourdon harmonie entendre mes notes' },
  { sym: '✏️', nom: 'Placer mes syllabes à la main', d: 'Mots sur la grille › ✏️ Ajuster : glisser les syllabes sur les notes.', href: '#/mots', page: 'mots', mots: 'syllabes placer déplacer glisser notes ajuster éditeur temps rythme' },
  { sym: '🎙', nom: 'Chanter ma version (la voix dessinée)', d: 'Mots sur la grille › chanter : ta mélodie devient la voix guide.', href: '#/mots', page: 'mots', mots: 'chanter ma version voix dessinée mélodie micro capter impro improviser' },
  { sym: '¶', nom: 'Synonymes et rimes', d: 'Paroles : touche un mot (ou double-clique un mot n’importe où dans l’app).', href: '#/paroles', cible: '.wordbox', page: 'paroles', mots: 'synonyme synonymes rime rimes dictionnaire mot pareil champ lexical famille' },
  { sym: '💾', nom: 'Enregistrer mes paroles', d: 'Paroles : c’est enregistré tout seul (« ✓ Enregistré »). Le bouton 💾 force tout de suite.', href: '#/paroles', page: 'paroles', mots: 'sauvegarder enregistrer garder paroles texte perdu' },
  { sym: '🎻', nom: 'L’orchestre joue ma toune', d: 'La cathédrale : chaque famille d’instruments s’allume ou s’éteint, du plus doux à l’épique.', href: '#/cathedrale', cible: '.ca-orch', page: 'cathedrale', mots: 'orchestre cordes cuivres choeur harpe bois arrangement épique toune chanson' },
  { sym: '◎', nom: 'Trouver le tempo, la tonalité, les accords d’une pièce', d: 'L’oreille : dépose un fichier ou enregistre un bout.', href: '#/oreille', page: 'oreille', mots: 'tempo bpm tonalité clé accords analyser fichier mp3 pièce chanson ecouter oreille' },
  { sym: '🥁', nom: 'Mon kit de percussion (les pads)', d: 'Jouer › 🥁 Jammer : huit pads, au doigt, à l’ordi ou au clavier MIDI.', href: '#/jammer', cible: '.kit-pads', page: 'jammer', mots: 'kit percu percussion pads batterie drum tambour toms cloche frapper taper jouer' },
  { sym: '🎹', nom: 'Jammer avec mon clavier MIDI', d: 'Jouer › 🥁 Jammer : le beat tourne, ton clavier joue, et les notes sûres s’affichent.', href: '#/jammer', cible: '.kit-jam', page: 'jammer', mots: 'jammer jam improviser impro midi clavier jouer par-dessus notes sûres gamme' },
  { sym: '🥁', nom: 'Le beat, la batterie, le séquenceur', d: 'Le beat › Grille : un rythme et des accords qui tournent.', href: '#/studio?tab=beat', page: 'studio', mots: 'batterie drum kit séquenceur beat rythme boucle grille tempo' },
  { sym: '🎸', nom: 'Relier GarageBand', d: 'Mon studio › 🎹 Clavier et GarageBand : le beat, l’orchestre et ta mélodie joués par les instruments de GarageBand.', href: '#/materiel?onglet=entendre', cible: '.m-gb', page: 'materiel', mots: 'garageband garage band logic daw logiciel relier lier iac midi sortie enregistrer mac apple' },
  { sym: '🌀', nom: 'Le rendu psychédélique (tunnel, fractale, spirale)', d: 'Telidon › Style › Psychédélique : tunnels de traînées, fractales, spirale sans fin, liquide.', href: '#/telidon', cible: '[data-style=trip]', page: 'telidon', mots: 'psychédélique psyché trip tunnel fractale fractal spirale droste liquide kaléidoscope effet visuel webgl shader rendu' },
  { sym: '⚛', nom: 'Les mots quantiques (des mots qui apparaissent)', d: 'Telidon › Plus de réglages › ⚛ Mots quantiques : vos mots, indécis, qui choisissent sur un temps fort.', href: '#/telidon', cible: '[data-tl=quant]', page: 'telidon', mots: 'quantique mots phrases aléatoire hasard générateur poésie apparaître surprise' },
  { sym: '📖', nom: 'Le conte (décors et ambiances qui se suivent)', d: 'Telidon › Choisir mes décors : l’aube, la ville la nuit, la forêt, la mer, les étoiles, la maison plus grande dedans…', href: '#/telidon', cible: '.tl-menu', page: 'telidon', mots: 'conte histoire chapitres décors fonds ambiance ambiances ville forêt mer étoiles maison feuilles couloir scène' },
  { sym: '🪞', nom: 'Me voir en Telidon (miroir)', d: 'Telidon › Caméra › « Mon image » : ton image en 16 couleurs et gros pixels, comme en 1981.', href: '#/telidon', cible: '[data-cam-id]', page: 'telidon', mots: 'miroir moi visage image caméra webcam telidon style rétro pixels portrait selfie' },
  { sym: '✋', nom: 'Transformer le son avec mes gestes', d: 'Mon corps : ouvre les bras, lève une main. La musique, ta voix ou ta chanson se transforme.', href: '#/corps', page: 'corps', mots: 'corps geste gestes mouvement main bras lever kinect caméra voix effet moduler réverbération choeur chœur espace' },
  { sym: '🎥', nom: 'Ma caméra fait bouger Telidon', d: 'Telidon › Caméra › « Mes mouvements » : tu bouges, l’image bouge. La Kinect aussi.', href: '#/telidon', cible: '[data-cam-id]', page: 'telidon', mots: 'caméra camera webcam kinect mouvement corps danse geste bouger silhouette vidéo image projection' },
  { sym: '?', nom: 'Où faire quoi? (toute l’aide, rangée par envie)', d: 'La page d’aide : chaque chose qu’on peut faire, et les boutons du haut.', href: '#/guide', page: 'guide', mots: 'aide perdue comprendre où quoi help boutons' },
];
// Les gestes : on les fait sans changer de page.
const GESTES = [
  { sym: '✨', nom: 'Voir les nouveautés (ce qui a changé)', d: 'Les dernières versions de FLIP, en résumé. Aussi : touche le numéro de version sous le logo.', faire: () => import('./nouveautes.js').then((n) => n.revoirNouveautes()), mots: 'nouveautés nouveau version mise à jour changements quoi de neuf numéro' },
  { sym: '🎹', nom: 'Faire jouer mon clavier MIDI (entendre le son)', d: 'Piano, cordes, chœur… sur toutes les pages. Le son sort du Mac (ou de ton enceinte Bluetooth).', faire: () => import('./midi-son.js').then((m) => m.midiSon(true)), mots: 'midi clavier son entendre jouer piano keyboard synthé brancher haut-parleurs enceinte bluetooth mac sonner' },
  { sym: '🎙', nom: 'Ouvrir le micro', d: 'Pour que l’app entende ta voix (rien n’est enregistré).', faire: () => document.getElementById('micBtn')?.click(), mots: 'micro ouvrir fermer voix entendre' },
  { sym: '●', nom: 'Enregistrer (tout ce qui joue)', d: 'Le bouton Branché / la prise : chaque son sur sa piste.', faire: () => (document.getElementById('priseBtn') || document.getElementById('enrBtn'))?.click(), mots: 'enregistrer rec prise record garder' },
  { sym: '⛶', nom: 'Plein écran', d: 'Cache la barre du navigateur.', faire: () => document.getElementById('fsBtn')?.click(), mots: 'plein écran fullscreen grand' },
  { sym: 'A+', nom: 'Texte plus grand', d: 'Pour lire de loin.', faire: () => document.querySelector('[data-taille="20"]')?.click(), mots: 'texte grand gros police taille lire loin' },
  { sym: '▶', nom: 'Tour éclair de l’app (60 s)', d: 'Une visite rapide de tout.', faire: () => import('./tour-eclair.js').then((t) => t.lancerTourEclair()), mots: 'visite tour aide comprendre découvrir perdue' },
];

// Distance d'édition bornée (on s'arrête à 2) : « orielle » trouve « oreille ».
function proche(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  if (i >= Math.min(a.length, b.length)) return true;
  const sa = a.slice(i); const sb = b.slice(i);
  return sa.slice(1) === sb.slice(1) || sa.slice(1) === sb || sa === sb.slice(1) || (sa[0] === sb[1] && sa[1] === sb[0] && sa.slice(2) === sb.slice(2));
}
// Le score d'un résultat pour la requête : le nom compte plus que les mots-clés, qui comptent plus que la description.
function score(r, q) {
  const qs = mots(q); if (!qs.length) return 0;
  const nom = mots(r.nom); const cle = mots(`${r.mots || ''} ${r.ou || ''}`); const d = mots(r.d);
  let s = 0;
  for (const m of qs) {
    const t = (L, fort) => (L.some((w) => w === m) ? 3 * fort : L.some((w) => w.startsWith(m)) ? 2 * fort : m.length >= 4 && L.some((w) => proche(m, w)) ? 1.5 * fort : 0);
    const v = Math.max(t(nom, 3), t(cle, 2), t(d, 1));
    if (!v) return 0; // chaque mot doit trouver quelque chose
    s += v;
  }
  return s + (norm(r.nom).startsWith(norm(q).trim()) ? 4 : 0);
}

let chemin = () => '';
let ouvert = null;
function index() {
  const pages = ENVIES.flatMap(([lieu, L]) => L.filter(([, , , href]) => href).map(([sym, nom, d, href, m]) => ({ sym, nom, d, href, mots: `${m} ${lieu}`, ou: chemin(href.replace(/^#\/?/, '').split(/[?/]/)[0]) || lieu, type: 'Aller' })));
  const recoins = RECOINS.map((r) => ({ ...r, ou: chemin(r.page), type: 'Aller' }));
  const gestes = GESTES.map((g) => ({ ...g, ou: 'tout de suite, ici', type: 'Faire' }));
  const caches = ['profil', 'trace', 'parcours', 'liaison', 'motsgrille', 'session'];
  const nos = (espace.entries || []).filter((e) => e.title && !caches.includes(e.type)).slice(0, 400).map((e) => ({
    sym: e.type === 'paroles' ? '¶' : e.audio ? '♪' : '▦', nom: e.title, d: String(e.body || '').replace(/\s+/g, ' ').slice(0, 90), mots: `${e.body || ''} ${e.author || ''}`.slice(0, 600),
    href: e.type === 'paroles' ? `#/paroles/${e.id}` : `#/carnet?voir=${e.id}`, ou: e.type === 'paroles' ? 'Écrire › Paroles' : 'Retrouver › Le mur', type: 'Dans nos affaires' }));
  return [...recoins, ...pages, ...gestes, ...nos];
}

const SUGG = ['midi', 'l’oreille', 'enceintes', 'synonymes', 'mot secret', 'tempo', 'orchestre', 'enregistrer'];
function dessiner(box, q) {
  const liste = box.querySelector('.ch-res');
  if (!q.trim()) {
    const recents = store.get('chercheRecents', []);
    liste.innerHTML = `<p class="ch-aide">Tape ou dis un mot : une page, un bouton, une de vos chansons.</p>
      <div class="ch-sugg">${[...recents, ...SUGG.filter((s) => !recents.includes(s))].slice(0, 9).map((s) => `<button type="button" class="ch-chip" data-q="${esc(s)}">${esc(s)}</button>`).join('')}</div>`;
    box._res = []; return;
  }
  const tous = index().map((r) => ({ r, s: score(r, q) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  const vus = new Set(); const res = [];
  for (const { r } of tous) { const k = `${r.href || r.nom}|${r.cible || ''}|${r.nom}`; if (vus.has(k)) continue; vus.add(k); res.push(r); }
  const parType = ['Aller', 'Faire', 'Dans nos affaires'].map((t) => [t, res.filter((r) => r.type === t).slice(0, t === 'Aller' ? 7 : 5)]).filter(([, L]) => L.length);
  box._res = parType.flatMap(([, L]) => L);
  let n = 0;
  liste.innerHTML = parType.length ? parType.map(([t, L]) => `<p class="ch-type">${t}</p>${L.map((r) => `<button type="button" class="ch-item ${n === 0 ? 'on' : ''}" data-n="${n++}" role="option"><span class="ch-sym" aria-hidden="true">${esc(r.sym)}</span><span class="ch-txt"><b>${esc(r.nom)}</b><small>${esc(r.d)}</small></span><span class="ch-ou">${esc(r.ou)}</span></button>`).join('')}`).join('')
    : `<p class="ch-aide">Rien pour « ${esc(q)} ». Essaie un mot plus court, ou un autre (ex. : clavier, voix, son).</p>`;
}

// On y va : changer de page, toucher l'onglet ou le ⚙ s'il le faut, puis faire briller la cible.
function aller(r, q) {
  fermer();
  const rec = store.get('chercheRecents', []).filter((x) => x !== q.trim()); if (q.trim()) store.set('chercheRecents', [q.trim(), ...rec].slice(0, 4));
  if (r.faire) { r.faire(); return; }
  const meme = location.hash === r.href || (r.href === '#/' && !location.hash);
  if (!meme) location.hash = r.href;
  if (!r.clic && !r.cible) return;
  let essais = 0; let cliqué = false;
  const viser = () => {
    if (r.clic && !cliqué) { const c = document.querySelector(`#view ${r.clic}`); if (c) { if (c.getAttribute('aria-expanded') !== 'true') c.click(); cliqué = true; } }
    const t = document.querySelector(`#view ${r.cible}`);
    if (t && (!r.clic || cliqué)) { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); t.classList.add('vise', 'ch-vise'); setTimeout(() => t.classList.remove('vise', 'ch-vise'), 3200); if (t.matches('input, textarea')) setTimeout(() => t.focus({ preventScroll: true }), 400); return; }
    if (essais++ < 30) setTimeout(viser, 150);
  };
  setTimeout(viser, meme ? 50 : 350);
}

function fermer() { if (!ouvert) return; ouvert.reco?.abort?.(); ouvert.box.remove(); ouvert.retour?.focus?.(); ouvert = null; }
export function ouvrirCherche(texte = '') {
  if (ouvert) { ouvert.box.querySelector('input').focus(); return; }
  const box = document.createElement('div');
  box.className = 'ch-fond';
  const Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
  box.innerHTML = `<div class="ch-boite" role="dialog" aria-modal="true" aria-label="Chercher dans FLIP">
    <div class="ch-barre"><span class="ch-loupe" aria-hidden="true">🔍</span><input type="search" class="ch-in" placeholder="Où veux-tu aller? (midi, oreille, enceintes…)" aria-label="Chercher dans FLIP" autocomplete="off" enterkeyhint="go">
    ${Reco ? '<button type="button" class="ch-dire" aria-label="Le dire au lieu de l’écrire" title="Le dire au lieu de l’écrire">🎙</button>' : ''}<button type="button" class="ch-x" aria-label="Fermer">✕</button></div>
    <div class="ch-res" role="listbox" aria-label="Résultats"></div>
    <p class="ch-pied"><kbd>↑</kbd><kbd>↓</kbd> choisir · <kbd>Entrée</kbd> y aller · <kbd>Échap</kbd> fermer · <kbd>/</kbd> partout pour revenir ici · <kbd>?</kbd> les raccourcis</p></div>`;
  document.body.append(box);
  ouvert = { box, retour: document.activeElement };
  const inp = box.querySelector('input'); inp.value = texte;
  let sel = 0;
  const marquer = () => box.querySelectorAll('.ch-item').forEach((b) => { const on = +b.dataset.n === sel; b.classList.toggle('on', on); if (on) b.scrollIntoView({ block: 'nearest' }); });
  const maj = () => { sel = 0; dessiner(box, inp.value); };
  inp.addEventListener('input', maj);
  inp.addEventListener('keydown', (e) => {
    const n = box._res?.length || 0;
    if (e.key === 'ArrowDown' && n) { e.preventDefault(); sel = (sel + 1) % n; marquer(); }
    else if (e.key === 'ArrowUp' && n) { e.preventDefault(); sel = (sel - 1 + n) % n; marquer(); }
    else if (e.key === 'Enter' && n) { e.preventDefault(); aller(box._res[sel], inp.value); }
  });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); fermer(); } });
  box.addEventListener('click', (e) => {
    if (e.target === box || e.target.closest('.ch-x')) { fermer(); return; }
    const it = e.target.closest('.ch-item'); if (it) { aller(box._res[+it.dataset.n], inp.value); return; }
    const ch = e.target.closest('.ch-chip'); if (ch) { inp.value = ch.dataset.q; maj(); inp.focus(); return; }
    const dire = e.target.closest('.ch-dire');
    if (dire && Reco) {
      if (ouvert.reco) { ouvert.reco.abort(); return; }
      const r = new Reco(); r.lang = 'fr-CA'; r.interimResults = true; r.maxAlternatives = 1;
      ouvert.reco = r; dire.classList.add('on'); inp.placeholder = 'Je t’écoute…';
      r.onresult = (ev) => { inp.value = [...ev.results].map((x) => x[0].transcript).join(' ').replace(/[.?!]$/, ''); maj(); };
      r.onend = () => { if (!ouvert) return; ouvert.reco = null; dire.classList.remove('on'); inp.placeholder = 'Où veux-tu aller? (midi, oreille, enceintes…)'; inp.focus(); };
      r.onerror = r.onend;
      try { r.start(); } catch { r.onend(); }
    }
  });
  maj(); inp.focus();
}

// « ? » : les raccourcis du clavier, en un coup d'œil.
function raccourcis() {
  if (document.querySelector('.rc-fond')) return;
  const L = [['/', 'ou Ctrl + K', 'Chercher : un mot et on y va'], ['?', '', 'Ces raccourcis'], ['Espace', '', 'Lancer / arrêter (Jammer, Le beat, Mots sur la grille, Le cercle)'], ['A S D F · J K L ;', '', 'Les 8 pads (Jammer)'], ['Échap', '', 'Fermer, sortir du plein écran'], ['Espace · M · R · C', '', 'Telidon en plein écran : nouvelle image, mouvement, recentrer, coins']];
  const f = document.createElement('div'); f.className = 'ch-fond rc-fond';
  f.innerHTML = `<div class="ch-boite rc-boite" role="dialog" aria-modal="true" aria-label="Raccourcis du clavier"><div class="ch-barre"><b class="rc-t">⌨ Raccourcis</b><button type="button" class="ch-x" aria-label="Fermer">✕</button></div>
    <dl class="rc-l">${L.map(([k, k2, d]) => `<div><dt><kbd>${esc(k)}</kbd>${k2 ? ` <small>${esc(k2)}</small>` : ''}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl></div>`;
  const fermer = () => { f.remove(); removeEventListener('keydown', esc2, true); };
  const esc2 = (e) => { if (e.key === 'Escape') { e.stopPropagation(); fermer(); } };
  f.addEventListener('click', (e) => { if (e.target === f || e.target.closest('.ch-x')) fermer(); });
  addEventListener('keydown', esc2, true); document.body.append(f); f.querySelector('.ch-x').focus();
}

export function installerCherche({ chemin: c } = {}) {
  if (c) chemin = c;
  const tools = document.querySelector('.tools');
  if (tools && !document.getElementById('chercheBtn')) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'chercheBtn'; b.className = 'cherche-btn';
    b.setAttribute('aria-label', 'Chercher : un mot et on y va');
    b.dataset.tip = 'Chercher : tape ou dis un mot (midi, oreille, mot secret…) et on y va. Raccourci : /';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg><span class="cherche-l">Chercher</span><kbd>/</kbd>';
    b.addEventListener('click', () => ouvrirCherche());
    tools.prepend(b);
  }
  addEventListener('keydown', (e) => {
    const champ = e.target.closest?.('input, textarea, select, [contenteditable="true"]');
    if (e.key === '?' && !champ && !ouvert) { e.preventDefault(); raccourcis(); return; }
    if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !champ && !e.ctrlKey && !e.metaKey && !e.altKey)) { e.preventDefault(); ouvrirCherche(); }
  });
  addEventListener('hashchange', () => { if (ouvert) fermer(); });
}
