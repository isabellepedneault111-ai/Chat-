// Quel navigateur ouvre l'app (Edge, Firefox, Chrome, Safari, Opera…), pour donner les bonnes consignes : où cliquer
// pour garder un téléchargement, autoriser l'accès à l'ordinateur ou au MIDI. Chacun a ses mots et ses menus.
const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
export const nav = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'ce navigateur';
export const windows = /Windows/.test(ua);
export const midiOk = typeof navigator !== 'undefined' && !!navigator.requestMIDIAccess;

// Garder le lanceur du pont quand le navigateur le trouve suspect (un fichier .bat).
export const garderTelechargement = {
  Edge: 'Edge peut dire « n’est pas couramment téléchargé » : passe la souris sur le téléchargement, clique « … », puis <b>Conserver</b> (et encore <b>Conserver quand même</b>).',
  Firefox: 'Si Firefox le bloque : clique la flèche des téléchargements (en haut à droite), puis <b>Autoriser le téléchargement</b>.',
  Chrome: 'Si Chrome dit « ce fichier peut être dangereux » : <b>Conserver</b>.',
  Opera: 'Si Opera le bloque : ouvre les téléchargements et choisis <b>Conserver</b>.',
}[nav] || 'Si le navigateur hésite à garder le fichier, choisis <b>Conserver</b>.';

// Autoriser Diapason à parler au pont (une connexion vers cet ordinateur).
export const autoriserPont = {
  Edge: 'Edge peut demander d’autoriser l’accès aux <b>appareils du réseau local</b> : <b>Autoriser</b>. S’il ne demande rien et ne trouve pas le pont : clique l’icône à gauche de l’adresse de Diapason, puis <b>Autorisations pour ce site</b>, et mets <b>Accès au réseau local</b> sur Autoriser. Recharge la page.',
  Chrome: 'Chrome peut demander d’autoriser l’accès aux <b>appareils du réseau local</b> : <b>Autoriser</b>. Sinon : icône à gauche de l’adresse, <b>Paramètres du site</b>, <b>Accès au réseau local</b> sur Autoriser, puis recharge.',
  Firefox: 'Firefox parle au pont sans rien demander.',
  Opera: 'Opera peut demander d’autoriser l’accès au réseau local : <b>Autoriser</b>.',
  Safari: 'Safari parle au pont sans rien demander.',
}[nav] || '';

// Le MIDI (claviers, contrôleurs, la Xone) : ce qu'il faut accepter, ou pourquoi ça ne marche pas ici.
export const aideMidi = !midiOk
  ? `${nav} ne lit pas le MIDI. Ouvre Diapason dans Microsoft Edge ou Firefox sur l’ordinateur branché au matériel.`
  : nav === 'Firefox' ? 'Firefox demande, la première fois, d’installer un petit « module de permission » pour le MIDI de ce site : accepte (c’est normal, il ne sert qu’à ça).'
  : `${nav} demande une fois l’accès au MIDI : accepte.`;
