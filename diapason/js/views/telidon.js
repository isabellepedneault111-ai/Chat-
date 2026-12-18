// L'écran Telidon : un dessin de vidéotex canadien (1981) qui se trace en direct au rythme de Diapason.
// Il écoute trois choses : le son de l'app (tout ce qui sort : beat, accords, piano, orchestre), le micro (la voix,
// la guitare) et les claviers MIDI. Le tracé accélère avec le volume, les couleurs s'éclairent avec les basses,
// la table de couleurs tourne sur les temps forts, et chaque note jouée pose sa forme. Un plein écran noir, avec
// ses 4 coins réglables, sert au mapping vidéo. L'écran peut aussi s'ouvrir dans sa propre fenêtre (sur le
// projecteur) : il suit alors le son des autres onglets de Diapason (le Cercle, la Chanson, le Chantier…).
import { audio, finalOut, mic, startMic, stopMic, onPitch, onMicStatus, drums, bass } from '../audio.js';
import { canalTelidon } from '../telidon-son.js';
import { onNotes } from '../materiel.js';
import { store, toast } from '../ui.js';
import { PAL0, raster } from '../telidon-noyau.js';

const W = 320, H = 240;
const CLE = 'telidon';
const snap = (v) => Math.round(v * 256) / 256;
const NOTES_MAX = 28;

