// Moteur audio : contexte partagé, synthés, micro et détection de hauteur (YIN).
import { ftom } from './music.js';

let ctx = null;
let master = null;
let bus = null;
let noiseBuf = null;
let ecoute = null;

// Le moteur audio de l’app (Web Audio), créé une seule fois : la chaîne de sortie passe par la lampe, un compresseur et un limiteur avant les haut-parleurs.
export function audio() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    // iPhone : sans ça, le bouton « silencieux » coupe tout le son de l'app.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* non pris en charge */ }
    ctx = new C({ latencyHint: 'interactive' });
    // Compresseur doux + gain de rattrapage + limiteur : plus fort, sans saturer
    // (les haut-parleurs de cellulaire en ont besoin).
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 12;
    comp.ratio.value = 3;
    const makeup = ctx.createGain();
    makeup.gain.value = 2;
    bus = ctx.createDynamicsCompressor();
    bus.threshold.value = -3;
    bus.knee.value = 0;
    bus.ratio.value = 20;
    bus.attack.value = 0.002;
    bus.release.value = 0.12;
    master = ctx.createGain();
    master.gain.value = 1;
    // Entre l'app et les compresseurs : la lampe (éteinte, elle laisse tout passer tel quel).
    const apresLampe = ctx.createGain();
    construireLampe(master, apresLampe);
    apresLampe.connect(comp).connect(makeup).connect(bus);
    bus.connect(ctx.destination);
    // L'oreille de l'app sur sa propre sortie : sert à savoir si quelque chose joue (le bouton « Arrêter le son »).
    ecoute = ctx.createAnalyser(); ecoute.fftSize = 512; bus.connect(ecoute);
  }
  if (ctx.state !== 'running') ctx.resume?.().catch(() => {});
  return ctx;
}
// iPhone : Safari ne laisse partir le son que pendant un toucher. Si un bouton attend d'abord quelque chose (charger
// l'orchestre, un fichier), l'audio démarrerait trop tard et resterait muet, sans erreur. Alors, à chaque toucher, on
// réveille le moteur tout de suite, avec un son vide d'un échantillon (la clé qu'iOS attend) ; et après un appel ou une
// mise en veille (état « interrompu »), le toucher suivant le relance.
function reveiller() {
  const c = audio();
  if (!reveiller.fait) { try { const b = c.createBuffer(1, 1, 22050); const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); reveiller.fait = true; } catch { /* pas grave */ } }
}
['touchend', 'pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, reveiller, { capture: true, passive: true }));
// Est-ce que l'app sonne en ce moment? (sans créer le moteur s'il n'existe pas encore)
const tampon = new Float32Array(512);
export function sonne() {
  if (!ctx || !ecoute || ctx.state !== 'running') return false;
  ecoute.getFloatTimeDomainData(tampon); let m = 0; for (const v of tampon) m = Math.max(m, Math.abs(v));
  return m > 0.004;
}
// Coupe net tout ce qui sonne : la sortie descend à zéro le temps que les notes déjà lancées s'éteignent, puis revient.
export function couper(ms = 1800) {
  if (!ctx || !master) return;
  const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(0, t, 0.015);
  master.gain.setValueAtTime(0, t + ms / 1000); master.gain.linearRampToValueAtTime(1, t + ms / 1000 + 0.05);
}
// L’entrée de la chaîne de sortie : tout ce qui doit sonner s’y branche (et passe par la lampe si elle est allumée).
export const out = () => (audio(), master);

// ---------- La lampe ----------
// Ce qu'une vraie lampe (un tube à vide) ajoute au son, imité honnêtement, en trois gestes :
// 1. la saturation douce et ASYMÉTRIQUE : la lampe déforme un peu plus un côté de l'onde que l'autre, ce qui ajoute
//    surtout des harmoniques paires (l'octave) : la « chaleur » ;
// 2. la compression naturelle : l'alimentation fléchit quand on joue fort (le « sag ») ;
// 3. le bruit de grenaille : le courant est fait d'électrons qui arrivent un par un, au hasard (Schottky, 1918).
//    On l'entend comme un souffle très léger, plus présent quand le signal est fort (il suit le courant).
// Et comme une vraie, elle chauffe : allumée, elle met une dizaine de secondes à trouver son son.
const lampe = { on: false, chauffe: 0.5, noeuds: null };
const courbeLampe = (ch) => {
  const n = 4096; const k = 0.8 + 2 * ch; const b = 0.25 + 0.35 * ch; /* mesuré : l'harmonique 2 domine la 3, profil d'une triode */ const c = new Float32Array(n);
  const ref = Math.tanh(k * (1 + b)) - Math.tanh(k * b);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = (Math.tanh(k * (x + b)) - Math.tanh(k * b)) / ref; }
  return c;
};
// Construit la lampe : un chemin sec (direct) et un chemin chaud (saturation douce, tassement, souffle) entre lesquels on bascule.
function construireLampe(entree, sortie) {
  const sec = ctx.createGain(); sec.gain.value = 1; entree.connect(sec).connect(sortie);
  const chaud = ctx.createGain(); chaud.gain.value = 0;
  const sag = ctx.createDynamicsCompressor(); sag.threshold.value = -26; sag.knee.value = 30; sag.ratio.value = 2.5; sag.attack.value = 0.012; sag.release.value = 0.3;
  const drive = ctx.createGain(); drive.gain.value = 1.4;
  const forme = ctx.createWaveShaper(); forme.curve = courbeLampe(0); forme.oversample = '4x';
  const dc = ctx.createBiquadFilter(); dc.type = 'highpass'; dc.frequency.value = 18; // l'asymétrie crée un décalage continu : on le retire
  const ton = ctx.createBiquadFilter(); ton.type = 'lowpass'; ton.frequency.value = 15000; ton.Q.value = 0.5;
  entree.connect(sag).connect(drive).connect(forme).connect(dc).connect(ton).connect(chaud).connect(sortie);
  // La grenaille : un bruit blanc dont le volume suit l'enveloppe du signal (redressé, lissé).
  const len = ctx.sampleRate * 2; const nb = ctx.createBuffer(1, len, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const bruit = ctx.createBufferSource(); bruit.buffer = nb; bruit.loop = true;
  const aigu = ctx.createBiquadFilter(); aigu.type = 'highpass'; aigu.frequency.value = 1800;
  const grenaille = ctx.createGain(); grenaille.gain.value = 0;
  const redresse = ctx.createWaveShaper(); const abs = new Float32Array(1025); for (let i = 0; i < 1025; i++) abs[i] = Math.abs((i / 1024) * 2 - 1); redresse.curve = abs;
  const lisse = ctx.createBiquadFilter(); lisse.type = 'lowpass'; lisse.frequency.value = 25;
  const dose = ctx.createGain(); dose.gain.value = 0;
  entree.connect(redresse).connect(lisse).connect(dose).connect(grenaille.gain);
  bruit.connect(aigu).connect(grenaille).connect(chaud);
  bruit.start();
  lampe.noeuds = { sec, chaud, forme, ton, dose, drive };
}
let chauffage = 0;
// Applique l’état de la lampe (éteinte, ou allumée à telle chauffe) aux réglages sonores, en douceur pour éviter les clics.
function appliquerLampe() {
  const n = lampe.noeuds; if (!n) return; const t = ctx.currentTime; const ch = lampe.on ? lampe.chauffe : 0;
  n.sec.gain.setTargetAtTime(lampe.on ? 0 : 1, t, 0.08);
  n.chaud.gain.setTargetAtTime(lampe.on ? 0.92 : 0, t, 0.08);
  n.ton.frequency.setTargetAtTime(16000 - 9000 * ch, t, 0.2);
  n.dose.gain.setTargetAtTime(0.004 + 0.02 * ch, t, 0.2);
  n.drive.gain.setTargetAtTime(1 + 0.6 * ch, t, 0.2);
}
// Allume, éteint ou règle la chauffe de la lampe ; à l’allumage, elle met une dizaine de secondes à chauffer, comme un vrai tube.
export function regler_lampe({ on = lampe.on, chauffe = lampe.chauffe } = {}) {
  const allume = on && !lampe.on; lampe.on = on; lampe.chauffe = chauffe; audio();
  clearInterval(chauffage);
  if (allume) {
    // Elle chauffe : la courbe passe de presque droite à sa forme pleine, en une dizaine de secondes.
    const t0 = performance.now();
    chauffage = setInterval(() => { const u = Math.min(1, (performance.now() - t0) / 10000); lampe.noeuds.forme.curve = courbeLampe(lampe.chauffe * (1 - (1 - u) ** 2)); lampe.tiede = u; if (u >= 1) clearInterval(chauffage); }, 250);
  } else if (on) lampe.noeuds.forme.curve = courbeLampe(chauffe);
  appliquerLampe();
}
// L’état actuel de la lampe : allumée ou non, sa chauffe, et où en est son réchauffement.
export const etatLampe = () => ({ on: lampe.on, chauffe: lampe.chauffe, tiede: lampe.tiede ?? 1 });
// Sortie finale (après compresseur), pour l'enregistrement.
export const finalOut = () => (audio(), bus);

// Un tampon de bruit blanc d’une seconde, fabriqué une fois : la matière des caisses claires, des charleys et du souffle.
function noise() {
  if (!noiseBuf) {
    const c = audio();
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

// Une enveloppe de volume : monte jusqu’au pic en « attack » secondes, puis s’éteint en « dur » secondes (courbes exponentielles, plus naturelles à l’oreille).
function env(g, t, peak, attack, dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

// Note de type piano électrique, pour les claviers.
export function pluck(freq, { when = 0, dur = 1.4, gain = 0.28, dest = null } = {}) {
  const c = audio();
  const t = Math.max(when, c.currentTime);
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(Math.min(9000, freq * 10), t);
  f.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 2), t + dur);
  const g = c.createGain();
  env(g, t, gain, 0.006, dur);
  const o1 = c.createOscillator();
  o1.type = 'triangle';
  o1.frequency.value = freq;
  const o2 = c.createOscillator();
  o2.type = 'sine';
  o2.frequency.value = freq * 2.001;
  const g2 = c.createGain();
  g2.gain.value = 0.3;
  o1.connect(f);
  o2.connect(g2).connect(f);
  f.connect(g).connect(dest || out());
  [o1, o2].forEach((o) => { o.start(t); o.stop(t + dur + 0.05); });
}

// Note tenue, douce, pour guider la voix.
export function tone(freq, { when = 0, dur = 0.5, gain = 0.16 } = {}) {
  const c = audio();
  const t = Math.max(when, c.currentTime);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.03);
  g.gain.setValueAtTime(gain, t + Math.max(0.04, dur - 0.08));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = Math.min(6000, freq * 5);
  const a = c.createOscillator();
  a.type = 'sawtooth';
  a.frequency.value = freq;
  const b = c.createOscillator();
  b.type = 'triangle';
  b.frequency.value = freq;
  b.detune.value = 6;
  a.connect(f); b.connect(f);
  f.connect(g).connect(out());
  [a, b].forEach((o) => { o.start(t); o.stop(t + dur + 0.05); });
}

// Le clic du métronome (plus aigu sur le premier temps).
export function click(when, accent = false) {
  const c = audio();
  const o = c.createOscillator();
  o.frequency.value = accent ? 1760 : 1180;
  const g = c.createGain();
  env(g, when, accent ? 0.35 : 0.2, 0.002, 0.06);
  o.connect(g).connect(out());
  o.start(when);
  o.stop(when + 0.08);
}

// --- Batterie synthétisée ---
export const drums = {
  kick(t, v = 1) {
    const c = audio();
    const o = c.createOscillator();
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    const g = c.createGain();
    env(g, t, 0.9 * v, 0.003, 0.42);
    o.connect(g).connect(out());
    o.start(t); o.stop(t + 0.45);
  },
  snare(t, v = 1) {
    const c = audio();
    const n = c.createBufferSource();
    n.buffer = noise();
    const hp = c.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 1400;
    const g = c.createGain();
    env(g, t, 0.45 * v, 0.002, 0.2);
    n.connect(hp).connect(g).connect(out());
    n.start(t); n.stop(t + 0.22);
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    const g2 = c.createGain();
    env(g2, t, 0.35 * v, 0.002, 0.1);
    o.connect(g2).connect(out());
    o.start(t); o.stop(t + 0.12);
  },
  hat(t, v = 1) {
    const c = audio();
    const n = c.createBufferSource();
    n.buffer = noise();
    const hp = c.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 7500;
    const g = c.createGain();
    env(g, t, 0.22 * v, 0.001, 0.05);
    n.connect(hp).connect(g).connect(out());
    n.start(t, Math.random() * 0.5); n.stop(t + 0.06);
  },
  // Le kit (1.70) : de quoi jammer aux pads.
  ouvert(t, v = 1) {
    const c = audio(); const n = c.createBufferSource(); n.buffer = noise();
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500;
    const g = c.createGain(); env(g, t, 0.2 * v, 0.002, 0.32);
    n.connect(hp).connect(g).connect(out()); n.start(t, Math.random() * 0.5); n.stop(t + 0.36);
  },
  tom(t, v = 1, haut = 1) {
    const c = audio(); const o = c.createOscillator(); const f = 120 * haut;
    o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09);
    const g = c.createGain(); env(g, t, 0.7 * v, 0.002, 0.32);
    o.connect(g).connect(out()); o.start(t); o.stop(t + 0.36);
  },
  tomA(t, v = 1) { drums.tom(t, v, 1.7); },
  tomG(t, v = 1) { drums.tom(t, v, 1); },
  cloche(t, v = 1) {
    const c = audio(); const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.8;
    const g = c.createGain(); env(g, t, 0.25 * v, 0.001, 0.28); bp.connect(g).connect(out());
    [540, 800].forEach((f) => { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(bp); o.start(t); o.stop(t + 0.3); });
  },
  clap(t, v = 1) {
    const c = audio();
    [0, 0.012, 0.025].forEach((d, i) => {
      const n = c.createBufferSource();
      n.buffer = noise();
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 1600; bp.Q.value = 1.2;
      const g = c.createGain();
      env(g, t + d, 0.4 * v, 0.001, i === 2 ? 0.18 : 0.03);
      n.connect(bp).connect(g).connect(out());
      n.start(t + d, Math.random() * 0.5); n.stop(t + d + 0.2);
    });
  },
};
// Nos propres sons : un son enregistré par Frog (ou Zaza) remplace celui d'origine partout dans l'app.
export const sonsPerso = {};
for (const nom of ['kick', 'snare', 'hat', 'clap']) {
  const origine = drums[nom];
  drums[nom] = (t, v = 1) => {
    const b = sonsPerso[nom];
    if (!b) { origine(t, v); return; }
    const c = audio(); const src = c.createBufferSource(); const g = c.createGain();
    src.buffer = b; g.gain.value = v; src.connect(g).connect(out()); src.start(Math.max(t, c.currentTime));
  };
  drums[`${nom}Origine`] = origine;
}

