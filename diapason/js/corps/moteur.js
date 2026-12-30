// Le moteur de « Mon corps » : une source (la musique, la voix ou un instrument au micro, un fichier), cinq effets, une sortie protégée.
import { audio, out } from '../audio.js';
import { musique, charger } from './musique.js';

export const EFFETS = {
  espace: { nom: 'L’espace s’ouvre', court: 'Espace', c: '#ffc062' },
  choeur: { nom: 'Un chœur chante', court: 'Chœur', c: '#ff7fb0' },
  temps: { nom: 'Le temps s’arrête', court: 'Temps suspendu', c: '#a9e4ff' },
  geant: { nom: 'La voix d’un géant', court: 'Géant', c: '#ff8154' },
  eau: { nom: 'Tout plonge sous l’eau', court: 'Sous l’eau', c: '#4fd3c4' },
};

// Une cathédrale imaginaire : quatre secondes de réverbération, les aigus s'éteignent avant les graves.
function cathedrale(c) {
  const sr = c.sampleRate, n = Math.round(sr * 4.2), b = c.createBuffer(2, n, sr);
  for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let z = 0, y = 0; for (let i = Math.round(sr * 0.022); i < n; i++) { const t = i / sr, a = 0.62 * Math.exp(-t * 1.15) + 0.045; z += a * ((Math.random() * 2 - 1) - z); y += 0.018 * (z - y); d[i] = (z - y) * Math.exp(-t * 1.55) * Math.min(1, (t - 0.022) * 60) * (1 / Math.sqrt(a)); } for (const [t, g] of [[0.013, 0.5], [0.021, 0.42], [0.034, 0.34], [0.047, 0.26], [0.061, 0.2]]) d[Math.round(sr * (t + k * 0.0037))] += g * (k ? -1 : 1); }
  return b;
}

