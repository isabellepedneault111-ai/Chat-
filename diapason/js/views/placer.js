// Placer mes paroles : une pièce de Frog joue, j'écris mes lignes, et FLIP montre où tombent les syllabes.
// Plusieurs placements possibles (sur le temps, contretemps, syncopé, lyrique, débit serré…), chacun avec son nombre
// de syllabes idéal, les accents toniques sur les temps forts ou à côté, et un guide vocal : la note de chaque syllabe.
// Prosodie : les syllabes accentuées vont sur les temps forts, sinon le texte « boite » (Pattison 2009).
import { audio, out } from '../audio.js';
import { joue, prechargerSons } from '../sampler.js';
import { espace, profileOf, saveEntry, audioURL } from '../espace.js';
import { loadLexique, lineSyll, wordSyll } from '../lexique.js';
import { store, toast } from '../ui.js';
import { esc } from './carnet.js';
import { nomNote } from '../oreille.js';

// Les pièces : tempo et premier temps mesurés dans les fichiers ; la gamme sert au guide vocal.
const PIECES_FROG = {
  projet1: { nom: 'Projet 1, après la pause (Frog)', url: 'data/sons/frog-visite.mp3', bpm: 120, t1: 34.98, ton: 'ré mineur', tonique: 62, gamme: [2, 4, 5, 7, 9, 0], accord: [2, 5, 9] },
  joywalk: { nom: 'Joy Walk (Frog)', url: 'data/sons/frog-joywalk.mp3', bpm: 116.6, t1: 16.43, ton: 'sol majeur', tonique: 67, gamme: [7, 9, 11, 0, 2, 4], accord: [7, 11, 2] },
};
// Une ligne = deux mesures = 32 doubles-croches. [pas, durée, fort]
const S = (l) => l.map(([s, d, f]) => ({ s, d, f: !!f }));
export const PLACEMENTS = [
  { id: 'temps', nom: 'Sur le temps', idee: 'Une syllabe par temps : posé, clair, facile à chanter.', slots: S([[0, 4, 1], [4, 4], [8, 4, 1], [12, 4], [16, 4, 1], [20, 4], [24, 8, 1]]) },
  { id: 'croches', nom: 'En croches', idee: 'Deux syllabes par temps : le débit d’une conversation.', slots: S([[0, 2, 1], [2, 2], [4, 2], [6, 2], [8, 2, 1], [10, 2], [12, 2], [14, 2], [16, 2, 1], [18, 2], [20, 2], [22, 2], [24, 8, 1]]) },
  { id: 'contre', nom: 'Contretemps', idee: 'Chaque syllabe arrive juste après le temps : ça balance, ça flotte.', slots: S([[2, 4, 1], [6, 4], [10, 4, 1], [14, 4], [18, 4, 1], [22, 4], [26, 6, 1]]) },
  { id: 'syncope', nom: 'Syncopé 3-3-2', idee: 'Le balancement des musiques latines et de la pop actuelle.', slots: S([[0, 3, 1], [3, 3], [6, 2, 1], [8, 3], [11, 3], [14, 2], [16, 3, 1], [19, 3], [22, 10, 1]]) },
  { id: 'lyrique', nom: 'Lyrique', idee: 'Peu de mots, des notes longues : pour un refrain qui s’envole.', slots: S([[0, 6, 1], [6, 2], [8, 8, 1], [16, 6, 1], [22, 2], [24, 8, 1]]) },
  { id: 'retard', nom: 'Départ en retard', idee: 'On laisse passer le premier temps, puis on entre : plus de tension.', slots: S([[4, 2], [6, 2], [8, 2, 1], [10, 2], [12, 2], [14, 2], [16, 2, 1], [18, 2], [20, 2], [22, 2], [24, 8, 1]]) },
  { id: 'dense', nom: 'Débit serré', idee: 'Des doubles-croches : presque parlé, pour un couplet qui raconte.', slots: S([[0, 1, 1], [1, 1], [2, 1], [3, 1], [4, 1, 1], [6, 1], [7, 1], [8, 1, 1], [9, 1], [10, 1], [11, 1], [12, 1, 1], [14, 1], [15, 1], [16, 1, 1], [17, 1], [18, 1], [19, 1], [20, 1, 1], [22, 2], [24, 8, 1]]) },
];
const PETITS = new Set('le la les l un une des de du d et ou à au aux en y ne n se s ce c je j tu il elle on nous vous ils elles me m te t ma mon ta ton sa son mes tes ses que qu qui pour par sur dans avec sans mais si'.split(' '));