// Une nappe synthétique douce (plusieurs fréquences tenues, filtrées) pour l’accompagnement.
export function pad(freqs, t, dur, gain = 0.05) {
  const c = audio();
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(600, t);
  f.frequency.linearRampToValueAtTime(1800, t + dur * 0.4);
  f.frequency.linearRampToValueAtTime(900, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(1, t + 0.06);
  g.gain.setValueAtTime(1, t + dur - 0.12);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  f.connect(g).connect(out());
  freqs.forEach((fr) => {
    [-7, 7].forEach((det) => {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = fr;
      o.detune.value = det;
      const og = c.createGain();
      og.gain.value = gain;
      o.connect(og).connect(f);
      o.start(t); o.stop(t + dur + 0.02);
    });
  });
  return g; // pour l'éteindre en douceur quand un autre accord prend le relais
}

// Une note de basse synthétique, courte et ronde (onde triangle).
export function bass(freq, t, dur = 0.35, gain = 0.5) {
  const c = audio();
  const o = c.createOscillator();
  o.type = 'triangle';
  o.frequency.value = freq;
  const s = c.createOscillator();
  s.type = 'sine';
  s.frequency.value = freq / 2;
  const g = c.createGain();
  env(g, t, gain, 0.005, dur);
  o.connect(g); s.connect(g);
  g.connect(out());
  [o, s].forEach((x) => { x.start(t); x.stop(t + dur + 0.02); });
}

// Train d'impulsions : à 2 Hz on entend des clics (un rythme), à 200 Hz une note.
let impulseWave = null;
// Un oscillateur en train d’impulsions : à basse fréquence on entend des clics (un rythme), en montant ils fusionnent en une note. Le cœur du labo « rythme ↔ note ».
export function impulseOsc(freq) {
  const c = audio();
  if (!impulseWave) {
    const N = 2048;
    const real = new Float32Array(N);
    const imag = new Float32Array(N);
    for (let n = 1; n < N; n++) real[n] = 1;
    impulseWave = c.createPeriodicWave(real, imag);
  }
  const o = c.createOscillator();
  o.setPeriodicWave(impulseWave);
  o.frequency.value = freq;
  return o;
}

// ---------- Micro + détection de hauteur ----------
const pitchListeners = new Set();
const statusListeners = new Set();
let stream = null;
let source = null;
let analyser = null;
let buf = null;
let yinBuf = null;
let raf = 0;
let hist = [];
let active = false;

// Le micro, partagé par toute l’app : est-il ouvert, son analyseur, son niveau, la hauteur entendue.
export const mic = {
  get active() { return active; },
  get analyser() { return analyser; },
  get source() { return source; },
  current: null,
  level: 0,
};

// Ouvre le micro (le navigateur demande la permission) et commence à écouter : niveau et hauteur de la voix, en continu.
export async function startMic() {
  if (active) return true;
  const c = audio();
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (e) {
    console.warn(e);
    if (!navigator.mediaDevices) import('./micro.js').then((m) => m.aideMicro({ name: 'NotSupportedError' })); // un navigateur intégré (Messenger…) sans micro du tout
    statusListeners.forEach((fn) => fn(false, e));
    return false;
  }
  // iPhone : un appel, la mise en veille ou une autre app peut couper le micro en silence ; il se ferme alors
  // vraiment (le bouton le dit), et un toucher le rouvre.
  stream.getTracks().forEach((t) => t.addEventListener('ended', () => stopMic()));
  source = c.createMediaStreamSource(stream);
  analyser = c.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.7;
  source.connect(analyser);
  buf = new Float32Array(analyser.fftSize);
  active = true;
  hist = [];
  loop();
  statusListeners.forEach((fn) => fn(true));
  return true;
}

// Ferme le micro et libère l’appareil.
export function stopMic() {
  if (!active) return;
  stream.getTracks().forEach((t) => t.stop());
  source.disconnect();
  cancelAnimationFrame(raf);
  active = false;
  mic.current = null;
  mic.level = 0;
  pitchListeners.forEach((fn) => fn(null, 0));
  statusListeners.forEach((fn) => fn(false));
  // iPhone : micro fermé, le son repasse au haut-parleur (sinon il reste dans le petit haut-parleur d'appel, presque muet).
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* non pris en charge */ }
}

