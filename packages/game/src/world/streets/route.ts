import { dist, toLocal, toSegment, type Building, type CityPlan, type DoorId, type PlaceId, type Route, type Vec2, type Vec3 } from '../../core';
const CELL = 32, grids = new WeakMap<CityPlan, Map<string, Building[]>>();
const near = (plan: CityPlan, x: number, z: number): Building[] => { let g = grids.get(plan); if (!g) { grids.set(plan, (g = new Map())); for (const b of plan.buildings.values()) { const r = Math.hypot(b.w, b.d) / 2; for (let i = Math.floor((b.x - r) / CELL); i <= Math.floor((b.x + r) / CELL); i++) for (let j = Math.floor((b.z - r) / CELL); j <= Math.floor((b.z + r) / CELL); j++) { const k = `${i},${j}`, l = g.get(k); if (l) l.push(b); else g.set(k, [b]); } } } return g.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []; };
/** The house whose walls hold this point. */
export const houseAt = (plan: CityPlan, x: number, z: number, m = 0): Building | null => near(plan, x, z).find(b => { const l = toLocal(b, x, z); return Math.abs(l.x) < b.w / 2 + m && Math.abs(l.z) < b.d / 2 + m; }) ?? null;
/** Whether a straight walk from one point to another would go through a house. */
export function throughHouse(plan: CityPlan, p: Vec2, q: Vec2, m = -0.05): boolean { const n = Math.max(1, Math.ceil(dist(p, q) / 0.6)); for (let i = 0; i <= n; i++) if (houseAt(plan, p.x + ((q.x - p.x) * i) / n, p.z + ((q.z - p.z) * i) / n, m)) return true; return false; }
/** A* over the street graph. From inside a building it leaves through that building's street door, and enters the same way. */
export function route(plan: CityPlan, from: Vec3, to: PlaceId | Vec3, by: 'foot' | 'car' | 'bicycle'): Route | null {
  const doors: DoorId[] = [], tail: Vec3[] = []; let end: Vec3;
  if (typeof to === 'string') {
    let p = plan.places.get(to); if (!p) return null; let d = plan.doors.get(p.doors[0]);
    if (d?.a) { tail.unshift(d.at); doors.unshift(d.id); p = plan.places.get(d.a)!; d = plan.doors.get(p.doors[0]); }
    if (d) { doors.unshift(d.id); tail.unshift(d.at); end = { x: d.at.x + Math.sin(d.at.yaw) * 1.2, y: d.at.y, z: d.at.z + Math.cos(d.at.yaw) * 1.2 }; } else end = { x: (p.area.x0 + p.area.x1) / 2, y: 0, z: (p.area.z0 + p.area.z1) / 2 };
  } else end = to;
  // Whoever is indoors comes out by the front door first.
  const head: Vec3[] = []; let start = from; { const b = by === 'foot' ? houseAt(plan, from.x, from.z) : null, d = b && plan.doors.get(b.doors.find(id => plan.doors.get(id)!.a === null)!); if (d) { head.push(d.at); start = { x: d.at.x + Math.sin(d.at.yaw) * 1.2, y: d.at.y, z: d.at.z + Math.cos(d.at.yaw) * 1.2 }; } }
  // The nearest street that can be reached without walking through a house.
  const attach = (q: Vec3) => { const all: { d: number; e: number; x: number; z: number }[] = []; let least = 1e9; for (const e of plan.edges) { if (by === 'car' && (e.kind === 'steps' || e.kind === 'path')) continue; const s = toSegment(q, plan.nodes[e.a], plan.nodes[e.b]); if (s.d > least + 40) continue; least = Math.min(least, s.d); all.push({ d: s.d, e: e.id, x: s.x, z: s.z }); } all.sort((a, b) => a.d - b.d); for (const c of all) { if (c.d > least + 40) break; if (!throughHouse(plan, q, c)) return c; }
    // Shut in behind a row of houses, as the playground is: the way out is a gap between two of them, wherever along a street that may be.
    let gap: (typeof all)[number] | null = null; for (const c of all) { if (c.d > least + 40) break; const e = plan.edges[c.e], a = plan.nodes[e.a], b = plan.nodes[e.b], n = Math.ceil(dist(a, b) / 2); for (let i = 0; i <= n; i++) { const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n, d = Math.hypot(x - q.x, z - q.z); if (d < (gap?.d ?? 90) && !throughHouse(plan, q, { x, z }, 0.45)) gap = { d, e: c.e, x, z }; } } if (gap) return gap;
    return all[0] ?? { d: 0, e: 0, x: q.x, z: q.z }; };
  const A = attach(start), Z = attach(end), up = (x: number, z: number): Vec3 => ({ x, z, y: plan.heightAt(x, z) }), mid: Vec3[] = [up(A.x, A.z)];
  if (A.e !== Z.e) {
    const N = plan.nodes, g = new Float64Array(N.length).fill(Infinity), prev = new Int32Array(N.length).fill(-1), shut = new Uint8Array(N.length), open: number[] = [], ea = plan.edges[A.e], ez = plan.edges[Z.e];
    for (const n of [ea.a, ea.b]) { g[n] = dist(A, N[n]); open.push(n); } let last = -1;
    while (open.length) {
      let k = 0; for (let i = 1; i < open.length; i++) if (g[open[i]] + dist(N[open[i]], Z) < g[open[k]] + dist(N[open[k]], Z)) k = i; const n = open.splice(k, 1)[0]; if (shut[n]) continue; shut[n] = 1; if (n === ez.a || n === ez.b) { last = n; break; }
      for (const id of N[n].edges) { const e = plan.edges[id], m = e.a === n ? e.b : e.a; if (by === 'car' && (e.kind === 'steps' || e.kind === 'path')) continue; const c = g[n] + dist(N[n], N[m]); if (c < g[m]) { g[m] = c; prev[m] = n; open.push(m); } }
    }
    if (last < 0) return null; const back: Vec3[] = []; for (let n = last; n >= 0; n = prev[n]) back.unshift(up(N[n].x, N[n].z)); mid.push(...back);
  }
  const points = [{ x: from.x, y: from.y, z: from.z }, ...(head.length ? [...head, start] : []), ...mid, up(Z.x, Z.z), end, ...tail]; let length = 0; for (let i = 1; i < points.length; i++) length += dist(points[i - 1], points[i]); return { points, length, doors };
}
