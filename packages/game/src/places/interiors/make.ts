import { Rng, toLocal, type Building, type CityPlan, type Interior, type Place, type Solid, toWorld } from '../../core';
import { frontOf } from '../../world/streets/fronts';
import { flankOf } from '../../world/streets/sides';
import { civic } from './civic';
import { Draft } from './draft';
import type { Side, Window } from './extend';
import { bedsFor, home, PAT } from './homes';
import { shop } from './shops';

/** Plaster between the outer wall and the room, deep enough for window reveals. */
export const LINING = 0.12;
export const pitchOf = (plan: CityPlan) => (plan.lang === 'ko' ? 2.7 : 2.3);
const PRIVATE = ['home', 'station', 'school', 'hospital', 'cityhall', 'wild', 'worship'];

/** Windows where the façade shows them: every pitch upstairs, shop glass beside the door on the ground floor. */
function windows(plan: CityPlan, b: Building, p: Place, doorX: number, H: number): Window[] {
  const out: Window[] = [], a = p.area, pitch = pitchOf(plan), add = (side: Side, at: number, w: number, y0: number, y1: number) => { const lo = side === 'n' || side === 's' ? a.x0 : a.z0, hi = side === 'n' || side === 's' ? a.x1 : a.z1; if (at - w / 2 > lo + LINING + 0.05 && at + w / 2 < hi - LINING - 0.05) out.push({ side, at, w, y0, y1: Math.min(y1, H - 0.15), room: '' }); };
  const big = b.w > 25 || b.floorH > 3.5, hw = big ? 1.7 : 0.96, step = big ? 3.4 : pitch, lo = big ? 0.95 : 0.92, hi = big ? Math.min(H - 0.4, b.floors === 1 ? 4.6 : 2.75) : 2.3;
  const f = p.floor === 0 && !b.number ? frontOf(plan, b) : null; if (f?.windows.length) { for (const [x0, x1] of f.windows) add('s', (x0 + x1) / 2, x1 - x0, f.y0, f.y1); for (const [x0, x1] of f.back) add('n', (x0 + x1) / 2, x1 - x0, 0.35, f.y1); return out; }
  if (p.floor === 0 && !PRIVATE.includes(p.kind)) for (const [x0, x1] of [[a.x0 + 0.3, doorX - 0.95], [doorX + 0.95, a.x1 - 0.35]]) { const n = Math.max(1, Math.round((x1 - x0) / 1.7)); if (x1 - x0 > 0.7) for (let i = 0; i < n; i++) { const w = (x1 - x0) / n; add('s', x0 + (i + 0.5) * w, w - 0.08, 0.55, 2.35); } }
  for (let i = -Math.ceil(b.w / step); i <= b.w / step; i++) { const x = i * step; if (p.floor > 0 || (PRIVATE.includes(p.kind) && Math.abs(x - doorX) > hw / 2 + 0.9)) add('s', x, hw, lo, hi); if (p.floor > 0 || PRIVATE.includes(p.kind) || i % 2 === 0) add('n', x, hw, p.kind === 'bath' ? 1.75 : lo, hi); }
  const sides = (s: 1 | -1) => (p.floor > 0 || p.kind === 'home') && b.d > 6 && flankOf(plan, b, s) === 'front', all = big || p.kind === 'worship'; for (let i = -Math.ceil(b.d / step); i <= b.d / step; i++) { if (all ? p.floor === 0 || a.x0 < -b.w / 2 + 0.5 : sides(-1) && a.x0 < -b.w / 2 + 0.5) add('w', i * step, hw, lo, hi); if (all || sides(1)) add('e', i * step, hw, lo, hi); }
  return out;
}

export interface FlightLike { z0: number; z1: number; back: number; mid: number; half: number }
export const flightsOf = (b: Building, a: Place['area']): FlightLike => { const z1 = a.z1 - 1.95, run = Math.min(3.4, z1 - a.z0 - 1.05), mid = (a.x0 + a.x1) / 2; return { z1, z0: z1 - run, back: z1 - run - 1.05, mid, half: b.floorH / 2 }; };

