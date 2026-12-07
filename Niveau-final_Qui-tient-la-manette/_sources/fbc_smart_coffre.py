"""Coffre à outils SMART, math FBC : 16 cartes à découper (2 pages), un seul jeu par classe.
L'élève pioche une carte, change les nombres et recopie sa phrase sur son signet.
Usage : python3 fbc_smart_coffre.py -> ../Coffre-a-outils_Objectifs-SMART_math-FBC.pdf"""
import os, subprocess
from aide_memoire import ico, IC, T, TL, R, Z
from fbc_smart import u

IC.setdefault("coffre", '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M8 8V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/><path d="M11 12h2v3h-2z"/>')
ENC = "#1A1F36"
GR = "#5B6475"

CSS = f"""@page{{size:8.5in 11in;margin:0}}*{{box-sizing:border-box}}html,body{{margin:0}}
body{{font-family:Inter,sans-serif;color:{ENC};font-size:9.4pt;line-height:1.42;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.page{{width:8.5in;height:11in;padding:.26in .25in .34in;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:repeat(4,minmax(0,1fr));page-break-after:always}}
.c{{border:1px dashed #9AA3B5;padding:.13in .17in;display:flex;flex-direction:column;overflow:hidden;position:relative}}
.hd{{display:flex;align-items:center;gap:7px;border-bottom:2px solid {T};padding-bottom:4px}}
.hd small{{font-size:6.8pt;letter-spacing:.14em;font-weight:800;color:{T};display:block}}
.hd b{{font-size:12pt;line-height:1.1}}
.no{{margin-left:auto;background:{T};color:#fff;border-radius:6px;font-weight:800;font-size:8pt;padding:2px 6px}}
.flou{{font-size:8.4pt;color:{GR};margin-top:5px}} .flou s{{text-decoration-color:{GR}}}
.ex{{display:flex;gap:6px;align-items:flex-start;line-height:1.5;margin-top:5px}}
.bx{{width:11px;height:11px;border:1.5px solid {T};border-radius:3px;flex:none;margin-top:3px}}
.pied{{margin-top:auto;font-size:7.6pt;color:{GR};border-top:1px solid #E3E7EF;padding-top:3px;display:flex;justify-content:space-between}}
.num{{display:inline-flex;align-items:center;justify-content:center;border-radius:6px;background:{T};color:#fff;font-weight:900;width:20px;height:20px;font-size:10pt;flex:none}}
"""

FACON = [("cible", "Persévérer", "Je veux lâcher moins vite.",
          [f"{u('Cette période')}, je reste {u('15 minutes')} sur un exercice difficile {u('sans arrêter')}, en essayant {u('2 façons')} avant de demander de l'aide.",
           f"{u('Aujourd’hui')}, quand je bloque, je fais {u('3 essais')} : je relis, je dessine, je regarde l'exemple."]),
         ("drapeau", "Commencer", "Je veux me mettre au travail plus vite.",
          [f"{u('Chaque période cette semaine')}, je commence {u('dans les 5 premières minutes')}, sans attendre qu'on vienne me voir.",
           f"{u('En arrivant')}, j'ouvre mon cahier à ma page et j'écris {u('ma page d’arrivée')} sur mon signet."]),
         ("horloge", "Me concentrer", "Je veux être moins dans la lune.",
          [f"{u('Cette période')}, je travaille {u('20 minutes')} {u('téléphone dans mon sac')}, puis je prends {u('2 minutes')} de pause.",
           f"{u('Aujourd’hui')}, je fais {u('2 blocs de 25 minutes')} avec une minuterie et je note ma page après chaque bloc."]),
         ("loupe", "Me corriger", "Je veux faire moins d'erreurs.",
          [f"{u('Cette semaine')}, je corrige {u('chaque page')} et j'écris {u('pourquoi')} je me suis trompé·e pour {u('1 erreur')}.",
           f"{u('D’ici vendredi')}, je refais {u('3 numéros ratés')} {u('sans regarder le corrigé')}."]),
         ("groupe", "Demander de l'aide", "Je veux oser demander.",
          [f"{u('Cette semaine')}, je pose {u('1 question par période')}, en montrant {u('ce que j’ai déjà essayé')}.",
           f"{u('Aujourd’hui')}, j'essaie {u('2 façons')} seul·e, puis je lève la main {u('au lieu de rester bloqué·e')}."]),
         ("escalier", "Avancer dans mon cahier", "Je veux avancer plus vite.",
          [f"{u('Cette semaine')}, je fais {u('4 pages')}, {u('une période à la fois')}, et je coche chaque page finie.",
           f"{u('D’ici la fin du mois')}, je termine {u('ma section')} et je fais le petit test de fin de section."])]

