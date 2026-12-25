import { clamp, turn } from '../../core';
import type { Quad } from './bodies';
import type { Beast } from './types';

const { sin, cos, abs, max, min, PI } = Math;
/** Every number a four-legged body is posed with. Springs carry each from what it was to what is wanted, a little past it, and back. */
interface Pose { y: number; pitch: number; roll: number; lx: number; ly: number; turn: number; hx: number; hy: number; hz: number; reach: number; ear: number; jaw: number; tongue: number; eye: number; brow: number; tail: number; curl: number; side: number; puff: number; squash: number; f0: number; f1: number; b0: number; b1: number; g0: number; g1: number; k0: number; k1: number; splay: number; tuck: number }
const zero = (): Pose => ({ y: 0, pitch: 0, roll: 0, lx: 0, ly: 0, turn: 0, hx: 0, hy: 0, hz: 0, reach: 0, ear: 0, jaw: 0, tongue: 0, eye: 1, brow: 0, tail: 0, curl: 0, side: 0, puff: 1, squash: 1, f0: 0, f1: 0, b0: 0, b1: 0, g0: 0, g1: 0, k0: 0, k1: 0, splay: 0, tuck: 1 });
const FAST = new Set<keyof Pose>(['side', 'f0', 'f1', 'b0', 'b1', 'g0', 'g1', 'k0', 'k1', 'y', 'turn', 'jaw', 'tongue', 'eye']);
export interface Moment { /** Real seconds, and seconds since the act began. */ time: number; t: number; dt: number; /** Metres walked so far. */ way: number; /** Metres a second as drawn. */ speed: number; /** Where to look: turn from the body, and how far up. */ lookY: number; lookX: number; seed: number }

