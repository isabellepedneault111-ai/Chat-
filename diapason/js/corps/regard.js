// Le regard de « Mon corps » : ouvre la caméra ou la Kinect, et traduit la pose en trois gestes simples, de 0 à 1.
//   bras   : les deux bras qui s'ouvrent
//   droite : la main droite qui monte au-dessus de l'épaule
//   gauche : la main gauche qui monte au-dessus de l'épaule
// L'écran est un miroir : la main droite est à droite de l'écran. « Échanger mes mains » retourne le miroir et les gestes ensemble.
import { store } from '../ui.js';

const VIRTUELLE = /obs|virtual|virtuelle|syphon|kinect/i;
const URLK = 'http://127.0.0.1:8767/profondeur.png';
const borne = (x) => Math.min(1, Math.max(0, x));
const rampe = (a, b, x) => { x = borne((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// Un filtre « 1 euro » (Casiez, Roussel et Vogel, 2012) : immobile, il ne tremble pas ; vif, il ne traîne pas.
function euro(coupe = 1.6, vif = 0.028) {
  let x = null, dx = 0; const a = (f, dt) => 1 / (1 + 1 / (2 * Math.PI * f * dt));
  return (v, dt) => { if (x === null) { x = v; return v; } const d = (v - x) / dt; dx += (d - dx) * a(1, dt); x += (v - x) * a(coupe + vif * Math.abs(dx), dt); return x; };
}

// La pose vers les gestes. Pure (aucune caméra) : c'est elle qu'on vérifie dans les essais.
export function lecteur() {
  let f = {}, U = 0, avant = 0, perdu = 9; const lev = { d: false, g: false };
  const g = { bras: 0, droite: 0, gauche: 0, vu: false, pres: false, mains: null, levee: lev };
  const raz = () => { f = {}; U = 0; };
  return (os, t, miroir) => {
    const dt = Math.min(0.2, Math.max(0.005, t - avant)); avant = t;
    const bon = os && os[11].v > 0.4 && os[12].v > 0.4;
    if (!bon) { // un instant sans corps : on tient ; plus longtemps, tout revient au repos
      perdu += dt; if (perdu > 0.6) { g.vu = false; g.mains = null; g.bras = g.droite = g.gauche = 0; lev.d = lev.g = false; raz(); } return g;
    }
    if (perdu > 0.6) raz(); perdu = 0;
    const pt = (i) => { const q = os[i]; f[i] ||= [euro(), euro()]; return { x: f[i][0](miroir ? 320 - q.x : q.x, dt), y: f[i][1](q.y, dt), v: q.v }; };
    const E = [pt(11), pt(12)], C = [pt(13), pt(14)], M = [pt(15), pt(16)], B = [pt(23), pt(24)];
    const larg = Math.hypot(E[0].x - E[1].x, E[0].y - E[1].y), tronc = Math.min(B[0].v, B[1].v) > 0.5 ? Math.hypot((E[0].x + E[1].x - B[0].x - B[1].x) / 2, (E[0].y + E[1].y - B[0].y - B[1].y) / 2) : 0;
    const u = Math.max(larg, tronc * 0.68, 14); U = U ? U + (u - U) * Math.min(1, dt * (u > U ? 3 : 0.7)) : u; // de profil, les épaules rétrécissent : on garde la carrure
    const iD = E[0].x > E[1].x ? 0 : 1; // le bras dont l'épaule est à droite de l'écran
    const bras = (i, s) => {
      const e = E[i], c = C[i]; let m = M[i]; const sort = m.x < 4 || m.x > 316 || m.y < 4;
      if (m.v < 0.35 && !sort) { if (c.v < 0.35) return { dehors: 0, haut: -1, m: null }; m = { x: e.x + (c.x - e.x) * 1.9, y: e.y + (c.y - e.y) * 1.9 }; } // main cachée : le coude dit où elle va
      return { dehors: rampe(0.42, 1.35, (s * (m.x - e.x)) / U), haut: (e.y - m.y) / U, m };
    };
    const d = bras(iD, 1), k = bras(1 - iD, -1);
    g.bras = Math.min(d.dehors, k.dehors) * 0.75 + Math.max(d.dehors, k.dehors) * 0.25; if (g.bras < 0.03) g.bras = 0;
    g.droite = rampe(0.5, 1.05, d.haut); g.gauche = rampe(0.5, 1.05, k.haut);
    // Le geste franc : il s'allume haut et s'éteint bas, pour ne jamais hésiter entre les deux.
    lev.d = lev.d ? d.haut > 0.42 : d.haut > 0.72; lev.g = lev.g ? k.haut > 0.42 : k.haut > 0.72;
    g.vu = true; g.pres = U > 125; g.mains = { d: d.m && [d.m.x / 320, d.m.y / 240], g: k.m && [k.m.x / 320, k.m.y / 240] };
    return g;
  };
}

export const autorise = async () => { for (const name of ['loopback-network', 'local-network', 'local-network-access']) try { return (await navigator.permissions.query({ name })).state === 'granted'; } catch { /* nom inconnu de cette version */ } return false; };
async function photoKinect(u, ms = 1500) { const a = new AbortController(), m = setTimeout(() => a.abort(), ms); try { const r = await fetch(u, { cache: 'no-store', signal: a.signal }); if (!r.ok) throw new Error(r.status); return await r.blob(); } finally { clearTimeout(m); } }
// La Kinect est-elle déjà en marche? On ne pose la question que si Chrome a déjà la permission : aucune fenêtre surprise.
export const kinectLa = async () => { if (!(await autorise())) return false; try { return (await photoKinect(`${URLK}?${Date.now()}`)).size > 500; } catch { return false; } };

// Ouvre un regard. sur({ g, m }) est appelé à chaque image lue : les gestes, et la silhouette à peindre.
export async function regard(source, { sur, dit = () => {}, fini = () => {} }) {
  const cle = `corps-miroir-${source}`; let miroir = store.get(cle, true), flux = null, video = null, libre = true, mort = false, derniere = performance.now();
  const lire = lecteur(), oeil = new Worker(new URL('./oeil.js', import.meta.url));
  const fermer = () => { mort = true; oeil.terminate(); flux?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); };
  const photo = async () => {
    if (mort) return;
    const suite = () => (video.requestVideoFrameCallback ? video.requestVideoFrameCallback(photo) : setTimeout(photo, 33));
    if (libre && video.readyState >= 2 && !document.hidden) {
      const v = video.videoWidth, h = video.videoHeight, k = Math.min(v, (h * 4) / 3), l = (k * 3) / 4; libre = false;
      try { const image = await createImageBitmap(video, (v - k) / 2, (h - l) / 2, k, l, { resizeWidth: 384, resizeHeight: 288 }); if (mort) { image.close(); return; } oeil.postMessage({ t: 'photo', image }, [image]); } catch { libre = true; }
    }
    suite();
  };
  const pret = new Promise((ok, non) => {
    oeil.onerror = (e) => { e.preventDefault?.(); non(new Error(e.message || 'oeil')); };
    oeil.onmessage = async ({ data: d }) => {
      if (mort) return;
      if (d.t === 'corps') { libre = true; derniere = performance.now(); sur({ g: lire(d.os, derniere / 1000, miroir), m: d.m, miroir, ms: d.ms }); }
      else if (d.t === 'pret') ok();
      else if (d.t === 'mot') dit(d.m);
      else if (d.t === 'image?') { let blob = null; try { blob = await photoKinect(d.u, 20000); } catch { /* la Kinect dort */ } if (!mort) oeil.postMessage({ t: 'image', id: d.id, blob }); }
      else if (d.t === 'erreur') { libre = true; non(new Error(d.m)); }
    };
  });
  try {
    if (source === 'camera') {
      dit('Si Chrome demande la caméra, clique « Autoriser ».');
      const veut = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } };
      flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...veut, facingMode: 'user' } });
      if (VIRTUELLE.test(flux.getVideoTracks()[0].label)) { // la caméra virtuelle ne montre rien quand la Kinect dort : on prend la vraie
        const v = (await navigator.mediaDevices.enumerateDevices()).find((x) => x.kind === 'videoinput' && !VIRTUELLE.test(x.label));
        if (v) { flux.getTracks().forEach((t) => t.stop()); flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...veut, deviceId: { exact: v.deviceId } } }); }
      }
      video = document.createElement('video'); video.muted = video.playsInline = true; video.srcObject = flux; await video.play();
      flux.getVideoTracks()[0].onended = () => { if (!mort) fini(); };
      dit('Je prépare mes yeux…');
    }
    oeil.postMessage({ t: source }); await pret; derniere = performance.now() + 5000; if (source === 'camera') photo(); // la première image demande un peu plus de temps
  } catch (e) { fermer(); throw e; }
  return { fermer, get miroir() { return miroir; }, echanger() { miroir = !miroir; store.set(cle, miroir); }, silence: () => (performance.now() - derniere) / 1000 };
}

// Va chercher d'avance ce qui sert à reconnaître un corps (le navigateur le garde ensuite). Aucune caméra ne s'ouvre ici.
export const preparer = () => { for (const u of ['https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/vision_bundle.mjs', 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm/vision_wasm_internal.js', 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm/vision_wasm_internal.wasm', 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task']) fetch(u, { priority: 'low' }).then((r) => r.arrayBuffer()).catch(() => {}); };
