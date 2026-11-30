"""Aide-mémoire « Niveau final » pour la classe de modélisation : mots du cerveau, stress et évaluation, stratégies quand je bloque en maths."""
import os, sys, subprocess
ICI = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(ICI)
Z = os.path.join(os.path.dirname(R), "PPS_Z101_Projection-avenir_Trousse", "_sources"); sys.path.insert(0, Z); sys.path.insert(0, ICI)
import carnet
from style import doc, ico
CY, JA, CO, VE, NU = carnet.CY, carnet.JA, carnet.CO, carnet.VE, carnet.NU


def fr(n, d, c=NU):
    return f'<span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;font-weight:800;line-height:1;margin:0 2px;color:{c}"><span>{n}</span><span style="height:1.5px;background:{c};width:100%;min-width:12px;margin:2px 0"></span><span>{d}</span></span>'


TRIANGLE = f'''<svg viewBox="40 150 720 330" width="230" aria-label="Triangle 4, 4, 6"><path d="M100 440 L400 175" stroke="{CY}" stroke-width="16" stroke-linecap="round"/><path d="M400 175 L700 440" stroke="{JA}" stroke-width="16" stroke-linecap="round"/><path d="M700 440 L100 440" stroke="{VE}" stroke-width="16" stroke-linecap="round"/>
<g font-family="Inter" font-weight="900" text-anchor="middle"><text x="200" y="290" font-size="70" fill="{CY}">4</text><text x="600" y="290" font-size="70" fill="{JA}">4</text><text x="400" y="420" font-size="70" fill="{VE}">6</text></g></svg>'''

MOTS = [("C'est trop difficile.", "Ça va me demander des efforts et de trouver la bonne stratégie."),
        ("J'ai peur d'échouer.", "Si j'échoue, je vais réessayer jusqu'à ce que je réussisse."),
        ("Je ne suis pas bon·ne.", "Je ne suis pas encore capable, mais je vais pratiquer et apprendre."),
        ("Je suis bon·ne.", "Je suis capable de le faire. Je sais comment y arriver."),
        ("Je ne suis pas capable.", "J'ai besoin d'aide, mais je vais y arriver."),
        ("J'abandonne.", "Je vais réussir si j'y mets des efforts et si j'utilise mes stratégies."),
        ("Je remets mon travail ainsi.", "Est-ce que j'ai fait un travail de qualité ? Y a-t-il un moyen de l'améliorer ?"),
        ("Je ne suis pas aussi intelligent·e que les autres.", "Je peux développer mon intelligence : mon cerveau est élastique.")]


def p1():
    rows = "".join(f'<tr><td style="color:#8A90A6;text-decoration:line-through;text-decoration-color:{CO}">« {a} »</td><td style="font-weight:700">« {b} »</td></tr>' for a, b in MOTS)
    corps = f'''<p class="lede">Mes mots aident mon cerveau à apprendre. Le cerveau, c'est un muscle : <b style="color:{VE}">il grandit quand il travaille fort</b>, surtout quand je me trompe et que je recommence.</p>
<table class="t mt"><tr><th style="width:42%;color:{CO}">Au lieu de dire…</th><th style="color:{VE}">Je dis plutôt…</th></tr>{rows}
<tr><td><div class="lines" style="min-height:27px"></div></td><td><div class="lines" style="min-height:27px"></div></td></tr></table>
<div class="g2 mt2"><div class="card t" style="--cl:#E1F4EB"><h2>{ico("fusee")}Le mot magique : « pas encore »</h2><p>« Je ne comprends pas les systèmes d'équations… <b>pas encore</b>. »</p></div>
<div class="card"><h2>{ico("idee")}Ma phrase de coach pour l'évaluation</h2><div class="lines l2"></div></div></div>
<p class="xs mt">Phrases inspirées de Cerveau &amp; Cie (2018).</p>'''
    return carnet.P("P", "Mes mots, mon cerveau", corps, kick="Aide-mémoire · 1", sous="La mentalité de croissance, en phrases à garder sous la main.", n=1, tot=3)