// Le paysage de départ : la même scène que l'Atelier Telidon (lac, montagnes, soleil, lune, étoiles).
function paysage() {
  const R = (c, a, b, o = {}) => ({ t: 'rect', c, fill: true, pat: 0, ...o, p: [a, b] });
  const L = [
    { t: 'clear', c: 12 }, R(13, [0, 0.47], [1, 0.56]), R(5, [0, 0.40], [1, 0.47]), R(14, [0, 0.38], [1, 0.40], { pat: 4 }),
    { t: 'circle', c: 6, fill: true, p: [[0.53, 0.45], [0.69, 0.45]] },
    { t: 'poly', c: 3, fill: true, p: [[0, 0.38], [0.16, 0.55], [0.28, 0.45], [0.43, 0.61], [0.6, 0.4], [0.76, 0.57], [0.9, 0.46], [1, 0.5], [1, 0.38]] },
    { t: 'poly', c: 1, fill: true, p: [[0.39, 0.57], [0.43, 0.61], [0.47, 0.57], [0.44, 0.58]] },
    { t: 'poly', c: 1, fill: true, p: [[0.73, 0.54], [0.76, 0.57], [0.79, 0.54], [0.76, 0.55]] },
    R(11, [0, 0], [1, 0.38]), R(10, [0, 0.01], [1, 0.37], { pat: 2 }), R(6, [0.54, 0.22], [0.68, 0.37], { pat: 4 }),
    { t: 'line', c: 7, tex: 0, p: [[0, 0.38], [1, 0.38]] },
    { t: 'point', c: 1, p: [[0.1, 0.7]] }, { t: 'point', c: 1, p: [[0.3, 0.66]] }, { t: 'point', c: 6, p: [[0.67, 0.71]] }, { t: 'point', c: 1, p: [[0.86, 0.66]] },
    { t: 'arc', c: 15, fill: true, p: [[0.2, 0.71], [0.17, 0.665], [0.2, 0.62]] },
  ];
  return L.map((c) => ({ ...c, p: (c.p || []).map((p) => p.map(snap)) }));
}
// Une grille de lignes, pour un écran plus abstrait qui laisse toute la place aux notes.
function grille() {
  const L = [{ t: 'clear', c: 0 }];
  for (let i = 1; i < 8; i++) L.push({ t: 'line', c: 3, tex: 1, p: [[i / 8, 0], [i / 8, 0.747]] });
  for (let j = 1; j < 6; j++) L.push({ t: 'line', c: 3, tex: 1, p: [[0, (j * 0.75) / 6], [0.996, (j * 0.75) / 6]] });
  L.push({ t: 'rect', c: 9, fill: false, p: [[0.004, 0.004], [0.992, 0.742]] });
  return L.map((c) => ({ ...c, p: (c.p || []).map((p) => p.map(snap)) }));
}
// Des images qui changent toutes seules (paysage, géométrie, soleil, onde du son). Écrites en coordonnées d'écran
// (x de 0 à 1, y de 0 à 1 vers le bas), puis converties vers le format du noyau (y de 0 à 0,75 vers le haut).
const R = Math.random; const choix = (L) => L[Math.floor(R() * L.length)];
function composerBrut(onde) {
  const style = choix(['paysage', 'geometrie', 'onde', 'soleil']); const fond = choix([0, 0, 12, 3, 13]); const L = [{ t: 'efface', c: fond }];
  if (style === 'paysage') {
    const h = 0.45 + R() * 0.2; L.push({ t: 'rect', c: choix([11, 12, 13]), plein: true, p: [[0, 0], [1, h]] }, { t: 'rect', c: choix([10, 9]), plein: true, motif: 2, p: [[0, 0.02], [1, h - 0.02]] });
    L.push({ t: 'cercle', c: choix([6, 5, 15]), plein: true, r: 0.07 + R() * 0.06, p: [[0.2 + R() * 0.6, h - 0.12]] });
    for (let k = 0; k < 2; k++) { const pts = [[0, h]]; for (let x = 0; x <= 1.001; x += 0.08 + R() * 0.08) pts.push([Math.min(1, x), h - 0.05 - R() * 0.25]); pts.push([1, h]); L.push({ t: 'poly', c: choix([3, 2, 13, 8]), plein: true, p: pts }); }
    L.push({ t: 'rect', c: choix([14, 8, 5]), plein: true, p: [[0, h], [1, 1]] }, { t: 'rect', c: choix([4, 5, 6]), plein: true, motif: 4, p: [[0, h], [1, h + 0.05]] });
    for (let k = 0; k < 6; k++) { const y = h + 0.08 + k * k * 0.012; L.push({ t: 'ligne', c: choix([6, 9, 15]), p: [[0.5 - 0.1 * (k + 1), y], [0.5 + 0.1 * (k + 1), y]] }); }
  } else if (style === 'geometrie') {
    const cx = 0.5; const cy = 0.5; const n = 5 + Math.floor(R() * 5); const coul = [4, 5, 6, 7, 9, 10, 13, 15];
    for (let k = n; k > 0; k--) { const r = (k / n) * 0.36; const rot = R() * Math.PI; const cote = choix([3, 4, 5, 6]); L.push({ t: 'poly', c: coul[k % coul.length], plein: k % 2 === 0, motif: k % 3 === 0 ? 4 : 0, p: [...Array(cote)].map((_, i) => [cx + r * 0.75 * Math.cos(rot + (i / cote) * 2 * Math.PI), cy + r * Math.sin(rot + (i / cote) * 2 * Math.PI)]) }); }
    for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * Math.PI; L.push({ t: 'ligne', c: choix([1, 9, 6]), p: [[cx + 0.08 * Math.cos(a) * 0.75, cy + 0.08 * Math.sin(a)], [cx + 0.48 * Math.cos(a) * 0.75, cy + 0.48 * Math.sin(a)]] }); }
  } else if (style === 'soleil') {
    for (let k = 7; k > 0; k--) L.push({ t: 'cercle', c: [4, 5, 6, 15, 6, 5, 4][k - 1], plein: true, motif: k % 2 ? 0 : 3, r: k * 0.045, p: [[0.5, 0.55]] });
    for (let k = 0; k < 10; k++) L.push({ t: 'arc', c: choix([6, 1, 9]), r: 0.3 + k * 0.012, a0: Math.PI, a1: 2 * Math.PI, p: [[0.5, 0.55]] });
    L.push({ t: 'rect', c: choix([12, 11]), plein: true, motif: 2, p: [[0, 0.75], [1, 1]] });
  } else {
    for (let k = 0; k < 6; k++) L.push({ t: 'rect', c: [12, 11, 10, 13, 12, 11][k], plein: true, motif: k % 2 ? 2 : 0, p: [[0, k / 6], [1, (k + 1) / 6]] });
  }
  // L'onde : la forme du son de l'instant, tracée comme un trait incrémental
  if (onde && onde.length) for (let r = 0; r < (style === 'onde' ? 5 : 1); r++) { const y0 = style === 'onde' ? 0.15 + r * 0.17 : 0.9; const amp = style === 'onde' ? 0.08 : 0.05; L.push({ t: 'ligne', c: choix([6, 9, 7, 1, 5]), p: onde.map((v, i) => [i / (onde.length - 1), y0 + v * amp * (1 + r * 0.3)]) }); }
  return L;
}

