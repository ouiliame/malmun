import { gait, stride, type Moment } from '../../src/people/bodies/pose';
import { newPose, P, type Pose } from '../../src/people/bodies/rig';
import { atan2, clamp, curve, hypot, lerp, max, smooth, type Keys, type V3 } from './ease';
import type { Hero } from './body';
import type { Performer, Stage } from './stage';

/** Walking that is written as steps. A shot says when each foot lands; how far it carries follows from the length of the leg and the kind of step, so a foot never slides however fast somebody grows, and every landing can be put on a beat. */
export interface Tread { /** Whole strides since the first key. */ phase(t: number): number; /** Metres along the way. */ m(t: number): number; /** Metres a second. */ v(t: number): number; /** Kind of step as gait() knows it: 0.8 a stroll, 1.4 brisk, over 2.9 a run. */ u(t: number): number }
const HZ = 480;
/** steps: [second, how many steps have been taken by then]; whole numbers are landings, even ones of the left foot. */
export function tread(steps: Keys, u: (t: number) => number, leg: (t: number) => number, from: number, to: number, start = 0): Tread {
  const n = curve(steps), N = Math.ceil((to - from) * HZ), D = new Float64Array(N + 1); for (let i = 1; i <= N; i++) { const t = from + (i - 0.5) / HZ; D[i] = D[i - 1] + ((n(from + i / HZ) - n(from + (i - 1) / HZ)) / 2) * stride(u(t)) * leg(t); }
  const zero = -from * HZ, at = (t: number) => { const x = clamp((t - from) * HZ, 0, N - 1e-6), i = Math.floor(x); return lerp(D[i], D[i + 1], x - i); }, m0 = zero >= 0 && zero <= N ? at(0) : 0; return { phase: t => n(t) / 2, m: t => at(t) - m0 + start, v: t => (at(t + 0.01) - at(t - 0.01)) * 50, u };
}
/** For somebody who has to be at given places: the way is given and the steps are worked out from it. `at0` is the phase at second `when`. */
export function follow(m: (t: number) => number, u: (v: number, t: number) => number, leg: (t: number) => number, from: number, to: number, when = 0, at0 = 0): Tread {
  const N = Math.ceil((to - from) * HZ), F = new Float64Array(N + 1), v = (t: number) => (m(t + 0.02) - m(t - 0.02)) * 25, U = (t: number) => u(v(t), t); for (let i = 1; i <= N; i++) { const t = from + (i - 0.5) / HZ; F[i] = F[i - 1] + max(0, m(from + i / HZ) - m(from + (i - 1) / HZ)) / (stride(U(t)) * leg(t)); }
  const at = (t: number) => { const x = clamp((t - from) * HZ, 0, N - 1e-6), i = Math.floor(x); return lerp(F[i], F[i + 1], x - i); }, f0 = at0 - at(when); return { phase: t => at(t) + f0, m, v, u: U };
}
/** Seconds at which a foot lands between two moments. */
export function landings(w: Tread, from: number, to: number): { t: number; left: boolean }[] { const o: { t: number; left: boolean }[] = []; let n = Math.floor(w.phase(from) * 2); for (let t = from; t < to; t += 1 / 480) { const k = Math.floor(w.phase(t) * 2 + 1e-6); if (k > n) { n = k; o.push({ t, left: ((k % 2) + 2) % 2 === 0 }); } } return o; }

