// Sert le site + le relais en local : node tests/serveur-local.mjs [port] [sansRelais]
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { traiter } from '../netlify/functions/liaison.mjs';
const T = { html: 'text/html; charset=utf-8', png: 'image/png', mp3: 'audio/mpeg', mp4: 'video/mp4' }; const M = new Map(); let nb = 0;
const lag = () => new Promise((r) => setTimeout(r, 40)); // imite Netlify Blobs
const S = { async set(k, v, o) { await lag(); M.set(k, { v, o }); }, async setJSON(k, v, o) { await lag(); M.set(k, { v: JSON.stringify(v), o }); }, async get(k, o) { await lag(); const x = M.get(k); return x ? (o?.type === 'json' ? JSON.parse(x.v) : x.v) : null; }, async getMetadata(k) { return M.has(k) ? { metadata: M.get(k).o.metadata } : null; }, async delete(k) { M.delete(k); }, async list(o) { await lag(); return { blobs: [...M.keys()].filter((k) => k.startsWith(o?.prefix || '')).map((key) => ({ key })) }; } };
http.createServer(async (q, r) => { const p = q.url.split('?')[0].replace(/\.\./g, '');
  if (p === '/liaison') { if (process.argv[3] === 'sansRelais') { r.writeHead(404); r.end(); return; } nb++; let b = ''; for await (const c of q) b += c; const [o, st] = await traiter(JSON.parse(b), S); r.writeHead(st || 200, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); return; }
  const f = p === '/' ? '/index.html' : p; try { const b = await readFile(new URL('../site' + f, import.meta.url)); r.writeHead(200, { 'content-type': T[f.split('.').pop()] || '' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(+process.argv[2] || 8899);
process.on('SIGTERM', () => { console.log('appels au relais :', nb, '· restes :', M.size); process.exit(0); });
