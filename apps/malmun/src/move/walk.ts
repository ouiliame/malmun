import { dist, PLAYER, RATE, toWorld, type DoorId, type Json, type Person, type PersonId, type PlaceId, type Pose, type Sim, type StreetEdge, type Vec3 } from '../core';
import type { Roads } from './roads';

/** A point on the way. d: a door to go through. in: from here on the walker is inside this place. out: from here on in the open.
 *  hold: wait this far before the point while the crossing at `node` (arriving along `edge`) is red. */
interface Step { x: number; y: number; z: number; d?: DoorId; in?: PlaceId; out?: 1; node?: number; edge?: number; hold?: number }
interface Trip { path: Step[]; i: number; run: boolean; to: PlaceId | null; pace: number; off: number; /** What was asked for: asking again for the same changes nothing. */ aim?: PlaceId | Vec3; /** Down to the metro at a, out at b, then on to the goal. */ via?: { a: number; b: number; goal: PlaceId | Vec3 } }
export const PACE = 1.35, JOG = 3.4, BIKE = 4.6;

/** Everybody on foot. Near the player they step round each other, open doors and wait at lights; far away they only follow their path. */
export class Walkers {
  readonly trips = new Map<PersonId, Trip>(); private shut: { d: DoorId; t: number }[] = [];
  constructor(private sim: Sim, private roads: () => Roads, private underground: (who: PersonId, a: number, b: number, goal: PlaceId | Vec3) => void) {}

  center(id: PlaceId): Vec3 { const { sim } = this, p = sim.place(id), a = p.area, x = (a.x0 + a.x1) / 2, z = (a.z0 + a.z1) / 2, b = p.building && sim.plan.buildings.get(p.building); return b ? { ...toWorld(b, x, z), y: b.baseY + p.floor * b.floorH } : { x, z, y: sim.plan.heightAt(x, z) }; }
  /** Which place a target point is in. */
  private inside(to: PlaceId | Vec3): PlaceId | null { return typeof to === 'string' ? (this.sim.place(to).building ? to : null) : this.sim.service('interiors').at(to); }

