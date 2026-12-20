// Le pont ASIO, côté app : un petit programme (pont/pont-asio.py) tourne sur l'ordinateur du studio, lit TOUTES les
// voies de la console par l'ASIO (ce qu'aucun navigateur ne sait faire) et les envoie ici par une connexion locale
// (ws://127.0.0.1:8765). Chaque voie devient une entrée du studio : le filet la garde sur sa propre piste, Telidon
// l'entend, comme un micro.
import { audio } from './audio.js';
import { store } from './ui.js';

const PORT = 8765;
export const pont = { etat: 'ferme', nom: '', voies: 0, sr: 0, niveaux: [], erreur: '', appareils: [], courant: null, silence: 0, sonVu: 0 };
let ws = null, noeud = null, split = null, melange = null, module = null, essai = 0;
const voiesSrc = new Map();
const ecoutes = new Set();
// S'abonner aux changements du pont (branché, débranché, niveaux).
export const onPont = (fn) => { ecoutes.add(fn); return () => ecoutes.delete(fn); };
const signaler = () => ecoutes.forEach((f) => { try { f(); } catch { /* une vue fermée */ } });

// Le tampon : reçoit les voies entrelacées (16 bits) et les rejoue à la cadence de l'app, avec une petite réserve
// (environ 80 ms) contre les à-coups du réseau local, et un rééchantillonnage si les deux horloges diffèrent.
const CODE = `class Pont extends AudioWorkletProcessor {
  constructor(o) {
    super(); const p = o.processorOptions; this.n = p.voies; this.ratio = p.sr / sampleRate; this.taille = Math.ceil(p.sr * 2);
    this.b = Array.from({ length: this.n }, () => new Float32Array(this.taille)); this.e = 0; this.l = 0; this.pret = false;
    this.port.onmessage = (m) => { const d = new Int16Array(m.data); const f = d.length / this.n;
      for (let i = 0; i < f; i++) { const w = (this.e + i) % this.taille; for (let v = 0; v < this.n; v++) this.b[v][w] = d[i * this.n + v] / 32768; }
      this.e += f; };
  }
  process(_, outputs) {
    const out = outputs[0]; const dispo = this.e - this.l; const res = 0.08 * sampleRate * this.ratio;
    if (!this.pret) { if (dispo < res) return true; this.pret = true; }
    if (dispo > res * 5) this.l = this.e - res; // trop de retard : on rattrape
    if (dispo < 128 * this.ratio + 2) { this.pret = false; return true; } // à sec : on attend la réserve
    for (let i = 0; i < 128; i++) {
      const p = this.l + i * this.ratio; const i0 = Math.floor(p); const fr = p - i0; const a = i0 % this.taille; const b = (i0 + 1) % this.taille;
      for (let v = 0; v < out.length && v < this.n; v++) out[v][i] = this.b[v][a] * (1 - fr) + this.b[v][b] * fr;
    }
    this.l += 128 * this.ratio; return true;
  }
}
registerProcessor('pont', Pont);`;

