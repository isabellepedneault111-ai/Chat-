// 🥁 Le kit : huit pads de batterie. On les frappe au doigt, au clavier de l'ordi (A S D F / J K L ;), ou au clavier
// MIDI (pads General MIDI, ou n'importe quelle touche : huit touches de suite = les huit pads).
// Chaque frappe part aussi vers GarageBand si c'est relié, et prévient qui écoute (le pad s'allume, la grille enregistre).
import { audio, drums } from './audio.js';
import { gbNote } from './garageband.js';

// [son, nom, couleur, touche de l'ordi, note General MIDI, ligne de la grille du beat (ou null)]
export const PADS = [
  ['kick', 'Grosse caisse', '#d93a24', 'a', 36, 'k'],
  ['snare', 'Caisse claire', '#e8a317', 's', 38, 's'],
  ['hat', 'Charleston', '#2f7a55', 'd', 42, 'h'],
  ['ouvert', 'Charleston ouvert', '#3f9a72', 'f', 46, null],
  ['clap', 'Claps', '#a3307a', 'j', 39, 'c'],
  ['tomA', 'Tom aigu', '#2442c4', 'k', 50, null],
  ['tomG', 'Tom grave', '#5a3fc0', 'l', 45, null],
  ['cloche', 'Cloche', '#b86a00', ';', 56, null],
];
// Les notes General MIDI qu'envoient les pads d'un contrôleur (et leurs cousines) → le pad.
const GM = { 35: 0, 36: 0, 37: 4, 38: 1, 40: 1, 39: 4, 42: 2, 44: 2, 46: 3, 47: 5, 48: 5, 50: 5, 41: 6, 43: 6, 45: 6, 56: 7, 51: 7, 53: 7 };
export const padDeNote = (n) => (GM[n] ?? ((((n - 36) % 8) + 8) % 8));

const ecoutes = new Set();
export const surFrappe = (fn) => { ecoutes.add(fn); return () => ecoutes.delete(fn); };
export function frapper(i, vel = 0.9, when = 0) {
  const p = PADS[i]; if (!p) return;
  const c = audio(); if (c.state !== 'running') c.resume?.();
  const t = Math.max(when, c.currentTime);
  drums[p[0]](t, Math.max(0.1, Math.min(1.2, vel)));
  gbNote('batterie', p[4], { when: t, dur: 0.1, vel });
  ecoutes.forEach((f) => f(i, vel, t));
}