// Ouvre le micro s’il est fermé, le ferme s’il est ouvert.
export const toggleMic = () => (active ? (stopMic(), Promise.resolve(false)) : startMic());
// S’abonner à la hauteur entendue au micro (en continu, pour le miroir et la justesse).
export function onPitch(fn) { pitchListeners.add(fn); return () => pitchListeners.delete(fn); }
// S’abonner à l’état du micro (ouvert, fermé, refusé).
export function onMicStatus(fn) { statusListeners.add(fn); return () => statusListeners.delete(fn); }

// La boucle d’écoute du micro, à chaque image : mesure le niveau, cherche la hauteur de la voix, et la transmet aux pages abonnées.
function loop() {
  analyser.getFloatTimeDomainData(buf);
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / buf.length);
  let res = null;
  if (rms > 0.01) {
    const p = yin(buf, ctx.sampleRate);
    if (p && p.freq > 55 && p.freq < 1400) {
      hist.push(ftom(p.freq));
      if (hist.length > 5) hist.shift();
      const sorted = [...hist].sort((a, b) => a - b);
      const midi = sorted[sorted.length >> 1];
      res = { freq: 440 * 2 ** ((midi - 69) / 12), midi, clarity: p.clarity, t: ctx.currentTime };
    }
  } else hist = [];
  mic.current = res;
  mic.level = rms;
  pitchListeners.forEach((fn) => fn(res, rms));
  raf = requestAnimationFrame(loop);
}

