import { spoken, type Syl } from './hangul';
/** A mouth and a throat worked out sample by sample: a buzzing source sent through the resonances of a vowel, with breath, hiss and small explosions for the consonants. Pure. */
export const RATE = 24000;
export interface Voice {
  /** Middle of the speaking voice. */ hz: number; /** How far it moves, 1 ordinary. */ span: number; /** Length of the throat: 1 a man, 1.17 a woman, 1.4 a child of five. */ size: number;
  /** All 0..1. */ breath: number; rough: number; bright: number; /** 1 ordinary, 0.85 slow. */ pace: number;
}
export type Force = 'whisper' | 'talk' | 'shout';
export interface Speech { sound: Float32Array; seconds: number; /** How far the mouth is open, 50 a second. */ open: Float32Array; /** When each syllable begins, and which letter it is. */ marks: { t: number; at: number }[] }

/** Resonances of a man's vowels. */
const F: Record<string, [number, number, number]> = { a: [780, 1300, 2550], eo: [570, 960, 2560], o: [390, 720, 2520], u: [350, 860, 2380], eu: [390, 1420, 2420], i: [285, 2250, 3050], e: [500, 1880, 2600], y: [280, 2200, 2950], w: [310, 700, 2300] };
const WIDE: Record<string, number> = { a: 1, eo: 0.72, o: 0.42, u: 0.24, eu: 0.26, i: 0.2, e: 0.55 };
const VOWEL: Record<string, [string, string]> = { ya: ['y', 'a'], yeo: ['y', 'eo'], yo: ['y', 'o'], yu: ['y', 'u'], ye: ['y', 'e'], wa: ['w', 'a'], wo: ['w', 'eo'], we: ['w', 'e'], wi: ['w', 'i'], ui: ['eu', 'i'] };
type Three = [number, number, number];
interface Seg { d: number; f: Three; /** voice, breath, hiss, hiss centre, nose */ v?: number; h?: number; s?: number; c?: number; n?: number; open?: number; /** Stretches with the pace. */ soft?: boolean; syl: number }
const LIPS: Three = [260, 850, 2250], RIDGE: Three = [260, 1750, 2700], PALATE: Three = [260, 2050, 2850], back = (f: Three): Three => [270, f[1] * 1.04 + 160, Math.max(f[1] + 420, f[2] * 0.9)];
const place = (c: string, f: Three): Three => ('b pp p m'.split(' ').includes(c) ? LIPS : 'j jj ch'.split(' ').includes(c) ? PALATE : 'g kk k ng'.split(' ').includes(c) ? back(f) : RIDGE), burst = (c: string, f: Three) => ('b pp p'.split(' ').includes(c) ? 1000 : 'g kk k'.split(' ').includes(c) ? f[1] * 1.1 + 150 : 4200);

