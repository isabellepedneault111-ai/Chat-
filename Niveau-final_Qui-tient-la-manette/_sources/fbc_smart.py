"""Outil élève « Mes objectifs SMART en math » pour la classe de math FBC, au style des feuilles d'outils de la trousse de maths.
Usage : python3 fbc_smart.py -> ../Outil_Mes-objectifs-SMART_math-FBC.pdf"""
import os, subprocess
from aide_memoire import CSS, ico, fr, card, T, TL, BL, BLL, VI, VIL, OR, ORL, RO, ROL, VE, VEL, JA, JAL, R, Z

# Palette sobre : un seul bleu, comme l'aide-mémoire de la classe de modélisation
AMB = AMBL = None
QD = CB = QU = MY = AMB = T
QDL = CBL = QUL = MYL = AMBL = TL
LIGHT = {T: TL}
L5 = [("S", "Spécifique", "Quoi, au juste ?", "Quelle notion ? Quel type de question ?", QU, QUL),
      ("M", "Mesurable", "Combien ?", "Un nombre que je peux compter : 8 sur 10, 2 pages.", CB, CBL),
      ("A", "Atteignable", "Un pas de plus", "Un peu plus que ce que je réussis déjà, pas dix fois plus.", AMB, AMBL),
      ("R", "Réaliste", "Avec quoi ?", "Mon moyen : un dessin, ma calculatrice, une vérification.", MY, MYL),
      ("T", "Temporel", "Quand ?", "Une date ou un moment : d'ici vendredi, mardi et jeudi.", QD, QDL)]


def u(txt, c=T):
    return f'<b style="color:{T}">{txt}</b>'


def page(no, kick, titre, sous, corps, c, cl, n):
    return f'''<section class="page" style="--c:{c};--cl:{cl}"><div class="top"><div class="badge"><small>OUTIL</small><b>{no}</b></div>
<div><div class="kick">{kick}</div><h1>{titre}</h1><div class="sous">{sous}</div></div><div class="meta">Math<br><b>Mon objectif</b><br>Qui tient la manette ?</div></div>{corps}
<div class="foot"><span>CFGA De La Jonquière · Qui tient la manette ? · Math</span><span>Mes objectifs SMART · {n}/3</span></div></section>'''


