// L'écran Telidon : un dessin de vidéotex canadien (1981) qui se trace en direct au rythme de Diapason.
// Il écoute trois choses : le son de l'app (tout ce qui sort : beat, accords, piano, orchestre), le micro (la voix,
// la guitare) et les claviers MIDI. Le tracé accélère avec le volume, les couleurs s'éclairent avec les basses,
// la table de couleurs tourne sur les temps forts, chaque note jouée pose une forme vivante (elle bouge puis se dissout),
// et toute l'image bouge (défilement, vagues, tunnel, kaléidoscope…), un pattern qui change tout seul. Un plein écran noir, avec
// ses 4 coins réglables, sert au mapping vidéo. L'écran peut aussi s'ouvrir dans sa propre fenêtre (sur le
// projecteur) : il suit alors le son des autres onglets de Diapason (le Cercle, la Chanson, le Chantier…).
import { audio, finalOut, mic, startMic, stopMic, onPitch, onMicStatus, drums, bass } from '../audio.js';
import { canalTelidon } from '../telidon-son.js';
import { onNotes } from '../materiel.js';
import { pont, sortiePont } from '../pont.js';
import { store, toast } from '../ui.js';
import { PAL0, raster } from '../telidon-noyau.js';
import { naitre, effondrer, hasard } from '../quantique.js';
import { creerTrip, EFFETS } from '../trip.js';
import { envoyerAutre, canalOuvert } from '../liaison.js';

const W = 320, H = 240;
const CLE = 'telidon';
const snap = (v) => Math.round(v * 256) / 256;
const NOTES_MAX = 40;

// Le paysage de départ : la même scène que l'Atelier Telidon (lac, montagnes, soleil, lune, étoiles).
function paysage() {
  const R = (c, a, b, o = {}) => ({ t: 'rect', c, fill: true, pat: 0, ...o, p: [a, b] });
  const L = [
    { t: 'clear', c: 12 }, R(13, [0, 0.47], [1, 0.56]), R(5, [0, 0.40], [1, 0.47]), R(14, [0, 0.38], [1, 0.40], { pat: 4 }),
    { t: 'circle', c: 6, fill: true, p: [[0.53, 0.45], [0.69, 0.45]] },
    { t: 'poly', c: 3, fill: true, p: [[0, 0.38], [0.16, 0.55], [0.28, 0.45], [0.43, 0.61], [0.6, 0.4], [0.76, 0.57], [0.9, 0.46], [1, 0.5], [1, 0.38]] },
    { t: 'poly', c: 1, fill: true, p: [[0.39, 0.57], [0.43, 0.61], [0.47, 0.57], [0.44, 0.58]] },
    { t: 'poly', c: 1, fill: true, p: [[0.73, 0.54], [0.76, 0.57], [0.79, 0.54], [0.76, 0.55]] },
    R(11, [0, 0], [1, 0.38]), R(10, [0, 0.01], [1, 0.37], { pat: 2 }), R(6, [0.54, 0.22], [0.68, 0.37], { pat: 4 }),
    { t: 'line', c: 7, tex: 0, p: [[0, 0.38], [1, 0.38]] },
    { t: 'point', c: 1, p: [[0.1, 0.7]] }, { t: 'point', c: 1, p: [[0.3, 0.66]] }, { t: 'point', c: 6, p: [[0.67, 0.71]] }, { t: 'point', c: 1, p: [[0.86, 0.66]] },
    { t: 'arc', c: 15, fill: true, p: [[0.2, 0.71], [0.17, 0.665], [0.2, 0.62]] },
  ];
  return L.map((c) => ({ ...c, p: (c.p || []).map((p) => p.map(snap)) }));
}
// Une grille de lignes, pour un écran plus abstrait qui laisse toute la place aux notes.
function grille() {
  const L = [{ t: 'clear', c: 0 }];
  for (let i = 1; i < 8; i++) L.push({ t: 'line', c: 3, tex: 1, p: [[i / 8, 0], [i / 8, 0.747]] });
  for (let j = 1; j < 6; j++) L.push({ t: 'line', c: 3, tex: 1, p: [[0, (j * 0.75) / 6], [0.996, (j * 0.75) / 6]] });
  L.push({ t: 'rect', c: 9, fill: false, p: [[0.004, 0.004], [0.992, 0.742]] });
  return L.map((c) => ({ ...c, p: (c.p || []).map((p) => p.map(snap)) }));
}
// Des images qui changent toutes seules (paysage, géométrie, soleil, onde du son). Écrites en coordonnées d'écran
// (x de 0 à 1, y de 0 à 1 vers le bas), puis converties vers le format du noyau (y de 0 à 0,75 vers le haut).
const R = Math.random; const choix = (L) => L[Math.floor(R() * L.length)];
function composerBrut(onde) {
  const style = choix(['paysage', 'geometrie', 'onde', 'soleil']); const fond = choix([0, 0, 12, 3, 13]); const L = [{ t: 'efface', c: fond }];
  if (style === 'paysage') {
    const h = 0.45 + R() * 0.2; L.push({ t: 'rect', c: choix([11, 12, 13]), plein: true, p: [[0, 0], [1, h]] }, { t: 'rect', c: choix([10, 9]), plein: true, motif: 2, p: [[0, 0.02], [1, h - 0.02]] });
    L.push({ t: 'cercle', c: choix([6, 5, 15]), plein: true, r: 0.07 + R() * 0.06, p: [[0.2 + R() * 0.6, h - 0.12]] });
    for (let k = 0; k < 2; k++) { const pts = [[0, h]]; for (let x = 0; x <= 1.001; x += 0.08 + R() * 0.08) pts.push([Math.min(1, x), h - 0.05 - R() * 0.25]); pts.push([1, h]); L.push({ t: 'poly', c: choix([3, 2, 13, 8]), plein: true, p: pts }); }
    L.push({ t: 'rect', c: choix([14, 8, 5]), plein: true, p: [[0, h], [1, 1]] }, { t: 'rect', c: choix([4, 5, 6]), plein: true, motif: 4, p: [[0, h], [1, h + 0.05]] });
    for (let k = 0; k < 6; k++) { const y = h + 0.08 + k * k * 0.012; L.push({ t: 'ligne', c: choix([6, 9, 15]), p: [[0.5 - 0.1 * (k + 1), y], [0.5 + 0.1 * (k + 1), y]] }); }
  } else if (style === 'geometrie') {
    const cx = 0.5; const cy = 0.5; const n = 5 + Math.floor(R() * 5); const coul = [4, 5, 6, 7, 9, 10, 13, 15];
    for (let k = n; k > 0; k--) { const r = (k / n) * 0.36; const rot = R() * Math.PI; const cote = choix([3, 4, 5, 6]); L.push({ t: 'poly', c: coul[k % coul.length], plein: k % 2 === 0, motif: k % 3 === 0 ? 4 : 0, p: [...Array(cote)].map((_, i) => [cx + r * 0.75 * Math.cos(rot + (i / cote) * 2 * Math.PI), cy + r * Math.sin(rot + (i / cote) * 2 * Math.PI)]) }); }
    for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * Math.PI; L.push({ t: 'ligne', c: choix([1, 9, 6]), p: [[cx + 0.08 * Math.cos(a) * 0.75, cy + 0.08 * Math.sin(a)], [cx + 0.48 * Math.cos(a) * 0.75, cy + 0.48 * Math.sin(a)]] }); }
  } else if (style === 'soleil') {
    for (let k = 7; k > 0; k--) L.push({ t: 'cercle', c: [4, 5, 6, 15, 6, 5, 4][k - 1], plein: true, motif: k % 2 ? 0 : 3, r: k * 0.045, p: [[0.5, 0.55]] });
    for (let k = 0; k < 10; k++) L.push({ t: 'arc', c: choix([6, 1, 9]), r: 0.3 + k * 0.012, a0: Math.PI, a1: 2 * Math.PI, p: [[0.5, 0.55]] });
    L.push({ t: 'rect', c: choix([12, 11]), plein: true, motif: 2, p: [[0, 0.75], [1, 1]] });
  } else {
    for (let k = 0; k < 6; k++) L.push({ t: 'rect', c: [12, 11, 10, 13, 12, 11][k], plein: true, motif: k % 2 ? 2 : 0, p: [[0, k / 6], [1, (k + 1) / 6]] });
  }
  // L'onde : la forme du son de l'instant, tracée comme un trait incrémental
  if (onde && onde.length) for (let r = 0; r < (style === 'onde' ? 5 : 1); r++) { const y0 = style === 'onde' ? 0.15 + r * 0.17 : 0.9; const amp = style === 'onde' ? 0.08 : 0.05; L.push({ t: 'ligne', c: choix([6, 9, 7, 1, 5]), p: onde.map((v, i) => [i / (onde.length - 1), y0 + v * amp * (1 + r * 0.3)]) }); }
  return L;
}

