// 🎸 Vers GarageBand : les notes que FLIP joue (le beat, l'orchestre de la cathédrale, la mélodie et les accords de
// Mots sur la grille) partent aussi, en MIDI, vers une sortie choisie. Sur Mac, la sortie est le câble virtuel
// « IAC » (Configuration audio et MIDI) : GarageBand l'entend comme un clavier et joue avec ses propres instruments.
// Chaque source a son canal (pour Logic ou un autre logiciel qui les sépare) ; GarageBand, lui, joue tout sur la piste choisie.
import { audio } from './audio.js';
import { store, toast } from './ui.js';

export const SOURCES_GB = [
  ['melodie', 'La mélodie de Mots sur la grille', 0],
  ['accords', 'Les accords de Mots sur la grille', 1],
  ['beat', 'Le beat : accords et mélodie', 3],
  ['basse', 'Le beat : la basse', 2],
  ['batterie', 'Le beat : la batterie', 9],
  ['orchestre', 'L’orchestre de la cathédrale', 4],
];
const CANAL = Object.fromEntries(SOURCES_GB.map(([k, , c]) => [k, c]));
const etat = { on: store.get('gbOn', false), acces: null, sortie: null, sources: new Set(store.get('gbSources', SOURCES_GB.map(([k]) => k))) };
export const gbEtat = () => ({ on: etat.on, sortie: etat.sortie, sources: new Set(etat.sources) });
const ecoutes = new Set();
export const surGB = (fn) => { ecoutes.add(fn); return () => ecoutes.delete(fn); };
const dire = () => ecoutes.forEach((f) => f(gbEtat()));
const estIAC = (o) => /IAC|Gestionnaire|Driver|Bus 1/i.test(o.name || '');

// Les sorties MIDI du Mac (le câble IAC, un synthé USB…). Demande la permission au besoin.
export async function sortiesGB() {
  if (!navigator.requestMIDIAccess) return null;
  try { etat.acces ||= await navigator.requestMIDIAccess(); } catch { return []; }
  return [...etat.acces.outputs.values()];
}
async function retrouverSortie() {
  const L = await sortiesGB(); if (!L) return null;
  const id = store.get('gbSortie', '');
  etat.sortie = L.find((o) => o.id === id) || L.find(estIAC) || null;
  if (etat.sortie) store.set('gbSortie', etat.sortie.id);
  return etat.sortie;
}
export async function choisirSortieGB(id) { const L = (await sortiesGB()) || []; etat.sortie = L.find((o) => o.id === id) || null; store.set('gbSortie', etat.sortie?.id || ''); dire(); }
export function sourceGB(k, on) { if (on) etat.sources.add(k); else etat.sources.delete(k); store.set('gbSources', [...etat.sources]); dire(); }

export async function relierGB(on = !etat.on) {
  if (on && !navigator.requestMIDIAccess) { toast('Safari ne parle pas MIDI : ouvre FLIP dans Chrome sur ton Mac pour le relier à GarageBand.'); return false; }
  if (on && !(await retrouverSortie())) { toast('Je ne trouve pas le câble IAC. Fais l’étape 1 (Configuration audio et MIDI), puis réessaie.'); etat.on = false; store.set('gbOn', false); dire(); return false; }
  if (!on) toutCouperGB();
  etat.on = on; store.set('gbOn', on); dire();
  if (on) toast(`🎸 Relié : FLIP joue aussi dans « ${etat.sortie.name} ».`);
  return true;
}

// Une note : `when` en temps audio (comme les sons de l'app), convertie en temps MIDI.
export function gbNote(source, midi, { when = 0, dur = 0.3, vel = 0.8 } = {}) {
  if (!etat.on || !etat.sortie || !etat.sources.has(source)) return;
  const c = audio(); const ts = performance.now() + Math.max(0, (when || c.currentTime) - c.currentTime) * 1000;
  const ch = CANAL[source] ?? 0; const m = Math.max(0, Math.min(127, Math.round(midi))); const v = Math.max(1, Math.min(127, Math.round(vel * 127)));
  try { etat.sortie.send([0x90 | ch, m, v], ts); etat.sortie.send([0x80 | ch, m, 0], ts + Math.max(0.03, dur) * 1000); } catch { /* sortie débranchée */ }
}
export function toutCouperGB() {
  if (!etat.sortie) return;
  for (let ch = 0; ch < 16; ch++) { try { etat.sortie.send([0xb0 | ch, 123, 0]); etat.sortie.send([0xb0 | ch, 64, 0]); } catch { /* */ } }
}
// La note test : un petit arpège de Do, pour entendre que GarageBand répond.
export function noteTestGB() {
  if (!etat.sortie) { toast('Choisis d’abord la sortie (le câble IAC).'); return; }
  const ts = performance.now();
  [60, 64, 67, 72].forEach((m, i) => { try { etat.sortie.send([0x90, m, 100], ts + i * 180); etat.sortie.send([0x80, m, 0], ts + i * 180 + 400); } catch { /* */ } });
}
// La batterie en General MIDI : ce que GarageBand (piste « Drummer » ou kit) comprend.
export const GM_DRUM = { kick: 36, snare: 38, hat: 42, clap: 39 };

export function installerGB() {
  addEventListener('diapason:stop', toutCouperGB);
  if (etat.on && navigator.requestMIDIAccess) retrouverSortie().then((s) => { if (!s) { etat.on = false; store.set('gbOn', false); } dire(); });
}