function segments(s: Syl[]): Seg[] {
  const out: Seg[] = [];
  s.forEach((x, i) => {
    const before = s[i - 1], quiet = !before || !!before.end, [glide, core] = VOWEL[x.v] ?? ['', x.v], f = F[core], first = glide ? F[glide] : f, at = place(x.on, first), c = x.on, front = x.v === 'i' || x.v === 'wi' || glide === 'y', add = (d: number, o: Partial<Seg>) => out.push({ d, f, syl: i, ...o }), loose = quiet || (x.head && 'ktp'.includes(before.off));
    if ('gdb'.includes(c) && c) { if (loose) { add(0.008, { f: at, s: 0.4, c: burst(c, first) }); add(0.026, { f: first, h: 0.42, v: 0.1 }); } else { add(0.042, { f: at, v: 0.2 }); add(0.006, { f: at, v: 0.3, s: 0.16, c: burst(c, first) }); } }
    else if (c === 'k' || c === 't' || c === 'p') { if (!quiet) add(0.055, { f: at }); add(0.012, { f: at, s: 0.75, c: burst(c, first) }); add(0.052, { f: first, h: 0.75 }); }
    else if (c === 'kk' || c === 'tt' || c === 'pp') { if (!quiet) add(0.088, { f: at }); add(0.007, { f: at, s: 0.6, c: burst(c, first) }); }
    else if (c === 'j') { if (!loose) add(0.032, { f: at, v: 0.18 }); add(loose ? 0.045 : 0.028, { f: at, s: loose ? 0.4 : 0.26, c: 3700, v: loose ? 0 : 0.25, h: 0.1 }); } else if (c === 'ch') { if (!quiet) add(0.05, { f: at }); add(0.075, { f: at, s: 0.6, c: 3800, h: 0.25 }); } else if (c === 'jj') { if (!quiet) add(0.082, { f: at }); add(0.036, { f: at, s: 0.6, c: 3900 }); }
    else if (c === 's') { add(0.078, { f: at, s: 0.4, c: front ? 4000 : 6200 }); add(0.016, { f: first, h: 0.3 }); } else if (c === 'ss') add(0.112, { f: at, s: 0.62, c: front ? 4200 : 6600 });
    else if (c === 'h') add(quiet ? 0.055 : 0.036, { f: first, h: 0.6, v: quiet ? 0 : 0.45 }); else if (c === 'n' || c === 'm') add(0.058, { f: at, v: 0.62, n: 1, open: c === 'm' ? 0 : 0.12 }); else if (c === 'r') add(0.026, { f: [340, 1500, 2400], v: 0.36, open: 0.2 }); else if (c === 'l') add(0.06, { f: [340, 1250, 2700], v: 0.72, open: 0.2 });
    if (glide) add(glide === 'eu' ? 0.06 : 0.044, { f: first, v: 0.85, open: glide === 'w' ? 0.12 : 0.2 }); const low = x.v === 'eu' || x.v === 'i' || x.v === 'u';
    add(low ? 0.082 : 0.1, { v: 1, soft: true, open: WIDE[core] });
    if (x.off === 'n' || x.off === 'm' || x.off === 'ng') add(0.068, { f: place(x.off === 'n' ? 'd' : x.off, f), v: 0.6, n: 1, open: x.off === 'm' ? 0 : 0.14, soft: x.dur !== undefined }); else if (x.off === 'l') add(0.062, { f: [350, 1300, 2750], v: 0.72, open: 0.25 }); else if (x.off) { const to = place({ k: 'g', t: 'd', p: 'b' }[x.off]!, f); add(0.02, { f: to, v: 0.6 }); add(0.05, { f: to }); }
    if (x.end && i < s.length - 1) add(x.end === ',' ? 0.16 : 0.27, { f: [500, 1500, 2500], open: 0 });
  });
  return out;
}
/** The tune of a Seoul sentence in semitones: a rise at each word, a fall or a lift at the end. Start and end of each syllable. */
export function melody(s: Syl[]): [number, number][] {
  const out: [number, number][] = s.map(() => [0, 0]); let i = 0; const crowd = Math.max(8, s.length);
  while (i < s.length) {
    let j = i + 1; while (j < s.length && !s[j].head) j++; const n = j - i, end = s[j - 1].end, sharp = ['k', 't', 'p', 'kk', 'tt', 'pp', 'ch', 'jj', 's', 'ss', 'h'].includes(s[i].on);
    for (let k = 0; k < n; k++) { let t = k === 0 ? (sharp ? 2 : -1.6) : k === 1 ? 2.2 : 0.4; if (k === n - 1 && !end) t = n === 1 ? 0.6 : 1.6; t -= (i / crowd) * 2; out[i + k] = [t, t]; }
    const z = out[j - 1]; if (end === '?') { z[0] = -0.6; z[1] = 6.5; } else if (end === '!') { z[0] = 3.4; z[1] = -1.4; } else if (end === '~') { z[0] = 3; z[1] = 2.4; } else if (end === ',') { z[0] = 0.8; z[1] = 2.6; } else if (end === '.') { z[0] = -1.4; z[1] = -4.6; } i = j;
  }
  return out;
}
const smooth = (a: Float32Array, r: number) => { if (r < 1) return a; for (let pass = 0; pass < 2; pass++) { const o = a.slice(); let sum = 0; const n = a.length, at = (i: number) => o[Math.max(0, Math.min(n - 1, i))]; for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < n; i++) { a[i] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); } } return a; };

