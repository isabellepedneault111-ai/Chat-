// L'écran Telidon : un affichage façon vidéotex canadien de 1981. Des formes vectorielles (NAPLPS) tracées pixel
// par pixel sur fond noir, avec une palette de 16 couleurs, qui réagissent en direct au son : celui de Diapason
// (cette fenêtre et les autres onglets), le micro et les instruments branchés.
//  - le tracé accélère avec le volume ;
//  - les couleurs s'éclairent avec les basses ;
//  - la table de couleurs tourne sur les temps forts.
// Plein écran pour la projection, avec les 4 coins ajustables (mapping), ou une fenêtre à part pour le projecteur.
import { audio, out, drums, bass } from '../audio.js';
import { store } from '../ui.js';
import { oreilleSortie, mesurer, canalTelidon } from '../telidon-son.js';

// La palette : 16 couleurs, 3 bits par canal (0..7), comme la table de couleurs d'un décodeur.
const PAL0 = [[0, 0, 0], [7, 7, 7], [4, 4, 4], [2, 2, 2], [7, 0, 0], [7, 3, 0], [7, 7, 0], [3, 7, 0], [0, 5, 1], [0, 7, 7], [2, 4, 7], [0, 0, 7], [0, 0, 3], [3, 0, 5], [4, 2, 0], [7, 6, 4]];
const RES = [[256, 192, '256 × 192 (d’époque)'], [320, 240, '320 × 240'], [512, 384, '512 × 384 (fin)']];
const BAUDS = [300, 1200, 2400, 4800, 9600];

