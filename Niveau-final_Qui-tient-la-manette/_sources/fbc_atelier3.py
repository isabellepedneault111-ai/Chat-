"""Atelier 3 « Le sens » pour la classe de math FBC (1920 x 1080). Usage : python3 fbc_atelier3.py"""
import os, subprocess, json
from visuels import CSS, NUIT, JAUNE, CYAN, CORAIL, VERT, BLANC, GRIS

ICI = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(ICI), "Visuels_Mentimeter", "FBC_Atelier-3_Le-sens")
TMP = "/tmp/claude-0/pps/fbc3"
os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
PIED = "Qui tient la manette ? · Atelier 3 · Le sens"


def fr(n, d, c=BLANC, s=60):
    return (f'<span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;font-size:{s}px;line-height:1;color:{c};font-weight:900;margin:0 6px">'
            f'<span>{n}</span><span style="width:100%;height:{max(4, s // 12)}px;background:{c};margin:6px 0;border-radius:2px"></span><span>{d}</span></span>')


def slide(nom, corps, kick="", titre=""):
    h = f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body><div class="grid"></div>'
    if kick: h += f'<div class="k">{kick}</div>'
    if titre: h += f'<div class="t">{titre}</div>'
    return nom, h + corps + f'<div class="foot">{PIED}</div></body></html>'


S = []
# 1 · Mon retour aux études, c'est pour…
S.append(slide("FBC3-01_Mon-retour-aux-etudes", f'''
<svg style="position:absolute;left:0;top:300px" width="1920" height="700" viewBox="0 0 1920 700">
<path d="M-20 650 C 400 640, 520 420, 900 400 S 1450 200, 1700 120" fill="none" stroke="#2C3360" stroke-width="90" stroke-linecap="round"/>
<path d="M-20 650 C 400 640, 520 420, 900 400 S 1450 200, 1700 120" fill="none" stroke="{JAUNE}" stroke-width="8" stroke-dasharray="40 30"/>
<circle cx="250" cy="630" r="34" fill="{CYAN}"/><text x="110" y="500" text-anchor="start" font-size="30" font-weight="800" fill="{CYAN}">MOI, AUJOURD'HUI</text>
<line x1="1700" y1="120" x2="1700" y2="-40" stroke="{BLANC}" stroke-width="8"/><path d="M1700 -40 L1830 0 L1700 40 Z" fill="{VERT}"/>
<text x="1700" y="190" text-anchor="middle" font-size="30" font-weight="800" fill="{VERT}">MON OBJECTIF</text>
<text x="1060" y="300" text-anchor="middle" font-size="120" font-weight="900" fill="{BLANC}" opacity=".9">?</text></svg>
<div class="s" style="position:absolute;left:110px;top:330px;max-width:900px">Un métier, un diplôme, aider mes enfants, me prouver que je suis capable…<br><b style="color:{BLANC}">Un mot ou deux, c'est anonyme.</b></div>''',
                kick="Nuage de mots", titre="Mon retour aux études,<br>c'est pour…"))

# 2 · Le pont : du connu au défi
pierres = [("Je sais déjà", "12 + 9 = 21", "Les nombres naturels", CYAN, 0),
           ("Un pas de plus", "4,75 $ + 2,50 $", "Les décimaux et l'argent", JAUNE, 1),
           ("Un pas de plus", fr(1, 2, s=50) + '<span style="font-size:50px;font-weight:900">+</span>' + fr(1, 3, s=50), "Les fractions", CORAIL, 2),
           ("Mon défi", "2x + 3 = 11", "Les équations", VERT, 3)]
pont = "".join(f'''<div style="position:absolute;left:{110 + i * 440}px;top:{660 - i * 120}px;width:400px">
<div style="font-size:24px;letter-spacing:.16em;text-transform:uppercase;font-weight:800;color:{c}">{k}</div>
<div style="margin-top:12px;background:#1A2148;border:4px solid {c};border-radius:24px;height:150px;display:flex;align-items:center;justify-content:center;font-size:48px;font-weight:900;white-space:nowrap">{e}</div>
<div class="s" style="margin-top:12px;font-size:28px">{n}</div></div>''' for k, e, n, c, i in pierres)
fleches = "".join(f'<path d="M{470 + i * 440} {720 - i * 120} q 40 -70 80 -100" fill="none" stroke="{GRIS}" stroke-width="6" stroke-dasharray="12 10"/>' for i in range(3))
S.append(slide("FBC3-02_Le-pont-du-connu-au-defi", f'<svg style="position:absolute;left:0;top:0" width="1920" height="1080">{fleches}</svg>' + pont +
               f'<div class="s" style="position:absolute;right:110px;top:800px;max-width:760px;text-align:right">Chaque pierre tient sur celle d\'avant.<br><b style="color:{BLANC}">Je ne recommence jamais à zéro.</b></div>',
               kick="Le pont", titre="Du connu au défi"))

# 3 · Jeu « À quoi ça sert ? »
cartes = [("A", "Les décimaux", "4,75", CYAN), ("B", "Les fractions", fr(3, 4, s=46), JAUNE),
          ("C", "Les priorités d'opérations", "2 + 3 × 4", CORAIL), ("D", "Les équations", "x + 15 = 40", VERT)]