export function makeRig(q: Quad, kind: 'dog' | 'cat') {
  const now = zero(), vel = zero(), dog = kind === 'dog', S = q.size; for (const k in vel) vel[k as keyof Pose] = 0; let blink = 2, shut = 0;
  /** Bottom on the ground, front legs straight. */
  const sit = (p: Pose, up = 0.6) => { p.y = S.thick * 0.92 - S.hip; p.pitch = -up; p.f0 = p.f1 = 0; p.b0 = p.b1 = -1.25; p.k0 = p.k1 = 1.2; p.splay = 0.34; p.curl = 0.35; p.tail = dog ? -0.5 : -1.2; };
  const lie = (p: Pose) => { p.y = S.thick * 0.86 - S.hip; p.f0 = p.f1 = -1.42; p.b0 = p.b1 = -1.3; p.k0 = p.k1 = 1.25; p.splay = 0.42; p.tail = dog ? -0.7 : -1.5; };
  return function pose(b: Beast, m: Moment): void {
    const p = zero(), { t, time } = m, joy = b.joy, a = b.act, s = (f: number, o = 0) => sin(time * f + o + m.seed); let wag = 0.12 + joy * 0.75, beat = 6 + joy * 13, look = 1;
    p.hx = -0.04; p.ear = clamp(0.25 + joy * 0.3) - b.fear * 1.3; p.tail = dog ? 0.1 + joy * 0.25 - b.fear * 1.6 : b.fond > 0.5 ? 0.9 : 0.1; p.curl = dog ? 0.35 : 0.12; p.brow = b.fear; p.tongue = dog && (joy > 0.72 || m.speed > 2.4) ? 1 : 0; if (p.tongue) p.jaw = 0.2 + 0.1 * sin(time * 17);
    // Feet follow the ground covered: a trot below two and a half metres a second, a gallop above.
    const gait = clamp(m.speed / 0.5), run = clamp((m.speed - 2.2) / 1.2);
    if (gait > 0.02) { const ph = m.way * (run > 0.5 ? 9.5 : dog ? 21 : 19), A = (0.5 + run * 0.35) * gait, w = (o: number) => sin(ph + o), l = (o: number) => max(0, cos(ph + o)) * (0.7 + run * 0.5) * gait; const o = run > 0.5 ? [0, 0.5, 2.6, 3.0] : [0, PI, PI, 0]; [p.f0, p.f1, p.b0, p.b1] = o.map(x => -w(x) * A); [p.g0, p.g1] = [l(o[0]), l(o[1])]; [p.k0, p.k1] = [l(o[2]) * 0.9, l(o[3]) * 0.9]; p.y = abs(sin(ph)) * 0.012 * gait + run * max(0, sin(ph + 1.2)) * 0.05; p.pitch = run * sin(ph + 0.4) * 0.17; p.hx += -0.05 * gait + run * 0.12 - p.pitch * 0.4; p.hz = sin(ph) * 0.03 * gait; p.ear -= run * 0.75 + abs(sin(ph)) * 0.1; if (!dog && b.goal.k === 'come') p.tail = 1.25; }
    const flip = Math.floor(t / 1.25 + 0.4) % 2 ? 1 : -1;
    switch (a) {
      case 'sit': case 'wag': case 'peck': sit(p); if (a === 'wag') { wag = 1; beat = 21; p.ear = 0.1; p.hz = s(3.1) * 0.1; p.turn = sin(time * 21) * 0.06; } else p.hz = s(0.6) > 0.72 ? 0.22 * flip : 0; break;
      case 'beg': sit(p, 0.66); p.ear = 0.75; p.brow = 1; p.hz = s(0.9) * 0.1; wag = 0.35; beat = 9; p.jaw = 0.12; p.tongue = sin(time * 0.9) > 0.55 ? 1 : 0; { const k = max(0, sin(time * 5)); p.f0 = -0.16 * k; p.f1 = -0.16 * max(0, -sin(time * 5)); } break;
      case 'tremble': sit(p, 0.68); p.ear = 0.9; p.brow = 1; p.lx = sin(time * 55) * 0.0024; p.hx += sin(time * 0.8) > 0.6 ? 0.3 : 0; p.jaw = 0.1; wag = 0.12; beat = 24; p.f0 = -max(0, sin(time * 3.1)) * 0.2; p.tongue = sin(time * 1.4) > 0.8 ? 1 : 0; break;
      case 'tilt': sit(p, 0.63); p.hz = 0.46 * flip; p.ear = 0.95; p.brow = 0.7; wag = 0.1; break;
      case 'listen': case 'whine': if (a === 'whine' || dog) sit(p); else p.f0 = -0.35; p.ear = a === 'whine' ? -0.35 : 1; p.hz = s(1.1) > 0.3 ? 0.16 : -0.06; if (a === 'whine') { p.hx -= 0.3 + max(0, sin(time * 3)) * 0.22; p.jaw = max(0, sin(time * 3)) * 0.25; p.brow = 1; wag = 0.2; } break;
      case 'paw': sit(p); p.f1 = -1.35 - sin(t * 7) * 0.16 * Math.exp(-t); p.g1 = 0.45; p.hz = 0.14; wag = 0.7; break;
      case 'high': sit(p, 0.78); p.f1 = -2.1 + sin(t * 16) * 0.2 * Math.exp(-t * 2); p.g1 = 0.1; p.hx -= 0.15; wag = 1; beat = 20; break;
      case 'lie': lie(p); p.hx += 0.02; p.hz = s(0.5) * 0.08; wag *= 0.6; break;
      case 'sleep': case 'sick': { lie(p); look = a === 'sick' ? 0.35 : 0; p.hx = 0.62; p.reach = 0.01; p.hy = 0.75; p.hz = 0.36; p.eye = a === 'sick' ? 0.38 : 0; p.ear = -0.35; wag = a === 'sick' ? 0.05 : 0; beat = 3; p.squash = 1 + sin(time * (a === 'sick' ? 2.6 : 1.7)) * 0.045; if (a === 'sick') p.brow = 1; else if (sin(time * 0.31 + m.seed) > 0.86) { p.f0 += sin(time * 26) * 0.14; p.b1 += sin(time * 23) * 0.16; p.ear += sin(time * 19) * 0.2; } break; }
      case 'roll': case 'flop': { const o = a === 'flop' && !dog ? 2.3 : PI; p.roll = o; p.ly = (S.hip + S.thick * 0.9) * (1 - cos(o)) / 2; p.lx = sin(o) * S.hip; const w = sin(time * 6.5); p.turn = w * 0.12; p.pitch = o < 3 ? 0.3 : 0.42; p.ly += 0.03; p.hx = 0.34; p.hy = w * 0.3; look = 0; p.f0 = -0.7 + w * 0.25; p.f1 = -0.7 - w * 0.25; p.g0 = p.g1 = 1.5; p.b0 = 0.5 - w * 0.3; p.b1 = 0.5 + w * 0.3; p.k0 = p.k1 = -0.6; p.splay = 0.5; p.jaw = 0.4; p.tongue = dog ? 1 : 0; p.eye = 0.55; p.ear = 0.8; wag = 0.9; p.tail = -0.6; break; }
      case 'dead': p.roll = PI / 2 - (t < 0.35 ? 0.2 * sin(t * 30) : 0); p.ly = S.thick * 0.92; p.lx = S.hip; look = 0; p.hx = -0.25; p.f0 = -0.45; p.f1 = -0.6; p.b0 = 0.4; p.b1 = 0.55; p.jaw = 0.55; p.tongue = 1; p.eye = sin(time * 1.9) > 0.78 ? 0.8 : 0; p.ear = 0.3; wag = t > 1.2 ? 0.4 : 0; beat = 12; break; // The tail gives him away.
      case 'spin': p.turn = t * 8.4; p.hy = 0.65; look = 0; wag = 0.6; p.ear = 0.1; { const w = sin(t * 30) * 0.5; p.f0 = w; p.f1 = -w; p.b0 = -w; p.b1 = w; p.y = abs(w) * 0.05; } break;
      case 'jump': { const h = max(0, sin(t * 9.5)); p.y = h * 0.17; p.pitch = -0.72 - h * 0.12; p.f0 = p.f1 = -0.9 - h * 0.4; p.g0 = p.g1 = 0.9; p.b0 = p.b1 = 0.45 - h * 0.2; p.ear = 0.7 - h * 1.1; wag = 1; beat = 24; p.jaw = 0.4; p.tongue = 1; break; }
      case 'bow': p.pitch = 0.46; p.y = 0.012 + abs(sin(time * 7)) * 0.012; p.f0 = p.f1 = -1.12; p.b0 = p.b1 = 0; p.hx = -0.5; p.ear = 0.8; wag = 1; beat = 23; p.tail = 0.5; p.jaw = 0.35; p.tongue = 1; break;
      case 'stretch': { const k = clamp(t * 1.6) * clamp((1.9 - t) * 3); p.pitch = 0.5 * k; p.f0 = p.f1 = -1.22 * k; p.b0 = p.b1 = 0.1 * k; p.hx = -0.75 * k; p.jaw = k * (dog ? 0.85 : 0.7); p.eye = 1 - k; p.ear = -0.7 * k; p.tail = 0.6; look = 0; wag = 0; break; }
      case 'scratch': sit(p, 0.5); p.b1 = -2.05 + sin(time * 42) * 0.24; p.k1 = 0.7; p.hz = -0.5; p.hx = 0.25; p.eye = 0.12; p.jaw = 0.18; look = 0; wag = 0; break;
      case 'shake': { const k = Math.exp(-((t - 0.7) ** 2) * 4); p.roll = sin(time * 44) * 0.34 * k; p.hz = sin(time * 44 + 1) * 0.6 * k; p.ear = sin(time * 44) * 1.2 * k; p.eye = 1 - k; p.splay = 0.2; look = 0; wag = 0.3; break; }
      case 'sniff': p.hx = 0.88 + sin(time * 13) * 0.035; p.reach = 0.03; p.hy = s(1.9) * 0.5; p.pitch = 0.1; p.f0 = -0.2; look = 0; wag = 0.35; p.ear = 0.35; break;
      case 'pee': p.b1 = -0.45; p.splay = 1.05; p.roll = 0.09; look = 0; p.hx = -0.25; p.eye = 0.6; p.ear = 0; wag = 0; p.tail = 0.6; break;
      case 'nose': p.hx = -0.25; p.reach = 0.055 + 0.035 * sin(t * 5); p.pitch = -0.16; wag = 0.7; p.ear = 0.7; break;
      case 'lick': { const k = max(0, sin(time * 10)); p.f0 = -0.15; p.hx = 0.12 - k * 0.26; p.reach = 0.025 + k * 0.03; p.jaw = 0.34; p.tongue = 1; wag = 1; beat = 20; p.ear = -0.35; look = 0.5; break; }
      case 'eat': case 'nibble': p.hx = 0.98 + max(0, sin(time * 11)) * 0.13; p.reach = 0.035; p.pitch = 0.13; p.f0 = p.f1 = -0.12; p.jaw = 0.12 + abs(sin(time * 11)) * 0.16; look = 0; wag = dog ? 0.55 : 0; p.ear = -0.1; if (!dog) { p.y = -0.05; p.b0 = p.b1 = -0.9; p.k0 = p.k1 = 1.4; p.f0 = p.f1 = -0.6; p.g0 = p.g1 = 1.1; } break;
      case 'guilty': sit(p, 0.42); look = 0.12; p.hx = 0.62; p.hy = 0.62 * (m.seed > 3 ? 1 : -1); p.ear = -1.15; p.brow = 1.2; p.eye = 0.74; wag = sin(time * 0.9) > 0.5 ? 0.25 : 0; beat = 8; p.tail = -1.2; break;
      case 'bark': p.hx = -0.2; p.jaw = max(0, sin(time * 15)) * 0.6; p.y = max(0, sin(time * 15)) * 0.02; wag = 0.7; break;
      // Cats
      case 'loaf': lie(p); p.tuck = 0.35; p.f0 = p.f1 = -0.2; p.b0 = p.b1 = -0.5; p.k0 = p.k1 = 0.3; p.y -= 0.006; p.hx = 0.1; p.eye = s(0.24) > 0 ? 0.22 : 0.8; p.squash = 1 + sin(time * 1.6) * 0.025; look = 0.5; wag = 0.05; beat = 1.4; break;
      case 'groom': sit(p); p.f1 = -1.75 + sin(time * 5) * 0.12; p.g1 = 1.9; p.hx = 0.42 + sin(time * 5) * 0.2; p.hy = 0.34; p.jaw = 0.2; p.eye = 0.1; look = 0; wag = 0.1; beat = 1.5; break;
      case 'arch': p.y = 0.028; p.squash = 1.17; p.pitch = 0.02; p.f0 = p.f1 = 0.16; p.b0 = p.b1 = -0.18; p.hx = 0.25; p.ear = -1.3; p.tail = 1.35; p.puff = 1.75; p.jaw = 0.55; wag = 0.1; beat = 20; break;
      case 'rub': { const w = m.time * 9; p.f0 = sin(w) * 0.32; p.f1 = -p.f0; p.b0 = -p.f0; p.b1 = p.f0; p.hz = 0.55; p.hx = -0.12; p.hy = 0.35; p.eye = 0.12; p.tail = 1.42; p.curl = 0.28; p.roll = -0.12; look = 0; wag = 0.16; beat = 2.2; break; }
      case 'knead': sit(p, 0.5); p.f0 = -0.4 - max(0, sin(time * 4)) * 0.4; p.f1 = -0.4 - max(0, -sin(time * 4)) * 0.4; p.eye = 0.15; look = 0; break;
      default: if (gait < 0.02) { p.y = sin(time * 2.2) * 0.0015; p.hz = s(0.7) * 0.05; }
    }
    if (b.ill > 0.3) { wag *= 0.2; p.ear = min(p.ear, -0.4); p.tail = min(p.tail, -0.6); p.brow = 1; }
    if ((blink -= m.dt) < 0) { blink = 1.6 + ((m.time * 7.7 + m.seed * 3) % 1) * 4; shut = 0.13; } shut -= m.dt; if (shut > 0) p.eye = 0;
    p.hy += clamp(m.lookY, -1.15, 1.15) * look; p.hx += (Math.abs(p.roll) > 1 ? 0 : -p.pitch * 0.92) - clamp(m.lookX, -0.6, 0.95) * look; p.side = sin(time * beat) * wag;
    for (const k in p) { const i = k as keyof Pose, w = FAST.has(i) ? 38 : i === 'roll' || i === 'ly' || i === 'lx' ? 15 : 19, z = FAST.has(i) ? 0.95 : 0.58, n = Math.ceil(m.dt / 0.011), h = m.dt / n; if (i === 'turn' && a !== 'spin') { const r = now.turn - p.turn; if (r > PI) now.turn -= 2 * PI * Math.round(r / (2 * PI)); } for (let j = 0; j < n; j++) { vel[i] += ((p[i] - now[i]) * w * w - vel[i] * 2 * z * w) * h; now[i] += vel[i] * h; } }

    // ---------- onto the joints ----------
    const o = now, F = [o.f0, o.f1], G = [o.g0, o.g1], B = [o.b0, o.b1], K = [o.k0, o.k1]; q.lift.position.set(o.lx, o.ly, 0); q.lift.rotation.set(0, o.turn, o.roll); q.hip.position.y = S.hip + o.y; q.hip.rotation.x = o.pitch; q.belly.scale.set(2 - o.squash, o.squash, 1);
    // Forelegs reach the floor however high the shoulders are.
    const shoulder = S.hip + o.y + S.len * sin(-o.pitch) - 0.02 * cos(o.pitch), grow = abs(o.roll) < 0.4 ? clamp(shoulder / S.fore, 0.86, 1.28) : 1;
    for (let i = 0; i < 2; i++) { const x = i ? 1 : -1, f = q.legs[i], r = q.legs[i + 2], down = clamp(1 - abs(F[i]) * 1.4); f.top.rotation.x = F[i] - o.pitch; f.top.rotation.z = x * o.splay * 0.12; f.low.rotation.x = G[i]; f.top.scale.y = (1 + (grow - 1) * down) * o.tuck; r.top.rotation.x = B[i] - o.pitch; r.top.rotation.z = (i || o.splay < 0.9 ? x * min(o.splay, 1.2) * (o.splay > 0.9 && !i ? 0.1 : 0.9) : 0); r.low.rotation.x = K[i]; r.top.scale.y = o.tuck < 0.6 ? 0.7 : 1; }
    q.head.rotation.set(o.hx, o.hy, o.hz, 'YXZ'); q.head.position.z = (dog ? 0.25 : 0.27) + o.reach; q.jaw.rotation.x = o.jaw; const tongue = q.jaw.getObjectByName('tongue'); if (tongue) { tongue.visible = o.tongue > 0.3; tongue.scale.set(1, 1, 0.6 + o.tongue * 0.6 + sin(time * 17) * 0.06); }
    for (let i = 0; i < 2; i++) { const x = i ? 1 : -1; q.ears[i].rotation.set(o.ear < 0 ? o.ear * 0.95 : o.ear * 0.12, 0, x * (o.ear < 0 ? -o.ear * 0.55 : -o.ear * 0.1)); q.eyes[i].scale.y = max(0.09, o.eye); } q.brows.position.y = 0.094 + o.brow * 0.012; q.brows.rotation.x = -o.brow * 0.1; q.brows.scale.y = 1 + o.brow * 0.15;
    const n = q.tail.length; q.tail[0].rotation.set(-0.35 + (o.tail < 0 ? o.tail * 1.25 : o.tail * 0.3) - (o.pitch < 0 ? o.pitch * 0.5 : o.pitch), 0, o.side * 0.75); for (let i = 1; i < n; i++) { q.tail[i].rotation.set(dog ? o.curl * 1.5 : o.tail < -0.4 ? 0.28 : o.curl * (i > 2 ? 1.6 : 0.6), 0, o.side * (0.5 + i * 0.14) + (dog ? 0 : sin(time * 1.3 - i * 0.7) * 0.13)); } q.tail[0].scale.setScalar(o.puff);
  };
}
/** Turn and lift of the head towards a point, from where the body stands. */
export const lookAt = (b: { x: number; y: number; z: number; yaw: number }, eye: number, to: { x: number; y: number; z: number }): [number, number] => { const dx = to.x - b.x, dz = to.z - b.z; return [turn(b.yaw, Math.atan2(dx, dz)), Math.atan2(to.y - b.y - eye, Math.hypot(dx, dz) + 0.05)]; };
