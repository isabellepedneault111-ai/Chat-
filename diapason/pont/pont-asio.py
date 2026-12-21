# Le pont ASIO de Diapason : lit TOUTES les voies d'une carte de son ou d'une console (par l'ASIO sous Windows,
# sinon par le pilote habituel) et les envoie à Diapason, ouvert dans le navigateur, sur cet ordinateur seulement.
# Un navigateur ne voit jamais l'ASIO et Chrome ne prend que 2 voies par entrée : le pont, lui, prend tout.
#
# Lancer : double-clic sur « lancer-le-pont.bat » (Windows), ou :  python pont-asio.py
# Options :  --liste            montre les appareils et leurs voies, puis quitte
#            --appareil "xone"  choisit l'appareil (un bout de son nom, ou son numéro dans la liste)
#            --port 8765        le port local (Diapason le cherche sur 8765)
#            --test 10          aucun appareil : invente 10 voies de sons d'essai
#
# Sécurité : le pont n'écoute que sur cet ordinateur (127.0.0.1) et ne parle qu'à Diapason (les autres sites sont refusés).

import argparse, asyncio, json, math, os, struct, sys, threading, time, urllib.error, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

os.environ.setdefault('SD_ENABLE_ASIO', '1')  # doit précéder l'import : sounddevice charge alors sa version avec l'ASIO

ORIGINES = ('https://diapason-labo.netlify.app', 'http://localhost', 'http://127.0.0.1')
VERSION = '1.55'  # Diapason vérifie ce numéro : un pont trop vieux lui est signalé
BLOC = 512  # échantillons par envoi (environ 11 ms à 48 kHz)
SITE = os.environ.get('DIAPASON_SITE', 'https://diapason-labo.netlify.app')
SAUTER = {'connection', 'keep-alive', 'transfer-encoding', 'content-encoding', 'content-length', 'upgrade', 'proxy-connection', 'strict-transport-security', 'alt-svc'}


class Relais(BaseHTTPRequestHandler):
    # Diapason, servi par le pont (http://127.0.0.1:8766) : chaque demande est relayée au vrai site. La page et le pont
    # sont alors sur le même ordinateur, et aucun navigateur ne bloque plus la connexion entre eux.
    protocol_version = 'HTTP/1.1'

    def _relayer(self):
        n = int(self.headers.get('Content-Length') or 0)
        corps = self.rfile.read(n) if n else None
        h = {k: v for k, v in self.headers.items() if k.lower() not in ('host', 'connection', 'accept-encoding', 'origin', 'referer', 'content-length', 'keep-alive')}
        h['Accept-Encoding'] = 'identity'
        req = urllib.request.Request(SITE + self.path, data=corps, headers=h, method=self.command)
        try:
            r = urllib.request.urlopen(req, timeout=60)
            code, data, entetes = r.status, r.read(), r.headers
        except urllib.error.HTTPError as e:
            code, data, entetes = e.code, e.read(), e.headers
        except Exception as e:
            code, data, entetes = 502, f'Le pont ne joint pas Diapason (Internet?) : {e}'.encode(), {'Content-Type': 'text/plain; charset=utf-8'}
        self.send_response(code)
        for k, v in entetes.items():
            if k.lower() not in SAUTER:
                self.send_header(k, v)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(data)

    do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = do_HEAD = _relayer

    def log_message(self, *a):
        pass


def autorisee(origine):
    if not origine:
        return False
    return any(origine == o or origine.startswith(o + ':') for o in ORIGINES)


def appareils():
    import sounddevice as sd
    hotes = sd.query_hostapis()
    liste = []
    for i, d in enumerate(sd.query_devices()):
        if d['max_input_channels'] > 0:
            liste.append({'i': i, 'nom': d['name'], 'voies': d['max_input_channels'], 'hote': hotes[d['hostapi']]['name'], 'sr': int(d['default_samplerate'] or 48000)})
    return liste


def choisir(liste, voulu):
    if voulu is not None:
        if str(voulu).isdigit():
            for a in liste:
                if a['i'] == int(voulu):
                    return a
        for a in liste:
            if str(voulu).lower() in a['nom'].lower():
                return a
        sys.exit(f'Aucun appareil ne correspond à « {voulu} ». Lance avec --liste pour voir les noms.')
    asio = [a for a in liste if 'asio' in a['hote'].lower()]
    for groupe in (asio, liste):
        xone = [a for a in groupe if 'xone' in a['nom'].lower()]
        if xone:
            return max(xone, key=lambda a: a['voies'])
    if asio:
        return max(asio, key=lambda a: a['voies'])
    return max(liste, key=lambda a: a['voies']) if liste else None


