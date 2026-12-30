// L'œil de « Mon corps » : tout le calcul des images vit ici, dans un ouvrier à part, pour que ni le son ni l'écran ne l'attendent.
// Deux chemins, un même résultat (33 points du corps et sa silhouette) :
//  - la caméra : MediaPipe, version légère, une seule personne ;
//  - la Kinect (ou la démo) : la silhouette de profondeur du labo Kinect (profondeur.js et ombre.js, repris tels quels).
// Aucune image n'est gardée ni envoyée.
/* global importScripts */
const L = 160, H = 120, CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
const MODELE = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const dire = (m, t) => postMessage(m, t || []);

// La silhouette pour l'écran : deux flous d'un même masque (le bord net, le halo large), un octet chacun.
const plein = new Float32Array(L * H), fin = new Float32Array(L * H), large = new Float32Array(L * H), tmp = new Float32Array(L * H);
function flou(src, dst, r) {
  const k = 1 / (2 * r + 1);
  for (let y = 0; y < H; y++) { const o = y * L; let s = 0; for (let x = -r; x <= r; x++) s += src[o + Math.min(L - 1, Math.max(0, x))]; for (let x = 0; x < L; x++) { tmp[o + x] = s * k; s += src[o + Math.min(L - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; } }
  for (let x = 0; x < L; x++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[Math.min(H - 1, Math.max(0, y)) * L + x]; for (let y = 0; y < H; y++) { dst[y * L + x] = s * k; s += tmp[Math.min(H - 1, y + r + 1) * L + x] - tmp[Math.max(0, y - r) * L + x]; } }
}
function silhouette() {
  flou(plein, fin, 1); flou(fin, fin, 1); flou(plein, large, 6); flou(large, large, 6);
  const o = new Uint8Array(L * H * 2); for (let i = 0; i < L * H; i++) { o[i * 2] = fin[i] * 255; o[i * 2 + 1] = large[i] * 255; } return o;
}
function envoyer(os, vrai) { const m = silhouette(); dire({ t: 'corps', os, m, vrai, ms: cout }, [m.buffer]); }

// ---------- La caméra ----------
let poses = null, creux = 0, cout = 0, moteur = 'GPU', change = false;
async function creer(delegate) {
  const { FilesetResolver, PoseLandmarker } = await import(`${CDN}/vision_bundle.mjs`);
  const f = await FilesetResolver.forVisionTasks(`${CDN}/wasm`);
  const p = await PoseLandmarker.createFromOptions(f, { baseOptions: { modelAssetPath: MODELE, delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5, outputSegmentationMasks: true });
  moteur = delegate; return p;
}
async function ouvrirPoses() { try { poses = await creer('GPU'); } catch { poses = await creer('CPU'); } dire({ t: 'pret', moteur }); }
// Pas de silhouette? On l'esquisse à partir des points du corps, pour que la personne se voie quand même.
function esquisser(os) {
  const p = (i) => [os[i].x / 2, os[i].y / 2], mi = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], e = Math.max(8, Math.hypot(p(11)[0] - p(12)[0], p(11)[1] - p(12)[1])), S = mi(p(11), p(12)), F = mi(p(23), p(24)), T = p(0);
  const traits = [[T, [T[0], T[1] - e * 0.12], 0.3], [T, S, 0.15], [p(11), p(12), 0.17], [mi(p(11), S), mi(p(23), F), 0.32], [mi(p(12), S), mi(p(24), F), 0.32], [p(23), p(24), 0.26]]; for (const k of [0, 1]) traits.push([p(11 + k), p(13 + k), 0.15], [p(13 + k), p(15 + k), 0.11], [p(15 + k), p(19 + k), 0.12], [p(23 + k), p(25 + k), 0.2], [p(25 + k), p(27 + k), 0.14]);
  for (const [a, b, r0] of traits) { const r = r0 * e, u = b[0] - a[0], v = b[1] - a[1], l = u * u + v * v || 1; for (let y = Math.max(0, Math.min(a[1], b[1]) - r | 0); y <= Math.min(H - 1, Math.max(a[1], b[1]) + r); y++) for (let x = Math.max(0, Math.min(a[0], b[0]) - r | 0); x <= Math.min(L - 1, Math.max(a[0], b[0]) + r); x++) { const t = Math.min(1, Math.max(0, ((x - a[0]) * u + (y - a[1]) * v) / l)); if ((x - a[0] - u * t) ** 2 + (y - a[1] - v * t) ** 2 < r * r) plein[y * L + x] = 1; } }
}
function regarder(image) {
  const t0 = performance.now(); let os = null; let n = 0;
  poses.detectForVideo(image, t0, (r) => {
    const p = r.landmarks[0]; if (p) os = p.map((q) => ({ x: q.x * 320, y: q.y * 240, v: q.visibility ?? 1 }));
    const M = r.segmentationMasks?.[0]; plein.fill(0);
    if (M) { const a = M.getAsFloat32Array(), w = M.width, h = M.height; for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { const v = a[((y + 0.5) * h / H | 0) * w + ((x + 0.5) * w / L | 0)]; plein[y * L + x] = v; if (v > 0.5) n++; } }
  });
  if (os && !n) esquisser(os);
  image.close(); cout += (performance.now() - t0 - cout) * 0.1;
  // Certaines cartes graphiques trouvent le corps mais rendent une silhouette vide : on refait le calcul sans elles.
  if (os && !n) { if (++creux > 3 && moteur === 'GPU' && !change) { change = true; creer('CPU').then((p) => { const v = poses; poses = p; v.close(); }).catch(() => {}); } } else creux = 0;
  envoyer(os, true);
}

// ---------- La profondeur ----------
let P = null, garde = 0, minuterie = 0, sim = 0;
const demandes = new Map(); let nd = 0;
async function charger() {
  if (P) return;
  // profondeur.js a été écrit pour une page : on lui prête le strict nécessaire. Les images de la Kinect sont demandées par la
  // page elle-même (c'est elle qui a la permission de parler au Mac), puis passées ici.
  self.document = { hidden: false, createElement: () => new OffscreenCanvas(320, 240) };
  const vrai = self.fetch.bind(self);
  self.fetch = (u, o) => (/^http:\/\/127\.0\.0\.1/.test(u) ? new Promise((ok, non) => { const id = ++nd; demandes.set(id, [ok, non]); dire({ t: 'image?', id, u }); o?.signal?.addEventListener('abort', () => { if (demandes.delete(id)) non(new Error('trop long')); }); }) : vrai(u, o));
  P = await import('./profondeur.js');
}
function suivreCorps() {
  clearInterval(minuterie); minuterie = setInterval(() => {
    if (!P.nouvelle) return; P.vu();
    const l = P.corps.filter((c) => c.os), c = l.find((q) => q.id === garde) || l.sort((a, b) => b.n - a.n)[0]; garde = c?.id || 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { const k = y * 2 * 320 + x * 2; plein[y * L + x] = (P.masque[k] + P.masque[k + 1] + P.masque[k + 320] + P.masque[k + 321]) / 4; }
    envoyer(c ? c.os.map((q) => ({ x: q.x, y: q.y, v: q.v })) : null, true);
  }, 8);
}
// La démo : une personne inventée, vue comme par la Kinect. Elle passe par la même reconnaissance que les vraies.
const TOUR = 34, doux = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, entre = (t, a, b, m = 1.1) => doux(a, a + m, t) * (1 - doux(b - m, b, t));
// Une silhouette aux proportions d'une vraie personne : épaules plus larges que les hanches, jambes séparées, coudes un peu pliés.
function figure(x, y, s, prof, aD, aG) {
  const m = (a, b, c, e, r) => [x + a * s, y + b * s, x + c * s, y + e * s, r * s, prof], l = [m(0, -1.02, 0, -0.97, 0.072), m(0, -0.95, 0, -0.85, 0.042), m(-0.1, -0.795, 0.1, -0.795, 0.056), m(-0.045, -0.72, -0.03, -0.55, 0.088), m(0.045, -0.72, 0.03, -0.55, 0.088), m(-0.045, -0.48, 0.045, -0.48, 0.082)];
  for (const k of [-1, 1]) { const a = k < 0 ? aD : aG, ex = 0.135 + Math.cos(a) * 0.21, ey = -0.795 - Math.sin(a) * 0.21, f = a + 0.22 * Math.sign(a + 0.4), hx = ex + Math.cos(f) * 0.23, hy = ey - Math.sin(f) * 0.23; l.push(m(k * 0.062, -0.46, k * 0.085, -0.25, 0.057), m(k * 0.085, -0.25, k * 0.1, -0.02, 0.04), m(k * 0.1, -0.01, k * 0.125, 0, 0.034), m(k * 0.135, -0.795, k * ex, ey, 0.038), m(k * ex, ey, k * hx, hy, 0.029), m(k * hx, hy, k * (hx + Math.cos(f) * 0.03), hy - Math.sin(f) * 0.03, 0.036)); }
  return l;
}
function pose(t) {
  const o = entre(t, 3, 11, 1.8) + entre(t, 27, 33, 1.4), d = entre(t, 12, 18) + entre(t, 28, 32), g = entre(t, 19.5, 25), b = Math.sin(t * 1.7) * 0.03;
  const angle = (l) => -1.36 + o * 1.4 + l * (2.62 - o * 1.75) + b; // -1,36 : pendant ; 0 : à l'horizontale ; 1,26 : vers le haut
  return figure(160 + Math.sin(t * 0.6) * 4, 228, 178, 90, angle(d), angle(g)); // la droite de la personne est à gauche de l'image
}
async function demo() {
  await charger(); P.raz('demo'); suivreCorps(); let i = 0; const t0 = performance.now(); clearInterval(sim);
  sim = setInterval(() => { const t = ((performance.now() - t0) / 1000) % TOUR; P.simuler(++i < 15 ? [] : pose(t)); P.analyser(0.04); }, 40);
}

onmessage = async ({ data: d }) => {
  try {
    if (d.t === 'camera') await ouvrirPoses();
    else if (d.t === 'photo') { if (poses) regarder(d.image); else d.image.close(); }
    else if (d.t === 'kinect') { await charger(); await P.brancher((m) => dire({ t: 'mot', m })); suivreCorps(); dire({ t: 'pret' }); }
    else if (d.t === 'demo') { await demo(); dire({ t: 'pret' }); }
    else if (d.t === 'image') { const q = demandes.get(d.id); demandes.delete(d.id); if (q) { if (d.blob) q[0](new Response(d.blob)); else q[1](new Error('rien')); } }
  } catch (e) { dire({ t: 'erreur', de: d.t, m: String(e?.message || e) }); }
};