const PT = ([x, y]) => [snap(Math.min(255 / 256, Math.max(0, x))), snap(Math.min(191 / 256, Math.max(0, (1 - y) * 0.75)))];
function composer(onde) {
  return composerBrut(onde).map((c) => {
    if (c.t === 'efface') return { t: 'clear', c: c.c, p: [] };
    if (c.t === 'rect') return { t: 'rect', c: c.c, fill: !!c.plein, pat: c.motif || 0, p: c.p.map(PT) };
    if (c.t === 'poly') return { t: 'poly', c: c.c, fill: !!c.plein, pat: c.motif || 0, p: c.p.map(PT) };
    if (c.t === 'ligne') return c.p.length === 2 ? { t: 'line', c: c.c, tex: 0, p: c.p.map(PT) } : { t: 'incr', c: c.c, fill: false, tex: 0, p: c.p.map(PT) };
    if (c.t === 'cercle') { const [x, y] = c.p[0]; return { t: 'circle', c: c.c, fill: !!c.plein, pat: c.motif || 0, p: [PT([x - c.r, y]), PT([x + c.r, y])] }; }
    if (c.t === 'arc') { const [x, y] = c.p[0]; const at = (a) => [x + c.r * Math.cos(a), y + ((c.r * 4) / 3) * Math.sin(a)]; return { t: 'arc', c: c.c, fill: false, tex: 0, p: [PT(at(c.a0)), PT(at((c.a0 + c.a1) / 2)), PT(at(c.a1))] }; }
    return null;
  }).filter(Boolean);
}
let ondeCourante = [];
const SCENES = { auto: ['Images qui changent toutes seules', () => composer(ondeCourante)], paysage: ['Paysage 1981', paysage], grille: ['Grille de studio', grille], noir: ['Écran noir (les notes seules)', () => [{ t: 'clear', c: 0, p: [] }]] };

// Une note devient une forme : sa hauteur la place de gauche à droite, sa classe de hauteur choisit la couleur
// (12 couleurs, une par note de la gamme) et la forme, sa force (vélocité ou volume) choisit la taille.
function formeDeNote(midi, force) {
  const pc = ((Math.round(midi) % 12) + 12) % 12;
  const x = Math.min(0.96, Math.max(0.04, (midi - 28) / 72));
  const y = 0.08 + Math.random() * 0.6;
  const r = 0.018 + force * 0.06;
  const c = 4 + pc;
  const q = (p) => p.map((v) => snap(Math.min(255 / 256, Math.max(0, v))));
  switch (pc % 4) {
    case 0: return { t: 'circle', c, fill: true, pat: 0, p: [q([x - r, y]), q([x + r, y])] };
    case 1: return { t: 'rect', c, fill: true, pat: force > 0.6 ? 0 : 3, p: [q([x - r, y - r]), q([x + r, y + r])] };
    case 2: return { t: 'poly', c, fill: true, pat: 0, p: [q([x - r, y - r]), q([x + r, y - r]), q([x, y + r])] };
    default: return { t: 'arc', c, fill: false, tex: 0, p: [q([x - r, y]), q([x, y + r]), q([x + r, y])] };
  }
}

// Le texte d'un dessin de l'Atelier : chaque lettre devient des pixels, tirés d'un petit canevas.
const tcache = new Map();
function texte(s, cols) {
  const k = `${s}|${cols}`; if (tcache.has(k)) return tcache.get(k);
  const cw = W / cols, fs = Math.max(7, Math.round(cw * 1.5)), cv = document.createElement('canvas');
  cv.width = Math.ceil(cw * Math.max(1, s.length)) + 2; cv.height = Math.ceil(fs * 1.15);
  const x = cv.getContext('2d'); x.font = `bold ${fs}px "Courier New",Courier,monospace`; x.textBaseline = 'bottom';
  [...s].forEach((ch, i) => x.fillText(ch, Math.round(i * cw), cv.height));
  const d = x.getImageData(0, 0, cv.width, cv.height).data, o = [];
  for (let y = 0; y < cv.height; y++) for (let xx = 0; xx < cv.width; xx++) if (d[(y * cv.width + xx) * 4 + 3] > 110) o.push(xx, cv.height - 1 - y);
  tcache.set(k, o); return o;
}

