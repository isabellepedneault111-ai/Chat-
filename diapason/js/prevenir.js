// 📲 Prévenir l'autre, maintenant : une case dans Nos échanges. Le serveur choisit le texto (si les réglages privés
// de Netlify l'ont) ou la notification sur son téléphone (s'il l'a activée). Aucun numéro dans l'app.
import { espace } from './espace.js';
import { store, toast } from './ui.js';

const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const prevenirHTML = (qui) => `<label class="check rl-prev"><input type="checkbox" data-prevenir ${store.get('prevenirAutre', true) ? 'checked' : ''}> 📲 Prévenir ${esc(qui)} tout de suite <small>(texto ou notification sur son téléphone)</small></label>`;
export const prevenirCoche = (box) => { const c = box?.querySelector('[data-prevenir]'); if (c) store.set('prevenirAutre', c.checked); return !!c?.checked; };

export async function prevenir(texte, qui) {
  if (!espace.id || !espace.me) return;
  try {
    const r = await (await fetch(`/api/push/${espace.id}/${encodeURIComponent(espace.me)}/prevenir`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ texte: String(texte || '').slice(0, 200) }) })).json();
    if (r.envoye) toast(r.par === 'texto' ? `📲 ${qui} a reçu un texto.` : `📲 ${qui} a reçu une notification sur son téléphone.`);
    else if (r.raison === 'rien') toast(`${qui} le verra en ouvrant l’app. (Pour le prévenir : les textos se règlent dans Netlify, ou ${qui} active « La relance douce » sur son téléphone, dans Le mur › ⚙ Réglages.)`);
    else if (r.raison === 'trop') toast(`Déjà 12 avertissements aujourd’hui : ${qui} le verra en ouvrant l’app.`);
  } catch { /* hors ligne : il le verra en ouvrant l'app */ }
}
