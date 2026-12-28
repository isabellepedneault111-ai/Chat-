// Pour ne jamais se demander « où je clique? » ni « qu'est-ce que je peux faire ici? ».
// 1. Sur l'accueil : « Qu'est-ce qu'on fait? », huit grosses portes, un verbe et une ligne chacune.
// 2. En haut des pages principales : « Ici, tu peux », trois gestes, dont les boutons font vraiment la chose.

const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Une action : un lien (va), un bouton de la page à toucher (touche), ou un endroit de la page à montrer (voir).
const PORTES = [
  { t: '● Enregistrer ce qu’on joue', d: 'Un clic, tout est gardé : chaque son sur sa piste. Un autre clic pour arrêter et écouter.', touche: '#enrBtn', rouge: true },
  { t: '🥁 Jammer', d: 'Le beat tourne : tu tapes les pads, tu joues ton clavier MIDI. Les notes sûres s’affichent.', va: '#/jammer' },
  { t: '✍ Écrire une chanson', d: 'Tes paroles, avec rimes et synonymes. Puis : sur la musique, chanter, improviser.', va: '#/paroles' },
  { t: '🎙 Chanter sur ma chanson', d: 'La grille, la voix-guide, le clavier et les repères. Et « Ma version » au micro.', va: '#/mots' },
  { t: '🎧 Trouver les accords', d: 'Dépose une pièce, ou joue ton clavier : L’oreille nomme les accords et la tonalité.', va: '#/oreille' },
  { t: '▣ Tripper avec l’image', d: 'Telidon : l’écran danse avec la musique, ton image dedans, en psychédélique.', va: '#/telidon' },
  { t: '⇄ Envoyer un son à Frog', d: 'Un son, un mot, une idée : il les reçoit sur son appareil.', va: '#/relais' },
  { t: 'Nos idées', d: 'Tout ce qu’on a gardé (sons, textes, photos), et ce qu’on en fait.', va: '#/carnet' },
];

export function lanceurHTML() {
  return `${defiHTML()}<section class="lanceur" aria-labelledby="lanceur-t">
    <h2 id="lanceur-t">Qu’est-ce qu’on fait? <button type="button" class="lanceur-tour" data-tour-eclair>▶ Tour éclair (60 s)</button></h2>
    <div class="lanceur-g">${PORTES.map((p, i) => `${p.va ? `<a class="porte${p.rouge ? ' rouge' : ''}" href="${p.va}">` : `<button type="button" class="porte${p.rouge ? ' rouge' : ''}" data-ici-porte="${i}">`}<b>${esc(p.t)}</b><span>${esc(p.d)}</span>${p.va ? '</a>' : '</button>'}`).join('')}</div>
  </section>`;
}

// Les trois gestes de chaque page principale.
const ICI = {
  // Seulement là où le geste principal est loin dans la page (ailleurs, son bouton est déjà sous le titre : pas de doublon).
};

// Ajoute « Ici, tu peux » en haut d'une page principale (rien sur les autres).
export function bandeauIci(id, host) {
  // Les gestes de la page, en gros boutons, juste sous le titre (1.58) : rien que ce qu'on peut faire, pas de phrase.
  const L = (ICI[id] || []).filter((x) => x.touche || x.voir || x.va); if (!L.length) return;
  const b = document.createElement('nav'); b.className = 'ici'; b.setAttribute('aria-label', 'Ce que tu peux faire ici');
  b.innerHTML = L.map((x, i) => `<button type="button" class="ici-b${i === 0 ? ' prem' : ''}" data-ici="${ICI[id].indexOf(x)}">${esc(x.t)}</button>`).join('');
  b.addEventListener('click', (e) => { const k = e.target.closest('[data-ici]')?.dataset.ici; if (k != null) agir(ICI[id][+k], host); });
  const tete = host.querySelector('.mod-head'); if (tete) tete.after(b); else host.prepend(b);
}

function agir(x, host) {
  if (x.va) { location.hash = x.va; return; }
  const cible = document.querySelector(x.touche || x.voir) || host.querySelector(x.touche || x.voir);
  if (!cible) return;
  cible.scrollIntoView({ behavior: 'smooth', block: 'center' });
  cible.classList.add('ici-vise'); setTimeout(() => cible.classList.remove('ici-vise'), 1800);
  if (x.touche) cible.click();
}

