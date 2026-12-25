/** A model on this machine, and nothing but this machine. Starts llama-server from an open model file, or uses a server that is already running. */
import { spawn, execFileSync, type ChildProcess } from 'node:child_process'; import { existsSync, readdirSync } from 'node:fs'; import { createServer } from 'node:net'; import { homedir } from 'node:os'; import { join } from 'node:path';
import type { Ask, Reply } from '../src/brain/contract'; import { grammar, prompt, readReply } from '../src/brain/prompt.ts';

export interface Model { id: string; name: string; file: string; /** GB of graphics memory with its working memory. */ needs: number; /** With room for two readings side by side: the scene is read while the child still chooses words. */ wide?: number; /** A small file that guesses ahead for it, if there is one. */ draft?: string; /** Extra fields for the request. */ extra?: object }
/** Only Gemma is used by itself. In the audition (server/audition.ts) it understood 117 of 119 sentences and kept each person's way of speaking. A.X and Kanana, both made in Korea and smaller, mixed up who was who and said the child's words back; they start only when asked for with BRAIN=ax or BRAIN=kanana. Written lines are better than either. */
export const MODELS: Model[] = [
  { id: 'gemma', name: 'Gemma 4 12B', file: 'gemma-4-12b-it-qat-q4_0.gguf', needs: 8.8, wide: 10.3, draft: 'mtp-gemma-4-12b-it-qat.gguf', extra: { chat_template_kwargs: { enable_thinking: false } } },
  { id: 'kanana', name: 'Kanana 1.5 8B', file: 'kanana-1.5-8b-q4_k_m.gguf', needs: 6.2 },
  { id: 'ax', name: 'A.X 4.0 Light', file: 'ax-4.0-light-q4_k_m.gguf', needs: 5.8 },
];
const HOME = homedir(), DIR = process.env.BRAIN_MODELS ?? join(HOME, 'models/growing-up');
const program = (): string | null => { if (process.env.LLAMA_SERVER) return process.env.LLAMA_SERVER; const d = join(HOME, 'prism-llamacpp'), l = existsSync(d) ? readdirSync(d).map(x => join(d, x, 'llama-server')).filter(existsSync).sort().reverse() : []; return l[0] ?? ['/usr/local/bin/llama-server', '/usr/bin/llama-server'].find(existsSync) ?? null; };
/** Free graphics memory in GB, or null without such a card. */
const free = (): number | null => { try { return Number(execFileSync('nvidia-smi', ['--query-gpu=memory.free', '--format=csv,noheader,nounits'], { timeout: 4000 }).toString().split('\n')[0]) / 1024; } catch { return null; } };
export interface Brain { name: string; url: string; model: Model | null; ready(): boolean; stop(): void }

/** Picks, starts and watches one model. Never stops anything it did not start. */
export async function start(want = process.env.BRAIN ?? ''): Promise<Brain | { why: string }> {
  if (want === 'none') return { why: 'switched off' }; if (/^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?/.test(want)) return { name: process.env.BRAIN_NAME ?? 'a local model', url: want.replace(/\/$/, ''), model: null, ready: () => true, stop() {} };
  const exe = program(); if (!exe) return { why: 'llama-server is not installed' }; const room = free(), here = MODELS.filter(m => m.id === (want || 'gemma') && existsSync(join(DIR, m.file))); if (!here.length) return { why: `no model in ${DIR}` };
  const m = here.find(x => room !== null && x.needs <= room); if (!m) return { why: `not enough free graphics memory (${room?.toFixed(1) ?? 0} GB)` };
  const two = process.env.WIDE !== '0' && (room ?? 0) >= (m.wide ?? m.needs) + 0.3;
  const port = await new Promise<number>(done => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address() as { port: number }; s.close(() => done(port)); }); });
  const lib = [join(exe, '..'), '/usr/local/lib/ollama/cuda_v12', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':'); let up = false, dead = false;
  const p: ChildProcess = spawn(exe, ['-m', join(DIR, m.file), '--host', '127.0.0.1', '--port', String(port), '-ngl', '99', '-c', two ? '8192' : '4096', '-np', two ? '2' : '1', '-fa', 'on', '--jinja', '--no-webui', '--swa-full', '--reasoning-budget', '0', ...(m.draft && !process.env.NO_DRAFT && existsSync(join(DIR, m.draft)) ? ['--spec-type', 'draft-mtp', '-md', join(DIR, m.draft), '-ngld', '99', '--spec-draft-n-max', process.env.DRAFT_N ?? '4'] : [])], { env: { ...process.env, LD_LIBRARY_PATH: lib }, stdio: process.env.BRAIN_LOG ? 'inherit' : 'ignore' }); p.on('exit', () => { dead = true; up = false; });
  const url = `http://127.0.0.1:${port}`; for (let i = 0; i < 240 && !dead && !up; i++) { await new Promise(r => setTimeout(r, 500)); up = await fetch(`${url}/health`).then(r => r.ok, () => false); } if (!up) { p.kill(); return { why: `${m.name} did not start` }; }
  process.on('exit', () => p.kill()); return { name: m.name, url, model: m, ready: () => up && !dead, stop: () => void p.kill() };
}
async function post<T>(url: string, d: object, signal?: AbortSignal): Promise<T> { const r = await fetch(url, { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) }); if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`); return await r.json() as T; }
/** The plain completion with the model's own template, streamed: the caller sees each piece as it comes. */
export async function write(b: Brain, system: string, user: string, shape: string, tokens: number, heat: number, signal?: AbortSignal, piece?: (all: string) => void): Promise<string> {
  const t = await post<{ prompt: string }>(`${b.url}/apply-template`, { messages: [{ role: 'system', content: system }, { role: 'user', content: user }], ...b.model?.extra }, signal);
  const r = await fetch(`${b.url}/completion`, { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: t.prompt, grammar: shape, temperature: heat, top_p: 0.9, min_p: 0.05, n_predict: tokens, cache_prompt: true, stream: true }) }); if (!r.ok || !r.body) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`);
  let all = '', left = ''; const dec = new TextDecoder(); for await (const c of r.body) { left += dec.decode(c as Uint8Array, { stream: true }); const l = left.split('\n'); left = l.pop()!; for (const x of l) if (x.startsWith('data: ')) { const d = JSON.parse(x.slice(6)) as { content?: string }; if (d.content) { all += d.content; piece?.(all); } } } return all;
}
export const think = async (b: Brain, a: Ask, signal?: AbortSignal, piece?: (all: string) => void): Promise<Reply | null> => { const p = prompt(a); return readReply(await write(b, p.system, p.user, grammar(a), 230, 0.7, signal, piece)); };
/** Reads a scene before anything is said in it, so that the answer has only the sentence left to read. */
export const warm = async (b: Brain, a: Ask, signal?: AbortSignal): Promise<void> => { const p = prompt(a), t = await post<{ prompt: string }>(`${b.url}/apply-template`, { messages: [{ role: 'system', content: p.system }, { role: 'user', content: p.user }], ...b.model?.extra }, signal); await post(`${b.url}/completion`, { prompt: t.prompt, n_predict: 0, cache_prompt: true }, signal); };
