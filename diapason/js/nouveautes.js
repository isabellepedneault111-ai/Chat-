// Nouveau pour toi : ce que l'autre a fait depuis ta dernière visite, et ce qu'il n'a pas encore vu de toi.
// Pas de notification qui sonne : une liste calme, en haut de l'accueil, qui se vide quand on a regardé.
import { espace, profileOf } from './espace.js';
import { MEMBERS, STAGES } from './duo.js';
import { deLautre, vu } from './suivi.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MUR = new Set(['note', 'texte', 'audio', 'lien', 'image', 'essai', 'paroles']);
const titre = (e) => `« ${esc((e.title || 'sans titre').slice(0, 60))} »`;
const quand = (t) => new Date(t).toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' });
// La visite précédente est figée au premier affichage de la page : la liste ne s'efface pas sous les yeux.
const fige = {};

// Le bloc des nouveautés sur l’accueil : ce qui a changé depuis ma dernière visite.
export function nouveautesHTML() {
  if (!espace.connected || !espace.me) return '';
  const k = `${espace.id}:${espace.me}`;
  if (!(k in fige)) fige[k] = espace.meta.seen?.[espace.me] || 0;
  const depuis = fige[k];
  const mem = espace.meta.members || MEMBERS;
  const o = mem.find((m) => m !== espace.me) || 'l’autre';
  const de = (e) => e.author === o && !e.demo && !e.data?.demo;
  const items = [];
  if (depuis) {
    const neufs = espace.entries.filter((e) => de(e) && e.createdAt > depuis);
    const relais = neufs.filter((e) => e.data?.relais);
    if (relais.length) items.push([`${relais.length} ${relais.length > 1 ? 'envois' : 'envoi'} au relais : ${relais.slice(0, 2).map(titre).join(', ')}`, '#/relais']);
    const rencontres = neufs.filter((e) => e.data?.rencontre?.length === 2 && !e.data?.pochette);
    rencontres.slice(0, 2).forEach((e) => items.push([`a fait se rencontrer deux idées : ${titre(e)}`, '#/carnet']));
    const mur = neufs.filter((e) => MUR.has(e.type) && !e.data?.relais && !e.data?.rencontre && !e.data?.journal && !e.data?.atelier && !e.data?.etincelle && !e.data?.exemple);
    if (mur.length) items.push([`${mur.length > 1 ? `${mur.length} idées` : 'une idée'} au mur : ${mur.slice(0, 3).map(titre).join(', ')}`, '#/carnet']);
    const pochettes = neufs.filter((e) => e.data?.pochette);
    if (pochettes.length) items.push([`une pochette : ${titre(pochettes[0])}`, '#/carnet']);
    const pages = neufs.filter((e) => e.data?.journal || e.data?.atelier).length;
    if (pages) items.push([`${pages} page${pages > 1 ? 's' : ''} au journal`, '#/ecrire']);
    const etincelles = neufs.filter((e) => e.data?.etincelle).length;
    if (etincelles) items.push([`${etincelles} étincelle${etincelles > 1 ? 's' : ''}`, '#/etincelles']);
    const montees = espace.entries.flatMap((e) => (e.data?.moves || []).filter((m) => m.by === o && m.at > depuis && m.to > m.from).map((m) => [e, m])).slice(-3);
    montees.forEach(([e, m]) => items.push([`a fait monter ${titre(e)} : ${esc(STAGES[m.to]?.label || '')}`, '#/carnet']));
    const reponses = espace.entries.filter((e) => e.author === espace.me && (e.data?.replies || []).some((r) => r.by === o && r.at > depuis));
    reponses.slice(0, 3).forEach((e) => items.push([`a répondu à ${titre(e)}`, '#/carnet']));
    const pf = profileOf(o);
    if (pf?.doneAt > depuis) items.push(['a fait son point de départ : votre portrait commun est prêt', '#/depart']);
  }
  // Ce que l'autre n'a pas encore vu de moi, depuis sa dernière visite.
  const sa = espace.meta.seen?.[o];
  const pasVu = sa ? espace.entries.filter((e) => e.author === espace.me && !e.demo && !e.data?.demo && e.createdAt > sa && (MUR.has(e.type) || e.data?.relais)) : [];
  const rappel = sa && !profileOf(o)?.doneAt ? `${esc(o)} n’a pas encore fait son point de départ.` : '';
  const nv = deLautre(); const nvAVoir = nv.filter((e) => !vu(espace.me, e.id)).length;
  const lienNv = nv.length ? `<a class="nouveau-tout" href="#/nouvelles">Nos nouvelles${nvAVoir ? ` : <b>${nvAVoir} à voir</b>` : ''}, avec les cases « vu » et « j’ai fait ça » →</a>` : '';
  if (!items.length && !pasVu.length && !rappel) return lienNv ? `<section class="nouveau">${lienNv}</section>` : '';
  return `<section class="nouveau">${lienNv}
    ${items.length ? `<p class="nouveau-k">Nouveau pour toi, depuis ${quand(depuis)}</p>
    <ul>${items.slice(0, 7).map(([t, h]) => `<li><a href="${h}"><b>${esc(o)}</b> ${t} →</a></li>`).join('')}</ul>` : ''}
    ${pasVu.length || rappel ? `<p class="nouveau-attente">${pasVu.length ? `${esc(o)} n’a pas encore vu ${pasVu.length > 1 ? `tes ${pasVu.length} derniers ajouts` : `ton ${titre(pasVu[0])}`} (sa dernière visite : ${quand(sa)}).` : ''} ${rappel}</p>` : ''}
  </section>`;
}