  /** Round the furniture when the player could see it; far away a straight line does. */
  private within(place: PlaceId | null, a: Vec3, b: Vec3): Step[] { const me = this.sim.player.pose; if (!place || dist(a, me) > 45 || this.sim.skipping) return []; const l = this.sim.service('interiors').path?.(place, a, b); return l ? l.filter(q => dist(q, a) > 0.15 && dist(q, b) > 0.15).map(at) : []; }
  path(p: Person, to: PlaceId | Vec3, by: 'foot' | 'bicycle' | 'car' = 'foot'): Step[] | null {
    const { sim } = this, { plan } = sim, goal = this.inside(to), end = typeof to === 'string' ? this.center(to) : to, here: Step = { x: p.pose.x, y: p.pose.y, z: p.pose.z };
    if (p.place && goal === p.place) return [here, ...this.within(goal, p.pose, end), at(end)];
    const head: Step[] = [here]; let from: Vec3 = p.pose;
    if (p.place && sim.plan.places.get(p.place)?.building) {
      let q = sim.place(p.place), d = plan.doors.get(q.doors[0]);
      if (d) head.push(...this.within(p.place, p.pose, step(d.at, -0.45, p.place === d.b)));
      if (d?.a) { head.push({ ...at(d.at), d: d.id }); q = sim.place(d.a); d = plan.doors.get(q.doors[0]); }
      if (d) { const f = { x: d.at.x + Math.sin(d.at.yaw) * 1.1, y: d.at.y, z: d.at.z + Math.cos(d.at.yaw) * 1.1 }; head.push({ ...at(d.at), d: d.id, out: 1 }, f); from = f; }
    }
    const r = sim.service('streets').route(plan, from, goal ?? to, by); if (!r) return null;
    const ds = r.doors.map(d => plan.doors.get(d)!), isDoor = (q: Vec3) => ds.find(d => dist(d.at, q) < 0.05 && Math.abs(d.at.y - q.y) < 0.6), k = r.points.findIndex(isDoor), open = k < 0 ? r.points.slice(1) : r.points.slice(1, k), tail = k < 0 ? [] : r.points.slice(k);
    const out = [...head, ...this.pavement(open, from, p.look, by, sim.child && p.id === PLAYER ? 0.55 : 0)];
    for (const q of tail) { const d = isDoor(q); out.push({ x: q.x, y: q.y, z: q.z, ...(d ? { d: d.id } : {}), ...(d && d === ds[ds.length - 1] && goal ? { in: goal } : {}) }); }
    if (goal) { const last = ds[ds.length - 1]; if (last) out.push(...this.within(goal, step(last.at, -0.45, true), end)); } if (goal || typeof to !== 'string') out.push({ x: end.x, y: end.y, z: end.z }); return out;
  }
  /** Moves a route from the middle of the street to its side, and marks the crossings that have lights. */
  private pavement(pts: Vec3[], from: Vec3, seed: number, by: string, inner = 0): Step[] {
    const { plan } = this.sim, roads = this.roads(), n = pts.length; if (n < 2) return pts.map(at);
    const on = (q: Vec3, e: StreetEdge) => { const a = plan.nodes[e.a], b = plan.nodes[e.b], l = dist(a, b), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, t = (q.x - a.x) * dx + (q.z - a.z) * dz; return t > -0.6 && t < l + 0.6 && Math.abs((q.x - a.x) * -dz + (q.z - a.z) * dx) < 0.6; };
    const segs: { e: StreetEdge | null; dx: number; dz: number; len: number }[] = []; for (let i = 1; i < n; i++) { const a = pts[i - 1], b = pts[i], len = dist(a, b) || 1e-6; segs.push({ e: len > 0.4 ? plan.edges.find(e => on(a, e) && on(b, e)) ?? null : null, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len, len }); }
    const real = segs.map((s, i) => (s.e ? i : -1)).filter(i => i >= 0); if (!real.length) return pts.map(at);
    const sideOf = (q: Vec3, i: number) => ((q.x - pts[i].x) * -segs[i].dz + (q.z - pts[i].z) * segs[i].dx < 0 ? -1 : 1), f = real[0], l = real[real.length - 1], ride = by !== 'foot', s0 = ride ? 1 : sideOf(from, f), s1 = ride ? 1 : sideOf(pts[Math.min(n - 1, l + 2)] ?? pts[n - 1], l);
    // Cross where there are lights, else at the last corner.
    const corner = (i: number) => roads.junctions.get(plan.nodes.findIndex(q => dist(q, pts[i]) < 0.7)); let sw = real.length > 1 ? real[real.length - 1] : l; for (const i of real.slice(1)) if (corner(i)?.signal) { sw = i; break; }
    const width = (e: StreetEdge) => (ride ? (e.width >= 5.9 ? roads.laneOffset(e) + 0.7 : 0.6) : (e.walk ? e.width / 2 + e.walk / 2 : Math.min(1.1, e.width * 0.24)) + (inner ? (e.walk ? e.walk / 2 - inner : 0.25) : (((seed % 97) / 97) - 0.5) * (e.walk ? e.walk * 0.45 : 0.5)));
    const shift = (i: number, side: number) => { const s = segs[i], w = s.e ? width(s.e) * side : 0; return { x: -s.dz * w, z: s.dx * w }; }, out: Step[] = [], put = (q: Vec3, o: { x: number; z: number }, more: Partial<Step> = {}) => out.push({ x: q.x + o.x, y: q.y, z: q.z + o.z, ...more });
    for (let i = 0; i < n; i++) {
      const a = segs[i - 1], b = segs[i], sa = i - 1 < sw || s0 === s1 ? s0 : s1, sb = i < sw || s0 === s1 ? s0 : s1; if (!a?.e && !b?.e) { out.push(at(pts[i])); continue; }
      if (!a?.e || !b?.e) { if (b?.e) { put(pts[i], shift(i, sb)); } else { const o = shift(i - 1, sa); if (real.length === 1 && s0 !== s1) put(pts[i], shift(i - 1, s0)); put(pts[i], real.length === 1 ? shift(i - 1, s1) : o); } continue; }
      const join = (side: number) => { const p = shift(i - 1, side), q = shift(i, side), c = a.dx * b.dx + a.dz * b.dz; if (c > 0.985 || c < -0.6) return { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }; const wa = p.x * -a.dz + p.z * a.dx, wb = q.x * -b.dz + q.z * b.dx, k = a.dx * b.dz - a.dz * b.dx; /* where the two shifted lines meet */ return { x: (b.dx * wa - a.dx * wb) / k, z: (b.dz * wa - a.dz * wb) / k }; };
      const j = corner(i), wide = j ? Math.max(...j.arms.map(e => plan.edges[e].width / 2 + plan.edges[e].walk)) : 0, bend = a.dx * b.dz - a.dz * b.dx, inner = Math.abs(bend) > 0.4 && Math.sign(bend) === sa;
      const tag: Partial<Step> = j?.signal && !inner && !ride ? { node: j.node, edge: a.e.id, hold: wide + 0.7 } : ride && j?.signal ? { node: j.node, edge: a.e.id, hold: j.r + 1 } : {};
      if (sa !== sb) { put(pts[i], shift(i - 1, sa), tag); put(pts[i], join(sb)); } else put(pts[i], join(sa), tag);
    }
    return out;
  }