class Pont:
    def __init__(self):
        self.nom, self.voies, self.sr, self.courant = '', 0, 48000, None
        self.liste = []  # les entrées qu'on peut choisir (pour le menu de Diapason)
        self.clients = set()
        self.boucle = None
        self.niveaux = []
        self.flux = None
        self.muet = False  # mode d'essai : l'appareil « muet » n'envoie que du silence

    def bonjour(self):
        return json.dumps({'t': 'bonjour', 'version': VERSION, 'nom': self.nom, 'voies': self.voies, 'sr': self.sr, 'bloc': BLOC, 'courant': self.courant,
                           'appareils': [{'i': a['i'], 'nom': a['nom'], 'voies': a['voies'], 'hote': a['hote']} for a in self.liste]})

    def mesurer(self, octets):  # les niveaux de chaque voie (pour la fenêtre noire et l'aide « on ne reçoit que du silence »)
        n = self.voies
        if not n:
            return
        d = memoryview(octets).cast('h')
        for v in range(n):
            pic = max((abs(x) for x in d[v::n * 4]), default=0) / 32768
            self.niveaux[v] = max(pic, self.niveaux[v] * 0.8)

    def envoyer(self, octets):  # appelé depuis le fil audio
        self.mesurer(octets)
        if self.boucle and self.clients:
            self.boucle.call_soon_threadsafe(self._diffuser, octets)

    def _diffuser(self, octets):
        for ws in list(self.clients):
            asyncio.ensure_future(self._un(ws, octets))

    async def _un(self, ws, octets):
        try:
            await ws.send(octets)
        except Exception:
            self.clients.discard(ws)

    def ouvrir(self, a, essai=False):
        # Ferme l'appareil d'avant, ouvre celui-ci (toutes ses voies), et le dit à Diapason.
        if self.flux:
            try:
                self.flux.stop(); self.flux.close()
            except Exception:
                pass
            self.flux = None
        self.nom, self.voies, self.sr, self.courant = a['nom'], a['voies'], a['sr'], a['i']
        self.niveaux = [0.0] * self.voies
        if essai:
            self.muet = 'muet' in a['nom'].lower()
        else:
            import sounddevice as sd
            self.flux = sd.RawInputStream(device=a['i'], channels=a['voies'], samplerate=a['sr'], dtype='int16', blocksize=BLOC,
                                          callback=lambda donnees, frames, temps, statut: self.envoyer(bytes(donnees)))
            self.flux.start()
        print(f'\nAppareil : {a["nom"]} ({a["hote"]}), {a["voies"]} voies à {a["sr"]} Hz')
        if self.boucle:
            m = self.bonjour()
            for ws in list(self.clients):
                asyncio.ensure_future(ws.send(m))


