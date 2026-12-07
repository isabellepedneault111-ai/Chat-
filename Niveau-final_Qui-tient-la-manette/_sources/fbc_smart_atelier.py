"""Atelier « Mon objectif SMART » (math FBC, 20 min) : visuels Mentimeter 1920 x 1080 + recharges de signet (PDF).
Usage : python3 fbc_smart_atelier.py"""
import os, subprocess, json
from visuels import CSS, NUIT, JAUNE, CYAN, CORAIL, VERT, BLANC, GRIS
from fbc_atelier3 import fr

ICI = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(ICI)
OUT = os.path.join(R, "Visuels_Mentimeter", "FBC_Atelier-SMART")
TMP = "/tmp/claude-0/pps/smv"
os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
PIED = "Qui tient la manette ? · Mon objectif SMART"
BLEU = "#8FA8FF"


def slide(nom, corps, kick="", titre=""):
    h = f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body><div class="grid"></div>'
    if kick: h += f'<div class="k">{kick}</div>'
    if titre: h += f'<div class="t">{titre}</div>'
    return nom, h + corps + f'<div class="foot">{PIED}</div></body></html>'


def hl(t, c):
    return f'<span style="color:{c};border-bottom:8px solid {c};padding-bottom:2px">{t}</span>'


S = []
# 01 · Lancer les yeux fermés
S.append(slide("SM-01_Lancer-les-yeux-fermes", f'''
<svg style="position:absolute;left:0;top:0" width="1920" height="1080">
<g opacity=".95"><path d="M1380 760 L1460 1000 L1640 1000 L1720 760 Z" fill="none" stroke="{BLANC}" stroke-width="10" stroke-linejoin="round"/><line x1="1370" y1="760" x2="1730" y2="760" stroke="{BLANC}" stroke-width="14" stroke-linecap="round"/></g>
<path d="M420 760 C 700 300, 1000 260, 1180 560" fill="none" stroke="{GRIS}" stroke-width="6" stroke-dasharray="18 16"/>
<circle cx="1190" cy="600" r="44" fill="{GRIS}"/><text x="1265" y="660" font-size="40" font-weight="900" fill="{CORAIL}">raté</text>
<path d="M420 760 C 760 160, 1300 160, 1550 850" fill="none" stroke="{VERT}" stroke-width="8"/><circle cx="1550" cy="880" r="44" fill="{VERT}"/><text x="1750" y="900" font-size="40" font-weight="900" fill="{VERT}">dedans</text>
<g transform="translate(250 700)"><rect x="0" y="0" width="190" height="64" rx="32" fill="{JAUNE}"/><text x="95" y="44" text-anchor="middle" font-size="32" font-weight="900" fill="{NUIT}">MOI</text></g></svg>
<div class="s" style="position:absolute;left:110px;top:330px;max-width:760px">Les yeux fermés, je lance… et j'espère.<br>Les yeux ouverts, <b style="color:{BLANC}">je vise.</b></div>''',
                kick="Expérience", titre="Lancer les yeux fermés ?"))

# 02 · Le GPS
def tel(x, titre, ligne, c, ok):
    return f'''<div style="position:absolute;left:{x}px;top:300px;width:600px;height:690px;border:8px solid #2C3360;border-radius:60px;background:#151C40;padding:60px 46px">
<div style="font-size:26px;letter-spacing:.16em;font-weight:800;color:{GRIS}">DESTINATION</div>
<div style="margin-top:18px;background:#0B1028;border-radius:18px;padding:22px 26px;font-size:42px;font-weight:800;color:{BLANC}">{titre}</div>
<div style="margin-top:34px;height:260px;border-radius:22px;background:#1D2654;display:flex;align-items:center;justify-content:center">{ligne}</div>
<div style="margin-top:30px;font-size:40px;font-weight:900;color:{c}">{ok}</div></div>'''
S.append(slide("SM-02_Le-GPS", tel(160, "« Plus loin »", f'<span style="font-size:150px;font-weight:900;color:{CORAIL}">?</span>', CORAIL, "Adresse introuvable") +
               tel(1160, "Page 42, vendredi", f'<svg width="420" height="220"><path d="M30 190 C 140 190, 120 60, 230 60 S 330 30, 390 30" fill="none" stroke="{VERT}" stroke-width="14" stroke-linecap="round"/><circle cx="30" cy="190" r="18" fill="{CYAN}"/><circle cx="390" cy="30" r="20" fill="{VERT}"/></svg>', VERT, "Itinéraire trouvé : 4 jours") +
               f'<svg style="position:absolute;left:830px;top:600px" width="260" height="80"><path d="M10 40 H220 M180 10 L230 40 L180 70" fill="none" stroke="{JAUNE}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>',
               kick="Image", titre="Même un GPS a besoin d'une adresse"))