  go(who: PersonId, to: PlaceId | Vec3, opt: { run?: boolean; via?: Trip['via'] } = {}): boolean {
    const had = this.trips.get(who), same = (a: PlaceId | Vec3 | undefined) => a !== undefined && (typeof a === 'string' || typeof to === 'string' ? a === to : dist(a, to) < 0.02 && Math.abs(a.y - to.y) < 0.02); if (had && !had.via && !opt.via && had.run === !!opt.run && same(had.aim)) return true;
    const { sim } = this, p = sim.person(who), path = this.path(p, to); if (!path) return false;
    const r = ((p.look * 7919) % 1000) / 1000, years = (sim.now - p.born) / (84 * 86400), age = years < 12 ? 0.95 : years > 68 ? 0.74 : 1;
    this.trips.set(who, { path, i: 1, run: !!opt.run, to: typeof to === 'string' ? to : null, pace: sim.child && who === PLAYER ? (sim.build.walk / PACE) * 1.06 : (0.88 + r * 0.26) * age, off: 0, aim: typeof to === 'string' ? to : { x: to.x, y: to.y, z: to.z }, ...(opt.via ? { via: opt.via } : {}) }); p.doing = { act: opt.run ? 'run' : 'walk', since: sim.now }; return true;
  }
  /** Puts somebody who set out a while ago as far along the way as they would be by now. */
  ahead(who: PersonId, seconds: number): void {
    const t = this.trips.get(who), p = this.sim.person(who); if (!t) return; let left = PACE * t.pace * seconds;
    while (left > 0 && t.i < t.path.length - 1) { const g = t.path[t.i], d = dist(p.pose, g), k = Math.min(1, left / (d || 1)); p.pose.yaw = Math.atan2(g.x - p.pose.x, g.z - p.pose.z); p.pose.x += (g.x - p.pose.x) * k; p.pose.y += (g.y - p.pose.y) * k; p.pose.z += (g.z - p.pose.z) * k; left -= d; if (k < 1) break; t.i++; if (g.out) this.enter(p, null); if (g.in) this.enter(p, g.in); }
  }
  stop(who: PersonId): void { if (this.trips.delete(who)) this.sim.person(who).doing = { act: 'stand', since: this.sim.now }; }

