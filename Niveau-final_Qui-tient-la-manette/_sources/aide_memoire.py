"""Aide-mémoire « Niveau final » au style des feuilles de notes de la trousse de maths :
en-tête à badge, encadrés teintés, petits dessins mathématiques, démarche en 4 couleurs, pièges en rouge."""
import os, subprocess
ICI = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(ICI)
Z = os.path.join(os.path.dirname(R), "PPS_Z101_Projection-avenir_Trousse", "_sources")
T, TL, BL, BLL, VI, VIL, OR, ORL, RO, ROL, VE, VEL, JA, JAL = ("#1D4ED8", "#E8EFFD", "#2563EB", "#E8EFFD", "#1E3A8A", "#EEF2FB", "#0369A1", "#E0F2FE",
                                                            "#B45309", "#F2F3F5", "#0E7490", "#E0F4F7", "#3B5BA9", "#EAF0FA")
IC = {"cerveau": '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a3 3 0 0 0-3-1z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/>',
      "cible": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
      "logique": '<circle cx="5" cy="12" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M7.4 11l9.2-4M7.4 13l9.2 4"/>',
      "drapeau": '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>', "horloge": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      "attention": '<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.2v.3"/>', "idee": '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
      "loupe": '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>', "groupe": '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.8"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M15 14.5a5 5 0 0 1 6.5 4.5"/>',
      "crayon": '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>', "ok": '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.5 9"/>',
      "escalier": '<path d="M3 20h4v-4h4v-4h4V8h4V4"/>', "vague": '<path d="M2 12c3-6 5-6 8 0s5 6 8 0 4-4 4-4"/>'}


def ico(n, c):
    return f'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="{c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none">{IC[n]}</svg>'


def fr(n, d, c="#1A1F36", s=None):
    st = f"font-size:{s};" if s else ""
    return f'<span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1;margin:0 2px;{st}"><span>{n}</span><span style="height:1.3px;background:{c};width:100%;min-width:10px;margin:2px 0"></span><span>{d}</span></span>'


CSS = """@page{size:8.5in 11in;margin:0}*{box-sizing:border-box}html,body{margin:0}body{font-family:Inter,sans-serif;color:#1A1F36;font-size:10.6pt;line-height:1.42;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:8.5in;height:11in;padding:.42in .45in .34in;display:flex;flex-direction:column;page-break-after:always;position:relative;overflow:hidden}
.top{display:flex;gap:12px;align-items:center;border-bottom:2.5px solid var(--c);padding-bottom:6px}
.badge{background:var(--c);color:#fff;border-radius:10px;width:62px;height:62px;display:flex;flex-direction:column;align-items:center;justify-content:center}
.badge small{font-size:6.5pt;letter-spacing:.14em;font-weight:700}.badge b{font-size:24pt;font-weight:800;line-height:1}
.kick{font-size:7.6pt;letter-spacing:.14em;font-weight:700;color:#5B6475;text-transform:uppercase}
h1{margin:1px 0 0;font-size:19pt;font-weight:800;letter-spacing:-.01em}.sous{font-size:9pt;color:#5B6475}
.meta{margin-left:auto;text-align:right;font-size:7.6pt;color:#5B6475}.meta b{color:var(--c);font-size:8.6pt}
.cap{background:var(--cl);border-radius:10px;padding:6px 12px;margin-top:8px;font-size:9pt}
.card{border-radius:12px;padding:11px 13px;border:1.3px solid #D5DBE6;background:#fff;break-inside:avoid}
.card.t{background:var(--k);border:0}.card.l{border-left:5px solid var(--k2,#0F8B7D)}
.h{display:flex;align-items:center;gap:7px;font-weight:800;font-size:10.6pt;margin-bottom:5px}
.g2{display:grid;grid-template-columns:1fr 1fr;gap:9px}.g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:9px}.g4{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.g21{display:grid;grid-template-columns:1.35fr 1fr;gap:9px}
.mt{margin-top:12px}
ul{margin:2px 0;padding-left:15px}li{margin:2px 0}
table{border-collapse:collapse;width:100%}td,th{padding:4px 6px;border-bottom:1px solid #E1E6EE;text-align:left;vertical-align:top}th{font-size:7.6pt;letter-spacing:.1em;text-transform:uppercase}
.tag{font-size:7pt;letter-spacing:.12em;font-weight:800;text-transform:uppercase}
.lines{background-image:repeating-linear-gradient(transparent 0 22px,#C7CEDB 22px 23px);min-height:46px}
.foot{margin-top:auto;padding-top:5px;border-top:1px solid #E2E6EE;font-size:7pt;color:#8A92A3;display:flex;justify-content:space-between}
.num{display:inline-flex;width:18px;height:18px;border-radius:50%;color:#fff;font-weight:800;font-size:8pt;align-items:center;justify-content:center;flex:none}
.hl{background:#FFF1A6;border-radius:3px;padding:0 2px}"""


