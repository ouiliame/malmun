/** Movement. Everything is a function of time, so a shot gives the same frame however it is reached. */
export const { PI, sin, cos, abs, min, max, exp, sqrt, pow, hypot, atan2, floor } = Math; export const TAU = PI * 2;
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0..1 between two moments, straight. */ export const span = (a: number, b: number, t: number) => clamp((t - a) / (b - a || 1e-6));
export const smooth = (a: number, b: number, t: number) => { const k = span(a, b, t); return k * k * (3 - 2 * k); }, smoother = (a: number, b: number, t: number) => { const k = span(a, b, t); return k * k * k * (k * (6 * k - 15) + 10); };
/** In and out again. */ export const bell = (a: number, b: number, c: number, d: number, t: number) => smooth(a, b, t) * (1 - smooth(c, d, t));
/** Leaves fast, arrives slowly; and the other way round. */ export const out = (k: number, n = 3) => 1 - pow(1 - clamp(k), n), into = (k: number, n = 3) => pow(clamp(k), n);
/** Goes back a little before it goes: k 0..1, back is how far as a part of the way. */ export const wind = (k: number, back = 0.12) => { const c = clamp(k), a = smooth(0, 0.28, c) * (1 - smooth(0.28, 0.6, c)); return -a * back + smoother(0.2, 1, c); };
/** Something released at 0 that settles at 1. hz swings a second; ring 0 goes past once or not at all, 1 rings on. Paper about 2.4 / 0.35, wood 5 / 0.25, a hanging sign 1.1 / 0.8. */
export function spring(t: number, hz = 2.4, ring = 0.35): number { if (t <= 0) return 0; const w = hz * TAU, z = clamp(1 - ring * 0.92, 0.06, 0.98), d = w * sqrt(1 - z * z); return 1 - exp(-z * w * t) * (cos(d * t) + ((z * w) / d) * sin(d * t)); }
/** Falls from 1 to 0 and bounces: t seconds, fall seconds to the first touch, keep of the height kept. */
export function drop(t: number, fall = 0.35, keep = 0.16): number { if (t < 0) return 1; if (t < fall) return 1 - (t / fall) ** 2; let h = keep, s = t - fall; for (let i = 0; i < 4; i++) { const T = 2 * fall * sqrt(h); if (s < T) { const q = (s / T) * 2 - 1; return h * (1 - q * q); } s -= T; h *= keep; } return 0; }
const lattice = (n: number, s: number) => { let x = Math.imul(n ^ (s * 374761393), 668265263); x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 2147483648 - 1; };
/** Smooth noise, -1..1. */ export const noise = (t: number, s = 0) => { const i = floor(t), f = t - i, u = f * f * f * (f * (6 * f - 15) + 10); return lerp(lattice(i, s), lattice(i + 1, s), u); };
export const noise2 = (x: number, y: number, s = 0) => { const j = floor(y), f = y - j, u = f * f * (3 - 2 * f); return lerp(noise(x, s + j * 57), noise(x, s + (j + 1) * 57), u); };
export const drift = (t: number, s = 0) => noise(t, s) * 0.6 + noise(t * 2.13 + 9, s + 1) * 0.28 + noise(t * 4.7 + 3, s + 2) * 0.12;
/** A fixed random number for a thing with a number. */ export const pick = (n: number, s = 0) => (lattice(n | 0, s + 11) + 1) / 2;

