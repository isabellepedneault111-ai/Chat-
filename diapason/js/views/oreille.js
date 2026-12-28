// L'oreille : on dépose une pièce, FLIP l'écoute et la découpe pour nous. On gagne des heures :
// on sait où sont les silences, les parties, le moment fort, et on a une boucle prête à recevoir des mots.
import { audio, out, drums, bass } from '../audio.js';
import { clavierDe } from '../doigte.js';
import { espace, audioURL, saveEntry, uploadAudio, saveProfile, members } from '../espace.js';
import { toast, autoCanvas, keyboard, store } from '../ui.js';
import { esc } from './carnet.js';
import { garderDerniere } from '../memoire-son.js';
import { surveiller, reprendre, arreter as arreterDossier, surEtat, dossierPossible, recoit, recevoirIci, envoyerAOrdi } from '../arrivee.js';
import { bordsMusique, chromaDuSpectre, accordDuChroma, hauteurDirecte, diagnosticHarmonie, ecouter, boucler, rendreBoucle, corrigerNotes, changerAccordSon, plan, wav, copier, couper, coller, remplir, diagnostic, notesVoix, harmoniserVoix, reduireBruit, nomNote, trouverAccords, grilleMesures, grilleTexte, nomAccord, SORTES_ACCORD, NOTES_FR } from '../oreille.js';
import { chargerGrille, poserFond } from './studio.js';
import { estimateKey } from '../instrument.js';
import { diagramme, nomSimple } from '../guitare.js';

const PIECES = [['data/sons/frog-joywalk-complet.mp3', 'Joy Walk (Frog)'], ['data/sons/frog-visite.mp3', 'Projet 1, après la pause (Frog)']];
const mmss = (t) => { t = Math.max(0, t); return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; };

