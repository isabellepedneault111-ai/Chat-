// ⚛ Le générateur quantique de mots.
// Un mot naît en SUPERPOSITION : deux possibles à la fois (« feu | eau », ou deux lignes de vos chansons), qui
// scintillent ensemble. Il ne choisit qu'au moment d'être OBSERVÉ, et ici l'observateur, c'est la musique : un temps
// fort. Sans musique, les mots restent en suspens, indécis, aussi longtemps qu'il faut. Le choix se fait au hasard
// vrai du navigateur (crypto), pondéré comme une amplitude au carré.
// Les mots viennent d'abord de vous : les lignes de vos paroles, les titres de vos idées du mur, vos noms. Puis d'une
// réserve de paires qui se répondent (dont le feu et l'eau de FLIP / PLIF).
// Et si les deux appareils sont reliés (« Jouer dans les enceintes »), les mots sont INTRIQUÉS : quand l'un
// s'effondre sur un écran, le même mot apparaît au même instant sur l'autre.
import { espace } from './espace.js';

const PAIRES = [
  ['feu', 'eau'], ['FLIP', 'PLIF'], ['dedans', 'dehors'], ['toi', 'moi'], ['lune', 'soleil'], ['encore', 'jamais'],
  ['le bruit', 'le silence'], ['la nuit', 'le matin'], ['tomber', 'voler'], ['ici', 'ailleurs'], ['garder', 'lâcher'],
  ['la voix', 'l’écho'], ['ouvert', 'fermé'], ['la carte', 'le territoire'], ['le battement', 'la pause'],
  ['nous', 'personne'], ['vite', 'lentement'], ['la question', 'la réponse'], ['la porte', 'le couloir'],
  ['avant', 'après'], ['la corde', 'le souffle'], ['le froid', 'la braise'], ['rêver', 'oser'], ['peut-être', 'oui'],
  ['la marée', 'la ville'], ['une étincelle', 'une étoile'], ['le doute', 'l’élan'], ['parler', 'chanter'],
];
const TEMPS = ['il était une fois', 'tout à coup', 'pendant ce temps', 'plus tard', 'au même instant', 'nulle part', 'encore une fois'];

// Le hasard vrai du navigateur, entre 0 et 1.
export function hasard() { const u = new Uint32Array(1); crypto.getRandomValues(u); return u[0] / 2 ** 32; }
const piger = (L) => L[Math.floor(hasard() * L.length)];

// Vos mots à vous : les lignes de vos paroles (courtes), les titres du mur, vos noms.
function nosMots() {
  const L = [];
  (espace.entries || []).forEach((e) => {
    if (e.type === 'paroles') (e.data?.sections || []).forEach((s) => String(s.text || '').split('\n').forEach((l) => { const t = l.trim(); if (t.length >= 4 && t.length <= 34) L.push(t); }));
    else if (e.title && !['profil', 'trace', 'parcours', 'liaison', 'motsgrille', 'session'].includes(e.type) && e.title.length <= 30) L.push(e.title);
  });
  (espace.meta?.members || []).forEach((m) => L.push(m));
  return [...new Set(L)];
}

// Une particule : deux possibles. Une fois sur deux, au moins un vient de vous.
export function naitre() {
  const nous = nosMots(); const r = hasard();
  let a, b;
  if (nous.length >= 2 && r < 0.45) { a = piger(nous); do b = piger(nous); while (b === a && nous.length > 1); }
  else if (nous.length && r < 0.7) { const p = piger(PAIRES); a = piger(nous); b = p[Math.floor(hasard() * 2)]; }
  else if (r < 0.8) { a = piger(TEMPS); b = piger(TEMPS.filter((x) => x !== a)); }
  else [a, b] = piger(PAIRES);
  const amp = 0.35 + hasard() * 0.3; // l'amplitude du premier possible ; |a|² + |b|² = 1
  return { a, b, pa: amp * amp / (amp * amp + (1 - amp) ** 2) };
}
// L'observation : la particule choisit, au hasard vrai, selon ses probabilités.
export const effondrer = (p) => (hasard() < p.pa ? p.a : p.b);
