import { clamp } from '../../core';
import type { Figure } from './figure';

/** The skeleton. Everyone is modelled on one standard adult, 1.70 m, facing +z, arms down; each bone is then stretched to the person. */
export const JOINTS = 22;
export const J = { hips: 0, spine: 1, chest: 2, neck: 3, head: 4, armL: 5, foreL: 6, handL: 7, fingL: 8, armR: 9, foreR: 10, handR: 11, fingR: 12, thighL: 13, shinL: 14, footL: 15, thighR: 16, shinR: 17, footR: 18, propL: 19, propR: 20, tail: 21 } as const;
/** Joint positions of the standard body. Props are modelled around their own grip. */
export const BIND: [number, number, number][] = [[0, 0.93, 0], [0, 1.03, 0], [0, 1.2, 0], [0, 1.4, -0.008], [0, 1.475, 0], [0.176, 1.37, 0], [0.176, 1.1, 0], [0.176, 0.855, 0], [0.176, 0.775, 0], [-0.176, 1.37, 0], [-0.176, 1.1, 0], [-0.176, 0.855, 0], [-0.176, 0.775, 0], [0.088, 0.87, 0], [0.088, 0.47, 0], [0.088, 0.08, 0], [-0.088, 0.87, 0], [-0.088, 0.47, 0], [-0.088, 0.08, 0], [0, 0, 0], [0, 0, 0], [0, 1.6, -0.1]];

/** A pose is one row of numbers in standard metres and radians, so any two can be blended.
 *  Hands are wrists in the chest's frame, feet are ankles in the body's frame. +x is the person's left. */
export const P = { hip: 0, hipR: 3, spine: 6, head: 9, hL: 12, hLr: 15, eL: 18, hR: 19, hRr: 22, eR: 25, fL: 26, fLp: 29, fLy: 30, kL: 31, fR: 32, fRp: 35, fRy: 36, kR: 37, gL: 38, gR: 39, pL: 40, pR: 43, N: 46 } as const;
export type Pose = Float32Array;
export const newPose = (): Pose => new Float32Array(P.N);

type M3 = number[]; type V = number[];
const mul = (a: M3, b: M3): M3 => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
const app = (m: M3, x: number, y: number, z: number): V => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
/** Turn about y, then x, then z. */
export const euler = (x: number, y: number, z: number): M3 => { const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z); return [c * e + d * b * f, -c * f + d * b * e, d * a, a * f, a * e, -b, -d * e + c * b * f, d * f + c * b * e, c * a]; };
const norm = (v: V): V => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Two bones from s towards t, bending towards `pole`. The frames keep y along the bone (pointing back up) and z on the side of `front`. */
function limb(s: V, t: V, a: number, b: number, pole: V, front: 1 | -1): { r1: M3; r2: M3; mid: V; end: V } {
  let d = [t[0] - s[0], t[1] - s[1], t[2] - s[2]]; const l0 = Math.hypot(d[0], d[1], d[2]) || 1e-4, l = clamp(l0, Math.abs(a - b) + 0.01, (a + b) * 0.9995); d = [d[0] / l0, d[1] / l0, d[2] / l0];
  const k = pole[0] * d[0] + pole[1] * d[1] + pole[2] * d[2]; let q = [pole[0] - d[0] * k, pole[1] - d[1] * k, pole[2] - d[2] * k]; if (Math.hypot(q[0], q[1], q[2]) < 1e-3) q = [0.01, 0, 1]; q = norm(q);
  const c = clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1), h = Math.sqrt(1 - c * c), mid = [0, 1, 2].map(i => s[i] + d[i] * a * c + q[i] * a * h), end = [0, 1, 2].map(i => s[i] + d[i] * l);
  const frame = (from: V, to: V): M3 => { const y = norm([from[0] - to[0], from[1] - to[1], from[2] - to[2]]), g = [q[0] * front, q[1] * front, q[2] * front], m = g[0] * y[0] + g[1] * y[1] + g[2] * y[2], z = norm([g[0] - y[0] * m, g[1] - y[1] * m, g[2] - y[2] * m]), x = cross(y, z); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; };
  return { r1: frame(s, mid), r2: frame(mid, end), mid, end };
}