const STEP = 0.004, TAU = Math.PI * 2;
/** Says it. `seconds` is how long the line should last, whatever the pace of the voice. */
export function utter(what: string | Syl[], v: Voice, opt: { force?: Force; seconds?: number; seed?: number } = {}): Speech {
  const s = typeof what === 'string' ? spoken(what) : what, force = opt.force ?? 'talk', segs = segments(s), sung = s.some(x => x.hz); if (!s.length) return { sound: new Float32Array(1), seconds: 0, open: new Float32Array(1), marks: [] };
  // Ends of phrases are held; then vowels take up whatever time is left.
  for (const g of segs) { g.d /= Math.max(0.5, v.pace); if (g.soft) { const e = s[g.syl].end; if (e) g.d *= e === ',' ? 1.4 : e === '~' ? 2.6 : e === '!' ? 1.9 : 1.75; } }
  if (sung) s.forEach((x, i) => { if (!x.dur) return; const mine = segs.filter(g => g.syl === i), hard = mine.filter(g => !g.soft).reduce((a, g) => a + g.d, 0), soft = mine.filter(g => g.soft), have = soft.reduce((a, g) => a + g.d, 0), k = Math.max(0.05, x.dur - hard) / have; for (const g of soft) g.d *= k; });
  else if (opt.seconds) { const all = segs.reduce((a, g) => a + g.d, 0), soft = segs.filter(g => g.soft).reduce((a, g) => a + g.d, 0), k = Math.max(0.55, Math.min(2.1, (opt.seconds - 0.12 - (all - soft)) / soft)); for (const g of segs) if (g.soft) g.d *= k; }
  const total = segs.reduce((a, g) => a + g.d, 0) + 0.1, N = Math.ceil(total / STEP) + 1, track = () => new Float32Array(N), f1 = track(), f2 = track(), f3 = track(), av = track(), ah = track(), as = track(), ac = track(), an = track(), hz = track(), op = track(), tune = melody(s), marks: Speech['marks'] = [];
  let t = 0.02, k = 0, was = -1; const len = s.map((_, i) => segs.filter(g => g.syl === i).reduce((a, g) => a + g.d, 0)), begun: number[] = []; const loudness = force === 'shout' ? 1.25 : 1, wide = v.span * (force === 'shout' ? 1.2 : force === 'whisper' ? 0.4 : 1), lift = force === 'shout' ? 5 : 0;
  const fill = (g: Seg, to: number, on: boolean) => { for (; k < N && k * STEP < to; k++) { f1[k] = g.f[0]; f2[k] = g.f[1]; f3[k] = g.f[2]; ac[k] = g.c ?? 4000; if (!on) continue; av[k] = g.v ?? 0; ah[k] = g.h ?? 0; as[k] = g.s ?? 0; an[k] = g.n ?? 0; op[k] = g.open ?? 0.08; } };
  fill(segs[0], t, false); for (const g of segs) { if (g.syl !== was) { was = g.syl; begun[was] = t; marks.push({ t, at: s[was].at }); } t += g.d; fill(g, t, true); } fill(segs[segs.length - 1], 99, false);
  for (let i = 0, q = 0; i < N; i++) { const u = i * STEP; while (q < s.length - 1 && u >= begun[q + 1]) q++; const p = Math.max(0, Math.min(1, (u - begun[q]) / len[q])), n = s[q].hz; hz[i] = n ? Math.log2(n) * 12 : Math.log2(v.hz) * 12 + lift + (tune[q][0] + (tune[q][1] - tune[q][0]) * p) * wide; }
  smooth(f1, 4); smooth(f2, 5); smooth(f3, 5); smooth(av, 2); smooth(ah, 2); smooth(as, 1); smooth(an, 3); smooth(hz, sung ? 6 : 11); smooth(op, 5);

  // Source and filters
  const M = Math.floor(total * RATE), out = new Float32Array(M), whisper = force === 'whisper'; let seed = (opt.seed ?? 7) * 7919 + 11; const noise = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648) - 1;
  const R = Array.from({ length: 7 }, () => [0, 0]), co = Array.from({ length: 7 }, () => [0, 0, 0]), set = (i: number, f: number, b: number) => { const r = Math.exp((-Math.PI * b) / RATE), c = -r * r, bb = 2 * r * Math.cos((TAU * Math.min(f, RATE * 0.46)) / RATE); co[i][0] = 1 - bb - c; co[i][1] = bb; co[i][2] = c; }, pass = (i: number, x: number) => { const y = co[i][0] * x + co[i][1] * R[i][0] + co[i][2] * R[i][1]; R[i][1] = R[i][0]; R[i][0] = y; return y; };
  let ph = 0, flow = 0, tilt = 0, z1 = 0, z2 = 0, zc = [1, 0, 0], h1 = 0, shimmer = 1, wob = 0, dc = 0, F0 = v.hz; const soft = 1 - Math.exp((-TAU * (2600 + v.bright * 7000) * loudness) / RATE), S = v.size;
  for (let i = 0; i < M; i++) {
    const p = i / RATE / STEP, a = Math.min(N - 2, p | 0), e = p - a, m = (q: Float32Array) => q[a] + (q[a + 1] - q[a]) * e;
    if (i % 24 === 0) {
      const u = i / RATE, x1 = m(f1) * (force === 'shout' ? 1.12 : 1), open = m(an); wob += (noise() - wob) * 0.05; F0 = 2 ** ((m(hz) + wob * (0.35 + v.rough * 2) + (sung ? Math.sin(u * 34) * 0.22 : 0)) / 12); const low = Math.max(x1 * S, F0 * 1.02); // A high voice never sings above its own first resonance.
      set(0, low, 55 + 40 * v.breath + open * 60 + ah[a] * 120); set(1, m(f2) * S, 85 + open * 60); set(2, m(f3) * S, 130); set(3, 3500 * Math.min(1.35, S), 240); set(4, 4600 * Math.min(1.35, S), 320); set(5, 270 * S, 110); const zf = (270 + 260 * open) * S, r = Math.exp((-Math.PI * 110) / RATE), c = -r * r, b = 2 * r * Math.cos((TAU * zf) / RATE), g = 1 - b - c; zc = [1 / g, -b / g, -c / g];
      const hc = m(ac) * (0.55 + S * 0.45); set(6, hc, hc < 1500 ? 700 : hc * 0.32);
    }
    const V = m(av), H = m(ah), Z = m(as); ph += F0 / RATE; if (ph >= 1) { ph -= 1; shimmer = 1 + noise() * (0.04 + v.rough * 0.3); }
    const u = ph < 0.42 ? 0.5 - 0.5 * Math.cos((Math.PI * ph) / 0.42) : ph < 0.62 ? Math.cos((Math.PI * 0.5 * (ph - 0.42)) / 0.2) : 0, d = (u - flow) * (RATE / F0) * 0.12 * shimmer; flow = u; tilt += (d - tilt) * soft;
    const air = noise(), voiced = whisper ? 0 : tilt * V, breath = air * (whisper ? 0.32 * Math.max(V, H) : H * 0.3 + V * v.breath * 0.16 * (0.4 + u));
    let x = voiced + breath; const n0 = pass(5, x), nz = zc[0] * n0 + zc[1] * z1 + zc[2] * z2; z2 = z1; z1 = n0; x = nz; for (let q = 4; q >= 0; q--) x = pass(q, x);
    const lit = x + (x - h1) * 5; h1 = x; const hiss = pass(6, noise()), y = lit * (1 - 0.35 * m(an)) + hiss * Z * (whisper ? 0.7 : 0.66); dc += (y - dc) * 0.004; out[i] = y - dc;
  }
  // Bright enough to be heard over a kitchen.
  let rms = 0, c = 0; for (const x of out) if (Math.abs(x) > 1e-3) { rms += x * x; c++; } const g = 0.19 / Math.sqrt(rms / Math.max(1, c) || 1), fade = RATE * 0.012; for (let i = 0; i < M; i++) out[i] = Math.tanh(out[i] * g * 1.15) * Math.min(1, i / fade, (M - i) / fade);
  const O = new Float32Array(Math.ceil(total * 50) + 1); for (let i = 0; i < O.length; i++) { const q = Math.min(N - 1, Math.round(i / 50 / STEP)); O[i] = op[q] * (force === 'shout' ? 1.25 : force === 'whisper' ? 0.6 : 1); }
  return { sound: out, seconds: total, open: O, marks };
}