// ---------- Les mises à jour, montrées une seule fois ----------
// À la première ouverture après une mise à jour, chacun voit une fois ce qui a changé : Frog, avec le mot de Zaza ;
// Zaza, avec l'aperçu de ce que Frog va découvrir. Chaque version garde sa liste : s'il en a manqué plusieurs, il les voit toutes, la plus récente en premier.
export const VERSIONS = [
  { v: '1.82', quand: '2026-12-30', titre: 'Prévenir Frog', items: [
    ['📲 Prévenir tout de suite', ['Dans Nos échanges, au moment d’envoyer un son ou des mots : la case <b>« 📲 Prévenir … tout de suite »</b> (cochée d’office, elle se souvient de ton choix). L’autre reçoit un <b>texto</b> si les réglages Twilio sont dans Netlify, sinon une <b>notification</b> sur son téléphone s’il a activé « La relance douce ».', 'Pour ne pas inonder : au plus 12 par jour, et une seule aux 45 secondes. Le coucou du jour continue comme avant.']],
  ] },
  { v: '1.81', quand: '2026-12-29', titre: 'Telidon, en plus simple', items: [
    ['🎥 La caméra d’abord', ['Telidon › <b>Caméra</b> : aucune, celle de l’ordi, ou la <b>Kinect</b>. Ses options apparaissent seulement quand elle est choisie, avec un bouton <b>Démarrer la Kinect</b> (sur le Mac où elle est installée).']],
    ['🌀 Un seul style', ['<b>Telidon</b>, <b>Psychédélique</b> ou <b>Les deux</b>. Les images changent toutes seules. « Garder celle-ci » arrête le défilement; « Une autre » passe à la suivante.']],
    ['🖼 Choisir mes décors', ['Dans un menu qui se déroule : un seul décor choisi reste à l’écran, plusieurs passent à tour de rôle. Même chose pour les effets psychédéliques. Le reste est rangé dans « Plus de réglages ».']],
  ] },
  { v: '1.80', quand: '2026-12-29', titre: 'Choisir sa caméra', items: [
    ['🎥 Quelle caméra', ['Telidon › 🎥 Toi : un nouveau choix « Quelle caméra » : celle du Mac, une caméra USB, ou une <b>caméra virtuelle</b> (OBS, TouchDesigner…), marquée ✦. FLIP s’en souvient.']],
    ['🎮 Et la Kinect', ['Sur Mac, la Kinect v2 ne se branche pas toute seule. Le chemin : un logiciel qui la lit (TouchDesigner + FreenectTD) → une caméra virtuelle (OBS) → « Quelle caméra » dans Telidon. Les étapes sont dans « 🎮 Une Kinect? », sous le choix de caméra.']],
  ] },
  { v: '1.79', quand: '2026-12-28', titre: 'Tes modules, à portée de main', items: [
    ['★ Les favoris', ['Sur un grand écran, tes modules préférés sont épinglés <b>sur le côté gauche</b> : un clic, tu y es. Sur cellulaire, c’est l’<b>étoile ★</b> de l’en-tête.', 'Sur chaque page, <b>☆ Épingler</b> (à droite des onglets) l’ajoute ; <b>★ Épinglé</b> la retire. « ✎ Ranger » pour changer l’ordre. Au départ : Jammer, Telidon, L’oreille, Mots sur la grille, Nos échanges.']],
    ['⌨ Comme dans un logiciel de musique', ['<b>Espace</b> : lancer ou arrêter, dans Jammer, Le beat et Mots sur la grille.', '<b>?</b> : la liste des raccourcis. <b>/</b> : chercher.']],
    ['⚡ Plus rapide', ['Chaque page se charge quand on y va, au lieu de tout télécharger au départ, et tes favoris se préparent en douce : y aller est instantané.']],
  ] },
  { v: '1.78', quand: '2026-12-28', titre: 'Mots sur la grille, plus léger', items: [
    ['Moins de boutons par ligne', ['Sur chaque ligne, il reste l’essentiel : <b>↻ Une autre</b>, <b>▶</b> (l’écouter) et <b>✏️ Ajuster</b>. Le reste est dans le <b>⋯</b> de la ligne : 🔇 Silence ici, 🔁 En boucle, ▶ d’ici, ajouter avant/après, monter, descendre, chœurs, le rythme de la ligne.']],
    ['La fin repliée', ['En bas, « Et ensuite… » se déplie au besoin : essayer 7 rythmes, copier le texte, mettre au journal, comment c’est fait.', 'En haut de la page, on lit maintenant « Écrire · mots sur la grille » : on est bien dans Écrire.']],
  ] },
  { v: '1.77', quand: '2026-12-28', titre: 'Mon studio, en trois onglets', items: [
    ['Une chose à la fois', ['Mon studio ne s’empile plus : trois onglets en haut. <b>🏠 Mes appareils</b> (ta pièce, détecter, placer, partager) · <b>🎹 Clavier et GarageBand</b> (entendre ton clavier MIDI, relier GarageBand) · <b>🔊 Frog et la console</b> (le son dans les enceintes de l’autre, le pont de la Xone).', 'L’onglet choisi reste choisi. Et la recherche (« enceintes », « garageband », « pont »…) ouvre directement le bon.']],
  ] },
  { v: '1.76', quand: '2026-12-28', titre: 'Le grand tour', items: [
    ['Qu’est-ce qu’on fait ? (l’accueil)', ['Les huit portes de l’accueil sont à jour : ● Enregistrer · 🥁 Jammer · ✍ Écrire une chanson · 🎙 Chanter sur ma chanson · 🎧 Trouver les accords · ▣ Tripper avec l’image · ⇄ Envoyer un son à Frog · Nos idées.']],
    ['Moins de doublons', ['Le kit n’est plus en double dans Le beat : il vit dans <b>Jouer › 🥁 Jammer</b>.', 'Mots sur la grille n’affiche plus les pastilles de la voix (Miroir, Gym vocal…) : il est dans Écrire, point.']],
    ['Une barre Jouer qui tient', ['Jouer : Jammer · Le beat · Telidon · La cathédrale · Mon studio, et « Plus » pour le labo et le cercle. Plus rien de coupé au bout.']],
    ['Petites clartés', ['Telidon dessine tout de suite en arrivant (plus d’écran noir).', 'L’oreille : « ● Enregistrer au micro » (au lieu de « mon clavier », qui se mêlait avec 🎹 Mon clavier MIDI).']],
  ] },
  { v: '1.75', quand: '2026-12-28', titre: 'Plus loin que 1981', items: [
    ['🌀 Le rendu psychédélique', ['Telidon › <b>🌀 Le rendu</b> › « Psychédélique » : l’écran passe dans la carte graphique, qui le replie et le réinjecte en lui-même. Quatre effets : <b>tunnel infini</b> (chaque image retombe dans la précédente, en tournant), <b>fractale</b> (un mandala à six branches), <b>spirale sans fin</b> (l’image se répète en elle-même à l’infini), <b>liquide</b> (ça ondule, les couleurs se séparent).', '« Tout seul » change d’effet toutes les 16 basses fortes. La basse pousse tout : plus ça cogne, plus ça aspire.', 'Avec 🎥 « Ton image », tu entres dans le tunnel, la fractale, la spirale. Les mots quantiques et le conte passent dedans aussi. « Telidon 1981 » revient aux gros pixels.']],
    ['😌 Doux pour les yeux', ['Coché d’office (bloc 🎵 Le son) : les couleurs tournent toutes les 4 basses fortes au lieu de chacune, les basses éclairent moins fort, le mouvement « glitch » est mis de côté, et les mots quantiques changent lentement (une seconde et plus) et restent 7 secondes. Décoche pour le mode stroboscopique.']],
  ] },
  { v: '1.74', quand: '2026-12-28', titre: 'Telidon, plus clair, et quantique', items: [
    ['Quatre blocs, et c’est tout', ['Telidon se lit maintenant en quatre blocs : <b>🎵 Le son</b> (ce qui fait danser l’image), <b>🖼 Le décor</b> (le fond et ses couleurs, avec « ⏭ Chapitre suivant » ou « Nouvelle image »), <b>🎥 Toi, devant la caméra</b> et <b>✨ Par-dessus</b>.', 'La caméra a un seul choix à trois positions : <b>Éteinte</b> · <b>Tes mouvements</b> (tu ne te vois pas : tes gestes font éclater des formes et laissent une trace) · <b>Ton image</b> (tu te vois en Telidon, et tu peux te détourer).', '« Pattern suivant » s’appelle maintenant <b>Mouvement › 🌀 Un autre</b> : c’est la façon dont toute l’image bouge (vagues, tunnel, kaléidoscope…). « Tout seul » en change de lui-même.']],
    ['⚛ Les mots quantiques', ['Des mots naissent à deux possibles à la fois et scintillent, indécis : « feu | eau », « toi | moi », ou deux lignes de <b>vos</b> chansons, les titres de vos idées, vos noms. Ils ne choisissent qu’au moment d’être observés, et l’observateur, c’est la musique : un temps fort. Sans musique, ils restent en suspens, puis s’effacent.', 'Le choix se fait au vrai hasard de l’appareil.']],
    ['🎹 Frog sur ton écran', ['Reliés par « Jouer dans les enceintes » (Mon studio), vos deux appareils s’envoient aussi les notes de leurs claviers : celles de l’autre apparaissent dans Telidon, plus grosses, couleur mûre.', 'Et les mots quantiques sont <b>intriqués</b> : quand un mot choisit sur un écran, il apparaît au même instant sur l’autre.']],
  ] },
  { v: '1.73', quand: '2026-12-28', titre: 'Le conte', items: [
    ['📖 Le conte', ['Telidon › « 📖 Le conte · chapitre suivant » (ou Réglages › Scène › Le conte) : des décors qui se suivent, chacun avec <b>ses couleurs et son mouvement</b>. L’aube sur le lac (rose, vagues), la ville la nuit (bleue, défilement), la forêt (verte, pouls), la mer, les étoiles (néon, tunnel), la maison plus grande dedans (froide, un couloir qui t’aspire), le vieux film (sépia, glitch), le studio.', 'La page tourne toute seule toutes les 12 basses fortes, ou d’un grand geste devant la caméra. Le nom du chapitre s’affiche un instant.']],
    ['✂️ Avec le miroir détouré', ['Quand tu te détoures, c’est le conte qui défile derrière toi : tu traverses les chapitres pendant que tu chantes.']],
    ['De nouvelles scènes', ['Dans Réglages › Scène, on peut aussi choisir un seul décor : la ville, la forêt, la mer, les étoiles, la maison.']],
    ['🎨 Les ambiances', ['Réglages › <b>Ambiance</b> : jour, aube, nuit, forêt, néon, froid, sépia, pour garder les mêmes couleurs ; « selon la scène » (le conte donne la sienne à chaque chapitre) ; ou <b>🎲 Surprise</b> : une autre ambiance toutes les 6 basses fortes, même en plein chapitre.']],
  ] },
  { v: '1.72', quand: '2026-12-28', titre: 'Toi, en Telidon', items: [
    ['🪞 Miroir Telidon', ['Telidon › « 🪞 Miroir Telidon » : ta caméra redessine ton image avec les 16 couleurs de Telidon, en gros pixels tramés, comme un écran de 1981. Les couleurs tournent avec la musique, les formes des notes passent par-dessus, et les patterns (tunnel, kaléidoscope…) te transforment. Pour te voir tel quel : Réglages › Mouvement › Fixe.', 'L’image reste sur l’ordi : rien n’est enregistré ni envoyé.']],
    ['✂️ Toi seule, devant des fonds qui changent', ['En miroir, touche « ✂️ Me détourer » et sors du cadre 3 secondes : FLIP retient la pièce vide. Reviens : il ne reste que toi, devant un fond Telidon (paysage, grille, compositions). Un nouveau fond « pop » toutes les 8 basses fortes, et tu grossis ou rapetisses avec les basses.', 'Ça marche mieux avec l’ordi immobile et une lumière qui ne change pas. Si des bouts de la pièce restent, « Refaire le détourage » ou la Sensibilité.']],
  ] },
  { v: '1.71', quand: '2026-12-28', titre: 'Jammer a sa page, et Telidon te voit', items: [
    ['🥁 Jammer, en premier dans Jouer', ['<b>Jouer › 🥁 Jammer</b> : la page s’ouvre sur ▶ le beat et les huit pads. Ton clavier MIDI et les notes sûres sont juste en dessous.']],
    ['🎥 Telidon te voit', ['Telidon › « 🎥 Ma caméra » : tu bouges, l’image bouge. Des formes éclatent là où tu bouges (à gauche les graves, à droite les aigus), ta silhouette se dessine en couleurs Telidon, et un grand geste change le pattern. L’image de la caméra reste sur l’ordi : rien n’est enregistré ni envoyé.', 'Plus tard, la Kinect viendra au même endroit, avec la profondeur.']],
    ['Une scène, ça se voit', ['Dans les réglages de Telidon, une scène choisie se dessine maintenant en 2 secondes, avec son nom.']],
  ] },
  { v: '1.70', quand: '2026-12-28', titre: 'Ton kit, et de quoi jammer', items: [
    ['🥁 Jammer', ['<b>Jouer › 🥁 Jammer</b>, la première page de Jouer : huit pads (grosse caisse, caisse claire, charleston fermé et ouvert, claps, deux toms, cloche). Au doigt, aux touches A S D F · J K L ; de l’ordi, ou au clavier MIDI (« 🥁 Batterie » dans la pastille 🎹).', '« ● Dans la grille » : ce que tu frappes pendant que le beat tourne s’écrit dans la grille, sans arrêter la musique.']],
    ['🎹 Jammer avec ton clavier', ['Au même endroit : ▶ le beat, ton clavier MIDI branché, et les <b>notes sûres</b> du moment (impossible de sonner faux), avec les notes de l’accord en jaune.']],
    ['Depuis la 1.69, ce que tu n’avais peut-être pas vu', ['🎸 <b>Relier GarageBand</b> (Mon studio) : le beat, l’orchestre et ta mélodie joués par GarageBand.', '🎹 <b>L’oreille voit ton clavier</b> : accords, tonalité et fil en direct, même pendant que GarageBand joue.', '∿ <b>Le labo</b> est dans Jouer.', '✨ Revoir les nouveautés en tout temps : cherche « nouveautés », ou touche le numéro de version sous FLIP.']],
  ] },
  { v: '1.69', quand: '2026-12-28', titre: 'Un mot et on y est, et ton clavier qui sonne', items: [
    ['🔍 Chercher, partout', ['En haut, la loupe « Chercher » (ou la touche / ). Tape un mot, ou touche 🎙 et dis-le : « midi », « l’oreille », « enceintes », « mot secret ». On arrive sur la page, et le bon bouton clignote.']],
    ['🎹 Entendre mon clavier MIDI', ['Branche ton clavier en USB : Mon studio › « 🎹 Faire jouer mon clavier » (ou cherche « midi »). Chaque touche joue un vrai son, sur toutes les pages : piano, piano électrique, cordes, chœur, harpe, célesta, flûte, cuivres. La pédale de sustain marche. Le son sort du Mac, ou de ton enceinte Bluetooth. Sur Mac : dans Chrome, pas Safari.']],
    ['🎹 L’oreille voit ton clavier', ['L’oreille › « 🎹 Mon clavier MIDI » : chaque accord que tu joues est nommé en direct, le clavier s’allume, la tonalité et sa gamme apparaissent, et le fil garde tes accords dans l’ordre. « ↻ En boucle dans le beat » les fait tourner. Tu joues dans GarageBand ? Ça marche aussi : décoche « le son de FLIP », GarageBand fait le son, L’oreille regarde.']],
    ['🎸 Relier GarageBand', ['Mon studio › « 🎸 Relier GarageBand » (ou cherche « garageband ») : le beat, l’orchestre de la cathédrale, la mélodie et les accords de Mots sur la grille partent aussi vers GarageBand, qui les joue avec ses instruments. Trois étapes, la première une seule fois sur le Mac. On coche ce qui part : une source à la fois = une piste à la fois.']],
    ['Où c’est, toujours écrit', ['Chaque résultat dit où il vit, par exemple « Apprendre › L’oreille ». À force, on apprend la carte de l’app. Les fautes passent (« orielle » trouve L’oreille), et vos chansons et vos idées du mur sont dedans aussi.']],
  ] },
  { v: '1.68', quand: '2026-12-28', titre: 'Un clavier sous la main', items: [
    ['🎹 Clavier et repères', ['Dans Mots sur la grille, le bouton 🎹 ouvre un clavier de deux octaves autour de ta voix, et les repères de la chanson : la tonalité, la gamme, les accords avec leur degré (I, V, vi, IV). Touche une note, un accord : tu l’entends.']],
    ['Pendant que tu chantes', ['L’accord qui joue s’allume et ses notes passent en or sur le clavier ; la note de la voix-guide est cerclée en bleu ; avec « Voir ma voix », la note que tu chantes s’allume en vert. « 🔔 Note maison » fait sonner la tonique en continu pour chanter juste par-dessus.']],
  ] },
  { v: '1.67', quand: '2026-12-21', titre: 'Dans les enceintes de l’autre', items: [
    ['Ce qui est là reste là', ['Plus de case « Garder » : ce qui est écrit reste écrit, que ça vienne de toi ou de FLIP. « ✨ Écrire des lignes » remplit les lignes vides, ou en ajoute au bout. Pour changer une ligne : tape dessus, ou « ↻ Une autre ».']],
    ['Moins de longs rectangles', ['La fin d’une ligne se tient une noire, puis la musique respire jusqu’à la ligne suivante (au lieu d’une note tenue jusqu’au bout). Tu veux la tenir ? Tire son bord dans ✏️ Ajuster.']],
    ['✏️ Ajuster une ligne en grand', ['Dans Mots sur la grille, « ✏️ Ajuster » (ou toucher la piste, sur un cellulaire) ouvre la ligne en grand : les notes en rangées, leur nom en petit sur le côté, et de gros blocs à glisser au doigt. De côté = le moment, en haut ou en bas = la note, le bord droit = la durée. « ▶ En boucle » la fait tourner pendant que tu ajustes, ↶ défait.']],
    ['🔊 Jouer dans les enceintes de Frog', ['Mon studio › « Jouer dans les enceintes » : sur ton cellulaire, « Envoyer mon son » ; sur l’ordi branché à la Xone, « Recevoir le son ». Tout ce que FLIP joue chez toi (le kit, le séquenceur, le clavier, l’orchestre, et ta voix si tu coches) sort par ses enceintes, en direct.']],
    ['On voit si on peut jouer serré', ['Une pastille, en bas, sur toutes les pages : branché, vers qui, et le délai mesuré. Dans la même pièce (même wifi), on joue serré. Sur l’ordi qui reçoit, on choisit la sortie (la Xone).']],
  ] },
  { v: '1.66', quand: '2026-12-21', titre: 'L’orchestre joue ta toune', items: [
    ['✍ Une chanson, par où tu veux', ['Dans Écrire, chaque chanson a ses portes : ✍ Écrire, 🎵 Sur la musique, 🎙 Improviser, 🎤 Chanter, 📜 En grand. C’est le même texte partout : un couplet écrit ici arrive sur la musique avec son nom, et une ligne changée sur la musique revient dans le texte.']],
    ['🎙 Partir de la musique', ['« 🎵 Partir d’une musique » crée une chanson qui commence par la toune : elle tourne en boucle, tu tapes ce qui te vient, et Entrée accroche les mots à la ligne qui joue.']],
    ['🎻 La cathédrale, comme tu la voyais', ['Toute ta chanson (Projet 1, Joy Walk…) jouée par un orchestre : les contrebasses à la basse, les cordes et la harpe aux accords, et la mélodie que L’oreille entend dans la chanson aux bois, puis aux violons. Les cors, les cuivres, le chœur et les timbales entrent quand ça doit s’ouvrir.']],
    ['On joue avec, en direct', ['Le plan de l’orchestre : chaque famille s’allume quand elle joue ; touche-la pour la couper ou la remettre. « Intime ↔ Épique » fait entrer ou sortir les musiciens. « La vraie toune ↔ L’orchestre seul » mélange les deux. ⬇ WAV garde la version que tu entends.']],
  ] },
  { v: '1.65', quand: '2026-12-21', titre: 'Ta version à toi', items: [
    ['🎯 Chante, FLIP retient', ['Dans Mots sur la grille, avec le micro (● M’enregistrer) : à la fin, « Garder ma version » prend tes notes, tes moments et tes notes tenues, syllabe par syllabe. La voix-guide chante ensuite ta version.']],
    ['Les autres lignes prennent ton style', ['Ton registre, les notes de l’accord où tu aimes te poser, ta façon de finir une phrase : les lignes que tu n’as pas chantées s’en inspirent.']],
    ['Écrire : on voit que c’est enregistré', ['Un badge vert « ✓ Enregistré tout seul » dit où est ta chanson (dans « Nos chansons », pour vous deux), et « 💾 Enregistrer maintenant » le confirme. Les synonymes viennent du dictionnaire de l’app : « seul » → isolé, solitaire, esseulé…']],
    ['Une piste qu’on lit', ['Chaque syllabe est une barre : plus elle est haute, plus la note est aiguë ; plus elle est longue, plus on la tient. La syllabe est écrite au-dessus, en clair ; la suite d’un mot commence par un tiret (« at », « -ten », « -tion »). Le nom de la note : au survol, ou en glissant.']],
    ['Un rythme par ligne', ['Dans le ⋯ d’une ligne : « Le rythme de cette ligne » (Lyrique 6, Sur le temps 7, Syncopé 9, En croches 13, Débit serré 21…), et « et toutes les lignes suivantes » pour faire basculer un refrain. FLIP réécrit ces lignes à la bonne longueur ; une pastille ⚡ montre les lignes qui ont leur propre rythme.']],
    ['Partir d’où tu veux', ['« ▶ d’ici » sur chaque ligne : un décompte, puis ça joue à partir de cette ligne. Une ligne peut aussi ne chanter que sur une mesure (⋯ › Le rythme de cette ligne › Une seule mesure).']],
    ['On voit pendant que ça chante', ['Le lecteur du bas est une petite barre ; la ligne chantée monte toute seule au-dessus, avec sa piste et le curseur. « 〰 Voir ma voix » ajoute la courbe de ta voix.']],
    ['Recommencer', ['« 🗑 Effacer ma prise » à côté de « Me réécouter », et « Plus › 🗑 Tout recommencer » pour repartir de 4 lignes vides sur cette chanson.']],
    ['Glisse les syllabes', ['Sur la piste de chaque ligne : glisse une syllabe de côté pour changer son moment (elle pousse ses voisines), tire son bord droit pour la tenir plus longtemps ou son bord gauche pour la faire commencer plus tôt, monte-la ou descends-la pour changer sa note. Une ligne trop longue montre toutes ses syllabes, serrées. Plus c’est aigu, plus la syllabe est haute. « ↺ Version FLIP » revient en arrière.']],
  ] },
  { v: '1.64', quand: '2026-12-21', titre: 'La boucle, sur plusieurs lignes', items: [
    ['🔁 Ma boucle', ['Dans Mots sur la grille, 🔁 sur une ligne la met dans la boucle (elle s’encadre en jaune). Choisis-en autant que tu veux, puis ▶ Écouter la boucle : seules ces lignes rejouent, en boucle. « ✕ Toute la chanson » revient à tout.']],
    ['Mots-clés : des pistes', ['FLIP n’essaie plus de tous les caser. Il prend aussi leur famille (rêve → rêver, rêveur) et des mots du même champ lexical.']],
    ['Plus clair', ['Les syllabes : « at·tends », plus « at·tend·s ». Le 🎤 du lecteur devient « 〰 Voir ma voix » : il montre ta justesse, il n’enregistre pas. Pour t’enregistrer : ● M’enregistrer.']],
    ['🗣 Voix-guide : oui / non', ['Pendant l’écoute, un bouton dans le lecteur coupe ou remet la voix qui chante tes lignes, tout de suite.']],
    ['Les syllabes sur les bons temps', ['La syllabe forte de chaque mot tombe sur un temps, de préférence le 1 ou le 3 ; les petits mots (le, de, tu) évitent le premier temps ; un mot n’est plus éparpillé. « Comme la chanson » se cale sur les temps et les attaques nettes, plus sur un coup de cymbale isolé. La voix-guide tient chaque note jusqu’à la suivante.']],
    ['Une voix-guide qui chante pour vrai', ['Les lignes vont par deux, comme une question et sa réponse : la 1re monte et reste en suspens (tierce ou quinte de l’accord), la 2e redescend se poser sur l’accord. Le sommet tombe sur la syllabe forte ; entre les deux, on avance d’une note de la gamme à la fois, sans répéter trois fois la même.']],
    ['Le pont : les vrais noms', ['Avec la Xone:4D, chaque témoin vert du pont porte le nom de son entrée : Micro · V1, FX2 · V2, FX1 · V3, Mix · V4, S/PDIF (gauche et droite).']],
    ['Le micro de l’ordi d’abord', ['Sur un ordinateur, si le micro par défaut est ton cellulaire d’à côté, FLIP prend celui de l’ordinateur.']],
  ] },
  { v: '1.63', quand: '2026-12-20', titre: 'Les silences, d’un geste', items: [
    ['Mots sur la grille, trois gestes', ['▶ Écouter (la musique et une voix-guide), ● M’enregistrer (tu chantes par-dessus, puis 🎧 Me réécouter), ✨ D’autres lignes. Le reste est dans « Plus ». L’accord principal n’est plus qu’un petit ★ dans la ligne d’info. Le Stop est gris : il ne ressemble plus à un REC. La barre flottante dit « ⚙ Réglages » en toutes lettres. La voix-guide chante maintenant tes lignes d’office (décochable dans les réglages). « ta maison », plus « ton maison ». 📌 Garder dit ce qu’il fait ; ⚙ Réglages est un vrai bouton.']],
    ['🔇 Silence ici', ['Sur chaque ligne de Mots sur la grille : ces deux mesures deviennent de la musique seule. Ton texte est gardé ; « ✕ Remettre des paroles », bien visible, le ramène.']],
  ] },
  { v: '1.62', quand: '2026-12-20', titre: 'Mots sur la grille, sur la vraie musique', items: [
    ['Les pièces de Frog et nos chansons', ['« La chanson » propose Joy Walk et Projet 1 (L’oreille trouve leurs accords et leur tempo, puis on revient avec la vraie musique dessous), et nos chansons de Jouer (À l’aube, Stolen Dance…). Les lignes déjà écrites pour une chanson reviennent avec elle.']],
    ['Quatre gestes clairs', ['En haut : Écrire des lignes, Les entendre chantées, Caler sur la vraie chanson, Voir le texte seul, chacun avec une ligne qui dit ce qu’il fait. Les thèmes se décochent tous : sans thème, FLIP écrit avec tes mots-clés.']],
    ['Plus calme', ['Les réglages en deux blocs : de quoi ça parle, comment ça sonne. Plus de doublons de « Chanter sur la grille » ; la barre flottante n’apparaît que quand les boutons du haut sont hors de vue.']],
  ] },
  { v: '1.61', quand: '2026-12-20', titre: 'Quel type de voix, pour vrai', items: [
    ['Le résultat vient de ta voix', ['Le micro note chaque note chantée : juste ou pas, tenue ou pas. Le résultat montre tes notes justes et tenues (en vert), de la plus grave à la plus aiguë, et en tire le type de voix. Tes « facile / ça force » ne font plus que départager.']],
    ['Gym vocal : choisis ce que tu veux travailler', ['Réveiller la voix, justesse, souffle, agilité, aigus, graves, pour improviser : 13 exercices, chacun en 3 niveaux (plus vite, plus de répétitions, une série qui monte). 80 % débloque le niveau suivant. Écouter joue l’exercice au piano, et la syllabe à chanter s’affiche sur chaque note.']],
    ['Où faire quoi, lisible', ['Des cartes rangées par verbe, à la couleur de chaque lieu, avec Gym vocal et Mots sur la grille.']],
    ['Écouter : on entend', ['Sur iPhone, si le micro était resté ouvert, le son partait dans le petit haut-parleur d’appel. Écouter ferme le micro et remet le son au haut-parleur ; une aide s’affiche si rien ne sort (mode silencieux).']],
  ] },
  { v: '1.60', quand: '2026-12-20', titre: 'Des paroles sur Projet 1', items: [
    ['Placer mes paroles, plus clair', ['La case vide ne fait plus semblant d’avoir un texte. À droite : comment ça marche, et « Essayer avec un exemple ». Les boutons s’allument dès qu’il y a une ligne ; « Déplacer mes lignes » remplace « L’y mettre ».']],
    ['Mots sur la grille, de retour dans Écrire', ['La grille d’une chanson avec des idées de mots, un onglet d’Écrire (elle était cachée dans Ma voix).']],
  ] },
  { v: '1.59', quand: '2026-12-20', titre: 'Le beat, épuré', items: [
    ['Moins de boutons, mêmes pouvoirs', ['Les 14 styles de batterie tiennent dans un menu « Style ». Les explications sont dans les ⓘ et dans les bulles des onglets. Pochette et Scène apparaissent avec « Plus ▾ », comme le tempo tapé, la transposition, la lampe et le métronome.']],
  ] },
  { v: '1.58', quand: '2026-12-20', titre: 'Moins de texte, plus de gestes', items: [
    ['Les explications passent dans le ⓘ', ['Les longs paragraphes sous les titres sont rangés dans un petit ⓘ : on le survole (ou on le touche) pour lire. Les titres disent simplement où on est : Calendrier, Jouer, Mon studio, Paroles…']],
    ['Un bouton, une action', ['Plus de doublons : le voyant en haut s’appelle « Branché » (et non plus Studio), l’onglet du beat « Le beat » (et non plus Jouer dans Jouer), un seul « Détecter mon matériel » (il montre aussi tout ce que l’ordi voit), une seule rangée d’onglets dans Jouer, un seul « Nouvelle chanson », un seul chemin vers la cathédrale depuis le labo.']],
    ['Écrire, plus calme', ['Le journal d’abord. « Écrire sur le beat » est replié : un clic l’ouvre.']],
    ['L’accueil', ['Ce qui est à faire et ce que l’autre a ajouté, tout en haut.']],
  ] },
  { v: '1.57', quand: '2026-12-20', titre: 'Le grand ménage', items: [
    ['Un menu par verbes', ['Commencer, Jouer, Écrire, Retrouver, Apprendre, Se relier. Chaque lieu montre ses pages principales ; les autres sont dans « Plus », chacune avec ce qu’on y fait. Se lancer (la séance guidée) et ● Enregistrer sont des gestes, toujours en haut.']],
    ['Chaque lieu a sa couleur', ['Jouer en framboise, Écrire en bleu, Retrouver en vert, Apprendre en violet, Se relier en orange : on sait où on est d’un coup d’œil.']],
    ['Où faire quoi?', ['Le bouton ? en haut : tout ce qu’on peut faire, rangé par verbe, avec une recherche, et à quoi sert chaque bouton. Le tour éclair (60 s) s’y relance.']],
    ['Le défi éclair', ['Sur l’accueil : 3 minutes, une consigne, « C’est parti » t’y amène et lance le chrono.']],
    ['Plus léger', ['L’accueil : le défi, les portes, à faire, ce que l’autre a ajouté ; le plan et les rituels sont repliés. Jouer : l’essentiel visible, « Plus de réglages » pour le reste ; le REC du beat devient « Prise sur la boucle ».']],
  ] },
  { v: '1.56', quand: '2026-12-20', titre: 'On se retrouve', items: [
    ['Qu’est-ce qu’on fait?', ['En haut de l’accueil, huit portes : enregistrer, faire un beat, tripper avec l’image, jouer en cercle, écrire, nos idées, brancher le studio, tester sa voix. Un verbe, une ligne, un clic.']],
    ['Ici, tu peux', ['En haut des pages principales, les trois gestes de la page. Les boutons font vraiment la chose (lancer le beat, faire réagir l’image, enregistrer…) et montrent où elle se trouve.']],
  ] },
  { v: '1.55', quand: '2026-12-20', titre: 'Le bon pont, à coup sûr', items: [
    ['Un pont à jour', ['La fenêtre noire commence par son numéro de version, et Mon studio avertit si le pont branché est une ancienne version (avec quoi faire). Un deuxième pont ouvert par erreur le dit au lieu de planter, et le lanceur prend toujours le pont le plus récent.']],
  ] },
  { v: '1.54', quand: '2026-12-20', titre: 'Le pont : choisir l’appareil, voir le son', items: [
    ['Choisir l’appareil', ['Branché, le pont montre dans Mon studio la liste des entrées de l’ordinateur : on choisit celle qu’il lit (par exemple une autre ligne « XONE »), sans relancer.']],
    ['Quand rien n’entre', ['Si le pont n’envoie que du silence pendant 6 secondes, une aide apparaît : monter une voie de la console, fermer les autres logiciels de musique, essayer un autre appareil. La fenêtre noire montre aussi le niveau de chaque voie (0 = silence).']],
  ] },
  { v: '1.53', quand: '2026-12-20', titre: 'Diapason par le pont', items: [
    ['Quand le navigateur bloque', ['Si le pont tourne mais que le navigateur refuse de s’y brancher, un bouton « Ouvrir Diapason par le pont » ouvre l’app depuis l’ordinateur même (http://127.0.0.1:8766) : plus rien ne bloque, on retrouve son espace et son nom, et le pont se branche tout seul.']],
  ] },
  { v: '1.52', quand: '2026-12-20', titre: 'Le pont, dans le bon navigateur', items: [
    ['Les consignes de ton navigateur', ['Mon studio reconnaît le navigateur (Edge, Firefox, Chrome, Safari…) et donne ses consignes à lui : comment garder le lanceur, autoriser la connexion au pont, accepter le MIDI. Si le pont ne répond pas, l’app arrête de chercher après 6 secondes et dit quoi vérifier, avec un lien qui montre « Le pont est ouvert ✓ » quand il tourne.']],
  ] },
  { v: '1.51', quand: '2026-12-20', titre: 'Le pont, sans se casser la tête', items: [
    ['Python s’installe tout seul', ['Le lanceur du pont installe Python lui-même s’il manque (avec l’outil de Windows) : télécharger, double-cliquer, dire Oui. Les étapes de Mon studio disent quoi cliquer à chaque avertissement de Windows, et une aide repliée explique l’installation à la main si ça bloque.']],
  ] },
  { v: '1.50', quand: '2026-12-20', titre: 'Enregistrer : un seul bouton rouge', items: [
    ['● Enregistrer, toujours en haut', ['Sur toutes les pages, en haut : « ● Enregistrer ». Un clic enregistre tout ce qui joue (le son de l’app, le micro, le studio, chaque voie du pont), chaque source sur sa piste, jusqu’à 15 minutes. Un clic sur « Arrêter » et l’enregistrement s’ouvre.']],
    ['Ce que tu peux faire avec ton son', ['Après l’enregistrement (ou en touchant le filet), des cartes claires : le garder au mur, le voir en Telidon (il joue en boucle et l’écran le dessine), trouver ses accords, en faire une cathédrale, le télécharger, ou ses pistes séparées.']],
  ] },
  { v: '1.49', quand: '2026-12-20', titre: 'Le pont ASIO : toutes les voies de la console', items: [
    ['Le pont', ['Un navigateur ne voit jamais l’ASIO, et Chrome ne prend que 2 voies par entrée. Le pont, un petit programme à lancer sur l’ordi du studio (Mon studio > Le pont ASIO : un lanceur à double-cliquer), lit toutes les voies de la console (les 10 de la Xone:4D) et les donne à Diapason. Il n’écoute que sur cet ordinateur et refuse tout autre site.']],
    ['Chaque voie, une entrée', ['Branché, chaque voie devient une entrée du studio, active d’office, avec son témoin. Le filet garde chacune sur sa propre piste (et « Pistes séparées » en fait un WAV par voie). Telidon entend toutes les voies mélangées.']],
  ] },
  { v: '1.48', quand: '2026-12-20', titre: 'Toutes les entrées, toutes les pistes', items: [
    ['Tout ce que l’ordi voit', ['Dans Mon studio, un nouveau bouton liste chaque entrée audio (avec son nombre de voies), chaque entrée et sortie MIDI, et ce que le studio en fait. Une entrée écartée se remet, une entrée proposée se prend, d’un clic. Deux entrées au même nom ne se fondent plus en une seule.']],
    ['Les consoles multipistes', ['Une entrée à plus de 2 voies (une console comme la Xone:4D, une carte multipiste) devient une entrée par paire : voies 1-2, 3-4… jusqu’à 9-10. Coche celles qui jouent : le filet garde chacune sur sa propre piste. À condition que Windows ou macOS donne ces voies au navigateur (jamais l’ASIO).']],
    ['Pistes séparées', ['Dans le filet, « Pistes séparées » télécharge un WAV par source cochée, tous calés au même instant et au même niveau, prêts à remixer dans un logiciel de musique. Chrome demande une fois d’autoriser plusieurs fichiers.']],
  ] },
  { v: '1.47', quand: '2026-12-20', titre: 'Telidon bouge', items: [
    ['Toute l’image bouge', ['Nouvelle rangée « Fais-le bouger » : défilement, vagues, pouls sur les basses, tunnel, kaléidoscope, tourbillon, miroir à 4, glitch. Par défaut, ça change tout seul tous les 8 temps forts (ou toutes les 12 secondes). « Pattern suivant » (ou M en plein écran) pour sauter au prochain. Plus le son est fort, plus ça va vite.']],
    ['Des formes vivantes', ['Chaque note pose une forme qui monte, tombe, file, grandit, tourne ou palpite, rebondit sur les bords puis se dissout pixel par pixel. Elles se répartissent sur tout l’écran (plus seulement à gauche). Les temps forts font aussi éclater des formes, même sans clavier. Pour qu’elles restent, décoche « s’effacent toutes seules » dans les Réglages.']],
  ] },
  { v: '1.46', quand: '2026-12-20', titre: 'Jouer : tout en haut', items: [
    ['Des raccourcis en haut de Jouer', ['Sous le titre : « Aller à » Beat (la grille), Mes prises, Mon instrument, Nos chansons, Scène. Un clic ouvre l’onglet et y descend (avant, les onglets étaient cachés tout en bas, sous les réglages).']],
  ] },
  { v: '1.45', quand: '2026-12-18', titre: 'Plus simple, plus solide', items: [
    ['Telidon, en deux gestes', ['Sous l’écran : « Fais-le réagir » (Groove d’essai, Micro, et le niveau qu’il entend) et « Projette-le » (Plein écran, Sur le projecteur, Nouvelle image). Les réglages fins sont repliés. Échap sort vraiment du plein écran (avant, on restait sur une page noire).']],
    ['Le test des tonalités', ['Les étapes numérotées sur chaque tonalité (1 Écouter, 2 Chanter, 3 Comment c’était?), un panneau de chant toujours visible en bas de l’écran avec « Arrêter », un message clair si le micro est refusé, et « Recommencer le test ».']],
    ['Sur le téléphone', ['Plus aucune page ne glisse de côté, et les boutons flottants (la flamme, « Arrêter le son ») ne cachent plus le bas des pages.']],
  ] },
  { v: '1.44', quand: '2026-12-18', titre: 'À faire : de vraies cases, les bons liens, et un coucou', items: [
    ['De vraies cases à cocher', ['Chaque chose à faire a sa case. Cochée, elle reste visible (barrée) jusqu’au lendemain, et la pastille d’Accueil baisse tout de suite. Ce que l’app voit fait (une plage proposée, un objectif fixé) se coche aussi tout seul au lieu de disparaître. Les pas qu’on s’est donnés se cochent pour de bon, même si l’autre les a modifiés entre-temps.']],
    ['Les liens mènent au bon endroit', ['« Fixer l’objectif de la semaine » et « Semer ton intention » descendent jusqu’au bon champ de l’accueil, l’allument et placent le curseur. Plus de retour au haut de la page.']],
    ['Un coucou à l’autre, une fois par jour', ['La première chose que tu ajoutes dans la journée envoie un coucou à l’autre : une notification sur son téléphone (s’il a activé la relance douce), ou un texto quand le service de textos est branché. Une seule fois par jour, même si tu ajoutes dix choses.']],
  ] },
  { v: '1.43', quand: '2026-12-18', titre: 'Quel type de voix? Le test des tonalités', items: [
    ['Un vrai test, en chantant', ['Frère Jacques dans 5 tonalités, de très grave à aiguë. Pour chacune : on l’écoute, on la chante seule (le micro mesure la justesse, note par note), et on dit si c’était facile, correct, si ça forçait. L’app trouve la tonalité où ta voix est la plus à l’aise, juste ET confortable, et ce qu’elle suggère : contralto, mezzo, soprano (ou basse, baryton, ténor).']],
    ['Où le trouver', ['Ma voix › Empreinte : un lien sous ton résultat. Ou directement : #/typevoix.']],
  ] },
  { v: '1.42', quand: '2026-12-18', titre: 'L’écran Telidon : le son dessine', items: [
    ['Jouer → Telidon', ['Un écran de vidéotex canadien de 1981 qui se trace en direct. Il suit le son de l’app, le micro et les claviers MIDI : le tracé accélère avec le volume, les couleurs s’éclairent avec les basses, la table de couleurs tourne sur les temps forts, et chaque note pose sa forme (une couleur par note).']],
    ['Plein écran pour le mapping', ['Fond noir, sans interface, et 4 coins à ajuster pour projeter sur une surface vue de biais. Un dessin fait dans l’Atelier Telidon (.json) peut remplacer le paysage.']],
    ['Des images qui changent toutes seules', ['La scène par défaut : un paysage, une géométrie, un soleil, ou l’onde du son de l’instant, puis une autre image, sans fin. Le paysage 1981, la grille et l’écran noir restent au choix.']],
    ['Sur le projecteur, avec le son des autres onglets', ['« Ouvrir sur le projecteur » ouvre l’écran seul dans sa fenêtre : on la glisse sur le 2e écran et on touche l’image pour le plein écran. Elle suit le son des autres onglets de Diapason (le Cercle, la Chanson, le Chantier…). Et « Groove d’essai » pour la voir réagir tout de suite.']],
  ] },
  { v: '1.41', quand: '2026-11-26', titre: 'Les voix, couche par couche ; un Cercle plus simple', items: [
    ['Les voix : on construit', ['On commence avec un seul groupe qui tient un son (OU). « + Ajouter un groupe » propose la suite : la rythmique (DOU sur chaque temps), un autre son qui va bien (A, plus haut), PA sur 2 et 4, TCHI, puis des mots. Chaque groupe a trois boutons : Son, Note, Rythme. On touche, ça change, et on l’entend aussitôt. Toutes les notes vont ensemble.']],
    ['Un Cercle plus épuré', ['Les gestes et les photos sont repliés en haut. Le chœur, l’orage et le trou passent dans « Autres jeux ». La table de mixage de La chanson est repliée.']],
  ] },
  { v: '1.40', quand: '2026-11-26', titre: 'Le cercle des voix : des paroles qui ont du sens', items: [
    ['Trois thèmes, trois phrases qui vont ensemble', ['Bonjour (« On va chanter ensemble » / « Tout le monde est là » / « Bonjour, bonjour »), La pluie (« Moi, je reste au chaud dans ma maison » / « Il pleut, il pleut sur la ville » / « Plic, ploc ») et On fait de la musique (« On fait de la musique ensemble » / « Les mains, les pieds, la voix » / « Doum, doum, on y va »). Empilées, les trois phrases racontent la même chose.']],
    ['Le rythme suit la parole', ['Chaque mélodie a été écrite pour sa phrase : la syllabe accentuée tombe sur un temps fort et dure plus longtemps, comme quand on la dit. Les trois phrases s’affichent en entier, en gros, au-dessus des pistes.']],
    ['Vos paroles ne sont plus recoupées', ['Vous écrivez votre phrase sur la mélodie du thème (une syllabe par note). S’il manque des syllabes, les notes en trop se taisent ; s’il y en a trop, l’écran le dit. Plus jamais de mots coupés en boucle.']],
  ] },
  { v: '1.39', quand: '2026-11-24', titre: 'Le cercle des voix, et un parcours', items: [
    ['Le cercle des voix', ['Juste des voix. Trois boucles chantées, avec des mots (les aigus, le milieu, les graves), dans une gamme où aucune note n’est fausse (do ré mi sol la). Quatre étapes : 1. Écouter (l’app chante chaque boucle), 2. En écho (l’app chante, puis c’est à vous), 3. Ensemble (les boucles s’empilent une à une), 4. Solo libre (un élève improvise par-dessus avec un clavier de 5 notes). Les mots défilent dans les pistes, sur la note à chanter.']],
    ['Entendre avant, changer les mots', ['« Entendre seule » fait chanter une boucle à l’arrêt. Les mots se changent : vos noms, un plat, une phrase de la classe, une syllabe par note. Un bourdon (la tonique tenue) aide à rester juste ; l’app chante fort, doux ou pas du tout.']],
    ['Un parcours numéroté', ['Les activités du Cercle sont numérotées dans l’ordre d’une première séance : 1 Le cœur, 2 L’écho, 3 Le moteur des mots, 4 Le chef, 5 La chanson. Le 6 est le cercle des voix. Les autres sont des variantes.']],
  ] },
  { v: '1.38', quand: '2026-11-24', titre: 'La table de mixage', items: [
    ['Tout contrôler dans La chanson', ['Une table de mixage sous la chanson : la batterie de l’app, la basse, les accords, BOUM, TAC, TIC et les voix AAA, OOO, MMM. Chaque couche s’allume ou s’éteint, et a son propre volume. Ça s’applique partout : une partie, toute la chanson, tout en même temps.']],
    ['Les préréglages', ['« Juste le chant » (seulement les voix), « Juste le beat », « La classe seule » (l’app se tait, les pistes restent à l’écran pour guider) et « Tout ».']],
  ] },
  { v: '1.37', quand: '2026-11-24', titre: 'La chanson : tout en même temps', items: [
    ['Tout en même temps, avec les voix', ['Nouveau bouton dans La chanson : le beat de la classe (BOUM, TAC, TIC) et les voix (AAA, OOO, MMM) jouent ensemble, en boucle, avec le groupe de l’app. L’écran passe en pistes, comme Le chœur : chaque groupe voit ses blocs arriver vers la ligne, et les voix voient leur note, plus haute ou plus basse. On ajoute un TIC ou une voix en jouant : sa piste apparaît.']],
    ['« Toute la chanson »', ['L’ancien « Tout ensemble » s’appelle maintenant « Toute la chanson » : la chanson du début à la fin.']],
  ] },
  { v: '1.36', quand: '2026-11-24', titre: 'Pratiquer avant de tout mettre ensemble', items: [
    ['Le chœur : chaque groupe trouve SA note', ['« Écouter la note de AAA / OOO / MMM » : la note du groupe, seule, claire (voix + piano), à l’arrêt comme en jouant. Et une mesure avant d’entrer, l’app chante sa note au groupe qui arrive (« écoutez »). Astuce : AAA à gauche de la classe, OOO à droite, la voix modèle vient de leur côté.']],
    ['Le cœur : pratiquer n’importe quel son, n’importe quel rythme', ['Choisissez le son (BOUM, TIC, TAC, TSK, CHHH, PIEDS) et le rythme (chaque temps, sur 2 et 4, deux par temps, entre les temps, le galop). Ou pratiquez la partie d’un groupe d’un beat, toute seule (ex. : Hip-hop · ROUGE, BOUM BA DA). Ça change sans arrêter la musique.']],
    ['La chanson : une partie à la fois', ['Touchez Intro, Couplet, Refrain, Liberté ou Fin : elle tourne en boucle pour pratiquer. « Tout ensemble » remet la chanson complète.']],
    ['La chanson : des voix, et on entend tout', ['AAA, OOO, MMM peuvent chanter dans la chanson : une note tenue par accord, écrite à l’écran avec la direction de la suivante. Et l’app joue le beat de la classe avec vous (TIC compris, plus fort qu’avant) ; coupez-la quand la classe le tient seule.']],
  ] },
  { v: '1.35', quand: '2026-11-24', titre: 'Plusieurs beats, un chef plus riche, vos mains en photo', items: [
    ['Cinq beats', ['Dans Le moteur des mots, Le chef et Le trou : Pizza, Hip-hop, Carnaval, Rock patate, Reggae. Chaque beat change les sons, le rythme et les mots des 4 groupes (et vos mots se gardent beat par beat). Option « Le beat change tout seul » : une fois tout le monde entré, un nouveau beat toutes les 8 mesures, annoncé une mesure avant.']],
    ['Le chef : les voix, la pluie, le tonnerre', ['En plus des 4 groupes, le chef fait entrer AAA, OOO, MMM (des notes tenues qui forment de vrais accords, avec la note écrite et la direction de la suivante), la pluie et le tonnerre. Chaque tuile s’allume ou s’éteint à son toucher.']],
    ['Vos mains, en photo', ['Sous chaque geste en haut du Cercle : « Photo ». Un élève fait le geste, on le photographie, et sa photo remplace le dessin partout (pistes, chef, chanson). « Dessin » remet le dessin. Les photos restent sur l’appareil, rien n’est partagé.']],
    ['Des dessins plus clairs', ['Des mains d’un seul trait, qui ressemblent à des mains.']],
  ] },
  { v: '1.34', quand: '2026-11-24', titre: 'On voit le geste à faire', items: [
    ['Des dessins pour chaque son', ['Chaque son du corps a son dessin : la main à plat qui tape le bureau (BOUM), les mains qui se tapent (TAC), le bout des doigts (TIC), le claquement (TSK), les mains qui frottent (CHHH), le pied (BOUM des pieds). Et pour les voix, la forme de la bouche : grande ouverte (AAA), ronde (OOO), fermée (MMM).']],
    ['Partout dans Le cercle', ['Sur les cartes du haut, dans le rond du cœur, les cases de l’écho et de la chanson, les tuiles du chef, et dans les pistes du chœur : chaque bloc qui arrive montre le geste, et l’étiquette du groupe s’allume avec son dessin au moment de jouer.']],
  ] },
  { v: '1.33', quand: '2026-11-24', titre: 'Le chœur : on voit son tour arriver', items: [
    ['Des pistes qui défilent', ['Chaque groupe a sa piste. Ses sons arrivent de la droite vers la ligne blanche : quand un bloc touche la ligne, l’étiquette du groupe s’allume et on joue (BOUM, TAC). Les voix voient une barre : on chante en touchant la ligne et on tient tant qu’elle passe. Plus la barre est haute, plus la note est haute. Les groupes qui attendent voient « à vous dans 3, 2, 1 ».']],
    ['Chaque groupe s’allume ou s’éteint', ['ROUGE, BLEU, AAA, OOO, MMM : un bouton chacun. Les voix entrent une à une (la première dès le début).']],
    ['Une voix modèle qu’on distingue', ['Plus de chœur enregistré : AAA chante clair à gauche, OOO rond à droite, MMM fredonne au centre. Plus doux aussi.']],
    ['Le chef répond tout de suite', ['Un groupe touché entre ou sort au prochain temps (pas au prochain 1), et on peut tout défaire : retoucher le groupe, ou Personne.']],
  ] },
  { v: '1.32', quand: '2026-11-24', titre: 'La chanson (Le cercle)', items: [
    ['Une vraie chanson, du début à la fin', ['Intro, couplet, refrain, liberté, refrain, fin : environ une minute et demie. L’app joue le groupe (batterie, basse, accords), et le beat change à chaque partie, avec un roulement de caisse claire avant chaque nouvelle phrase. La classe est la section rythmique par-dessus.']],
    ['Le beat de la classe', ['Le couplet, c’est votre beat : touchez les cases BOUM, TAC, TIC pour l’inventer (avant ou pendant). Au refrain, un rythme commun, plus fort.']],
    ['Liberté', ['8 mesures où chacun fait ce qu’il veut avec son corps, à une seule règle : le 1, on le frappe tous ensemble. Si des noms sont inscrits (dans Le trou), l’app appelle un soliste au centre toutes les 2 mesures.']],
    ['Trois ambiances', ['Chill, Soleil, Nuit : trois couleurs d’accords pour la même chanson. Et ça finit net, tous ensemble : HÉ!']],
  ] },
  { v: '1.31', quand: '2026-11-24', titre: 'Le chef, refait au complet', items: [
    ['Le chef : une vraie personne dirige', ['Fini le hasard. Le prof, puis un élève, touche un groupe pour le faire entrer ou sortir ; choisit Doux, Normal ou Fort ; ou touche On fige : tout le monde s’arrête net et ne bouge plus, puis On repart. Chaque changement arrive au prochain 1, annoncé à l’écran (« entre au prochain 1 »), et chaque groupe voit ses syllabes s’allumer.']],
    ['Un seul bouton : Démarrer / Arrêter', ['Le bouton FREEZE est parti : Arrêter, c’est la fin de l’activité. Se figer, c’est un jeu, et il vit maintenant dans Le chef.']],
    ['Le cercle sans emojis', ['Des mots, des couleurs, c’est tout.']],
  ] },
  { v: '1.30', quand: '2026-11-24', titre: 'Le chœur : tout le monde à l’écran', items: [
    ['👀 Tout le monde, côte à côte', ['Dans Le chœur, chaque groupe a sa colonne sur le même écran : ROUGE (BOUM) et BLEU (TAC) s’allument à chaque coup, AAA, OOO et MMM montrent leur note, la flèche et la barre à tenir. Le compte 1 2 3 4 avance en haut.']],
    ['🥁 Un beat qui ne bouge plus', ['Le cercle joue toujours ses propres sons de percussion, jamais un son enregistré dans les réglages (un son long, avec son propre rythme dedans, brouillait le groove). Et les coups sont prévus plus d’avance : un écran projeté qui rame une seconde ne les décale plus.']],
  ] },
  { v: '1.29', quand: '2026-11-24', titre: 'Le chœur de la classe', items: [
    ['🎶 Le cercle › Le chœur', ['Pendant que les percussions jouent (BOUM et TAC), le groupe AAA tient une note, puis le groupe OOO entre sur une autre (et MMM si tu veux trois groupes). Les notes forment de vrais accords (I – IV – V – I), deux mesures chacun, et chaque groupe bouge le moins possible : l’écran dit la note, et si la prochaine est plus haute, plus basse ou la même. Une barre se remplit le temps de la tenir ; on respire au changement.']],
    ['Juste, dans la bonne tonalité', ['Choisis la tonalité (Sol, La, Si♭, Do, Ré, Mi) selon les voix de la classe. L’app chante le modèle tout doux (le chœur, et l’accord au piano) ; coupe-le (🔇) quand la classe tient seule.']],
  ] },
  { v: '1.28', quand: '2026-11-24', titre: 'Des voix par-dessus', items: [
    ['🎙 Le chantier devient une loop station', ['Mets des mesures en boucle (🔁), puis ● (dans la barre du bas ou l’onglet 🎙 Voix) : tu chantes par-dessus, et la prise s’arrête toute seule au tour suivant. Réappuie pour empiler une autre couche : une harmonie, un chœur, du beatbox, des claps. Chaque voix rejoue pile au bon moment, avec son volume, 🔇, ⏪ ⏩ (20 ms) si elle arrive un poil tôt ou tard, ⬇ en WAV. Sans boucle, ● enregistre sur la chanson, d’ici jusqu’à ■.']],
    ['Les voix de l’autre', ['Tes voix partent dans votre espace ; celles de Frog arrivent dans ta liste et jouent avec les tiennes (en pointillé).']],
    ['🎧 Réécoute-toi (Mots sur la grille)', ['Avec 🎤 allumé, l’app t’enregistre pendant que tu chantes. Au Stop, « 🎧 Réécoute » apparaît en bas : la même chose rejoue, la musique ET ta voix, pile ensemble.']],
    ['🎙 La classe enregistrée (Le cercle)', ['« 🎙 Enregistrer la classe » pendant une activité, puis « ▶ Réécouter » tout de suite (et ⬇ pour le garder). Le moment de fierté.']],
  ] },
  { v: '1.27', quand: '2026-11-24', titre: 'La boucle, mesure par mesure', items: [
    ['🔁 Touche les mesures à répéter', ['Le chantier : « 🔁 Répéter des mesures », puis touche les mesures une après l’autre. Elles tournent en boucle dans l’ordre, même séparées (3, 4 puis 9), collées sans trou. Pendant que ça joue, touche une mesure pour l’ajouter ou l’enlever : la boucle change au passage suivant, sans couper. « ✕ Arrêter la boucle » et la chanson continue.']],
    ['⏺ Jouer ma ligne sans micro', ['Jouer sa ligne de piano (clavier MIDI ou touches à l’écran) ne demande plus le micro : avant, sans micro, une fenêtre d’aide bloquait l’enregistrement.']],
  ] },
  { v: '1.26', quand: '2026-11-24', titre: 'Le cercle : un jam pour la classe', items: [
    ['🥁 Jouer › Le cercle', ['Un jam de percussion corporelle pour des élèves qui ne connaissent rien en musique : les mains sur le bureau (BOUM), le bout des doigts (TIC), taper des mains (TAC), claquer des doigts (TSK), frotter les mains (CHHH), les pieds. Projette la page : l’app tient le tempo, joue le modèle et montre en gros quoi faire.']],
    ['Six activités qui roulent toutes seules', ['❤️ Le cœur (tous sur le même battement) · 🔁 L’écho (l’app joue, la classe répète ; facile, moyen, défi) · 🍕 Le moteur des mots (4 groupes, 4 mots qui s’empilent toutes les 4 mesures ; les mots se changent) · 🎬 Le chef (l’app dirige : qui joue, fort, doux, FREEZE) · ⛈️ L’orage (la pluie monte puis redescend) · 🎤 Le trou (une mesure de silence pour un solo, avec la liste des noms).']],
    ['✋ FREEZE', ['Un gros bouton rouge (ou la touche F) fige tout et remplit l’écran. Tempo lent, moyen ou vite ; plein écran ; barre d’espace pour lancer ou arrêter.']],
  ] },
  { v: '1.25', quand: '2026-11-24', titre: 'Le réducteur de bruit ne massacre plus la musique', items: [
    ['🧹 Un nettoyage doux, en stéréo', ['L’ancien « Réduire le bruit » enlevait le souffle, mais abîmait la musique (un son métallique, « sous l’eau ») et passait tout en mono. Le nouveau garde ce qui dépasse le bruit, en proportion, ne baisse jamais plus de 12 dB, et garde la stéréo. Mesuré sur Projet 1 : avant, il ne restait que 5 dB de fidélité même sur un son propre ; maintenant, 24 dB.']],
    ['Si une chanson sonne mal', ['Une version « (sans bruit) » faite avant aujourd’hui garde les dégâts de l’ancien nettoyage : reprends le fichier d’origine (le mémo de l’iPhone) dans L’oreille, puis, si tu veux, « 🧹 Réduire le bruit » à nouveau, et « ⭐ Mettre dans nos pièces ».']],
  ] },
  { v: '1.24', quand: '2026-11-24', titre: 'L’évasion', items: [
    ['🗝 Sept cadenas, une chanson', ['Accueil › 🗝 L’évasion : « Projet 1 » est enfermée. Chaque cadenas s’ouvre avec ce que l’app te fait trouver ou faire : son tempo, sa tonalité, des paroles gardées, une ligne chantée juste au micro, un commentaire laissé dans Le chantier, une ligne de piano jouée par-dessus, le MIDI téléchargé. Un chrono, des indices (+1 minute), et à la fin un mot sur le mur pour l’autre.']],
  ] },
  { v: '1.23', quand: '2026-11-24', titre: 'Le micro dit pourquoi', items: [
    ['🎤 Un micro qui ne marche pas t’explique quoi faire', ['Partout dans l’app, si le micro ne s’ouvre pas, une fenêtre dit la vraie raison et les gestes pour la régler sur TON appareil : bloqué dans Safari sur l’iPhone (« aA » › Réglages du site web › Microphone › Autoriser), pris par une autre app (un appel, FaceTime, la dictée), un lien ouvert dans Messenger ou Instagram (ouvre-le dans Safari), ou pas de micro du tout. Un bouton « Recharger » relance la page.']],
    ['Moins de refus', ['Quand une demande de micro trop précise échoue (un micro choisi qui n’est plus branché), l’app redemande tout simplement « un micro », sans t’embêter.']],
  ] },
  { v: '1.22', quand: '2026-11-24', titre: 'Le Stop répond du premier coup', items: [
    ['■ Stop, pour vrai', ['Pendant « Chanter sur la grille », le bouton ■ était redessiné à chaque syllabe : un doigt qui le touchait au mauvais moment tombait sur un bouton déjà remplacé, et rien ne s’arrêtait. Il reste maintenant en place, et il arrête dès qu’on le touche. Les notes de secours (quand le piano n’est pas encore chargé) s’arrêtent aussi.']],
    ['L’affiche', ['Tout ce que l’app fait, section par section : diapason-labo.netlify.app/affiche/']],
  ] },
  { v: '1.21', quand: '2026-11-24', titre: 'Les mots s’allument, les lignes se réécrivent', items: [
    ['Les mots s’allument dans la carte', ['Pendant « ▶ Chanter », la ligne qui joue s’encadre de jaune sur la page et ses mots s’allument un à un, en gros, comme au karaoké. Plus besoin de fixer la barre noire.']],
    ['Les réglages réécrivent tout seuls', ['Changer les thèmes, les mots-clés, les rimes, « Qui parle » ou le nombre de lignes réécrit aussitôt les lignes non gardées. Les lignes cochées « Garder » ne bougent pas. Le bouton du bas devient « ↻ Réécrire encore » (un autre tirage).']],
    ['Fini le beige, pour vrai', ['Toutes les teintes crème et beige du site sont remplacées par des tons neutres et nets ; les lueurs de couleur sont plus franches.']],
    ['Des tuiles uniformes', ['Accords, cartes, disques, commentaires, pistes : la même forme partout (coins arrondis, contour d’encre, petite ombre).']],
  ] },
  { v: '1.20', quand: '2026-11-24', titre: 'Du punch, et ta voix en direct', items: [
    ['Fini le beige', ['Un papier clair et net, une bande de couleurs en haut, des lueurs rouge, bleu et or, des cartes qui ont du relief, des titres soulignés d’un trait de couleur.']],
    ['🎤 Ta voix en direct pendant le chant', ['Dans Mots sur la grille, pendant « ▶ Chanter », touche 🎤 dans la barre du bas (ou coche-le dans ⚙) : le micro dessine ta voix sur la mélodie proposée. Vert quand c’est juste, jaune un peu à côté, rouge loin ; à côté, « ✓ juste », « ↑ monte un peu » ou « ↓ descends un peu ». Une voix une octave plus bas compte comme juste. Avec des écouteurs, c’est plus précis.']],
    ['La mélodie se voit vraiment', ['La grille de la barre de chant est plus grande et plus contrastée : la syllabe chantée s’allume, la tête de lecture brille.']],
  ] },
  { v: '1.19', quand: '2026-11-24', titre: 'Répéter, répondre, jouer en direct', items: [
    ['🔁 Répéter les mesures de ton choix', ['Le chantier : « 🔁 Répéter des mesures », puis touche la première et la dernière mesure. La chanson tourne en boucle sur ce passage, sans trou, avec tes idées par-dessus. Une mesure hors de la boucle (ou « ✕ Arrêter la boucle ») la défait.']],
    ['Plus besoin de remonter (Mots sur la grille)', ['Une petite barre reste en bas de l’écran : ▶ Chanter, ↻ Écrire, 📄 Texte et ⚙ (les réglages). Elle disparaît pendant que ça chante.']],
    ['↩ Répondre à un commentaire', ['Chaque commentaire du chantier peut recevoir des réponses, écrites ou au micro : un vrai fil, vocal sur vocal, posé au même moment de la chanson.']],
    ['⏺ Jouer sa ligne de piano en direct', ['Dans 🎹 Piano : « ⏺ Jouer ma ligne ». La chanson part une mesure avant le passage ; joue au clavier MIDI (Frog) ou sur les touches à l’écran. Tes notes se posent sur la grille, à la croche près, et tu corriges ensuite (↶ remet la ligne d’avant). Le passage peut maintenant faire 8 ou 16 mesures.']],
    ['👤 Les idées de l’autre', ['La ligne de piano de Frog apparaît en hachuré sur ta grille, et sa batterie et son piano s’entendent avec les tiens (« 👤 J’entends aussi les idées de Frog »). Pendant la lecture, la case de batterie et la colonne de piano qui jouent s’allument.']],
    ['🎤 Le micro écarté revient', ['Un micro (ou un clavier) que tu avais écarté du studio et qui est de nouveau là t’est reproposé en haut de l’écran : « Le reprendre », et il remarche tout de suite. Avant, il restait caché pour toujours dans Mon studio.']],
  ] },
  { v: '1.18', quand: '2026-11-24', titre: 'La chanson en numérique', items: [
    ['Une touche, et ça part', ['Dans Le chantier, sous la frise : une rangée de mesures (1, 2, 3… avec leur accord). Touche une mesure : la chanson part de là, tout de suite. Toucher la frise fait pareil. La mesure qui joue s’allume et la rangée la suit.']],
    ['🎛 Refaire la chanson en numérique', ['Nouvel onglet « 🎛 Numérique » : une copie de la chanson refaite avec ce que L’oreille a entendu, qui suit ses mesures même quand le tempo bouge. La batterie reprend les coups repérés dans l’enregistrement (grosse caisse, caisse claire, charleston ; « plus simple ↔ plus fidèle »), la basse suit la grosse caisse sur la fondamentale, les accords passent au piano électrique, et la mélodie de ta voix (si L’oreille l’a repérée) se rejoue à la flûte, à la clarinette, au piano ou aux cordes.']],
    ['Tout se remplace', ['Allume ou éteins chaque partie, et l’enregistrement lui-même : « ▶ Seulement le numérique » ou « ▶ Les deux ensemble ». Ton idée de batterie (🥁) remplace la batterie numérique sur son passage : cette fois, on n’entend plus l’ancienne. ⬇ En MIDI (pour Frog) : 4 pistes à ouvrir dans un logiciel de musique, posées sous l’enregistrement.']],
  ] },
  { v: '1.17', quand: '2026-11-24', titre: 'Le chantier', items: [
    ['Une page pour travailler une chanson', ['Jouer → ⚒ Le chantier (ou, dans L’oreille, « ⚒ Le chantier de cette chanson »). En haut, la frise de la chanson : son onde, ses mesures, les commentaires (pastilles dorées) et tes idées (bandes rouge et bleue). Touche-la pour t’y rendre. En bas, ▶ et le volume de « la chanson » : baisse-le pour mieux entendre tes idées.']],
    ['💬 Des commentaires à la seconde près', ['« 💬 Commenter ici » pose un commentaire au moment où tu es (0:42, mesure 12), écrit ou dit au micro (🎙, jusqu’à 1 min 30). Ils vont dans votre espace : Frog les voit dans la liste et sur la frise, et un toucher sur l’heure rejoue ce moment.']],
    ['🥁 Une autre batterie, par-dessus', ['Un motif d’une ou deux mesures (grosse caisse, caisse claire, charleston, clap), répété sur le passage que tu choisis (« ⤓ Commencer ici »). Pars de Simple, Demi-temps, Ça pousse ou Juste le charleston, puis touche les cases : chaque coup s’entend tout de suite. ▶ ou 🔁 pour l’entendre avec la chanson. La batterie de l’enregistrement reste là.']],
    ['🎹 Une ligne de piano, dessinée', ['Une grille de notes sur 2 ou 4 mesures, dans la tonalité de la chanson, avec ses accords au-dessus. Les cases dorées sont les notes de l’accord qui joue : elles sonnent toujours bien. Choisis la durée (une croche, un temps…), touche pour poser une note. « ↗ Une ligne qui monte » en propose une à partir des accords, à retoucher.']],
  ] },
  { v: '1.16', quand: '2026-11-24', titre: 'Le texte seul, encore plus simple', items: [
    ['Trois étapes, toujours en vue', ['En haut du texte : 1 Colle tes paroles, 2 Marque les temps (3 / 34 lignes), 3 Apprends. La prochaine étape est en jaune, celles qui sont faites passent au vert ✓. Touche une étape pour y aller.']],
    ['Marquer sans réfléchir', ['Plus besoin de ▶ : le gros bouton jaune « ▶ Commencer » lance la chanson un peu avant la ligne à marquer, puis devient « ⏎ Maintenant! ». La ligne suivante se place au milieu de l’écran. À la fin, il t’amène à 🧠 Apprendre.']],
    ['Rassurant', ['« ✓ gardé » s’affiche chaque fois que ton texte ou un temps est enregistré. Le geste « retour » du téléphone ferme le texte sans quitter la page. Un texte vide n’efface plus rien.']],
    ['Depuis L’oreille', ['Nouveau bouton « 📄 Le texte de cette chanson » à côté de « ✍️ Des paroles sur cette chanson » : il ouvre directement le texte, la chanson dessous.']],
  ] },
  { v: '1.15', quand: '2026-11-24', titre: 'Le texte seul', items: [
    ['Les paroles, sans rien autour', ['Dans Mots sur la grille, « 📄 Le texte seul » ouvre les paroles de la chanson en grand, avec la vraie chanson dessous. Touche un temps (0:34) pour écouter à partir de là ; la ligne qui joue s’allume.']],
    ['Marquer quand chaque ligne arrive', ['« ⏱ Marquer les temps » : lance la chanson et touche « Maintenant! » (ou la barre d’espace) au moment où chaque ligne commence. − et + ajustent d’un dixième de seconde, ↶ annule. Tant qu’une ligne n’est pas marquée, son temps est celui de la grille, en italique.']],
    ['Apprendre', ['« 🧠 Apprendre » : cache les mots (seulement la 1re lettre, ou rien), chante par-dessus la chanson, touche une ligne pour la voir. 🔁 répète la ligne qui joue.']],
    ['Tes vraies paroles, et les sortir', ['« ✏️ Modifier le texte » : colle les paroles de ta chanson (une ligne vide sépare les couplets). Puis ⧉ Copier, ⬇ le texte (.txt), ⬇ avec les temps (.lrc, le format karaoké que beaucoup de lecteurs de musique affichent) ou 🖨 Imprimer. Le texte et ses temps se gardent avec la chanson et suivent sur tes autres appareils.']],
  ] },
  { v: '1.14', quand: '2026-11-24', titre: 'Le tempo qui bouge, et les voix autour', items: [
    ['La grille suit le tempo', ['L’oreille repère maintenant les temps un par un. Quand le tempo bouge (une intro plus lente, un refrain qui pousse), chaque mesure garde sa vraie longueur, et dans Mots sur la grille chaque ligne suit les deux mesures de la chanson qu’elle couvre. La grille l’annonce : « le tempo bouge : 108 à 124 BPM ». Repasse la chanson dans L’oreille une fois.']],
    ['Couper ce qui n’est pas de la musique', ['Avant ou après la musique, quand on se parle (« on la refait? »), L’oreille le repère et propose « ▶ L’écouter » puis « ✂ Couper la fin » ou « Couper le début ». Le réducteur de bruit, lui, enlève un souffle régulier (micro, ventilation) : il ne peut pas enlever des voix qui parlent. La version coupée garde les paroles de la chanson.']],
  ] },
  { v: '1.13', quand: '2026-11-23', titre: 'Des paroles qui tombent juste', items: [
    ['L’oreille trouve le bon tempo', ['Le tempo se calcule maintenant sur les attaques, 100 fois par seconde au lieu de 20. Projet 1 sortait à 60 BPM (la moitié) : il sort à 120, au centième près, et la grille se cale sur les temps entendus dans la musique. Repasse la chanson dans L’oreille une fois pour en profiter.']],
    ['Des accords dans la tonalité', ['Dans Mots sur la grille, les accords qui hésitaient (Ré7, Rém7, Rémaj7…) sont ramenés dans la tonalité entendue : en ré mineur, ils redeviennent Rém. L’accord principal est la tonalité trouvée par L’oreille (★ Rém pour Projet 1).']],
    ['Plus besoin de remonter', ['Au bas des réglages : « ↻ Écrire les lignes avec ces réglages » (le panneau se referme et t’amène à tes paroles) et « ▶ Chanter ». Un ▶ Chanter attend aussi sous la dernière ligne.']],
  ] },
  { v: '1.12', quand: '2026-11-23', titre: 'Un seul Stop, et du ménage', items: [
    ['Un seul Stop', ['Pendant « Chanter sur la grille », un seul bouton rond ■ arrête tout. Le bouton « Arrêter le son » et la flamme se cachent pendant la lecture. Sur téléphone, la barre du bas est plus mince.']],
    ['Moins de choses à la fois', ['L’oreille : le mode d’emploi du Dictaphone et l’astuce du clavier sont repliés. Jouer : les couleurs du clavier se choisissent dans un tiroir, et sur téléphone seuls les Do sont nommés (les noms se chevauchaient). Le labo : les liens et les réglages gardés sont rangés dans « Plus ». La cathédrale : les trois façons de s’en servir tiennent en une rangée, et le menu de la chanson ne dépasse plus de l’écran.']],
  ] },
  { v: '1.11', quand: '2026-11-23', titre: 'Rien ne bouge pendant l’écoute', items: [
    ['Des tailles fixes', ['Pendant « Chanter sur la grille », la barre du bas, le bouton Stop et les boutons ▶ ne changent plus de grosseur à chaque accord ou syllabe.']],
    ['« La chanson », en mots simples', ['Le menu dit maintenant d’où viennent les accords : 🎧 la dernière chanson passée dans L’oreille (avec son nom), ⭐ nos pièces, 🎹 ce qui joue dans Jouer, ✏️ des accords que tu écris toi-même. Une phrase dessous explique le choix.']],
  ] },
  { v: '1.10', quand: '2026-11-23', titre: 'Mots sur la grille, plus simple', items: [
    ['Moins d’éléments partout', ['En haut : la chanson, son accord principal (en gros, avec sa position à la guitare) et trois gestes : ▶ Chanter, ✨ Caler, ↻ Écrire. Les thèmes, mots-clés et réglages sont repliés dans « ⚙ ». Les outils d’une ligne (silence, ＋ avant/après, ↑ ↓ ✕, chœurs) sont rangés derrière « ⋯ ».']],
    ['Des accords lisibles', ['Les accords d’une ligne sont maintenant de grosses étiquettes, chacune aussi large que sa durée ; l’accord principal est en foncé avec ★, et rappelé à côté du nom de la chanson. « Fa/Do » marche aussi dans les accords tapés.']],
    ['Ta voix sous la mélodie', ['Pendant la lecture, si L’oreille a repéré ta voix dans la chanson, tes vraies notes apparaissent en bleu sous la mélodie proposée : tu vois si tes mots suivent ta propre mélodie.']],
    ['Des phrases qui ont plus de sens', ['« dans », « sous », « je traverse », « je quitte » ne prennent plus que des lieux (la nuit, la rue, la mer, tes bras…), et la tournure « ta glace de ma chasse » est retirée.']],
  ] },
  { v: '1.09', quand: '2026-11-23', titre: 'Voir les sons qui viennent', items: [
    ['La mélodie dans la barre de lecture', ['Pendant « Chanter sur la grille », la barre du bas montre maintenant les sons, pas seulement les mots : chaque syllabe est une barre placée à la hauteur de sa note (plus haut = plus aigu), aussi longue qu’elle est chantée, avec le nom de la note. La syllabe chantée s’allume, celles qui viennent attendent à droite, une tête rouge avance, et les accords sont marqués là où ils changent.']],
  ] },
  { v: '1.08', quand: '2026-11-23', titre: 'Mots sur la grille, sur iPhone', items: [
    ['Tout tient dans l’écran', ['Sur iPhone, la rangée de boutons au-dessus de chaque ligne (silence, ＋ avant, ＋ après, ↑ ↓ ✕) passe maintenant à la ligne : la page ne déborde plus à droite, le titre n’est plus coupé.']],
    ['↪ Juste sous le titre', ['« Ces paroles ne sont pas pour « Joy Walk »? » est maintenant juste sous « Les paroles de… » : touche-le, choisis la bonne chanson (ou tape son nom), « Les ranger là-bas ».']],
  ] },
  { v: '1.07', quand: '2026-11-23', titre: 'Placer : un texte par musique', items: [
    ['Chaque musique a son texte', ['Dans Écrire → Placer mes paroles, changer de musique (Projet 1, Joy Walk, nos pièces) change aussi le texte : chaque musique garde le sien. Avant, un seul texte servait à toutes, d’où les mêmes paroles sur Joy Walk que sur Interminable. Le titre dit à quelle musique le texte appartient.']],
    ['↪ L’y mettre', ['« Ce texte va avec une autre musique? » déplace le texte vers la bonne musique en un geste. Et « Essayer 7 rythmes par ligne » (Mots sur la grille) ouvre Placer directement sur la musique du même nom.']],
  ] },
  { v: '1.06', quand: '2026-11-23', titre: 'Une chanson, un seul tiroir de paroles', items: [
    ['Le nom de la chanson fait foi', ['Les paroles suivent maintenant le nom de la chanson, d’où qu’on l’ouvre : Interminable par L’oreille, par Jouer ou par Nos pièces, ce sont les mêmes paroles. Avant, chaque chemin avait son tiroir, et toutes les chansons passées par Jouer partageaient le même.']],
    ['On voit à qui elles sont', ['En haut des lignes : « 📄 Les paroles de « Joy Walk » ». Et « Ces paroles vont avec une autre chanson? » propose toutes les chansons connues, ou un nom à taper directement dans la page.']],
  ] },
  { v: '1.05', quand: '2026-11-23', titre: 'Les paroles à la bonne chanson', items: [
    ['↪ Ranger ces paroles ailleurs', ['Sous les lignes de Mots sur la grille : « Ces paroles vont avec une autre chanson? ». Choisis la chanson (une de nos pièces, une chanson de L’oreille par son nom, Jouer…) et « Les ranger là-bas » : elles y partent, et la chanson ici repart à neuf.']],
    ['Un avertissement', ['Au rangement par chanson (1.03), les paroles d’avant ont été rangées avec la chanson qui était dans L’oreille à ce moment-là, parfois la mauvaise. Ces paroles-là portent maintenant un avertissement, pour les ranger avec la bonne en un geste. Et la version « sans bruit » d’une chanson garde les mêmes paroles que l’originale.']],
  ] },
  { v: '1.04', quand: '2026-11-23', titre: 'Tes paroles sur tous tes appareils', items: [
    ['Synchronisées', ['Les paroles de chaque chanson (lignes, silences, départ) voyagent maintenant avec votre espace : écris sur le Mac, retrouve-les sur l’iPhone, et l’inverse. La version la plus récente gagne ; FLIP n’écrase jamais une version plus récente avec une plus vieille. Elles ne s’affichent ni sur le mur ni dans les nouvelles.']],
    ['Plus de page vide', ['Une chanson sans paroles se remplit toute seule en l’ouvrant : calée sur la chanson si son son est là, sinon écrite sur la grille. (Avant, il fallait toucher « Écrire les lignes ».)']],
  ] },
  { v: '1.03', quand: '2026-11-23', titre: 'Chaque chanson a ses paroles', items: [
    ['Les paroles restent avec leur chanson', ['Dans Mots sur la grille, les lignes (gardées ou non), le départ des paroles et les silences appartiennent maintenant à une seule chanson. Passer à Joy Walk ouvre une page à elle ; revenir à Interminable redonne ses lignes, comme tu les avais laissées. Tes lignes d’avant sont rangées avec la chanson sur laquelle tu travaillais.']],
  ] },
  { v: '1.02', quand: '2026-11-23', titre: 'Les paroles se calent toutes seules', items: [
    ['✨ Caler sur la chanson', ['Une chanson passée dans L’oreille, puis « Des paroles sur cette chanson » : les paroles se calent d’office. Elles commencent à la première mesure où la voix chante (ou, sans voix repérée, où il y a du son) ; les passages sans voix deviennent des silences ; les syllabes suivent les attaques de la chanson. Le bouton « ✨ Caler sur la chanson » le refait quand tu veux, en gardant tes lignes déjà écrites, dans l’ordre.']],
    ['Toute la chanson', ['Mots sur la grille et la cathédrale suivent maintenant toute la chanson trouvée par L’oreille, pas seulement sa boucle. Le labo, lui, tourne toujours sur la boucle.']],
  ] },
  { v: '1.01', quand: '2026-11-23', titre: 'Le silence ne mange plus de ligne', items: [
    ['🎵 silence avant', ['« 🎵 silence » ne remplace plus la ligne : il ajoute deux mesures de musique seule juste avant, et la ligne garde ses mots (elle descend d’une place). Un silence s’enlève avec ✕. Les lignes qu’un ancien silence cachait sont revenues, avec leur silence devant.']],
    ['Les rimes sautent les silences', ['Le schéma de rimes (AABB, ABAB…) se compte sur les lignes de paroles seulement : la ligne qui suit un silence rime avec la bonne.']],
  ] },
  { v: '1.0', quand: '2026-11-23', titre: 'La cathédrale habille ta chanson', items: [
    ['🎻 Un orchestre qui suit ta chanson', ['Dans la cathédrale, « Habiller ma chanson » : choisis une de nos pièces (ou la dernière de L’oreille), le passage (de la mesure… à la mesure…), et un habit en mots simples : cordes douces, chœur lointain, cuivres qui montent, harpe et flûte, tout l’orchestre. L’orchestre suit les accords de la chanson, mesure par mesure, à son tempo ; les voix bougent le moins possible d’un accord à l’autre, comme un arrangeur l’écrirait.']],
    ['Écouter ensemble, doser, garder', ['« Écouter avec la chanson » joue la vraie chanson et l’orchestre ensemble ; le curseur dose l’un et l’autre. « L’orchestre (WAV) » le télécharge seul, prêt à poser sous la voix ou à donner à Frog. Les nombres et la rosace restent plus bas, « pour aller plus loin ».']],
  ] },
  { v: '0.99', quand: '2026-11-23', titre: 'Une intro, des silences', items: [
    ['Les paroles commencent où tu veux', ['Dans Mots sur la grille, « Les paroles commencent à la mesure » : à 5, par exemple, les mesures 1 à 4 deviennent l’intro, musique seule ; chaque ligne prend ensuite ses deux mesures à partir de là. « Chanter sur la grille » joue l’intro avant la première ligne (la barre affiche « Intro »).']],
    ['🎵 silence', ['Sur chaque ligne, « 🎵 silence » en fait deux mesures de musique seule : FLIP n’y écrit rien, la musique continue, et la ligne ne part pas dans le texte copié. « ✎ paroles » la remet.']],
  ] },
  { v: '0.98', quand: '2026-11-23', titre: 'La chanson de L’oreille, toujours sous les paroles', items: [
    ['Elle ne se perd plus', ['La dernière chanson passée dans L’oreille reste sur ton appareil (pas sur le serveur). Dans Mots sur la grille, « La dernière grille de L’oreille » la fait jouer sous les paroles, même après un rechargement, avec son onde sous chaque ligne.']],
    ['L’oreille repère le souffle', ['Si une chanson a un fond de bruit, L’oreille le dit et fait briller « 🧹 Réduire le bruit ». Après le nettoyage, elle dit de combien le bruit a baissé.']],
    ['Placer, plus clair', ['« Envoyer dans Placer » devient « Essayer 7 rythmes par ligne (Placer) » : ce que ça fait, dit sur le bouton.']],
  ] },
  { v: '0.97', quand: '2026-11-23', titre: 'Le bon genre', items: [
    ['Le genre des noms, pour vrai', ['Mots sur la grille ne devine plus le genre des noms d’après leur terminaison : il le prend dans le dictionnaire Lexique (près de 12 000 noms), avec les pluriels irréguliers (fanaux, travaux) et les féminins irréguliers des adjectifs (douce, vieille, légère). Sur des centaines de lignes de test, plus aucun « la » devant un nom masculin, ni l’inverse.']],
    ['L’homme, l’heure, l’hiver', ['Les mots en h muet prennent l’apostrophe (l’homme, l’horizon), les h aspirés non (le hasard). Et un verbe en mot-clé (« partir ») reste un verbe : « tout ça pour partir », jamais « ce partir ».']],
  ] },
  { v: '0.96', quand: '2026-11-23', titre: 'Les chœurs, seulement si tu veux', items: [
    ['🎤 Chœurs ligne par ligne', ['Les « ouuu » synthétiques (la voix-guide) sont éteints d’office dans Mots sur la grille. Le 🎤 d’une ligne les allume pour cette ligne seulement ; « Chœurs sur toutes les lignes » les met partout.']],
  ] },
  { v: '0.95', quand: '2026-11-23', titre: 'Une ligne, n’importe où', items: [
    ['＋ avant, ＋ après', ['Chaque ligne de Mots sur la grille a « ＋ avant » et « ＋ après » : une ligne vide apparaît juste là, prête à écrire. Les lignes suivantes glissent d’une place, avec leurs mesures.']],
  ] },
  { v: '0.94', quand: '2026-11-23', titre: 'Écrire en voyant la musique', items: [
    ['L’onde sous chaque ligne', ['Dans Mots sur la grille, avec une de nos pièces (ou la chanson venue de L’oreille) : chaque ligne montre l’onde de ses deux mesures, avec les temps et les mesures marqués. « Les mots » : sur l’onde, au-dessus ou en dessous.']],
    ['Comme la chanson', ['« Sur les temps » propose « Comme la chanson » : FLIP repère les attaques du vrai son dans chaque passage et y pose les syllabes, ligne par ligne. Le nombre de syllabes visé vient de la musique elle-même.']],
    ['🔁 Écrire en boucle', ['Le 🔁 d’une ligne rejoue ses deux mesures en boucle pendant que tu écris dedans.']],
    ['Plusieurs thèmes', ['Coche autant de thèmes que tu veux : leurs mots se mélangent.']],
    ['La cathédrale, enfin claire', ['En haut de la cathédrale : à quoi elle sert, en trois portes. « Habiller ma chanson » prend les accords d’une de nos pièces (ou de la dernière de L’oreille), bâtit l’orchestre et le joue, prêt à télécharger en WAV ou en MIDI pour Frog.']],
  ] },
  { v: '0.93', quand: '2026-11-23', titre: 'La vraie pièce, sans le bruit', items: [
    ['🧹 Réduire le bruit', ['Dans L’oreille : « Réduire le bruit » enlève le souffle du cellulaire et la rumeur de la pièce, puis réanalyse le son nettoyé ; « Le son d’origine » le ramène. En enregistrant au micro, la case « sans le bruit » le fait d’office. « Mettre dans nos pièces » garde la version nettoyée.']],
    ['Les paroles sur la vraie pièce', ['Dans Mots sur la grille, « La grille » propose aussi nos pièces : la vraie chanson joue sous les lignes, avec sa grille et son tempo. La voix-guide (les voix synthétiques en chœur) se tait quand la vraie chanson joue ; une case 🎤 la remet si tu la veux.']],
    ['Nos pièces dans le labo', ['Le labo peut se caler sur une de nos pièces, pas seulement sur la dernière de L’oreille.']],
  ] },
  { v: '0.92', quand: '2026-11-23', titre: 'Nos pièces', items: [
    ['⭐ Mettre dans nos pièces', ['Dans L’oreille, une chanson analysée peut rejoindre Joy Walk et Projet 1 : « ⭐ Mettre dans nos pièces ». Elle apparaît ensuite en tête de liste dans L’oreille et dans Placer mes paroles, avec son tempo, sa tonalité et son premier temps. Elle reste dans votre espace, privée : pas dans les fichiers publics du site.']],
  ] },
  { v: '0.91', quand: '2026-11-23', titre: 'Tes lignes, à ta main', items: [
    ['Déplacer, ajouter, enlever', ['Dans Mots sur la grille, chaque ligne a ↑ ↓ pour monter ou descendre (ou glisse-la par ⠿ sur l’ordi) et ✕ pour l’enlever. « ＋ Ajouter une ligne » en ajoute une vide, à écrire toi-même. Une ligne que tu retouches est gardée d’office : FLIP ne l’écrase plus en réécrivant les autres.']],
    ['L’accord principal', ['En haut des lignes : l’accord principal de la grille, la « maison » de la chanson, avec sa position à la guitare et un ▶ pour l’entendre. Dans les lignes, il porte une ★ : une ligne qui finit dessus sonne finie.']],
  ] },
  { v: '0.90', quand: '2026-11-23', titre: 'Le filtre partout', items: [
    ['Les vieilles lignes nettoyées', ['Des lignes écrites avant le filtre restaient en mémoire, même gardées : celles qui contiennent un mot écarté sont vidées et réécrites à l’ouverture de Mots sur la grille.']],
    ['Rimes et synonymes, partout', ['Le même filtre s’applique maintenant aux rimes et aux synonymes de toute l’app (Écrire, Placer, Paroles), pas seulement aux brouillons.']],
  ] },
  { v: '0.89', quand: '2026-11-23', titre: 'Des mots propres dans les brouillons', items: [
    ['Mots sur la grille fait le ménage', ['Les rimes et les synonymes viennent de grands dictionnaires : FLIP y pigeait parfois des mots crus ou à côté (sexe, insultes, violence…). Il ne les propose plus jamais de lui-même. Un mot que tu tapes toi-même en mot-clé reste à toi.']],
  ] },
  { v: '0.88', quand: '2026-11-23', titre: 'Suivre les mots pendant que ça chante', items: [
    ['La barre de lecture', ['Dans Mots sur la grille, pendant que ça chante : en bas, l’accord qui joue en gros, avec sa position à la guitare et le suivant ; la ligne en cours, le mot chanté allumé ; et un gros ■ Stop. Dans la piste de la ligne, la syllabe chantée s’allume aussi, et la ligne revient d’elle-même au milieu de l’écran.']],
    ['▶ par ligne', ['Le ▶ d’une ligne devient ■ pendant qu’elle joue : un deuxième toucher l’arrête.']],
  ] },
  { v: '0.87', quand: '2026-11-23', titre: 'La cathédrale reste à sa place', items: [
    ['Plus d’orchestre fantôme', ['Si on quittait la cathédrale pendant qu’elle chargeait son orchestre (le « … »), elle démarrait quand même, sur la page suivante, et rien ne l’arrêtait. Maintenant, quitter la page l’arrête pour vrai, et « Arrêter le son » la coupe où qu’on soit.']],
  ] },
  { v: '0.86', quand: '2026-11-23', titre: 'Envoyer un mémo à mon ordi', items: [
    ['💻 De l’iPhone au Mac, sans AirDrop', ['Sur l’iPhone, dans L’oreille : « Envoyer un mémo à mon ordi ». Sur le Mac (Safari aussi), dans L’oreille, coche une fois « Recevoir ici les mémos de mon iPhone » : chaque mémo envoyé s’ouvre tout seul dans L’oreille, peu importe la page où tu es. Le mémo passe par votre espace (comme un son du mur).']],
  ] },
  { v: '0.85', quand: '2026-11-23', titre: 'De l’iPhone à l’ordi, direct dans L’oreille', items: [
    ['📂 Ce qui arrive de l’iPhone s’ouvre tout seul', ['Sur l’ordi, dans Chrome ou Edge : L’oreille → « Ouvrir tout seul ce qui arrive de mon iPhone », choisis Téléchargements une fois. Ensuite, un mémo envoyé par AirDrop s’ouvre dans L’oreille quelques secondes après, peu importe la page où tu es. Les fichiers ne quittent pas l’ordi.']],
    ['Glisser n’importe où', ['Un son glissé n’importe où dans FLIP (pas seulement sur L’oreille) s’ouvre dans L’oreille.']],
    ['Ouvrir avec FLIP', ['FLIP installé comme app (Chrome ou Edge : icône ⊕ dans la barre d’adresse) apparaît dans « Ouvrir avec » pour les mémos, mp3, m4a et wav.']],
  ] },
  { v: '0.84', quand: '2026-11-23', titre: 'Des accords pour ta voix', items: [
    ['🎹 Des accords sous ta mélodie', ['Quand L’oreille entend une voix seule, elle propose des accords qui vont dessous : la tonalité vient de tes notes, puis, mesure par mesure, l’accord de la gamme qui contient le plus de notes chantées (surtout au premier temps), avec des enchaînements qui sonnent et une fin sur la tonique. Ils sont dans la grille : tu les écoutes, tu les corriges. « ↻ D’autres accords » essaie une version qui bouge plus, puis une version plus colorée (7e).']],
    ['✍️ Des paroles sur cette chanson', ['Un bouton dans L’oreille ouvre Ma voix → Mots sur la grille directement sur la chanson : ses accords, son tempo, et la vraie chanson qui joue sous les paroles chantées (avec ou sans le piano). Et quand une nouvelle chanson passe dans L’oreille, la page s’ouvre dessus d’elle-même.']],
  ] },
  { v: '0.83', quand: '2026-11-23', titre: 'Importer un mémo du Dictaphone', items: [
    ['Plus aucun fichier grisé', ['« Choisir un fichier audio » montre maintenant tous les fichiers : l’iPhone grisait parfois les mémos du Dictaphone.']],
    ['Les mémos .qta', ['Si le décodeur refuse un mémo .qta, L’oreille le relit comme un .m4a (c’est le même contenu, sous une autre étiquette).']],
    ['▶ Le lire avec le lecteur du téléphone', ['Si Safari refuse encore, un bouton fait jouer le fichier par le lecteur du téléphone, en silence, et l’oreille capte ce qui en sort. Une minute de mémo = une minute d’attente, puis l’analyse complète. Et si l’analyse plante, l’oreille dit pourquoi au lieu de « fichier illisible ».']],
  ] },
  { v: '0.82', quand: '2026-11-23', titre: 'Des accords dans le labo', items: [
    ['Les accords sous les disques', ['Dans le labo, juste après tes disques : écris « Lam Fa » (un accord par mesure, « Do/Sol » pour deux dans une mesure), coche « Les jouer », et le piano joue la grille au tempo des disques.']],
    ['🎧 Caler sur la toune de L’oreille', ['Un bouton prend les accords de la dernière toune passée dans L’oreille, et son tempo. Ensuite, « Faire un beat de ces disques → Jouer » envoie le beat, les accords et le tempo ensemble dans le séquenceur de Jouer.']],
    ['Mots sur la grille', ['Si les sons du piano ou de la voix ne sont pas encore chargés, un son de secours joue quand même, au lieu de rien.']],
  ] },
  { v: '0.81', quand: '2026-11-23', titre: 'Des mots sur la grille', items: [
    ['✍️ Mots sur la grille (Ma voix)', ['Un thème, tes mots-clés (un mot ou une expression), une grille : celle de Jouer, la dernière de L’oreille, ou des accords que tu tapes. FLIP écrit des lignes brouillon qui tombent sur les temps et qui riment (AABB, ABAB…), puis te les chante sur les accords, la voix-guide sur les notes de l’accord. Garde une ligne, demande-en une autre, réécris par-dessus, puis envoie le tout dans Placer ou dans le journal.']],
    ['Le micro, toujours là', ['Le bouton micro reste en haut à droite sur toutes les pages. Si l’iPhone le coupe, il s’arrête proprement, et s’il est refusé, FLIP dit où l’autoriser (aA → Réglages du site web → Micro).']],
  ] },
  { v: '0.80', quand: '2026-11-23', titre: 'Le son sur iPhone', items: [
    ['La cathédrale sur iPhone', ['Sur iPhone, Safari ne laisse partir le son que pendant le toucher. Le ▶ de la cathédrale chargeait d’abord l’orchestre, puis démarrait le son : trop tard, et ça restait muet. Maintenant, le son de l’app se réveille dès le premier toucher, partout ; la cathédrale, l’oreille ralentie et le reste partent pour vrai.']],
  ] },
  { v: '0.79', quand: '2026-11-23', titre: 'L’oreille en direct', items: [
    ['🎧 Écouter en direct', ['L’oreille écoute le micro pendant que tu joues ou chantes : l’accord qui sonne (et sa version guitare), la note la plus présente avec sa justesse comme un accordeur, le clavier qui s’allume, et le fil des accords dans l’ordre. « Analyser ce que je viens de jouer » en fait ensuite l’analyse complète.']],
    ['Les mémos du Dictaphone', ['« Choisir un fichier audio » accepte plus de formats (m4a, qta, caf, aiff…), et l’oreille explique comment faire passer un mémo du Dictaphone de l’iPhone : Partager → Enregistrer dans Fichiers, puis le choisir ici. Sur un ordi, on peut aussi glisser le fichier sur le haut de la page.']],
  ] },
  { v: '0.78', quand: '2026-10-29', titre: 'Le calendrier et le mur, en feuilles', items: [
    ['Le calendrier, un jour par feuille', ['Chaque jour est une feuille : la date en gros, sa lune bien rangée, puis ses plages dans l’ordre, en entier (plus de texte coupé). « ＋ proposer » au bas de chaque jour. Et au lieu de quatre fois « Répondre à la plage », un seul pas qui les compte.']],
    ['Ajouter une idée, ça se voit', ['« Ajouter » confirme maintenant : « Pluie » est au mur, en Idée brute. Et une idée courte (moins de 12 lettres) apparaît enfin au ciel ; avant, elle restait invisible.']],
    ['Étapes et Morceaux, plus nets', ['Des colonnes égales, comme des fiches punaisées ; une colonne vide le dit en une ligne au lieu d’une grande boîte blanche.']],
  ] },
  { v: '0.77', quand: '2026-10-29', titre: 'Moi, je joue… avec', items: [
    ['Choisis ton instrument', ['Dans l’oreille, « Moi, je joue » : 🎹 Clavier (le grand clavier et les notes pour improviser), 🎸 Guitare (les accords simplifiés et leurs positions), 🥁 Percussions, 🎤 Voix. Seul ce que tu choisis s’affiche.']],
    ['Le jam', ['« avec » : la chanson, la basse, la batterie, le piano. Ils suivent la grille, temps par temps, même ralentis. Décoche « la chanson » pour jouer seulement avec le groupe.']],
    ['Les percussions', ['Trois rythmes, Simple, Moyen, Plus complexe, en 16 cases par mesure : grave (pied, cuisse, centre du cajón), aigu (main, claquement, bord), tic (doigts, shaker). La case qui joue s’allume ; « la batterie » les joue avec toi. Un conseil selon le tempo de la pièce.']],
    ['Les harmonies à la voix', ['Pour l’accord qui joue : les notes à chanter (fondamentale, tierce, quinte…), chacune qu’on entend chantée, et l’accord en chœur. Pour chaque voix, la note la plus proche dans l’accord suivant : reste, monte ou descend.']],
    ['Une oreille plus honnête', ['Une pièce où les notes se frottent de partout est maintenant repérée (« Ça frotte presque partout », « Les accords changent sans arrêt »). Les remarques viennent des chiffres de chaque pièce : nuances, intro, fin, pulsion, nombre d’accords, tonalité hésitante.']],
    ['Les parties sous l’onde', ['Les parties sont posées juste sous l’onde, à leur place et à leur largeur : on voit tout de suite laquelle est laquelle.']],
  ] },
  { v: '0.76', quand: '2026-10-29', titre: 'La guitare en même temps', items: [
    ['Accords simplifiés pour la guitare', ['Dans l’oreille, « 🎸 accords simplifiés » : sous chaque accord, sa version de base, majeur ou mineur (Sol7 → Sol, Sim7 → Sim), dans la grille et dans la ligne qui joue. Et au-dessus du clavier, la position à faire maintenant, en grand, et la suivante.']],
    ['4 temps égaux, toujours', ['Chaque mesure est coupée en 4 temps de même largeur : l’accord s’écrit sur le temps où il commence, un trait quand il continue, un point quand rien ne joue. Le temps qui joue s’allume.']],
    ['La tonique, foncée', ['Le rond de la tonique (la note « maison ») est plein et foncé, sur tous les claviers.']],
    ['La cathédrale de ce morceau', ['« → La cathédrale de ce morceau » : les accords trouvés par l’oreille (ou ceux du passage choisi) deviennent une cathédrale, une partie par accord qui revient.']],
    ['Le labo à la main', ['Dans le schéma du labo, « ✋ Déplacer et grouper » : glisse un rond pour le placer ; un disque déposé sur un autre forme un groupe ; dans un anneau, il le rejoint ; hors de son anneau, il en sort. « ↗ Relier » tire les liens, comme avant.']],
    ['Plus de musique surprise', ['La musique de la visite de Frog pouvait repartir toute seule, plus tard, quand elle finissait de se charger après la fin de la visite. Une chanson envoyée dans Jouer ne repart plus quand un beat démarre ailleurs (une séance, un exercice). Et un départ ralenti dans l’oreille ne part plus en retard.']],
  ] },
  { v: '0.75', quand: '2026-10-29', titre: 'Ralentir et improviser', items: [
    ['Ralentir sans changer la hauteur', ['Dans l’oreille, « Vitesse » : 100 %, 90, 80, 75, 66 ou 50 %. La pièce ralentit sans descendre ; la grille, le clavier et les temps suivent. (La justesse en cents ne s’applique qu’à vitesse normale.)']],
    ['Les notes pour improviser', ['Sous le grand clavier de l’oreille, les mêmes cases que dans Jouer : la pentatonique, le reste de la gamme, les couleurs jazz de l’accord qui joue, les notes blues, la tonique. Des pastilles de couleur sur les touches, qui suivent l’accord. Ce que tu coches ici est coché aussi dans Jouer.']],
  ] },
  { v: '0.74', quand: '2026-10-29', titre: 'Jouer et regarder', items: [
    ['Une ligne à la fois, en gros', ['Juste sous l’onde : la ligne de la grille où tu es (4 mesures), en gros, la mesure qui joue encadrée, ses 4 temps qui se remplissent ; « joue Do », « ensuite Ré7 dans 2 temps ».']],
    ['Le clavier qui frappe', ['Un vrai clavier, grand : les touches de l’accord qui joue s’allument (la fondamentale plus foncée) et s’enfoncent à chaque temps ; celles de l’accord suivant sont cerclées. Tu peux jouer dessus. Les minuscules claviers de la grille sont partis.']],
    ['Une seule taille', ['Dans la grille, tous les noms d’accords ont la même taille, peu importe combien il y en a dans la mesure.']],
    ['Les noires bien visibles', ['Une touche noire de l’accord s’allume en orange vif (cerclée de blanc), dans l’oreille comme dans Jouer. Et dans Jouer, changer de tonalité effaçait les couleurs du clavier : réparé.']],
    ['Et si… au piano', ['Les couleurs « Et si… ? » s’entendent maintenant au piano, joué net par-dessus la vraie mesure. Changer l’accord dans l’enregistrement lui-même reste possible (« ▶ Après »), mais ce déplacement de notes est approximatif.']],
  ] },
  { v: '0.73', quand: '2026-10-29', titre: 'Jouer ce morceau', items: [
    ['Jouer ce morceau', ['Dans l’oreille, « → Jouer ce morceau » envoie la pièce entière dans Jouer : elle tourne au même tempo, calée sur ses mesures, avec tous ses accords sur le clavier. Un passage choisi sur l’onde (« → Jouer ce passage ») ou une partie (« → Jouer cette partie ») part tout seul de la même façon.']],
    ['Les touches dans la grille', ['Sous chaque accord de la grille, ses touches, en petit (la note de base plus foncée) : on voit ce qui se joue dans chaque mesure.']],
    ['Un nouveau piano', ['Le clavier de Jouer a de vraies touches, ivoire et noires ; au lieu de peindre la moitié des touches, une pastille de couleur dit ce que chacune offre (l’accord qui joue, la pentatonique, etc.).']],
    ['Les accords, tous pareils', ['Dans Jouer, les cartes d’accords ont toutes la même taille ; leur durée est écrite dessus. Un morceau entier (beaucoup d’accords) défile tout seul pour garder l’accord qui joue en vue.']],
    ['Un seul tempo, le plus juste', ['Le tempo recalé sur les changements d’accords devient celui de la pièce partout (en haut, dans la grille, dans Jouer).']],
  ] },
  { v: '0.72', quand: '2026-10-28', titre: 'La grille suit la tête', items: [
    ['On sait où on est', ['La tête posée sur l’onde encadre en rouge sa mesure dans la grille ; pendant l’écoute, la mesure qui joue est en noir. À l’arrêt, l’encadré reste là où tu t’es arrêtée.']],
    ['Plus besoin de faire défiler', ['La grille défile toute seule jusqu’à la bonne mesure, que tu écoutes ou que tu poses la tête (le défilement automatique ne marchait pas toujours : c’est réparé).']],
  ] },
  { v: '0.71', quand: '2026-10-28', titre: 'C’est toi qui lances', items: [
    ['La tête de lecture se pose', ['Toucher l’onde ne lance plus l’écoute : la tête de lecture (noire) se pose là, et ▶ part de là. Pendant l’écoute, toucher l’onde fait sauter l’écoute à cet endroit. ■ met en pause : ▶ reprend au même endroit.']],
  ] },
  { v: '0.70', quand: '2026-10-28', titre: 'Un seul tempo', items: [
    ['Le même tempo partout', ['La grille annonçait le double du tempo affiché en haut (158 au lieu de 77) : elle comptait en temps doublés sous 80 BPM. Maintenant, c’est le même tempo partout, et 4 temps par mesure à ce tempo-là.']],
    ['Toute la pièce dans la grille', ['La grille s’arrêtait à 32 mesures (le début de la pièce seulement). Elle montre maintenant toutes les mesures et défile pendant l’écoute.']],
  ] },
  { v: '0.69', quand: '2026-10-28', titre: 'Tout se voit en même temps', items: [
    ['La grille sous l’onde', ['La grille est juste sous l’onde : pendant l’écoute, la mesure qui joue s’allume et la grille défile toute seule pour la garder en vue. La liste complète des accords, un par un, est repliée en bas.']],
    ['La boucle en violet', ['L’or veut dire « bien » (les notes justes) : la boucle passe en violet ↻, sur l’onde comme dans la légende.']],
    ['Les parties parlent', ['Chaque partie montre ce que l’oreille y entend : ↻ boucle, ● moment fort, à retravailler. Touche une partie : l’écouter, la boucler, l’exporter, la monter, et lire ce que l’oreille en dit.']],
    ['« C’est voulu »', ['Un « à retravailler » fait exprès (un long passage au même niveau, un creux) se coche « c’est voulu » : il quitte le rouge, sur l’onde, dans les parties et dans la liste.']],
    ['Le jaune, seulement si tu corriges', ['Toucher deux mesures de la grille ne colore plus rien : seul un accord vraiment changé met sa mesure en jaune.']],
  ] },
  { v: '0.68', quand: '2026-10-28', titre: 'Une mesure à la fois', items: [
    ['Le jaune ne déborde plus', ['Corriger une mesure changeait aussi ses voisines quand l’accord durait plus d’une mesure, et la grille se recalait toute seule : plusieurs mesures devenaient jaunes. Maintenant seule la mesure touchée change. Dans une boucle, la correction vaut pour chacune de ses reprises, et l’éditeur le dit.']],
    ['Le bon accord de départ', ['L’éditeur part de l’accord qui occupe le plus la mesure (celui qu’on voit dans la tuile), pas d’un bout qui déborde de la mesure d’avant.']],
  ] },
  { v: '0.67', quand: '2026-10-28', titre: 'Et si… ?', items: [
    ['Des couleurs à essayer', ['Dans une mesure, « Et si… ? » propose d’autres accords pour le même moment : plus sombre, plus lumineux, suspendu, en apesanteur, son cousin… Touche-en un : tu l’entends tout de suite, dans le vrai son. Seulement ceux qu’on peut faire sans inventer de note. Rien ne change tant que tu n’approuves pas.']],
    ['🎲 Et si… ?', ['En haut de la grille : une mesure au hasard, une autre couleur, entendue tout de suite. ▶ Avant pour comparer.']],
    ['La grille, plus belle', ['Une tuile par mesure, l’accord au centre, la largeur dit combien de temps il dure. Quatre mesures par ligne, les noms entiers, la sorte en exposant.']],
  ] },
  { v: '0.66', quand: '2026-10-28', titre: 'Changer un accord dans le son', items: [
    ['Corriger dans le son', ['Touche une mesure, choisis l’accord juste : la grille suit, et l’oreille dit quelles notes elle déplacerait dans le son (Do majeur → Do mineur : le Mi descend en Mi♭). ▶ Avant / ▶ Après pour comparer ; « J’approuve » en fait ton nouvel enregistrement (↶ et l’original restent là). Une note que l’enregistrement ne joue pas ne s’invente pas : l’oreille le dit. Meilleur sur un clavier ou une guitare clairs, sans batterie.']],
    ['La grille, une vraie feuille', ['Comme une partition punaisée au babillard : la note en gros, la sorte en petit (Sol maj7), les temps marqués sous chaque mesure, plus de points ni de tirets. La mesure qui joue s’allume ; une mesure corrigée est surlignée ✎.']],
  ] },
  { v: '0.65', quand: '2026-10-28', titre: 'Monter la prise', items: [
    ['Couper, copier, coller', ['Glisse sur l’onde pour choisir un passage : ▶ l’écouter, ✂ le couper, ⧉ le copier puis le coller ailleurs. Les coupes se calent sur les temps et chaque jonction est fondue (40 ms) : sur un groove régulier, ça ne s’entend presque pas.']],
    ['Remplir un silence', ['Touche une partie « silence » (ou choisis un passage) : « Remplir avec ce qui précède » ou « avec le bout copié ». La durée ne change pas.']],
    ['Rien n’est perdu', ['Chaque montage fait une nouvelle version, réanalysée tout de suite. ↶ annule le dernier changement, « Revenir à l’original » remet tout. La version montée se télécharge en WAV ou se garde au mur, à côté de l’originale.']],
    ['Toutes les notes s’ajustent', ['Les notes reviennent aussi pour un instrument (« Les notes de l’instrument »). Touche n’importe quelle note : − / + au cent près, ou « → juste ». Le bloc des notes est remonté juste sous les parties.']],
  ] },
  { v: '0.64', quand: '2026-10-28', titre: 'L’oreille sait qui chante', items: [
    ['Voix ou instrument', ['Une voix bouge toujours un peu dans la note ; un clavier la tient immobile. L’oreille fait maintenant la différence : sur un morceau joué (comme celui de Frog de 15 h 57), elle ne prétend plus entendre une voix. Elle se trompe? « C’est pourtant une voix » mesure quand même.']],
    ['Les notes rangées', ['Les notes de la plus grave à la plus aiguë, puis deux colonnes égales : en or, chez elle ; en rouge, à travailler (avec « c’est voulu »). Les boutons ensemble en dessous.']],
    ['Les parties ont un sens', ['Leur couleur dit l’énergie : bleu pâle doux, bleu moyen, bleu foncé fort. Elles sont nommées sous l’onde (Partie 1, 2…, avec leurs minutes) : touche-en une pour l’écouter.']],
    ['La justesse par partie', ['« Justesse de : toute la prise / la partie 2… » : une partie un peu basse s’accorde à part ; l’écoute change de justesse pile à la frontière, sans couper.']],
    ['Retoucher une note', ['Une note à travailler se retouche : − / + par 5 cents, ou « → juste ». Seule cette note bouge, partout où elle est chantée. L’original / La retouchée pour comparer ; la retouchée se télécharge en WAV ou se garde au mur, à côté de l’originale, qui reste intacte.']],
    ['Chanter, puis se voir', ['Dans Jouer, ● REC garde aussi ta voix seule, sans le beat. Dans « Mes prises », « → L’oreille : mes notes » te montre tes notes en or et en rouge. Chanter sur la boucle, se réécouter, recommencer.']],
  ] },
  { v: '0.63', quand: '2026-10-28', titre: 'La voix en or, la boucle sous le beat', items: [
    ['Les notes de la voix', ['En or : justes et stables. En rouge : à travailler. Touche une note : tu l’entends telle que chantée (touche encore : la fois suivante). Une note glissée exprès? Coche « c’est voulu » : elle sort de « à travailler ».']],
    ['La justesse', ['Un réglage ± cents accorde toute la prise, plus haut ou plus bas, pour l’écoute et les WAV. Si la voix est en moyenne un peu haute ou basse, l’oreille propose le réglage. L’original ne change pas.']],
    ['Jouer sur la boucle', ['« → Jouer sur la boucle » : la boucle trouvée tourne dans Jouer, sous le beat, au même tempo, avec ses accords quand ils tombent juste. Volume et ✕ dans la bande dorée.']],
    ['Corriger un accord', ['L’éditeur dit maintenant « l’oreille a cru entendre… / pour toi, c’est… ». Corriger un accord change la grille écrite, pas le son de l’enregistrement.']],
  ] },
  { v: '0.62', quand: '2026-10-28', titre: 'L’oreille, qu’on touche', items: [
    ['La tête de lecture', ['Touche l’onde : l’écoute part de ce moment, et une tête rouge avance pendant qu’on écoute. ▶ / ■ en haut de l’onde. « ■ Arrêter le son » arrête l’écoute sans effacer l’analyse.']],
    ['Les secondes s’écoutent', ['La boucle (de x à y), le moment fort, chaque remarque : on touche, on entend. La boucle tourne en boucle ; chaque passage se télécharge en WAV. La boucle part aussi dans Écrire ou au relais.']],
    ['L’onde en couleurs', ['Chaque partie sa couleur, la boucle en or, le moment fort en orange, ce qui est à retravailler en rouge, et les accords écrits dessous.']],
    ['La grille, juste', ['Touche une mesure : tu entends le vrai son de ce moment. L’accord n’est pas le bon? Choisis la note et la sorte : la grille, l’onde et « Jouer avec ces accords » suivent tout de suite. (Avant, toucher la grille ne faisait rien : c’est réparé.)']],
  ] },
  { v: '0.61', quand: '2026-10-28', titre: 'Les groupes du labo, et les bulles', items: [
    ['Un groupe peut lancer un lien', ['Au labo, tire depuis l’anneau d’un groupe : à chacune des frappes de ses disques, il fait bouger sa cible. Et vers l’anneau d’un groupe, c’est tout le groupe qui bouge (sur un disque du groupe, ce disque seul). La cathédrale suit.']],
    ['Les explications au survol', ['Plus de légende en haut du schéma des liens ni de la nef : passe sur un rond, une flèche, une voix ou une arche (ou touche-la sur tablette), une bulle dit ce que c’est et quoi faire.']],
  ] },
  { v: '0.60', quand: '2026-10-28', titre: 'Diriger la cathédrale', items: [
    ['La musique continue', ['Pendant l’écoute, change un instrument, une note, un accord, un pupitre : l’œuvre se recompose et reprend au même moment, sans s’arrêter. Comme un chef devant son orchestre.']],
    ['La rosace s’allume', ['Plus grande, et pendant l’écoute les vitraux au repos s’assombrissent : on voit la lumière tourner et l’anneau qui joue briller.']],
    ['Retirer un lien', ['Dans la fiche d’une voix, chaque lien a son bouton « ✕ Retirer ce lien ». Pour sortir une voix d’un pupitre : « Seule ».']],
    ['Mon studio', ['Ouvert directement, il ne dit plus « Connecte-toi » : la bascule « Le mien / Celui de Frog » et le partage apparaissent dès que l’espace est là.']],
  ] },
  { v: '0.59', quand: '2026-10-28', titre: 'Chaque lien mène où il le dit', items: [
    ['Les pas qu’on se donne', ['Un pas écrit à la main mène là où ses mots le disent : « Recréer mon studio » ouvre ton studio, « le labo » ouvre le labo, une plage ouvre le calendrier. Et sa case se coche directement sur l’accueil.']],
    ['Proposer une plage', ['Dans la carte « Prochaine séance », « Proposer une plage » ouvre le calendrier avec le formulaire déjà prêt (avant, toute la carte menait à Session).']],
  ] },
  { v: '0.58', quand: '2026-10-28', titre: 'Le labo a son onglet', items: [
    ['Jouer → Le labo', ['Les disques (accélérer un rythme jusqu’à ce qu’il chante) ont de nouveau leur propre onglet dans Jouer, juste avant la cathédrale.']],
    ['La cathédrale, plus nette', ['Les arches de la nef disent leur numéro et leur moment, sans rien qui se chevauche ; la famille et l’accord sont dans les rangées du dessous.']],
  ] },
  { v: '0.57', quand: '2026-10-28', titre: 'Une passe sur toute l’app', items: [
    ['Lisible partout', ['Chaque page a été mesurée : les petites étiquettes, les notes et les légendes montent à une taille lisible, les cases à cocher deviennent de vraies cases, les pastilles de couleur se voient, et les paragraphes ne s’étirent plus d’un bord à l’autre.']],
    ['Des titres qui laissent de la place', ['Les grands titres de page sont plus compacts : on arrive tout de suite à ce qu’on vient faire.']],
    ['Nos idées', ['La recherche est un petit champ à côté des vues. Dans le ciel, les étoiles sont plus grosses et chaque idée porte son nom.']],
    ['Calendrier', ['Le bloc « En attente » ne montre plus que ce qui attend ta réponse ; tes propositions se voient dans le calendrier, en pointillé (un clic dessus pour la retirer).']],
  ] },
  { v: '0.56', quand: '2026-10-28', titre: 'Le babillard', items: [
    ['Nos prochains pas, en feuilles', ['Dans le Calendrier : une feuille par personne, un collant jaune. Chaque pas a sa case : en pointillé, l’app la coche d’elle-même ; pleine, on la coche à la main (seule la case coche, plus le texte).']],
    ['Les pas de l’autre se lisent', ['Ils ne mènent plus nulle part chez toi : « Recréer ton studio », c’est le pas de Frog.']],
    ['Moins étiré', ['Les pages s’arrêtent à une largeur confortable au lieu de s’étendre d’un bord à l’autre de l’écran.']],
  ] },
  { v: '0.55', quand: '2026-10-28', titre: 'L’accueil en deux feuilles', items: [
    ['À faire, une seule liste à cocher', ['Sur une feuille blanche, un collant jaune en haut : nos prochains pas et nos premiers pas, ensemble. Ce qui est fait se coche tout seul. Les quatre grandes cartes « Par où commencer » sont parties.']],
    ['La carte de la semaine, plus loin', ['On peut y répondre par un son (« ● Répondre avec un son » dans Écrire). Quand vous avez répondu tous les deux (ou le dimanche), vos réponses s’exposent côte à côte dans Aujourd’hui. Et « En faire la cible de la Session » : toute la séance part de la carte.']],
    ['Plus d’ordre', ['« Revoir les dernières mises à jour » est descendu tout en bas de l’accueil.']],
  ] },
  { v: '0.54', quand: '2026-10-28', titre: 'La carte de la semaine', items: [
    ['🂠 La même carte pour vous deux', ['Chaque lundi, une nouvelle carte du grimoire apparaît dans Aujourd’hui. Elle est la même pour les deux, et on voit qui a déjà écrit dessus. « Écrire dessus » l’ouvre dans Écrire.']],
    ['Lancer sa carte', ['Une carte pigée dans Écrire peut partir à l’autre : « ⇄ Lancer cette carte ». Elle arrive dans Nos échanges : même intention, chacun son texte.']],
    ['La taille du texte', ['Dans le menu ⋯ : A, A+, A++. Gardée sur cet appareil ; pratique pour lire de loin, l’instrument dans les mains. Le texte de base est aussi un peu plus grand.']],
  ] },
  { v: '0.53', quand: '2026-10-28', titre: 'Plus gros, plus calme', items: [
    ['Lisible', ['Les onglets du haut sont gros, et aucun texte de l’app n’est plus petit que 14 px. Les pastilles restent dans leur onglet, l’en-tête de l’accueil est une bande mince, et le bas de page tient sur une ligne (les crédits se déplient).']],
    ['Écrire, avec une carte', ['En haut d’Écrire : l’invitation du jour, ou « Piger une carte du grimoire » (les arcanes, ce qui nous touche, nos peurs, une contrainte, nos consignes). La carte devient l’intention de ton texte, et elle est gardée avec lui.']],
    ['Le silence par défaut', ['Le rituel du grimoire ne fait plus de son, sauf si tu touches ♪. Le flux de 5 minutes n’a de musique que si tu coches « ♪ Avec la musique ». Le métronome : « 1-2-3-4 avant », ce sont les quatre clics avant la prise.']],
  ] },
  { v: '0.52', quand: '2026-10-28', titre: 'Quatre lieux, rangés par ce qu’on fait', items: [
    ['En haut : Accueil · Nos idées · Écrire · Jouer · Session', ['Chaque lieu a ses sous-onglets, toujours au même endroit. Voix et Labo ne sont plus des lieux à part : « Ma voix » et « La cathédrale » sont dans Jouer, avec une petite rangée de pastilles pour leurs pages.']],
    ['Nos échanges (l’ancien Relais)', ['Dans Nos idées, à côté du mur. Ce que tu fais seule part à l’autre d’un geste : dans Jouer, chaque prise a son bouton « ⇄ Lancer ».']],
    ['Aujourd’hui contient Nos nouvelles', ['Tes prochains pas à gauche, ce que l’autre a ajouté à droite, tout en haut. Notre point de départ et Nos deux âmes sont rangés sous Notre projet.']],
    ['Les outils au bon endroit', ['Le micro, la prise (Mon studio) et le filet vivent dans la barre de Jouer. Ailleurs, ils n’apparaissent dans l’en-tête que s’ils sont allumés. Le métronome a son ▶ pour jouer seul. La relance douce se règle dans le Mur, ⚙ Réglages.']],
    ['Retirés', ['Ambiances, la contrainte surprise et le grand texte. Et l’app prend toute la largeur de l’écran.']],
  ] },
  { v: '0.51', quand: '2026-10-28', titre: 'Moins de bruit', items: [
    ['Les pages vont droit au but', ['Les quatre boîtes en haut de chaque page (« Ça sert à », « Tu peux »…) sont parties : elles répétaient la page avec des puces et des liens qui ne menaient nulle part de neuf.']],
    ['Nos nouvelles a sa place', ['Dans l’Accueil, entre Aujourd’hui et le Calendrier.']],
    ['Nos lunes, au premier passage', ['Un seul geste à faire : semer son intention. Le reste viendra au prochain passage, et la page dit quand.']],
    ['Plus de doublon au mur', ['Une rencontre qui ne peut plus se faire (un de ses parents est à la corbeille) ne s’affiche plus ; les rencontres portent l’étiquette « Rencontre ».']],
  ] },
  { v: '0.50', quand: '2026-10-28', titre: 'Arrêter le son, et dire si on creuse', items: [
    ['■ Arrêter le son', ['Dès que l’app joue quelque chose, un bouton apparaît en bas de l’écran, partout. Un geste, tout se tait.']],
    ['Une prise reste là où tu es', ['Dans Jouer, quand tu arrêtes ● REC, la boucle s’arrête avec la prise, et la prise s’affiche tout de suite dans « Mes prises », juste en dessous (l’onglet s’appelait « Prises de voix » : rien à voir avec le menu Voix). Une ligne sous les onglets dit ce que fait chacun.']],
    ['« On la creuse? »', ['Réécouter ne veut pas dire vouloir creuser. Sur une idée, chacun répond « Oui, je veux la creuser » ou « Pas pour moi » (elle quitte alors ton mur ; si vous dites tous les deux non, elle va à la corbeille). « À creuser » ne compte dans notre plan que si vous voulez tous les deux. Une rencontre ne fait plus monter ses parents toute seule : c’est à vous de le dire.']],
  ] },
  { v: '0.49', quand: '2026-10-28', titre: 'Réécoutée, par qui', items: [
    ['« Je l’ai réécoutée »', ['Sur une idée brute ou à creuser, chacun coche quand il l’a vraiment réécoutée. Deux pastilles disent qui l’a fait. « À creuser » ne compte dans notre plan qu’une fois réécoutée par les deux.']],
    ['Une rencontre nourrit ses parents', ['Quand une rencontre donne quelque chose, ses deux idées de départ sont réécoutées (par toi) et montent d’une étape, jusqu’à « En chantier ». Fixer ou mettre dans le set reste une décision à deux.']],
    ['Des sons bruts', ['Tant que le mur a moins de quatre sons, chacun voit un prochain pas : lancer deux bouts bruts dans la semaine (clavier pour Frog, voix pour Zaza). Dix secondes suffisent.']],
  ] },
  { v: '0.48', quand: '2026-10-28', titre: 'Le métronome, et des rencontres qui mènent quelque part', items: [
    ['♩ Métronome pendant la prise', ['À côté de chaque bouton d’enregistrement (Jouer, Relais, séance, exercices) : un clic par temps dans tes écouteurs, une mesure de décompte avant de commencer. Le clic n’est pas enregistré.']],
    ['La rencontre se fait pour vrai', ['« Les faire se rencontrer » ouvre l’exercice sur place : le son tourne et ses mots s’affichent pour chanter dessus, ou on enchaîne deux sons, ou on tresse deux textes. Rien n’arrive au mur tant que rien n’en est né. « Pas pour nous » écarte une paire pour de bon.']],
    ['Moins de rencontres, de vraies raisons', ['Le ciel ne propose plus que les paires qui ont une raison de se croiser (un mot, une tonalité, un son et des mots de deux mains, une idée qui dort). Les bilans, les séances et les idées pour l’app restent hors du jeu.']],
    ['Une chanson montre ses idées', ['Dans Jouer → Nos chansons : les sons et les mots du mur rangés dans ce morceau, à écouter sur place, avec « Trouver ses accords » vers L’oreille. La grille de départ (Do, Lam, Fa, Sol) est annoncée comme telle tant qu’on ne l’a pas changée.']],
    ['Les étapes disent ce qu’elles sont', ['« À creuser » ne prétend plus qu’on a réécouté : c’est ce qu’il reste à faire, à deux.']],
  ] },
  { v: '0.47', quand: '2026-10-28', titre: 'La cathédrale, en nef', items: [
    ['Tout se lit d’un coup d’œil', ['Une rangée par voix (son instrument, ses frappes par tour, sa note dans chaque partie), une arche par partie (aussi large que sa durée), les liens en flèches et les pupitres en accolades, comme au labo. Pendant l’écoute, la lumière avance dans la nef et chaque voix pulse quand elle frappe. <a href="#/cathedrale">Ouvrir la cathédrale →</a>']],
    ['Toucher pour régler', ['Une voix : son nombre, son instrument, son octave, son pupitre (des voix réglées d’un seul geste), ses liens. Une arche : qui chante la mélodie, et son accord. Et le tour : la mesure, donc le tempo de toute l’œuvre.']],
    ['Pas besoin du studio', ['Une clé toute prête, ▶, et on écoute. Puis on façonne.']],
  ] },
  { v: '0.46', quand: '2026-10-28', titre: 'La relance douce, sur ton téléphone', items: [
    ['Une notification, pas un rappel', ['Si tu l’actives, une invitation arrive sur ton téléphone quand ton fil est calme depuis cinq jours : ce que l’autre t’a lancé, ou juste une idée. Jamais plus d’une fois par cinq jours, vers 18 h. Aucun numéro de téléphone. Dans <a href="#/nouvelles">Nos nouvelles</a> : « Activer sur ce téléphone », ou « Pas pour moi ».']],
    ['Sur iPhone', ['Ajoute d’abord l’app à l’écran d’accueil (dans Safari : Partager, puis « Sur l’écran d’accueil »), ouvre-la depuis son icône, puis active la relance.']],
  ] },
  { v: '0.45', quand: '2026-10-28', titre: 'La relance douce', items: [
    ['Quand le fil de l’autre pâlit', ['Après cinq jours calmes de son côté, tes prochains pas te proposent de lui lancer quelque chose de simple : un son de 10 secondes, un mot, une photo. Une invitation, pas un rappel ; et elle se tait dès que tu viens de lui lancer quelque chose. <a href="#/relais">Ouvrir le relais →</a>']],
  ] },
  { v: '0.44', quand: '2026-10-28', titre: 'La tresse, un miroir fidèle', items: [
    ['Des faits, pas des compliments', ['La tresse dit les choses telles qu’elles sont, avec les chiffres : qui lance, combien de fois, qui répond. Une rétroaction exacte aide ; un éloge gonflé nuit. <a href="#/elan">Ouvrir la tresse →</a>']],
    ['Un fil qui brille quand on chemine', ['Chaque fil s’allume les jours où sa personne crée, répond ou joue, et pâlit doucement quand c’est calme. Pas de score, pas de reproche : un miroir, pour se voir à deux.']],
    ['Ces jours-ci', ['Le dernier geste de chacun, tel quel.']],
  ] },
  { v: '0.43', quand: '2026-10-28', titre: 'Transposer, et un séquenceur qui ne gèle plus', items: [
    ['Transposer d’un demi-ton', ['Dans Jouer, à côté de la tonalité : − et +. Tous les accords suivent, les tiens compris. Guitare avec un capo à la 4e frette : +4. <a href="#/studio">Ouvrir Jouer →</a>']],
    ['Le séquenceur ne gèle plus', ['Après une veille ou un onglet laissé en arrière-plan, la musique reprend au présent au lieu de tout rattraper d’un coup (ce qui figeait la page). Même correctif pour le labo, la cathédrale et les exercices.']],
    ['Le clavier, d’emblée utile', ['L’accord qui joue et la tonique sont cochés dès l’ouverture.']],
    ['Le calendrier, plus juste', ['Le calendrier d’abord ; des cartes à peu près proportionnelles à leur durée, en avant-midi, après-midi et soirée ; chaque sorte a son « 0 / 1 » ; et « Proposer une plage » disparaît dès que tu as proposé ta moitié de notre rythme.']],
  ] },
  { v: '0.42', quand: '2026-10-27', titre: 'Le calendrier, plus simple', items: [
    ['Proposer une plage, en quelques touches', ['La sorte en cartes de couleur, le jour dans un petit calendrier du mois (avec les lunes et les plages déjà prévues), l’heure et la durée en pastilles, puis le résumé avant d’envoyer. <a href="#/calendrier">Ouvrir le calendrier →</a>']],
    ['Toucher une lune ouvre son rituel', ['Sur place : l’heure exacte, ce que ce temps du cycle nous demande, les outils pour le faire, et de quoi réserver une plage ce jour-là.']],
    ['Nos prochains pas, au complet', ['S’y ajoutent ce que l’autre t’a demandé et que tu n’as pas encore fait, la plage à proposer quand notre rythme de la semaine n’est pas couvert, l’objectif de la semaine à fixer et la semaine passée à évaluer.']],
  ] },
  { v: '0.41', quand: '2026-10-27', titre: 'La grande visite, en profondeur', items: [
    ['Le fil d’une idée', ['La grande visite suit maintenant le chemin d’une idée, en huit chapitres : l’attraper, se retrouver, la jouer, la chanter, l’écrire, la pousser au labo, mesurer le chemin, puis l’envers du décor. On peut sauter d’un chapitre à l’autre. <a href="#/coffre">Ouvrir le coffre →</a>']],
    ['Chaque section, pas seulement chaque onglet', ['Les disques du labo (en haut), l’accélération jusqu’à la note, les liens, l’onde ; la cathédrale de la rosace jusqu’au MIDI ; des boutons pour entendre pendant la visite. Les icônes aussi : la prise, le filet, le micro et chaque outil du menu ⋯.']],
    ['L’arbre se montre', ['La visite touche elle-même un fichier de l’arbre, ouvre sa fiche et descend jusqu’à « Ce qu’il contient ». Presque chaque élément de chaque fichier a désormais son explication concrète.']],
  ] },
  { v: '0.40', quand: '2026-10-27', titre: 'La grande visite', items: [
    ['Tout Diapason Labo, en un tour', ['Trente arrêts : chaque onglet, chaque sous-onglet, chaque icône, un projecteur à la fois, environ cinq minutes. Elle est dans <b>le coffre</b> (menu ⋯, en haut à droite) : « La grande visite : tous les onglets ». <a href="#/coffre">Ouvrir le coffre →</a>', 'À sa prochaine ouverture, Frog la reçoit d’office : l’app a tellement changé depuis sa dernière visite qu’elle remplace, exceptionnellement, cette liste des nouveautés. Il peut la finir plus tard ; elle l’attendra.']],
    ['Le calendrier, cases égales', ['Toutes les cases du calendrier ont la même superficie, en semaine comme en mois.']],
  ] },
  { v: '0.39', quand: '2026-10-27', titre: 'Notre calendrier sacré', items: [
    ['Le temps qu’on se donne pour créer', ['Sous Accueil, un nouvel onglet : <b>Calendrier</b>. L’un propose une plage (séance en présence, séance à distance, projet professionnel, jeux et amusement, ou un repère comme une démo), l’autre l’approuve : elle prend alors <b>nos deux couleurs</b>. On peut aussi proposer autre chose, ou retirer.', 'En haut, notre rythme de la semaine : au moins <b>deux séances en présence</b> et <b>une à distance</b>. Une plage approuvée s’ajoute à ton agenda (Google, Apple, Outlook) d’un clic.']],
    ['Nos rituels lunaires', ['Nouvelle lune (le passage), premier quartier (faire grandir), pleine lune (faire entendre), dernier quartier (laisser aller) : chacun au bon jour, <b>à l’heure exacte</b>, calculés comme les éphémérides (Meeus) et affichés à l’heure du Québec.']],
    ['Nos prochains pas', ['Fini les « tâches » : <b>Nos prochains pas</b>, dans le calendrier. Les deux listes côte à côte : ceux que l’app voit (et qui mènent au bon endroit), et ceux qu’on se donne, pour soi ou pour nous deux, <b>à cocher</b>.']],
    ['Plus clair', ['Nos objectifs : « La dernière séance » dit sa cible, sa date, et ce que chacun en a dit (atteinte, en partie, pas encore, ou pas évaluée).', 'Le plan qui s’ajuste ne compte plus les coups d’œil d’une minute comme des pratiques, ni deux fois un exercice fait pendant une séance.', 'Les mots du sommaire, en haut de chaque page, mènent maintenant presque tous quelque part.', 'Mon studio : « Mes meubles », en rangée au-dessus de la pièce, pour choisir un meuble même caché sous un appareil (le bureau sous l’ordi).']],
  ] },
  { v: '0.38', quand: '2026-10-27', titre: 'Ton studio, à ta main', items: [
    ['Retirer, vraiment', ['Tout appareil a maintenant son bouton « Retirer de mon studio », même ceux que l’ordinateur détecte tout seul. Il ne revient plus à la détection suivante ; « Ignorés » le remet si on change d’idée.']],
    ['Les micros virtuels restent dehors', ['Les vrais micros arrivent seuls, comme avant. Les micros virtuels (Teams, Zoom, logiciels de visio) n’entrent plus d’office : ils sont proposés, avec « + Dans mon studio » ou « Ignorer », et « ignorer tous les virtuels » les écarte d’un geste. Le micro intégré de l’ordi (celui du MacBook) est branché à l’ordi.']],
    ['La couleur des meubles', ['Touche un meuble : douze teintes (chêne, noyer, noir, rouge vin, bleu nuit, vert forêt, moutarde…) ou n’importe quelle couleur. Les coussins et les motifs suivent, un ton plus clair.']],
  ] },
  { v: '0.37', quand: '2026-10-27', titre: 'L’exercice seul, avec un clavier qui joue pour toi', items: [
    ['La séance solo parle à celle ou celui qui la fait', ['Seul, plus d’écho à deux ni de « regardez-vous » : la séance solo pioche dans ce qui se fait seul (pentatonique, gamme, corps et souffle, pré-entendre, économie de matériau, un fragment en trois variations). Et les consignes sont dites <b>à toi</b> : à la voix pour Zaza, au clavier pour Frog.']],
    ['L’exemple en boucle', ['Dans l’exercice, <b>▶ L’exemple en boucle</b> : le clavier de l’app joue la partie que Frog jouerait (la gamme, la pentatonique sur un bourdon, une phrase à pré-entendre…), au tempo de l’exercice, et ses touches s’allument. Touche une note du clavier pour l’entendre.']],
    ['M’enregistrer', ['<b>● M’enregistrer</b>, pendant que l’exemple joue : tu réécoutes tout de suite, et « Garder au mur » si ça vaut la peine de la faire entendre.']],
    ['Les crédits', ['En bas de chaque page : Diapason Labo est conçu par <b>Zaza</b> et par <b>Frog</b>.']],
  ] },
  { v: '0.36', quand: '2026-10-27', titre: 'Chaque page dit pourquoi', items: [
    ['Le pourquoi, partout', ['Treize pages de plus affichent, en bas, <b>pourquoi elles marchent</b> et d’où ça vient : Miroir (Welch, Howard et Rush, 1989), Empreinte (Titze, 1994), Gym vocal (Titze, 2006), le labo (Cowell, 1930 ; Toussaint, 2005), Jouer (Biasutti et Frezza, 2009), l’étape 1, nos courbes, les étincelles (Wallas, 1926), notre élan (Sawyer, 2003), la cathédrale (Stockhausen, 1957), le passage (Schön, 1983) et Notre projet (Locke et Latham, 2002).', 'Les outils pour ranger et se repérer (le studio, les nouvelles, le coffre, le lexique, la corbeille, l’arbre) n’en ont pas : ils ne prétendent rien.']],
    ['Plus lisible', ['Quelques textes dorés et l’orange de Zaza sont un brin plus foncés : tout le texte de l’app atteint maintenant le contraste recommandé pour être lu sans effort (4,5 : 1). Le lexique et la corbeille ont leur sommaire.']],
  ] },
  { v: '0.35', quand: '2026-10-26', titre: 'Rien ne se cache derrière l’accueil', items: [
    ['L’accueil a ses sous-onglets', ['Comme Jouer, Voix et Labo : <b>Aujourd’hui · Notre projet · Notre bilan · Nos lunes</b>. Ce qu’on ouvrait seulement depuis l’accueil (le projet, le passage de lune) a maintenant une place fixe, toujours au même endroit.']],
    ['L’arbre dans « ⋯ »', ['L’arbre de l’app (son architecture, ses versions) est aussi dans le menu ⋯, en haut à droite.']],
    ['Nos courbes', ['Dans Notre bilan, à côté de Séance, Semaine et Mois : « Nos courbes → ».']],
  ] },
  { v: '0.34', quand: '2026-10-26', titre: 'Le labo entier dans la cathédrale', items: [
    ['« Bâtir La cathédrale de ces disques » emporte tout', ['Plus seulement les nombres : les <b>groupes</b> du labo deviennent des <b>pupitres</b> de l’orchestre, chaque son trouve son équivalent (grosse caisse → timbales, caisse claire → pizzicati, charley → célesta, claps → harpe), avec les volumes, les sourdines, la respiration et <b>les liens</b>.']],
    ['Les pupitres', ['Sous chaque disque, « pupitre A, B ou C ». Un pupitre se règle d’un geste : son instrument, son volume, sourdine, solo, respirer.']],
    ['Les liens, gardés dans l’œuvre', ['Un disque à chacune de ses frappes, la respiration, l’oscillation, le hasard et le chaos agissent sur un disque ou tout un pupitre : volume, hauteur, timbre, gauche-droite. Ils sont écrits dans la partition : <b>ils restent dans le WAV et le MIDI</b>.', 'Ta voix au micro, le clavier et la molette agissent pendant l’écoute seulement (marqués « en direct seulement »).']],
    ['Jouer · Mon studio · L’oreille', ['Jouer a ses sous-onglets, comme Voix et Labo. Dans Mon studio, une bascule <b>Le mien / Celui de Frog</b> (ou de Zaza) : le studio de l’autre est à un geste, et s’il n’est pas encore partagé, la page le dit.']],
  ] },
  { v: '0.33', quand: '2026-10-26', titre: 'Nos objectifs, du plus loin au plus près', items: [
    ['Quatre paliers', ['Dans <b>Notre projet</b>, une échelle : <b>dans six mois</b> (notre cap, il ne bouge presque pas), <b>ce mois-ci</b> (le plan), <b>cette semaine</b> et <b>cette séance</b>. Plus le palier est petit, plus il se vérifie vite : c’est là qu’on peut s’autoévaluer et se donner de la rétroaction.']],
    ['L’objectif de la semaine', ['Sur l’accueil, dans la carte du mois : « Cette semaine, on vise… ». L’un de vous deux le fixe, les deux le voient. En fin de semaine, chacun dit <b>atteint</b>, <b>en partie</b> ou <b>pas encore</b>, ce qui a aidé ou bloqué, et un mot pour l’autre. Si tu n’as pas évalué la semaine passée, l’accueil te le redemande.', 'Le bilan (onglet « Notre semaine ») garde toutes les semaines : ce qu’on visait, ce qu’on en a dit.']],
    ['La cible de la séance, évaluée', ['En rangeant une séance, chacun dit si la cible est atteinte, en partie, ou pas encore. Ça apparaît dans les traces des séances.']],
    ['Notre cap n’est pas un ressenti', ['Votre phrase « On a réussi à se faire deux vraies bonnes chansons… » est maintenant affichée pour ce qu’elle est : <b>notre cap dans six mois</b>. « Ce qu’on veut que les gens ressentent » devient une case à part, encore à décider ensemble (Modifier, dans Notre vision).']],
    ['Le temps de faire entendre, à notre mesure', ['À la pleine lune, plus besoin d’une prise complète d’un morceau fini : <b>soixante secondes</b>, d’un bout à l’autre, suffisent. Un original, ou <b>un cover à notre sauce</b> (60 s de Stolen Dance, par exemple), qu’on fait écouter à une personne. Le bouton « 60 s d’un cover à notre sauce » prépare la séance. Pas prêts? La pleine lune revient dans un mois.']],
    ['Orange', ['La couleur de Zaza devient un <b>orange brûlé</b> (le mauve reste à Frog), partout dans l’app.']],
    ['Plus léger en haut', ['L’accueil commence par « Diapason Labo » (FLIP reste dans le logo de la barre). Le micro devient une icône : un point gris quand il est fermé, rouge qui bat avec ta voix quand il est ouvert. Le Mur a une nouvelle icône : des cartes épinglées, comme vos idées. Au survol d’Accueil, l’aperçu n’affiche plus un chiffre collé au nom.']],
  ] },
  { v: '0.32', quand: '2026-10-26', titre: 'Un accueil pour aujourd’hui, une page pour le projet', items: [
    ['L’accueil garde le quotidien', ['Il ne montre plus que ce qui sert aujourd’hui : les nouvelles de l’autre, par où commencer, le mois en cours avec la prochaine séance, et la lune où on est rendus. L’onglet s’appelle maintenant <b>Accueil</b>, partout.']],
    ['« Ce qu’on bâtit, à deux »', ['Une carte en bas de l’accueil ouvre <b>Notre projet</b> : le plan des six mois, nos intentions, notre vision, ce qui nous inspire, puis ce que nos traces disent de nous (l’élan, nos deux âmes, le bilan, les bravos) et nos deux studios.', 'Le studio de l’autre y a toujours sa place : tant qu’il n’est pas partagé, la case l’attend.']],
    ['L’arbre descend', ['L’arbre de l’app (son architecture, ses versions) reste accessible par un petit lien tout en bas de l’accueil.']],
  ] },
  { v: '0.31', quand: '2026-10-26', titre: 'La rosace, et une barre plus claire', items: [
    ['La rosace de votre cathédrale', ['En haut de la cathédrale, un grand vitrail gothique calculé à partir de votre clé de voûte : un anneau de vitraux par nombre (du centre vers le bord), autant de vitraux que le nombre en demande, aux couleurs de la lumière choisie pour chaque partie ; des ogives au bord, du verre soufflé serti de plomb, des meneaux de pierre. Chaque clé donne une rosace unique.', 'Pendant l’écoute, la lumière tourne et l’anneau de la partie qui joue s’embrase. « ⬇ La rosace » l’enregistre en image (pour une pochette, par exemple).']],
    ['Labo devient un onglet', ['Le labo a sa place dans la barre, comme Jouer et Voix. Dedans, deux sous-onglets : <b>Le labo</b> (les disques) et <b>La cathédrale</b>.']],
    ['Micro et Voix ne se confondent plus', ['<b>Voix</b> (l’onglet, une note de musique) regroupe les outils pour chanter. Le bouton <b>Micro</b> dit maintenant son état : « Micro fermé » ou « Micro ouvert ». Ouvert, l’app entend ta voix ; rien n’est enregistré.']],
    ['« ⋯ Plus »', ['Les outils occasionnels (le coffre, pourquoi ça marche, la contrainte surprise, le grand texte) sont rangés dans un menu « ⋯ ». La barre ne garde à la vue que ce qui sert tout le temps : le micro, Mon studio, le filet, le plein écran.']],
  ] },
  { v: '0.30', quand: '2026-10-26', titre: 'Plus de coches', items: [
    ['Les notes tenues ne cochent plus', ['Pour durer, une note tenue (cordes, chœur, cors, cuivres, bois) fait tourner le milieu de son échantillon en boucle. La jointure tombait mal : un petit « coche » à chaque tour, environ toutes les deux secondes. Elle est maintenant fondue, comme dans un vrai échantillonneur. Mesuré : la flûte passe d’un saut 24 fois plus fort que la normale à 4,5 ; les cuivres de 19 à 8 ; le chœur de 16 à 6.', 'La cathédrale entre aussi moins fort dans la sortie de l’app : à plein orchestre, le limiteur ne craque plus. Partout où l’orchestre joue (la cathédrale, son WAV, Jouer), c’est corrigé.']],
  ] },
  { v: '0.29', quand: '2026-10-26', titre: 'Des mots-clés qui mènent quelque part', items: [
    ['Cliquer pour y aller', ['Dans Ça sert à, Tu peux et Ça nourrit, un mot-clé souligné mène quelque part : à la partie de la page qu’il nomme (« les liens », « la lampe », « le beat »… elle s’illumine un instant), ou à la page qu’il nomme (« Jouer ↗ », « le mur ↗ »).', 'Les mots-clés sont en colonne, avec un petit rond, au lieu des petits traits.']],
  ] },
  { v: '0.28', quand: '2026-10-26', titre: 'En mots-clés', items: [
    ['Ça sert à, Tu peux, Ça nourrit', ['Sur chaque page, les trois cases du haut sont en <b>mots-clés</b>, alignés à gauche, sans retrait. La phrase complète reste au survol de chaque case.']],
    ['Diapason Labo, en grand', ['Sur l’accueil, <b>Diapason Labo</b> est maintenant le grand titre ; le logo FLIP, au-dessus, est plus discret.']],
  ] },
  { v: '0.27', quand: '2026-10-26', titre: 'Le grand ménage des bords', items: [
    ['Rien ne colle plus au bord', ['Les cartes des disques du labo : la rangée − 2 + M × débordait dans la marge ; « choisir » passe sous le cercle du disque, et chaque carte garde de l’air à droite, à toutes les largeurs d’écran.', 'L’Empreinte : la « zone commune » dépassait de l’écran (on pouvait glisser la page de côté). Corrigé.', 'Une vérification automatique passe maintenant sur toutes les pages, sur téléphone, tablette et ordinateur, à la recherche de ce qui déborde ou colle au bord.']],
    ['Un accueil plus direct', ['La phrase « Six mois. Deux musiciens… » et la ligne des rôles sont parties : l’accueil commence par le labo.']],
  ] },
  { v: '0.26', quand: '2026-10-26', titre: 'Dans chaque fichier', items: [
    ['L’arbre ouvre les fichiers', ['Touche un fichier dans l’arbre : sa fiche montre maintenant <b>ses dernières retouches</b> (la date, et ce que chacune a fait, en une phrase) et <b>ce qu’il contient</b>, grosso modo : ses grandes sections et ses fonctions. Ce qui a été ajouté à sa dernière retouche est marqué <b>nouveau</b>, en or. On voit enfin qu’un ajout est dans tel fichier, et que c’est tel truc.']],
    ['Le numéro de version, sous le logo', ['Sous « Diapason Labo », en haut à gauche : le numéro de la version que tu as à l’écran. Si ce n’est pas le dernier, recharge l’app.']],
  ] },
  { v: '0.25', quand: '2026-10-26', titre: 'Le labo se souvient', items: [
    ['Rien ne se perd', ['Le labo se souvient tout seul de ce que tu as fait (disques, groupes, liens, disque en avant, vitesse), même si tu actualises la page.', '<b>Mes réglages</b> : donne un nom, « Garder ce réglage », et il te suit sur tes appareils ; l’autre le voit aussi chez lui et peut le charger. Un toucher pour le recharger.']],
    ['● Enregistrer', ['À côté de Démarrer : enregistre exactement ce que tu entends (groupes, liens, lampe compris), puis le télécharge en WAV stéréo.']],
    ['L’arbre montre ce qui bouge', ['Le nombre de fichiers ne change que quand on en crée un. L’arbre dit maintenant aussi ce qui a bougé à la dernière mise à jour : combien de fichiers ont été retouchés (et lesquels), combien sont nés ce jour-là ; ils brillent dans le dessin.']],
    ['De l’air dans les cartes', ['Dans « Tes disques », le texte ne colle plus au bord droit des cartes.']],
    ['Des mots qui s’entendent', ['Les liens disent ce qu’on entend : « le chaos agit sur le timbre du groupe A : <b>plus sourd</b> ». Plus doux ou plus fort, plus grave ou plus aigu, plus sourd ou plus brillant, vers la gauche ou vers la droite (l’<b>espace gauche-droite</b>, entre tes deux haut-parleurs).', 'Les déclencheurs sont revenus à gauche du schéma, collés au bord ; le schéma prend toute la largeur.']],
  ] },
  { v: '0.24', quand: '2026-10-26', titre: 'Le schéma, en plus clair', items: [
    ['Les groupes se blottissent', ['Dans le schéma des liens, les disques d’un groupe sont <b>dans son anneau</b>. On vise l’anneau pour toucher tout le groupe, ou un disque à l’intérieur pour lui seul.']],
    ['Toucher pour mettre en avant', ['Dans le schéma, touche un disque sans tirer, même dans un anneau : il passe <b>en avant</b> dans la grande fenêtre du haut, où sa fréquence se règle. Un halo le marque dans le schéma.']],
    ['Les déclencheurs dans une barre', ['Les déclencheurs (respiration, oscillation, hasard, chaos, voix, clavier, molette) attendent dans une barre compacte, au-dessus du schéma. On en tire un vers sa cible ; seuls ceux qu’on utilise apparaissent dans le schéma. Toute la place va aux disques et aux groupes.']],
  ] },
  { v: '0.23', quand: '2026-10-26', titre: 'Déclencheurs et paramètres', items: [
    ['Faire un groupe, sans chercher', ['Chaque disque a sa case <b>« choisir »</b>, et une ligne dit quoi faire : coche deux disques ou plus, puis « Les grouper ».']],
    ['Les liens poussent plus que le volume', ['Un lien pousse maintenant <b>le volume</b>, <b>la hauteur</b> (jusqu’à deux demi-tons : vibrato, glissés), <b>le timbre</b> (plus sourd ou plus clair) ou <b>la place</b> (vers la gauche ou la droite). La phrase se lit d’elle-même : « le chaos pousse le timbre du groupe A vers le sourd ».']],
    ['D’autres déclencheurs', ['À gauche du schéma, ce que les compositeurs branchent le plus sur les synthés modulaires, et quelques-uns déjantés : la <b>respiration lente</b>, une <b>oscillation rapide</b> (six fois par seconde : vibrato, trémolo), le <b>hasard</b> (une nouvelle valeur à chaque battement), le <b>chaos</b> (une suite logistique : jamais deux fois pareil, pourtant pas du hasard), <b>ta voix au micro</b> (plus tu chantes fort, plus ça bouge), <b>le clavier MIDI</b> de Frog (chaque note, plus fort s’il frappe fort) et <b>sa molette de modulation</b>.', 'Dans le schéma, les disques s’appellent D1, D2… (leur nombre de bosses en petit dessous), comme dans les cartes.']],
  ] },
  { v: '0.22', quand: '2026-10-26', titre: 'Le schéma des liens', items: [
    ['Le disque en avant', ['En haut, à côté du cercle, la fréquence en gros n’est plus seulement celle du disque 1 : <b>En avant</b> (ou le nom d’un disque, dans sa carte) choisit celui qu’on veut voir et régler. Taper sa fréquence règle tout l’ensemble, les rapports restent.']],
    ['Ce qu’on voit dans la grande fenêtre', ['Les petits cercles numérotés en haut à droite du radar montrent ou cachent chaque disque dans la fenêtre. Caché, un disque joue toujours : on choisit seulement ce qu’on regarde.']],
    ['Le schéma des liens', ['Sous les groupes, un schéma : chaque disque, chaque groupe et la respiration sont des cercles ; chaque lien, une flèche (orange : fait baisser ; vert : fait monter ; plus épaisse : plus forte). <b>Tire d’un cercle vers un autre</b> pour créer un lien, touche une flèche pour la choisir. Les pointillés relient un groupe à ses disques. Quand ça joue lentement, les flèches battent au rythme de leur disque.', 'Dans la liste, touche « baisser » ou « monter » pour inverser un lien.']],
  ] },
  { v: '0.21', quand: '2026-10-26', titre: 'La lampe', items: [
    ['Une lampe sur la sortie', ['Dans le labo, la cathédrale et Jouer : le bouton <b>Lampe</b>. Tout ce que joue l’app passe alors par une lampe imitée, comme le tube d’un ampli : une saturation douce et asymétrique (surtout l’harmonique paire, l’octave : la chaleur), une compression naturelle quand on joue fort, et le <b>bruit de grenaille</b> : le souffle des électrons qui arrivent un par un, au hasard (Schottky, 1918), qui suit le signal.', 'Comme une vraie, elle <b>chauffe</b> : allumée, elle met une dizaine de secondes à trouver son son (son filament rougeoit). La <b>chauffe</b> règle son caractère, de tiède à saturée. Le WAV de la cathédrale garde la lampe.', 'Mesuré, pas promis : sur une note pure, la lampe tiède ajoute l’harmonique 2 à −16 dB et la 3 à −29 dB, le profil d’une triode. Éteinte, elle ne touche à rien.']],
    ['L’arbre, toujours frais', ['L’arbre et la généalogie restaient en mémoire dans le navigateur pendant une semaine : on voyait ceux d’hier. Ils sont maintenant relus à chaque visite.']],
  ] },
  { v: '0.20', quand: '2026-10-26', titre: 'Des groupes de disques', items: [
    ['Le labo, recomposé', ['Le cercle et les réglages côte à côte, à la même hauteur ; tes disques en cartes, sur toute la largeur. Plus rien de tassé à droite.', 'Chaque disque a son volume.']],
    ['Les groupes', ['Touche le cercle de plusieurs disques, puis « Les grouper » : ils bougent ensemble. Un groupe change d’un geste son <b>nombre</b> (−1, +1, ÷2, ×2 : les rapports entre eux restent), son <b>son</b>, son <b>volume</b> ; on le met en <b>sourdine</b>, en <b>solo</b>, ou on le fait <b>respirer</b> (son volume monte et descend sur quatre tours). Pour l’instant, jusqu’à trois groupes (A, B, C, chacun sa couleur) et six disques : il y en aura plus quand nous aurons bien testé.']],
    ['Les liens : qui influence qui', ['Dans le labo, sous les groupes : « <b>le disque 1, à chacune de ses frappes, fait baisser le volume du groupe A</b> ». C’est la pompe de la musique électronique : la grosse caisse fait de la place aux autres. Une source (un disque, ou la respiration lente), un sens (monter ou baisser), une cible (un disque ou un groupe), une force. On peut en faire autant qu’on veut.']],
    ['La cathédrale : d’autres réglages', ['« ＋ un réglage » sur chaque disque : la <b>hauteur</b> (une ou deux octaves), <b>gauche ↔ droite</b>, le <b>décalage</b> (un contretemps), l’<b>aération</b> (des frappes retirées, toujours les mêmes), la <b>durée des notes</b>, l’<b>accent</b> du premier coup. Le WAV les garde.', 'Les nombres sautent par-dessus ceux déjà pris : de 2, « + » passe à 4 si un autre disque a déjà 3. Et le volume ne dépasse plus de sa carte.']],
  ] },
  { v: '0.19', quand: '2026-10-26', titre: 'Les nouveautés arrivent', items: [
    ['Même quand l’app reste ouverte', ['Diapason Labo reste souvent ouvert (en plein écran, ou sur l’écran d’accueil du cellulaire) : il ne redémarrait pas, et la fenêtre des nouveautés ne s’ouvrait jamais. Maintenant, quand une nouvelle version est en ligne, un bandeau le dit : « Charger les nouveautés », et cette fenêtre s’ouvre.']],
    ['Revoir les mises à jour', ['Dans <b>Nos nouvelles</b>, un bouton rouvre les dernières mises à jour, quand on veut.', 'L’arbre suit aussi : sa liste de fichiers, son journal des versions et sa généalogie se mettent à jour à chaque mise en ligne.']],
  ] },
  { v: '0.18', quand: '2026-10-26', titre: 'Voir les accords', items: [
    ['Chaque accord, dessiné sur un clavier', ['Partout où l’on choisit un accord, on voit les touches à jouer : la fondamentale en braise, les autres notes en or, leur nom dessous. Ce sont les touches exactes qu’on entend en cliquant ▶. Dans la rangée du studio, dans la fenêtre d’un accord, dans tes propres accords, dans les chansons, dans L’oreille, dans « Mon instrument ».', 'Les notes sont bien orthographiées : Sol m7, c’est Sol – Si♭ – Ré – Fa (pas La♯).']],
    ['« Studio » devient « Jouer »', ['L’onglet du beat, des accords, des chansons et des prises s’appelle maintenant <b>Jouer</b>, comme Écrire juste à côté. « Mon studio », c’est la pièce et le matériel (la prise, en haut) : les deux ne se confondent plus.']],
    ['Chacun son studio', ['Zaza aussi peut recréer sa pièce et ses instruments ; chacun voit le studio de l’autre.']],
    ['Le clavier d’impro, plus clair', ['D’emblée, seulement <b>l’accord qui joue</b>. La pentatonique, le reste de la gamme, les couleurs jazz, les notes blues et la tonique se cochent au besoin, chacune dans une couleur franche, bien distincte (lisible aussi pour les daltoniens). Une touche qui répond à plusieurs demandes porte toutes leurs couleurs, en bandes côte à côte.', 'Le point sur une touche, c’est la <b>tonique</b> : la note « maison » où l’on revient pour conclure. Il a maintenant sa place dans la légende.']],
    ['La barre du haut, rangée', ['Les outils sont regroupés par famille : capter (micro, mon studio, filet), les lieux à part (labo, coffre), les coups de pouce (pourquoi ça marche, défi), l’affichage. Au survol, chaque icône dit tout de suite ce qu’elle fait. Sur une tablette ou un petit portable, rien ne déborde.']],
  ] },
  { v: '0.17', quand: '2026-10-26', titre: 'Mon studio', items: [
    ['Ton studio, tel qu’il est vraiment', ['Mon matériel devient <b>Mon studio</b> : ta pièce vue d’en haut, avec son plancher, la couleur des murs, tes meubles (bureau, tapis, canapé, bac à vinyles, panneaux acoustiques, plantes…) et tes appareils à leur place, à leur couleur, à leur taille, tournés comme chez toi. Les câbles vont jusqu’à l’ordinateur, ou jusqu’à la table où ils sont branchés.', 'Touche un appareil pour sa fiche ; glisse-le pour le placer. Une photo de toute la pièce peut servir de <b>calque</b> : on pose tout par-dessus, à la vraie place.']],
    ['Les photos de tes instruments', ['Dans la fiche de chaque appareil : <b>sa photo</b> (prise au cellulaire), sa marque, son modèle. La couleur sur le plan suit la photo, et la vraie photo peut remplacer le dessin. Tout est gardé dans votre espace : les photos prises au cellulaire apparaissent aussi sur l’ordinateur.', 'Une nouvelle tâche pour Frog : photographier son studio, appareil par appareil, puis toute la pièce.']],
    ['Le studio se voit', ['Sur l’accueil, une carte <b>Ton studio</b>. Et si le studio est partagé, l’autre le voit chez lui : la pièce, les appareils, leurs photos.']],
    ['Les listes', ['Le studio de Frog part d’un tapis rouge vin. Les puces ne sont plus en retrait : le texte s’aligne sur son titre, avec une courte marque dans la marge.']],
  ] },
  { v: '0.16', quand: '2026-10-26', titre: 'La cathédrale de ton jeu', items: [
    ['Une cathédrale bâtie sur ce que tu joues', ['Tends le filet, improvise une minute, puis, dans la cathédrale, touche « ◎ La cathédrale de mon jeu » (ou, dans la fenêtre du filet, « La cathédrale de ce bout »). L’app relève les accords que tu as tenus : combien de temps, combien de fois, dans quel ordre. La pédale de sustain compte.', 'L’accord qui revient le plus devient la clé de voûte. Chaque partie se pose sur un des accords qui reviennent, dans l’ordre où tu les as joués (Do, puis Lam, puis Fa…), en intonation juste ; la coda revient à l’accord principal. Avec un clavier MIDI, l’app lit tes notes exactes ; avec un micro ou une carte son, elle reconnaît les accords à l’oreille, un peu moins finement.']],
    ['La prise, en haut', ['Un bouton en forme de prise, à côté du filet, ouvre <b>Mon matériel</b> de partout : brancher un clavier, une carte son, un micro, et cocher ce qui est actif. Un petit chiffre vert dit combien d’appareils sont branchés et actifs.']],
  ] },
  { v: '0.15', quand: '2026-10-26', titre: 'Les disques et ce qu’on branche', items: [
    ['La cathédrale se règle avec des disques', ['Comme au labo : <b>un disque par nombre</b> de la clé de voûte. Pour chacun, on choisit son instrument (cordes, cor, harpe, célesta…), son volume, on le met en sourdine (M) ou on l’enlève (×). « + Un disque » ajoute une voix. Les disques tournent pendant que la cathédrale joue : chacun à sa vitesse, celle de son nombre.']],
    ['Ce que Frog branche', ['Un clavier MIDI, un contrôleur, une carte son avec un micro : « ● Écouter mon matériel », puis <b>tiens un accord</b>. La cathédrale le traduit en rapports justes (Do Mi Sol → 4:5:6) et propose d’en faire la clé de voûte. « Suivre mon jeu » l’applique au fil de ce que tu joues.', '<b>Jouer aussi sur</b> : la cathédrale peut envoyer ses notes à un appareil MIDI branché (synthé, logiciel de musique), chaque voix sur son canal. Les hauteurs y sont arrondies au demi-ton le plus proche : l’intonation juste reste dans le son de l’app.']],
    ['Le labo respire', ['Sur grand écran, les cercles et les réglages ne sont plus tassés à droite : les pistes s’étalent en grille à côté du radar, les réglages ont la place de respirer.']],
  ] },
  { v: '0.14', quand: '2026-10-26', titre: 'Le passage', items: [
    ['Le passage de la nouvelle lune', ['Un rituel à deux pour fermer un cycle avant d’en ouvrir un autre, en quatre temps : <b>relire</b> ce qu’on avait semé (et y laisser un mot), regarder <b>ce que le cycle a donné</b> (nos idées, nos échanges), choisir chacun <b>l’idée qu’on emporte</b>, puis <b>semer la lune qui vient</b>.', 'Il s’ouvre la dernière semaine du cycle, quand la lune décroît, et les premiers jours après la nouvelle lune (un bouton apparaît dans Notre cycle). Les lunes passées restent : la mémoire du duo, lune après lune.']],
    ['À faire pour toi', ['La pastille de Plan compte aussi <b>ce qui t’attend</b> : dire pourquoi tes inspirations t’inspirent, répondre à ce que l’autre t’a lancé, semer ou relire ton intention, faire le passage. Tout est en tête de Nos nouvelles et sur l’accueil, avec un lien direct ; chaque tâche s’efface d’elle-même quand c’est fait.']],
    ['Plus clair', ['Chaque temps de la lune dit sa période en mots simples (« la dernière semaine, quand la lune décroît »).', 'Relais : « Un fichier audio (mémo, son de l’ordi…) » au lieu de « Un mémo du téléphone ».']],
  ] },
  { v: '0.13', quand: '2026-10-26', titre: 'Notre cycle', items: [
    ['La lune devient notre horloge', ['Sur l’accueil, <b>Notre cycle</b> : la lune dans sa vraie phase, entourée de ses quatre temps, qui sont nos quatre gestes. <b>Semer</b> (les jours de la nouvelle lune) = créer ; <b>faire grandir</b> (les deux semaines où elle grossit) = façonner ; <b>faire entendre</b> (les jours de la pleine lune) = produire ; <b>laisser aller</b> (la dernière semaine, quand elle décroît) = trier et relire. Six lunes ≈ nos six mois : chaque cycle est un tour complet du processus.', 'Pour chaque temps : ce qu’il appelle, jusqu’à quand, et ses outils (le relais, nos chansons, les prises, le mur…). Et ce que le cycle a déjà donné : idées semées, idées qui ont grandi, prises entendues.']],
    ['Nos intentions, semées puis relues', ['Chacun <b>sème</b> son intention du cycle, à la nouvelle lune (ou en cours de route). <b>La dernière semaine du cycle</b>, quand la lune décroît, on la <b>relit</b> : a-t-elle été tenue, transformée, ou lâchée sans regret ?']],
    ['Ce qu’on se demande, au rythme de la lune', ['Dans le relais, « Ton intention » devient <b>« Ce que tu demandes à… »</b> (ce n’est pas la même chose que l’intention du cycle). La lune suggère quelques demandes (☾) : créer à la nouvelle lune, développer quand elle grossit, écouter à la pleine lune, trier quand elle décroît.']],
  ] },
  { v: '0.12', quand: '2026-10-26', titre: 'La grille, et le plein écran', items: [
    ['L’oreille écrit la grille', ['Après l’écoute, <b>la grille par mesures</b>, comme une feuille d’accords de musicien : 4 temps par mesure, « % » quand une mesure se répète, et la boucle repérée (‖: Rém | Sol7 | Do | % :‖ ×3). Le tempo de la grille se recale tout seul sur les changements d’accords.', 'Touche une mesure pour l’entendre. <b>Copier la grille</b> ou <b>⬇ la grille en texte</b>. Marche aussi sur un bout pris dans le filet.']],
    ['Nos chansons s’exportent', ['Studio → Nos chansons : <b>⬇ La partition (MIDI)</b>, accords au piano et basse, au tempo du studio (les mesures tombent juste dans ton logiciel), et <b>⬇ La grille (texte)</b>, partie par partie.']],
    ['Le vrai plein écran', ['Un nouveau bouton en haut (les quatre coins) : la barre du navigateur disparaît. Le bouton « Aa » à côté, c’est le grand texte pour jouer loin de l’écran.', 'Sur téléphone : ajoute FLIP à l’écran d’accueil (Partager → Sur l’écran d’accueil) ; il s’ouvre comme une app, sans barre, avec la flamme comme icône.']],
    ['Plus direct', ['Dans Nos nouvelles, chaque élément mène droit à lui : la fiche de l’idée s’ouvre au mur, la page du journal brille.', 'Notre vision devient un manifeste : la phrase qu’on veut faire ressentir en grand, nos tonalités sur un clavier, nos instruments côte à côte, nos références et leur pourquoi.', 'Une tâche pour chacun dans « Par où commencer » : <b>dire pourquoi nos inspirations nous inspirent</b>.']],
  ] },
  { v: '0.11', quand: '2026-10-26', titre: 'La cathédrale', items: [
    ['Quelques nombres, tout un orchestre', ['Labo → <b>La cathédrale</b>. Une clé de voûte (4 : 5 : 6 : 7, ou les disques que tu as fait tourner) est jouée à trois vitesses en même temps : très lente, elle donne <b>la forme</b> (des parties de durées 4, 5, 6, 7) ; moyenne, <b>le rythme</b> (4 contre 5 contre 6 contre 7, aux timbales, pizzicati, harpe, célesta) ; rapide, <b>l’harmonie</b> (le même rapport entre les fréquences, en intonation juste, ce que le piano ne peut pas jouer).', 'Le labo bâtit la cathédrale ; vous décidez <b>où mettre la lumière</b> : la famille qui chante chaque partie (cordes, bois, cuivres, chœur, harpe, célesta, ou presque rien), et un curseur du tout-rythme au tout-harmonie.', 'Puis : ▶ écouter, <b>⬇ WAV</b>, <b>⬇ MIDI</b> (une famille par piste, à reprendre dans ton logiciel), ou garder au mur.']],
    ['Un orchestre dans l’app', ['Onze nouvelles familles de sons enregistrés (FluidR3, licence MIT) : cordes, pizzicati, harpe, cor, cuivres, flûte, clarinette, hautbois, chœur, timbales, célesta. À entendre dans l’arbre.']],
    ['La tresse nourrit', ['Sur le plan, ce que l’autre t’a lancé et qui attend ta réponse devient <b>la prochaine chose à faire</b>. Et Nos deux âmes tire une piste de ce qui circule le plus entre vous.']],
    ['Plus clair', ['La pastille sur Plan mène droit à Nos nouvelles, et l’accueil les montre tout en haut.', '« Sur cette page » est maintenant une liste en colonne, dans le mandat ; plus bas, un petit bouton la rouvre. Les cases du mandat sont plus compactes.']],
  ] },
  { v: '0.10', quand: '2026-10-26', titre: 'Notre élan', items: [
    ['La tresse', ['Une nouvelle page, <b>Notre élan</b> (sur l’accueil, et depuis Nos nouvelles) : nos deux fils dans le temps, braise et mûre. Chaque création est un nœud sur son fil ; chaque réponse, un lien d’or d’un fil à l’autre.', 'Plus on échange un jour, plus les fils se rapprochent ; pendant une séance à deux, ils se croisent : plus vous jouez ensemble, plus ils se tressent. Les jours calmes, ils respirent.', 'Touche un nœud ou un lien : il raconte (« Frog a mis de la musique sur « Arcane majeur » de Zaza, le lendemain »). Et la page dit en mots qui lance, qui répond, en combien de temps, ce qui circule le plus et ce qui attend, sans hâte. Pas de score.']],
  ] },
  { v: '0.9', quand: '2026-10-26', titre: 'Tout ce que je t’envoie, au même endroit', items: [
    ['Nos nouvelles', ['Une pastille sur <b>Plan</b> compte ce que l’autre a ajouté et que tu n’as pas encore vu. L’accueil mène à <b>Nos nouvelles</b> : tout, jour par jour, avec deux cases. <b>Vu</b>, et <b>J’ai fait ça</b> quand on demandait quelque chose.', 'De l’autre côté, on voit ce que l’autre a vu et fait de nos envois. Même chose dans le relais, sous chaque envoi.']],
    ['Le relais en mots', ['Une carte de mots (une arcane, des paroles) se répond enfin : <b>● De la musique sur ces mots</b> (les mots restent sous tes yeux pendant que tu joues), <b>✎ Répondre en mots</b>, ou <b>Placer ces mots sur une pièce</b>.']],
    ['Le mur, épuré', ['Un champ, et cinq gestes en icônes : mémo vocal, fichier audio, image, bravo, bilan. Les filtres et le projet se cachent sous <b>Filtrer</b> ; les réglages, l’invitation et le lexique sous ⚙.', '<b>Créer un morceau</b>, même quand il n’y en a aucun : vue Morceaux → « Un nouveau morceau ». Il naît avec un couplet et un refrain au studio, et chaque idée du mur peut le rejoindre. Un morceau du mur et une chanson du studio, c’est maintenant la même chose.']],
    ['Nos couleurs', ['<b>Braise</b> pour Zaza (le feu de FLIP, la pointe de la flèche), <b>mûre</b> pour Frog (la nuit du studio). Lisibles, et distinctes même pour un daltonien.']],
    ['Plus stable', ['Séance, étape 4 : la page ne saute plus à chaque choix de grille, et les cartes ne débordent plus au téléphone.', 'Le filet a un vrai bouton <b>⏻ Arrêter le filet</b>.']],
  ] },
  { v: '0.8', quand: '2026-10-26', titre: 'Les mots justes', items: [
    ['Le mot ouvert', ['Partout où l’on écrit (journal, paroles, Placer, relais…), <b>double-clique un mot</b> : ses syllabes, ses <b>rimes classées</b> de la plus riche à la plus simple (avec le nombre de syllabes de chacune, et un filtre « même nombre de syllabes »), et ses <b>synonymes par sens</b>, des plus courants aux plus rares.', 'Touche un synonyme : il remplace le mot (Ctrl+Z pour revenir). Touche une rime : elle est copiée, prête à finir une ligne.', 'Les synonymes viennent maintenant du dictionnaire libre de LibreOffice (myThes, 36 000 mots), <b>gardé dans l’app</b> : ils marchent même sans Internet.']],
    ['Nos inspirations, précisément', ['Étape 1 → Mes styles : pour chaque artiste ou morceau, <b>ce que tu aimes dedans</b> (la rythmique, la voix, le texte, le son, l’ambiance…), une précision en mots, et <b>le moment exact</b> (« à 2:14 ») : le lien YouTube s’ouvre pile là. Jusqu’à six inspirations.', 'Le portrait dit <b>ce qu’on cherche tous les deux</b> dans une chanson, et Nos deux âmes en tire des pistes pour commencer (« Le groove d’abord », « La voix devant »…).']],
  ] },
  { v: '0.7', quand: '2026-10-26', titre: 'Rien de ce que tu joues ne se perd', items: [
    ['Le filet', ['Un nouveau bouton en haut, à côté de l’ampoule : <b>le filet</b>. Tendu, il garde toujours la <b>dernière minute</b> (ou 3, ou 5, au choix dans Mon matériel) de ce qui joue : le son de l’app, tes entrées audio, les notes de tes claviers MIDI.', 'Un beau moment vient de passer ? Touche le filet : la minute se fige. Chaque source a sa ligne, les notes MIDI aussi. <b>Glisse pour choisir le bout</b> (le silence avant et après est déjà coupé), coche les sources à mélanger, écoute.', 'Puis : <b>Garder au mur</b>, <b>L’oreille</b> (elle trouve les accords du bout), <b>⬇ WAV</b> pour le son, <b>⬇ MIDI</b> pour les notes, à ouvrir dans ton logiciel.', 'Rien ne quitte l’ordinateur tant que tu ne gardes pas le bout. Le filet se retend tout seul à ta prochaine visite. L’<b>anneau d’or</b> autour du bouton se remplit : plein, le filet a toute sa durée ; avant, il affiche depuis combien de temps il écoute.']],
    ['Mon matériel', ['Studio → <b>Mon matériel et le filet</b> : ton studio redessiné, vu d’en haut. <b>Détecter mon matériel</b> trouve tes entrées audio et tes claviers MIDI ; la Xone:4D, le SV-1 ou ce qui n’est pas branché à l’ordi s’ajoutent à la main, « branchés à » l’appareil qui les reçoit.', 'Une <b>case par appareil</b> : actif ou pas aujourd’hui. Les câbles s’allument, les témoins clignotent quand les notes passent, les niveaux bougent quand le son entre.', 'Glisse les appareils pour les placer comme dans ta pièce : l’app s’en souvient. Un clavier MIDI muet peut <b>sonner au piano</b> d’un clic.']],
  ] },
  { v: '0.6', quand: '2026-10-26', titre: 'Plus lisible, plus à toi', items: [
    ['Le studio t’écoute mieux', ['<b>Touche un accord</b> de la grille pour le changer sur place : sa note, sa couleur, sa durée. ▶ pour l’entendre, + pour en ajouter un après.', 'Le clavier : <b>coche ce que tu veux voir</b> (l’accord qui joue, la pentatonique, la gamme, les couleurs jazz, les notes blues). La légende montre chaque couleur sur une touche blanche <i>et</i> sur une touche noire : le rose foncé, c’est la pentatonique posée sur une noire.', 'Quand tu changes la <b>tonalité</b>, le clavier allume la note maison et son accord, et te le fait entendre. Un point d’or marque la tonique.']],
    ['Moins de défilement', ['En haut de chaque page, trois cases courtes : <b>Ça sert à · Tu peux · Ça nourrit</b>, en points, avec une petite image. Repliables d’un clic.', '<b>Sur cette page</b> reste collé en haut : un clic et tu sautes à la section.', 'Le menu ✚ Plus du mur ne passe plus derrière les autres éléments.']],
    ['L’arbre se lit au doigt', ['<b>Touche un point</b> de l’arbre : sa fiche s’ouvre (ce que fait le fichier dans ses propres mots, d’où il vient, quand il est né et a été retouché). Les sons s’écoutent de là.', 'Dans la généalogie, chaque point ouvre l’étape : ce qu’elle a fait, combien de fichiers et de lignes. ← → pour remonter le fil.']],
  ] },
  { v: '0.5', quand: '2026-10-25', titre: 'Tout ça, pour toi', items: [
  ['Tes accords à toi', ['Studio → <b>✎ Mes propres accords</b> : choisis chaque accord, sa couleur (maj7, sus2, m9…) et sa durée (1 temps à 2 mesures). Tout change en direct, pendant que ça joue.', '<b>Taper le tempo</b> : tape le bouton au rythme, le labo trouve les BPM.', 'Studio → <b>Nos chansons</b> : monte une toune entière, avec intro, couplet, refrain et pont, chacun avec ses accords, dans l’ordre que tu veux (Couplet 2 = le même couplet). ▶ Toute la chanson.', 'Le clavier en couleurs, avec sa légende : l’accord qui joue (sûr à 100 %), la pentatonique, le reste de la gamme, les couleurs jazz et les notes blues.']],
  ['L’oreille trouve tes accords', ['Enregistre un bout de ton clavier au micro, ou dépose un fichier : L’oreille te donne la suite d’accords, temps par temps. Un bouton l’envoie au studio pour improviser dessus.', 'Branché en MIDI, Studio → Mon instrument les lit en direct, encore plus juste.', 'Sur une pièce, elle dit maintenant <b>ce qui brille déjà</b> et <b>ce qui est à retravailler</b> (l’énergie qui retombe, une partie sans relief).', 'Sur une voix seule : les meilleures notes et celles à travailler, gardées dans le profil.']],
  ['Plus clair, partout', ['Les mots de musique sont soulignés en pointillé : passe dessus (ou touche-les) pour une explication simple. Les onglets du menu ont aussi leur aperçu.', 'L’accueil commence par <b>Par où commencer</b> : trois gestes, dans l’ordre.', '<b>Créer → Façonner → Produire</b> : on voit où en est notre musique, et quels outils servent à quel moment.', 'Séance : les grilles ont des noms clairs (« Vamp : deux accords en boucle »…), notre grille du studio y est proposée, et chaque exercice a son <b>Concrètement</b>, souvent avec un exemple à entendre.']],
  ['Rien ne se perd', ['Les prises du studio se gardent au mur d’un clic : l’autre les entend, et elles comptent dans le plan.', 'Écrire → <b>Nos idées pour le labo</b> : note ce que tu voudrais changer ou ajouter dans l’app.', 'Les essais d’hier sont effacés ; nos deux portraits sont gardés.']],
  ['Tu m’as demandé d’où venaient les sons', ['<b>L’arbre de l’architecte</b> (lien sur l’accueil) : toute la structure de Diapason Labo, dossiers et fichiers, en un grand arbre. Et en dessous, d’où vient chaque son : la batterie est fabriquée en direct, le piano est enregistré, ta musique est la tienne. ▶ pour entendre chaque son.', 'Et tu peux <b>remplacer chaque son de batterie par le tien</b> : ● Mon son (tu frappes, le labo garde le coup) ou un fichier. Il joue partout, pour nous deux : Studio → Beat → Nos sons de batterie.']],
  ['Pour nous deux', ['<b>Nos deux âmes</b> : l’arc et le triskel, ce que nos deux étapes 1 donnent ensemble, nos frottements féconds, et huit pistes hors sentier tirées de nos propres mots.', '<b>Placer mes paroles</b> : sur Projet 1 ou Joy Walk, où poser les accents, combien de syllabes, quelle note chanter.']],
] },
];
const cle = (v) => `diapason:maj:version ${v}:${espace.id}`;
// La fenêtre de mise à jour, une seule fois par personne ; la grande visite la remplace quand l’app a beaucoup changé.
export const revoirNouveautes = () => majListe({ revoir: true });
export function majAvecAmour({ revoir = false } = {}) {
  if (!espace.connected || !espace.me) return;
  // Quand l'app a beaucoup changé depuis la dernière visite de Frog : la grande visite remplace, cette fois, la liste.
  // Le tour éclair (60 s) remplace, une fois, la liste des nouveautés et la longue visite : on voit tout, sans lire.
  if (!revoir) { import('./tour-eclair.js').then((t) => { if (!t.tourEclairVu()) t.lancerTourEclair({ onFin: () => VERSIONS.forEach((x) => { try { localStorage.setItem(cle(x.v), '1'); } catch { /* */ } }) }); else majListe(); }); return; }
  majListe({ revoir });
}
// La liste des versions que je n’ai pas encore vues.
function majListe({ revoir = false } = {}) {
  const mem = espace.meta.members || MEMBERS; const frog = espace.me === mem[1];
  if (frog && !revoir && !espace.meta.tour?.[espace.me]) return; // la première fois, c'est la visite qui accueille
  let neuves;
  if (revoir) neuves = VERSIONS.slice(0, 4);
  else try { neuves = VERSIONS.filter((x) => !localStorage.getItem(cle(x.v))); } catch { return; }
  if (!neuves.length) return;
  const z = mem[0]; const [une, ...avant] = neuves;
  const liste = (x) => `<div class="maj-liste">${x.items.map(([t, l]) => `<section><h3>${t}</h3><ul>${l.map((y) => `<li>${y}</li>`).join('')}</ul></section>`).join('')}</div>`;
  const box = document.createElement('div'); box.className = 'maj'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', `Nouveautés de la version ${une.v}`);
  box.innerHTML = `<div class="maj-carte">
    <p class="maj-v">Diapason Labo · version ${une.v}</p>
    <h2>${une.titre}.</h2>
    ${frog ? `<p class="maj-pourquoi">Chacune de ces mises à jour a été faite dans un seul but : te rendre heureux, créatif… et séduit par moi. <span>— ${esc(z)}</span></p>`
    : `<p class="maj-pourquoi">Le résumé de ce qui a changé. ${esc(mem[1])} verra cette même liste une fois, à sa prochaine ouverture, avec ton mot : « te rendre heureux, créatif… et séduit par moi ».</p>`}
    ${liste(une)}
    ${avant.map((x) => `<details class="maj-avant"><summary>Et avant, la version ${x.v} : ${x.titre.toLowerCase()}</summary>${liste(x)}</details>`).join('')}
    <div class="maj-row"><a class="btn" href="#/arbre" data-maj="ok">Voir l’arbre</a><button class="btn primary" data-maj="ok">Allons-y</button></div>
  </div>`;
  document.body.appendChild(box);
  box.addEventListener('click', (e) => { if (e.target.closest('[data-maj]') || e.target === box) { try { neuves.forEach((x) => localStorage.setItem(cle(x.v), '1')); } catch { /* tant pis, elle reviendra */ } box.remove(); } });
}

