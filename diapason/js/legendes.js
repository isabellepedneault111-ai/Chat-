// Moins de texte à l'écran, rien de perdu (1.58) : les explications deviennent des bulles qu'on lit au survol (ou au
// toucher). Sur chaque page : le paragraphe sous le titre devient un ⓘ à côté du titre ; le petit paragraphe gris
// sous un sous-titre (le mode d'emploi d'un panneau) devient un ⓘ à côté du sous-titre ; l'explication d'un bouton
// (son « title ») s'affiche dans une vraie bulle. Les pages se redessinent souvent : on repasse à chaque changement.
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const texte = (p) => p.textContent.replace(/\s+/g, ' ').trim();
const muet = (p) => !p.querySelector('a, button, input, select, textarea, audio, label');

function info(titre, txt) {
  if (!titre || !txt || titre.querySelector(':scope > .titre-info')) return;
  const i = document.createElement('span'); i.className = 'titre-info'; i.tabIndex = 0; i.setAttribute('role', 'img');
  i.setAttribute('aria-label', txt); i.dataset.bulle = esc(txt); i.textContent = 'ⓘ';
  titre.append(i);
}

// Des titres en mots simples : on sait tout de suite où on est. La phrase d'origine (souvent poétique) passe dans le ⓘ.
const TITRES = { calendrier: 'Calendrier', passage: 'Le rituel de lune', studio: 'Le beat', materiel: 'Mon studio', ecrire: 'Le journal', paroles: 'Paroles',
  telidon: 'Telidon', cercle: 'Le cercle', cathedrale: 'La cathédrale', oreille: 'L’oreille', labo: 'Le labo', relais: 'Nos échanges', chantier: 'Le chantier',
  accord: 'Ma voix', placer: 'Placer mes paroles', projet: 'Notre projet', bilan: 'Notre bilan', jeux: 'Le grimoire', session: 'Se lancer' };
function titreSimple(host) {
  const id = [...host.classList].find((c) => c.startsWith('view-'))?.slice(5); const nom = id === 'studio' && /^#\/jammer\b/.test(location.hash) ? '🥁 Jammer' : TITRES[id];
  const h1 = host.querySelector('.mod-head h1'); if (!nom || !h1 || h1.dataset.simple) return;
  const avant = texte(h1).replace(/ⓘ$/, '').trim(); h1.dataset.simple = '1';
  if (avant.toLowerCase().replace(/[.’']/g, '') === nom.toLowerCase().replace(/[.’']/g, '')) return;
  const p = host.querySelector('.mod-head p.muted'); if (p) p.textContent = `${avant} ${p.textContent}`; else { const n = document.createElement('p'); n.className = 'muted'; n.textContent = avant; h1.after(n); }
  h1.textContent = nom;
}

function passer(host) {
  titreSimple(host);
  // 1) le paragraphe sous le titre de la page
  host.querySelectorAll('.mod-head').forEach((t) => {
    const h1 = t.querySelector('h1'); const ps = [...t.querySelectorAll('p.muted')].filter(muet);
    if (h1 && ps.length) { info(h1, ps.map(texte).join(' ')); ps.forEach((p) => { p.hidden = true; }); }
  });
  // 2) le mode d'emploi gris sous un sous-titre (assez long pour être une explication, sans bouton dedans)
  host.querySelectorAll('h2 + p.muted, h3 + p.muted, .panel-head > span.muted, .panel-head > p.muted').forEach((p) => {
    if (p.hidden || !muet(p) || texte(p).length < 40) return;
    const titre = p.matches('.panel-head > *') ? p.parentElement.querySelector('h2, h3') : p.previousElementSibling;
    if (!titre) return; info(titre, texte(p)); p.hidden = true;
  });
  // 3) l'explication d'un bouton : une vraie bulle (le « title » du navigateur est lent et minuscule)
  host.querySelectorAll('button[title], a[title], label[title], [role=tab][title]').forEach((b) => {
    if (b.dataset.bulle || !b.title.trim()) return; b.dataset.bulle = esc(b.title.trim()); if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', b.textContent.trim() || b.title.trim()); b.removeAttribute('title');
  });
}

let obs = null; let minu = 0;
export function legendes(host) {
  obs?.disconnect(); passer(host);
  obs = new MutationObserver(() => { clearTimeout(minu); minu = setTimeout(() => passer(host), 60); });
  obs.observe(host, { childList: true, subtree: true });
}
