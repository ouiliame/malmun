import { Rng, toLocal, toWorld, type Interior, type PlaceId, type Pose, type Sim, type Solid, type Vec3 } from '../../core';
import { Draft } from '../../places/interiors/draft';
import { makeDress } from '../../world/streets/dress';
import { PAT } from '../../places/interiors/homes';

/** A point of the kindergarten in its building's own frame: +z is the street door's side. The yard lies behind, at z below -6. */
export interface Spot { x: number; z: number; yaw: number; furniture?: string }
export interface Hide extends Spot { id: string; name: [string, string]; /** Where one stands to look. */ look: { x: number; z: number }; out: boolean }
const at = (x: number, z: number, yaw = 0): Spot => ({ x, z, yaw });
export const FACE = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 };

/** Classroom east, nap room and washroom in the middle, big room west. The same for the walls, the feet and the eye. */
export const PLAN = {
  door: { x: 7.16, z: 5.82 }, wait: at(7.2, 3.9, 0), board: at(8.4, -4.75, FACE.s), circle: { x: 8.4, z: -3.1 }, cubby: { x: 11.6, z: 5.3 },
  blocks: { x: 3.4, z: 3.1 }, kitchen: { x: 2.9, z: -3.9 }, draw: { x: 13.6, z: -2.6 }, tables: [{ x: 10.9, z: 1.35 }, { x: 13.7, z: 1.35 }, { x: 12.3, z: 3.55 }], mats: { x0: -3.5, z0: -5.4 }, gym: { x: -8.6, z: 0 }, dino: { x: -12, z: -4 },
  yard: { x0: -1, x1: 21, z0: -25, z1: -9 }, gate: { x: 19.4, z: -8.4 }, tree: { x: 4.5, z: -21.5 }, sand: { x: 15.6, z: -20.6 }, slide: { x: 10.4, z: -17.4 }, swings: { x: 1.6, z: -14.2 }, house: { x: 18.6, z: -14.4 }, pipe: { x: 9, z: -23 }, log: { x: 14.2, z: -11.6 },
};
/** A child on a cushion of the half circle, looking at the teacher. */
export const ring = (i: number, n: number): Spot => { const a = -1.35 + (2.7 * i) / Math.max(1, n - 1), r = 2.35 + (i % 2) * 0.5, x = PLAN.board.x + Math.sin(a) * r * 1.25, z = PLAN.board.z + 0.35 + Math.cos(a) * r; return at(x, z, Math.atan2(PLAN.board.x - x, PLAN.board.z - z)); };
export const mat = (i: number): Spot => at(PLAN.mats.x0 + (i % 5) * 0.88 + 0.1, PLAN.mats.z0 + Math.floor(i / 5) * 1.75 + 0.75, i % 2 ? 0 : 0);
export const seat = (i: number): Spot => { const t = PLAN.tables[Math.floor(i / 4) % 3], k = i % 4; return at(t.x + (k % 2 ? 0.32 : -0.32), t.z + (k < 2 ? -0.62 : 0.62), k < 2 ? 0 : Math.PI); };
export const HIDES: Hide[] = [
  { id: 'tree', name: ['나무 뒤', 'behind the tree'], x: 4.5, z: -22.6, yaw: 0, look: { x: 5.9, z: -22.4 }, out: true }, { id: 'pipe', name: ['동그란 굴 안', 'in the pipe'], x: 9, z: -23, yaw: Math.PI / 2, look: { x: 10.6, z: -23 }, out: true }, { id: 'slide', name: ['코끼리 뒤', 'behind the elephant'], x: 11.3, z: -18.3, yaw: 0, look: { x: 12.6, z: -18.9 }, out: true }, { id: 'house', name: ['장난감 집 안', 'in the playhouse'], x: 18.6, z: -14.4, yaw: 0, look: { x: 18.6, z: -12.7 }, out: true },
  { id: 'log', name: ['통나무 뒤', 'behind the logs'], x: 14.2, z: -12.5, yaw: 0, look: { x: 12.6, z: -12.6 }, out: true }, { id: 'hedge', name: ['덤불 뒤', 'behind the bush'], x: 0.3, z: -18.4, yaw: 1.2, look: { x: 1.8, z: -18 }, out: true }, { id: 'sand', name: ['모래밭 상자 뒤', 'behind the sand box'], x: 17.5, z: -22, yaw: 0, look: { x: 15.9, z: -22.6 }, out: true }, { id: 'bench', name: ['의자 밑', 'under the bench'], x: 6.4, z: -10.6, yaw: 0, look: { x: 6.4, z: -12 }, out: true },
  { id: 'tent', name: ['천막 안', 'in the tent'], x: 14.6, z: -4.6, yaw: 0, look: { x: 13.2, z: -3.9 }, out: false }, { id: 'stove', name: ['부엌 놀이 뒤', 'behind the toy kitchen'], x: 1.6, z: -5.2, yaw: 0, look: { x: 2, z: -3.7 }, out: false }, { id: 'quilt', name: ['이불 속', 'under a quilt'], x: -3.4, z: -4.65, yaw: 0, look: { x: -2.4, z: -3.8 }, out: false }, { id: 'mats', name: ['매트 뒤', 'behind the mats'], x: -12.5, z: 4.9, yaw: 2, look: { x: -11.2, z: 3.9 }, out: false }, { id: 'box', name: ['종이 상자 안', 'in the cardboard box'], x: -5, z: 4.8, yaw: Math.PI, look: { x: -5.8, z: 3.5 }, out: false }, { id: 'coats', name: ['겉옷 사이', 'among the coats'], x: 14.9, z: 5.2, yaw: Math.PI, look: { x: 14.6, z: 4 }, out: false },
];