// L'app reste souvent ouverte (plein écran, écran d'accueil du cellulaire) : elle ne redémarre pas, et ne verrait jamais
// la nouvelle version. On regarde donc, quand on revient sur l'app et tous les quarts d'heure, si une version plus
// récente est en ligne ; si oui, un bandeau propose de la charger (la fenêtre des nouveautés s'ouvre alors).
let bandeau = null;
// Va voir si une nouvelle version est en ligne, et propose de recharger.
async function verifierVersion() {
  if (bandeau || document.visibilityState !== 'visible') return;
  try {
    const t = await (await fetch(`js/nouveautes.js?v=${Date.now()}`, { cache: 'no-store' })).text();
    const v = (t.match(/v: '([\d.]+)'/) || [])[1];
    if (!v || v === VERSIONS[0].v) return;
    bandeau = document.createElement('div'); bandeau.className = 'maj-bandeau'; bandeau.setAttribute('role', 'status');
    bandeau.innerHTML = `<span>La version <b>${esc(v)}</b> de Diapason Labo est prête.</span><button class="btn small primary" type="button">Charger les nouveautés</button>`;
    bandeau.querySelector('button').addEventListener('click', () => location.reload());
    document.body.appendChild(bandeau);
  } catch { /* hors ligne : on regardera plus tard */ }
}
// Vérifie les versions au retour sur l’onglet et toutes les quinze minutes.
export function guetterVersions() {
  document.addEventListener('visibilitychange', verifierVersion);
  addEventListener('focus', verifierVersion);
  setInterval(verifierVersion, 15 * 60 * 1000);
}
