import { dist, toWorld, type Building, type CityPlan, type Pose, type Solid, type Vec3 } from '../../core';
import type { Town } from './kit';

export type Spot = Pose & { id: string };
/** What this folder has built into the town, worked out once for each plan; the drawing reads the same numbers. */
export interface Built {
  /** Middle of the playground. */ yard: Pose; swings: Spot[]; slide: Pose; seesaw: Pose; horse: Pose; spinner: Pose; sand: Pose;
  /** Steps up the outside of a low block of flats, and its roof. */ roof: { b: Building; path: Vec3[]; top: number } | null;
  /** A board fence between two houses with one board gone, and the strip behind. */ den: { fence: Pose; w: number; inside: Pose; b: Building } | null;
  /** The machine that gives a ball for a coin. */ balls: Pose; platform: Pose; skim: Pose[];
}
/** The boards by the door are narrower than the ones on the roof: the pavement is for walking on. */
export const SHALLOW = 0.7;
export const ROPE = 1.62, PIVOT = 2.26, SLIDE = { h: 1.45, run: 2.9, back: 1.1 };
const cache = new WeakMap<CityPlan, Built>();
export function built(t: Town): Built {
  const { sim } = t, plan = sim.plan, had = cache.get(plan); if (had) return had; const y = (x: number, z: number) => plan.heightAt(x, z), at = (o: Pose, x: number, z: number, yaw = 0): Pose => { const p = toWorld(o, x, z); return { ...p, y: y(p.x, p.z), yaw: o.yaw + yaw }; };
  const g = t.house.playground && sim.place(t.house.playground).area, yard: Pose = g ? { x: (g.x0 + g.x1) / 2, z: (g.z0 + g.z1) / 2, y: y((g.x0 + g.x1) / 2, (g.z0 + g.z1) / 2), yaw: 0 } : { ...t.door(t.house.kindergarten) };
  const swing = at(yard, -4.6, -3.6), swings = [-0.75, 0.75].map((x, i): Spot => ({ ...at(swing, x, 0), id: `town:swing${i}` }));
  // The lowest flat roof near home with room beside it for stairs.
  const list = [...plan.buildings.values()], home = t.door(t.house.home), clear = (b: Building, side: number) => { for (let z = -b.d / 2; z <= b.d / 2 + 1; z += 0.9) for (const o of [0.5, 1.5, 2.3]) { const p = toWorld(b, side * (b.w / 2 + o), z); if (plan.waterAt(p.x, p.z) || Math.abs(y(p.x, p.z) - b.baseY) > 0.6) return false; for (const q of list) if (q !== b && dist(q, p) < 30) { const s = Math.sin(q.yaw), c = Math.cos(q.yaw), dx = p.x - q.x, dz = p.z - q.z; if (Math.abs(dx * c - dz * s) < q.w / 2 + 0.3 && Math.abs(dx * s + dz * c) < q.d / 2 + 0.3) return false; } } return true; };
  let roof: Built['roof'] = null; for (const b of list.filter(b => b.style.startsWith('ko.') && !['ko.hanok', 'ko.temple', 'ko.hillside'].includes(b.style) && b.number && b.floors >= 2 && b.floors <= 4 && b.w > 9 && dist(b, home) < 260).sort((a, c) => a.floors * 30 + dist(a, home) - c.floors * 30 - dist(c, home))) {
    const side = clear(b, 1) ? 1 : clear(b, -1) ? -1 : 0; if (!side) continue; const x0 = side * (b.w / 2 + 0.62), x1 = side * (b.w / 2 + 1.62), z0 = b.d / 2 - 1.1, z1 = -b.d / 2 + 1.3, top = b.floors * b.floorH, path: Vec3[] = [t.of(b, x0, z0 + 1.6)];
    for (let i = 0; i < b.floors; i++) { const a = i * b.floorH, m = a + b.floorH / 2, c = a + b.floorH; path.push(t.of(b, x0, z0, a), t.of(b, x0, z1, m), t.of(b, x1, z1, m), t.of(b, x1, z0, c), t.of(b, i === b.floors - 1 ? side * (b.w / 2 - 1.2) : x0, z0, c)); } roof = { b, path, top: b.baseY + top }; break;
  }
  // The gap beside the family's own house.
  const hb = plan.buildings.get(sim.place(t.house.home).building!)!; let den: Built['den'] = null; for (const side of [1, -1]) { const q = list.filter(o => o !== hb && dist(o, hb) < 20).map(o => { const s = Math.sin(hb.yaw), c = Math.cos(hb.yaw), dx = o.x - hb.x, dz = o.z - hb.z; return { o, x: (dx * c - dz * s) * side, z: dx * s + dz * c }; }).filter(k => k.x > 0 && Math.abs(k.z) < 6).sort((a, c) => a.x - c.x)[0]; const gap = q ? q.x - q.o.w / 2 - hb.w / 2 : 9; if (gap < 0.9 || gap > 4) continue; const w = toWorld(hb, side * (hb.w / 2 + gap / 2), hb.d / 2 - 1), i = toWorld(hb, side * (hb.w / 2 + gap / 2), -hb.d / 2 - 1.6); if (plan.waterAt(i.x, i.z)) continue; den = { fence: { ...w, y: y(w.x, w.z), yaw: hb.yaw }, w: gap + 0.3, inside: { ...i, y: y(i.x, i.z), yaw: hb.yaw + Math.PI }, b: hb }; break; }
  const shop = t.door(t.house.shop), next = t.door(t.house.next ?? t.house.home), river = plan.edges.filter(e => e.street === 'cheonbyeongil').map(e => { const a = plan.nodes[e.a], b = plan.nodes[e.b]; return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: Math.atan2(b.x - a.x, b.z - a.z), w: e.width / 2 + e.walk }; }).filter(p => dist(p, home) < 160);
  const out: Built = { yard, swings, slide: at(yard, 3.6, -4.6), seesaw: at(yard, -4.4, 3.4, 0.25), horse: at(yard, 0.4, 4.6, 0.5), spinner: at(yard, 5, 3.6), sand: at(yard, 0, -1), roof, den, balls: t.before(shop, 0.4, -1.3), platform: t.before(next, 0.72, 2.9), skim: river.map(p => ({ x: p.x, z: p.z, y: y(p.x, p.z), yaw: p.yaw })) };
  cache.set(plan, out); return out;
}
/** What is solid of it. */
export function solids(t: Town): Solid[] {
  const g = built(t), out: Solid[] = [], box = (o: Pose, x: number, z: number, hx: number, hz: number, h: number, y0 = 0) => { const p = toWorld(o, x, z); out.push({ shape: 'box', ...p, hx, hz, yaw: o.yaw, y0: o.y + y0, y1: o.y + h }); };
  const s = g.swings[0]; for (const x of [-0.95, 2.45]) for (const z of [-0.7, 0.7]) box(s, x, z, 0.06, 0.06, 2); box(g.slide, 0, 0, 0.45, 0.4, 2.2); box(g.slide, 0, 1.7, 0.36, 1.1, 0.9); box(g.seesaw, 0, 0, 0.16, 0.16, 0.5); box(g.horse, 0, 0, 0.16, 0.3, 0.6); box(g.spinner, 0, 0, 0.14, 0.14, 1); box(g.balls, 0, 0, 0.24, 0.2, 1.2); box(g.platform, 0, 0, 1.05, 0.8 * SHALLOW, 0.36);
  if (g.roof) { const { b, top } = g.roof, W = b.w / 2, D = b.d / 2; out.push({ shape: 'floor', x: b.x, z: b.z, hx: W, hz: D, yaw: b.yaw, y0: top, y1: top }); const wall = (x: number, z: number, hx: number, hz: number) => { const p = toWorld(b, x, z); out.push({ shape: 'box', ...p, hx, hz, yaw: b.yaw, y0: top, y1: top + 1.4 }); }; wall(0, D, W, 0.18); wall(0, -D, W, 0.18); wall(W, 0, 0.18, D); wall(-W, 0, 0.18, D); if (b.w > 8) wall(-W * 0.5, -D * 0.4, 1.3, 1.3); if (b.seed % 2) wall(W * 0.45, -D * 0.3, 0.7, 0.7); }
  if (g.den) { const f = g.den.fence; box(f, 0, 0, g.den.w / 2, 0.05, 1.7); } return out;
}
