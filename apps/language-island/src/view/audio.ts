// Every sound is made here. Voices are formants that follow the spelling; each kind of water has its own way of sounding;
// one eight-bar tune is played on strings by day, sung by the fire, and played and sung together at the end.
import type { PerspectiveCamera } from "three";
import { PLACES, POOLS, STREAM, WATERS, dist, land, type V2 } from "../sim/island";
import type { Who, World } from "../sim/world";
import { LOOKS } from "./build";
const VOW: Record<string, [number, number]> = { a: [800, 1250], e: [480, 1950], i: [310, 2350], o: [480, 880], u: [340, 720] };
/** The tune: eight bars of four beats, in semitones; null holds the note before. Two bars to a phrase, one phrase for each thing the boat is given. */
const TUNE: (number | null)[] = [0, null, 2, 3, 5, null, 3, 2, 3, null, 5, 7, 5, null, null, null, 7, null, 9, 7, 5, null, 3, 5, 3, 2, 0, 2, 0, null, null, null];
const BEAT = 0.62, near = (d: number, full: number, gone: number) => Math.min(1, Math.max(0, 1 - (d - full) / (gone - full))), clamp = (v: number) => Math.max(-1, Math.min(1, v));
type Ctx = AudioContext | OfflineAudioContext;
export class Sound {
  ctx?: Ctx; out!: GainNode; muted = false; private hushed = false; private noise!: AudioBuffer; private beds!: GainNode; private fx!: GainNode; private voices!: GainNode; private stone!: GainNode; private bed: Record<string, { g: GainNode; p: StereoPannerNode }> = {};
  private ear = { x: 0, z: 0, rx: 1, rz: 0 }; private wait: Record<string, number> = {}; private beat = 0; private rest = 6; private song = 0; private songAt = 0; private last = -9;
  start() {
    if (this.ctx) { if (this.ctx.state === "suspended") void (this.ctx as AudioContext).resume(); return; }
    try { this.attach(new AudioContext({ latencyHint: "interactive" })); } catch { /* no sound card: the island is silent */ }
  }
  attach(c: Ctx) {
    this.ctx = c; const n = (this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = b * 1.6; }
    const lim = c.createDynamicsCompressor(), bus = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }; lim.threshold.value = -9; lim.ratio.value = 8; lim.connect(c.destination);
    this.out = bus(this.level, lim); this.beds = bus(1, this.out); this.fx = bus(1, this.out); this.voices = bus(3, this.out);
    // the cave answers: 2.5 seconds of stone
    const len = Math.floor(c.sampleRate * 2.5), ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const u = i / len, a = 0.16 + 0.5 * (1 - u); lp += ((Math.random() * 2 - 1) - lp) * a; q[i] = lp * Math.pow(1 - u, 2.6) * (i < 700 ? i / 700 : 1); } }
    const rev = c.createConvolver(); rev.buffer = ir; rev.connect(this.out); this.stone = bus(0, rev); this.voices.connect(this.stone); this.fx.connect(this.stone);
    const bed = (k: string, type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = n; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.3; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(p).connect(this.beds); s.start(0, Math.random() * 2); this.bed[k] = { g, p }; };
    bed("deep", "lowpass", 150, 0.4); bed("wash", "highpass", 3400, 0.3); bed("stream", "bandpass", 3000, 0.9); bed("rain", "highpass", 3200, 0.3); bed("fire", "bandpass", 420, 0.7);
  }
  private get level() { return this.muted || this.hushed ? 0 : 1.35; }
  private apply() { if (this.ctx) this.out.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.08); }
  mute(m: boolean) { this.muted = m; this.apply(); }
  hush(m: boolean) { this.hushed = m; this.apply(); }

  // ---------------------------------------------------------------- instruments
  private pan(at: V2 | undefined) { if (!at) return 0; const dx = at.x - this.ear.x, dz = at.z - this.ear.z, d = Math.hypot(dx, dz) || 1; return clamp((dx * this.ear.rx + dz * this.ear.rz) / d) * Math.min(1, d / 5) * 0.8; }
  private from(at: V2 | undefined, bus: AudioNode) { const p = this.ctx!.createStereoPanner(); p.pan.value = this.pan(at); p.connect(bus); return p; }
  private burst(t: number, f: number, dur: number, g: number, to: AudioNode, type: BiquadFilterType = "bandpass", q = 1.2, f2 = f, rise = 0.2) { const c = this.ctx!, s = c.createBufferSource(), fl = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; s.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2 !== f) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q; a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + dur * rise); a.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(fl).connect(a).connect(to); s.start(t, Math.random() * 2); s.stop(t + dur + 0.02); }
  private string(t: number, f: number, g: number, to: AudioNode, bright = 0.4) { const c = this.ctx!, N = Math.round(c.sampleRate / f), len = Math.floor(c.sampleRate * 2.4), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = i < N ? (Math.random() * 2 - 1) * bright + Math.sin((i / N) * Math.PI * 2) * 0.5 : (d[i - N] + (d[i - N - 1] ?? 0)) * 0.4977; for (let i = len - 2000; i < len; i++) d[i] *= (len - i) / 2000; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = (f * N) / c.sampleRate; a.gain.value = g; s.connect(a).connect(to); s.start(t); }
  private blip(t: number, f0: number, f1: number, dur: number, g: number, to: AudioNode, type: OscillatorType = "sine") { const c = this.ctx!, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.006); a.gain.exponentialRampToValueAtTime(0.0005, t + dur); o.connect(a).connect(to); o.start(t); o.stop(t + dur + 0.02); }
  private vowel(t: number, v: string, f: number, f2: number, dur: number, g: number, to: AudioNode) { const c = this.ctx!, o = c.createOscillator(), a = c.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f2, t + dur); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + Math.min(0.03, dur * 0.2)); a.gain.setValueAtTime(g, t + dur * 0.65); a.gain.linearRampToValueAtTime(0, t + dur); VOW[v].forEach((F, i) => { const q = c.createBiquadFilter(), k = c.createGain(); q.type = "bandpass"; q.frequency.value = F * (f > 260 ? 1.12 : 1); q.Q.value = 7; k.gain.value = i ? 0.75 : 1.5; o.connect(q).connect(k).connect(a); }); a.connect(to); o.start(t); o.stop(t + dur + 0.02); }

  /** Reads the words aloud from their spelling. Everything else on the island steps back while someone speaks. */
  say(text: string, who: Who, at: V2, d: number) {
    if (!this.ctx || this.muted) return; const L = LOOKS[who as Exclude<Who, "bird">], base = 165 * (L?.pitch || 1.1), g = 0.32 / (1 + Math.max(0, d - 4) / 9), to = this.from(who === "player" ? undefined : at, this.voices), t0 = this.ctx.currentTime; let t = t0 + 0.03; const ls = text.toLowerCase(), q = ls.includes("?"), n = ls.length;
    for (let i = 0; i < n; i++) {
      const ch = ls[i], k = i / n, f = base * (1.12 - k * 0.2 + Math.sin(i * 1.9) * 0.035 + (q && k > 0.6 ? (k - 0.6) * 0.9 : 0));
      if (VOW[ch]) { const last = !/[a-z]/.test(ls[i + 1] ?? " "), dur = last ? 0.19 : 0.125; this.vowel(t, ch, f, f * (last ? 0.94 : 1.01), dur, g, to); t += dur * 0.94; }
      else if (/[ptk]/.test(ch)) { this.burst(t + 0.025, ch === "p" ? 700 : ch === "t" ? 3600 : 1900, 0.03, g * 1.5, to); t += 0.055; }
      else if (/[sh]/.test(ch)) { this.burst(t, ch === "s" ? 5200 : 1700, 0.085, g * (ch === "s" ? 0.6 : 0.45), to); t += 0.07; }
      else if (/[mnlrvybdgw]/.test(ch)) { this.vowel(t, "u", f * 0.97, f, 0.07, g * 0.5, to); t += 0.055; }
      else if (ch === " ") t += 0.085; else if (/[.?!]/.test(ch)) t += 0.2;
    }
    const b = this.beds.gain; b.cancelScheduledValues(t0); b.setTargetAtTime(0.3, t0, 0.035); b.setTargetAtTime(1, t, 0.22);
  }
  cue(k: string) {
    if (!this.ctx || this.muted) return; const t = this.ctx.currentTime, to = this.fx, tune = (from: number, n: number, gap: number, root: number) => TUNE.slice(from, from + n).forEach((s, i) => s !== null && this.string(t + 0.05 + i * gap, root * 2 ** (s / 12), 0.085, to));
    if (k === "pick") this.blip(t, 320, 520, 0.09, 0.07, to, "triangle"); else if (k === "put") this.blip(t, 190, 110, 0.13, 0.12, to, "triangle"); else if (k === "fill") for (let i = 0; i < 6; i++) this.blip(t + i * 0.07, 420 + i * 90, 760 + i * 120, 0.08, 0.05, to); else if (k === "fail") { this.blip(t, 120, 95, 0.25, 0.12, to, "triangle"); this.burst(t, 300, 0.25, 0.08, to); }
    else if (k === "give") tune(0, 5, 0.17, 196); else if (k === "mended") tune(0, 13, 0.17, 196); else if (k === "lamp") tune(8, 5, 0.3, 146.8); else if (k === "aboard") { this.beat = 0; this.rest = 1.6; } else if (k === "missed") tune(24, 5, 0.34, 146.8);
    else if (k === "laugh") for (let i = 0; i < 6; i++) this.vowel(t + i * 0.13, "i", 330 - i * 12, 300 - i * 12, 0.09, 0.09, this.voices); else if (k === "note") this.blip(t, 900, 700, 0.05, 0.03, to);
  }

  update(w: World, dt: number, cam: PerspectiveCamera) {
    if (!this.ctx || this.muted || !dt) return; const p = w.player, now = this.ctx.currentTime, e = cam.matrixWorld.elements, every = (k: string, gap: () => number, f: () => void) => { this.wait[k] = (this.wait[k] ?? 0) - dt; if (this.wait[k] < 0) { this.wait[k] = gap(); f(); } }, set = (k: string, v: number, at?: V2) => { this.bed[k].g.gain.setTargetAtTime(v, now, 0.25); this.bed[k].p.pan.setTargetAtTime(this.pan(at), now, 0.15); };
    this.ear = { x: p.x, z: p.z, rx: e[0], rz: e[2] }; const n = Math.hypot(e[0], e[2]) || 1; this.ear.rx /= n; this.ear.rz /= n;
    const r = Math.hypot(p.x, p.z) || 1, sea: V2 = { x: (p.x / r) * 36, z: (p.z / r) * 36 }, cave = near(dist(p, WATERS.tiki), 3.5, 7.5), open = (1 - cave * 0.88) * near(34 - r, 0, 26), brook = STREAM.reduce((a, b) => (dist(a, p) < dist(b, p) ? a : b)), pool = POOLS.reduce((a, b) => (dist(a, p) < dist(b, p) ? a : b)), run = near(dist(p, brook), 1.5, 11), calm = near(dist(p, pool), 2, 8), wild = near(dist(p, WATERS.hasha), 5, 20), hot = near(dist(p, PLACES.fire), 2, 13);
    this.stone.gain.setTargetAtTime(cave * 0.9, now, 0.2);
    set("deep", 0.10 + 0.2 * open, sea); set("wash", 0.004 + 0.012 * open * (1 - calm * 0.6), sea); set("stream", run * run * 0.035, brook); set("rain", w.rain * 0.05); set("fire", hot * 0.035 * (0.5 + Math.random()), PLACES.fire);
    // the sea comes in as separate waves: rising, it lifts and falls over; going out, it drags the stones back
    every("wave", () => 3.4 + Math.random() * 2.2, () => { const g = Math.max(0.05, open) * (1 - calm * 0.5) * (0.8 + Math.random() * 0.4), to = this.from(sea, this.beds); if (w.rising) { this.burst(now, 170, 1.9, 0.2 * g, to, "lowpass", 0.5, 620, 0.85); this.burst(now + 1.5, 2400, 1.3, 0.085 * g, to, "bandpass", 0.4, 1200, 0.06); } else { this.burst(now, 5200, 2.9, 0.075 * g, to, "highpass", 0.4, 2600, 0.22); for (let i = 0; i < 9 * g; i++) this.burst(now + 0.5 + Math.random() * 1.9, 2600 + Math.random() * 1800, 0.02, 0.09 * g, to, "bandpass", 6); } });
    // breaking on rock: a blow, then spray coming down
    if (wild > 0) every("break", () => 2.9 + Math.random() * 0.7, () => { const to = this.from(WATERS.hasha, this.beds), g = wild * wild; this.blip(now, 95, 38, 0.5, 0.5 * g, to); this.burst(now, 900, 0.7, 0.42 * g, to, "lowpass", 0.4, 260, 0.03); this.burst(now + 0.14, 4200, 1.7, 0.13 * g, to, "highpass", 0.3, 6400, 0.12); });
    // running water: a great many small pitched bubbles
    if (run > 0) every("run", () => 0.045 + Math.random() * 0.07, () => { const f = 520 + Math.random() * 900; this.blip(now + Math.random() * 0.04, f, f * (1.25 + Math.random() * 0.5), 0.045 + Math.random() * 0.04, run * run * (0.02 + Math.random() * 0.03), this.from(brook, this.beds)); });
    // standing water: almost nothing, and now and then one ring opening
    if (calm > 0) every("calm", () => 2.6 + Math.random() * 3.4, () => { const to = this.from(pool, this.beds); this.blip(now, 330, 290, 0.9, 0.06 * calm, to); this.blip(now, 990, 880, 0.35, 0.018 * calm, to); });
    // dripping: the same drop, over and over, and the cave's answer to it
    const dry = near(dist(p, WATERS.tiki), 4, 16); if (dry > 0) every("drip", () => 1.15, () => { const to = this.from(WATERS.tiki, this.fx), f = 1050 + Math.random() * 260; this.blip(now, f, f * 1.9, 0.09, 0.16 * dry * dry, to); this.blip(now + 0.11, f * 1.3, f * 2.1, 0.05, 0.05 * dry * dry, to); });
    if (w.rain > 0.3) every("rain", () => 0.03 + Math.random() * 0.06, () => this.burst(now, 3000 + Math.random() * 3500, 0.012, 0.05 * w.rain, this.from({ x: p.x + Math.random() * 8 - 4, z: p.z + Math.random() * 8 - 4 }, this.beds), "bandpass", 5));
    // boiling: low bubbles in a pot; and wood cracking
    if (hot > 0) { if (w.boiling) every("boil", () => 0.07 + Math.random() * 0.13, () => { const f = 150 + Math.random() * 170; this.blip(now, f, f * 1.7, 0.07, 0.05 * hot, this.from(PLACES.fire, this.beds)); }); every("crack", () => 0.25 + Math.random() * 1.5, () => this.burst(now, 1500 + Math.random() * 2500, 0.018, 0.1 * hot, this.from(PLACES.fire, this.beds), "bandpass", 3)); }
    every("life", () => (w.night ? 0.7 + Math.random() * 0.8 : 2.5 + Math.random() * 5), () => { const to = this.from({ x: p.x + Math.random() * 20 - 10, z: p.z - 6 }, this.beds); if (w.night) for (let i = 0; i < 3; i++) this.blip(now + i * 0.055, 4100, 4000, 0.035, 0.011 * (1 - open * 0.7) * (1 - cave), to); else if (w.rain < 0.3) { const b = 2100 + Math.random() * 1300; for (let i = 0; i < 2 + Math.random() * 3; i++) this.blip(now + i * 0.13, b, b * (Math.random() < 0.5 ? 1.35 : 0.8), 0.09, 0.016 * (1 - cave), to); } });
    if (p.speed > 0.6 && p.pose === "stand") { this.wait.step = (this.wait.step ?? 0) - dt * p.speed; if (this.wait.step < 0) { this.wait.step = 1.35; const y = land(p.x, p.z), wet = y < w.sea; this.burst(now, wet ? 950 : y < 1.55 ? 2100 : 640, wet ? 0.16 : 0.07, wet ? 0.12 : 0.05, this.fx, "bandpass", 0.8); } }
    // people singing the tune, all of it, in whatever voices are there
    const end = w.stage === 6, choir = w.folk.filter((a) => a.now?.v === "lila" && dist(a, p) < (end ? 120 : 22)).slice(0, 4), root = end || w.night ? 146.8 : 164.8;
    this.songAt -= dt; if (this.songAt < 0) { this.songAt += BEAT; if (this.songAt < 0) this.songAt = BEAT; const i = this.song++ % 32, s = TUNE[i]; if (!choir.length && !end) this.song = 0; else if (s !== null) { let hold = 1; while (TUNE[(i + hold) % 32] === null) hold++; choir.forEach((a, k) => { const L = LOOKS[a.id as "pim"], f = root * (L.pitch > 1.05 ? 2 : L.pitch < 0.75 ? 0.5 : 1) * 2 ** ((s + (k === 2 ? 7 : 0)) / 12); this.vowel(now + Math.random() * 0.04, "aoua"[(i >> 1) % 4], f, f * 1.004, hold * BEAT * 0.96, (0.075 / Math.sqrt(choir.length)) * near(dist(a, p), 6, end ? 130 : 26), this.from(a, end ? this.fx : this.beds)); }); if (end) { this.string(now, root * 2 ** (s / 12), 0.075, this.fx); if (i % 4 === 0) this.string(now, (root / 2) * (i % 16 === 8 ? 1.335 : 1), 0.06, this.fx, 0.25); } } }
    // strings by day, low: as much of the tune as the boat has parts
    if (!end && !choir.length) { this.rest -= dt; if (this.rest < 0) { const parts = 1 + +w.boat.rope + +w.boat.sealed + +w.boat.mast, i = this.beat++; if (i >= parts * 8) { this.beat = 0; this.rest = 16 + Math.random() * 16; } else { this.rest += BEAT * (i % 8 === 7 ? 1.25 : 1); if (this.rest < 0) this.rest = BEAT; const s = TUNE[i]; if (s !== null && now - this.last > 0.1) { this.last = now; this.string(now, (w.night ? 98 : 110) * 2 ** (s / 12), 0.075, this.beds, 0.35); } } } }
  }
}
