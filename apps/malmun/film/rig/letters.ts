import * as THREE from 'three/webgpu';
import { float, luminance, mix, positionWorld, smoothstep, uniform, uv, vec2, vec3 } from 'three/tsl';
import { noise as grain, type N } from '../../src/look/air';
import DATA from '../data/letters.json';
import { abs, atan2, bell, clamp, cos, curve, drift, drop, floor, hypot, into, lerp, max, min, noise, out, pick, PI, smooth, smoother, sin, spring, TAU, wind, type V3 } from './ease';

/** The paper labels of the game as things that exist: strips of card with ink letters standing a little proud of them, folded, thrown, blown and lit like everything else in the scene.
 *  Units inside a label are ems of its own type size; y is up from the baseline. */
type Loop = number[]; type Piece = [role: 0 | 1 | 2, ...loops: Loop[]]; const FONT = DATA as unknown as Record<string, [adv: number, pieces: Piece[]]>;
export const PAPER = 0xfff6df, INK = 0x17353a, PERSIMMON = 0xcf4a22, LEAF = 0x2f7a63;
/** The size of a strip as src/ui/paper.css lays it out: padding .1 .42 .16 round a content box from 0.88 above to 0.28 below. */
const TOP = 1.02, FOOT = -0.36, SIDE = 0.42, TRACK = -0.015;
interface Part { g: number; /** 0 first letter, 1 vowel, 2 last. */ role: 0 | 1 | 2; x: number; loops: Loop[]; cx: number; cy: number; /** Counting parts from the start of the text. */ i: number }
interface Glyph { ch: string; x: number; adv: number; word: number; parts: Part[] }

export function setLine(text: string): { glyphs: Glyph[]; width: number; words: { x0: number; x1: number; text: string }[] } {
  let x = 0, word = 0, i = 0; const glyphs: Glyph[] = [], words: { x0: number; x1: number; text: string }[] = []; let from = 0, cur = '';
  for (const ch of text) { if (ch === ' ') { words.push({ x0: from, x1: x, text: cur }); word++; x += 0.235; from = x; cur = ''; continue; } const f = FONT[ch] ?? FONT['·'], adv = f[0] / 1000 + TRACK; cur += ch; glyphs.push({ ch, x, adv, word, parts: f[1].map(([role, ...loops]) => { const L = loops.map(l => l.map(n => n / 1000)); let a = 9, b = -9, c = 9, d = -9; for (let k = 0; k < L[0].length; k += 2) { a = min(a, L[0][k]); b = max(b, L[0][k]); c = min(c, L[0][k + 1]); d = max(d, L[0][k + 1]); } return { g: glyphs.length, role, x, loops: L, cx: (a + b) / 2, cy: (c + d) / 2, i: i++ }; }) }); x += adv; }
  words.push({ x0: from, x1: x, text: cur }); return { glyphs, width: x, words };
}

// ---------- shapes ----------
const pts = (l: Loop): THREE.Vector2[] => { const o: THREE.Vector2[] = []; for (let i = 0; i < l.length; i += 2) o.push(new THREE.Vector2(l[i], l[i + 1])); return o; };
interface Solid { p: Float32Array; n: Float32Array; ix: number[] }
const solids = new Map<string, Solid>();
/** A letter cut out of card `deep` thick, with a small bevel to catch the light. z 0 lies on the paper. */
function solid(loops: Loop[], deep: number, key: string): Solid {
  const had = solids.get(key); if (had) return had; const s = new THREE.Shape(pts(loops[0])); for (const l of loops.slice(1)) s.holes.push(new THREE.Path(pts(l))); const g = new THREE.ExtrudeGeometry(s, { depth: deep * 0.7, bevelEnabled: true, bevelThickness: deep * 0.3, bevelSize: deep * 0.22, bevelOffset: -deep * 0.22, bevelSegments: 2, curveSegments: 1 });
  const p = g.getAttribute('position').array as Float32Array, n = g.getAttribute('normal').array as Float32Array, o = { p: Float32Array.from(p), n: Float32Array.from(n), ix: g.index ? [...g.index.array] : Array.from({ length: p.length / 3 }, (_, i) => i) }; g.dispose(); solids.set(key, o); return o;
}
/** n points at even distances round an outline, beginning at its lowest left. */
function around(l: Loop, n: number): Loop { const m = l.length / 2, L = [0]; let at = 0, best = 1e9; for (let i = 0; i < m; i++) { const v = l[i * 2] * 0.4 + l[i * 2 + 1]; if (v < best) { best = v; at = i; } } for (let i = 0; i < m; i++) { const a = (at + i) % m, b = (at + i + 1) % m; L.push(L[i] + hypot(l[b * 2] - l[a * 2], l[b * 2 + 1] - l[a * 2 + 1])); } const o: Loop = []; let j = 0; for (let k = 0; k < n; k++) { const d = (k / n) * L[m]; while (j < m - 1 && L[j + 1] < d) j++; const t = (d - L[j]) / (L[j + 1] - L[j] || 1), a = (at + j) % m, b = (at + j + 1) % m; o.push(lerp(l[a * 2], l[b * 2], t), lerp(l[a * 2 + 1], l[b * 2 + 1], t)); } return o; }
/** A pen line that never makes a letter: loops and zigzags across the room a glyph takes. s 0..1 along it. */
const scrawl = (seed: number, w: number) => { const turns = 1.6 + pick(seed, 1) * 1.6, tall = 0.24 + pick(seed, 2) * 0.13, lean = pick(seed, 3) * 0.24; return (s: number, t: number): [number, number] => { const a = s * turns * TAU + pick(seed, 4) * 6, y = 0.36 + sin(a) * tall * (0.75 + 0.25 * sin(s * 9 + seed)) + noise(s * 5 + t * 1.3, seed) * 0.07, x = lerp(0.03, w - 0.03, s) + cos(a * 0.98) * 0.1 + lean * (y - 0.36) + noise(s * 4 - t * 1.1, seed + 5) * 0.045; return [x, y]; }; };