  step(dt: number, clock: number, near: { x: number; z: number }): void {
    const { sim } = this, ground = sim.service('ground'), body = sim.service('body'), close: Person[] = [];
    /* Whoever is out of the town, or sits in a car, is in nobody's way. */ for (const p of sim.people.values()) if (Math.abs(p.pose.x - near.x) < 45 && Math.abs(p.pose.z - near.z) < 45 && p.doing.act !== 'gone' && p.died === undefined && !p.doing.vehicle) close.push(p);
    for (const [id, t] of this.trips) {
      const p = sim.people.get(id); if (!p || p.died) { this.trips.delete(id); continue; }
      const by = Math.abs(p.pose.x - near.x) < 45 && Math.abs(p.pose.z - near.z) < 45 && !sim.skipping, q = t.path[t.i], left0 = q ? dist(p.pose, q) : 0; let left = (t.run ? JOG : PACE) * t.pace * (0.55 + 0.45 * body.vigour(id)) * dt;
      if (by && q?.node !== undefined && left0 < q.hold! && left0 > q.hold! - 0.7) { const c = this.roads().light(q.node, q.edge!, clock); if (c && !(c.is === 'green' && c.left > 3.5)) { if (p.doing.act !== 'wait') p.doing = { act: 'wait', since: sim.now }; continue; } }
      if (p.doing.act === 'wait' || p.doing.act === 'stand') p.doing = { act: t.run ? 'run' : 'walk', since: sim.now };
      // Step aside for whoever is in front, to the right, as people do.
      let want = 0, slow = 1; if (by && q) { const dx = (q.x - p.pose.x) / (left0 || 1), dz = (q.z - p.pose.z) / (left0 || 1); for (const o of close) { if (o === p || Math.abs(o.pose.y - p.pose.y) > 1.5) continue; const rx = o.pose.x - p.pose.x, rz = o.pose.z - p.pose.z, f = rx * dx + rz * dz, s = rx * -dz + rz * dx; if (f > 0 && f < 1.7 && Math.abs(s) < 0.6) { want = s > 0.25 ? -0.6 : 0.6; if (f < 0.6 && !this.trips.has(o.id)) slow = 0.35; /* Once, however many stand there: a crowd is slow to pass and never a wall. */ } } left *= slow; if (left0 < 1.6 || p.place) want = 0; }
      const lean = (want - t.off) * Math.min(1, dt * 3);
      while (left > 0 && t.i < t.path.length) {
        const g = t.path[t.i], d = dist(p.pose, g); if (d > 0.02) p.pose.yaw = Math.atan2(g.x - p.pose.x, g.z - p.pose.z);
        if (g.d && d < 1.5 && by) this.open(g.d, clock);
        if (d <= left) { p.pose.x = g.x; p.pose.z = g.z; p.pose.y = g.y; left -= d; t.i++; if (g.out) this.enter(p, null); if (g.in) this.enter(p, g.in); }
        else { p.pose.x += ((g.x - p.pose.x) / d) * left; p.pose.z += ((g.z - p.pose.z) / d) * left; p.pose.y += (g.y - p.pose.y) * (left / d); if (Math.abs(lean) > 1e-4) { t.off += lean; p.pose.x += -((g.z - p.pose.z) / d) * lean; p.pose.z += ((g.x - p.pose.x) / d) * lean; } left = 0; if (by && !p.place && p.pose.y < 200) p.pose.y = ground.under(p.pose.x, p.pose.z, p.pose.y, 0.6); }
      }
      if (t.i >= t.path.length) { this.trips.delete(id); if (t.via) { this.underground(id, t.via.a, t.via.b, t.via.goal); continue; } if (t.to && !p.place) this.enter(p, t.to); p.doing = { act: 'stand', since: sim.now }; }
    }
    if (this.shut.length) this.shut = this.shut.filter(s => { if (s.t > clock) return true; const d = sim.plan.doors.get(s.d)!, busy = close.some(p => dist(p.pose, d.at) < 1.1); if (busy) { s.t = clock + 1; return true; } const st = sim.doors.get(s.d)!; if (st.open) { st.open = false; sim.bus.emit('door.moved', { door: s.d, open: false, by: null }); } return false; });
  }
  private open(d: DoorId, clock: number): void { const s = this.sim.doors.get(d)!; if (s.open) return; s.open = true; this.sim.bus.emit('door.moved', { door: d, open: true, by: null }); this.shut.push({ d, t: clock + 2.5 }); }
  enter(p: Person, to: PlaceId | null): void { const { sim } = this; if (p.place === to) return; if (p.place) sim.bus.emit('place.left', { who: p.id, place: p.place }); p.place = to; p.floor = to ? sim.place(to).floor : 0; if (to) sim.bus.emit('place.entered', { who: p.id, place: to }); }
  /** City seconds it should take. */
  travel(a: PlaceId | Vec3, b: PlaceId | Vec3, speed: number): number { const v = (q: PlaceId | Vec3) => (typeof q === 'string' ? this.center(q) : q); return ((dist(v(a), v(b)) * 1.35) / speed) * RATE.live; }
  save(): Json { return { trips: [...this.trips], shut: this.shut } as unknown as Json; }
  load(d: Json): void { const s = d as unknown as { trips: [PersonId, Trip][]; shut: { d: DoorId; t: number }[] }; this.trips.clear(); for (const [k, v] of s.trips) this.trips.set(k, v); this.shut = s.shut; }
}
/** A little inside or outside a door. */
const step = (d: Pose, by: number, inside: boolean): Vec3 => ({ x: d.x + Math.sin(d.yaw) * (inside ? by : -by), y: d.y, z: d.z + Math.cos(d.yaw) * (inside ? by : -by) });
const at = (q: Vec3): Step => ({ x: q.x, y: q.y, z: q.z });