def p2():
    corps = f'''<div class="g21"><div><h2>{ico("cible")}Je reste dans ma zone</h2><p>Un peu de stress aide à se concentrer. Trop de stress éteint le pilote. Quand l'alarme sonne :</p>
<ol class="steps"><li><span><b>J'inspire 4</b> secondes par le nez.</span></li><li><span><b>Je bloque 4</b> secondes, doucement.</span></li><li><span><b>J'expire 6</b> secondes, lentement.</span></li></ol><p class="small">3 fois. Personne ne le voit.</p></div>
<div style="text-align:center">{TRIANGLE}<div class="xs">Je suis le triangle : 4 en montant, 4 en descendant, 6 tout le long du bas.</div></div></div>
<h2 class="mt">{ico("logique")}Mes « si… alors… »</h2><table class="t grid"><tr><td style="width:50%"><b style="color:{CO}">SI</b> je bloque sur une question</td><td><b style="color:{VE}">ALORS</b> je l'encercle et je passe à la suivante.</td></tr>
<tr><td><b style="color:{CO}">SI</b> j'oublie une formule</td><td><b style="color:{VE}">ALORS</b> je regarde mon aide-mémoire.</td></tr><tr><td><b style="color:{CO}">SI</b> <span class="xs">___________________________</span></td><td><b style="color:{VE}">ALORS</b> <span class="xs">___________________________</span></td></tr></table>
<h2 class="mt">{ico("drapeau")}Le jour de l'évaluation</h2>
<div class="g3">{"".join(f'<div class="card t" style="--cl:{cl}"><span class="tag" style="color:{c}">Passe {n}</span><div style="font-weight:900">{t}</div><div class="small">{d}</div></div>' for n, t, d, c, cl in [(1, "Les points sûrs", "Je fais tout ce que je sais, vite.", VE, "#E1F4EB"), (2, "Les encerclées", "Je reviens avec plus de temps.", JA, "#FBF1D6"), (3, "Je vérifie", "Question, unités, phrase.", CY, "#E2F4F9")])}</div>
<table class="t mt"><tr><td style="width:30%"><b>Le chrono</b></td><td>3 heures. 4 petites questions (environ 10 minutes chacune) et 3 tâches. Je garde 20 minutes pour vérifier : environ <b>40 minutes par tâche</b>. J'écris l'heure de fin en haut de ma copie.</td></tr>
<tr><td><b>Pour réussir</b></td><td>Le jugement se fait sur au moins 2 tâches : je les commence toutes les trois, même si je ne termine pas.</td></tr>
<tr><td><b>Ce que j'apporte</b></td><td>Calculatrice sans calcul formel (mémoire effacée), règle, crayons, efface, <b>mon aide-mémoire d'une page</b>, fait par moi et approuvé.</td></tr>
<tr><td><b>La veille</b></td><td>Je dors. Je prépare mon sac. Je relis mon aide-mémoire, pas tout le cahier.</td></tr></table>'''
    return carnet.P("Z", "Le stress et l'évaluation", corps, kick="Aide-mémoire · 2", sous="Je reste dans ma zone, je choisis mon ordre.", n=2, tot=3)


def p3():
    portes = [("Comprendre", CY, [("Je relis la question", "et je la dis dans mes mots."), ("Je souligne ce qu'on cherche", "en jaune, et les données utiles en bleu."), ("Je traduis les mots", "« de plus » +, « fois » ×, « au moins » ≥, « au plus » ≤."), ("J'estime la réponse", "avant de calculer : environ combien ?")]),
              ("Représenter", JA, [("Je fais un dessin", "ou un schéma de la situation."), ("Je fais une table de valeurs", "x et y, avec 3 ou 4 lignes."), ("Je trace un graphique", "pour voir la forme : droite, courbe, point de rencontre."), ("Je nomme mes variables", "« x = nombre d'heures, y = salaire ».")]),
              ("Essayer", CO, [("J'essaie avec un petit nombre", "pour voir comment ça marche."), ("Je cherche un exemple semblable", "dans mon cahier ou ma feuille de notes."), ("Je découpe en petites étapes", "une à la fois, je les numérote."), ("Je pars de la fin", "« qu'est-ce qu'il me faudrait pour trouver ça ? »")]),
              ("Vérifier", VE, [("Je remplace dans l'équation", "ma réponse rend-elle les deux côtés égaux ?"), ("Je compare à mon estimation", "est-ce que ça a du sens ?"), ("Je vérifie les unités", "$, heures, km, personnes."), ("J'écris une phrase-réponse", "qui répond à la question posée.")])]
    blocs = "".join(f'<div class="card" style="border-top:6px solid {c};padding:9px 11px"><div style="font-weight:900;color:{c};font-size:13pt">{t}</div>' + "".join(f'<div style="margin-top:6px"><b class="small">{a}</b><div class="xs" style="color:#3A4060">{b}</div></div>' for a, b in xs) + "</div>" for t, c, xs in portes)
    rappels = [("Inéquation", "Je multiplie ou je divise par un négatif : j'inverse le symbole."), ("Fonction", "Chaque x donne un seul y."), ("Droite y = ax + b", "a : de combien y change quand x augmente de 1 · b : la valeur au départ."),
               ("Taux de variation", f"a = {fr('variation de y', 'variation de x')}"), ("Réciproque", "Je retourne la question : je cherche x à partir de y."), ("Système", "La solution, c'est le point de rencontre : je donne x ET y, puis une phrase.")]
    corps = f'''<p class="lede" style="font-size:12pt">Je bloque ? C'est normal : <b style="color:{CO}">c'est là que le cerveau grandit.</b> Je choisis une porte de sortie.</p>
<div class="g4 mt" style="gap:8px">{blocs}</div>
<div class="g21 mt"><div><h2>{ico("loupe")}Mes rappels express</h2><table class="t small">{"".join(f"<tr><td style='width:32%'><b>{a}</b></td><td>{b}</td></tr>" for a, b in rappels)}</table></div>
<div><h2>{ico("groupe")}Encore bloqué·e ?</h2><ol class="steps small"><li>Je cherche seul·e, 5 minutes.</li><li>Je regarde mes traces.</li><li>Je demande à un pair.</li><li>Je demande à l'enseignant·e, avec ma recette : ce que j'ai essayé, où je bloque, ce que je pense.</li></ol></div></div>'''
    return carnet.P("C", "Quand je ne sais pas quoi faire", corps, kick="Aide-mémoire · 3", sous="Des stratégies en vrac pour les maths.", n=3, tot=3)


if __name__ == "__main__":
    out = os.path.join(R, "Aide-memoire_Niveau-final_classe-de-modelisation.pdf")
    h = "/tmp/claude-0/pps/nf_aide.html"; open(h, "w").write(doc("Aide-mémoire Niveau final", [p1(), p2(), p3()]))
    subprocess.run(["node", os.path.join(Z, "rendre.js"), h, out], check=True)
