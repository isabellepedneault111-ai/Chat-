// Le traitement du son de « Mon corps », calculé dans le fil du son : rien de ce qui se passe à l'écran ne peut le faire craquer.
//   sortie 0 : le son lui-même (géant, sous l'eau, largeur)     sortie 1 : le chœur     sortie 2 : la note suspendue
// Chaque réglage glisse vers sa cible (jamais de saut), et rien n'est enregistré : la mémoire ne garde qu'une seconde et demie.
const TAILLE = 65536, MASQUE = TAILLE - 1;

// Changer la hauteur sans changer la vitesse : des grains qui se chevauchent, chacun calé sur l'onde du précédent (SOLA).
class Hauteur {
  constructor(sr, ratio, vib = 0) { this.sr = sr; this.g = Math.round(sr * 0.046) & ~1; this.r = ratio; this.vib = vib; this.ph = vib * 9; this.a = { p: 0, i: 0, on: false }; this.b = { p: 0, i: 0, on: false }; this.n = 0; this.fen = new Float32Array(this.g); for (let i = 0; i < this.g; i++) this.fen[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / this.g); this.cherche = Math.round(sr * 0.0125); this.n = Math.round((this.g / 2) * ((vib * 0.37) % 1)); }
  caler(buf, w, avant) {
    const base = w - Math.max(0, (this.r * 1.01 - 1) * this.g) - 300 - this.cherche; if (!avant) return base + this.cherche;
    const essai = (o, pas) => { let s = 0, e = 1e-9; for (let k = 0; k < 480; k += pas) { const x = buf[(base + o + k) & MASQUE]; s += x * buf[(avant + k) & MASQUE]; e += x * x; } return s / Math.sqrt(e); };
    let m = -1e9, q = 0; for (let o = 0; o <= this.cherche; o += 6) { const v = essai(o, 6); if (v > m) { m = v; q = o; } }
    const c = q; for (let o = Math.max(0, c - 5); o <= c + 5; o++) { const v = essai(o, 2) ; if (v > m * 1.0001 || o === Math.max(0, c - 5)) { m = v; q = o; } }
    return base + q;
  }
  // w : la position d'écriture au premier échantillon du bloc
  ajouter(buf, w, out, n, gain0, gain1) {
    this.ph += n / this.sr; const r = this.r * (this.vib ? 1 + 0.0028 * Math.sin(this.ph * (4.6 + this.vib * 0.5)) + 0.0016 * Math.sin(this.ph * 0.7 + this.vib) : 1);
    for (let i = 0; i < n; i++) {
      if (this.n <= 0) { const [vieux, neuf] = this.a.on && this.a.i < this.g ? [this.a, this.b] : [this.b, this.a]; neuf.p = this.caler(buf, w + i, vieux.on && vieux.i < this.g ? Math.round(vieux.p) : 0); neuf.i = 0; neuf.on = true; this.n = this.g / 2; }
      this.n--; let s = 0;
      for (const v of [this.a, this.b]) { if (!v.on || v.i >= this.g) continue; const k = Math.floor(v.p), f = v.p - k, y0 = buf[(k - 1) & MASQUE], y1 = buf[k & MASQUE], y2 = buf[(k + 1) & MASQUE], y3 = buf[(k + 2) & MASQUE], c1 = 0.5 * (y2 - y0), c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3, c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2); s += (((c3 * f + c2) * f + c1) * f + y1) * this.fen[v.i]; v.p += r; v.i++; }
      out[i] += s * (gain0 + ((gain1 - gain0) * i) / n);
    }
  }
}

