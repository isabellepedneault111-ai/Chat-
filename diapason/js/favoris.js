// ★ Nos favoris : les modules qu'on aime, épinglés sur le côté (ordinateur) ou derrière l'étoile de l'en-tête
// (cellulaire). Chaque page a son « ☆ Épingler » dans sa barre d'onglets. Gardés sur cet appareil, dans l'ordre
// où on les épingle ; en mode « ✎ Ranger », on les déplace ou on les retire.
import { store } from './ui.js';

const DEFAUT = ['jammer', 'telidon', 'oreille', 'mots', 'relais'];
let catalogue = {}; // id → { sym, nom, href }
let rail = null; let pop = null; let range = false;

export const favoris = () => store.get('favoris', DEFAUT).filter((id) => catalogue[id]);
const garder = (L) => { store.set('favoris', L); dessiner(); dispatchEvent(new CustomEvent('flip:favoris')); };
export const estFavori = (id) => favoris().includes(id);
export function basculerFavori(id) { const L = favoris(); garder(L.includes(id) ? L.filter((x) => x !== id) : [...L, id]); }

const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ici = () => location.hash.replace(/^#\/?/, '').split(/[?/]/)[0];
function itemsHTML() {
  const L = favoris(); const id0 = ici();
  if (!L.length) return '<p class="fav-vide">Rien d’épinglé. Sur une page, touche <b>☆ Épingler</b>.</p>';
  return L.map((id, i) => { const m = catalogue[id]; return `<div class="fav-it ${id === id0 ? 'on' : ''}"><a href="${m.href}" title="${esc(m.nom)}" ${id === id0 ? 'aria-current="page"' : ''}><span class="fav-sym" aria-hidden="true">${esc(m.sym)}</span><span class="fav-nom">${esc(m.nom)}</span></a>${range ? `<span class="fav-ranger"><button type="button" data-fav-haut="${i}" ${i ? '' : 'disabled'} aria-label="Monter ${esc(m.nom)}">↑</button><button type="button" data-fav-ot="${esc(id)}" aria-label="Retirer ${esc(m.nom)} des favoris">✕</button></span>` : ''}</div>`; }).join('');
}
function dessiner() {
  if (rail) rail.querySelector('.fav-l').innerHTML = itemsHTML();
  if (rail) rail.querySelector('[data-fav-mode]').textContent = range ? '✓ Fini' : '✎ Ranger';
  if (pop && !pop.hidden) pop.querySelector('.fav-l').innerHTML = itemsHTML();
  document.querySelectorAll('.fav-pin').forEach((b) => { const on = estFavori(b.dataset.favId); b.setAttribute('aria-pressed', on); b.textContent = on ? '★ Épinglé' : '☆ Épingler'; b.title = on ? 'Retirer de mes favoris (sur le côté)' : 'Épingler cette page dans mes favoris (sur le côté)'; });
}
function clic(e) {
  const h = e.target.closest('[data-fav-haut]'); if (h) { const L = favoris(); const i = +h.dataset.favHaut; [L[i - 1], L[i]] = [L[i], L[i - 1]]; garder(L); return; }
  const o = e.target.closest('[data-fav-ot]'); if (o) { garder(favoris().filter((x) => x !== o.dataset.favOt)); return; }
  if (e.target.closest('[data-fav-mode]')) { range = !range; dessiner(); }
}

// Le bouton ☆ d'une page : posé par le routeur dans la barre d'onglets.
export function boutonEpingler(id) {
  if (!catalogue[id]) return null;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'fav-pin'; b.dataset.favId = id;
  b.addEventListener('click', () => { basculerFavori(id); });
  setTimeout(dessiner); return b;
}

export function installerFavoris(cat) {
  catalogue = cat;
  rail = document.createElement('nav'); rail.className = 'fav-rail'; rail.setAttribute('aria-label', 'Mes favoris');
  rail.innerHTML = '<p class="fav-t">★ Favoris</p><div class="fav-l"></div><button type="button" class="fav-mode" data-fav-mode>✎ Ranger</button>';
  rail.addEventListener('click', clic); document.body.append(rail); document.body.classList.add('avec-favoris');
  // Sur cellulaire : l'étoile de l'en-tête ouvre la même liste.
  const tools = document.querySelector('.tools');
  if (tools) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-btn fav-btn'; b.setAttribute('aria-label', 'Mes favoris'); b.setAttribute('aria-expanded', 'false'); b.dataset.tip = 'Mes favoris : mes modules épinglés'; b.innerHTML = '<b aria-hidden="true">★</b>';
    pop = document.createElement('div'); pop.className = 'fav-pop'; pop.hidden = true; pop.innerHTML = '<p class="fav-t">★ Mes favoris</p><div class="fav-l"></div>';
    b.addEventListener('click', (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; b.setAttribute('aria-expanded', !pop.hidden); dessiner(); });
    pop.addEventListener('click', clic);
    document.addEventListener('click', (e) => { if (!pop.hidden && !e.target.closest('.fav-pop, .fav-btn')) { pop.hidden = true; b.setAttribute('aria-expanded', 'false'); } });
    tools.prepend(b); document.body.append(pop);
  }
  addEventListener('hashchange', () => { if (pop) pop.hidden = true; dessiner(); });
  dessiner();
}
