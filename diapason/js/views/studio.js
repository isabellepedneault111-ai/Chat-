// Le studio : un beat, nos propres accords (durées libres, accord cliquable), le clavier en couleurs pour improviser, nos chansons, les prises et la scène.
import { audio, drums, pad, bass, mic, startMic, finalOut, pluck } from '../audio.js';
import { store, keyboard, toast, animate, autoCanvas, getProfile } from '../ui.js';
import { avantPrise, arreterMetronome, metroHTML } from '../metronome.js';
import { FR, mtof, chordIntervals, chordName, hash, rng, mod12, clamp, nameFR } from '../music.js';
import { midiSonActif, midiSon } from '../midi-son.js';
import { gbNote, GM_DRUM } from '../garageband.js';
import { PADS, frapper, surFrappe } from '../kit.js';
import { SONS as SONS_MIDI, choisirSon, midiSonInstr } from '../midi-son.js';
import { createListener, connectMIDI, chordLabel, estimateKey, suggestNext, diatonic, majorTonic } from '../instrument.js';
import { DRUM_PRESETS, PROGRESSIONS, DEFIS_IMPRO } from '../data.js';
import { clockStart, clockStep, clockStop } from '../console.js';
import { espace, audioURL, saveEntry, uploadImage, uploadAudio } from '../espace.js';
import { accord as accordPiano, prechargerSons } from '../sampler.js';
import { clavierDe } from '../doigte.js';
import { lampeHTML, brancherLampe } from '../lampe.js';
import { chansonTab } from '../chanson.js';
import { sonsPersoHTML, brancherSonsPerso } from '../sonsperso.js';
import { EXERCICES, MEMBERS } from '../duo.js';
import { sendSound } from './relais.js';
import { PIANO } from '../exercice.js';

const ROWS = [['k', 'Grosse caisse'], ['s', 'Caisse claire'], ['h', 'Charleston'], ['c', 'Claps']];
const parse = (p) => Object.fromEntries(ROWS.map(([r]) => [r, p[r].split('').map(Number)]));

// L'état du studio survit au changement de module (le beat continue de jouer).
const S = {
  grid: store.get('grid', parse(DRUM_PRESETS.Pop)),
  bpm: store.get('bpm', 92),
  key: store.get('key', 0),
  transpo: store.get('transpo', 0),
  prog: store.get('prog', 'pop'),
  playing: false,
  step: 0,
  nextTime: 0,
  timer: 0,
  queue: [],
  takes: [],
  recorder: null,
  variant: 0,
  // Scène : mélodie de la boucle (32 croches sur 4 mesures), mode solo/duo, clips filmés.
  melody: store.get('melody', []),
  mode: store.get('sceneMode', 'solo'),
  clips: [],
  custom: store.get('customProg', null), // la grille de Frog (ou de Zaza), faite à la main
  seance: store.get('seanceProg', null), // la grille d'une séance guidée, à part pour ne jamais écraser la nôtre
  cur: null,
  filming: false,
  loop: 0, // tours de boucle : le hasard et les défis d'impro avancent avec eux
  restart: false, // un autre style prend le relais au prochain temps
  padG: null,
  defis: store.get('defisImpro', false),
  onLoop: null,
  fond: null, // une boucle d'enregistrement venue de L'oreille, qui tourne sous le beat
};
// Ce qu'on choisit de voir sur le clavier : l'accord qui joue d'emblée ; le reste se coche au besoin.
const voir = () => new Set(store.get('kbVoir3', ['safe', 'maison']));
// Une couleur franche par demande (palette Okabe-Ito, distincte aussi pour les daltoniens).
const KCOUL = { safe: '#d55e00', scale: '#009e73', gamme: '#9a9a9a', jazz: '#0072b2', blue: '#a347c9' };
const save = () => { store.set('grid', S.grid); store.set('bpm', S.bpm); store.set('key', S.key); store.set('prog', S.prog); };
const saveMelody = () => store.set('melody', S.melody.map(({ slot, deg, who }) => ({ slot, deg, who })));
// 8 pastilles : la pentatonique de la tonalité, dans un registre confortable pour la voix.
const padMidis = () => {
  const base = 60 + S.key - (S.key >= 7 ? 12 : 0);
  return [0, 2, 4, 7, 9, 12, 14, 16].map((x) => base + x);
};
// Une petite mélodie-modèle (croche, pastille), pour voir et entendre avant de créer.
const DEMO_MELODY = [[0, 2], [2, 3], [3, 4], [4, 3], [6, 2], [8, 3], [10, 4], [11, 5], [12, 4], [14, 3], [16, 4], [18, 5], [19, 6], [20, 5], [22, 4], [24, 3], [26, 2], [27, 1], [28, 0]];
let onScene = null;
const progression = () => (S.prog === 'perso' && S.custom) || (S.prog === 'seance' && S.seance) || PROGRESSIONS.find((p) => p.id === S.prog) || PROGRESSIONS[0];
// « Le hasard » : quatre accords de la tonalité, retirés à chaque tour (toujours les mêmes pour un même tour).
const POOL = [[0, 'M'], [2, 'm7'], [4, 'm'], [5, 'maj7'], [7, 'M'], [9, 'm'], [0, 'add9'], [7, 'sus4'], [5, 'M'], [2, 'm']];
const hasardChords = (loop) => { const r = rng(hash(`hasard${loop}`)); return [[0, 'M'], ...[1, 2, 3].map(() => POOL[Math.floor(r() * POOL.length)])]; };
// Chaque accord dure un nombre de temps (4 par défaut = une mesure) : une grille peut avoir 2 à 8 accords de durées libres.
const accords = () => { const p = progression(); return p.hasard ? hasardChords(S.loop) : p.chords; };
const tempsDe = (c) => c[2] || 4;
const pasBoucle = () => Math.max(16, accords().reduce((a, c) => a + tempsDe(c), 0) * 4);
// L’accord qui sonne à un pas donné de la boucle (selon la grille et la durée de chaque accord).
function chordAtStep(step) {
  const l = accords(); const st = step % pasBoucle(); let deb = 0;
  for (let i = 0; i < l.length; i++) { const n = tempsDe(l[i]) * 4; if (st < deb + n) return { root: mod12(S.key + l[i][0]), qual: l[i][1], i, start: deb, len: n }; deb += n; }
  return { root: mod12(S.key + l[0][0]), qual: l[0][1], i: 0, start: 0, len: tempsDe(l[0]) * 4 };
}
const chordAt = (bar) => chordAtStep(bar * 16);

// Programme ce qui joue à un pas de la boucle (doubles-croches) : la batterie, la basse, l’accord, et l’horloge MIDI vers le matériel de Frog.
function scheduleStep(step, t) {
  const st = step % 16;
  const sixteenth = 60 / S.bpm / 4;
  clockStep(t, sixteenth); // horloge MIDI vers le matériel de Frog, si choisie
  ROWS.forEach(([r]) => { if (S.grid[r][st]) { const k = { k: 'kick', s: 'snare', h: 'hat', c: 'clap' }[r]; drums[k](t, st % 4 === 0 ? 1 : 0.8); gbNote('batterie', GM_DRUM[k], { when: t, dur: 0.1, vel: st % 4 === 0 ? 0.9 : 0.7 }); } });
  const ch = chordAtStep(step); const dans = (step % pasBoucle()) - ch.start;
  if (dans === 0) { S.padG = pad(chordIntervals(ch.qual).map((iv) => mtof(48 + ch.root + iv)), t, sixteenth * ch.len, 0.045); chordIntervals(ch.qual).forEach((iv) => gbNote('beat', 48 + ch.root + iv, { when: t, dur: sixteenth * ch.len * 0.97, vel: 0.55 })); }
  if (dans === 0 || (dans % 16 === 8 && ch.len - dans >= 4) || (dans % 16 === 11 && ch.len - dans >= 2)) { bass(mtof(36 + ch.root), t, sixteenth * (dans % 16 === 11 ? 2 : 3)); gbNote('basse', 36 + ch.root, { when: t, dur: sixteenth * (dans % 16 === 11 ? 2 : 3), vel: 0.8 }); }
  if (st % 2 === 0) {
    const slot = (step % 64) >> 1;
    const ms = padMidis();
    S.melody.forEach((n) => {
      if (n.slot !== slot) return;
      if (n.skip) { n.skip = false; return; }
      pluck(mtof(ms[n.deg]), { when: t, gain: 0.3, dur: sixteenth * 6 }); gbNote('beat', ms[n.deg], { when: t, dur: sixteenth * 6, vel: 0.75 });
    });
  }
}
// Le planificateur de la boucle : programme les pas un peu à l’avance pour un tempo parfaitement régulier.
function scheduler() {
  const c = audio();
  // Après une veille ou un onglet en arrière-plan, l'horloge audio a filé : on reprend au présent au lieu de rattraper
  // d'un coup des centaines de pas (ce qui saturait le son et figeait la page).
  if (S.nextTime < c.currentTime - 0.25) { S.queue.length = 0; S.nextTime = c.currentTime + 0.05; }
  while (S.nextTime < c.currentTime + 0.12) {
    // Relais : sur le prochain temps, l'accord qui sonnait s'efface et le nouveau style repart du début.
    if (S.restart && S.step % 4 === 0) {
      S.restart = false;
      S.step = 0;
      S.padG?.gain.cancelScheduledValues(S.nextTime);
      S.padG?.gain.setTargetAtTime(0.0001, S.nextTime, 0.04);
      S.onLoop?.();
    }
    scheduleStep(S.step, S.nextTime);
    S.queue.push({ step: S.step, time: S.nextTime });
    S.nextTime += 60 / S.bpm / 4;
    S.step = (S.step + 1) % (pasBoucle() * 4); // un multiple de la grille, pour que la mélodie (64 pas) retombe aussi
    if (S.step % pasBoucle() === 0) { S.loop++; S.onLoop?.(); }
  }
}
// Ce que fait chaque onglet de Jouer, en une ligne (sous la barre d'onglets).
const SENS_ONGLETS = {
  beat: 'Grille : la batterie et les accords qui tournent. ▶ en haut lance, ■ arrête.',
  chanson: 'Nos chansons : une chanson entière, ses parties et leurs accords, et les idées du mur qui lui appartiennent.',
  voix: 'Mes prises : ce que ● Prise sur la boucle a enregistré ici, par-dessus la boucle. À réécouter, à garder au mur.',
  cover: 'Pochette : l’image de la chanson.',
  duo: 'Scène : ta boucle devient une image animée, à enregistrer en petit clip.',
  instrument: 'Mon instrument : ton clavier branché ; ce que tu joues devient des accords.',
};
// Lance la boucle.
function play() {
  if (S.playing) return;
  const c = audio();
  S.playing = true;
  S.step = 0;
  S.nextTime = c.currentTime + 0.08;
  clockStart(S.nextTime);
  lancerFond(S.nextTime);
  S.timer = setInterval(scheduler, 25);
  scheduler();
}
// Le fond : la boucle de l'enregistrement tourne sous le beat, au tempo du studio (si on change le tempo,
// elle accélère ou ralentit avec, comme une platine : sa hauteur bouge un peu aussi).
const vitesseFond = () => (S.fond ? (S.bpm / S.fond.bpm) * S.fond.rate : 1);
// Le fond ne tourne que sur la page Jouer : un beat lancé d'ailleurs (une séance, un exercice) ne fait pas surgir la chanson.
let surJouer = false;
function lancerFond(when) {
  const f = S.fond; if (!f || !surJouer) return; arreterFond(); const c = audio();
  const src = c.createBufferSource(); src.buffer = f.buf; src.loop = true; src.loopStart = f.a; src.loopEnd = f.b; src.playbackRate.value = vitesseFond();
  const g = c.createGain(); g.gain.value = f.vol; src.connect(g).connect(finalOut()); src.start(when, f.a); f.src = src; f.g = g;
}
function arreterFond() { const f = S.fond; if (!f?.src) return; try { f.src.stop(); } catch { /* déjà arrêtée */ } f.src.disconnect(); f.src = null; }
// Arrête la boucle (et l’horloge MIDI vers le matériel).
function stopPlay() {
  if (S.playing) clockStop(S.nextTime); // après la dernière impulsion déjà programmée
  S.playing = false;
  arreterFond();
  clearInterval(S.timer);
  S.queue = [];
  S.cur = null;
}

