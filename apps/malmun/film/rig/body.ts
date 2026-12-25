import * as THREE from 'three/webgpu';
import { abs, float, Fn, hash, int, ivec2, mix, smoothstep, step, textureLoad, uint, varyingProperty, vec3, batchIndirectIndex } from 'three/tsl';
import type { Person, PersonId, Sim } from '../../src/core';
import type { N } from '../../src/look/air';
import { drawnChild } from '../../src/kid/look/people';
import { EACH, makeBatch, type Batch } from '../../src/people/bodies/batch';
import { figureOf, type Figure, type HairId, type Outfit, type PieceId } from '../../src/people/bodies/figure';
import { makePaint, ROW } from '../../src/people/bodies/paint';
import type { Face } from '../../src/people/bodies/pose';
import { J, newPose, newSolved, P, solve, type Pose, type Solved } from '../../src/people/bodies/rig';
import { model, type ModelId } from '../../src/people/bodies/shape';
import { atan2, clamp, cos, exp, hypot, lerp, max, min, noise, sin, smooth, TAU, type V3 } from './ease';

const YEAR = 84 * 86400;
/** What src/people/bodies/crowd.ts keeps about somebody. */
export interface Actor { id: PersonId; row: number; fig: Figure; look: Outfit | null; dressed: string; checked: number; models: ModelId[]; pose: Pose; solved: Solved; act: string; phase: number; x: number; y: number; z: number; yaw: number; speed: number; moving: boolean; face: Face; blink: number; gx: number; gy: number; sx: number; sz: number; hold: { L: number; R: number }; reach: { L?: number[]; R?: number[] }; props: { Rc?: number; Lc?: number; L?: string; R?: string }; seed: number; talk: number; over: unknown; shown: boolean; carriedBy: PersonId | null; hx: number; hy: number }
export interface Crowd { actors: Map<PersonId, Actor>; batches: Map<string, Batch>; gesture(id: PersonId, act: string, w?: PersonId): void; feel(id: PersonId, f: Partial<Face>, sec: number): void }
export const crowd = () => (globalThis as { crowd?: Crowd }).crowd;

// ---------- growing ----------
const KEYS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 16.95, 19.5, 22, 26, 30, 35, 40, 46, 52, 58, 64, 70, 76];
/** One person at any age, without a jump anywhere. The game draws the same person afresh at each birthday and at seventeen shuffles the features; here the years are sampled from the game and joined up. */
export function growing(p: Person, sim: Sim, kin: Parameters<typeof figureOf>[3]): (age: number) => Figure {
  const at = KEYS.map(a => drawnChild(figureOf({ ...p, born: sim.now - a * YEAR }, sim.city, sim.now, kin))), blend = (a: Figure, b: Figure, k: number, age: number): Figure => { const num = <T extends object>(x: T, y: T): T => Object.fromEntries(Object.entries(x).map(([n, v]) => [n, typeof v === 'number' && !['skin', 'hair', 'eye'].includes(n) ? lerp(v, (y as Record<string, number>)[n], k) : v])) as T, c = (x: number, y: number) => new THREE.Color(x).lerp(new THREE.Color(y), k).getHex(); return { ...num(a, b), age, face: num(a.face, b.face), skin: c(a.skin, b.skin), hair: c(a.hair, b.hair), eye: a.eye, glasses: a.glasses }; };
  return age => { let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1] < age) i++; const k = clamp((age - KEYS[i]) / (KEYS[i + 1] - KEYS[i])); return blend(at[i], at[i + 1], k * k * (3 - 2 * k) * 0.5 + k * 0.5, age); };
}