async def principal(args):
    import websockets
    pont = Pont()
    pont.boucle = asyncio.get_running_loop()
    if args.test:
        pont.liste = [{'i': 0, 'nom': args.nom or f'Pont d’essai ({args.test} voies)', 'voies': args.test, 'hote': 'essai', 'sr': 48000},
                      {'i': 1, 'nom': f'Essai muet ({args.test} voies)', 'voies': args.test, 'hote': 'essai', 'sr': 48000}]
        pont.ouvrir(pont.liste[0], essai=True)
    else:
        try:
            import sounddevice  # noqa: F401
        except ImportError:
            sys.exit('Il manque sounddevice : py -m pip install sounddevice websockets')
        pont.liste = appareils()
        a = choisir(pont.liste, args.appareil)
        if not a:
            sys.exit('Aucune entrée audio trouvée.')
        pont.ouvrir(a)

    async def accueil(ws, *_):
        req = getattr(ws, 'request', None)
        entetes = req.headers if req is not None else getattr(ws, 'request_headers', {})
        origine = entetes.get('Origin', '')
        if not autorisee(origine):
            print(f'\nRefusé : {origine or "origine inconnue"} (seul Diapason peut se brancher)')
            await ws.close(1008, 'origine refusee')
            return
        print(f'\nDiapason est branché ({origine}).')
        await ws.send(pont.bonjour())
        pont.clients.add(ws)
        try:
            async for msg in ws:  # Diapason peut demander un autre appareil
                try:
                    m = json.loads(msg)
                except Exception:
                    continue
                if m.get('t') == 'appareil':
                    a = next((x for x in pont.liste if x['i'] == m.get('i')), None)
                    if a:
                        try:
                            pont.ouvrir(a, essai=bool(args.test))
                        except Exception as e:
                            print(f'\nImpossible d’ouvrir {a["nom"]} : {e}')
                            await ws.send(json.dumps({'t': 'erreur', 'texte': f'Impossible d’ouvrir {a["nom"]} : {e}'}))
        except Exception:
            pass
        finally:
            pont.clients.discard(ws)
            print('\nDiapason s’est débranché.')

    def page(connexion, requete):  # ouvert dans un navigateur (http://127.0.0.1:8765) : une page qui dit que le pont tourne
        if 'upgrade' in requete.headers.get('Connection', '').lower():
            return None
        from http import HTTPStatus
        html = (f'<!doctype html><meta charset="utf-8"><title>Le pont est ouvert</title><body style="font:18px system-ui;padding:40px">'
                f'<h1>Le pont est ouvert ✓</h1><p>{pont.nom} · {pont.voies} voies.</p><p>Retourne dans Diapason, Mon studio, et clique « Brancher le pont ».</p>')
        r = connexion.respond(HTTPStatus.OK, html)
        r.headers['Content-Type'] = 'text/html; charset=utf-8'
        return r

    async def temoins():  # une ligne qui se met à jour : le niveau de chaque voie, de 0 (silence) à 9
        muet_depuis = time.monotonic()
        while True:
            await asyncio.sleep(1)
            nv = [min(9, int(x * 30)) for x in pont.niveaux]
            if any(nv):
                muet_depuis = time.monotonic()
            ligne = ' '.join(f'{v + 1}:{x}' for v, x in enumerate(nv))
            sys.stdout.write(f'\rNiveaux (0 = silence) : {ligne}   ')
            sys.stdout.flush()
            if time.monotonic() - muet_depuis > 8:
                muet_depuis = time.monotonic()
                print('\n  -> Rien n’entre : monte une voie de la Xone (gain, fader), vérifie son envoi vers l’ordi, ferme les autres logiciels de musique, ou choisis un autre appareil dans Diapason.')

    try:
        serveur = websockets.serve(accueil, '127.0.0.1', args.port, max_size=2 ** 20, process_request=page)
    except TypeError:
        serveur = websockets.serve(accueil, '127.0.0.1', args.port, max_size=2 ** 20)
    try:
        relais = ThreadingHTTPServer(('127.0.0.1', args.port + 1), Relais)
        threading.Thread(target=relais.serve_forever, daemon=True).start()
    except OSError:
        print('\n  ATTENTION : un autre pont est deja ouvert sur cet ordinateur.')
        print('  Ferme TOUTES les fenetres noires du pont, puis relance le lanceur.\n')
        return
    async def corps(serveur):
        async with serveur:
            print(f'Le pont est ouvert sur ws://127.0.0.1:{args.port}. Ouvre Diapason > Mon studio > Le pont ASIO.')
            print(f'Si le navigateur ne trouve pas le pont : ouvre Diapason par le pont, http://127.0.0.1:{args.port + 1}')
            print('Pour arrêter : ferme cette fenêtre (ou Ctrl+C).')
            asyncio.ensure_future(temoins())
            if not args.test:
                await asyncio.Future()
            else:  # mode d'essai : des sons inventés, une note et un rythme différents par voie
                t0, k = time.monotonic(), 0
                while True:
                    n, sr = pont.voies, pont.sr
                    buf = bytearray(BLOC * n * 2)
                    if not pont.muet:
                        for i in range(BLOC):
                            t = (k + i) / sr
                            for v in range(n):
                                env = 0.5 + 0.5 * math.sin(2 * math.pi * (0.5 + v * 0.3) * t)
                                s = math.sin(2 * math.pi * (110 * (v + 1)) * t) * env * 0.4
                                struct.pack_into('<h', buf, (i * n + v) * 2, int(s * 32767))
                    k += BLOC
                    pont.envoyer(bytes(buf))
                    attente = t0 + k / sr - time.monotonic()
                    await asyncio.sleep(max(0, attente))


    try:
        await corps(serveur)
    except OSError as e:
        if getattr(e, 'errno', None) not in (98, 48, 10048) and 'address' not in str(e).lower():
            raise
        print('\n  ATTENTION : un autre pont est deja ouvert sur cet ordinateur.')
        print('  Ferme TOUTES les fenetres noires du pont, puis relance le lanceur.\n')


def main():
    print(f'=== Le pont ASIO de Diapason · version {VERSION} ===')
    p = argparse.ArgumentParser(description='Le pont ASIO de Diapason')
    p.add_argument('--liste', action='store_true')
    p.add_argument('--appareil')
    p.add_argument('--port', type=int, default=8765)
    p.add_argument('--test', type=int, default=0)
    p.add_argument('--nom', default='')  # nom affiché en mode essai (ex. « XONE:4D (essai) »)
    args = p.parse_args()
    if args.liste:
        for a in appareils():
            print(f'[{a["i"]}] {a["nom"]}  ·  {a["voies"]} voies  ·  {a["hote"]}  ·  {a["sr"]} Hz')
        return
    try:
        asyncio.run(principal(args))
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
