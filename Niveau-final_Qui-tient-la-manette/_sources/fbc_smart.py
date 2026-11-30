"""Visuel « Objectifs SMART » pour la classe de math FBC (1920 x 1080). Usage : python3 fbc_smart.py"""
import os, subprocess, json
from fbc_atelier3 import slide, fr, OUT, TMP, NUIT, JAUNE, CYAN, CORAIL, VERT, BLANC, GRIS

VIO = "#8FA8FF"
LETTRES = [("S", "Spécifique", "Quoi, exactement ?", CYAN), ("M", "Mesurable", "Combien ? Je peux compter.", JAUNE),
           ("A", "Atteignable", "Un pas de plus, pas dix.", CORAIL), ("R", "Réaliste", "Utile pour moi, avec mes moyens.", VERT),
           ("T", "Temporel", "Une date, un moment.", VIO)]


def u(txt, c):
    return f'<span style="border-bottom:6px solid {c};padding-bottom:2px">{txt}</span>'


rail = "".join(f'''<div style="display:flex;gap:18px;align-items:center">
<div style="width:74px;height:74px;flex:none;border-radius:18px;background:{c};color:{NUIT};display:flex;align-items:center;justify-content:center;font-size:44px;font-weight:900">{l}</div>
<div><div style="font-size:30px;font-weight:900;line-height:1.1">{m}</div><div style="font-size:22px;color:#C9CEE8;margin-top:2px">{d}</div></div></div>''' for l, m, d, c in LETTRES)

avant_apres = f'''<div style="border:3px dashed {GRIS};border-radius:22px;padding:22px 28px">
<div style="font-size:20px;letter-spacing:.18em;font-weight:800;color:{GRIS}">FLOU</div>
<div style="font-size:38px;font-weight:800;color:{GRIS};margin-top:6px">« Je veux être meilleur·e en fractions. »</div></div>
<div style="display:flex;align-items:center;gap:14px;margin:14px 0 14px 28px;color:{JAUNE};font-size:24px;font-weight:800;letter-spacing:.14em">
<svg width="40" height="44"><path d="M20 2 V36 M6 24 L20 40 L34 24" fill="none" stroke="{JAUNE}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>JE LE RENDS SMART</div>
<div style="border:4px solid {VERT};border-radius:22px;padding:24px 28px;background:#14284A">
<div style="font-size:20px;letter-spacing:.18em;font-weight:800;color:{VERT}">SMART</div>
<div style="font-size:40px;font-weight:800;line-height:1.5;margin-top:6px">« {u("D'ici vendredi", VIO)}, je réussis {u("8 additions de fractions sur 10", JAUNE)}
{u("à dénominateurs différents", CYAN)}, {u("en dessinant le rectangle quand je bloque", VERT)}. »</div>
<div style="font-size:22px;color:#C9CEE8;margin-top:10px">{u("Atteignable", CORAIL)} : la semaine passée, j'en réussissais 5 sur 10.</div></div>'''

ex = [("Les décimaux et l'argent", CYAN, "Cette semaine, je fais 2 pages sur les décimaux et je vérifie chaque réponse avec ma calculatrice."),
      ("Les priorités d'opérations", JAUNE, "Mardi et jeudi, je fais 10 chaînes d'opérations. Je refais seulement celles où je me suis trompé·e."),
      ("Les équations", CORAIL, "D'ici la fin du mois, je résous 5 équations seul·e et je vérifie chacune en remplaçant x.")]
cartes = "".join(f'''<div style="border:3px solid {c};border-radius:20px;padding:20px 24px;display:flex;flex-direction:column;gap:8px">
<div style="font-size:20px;letter-spacing:.14em;text-transform:uppercase;font-weight:800;color:{c}">{t}</div>
<div style="font-size:26px;font-weight:600;line-height:1.35">« {d} »</div></div>''' for t, c, d in ex)

S = [slide("FBC3-06_Objectifs-SMART", f'''
<div style="position:absolute;left:110px;top:250px;width:440px;display:flex;flex-direction:column;gap:22px">{rail}</div>
<div style="position:absolute;left:620px;right:110px;top:236px">{avant_apres}</div>
<div style="position:absolute;left:110px;right:110px;top:786px;display:grid;grid-template-columns:repeat(3,1fr);gap:26px">{cartes}</div>''',
           kick="Mon objectif", titre="Un objectif SMART en math")]

if __name__ == "__main__":
    js = []
    for nom, h in S:
        p = os.path.join(TMP, nom + ".html"); open(p, "w").write(h); js.append([p, os.path.join(OUT, nom + ".png")])
    open(os.path.join(TMP, "s.json"), "w").write(json.dumps(js))
    code = ("const{chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080}});"
            f"for(const[h,o]of require('{TMP}/s.json')){{await p.goto('file://'+h);await p.waitForTimeout(150);await p.screenshot({{path:o}});}}await b.close();}})();")
    subprocess.run(["node", "-e", code], check=True, cwd="/tmp/claude-0/pps")
    print("ok")
