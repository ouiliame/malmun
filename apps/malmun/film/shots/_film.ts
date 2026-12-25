import * as THREE from 'three/webgpu';
import { rooms } from '../../src/kid/look/view';
import { lay } from './_table';
import { basis, bun, cos, daylight, PERSIMMON, sin, type Lens, type Performer, type Setting, type Stage, type Thing, type V3, type Wear } from '../rig';

/** What every shot of the film agrees on. FILM.md is the law; this is its arithmetic. */
/** 100 to the minute: a beat is 36 frames, a bar 144. */ export const BEAT = 0.6, BAR = 2.4, beats = (n: number) => n * BEAT;
/** Bread, and the girl. Nothing and nobody else is this colour. */ export const RED = PERSIMMON;

// ---------- the girl ----------
/** Her clothes by age. One thing on her is always persimmon. Her hair is always loose, so that it can grow in front of the lens. */
export const WEARS: Record<'night' | 'five' | 'eight' | 'eleven' | 'fifteen' | 'grown' | 'home', Wear> = {
  night: { pieces: ['pyjama'], top: 0xf0e3c4, bottom: 0xf0e3c4, shoes: 0xe9b48f, accent: RED },
  five: { pieces: ['knit', 'jeans', 'sneakers'], top: RED, bottom: 0x4a6584, shoes: 0xf2b53c, accent: 0xf2b53c },
  eight: { pieces: ['tee', 'shorts', 'sneakers', 'backpack'], top: RED, bottom: 0xf0ebe0, shoes: 0xf1eee6, accent: 0x2b5f8f },
  eleven: { pieces: ['hoodie', 'jeans', 'sneakers', 'backpack'], top: 0x3f7f8c, bottom: 0x35495f, shoes: RED, accent: RED },
  fifteen: { pieces: ['shirt', 'skirt', 'tights', 'puffer', 'sneakers', 'scarf'], top: 0xf6f3ec, top2: 0x23303a, bottom: 0x2c3038, shoes: 0xf1eee6, accent: RED },
  grown: { pieces: ['knit', 'coat', 'trousers', 'leather'], top: RED, top2: 0xb99a72, bottom: 0x3a4250, shoes: 0x5a4030, accent: RED },
  home: { pieces: ['knit', 'jeans', 'socks'], top: RED, bottom: 0x3a4250, shoes: 0xeee9dd, accent: RED },
};
/** How old she is before the first word: as old as the small one who sits in her place at the end (14 to 16). From the first word on she is five. */ export const TINY = 3.2;
export const HER = { name: '하루', sex: 'f' as const };
/** The family's house on the morning it all begins. */
export const MORNING: Setting = { ...HER, month: 3, weekday: 1, hour: 7.8, sky: 'clear', before: 1.5 };
/** Every indoor shot of the house has this sun: low, from the right, honey. */ export const HOUSE_SUN = 16.4;