const PT = ([x, y]) => [snap(Math.min(255 / 256, Math.max(0, x))), snap(Math.min(191 / 256, Math.max(0, (1 - y) * 0.75)))];
const composer = (onde) => convertir(composerBrut(onde));
function convertir(L) {
  return L.map((c) => {
    if (c.t === 'efface') return { t: 'clear', c: c.c, p: [] };
    if (c.t === 'rect') return { t: 'rect', c: c.c, fill: !!c.plein, pat: c.motif || 0, p: c.p.map(PT) };
    if (c.t === 'poly') return { t: 'poly', c: c.c, fill: !!c.plein, pat: c.motif || 0, p: c.p.map(PT) };
    if (c.t === 'ligne') return c.p.length === 2 ? { t: 'line', c: c.c, tex: 0, p: c.p.map(PT) } : { t: 'incr', c: c.c, fill: false, tex: 0, p: c.p.map(PT) };
    if (c.t === 'cercle') { const [x, y] = c.p[0]; return { t: 'circle', c: c.c, fill: !!c.plein, pat: c.motif || 0, p: [PT([x - c.r, y]), PT([x + c.r, y])] }; }
    if (c.t === 'arc') { const [x, y] = c.p[0]; const at = (a) => [x + c.r * Math.cos(a), y + ((c.r * 4) / 3) * Math.sin(a)]; return { t: 'arc', c: c.c, fill: false, tex: 0, p: [PT(at(c.a0)), PT(at((c.a0 + c.a1) / 2)), PT(at(c.a1))] }; }
    return null;
  }).filter(Boolean);
}
// ---------- 📖 Le conte : des décors, chacun avec son ambiance (couleurs et mouvement) ----------
const rnd = (a, b) => a + R() * (b - a);
function ville() {
  const L = [{ t: 'efface', c: 12 }, { t: 'cercle', c: 15, plein: true, r: 0.06, p: [[0.8, 0.16]] }];
  for (let k = 0; k < 40; k++) { const x = R(), y = R() * 0.45; L.push({ t: 'rect', c: choix([1, 15, 9]), plein: true, p: [[x, y], [x + 0.004, y + 0.006]] }); }
  for (let x = 0; x < 1;) { const w = rnd(0.06, 0.13), h = rnd(0.3, 0.68); L.push({ t: 'rect', c: choix([3, 2, 13]), plein: true, p: [[x, 1 - h], [Math.min(1, x + w - 0.008), 0.93]] });
    for (let yy = 1 - h + 0.03; yy < 0.9; yy += 0.05) for (let xx = x + 0.012; xx < x + w - 0.025; xx += 0.025) if (R() < 0.45) L.push({ t: 'rect', c: choix([6, 6, 5, 15]), plein: true, p: [[xx, yy], [xx + 0.012, yy + 0.022]] });
    x += w; }
  L.push({ t: 'rect', c: 0, plein: true, p: [[0, 0.93], [1, 1]] });
  for (let k = 0; k < 8; k++) L.push({ t: 'ligne', c: 6, p: [[k / 8 + 0.02, 0.965], [k / 8 + 0.07, 0.965]] });
  return L;
}
function foret() {
  const L = [{ t: 'efface', c: 10 }, { t: 'cercle', c: 6, plein: true, r: 0.07, p: [[0.25, 0.2]] }, { t: 'rect', c: 8, plein: true, p: [[0, 0.62], [1, 1]] }, { t: 'rect', c: 7, plein: true, motif: 2, p: [[0, 0.62], [1, 0.66]] }];
  for (const [y0, c, n] of [[0.62, 8, 9], [0.78, 3, 7], [0.98, 0, 6]]) for (let k = 0; k < n; k++) { const x = (k + rnd(0, 0.6)) / n, h = rnd(0.22, 0.4) * (y0 / 0.8), w = h * 0.38;
    L.push({ t: 'rect', c: 14, plein: true, p: [[x - 0.008, y0 - 0.05], [x + 0.008, y0]] }, { t: 'poly', c, plein: true, p: [[x - w, y0 - 0.04], [x, y0 - h], [x + w, y0 - 0.04]] }); }
  for (let k = 0; k < 12; k++) L.push({ t: 'cercle', c: choix([6, 7, 15]), plein: true, r: 0.004, p: [[R(), rnd(0.55, 0.95)]] });
  return L;
}
function mer() {
  const L = [{ t: 'efface', c: 9 }]; for (let k = 0; k < 4; k++) L.push({ t: 'rect', c: [9, 10, 5, 6][k], plein: true, motif: k % 2 ? 2 : 0, p: [[0, 0.2 + k * 0.08], [1, 0.28 + k * 0.08]] });
  L.push({ t: 'cercle', c: 6, plein: true, r: 0.1, p: [[0.62, 0.52]] }, { t: 'rect', c: 11, plein: true, p: [[0, 0.52], [1, 1]] }, { t: 'rect', c: 12, plein: true, motif: 2, p: [[0, 0.75], [1, 1]] });
  for (let k = 0; k < 7; k++) { const y = 0.56 + k * k * 0.009; L.push({ t: 'ligne', c: choix([6, 15]), p: [[0.62 - 0.03 * (k + 1), y], [0.62 + 0.03 * (k + 1), y]] }); }
  for (let k = 0; k < 10; k++) { const y = rnd(0.6, 0.97), x = R(); L.push({ t: 'arc', c: choix([1, 9]), r: 0.03, a0: Math.PI, a1: 2 * Math.PI, p: [[x, y]] }); }
  L.push({ t: 'poly', c: 14, plein: true, p: [[0.18, 0.66], [0.34, 0.66], [0.31, 0.7], [0.21, 0.7]] }, { t: 'poly', c: 15, plein: true, p: [[0.26, 0.65], [0.26, 0.48], [0.33, 0.64]] });
  return L;
}
function etoiles() {
  const L = [{ t: 'efface', c: 0 }, { t: 'cercle', c: 13, plein: true, r: 0.12, p: [[0.68, 0.58]] }, { t: 'cercle', c: 4, plein: true, motif: 3, r: 0.12, p: [[0.68, 0.58]] }];
  for (let k = 0; k < 70; k++) { const x = R(), y = R(); L.push({ t: 'rect', c: choix([1, 1, 15, 9, 6]), plein: true, p: [[x, y], [x + 0.004, y + 0.005]] }); }
  for (let k = 0; k < 3; k++) L.push({ t: 'arc', c: 6, r: 0.2 + k * 0.012, a0: Math.PI * 0.95, a1: Math.PI * 2.05, p: [[0.68, 0.58]] });
  L.push({ t: 'cercle', c: 15, plein: true, r: 0.04, p: [[0.2, 0.25]] }, { t: 'ligne', c: 9, p: [[0.05, 0.08], [0.32, 0.4]] }, { t: 'cercle', c: 1, plein: true, r: 0.012, p: [[0.32, 0.4]] });
  return L;
}
// La maison plus grande dedans que dehors : un couloir qui n'en finit pas, des portes ouvertes sur le noir.
// (Un clin d'œil, tracé à notre façon.)
function maison() {
  const L = [{ t: 'efface', c: 3 }];
  for (const [a, b] of [[[0, 0], [0.5, 0.5]], [[1, 0], [0.5, 0.5]], [[0, 1], [0.5, 0.5]], [[1, 1], [0.5, 0.5]]]) L.push({ t: 'ligne', c: 2, p: [a, b] });
  for (let k = 0; k < 12; k++) { const e = 0.5 * Math.pow(0.78, k); L.push({ t: 'rect', c: k % 3 === 0 ? 1 : 2, plein: false, p: [[0.5 - e, 0.5 - e], [0.5 + e, 0.5 + e]] }); }
  for (const cote of [-1, 1]) for (let k = 0; k < 4; k++) { const e1 = 0.5 * Math.pow(0.78, k * 2 + 1), e2 = 0.5 * Math.pow(0.78, k * 2 + 1.7); const x1 = 0.5 + cote * e1 * 0.98, x2 = 0.5 + cote * e2 * 0.98;
    L.push({ t: 'poly', c: 0, plein: true, p: [[x1, 0.5 - e1 * 0.55], [x2, 0.5 - e2 * 0.55], [x2, 0.5 + e2 * 0.98], [x1, 0.5 + e1 * 0.98]] }); }
  L.push({ t: 'rect', c: 0, plein: true, p: [[0.5 - 0.012, 0.5 - 0.012], [0.5 + 0.012, 0.5 + 0.012]] });
  return L;
}
// Les ambiances : la même palette de 16 couleurs, teintée autrement (valeurs de 0 à 7, comme Telidon).
const AMBIANCES = {
  jour: (P) => P,
  aube: (P) => P.map((q, i) => ({ 9: [7, 5, 4], 10: [7, 4, 5], 11: [5, 2, 5], 12: [3, 1, 4], 13: [6, 2, 4] }[i] || q)),
  nuit: (P) => P.map((q, i) => ([1, 6, 15, 9, 5].includes(i) ? q : [q[0] * 0.45, q[1] * 0.5, Math.min(7, q[2] * 0.6 + 1.4)])),
  foret: (P) => P.map((q, i) => ({ 10: [3, 6, 5], 11: [0, 4, 2], 12: [0, 2, 1], 13: [2, 4, 1], 9: [4, 7, 5] }[i] || q)),
  neon: (P) => P.map((q, i) => ({ 2: [4, 0, 6], 3: [2, 0, 3], 11: [7, 0, 7], 12: [3, 0, 4], 13: [7, 2, 7], 14: [7, 0, 4], 10: [0, 7, 7] }[i] || q)),
  froid: (P) => P.map((q) => { const l = q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11; return [l * 0.75, l * 0.88, Math.min(7, l * 1.05 + 0.5)]; }),
  sepia: (P) => P.map((q) => { const l = q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11; return [Math.min(7, l * 1.1 + 0.5), l * 0.9 + 0.2, l * 0.6]; }),
};
const NOMS_AMB = { auto: 'Selon le décor', surprise: '🎲 Surprise (change souvent)', jour: 'Jour (les couleurs d’origine)', aube: 'Aube (rose et orangé)', nuit: 'Nuit (bleue, les lumières brillent)', foret: 'Forêt (verts)', neon: 'Néon (magenta, cyan)', froid: 'Froid (presque monochrome)', sepia: 'Sépia (vieux film)' };
export const CHAPITRES = [
  { nom: 'L’aube sur le lac', scene: () => paysage(), amb: 'aube', mouv: 'vague' },
  { nom: 'La ville, la nuit', scene: () => convertir(ville()), amb: 'nuit', mouv: 'defile' },
  { nom: 'La forêt', scene: () => convertir(foret()), amb: 'foret', mouv: 'pouls' },
  { nom: 'La mer', scene: () => convertir(mer()), amb: 'jour', mouv: 'vague' },
  { nom: 'Les étoiles', scene: () => convertir(etoiles()), amb: 'neon', mouv: 'tunnel' },
  { nom: 'La maison plus grande dedans', scene: () => convertir(maison()), amb: 'froid', mouv: 'tunnel' },
  { nom: 'Le vieux film', scene: () => paysage(), amb: 'sepia', mouv: 'glitch' },
  { nom: 'Le studio', scene: () => grille(), amb: 'neon', mouv: 'kaleido' },
];
let ondeCourante = [];
// Tout ce qui peut passer à l'écran. Les 8 premiers viennent du conte; les suivants étaient des « scènes » à part.
const DECORS = [...CHAPITRES, { nom: 'Images inventées', scene: () => composer(ondeCourante), amb: 'jour', mouv: 'defile' }, { nom: 'Écran noir (les notes seules)', scene: () => [{ t: 'clear', c: 0, p: [] }], amb: 'jour', mouv: 'vague' }];
const COURTS = ['Lac', 'Ville', 'Forêt', 'Mer', 'Étoiles', 'Maison', 'Vieux film', 'Studio', 'Inventées', 'Noir'];
const MIEN = DECORS.length; // « Mon dessin de l'Atelier », quand il y en a un
const FX = Object.keys(EFFETS).filter((k) => k !== 'auto');
const KINECT = /kinect|virtual|virtuelle|obs|syphon|touch ?designer/i;

