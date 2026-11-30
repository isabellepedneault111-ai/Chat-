"""Outil élève « Mes objectifs SMART en français », même gabarit que celui de math FBC.
Usage : python3 fra_smart.py -> ../Outil_Mes-objectifs-SMART_francais.pdf"""
import os, subprocess
from aide_memoire import CSS, ico, card, T, TL, VI, VIL, OR, RO, VE, VEL, R, Z
from fbc_smart import u, AMB, QD, CB, QU, MY, L5 as L5M

L5 = [L5M[0][:3] + ("Quelle notion ? Lecture, accords, homophones ?",) + L5M[0][4:],
      L5M[1][:3] + ("Un nombre que je peux compter : 8 accords sur 10, 1 texte.",) + L5M[1][4:],
      L5M[2], L5M[3][:3] + ("Mon moyen : une flèche, mon dictionnaire, relire à voix basse.",) + L5M[3][4:], L5M[4]]


def page(no, kick, titre, sous, corps, c, cl, n):
    return f'''<section class="page" style="--c:{c};--cl:{cl}"><div class="top"><div class="badge"><small>OUTIL</small><b>{no}</b></div>
<div><div class="kick">{kick}</div><h1>{titre}</h1><div class="sous">{sous}</div></div><div class="meta">Français<br><b>Mon objectif</b><br>Qui tient la manette ?</div></div>{corps}
<div class="foot"><span>CFGA De La Jonquière · Qui tient la manette ? · Français</span><span>Mes objectifs SMART · {n}/2</span></div></section>'''