def page(no, kick, titre, sous, corps, c, cl, n):
    return f'''<section class="page" style="--c:{c};--cl:{cl}"><div class="top"><div class="badge"><small>AIDE</small><b>{no}</b></div>
<div><div class="kick">{kick}</div><h1>{titre}</h1><div class="sous">{sous}</div></div><div class="meta">Niveau final<br><b>Aide-mémoire</b><br>Qui tient la manette ?</div></div>{corps}
<div class="foot"><span>CFGA De La Jonquière · Qui tient la manette ? · Niveau final</span><span>Aide-mémoire · {n}/3</span></div></section>'''


def card(titre, icone, c, bg, corps, extra=""):
    return f'<div class="card t" style="--k:{bg};{extra}"><div class="h" style="color:{c}">{ico(icone, c)}<span>{titre}</span></div>{corps}</div>'


# ------------------------------------------------------------------ dessins
ESCALIER = f'''<svg viewBox="0 0 260 120" width="100%" height="110"><g fill="{TL}" stroke="{T}" stroke-width="2">{"".join(f'<rect x="{10 + i * 48}" y="{100 - (i + 1) * 18}" width="46" height="{(i + 1) * 18}" rx="3"/>' for i in range(5))}</g>
<text x="34" y="114" font-size="9" text-anchor="middle" fill="#5B6475" font-family="Inter">je ne sais pas</text><text x="228" y="114" font-size="9" text-anchor="middle" fill="{T}" font-weight="800" font-family="Inter">je sais</text>
<text x="130" y="22" font-size="11" text-anchor="middle" fill="{T}" font-weight="800" font-family="Inter">« pas encore » = une marche à monter</text></svg>'''
ZONE = f'''<svg viewBox="0 0 300 120" width="100%" height="110"><rect x="105" y="8" width="90" height="92" rx="8" fill="{VEL}"/><path d="M10 96 C 70 96, 100 14, 150 14 S 230 96, 290 96" fill="none" stroke="#1A1F36" stroke-width="3"/>
<line x1="10" y1="104" x2="290" y2="104" stroke="#8A92A3" stroke-width="1.5"/><g font-family="Inter" font-size="10" font-weight="800" text-anchor="middle"><text x="150" y="34" fill="{VE}">LA ZONE</text><text x="40" y="70" fill="#8A92A3">endormi</text><text x="262" y="70" fill="{RO}">bloqué</text><text x="280" y="116" fill="#8A92A3" font-size="8">stress +</text></g></svg>'''
TRI = f'''<svg viewBox="70 150 660 320" width="100%" height="120"><path d="M100 440 L400 175" stroke="#2EB4D6" stroke-width="18" stroke-linecap="round"/><path d="M400 175 L700 440" stroke="{JA}" stroke-width="18" stroke-linecap="round"/><path d="M700 440 L100 440" stroke="{VE}" stroke-width="18" stroke-linecap="round"/>
<g font-family="Inter" font-weight="800" text-anchor="middle"><text x="150" y="285" font-size="64" fill="#2EB4D6">4</text><text x="650" y="285" font-size="64" fill="{JA}">4</text><text x="400" y="415" font-size="64" fill="{VE}">6</text>
<text x="200" y="330" text-anchor="end" font-size="28" fill="#5B6475">inspire</text><text x="600" y="330" text-anchor="start" font-size="28" fill="#5B6475">retiens</text><text x="400" y="355" font-size="28" fill="#5B6475">expire</text></g></svg>'''
MINI_TABLE = '<table style="font-size:8pt;margin-top:3px"><tr><th>x</th><td>0</td><td>1</td><td>2</td><td>3</td></tr><tr><th>y</th><td>1</td><td>3</td><td>5</td><td>7</td></tr></table>'
MINI_GRAPHE = f'''<svg viewBox="0 0 120 80" width="100%" height="68"><line x1="10" y1="70" x2="115" y2="70" stroke="#8A92A3"/><line x1="12" y1="75" x2="12" y2="4" stroke="#8A92A3"/>
<line x1="12" y1="62" x2="110" y2="10" stroke="{BL}" stroke-width="2.5"/><line x1="12" y1="30" x2="110" y2="55" stroke="#38BDF8" stroke-width="2.5" stroke-dasharray="6 3"/><circle cx="56" cy="40" r="4" fill="#1A1F36"/>
<text x="62" y="36" font-size="8" font-family="Inter" font-weight="700">point de rencontre</text></svg>'''
PIZZA = f'''<svg viewBox="0 0 180 34" width="100%" height="30">{"".join(f'<rect x="{4 + i * 28.6}" y="4" width="28.6" height="24" fill="{[BL, BL, BL, "#7DD3FC", "#7DD3FC", "#FFF"][i]}" fill-opacity=".7" stroke="#7A4A1F" stroke-width="1.5"/>' for i in range(6))}</svg>'''


