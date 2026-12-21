// L'oreille de FLIP : elle écoute une pièce entière et en sort ce qu'un musicien cherche à la main.
// Silences, parties, tempo, tonalité, moment fort, et une boucle invisible pour écrire ou chanter dessus.
// Tout se calcule dans le navigateur : la pièce ne quitte pas l'appareil.

const NOTES = ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
// Profils de tonalité (Krumhansl et Kessler 1982).
const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const pause = () => new Promise((r) => setTimeout(r, 0));

// Mono, ré-échantillonné à ~11 kHz : assez pour l'analyse, rapide à calculer.
function mono(buf) {
  const sr = buf.sampleRate; const k = Math.max(1, Math.floor(sr / 11025));
  const n = Math.floor(buf.length / k); const out = new Float32Array(n);
  const chs = [...Array(buf.numberOfChannels)].map((_, c) => buf.getChannelData(c));
  for (let i = 0; i < n; i++) { let s = 0; for (const ch of chs) s += ch[i * k]; out[i] = s / chs.length; }
  return { x: out, sr: sr / k };
}

// FFT radix 2 (réelle → amplitudes), pour la tonalité.
function fftMag(re) {
  const n = re.length; const im = new Float32Array(n);
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len; const wr = Math.cos(a); const wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1; let ci = 0;
      for (let j = 0; j < len / 2; j++) {
        const ur = re[i + j]; const ui = im[i + j];
        const vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci; const vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr;
        re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
  const m = new Float32Array(n / 2); for (let i = 0; i < n / 2; i++) m[i] = Math.hypot(re[i], im[i]); return m;
}

// L’oreille : écoute un enregistrement et y repère l’énergie, les silences, les parties et le tempo.
function tempoFin(buf) {
  const sr = buf.sampleRate; const n = buf.length; const ch = buf.numberOfChannels;
  const x = new Float32Array(n); for (let c = 0; c < ch; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) x[i] += d[i] / ch; }
  const hop = Math.round(sr / 100); const nF = Math.floor(n / hop) - 1;
  // deux bandes : le grave (grosse caisse, basse) et l'aigu (caisse claire, charleston), attaques en log
  const bas = new Float32Array(nF); const haut = new Float32Array(nF); let lp = 0; const a = Math.exp(-2 * Math.PI * 180 / sr); let prev = 0;
  for (let f = 0; f < nF; f++) { let eb = 0; let eh = 0; for (let i = f * hop; i < (f + 1) * hop; i++) { lp = a * lp + (1 - a) * x[i]; const h = x[i] - prev; prev = x[i]; eb += lp * lp; eh += h * h; } bas[f] = Math.log(1e-9 + eb); haut[f] = Math.log(1e-9 + eh); }
  const on = new Float32Array(nF); for (let f = 1; f < nF; f++) on[f] = Math.max(0, bas[f] - bas[f - 1]) + Math.max(0, haut[f] - haut[f - 1]);
  // on retire la moyenne locale (0,5 s) pour ne garder que les attaques
  const w = 25; const o2 = new Float32Array(nF); let s = 0; for (let f = 0; f < nF; f++) { s += on[f]; if (f >= 2 * w) s -= on[f - 2 * w]; const m = s / Math.min(f + 1, 2 * w); o2[Math.max(0, f - w)] = Math.max(0, on[Math.max(0, f - w)] - m); }
  const ac = (lag) => { const l0 = Math.floor(lag); const fr = lag - l0; let t = 0; for (let i = 0; i + l0 + 1 < nF; i++) t += o2[i] * (o2[i + l0] * (1 - fr) + o2[i + l0 + 1] * fr); return t / Math.max(1, nF - l0 - 1); }; // moyenne : un long décalage a moins de termes, il ne doit pas perdre pour ça
  let best = 0; let bpm = 0;
  for (let b = 60; b <= 180; b += 0.5) { const L = 6000 / b; const v = ac(L) + 0.5 * ac(2 * L) + 0.25 * ac(4 * L) + 0.5 * ac(L / 2); const prior = Math.exp(-0.5 * (Math.log2(b / 115) / 0.45) ** 2); if (v * prior > best) { best = v * prior; bpm = b; } }
  // Plus fin autour du meilleur : la force de la pulsation (la composante de Fourier des attaques à cette fréquence),
  // au centième de BPM. Sur une longue pièce, elle est très pointue : 1 BPM d'erreur décalerait la fin de 2 secondes.
  const puls = (t, h = 1) => { const w = (2 * Math.PI * t * h) / 6000; let re = 0; let im = 0; for (let f = 0; f < nF; f++) { if (!o2[f]) continue; re += o2[f] * Math.cos(w * f); im -= o2[f] * Math.sin(w * f); } return [Math.hypot(re, im), Math.atan2(im, re)]; };
  let fin = bpm; let bf = -1; for (let t = bpm - 1.5; t <= bpm + 1.5; t += 0.01) { const v = puls(t)[0] + 0.5 * puls(t, 2)[0]; if (v > bf) { bf = v; fin = t; } }
  // La phase : l'angle de cette composante dit où tombent les temps.
  const L = 6000 / fin; const phi = ((((-puls(fin)[1]) / (2 * Math.PI)) * L) % L + L) % L;
  return { bpm: fin, phase: phi / 100, temps: battre(o2, nF, 6000 / fin) };
}

// Les temps un par un, même quand le tempo bouge (un refrain qui pousse, une intro plus lente).
// 1. Le tempo local : toutes les 2 s, sur 12 s autour, la période qui revient le plus (entre 0,75 et 1,33 fois la
//    période d'ensemble : on ne confond pas un tempo avec son double).
// 2. Les temps : programmation dynamique (Ellis 2007). Chaque temps cherche le précédent à environ une période locale
//    en arrière, en ramassant le plus d'attaques possible ; un écart à la période coûte, mais reste permis.
function battre(o2, nF, p0) {
  if (nF < p0 * 8) return null;
  let m = 0; for (let f = 0; f < nF; f++) m += o2[f] * o2[f]; const sd = Math.sqrt(m / nF) || 1; const o = Float32Array.from(o2, (v) => v / sd);
  const acW = (lag, a0, a1) => { const l0 = Math.floor(lag); const fr = lag - l0; let t = 0; for (let i = a0; i + l0 + 1 < a1; i++) t += o[i] * (o[i + l0] * (1 - fr) + o[i + l0 + 1] * fr); return t / Math.max(1, a1 - a0 - l0 - 1); };
  const pts = [];
  for (let c = 0; c < nF; c += 200) { const W = 600; const a0 = Math.max(0, c - W); const a1 = Math.min(nF, c + W); let bp = p0; let bv = -1; for (let p = 0.75 * p0; p <= 1.33 * p0; p += 0.25) { const v = (acW(p, a0, a1) + 0.5 * acW(2 * p, a0, a1)) * Math.exp(-0.5 * (Math.log2(p / p0) / 0.3) ** 2); if (v > bv) { bv = v; bp = p; } } pts.push(bp); }
  const R = 2; const lisse = pts.map((_, i) => { const v = pts.slice(Math.max(0, i - R), i + R + 1).sort((x, y) => x - y); return v[v.length >> 1]; });
  const pL = (f) => { const x = f / 200; const i = Math.min(lisse.length - 1, Math.floor(x)); const j = Math.min(lisse.length - 1, i + 1); return lisse[i] + (lisse[j] - lisse[i]) * (x - i); };
  const sc = new Float32Array(nF); const ar = new Int32Array(nF).fill(-1); const alpha = 400;
  for (let t = 0; t < nF; t++) {
    const p = pL(t); let best = -Infinity; let bi = -1;
    for (let u = Math.max(0, Math.round(t - 2 * p)); u <= t - Math.round(p / 2); u++) { const v = sc[u] - alpha * Math.log((t - u) / p) ** 2; if (v > best) { best = v; bi = u; } }
    if (bi >= 0 && best > 0) { sc[t] = o[t] + best; ar[t] = bi; } else sc[t] = o[t];
  }
  // Le dernier temps : le meilleur score dans la dernière période ; puis on remonte la chaîne.
  let t = nF - 1; let bs = -1; for (let f = Math.max(0, Math.floor(nF - pL(nF - 1))); f < nF; f++) if (sc[f] > bs) { bs = sc[f]; t = f; }
  const out = []; while (t >= 0) { out.push(t / 100); t = ar[t]; }
  return out.reverse();
}

