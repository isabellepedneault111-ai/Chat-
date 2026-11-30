"""Outil élève « Mes objectifs SMART en math » pour la classe de math FBC, au style des feuilles d'outils de la trousse de maths.
Usage : python3 fbc_smart.py -> ../Outil_Mes-objectifs-SMART_math-FBC.pdf"""
import os, subprocess
from aide_memoire import CSS, ico, fr, card, T, TL, BL, BLL, VI, VIL, OR, ORL, RO, ROL, VE, VEL, JA, JAL, R, Z

AMB, AMBL = "#C2410C", "#FFEDD5"
QD, QDL = "#A16207", "#FEF3C7"   # Quand
CB, CBL = "#15803D", "#DCFCE7"   # Combien
QU, QUL = "#1D4ED8", "#DBEAFE"   # Quoi
MY, MYL = "#0E7490", "#CFFAFE"   # Moyen
LIGHT = {QD: QDL, CB: CBL, QU: QUL, MY: MYL, AMB: AMBL}
L5 = [("S", "Spécifique", "Quoi, au juste ?", "Quelle notion ? Quel type de question ?", QU, QUL),
      ("M", "Mesurable", "Combien ?", "Un nombre que je peux compter : 8 sur 10, 2 pages.", CB, CBL),
      ("A", "Atteignable", "Un pas de plus", "Un peu plus que ce que je réussis déjà, pas dix fois plus.", AMB, AMBL),
      ("R", "Réaliste", "Avec quoi ?", "Mon moyen : un dessin, ma calculatrice, une vérification.", MY, MYL),
      ("T", "Temporel", "Quand ?", "Une date ou un moment : d'ici vendredi, mardi et jeudi.", QD, QDL)]


def u(txt, c):
    return f'<span style="background:{LIGHT.get(c, "#EEF2FB")};border-bottom:2.5px solid {c};padding:0 2px;border-radius:3px">{txt}</span>'


def page(no, kick, titre, sous, corps, c, cl, n):
    return f'''<section class="page" style="--c:{c};--cl:{cl}"><div class="top"><div class="badge"><small>OUTIL</small><b>{no}</b></div>
<div><div class="kick">{kick}</div><h1>{titre}</h1><div class="sous">{sous}</div></div><div class="meta">Math<br><b>Mon objectif</b><br>Qui tient la manette ?</div></div>{corps}
<div class="foot"><span>CFGA De La Jonquière · Qui tient la manette ? · Math</span><span>Mes objectifs SMART · {n}/2</span></div></section>'''