// La note suspendue : on retient les couleurs d'un instant (son spectre) et on les fait durer, avec des phases toujours neuves.
class Suspendu {
  constructor(sr) {
    const N = this.N = sr > 60000 ? 16384 : 8192; this.pas = N / 4; this.re = new Float32Array(N); this.im = new Float32Array(N); this.mg = new Float32Array(N / 2); this.md = new Float32Array(N / 2);
    this.fen = new Float32Array(N); this.cos = new Float32Array(N / 2); this.sin = new Float32Array(N / 2); this.rev = new Uint32Array(N); const b = Math.log2(N);
    for (let i = 0; i < N; i++) { this.fen[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N); let r = 0; for (let k = 0; k < b; k++) if (i & (1 << k)) r |= 1 << (b - 1 - k); this.rev[i] = r; }
    for (let i = 0; i < N / 2; i++) { this.cos[i] = Math.cos((2 * Math.PI * i) / N); this.sin[i] = -Math.sin((2 * Math.PI * i) / N); }
    this.og = new Float32Array(N); this.od = new Float32Array(N); this.k = 0; this.plein = false; this.reste = 0; this.etape = 0;
  }
  fft() { const { re, im, rev, cos, sin, N } = this; for (let i = 0; i < N; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let s = 2; s <= N; s <<= 1) { const h = s >> 1, q = N / s; for (let i = 0; i < N; i += s) for (let j = 0, w = 0; j < h; j++, w += q) { const a = i + j, c = a + h, x = re[c] * cos[w] - im[c] * sin[w], y = re[c] * sin[w] + im[c] * cos[w]; re[c] = re[a] - x; im[c] = im[a] - y; re[a] += x; im[a] += y; } } }
  // Saisir, en étapes : une par bloc de son (moins de 3 ms chacun), pour ne jamais retarder le son. Six blocs en tout, 16 ms.
  // D'abord le meilleur instant parmi les derniers : fort, et proche du geste. « vide » s'il n'y avait que du silence.
  saisir(g, d, w) { this.src = [g, d, w]; this.etape = 1; this.plein = false; }
  avancer() {
    const N = this.N, [g, d, w] = this.src || [];
    if (this.etape === 1) {
      let m = 0, q = 0; for (let e = 0; e < 7; e++) { const f = w - e * 2048; let s = 0; for (let i = 1; i <= N; i += 7) { const x = g[(f - i) & MASQUE], y = d[(f - i) & MASQUE]; s += x * x + y * y; } s = Math.sqrt((s * 7) / N / 2) * (1 - e * 0.07); if (s > m) { m = s; q = f; } }
      if (m < 0.004) { this.etape = 0; return 'vide'; } for (let i = 0; i < N; i++) { const k = (q - N + i) & MASQUE; this.re[i] = g[k] * this.fen[i]; this.im[i] = d[k] * this.fen[i]; } this.etape = 2;
    } else if (this.etape === 2) { this.fft(); this.etape = 3; } else if (this.etape === 3) {
      for (let k = 1; k < N / 2; k++) { const a = this.re[k], b = this.im[k], c = this.re[N - k], e = this.im[N - k]; this.mg[k] = Math.sqrt((a + c) ** 2 + (b - e) ** 2) / 2; this.md[k] = Math.sqrt((b + e) ** 2 + (c - a) ** 2) / 2; } this.mg[0] = this.md[0] = 0;
      for (let k = 1; (k * sampleRate) / N < 70; k++) this.mg[k] = this.md[k] = 0; // le grondement de la pièce ne se suspend pas
      this.og.fill(0); this.od.fill(0); this.k = 0; this.reste = 0; this.norme = 1 / (N * 1.5 * 0.5); this.etape = 4;
    } else { // trois trames d'avance : la note suspendue est pleine dès qu'on l'entend
      this.trame(); for (let j = 0; j < this.pas; j++) { const k = (this.k + j) % N; this.og[k] = this.od[k] = 0; } this.k = (this.k + this.pas) % N; if (++this.etape > 6) { this.etape = 0; this.plein = true; return 'plein'; }
    } return '';
  }
  trame() { // une trame : amplitudes gardées, phases au hasard ; gauche dans le réel, droite dans l'imaginaire
    const { N, re, im, mg, md } = this; re[0] = im[0] = re[N / 2] = im[N / 2] = 0;
    for (let k = 1; k < N / 2; k++) { const p = Math.random() * 6.2832, r = p + (Math.random() - 0.5) * 2.2, a = mg[k] * Math.cos(p), b = mg[k] * Math.sin(p), c = md[k] * Math.cos(r), e = md[k] * Math.sin(r); re[k] = a - e; im[k] = b + c; re[N - k] = a + e; im[N - k] = c - b; }
    this.fft(); const n = this.norme * 0.82; for (let i = 0; i < N; i++) { const j = (this.k + i) % N; this.og[j] += re[i] * this.fen[i] * n; this.od[j] += im[i] * this.fen[i] * n; }
  }
  lire(o, n, gain) { // gain : fonction d'un échantillon à l'autre
    for (let i = 0; i < n; i++) { if (this.reste <= 0) { this.trame(); this.reste = this.pas; } const e = gain(); o[0][i] = this.og[this.k] * e; o[1][i] = this.od[this.k] * e; this.og[this.k] = this.od[this.k] = 0; this.k = (this.k + 1) % this.N; this.reste--; }
  }
}