export async function ecouter(buf, onStep = () => {}) {
  const { x, sr } = mono(buf);
  const duree = x.length / sr;
  // 1. L'énergie, 20 fois par seconde.
  onStep('J’écoute l’énergie…'); await pause();
  const hop = Math.floor(sr / 20); const nE = Math.floor(x.length / hop);
  const db = new Float32Array(nE);
  for (let i = 0; i < nE; i++) { let s = 0; for (let j = i * hop; j < (i + 1) * hop; j++) s += x[j] * x[j]; db[i] = 10 * Math.log10(s / hop + 1e-12); }
  const fort = Math.max(...db);
  // 2. Les silences : plus de 2 s à 40 dB sous le plus fort.
  const silences = []; let deb = -1;
  for (let i = 0; i <= nE; i++) {
    const calme = i < nE && db[i] < fort - 40;
    if (calme && deb < 0) deb = i;
    if (!calme && deb >= 0) { if ((i - deb) / 20 >= 2) silences.push([deb / 20, i / 20]); deb = -1; }
  }
  // 3. Les parties : entre les silences, et là où l'énergie change franchement (lissée sur 4 s).
  onStep('Je cherche les parties…'); await pause();
  const lis = db.map((_, i) => { let s = 0; let c = 0; for (let j = Math.max(0, i - 40); j < Math.min(nE, i + 40); j++) { s += db[j]; c++; } return s / c; });
  const cuts = [0];
  silences.forEach(([a, b]) => { cuts.push(a, b); });
  for (let i = 80; i < nE - 80; i += 10) { if (Math.abs(lis[i + 40] - lis[i - 40]) > 6 && !cuts.some((c) => Math.abs(c - i / 20) < 12)) cuts.push(i / 20); }
  cuts.push(duree); cuts.sort((a, b) => a - b);
  const parties = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const [a, b] = [cuts[i], cuts[i + 1]];
    if (b - a < 3) continue;
    const silence = silences.some(([s, e]) => Math.abs(s - a) < 0.2 && Math.abs(e - b) < 0.2);
    let s = 0; for (let j = Math.floor(a * 20); j < Math.floor(b * 20); j++) s += db[j];
    parties.push({ a, b, silence, niveau: s / ((b - a) * 20) });
  }
  // 4. Le tempo : les attaques à 100 images/s (grave et aigu), leur autocorrélation (60 à 180 BPM), et une préférence
  // douce autour de 115 BPM : à 60 et à 120, les attaques se répètent toutes les deux ; c'est la préférence qui tranche
  // (avant : 20 images/s, et Projet 1 sortait à 60 au lieu de 120, Joy Walk à 77 au lieu de 117).
  onStep('Je trouve le tempo…'); await pause();
  const tf = tempoFin(buf); const bpm = Math.round(tf.bpm);
  // 5. La tonalité : les douze notes, comparées aux profils majeur et mineur.
  onStep('J’écoute la tonalité…'); await pause();
  const N = 4096; const chroma = new Float64Array(12);
  for (let p = 0; p + N < x.length; p += N * 4) {
    const w = new Float32Array(N); for (let i = 0; i < N; i++) w[i] = x[p + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    const m = fftMag(w);
    for (let k = 4; k < N / 2; k++) { const f = (k * sr) / N; if (f < 65 || f > 2000) continue; const pc = ((Math.round(12 * Math.log2(f / 261.63)) % 12) + 12) % 12; chroma[pc] += m[k]; }
    if (p % (N * 40) === 0) await pause();
  }
  const corr = (prof, r) => { const a = [...Array(12)].map((_, i) => chroma[(i + r) % 12]); const ma = a.reduce((s, v) => s + v, 0) / 12; const mp = prof.reduce((s, v) => s + v, 0) / 12; let num = 0; let da = 0; let dp = 0; for (let i = 0; i < 12; i++) { num += (a[i] - ma) * (prof[i] - mp); da += (a[i] - ma) ** 2; dp += (prof[i] - mp) ** 2; } return num / Math.sqrt(da * dp); };
  // Quand majeur et mineur se valent presque, on le dit plutôt que de trancher au hasard.
  const cands = [];
  for (let r = 0; r < 12; r++) { cands.push([corr(MAJ, r), r, 'majeur'], [corr(MIN, r), r, 'mineur']); }
  cands.sort((u, v) => v[0] - u[0]);
  const [c1, c2] = cands;
  const relatif = c2[2] !== c1[2] && ((c1[2] === 'majeur' && (c1[1] + 9) % 12 === c2[1]) || (c1[2] === 'mineur' && (c1[1] + 3) % 12 === c2[1]));
  const ton = c1[0] - c2[0] < 0.04 && (c2[1] === c1[1] || relatif)
    ? `${NOTES[c1[1]]} ${c1[2]} ou ${NOTES[c2[1]]} ${c2[2]}`
    : `${NOTES[c1[1]]} ${c1[2]}`;
  // 6. Le moment fort : les 10 secondes les plus intenses.
  let mf = 0; let mfv = -1e9;
  for (let i = 0; i + 200 < nE; i += 10) { let s = 0; for (let j = i; j < i + 200; j++) s += db[j]; if (s > mfv) { mfv = s; mf = i / 20; } }
  // 7. Une boucle invisible : dans la plus longue partie jouée, deux passages qui se ressemblent assez pour s'enchaîner.
  onStep('Je cherche une boucle qui ne s’entend pas…'); await pause();
  const jouees = parties.filter((p) => !p.silence).sort((u, v) => (v.b - v.a) - (u.b - u.a));
  let boucle = null;
  if (jouees.length && jouees[0].b - jouees[0].a > 20) {
    const P = jouees[0]; const L = 80; // 4 s d'énergie
    const env = (t) => { const i = Math.floor(t * 20); return db.subarray(i, i + L); };
    const sim = (s, e) => { const a = env(s); const b = env(e); if (b.length < L) return -1; let ma = 0; let mb = 0; for (let i = 0; i < L; i++) { ma += a[i]; mb += b[i]; } ma /= L; mb /= L; let n = 0; let da = 0; let dbb = 0; for (let i = 0; i < L; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; dbb += (b[i] - mb) ** 2; } return n / Math.sqrt(da * dbb + 1e-9); };
    let bv = -1;
    const mesure = 240 / bpm; // une mesure en 4/4
    for (let s = P.a + 2; s < P.a + Math.min(30, (P.b - P.a) / 3); s += 0.5) {
      for (let e = s + Math.max(12, 4 * mesure); e < P.b - 4.5; e += 0.05) { const v = sim(s, e); if (v > bv) { bv = v; boucle = { a: s, b: e, qualite: v }; } }
      await pause();
    }
  }
  return { duree, db, silences, parties, bpm, bpmFin: tf.bpm, beat0: tf.phase, battements: tf.temps, ton, momentFort: [mf, mf + 10], boucle };
}

// Joue un passage en boucle, avec un court fondu enchaîné à chaque tour pour que la jonction disparaisse.
// rate : la justesse corrigée (2^(cents/1200)) ; la boucle dure un peu plus ou un peu moins, comme sur une platine.
export function boucler(ctx, buf, { a, b }, dest, xf = 0.12, rate = 1) {
  let stop = false; let timer = 0; const srcs = [];
  const tour = (offset, when) => {
    if (stop) return;
    const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate; const g = ctx.createGain();
    src.connect(g).connect(dest); g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(1, when + xf);
    src.start(when, offset); srcs.push(src);
    const fin = when + (b - offset) / rate;
    g.gain.setValueAtTime(1, fin - xf); g.gain.linearRampToValueAtTime(0.0001, fin + 0.02); src.stop(fin + 0.05);
    timer = setTimeout(() => tour(a - xf, fin - xf), Math.max(0, (fin - ctx.currentTime - 1) * 1000));
  };
  tour(a, ctx.currentTime + 0.05);
  return () => { stop = true; clearTimeout(timer); srcs.forEach((s) => { try { s.stop(); } catch { /* fini */ } }); };
}

// Fabrique un fichier de la boucle répétée (pour écrire dessus ou l'envoyer au relais).
export async function rendreBoucle(buf, { a, b }, tours = 4, xf = 0.12, rate = 1) {
  const sr = buf.sampleRate; const lenTour = (b - a) / rate; // en temps réel
  const off = new OfflineAudioContext(buf.numberOfChannels, Math.ceil((lenTour * tours + 1) * sr), sr);
  for (let k = 0; k < tours; k++) {
    const src = off.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate; const g = off.createGain(); src.connect(g).connect(off.destination);
    const when = k * (lenTour - xf);
    g.gain.setValueAtTime(k ? 0.0001 : 1, when); g.gain.linearRampToValueAtTime(1, when + xf);
    g.gain.setValueAtTime(1, when + lenTour - xf); g.gain.linearRampToValueAtTime(k === tours - 1 ? 1 : 0.0001, when + lenTour);
    src.start(when, a, b - a + 0.02);
  }
  const r = await off.startRendering();
  return wav(r);
}
// Transforme un son en fichier WAV (16 bits) qu’on peut télécharger.
export function wav(buf) {
  const ch = buf.numberOfChannels; const n = buf.length; const data = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o, s) => [...s].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); data.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVEfmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, ch, true);
  data.setUint32(24, buf.sampleRate, true); data.setUint32(28, buf.sampleRate * ch * 2, true); data.setUint16(32, ch * 2, true); data.setUint16(34, 16, true); w(36, 'data'); data.setUint32(40, n * ch * 2, true);
  const chs = [...Array(ch)].map((_, c) => buf.getChannelData(c)); let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { data.setInt16(o, Math.max(-1, Math.min(1, chs[c][i])) * 32767, true); o += 2; }
  return new Blob([data], { type: 'audio/wav' });
}