def p1():
    lettres = "".join(f'''<div style="background:{bg};border-radius:10px;padding:8px 9px;border-top:4px solid {c}">
<div style="display:flex;align-items:center;gap:6px"><span class="num" style="background:{c};width:24px;height:24px;font-size:11pt">{l}</span><b style="color:{c};font-size:10pt">{m}</b></div>
<div style="font-weight:800;font-size:9.4pt;margin-top:4px">{q}</div><div style="font-size:8.4pt;color:#3B4257;margin-top:2px">{d}</div></div>''' for l, m, q, d, c, bg in L5)
    trans = f'''<div class="g21" style="align-items:stretch">
<div style="border:1.5px dashed #9AA3B5;border-radius:12px;padding:10px 13px;display:flex;flex-direction:column;justify-content:center">
<div class="tag" style="color:#5B6475">Flou</div><div style="font-size:12pt;font-weight:700;color:#5B6475;margin-top:3px">« Je veux être meilleur·e en fractions. »</div>
<ul style="font-size:8.6pt;color:#5B6475;margin-top:5px"><li>Meilleur·e comment ? Je ne peux pas le compter.</li><li>Pas de date : ça peut durer toute l'année.</li><li>Aucun moyen : je ferai quoi de différent ?</li></ul></div>
<div style="border:1.8px solid {VE};border-radius:12px;padding:10px 13px;background:#fff">
<div class="tag" style="color:{VE}">SMART</div>
<div style="font-size:11.4pt;font-weight:700;line-height:1.75;margin-top:2px">« {u("D'ici vendredi", QD)}, je réussis {u("8 additions de fractions sur 10", CB)} {u("à dénominateurs différents", QU)}, {u("en dessinant le rectangle quand je bloque", MY)}. »</div>
<div style="font-size:8.4pt;color:#3B4257;margin-top:3px">{u("Atteignable", AMB)} : la semaine passée, j'en réussissais 5 sur 10.</div></div></div>'''
    rect = f'''<svg viewBox="0 0 240 64" width="100%" height="58"><g font-family="Inter" font-size="9" fill="#3B4257">
<rect x="4" y="6" width="228" height="20" rx="3" fill="#fff" stroke="{T}" stroke-width="1.5"/>{"".join(f'<rect x="{4 + i * 38}" y="6" width="38" height="20" fill="{TL if i < 3 else "#fff"}" stroke="{T}" stroke-width="1"/>' for i in range(6))}
<rect x="4" y="34" width="228" height="20" rx="3" fill="#fff" stroke="{OR}" stroke-width="1.5"/>{"".join(f'<rect x="{4 + i * 38}" y="34" width="38" height="20" fill="{ORL if i < 2 else "#fff"}" stroke="{OR}" stroke-width="1"/>' for i in range(6))}</g></svg>'''
    pieges = f'''<ul style="font-size:9pt"><li><b>« Comprendre »</b> ne se compte pas. Je le remplace par <b>« réussir 4 sur 5 »</b>.</li>
<li><b>« Finir mon cahier »</b> est trop gros. Je choisis <b>une section</b> ou <b>2 pages</b>.</li><li><b>« Bientôt »</b> n'est pas une date. J'écris <b>un jour</b>.</li>
<li>Un objectif sans moyen, c'est un souhait. J'ajoute <b>« en… »</b> ou <b>« avec… »</b>.</li></ul>'''
    corps = f'''<div class="cap">{ico("cible", T)} <b>Un objectif SMART, c'est une phrase que je peux vérifier.</b> Vendredi, je regarde ma feuille et je sais si je l'ai atteint, sans me demander « j'imagine que oui ».</div>
<div class="card mt"><div class="h" style="color:#1A1F36">{ico("logique", "#1A1F36")}<span>Les 5 lettres</span></div><div style="display:grid;grid-template-columns:repeat(5,1fr);gap:7px">{lettres}</div></div>
<div class="card mt"><div class="h" style="color:{VE}">{ico("escalier", VE)}<span>Du flou au SMART</span></div>{trans}</div>
<div class="g2 mt">{card("Mon moyen peut être un dessin", "crayon", VI, VIL, rect + f'<div style="font-size:8.6pt">Un tout coupé en 6 parts égales : 3 parts, c\'est {fr(1, 2, s="8pt")}, 2 parts, c\'est {fr(1, 3, s="8pt")}. Ensemble : {fr(5, 6, s="8pt")}.</div>')}
<div class="card t" style="--k:#F2F3F5"><div class="h" style="color:{RO}">{ico("attention", RO)}<span>Pièges fréquents</span></div>{pieges}</div></div>
<div class="card mt" style="border-left:5px solid {OR}"><div class="h" style="color:{OR}">{ico("horloge", OR)}<span>Le vendredi : je vérifie</span></div>
<div class="g3" style="font-size:9pt"><div><b style="color:{VE}">Atteint</b> : je monte d'une marche. 8 sur 10 devient 9 sur 10, ou je passe à la notion suivante.</div>
<div><b style="color:{AMB}">Presque</b> : je garde le même objectif une semaine de plus. Pas encore, c'est normal.</div><div><b style="color:{VI}">Loin</b> : mon objectif était trop gros. Je le coupe en deux et je change mon moyen.</div></div></div>'''
    return page("1", "Mon objectif · Je choisis", "Mes objectifs SMART en math", "Une phrase claire, que je peux vérifier à la fin de la semaine", corps, T, TL, 1)