def p1():
    mots = [("C'est trop difficile.", "Ça va me demander des efforts et de trouver la bonne stratégie."), ("J'ai peur d'échouer.", "Si j'échoue, je vais réessayer jusqu'à ce que je réussisse."),
            ("Je ne suis pas bon·ne.", "Je ne suis pas encore capable, mais je vais pratiquer et apprendre."), ("Je suis bon·ne.", "Je suis capable de le faire. Je sais comment y arriver."),
            ("Je ne suis pas capable.", "J'ai besoin d'aide, mais je vais y arriver."), ("J'abandonne.", "Je vais réussir si j'y mets des efforts et si j'utilise mes stratégies."),
            ("Je remets mon travail ainsi.", "Est-ce que j'ai fait un travail de qualité ? Y a-t-il un moyen de l'améliorer ?"), ("Je ne suis pas aussi intelligent·e que les autres.", "Je peux développer mon intelligence : mon cerveau est élastique.")]
    rows = "".join(f'<tr><td style="width:40%;color:#8A92A3"><span style="color:{RO};font-weight:800">✗</span> « {a} »</td><td><span style="color:#1C9A4C;font-weight:800">✓</span> <b>« {b} »</b></td></tr>' for a, b in mots)
    corps = f'''<div class="cap">{ico("cerveau", T)} <b>Mes mots aident mon cerveau à apprendre.</b> Le cerveau est comme un muscle : il grandit quand il travaille fort, surtout quand je me trompe et que je recommence.</div>
<div class="card mt" style="padding:8px 10px"><div class="h" style="color:{T}">{ico("logique", T)}<span>Au lieu de dire… je dis plutôt…</span></div><table>{rows}<tr><td><div class="lines" style="min-height:23px"></div></td><td><div class="lines" style="min-height:23px"></div></td></tr></table></div>
<div class="g21 mt">{card("Le mot magique : « pas encore »", "idee", VE, VEL, '<div style="font-size:15pt;font-weight:800;line-height:1.3;margin-top:6px">« Je ne comprends pas les systèmes d\'équations… <span style="color:' + VE + '">pas encore</span>. »</div><div style="font-size:9.5pt;margin-top:8px">Deux petits mots qui disent : j\'apprends, je n\'ai pas fini.</div>')}
{card("Ma phrase de coach pour l'évaluation", "crayon", VI, VIL, '<div class="lines" style="min-height:92px"></div><div style="font-size:8pt;color:#5B6475">Je la recopie sur mon aide-mémoire d\'évaluation.</div>')}</div>
<div class="card mt" style="border-left:5px solid {OR}"><div class="h" style="color:{OR}">{ico("idee", OR)}<span>Ce que l'erreur m'apprend</span></div>
<div class="g3" style="font-size:9pt"><div><b>1.</b> Je trouve la ligne où ça déraille.</div><div><b>2.</b> Je me demande ce que j'avais compris.</div><div><b>3.</b> Je refais seulement cette étape.</div></div></div>
<div style="font-size:7pt;color:#8A92A3;margin-top:5px">Phrases inspirées de Cerveau &amp; Cie (2018).</div>'''
    return page("1", "Mentalité de croissance", "Mes mots, mon cerveau", "Des phrases à garder sous la main", corps, T, TL, 1)


