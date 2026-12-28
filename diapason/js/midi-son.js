// 🎹 Mon clavier joue : un clavier MIDI branché fait sonner les vrais instruments de l'app, sur toutes les pages.
// Les notes se tiennent tant que la touche est enfoncée (et la pédale de sustain, CC64, les prolonge).
// Le son sort comme tout le reste de FLIP : les haut-parleurs du Mac, l'enceinte Bluetooth choisie sur le Mac,
// ou, avec « Jouer dans les enceintes », chez l'autre. Une petite pastille montre l'instrument et les notes.
import { audio, out } from './audio.js';
import { prechargerSons, echantillons, reglage } from './sampler.js';
import { store, toast } from './ui.js';
import { frapper, padDeNote, PADS } from './kit.js';

export const SONS = [['batterie', '🥁 Batterie (le kit)'], ['piano', 'Piano'], ['rhodes', 'Piano électrique'], ['cordes', 'Cordes'], ['choeur', 'Chœur'], ['harpe', 'Harpe'], ['celesta', 'Célesta'], ['flute', 'Flûte'], ['cuivres', 'Cuivres']];
const NOTES = ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
const nomNote = (n) => `${NOTES[n % 12]}${Math.floor(n / 12) - 1}`;

const etat = { on: false, acces: null, son: store.get('midiSonInstr', 'piano'), volume: store.get('midiSonVol', 0.8), pedale: false, tenues: new Map(), soutenues: new Set(), entrees: [], pastille: null };
export const midiSonActif = () => etat.on;
export const midiSonInstr = () => etat.son;
const ecouteurs = new Set();
export const surMidiSon = (fn) => { ecouteurs.add(fn); return () => ecouteurs.delete(fn); };
const dire = () => ecouteurs.forEach((f) => f(etat));

// Une note qui tient : l'échantillon le plus proche, accordé ; en boucle pour les sons tenus (cordes, chœur…).
function attaque(n, vel) {
  if (etat.son === 'batterie') { frapper(padDeNote(n), (0.3 + 0.7 * (vel / 127)) * etat.volume * 1.2); return; }
  const l = echantillons(etat.son); if (!l) { prechargerSons([etat.son]); return; }
  if (audio().state !== 'running') { audio().resume?.(); const b = etat.pastille?.querySelector('.ms-note'); if (b) b.textContent = 'touche l’écran 1 fois'; }
  relache(n, true);
  const c = audio(); const B = reglage(etat.son); const t = c.currentTime;
  const s = l.reduce((a, b) => (Math.abs(b.midi - n) < Math.abs(a.midi - n) ? b : a));
  const src = c.createBufferSource(); src.buffer = s.buf; src.playbackRate.value = 2 ** ((n - s.midi) / 12);
  if (B.boucle) { src.loop = true; src.loopStart = B.boucle[0]; src.loopEnd = Math.min(B.boucle[1], s.buf.duration - 0.1); }
  const g = c.createGain(); const v = B.gain * etat.volume * (0.25 + 0.75 * (vel / 127));
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (B.boucle ? 0.04 : 0.004));
  src.connect(g).connect(out()); src.start(t);
  etat.tenues.set(n, { src, g, B });
}
function relache(n, tout = false) {
  const v = etat.tenues.get(n); if (!v) return;
  if (etat.pedale && !tout) { etat.soutenues.add(n); return; }
  const c = audio(); const t = c.currentTime; const r = Math.min(v.B.release, 2);
  v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(Math.max(v.g.gain.value, 0.0002), t); v.g.gain.exponentialRampToValueAtTime(0.0001, t + r);
  v.src.stop(t + r + 0.05); etat.tenues.delete(n); etat.soutenues.delete(n);
}
function message(e) {
  if (!etat.on) return;
  const [st, a, b] = e.data; const cmd = st & 0xf0;
  if (cmd === 0x90 && b > 0) { attaque(a, b); allumer(a); }
  else if (cmd === 0x80 || (cmd === 0x90 && b === 0)) relache(a);
  else if (cmd === 0xb0 && a === 64) { etat.pedale = b >= 64; if (!etat.pedale) [...etat.soutenues].forEach((n) => relache(n)); }
  else if (cmd === 0xb0 && (a === 120 || a === 123)) [...etat.tenues.keys()].forEach((n) => relache(n, true));
}
const brancherEntrees = () => {
  etat.entrees.forEach((i) => i.removeEventListener('midimessage', message));
  etat.entrees = [...etat.acces.inputs.values()];
  etat.entrees.forEach((i) => i.addEventListener('midimessage', message)); // addEventListener : les autres pages peuvent écouter aussi
  dessiner(); dire();
};

