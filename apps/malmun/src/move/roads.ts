import { clamp, dist, toSegment, turn, type CityPlan, type StreetEdge, type Vec2 } from '../core';

/** The street plan as a driver sees it: lanes, junctions, signals. Pure, made once from the plan. Traffic keeps right in both cities. */
export type Dir = 1 | -1;
export interface Arm { edge: number; dir: Dir }
export interface Junction { node: number; r: number; arms: number[]; /** Edge ids that move together, when there are lights. */ signal: { main: number[]; offset: number } | null }
export interface Line { pts: Vec2[]; at: number[]; len: number; /** Left is positive, right negative, radians. */ bend: number }
export type Light = 'green' | 'amber' | 'red';
export const GREEN = 15, SIDE_GREEN = 11, AMBER = 3, CLEAR = 1.5, CYCLE = GREEN + SIDE_GREEN + 2 * (AMBER + CLEAR);

export class Roads {
  readonly junctions = new Map<number, Junction>(); readonly ends: number[] = []; readonly drive: StreetEdge[];
  private lines = new Map<string, Line>(); /** Streets outside schools. */ readonly school = new Set<string>();
  constructor(readonly plan: CityPlan) {
    // A stump of a few metres past the last crossing is part of the pavement, not somewhere to drive in from.
    const wide = (e: StreetEdge) => (e.kind === 'avenue' || e.kind === 'street' || e.kind === 'quay') && e.width >= 5.9, stump = new Set<number>(); for (let more = true; more; ) { more = false; for (const e of plan.edges) if (wide(e) && !stump.has(e.id) && dist(plan.nodes[e.a], plan.nodes[e.b]) < 18 && [e.a, e.b].some(n => plan.nodes[n].edges.filter(i => wide(plan.edges[i]) && !stump.has(i)).length === 1)) { stump.add(e.id); more = true; } }
    const open = (e: StreetEdge) => wide(e) && !stump.has(e.id);
    this.drive = plan.edges.filter(open);
    for (const l of plan.brief.landmarks) if (l.kind === 'school') this.school.add(plan.edges[this.nearest(l).edge].street);
    for (const n of plan.nodes) {
      const arms = n.edges.filter(id => open(plan.edges[id])); if (!arms.length) continue;
      const wide = Math.max(...arms.map(a => plan.edges[a].width)), sorted = [...arms].sort((a, b) => plan.edges[b].width - plan.edges[a].width || a - b), base = this.heading(n.id, sorted[0]);
      const main = arms.filter(a => Math.abs(Math.sin(turn(base, this.heading(n.id, a)))) < 0.6), lit = arms.length > 2 && main.length < arms.length && arms.some(a => plan.edges[a].kind === 'avenue');
      this.junctions.set(n.id, { node: n.id, arms, r: arms.length > 2 ? wide / 2 + 4 : arms.length === 2 ? 3 : 1, signal: lit ? { main, offset: (n.id * 7.3) % CYCLE } : null });
      if (arms.length === 1) this.ends.push(n.id);
    }
  }
  isRoad(edge: number): boolean { return this.junctions.get(this.plan.edges[edge].a)?.arms.includes(edge) ?? false; }
  /** Direction leaving a node along an edge. */
  heading(node: number, edge: number): number { const e = this.plan.edges[edge], a = this.plan.nodes[node], b = this.plan.nodes[e.a === node ? e.b : e.a]; return Math.atan2(b.x - a.x, b.z - a.z); }
  from(a: Arm): number { const e = this.plan.edges[a.edge]; return a.dir > 0 ? e.a : e.b; }
  to(a: Arm): number { const e = this.plan.edges[a.edge]; return a.dir > 0 ? e.b : e.a; }
  /** Kilometres per hour on the sign. */
  limit(edge: number): number { const e = this.plan.edges[edge]; if (this.school.has(e.street)) return 30; return e.kind === 'avenue' ? 50 : 30; }
  laneOffset(e: StreetEdge): number { return e.kind === 'avenue' ? Math.max(1.9, e.width / 2 - 4.1) : Math.min(2.2, e.width / 4); }
  lane(a: Arm): Line {
    const k = `${a.edge}/${a.dir}`; let l = this.lines.get(k); if (l) return l;
    const e = this.plan.edges[a.edge], P = this.plan.nodes[this.from(a)], Q = this.plan.nodes[this.to(a)], len = dist(P, Q), dx = (Q.x - P.x) / len, dz = (Q.z - P.z) / len, o = this.laneOffset(e), r0 = Math.min(this.junctions.get(P.id)!.r, len * 0.4), r1 = Math.min(this.junctions.get(Q.id)!.r, len * 0.4);
    // Right of (dx, dz) is (-dz, dx).
    l = line([{ x: P.x + dx * r0 - dz * o, z: P.z + dz * r0 + dx * o }, { x: Q.x - dx * r1 - dz * o, z: Q.z - dz * r1 + dx * o }], 0); this.lines.set(k, l); return l;
  }
  turn(a: Arm, b: Arm): Line {
    const k = `${a.edge}/${a.dir}>${b.edge}/${b.dir}`; let l = this.lines.get(k); if (l) return l;
    const la = this.lane(a), lb = this.lane(b), p = la.pts[1], q = lb.pts[0], ya = yawOf(la), yb = yawOf(lb), bend = turn(ya, yb), pts: Vec2[] = [], d = dist(p, q), reach = Math.abs(bend) > 2.4 ? Math.max(4, d * 0.9) : d * 0.45;
    const c = { x: p.x + Math.sin(ya) * reach, z: p.z + Math.cos(ya) * reach }, e = { x: q.x - Math.sin(yb) * reach, z: q.z - Math.cos(yb) * reach };
    for (let i = 0; i <= 12; i++) { const t = i / 12, u = 1 - t, A = u * u * u, B = 3 * u * u * t, C = 3 * u * t * t, D = t * t * t; pts.push({ x: A * p.x + B * c.x + C * e.x + D * q.x, z: A * p.z + B * c.z + C * e.z + D * q.z }); }
    l = line(pts, bend); this.lines.set(k, l); return l;
  }
  /** Ways on from the end of an arm, never straight back unless the road ends. */
  onward(a: Arm): Arm[] { const n = this.to(a), j = this.junctions.get(n)!; const l = j.arms.filter(e => e !== a.edge).map(e => ({ edge: e, dir: (this.plan.edges[e].a === n ? 1 : -1) as Dir })); return l.length ? l : [{ edge: a.edge, dir: -a.dir as Dir }]; }
  /** Shortest way along roads through a list of nodes without turning back on the spot. */
  through(start: Arm, goal: number): Arm[] | null {
    const key = (a: Arm) => a.edge * 2 + (a.dir > 0 ? 1 : 0), best = new Map<number, number>([[key(start), 0]]), prev = new Map<number, Arm>(), todo: { a: Arm; c: number }[] = [{ a: start, c: 0 }];
    while (todo.length) {
      let k = 0; for (let i = 1; i < todo.length; i++) if (todo[i].c < todo[k].c) k = i; const { a, c } = todo.splice(k, 1)[0]; if (c > best.get(key(a))!) continue;
      if (this.to(a) === goal || (a.edge === goal * -1 - 1)) { const out = [a]; let q = prev.get(key(a)); while (q) { out.unshift(q); q = prev.get(key(q)); } return out; }
      for (const b of this.onward(a)) { const n = c + this.length(b.edge) + (Math.abs(this.turn(a, b).bend) > 2.4 ? 60 : 4); if (n < (best.get(key(b)) ?? Infinity)) { best.set(key(b), n); prev.set(key(b), a); todo.push({ a: b, c: n }); } }
    }
    return null;
  }
  length(edge: number): number { const e = this.plan.edges[edge]; return dist(this.plan.nodes[e.a], this.plan.nodes[e.b]); }
  /** Nearest road to a point, with the distance along it. */
  nearest(p: Vec2, any = false): { edge: number; d: number; t: number; side: number } {
    let best = { edge: 0, d: 1e9, t: 0, side: 1 }; for (const e of any ? this.plan.edges : this.drive) { const a = this.plan.nodes[e.a], b = this.plan.nodes[e.b]; if (Math.min(a.x, b.x) - best.d > p.x || Math.max(a.x, b.x) + best.d < p.x || Math.min(a.z, b.z) - best.d > p.z || Math.max(a.z, b.z) + best.d < p.z) continue; const s = toSegment(p, a, b); if (s.d < best.d) best = { edge: e.id, d: s.d, t: s.t, side: Math.sign(-(b.z - a.z) * (p.x - s.x) + (b.x - a.x) * (p.z - s.z)) || 1 }; }
    return best;
  }
  /** What a driver arriving along this edge sees, and for how long yet. */
  light(node: number, edge: number, t: number): { is: Light; left: number } | null {
    const s = this.junctions.get(node)?.signal; if (!s) return null; const u = (t + s.offset) % CYCLE, main = s.main.includes(edge), g0 = main ? 0 : GREEN + AMBER + CLEAR, g = main ? GREEN : SIDE_GREEN, v = (u - g0 + CYCLE) % CYCLE;
    return v < g ? { is: 'green', left: g - v } : v < g + AMBER ? { is: 'amber', left: g + AMBER - v } : { is: 'red', left: CYCLE - v };
  }
  /** What someone about to walk across this edge at this junction sees. */
  crossing(node: number, edge: number, t: number): { walk: boolean; left: number } | null {
    const s = this.junctions.get(node)?.signal; if (!s) return null; const main = s.main.includes(edge), l = this.light(node, main ? this.junctions.get(node)!.arms.find(a => !s.main.includes(a))! : s.main[0], t)!;
    return l.is === 'green' ? { walk: true, left: l.left } : { walk: false, left: l.left };
  }
}
export const yawOf = (l: Line) => { const n = l.pts.length; return Math.atan2(l.pts[n - 1].x - l.pts[n - 2].x, l.pts[n - 1].z - l.pts[n - 2].z); };
export function line(pts: Vec2[], bend: number): Line { const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + dist(pts[i - 1], pts[i])); return { pts, at, len: at[at.length - 1], bend }; }
export function along(l: Line, s: number): { x: number; z: number; yaw: number } {
  let i = 1; while (i < l.at.length - 1 && l.at[i] < s) i++; const a = l.pts[i - 1], b = l.pts[i], span = l.at[i] - l.at[i - 1] || 1, t = (s - l.at[i - 1]) / span, k = clamp(t, 0, 1);
  // Past either end it goes straight on, so a long vehicle keeps its line.
  const u = s < 0 || s > l.len ? t : k; return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}