export default {
  id: 'studio',
  mount(el) {
    surJouer = true;
    const jammer = /^#\/jammer\b/.test(location.hash); // Jouer › 🥁 Jammer : la même page, ouverte sur le kit
    let tab = jammer ? 'kit' : (location.hash.match(/[?&]tab=(\w+)/) || [])[1] || store.get('studioTab', 'beat');
    if (!jammer && tab === 'kit') { tab = 'beat'; if (/tab=kit/.test(location.hash)) { location.replace('#/jammer'); return () => {}; } } // le kit a sa page : Jouer › 🥁 Jammer
    if (!location.hash.includes('tab=') && ['cover', 'duo'].includes(tab) && !store.get('studioPlus', false)) tab = 'beat';
    el.innerHTML = `
      <div class="mod-head">
        <div>
          <p class="eyebrow">Jouer</p>
          <h1>${jammer ? '🥁 Jammer' : 'Construire, jouer, improviser'}</h1>
          <p class="muted">${jammer ? 'Tape les pads (ou ton clavier MIDI) pendant que le beat tourne. Le tempo et les accords se changent juste en dessous.' : 'Un beat, des accords qui changent sans couper, des défis d’impro, et une pochette faite de notre art.'}</p>
        </div>
      </div>
      <div class="panel transport">
        <button class="play-btn" data-act="play" aria-label="Lecture">▶</button>
        <label class="field"><span>Tempo</span><input type="range" min="50" max="200" data-in="bpm" aria-label="Tempo"><b class="mono bpm-out"></b></label>
        <button class="btn small tap" data-act="tap" title="Tape ce bouton au rythme de ta musique : le labo en déduit le tempo">Taper le tempo</button>
        <label class="field"><span>Tonalité</span><select data-in="key" aria-label="Tonalité">${FR.map((n, i) => `<option value="${i}">${n} majeur / ${FR[(i + 9) % 12]} mineur</option>`).join('')}</select></label>
        <div class="field transpo" title="Tous les accords montent ou descendent d’un demi-ton. Guitare avec un capo à la 4e frette : +4."><span>Transposer</span><div><button class="btn small" data-act="transpo" data-d="-1" aria-label="Un demi-ton plus bas">−</button><b class="mono transpo-v"></b><button class="btn small" data-act="transpo" data-d="1" aria-label="Un demi-ton plus haut">+</button></div></div>
        <label class="field"><span>Accords</span><select data-in="prog" aria-label="Progression d’accords"></select></label>
        ${lampeHTML()}
        <button class="rec-btn" data-act="rec" aria-label="Enregistrer une prise de voix sur la boucle" title="Ta voix (ou ton instrument) par-dessus la boucle, rangée dans Mes prises. Pour tout enregistrer d’un coup : ● Enregistrer, en haut.">● Prise sur la boucle</button>${metroHTML({ tempoFixe: S.bpm })}
        <button class="btn small st-plus-b" data-act="plusreglages" aria-expanded="false" data-bulle="Tape le tempo, transposer, la lampe, le métronome, la pochette et la scène.">Plus ▾</button>
      </div>
      <div class="fond-bar" hidden></div>
      <div class="chord-row"></div>
      <div class="panel grille-editeur" hidden></div>
      <div class="tabs" role="tablist">
        <button role="tab" data-tab="beat">Grille</button>
        <button role="tab" data-tab="chanson">Nos chansons</button>
        <button role="tab" data-tab="voix">Mes prises</button>
        <button role="tab" data-tab="cover">Pochette</button>
        <button role="tab" data-tab="duo">Scène</button>
        <button role="tab" data-tab="instrument">Mon instrument</button>
      </div>
      <div class="tab-body"></div>`;

    const q = (s) => el.querySelector(s);
    el.querySelectorAll('.tabs [data-tab]').forEach((b) => { b.dataset.bulle = SENS_ONGLETS[b.dataset.tab] || ''; });
    if (store.get('studioPlus', false)) { q('.transport')?.classList.add('plus-ouvert'); const b = q('[data-act=plusreglages]'); if (b) { b.textContent = 'Moins ▴'; b.setAttribute('aria-expanded', 'true'); } }
    let kb = null;
    let disposeTab = () => {};

    q('[data-in=bpm]').value = S.bpm;
    q('[data-in=key]').value = S.key;
    // Remplit la liste des grilles d’accords (mes accords, ceux de la séance, puis les grilles toutes faites).
    function refreshProgSelect() {
      const all = [...(S.custom ? [S.custom] : []), ...(S.seance ? [S.seance] : []), ...PROGRESSIONS];
      q('[data-in=prog]').innerHTML = all.map((p) => `<option value="${p.id}">${p.name} · ${p.roman}</option>`).join('');
      q('[data-in=prog]').value = S.prog;
      q('[data-in=key]').value = S.key;
    }
    refreshProgSelect();
    const syncTop = () => {
      q('.bpm-out').textContent = S.bpm; { const m = q('.metro-t'); if (m) m.textContent = `${S.bpm} BPM`; }
      { const t = S.transpo || 0; q('.transpo-v').textContent = t > 0 ? `+${t}` : `${t}`; q('.transpo').classList.toggle('actif', !!t); }
      q('[data-act=play]').textContent = S.playing ? '■' : '▶';
      q('[data-act=play]').classList.toggle('on', S.playing);
      q('[data-act=rec]').classList.toggle('on', !!S.recorder);
      { const fb = q('.fond-bar'); fb.hidden = !S.fond; if (S.fond) { if (S.fond.src) S.fond.src.playbackRate.value = vitesseFond();
        fb.innerHTML = `<span class="fond-t">Sous le beat : <b>${esc(S.fond.nom)}</b> <small>${S.fond.mes} mesure${S.fond.mes > 1 ? 's' : ''} · ${S.playing ? 'elle tourne' : '▶ pour l’entendre'}</small></span>
          <label class="fond-vol">Volume <input type="range" min="0" max="1" step="0.05" value="${S.fond.vol}" data-fond-vol></label>
          <button class="btn small" data-act="fond-off" aria-label="Retirer la boucle du fond">✕ Retirer</button>`; } }
      const marques = progression().marques || []; const popOuvert = q('.ch-pop');
      q('.chord-row').innerHTML = accords().map((c, i) => `<div class="chord ${marques[i] ? 'ch-debut' : ''}" data-i="${i}"><small>${marques[i] ? `<b class="ch-marque">${esc(marques[i])}</b> · ` : ''}${tempsDe(c) === 4 ? '1 mesure' : tempsDe(c) === 8 ? '2 mesures' : `${tempsDe(c)} temps`}</small><b>${chordName(mod12(S.key + c[0]), c[1])}</b>${clavierDe(mod12(S.key + c[0]), c[1], { compact: true })}</div>`).join('')
        + `<button class="btn small chord-edit" data-act="editer">✎ Mes propres accords</button><span class="titre-info chord-info" tabindex="0" role="img" aria-label="Touche un accord pour le changer." data-bulle="Touche un accord pour le changer. ${esc(progression().note || '')}">ⓘ</span>
        <div class="defi-row"><button class="chip ${S.defis ? 'active' : ''}" data-act="defis">${S.defis ? 'Défis d’impro ✓' : 'Défis d’impro'}</button>${S.defis ? `<p class="defi">${DEFIS_IMPRO[Math.floor(S.loop / 2) % DEFIS_IMPRO.length]}<small>un nouveau défi tous les deux tours</small></p>` : ''}</div>`;
      q('.chord-row').classList.toggle('long', accords().length > 12);
      if (popOuvert) q('.chord-row').appendChild(popOuvert);
    };

    el.addEventListener('input', (e) => {
      const k = e.target.dataset.in;
      if (e.target.matches('[data-fond-vol]') && S.fond) { S.fond.vol = +e.target.value; if (S.fond.g) S.fond.g.gain.value = S.fond.vol; return; }
      if (k === 'bpm') { S.bpm = +e.target.value; save(); syncTop(); if (S.fond?.src) S.fond.src.playbackRate.value = vitesseFond(); }
    });
    el.addEventListener('change', (e) => {
      const k = e.target.dataset.in;
      if (k === 'key') {
        S.key = +e.target.value; S.transpo = 0; store.set('transpo', 0); save(); relay(); syncTop(); renderTab();
        // La maison s'allume : la tonique et son accord, deux secondes, et on les entend.
        requestAnimationFrame(() => { if (!kb) return; const tri = [0, 4, 7].map((x) => mod12(S.key + x)); kb.keys.forEach((kk, m) => { kk.classList.toggle('k-flash', tri.includes(mod12(m))); kk.classList.toggle('k-flash-t', mod12(m) === mod12(S.key)); }); setTimeout(() => kb?.keys.forEach((kk) => kk.classList.remove('k-flash', 'k-flash-t')), 2200); prechargerSons(['piano']); accordPiano('piano', [0, 4, 7].map((x) => 60 + ((S.key + x) % 12) - (S.key > 6 ? 12 : 0)), { dur: 1.2, vel: 0.5 }); toast(`${FR[S.key]} majeur : la maison est ${FR[S.key]}, l’accord maison ${[0, 4, 7].map((x) => FR[mod12(S.key + x)]).join('-')}.`); });
      }
      if (k === 'prog') { S.prog = e.target.value; save(); relay(); syncTop(); renderTab(); }
    });

    // « ● REC » : enregistre la voix au micro par-dessus la boucle, puis garde la prise.
    async function toggleRec() {
      if (S.recorder) { S.recorder.stop(); return; }
      if (!(await startMic())) return;
      const c = audio();
      const dest = c.createMediaStreamDestination();
      finalOut().connect(dest);
      const mg = c.createGain();
      mic.source.connect(mg).connect(dest);
      const chunks = [];
      const r = new MediaRecorder(dest.stream);
      // En parallèle, le micro seul (sans le beat ni la boucle) : c'est lui que L'oreille mesure.
      const dSeule = c.createMediaStreamDestination(); mic.source.connect(dSeule); const bSeule = []; const rSeule = new MediaRecorder(dSeule.stream);
      rSeule.ondataavailable = (e) => e.data.size && bSeule.push(e.data); const seule = new Promise((ok) => { rSeule.onstop = () => { try { mic.source.disconnect(dSeule); } catch { /* déjà */ } ok(new Blob(bSeule, { type: rSeule.mimeType || 'audio/webm' })); }; });
      r.addEventListener('stop', () => rSeule.state !== 'inactive' && rSeule.stop());
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        const type = r.mimeType || 'audio/webm';
        const blob = new Blob(chunks, { type });
        const ext = type.includes('ogg') ? 'ogg' : type.includes('mp4') ? 'm4a' : 'webm';
        S.takes.unshift({ blob, seule, fond: S.fond?.nom, url: URL.createObjectURL(blob), ext, at: new Date(), bpm: S.bpm, chords: [0, 1, 2, 3].map((b) => { const ch = chordAt(b); return chordName(ch.root, ch.qual); }).join(' – ') });
        arreterMetronome();
        try { finalOut().disconnect(dest); } catch { /* déjà déconnecté */ }
        mg.disconnect();
        S.recorder = null;
        // Si c'est la prise qui a lancé la boucle, elle l'arrête avec elle : rien ne continue de jouer tout seul.
        if (S.recLance) { stopPlay(); S.recLance = false; }
        syncTop();
        // La prise s'affiche tout de suite, ici même : pas besoin d'aller la chercher ailleurs.
        tab = 'voix'; store.set('studioTab', tab); renderTab();
        q('.tabs').scrollIntoView({ behavior: 'smooth', block: 'start' });
        toast('Prise enregistrée : elle est juste ici, dans « Mes prises ».');
      };
      S.recorder = r;
      // Le métronome (s'il est allumé) : un décompte d'une mesure au tempo de Jouer, puis la boucle et la prise partent ensemble.
      await avantPrise(S.bpm);
      S.recLance = !S.playing;
      if (!S.playing) play();
      r.start(); rSeule.start();
      syncTop();
      toast('● Enregistrement… Mets des écouteurs pour éviter l’écho.');
    }

    el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]');
      if (t) { tab = t.dataset.tab; store.set('studioTab', tab); renderTab(); return; }
      const saut = e.target.closest('[data-saut]')?.dataset.saut;
      if (saut) { tab = saut; store.set('studioTab', tab); renderTab(); q('.tabs').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'fond-off') { arreterFond(); S.fond = null; syncTop(); return; }
      if (act === 'play') { S.playing ? stopPlay() : play(); syncTop(); onScene?.(); }
      if (act === 'rec') toggleRec();
      if (act === 'plusreglages') { const t = q('.transport'); const o = !t.classList.contains('plus-ouvert'); t.classList.toggle('plus-ouvert', o); store.set('studioPlus', o); const b = e.target.closest('[data-act]'); b.setAttribute('aria-expanded', String(o)); b.textContent = o ? 'Moins ▴' : 'Plus ▾'; return; }
      if (act === 'defis') { S.defis = !S.defis; store.set('defisImpro', S.defis); syncTop(); }
      if (act === 'tap') taper();
      // Transposer : toute la grille d'un demi-ton (la tonalité suit) ; le compteur garde le décalage, comme un capo.
      if (act === 'transpo') { const d = +e.target.closest('[data-act]').dataset.d; S.key = mod12(S.key + d); S.transpo = Math.max(-11, Math.min(11, (S.transpo || 0) + d)); store.set('transpo', S.transpo); q('[data-in=key]').value = S.key; save(); relay(); syncTop(); renderTab(); }
      const cb = e.target.closest('.chord-row .chord[data-i]'); if (cb) { ouvrirAccord(+cb.dataset.i, cb); return; }
      if (!e.target.closest('.ch-pop')) q('.ch-pop')?.remove();
      if (act === 'editer') { const box = q('.grille-editeur'); if (!box.hidden) { box.hidden = true; return; } ed = depuisGrille(); rendreEditeur(); box.hidden = false; box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    });
    // Changer de style pendant que ça joue : pas de silence, pas de superposition. Le nouveau prend le relais sur le temps.
    function relay() { if (S.playing) S.restart = true; }
    S.onLoop = () => requestAnimationFrame(() => el.isConnected && syncTop());

    // ---------- Mes propres accords ----------
    // Chaque accord : sa note, sa couleur, sa durée en temps. Tout change en direct, même pendant que ça joue.
    const TYPES = [['M', 'majeur'], ['m', 'mineur'], ['7', '7 (tension qui veut avancer)'], ['maj7', 'maj7 (rêveur)'], ['m7', 'm7 (doux)'], ['sus2', 'sus2 (ouvert)'], ['sus4', 'sus4 (suspendu)'], ['add9', 'add9 (lumineux)'], ['m9', 'm9 (feutré)'], ['dim', 'dim (tendu, sombre)'], ['5', '5 (puissant, sans tierce)']];
    const DUREES = [[1, '1 temps'], [2, '2 temps'], [3, '3 temps'], [4, '1 mesure'], [6, '1 mesure ½'], [8, '2 mesures']];
    let ed = null;
    const depuisGrille = () => accords().map((c) => ({ r: mod12(S.key + c[0]), q: c[1], b: tempsDe(c) }));
    // Applique la grille faite dans l’éditeur « Mes propres accords » : elle devient la boucle, en direct.
    function appliquer() {
      S.custom = { id: 'perso', name: 'Mes accords', roman: ed.map((c) => chordName(c.r, c.q)).join(' – '), chords: ed.map((c) => [mod12(c.r - S.key), c.q, c.b]), note: 'Ta grille à toi : change une note, une couleur ou une durée, ça s’entend au prochain accord.' };
      store.set('customProg', S.custom); S.prog = 'perso'; save(); refreshProgSelect(); relay(); syncTop(); safeBar = -1;
    }
    // Dessine l’éditeur « Mes propres accords » : chaque accord, sa qualité, sa durée, et ▶ pour l’entendre seul.
    function rendreEditeur() {
      const box = q('.grille-editeur');
      box.innerHTML = `
        <div class="panel-head"><h2>Mes propres accords</h2><span class="muted small">Choisis chaque accord et combien de temps il dure. ▶ pour l’entendre seul. Tout s’applique en direct.</span></div>
        <ol class="ge-liste">${ed.map((c, i) => `<li data-i="${i}">
          <select data-ge="r" aria-label="Note de l’accord ${i + 1}">${FR.map((n, k) => `<option value="${k}" ${k === c.r ? 'selected' : ''}>${n}</option>`).join('')}</select>
          <select data-ge="q" aria-label="Couleur de l’accord ${i + 1}">${TYPES.map(([v, l]) => `<option value="${v}" ${v === c.q ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <select data-ge="b" aria-label="Durée de l’accord ${i + 1}">${DUREES.map(([v, l]) => `<option value="${v}" ${v === c.b ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <b class="ge-nom">${chordName(c.r, c.q)}</b><span class="ge-ka">${clavierDe(c.r, c.q, { titre: chordName(c.r, c.q) })}</span>
          <button class="icon-btn tiny" data-ge="ecoute" aria-label="Écouter">▶</button>
          ${ed.length > 1 ? '<button class="icon-btn tiny" data-ge="moins" aria-label="Retirer">✕</button>' : ''}
        </li>`).join('')}</ol>
        <div class="ec-row">${ed.length < 8 ? '<button class="btn small" data-ge="plus">+ Ajouter un accord</button>' : ''}<button class="btn small" data-ge="fermer">C’est bon</button>
        <span class="muted small">La grille fait ${ed.reduce((a, c) => a + c.b, 0)} temps. Elle reste dans « Accords » sous le nom « Mes accords », et dans les séances.</span></div>`;
    }
    q('.grille-editeur').addEventListener('change', (e) => {
      const li = e.target.closest('[data-i]'); const k = e.target.dataset.ge; if (!li || !k) return;
      const c = ed[+li.dataset.i]; c[k] = k === 'q' ? e.target.value : +e.target.value;
      appliquer(); rendreEditeur();
    });
    q('.grille-editeur').addEventListener('click', (e) => {
      const k = e.target.closest('[data-ge]')?.dataset.ge; if (!k || e.target.tagName === 'SELECT') return;
      const li = e.target.closest('[data-i]');
      if (k === 'ecoute') { const c = ed[+li.dataset.i]; prechargerSons(['piano']); accordPiano('piano', chordIntervals(c.q).map((iv) => 52 + ((c.r + 8) % 12) + iv), { dur: 1.4, vel: 0.6 }); return; }
      if (k === 'moins') { ed.splice(+li.dataset.i, 1); appliquer(); rendreEditeur(); }
      if (k === 'plus') { const d = ed[ed.length - 1]; ed.push({ r: mod12(d.r + 5), q: 'M', b: 4 }); appliquer(); rendreEditeur(); }
      if (k === 'fermer') q('.grille-editeur').hidden = true;
    });
    // Cliquer sur un accord de la rangée : on le change sur place (note, couleur, durée), sans ouvrir l'éditeur complet.
    function ouvrirAccord(i, ancre) {
      q('.ch-pop')?.remove();
      ed = depuisGrille(); const c = ed[i]; if (!c) return;
      const pop = document.createElement('div'); pop.className = 'ch-pop panel';
      const rendre = () => { const x = ed[i]; pop.innerHTML = `<p class="ch-pop-t">Accord ${i + 1} : <b>${chordName(x.r, x.q)}</b></p>
        <div class="ch-pop-ka">${clavierDe(x.r, x.q, { titre: chordName(x.r, x.q) })}</div>
        <div class="ch-pop-row"><select data-cp="r" aria-label="Note">${FR.map((n, k) => `<option value="${k}" ${k === x.r ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <select data-cp="q" aria-label="Couleur">${TYPES.map(([v, l]) => `<option value="${v}" ${v === x.q ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select data-cp="b" aria-label="Durée">${DUREES.map(([v, l]) => `<option value="${v}" ${v === x.b ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="ch-pop-row"><button class="btn small" data-cp="ecoute">▶ Écouter</button><button class="btn small" data-cp="apres">+ Un accord après</button>${ed.length > 1 ? '<button class="btn small" data-cp="retirer">Retirer</button>' : ''}<button class="btn small primary" data-cp="ok">OK</button></div>`; };
      rendre();
      const r = ancre.getBoundingClientRect(); const rr = q('.chord-row').getBoundingClientRect();
      pop.style.left = `${Math.max(0, Math.min(r.left - rr.left, rr.width - 300))}px`; pop.style.top = `${r.bottom - rr.top + 6}px`;
      q('.chord-row').appendChild(pop); pop.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      pop.addEventListener('change', (e) => { const k = e.target.dataset.cp; ed[i][k] = k === 'q' ? e.target.value : +e.target.value; appliquer(); rendre(); q('.chord-row').appendChild(pop); });
      pop.addEventListener('click', (e) => {
        e.stopPropagation(); const k = e.target.closest('[data-cp]')?.dataset.cp; if (!k || e.target.tagName === 'SELECT') return;
        if (k === 'ecoute') { const x = ed[i]; prechargerSons(['piano']); accordPiano('piano', chordIntervals(x.q).map((iv) => 52 + ((x.r + 8) % 12) + iv), { dur: 1.3, vel: 0.6 }); return; }
        if (k === 'apres') { ed.splice(i + 1, 0, { r: mod12(ed[i].r + 5), q: 'M', b: 4 }); appliquer(); }
        if (k === 'retirer') { ed.splice(i, 1); appliquer(); }
        pop.remove();
      });
    }
    // Taper le tempo : la moyenne des derniers intervalles entre les touches.
    const taps = [];
    // Le tap tempo : on tape le temps trois fois ou plus, et le tempo se règle sur l’écart moyen entre les tapes.
    function taper() {
      const t = performance.now(); if (taps.length && t - taps[taps.length - 1] > 2000) taps.length = 0;
      taps.push(t); if (taps.length > 6) taps.shift();
      if (taps.length >= 3) { const iv = (taps[taps.length - 1] - taps[0]) / (taps.length - 1); S.bpm = Math.max(50, Math.min(200, Math.round(60000 / iv))); q('[data-in=bpm]').value = S.bpm; save(); syncTop(); }
      q('[data-act=tap]').textContent = taps.length < 3 ? `Encore ${3 - taps.length}…` : `${S.bpm} BPM ✓`;
    }

    // ---------- Onglets ----------
    function renderTab() {
      disposeTab();
      disposeTab = () => {};
      kb?.dispose();
      kb = null;
      el.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab));

      const body = q('.tab-body');
      if (tab === 'beat') beatTab(body);
      if (tab === 'chanson') chansonTab(body, {
        // Une partie ou toute la chanson devient la grille du studio, et ça part avec le beat.
        jouer(acc, nom, marques) {
          S.custom = { id: 'perso', name: nom, roman: acc.map(([r, q]) => chordName(r, q)).join(' – '), chords: acc.map(([r, q, b]) => [mod12(r - S.key), q, b]), marques, note: `${nom} : la chanson tourne en boucle avec le beat.` };
          store.set('customProg', S.custom); S.prog = 'perso'; save(); refreshProgSelect(); relay(); safeBar = -1;
          if (!S.playing) play(); syncTop();
          q('.chord-row').scrollIntoView({ behavior: 'smooth', block: 'center' });
        },
        actuels: () => accords().map((c) => [mod12(S.key + c[0]), c[1], tempsDe(c)]),
        enCours: () => S.playing,
        arreter() { stopPlay(); syncTop(); },
        tempo: () => S.bpm,
      });
      if (tab === 'voix') voixTab(body);
      if (tab === 'cover') coverTab(body);
      if (tab === 'duo') duoTab(body);
      if (tab === 'instrument') instrumentTab(body);
      if (tab === 'kit') kitTab(body);
    }

    // 🥁 Mon kit · jammer : huit pads (doigt, clavier de l'ordi, clavier MIDI), le beat qui tourne, et ce qui sonne
    // bien en ce moment. « ● Dans la grille » : la grosse caisse, la caisse claire, le charleston et les claps frappés
    // pendant que ça tourne s'écrivent dans la grille, au pas le plus proche.
    function kitTab(body) {
      const PENTA = [0, 2, 4, 7, 9];
      body.innerHTML = `
        <div class="panel kit">
          <div class="kit-tete"><button class="btn primary" data-kit="play">${S.playing ? '■ Arrêter le beat' : '▶ Lancer le beat'}</button>
            <label class="check"><input type="checkbox" data-kit="rec" ${store.get('kitRec', false) ? 'checked' : ''}> ● Dans la grille</label>
            <span class="kit-now mono" aria-live="off"></span></div>
          <div class="kit-pads" role="group" aria-label="Les pads du kit">${PADS.map(([, nom, c, t], i) => `<button type="button" class="kit-pad" data-pad-k="${i}" style="--c:${c}"><b>${nom}</b><kbd>${t.toUpperCase()}</kbd></button>`).join('')}</div>
          <p class="muted small">Tape les pads, ou les touches <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> <kbd>F</kbd> · <kbd>J</kbd> <kbd>K</kbd> <kbd>L</kbd> <kbd>;</kbd> de l’ordi. Le tempo et les accords sont ceux du beat (en haut).</p>
        </div>
        <div class="panel kit-jam">
          <h3>🎹 Jammer avec mon clavier MIDI</h3>
          <p class="row"><label class="field"><span>Mon clavier joue</span><select data-kit="son">${SONS_MIDI.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
            <button class="btn" data-kit="midi">🎹 Brancher mon clavier</button></p>
          <p class="kit-sur"></p>
          <p class="muted small">Les notes sûres : avec elles, impossible de sonner faux sur ce beat. Les notes de l’accord du moment sonnent encore plus « posées ».</p>
        </div>`;
      const sel = body.querySelector('[data-kit=son]'); sel.value = midiSonInstr();
      const allume = (i) => { const b = body.querySelector(`[data-pad-k="${i}"]`); if (!b) return; b.classList.add('frappe'); setTimeout(() => b.classList.remove('frappe'), 110); };
      const ecrire = (i, t) => {
        const ligne = PADS[i][5]; if (!ligne || !S.playing || !body.querySelector('[data-kit=rec]')?.checked) return;
        const seize = 60 / S.bpm / 4; const st = ((Math.round(S.step - (S.nextTime - t) / seize) % 16) + 16) % 16;
        if (!S.grid[ligne][st]) { S.grid[ligne][st] = 1; save(); } // sans relancer la boucle : on continue de jammer
      };
      const off = surFrappe((i, v, t) => { allume(i); ecrire(i, t); });
      const touche = (e) => { if (!body.isConnected || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, [contenteditable="true"]')) return; const i = PADS.findIndex((p) => p[3] === e.key.toLowerCase()); if (i >= 0) { e.preventDefault(); frapper(i, 0.9); } };
      addEventListener('keydown', touche);
      body.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-pad-k]'); if (b) { e.preventDefault(); frapper(+b.dataset.padK, 0.95); } });
      body.addEventListener('click', async (e) => {
        const a = e.target.closest('[data-kit]')?.dataset.kit; if (!a || a === 'son' || a === 'rec') return;
        if (a === 'play') { if (S.playing) stopPlay(); else play(); syncTop(); e.target.textContent = S.playing ? '■ Arrêter le beat' : '▶ Lancer le beat'; }
        if (a === 'midi') { const m = await import('../midi-son.js'); await m.midiSon(true); }
      });
      body.addEventListener('change', async (e) => {
        if (e.target.matches('[data-kit=rec]')) store.set('kitRec', e.target.checked);
        if (e.target.matches('[data-kit=son]')) { choisirSon(e.target.value); const m = await import('../midi-son.js'); if (!m.midiSonActif()) await m.midiSon(true); }
      });
      const nom = (r) => FR[mod12(r)];
      const sur = body.querySelector('.kit-sur'); const now = body.querySelector('.kit-now'); let avant = '';
      const tic = setInterval(() => {
        const ch = chordAtStep(S.playing ? Math.max(0, S.step - 2) : 0); const tons = chordIntervals(ch.qual).map((iv) => mod12(ch.root + iv));
        const txt = `<b>Notes sûres :</b> ${PENTA.map((x) => mod12(S.key + x)).map((r) => `<span class="kit-n ${tons.includes(r) ? 'acc' : ''}">${nom(r)}</span>`).join(' ')} <span class="muted">· en ce moment : <b>${chordName(ch.root, ch.qual)}</b></span>`;
        if (txt !== avant) { sur.innerHTML = txt; avant = txt; }
        now.textContent = S.playing ? `${S.bpm} BPM · ${chordName(ch.root, ch.qual)}` : `${S.bpm} BPM`;
      }, 120);
      disposeTab = () => { off(); removeEventListener('keydown', touche); clearInterval(tic); };
    }

    // L’onglet Beat : le séquenceur de batterie, pas par pas.
    function beatTab(body) {
      body.innerHTML = `
        <div class="panel">
          <div class="panel-head"><h2>Séquenceur</h2>
            <label class="drum-style"><span>Style</span><select data-drum-sel aria-label="Style de batterie"><option value="">choisir…</option>${Object.keys(DRUM_PRESETS).map((n) => `<option>${n}</option>`).join('')}</select></label></div>
          <div class="seq">${ROWS.map(([r, label]) => `
            <div class="seq-row"><span class="seq-label">${label}</span>
              <div class="seq-cells">${S.grid[r].map((v, i) => `<button class="cell ${v ? 'on' : ''} ${i % 4 === 0 ? 'beat' : ''}" data-cell="${r}:${i}" aria-label="${label}, pas ${i + 1}" aria-pressed="${!!v}"></button>`).join('')}</div>
            </div>`).join('')}</div>
        </div>
        <details class="panel sp-studio"><summary><h2>Nos sons de batterie <span class="titre-info" tabindex="0" role="img" aria-label="Remplace un son par le tien" data-bulle="Remplace un son par le tien : enregistré au micro ou un fichier.">ⓘ</span></h2></summary><div class="sp-host">${sonsPersoHTML()}</div></details>
        <div class="panel">
          <div class="panel-head"><h2>Où improviser <span class="titre-info" tabindex="0" role="img" aria-label="Les couleurs suivent l’accord qui joue" data-bulle="Les couleurs suivent l’accord qui joue : joue les touches colorées, ça sonne toujours.">ⓘ</span></h2></div>
          <div class="kb-host"></div>
          <details class="kb-plus"><summary>Choisir les couleurs à voir</summary><p class="muted small kb-aide">D’emblée, seulement l’accord qui joue. Coche ce que tu veux ajouter : chaque demande a sa couleur.</p>
          <ul class="kb-legende">${[['safe', 'L’accord qui joue', 'ça sonne à 100 %, toujours. Idéal pour finir une phrase.'], ['scale', 'La pentatonique', 'sûr aussi, impossible de « fausser ». Parfait pour improviser.'], ['gamme', 'Le reste de la gamme', 'bien en passant, moins pour s’y arrêter.'], ['jazz', 'Couleurs jazz', 'la 9e, la 6te, la 7e de l’accord : une note rêveuse, à poser exprès.'], ['blue', 'Notes blues (hors sentier)', 'un frottement voulu, qui « pleure ». Glisse vers une note voisine juste après.'], ['maison', 'La tonique', 'la note « maison » de la tonalité (le point) : on y revient pour conclure.']].map(([k, t, d]) => `<li><label><input type="checkbox" data-voir="${k}" ${voir().has(k) ? 'checked' : ''}><i class="lg-${k}"></i><b>${t}</b> : ${d}</label></li>`).join('')}</ul></details>
        </div>`;
      kb = keyboard(body.querySelector('.kb-host'), { from: 48, to: 76 });
      safeBar = -1; paintSafe(0); // un clavier neuf (nouvelle tonalité, retour sur l’onglet) : on le repeint
      body.addEventListener('change', (e) => { const v = e.target.dataset.voir; if (!v) return; const set = voir(); if (e.target.checked) set.add(v); else set.delete(v); store.set('kbVoir3', [...set]); safeBar = -1; paintSafe(S.cur ? chordAtStep(S.cur.step).i : 0); });
      const hote = body.querySelector('.sp-host'); brancherSonsPerso(hote, () => { hote.innerHTML = sonsPersoHTML(); });
      body.addEventListener('click', (e) => {
        const c = e.target.closest('[data-cell]');
        if (c) {
          const [r, i] = c.dataset.cell.split(':');
          S.grid[r][+i] = S.grid[r][+i] ? 0 : 1;
          c.classList.toggle('on');
          c.setAttribute('aria-pressed', !!S.grid[r][+i]);
          if (S.grid[r][+i]) drums[{ k: 'kick', s: 'snare', h: 'hat', c: 'clap' }[r]](audio().currentTime);
          save();
        }
      });
      body.addEventListener('change', (e) => { const v = e.target.matches?.('[data-drum-sel]') && e.target.value; if (v) { S.grid = parse(DRUM_PRESETS[v]); save(); relay(); renderTab(); } });
    }

    let safeBar = -1;
    // Les couleurs du clavier, de la plus sûre à la plus audacieuse : l'accord qui joue, la pentatonique,
    // le reste de la gamme (notes de passage), les couleurs jazz de l'accord (9e, 6te, 7e) et les notes blues du ton.
    function paintSafe(i) {
      if (!kb || i === safeBar) return;
      safeBar = i;
      const l = accords(); const c = l[i % l.length]; const ch = { root: mod12(S.key + c[0]), qual: c[1] };
      const tones = new Set(chordIntervals(ch.qual).map((iv) => mod12(ch.root + iv)));
      const pent = new Set([0, 2, 4, 7, 9].map((x) => mod12(S.key + x)));
      const gamme = new Set([0, 2, 4, 5, 7, 9, 11].map((x) => mod12(S.key + x)));
      const jazz = new Set([2, 9, ch.qual.startsWith('m') ? 10 : 11].map((x) => mod12(ch.root + x)));
      const blues = new Set([3, 6, 10].map((x) => mod12(S.key + x)));
      kb.keys.forEach((k, m) => {
        const n = mod12(m); const vu = voir();
        // Une touche peut répondre à plusieurs demandes : elle porte alors toutes leurs couleurs, en bandes côte à côte.
        const coul = [[tones, 'safe'], [pent, 'scale'], [gamme, 'gamme'], [jazz, 'jazz'], [blues, 'blue']].filter(([e, v]) => e.has(n) && vu.has(v)).map(([, v]) => KCOUL[v]);
        const bandes = coul.length ? `linear-gradient(90deg, ${coul.map((c, j) => `${c} ${(j * 100) / coul.length}% ${((j + 1) * 100) / coul.length}%`).join(', ')})` : '';
        // La touche garde sa couleur de piano ; une pastille au bas dit ce qu'elle offre (en bandes si plusieurs demandes).
        k.style.background = ''; k.style.setProperty('--marque', bandes || 'transparent');
        k.classList.toggle('k-teinte', !!bandes);
        k.classList.toggle('k-maison', n === mod12(S.key) && vu.has('maison'));
      });
    }

    // L’onglet des prises de voix : enregistrer sur la boucle, réécouter, garder.
    function voixTab(body) {
      body.innerHTML = `
        <div class="panel">
          <div class="panel-head"><h2>Mes prises</h2><span class="muted">Clique ● Prise sur la boucle : le beat démarre, ta voix est mixée par-dessus.</span></div>
          ${S.takes.length ? `<ul class="takes">${S.takes.map((t, i) => `
            <li><div><b>Prise ${S.takes.length - i}</b><span class="muted mono">${t.at.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })} · ${t.bpm} BPM · ${t.chords}</span></div>
              <audio controls src="${t.url}"></audio>
              ${espace.connected ? (t.gardee ? `<span class="muted small">${t.gardee === 'relais' ? `Lancée à ${esc(autre())} ✓` : 'Au mur ✓'}</span>` : `<button class="btn small primary" data-garder="${i}">Garder au mur</button><button class="btn small" data-lancer="${i}">⇄ Lancer à ${esc(autre())}</button>`) : ''}
              <button class="btn small" data-oreille="${i}" data-bulle="L’oreille mesure ta voix seule (sans le beat) : tes notes en or, celles à travailler en rouge.">→ L’oreille : mes notes</button>
              <a class="btn small" href="${t.url}" download="diapason-prise-${S.takes.length - i}.${t.ext}">↓ Télécharger</a></li>`).join('')}</ul>`
            : '<p class="muted empty">Aucune prise pour l’instant. Clique ● Prise sur la boucle : le beat démarre, ta voix ou ton instrument passe par-dessus.</p>'}
          <p class="muted small">« Lancer à ${esc(autre())} » : la prise va au mur ET dans Nos échanges, où ${esc(autre())} peut répondre par-dessus. Une prise gardée part au mur comme idée brute : l’autre l’entend, elle peut monter jusqu’au set, et elle compte dans votre plan. Les autres disparaissent en fermant la page.</p>
          <div class="tip-box"><b>Le réflexe de studio</b><p>Après chaque prise : réécoute, nomme <em>une seule</em> chose à améliorer, et refais-la. C’est exactement comme ça que travaillent les pros.</p></div>
        </div>`;
    }

    // Garder une prise : elle devient une idée du mur, partagée, avec ses accords et son tempo.
    document.addEventListener('click', async function garderPrise(e) {
      if (!el.isConnected) { document.removeEventListener('click', garderPrise); return; }
      const or = e.target.closest('[data-oreille]');
      if (or) { const t = S.takes[+or.dataset.oreille]; if (!t) return; or.disabled = true;
        t.seule.then((blob) => { window.__flipOreille = { blob, nom: `Ma voix · prise ${S.takes.length - +or.dataset.oreille}${t.fond ? ` sur ${t.fond}` : ''}` }; location.hash = '#/oreille'; }); return; }
      const l = e.target.closest('[data-lancer]');
      if (l && el.contains(l)) {
        // Ce que je fais seule peut partir à l'autre d'un geste : c'est ça, le relais (pas une autre page à apprendre).
        const t = S.takes[+l.dataset.lancer]; if (!t || t.gardee) return;
        l.disabled = true; l.textContent = 'J’envoie…';
        try { await sendSound(t.blob, { title: `Prise · ${t.chords}` }); t.gardee = 'relais'; toast(`Lancée : ${autre()} la voit dans Nos échanges et peut répondre par-dessus.`); if (tab === 'voix') renderTab(); } catch (err) { l.disabled = false; l.textContent = `⇄ Lancer à ${autre()}`; toast(err.message); }
        return;
      }
      const b = e.target.closest('[data-garder]'); if (!b || !el.contains(b)) return;
      const t = S.takes[+b.dataset.garder]; if (!t || t.gardee) return;
      b.disabled = true; b.textContent = 'J’envoie…';
      try {
        const a = await uploadAudio(t.blob);
        await saveEntry({ type: 'audio', title: `Prise · ${t.chords}`, audio: a, data: { stage: 0, prise: true, bpm: t.bpm, accords: t.chords } });
        t.gardee = true; toast('La prise est au mur, comme idée brute.'); if (tab === 'voix') renderTab();
      } catch (err) { b.disabled = false; b.textContent = 'Garder au mur'; toast(err.message); }
    });
    // L’onglet Pochette : une couverture générée (titre, artiste, ambiance), qu’on peut partir d’une image du mur.
    function coverTab(body) {
      const c = store.get('cover', { title: '', artist: '', mood: 'Encre et or' });
      // Venue du mur : une image (et peut-être un son ou des mots) à transformer en pochette.
      const hp = new URLSearchParams(location.hash.split('?')[1] || '');
      const byId = (id) => espace.entries?.find((e) => e.id === id);
      if (hp.get('img')) {
        c.img = hp.get('img');
        const avec = byId(hp.get('avec'));
        c.son = avec?.audio ? avec.id : '';
        if (avec?.title) c.title = avec.title.slice(0, 40);
        c.mix = c.mix ?? 0.5;
      }
      const images = espace.connected ? espace.entries.filter((e) => e.image && !e.data?.corbeille) : [];
      const sons = espace.connected ? espace.entries.filter((e) => e.audio && !e.audio.type?.startsWith('video')) : [];
      body.innerHTML = `
        <div class="cover-grid">
          <div class="panel">
            <h2>Pochette</h2>
            <p class="muted">Votre art en fond, votre son gravé par-dessus, ou une image calculée à partir de vos accords. Rien n’est envoyé ailleurs.</p>
            <label class="field col"><span>Titre</span><input class="input" data-c="title" maxlength="40" placeholder="Ex. : Forever more" value="${esc(c.title || '')}"></label>
            <label class="field col"><span>Artiste</span><input class="input" data-c="artist" maxlength="40" placeholder="FLIP" value="${esc(c.artist || '')}"></label>
            ${espace.connected ? `
            <div class="cov-art">
              <span class="cov-lbl">Notre art en fond</span>
              <div class="cov-thumbs">
                <button class="cov-none ${c.img ? '' : 'on'}" data-pick="">Aucune</button>
                ${images.map((e) => `<button class="cov-thumb ${c.img === e.id ? 'on' : ''}" data-pick="${esc(e.id)}" title="${esc(e.title)}"><span data-img="${esc(e.id)}"></span></button>`).join('')}
              </div>
              ${images.length ? '' : '<p class="muted small">Ajoute une photo, un dessin ou une toile au mur : elle apparaîtra ici.</p>'}
              <label class="field col"><span>Gravé par-dessus</span><select data-c="son"><option value="">Nos accords (dessin calculé)</option>${sons.map((e) => `<option value="${esc(e.id)}" ${c.son === e.id ? 'selected' : ''}>Le son : ${esc(e.title || 'sans titre')} (${esc(e.author)})</option>`).join('')}</select></label>
              <label class="field col"><span>Le son par-dessus l’image</span><input type="range" min="0" max="1" step="0.01" data-c="mix" value="${c.mix ?? 0.5}"></label>
            </div>` : ''}
            <label class="field col"><span>Couleurs</span><select data-c="mood">${Object.keys(PALETTES).map((m) => `<option ${m === c.mood ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
            <div class="row">
              <button class="btn" data-cv="remix">Autre style</button>
              <button class="btn primary" data-cv="dl">↓ Télécharger (PNG)</button>
              ${espace.connected ? '<button class="btn" data-cv="mur">Au mur</button>' : ''}
            </div>
            <div class="tip-box"><b>Question</b><p>Que dit ta pochette de ta musique avant même qu’on l’écoute? Montre-la à quelqu’un sans lui faire écouter : quel style imagine-t-il?</p></div>
          </div>
          <div class="panel cover-wrap"><canvas class="cover" width="1080" height="1080" aria-label="Pochette"></canvas></div>
        </div>`;
      body.querySelectorAll('[data-img]').forEach(async (sp) => { const e = byId(sp.dataset.img); if (e) sp.style.backgroundImage = `url("${await audioURL(e.image)}")`; });
      const cv = body.querySelector('.cover');
      const art = { img: null, imgId: '', peaks: null, sonId: '' };
      // Charge l'image et le son choisis une seule fois ; le son devient 720 crêtes (son vrai visage).
      async function loadArt(v) {
        if (v.img !== art.imgId) {
          art.imgId = v.img; art.img = null;
          const e = byId(v.img);
          if (e?.image) { const im = new Image(); im.src = await audioURL(e.image); await im.decode().catch(() => {}); if (art.imgId === v.img) art.img = im; }
        }
        if (v.son !== art.sonId) {
          art.sonId = v.son; art.peaks = null;
          const e = byId(v.son);
          if (e?.audio) {
            try {
              const buf = await audio().decodeAudioData(await (await fetch(await audioURL(e.audio))).arrayBuffer());
              const ch = buf.getChannelData(0); const n = 720; const step = Math.floor(ch.length / n); const pk = new Float32Array(n);
              for (let i = 0; i < n; i++) { let m = 0; for (let j = i * step; j < (i + 1) * step; j += 16) m = Math.max(m, Math.abs(ch[j])); pk[i] = m; }
              const top = Math.max(...pk) || 1; pk.forEach((x, i) => { pk[i] = x / top; });
              if (art.sonId === v.son) art.peaks = pk;
            } catch { toast('Ce son ne se laisse pas dessiner.'); }
          }
        }
      }
      const val = () => ({
        title: body.querySelector('[data-c=title]').value,
        artist: body.querySelector('[data-c=artist]').value,
        mood: body.querySelector('[data-c=mood]').value,
        img: body.querySelector('.cov-thumbs .on')?.dataset.pick || '',
        son: body.querySelector('[data-c=son]')?.value || '',
        mix: +(body.querySelector('[data-c=mix]')?.value ?? 0.5),
      });
      const credit = (v) => { const a = byId(v.img); const b = byId(v.son); return [a && `image : ${a.author}`, b && `son : ${b.author}`].filter(Boolean).join(' · '); };
      const draw = async () => {
        const v = val();
        store.set('cover', v);
        await loadArt(v);
        drawCover(cv, v, { img: art.img, peaks: art.peaks, mix: v.mix, credit: credit(v) });
      };
      let t = 0;
      body.addEventListener('input', () => { clearTimeout(t); t = setTimeout(draw, 120); });
      body.addEventListener('change', (e) => { if (e.target.dataset.c === 'son') draw(); });
      body.addEventListener('click', async (e) => {
        const pk = e.target.closest('[data-pick]');
        if (pk) { body.querySelectorAll('[data-pick]').forEach((x) => x.classList.toggle('on', x === pk)); draw(); return; }
        const a = e.target.closest('[data-cv]')?.dataset.cv;
        if (a === 'remix') { S.variant++; draw(); }
        if (a === 'dl') {
          cv.toBlob((b) => {
            const a2 = document.createElement('a');
            a2.href = URL.createObjectURL(b);
            a2.download = `pochette-${(body.querySelector('[data-c=title]').value || 'flip').toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.png`;
            a2.click();
          });
        }
        if (a === 'mur') {
          const btn = e.target.closest('[data-cv]'); btn.disabled = true;
          try {
            const v = val();
            const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.9));
            const image = await uploadImage(blob);
            await saveEntry({ type: 'image', title: `Pochette · ${v.title || 'sans titre'}`, image, data: { stage: 1, pochette: true, rencontre: [v.img, v.son].filter(Boolean).length === 2 ? [v.img, v.son] : undefined } });
            toast('La pochette est sur le mur.');
          } catch (err) { toast(err.message); }
          btn.disabled = false;
        }
      });
      document.fonts.load('900 80px "Literata"').finally(draw);
    }

    // ---------- Mon instrument : Diapason écoute, reconnaît, propose ----------
    function instrumentTab(body) {
      body.innerHTML = `
        <div class="inst-grid">
          <div class="panel inst-screen screen">
            <div class="inst-now"><small class="mono">accord entendu</small><b class="inst-chord">—</b><span class="inst-ka"></span><span class="inst-key mono">tonalité : à l’écoute…</span></div>
            <div class="chroma" aria-hidden="true">${FR.map((n) => `<div><i></i><span>${n}</span></div>`).join('')}</div>
            <ol class="inst-timeline" aria-label="Accords joués"></ol>
          </div>
          <div class="inst-side">
            <div class="panel">
              <p class="tape">Brancher</p>
              <label class="field col"><span>Entrée audio (micro, interface, guitare)</span><select data-i="device"><option value="">Micro par défaut</option></select></label>
              <div class="row">
                <button class="btn primary" data-i="listen">● Écouter mon instrument</button>
                <button class="btn" data-i="midi">Clavier MIDI</button>
              </div>
              <p class="muted small inst-status">Joue des accords tenus, un à la fois. Guitare, piano, ukulélé : tout ce qui fait des accords.</p><p class="small"><a href="#/oreille">🎹 Au clavier MIDI, L’oreille montre plus : la tonalité, la gamme et le fil de tes accords →</a></p>
            </div>
            <div class="panel inst-ideas">
              <p class="tape">Pistes</p>
              <div class="ideas-body"><p class="muted small">Les suggestions apparaissent dès que le labo reconnaît quelques accords.</p></div>
            </div>
          </div>
        </div>
        <section class="panel coin-piano">
          <div class="panel-head"><h2>Le coin piano</h2><span class="muted small">Apprendre et créer, toujours au service de la voix</span></div>
          <div class="cp-grid">${PIANO.map((id) => `<button class="cp-card" data-exo="${id}"><b>${EXERCICES[id].nom}</b><small>${EXERCICES[id].duree} min · ${EXERCICES[id].src}</small><span>▶ Le faire</span></button>`).join('')}</div>
        </section>`;
      body.querySelector('.coin-piano').addEventListener('click', (e) => { const b = e.target.closest('[data-exo]'); if (b) import('../exercice.js').then((m) => m.faireExercice(b.dataset.exo)); });
      let listener = null;
      let midi = null;
      const timeline = [];
      const sel = body.querySelector('[data-i=device]');
      navigator.mediaDevices?.enumerateDevices?.().then((ds) => {
        ds.filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default').forEach((d, i) => {
          sel.insertAdjacentHTML('beforeend', `<option value="${d.deviceId}">${esc(d.label || `Entrée ${i + 1}`)}</option>`);
        });
      });
      const bars = [...body.querySelectorAll('.chroma i')];
      const showChroma = (c) => { const mx = Math.max(...c) || 1; bars.forEach((b, i) => { b.style.transform = `scaleY(${(c[i] / mx).toFixed(3)})`; }); };

      // Quand l’instrument écouté joue un accord : l’affiche, dessine son clavier, et l’ajoute à la ligne du temps.
      function onChord(ch) {
        body.querySelector('.inst-chord').textContent = chordLabel(ch); body.querySelector('.inst-ka').innerHTML = clavierDe(ch.root, ch.qual, { titre: chordLabel(ch) });
        if (!timeline.length || chordLabel(timeline.at(-1)) !== chordLabel(ch)) timeline.push(ch);
        if (timeline.length > 16) timeline.shift();
        body.querySelector('.inst-timeline').innerHTML = timeline.map((c, i) => `<li class="${i === timeline.length - 1 ? 'now' : ''}">${chordLabel(c)}</li>`).join('');
        renderIdeas();
      }
      // Devine la tonalité de ce qui a été joué (à partir des notes entendues).
      function sessionKey() {
        const ses = listener?.state.session || timeline.reduce((acc, c) => { chordIntervals(c.qual).forEach((iv) => { acc[mod12(c.root + iv)] += 1; }); acc[c.root] += 0.5; return acc; }, new Array(12).fill(0));
        return estimateKey(ses);
      }
      // Propose des idées à partir de la tonalité devinée : des accords qui iraient bien ensuite.
      function renderIdeas() {
        if (timeline.length < 2) return;
        const key = sessionKey();
        body.querySelector('.inst-key').textContent = `tonalité : ${FR[key.tonic]} ${key.mode}`;
        const last = timeline.at(-1);
        const next = suggestNext(key, last).filter(Boolean);
        const dia = diatonic(key);
        const prof = getProfile();
        const tones = chordIntervals(last.qual).map((iv) => mod12(last.root + iv));
        const loop = [];
        for (let i = timeline.length - 1; i >= 0 && loop.length < 4; i--) if (!loop.some((c) => chordLabel(c) === chordLabel(timeline[i]))) loop.unshift(timeline[i]);
        body.querySelector('.ideas-body').innerHTML = `
          <h4>Après ${chordLabel(last)}, essaie…</h4>
          <div class="chips-w">${next.map((c) => `<button class="word-chip" data-chord="${c.root}:${c.qual}">${chordLabel(c)} <small>${c.roman}</small></button>`).join('')}</div>
          <div class="inst-choix" aria-live="polite"></div>
          <h4>Les accords de ta tonalité</h4>
          <div class="chips-w">${dia.map((c) => `<button class="word-chip" data-chord="${c.root}:${c.qual}">${chordLabel(c)} <small>${c.roman}</small></button>`).join('')}</div>
          <h4>Pour chanter dessus</h4>
          <p class="small">Notes sûres sur ${chordLabel(last)} : <b>${tones.map((t) => FR[t]).join(', ')}</b>. ${prof ? `Dans ta zone (${nameFR(prof.low)}–${nameFR(prof.high)}), vise ${FR[tones[1] ?? tones[0]]} : ton duo peut prendre ${FR[tones[2] ?? tones[0]]}, une tierce au-dessus.` : 'En duo : l’un chante la 1<sup>re</sup> note, l’autre la 2<sup>e</sup>. Vous voilà en harmonie.'}</p>
          <p class="small">Ligne de basse : ${timeline.slice(-4).map((c) => FR[c.root]).join(' → ')}</p>
          ${loop.length >= 2 ? `<button class="btn primary" data-i="send">Envoyer ${loop.map(chordLabel).join(' – ')} au Studio</button>` : ''}`;
        body._loop = loop;
        body._key = key;
      }

      body.addEventListener('click', async (e) => {
        const ch = e.target.closest('[data-chord]');
        if (ch) {
          const [root, qual] = ch.dataset.chord.split(':');
          const box = body.querySelector('.inst-choix'); if (box) box.innerHTML = `<b>${esc(ch.firstChild.textContent.trim())}</b>${clavierDe(+root, qual, { titre: ch.firstChild.textContent.trim() })}`;
          body.querySelectorAll('[data-chord]').forEach((b) => b.classList.toggle('on', b === ch));
          pad(chordIntervals(qual).map((iv) => mtof(48 + +root + iv)), audio().currentTime, 1.2, 0.06);
          return;
        }
        const a = e.target.closest('[data-i]')?.dataset.i;
        if (a === 'listen') {
          if (listener) { listener.stop(); listener = null; e.target.textContent = '● Écouter mon instrument'; return; }
          listener = createListener({ deviceId: sel.value, onFrame: (c) => showChroma(c), onChord });
          try {
            await listener.start();
            e.target.textContent = '■ Arrêter l’écoute';
            body.querySelector('.inst-status').textContent = 'À l’écoute. Laisse sonner chaque accord une seconde.';
          } catch { listener = null; toast('Accès au micro refusé.'); }
        }
        if (a === 'midi') {
          try {
            midi = await connectMIDI({
              onNote: (n, v, on) => { if (on && !midiSonActif()) pluck(mtof(n), { gain: 0.15 + v / 400 }); }, // 🎹 allumé : c'est lui qui fait le son (le vrai piano)
              onChord: (m, chroma) => { showChroma(chroma); onChord(m); },
            });
            midiSon(true, { silencieux: true });
            body.querySelector('.inst-status').textContent = midi.names.length ? `MIDI branché : ${midi.names.join(', ')}. Joue des accords!` : 'Aucun clavier MIDI détecté. Branche-le, puis réessaie.';
          } catch (err) { toast(err.message); }
        }
        if (a === 'send' && body._loop) {
          const key = body._key;
          const t = majorTonic(key);
          const chords = body._loop.map((c) => [mod12(c.root - t), c.qual]);
          while (chords.length < 4) chords.push(chords[chords.length % body._loop.length]);
          S.custom = { id: 'perso', name: 'Tes accords', roman: body._loop.map(chordLabel).join(' – '), chords: chords.slice(0, 4), note: 'Les accords que tu as joués, maintenant en boucle avec le beat.' };
          store.set('customProg', S.custom);
          S.key = t;
          S.prog = 'perso';
          save();
          refreshProgSelect();
          syncTop();
          tab = 'beat';
          store.set('studioTab', tab);
          renderTab();
          if (!S.playing) { play(); syncTop(); }
          toast('Tes accords tournent maintenant avec le beat. Ajoute ta voix!');
        }
      });
      disposeTab = () => { listener?.stop(); midi?.stop(); };
    }

    // ---------- Scène : concevoir, entendre, voir (solo ou duo) ----------
    function duoTab(body) {
      const names = store.get('duoNames', ['', '']);
      body.innerHTML = `
        <div class="scene-grid">
          <div class="panel scene-panel">
            <canvas class="scene" aria-label="Ta boucle de 4 mesures : chaque point est une note de ta mélodie"></canvas>
            <div class="scene-rec mono" hidden>● REC CLIP</div>
          </div>
          <div class="scene-side">
            <div class="panel">
              <div class="seg mode-seg" role="group" aria-label="Mode">
                <button class="chip" data-mode="solo">Solo</button>
                <button class="chip" data-mode="duo">Duo · question / réponse</button>
              </div>
              <div class="duo-names" hidden>
                <input class="input" data-p="0" placeholder="Zaza (question)" maxlength="16" aria-label="Qui pose la question" value="${esc(names[0])}">
                <input class="input" data-p="1" placeholder="Frog (réponse)" maxlength="16" aria-label="Qui répond" value="${esc(names[1])}">
                <button class="icon-btn" data-sc="swap" title="Échanger les rôles" aria-label="Échanger les rôles">⇄</button>
              </div>
              <p class="scene-how small"></p>
              <div class="pads" role="group" aria-label="Notes de ta mélodie (gamme pentatonique)"></div>
              <div class="row">
                <button class="btn primary" data-sc="play">▶ Lancer la boucle</button>
                <button class="btn" data-sc="undo" title="Annuler la dernière note">↶</button>
                <button class="btn" data-sc="clear" title="Tout effacer">Effacer</button>
                <button class="btn" data-sc="demo">Exemple</button>
              </div>
            </div>
            <div class="panel clip-panel">
              <div class="panel-head"><h2>Ton clip</h2><span class="muted small">2 tours de boucle, image + son</span></div>
              <button class="btn primary big clip-btn" data-sc="clip">● Tourner le clip</button>
              <ul class="clips"></ul>
              <p class="muted small">Le titre vient de l’onglet Pochette. Allume le micro et chante pendant le tournage : ta voix est dans le clip.</p>
            </div>
          </div>
        </div>
        <details class="panel scene-tips">
          <summary>Pistes pour la scène</summary>
          <div class="duo-roles">
            <div><b>Solo · le looping autonome</b><p>Tu tiens toute la structure : la boucle donne l’harmonie, tes pastilles la mélodie, ta voix le texte (une phrase par mesure = un couplet).</p></div>
            <div><b>Duo · l’écoute avant tout</b><p>Mesures 1 et 3 : Zaza pose une question musicale. Mesures 2 et 4 : Frog répond en reprenant <em>une</em> idée de la question (même rythme, ou même note de départ).</p></div>
            <div><b>Corps</b><p>Mâchoire molle, épaules basses. Si la gorge serre, descends la tonalité en haut de la page.</p></div>
          </div>
        </details>`;

      const scv = autoCanvas(body.querySelector('.scene'));
      const padColors = ['#3ee6ff', '#5fb8ff', '#9b6bff', '#d36bff', '#ff4fb3', '#ff8a3d', '#ffb43e', '#b6ff3e'];
      const who = (slot) => (S.mode === 'duo' ? Math.floor(slot / 8) % 2 : 0);
      const playerName = (i) => body.querySelector(`[data-p="${i}"]`)?.value.trim() || ['Zaza', 'Frog'][i];
      const noteColor = (n) => (S.mode === 'duo' ? (who(n.slot) ? '#ff4fb3' : '#3ee6ff') : padColors[n.deg]);
      const bursts = [];

      // Dessine les pads jouables (une note par pad, aux couleurs de la gamme).
      function renderPads() {
        body.querySelector('.pads').innerHTML = padMidis().map((m, i) => `
          <button class="pad" data-pad="${i}" style="--c:${padColors[i]}" aria-label="${FR[mod12(m)]}"><b>${FR[mod12(m)]}</b><kbd>${i + 1}</kbd></button>`).join('');
      }
      // Met à jour la scène selon le mode (solo ou duo) et l’état de la boucle.
      function sync() {
        el.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('active', b.dataset.mode === S.mode));
        body.querySelector('.duo-names').hidden = S.mode !== 'duo';
        body.querySelector('[data-sc=play]').textContent = S.playing ? '■ Arrêter' : '▶ Lancer la boucle';
        body.querySelector('.scene-how').innerHTML = S.mode === 'duo'
          ? '<b>Mesures 1 et 3</b> : question (cyan) · <b>2 et 4</b> : réponse (rose). Lance la boucle et tapez chacun votre tour : vos notes restent dans la boucle.'
          : '<b>1.</b> Lance la boucle <b>2.</b> Tape les pastilles en rythme : chaque note reste dans la boucle <b>3.</b> Allume le micro et chante par-dessus.';
        body.querySelector('.clips').innerHTML = S.clips.map((c, i) => `
          <li><video src="${c.url}" controls playsinline></video><a class="btn small" href="${c.url}" download="diapason-clip-${S.clips.length - i}.${c.ext}">↓ Télécharger</a></li>`).join('');
      }

      // Une tape pendant la boucle = une note déposée sur la croche la plus proche.
      function hitPad(i) {
        const midi = padMidis()[i];
        pluck(mtof(midi), { gain: 0.32 });
        const pad = body.querySelector(`[data-pad="${i}"]`);
        pad?.classList.add('down');
        setTimeout(() => pad?.classList.remove('down'), 160);
        if (!S.playing || !S.cur) return;
        const sixteenth = 60 / S.bpm / 4;
        const pos = (S.cur.step + (audio().currentTime - S.cur.time) / sixteenth) / 2;
        const slot = ((Math.round(pos) % 32) + 32) % 32;
        // Déjà jouée maintenant : on évite qu'elle sonne une 2e fois si la croche arrondie est juste devant.
        const skip = Math.round(pos) > pos;
        S.melody = S.melody.filter((n) => !(n.slot === slot && n.deg === i));
        S.melody.push({ slot, deg: i, who: who(slot), skip });
        saveMelody();
        bursts.push({ slot, deg: i, t: performance.now() });
      }

      body.addEventListener('click', (e) => {
        const pd = e.target.closest('[data-pad]');
        if (pd) return;
        const md = e.target.closest('[data-mode]');
        if (md) { S.mode = md.dataset.mode; store.set('sceneMode', S.mode); sync(); return; }
        const a = e.target.closest('[data-sc]')?.dataset.sc;
        if (a === 'play') { S.playing ? stopPlay() : play(); syncTop(); sync(); }
        if (a === 'undo') { S.melody.pop(); saveMelody(); }
        if (a === 'clear') { S.melody = []; saveMelody(); }
        if (a === 'demo') {
          S.melody = DEMO_MELODY.map(([slot, deg]) => ({ slot, deg, who: who(slot) }));
          saveMelody();
          if (!S.playing) { play(); syncTop(); sync(); }
          toast('Écoute et regarde la mélodie tourner… puis efface-la et fais la tienne!');
        }
        if (a === 'swap') {
          const [x, y] = [body.querySelector('[data-p="0"]'), body.querySelector('[data-p="1"]')];
          [x.value, y.value] = [y.value, x.value];
          store.set('duoNames', [x.value, y.value]);
        }
        if (a === 'clip') recordClip();
      });
      // pointerdown : réaction immédiate au doigt, essentiel pour taper en rythme.
      body.addEventListener('pointerdown', (e) => {
        const pd = e.target.closest('[data-pad]');
        if (pd) { e.preventDefault(); hitPad(+pd.dataset.pad); }
      });
      body.addEventListener('input', (e) => {
        if (e.target.dataset.p != null) store.set('duoNames', [0, 1].map((i) => body.querySelector(`[data-p="${i}"]`).value));
      });
      const onKey = (e) => {
        if (e.repeat || e.metaKey || e.ctrlKey || e.target.closest('input,textarea,select')) return;
        const i = '12345678'.indexOf(e.key);
        if (i >= 0) hitPad(i);
      };
      window.addEventListener('keydown', onKey);

      // Le clip : la scène filmée (canvas) + le mixage final, pendant 2 tours de boucle.
      let rec = null;
      // Enregistre un clip vidéo de la scène (image et son) et le télécharge.
      async function recordClip() {
        if (rec) return;
        const canvas = body.querySelector('.scene');
        const types = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
        const type = window.MediaRecorder && types.find((t) => MediaRecorder.isTypeSupported(t));
        if (!canvas.captureStream || !type) { toast('Ce navigateur ne sait pas filmer la scène. Essaie Edge, Firefox, Chrome ou Safari récent.'); return; }
        const c = audio();
        const dest = c.createMediaStreamDestination();
        finalOut().connect(dest);
        let mg = null;
        if (mic.active) { mg = c.createGain(); mic.source.connect(mg).connect(dest); }
        const stream = canvas.captureStream(30);
        dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
        const chunks = [];
        rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4e6 });
        rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
        rec.onstop = () => {
          try { finalOut().disconnect(dest); } catch { /* déjà déconnecté */ }
          mg?.disconnect();
          stream.getVideoTracks().forEach((t) => t.stop());
          const blob = new Blob(chunks, { type: type.split(';')[0] });
          S.clips.unshift({ url: URL.createObjectURL(blob), ext: type.includes('mp4') ? 'mp4' : 'webm' });
          rec = null;
          S.filming = false;
          body.querySelector('.scene-rec').hidden = true;
          body.querySelector('.clip-btn').disabled = false;
          sync();
          toast('Clip prêt! Regarde-le, puis télécharge-le.');
        };
        if (!S.playing) { play(); syncTop(); }
        S.filming = true;
        body.querySelector('.scene-rec').hidden = false;
        body.querySelector('.clip-btn').disabled = true;
        rec.start();
        setTimeout(() => rec?.state === 'recording' && rec.stop(), 2 * 16 * (60 / S.bpm) * 1000 + 300);
        sync();
      }

      // Dessin de la scène
      const stopScene = animate((now) => {
        const { ctx, w, h } = scv;
        if (!w) return;
        const cx = w / 2;
        const cy = h / 2;
        const R = Math.min(w, h) * 0.4;
        ctx.fillStyle = 'rgba(7,6,15,0.4)';
        ctx.fillRect(0, 0, w, h);
        const sixteenth = 60 / S.bpm / 4;
        const pos = S.playing && S.cur ? ((S.cur.step + Math.max(0, audio().currentTime - S.cur.time) / sixteenth) / 2) % 32 : -1;
        const ang = (slot) => (slot / 32) * Math.PI * 2 - Math.PI / 2;
        const rad = (deg) => R * (0.42 + (deg / 7) * 0.5);
        const curBar = pos < 0 ? -1 : Math.floor(pos / 8);

        // Les 4 mesures : arcs + nom de l'accord
        for (let b = 0; b < 4; b++) {
          const col = S.mode === 'duo' ? (b % 2 ? '#ff4fb3' : '#3ee6ff') : '#ffffff';
          const on = b === curBar;
          ctx.strokeStyle = col;
          ctx.globalAlpha = on ? 0.9 : 0.25;
          ctx.lineWidth = on ? 6 : 3;
          ctx.beginPath(); ctx.arc(cx, cy, R * 1.02, ang(b * 8) + 0.04, ang(b * 8 + 8) - 0.04); ctx.stroke();
          const ch = chordAt(b);
          const mid = ang(b * 8 + 4);
          ctx.globalAlpha = on ? 1 : 0.55;
          ctx.fillStyle = col;
          ctx.font = `800 ${Math.round(R * (on ? 0.13 : 0.1))}px "Literata", serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(chordName(ch.root, ch.qual), cx + Math.cos(mid) * R * 1.17, cy + Math.sin(mid) * R * 1.17);
        }
        ctx.globalAlpha = 1;
        // Croches et temps
        for (let s = 0; s < 32; s++) {
          const a = ang(s);
          const big = s % 2 === 0;
          ctx.strokeStyle = 'rgba(255,255,255,' + (big ? 0.28 : 0.1) + ')';
          ctx.lineWidth = big ? 2 : 1;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * R * 0.36, cy + Math.sin(a) * R * 0.36);
          ctx.lineTo(cx + Math.cos(a) * R * 0.95, cy + Math.sin(a) * R * 0.95);
          ctx.stroke();
        }
        // La mélodie : une constellation (contour mélodique) qui tourne avec la boucle
        const notes = [...S.melody].sort((x, y) => x.slot - y.slot || x.deg - y.deg);
        if (notes.length > 1) {
          ctx.strokeStyle = 'rgba(255,255,255,.25)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          notes.forEach((n, i) => {
            const x = cx + Math.cos(ang(n.slot)) * rad(n.deg);
            const y = cy + Math.sin(ang(n.slot)) * rad(n.deg);
            i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          });
          ctx.stroke();
        }
        notes.forEach((n) => {
          const x = cx + Math.cos(ang(n.slot)) * rad(n.deg);
          const y = cy + Math.sin(ang(n.slot)) * rad(n.deg);
          let d = pos < 0 ? 9 : (pos - n.slot + 32) % 32;
          const lit = d < 1.2 ? 1 - d / 1.2 : 0;
          const col = noteColor(n);
          ctx.fillStyle = col;
          ctx.shadowColor = col;
          ctx.shadowBlur = 8 + lit * 40;
          ctx.beginPath(); ctx.arc(x, y, R * (0.035 + lit * 0.04), 0, Math.PI * 2); ctx.fill();
        });
        ctx.shadowBlur = 0;
        // Éclats quand on dépose une note
        for (let i = bursts.length - 1; i >= 0; i--) {
          const bu = bursts[i];
          const k = (now - bu.t) / 600;
          if (k > 1) { bursts.splice(i, 1); continue; }
          ctx.strokeStyle = padColors[bu.deg];
          ctx.globalAlpha = 1 - k;
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(cx + Math.cos(ang(bu.slot)) * rad(bu.deg), cy + Math.sin(ang(bu.slot)) * rad(bu.deg), R * (0.04 + k * 0.25), 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        // Tête de lecture + ta voix (si le micro est allumé)
        if (pos >= 0) {
          const a = ang(pos);
          const grad = ctx.createLinearGradient(cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R);
          grad.addColorStop(0, 'rgba(255,255,255,0)');
          grad.addColorStop(1, 'rgba(255,255,255,.9)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke();
          const v = mic.current;
          if (v) {
            const ms = padMidis();
            const deg = clamp(((v.midi - ms[0]) / (ms[7] - ms[0])) * 7, -0.5, 7.5);
            ctx.fillStyle = '#fff';
            ctx.shadowColor = '#b6ff3e';
            ctx.shadowBlur = 30;
            ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rad(deg), cy + Math.sin(a) * rad(deg), R * 0.05, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
          }
        }
        // Centre : l'accord en cours, et à qui le tour
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff';
        const bar = curBar < 0 ? 0 : curBar;
        const ch = chordAt(bar);
        ctx.font = `900 ${Math.round(R * 0.2)}px "Literata", serif`;
        ctx.fillText(chordName(ch.root, ch.qual), cx, cy - R * 0.05);
        ctx.font = `600 ${Math.round(R * 0.075)}px "Atkinson Hyperlegible", sans-serif`;
        ctx.fillStyle = S.mode === 'duo' ? (bar % 2 ? '#ff4fb3' : '#3ee6ff') : 'rgba(255,255,255,.7)';
        const line = S.mode === 'duo'
          ? `${bar % 2 ? 'Réponse' : 'Question'} : ${playerName(bar % 2)}`
          : (S.playing ? `Mesure ${bar + 1} / 4` : 'Lance la boucle');
        ctx.fillText(line, cx, cy + R * 0.15);
        // Titre incrusté dans le clip
        if (S.filming) {
          const cov = store.get('cover', {});
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillStyle = '#fff';
          ctx.font = `800 ${Math.round(w * 0.04)}px "Literata", serif`;
          ctx.fillText((cov.title || 'Sans titre').toUpperCase(), w * 0.04, h - w * 0.07);
          ctx.font = `500 ${Math.round(w * 0.028)}px "Atkinson Hyperlegible", sans-serif`;
          ctx.fillStyle = 'rgba(255,255,255,.75)';
          ctx.fillText(`${cov.artist || 'FLIP'} · ${S.bpm} BPM · Diapason`, w * 0.04, h - w * 0.035);
        }
      });

      renderPads();
      sync();
      onScene = sync;
      disposeTab = () => { stopScene(); scv.dispose(); window.removeEventListener('keydown', onKey); onScene = null; if (rec?.state === 'recording') rec.stop(); };
    }

    // Suivi visuel du pas courant.
    const stop = animate(() => {
      if (!S.playing) return;
      const now = audio().currentTime;
      let cur = null;
      while (S.queue.length && S.queue[0].time <= now) cur = S.queue.shift();
      if (!cur) return;
      S.cur = cur;
      const st = cur.step % 16;
      const bar = chordAtStep(cur.step).i;
      el.querySelectorAll('.cell.now').forEach((c) => c.classList.remove('now'));
      el.querySelectorAll(`[data-cell$=":${st}"]`).forEach((c) => c.classList.add('now'));
      el.querySelectorAll('.chord').forEach((c) => c.classList.toggle('now', +c.dataset.i === bar));
      // Un morceau entier (beaucoup d'accords) : la rangée défile toute seule pour garder l'accord qui joue en vue.
      { const rg = q('.chord-row.long'); const c = rg?.querySelector('.chord.now'); if (c) { const r1 = rg.getBoundingClientRect(); const r2 = c.getBoundingClientRect(); if (r2.top < r1.top || r2.bottom > r1.bottom) rg.scrollTo({ top: rg.scrollTop + r2.top - r1.top - 6, behavior: 'smooth' }); } }
      paintSafe(bar);
    });

    syncTop();
    if (jammer) { const t = q('.tabs'), b = q('.tab-body'); q('.transport')?.before(t, b); t.hidden = true; } // le kit tout en haut, sans les autres onglets
    renderTab();
    const offLampe = brancherLampe(el);
    // « ■ Arrêter le son » (en bas de l'écran) : la prise, la boucle, tout s'arrête ici.
    // Espace : lancer / arrêter le beat (comme dans un logiciel de musique), sauf quand on écrit ou qu'un bouton a le focus.
    const espaceJoue = (e) => { if (e.key !== ' ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !el.isConnected || e.target.closest?.('input, textarea, select, button, a, [contenteditable="true"], .ch-fond')) return; e.preventDefault(); if (S.playing) stopPlay(); else play(); syncTop(); const k = el.querySelector('[data-kit=play]'); if (k) k.textContent = S.playing ? '■ Arrêter le beat' : '▶ Lancer le beat'; };
    addEventListener('keydown', espaceJoue);
    const toutArreter = (ev) => { ev.preventDefault(); if (S.recorder?.state === 'recording') S.recorder.stop(); stopPlay(); syncTop(); };
    addEventListener('diapason:stop', toutArreter);
    return () => { removeEventListener('keydown', espaceJoue); surJouer = false; arreterFond(); removeEventListener('diapason:stop', toutArreter); offLampe(); stop(); disposeTab(); kb?.dispose(); S.onLoop = null; };
  },
};

const autre = () => (espace.meta?.members || MEMBERS).find((m) => m !== espace.me) || 'l’autre';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- Pochette générative ----------
// Les pochettes : trois partis pris graphiques, sobres, comme chez un vrai label.
// « Crêtes » : le son en lignes empilées. « Soleil » : un aplat et une ligne d'horizon. « Typo » : le titre fait l'image.
// Avec notre art : l'image en bichromie, du grain, un cadre typographique ; le vrai son en fines lignes.
// Couleurs : fond, encre, accent.
const PALETTES = {
  'Encre et or': ['#141210', '#dddfe4', '#c9a45c'],
  'Nuit bleue': ['#0e1726', '#dddfe4', '#6f9fe0'],
  'Brique': ['#2a1511', '#f2e3cf', '#d4583c'],
  'Sauge': ['#1c2420', '#dee0e4', '#93b08e'],
  'Rose poudre': ['#231a1d', '#f4e7e4', '#da8aa6'],
  'Papier': ['#dee0e4', '#1b1915', '#d93a24'],
};
// Dessine la pochette sur un canvas : fond, titre, artiste, motifs selon l’ambiance choisie.
function drawCover(canvas, { title, artist, mood }, art = {}) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const [bg, ink, acc] = PALETTES[mood] || PALETTES['Encre et or'];
  const prog = progression();
  const seed = hash(`${title}|${artist}|${mood}|${S.key}|${prog.id}|${S.variant}`);
  const r = rng(seed);
  const style = art.img ? 'art' : ['cretes', 'soleil', 'typo'][S.variant % 3];
  const M = 72; // marge
  ctx.save();
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W);
  // Le motif sonore : les crêtes viennent du vrai son si on l'a, sinon des accords.
  const harm = prog.chords.map(([deg]) => 2 + (mod12(S.key + deg) % 7));
  const amp = (k, x) => {
    if (art.peaks) { const i = Math.floor((x / W) * art.peaks.length); return art.peaks[(i + k * 7) % art.peaks.length]; }
    return harm.reduce((a, hh, j) => a + Math.abs(Math.sin(x * 0.006 * hh + k * 0.5 + j + seed % 5)) / (j + 1), 0) / 2;
  };
  if (style === 'art' && art.img?.naturalWidth) {
    // Bichromie : la luminance de l'image passe du fond à l'encre.
    const iw = art.img.naturalWidth; const ih = art.img.naturalHeight; const k = Math.max(W / iw, W / ih);
    ctx.drawImage(art.img, (W - iw * k) / 2, (W - ih * k) / 2, iw * k, ih * k);
    const img = ctx.getImageData(0, 0, W, W); const d = img.data;
    const c0 = hex(bg); const c1 = hex(ink);
    for (let i = 0; i < d.length; i += 4) {
      const l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      const t = Math.min(1, Math.max(0, (l - 0.12) / 0.8));
      d[i] = c0[0] + (c1[0] - c0[0]) * t; d[i + 1] = c0[1] + (c1[1] - c0[1]) * t; d[i + 2] = c0[2] + (c1[2] - c0[2]) * t;
    }
    ctx.putImageData(img, 0, 0);
    if (art.peaks && (art.mix ?? 0.5) > 0.05) {
      // Le son, gravé en fines lignes horizontales dans la partie basse.
      ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.globalAlpha = 0.35 + 0.6 * (art.mix ?? 0.5);
      for (let k = 0; k < 9; k++) {
        const y0 = W * 0.62 + k * 14; ctx.beginPath();
        for (let x = M; x <= W - M; x += 4) { const y = y0 - amp(k, x) * 46; x === M ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  } else if (style === 'cretes') {
    // Des lignes de crêtes empilées : chaque ligne cache celle de derrière (comme une gravure).
    const rows = 38; const top = W * 0.16; const h = W * 0.5;
    ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
    for (let k = 0; k < rows; k++) {
      const y0 = top + (k / rows) * h; ctx.beginPath();
      for (let x = M; x <= W - M; x += 5) {
        const c = Math.exp(-(((x - W / 2) / (W * 0.16)) ** 2));
        const y = y0 - c * (10 + amp(k, x) * 90) * (0.6 + r() * 0.08);
        x === M ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.lineTo(W - M, y0 + 4); ctx.lineTo(M, y0 + 4); ctx.closePath();
      ctx.fillStyle = bg; ctx.fill();
      ctx.strokeStyle = k === Math.floor(rows * 0.62) ? acc : ink; ctx.stroke();
    }
  } else if (style === 'soleil') {
    // Un disque plein, une ligne d'horizon, des rayures fines qui le coupent.
    const cx = W * (0.38 + r() * 0.24); const cy = W * 0.4; const R = W * 0.24;
    ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = bg;
    for (let k = 0; k < 7; k++) { const y = cy + R * 0.15 + k * (R * 0.12) + k * k * 2; ctx.fillRect(cx - R - 2, y, R * 2 + 4, 4 + k * 2.2); }
    ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(M, cy + R * 0.92); ctx.lineTo(W - M, cy + R * 0.92); ctx.stroke();
  } else {
    // Le titre fait l'image : énorme, rogné, en contour, avec une seule ligne pleine.
    const t = (title || 'Sans titre').toUpperCase();
    ctx.font = `900 ${W * 0.36}px "Literata", serif`;
    ctx.textBaseline = 'alphabetic';
    for (let k = 0; k < 3; k++) {
      ctx.lineWidth = 2; ctx.strokeStyle = k === 1 ? acc : ink; ctx.globalAlpha = k === 1 ? 1 : 0.55;
      ctx.strokeText(t, M - W * 0.04, W * 0.34 + k * W * 0.2);
    }
    ctx.globalAlpha = 1;
  }
  // Grain fin, partout : c'est ce qui donne la matière d'un vrai tirage.
  const g = ctx.getImageData(0, 0, W, W); const gd = g.data;
  for (let i = 0; i < gd.length; i += 4) { const n = (r() - 0.5) * 14; gd[i] += n; gd[i + 1] += n; gd[i + 2] += n; }
  ctx.putImageData(g, 0, 0);
  // Cadre typographique : métadonnées en haut, titre et artiste en bas, une règle fine.
  const txt = style === 'art' ? '#fff' : ink;
  ctx.fillStyle = txt; ctx.globalAlpha = 0.8;
  ctx.font = '500 22px "Atkinson Hyperlegible", sans-serif';
  ctx.textAlign = 'left'; ctx.fillText('FLIP', M, M);
  ctx.textAlign = 'right'; ctx.fillText(`${FR[S.key]} · ${S.bpm} BPM`, W - M, M);
  ctx.globalAlpha = 1;
  ctx.fillRect(M, M + 16, W - 2 * M, 1.5);
  if (style !== 'typo') {
    const t = (title || 'Sans titre');
    let size = 96; ctx.font = `800 ${size}px "Literata", serif`;
    while (ctx.measureText(t).width > W - 2 * M && size > 40) { size -= 4; ctx.font = `800 ${size}px "Literata", serif`; }
    if (style === 'art') { const gr = ctx.createLinearGradient(0, W * 0.7, 0, W); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = gr; ctx.fillRect(0, W * 0.7, W, W * 0.3); }
    ctx.fillStyle = txt; ctx.textAlign = 'left';
    ctx.fillText(t, M, W - M - 44);
  } else { ctx.font = '800 44px "Literata", serif'; ctx.fillStyle = txt; ctx.textAlign = 'left'; ctx.fillText(title || 'Sans titre', M, W - M - 44); }
  ctx.font = 'italic 500 30px "Literata", serif';
  ctx.fillStyle = style === 'art' ? '#fff' : acc; ctx.textAlign = 'left';
  ctx.fillText(artist || 'Zaza & Frog', M, W - M);
  if (art.credit) { ctx.font = '500 20px "Atkinson Hyperlegible", sans-serif'; ctx.fillStyle = txt; ctx.globalAlpha = 0.75; ctx.textAlign = 'right'; ctx.fillText(art.credit, W - M, W - M); ctx.globalAlpha = 1; }
  ctx.restore();
}
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// ---------- Pour la session guidée : la grille du jour en boucle ----------
export function setLoop(key, grille) {
  S.seance = { id: 'seance', name: `Séance : ${grille.nom}`, roman: grille.roman, chords: grille.chords, note: grille.usage };
  store.set('seanceProg', S.seance);
  S.key = key;
  S.prog = 'seance';
  save();
}
// Venu du labo : les disques deviennent la grille de batterie.
export function setGrid(g) { S.grid = g; save(); }
// Lance ou arrête la boucle depuis une autre page (la séance, l’exercice) ; renvoie si elle joue.
export function toggleLoop() {
  if (S.playing) stopPlay(); else play();
  return S.playing;
}
// Vrai si la boucle joue en ce moment.
export const loopPlaying = () => S.playing;
// La boucle suit l'horloge MIDI du matériel de Frog.
export function setTempo(bpm) {
  S.bpm = clamp(Math.round(bpm), 60, 160);
  save();
  return S.bpm;
}
// Venue de L'oreille : les accords trouvés dans un enregistrement deviennent « Mes accords » du studio.
// chords : [[note absolue 0-11, qualité, temps]] ; key : la tonique majeure de la pièce.
export function chargerGrille(key, chords, nom = 'Mes accords') {
  S.key = key;
  S.custom = { id: 'perso', name: nom, roman: chords.map(([r, q]) => chordName(r, q)).join(' – '), chords: chords.map(([r, q, b]) => [mod12(r - key), q, b]), note: 'Les accords trouvés par L’oreille dans ton enregistrement : change-les à ta guise dans « Mes propres accords ».' };
  store.set('customProg', S.custom); S.prog = 'perso'; save();
}
// Venue de L'oreille : une boucle de l'enregistrement tourne sous le beat. Le tempo du studio devient celui de la
// boucle (calé sur un nombre entier de mesures, pour que le beat et la boucle retombent ensemble à chaque tour).
export function poserFond({ nom, buf, a, b, bpm, rate = 1 }) {
  arreterFond();
  const mes = Math.max(1, Math.round(((b - a) / rate) / (240 / bpm))); const exact = (240 * mes) / ((b - a) / rate);
  S.bpm = clamp(Math.round(exact), 50, 200); save();
  S.fond = { nom, buf, a, b, bpm: exact, rate, vol: 0.8, mes, src: null };
  if (S.playing) { stopPlay(); play(); } // le beat repart au premier temps, avec la boucle
  return S.fond;
}