# 03 · La recette
S.append(slide("SM-03_La-recette", f'''
<div style="position:absolute;left:110px;top:310px;width:800px;height:640px;border:4px dashed {GRIS};border-radius:30px;padding:46px">
<div style="font-size:28px;letter-spacing:.18em;font-weight:800;color:{GRIS}">RECETTE FLOUE</div>
<div style="font-size:52px;font-weight:800;color:{GRIS};line-height:1.5;margin-top:26px">Un peu de farine.<br>Des œufs.<br>Cuire un bout.</div>
<div style="font-size:44px;font-weight:900;color:{CORAIL};margin-top:40px">Résultat : une surprise.</div></div>
<div style="position:absolute;right:110px;top:310px;width:800px;height:640px;border:4px solid {VERT};border-radius:30px;padding:46px;background:#14284A">
<div style="font-size:28px;letter-spacing:.18em;font-weight:800;color:{VERT}">RECETTE CLAIRE</div>
<div style="font-size:52px;font-weight:800;line-height:1.5;margin-top:26px">{hl("250 ml", JAUNE)} de farine.<br>{hl("2", JAUNE)} œufs.<br>{hl("180 °C", CYAN)}, {hl("20 min", BLEU)}.</div>
<div style="font-size:44px;font-weight:900;color:{VERT};margin-top:40px">Résultat : des muffins.</div></div>''',
                kick="Image", titre="Un objectif, c'est une recette"))

# 04 · Les 5 lettres en questions
L = [("S", "Quoi, au juste ?", "Les fractions ? Lesquelles ?", CYAN), ("M", "Combien ?", "8 sur 10. 2 pages.", JAUNE),
     ("A", "Un pas de plus ?", "Un peu plus que ce que je réussis déjà.", CORAIL), ("R", "Avec quoi ?", "Mon moyen : un dessin, une vérification.", VERT),
     ("T", "Quand ?", "D'ici vendredi. À la fin de la période.", BLEU)]
S.append(slide("SM-04_SMART-en-5-questions", f'<div style="position:absolute;left:110px;right:110px;top:330px;display:grid;grid-template-columns:repeat(5,1fr);gap:26px">' +
               "".join(f'''<div style="border:4px solid {c};border-radius:28px;padding:34px 28px;height:560px;display:flex;flex-direction:column">
<div style="width:120px;height:120px;border-radius:26px;background:{c};color:{NUIT};display:flex;align-items:center;justify-content:center;font-size:80px;font-weight:900">{l}</div>
<div style="font-size:42px;font-weight:900;line-height:1.05;margin-top:34px">{q}</div><div class="s" style="margin-top:auto;font-size:28px">{d}</div></div>''' for l, q, d, c in L) + "</div>",
               kick="La recette", titre="SMART, c'est 5 questions"))

# 05 · Jeu flou ou SMART
P = [("1", "« Je vais travailler plus fort en math. »"), ("2", "« D'ici vendredi, je fais les pages 42 et 43 sur les décimaux et je vérifie avec la calculatrice. »"),
     ("3", "« Je veux finir mon cahier. »"), ("4", "« Aujourd'hui, je réussis 4 problèmes sur 5 en dessinant chaque situation. »")]
S.append(slide("SM-05_Jeu-Flou-ou-SMART", f'<div style="position:absolute;left:110px;right:110px;top:320px;display:grid;grid-template-columns:1fr 1fr;gap:28px">' +
               "".join(f'''<div style="border:4px solid #2C3360;border-radius:26px;padding:30px 34px;height:300px;display:flex;gap:26px;background:#151C40">
<div style="width:80px;height:80px;flex:none;border-radius:20px;background:{JAUNE};color:{NUIT};display:flex;align-items:center;justify-content:center;font-size:48px;font-weight:900">{n}</div>
<div style="font-size:38px;font-weight:700;line-height:1.3">{t}</div></div>''' for n, t in P) +
               f'</div><div class="s" style="position:absolute;right:110px;top:230px">Vote éclair : <b style="color:{JAUNE}">15 secondes</b> par phrase</div>',
               kick="Jeu · Vote éclair", titre="Flou ou SMART ?"))