/** The rooms as this class has them, in place of the plain hall the town would build. */
function furnish(sim: Sim, it: Interior): Draft {
  const box = it.box ?? { x0: -13.1, x1: 15.8, z0: -5.8, z1: 5.8 }, d = new Draft(box, sim.plan.lang, Rng.of('acorn'), it.height, it.entry ?? { x: 7.16, z: 5.4 }), W = PAT, fin = (floor: number, tone: number, wall: number, dado?: number): NonNullable<Interior['finish']>[string] => ({ floor: [floor, tone], wall: [W.plain, wall], ...(dado ? { dado: [W.plain, dado, 0.85] as [number, number, number] } : {}) });
  d.windows = (it.windows ?? []).map(w => ({ ...w, room: '' })); d.keep.push({ x0: 6.3, x1: 8, z0: box.z1 - 1.2, z1: box.z1 });
  const main = d.room('main', 'playroom', ['도토리반', 'Acorn class', 'classe'], { ...box, x0: 1.05 }, fin(W.planks, 0xd9b27c, 0xf6ecd2, 0xa9c39a)), nap = d.room('nap', 'bedroom', ['낮잠방', 'nap room', 'sieste'], { x0: -3.95, x1: 0.95, z0: box.z0, z1: 1.35 }, fin(W.jangpan, 0xc99a68, 0xc8d6da, 0x86a5b3)), wet = d.room('wet', 'bathroom', ['화장실', 'washroom', 'toilettes'], { x0: -3.95, x1: 0.95, z0: 1.45, z1: box.z1 }, fin(W.tile, 0xe8e2d0, 0xf4f0e4, 0x7fb0ab)), gym = d.room('gym', 'playroom', ['큰 방', 'big room', 'grande salle'], { ...box, x1: -4.05 }, fin(W.planks, 0xe0be8c, 0xf3e3c3, 0xd98e5f));
  d.wall(1, box.z0, 1, box.z1, [{ at: 0.65 - box.z0, w: 1.2, h: 2.1 }, { at: 3.6 - box.z0, w: 0.95, h: 2.1 }]); d.wall(-4, box.z0, -4, box.z1, [{ at: 0.65 - box.z0, w: 1.3, h: 2.1 }]); d.wall(-4, 1.4, 1, 1.4);
  d.put(main, 'rug', PLAN.circle.x, PLAN.circle.z + 0.3, 0, { w: 5.6, d: 3.6, look: 7 }); d.put(main, 'rug', PLAN.blocks.x, PLAN.blocks.z, 0, { w: 3, d: 2.6, look: 3 });
  for (const t of PLAN.tables) { d.put(main, 'low_table', t.x, t.z, 0, { w: 1.3, d: 0.7, h: 0.31 }); for (let k = 0; k < 4; k++) d.put(main, 'cushion', t.x + (k % 2 ? 0.32 : -0.32), t.z + (k < 2 ? -0.62 : 0.62), k < 2 ? 0 : Math.PI, { w: 0.42, d: 0.42 }); }
  d.on(main, 'n', 'toy_box', 0.2); d.on(main, 'n', 'bookshelf', 0.86, { h: 0.95 }); d.on(main, 'e', 'bookshelf', 0.42, { h: 0.95 }); d.on(main, 's', 'shoe_shelf', 0.42); d.on(main, 's', 'coat_rack', 0.93); d.on(main, 's', 'toy_box', 0.03); d.on(main, 'w', 'plant', 0.62);
  for (let i = 0; i < 12; i++) { const m = mat(i); d.put(nap, 'bedding', m.x, m.z, Math.PI, { w: 0.68, d: 1.45, look: i }); }
  for (const t of [0.05, 0.38]) d.on(wet, 's', 'toilet', t, { w: 0.34, d: 0.5, h: 0.6 }); for (const t of [0.25, 0.75]) d.on(wet, 'w', 'basin', t, { h: 0.62 }); d.on(wet, 'e', 'mirror', 0.95);
  d.on(gym, 'n', 'toy_box', 0.12); d.on(gym, 'n', 'toy_box', 0.32); d.on(gym, 'w', 'bench', 0.35, { h: 0.28 }); d.on(gym, 'n', 'plant', 1);
  for (const r of d.rooms) d.light(r, r.id === 'wet' ? 'panel' : 'globe', 0xffe9c4, 1, 5); return d;
}