// ---------- clothes ----------
export interface Wear { /** Pieces as the game names them, hats and bags too. */ pieces: PieceId[]; top?: number; top2?: number; bottom?: number; shoes?: number; accent?: number; pattern?: number; bottomPattern?: number }
const OVER: PieceId[] = ['coat', 'puffer', 'jacket'], UNDER: PieceId[] = ['tee', 'shirt', 'blouse', 'knit', 'hoodie', 'pyjama', 'scrubs'], HAT: PieceId[] = ['cap', 'beanie', 'sunhat', 'cook', 'helmet'];
/** Which modelled pieces a set of clothes comes to: the same rules as the game's `redress`. */
export function pieces(w: Wear, hair: HairId | null, age: number, glasses: boolean): ModelId[] {
  const s = w.pieces, over = s.find(x => OVER.includes(x)), low = ['dress', 'skirt', 'longskirt', 'shorts', 'chima'].some(x => s.includes(x as PieceId)), bare = s.some(x => x === 'tee' || x === 'dress' || x === 'scrubs') && !over, shown = s.filter(x => !(over && UNDER.includes(x))); if (over && over !== 'puffer' && !shown.includes('collar') && !s.includes('scarf')) shown.push('collar');
  const waist = s.some(x => x === 'skirt' || x === 'longskirt' || x === 'dress'), cut = shown.flatMap((x): ModelId[] => x === 'dress' && over ? [over === 'coat' ? 'underskirt.in' : 'underskirt'] : x === 'longskirt' && over === 'coat' ? ['longskirt.in'] : over && (x === 'satchel' || x === 'backpack') ? [`${x}.in`] : waist && ['tee', 'shirt', 'blouse', 'knit', 'hoodie', 'vest', 'jacket', 'puffer'].includes(x) ? [`${x}.in` as ModelId] : [x]);
  return [...(hair ? [`hair.${hair}` as ModelId] : []), ...cut, ...(bare ? ['arms' as const] : []), ...((low && !s.includes('tights')) || age < 1.8 ? ['legs' as const] : []), ...(glasses ? ['glasses' as const] : [])];
}

