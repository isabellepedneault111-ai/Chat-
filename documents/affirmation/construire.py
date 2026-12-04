# Assemble Mon-style-d-affirmation.html (fichier autonome) et index.html pour le site
import base64, json, pathlib
ici = pathlib.Path(__file__).parent
SITUATIONS = [
 {"q": "À ton plateau de travail, un collègue te laisse encore tout le ménage.",
  "E": "Je ne dis rien et je fais le ménage seul·e, encore une fois.",
  "A": "Je lui lance : « T'es vraiment paresseux! »",
  "I": "J'en parle à tout le monde à la pause, sauf à lui.",
  "S": "Je lui dis calmement : « J'aimerais qu'on se partage le ménage. Tu prends les tables ou le plancher? »"},
 {"q": "Au restaurant, on t'apporte le mauvais plat.",
  "E": "Je le mange quand même, pour ne pas déranger.",
  "A": "Je hausse le ton devant tout le monde : « C'est pas ça que j'ai commandé! »",
  "I": "Je ne dis rien, mais j'écris un commentaire méchant sur Internet en rentrant.",
  "S": "« Excusez-moi, j'avais commandé autre chose. Est-ce possible de le changer? »"},
 {"q": "Un ami te demande encore de lui prêter ton cellulaire, et tu n'es pas à l'aise.",
  "E": "Je le prête, même si ça m'inquiète.",
  "A": "« Arrête de toujours me demander des affaires! »",
  "I": "Je le prête, puis je l'ignore pendant une semaine.",
  "S": "« Je comprends que tu en aies besoin, mais je préfère ne pas prêter mon cellulaire. »"},
 {"q": "Pendant une discussion en groupe, quelqu'un te coupe la parole.",
  "E": "Je me tais et je ne dis plus rien du reste de la discussion.",
  "A": "« Ferme-la, c'était à moi de parler! »",
  "I": "J'attends la fin et je le lui reproche devant tout le groupe.",
  "S": "« J'aimerais finir mon idée, ensuite je t'écoute. »"},
 {"q": "Quelqu'un t'appelle pour te vendre un forfait qui ne t'intéresse pas.",
  "E": "J'écoute pendant 20 minutes et j'accepte, parce que je n'ose pas dire non.",
  "A": "Je l'insulte et je raccroche.",
  "I": "Je fais semblant de ne pas comprendre pour qu'elle abandonne.",
  "S": "« Non merci, ça ne m'intéresse pas. Bonne journée. »"},
 {"q": "Quelqu'un te fait ce commentaire : « Tu as fait des fautes dans ton travail. »",
  "E": "Je ne dis rien et je me dis que je suis nul·le.",
  "A": "« Mêle-toi de tes affaires! »",
  "I": "Je réplique tout de suite, devant tout le monde, que ses travaux ne sont pas mieux.",
  "S": "« Merci de me le dire. Peux-tu me montrer lesquelles, pour que je les corrige? »"},
 {"q": "Quelqu'un te fait un compliment sur ton travail.",
  "E": "« Bof, c'est rien, n'importe qui aurait pu le faire. »",
  "A": "« Pourquoi tu me dis ça? Qu'est-ce que tu veux? »",
  "I": "J'en profite pour parler pendant dix minutes de tout ce que j'ai fait.",
  "S": "« Merci, ça me fait plaisir. J'ai travaillé fort. »"},
 {"q": "Ton voisin fait du bruit tard le soir, encore une fois.",
  "E": "Je mets des bouchons et je ne dis rien depuis des mois.",
  "A": "Je cogne dans le mur en criant.",
  "I": "Je vais cogner à sa porte à 2 h du matin pour lui dire ma façon de penser.",
  "S": "Le lendemain, je vais le voir : « Le bruit après 23 h m'empêche de dormir. Pourrais-tu baisser le son le soir? »"},
 {"q": "Chez le médecin, tu ne comprends pas ce qu'il t'explique.",
  "E": "Je fais oui de la tête et je repars sans avoir compris.",
  "A": "« Parlez donc comme du monde! »",
  "I": "Je pose toutes mes questions à la réceptionniste en partant, devant la file d'attente.",
  "S": "« Pouvez-vous me le réexpliquer avec des mots plus simples, s'il vous plaît? »"},
 {"q": "Des amis veulent sortir ce soir, mais tu es fatigué·e.",
  "E": "J'y vais quand même, pour ne pas leur déplaire.",
  "A": "« Vous êtes fatigants, lâchez-moi! »",
  "I": "Je dis oui, puis j'annule à la dernière minute.",
  "S": "« Merci de m'inviter! Ce soir, j'ai besoin de me reposer. On se reprend? »"},
 {"q": "À ton plateau de travail, on te demande une tâche que tu ne sais pas faire.",
  "E": "Je dis que je sais, et j'essaie en cachette.",
  "A": "« C'est pas ma job! »",
  "I": "Je la fais tout croche exprès, pour qu'on ne me la redemande plus.",
  "S": "« Je ne l'ai jamais fait. Peux-tu me montrer la première fois? »"},
 {"q": "Un proche fait une blague sur toi qui te blesse.",
  "E": "Je ris avec les autres, même si ça me fait de la peine.",
  "A": "Je réponds par une blague encore plus blessante.",
  "I": "J'attends une semaine et je lui en parle au souper de famille, devant tout le monde.",
  "S": "Plus tard, seul à seul : « Ta blague m'a blessé·e. J'aimerais que tu ne la refasses plus. »"},
]
TRI = [
 {"t": "Regarder la personne dans les yeux pendant que je parle", "v": "N", "s": "S", "pourquoi": "c'est le regard, donc du non verbal. Un regard franc montre que je suis sûr·e de moi et que je respecte l'autre."},
 {"t": "Dire : « Je ne suis pas d'accord, et voici pourquoi. »", "v": "V", "s": "S", "pourquoi": "ce sont des mots, donc du verbal. J'exprime mon opinion sans attaquer."},
 {"t": "Pointer la personne du doigt en criant", "v": "N", "s": "M", "pourquoi": "le geste et la voix forte sont du non verbal. C'est une forme d'agressivité."},
 {"t": "Garder les yeux au sol, les épaules basses", "v": "N", "s": "M", "pourquoi": "c'est la posture, donc du non verbal. Ça montre de l'effacement : je me fais petit·e."},
 {"t": "Dire : « C'est de ta faute, t'es pas capable. »", "v": "V", "s": "M", "pourquoi": "ce sont des mots, donc du verbal. Ils rabaissent l'autre : c'est une affirmation malsaine."},
 {"t": "Hocher la tête pour montrer que j'écoute", "v": "N", "s": "S", "pourquoi": "c'est un geste, donc du non verbal. Il montre du respect pour l'autre."},
 {"t": "Dire : « Je me sens frustré·e quand on m'interrompt. »", "v": "V", "s": "S", "pourquoi": "ce sont des mots, donc du verbal. C'est un message au « je » : j'exprime ce que je ressens sans attaquer."},
 {"t": "Soupirer fort et rouler les yeux au lieu de répondre", "v": "N", "s": "M", "pourquoi": "les soupirs et les yeux au ciel sont du non verbal. Je dis mon désaccord, mais de façon détournée."},
]
s = (ici / 'source.html').read_text()
for k, v in {'__LOGO__': base64.b64encode((ici / 'logo-160.png').read_bytes()).decode(),
             '__SITUATIONS__': json.dumps(SITUATIONS, ensure_ascii=False),
             '__TRI__': json.dumps(TRI, ensure_ascii=False)}.items():
    assert k in s, k; s = s.replace(k, v)
import shutil
lib = pathlib.Path('/opt/node-tools/node_modules/docx/dist/index.iife.js').read_text()
# Fichier autonome : la bibliothèque Word est intégrée, il fonctionne sans Internet
(ici / 'Mon-style-d-affirmation.html').write_text(s.replace('</head>', '<script>' + lib + '</script>\n</head>'))
# Site : la bibliothèque est un fichier à part, chargé seulement quand l'élève télécharge son bilan
(ici / 'site').mkdir(exist_ok=True)
(ici / 'site' / 'index.html').write_text(s)
shutil.copy('/opt/node-tools/node_modules/docx/dist/index.iife.js', ici / 'site' / 'docx.js')
print('ok', len(s) // 1024, 'Ko')