export async function moteur({ surSuspendu = () => {}, surLarsen = () => {} } = {}) {
  const c = audio(); await c.audioWorklet.addModule(new URL('./traitement.js', import.meta.url)); await c.resume?.();
  const entree = c.createGain(), noeud = new AudioWorkletNode(c, 'mon-corps', { numberOfInputs: 1, numberOfOutputs: 3, outputChannelCount: [2, 2, 2], channelCount: 2, channelCountMode: 'explicit' });
  const G = (v, ...vers) => { const g = c.createGain(); g.gain.value = v; vers.forEach((x) => g.connect(x)); return g; };
  const sortie = G(0, out()), garde = G(1, sortie), nef = c.createConvolver(); nef.buffer = cathedrale(c); const retour = G(1.15, garde); nef.connect(retour);
  const sec = G(1, garde), envoi = G(0, nef), chSec = G(0.8, garde), chNef = G(0.35, nef), teSec = G(0.85, garde), teNef = G(0.4, nef);
  entree.connect(noeud); noeud.connect(sec, 0); noeud.connect(envoi, 0); noeud.connect(chSec, 1); noeud.connect(chNef, 1); noeud.connect(teSec, 2); noeud.connect(teNef, 2);
  const oreille = c.createAnalyser(); oreille.fftSize = 1024; oreille.smoothingTimeConstant = 0.6; garde.connect(oreille); const ondes = new Float32Array(1024), spectre = new Uint8Array(512);
  let quoi = null, src = null, flux = null, mus = null, fic = null, guet = 0, sansSec = false, gele = false, mort = false, jeton = 0;
  noeud.port.onmessage = ({ data: d }) => { if (d.suspendu !== undefined) surSuspendu(d.suspendu); };
  const monter = (v, s = 0.5) => sortie.gain.setTargetAtTime(v, c.currentTime, s);

  // Le larsen (le son des haut-parleurs qui revient au micro) est un sifflement presque pur qui grossit : on baisse aussitôt, puis on remonte.
  function guetter() {
    const a = c.createAnalyser(); a.fftSize = 2048; a.smoothingTimeConstant = 0; src.connect(a); const f = new Float32Array(1024); let suite = 0, puni = 1;
    guet = setInterval(() => {
      a.getFloatFrequencyData(f); let tot = 0, m = 0, q = 0; for (let i = 4; i < 1024; i++) { const p = 10 ** (f[i] / 10); tot += p; if (p > m) { m = p; q = i; } } let pic = 0; for (let i = q - 2; i <= q + 2; i++) pic += 10 ** ((f[i] ?? -200) / 10);
      suite = tot > 2e-4 && pic / tot > 0.93 && q > 9 ? suite + 1 : 0;
      if (suite > 8) { suite = 0; puni = 0.12; surLarsen(); } else puni = Math.min(1, puni + 0.004); garde.gain.setTargetAtTime(puni, c.currentTime, puni < 0.2 ? 0.01 : 0.2);
    }, 40);
  }
  function debrancher() {
    clearInterval(guet); garde.gain.setTargetAtTime(1, c.currentTime, 0.05); mus?.fin(); mus = null; const vieux = src; src = null; flux?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); flux = null; if (fic) { const f = fic; fic = null; f.g.gain.setTargetAtTime(0, c.currentTime, 0.05); setTimeout(() => { try { f.s.stop(); } catch { /* déjà arrêté */ } f.g.disconnect(); }, 400); } if (vieux) try { vieux.disconnect(); } catch { /* déjà débranché */ }
  }
  const regler = (q) => { quoi = q; noeud.port.postMessage({ voix: q === 'voix' ? 'voix' : 'musique', duck: q === 'voix' ? 0 : 1 }); sec.gain.setTargetAtTime(q === 'voix' && sansSec ? 0 : 1, c.currentTime, 0.05); };
  return {
    get quoi() { return quoi; },
    async musique() { const j = ++jeton; await charger(); if (mort || j !== jeton) return false; debrancher(); regler('musique'); mus = musique(entree); if (!gele) mus.partir(); monter(0.8); return true; },
    // Le micro. Avec des écouteurs : le son brut, sans délai de nettoyage. Sans écouteurs : on n'ajoute que les effets (ta voix, tu l'entends déjà), plus bas, et l'annulation d'écho du navigateur veille.
    async voix(ecouteurs, fini) {
      const j = ++jeton, f = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: !ecouteurs, noiseSuppression: false, autoGainControl: false } });
      if (mort || j !== jeton) { f.getTracks().forEach((t) => t.stop()); return false; } debrancher(); sansSec = !ecouteurs; flux = f; f.getAudioTracks()[0].onended = () => { if (!mort) fini?.(); };
      src = c.createMediaStreamSource(f); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 75; const g = G(1.5, hp); src.connect(g); hp.connect(entree); const s = src; src = { connect: (x) => s.connect(x), disconnect: () => { s.disconnect(); g.disconnect(); hp.disconnect(); } };
      regler('voix'); guetter(); monter(ecouteurs ? 0.7 : 0.4, 0.8); return true;
    },
    async fichier(file) {
      const j = ++jeton, b = await c.decodeAudioData(await file.arrayBuffer()); if (mort || j !== jeton) return false; debrancher(); regler('fichier');
      let m = 0; for (let k = 0; k < b.numberOfChannels; k++) { const d = b.getChannelData(k); let s = 0, n = 0; for (let i = 0; i < d.length; i += 97) { s += d[i] * d[i]; n++; } m = Math.max(m, Math.sqrt(s / n)); }
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = Math.min(3, 0.11 / Math.max(0.01, m)); s.connect(g).connect(entree); if (gele) s.playbackRate.value = 0; s.start(); fic = { s, g }; monter(0.8); return true;
    },
    // Les cinq effets, de 0 à 1. Appelé à chaque image de la caméra, sans attendre l'écran.
    jouer(v) {
      const t = c.currentTime, e = v.espace || 0, gel = v.temps > 0.5 ? 1 : 0, m = quoi === 'musique', ch = v.choeur || 0;
      noeud.port.postMessage({ v: { espace: e, choeur: m ? 0 : ch, gel, geant: v.geant || 0, eau: v.eau || 0 } });
      envoi.gain.setTargetAtTime(e * e * 0.95 + (m ? 0.03 + ch * 0.22 : 0.02), t, 0.05); chNef.gain.setTargetAtTime(0.28 + e * 0.5, t, 0.05); mus?.doser(e * 1.5, ch * 1.6);
      if (gel !== (gele ? 1 : 0)) { gele = !!gel; if (mus) { if (gele) setTimeout(() => gele && mus?.suspendre(), 40); else mus.partir(); } if (fic) fic.s.playbackRate.setTargetAtTime(gele ? 0 : 1, t, gele ? 0.09 : 0.05); }
    },
    mesurer() { oreille.getFloatTimeDomainData(ondes); let s = 0; for (const x of ondes) s += x * x; oreille.getByteFrequencyData(spectre); let b = 0; for (let i = 1; i < 6; i++) b += spectre[i]; return { niveau: Math.min(1, Math.sqrt(s / 1024) * 5), basses: b / 5 / 255 }; },
    fin() { if (mort) return; mort = true; jeton++; monter(0, 0.12); setTimeout(() => { debrancher(); noeud.port.postMessage({ fin: true }); [sortie, garde, nef, retour, noeud, entree].forEach((x) => x.disconnect()); }, 700); },
    // Pour les essais : écouter la sortie telle quelle.
    sortie: garde, contexte: c, entree,
  };
}