// Une note devient une forme vivante : sa classe de hauteur choisit la couleur (12 couleurs, une par note) et la
// forme, sa force choisit la taille. Les notes voisines dans la gamme tombent loin l'une de l'autre (cycle des
// quintes), pour que l'écran se remplisse partout. Chaque forme a sa façon de bouger, rebondit sur les bords et,
// au bout de quelques secondes, se dissout pixel par pixel.
const GENRES = ['monte', 'tombe', 'file', 'grandit', 'orbite', 'pop'];
function nouvelleForme(midi, force, now) {
  const pc = ((Math.round(midi) % 12) + 12) % 12;
  const r0 = 0.02 + force * 0.06;
  const genre = GENRES[Math.floor(R() * GENRES.length)];
  const x = Math.min(0.94, Math.max(0.06, 0.06 + 0.88 * (((pc * 7) % 12) / 11) + (R() - 0.5) * 0.1));
  const y = 0.08 + R() * 0.6;
  const v = 0.1 + R() * 0.2;
  return { c: 4 + pc, t: pc % 4, r0, x, y, x0: x, y0: y, ne: now, vie: 2200 + force * 2600 + R() * 1200, genre,
    vx: genre === 'file' ? (R() < 0.5 ? -1 : 1) * (0.2 + R() * 0.3) : (R() - 0.5) * 0.06,
    vy: genre === 'monte' ? v : genre === 'tombe' ? -v : (R() - 0.5) * 0.06, ph: R() * 6.3 };
}
// Où en est la forme à l'instant : sa place, sa taille, et ce qu'il en reste (1 = entière, 0 = dissoute).
function formeA(f, now, dt, figee) {
  const age = (now - f.ne) / 1000;
  let r = f.r0 * Math.min(1, 0.35 + age * 5); // elle éclot
  if (f.genre === 'grandit') r = f.r0 * (1 + age * 2.2);
  if (f.genre === 'pop') r = f.r0 * (1 + Math.sin(age * 9) * 0.35);
  if (!figee) {
    if (f.genre === 'orbite') { f.x = f.x0 + Math.cos(age * 2.4 + f.ph) * 0.1; f.y = f.y0 + Math.sin(age * 2.4 + f.ph) * 0.08; }
    else { f.x += f.vx * dt / 1000; f.y += f.vy * dt / 1000; }
  }
  r = Math.min(r, 0.2);
  // Elle rebondit sur les bords (jamais écrasée contre eux).
  if (f.x < r) { f.x = r; f.vx = Math.abs(f.vx); } if (f.x > 1 - r) { f.x = 1 - r; f.vx = -Math.abs(f.vx); }
  if (f.y < r) { f.y = r; f.vy = Math.abs(f.vy); } if (f.y > 0.745 - r) { f.y = 0.745 - r; f.vy = -Math.abs(f.vy); }
  const reste = figee ? 1 : Math.max(0, Math.min(1, (f.vie / 1000 - age) / (f.vie / 1000 * 0.4)));
  const { x, y, c } = f, q = (p) => p.map(snap);
  let cmd;
  if (f.genre === 'grandit') cmd = { t: 'circle', c, fill: false, tex: 0, p: [q([x - r, y]), q([x + r, y])] };
  else if (f.t === 0) cmd = { t: 'circle', c, fill: true, pat: 0, p: [q([x - r, y]), q([x + r, y])] };
  else if (f.t === 1) cmd = { t: 'rect', c, fill: true, pat: f.r0 > 0.06 ? 0 : 3, p: [q([x - r, y - r]), q([x + r, y + r])] };
  else if (f.t === 2) { const a = age * (f.genre === 'pop' ? 0 : 2) + f.ph; cmd = { t: 'poly', c, fill: true, pat: 0, p: [0, 1, 2].map((i) => q([x + r * Math.cos(a + (i * 2 * Math.PI) / 3), y + r * Math.sin(a + (i * 2 * Math.PI) / 3)])) }; }
  else cmd = { t: 'arc', c, fill: false, tex: 0, p: [q([x - r, y]), q([x, y + r]), q([x + r, y])] };
  return { cmd, reste, fini: !figee && age * 1000 > f.vie };
}

// Le mouvement : l'image entière bouge. Calculé à chaque image, pixel par pixel, à partir du dessin tracé.
const MOUVEMENTS = { auto: 'Tout seul (change souvent)', fixe: 'Fixe', defile: 'Défilement', vague: 'Vagues', pouls: 'Pouls (zoom sur les basses)', tunnel: 'Tunnel', kaleido: 'Kaléidoscope', tourbillon: 'Tourbillon', miroir: 'Miroir à 4', glitch: 'Glitch' };
const CYCLE = ['defile', 'kaleido', 'vague', 'tunnel', 'miroir', 'tourbillon', 'pouls', 'glitch'];
const CX = W / 2, CY = H / 2, TAU = Math.PI * 2;
const RAY = new Float32Array(W * H), ANG = new Float32Array(W * H);
for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const dx = x + 0.5 - CX, dy = y + 0.5 - CY; RAY[i] = Math.hypot(dx, dy); ANG[i] = Math.atan2(dy, dx); }
const md = (a, n) => ((a % n) + n) % n;

// Le texte d'un dessin de l'Atelier : chaque lettre devient des pixels, tirés d'un petit canevas.
const tcache = new Map();
function texte(s, cols) {
  const k = `${s}|${cols}`; if (tcache.has(k)) return tcache.get(k);
  const cw = W / cols, fs = Math.max(7, Math.round(cw * 1.5)), cv = document.createElement('canvas');
  cv.width = Math.ceil(cw * Math.max(1, s.length)) + 2; cv.height = Math.ceil(fs * 1.15);
  const x = cv.getContext('2d'); x.font = `bold ${fs}px "Courier New",Courier,monospace`; x.textBaseline = 'bottom';
  [...s].forEach((ch, i) => x.fillText(ch, Math.round(i * cw), cv.height));
  const d = x.getImageData(0, 0, cv.width, cv.height).data, o = [];
  for (let y = 0; y < cv.height; y++) for (let xx = 0; xx < cv.width; xx++) if (d[(y * cv.width + xx) * 4 + 3] > 110) o.push(xx, cv.height - 1 - y);
  tcache.set(k, o); return o;
}

// Le redressement des 4 coins (homographie), pour projeter sur une surface vue de biais.
const adj = (m) => [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
const mul = (a, b) => { const c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let t = 0; for (let k = 0; k < 3; k++) t += a[3 * i + k] * b[3 * k + j]; c[3 * i + j] = t; } return c; };
const mulV = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const base = (p) => { const m = [p[0][0], p[1][0], p[2][0], p[0][1], p[1][1], p[2][1], 1, 1, 1], v = mulV(adj(m), [p[3][0], p[3][1], 1]); return mul(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); };
export function homographie(src, dst) { const t = mul(base(dst), adj(base(src))); for (let i = 0; i < 9; i++) t[i] /= t[8]; return t; }

