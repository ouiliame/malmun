import { clamp, lerp, smooth } from '../../core';
import { ACTS, BRIEF, type Face, type Moment } from '../../people/bodies/pose';
import { P, type Pose } from '../../people/bodies/rig';

const { sin, abs, max } = Math;
const hand = (p: Pose, s: 1 | -1, x: number, y: number, z: number, ry = 0.8, grip = 0.35, el = 0.1) => { const h = s > 0 ? P.hL : P.hR, r = s > 0 ? P.hLr : P.hRr; p[h] = s * x; p[h + 1] = y; p[h + 2] = z; p[r] = 0; p[r + 1] = -s * ry; p[r + 2] = 0; p[s > 0 ? P.eL : P.eR] = el; p[s > 0 ? P.gL : P.gR] = grip; };
const foot = (p: Pose, s: 1 | -1, x: number, y: number, z: number, pitch = 0, out = 0.12, knee = 0.08) => { const f = s > 0 ? P.fL : P.fR; p[f] = s * x; p[f + 1] = y; p[f + 2] = z; p[f + 3] = pitch; p[f + 4] = out; p[f + 5] = knee; };
/** Bottom on the ground, legs straight out as small children sit. */
const down = (p: Pose, m: Moment, f: Face) => { ACTS.sit(p, { ...m, seat: 0.05 }, f); foot(p, 1, 0.13, 0.1, 0.62, -0.9, 0.3, 0.1); foot(p, -1, 0.13, 0.1, 0.6, -0.9, 0.3, 0.1); p[P.spine] = 0.16; hand(p, 1, 0.2, -0.27, 0.12); hand(p, -1, 0.2, -0.27, 0.12); };
/** The body language of a five-year-old, added to what everybody can do. */
export function learn(): void {
  Object.assign(ACTS, {
    kid_down: (p: Pose, m: Moment, f: Face) => { down(p, m, f); const k = sin(m.time * 5) * 0.5 + 0.5; for (const s of [1, -1] as const) foot(p, s, 0.13, 0.1, 0.61, -0.9 + (s > 0 ? k : 1 - k) * 0.22, 0.3, 0.1); p[P.head + 1] = sin(m.time * 0.7) * 0.25; f.smile = 0.5; },
    /** Trips, lands on hands and tummy, sits up and looks at the knee. */
    kid_tumble(p: Pose, m: Moment, f: Face) {
      const fall = smooth(0, 0.38, m.t), up = smooth(1.05, 1.75, m.t); if (up >= 1) { ACTS.kid_hurt(p, m, f); return; } ACTS.stand(p, { ...m, seed: 0.5 }, f); const lie = fall * (1 - up);
      p[P.hip + 1] = -0.72 * fall; p[P.hip + 2] = 0.1 * fall; p[P.hipR] = 1.42 * lie; p[P.spine] = -0.12 * lie; p[P.head] = -0.5 * lie + 0.2 * up; for (const s of [1, -1] as const) { hand(p, s, 0.27, lerp(-0.2, 0.24, lie), lerp(0.15, 0.3, lie), 0.2, 0.05); foot(p, s, 0.1, 0.1 + sin(fall * 3.1) * 0.22, lerp(0, -0.72, lie) + up * 0.5, lie * 1.3); }
      f.open = 0.5 * fall * (1 - up); f.lift = 1; f.eyes = m.t < 0.3 ? 1 : 0.1 + up; f.smile = -0.4;
    },
    /** On the ground, both hands round one knee. */
    kid_hurt(p: Pose, m: Moment, f: Face) { down(p, m, f); foot(p, -1, 0.1, 0.08, 0.3, 0, 0.1, 0.05); hand(p, 1, -0.02, -0.12, 0.3, 0.9, 0.5); hand(p, -1, 0.14, -0.14, 0.28, 0.9, 0.5); p[P.spine] = 0.4; p[P.head] = 0.3 + sin(m.time * 7) * 0.03; f.smile = -0.85; f.worry = 1; f.open = 0.12; f.eyes = 0.75; f.blush = 0.5; },
    /** Fists in the eyes, mouth wide open. */
    kid_cry(p: Pose, m: Moment, f: Face) { ACTS.stand(p, { ...m, seed: 0.5 }, f); const a = abs(sin(m.time * 3.4)), w = sin(m.time * 6) * 0.012; p[P.spine] = 0.08 + a * 0.05; p[P.head] = 0.12 - a * 0.16; for (const s of [1, -1] as const) hand(p, s, 0.075 + w * s, 0.255 + a * 0.012, 0.155, 0.9, 0.95, 0.35); f.smile = -1; f.worry = 1; f.eyes = 0.1; f.open = 0.35 + a * 0.35; f.blush = 0.9; },
    /** Bottom down, knees up, face turned away, cheeks full of air. */
    kid_sulk(p: Pose, m: Moment, f: Face) { ACTS.sit(p, { ...m, seat: 0.05 }, f); for (const s of [1, -1] as const) { foot(p, s, 0.075, 0.08, 0.3, 0, 0.05, 0.05); hand(p, s, 0.03, -0.16 + s * 0.02, 0.37, 0.9, 0.5, 0.3); } const huff = smooth(0.75, 1, sin(m.time * 1.7)); p[P.spine] = 0.24 - huff * 0.12; p[P.head] = 0.24 - huff * 0.2; p[P.head + 1] = 0.55; f.smile = -0.75; f.worry = -0.9; f.blush = 0.8; f.eyes = 0.72; f.lift = -0.3; },
    /** Small arms round a big neck. */
    kid_ride(p: Pose, m: Moment, f: Face) { ACTS.carried(p, m, f); for (const s of [1, -1] as const) { foot(p, s, 0.24, 0.5, 0.22, 0.4, 0.2, 0.9); hand(p, s, 0.09, 0.1, 0.27, 0.4, 0.5); } p[P.spine] = 0.18; p[P.head + 2] = 0.12; f.smile = 0.6; },
    kid_sneeze(p: Pose, m: Moment, f: Face) { ACTS.stand(p, { ...m, seed: 0.5 }, f); const a = smooth(0, 0.7, m.t) * (1 - smooth(0.72, 0.8, m.t)), b = smooth(0.74, 0.84, m.t) * (1 - smooth(1.05, 1.5, m.t)); p[P.spine] = -0.16 * a + 0.5 * b; p[P.head] = -0.3 * a + 0.34 * b; hand(p, -1, lerp(0.2, 0.03, a + b), lerp(-0.3, 0.2, a + b), lerp(0.05, 0.18, a + b), 1.1, 0.3, 0.3); f.eyes = 1 - clamp(a + b); f.open = 0.4 * a + 0.2 * b; f.lift = a; f.smile = -0.1; },
    kid_yawn(p: Pose, m: Moment, f: Face) { ACTS.stand(p, { ...m, seed: 0.5 }, f); const k = smooth(0, 0.6, m.t) * (1 - smooth(1.7, 2.3, m.t)); p[P.spine] = -0.1 * k; p[P.head] = -0.16 * k; hand(p, -1, lerp(0.2, 0.07, k), lerp(-0.3, 0.25, k), lerp(0.05, 0.16, k), 0.9, 0.9, 0.35); hand(p, 1, lerp(0.216, 0.34, k), lerp(-0.32, 0.42, k), 0.04, 0.2, 0.9, 0.2); f.open = 0.75 * k; f.eyes = 1 - k; f.smile = 0; },
    kid_hop(p: Pose, m: Moment, f: Face) { ACTS.stand(p, { ...m, seed: 0.5 }, f); const k = smooth(0, 0.14, m.t) * (1 - smooth(0.42, 0.62, m.t)), dip = max(0, 1 - abs(m.t - 0.05) * 14) + max(0, 1 - abs(m.t - 0.56) * 9); p[P.hip + 1] -= dip * 0.12; for (const s of [1, -1] as const) { hand(p, s, lerp(0.22, 0.33, k), lerp(-0.3, 0.24, k), lerp(0.05, 0.1, k), 0.3, 0.1); foot(p, s, 0.1, 0.08 + k * 0.07, k * 0.05, k * 0.45, 0.12, 0.15 + k * 0.3); } f.smile = 0.9; f.open = 0.3 * k; f.joy = 0.5 * k; },
  });
  Object.assign(BRIEF, { kid_sneeze: 1.5, kid_yawn: 2.3, kid_hop: 0.65 });
}