def p1():
    lettres = "".join(f'''<div style="background:{bg};border-radius:10px;padding:8px 9px;border-top:4px solid {c}">
<div style="display:flex;align-items:center;gap:6px"><span class="num" style="background:{c};width:24px;height:24px;font-size:11pt">{l}</span><b style="color:{c};font-size:10pt">{m}</b></div>
<div style="font-weight:800;font-size:9.4pt;margin-top:4px">{q}</div><div style="font-size:8.4pt;color:#3B4257;margin-top:2px">{d}</div></div>''' for l, m, q, d, c, bg in L5)
    trans = f'''<div class="g21" style="align-items:stretch">
<div style="border:1.5px dashed #9AA3B5;border-radius:12px;padding:10px 13px;display:flex;flex-direction:column;justify-content:center">
<div class="tag" style="color:#5B6475">Flou</div><div style="font-size:12pt;font-weight:700;color:#5B6475;margin-top:3px">« Je veux être meilleur·e en fractions. »</div>
<ul style="font-size:8.6pt;color:#5B6475;margin-top:5px"><li>Meilleur·e comment ? Je ne peux pas le compter.</li><li>Pas de date : ça peut durer toute l'année.</li><li>Aucun moyen : je ferai quoi de différent ?</li></ul></div>
<div style="border:1.8px solid {T};border-radius:12px;padding:10px 13px;background:#fff">
<div class="tag" style="color:{T}">SMART</div>
<div style="font-size:11.4pt;font-weight:700;line-height:1.75;margin-top:2px">« {u("D'ici vendredi", QD)}, je réussis {u("8 additions de fractions sur 10", CB)} {u("à dénominateurs différents", QU)}, {u("en dessinant le rectangle quand je bloque", MY)}. »</div>
<div style="font-size:8.4pt;color:#3B4257;margin-top:3px">{u("Atteignable", AMB)} : la semaine passée, j'en réussissais 5 sur 10.</div></div></div>'''
    rect = f'''<svg viewBox="0 0 240 64" width="100%" height="58"><g font-family="Inter" font-size="9" fill="#3B4257">
<rect x="4" y="6" width="228" height="20" rx="3" fill="#fff" stroke="{T}" stroke-width="1.5"/>{"".join(f'<rect x="{4 + i * 38}" y="6" width="38" height="20" fill="{TL if i < 3 else "#fff"}" stroke="{T}" stroke-width="1"/>' for i in range(6))}
<rect x="4" y="34" width="228" height="20" rx="3" fill="#fff" stroke="{T}" stroke-width="1.5"/>{"".join(f'<rect x="{4 + i * 38}" y="34" width="38" height="20" fill="{TL if i < 2 else "#fff"}" stroke="{T}" stroke-width="1"/>' for i in range(6))}</g></svg>'''
    pieges = f'''<ul style="font-size:9pt"><li><b>« Comprendre »</b> ne se compte pas. Je le remplace par <b>« réussir 4 sur 5 »</b>.</li>
<li><b>« Finir mon cahier »</b> est trop gros. Je choisis <b>une section</b> ou <b>2 pages</b>.</li><li><b>« Bientôt »</b> n'est pas une date. J'écris <b>un jour</b>.</li>
<li>Un objectif sans moyen, c'est un souhait. J'ajoute <b>« en… »</b> ou <b>« avec… »</b>.</li></ul>'''
    corps = f'''<div class="cap">{ico("cible", T)} <b>Un objectif SMART, c'est une phrase que je peux vérifier.</b> Vendredi, je regarde ma feuille et je sais si je l'ai atteint, sans me demander « j'imagine que oui ».</div>
<div class="card mt"><div class="h" style="color:#1A1F36">{ico("logique", "#1A1F36")}<span>Les 5 lettres</span></div><div style="display:grid;grid-template-columns:repeat(5,1fr);gap:7px">{lettres}</div></div>
<div class="card mt"><div class="h" style="color:{T}">{ico("escalier", T)}<span>Du flou au SMART</span></div>{trans}</div>
<div class="g2 mt">{card("Mon moyen peut être un dessin", "crayon", T, TL, rect + f'<div style="font-size:8.6pt">Un tout coupé en 6 parts égales : 3 parts, c\'est {fr(1, 2, s="8pt")}, 2 parts, c\'est {fr(1, 3, s="8pt")}. Ensemble : {fr(5, 6, s="8pt")}.</div>')}
<div class="card t" style="--k:#F2F3F5"><div class="h" style="color:#1E3A8A">{ico("attention", "#1E3A8A")}<span>Pièges fréquents</span></div>{pieges}</div></div>
<div class="card mt" style="border-left:5px solid {T}"><div class="h" style="color:{T}">{ico("horloge", T)}<span>Le vendredi : je vérifie</span></div>
<div class="g3" style="font-size:9pt"><div><b style="color:{T}">Atteint</b> : je monte d'une marche. 8 sur 10 devient 9 sur 10, ou je passe à la notion suivante.</div>
<div><b style="color:{VI}">Presque</b> : je garde le même objectif une semaine de plus. Pas encore, c'est normal.</div><div><b style="color:#5B6475">Loin</b> : mon objectif était trop gros. Je le coupe en deux et je change mon moyen.</div></div></div>'''
    return page("1", "Mon objectif · Je choisis", "Mes objectifs SMART en math", "Une phrase claire, que je peux vérifier à la fin de la semaine", corps, T, TL, 1)