# 06 · De flou à SMART, en direct
S.append(slide("SM-06_Je-le-rends-SMART", f'''
<div style="position:absolute;left:110px;right:110px;top:320px;border:4px dashed {GRIS};border-radius:28px;padding:30px 40px">
<div style="font-size:26px;letter-spacing:.18em;font-weight:800;color:{GRIS}">FLOU</div><div style="font-size:54px;font-weight:800;color:{GRIS};margin-top:8px">« Je veux être meilleur·e en fractions. »</div></div>
<svg style="position:absolute;left:150px;top:520px" width="60" height="90"><path d="M30 6 V70 M8 48 L30 80 L52 48" fill="none" stroke="{JAUNE}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>
<div style="position:absolute;left:230px;top:545px;font-size:30px;letter-spacing:.16em;font-weight:800;color:{JAUNE}">5 QUESTIONS PLUS TARD</div>
<div style="position:absolute;left:110px;right:110px;top:630px;border:5px solid {VERT};border-radius:28px;padding:34px 40px;background:#14284A">
<div style="font-size:26px;letter-spacing:.18em;font-weight:800;color:{VERT}">SMART</div>
<div style="font-size:54px;font-weight:800;line-height:1.45;margin-top:8px">« {hl("D'ici vendredi", BLEU)}, je réussis {hl("8 additions sur 10", JAUNE)} {hl("de fractions", CYAN)}, {hl("en dessinant le rectangle", VERT)}. »</div></div>''',
                kick="Je fais", titre="Je le rends SMART"))

# 07 · Mon signet
S.append(slide("SM-07_Mon-signet", f'''
<div style="position:absolute;left:150px;top:270px;width:400px;height:680px;border-radius:24px;background:{BLANC};color:{NUIT};padding:34px 30px;box-shadow:0 30px 60px rgba(0,0,0,.4)">
<div style="font-size:22px;letter-spacing:.14em;font-weight:900;color:#1D4ED8">MON OBJECTIF SMART</div>
{"".join(f'<div style="margin-top:22px"><div style="font-size:20px;font-weight:800;color:{c}">{t}</div><div style="border-bottom:3px solid #C7CEDB;height:34px;font-size:24px;font-weight:700;font-style:italic;color:#334155;padding-top:2px">{v}</div></div>' for t, v, c in [("Quand", "d'ici vendredi", "#A16207"), ("Quoi", "additions de fractions", "#1D4ED8"), ("Combien", "8 sur 10", "#15803D"), ("Mon moyen", "je dessine le rectangle", "#0E7490")])}
<div style="margin-top:34px;font-size:20px;font-weight:800">Vendredi :</div><div style="font-size:22px;margin-top:8px">☐ atteint &nbsp; ☐ presque &nbsp; ☐ loin</div></div>
<div style="position:absolute;left:660px;top:330px;right:110px">
<div style="font-size:60px;font-weight:900;line-height:1.1">4 cases.<br><span style="color:{JAUNE}">5 minutes.</span><br>Pour cette période.</div>
<div class="s" style="margin-top:40px">Je pars de la page où je suis rendu·e dans mon cahier.<br>Je l'écris pour moi : personne ne le lit sans ma permission.</div>
<div style="margin-top:40px;display:flex;gap:16px;flex-wrap:wrap">{"".join(f'<span style="border:3px solid {c};color:{c};border-radius:999px;padding:10px 24px;font-size:28px;font-weight:800">{t}</span>' for t, c in [("Quand ?", BLEU), ("Quoi ?", CYAN), ("Combien ?", JAUNE), ("Avec quoi ?", VERT)])}</div></div>''',
                kick="Ils font", titre="Mon objectif sur mon signet"))