// ---------- paint ----------
const paints = new Map<string, THREE.MeshLambertNodeMaterial>();
/** Card and ink take the light of the scene; `own` is how much they keep when the light is poor, so that a word can always be read. */
export function paint(hex: number, own: number, kind: 'card' | 'ink', over: boolean): THREE.MeshLambertNodeMaterial {
  const k = [hex, own, kind, over].join(); let m = paints.get(k); if (m) return m; m = new THREE.MeshLambertNodeMaterial({ side: kind === 'card' ? THREE.DoubleSide : THREE.FrontSide }); const c = new THREE.Color(hex), base: N = vec3(c.r, c.g, c.b), q: N = uv(), fibre = grain((q as N).mul(vec2(0.9, 0.9))).b.sub(0.5).mul(0.05).add(grain((q as N).mul(vec2(0.11, 0.35))).g.sub(0.5).mul(0.07)).add(1);
  m.colorNode = kind === 'card' ? base.mul(fibre).mul(0.8) : base.mul(kind === 'ink' && hex === PAPER ? 0.85 : 1); m.emissiveNode = base.mul(own); if (over) { m.depthFunc = THREE.AlwaysDepth; m.transparent = true; } paints.set(k, m); return m;
}

export type Style = 'said' | 'mine' | 'english' | 'loud' | 'plain';
const STYLES: Record<Style, [paper: number, ink: number]> = { said: [PAPER, INK], mine: [INK, PAPER], english: [INK, PAPER], loud: [PERSIMMON, PAPER], plain: [PAPER, INK] };
/** What a piece of a letter does before it is part of the word. k 0..1 of its journey; the numbers are added to where it belongs. Ends at zero. */
export interface Off { x?: number; y?: number; z?: number; turn?: number; tip?: number; roll?: number; size?: number; hide?: boolean }
export type Journey = (part: { i: number; role: 0 | 1 | 2; g: number; n: number; cx: number; cy: number }, t: number) => Off;
export interface LabelOptions {
  text: string; style?: Style; paper?: number; ink?: number; /** Type size in metres. */ size?: number; /** Letters stand this far off the paper, ems. */ deep?: number; /** Drawn over whatever stands in front. */ over?: boolean; own?: number; /** No strip: letters alone. */ bare?: boolean;
  /** Words to a panel: each opens like a page from the one before. Default: the whole strip is one sheet that opens in small folds. */ pages?: boolean;
}
type Fold = 'folds' | 'pages' | 'hang' | 'none';