export default {
  id: 'telidon',
  mount(el) {
    const projo = window.name === 'telidon-projo'; // la fenêtre ouverte pour le projecteur
    if (projo) document.body.classList.add('tl-seul');
    const etat = { doux: true, rendu: 'telidon', effet: 'auto', quant: false, amb: 'auto', ombre: true, miroir: false, scene: 'auto', app: true, micro: true, midi: true, vitesse: true, basses: true, tourne: true, relance: false, notes: true, pont: true, sens: 5, mouv: 'auto', disparait: true, eclats: true, ...store.get(CLE, {}) };
    let dessin = null; // un dessin ouvert depuis l'Atelier Telidon (.json)
    try { dessin = store.get(CLE + '-dessin', null); } catch { dessin = null; }
    const garder = () => store.set(CLE, etat);
    if (!etat.v2) Object.assign(etat, { v2: true, scene: 'conte', style: 'mix', decors: [], effets: [], garde: false }); // l'écran simplifié : on repart au plus simple
    etat.garde = false; garder();

    el.innerHTML = `
      ${projo ? '<p class="tl-projo-aide">Touchez l’image pour le plein écran.</p>' : ''}<div class="mod-head tl-cache"><div>
        <p class="eyebrow">Jouer · Telidon</p>
        <h1>Le son dessine en Telidon.</h1>
        <p class="muted">Un écran de vidéotex canadien de 1981 qui se trace en direct : il suit le son de l’app, le micro et les claviers. Pour jouer, ou pour projeter en mapping.</p>
      </div></div>
      <div class="tl-plan"><div class="tl-gauche"><div class="tl-ecran"><p class="tl-chap" aria-live="polite"></p><canvas width="${W}" height="${H}" aria-label="Écran Telidon qui réagit au son"></canvas></div>
      <div class="tl-sous tl-rangee tl-cache"><p class="tl-nom"></p>
        <button class="btn" data-tl="suivant">Une autre</button><button class="btn" data-tl="garder" aria-pressed="false">Garder celle-ci</button><button class="btn" data-tl="plein">Plein écran</button></div>
      </div>
      <div class="tl-cote tl-cache">
        <section><h2>Caméra</h2>
          <select data-cam-id aria-label="Quelle caméra"><option value="non">Aucune</option><option value="">Caméra de l’ordi</option><option value="kinect">Kinect</option></select>
          <div class="tl-cam-suite" hidden>
            <div class="tl-seg" role="group" aria-label="Ce que la caméra montre"><button type="button" data-cam="mouv">Mes mouvements</button><button type="button" data-cam="image">Mon image</button></div>
            <button class="btn" data-tl="detour" hidden>Enlever le fond derrière moi</button>
            <div class="tl-kinect" hidden><b class="tl-k-etat" role="status">Kinect choisie</b><a class="btn" data-tl="kinect" href="kinectflip://demarrer">Démarrer la Kinect</a><p>La profondeur et l’infrarouge se choisissent dans TouchDesigner.</p>
              <details><summary>L’image ne vient pas?</summary><p>« Démarrer la Kinect » ouvre tout, seulement sur le Mac où elle est installée. Si Chrome demande la permission, accepte. Sinon, vérifie :</p><ol><li>TouchDesigner est ouvert et montre la Kinect.</li><li>Dans OBS, la caméra virtuelle est démarrée.</li><li>Choisis « Aucune », puis la Kinect à nouveau.</li></ol></details></div>
          </div></section>
        <section><h2>Style</h2>
          <div class="tl-seg" role="group" aria-label="Style"><button type="button" data-style="telidon">Telidon</button><button type="button" data-style="mix">Les deux</button><button type="button" data-style="trip">Psychédélique</button></div>
          <p class="tl-b-aide tl-seules">Les images changent toutes seules.</p>
          <details class="tl-menu"><summary>Choisir mes décors</summary><p class="tl-b-aide tl-regle"></p><div class="tl-tuiles"></div><div class="tl-effets"></div></details></section>
        <section><h2>Musique</h2>
          <div class="tl-b-row"><button class="btn" data-tl="groove" aria-pressed="false">Groove d’essai</button><button class="btn tl-mic" data-tl="micro" aria-pressed="false">Micro</button></div>
          <span class="tl-ecoute"><span class="tl-niveau" aria-hidden="true"><i></i></span><span class="tl-lu">Silence</span></span></section>
      <details class="tl-reglages-d"><summary>Plus de réglages</summary>
      <section class="tl-reglages">
        <div>
          <h2>L’image</h2>
          <label><input type="checkbox" data-k="doux"> Doux pour les yeux (moins de clignotements)</label>
          <label class="tl-sens">Couleurs <select data-k="amb">${Object.entries(NOMS_AMB).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
          <label class="tl-sens">Mouvement <select data-k="mouv">${Object.entries(MOUVEMENTS).map(([k, n]) => `<option value="${k}">${k === 'auto' ? 'Selon le décor' : n}</option>`).join('')}</select></label>
          <button class="btn tl-quant" data-tl="quant" aria-pressed="false">⚛ Mots quantiques</button>
          <button class="btn" data-tl="fenetre">Sur le projecteur (2e écran)</button>
        </div>
        <div>
          <h2>Ce qu’il écoute</h2>
          <label><input type="checkbox" data-k="app"> Le son de Diapason (cet onglet et les autres)</label>
          <label><input type="checkbox" data-k="micro"> Le micro (voix, guitare)</label>
          <label><input type="checkbox" data-k="midi"> Les claviers MIDI</label>
          <label><input type="checkbox" data-k="pont"> Le pont ASIO (toutes les voies de la console)</label>
          <label><input type="checkbox" data-k="ombre"> 🎥 Ma silhouette dans l’image (avec la caméra)</label>
        </div>
        <div>
          <h2>Comment il réagit</h2>
          <label><input type="checkbox" data-k="vitesse"> Le tracé accélère avec le volume</label>
          <label><input type="checkbox" data-k="basses"> Les couleurs s’éclairent avec les basses</label>
          <label><input type="checkbox" data-k="tourne"> Les couleurs tournent sur les temps forts</label>
          <label><input type="checkbox" data-k="relance"> Chaque temps fort relance le tracé</label>
          <label><input type="checkbox" data-k="notes"> Chaque note pose sa forme (couleur = note)</label>
          <label><input type="checkbox" data-k="disparait"> Les formes bougent puis s’effacent toutes seules</label>
          <label><input type="checkbox" data-k="eclats"> Les temps forts font éclater des formes</label>
          <label class="tl-sens">Sensibilité <input type="range" min="1" max="10" data-k="sens" aria-label="Sensibilité"></label>
        </div>
        <div>
          <h2>Le dessin</h2>
          <label class="tl-fichier">Ouvrir un dessin de l’Atelier Telidon (.json)<input type="file" accept=".json,application/json"></label>
          <button class="btn" data-tl="effacer">Effacer les formes des notes</button>
          <p class="muted tl-note">En plein écran : touche l’écran pour les boutons. Échap pour sortir, C pour ajuster les 4 coins (projeter sur un mur, une boîte), Espace pour une nouvelle image, M pour le pattern suivant, R pour recentrer. « Sur le projecteur » ouvre l’écran seul dans sa fenêtre : glisse-la sur le 2e écran et touche l’image.</p>
        </div>
      </section></details></div></div>
      <div class="tl-proj" hidden>
        <canvas width="${W * 5}" height="${H * 5}"></canvas>
        ${[0, 1, 2, 3].map((i) => `<span class="tl-coin" data-i="${i}" aria-hidden="true"></span>`).join('')}
        <div class="tl-pbar"><button class="btn" data-tl="coins">Ajuster les coins</button><button class="btn" data-tl="recentrer">Recentrer</button><button class="btn" data-tl="retracer">Retracer</button><button class="btn" data-tl="mouv">Pattern suivant</button><button class="btn primary" data-tl="sortir">Quitter</button></div>
      </div>`;
    const $ = (s) => el.querySelector(s);
    const ecran = $('.tl-ecran canvas'), ctx = ecran.getContext('2d');
    // 🌀 Le rendu psychédélique : une deuxième toile (WebGL) qui prend l'écran Telidon et le replie, le réinjecte, le fait tourner.
    let trip = null;
function rendu(r) {
      if (r === 'trip' && !trip) { trip = creerTrip(ecran); if (!trip) { if (!sansTrip) toast('Cet appareil ne permet pas le rendu psychédélique (WebGL).'); sansTrip = true; r = 'telidon'; } else ecran.after(trip.canvas); }
      etat.rendu = r; ecran.hidden = r === 'trip'; if (trip) { trip.canvas.hidden = r !== 'trip'; trip.choisir(FX[conte.fx]); }
    }
    let sansTrip = false;
    const img = ctx.createImageData(W, H);
    const fb = new Uint8Array(W * H);
    const vue = new Uint8Array(W * H);
    const src = new Uint8Array(W * H); // le dessin + les formes vivantes, avant le mouvement
    const M = { t: 0, x: 0, y: 0, courant: CYCLE[0], depuis: performance.now(), rotVu: 0, battus: 0, glitch: new Float32Array(H), ligne: new Int16Array(Math.max(W, H)), col: new Int16Array(W) };
    function patternSuivant() {
      if (etat.mouv === 'auto') { const C = etat.doux ? CYCLE.filter((x) => x !== 'glitch') : CYCLE; M.courant = C[(C.indexOf(M.courant) + 1) % C.length]; }
      else { etat.mouv = CYCLE[(CYCLE.indexOf(etat.mouv) + 1) % CYCLE.length]; garder(); const s = el.querySelector('[data-k=mouv]'); if (s) s.value = etat.mouv; }
      M.depuis = performance.now(); M.battus = 0;
    }

    // Les réglages.
    el.querySelectorAll('[data-k]').forEach((i) => { const k = i.dataset.k; if (i.type === 'checkbox') i.checked = !!etat[k]; else i.value = etat[k]; });
    el.addEventListener('change', (e) => {
      if (e.target.matches('[data-cam-id]')) { choisirCamera(e.target.value); return; }
      const i = e.target.closest('[data-k]'); if (!i) return; const k = i.dataset.k;
      etat[k] = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value; garder();
      if (k === 'app') brancherApp();
      if (k === 'mouv') { M.depuis = performance.now(); if (etat.mouv === 'auto') M.courant = chap().mouv; }
      if (k === 'amb') { surprise.t = 0; toast(`Ambiance : ${NOMS_AMB[etat.amb] || etat.amb}.`); }
    });
    el.querySelector('.tl-reglages input[type=range]').addEventListener('input', (e) => { etat.sens = +e.target.value; garder(); });

    // ---------- Les oreilles : le son de l'app, le micro, les claviers ----------
    const c = audio();
    let anApp = null; const td = new Uint8Array(2048), fd = new Uint8Array(1024);
    function brancherApp() {
      if (etat.app && !anApp) { anApp = c.createAnalyser(); anApp.fftSize = 2048; anApp.smoothingTimeConstant = 0.6; finalOut().connect(anApp); }
      if (!etat.app && anApp) { try { finalOut().disconnect(anApp); } catch { /* déjà débranché */ } anApp = null; }
    }
    brancherApp();
    const micBtn = $('.tl-mic');
    const majMic = () => { micBtn.textContent = mic.active ? 'Micro ouvert (couper)' : 'Micro'; micBtn.classList.toggle('primary', !!mic.active); micBtn.setAttribute('aria-pressed', String(!!mic.active)); };
    majMic();
    const offMic = onMicStatus(majMic);
    // Une note au micro : quand la hauteur change de demi-ton et se tient, elle pose sa forme.
    let derniere = null;
    const offPitch = onPitch((res, rms) => {
      if (!etat.micro || !etat.notes || !res) { if (!res) derniere = null; return; }
      const m = Math.round(res.midi); if (m === derniere) return; derniere = m;
      poser(m, Math.min(1, rms * 6 * gain()));
    });
    const offNotes = onNotes((k, note, vel, on) => { if (on && etat.midi && etat.notes) poser(note, vel / 127); });

    const loin = { lvl: 0, bass: 0, t: 0 };
    const bonjour = () => { try { canalTelidon?.postMessage({ t: 'bonjour', de: canalTelidon.id }); } catch { /* rien */ } };
    const minBonjour = setInterval(() => { if (etat.app) bonjour(); }, 1000); bonjour();
    const recoit = (e) => { if (e.data?.t === 'son') { loin.lvl = e.data.lvl; loin.bass = e.data.bass; loin.t = performance.now(); } };
    canalTelidon?.addEventListener('message', recoit);
    const S = { lvl: 0, bass: 0, moy: 0, rot: 0, temps: 0 };
    let anPont = null, pontSrc = null;
    const gain = () => (etat.sens || 5) / 5;
    function mesurer(an) {
      an.getByteTimeDomainData(td); let s = 0; for (let i = 0; i < an.fftSize; i++) { const d = (td[i] - 128) / 128; s += d * d; }
      an.getByteFrequencyData(fd); const hz = c.sampleRate / an.fftSize, n = Math.max(2, Math.round(160 / hz)); let b = 0; for (let i = 1; i <= n; i++) b += fd[i];
      return [Math.sqrt(s / an.fftSize), b / n / 255];
    }
    function ecouter(now) {
      let l = 0, b = 0;
      if (anApp) { const [x, y] = mesurer(anApp); l = Math.max(l, x); b = Math.max(b, y); }
      if (etat.micro && mic.active && mic.analyser) { const [x, y] = mesurer(mic.analyser); l = Math.max(l, x); b = Math.max(b, y); }
      const sp = etat.pont && pont.etat === 'ouvert' ? sortiePont() : null; // le pont ASIO : toutes les voies mélangées
      if (sp !== pontSrc) { try { pontSrc?.disconnect(anPont); } catch { /* rien */ } pontSrc = sp; if (sp) { anPont ||= c.createAnalyser(); anPont.fftSize = 2048; sp.connect(anPont); } }
      if (pontSrc) { const [x, y] = mesurer(anPont); l = Math.max(l, x); b = Math.max(b, y); }
      const g = gain();
      const ll = etat.app && now - loin.t < 500 ? loin.lvl / 4 : 0; const lb = etat.app && now - loin.t < 500 ? loin.bass / 1.3 : 0; // un autre onglet de Diapason
      l = Math.max(l, ll); b = Math.max(b, lb);
      S.lvl = Math.min(1, l * 4 * g); S.bass = Math.min(1, b * 1.3 * g);
      if (anApp) { const n = 64; const pas = Math.floor(td.length / n); ondeCourante = [...Array(n)].map((_, i) => Math.max(-1, Math.min(1, ((td[i * pas] - 128) / 128) * 4))); } S.moy = S.moy * 0.94 + S.bass * 0.06;
      if (S.bass > 0.15 && S.bass > S.moy * 1.25 + 0.04 && now - S.temps > 300) { S.temps = now; S.rot++; if (etat.relance) retracer(); if (etat.eclats) { const n = S.bass > 0.55 ? 2 : 1; for (let i = 0; i < n; i++) poser(40 + Math.floor(R() * 44), 0.3 + S.bass * 0.6); } }
    }

    // ---------- 🎥 La caméra : le mouvement devant l'ordi fait réagir l'image ----------
    // On compare chaque image (réduite à 80 × 60, en miroir) à la précédente : les points qui ont changé sont le
    // mouvement. Sa quantité accélère le tracé, son centre pose une forme (à gauche les graves, à droite les aigus),
    // un grand geste change le pattern, et la silhouette (avec une traînée) se dessine en couleurs Telidon.
    // Plus tard, le pont Kinect enverra ici sa profondeur, au même endroit.
    const CW = 80, CH = 60;
    const MW = 160, MH = 120; // le miroir : l'image en 160 × 120, chaque point devient 2 × 2 sur l'écran Telidon
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v / 16 - 0.5) * 56);
    const cam = { on: false, flux: null, video: null, cv: null, cx: null, avant: null, trace: new Float32Array(CW * CH), niv: 0, dern: 0, forme: 0, geste: 0, teinte: 4 };