/** The kindergarten as ground to stand on: spots in the world, ways between them, the yard and what is solid in it. */
export class Rooms {
  readonly draft: Draft; readonly id: PlaceId; readonly y: number; readonly b;
  constructor(private sim: Sim) {
    this.id = sim.service('house').kindergarten; this.b = sim.plan.buildings.get(sim.place(this.id).building!)!; const S = sim.service('interiors'), it = S.of(this.id)!; this.y = it.floorY; this.draft = furnish(sim, it); const d = this.draft;
    const wins = d.windows.flatMap(w => { const r = d.rooms.find(r => { const al = w.side === 'n' || w.side === 's', lo = al ? r.x0 : r.z0, hi = al ? r.x1 : r.z1, edge = w.side === 'n' ? r.z0 - d.box.z0 : w.side === 's' ? r.z1 - d.box.z1 : w.side === 'w' ? r.x0 - d.box.x0 : r.x1 - d.box.x1; return Math.abs(edge) < 0.02 && w.at - w.w / 2 > lo + 0.02 && w.at + w.w / 2 < hi - 0.02; }); return r ? [{ ...w, room: r.id }] : []; });
    Object.assign(it, { rooms: d.rooms, walls: d.walls, furniture: d.furniture, lamps: d.lamps, finish: d.finish, gaps: [], windows: wins });
    const old = S.path?.bind(S); if (old) S.path = (id, a, b) => (id === this.id ? this.path(a, b) : old(id, a, b));
    sim.service('ground').set('kg.yard', this.solids());
    // The bare shrubs the town would have planted here were dug up when the yard was made.
    const l = makeDress(sim.plan).props; for (let i = l.length - 1; i >= 0; i--) { const q = this.local(l[i]), y = PLAN.yard; if (q.x > y.x0 - 0.6 && q.x < y.x1 + 0.6 && q.z > y.z0 - 0.6 && q.z < y.z1 + 0.6) l.splice(i, 1); }
  }
  pose(s: Spot): Pose { return { ...toWorld(this.b, s.x, s.z), y: this.height(s), yaw: this.b.yaw + s.yaw }; }
  local(p: { x: number; z: number }): { x: number; z: number } { return toLocal(this.b, p.x, p.z); }
  inside(s: { x: number; z: number }): boolean { const b = this.draft.box; return s.x > b.x0 - 0.2 && s.x < b.x1 + 0.2 && s.z > b.z0 - 0.2 && s.z < b.z1 + 0.35; }
  /** Behind the house, within the fence. */
  yard(p: { x: number; z: number }): boolean { const s = this.local(p), y = PLAN.yard; return s.x > y.x0 - 1 && s.x < y.x1 + 1 && s.z > y.z0 - 1 && s.z < y.z1 + 1; }
  height(s: { x: number; z: number }): number { if (this.inside(s)) return this.y; const w = toWorld(this.b, s.x, s.z); return this.sim.plan.heightAt(w.x, w.z); }
  /** On foot from anywhere here to anywhere here, in the building's frame: out by the door and round the east side for the yard. */
  way(a: { x: number; z: number }, b: { x: number; z: number }): { x: number; z: number }[] {
    const ia = this.inside(a), ib = this.inside(b), D = PLAN.door, din = { x: D.x, z: D.z - 0.6 }, dout = { x: D.x, z: D.z + 1.5 }, back = (s: { z: number }) => s.z < -8, /* Whoever is already at the side of the house does not go round by the front again. */ side = (s: { x: number; z: number }) => s.x > 16.8 && s.z < 7.4, east = side(a) && !back(a) ? [{ x: 19.4, z: -8.4 }] : back(a) && side(b) && !back(b) && !this.inside(b) ? [{ x: 19.4, z: -8.4 }] : [{ x: 18.6, z: 7.2 }, { x: 19.4, z: -8.4 }], in_ = (p: { x: number; z: number }, q: { x: number; z: number }) => this.draft.path(p, q)?.slice(1) ?? [q];
    if (ia && ib) return in_(a, b); const out: { x: number; z: number }[] = []; let from = a; if (ia) { out.push(...in_(a, din), dout); from = dout; } const goal = ib ? dout : b; if (back(from) !== back(goal)) out.push(...(back(goal) ? east : [...east].reverse())); out.push(goal); if (ib) out.push(din, ...in_(din, b)); return out;
  }
  private path(a: Vec3, b: Vec3): Vec3[] { const l = this.draft.path(this.local(a), this.local(b)); return (l ?? [this.local(b)]).map(q => ({ ...toWorld(this.b, q.x, q.z), y: this.y })); }
  private solids(): Solid[] {
    const g = this.sim.plan, box = (x: number, z: number, w: number, d: number, h: number, yaw = 0, y0 = 0): Solid => { const p = toWorld(this.b, x, z), y = g.heightAt(p.x, p.z); return { shape: 'box', ...p, hx: w / 2, hz: d / 2, yaw: this.b.yaw + yaw, y0: y + y0, y1: y + h }; }, P = PLAN, Y = P.yard;
    return [box(P.tree.x, P.tree.z, 0.7, 0.7, 4), box(P.slide.x, P.slide.z, 1.15, 1.2, 1.5), box(P.slide.x, P.slide.z + 1.9, 0.6, 2.6, 0.5), box(P.pipe.x, P.pipe.z - 0.62, 2.2, 0.12, 1.1), box(P.pipe.x, P.pipe.z + 0.62, 2.2, 0.12, 1.1), box(P.house.x - 0.95, P.house.z, 0.1, 1.7, 1.5), box(P.house.x + 0.95, P.house.z, 0.1, 1.7, 1.5), box(P.house.x, P.house.z - 0.85, 1.9, 0.1, 1.5), box(P.swings.x - 0.95, P.swings.z, 0.14, 1.4, 1), box(P.swings.x + 2.45, P.swings.z, 0.14, 1.4, 1), box(P.log.x, P.log.z, 2.2, 0.5, 0.75), box(1.1, -18.4, 0.9, 1.8, 0.95), box(6.4, -10.2, 1.6, 0.4, 0.45), box(16.6, -21.9, 0.6, 1, 0.7),
      box((Y.x0 + Y.x1) / 2, Y.z0, Y.x1 - Y.x0, 0.15, 0.95), box(Y.x0, (Y.z0 + Y.z1) / 2, 0.15, Y.z1 - Y.z0, 0.95), box(Y.x1, (Y.z0 + Y.z1) / 2, 0.15, Y.z1 - Y.z0, 0.95), box((Y.x0 + 17.6) / 2, Y.z1, 17.6 - Y.x0, 0.15, 0.95)];
  }
}
