# Assemble Le-personnage-du-groupe.html (présentation au TNI) et site/index.html
import base64, json, html, pathlib
ici = pathlib.Path(__file__).parent
fonts = ici.parent / 'z101' / 'visuels' / 'fonts'
b64 = lambda p: base64.b64encode(p.read_bytes()).decode()
NOTIONS = [['Traits de personnalité', '#1F64A6'], ['Habiletés', '#5E8A1E'], ['Expériences', '#B7790B'],
           ['Facteurs de délimitation', '#6B4E9B'], ['Motivation intrinsèque', '#C0502F'], ['Motivation extrinsèque', '#1F7A8C']]
VOTES = [
  ('Alex a…', ['24 ans', '34 ans', '52 ans']),
  ('Alex revient aux études pour…', ['Trouver un emploi', 'Prendre confiance', 'Rencontrer du monde']),
  ('Alex adore…', ['Cuisiner', 'Bricoler', 'La musique']),
]
COUL = ['#004983', '#5E8A1E', '#C0502F']
votes = ''.join(f'''<section class="slide quadrille">
  <div class="sur">Qui est Alex? · On vote à main levée</div>
  <h2 style="margin-top:10px">{html.escape(q)}</h2>
  <div class="votes">{''.join(f'<div class="vote f" style="background:{COUL[k]}"><span>Choix {k + 1}</span><b>{html.escape(o)}</b></div>' for k, o in enumerate(opts))}</div>
</section>''' for q, opts in VOTES)
legende = ''.join(f'<span style="background:{c}">{(k * 4) + 1} à {(k + 1) * 4} · {html.escape(n)}</span>' for k, (n, c) in enumerate(NOTIONS))
# Silhouette d'Alex : grise au début, faite des six couleurs à la fin
def alex(couleurs):
    c = couleurs
    return (f'<svg viewBox="0 0 120 170" aria-hidden="true"><circle cx="60" cy="72" r="27" fill="{c[0]}"/>'
            f'<path d="M14 168c0-40 20-66 46-66s46 26 46 66z" fill="{c[1]}"/>'
            f'<rect x="14" y="128" width="92" height="12" fill="{c[2]}"/><rect x="14" y="140" width="92" height="10" fill="{c[3]}"/>'
            f'<rect x="14" y="150" width="92" height="9" fill="{c[4]}"/><rect x="14" y="159" width="92" height="9" fill="{c[5]}"/></svg>')
gris = ['#3A4A66'] * 6
s = (ici / 'source.html').read_text()
for k, v in {'__MONT800__': b64(fonts / 'Montserrat-800-latin.woff2'), '__MONT700__': b64(fonts / 'Montserrat-700-latin.woff2'),
             '__LEAGUE__': b64(fonts / 'LeagueGothic-400-latin.woff2'), '__LOGO__': b64(ici / 'logo-160.png'),
             '__VOTES__': votes, '__LEGENDE__': legende, '__NOTIONS__': json.dumps(NOTIONS, ensure_ascii=False),
             '__ALEX__': alex(gris), '__ALEX_COULEUR__': alex([c for _, c in NOTIONS])}.items():
    assert k in s, k; s = s.replace(k, v)
(ici / 'Le-personnage-du-groupe.html').write_text(s)
(ici / 'site').mkdir(exist_ok=True); (ici / 'site' / 'index.html').write_text(s)
print('ok', len(s) // 1024, 'Ko')