GEN = [("Persévérer", [f"{u('Cette période')}, je reste {u('15 minutes')} sur un exercice difficile {u('sans arrêter')}, en essayant {u('2 stratégies')} avant de demander de l'aide.",
                       f"{u('Aujourd’hui')}, quand je bloque, je fais {u('3 essais')} : je relis, je dessine, je regarde l'exemple. {u('Ensuite')} seulement, je lève la main."]),
       ("Commencer", [f"{u('Chaque période cette semaine')}, je commence à travailler {u('dans les 5 premières minutes')}, sans attendre qu'on vienne me voir.",
                      f"{u('En arrivant')}, j'ouvre mon cahier à ma page et j'écris {u('mon objectif de la période')} sur mon signet."]),
       ("Me concentrer", [f"{u('Cette période')}, je travaille {u('20 minutes')} {u('sans regarder mon téléphone')}, puis je prends {u('2 minutes')} de pause.",
                          f"{u('Aujourd’hui')}, je fais {u('2 blocs de 25 minutes')}, avec une minuterie, et je note la page où je suis rendu·e après chaque bloc."]),
       ("Me corriger", [f"{u('Cette semaine')}, je corrige {u('chaque page')} avec le corrigé et j'écris {u('pourquoi')} je me suis trompé·e pour {u('1 erreur')}.",
                        f"{u('D’ici vendredi')}, je refais {u('3 numéros ratés')} {u('sans regarder le corrigé')}."]),
       ("Demander de l'aide", [f"{u('D’ici vendredi')}, je pose {u('1 question par période')} avec ma recette : ce que j'ai essayé, où je bloque, ce que je pense.",
                               f"{u('Cette semaine')}, je montre {u('1 page')} à l'enseignant·e avant de passer à la section suivante."]),
       ("Avancer dans mon cahier", [f"{u('Cette semaine')}, je fais {u('4 pages')}, {u('une période à la fois')}, et je coche chaque page finie.",
                                    f"{u('D’ici la fin du mois')}, je termine {u('la section des fractions')} et je fais le petit test de fin de section."])]


def p2():
    blocs = "".join(f'''<div class="card" style="padding:9px 12px"><div class="h" style="color:{T};font-size:10pt;margin-bottom:3px">{titre}</div>
{"".join(f'<div style="display:flex;gap:7px;align-items:flex-start;font-size:9.7pt;line-height:1.6;margin-top:6px"><span style="width:12px;height:12px;border:1.5px solid {T};border-radius:3px;flex:none;margin-top:3px"></span><span>« {x} »</span></div>' for x in xs)}</div>''' for titre, xs in GEN)
    corps = f'''<div class="cap">{ico("idee", T)} <b>Mon objectif peut porter sur ma façon de travailler, pas seulement sur une notion.</b> Je coche celui qui me ressemble, puis je change les nombres pour qu'il soit à ma mesure.</div>
<div class="g2 mt" style="font-size:9.6pt">{blocs}</div>
<div class="card mt" style="border-left:5px solid {T}"><div class="h" style="color:{T}">{ico("cible", T)}<span>Le truc : je le mesure avec ce que j'ai sous la main</span></div>
<div class="g3" style="font-size:9pt"><div><b>Une minuterie</b> : 15 minutes sans arrêter, 2 blocs de 25 minutes.</div><div><b>Mon signet</b> : un crochet par essai, par question posée, par page finie.</div><div><b>Mon cahier</b> : la page où je commence, la page où je finis.</div></div></div>'''
    return page("2", "Mon objectif · Ma façon de travailler", "Des objectifs SMART pour mieux travailler", "Persévérer, commencer, me concentrer, me corriger, demander, avancer", corps, T, TL, 2)


