// Quel type de voix? Un vrai test, en chantant : la même mélodie (Frère Jacques) dans 5 tonalités, de très grave à
// aiguë. Pour chacune, on l'écoute, puis on la chante seule (sans piano, pour que le micro n'entende que la voix) ; l'app
// mesure la justesse note par note, et on dit comment c'était. La tonalité où la voix est la plus à l'aise (juste ET
// confortable) indique le type de voix : c'est la tessiture qui classe une voix, pas ses notes extrêmes.
import { audio, click, startMic, onPitch, mic } from '../audio.js';
import { notePiano, prechargerSons } from '../sampler.js';
import { nameFR } from '../music.js';
import { store, toast } from '../ui.js';

// Frère Jacques, une fois chaque phrase : [degré en demi-tons depuis la tonique, durée en temps, syllabe]
const MELO = [[0, 1, 'Frè'], [2, 1, 're'], [4, 1, 'Jac'], [0, 1, 'ques'], [4, 1, 'Dor'], [5, 1, 'mez'], [7, 2, 'vous?'], [7, 0.5, 'Son'], [9, 0.5, 'nez'], [7, 0.5, 'les'], [5, 0.5, 'ma'], [4, 1, 'ti'], [0, 1, 'nes'], [0, 1, 'Ding'], [-5, 1, 'dang'], [0, 2, 'dong']];
const DEBUTS = MELO.reduce((a, n, i) => { a.push(i ? a[i - 1] + MELO[i - 1][1] : 0); return a; }, []);
const TEMPS = MELO.reduce((a, n) => a + n[1], 0);
const TONS = [[55, 'Très grave'], [58, 'Grave'], [60, 'Moyenne'], [63, 'Haute'], [67, 'Aiguë']];
const BPM = 92;
const AVIS = [['facile', 'Facile, ça sonne bien', 3], ['va', 'Ça va', 2], ['force', 'Ça force', 1], ['non', 'Impossible', 0]];
// Ce que la tonalité la plus confortable suggère (voix qui chantent à la hauteur écrite, ou une octave plus bas).
const TYPES = { 0: { 55: 'contralto', 58: 'contralto ou mezzo grave', 60: 'mezzo-soprano', 63: 'mezzo-soprano ou soprano', 67: 'soprano' }, '-1': { 55: 'basse', 58: 'basse ou baryton', 60: 'baryton', 63: 'baryton ou ténor', 67: 'ténor' } };