def p1():
    lettres = "".join(f'''<div style="background:{bg};border-radius:10px;padding:8px 9px;border-top:4px solid {c}">
<div style="display:flex;align-items:center;gap:6px"><span class="num" style="background:{c};width:24px;height:24px;font-size:11pt">{l}</span><b style="color:{c};font-size:10pt">{m}</b></div>
<div style="font-weight:800;font-size:9.4pt;margin-top:4px">{q}</div><div style="font-size:8.4pt;color:#3B4257;margin-top:2px">{d}</div></div>''' for l, m, q, d, c, bg in L5)
    trans = f'''<div class="g21" style="align-items:stretch">
<div style="border:1.5px dashed #9AA3B5;border-radius:12px;padding:10px 13px;display:flex;flex-direction:column;justify-content:center">
<div class="tag" style="color:#5B6475">Flou</div><div style="font-size:12pt;font-weight:700;color:#5B6475;margin-top:3px">« Je veux faire moins de fautes. »</div>
<ul style="font-size:8.6pt;color:#5B6475;margin-top:5px"><li>Quelles fautes ? Il y en a de toutes sortes.</li><li>Moins, c'est combien ? Je ne peux pas le compter.</li><li>Pas de date et aucun moyen.</li></ul></div>
<div style="border:1.8px solid {VE};border-radius:12px;padding:10px 13px;background:#fff">
<div class="tag" style="color:{VE}">SMART</div>
<div style="font-size:11.4pt;font-weight:700;line-height:1.75;margin-top:2px">« {u("D'ici vendredi", QD)}, dans mon texte, je réussis {u("8 accords sur 10", CB)} {u("entre le sujet et le verbe", QU)}, {u("en encerclant le sujet et en traçant une flèche vers le verbe", MY)}. »</div>
<div style="font-size:8.4pt;color:#3B4257;margin-top:3px">{u("Atteignable", AMB)} : la semaine passée, j'en réussissais 5 sur 10.</div></div></div>'''
    fleche = f'''<svg viewBox="0 0 300 74" width="100%" height="70"><g font-family="Inter" font-size="15" fill="#1A1F36">
<text x="6" y="52">Les</text><ellipse cx="80" cy="47" rx="34" ry="15" fill="none" stroke="{VI}" stroke-width="2"/><text x="52" y="52" font-weight="800">élèves</text>
<text x="122" y="52" fill="#5B6475">du centre</text><text x="206" y="52" font-weight="800">arrivent</text>
<path d="M84 31 C 110 4, 200 4, 232 32" fill="none" stroke="{VI}" stroke-width="2.2"/><path d="M226 24 L233 34 L221 33" fill="none" stroke="{VI}" stroke-width="2.2" stroke-linecap="round"/>
<text x="236" y="72" font-size="10" fill="{VI}" font-weight="700" text-anchor="middle">pluriel → -ent</text></g></svg>'''
    pieges = f'''<ul style="font-size:9pt"><li><b>« Être meilleur·e en français »</b> est trop large. Je choisis <b>une notion</b>.</li>
<li><b>« Lire plus »</b> ne se compte pas. J'écris <b>« 1 texte mardi et jeudi »</b>.</li><li><b>« Bientôt »</b> n'est pas une date. J'écris <b>un jour</b>.</li>
<li>Un objectif sans moyen, c'est un souhait. J'ajoute <b>« en… »</b> ou <b>« avec… »</b>.</li></ul>'''
    corps = f'''<div class="cap">{ico("cible", T)} <b>Un objectif SMART, c'est une phrase que je peux vérifier.</b> Vendredi, je regarde mon texte ou ma feuille et je sais si je l'ai atteint, sans me demander « j'imagine que oui ».</div>
<div class="card mt"><div class="h" style="color:#1A1F36">{ico("logique", "#1A1F36")}<span>Les 5 lettres</span></div><div style="display:grid;grid-template-columns:repeat(5,1fr);gap:7px">{lettres}</div></div>
<div class="card mt"><div class="h" style="color:{VE}">{ico("escalier", VE)}<span>Du flou au SMART</span></div>{trans}</div>
<div class="g2 mt">{card("Mon moyen peut être une flèche", "crayon", VI, VIL, fleche + '<div style="font-size:8.6pt">J\'encercle le sujet, je saute les mots qui le séparent du verbe et je trace la flèche. Sujet au pluriel : le verbe aussi.</div>')}
<div class="card t" style="--k:#F2F3F5"><div class="h" style="color:{RO}">{ico("attention", RO)}<span>Pièges fréquents</span></div>{pieges}</div></div>
<div class="card mt" style="border-left:5px solid {OR}"><div class="h" style="color:{OR}">{ico("horloge", OR)}<span>Le vendredi : je vérifie</span></div>
<div class="g3" style="font-size:9pt"><div><b style="color:{VE}">Atteint</b> : je monte d'une marche. 8 sur 10 devient 9 sur 10, ou je passe à la notion suivante.</div>
<div><b style="color:{AMB}">Presque</b> : je garde le même objectif une semaine de plus. Pas encore, c'est normal.</div><div><b style="color:{VI}">Loin</b> : mon objectif était trop gros. Je le coupe en deux et je change mon moyen.</div></div></div>'''
    return page("1", "Mon objectif · Je choisis", "Mes objectifs SMART en français", "Une phrase claire, que je peux vérifier à la fin de la semaine", corps, T, TL, 1)