def p3():
    ex = [("Les nombres naturels", T, TL, "Je veux mieux comprendre les grands nombres.", f"{u('Cette semaine', QD)}, je place {u('10 nombres de 6 chiffres', CB)} dans un tableau de position, {u('en écrivant les classes', MY)} : unités, milliers."),
          ("L'argent", VE, VEL, "Je veux être bon·ne avec l'argent.", f"{u('D’ici jeudi', QD)}, je rends la monnaie juste {u('sur 8 achats sur 10', CB)}, {u('en comptant à partir du prix', MY)} jusqu'au montant payé."),
          ("Les décimaux", OR, ORL, "Je veux arrêter de me tromper dans les virgules.", f"{u('Mardi et jeudi', QD)}, je fais {u('12 additions de décimaux', CB)} {u('en alignant les virgules', MY)} et je vérifie {u('chacune', CB)} à la calculatrice."),
          ("Les priorités d'opérations", VI, VIL, "Je veux comprendre les priorités.", f"{u('D’ici vendredi', QD)}, je réussis {u('8 chaînes d’opérations sur 10', CB)}, {u('en encerclant d’abord les parenthèses, puis × et ÷', MY)}."),
          ("Les fractions", AMB, AMBL, "Je veux comprendre les fractions.", f"{u('Cette semaine', QD)}, je réussis {u('4 soustractions de fractions sur 5', CB)}, {u('en trouvant le même dénominateur avec un dessin', MY)}."),
          ("Les exposants et les racines", BL, BLL, "Je veux savoir mes racines carrées.", f"{u('D’ici lundi', QD)}, je connais {u('les carrés de 1 à 12', CB)} par cœur, {u('avec 5 minutes de cartes éclair par jour', MY)}."),
          ("Les équations", VE, VEL, "Je veux réussir les équations.", f"{u('D’ici la fin du mois', QD)}, je résous {u('5 équations seul·e', CB)} et je {u('vérifie chacune en remplaçant x', MY)}.")]
    rows = "".join(f'''<tr><td style="width:23%"><span class="tag" style="color:{T};font-size:7.6pt">{n}</span></td><td style="width:26%;color:#5B6475;font-size:9.2pt">« {f} »</td>
<td style="font-size:9.8pt;line-height:1.75">« {s} »</td></tr>''' for n, c, bg, f, s in ex)
    moyens = ["Je fais un dessin : rectangle, droite numérique, tableau de position.", "Je refais seulement les questions ratées.", "Je vérifie à la calculatrice ou en remplaçant x.",
              "Je relis l'exemple de mon cahier avant de commencer.", "Je demande avec ma recette : ce que j'ai essayé, où je bloque, ce que je pense.", "Je fais 10 minutes par jour plutôt qu'une heure le vendredi."]
    coche = "".join(f'<span style="display:inline-flex;align-items:center;gap:4px;margin-right:12px"><span style="width:13px;height:13px;border:1.5px solid {c};border-radius:3px;display:inline-block"></span><b style="color:{c}">{l}</b></span>' for l, m, q, d, c, bg in L5)
    corps = f'''<div class="cap">{ico("idee", T)} <b>Je choisis la ligne de ma notion, je change les nombres et le moyen pour qu'ils me ressemblent.</b> Les mots en bleu répondent à Quand ? Quoi ? Combien ? Avec quoi ?</div>
<div class="card mt" style="padding:6px 10px"><table><tr><th>Ma notion</th><th>Flou</th><th>SMART</th></tr>{rows}</table></div>
<div class="g2 mt"><div class="card t" style="--k:{TL}"><div class="h" style="color:{T}">{ico("crayon", T)}<span>Des idées de moyens</span></div><ul style="font-size:9.4pt">{"".join(f"<li>{m}</li>" for m in moyens)}</ul></div>
<div class="card" style="border:1.8px solid {T}"><div class="h" style="color:{T}">{ico("cible", T)}<span>Mon objectif SMART à moi</span></div>
<div style="font-size:8.6pt;color:#5B6475">Ma notion : ______________________ Date : ____________</div><div class="lines" style="min-height:115px;margin-top:4px"></div>
<div style="font-size:8.6pt;margin-top:6px">Je vérifie : {coche}</div><div style="font-size:8.6pt;margin-top:6px">Vendredi : <b style="color:{T}">atteint</b> ☐ <b style="color:{VI}">presque</b> ☐ <b style="color:#5B6475">loin</b> ☐</div></div></div>'''
    return page("3", "Mon objectif · Une notion", "Des objectifs SMART pour chaque notion", "Je pars d'un exemple et je l'ajuste à ma section", corps, T, TL, 3)


if __name__ == "__main__":
    out = os.path.join(R, "Outil_Mes-objectifs-SMART_math-FBC.pdf")
    h = "/tmp/claude-0/pps/fbc_smart.html"
    open(h, "w").write(f"<!doctype html><html lang='fr-CA'><head><meta charset='utf-8'><title>Mes objectifs SMART</title><style>{CSS}</style></head><body>{p1()}{p2()}{p3()}</body></html>")
    subprocess.run(["node", os.path.join(Z, "rendre.js"), h, out], check=True)