def p2():
    passes = "".join(f'<div style="background:{bg};border-radius:10px;padding:7px 9px"><div class="tag" style="color:{c}">Passe {n}</div><b>{t}</b><div style="font-size:8.6pt">{d}</div></div>' for n, t, d, c, bg in
                     [(1, "Les points sûrs", "Tout ce que je sais, vite.", VE, VEL), (2, "Les encerclées", "J'y reviens avec plus de temps.", JA, JAL), (3, "Je vérifie", "Question, unités, phrase.", BL, BLL)])
    corps = f'''<div class="g2 mt">{card("Je reste dans ma zone", "vague", VE, VEL, ZONE + '<div style="font-size:9pt">Un peu de stress aide. Trop de stress éteint le pilote.</div>')}
{card("Respirer 4 · 4 · 6", "cible", BL, BLL, TRI + '<div style="font-size:9pt">Je suis le triangle, 3 fois. Personne ne le voit.</div>')}</div>
<div class="card mt" style="border-left:5px solid {VI}"><div class="h" style="color:{VI}">{ico("logique", VI)}<span>Mes « si… alors… »</span></div>
<table><tr><td style="width:50%"><b style="color:{RO}">SI</b> je bloque sur une question</td><td><b style="color:{VE}">ALORS</b> je l'encercle et je passe à la suivante.</td></tr>
<tr><td><b style="color:{RO}">SI</b> j'oublie une formule</td><td><b style="color:{VE}">ALORS</b> je regarde mon aide-mémoire.</td></tr>
<tr><td><b style="color:{RO}">SI</b> <span style="color:#C7CEDB">______________________________</span></td><td><b style="color:{VE}">ALORS</b> <span style="color:#C7CEDB">______________________________</span></td></tr></table></div>
<div class="card mt"><div class="h" style="color:{T}">{ico("drapeau", T)}<span>Le jour de l'évaluation : les 3 passes</span></div><div class="g3">{passes}</div></div>
<div class="g2 mt">{card("Le chrono", "horloge", OR, ORL, '<div style="font-size:9pt">3 heures · 4 petites questions · 3 tâches. Si je prévois environ 10 min par petite question et 20 min pour vérifier :</div><div style="font-size:15pt;font-weight:800;color:' + OR + ';margin-top:4px">≈ 40 min par tâche</div><div style="font-size:8.6pt">J\'écris l\'heure de fin en haut de ma copie. Je commence les 3 tâches : le jugement se fait sur au moins 2.</div><div style="font-size:7.6pt;color:#5B6475;margin-top:4px">Le temps par partie est une suggestion. Seuil de réussite : 60 %. Source : définition du domaine d\'évaluation (MEQ, 2021).</div>')}
{card("Dans mon sac", "ok", T, TL, '<ul style="font-size:9pt"><li>Calculatrice sans calcul formel (mémoire effacée)</li><li>Règle, crayons, efface</li><li><b>Mon aide-mémoire d\'une page</b>, fait par moi et approuvé</li><li>La veille : je dors, je relis mon aide-mémoire, pas tout le cahier</li></ul>')}</div>
<div class="card mt" style="background:{ROL};border:0"><div class="h" style="color:{RO}">{ico("attention", RO)}<span>Pièges fréquents</span></div><ul style="font-size:9pt;columns:2;column-gap:18px">
<li>Rester bloqué 20 minutes sur une question.</li><li>Relire tout le cahier le matin même.</li><li>Oublier de lire la question jusqu'au bout.</li><li>Laisser une tâche vide : une démarche partielle rapporte des points.</li></ul></div>'''
    return page("2", "Je reste dans ma zone · Je choisis", "Le stress et l'évaluation", "Je garde la manette, même le jour J", corps, BL, BLL, 2)