// ---------- Ce qui brille, ce qui est à retravailler ----------
// Des repères tirés du son, pas des jugements de goût : l'énergie qui retombe, une longue partie sans relief,
// un groove régulier, des parties qui contrastent. À vous de décider quoi en faire.
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
// Traduit l’écoute en conseils : où ça manque de souffle, où ça s’emballe, ce qui ressort.
export function diagnostic(res) {
  const { db, parties, duree } = res; const nE = db.length;
  const moy = (a, b) => { let s = 0; let c = 0; for (let i = Math.max(0, a); i < Math.min(nE, b); i++) { s += db[i]; c++; } return c ? s / c : -99; };
  const brille = []; const travail = [];
  const jouees = parties.filter((p) => !p.silence);
  brille.push({ a: res.momentFort[0], b: res.momentFort[1], titre: `Le moment fort, à ${mmss(res.momentFort[0])}`, quoi: 'Les 10 secondes les plus intenses : c’est là que la chanson frappe. Une bonne place pour le refrain ou le titre.' });
  if (res.boucle?.qualite >= 0.85) brille.push({ a: res.boucle.a, b: res.boucle.b, titre: 'Un passage qui tourne tout seul', quoi: `De ${mmss(res.boucle.a)} à ${mmss(res.boucle.b)}, il s’enchaîne sans couture (${Math.round(res.boucle.qualite * 100)} %) : parfait pour écrire ou improviser dessus.` });
  // La régularité du groove : les attaques reviennent-elles au même endroit, mesure après mesure?
  const on = new Float32Array(nE); for (let i = 1; i < nE; i++) on[i] = Math.max(0, db[i] - db[i - 1]);
  const lag = Math.round((20 * 60) / res.bpm); let sl = 0; let sm = 0; let c = 0;
  for (let i = 0; i + lag < nE; i++) { sl += on[i] * on[i + lag]; sm += on[i] * on[Math.min(nE - 1, i + Math.round(lag * 0.62))]; c++; }
  if (c && sl > sm * 1.35) brille.push({ titre: 'Un groove régulier', quoi: `Les attaques reviennent à leur place, autour de ${res.bpm} BPM : la pulsion tient la route.` });
  else if (c && sl < sm * 1.1) travail.push({ titre: 'La pulsion flotte', quoi: `Les attaques ne reviennent pas régulièrement autour de ${res.bpm} BPM. Voulu (rubato, ambiance)? Sinon : un métronome ou une batterie simple à la prise.` });
  // Les nuances de toute la pièce : l'écart entre ses moments doux et ses moments forts.
  const joue = Array.from(db).filter((v) => v > -60).sort((x, y) => x - y);
  if (joue.length > 200) { const plage = joue[Math.floor(joue.length * 0.9)] - joue[Math.floor(joue.length * 0.1)];
    if (plage < 6) travail.push({ titre: 'Tout au même volume', quoi: `À peine ${Math.round(plage)} dB entre les moments doux et forts de toute la pièce : très tassé. Des passages plus dépouillés feraient respirer.` });
    else if (plage > 18) brille.push({ titre: 'Des nuances', quoi: `${Math.round(plage)} dB entre les moments doux et forts : la pièce respire, du murmure à l’éclat.` }); }
  // L'intro : combien de temps avant que ça démarre vraiment.
  const sommet = Math.max(...db); const dep = db.findIndex((v) => v > sommet - 12) / 20;
  if (dep > 15) travail.push({ a: 0, b: dep, titre: `${Math.round(dep)} s avant que ça démarre`, quoi: `L’intro est longue avant d’arriver au plein son (${mmss(dep)}). Voulu? Sinon : entrer plus vite dans le vif.` });
  // La fin : coupée net ou en fondu.
  const fin = (t) => moy((duree - t) * 20, (duree - t + 0.5) * 20);
  if (duree > 20 && fin(0.6) > sommet - 14 && fin(0.6) - moy(nE - 4, nE) > 20) brille.push({ a: duree - 3, b: duree, titre: 'Une fin qui coupe net', quoi: 'La pièce s’arrête d’un coup, en plein son : un effet fort, à garder si c’est voulu.' });
  // Le contraste se mesure entre de vraies parties : pas l'intro qui s'allume ni la fin qui s'éteint.
  const vraies = jouees.filter((p) => p.b - p.a >= 12 && !(p.b > duree - 1 && p.b - p.a < 20) && !(p.a < 1 && p.b - p.a < 12));
  if (vraies.length >= 2) {
    // Le haut de chaque partie (90e centile) : une partie qui s'éteint en fondu n'a pas l'air « douce » pour autant.
    const haut = (p) => { const v = Array.from(db.subarray(Math.floor(p.a * 20), Math.floor(p.b * 20))).sort((x, y) => x - y); return v[Math.floor(v.length * 0.9)] ?? -99; };
    const nv = vraies.map(haut); const ecart = Math.max(...nv) - Math.min(...nv);
    if (ecart >= 4) { const f = vraies[nv.indexOf(Math.max(...nv))]; const d = vraies[nv.indexOf(Math.min(...nv))]; brille.push({ titre: 'Des parties qui contrastent', quoi: `La partie de ${mmss(d.a)} est plus douce, celle de ${mmss(f.a)} plus pleine (${Math.round(ecart)} dB d’écart) : l’oreille sent le chemin.` }); }
    else travail.push({ titre: 'Des parties qui se ressemblent', quoi: `À peine ${Math.round(ecart)} dB d’écart entre les parties : un couplet plus dépouillé ou un refrain plus plein ferait sentir le chemin.` });
  }
  // L'énergie qui retombe au milieu d'une partie (pas à ses bords, pas dans la fin qui s'éteint).
  jouees.forEach((p) => {
    if (p.b - p.a < 14) return;
    const m = moy(p.a * 20, p.b * 20); let deb = -1;
    for (let t = p.a + 3; t <= p.b - 3; t += 1) {
      const bas = t < p.b - 4 && t < duree - 8 && moy(t * 20, (t + 4) * 20) < m - 6;
      if (bas && deb < 0) deb = t;
      if (!bas && deb >= 0) { if (t - deb >= 3) travail.push({ a: deb, b: t + 3, titre: `L’énergie retombe à ${mmss(deb)}`, quoi: `Pendant ${Math.round(t + 3 - deb)} s, le son baisse nettement au milieu d’une partie. Voulu? Sinon : une couche, une voix, ou couper plus court.` }); deb = -1; }
    }
    // Une longue partie au même niveau, sans relief.
    if (p.b - p.a > 60) {
      const pts = []; for (let t = p.a; t < p.b - 4; t += 4) pts.push(moy(t * 20, (t + 4) * 20));
      const mu = pts.reduce((s, v) => s + v, 0) / pts.length; const sd = Math.sqrt(pts.reduce((s, v) => s + (v - mu) ** 2, 0) / pts.length);
      if (sd < 1.6) travail.push({ a: p.a, b: p.b, titre: `${Math.round(p.b - p.a)} s au même niveau`, quoi: `De ${mmss(p.a)} à ${mmss(p.b)}, l’énergie ne bouge presque pas. Un break, un pont ou une entrée de voix relancerait l’écoute.` });
    }
  });
  // Tout au même volume : il n'y a pas vraiment de « moment fort » à vanter.
  const plat = travail.some((o) => o.titre === 'Tout au même volume');
  return { brille: plat ? brille.filter((o) => !o.titre.startsWith('Le moment fort')) : brille, travail };
}