export default {
  id: 'typevoix',
  mount(el) {
    prechargerSons(['piano']);
    const res = store.get('typeVoix', {}); // { tonique: { avis, justesse, octave, entendu } }
    let enCours = null; let raf = 0; const minuteries = [];
    const d = 60 / BPM;

    el.innerHTML = `
      <div class="mod-head"><div><p class="eyebrow">Ma voix · Le test des tonalités</p><h1>Quel type de voix?</h1>
        <p class="muted">Tu vas chanter <b>Frère Jacques</b> dans 5 tonalités, de très grave à aiguë. Pour chacune : <b>Écouter</b>, puis <b>Chanter</b> seule (le piano se tait, pour que le micro n’entende que toi), puis dis comment c’était. Ta voix va bouger dans la mélodie, c’est voulu : on cherche la tonalité où <i>toute</i> la chanson est confortable.</p></div></div>
      <div class="tv-live" hidden role="status"><p class="tv-dit"></p><p class="tv-syl"></p><p class="tv-notes"><span class="tv-cible"></span><span class="tv-toi"></span></p><button class="btn" data-stop>Arrêter</button></div>
      <div class="tv-tons">${TONS.map(([t, nom], i) => `<section class="panel tv-ton" data-ton="${t}">
        <h2><span class="tv-n">${i + 1}</span> ${nom} <small>${nameFR(t)} · la mélodie va de ${nameFR(t - 5)} à ${nameFR(t + 9)}</small></h2>
        <div class="tv-b"><button class="btn" data-ecoute="${t}"><i>1</i> Écouter</button><button class="btn primary" data-chante="${t}"><i>2</i> Chanter</button></div>
        <p class="tv-mesure"></p>
        <p class="tv-q"><i>3</i> Comment c’était?</p>
        <div class="tv-avis" role="group" aria-label="Comment c’était?">${AVIS.map(([k, l]) => `<button class="btn" data-avis="${k}" data-t="${t}">${l}</button>`).join('')}</div>
      </section>`).join('')}</div>
      <section class="panel tv-resultat" aria-live="polite"></section>
      <p class="muted tv-note">Conseils : voix reposée, chante à volume normal (ni chuchoté ni crié), à 30 cm du micro, sans écouteurs. Commence par la tonalité qui te semble la plus naturelle, puis fais les autres. Tu peux refaire une tonalité autant de fois que tu veux.</p>`;
    const $ = (s) => el.querySelector(s);

    function majTon(t) {
      const r = res[t] || {}; const sec = el.querySelector(`.tv-ton[data-ton="${t}"]`);
      sec.querySelectorAll('[data-avis]').forEach((b) => b.classList.toggle('primary', b.dataset.avis === r.avis));
      sec.querySelector('.tv-mesure').innerHTML = r.entendu == null ? '' : r.entendu < 0.5 ? 'Le micro ne t’a pas assez entendue : rapproche-toi et recommence.' : `Justesse : <b>${Math.round(r.justesse * 100)} %</b> des notes${r.octave ? ` · chantée ${r.octave < 0 ? 'une octave plus bas' : 'une octave plus haut'}` : ''}`;
    }
    TONS.forEach(([t]) => majTon(t));

    // ---------- Écouter : le piano joue la mélodie, les syllabes s'allument ----------
    function jouer(t, avecPiano) {
      arreter(); const c = audio(); const t0 = c.currentTime + (avecPiano ? 0.15 : 0.2 + 4 * d + d);
      if (avecPiano) MELO.forEach(([deg, l], i) => notePiano(t + deg, { when: t0 + DEBUTS[i] * d, dur: l * d * 0.95, vel: 0.6 }));
      else {
        notePiano(t, { when: c.currentTime + 0.1, dur: 1.4, vel: 0.7 }); // la première note
        for (let k = 0; k < 4; k++) click(c.currentTime + 0.2 + d + k * d, k === 0); // 1, 2, 3, 4
        for (let b = 0; b < TEMPS; b++) click(t0 + b * d, false); // la pulsation, tout doucement, pendant qu'on chante
      }
      enCours = { t, t0, piano: avecPiano, frames: [] };
      $('.tv-cible').textContent = ''; $('.tv-toi').textContent = ''; $('.tv-toi').className = 'tv-toi'; $('.tv-syl').innerHTML = MELO.map((n) => `<span>${n[2]}</span>`).join(' ');
      el.querySelectorAll('.tv-ton').forEach((x) => x.classList.toggle('active', +x.dataset.ton === t));
      $('.tv-live').hidden = false; document.body.classList.add('tv-chante'); $('.tv-dit').textContent = avecPiano ? 'On écoute…' : 'Ta première note… 1, 2, 3, 4, et on chante!';
      cancelAnimationFrame(raf); raf = requestAnimationFrame(suivre);
      minuteries.push(setTimeout(() => finir(), (t0 - c.currentTime + TEMPS * d + 0.4) * 1000));
    }
    function suivre() {
      if (!enCours) return; const c = audio(); const b = (c.currentTime - enCours.t0) / d;
      const i = DEBUTS.findIndex((x, k) => b >= x && b < x + MELO[k][1]);
      $('.tv-syl').innerHTML = MELO.map((n, k) => `<span class="${k === i ? 'on' : ''}">${n[2]}</span>`).join(' ');
      if (i >= 0) {
        $('.tv-cible').textContent = `La note : ${nameFR(enCours.t + MELO[i][0])}`;
        const m = mic.current?.midi; if (!enCours.piano) { const ok = m != null && Math.abs(((m - (enCours.t + MELO[i][0])) % 12 + 18) % 12 - 6) <= 0.6; $('.tv-toi').textContent = m != null ? `Toi : ${nameFR(Math.round(m))}` : 'Toi : …'; $('.tv-toi').className = `tv-toi ${m == null ? '' : ok ? 'juste' : 'faux'}`; } else $('.tv-toi').textContent = '';
        if (b >= 0) $('.tv-dit').textContent = enCours.piano ? 'On écoute…' : 'Chante!';
      }
      raf = requestAnimationFrame(suivre);
    }
    // ---------- Chanter : on note la hauteur chantée pendant chaque note ----------
    const offPitch = onPitch((r) => { if (enCours && !enCours.piano && r) enCours.frames.push([r.t, r.midi]); });
    function finir() {
      if (!enCours) return; const e = enCours; enCours = null; cancelAnimationFrame(raf); $('.tv-live').hidden = true; document.body.classList.remove('tv-chante'); el.querySelectorAll('.tv-ton.active').forEach((x) => x.classList.remove('active'));
      if (e.piano) return;
      let ok = 0; let vus = 0; const oct = [];
      MELO.forEach(([deg, l], i) => {
        const a = e.t0 + DEBUTS[i] * d + 0.12; const b = e.t0 + (DEBUTS[i] + l) * d + 0.08;
        const f = e.frames.filter(([t]) => t >= a && t <= b).map(([, m]) => m).sort((x, y) => x - y); if (f.length < 2) return;
        const med = f[f.length >> 1]; const err = med - (e.t + deg); const k = Math.round(err / 12); vus++; oct.push(k); if (Math.abs(err - 12 * k) <= 0.6) ok++;
      });
      const mode = oct.length ? [...oct].sort((x, y) => oct.filter((v) => v === y).length - oct.filter((v) => v === x).length)[0] : 0;
      res[e.t] = { ...(res[e.t] || {}), justesse: vus ? ok / vus : 0, octave: mode, entendu: vus / MELO.length };
      store.set('typeVoix', res); majTon(e.t); conclure();
      el.querySelector(`.tv-ton[data-ton="${e.t}"] .tv-avis`).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function arreter() { enCours = null; cancelAnimationFrame(raf); minuteries.splice(0).forEach(clearTimeout); $('.tv-live').hidden = true; document.body.classList.remove('tv-chante'); el.querySelectorAll('.tv-ton.active').forEach((x) => x.classList.remove('active')); }

    // ---------- La conclusion ----------
    function conclure() {
      const faits = TONS.filter(([t]) => res[t]?.avis); const R = $('.tv-resultat');
      if (faits.length < 3) { R.innerHTML = `<h2>Ton résultat</h2><p class="muted">Chante au moins 3 tonalités et dis comment c’était pour chacune (${faits.length}/3).</p>`; return; }
      const octs = faits.map(([t]) => res[t].octave || 0); const off = octs.filter((v) => v < 0).length > octs.length / 2 ? -1 : 0;
      const score = (t) => { const r = res[t]; return AVIS.find((a) => a[0] === r.avis)[2] + (r.justesse >= 0.7 && r.entendu >= 0.5 ? 0.5 : 0) - ((r.octave || 0) !== off ? 1 : 0); };
      const notes = faits.map(([t]) => [t, score(t)]); const max = Math.max(...notes.map((x) => x[1]));
      const meilleurs = notes.filter((x) => x[1] === max).map((x) => x[0]); const t = meilleurs[Math.floor((meilleurs.length - 1) / 2)];
      const zone = notes.filter((x) => x[1] >= 2).map((x) => x[0]);
      const type = (TYPES[String(off)] || TYPES[0])[t];
      const bas = t - 5 + 12 * off; const haut = t + 9 + 12 * off;
      R.innerHTML = `<h2>Ton résultat</h2>
        <p class="tv-verdict">Ta voix est le plus à l’aise quand la mélodie va de <b>${nameFR(bas)}</b> à <b>${nameFR(haut)}</b> : ça ressemble à une voix de <b>${type}</b>.</p>
        <p>${zone.length > 1 ? `Tu es confortable dans ${zone.length} tonalités : ta zone va de ${nameFR(Math.min(...zone) - 5 + 12 * off)} à ${nameFR(Math.max(...zone) + 9 + 12 * off)}. ` : ''}${type.startsWith('contralto') && res[55]?.avis === 'facile' ? 'Le très grave est facile pour toi : c’est l’indice le plus fort d’une voix de contralto. ' : ''}${off < 0 ? 'Tu chantes une octave plus bas que le piano : une voix d’homme, ou une voix de femme très grave. ' : ''}</p>
        <p><button class="btn" data-refaire>Recommencer le test</button></p>
        <p class="muted">C’est un indice, pas un diagnostic : refais le test un autre jour, voix reposée. Une professeure de chant confirmera en écoutant aussi les changements de registre et la couleur de ta voix. Pour chanter tes chansons, choisis des tonalités où la mélodie reste dans cette zone.</p>`;
      store.set('typeVoixResultat', { type, bas, haut, at: Date.now() });
    }
    conclure();

    el.addEventListener('click', async (e) => {
      const ec = e.target.closest('[data-ecoute]'); if (ec) { jouer(+ec.dataset.ecoute, true); return; }
      const ch = e.target.closest('[data-chante]'); if (ch) {
        if (!mic.active) { try { await startMic(); } catch { /* l'aide du micro s'affiche */ } }
        if (!mic.active) { toast('Le micro n’est pas ouvert : autorise-le, puis touche Chanter de nouveau.'); return; }
        jouer(+ch.dataset.chante, false); return;
      }
      if (e.target.closest('[data-stop]')) { arreter(); return; }
      if (e.target.closest('[data-refaire]')) { Object.keys(res).forEach((k) => delete res[k]); store.set('typeVoix', {}); TONS.forEach(([t]) => majTon(t)); conclure(); el.scrollIntoView({ behavior: 'smooth' }); return; }
      const av = e.target.closest('[data-avis]'); if (av) { const t = +av.dataset.t; res[t] = { ...(res[t] || {}), avis: av.dataset.avis }; store.set('typeVoix', res); majTon(t); conclure(); }
    });
    return () => { arreter(); offPitch(); document.body.classList.remove('tv-chante'); };
  },
};