/** One strip. Everything it does is set as moments in shot time, and `set(t)` puts it there. */
export class Label {
  readonly group = new THREE.Group(); readonly line; readonly size: number; readonly width: number;
  private card: THREE.Mesh | null = null; private letters: THREE.Mesh; private flat: { p: Float32Array; n: Float32Array; part: Uint16Array; ix: number[] }; private parts: Part[]; private opt: LabelOptions; private cols: number[] = []; private rows = 5; private live: THREE.Mesh | null = null;
  // what happens when
  private openAt: number | ((page: number) => number) = -1e3; private how: Fold = 'none'; private shutAt = 1e9; private shutHow: 'fold' | 'fall' | 'blow' | 'drop' | 'flap' = 'fold'; private readAt = -1e3; private readFor = 0.5; private journey: Journey | null = null; private hits: { t: number; x: number; y: number; k: number }[] = []; private breeze = 0.35; private gust: V3 = [1, 0.35, -0.2]; private noisy = false;
  /** Where it is: written by whoever holds it (stage.ts), read by set(). */ at: V3 = [0, 0, 0]; yaw = 0; pitch = 0; roll = 0; scale = 1; /** Speed of the thing it is tied to, for leaning back into the wind. */ drag: V3 = [0, 0, 0]; seed = 1; still = false; private last = NaN;
  constructor(o: LabelOptions) {
    this.opt = o; const [paper, ink] = STYLES[o.style ?? 'said']; this.size = o.size ?? 0.105; this.line = setLine(o.text); this.width = this.line.width + SIDE * 2; this.parts = this.line.glyphs.flatMap(g => g.parts); this.seed = [...o.text].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
    const deep = o.deep ?? 0.035, p: number[] = [], n: number[] = [], part: number[] = [], ix: number[] = []; for (const q of this.parts) { const s = solid(q.loops, deep, `${this.line.glyphs[q.g].ch}/${this.line.glyphs[q.g].parts.indexOf(q)}/${deep}`), at = p.length / 3; for (let i = 0; i < s.p.length; i += 3) { p.push(s.p[i] + q.x, s.p[i + 1], s.p[i + 2]); n.push(s.n[i], s.n[i + 1], s.n[i + 2]); part.push(q.i); } for (const k of s.ix) ix.push(k + at); } this.flat = { p: Float32Array.from(p), n: Float32Array.from(n), part: Uint16Array.from(part), ix };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.length), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(n), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); g.setIndex(ix); this.letters = new THREE.Mesh(g, paint(o.ink ?? ink, o.own ?? 0.24, 'ink', !!o.over)); this.group.add(this.letters);
    if (!o.bare) this.sheet(paper); for (const m of this.group.children as THREE.Mesh[]) { m.layers.enable(1); /* What moves is in the sun's second map from the moment it exists: src/look/shade.ts would find it only later. */ m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (o.over) m.renderOrder = 60 + (m === this.letters ? 1 : 0); } this.group.name = 'people label'; this.group.visible = false;
  }
  /** The strip as a net of points: creases fall on columns. */
  private sheet(paper: number): void {
    const { words } = this.line, w = this.width, x0 = -SIDE, xs = new Set<number>(); const steps = max(10, Math.round(w / 0.14)); for (let i = 0; i <= steps; i++) xs.add(x0 + (w * i) / steps); for (const q of this.creases()) xs.add(q); void words; this.cols = [...xs].sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 1e-4);
    const nx = this.cols.length, ny = this.rows + 1, N = nx * ny * 2, g = new THREE.BufferGeometry(), t = new Float32Array(N * 2), ix: number[] = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); for (let s = 0; s < 2; s++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (s * ny + j) * nx + i; t[k * 2] = this.cols[i] + this.seed * 0.13; t[k * 2 + 1] = lerp(FOOT, TOP, j / this.rows); if (i < nx - 1 && j < ny - 1) { const a = k, b = k + 1, c = k + nx, d = c + 1; if (s) ix.push(a, b, d, a, d, c); else ix.push(a, d, b, a, c, d); } }
    // Edges, so that a strip has a thickness when it turns.
    const rim = [...Array.from({ length: nx }, (_, i) => i), ...Array.from({ length: ny }, (_, j) => j * nx + nx - 1), ...Array.from({ length: nx }, (_, i) => (ny - 1) * nx + nx - 1 - i), ...Array.from({ length: ny }, (_, j) => (ny - 1 - j) * nx)], off = nx * ny; for (let i = 0; i < rim.length; i++) { const a = rim[i], b = rim[(i + 1) % rim.length]; if (a !== b) ix.push(a, b, b + off, a, b + off, a + off); }
    g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); g.setIndex(ix); this.card = new THREE.Mesh(g, paint(this.opt.paper ?? paper, this.opt.own ?? 0.24, 'card', !!this.opt.over)); this.group.add(this.card);
  }
  /** Where the strip is folded. */
  private creases(): number[] { const { words } = this.line, w = this.width; if (this.opt.pages && words.length > 1) return words.slice(1).map((q, i) => (words[i].x1 + q.x0) / 2); const n = max(2, Math.round(w / 0.85)), even = Array.from({ length: n - 1 }, (_, i) => -SIDE + (w * (i + 1)) / n);
    /* A strip is folded between two letters, never through one: a letter is stiff and would stand half behind the next fold. */ const gaps = this.line.glyphs.slice(1).map(g => g.x); if (gaps.length < even.length) return even; const o: number[] = []; for (const x of even) { let best = 0; gaps.forEach((g, i) => { if (abs(g - x) < abs(gaps[best] - x)) best = i; }); o.push(...gaps.splice(best, 1)); } return o.sort((p, q) => p - q); }

  // ---------- what can happen to it ----------
  /** Opens out of a small fold in the middle: how speech appears. */ unfold(t: number): this { this.openAt = t; this.how = 'folds'; return this; }
  /** Word by word, each turning over from the last like a page. */ page(times: number[]): this { this.how = 'pages'; this.openAt = i => times[min(i, times.length - 1)] ?? 1e9; return this; }
  /** Swings down from its upper edge and comes to rest: how the meaning of a sign appears. */ hang(t: number, /** 1 goes on swinging, 0 not at all. */ ring = 0.72): this { this.openAt = t; this.how = 'hang'; this.ringing = ring; return this; } private ringing = 0.72;
  /** The whole strip on one hinge, quick and nearly without a swing: for whatever has to be read at once. */ flap(t: number, ring = 0.3): this { this.hang(t, ring); this.quick = 1.75; return this; } private quick = 1.25;
  /** Simply there from this moment. */ show(t = -1e3): this { this.openAt = t; this.how = 'none'; return this; }
  /** Until `t` it is a restless scrawl; then it finds its letters, first to last, in `seconds`. Never, if t is left out. */ scribble(t = 1e9, seconds = 0.55): this { this.readAt = t; this.readFor = seconds; this.noisy = true; return this; }
  /** Pieces of letters arrive. The journey gets each piece and the shot time. `lands` are the moments the paper takes a knock. */ build(j: Journey, lands: { t: number; part: number; weight?: number }[] = []): this { this.journey = j; this.hits.push(...lands.map(l => { const p = this.parts[l.part]; return { t: l.t, x: p.x + p.cx, y: p.cy, k: l.weight ?? 1 }; })); return this; }
  /** 'flap': turns up on its upper edge, all of it at once, and is gone when it is edge on. */ leave(t: number, how: 'fold' | 'fall' | 'blow' | 'drop' | 'flap' = 'fold', gust?: V3): this { this.shutAt = t; this.shutHow = how; if (gust) this.gust = gust; return this; }
  /** How much air moves it, 0 to about 2. */ wind(k: number): this { this.breeze = k; return this; }
  /** Something touches it: a shoulder, a gust, a ball. It swings away and comes back. `way` in metres, across, up and towards the lens. */ nudge(t: number, way: V3, ring = 0.55): this { this.pushes.push({ t, way, ring }); return this; }
  private pushes: { t: number; way: V3; ring: number }[] = [];
  /** Drops fall on it between two moments: each one dents the paper for an instant. */ rain(from: number, to: number, perSecond = 14): this { for (let i = 0; i < (to - from) * perSecond; i++) this.hits.push({ t: from + (i + pick(i, 3)) / perSecond, x: -SIDE + pick(i, 5) * this.width, y: lerp(FOOT, TOP, pick(i, 7)), k: 0.25 + pick(i, 9) * 0.35 }); return this; }
  get pieces(): readonly Part[] { return this.parts; }
  /** The jamo of one syllable: {first, vowel, last} as numbers of pieces. */ jamo(g: number): { first: number[]; vowel: number[]; last: number[] } { const p = this.line.glyphs[g].parts, of = (r: number) => p.filter(q => q.role === r).map(q => q.i); return { first: of(0), vowel: of(1), last: of(2) }; }
  /** Already on its way out. */ leaving(t: number): boolean { return t >= this.shutAt; }
  readable(t: number): boolean { return !this.noisy || t > this.readAt + this.readFor; }

  // ---------- the paper ----------
  /** Lays the strip's middle line out in the plane seen from above: column by column a place and a direction. */
  private spine(t: number): { x: Float64Array; z: Float64Array; a: Float64Array; far: number; tip: number; seen: number } {
    const C = this.cols.length ? this.cols : [-SIDE, this.width - SIDE], n = C.length, X = new Float64Array(n), Z = new Float64Array(n), A = new Float64Array(n), mid = -SIDE + this.width / 2; let tip = 0, seen = 1; const cr = this.creases(), open = typeof this.openAt === 'number' ? this.openAt : this.openAt(0), shut = this.shutHow === 'fold' ? t - this.shutAt : -1, ang = new Float64Array(cr.length);
    if (this.how === 'folds' || shut > 0) { cr.forEach((x, i) => { const late = abs(x - mid) * 0.055, k = (this.how === 'folds' ? spring(t - open - 0.02 - late, 2.7, 0.42) : 1) * (1 - smoother(0, 0.2, shut - late * 0.5)); ang[i] = (1 - k) * 1.5 * (i % 2 ? 1 : -1) * 2; }); if (this.how === 'folds') seen = smooth(0, 0.07, t - open); if (shut > 0) seen *= 1 - smooth(0.16, 0.24, shut); }
    else if (this.how === 'pages') cr.forEach((_, i) => { const at = (this.openAt as (i: number) => number)(i + 1), k = spring(t - at, 1.7, 0.3); ang[i] = -(1 - k) * (PI - 0.04); });
    else if (this.how === 'hang') { const k = spring(t - open, this.quick, this.ringing); tip = -(1 - k) * 2.75; seen = t >= open ? 1 : 0; } else seen = t >= open ? 1 : 0;
    if (this.shutHow === 'flap' && t > this.shutAt) { const q = clamp((t - this.shutAt) / 0.2); tip = lerp(tip, -1.66, q * q * (1.6 - 0.6 * q)); if (q >= 1) seen = 0; }
    // Start from the crease nearest the middle, and walk out both ways, so that the strip opens to both sides. Pages start at the first.
    const first = this.how === 'pages' ? 0 : C.findIndex(x => x >= mid), base = this.how === 'folds' && cr.length % 2 ? 0 : 0; let a = base; const at = (i: number) => { const j = cr.findIndex(x => abs(x - C[i]) < 1e-4); return j < 0 ? 0 : ang[j]; }; X[first] = 0; Z[first] = 0; const half = this.how === 'pages' ? 0 : at(first) / 2; a = half; A[first] = 0; for (let i = first + 1; i < n; i++) { const d = C[i] - C[i - 1]; X[i] = X[i - 1] + cos(a) * d; Z[i] = Z[i - 1] + sin(a) * d; const e = at(i); A[i] = a + e / 2; a += e; } a = -half; for (let i = first - 1; i >= 0; i--) { const d = C[i + 1] - C[i]; X[i] = X[i + 1] - cos(a) * d; Z[i] = Z[i + 1] - sin(a) * d; const e = at(i); A[i] = a - e / 2; a -= e; }
    if (this.how === 'pages') { /* A page nobody has turned to yet has no width. */ const born = cr.map((_, i) => t >= (this.openAt as (i: number) => number)(i + 1)), end = born.indexOf(false); if (end >= 0) { const e = C.findIndex(x => abs(x - cr[end]) < 1e-4); for (let i = e + 1; i < n; i++) { X[i] = X[e]; Z[i] = Z[e]; A[i] = A[e]; } }
      /* What is still folded lies behind, sheet under sheet. */ let q = 0; for (let i = 0; i < n; i++) { const j = cr.findIndex(x => abs(x - C[i]) < 1e-4); if (j >= 0) q = j + 1; let shutBy = 0; for (let g = 0; g < q; g++) shutBy += clamp(abs(ang[g]) / PI); Z[i] -= shutBy * 0.07; } }
    let lo = 1e9, hi = -1e9, sz = 0; for (let i = 0; i < n; i++) { lo = min(lo, X[i]); hi = max(hi, X[i]); sz += Z[i]; } const c = (lo + hi) / 2; sz = this.how === 'pages' ? 0 : sz / n; for (let i = 0; i < n; i++) { X[i] -= c; Z[i] -= sz; } return { x: X, z: Z, a: A, far: hi - lo, tip, seen };
  }
  /** The place and facing of a point of the strip, ems, before the whole is turned and put in the world. */
  private bend(t: number) {
    const S = this.spine(t), C = this.cols.length ? this.cols : [-SIDE, this.width - SIDE], n = C.length, W = this.breeze, sd = this.seed, W2 = this.width / 2, mid = -SIDE + W2, gone = t - this.shutAt, blown = this.shutHow === 'blow' ? clamp(gone / 1.4) : 0;
    const dip = (x: number, y: number) => { let z = 0; for (const h of this.hits) { const s = t - h.t; if (s < 0 || s > 1.2) continue; const d = hypot(x - h.x, (y - h.y) * 0.6); z -= h.k * 0.16 * Math.exp(-s * 7.5) * sin(s * 30) * Math.exp(-d * d * 0.55); } return z; };
    // Air: slow bending along the strip, quicker at its ends.
    const flap = (x: number, y: number) => { const e = abs(x - mid) / max(W2, 0.8); return W * (drift(t * 0.55 + x * 0.16, sd) * 0.05 * (0.3 + e) + sin(t * 4.1 - x * 1.7 + sd) * 0.012 * e * e + drift(t * 0.8 + y * 0.7, sd + 3) * 0.02) + (blown ? sin(t * 13 - x * 2.2) * 0.12 * blown + blown * blown * (x - mid) * (y - 0.3) * 0.25 : 0); };
    const curl = (x: number) => { const e = max(0, abs(x - mid) - (W2 - 0.55)); return e * e * 0.12; };
    const col = (x: number): [number, number, number] => { let i = 0, j = n - 1; while (j - i > 1) { const m = (i + j) >> 1; if (C[m] <= x) i = m; else j = m; } const k = clamp((x - C[i]) / (C[j] - C[i] || 1)); return [lerp(S.x[i], S.x[j], k), lerp(S.z[i], S.z[j], k), atan2(S.z[j] - S.z[i], S.x[j] - S.x[i])]; };
    const T = S.tip, st = sin(T), ct = cos(T), /* It comes out from behind its edge: nothing is ever suddenly there. */ born = this.how === 'hang' && typeof this.openAt === 'number' ? smooth(0, 0.11, t - this.openAt) : 1; /** x, y on the strip, z off it. */
    const point = (x: number, y: number, z: number, o: number[], at: number): void => { const [cx, cz, a] = col(x), lift = z + flap(x, y) + curl(x) + dip(x, y), px = cx - sin(a) * lift, pz = cz + cos(a) * lift; let py = y; let qz = pz; if (T || born < 1) { const h = (y - TOP) * born; py = TOP + h * ct - pz * st * 0; qz = pz * ct - h * st; } o[at] = px; o[at + 1] = py; o[at + 2] = qz; };
    return { point, S };
  }
  set(t: number): void {
    const open = typeof this.openAt === 'number' ? this.openAt : this.openAt(0), leaving = this.shutHow === 'fold' || this.shutHow === 'flap' ? 0.26 : this.shutHow === 'drop' ? 1.6 : 2.6, on = t >= open && t < this.shutAt + leaving; this.group.visible = on; if (!on) return;
    const gone = t - this.shutAt, { point, S } = this.bend(t), o = [0, 0, 0], u = [0, 0, 0], w = [0, 0, 0], k = this.size * this.scale, G = this.group; if (S.seen < 0.01) { G.visible = false; return; }
    // Whole body: tied to somebody it leans back; let go, it falls or flies.
    let [x, y, z] = this.at, yaw = this.yaw, pitch = this.pitch, roll = this.roll; for (const p of this.pushes) { const q = t - p.t; if (q < 0 || q > 4) continue; const w = 1 - spring(q, 1.5, p.ring), up = smooth(0, 0.09, q) * w, [a, b, c] = p.way; x += (cos(yaw) * a + sin(yaw) * c) * up; z += (cos(yaw) * c - sin(yaw) * a) * up; y += b * up; roll -= a * up * 1.4; pitch += b * up; yaw += a * up * 0.8; } if (gone > 0 && this.shutHow === 'blow') { const q = gone, [gx, gy, gz] = this.gust, e = q * q * 0.9; x += gx * e * 1.6; y += gy * e * 1.2 + sin(q * 3.4) * 0.08 * q; z += gz * e * 1.6; roll += -q * 1.3 * Math.sign(gx || 1) + sin(q * 5) * 0.3; yaw += q * q * 1.2; pitch += sin(q * 4.2) * 0.6 * min(1, q); } if (gone > 0 && (this.shutHow === 'fall' || this.shutHow === 'drop')) { const q = gone; if (this.shutHow === 'drop') { y -= 4.6 * q * q; roll += q * q * (pick(this.seed) - 0.5) * 3; pitch += q * q * 1.6; } else { const s = q * 2.6 + this.seed; y -= 0.42 * q + 0.5 * into(q / 2, 2); x += sin(s) * 0.16 * min(1, q * 2); roll += cos(s) * 0.5 * min(1, q * 2); pitch += -1.1 * smooth(0, 0.8, q) + sin(s * 0.7) * 0.2; } }
    G.position.set(x, y, z); G.rotation.set(pitch, yaw, roll, 'YXZ'); G.scale.setScalar(k * (this.how === 'folds' || this.shutHow === 'fold' ? lerp(0.55, 1, S.seen) : 1)); if (this.still && this.last > this.settled && t > this.settled) return; this.last = t;
    const y0 = -(TOP + FOOT) / 2, hang = this.how === 'hang', oy = hang ? -TOP : y0;
    if (this.card) { const g = this.card.geometry, P = g.getAttribute('position').array as Float32Array, NN = g.getAttribute('normal').array as Float32Array, nx = this.cols.length, ny = this.rows + 1, off = nx * ny; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const cx = this.cols[i], cy = lerp(FOOT, TOP, j / this.rows), a = j * nx + i, b = a + off; point(cx, cy, 0, o, 0); const e = i < nx - 1 ? 0.01 : -0.01, f = j < ny - 1 ? 0.01 : -0.01; point(cx + e, cy, 0, u, 0); point(cx, cy + f, 0, w, 0); const ux = (u[0] - o[0]) / e, uy = (u[1] - o[1]) / e, uz = (u[2] - o[2]) / e, wx = (w[0] - o[0]) / f, wy = (w[1] - o[1]) / f, wz = (w[2] - o[2]) / f; let mx = uy * wz - uz * wy, my = uz * wx - ux * wz, mz = ux * wy - uy * wx; const l = hypot(mx, my, mz) || 1; mx /= l; my /= l; mz /= l; const T = 0.012; for (const [q, s, d] of [[a, -1, -T], [b, 1, 0]] as const) { P[q * 3] = o[0] + mx * d; P[q * 3 + 1] = o[1] + oy + my * d; P[q * 3 + 2] = o[2] + mz * d; NN[q * 3] = mx * s; NN[q * 3 + 1] = my * s; NN[q * 3 + 2] = mz * s; } } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; }
    const read = this.noisy ? span01((t - this.readAt) / this.readFor) : 1; if (this.noisy && read < 1) this.scratch(t, point, oy); else if (this.live) this.live.visible = false; this.letters.visible = (!this.noisy || read >= 1) && /* A strip that turns over shows its blank side until there is something to read: no piece of a word is ever seen. */ S.tip > -1.05; if (this.letters.visible) this.lay(t, point, oy);
  }
  private get settled(): number { const o = typeof this.openAt === 'number' ? this.openAt : 1e9; return this.noisy ? 1e9 : o + 3.2; }
  /** Letters on the paper, or on their way to it. */
  private lay(t: number, point: (x: number, y: number, z: number, o: number[], at: number) => void, oy: number): void {
    const { p, n, part } = this.flat, g = this.letters.geometry, P = g.getAttribute('position').array as Float32Array, NN = g.getAttribute('normal').array as Float32Array, a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], tot = this.parts.length, off = this.journey ? this.parts.map(q => this.journey!({ i: q.i, role: q.role, g: q.g, n: tot, cx: q.x + q.cx, cy: q.cy }, t)) : null; let was = -1, fr: number[] = [], cx = 0, cy = 0, mv: Off | null = null, ct = 1, st = 0, cp = 1, sp = 0, cr = 1, sr = 0;
    for (let i = 0; i < part.length; i++) {
      const q = part[i]; if (q !== was) { was = q; const s = this.parts[q]; cx = s.x + s.cx; cy = s.cy; mv = off?.[q] ?? null; if (this.how === 'pages' && t < (this.openAt as (i: number) => number)(this.line.glyphs[s.g].word)) mv = { hide: true }; if (mv && !mv.hide && !Object.values(mv).some(v => abs(v as number) > 1e-5)) mv = null; /* The card under this piece: a flat frame for its middle. While a hanging strip is still coming out from behind its edge its letters are as short as it is. */ point(cx, cy, 0, a, 0); point(cx + 0.05, cy, 0, b, 0); point(cx, cy + 0.05, 0, c, 0); const ux = (b[0] - a[0]) / 0.05, uy = (b[1] - a[1]) / 0.05, uz = (b[2] - a[2]) / 0.05, wx = (c[0] - a[0]) / 0.05, wy = (c[1] - a[1]) / 0.05, wz = (c[2] - a[2]) / 0.05, l1 = hypot(ux, uy, uz) || 1, l2 = hypot(wx, wy, wz) || 1; let mx = uy * wz - uz * wy, my = uz * wx - ux * wz, mz = ux * wy - uy * wx; const l = hypot(mx, my, mz) || 1; fr = [a[0], a[1], a[2], ux / l1, uy / l1, uz / l1, ...[wx, wy, wz].map(v => v / max(1, l2)) as [number, number, number], mx / l, my / l, mz / l]; if (mv) { ct = cos(mv.turn ?? 0); st = sin(mv.turn ?? 0); cp = cos(mv.tip ?? 0); sp = sin(mv.tip ?? 0); cr = cos(mv.roll ?? 0); sr = sin(mv.roll ?? 0); } }
      let x = p[i * 3] - cx, y = p[i * 3 + 1] - cy, z = p[i * 3 + 2], ex = n[i * 3], ey = n[i * 3 + 1], ez = n[i * 3 + 2];
      if (mv) { const s = mv.hide ? 0 : mv.size ?? 1; x *= s; y *= s; z *= s; let r = x * cr - y * sr; y = x * sr + y * cr; x = r; r = ex * cr - ey * sr; ey = ex * sr + ey * cr; ex = r; r = y * cp - z * sp; z = y * sp + z * cp; y = r; r = ey * cp - ez * sp; ez = ey * sp + ez * cp; ey = r; r = x * ct + z * st; z = z * ct - x * st; x = r; r = ex * ct + ez * st; ez = ez * ct - ex * st; ex = r; x += mv.x ?? 0; y += mv.y ?? 0; z += mv.z ?? 0; }
      P[i * 3] = fr[0] + fr[3] * x + fr[6] * y + fr[9] * z; P[i * 3 + 1] = fr[1] + fr[4] * x + fr[7] * y + fr[10] * z + oy; P[i * 3 + 2] = fr[2] + fr[5] * x + fr[8] * y + fr[11] * z; NN[i * 3] = fr[3] * ex + fr[6] * ey + fr[9] * ez; NN[i * 3 + 1] = fr[4] * ex + fr[7] * ey + fr[10] * ez; NN[i * 3 + 2] = fr[5] * ex + fr[8] * ey + fr[11] * ez;
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }
  /** The outline of every letter, pulled out into one thin pen line, is the scrawl; let go, it closes up into the letter again. */
  private scratch(t: number, point: (x: number, y: number, z: number, o: number[], at: number) => void, oy: number): void {
    const P: number[] = [], ix: number[] = [], o = [0, 0, 0], n = this.line.glyphs.length, thick = 0.05, hop = floor(t * 7); void hop;
    for (const q of this.parts) {
      const g = this.line.glyphs[q.g], late = (q.g + (q.role * 0.33)) / max(1, n), k = smoother(late * 0.62, late * 0.62 + 0.38, span01((t - this.readAt) / this.readFor)), parts = g.parts.length, s0 = g.parts.indexOf(q) / parts, s1 = (g.parts.indexOf(q) + 1) / parts, pen = scrawl(q.g * 7 + this.seed, g.adv), over = 1 + bell(0.5, 0.8, 0.85, 1, k) * 0.05;
      const rings = q.loops.map((l, li) => { const N = li ? 28 : 64, to = around(l, N), v: THREE.Vector2[] = []; for (let i = 0; i < N; i++) { const h = i / N, back = h > 0.5, s = lerp(s0, s1, back ? 2 - h * 2 : h * 2), [a, b] = pen(s, t), [a2, b2] = pen(s + 0.012, t), dx = a2 - a, dy = b2 - b, L = hypot(dx, dy) || 1, r = li ? 0.0012 * (back ? 1 : -1) : thick * (0.6 + 0.4 * sin(s * PI * 5 + q.i)) * (back ? 1 : -1), x = lerp(a + (dy / L) * -r, q.cx + (to[i * 2] - q.cx) * over, k), y = lerp(b + (dx / L) * r, q.cy + (to[i * 2 + 1] - q.cy) * over, k); v.push(new THREE.Vector2(x, y)); } return v; });
      if (THREE.ShapeUtils.area(rings[0]) < 0) rings[0].reverse(); const holes = k > 0.35 ? rings.slice(1).map(r => (THREE.ShapeUtils.area(r) > 0 ? r.reverse() : r)) : [], at = P.length / 3, f = THREE.ShapeUtils.triangulateShape(rings[0], holes), lift = lerp(0.006, 0.03, k); for (const r of [rings[0], ...holes]) for (const v of r) { point(v.x + q.x, v.y, lift, o, 0); P.push(o[0], o[1] + oy, o[2]); } for (const [a, b, c] of f) ix.push(at + a, at + b, at + c);
    }
    if (!this.live) { const m = (this.letters.material as THREE.Material).clone() as THREE.MeshLambertNodeMaterial, s = this.letters.material as THREE.MeshLambertNodeMaterial; m.colorNode = s.colorNode; m.emissiveNode = s.emissiveNode; m.side = THREE.DoubleSide; this.live = new THREE.Mesh(new THREE.BufferGeometry(), m); this.live.frustumCulled = false; this.live.layers.enable(1); this.live.castShadow = this.live.receiveShadow = true; this.live.renderOrder = this.letters.renderOrder; this.group.add(this.live); const cap = 60000; this.live.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3)); this.live.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(cap * 3).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); this.live.geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cap * 2), 2)); this.live.geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(cap * 3), 1)); }
    const g = this.live.geometry; this.live.visible = true; (g.getAttribute('position').array as Float32Array).set(P.slice(0, 180000)); g.attributes.position.needsUpdate = true; (g.index!.array as Uint32Array).set(ix.slice(0, 180000)); g.index!.needsUpdate = true; g.setDrawRange(0, ix.length);
  }
  dispose(): void { this.group.removeFromParent(); for (const m of [this.card, this.letters, this.live]) m?.geometry.dispose(); }
}
const span01 = (x: number) => clamp(x);

