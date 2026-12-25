import type { Vec3 } from '../../core';
import { work, type Made, type Order } from './work';
/** The child's ears: where a sound is, how far, and whether there is a wall between. One place for all of it, so that a voice can make everything else step back. */
export interface Source { at: () => Vec3 | null; /** Metres at which it has fallen to half. */ reach: number; gain: number; /** 0 in the open .. 1 behind a door. */ wall?: () => number; bus?: 'voice' | 'near' | 'out' | 'music'; rate?: number; when?: number; loop?: boolean; echo?: number }
export interface Playing { stop(fade?: number): void; readonly over: boolean; gain(g: number): void }
const KEY = 'living-cities/1/sound';
export type Ears = ReturnType<typeof makeEars>;
export function makeEars() {
  const kept = ((): { v: number; m: boolean } => { try { return { v: 0.8, m: false, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { v: 0.8, m: false }; } })(), ear = { x: 0, y: 0, z: 0, rx: 1, rz: 0 };
  let ctx: AudioContext | null = null, master!: GainNode, bus!: Record<'voice' | 'near' | 'out' | 'music', GainNode>, street!: BiquadFilterNode, room!: GainNode, tail!: GainNode, hall!: GainNode, tried = false;
  // ---------- made to order ----------
  const bank = new Map<string, AudioBuffer>(), waiting = new Map<string, { until: number; use: (m: Made) => void }[]>(); let maker: Worker | null = null;
  const done = (m: Made) => { const l = waiting.get(m.id); waiting.delete(m.id); for (const w of l ?? []) if (performance.now() < w.until) w.use(m); };
  try { maker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); maker.onmessage = (e: MessageEvent<Made>) => done(e.data); maker.onerror = () => { maker = null; waiting.clear(); }; } catch { maker = null; }
  /** Makes something and hands it over, or forgets it if it took too long to matter. */
  const order = (o: Order, use: (m: Made) => void, patience = 1500) => { const w = { until: performance.now() + patience, use }, l = waiting.get(o.id); if (l) { l.push(w); return; } waiting.set(o.id, [w]); if (maker) maker.postMessage(o); else setTimeout(() => done(work(o))); };
  const buffer = (m: Made): AudioBuffer => { const b = ctx!.createBuffer(1, Math.max(1, m.sound.length), m.rate); b.copyToChannel(m.sound as Float32Array<ArrayBuffer>, 0); return b; };
  const get = (o: Order, use: (b: AudioBuffer) => void, patience = 900) => { const b = bank.get(o.id); if (b) return use(b); order(o, m => { if (!ctx) return; let x = bank.get(o.id); if (!x) { x = buffer(m); if (bank.size > 220) for (const k of bank.keys()) if (!k.startsWith('bed.')) { bank.delete(k); break; } bank.set(o.id, x); } use(x); }, patience); };

  const wake = () => {
    if (ctx) { if (ctx.state === 'suspended' && !document.hidden) void ctx.resume(); return; } if (!window.AudioContext || tried) return; tried = true;
    try {
      ctx = new AudioContext({ latencyHint: 'interactive' }); const c = ctx, G = (g = 1) => { const n = c.createGain(); n.gain.value = g; return n; }, press = c.createDynamicsCompressor(); press.threshold.value = -15; press.ratio.value = 3.5; press.release.value = 0.22; master = G(0); master.connect(press).connect(c.destination);
      bus = { voice: G(), near: G(), out: G(), music: G(0.4) }; street = c.createBiquadFilter(); street.type = 'lowpass'; street.frequency.value = 18000; bus.voice.connect(master); bus.near.connect(master); bus.out.connect(street).connect(master); bus.music.connect(master);
      // Two rooms: a small papered one for a house, a longer one for halls and music.
      const space = (sec: number, fall: number, dull: number) => { const v = c.createConvolver(), n = Math.round(c.sampleRate * sec), ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { y += (Math.random() * 2 - 1 - y) * dull; d[i] = y * Math.exp(-i / c.sampleRate / fall) * 0.6; } } v.buffer = ir; return v; };
      room = G(); tail = G(0); room.connect(space(0.5, 0.09, 0.5)).connect(tail).connect(master); hall = G(); hall.connect(space(2.2, 0.5, 0.38)).connect(master); level();
    } catch (e) { console.warn('Growing up stays silent:', e); ctx = null; }
  };
  const level = () => { if (ctx) master.gain.setTargetAtTime(kept.m ? 0 : kept.v, ctx.currentTime, 0.08); try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* Not kept; still heard. */ } };
  addEventListener('pointerdown', wake); addEventListener('keydown', wake); document.addEventListener('visibilitychange', () => { if (document.hidden) { void ctx?.suspend(); globalThis.speechSynthesis?.cancel(); } else void ctx?.resume(); });

  const live = new Set<() => boolean>();
  const start = (b: AudioBuffer, s: Source): Playing => {
    const c = ctx!, n = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(); let over = false, base = s.gain; n.buffer = b; n.loop = !!s.loop; n.playbackRate.value = s.rate ?? 1; f.type = 'lowpass'; f.Q.value = 0.4;
    const tune = (now = false) => { const at = s.at(), wall = s.wall?.() ?? 0; let k = base, pan = 0, hz = 15000; if (at) { const dx = at.x - ear.x, dy = at.y - ear.y, dz = at.z - ear.z, d = Math.hypot(dx, dy, dz); k /= 1 + (d / s.reach) ** 1.7; pan = d > 0.3 ? Math.max(-0.8, Math.min(0.8, (dx * ear.rx + dz * ear.rz) / d)) * Math.min(1, d / 2.5) : 0; hz = 15000 / (1 + (d / (s.reach * 5)) ** 2); } k *= 1 - wall * 0.42; hz *= (850 / 15000) ** wall; const t = c.currentTime, T = now ? 0.001 : 0.06; g.gain.setTargetAtTime(k, t, T); p.pan.setTargetAtTime(pan, t, T); f.frequency.setTargetAtTime(Math.max(300, hz), t, T); if (now) { g.gain.value = k; p.pan.value = pan; f.frequency.value = Math.max(300, hz); } };
    n.connect(f).connect(g).connect(p).connect(bus[s.bus ?? 'near']); const e = c.createGain(); e.gain.value = s.echo ?? 0.5; p.connect(e).connect(s.bus === 'music' || (s.echo ?? 0) > 1 ? hall : room); if ((s.echo ?? 0) > 1) e.gain.value = 0.5; tune(true);
    const step = () => { if (!over) tune(); return !over; }; if (s.at() || s.loop) live.add(step); n.onended = () => { over = true; live.delete(step); }; n.start(c.currentTime + (s.when ?? 0), s.loop ? Math.random() * 2 : 0);
    return { stop(fade = 0.15) { if (over) return; over = true; live.delete(step); g.gain.setTargetAtTime(0, c.currentTime, fade / 3); n.stop(c.currentTime + fade * 1.6); }, get over() { return over; }, gain(x) { base = x; if (!s.at()) tune(); } };
  };
  let hush = 0;
  return {
    wake, order, get, start, buffer, ear, get on() { return !!ctx && ctx.state === 'running'; }, get time() { return ctx?.currentTime ?? 0; }, get ctx() { return ctx; },
    volume(x?: number) { if (x !== undefined) { kept.v = Math.max(0, Math.min(1, x)); level(); } return kept.v; }, muted(x?: boolean) { if (x !== undefined) { kept.m = x; level(); if (x) globalThis.speechSynthesis?.cancel(); } return kept.m; },
    /** Each frame. `spoken`: somebody within earshot is speaking, and the rest of the world steps back. */
    frame(dt: number, spoken: boolean, indoors: boolean, snow: number, quick: boolean) { if (!ctx) { if (navigator.userActivation?.hasBeenActive) wake(); return; } if (ctx.state === 'suspended' && navigator.userActivation?.hasBeenActive) wake(); for (const f of live) f(); hush += ((spoken ? 1 : 0) - hush) * (1 - Math.exp(-dt * (spoken ? 7 : 1.6))); const t = ctx.currentTime, k = quick ? 0 : 1; bus.near.gain.setTargetAtTime(k * (1 - hush * 0.45), t, 0.05); bus.out.gain.setTargetAtTime(k * (1 - hush * 0.5) * (indoors ? 0.5 : 1), t, 0.12); bus.music.gain.setTargetAtTime(k * 0.42 * (1 - hush * 0.62), t, 0.2); street.frequency.setTargetAtTime(indoors ? 700 : snow > 0.4 ? 7000 : 18000, t, 0.2); tail.gain.setTargetAtTime(indoors ? 0.8 : 0.12, t, 0.2); },
  };
}