export interface Way { x: number; z: number; y?: number; yaw: number }
/** Puts somebody on their feet: place and legs from the tread, the head left to the eyes, and `act` for everything that is them and not walking. `still` 0..1 lets the legs come to rest. */
export function treads(who: Performer, w: Tread, way: (t: number) => Way, o: { mood?: (t: number) => number; child?: (age: number) => number; act?: (p: Pose, t: number, h: Hero) => void; still?: (t: number) => number; age?: (t: number) => number; sounds?: boolean; street?: string } = {}): void {
  const G = newPose(), s = who.s; who.steps = () => {}; const m: Moment = { t: 9, time: 0, seed: 0.37, ko: true, energy: 1, mood: 0.9, old: 0, child: 0, seat: 0.45, f: who.person.sex === 'f' };
  /* The game finds the angle of a glance from the way the route runs. Here a body may face another way, so what is looked at is swung round it by the difference. */
  const aim = who.h.gaze.to; who.h.gaze.to = () => { const to = aim?.() ?? null; if (!to) return null; const q = way(s.t), d = who.h.yaw - q.yaw, dx = to[0] - q.x, dz = to[2] - q.z, c = Math.cos(d), n = Math.sin(d); return [who.h.x + dx * c + dz * n, to[1], who.h.z + dz * c - dx * n]; };
  who.h.layers.unshift((p, t, h) => {
    const q = way(t), k = h.gaze.k, age = o.age?.(t) ?? h.fig.age; h.x = q.x; h.z = q.z; h.yaw = q.yaw; h.y = (q.y ?? s.ground(q.x, q.z, h.y)) + h.lift; m.time = t + 40; m.mood = o.mood?.(t) ?? 0.9; m.child = o.child?.(age) ?? 1 - smooth(4, 13, age); m.old = smooth(60, 80, age);
    const hx = p[P.head], hy = p[P.head + 1], hz = p[P.head + 2]; gait(G, m, w.phase(t), w.u(t)); const r = o.still?.(t) ?? 0; if (r > 0) { rest(p, G, r); } p.set(G); p[P.head] = lerp(G[P.head], hx, k); p[P.head + 1] = lerp(G[P.head + 1], hy, k); p[P.head + 2] = lerp(G[P.head + 2], hz, k); p[P.spine + 1] += h.gaze.hx * 0.14 * k; o.act?.(p, t, h);
  });
}
/** Both feet under the body, arms down. */
function rest(_: Pose, g: Pose, k: number): void { const T: [number, number][] = [[P.hip + 1, -0.007], [P.hip, 0], [P.fL + 1, 0.08], [P.fL + 2, 0.01], [P.fLp, 0], [P.fR + 1, 0.08], [P.fR + 2, -0.02], [P.fRp, 0], [P.hipR + 1, 0], [P.hipR + 2, 0], [P.spine + 1, 0], [P.hL + 2, 0.035], [P.hR + 2, 0.035]]; for (const [i, v] of T) g[i] = lerp(g[i], v, k); }
/** A hand, in the chest's frame as pose.ts has it, k of the way from where it is: x out from the middle, y up from the shoulder line's chest, z forward. */
export function hold(p: Pose, side: 'L' | 'R', k: number, x: number, y: number, z: number, o: { rx?: number; ry?: number; rz?: number; elbow?: number; grip?: number } = {}): void { if (k <= 0) return; const s = side === 'L' ? 1 : -1, h = side === 'L' ? P.hL : P.hR, r = side === 'L' ? P.hLr : P.hRr, e = side === 'L' ? P.eL : P.eR, g = side === 'L' ? P.gL : P.gR, to = (i: number, v: number) => { p[i] = lerp(p[i], v, k); }; to(h, s * x); to(h + 1, y); to(h + 2, z); to(r, o.rx ?? 0); to(r + 1, -s * (o.ry ?? 0.1)); to(r + 2, s * (o.rz ?? 0)); to(e, o.elbow ?? 0.1); to(g, o.grip ?? 0.4); }
/** The way as a curve through [second, metres across], along a street that runs to +x: facing follows the path. */
export const along = (x: (t: number) => number, z: (t: number) => number, face?: (t: number) => number | null) => (t: number): Way => { const dx = x(t + 0.03) - x(t - 0.03), dz = z(t + 0.03) - z(t - 0.03), f = face?.(t); return { x: x(t), z: z(t), yaw: f ?? (hypot(dx, dz) < 1e-5 ? Math.PI / 2 : atan2(dx, dz)) }; };
export type { V3 };