// Brancher le pont (s'il tourne sur cet ordinateur). silencieux : ne dit rien s'il n'est pas là.
export function brancher({ silencieux = false } = {}) {
  if (ws && (pont.etat === 'ouvert' || pont.etat === 'cherche')) return;
  pont.etat = 'cherche'; pont.erreur = ''; signaler();
  try { ws = new WebSocket(`ws://127.0.0.1:${PORT}`); } catch (e) { pont.etat = 'ferme'; pont.erreur = e.message; signaler(); return; }
  ws.binaryType = 'arraybuffer';
  const moi = ws;
  // Pas de réponse en 6 secondes : on arrête de chercher et on dit quoi vérifier (au lieu de « je cherche » sans fin).
  setTimeout(() => { if (moi === ws && pont.etat === 'cherche') { ws = null; try { moi.close(); } catch { /* rien */ } pont.etat = 'ferme'; pont.erreur = silencieux ? '' : 'introuvable'; signaler(); } }, 6000);
  ws.onmessage = async (e) => {
    if (typeof e.data === 'string') {
      const m = JSON.parse(e.data);
      if (m.t === 'erreur') { pont.erreurAppareil = m.texte; signaler(); return; }
      if (m.t !== 'bonjour') return;
      const c = audio();
      module ||= c.audioWorklet.addModule(URL.createObjectURL(new Blob([CODE], { type: 'application/javascript' })));
      await module;
      fermerNoeuds();
      pont.nom = m.nom; pont.voies = m.voies; pont.sr = m.sr; pont.niveaux = new Array(m.voies).fill(0); pont.appareils = m.appareils || []; pont.version = m.version || ''; pont.courant = m.courant ?? null; pont.erreurAppareil = ''; pont.sonVu = performance.now();
      noeud = new AudioWorkletNode(c, 'pont', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [m.voies], processorOptions: { voies: m.voies, sr: m.sr } });
      split = c.createChannelSplitter(m.voies); noeud.connect(split);
      melange = c.createGain(); melange.gain.value = 1 / Math.sqrt(m.voies);
      for (let v = 0; v < m.voies; v++) split.connect(melange, v);
      pont.etat = 'ouvert'; store.set('pontAuto', true); signaler();
      return;
    }
    if (!noeud) return;
    const d = new Int16Array(e.data); const n = pont.voies; // les témoins d'abord (le tampon part ensuite au processeur)
    for (let v = 0; v < n; v++) { let pic = 0; for (let i = v; i < d.length; i += n * 8) pic = Math.max(pic, Math.abs(d[i])); pont.niveaux[v] = Math.max(pic / 32768, pont.niveaux[v] * 0.9); }
    if (pont.niveaux.some((x) => x > 0.002)) pont.sonVu = performance.now(); // du vrai son arrive
    noeud.port.postMessage(e.data, [e.data]);
  };
  ws.onerror = () => { if (moi !== ws) return; pont.erreur = silencieux ? '' : 'introuvable'; };
  ws.onclose = () => { if (moi !== ws) return; ws = null; fermerNoeuds(); const etait = pont.etat === 'ouvert'; pont.etat = 'ferme'; pont.voies = 0; signaler();
    if (etait && store.get('pontAuto', false) && essai < 20) { essai++; setTimeout(() => brancher({ silencieux: true }), 3000); } };
}
// La version du pont attendue par l'app : un pont plus vieux est signalé (il faut relancer le nouveau lanceur).
export const PONT_VERSION = '1.55';
export const pontAJour = () => { const a = (pont.version || '0').split('.').map(Number), b = PONT_VERSION.split('.').map(Number); return a[0] > b[0] || (a[0] === b[0] && (a[1] || 0) >= b[1]); };
// Demander au pont un autre appareil (une autre entrée de l'ordinateur).
export function choisirAppareil(i) { try { ws?.send(JSON.stringify({ t: 'appareil', i: +i })); } catch { /* fermé */ } }
// Depuis combien de secondes le pont n'envoie que du silence.
export const silencePont = () => (pont.etat === 'ouvert' ? (performance.now() - pont.sonVu) / 1000 : 0);
// Débrancher le pont (on ne le cherchera plus tout seul).
export function debrancher() { store.set('pontAuto', false); essai = 99; const w = ws; ws = null; try { w?.close(); } catch { /* déjà fermé */ } fermerNoeuds(); pont.etat = 'ferme'; pont.voies = 0; signaler(); essai = 0; }
function fermerNoeuds() { voiesSrc.forEach((g) => { try { g.disconnect(); } catch { /* rien */ } }); voiesSrc.clear(); try { noeud?.disconnect(); split?.disconnect(); melange?.disconnect(); } catch { /* rien */ } noeud = split = melange = null; }
// Une voie du pont, comme une source audio (pour le filet).
export function sourceVoie(v) {
  if (!split || v >= pont.voies) return null;
  if (!voiesSrc.has(v)) { const g = audio().createGain(); split.connect(g, v); voiesSrc.set(v, g); }
  return voiesSrc.get(v);
}
// Toutes les voies mélangées (pour Telidon et les témoins).
export const sortiePont = () => melange;
// Au démarrage : si le pont a déjà servi sur cet appareil, on le cherche une fois, sans rien dire.
export const parLePont = typeof location !== 'undefined' && location.hostname === '127.0.0.1' && location.port === String(PORT + 1);
// L'adresse de Diapason servi par le pont (même ordinateur : rien ne bloque), qui ramène dans cet espace, à ce nom.
export const lienParLePont = (id, me, page = 'materiel') => `http://127.0.0.1:${PORT + 1}/#/rejoindre/${id || ''}/${page}/${encodeURIComponent(me || '')}`;
if (typeof window !== 'undefined' && (parLePont || store.get('pontAuto', false))) setTimeout(() => brancher({ silencieux: !parLePont }), 1500);