export function makeInterior(plan: CityPlan, p: Place): { interior: Interior; draft: Draft | null } | null {
  const b = p.building ? plan.buildings.get(p.building) : undefined; if (!b) return null; const floorY = b.baseY + p.floor * b.floorH, height = p.kind === 'stairwell' ? b.floorH : b.floorH - 0.12, a = p.area, box = { x0: a.x0 + LINING, x1: a.x1 - LINING, z0: a.z0 + LINING, z1: a.z1 - LINING };
  const d0 = plan.doors.get(p.doors.find(id => plan.doors.get(id)!.b === p.id) ?? p.doors[0]), l = d0 ? toLocal(b, d0.at.x, d0.at.z) : { x: 0, z: a.z1 }, side: Side = d0?.a ? 'w' : 's', door = { side, at: side === 's' ? l.x : l.z }, entry = side === 's' ? { x: l.x, z: box.z1 - 0.35 } : { x: box.x0 + 0.35, z: l.z }, seed = Rng.of(`${plan.seed}/${plan.id}/in/${p.id}`);
  if (p.kind === 'stairwell') {
    const f = flightsOf(b, a), stairs: Interior['stairs'] = []; for (let k = 0; k < b.floors - 1; k++) stairs.push({ x0: a.x0, x1: f.mid - 0.05, z0: f.z0, z1: f.z1, up: '-z', toFloor: k + 1 }, { x0: f.mid + 0.05, x1: a.x1, z0: f.z0, z1: f.z1, up: '+z', toFloor: k + 1 });
    return { draft: null, interior: { place: p.id, floorY, height, rooms: [{ id: 'stairs', kind: 'stairs', name: p.name, ...a }], walls: [{ x0: a.x1 + 0.05, z0: a.z0, x1: a.x1 + 0.05, z1: a.z1, thick: 0.1, openings: [] }, { x0: a.x0, z0: f.back - 0.05, x1: a.x1, z1: f.back - 0.05, thick: 0.1, openings: [] }], stairs, furniture: [], box, entry, seed: b.seed, lamps: Array.from({ length: b.floors }, (_, k) => ({ x: f.mid, z: a.z1 - 0.95, y: (k + 1) * b.floorH - 0.12, kind: 'globe' as const, color: 0xffe2b8, power: 0.8, room: 'stairs' })), windows: [], finish: { stairs: { floor: [plan.lang === 'ko' ? PAT.terrazzo : PAT.checker, plan.lang === 'ko' ? 0xb9b6aa : 0x7a6656], wall: [PAT.plain, 0xebe4d3], dado: [PAT.plain, plan.lang === 'ko' ? 0x9db5a4 : 0xc9a878, 1.1] } } } };
  }
  const d = new Draft(box, plan.lang, seed, height, entry); d.windows = windows(plan, b, p, l.x, height); d.keep.push(side === 's' ? { x0: l.x - (d0?.w ?? 1) / 2 - 0.1, x1: l.x + (d0?.w ?? 1) / 2 + 0.1, z0: box.z1 - 1.05, z1: box.z1 } : { x0: box.x0, x1: box.x0 + 1, z0: l.z - 0.55, z1: l.z + 0.55 });
  if (p.kind === 'home') {
    home(d, b, p, door); const by = (...k: string[]) => [...d.rooms].sort((m, n) => (k.indexOf(m.kind) + 99) % 99 - (k.indexOf(n.kind) + 99) % 99), wet = d.rooms.filter(r => r.kind === 'bathroom' || r.kind === 'wc');
    d.ensure('sleep', d.ko ? ['bedding', 'bed'] : ['bed'], by('bedroom', 'living')); d.ensure('toilet', ['toilet'], wet); d.ensure('cook', ['stove'], by('kitchen', 'living', 'bedroom')); d.ensure('wash', ['basin', 'sink'], [...wet, ...d.rooms]); d.ensure('store', ['fridge', 'nightstand'], by('kitchen', 'living', 'hall')); d.ensure('table', d.ko ? ['soban', 'desk'] : ['bistro', 'desk'], by('living', 'kitchen', 'bedroom')); d.ensure('sit', d.ko ? ['cushion', 'chair'] : ['chair', 'armchair'], by('living', 'bedroom', 'kitchen'));
  } else { if (!shop(d, b, p, door)) civic(d, b, p, door); else for (const w of [undefined, 1.2, 0.95]) d.ensure('counter', ['counter'], d.rooms.filter(r => r.id === 'main'), { off: 0.68, w }); }
  if (p.kind === 'home') bedsFor(d, p);
  // Pictures and mirrors need a wall behind them; the open side of a room has none.
  for (const f of d.furniture.filter(f => f.kind === 'picture' || f.kind === 'mirror')) if (!backed(d, f)) d.drop(f);
  // A window belongs to the room whose outer side holds all of it; one that meets an inner wall is left out.
  const wins = d.windows.flatMap(w => { const r = d.rooms.find(r => { const al = w.side === 'n' || w.side === 's', lo = al ? r.x0 : r.z0, hi = al ? r.x1 : r.z1, edge = w.side === 'n' ? r.z0 - box.z0 : w.side === 's' ? r.z1 - box.z1 : w.side === 'w' ? r.x0 - box.x0 : r.x1 - box.x1; return Math.abs(edge) < 0.02 && w.at - w.w / 2 > lo + 0.02 && w.at + w.w / 2 < hi - 0.02; }); return r ? [{ ...w, room: r.id }] : []; });
  return { draft: d, interior: { place: p.id, floorY, height, rooms: d.rooms, walls: d.walls, stairs: [], furniture: d.furniture, windows: wins, lamps: d.lamps, finish: d.finish, gaps: d.gaps, box, entry, tone: d.tone, seed: seed.int(1, 1e9) } };
}

