// Le son de Diapason, partagé avec l'écran Telidon. L'écran peut s'ouvrir dans une autre fenêtre (sur le
// projecteur) : il dit « bonjour » sur un canal du navigateur, et chaque onglet de Diapason lui répond avec le
// niveau de sa sortie (volume, basses), 25 fois par seconde, tant qu'il entend des bonjours.
import { audio, finalOut } from './audio.js';

let an = null; let tps = null; let frq = null;
// Une oreille branchée sur la sortie de l'app (créée seulement quand un écran Telidon la demande).
export function oreilleSortie() {
  if (!an) { const c = audio(); an = c.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.55; finalOut().connect(an); }
  return an;
}
// Volume (0..1, efficace) et basses (0..1, sous ~180 Hz) d'une oreille.
export function mesurer(a) {
  if (!a) return { lvl: 0, bass: 0 };
  if (!tps || tps.length !== a.fftSize) tps = new Float32Array(a.fftSize);
  if (!frq || frq.length !== a.frequencyBinCount) frq = new Uint8Array(a.frequencyBinCount);
  a.getFloatTimeDomainData(tps); let s = 0; for (let i = 0; i < tps.length; i++) s += tps[i] * tps[i];
  a.getByteFrequencyData(frq); const hz = a.context.sampleRate / a.fftSize; const n = Math.max(2, Math.round(180 / hz)); let b = 0; for (let i = 1; i <= n; i++) b += frq[i];
  return { lvl: Math.min(1, Math.sqrt(s / tps.length) * 3), bass: Math.min(1, b / n / 255) };
}

const canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('diapason-telidon') : null;
let vu = 0; let minuterie = 0;
canal?.addEventListener('message', (e) => {
  if (e.data?.t !== 'bonjour' || e.data.de === canal.id) return;
  vu = performance.now();
  if (!minuterie) minuterie = setInterval(() => { // un intervalle (pas l'animation) : continue même si l'onglet est caché
    if (performance.now() - vu > 4000) { clearInterval(minuterie); minuterie = 0; return; }
    try { canal.postMessage({ t: 'son', ...mesurer(oreilleSortie()) }); } catch { /* fenêtre fermée */ }
  }, 40);
});
if (canal) canal.id = Math.random().toString(36).slice(2);
export const canalTelidon = canal;
