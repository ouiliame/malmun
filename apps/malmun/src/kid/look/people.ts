import { clamp, PLAYER, smooth, type PersonId, type Sim } from '../../core';
import type { Figure } from '../../people/bodies/figure';
import { ACTS, BRIEF, stand, type Face } from '../../people/bodies/pose';
import { P } from '../../people/bodies/rig';
import type { GistKind, Said } from '../contract';
import { wearing } from '../self/looks';

/** The part of src/people/bodies this folder leans on. */
export interface Actor { id: PersonId; fig: Figure; act: string; x: number; y: number; z: number; yaw: number; talk: number; glance: number; glanceAt: PersonId | null; moving: boolean; over: { act: string; t0: number; with?: PersonId } | null; solved: { joint: Float32Array }; shown: boolean; dressed: string }
export interface Crowd { actors: Map<PersonId, Actor>; gesture(id: PersonId, act: string, w?: PersonId): void; feel(id: PersonId, f: Partial<Face>, sec: number): void }
export const crowd = (): Crowd | undefined => (globalThis as { crowd?: Crowd }).crowd;

/** Small children are mostly head, with eyes set low and wide. Total height stays what the simulation says; the legs give what the head takes. */
export function drawnChild(g: Figure): Figure {
  const k = 1 - smooth(5, 14, g.age), big = 1 + 0.27 * k, head = g.head * big, body = g.tall - head * 0.265, was = g.tall - g.head * 0.265, s = body / was, f = g.face;
  return { ...g, head, leg: g.leg * s, torso: g.torso * s, arm: g.arm * (1 - 0.06 * k), limb: g.limb * (1 + 0.08 * k), neck: g.neck * (1 - 0.1 * k), belly: g.belly + 0.16 * k,
    face: { ...f, eyeSize: f.eyeSize * (1.06 + 0.2 * k), eyeGap: f.eyeGap * (1 + 0.05 * k), eyeY: f.eyeY - 0.006 * k, nose: f.nose * (1 - 0.18 * k), mouthY: f.mouthY + 0.001 * k, lip: f.lip * (1 - 0.3 * k) } };
}

/** Down to a child's height: on the haunches, face to face. */
BRIEF.crouch = 3.6;
ACTS.crouch = (p, m, f) => { stand(p, { ...m, seed: 0.5 }); const k = smooth(0, 0.5, m.t) * (1 - smooth(3, 3.6, m.t)), to = (i: number, v: number) => { p[i] += (v - p[i]) * k; };
  to(P.hip + 1, -0.56); to(P.hip + 2, -0.1); to(P.hipR, 0.22); to(P.spine, 0.2); to(P.head, -0.12); for (const [x, y, r] of [[P.fL, P.fLy, P.kL], [P.fR, P.fRy, P.kR]]) { to(x, 0.13); to(x + 2, x === P.fL ? 0.12 : -0.08); to(y, 0.24); to(r, 0.35); } to(P.fRp, 0.55); to(P.fR + 1, 0.14);
  for (const [h, s] of [[P.hL, 1], [P.hR, -1]]) { to(h, s * 0.1); to(h + 1, -0.16); to(h + 2, 0.34); to(h + 4, s * -0.9); } f.smile = Math.max(f.smile, 0.35 + 0.2 * k); f.lift = 0.25 * k; };

/** A child asleep has its cheek on the pillow, turned to whoever comes to look. */
const asleep = ACTS.sleep; ACTS.sleep = (p, m, f) => { asleep(p, m, f); if (m.child > 0.5) { p[P.head] = 0.3; p[P.head + 1] = 1.15; p[P.head + 2] = 0.12; f.smile = 0.3; f.blush = 0.35; } };

type Mood = [Partial<Face>, number, Partial<Face>?];
/** What a sentence does to the face that says it, and to the one it is said to. */
const FEEL: Partial<Record<GistKind, Mood>> = {
  greet: [{ smile: 0.8, joy: 0.4 }, 2.5, { smile: 0.7, lift: 0.4 }], bye: [{ smile: 0.6 }, 2.5, { smile: 0.4 }], thank: [{ smile: 0.8, joy: 0.5 }, 2.6, { smile: 0.8, joy: 0.4 }], love: [{ smile: 0.9, joy: 0.8, blush: 0.5 }, 4, { smile: 1, joy: 0.9, blush: 0.5, lift: 0.3 }],
  praise: [{ smile: 0.8, joy: 0.4 }, 3, { smile: 0.9, joy: 0.7, blush: 0.5 }], sorry: [{ smile: -0.4, worry: 0.9 }, 3, { smile: 0.2, worry: 0.3 }], refuse: [{ smile: -0.5, worry: -0.4 }, 2.4], stop: [{ smile: -0.6, worry: -0.7, lift: 0.1 }, 2.6, { smile: -0.3, lift: 0.6 }],
  mean: [{ smile: 0.3, worry: -1 }, 3, { smile: -0.9, worry: 1, blush: 0.3 }], tattle: [{ smile: -0.5, worry: 0.6 }, 3], help: [{ worry: 0.8, smile: -0.3 }, 3, { lift: 0.7, worry: 0.3 }], call: [{ lift: 0.7, smile: 0.4 }, 1.8, { lift: 0.5 }], play: [{ smile: 1, joy: 0.6, lift: 0.4 }, 3, { smile: 0.8, joy: 0.4 }], show: [{ smile: 0.8, lift: 0.7 }, 3, { lift: 0.8, smile: 0.6 }],
};
const SAD = /울|아파|아야|슬퍼|무서|미안|괜찮아/, GLAD = /하하|헤헤|히히|좋아|신나|와[!~]|우와|만세|예쁘|잘했/;
const LEGS = new Set(['sit', 'eat', 'read', 'type', 'sitdrink', 'drive', 'scooter', 'cycle', 'floorplay', 'sleep', 'carry', 'rock', 'faint', 'cook', 'chop', 'wash', 'sweep']);
const years = (sim: Sim, id: PersonId) => { const p = sim.people.get(id); return p ? (sim.now - p.born) / (84 * 86400) : 0; };