/** The film's own drawing of the people it cares about: the game's body, its paint and its skeleton, cut finer than the game can afford, with a layer of acting on top, and able to grow up or change clothes in front of the lens. */
export class Hero {
  readonly pose = newPose(); readonly solved = newSolved(); fig!: Figure; face: Face = { smile: 0.2, open: 0, lift: 0, worry: 0, eyes: 1, joy: 0, blush: 0 }; hidden = false; headless = false;
  /** Point the eyes and head are on, and how much. */ gaze: { to: (() => V3 | null) | null; k: number; hx: number; hy: number; gx: number; gy: number } = { to: null, k: 0, hx: 0, hy: 0, gx: 0, gy: 0 };
  /** Hands drawn to a point in the world. */ hands: { L: { to: (() => V3) | null; k: number; grip: number }; R: { to: (() => V3) | null; k: number; grip: number } } = { L: { to: null, k: 0, grip: 0.4 }, R: { to: null, k: 0, grip: 0.4 } };
  /** Written over the body after the game has posed it. */ layers: ((p: Pose, t: number, h: Hero) => void)[] = []; faces: ((f: Face, t: number, h: Hero) => void)[] = [];
  grown: ((age: number) => Figure) | null = null; age: ((t: number) => number) | null = null; wears: { at: number; for: number; w: Wear }[] = []; hairs: { at: number; for: number; h: HairId }[] = [];
  mouth: ((t: number) => number) | null = null; x = 0; y = 0; z = 0; yaw = 0; lift = 0;
  constructor(readonly id: PersonId, readonly row: number) {}
  joint(j: keyof typeof J, up = 0): V3 { const q = this.solved.joint, i = J[j] * 3, s = sin(this.yaw), c = cos(this.yaw); return [this.x + q[i] * c + q[i + 2] * s, this.y + q[i + 1] + up, this.z + q[i + 2] * c - q[i] * s]; }
  /** Between the eyes. */ get eyes(): V3 { const m = this.solved.head, q = this.solved.joint, h = this.fig?.head ?? 1, ex = (m[1] * 0.086 + m[2] * 0.1) * h + q[12], ey = (m[4] * 0.086 + m[5] * 0.1) * h + q[13], ez = (m[7] * 0.086 + m[8] * 0.1) * h + q[14], s = sin(this.yaw), c = cos(this.yaw); return [this.x + ex * c + ez * s, this.y + ey, this.z + ez * c - ex * s]; }
  /** Top of the head. */ get crown(): V3 { return this.joint('head', 0.245 * (this.fig?.head ?? 1)); }
}
type Set3 = 'whole' | 'new' | 'old';
export function makeHeroes(sim: Sim, scene: THREE.Scene, kinOf: (p: Person) => Parameters<typeof figureOf>[3], fine: number, night: () => number) {
  const MAX = 32, wide = ROW.width + 2, data = new Float32Array(wide * MAX * 4), table = new THREE.DataTexture(data, wide, MAX, THREE.RGBAFormat, THREE.FloatType), all: Hero[] = [], C = new THREE.Color(), CARD = new THREE.Color(0xfff6df); table.needsUpdate = true;
  const kinds: Record<Set3, ReturnType<typeof makePaint>> = { whole: makePaint(table), new: makePaint(table), old: makePaint(table) }, batches = new Map<string, Batch>(), kindOf = (id: string) => (id === 'head' ? 'face' : id.startsWith('hair') ? 'hair' : 'cloth') as 'face' | 'hair' | 'cloth', shapes = new Map<string, THREE.InstancedBufferGeometry>();
  const shape = (id: ModelId) => { let g = shapes.get(id); if (!g) shapes.set(id, (g = model(id, fine))); return g; };
  /** Old clothes give way to new ones along a line that climbs the body, as if a sheet of paper were drawn up over it. */
  const cutting = (m: THREE.MeshLambertNodeMaterial, which: 'new' | 'old') => {
    const front: N = varyingProperty('vec2', `vFilmFront`), body: N = m.positionNode, row: N = (batchIndirectIndex as N).div(uint(EACH)), bind: N = varyingProperty('vec3', 'vPersonBind'); m.positionNode = (Fn as N)(() => { front.assign((textureLoad(table, ivec2(int(ROW.width), int(row))) as N).xy); return body; })();
    const line: N = bind.y.add(sin3(bind).mul(0.022)), d: N = front.x.sub(line); m.maskNode = which === 'new' ? d.greaterThan(0) : d.lessThan(0); const rim = smoothstep(0.03, 0.004, abs(d)).mul(front.y); m.emissiveNode = (m.emissiveNode ? (m.emissiveNode as N) : vec3(0)).add(vec3(CARD.r, CARD.g, CARD.b).mul(rim).mul(0.75)); m.shadowSide = THREE.DoubleSide; return m;
  };
  const sin3 = (b: N): N => (b.x.mul(23).add(b.z.mul(17)).sin() as N).add(b.x.mul(-41).add(b.z.mul(36)).add(1.3).sin().mul(0.5));
  const batch = (id: string, set: Set3): Batch => { const kind = kindOf(id), k = `${kind} ${set}`; let b = batches.get(k); if (!b) { const m = kinds[set].material(kind) as THREE.MeshLambertNodeMaterial; if (set !== 'whole') cutting(m, set); b = makeBatch(`film ${k}`, MAX, kind === 'cloth' ? 90000 : 30000, m); b.mesh.castShadow = true; b.mesh.layers.enable(1); scene.add(b.mesh); batches.set(k, b); } return b; };
  let mute = false; const wear = (row: number, id: ModelId, set: Set3 = 'whole') => { if (mute && /^(head|hair|glasses|cap|beanie|sunhat|collar)/.test(id)) return; const b = batch(id, set); if (!b.has(id)) b.add(id, shape(id).clone()); b.wear(row, id); };
  /** Hair between two cuts: both are the same net, so every point goes straight from one to the other. */
  const mixed = new Map<number, string>(); const hair = (row: number, a: HairId, b: HairId, k: number): void => {
    const A = shape(`hair.${a}`), B = shape(`hair.${b}`), same = A.getAttribute('position').count === B.getAttribute('position').count; if (!same) { wear(row, `hair.${k < 0.5 ? a : b}`); return; } const id = `hair.mix${row}` as ModelId, g = A.clone(); for (const n of ['position', 'normal', 'bw']) { const p = g.getAttribute(n).array as Float32Array, q = B.getAttribute(n).array as Float32Array; for (let i = 0; i < p.length; i++) p[i] += (q[i] - p[i]) * k; }
    const bt = batch(id, 'whole'); if (!mixed.has(row)) { mixed.set(row, id); bt.add(id, g); handles.set(id, count(bt) - 1); } else { bt.mesh.setGeometryAt(handles.get(id)!, g); g.dispose(); } bt.wear(row, id); };
  const handles = new Map<string, number>(), count = (b: Batch) => (b.mesh as unknown as { _geometryCount: number })._geometryCount;
  const four = (row: number, at: number, a: number, b: number, c: number, d: number) => { const o = (row * wide + at) * 4; data[o] = a; data[o + 1] = b; data[o + 2] = c; data[o + 3] = d; }, colour = (row: number, slot: number, c: THREE.Color, a = 0) => four(row, ROW.slot + slot, c.r, c.g, c.b, a);
  const paintRow = (h: Hero, a: Outfit | Wear, b: Outfit | Wear | null, k: number, prop: number) => { const g = h.fig, f = g.face, D = { top: 0xf0ebe0, top2: 0x3a4250, bottom: 0x3d4654, shoes: 0xf1eee6, accent: 0xc8553d }, get = (n: keyof typeof D) => { C.setHex(a[n] ?? D[n]); return b && b[n] !== undefined ? C.lerp(new THREE.Color(b[n]!), k) : C; }, over = a.pieces.some(x => OVER.includes(x)); colour(h.row, 0, C.setHex(g.skin)); colour(h.row, 1, C.setHex(g.hair)); colour(h.row, 2, get('top'), (k > 0.5 && b ? b : a).pattern ?? 0); colour(h.row, 3, get('top2')); colour(h.row, 4, get('bottom'), (k > 0.5 && b ? b : a).bottomPattern ?? 0); colour(h.row, 5, get('shoes')); colour(h.row, 6, get('accent')); colour(h.row, 7, C.setHex(prop)); four(h.row, ROW.shape, g.belly * (over ? 0.65 : 1), f.nose, f.jaw, g.bust); four(h.row, ROW.faceC, f.eyeSize, f.eyeGap, f.eyeTilt, f.brow); four(h.row, ROW.faceD, f.lines, f.beard, f.lip, f.freckles); four(h.row, ROW.faceE, 0.086 + f.eyeY, 0.0195 + f.mouthY, f.mouthW, f.noseW); };

  /** The game draws the others; these rows it leaves out. */
  const asked = new WeakSet<object>(), take = () => { const c = crowd(); if (!c) return; const mine = new Set(all.map(h => c.actors.get(h.id)?.row)); for (const b of c.batches.values()) { if (asked.has(b)) { (b as Batch & { mine: Set<number | undefined> }).mine = mine; continue; } asked.add(b); const was = b.wear, o = b as Batch & { mine: Set<number | undefined> }; o.mine = mine; b.wear = (row, id) => { if (!o.mine.has(row)) was.call(b, row, id); }; } };
  return {
    all, table, batches, take,
    add(id: PersonId): Hero { let h = all.find(x => x.id === id); if (!h) { all.push((h = new Hero(id, all.length))); const p = sim.person(id); h.grown = growing(p, sim, kinOf(p)); } return h; },
    /** Before the game poses anybody: the bodies that are growing get their size, so that strides and hands fit. */
    grow(t: number): void { const c = crowd(); for (const h of all) { const a = c?.actors.get(h.id); if (!a) continue; if (h.age) { const age = h.age(t), p = sim.person(h.id); p.born = sim.now - age * YEAR; a.fig = h.grown!(age); a.checked = 1e12; } else a.checked = 1e12, h.dressOnce ??= (a.checked = -9, true); } },
    /** After the game has posed them. dt is the time since the last tick. */
    pose(t: number, dt: number, tick: number): void {
      for (const b of batches.values()) b.begin(); const c = crowd(); for (const k of Object.values(kinds)) k.night.value = night();
      for (const h of all) {
        const a = c?.actors.get(h.id); if (!a) continue; h.fig = a.fig; h.x = a.x; h.y = a.y + h.lift; h.z = a.z; h.yaw = a.yaw; h.pose.set(a.pose); const g = h.gaze, s = sin(h.yaw), co = cos(h.yaw), inBody = (w: V3): V3 => { const dx = w[0] - h.x, dz = w[2] - h.z; return [dx * co - dz * s, w[1] - h.y, dx * s + dz * co]; };
        // What the arm cannot reach, the back leans after.
        for (const [n, sh] of [['L', J.armL], ['R', J.armR]] as const) { const w = h.hands[n]; if (!w.to || w.k < 0.001) continue; const l = inBody(w.to()), q = a.solved.joint, d = hypot(l[0] - q[sh * 3], l[1] - q[sh * 3 + 1], l[2] - q[sh * 3 + 2]), over = clamp(d - 0.47 * h.fig.arm, 0, 0.26 * h.fig.arm) / h.fig.arm; h.pose[P.spine] += over * 1.35 * w.k * clamp(l[2] * 4); h.pose[P.hipR] += over * 0.7 * w.k * clamp(l[2] * 4); h.pose[P.head] -= over * 1.5 * w.k * clamp(l[2] * 4); h.pose[P.spine + 1] += (clamp(atan2(l[0], max(0.05, l[2])), -0.9, 0.9) * 0.35 + (n === 'L' ? -1 : 1) * over * 0.5) * w.k; }
        // Eyes first, then the head, then a little of the back.
        const to = g.to?.() ?? null, e = 1 - exp(-dt * 6), q = 1 - exp(-dt * 26); g.k += ((to ? 1 : 0) - g.k) * (1 - exp(-dt * 7)); if (to) { const l = inBody(to), j = h.solved.joint, ey = j[13] + 0.09 * h.fig.head, yaw = clamp(atan2(l[0] - j[12], l[2] - j[14]), -1.9, 1.9), pit = clamp(-atan2(l[1] - ey, hypot(l[0] - j[12], l[2] - j[14])), -1, 1); g.gx += (clamp((yaw - g.hx) * 1.3, -0.95, 0.95) - g.gx) * q; g.gy += (clamp(-(pit - g.hy) * 1.3, -0.9, 0.9) - g.gy) * q; g.hx += (clamp(yaw * 0.82, -1.25, 1.25) - g.hx) * e; g.hy += (clamp(pit * 0.8, -0.7, 0.75) - g.hy) * e; } else { g.gx += (a.gx - g.gx) * q; g.gy += (a.gy - g.gy) * q; }
        if (g.k > 0.001) { h.pose[P.head + 1] = lerp(h.pose[P.head + 1], g.hx * 0.86, g.k); h.pose[P.head] = lerp(h.pose[P.head], g.hy - h.pose[P.spine] * 0.8 - h.pose[P.hipR] * 0.8, g.k); h.pose[P.spine + 1] += g.hx * 0.14 * g.k; }
        for (const f of h.layers) f(h.pose, t, h);
        /* Where the hands would be if nothing drew them: a reach begins there, whatever the layers have done with the arm. */ let free: number[] | null = null; for (const n of ['L', 'R'] as const) { const w = h.hands[n]; if (w.to && w.k > 0.001 && w.k < 0.999 && !free) { solve(h.fig, h.pose, data, h.row * wide * 4, h.solved, [a.sx, a.sz]); free = [...h.solved.joint]; } }
        let reach: { L?: number[]; R?: number[] } | undefined; for (const n of ['L', 'R'] as const) { const w = h.hands[n], j = n === 'L' ? J.handL : J.handR, held = a.reach[n]; if (w.to && w.k > 0.001) { const l = inBody(w.to()), base = free ? free.slice(j * 3, j * 3 + 3) : l; (reach ??= {})[n] = [0, 1, 2].map(i => lerp(base[i], l[i], w.k)); h.pose[n === 'L' ? P.gL : P.gR] = lerp(h.pose[n === 'L' ? P.gL : P.gR], w.grip, w.k); } else if (held && a.hold[n] > 0.02) (reach ??= {})[n] = [a.solved.joint[j * 3], a.solved.joint[j * 3 + 1], a.solved.joint[j * 3 + 2]]; }
        solve(h.fig, h.pose, data, h.row * wide * 4, h.solved, [a.sx, a.sz], reach); four(h.row, ROW.root, h.x, h.y, h.z, h.yaw);
        const F = h.face; Object.assign(F, a.face); const lid = a.blink < 0 ? Math.abs(a.blink + 0.075) / 0.075 : 1; if (h.mouth) F.open = h.mouth(t); for (const f of h.faces) f(F, t, h); four(h.row, ROW.faceA, clamp(F.eyes * lid), g.gx, g.gy, F.lift); four(h.row, ROW.faceB, F.worry, clamp(F.smile, -1, 1), clamp(F.open), F.blush); C.setHex(h.fig.eye); four(h.row, ROW.eye, C.r, C.g, C.b, clamp(F.joy) * 0.75);
        if (h.hidden) continue; mute = h.headless;
        // What they have on now, and what is coming up over it.
        const look: Outfit | Wear | null = h.wears.length ? null : a.look; let now: Outfit | Wear = look ?? h.wears[0].w, next: Wear | null = null, k = 0; for (const w of h.wears) { if (t >= w.at + w.for) now = w.w; else if (t > w.at) { next = w.w; k = (t - w.at) / w.for; } } if (now === h.wears[0]?.w || look) void 0;
        paintRow(h, now, next, smooth(0.35, 0.65, k), a.props.Rc ?? 0xc8553d); let cutA: HairId = h.fig.hairstyle, cutB: HairId | null = null, hk = 0; if (h.hairs.length) { cutA = h.hairs[0].h; for (const q of h.hairs) { if (t >= q.at + q.for) { cutA = q.h; } else if (t > q.at) { cutB = q.h; hk = smooth(0, 1, (t - q.at) / q.for); } } }
        const hat = (w: { pieces: PieceId[] }) => w.pieces.some(x => HAT.includes(x)); wear(h.row, 'head'); if (!h.bare) wear(h.row, 'hands');
        if (look && !h.hairs.length) { for (const m of a.models) if (m !== 'head' && m !== 'hands') wear(h.row, m); four(h.row, ROW.width, -9, 0, 0, 0); continue; }
        if (cutB && !hat(now)) hair(h.row, cutA, cutB, hk); else wear(h.row, `hair.${hat(now) && (cutA === 'fringe' || cutA === 'side') ? 'crop' : cutA}`);
        const A = pieces(now, null, h.fig.age, h.fig.glasses), props = a.models.filter(m => m[1] === '.'); for (const m of props) wear(h.row, m); if (!next) { for (const m of A) wear(h.row, m); four(h.row, ROW.width, -9, 0, 0, 0); continue; }
        const B = pieces(next, null, h.fig.age, h.fig.glasses), same = A.filter(m => B.includes(m)); for (const m of same) wear(h.row, m); for (const m of A) if (!same.includes(m)) wear(h.row, m, 'old'); for (const m of B) if (!same.includes(m)) wear(h.row, m, 'new'); four(h.row, ROW.width, lerp(-0.06, 1.86, k), smooth(0, 0.06, k) * (1 - smooth(0.9, 1, k)), 0, 0);
      }
      for (const b of batches.values()) b.end(); table.needsUpdate = true; void tick;
    },
  };
}
export interface Hero { dressOnce?: boolean; /** Its hands are modelled by flesh.ts. */ bare?: boolean }
export type Heroes = ReturnType<typeof makeHeroes>;
export { P, J, float, hash, mix, step, TAU, noise, max, min };
