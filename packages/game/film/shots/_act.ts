import { crowd } from '../rig/body';
import { bell, clamp, lerp, P, smooth, type Performer, type V3 } from '../rig';
/** Acting for the table: what the game's bodies do not do by themselves. Every value is a function of shot time. */
/** Blinks at these moments: down fast, up slower. */
export function blink(who: Performer, ...at: number[]): void { who.h.faces.push((f, t) => { for (const a of at) f.eyes *= 1 - 0.97 * bell(a, a + 0.055, a + 0.075, a + 0.2, t); }); }
/** No blink of the game's own from a to b: a held look is a held look. */
export function stare(who: Performer, a: number, b: number): void { who.s.each(t => { const q = crowd()?.actors.get(who.id); if (q && t >= a - 0.16 && t < b) q.blink = Math.max(q.blink, 0.4); }); who.h.faces.push((f, t) => { if (t >= a && t < b) f.eyes = Math.max(f.eyes, 0.94); }); }
/** Fills the lungs from a to b and lets go by c. */
export function breath(who: Performer, a: number, b: number, c: number, k = 1): void { who.bend((p, t) => { const v = bell(a, b, b + 0.03, c, t) * k, h = bell(a + 0.05, b + 0.05, b + 0.08, c, t) * k; p[P.spine] -= 0.1 * v; p[P.hip + 1] += 0.014 * v; p[P.head] -= 0.06 * h; p[P.hL + 1] += 0.014 * v; p[P.hR + 1] += 0.014 * v; }); }
/** Adds to the back, the head and the hips: { spine: [forward, turn, tilt], ... }. */
export function lean(who: Performer, f: (t: number) => { spine?: V3; head?: V3; hip?: V3 }): void { who.bend((p, t) => { const q = f(t); q.spine?.forEach((v, i) => { p[P.spine + i] += v; }); q.head?.forEach((v, i) => { p[P.head + i] += v; }); q.hip?.forEach((v, i) => { p[P.hipR + i] += v; }); }); }
/** Caught in the middle of what they were doing: from `at` the arms and the back stay as they are, and sink from `from` on. The head goes on by itself. */
export function caught(who: Performer, at: number, from = 1e9, over = 0.6): void { let was: Float32Array | null = null; who.bend((p, t) => { if (t < at) { was = null; return; } if (!was) was = Float32Array.from(p); const k = smooth(from, from + over, t); for (let i = 0; i < p.length; i++) if (i < P.head || i > P.head + 2) p[i] = lerp(was[i], p[i], k); }); }
/** A hand talking with chopsticks in it: hand in the chest's frame, metres of a grown body, right hand if s is -1. */
export function hand(who: Performer, side: 'L' | 'R', f: (t: number) => { x: number; y: number; z: number; k?: number; el?: number; palm?: number; roll?: number; grip?: number }): void { const h = side === 'L' ? P.hL : P.hR, r = side === 'L' ? P.hLr : P.hRr, e = side === 'L' ? P.eL : P.eR, g = side === 'L' ? P.gL : P.gR, m = side === 'L' ? 1 : -1; who.bend((p, t) => { const q = f(t), k = clamp(q.k ?? 1); if (k <= 0) return; const to = (i: number, v: number) => { p[i] = lerp(p[i], v, k); }; to(h, m * q.x); to(h + 1, q.y); to(h + 2, q.z); to(r + 1, -m * (q.palm ?? 0.9)); to(r + 2, m * (q.roll ?? 0)); to(e, q.el ?? 0.2); to(g, q.grip ?? 0.35); }); }
/** Turns the head `by` radians further (towards the lens, usually) while the eyes stay on what they were looking at. */
export function cheat(who: Performer, s: { each(f: (t: number) => void): unknown }, by: (t: number) => number): void { let was = 0; who.bend((p, t) => { p[P.head + 1] += by(t); }); s.each(() => { who.h.gaze.gx -= was; was = 0; }); who.h.faces.push((_, t) => { const g = who.h.gaze, n = clamp(g.gx - by(t) * 1.1, -1, 1); was = n - g.gx; g.gx = n; }); }