def p2():
    ex = [("Les nombres naturels", T, TL, "Je veux mieux comprendre les grands nombres.", f"{u('Cette semaine', QD)}, je place {u('10 nombres de 6 chiffres', CB)} dans un tableau de position, {u('en écrivant les classes', MY)} : unités, milliers."),
          ("L'argent", VE, VEL, "Je veux être bon·ne avec l'argent.", f"{u('D’ici jeudi', QD)}, je rends la monnaie juste {u('sur 8 achats sur 10', CB)}, {u('en comptant à partir du prix', MY)} jusqu'au montant payé."),
          ("Les décimaux", OR, ORL, "Je veux arrêter de me tromper dans les virgules.", f"{u('Mardi et jeudi', QD)}, je fais {u('12 additions de décimaux', CB)} {u('en alignant les virgules', MY)} et je vérifie {u('chacune', CB)} à la calculatrice."),
          ("Les priorités d'opérations", VI, VIL, "Je veux comprendre les priorités.", f"{u('D’ici vendredi', QD)}, je réussis {u('8 chaînes d’opérations sur 10', CB)}, {u('en encerclant d’abord les parenthèses, puis × et ÷', MY)}."),
          ("Les fractions", AMB, AMBL, "Je veux comprendre les fractions.", f"{u('Cette semaine', QD)}, je réussis {u('4 soustractions de fractions sur 5', CB)}, {u('en trouvant le même dénominateur avec un dessin', MY)}."),
          ("Les exposants et les racines", BL, BLL, "Je veux savoir mes racines carrées.", f"{u('D’ici lundi', QD)}, je connais {u('les carrés de 1 à 12', CB)} par cœur, {u('avec 5 minutes de cartes éclair par jour', MY)}."),
          ("Les équations", VE, VEL, "Je veux réussir les équations.", f"{u('D’ici la fin du mois', QD)}, je résous {u('5 équations seul·e', CB)} et je {u('vérifie chacune en remplaçant x', MY)}.")]
    rows = "".join(f'''<tr><td style="width:23%"><span class="tag" style="color:{c};font-size:7.6pt">{n}</span></td><td style="width:26%;color:#5B6475;font-size:9.2pt">« {f} »</td>
<td style="font-size:9.8pt;line-height:1.75">« {s} »</td></tr>''' for n, c, bg, f, s in ex)
    moyens = ["Je fais un dessin : rectangle, droite numérique, tableau de position.", "Je refais seulement les questions ratées.", "Je vérifie à la calculatrice ou en remplaçant x.",
              "Je relis l'exemple de mon cahier avant de commencer.", "Je demande avec ma recette : ce que j'ai essayé, où je bloque, ce que je pense.", "Je fais 10 minutes par jour plutôt qu'une heure le vendredi."]
    coche = "".join(f'<span style="display:inline-flex;align-items:center;gap:4px;margin-right:12px"><span style="width:13px;height:13px;border:1.5px solid {c};border-radius:3px;display:inline-block"></span><b style="color:{c}">{l}</b></span>' for l, m, q, d, c, bg in L5)
    corps = f'''<div class="cap">{ico("idee", T)} <b>Je choisis la ligne de ma notion, je change les nombres et le moyen pour qu'ils me ressemblent.</b> Les couleurs montrent où se cache chaque lettre.</div>
<div style="display:flex;gap:14px;font-size:8.4pt;margin-top:7px;flex-wrap:wrap">{"".join(f'<span>{u(m, c)}</span>' for m, c in [("Quand", QD), ("Combien", CB), ("Quoi, exactement", QU), ("Mon moyen", MY)])}</div>
<div class="card mt" style="padding:6px 10px"><table><tr><th>Ma notion</th><th>Flou</th><th>SMART</th></tr>{rows}</table></div>
<div class="g2 mt"><div class="card t" style="--k:{VIL}"><div class="h" style="color:{VI}">{ico("crayon", VI)}<span>Des idées de moyens</span></div><ul style="font-size:9.4pt">{"".join(f"<li>{m}</li>" for m in moyens)}</ul></div>
<div class="card" style="border:1.8px solid {T}"><div class="h" style="color:{T}">{ico("cible", T)}<span>Mon objectif SMART à moi</span></div>
<div style="font-size:8.6pt;color:#5B6475">Ma notion : ______________________ Date : ____________</div><div class="lines" style="min-height:115px;margin-top:4px"></div>
<div style="font-size:8.6pt;margin-top:6px">Je vérifie : {coche}</div><div style="font-size:8.6pt;margin-top:6px">Vendredi : <b style="color:{VE}">atteint</b> ☐ <b style="color:{AMB}">presque</b> ☐ <b style="color:{VI}">loin</b> ☐</div></div></div>'''
    return page("2", "Mon objectif · Des exemples", "Des objectifs SMART pour chaque notion", "Je pars d'un exemple et je l'ajuste à ma section", corps, VE, VEL, 2)


if __name__ == "__main__":
    out = os.path.join(R, "Outil_Mes-objectifs-SMART_math-FBC.pdf")
    h = "/tmp/claude-0/pps/fbc_smart.html"
    open(h, "w").write(f"<!doctype html><html lang='fr-CA'><head><meta charset='utf-8'><title>Mes objectifs SMART</title><style>{CSS}</style></head><body>{p1()}{p2()}</body></html>")
    subprocess.run(["node", os.path.join(Z, "rendre.js"), h, out], check=True)
