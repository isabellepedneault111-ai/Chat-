// Mots sur la grille (Ma voix) : un thème, des mots-clés, une grille d'accords (celle de L'oreille, celle de Jouer,
// ou tapée à la main). FLIP assemble des lignes brouillon qui tombent sur les temps et riment, puis les chante
// sur les accords : la voix-guide prend les notes de l'accord sur les temps forts.
import { gbNote } from '../garageband.js';
import { audio, out, drums, startMic, stopMic, onPitch, mic } from '../audio.js';
import { demarrerPrise } from '../prise.js';
import { joue, prechargerSons, accord as accordSon, notePiano } from '../sampler.js';
import { espace, profileOf, saveEntry, audioURL, onEspace } from '../espace.js';
import { loadLexique, rimeOf } from '../lexique.js';
import { store, toast } from '../ui.js';
import { esc } from './carnet.js';
import { nomNote } from '../oreille.js';
import { PLACEMENTS, syllabes, placer } from './placer.js';
import { lireDerniere } from '../memoire-son.js';
import { ouvrirFeuille } from '../feuille.js';
import { THEMES, SCHEMAS, banque, ligne, partenaire, hasard, ecarte } from '../paroles-gen.js';
import { PROGRESSIONS, SECTION_KINDS } from '../data.js';
import { songs } from './paroles.js';
import { diagramme } from '../guitare.js';
import { chordIntervals, chordName } from '../music.js';

const NOMS = ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
const IV = { M: [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus2: [0, 2, 7], sus4: [0, 5, 7], dim: [0, 3, 6], add9: [0, 4, 7, 14] };
const SUF = { M: '', m: 'm', 7: '7', maj7: 'maj7', m7: 'm7', sus2: 'sus2', sus4: 'sus4', dim: 'dim', add9: 'add9' };
export const nomAcc = (c) => `${NOMS[c.r]}${SUF[c.q] ?? ''}`;

// « Lam », « Sib7 », « Fa♯m », « Am », « C#maj7 » → { r, q }.
export function lireAccord(t) {
  const s = t.trim().replace('#', '♯');
  let m = s.match(/^(Do|Ré|Re|Mi|Fa|Sol|La|Si)(♯|♭|b)?(maj7|m7|m|7|sus2|sus4|dim|add9)?$/i);
  const base = { do: 0, ré: 2, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 };
  if (m) { const r = base[m[1].toLowerCase()] + (m[2] === '♯' ? 1 : m[2] ? -1 : 0); return { r: (r + 12) % 12, q: m[3] || 'M' }; }
  m = s.match(/^([A-G])(♯|♭|b)?(maj7|m7|m|7|sus2|sus4|dim|add9)?$/);
  if (m) { const r = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '♯' ? 1 : m[2] ? -1 : 0); return { r: (r + 12) % 12, q: m[3] || 'M' }; }
  return null;
}

// Les trois sources de grille : chacune donne des mesures de 4 temps ; un temps = un accord, ou null (on tient).
// Les accords entendus hésitent souvent entre Ré7, Rém7 et Rémaj7 (une seule note change). Dans la tonalité de la
// chanson, on garde la couleur qui y appartient : en ré mineur, Ré7 et Rémaj7 redeviennent Rém (ou Rém7 si sa 7e est
// dans la gamme). Seul le V en mineur peut rester majeur (La en ré mineur). Les accords hors gamme restent tels quels.
export function dansLaTonalite(c, ton) {
  if (!c || !ton || !IV[c.q] || /sus|add/.test(c.q)) return c;
  const g = (ton.mineur ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]); const rel = (c.r - ton.r + 12) % 12;
  if (!g.includes(rel)) return c;
  const dans = (x) => g.includes((rel + x) % 12);
  const majeur = ton.mineur && rel === 7 && !['m', 'm7'].includes(c.q) ? true : dans(4);
  const tri = majeur ? 'M' : dans(7) ? 'm' : 'dim'; if (tri === 'dim') return { r: c.r, q: 'dim' };
  const sept = /7/.test(c.q); const q = !sept ? tri : tri === 'm' ? (dans(10) ? 'm7' : 'm') : dans(11) ? 'maj7' : dans(10) ? '7' : 'M';
  return { r: c.r, q };
}
// La tonalité écrite « Ré mineur » → { r: 2, mineur: true }.
export function lireTon(t) { const m = String(t || '').match(/^(\S+)\s+(majeur|mineur)/i); const c = m && lireAccord(m[1]); return c ? { r: c.r, mineur: /mineur/i.test(m[2]) } : null; }
// Les mesures nettoyées : les accords dans la tonalité, et un accord qui se répète n'est pas réécrit.
function nettoyer(mesures, ton) {
  let avant = null;
  return mesures.map((m) => m.map((x) => { const c = dansLaTonalite(x && x !== '—' ? (typeof x === 'string' ? lireAccord(x) : x) : null, ton); if (!c) return null; if (avant && avant.r === c.r && avant.q === c.q) return null; avant = c; return c; }));
}
function grilleOreille() {
  const g = store.get('oreilleGrille', null); if (!g?.mesures?.length) return null;
  const ton = lireTon(g.ton);
  return { nom: g.nom ? `L’oreille · ${g.nom}` : 'La dernière grille de L’oreille', bpm: g.bpm || 90, ton, mesures: nettoyer(g.mesures, ton) };
}
function grilleJouer() {
  const key = store.get('key', 0); const bpm = store.get('bpm', 92); const id = store.get('prog', 'pop');
  const p = (id === 'perso' && store.get('customProg', null)) || (id === 'seance' && store.get('seanceProg', null)) || PROGRESSIONS.find((x) => x.id === id) || PROGRESSIONS[0];
  const ch = p.hasard || !p.chords ? PROGRESSIONS[0].chords : p.chords;
  const temps = []; ch.forEach(([rel, q, b]) => { const n = b || 4; for (let k = 0; k < n; k++) temps.push(k ? null : { r: (((key + rel) % 12) + 12) % 12, q: IV[q] ? q : 'M' }); });
  while (temps.length % 4) temps.push(null);
  const mesures = []; for (let i = 0; i < temps.length; i += 4) mesures.push(temps.slice(i, i + 4));
  return { nom: `Jouer · ${p.name || 'la grille'}`, bpm, mesures };
}
function grilleMain(texte, bpm) {
  // Un accord par mesure ; « Fa/Do » : deux accords dans la mesure (deux temps chacun).
  const mesures = texte.split(/[\s|,]+/).filter(Boolean).map((t) => { const l = t.split('/').map(lireAccord).filter(Boolean); return l.length === 2 ? [l[0], null, l[1], null] : [l[0] || null, null, null, null]; }).filter((m) => m[0]);
  return mesures.length ? { nom: 'Mes accords', bpm, mesures } : null;
}
// L'accord qui sonne à un temps (on remonte jusqu'au dernier changement, en bouclant la grille).
function accordA(g, mesure, temps) {
  const M = g.mesures.length; let i = mesure * 4 + temps;
  for (let k = 0; k < M * 4; k++) { const j = ((i - k) % (M * 4) + M * 4) % (M * 4); const c = g.mesures[Math.floor(j / 4)][j % 4]; if (c) return c; }
  return { r: 0, q: 'M' };
}
// La gamme majeure qui contient le mieux tous les accords (pondérés par leur durée).
function gammeDe(g) {
  const poids = Array(12).fill(0); const M = g.mesures.length;
  for (let m = 0; m < M; m++) for (let t = 0; t < 4; t++) { const c = accordA(g, m, t); (IV[c.q] || IV.M).forEach((x) => { poids[(c.r + x) % 12] += 1; }); }
  let best = 0; let bs = -1;
  for (let k = 0; k < 12; k++) { const s = [0, 2, 4, 5, 7, 9, 11].reduce((a, x) => a + poids[(k + x) % 12], 0); if (s > bs) { bs = s; best = k; } }
  return [0, 2, 4, 5, 7, 9, 11].map((x) => (best + x) % 12);
}

// La chanson venue de L'oreille reste en mémoire tant que la page n'est pas rechargée.
let chansonGardee = null;
const chansonsPieces = new Map(); // id → promesse du son décodé
const chansonsJouer = () => (espace.connected ? espace.entries.filter((e) => e.type === 'chanson' && e.data?.sections?.length) : []);
const accordsDeChanson = (e) => { const d = e.data; const ordre = d.ordre?.length ? d.ordre : d.sections.map((x) => x.id);
  return ordre.map((id) => d.sections.find((x) => x.id === id)).filter(Boolean).flatMap((sec) => (sec.chords || []).flatMap(([deg, q, b]) => Array(Math.max(1, Math.round((b || 4) / 4))).fill(chordName(((deg % 12) + 12) % 12, q)))).join(' '); };
const piecesEsp = () => (espace.connected ? espace.entries.filter((e) => e.audio && e.data?.piece?.grille?.length) : []);

// L'accord principal (la « maison ») : la gamme qui contient le mieux la grille, puis, entre son accord majeur (I)
// et son mineur relatif (vi), celui qui sonne le plus longtemps, avec un bonus pour le premier et le dernier accord.
function accordPrincipal(g) {
  if (g.ton) return { r: g.ton.r, q: g.ton.mineur ? 'm' : 'M' }; // L'oreille a entendu la tonalité : c'est la maison
  const k = gammeDe(g)[0]; const M = { r: k, q: 'M' }; const m = { r: (k + 9) % 12, q: 'm' };
  let sM = 0; let sm = 0; const L = g.mesures.length;
  for (let i = 0; i < L; i++) for (let t = 0; t < 4; t++) { const c = accordA(g, i, t); const mi = c.q === 'm' || c.q === 'm7'; if (c.r === M.r && !mi) sM++; if (c.r === m.r && mi) sm++; }
  const bout = (c) => { const mi = c.q === 'm' || c.q === 'm7'; return c.r === m.r && mi ? 'm' : c.r === M.r && !mi ? 'M' : ''; };
  const a = bout(accordA(g, 0, 0)); const z = bout(accordA(g, L - 1, 3)); if (a === 'm') sm += 3; if (a === 'M') sM += 3; if (z === 'm') sm += 2; if (z === 'M') sM += 2;
  return sm > sM ? m : M;
}
const memeAccord = (a, b) => a && b && a.r === b.r && ((a.q === 'm' || a.q === 'm7') === (b.q === 'm' || b.q === 'm7'));