/** Makes what is said show: mouths move, eyes go to whoever is meant, grown-ups come down to a child. */
export function actors(sim: Sim, time: () => number) {
  const done = new WeakSet<Figure>(), down = new Map<PersonId, number>();
  sim.bus.on('kid.said', (s: Said) => {
    const c = crowd(), by = s.by.startsWith('p:') ? (s.by as PersonId) : null, a = by ? c?.actors.get(by) : undefined; if (!c || !by || !a) return; const now = time(), long = Math.max(0.8, 0.4 + s.text.replace(/\s/g, '').length * 0.15), to = s.to?.startsWith('p:') ? (s.to as PersonId) : by === PLAYER ? nearest(c, a) : null;
    a.talk = now + long; const m = FEEL[s.gist.kind], mine: Partial<Face> = { ...(m?.[0] ?? {}), ...(SAD.test(s.text) ? { worry: 0.8 } : GLAD.test(s.text) ? { smile: 1, joy: 0.7 } : {}) }; if (Object.keys(mine).length) c.feel(by, mine, (m?.[1] ?? 2.4) + long * 0.5);
    if (to) { a.glanceAt = to; a.glance = now + long + 1.5; const b = c.actors.get(to); if (b) { b.glanceAt = by; b.glance = now + long + 2.5; if (m?.[2]) c.feel(to, m[2], m[1] + long); } }
    // A shout turns every head near by.
    if (s.loud === 'shout') for (const o of c.actors.values()) if (o.id !== by && Math.hypot(o.x - a.x, o.z - a.z) < 14 && o.act !== 'sleep') { o.glanceAt = by; o.glance = now + 2 + (o.id.length % 3) * 0.4; }
    if (to === PLAYER && by !== PLAYER && years(sim, by) > 15) { const me = c.actors.get(PLAYER); if (me && Math.hypot(me.x - a.x, me.z - a.z) < 2.3 && !a.moving && !LEGS.has(a.act) && years(sim, by) < 72) down.set(by, now + long + 2.6); }
  });
  function nearest(c: Crowd, a: Actor): PersonId | null { let best: PersonId | null = null, d = 4; for (const o of c.actors.values()) { if (o.id === a.id) continue; const q = Math.hypot(o.x - a.x, o.z - a.z); if (q < d) { d = q; best = o.id; } } return best; }
  return {
    /** Before bodies are posed. */
    tick(): void {
      const c = crowd(); if (!c) return; const now = time();
      for (const a of c.actors.values()) if (a.fig.age < 14 && !done.has(a.fig)) { const g = drawnChild(a.fig); a.fig = a.id === PLAYER ? wearing(g, sim.service('self').made()) : g; a.dressed = ''; done.add(a.fig); }
      for (const [id, until] of down) { const a = c.actors.get(id); if (!a || a.moving || LEGS.has(a.act)) { down.delete(id); if (a?.over?.act === 'crouch') a.over = null; continue; }
        if (now > until) { down.delete(id); if (a.over?.act === 'crouch') a.over.t0 = Math.min(a.over.t0, now - 3); continue; }
        if (!a.over) a.over = { act: 'crouch', t0: now, with: PLAYER }; else if (a.over.act === 'crouch') { a.over.t0 = Math.max(a.over.t0, now - 1.5); a.glanceAt = PLAYER; a.glance = now + 1; } }
    },
    /** The way they are drawn facing, which may be towards the child while the simulation has them at the stove. */
    facing(id: PersonId): number | null { const a = crowd()?.actors.get(id) as (Actor & { about?: number; twist?: number }) | undefined; return a ? a.yaw + (a.about ?? 0) + (a.twist ?? 0) : null; },
    /** Where somebody's face is now. */
    head(id: PersonId): { x: number; y: number; z: number } | null { const a = crowd()?.actors.get(id); return a ? { x: a.x, y: a.y + a.solved.joint[4 * 3 + 1] + 0.1 * a.fig.head, z: a.z } : null; },
  };
}
void clamp;
