// Mon corps : trois gestes, trois effets. Ouvrir les bras ouvre l'espace ; lever une main appelle un chœur ; lever l'autre arrête le temps.
// La source, au choix : une musique qui joue déjà, sa voix (ou un instrument au micro), ou un fichier.
import { store, toast } from '../ui.js';
import { moteur, EFFETS } from '../corps/moteur.js';
import { regard, kinectLa, preparer } from '../corps/regard.js';
import { scene } from '../corps/scene.js';

const GESTES = { gauche: 'Lève la main gauche', bras: 'Ouvre les bras', droite: 'Lève la main droite' };
const LIENS = { bras: 'espace', droite: 'choeur', gauche: 'temps' };
const PICTO = { // des silhouettes pleines, dans la même pose que l'écran-miroir
  bras: '<path d="M4 25c9-4 15-5 22-5h12c7 0 13 1 22 5l-1 4c-8-2-14-3-18-3v30H23V26c-4 0-10 1-18 3z"/>',
  droite: '<path d="M23 26c0-4 3-6 7-6h7l12-17 4 2-11 22v29H23z"/>',
  gauche: '<path d="M41 26c0-4-3-6-7-6h-7L15 3l-4 2 11 22v29h19z"/>',
};
const picto = (g) => `<svg viewBox="0 0 64 60" aria-hidden="true"><circle cx="32" cy="10" r="7.5"/>${PICTO[g]}</svg>`;