export default {
  id: 'mots',
  mount(el) {
    const st = { theme: 'nuit', themes: null, cles: '', schema: 'AABB', place: 'croches', pers: 'je', n: 4, source: 'jouer', main: 'Lam Fa Do Sol', ...store.get('motsReglages', {}) };
    if (!Array.isArray(st.themes)) st.themes = [st.theme || 'nuit'];
    // Les paroles appartiennent à UNE chanson : chaque chanson garde ses lignes, son départ et ses silences.
    const nomPropre = (n) => String(n || '').replace(/( \(sans bruit\)| · montée)+$/, '').trim(); // une version nettoyée ou coupée reste la même chanson
    const nomJouer = () => nomPropre(grilleJouer().nom.replace(/^Jouer · /, '').replace(/^Accords de « (.*) »$/, '$1').replace(/^« (.*) »$/, '$1'));
    // Une chanson = son nom = un seul tiroir de paroles, qu'on l'ouvre par L'oreille, par Jouer ou par Nos pièces.
    const nomPiece = (src) => piecesEsp().find((e) => `piece:${e.id}` === src)?.title || '';
    const cleDe = (src) => (src.startsWith('ch:') ? `chanson:${nomPropre(chansonsJouer().find((e) => `ch:${e.id}` === src)?.title || '')}` : src === 'oreille' ? `chanson:${nomPropre(store.get('oreilleGrille', null)?.nom)}` : src === 'jouer' ? `chanson:${nomJouer()}` : src.startsWith('piece:') ? `chanson:${nomPropre(nomPiece(src)) || src}` : src);
    const normCle = (k) => { const m = String(k).match(/^(oreille|jouer):(.*)$/); if (m) return `chanson:${nomPropre(m[2])}`; if (String(k).startsWith('piece:')) { const n = nomPropre(nomPiece(k)); return n ? `chanson:${n}` : k; } return k; };
    const nomDeCle = (k) => (k.startsWith('chanson:') ? k.slice(8) || 'la dernière de L’oreille' : k === 'main' ? 'mes accords tapés' : k);
    let parChanson = store.get('motsParChanson', null);
    if (!parChanson) { parChanson = {}; const vieilles = store.get('motsLignes', []); if (vieilles.length) parChanson[cleDe(st.source)] = { lignes: vieilles, debut: st.debut || 1, avant: true }; }
    if (parChanson.jouer) { const k = cleDe('jouer'); if (!parChanson[k]) parChanson[k] = { ...parChanson.jouer, avant: true }; delete parChanson.jouer; }
    Object.keys(parChanson).forEach((k) => { const m = k.match(/^(oreille|jouer):(.*)$/) || (k.startsWith('piece:') ? [k, 'piece', nomPiece(k)] : null); if (!m || !m[2]) return; const k2 = `chanson:${nomPropre(m[2])}`; if (!parChanson[k2] || (parChanson[k2].at || 0) < (parChanson[k].at || 0)) parChanson[k2] = parChanson[k]; delete parChanson[k]; });
    // Les clés d'avant qui portaient « (sans bruit) » rejoignent la chanson elle-même.
    Object.keys(parChanson).forEach((k) => { const k2 = k.replace(/ \(sans bruit\)$/, ''); if (k2 !== k) { if (!parChanson[k2]) parChanson[k2] = parChanson[k]; delete parChanson[k]; } });
    // Des paroles rangées au passage à la 1.03 : peut-être pas avec la bonne chanson. On le signale.
    { const vieilles = JSON.stringify(store.get('motsLignes', [])); Object.values(parChanson).forEach((f) => { if (vieilles !== '[]' && JSON.stringify(f.lignes || []) === vieilles && f.avant !== false) f.avant = true; }); }
    // Venue de L'oreille (« Des paroles sur cette chanson ») : la vraie chanson joue sous les paroles.
    let aCaler = !!window.__flipMots; const texteDemande = !!window.__flipTexte; window.__flipTexte = false;
    let chanson = window.__flipMots || null; window.__flipMots = null;
    if (chanson) chansonGardee = chanson; else chanson = chansonGardee;
    // Une nouvelle grille dans L'oreille depuis la dernière visite : la page s'ouvre dessus.
    { const og = store.get('oreilleGrille', null); if (og?.at && og.at > (st.vuAt || 0)) { st.source = 'oreille'; st.vuAt = og.at; aCaler = true; } }
    if (chanson) st.source = 'oreille';
    // Des lignes écrites avant le filtre (0.89) peuvent traîner en mémoire : celles qui contiennent un mot écarté
    // (et que la personne n'a pas tapé elle-même en mot-clé) sont vidées, puis réécrites.
    const salie = (txt) => { const cles = (st.cles || '').toLowerCase(); return String(txt || '').split(/[\s’',.;:!?]+/).some((w) => w && ecarte(w) && !cles.includes(w.toLowerCase())); };
    const LIEN = { f: null }; // la chanson écrite liée : réappliquée chaque fois que les lignes sont rechargées
    let cle = ''; let lignes = []; let aRefaire = false; let avantRangement = false; let feuille = null; // feuille : le texte seul, avec ses temps
    function chargerLignes() {
      cle = cleDe(st.source); const f = parChanson[cle] || {};
      lignes = (f.lignes || []).flatMap((L) => (L.pause && L.txt ? [{ txt: '', garde: true, pause: true }, { ...L, pause: false }] : [L]));
      // Avant, taper une ligne cochait « Garder » tout seul : ces lignes-là sont les tiennes (protégées), et la case redevient libre.
      lignes = lignes.map((L) => (L.pause || 'moi' in L ? L : { ...L, moi: !!(L.garde && L.txt), garde: false }));
      aRefaire = lignes.some((L) => salie(L.txt)); lignes = lignes.map((L) => (salie(L.txt) ? { txt: '', garde: false } : L));
      st.debut = f.debut || 1; st.cale = !!f.cale; avantRangement = !!f.avant && lignes.length > 0; feuille = f.feuille || null;
      LIEN.f?.();
    }
    store.set('motsParChanson', parChanson); // le rangement à jour, tout de suite
    chargerLignes();
    // Une chanson écrite (Écrire › Nos chansons) ouverte ici : ses sections deviennent les lignes, et tout ce qu'on change ici y retourne.
    const hp0 = new URLSearchParams(location.hash.split('?')[1] || ''); const ecriteId = hp0.get('ecrite');
    let ecrite = ecriteId ? songs.list().find((x) => x.id === ecriteId) || null : null; let improMode = false;
    const nomSection = (id) => { const sec = ecrite?.data?.sections?.find((x) => x.id === id); const k = sec && SECTION_KINDS.find((x) => x.id === sec.kind); return k ? k.label : ''; };
    function depuisEcrite() {
      if (!ecrite) return; const anciens = lignes; const out = [];
      (ecrite.data.sections || []).forEach((sec) => String(sec.text || '').split('\n').map((t) => t.trim()).filter(Boolean).forEach((t) => { const prev = anciens.find((L) => L.txt === t); out.push({ ...(prev || {}), txt: t, moi: true, garde: !!prev?.garde, pause: false, sec: sec.id }); }));
      if (out.length) lignes = out; else if (!lignes.length) lignes = [0, 1, 2, 3].map(() => ({ txt: '', garde: false, sec: ecrite.data.sections?.[0]?.id }));
    }
    let pousseT = 0;
    function pousserEcrite() {
      if (!ecrite) return; clearTimeout(pousseT);
      pousseT = setTimeout(async () => {
        const secs = (ecrite.data.sections || []).map((x) => ({ ...x })); if (!secs.length) return; let cur = secs[0].id; const par = new Map(secs.map((x) => [x.id, []]));
        lignes.forEach((L) => { if (L.sec && par.has(L.sec)) cur = L.sec; else L.sec = cur; if (L.txt && !L.pause) par.get(cur).push(L.txt); });
        let change = false; secs.forEach((x) => { const t = par.get(x.id).join('\n'); if (t !== (x.text || '')) { x.text = t; change = true; } }); if (!change) return;
        try { const r = await songs.save({ ...ecrite, data: { ...ecrite.data, sections: secs } }, ecrite.updatedAt); if (r?.entry) ecrite = { ...ecrite, ...r.entry, data: { ...ecrite.data, sections: secs } }; else if (r?.conflict) { ecrite = r.current; } } catch { /* hors ligne : au prochain changement */ }
      }, 1500);
    }
    depuisEcrite(); LIEN.f = depuisEcrite;
    if (aCaler && lignes.length) aCaler = false; // cette chanson a déjà ses paroles : on ne touche à rien
    let graine = Date.now() % 100000; let lecture = null; let raf = 0;
    // Ta voix en direct pendant le chant : la hauteur entendue au micro, dessinée sur la mélodie proposée.
    let priseEnCours = null; let derniere = null; // ta dernière prise chantée sur la grille
    const justes = new Set(); let micLive = store.get('motsMicLive', false); let micOuvert = false; let trace = []; let echelle = null;
    const offPitch = onPitch((r) => { if (micLive && lecture && r?.midi) { trace.push([r.t, r.midi]); if (trace.length > 4000) trace.splice(0, 1000); } });
    async function ouvrirMic() { if (micOuvert) return true; micOuvert = await startMic(); if (!micOuvert) { micLive = false; store.set('motsMicLive', false); cleBarre = ''; } return micOuvert; } // l'aide (pourquoi, quoi faire) s'affiche toute seule : micro.js
    const voix = espace.connected ? profileOf(espace.me)?.voix || null : null;
    // Les paroles de chaque chanson voyagent avec l'espace (une entrée cachée par chanson et par personne) :
    // elles se retrouvent sur l'iPhone comme sur l'ordi. La version la plus récente gagne.
    const idDe = (k) => { let h = 0; for (const ch of `${espace.me}|${k}`) h = (h * 31 + ch.codePointAt(0)) >>> 0; return `mots-${String(espace.me || 'x').replace(/[^A-Za-z0-9]/g, '').slice(0, 12)}-${h.toString(36)}`; };
    const envois = new Map();
    const envoyer = (k) => { if (!espace.connected) return; clearTimeout(envois.get(k)); envois.set(k, setTimeout(() => { envois.delete(k); const f = parChanson[k]; if (!f) return; const la = espace.entries.find((e) => e.id === idDe(k)); if (la && (la.data?.at || 0) > (f.at || 0)) return; /* jamais par-dessus plus récent */ saveEntry({ id: idDe(k), type: 'motsgrille', title: k, data: { cle: k, ...f } }, { force: true }).catch(() => {}); }, 1500)); };
    const sauver = () => { if (ecrite) pousserEcrite(); store.set('motsReglages', st); parChanson[cle] = { lignes, debut: st.debut || 1, cale: !!st.cale, at: Date.now(), ...(avantRangement ? { avant: true } : {}), ...(feuille ? { feuille } : {}) }; store.set('motsParChanson', parChanson); envoyer(cle); };
    // Ce qui arrive de l'espace (écrit sur un autre appareil) : plus récent que ce qu'on a ici → on le prend.
    function recevoir() {
      if (!espace.connected) return; let ici = false;
      espace.entries.filter((e) => e.type === 'motsgrille' && e.author === espace.me && e.data?.cle).forEach((e) => {
        const k = normCle(e.data.cle); const loc = parChanson[k]; if (loc && (loc.at || 0) >= (e.data.at || 0)) return;
        parChanson[k] = { lignes: e.data.lignes || [], debut: e.data.debut || 1, cale: !!e.data.cale, at: e.data.at || 0 }; if (k === cle) ici = true;
      });
      store.set('motsParChanson', parChanson);
      if (ici && !el.contains(document.activeElement?.closest?.('.mo-txt') || null)) { chargerLignes(); const d = q('[data-m=debut]'); if (d) d.value = st.debut; rendre(); }
    }
    // Changer de chanson : les lignes de l'autre restent rangées avec elle ; celles de la nouvelle reviennent.
    function changerDeChanson() { sauver(); chargerLignes(); const d = q('[data-m=debut]'); if (d) d.value = st.debut; arreter(); rendre(); }
    el.innerHTML = `
      <div class="mo-lie" hidden></div>
      <div class="mod-head"><div>
        <p class="eyebrow">Écrire · mots sur la grille</p>
        <h1>Des paroles sur ta chanson.</h1>
      </div></div>
      <section class="panel mo-entete">
        <div class="mo-entete-l">
          <label class="field mo-src"><span>La chanson</span><select data-m="source">
            <option value="oreille">🎧 ${esc(store.get('oreilleGrille', null)?.nom ? `« ${nomPropre(store.get('oreilleGrille', null).nom)} », la dernière passée dans L’oreille` : 'La dernière chanson passée dans L’oreille')}</option>${piecesEsp().length ? `<optgroup label="⭐ Nos pièces">${piecesEsp().map((e) => `<option value="piece:${esc(e.id)}">⭐ ${esc(e.title || 'Notre pièce')}</option>`).join('')}</optgroup>` : ''}<optgroup label="🐸 Les pièces de Frog (la vraie musique)"><option value="frog:Joy Walk">Joy Walk</option><option value="frog:Projet 1">Projet 1</option></optgroup>${chansonsJouer().length ? `<optgroup label="♪ Nos chansons de Jouer">${chansonsJouer().map((e) => `<option value="ch:${esc(e.id)}">${esc(e.title || 'Chanson')}</option>`).join('')}</optgroup>` : ''}<option value="jouer">🎹 Ce qui joue dans Jouer (« ${esc(nomJouer())} »)</option><option value="main">✏️ Des accords que j’écris moi-même</option></select></label>
          <p class="mo-src-aide muted small"></p>
          <label class="field mo-main" ${st.source === 'main' ? '' : 'hidden'}><span>Un accord par mesure</span><input type="text" data-m="main" value="${esc(st.main)}" placeholder="Lam Fa Do Sol"></label>
          <div class="mo-princ" hidden data-cache="1"></div>
        </div>
        <div class="mo-gestes mo-actions">
          <div class="mo-act"><button class="btn primary mo-gros" data-m="chanter">▶ Écouter</button><small>La musique, et une voix-guide qui chante tes lignes.</small></div>
          <div class="mo-act"><button class="btn mo-gros mo-rec" data-m="menreg">● M’enregistrer</button><small>La musique joue, tu chantes par-dessus. Ensuite : « Me réécouter ».</small><button class="btn mo-reecoute-h" data-m="reecoute" hidden>🎧 Me réécouter</button><button class="btn small mo-reecoute-h" data-m="reecoute" data-x="effacer" hidden onclick="event.stopPropagation();this.closest('.mo-vue,body').querySelector('[data-m=prise-effacer]')?.click()">🗑 Effacer ma prise</button></div>
          <div class="mo-act"><button class="btn mo-gros" data-m="generer">✨ Écrire des lignes</button><small>FLIP écrit des paroles qui riment et tombent sur les temps, dans les lignes vides (ou de nouvelles lignes au bout). Ce qui est là reste là.</small></div>
          <details class="mo-plus-act"><summary>Plus</summary><button class="btn" data-m="impro">🎙 Improviser des mots sur la toune</button><button class="btn" data-m="tout-effacer">🗑 Tout recommencer</button><button hidden data-m="prise-effacer" aria-label="Effacer ma prise"></button><button class="btn" data-m="caler">Caler les lignes sur la vraie chanson</button><button class="btn" data-m="texte">Le texte en grand</button></details>
          <div class="mo-version" hidden><p>🎯 J’ai capté ta façon de chanter sur <b></b> : tes notes, tes moments, tes notes tenues. La voix-guide les reprendra, et les autres lignes prendront ton style.</p><p class="ec-row"><button class="btn primary" data-m="version-oui">Garder ma version</button><button class="btn" data-m="version-non">Non merci</button></p></div>
          <p class="mo-boucle-barre" hidden>🔁 En boucle : <b></b> <small>(▶ Écouter ne rejoue que ça)</small> <button class="btn small" data-m="boucle-vider">✕ Toute la chanson</button></p>
          <span class="mo-info muted small"></span></div>
      </section>
      <details class="panel mo-reg" ${lignes.length ? '' : 'open'}>
        <summary class="mo-reg-bouton">⚙ Réglages <small>thème · mots-clés · rythme · rimes · voix-guide</small></summary>
        <h3 class="mo-bloc-t">1 · De quoi ça parle</h3>
        <div class="mo-themes" role="group" aria-label="Thèmes (un ou plusieurs)">${Object.entries(THEMES).map(([k, t]) => `<button type="button" class="mo-th ${st.themes.includes(k) ? 'on' : ''}" data-theme="${k}" aria-pressed="${st.themes.includes(k)}">${st.themes.includes(k) ? '✓ ' : ''}${esc(t.nom)}</button>`).join('')}<span class="muted small mo-th-aide" hidden>Coche-en un ou plusieurs : leurs mots se mélangent.</span></div>
        <label class="field mo-cles"><span data-bulle="Des pistes, pas des obligations : FLIP en glisse quelques-uns, avec leur famille (rêve → rêver, rêveur) et des mots du même champ lexical. Séparés par des virgules ; une expression entière marche aussi.">Mes mots-clés, à moi <small class="muted">(des pistes : pas tous obligés)</small></span>
          <input type="text" data-m="cles" value="${esc(st.cles)}" placeholder="lac, fanal, on se retrouve à minuit"></label>
        <h3 class="mo-bloc-t">2 · Comment ça sonne</h3>
        <div class="mo-choix">

          <label class="field"><span>Sur les temps</span><select data-m="place"><option value="chanson">Comme la chanson (ses attaques)</option>${PLACEMENTS.map((p) => `<option value="${p.id}">${esc(p.nom)} (${p.slots.length} syll.)</option>`).join('')}</select></label>
          <label class="field"><span>Les rimes</span><select data-m="schema">${Object.entries(SCHEMAS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
          <label class="field"><span>Qui parle</span><select data-m="pers"><option value="je">Je</option><option value="tu">Tu</option><option value="mix">Les deux</option></select></label>
          <label class="field mo-debut"><span>Les paroles commencent à la mesure</span><input type="number" min="1" max="64" data-m="debut" value="${+st.debut || 1}" inputmode="numeric"></label>
          <label class="field"><span data-bulle="Seulement l’affichage : où les syllabes se placent par rapport à l’onde de la chanson.">Où afficher les syllabes</span><select data-m="pos"><option value="milieu">Sur l’onde</option><option value="dessus">Au-dessus de l’onde</option><option value="dessous">Sous l’onde</option></select></label>
          <label class="field"><span>Combien de lignes écrire</span><select data-m="n"><option>4</option><option>8</option><option>12</option></select></label>
        </div>
        <div class="mo-sous" ${chanson ? '' : 'hidden'}><label class="mo-vraie"><input type="checkbox" data-m="vraie" checked> Sous les paroles : la vraie chanson${chanson ? ` (« ${esc(String(chanson.nom).slice(0, 40))} »)` : ''}</label><label class="mo-vraie"><input type="checkbox" data-m="piano" ${store.get('oreilleGrille', null)?.propose ? 'checked' : ''}> + les accords au piano</label></div>
        <label class="mo-vraie mo-guide"><input type="checkbox" data-m="miclive" ${store.get('motsMicLive', false) ? 'checked' : ''}> <span data-bulle="Le micro dessine ta hauteur sur la mélodie : vert quand c’est juste. Des écouteurs aident.">🎤 Ma voix en direct pendant le chant</span></label>
        <label class="mo-vraie mo-guide"><input type="checkbox" data-m="guide"> <span data-bulle="Une voix chante la note de chaque syllabe, pour que tu entendes la mélodie. Décoche pour n’avoir que la musique.">🗣 La voix-guide chante mes lignes</span></label>

      <div class="ec-row mo-reg-fin"><button class="btn primary" data-m="generer" data-fermer="1">↻ Écrire les lignes avec ces réglages</button></div>
      </details>
      <section class="mo-lignes" aria-live="polite"></section>
      <div class="mo-ajout"><button class="btn" data-m="ajout" data-bulle="Touche une ligne pour changer ses mots. ↑ ↓ pour la déplacer (ou glisse-la par ⠿).">＋ Ajouter une ligne</button></div>
      <div class="mo-lecteur" hidden role="region" aria-label="Pendant que ça chante"></div>
      <section class="panel mo-ranger" hidden></section>
      <details class="panel mo-fin"><summary class="mo-fin-t"><b>Et ensuite…</b> <small>essayer 7 rythmes · copier le texte · au journal · comment c’est fait</small></summary>
        <div class="ec-row"><button class="btn" data-m="placer" title="Écrire → Placer mes paroles : chaque ligne essayée sur 7 rythmes (sur le temps, contretemps, syncopé…), notée, et chantée sur une pièce">→ Essayer 7 rythmes par ligne (Placer)</button><button class="btn" data-m="copier">Copier le texte</button>${espace.connected ? '<button class="btn" data-m="journal">Dans le journal</button>' : ''}</div>
        <p class="muted small">Comment c’est fait : pas d’intelligence artificielle. Des tournures de phrases, des banques de mots par thème, tes mots-clés et leurs synonymes (le dictionnaire de l’app). Pour chaque ligne, FLIP essaie quelques centaines de phrases et garde celle dont les accents tombent le mieux sur les temps forts (le calcul de « Placer ») et qui rime comme demandé. Le genre des mots-clés est deviné : relis les « le / la ».</p>
      </details>
      <button class="mo-repere-btn" data-m="repere" aria-expanded="false" title="Un clavier et les repères de la chanson (tonalité, gamme, accords)">🎹</button>
      <div class="mo-repere" hidden role="region" aria-label="Clavier et repères"></div>
      <nav class="mo-dock" aria-label="Toujours à portée"><button class="btn primary" data-m="chanter" data-lbl="▶ Écouter">▶ Écouter</button><button class="btn mo-rec" data-m="menreg">● M’enregistrer</button><button class="btn mo-reecoute" data-m="reecoute" hidden>🎧 Me réécouter</button><button class="btn" data-m="ouvrir-reg">⚙ Réglages</button></nav>`;
    const q = (s) => el.querySelector(s);
    // La barre flottante : seulement quand les boutons du haut sont hors de vue (sinon, elle cache les thèmes).
    { const g = q('.mo-gestes'), d = q('.mo-dock'); if (g && d && 'IntersectionObserver' in window) { d.classList.add('cache'); new IntersectionObserver(([x]) => d.classList.toggle('cache', x.isIntersecting)).observe(g); } }
    if (!st.pos) st.pos = 'milieu';
    ['source', 'place', 'schema', 'pers', 'pos'].forEach((k) => { const x = q(`[data-m=${k}]`); if (x) x.value = st[k]; }); q('[data-m=n]').value = String(st.n);

    const grillePiece = () => { const e = piecesEsp().find((x) => `piece:${x.id}` === st.source); if (!e) return null; const p = e.data.piece; const ton = Number.isFinite(p.tonique) ? { r: ((p.tonique % 12) + 12) % 12, mineur: !!p.mineur } : null; return { nom: `Nos pièces · ${e.title}`, bpm: p.bpm || 90, ton, mesures: nettoyer(p.grille, ton) }; };
    // La vraie chanson d'une de nos pièces : téléchargée de l'espace et décodée une fois.
    async function chargerPiece() {
      if (st.source === 'oreille' && !chansonGardee) {
        // Rien en mémoire (rechargement, autre page) : la dernière chanson de L'oreille, gardée sur cet appareil.
        const f = await lireDerniere();
        if (f?.blob) { try { const buf = await audio().decodeAudioData(await f.blob.arrayBuffer()); chansonGardee = { buf, nom: f.nom, t0: f.t0 || 0, temps: f.temps || 0.6, debuts: f.debuts || null, voix: f.voix || null }; chanson = chansonGardee; } catch { /* son illisible */ } }
        majSous(); return;
      }
      if (!st.source.startsWith('piece:')) return;
      const e = piecesEsp().find((x) => `piece:${x.id}` === st.source); if (!e) return;
      if (!chansonsPieces.has(e.id)) chansonsPieces.set(e.id, audioURL(e.audio).then((u) => fetch(u)).then((r) => r.arrayBuffer()).then((b) => audio().decodeAudioData(b)));
      try { const buf = await chansonsPieces.get(e.id); chanson = { buf, nom: e.title, t0: e.data.piece.t1 || 0, temps: e.data.piece.temps || 60 / (e.data.piece.bpm || 90), debuts: e.data.piece.debuts || null, src: st.source, voix: e.data.piece.voix || null }; } catch { chanson = null; }
      majSous();
    }
    function majSous() {
      if (st.source === 'oreille' && chanson?.src) chanson = chansonGardee;
      const vraiOk = !!chanson && (st.source === 'oreille' ? !chanson.src : chanson.src === st.source);
      const sous = q('.mo-sous'); if (sous) { sous.hidden = !vraiOk; const l = sous.querySelector('.mo-vraie'); if (l && chanson) l.lastChild.textContent = ` Sous les paroles : la vraie chanson (« ${String(chanson.nom).slice(0, 40)} »)`; }
      // La voix-guide : à toi de choisir ; sinon, elle se tait quand la vraie chanson joue.
      const cb = q('[data-m=guide]'); if (cb) cb.checked = !!store.get('motsChoeursV2', true); // la voix-guide chante, d'office (on peut l'éteindre)
    }
    const grilleChanson = () => { const e = chansonsJouer().find((x) => `ch:${x.id}` === st.source); const g = e && grilleMain(accordsDeChanson(e), store.get('bpm', 92)); return g ? { ...g, nom: e.title } : null; };
    const grille = () => (st.source.startsWith('ch:') ? grilleChanson() : st.source.startsWith('piece:') ? grillePiece() : st.source === 'oreille' ? grilleOreille() : st.source === 'main' ? grilleMain(st.main, store.get('bpm', 92)) : grilleJouer()) || grilleJouer();
    // Les paroles peuvent commencer plus loin (une intro, des silences) : la ligne i prend les mesures debut + 2i et suivante.
    // Les rimes se comptent sur les lignes de paroles seulement : un silence ne casse pas le schéma.
    const kP = (i) => lignes.slice(0, i).filter((L) => !L.pause).length;
    const partL = (i) => { if (lignes[i]?.pause) return null; const idx = lignes.map((L, k) => (L.pause ? -1 : k)).filter((k) => k >= 0); const pk = partenaire(st.schema, idx.indexOf(i)); return pk == null ? null : idx[pk]; };
    const txtDe = (L) => (L?.pause ? '' : L?.txt || '');
    const deb = () => Math.max(0, (+st.debut || 1) - 1);
    const mDe = (i, h, M) => (deb() + 2 * i + h) % M;
    const vraiOk = () => !!chanson && (st.source === 'oreille' ? !chanson.src : chanson.src === st.source);
    // Le passage de la vraie chanson sous une ligne (deux mesures).
    // L'instant où commence la mesure m dans la vraie chanson. Si L'oreille a suivi les temps un par un (le tempo bouge),
    // chaque mesure a son propre début ; sinon, un tempo fixe depuis t0.
    const tMes = (m) => { const d = chanson?.debuts; if (d?.length > 2) { const L = d.length - 1; if (m <= L) return d[m]; return d[L] + (m - L) * (d[L] - d[L - 1]); } return chanson.t0 + m * 4 * chanson.temps; };
    const suitTemps = () => !!(chanson?.debuts?.length > 2);
    const passage = (i) => { const g = grille(); const m = mDe(i, 0, g.mesures.length); return { a: Math.max(0, tMes(m)), b: tMes(m + 2) }; };
    // Où la chanson attaque ses notes, dans ce passage : des places pour les syllabes, calées sur les doubles-croches.
    const cacheAttaques = new Map();
    function attaques(i) {
      const { a, b } = passage(i); const k = `${chanson.src || 'o'}|${a.toFixed(2)}`; if (cacheAttaques.has(k)) return cacheAttaques.get(k);
      const buf = chanson.buf; const sr = buf.sampleRate; const d = buf.getChannelData(0); const hop = Math.round(sr * 0.01);
      const i0 = Math.floor(a * sr); const i1 = Math.min(d.length, Math.floor(b * sr)); const env = [];
      for (let p = i0; p + hop <= i1; p += hop) { let e = 0; for (let j = p; j < p + hop; j++) e += d[j] * d[j]; env.push(Math.log10(e / hop + 1e-9)); }
      const pics = []; let der = -99;
      for (let j = 3; j < env.length - 1; j++) { const mont = env[j] - Math.min(env[j - 1], env[j - 2], env[j - 3]); if (mont > 0.35 && env[j] >= env[j + 1] && env[j] > -5.5 && j - der > 11) { pics.push(j); der = j; } }
      const dc = (b - a) / 32; const pas = [...new Set(pics.map((j) => Math.min(31, Math.round((j * 0.01) / dc))))].sort((x, y) => x - y);
      // Les attaques de la chanson, ramenées à la croche, plus tous les temps : la voix choisit là-dedans (pas sur un coup de cymbale isolé).
      const q8 = [...new Set([...pas.map((p) => Math.min(30, Math.round(p / 2) * 2)), 0, 4, 8, 12, 16, 20, 24, 28])].sort((x, y) => x - y);
      const sl = q8.map((p, n) => ({ s: p, d: Math.max(1, (q8[n + 1] ?? 32) - p), f: p % 4 === 0 }));
      const res = sl.length >= 3 ? sl : null; cacheAttaques.set(k, res); return res;
    }
    // Le rythme d'une ligne : le sien s'il a été choisi (un refrain plus serré, un pont plus lent), sinon celui des réglages.
    const slots = (i = 0) => { const lp = lignes[i]?.place;
      if (lp === 'm1' || lp === 'm2') { const C = PLACEMENTS.find((p) => p.id === 'croches').slots.filter((x) => (lp === 'm1' ? x.s < 16 : x.s >= 16 || x.s === 0)).map((x) => (lp === 'm2' && x.s === 0 ? { ...x, s: 16 } : x)); const u = [...new Map(C.map((x) => [x.s, x])).values()].sort((a, b) => a.s - b.s); return u.map((x, k) => ({ ...x, f: x.s % 4 === 0, d: Math.max(1, (u[k + 1]?.s ?? (lp === 'm1' ? 16 : 32)) - x.s) })); } if (lp === 'chanson' && vraiOk() && attaques(i)) return attaques(i); const P = lp && PLACEMENTS.find((p) => p.id === lp); if (P) return P.slots; return (st.place === 'chanson' && vraiOk() && attaques(i)) || PLACEMENTS.find((p) => p.id === (st.place === 'chanson' ? 'croches' : st.place)).slots; };

    // La mélodie d'une ligne, écrite comme une chanson : question → réponse.
    // · Les lignes vont par deux : la 1re « ouvre » (elle monte et finit sur la tierce ou la quinte de l'accord, en suspens),
    //   la 2e « ferme » (elle redescend et se pose sur la fondamentale, comme une réponse).
    // · Le sommet de la ligne tombe sur sa syllabe la plus forte, sur une note de l'accord qui joue à ce moment-là.
    // · Entre les deux : on marche d'un degré de la gamme à la fois (pas de sauts gratuits) ; les petits mots peuvent répéter la note, comme quand on parle.
    // Ton style, appris de tes lignes chantées : ton registre, les notes de l'accord où tu aimes te poser, tes fins de phrase.
    function styleChant() {
      const g = grille(); const P = lignes.map((L, i) => ({ L, i })).filter(({ L }) => L.perso && L.perso.txt === txtDe(L)); if (!P.length) return null;
      const toutes = []; const deg = {}; const fin = { o: {}, f: {} };
      P.forEach(({ L, i }) => { const syl = syllabes(L.perso.txt); L.perso.syl.forEach((x, k) => { toutes.push(x.m); const c = accordA(g, mDe(i, Math.floor(x.s / 16), g.mesures.length), Math.floor((x.s % 16) / 4)); const iv = (((x.m - c.r) % 12) + 12) % 12;
        if (syl[k]?.accent || x.s % 4 === 0) deg[iv] = (deg[iv] || 0) + 1; if (k === L.perso.syl.length - 1) { const o = kP(i) % 2 === 0 ? 'o' : 'f'; fin[o][iv] = (fin[o][iv] || 0) + 1; } }); });
      toutes.sort((a, b) => a - b); const top = (h) => { const e = Object.entries(h).sort((a, b) => b[1] - a[1])[0]; return e ? +e[0] : null; };
      return { centre: toutes[Math.floor(toutes.length / 2)], deg, finO: top(fin.o), finF: top(fin.f), n: P.length };
    }
    function melodie(syl, pl, sl, g, i) {
      const sty = styleChant();
      const gamme = gammeDe(g); const centre = sty ? sty.centre : voix ? Math.round((voix.low + voix.high) / 2) : 64;
      const n = syl.length; if (!n) return [];
      const ouvre = kP(i) % 2 === 0; const varie = Math.floor(kP(i) / 2) % 2; // deux couleurs pour ne pas refaire la même courbe
      const pc = (m) => ((m % 12) + 12) % 12;
      const accordIci = (x) => { const c = accordA(g, mDe(i, Math.floor(x.s / 16), g.mesures.length), Math.floor((x.s % 16) / 4)); return { c, tons: (IV[c.q] || IV.M).map((v) => (c.r + v) % 12) }; };
      const versTon0 = (m, tons, pref = 0) => { for (let d = 0; d < 7; d++) { const o = pref >= 0 ? [d, -d] : [-d, d]; for (const e of o) if (tons.includes(pc(m + e))) return m + e; } return m; };
      // avec ton style : parmi les notes de l'accord proches, celle où tu aimes te poser
      const versTon = (m, tons, pref = 0, c = null) => { if (!sty || !c) return versTon0(m, tons, pref); let best = null, bv = -1e9; for (let d = -6; d <= 6; d++) { const x = m + d; if (!tons.includes(pc(x))) continue; const v = -Math.abs(d) * 0.5 + (sty.deg[pc(x - c.r)] || 0) * 1.2 / Math.max(1, sty.n); if (v > bv) { bv = v; best = x; } } return best ?? versTon0(m, tons, pref); };
      const pas = (m, dir) => { let x = m + dir; let gd = 0; while (!gamme.includes(pc(x)) && gd++ < 3) x += dir; return x; };
      const X = (k) => (pl.pos[k] >= 0 ? sl[pl.pos[k]] : { s: 0, f: false });
      // Le sommet : la syllabe forte la mieux placée (plutôt dans la 2e moitié pour une question, la 1re pour une réponse).
      let som = -1, sv = -1e9; syl.forEach((s, k) => { const x = X(k); const v = (s.accent === 2 ? 3 : s.accent ? 1 : 0) + (x.f ? 1.5 : 0) + (ouvre ? k / n : 1 - k / n) * 1.2; if (k < n - 1 && v > sv) { sv = v; som = k; } });
      if (som < 0) som = Math.floor(n / 2);
      const haut = centre + (ouvre ? 5 : 4) + varie; const depart = centre - (ouvre ? 2 : 0) + (varie ? 1 : 0);
      const fin = (() => { const { c, tons } = accordIci(X(n - 1)); const fs = sty ? (ouvre ? sty.finO : sty.finF) : null; if (fs != null) { let m = centre - 5; while (pc(m - c.r) !== fs) m++; return m; } if (ouvre) { const t3 = (c.r + ((IV[c.q] || IV.M)[1] ?? 4)) % 12; const t5 = (c.r + 7) % 12; const cible = varie ? t5 : t3; let m = centre + 2; while (pc(m) !== cible) m++; return m; } let m = centre - 3; while (pc(m) !== c.r % 12) m++; return m; })();
      const cible = (k) => (k <= som ? depart + (haut - depart) * (som ? k / som : 1) : haut + (fin - haut) * ((k - som) / Math.max(1, n - 1 - som)));
      const notes = []; let cur = Math.round(depart); while (!gamme.includes(pc(cur))) cur++; let pareil = 0;
      syl.forEach((s, k) => {
        const x = X(k); const { tons } = accordIci(x); const v = Math.round(cible(k));
        let m;
        if (k === n - 1) m = fin;
        else if (k === som) m = versTon(v, tons, 1, accordIci(x).c);
        else if (x.f || s.accent === 2) m = versTon(v, tons, v - cur, accordIci(x).c);
        else if (s.petit && Math.abs(v - cur) <= 1 && pareil < 1) m = cur; // on « parle » sur la même note, une fois
        else if (Math.abs(v - cur) <= 1 && pareil >= 1) m = pas(cur, k < som ? 1 : -1); // pas trois fois la même note
        else m = v === cur ? cur : pas(cur, v > cur ? 1 : -1);
        if (m === cur && pareil >= 1) m = pas(cur, k < som ? 1 : -1);
        if (k && Math.abs(m - cur) > 7) m = cur + Math.sign(m - cur) * 5; // pas de grand saut
        pareil = m === cur ? pareil + 1 : 0; cur = m;
        if (voix) { while (cur > voix.high - 1) cur -= 12; while (cur < voix.low + 1) cur += 12; }
        notes.push(cur);
      });
      return notes;
    }
    // Ma version : si la ligne a été chantée (et gardée) ou retouchée à la main, ses syllabes ont leur moment, leur durée et leur note.
    const persoOk = (L, syl) => L?.perso && L.perso.txt === txtDe(L) && L.perso.syl?.length === syl.length;
    const analyse = (txt, i) => {
      const g = grille(); const syl = syllabes(txt); const L = lignes[i];
      if (persoOk(L, syl)) { const sl = L.perso.syl.map((x) => ({ s: x.s, d: x.d, f: x.s % 4 === 0 })); return { g, sl, syl, pl: { pos: syl.map((_, k) => k), trop: 0, libres: 0, aCote: [], petitsForts: [], note: 100, perso: true }, notes: L.perso.syl.map((x) => x.m), perso: true }; }
      let sl = slots(i); let pl = placer(syl, sl);
      if (pl.trop > 0 && syl.length) { // plus de syllabes que de places : on les montre toutes, serrées, réparties sur les deux mesures (à toi de les glisser)
        const n = syl.length; const pas0 = 32 / n; sl = syl.map((_, k) => { const a = Math.round(k * pas0); return { s: a, d: Math.max(1, Math.round((k + 1) * pas0) - a), f: a % 4 === 0 }; }); pl = { ...pl, pos: syl.map((_, k) => k), serre: true };
      }
      { const der = [...pl.pos].reverse().find((kk) => kk >= 0); if (der != null && sl[der] && sl[der].d > 4) { sl = sl.map((x, j) => (j === der ? { ...x, d: 4 } : x)); } }
      return { g, sl, syl, pl, notes: melodie(syl, pl, sl, g, i) };
    };
    if (location.hostname === 'localhost') { window.__motsAnalyse = analyse; window.__motsTest = { capter: (F) => capter(F), trace: (t) => { trace = t; }, proposer: (f) => proposerVersions(f), lignes: () => lignes }; } // pour les tests

    function rendre() {
      // La ligne où tu écris garde ton curseur, même quand tout se redessine.
      const ae = document.activeElement; const foc = ae?.classList?.contains('mo-txt') && el.contains(ae) ? { i: ae.dataset.i, a: ae.selectionStart, b: ae.selectionEnd } : null;
      try { rendre0(); } finally { if (foc) { const t = el.querySelector(`.mo-txt[data-i="${foc.i}"]`); if (t && document.activeElement !== t) { t.focus({ preventScroll: true }); try { t.setSelectionRange(foc.a, foc.b); } catch { /* */ } } } }
    }
    function rendre0() {
      const g = grille();
      const nomsSrc = st.source === 'oreille' && !grilleOreille() ? 'Pas encore de grille dans L’oreille : je prends celle de Jouer. ' : '';
      q('.mo-info').textContent = `${nomsSrc}${g.nom} · ${g.bpm} BPM · ${g.mesures.length} mesure${g.mesures.length > 1 ? 's' : ''} · une ligne = deux mesures`;
      const aide = q('.mo-src-aide'); if (aide) aide.textContent = st.source === 'oreille' ? (store.get('oreilleGrille', null)?.ton ? 'Les accords et le tempo trouvés par L’oreille dans cette chanson ; la vraie chanson joue sous tes paroles.' : 'Cette grille vient d’une ancienne écoute (avant la 1.13) : repasse la chanson dans L’oreille, le tempo et les accords seront plus justes.') : st.source.startsWith('piece:') ? 'Une chanson gardée dans Nos pièces : ses accords, son tempo, et la vraie chanson sous tes paroles.' : st.source === 'jouer' ? 'Les accords qui tournent en ce moment dans Jouer (au piano, sans la vraie chanson).' : 'Tape un accord par mesure, par exemple « Lam Fa Do Sol » (ou « Fa/Do » pour deux dans la mesure).';
      const ap = accordPrincipal(g); const pb = q('.mo-princ'); if (pb?.dataset.cache) { const inf = q('.mo-info'); if (inf) inf.dataset.acc = `★ ${nomAcc(ap)}`; }
      pb.hidden = false;
      pb.innerHTML = `<span class="mo-princ-k">★ Accord principal</span><b class="mo-princ-n">${esc(nomAcc(ap))}</b>${diagramme(ap.r, ap.q, { taille: 46 })}<button class="btn small" data-m="ecouter-princ" aria-label="Écouter l’accord principal">▶</button><details class="mo-princ-pq"><summary>c’est quoi?</summary><p>La « maison » de la chanson : c’est là qu’elle se repose. Une ligne qui finit sur ${esc(nomAcc(ap))} sonne finie ; une ligne qui finit ailleurs donne envie d’entendre la suite. Les ★ le marquent dans les lignes.</p></details>`;
      principal = ap;
      const box = q('.mo-lignes');
      const introH = deb() ? `<article class="panel mo-intro"><b>🎵 Intro</b> · mesure${deb() > 1 ? `s 1 à ${deb()}` : ' 1'} · musique seule <span class="muted small">(« Chanter sur la grille » la joue avant la première ligne)</span></article>` : '';
      if (!lignes.length) { box.innerHTML = '<div class="panel mo-vide"><p>J’écris les premières lignes de cette chanson…</p></div>'; return; }
      const schema = st.schema;
      box.innerHTML = `<p class="mo-a-qui">📄 Les paroles de <b>« ${esc(nomDeCle(cle))} »</b> <span class="mo-a-qui-acc" title="L’accord principal">★ ${esc(nomAcc(ap))}</span></p>${lignes.some((L) => L.txt) ? `<details class="mo-ranger-haut" ${avantRangement ? 'open' : ''}><summary>↪ Ces paroles ne sont pas pour « ${esc(nomDeCle(cle))} »?</summary><div class="mo-ranger-ici"></div></details>` : ''}` + introH + lignes.map((L, i) => {
        const { sl, syl, pl, notes, perso } = analyse(txtDe(L), i);
        const p = partL(i); const rime = p != null && lignes[p] ? rimeOf(L.txt) === rimeOf(lignes[p].txt) : null;
        const cases8 = []; for (let h = 0; h < 2; h++) for (let t = 0; t < 4; t++) { const m = mDe(i, h, g.mesures.length); const c = g.mesures[m][t] || (!cases8.length ? accordA(g, m, t) : null); if (c) cases8.push({ c, de: h * 4 + t, n: 1 }); else if (cases8.length) cases8.at(-1).n++; }
        const acc = cases8.map(({ c, de, n }) => `<span class="mo-acc ${memeAccord(c, ap) ? 'princ' : ''}" style="grid-column:${de + 1} / span ${n}">${memeAccord(c, ap) ? '★ ' : ''}${esc(nomAcc(c))}</span>`).join(''); const first = '';
        const cases = [...Array(32)].map((_, s) => `<i class="${s % 4 === 0 ? 'b' : ''} ${s % 16 === 0 ? 'm' : ''} ${sl.some((x) => x.s === s && x.f) ? 'f' : ''}"></i>`).join('');
        // La piste, façon piano-roll : une barre par syllabe (sa hauteur à l'écran = sa note, sa longueur = sa durée), la syllabe écrite au-dessus.
        // Une syllabe qui continue un mot commence par un tiret (« at », « -ten », « -tion »). Le nom de la note : au survol, ou en glissant.
        const nMin = Math.min(...notes), nMax = Math.max(...notes); const hautY = (m) => Math.round(34 + ((nMax - m) / Math.max(1, nMax - nMin)) * 40);
        let finEtiq = -99; let rangee = 0;
        const blocs = syl.map((s, k) => { const kk = pl.pos[k]; if (kk < 0) return ''; const x = sl[kk];
          const suite = k > 0 && syl[k - 1].mot === s.mot; const lbl = (suite ? '-' : '') + s.txt; const larg = (lbl.length * 8.5 + 6) / 31; // en cases, pour une piste d'environ 1000 px
          rangee = x.s < finEtiq ? 1 - rangee : 0; if (!rangee) finEtiq = x.s + larg; else finEtiq = Math.max(finEtiq, x.s + larg);
          return `<span class="pl-syl tire ${perso ? 'perso' : ''} ${s.accent === 2 ? 'a2' : s.accent ? 'a1' : ''} ${x.f ? 'sur-f' : ''} ${rangee ? 'etiq-bas' : ''}" data-k="${k}" data-i="${i}" title="${esc(s.txt)} · ${nomNote(notes[k])} — glisse : moment · bord droit : durée · haut/bas : note" style="left:${(x.s / 32) * 100}%;width:${(x.d / 32) * 100}%;top:${hautY(notes[k])}px"><i class="barre"></i><b>${esc(lbl)}</b><small>${nomNote(notes[k])}</small><i class="poignee pg-debut"></i><i class="poignee"></i></span>`; }).join('');
        const lettre = 'ABCDEFGH'[schema === 'AABB' ? Math.floor((kP(i) % 4) / 2) + 2 * Math.floor(kP(i) / 4) : schema === 'ABAB' ? (kP(i) % 2) + 2 * Math.floor(kP(i) / 4) : schema === 'ABCB' ? [0, 1, 2, 1][kP(i) % 4] + 3 * Math.floor(kP(i) / 4) : 0] || '';
        return `<article class="panel mo-l ${boucleSel.has(i) ? 'en-boucle' : ''} ${L.garde ? 'garde' : ''} ${L.pause ? 'pause' : ''}" data-i="${i}">
          <details class="mo-l-outils"><summary aria-label="Plus d’outils pour la ligne ${i + 1}">⋯</summary><div class="mo-l-bouge">${L.pause ? '' : `<button class="btn small mo-taire" data-m="taire" data-i="${i}" data-bulle="Ces deux mesures deviennent de la musique seule. Ton texte est gardé : « Remettre des paroles » le ramène.">🔇 Silence ici</button>`}<button class="btn small mo-b-boucle ${boucleSel.has(i) ? 'on' : ''}" data-m="boucle" data-i="${i}" aria-label="Mettre la ligne ${i + 1} dans la boucle" aria-pressed="${boucleSel.has(i)}" data-bulle="Ajoute cette ligne à la boucle. Choisis-en une ou plusieurs, puis ▶ Écouter : seules ces lignes rejouent, en boucle.">🔁 En boucle</button><button class="btn small mo-dici" data-m="dici" data-i="${i}" title="Tout jouer à partir de cette ligne (un décompte, puis on y va)">▶ d’ici</button>${L.pause ? '' : `<button class="btn small mo-silence" data-m="pause" data-i="${i}" title="Ajoute deux mesures de musique seule avant cette ligne (ses mots ne bougent pas)">🎵 silence avant</button>`}<button class="btn small mo-ins" data-m="ins-avant" data-i="${i}" title="Ajouter une ligne avant celle-ci" aria-label="Ajouter une ligne avant la ligne ${i + 1}">＋ avant</button><button class="btn small mo-ins" data-m="ins-apres" data-i="${i}" title="Ajouter une ligne après celle-ci" aria-label="Ajouter une ligne après la ligne ${i + 1}">＋ après</button><span class="mo-poignee" draggable="true" data-glisse="${i}" title="Glisse pour déplacer" aria-hidden="true">⠿</span><button class="btn small" data-m="haut" data-i="${i}" ${i ? '' : 'disabled'} aria-label="Monter la ligne ${i + 1}">↑</button><button class="btn small" data-m="bas" data-i="${i}" ${i < lignes.length - 1 ? '' : 'disabled'} aria-label="Descendre la ligne ${i + 1}">↓</button><button class="btn small" data-m="enlever" data-i="${i}" aria-label="Enlever la ligne ${i + 1}">✕</button><button class="btn small mo-choeur ${L.choeur ? 'on' : ''}" data-m="choeur" data-i="${i}" aria-pressed="${!!L.choeur}" title="Les chœurs chantent cette ligne">🎤 chœurs</button></div>${L.pause ? '' : `<div class="mo-debit-choix"><label><span>Le rythme de cette ligne</span><select data-m="place-l" data-i="${i}"><option value="">Comme les réglages</option><option value="m1" ${L.place === 'm1' ? 'selected' : ''}>Une seule mesure : la 1re</option><option value="m2" ${L.place === 'm2' ? 'selected' : ''}>Une seule mesure : la 2e</option>${vraiOk() ? `<option value="chanson" ${L.place === 'chanson' ? 'selected' : ''}>Comme la chanson</option>` : ''}${PLACEMENTS.map((p) => `<option value="${p.id}" ${L.place === p.id ? 'selected' : ''}>${esc(p.nom)} · ${p.slots.length} syllabes</option>`).join('')}</select></label><label class="check"><input type="checkbox" data-place-suite="${i}"> et toutes les lignes suivantes</label></div>`}</details>
          <div class="mo-l-tete">
            ${ecrite && L.sec && (i === 0 || lignes[i - 1]?.sec !== L.sec) && nomSection(L.sec) ? `<span class="mo-sec">${esc(nomSection(L.sec))}</span>` : ''}
            ${schema !== 'libre' ? `<span class="mo-lettre" title="Schéma de rimes">${lettre}</span>` : ''}
            ${L.pause ? '' : '<span class="mo-crayon" aria-hidden="true">✎</span>'}${L.pause ? `<p class="mo-pause-txt">🎵 Musique seule : deux mesures sans paroles</p><button class="btn mo-parler" data-m="parler" data-i="${i}">✕ Remettre des paroles</button>` : `<textarea class="mo-txt" data-i="${i}" rows="1" aria-label="Ligne ${i + 1}" placeholder="Écris ta ligne ici…">${esc(L.txt)}</textarea>`}
            ${L.pause ? '' : `<span class="mo-n ${pl.trop ? 'neg' : ''}" ${pl.serre ? 'data-bulle="Plus de syllabes que de places : elles sont serrées. Glisse-les, ou choisis un rythme plus serré (⋯)."' : ''}>${syl.length}/${pl.serre ? slots(i).length : sl.length}</span>`}
            ${rime === true ? '<span class="mo-rime pos">rime ✓</span>' : rime === false ? '<span class="mo-rime neg">ne rime pas</span>' : ''}
            ${L.place && !L.pause ? `<span class="mo-debit" data-bulle="Cette ligne a son propre rythme (⋯ pour le changer).">⚡ ${esc((PLACEMENTS.find((p) => p.id === L.place) || { nom: L.place === 'm1' ? 'Mesure 1 seulement' : L.place === 'm2' ? 'Mesure 2 seulement' : 'Comme la chanson' }).nom)}</span>` : ''}
            ${perso ? `<span class="mo-perso" data-bulle="Tes notes, tes moments, tes notes tenues : la voix-guide chante ta version.">🎤 Ma version</span><button class="btn small" data-m="perso-off" data-i="${i}">↺ Version FLIP</button>` : ''}
            ${L.pause ? '' : `<button class="btn small" data-m="autre" data-i="${i}" title="Une autre ligne à cette place">↻ Une autre</button>`}
            <button class="btn small" data-m="une" data-i="${i}" aria-label="Écouter la ligne ${i + 1}" title="Écouter cette ligne">▶</button>
            ${L.pause ? '' : `<button class="btn small mo-ajuster" data-m="ajuster" data-i="${i}" title="Ouvrir la ligne en grand : glisser les syllabes, changer les notes, tenir plus longtemps">✏️ Ajuster</button>`}
          </div>
          <div class="mo-accs">${first}${acc}</div>
          <div class="mo-piste pos-${st.pos || 'milieu'} ${vraiOk() ? 'avec-onde' : ''}">${vraiOk() ? `<canvas class="mo-onde" data-i="${i}" height="72" aria-label="L’onde de la chanson sous cette ligne"></canvas>` : ''}<div class="pl-piste"><div class="pl-cases">${cases}</div>${blocs}<div class="pl-tete"></div></div></div>
        </article>`;
      }).join('');
      requestAnimationFrame(() => { dessinerOndes(); placerEtiquettes(); }); majBoucle();
      rendreRanger();
    }

    // Où ça chante, mesure par mesure : la voix repérée par L'oreille ; sinon, là où la chanson a du son.
    function activites() {
      const g = grille(); const M = g.mesures.length; let flags = null;
      if (st.source === 'oreille') flags = store.get('oreilleGrille', null)?.chant || null;
      else if (st.source.startsWith('piece:')) flags = piecesEsp().find((x) => `piece:${x.id}` === st.source)?.data?.piece?.chant || null;
      if (flags?.some(Boolean)) return { act: Array.from({ length: M }, (_, m) => !!flags[m]), via: 'la voix' };
      if (!vraiOk()) return null;
      const d = chanson.buf.getChannelData(0); const sr = chanson.buf.sampleRate; const rms = [];
      // Par tranches de 100 ms : une mesure « sonne » si au moins le tiers de ses tranches a du son.
      const tr = Math.floor(sr * 0.1); const parMes = []; let max = 1e-6;
      for (let m = 0; m < M; m++) { const a = Math.floor(tMes(m) * sr); const b = Math.min(d.length, Math.floor(tMes(m + 1) * sr)); const l = []; for (let p = Math.max(0, a); p + tr <= b; p += tr) { let e = 0; for (let i = p; i < p + tr; i += 8) e += d[i] * d[i]; const r = Math.sqrt(e / (tr / 8)); l.push(r); if (r > max) max = r; } parMes.push(l); }
      return { act: parMes.map((l) => l.length > 0 && l.filter((r) => r > max * 0.12).length / l.length >= 0.34), via: 'le son' };
    }
    // ✨ Les paroles calées sur la chanson : elles commencent où ça chante, les passages sans voix deviennent des
    // silences, et les syllabes suivent les attaques. Les lignes déjà écrites gardent leurs mots, dans l'ordre.
    async function caler(auto = false) {
      const A = activites(); if (!A) { if (!auto) toast('Pour caler les paroles, il faut la vraie chanson : passe-la dans L’oreille, ou choisis une de nos pièces.'); return false; }
      const { act } = A; const M = act.length; const premier = act.findIndex(Boolean); if (premier < 0) return false;
      const deja = lignes.filter((L) => !L.pause && L.txt); const nouv = [];
      for (let m = premier; m < M && nouv.length < 48; m += 2) { if (act[m] || act[m + 1]) nouv.push(deja.shift() || { txt: '', garde: false }); else nouv.push({ txt: '', garde: true, pause: true }); }
      while (nouv.length && nouv.at(-1).pause) nouv.pop(); nouv.push(...deja);
      lignes = nouv; st.debut = premier + 1; st.cale = true; if (vraiOk()) st.place = 'chanson';
      q('[data-m=debut]').value = st.debut; q('[data-m=place]').value = st.place; sauver(); arreter(); rendre();
      const nbS = lignes.filter((L) => L.pause).length;
      toast(`Calé sur ${A.via} : les paroles commencent à la mesure ${st.debut}${premier ? ` (${premier} mesure${premier > 1 ? 's' : ''} d’intro)` : ''}, ${lignes.length - nbS} lignes${nbS ? `, ${nbS} silence${nbS > 1 ? 's' : ''}` : ''}.`);
      if (lignes.some((L) => !L.pause && !L.txt)) await generer();
      return true;
    }

    // Ranger ces paroles avec une autre chanson (et repartir à neuf ici).
    function destinations() {
      const d = new Map();
      const noms = new Set([...Object.keys(parChanson).filter((k) => k.startsWith('chanson:') && k.length > 8).map((k) => k.slice(8)), ...piecesEsp().map((e) => nomPropre(e.title)), nomPropre(store.get('oreilleGrille', null)?.nom), nomJouer()].filter(Boolean));
      [...noms].sort((a, b) => a.localeCompare(b, 'fr')).forEach((n) => d.set(`chanson:${n}`, n));
      d.delete(cle); return d;
    }
    function rendreRanger() {
      q('.mo-ranger').hidden = true; const box = q('.mo-ranger-ici'); if (!box) return;
      const opts = [...destinations()].map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('');
      box.innerHTML = `${avantRangement ? '<p class="mo-ranger-alerte"><b>Ces paroles viennent d’avant le rangement par chanson</b> : elles étaient peut-être pour une autre chanson. Range-les avec la bonne, ou garde-les ici.</p>' : ''}
        <div class="ec-row"><span>Les ranger avec :</span>
          <select data-m="dest" aria-label="La chanson où ranger ces paroles">${opts}<option value="__nom">Une autre chanson, par son nom…</option></select><input type="text" class="mo-dest-nom" data-m="destnom" placeholder="Interminable" aria-label="Le nom de la chanson dans L’oreille" hidden>
          <button class="btn" data-m="ranger">↪ Les ranger là-bas</button>${avantRangement ? '<button class="btn" data-m="garder-ici">Elles vont bien ici</button>' : ''}</div>`;
    }
    function rangerAilleurs() {
      let dest = q('[data-m=dest]').value;
      if (dest === '__nom') { const n = nomPropre(q('[data-m=destnom]').value || ''); if (!n) { q('[data-m=destnom]').focus(); toast('Écris le nom de la chanson, comme il s’affiche dans L’oreille.'); return; } dest = `chanson:${n}`; }
      if (!dest || dest === cle) return;
      if (parChanson[dest]?.lignes?.some((L) => L.txt) && !confirm('Cette chanson a déjà des paroles. Les remplacer par celles-ci?')) return;
      parChanson[dest] = { lignes, debut: st.debut || 1, cale: !!st.cale, at: Date.now() }; envoyer(dest);
      parChanson[cle] = { lignes: [], debut: 1, at: Date.now() }; avantRangement = false;
      store.set('motsParChanson', parChanson); envoyer(cle);
      const nomD = nomDeCle(dest);
      chargerLignes(); arreter(); rendre(); toast(`Rangées avec « ${nomD} ». Ici, on repart à neuf.`); remplirSiVide();
    }

    // Une chanson sans paroles encore : la page se remplit toute seule (calée sur la chanson si on a son son).
    async function remplirSiVide() {
      // D'abord, laisser arriver ce que l'espace a déjà (les paroles écrites sur un autre appareil).
      if (espace.connected) { for (let k = 0; k < 20 && !espace.rev; k++) await new Promise((r) => setTimeout(r, 200)); recevoir(); }
      if (lignes.length) return;
      if (!(await caler(true))) await generer();
      // Des lignes écrites d'office comptent pour « très vieilles » : celles d'un autre appareil passent toujours devant.
      if (parChanson[cle]) { parChanson[cle].at = 1; store.set('motsParChanson', parChanson); }
    }

    // L'onde de la vraie chanson sous chaque ligne : ses deux mesures, avec les temps et les mesures marqués.
    function dessinerOndes() {
      if (!vraiOk()) return; const d = chanson.buf.getChannelData(0); const sr = chanson.buf.sampleRate;
      el.querySelectorAll('canvas.mo-onde').forEach((cv) => {
        const i = +cv.dataset.i; const { a, b } = passage(i); const W = cv.clientWidth || 600; const H = 72; const r = Math.min(2, window.devicePixelRatio || 1);
        cv.width = W * r; cv.height = H * r; const x = cv.getContext('2d'); x.scale(r, r); x.clearRect(0, 0, W, H);
        const i0 = Math.floor(a * sr); const n = Math.max(1, Math.floor(((b - a) * sr) / W)); let pic = 1e-4;
        const mm = []; for (let px = 0; px < W; px++) { let lo = 0; let hi = 0; for (let j = i0 + px * n; j < i0 + (px + 1) * n && j < d.length; j += 4) { const v = d[j]; if (v < lo) lo = v; if (v > hi) hi = v; } mm.push([lo, hi]); pic = Math.max(pic, hi, -lo); }
        for (let t = 0; t <= 8; t++) { const X = (t / 8) * W; x.fillStyle = t % 4 === 0 ? 'rgba(29,26,21,.55)' : 'rgba(29,26,21,.18)'; x.fillRect(Math.min(W - 2, X), 0, t % 4 === 0 ? 2 : 1, H); }
        x.fillStyle = '#b08a2e'; mm.forEach(([lo, hi], px) => { const y0 = H / 2 - (hi / pic) * (H / 2 - 4); const y1 = H / 2 - (lo / pic) * (H / 2 - 4); x.fillRect(px, y0, 1, Math.max(1, y1 - y0)); });
      });
    }

    // Écrit (ou réécrit) les lignes non gardées. « seule » : une seule ligne à refaire.
    // Changer un réglage (thèmes, mots-clés, rimes, qui parle, nombre de lignes) réécrit tout seul les lignes non gardées :
    // plus besoin de cliquer pour réécrire après chaque réglage.
    let tReecrire = 0;
    function reecrire(delai = 600) {
      clearTimeout(tReecrire);
      tReecrire = setTimeout(async () => { arreter(); const vides = lignes.some((L) => !L.pause && !L.txt); if (vides) await generer(); else rendre(); if (Date.now() - (reecrire.dit || 0) > 15000) { reecrire.dit = Date.now(); toast(vides ? 'Les lignes vides suivent ces réglages. Ce qui est déjà écrit reste là (↻ Une autre pour en refaire une).' : 'Ce qui est écrit reste là. Les prochaines lignes (✨ ou ↻ Une autre) suivront ces réglages.'); } }, delai);
    }
    async function generer(seule = null) {
      q('[data-m=generer]').disabled = true; q('[data-m=generer]').textContent = 'J’écris…';
      await loadLexique();
      const cles = st.cles.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
      const b = await banque(st.themes, cles);
      const n = st.cale ? lignes.length : +st.n;
      while (lignes.length < n) lignes.push({ txt: '', garde: false });
      // Ce qui est là reste là : on écrit dans les lignes vides ; s'il n'y en a plus, de nouvelles lignes au bout.
      if (seule == null && !lignes.some((L) => !L.pause && !L.txt)) { const sec = lignes[lignes.length - 1]?.sec; for (let k = 0; k < Math.max(2, +st.n || 4); k++) lignes.push({ txt: '', garde: false, ...(sec ? { sec } : {}) }); }
      graine += 7919; const r = hasard(graine);
      const dejaVus = new Map(); const fins = [];
      const compter = (t) => t.toLowerCase().split(/[\s’',]+/).forEach((w) => dejaVus.set(w, (dejaVus.get(w) || 0) + 1));
      lignes.forEach((L, i) => { if (L.txt && (seule == null || i !== seule)) { compter(L.txt); fins.push(L.txt.split(/[\s’']/).at(-1).toLowerCase()); } });
      for (let i = 0; i < lignes.length; i++) {
        const L = lignes[i];
        if (L.pause || (L.txt && i !== seule)) continue;
        if (seule != null && i !== seule) continue;
        const p = partL(i);
        const rime = p != null && lignes[p]?.txt ? { cle: rimeOf(lignes[p].txt), mot: lignes[p].txt.split(/[\s’']/).at(-1).toLowerCase() } : null;
        const vus = lignes.map((x) => x.txt.toLowerCase());
        const manquantes = b.cles.filter((c) => !vus.some((t) => t.includes(c.k) || (c.fam || []).some((f) => t.includes(f))));
        const tete = lignes.some((_, j) => partL(j) === i);
        const sl = slots(i); let res;
        if (sl.length >= 16) {
          // Un débit serré (16 à 21 syllabes) : deux morceaux de phrase enchaînés, la rime reste au bout.
          const mi = Math.floor(sl.length / 2); const a = ligne({ b, r, slots: sl.slice(0, mi), pers: st.pers, rime: null, tete: false, finAEviter: fins, dejaVus, clesManquantes: manquantes });
          if (a) compter(a.txt);
          const z = ligne({ b, r, slots: sl.slice(mi).map((x) => ({ ...x, s: x.s - sl[mi].s })), pers: st.pers, rime, tete, finAEviter: fins, dejaVus, clesManquantes: manquantes });
          res = a && z ? { txt: `${a.txt}, ${z.txt.replace(/^je /, 'et je ').replace(/^tu /, 'et tu ')}`, fin: z.fin } : (z || a);
        } else res = ligne({ b, r, slots: sl, pers: st.pers, rime, tete, finAEviter: fins, dejaVus, clesManquantes: manquantes });
        if (res) { L.txt = res.txt; L.moi = false; compter(res.txt); fins.push(res.fin); }
        // Une ligne refaite peut casser la rime de sa partenaire suivante : on la refait aussi, si elle n'est pas gardée.
        if (seule != null) { const suiv = lignes.findIndex((_, j) => j > i && partL(j) === i); if (suiv >= 0 && !lignes[suiv].txt) seule = suiv; }
      }
      sauver(); rendre();
      q('[data-m=generer]').disabled = false; q('[data-m=generer]').textContent = '↻ Écrire des lignes';
    }

    // Ce que tu as chanté, ligne par ligne : tes notes (la hauteur tenue), leur moment et leur durée, rangés sur les 32 cases de la ligne.
    function capter(F) {
      const pas = (F.fin - F.debut) / 32; const pts = trace.filter(([t]) => t >= F.debut - 0.05 && t <= F.fin + 0.05).sort((a, b) => a[0] - b[0]); if (pts.length < 12) return null;
      const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
      let segs = []; let c = null;
      pts.forEach(([t, m]) => { if (c && t - c.t1 < 0.09 && Math.abs(m - med(c.ms)) < 0.9) { c.t1 = t; c.ms.push(m); } else { if (c) segs.push(c); c = { t0: t, t1: t, ms: [m] }; } }); if (c) segs.push(c);
      segs = segs.filter((x) => x.t1 - x.t0 >= 0.06 || x.ms.length >= 3); const N = F.syl.length; if (!segs.length || segs.length < Math.ceil(N / 3)) return null;
      while (segs.length > N) { let k = 0, gb = 1e9; for (let j = 0; j < segs.length - 1; j++) { const gp = segs[j + 1].t0 - segs[j].t1; if (gp < gb) { gb = gp; k = j; } } const a = segs[k], b = segs[k + 1]; segs.splice(k, 2, { t0: a.t0, t1: b.t1, ms: (a.t1 - a.t0 >= b.t1 - b.t0 ? a.ms : b.ms) }); }
      while (segs.length < N) { let k = 0; segs.forEach((x, j) => { if (x.t1 - x.t0 > segs[k].t1 - segs[k].t0) k = j; }); const a = segs[k]; const mi = (a.t0 + a.t1) / 2; segs.splice(k, 1, { t0: a.t0, t1: mi, ms: a.ms }, { t0: mi, t1: a.t1, ms: a.ms }); }
      const out = []; segs.forEach((x, k) => { let st0 = Math.max(0, Math.min(31, Math.round((x.t0 - F.debut) / pas))); if (k && st0 <= out[k - 1].s) st0 = Math.min(31, out[k - 1].s + 1); out.push({ s: st0, d: Math.max(1, Math.round((x.t1 - x.t0) / pas) + 1), m: Math.round(med(x.ms)) }); });
      out.forEach((x, k) => { const nx = out[k + 1] ? out[k + 1].s : 32; x.d = Math.max(1, Math.min(x.d, nx - x.s)); });
      return { txt: txtDe(lignes[F.i]), syl: out };
    }
    let versions = null; // les lignes captées, en attente de « Garder ma version »
    function proposerVersions(frise) {
      const v = []; const vus = new Set(); frise.forEach((F) => { if (vus.has(F.i) || lignes[F.i]?.pause || !F.syl.length) return; vus.add(F.i); const cap = capter(F); if (cap) v.push({ i: F.i, cap }); });
      const bar = q('.mo-version'); if (!bar) return; versions = v.length ? v : null; bar.hidden = !versions;
      if (versions) bar.querySelector('b').textContent = `${v.length} ligne${v.length > 1 ? 's' : ''}`;
    }
    function arreter() {
      cancelAnimationFrame(raf);
      if (lecture?.frise && micLive && trace.length > 12) { try { proposerVersions(lecture.frise); } catch { /* rien de capté */ } }
      if (priseEnCours) { const { pr, t0, quelles, avecIntro } = priseEnCours; priseEnCours = null; const r = pr.stop(); if (r && r.buf.duration > 1.5) { derniere = { buf: r.buf, decal: r.debut - t0, quelles, avecIntro }; el.querySelectorAll('[data-m=reecoute]').forEach((x) => { x.hidden = false; }); el.querySelectorAll('[data-m=menreg]').forEach((x) => { x.textContent = '● M’enregistrer'; }); toast('🎧 Ta prise est gardée : « Réécoute » pour t’entendre avec la musique.'); } }
      if (lecture) { lecture.stop = true; try { lecture.bus.gain.value = 0; lecture.bus.disconnect(); } catch { /* déjà coupé */ } lecture.src.forEach((s) => { try { s.stop(); } catch { /* déjà arrêtée */ } }); lecture = null; }
      el.querySelectorAll('.pl-tete').forEach((t) => { t.style.opacity = 0; });
      el.querySelectorAll('.mo-l.karaoke').forEach((x) => { x.classList.remove('karaoke'); x.querySelector('.mo-kara')?.remove(); });
      el.querySelectorAll('.mo-l.chante').forEach((x) => x.classList.remove('chante'));
      el.querySelectorAll('[data-m=chanter]').forEach((b) => { b.textContent = b.dataset.lbl || '▶ Écouter'; b.classList.remove('joue'); }); el.querySelectorAll('[data-m=menreg]').forEach((b) => { b.textContent = '● M’enregistrer'; b.classList.remove('joue'); });
      el.querySelectorAll('[data-m=une]').forEach((x) => { x.textContent = '▶'; });
      el.querySelectorAll('.pl-syl.dit').forEach((x) => x.classList.remove('dit'));
      const lb = q('.mo-lecteur'); if (lb) { lb.hidden = true; lb.innerHTML = ''; } cleBarre = ''; document.body.classList.remove('mo-lit', 'mo-voix'); improMode = false;
    }
    let cleBarre = ''; let principal = null;
    // 🎹 Clavier et repères : la tonalité, la note maison, la gamme, les accords de la chanson (avec leur degré),
    // et un clavier de deux octaves autour de ta voix. Pendant le chant : l'accord qui joue s'allume (ses notes en or),
    // la note de la voix-guide est cerclée, la note que tu chantes est en vert. Toucher = entendre.
    let repereOuvert = false; let repRaf = 0; let bourdon = null;
    const DEG = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
    function cleDeLaChanson() { const g = grille(); const ga = gammeDe(g); const ton = ga[0]; const ap = principal || { r: ton, q: 'M' }; const mineur = /^m/.test(ap.q) && !/^maj/.test(ap.q); return { g, ga, ton, maison: mineur ? ap.r : ton, nom: mineur ? `${NOMS[ap.r]} mineur` : `${NOMS[ton]} majeur` }; }
    function degre(c, ton) { const d = DEG[((c.r - ton) % 12 + 12) % 12]; const mineur = /^m/.test(c.q) && !/^maj/.test(c.q); return mineur ? d.toLowerCase() : c.q === 'dim' ? `${d.toLowerCase()}°` : d; }
    function rendreRepere() {
      const box = q('.mo-repere'); if (!box) return; box.hidden = !repereOuvert; q('.mo-repere-btn')?.setAttribute('aria-expanded', String(repereOuvert)); document.body.classList.toggle('mo-rep', repereOuvert);
      if (!repereOuvert) { cancelAnimationFrame(repRaf); return; }
      const K = cleDeLaChanson(); const vus = []; K.g.mesures.forEach((m) => m.forEach((c) => { if (c && !vus.some((x) => x.r === c.r && x.q === c.q)) vus.push(c); }));
      const centre = voix ? Math.round((voix.low + voix.high) / 2) : 64; let lo = centre - 12; while (lo % 12 !== 0) lo--; const touches = []; for (let m = lo; m < lo + 25; m++) touches.push(m);
      const blanches = touches.filter((m) => ![1, 3, 6, 8, 10].includes(m % 12)); const W = 100 / blanches.length;
      box.innerHTML = `<div class="rp-haut"><b class="rp-ton">${esc(K.nom)}</b><button class="btn small ${bourdon ? 'on' : ''}" data-m="rp-maison" title="Fait sonner la note maison en continu, pour chanter juste par-dessus">🔔 Note maison : ${NOMS[K.maison]}${bourdon ? ' (on)' : ''}</button>
          <span class="rp-gamme" aria-label="La gamme">${K.ga.map((n) => `<button class="rp-note" data-rp-note="${n}">${NOMS[n]}</button>`).join('')}</span><button class="rp-x" data-m="repere" aria-label="Fermer le clavier">✕</button></div>
        <div class="rp-accs" aria-label="Les accords de la chanson">${vus.map((c) => `<button class="rp-acc" data-rp-acc="${c.r}:${c.q}"><b>${esc(nomAcc(c))}</b><small>${degre(c, K.ton)}</small></button>`).join('')}<span class="rp-acc-now muted small"></span></div>
        <div class="rp-clavier">${blanches.map((m, k) => `<button class="rp-t bl" data-rp-t="${m}" style="left:${k * W}%;width:${W}%" aria-label="${nomNote(m)}"><span>${m % 12 === 0 || m === lo ? nomNote(m) : NOMS[m % 12]}</span></button>`).join('')}${touches.filter((m) => [1, 3, 6, 8, 10].includes(m % 12)).map((m) => { const k = blanches.findIndex((x) => x > m); return `<button class="rp-t no" data-rp-t="${m}" style="left:${(k - 0.32) * W}%;width:${W * 0.64}%" aria-label="${nomNote(m)}"></button>`; }).join('')}</div>`;
      box.querySelectorAll('.rp-t').forEach((t) => t.classList.toggle('gamme', K.ga.includes(+t.dataset.rpT % 12)));
      requestAnimationFrame(() => document.body.style.setProperty('--rep-h', `${box.offsetHeight}px`));
      cancelAnimationFrame(repRaf);
      const vivre = () => {
        if (!repereOuvert) return; const c = audio(); const now = c.currentTime; let acc = null, guide = null;
        const F = lecture?.frise?.find((f) => now >= f.debut && now < f.fin);
        if (F) { acc = [...F.acc].reverse().find((a) => a.t <= now + 0.02)?.c || null; guide = F.syl.find((x) => x.t != null && now >= x.t && now < x.t + Math.max(0.15, x.d))?.note ?? null; }
        const tons = acc ? (IV[acc.q] || IV.M).map((v) => (acc.r + v) % 12) : [];
        const der = trace.length ? trace[trace.length - 1] : null; const chant = micLive && der && now - der[0] < 0.25 ? Math.round(der[1]) : null;
        box.querySelectorAll('.rp-t').forEach((t) => { const m = +t.dataset.rpT; t.classList.toggle('acc', tons.includes(m % 12)); t.classList.toggle('guide', guide != null && (m === guide || m % 12 === ((guide % 12) + 12) % 12 && Math.abs(m - guide) === 12 && !touches.includes(guide))); t.classList.toggle('chant', chant != null && m === chant); });
        box.querySelectorAll('.rp-acc').forEach((b) => { const [r0, q0] = b.dataset.rpAcc.split(':'); b.classList.toggle('on', !!acc && +r0 === acc.r && q0 === acc.q); });
        const an = box.querySelector('.rp-acc-now'); if (an) an.textContent = acc ? `maintenant : ${nomAcc(acc)} (${tons.map((n) => NOMS[n]).join(' · ')})` : '';
        repRaf = requestAnimationFrame(vivre);
      };
      repRaf = requestAnimationFrame(vivre);
    }
    function sonBourdon(on) { if (bourdon) { clearInterval(bourdon.id); bourdon = null; } if (!on) return; const K = cleDeLaChanson(); let m = K.maison + 48; const go = () => { prechargerSons(['piano']); notePiano(m, { dur: 2.4, vel: 0.35 }); notePiano(m + 12, { dur: 2.4, vel: 0.2 }); }; go(); bourdon = { id: setInterval(go, 2200) }; }

    const guideOn = () => !!store.get('motsChoeursV2', true);
    function regGuide(on) {
      store.set('motsChoeursV2', on); const cb = q('[data-m=guide]'); if (cb) cb.checked = on;
      if (lecture?.gGuide) lecture.gGuide.gain.setTargetAtTime(on ? 1 : 0, lecture.gGuide.context.currentTime, 0.02);
      el.querySelectorAll('[data-m=guide-bascule]').forEach((b) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '🗣 Voix-guide : oui' : '🗣 Voix-guide : non'; });
    }
    // La boucle : les lignes choisies avec 🔁 ; ▶ Écouter ne rejoue alors qu'elles, en boucle.
    const boucleSel = new Set();
    function quellesJouer() {
      if (!boucleSel.size) return { quelles: lignes.map((_, i) => i).filter((i) => lignes[i].txt || lignes[i].pause), intro: true };
      const sel = [...boucleSel].filter((i) => i < lignes.length).sort((a, b) => a - b); const out = [];
      while (out.length < 48) out.push(...sel);
      return { quelles: out, intro: false };
    }
    function majBoucle() {
      const sel = [...boucleSel].filter((i) => i < lignes.length).sort((a, b) => a - b);
      el.querySelectorAll('.mo-l').forEach((a) => { const on = boucleSel.has(+a.dataset.i); a.classList.toggle('en-boucle', on); const bb = a.querySelector('[data-m=boucle]'); if (bb) { bb.classList.toggle('on', on); bb.setAttribute('aria-pressed', String(on)); } });
      const lbl = sel.length ? '▶ Écouter la boucle' : '▶ Écouter';
      el.querySelectorAll('[data-m=chanter]').forEach((b) => { b.dataset.lbl = lbl; if (!b.classList.contains('joue')) b.textContent = lbl; });
      const bar = q('.mo-boucle-barre'); if (!bar) return;
      bar.hidden = !sel.length;
      if (sel.length) { const n = sel.map((i) => i + 1); bar.querySelector('b').textContent = n.length === 1 ? `ligne ${n[0]}` : `lignes ${n.join(', ')}`; }
    }
    // La barre du bas, pendant que ça chante : l'accord qui joue (en gros, avec sa position à la guitare), le suivant,
    // la ligne en cours avec la syllabe chantée allumée, et un gros ■ Stop.
    // La ligne telle qu'écrite (avec ses « j’ », « l’ »), le mot chanté allumé : on compte les mots d'après les syllabes.
    function motsAllumes(F, ks) {
      const idx = []; let w = -1; F.syl.forEach((sy, n) => { if (!n || sy.mot !== F.syl[n - 1].mot) w++; idx.push(w); });
      const mots = lignes[F.i].txt.split(/\s+/).filter(Boolean);
      if (mots.length !== w + 1) return F.syl.map((sy, n) => `${n && sy.mot !== F.syl[n - 1].mot ? ' ' : ''}<span class="${sy.k === ks ? 'on' : sy.k < ks ? 'dit' : ''}">${esc(sy.txt)}</span>`).join('');
      const ici = ks >= 0 ? idx[ks] : -1;
      return mots.map((m, n) => `<span class="${n === ici ? 'on' : n < ici ? 'dit' : ''}">${esc(m)}</span>`).join(' ');
    }
    // Les sons qui viennent : chaque syllabe est une barre à la hauteur de sa note (plus haut = plus aigu), de la durée
    // où elle est chantée ; la syllabe chantée s'allume, celles à venir attendent à droite, et une tête de lecture avance.
    function roulette(F, ks) {
      const ss = F.syl.filter((x) => x.t != null); if (!ss.length) return '';
      const vv = F.vraies || []; const toutes = [...ss.map((x) => x.note), ...vv.map((x) => x.m)];
      const lo = Math.min(...toutes) - 1; const hi = Math.max(...toutes) + 1; const span = Math.max(4, hi - lo); const D = F.fin - F.debut;
      const barres = ss.map((x) => `<span class="mo-roll-b ${x.k === ks ? 'on' : x.k < ks ? 'dit' : ''} ${x.accent ? 'fort' : ''}" style="left:${((x.t - F.debut) / D) * 100}%;width:${Math.max(2, (x.d / D) * 100 - 0.6)}%;top:${((hi - x.note) / span) * 78}%"><b>${esc(x.txt)}</b><small>${esc(nomNote(x.note))}</small></span>`).join('');
      const accs = F.acc.filter((a, n) => !n || nomAcc(a.c) !== nomAcc(F.acc[n - 1].c)).map((a) => `<i class="mo-roll-acc" style="left:${((a.t - F.debut) / D) * 100}%">${esc(nomAcc(a.c))}</i>`).join('');
      const temps = [...Array(8)].map((_, n) => `<i class="mo-roll-t ${n % 4 === 0 ? 'm' : ''}" style="left:${(n / 8) * 100}%"></i>`).join('');
      const voixVraie = vv.map((x) => `<i class="mo-roll-v" style="left:${Math.max(0, ((x.t - F.debut) / D) * 100)}%;width:${Math.max(1, (x.d / D) * 100)}%;top:${((hi - x.m) / span) * 78 + 6}%"></i>`).join('');
      echelle = { lo, hi, span };
      return `<div class="mo-roll" aria-hidden="true">${temps}${accs}${voixVraie}${barres}${micLive ? '<canvas class="mo-roll-mic"></canvas>' : ''}<i class="mo-roll-tete"></i></div>${vv.length ? '<p class="mo-roll-leg"><i></i> ta voix dans la chanson · <b></b> la mélodie proposée</p>' : ''}`;
    }
    function majBarre(t, t0, t1, noire, frise, j, tIntro = t1) {
      const lb = q('.mo-lecteur'); if (!lb) return; lb.hidden = false; document.body.classList.add('mo-lit');
      const F = frise[j]; const tous = frise.flatMap((x) => x.acc);
      let ic = -1; tous.forEach((a, k) => { if (a.t <= t + 0.02) ic = k; });
      const cur = t < t1 ? null : tous[Math.max(0, ic)]; const suiv = cur ? tous.slice(Math.max(0, ic) + 1).find((a) => nomAcc(a.c) !== nomAcc(cur.c)) : tous[0];
      let ks = -1; if (t >= t1) F.syl.forEach((sy) => { if (sy.t != null && sy.t <= t + 0.03) ks = sy.k; });
      const enIntro = t >= tIntro && t < t1; const compte = enIntro ? `Intro ${Math.floor((t - tIntro) / (4 * noire)) + 1}` : t < t1 ? Math.min(4, Math.floor((t - t0) / noire) + 1) : 0;
      const tete = lb.querySelector('.mo-roll-tete'); if (tete) { const x = (t - F.debut) / (F.fin - F.debut); tete.style.left = `${Math.max(0, Math.min(1, x)) * 100}%`; tete.style.opacity = x >= 0 && x <= 1 ? 1 : 0; }
      const cle = `${j}|${ic}|${ks}|${compte}|${micLive}`; if (cle === cleBarre) { dessinerVoix(lb, F, t); return; }
      // Les mots s'allument aussi dans la carte de la ligne, sur la page (pas seulement dans la barre du bas).
      const carte = el.querySelector(`.mo-l[data-i="${F.i}"]`);
      el.querySelectorAll('.mo-l.karaoke').forEach((x) => { if (x !== carte) { x.classList.remove('karaoke'); x.querySelector('.mo-kara')?.remove(); } });
      if (carte && !lignes[F.i]?.pause && t >= t1) { let k = carte.querySelector('.mo-kara'); if (!k) { k = document.createElement('p'); k.className = 'mo-kara'; k.setAttribute('aria-hidden', 'true'); carte.querySelector('.mo-txt')?.after(k); carte.classList.add('karaoke'); } k.innerHTML = motsAllumes(F, ks); }
      // Nouvelle ligne : on la ramène au milieu de l'écran, au-dessus de la barre.
      if (cleBarre.split('|')[0] !== String(j)) el.querySelector(`.mo-l[data-i="${F.i}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      cleBarre = cle;
      // Les boutons (🎤, ■) sont posés une fois et ne sont plus jamais redessinés : un doigt qui touche ■ pendant que
      // les syllabes défilent tombe toujours sur un vrai bouton (avant, il était remplacé sous le doigt, et rien ne se passait).
      if (!lb.querySelector('.mo-lb-stop')) lb.innerHTML = '<div class="mo-lb-acc"></div><div class="mo-lb-mil"></div><button class="mo-lb-mic" data-m="micdirect" aria-label="Voir ma voix en direct (micro)" data-bulle="Montre ta hauteur sur la mélodie. Ça n’enregistre pas : pour t’enregistrer, c’est « ● M’enregistrer ».">〰 Voir ma voix</button><span class="mo-mic-etat" aria-live="off"></span><button class="mo-lb-guide" data-m="guide-bascule" aria-pressed="true" data-bulle="La voix qui chante tes lignes. Touche pour la couper ou la remettre, même en pleine écoute.">🗣 Voix-guide : oui</button><button class="mo-lb-stop" data-m="stop" aria-label="Arrêter">■</button>';
      if (improMode && !lb.querySelector('.mo-lb-impro')) {
        lb.insertAdjacentHTML('beforeend', '<div class="mo-lb-impro"><input type="text" enterkeyhint="done" placeholder="Tape ce qui te vient… Entrée : sur la ligne qui joue" aria-label="Des mots pour la ligne qui joue"><span class="muted small">ligne <b></b></span></div>');
        const inp = lb.querySelector('.mo-lb-impro input'); setTimeout(() => inp.focus(), 50);
        inp.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const v = inp.value.trim(); const k = lecture?.iCourant; if (!v || k == null || !lignes[k]) return; lignes[k].txt = v; lignes[k].moi = true; lignes[k].pause = false; inp.value = ''; sauver(); rendre(); toast(`Ligne ${k + 1} : « ${v} »`); });
      }
      { const nb = lb.querySelector('.mo-lb-impro b'); if (nb && lecture?.iCourant != null) nb.textContent = String(lecture.iCourant + 1); }
      lb.querySelector('.mo-lb-acc').innerHTML = `${cur ? `<b>${esc(nomAcc(cur.c))}</b>${diagramme(cur.c.r, cur.c.q, { taille: 64 })}` : `<b class="mo-lb-compte">${compte || ''}</b>`}${suiv ? `<small>puis ${esc(nomAcc(suiv.c))}</small>` : ''}`;
      lb.querySelector('.mo-lb-mil').innerHTML = `<p class="mo-lb-mots">${enIntro ? '<span class="dit">🎵 Musique seule… les paroles arrivent</span>' : lignes[F.i]?.pause ? '<span class="dit">🎵 Musique seule</span>' : motsAllumes(F, ks)}</p>${enIntro || lignes[F.i]?.pause ? '' : roulette(F, ks)}`;
      { const gb = lb.querySelector('.mo-lb-guide'); const on = guideOn(); if (gb.getAttribute('aria-pressed') !== String(on)) { gb.classList.toggle('on', on); gb.setAttribute('aria-pressed', String(on)); gb.textContent = on ? '🗣 Voix-guide : oui' : '🗣 Voix-guide : non'; } }
      document.body.classList.toggle('mo-voix', !!micLive);
      { const mb = lb.querySelector('.mo-lb-mic'); mb.textContent = '〰 Voir ma voix'; mb.classList.toggle('on', micLive); mb.setAttribute('aria-pressed', String(micLive)); mb.setAttribute('aria-label', micLive ? 'Fermer le micro' : 'Voir ma voix en direct (micro)'); }
      dessinerVoix(lb, F, t);
      el.querySelectorAll('.pl-syl.dit').forEach((x) => x.classList.remove('dit'));
      const sp = el.querySelector(`.mo-l[data-i="${F.i}"] .pl-syl[data-k="${ks}"]`); if (sp) sp.classList.add('dit');
    }
    // La voix entendue : une trace sur la grille de la ligne (verte quand elle tombe sur la note proposée), et un mot.
    // On la ramène à l'octave de la mélodie : une voix grave qui chante une octave plus bas est juste quand même.
    function dessinerVoix(lb, F, t) {
      const cv = lb.querySelector('.mo-roll-mic'); const etat = lb.querySelector('.mo-mic-etat'); if (!cv || !echelle || !micLive) { if (etat) etat.textContent = ''; return; }
      const W = cv.clientWidth; const H = cv.clientHeight; const dpr = devicePixelRatio || 1; if (!W || !H) return;
      if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
      const D = F.fin - F.debut; const { hi, span } = echelle; const Y = (m) => (((hi - m) / span) * 0.78 + 0.11) * H;
      const cible = (tp) => F.syl.find((s) => s.t != null && tp >= s.t && tp < s.t + Math.max(0.15, s.d))?.note;
      const plie = (m, c) => (c == null ? m : m + 12 * Math.round((c - m) / 12));
      let der = null; let derEcart = null; x.lineWidth = 3; x.lineCap = 'round';
      trace.forEach(([tp, m]) => {
        if (tp < F.debut || tp > Math.min(t, F.fin)) return; const c = cible(tp); const mm = plie(m, c); const e = c == null ? null : mm - c;
        const px = ((tp - F.debut) / D) * W; const py = Math.max(2, Math.min(H - 2, Y(mm)));
        x.fillStyle = e == null ? '#9fd4ff' : Math.abs(e) < 0.5 ? '#5ee08a' : Math.abs(e) < 1.5 ? '#ffc24a' : '#ff6b4a';
        x.beginPath(); x.arc(px, py, 2.6, 0, 2 * Math.PI); x.fill();
        der = [tp, mm, px, py]; derEcart = e; if (e != null && Math.abs(e) < 0.5 && !justes.has(tp)) { justes.add(tp); if (justes.size === 25) store.set('evasionJuste', true); } // L'évasion : « l'app t'entend juste »
      });
      if (der && t - der[0] < 0.25) { x.strokeStyle = '#fff'; x.beginPath(); x.arc(der[2], der[3], 6, 0, 2 * Math.PI); x.stroke(); }
      if (etat) etat.textContent = !der || t - der[0] > 0.4 ? '🎤 …' : derEcart == null ? `🎤 ${nomNote(Math.round(der[1]))}` : Math.abs(derEcart) < 0.5 ? `🎤 ${nomNote(Math.round(der[1]))} ✓ juste` : derEcart < 0 ? `🎤 ${nomNote(Math.round(der[1]))} ↑ monte un peu` : `🎤 ${nomNote(Math.round(der[1]))} ↓ descends un peu`;
    }
    // Chante les lignes demandées : une mesure de décompte, puis deux mesures par ligne, accords au piano, voix-guide.
    async function chanter(quelles, bouton, avecIntro = false, reecoute = null) {
      arreter();
      const c = audio(); try { await c.resume(); } catch { /* iOS */ }
      trace = []; if (micLive && !reecoute) await ouvrirMic();
      if (bouton) bouton.textContent = '…';
      await prechargerSons(['voix', 'piano']);
      const g = grille(); const noire = 60 / g.bpm; const dc = noire / 4; const mes = 4 * noire;
      const nIntro = avecIntro ? deb() : 0; const t0 = c.currentTime + 0.25; const tIntro = t0 + mes; const src = [];
      // Ta prise : avec 🎤 allumé, on t'enregistre pendant que tu chantes (pour « 🎧 Réécoute-toi » ensuite).
      if (micLive && micOuvert && !reecoute && mic.source) { demarrerPrise({ source: mic.source }).then((pr) => { priseEnCours = { pr, t0, quelles, avecIntro }; }).catch(() => {}); }
      // Avec la vraie chanson suivie temps par temps, chaque ligne prend la longueur de SES deux mesures dans la chanson.
      const suit = chanson && suitTemps() && (st.source === 'oreille' ? !chanson.src : chanson.src === st.source);
      const t1 = tIntro + (suit && nIntro ? tMes(nIntro) - tMes(0) : nIntro * mes);
      const mesDe = (i) => { if (!suit) return mes; const m = mDe(i, 0, g.mesures.length); const L = (tMes(m + 2) - tMes(m)) / 2; return L > mes * 0.5 && L < mes * 2 ? L : mes; };
      let cur = t1;
      const bus = c.createGain(); bus.connect(out());
      const gGuide = c.createGain(); gGuide.gain.value = guideOn() ? 1 : 0; gGuide.connect(bus); // la voix-guide : un robinet qu'on ferme en pleine écoute
      if (reecoute) { const sv = c.createBufferSource(); sv.buffer = reecoute.buf; const gv = c.createGain(); gv.gain.value = 1.1; sv.connect(gv).connect(bus); const at = t0 + reecoute.decal; sv.start(Math.max(c.currentTime, at), Math.max(0, c.currentTime - at)); src.push(sv); } // tout passe par ici : « Arrêter » coupe aussi les notes déjà prévues
      for (let k = 0; k < 4; k++) try { drums.hat?.(t0 + k * noire, k ? 0.35 : 0.6); } catch { /* pas de métronome */ }
      // L'intro : la musique seule, de la mesure 1 jusqu'aux paroles.
      if (nIntro) {
        const vraieI = chanson && (st.source === 'oreille' ? !chanson.src : chanson.src === st.source) && q('[data-m=vraie]')?.checked;
        if (vraieI) { const sN = c.createBufferSource(); sN.buffer = chanson.buf; sN.playbackRate.value = suitTemps() ? 1 : (chanson.temps * g.bpm) / 60 || 1; sN.connect(bus); sN.start(tIntro, Math.max(0, tMes(0)), (suitTemps() ? tMes(nIntro) - tMes(0) : nIntro * mes * sN.playbackRate.value) + 0.05); src.push(sN); }
        else for (let m0 = 0; m0 < nIntro; m0++) for (let t = 0; t < 4; t++) { const m = m0 % g.mesures.length; const ch = g.mesures[m][t] || (t === 0 ? accordA(g, m, 0) : null); if (!ch) continue; let dur = 1; while (t + dur < 4 && !g.mesures[m][t + dur]) dur++; const iv = (() => { try { return chordIntervals(ch.q); } catch { return IV[ch.q] || IV.M; } })(); accordSon('piano', iv.map((v) => 48 + ch.r + v), { when: tIntro + (m0 * 4 + t) * noire, dur: dur * noire * 0.95, vel: 0.45, dest: bus }); }
      }
      const frise = []; // par ligne : ses syllabes et ses accords, avec leur moment
      quelles.forEach((i, j) => {
        const { sl, syl, pl, notes } = analyse(txtDe(lignes[i]), i); const mes = mesDe(i); const noire = mes / 4; const dc = noire / 4; const debut = cur; cur += 2 * mes;
        const vraies = (() => { if (!chanson?.voix?.length || !vraiOk()) return []; const { a, b } = passage(i); const k = suit ? 1 : mes / (4 * chanson.temps); return chanson.voix.filter(([t, d]) => t + d > a && t < b).map(([t, d, m]) => ({ t: debut + (t - a) * k, d: d * k, m })); })();
        const F = { i, debut, fin: debut + 2 * mes, vraies, syl: syl.map((sy, k) => ({ txt: sy.txt, mot: sy.mot, t: pl.pos[k] >= 0 ? debut + sl[pl.pos[k]].s * dc : null, d: pl.pos[k] >= 0 ? sl[pl.pos[k]].d * dc : 0, note: notes[k], accent: sy.accent, k })), acc: [] };
        for (let h = 0; h < 2; h++) for (let t = 0; t < 4; t++) { const m = mDe(i, h, g.mesures.length); const ch = g.mesures[m][t] || (h === 0 && t === 0 ? accordA(g, m, 0) : null); if (ch) F.acc.push({ t: debut + (h * 4 + t) * noire, c: ch }); }
        frise.push(F);
        const vraie = chanson && (st.source === 'oreille' ? !chanson.src : chanson.src === st.source) && q('[data-m=vraie]')?.checked;
        if (vraie) {
          // Le passage de la vraie chanson qui porte ces deux mesures (la grille de L'oreille commence à t0).
          const s0 = tMes(mDe(i, 0, g.mesures.length)); const sN = c.createBufferSource(); sN.buffer = chanson.buf;
          sN.playbackRate.value = suit ? 1 : (chanson.temps * g.bpm) / 60 || 1; const gv = c.createGain(); gv.gain.value = 0.85; sN.connect(gv).connect(bus);
          sN.start(debut, Math.max(0, s0), 2 * mes * sN.playbackRate.value + 0.05); src.push(sN);
        }
        const piano = !vraie || q('[data-m=piano]')?.checked;
        if (piano) for (let h = 0; h < 2; h++) for (let t = 0; t < 4; t++) {
          const m = mDe(i, h, g.mesures.length); const ch = g.mesures[m][t] || (h === 0 && t === 0 ? accordA(g, m, 0) : null); if (!ch) continue;
          let dur = 1; while (t + dur < 4 && !g.mesures[m][t + dur]) dur++;
          const iv = (() => { try { return chordIntervals(ch.q); } catch { return IV[ch.q] || IV.M; } })();
          const base = 48 + ch.r; accordSon('piano', iv.map((v) => base + v), { when: debut + (h * 4 + t) * noire, dur: dur * noire * 0.95, vel: 0.45, dest: bus }); iv.forEach((v) => gbNote('accords', base + v, { when: debut + (h * 4 + t) * noire, dur: dur * noire * 0.95, vel: 0.5 }));
          if (!joue('piano', 36 + ch.r, { when: debut + (h * 4 + t) * noire, dur: dur * noire * 0.95, vel: 0.5, dest: bus })) iv.forEach((v) => notePiano(base + v, { when: debut + (h * 4 + t) * noire, dur: dur * noire * 0.95, vel: 0.5, dest: bus }));
        }
        { const dv = lignes[i]?.choeur ? bus : gGuide; const tient = (k) => { let n = k + 1; while (n < syl.length && pl.pos[n] < 0) n++; const fin = n < syl.length ? sl[pl.pos[n]].s : sl[pl.pos[k]].s + sl[pl.pos[k]].d; return Math.min(8, Math.max(1, fin - sl[pl.pos[k]].s)); }; syl.forEach((s, k) => { const kk = pl.pos[k]; if (kk < 0) return; const x = { ...sl[kk], d: tient(k) }; gbNote('melodie', notes[k], { when: debut + x.s * dc, dur: Math.max(0.12, x.d * dc * 0.9), vel: s.accent ? 0.95 : 0.75 }); if (!joue('voix', notes[k], { when: debut + x.s * dc, dur: Math.max(0.12, x.d * dc * 0.9), vel: s.accent ? 0.95 : 0.75, dest: dv })) notePiano(notes[k] + 12, { when: debut + x.s * dc, dur: Math.max(0.12, x.d * dc * 0.9), vel: 0.8, dest: dv }); }); }
      });
      const fin = cur;
      lecture = { src, bus, gGuide, stop: false, frise };
      if (bouton) { bouton.textContent = '■ Arrêter'; bouton.classList.add('joue'); }
      const tick = () => {
        if (!lecture) return; const t = c.currentTime;
        if (t > fin + 0.3) { arreter(); return; }
        let j = frise.findIndex((F) => t < F.fin); if (j < 0) j = frise.length - 1; const i = quelles[Math.max(0, Math.min(quelles.length - 1, j))]; const Fj = frise[Math.max(0, j)];
        lecture.iCourant = i;
        if (i !== lecture.vue && t >= t1 - 0.3) { lecture.vue = i; el.querySelector(`.mo-l[data-i="${i}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
        el.querySelectorAll('.mo-l').forEach((a) => { const on = t >= t1 && +a.dataset.i === i; a.classList.toggle('chante', on); const h = a.querySelector('.pl-tete'); h.style.opacity = on ? 1 : 0; if (on) h.style.left = `${Math.min(100, ((t - Fj.debut) / (Fj.fin - Fj.debut)) * 100)}%`; });
        majBarre(t, t0, t1, noire, frise, Math.max(0, Math.min(frise.length - 1, j)), tIntro);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    // Le texte seul (feuille.js) : les paroles de cette chanson, en grand, sur la vraie chanson.
    function ouvrirTexte() {
      arreter(); const g = grille(); const M = g.mesures.length;
      const vraie = chanson && (st.source === 'oreille' ? !chanson.src : chanson.src === st.source) ? chanson : null;
      // Les lignes de la grille, avec le moment où la grille les fait arriver dans la chanson (un silence = un saut de couplet).
      const depuisGrille = () => lignes.map((L, i) => (L.pause || !L.txt ? { txt: '' } : { txt: L.txt, t: null, ta: vraie ? Math.max(0, tMes(mDe(i, 0, M))) : null })).filter((l, i, a) => l.txt || (i > 0 && a[i - 1].txt));
      ouvrirFeuille({ titre: nomDeCle(cle), depart: feuille || { lignes: depuisGrille(), propre: false }, chanson: vraie, reprendre: depuisGrille, enregistrer: (f) => { feuille = f; sauver(); } });
    }
    // Les syllabes écrites sur la piste ne se marchent pas dessus : au-dessus de la barre, sinon en dessous, sinon en plus petit.
    function placerEtiquettes() {
      el.querySelectorAll('.mo-piste .pl-piste').forEach((pi) => {
        const fins = [-1e9, -1e9];
        [...pi.querySelectorAll('.pl-syl')].sort((a, b) => a.offsetLeft - b.offsetLeft).forEach((sp) => {
          const b = sp.querySelector('b'); if (!b) return; sp.classList.remove('etiq-bas', 'etiq-petite'); const x = sp.offsetLeft; const w = b.offsetWidth + 4;
          if (x >= fins[0]) { fins[0] = x + w; return; }
          if (x >= fins[1]) { sp.classList.add('etiq-bas'); fins[1] = x + w; return; }
          sp.classList.add(fins[0] <= fins[1] ? 'etiq-petite' : 'etiq-bas', 'etiq-petite'); const w2 = b.offsetWidth + 3; if (sp.classList.contains('etiq-bas')) fins[1] = x + w2; else fins[0] = x + w2;
        });
      });
    }
    window.addEventListener('resize', () => requestAnimationFrame(placerEtiquettes));
    // ✏️ Ajuster une ligne en grand : un vrai piano-roll. Les notes en rangées (leur nom, petit, sur le côté), les syllabes en gros
    // blocs qu'on glisse au doigt ; la ligne tourne en boucle pendant qu'on ajuste. Chaque retouche fait de la ligne « ta version ».
    let edit = null;
    function ouvrirEditeur(i) {
      const L = lignes[i]; if (!L || L.pause || !txtDe(L)) { toast('Écris d’abord une ligne.'); return; }
      const { sl, syl, pl, notes, g } = analyse(txtDe(L), i);
      const base = syl.map((_, k) => { const kk = pl.pos[k]; return kk < 0 ? null : { s: sl[kk].s, d: sl[kk].d, m: notes[k] }; }); if (base.some((x) => !x)) return;
      edit = { i, syl, v: base.map((x) => ({ ...x })), hist: [] };
      let fen = document.querySelector('.mo-edit'); if (!fen) { fen = document.createElement('div'); fen.className = 'mo-edit'; fen.setAttribute('role', 'dialog'); fen.setAttribute('aria-modal', 'true'); document.body.append(fen); brancherEditeur(fen); }
      const accs = []; for (let h = 0; h < 2; h++) for (let t = 0; t < 4; t++) { const m = mDe(i, h, g.mesures.length); const c = g.mesures[m][t]; if (c || (!h && !t)) accs.push({ de: h * 4 + t, nom: nomAcc(c || accordA(g, m, 0)) }); }
      fen.innerHTML = `<div class="me-c"><div class="me-haut"><b class="me-titre">Ligne ${i + 1}</b><span class="me-txt">${esc(txtDe(L))}</span><span class="me-esp"></span>
        <button class="btn" data-me="jouer">▶ En boucle</button><button class="btn" data-me="annuler" title="Défaire la dernière retouche">↶</button><button class="btn" data-me="flip" title="Revenir à la version de FLIP">↺ FLIP</button><button class="btn primary" data-me="fermer">✓ Fini</button></div>
        <p class="me-aide muted small">Glisse un bloc : de côté = son moment ; en haut ou en bas = sa note. Tire son bord droit pour le tenir plus longtemps. Il pousse ses voisins au lieu de bloquer.</p>
        <div class="me-scroll"><div class="me-grille"><div class="me-accs">${accs.map((a, k) => `<span style="left:${(a.de / 8) * 100}%;width:${(((accs[k + 1]?.de ?? 8) - a.de) / 8) * 100}%">${esc(a.nom)}</span>`).join('')}</div><div class="me-zone"></div><i class="me-tete"></i></div></div></div>`;
      fen.hidden = false; document.body.classList.add('me-ouvert'); dessinerEditeur();
    }
    function dessinerEditeur() {
      if (!edit) return; const fen = document.querySelector('.mo-edit'); const z = fen.querySelector('.me-zone');
      const ms = edit.v.map((x) => x.m); const bas = Math.min(...ms) - 3; const haut = Math.max(...ms) + 3; edit.bas = bas; edit.haut = haut; const nR = haut - bas + 1; const RH = 26;
      z.style.height = `${nR * RH}px`; edit.RH = RH;
      let h = ''; for (let m = haut; m >= bas; m--) { const y = (haut - m) * RH; const noir = [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12); h += `<div class="me-rang ${noir ? 'noir' : ''}" style="top:${y}px;height:${RH}px"><span>${nomNote(m)}</span></div>`; }
      for (let s = 0; s <= 32; s++) h += `<i class="me-trait ${s % 16 === 0 ? 'm' : s % 4 === 0 ? 't' : ''}" style="left:${(s / 32) * 100}%"></i>`;
      h += edit.v.map((x, k) => { const sy = edit.syl[k]; const suite = k > 0 && edit.syl[k - 1].mot === sy.mot; return `<div class="me-bloc ${sy.accent === 2 ? 'fort' : ''}" data-k="${k}" style="left:${(x.s / 32) * 100}%;width:${(Math.min(x.d, 32 - x.s) / 32) * 100}%;top:${(haut - x.m) * RH + 2}px;height:${RH - 4}px"><b>${esc((suite ? '-' : '') + sy.txt)}</b><i class="me-bord"></i></div>`; }).join('');
      z.innerHTML = h;
    }
    function garderEdit() { if (!edit) return; const L = lignes[edit.i]; L.perso = { txt: txtDe(L), syl: edit.v.map((x, j) => { const nx = edit.v[j + 1] ? edit.v[j + 1].s : 32; return { s: x.s, d: Math.max(1, Math.min(x.d, 32 - x.s)), m: x.m, ...(x.d > nx - x.s ? {} : {}) }; }) }; L.moi = true; sauver(); }
    function fermerEditeur() { if (!edit) return; arreter(); garderEdit(); edit = null; const fen = document.querySelector('.mo-edit'); if (fen) fen.hidden = true; document.body.classList.remove('me-ouvert'); rendre(); }
    function brancherEditeur(fen) {
      let t = null;
      fen.addEventListener('click', async (e) => {
        const a = e.target.closest('[data-me]')?.dataset.me; if (!a || !edit) return;
        if (a === 'fermer') fermerEditeur();
        if (a === 'annuler') { const p = edit.hist.pop(); if (p) { edit.v = p; dessinerEditeur(); garderEdit(); } }
        if (a === 'flip') { const L = lignes[edit.i]; delete L.perso; sauver(); const i = edit.i; edit = null; ouvrirEditeur(i); toast('La version de FLIP est revenue.'); }
        if (a === 'jouer') { const b = e.target.closest('[data-me]'); if (lecture) { arreter(); b.textContent = '▶ En boucle'; return; } garderEdit(); await chanter(Array(16).fill(edit.i), null, false); b.textContent = '■ Arrêter'; teteEdit(); }
      });
      fen.addEventListener('pointerdown', (e) => {
        const bl = e.target.closest('.me-bloc'); if (!bl || !edit) return; const z = fen.querySelector('.me-zone'); const k = +bl.dataset.k; const r0 = bl.getBoundingClientRect();
        t = { k, x0: e.clientX, y0: e.clientY, w: z.clientWidth / 32, bord: e.clientX > r0.right - 16, debut: edit.v.map((x) => ({ ...x })), bouge: false };
        bl.setPointerCapture?.(e.pointerId); bl.classList.add('pris'); e.preventDefault();
      });
      fen.addEventListener('pointermove', (e) => {
        if (!t || !edit) return; const dx = Math.round((e.clientX - t.x0) / t.w); const dy = Math.round((t.y0 - e.clientY) / edit.RH); if (!dx && !dy && !t.bouge) return; t.bouge = true;
        const x = t.debut[t.k]; const n = t.bord ? { s: x.s, d: Math.max(1, Math.min(32 - x.s, x.d + dx)), m: x.m } : { s: Math.max(0, Math.min(31, x.s + dx)), d: x.d, m: Math.max(edit.bas, Math.min(edit.haut, x.m + dy)) };
        const v = pousser(t.debut, t.k, n); if (t.bord) { for (let j = t.k + 1; j < v.length; j++) { const min = j === t.k + 1 ? Math.min(31, v[t.k].s + v[t.k].d) : v[j - 1].s + 1; if (v[j].s < min) v[j].s = Math.min(31 - (v.length - 1 - j), min); } }
        edit.v = v; fen.querySelectorAll('.me-bloc').forEach((b) => { const y = v[+b.dataset.k]; b.style.left = `${(y.s / 32) * 100}%`; b.style.width = `${(Math.min(y.d, 32 - y.s) / 32) * 100}%`; b.style.top = `${(edit.haut - y.m) * edit.RH + 2}px`; });
      });
      const fin = () => { if (!t || !edit) return; const T = t; t = null; fen.querySelectorAll('.me-bloc.pris').forEach((b) => b.classList.remove('pris')); if (!T.bouge) return; edit.hist.push(T.debut); if (edit.hist.length > 40) edit.hist.shift(); edit.v = edit.v.map((x, j) => { const nx = edit.v[j + 1] ? edit.v[j + 1].s : 32; return { ...x, d: Math.max(1, Math.min(x.d, nx - x.s, 32 - x.s)) }; }); garderEdit(); dessinerEditeur(); if (lecture) { arreter(); chanter(Array(16).fill(edit.i), null, false).then(teteEdit); } };
      fen.addEventListener('pointerup', fin); fen.addEventListener('pointercancel', fin);
      fen.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerEditeur(); });
    }
    function teteEdit() { const c = audio(); const tete = document.querySelector('.mo-edit .me-tete'); const pas = () => { if (!edit || !lecture?.frise) { if (tete) tete.style.opacity = 0; return; } const now = c.currentTime; const F = lecture.frise.find((f) => now >= f.debut && now < f.fin); if (tete) { tete.style.opacity = F ? 1 : 0; if (F) tete.style.left = `${((now - F.debut) / (F.fin - F.debut)) * 100}%`; } requestAnimationFrame(pas); }; requestAnimationFrame(pas); }
    // Glisser une syllabe : de côté = son moment ; le bord droit = sa durée (une note tenue) ; vers le haut ou le bas = sa note.
    // La première retouche fait de la ligne « ta version » : la voix-guide la chante telle quelle.
    let tir = null;
    // Range les syllabes après une retouche : elles gardent leur ordre ; celle qu'on bouge pousse ses voisines au lieu de bloquer.
    function pousser(base, k, n) {
      const v = base.map((x) => ({ ...x })); v[k] = { ...n };
      for (let j = k + 1; j < v.length; j++) { const min = v[j - 1].s + 1; if (v[j].s < min) v[j].s = min; }
      for (let j = k - 1; j >= 0; j--) { const max = v[j + 1].s - 1; if (v[j].s > max) v[j].s = max; }
      const decal = Math.min(0, v[0].s); const trop = Math.max(0, v[v.length - 1].s - 31); v.forEach((x) => { x.s = x.s - decal - trop; });
      v.forEach((x, j) => { const nx = v[j + 1] ? v[j + 1].s : 32; if (j !== k) x.d = Math.max(1, Math.min(x.d, nx - x.s)); else x.d = Math.max(1, Math.min(x.d, 32 - x.s)); });
      return v;
    }
    el.addEventListener('pointerdown', (e) => {
      const sp0 = e.target.closest('.mo-piste .pl-piste'); if (sp0 && sp0.clientWidth < 560) { const a = sp0.closest('.mo-l'); if (a) { e.preventDefault(); ouvrirEditeur(+a.dataset.i); } return; }
      const sp = e.target.closest('.pl-syl.tire'); if (!sp) return; const piste = sp.closest('.pl-piste'); if (!piste) return;
      const i = +sp.dataset.i; const k = +sp.dataset.k; const L = lignes[i]; if (!L || L.pause) return;
      const { sl, syl, pl, notes } = analyse(txtDe(L), i); const base = syl.map((_, j) => { const kk = pl.pos[j]; return kk < 0 ? null : { s: sl[kk].s, d: sl[kk].d, m: notes[j] }; });
      if (base.some((x) => !x)) return;
      const r0 = sp.getBoundingClientRect(); const mode = e.clientX > r0.right - 12 ? 'fin' : e.clientX < r0.left + 10 && r0.width > 24 ? 'debut' : 'tout';
      tir = { sp, piste, i, k, base, x0: e.clientX, y0: e.clientY, w: piste.clientWidth / 32, mode, bouge: false };
      sp.setPointerCapture?.(e.pointerId); e.preventDefault();
    });
    el.addEventListener('pointermove', (e) => {
      if (!tir) return; const dx = Math.round((e.clientX - tir.x0) / tir.w); const dy = Math.round((tir.y0 - e.clientY) / 10); if (!dx && !dy && !tir.bouge) return; tir.bouge = true;
      const x = tir.base[tir.k]; let n;
      if (tir.mode === 'fin') n = { s: x.s, d: Math.max(1, Math.min(32 - x.s, x.d + dx)), m: x.m };
      else if (tir.mode === 'debut') { const s2 = Math.max(0, Math.min(x.s + x.d - 1, x.s + dx)); n = { s: s2, d: x.s + x.d - s2, m: x.m }; }
      else n = { s: Math.max(0, Math.min(31, x.s + dx)), d: x.d, m: x.m + dy };
      const v = pousser(tir.base, tir.k, n); if (tir.mode === 'fin') { for (let j = tir.k + 1; j < v.length; j++) { const min = j === tir.k + 1 ? Math.min(31, v[tir.k].s + v[tir.k].d) : v[j - 1].s + 1; if (v[j].s < min) v[j].s = Math.min(31 - (v.length - 1 - j), min); } }
      tir.v = v;
      tir.piste.querySelectorAll('.pl-syl').forEach((sp) => { const y = v[+sp.dataset.k]; if (!y) return; sp.style.left = `${(y.s / 32) * 100}%`; sp.style.width = `${(Math.min(y.d, 32 - y.s) / 32) * 100}%`; });
      tir.sp.querySelector('small').textContent = nomNote(v[tir.k].m); tir.sp.classList.add('tire-en-cours');
    });
    const finTir = () => {
      if (!tir) return; const T = tir; tir = null; if (!T.bouge || !T.v) return;
      const syl = T.v.map((x, j) => { const nx = T.v[j + 1] ? T.v[j + 1].s : 32; return { s: x.s, d: Math.max(1, Math.min(x.d, nx - x.s, 32 - x.s)), m: x.m }; });
      const L = lignes[T.i]; L.perso = { txt: txtDe(L), syl }; L.moi = true; sauver(); rendre();
    };
    el.addEventListener('pointerup', finTir); el.addEventListener('pointercancel', () => { tir = null; rendre(); });
    el.addEventListener('click', async (e) => {
      const th = e.target.closest('[data-theme]');
      if (th) { const k = th.dataset.theme; st.themes = st.themes.includes(k) ? st.themes.filter((x) => x !== k) : [...st.themes, k]; st.theme = st.themes[0] || ''; el.querySelectorAll('[data-theme]').forEach((x) => { const on = st.themes.includes(x.dataset.theme); x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); x.textContent = `${on ? '✓ ' : ''}${THEMES[x.dataset.theme].nom}`; }); sauver(); reecrire(); return; }
      const rp = e.target.closest('[data-rp-t],[data-rp-note],[data-rp-acc]');
      if (rp) { const c = audio(); try { await c.resume(); } catch { /* */ } prechargerSons(['piano']);
        if (rp.dataset.rpT) { const mm = +rp.dataset.rpT; notePiano(mm, { dur: 1.4, vel: 0.7 }); rp.classList.add('frappe'); setTimeout(() => rp.classList.remove('frappe'), 180); }
        if (rp.dataset.rpNote) notePiano(60 + +rp.dataset.rpNote, { dur: 1.2, vel: 0.6 });
        if (rp.dataset.rpAcc) { const [r0, q0] = rp.dataset.rpAcc.split(':'); (IV[q0] || IV.M).forEach((v, k) => notePiano(48 + +r0 + v + (k ? 12 : 0), { dur: 1.8, vel: 0.5 })); notePiano(36 + +r0, { dur: 1.8, vel: 0.5 }); }
        return; }
      const b = e.target.closest('[data-m]'); const m = b?.dataset.m; if (!m || b.tagName === 'SELECT' || b.tagName === 'INPUT') return;
      if (m === 'generer' && !st.themes.length && !String(st.cles || '').trim()) { toast('Choisis au moins un thème, ou écris tes mots-clés (dans les réglages).'); const rg = q('.mo-reg'); if (rg) { rg.open = true; rg.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
      if (m === 'generer') { arreter(); await generer(); if (b.dataset.fermer) { const r = q('.mo-reg'); if (r) r.open = false; q('.mo-a-qui')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
      if (m === 'caler') { await caler(false); return; }
      if (m === 'texte') { ouvrirTexte(); return; }
      if (m === 'menreg') { if (b.textContent.startsWith('■')) { arreter(); return; } micLive = true; store.set('motsMicLive', true); const c = q('[data-m=miclive]'); if (c) c.checked = true;
        if (!(await ouvrirMic())) { toast('Le micro n’est pas ouvert : autorise-le, puis réessaie.'); return; }
        if (!lignes.length) await generer(); const ch = q('.mo-gestes [data-m=chanter]'); const j = quellesJouer(); await chanter(j.quelles, ch, j.intro); el.querySelectorAll('[data-m=menreg]').forEach((x) => { x.textContent = '■ Arrêter'; }); return; }
      if (m === 'reecoute') { if (!derniere) return; arreter(); const d = derniere; await chanter(d.quelles, q('.mo-gestes [data-m=chanter]'), d.avecIntro, d); return; }
      if (m === 'ouvrir-reg') { const r = q('.mo-reg'); if (r) { r.open = true; r.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
      if (m === 'ranger') { rangerAilleurs(); return; }
      if (m === 'garder-ici') { avantRangement = false; if (parChanson[cle]) delete parChanson[cle].avant; sauver(); rendreRanger(); return; }
      if (m === 'autre') { arreter(); await generer(+b.dataset.i); return; }
      if (m === 'chanter') { if (b.textContent.startsWith('■')) { arreter(); return; } if (!lignes.length) await generer(); const j = quellesJouer(); chanter(j.quelles, b, j.intro); return; }
      if (m === 'stop') { arreter(); return; }
      if (m === 'guide-bascule') { regGuide(!guideOn()); return; }
      if (m === 'micdirect') { micLive = !micLive; store.set('motsMicLive', micLive); if (micLive) { if (await ouvrirMic()) toast('🎤 Ta voix s’affiche sur la mélodie. Avec des écouteurs, c’est plus juste (le micro n’entend que toi).'); } else if (micOuvert) { stopMic(); micOuvert = false; } cleBarre = ''; return; }
      if (m === 'taire') { arreter(); const L = lignes[+b.dataset.i]; lignes[+b.dataset.i] = { txt: '', garde: true, pause: true, avant: L.txt || '' }; sauver(); rendre(); return; }
      if (m === 'parler') { arreter(); const L = lignes[+b.dataset.i]; lignes[+b.dataset.i] = { txt: L.avant || '', garde: false, moi: !!L.avant }; sauver(); rendre(); return; }
      if (m === 'pause') { arreter(); lignes.splice(+b.dataset.i, 0, { txt: '', garde: true, pause: true }); sauver(); rendre(); toast('Deux mesures de musique seule ajoutées : la ligne et ses mots descendent d’une place.'); return; }
      if (m === 'choeur') { const L = lignes[+b.dataset.i]; L.choeur = !L.choeur; b.classList.toggle('on', L.choeur); b.setAttribute('aria-pressed', L.choeur); sauver(); toast(L.choeur ? 'Les chœurs chanteront cette ligne.' : 'Plus de chœurs sur cette ligne.'); return; }
      if (m === 'boucle') { const i = +b.dataset.i; const jouait = !!lecture; arreter(); if (boucleSel.has(i)) boucleSel.delete(i); else boucleSel.add(i); majBoucle(); if (jouait && boucleSel.size) { const j = quellesJouer(); chanter(j.quelles, q('.mo-gestes [data-m=chanter]'), false); } return; }
      if (m === 'version-oui') { if (versions) { versions.forEach(({ i, cap }) => { if (lignes[i] && txtDe(lignes[i]) === cap.txt) { lignes[i].perso = cap; lignes[i].moi = true; } }); toast(`Gardé : ta version de ${versions.length} ligne${versions.length > 1 ? 's' : ''}. Tu peux encore glisser chaque syllabe.`); } versions = null; q('.mo-version').hidden = true; sauver(); rendre(); return; }
      if (m === 'version-non') { versions = null; q('.mo-version').hidden = true; return; }
      if (m === 'perso-off') { const L = lignes[+b.dataset.i]; if (L) { delete L.perso; sauver(); rendre(); toast('Retour à la version de FLIP pour cette ligne.'); } return; }
      if (m === 'impro') { arreter(); if (lignes.filter((L) => !L.pause).length < 4) while (lignes.filter((L) => !L.pause).length < 4) lignes.push({ txt: '', garde: frue, sec: lignes[lignes.length - 1]?.sec || ecrite?.data?.sections?.[0]?.id }); sauver(); rendre(); const tous = lignes.map((_, j) => j).filter((j) => !lignes[j].pause); const qs = [...tous, ...tous, ...tous, ...tous]; await chanter(qs, q('.mo-gestes [data-m=chanter]'), true); improMode = true; return; }
      if (m === 'ajuster') { ouvrirEditeur(+b.dataset.i); return; }
      if (m === 'repere') { repereOuvert = !repereOuvert; if (!repereOuvert) sonBourdon(false); rendreRepere(); return; }
      if (m === 'rp-maison') { sonBourdon(!bourdon); rendreRepere(); return; }
      if (m === 'dici') { const i = +b.dataset.i; arreter(); const qs = lignes.map((_, j) => j).filter((j) => j >= i && (lignes[j].txt || lignes[j].pause)); if (!qs.length) return; await chanter(qs, q('.mo-gestes [data-m=chanter]'), false); return; }
      if (m === 'prise-effacer') { arreter(); derniere = null; el.querySelectorAll('[data-m=reecoute]').forEach((x) => { x.hidden = true; }); versions = null; const v = q('.mo-version'); if (v) v.hidden = true; toast('Ta prise est effacée. Tu peux recommencer.'); return; }
      if (m === 'tout-effacer') { if (!confirm(`Tout recommencer pour « ${nomDeCle(cle)} » ?\n\nLes lignes de cette chanson sont effacées (4 lignes vides pour repartir), ta prise aussi.`)) return; arreter(); derniere = null; el.querySelectorAll('[data-m=reecoute]').forEach((x) => { x.hidden = true; }); boucleSel.clear(); lignes = [0, 1, 2, 3].map(() => ({ txt: '', garde: false })); feuille = null; sauver(); rendre(); majBoucle(); toast('C’est reparti : 4 lignes vides. Écris, ou « ✨ D’autres lignes ».'); q('.mo-txt')?.focus(); return; }
      if (m === 'boucle-vider') { arreter(); boucleSel.clear(); majBoucle(); return; }
      if (m === 'haut' || m === 'bas') { const i = +b.dataset.i; const j = m === 'haut' ? i - 1 : i + 1; if (j < 0 || j >= lignes.length) return; arreter(); [lignes[i], lignes[j]] = [lignes[j], lignes[i]]; sauver(); rendre(); el.querySelector(`[data-m=${m}][data-i="${j}"]`)?.focus(); return; }
      if (m === 'ins-avant' || m === 'ins-apres') { arreter(); const j = +b.dataset.i + (m === 'ins-apres' ? 1 : 0); lignes.splice(j, 0, { txt: '', garde: false, moi: true }); sauver(); rendre(); const t = el.querySelector(`.mo-txt[data-i="${j}"]`); t?.focus(); t?.scrollIntoView({ block: 'center' }); return; }
      if (m === 'enlever') { arreter(); lignes.splice(+b.dataset.i, 1); sauver(); rendre(); return; }
      if (m === 'ajout') { arreter(); lignes.push({ txt: '', garde: frue }); sauver(); rendre(); const t = el.querySelector(`.mo-txt[data-i="${lignes.length - 1}"]`); t?.focus(); t?.scrollIntoView({ block: 'center' }); return; }
      if (m === 'ecouter-princ' && principal) { const c = audio(); try { await c.resume(); } catch { /* iOS */ } const iv = IV[principal.q] || IV.M; iv.forEach((v, k) => notePiano(57 + ((principal.r + v - 9 + 12) % 12) + (v >= 12 ? 12 : 0), { when: c.currentTime + 0.05 + k * 0.02, dur: 1.6, vel: 0.6 })); notePiano(36 + principal.r, { when: c.currentTime + 0.05, dur: 1.6, vel: 0.55 }); return; }
      if (m === 'une') { if (b.textContent.startsWith('■')) { arreter(); return; } await chanter([+b.dataset.i, +b.dataset.i], null); b.textContent = '■'; return; }
      const texte = lignes.filter((x) => !x.pause).map((x) => x.txt).filter(Boolean).join('\n');
      if (m === 'placer') { if (!texte) return; store.set('placerArrivee', { texte, chanson: nomDeCle(cle) }); location.hash = '#/placer'; return; }
      if (m === 'copier') { try { await navigator.clipboard.writeText(texte); toast('Copié.'); } catch { toast('Copie impossible ici : sélectionne le texte à la main.'); } return; }
      if (m === 'journal') { if (!texte) return; try { await saveEntry({ type: 'texte', title: lignes[0].txt.slice(0, 80), body: texte, data: { journal: true, date: new Date().toISOString().slice(0, 10), invite: `Mots sur la grille · ${st.themes.map((k) => THEMES[k]?.nom).filter(Boolean).join(', ')}`, stage: 0 } }); toast('Dans le journal.'); } catch (err) { toast(err.message); } }
    });
    el.addEventListener('pointerdown', (e) => { if (e.target.closest('.mo-lb-stop') && lecture) { e.preventDefault(); arreter(); } });
    el.addEventListener('change', async (e) => {
      const k = e.target.dataset.m;
      if (e.target.dataset.m === 'guide') { regGuide(e.target.checked); return; }
      if (e.target.dataset.m === 'place-l') {
        const i = +e.target.dataset.i; const v = e.target.value; const suite = q(`[data-place-suite="${i}"]`)?.checked; arreter();
        const touchees = []; for (let j = i; j < (suite ? lignes.length : i + 1); j++) { const L = lignes[j]; if (!L || L.pause) continue; if (v) L.place = v; else delete L.place; touchees.push(j); }
        sauver(); const gardees = touchees.filter((j) => lignes[j].txt);
        for (const j of touchees) if (!lignes[j].txt) await generer(j); // de nouvelles lignes, à la bonne longueur
        rendre(); const nom = v ? (PLACEMENTS.find((p) => p.id === v)?.nom || 'Comme la chanson') : 'le rythme des réglages';
        toast(`${touchees.length > 1 ? `${touchees.length} lignes` : 'Cette ligne'} : ${nom}.${gardees.length ? ` ${gardees.length} ligne${gardees.length > 1 ? 's déjà écrites gardent' : ' déjà écrite garde'} leur texte, posé sur ce rythme (✏️ Ajuster, ou « ↻ Une autre »).` : ''}`); return;
      }
      if (e.target.dataset.m === 'miclive') { micLive = e.target.checked; store.set('motsMicLive', micLive); if (micLive) ouvrirMic(); else if (micOuvert) { stopMic(); micOuvert = false; } return; }
      if (e.target.dataset.garde != null) { lignes[+e.target.dataset.garde].garde = e.target.checked; e.target.closest('.mo-l').classList.toggle('garde', e.target.checked); sauver(); return; }
      if (k === 'dest') { const i = q('[data-m=destnom]'); if (i) { i.hidden = e.target.value !== '__nom'; if (!i.hidden) i.focus(); } return; }
      if (!k || e.target.tagName !== 'SELECT') return;
      st[k] = k === 'n' ? +e.target.value : e.target.value; if (k === 'n') st.cale = false;
      if (k === 'source' && st.source.startsWith('frog:')) { const n = st.source.slice(5); st.source = 'oreille'; store.set('motsReglages', st); toast(`L’oreille écoute « ${n} » : ses accords et son tempo, puis on revient ici.`); location.hash = `#/oreille?piece=${encodeURIComponent(n)}&vers=mots`; return; }
      if (k === 'source') { q('.mo-main').hidden = st.source !== 'main'; changerDeChanson(); majSous(); chargerPiece().then(async () => { rendre(); await remplirSiVide(); }); }
      sauver(); arreter(); rendre();
      if (['schema', 'pers', 'n'].includes(k)) reecrire();
    });
    el.addEventListener('input', (e) => {
      if (e.target.dataset.m === 'cles') { st.cles = e.target.value; sauver(); reecrire(1400); return; }
      if (e.target.dataset.m === 'debut') { st.debut = Math.max(1, Math.min(64, +e.target.value || 1)); sauver(); arreter(); rendre(); return; }
      if (e.target.dataset.m === 'main') { st.main = e.target.value; sauver(); rendre(); return; }
      if (e.target.classList.contains('mo-txt')) { const L = lignes[+e.target.dataset.i]; L.txt = e.target.value; L.moi = true; sauver(); }
    });
    // Glisser une ligne par sa poignée ⠿ pour la déplacer.
    let glisse = -1;
    el.addEventListener('dragstart', (e) => { const h = e.target.closest?.('[data-glisse]'); if (!h) return; glisse = +h.dataset.glisse; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(glisse)); h.closest('.mo-l').classList.add('glisse'); });
    el.addEventListener('dragover', (e) => { if (glisse < 0) return; const a = e.target.closest('.mo-l'); if (!a) return; e.preventDefault(); el.querySelectorAll('.mo-l.vise').forEach((x) => x.classList.remove('vise')); a.classList.add('vise'); });
    el.addEventListener('drop', (e) => { if (glisse < 0) return; const a = e.target.closest('.mo-l'); e.preventDefault(); if (a) { const j = +a.dataset.i; const [L] = lignes.splice(glisse, 1); lignes.splice(j, 0, L); sauver(); } glisse = -1; arreter(); rendre(); });
    el.addEventListener('dragend', () => { glisse = -1; el.querySelectorAll('.mo-l.vise, .mo-l.glisse').forEach((x) => x.classList.remove('vise', 'glisse')); });
    // Une ligne = une ligne : Entrée valide la retouche au lieu de couper la ligne.
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.classList?.contains('mo-txt')) { e.preventDefault(); e.target.blur(); } });
    // Après une retouche à la main : on recalcule la ligne quand on quitte le champ (pour ne pas perdre le curseur).
    el.addEventListener('focusout', (e) => { if (e.target.classList?.contains('mo-txt')) setTimeout(rendre, 0); }); // après : le nouveau curseur est déjà posé, et rendre() le garde
    loadLexique().then(async () => { if (aRefaire) await generer(); else rendre(); }); rendre();
    setTimeout(() => prechargerSons(['voix', 'piano']), 400);
    recevoir(); const offEsp = onEspace((t) => { if (t === 'entries') recevoir(); });
    majSous(); chargerPiece().then(async () => { rendre(); await remplirSiVide(); if (texteDemande || hp0.get('texte')) ouvrirTexte(); });
    // Le bandeau « lié à » : on sait d'où vient le texte, et on y retourne d'un geste.
    function majLie() {
      const b = q('.mo-lie'); if (!b) return; b.hidden = !ecrite; if (!ecrite) return;
      const impro = hp0.get('impro'); const chante = hp0.get('chanter');
      b.innerHTML = `🔗 <span><b>« ${esc(ecrite.title || 'Sans titre')} »</b> : le même texte que dans Écrire. Ce que tu changes ici y retourne.</span>${impro ? '<button class="btn primary" data-m="impro">🎙 Lancer l’impro : la toune tourne, tu tapes ce qui vient</button>' : ''}${chante ? '<button class="btn primary" data-m="menreg">● M’enregistrer</button>' : ''}<a href="#/paroles/${esc(ecrite.id)}">← Retour au texte</a>`;
    }
    majLie();
    if (ecriteId && !ecrite) { const offL = onEspace((t) => { if (t !== 'entries' || ecrite) return; ecrite = songs.list().find((x) => x.id === ecriteId) || null; if (ecrite) { depuisEcrite(); rendre(); majLie(); offL?.(); } }); }
    // Espace : ▶ Écouter / ■ Arrêter, sauf quand on écrit une ligne ou qu'un bouton a le focus.
    const espaceJoue = (e) => { if (e.key !== ' ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !el.isConnected || e.target.closest?.('input, textarea, select, button, a, [contenteditable="true"], .ch-fond, .mo-edit')) return; e.preventDefault(); el.querySelector('.mo-gestes [data-m=chanter]')?.click(); };
    addEventListener('keydown', espaceJoue);
    return () => { removeEventListener('keydown', espaceJoue); sonBourdon(false); cancelAnimationFrame(repRaf); document.body.classList.remove('mo-rep'); if (edit) fermerEditeur(); document.querySelector('.mo-edit')?.remove(); arreter(); offPitch?.(); if (micOuvert) stopMic(); offEsp?.(); for (const [k, t] of envois) { clearTimeout(t); const f = parChanson[k]; if (f && espace.connected) saveEntry({ id: idDe(k), type: 'motsgrille', title: k, data: { cle: k, ...f } }, { force: true }).catch(() => {}); } };
  },
};