S.append(slide("FBC3-03_Jeu-A-quoi-ca-sert", f'''<div style="position:absolute;left:110px;right:110px;top:380px;display:grid;grid-template-columns:repeat(4,1fr);gap:30px">''' +
               "".join(f'''<div style="border:4px solid {c};border-radius:28px;padding:34px;height:440px;display:flex;flex-direction:column;align-items:flex-start">
<div style="width:96px;height:96px;border-radius:22px;background:{c};color:{NUIT};display:flex;align-items:center;justify-content:center;font-size:60px;font-weight:900">{l}</div>
<div style="font-size:44px;font-weight:900;margin-top:30px;line-height:1.05">{t}</div><div style="margin-top:auto;font-size:52px;font-weight:900;color:{c}">{e}</div></div>''' for l, t, e, c in cartes) +
               f'</div><div class="s" style="position:absolute;left:110px;top:300px">Une situation de la vie à l\'écran : quelle notion m\'aide ? <b style="color:{JAUNE}">20 secondes.</b></div>',
               kick="Jeu · Vote éclair", titre="À quoi ça sert, ça ?"))

# 4 · La preuve que j'avance (lien avec l'atelier 2)
S.append(slide("FBC3-04_La-preuve-que-j-avance", f'''
<div style="position:absolute;left:110px;top:340px;width:800px;height:520px;border:4px dashed {GRIS};border-radius:30px;padding:44px">
<div style="font-size:28px;letter-spacing:.18em;font-weight:800;color:{GRIS}">AVANT</div>
<div style="display:flex;align-items:center;gap:10px;margin-top:50px;color:{GRIS}">{fr(1, 2, GRIS, 80)}<span style="font-size:80px;font-weight:900">+</span>{fr(1, 3, GRIS, 80)}<span style="font-size:80px;font-weight:900">=</span>{fr(2, 5, GRIS, 80)}</div>
<div class="s" style="margin-top:50px;color:{GRIS}">J'additionnais le haut et le bas.</div></div>
<svg style="position:absolute;left:930px;top:560px" width="90" height="80"><path d="M0 40 H70 M45 12 L75 40 L45 68" fill="none" stroke="{JAUNE}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>
<div style="position:absolute;right:110px;top:340px;width:800px;height:520px;border:4px solid {VERT};border-radius:30px;padding:44px;background:#14284A">
<div style="font-size:28px;letter-spacing:.18em;font-weight:800;color:{VERT}">MAINTENANT</div>
<div style="display:flex;align-items:center;gap:10px;margin-top:50px">{fr(3, 6, s=80)}<span style="font-size:80px;font-weight:900">+</span>{fr(2, 6, s=80)}<span style="font-size:80px;font-weight:900">=</span>{fr(5, 6, VERT, 80)}</div>
<div class="s" style="margin-top:50px">Je coupe en parts égales, puis j'additionne les parts.</div></div>''',
                kick="La preuve", titre="Au début, je ne savais pas… maintenant, je sais."))

# 5 · L'effort qui fait réussir
S.append(slide("FBC3-05_L-effort-me-rend-plus-fort", f'''
<svg style="position:absolute;left:110px;top:360px" width="1000" height="560" viewBox="0 0 1000 560">
<line x1="40" y1="510" x2="960" y2="510" stroke="{GRIS}" stroke-width="4"/><line x1="40" y1="510" x2="40" y2="20" stroke="{GRIS}" stroke-width="4"/>
<path d="M40 470 L160 430 L230 470 L330 360 L400 400 L520 270 L590 320 L720 160 L790 200 L940 50" fill="none" stroke="{JAUNE}" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/>
<circle cx="230" cy="470" r="16" fill="{CORAIL}"/><circle cx="400" cy="400" r="16" fill="{CORAIL}"/><circle cx="590" cy="320" r="16" fill="{CORAIL}"/><circle cx="790" cy="200" r="16" fill="{CORAIL}"/>
<text x="960" y="550" text-anchor="end" font-size="26" font-weight="700" fill="{GRIS}">LE TEMPS</text></svg>
<div style="position:absolute;right:110px;top:380px;width:660px">
<div style="display:flex;gap:18px;align-items:center"><span style="width:30px;height:30px;border-radius:50%;background:{CORAIL}"></span><span class="s">Les petites descentes : <b style="color:{BLANC}">je bloque, je me trompe.</b></span></div>
<div style="display:flex;gap:18px;align-items:center;margin-top:30px"><span style="width:30px;height:12px;border-radius:6px;background:{JAUNE}"></span><span class="s">La ligne monte quand même : <b style="color:{BLANC}">c'est ça, avancer.</b></span></div>
<div style="margin-top:60px;font-size:58px;font-weight:900;line-height:1.05;letter-spacing:-.02em">L'effort, c'est le signe<br><span style="color:{JAUNE}">que mon cerveau grandit.</span></div></div>''',
                kick="L'effort", titre="Ce que l'effort m'apporte"))

if __name__ == "__main__":
    js = []
    for nom, h in S:
        p = os.path.join(TMP, nom + ".html"); open(p, "w").write(h); js.append([p, os.path.join(OUT, nom + ".png")])
    open(os.path.join(TMP, "l.json"), "w").write(json.dumps(js))
    code = ("const{chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080}});"
            f"for(const[h,o]of require('{TMP}/l.json')){{await p.goto('file://'+h);await p.waitForTimeout(150);await p.screenshot({{path:o}});}}await b.close();}})();")
    subprocess.run(["node", "-e", code], check=True, cwd="/tmp/claude-0/pps")
    print("ok", len(S))
