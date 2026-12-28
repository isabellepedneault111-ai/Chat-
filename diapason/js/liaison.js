// Jouer dans les enceintes de Frog : tout le son de FLIP sur un appareil (le kit, le séquenceur, le clavier, l'orchestre,
// et la voix si on veut) part en direct vers le FLIP ouvert sur un autre appareil, qui le joue sur la sortie choisie
// (la Xone:4D, par exemple). C'est du son, pas des notes : tout ce que l'app joue suit, sans rien adapter.
// · Le transport : WebRTC (le son va d'un appareil à l'autre, sans passer par notre serveur), Opus stéréo, faible délai.
// · La mise en relation : par l'espace du duo (une entrée cachée « liaison-offre », puis « liaison-reponse »).
// · Le délai : très faible dans la même pièce (même wifi) ; à distance, celui d'Internet (on le mesure et on l'affiche).
// La liaison vit en dehors des pages : on peut changer d'écran, le son continue. Une pastille en bas le rappelle.
import { audio, out } from './audio.js';
import { espace, saveEntry, onEspace, garderVif } from './espace.js';

const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
export const liaison = { role: null, etat: 'off', delai: null, voix: false, besoinToucher: false };
const ecouteurs = new Set();
export const onLiaison = (fn) => { ecouteurs.add(fn); return () => ecouteurs.delete(fn); };
const emit = () => { ecouteurs.forEach((f) => { try { f(liaison); } catch { /* */ } }); pastille(); };
let pc = null; let canal = null; let offJeu = null; let dest = null; let micStream = null; let micNode = null; let offEsp = null; let vif = 0; let mesure = 0; let elSon = null;