// ---------- journeys ----------
export interface Way { /** When each piece sets out. */ start: number | ((i: number) => number); /** Seconds under way. */ for?: number }
const startOf = (w: Way, i: number) => (typeof w.start === 'function' ? w.start(i) : w.start);
/** Pieces slide along the paper and knock into place, first letter from the left, vowel from the right, last letter from below. */
export const slide = (w: Way, far = 1.3): Journey => (p, t) => { const s = t - startOf(w, p.i), T = w.for ?? 0.34; if (s < 0) return { hide: true }; const k = s / T, e = k < 1 ? 1 - wind(k, 0.04) : -0.05 * Math.exp(-(s - T) * 16) * sin((s - T) * 46), d = p.role === 0 ? [-1, 0.1] : p.role === 1 ? [1, 0.12] : [0.15, -1]; return { x: d[0] * far * e, y: d[1] * far * e, z: 0.05 * smooth(0, 0.3, e), roll: e * (p.role - 0.8) * 0.35, size: k < 0.12 ? smooth(0, 0.12, k) : 1 }; };
/** Pieces drop from above onto the paper, turning a little, and bounce once. */
export const fall = (w: Way, high = 3.4): Journey => (p, t) => { const s = t - startOf(w, p.i), T = w.for ?? 0.42; if (s < 0) return { hide: true }; const h = drop(s, T, 0.05), a = s < T ? h : h * 2; return { z: h * high, y: h * 0.5, tip: a * (0.9 + pick(p.i) * 0.8), roll: a * (pick(p.i, 2) - 0.5) * 2.6, turn: a * (pick(p.i, 3) - 0.5) * 1.6 }; };
/** Pieces blow in on the wind, tumbling, and settle. */
export const blowIn = (w: Way, from: V3 = [-4, 1.6, 1.2]): Journey => (p, t) => { const s = t - startOf(w, p.i), T = w.for ?? 0.9; if (s < 0) return { hide: true }; const k = 1 - out(s / T, 2.6), q = pick(p.i, 9) * 6; return { x: from[0] * k + sin(q + s * 7) * 0.4 * k, y: from[1] * k * (1 - k * 0.6) + cos(q + s * 5) * 0.5 * k, z: from[2] * k + 0.5 * sin(k * PI) * k, roll: k * (3 + q * 0.3), tip: k * (2.4 - q * 0.2), turn: k * 2 }; };
/** They let go of the paper one after another and drop. */
export const shed = (w: Way): Journey => (p, t) => { const s = t - startOf(w, p.i); if (s < 0) return {}; return { y: -4.9 * s * s * 1.6, z: 0.25 * out(s * 3), roll: s * s * (pick(p.i, 4) - 0.5) * 9, tip: s * 2 * (0.4 + pick(p.i, 5)), x: (pick(p.i, 6) - 0.5) * s * 0.9 }; };
export { curve, float, luminance, mix, positionWorld, smoothstep, uniform };