NOTIONS = [("Les nombres naturels", "Je veux comprendre les grands nombres.",
            f"{u('Cette semaine')}, je place {u('10 nombres de 6 chiffres')} dans un tableau de position, {u('en écrivant les classes')}.",
            f"{u('Aujourd’hui')}, je lis {u('5 grands nombres')} à voix basse et je les écris en lettres {u('sans erreur')}."),
           ("L'argent", "Je veux être bon·ne avec l'argent.",
            f"{u('D’ici jeudi')}, je rends la monnaie juste {u('sur 8 achats sur 10')}, {u('en comptant à partir du prix')}.",
            f"{u('Cette semaine')}, je fais {u('1 budget d’épicerie')} de 50 $ et je vérifie le total {u('à la calculatrice')}."),
           ("Les décimaux", "Je veux arrêter de me tromper dans les virgules.",
            f"{u('Mardi et jeudi')}, je fais {u('12 additions de décimaux')} {u('en alignant les virgules')} et je vérifie à la calculatrice.",
            f"{u('D’ici vendredi')}, je classe {u('10 décimaux')} en ordre {u('en ajoutant des zéros')} pour avoir le même nombre de chiffres."),
           ("Les priorités d'opérations", "Je veux comprendre les priorités.",
            f"{u('D’ici vendredi')}, je réussis {u('8 chaînes d’opérations sur 10')}, {u('en encerclant d’abord les parenthèses')}.",
            f"{u('Aujourd’hui')}, je recopie {u('la règle des priorités')} sur mon signet et je l'utilise pour {u('5 numéros')}."),
           ("Les fractions", "Je veux comprendre les fractions.",
            f"{u('Cette semaine')}, je réussis {u('4 additions de fractions sur 5')}, {u('en dessinant un rectangle')} quand je bloque.",
            f"{u('D’ici jeudi')}, je simplifie {u('10 fractions')} {u('en cherchant le plus grand diviseur')}."),
           ("Les exposants et les racines", "Je veux savoir mes racines carrées.",
            f"{u('D’ici lundi')}, je connais {u('les carrés de 1 à 12')} par cœur, {u('avec 5 minutes de cartes éclair par jour')}.",
            f"{u('Cette période')}, je calcule {u('6 puissances')} et je vérifie {u('chacune')} à la calculatrice."),
           ("Les équations", "Je veux réussir les équations.",
            f"{u('D’ici la fin du mois')}, je résous {u('5 équations seul·e')} et je {u('vérifie chacune en remplaçant x')}.",
            f"{u('Cette semaine')}, je fais {u('3 équations par période')} en écrivant {u('une étape par ligne')}.")]


def carte(ic, kick, titre, corps, no):
    return f'''<div class="c"><div class="hd">{ico(ic, T)}<div><small>{kick}</small><b>{titre}</b></div><span class="no">{no}</span></div>{corps}
<div class="pied"><span>Coffre à outils SMART · Math</span><span>Je change les nombres à ma mesure.</span></div></div>'''


def ex(x):
    return f'<div class="ex"><span class="bx"></span><span>« {x} »</span></div>'


cards = []
# 1 · mode d'emploi
L5 = [("S", "Quoi, au juste ?"), ("M", "Combien ?"), ("A", "Un pas de plus ?"), ("R", "Avec quoi ?"), ("T", "Quand ?")]
cards.append(carte("coffre", "MODE D'EMPLOI", "Je pioche, j'ajuste, je recopie",
                   '<div style="margin-top:6px;line-height:1.55"><div><b>1.</b> Je pioche la carte qui me ressemble.</div><div><b>2.</b> Je change les nombres et le moyen.</div><div><b>3.</b> Je recopie ma phrase sur mon signet.</div><div><b>4.</b> Je remets la carte dans le coffre.</div></div>'
                   '<div style="display:flex;gap:5px;margin-top:7px;flex-wrap:wrap">' + "".join(f'<span style="display:inline-flex;align-items:center;gap:3px;font-size:8pt"><span class="num">{l}</span>{q}</span>' for l, q in L5) + "</div>", "0"))
for i, (ic, t, f, xs) in enumerate(FACON, 1):
    cards.append(carte(ic, "MA FAÇON DE TRAVAILLER", t, f'<div class="flou">Flou : <s>« {f} »</s></div>' + "".join(ex(x) for x in xs), str(i)))
cards.append(carte("crayon", "AVEC QUOI ?", "Des idées de moyens",
                   '<ul style="margin:6px 0 0;padding-left:15px;line-height:1.5"><li>Je fais un dessin : rectangle, droite, tableau.</li><li>Je relis l\'exemple du cahier avant de commencer.</li>'
                   '<li>Je vérifie à la calculatrice ou en remplaçant x.</li><li>Je refais seulement les questions ratées.</li><li>Je fais 10 minutes par jour plutôt qu\'une heure le vendredi.</li></ul>', "7"))
for i, (t, f, s, s2) in enumerate(NOTIONS, 8):
    cards.append(carte("logique", "UNE NOTION", t, f'<div class="flou">Flou : <s>« {f} »</s></div>' + ex(s) + ex(s2) +
                       '<div style="margin-top:6px;font-size:8.4pt;color:#3B4257">À ma mesure : je regarde ce que je réussis déjà, puis j\'ajoute <b>un pas</b>.</div>', str(i)))
cards.append(carte("ok", "LE VENDREDI", "Je vérifie mon objectif",
                   f'<div style="margin-top:6px;line-height:1.55"><div><b style="color:{T}">Atteint</b> : je monte d\'une marche. 8 sur 10 devient 9 sur 10.</div>'
                   '<div style="margin-top:4px"><b style="color:#1E3A8A">Presque</b> : je garde le même objectif une semaine de plus.</div>'
                   f'<div style="margin-top:4px"><b style="color:{GR}">Loin</b> : je le coupe en deux et je change mon moyen.</div></div>', "15"))
assert len(cards) == 16, len(cards)

if __name__ == "__main__":
    out = os.path.join(R, "Coffre-a-outils_Objectifs-SMART_math-FBC.pdf")
    h = "/tmp/claude-0/pps/fbc_smart_coffre.html"
    pages = "".join(f'<section class="page">{"".join(cards[i:i + 8])}</section>' for i in (0, 8))
    open(h, "w").write(f"<!doctype html><html lang='fr-CA'><head><meta charset='utf-8'><title>Coffre à outils SMART</title><style>{CSS}</style></head><body>{pages}</body></html>")
    subprocess.run(["node", os.path.join(Z, "rendre.js"), h, out], check=True)