// Les portes de l'accueil qui sont des gestes (Enregistrer).
document.addEventListener('click', (e) => { const i = e.target.closest('[data-ici-porte]')?.dataset.iciPorte; if (i != null) agir(PORTES[+i], document); });

// ---------- Les défis éclairs : 3 minutes, une consigne, on y va ----------
const DEFIS = [
  { t: 'Improvise 3 minutes sur un beat Dembow, sans t’arrêter', va: '#/studio?tab=beat' },
  { t: 'Chante une seule note, et fais-la changer de couleur (voyelles, souffle, overdrive)', va: '#/accord' },
  { t: 'Telidon en plein écran : fais-le passer au tunnel avec ta voix seulement', va: '#/telidon' },
  { t: 'Écris 6 lignes qui commencent toutes par « Avant »', va: '#/ecrire' },
  { t: 'Le cercle : invente un rythme avec ton corps, sans instrument', va: '#/cercle' },
  { t: 'Prends trois accords au hasard et fais-en une cathédrale', va: '#/cathedrale' },
  { t: 'Réécoute la dernière idée de l’autre et réponds-lui par un son de 10 secondes', va: '#/relais' },
  { t: 'Trouve les accords d’une chanson que tu aimes avec L’oreille, puis chante dessus', va: '#/oreille' },
  { t: 'Joue le même riff 3 fois : doux, normal, violent. Garde la meilleure', va: '#/studio?tab=beat', enr: true },
  { t: 'Fredonne une mélodie sans paroles (le yaourt), puis trouve-lui un premier mot', va: '#/ecrire' },
  { t: 'Une minute de silence complet, puis le son le plus fort possible. Enregistre le contraste', va: '#/studio', enr: true },
  { t: 'Réécoute 3 idées du mur et fais monter celle qui te fait le plus d’effet', va: '#/carnet' },
  { t: 'Lance une séance guidée de 3 minutes, juste pour voir', va: '#/session' },
  { t: 'Chante la même phrase dans 3 tons différents : laquelle sonne le plus toi?', va: '#/typevoix' },
];
const jour = () => { const d = new Date(); return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); };
let decalage = 0;
function defiHTML() {
  const i = (jour() + decalage) % DEFIS.length; const d = DEFIS[i];
  return `<section class="defi-eclair" aria-label="Défi éclair"><span class="de-k">⚡ Défi éclair · 3 min</span><b>${esc(d.t)}</b><span class="de-b"><button class="btn primary" type="button" data-defi="go" data-i="${i}">C’est parti</button><button class="btn" type="button" data-defi="autre">Un autre</button></span></section>`;
}
let fin = 0, tic = 0;
function minuteur() {
  let c = document.querySelector('.defi-chrono');
  if (!c) { c = document.createElement('div'); c.className = 'defi-chrono'; c.setAttribute('role', 'status'); document.body.append(c); c.addEventListener('click', (e) => { if (e.target.closest('[data-defi=stop]')) arreter(); }); }
  clearInterval(tic);
  const maj = () => {
    const r = Math.max(0, Math.round((fin - Date.now()) / 1000));
    c.innerHTML = `⚡ <b class="mono">${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}</b> <button type="button" data-defi="stop" aria-label="Arrêter le défi">✕</button>`;
    if (!r) { arreter(); const enr = document.getElementById('enrBtn'); const on = enr?.classList.contains('on'); import('./ui.js').then(({ toast }) => toast(on ? 'Temps! Clique « Arrêter » en haut pour écouter et garder ce que tu as fait.' : 'Temps! Bravo. Envie de recommencer en enregistrant? ● Enregistrer, en haut.')); }
  };
  maj(); tic = setInterval(maj, 500);
}
function arreter() { clearInterval(tic); fin = 0; document.querySelector('.defi-chrono')?.remove(); }
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-defi]'); if (!b) return;
  if (b.dataset.defi === 'autre') { decalage++; const s = b.closest('.defi-eclair'); if (s) s.outerHTML = defiHTML(); return; }
  if (b.dataset.defi === 'go') {
    const d = DEFIS[+b.dataset.i]; fin = Date.now() + 3 * 60 * 1000; minuteur();
    location.hash = d.va;
    if (d.enr) setTimeout(() => { const enr = document.getElementById('enrBtn'); if (enr && !enr.classList.contains('on')) enr.click(); }, 900);
  }
});

document.addEventListener('click', (e) => { if (e.target.closest('[data-tour-eclair]')) import('./tour-eclair.js').then((t) => t.lancerTourEclair()); });
