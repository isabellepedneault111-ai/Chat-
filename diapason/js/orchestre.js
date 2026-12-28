// L'orchestre joue ta toune : toute la chanson, arrangée en vrais rôles, sur SES accords et SA mélodie, à SON tempo.
// · La basse : contrebasses tenues (intime), puis pizzicati sur les temps (plus c'est épique, plus ça bouge).
// · Les accords : un tapis de cordes, la harpe qui égrène, les cors qui s'ajoutent, des cuivres sur les temps forts.
// · La mélodie : celle que L'oreille a entendue dans la chanson, à la flûte, puis la clarinette à l'octave, puis les violons.
// · Le chœur et les timbales : pour les moments qui doivent tout ouvrir.
// Chaque note porte sa famille (on la coupe ou la remet en pleine écoute) et son niveau (1 intime, 2, 3 épique) :
// le curseur « Intime ↔ Épique » fait entrer et sortir les musiciens, sans rien recalculer.
import { gbNote } from './garageband.js';
import { lireAccord } from './views/mots.js';
import { audio, out } from './audio.js';
import { joue, prechargerSons } from './sampler.js';

const IV = { M: [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus2: [0, 2, 7], sus4: [0, 5, 7], dim: [0, 3, 6], add9: [0, 4, 7, 14] };
export const FAMILLES_O = [
  { id: 'basses', nom: 'Basses', banques: ['cordes', 'pizz'] },
  { id: 'cordes', nom: 'Cordes', banques: ['cordes'] },
  { id: 'harpe', nom: 'Harpe', banques: ['harpe'] },
  { id: 'bois', nom: 'Bois · la mélodie', banques: ['flute', 'clarinette', 'hautbois'] },
  { id: 'cuivres', nom: 'Cors et cuivres', banques: ['cor', 'cuivres'] },
  { id: 'choeur', nom: 'Chœur', banques: ['choeur'] },
  { id: 'percus', nom: 'Timbales', banques: ['timbales'] },
];
export const BANQUES_O = [...new Set(FAMILLES_O.flatMap((f) => f.banques))];
export const chargerOrchestre = () => prechargerSons(BANQUES_O);

function tempsDe(grille) {
  const out = []; let cur = null;
  grille.flat().forEach((x) => { const c = x && x !== '—' ? lireAccord(x) : null; if (c) cur = c; out.push(cur); });
  const premier = out.find(Boolean); return out.map((c) => c || premier || { r: 0, q: 'M' });
}
function voicing(c, bas, haut, avant) {
  const pcs = (IV[c.q] || IV.M).map((v) => (c.r + v) % 12); const cands = []; for (let m = bas; m <= haut; m++) if (pcs.includes(m % 12)) cands.push(m);
  const centre = avant?.length ? avant.reduce((s, x) => s + x, 0) / avant.length : (bas + haut) / 2;
  return pcs.map((p) => cands.filter((m) => m % 12 === p).sort((x, y) => Math.abs(x - centre) - Math.abs(y - centre))[0]).filter((x) => x != null).sort((x, y) => x - y);
}
const dansZone = (m, bas, haut) => { let x = m; while (x < bas) x += 12; while (x > haut) x -= 12; return x; };

// grille : les mesures (4 cases) ; temps : la durée d'un temps ; debuts : le moment réel de chaque temps dans la chanson (si L'oreille l'a suivi) ;
// t0 : le premier temps dans le fichier ; voix : la mélodie entendue [t, d, midi] (temps du fichier).
export function orchestrer({ grille, temps: dt, debuts = null, t0 = 0, voix = null }) {
  const T = tempsDe(grille); const nb = T.length; const notes = [];
  // le moment d'un temps k, compté depuis le début de la chanson (suit le tempo réel s'il bouge)
  const tk = (k) => (debuts && debuts[k] != null && debuts[0] != null ? debuts[k] - debuts[0] : k * dt);
  const N = (fam, niveau, banque, midi, t, dur, vel, pan = 0) => notes.push({ fam, niveau, banque, midi, t, dur, vel, pan });
  let hautC = null; let hautH = null;
  for (let k = 0; k < nb; k++) {
    const c = T[k]; const prec = k ? T[k - 1] : null; const change = !prec || prec.r !== c.r || prec.q !== c.q; const b = k % 4; const mes = b === 0;
    let fin = k + 1; while (fin < nb && T[fin] === c && fin % 4 !== 0) fin++;
    const t = tk(k); const dur = Math.max(0.2, tk(fin) - t); const dk = Math.max(0.15, tk(k + 1) - t); const racine = 36 + c.r - (c.r > 6 ? 12 : 0);
    // la basse
    if (change || mes) N('basses', 1, 'cordes', racine, t, dur * 1.02, 0.5, -0.25);
    N('basses', 2, 'pizz', racine + (b === 2 ? 7 : 0), t, dk * 0.8, b === 0 ? 0.75 : 0.5, -0.3);
    if (b % 2 === 0) N('basses', 3, 'pizz', racine + 12, t + dk / 2, dk * 0.4, 0.4, -0.3);
    // les accords : cordes tenues, harpe, cors, cuivres
    if (change || mes) { const v = voicing(c, 55, 74, hautC); hautC = v; v.forEach((n, i) => N('cordes', 1, 'cordes', n, t, dur * 1.02, 0.36, (i - 1) * 0.3)); }
    { const v = voicing(c, 60, 79, hautH); hautH = v; [0, 1].forEach((h) => N('harpe', 2, 'harpe', v[(k * 2 + h) % v.length] + (h ? 12 : 0) - 12, t + h * dk / 2, dk * 1.5, 0.42, 0.35)); }
    if (change || mes) { const v = voicing(c, 50, 67, null); v.forEach((n, i) => N('cuivres', 2, 'cor', n, t, dur * 0.98, 0.3, (i - 1) * 0.15)); }
    if (mes) { const v = voicing(c, 55, 72, null); v.forEach((n) => N('cuivres', 3, 'cuivres', n, t, dk * 0.9, 0.45, 0.1)); }
    // le chœur et les timbales
    if (change || mes) { const v = voicing(c, 57, 74, null); v.forEach((n, i) => N('choeur', 3, 'choeur', n, t + 0.03 * i, dur * 1.02, 0.28, (i - 1) * 0.4)); }
    if (mes) N('percus', 2, 'timbales', 36 + c.r - (c.r > 6 ? 12 : 0), t, dk * 1.5, 0.55, 0);
    if (b === 2) N('percus', 3, 'timbales', 43 + c.r - (c.r > 6 ? 12 : 0) - 12, t, dk * 1.2, 0.4, 0);
  }
  // la mélodie : ce que L'oreille a entendu (sinon, la note du dessus des accords, aux changements)
  // une seule note à la fois : si deux se chevauchent, la plus longue reste (une ligne qu'on peut chanter, pas un nuage)
  const brut = (voix || []).filter(([t, d, m]) => d >= 0.12 && m > 40 && m < 96 && t >= t0 - 0.05).map(([t, d, m]) => ({ t: t - t0, d, m })).sort((a, b) => a.t - b.t);
  const mel = []; brut.forEach((n) => { const p = mel[mel.length - 1]; if (p && n.t < p.t + p.d - 0.03) { if (n.d > p.d) mel[mel.length - 1] = n; } else mel.push(n); });
  if (mel.length >= 8) mel.forEach(({ t, d, m }) => {
    N('bois', 1, 'flute', dansZone(m, 72, 91), t, Math.max(0.12, d * 0.98), 0.55, 0.2);
    N('bois', 2, 'clarinette', dansZone(m, 60, 79), t, Math.max(0.12, d * 0.98), 0.42, -0.15);
    N('bois', 3, 'cordes', dansZone(m, 67, 86), t, Math.max(0.15, d * 1.02), 0.4, 0.25);
  });
  else for (let k = 0; k < nb; k += 4) { const c = T[k]; const v = voicing(c, 72, 88, null); N('bois', 1, 'flute', v[v.length - 1], tk(k), Math.max(0.3, tk(Math.min(nb, k + 4)) - tk(k)) * 0.95, 0.45, 0.2); }
  notes.sort((a, b) => a.t - b.t);
  return { notes, duree: tk(nb - 1) + dt * 2 + 2, melodieVraie: mel.length >= 8 };
}

// Le lecteur : chaque famille a son volume (on la coupe en douceur), chaque niveau aussi (Intime ↔ Épique), et l'orchestre entier (↔ la chanson).
export function jouerOrchestre(oeuvre, { depuis = 0, familles = {}, epique = 0.5, chanson = null, dose = 0.7, onNote } = {}) {
  const c = audio(); const maitre = c.createGain(); maitre.gain.value = 0.42 * (0.3 + 0.7 * dose * 1.4); maitre.connect(out());
  const famG = {}; FAMILLES_O.forEach((f) => { famG[f.id] = {}; [1, 2, 3].forEach((nv) => { const g = c.createGain(); g.connect(maitre); famG[f.id][nv] = g; }); });
  const nivGain = (nv, e) => (nv === 1 ? 1 : nv === 2 ? Math.max(0, Math.min(1, (e - 0.2) / 0.3)) : Math.max(0, Math.min(1, (e - 0.6) / 0.3)));
  const regler = ({ familles: F = familles, epique: e = epique } = {}) => { FAMILLES_O.forEach((f) => [1, 2, 3].forEach((nv) => { const v = F[f.id] === false ? 0 : nivGain(nv, e); famG[f.id][nv].gain.setTargetAtTime(v, c.currentTime, 0.08); })); };
  regler();
  let src = null; let gS = null; const t0 = c.currentTime + 0.25 - depuis;
  if (chanson?.buf) { src = c.createBufferSource(); src.buffer = chanson.buf; gS = c.createGain(); gS.gain.value = 1.1 * (1 - dose) + 0.04; src.connect(gS).connect(out()); src.start(t0 + depuis, Math.max(0, (chanson.t0 || 0) + depuis)); }
  let i = oeuvre.notes.findIndex((n) => n.t >= depuis); if (i < 0) i = oeuvre.notes.length;
  const tic = () => {
    const horizon = c.currentTime + 0.6;
    while (i < oeuvre.notes.length && t0 + oeuvre.notes[i].t < horizon) {
      const n = oeuvre.notes[i++]; if (t0 + n.t < c.currentTime - 0.2) continue;
      joue(n.banque, n.midi, { when: t0 + n.t, dur: n.dur, vel: n.vel, dest: famG[n.fam][n.niveau] }); gbNote('orchestre', n.midi, { when: t0 + n.t, dur: n.dur, vel: n.vel }); onNote?.(n, t0 + n.t);
    }
    if (c.currentTime - t0 > oeuvre.duree + 1) arreter();
  };
  const id = setInterval(tic, 100); tic();
  let fini = false; const finCb = [];
  const arreter = () => { if (fini) return; fini = true; clearInterval(id); maitre.gain.setTargetAtTime(0, c.currentTime, 0.12); try { src?.stop(c.currentTime + 0.3); } catch { /* */ } gS?.gain.setTargetAtTime(0, c.currentTime, 0.12); setTimeout(() => { try { maitre.disconnect(); } catch { /* */ } }, 800); finCb.forEach((f) => f()); };
  return {
    arreter, regler, position: () => c.currentTime - t0, onFin: (f) => finCb.push(f),
    doser: (d) => { maitre.gain.setTargetAtTime(0.42 * (0.3 + 0.7 * d * 1.4), c.currentTime, 0.1); gS?.gain.setTargetAtTime(1.1 * (1 - d) + 0.04, c.currentTime, 0.1); },
  };
}
// Pour le fichier WAV : seulement les familles allumées, les niveaux selon « Intime ↔ Épique ».
export function pourRendu(oeuvre, { familles = {}, epique = 0.5 } = {}) {
  const nivGain = (nv) => (nv === 1 ? 1 : nv === 2 ? Math.max(0, Math.min(1, (epique - 0.2) / 0.3)) : Math.max(0, Math.min(1, (epique - 0.6) / 0.3)));
  return { notes: oeuvre.notes.filter((n) => familles[n.fam] !== false && nivGain(n.niveau) > 0.02).map((n) => ({ ...n, vel: n.vel * nivGain(n.niveau) })), duree: oeuvre.duree, liens: [] };
}