// ---------- the round table ----------
export type Seat = 'player' | 'mother' | 'father' | 'grandmother' | 'sibling';
interface Home { st: { table: unknown }; table(): { x: number; y: number; z: number }; seat(w: Seat): { x: number; y: number; z: number; yaw: number }; house: string }
/** Brings the table out and lays it. `at(angle, r, up)`: round the table from the child's place (mother -1.2, brother -2.3, father 2.45, grandmother 1.2), metres from its middle, up from the floor; its top is 0.281. `K(forward, right, up)`: from the child's own cushion. */
export function table(s: Stage, o: { food?: boolean; bun?: V3 | null; aside?: Parameters<typeof lay>[6] } = {}) {
  const h = (s.sim.service('kidhome' as never) as { home: Home }).home, D = (id: string, kind: string, color: number) => ({ id, text: id, en: id, left: 1, kind, color }), T = { meal: 'breakfast', dishes: [] as ReturnType<typeof D>[], milk: 0.6, spilt: 0 }; s.each(() => { h.st.table = T; }); h.st.table = T;
  const c = h.table(), p = h.seat('player'), a0 = Math.atan2(p.x - c.x, p.z - c.z), f: [number, number] = [(c.x - p.x) / 0.8, (c.z - p.z) / 0.8], r: [number, number] = [-f[1], f[0]], at = (a: number, d: number, up = 0): V3 => [c.x + sin(a0 + a) * d, c.y + up, c.z + cos(a0 + a) * d], K = (fw: number, rt: number, up: number): V3 => [p.x + f[0] * fw + r[0] * rt, p.y + up, p.z + f[1] * fw + r[1] * rt];
  const put = (who: Performer, seat: Seat) => { const q = h.seat(seat); return who.put({ x: q.x, y: q.y, z: q.z, yaw: q.yaw, place: h.house as never }).does('sit'); };
  /* Sun through the window behind the child's right shoulder: between her and her grandmother, over the wood, on to her brother. */ const day = daylight(s, h.house as never, { aside: -1.69, up: 0.656, at: [c.x, c.y + 0.35, c.z], cool: 0xe4ddd2, panes: [{ at: -5.5, half: 0.66, y0: 0.97, y1: 2.25 }, { at: -2.7, half: 0.43, y0: 0.97, y1: 2.25 }, { at: 0, half: 0.43, y0: 0.97, y1: 2.25 }] });
  day.sun.value = 2; day.shade.value = 0.76; /* What the sunlit wood gives back to the faces over it. */ const bounce = { value: 1 }; s.lamp([c.x, c.y + 0.42, c.z], 0xffc58c, () => 0.085 * day.sun.value * bounce.value, 1.7); tidy(s, h.house, c); const jolts: { t: number; from: V3; k: number }[] = []; if (o.food !== false) lay(s, at, c.y + 0.281, a0, SEATS, jolts, o.aside); clear(s, c, o.food !== false, jolts); const loaf: Thing | null = o.bun === null ? null : bun(s, 0.085); loaf?.at(o.bun ?? K(0.98, 0, 0.281), 0.4); return { c, at, K, put, day, bounce, /** Something heavy lands on the table at t: whatever stands on it hops, the nearest first and highest. */ jolt: (t: number, from: V3, k = 1) => { jolts.push({ t, from, k }); }, bun: loaf, top: c.y + 0.281, seat: (w: Seat) => h.seat(w), yaw: a0 };
}
/** How high a thing at `p` is off the table, and how far it leans, some time after a blow: one hop, a smaller one, a rattle. */
export function hop(j: { t: number; from: V3; k: number }[], p: V3, t: number): { up: number; tip: number; roll: number } { let up = 0, tip = 0, roll = 0; for (const { t: t0, from, k } of j) { const d = Math.hypot(p[0] - from[0], p[2] - from[2]), q = t - t0 - d * 0.09; if (q <= 0) continue; const h = (0.021 * k) / (1 + d * 3), T1 = 2 * Math.sqrt((2 * h) / 9.8) * 1.25, T2 = T1 * 0.5, u = q < T1 ? 4 * h * (q / T1) * (1 - q / T1) : q < T1 + T2 ? h * ((q - T1) / T2) * (1 - (q - T1) / T2) : 0, w = Math.min(1, q / 0.03) * Math.exp(-q * 7) * 0.16 * k / (1 + d * 3), a = p[0] * 91 + p[2] * 57; up += u; tip += w * Math.sin(q * 44 + a); roll += w * Math.cos(q * 39 + a * 1.7); } return { up, tip, roll }; }
/** Where everybody sits round the table, from the child's own place. */ const SEATS = { player: 0, grandmother: 1.2, father: 2.45, sibling: -2.3, mother: -1.2 };
/** The game's own bowls make room for the meal of `_table.ts`; its cup and its carton stay, and hop like the rest. */
function clear(s: Stage, c: { x: number; y: number; z: number }, laid: boolean, jolts: { t: number; from: V3; k: number }[]) {
  const u = (s.sim.service('kidhome' as never) as { home: Home & { cupAt(): { x: number; z: number } } }).home.cupAt(), cup = [[u.x, u.z], [u.x - (u.x - c.x) * 0.35, u.z - (u.z - c.z) * 0.35]]; s.v.frame(() => { const fam = s.v.scene.children.find(g => g.name === 'family'); if (!fam) return; for (const g of fam.children) { const p = g.position; if (p.y < c.y + 0.25 || Math.hypot(p.x - c.x, p.z - c.z) > 0.49) continue; if (laid && !cup.some(q => Math.hypot(p.x - q[0], p.z - q[1]) < 0.02)) { p.y = -9; continue; } const q = hop(jolts, [p.x, p.y, p.z], s.t); p.y += q.up; g.rotation.x = q.tip; g.rotation.z = q.roll; } }, 44);
}
/** Rule 3: nothing but bread and the girl is persimmon. The cushion on the sofa, the one the mother sits on and the back of the shelf are dyed. */
function tidy(s: Stage, house: string, c: { x: number; y: number; z: number }) {
  const dye = (g: THREE.BufferGeometry, hex: number, on: (x: number, y: number, z: number) => boolean, red = 1.6) => { const p = g.attributes.position, a = g.attributes.color, q = new THREE.Color(hex), top = 0.3 * q.r + 0.59 * q.g + 0.11 * q.b; let n = 0; if (!a) return 0; for (let i = 0; i < a.count; i++) { const r = a.getX(i), e = a.getY(i), b = a.getZ(i); if (r < 0.25 || r < red * e || r < 2.6 * b || !on(p.getX(i), p.getY(i), p.getZ(i))) continue; const k = (0.3 * r + 0.59 * e + 0.11 * b) / top; a.setXYZ(i, q.r * k, q.g * k, q.b * k); n++; } a.needsUpdate = true; return n; };
  let done = false; s.each(() => { if (done) return; const body = rooms()?.live.get(house as never)?.body, fam = s.v.scene.children.find(g => g.name === 'family'); if (!body || !fam || fam.children.length < 6) return; done = true; const I = s.sim.service('interiors').of(house as never)!, sofa = I.furniture.find(f => f.kind === 'sofa')!; dye(body.geometry, 0x6f9992, (x, y, z) => Math.abs(x - sofa.x) < 0.7 && Math.abs(z - sofa.z) < 1.05 && y > 0.36);
    for (const g of fam.children) if (g.position.y < c.y + 0.02 && Math.hypot(g.position.x - c.x, g.position.z - c.z) > 0.4) g.traverse(m => { const q = (m as THREE.Mesh).geometry; if (q) dye(q, 0x4d8d86, () => true, 3); }); });
}
/** Takes down what hangs on the wall behind the mother, so that a sentence has it to itself. */
export function bareWall(s: Stage) { let done = false; const h = (s.sim.service('kidhome' as never) as { home: Home }).home; s.each(() => { if (done) return; const l = rooms()?.live.get(h.house as never); if (!l?.body) return; done = true; l.group.traverse(m => { const g = (m as THREE.Mesh).geometry, p = g?.attributes.position; if (!p) return; let n = 0; m.updateMatrix(); const v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p as THREE.BufferAttribute, i); if (m !== l.body) v.applyMatrix4(m.matrix); if (v.z > 0.284 && v.z < 0.42 && v.y > 1.15 && v.y < 2.36 && v.x > -1.42 && v.x < 1.4) { p.setXYZ(i, 0, -9, 0); n++; } } if (n) p.needsUpdate = true; }); }); }
/** A point of the world that lies at x, y (-1..1) of this lens's picture, `far` metres off. */
export function spot(l: Lens, x: number, y: number, far: number): V3 { const { eye, q } = basis(l), h = (20.25 / 2 / (l.mm ?? 35)) * far, v = new THREE.Vector3((x * h * 16) / 9, y * h, -far).applyQuaternion(q).add(eye); return [v.x, v.y, v.z]; }
export type Table = ReturnType<typeof table>;
/** What the others wear on the first morning. The dots on the mother's blouse are the blue of the bowls. */
export const MORNINGS: Record<'mother' | 'father' | 'grandmother', Wear> = {
  mother: { pieces: ['blouse', 'trousers', 'socks'], top: 0xc9b7a2, top2: 0x35505a, bottom: 0x2c3040, shoes: 0xeee9dd, accent: 0x4f7f8c, pattern: 4 },
  /* The green jacket is how we know him: at the table, behind the newspaper, by the sea. */ father: { pieces: ['shirt', 'jacket', 'trousers', 'socks'], top: 0xf3eee0, top2: 0x5f7058, bottom: 0x8c8172, shoes: 0xeee9dd },
  /* A knit vest and flowered trousers: the woman whom she meets on the street at eleven (11). */ grandmother: { pieces: ['blouse', 'vest', 'wide', 'socks'], top: 0xe9dfe8, top2: 0x7d6a92, bottom: 0x5c5368, bottomPattern: 5, shoes: 0xe9e2d2 },
};
/** Her father's hair from the moment in 11 when she is grown: at the sea (12e) and at the last table (14, 16) it is as white as it went there. */ export const DADS_WHITE = 0xc4bfb8;
/** Nobody puts on glasses between two shots: the game gives them to some people at some ages. */ export function noGlasses(p: Performer): Performer { const g = p.h.grown!; p.h.grown = a => ({ ...g(a), glasses: false }); return p; }
/** Everybody at the table as on the first morning. */
export function family(s: Stage, T: Table) { const at = (k: 'mother' | 'father' | 'grandmother') => T.put(s.who(k), k).wears(MORNINGS[k]); return { me: T.put(s.me, 'player').ages(() => TINY).wears(WEARS.five).hair('bob'), mum: at('mother').hair('bob'), dad: noGlasses(at('father')).hair('side'), gran: at('grandmother').hair('perm'), bro: T.put(s.who('sibling'), 'sibling').ages(() => 5.6) }; }
/** The lens of the point (shot 03), which comes back to the millimetre in shot 15: over the child's left shoulder, the bun in the middle. */
/** Where the mother's sentence can be read from: the place a child comes to when it reaches for the bread in her hand. */
export const READ_LENS = (T: Table): Lens => ({ eye: T.at(0.1, 0.72, 0.8), aim: T.at(-1.62, 0.8, 0.8), mm: 22.7 });
export const MUM = ['빵 먹고 싶어?', '자, 여기 빵.'] as const;
export const POINT_LENS = (T: Table): Lens => ({ eye: T.K(-0.52, -0.62, 0.8), aim: T.K(0.8, 0.03, 0.4), mm: 22.5, f: 2 });