// ---------- Rasterisation des primitives (comme un décodeur : des instructions deviennent des pixels) ----------
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
function ligne(x0, y0, x1, y1, o) { x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0; const dx = Math.abs(x1 - x0); const sx = x0 < x1 ? 1 : -1; const dy = -Math.abs(y1 - y0); const sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (;;) { o.push(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } return o; }
function trait(pts, ferme, o = []) { const q = ferme ? [...pts, pts[0]] : pts; for (let i = 1; i < q.length; i++) ligne(q[i - 1][0], q[i - 1][1], q[i][0], q[i][1], o); return o; }
function remplir(pts, W, H, motif) {
  const o = []; let a = Infinity; let b = -Infinity; pts.forEach((p) => { a = Math.min(a, p[1]); b = Math.max(b, p[1]); });
  for (let y = cl(Math.floor(a), 0, H - 1); y <= cl(Math.ceil(b), 0, H - 1); y++) {
    const yc = y + 0.5; const xs = [];
    for (let i = 0; i < pts.length; i++) { const p = pts[i]; const q = pts[(i + 1) % pts.length]; if ((p[1] <= yc && q[1] > yc) || (q[1] <= yc && p[1] > yc)) xs.push(p[0] + ((yc - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); }
    xs.sort((u, v) => u - v);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = cl(Math.ceil(xs[k] - 0.5), 0, W - 1); x <= cl(Math.floor(xs[k + 1] - 0.5), 0, W - 1); x++) if (motifOk(motif, x, y, W)) o.push(x, y);
  }
  return o;
}
function motifOk(m, x, y, W) { if (!m) return true; const s = Math.max(1, Math.round(W / 256)); const X = Math.floor(x / s); const Y = Math.floor(y / s); return m === 1 ? X % 4 === 0 : m === 2 ? Y % 3 === 0 : m === 3 ? (X % 4 === 0 || Y % 4 === 0) : (X + Y) % 2 === 0; }
const cercle = (cx, cy, r, n = 0) => { const k = n || Math.max(16, Math.ceil(r * 1.6)); return [...Array(k)].map((_, i) => [cx + r * Math.cos((i / k) * 2 * Math.PI), cy + r * Math.sin((i / k) * 2 * Math.PI)]); };
// Une instruction → la liste ordonnée de ses pixels.
function pixels(c, W, H) {
  const P = (c.p || []).map(([x, y]) => [x * (W - 1), y * (H - 1)]);
  switch (c.t) {
    case 'efface': { const o = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o.push(x, y); return o; }
    case 'rect': { const [a, b] = P; const R = [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]]; return c.plein ? remplir(R, W, H, c.motif) : trait(R, true); }
    case 'poly': return c.plein ? remplir(P, W, H, c.motif) : trait(P, true);
    case 'ligne': return trait(P, false);
    case 'cercle': { const pts = cercle(P[0][0], P[0][1], c.r * (W - 1)); return c.plein ? remplir(pts, W, H, c.motif) : trait(pts, true); }
    case 'arc': { const r = c.r * (W - 1); const k = Math.max(12, Math.ceil(r)); const pts = [...Array(k + 1)].map((_, i) => { const a = c.a0 + ((c.a1 - c.a0) * i) / k; return [P[0][0] + r * Math.cos(a), P[0][1] + r * Math.sin(a)]; }); return trait(pts, false); }
    default: return [];
  }
}

// ---------- Les compositions : une « page » Telidon = une suite d'instructions ----------
const R = Math.random; const choix = (L) => L[Math.floor(R() * L.length)];
function composer(onde) {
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

export default {
  id: 'telidon',
  mount(el) {
    const projo = window.name === 'telidon-projo'; // la fenêtre ouverte pour le projecteur
    const R0 = { res: store.get('telidonRes', 0), vitesse: true, basses: true, palette: true, sens: store.get('telidonSens', 5), crt: store.get('telidonCrt', true) };
    let W; let H; let fb; let img; let ctx; let file = []; let enCours = null; let attente = 0; let rot = 0; let raf = 0; let pixParSec = 0;
    const son = { lvl: 0, bass: 0, moy: 0.05, dernier: 0, loin: { lvl: 0, bass: 0, t: 0 } };
    let micro = null; let micAn = null; let groove = null; const onde = new Float32Array(64);

    el.innerHTML = `
      <div class="mod-head ${projo ? 'tl-cache' : ''}"><div><p class="eyebrow">Jouer · Telidon</p><h1>L’écran Telidon.</h1>
        <p class="muted">Un affichage façon vidéotex canadien de 1981 : des formes tracées point par point, 16 couleurs, et le son qui les pilote. Le tracé accélère avec le volume, les couleurs s’éclairent avec les basses, la palette tourne sur les temps forts.</p></div></div>
      <div class="tl-ecran ${R0.crt ? 'crt' : ''}"><div class="tl-verre"><canvas class="tl-cv" aria-label="Écran Telidon"></canvas></div>
        <div class="tl-poignees">${[0, 1, 2, 3].map((i) => `<span class="tl-h" data-h="${i}"></span>`).join('')}</div>
        <div class="tl-barre-p"><button data-t="coins">Ajuster les coins</button><button data-t="recentrer">Recentrer</button><button data-t="nouvelle">Nouvelle image</button><button data-t="quitter">Quitter le plein écran</button></div></div>
      <p class="tl-etat" aria-live="polite"><span class="tl-led"></span><span class="tl-debit">En attente d’un son…</span></p>
      <div class="tl-ctrl ${projo ? 'tl-projo-ctrl' : ''}">
        <div class="tl-rang"><b>Le son</b>
          <button data-t="micro" aria-pressed="false">Micro / instrument</button>
          <button data-t="groove" aria-pressed="false">Groove d’essai</button>
          <span class="tl-note">Le son de Diapason (cet onglet et les autres) est toujours écouté.</span></div>
        <div class="tl-rang"><b>Les effets</b>
          <label><input type="checkbox" data-fx="vitesse" checked> Le tracé accélère avec le volume</label>
          <label><input type="checkbox" data-fx="basses" checked> Les couleurs s’éclairent avec les basses</label>
          <label><input type="checkbox" data-fx="palette" checked> La palette tourne sur les temps forts</label>
          <label class="tl-sens">Sensibilité <input type="range" min="1" max="10" value="${R0.sens}" data-sens aria-label="Sensibilité"></label></div>
        <div class="tl-rang"><b>La projection</b>
          <button class="tl-pri" data-t="plein">Plein écran</button>
          <button data-t="fenetre">Ouvrir sur le projecteur (nouvelle fenêtre)</button>
          <button data-t="nouvelle">Nouvelle image</button>
          <label>Résolution <select data-res>${RES.map((r, i) => `<option value="${i}" ${i === R0.res ? 'selected' : ''}>${r[2]}</option>`).join('')}</select></label>
          <label><input type="checkbox" data-crt ${R0.crt ? 'checked' : ''}> Effet écran cathodique</label></div>
        <p class="tl-note">Plein écran : C ajuste les 4 coins (pour projeter sur un mur, une boîte, un angle), R recentre, Espace lance une nouvelle image, Échap sort. La fenêtre « projecteur » se glisse sur le 2e écran : elle réagit au son des autres onglets de Diapason (le Cercle, le Chantier, la Chanson…).</p>
      </div>`;
    if (projo) document.body.classList.add('tl-seul');
    const cv = el.querySelector('.tl-cv'); const ecran = el.querySelector('.tl-ecran');
    function taille() { [W, H] = RES[R0.res]; cv.width = W; cv.height = H; ctx = cv.getContext('2d'); fb = new Uint8Array(W * H); img = ctx.createImageData(W, H); file = []; enCours = null; nouvelle(); }

    // ---------- Le son ----------
    const maSortie = oreilleSortie();
    const bonjour = () => { try { canalTelidon?.postMessage({ t: 'bonjour', de: canalTelidon.id }); } catch { /* rien */ } };
    const minBonjour = setInterval(bonjour, 1000); bonjour();
    const recoit = (e) => { if (e.data?.t === 'son') { son.loin = { lvl: e.data.lvl, bass: e.data.bass, t: performance.now() }; } };
    canalTelidon?.addEventListener('message', recoit);
    function ecouter() {
      const a = mesurer(maSortie); const b = micAn ? mesurer(micAn) : { lvl: 0, bass: 0 }; const l = performance.now() - son.loin.t < 500 ? son.loin : { lvl: 0, bass: 0 };
      const s = 0.4 + R0.sens / 5; const lvl = Math.min(1, Math.max(a.lvl, b.lvl * 1.4, l.lvl) * s); const bas = Math.min(1, Math.max(a.bass, b.bass, l.bass) * s * 0.9);
      son.lvl += (lvl - son.lvl) * 0.35; son.bass += (bas - son.bass) * 0.5; son.moy = son.moy * 0.97 + bas * 0.03;
      // Un temps fort : les basses sautent au-dessus de leur moyenne
      const t = performance.now(); if (bas > son.moy * 1.35 + 0.06 && t - son.dernier > 260) { son.dernier = t; return true; }
      // L'onde de l'instant (pour les compositions)
      const src = micAn && b.lvl > a.lvl ? micAn : maSortie; const buf = new Float32Array(src.fftSize); src.getFloatTimeDomainData(buf); const pas = Math.floor(buf.length / onde.length); for (let i = 0; i < onde.length; i++) onde[i] = Math.max(-1, Math.min(1, buf[i * pas] * 4));
      return false;
    }
    async function basculerMicro(b) {
      if (micro) { micro.getTracks().forEach((x) => x.stop()); micro = null; micAn = null; b.setAttribute('aria-pressed', 'false'); b.classList.remove('on'); return; }
      try {
        micro = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        const c = audio(); micAn = c.createAnalyser(); micAn.fftSize = 1024; micAn.smoothingTimeConstant = 0.55; c.createMediaStreamSource(micro).connect(micAn);
        b.setAttribute('aria-pressed', 'true'); b.classList.add('on');
      } catch { /* l'aide du micro s'affiche toute seule */ }
    }
    // Un groove d'essai (batterie + basse), joué par Diapason lui-même : de quoi voir l'écran réagir tout de suite.
    function basculerGroove(b) {
      if (groove) { clearInterval(groove.timer); groove = null; b.setAttribute('aria-pressed', 'false'); b.classList.remove('on'); return; }
      const c = audio(); const d = 60 / 104 / 2; const basse = [40, 40, 43, 45]; let prochain = c.currentTime + 0.1; let pas = 0;
      const k = drums.kickOrigine || drums.kick; const sn = drums.snareOrigine || drums.snare; const ht = drums.hatOrigine || drums.hat;
      groove = { timer: setInterval(() => { while (prochain < c.currentTime + 0.25) { const p = pas % 8; const m = Math.floor(pas / 8) % 4; if (p === 0 || p === 3 || p === 5) k(prochain, 0.9); if (p === 2 || p === 6) sn(prochain, 0.6); ht(prochain, p % 2 ? 0.2 : 0.35); if (p % 2 === 0) bass(440 * 2 ** ((basse[m] - 69) / 12), prochain, d * 1.6, 0.5); prochain += d; pas++; } }, 30) };
      b.setAttribute('aria-pressed', 'true'); b.classList.add('on');
    }

    // ---------- Le tracé ----------
    function nouvelle() {
      file = composer([...onde]).map((c) => ({ c: c.c, px: pixels(c, W, H), i: 0, efface: c.t === 'efface' })); enCours = null; attente = 0;
    }
    let tDernier = performance.now(); let compte = 0; let tCompte = performance.now();
    function image(t) {
      const dt = Math.min(0.1, (t - tDernier) / 1000); tDernier = t;
      const fort = ecouter();
      if (fort && R0.palette) rot = (rot + 1) % 12;
      // Le débit : lent au repos (comme un modem à 1200 bit/s), jusqu'à 12 fois plus vite quand ça joue fort
      const base = (W * H) / 9; const vite = R0.vitesse ? 1 + son.lvl * 11 : 1; let n = Math.floor(base * vite * dt) + 1;
      while (n > 0) {
        if (!enCours) { enCours = file.shift(); if (!enCours) break; }
        const fin = Math.min(enCours.px.length / 2, enCours.i + (enCours.efface ? n * 6 : n));
        for (let i = enCours.i; i < fin; i++) fb[enCours.px[2 * i + 1] * W + enCours.px[2 * i]] = enCours.c;
        const fait = fin - enCours.i; n -= enCours.efface ? Math.ceil(fait / 6) : fait; compte += fait; enCours.i = fin;
        if (enCours.i >= enCours.px.length / 2) enCours = null;
      }
      if (!enCours && !file.length) { attente += dt; if (attente > 2.5 - son.lvl * 1.5) nouvelle(); }
      // L'affichage : la table de couleurs tourne (le noir reste noir), et s'éclaire avec les basses
      // Seules les 12 couleurs vives tournent (le noir, le blanc et les gris restent) ; l'éclat va au plus à mi-chemin du blanc.
      const eclat = R0.basses ? Math.min(0.5, son.bass * 0.6) : 0;
      const P = PAL0.map((q, i) => { const s = i < 4 ? q : PAL0[4 + ((i - 4 + rot) % 12)]; return s.map((v) => Math.round(((v + (7 - v) * eclat * (i === 0 ? 0.12 : 1)) * 255) / 7)); });
      const d = img.data; for (let i = 0, j = 0; i < fb.length; i++, j += 4) { const q = P[fb[i]]; d[j] = q[0]; d[j + 1] = q[1]; d[j + 2] = q[2]; d[j + 3] = 255; }
      ctx.putImageData(img, 0, 0);
      if (t - tCompte > 500) { pixParSec = (compte / (t - tCompte)) * 1000; compte = 0; tCompte = t; const baud = BAUDS.reduce((a, b2) => (Math.abs(b2 - pixParSec / 3) < Math.abs(a - pixParSec / 3) ? b2 : a)); const e = el.querySelector('.tl-debit'); if (e) e.textContent = son.lvl > 0.02 ? `Réception · environ ${baud.toLocaleString('fr-CA')} bit/s · volume ${Math.round(son.lvl * 100)} %` : 'Réception lente · faites du son (micro, groove d’essai, ou Diapason dans un autre onglet)'; ecran.classList.toggle('rx', son.lvl > 0.02); }
      raf = requestAnimationFrame(image);
    }

    // ---------- Plein écran et mapping (les 4 coins) ----------
    let coins = store.get('telidonCoins', null); let ajuste = false;
    function coinsDefaut() { const vw = innerWidth; const vh = innerHeight; const s = Math.min(vw / 4, vh / 3); const w = 4 * s; const h = 3 * s; const x = (vw - w) / 2; const y = (vh - h) / 2; return [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]; }
    const adj = (m) => [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
    const mul = (a, b) => { const c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 3; k++) s += a[3 * i + k] * b[3 * k + j]; c[3 * i + j] = s; } return c; };
    const mulV = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
    const basis = (p) => { const m = [p[0][0], p[1][0], p[2][0], p[0][1], p[1][1], p[2][1], 1, 1, 1]; const v = mulV(adj(m), [p[3][0], p[3][1], 1]); return mul(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); };
    function appliquerCoins() {
      const plein = document.fullscreenElement === ecran || ecran.classList.contains('plein');
      const verre = ecran.querySelector('.tl-verre');
      if (!plein) { verre.style.transform = ''; verre.style.width = ''; verre.style.height = ''; return; }
      if (!coins) coins = coinsDefaut();
      const w = 1000; const h = 750; verre.style.width = `${w}px`; verre.style.height = `${h}px`;
      const t = mul(basis(coins), adj(basis([[0, 0], [w, 0], [0, h], [w, h]]))); for (let i = 0; i < 9; i++) t[i] /= t[8];
      verre.style.transform = `matrix3d(${t[0]},${t[3]},0,${t[6]},${t[1]},${t[4]},0,${t[7]},0,0,1,0,${t[2]},${t[5]},0,${t[8]})`;
      ecran.querySelectorAll('.tl-h').forEach((hd, i) => { hd.style.left = `${coins[i][0]}px`; hd.style.top = `${coins[i][1]}px`; });
    }
    async function pleinEcran() {
      ecran.classList.add('plein'); try { await (ecran.requestFullscreen || ecran.webkitRequestFullscreen)?.call(ecran); } catch { /* le navigateur refuse : la page reste en grand */ }
      appliquerCoins();
    }
    function sortir() { if (document.fullscreenElement) document.exitFullscreen?.(); ecran.classList.remove('plein', 'ajuste', 'ui'); ajuste = false; appliquerCoins(); }
    const surPlein = () => { if (!document.fullscreenElement && ecran.classList.contains('plein') && !projo) { ecran.classList.remove('plein', 'ajuste', 'ui'); ajuste = false; } appliquerCoins(); };
    document.addEventListener('fullscreenchange', surPlein); addEventListener('resize', appliquerCoins);
    let glisse = null;
    ecran.addEventListener('pointerdown', (e) => {
      const h = e.target.closest('.tl-h'); if (h && ajuste) { glisse = +h.dataset.h; h.setPointerCapture(e.pointerId); e.preventDefault(); return; }
      if (ecran.classList.contains('plein') && !e.target.closest('button')) { ecran.classList.toggle('ui'); }
    });
    ecran.addEventListener('pointermove', (e) => { if (glisse == null) return; coins[glisse] = [e.clientX, e.clientY]; appliquerCoins(); });
    ecran.addEventListener('pointerup', () => { if (glisse != null) { store.set('telidonCoins', coins); glisse = null; } });
    const clavier = (e) => {
      if (!ecran.classList.contains('plein')) return; const k = e.key.toLowerCase();
      if (k === 'c') { ajuste = !ajuste; ecran.classList.toggle('ajuste', ajuste); }
      if (k === 'r') { coins = coinsDefaut(); store.set('telidonCoins', null); appliquerCoins(); }
      if (k === ' ') { e.preventDefault(); nouvelle(); }
      if (k === 'escape') sortir();
    };
    addEventListener('keydown', clavier);

    // ---------- Les boutons ----------
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-t]'); if (!b) return; const t = b.dataset.t;
      if (t === 'micro') basculerMicro(b);
      if (t === 'groove') basculerGroove(b);
      if (t === 'nouvelle') nouvelle();
      if (t === 'plein') pleinEcran();
      if (t === 'quitter') sortir();
      if (t === 'coins') { ajuste = !ajuste; ecran.classList.toggle('ajuste', ajuste); }
      if (t === 'recentrer') { coins = coinsDefaut(); store.set('telidonCoins', null); appliquerCoins(); }
      if (t === 'fenetre') { const w = window.open(location.href, 'telidon-projo', 'popup,width=1024,height=768'); if (!w) alert('Le navigateur a bloqué la fenêtre : autorisez les fenêtres surgissantes pour ce site.'); }
    });
    el.addEventListener('change', (e) => {
      const f = e.target.dataset.fx; if (f) R0[f] = e.target.checked;
      if (e.target.dataset.res != null) { R0.res = +e.target.value; store.set('telidonRes', R0.res); taille(); }
      if (e.target.dataset.crt != null) { R0.crt = e.target.checked; store.set('telidonCrt', R0.crt); ecran.classList.toggle('crt', R0.crt); }
    });
    el.addEventListener('input', (e) => { if (e.target.dataset.sens != null) { R0.sens = +e.target.value; store.set('telidonSens', R0.sens); } });

    taille(); raf = requestAnimationFrame(image);
    return () => {
      cancelAnimationFrame(raf); clearInterval(minBonjour); canalTelidon?.removeEventListener('message', recoit);
      if (micro) micro.getTracks().forEach((x) => x.stop()); if (groove) clearInterval(groove.timer);
      document.removeEventListener('fullscreenchange', surPlein); removeEventListener('resize', appliquerCoins); removeEventListener('keydown', clavier);
      document.body.classList.remove('tl-seul'); if (document.fullscreenElement) document.exitFullscreen?.();
    };
  },
};
