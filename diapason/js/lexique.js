// Outils de langue pour l'écriture de chansons : syllabes chantées, rimes, synonymes.
// Rimes et syllabes : Lexique 3.83 (New & Pallier, lexique.org, CC BY-SA 4.0), chargé à la demande.
// Synonymes : myThes 2.3 (Frédéric Labbé, Dicollecte, LGPL), le dictionnaire de LibreOffice, dans l'app et hors ligne ;
// le Wiktionnaire (CC BY-SA) en renfort pour les mots qu'il ne connaît pas.

// ---------- Les mots que FLIP ne propose jamais de lui-même ----------
// Rimes et synonymes viennent de grands dictionnaires : on écarte le sexe, la vulgarité, les insultes,
// la drogue et la violence crue. (Un mot que TU tapes en mot-clé reste à toi : il n'est jamais filtré.)
const ECARTES = new RegExp('^(' + [
  'sex', 'sexy', 'sexu', 'coït', 'coit', 'orgasm', 'érotiq', 'erotiq', 'porn', 'pénis', 'penis', 'vagin', 'vulv', 'clitor', 'testicul', 'sperm', 'éjacul', 'ejacul',
  'masturb', 'maîtress', 'maitress', 'plaisir', 'amant', 'caress', 'sensuel', 'volupt', 'jouir', 'jouiss', 'charnel', 'intime', 'gémi', 'lingerie', 'strip', 'excitant', 'excité', 'violence', 'violent', 'chair$', 'sodom', 'fellat', 'prostitu', 'putain', 'pute', 'putes', 'bordel', 'baise', 'baiser?s?$', 'baisé', 'nique', 'niqu', 'couill', 'bite', 'bites', 'queue', 'queues', 'chatte', 'cul$', 'culs$', 'culott', 'fesse',
  'nichon', 'seins?$', 'téton', 'teton', 'nu$', 'nue', 'nus', 'nues', 'nudit', 'lubri', 'viol$', 'viols$', 'violé', 'violer', 'violeur', 'inceste', 'pédo', 'pedo', 'pervers', 'obscén', 'obscen', 'libid', 'désir', 'lit$',
  'merde', 'chier$', 'chie$', 'chies$', 'chiant', 'pisse', 'pisser', 'vomi', 'crotte', 'con$', 'cons$', 'conne$', 'connes$', 'connard', 'connerie', 'salope', 'salaud', 'enculé', 'encul', 'branl', 'foutre', 'fout', 'bâtard', 'batard', 'pétasse', 'garce', 'gouin', 'pédé$', 'pédés$', 'tapette', 'tafiole', 'nègre', 'negre', 'bougnoul', 'youpin',
  'drogu', 'cocaïn', 'cocain', 'héroïn', 'heroin', 'cannabis', 'shit$', 'joint$', 'seringu', 'cadavr', 'suicid', 'égorg', 'egorg', 'tortur', 'massacr', 'meurtr', 'assassin', 'imbécile', 'idiot', 'crétin', 'débile', 'abruti', 'hôpital', 'cercueil', 'tribunal', 'mari$', 'maris$',
].join('|') + ')', 'i');
export const ecarte = (w) => ECARTES.test(String(w).toLowerCase().replace(/^[ljdmtsnc]’|^[ljdmtsnc]'/, ''));

const VOWELS = 'aeiouyEO29@§51°';
let words = null; // mot → { phon, nb, parts, freq }
let byRime = null; // clé de rime → [mots], du plus fréquent au moins fréquent
let loading = null;

// Charge le lexique (140 000 mots, avec prononciation et syllabes) une seule fois, quand on en a besoin.
export function loadLexique() {
  if (!loading) {
    loading = fetch('data/lexique-fr.tsv').then((r) => r.text()).then((txt) => {
      words = new Map();
      byRime = new Map();
      let rank = 0;
      for (const line of txt.split('\n')) {
        if (!line || line[0] === '#') continue;
        const [w, phon, nb, osyl, cat] = line.split('\t');
        const info = { phon, nb: +nb, parts: osyl ? osyl.split('-') : [w], rank: rank++, cat: cat || '' };
        words.set(w, info);
        const k = rimeKey(phon);
        if (k) {
          if (!byRime.has(k)) byRime.set(k, []);
          byRime.get(k).push(w);
        }
      }
      return words;
    });
  }
  return loading;
}
// Vrai si le lexique est chargé.
export const lexiqueReady = () => !!words;
// La famille d'un mot : même racine + une terminaison courante (« rêve » → rêver, rêveur, rêverie ; « mer » → mers, pas « merci »).
const SUFF = /^(s|x|e|es|er|ers|é|ée|és|ées|ant|ante|ants|eur|euse|eurs|euses|ie|ies|age|ages|ement|eux|ure|ures|ette|eau|eaux|on|ons|oir|ion|ions|ité|eux|euse|al|ale|aux|if|ive|ier|ière|ir|ise|iste)$/;
export function famille(w, max = 6) {
  if (!words) return [];
  const k = String(w).toLowerCase().trim(); if (!k || /\s/.test(k)) return [];
  const racines = new Set([k, k.replace(/(ement|ment|euse|eur|ée|er|ir|re|é|e|s|x)$/, ''), k.replace(/(s|x)$/, '')].filter((r) => r.length >= 3));
  const out = [];
  for (const [m, i] of words) {
    if (m === k || i.rank > 12000 || /[\s-]/.test(m) || !/^(NOM|ADJ|VER)/.test(i.cat)) continue;
    for (const r of racines) if (m.startsWith(r) && SUFF.test(m.slice(r.length))) { out.push([m, i.rank]); break; }
  }
  return out.sort((x, y) => x[1] - y[1]).map((x) => x[0]).filter((m, j, l) => !l.slice(0, j).some((n) => n.replace(/[sx]$/, '') === m.replace(/[sx]$/, ''))).slice(0, max);
}

// La rime « suffisante » : la dernière voyelle prononcée et ce qui suit.
function lastVowel(phon) {
  const p = phon.replace(/°+$/, '');
  for (let i = p.length - 1; i >= 0; i--) if (VOWELS.includes(p[i])) return [p, i];
  return [p, -1];
}
// La clé de rime d’un mot : sa dernière voyelle prononcée et ce qui suit (« chanson » et « maison » partagent « ɔ̃ »).
export function rimeKey(phon) {
  const [p, i] = lastVowel(phon || '');
  return i < 0 ? '' : p.slice(i);
}

const norm = (w) => w.toLowerCase().replace(/[’']/g, "'");
// Ce que le lexique sait d’un mot (prononciation, syllabes, fréquence), ou rien s’il ne le connaît pas.
export const info = (w) => words?.get(norm(w)) || null;

// Découpage orthographique de secours pour les mots absents du lexique.
const V = 'aeiouyàâäéèêëîïôöùûüœæ';
// Découpe un mot inconnu du lexique en syllabes, à partir de l’orthographe (une solution de secours).
function guessParts(w) {
  const re = new RegExp(`[^${V}]*[${V}]+(?:[^${V}]*$)?`, 'gi');
  // « qu » et « gu » (devant e, i) : le u ne se prononce pas.
  const flat = w.replace(/qu/gi, 'k').replace(/gu(?=[eiéèêy])/gi, 'g');
  return flat.match(re) || [w];
}
// Devine si un mot finit par un e muet (qui ne compte pas en fin de vers chanté).
function guessMute(w) { return /[^aeiouyéè]e(s|nt)?$/i.test(w) && w.length > 2; }

// Syllabes d'un mot : { parts, mute } — mute = la dernière syllabe est un e muet.
// Un bout final sans voyelle (« s », « ds », « nt ») se colle au précédent : « at·tend·s » → « at·tends ».
function souder(parts) {
  const out = [];
  for (const p of parts) {
    if (out.length && !/[aeiouyàâäéèêëîïôöùûüœæ]/i.test(p)) out[out.length - 1] += p;
    else out.push(p);
  }
  return out;
}
export function wordSyll(w) {
  const i = info(w);
  if (i) { const parts = souder(i.parts); return { parts, mute: parts.length > i.nb, known: true }; }
  const parts = souder(guessParts(w));
  return { parts, mute: guessMute(w) && parts.length > 1, known: false };
}

const startsVowel = (w) => /^[aeiouyàâäéèêëîïôöùûüœæh]/i.test(w);
const TOKEN = /[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ]+(?:['’](?=[A-Za-zÀ-ÖØ-öø-ÿ]))?/g;

// Compte les syllabes chantées d'une ligne, avec la règle du e muet :
// il compte devant une consonne, s'élide devant une voyelle (ou un h), se tait en fin de ligne.
export function lineSyll(line) {
  const clean = line.replace(/\[\?|\?\]/g, ' ').replace(/_{2,}|\[\.\.\.\]|…/g, ' ');
  const toks = clean.match(TOKEN) || [];
  const out = [];
  let count = 0;
  toks.forEach((t, k) => {
    // l', j', d' : aucune syllabe. jusqu', lorsqu', aujourd' : les syllabes avant l'élision.
    if (/['’]$/.test(t)) {
      const core = t.slice(0, -1);
      const n = core.length > 1 ? guessParts(core.replace(/e$/i, '')).length : 0;
      count += n;
      out.push({ word: t, parts: [t], silent: n ? [] : [0] });
      return;
    }
    const { parts, mute, known } = wordSyll(t);
    const next = toks[k + 1];
    let silentLast = false;
    if (mute) silentLast = !next || startsVowel(next);
    const n = parts.length - (silentLast ? 1 : 0);
    count += n;
    out.push({ word: t, parts, silent: silentLast ? [parts.length - 1] : [], known });
  });
  return { count, words: out, last: toks[toks.length - 1] || '' };
}

// Rimes pour un mot : riches (2 sons communs ou plus), suffisantes, assonances.
export function rhymes(w, limit = 80) {
  const i = info(w);
  if (!i) return null;
  const key = rimeKey(i.phon);
  const [p, idx] = lastVowel(i.phon);
  const rich = idx > 0 ? p.slice(idx - 1) : null;
  const self = norm(w);
  const same = (byRime.get(key) || []).filter((x) => x !== self);
  const riches = rich ? same.filter((x) => words.get(x).phon.replace(/°+$/, '').endsWith(rich)) : [];
  const richSet = new Set(riches);
  const suff = same.filter((x) => !richSet.has(x));
  const vowel = key[0];
  const asson = [];
  for (const [k, list] of byRime) {
    if (k !== key && k[0] === vowel) for (const x of list.slice(0, 6)) if (x.length > 2) asson.push(x);
    if (asson.length > 300) break;
  }
  asson.sort((a, b) => words.get(a).rank - words.get(b).rank);
  const ok = (x) => !ecarte(x);
  return { phon: i.phon, riches: riches.filter(ok).slice(0, limit), suffisantes: suff.filter(ok).slice(0, limit), assonances: asson.filter(ok).slice(0, 40) };
}

// La rime d’une ligne de paroles : celle de son dernier mot.
export function rimeOf(line) {
  const last = lineSyll(line).last;
  const i = last && info(last);
  return i ? rimeKey(i.phon) : (last ? last.slice(-3).toLowerCase() : '');
}

// Rimes classées pour la chanson : combien de sons on partage avec le mot (plus il y en a, plus la rime sonne),
// et combien de syllabes a chaque rime (pour garder la même longueur de vers).
export function rimesClassees(w, limit = 60) {
  const i = info(w); if (!i) return null;
  const a = i.phon.replace(/°+$/, ''); const self = norm(w);
  const commun = (b) => { let n = 0; while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++; return n; };
  const liste = (byRime.get(rimeKey(i.phon)) || [])
    .filter((x) => x !== self && words.get(x).phon.replace(/°+$/, '') !== a) // pas les homophones (ver, vert, verre)
    .map((x) => ({ w: x, sons: commun(words.get(x).phon.replace(/°+$/, '')), nb: words.get(x).nb, rank: words.get(x).rank }));
  liste.sort((x, y) => y.sons - x.sons || x.rank - y.rank);
  // Une seule forme par son : « balance » suffit, pas aussi « balances » et « balancent ».
  const vus = new Set(); const uniques = liste.filter((x) => { const ph = words.get(x.w).phon.replace(/°+$/, ''); if (vus.has(ph)) return false; vus.add(ph); return true; });
  const homophones = (byRime.get(rimeKey(i.phon)) || []).filter((x) => x !== self && words.get(x).phon.replace(/°+$/, '') === a);
  return { phon: i.phon, nb: i.nb, rimes: uniques.filter((x) => !ecarte(x.w)).slice(0, limit), homophones: homophones.filter((x) => !ecarte(x)).slice(0, 8) };
}

// Synonymes, par sens : d'abord le dictionnaire de l'app (hors ligne), sinon le Wiktionnaire.
const NATURE = { n: 'nom', v: 'verbe', a: 'adjectif', adv: 'adverbe', '': '' };
let thes = null;
const chargerThes = () => (thes ||= fetch('data/synonymes-fr.tsv').then((r) => r.text()).then((t) => {
  const m = new Map(); for (const l of t.split('\n')) { if (!l || l[0] === '#') continue; const [w, s] = l.split('\t'); m.set(w, s); } return m;
}).catch(() => new Map()));
// Les synonymes d’un mot, groupés par sens et par nature (nom, verbe…), tirés du dictionnaire myThes gardé dans l’app.
export async function synonymesParSens(w) {
  const m = await chargerThes(); const k = norm(w);
  let brut = m.get(k) || m.get(k.replace(/s$/, '')) || m.get(k.replace(/es$/, 'e')) || m.get(k.replace(/x$/, ''));
  if (brut) return { source: 'dico', sens: brut.split(';').map((x) => { const [n, l] = x.split(':'); const rang = (m) => words?.get(norm(m))?.rank ?? 1e6; return { nature: NATURE[n] ?? '', mots: l.split('|').filter((m) => !ecarte(m)).sort((x, y) => rang(x) - rang(y)) }; }).filter((x) => x.mots.length) };
  const wik = await synonyms(w);
  const w2 = (wik || []).filter((m) => !ecarte(m));
  return wik == null ? null : { source: 'wiktionnaire', sens: w2.length ? [{ nature: '', mots: w2 }] : [] };
}

// Synonymes : section « Synonymes » du Wiktionnaire (et quasi-synonymes).
const synCache = new Map();
// Les synonymes d’un mot cherchés dans le Wiktionnaire (en ligne), en dernier recours.
export async function synonyms(w) {
  const key = norm(w);
  if (synCache.has(key)) return synCache.get(key);
  const url = `https://fr.wiktionary.org/w/api.php?action=parse&page=${encodeURIComponent(key)}&prop=wikitext&format=json&origin=*&redirects=1`;
  const p = fetch(url).then((r) => r.json()).then((d) => {
    const txt = d?.parse?.wikitext?.['*'] || '';
    const fr = `\n${txt}`.split(/\n== *\{\{langue\|/).find((s) => s.startsWith('fr}}')) || '';
    const out = new Set();
    const re = /\{\{S\|(synonymes|quasi-synonymes)[^}]*\}\}([\s\S]*?)(?=\n=|\n\{\{S\||$)/g;
    let m;
    while ((m = re.exec(fr))) {
      for (const l of m[2].matchAll(/\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g)) {
        const s = l[1].trim();
        if (s && s.toLowerCase() !== key && !s.includes(':')) out.add(s);
      }
    }
    return [...out].slice(0, 40);
  }).catch(() => null);
  synCache.set(key, p);
  return p;
}
