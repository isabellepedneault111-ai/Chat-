// node tests/liaison.cjs URL ok|bloque   (bloque = lien direct impossible, comme en données cellulaires ou wifi invité)
const { chromium, devices } = require('playwright');
(async () => {
  const [, , U, mode] = process.argv; const b = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }); let ko = 0;
  const dit = (ok, t) => { if (!ok) ko++; console.log(mode, ok ? 'OK ' : 'KO ', t); };
  const page = async (o, n) => { const c = await b.newContext(o); if (mode === 'bloque') await c.addInitScript(() => { const R = RTCPeerConnection; window.RTCPeerConnection = function (x) { return new R({ ...x, iceServers: [], iceTransportPolicy: 'relay' }); }; window.RTCPeerConnection.prototype = R.prototype; }); const p = await c.newPage(); p.on('pageerror', (e) => dit(false, n + ' erreur ' + e.message)); return p; };
  const jusqua = async (f, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return Date.now() - t + 1; await new Promise((r) => setTimeout(r, 150)); } return 0; };
  const tv = await page({ viewport: { width: 1400, height: 800 } }, 'télé'); await tv.goto(U); await tv.waitForTimeout(2500);
  const code = await tv.evaluate(() => JSON.parse(localStorage.getItem('qn-code'))); const etat = () => tv.evaluate(() => JSON.parse(localStorage.getItem('qn-partie') || '{}'));
  const tel = { ...devices['iPhone 13'] }; delete tel.defaultBrowserType; const cells = [];
  await Promise.all(Array.from({ length: 9 }, async (_, k) => { const p = await page(tel, 'cell' + k); await p.goto(U + '#' + code); await p.fill('#nom', 'J' + k); await p.locator('[data-av]').nth(k).click(); await p.click('[data-a=go]'); cells[k] = p; }));
  const co = async () => Object.values((await etat()).joueurs || {}).filter((j) => j.co).length;
  dit(await jusqua(async () => await co() === 9), '9 cellulaires branchés');
  dit(await jusqua(async () => (await cells[0].innerText('#app')).includes('Tu es dans la partie')), 'le cellulaire le sait');
  await cells[0].reload(); await cells[1].context().setOffline(true); await cells[1].waitForTimeout(1500); await cells[1].reload().catch(() => {}); await cells[1].context().setOffline(false); await cells[1].goto(U + '#' + code); await cells[1].reload();
  dit(await jusqua(async () => await co() === 9), 'retour après rechargement et coupure : place reprise');
  await tv.reload(); const retour = await jusqua(async () => await co() === 9, 25000); dit(retour, 'télé rechargée : tout le monde revient seul en ' + Math.round(retour / 1000) + ' s'); dit(code === await tv.evaluate(() => JSON.parse(localStorage.getItem('qn-code'))), 'même code');
  const an = await page(tel, 'télécommande'); await an.goto(U + '#anim-' + code); const pr = await page({}, 'projo'); await pr.goto(U + '#projo-' + code);
  dit(await jusqua(async () => (await an.innerText('#app')).includes('J8')), 'télécommande branchée'); dit(await jusqua(async () => (await pr.innerText('#app')).includes('J3')), 'podium branché');
  await cells[0].waitForTimeout(3000);
  for (let k = 0; k < 6 && (await etat()).phase !== 'question'; k++) { await an.click('[data-t=suivant]'); await an.waitForTimeout(1500); }
  dit((await etat()).phase === 'question', 'la télécommande lance une question');
  await Promise.all(cells.map(async (p) => { const r = p.locator('[data-rep]').first(); await r.waitFor({ timeout: 6000 }).then(() => r.click()).catch(() => {}); }));
  dit(await jusqua(async () => { const e = await etat(); return Object.keys(e.rep).length === 9; }, 5000), 'réponses reçues (branchés : ' + await co() + ') : ' + Object.keys((await etat()).rep).length + ' / 9');
  if (process.argv[4]) { await tv.screenshot({ path: process.argv[4] + '-tele.png' }); await cells[0].screenshot({ path: process.argv[4] + '-cell.png' }); }
  await b.close(); console.log(mode, ko ? ko + ' ÉCHEC(S)' : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
})();
