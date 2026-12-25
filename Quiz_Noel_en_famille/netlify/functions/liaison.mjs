// Relais de secours du quiz de Noël : passe les messages entre la télé et un cellulaire
// quand le réseau bloque le lien direct. Les messages sont effacés dès qu'ils sont lus,
// et tout le reste de la partie est effacé à l'ouverture suivante de la télé.
import { getStore } from '@netlify/blobs';

const dodo = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ATTENTE = 8000, PAS = 350;
const okId = (s) => /^[a-z0-9]{4,24}$/i.test(s || '');
const json = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store' } });

export async function traiter(m, S) {
  const code = String(m.code || ''); if (!/^[A-Z0-9]{4}$/.test(code)) return [{ err: 'code' }, 400];
  const haut = `haut/${code}/`, bas = (c) => `bas/${code}/${c}`, des = (c) => `des/${code}/${c}`;
  const fin = Date.now() + ATTENTE;
  if (m.a === 'cell-envoyer') {
    if (!okId(m.cid) || !Array.isArray(m.msgs)) return [{ err: 'cid' }, 400];
    const t = Date.now(); await S.setJSON(`${haut}${String(t).padStart(15, '0')}-${m.cid}-${Math.random().toString(36).slice(2, 7)}`, { cid: m.cid, msgs: m.msgs.slice(0, 40) }, { metadata: { t } });
    return [{ ok: 1 }];
  }
  if (m.a === 'cell-lire') {
    if (!okId(m.cid)) return [{ err: 'cid' }, 400];
    do {
      const v = await S.get(bas(m.cid), { type: 'json' });
      if (v && v.n !== m.n) { if (v.nd && v.nd !== m.nd) v.dessins = await S.get(des(m.cid)); return [v]; }
      await dodo(PAS);
    } while (Date.now() < fin);
    return [{}];
  }
  if (m.a === 'tele-debut') { // ménage : cette partie, et tout ce qui a plus de 12 h
    const { blobs } = await S.list();
    await Promise.all(blobs.slice(0, 500).map(async (b) => { if (b.key.split('/')[1] === code) return S.delete(b.key); const x = await S.getMetadata(b.key); if (!x || Date.now() - (x.metadata.t || 0) > 432e5) return S.delete(b.key); }));
    return [{ ok: 1 }];
  }
  if (m.a === 'tele-lire') {
    do {
      const { blobs } = await S.list({ prefix: haut });
      if (blobs.length) {
        const cles = blobs.map((b) => b.key).sort().slice(0, 60);
        const l = await Promise.all(cles.map((k) => S.get(k, { type: 'json' }).then((v) => v && { k, ...v }))); await Promise.all(cles.map((k) => S.delete(k)));
        return [{ l: l.filter(Boolean) }];
      }
      await dodo(PAS);
    } while (Date.now() < fin);
    return [{ l: [] }];
  }
  if (m.a === 'tele-envoyer') {
    const metadata = { t: Date.now() };
    await Promise.all(Object.entries(m.pour || {}).slice(0, 40).map(async ([c, v]) => {
      if (!okId(c)) return; if (v === null) return Promise.all([S.delete(bas(c)), S.delete(des(c))]);
      if (v.dessins) await S.set(des(c), String(v.dessins), { metadata });
      await S.setJSON(bas(c), { n: v.n, qui: v.qui, nd: v.nd, etat: v.etat }, { metadata });
    }));
    return [{ ok: 1 }];
  }
  return [{ err: 'action' }, 400];
}

export default async (req) => {
  const o = req.headers.get('origin'); let h = ''; try { h = new URL(o).hostname; } catch { /* absent */ }
  if (!/(^|--)quiz-de-noel-en-famille\.netlify\.app$/.test(h)) return json({ err: 'origine' }, 403);
  let m; try { m = await req.json(); } catch { return json({ err: 'json' }, 400); }
  const [r, st] = await traiter(m, getStore({ name: 'liaison', consistency: 'strong' })); return json(r, st || 200);
};
export const config = { path: '/liaison', method: 'POST' };