// ---------- shadows of words ----------
/** The shadow a word throws on a flat thing indoors, where the game's light is baked. `round` = [x, z, radius] keeps it on a table top. */
export function shadeOn(s: Stage, meshes: () => THREE.Mesh[], y: number, sun: V3, o: { k?: number; color?: number } = {}): void {
  const m = new THREE.MeshBasicNodeMaterial({ color: o.color ?? 0x3a1c12, transparent: true, opacity: o.k ?? 0.35, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), made = new Map<THREE.Mesh, THREE.Mesh>(), P = new THREE.Matrix4();
  s.after(() => { for (const a of meshes()) { let c = made.get(a); if (!c) { c = new THREE.Mesh(a.geometry, m); c.matrixAutoUpdate = false; c.frustumCulled = false; c.name = 'people shade'; s.v.scene.add(c); made.set(a, c); } let on = a.visible; for (let p = a.parent; p; p = p.parent) on &&= p.visible; c.visible = on; if (!on) continue; const kx = sun[0] / sun[1], kz = sun[2] / sun[1]; a.updateWorldMatrix(true, false); P.set(1, -kx, 0, kx * y, 0, 0.0004, 0, y + 0.0015, 0, -kz, 1, kz * y, 0, 0, 0, 1); c.matrix.multiplyMatrices(P, a.matrixWorld); c.matrixWorldNeedsUpdate = true; } });
}
