// La musique de « Mon corps » : un piano seul, tout près. L'orchestre et le chœur sont déjà là, silencieux : ce sont les gestes qui les
// font entendre. Les vrais instruments de Diapason (sampler.js), sur huit accords qui tournent, jamais tout à fait pareils.
import { audio } from '../audio.js';
import { joue, prechargerSons } from '../sampler.js';

const T = 60 / 76 / 2; // une croche
// basse, arpège du piano, cordes, chœur, et le chant des violons (croche, note, durée en croches)
const ACCORDS = [
  { b: 38, p: [50, 57, 62, 64, 66, 69], c: [50, 57, 62, 66], v: [62, 66, 69, 74], m: [[0, 78, 5], [6, 76, 2]] },
  { b: 35, p: [47, 54, 62, 66, 69, 74], c: [47, 54, 62, 66], v: [62, 66, 71, 74], m: [[0, 74, 6]] },
  { b: 43, p: [43, 50, 59, 62, 66, 71], c: [43, 50, 59, 66], v: [62, 67, 71, 74], m: [[0, 71, 3], [3, 74, 3], [6, 78, 2]] },
  { b: 45, p: [45, 52, 57, 62, 64, 69], c: [45, 52, 57, 64], v: [61, 64, 69, 76], m: [[0, 76, 7]] },
  { b: 42, p: [42, 49, 57, 61, 64, 69], c: [42, 49, 57, 64], v: [61, 66, 69, 73], m: [[0, 73, 3], [3, 76, 3], [6, 81, 2]] },
  { b: 43, p: [43, 50, 57, 62, 66, 71], c: [43, 50, 59, 66], v: [62, 66, 71, 74], m: [[0, 81, 4], [4, 78, 4]] },
  { b: 40, p: [40, 47, 55, 62, 66, 71], c: [40, 52, 59, 67], v: [62, 67, 71, 78], m: [[0, 79, 3], [3, 78, 2], [5, 74, 3]] },
  { b: 45, p: [45, 52, 57, 61, 64, 69], c: [45, 52, 61, 64], v: [61, 64, 69, 73], m: [[0, 76, 8]] },
];
const DESSINS = [[0, 2, 3, 5, 4, 3, 2, 3], [0, 1, 3, 4, 5, 4, 3, 2], [0, 2, 4, 3, 5, 3, 4, 2], [0, 3, 2, 5, 3, 4, 2, 3]];
const BANQUES = ['piano', 'cordes', 'harpe', 'choeur', 'flute'];
export const charger = () => prechargerSons(BANQUES);

export function musique(dest) {
  const c = audio(), hasard = (a, b) => a + Math.random() * (b - a);
  const groupe = {}; for (const k of ['piano', 'cordes', 'choeur']) { const g = c.createGain(); g.gain.value = k === 'piano' ? 1 : 0; g.connect(dest); groupe[k] = g; }
  let bus = null, pas = 0, quand = 0, minut = 0, dessin = 0, enPause = true;
  const neufs = () => { const b = {}; for (const k in groupe) { b[k] = c.createGain(); b[k].connect(groupe[k]); } return b; };
  // Une entrée en douceur : les sons tenus n'ont pas de claquement d'archet au milieu d'un accord.
  const tenu = (banque, midi, t, dur, vel, d, montee) => { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + montee); g.connect(d); joue(banque, midi, { when: t, dur, vel, dest: g }); setTimeout(() => g.disconnect(), (t - c.currentTime + dur + 3) * 1000); };
  function poser(n, t, reprise) {
    const A = ACCORDS[(n >> 3) % 8], i = n % 8, long = (8 - i) * T;
    if (i === 0) dessin = Math.floor(Math.random() * DESSINS.length);
    if (i === 0 || reprise) { // les sons tenus : au début de la mesure, ou au retour du temps suspendu
      A.c.forEach((m) => tenu('cordes', m, t, long + 0.25, 0.62, bus.cordes, 0.35)); tenu('cordes', A.b < 40 ? A.b + 12 : A.b, t, long + 0.2, 0.55, bus.cordes, 0.2);
      A.v.forEach((m, k) => tenu('choeur', m, t + hasard(0, 0.03), long + 0.2, k === 3 ? 0.62 : 0.72, bus.choeur, 0.28)); tenu('choeur', A.b + 12, t, long + 0.2, 0.6, bus.choeur, 0.3);
    }
    if (i === 0) { joue('piano', A.b, { when: t, dur: 8 * T, vel: 0.5, dest: bus.piano }); joue('harpe', A.b + 12, { when: t, dur: 2, vel: 0.5, dest: bus.cordes }); }
    const m = A.p[DESSINS[dessin][i]]; if (i === 0 || Math.random() > 0.06) joue('piano', m, { when: t + hasard(0, 0.012), dur: 3 * T, vel: hasard(0.36, 0.46) + (i % 4 === 0 ? 0.1 : 0), dest: bus.piano });
    joue('harpe', A.p[(i * 5 + 2) % 6] + 12, { when: t + T / 2, dur: 1.2, vel: hasard(0.16, 0.28), dest: bus.cordes });
    for (const [q, note, d] of A.m) if (q === i) { tenu('cordes', note, t, d * T + 0.12, 0.72, bus.cordes, 0.12); tenu('flute', note, t, d * T, 0.22, bus.cordes, 0.15); }
  }
  const tour = () => { if (enPause) return; if (quand < c.currentTime - 0.15) quand = c.currentTime + 0.06; while (quand < c.currentTime + 0.28) { poser(pas, quand, tour.reprise); tour.reprise = false; pas++; quand += T; } };
  const eteindre = (b, s) => { const t = c.currentTime; for (const k in b) { b[k].gain.cancelScheduledValues(t); b[k].gain.setTargetAtTime(0, t, s / 4); } setTimeout(() => { for (const k in b) b[k].disconnect(); }, s * 1000 + 300); };
  return {
    partir() { if (!enPause) return; enPause = false; bus = neufs(); quand = c.currentTime + 0.05; tour.reprise = pas % 8 !== 0; tour(); clearInterval(minut); minut = setInterval(tour, 60); },
    // Le temps s'arrête : les notes en route s'effacent, et la musique attend à la croche près.
    suspendre() { if (enPause) return; enPause = true; clearInterval(minut); pas = Math.max(0, pas - Math.max(0, Math.round((quand - c.currentTime) / T))); eteindre(bus, 0.5); bus = null; },
    doser(cordes, choeur) { const t = c.currentTime; groupe.cordes.gain.setTargetAtTime(cordes, t, cordes > groupe.cordes.gain.value ? 0.06 : 0.2); groupe.choeur.gain.setTargetAtTime(choeur, t, choeur > groupe.choeur.gain.value ? 0.05 : 0.2); },
    fin() { enPause = true; clearInterval(minut); if (bus) eteindre(bus, 0.4); setTimeout(() => { for (const k in groupe) groupe[k].disconnect(); }, 900); },
  };
}