// YIN (de Cheveigné & Kawahara, 2002) : robuste pour la voix et beaucoup plus rapide
// que l'autocorrélation complète de la version d'origine.
function yin(data, sr, threshold = 0.15) {
  const W = data.length >> 1;
  const maxTau = Math.min(W - 1, Math.floor(sr / 55));
  const minTau = Math.max(2, Math.floor(sr / 1400));
  if (!yinBuf || yinBuf.length < maxTau + 2) yinBuf = new Float32Array(maxTau + 2);
  const d = yinBuf;
  d[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i < W; i++) {
      const diff = data[i] - data[i + tau];
      sum += diff * diff;
    }
    running += sum;
    d[tau] = running ? (sum * tau) / running : 1;
  }
  let tau = -1;
  for (let t = minTau; t <= maxTau; t++) {
    if (d[t] < threshold) {
      while (t + 1 <= maxTau && d[t + 1] < d[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) return null;
  const x0 = d[tau - 1];
  const x1 = d[tau];
  const x2 = tau + 1 <= maxTau ? d[tau + 1] : x1;
  const denom = x0 + x2 - 2 * x1;
  const better = denom ? tau + (x0 - x2) / (2 * denom) : tau;
  return { freq: sr / better, clarity: 1 - x1 };
}

// La même lampe pour un rendu hors ligne (le WAV de la cathédrale) : la saturation et la couleur, sans la chauffe.
export function lampeHorsLigne(c, dest) {
  if (!lampe.on) return dest;
  const forme = c.createWaveShaper(); forme.curve = courbeLampe(lampe.chauffe); forme.oversample = '4x';
  const drive = c.createGain(); drive.gain.value = 1 + 0.6 * lampe.chauffe;
  const dc = c.createBiquadFilter(); dc.type = 'highpass'; dc.frequency.value = 18;
  const ton = c.createBiquadFilter(); ton.type = 'lowpass'; ton.frequency.value = 16000 - 9000 * lampe.chauffe; ton.Q.value = 0.5;
  drive.connect(forme).connect(dc).connect(ton).connect(dest);
  return drive;
}