def p3():
    etapes = [("1", "Je me représente la situation", BL, BLL, ["Je relis et je le dis dans mes mots.", "Je <span class=hl>surligne ce qu'on cherche</span>.", "Je nomme mes variables : x = …, y = …"]),
              ("2", "Je planifie", VI, VIL, ["J'ai déjà vu un problème semblable ?", "Table, graphique, règle ou dessin ?", "Je découpe en petites étapes."]),
              ("3", "J'agis", OR, ORL, ["Je fais une étape à la fois.", "J'écris tout, même ce qui semble évident.", "Si je bloque : une porte de sortie ci-dessous."]),
              ("4", "Je réfléchis et je valide", RO, ROL, ["Je remplace ma réponse dans l'équation.", "Ça a du sens ? Je compare à mon estimation.", "Unités et phrase-réponse."])]
    dem = "".join(f'<div style="background:{bg};border-radius:10px;padding:7px 9px;border-top:4px solid {c}"><div style="display:flex;gap:6px;align-items:center;font-weight:800;color:{c}"><span class="num" style="background:{c}">{n}</span>{t}</div><ul style="font-size:8.6pt;margin-top:3px">{"".join(f"<li>{x}</li>" for x in xs)}</ul></div>' for n, t, c, bg, xs in etapes)
    portes = [("Je traduis les mots", BL, BLL, '<table style="font-size:8.4pt"><tr><td>« de plus », « ajouté »</td><td><b>+</b></td></tr><tr><td>« fois », « par »</td><td><b>×</b></td></tr><tr><td>« au moins », « minimum »</td><td><b>≥</b></td></tr><tr><td>« au plus », « maximum »</td><td><b>≤</b></td></tr></table>'),
              ("Je fais une table de valeurs", VI, VIL, MINI_TABLE + '<div style="font-size:8.4pt;margin-top:3px">y augmente de 2 chaque fois : c\'est une droite, a = 2, b = 1.</div>'),
              ("Je trace pour voir", OR, ORL, MINI_GRAPHE + '<div style="font-size:8.4pt">Deux droites ? La réponse est souvent le point de rencontre.</div>'),
              ("J'isole x, une étape à la fois", T, TL, '<div style="font-size:9pt;line-height:1.5">3x + 5 = 20<br><span style="color:#5B6475">− 5 des deux côtés</span><br>3x = 15<br><span style="color:#5B6475">÷ 3 des deux côtés</span><br><b>x = 5</b></div><div style="font-size:8.4pt;margin-top:3px">La même opération des deux côtés : la balance reste en équilibre.</div>'),
              ("J'essaie avec un petit nombre", JA, JAL, '<div style="font-size:8.4pt">Je ne vois pas la règle ? J\'essaie x = 0, puis x = 1. Je regarde ce qui change.</div><div style="font-size:8.4pt;margin-top:3px"><b>≥ ou &gt; ?</b> Je teste le nombre limite. « Au moins 6 visites » : 6 visites, est-ce que ça compte ? Oui, donc <b>x ≥ 6</b>.</div>'),
              ("Je vérifie par substitution", VE, VEL, '<div style="font-size:8.4pt">2x + 3 = 11 → x = 4 ?</div><div style="font-size:9pt;font-weight:800;margin-top:3px">2(4) + 3 = 11 <span style="color:' + VE + '">✓</span></div><div style="font-size:8.4pt;margin-top:3px">Les deux côtés sont égaux : c\'est validé.</div>')]
    pg = "".join(f'<div style="background:{bg};border-radius:10px;padding:7px 9px"><div style="font-weight:800;color:{c};font-size:9.6pt;margin-bottom:3px">{t}</div>{h}</div>' for t, c, bg, h in portes)
    corps = f'''<div class="cap">{ico("idee", RO)} <b>Je bloque ? C'est normal : c'est là que le cerveau grandit.</b> Je suis ma démarche, puis je choisis une porte de sortie.</div>
<div class="card mt"><div class="h" style="color:#1A1F36">{ico("etapes" if "etapes" in IC else "logique", "#1A1F36")}<span>Ma démarche de résolution</span></div><div class="g4">{dem}</div></div>
<div class="card mt"><div class="h" style="color:{T}">{ico("loupe", T)}<span>Mes portes de sortie</span></div><div class="g3">{pg}</div></div>
<div class="g2 mt"><div class="card" style="background:{ROL};border:0"><div class="h" style="color:{RO}">{ico("attention", RO)}<span>Pièges fréquents</span></div><ul style="font-size:8.8pt">
<li>Inéquation : je multiplie ou je divise par un négatif, <b>j'inverse le symbole</b>.</li><li>Un couple, c'est (x, y) : horizontal, puis vertical.</li><li>Système : je trouve x… et j'oublie y.</li><li>Taux de variation : a = {fr("variation de y", "variation de x", s="8pt")}, dans le même ordre en haut et en bas.</li><li>Je réponds par une phrase, avec les unités.</li></ul></div>
<div class="card" style="border-left:5px solid {VI}"><div class="h" style="color:{VI}">{ico("groupe", VI)}<span>Encore bloqué·e ?</span></div><div style="font-size:9pt">
<div style="display:flex;gap:6px;margin:3px 0"><span class="num" style="background:{VI}">1</span>Je cherche seul·e, 5 minutes.</div><div style="display:flex;gap:6px;margin:3px 0"><span class="num" style="background:{VI}">2</span>Je regarde mes traces et mes exemples.</div>
<div style="display:flex;gap:6px;margin:3px 0"><span class="num" style="background:{VI}">3</span>Je demande à un pair.</div><div style="display:flex;gap:6px;margin:3px 0"><span class="num" style="background:{VI}">4</span>Je demande à l'enseignant·e avec ma recette : ce que j'ai essayé, où je bloque, ce que je pense.</div></div></div></div>'''
    return page("3", "Stratégies en vrac", "Quand je ne sais pas quoi faire", "Une démarche, des portes de sortie, des pièges à éviter", corps, VI, VIL, 3)


if __name__ == "__main__":
    out = os.path.join(R, "Aide-memoire_Niveau-final_classe-de-modelisation.pdf")
    h = "/tmp/claude-0/pps/nf_aide.html"
    open(h, "w").write(f"<!doctype html><html lang='fr-CA'><head><meta charset='utf-8'><title>Aide-mémoire</title><style>{CSS}</style></head><body>{p1()}{p2()}{p3()}</body></html>")
    subprocess.run(["node", os.path.join(Z, "rendre.js"), h, out], check=True)
