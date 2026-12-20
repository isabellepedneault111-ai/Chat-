// Le tour éclair : 60 secondes, un projecteur sur le vrai bouton, une ligne technique par étape. Pour qui connaît
// la musique (Frog) et n'a pas envie de lire : on voit où est quoi, on sait ce que ça fait, on joue.
// Il avance tout seul (7 s par étape) ; Suivant, Retour, Passer, ou Échap. Une fois par appareil, puis dans « ? ».
import { store } from './ui.js';

const ETAPES = [
  ['#nav [data-id=studio]', 'Jouer', 'Séquenceur 16 pas, progressions d’accords, Telidon (visuels réactifs audio/MIDI), cercle, cathédrale (orchestration générative), Mon studio (MIDI, pont ASIO).'],
  ['#enrBtn', '● Enregistrer', 'REC multipiste global : app, micro, entrées actives, voies du pont. Une piste par source, export en WAV séparés.'],
  ['#filetBtn, #nav [data-id=studio]', 'Le filet', 'Tampon circulaire : la dernière minute est toujours gardée. Un clic la fige, tu coupes le bon bout.'],
  ['.nav-session', 'Se lancer', 'Séance guidée et minutée : une cible, des étapes, une prise à la fin.'],
  ['#nav [data-id=ecrire]', 'Écrire', 'Journal, paroles (syllabes, rimes, synonymes), placement prosodique des mots sur une pièce.'],
  ['#nav [data-id=carnet]', 'Retrouver', 'Le mur partagé (sons, textes, images) et le chantier : commentaires horodatés sur une chanson.'],
  ['#nav [data-id=apprendre]', 'Apprendre', 'Voix + piano MIDI, tessiture et type de voix, analyse d’une pièce : BPM, tonalité, accords.'],
  ['#nav [data-id=relier]', 'Se relier', 'Échanges asynchrones de sons, calendrier, plan de six mois, rituels de lune.'],
  ['.tool-guide', '?', 'Où faire quoi : l’index de tout, avec recherche. Ce tour s’y relance.'],
];
const DUREE = 7000;

export function lancerTourEclair({ onFin } = {}) {
  if (document.querySelector('.te-voile')) return;
  let i = 0, minu = 0;
  const v = document.createElement('div'); v.className = 'te-voile'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Tour éclair de l’app');
  v.innerHTML = `<div class="te-trou"></div><div class="te-bulle"><p class="te-k">Tour éclair <span class="te-n mono"></span></p><h2></h2><p class="te-t"></p><div class="te-barre"><i></i></div><div class="te-b"><button type="button" class="btn small" data-te="ret" aria-label="Étape précédente">←</button><button type="button" class="btn small primary" data-te="suiv">Suivant</button><button type="button" class="btn small" data-te="fin">Passer</button></div></div>`;
  document.body.append(v);
  const trou = v.querySelector('.te-trou'), bulle = v.querySelector('.te-bulle'), barre = v.querySelector('.te-barre i');
  const cible = (sel) => sel.split(',').map((x) => document.querySelector(x.trim())).find((e) => e && e.getBoundingClientRect().width > 0);
  function montrer() {
    clearTimeout(minu);
    const [sel, titre, texte] = ETAPES[i]; const e = cible(sel);
    v.querySelector('h2').textContent = titre; v.querySelector('.te-t').textContent = texte; v.querySelector('.te-n').textContent = `${i + 1}/${ETAPES.length}`;
    v.querySelector('[data-te=suiv]').textContent = i === ETAPES.length - 1 ? 'Jouer!' : 'Suivant';
    if (e) {
      const r = e.getBoundingClientRect(); const m = 6;
      Object.assign(trou.style, { left: `${r.left - m}px`, top: `${r.top - m}px`, width: `${r.width + 2 * m}px`, height: `${r.height + 2 * m}px`, opacity: 1 });
      const bas = r.bottom + 14, w = Math.min(340, innerWidth - 24);
      bulle.style.width = `${w}px`; bulle.style.left = `${Math.max(12, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 12))}px`;
      bulle.style.top = bas + 200 < innerHeight ? `${bas}px` : `${Math.max(12, r.top - 214)}px`;
    } else { trou.style.opacity = 0; bulle.style.left = `${(innerWidth - 340) / 2}px`; bulle.style.top = '30vh'; }
    barre.style.transition = 'none'; barre.style.width = '0%'; requestAnimationFrame(() => { barre.style.transition = `width ${DUREE}ms linear`; barre.style.width = '100%'; });
    minu = setTimeout(() => aller(1), DUREE);
  }
  function aller(d) { i += d; if (i < 0) i = 0; if (i >= ETAPES.length) { fermer(); return; } montrer(); }
  function fermer() { clearTimeout(minu); v.remove(); removeEventListener('keydown', touche, true); removeEventListener('resize', montrer); store.set('tourEclairVu', true); onFin?.(); }
  const touche = (e) => { if (e.key === 'Escape') { e.preventDefault(); fermer(); } else if (e.key === 'ArrowRight') aller(1); else if (e.key === 'ArrowLeft') aller(-1); };
  v.addEventListener('click', (e) => { const a = e.target.closest('[data-te]')?.dataset.te; if (a === 'suiv') aller(1); else if (a === 'ret') aller(-1); else if (a === 'fin') fermer(); });
  addEventListener('keydown', touche, true); addEventListener('resize', montrer);
  montrer();
}
export const tourEclairVu = () => store.get('tourEclairVu', false);