/** Whether there is an outer wall or a piece of an inner one right behind something that hangs. */
export function backed(it: Pick<Interior, 'walls'> & { box: { x0: number; z0: number; x1: number; z1: number } }, f: { x: number; z: number; yaw: number; d: number }): boolean {
  const x = f.x - Math.sin(f.yaw) * (f.d / 2 + 0.08), z = f.z - Math.cos(f.yaw) * (f.d / 2 + 0.08), b = it.box; if (Math.min(Math.abs(x - b.x0), Math.abs(x - b.x1), Math.abs(z - b.z0), Math.abs(z - b.z1)) < 0.2) return true;
  return it.walls.some(w => { const along = Math.abs(w.x1 - w.x0) > Math.abs(w.z1 - w.z0), u = along ? x : z, lo = along ? Math.min(w.x0, w.x1) : Math.min(w.z0, w.z1), hi = along ? Math.max(w.x0, w.x1) : Math.max(w.z0, w.z1); return Math.abs((along ? z - w.z0 : x - w.x0)) < 0.2 && u > lo - 0.05 && u < hi + 0.05; });
}
/** What stops and carries people inside a place. */
export function solidsOf(plan: CityPlan, p: Place, it: Interior): Solid[] {
  const b = plan.buildings.get(p.building!)!, out: Solid[] = [], y = it.floorY, a = p.area;
  const box = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number) => { if (x1 - x0 < 0.001 || z1 - z0 < 0.001) return; out.push({ shape: 'box', ...toWorld(b, (x0 + x1) / 2, (z0 + z1) / 2), hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, yaw: b.yaw, y0, y1 }); };
  const slab = (x0: number, z0: number, x1: number, z1: number, h0: number, h1 = h0) => out.push({ shape: 'floor', ...toWorld(b, (x0 + x1) / 2, (z0 + z1) / 2), hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, yaw: b.yaw, y0: h0, y1: h1 });
  if (p.kind === 'stairwell') {
    const f = flightsOf(b, a), H = b.floorH, x = a.x1;
    box(a.x0, f.back - 0.1, a.x1, f.back, b.baseY, b.baseY + b.floors * H); box(f.mid - 0.06, f.z0, f.mid + 0.06, f.z1, b.baseY, b.baseY + b.floors * H);
    for (let k = 0; k < b.floors; k++) {
      const h = b.baseY + k * H, door = k ? [...plan.doors.values()].find(d => d.a === p.id && Math.abs(d.at.y - h) < 0.1) : undefined;
      if (door) { const z = toLocal(b, door.at.x, door.at.z).z, w = door.w / 2; box(x, a.z0, x + 0.1, z - w, h, h + H - 0.05); box(x, z + w, x + 0.1, a.z1, h, h + H - 0.05); } else box(x, a.z0, x + 0.1, a.z1, h, h + H - 0.05);
      if (k) slab(a.x0, f.z1, a.x1, a.z1, h); if (k < b.floors - 1) { slab(a.x0, f.z0, f.mid, f.z1, h + H / 2, h); slab(a.x0, f.back, a.x1, f.z0, h + H / 2); slab(f.mid, f.z0, a.x1, f.z1, h + H / 2, h + H); } else if (k) box(a.x0, f.z1 - 0.08, f.mid, f.z1, h, h + 1.1);
      if (k === 0) box(f.mid, f.z1 - 0.1, a.x1, f.z1, h, h + H * 0.8);
    }
    return out;
  }
  if (p.floor > 0) slab(a.x0 - 0.1, a.z0, a.x1, a.z1, y);
  for (const w of it.walls) { const l = Math.hypot(w.x1 - w.x0, w.z1 - w.z0), ux = (w.x1 - w.x0) / l, uz = (w.z1 - w.z0) / l, t = w.thick / 2; let s = 0; for (const o of [...w.openings, { at: l + 5, w: 1, h: 0 }]) { const e = Math.min(l, o.at - o.w / 2), A = [w.x0 + ux * s, w.z0 + uz * s], B = [w.x0 + ux * e, w.z0 + uz * e]; if (e > s) box(Math.min(A[0], B[0]) - (uz ? t : 0), Math.min(A[1], B[1]) - (ux ? t : 0), Math.max(A[0], B[0]) + (uz ? t : 0), Math.max(A[1], B[1]) + (ux ? t : 0), y, y + it.height); s = o.at + o.w / 2; } }
  for (const f of it.furniture) if (f.solid && f.kind !== 'pool') { const r = Draft.rect(f); box(r.x0, r.z0, r.x1, r.z1, y, y + f.h); }
  return out;
}