def p2():
    ex = [("La lecture", T, "Je veux mieux comprendre ce que je lis.", f"{u('Mardi et jeudi', QD)}, je lis {u('1 texte court', CB)} et je {u('surligne l’idée principale de chaque paragraphe', MY)} avant de répondre aux questions."),
          ("Le vocabulaire", VE, "Je veux connaître plus de mots.", f"{u('Cette semaine', QD)}, je cherche {u('5 mots inconnus', CB)} {u('dans le dictionnaire', MY)} et je les réutilise dans une phrase à moi."),
          ("La phrase", OR, "Je veux faire de meilleures phrases.", f"{u('D’ici vendredi', QD)}, j'écris {u('10 phrases', CB)} qui ont toutes {u('un sujet, un verbe et un point', QU)}, {u('en relisant chacune à voix basse', MY)}."),
          ("Les accords dans le groupe du nom", VI, "Je veux arrêter d'oublier les s.", f"{u('Cette semaine', QD)}, j'accorde {u('8 groupes du nom sur 10', CB)}, {u('en traçant une flèche du nom vers le déterminant et l’adjectif', MY)}."),
          ("Les homophones", AMB, "Je mélange « a » et « à ».", f"{u('D’ici jeudi', QD)}, je réussis {u('9 phrases sur 10', CB)} avec {u('« a » ou « à »', QU)}, {u('en essayant de remplacer par « avait »', MY)}."),
          ("La conjugaison", T, "Je veux savoir conjuguer.", f"{u('D’ici lundi', QD)}, je connais {u('avoir et être au présent', CB)} par cœur, {u('avec 5 minutes de cartes éclair par jour', MY)}."),
          ("Le texte", VE, "Je veux écrire un meilleur texte.", f"{u('D’ici la fin du mois', QD)}, j'écris {u('un texte de 3 paragraphes', CB)}, avec {u('un mot de liaison au début de chacun', QU)}, et {u('je le révise avec ma grille', MY)}.")]
    rows = "".join(f'''<tr><td style="width:23%"><span class="tag" style="color:{c};font-size:7.6pt">{n}</span></td><td style="width:26%;color:#5B6475;font-size:9.2pt">« {f} »</td>
<td style="font-size:9.8pt;line-height:1.75">« {s} »</td></tr>''' for n, c, f, s in ex)
    moyens = ["Je relis mon texte à voix basse, une phrase à la fois.", "Je fais une relecture par sorte d'erreur : d'abord les accords, puis les homophones.",
              "Je remplace pour vérifier : « a » par « avait », « et » par « et puis », « son » par « mon ».", "Je cherche dans le dictionnaire ou le conjugueur.",
              "Je demande avec ma recette : ce que j'ai essayé, où je bloque, ce que je pense.", "Je lis 10 minutes par jour plutôt qu'une heure le vendredi."]
    coche = "".join(f'<span style="display:inline-flex;align-items:center;gap:4px;margin-right:12px"><span style="width:13px;height:13px;border:1.5px solid {c};border-radius:3px;display:inline-block"></span><b style="color:{c}">{l}</b></span>' for l, m, q, d, c, bg in L5)
    corps = f'''<div class="cap">{ico("idee", T)} <b>Je choisis la ligne de ma notion, je change les nombres et le moyen pour qu'ils me ressemblent.</b> Les couleurs montrent où se cache chaque lettre.</div>
<div style="display:flex;gap:14px;font-size:8.4pt;margin-top:7px;flex-wrap:wrap">{"".join(f'<span>{u(m, c)}</span>' for m, c in [("Quand", QD), ("Combien", CB), ("Quoi, exactement", QU), ("Mon moyen", MY)])}</div>
<div class="card mt" style="padding:6px 10px"><table><tr><th>Ma notion</th><th>Flou</th><th>SMART</th></tr>{rows}</table></div>
<div class="g2 mt"><div class="card t" style="--k:{VIL}"><div class="h" style="color:{VI}">{ico("crayon", VI)}<span>Des idées de moyens</span></div><ul style="font-size:9.2pt">{"".join(f"<li>{m}</li>" for m in moyens)}</ul></div>
<div class="card" style="border:1.8px solid {T}"><div class="h" style="color:{T}">{ico("cible", T)}<span>Mon objectif SMART à moi</span></div>
<div style="font-size:8.6pt;color:#5B6475">Ma notion : ______________________ Date : ____________</div><div class="lines" style="min-height:115px;margin-top:4px"></div>
<div style="font-size:8.6pt;margin-top:6px">Je vérifie : {coche}</div><div style="font-size:8.6pt;margin-top:6px">Vendredi : <b style="color:{VE}">atteint</b> ☐ <b style="color:{AMB}">presque</b> ☐ <b style="color:{VI}">loin</b> ☐</div></div></div>'''
    return page("2", "Mon objectif · Des exemples", "Des objectifs SMART pour chaque notion", "Je pars d'un exemple et je l'ajuste à ma section", corps, VE, VEL, 2)


if __name__ == "__main__":
    out = os.path.join(R, "Outil_Mes-objectifs-SMART_francais.pdf")
    h = "/tmp/claude-0/pps/fra_smart.html"
    open(h, "w").write(f"<!doctype html><html lang='fr-CA'><head><meta charset='utf-8'><title>Mes objectifs SMART</title><style>{CSS}</style></head><body>{p1()}{p2()}</body></html>")
    subprocess.run(["node", os.path.join(Z, "rendre.js"), h, out], check=True)