// Les syllabes chantées d'une ligne, et l'accent tonique : en français, sur la dernière syllabe prononcée du groupe
// (fin de ligne, avant une virgule), plus doucement sur la fin des mots pleins.
export function syllabes(ligne) {
  const { words } = lineSyll(ligne);
  const out = [];
  const coupes = new Set(); // mots suivis d'une ponctuation
  let k = 0; ligne.replace(/[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ'’]+|[,;:.!?—]/g, (m) => { if (/^[,;:.!?—]$/.test(m)) coupes.add(k - 1); else k++; return m; });
  words.forEach((w, i) => {
    const chant = w.parts.map((p, j) => ({ p, j })).filter(({ j }) => !w.silent.includes(j));
    const petit = PETITS.has(w.word.toLowerCase().replace(/['’]$/, ''));
    // Un e muet chanté (« secon-des ») ne porte jamais l'accent : il va sur la syllabe d'avant.
    const muet = !/['’]$/.test(w.word) && wordSyll(w.word).mute && !w.silent.includes(w.parts.length - 1) && chant.length > 1;
    const tonique = chant.length - 1 - (muet ? 1 : 0);
    chant.forEach(({ p }, j) => {
      const ici = j === tonique;
      out.push({ txt: p, mot: w.word, accent: ici && (i === words.length - 1 || coupes.has(i)) ? 2 : ici && !petit && w.word.length >= 3 ? 1 : 0, petit: petit || (muet && j === chant.length - 1) });
    });
  });
  return out;
}

// Où chaque syllabe tombe dans un placement : on essaie quelques départs et on garde celui où les accents
// tombent le mieux sur les temps forts, la fin de ligne sur la dernière place.
export function placer(syl, slots, opts = {}) {
  const N = syl.length; const M = slots.length;
  // Force d'un emplacement : 3 = premier temps de la mesure, 2 = troisième temps, 1 = les autres temps, 0 = entre les temps.
  const niv = (x) => (x.s % 16 === 0 ? 3 : x.s % 8 === 0 ? 2 : x.s % 4 === 0 ? 1 : 0);
  const saut = opts.saut ?? 0.6; // sauter un emplacement prévu coûte un peu (on garde le rythme choisi)
  const gain = (s, x, i) => {
    const n = niv(x); let g = 0;
    if (s.accent === 2) g = n >= 2 ? 4 + n : n === 1 ? 2.5 : -4; // la syllabe forte d'un mot : sur un temps, idéalement fort
    else if (s.accent === 1) g = n ? 1 + n * 0.4 : -0.5;
    else if (s.petit) g = n >= 2 ? -2 : n === 1 ? -0.8 : 0.3; // « le », « de », « tu » : pas sur le premier temps
    else g = n >= 2 ? -0.8 : 0;
    if (i === N - 1 && n === 0) g -= 2; // la fin de ligne se pose
    return g;
  };
  let best = null;
  if (N && N <= M) {
    // Programmation dynamique : chaque syllabe choisit son emplacement, dans l'ordre, en sautant au besoin.
    const f = [...Array(N)].map(() => new Float64Array(M).fill(-1e9)); const de = [...Array(N)].map(() => new Int16Array(M).fill(-1));
    for (let j = 0; j <= M - N; j++) f[0][j] = gain(syl[0], slots[j], 0) - j * saut * 0.5;
    for (let i = 1; i < N; i++) {
      const memeMot = syl[i].mot === syl[i - 1].mot;
      for (let j = i; j <= M - N + i; j++) {
        const g = gain(syl[i], slots[j], i);
        for (let k = i - 1; k < j; k++) {
          if (f[i - 1][k] < -1e8) continue;
          const ecart = slots[j].s - slots[k].s; let pen = (j - k - 1) * saut;
          if (memeMot && ecart > 4) pen += (ecart - 4) * 0.6; // un mot ne se disloque pas
          if (!memeMot && ecart > 8) pen += (ecart - 8) * 0.25;
          const v = f[i - 1][k] + g - pen; if (v > f[i][j]) { f[i][j] = v; de[i][j] = k; }
        }
      }
    }
    let jb = -1; for (let j = N - 1; j < M; j++) if (jb < 0 || f[N - 1][j] - (M - 1 - j) * saut * 0.5 > f[N - 1][jb] - (M - 1 - jb) * saut * 0.5) jb = j;
    const pos = Array(N); for (let i = N - 1, j = jb; i >= 0; i--) { pos[i] = j; j = de[i][j]; }
    best = { score: syl.reduce((t, s, i) => t + (s.accent === 2 ? (slots[pos[i]].f ? 4 : -4) : 0), 0), pos, o: pos[0] };
  } else {
    const o = M - N; const pos = syl.map((_, i) => (slots[i + o] ? i + o : -1));
    best = { score: -3 * Math.max(0, N - M), pos, o };
  }
  const forts = syl.filter((s) => s.accent).length * 4 || 1;
  const trop = Math.max(0, N - M); const libres = Math.max(0, M - N);
  const aCote = syl.filter((s, i) => s.accent === 2 && best.pos[i] >= 0 && !slots[best.pos[i]].f).map((s) => s.mot);
  const petitsForts = syl.filter((s, i) => s.petit && !s.accent && best.pos[i] >= 0 && slots[best.pos[i]].f).map((s) => s.mot);
  const note = Math.max(0, Math.min(100, Math.round(60 + (best.score / forts) * 40 - trop * 12 - Math.max(0, libres - 3) * 4)));
  return { ...best, trop, libres, aCote, petitsForts, note };
}

// Le guide vocal : une note par syllabe, dans la gamme de la pièce et la voix de la personne.
// Les accents prennent les notes de l'accord ; la fin de ligne se pose sur la tonique ; le reste marche par degrés.
function melodie(syl, pl, slots, P, voix, variante) {
  const centre = voix ? Math.round((voix.low + voix.high) / 2) : P.tonique;
  let base = P.tonique; while (base < centre - 6) base += 12; while (base > centre + 6) base -= 12;
  const dansGamme = (m) => P.gamme.includes(((m % 12) + 12) % 12);
  const versAccord = (m) => { for (let d = 0; d < 7; d++) { if (P.accord.includes(((m + d) % 12 + 12) % 12)) return m + d; if (P.accord.includes(((m - d) % 12 + 12) % 12)) return m - d; } return m; };
  const pas = (m, dir) => { let x = m + dir; while (!dansGamme(x)) x += dir; return x; };
  const n = syl.length; const notes = [];
  const forme = [(i) => Math.sin((i / Math.max(1, n - 1)) * Math.PI) * 5, (i) => 4 - (i / Math.max(1, n - 1)) * 6, (i) => -3 + (i / Math.max(1, n - 1)) * 7][variante % 3];
  let cur = base;
  syl.forEach((s, i) => {
    const visee = base + forme(i);
    if (i === n - 1) cur = versAccord(base);
    else if (pl.pos[i] >= 0 && slots[pl.pos[i]].f) cur = versAccord(Math.round(visee));
    else cur = pas(cur, visee > cur ? 1 : -1);
    if (voix) { while (cur > voix.high - 1) cur -= 12; while (cur < voix.low + 1) cur += 12; }
    notes.push(cur);
  });
  return notes;
}

// Nos pièces gardées dans l'espace (« ⭐ Mettre dans nos pièces » dans L'oreille) : elles rejoignent la liste.
function piecesEspace() {
  if (!espace.connected) return {};
  const o = {};
  espace.entries.filter((e) => e.audio && e.data?.piece).forEach((e) => {
    const p = e.data.piece; let ton = 60 + (p.tonique || 0); if (ton > 66) ton -= 12;
    const rel = p.mineur ? [0, 2, 3, 5, 7, 10] : [0, 2, 4, 5, 7, 9];
    const N = ['do', 'do♯', 'ré', 'mi♭', 'mi', 'fa', 'fa♯', 'sol', 'la♭', 'la', 'si♭', 'si'];
    o[`esp:${e.id}`] = { nom: `${e.title || 'Notre pièce'} (${e.author || ''})`, audio: e.audio, bpm: p.bpm || 100, t1: p.t1 || 0, ton: `${N[(p.tonique || 0) % 12]} ${p.mineur ? 'mineur' : 'majeur'}`, tonique: ton, gamme: rel.map((x) => (x + (p.tonique || 0)) % 12), accord: (p.mineur ? [0, 3, 7] : [0, 4, 7]).map((x) => (x + (p.tonique || 0)) % 12) };
  });
  return o;
}

export default {
  id: 'placer',
  mount(el) {
    const PIECES = { ...PIECES_FROG, ...piecesEspace() };
    let piece = store.get('placerPiece', 'projet1'); if (!PIECES[piece]) piece = 'projet1'; const voulue = (location.hash.match(/[?&]piece=(\w+)/) || [])[1]; if (voulue && PIECES[voulue]) piece = voulue;
    // Chaque musique a son propre texte (avant, un seul texte servait à toutes).
    const norm = (x) => String(x || '').toLowerCase().replace(/\s*\((frog|zaza|sans bruit)\)/g, '').replace(/[«»"]/g, '').trim();
    const textes = store.get('placerTextes', null) || { [piece]: store.get('placerTexte', '') };
    // Des lignes qui arrivent d'ailleurs (Mots sur la grille, le relais) : sur la musique du même nom si elle est là.
    const arrivee = store.get('placerArrivee', null);
    if (arrivee?.texte) {
      const cible = arrivee.chanson && Object.keys(PIECES).find((k) => { const a = norm(PIECES[k].nom); const b = norm(arrivee.chanson); return a && b && (a === b || a.startsWith(b) || b.startsWith(a)); });
      if (cible) piece = cible; textes[piece] = arrivee.texte; store.set('placerArrivee', null);
    }
    const garderTextes = () => { store.set('placerTextes', textes); store.set('placerPiece', piece); store.set('placerTexte', textes[piece] || ''); };
    garderTextes(); let decale = false; let guide = true; let actif = 0;
    const tampons = {}; let lecture = null; let raf = 0;
    const voix = espace.connected ? profileOf(espace.me)?.voix || null : null;
    el.innerHTML = `
      <div class="mod-head"><div>
        <p class="eyebrow">Placer mes paroles</p>
        <h1>Tes mots, sur sa musique.</h1>
        <p class="muted">Écris une ligne : le labo compte les syllabes chantées, trouve les accents toniques et te montre plusieurs façons de la poser sur le temps. Écoute chaque version sur la pièce, avec la note à chanter sur chaque syllabe.</p>
      </div></div>
      <section class="panel pl-top">
        <label class="field"><span>La musique</span><select data-p="piece">${Object.entries(PIECES).map(([k, p]) => `<option value="${k}" ${k === piece ? 'selected' : ''}>${esc(p.nom)}</option>`).join('')}</select></label>
        <label class="pl-opt"><input type="checkbox" data-p="guide" checked> Guide vocal (la note de chaque syllabe)</label>
        <label class="pl-opt"><input type="checkbox" data-p="decale"> Tout décaler sur le contretemps</label>
        <p class="pl-info muted small"></p>
      </section>
      <div class="pl-grid">
        <section class="panel pl-ecrire">
          <h2>Mes lignes <small class="pl-a-qui muted"></small></h2>
          <p class="muted small">Une ligne de chanson par ligne. Chaque ligne dure deux mesures. Touche une ligne pour voir ses placements.</p>
          <textarea class="pl-texte" rows="8" placeholder="Écris ici ta première ligne de chanson…&#10;(une ligne de chanson par ligne)">${esc(textes[piece] || '')}</textarea>
          <p class="mo-astuce">Double-clique un mot : ses rimes (de la plus riche à la plus simple) et ses synonymes.</p>
          <ol class="pl-lignes"></ol>
          <div class="ec-row pl-deplacer"><span class="small">Ces lignes vont avec une autre musique?</span><select data-p="vers" aria-label="La musique où mettre ce texte">${Object.entries(PIECES).map(([k, p]) => `<option value="${k}">${esc(p.nom)}</option>`).join('')}</select><button class="btn small" data-p="deplacer" data-bulle="Tes lignes quittent cette musique et vont sur celle choisie à gauche.">↪ Déplacer mes lignes</button></div>
          <div class="ec-row"><button class="btn" data-p="tout" data-bulle="La musique joue, et chaque ligne est chantée (guide vocal) sur son meilleur placement.">▶ Écouter toutes mes lignes</button>${espace.connected ? '<button class="btn" data-p="garder">Dans le journal</button>' : ''}</div>
        </section>
        <section class="pl-versions" aria-live="polite"></section>
      </div>
      <p class="or-src-note muted small">Comment : syllabes chantées selon le lexique et la règle du e muet ; accent tonique sur la dernière syllabe prononcée du groupe (fin de ligne, avant une virgule) ; les accents vont sur les temps forts (en or), les petits mots (le, de, et…) plutôt sur les temps faibles. Le guide vocal reste dans ${voix ? 'ta tessiture mesurée' : 'une zone moyenne (fais le test de tessiture pour l’ajuster à ta voix)'}.</p>`;
    const q = (s) => el.querySelector(s);
    const P = () => PIECES[piece];
    const slotsDe = (pl) => (decale ? pl.slots.map((x) => ({ ...x, s: Math.min(31, x.s + 2), d: Math.max(1, Math.min(x.d, 32 - x.s - 2)) })) : pl.slots);
    const lignes = () => q('.pl-texte').value.split('\n').map((l) => l.trim()).filter(Boolean);

    // Redessine les lignes de paroles à placer sur la pièce, avec leurs syllabes et leurs accents.
    function rendre() {
      const qui = q('.pl-a-qui'); if (qui) qui.textContent = `pour « ${P().nom} »`;
      const L = lignes(); actif = Math.min(actif, Math.max(0, L.length - 1));
      q('.pl-info').textContent = `${P().ton} · ${P().bpm} BPM · une ligne = deux mesures (${(8 * 60 / P().bpm).toFixed(1).replace('.', ',')} s)`;
      q('.pl-lignes').innerHTML = L.map((l, i) => { const n = syllabes(l).length; return `<li class="${i === actif ? 'on' : ''}" data-l="${i}"><span>${esc(l)}</span><b>${n} syll.</b></li>`; }).join('');
      const box = q('.pl-versions');
      el.querySelectorAll('[data-p=tout],[data-p=garder],[data-p=deplacer]').forEach((b) => { b.disabled = !L.length; });
      q('.pl-deplacer').hidden = !L.length;
      if (!L.length) { box.innerHTML = `<div class="panel pl-vide"><h2>Comment ça marche</h2><ol><li><b>Écris une ligne</b> dans la case à gauche (une ligne de chanson par ligne).</li><li><b>Ici apparaissent 4 façons</b> de la poser sur « ${esc(P().nom)} » : où tombent les syllabes, les accents, la note à chanter.</li><li><b>▶ Écouter</b> : la musique joue avec ta ligne chantée par-dessus.</li></ol>
        <div class="ec-row"><button class="btn primary" data-p="exemple">Essayer avec un exemple</button><a class="btn" href="#/mots">La grille de la chanson, avec des idées de mots →</a></div></div>`; return; }
      const syl = syllabes(L[actif]);
      const res = PLACEMENTS.map((pl, v) => { const sl = slotsDe(pl); const r = placer(syl, sl); return { pl, sl, r, notes: melodie(syl, r, sl, P(), voix, v) }; }).sort((a, b) => b.r.note - a.r.note);
      box.innerHTML = `<h2>« ${esc(L[actif])} » <small class="muted">${syl.length} syllabes chantées</small></h2>` + res.map(({ pl, sl, r, notes }, k) => {
        const cases = [...Array(32)].map((_, s) => `<i class="${s % 4 === 0 ? 'b' : ''} ${s % 16 === 0 ? 'm' : ''} ${sl.some((x) => x.s === s && x.f) ? 'f' : ''}"></i>`).join('');
        const blocs = syl.map((s, i) => { const k2 = r.pos[i]; if (k2 < 0) return ''; const x = sl[k2]; return `<span class="pl-syl ${s.accent === 2 ? 'a2' : s.accent ? 'a1' : ''} ${x.f ? 'sur-f' : ''}" style="left:${(x.s / 32) * 100}%;width:${(x.d / 32) * 100}%" data-i="${i}"><b>${esc(s.txt)}</b>${guide ? `<small>${nomNote(notes[i])}</small>` : ''}</span>`; }).join('');
        const conseils = [];
        if (r.trop) conseils.push(`<b class="neg">${r.trop} syllabe${r.trop > 1 ? 's' : ''} de trop</b> : enlève-en ${r.trop}, ou prends un placement plus serré.`);
        else if (r.libres > 2) conseils.push(`${r.libres} places libres : tu peux allonger la ligne, ou la laisser respirer.`);
        else conseils.push(`<b class="pos">${syl.length} syllabes pour ${sl.length} places</b> : ça rentre.`);
        if (r.aCote.length) conseils.push(`L’accent de « ${esc(r.aCote.join(' », « '))} » tombe à côté du temps : déplace le mot, ou change de placement.`);
        if (r.petitsForts.length) conseils.push(`« ${esc([...new Set(r.petitsForts)].join(' », « '))} » sur un temps fort : un petit mot y sonne appuyé.`);
        return `<article class="panel pl-v" data-k="${k}" data-id="${pl.id}">
          <header><h3>${esc(pl.nom)}</h3><span class="pl-note" style="--n:${r.note}">${r.note} %</span><button class="btn small" data-p="jouer" data-id="${pl.id}">▶ Écouter</button></header>
          <p class="muted small">${esc(pl.idee)} Idéal : ${sl.length} syllabes.</p>
          <div class="pl-piste"><div class="pl-cases">${cases}</div>${blocs}<div class="pl-tete"></div></div>
          <p class="pl-conseil small">${conseils.join(' ')}</p>
        </article>`;
      }).join('');
    }

    // Charge (une seule fois) le son d’une pièce de Frog.
    async function tampon(id) {
      if (!tampons[id]) tampons[id] = (PIECES[id].audio ? audioURL(PIECES[id].audio) : Promise.resolve(PIECES[id].url)).then((u) => fetch(u)).then((r) => r.arrayBuffer()).then((b) => audio().decodeAudioData(b));
      return tampons[id];
    }
    // Arrête la lecture de la pièce.
    function arreter() {
      cancelAnimationFrame(raf);
      if (lecture) { lecture.src.forEach((s) => { try { s.stop(); } catch { /* déjà arrêtée */ } }); lecture = null; }
      el.querySelectorAll('.pl-tete').forEach((t) => { t.style.opacity = 0; });
      el.querySelectorAll('[data-p=jouer]').forEach((b) => { b.textContent = '▶ Écouter'; });
    }
    // Joue la pièce depuis un temps fort : une mesure d'élan, puis chaque ligne sur deux mesures, avec le guide vocal.
    async function jouer(suite, bouton) {
      arreter();
      const c = audio(); await c.resume(); const p = P();
      if (guide) prechargerSons(['voix']);
      const buf = await tampon(piece);
      const noire = 60 / p.bpm; const dc = noire / 4; const mesure = 4 * noire;
      const depart = p.t1 + 4 * mesure; // un premier temps, quelques mesures après le début de la boucle
      const t0 = c.currentTime + 0.15; const t1 = t0 + mesure; // la mesure d'élan
      const src = c.createBufferSource(); src.buffer = buf; const g = c.createGain(); g.gain.value = guide ? 0.7 : 0.9;
      src.connect(g).connect(out()); src.start(t0, depart); const fin = t1 + suite.length * 2 * mesure + 0.3; src.stop(fin + 0.6);
      g.gain.setValueAtTime(g.gain.value, fin); g.gain.linearRampToValueAtTime(0.0001, fin + 0.5);
      lecture = { src: [src] };
      suite.forEach((it, j) => {
        if (!guide) return;
        it.syl.forEach((s, i) => { const k = it.r.pos[i]; if (k < 0) return; const x = it.sl[k]; joue('voix', it.notes[i], { when: t1 + j * 2 * mesure + x.s * dc, dur: Math.max(0.12, x.d * dc * 0.9), vel: s.accent ? 0.9 : 0.7 }); });
      });
      if (bouton) bouton.textContent = '■ Arrêter';
      const tick = () => {
        const t = c.currentTime;
        if (!lecture || t > fin) { arreter(); return; }
        const j = Math.floor((t - t1) / (2 * mesure)); const it = suite[Math.max(0, Math.min(suite.length - 1, j))];
        const pos = ((t - t1) - j * 2 * mesure) / (2 * mesure);
        el.querySelectorAll('.pl-tete').forEach((h) => { h.style.opacity = 0; });
        const carte = it.carte && el.querySelector(it.carte);
        if (carte && t >= t1) { const h = carte.querySelector('.pl-tete'); h.style.opacity = 1; h.style.left = `${pos * 100}%`; }
        if (it.ligne != null && t >= t1) el.querySelectorAll('.pl-lignes li').forEach((li) => li.classList.toggle('chante', +li.dataset.l === it.ligne));
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }
    const versionDe = (texte, id, v) => { const pl = PLACEMENTS.find((x) => x.id === id); const sl = slotsDe(pl); const syl = syllabes(texte); const r = placer(syl, sl); return { syl, sl, r, notes: melodie(syl, r, sl, P(), voix, v) }; };

    el.addEventListener('input', (e) => { if (e.target.classList.contains('pl-texte')) { textes[piece] = e.target.value; garderTextes(); arreter(); rendre(); } });
    el.addEventListener('change', (e) => {
      const p = e.target.dataset.p;
      if (p === 'vers') return;
      if (p === 'piece') { textes[piece] = q('.pl-texte').value; piece = e.target.value; q('.pl-texte').value = textes[piece] || ''; actif = 0; garderTextes(); arreter(); rendre(); }
      if (p === 'guide') { guide = e.target.checked; rendre(); }
      if (p === 'decale') { decale = e.target.checked; arreter(); rendre(); }
    });
    el.addEventListener('click', async (e) => {
      const li = e.target.closest('.pl-lignes li'); if (li) { actif = +li.dataset.l; arreter(); rendre(); return; }
      const b = e.target.closest('[data-p]'); const p = b?.dataset.p;
      if (p === 'exemple') { const t = q('.pl-texte'); t.value = 'Vingt secondes de silence\net ton piano revient me chercher'; textes[piece] = t.value; garderTextes(); actif = 0; rendre(); t.focus(); return; }
      if (p === 'deplacer') {
        const v = q('[data-p=vers]').value; if (!v || v === piece) return; const t = q('.pl-texte').value; if (!t.trim()) return;
        if ((textes[v] || '').trim() && !confirm(`« ${PIECES[v].nom} » a déjà un texte. Le remplacer?`)) return;
        textes[v] = t; textes[piece] = ''; piece = v; q('[data-p=piece]').value = v; q('.pl-texte').value = t; actif = 0; garderTextes(); arreter(); rendre(); toast(`Le texte est maintenant sur « ${PIECES[v].nom} ».`); return;
      }
      if (p === 'jouer') {
        if (b.textContent.startsWith('■')) { arreter(); return; }
        const L = lignes(); const v = PLACEMENTS.findIndex((x) => x.id === b.dataset.id);
        const it = versionDe(L[actif], b.dataset.id, v);
        jouer([{ ...it, carte: `.pl-v[data-id="${b.dataset.id}"]`, ligne: actif }, { ...it, carte: `.pl-v[data-id="${b.dataset.id}"]`, ligne: actif }], b);
      }
      if (p === 'tout') {
        const L = lignes(); if (!L.length) return;
        // Pour chaque ligne, son meilleur placement : la chanson entière, posée sur la pièce.
        const suite = L.map((l, i) => { const best = PLACEMENTS.map((pl, v) => ({ v, id: pl.id, ...versionDe(l, pl.id, v) })).sort((a, z) => z.r.note - a.r.note)[0]; return { ...best, ligne: i }; });
        jouer(suite, null);
      }
      if (p === 'garder') {
        const L = lignes(); if (!L.length) return;
        try { await saveEntry({ type: 'texte', title: L[0].slice(0, 80), body: L.join('\n'), data: { journal: true, date: new Date().toISOString().slice(0, 10), invite: `Placé sur ${P().nom}`, stage: 0 } }); toast('Dans le journal.'); } catch (err) { toast(err.message); }
      }
    });
    loadLexique().then(rendre); rendre();
    return () => arreter();
  },
};
