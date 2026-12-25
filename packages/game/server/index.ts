/** npm start   the game with somebody at home: serves dist/ and answers brain/ from a model on this machine.
 *  PORT=4340 HOST=127.0.0.1 · BRAIN=gemma|kanana|ax|none, or http://localhost:… of a server that already runs. Without a model it still serves the whole game. */
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs'; import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'; import { execFileSync } from 'node:child_process'; import { dirname, extname, join, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
import type { Ask, Reply } from '../src/brain/contract'; import { start, think, warm, type Brain } from './model.ts';
const TOWN = process.argv.includes('--town') ? process.argv[process.argv.indexOf('--town') + 1] : '';
if (TOWN && !['clervanne', 'salvane', 'yunpo'].includes(TOWN)) { console.log(`There is no town '${TOWN}'. Choose clervanne, salvane or yunpo.`); process.exit(1); }
const DIST = process.env.DIST ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'dist'), PORT = Number(process.env.PORT ?? 4340), HOST = process.env.HOST ?? '127.0.0.1';
// Built on the first start, whenever a source file is newer than the build, and after `npm start -- --build`.
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), built = join(DIST, 'index.html'), stale = (): boolean => { const at = statSync(built).mtimeMs; return ['index.html', 'vite.config.ts', 'src'].some(f => (statSync(join(root, f)).isDirectory() ? (readdirSync(join(root, f), { recursive: true }) as string[]).map(x => join(root, f, x)) : [join(root, f)]).some(x => { const s = statSync(x); return s.isFile() && s.mtimeMs > at; })); };
if (!existsSync(built) || process.argv.includes('--build') || (!process.env.DIST && stale())) { console.log('Building the game…'); execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] }); }
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm' };
let brain: Brain | null = null, why = 'waking up', asking = 0; const kept = new Map<string, Reply>();
const wake = async (): Promise<void> => { const b = await start(); if (!('why' in b)) { brain = b; why = ''; console.log(`${b.name} is listening.`); return; } if (b.why !== why) console.log(`No model: ${b.why}. The written lines speak.`); why = b.why; if (/memory|did not start/.test(why)) setTimeout(() => void wake(), 30_000); }; void wake(); // Another program may give the card back later.
const json = (r: ServerResponse, code: number, d: unknown) => { r.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(d)); };
const body = async (q: IncomingMessage): Promise<unknown> => { const l: Buffer[] = []; let n = 0; for await (const c of q) { n += (c as Buffer).length; if (n > 32_000) throw new Error('too long'); l.push(c as Buffer); } return JSON.parse(Buffer.concat(l).toString()); };

const server = createServer((q, r) => void (async () => {
  const path = normalize(decodeURIComponent(new URL(q.url ?? '/', 'http://x').pathname));
  if (path === '/brain/status') return json(r, 200, { ready: !!brain?.ready(), name: brain?.name ?? null, why });
  // Only the page this server gave out may ask.
  if (q.method === 'POST' && q.headers.origin && new URL(q.headers.origin).host !== q.headers.host) return json(r, 403, null);
  if (path === '/brain/warm' && q.method === 'POST') { const a = await body(q) as Ask; if (brain?.ready() && !asking) await warm(brain, a); return json(r, 200, null); }
  if (path === '/brain/think' && q.method === 'POST') {
    if (!brain?.ready() || asking > 2) return json(r, 503, null);
    const a = await body(q) as Ask, key = JSON.stringify([a.text, a.scene[0], a.voices.map(v => [v.name, v.deeds, v.meant]), a.talk.slice(-2), a.asked, a.after, a.memory]), had = kept.get(key), gone = new AbortController(); if (had) return json(r, 200, had); r.on('close', () => gone.abort()); asking++;
    try { const t = performance.now(), d = await think(brain, a, gone.signal); if (process.env.BRAIN_LOG) console.log(Math.round(performance.now() - t), 'ms', a.text, JSON.stringify(d)); if (d) { kept.set(key, d); if (kept.size > 400) kept.delete(kept.keys().next().value!); } return json(r, 200, d); } finally { asking--; }
  }
  // `--town clervanne` opens that town and no other.
  if (TOWN && path === '/' && !new URL(q.url ?? '/', 'http://x').searchParams.has('town')) { r.writeHead(302, { location: `/?town=${TOWN}`, 'cache-control': 'no-store' }).end(); return; }
  const f = join(DIST, path === '/' ? 'index.html' : path); if (!f.startsWith(DIST) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream', 'cache-control': f.endsWith('.html') ? 'no-store' : 'max-age=3600' });
  // The page learns here that somebody can think. Opened from anywhere else it never asks.
  if (f.endsWith('index.html')) { r.end(readFileSync(f, 'utf8').replace('<head>', '<head><meta name="brain" content="brain/">')); return; } createReadStream(f).pipe(r);
})().catch(e => { if (!r.headersSent) json(r, 500, null); else r.end(); if ((e as Error).name !== 'AbortError') console.log('error', (e as Error).message); }));
server.on('error', e => { console.log((e as NodeJS.ErrnoException).code === 'EADDRINUSE' ? `Port ${PORT} is in use. Is the game already running? http://${HOST}:${PORT}/` : e.message); process.exit(1); }); server.listen(PORT, HOST, () => console.log(`http://${HOST}:${PORT}/`)); for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { brain?.stop(); process.exit(0); });