# 08 · Le vendredi
S.append(slide("SM-08_Le-vendredi-je-verifie", f'<div style="position:absolute;left:110px;right:110px;top:330px;display:grid;grid-template-columns:repeat(3,1fr);gap:30px">' +
               "".join(f'''<div style="border:4px solid {c};border-radius:30px;padding:40px;height:560px;display:flex;flex-direction:column">
<div style="font-size:30px;letter-spacing:.14em;font-weight:900;color:{c}">{t.upper()}</div><div style="font-size:120px;font-weight:900;line-height:1;margin-top:24px;color:{c}">{sym}</div>
<div style="font-size:44px;font-weight:900;line-height:1.1;margin-top:auto">{a}</div><div class="s" style="margin-top:14px;font-size:28px">{d}</div></div>''' for t, sym, a, d, c in [
                   ("Atteint", "✓", "Je monte d'une marche.", "8 sur 10 devient 9 sur 10, ou la notion suivante.", VERT),
                   ("Presque", "≈", "Je garde mon objectif.", "Une semaine de plus. Pas encore, c'est normal.", JAUNE),
                   ("Loin", "↻", "Je le coupe en deux.", "Mon objectif était trop gros. Je change mon moyen.", CYAN)]) + "</div>",
               kick="Après", titre="Le vendredi, je vérifie"))

# ------------------------------------------------------------------ recharges de signet (PDF)
def recharge():
    lignes = "".join(f'''<div style="margin-top:7px"><div style="font-size:7.6pt;font-weight:800;color:{c};letter-spacing:.04em">{t}</div><div style="font-size:6.6pt;color:#5B6475">{ex}</div>
<div style="border-bottom:1px solid #B8C0CF;height:22px"></div>{'<div style="border-bottom:1px solid #B8C0CF;height:22px"></div>' if deux else ''}</div>''' for t, ex, c, deux in [
        ("QUAND ?", "d'ici vendredi · à la fin de la période", "#A16207", False), ("QUOI, AU JUSTE ?", "quelle notion, quelles pages", "#1D4ED8", True),
        ("COMBIEN ?", "8 sur 10 · 2 pages", "#15803D", False), ("AVEC QUOI ? MON MOYEN", "un dessin · je vérifie · je demande", "#0E7490", True)])
    return f'''<div class="rec"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:8.6pt;color:#1D4ED8;letter-spacing:.06em">MON OBJECTIF SMART</b><span style="font-size:6.6pt;color:#5B6475">Date : _____</span></div>
{lignes}<div style="margin-top:8px;font-size:7.4pt;font-weight:800">Un pas de plus ? <span style="font-weight:400">☐ oui</span></div>
<div style="margin-top:6px;padding-top:5px;border-top:1px dashed #B8C0CF;font-size:7.4pt"><b>Vendredi :</b><br>☐ atteint &nbsp;☐ presque &nbsp;☐ loin</div></div>'''


RCSS = """@page{size:8.5in 11in;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Inter,sans-serif;color:#1A1F36;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:8.5in;height:11in;padding:.35in .25in .3in;display:flex;flex-direction:column}
.g{display:grid;grid-template-columns:repeat(4,2in);grid-auto-rows:4.85in;justify-content:center;gap:0}
.rec{border:1px dashed #9AA3B5;padding:.13in .14in;overflow:hidden}
.top{font-size:8pt;color:#5B6475;margin-bottom:.08in;display:flex;justify-content:space-between}"""


if __name__ == "__main__":
    js = []
    for nom, h in S:
        p = os.path.join(TMP, nom + ".html"); open(p, "w").write(h); js.append([p, os.path.join(OUT, nom + ".png")])
    open(os.path.join(TMP, "l.json"), "w").write(json.dumps(js))
    code = ("const{chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080}});"
            f"for(const[h,o]of require('{TMP}/l.json')){{await p.goto('file://'+h);await p.waitForTimeout(150);await p.screenshot({{path:o}});}}await b.close();}})();")
    subprocess.run(["node", "-e", code], check=True, cwd="/tmp/claude-0/pps")
    h = os.path.join(TMP, "recharges.html")
    open(h, "w").write(f"<!doctype html><html lang='fr-CA'><head><meta charset='utf-8'><title>Recharges</title><style>{RCSS}</style></head><body><section class='page'>"
                       f"<div class='top'><span>Recharges pour mon signet · 8 par page · à découper sur le pointillé, à glisser ou coller sur le signet</span><span>Qui tient la manette ? · Math</span></div>"
                       f"<div class='g'>{recharge() * 8}</div></section></body></html>")
    out = os.path.join(R, "Recharges-signet_Mon-objectif-SMART.pdf")
    code = ("const{chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();"
            f"await p.goto('file://{h}');await p.pdf({{path:'{out}',width:'8.5in',height:'11in',printBackground:true}});await b.close();}})();")
    subprocess.run(["node", "-e", code], check=True, cwd="/tmp/claude-0/pps")
    print("ok")