const attendreIce = (p) => new Promise((ok) => { if (p.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 2500); p.addEventListener('icegatheringstatechange', () => { if (p.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
// Opus en stéréo, 128 kb/s, avec correction d'erreurs : de la musique, pas un appel téléphonique.
const opusMusique = (sdp) => sdp.replace(/a=fmtp:(\d+) (.*useinbandfec=1.*)/, (m, pt, p) => `a=fmtp:${pt} ${p};stereo=1;sprop-stereo=1;maxaveragebitrate=128000;cbr=0`);

// 🎹 Le canal des notes (1.74) : en plus du son, les deux appareils s'envoient ce que jouent leurs claviers (et les
// mots du générateur quantique). Les notes de l'autre arrivent ici comme un événement « diapason:autre ».
function brancherCanal(c) {
  canal = c;
  c.onmessage = (e) => { try { const m = JSON.parse(e.data); dispatchEvent(new CustomEvent('diapason:autre', { detail: m })); } catch { /* message abîmé */ } };
  c.onopen = () => { import('./materiel.js').then(({ onNotes }) => { offJeu?.(); offJeu = onNotes((k, note, vel, on) => { if (on) envoyerAutre({ t: 'note', n: note, v: vel }); }); }); };
  c.onclose = () => { offJeu?.(); offJeu = null; };
}
export const canalOuvert = () => canal?.readyState === 'open';
export function envoyerAutre(m) { if (canal?.readyState === 'open') { try { canal.send(JSON.stringify({ ...m, de: espace.me })); } catch { /* */ } } }

export function arreterLiaison() {
  clearInterval(vif); clearInterval(mesure); offEsp?.(); offEsp = null; offJeu?.(); offJeu = null; try { canal?.close(); } catch { /* */ } canal = null;
  try { pc?.close(); } catch { /* */ } pc = null;
  try { out().disconnect(dest); } catch { /* */ } try { micNode?.disconnect(); } catch { /* */ } micStream?.getTracks().forEach((t) => t.stop());
  if (elSon) { elSon.pause(); elSon.srcObject = null; elSon = null; }
  dest = null; micStream = null; micNode = null;
  Object.assign(liaison, { role: null, etat: 'off', delai: null, besoinToucher: false }); emit();
}
function suivreEtat() {
  pc.addEventListener('connectionstatechange', () => {
    const s = pc?.connectionState; if (!s) return;
    if (s === 'connected') { liaison.etat = 'branche'; mesurer(); } else if (s === 'failed') liaison.etat = 'rate'; else if (s === 'disconnected') liaison.etat = 'coupe';
    emit();
  });
}
// Le délai réseau, mesuré (aller-retour / 2), pour dire franchement si on peut jouer serré.
function mesurer() {
  clearInterval(mesure);
  mesure = setInterval(async () => { if (!pc) return; try { const st = await pc.getStats(); st.forEach((r) => { if (r.type === 'candidate-pair' && r.state === 'succeeded' && r.nominated && r.currentRoundTripTime != null) { liaison.delai = Math.round(r.currentRoundTripTime * 500); } }); emit(); } catch { /* */ } }, 2000);
}

// Sur l'appareil qui joue (le cellulaire de Zaza) : envoie le son de FLIP, et la voix si demandé.
export async function envoyer({ voix = false } = {}) {
  arreterLiaison(); if (!espace.connected) throw new Error('Il faut être dans votre espace (Se relier) pour trouver l’autre appareil.');
  const c = audio(); try { await c.resume(); } catch { /* */ }
  dest = c.createMediaStreamDestination(); dest.channelCount = 2; out().connect(dest);
  if (voix) { micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); micNode = c.createMediaStreamSource(micStream); micNode.connect(dest); }
  pc = new RTCPeerConnection({ iceServers: ICE }); suivreEtat();
  dest.stream.getAudioTracks().forEach((t) => pc.addTrack(t, dest.stream));
  brancherCanal(pc.createDataChannel('notes', { ordered: false, maxRetransmits: 0 }));
  const offre = await pc.createOffer(); await pc.setLocalDescription({ type: 'offer', sdp: opusMusique(offre.sdp) }); await attendreIce(pc);
  const id = Date.now(); Object.assign(liaison, { role: 'envoi', etat: 'attend', voix, id }); emit();
  await saveEntry({ id: 'liaison-offre', type: 'liaison', title: 'liaison', body: '', data: { sdp: pc.localDescription.sdp, de: espace.me, id } }, { force: true });
  const reponse = async () => {
    const r = espace.entries.find((e) => e.id === 'liaison-reponse');
    if (pc && r?.data?.pour === id && pc.signalingState === 'have-local-offer') { try { await pc.setRemoteDescription({ type: 'answer', sdp: r.data.sdp }); liaison.chez = r.data.de; emit(); } catch { liaison.etat = 'rate'; emit(); } }
  };
  offEsp = onEspace((t) => { if (t === 'entries') reponse(); }); garderVif(); vif = setInterval(garderVif, 30000); reponse();
}

// Sur l'appareil branché aux enceintes (l'ordi de Frog) : attend le son, le joue sur la sortie choisie.
export async function recevoir({ sortie = '' } = {}) {
  arreterLiaison(); if (!espace.connected) throw new Error('Il faut être dans votre espace (Se relier) pour trouver l’autre appareil.');
  Object.assign(liaison, { role: 'reception', etat: 'attend', sortie }); emit();
  let vu = null;
  const traiter = async () => {
    const o = espace.entries.find((e) => e.id === 'liaison-offre'); const d = o?.data;
    if (!d?.sdp || d.de === espace.me || vu === d.id || Date.now() - d.id > 15 * 60000) return; vu = d.id;
    try { pc?.close(); } catch { /* */ }
    pc = new RTCPeerConnection({ iceServers: ICE }); suivreEtat();
    pc.addEventListener('datachannel', (e) => brancherCanal(e.channel));
    pc.addEventListener('track', (e) => {
      try { e.receiver.playoutDelayHint = 0; e.receiver.jitterBufferTarget = 0; } catch { /* selon le navigateur */ }
      if (!elSon) { elSon = new Audio(); elSon.autoplay = true; }
      elSon.srcObject = e.streams[0]; if (liaison.sortie && elSon.setSinkId) elSon.setSinkId(liaison.sortie).catch(() => {});
      elSon.play().then(() => { liaison.besoinToucher = false; emit(); }).catch(() => { liaison.besoinToucher = true; emit(); });
    });
    await pc.setRemoteDescription({ type: 'offer', sdp: d.sdp }); const rep = await pc.createAnswer(); await pc.setLocalDescription({ type: 'answer', sdp: opusMusique(rep.sdp) }); await attendreIce(pc);
    liaison.de = d.de; emit();
    await saveEntry({ id: 'liaison-reponse', type: 'liaison', title: 'liaison', body: '', data: { sdp: pc.localDescription.sdp, pour: d.id, de: espace.me } }, { force: true });
  };
  offEsp = onEspace((t) => { if (t === 'entries') traiter(); }); garderVif(); vif = setInterval(garderVif, 30000); traiter();
}
// Un navigateur peut bloquer le son tant qu'on n'a pas touché la page : ce toucher le relance.
export function toucherPourEntendre() { elSon?.play().then(() => { liaison.besoinToucher = false; emit(); }).catch(() => {}); }
export async function changerSortie(id) { liaison.sortie = id; if (elSon?.setSinkId) { try { await elSon.setSinkId(id); } catch { /* */ } } emit(); }

// La pastille, en bas, sur toutes les pages, tant que la liaison vit.
function pastille() {
  let p = document.querySelector('.liaison-pastille');
  if (!liaison.role) { p?.remove(); return; }
  if (!p) { p = document.createElement('div'); p.className = 'liaison-pastille'; p.setAttribute('role', 'status'); document.body.append(p); p.addEventListener('click', (e) => { const a = e.target.closest('[data-li]')?.dataset.li; if (a === 'stop') arreterLiaison(); if (a === 'son') toucherPourEntendre(); if (a === 'voir') location.hash = '#/materiel'; }); }
  const qui = liaison.role === 'envoi' ? (liaison.chez ? `chez ${liaison.chez}` : 'vers l’autre appareil') : `de ${liaison.de || 'l’autre appareil'}`;
  const etat = liaison.etat === 'branche' ? `🔊 Branché ${qui}${liaison.delai != null ? ` · ${liaison.delai} ms` : ''}` : liaison.etat === 'attend' ? (liaison.role === 'envoi' ? '… j’attends l’autre appareil' : '… j’attends le son') : liaison.etat === 'rate' ? '⚠ La liaison n’a pas pris' : '… reconnexion';
  p.dataset.etat = liaison.etat;
  p.innerHTML = `<button class="li-etat" data-li="voir">${etat}</button>${liaison.besoinToucher ? '<button data-li="son">▶ Toucher pour entendre</button>' : ''}<button data-li="stop" aria-label="Couper la liaison">✕</button>`;
}
// Ce qui arrive vraiment (pour vérifier) : octets reçus et niveau du son entrant.
export async function mesureRecue() { if (!pc) return null; let o = null; try { (await pc.getStats()).forEach((r) => { if (r.type === 'inbound-rtp' && r.kind === 'audio') o = { octets: r.bytesReceived, niveau: r.audioLevel ?? null, energie: r.totalAudioEnergy ?? null }; }); } catch { /* */ } return o; }