// ---------- Les notes d'une voix seule ----------
// Hauteur par autocorrélation normalisée (comme un accordeur), note par note. Seulement si l'enregistrement est
// surtout une voix seule : dans un mélange d'instruments, la mesure ne serait pas fiable, et on le dit.
export async function notesVoix(buf, onStep = () => {}, { force = false } = {}) { // force : on garde la ligne la plus présente même dans un son chargé (pour l'orchestre)
  onStep('J’écoute les notes de la voix…'); await pause();
  const sr0 = buf.sampleRate; const k = Math.max(1, Math.floor(sr0 / 11025)); const sr = sr0 / k;
  const chs = [...Array(buf.numberOfChannels)].map((_, c) => buf.getChannelData(c));
  const n = Math.min(Math.floor(buf.length / k), Math.floor(sr * 120)); const x = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (const ch of chs) for (let j = 0; j < k; j++) s += ch[i * k + j] || 0; x[i] = s / (chs.length * k); }
  const L = 512; const hop = 256; const lmin = Math.floor(sr / 1000); const lmax = Math.floor(sr / 75);
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(x[i]));
  const fr = []; let actives = 0; let claires = 0;
  for (let p = 0; p + L + lmax < n; p += hop) {
    let e = 0; for (let i = 0; i < L; i++) e += x[p + i] * x[p + i];
    if (Math.sqrt(e / L) < peak * 0.04) { fr.push(null); continue; }
    actives++;
    let best = 0; let bl = 0; const r = new Float32Array(lmax + 2);
    for (let l = lmin; l <= lmax + 1; l++) { let s = 0; let e2 = 0; for (let i = 0; i < L; i++) { s += x[p + i] * x[p + i + l]; e2 += x[p + i + l] * x[p + i + l]; } r[l] = s / Math.sqrt(e * e2 + 1e-12); }
    for (let l = lmin + 1; l <= lmax; l++) if (r[l] > best && r[l] >= r[l - 1] && r[l] >= r[l + 1]) { best = r[l]; bl = l; }
    // Le premier pic presque aussi haut que le meilleur : sinon on entendrait la note une octave trop bas.
    for (let l = lmin + 1; l < bl; l++) if (r[l] >= best * 0.93 && r[l] >= r[l - 1] && r[l] >= r[l + 1]) { bl = l; best = r[l]; break; }
    if (best < 0.86) { fr.push(null); continue; }
    claires++;
    const d = (r[bl - 1] - r[bl + 1]) / (2 * (r[bl - 1] - 2 * r[bl] + r[bl + 1]) || 1); // interpolation parabolique
    const f = sr / (bl + d); const midi = 69 + 12 * Math.log2(f / 440);
    fr.push(midi);
    if (fr.length % 200 === 0) await pause();
  }
  if (!force && (actives < 40 || claires / actives < 0.45)) return { voix: false };
  if (force && actives < 20) return { voix: false };
  // Des notes : au moins ~140 ms sur le même demi-ton.
  const notes = []; let cur = null;
  const fin = () => { if (cur && cur.v.length >= 6) { const cents = cur.v.map((m) => (m - cur.m) * 100); const mu = cents.reduce((s, v) => s + v, 0) / cents.length; notes.push({ m: cur.m, t: cur.t, d: (cur.v.length * hop) / sr, cents: mu, sd: Math.sqrt(cents.reduce((s, v) => s + (v - mu) ** 2, 0) / cents.length) }); } cur = null; };
  fr.forEach((m, i) => { if (m == null) { fin(); return; } const r = Math.round(m); if (cur && cur.m === r) cur.v.push(m); else { fin(); cur = { m: r, t: (i * hop) / sr, v: [m] }; } });
  fin();
  const parNote = {};
  notes.forEach((o) => { (parNote[o.m] ||= []).push(o); });
  const bilan = Object.entries(parNote).map(([m, l]) => ({ m: +m, occ: l.map((o) => o.t), occD: l.map((o) => o.d), n: l.length, cents: l.reduce((s, o) => s + o.cents, 0) / l.length, sd: l.reduce((s, o) => s + o.sd, 0) / l.length })).sort((a, b) => a.m - b.m);
  const fortes = bilan.filter((b) => b.n >= 2 && Math.abs(b.cents) < 12 && b.sd < 22).sort((a, b) => b.n - a.n).slice(0, 4);
  const aTravailler = bilan.filter((b) => b.n >= 2 && Math.abs(b.cents) >= 20).sort((a, b) => Math.abs(b.cents) - Math.abs(a.cents)).slice(0, 4);
  // Voix ou instrument? Une voix bouge toujours un peu dans la note (10 à 30 cents) et tient dans deux octaves environ ;
  // un clavier ou une guitare tient la note immobile (moins de 8 cents) et descend souvent dans les basses.
  const sds = notes.map((o) => o.sd).sort((u, v) => u - v); const sdMed = sds[Math.floor(sds.length / 2)] || 0;
  const etendue = bilan.length ? bilan[bilan.length - 1].m - bilan[0].m : 0;
  const instrument = notes.length >= 4 && (sdMed < 8 || etendue > 30);
  return { piste: { fr, hop, sr }, voix: !instrument, instrument, pourquoi: sdMed < 8 ? 'des notes parfaitement immobiles, comme un clavier' : 'des notes sur plus de deux octaves et demie', notes: bilan, fortes, aTravailler, nNotes: notes.length };
}
// Retoucher des notes : chaque fois que la note m est chantée, on la remonte ou la descend de corr[m] cents, sur sa durée
// seulement (le reste de la prise ne bouge pas). On relit le son un peu plus vite ou plus lentement et on fond 25 ms à
// chaque bord pour que la jonction ne s'entende pas. Renvoie une COPIE : l'enregistrement d'origine n'est jamais touché.
export function corrigerNotes(buf, corr, notes, piste = null) {
  const sr = buf.sampleRate; const out = new AudioBuffer({ length: buf.length, numberOfChannels: buf.numberOfChannels, sampleRate: sr });
  const fx = Math.floor(0.025 * sr);
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const x = buf.getChannelData(ch); const y = out.getChannelData(ch); y.set(x);
    notes.forEach((b) => { const c = corr[b.m]; if (!c) return; const r = 2 ** (c / 1200);
      // Une note tenue avec du vibrato peut arriver en plusieurs morceaux : on les recolle avant de la retoucher d'un seul tenant.
      const iv = b.occ.map((t, k) => [Math.max(0, t - 0.03), t + (b.occD?.[k] || 0.3) + 0.03]).sort((u, v) => u[0] - v[0]);
      const tenues = []; iv.forEach((z) => { const d = tenues[tenues.length - 1]; if (d && z[0] <= d[1] + 0.25) d[1] = Math.max(d[1], z[1]); else tenues.push([...z]); });
      // Puis on prolonge chaque tenue tant que la voix reste sur cette note (vibrato compris) : tout le son de la note bouge.
      if (piste) tenues.forEach((d) => { const { fr, hop, sr: s2 } = piste; const sur = (i) => fr[i] != null && Math.abs(fr[i] - b.m) < 0.8;
        let i = Math.floor((d[0] * s2) / hop); while (i > 0 && sur(i - 1)) i--; d[0] = Math.min(d[0], (i * hop) / s2);
        let k2 = Math.ceil((d[1] * s2) / hop); while (k2 < fr.length && sur(k2)) k2++; d[1] = Math.max(d[1], (k2 * hop) / s2 + 0.02); });
      tenues.forEach(([a, z]) => {
        const s0 = Math.floor(a * sr); const n = Math.min(buf.length - s0, Math.floor((z - a) * sr));
        for (let i = 0; i < n; i++) {
          const p = s0 + i * r; const j = Math.floor(p); const f = p - j; const v = j + 1 < x.length ? x[j] * (1 - f) + x[j + 1] * f : 0;
          const g = Math.min(1, i / fx, (n - i) / fx); y[s0 + i] = x[s0 + i] * (1 - g) + v * g;
        }
      });
    });
  }
  return out;
}
// Le nom d’une note MIDI avec son octave (60 donne Do4).
export const nomNote = (m) => `${NOTES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;

// ---------- Les accords d'un enregistrement ----------
// Temps par temps : les douze notes entendues (chroma), comparées à des gabarits d'accords. On fusionne les temps
// voisins qui donnent le même accord. Fiable sur un clavier ou une guitare clairs ; moins sous une batterie chargée.
const GABARITS = { M: [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus2: [0, 2, 7], sus4: [0, 5, 7], dim: [0, 3, 6] };
const SUF = { M: '', m: 'm', 7: '7', maj7: 'maj7', m7: 'm7', sus2: 'sus2', sus4: 'sus4', dim: 'dim' };
// Le nom d'un accord (pour corriger la grille à la main) : la note, puis sa sorte.
export const nomAccord = (r, q) => NOTES[((r % 12) + 12) % 12] + (SUF[q] ?? '');
export const SORTES_ACCORD = Object.keys(SUF); export const NOTES_FR = NOTES;
// Trouve les accords d’un enregistrement, temps par temps, puis dégage la boucle qui se répète.
export async function trouverAccords(buf, bpm, onStep = () => {}) {
  onStep('Je cherche les accords…'); await pause();
  const { x, sr } = mono(buf);
  const tempo = bpm < 80 ? bpm * 2 : bpm; const temps = 60 / tempo;
  // Une mesure tous les quarts de temps : les changements d'accords sont datés finement, quel que soit le tempo estimé.
  const N = 4096; const pasT = Math.max(N / 2, Math.floor((temps / 4) * sr));
  const brut = []; const clair = []; // clair : pour chaque moment joué, la part du son qui tient dans le meilleur accord
  for (let p = 0; p + N < x.length; p += pasT) {
    const ch = new Float64Array(12); let e = 0;
    for (let o = 0; (o === 0 || o + N <= pasT) && p + o + N < x.length; o += N / 2) {
      const w = new Float32Array(N); for (let i = 0; i < N; i++) { const v = x[p + o + i]; w[i] = v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); e += v * v; }
      const m = fftMag(w);
      for (let k = 6; k < N / 2; k++) { const f = (k * sr) / N; if (f < 60 || f > 1800) continue; const pc = ((Math.round(12 * Math.log2(f / 261.63)) % 12) + 12) % 12; ch[pc] += m[k] * (f < 300 ? 1.4 : 1); }
    }
    let best = null; const tot = ch.reduce((s, v) => s + v, 0) || 1;
    if (e > 1e-4) {
      for (let r = 0; r < 12; r++) for (const [q, iv] of Object.entries(GABARITS)) {
        let dans = 0; iv.forEach((d) => { dans += ch[(r + d) % 12]; });
        const sc = dans / tot - (iv.length - 3) * 0.035 + (q === 'M' || q === 'm' ? 0.02 : 0);
        if (!best || sc > best.sc) best = { r, q, sc };
      }
    }
    // Et la part du son qui tient dans une même gamme (la meilleure des 12) : une vraie pièce y tient presque toute.
    if (best) { let g = 0; for (let r = 0; r < 12; r++) { let v = 0; [0, 2, 4, 5, 7, 9, 11].forEach((d) => { v += ch[(r + d) % 12]; }); g = Math.max(g, v / tot); } clair.push([p / sr, best.sc, g, Array.from(ch, (v) => v / tot)]); }
    brut.push(best && best.sc > 0.38 ? best : null);
    if (brut.length % 40 === 0) await pause();
  }
  // Lisser : un accord isolé d'un seul temps entre deux identiques est sans doute une note de passage.
  // (Les mesures sont des quarts de temps : on lisse les îlots de moins d'un temps, en deux passes.)
  for (let passe = 0; passe < 2; passe++) for (let w = 1; w <= 3; w++) for (let i = 1; i + w < brut.length; i++) { const a = brut[i - 1]; const c = brut[i + w]; if (a && c && a.r === c.r && a.q === c.q) for (let k = i; k < i + w; k++) if (!brut[k] || brut[k].r !== a.r || brut[k].q !== a.q) brut[k] = a; }
  const segs = [];
  brut.forEach((b, i) => {
    const t = (i * pasT) / sr; const last = segs[segs.length - 1];
    if (b && last && last.r === b.r && last.q === b.q && Math.abs(last.b - t) < 0.01) last.b = t + pasT / sr;
    else if (b) segs.push({ r: b.r, q: b.q, a: t, b: t + pasT / sr });
  });
  const out = segs.filter((s) => s.b - s.a >= temps * 0.9).map((s) => ({ ...s, nom: NOTES[s.r] + SUF[s.q], temps: Math.round((s.b - s.a) / temps) }));
  out.clair = clair; return out;
}

// L'harmonie : est-ce que les notes s'entendent? Pour chaque moment joué, la part du son qui tient dans un seul accord
// (1 : tout est dans l'accord ; sous 0,5 : beaucoup de notes se frottent). On en tire des remarques, avec leurs minutes.
export function diagnosticHarmonie(accs, res) {
  const c = accs?.clair || []; const brille = []; const travail = [];
  if (c.length < 20) return { brille, travail, clarte: null };
  // Par fenêtres de 4 s : la part du son qui tient dans une même gamme. Une vraie pièce y tient (72 à 90 %) ; des notes
  // qui se frottent au hasard s'étalent sur les 12 notes (autour de 65 %). Mesuré sur nos pièces et sur du chaos exprès.
  const fen = []; const W = 4;
  for (let t = 0; t < res.duree - W; t += 1) {
    const f = c.filter((z) => z[0] >= t && z[0] < t + W); if (f.length < 4) continue;
    const ch = new Array(12).fill(0); f.forEach((z) => z[3].forEach((x, k) => { ch[k] += x; })); const tot = ch.reduce((s2, x) => s2 + x, 0) || 1;
    let g = 0; for (let r = 0; r < 12; r++) { let v = 0; [0, 2, 4, 5, 7, 9, 11].forEach((d) => { v += ch[(r + d) % 12]; }); g = Math.max(g, v / tot); }
    fen.push([t, g]);
  }
  if (!fen.length) return { brille, travail, clarte: null };
  const moy = fen.reduce((s2, [, g]) => s2 + g, 0) / fen.length; const flous = fen.filter(([, g]) => g < 0.67).length / fen.length;
  const zones = []; fen.forEach(([t, g]) => { if (g >= 0.67) return; const z = zones[zones.length - 1]; if (z && t <= z.b) z.b = t + W; else zones.push({ a: t, b: t + W }); });
  const longues = zones.filter((z) => z.b - z.a >= 7);
  // Les accords qui changent sans arrêt : plus d'un changement par temps, en moyenne.
  const parTemps = accs.length / Math.max(1, (res.duree * res.bpm) / 60);
  if (flous > 0.5) travail.push({ titre: 'Ça frotte presque partout', quoi: `Dans ${Math.round(flous * 100)} % de la pièce, les notes ne tiennent dans aucune gamme : elles se frottent de partout (${Math.round(moy * 100)} % dans la meilleure gamme, quand une pièce claire est au-dessus de 72 %). Voulu (bruit, texture)? Sinon : moins de couches à la fois, des instruments accordés ensemble, une même tonalité.` });
  else longues.slice(0, 3).forEach((z) => travail.push({ a: z.a, b: Math.min(res.duree, z.b), titre: `Ça frotte à ${mmss(z.a)}`, quoi: `De ${mmss(z.a)} à ${mmss(Math.min(res.duree, z.b))}, les notes sortent de la gamme et se frottent : un instrument désaccordé, une fausse note tenue, ou deux tonalités en même temps.` }));
  if (parTemps > 0.6) travail.push({ titre: 'Les accords changent sans arrêt', quoi: `En moyenne, un nouvel accord tous les ${Math.max(1, Math.round(1 / parTemps))} temps : l’oreille n’a pas le temps de s’y poser. Tenir chaque accord une mesure ou deux donnerait une assise.` });
  if (moy >= 0.75 && flous < 0.1) brille.push({ titre: 'Une harmonie claire', quoi: `${Math.round(moy * 100)} % du son tient dans une même gamme, presque tout le temps : les notes s’entendent bien ensemble.` });
  // Le vocabulaire : combien d'accords différents, et lesquels reviennent.
  const n = {}; accs.forEach((a) => { n[a.nom] = (n[a.nom] || 0) + (a.b - a.a); }); const tri = Object.entries(n).sort((u, v) => v[1] - u[1]); const tot = tri.reduce((s, [, v]) => s + v, 0) || 1;
  const top4 = tri.slice(0, 4).reduce((s, [, v]) => s + v, 0) / tot;
  if (tri.length && top4 >= 0.7 && flous < 0.3) brille.push({ titre: `${Math.min(4, tri.length)} accords portent la pièce`, quoi: `${tri.slice(0, 4).map(([k]) => k).join(', ')} : ${Math.round(top4 * 100)} % du temps. Une base simple à apprendre et à jouer ensemble.` });
  else if (tri.length > 14 && flous < 0.3) travail.push({ titre: `${tri.length} accords différents`, quoi: `Beaucoup de couleurs : riche, mais l’oreille peut s’y perdre. Les ${Math.min(4, tri.length)} plus présents (${tri.slice(0, 4).map(([k]) => k).join(', ')}) ne font que ${Math.round(top4 * 100)} % du temps.` });
  if (/ ou /.test(res.ton)) travail.push({ titre: 'Entre deux tonalités', quoi: `L’oreille hésite : ${res.ton}. Une note « maison » plus affirmée (la basse, la fin des phrases) donnerait un centre.` });
  return { brille, travail, clarte: moy };
}

// ---------- La grille par mesures ----------
// Comme une feuille d'accords de musicien : 4 temps par mesure, 4 mesures par ligne. Une mesure identique à la précédente
// devient « % » ; si toute la suite tourne en boucle, on l'écrit une fois, avec ses reprises (‖: … :‖ × n).
// cadre : le tempo et le départ trouvés la première fois ; on les garde quand on corrige un accord à la main, sinon
// toute la grille se recalerait et les mesures glisseraient.
export function grilleMesures(accs, bpm, parMesure = 4, cadre = null, battue = null) {
  if (!accs?.length) return null;
  // Le même tempo que celui affiché en haut (avant : doublé sous 80 BPM, et la grille annonçait le double).
  const t0 = bpm; const debut = accs[0].a;
  // Recaler le tempo : les changements d'accords tombent sur des temps. On cherche, à ±2 % du tempo entendu,
  // la durée de temps qui les aligne le mieux (sinon, une petite erreur s'accumule et tout glisse en fin de grille).
  const changes = accs.slice(1).map((x) => x.a - debut); let temps = 60 / t0; let mieux = -Infinity;
  for (let k = -40; k <= 40; k++) { const L = (60 / t0) * (1 + k * 0.0005); const sc = changes.reduce((s2, c) => s2 + Math.cos((2 * Math.PI * c) / L), 0) - Math.abs(k) * 0.002; if (sc > mieux) { mieux = sc; temps = L; } }
  if (battue?.bpm) temps = 60 / battue.bpm; // les temps entendus dans les attaques (plus sûrs que les changements d'accords)
  if (cadre) temps = cadre.temps;
  let tempo = Math.round(60 / temps);
  // Et la phase : on décale le départ pour que les changements tombent pile sur les temps, en moyenne.
  const ph = Math.atan2(changes.reduce((s2, c) => s2 + Math.sin((2 * Math.PI * c) / temps), 0), changes.reduce((s2, c) => s2 + Math.cos((2 * Math.PI * c) / temps), 0));
  let debutCale = cadre ? cadre.debutCale : debut + (ph / (2 * Math.PI)) * temps;
  if (!cadre && battue?.bpm) {
    // Le premier temps entendu juste avant le premier accord, puis le temps fort : des 4 temps possibles, celui où
    // les accords changent le plus souvent en début de mesure.
    const b0 = battue.phase + Math.ceil((debut - temps * 0.5 - battue.phase) / temps) * temps; let mieuxJ = 0; let sj = -Infinity; const M = temps * parMesure;
    for (let j = 0; j < parMesure; j++) { const d0 = b0 + j * temps - (j ? M : 0); const sc = changes.reduce((s2, c) => s2 + Math.cos((2 * Math.PI * (c + debut - d0)) / M), 0); if (sc > sj) { sj = sc; mieuxJ = j; } }
    debutCale = b0 + mieuxJ * temps - (mieuxJ ? M : 0); if (debutCale < 0) debutCale += M;
  }
  const fin = accs[accs.length - 1].b;
  // Mieux encore : les temps entendus un par un (le tempo peut changer) ; une mesure = 4 temps, et le temps fort est
  // celui où les accords changent le plus souvent.
  let debuts = cadre ? cadre.debuts || null : null;
  const B = battue?.temps;
  if (!cadre && B?.length > parMesure * 4) {
    const pres = (t) => { let lo = 0; let hi = B.length - 1; while (hi - lo > 1) { const mi = (lo + hi) >> 1; if (B[mi] < t) lo = mi; else hi = mi; } return Math.abs(B[lo] - t) < Math.abs(B[hi] - t) ? lo : hi; };
    let i0 = B.findIndex((b) => b >= debut - temps * 0.5); if (i0 < 0) i0 = 0;
    let mJ = 0; let sJ = -1;
    for (let j = 0; j < parMesure; j++) { const s2 = changes.filter((c) => { const n = pres(c + debut); return Math.abs(B[n] - (c + debut)) < temps * 0.3 && ((n - i0 - j) % parMesure + parMesure) % parMesure === 0; }).length; if (s2 > sJ) { sJ = s2; mJ = j; } }
    let s = i0 + mJ; while (s - parMesure >= 0 && B[s - parMesure] >= debut - temps * parMesure) s -= parMesure;
    debuts = []; for (let k = s; k < B.length; k += parMesure) { debuts.push(B[k]); if (B[k] >= fin) break; }
    if (debuts.length < 3) debuts = null;
  }
  if (debuts) { debutCale = debuts[0]; temps = (debuts[debuts.length - 1] - debuts[0]) / ((debuts.length - 1) * parMesure); }
  const nb = debuts ? debuts.length - 1 : cadre ? cadre.nb : Math.max(1, Math.ceil((fin - debut) / (temps * parMesure) - 0.25));
  // L'instant d'un temps (x, en temps, peut être fractionnaire) dans la mesure m.
  const tB = (m, x) => (debuts && debuts[m + 1] != null ? debuts[m] + (x * (debuts[m + 1] - debuts[m])) / parMesure : debutCale + (m * parMesure + x) * temps);
  // Le tempo bouge-t-il? (du plus lent au plus rapide, sans les 10 % extrêmes)
  let tempos = null;
  if (debuts) { const v = debuts.slice(1).map((d, i) => (60 * parMesure) / (d - debuts[i])).sort((x, y) => x - y); const lo = v[Math.floor(v.length * 0.1)]; const hi = v[Math.floor(v.length * 0.9)]; if (hi / lo > 1.06) tempos = [Math.round(lo), Math.round(hi)]; }
  // Un petit trou (moins d'un temps) entre deux accords : l'accord continue, le son s'est juste éteint un instant.
  const a = (t) => (accs.find((x) => t >= x.a - temps * 0.25 && t < x.b - temps * 0.25) || accs.find((x) => t >= x.b - temps * 0.25 && t < x.b + temps))?.nom || '';
  const mesures = [];
  for (let m = 0; m < nb; m++) {
    const tps = [...Array(parMesure)].map((_, k) => a(tB(m, k + 0.5)));
    // Les temps qui répètent l'accord d'avant s'effacent : « Rém · · · », « Do · Sol · ».
    const cases = tps.map((x, k) => (k && x === tps[k - 1] ? '' : x || '—'));
    mesures.push({ m: m + 1, t: tB(m, 0), cases, cle: tps.join('|') });
  }
  // La boucle : la plus petite période (en mesures) qui se répète sur toute la suite, au moins deux fois.
  // (Tolérante : 80 % des mesures doivent revenir, car l'oreille peut se tromper sur un temps au début ou à la fin.)
  let periode = 0;
  if (cadre) periode = cadre.periode; else for (let p = 1; p <= Math.floor(mesures.length / 2); p++) {
    const ok = mesures.filter((x, i) => i >= p && x.cle === mesures[i - p].cle).length;
    if (ok >= 0.8 * (mesures.length - p) && !(p > 1 && mesures.slice(0, p).every((x) => x.cle === mesures[0].cle))) { periode = p; break; }
  }
  // La boucle écrite une fois : pour chaque mesure de la boucle, la version la plus fréquente.
  const boucle = periode ? [...Array(periode)].map((_, j) => { const v = mesures.filter((_, i) => i % periode === j); const n = {}; v.forEach((x) => { n[x.cle] = (n[x.cle] || 0) + 1; }); const top = Object.entries(n).sort((a2, b2) => b2[1] - a2[1])[0][0]; return v.find((x) => x.cle === top); }) : null;
  if (debuts) tempo = Math.round(60 / temps);
  return { mesures, periode, boucle, tours: periode ? Math.round(mesures.length / periode) : 0, tempo, temps, debutCale, nb, debuts, tempos };
}
// La grille d’accords en texte, quatre mesures par ligne, prête à copier.
export function grilleTexte(g, titre = '') {
  const l = g.boucle || g.mesures; const lignes = [];
  for (let i = 0; i < l.length; i += 4) lignes.push(`| ${l.slice(i, i + 4).map((x, k) => (i + k && x.cle === l[i + k - 1].cle ? '%' : x.cases.map((c) => c || '·').join(' '))).join(' | ')} |`);
  return `${titre ? `${titre}\n` : ''}${g.tempo} BPM · 4 temps par mesure\n${g.periode ? `‖: répété ${g.tours} fois :‖\n` : ''}${lignes.join('\n')}\n`;
}

// ---------- Monter la prise : couper, coller, remplir un silence ----------
// Chaque jonction est un fondu enchaîné à puissance égale (40 ms) centré sur le point de coupe : la durée tombe juste,
// et calée sur les temps, la coupe ne s'entend presque pas. Tout renvoie une COPIE ; l'enregistrement d'origine reste là.
const XF = 0.04;
const tranche = (buf, a, b) => { const sr = buf.sampleRate; const i0 = Math.max(0, Math.round(a * sr)); const i1 = Math.min(buf.length, Math.round(b * sr));
  return Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c).slice(i0, Math.max(i0, i1))); };
// Recolle des morceaux (par canal) qui se chevauchent chacun de X échantillons.
function joindre(morceaux, X, sr) {
  const nCh = morceaux[0].length; const len = morceaux.reduce((s, m) => s + m[0].length, 0) - X * (morceaux.length - 1);
  const out = new AudioBuffer({ length: Math.max(1, len), numberOfChannels: nCh, sampleRate: sr });
  for (let c = 0; c < nCh; c++) {
    const y = out.getChannelData(c); let pos = 0;
    morceaux.forEach((m, k) => { const x = m[c];
      for (let i = 0; i < x.length && pos + i < y.length; i++) {
        if (k > 0 && i < X) { const g = i / X; y[pos + i] = y[pos + i] * Math.cos(g * Math.PI / 2) + x[i] * Math.sin(g * Math.PI / 2); } else y[pos + i] = x[i];
      }
      pos += x.length - X; });
  }
  return out;
}
// Un bout copié (avec une marge d'un demi-fondu de chaque côté, pour les jonctions).
export function copier(buf, a, b) { return { canaux: tranche(buf, a - XF / 2, b + XF / 2), duree: b - a, sr: buf.sampleRate }; }
// Enlève [a, b] et recolle les deux bords.
export function couper(buf, a, b) {
  const X = Math.round(XF * buf.sampleRate);
  return joindre([tranche(buf, 0, a + XF / 2), tranche(buf, b - XF / 2, buf.duration)], X, buf.sampleRate);
}
// Insère le bout copié au temps t.
export function coller(buf, t, bout) {
  const X = Math.round(XF * buf.sampleRate);
  return joindre([tranche(buf, 0, t + XF / 2), bout.canaux, tranche(buf, t - XF / 2, buf.duration)], X, buf.sampleRate);
}
// Remplace [a, b] par le bout copié, répété autant qu'il faut : la durée de la prise ne change pas.
export function remplir(buf, a, b, bout) {
  const X = Math.round(XF * buf.sampleRate); const sr = buf.sampleRate; const voulu = Math.round((b - a + XF) * sr);
  const tours = []; let n = 0; while (n < voulu + X) { tours.push(bout.canaux); n += bout.canaux[0].length - X; }
  const rempli = joindre(tours, X, sr); const plein = Array.from({ length: rempli.numberOfChannels }, (_, c) => rempli.getChannelData(c).slice(0, voulu));
  return joindre([tranche(buf, 0, a + XF / 2), plein, tranche(buf, b - XF / 2, buf.duration)], X, sr);
}

// ---------- Changer un accord DANS le son ----------
// Pour passer, par exemple, de Do majeur à Do mineur, on prend les notes de l'ancien accord qui ne sont pas dans le nouveau
// (ici le Mi) et on les déplace vers la note la plus proche du nouveau (le Mi♭), dans le spectre, pendant la mesure
// seulement : chaque pic de cette note (et ses harmoniques) glisse d'un demi-ton, phase recalée (vocodeur de phase,
// Laroche et Dolson 1999). Le reste du son ne bouge pas. On ne peut pas inventer une note absente : si le nouvel accord
// en ajoute une, on le dit. Marche le mieux sur un clavier ou une guitare clairs, sans batterie.
function fftC(re, im, inv = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inv ? 2 : -2) * Math.PI) / len; const wr = Math.cos(ang); const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1; let ci = 0;
      for (let j = 0; j < len / 2; j++) {
        const p = i + j; const q = p + len / 2; const vr = re[q] * cr - im[q] * ci; const vi = re[q] * ci + im[q] * cr;
        re[q] = re[p] - vr; im[q] = im[p] - vi; re[p] += vr; im[p] += vi;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
export function plan(de, vers) {
  const anc = GABARITS[de.q].map((i) => (de.r + i) % 12); const neu = GABARITS[vers.q].map((i) => (vers.r + i) % 12);
  const dep = {}; anc.forEach((pc) => { if (neu.includes(pc)) return; let bd = 99; neu.forEach((n2) => { const d = ((n2 - pc + 18) % 12) - 6; if (Math.abs(d) < Math.abs(bd)) bd = d; }); dep[pc] = bd; });
  const couvertes = new Set([...anc.filter((pc) => neu.includes(pc)), ...Object.entries(dep).map(([pc, d]) => (+pc + d + 12) % 12)]);
  return { dep, manque: neu.filter((pc) => !couvertes.has(pc)) };
}
export function changerAccordSon(buf, a, b, de, vers) {
  const { dep, manque } = plan(de, vers); if (!Object.keys(dep).length) return { buffer: null, dep, manque };
  const sr = buf.sampleRate; const N = 8192; const H = N / 4; const half = N / 2;
  const win = new Float32Array(N).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const s0 = Math.max(0, Math.round((a - 0.12) * sr)); const s1 = Math.min(buf.length, Math.round((b + 0.12) * sr));
  const out = new AudioBuffer({ length: buf.length, numberOfChannels: buf.numberOfChannels, sampleRate: sr });
  // Les cibles : chaque note de la classe à déplacer, de Mi1 à Do7, et ses 6 premières harmoniques.
  const cibles = []; Object.entries(dep).forEach(([pc, d]) => { for (let m = 24; m <= 96; m++) if (m % 12 === +pc) for (let h = 1; h <= 6; h++) { const k = (440 * 2 ** ((m - 69) / 12) * h * N) / sr; if (k < half - 4) cibles.push({ k, r: 2 ** (d / 12) }); } });
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const x = buf.getChannelData(c); const y = out.getChannelData(c); y.set(x);
    const debut = s0 - N; const L = s1 - debut + N; const acc = new Float32Array(L); const ws = new Float32Array(L);
    for (let f = 0; f * H < L - N; f++) {
      const re = new Float32Array(N); const im = new Float32Array(N); const o = debut + f * H;
      for (let i = 0; i < N; i++) { const j = o + i; re[i] = j >= 0 && j < x.length ? x[j] * win[i] : 0; }
      fftC(re, im); let max = 0; for (let k = 1; k < half; k++) max = Math.max(max, Math.hypot(re[k], im[k]));
      const yr = Float32Array.from(re); const yi = Float32Array.from(im); const ajouts = [];
      cibles.forEach(({ k, r }) => {
        const lo = Math.max(2, Math.floor(k * 0.985)); const hi = Math.min(half - 3, Math.ceil(k * 1.015)); let kp = -1; let mp = 0;
        for (let q = lo; q <= hi; q++) { const m2 = Math.hypot(re[q], im[q]); if (m2 > mp) { mp = m2; kp = q; } }
        if (kp < 0 || mp < max * 0.01) return;
        const dk = Math.round(kp * r - kp); if (!dk) return; const rot = (2 * Math.PI * dk * f * H) / N; const cr = Math.cos(rot); const ci = Math.sin(rot);
        for (let q = kp - 2; q <= kp + 2; q++) { ajouts.push([q + dk, re[q] * cr - im[q] * ci, re[q] * ci + im[q] * cr]); yr[q] = 0; yi[q] = 0; }
      });
      ajouts.forEach(([q, vr, vi]) => { if (q > 0 && q < half) { yr[q] += vr; yi[q] += vi; } });
      for (let k = 1; k < half; k++) { yr[N - k] = yr[k]; yi[N - k] = -yi[k]; } // spectre symétrique : le son reste réel
      fftC(yr, yi, true);
      for (let i = 0; i < N; i++) { acc[f * H + i] += yr[i] * win[i]; ws[f * H + i] += win[i] * win[i]; }
    }
    // Fondu de 80 ms à chaque bord : on entre et on sort de la mesure corrigée sans couture.
    const F = Math.round(0.08 * sr);
    for (let j = s0; j < s1; j++) { const i = j - debut; const v = ws[i] > 1e-3 ? acc[i] / ws[i] : x[j]; const g = Math.min(1, (j - s0) / F, (s1 - j) / F); y[j] = x[j] * (1 - g) + v * g; }
  }
  return { buffer: out, dep, manque };
}

// ---------- L'oreille en direct ----------
// Ce que le micro entend, image par image : les douze notes (chroma) tirées du spectre, l'accord qui y tient le mieux,
// et la hauteur de la note la plus présente (autocorrélation, comme un accordeur).
export function chromaDuSpectre(db, sr, n) {
  const ch = new Float64Array(12);
  for (let k = 2; k < db.length; k++) { const f = (k * sr) / n; if (f < 60 || f > 1800) continue; const a = 10 ** (db[k] / 20); const pc = ((Math.round(12 * Math.log2(f / 261.63)) % 12) + 12) % 12; ch[pc] += a * a * (f < 300 ? 1.4 : 1); }
  return ch;
}
export function accordDuChroma(ch) {
  const tot = ch.reduce((s, v) => s + v, 0); if (!tot) return null; let best = null;
  for (let r = 0; r < 12; r++) for (const [q, iv] of Object.entries(GABARITS)) {
    let dans = 0; iv.forEach((d) => { dans += ch[(r + d) % 12]; });
    const sc = dans / tot - (iv.length - 3) * 0.035 + (q === 'M' || q === 'm' ? 0.02 : 0);
    if (!best || sc > best.sc) best = { r, q, sc };
  }
  return best && best.sc > 0.42 ? { ...best, nom: NOTES[best.r] + SUF[best.q] } : null;
}
export function hauteurDirecte(x, sr) {
  const L = Math.min(x.length, 2048); let e = 0; for (let i = 0; i < L; i++) e += x[i] * x[i]; if (Math.sqrt(e / L) < 0.01) return null;
  const lmin = Math.floor(sr / 1000); const lmax = Math.min(L - 1, Math.floor(sr / 70)); const W = L - lmax; let best = 0; let bl = 0; const r = new Float32Array(lmax + 2);
  for (let l = lmin; l <= lmax + 1; l++) { let s = 0; let e1 = 0; let e2 = 0; for (let i = 0; i < W; i++) { s += x[i] * x[i + l]; e1 += x[i] * x[i]; e2 += x[i + l] * x[i + l]; } r[l] = s / Math.sqrt(e1 * e2 + 1e-12); }
  for (let l = lmin + 1; l <= lmax; l++) if (r[l] > best && r[l] >= r[l - 1] && r[l] >= r[l + 1]) { best = r[l]; bl = l; }
  for (let l = lmin + 1; l < bl; l++) if (r[l] >= best * 0.93 && r[l] >= r[l - 1] && r[l] >= r[l + 1]) { bl = l; best = r[l]; break; }
  if (best < 0.85 || !bl) return null;
  const d = (r[bl - 1] - r[bl + 1]) / (2 * (r[bl - 1] - 2 * r[bl] + r[bl + 1]) || 1);
  return 69 + 12 * Math.log2(sr / (bl + d) / 440);
}

// ---------- Des accords pour une voix seule ----------
// Une voix chantée n'a pas d'accords à entendre : on en propose. La tonalité vient des notes chantées (profils de
// Krumhansl), puis, mesure par mesure, on choisit l'accord de la gamme qui contient le plus de notes chantées (surtout
// celles du premier temps), avec des enchaînements qui sonnent (V → I, ii → V, IV → V…), et une fin sur la tonique.
// Viterbi : le meilleur chemin sur toute la chanson, pas un accord à la fois.
const KMAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KMIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
export function harmoniserVoix(vx, bpm, variante = 0) {
  const v3 = variante % 3; // 0 : simple · 1 : plus de mouvement · 2 : couleurs (7e)
  const notes = (vx?.notes || []).flatMap((b) => b.occ.map((t, i) => ({ m: b.m, t, d: b.occD?.[i] || 0.2 }))).sort((a, b) => a.t - b.t);
  if (notes.length < 6) return null;
  const pc = Array(12).fill(0); notes.forEach((n) => { pc[n.m % 12] += n.d; });
  const corr = (prof, k) => { const mx = pc.reduce((a, v) => a + v, 0) / 12; const mp = prof.reduce((a, v) => a + v, 0) / 12; let s = 0; let sx = 0; let sp = 0; for (let i = 0; i < 12; i++) { const x = pc[(i + k) % 12] - mx; const p = prof[i] - mp; s += x * p; sx += x * x; sp += p * p; } return s / Math.sqrt(sx * sp || 1); };
  let ton = { k: 0, mineur: false, sc: -2 };
  for (let k = 0; k < 12; k++) { const a = corr(KMAJ, k); const b = corr(KMIN, k); if (a > ton.sc) ton = { k, mineur: false, sc: a }; if (b > ton.sc) ton = { k, mineur: true, sc: b }; }
  const k = ton.k;
  // Les accords possibles, avec leur fonction (0 tonique, 1 sous-dominante, 2 dominante).
  const cand = ton.mineur
    ? [[0, 'm', 0], [3, 'M', 0], [5, 'm', 1], [7, 'M', 2], [8, 'M', 1], [10, 'M', 2]]
    : [[0, 'M', 0], [2, 'm', 1], [4, 'm', 0], [5, 'M', 1], [7, 'M', 2], [9, 'm', 0]];
  const C = cand.map(([d, q, f]) => ({ r: (k + d) % 12, q, f, tons: (q === 'm' ? [0, 3, 7] : [0, 4, 7]).map((x) => (k + d + x) % 12) }));
  const gamme = (ton.mineur ? [0, 2, 3, 5, 7, 8, 10, 11] : [0, 2, 4, 5, 7, 9, 11]).map((x) => (k + x) % 12);
  const tempo = bpm < 70 ? bpm * 2 : bpm > 150 ? bpm / 2 : bpm; const mes = (4 * 60) / tempo;
  const t0 = notes[0].t; const fin = notes.at(-1).t + notes.at(-1).d; const M = Math.max(1, Math.ceil((fin - t0) / mes));
  // Ce que chaque accord vaut dans chaque mesure.
  const E = [...Array(M)].map((_, j) => C.map((c) => {
    const a = t0 + j * mes; const b = a + mes; let s = 0;
    notes.forEach((n) => { const o = Math.min(b, n.t + n.d) - Math.max(a, n.t); if (o <= 0) return; const p = n.m % 12; const fort = n.t <= a + mes * 0.15 ? 1.6 : 1; s += o * fort * (c.tons.includes(p) ? 1 : gamme.includes(p) ? -0.15 : -0.6); });
    return s / mes;
  }));
  const T = (x, y) => { const a = C[x]; const b = C[y]; if (x === y) return v3 === 1 ? -0.6 : -0.12; let v = 0; if (a.f === 2 && b.f === 0 && y === 0) v += 0.35; if (a.f === 1 && b.f === 2) v += 0.25; if (a.f === 0 && b.f === 1) v += 0.12; if (a.f === 2 && b.f === 1) v -= 0.15; return v; };
  let V = C.map((_, i) => E[0][i] + (i === 0 ? 0.3 : C[i].f === 0 ? 0.1 : 0)); const arr = [];
  for (let j = 1; j < M; j++) { const nv = []; const ar = []; C.forEach((_, y) => { let best = -Infinity; let bi = 0; C.forEach((__, x) => { const v = V[x] + T(x, y); if (v > best) { best = v; bi = x; } }); nv.push(best + E[j][y] + (j === M - 1 && y === 0 ? 0.4 : 0)); ar.push(bi); }); V = nv; arr.push(ar); }
  let i = V.indexOf(Math.max(...V)); const chemin = [i]; for (let j = arr.length - 1; j >= 0; j--) { i = arr[j][i]; chemin.unshift(i); }
  const segs = [];
  chemin.forEach((ci, j) => { const c0 = C[ci]; const c = v3 === 2 ? { ...c0, q: c0.q === 'm' ? 'm7' : c0.f === 2 ? '7' : 'maj7' } : c0; const a = t0 + j * mes; const last = segs.at(-1); if (last && last.r === c.r && last.q === c.q) { last.b = a + mes; last.temps += 4; } else segs.push({ r: c.r, q: c.q, a, b: a + mes, nom: NOTES[c.r] + SUF[c.q], temps: 4 }); });
  segs.propose = true; segs.variante = variante; segs.ton = `${NOTES[k]} ${ton.mineur ? 'mineur' : 'majeur'}`; segs.clair = [];
  return segs;
}

// ---------- Réduire le bruit (souffle d'un cellulaire, ventilation, rumeur de la pièce) ----------
// Soustraction spectrale : on mesure le « fond » du bruit dans les moments les plus calmes (les 12 % de trames les plus
// faibles), puis, trame par trame, on baisse chaque fréquence qui ne dépasse pas assez ce fond. Le gain est lissé dans
// le temps et entre fréquences voisines, pour éviter les petits sifflements (« bruit musical »). Le son sort en mono.
function fftDB(re, im, inv = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = ((inv ? 2 : -2) * Math.PI) / len; const wr = Math.cos(a); const wi = Math.sin(a);
    for (let i = 0; i < n; i += len) { let cr = 1; let ci = 0; for (let k = 0; k < len / 2; k++) { const p = i + k; const q2 = p + len / 2; const tr = re[q2] * cr - im[q2] * ci; const ti = re[q2] * ci + im[q2] * cr; re[q2] = re[p] - tr; im[q2] = im[p] - ti; re[p] += tr; im[p] += ti; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
export async function reduireBruit(buf, { force = 1, onStep = () => {} } = {}) {
  // Version douce (1.25). L'ancienne soustrayait fort (×2,2) jusqu'à −23 dB et passait tout en mono : le souffle partait,
  // mais la musique sonnait « sous l'eau », métallique. Ici : un filtre de Wiener (on garde ce qui dépasse le bruit, en
  // proportion), lissé dans le temps, qui ne descend jamais sous −12 dB, et la stéréo reste intacte.
  onStep('Je mesure le bruit de fond…'); await pause();
  const sr = buf.sampleRate; const L = buf.length; const C = buf.numberOfChannels; const canaux = [...Array(C)].map((_, c) => buf.getChannelData(c));
  const x = new Float32Array(L); for (let c = 0; c < C; c++) for (let i = 0; i < L; i++) x[i] += canaux[c][i] / C;
  const N = 2048; const H = 512; const B = N / 2 + 1; const w = new Float32Array(N); for (let i = 0; i < N; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const nT = Math.max(1, Math.floor((L - N) / H) + 1); const re = new Float64Array(N); const im = new Float64Array(N);
  // 1. Le bruit, bande par bande : le niveau sous lequel le son ne descend presque jamais (le 10e centile des trames).
  //    Plus sûr que « les trames les plus calmes » : une intro douce n'est pas prise pour du bruit.
  const pas = Math.max(1, Math.floor(nT / 1200)); const ech = []; for (let t = 0; t < nT; t += pas) ech.push(t);
  const spec = ech.map((t) => { for (let i = 0; i < N; i++) { re[i] = (x[t * H + i] || 0) * w[i]; im[i] = 0; } fftDB(re, im); const p = new Float32Array(B); for (let k = 0; k < B; k++) p[k] = re[k] * re[k] + im[k] * im[k]; return p; });
  const bruit = new Float64Array(B); const col = new Float32Array(spec.length);
  for (let k = 0; k < B; k++) { for (let n = 0; n < spec.length; n++) col[n] = spec[n][k]; col.sort(); bruit[k] = col[Math.floor(col.length * 0.1)] * 1.2; }
  // 2. Les gains de Wiener, trame par trame (calculés sur le mélange, appliqués à chaque canal).
  const plancher = Math.pow(10, -(6 + 6 * Math.min(1.5, force)) / 20); // −12 dB à force 1
  const sorties = canaux.map(() => new Float32Array(L)); const norme = new Float32Array(L);
  const prec = new Float64Array(B); const g = new Float32Array(B); const reC = new Float64Array(N); const imC = new Float64Array(N);
  for (let t = 0; t < nT; t++) {
    const o = t * H; for (let i = 0; i < N; i++) { re[i] = (x[o + i] || 0) * w[i]; im[i] = 0; } fftDB(re, im);
    for (let k = 0; k < B; k++) {
      const p = re[k] * re[k] + im[k] * im[k]; const post = p / (bruit[k] + 1e-12);
      const prio = 0.96 * (prec[k] / (bruit[k] + 1e-12)) + 0.04 * Math.max(post - 1, 0); // « décision dirigée » : pas de gazouillis
      const v = Math.max(plancher, prio / (1 + prio)); g[k] = v; prec[k] = v * v * p;
    }
    for (let k = 0; k < B; k++) g[k] = (g[Math.max(0, k - 1)] + 2 * g[k] + g[Math.min(B - 1, k + 1)]) / 4;
    for (let c = 0; c < C; c++) {
      for (let i = 0; i < N; i++) { reC[i] = (canaux[c][o + i] || 0) * w[i]; imC[i] = 0; } fftDB(reC, imC);
      for (let k = 0; k < B; k++) { reC[k] *= g[k]; imC[k] *= g[k]; if (k > 0 && k < N / 2) { reC[N - k] = reC[k]; imC[N - k] = -imC[k]; } }
      fftDB(reC, imC, true); const y = sorties[c]; for (let i = 0; i < N; i++) y[o + i] += reC[i] * w[i];
    }
    for (let i = 0; i < N; i++) norme[o + i] += w[i] * w[i];
    if (t % 300 === 0) { onStep(`Je nettoie le son… ${Math.round((t / nT) * 100)} %`); await pause(); }
  }
  const out = new AudioBuffer({ numberOfChannels: C, length: L, sampleRate: sr }); let pic = 0;
  for (let c = 0; c < C; c++) { const d = out.getChannelData(c); const y = sorties[c]; for (let i = 0; i < L; i++) { d[i] = norme[i] > 1e-3 ? y[i] / norme[i] : 0; pic = Math.max(pic, Math.abs(d[i])); } }
  if (pic > 0.99) for (let c = 0; c < C; c++) { const d = out.getChannelData(c); for (let i = 0; i < L; i++) d[i] *= 0.99 / pic; }
  return out;
}

// Où la musique commence et finit. Un mémo garde souvent ce qu'il y a autour : on se parle avant de jouer, ou après
// (« on la refait? »). Le réducteur de bruit n'y peut rien : une voix qui parle n'est pas un bruit de fond régulier.
// Ici, la musique = là où des accords tiennent (au moins 0,9 s chacun), denses sur 7 secondes (au moins la moitié).
// Des paroles dites n'en font pas : quelques « accords » courts et épars, au plus.
export function bordsMusique(accs, duree) {
  const seg = (accs || []).filter((x) => x.nom && x.b - x.a >= 0.9);
  if (seg.length < 4 || !(duree > 10)) return null;
  const n = Math.ceil(duree); const cov = new Float32Array(n);
  seg.forEach((x) => { for (let s = Math.floor(x.a); s < Math.ceil(x.b) && s < n; s++) cov[s] += Math.max(0, Math.min(x.b, s + 1) - Math.max(x.a, s)); });
  const dens = (s) => { let t = 0; for (let k = s - 3; k <= s + 3; k++) t += cov[k] ?? 0; return t / 7; };
  let fin = n - 1; while (fin > 0 && dens(fin) < 0.5) fin--;
  let deb = 0; while (deb < n - 1 && dens(deb) < 0.5) deb++;
  if (fin <= deb) return null;
  const finT = Math.min(duree, Math.max(...seg.filter((x) => x.a <= fin + 1).map((x) => x.b)));
  const debT = Math.max(0, Math.min(...seg.filter((x) => x.b >= deb).map((x) => x.a)));
  return { debut: debT, fin: finT };
}