cam.choix = 'non'; cam.essai = 0;
    const camLabel = () => cam.flux?.getVideoTracks()[0]?.label || '';
    const estKinect = () => cam.choix === 'kinect' || KINECT.test(camLabel());
    function majCam() {
      const s = $('.tl-cam-suite'); s.hidden = cam.choix === 'non'; $('.tl-kinect').hidden = !(cam.choix !== 'non' && estKinect());
      el.querySelectorAll('[data-cam]').forEach((b) => b.setAttribute('aria-pressed', (b.dataset.cam === 'image') === !!etat.miroir));
    }
    const etatKinect = (texte, aide) => { $('.tl-k-etat').textContent = texte; $('.tl-kinect details').open = !!aide; };
    // La liste : aucune, celle de l'ordi, la Kinect (reçue par la caméra virtuelle d'OBS), puis les autres caméras branchées.
    async function listerCameras() {
      const sel = $('[data-cam-id]'); if (!sel || !navigator.mediaDevices?.enumerateDevices) return [];
      const L = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput' && d.label);
      const autres = L.filter((d) => !KINECT.test(d.label));
      sel.innerHTML = '<option value="non">Aucune</option><option value="">Caméra de l’ordi</option><option value="kinect">Kinect</option>'; if (autres.length > 1) for (const d of autres) sel.add(new Option(d.label, d.deviceId));
      if (cam.choix && ![...sel.options].some((o) => o.value === cam.choix)) sel.add(new Option(camLabel() || 'Autre caméra', cam.choix));
      sel.value = cam.choix; return L;
    }
    const ouvrirFlux = (id) => navigator.mediaDevices.getUserMedia({ video: id ? { deviceId: { exact: id }, width: 320, height: 240 } : { width: 320, height: 240, facingMode: 'user' }, audio: false });
    function fermerCam() { cam.on = false; cam.flux?.getTracks().forEach((x) => x.stop()); cam.flux = null; cam.trace.fill(0); cam.niv = 0; cam.img = null; cam.plaque = null; cam.masque = null; }
    // « Démarrer la Kinect » : le lien kinectflip:// ouvre TouchDesigner et OBS sur le Mac. Pendant ce temps, on réessaie
    // toutes les 5 secondes, pendant 90 secondes, jusqu'à ce qu'une image arrive.
    let attente = 0;
    function attendreKinect() {
      clearInterval(attente); const fin = Date.now() + 90000; etatKinect('Je démarre la Kinect…');
      attente = setInterval(async () => {
        if (cam.choix !== 'kinect') { clearInterval(attente); return; }
        if (cam.on && !cam.noir && performance.now() - cam.debut > 3500) { clearInterval(attente); etatKinect('Kinect branchée'); return; }
        if (Date.now() > fin) { clearInterval(attente); etatKinect('La Kinect n’a pas démarré', true); return; }
        if (!cam.on) { await choisirCamera('kinect'); if (!cam.on && cam.choix === 'kinect') etatKinect('Je démarre la Kinect…'); }
      }, 5000);
    }
    async function choisirCamera(v) {
      const essai = ++cam.essai; fermerCam(); cam.choix = v; if (v === 'kinect') etatKinect('Je cherche la Kinect…'); majMiroirBtn(); if (v === 'non') return;
      let flux = null;
      try {
        if (v === 'kinect') {
          let L = await listerCameras();
          if (!L.length) { (await ouvrirFlux('')).getTracks().forEach((x) => x.stop()); L = await listerCameras(); } // les noms n'apparaissent qu'après l'autorisation
          const k = L.find((d) => /kinect/i.test(d.label)) || L.find((d) => /obs/i.test(d.label)) || L.find((d) => KINECT.test(d.label));
          if (essai !== cam.essai) return;
          if (!k) { etatKinect('Kinect introuvable', true); return; }
          flux = await ouvrirFlux(k.deviceId);
        } else flux = await ouvrirFlux(v);
      } catch (e) {
        if (essai !== cam.essai) return;
        const refus = e?.name === 'NotAllowedError'; if (v === 'kinect' && !refus) { etatKinect('La Kinect ne répond pas', true); return; }
        cam.choix = 'non'; $('[data-cam-id]').value = 'non'; majMiroirBtn();
        toast(!refus ? 'Cette caméra ne répond pas. Est-elle ouverte dans un autre logiciel?' : /iPhone|iPad/.test(navigator.userAgent) ? 'Caméra refusée : Réglages › Safari › Caméra › Autoriser, puis recharge.' : 'Caméra refusée : autorise-la dans la barre d’adresse (le petit cadenas), puis réessaie.'); return;
      }
      if (essai !== cam.essai) { flux.getTracks().forEach((x) => x.stop()); return; } // on a changé d'idée entre-temps
      cam.flux = flux; flux.getVideoTracks()[0].onended = () => { if (cam.flux !== flux) return; fermerCam(); if (estKinect() || v === 'kinect') etatKinect('L’image s’est arrêtée', true); majMiroirBtn(); };
      cam.video ||= Object.assign(document.createElement('video'), { muted: true, playsInline: true });
      cam.video.srcObject = flux; try { await cam.video.play(); } catch { /* elle démarrera */ }
      if (essai !== cam.essai) return;
      cam.cv ||= Object.assign(document.createElement('canvas'), { width: CW, height: CH }); cam.cx ||= cam.cv.getContext('2d', { willReadFrequently: true });
      cam.avant = null; cam.on = true; cam.vu = true; cam.img = null; cam.debut = performance.now(); cam.noir = false;
      if (estKinect()) etatKinect('Kinect branchée'); listerCameras(); majMiroirBtn();
    }
    function camTic(now) {
      if (!cam.on || now - cam.dern < 50 || cam.video.readyState < 2) { if (!cam.on) return; for (let i = 0; i < cam.trace.length; i++) cam.trace[i] *= 0.9; return; }
      cam.dern = now;
      const x = cam.cx; x.save(); x.translate(CW, 0); x.scale(-1, 1); x.drawImage(cam.video, 0, 0, CW, CH); x.restore(); // en miroir, comme une glace
      const d = x.getImageData(0, 0, CW, CH).data; const g = new Uint8Array(CW * CH);
      for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (d[j] * 3 + d[j + 1] * 6 + d[j + 2]) / 10;
      if (!cam.avant) { cam.avant = g; return; }
      const seuil = 34 - (etat.sens || 5) * 2; let n = 0, sx = 0, sy = 0;
      for (let i = 0; i < g.length; i++) {
        const m = Math.abs(g[i] - cam.avant[i]) > seuil;
        cam.trace[i] = m ? 1 : cam.trace[i] * 0.82;
        if (m) { n++; sx += i % CW; sy += (i / CW) | 0; }
      }
      cam.avant = g;
      if (!cam.noir && estKinect() && now - cam.debut > 3000 && now - cam.debut < 60000) { let s = 0; for (let i = 0; i < g.length; i += 16) s += g[i]; if (s / (g.length / 16) < 4) { cam.noir = true; etatKinect('L’image est toute noire', true); } }
      else if (cam.noir) { let s = 0; for (let i = 0; i < g.length; i += 16) s += g[i]; if (s / (g.length / 16) > 8) { cam.noir = false; etatKinect('Kinect branchée'); } }
      if (etat.miroir) miroirCapte();
      const part = n / g.length; cam.niv = cam.niv * 0.6 + Math.min(1, part * 6) * 0.4;
      if (part > 0.015 && now - cam.forme > 160) { cam.forme = now; const cx = sx / n / CW; poser(40 + Math.round(cx * 44), Math.min(1, 0.25 + part * 5)); }
      if (part > 0.28 && now - cam.geste > 2500) { cam.geste = now; if (bouge()) chapitre(now); S.rot++; }
      if (now % 900 < 60) cam.teinte = 4 + ((cam.teinte - 3) % 12);
    }
    function majMiroirBtn() {
      const on = cam.on && etat.miroir; majCam();
      const d = el.querySelector('[data-tl=detour]'); if (d) { d.hidden = !on; d.textContent = cam.plaque ? 'Refaire : enlever le fond' : 'Enlever le fond derrière moi'; }
      if (!on) { cam.plaque = null; cam.masque = null; if (conte.parMiroir) { conte.parMiroir = false; retracer(); } }
    }
    // Le miroir : chaque point de la caméra prend la plus proche des 16 couleurs de la palette, avec une trame
    // (Bayer 4 × 4) pour les dégradés, comme les écrans de l'époque qui n'avaient pas de demi-teintes.
    function miroirCapte() {
      cam.cv2 ||= Object.assign(document.createElement('canvas'), { width: MW, height: MH }); const x = cam.cv2.getContext('2d', { willReadFrequently: true });
      x.save(); x.translate(MW, 0); x.scale(-1, 1); x.filter = 'contrast(1.35) saturate(1.6)'; x.drawImage(cam.video, 0, 0, MW, MH); x.restore();
      const d = x.getImageData(0, 0, MW, MH).data; cam.rgb = d; if (cam.plaque) masquer(d); const P = palette().map((q) => q.map((v) => v * 255 / 7));
      const img = cam.img || (cam.img = new Uint8Array(MW * MH));
      for (let y = 0, i = 0; y < MH; y++) for (let xx = 0; xx < MW; xx++, i++) {
        const o = BAYER[(y & 3) * 4 + (xx & 3)]; const r = d[i * 4] + o, g = d[i * 4 + 1] + o, b = d[i * 4 + 2] + o;
        let best = 0, bd = 1e9; for (let k = 0; k < P.length; k++) { const q = P[k]; const e = (r - q[0]) ** 2 * 0.3 + (g - q[1]) ** 2 * 0.59 + (b - q[2]) ** 2 * 0.11; if (e < bd) { bd = e; best = k; } }
        img[i] = best;
      }
    }
    // ✂️ Le détourage, sans intelligence artificielle : on retient la pièce vide (la « plaque »), puis tout ce qui
    // en diffère, c'est toi. Un filtre 3 × 3 enlève les points isolés. Marche bien avec une caméra immobile.
    function masquer(d) {
      const p = cam.plaque, brut = cam.brut || (cam.brut = new Uint8Array(MW * MH)), m = cam.masque || (cam.masque = new Uint8Array(MW * MH));
      const seuil = 110 - (etat.sens || 5) * 7;
      for (let i = 0; i < MW * MH; i++) brut[i] = Math.abs(d[i * 4] - p[i * 3]) + Math.abs(d[i * 4 + 1] - p[i * 3 + 1]) + Math.abs(d[i * 4 + 2] - p[i * 3 + 2]) > seuil ? 1 : 0;
      for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) { const i = y * MW + x; let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) n += brut[i + dy * MW + dx]; m[i] = n >= 5 ? 1 : 0; }
    }
    async function detourer() {
      if (!cam.on || !etat.miroir) return;
      for (const n of ['3', '2', '1']) { toast(`Sors du cadre… ${n}`); await new Promise((r) => setTimeout(r, 1000)); }
      const somme = new Float32Array(MW * MH * 3); let k = 0;
      for (let f = 0; f < 10; f++) { await new Promise((r) => setTimeout(r, 70)); const d = cam.rgb; if (!d) continue; for (let i = 0; i < MW * MH; i++) { somme[i * 3] += d[i * 4]; somme[i * 3 + 1] += d[i * 4 + 1]; somme[i * 3 + 2] += d[i * 4 + 2]; } k++; }
      if (!k) { toast('La caméra ne répond pas : réessaie.'); return; }
      for (let i = 0; i < somme.length; i++) somme[i] /= k;
      cam.plaque = somme; if (!conteActif()) { conte.parMiroir = true; conte.i = 0; conte.t = 0; } retracer(); eclair = 10; majMiroirBtn();
      toast('C’est bon : reviens dans le cadre!');
    }
    // 📖 Le conte : un chapitre = un décor + une ambiance (couleurs) + un mouvement. On tourne la page toutes les
    // 12 basses fortes, ou au bout de 28 secondes, ou d'un grand geste devant la caméra, ou avec « Chapitre suivant ».
    const conte = { i: 0, fx: 0, rot: 0, t: 0, parMiroir: false };
    const conteActif = () => true; // l'écran simplifié : les décors se suivent toujours; « Garder celle-ci » les arrête