export default {
  id: 'corps',
  mount(host) {
    const w = document.createElement('div'); w.className = 'mc'; w.innerHTML = `
      <canvas class="mc-cv" aria-hidden="true"></canvas>
      <section class="mc-porte"><h1>Ton corps est l’instrument</h1>
        <p class="mc-sous">Une musique joue. Tes gestes la transforment.</p>
        <button class="mc-go" type="button" data-mc="partir">Commencer</button>
        <p class="mc-note">Avec la caméra de l’ordinateur. L’image reste ici : rien n’est gardé ni envoyé.</p>
        <p class="mc-autres"><button type="button" data-mc="kinect">Avec la Kinect</button><button type="button" data-mc="demo">Voir la démo</button></p>
      </section>
      <div class="mc-jeu" hidden>
        <div class="mc-haut"><div class="mc-src" role="group" aria-label="Ce que tu transformes"><button type="button" data-src="musique" aria-pressed="true">La musique</button><button type="button" data-src="voix" aria-pressed="false">Ma voix ou mon instrument</button><button type="button" data-src="fichier" aria-pressed="false">Ma chanson</button></div>
          <button class="mc-stop" type="button" data-mc="arreter">■ Arrêter</button></div>
        <p class="mc-dit" role="status"></p>
        <div class="mc-bas">${['gauche', 'bras', 'droite'].map((g) => `<button type="button" class="mc-carte" data-geste="${g}">${picto(g)}<span><small>${GESTES[g]}</small><b></b></span><i aria-hidden="true"></i></button>`).join('')}</div>
        <p class="mc-pied"><button type="button" data-mc="echanger">Échanger mes mains</button><span>Touche une carte pour changer son effet</span><button type="button" data-mc="plein">Plein écran</button></p>
      </div>
      <div class="mc-ecouteurs" role="dialog" aria-modal="true" aria-labelledby="mc-ec" hidden><h2 id="mc-ec">Mets tes écouteurs</h2><p>Sinon, le son des haut-parleurs revient dans le micro et peut siffler. Avec un fil, c’est encore plus vif.</p><button class="mc-go" type="button" data-ec="1">Ils sont sur mes oreilles</button><button type="button" class="mc-sans" data-ec="0">Je n’en ai pas : son plus doux, effets seulement</button><button type="button" class="mc-sans" data-ec="non">Annuler</button><p class="mc-note">Le micro s’ouvre quand tu choisis. Cette page n’enregistre pas ta voix et ne l’envoie nulle part.</p></div>
      <input type="file" accept="audio/*" hidden aria-label="Choisir une chanson">`;
    document.body.append(w); const $ = (s) => w.querySelector(s), $$ = (s) => [...w.querySelectorAll(s)];
    host.innerHTML = '<div class="mod-head"><h1>Mon corps</h1></div>';
    const garde = store.get('corps-liens', null), valide = garde && ['bras', 'droite', 'gauche'].every((g) => EFFETS[garde[g]]) && new Set(Object.values(garde)).size === 3; const liens = valide ? { bras: garde.bras, droite: garde.droite, gauche: garde.gauche } : { ...LIENS };
    let im = null; try { im = scene($('.mc-cv')); } catch (e) { console.warn(e); }
    let son = null, oeil = null, mort = false, vie = 0, raf = 0, g = { bras: 0, droite: 0, gauche: 0, vu: false, mains: null, levee: {} }, v = {}, forces = {}, partie = false, mode = '', annonce = 0, etape = 0, tenu = 0, absent = 0, sensVu = 0;
    const cartes = Object.fromEntries($$('.mc-carte').map((b) => [b.dataset.geste, b]));
    const nommer = () => { for (const k in cartes) { const e = EFFETS[liens[k]]; cartes[k].style.setProperty('--c', e.c); cartes[k].querySelector('b').textContent = e.court; cartes[k].setAttribute('aria-label', `${GESTES[k]} : ${e.court}. Toucher pour changer l’effet.`); } };
    let mot = ''; const dire = (t, fort) => { if (t === mot) return; mot = t; const p = $('.mc-dit'); p.textContent = t; p.classList.toggle('fort', !!fort); p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; };

    // Du geste au son : tout de suite, sans passer par l'écran.
    function agir() {
      const f = { bras: g.bras, droite: g.droite, gauche: g.gauche }; const r = {};
      for (const k in liens) r[liens[k]] = liens[k] === 'temps' ? (k === 'bras' ? (g.bras > (v.temps ? 0.35 : 0.6) ? 1 : 0) : (k === 'droite' ? g.levee.d : g.levee.g) ? 1 : 0) : f[k];
      v = r; forces = Object.fromEntries(Object.keys(liens).map((k) => [k, liens[k] === 'temps' ? Math.max(r.temps, f[k] * 0.6) : f[k]])); son?.jouer(r);
      for (const k in cartes) { cartes[k].style.setProperty('--f', forces[k].toFixed(3)); cartes[k].classList.toggle('vif', forces[k] > 0.45); }
    }
    // Les consignes : un geste à la fois, chacun confirmé quand il est réussi ; ensuite, l'écran nomme ce qui agit.
    const ORDRE = ['bras', 'droite', 'gauche'];
    const consigne = (k) => ({ bras: 'Ouvre grand les bras', droite: 'Lève la main droite', gauche: 'Lève la main gauche' }[k]);
    function guider(dt) {
      if (!partie) return; const n = performance.now();
      if (oeil && oeil.silence() > 4) { dire(mode === 'kinect' ? 'La Kinect ne donne plus d’image' : 'Je ne reçois plus d’image'); if (g.vu) { g = { ...g, bras: 0, droite: 0, gauche: 0, vu: false, mains: null, levee: {} }; agir(); } return; }
      if (!g.vu) { absent += dt; if (absent > 1.2) dire('Place-toi devant la caméra'); return; } absent = 0;
      if (n < annonce) return; const f = ORDRE.reduce((a, k) => (forces[k] > (forces[a] || 0) ? k : a), 'bras'), actif = forces[f] > 0.55;
      if (etape < 3 && mode !== 'demo') {
        const k = ORDRE[etape]; if (forces[k] > 0.72) tenu += dt; else tenu = 0;
        if (tenu > 0.35) { tenu = 0; etape++; dire(`${EFFETS[liens[k]].nom}!`, true); annonce = n + 2600; cartes[k].classList.add('su'); return; }
        dire(g.pres ? 'Recule d’un pas, que je voie tes bras' : consigne(k)); return;
      }
      if (etape === 3) { etape = 4; dire('À toi. Mélange-les.', true); annonce = n + 3000; return; }
      if (son?.quoi === 'voix' && v.temps > 0.5 && sensVu) { dire('Chante une note, puis lève la main'); return; }
      dire(actif ? EFFETS[liens[f]].nom : '', true);
    }
    let avant = performance.now();
    function tour() {
      if (mort) return; raf = requestAnimationFrame(tour); const n = performance.now(), dt = Math.min(0.1, (n - avant) / 1000); avant = n; const s = son?.mesurer() || { niveau: 0.12 + 0.05 * Math.sin(n / 900), basses: 0.1 };
      if (partie) guider(dt);
      const repos = !partie; im?.peindre({ v: repos ? { espace: 0.42 + 0.12 * Math.sin(n / 2600) } : v, vu: partie && g.vu, mains: partie ? g.mains : null, forces: { d: forces.droite, g: forces.gauche }, couleurs: { d: EFFETS[liens.droite].c, g: EFFETS[liens.gauche].c, bras: EFFETS[repos ? 'espace' : liens.bras].c }, ...s });
    }

    const porte = (texte) => { $('.mc-sous').textContent = texte; };
    async function partir(source) {
      if (partie || w.dataset.attente) return; const moi = ++vie; w.dataset.attente = '1'; mode = source;
      if (!document.fullscreenElement && source !== 'kinect') document.documentElement.requestFullscreen?.().catch(() => {});
      porte('J’accorde les instruments…');
      try {
        const [m, o] = await Promise.all([moteur({ surSuspendu: (ok) => { sensVu = ok ? 0 : 1; }, surLarsen: () => { dire('Ça sifflait : j’ai baissé le son'); annonce = performance.now() + 3000; } }).then(async (x) => { if (moi !== vie) { x.fin(); return null; } son = x; return x; }),
          regard(source, { sur: (d) => { if (moi !== vie) return; g = d.g; im?.corps(d.m, d.miroir); agir(); }, dit: (t) => { if (!partie) porte(t); }, fini: () => { if (moi === vie) { arreter(); porte('La caméra s’est arrêtée. On recommence?'); } } }).then((x) => { if (moi !== vie) { x.fermer(); return null; } oeil = x; return x; })]);
        if (!m || !o) return; if (!(await m.musique()) || moi !== vie) return;
        partie = true; etape = 0; tenu = 0; absent = 0; mot = 'x'; dire(''); choisi('musique'); $$('.su').forEach((x) => x.classList.remove('su')); $('.mc-porte').hidden = true; $('.mc-jeu').hidden = false; w.classList.add('joue'); $('[data-mc=echanger]').hidden = source === 'demo'; $('.mc-src').hidden = false;
      } catch (e) {
        if (moi !== vie) return; console.warn(e); arreter(); const n = e?.name || '';
        porte(source === 'kinect' ? 'La Kinect dort. Démarre-la, puis essaie encore.' : n === 'NotAllowedError' ? 'La caméra est bloquée. Clique l’icône à gauche de l’adresse, autorise la caméra, puis essaie encore.' : n === 'NotFoundError' ? 'Je ne trouve pas de caméra. Regarde la démo en attendant.' : n === 'NotReadableError' ? 'La caméra est prise par une autre application. Ferme-la, puis essaie encore.' : 'Ça n’a pas démarré. Vérifie Internet, puis essaie encore.');
      } finally { if (moi === vie) delete w.dataset.attente; }
    }
    function arreter() { vie++; partie = false; delete w.dataset.attente; oeil?.fermer(); oeil = null; son?.fin(); son = null; v = {}; forces = {}; g = { ...g, vu: false, mains: null }; $('.mc-porte').hidden = false; $('.mc-jeu').hidden = true; $('.mc-ecouteurs').hidden = true; w.classList.remove('joue'); porte('Une musique joue. Tes gestes la transforment.'); }
    const choisi = (q) => $$('[data-src]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.src === q));
    const sortir = () => { arreter(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };

    w.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return; const a = b.dataset.mc, moi = vie;
      if (a === 'partir') partir(b.dataset.source || 'camera'); else if (a === 'kinect') partir('kinect'); else if (a === 'demo') partir('demo');
      else if (a === 'arreter') sortir(); else if (a === 'echanger') oeil?.echanger();
      else if (a === 'plein') (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch(() => {});
      else if (b.dataset.geste) { // l'effet suivant ; s'il servait ailleurs, les deux gestes s'échangent leurs effets
        const k = b.dataset.geste, l = Object.keys(EFFETS), suiv = l[(l.indexOf(liens[k]) + 1) % l.length], autre = Object.keys(liens).find((x) => x !== k && liens[x] === suiv); if (autre) liens[autre] = liens[k]; liens[k] = suiv; store.set('corps-liens', liens); nommer(); agir(); dire(`${GESTES[k]} : ${EFFETS[suiv].court}`); annonce = performance.now() + 1800;
      } else if (b.dataset.src) {
        const q = b.dataset.src; if (q === 'musique') { choisi(q); await son?.musique(); } else if (q === 'voix') { $('.mc-ecouteurs').hidden = false; $('.mc-ecouteurs button').focus(); } else $('input[type=file]').click();
      } else if (b.dataset.ec) {
        $('.mc-ecouteurs').hidden = true; if (b.dataset.ec === 'non' || !son) return;
        try { if (await son.voix(b.dataset.ec === '1', () => { if (moi === vie) { son?.musique(); choisi('musique'); dire('Le micro s’est fermé'); annonce = performance.now() + 2500; } }) && moi === vie) { choisi('voix'); dire('Chante, parle, joue. Puis bouge.', true); annonce = performance.now() + 3200; } } catch { /* micro.js explique déjà pourquoi */ }
      }
    });
    $('input[type=file]').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f || !son) return; dire('J’ouvre ta chanson…'); annonce = performance.now() + 60000; try { if (await son.fichier(f)) { choisi('fichier'); dire(f.name.replace(/\.\w+$/, ''), true); } annonce = performance.now() + 2500; } catch { dire('Je ne peux pas lire ce fichier'); annonce = performance.now() + 3000; } });
    const surStop = (e) => { if (!partie) return; e.preventDefault(); sortir(); }; addEventListener('diapason:stop', surStop);
    const touche = (e) => { if (e.key === 'Escape' && !$('.mc-ecouteurs').hidden) $('.mc-ecouteurs').hidden = true; }; addEventListener('keydown', touche);
    if (!im) toast('Cet ordinateur ne peut pas afficher l’image. Le son et les gestes marchent quand même.');
    nommer(); tour(); preparer(); // les yeux se chargent pendant qu'on lit : le départ est plus rapide
    kinectLa().then((oui) => { if (!oui || mort || partie) return; const b = $('.mc-go'); b.dataset.source = 'kinect'; $('.mc-porte .mc-note').textContent = 'Avec la Kinect. Rien n’est gardé ni envoyé.'; const k = $('.mc-autres [data-mc=kinect]'); k.textContent = 'Avec la caméra de l’ordinateur'; k.dataset.mc = 'partir'; k.dataset.source = 'camera'; });
    w.essai = { get g() { return g; }, get v() { return v; }, get son() { return son; }, get im() { return im; }, liens }; // pour les essais
    return () => { mort = true; cancelAnimationFrame(raf); arreter(); im?.fin(); removeEventListener('diapason:stop', surStop); removeEventListener('keydown', touche); w.remove(); };
  },
};