/** Where things ended up, in the body's own frame. */
export interface Solved { joint: Float32Array; chest: M3; head: M3; shoulderY: number }
const solved = (): Solved => ({ joint: new Float32Array(JOINTS * 3), chest: [1, 0, 0, 0, 1, 0, 0, 0, 1], head: [1, 0, 0, 0, 1, 0, 0, 0, 1], shoulderY: 0 });
export { solved as newSolved };
/** Under a skirt the legs lie in one of three ways once somebody is down: crossed on the floor, over the edge of a seat, or crouching. The cloth then has a shape of its own (`lap` in shape.ts) instead of being pulled apart by two thighs. `tilt`: how far the hips lean; lying down is no lap. */
export type Lap = 'floor' | 'chair' | 'crouch';
export function lapOf(s: Solved, g: Pick<Figure, 'leg' | 'hips'>, tilt: number): Lap | null { const q = s.joint, at = (j: number, i: number) => q[j * 3 + i], low = at(J.hips, 1) / g.leg, wide = Math.max(Math.abs(at(J.shinL, 0)), Math.abs(at(J.shinR, 0))) / g.hips, drop = (at(J.hips, 1) - (at(J.shinL, 1) + at(J.shinR, 1)) / 2) / g.leg; if (tilt > 0.7 || drop > 0.25) return null; return wide > 0.2 && low < 0.27 ? 'floor' : wide > 0.2 && low < 0.5 ? 'crouch' : 'chair'; }
/** Writes JOINTS × 3 rows of 4 numbers at `at`. `sway` swings loose hair. `reach` pulls a hand to a point in the body's frame, for holding on to someone. */
export function solve(g: Figure, p: Pose, out: Float32Array, at: number, res: Solved, sway: [number, number] = [0, 0], reach?: { L?: V; R?: V }): void {
  const put = (j: number, R: M3, pos: V, sx: number, sy: number, sz: number) => { const [bx, by, bz] = BIND[j], o = at + j * 12; for (let i = 0; i < 3; i++) { const a = R[i * 3] * sx, b = R[i * 3 + 1] * sy, c = R[i * 3 + 2] * sz; out[o + i * 4] = a; out[o + i * 4 + 1] = b; out[o + i * 4 + 2] = c; out[o + i * 4 + 3] = pos[i] - a * bx - b * by - c * bz; res.joint[j * 3 + i] = pos[i]; } };
  const add = (a: V, m: M3, x: number, y: number, z: number): V => { const v = app(m, x, y, z); return [a[0] + v[0], a[1] + v[1], a[2] + v[2]]; };
  const L = g.leg, T = g.torso, A = g.arm, foot = (g.leg + g.limb) / 2;
  const hipR = euler(p[P.hipR], p[P.hipR + 1], p[P.hipR + 2]), hips: V = [p[P.hip] * L, 0.87 * L + 0.06 * T + p[P.hip + 1] * L, p[P.hip + 2] * L];
  const st = g.stoop, half = euler(p[P.spine] * 0.5 + st * 0.08, p[P.spine + 1] * 0.5, p[P.spine + 2] * 0.5), up = euler(p[P.spine] * 0.5 + st * 0.2, p[P.spine + 1] * 0.5, p[P.spine + 2] * 0.5);
  const spR = mul(hipR, half), spine = add(hips, hipR, 0, 0.1 * T, 0), chR = mul(spR, up), chest = add(spine, spR, 0, 0.17 * T, 0);
  const nkR = mul(chR, euler(p[P.head] * 0.4 + st * 0.1, p[P.head + 1] * 0.45, p[P.head + 2] * 0.4)), neck = add(chest, chR, 0, 0.2 * T, -0.008), hdR = mul(nkR, euler(p[P.head] * 0.6 - st * 0.3, p[P.head + 1] * 0.55, p[P.head + 2] * 0.6)), head = add(neck, nkR, 0, 0.035 * T + 0.04 * g.head, 0.008);
  put(J.hips, hipR, hips, g.hips, T, g.hips); put(J.spine, spR, spine, g.waist, T, g.waist); put(J.chest, chR, chest, g.chest, T, (g.chest + g.girth) / 2); put(J.neck, nkR, neck, g.neck, T, g.neck); put(J.head, hdR, head, g.head, g.head, g.head);
  const hang = euler(-p[P.head] * 0.5 - p[P.spine] * 0.6 + sway[0], 0, sway[1]); put(J.tail, mul(hdR, hang), add(head, hdR, 0, 0.125 * g.head, -0.1 * g.head), g.head, g.head, g.head);
  res.chest = chR; res.head = hdR; res.shoulderY = 0.17 * T;
  for (const s of [1, -1]) {
    const right = s < 0, h = right ? P.hR : P.hL, r = right ? P.hRr : P.hLr, sw = p[right ? P.eR : P.eL], j = right ? J.armR : J.armL, sx = 0.176 * g.chest + (g.limb - g.chest) * 0.03, sh = add(chest, chR, s * sx, 0.17 * T, 0);
    const hold = reach && (right ? reach.R : reach.L), t = hold ?? add(chest, chR, p[h] * A, 0.17 * T + (p[h + 1] - 0.17) * A, p[h + 2] * A), hi = clamp((p[h + 1] + 0.1) * 3.2), pole = app(chR, s * (0.45 + sw * 1.6), -0.25 + Math.max(0, sw) * 0.5 - hi * 1.3, -1 + sw + hi * 0.75), q = limb(sh, t, 0.27 * A, 0.245 * A, pole, -1);
    put(j, q.r1, sh, g.limb, A, g.limb); put(j + 1, q.r2, q.mid, g.limb, A, g.limb); const hR = mul(q.r2, euler(p[r], p[r + 1], p[r + 2])), hs = (A + g.limb) / 2; put(j + 2, hR, q.end, hs, hs, hs);
    const grip = p[right ? P.gR : P.gL], kn = add(q.end, hR, 0, -0.08 * hs, 0); put(j + 3, mul(hR, euler(0, 0, s * -grip * 1.55)), kn, hs, hs, hs);
    const pr = right ? P.pR : P.pL; put(right ? J.propR : J.propL, euler(p[pr], p[pr + 1], p[pr + 2]), add(q.end, hR, -s * 0.024 * hs, -0.085 * hs, 0.012), 1, 1, 1);
    const f = right ? P.fR : P.fL, k = right ? J.thighR : J.thighL, hj = add(hips, hipR, s * 0.088 * g.hips, -0.06 * T, 0), ft: V = [p[f] * g.hips, (p[f + 1] - 0.08) * L + 0.08 * foot, p[f + 2] * L], kw = p[right ? P.kR : P.kL], kp = app(hipR, s * kw, Math.abs(kw) * 0.2, 1 - Math.min(1, Math.abs(kw)) * 0.6), e = limb(hj, ft, 0.4 * L, 0.39 * L, kp, 1);
    put(k, e.r1, hj, g.limb, L, g.limb); put(k + 1, e.r2, e.mid, g.limb, L, g.limb); put(k + 2, euler(p[right ? P.fRp : P.fLp], s * p[right ? P.fRy : P.fLy], 0), e.end, foot, foot, foot);
  }
}