registerProcessor('mon-corps', class extends AudioWorkletProcessor {
  constructor() {
    super(); this.g = new Float32Array(TAILLE); this.d = new Float32Array(TAILLE); this.m = new Float32Array(TAILLE); this.w = TAILLE; this.tmp = [new Float32Array(128), new Float32Array(128), new Float32Array(128), new Float32Array(128), new Float32Array(128)];
    this.cible = { choeur: 0, gel: 0, geant: 0, eau: 0, espace: 0 }; this.v = { ...this.cible }; this.voix = []; this.choisirVoix('voix'); this.bas = new Hauteur(sampleRate, 0.63); this.sus = new Suspendu(sampleRate); this.f = new Float32Array(8); this.duck = 0; this.gv = 0; this.lp = 0; this.coupe = 18000; this.vivant = true;
    // Un tour à vide avant de commencer : le navigateur prépare son code maintenant, pas au premier geste.
    for (let i = 0; i < TAILLE; i++) this.g[i] = this.d[i] = this.m[i] = Math.sin(i * 0.03) * 0.1; for (let k = 0; k < 6; k++) { this.sus.saisir(this.g, this.d, this.w); while (!this.sus.avancer()); } for (let k = 0; k < 160; k++) this.voix.forEach((q) => q.h.ajouter(this.m, this.w + k * 128, this.tmp[1], 128, 0, 0)); this.sus.plein = false; this.g.fill(0); this.d.fill(0); this.m.fill(0); this.tmp[1].fill(0); this.choisirVoix('voix');
    this.port.onmessage = ({ data: x }) => { if (x.fin) this.vivant = false; if (x.voix) this.choisirVoix(x.voix); if (x.duck !== undefined) this.duck = x.duck; if (x.v) { const avant = this.cible.gel; Object.assign(this.cible, x.v); if (this.cible.gel > 0 && avant === 0) this.sus.saisir(this.g, this.d, this.w); } };
  }
  // Les voix du chœur : quintes et octaves, comme le premier chant à plusieurs (l'organum) ; toujours justes, quelle que soit la note.
  // Sur une musique déjà faite d'accords, des octaves seulement : une quinte ajoutée à un accord sonnerait faux.
  choisirVoix(q) { const L = q === 'voix' ? [[0.5, 0.62, -0.25, 1], [0.7492, 0.6, 0.45, 2], [1.4983, 0.5, -0.6, 3], [2, 0.26, 0.6, 4], [1.0045, 0.5, 0, 5]] : [[2, 0.42, -0.6, 1], [0.5, 0.42, 0.1, 2], [2.009, 0.34, 0.6, 3]]; this.voix = L.map(([r, g, p, v]) => ({ h: new Hauteur(sampleRate, r, v), g, a: Math.cos(((p + 1) * Math.PI) / 4), b: Math.sin(((p + 1) * Math.PI) / 4), haut: r > 1.9 })); }
  process(ins, outs) {
    const e = ins[0], n = outs[0][0].length, G = this.g, D = this.d, M = this.m, w = this.w, v = this.v, c = this.cible, o = outs[0];
    for (let i = 0; i < n; i++) { const k = (w + i) & MASQUE; G[k] = e[0] ? e[0][i] : 0; D[k] = e[1] ? e[1][i] : G[k]; M[k] = (G[k] + D[k]) * 0.5; } this.w += n;
    const av = { ...v }, lisse = (k, ms) => { v[k] += (c[k] - v[k]) * (1 - Math.exp(-n / (sampleRate * ms * 0.001))); if (Math.abs(v[k] - c[k]) < 1e-4) v[k] = c[k]; };
    lisse('choeur', c.choeur > v.choeur ? 45 : 160); lisse('geant', 60); lisse('eau', 60); lisse('espace', 60);
    // 1. le son lui-même
    const t = this.tmp[0]; t.fill(0); if (v.geant > 0.001 || av.geant > 0.001) this.bas.ajouter(M, w, t, n, av.geant * 1.25, v.geant * 1.25);
    const eau = v.eau, coupe = 17000 * Math.pow(320 / 17000, Math.min(1, eau * 1.08)); this.coupe += (coupe - this.coupe) * 0.2; const a = 1 - Math.exp((-2 * Math.PI * Math.min(this.coupe, sampleRate * 0.45)) / sampleRate), F = this.f, net = Math.min(1, eau * 12);
    if (this.sus.etape) { const r = this.sus.avancer(); if (r) this.port.postMessage({ suspendu: r === 'plein' }); }
    const cg = this.sus.plein ? c.gel : 0, kg = 1 - Math.exp(-1 / (sampleRate * (cg > this.gv ? 0.035 : 0.22))), debut = this.gv, large = 0.35 + 0.95 * v.espace;
    for (let i = 0; i < n; i++) {
      const u = i / n, ge = av.geant + (v.geant - av.geant) * u, k = (w + i) & MASQUE; let l = G[k] * (1 - ge) + t[i], r = D[k] * (1 - ge) + t[i];
      if (net > 0) { F[0] += a * (l - F[0]); F[1] += a * (F[0] - F[1]); F[2] += a * (F[1] - F[2]); F[4] += a * (r - F[4]); F[5] += a * (F[4] - F[5]); F[6] += a * (F[5] - F[6]); l += (F[2] * (1 + eau * 0.7) - l) * net; r += (F[6] * (1 + eau * 0.7) - r) * net; } else { F[0] = F[1] = F[2] = l; F[4] = F[5] = F[6] = r; }
      this.gv += (cg - this.gv) * kg; const x = 1 - this.gv * this.duck, mi = (l + r) * 0.5, si = (l - r) * 0.5 * large; o[0][i] = (mi + si) * x; o[1][i] = (mi - si) * x;
    }
    // 2. le chœur : les voix entrent l'une après l'autre à mesure que la main monte
    if (outs[1] && (v.choeur > 0.001 || av.choeur > 0.001)) { const p = outs[1]; this.voix.forEach((q, j) => { const s = this.tmp[1]; s.fill(0); const seuil = (j / this.voix.length) * 0.55, y = (x) => { const z = Math.min(1, Math.max(0, (x - seuil) / 0.35)); return z * z * (3 - 2 * z) * q.g; }; const g0 = y(av.choeur), g1 = y(v.choeur); if (g0 + g1 < 0.0005) return; q.h.ajouter(M, w, s, n, g0, g1); for (let i = 0; i < n; i++) { let x = s[i]; if (q.haut) { q.z = (q.z || 0) + 0.32 * (x - (q.z || 0)); x = q.z; } p[0][i] += x * q.a; p[1][i] += x * q.b; } }); }
    // 3. la note suspendue
    if (outs[2] && this.sus.plein) { if (this.gv > 0.0004 || debut > 0.0004) { let z = debut; this.sus.lire(outs[2], n, () => { z += (cg - z) * kg; return z; }); } else if (c.gel === 0) this.sus.plein = false; }
    return this.vivant;
  }
});