/** A value over time through keys [second, value], smooth through every key and never past it unless the keys go past. `flat` rests at each key. */
export type Keys = readonly (readonly [number, number])[];
export function curve(keys: Keys, flat = false): (t: number) => number {
  const n = keys.length; if (!n) return () => 0; const x = keys.map(k => k[0]), y = keys.map(k => k[1]), m = new Array<number>(n).fill(0), d = Array.from({ length: n - 1 }, (_, i) => (y[i + 1] - y[i]) / (x[i + 1] - x[i] || 1e-6));
  if (!flat) for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  return t => { if (t <= x[0]) return y[0]; if (t >= x[n - 1]) return y[n - 1]; let i = 0; while (t > x[i + 1]) i++; const h = x[i + 1] - x[i], k = (t - x[i]) / h, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * y[i] + (k3 - 2 * k2 + k) * h * m[i] + (3 * k2 - 2 * k3) * y[i + 1] + (k3 - k2) * h * m[i + 1]; };
}
export type V3 = [number, number, number];
/** A path through points at given seconds: position and speed are both continuous, so nothing ever jerks at a key. */
export function path(keys: readonly (readonly [number, V3])[]): (t: number) => V3 {
  const n = keys.length, v: V3[] = keys.map((k, i) => { const a = keys[max(0, i - 1)], b = keys[min(n - 1, i + 1)], h = b[0] - a[0] || 1; return i === 0 || i === n - 1 ? [0, 0, 0] : [0, 1, 2].map(j => (b[1][j] - a[1][j]) / h) as V3; }); if (n > 2) { const go = (i: number, j: number) => { const h = keys[j][0] - keys[i][0]; return [0, 1, 2].map(q => (1.5 * (keys[j][1][q] - keys[i][1][q])) / h - v[j][q] / 2) as V3; }; v[0] = go(0, 1); v[n - 1] = go(n - 2, n - 1).map((_, q) => (1.5 * (keys[n - 1][1][q] - keys[n - 2][1][q])) / (keys[n - 1][0] - keys[n - 2][0]) - v[n - 2][q] / 2) as V3; } else if (n === 2) { const h = keys[1][0] - keys[0][0]; v[0] = v[1] = [0, 1, 2].map(q => (keys[1][1][q] - keys[0][1][q]) / h) as V3; }
  return t => { if (n === 1 || t <= keys[0][0]) return [...keys[0][1]]; if (t >= keys[n - 1][0]) return [...keys[n - 1][1]]; let i = 0; while (t > keys[i + 1][0]) i++; const h = keys[i + 1][0] - keys[i][0], k = (t - keys[i][0]) / h, k2 = k * k, k3 = k2 * k; return [0, 1, 2].map(q => (2 * k3 - 3 * k2 + 1) * keys[i][1][q] + (k3 - 2 * k2 + k) * h * v[i][q] + (3 * k2 - 2 * k3) * keys[i + 1][1][q] + (k3 - k2) * h * v[i + 1][q]) as V3; };
}
/** Points at even speed along a bent line: metres along it give the place and the way it points. */
export function road(points: readonly (readonly [number, number])[]): { length: number; at(m: number): { x: number; z: number; yaw: number } } {
  const P: [number, number][] = [], n = points.length, g = (i: number) => points[max(0, min(n - 1, i))]; for (let i = 0; i < n - 1; i++) for (let k = 0; k < 24; k++) { const t = k / 24, q = (j: 0 | 1) => { const a = g(i - 1)[j], b = g(i)[j], c = g(i + 1)[j], d = g(i + 2)[j]; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }; P.push([q(0), q(1)]); } P.push([points[n - 1][0], points[n - 1][1]]);
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const length = L[L.length - 1];
  const place = (m: number) => { if (m <= 0 || m >= length) { const e = m <= 0 ? 0 : P.length - 2, dx = P[e + 1][0] - P[e][0], dz = P[e + 1][1] - P[e][1], l = hypot(dx, dz) || 1, o = m <= 0 ? m : m - length, b = m <= 0 ? P[0] : P[P.length - 1]; return [b[0] + (dx / l) * o, b[1] + (dz / l) * o]; } let i = 0, j = L.length - 1; while (j - i > 1) { const c = (i + j) >> 1; if (L[c] <= m) i = c; else j = c; } const k = (m - L[i]) / (L[j] - L[i] || 1); return [lerp(P[i][0], P[j][0], k), lerp(P[i][1], P[j][1], k)]; };
  return { length, at(m) { const p = place(m), a = place(m - 0.25), b = place(m + 0.25); return { x: p[0], z: p[1], yaw: atan2(b[0] - a[0], b[1] - a[1]) }; } };
}
/** Sixty-four thousand well-spread numbers: sample i of dimension d. */
const G = [0.7548776662466927, 0.5698402909980532, 0.8191725133961645, 0.6710436067037893, 0.5497004779019703, 0.8566748838545029, 0.733891856627126, 0.6287067210378087, 0.6180339887498949];
export const spread = (i: number, d: number) => (0.5 + G[d % G.length] * (i + 1)) % 1;