// Allume ou éteint. Renvoie un message clair si ce navigateur ne lit pas le MIDI (Safari).
export async function midiSon(on = !etat.on, { silencieux = false } = {}) {
  if (!on) {
    etat.on = false; [...etat.tenues.keys()].forEach((n) => relache(n, true));
    etat.entrees.forEach((i) => i.removeEventListener('midimessage', message)); etat.entrees = [];
    store.set('midiSon', false); dessiner(); dire(); return true;
  }
  if (!navigator.requestMIDIAccess) {
    if (!silencieux) toast(/Safari/.test(navigator.userAgent) && !/Chrome|Edg|Firefox/.test(navigator.userAgent) ? 'Safari ne lit pas les claviers MIDI. Sur ton Mac, ouvre FLIP dans Chrome (ou Edge, Firefox) : ton clavier jouera.' : 'Ce navigateur ne lit pas le MIDI : essaie Chrome, Edge ou Firefox sur l’ordinateur.');
    return false;
  }
  try { etat.acces ||= await navigator.requestMIDIAccess(); } catch { if (!silencieux) toast('Accès au MIDI refusé. Autorise-le dans la barre d’adresse (le petit cadenas), puis réessaie.'); return false; }
  audio().resume?.();
  if (etat.son !== 'batterie') prechargerSons([etat.son]);
  etat.on = true; store.set('midiSon', true);
  etat.acces.onstatechange = () => etat.on && brancherEntrees();
  brancherEntrees();
  if (!silencieux) toast(etat.entrees.length ? `🎹 ${etat.entrees.map((i) => i.name).join(', ')} joue : ${(SONS.find(([k]) => k === etat.son) || SONS[1])[1]}.` : '🎹 Prêt. Branche ton clavier MIDI (USB) : il jouera dès qu’il arrive.');
  return true;
}
export function choisirSon(k) {
  if (!SONS.some(([x]) => x === k)) return;
  [...etat.tenues.keys()].forEach((n) => relache(n, true));
  etat.son = k; store.set('midiSonInstr', k); if (k !== 'batterie') prechargerSons([k]); dessiner(); dire();
}

// La pastille : l'instrument, le volume, la dernière note, et ✕.
let derniere = null; let eteindre = 0;
function allumer(n) {
  derniere = n; const p = etat.pastille; if (!p) return;
  const b = p.querySelector('.ms-note'); b.textContent = etat.son === 'batterie' ? PADS[padDeNote(n)][1] : nomNote(n); b.classList.add('on');
  clearTimeout(eteindre); eteindre = setTimeout(() => b.classList.remove('on'), 160);
  window.dispatchEvent(new CustomEvent('diapason:midi-note', { detail: { note: n } }));
}
function dessiner() {
  if (!etat.on) { etat.pastille?.remove(); etat.pastille = null; return; }
  if (!etat.pastille) {
    const p = document.createElement('div'); p.className = 'midi-pastille'; p.setAttribute('role', 'group'); p.setAttribute('aria-label', 'Mon clavier MIDI joue');
    p.innerHTML = `<span class="ms-ico" aria-hidden="true">🎹</span><select class="ms-son" aria-label="Le son de mon clavier">${SONS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
      <input class="ms-vol" type="range" min="0" max="1" step="0.05" aria-label="Volume du clavier"><b class="ms-note" aria-live="off">—</b><button type="button" class="ms-x" aria-label="Arrêter mon clavier MIDI" title="Arrêter">✕</button>`;
    p.querySelector('.ms-son').addEventListener('change', (e) => choisirSon(e.target.value));
    p.querySelector('.ms-vol').addEventListener('input', (e) => { etat.volume = +e.target.value; store.set('midiSonVol', etat.volume); });
    p.querySelector('.ms-x').addEventListener('click', () => midiSon(false));
    document.body.append(p); etat.pastille = p;
  }
  const p = etat.pastille;
  p.querySelector('.ms-son').value = etat.son; p.querySelector('.ms-vol').value = etat.volume;
  p.title = etat.entrees.length ? `Branché : ${etat.entrees.map((i) => i.name).join(', ')}` : 'Aucun clavier MIDI pour l’instant : branche-le (USB)';
  p.classList.toggle('vide', !etat.entrees.length);
  if (!etat.entrees.length) p.querySelector('.ms-note').textContent = 'branche-le';
  else if (derniere == null) p.querySelector('.ms-note').textContent = '♪';
}

// Au démarrage : s'il jouait la dernière fois, il rejoue (sans message ; Chrome se souvient de la permission).
export function installerMidiSon() {
  // Le navigateur garde le son endormi jusqu'au premier toucher de la page : une touche MIDI ne compte pas.
  addEventListener('pointerdown', () => audio().state !== 'running' && audio().resume?.(), { passive: true });
  if (store.get('midiSon', false) && navigator.requestMIDIAccess) midiSon(true, { silencieux: true });
}