const chap = () => (conte.i === MIEN && dessin ? { nom: 'Mon dessin de l’Atelier', scene: () => dessin.cmds, amb: 'jour', mouv: 'vague' } : DECORS[conte.i] || DECORS[0]);
    const permis = () => etat.decors.filter((i) => i < MIEN || (i === MIEN && dessin));
    const bassin = (L, n) => (L.length ? L : [...Array(n).keys()]);
    const apres = (L, x) => L[(L.indexOf(x) + 1) % L.length];
    // Est-ce que l'image va changer toute seule?
    const bouge = () => !etat.garde && (etat.style === 'mix' || permis().length !== 1 || (etat.style === 'trip' && etat.effets.length !== 1));
    function annoncer() { const n = chap().nom + (etat.rendu === 'trip' ? ` · ${EFFETS[FX[conte.fx]]}` : ''); $('.tl-nom').innerHTML = `<b>${n}</b>${bouge() ? 'Une autre arrive bientôt.' : 'Elle reste à l’écran.'}`; $('.tl-seules').hidden = !bouge(); }
    function chapitre(now = performance.now(), avance = true) {
      if (avance) { conte.i = apres(bassin(permis(), CHAPITRES.length), conte.i); conte.fx = apres(bassin(etat.effets, FX.length), conte.fx); }
      rendu(etat.style === 'trip' || (etat.style === 'mix' && avance && etat.rendu !== 'trip') || (etat.style === 'mix' && !avance && etat.rendu === 'trip') ? 'trip' : 'telidon');
      conte.rot = S.rot; conte.t = now; retracer(); eclair = 10;
      if (etat.mouv === 'auto') { M.courant = chap().mouv; M.depuis = now; M.battus = 0; }
      annoncer();
    }
    // Le menu des décors : rien de choisi, ils passent tous; un seul, il reste; plusieurs, à tour de rôle.
    function majMenu() {
      const n = permis().length; $('.tl-regle').textContent = n === 0 ? 'Rien de choisi : ils passent tous.' : n === 1 ? 'Un seul choisi : il reste.' : `${n} choisis : ils passent à tour de rôle.`;
      el.querySelectorAll('[data-decor]').forEach((b) => b.setAttribute('aria-pressed', etat.decors.includes(+b.dataset.decor)));
      el.querySelectorAll('[data-fx]').forEach((b) => b.setAttribute('aria-pressed', etat.effets.includes(+b.dataset.fx)));
      el.querySelectorAll('[data-style]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.style === etat.style));
      $('.tl-effets').hidden = etat.style === 'telidon'; $('[data-tl=garder]').setAttribute('aria-pressed', etat.garde); annoncer();
    }
    function tuiles() {
      const boite = $('.tl-tuiles'); boite.textContent = '';
      [...COURTS, ...(dessin ? ['Mon dessin'] : [])].forEach((nom, i) => {
        const b = document.createElement('button'), cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = cv.getContext('2d'), im = x.createImageData(W, H);
        const d = i === MIEN ? { scene: () => dessin.cmds, amb: 'jour' } : DECORS[i], P = (AMBIANCES[d.amb] || AMBIANCES.jour)(i === MIEN && dessin.pal ? dessin.pal : PAL0);
        for (const c of d.scene().filter((q) => q.t !== 'wait')) { const px = raster(c, W, H, (s, cols) => texte(s, cols)), q = P[c.c] || P[0]; for (let k = 0; k < px.length; k += 2) { const o = (px[k + 1] * W + px[k]) * 4; for (let z = 0; z < 3; z++) im.data[o + z] = q[z] * 255 / 7; im.data[o + 3] = 255; } }
        x.putImageData(im, 0, 0); b.type = 'button'; b.dataset.decor = i; b.append(cv, nom); boite.append(b);
      });
      $('.tl-effets').innerHTML = FX.map((k, i) => `<button type="button" data-fx="${i}">${EFFETS[k]}</button>`).join(''); majMenu();
    }
    $('.tl-menu').addEventListener('toggle', () => { if ($('.tl-menu').open && !$('.tl-tuiles').children.length) tuiles(); });
    const bascule = (L, i) => { const k = L.indexOf(i); if (k < 0) L.push(i); else L.splice(k, 1); L.sort((a, b) => a - b); return k < 0; };
    function conteTic(now) {
      if (!conteActif()) return;
      if (!conte.t) { chapitre(now, false); return; }
      if (bouge() && (S.rot - conte.rot >= 12 || now - conte.t > 28000)) chapitre(now);
    }
    function miroirPeindre() {
      if (!etat.miroir || !cam.on || !cam.img) return false;
      const img = cam.img;
      if (!cam.plaque) { for (let y = 0; y < H; y++) { const ry = ((y * MH) / H) | 0; for (let x = 0; x < W; x++) src[y * W + x] = img[ry * MW + (((x * MW) / W) | 0)]; } return true; }
      src.set(fb);
      // La taille : tu grossis avec les basses, et tu respires un peu toute seule. Ancrée en bas, au centre.
      cam.z = (cam.z || 1) * 0.8 + (0.72 + S.bass * 0.6 + 0.12 * Math.sin(performance.now() / 1900)) * 0.2;
      const z = cam.z, m = cam.masque;
      for (let y = 0; y < H; y++) {
        const sy = (((y - H) / z + H) * MH / H) | 0; if (sy < 0 || sy >= MH) continue;
        for (let x = 0; x < W; x++) { const sx = (((x - W / 2) / z + W / 2) * MW / W) | 0; if (sx < 0 || sx >= MW) continue; const i = sy * MW + sx; if (m && m[i]) src[y * W + x] = img[i]; }
      }
      return true;
    }
    function camOmbre() {
      if (!etat.ombre || !cam.vu || (etat.miroir && cam.on)) return;
      const sx = W / CW, sy = H / CH;
      for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) {
        const t = cam.trace[cy * CW + cx]; if (t < 0.25) continue;
        const coul = t > 0.8 ? 15 : t > 0.5 ? cam.teinte : 4 + ((cam.teinte + 5) % 12);
        const x0 = Math.floor(cx * sx), y0 = Math.floor(cy * sy);
        for (let yy = 0; yy < sy; yy++) for (let xx = 0; xx < sx; xx++) src[(y0 + yy) * W + x0 + xx] = coul;
      }
    }

    // ---------- ⚛ Le générateur quantique, et l'autre (Frog) ----------
    // Les particules de mots : en superposition (deux possibles qui scintillent), puis effondrées par un temps fort.
    let parts = [], partNee = 0, partRot = 0;
    const COUL_AUTRE = 13; // les notes et les mots de l'autre : la mûre (Frog), toujours la même couleur
    function majQuantBtn() { const b = el.querySelector('[data-tl=quant]'); if (b) { b.setAttribute('aria-pressed', !!etat.quant); b.textContent = etat.quant ? '■ Mots quantiques' : '⚛ Mots quantiques'; } }
    function placer(s) { const cols = s.length > 14 ? 40 : 24; const w = Math.min(0.9, s.length / cols); return { cols, x: 0.05 + hasard() * Math.max(0.01, 0.9 - w), y: 0.1 + hasard() * 0.5 }; }
    function quantTic(now) {
      if (!etat.quant) return;
      if (parts.filter((q) => q.sup).length < (etat.doux ? 1 : 2) && now - partNee > 6000 + hasard() * 6000) { partNee = now; const p = naitre(); parts.push({ ...p, sup: true, ne: now, ...placer(p.a.length > p.b.length ? p.a : p.b) }); }
      if (S.rot !== partRot) { // un temps fort : l'observation. La plus ancienne particule choisit.
        partRot = S.rot; const q = parts.find((x) => x.sup && now - x.ne > 900);
        if (q) { q.sup = false; q.mot = effondrer(q); q.t = now; Object.assign(q, placer(q.mot)); if (canalOuvert()) envoyerAutre({ t: 'mot', mot: q.mot, x: q.x, y: q.y }); }
      }
      parts = parts.filter((q) => (q.sup ? now - q.ne < 30000 : now - q.t < 7000)); // 30 s sans musique : la décohérence
    }
    function dessinerMots(now) {
      for (const q of parts) {
        const s = q.sup ? (Math.floor(now / (etat.doux ? 1300 : 450)) % 2 ? q.a : q.b) : q.mot;
        const reste = q.sup ? Math.min(1, (30000 - (now - q.ne)) / 3000) : Math.min(1, (7000 - (now - q.t)) / 1500);
        const cw = W / q.cols, h = (cw * 1.5 * 1.15) / H * 0.75, w = Math.min(0.96, (s.length * cw + 4) / W);
        const fond = raster({ t: 'rect', c: 0, fill: true, pat: 0, p: [[q.x - 0.006, q.y - 0.01], [q.x + w, q.y + h]].map((p) => p.map(snap)) }, W, H);
        const coul = q.autre ? COUL_AUTRE : q.sup ? (Math.floor(now / (etat.doux ? 1300 : 450)) % 2 ? 9 : 13) : 1;
        const lettres = raster({ t: 'text', c: coul, s, cols: q.cols, p: [[snap(q.x), snap(q.y)]] }, W, H, (x, c) => texte(x, c));
        for (const [px, c] of [[fond, 0], [lettres, coul]]) for (let i = 0, n = 0; i < px.length; i += 2, n++) { if (reste < 1 && ((Math.imul(n + 1, 2654435761) >>> 0) % 1000) / 1000 > reste) continue; src[px[i + 1] * W + px[i]] = c; }
      }
    }
    // L'autre appareil (relié par « Jouer dans les enceintes ») : ses notes posent des formes à sa couleur, ses mots arrivent ici aussi.
    const surAutre = (e) => {
      const m = e.detail || {};
      if (m.t === 'note' && etat.notes) poser(m.n, (m.v || 90) / 127, COUL_AUTRE);
      if (m.t === 'mot' && typeof m.mot === 'string') parts.push({ sup: false, mot: m.mot.slice(0, 40), t: performance.now(), autre: true, x: Math.min(0.9, +m.x || 0.1), y: Math.min(0.7, +m.y || 0.3), cols: m.mot.length > 14 ? 40 : 24 });
    };
    addEventListener('diapason:autre', surAutre);

    // ---------- Le tracé, au rythme d'un modem ----------
    let plan = [], k = 0, fait = 0, horloge = 0, debut = 0, pause = 0;
    let eclair = 1; // une scène qu'on vient de choisir se dessine vite, pour qu'on voie tout de suite ce qui a changé
    let notes = [];
    const scene = () => chap().scene();
    // L'ambiance : fixe (choisie), selon la scène (le conte donne la sienne), ou 🎲 surprise (une autre toutes les 6 basses fortes ou 9 s).
    const surprise = { amb: 'neon', rot: 0, t: 0 };
    const ambActuelle = () => {
      if (etat.amb === 'surprise') { const now = performance.now(); if (S.rot - surprise.rot >= 6 || now - surprise.t > 9000) { const L = Object.keys(AMBIANCES).filter((k) => k !== surprise.amb); surprise.amb = L[Math.floor(R() * L.length)]; surprise.rot = S.rot; surprise.t = now; } return surprise.amb; }
      if (etat.amb && etat.amb !== 'auto') return etat.amb;
      return conteActif() ? chap().amb : 'jour';
    };
    const palette = () => { const base = conte.i === MIEN && dessin?.pal ? dessin.pal : PAL0; return (AMBIANCES[ambActuelle()] || AMBIANCES.jour)(base); };
    function retracer() {
      plan = scene().filter((x) => x.t !== 'wait').map((x) => { const px = raster(x, W, H, (s, cols) => texte(s, cols)); return { c: x.c, px, d: Math.max(60, (px.length / 2 / 28800) * 1000) }; });
      k = 0; fait = 0; debut = horloge; pause = 0; fb.fill(0);
    }
    function poser(midi, force, coul) {
      const f = nouvelleForme(midi, Math.max(0.15, Math.min(1, force || 0.5)), performance.now()); if (coul != null) { f.c = coul; f.r0 *= 1.25; } notes.push(f);
      if (notes.length > NOTES_MAX) notes.shift();
    }
    // Les formes vivantes, dessinées dans src (elles bougent ensuite avec toute l'image).
    function dessinerFormes(now, dt) {
      const figee = !etat.disparait;
      notes = notes.filter((f) => {
        const { cmd, reste, fini } = formeA(f, now, dt, figee);
        if (fini) return false;
        const px = raster(cmd, W, H);
        for (let i = 0, n = 0; i < px.length; i += 2, n++) {
          if (reste < 1 && ((Math.imul(n + 1, 2654435761) >>> 0) % 1000) / 1000 > reste) continue; // elle se dissout
          src[px[i + 1] * W + px[i]] = cmd.c;
        }
        return true;
      });
    }
    function avancer(dt) {
      horloge += dt * (etat.vitesse ? 0.25 + Math.max(S.lvl, cam.niv) * 3 : 1) * eclair;
      if (k >= plan.length) { eclair = 1; if (!pause) pause = horloge; if (horloge - pause > 2000) retracer(); return; }
      let s = plan[k];
      while (s) {
        const f = Math.min(1, (horloge - debut) / s.d), n = Math.floor((s.px.length / 2) * f);
        for (let i = fait; i < n; i++) fb[s.px[2 * i + 1] * W + s.px[2 * i]] = s.c;
        fait = n; if (f < 1) break;
        debut += s.d; k++; fait = 0; s = plan[k];
      }
    }
    // Les couleurs affichées : la table tourne (les 12 couleurs vives) et s'éclaire avec les basses.
    function couleurs() {
      const P = palette(); let o = P;
      if (etat.tourne && S.rot) { const r = (etat.doux ? Math.floor(S.rot / 4) : S.rot) % 12; o = P.map((q, i) => (i >= 4 ? P[4 + ((i - 4 + r) % 12)] : q)); }
      const b = etat.basses ? S.bass * (etat.doux ? 0.35 : 1) : 0;
      return o.map((q) => q.map((v) => Math.round(Math.min(7, v > 0 ? v * (1 + b * 0.9) + b * 1.2 : v) * 255 / 7)));
    }
    function bouger(now, dt) {
      if (etat.mouv === 'auto') { // change de pattern tous les 8 temps forts, ou toutes les 12 secondes
        if (S.rot !== M.rotVu) { M.battus += S.rot - M.rotVu; M.rotVu = S.rot; }
        if (!conteActif() && (M.battus >= 8 || now - M.depuis > 12000)) patternSuivant(); // dans le conte, chaque chapitre garde son mouvement
      }
      const moi = cam.on && etat.miroir; // « Mon image » : on doit se reconnaître, donc pas de tunnel ni de kaléidoscope sans l'avoir choisi
      const mode = etat.mouv !== 'auto' ? etat.mouv : moi && !['vague', 'pouls'].includes(M.courant) ? 'fixe' : M.courant;
      const v = 0.35 + S.lvl * 2.5; // l'énergie du son
      M.t += (dt / 1000) * v; M.x += dt * 0.035 * v; M.y += dt * 0.012 * v * Math.sin(M.t * 0.3);
      const ox = Math.floor(M.x), oy = Math.floor(M.y);
      if (mode === 'fixe') { vue.set(src); return; }
      if (mode === 'defile' || mode === 'miroir') {
        for (let y = 0, i = 0; y < H; y++) {
          const yy = mode === 'miroir' && y >= CY ? H - 1 - y : y; const sy = md(yy + oy, H) * W;
          for (let x = 0; x < W; x++, i++) { const xx = mode === 'miroir' && x >= CX ? W - 1 - x : x; vue[i] = src[sy + md(xx + ox, W)]; }
        }
        return;
      }
      if (mode === 'vague' || mode === 'pouls' || mode === 'glitch') {
        const amp = 3 + S.bass * 28, L = M.ligne, C = M.col;
        if (mode === 'vague') { for (let y = 0; y < H; y++) L[y] = Math.round(Math.sin(y * 0.045 + M.t * 4) * amp + Math.sin(y * 0.013 - M.t * 1.7) * amp * 0.5); for (let x = 0; x < W; x++) C[x] = Math.round(Math.sin(x * 0.04 + M.t * 3) * amp * 0.4); }
        else if (mode === 'pouls') { const z = 1 / (1 + S.bass * 0.5 + 0.06 * Math.sin(M.t * 2)); for (let y = 0; y < H; y++) L[y] = 0; for (let x = 0; x < W; x++) C[x] = 0; for (let y = 0, i = 0; y < H; y++) { const sy = md(Math.floor(CY + (y - CY) * z), H) * W; for (let x = 0; x < W; x++, i++) vue[i] = src[sy + md(Math.floor(CX + (x - CX) * z), W)]; } return; }
        else { // glitch : des bandes qui sautent sur les temps forts, puis se recollent
          const G = M.glitch;
          if (S.rot !== M.rotGl) { M.rotGl = S.rot; let y = 0; while (y < H) { const h = 3 + Math.floor(R() * 26), d = R() < 0.55 ? (R() - 0.5) * 160 : 0; for (let k = 0; k < h && y < H; k++, y++) G[y] = d; } }
          for (let y = 0; y < H; y++) { G[y] *= 0.92; L[y] = Math.round(G[y] + (S.lvl > 0.4 && R() < 0.04 ? (R() - 0.5) * 30 : 0)); } for (let x = 0; x < W; x++) C[x] = 0;
        }
        for (let y = 0, i = 0; y < H; y++) { const lo = L[y]; for (let x = 0; x < W; x++, i++) vue[i] = src[md(y + C[x], H) * W + md(x + lo, W)]; }
        return;
      }
      if (mode === 'tunnel') {
        const du = M.t * 40, dv = M.t * 140;
        for (let i = 0; i < vue.length; i++) { const r = RAY[i]; if (r < 3) { vue[i] = 0; continue; } vue[i] = src[md(Math.floor(2600 / r + dv), H) * W + md(Math.floor((ANG[i] / TAU) * W * 2 + du), W)]; }
        return;
      }
      if (mode === 'kaleido') {
        const seg = TAU / 6, rot = M.t * 0.5, cx = CX + Math.sin(M.t * 0.3) * 70, cy = CY + Math.cos(M.t * 0.23) * 45, z = 0.85 + 0.15 * Math.sin(M.t) - S.bass * 0.2;
        for (let i = 0; i < vue.length; i++) { let a = md(ANG[i] + rot, seg); if (a > seg / 2) a = seg - a; const r = RAY[i] * z; vue[i] = src[md(Math.floor(cy + r * Math.sin(a)), H) * W + md(Math.floor(cx + r * Math.cos(a)), W)]; }
        return;
      }
      // tourbillon
      const tw = 1.6 * Math.sin(M.t * 0.5) + S.bass * 2.5;
      for (let i = 0; i < vue.length; i++) { const r = RAY[i], a = ANG[i] + tw * Math.max(0, 1 - r / 170) ** 2 + M.t * 0.2; vue[i] = src[md(Math.floor(CY + r * Math.sin(a)), H) * W + md(Math.floor(CX + r * Math.cos(a)), W)]; }
    }
    function peindre(now, dt) {
      if (!miroirPeindre()) src.set(fb);
      dessinerFormes(now, dt);
      camOmbre();
      dessinerMots(now);
      bouger(now, dt);
      const P = couleurs(), d = img.data;
      for (let i = 0, j = 0; i < vue.length; i++, j += 4) { const q = P[vue[i]] || P[0]; d[j] = q[0]; d[j + 1] = q[1]; d[j + 2] = q[2]; d[j + 3] = 255; }
      ctx.putImageData(img, 0, 0);
    }
    const barre = $('.tl-niveau i'), lu = $('.tl-lu');
    let raf = 0, avant = performance.now(), dernierTexte = 0;
    function image(now) {
      const dt = Math.min(100, now - avant); avant = now;
      ecouter(now); camTic(now); conteTic(now); quantTic(now); avancer(dt); peindre(now, dt);
      const enTrip = etat.rendu === 'trip' && trip; if (enTrip) trip.image({ bass: S.bass, lvl: S.lvl, rot: S.rot }, now);
      if (PJ.on) { pctx.imageSmoothingEnabled = !!enTrip; pctx.drawImage(enTrip ? trip.canvas : ecran, 0, 0, pcv.width, pcv.height); }
      if (now - dernierTexte > 120) { dernierTexte = now; barre.style.width = `${Math.round(S.lvl * 100)}%`; lu.textContent = S.lvl > 0.02 ? `Volume ${Math.round(S.lvl * 100)} %` : 'Silence'; }
      raf = requestAnimationFrame(image);
    }
    if (permis().length) conte.i = permis()[0]; if (etat.effets.length) conte.fx = etat.effets[0];
    etat.rendu = etat.style === 'trip' ? 'trip' : 'telidon'; chapitre(performance.now(), false); majQuantBtn(); majCam(); majMenu(); listerCameras(); // la première image apparaît tout de suite (pas d'écran noir à l'arrivée)
    raf = requestAnimationFrame(image);

    // ---------- Les boutons ----------
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-tl=kinect]')) { attendreKinect(); return; } // le lien fait son travail tout seul
      const st = e.target.closest('[data-style]')?.dataset.style; if (st) { etat.style = st; etat.rendu = st === 'telidon' ? 'telidon' : 'trip'; garder(); chapitre(performance.now(), false); majMenu(); return; }
      const dc = e.target.closest('[data-decor]'); if (dc) { const i = +dc.dataset.decor; const mis = bascule(etat.decors, i); garder(); if (mis) { conte.i = i; chapitre(performance.now(), false); } majMenu(); return; }
      const fx = e.target.closest('[data-fx]'); if (fx) { const i = +fx.dataset.fx; const mis = bascule(etat.effets, i); garder(); if (mis) { conte.fx = i; etat.rendu = 'trip'; chapitre(performance.now(), false); } majMenu(); return; }
      const cm = e.target.closest('[data-cam]')?.dataset.cam;
      if (cm) { etat.miroir = cm === 'image'; garder(); majMiroirBtn(); return; }
      const b = e.target.closest('[data-tl]'); if (!b) return;
      const a = b.dataset.tl;
      if (a === 'retracer') retracer();
      else if (a === 'mouv') patternSuivant();
      else if (a === 'effacer') notes = [];
      else if (a === 'detour') detourer();
      else if (a === 'garder') { etat.garde = !etat.garde; conte.t = performance.now(); conte.rot = S.rot; majMenu(); }
      else if (a === 'quant') { etat.quant = !etat.quant; garder(); majQuantBtn(); if (etat.quant) { partNee = 0; toast('⚛ Des mots vont naître, indécis. Ils choisiront sur un temps fort de la musique.'); } else parts = []; }
      else if (a === 'suivant') chapitre();
      else if (a === 'micro') { if (mic.active) stopMic(); else { etat.micro = true; garder(); el.querySelector('[data-k=micro]').checked = true; startMic(); } }
      else if (a === 'plein') ouvrir();
      else if (a === 'fenetre') { const w = window.open(location.href, 'telidon-projo', 'popup,width=1024,height=768'); if (!w) toast('Le navigateur a bloqué la fenêtre : autorisez les fenêtres surgissantes pour ce site.'); }
      else if (a === 'groove') basculerGroove(b);
      else if (a === 'coins') reglerCoins(!PJ.adj);
      else if (a === 'recentrer') { PJ.c = coinsDefaut(); appliquer(); garderCoins(); }
      else if (a === 'sortir') fermer();
    });
    $('.tl-fichier input').addEventListener('change', async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try {
        const j = JSON.parse(await f.text());
        if (!j.doc || !Array.isArray(j.doc.cmds)) throw new Error('format');
        const pal = (j.doc.pal || PAL0).slice(0, 16).map((q) => q.slice(0, 3).map((v) => Math.max(0, Math.min(7, v | 0))));
        const cmds = j.doc.cmds.filter((x) => x && typeof x.t === 'string' && Array.isArray(x.p || []));
        dessin = { pal, cmds }; store.set(CLE + '-dessin', dessin);
        etat.decors = [MIEN]; conte.i = MIEN; garder(); chapitre(performance.now(), false); tuiles();
        toast(`Dessin ouvert : ${cmds.length} instructions.`);
      } catch { toast('Ce fichier n’est pas un dessin de l’Atelier Telidon.'); }
    });

    // Un groove d'essai (batterie + basse), joué par Diapason : de quoi voir l'écran réagir tout de suite.
    let groove = null;
    function basculerGroove(b) {
      if (groove) { clearInterval(groove); groove = null; b.setAttribute('aria-pressed', 'false'); b.textContent = 'Groove d’essai'; return; }
      audio(); // réveille le moteur (au cas où le navigateur l'a mis en pause)
      const d = 60 / 104 / 2; const basse = [40, 40, 43, 45]; let prochain = c.currentTime + 0.1; let n = 0;
      const kk = drums.kickOrigine || drums.kick; const sn = drums.snareOrigine || drums.snare; const ht = drums.hatOrigine || drums.hat;
      groove = setInterval(() => { while (prochain < c.currentTime + 0.25) { const q = n % 8; const m = Math.floor(n / 8) % 4; if (q === 0 || q === 3 || q === 5) kk(prochain, 0.9); if (q === 2 || q === 6) sn(prochain, 0.6); ht(prochain, q % 2 ? 0.2 : 0.35); if (q % 2 === 0) bass(440 * 2 ** ((basse[m] - 69) / 12), prochain, d * 1.6, 0.5); prochain += d; n++; } }, 30);
      b.setAttribute('aria-pressed', 'true'); b.textContent = 'Arrêter le groove';
    }
    // Notre son, venu du filet ou d'un enregistrement : il joue en boucle et l'écran le dessine.
    let nous = null;
    const venu = window.__flipTelidon; window.__flipTelidon = null;
    if (venu?.buf) {
      audio(); nous = c.createBufferSource(); nous.buffer = venu.buf; nous.loop = true; nous.connect(finalOut()); nous.start();
      const bt = document.createElement('button'); bt.className = 'btn primary'; bt.dataset.tl = 'nous'; bt.textContent = `Arrêter « ${venu.nom} »`;
      el.querySelector('.tl-rangee').append(bt); toast(`« ${venu.nom} » joue en boucle : Telidon le dessine.`);
    }
    const arreterNous = () => { try { nous?.stop(); } catch { /* fini */ } nous = null; el.querySelector('[data-tl=nous]')?.remove(); };
    el.addEventListener('click', (e) => { if (e.target.closest('[data-tl=nous]')) arreterNous(); });
    // Dans la fenêtre du projecteur : toucher l'image passe en plein écran.
    if (projo) $('.tl-ecran').addEventListener('click', () => ouvrir());

    // ---------- Le plein écran pour le mapping ----------
    const pj = $('.tl-proj'), pcv = pj.querySelector('canvas'), pctx = pcv.getContext('2d');
    const PJ = { on: false, adj: false, c: null, t: 0 };
    const coinsDefaut = () => { const vw = innerWidth, vh = innerHeight, s = Math.min(vw / 4, vh / 3), w = 4 * s, h = 3 * s, x = (vw - w) / 2, y = (vh - h) / 2; return [[x / vw, y / vh], [(x + w) / vw, y / vh], [x / vw, (y + h) / vh], [(x + w) / vw, (y + h) / vh]]; };
    const garderCoins = () => store.set(CLE + '-coins', PJ.c);
    function appliquer() {
      const vw = innerWidth, vh = innerHeight, w = pcv.width, h = pcv.height, d = PJ.c.map((q) => [q[0] * vw, q[1] * vh]);
      const t = homographie([[0, 0], [w, 0], [0, h], [w, h]], d);
      pcv.style.width = `${w}px`; pcv.style.height = `${h}px`;
      pcv.style.transform = `matrix3d(${[t[0], t[3], 0, t[6], t[1], t[4], 0, t[7], 0, 0, 1, 0, t[2], t[5], 0, t[8]].join(',')})`;
      pj.querySelectorAll('.tl-coin').forEach((s, i) => { s.style.left = `${d[i][0]}px`; s.style.top = `${d[i][1]}px`; });
    }
    function montrerBarre(oui) { pj.classList.toggle('ui', oui); clearTimeout(PJ.t); if (oui && !PJ.adj) PJ.t = setTimeout(() => pj.classList.remove('ui'), 3500); }
    function reglerCoins(oui) { PJ.adj = oui; pj.classList.toggle('adj', oui); pj.querySelector('[data-tl=coins]').textContent = oui ? 'Terminer le réglage' : 'Ajuster les coins'; montrerBarre(true); }
    function ouvrir() {
      const s = store.get(CLE + '-coins', null); PJ.c = Array.isArray(s) && s.length === 4 ? s : coinsDefaut();
      PJ.on = true; pj.hidden = false; reglerCoins(false); appliquer();
      PJ.plein = false; try { const r = pj.requestFullscreen || pj.webkitRequestFullscreen; const q = r?.call(pj); if (q?.then) q.then(() => { PJ.plein = true; }).catch(() => {}); else PJ.plein = !!document.fullscreenElement; } catch { /* le navigateur refuse : la page noire suffit */ }
      montrerBarre(true);
    }
    function fermer() {
      if (!PJ.on) return; PJ.on = false; pj.hidden = true; clearTimeout(PJ.t);
      try { if (document.fullscreenElement) document.exitFullscreen(); else if (document.webkitFullscreenElement) document.webkitExitFullscreen(); } catch { /* déjà sorti */ }
    }
    const touche = (e) => {
      if (!PJ.on) return; const t = e.key.toLowerCase();
      if (['escape', 'c', ' ', 'r', 'm'].includes(t)) e.stopPropagation();
      if (t === 'escape') { e.preventDefault(); if (PJ.adj) reglerCoins(false); else fermer(); }
      else if (t === 'c') reglerCoins(!PJ.adj);
      else if (t === ' ') { e.preventDefault(); retracer(); }
      else if (t === 'm') patternSuivant();
      else if (t === 'r') { PJ.c = coinsDefaut(); appliquer(); garderCoins(); }
    };
    addEventListener('keydown', touche, true);
    const redim = () => { if (PJ.on) appliquer(); };
    addEventListener('resize', redim);
    const sortiePlein = () => { if (PJ.on && PJ.plein && !document.fullscreenElement && !document.webkitFullscreenElement) fermer(); };
    document.addEventListener('fullscreenchange', sortiePlein);
    pj.addEventListener('pointerdown', (e) => { if (e.target.closest('.tl-pbar,.tl-coin')) return; if (!PJ.adj) montrerBarre(!pj.classList.contains('ui')); });
    pj.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !PJ.adj && !pj.classList.contains('ui')) montrerBarre(true); });
    let tire = -1;
    pj.querySelectorAll('.tl-coin').forEach((s, i) => {
      s.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); tire = i; s.setPointerCapture(e.pointerId); });
      s.addEventListener('pointermove', (e) => { if (tire !== i) return; PJ.c[i] = [e.clientX / innerWidth, e.clientY / innerHeight]; appliquer(); });
      s.addEventListener('pointerup', () => { if (tire === i) { tire = -1; garderCoins(); } });
    });

    return () => {
      cancelAnimationFrame(raf); fermer(); clearTimeout(PJ.t); arreterNous(); clearInterval(attente); cam.essai++; fermerCam(); removeEventListener('diapason:autre', surAutre);
      removeEventListener('keydown', touche, true); removeEventListener('resize', redim); document.removeEventListener('fullscreenchange', sortiePlein);
      offMic(); offPitch(); offNotes(); clearInterval(minBonjour); canalTelidon?.removeEventListener('message', recoit); if (groove) clearInterval(groove); document.body.classList.remove('tl-seul');
      try { pontSrc?.disconnect(anPont); } catch { /* rien */ }
      if (anApp) { try { finalOut().disconnect(anApp); } catch { /* déjà débranché */ } anApp = null; }
    };
  },
};