export default {
  id: 'oreille',
  mount(el) {
    let buf = null; let res = null; let nom = ''; let diag = null; let voix = null; let accs = null; let accsEntendus = null; let rec = null; let stopBoucle = null; let lecture = null;
    const sons = () => (espace.connected ? espace.entries.filter((e) => e.audio && !e.audio.type?.startsWith('video')) : []);
    el.innerHTML = `
      <div class="mod-head"><div>
        <p class="eyebrow">L’oreille</p>
        <h1>Dépose une pièce. Le labo l’écoute pour toi.</h1>
        <p class="muted">Les silences, les parties, le tempo, la tonalité, le moment fort, et une boucle qui ne s’entend pas : en quelques secondes, ce qui prend une heure à l’oreille.</p>
      </div></div>
      <section class="panel or-src">
        <label class="btn primary">Choisir un fichier audio<input type="file" data-o="file" hidden></label>
        <button class="btn primary" data-o="direct">🎧 Écouter en direct</button>
        <button class="btn primary" data-o="midi-direct" data-bulle="Ton clavier MIDI, branché en USB : L’oreille voit chaque touche, nomme l’accord et la tonalité en direct, et garde le fil. Marche aussi pendant que tu joues dans GarageBand.">🎹 Mon clavier MIDI</button>
        <button class="btn" data-o="micro" data-bulle="Enregistre une minute au micro (un clavier, une guitare, une voix), puis l’analyse comme un fichier.">● Enregistrer au micro</button>
        <label class="or-nettoie"><input type="checkbox" data-o="nettoie" ${store.get('oreilleNettoie', true) ? 'checked' : ''}> 🧹 sans le bruit</label>
        <span class="muted">ou</span>
        <select data-o="choix"><option value="">Une pièce ou un son de l’espace…</option>
          <optgroup label="Nos pièces">${PIECES.map(([u, n]) => `<option value="url:${u}">${esc(n)}</option>`).join('')}${sons().filter((e) => e.data?.piece).map((e) => `<option value="id:${esc(e.id)}">${esc(e.title || 'Son')} (${esc(e.author)})</option>`).join('')}</optgroup>
          <optgroup label="Les sons de l’espace">${sons().filter((e) => !e.data?.piece).map((e) => `<option value="id:${esc(e.id)}">${esc(e.title || 'Son')} (${esc(e.author)})</option>`).join('')}</optgroup>
        </select>
        <p class="or-etat muted small"></p>
        <details class="or-dicta"><summary>Un mémo du Dictaphone (iPhone)?</summary><ol><li>Dans <b>Dictaphone</b>, touche le mémo, puis <b>···</b> → <b>Partager</b> → <b>Enregistrer dans Fichiers</b>.</li><li>Ici, <b>Choisir un fichier audio</b> → <b>Choisir le fichier</b> → <b>Parcourir</b> → le mémo (.m4a ou .qta, les deux marchent).</li><li>Si Safari refuse de le décoder, un bouton <b>▶ Le lire avec le lecteur du téléphone</b> apparaît : il l’écoute en entier, en silence, puis l’analyse.</li></ol><p class="muted small">Sur un ordi : glisse le fichier du Dictaphone sur ce bouton, ou partage-le-toi par courriel ou AirDrop. Le mémo peut aussi aller au mur (Nos idées, bouton ♫) : il sera ensuite dans la liste ci-dessus.</p></details>
        <div class="or-dossier"></div>
        <details class="or-dicta or-astuce-d"><summary>Des accords joués au clavier?</summary><p class="muted small or-astuce">Pour trouver les accords d’un bout joué au clavier : enregistre-le ici (micro) ou dépose le fichier. Un son clair, sans batterie, donne le meilleur résultat. Branché en MIDI, c’est encore plus juste, en direct : « 🎹 Mon clavier MIDI », juste au-dessus..</p></details>
      </section>
      <section class="panel or-direct" hidden>
        <div class="od-tete"><h2>En direct</h2><span class="od-niv" aria-hidden="true"><i></i></span><span class="od-duree mono">0:00</span>
          <button class="btn small primary" data-o="direct-analyser">Analyser ce que je viens de jouer</button><button class="btn small" data-o="direct-stop">■ Arrêter</button></div>
        <div class="od-grand"><div class="od-acc"><small>l’accord</small><b>—</b><span class="od-gt"></span></div>
          <div class="od-note"><small>la note la plus présente</small><b>—</b><div class="od-aig"><span class="od-zero"></span><i></i></div><span class="od-cents muted">joue ou chante une note tenue</span></div></div>
        <div class="od-midi" hidden><p class="od-cle"></p>
          <p class="row"><label class="check"><input type="checkbox" data-o="midi-son" ${store.get('oreilleMidiSon', true) ? 'checked' : ''}> 🔊 le son de FLIP</label> <span class="muted small">décoche si GarageBand joue déjà ton clavier : pas de son en double</span></p></div>
        <div class="od-kb"></div>
        <div class="od-midi-act" hidden><button class="btn primary" data-o="midi-beat">↻ Ces accords en boucle dans le beat</button><button class="btn" data-o="midi-efface">↺ Recommencer le fil</button></div>
        <div class="od-fil-t"><b>Le fil</b> <span class="muted small">les accords dans l’ordre où ils ont sonné, avec leur durée</span></div><div class="od-fil"></div>
        <p class="muted small od-midi-aide" hidden>L’oreille lit les touches de ton clavier (rien ne part nulle part). Un accord compte quand tu le tiens un instant ; la tonalité apparaît après quelques secondes de jeu. Ton clavier peut jouer GarageBand en même temps.</p>
        <p class="muted small od-micro-aide">L’oreille écoute le micro sans rien envoyer nulle part. Un son clair (un clavier, une guitare, une voix) donne le meilleur résultat ; des écouteurs évitent qu’elle entende aussi ce que joue l’ordi. Tout est gardé : « Analyser » fait l’analyse complète de ce que tu viens de jouer (grille, parties, notes).</p>
      </section>
      <section class="or-res" hidden>
        <h2 class="or-titre"></h2>
        <div class="or-faits"></div>
        <div class="or-transport"><button class="btn primary" data-o="lire">▶ Écouter</button><span class="or-pos mono">0:00</span><span class="muted or-astuce-t">Touche l’onde pour placer la tête de lecture, puis ▶.</span>
          <label class="or-vit" data-bulle="Ralentir pour apprendre : la hauteur ne change pas, seulement la vitesse. (Le réglage de justesse ne s’applique qu’à vitesse normale.)">Vitesse <select data-vitesse aria-label="Vitesse d’écoute"><option value="1">100 %</option><option value="0.9">90 %</option><option value="0.8">80 %</option><option value="0.75">75 %</option><option value="0.66">66 %</option><option value="0.5">50 %</option></select></label>
          <label class="or-just" data-bulle="Accorder plus haut ou plus bas, en cents (100 cents = un demi-ton) : toute la prise, ou une seule partie. L’écoute et les fichiers WAV suivent ; l’original ne change pas.">Justesse de <select data-cible aria-label="Ce qu’on accorde"><option value="-1">toute la prise</option></select> <input type="range" min="-50" max="50" step="1" value="0" data-cents> <b class="or-cents">0 ¢</b></label></div>
        <div class="or-carte"><i class="or-tete" hidden></i><canvas class="or-canvas" aria-label="La pièce, ses parties, ses silences et sa boucle"></canvas></div>
        <div class="or-parties"></div>
        <div class="or-jeu" hidden>
          <div class="or-jeu-tete"><b class="or-jeu-ou">Mesure 1</b><span class="or-jeu-temps" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="or-jeu-maint"></span><span class="or-jeu-ens muted"></span></div>
          <div class="or-jeu-moi"><span class="or-jeu-l">Moi, je joue</span><div class="or-seg" role="group" aria-label="Mon instrument"><button data-inst="clavier">🎹 Clavier</button><button data-inst="guitare">🎸 Guitare</button><button data-inst="percu">🥁 Percussions</button><button data-inst="voix">🎤 Voix</button></div>
            <span class="or-jeu-l">avec</span><label class="check"><input type="checkbox" data-jam="chanson"> la chanson</label><label class="check"><input type="checkbox" data-jam="basse"> la basse</label><label class="check"><input type="checkbox" data-jam="batterie"> la batterie</label><label class="check"><input type="checkbox" data-jam="piano"> le piano</label></div>
          <div class="or-jeu-ligne"></div>
          <div class="or-jeu-gt" hidden></div>
          <div class="or-jeu-percu" hidden></div>
          <div class="or-jeu-chant" hidden></div>
          <div class="or-jeu-kb"></div>
          <div class="or-jeu-voir"><b>Pour improviser</b>
            <label class="check"><input type="checkbox" data-jvoir="scale"> <i style="background:#009e73"></i> la pentatonique <small>sûr, impossible de fausser</small></label>
            <label class="check"><input type="checkbox" data-jvoir="gamme"> <i style="background:#9a9a9a"></i> le reste de la gamme <small>en passant</small></label>
            <label class="check"><input type="checkbox" data-jvoir="jazz"> <i style="background:#0072b2"></i> couleurs jazz <small>9e, 6te, 7e de l’accord</small></label>
            <label class="check"><input type="checkbox" data-jvoir="blue"> <i style="background:#a347c9"></i> notes blues <small>un frottement voulu</small></label>
            <label class="check"><input type="checkbox" data-jvoir="maison"> <i class="lg-maison"></i> la tonique <small>la note « maison »</small></label></div>
          <p class="muted small or-jeu-aide">En orange, l’accord qui joue (ses touches frappent à chaque temps) ; cerclées, celles de l’accord suivant ; les pastilles, les notes pour improviser par-dessus (les mêmes cases que dans Jouer). Tu peux jouer sur ce clavier.</p>
        </div>
        <div class="or-bords" aria-live="polite"></div>
        <div class="or-monter"></div>
        <div class="or-harmo"></div>
        <div class="or-grille-box"></div>
        <div class="or-voix"></div>
        <div class="or-diag"></div>
        <div class="or-accords"></div>
        <div class="or-actions">
          <button class="btn primary" data-o="boucle">▶ Écouter la boucle</button>
          <button class="btn" data-o="fort">▶ Le moment fort</button>
          <button class="btn primary" data-o="morceau" data-bulle="Le morceau entier (ou le passage choisi sur l’onde) part dans Jouer : il tourne au même tempo, avec tous ses accords sur le clavier, et tu joues ou chantes par-dessus.">→ Jouer ce morceau</button>
          <button class="btn" data-o="cathedrale" data-bulle="Les accords du morceau (ou du passage choisi) deviennent une cathédrale : chaque accord qui revient, une partie de l’œuvre, chantée par l’orchestre.">→ La cathédrale de ce morceau</button>
          <button class="btn primary" data-o="fond" data-bulle="La boucle tourne dans Jouer, sous le beat, au même tempo : tu joues, tu chantes, tu improvises par-dessus.">→ Jouer sur la boucle</button>
          <button class="btn" data-o="debruit" data-bulle="Enlève le souffle du cellulaire et la rumeur de la pièce, puis réécoute le son nettoyé. Le son d’origine reste à un clic.">🧹 Réduire le bruit</button>
          ${espace.connected ? '<button class="btn primary" data-o="piece" data-bulle="La chanson rejoint Joy Walk et Projet 1 : dans L’oreille, Placer mes paroles et partout où on choisit une pièce. Elle reste dans votre espace, privée.">⭐ Mettre dans nos pièces</button>' : ''}
          <button class="btn" data-o="boucle-wav">⬇ La boucle (WAV)</button>
          <button class="btn primary" data-o="mots" data-bulle="Ma voix → Mots sur la grille s’ouvre avec cette chanson : ses accords, son tempo, et la vraie chanson qui joue sous les paroles.">✍️ Des paroles sur cette chanson</button>
          <button class="btn" data-o="chantier" data-bulle="Commenter des moments précis (écrit ou vocal), essayer une autre batterie ou une ligne de piano par-dessus cette chanson.">⚒ Le chantier de cette chanson</button>
          <button class="btn" data-o="texte" data-bulle="Les paroles de cette chanson en grand, la chanson dessous : coller tes paroles, marquer quand chaque ligne arrive, apprendre, exporter.">📄 Le texte de cette chanson</button>
          <button class="btn" data-o="ecrire">Écrire des paroles sur la boucle</button>
          ${espace.connected ? '<button class="btn" data-o="relais">Lancer la boucle au relais</button>' : ''}
        </div>
        <p class="or-src-note muted small">Comment : énergie mesurée 20 fois par seconde, tempo par l’autocorrélation des attaques, tonalité par les profils de Krumhansl et Kessler (1982), boucle par la ressemblance de deux passages. Rien ne quitte ton appareil.</p>
      </section>`;
    const q = (s) => el.querySelector(s);
    const cv = autoCanvas(q('.or-canvas'));
    // Redessiner quand la carte prend sa taille (elle apparaît seulement après l'écoute).
    const roC = new ResizeObserver(() => requestAnimationFrame(dessiner)); roC.observe(q('.or-canvas'));
    const etat = (t) => { q('.or-etat').textContent = t; };
    const etatHTML = (h) => { q('.or-etat').innerHTML = h; };
    // Un bout pris dans le filet arrive ici tout seul.
    const prendreArrivee = () => { if (window.__flipOreille) { const f = window.__flipOreille; window.__flipOreille = null; etat(`Je lis « ${f.nom} »…`); setTimeout(async () => analyser(await f.blob.arrayBuffer(), f.nom), 0); } };
    prendreArrivee(); addEventListener('flip:oreille', prendreArrivee);
    // Le dossier surveillé (Chrome ou Edge sur l'ordi) : ce que l'iPhone y envoie (AirDrop → Téléchargements) s'ouvre ici tout seul.
    let dEtat = null;
    const telephone = /iPhone|iPad|Android/.test(navigator.userAgent);
    function rendreDossier() {
      const box = q('.or-dossier'); if (!box) return; const d = dEtat || {};
      // Par l'espace : marche partout (Safari aussi), sans AirDrop.
      const parEspace = !espace.connected ? '' : telephone
        ? `<p class="or-envoi"><label class="btn primary">💻 Envoyer un mémo à mon ordi<input type="file" data-o="envoi" hidden></label> <span class="muted small">Sur l’ordi, L’oreille l’ouvre toute seule (coche « Recevoir ici » là-bas).</span></p>`
        : `<p class="or-envoi"><label class="or-recoit"><input type="checkbox" data-o="recoit" ${recoit() ? 'checked' : ''}> 💻 Recevoir ici les mémos de mon iPhone</label> <span class="muted small">Sur l’iPhone : L’oreille → « Envoyer un mémo à mon ordi ». Il s’ouvre ici tout seul, dans Safari aussi.</span></p>`;
      let parDossier = '';
      if (!telephone && dossierPossible()) parDossier = d.actif
        ? `<p class="or-dossier-on"><span class="or-pastille" aria-hidden="true"></span> J’attends aussi les sons qui arrivent dans <b>${esc(d.dossier)}</b> (AirDrop). <button class="btn small" data-o="dossier-stop">Arrêter</button></p>`
        : d.reprendre ? `<p><button class="btn" data-o="dossier-reprendre">📂 Reprendre l’attente dans « ${esc(d.dossier)} »</button></p>`
          : '<p><button class="btn" data-o="dossier">📂 Ouvrir tout seul ce qui arrive par AirDrop</button> <span class="muted small">Choisis Téléchargements une fois (Chrome ou Edge).</span></p>';
      box.innerHTML = parEspace + parDossier;
    }
    surEtat((d) => { dEtat = d; rendreDossier(); });
    // La lecture et sa tête : où on en est, sur l'onde, pendant qu'on écoute (une boucle tourne entre a et b).
    let tete = null; let cents = 0; let cp = []; let cible = -1; const voulus = new Set(); let occK = {}; let voixForcee = false; let orig = null; let plage = null; let presse = null; let bout = null; let pile = []; let curseur = 0; let entendus = {}; let cadreG = null; let corrigees = new Set(); let pvoulus = new Set(); let ptOuverte = -1; let apercu = null; let aligner = true; let choisie = null; let corr = {}; let corrige = true;
    // La justesse : toute la prise (cents) plus, au besoin, une partie à part (cp[i]). rate(t) : la vitesse à ce moment.
    const partDe = (t) => (res ? res.parties.findIndex((p) => t >= p.a - 0.01 && t < p.b) : -1);
    const rate = (t = 0) => 2 ** ((cents + (cp[partDe(t)] || 0)) / 1200);
    // Ralentir sans changer la hauteur : un lecteur audio du navigateur (il garde la hauteur quand on change la vitesse).
    let vitesse = 1; let media = null; let mediaBuf = null; let mediaJeton = 0;
    function lecteurLent() {
      if (!media) { media = new Audio(); media.preservesPitch = true; media.mozPreservesPitch = true; media.webkitPreservesPitch = true; audio().createMediaElementSource(media).connect(sortieChanson()); }
      if (mediaBuf !== buf) { if (media.src) URL.revokeObjectURL(media.src); media.src = URL.createObjectURL(wav(buf)); mediaBuf = buf; }
      return media;
    }
    // Où en est l'écoute dans la pièce (les segments suivent chacun leur justesse).
    const posDe = (tt) => { if (tt.media) return media.currentTime; const e = audio().currentTime - tt.t0;
      if (tt.boucle) { const L = tt.b - tt.a; const eb = e * tt.segs[0].r; return tt.a + (((eb % L) + L) % L); }
      let reste = Math.max(0, e); for (const g of tt.segs) { const d = (g.b - g.a) / g.r; if (reste < d) return g.a + reste * g.r; reste -= d; } return tt.b; };
    const arrete = () => { jamK = null; jamAcc = ''; mediaJeton++; media?.pause(); stopBoucle?.(); stopBoucle = null; try { lecture?.stop?.(); } catch { /* déjà arrêtée */ } lecture = null; tete = null; q('[data-o=boucle]').textContent = '▶ Écouter la boucle'; const l = q('[data-o=lire]'); if (l) l.textContent = '▶ Écouter'; montrerCurseur(); };
    // Le mode « jouer et regarder » : une ligne de la grille à la fois (4 mesures), en gros, et un vrai clavier où les
    // touches de l'accord qui joue s'allument et frappent à chaque temps ; l'accord suivant est cerclé.
    const IVS = { M: [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus2: [0, 2, 7], sus4: [0, 5, 7], dim: [0, 3, 6] };
    const voicing = (a) => (a ? (IVS[a.q] || IVS.M).map((iv) => 48 + a.r + iv) : []); // fondamentale dans l'octave du Do3, le reste au-dessus
    // Mon instrument (ce que le panneau me montre) et ceux qui jouent avec moi (le jam suit la grille, mesure par mesure).
    let inst = store.get('oreilleInst', 'clavier'); let simplifie = inst === 'guitare';
    const jamV = { chanson: true, basse: false, batterie: false, piano: false, ...store.get('oreilleJam', {}) };
    let niveauPercu = store.get('oreillePercu', 'simple'); let jamK = null; let jamAcc = '';
    let gainChanson = null; const sortieChanson = () => { if (!gainChanson) { gainChanson = audio().createGain(); gainChanson.gain.value = jamV.chanson ? 1 : 0; gainChanson.connect(out()); } return gainChanson; };
    let kbJeu = null; let jeuLigne = -1; let jeuCle = ''; let jeuTemps = -1;
    function majJeu(pos, enJeu) {
      const g = q('.or-accords')?._grille; const box = q('.or-jeu'); if (!box) return; if (!g || !accs?.length) { box.hidden = true; return; }
      box.hidden = false; if (!kbJeu) { kbJeu = keyboard(q('.or-jeu-kb'), { from: 48, to: 76 }); montrerInst(); }
      const D = 240 / g.tempo; const T = D / 4; const nbM = g.mesures.length;
      const k = Math.max(0, Math.min(nbM - 1, Math.floor((pos - g.debutCale) / D))); const ligne = Math.floor(k / 4);
      const tps = Math.max(0, Math.min(3, Math.floor((pos - g.debutCale - k * D) / T)));
      if (ligne !== jeuLigne) {
        jeuLigne = ligne;
        q('.or-jeu-ligne').innerHTML = g.mesures.slice(ligne * 4, ligne * 4 + 4).map((x, j) => { const segs = []; x.cases.forEach((c) => { if (c) segs.push({ c, n: 1 }); else if (segs.length) segs[segs.length - 1].n++; else segs.push({ c: '—', n: 1 }); });
          return `<button class="or-jm" data-jm="${ligne * 4 + j}" data-t="${x.t}"><small>${x.m}</small><span class="or-bts">${temps4(x)}</span></button>`; }).join('');
      }
      el.querySelectorAll('.or-jm').forEach((b) => { const on = +b.dataset.jm === k; b.classList.toggle('ici', on); b.querySelectorAll('.bt').forEach((t, n) => t.classList.toggle('joue', on && n === tps)); });
      el.querySelectorAll('.or-jeu-temps i').forEach((t, n) => t.classList.toggle('on', n === tps));
      q('.or-jeu-ou').textContent = `Mesure ${k + 1} · temps ${tps + 1}`;
      const cur = accs.find((a) => pos >= a.a - 0.02 && pos < a.b) || [...accs].reverse().find((a) => a.a <= pos);
      const suiv = accs.find((a) => a.a > pos + 0.02 && (!cur || a.nom !== cur.nom));
      const cle = `${cur?.nom}|${suiv?.nom}`;
      if (cle !== jeuCle) {
        jeuCle = cle; const vc = voicing(cur); const vs = voicing(suiv);
        peindreImpro(cur); montrerChant(cur, suiv);
        kbJeu.keys.forEach((kk, m) => { kk.classList.toggle('k-jeu', vc.includes(m)); kk.classList.toggle('k-jeu-r', vc[0] === m); kk.classList.toggle('k-suiv', vs.includes(m) && !vc.includes(m)); });
        const gt = q('.or-jeu-gt'); gt.hidden = !simplifie || !cur;
        if (simplifie && cur) gt.innerHTML = `<div class="gt-ici"><small>à la guitare, maintenant</small><b>${esc(nomSimple(cur.r, cur.q))}</b>${diagramme(cur.r, cur.q, { taille: 132 })}</div>${suiv ? `<div class="gt-suiv"><small>ensuite</small><b>${esc(nomSimple(suiv.r, suiv.q))}</b>${diagramme(suiv.r, suiv.q, { taille: 92 })}</div>` : ''}`;
        q('.or-jeu-maint').innerHTML = cur ? `<span class="muted">joue</span> ${joli(cur.nom)}` : '';
        q('.or-jeu-ens').innerHTML = suiv ? `ensuite ${joli(suiv.nom)}${enJeu ? ` <span class="or-jeu-dans">dans ${Math.max(1, Math.round((suiv.a - pos) / T))} temps</span>` : ''}` : '';
      } else if (enJeu && suiv) { const d = q('.or-jeu-dans'); if (d) d.textContent = `dans ${Math.max(1, Math.round((suiv.a - pos) / T))} temps`; }
      // La frappe : à chaque nouveau temps, les touches de l'accord s'enfoncent un instant.
      const tAbs = Math.floor((pos - g.debutCale) / T);
      if (enJeu && tAbs !== jeuTemps) { jeuTemps = tAbs; kbJeu.keys.forEach((kk) => { if (kk.classList.contains('k-jeu')) { kk.classList.remove('k-frappe'); void kk.offsetWidth; kk.classList.add('k-frappe'); } }); }
      if (!enJeu) jeuTemps = -1;
    }
    // Les notes pour improviser, comme dans Jouer : pentatonique et gamme de la tonalité, couleurs jazz de l'accord,
    // notes blues, la tonique. Mêmes couleurs, mêmes cases cochées (elles sont partagées avec Jouer).
    const KCOUL = { scale: '#009e73', gamme: '#9a9a9a', jazz: '#0072b2', blue: '#a347c9' };
    const voirJ = () => new Set(store.get('kbVoir3', ['safe', 'maison']));
    function peindreImpro(cur) {
      if (!kbJeu || !res) return; const vu = voirJ();
      el.querySelectorAll('[data-jvoir]').forEach((c) => { c.checked = vu.has(c.dataset.jvoir); });
      const [n, mode] = res.ton.split(' ou ')[0].split(' '); const t = Math.max(0, ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'].indexOf(n));
      const maj = mode === 'mineur' ? (t + 3) % 12 : t; const m12 = (x) => ((x % 12) + 12) % 12;
      const sets = { scale: new Set([0, 2, 4, 7, 9].map((x) => m12(maj + x))), gamme: new Set([0, 2, 4, 5, 7, 9, 11].map((x) => m12(maj + x))), blue: new Set([3, 6, 10].map((x) => m12(maj + x))),
        jazz: new Set(cur ? [2, 9, cur.q.startsWith('m') ? 10 : 11].map((x) => m12(cur.r + x)) : []) };
      kbJeu.keys.forEach((kk, m) => { const pc = m12(m); const coul = ['scale', 'gamme', 'jazz', 'blue'].filter((v) => vu.has(v) && sets[v].has(pc)).map((v) => KCOUL[v]);
        kk.style.setProperty('--marque', coul.length ? `linear-gradient(90deg, ${coul.map((c, j) => `${c} ${(j * 100) / coul.length}% ${((j + 1) * 100) / coul.length}%`).join(', ')})` : 'transparent');
        kk.classList.toggle('k-teinte', coul.length > 0); kk.classList.toggle('k-maison', vu.has('maison') && pc === t); });
    }
    // Les rythmes de percussion, en 16 doubles-croches par mesure : x = frappe, o = frappe douce (une note fantôme).
    // grave = pied, cuisse, centre du cajón ; aigu = main, claquement, bord du cajón ; tic = doigts, shaker, charleston.
    const RYTHMES = {
      simple: { nom: 'Simple', aide: 'La pulsation : grave sur 1 et 3, aigu sur 2 et 4. La base de tout, et déjà ça groove.', grave: 'x.......x.......', aigu: '....x.......x...', tic: '................' },
      moyen: { nom: 'Moyen', aide: 'On ajoute le tic sur chaque croche, et un grave en plus juste avant le 4 : ça avance.', grave: 'x.......x.x.....', aigu: '....x.......x...', tic: 'x.x.x.x.x.x.x.x.' },
      avance: { nom: 'Plus complexe', aide: 'Un grave en syncope (entre les temps), des aigus fantômes très doux, le tic en doubles-croches : le groove danse.', grave: 'x..x....x.x.....', aigu: '....x..o....x..o', tic: 'xoxoxoxoxoxoxoxo' },
    };
    const conseilPercu = () => (res.bpm >= 130 ? 'Ici, le tempo est vif : « Simple » ou « Moyen » suffisent, et ça sonne déjà plein.' : res.bpm <= 80 ? 'Ici, le tempo est lent : il y a de la place entre les temps, « Plus complexe » respire bien.' : 'Ici, le tempo est moyen : commence « Simple », passe à « Moyen » quand ça tient tout seul.');
    function montrerPercu(st = -1) {
      const box = q('.or-jeu-percu'); if (!box) return; const R = RYTHMES[niveauPercu];
      if (st < 0 || !box.firstChild) box.innerHTML = `<div class="pc-niv" role="group" aria-label="Le niveau du rythme">${Object.entries(RYTHMES).map(([k, r]) => `<button data-percu="${k}" class="${k === niveauPercu ? 'on' : ''}">${r.nom}</button>`).join('')}</div>
        <p class="pc-aide"><b>${R.nom}</b> : ${R.aide} <span class="muted">${conseilPercu()}</span></p>
        <div class="pc-grille">${[['grave', 'Grave', 'pied, cuisse, centre du cajón'], ['aigu', 'Aigu', 'main, claquement, bord'], ['tic', 'Tic', 'doigts, shaker, charleston']].map(([k, n, d]) => `<div class="pc-l"><b>${n}</b><small>${d}</small></div>${[...R[k]].map((c, i) => `<span class="pc-c ${i % 4 === 0 ? 'temps' : ''} ${c === 'x' ? 'x' : c === 'o' ? 'o' : ''}" data-pc="${i}"></span>`).join('')}`).join('')}
          <div class="pc-l"></div>${[...Array(16)].map((_, i) => `<span class="pc-n">${i % 4 === 0 ? i / 4 + 1 : i % 2 === 0 ? 'et' : ''}</span>`).join('')}</div>
        <p class="muted small">Coche « la batterie » en haut pour l’entendre jouer ce rythme avec la chanson ; ralentis la vitesse pour l’apprendre.</p>`;
      box.querySelectorAll('.pc-c.ici').forEach((c) => c.classList.remove('ici')); if (st >= 0) box.querySelectorAll(`[data-pc="${st}"]`).forEach((c) => c.classList.add('ici'));
    }
    // La voix : les notes de l'accord qui joue, à chanter en harmonie, dans une tessiture confortable (Sol2 à Ré5),
    // chacune qu'on entend chantée ; puis, pour chaque voix, la note la plus proche dans l'accord suivant (on bouge le moins
    // possible : c'est ce qui rend une harmonie facile à tenir).
    const ROLES = ['la fondamentale', 'la tierce', 'la quinte', 'la septième'];
    const voixDe = (a) => (a ? (IVS[a.q] || IVS.M).map((iv, k) => { let m = 55 + ((a.r + iv - 55) % 12 + 12) % 12; if (m < 57) m += 12; return { m, role: a.q.startsWith('sus') && k === 1 ? (a.q === 'sus2' ? 'la seconde' : 'la quarte') : ROLES[k] }; }).sort((u, v) => u.m - v.m) : []);
    function montrerChant(cur, suiv) {
      const box = q('.or-jeu-chant'); if (!box || inst !== 'voix') return; if (!cur) { box.innerHTML = '<p class="muted">Pas d’accord à ce moment-là.</p>'; return; }
      const ici = voixDe(cur); const apres = voixDe(suiv);
      const proche = (m) => apres.reduce((x, y) => (Math.abs(y.m - m) < Math.abs(x.m - m) ? y : x), apres[0]);
      const nn = (m) => nomNote(m);
      box.innerHTML = `<div class="ch-tete"><b>${joli(cur.nom)}</b> <span class="muted">les notes à chanter, de la plus grave à la plus aiguë : touche-en une pour l’entendre</span>
          <button class="btn small" data-chant="${ici.map((x) => x.m).join(',')}">▶ L’accord en chœur</button></div>
        <div class="ch-voix">${ici.map((x, k) => { const p2 = suiv ? proche(x.m) : null; return `<div class="ch-l">
          <small>voix ${k + 1}</small><button class="ch-n" data-chant="${x.m}"><b>${nn(x.m)}</b><span>${x.role}</span></button>
          ${p2 ? `<span class="ch-fl">${p2.m === x.m ? '= reste' : p2.m > x.m ? '↗ monte' : '↘ descend'}</span><button class="ch-n suiv" data-chant="${p2.m}"><b>${nn(p2.m)}</b><span>${joli(suiv.nom)}</span></button>` : ''}</div>`; }).join('')}</div>
        <p class="muted small">Pour une harmonie à deux : l’une chante la mélodie, l’autre prend la note juste au-dessus ou en dessous dans la liste. La note qui « reste » d’un accord à l’autre est la plus facile à tenir.</p>`;
    }
    // Ce que le panneau montre selon mon instrument.
    function montrerInst() {
      el.querySelectorAll('[data-inst]').forEach((b) => b.classList.toggle('on', b.dataset.inst === inst));
      el.querySelectorAll('[data-jam]').forEach((c) => { c.checked = !!jamV[c.dataset.jam]; });
      const kbH = q('.or-jeu-kb'); if (kbH) kbH.hidden = inst !== 'clavier'; const vo = q('.or-jeu-voir'); if (vo) vo.hidden = inst !== 'clavier';
      const pc = q('.or-jeu-percu'); if (pc) { pc.hidden = inst !== 'percu'; if (inst === 'percu') montrerPercu(); }
      const ch = q('.or-jeu-chant'); if (ch) ch.hidden = inst !== 'voix'; if (inst === 'voix') import('../sampler.js').then((sp) => sp.prechargerSons(['voix']));
      const gt = q('.or-jeu-gt'); if (gt && inst !== 'guitare') gt.hidden = true;
      const aide = q('.or-jeu-aide'); if (aide) aide.hidden = inst !== 'clavier';
    }
    // Le jam : la basse, la batterie et le piano jouent la grille avec la chanson (calés sur ses temps, même ralentie).
    function jam(pos) {
      const g = q('.or-accords')?._grille; const p16 = q('.or-jeu-percu');
      if (!g || !tete) return; const T16 = 60 / g.tempo / 4; const k16 = Math.floor((pos - g.debutCale) / T16);
      if (inst === 'percu' && p16 && !p16.hidden) montrerPercu(((k16 % 16) + 16) % 16);
      if (!jamV.basse && !jamV.batterie && !jamV.piano) { jamK = null; return; }
      const vit = tete.media ? vitesse : rate(pos); const now = audio().currentTime;
      if (jamK == null || jamK < k16 - 2 || jamK > k16 + 8) jamK = k16 + 1;
      for (; g.debutCale + jamK * T16 <= pos + 0.25 * vit; jamK++) {
        const tb = g.debutCale + jamK * T16; if (tb < pos - 0.02) continue; const when = now + (tb - pos) / vit; const st = ((jamK % 16) + 16) % 16;
        const acc = accs.find((x) => tb >= x.a - 0.02 && tb < x.b); const change = acc && acc.nom !== jamAcc && st % 4 === 0;
        if (jamV.batterie) { const R = RYTHMES[niveauPercu]; const v = (c) => (c === 'x' ? 0.9 : c === 'o' ? 0.3 : 0);
          if (v(R.grave[st])) drums.kick(when, v(R.grave[st])); if (v(R.aigu[st])) drums.snare(when, v(R.aigu[st]) * 0.8); if (v(R.tic[st])) drums.hat(when, v(R.tic[st]) * 0.5);
          if (niveauPercu === 'simple' && st % 2 === 0) drums.hat(when, 0.25); }
        if (acc && jamV.basse && (st === 0 || st === 8 || change)) bass(440 * 2 ** ((36 + acc.r - 69) / 12), when, (T16 * 7) / vit);
        if (acc && jamV.piano && (st === 0 || change)) import('../sampler.js').then(({ accord }) => accord('piano', voicing(acc).map((m) => m + 12), { when, dur: (T16 * 15) / vit, vel: 0.45 }));
        if (acc && st % 4 === 0) jamAcc = acc.nom;
      }
    }
    // La mesure de la grille où en est la tête (qui joue : en noir ; posée : encadrée), et la grille qui défile toute
    // seule pour la garder en vue, sans faire bouger la page. Dans une boucle, c'est sa case dans la boucle.
    function marquerMesure(pos, cl, defiler = true) {
      const g = q('.or-accords')?._grille; if (!g) return; const D = 240 / g.tempo;
      el.querySelectorAll('.or-mes.joue, .or-mes.ici').forEach((b) => b.classList.remove('joue', 'ici'));
      const k = Math.floor((pos - g.debutCale) / D); if (k < 0) return; const mj = q(`.or-mes[data-mes="${g.boucle ? k % g.periode : k}"]`); if (!mj) return;
      mj.classList.add(cl); if (!defiler) return; const cont = mj.parentElement; const rc = cont.getBoundingClientRect(); const rm = mj.getBoundingClientRect();
      if (rm.top < rc.top + 4 || rm.bottom > rc.bottom - 4) cont.scrollTo({ top: cont.scrollTop + (rm.top - rc.top) - 8, behavior: 'smooth' });
    }
    // La tête de lecture au repos : là où on l'a posée sur l'onde (▶ part de là).
    function montrerCurseur() { const t = q('.or-tete'); if (!t || !res) return; t.hidden = false; t.classList.add('pose'); t.style.left = `${(curseur / res.duree) * 100}%`; const p = q('.or-pos'); if (p) p.textContent = `${mmss(curseur)} / ${mmss(res.duree)}`; marquerMesure(curseur, 'ici'); majJeu(curseur, false); }
    function animerTete() {
      if (!tete || !res) return;
      let pos = posDe(tete);
      if (tete.media && tete.boucle && pos >= tete.b - 0.02) { media.currentTime = tete.a; pos = tete.a; }
      if (!tete.boucle && pos >= tete.b) { arrete(); return; }
      pos = Math.max(tete.a, pos); const t = q('.or-tete'); if (t) { t.hidden = false; t.classList.remove('pose'); t.style.left = `${(pos / res.duree) * 100}%`; }
      const p = q('.or-pos'); if (p) p.textContent = `${mmss(pos)} / ${mmss(res.duree)}`;
      marquerMesure(pos, 'joue'); majJeu(pos, true); jam(pos);
      requestAnimationFrame(animerTete);
    }
    // « ■ Arrêter le son » (en bas de l'écran) : la lecture s'arrête, l'analyse reste là.
    const surStop = (ev) => { ev.preventDefault(); arrete(); directStop(); };
    addEventListener('diapason:stop', surStop);

    // Décode la pièce déposée et la fait écouter par l’oreille, en affichant chaque étape.
    let blobCourant = null; let entreeCourante = null; // pour « Mettre dans nos pièces »
    let sonBrut = null; let nomBrut = ''; let blobBrut = null; // le son d'avant « Réduire le bruit »
    async function analyser(arrayBuffer, n, id = null) {
      etat('Je décode la pièce…'); pile = []; bout = null;
      const copie = arrayBuffer.slice(0); let b0 = null; blobCourant = new Blob([copie]); entreeCourante = id; sonBrut = null;
      try { b0 = await decoder(arrayBuffer); } catch (err) {
        // Dernier recours : le lecteur du téléphone sait souvent lire ce que le décodeur refuse. On l'écoute en entier, en silence.
        etatHTML(`Le décodeur de ce navigateur refuse ce fichier${err?.message ? ` (${esc(err.message.slice(0, 80))})` : ''}. <button class="btn small" data-o="parlecteur">▶ Le lire avec le lecteur du téléphone</button> <span class="muted">(il l’écoute en entier, en silence : une minute de mémo = une minute d’attente)</span>`);
        lecteurEnAttente = { copie, n }; return;
      }
      try { await analyserBuf(b0, n); } catch (err) { console.error(err); etat(`Le fichier est lu (${Math.round(b0.duration)} s), mais l’analyse a planté : ${err?.message || err}. Dis-le-moi, avec la longueur du mémo.`); }
    }
    // Décode un fichier audio. Les mémos du Dictaphone en .qta (QuickTime) ont les mêmes boîtes qu'un .m4a :
    // si le décodeur les refuse, on change seulement l'étiquette (« qt » → « M4A ») et on réessaie.
    async function decoder(ab) {
      const copie = ab.slice(0);
      try { return await audio().decodeAudioData(ab); } catch (e1) {
        const v = new Uint8Array(copie);
        if (v.length > 12 && String.fromCharCode(...v.slice(4, 8)) === 'ftyp') {
          v.set([77, 52, 65, 32], 8); // « M4A »
          try { return await audio().decodeAudioData(v.buffer.slice(0)); } catch { /* on garde la première erreur */ }
        }
        throw e1;
      }
    }
    // La chanson analysée reste sur l'appareil : Mots sur la grille la fera jouer sous les paroles (même après un rechargement).
    // Où la voix chante, mesure par mesure (d'après les notes tenues de la voix) : pour caler les paroles d'office.
    function ouChante() {
      if (!voix?.voix || !voix.notes?.length || !cadreG) return null;
      // Une mesure « chante » si des notes tenues de la voix couvrent au moins le tiers de sa durée.
      const n = cadreG.nb || 0; const mes = 4 * cadreG.temps; const cumul = Array(Math.min(160, n)).fill(0);
      voix.notes.forEach((b) => b.occ.forEach((t, k) => { const d = b.occD?.[k] || 0.2; const a = t - cadreG.debutCale; for (let m = Math.max(0, Math.floor(a / mes)); m <= Math.floor((a + d) / mes) && m < cumul.length; m++) cumul[m] += Math.max(0, Math.min(a + d, (m + 1) * mes) - Math.max(a, m * mes)); }));
      return cumul.map((x) => (x / mes >= 0.34 ? 1 : 0));
    }
    // Les notes vraiment chantées (moment, durée, hauteur), pour les montrer sous les paroles.
    // La ligne mélodique entendue, même sans chanteur (pour que l'orchestre de la cathédrale joue la mélodie d'une pièce instrumentale).
    const melodieListe = (max = 1500) => (voix?.notes ? voix.notes.flatMap((b) => b.occ.map((t, k) => [Math.round(t * 100) / 100, Math.round((b.occD?.[k] || 0.2) * 100) / 100, b.m])).sort((x, y) => x[0] - y[0]).slice(0, max) : null);
    const notesListe = (max = 1500) => (voix?.voix && voix.notes ? voix.notes.flatMap((b) => b.occ.map((t, k) => [Math.round(t * 100) / 100, Math.round((b.occD?.[k] || 0.2) * 100) / 100, b.m])).sort((x, y) => x[0] - y[0]).slice(0, max) : null);
    function garderSon() {
      const og = store.get('oreilleGrille', null); if (og) { og.chant = ouChante(); store.set('oreilleGrille', og); } if (blobCourant && res) garderDerniere({ blob: blobCourant, nom, t0: cadreG?.debutCale ?? 0, temps: cadreG?.temps ?? 60 / res.bpm, debuts: cadreG?.debuts || null, at: Date.now(), voix: notesListe(), melo: melodieListe() });
    }
    // Y a-t-il du souffle? On compare les passages les plus calmes aux plus forts (trames de 50 ms).
    function niveauBruit(b) {
      const d = b.getChannelData(0); const n = Math.floor(b.sampleRate * 0.05); const db = [];
      for (let p = 0; p + n < d.length; p += n) { let e = 0; for (let i = p; i < p + n; i += 2) e += d[i] * d[i]; db.push(10 * Math.log10(e / (n / 2) + 1e-12)); }
      db.sort((x, y) => x - y); const bas = db[Math.floor(db.length * 0.1)] ?? -99; const haut = db[Math.floor(db.length * 0.95)] ?? -99;
      return { bas, ecart: haut - bas };
    }
    function conseillerBruit() {
      const b = q('[data-o=debruit]'); if (!b || !orig) return; const nb = niveauBruit(orig);
      const souffle = !sonBrut && nb.bas > -52 && nb.ecart < 38; b.classList.toggle('suggere', souffle);
      if (souffle) etat(`On entend un fond de bruit (${Math.round(nb.bas)} dB dans les silences). « 🧹 Réduire le bruit » devrait aider.`);
      else if (sonBrut) { const avant = niveauBruit(sonBrut); etat(`Bruit réduit : les silences passent de ${Math.round(avant.bas)} dB à ${Math.round(nb.bas)} dB (${Math.round(avant.bas - nb.bas)} dB de moins).`); }
    }
    const majDebruit = () => { const b = q('[data-o=debruit]'); if (b) b.textContent = sonBrut ? '↺ Le son d’origine' : '🧹 Réduire le bruit'; };
    let lecteurEnAttente = null;
    // Lit le fichier avec un élément <audio> (dans le geste, pour iPhone) et capte ce qui en sort.
    async function parLecteur() {
      const { copie, n } = lecteurEnAttente || {}; if (!copie) return; lecteurEnAttente = null;
      const c = audio(); try { await c.resume(); } catch { /* iOS */ }
      const url = URL.createObjectURL(new Blob([copie])); const el2 = new Audio(); el2.src = url; el2.preload = 'auto';
      const srcN = c.createMediaElementSource(el2); const proc = c.createScriptProcessor(4096, 2, 2); const muet = c.createGain(); muet.gain.value = 0;
      const morceaux = [[], []];
      proc.onaudioprocess = (ev) => { if (el2.paused) return; for (let k = 0; k < 2; k++) morceaux[k].push(new Float32Array(ev.inputBuffer.getChannelData(Math.min(k, ev.inputBuffer.numberOfChannels - 1)))); };
      srcN.connect(proc).connect(muet).connect(c.destination);
      const tic = setInterval(() => etat(`Je l’écoute avec le lecteur du téléphone… ${mmss(el2.currentTime)}${isFinite(el2.duration) ? ` / ${mmss(el2.duration)}` : ''}`), 500);
      try { await el2.play(); } catch (err) { clearInterval(tic); etat(`Le lecteur refuse aussi ce fichier (${err?.message || err}). Essaie de le partager depuis le Dictaphone en « Enregistrer dans Fichiers », puis de le choisir ici.`); return; }
      await new Promise((ok) => { el2.onended = ok; el2.onerror = ok; });
      clearInterval(tic); proc.disconnect(); srcN.disconnect(); URL.revokeObjectURL(url);
      const L = morceaux[0].reduce((a, x) => a + x.length, 0);
      if (!L) { etat('Rien n’est sorti du lecteur : ce fichier ne contient peut-être pas de son.'); return; }
      const buf = c.createBuffer(2, L, c.sampleRate);
      for (let k = 0; k < 2; k++) { let o = 0; const d = buf.getChannelData(k); morceaux[k].forEach((m) => { d.set(m, o); o += m.length; }); }
      try { await analyserBuf(buf, n); } catch (err) { console.error(err); etat(`L’analyse a planté : ${err?.message || err}.`); }
    }
    async function analyserBuf(b0, n) {
      arrete(); curseur = 0; nom = n; plage = null; entendus = {}; cadreG = null; corrigees = new Set(); pvoulus = new Set(); ptOuverte = -1; apercu = null; cp = []; cible = -1; cents = 0; voixForcee = false; voulus.clear(); occK = {}; { const r = q('[data-cents]'); if (r) r.value = 0; const lab = q('.or-cents'); if (lab) lab.textContent = '0 ¢'; }
      {
        buf = b0; orig = buf; corr = {}; choisie = null; corrige = true;
        res = await ecouter(buf, etat); diag = diagnostic(res); voix = null;
        etat('');
        montrer();
        accs = await trouverAccords(buf, res.bpm, etat); etat('');
        // L'harmonie s'ajoute au diagnostic : est-ce que les notes s'entendent ensemble, combien d'accords, quelle tonalité.
        { const h = diagnosticHarmonie(accs, res); diag.brille.push(...h.brille); diag.travail.push(...h.travail); montrerDiag(); montrerParties(); dessiner(); }
        montrerAccords();
        voix = await notesVoix(buf, etat); etat('');
        montrerVoix();
        accsEntendus = accs; harmo(true); montrerBords();
        garderSon(); conseillerBruit();
      }
    }
    // Avant ou après la musique (on se parle, on rit, « on la refait? ») : on propose de couper, après écoute.
    function montrerBords() {
      const box = q('.or-bords'); if (!box) return; box.innerHTML = '';
      const bd = res && !accsEntendus?.propose ? bordsMusique(accsEntendus, res.duree) : null; if (!bd) return;
      const avant = bd.debut > 8 ? bd.debut : 0; const apres = res.duree - bd.fin > 4 ? bd.fin : 0;
      if (!avant && !apres) return;
      const ligne = (quoi, a, b) => `<div class="or-bord"><span>${quoi === 'fin' ? `Après <b>${mmss(a)}</b>, la musique s’arrête : ${Math.round(b - a)} s d’autre chose (des voix qui se parlent?).` : `Avant <b>${mmss(b)}</b>, pas encore de musique : ${Math.round(b - a)} s (on se parle, on s’installe?).`}</span>
        <button class="btn small" data-m="bord-ecoute" data-a="${a}" data-b="${b}">▶ L’écouter</button><button class="btn small primary" data-m="bord-couper" data-ba="${a}" data-bb="${b}">✂ ${quoi === 'fin' ? 'Couper la fin' : 'Couper le début'}</button></div>`;
      box.innerHTML = `<div class="or-bords-in"><p><b>🎙️ Autour de la musique</b> <span class="muted small">Le réducteur de bruit enlève un souffle régulier (micro, ventilation), pas des voix qui parlent : celles-là, on les coupe.</span></p>${avant ? ligne('debut', 0, Math.max(0, avant - 0.3)) : ''}${apres ? ligne('fin', Math.min(res.duree, apres + 0.5), res.duree) : ''}</div>`;
    }
    // Une voix seule : des accords proposés sous la mélodie (auto quand l'oreille n'en entend aucun).
    function harmo(auto) {
      const box = q('.or-harmo'); if (!box) return;
      if (!voix?.voix) { box.innerHTML = ''; return; }
      if (auto && !accs?.propose) { const p = harmoniserVoix(voix, res.bpm); if (p?.length) { accs = p; cadreG = null; montrerAccords(); } }
      box.innerHTML = accs?.propose
        ? `<div class="or-harmo-in"><p><b>🎹 Des accords pour ta voix</b> · en ${esc(accs.ton)}. FLIP ne les a pas entendus : il les a choisis pour aller sous ta mélodie, une mesure à la fois. Écoute-les avec « Jouer et regarder », corrige ceux qui ne te plaisent pas dans la grille.</p><div class="ec-row"><button class="btn small" data-o="harmo-autre">↻ D’autres accords</button>${accsEntendus?.length ? '<button class="btn small" data-o="harmo-non">Revenir aux accords entendus</button>' : ''}</div></div>`
        : `<div class="or-harmo-in"><p><b>Ta voix est seule?</b> FLIP peut proposer des accords qui vont sous ta mélodie.</p><div class="ec-row"><button class="btn small primary" data-o="harmo-oui">🎹 Proposer des accords sous ma mélodie</button></div></div>`;
    }
    // Affiche ce que l’oreille a trouvé : tempo, tonalité, parties, conseils.
    function montrer() {
      q('.or-res').hidden = false;
      q('.or-titre').textContent = nom;
      const jouees = res.parties.filter((p) => !p.silence);
      q('.or-faits').innerHTML = [
        ['Durée', mmss(res.duree)], ['Tempo', `${res.bpm} BPM`], ['Tonalité estimée', res.ton],
        ['Parties', `${jouees.length}`], ['Silences', `${res.silences.length}`], ['Moment fort', `<button class="or-t" data-a="${res.momentFort[0]}" data-b="${res.momentFort[1]}">▶ ${mmss(res.momentFort[0])}</button>`],
      ].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')
        + (res.boucle ? `<p class="or-boucle">Boucle trouvée : <button class="or-t" data-a="${res.boucle.a}" data-b="${res.boucle.b}" data-boucle="1" data-bulle="Écouter la boucle, en boucle">▶ de ${mmss(res.boucle.a)} à ${mmss(res.boucle.b)}</button> (${Math.round(res.boucle.b - res.boucle.a)} s), ressemblance ${Math.round(res.boucle.qualite * 100)} %. <button class="or-t" data-wav-a="${res.boucle.a}" data-wav-b="${res.boucle.b}">⬇ WAV</button></p>` : '<p class="or-boucle">Pas de passage assez long pour une boucle.</p>');
      q('[data-o=boucle]').disabled = !res.boucle; q('[data-o=ecrire]').disabled = !res.boucle; q('[data-o=fond]').disabled = !res.boucle;
      const rel = q('[data-o=relais]'); if (rel) rel.disabled = !res.boucle;
      montrerDiag();
      q('.or-voix').innerHTML = '';
      montrerParties(); montrerMonter(); dessiner(); montrerCurseur();
    }
    // Ce que FLIP entend : ce qui brille déjà, ce qui est à retravailler. Chaque repère se touche pour l'écouter ; un
    // « à retravailler » qu'on a fait exprès se coche « c'est voulu » et quitte le rouge (sur l'onde et dans les parties).
    const cleO = (o) => `${o.a}-${o.b}-${o.titre}`;
    const aTravailler = () => (diag?.travail || []).filter((o) => !pvoulus.has(cleO(o)));
    function montrerDiag() {
      const item = (o, cl) => `<li class="${cl}" ${o.a != null ? `data-a="${o.a}" data-b="${o.b}" role="button" tabindex="0"` : ''}><b>${esc(o.titre)}</b><span>${esc(o.quoi)}</span>${o.a != null ? `<small>▶ ${mmss(o.a)} à ${mmss(o.b)} <span class="or-t" data-wav-a="${o.a}" data-wav-b="${o.b}" role="button">⬇ WAV</span></small>` : ''}${cl !== 'ok' ? `<label class="check"><input type="checkbox" data-pvoulu="${esc(cleO(o))}" ${pvoulus.has(cleO(o)) ? 'checked' : ''}> c’est voulu</label>` : ''}</li>`;
      const voulus2 = (diag?.travail || []).filter((o) => pvoulus.has(cleO(o)));
      q('.or-diag').innerHTML = `
        <div class="or-col or-bien"><h3>Ce qui brille déjà</h3><ul>${diag.brille.map((o) => item(o, 'ok')).join('')}</ul></div>
        <div class="or-col or-trav"><h3>À retravailler</h3><ul>${aTravailler().map((o) => item(o, 'tr')).join('') || '<li class="vide"><span>Rien de flagrant dans l’énergie ni la forme. Fiez-vous à vos oreilles pour le reste.</span></li>'}</ul>
          ${voulus2.length ? `<h4 class="or-voulu-t">C’est voulu</h4><ul>${voulus2.map((o) => item(o, 'voulu')).join('')}</ul>` : ''}</div>`;
    }
    // L'énergie de chaque partie, en trois teintes d'un même bleu : plus c'est foncé, plus ça pousse.
    const FORCE = { douce: '#9cc0e8', moyenne: '#4a86cf', forte: '#1d4f8f', silence: '#caccd3' };
    function forceDe(p) {
      if (p.silence) return 'silence';
      const nv = res.parties.filter((x) => !x.silence).map((x) => x.niveau).sort((u, v) => u - v); if (nv.length < 3) return 'moyenne';
      const t1 = nv[Math.floor(nv.length / 3)]; const t2 = nv[Math.floor((2 * nv.length) / 3)];
      return p.niveau < t1 ? 'douce' : p.niveau < t2 ? 'moyenne' : 'forte';
    }
    function montrerParties() {
      const box = q('.or-parties'); if (!res || !box) return; let k = 0;
      const nums = res.parties.map((p) => (p.silence ? 0 : ++k));
      // Ce que l'oreille a trouvé dans chaque partie : la boucle, le moment fort, ce qui brille, ce qui est à retravailler.
      const dans = (o, p) => o.a != null && o.a < p.b - 0.5 && o.b > p.a + 0.5 && o.b - o.a < res.duree * 0.6;
      const marques = (p) => [res.boucle && dans(res.boucle, p) ? '<i class="pt-m boucle">↻ boucle</i>' : '', dans({ a: res.momentFort[0], b: res.momentFort[1] }, p) ? '<i class="pt-m fort">● fort</i>' : '',
        aTravailler().some((o) => dans(o, p)) ? '<i class="pt-m trav">à retravailler</i>' : ''].join('');
      box.innerHTML = `<h3>Les parties <small class="muted">la couleur dit l’énergie : plus c’est foncé, plus ça pousse · touche une partie pour l’écouter et l’accorder à part</small></h3>
        <div class="or-pt-liste">${res.parties.map((p, i) => { const f = forceDe(p); return `<button class="or-pt f-${f} ${cible === i ? 'vise' : ''} ${ptOuverte === i ? 'ouverte' : ''} ${(p.b - p.a) / res.duree < 0.075 ? 'etroit' : ''}" data-pt="${i}" style="left:${((p.a / res.duree) * 100).toFixed(2)}%;width:${(((p.b - p.a) / res.duree) * 100).toFixed(2)}%" title="${p.silence ? 'Silence' : `Partie ${nums[i]}`} · ${mmss(p.a)} – ${mmss(p.b)}">
          <b>${p.silence ? 'silence' : `Partie ${nums[i]}`}</b><small>${mmss(p.a)} – ${mmss(p.b)}</small><em>${p.silence ? '' : f}${cp[i] ? ` · ${cp[i] > 0 ? '+' : ''}${cp[i]} ¢` : ''}</em><span class="pt-ms">${marques(p)}</span></button>`; }).join('')}</div>
        <p class="or-leg2"><span><i style="background:${FORCE.douce}"></i>douce</span><span><i style="background:${FORCE.moyenne}"></i>moyenne</span><span><i style="background:${FORCE.forte}"></i>forte</span><span><i style="background:${FORCE.silence}"></i>silence</span><span><i style="background:#7a4fb3"></i>la boucle ↻</span><span><i style="background:#e07b2c"></i>le moment fort</span><span><i class="lg-hach"></i>à retravailler</span></p>`;
      // La partie ouverte : l'écouter, la boucler, ce que l'oreille en dit (et « c'est voulu »), la monter, l'accorder.
      const p = res.parties[ptOuverte];
      if (p) { const rem = [...(diag?.brille || []).filter((o) => dans(o, p)).map((o) => ['ok', o]), ...(diag?.travail || []).filter((o) => dans(o, p)).map((o) => [pvoulus.has(cleO(o)) ? 'voulu' : 'tr', o])];
        box.insertAdjacentHTML('beforeend', `<div class="or-pt-detail f-${forceDe(p)}"><div class="or-ptd-tete"><b>${p.silence ? 'Silence' : `Partie ${nums[ptOuverte]}`}</b><span class="muted">${mmss(p.a)} – ${mmss(p.b)} · ${Math.round(p.b - p.a)} s${p.silence ? '' : ` · ${forceDe(p)}`}</span><button class="or-t" data-ptx aria-label="Fermer">✕</button></div>
          <div class="ec-row"><button class="btn small" data-a="${p.a}" data-b="${p.b}">▶ Écouter</button><button class="btn small" data-a="${p.a}" data-b="${p.b}" data-boucle="1">↻ En boucle</button><button class="btn small" data-wav-a="${p.a}" data-wav-b="${p.b}">⬇ WAV</button>${p.silence ? '' : '<button class="btn small primary" data-o="morceau">→ Jouer cette partie</button>'}
          ${p.silence ? '<button class="btn small" data-m="avant">Remplir avec ce qui précède</button>' : '<span class="muted small">Elle est choisie sur l’onde : couper, copier, remplir dans la barre au-dessus ; la justesse vise cette partie.</span>'}</div>
          ${rem.length ? `<ul class="or-ptd-rem">${rem.map(([k2, o]) => `<li class="${k2}"><b>${k2 === 'ok' ? '★ ' : ''}${esc(o.titre)}</b><span>${esc(o.quoi)}</span>${k2 !== 'ok' ? `<label class="check"><input type="checkbox" data-pvoulu="${esc(cleO(o))}" ${k2 === 'voulu' ? 'checked' : ''}> c’est voulu</label>` : ''}</li>`).join('')}</ul>` : `<p class="muted small">${p.silence ? 'Un silence : le garder, ou le remplir.' : 'L’oreille n’a rien de particulier à dire sur cette partie.'}</p>`}</div>`); }
      const sel = q('[data-cible]');
      if (sel) { sel.innerHTML = `<option value="-1">toute la prise</option>${res.parties.map((p, i) => (p.silence ? '' : `<option value="${i}">la partie ${nums[i]} (${mmss(p.a)})</option>`)).join('')}`; sel.value = cible; }
    }
    // Les notes retouchées : on fabrique une copie corrigée et c'est elle qu'on entend (et qu'on exporte) ; l'original reste là.
    function appliquer() {
      const on = Object.values(corr).some(Boolean); const pos = tete ? posDe(tete) : null; const t = tete;
      buf = on && corrige && voix?.notes ? corrigerNotes(orig, corr, voix.notes, voix.piste) : orig;
      if (t) { if (t.boucle) joueDe(t.a, t.b, { boucle: true }); else if (pos < t.b) joueDe(pos, t.b); }
      montrerVoix();
    }
    // Les temps de la pièce (la grille des mesures si l'oreille l'a trouvée) : on y cale les coupes pour que le groove tienne.
    function temps() {
      const g = q('.or-accords')?._grille; const T = 60 / (g?.tempo || res.bpm); const l = [];
      if (g) g.mesures.forEach((m) => { for (let k = 0; k < 4; k++) l.push(m.t + k * T); }); else for (let t = 0; t < res.duree; t += T) l.push(t);
      return l;
    }
    const proche = (t) => temps().reduce((x, y) => (Math.abs(y - t) < Math.abs(x - t) ? y : x), t);
    function caler() { if (!plage || !aligner) return; const a = proche(plage.a); let b = proche(plage.b); if (b <= a) b = plage.b; plage = { a: Math.max(0, a), b: Math.min(res.duree, b) }; }
    const nomBase = () => (pile.length ? pile[0].nom : nom);
    function montrerMonter() {
      const box = q('.or-monter'); if (!res || !box) return;
      const hist = pile.length ? `<div class="or-m-hist"><b>Version montée</b> · ${pile.length} changement${pile.length > 1 ? 's' : ''} · l’original reste intact
        <button class="btn small" data-m="annuler">↶ Annuler le dernier</button><button class="btn small" data-m="origine">Revenir à l’original</button>
        <button class="btn small primary" data-m="wav">⬇ La version montée (WAV)</button>${espace.connected ? '<button class="btn small" data-m="mur">Garder au mur</button>' : ''}</div>` : '';
      if (!plage) { box.innerHTML = `<p class="muted or-m-astuce">✂ Glisse sur l’onde pour choisir un passage : l’écouter, le couper, le copier, le coller ailleurs ou remplir un silence.</p>${hist}`; return; }
      const L = plage.b - plage.a;
      box.innerHTML = `<div class="or-m-bar"><b>Passage ${mmss(plage.a)} – ${mmss(plage.b)}</b><span class="muted">${L.toFixed(1).replace('.', ',')} s</span>
        <button class="btn small" data-m="ecouter">▶ Écouter</button>
        <button class="btn small primary" data-o="morceau">→ Jouer ce passage</button>
        <button class="btn small" data-m="couper">✂ Couper</button>
        <button class="btn small" data-m="copier">⧉ Copier</button>
        ${bout ? `<button class="btn small" data-m="coller" data-bulle="Insère le bout copié (${bout.duree.toFixed(1).replace('.', ',')} s) au début du passage choisi.">Coller ici</button><button class="btn small" data-m="remplir" data-bulle="Remplace le passage par le bout copié, répété au besoin. La durée ne change pas.">Remplir avec le bout copié</button>` : ''}
        <button class="btn small" data-m="avant" data-bulle="Remplace le passage (un silence, un raté) par ce qui joue juste avant, de la même longueur. La durée ne change pas.">Remplir avec ce qui précède</button>
        <label class="check"><input type="checkbox" data-aligner ${aligner ? 'checked' : ''}> calé sur les temps</label>
        <button class="btn small" data-m="fermer" aria-label="Oublier ce passage">✕</button></div>${hist}`;
    }
    async function monterAvec(nouveau, quoi) {
      pile.push({ buf, nom }); const n = `${nomBase()} · montée`; await analyserBuf(nouveau, n); toast(`${quoi} Écoute la jonction ; ↶ annule.`); montrerMonter();
    }
    // Sur une voix seule : les meilleures notes, celles à travailler, et l'exercice qui va avec.
    function montrerVoix() {
      const box = q('.or-voix');
      if (!voix?.notes?.length) {
        box.innerHTML = '<p class="muted">Les notes : pour les mesurer une à une, dépose un enregistrement où une seule note sonne à la fois (une voix seule, une mélodie jouée). Dans un mélange d’instruments, la mesure ne serait pas fiable.</p>';
        return;
      }
      // Voix ou instrument : on montre les notes pareil ; seuls les mots changent (chantée / jouée, la voix / l'instrument).
      const inst = voix.instrument && !voixForcee; const fait = inst ? 'jouée' : 'chantée';
      // En or : juste et stable. En rouge : à travailler (sauf si c'est voulu : une note glissée, une couleur exprès).
      const forte = new Set(voix.fortes.map((b) => b.m)); const trav = voix.aTravailler.filter((b) => !voulus.has(b.m));
      const etatDe = (b) => (voulus.has(b.m) ? 'voulu' : forte.has(b.m) ? 'bien' : trav.some((x) => x.m === b.m) ? 'trav' : '');
      const sg = (c) => `${c > 0 ? '+' : ''}${Math.round(c)}`;
      const puce = (b) => `<button class="or-note ${etatDe(b)} ${corr[b.m] ? 'retouche' : ''} ${choisie === b.m ? 'choisie' : ''}" data-note="${b.m}" data-bulle="${esc(`${nomNote(b.m)} : ${fait} ${b.n} fois, ${sg(b.cents)} cents en moyenne${corr[b.m] ? `, retouchée de ${sg(corr[b.m])} cents` : ''}. Touche pour l’entendre.`)}">${nomNote(b.m)}<small>${sg(b.cents)} ¢${corr[b.m] ? ` → ${sg(b.cents + corr[b.m])}` : ''}</small></button>`;
      // Retoucher une note : ± 5 cents, ou d'un coup « → juste ». Seule cette note bouge, partout où elle est chantée.
      const retouche = (b) => `<span class="or-corr" data-bulle="Retoucher ${nomNote(b.m)} : seulement cette note, partout où elle est ${fait}. L’original ne change pas : tu entends une copie retouchée."><button data-corr="${b.m}" data-d="-5" aria-label="5 cents plus bas">−</button><b>${corr[b.m] ? sg(corr[b.m]) : '0'} ¢</b><button data-corr="${b.m}" data-d="5" aria-label="5 cents plus haut">+</button><button class="or-t" data-corr-juste="${b.m}" data-v="${-Math.round(b.cents)}">→ juste</button></span>`;
      const ligne = (b, k) => `<li class="${k}"><button class="or-t" data-note="${b.m}">▶ ${nomNote(b.m)}</button><span>${k === 'bien' ? `juste (${sg(b.cents)} ¢), ${fait} ${b.n} fois` : `${b.cents > 0 ? 'haute' : 'basse'} de ${Math.round(Math.abs(b.cents))} ¢`}</span>${k === 'bien' ? '' : `${k === 'voulu' ? '' : retouche(b)}<label class="check"><input type="checkbox" data-voulu="${b.m}" ${voulus.has(b.m) ? 'checked' : ''}> c’est voulu</label>`}</li>`;
      const moy = Math.round(voix.notes.reduce((s2, b) => s2 + b.cents * b.n, 0) / Math.max(1, voix.notes.reduce((s2, b) => s2 + b.n, 0)));
      const qui = espace.connected ? members() : [];
      box.innerHTML = `
        <h3>${inst ? 'Les notes de l’instrument' : 'Les notes de la voix'} <small class="muted">${voix.nNotes} notes tenues · de la plus grave à la plus aiguë · touche une note pour l’entendre</small></h3>
        ${inst ? `<p class="or-v-inst">On dirait un instrument (${esc(voix.pourquoi)}) : une note à côté, ici, c’est plutôt un accordage à vérifier. Quand plusieurs notes sonnent ensemble, la mesure est approximative. <button class="btn small" data-o="voix-quand-meme">C’est une voix</button></p>` : ''}
        <div class="or-notes">${voix.notes.map(puce).join('')}</div>
        ${(() => { const b = voix.notes.find((x) => x.m === choisie); if (!b) return '<p class="muted or-v-astuce">Touche une note : tu l’entends, et tu peux l’ajuster, au cent près.</p>';
          return `<div class="or-v-choix"><b>${nomNote(b.m)}</b><span>${fait} ${b.n} fois · ${sg(b.cents)} ¢ en moyenne${corr[b.m] ? ` → ${sg(b.cents + corr[b.m])} ¢` : ''}</span>${retouche(b)}<button class="or-t" data-note="${b.m}">▶ Réentendre</button></div>`; })()}
        <div class="or-v-cols">
          <section class="or-v-col bien"><h4>${inst ? 'En or : justes' : 'En or : chez elle'}</h4>${voix.fortes.length ? `<ul class="or-v-l">${voix.fortes.map((b) => ligne(b, 'bien')).join('')}</ul><p class="muted">Justes et stables : une mélodie qui s’y pose sonnera.</p>` : '<p class="muted">Pas encore assez de notes répétées pour le dire.</p>'}</section>
          <section class="or-v-col trav"><h4>En rouge : à travailler</h4>${voix.aTravailler.length ? `<ul class="or-v-l">${voix.aTravailler.map((b) => ligne(b, voulus.has(b.m) ? 'voulu' : 'trav')).join('')}</ul>` : '<p class="muted">Aucune note nettement à côté.</p>'}</section>
        </div>
        ${Object.values(corr).some(Boolean) ? `<div class="or-corr-bar">
          <p><b>Notes retouchées :</b> ${voix.notes.filter((b) => corr[b.m]).map((b) => `${nomNote(b.m)} ${sg(corr[b.m])} ¢`).join(' · ')}. <span class="muted">L’enregistrement d’origine reste intact : la version retouchée est une copie.</span></p>
          <div class="or-ab" role="group" aria-label="Ce qu’on entend"><button class="${corrige ? '' : 'on'}" data-ab="0">L’original</button><button class="${corrige ? 'on' : ''}" data-ab="1">La retouchée</button></div>
          <button class="btn small primary" data-o="retouche-wav">⬇ La prise retouchée (WAV)</button>
          ${espace.connected ? '<button class="btn small" data-o="retouche-mur">Garder la retouchée au mur</button>' : ''}
          <button class="btn small" data-o="retouche-annuler">Tout annuler</button></div>` : ''}
        <div class="or-v-actions">
          ${Math.abs(moy) >= 6 ? `<button class="btn small" data-cents-auto="${-moy}" data-bulle="Toute la voix est en moyenne ${sg(moy)} cents ${moy > 0 ? '(un peu haute)' : '(un peu basse)'} : ce réglage la recale pour l’écoute et les WAV. L’original ne change pas.">Accorder la prise : ${sg(-moy)} ¢</button>` : ''}
          ${trav.length && !inst ? '<a class="btn small" href="#/accord">Voix + piano : les retravailler →</a>' : ''}
          ${qui.length && !inst ? `<span class="or-garder">C’est la voix de ${qui.map((m) => `<button class="btn small" data-o="garder" data-qui="${esc(m)}">${esc(m)}</button>`).join(' ')}</span>` : ''}
        </div>
        <p class="or-src-note muted small">Comment : hauteur mesurée 45 fois par seconde (comme un accordeur) ; une note compte si elle tient 0,14 s. Juste : moins de 12 cents d’écart. Welch, Howard et Rush 1989.</p>`;
    }
    // Les accords trouvés, temps par temps : on les écoute, et on les envoie au studio pour jouer et improviser dessus.
    function montrerAccords() {
      const box = q('.or-accords');
      if (!accs?.length) { q('.or-grille-box').innerHTML = ''; box.innerHTML = '<p class="muted small">Accords : rien de clair à reconnaître ici (trop de batterie ou d’effets, ou pas d’accords tenus).</p>'; return; }
      const ton = res.ton.split(' ou ')[0]; const NOMS = ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
      q('.or-grille-box').innerHTML = (() => { const g = grilleMesures(accs, res.bpm, 4, cadreG, res.bpmFin ? { bpm: res.bpmFin, phase: res.beat0, temps: res.battements } : null); if (!g) return ''; if (!cadreG) { cadreG = { temps: g.temps, debutCale: g.debutCale, nb: g.nb, periode: g.periode, debuts: g.debuts || null };
            // Le tempo recalé sur les changements d'accords est le plus juste : il devient LE tempo de la pièce, partout.
            if (Math.abs(g.tempo - res.bpm) <= res.bpm * 0.07) { res.bpm = g.tempo; const f = [...el.querySelectorAll('.or-faits > div')].find((d) => d.querySelector('small')?.textContent === 'Tempo'); if (f) f.querySelector('b').textContent = `${g.tempo} BPM`; } } box._grille = g; const l = g.boucle || g.mesures;
      // Gardée pour « Mots sur la grille » (Ma voix) : la boucle, ou toute la pièce, mesure par mesure.
      try { const ancien = store.get('oreilleGrille', null); store.set('oreilleGrille', { nom: typeof nom === 'string' ? nom : '', bpm: g.tempo, mesures: g.mesures.slice(0, 160).map((x) => x.cases), boucle: g.boucle ? g.boucle.map((x) => x.cases) : null, t0: g.debutCale, temps: g.temps, debuts: g.debuts ? g.debuts.slice(0, 161).map((x) => Math.round(x * 1000) / 1000) : null, tempos: g.tempos || null, at: Date.now(), ton: res?.ton ? String(res.ton).split(' ou ')[0] : null, propose: !!accs.propose, chant: ancien?.nom === nom ? ancien.chant || null : null }); } catch { /* rien */ }
          return `<div class="or-grille"><div class="or-grille-t"><h4>La grille</h4><span>${g.tempos ? `le tempo bouge : ${g.tempos[0]} à ${g.tempos[1]} BPM` : `${res.bpm} BPM`} · 4 temps par mesure${g.periode ? ` · <span class="or-rep">‖: ${g.periode} mesure${g.periode > 1 ? 's' : ''} qui reviennent ${g.tours} fois :‖</span>` : ''}</span><button class="btn small or-etsi" data-o="etsi" data-bulle="Une mesure au hasard, une autre couleur d’accord, entendue tout de suite dans le son. Rien ne change tant que tu n’approuves pas.">🎲 Et si… ?</button></div>
            <div class="or-mesures">${l.map((x, i) => { const segs = []; x.cases.forEach((c) => { if (c) segs.push({ c, n: 1 }); else if (segs.length) segs[segs.length - 1].n++; else segs.push({ c: '—', n: 1 }); });
              return `<button class="or-mes n${segs.length} ${g.periode && i === 0 ? 'rep-a' : ''} ${g.periode && i === l.length - 1 ? 'rep-b' : ''} ${corrigee(i, x, g) ? 'corrigee' : ''}" data-mes="${i}" data-t="${x.t}" title="Mesure ${g.boucle ? i + 1 : x.m} · ${mmss(x.t)}"><small>${g.boucle ? i + 1 : x.m}</small><span class="or-bts">${temps4(x)}</span></button>`; }).join('')}</div>
            <div class="or-edit" hidden></div>
            <p class="or-leg-g muted small">Touche une mesure pour l’entendre et la corriger. <span class="or-leg-c">✎ en jaune</span> : une mesure que tu as corrigée.</p>
            <div class="ec-row"><button class="btn small" data-o="grille-copier">Copier la grille</button><button class="btn small" data-o="grille-txt">⬇ La grille (texte)</button></div></div>`; })();
      jeuLigne = -1; jeuCle = ''; if (!tete) { marquerMesure(curseur, 'ici', false); setTimeout(() => majJeu(curseur, false), 0); }
      box.innerHTML = `<details class="or-acc-tous"><summary>Tous les accords, un par un <small class="muted">${accs.length} changements · touche un accord pour l’écouter</small></summary>
        <div class="or-acc-liste">${accs.map((a, i) => `<button class="or-acc" data-acc="${i}" title="${mmss(a.a)} · ${a.temps} temps"><b>${esc(a.nom)}</b>${clavierDe(a.r, a.q, { compact: true })}<small>${mmss(a.a)}</small></button>`).join('')}</div></details>
        <div class="ec-row"><button class="btn primary" data-o="studio">Jouer avec ces accords →</button><span class="muted small">Les 8 premiers changements, avec leur durée, deviennent « Mes accords ». La tonalité estimée (${esc(ton)}) colore le clavier.</span></div>`;
      box._noms = NOMS;
    }
    // Les mesures réelles derrière la case i de la grille : la mesure elle-même, ou, quand la grille montre la boucle,
    // chacune de ses reprises qui jouait la même chose.
    const reprises = (i, g) => (g.boucle ? g.mesures.filter((m, k) => k % g.periode === i && m.cle === g.boucle[i].cle) : [g.mesures[i]]);
    // Une mesure dont on a changé l'accord (dans la grille écrite) : elle se voit.
    const corrigee = (i) => corrigees.has(i);
    // Les touches de l'accord, en petit, sous son nom dans la grille : on voit ce qui se joue dans chaque mesure.
    const RQ = new Map(); NOTES_FR.forEach((_, r) => SORTES_ACCORD.forEach((q2) => RQ.set(nomAccord(r, q2), [r, q2])));
    const touches = (nm) => { const x = RQ.get(nm); return x ? `<span class="or-kb">${clavierDe(x[0], x[1], { compact: true })}</span>` : ''; };
    // Une mesure = 4 temps égaux, toujours : l'accord qui commence sur un temps y est écrit ; un temps où il continue
    // porte un trait ; un temps sans accord, un point. Avec la guitare, la version simple s'écrit dessous.
    const simpleDe = (nm) => { const x = RQ.get(nm); return x ? nomSimple(x[0], x[1]) : ''; };
    const temps4 = (x) => x.cases.map((c) => (c && c !== '—' ? `<span class="bt dep">${joli(c)}${simplifie ? `<em class="gt-nom">${esc(simpleDe(c))}</em>` : ''}</span>` : c === '' ? '<span class="bt tenu"><i></i></span>' : '<span class="bt vide">·</span>')).join('');
    // Un nom d'accord lisible : la note en gros, sa sorte en petit, comme sur une partition (Si + maj7).
    const joli = (nm) => { const r = [...NOTES_FR].sort((u, v) => v.length - u.length).find((n) => nm.startsWith(n)) || ''; return `<span class="nm"><b>${esc(r)}</b>${nm.slice(r.length) ? `<sup>${esc(nm.slice(r.length))}</sup>` : ''}</span>`; };
    // Et si… ? D'autres couleurs pour le même moment, seulement celles qu'on peut vraiment faire dans le son
    // (des notes à déplacer, aucune à inventer).
    function variantes(a) {
      const v = []; const add = (r, q, mot) => { r = ((r % 12) + 12) % 12; if (r === a.r && q === a.q) return; const pl = plan(a, { r, q }); if (!Object.keys(pl.dep).length || pl.manque.length || v.some((x) => x.r === r && x.q === q)) return; v.push({ r, q, mot }); };
      const maj = ['M', 'maj7', '7', 'sus2', 'sus4'].includes(a.q);
      if (a.q === 'M') add(a.r, 'm', 'plus sombre'); if (a.q === 'm') add(a.r, 'M', 'plus lumineux');
      if (a.q === 'maj7') add(a.r, 'm7', 'plus sombre'); if (a.q === 'm7') add(a.r, 'maj7', 'plus lumineux'); if (a.q === '7') add(a.r, 'm7', 'plus doux');
      add(a.r, 'sus4', 'suspendu'); add(a.r, 'sus2', 'en apesanteur');
      if (maj) { add(a.r + 9, 'm', 'son cousin mélancolique'); add(a.r + 4, 'm', 'en clair-obscur'); } else { add(a.r + 3, 'M', 'son cousin lumineux'); add(a.r + 8, 'M', 'grand et chaud'); }
      add(a.r + 5, a.q === 'm' || a.q === 'm7' ? 'm' : 'M', 'qui s’éloigne'); add(a.r + 7, 'M', 'qui pousse en avant');
      return v.slice(0, 6);
    }
    // Corriger un accord de la grille : on entend la mesure (le vrai son), on choisit la bonne note et la bonne sorte ;
    // la grille, l'onde et « Jouer avec ces accords » suivent tout de suite.
    function editer(i) {
      const g = q('.or-accords')._grille; const box = q('.or-edit'); if (!g || !box) return; const x = (g.boucle || g.mesures)[i]; const fin = x.t + 240 / g.tempo;
      const dedans = accs.filter((a) => a.b > x.t + 0.05 && a.a < fin - 0.05); const part = (a) => Math.min(a.b, fin) - Math.max(a.a, x.t); const cur = [...dedans].sort((u, v) => part(v) - part(u))[0] || { r: 0, q: 'M' };
      // L'accord entendu au départ (avant toute correction) : c'est lui qu'on déplace dans le son.
      if (!entendus[i]) entendus[i] = { r: cur.r, q: cur.q, nom: dedans.map((a) => a.nom).join(' → ') || 'rien de clair' };
      box.hidden = false; box.dataset.i = i; const anc = entendus[i];
      const pl = plan(anc, cur); const change = anc.r !== cur.r || anc.q !== cur.q;
      const N2 = (pc) => NOTES_FR[pc];
      const dit = Object.entries(pl.dep).map(([pc, d]) => `${N2(+pc)} → ${N2((+pc + d + 12) % 12)}`).join(', ');
      box.innerHTML = `<div class="or-ed-tete"><b>Mesure ${g.boucle ? i + 1 : x.m}</b><span class="muted">${mmss(x.t)}</span><span>L’oreille a cru entendre <b>${esc(anc.nom)}</b></span>${g.boucle && reprises(i, g).length > 1 ? `<span class="muted">· cette mesure revient ${reprises(i, g).length} fois dans la boucle : la correction vaut pour chaque reprise</span>` : ''}</div>
        <div class="or-ed-choix"><label>Pour toi, c’est <select data-ed="r">${NOTES_FR.map((n, k) => `<option value="${k}" ${k === cur.r ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <select data-ed="q" aria-label="La sorte d’accord">${SORTES_ACCORD.map((k) => `<option value="${k}" ${k === cur.q ? 'selected' : ''}>${k === 'M' ? 'majeur' : k === 'm' ? 'mineur' : k}</option>`).join('')}</select>
        <button class="btn small" data-ed-ecoute>♪ L’accord seul, au piano</button></div>
        ${(() => { const vs = variantes(anc); return vs.length ? `<div class="or-ed-etsi"><b>Et si… ?</b> <span class="muted">touche une couleur : tu l’entends au piano, par-dessus la vraie mesure</span><div class="or-etsi-l">${vs.map((v) => `<button class="or-var ${v.r === cur.r && v.q === cur.q ? 'on' : ''}" data-var="${v.r},${v.q}"><b>${joli(nomAccord(v.r, v.q))}</b><small>${esc(v.mot)}</small></button>`).join('')}</div></div>` : ''; })()}
        ${change ? `<div class="or-ed-son">
          <p>${dit ? `Dans le son, je déplacerais : <b>${esc(dit)}</b>, pendant cette mesure seulement.` : 'Ces deux accords ont les mêmes notes : rien à déplacer dans le son.'}${pl.manque.length ? ` <span class="muted">(${pl.manque.map(N2).join(', ')} n’est pas joué dans l’enregistrement : je ne peux pas l’inventer.)</span>` : ''}</p>
          <div class="or-ab-row"><button class="btn small" data-a="${x.t}" data-b="${fin}">▶ Avant : le son enregistré</button>${dit ? `<button class="btn small" data-ed-apres>▶ Après : corrigé dans le son</button><button class="btn small primary" data-ed-ok>✓ J’approuve : c’est mon nouvel enregistrement</button>` : ''}</div>
          <p class="muted small">Approuver fait une nouvelle version, réanalysée ; ↶ Annuler et l’original restent là.</p></div>`
        : `<div class="or-ab-row"><button class="btn small" data-a="${x.t}" data-b="${fin}">▶ Réentendre la mesure</button></div><p class="muted small">Choisis l’accord juste : la grille suit tout de suite, et tu pourras aussi le corriger dans le son.</p>`}`;
    }
    // La justesse : toute la prise un peu plus haut ou plus bas. Ce qui joue repart au même endroit, recalé.
    function regler(c) {
      c = Math.max(-50, Math.min(50, Math.round(c))); if (cible < 0) cents = c; else cp[cible] = c;
      const r = q('[data-cents]'); if (r) r.value = c;
      const lab = q('.or-cents'); if (lab) lab.textContent = `${c > 0 ? '+' : ''}${c} ¢`;
      montrerParties();
      if (tete && res) { const pos = posDe(tete); const { a, b, boucle } = tete; if (boucle) joueDe(a, b, { boucle: true }); else if (pos < b) joueDe(pos, b); }
    }
    el.addEventListener('input', (e) => { if (e.target.matches('[data-cents]')) regler(+e.target.value); });
    // Choisir ce qu'on accorde : toute la prise, ou une partie (une partie plus basse que les autres, par exemple).
    function viser(i) { cible = i; const v = i < 0 ? cents : (cp[i] || 0); const r = q('[data-cents]'); if (r) r.value = v; const lab = q('.or-cents'); if (lab) lab.textContent = `${v > 0 ? '+' : ''}${v} ¢`; const sl = q('[data-cible]'); if (sl) sl.value = i; montrerParties(); }
    el.addEventListener('change', (e) => {
      if (e.target.matches('[data-pvoulu]')) { const k2 = e.target.dataset.pvoulu; if (e.target.checked) pvoulus.add(k2); else pvoulus.delete(k2); montrerDiag(); montrerParties(); dessiner(); return; }
      if (e.target.matches('[data-jam]')) { jamV[e.target.dataset.jam] = e.target.checked; store.set('oreilleJam', jamV); if (gainChanson) gainChanson.gain.value = jamV.chanson ? 1 : 0; jamK = null; return; }
      if (e.target.matches('[data-simple]')) { simplifie = e.target.checked; store.set('oreilleSimple', simplifie); jeuLigne = -1; jeuCle = ''; montrerAccords(); majJeu(tete ? posDe(tete) : curseur, !!tete); return; }
      if (e.target.matches('[data-jvoir]')) { const set = voirJ(); if (e.target.checked) set.add(e.target.dataset.jvoir); else set.delete(e.target.dataset.jvoir); store.set('kbVoir3', [...set]); jeuCle = ''; majJeu(tete ? posDe(tete) : curseur, !!tete); return; }
      if (e.target.matches('[data-vitesse]')) { vitesse = +e.target.value; if (tete && res) { const pos = posDe(tete); const { a, b, boucle } = tete; if (tete.media && vitesse !== 1) media.playbackRate = vitesse; else joueDe(boucle ? a : pos, b, { boucle }); } toast(vitesse === 1 ? 'Vitesse normale.' : `Ralenti à ${Math.round(vitesse * 100)} % : même hauteur, plus lent.`); return; }
      if (e.target.matches('[data-aligner]')) { aligner = e.target.checked; if (aligner) { caler(); montrerMonter(); dessiner(); } return; }
      if (e.target.matches('[data-cible]')) { viser(+e.target.value); return; }
      const vl = e.target.dataset.voulu; if (vl != null) { if (e.target.checked) voulus.add(+vl); else voulus.delete(+vl); montrerVoix(); return; }
      const k = e.target.dataset.ed; if (!k) return; const box = q('.or-edit'); const i = +box.dataset.i; const g = q('.or-accords')._grille; const x = (g.boucle || g.mesures)[i]; const fin = x.t + 240 / g.tempo;
      const rr = +box.querySelector('[data-ed=r]').value; const qq = box.querySelector('[data-ed=q]').value; const nm = nomAccord(rr, qq);
      // Les accords de cette mesure deviennent le bon ; s'il n'y en avait pas, on en pose un.
      const dedans = accs.filter((a) => a.b > x.t + 0.05 && a.a < fin - 0.05);
      // Seulement cette mesure (et ses reprises, dans une boucle) : un accord qui déborde sur les voisines est coupé à
      // ses bords, les voisines gardent le leur.
      const tps = (u, v) => Math.max(1, Math.round((v - u) / (60 / g.tempo))); const D = 240 / g.tempo;
      reprises(i, g).forEach((y) => { const f2 = y.t + D; const dans = accs.filter((a) => a.b > y.t + 0.05 && a.a < f2 - 0.05);
        const garde = accs.filter((a) => !dans.includes(a)); const morceaux = [];
        dans.forEach((a) => { if (a.a < y.t - 0.05) morceaux.push({ ...a, b: y.t, temps: tps(a.a, y.t) }); if (a.b > f2 + 0.05) morceaux.push({ ...a, a: f2, temps: tps(f2, a.b) }); });
        accs.splice(0, accs.length, ...garde, ...morceaux, { r: rr, q: qq, nom: nm, a: y.t, b: f2, temps: 4 }); accs.sort((u, v) => u.a - v.a); });
      corrigees.add(i); montrerAccords(); dessiner(); editer(i); q(`.or-mes[data-mes="${i}"]`)?.classList.add('choisie'); toast(`Mesure corrigée : ${nm}.`);
    });
    // Dessine l’énergie de la pièce et ses parties dans le temps.
    function dessiner() {
      if (!res) return;
      const { ctx, w, h } = cv;
      const X = (t) => (t / res.duree) * w;
      ctx.clearRect(0, 0, w, h);
      res.parties.forEach((p) => { ctx.fillStyle = p.silence ? 'rgba(27,25,21,.05)' : `${FORCE[forceDe(p)]}22`; ctx.fillRect(X(p.a), 0, X(p.b) - X(p.a), h); ctx.fillStyle = 'rgba(27,25,21,.35)'; ctx.fillRect(X(p.a), 0, 1, h); });
      if (res.boucle) { ctx.fillStyle = 'rgba(122,79,179,.16)'; ctx.fillRect(X(res.boucle.a), 0, X(res.boucle.b) - X(res.boucle.a), h); }
      // À retravailler : hachuré, pour qu'on le voie sans le confondre avec les parties.
      aTravailler().filter((o) => o.a != null && o.b - o.a < res.duree * 0.6).forEach((o) => {
        ctx.save(); ctx.beginPath(); ctx.rect(X(o.a), 0, X(o.b) - X(o.a), h); ctx.clip();
        ctx.strokeStyle = 'rgba(217,58,36,.45)'; ctx.lineWidth = 1.5;
        for (let x = X(o.a) - h; x < X(o.b); x += 8) { ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + h, 0); ctx.stroke(); }
        ctx.restore();
      });
      // L'énergie, colorée par ce que l'oreille a trouvé : chaque partie selon son énergie (bleu pâle à foncé), la boucle en or, le moment fort en
      // orange, ce qui est à retravailler en rouge, les silences pâles.
      const lo = Math.max(...res.db) - 50; const onde = new Path2D(); onde.moveTo(0, h - 18);
      for (let i = 0; i < res.db.length; i += 2) onde.lineTo((i / res.db.length) * w, h - 18 - Math.max(0, (res.db[i] - lo) / 50) * (h - 34));
      onde.lineTo(w, h - 18); onde.closePath();
      const zone = (a, b, coul) => { ctx.save(); ctx.beginPath(); ctx.rect(X(a), 0, X(b) - X(a), h); ctx.clip(); ctx.fillStyle = coul; ctx.fill(onde); ctx.restore(); };
      res.parties.forEach((p) => zone(p.a, p.b, FORCE[forceDe(p)]));
      if (res.boucle) zone(res.boucle.a, res.boucle.b, '#7a4fb3');
      zone(res.momentFort[0], res.momentFort[1], '#e07b2c');
      aTravailler().filter((o) => o.a != null && o.b - o.a < res.duree * 0.6).forEach((o) => zone(o.a, o.b, '#d93a24'));
      // Les accords de la grille, sous l'onde (ils changent tout de suite quand on les corrige).
      const g = q('.or-accords')?._grille;
      if (g) { ctx.font = '600 12px "Atkinson Hyperlegible", sans-serif'; ctx.fillStyle = '#1d1a15'; let dernier = -99; g.mesures.forEach((m) => { const nm = m.cases.find((x) => x && x !== '—'); const x = X(m.t); if (nm && x > dernier + 6) { ctx.fillText(nm, x + 2, h - 4); dernier = x + 2 + ctx.measureText(nm).width; } }); }
      if (plage) { ctx.fillStyle = 'rgba(29,26,21,.22)'; ctx.fillRect(X(plage.a), 0, X(plage.b) - X(plage.a), h); ctx.fillStyle = '#1d1a15'; ctx.fillRect(X(plage.a) - 1, 0, 3, h); ctx.fillRect(X(plage.b) - 1, 0, 3, h); }
      ctx.fillStyle = '#d93a24'; const mx = X(res.momentFort[0] + 5); ctx.beginPath(); ctx.arc(mx, 10, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6d655a'; ctx.font = '12px "Atkinson Hyperlegible", sans-serif';
      for (let t = 0; t < res.duree; t += 30) ctx.fillText(mmss(t), X(t) + 3, 13);
    }
    const joueDe = (a, b, { boucle = false } = {}) => {
      arrete(); const c = audio(); a = Math.max(0, a); b = Math.min(buf.duration, Math.max(a + 0.05, b)); // jamais avant le début ni après la fin
      // Un départ prévu (le fichier se prépare encore) ne part jamais en retard, après un arrêt ou une autre écoute.
      if (vitesse !== 1) { const m = lecteurLent(); const jeton = ++mediaJeton; const go = () => { if (jeton !== mediaJeton || !tete?.media) return; m.currentTime = a; m.playbackRate = vitesse; m.play().catch(() => {}); };
        if (m.readyState >= 1) go(); else { m.muted = true; m.play().catch(() => {}); m.addEventListener('loadedmetadata', () => { m.muted = false; go(); }, { once: true }); } // iPhone : play() pendant le toucher, sinon muet
        tete = { media: true, a, b, boucle }; const l = q('[data-o=lire]'); if (l) l.textContent = '■ Arrêter'; requestAnimationFrame(animerTete); return; }
      const t0 = c.currentTime + 0.05; let segs;
      if (boucle) { segs = [{ a, b, r: rate(a) }]; stopBoucle = boucler(c, buf, { a, b }, sortieChanson(), 0.12, segs[0].r); }
      else {
        // Un segment par partie traversée : chacune garde sa justesse, la vitesse change pile à la frontière.
        const bornes = [a, ...res.parties.map((p) => p.b).filter((x) => x > a + 0.01 && x < b - 0.01), b];
        segs = bornes.slice(0, -1).map((x, k) => ({ a: x, b: bornes[k + 1], r: rate(x + 0.02) }));
        const src = c.createBufferSource(); src.buffer = buf; let w = t0; segs.forEach((g) => { src.playbackRate.setValueAtTime(g.r, w); w += (g.b - g.a) / g.r; });
        src.connect(sortieChanson()); src.start(t0, a, b - a); lecture = src;
      }
      tete = { t0, a, b, boucle, segs }; const l = q('[data-o=lire]'); if (l) l.textContent = '■ Arrêter'; requestAnimationFrame(animerTete);
    };
    // L'oreille en direct : le micro passe dans un analyseur ; 15 fois par seconde, l'accord qui tient, la note la plus
    // présente et sa justesse ; un accord qui dure plus d'un quart de seconde entre dans le fil. Tout est enregistré en
    // même temps, pour l'analyse complète ensuite.
    let direct = null;
    function directStop() {
      if (!direct) return; const d = direct; direct = null; cancelAnimationFrame(d.raf); try { d.rec?.state !== 'inactive' && d.rec?.stop(); } catch { /* déjà arrêté */ }
      d.flux.getTracks().forEach((t) => t.stop()); try { d.src.disconnect(); } catch { /* déjà débranché */ }
      const b = q('[data-o=direct]'); if (b) { b.textContent = '🎧 Écouter en direct'; b.classList.remove('on'); }
      return d;
    }
    async function directStart() {
      if (direct) { directStop(); q('.or-direct').hidden = true; return; }
      let flux; try { flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch { toast('Micro refusé : autorise-le dans la barre d’adresse (ou Réglages → Safari → Micro, sur iPhone).'); return; }
      arrete(); const c = audio(); await c.resume?.(); const src = c.createMediaStreamSource(flux); const an = c.createAnalyser(); an.fftSize = 8192; an.smoothingTimeConstant = 0.6; src.connect(an);
      const morceaux = []; let rec = null; try { rec = new MediaRecorder(flux); rec.ondataavailable = (ev) => ev.data.size && morceaux.push(ev.data); rec.start(1000); } catch { rec = null; }
      direct = { flux, src, an, rec, morceaux, t0: performance.now(), dern: 0, ch: new Float64Array(12), cand: null, candN: 0, acc: null, fil: [], raf: 0 };
      const box = q('.or-direct'); box.hidden = false; const b = q('[data-o=direct]'); b.textContent = '■ Arrêter l’écoute'; b.classList.add('on');
      if (!box._kb) box._kb = keyboard(q('.od-kb'), { from: 48, to: 76 });
      q('.od-fil').innerHTML = ''; box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const db = new Float32Array(an.frequencyBinCount); const td = new Float32Array(an.fftSize);
      const tour = (now) => {
        if (!direct) return; const d = direct; d.raf = requestAnimationFrame(tour);
        if (now - d.dern < 66) return; d.dern = now;
        an.getFloatFrequencyData(db); an.getFloatTimeDomainData(td);
        let e = 0; for (let i = 0; i < 2048; i++) e += td[i] * td[i]; const niv = Math.min(1, Math.sqrt(e / 2048) * 6);
        q('.od-niv i').style.width = `${Math.round(niv * 100)}%`; const sec = (now - d.t0) / 1000; q('.od-duree').textContent = mmss(sec);
        // L'accord : la chroma lissée sur un instant ; il doit tenir 4 images (un quart de seconde) pour changer.
        const ch = chromaDuSpectre(db, c.sampleRate, an.fftSize); for (let k = 0; k < 12; k++) d.ch[k] = d.ch[k] * 0.55 + ch[k] * 0.45;
        const a = niv > 0.04 ? accordDuChroma(d.ch) : null; const nom = a?.nom || '';
        if (nom === d.cand) d.candN++; else { d.cand = nom; d.candN = 1; }
        if (d.candN === 4 && nom !== (d.acc?.nom || '')) {
          d.acc = a; const derniere = d.fil[d.fil.length - 1]; if (derniere) derniere.fin = sec;
          if (a) d.fil.push({ nom, r: a.r, q: a.q, t: sec, fin: null });
          q('.od-acc b').innerHTML = a ? joli(nom) : '—'; q('.od-gt').textContent = a ? `guitare : ${nomSimple(a.r, a.q)}` : '';
          box._kb.keys.forEach((k, m) => { const on = a && (IVS[a.q] || IVS.M).some((iv) => (m - a.r - iv) % 12 === 0 && m >= 48 + a.r && m < 48 + a.r + 12); k.classList.toggle('k-jeu', !!on); k.classList.toggle('k-jeu-r', !!a && m === 48 + a.r); });
          q('.od-fil').innerHTML = d.fil.slice(-16).map((x, i, l) => `<span class="od-f ${i === l.length - 1 ? 'ici' : ''}">${joli(x.nom)}<small>${x.fin ? `${(x.fin - x.t).toFixed(1).replace('.', ',')} s` : '…'}</small></span>`).join('');
        }
        // La note : sa hauteur et sa justesse, comme un accordeur.
        const m = hauteurDirecte(td, c.sampleRate);
        box._kb.keys.forEach((k) => k.classList.remove('k-note'));
        if (m != null) { const r = Math.round(m); const ce = Math.round((m - r) * 100); q('.od-note b').textContent = nomNote(r);
          q('.od-aig i').style.left = `${50 + ce}%`; q('.od-aig').classList.toggle('juste', Math.abs(ce) <= 12);
          q('.od-cents').textContent = Math.abs(ce) <= 12 ? `juste (${ce > 0 ? '+' : ''}${ce} ¢)` : `${ce > 0 ? 'un peu haut' : 'un peu bas'} : ${ce > 0 ? '+' : ''}${ce} ¢`; box._kb.keys.get(r)?.classList.add('k-note'); }
      };
      direct.raf = requestAnimationFrame(tour);
    }
    // 🎹 L'oreille en direct, au clavier MIDI : chaque touche est vue exactement (pas besoin du micro). Les notes tenues
    // font l'accord ; toutes les notes jouées, pondérées par leur durée, font la tonalité. Le clavier USB peut jouer
    // GarageBand en même temps (le Mac partage le MIDI) : L'oreille regarde, GarageBand fait le son.
    let mdir = null;
    function midiStop() {
      if (!mdir) return; const d = mdir; mdir = null; clearInterval(d.tic);
      d.entrees.forEach((i) => i.removeEventListener('midimessage', d.recoit)); if (d.acces) d.acces.onstatechange = null;
      const b = q('[data-o=midi-direct]'); if (b) { b.textContent = '🎹 Mon clavier MIDI'; b.classList.remove('on'); }
      q('.od-midi').hidden = true; q('.od-midi-act').hidden = true; q('.od-midi-aide').hidden = true; q('.od-micro-aide').hidden = false; q('[data-o=direct-analyser]').hidden = false; q('.od-note small').textContent = 'la note la plus présente';
      return d;
    }
    async function midiStart() {
      if (mdir) { midiStop(); q('.or-direct').hidden = true; return; }
      if (!navigator.requestMIDIAccess) { toast(/Safari/.test(navigator.userAgent) && !/Chrome|Edg|Firefox/.test(navigator.userAgent) ? 'Safari ne lit pas les claviers MIDI : ouvre FLIP dans Chrome sur ton Mac.' : 'Ce navigateur ne lit pas le MIDI : essaie Chrome.'); return; }
      let acces; try { acces = await navigator.requestMIDIAccess(); } catch { toast('Accès au MIDI refusé : autorise-le dans la barre d’adresse.'); return; }
      if (direct) directStop();
      arrete(); audio().resume?.();
      const box = q('.or-direct'); box.hidden = false; q('.od-tete h2').textContent = 'En direct · mon clavier';
      q('.od-midi').hidden = false; q('.od-midi-act').hidden = false; q('.od-midi-aide').hidden = false; q('.od-micro-aide').hidden = true; q('[data-o=direct-analyser]').hidden = true; q('.od-note small').textContent = 'la dernière note';
      q('.od-cents').textContent = 'au clavier, toujours juste'; q('.od-aig').hidden = true;
      if (!box._kb) box._kb = keyboard(q('.od-kb'), { from: 48, to: 76 });
      const b = q('[data-o=midi-direct]'); b.textContent = '■ Arrêter mon clavier'; b.classList.add('on');
      if (store.get('oreilleMidiSon', true)) import('../midi-son.js').then((m) => !m.midiSonActif() && m.midiSon(true, { silencieux: true }));
      const d = mdir = { acces, entrees: [], tenues: new Map(), poids: new Float64Array(12), fil: [], acc: null, t0: performance.now(), dern: 0, tic: 0, recoit: null };
      d.recoit = (e) => {
        const [st, n, v] = e.data; const cmd = st & 0xf0; const t = performance.now();
        if (cmd === 0x90 && v > 0) { d.tenues.set(n, t); d.dern = n; q('.od-note b').textContent = nomNote(n); }
        else if (cmd === 0x80 || (cmd === 0x90 && v === 0)) { const t0 = d.tenues.get(n); if (t0 != null) { d.poids[n % 12] += Math.min(4, (t - t0) / 1000) + 0.15; d.tenues.delete(n); } }
        else return;
        peindre();
      };
      const brancher = () => { d.entrees.forEach((i) => i.removeEventListener('midimessage', d.recoit)); d.entrees = [...acces.inputs.values()]; d.entrees.forEach((i) => i.addEventListener('midimessage', d.recoit)); q('.od-duree').textContent = d.entrees.length ? d.entrees.map((i) => i.name).join(', ') : 'branche ton clavier (USB)'; };
      acces.onstatechange = () => mdir === d && brancher(); brancher();
      q('.od-fil').innerHTML = '<span class="muted small">Joue un accord (3 notes ou plus) : il s’inscrit ici.</span>'; box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // Un accord entre dans le fil s'il tient un sixième de seconde (pas au passage d'un arpège rapide).
      let cand = ''; let candT = 0;
      d.tic = setInterval(() => {
        if (mdir !== d) return; const now = performance.now(); const sec = (now - d.t0) / 1000;
        const notes = [...d.tenues.keys()]; let a = null;
        if (notes.length >= 2) { const ch = new Array(12).fill(0); notes.forEach((m) => { ch[m % 12] += 1; }); ch[Math.min(...notes) % 12] += 0.6; a = accordDuChroma(ch); }
        const nom = a?.nom || ''; if (nom !== cand) { cand = nom; candT = now; }
        if (a && now - candT > 160 && nom !== (d.acc?.nom || '')) {
          d.acc = a; const der = d.fil[d.fil.length - 1]; if (der && !der.fin) der.fin = sec; d.fil.push({ nom, r: a.r, q: a.q, t: sec, fin: null });
          q('.od-acc b').innerHTML = joli(nom); q('.od-gt').textContent = `guitare : ${nomSimple(a.r, a.q)}`;
          q('.od-fil').innerHTML = d.fil.slice(-16).map((x, i, l) => `<span class="od-f ${i === l.length - 1 ? 'ici' : ''}">${joli(x.nom)}<small>${x.fin ? `${(x.fin - x.t).toFixed(1).replace('.', ',')} s` : '…'}</small></span>`).join('');
        }
        if (!notes.length && d.acc) { const der = d.fil[d.fil.length - 1]; if (der && !der.fin) der.fin = sec; }
        const cle = cleMidi(d); if (cle) q('.od-cle').innerHTML = `<b>Tonalité : ${esc(cle.nom)}</b> · la gamme : ${cle.gamme.map(esc).join(' · ')}`;
      }, 50);
      function peindre() {
        const notes = new Set(d.tenues.keys()); const a = d.acc;
        box._kb.keys.forEach((k, m) => { k.classList.toggle('k-note', notes.has(m) || [...notes].some((n) => n < 48 || n > 76 ? (n - m) % 12 === 0 && false : false)); k.classList.toggle('k-jeu', !!a && notes.size > 1 && (IVS[a.q] || IVS.M).some((iv) => (m - a.r - iv) % 12 === 0)); k.classList.toggle('k-jeu-r', !!a && notes.size > 1 && (m - a.r) % 12 === 0); });
      }
    }
    // La tonalité de ce qu'on a joué : il faut un peu de matière (une dizaine de secondes de notes) avant de se prononcer.
    const NOMS_C = ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
    function cleMidi(d) {
      const p = [...d.poids]; d.tenues.forEach((t0, n) => { p[n % 12] += Math.min(4, (performance.now() - t0) / 1000); });
      if (p.reduce((a, b) => a + b, 0) < 6) return null;
      const k = estimateKey(p); const pas = k.mode === 'majeur' ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10];
      return { tonic: k.tonic, mode: k.mode, nom: `${NOMS_C[k.tonic]} ${k.mode}`, gamme: pas.map((x) => NOMS_C[(k.tonic + x) % 12]) };
    }
    // Les accords du fil (sans les passages éclair, sans répéter deux fois de suite) : 2 à 8 accords d'une mesure.
    function grilleMidi() {
      if (!mdir) return null; const L = []; mdir.fil.forEach((x) => { const dur = (x.fin ?? (performance.now() - mdir.t0) / 1000) - x.t; if (dur < 0.35) return; if (L.length && L[L.length - 1].nom === x.nom) return; L.push(x); });
      let derniers = L.slice(-8);
      for (let per = 2; per <= derniers.length / 2; per++) if (derniers.length % per === 0 && derniers.every((x, i) => x.nom === derniers[i % per].nom)) { derniers = derniers.slice(0, per); break; } // Do Sol Lam Fa ×2 = un seul tour
      if (derniers.length < 2) { toast('Joue au moins deux accords (tenus une demi-seconde) : ils feront la boucle.'); return null; }
      const cle = cleMidi(mdir); const ton = cle ? (cle.mode === 'majeur' ? cle.tonic : (cle.tonic + 3) % 12) : derniers[0].r;
      return { ton, chords: derniers.map((x) => [x.r, x.q, 4]) };
    }
    // Enregistrer son clavier au micro, jusqu'à une minute, puis l'analyser comme un fichier.
    async function micro(b) {
      if (rec) { rec.stop(); return; }
      try {
        const flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        const morceaux = []; rec = new MediaRecorder(flux);
        rec.ondataavailable = (ev) => ev.data.size && morceaux.push(ev.data);
        rec.onstop = async () => {
          flux.getTracks().forEach((t) => t.stop()); rec = null; b.textContent = '● Enregistrer au micro'; b.classList.remove('on');
          const ab = await new Blob(morceaux).arrayBuffer();
          if (!store.get('oreilleNettoie', true)) { await analyser(ab, 'Mon enregistrement'); return; }
          // Le bruit du cellulaire enlevé tout de suite ; l'original reste à un clic (« Le son d'origine »).
          try { const brut = await decoder(ab.slice(0)); const propre = await reduireBruit(brut, { onStep: etat }); sonBrut = brut; blobBrut = new Blob([ab]); nomBrut = 'Mon enregistrement'; blobCourant = wav(propre); entreeCourante = null; await analyserBuf(propre, 'Mon enregistrement (sans bruit)'); majDebruit(); }
          catch { await analyser(ab, 'Mon enregistrement'); }
        };
        rec.start(); b.textContent = '■ Arrêter et analyser'; b.classList.add('on'); etat('J’écoute… joue ton bout (une minute au plus).');
        setTimeout(() => rec?.state === 'recording' && rec.stop(), 60000);
      } catch { toast('Micro refusé : autorise-le dans la barre d’adresse.'); }
    }
    el.addEventListener('change', async (e) => {
      const o = e.target.dataset.o;
      if (o === 'nettoie') { store.set('oreilleNettoie', e.target.checked); return; }
      if (o === 'midi-son') { store.set('oreilleMidiSon', e.target.checked); import('../midi-son.js').then((m) => m.midiSon(e.target.checked, { silencieux: true })); return; }
      if (o === 'recoit') { recevoirIci(e.target.checked); toast(e.target.checked ? 'Ce navigateur reçoit maintenant les mémos envoyés de ton iPhone.' : 'Ce navigateur ne reçoit plus les mémos.'); return; }
      if (o === 'envoi' && e.target.files[0]) {
        const f = e.target.files[0]; e.target.value = ''; const lab = e.target.closest('label'); const txt = lab.firstChild;
        try { await envoyerAOrdi(f, (x) => { txt.textContent = `Envoi… ${Math.round(x * 100)} %`; }); toast(`« ${f.name} » est parti : il s’ouvre sur ton ordi.`); } catch (err) { toast(err.message); }
        txt.textContent = '💻 Envoyer un mémo à mon ordi'; return;
      }
      if (o === 'file' && e.target.files[0]) { const f = e.target.files[0]; e.target.value = ''; etat(`Je lis « ${f.name} »…`); await analyser(await f.arrayBuffer(), f.name.replace(/\.[^.]+$/, '')); }
      if (o === 'choix' && e.target.value) {
        const v = e.target.value; const label = e.target.selectedOptions[0].textContent;
        etat('Je charge la pièce…');
        try {
          const url = v.startsWith('url:') ? v.slice(4) : await audioURL(espace.entries.find((x) => x.id === v.slice(3)).audio);
          await analyser(await (await fetch(url)).arrayBuffer(), label, v.startsWith('id:') ? v.slice(3) : null);
        } catch { etat('Impossible de charger ce son.'); }
      }
    });
    // Arrivée depuis une chanson ou le mur (#/oreille?son=<id>) : ce son-là est chargé et écouté tout de suite.
    const voulu = (location.hash.match(/[?&]son=([\w-]+)/) || [])[1];
    const sel = q('[data-o=choix]');
    if (voulu && sel.querySelector(`option[value="id:${voulu}"]`)) { sel.value = `id:${voulu}`; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    // Arrivée depuis Mots sur la grille (#/oreille?piece=Projet 1&vers=mots) : la pièce est écoutée, puis on y retourne avec ses accords.
    const pieceVoulue = decodeURIComponent((location.hash.match(/[?&]piece=([^&]+)/) || [])[1] || '');
    if (pieceVoulue) { const o = [...sel.options].find((x) => x.value.startsWith('url:') && x.text.toLowerCase().startsWith(pieceVoulue.toLowerCase()));
      if (o) { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true }));
        if (/[?&]vers=mots/.test(location.hash)) { const ici = location.hash; let n = 0; const attendre = setInterval(() => { n++; const b = q('[data-o=mots]'); const pret = q('.or-accords')?.textContent.trim().length > 5;
          if (location.hash !== ici || n > 120) { clearInterval(attendre); return; } if (b && pret && b.offsetParent) { clearInterval(attendre); setTimeout(() => b.click(), 400); } }, 500); } } }
    // Choisir un passage en glissant sur l'onde (un simple toucher, lui, fait écouter à partir de là).
    let glisse = false;
    const tDe = (e) => { const r = q('.or-canvas').getBoundingClientRect(); return Math.max(0, Math.min(res.duree, ((e.clientX - r.left) / r.width) * res.duree)); };
    // Glisser un fichier (un mémo du Dictaphone, un mp3) sur le haut de la page : l'oreille l'écoute.
    const zoneDepot = q('.or-src');
    zoneDepot.addEventListener('dragover', (e) => { e.preventDefault(); zoneDepot.classList.add('depot'); });
    zoneDepot.addEventListener('dragleave', () => zoneDepot.classList.remove('depot'));
    zoneDepot.addEventListener('drop', async (e) => { e.preventDefault(); zoneDepot.classList.remove('depot'); const f = e.dataTransfer?.files?.[0]; if (!f) return; etat(`Je lis « ${f.name} »…`); await analyser(await f.arrayBuffer(), f.name.replace(/\.[^.]+$/, '')); });
    q('.or-canvas').addEventListener('pointerdown', (e) => { if (!res) return; presse = { x: e.clientX, t: tDe(e) }; });
    q('.or-canvas').addEventListener('pointermove', (e) => { if (!presse || Math.abs(e.clientX - presse.x) < 6) return; const t = tDe(e); plage = { a: Math.min(presse.t, t), b: Math.max(presse.t, t) }; dessiner(); });
    addEventListener('pointerup', function lacher() { if (!el.isConnected) { removeEventListener('pointerup', lacher); return; }
      if (!presse) return; const fini = plage && Math.abs(plage.b - plage.a) > 0.05 && presse; presse = null;
      if (fini) { glisse = true; caler(); montrerMonter(); dessiner(); } });
    q('.or-canvas').addEventListener('click', (e) => {
      if (!res) return; if (glisse) { glisse = false; return; }
      const r = e.currentTarget.getBoundingClientRect(); curseur = Math.max(0, Math.min(res.duree - 0.05, ((e.clientX - r.left) / r.width) * res.duree));
      // Pendant l'écoute, l'écoute saute là ; à l'arrêt, la tête se pose seulement : c'est ▶ qui lance.
      if (tete) joueDe(curseur, res.duree); else montrerCurseur();
    });
    el.addEventListener('click', async (e) => {
      const o = e.target.closest('[data-o]')?.dataset.o;
      if (o === 'micro') { micro(e.target.closest('[data-o]')); return; }
      if (o === 'parlecteur') { parLecteur(); return; }
      if (o === 'dossier') { surveiller(); return; }
      if (o === 'debruit') {
        if (!orig) return; const b = e.target.closest('[data-o]'); b.disabled = true;
        try {
          if (sonBrut) { const s0 = sonBrut; const n0 = nomBrut; const bl = blobBrut; sonBrut = null; await analyserBuf(s0, n0); blobCourant = bl; toast('Le son d’origine est revenu.'); }
          else { const brut = orig; const n0 = nom; const bl = blobCourant; const propre = await reduireBruit(brut, { onStep: etat }); await analyserBuf(propre, `${n0} (sans bruit)`); sonBrut = brut; nomBrut = n0; blobBrut = bl; blobCourant = wav(propre); entreeCourante = null; toast('Le bruit est réduit : écoute la différence. « Mettre dans nos pièces » gardera cette version.'); }
        } catch (err) { etat(`Le nettoyage n’a pas marché : ${err?.message || err}`); }
        b.disabled = false; majDebruit(); garderSon(); conseillerBruit(); return;
      }
      if (o === 'piece') {
        if (!res || !blobCourant) return; const b = e.target.closest('[data-o]'); const lab = b.textContent; b.disabled = true;
        const [nm, mode] = String(res.ton).split(' ou ')[0].split(' '); const pc = Math.max(0, NOTES_FR.findIndex((x) => x.toLowerCase() === String(nm).toLowerCase()));
        const og = store.get('oreilleGrille', null); const piece = { bpm: res.bpm, t1: cadreG?.debutCale ?? 0, tonique: pc, mineur: /^min/i.test(mode || ''), grille: og?.mesures || null, chant: og?.chant || null, voix: notesListe(700), temps: cadreG?.temps ?? 60 / res.bpm, debuts: cadreG?.debuts ? cadreG.debuts.slice(0, 161).map((x) => Math.round(x * 1000) / 1000) : null };
        try {
          const ex = entreeCourante && espace.entries.find((x) => x.id === entreeCourante);
          if (ex) await saveEntry({ ...ex, data: { ...(ex.data || {}), piece } }, { force: true });
          else { b.textContent = 'J’envoie…'; const au = await uploadAudio(blobCourant, (x) => { b.textContent = `J’envoie… ${Math.round(x * 100)} %`; }); const r = await saveEntry({ type: 'audio', title: (nom || 'Ma pièce').replace(/ \(sans bruit\)$/, ''), audio: au, data: { piece, stage: 0 } }); entreeCourante = r.entry?.id || null; }
          toast(`« ${nom} » est dans nos pièces : L’oreille, Placer mes paroles… (${res.bpm} BPM, ${res.ton.split(' ou ')[0]}).`);
        } catch (err) { toast(err.message || 'Pas réussi à la ranger.'); }
        b.disabled = false; b.textContent = lab; return;
      }
      if (o === 'dossier-reprendre') { reprendre(true); return; }
      if (o === 'dossier-stop') { arreterDossier(); return; }
      if (o === 'harmo-oui' || o === 'harmo-autre') {
        const p = harmoniserVoix(voix, res.bpm, o === 'harmo-autre' ? (accs?.variante || 0) + 1 : 0);
        if (p?.length) { accs = p; cadreG = null; corrigees = new Set(); montrerAccords(); harmo(false); toast(`Accords proposés en ${p.ton}.`); } else toast('Pas assez de notes chantées pour proposer des accords.');
        return;
      }
      if (o === 'harmo-non') { accs = accsEntendus; cadreG = null; corrigees = new Set(); montrerAccords(); harmo(false); return; }
      if (o === 'chantier') { store.set('chantierSource', 'oreille'); location.hash = '#/chantier'; return; }
      if (o === 'mots' || o === 'texte') {
        if (o === 'texte') window.__flipTexte = true;
        if (!accs?.length) { toast('Pas encore d’accords pour cette chanson.'); return; }
        window.__flipMots = { buf, nom, t0: cadreG?.debutCale ?? 0, temps: cadreG?.temps ?? 60 / res.bpm, debuts: cadreG?.debuts || null, voix: notesListe() };
        const st = store.get('motsReglages', {}); store.set('motsReglages', { ...st, source: 'oreille' });
        location.hash = '#/mots'; return;
      }
      if (o === 'direct') { if (mdir) midiStop(); q('.od-tete h2').textContent = 'En direct'; q('.od-aig').hidden = false; directStart(); return; }
      if (o === 'midi-direct') { midiStart(); return; }
      if (o === 'midi-efface' && mdir) { mdir.fil = []; mdir.acc = null; mdir.poids.fill(0); q('.od-fil').innerHTML = ''; q('.od-cle').textContent = ''; q('.od-acc b').textContent = '—'; return; }
      if (o === 'midi-beat') { const g = grilleMidi(); if (!g) return; chargerGrille(g.ton, g.chords, 'Mon clavier'); midiStop(); toast('Tes accords tournent dans le beat. ▶ pour lancer.'); location.hash = '#/studio?tab=beat'; return; }
      if (o === 'direct-stop') { directStop(); midiStop(); q('.or-direct').hidden = true; return; }
      if (o === 'direct-analyser') { const d = directStop(); if (!d?.rec) { toast('Rien d’enregistré.'); return; }
        d.rec.addEventListener('stop', async () => { const blob = new Blob(d.morceaux, { type: d.rec.mimeType || 'audio/webm' }); await analyser(await blob.arrayBuffer(), `En direct · ${new Date().toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}`); q('.or-res')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, { once: true }); return; }
      const wv = e.target.closest('[data-wav-a]');
      if (wv && res) { const blob = await rendreBoucle(buf, { a: +wv.dataset.wavA, b: +wv.dataset.wavB }, 1, 0.12, rate(+wv.dataset.wavA)); const a2 = document.createElement('a'); a2.href = URL.createObjectURL(blob); a2.download = `${nom} · ${mmss(+wv.dataset.wavA)}-${mmss(+wv.dataset.wavB)}.wav`.replace(/[\\/:*?"<>|]+/g, ' '); document.body.append(a2); a2.click(); a2.remove(); return; }
      if (e.target.closest('label.check')) return; // cocher « c’est voulu » ne lance pas l’écoute
      const rep = e.target.closest('[data-a]');
      if (rep && res && !rep.closest('.or-carte')) { joueDe(+rep.dataset.a, +rep.dataset.b, { boucle: !!rep.dataset.boucle }); return; }
      if (o === 'lire' && res) { if (tete) { curseur = Math.min(res.duree - 0.05, posDe(tete)); arrete(); } else joueDe(curseur, res.duree); return; }
      if (!res) return; // (les accords et les mesures de la grille n'ont pas de data-o : ils doivent passer)
      // Une note de la voix : on l'entend telle que chantée, une occurrence après l'autre à chaque toucher.
      const nt = e.target.closest('[data-note]');
      if (nt && voix?.notes) { const m = +nt.dataset.note; if (nt.classList.contains('or-note') && choisie !== m) { choisie = m; montrerVoix(); } const b = voix.notes.find((x) => x.m === m); if (b?.occ?.length) { const k = (occK[m] || 0) % b.occ.length; occK[m] = k + 1; joueDe(b.occ[k] - 0.05, b.occ[k] + 0.9); } return; }
      const mo = e.target.closest('[data-m]')?.dataset.m;
      if (mo) {
        const { a, b } = plage || {}; const L = (b || 0) - (a || 0);
        if (mo === 'bord-couper') { const bt = e.target.closest('[data-m]'); await monterAvec(couper(buf, +bt.dataset.ba, +bt.dataset.bb), `Coupé : ${mmss(+bt.dataset.ba)} à ${mmss(+bt.dataset.bb)}.`); return; }
        if (mo === 'ecouter') joueDe(a, b);
        if (mo === 'fermer') { plage = null; montrerMonter(); dessiner(); }
        if (mo === 'copier') { bout = copier(buf, a, b); montrerMonter(); toast(`Copié : ${L.toFixed(1).replace('.', ',')} s. Choisis un autre passage : « Coller ici » ou « Remplir avec le bout copié ».`); }
        if (mo === 'couper') await monterAvec(couper(buf, a, b), `Coupé : ${mmss(a)} à ${mmss(b)}.`);
        if (mo === 'coller' && bout) await monterAvec(coller(buf, a, bout), `Collé à ${mmss(a)}.`);
        if (mo === 'remplir' && bout) await monterAvec(remplir(buf, a, b, bout), `Passage rempli avec le bout copié.`);
        if (mo === 'avant') { const src = a - L >= 0 ? copier(buf, a - L, a) : copier(buf, b, Math.min(res.duree, b + L)); await monterAvec(remplir(buf, a, b, src), 'Passage rempli avec ce qui précède.'); }
        if (mo === 'annuler' && pile.length) { const p0 = pile.pop(); await analyserBuf(p0.buf, p0.nom); montrerMonter(); }
        if (mo === 'origine' && pile.length) { const p0 = pile[0]; pile = []; await analyserBuf(p0.buf, p0.nom); montrerMonter(); }
        if (mo === 'wav') { const a2 = document.createElement('a'); a2.href = URL.createObjectURL(wav(buf)); a2.download = `${nom}.wav`.replace(/[\\/:*?"<>|]+/g, ' '); document.body.append(a2); a2.click(); a2.remove(); }
        if (mo === 'mur') { const b2 = e.target.closest('[data-m]'); b2.disabled = true; try { const au = await uploadAudio(wav(buf)); await saveEntry({ type: 'audio', title: nom, audio: au, data: { monte: pile.length } }); toast('La version montée est au mur, à côté de l’originale.'); b2.textContent = 'Au mur ✓'; } catch (err) { toast(err.message); b2.disabled = false; } }
        return;
      }
      const cr = e.target.closest('[data-corr]');
      if (cr) { const m = +cr.dataset.corr; corr[m] = Math.max(-100, Math.min(100, (corr[m] || 0) + +cr.dataset.d)); corrige = true; appliquer(); return; }
      const cj = e.target.closest('[data-corr-juste]');
      if (cj) { corr[+cj.dataset.corrJuste] = +cj.dataset.v; corrige = true; appliquer(); const b = voix.notes.find((x) => x.m === +cj.dataset.corrJuste); if (b?.occ?.length) joueDe(b.occ[0] - 0.05, b.occ[0] + 0.9); return; }
      const ab = e.target.closest('[data-ab]');
      if (ab) { corrige = ab.dataset.ab === '1'; appliquer(); return; }
      if (o === 'retouche-annuler') { corr = {}; appliquer(); return; }
      if (o === 'retouche-wav' || o === 'retouche-mur') {
        const copie = corrigerNotes(orig, corr, voix.notes, voix.piste); const blob = wav(copie);
        if (o === 'retouche-wav') { const a2 = document.createElement('a'); a2.href = URL.createObjectURL(blob); a2.download = `${nom} · retouchée.wav`.replace(/[\\/:*?"<>|]+/g, ' '); document.body.append(a2); a2.click(); a2.remove(); return; }
        const b2 = e.target.closest('[data-o]'); b2.disabled = true;
        try { const a = await uploadAudio(blob); await saveEntry({ type: 'audio', title: `${nom} · retouchée`, audio: a, data: { retouche: Object.fromEntries(Object.entries(corr).filter(([, v]) => v)) } }); toast('La prise retouchée est au mur, à côté de l’originale.'); b2.textContent = 'Au mur ✓'; } catch (err) { toast(err.message); b2.disabled = false; }
        return;
      }
      const pt = e.target.closest('[data-pt]');
      if (pt) { const i = +pt.dataset.pt; const p = res.parties[i]; ptOuverte = i; plage = { a: p.a, b: p.b }; montrerMonter(); if (!p.silence) viser(i); else { montrerParties(); dessiner(); } dessiner(); joueDe(p.a, p.b); return; }
      const cb = e.target.closest('[data-chant]');
      if (cb) { const ms = cb.dataset.chant.split(',').map(Number); import('../sampler.js').then(({ joue, prechargerSons, pret }) => { prechargerSons(['voix']); const go = () => ms.forEach((m) => joue('voix', m, { dur: 1.6, vel: 0.75 })); if (pret('voix')) go(); else setTimeout(go, 600); }); return; }
      const ib = e.target.closest('[data-inst]');
      if (ib) { inst = ib.dataset.inst; simplifie = inst === 'guitare'; store.set('oreilleInst', inst); jeuLigne = -1; jeuCle = ''; montrerAccords(); montrerInst(); majJeu(tete ? posDe(tete) : curseur, !!tete); return; }
      const pb = e.target.closest('[data-percu]');
      if (pb) { niveauPercu = pb.dataset.percu; store.set('oreillePercu', niveauPercu); montrerPercu(); return; }
      if (e.target.closest('[data-ptx]')) { ptOuverte = -1; montrerParties(); return; }
      const ca = e.target.closest('[data-cents-auto]');
      if (ca) { viser(-1); regler(+ca.dataset.centsAuto); toast(`Prise accordée de ${cents > 0 ? '+' : ''}${cents} cents pour l’écoute et les WAV.`); return; }
      const va = e.target.closest('[data-var]');
      if (va) { const [vr, vq] = va.dataset.var.split(','); const box = q('.or-edit'); box.querySelector('[data-ed=r]').value = vr; box.querySelector('[data-ed=q]').value = vq;
        box.querySelector('[data-ed=q]').dispatchEvent(new Event('change', { bubbles: true }));
        // On l'entend au piano, joué net par-dessus la vraie mesure (déplacer les notes dans le son, lui, reste approximatif).
        const g3 = q('.or-accords')._grille; const x3 = (g3.boucle || g3.mesures)[+q('.or-edit').dataset.i]; const D3 = 240 / g3.tempo;
        joueDe(x3.t, x3.t + D3); import('../sampler.js').then(({ accord, prechargerSons }) => { prechargerSons(['piano']); const notes = voicing({ r: +vr, q: vq }).map((m) => m + 12);
          accord('piano', notes, { dur: D3 / 2 - 0.05, vel: 0.7 }); setTimeout(() => accord('piano', notes, { dur: D3 / 2 - 0.05, vel: 0.6 }), (D3 / 2) * 1000); }); return; }
      if (o === 'etsi' && accs?.length) {
        const g2 = q('.or-accords')._grille; const l2 = g2.boucle || g2.mesures; const choix = [];
        l2.forEach((x, i) => { const c = accs.find((a) => a.b > x.t + 0.05 && a.a < x.t + 240 / g2.tempo - 0.05); if (c) variantes(entendus[i] || c).forEach((v) => choix.push([i, v])); });
        if (!choix.length) { toast('Pas de variante faisable dans le son ici.'); return; }
        const [i, v] = choix[Math.floor(Math.random() * choix.length)];
        q('.or-mes.choisie')?.classList.remove('choisie'); editer(i); q(`.or-mes[data-mes="${i}"]`)?.classList.add('choisie');
        q(`.or-edit [data-var="${v.r},${v.q}"]`)?.click(); q('.or-edit')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        toast(`Et si la mesure ${g2.boucle ? i + 1 : l2[i].m} était ${nomAccord(v.r, v.q)} (${v.mot})? ▶ Avant pour comparer.`); return;
      }
      if (e.target.closest('[data-ed-apres]') || e.target.closest('[data-ed-ok]')) {
        const box = q('.or-edit'); const g = q('.or-accords')._grille; const i = +box.dataset.i; const x = (g.boucle || g.mesures)[i]; const fin = x.t + 240 / g.tempo;
        const vers = { r: +box.querySelector('[data-ed=r]').value, q: box.querySelector('[data-ed=q]').value }; const cle = `${i}:${vers.r}${vers.q}`;
        if (apercu?.cle !== cle) { etat('Je déplace les notes dans le son…'); await new Promise((ok) => setTimeout(ok, 30)); apercu = { cle, ...reprises(i, g).reduce((acc, y) => { const r2 = changerAccordSon(acc.buffer || buf, y.t, y.t + 240 / g.tempo, entendus[i], vers); return r2.buffer ? r2 : acc; }, { buffer: null }) }; etat(''); }
        const nouv = apercu.buffer; if (!nouv) return;
        if (e.target.closest('[data-ed-apres]')) { const garde = buf; buf = nouv; joueDe(x.t, fin); buf = garde; return; }
        const quoi = `Mesure ${g.boucle ? i + 1 : x.m} : ${entendus[i].nom} → ${nomAccord(vers.r, vers.q)}, dans le son.`; apercu = null;
        await monterAvec(nouv, quoi); return;
      }
      if (e.target.closest('[data-ed-ecoute]')) { const box = q('.or-edit'); const rr = +box.querySelector('[data-ed=r]').value; const qq = box.querySelector('[data-ed=q]').value; import('../sampler.js').then(({ accord, prechargerSons }) => { prechargerSons(['piano']); const IV = { M: [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus2: [0, 2, 7], sus4: [0, 5, 7], dim: [0, 3, 6] }[qq] || [0, 4, 7]; accord('piano', IV.map((iv) => 52 + ((rr + 8) % 12) + iv), { dur: 1.4, vel: 0.6 }); }); return; }
      const ac = e.target.closest('[data-acc]');
      if (ac && accs) { const a = accs[+ac.dataset.acc]; joueDe(a.a, a.b); return; }
      const jm = e.target.closest('[data-jm]');
      if (jm) { curseur = +jm.dataset.t; if (tete) joueDe(curseur, res.duree); else montrerCurseur(); return; }
      const ms = e.target.closest('[data-mes]'); const g = q('.or-accords')._grille;
      if (ms && g) { q('.or-mes.choisie')?.classList.remove('choisie'); ms.classList.add('choisie'); const i = +ms.dataset.mes; const x = (g.boucle || g.mesures)[i]; joueDe(x.t, x.t + (240 / g.tempo)); editer(i); return; }
      if ((o === 'grille-copier' || o === 'grille-txt') && g) {
        const txt = grilleTexte(g, `${nom} · ${res.ton.split(' ou ')[0]}`);
        if (o === 'grille-copier') { navigator.clipboard?.writeText(txt).then(() => toast('Grille copiée : colle-la dans un message, un document, ton logiciel.')).catch(() => toast('Copie refusée par le navigateur.')); return; }
        const a2 = document.createElement('a'); a2.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain;charset=utf-8' })); a2.download = `Grille · ${nom.replace(/[\\/:*?"<>|]+/g, ' ')}.txt`; document.body.append(a2); a2.click(); a2.remove(); return;
      }
      if (o === 'studio' && accs?.length) {
        const [n, mode] = res.ton.split(' ou ')[0].split(' '); const NOMS = q('.or-accords')._noms; let tonique = NOMS.indexOf(n); if (mode === 'mineur') tonique = (tonique + 3) % 12;
        const DUR = [1, 2, 3, 4, 6, 8]; const proche = (t) => DUR.reduce((x, y) => (Math.abs(y - t) < Math.abs(x - t) ? y : x));
        // Si la suite se répète, on n'en garde qu'un tour : la boucle du studio la fera revenir.
        let tour = accs.length; for (let k = 1; k <= Math.min(8, accs.length / 2); k++) { if (accs.every((x, i) => i + k >= accs.length || x.nom === accs[i + k].nom)) { tour = k; break; } }
        chargerGrille(tonique, accs.slice(0, Math.min(8, tour)).map((a) => [a.r, a.q, proche(a.temps)]), `Accords de « ${nom.slice(0, 30)} »`);
        location.hash = '#/studio?tab=beat'; return;
      }
      if (o === 'voix-quand-meme') { voixForcee = true; montrerVoix(); return; }
      if (o === 'garder' && (voix?.voix || voixForcee)) {
        const qui = e.target.dataset.qui;
        // On cumule, prise après prise : chaque note garde son nombre de fois et son écart moyen.
        try {
          await saveProfile((d) => {
            const acc = { ...(d.notesVoix || {}) };
            voix.notes.forEach((b) => { const o2 = acc[b.m] || { n: 0, cents: 0 }; acc[b.m] = { n: o2.n + b.n, cents: (o2.cents * o2.n + b.cents * b.n) / (o2.n + b.n) }; });
            return { ...d, notesVoix: acc, notesVoixMaj: Date.now() };
          }, qui);
          toast(`Gardé dans le profil de ${qui}.`); e.target.closest('.or-garder').innerHTML = `<span class="muted small">Gardé dans le profil de ${esc(qui)} ✓</span>`;
        } catch (err) { toast(err.message); }
        return;
      }
      if (o === 'boucle') {
        if (stopBoucle) { arrete(); return; }
        joueDe(res.boucle.a, res.boucle.b, { boucle: true }); e.target.textContent = '■ Arrêter la boucle';
      }
      // Jouer ce morceau (ou ce passage) : l'enregistrement tourne dans Jouer, calé sur ses mesures, avec tous ses accords.
      if (o === 'morceau') {
        const g = q('.or-accords')?._grille; if (!g || !accs?.length) { toast('Il faut d’abord des accords trouvés.'); return; }
        const D = 240 / g.tempo; const T = 60 / g.tempo; const nbM = g.mesures.length;
        let k0 = 0; let k1 = nbM; if (plage) { k0 = Math.max(0, Math.round((plage.a - g.debutCale) / D)); k1 = Math.min(nbM, Math.max(k0 + 1, Math.round((plage.b - g.debutCale) / D))); }
        while (k1 > k0 + 1 && g.debutCale + k1 * D > buf.duration + 0.05) k1--;
        const a = Math.max(0, g.debutCale + k0 * D); const b = Math.min(buf.duration, g.debutCale + k1 * D); const total = (k1 - k0) * 4;
        // Chaque accord commence sur le temps le plus proche ; il dure jusqu'au suivant (un petit trou ne coupe pas l'accord).
        const dans = accs.filter((x) => x.b > a + 0.05 && x.a < b - 0.05).map((x) => ({ x, p: Math.max(0, Math.round((Math.max(x.a, a) - a) / T)) }));
        const pos = []; dans.forEach((d) => { if (d.p >= total) return; if (pos.length && pos[pos.length - 1].p === d.p) pos[pos.length - 1] = d; else if (!pos.length || pos[pos.length - 1].x.nom !== d.x.nom) pos.push(d); });
        if (!pos.length) { toast('Pas d’accord clair dans ce passage.'); return; } pos[0].p = 0;
        const chords = pos.map((d, i) => [d.x.r, d.x.q, (i + 1 < pos.length ? pos[i + 1].p : total) - d.p]);
        const [n, mode] = res.ton.split(' ou ')[0].split(' '); const NOMS = q('.or-accords')._noms; let tonique = NOMS.indexOf(n); if (mode === 'mineur') tonique = (tonique + 3) % 12;
        const titre = plage ? `${nom.slice(0, 30)} · ${mmss(a)}–${mmss(b)}` : nom.slice(0, 40);
        arrete(); chargerGrille(Math.max(0, tonique), chords, `« ${titre} »`);
        poserFond({ nom: plage ? `« ${titre} »` : `« ${nom.slice(0, 40)} », en entier`, buf, a, b, bpm: g.tempo, rate: rate(a) });
        toast(`${plage ? 'Le passage' : 'Le morceau'} est dans Jouer : ${k1 - k0} mesures, ${chords.length} accords. ▶ pour lancer.`);
        location.hash = '#/studio?tab=beat'; return;
      }
      if (o === 'cathedrale' && accs?.length) {
        const a = plage ? plage.a : 0; const b = plage ? plage.b : res.duree; const IV = IVS;
        const segs = accs.filter((x) => x.b > a && x.a < b).map((x) => ({ notes: (IV[x.q] || IV.M).map((iv) => 48 + x.r + iv), a: Math.max(a, x.a), b: Math.min(b, x.b) }));
        window.__flipCathedrale = { segs, nom: plage ? `« ${nom.slice(0, 30)} », ${mmss(a)}–${mmss(b)}` : `« ${nom.slice(0, 40)} »` }; arrete(); location.hash = '#/cathedrale'; return;
      }
      if (o === 'fond' && res.boucle) {
        arrete(); const { a, b } = res.boucle; const f = poserFond({ nom: `la boucle de « ${nom.slice(0, 30)} »`, buf, a, b, bpm: res.bpm, rate: rate(a) });
        // Les accords de la boucle deviennent ceux du studio, s'ils remplissent exactement ses mesures (sinon le pad jouerait à côté).
        const DUR = [1, 2, 3, 4, 6, 8]; const proche = (t) => DUR.reduce((x, y) => (Math.abs(y - t) < Math.abs(x - t) ? y : x));
        const dans = (accs || []).filter((x) => x.a >= a - 0.15 && x.a < b - 0.15).slice(0, 8).map((x) => [x.r, x.q, proche(x.temps)]);
        if (dans.length && dans.reduce((t, x) => t + x[2], 0) === f.mes * 4) {
          const [n, mode] = res.ton.split(' ou ')[0].split(' '); const NOMS = ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si']; let tonique = NOMS.indexOf(n); if (mode === 'mineur') tonique = (tonique + 3) % 12;
          chargerGrille(Math.max(0, tonique), dans, `Accords de la boucle`); toast('La boucle et ses accords sont dans Jouer. ▶ pour lancer.');
        } else toast('La boucle est dans Jouer, sous le beat. Ses accords n’ont pas pu être calés : baisse le pad si ça frotte.');
        location.hash = '#/studio?tab=beat'; return;
      }
      if (o === 'fort') joueDe(res.momentFort[0], res.momentFort[1]);
      if (o === 'boucle-wav' && res.boucle) { const blob = await rendreBoucle(buf, res.boucle, 4, 0.12, rate(res.boucle.a)); const a2 = document.createElement('a'); a2.href = URL.createObjectURL(blob); a2.download = `Boucle de ${nom}.wav`.replace(/[\\/:*?"<>|]+/g, ' '); document.body.append(a2); a2.click(); a2.remove(); return; }
      if (o === 'ecrire' || o === 'relais') {
        const b = e.target.closest('[data-o]'); b.disabled = true; const label = b.textContent; b.textContent = 'Je prépare la boucle…';
        try {
          const blob = await rendreBoucle(buf, res.boucle, o === 'ecrire' ? 8 : 3, 0.12, rate(res.boucle.a));
          if (o === 'ecrire') {
            // Écrire la reprend comme fond, au choix « Écrire sur ».
            window.__flipFond = { nom: `La boucle de « ${nom} »`, url: URL.createObjectURL(blob) };
            location.hash = '#/ecrire';
          } else {
            const a = await uploadAudio(blob);
            await saveEntry({ type: 'audio', title: `Boucle de « ${nom} » · ${res.bpm} BPM · ${res.ton}`, audio: a, data: { relais: true, asks: ['chante'], intent: 'écris dessus, chante dessus', stage: 0 } });
            toast('La boucle est au relais.');
          }
        } catch (err) { toast(err.message || 'La boucle n’a pas pu être préparée.'); }
        b.disabled = false; b.textContent = label;
      }
    });
    addEventListener('resize', dessiner);
    return () => { directStop(); midiStop(); arrete(); removeEventListener('flip:oreille', prendreArrivee); removeEventListener('diapason:stop', surStop); removeEventListener('resize', dessiner); roC.disconnect(); cv.dispose?.(); };
  },
};