// Le redressement des 4 coins (homographie), pour projeter sur une surface vue de biais.
const adj = (m) => [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
const mul = (a, b) => { const c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let t = 0; for (let k = 0; k < 3; k++) t += a[3 * i + k] * b[3 * k + j]; c[3 * i + j] = t; } return c; };
const mulV = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const base = (p) => { const m = [p[0][0], p[1][0], p[2][0], p[0][1], p[1][1], p[2][1], 1, 1, 1], v = mulV(adj(m), [p[3][0], p[3][1], 1]); return mul(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); };
export function homographie(src, dst) { const t = mul(base(dst), adj(base(src))); for (let i = 0; i < 9; i++) t[i] /= t[8]; return t; }

export default {
  id: 'telidon',
  mount(el) {
    const projo = window.name === 'telidon-projo'; // la fenêtre ouverte pour le projecteur
    if (projo) document.body.classList.add('tl-seul');
    const etat = { scene: 'auto', app: true, micro: true, midi: true, vitesse: true, basses: true, tourne: true, relance: false, notes: true, sens: 5, ...store.get(CLE, {}) };
    let dessin = null; // un dessin ouvert depuis l'Atelier Telidon (.json)
    try { dessin = store.get(CLE + '-dessin', null); } catch { dessin = null; }
    const garder = () => store.set(CLE, etat);

    el.innerHTML = `
      ${projo ? '<p class="tl-projo-aide">Touchez l’image pour le plein écran.</p>' : ''}<div class="mod-head tl-cache"><div>
        <p class="eyebrow">Jouer · Telidon</p>
        <h1>Le son dessine en Telidon.</h1>
        <p class="muted">Un écran de vidéotex canadien de 1981 qui se trace en direct : il suit le son de l’app, le micro et les claviers. Pour jouer, ou pour projeter en mapping.</p>
      </div></div>
      <div class="tl-ecran"><canvas width="${W}" height="${H}" aria-label="Écran Telidon qui réagit au son"></canvas></div>
      <div class="tl-actions tl-cache">
        <div class="tl-rangee"><b>Fais-le réagir</b>
          <button class="btn primary" data-tl="groove" aria-pressed="false">Groove d’essai</button>
          <button class="btn tl-mic" data-tl="micro" aria-pressed="false">Micro</button>
          <span class="tl-ecoute"><span class="tl-niveau" aria-hidden="true"><i></i></span><span class="tl-lu">Silence</span></span>
        </div>
        <p class="tl-aide">Ou fais jouer Diapason dans un autre onglet (le Cercle, la Chanson…) : l’écran suit. Les claviers MIDI branchés posent aussi leurs notes.</p>
        <div class="tl-rangee"><b>Projette-le</b>
          <button class="btn" data-tl="plein">Plein écran</button>
          <button class="btn" data-tl="fenetre">Sur le projecteur (2e écran)</button>
          <button class="btn" data-tl="retracer">Nouvelle image</button>
        </div>
      </div>
      <details class="panel tl-reglages-d tl-cache"><summary>Réglages</summary>
      <section class="tl-reglages">
        <div>
          <h2>Ce qu’il écoute</h2>
          <label><input type="checkbox" data-k="app"> Le son de Diapason (cet onglet et les autres)</label>
          <label><input type="checkbox" data-k="micro"> Le micro (voix, guitare)</label>
          <label><input type="checkbox" data-k="midi"> Les claviers MIDI</label>
        </div>
        <div>
          <h2>Comment il réagit</h2>
          <label><input type="checkbox" data-k="vitesse"> Le tracé accélère avec le volume</label>
          <label><input type="checkbox" data-k="basses"> Les couleurs s’éclairent avec les basses</label>
          <label><input type="checkbox" data-k="tourne"> Les couleurs tournent sur les temps forts</label>
          <label><input type="checkbox" data-k="relance"> Chaque temps fort relance le tracé</label>
          <label><input type="checkbox" data-k="notes"> Chaque note pose sa forme (couleur = note)</label>
          <label class="tl-sens">Sensibilité <input type="range" min="1" max="10" data-k="sens" aria-label="Sensibilité"></label>
        </div>
        <div>
          <h2>Le dessin</h2>
          <label class="tl-sens">Scène <select data-k="scene" aria-label="Scène">${Object.entries(SCENES).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}<option value="atelier">Mon dessin de l’Atelier</option></select></label>
          <label class="tl-fichier">Ouvrir un dessin de l’Atelier Telidon (.json)<input type="file" accept=".json,application/json"></label>
          <button class="btn" data-tl="effacer">Effacer les formes des notes</button>
          <p class="muted tl-note">En plein écran : touche l’écran pour les boutons. Échap pour sortir, C pour ajuster les 4 coins (projeter sur un mur, une boîte), Espace pour une nouvelle image, R pour recentrer. « Sur le projecteur » ouvre l’écran seul dans sa fenêtre : glisse-la sur le 2e écran et touche l’image.</p>
        </div>
      </section></details>
      <div class="tl-proj" hidden>
        <canvas width="${W * 5}" height="${H * 5}"></canvas>
        ${[0, 1, 2, 3].map((i) => `<span class="tl-coin" data-i="${i}" aria-hidden="true"></span>`).join('')}
        <div class="tl-pbar"><button class="btn" data-tl="coins">Ajuster les coins</button><button class="btn" data-tl="recentrer">Recentrer</button><button class="btn" data-tl="retracer">Retracer</button><button class="btn primary" data-tl="sortir">Quitter</button></div>
      </div>`;
    const $ = (s) => el.querySelector(s);
    const ecran = $('.tl-ecran canvas'), ctx = ecran.getContext('2d');
    const img = ctx.createImageData(W, H);
    const fb = new Uint8Array(W * H);
    const vue = new Uint8Array(W * H);

    // Les réglages.
    el.querySelectorAll('[data-k]').forEach((i) => { const k = i.dataset.k; if (i.type === 'checkbox') i.checked = !!etat[k]; else i.value = etat[k]; });
    el.querySelector('.tl-reglages').addEventListener('change', (e) => {
      const i = e.target.closest('[data-k]'); if (!i) return; const k = i.dataset.k;
      etat[k] = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value; garder();
      if (k === 'scene') { if (etat.scene === 'atelier' && !dessin) toast('Ouvre d’abord un dessin enregistré dans l’Atelier Telidon (.json).'); retracer(); }
      if (k === 'app') brancherApp();
    });
    el.querySelector('.tl-reglages input[type=range]').addEventListener('input', (e) => { etat.sens = +e.target.value; garder(); });

    // ---------- Les oreilles : le son de l'app, le micro, les claviers ----------
    const c = audio();
    let anApp = null; const td = new Uint8Array(2048), fd = new Uint8Array(1024);
    function brancherApp() {
      if (etat.app && !anApp) { anApp = c.createAnalyser(); anApp.fftSize = 2048; anApp.smoothingTimeConstant = 0.6; finalOut().connect(anApp); }
      if (!etat.app && anApp) { try { finalOut().disconnect(anApp); } catch { /* déjà débranché */ } anApp = null; }
    }
    brancherApp();
    const micBtn = $('.tl-mic');
    const majMic = () => { micBtn.textContent = mic.active ? 'Micro ouvert (couper)' : 'Micro'; micBtn.classList.toggle('primary', !!mic.active); micBtn.setAttribute('aria-pressed', String(!!mic.active)); };
    majMic();
    const offMic = onMicStatus(majMic);
    // Une note au micro : quand la hauteur change de demi-ton et se tient, elle pose sa forme.
    let derniere = null;
    const offPitch = onPitch((res, rms) => {
      if (!etat.micro || !etat.notes || !res) { if (!res) derniere = null; return; }
      const m = Math.round(res.midi); if (m === derniere) return; derniere = m;
      poser(m, Math.min(1, rms * 6 * gain()));
    });
    const offNotes = onNotes((k, note, vel, on) => { if (on && etat.midi && etat.notes) poser(note, vel / 127); });

    const loin = { lvl: 0, bass: 0, t: 0 };
    const bonjour = () => { try { canalTelidon?.postMessage({ t: 'bonjour', de: canalTelidon.id }); } catch { /* rien */ } };
    const minBonjour = setInterval(() => { if (etat.app) bonjour(); }, 1000); bonjour();
    const recoit = (e) => { if (e.data?.t === 'son') { loin.lvl = e.data.lvl; loin.bass = e.data.bass; loin.t = performance.now(); } };
    canalTelidon?.addEventListener('message', recoit);
    const S = { lvl: 0, bass: 0, moy: 0, rot: 0, temps: 0 };
    const gain = () => (etat.sens || 5) / 5;
    function mesurer(an) {
      an.getByteTimeDomainData(td); let s = 0; for (let i = 0; i < an.fftSize; i++) { const d = (td[i] - 128) / 128; s += d * d; }
      an.getByteFrequencyData(fd); const hz = c.sampleRate / an.fftSize, n = Math.max(2, Math.round(160 / hz)); let b = 0; for (let i = 1; i <= n; i++) b += fd[i];
      return [Math.sqrt(s / an.fftSize), b / n / 255];
    }
    function ecouter(now) {
      let l = 0, b = 0;
      if (anApp) { const [x, y] = mesurer(anApp); l = Math.max(l, x); b = Math.max(b, y); }
      if (etat.micro && mic.active && mic.analyser) { const [x, y] = mesurer(mic.analyser); l = Math.max(l, x); b = Math.max(b, y); }
      const g = gain();
      const ll = etat.app && now - loin.t < 500 ? loin.lvl / 4 : 0; const lb = etat.app && now - loin.t < 500 ? loin.bass / 1.3 : 0; // un autre onglet de Diapason
      l = Math.max(l, ll); b = Math.max(b, lb);
      S.lvl = Math.min(1, l * 4 * g); S.bass = Math.min(1, b * 1.3 * g);
      if (anApp) { const n = 64; const pas = Math.floor(td.length / n); ondeCourante = [...Array(n)].map((_, i) => Math.max(-1, Math.min(1, ((td[i * pas] - 128) / 128) * 4))); } S.moy = S.moy * 0.94 + S.bass * 0.06;
      if (S.bass > 0.15 && S.bass > S.moy * 1.25 + 0.04 && now - S.temps > 300) { S.temps = now; S.rot++; if (etat.relance) retracer(); }
    }

    // ---------- Le tracé, au rythme d'un modem ----------
    let plan = [], k = 0, fait = 0, horloge = 0, debut = 0, pause = 0;
    let notes = [];
    const scene = () => (etat.scene === 'atelier' && dessin ? dessin.cmds : (SCENES[etat.scene] || SCENES.paysage)[1]());
    const palette = () => (etat.scene === 'atelier' && dessin?.pal ? dessin.pal : PAL0);
    function retracer() {
      plan = scene().filter((x) => x.t !== 'wait').map((x) => { const px = raster(x, W, H, (s, cols) => texte(s, cols)); return { c: x.c, px, d: Math.max(60, (px.length / 2 / 28800) * 1000) }; });
      k = 0; fait = 0; debut = horloge; pause = 0; fb.fill(0);
    }
    function poser(midi, force) {
      const f = formeDeNote(midi, force);
      notes.push({ c: f.c, px: raster(f, W, H) });
      if (notes.length > NOTES_MAX) notes.shift();
    }
    function avancer(dt) {
      horloge += dt * (etat.vitesse ? 0.25 + S.lvl * 3 : 1);
      if (k >= plan.length) { if (!pause) pause = horloge; if (horloge - pause > 2000) retracer(); return; }
      let s = plan[k];
      while (s) {
        const f = Math.min(1, (horloge - debut) / s.d), n = Math.floor((s.px.length / 2) * f);
        for (let i = fait; i < n; i++) fb[s.px[2 * i + 1] * W + s.px[2 * i]] = s.c;
        fait = n; if (f < 1) break;
        debut += s.d; k++; fait = 0; s = plan[k];
      }
    }
    // Les couleurs affichées : la table tourne (les 12 couleurs vives) et s'éclaire avec les basses.
    function couleurs() {
      const P = palette(); let o = P;
      if (etat.tourne && S.rot) { const r = S.rot % 12; o = P.map((q, i) => (i >= 4 ? P[4 + ((i - 4 + r) % 12)] : q)); }
      const b = etat.basses ? S.bass : 0;
      return o.map((q) => q.map((v) => Math.round(Math.min(7, v > 0 ? v * (1 + b * 0.9) + b * 1.2 : v) * 255 / 7)));
    }
    function peindre() {
      vue.set(fb);
      for (const nt of notes) for (let i = 0; i < nt.px.length; i += 2) vue[nt.px[i + 1] * W + nt.px[i]] = nt.c;
      const P = couleurs(), d = img.data;
      for (let i = 0, j = 0; i < vue.length; i++, j += 4) { const q = P[vue[i]] || P[0]; d[j] = q[0]; d[j + 1] = q[1]; d[j + 2] = q[2]; d[j + 3] = 255; }
      ctx.putImageData(img, 0, 0);
    }
    const barre = $('.tl-niveau i'), lu = $('.tl-lu');
    let raf = 0, avant = performance.now(), dernierTexte = 0;
    function image(now) {
      const dt = Math.min(100, now - avant); avant = now;
      ecouter(now); avancer(dt); peindre();
      if (PJ.on) { pctx.imageSmoothingEnabled = false; pctx.drawImage(ecran, 0, 0, pcv.width, pcv.height); }
      if (now - dernierTexte > 120) { dernierTexte = now; barre.style.width = `${Math.round(S.lvl * 100)}%`; lu.textContent = S.lvl > 0.02 ? `Volume ${Math.round(S.lvl * 100)} %` : 'Silence'; }
      raf = requestAnimationFrame(image);
    }
    retracer();
    raf = requestAnimationFrame(image);

    // ---------- Les boutons ----------
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tl]'); if (!b) return;
      const a = b.dataset.tl;
      if (a === 'retracer') retracer();
      else if (a === 'effacer') notes = [];
      else if (a === 'micro') { if (mic.active) stopMic(); else { etat.micro = true; garder(); el.querySelector('[data-k=micro]').checked = true; startMic(); } }
      else if (a === 'plein') ouvrir();
      else if (a === 'fenetre') { const w = window.open(location.href, 'telidon-projo', 'popup,width=1024,height=768'); if (!w) toast('Le navigateur a bloqué la fenêtre : autorisez les fenêtres surgissantes pour ce site.'); }
      else if (a === 'groove') basculerGroove(b);
      else if (a === 'coins') reglerCoins(!PJ.adj);
      else if (a === 'recentrer') { PJ.c = coinsDefaut(); appliquer(); garderCoins(); }
      else if (a === 'sortir') fermer();
    });
    $('.tl-fichier input').addEventListener('change', async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try {
        const j = JSON.parse(await f.text());
        if (!j.doc || !Array.isArray(j.doc.cmds)) throw new Error('format');
        const pal = (j.doc.pal || PAL0).slice(0, 16).map((q) => q.slice(0, 3).map((v) => Math.max(0, Math.min(7, v | 0))));
        const cmds = j.doc.cmds.filter((x) => x && typeof x.t === 'string' && Array.isArray(x.p || []));
        dessin = { pal, cmds }; store.set(CLE + '-dessin', dessin);
        etat.scene = 'atelier'; garder(); el.querySelector('[data-k=scene]').value = 'atelier'; retracer();
        toast(`Dessin ouvert : ${cmds.length} instructions.`);
      } catch { toast('Ce fichier n’est pas un dessin de l’Atelier Telidon.'); }
    });

    // Un groove d'essai (batterie + basse), joué par Diapason : de quoi voir l'écran réagir tout de suite.
    let groove = null;
    function basculerGroove(b) {
      if (groove) { clearInterval(groove); groove = null; b.setAttribute('aria-pressed', 'false'); b.textContent = 'Groove d’essai'; return; }
      audio(); // réveille le moteur (au cas où le navigateur l'a mis en pause)
      const d = 60 / 104 / 2; const basse = [40, 40, 43, 45]; let prochain = c.currentTime + 0.1; let n = 0;
      const kk = drums.kickOrigine || drums.kick; const sn = drums.snareOrigine || drums.snare; const ht = drums.hatOrigine || drums.hat;
      groove = setInterval(() => { while (prochain < c.currentTime + 0.25) { const q = n % 8; const m = Math.floor(n / 8) % 4; if (q === 0 || q === 3 || q === 5) kk(prochain, 0.9); if (q === 2 || q === 6) sn(prochain, 0.6); ht(prochain, q % 2 ? 0.2 : 0.35); if (q % 2 === 0) bass(440 * 2 ** ((basse[m] - 69) / 12), prochain, d * 1.6, 0.5); prochain += d; n++; } }, 30);
      b.setAttribute('aria-pressed', 'true'); b.textContent = 'Arrêter le groove';
    }
    // Dans la fenêtre du projecteur : toucher l'image passe en plein écran.
    if (projo) $('.tl-ecran').addEventListener('click', () => ouvrir());

    // ---------- Le plein écran pour le mapping ----------
    const pj = $('.tl-proj'), pcv = pj.querySelector('canvas'), pctx = pcv.getContext('2d');
    const PJ = { on: false, adj: false, c: null, t: 0 };
    const coinsDefaut = () => { const vw = innerWidth, vh = innerHeight, s = Math.min(vw / 4, vh / 3), w = 4 * s, h = 3 * s, x = (vw - w) / 2, y = (vh - h) / 2; return [[x / vw, y / vh], [(x + w) / vw, y / vh], [x / vw, (y + h) / vh], [(x + w) / vw, (y + h) / vh]]; };
    const garderCoins = () => store.set(CLE + '-coins', PJ.c);
    function appliquer() {
      const vw = innerWidth, vh = innerHeight, w = pcv.width, h = pcv.height, d = PJ.c.map((q) => [q[0] * vw, q[1] * vh]);
      const t = homographie([[0, 0], [w, 0], [0, h], [w, h]], d);
      pcv.style.width = `${w}px`; pcv.style.height = `${h}px`;
      pcv.style.transform = `matrix3d(${[t[0], t[3], 0, t[6], t[1], t[4], 0, t[7], 0, 0, 1, 0, t[2], t[5], 0, t[8]].join(',')})`;
      pj.querySelectorAll('.tl-coin').forEach((s, i) => { s.style.left = `${d[i][0]}px`; s.style.top = `${d[i][1]}px`; });
    }
    function montrerBarre(oui) { pj.classList.toggle('ui', oui); clearTimeout(PJ.t); if (oui && !PJ.adj) PJ.t = setTimeout(() => pj.classList.remove('ui'), 3500); }
    function reglerCoins(oui) { PJ.adj = oui; pj.classList.toggle('adj', oui); pj.querySelector('[data-tl=coins]').textContent = oui ? 'Terminer le réglage' : 'Ajuster les coins'; montrerBarre(true); }
    function ouvrir() {
      const s = store.get(CLE + '-coins', null); PJ.c = Array.isArray(s) && s.length === 4 ? s : coinsDefaut();
      PJ.on = true; pj.hidden = false; reglerCoins(false); appliquer();
      PJ.plein = false; try { const r = pj.requestFullscreen || pj.webkitRequestFullscreen; const q = r?.call(pj); if (q?.then) q.then(() => { PJ.plein = true; }).catch(() => {}); else PJ.plein = !!document.fullscreenElement; } catch { /* le navigateur refuse : la page noire suffit */ }
      montrerBarre(true);
    }
    function fermer() {
      if (!PJ.on) return; PJ.on = false; pj.hidden = true; clearTimeout(PJ.t);
      try { if (document.fullscreenElement) document.exitFullscreen(); else if (document.webkitFullscreenElement) document.webkitExitFullscreen(); } catch { /* déjà sorti */ }
    }
    const touche = (e) => {
      if (!PJ.on) return; const t = e.key.toLowerCase();
      if (['escape', 'c', ' ', 'r'].includes(t)) e.stopPropagation();
      if (t === 'escape') { e.preventDefault(); if (PJ.adj) reglerCoins(false); else fermer(); }
      else if (t === 'c') reglerCoins(!PJ.adj);
      else if (t === ' ') { e.preventDefault(); retracer(); }
      else if (t === 'r') { PJ.c = coinsDefaut(); appliquer(); garderCoins(); }
    };
    addEventListener('keydown', touche, true);
    const redim = () => { if (PJ.on) appliquer(); };
    addEventListener('resize', redim);
    const sortiePlein = () => { if (PJ.on && PJ.plein && !document.fullscreenElement && !document.webkitFullscreenElement) fermer(); };
    document.addEventListener('fullscreenchange', sortiePlein);
    pj.addEventListener('pointerdown', (e) => { if (e.target.closest('.tl-pbar,.tl-coin')) return; if (!PJ.adj) montrerBarre(!pj.classList.contains('ui')); });
    pj.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !PJ.adj && !pj.classList.contains('ui')) montrerBarre(true); });
    let tire = -1;
    pj.querySelectorAll('.tl-coin').forEach((s, i) => {
      s.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); tire = i; s.setPointerCapture(e.pointerId); });
      s.addEventListener('pointermove', (e) => { if (tire !== i) return; PJ.c[i] = [e.clientX / innerWidth, e.clientY / innerHeight]; appliquer(); });
      s.addEventListener('pointerup', () => { if (tire === i) { tire = -1; garderCoins(); } });
    });

    return () => {
      cancelAnimationFrame(raf); fermer(); clearTimeout(PJ.t);
      removeEventListener('keydown', touche, true); removeEventListener('resize', redim); document.removeEventListener('fullscreenchange', sortiePlein);
      offMic(); offPitch(); offNotes(); clearInterval(minBonjour); canalTelidon?.removeEventListener('message', recoit); if (groove) clearInterval(groove); document.body.classList.remove('tl-seul');
      if (anApp) { try { finalOut().disconnect(anApp); } catch { /* déjà débranché */ } anApp = null; }
    };
  },
};
