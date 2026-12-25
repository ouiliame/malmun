import { clamp, dateOf, dist, turn, type Json, type Pose, type Rng, type Sim, type Vec2, type Vehicle, type VehicleId } from '../core';
import { along, yawOf, type Arm, type Line, type Roads } from './roads';
import type { BusStop } from './lines';

export interface Size { l: number; w: number; h: number }
export const SIZE: Record<Vehicle['kind'], Size> = { car: { l: 4.3, w: 1.8, h: 1.5 }, taxi: { l: 4.7, w: 1.84, h: 1.5 }, van: { l: 5.1, w: 1.85, h: 2.05 }, bus: { l: 9.2, w: 2.4, h: 3 }, scooter: { l: 1.85, w: 0.7, h: 1.1 }, bicycle: { l: 1.75, w: 0.5, h: 1.05 }, metro: { l: 34, w: 2.6, h: 3.5 }, boat: { l: 6, w: 2, h: 1.5 } };
/** A vehicle with someone at the wheel who is not the player. Position is along a lane, or along the curve to `turn`. */
export interface Agent {
  id: VehicleId; role: 'car' | 'bus' | 'taxi'; at: Arm; s: number; turn: Arm | null; next: Arm | null; v: number;
  /** Seconds standing at a line. */ wait: number; /** Entered or allowed into the junction ahead. */ claim: boolean; /** Seconds to stay put. */ hold: number;
  /** Roads still to take; empty means wander. */ way: Arm[]; /** Taxis: the road and the metre to stop at. */ goal: Arm | null; stop: number;
  /** Buses: index of the next stop. */ call: number; /** Left the town by the road out. */ away: boolean; calm: number; honk: number; aside: number;
  /** Seconds without moving for no good reason, and seconds left of squeezing past whoever is in the way. */ still?: number; slip?: number;
  /** Stands because somebody is in the road, or behind a car that does: there is nothing to squeeze past. */ waits?: boolean;
  /** Buses: how far round the loop the roads in `way` reach. A road may come twice in one loop. */ leg?: number;
}
type Dot = { x: number; z: number; r: number; id: string };

export class Traffic {
  agents: Agent[] = []; /** Standing where they block the road, for how long. */ stray: [VehicleId, number][] = []; private wasSkipping = false;
  constructor(private sim: Sim, readonly roads: () => Roads, private rng: () => Rng, private stops: () => BusStop[], private ev: { honk(id: VehicleId): void; called(a: Agent, stop: number): void; bus(a: Agent): boolean; arrived(a: Agent): void }) {}
  /** How far towards the kerb somebody pulls in to stand clear of the lane. */
  private kerbSide(a: Agent): number { const R = this.roads(), e = R.plan.edges[a.at.edge]; return clamp(e.width / 2 - R.laneOffset(e) - SIZE[this.sim.vehicles.get(a.id)!.kind].w / 2 - 0.12, 0, 3.3); }
  /** Whether there is room for the whole of this vehicle beyond the junction, counting those already on their way there. */
  private room(a: Agent, nx: Arm, live: Agent[]): boolean {
    const long = (o: Agent) => SIZE[this.sim.vehicles.get(o.id)!.kind].l; let free = this.roads().lane(nx).len + 6, wanted = long(a) + 2.2; for (const o of live) { if (o === a) continue; const to = o.turn ?? (o.claim ? o.next : null); if (to && to.edge === nx.edge && to.dir === nx.dir) wanted += long(o) + 2.2; else if (!o.turn && o.at.edge === nx.edge && o.at.dir === nx.dir && o.v < 1.6 && !(o.aside > 1.5)) free = Math.min(free, o.s - long(o) / 2); } return free > wanted;
  }
  private lane(a: Agent): Line { return a.turn ? this.roads().turn(a.at, a.turn) : this.roads().lane(a.at); }
  /** Point `q` metres ahead of the middle of the vehicle on its own way. */
  private ahead(a: Agent, q: number): { x: number; z: number; yaw: number } {
    const R = this.roads(); let l = this.lane(a), s = a.s + q; if (s <= l.len) return along(l, s); s -= l.len;
    if (!a.turn) { if (!a.next) return along(l, l.len); l = R.turn(a.at, a.next); if (s <= l.len) return along(l, s); s -= l.len; return along(R.lane(a.next), s); }
    return along(R.lane(a.turn), s);
  }
  add(id: VehicleId, role: Agent['role'], at: Arm, s: number): Agent { const a: Agent = { id, role, at, s, turn: null, next: null, v: 0, wait: 0, claim: false, hold: 0, way: [], goal: null, stop: 0, call: 0, away: false, calm: this.rng().range(0.85, 1.12), honk: 0, aside: 0 }; this.agents.push(a); this.choose(a); this.pose(a); return a; }
  of(id: VehicleId): Agent | null { return this.agents.find(a => a.id === id) ?? null; }
  private choose(a: Agent): void {
    if (a.way.length) { a.next = a.way.shift()!; return; }
    const l = this.roads().onward(a.at); a.next = l.length === 1 ? l[0] : this.rng().weighted(l, b => (this.roads().plan.edges[b.edge].kind === 'avenue' ? 3 : 1) * (Math.abs(this.roads().turn(a.at, b).bend) < 0.5 ? 2 : 1));
  }
  /** Send a taxi somewhere. False when no road goes there. */
  send(a: Agent, to: Vec2): boolean {
    const R = this.roads(), near = R.nearest(to), e = R.plan.edges[near.edge], start = a.turn ?? a.at; let best: Arm[] | null = null, cost = 1e9;
    for (const dir of [1, -1] as const) { const goal: Arm = { edge: e.id, dir }, w = start.edge === e.id && start.dir === dir && !a.turn && (dir > 0 ? near.t : 1 - near.t) * R.length(e.id) > a.s + 12 ? [start] : R.through(start, R.from(goal)); if (!w) continue; const last = w[w.length - 1], full = w.length === 1 && last.edge === e.id ? w : [...w, goal]; if (last.edge === e.id && last.dir !== dir) continue; const c = full.reduce((k, x) => k + R.length(x.edge), 0) + (near.side === 1 ? 1 : -1) * dir * -8; if (c < cost) { cost = c; best = full; } }
    if (!best) return false; const goal = best[best.length - 1], lane = R.lane(goal), r = (R.length(e.id) - lane.len) / 2; a.goal = goal; a.stop = clamp((goal.dir > 0 ? near.t : 1 - near.t) * R.length(e.id) - r, Math.min(12, lane.len * 0.6), Math.max(lane.len * 0.6, lane.len - 3)); a.way = best.slice(1); a.hold = 0; if (!a.turn) this.choose(a); a.claim = false; return true;
  }
  private pose(a: Agent): void {
    const v = this.sim.vehicles.get(a.id); if (!v) return; const half = SIZE[v.kind].l * 0.3, f = this.ahead(a, half), l = this.lane(a), b = a.s >= half ? along(l, a.s - half) : a.turn ? along(this.roads().lane(a.at), this.roads().lane(a.at).len + a.s - half) : along(l, a.s - half), yaw = Math.atan2(f.x - b.x, f.z - b.z), x = (f.x + b.x) / 2 - Math.cos(yaw) * a.aside, z = (f.z + b.z) / 2 + Math.sin(yaw) * a.aside;
    v.pose.x = x; v.pose.z = z; v.pose.yaw = yaw; v.pose.y = this.sim.plan.heightAt(x, z); v.speed = a.v;
  }
  /** How many cars the hour wants. */
  private busy(): number { const h = dateOf(this.sim.now).hours, k = [0.12, 0.08, 0.08, 0.1, 0.25, 0.4, 0.65, 0.9, 1, 0.8, 0.7, 0.75, 0.85, 0.75, 0.7, 0.75, 0.9, 1, 1, 0.8, 0.6, 0.5, 0.35, 0.2][Math.floor(h)]; return Math.round(this.agents.filter(a => a.role === 'car').length * k); }

  step(dt: number, clock: number): void {
    const { sim } = this, R = this.roads(), me = sim.player.pose, skip = sim.skipping, cars = this.agents.filter(a => a.role === 'car');
    if (skip) { this.wasSkipping = true; for (const a of this.agents) if (a.role !== 'car' && sim.vehicles.get(a.id)!.riders.includes('p:player')) this.glide(a, dt); return; }
    const want = this.busy(), out = cars.filter(a => !a.away).length;
    if (this.wasSkipping) { this.wasSkipping = false; let k = out - want; for (const a of cars) if (k > 0 && !a.away && dist(sim.vehicles.get(a.id)!.pose, me) > 110) { this.leave(a); k--; } }
    if (out < want && Math.floor(clock) !== Math.floor(clock - dt)) { const a = cars.find(c => c.away); if (a) this.enter(a); }

    // Everything a driver might hit.
    const dots: Dot[] = [], live = this.agents.filter(a => !a.away), spread = (v: Vehicle) => { const { l, w } = SIZE[v.kind], n = l > 7 ? 5 : l > 3 ? 3 : 1, r = w / 2; for (let i = 0; i < n; i++) { const o = n === 1 ? 0 : (i / (n - 1) - 0.5) * (l - w); dots.push({ x: v.pose.x + Math.sin(v.pose.yaw) * o, z: v.pose.z + Math.cos(v.pose.yaw) * o, r, id: v.id }); } };
    for (const a of live) spread(sim.vehicles.get(a.id)!); for (const v of sim.vehicles.values()) if (v.driver === 'p:player' || this.stray.some(s => s[0] === v.id)) spread(v);
    for (const p of sim.people.values()) if (!p.place && p.pose.y < 200 && !p.doing.vehicle && Math.abs(p.pose.x - me.x) < 80 && Math.abs(p.pose.z - me.z) < 80) dots.push({ x: p.pose.x, z: p.pose.z, r: 0.25, id: p.id });
    const inside = new Map<number, Agent[]>(); for (const a of live) if (a.turn || a.claim) { const n = R.to(a.at); (inside.get(n) ?? inside.set(n, []).get(n)!).push(a); }

    for (const a of live) {
      const v = sim.vehicles.get(a.id)!, half = SIZE[v.kind].l / 2, l = this.lane(a), edge = a.turn ?? a.at; let top = (R.limit(edge.edge) / 3.6) * (a.role === 'bus' ? 0.72 : 0.84) * a.calm, why = '';
      const brake = (d: number, end = 0) => { const k = Math.sqrt(end * end + 2 * 2.8 * Math.max(0, d)); if (k < top) { top = k; return true; } return false; };
      if (a.hold > 0) { a.hold -= dt; top = 0; why = 'hold'; if (a.hold <= 0) { a.hold = 0; if (a.role === 'bus') this.ev.bus(a); } }
      // Whoever waits for a fare stands at the kerb, not in the lane.
      if (a.hold > 0 && a.role === 'taxi' && !a.turn) a.aside += (this.kerbSide(a) - a.aside) * Math.min(1, dt * 1.4);
      if (a.turn) { if (Math.abs(l.bend) > 0.5) top = Math.min(top, Math.abs(l.bend) > 2.4 ? 2.8 : 5.2); }
      else {
        const left = l.len - a.s - half, node = R.to(a.at), j = R.junctions.get(node)!, nx = a.next!, bend = R.turn(a.at, nx).bend; if (Math.abs(bend) > 0.4) brake(left + half, Math.abs(bend) > 2.4 ? 2.8 : 5.2);
        // A bus that has missed its call, as at the start of the day, takes the next one on its road instead of driving past them all once round.
        if (a.role === 'bus' && !(a.hold > 0)) { const S = this.stops(), c = S[a.call], on = (q: BusStop) => q.at.edge === a.at.edge && q.at.dir === a.at.dir && q.s > a.s + 1; if (!c || !on(c)) { const i = S.findIndex(on); if (i >= 0) a.call = i; } }
        // A stop on this road: a passenger's address, or a bus stop.
        const last = a.goal && a.goal.edge === a.at.edge && a.goal.dir === a.at.dir ? Math.max(a.stop, a.s) : null, bs = a.role === 'bus' ? this.stops()[a.call] : null, here = last ?? (bs && bs.at.edge === a.at.edge && bs.at.dir === a.at.dir && bs.s > a.s - 1 ? bs.s : null);
        if (here !== null && !(a.role === 'bus' && !this.ev.bus(a) && here - a.s > 0)) { if (here - a.s < 16) a.aside += (this.kerbSide(a) - a.aside) * Math.min(1, dt * 1.2); brake(here - a.s); if (here - a.s < 0.5 && a.v < 0.4 && !a.hold) { if (a.role === 'bus') { a.hold = 7; this.ev.called(a, a.call); a.call = (a.call + 1) % this.stops().length; } else { a.goal = null; a.hold = 6; this.ev.arrived(a); } } }
        else { if (!(a.hold > 0)) a.aside *= 1 - Math.min(1, dt); if (bs && here !== null && here - a.s < 1) a.call = (a.call + 1) % this.stops().length; }
        if (j.arms.length > 2) {
          const light = R.light(node, a.at.edge, clock), can = a.v * a.v / 7, near = left < 26; if (left < can + 14) {
            const others = (inside.get(node) ?? []).filter(o => o !== a), clash = others.some(o => this.clash(a, o)), red = !!light && (light.is === 'red' || (light.is === 'amber' && left > can)); let go = !red && !clash;
            // In Korea a driver may turn right on red after stopping.
            if (red && R.plan.lang === 'ko' && bend < -0.6 && a.wait > 1.2 && !clash) go = true;
            if (go && light && bend > 0.6 && live.some(o => o !== a && !o.turn && R.to(o.at) === node && o.at.edge !== a.at.edge && R.light(node, o.at.edge, clock)?.is === 'green' && R.lane(o.at).len - o.s < 20 && o.next && R.turn(o.at, o.next).bend < 0.6)) go = false;
            if (go && !light && a.wait < 6) for (const o of live) if (o !== a && !o.turn && !o.claim && R.to(o.at) === node && R.lane(o.at).len - o.s < 13 && this.before(o, a)) go = false;
            // After long enough somebody waves them through; but nobody ever enters what they cannot leave.
            if (!go && !red && a.wait > 40 && !clash) go = true; if (go && !this.room(a, nx, live)) go = false; if (a.claim) go = true; if (go) { if (!a.claim && left < 9) { a.claim = true; (inside.get(node) ?? inside.set(node, []).get(node)!).push(a); } } else if (left > -1.5) { if (brake(left - 0.6)) why = red ? 'red' : 'yield'; }
          } if (near && a.v < 0.5 && !a.hold) a.wait += dt;
        }
      }
      // Whoever is in front.
      const look = half + a.v * a.v / 6 + 5, width = SIZE[v.kind].w / 2 + 0.25; let block = '';
      const by = dots.filter(d => d.id !== a.id && Math.abs(d.x - v.pose.x) < look + 3 && Math.abs(d.z - v.pose.z) < look + 3); if (by.length) for (let q = half + 0.4; q < look && !block; q += 1.3) { const p = this.ahead(a, q), off = a.aside, x = p.x - Math.cos(p.yaw) * off, z = p.z + Math.sin(p.yaw) * off; for (const d of by) { const dx = d.x - x, dz = d.z - z, r = d.r + width; if (dx * dx + dz * dz < r * r) { const o = this.of(d.id as VehicleId); if (o && (a.slip ?? 0) > 0) continue; block = d.id; brake(q - half - 1.9); break; } } }
      if (block && a.v < 0.3 && !why) { a.wait += dt; a.honk += dt; if (a.honk > 6 && (block === 'p:player' || block.startsWith('p:') || this.stray.some(s => s[0] === block) || sim.vehicles.get(block as VehicleId)?.driver === 'p:player')) { a.honk = -9; this.ev.honk(a.id); } }
      // Two that have got into each other, or anyone stuck for a minute: far away they are gone, near by one squeezes past.
      a.waits = block.startsWith('p:') || (block.startsWith('v:') && !!this.of(block as VehicleId)?.waits); if (a.waits) a.slip = 0;
      const excused = a.hold > 0 || why === 'red' || a.waits; a.slip = Math.max(0, (a.slip ?? 0) - dt); a.still = a.v > 0.6 || a.hold > 0 || a.waits ? 0 : (a.still ?? 0) + (excused ? dt * 0.35 : dt); if (!a.slip && a.still > 4 && block.startsWith('v:')) { const o = this.of(block as VehicleId); if (o && a.id < o.id && this.touch(v, sim.vehicles.get(o.id)!)) { a.slip = 6; a.still = 0; } }
      if (a.still > 55) { a.still = 0; if (a.role === 'car' && dist(v.pose, me) > 55) { this.leave(a); continue; } a.slip = 9; a.claim = true; }
      a.v = top > a.v ? Math.min(top, a.v + (a.role === 'bus' ? 1.3 : 2.1) * dt) : Math.max(top, a.v - (block ? 9 : 5.5) * dt); if (a.v > 1.5) { a.wait = 0; a.honk = Math.min(a.honk, 0); }
      a.s += a.v * dt; this.roll(a, R); if (!a.away) this.pose(a);
    }
    // A car left in the road is towed.
    for (const s of this.stray) s[1] += dt;
  }
  private roll(a: Agent, R: Roads): void {
    for (let n = 0; n < 4; n++) { const l = this.lane(a); if (a.s < l.len) return; a.s -= l.len; if (a.turn) { a.at = a.turn; a.turn = null; a.claim = false; a.wait = 0; this.choose(a); } else { if (a.role === 'car' && R.junctions.get(R.to(a.at))!.arms.length === 1 && this.agents.filter(o => o.role === 'car' && !o.away).length > this.busy()) { this.leave(a); return; } a.turn = a.next ?? R.onward(a.at)[0]; } }
  }
  /** Bodies overlap. */
  private touch(a: Vehicle, b: Vehicle): boolean { const A = SIZE[a.kind], B = SIZE[b.kind], s = Math.sin(b.pose.yaw), c = Math.cos(b.pose.yaw); for (const i of [-0.5, 0, 0.5]) { const dx = a.pose.x + Math.sin(a.pose.yaw) * A.l * i - b.pose.x, dz = a.pose.z + Math.cos(a.pose.yaw) * A.l * i - b.pose.z; if (Math.abs(dx * s + dz * c) < B.l / 2 + 0.7 && Math.abs(dx * c - dz * s) < (A.w + B.w) / 2) return true; } return false; }
  /** While time runs fast a ride simply gets there. */
  private glide(a: Agent, dt: number): void { let left = 8 * dt; a.hold = 0; while (left > 0) { const l = this.lane(a), R = this.roads(), bs = a.role === 'bus' ? this.stops()[a.call] : null, goal = a.turn ? null : bs ? (bs.at.edge === a.at.edge && bs.at.dir === a.at.dir && bs.s > a.s ? bs.s : null) : a.goal && a.goal.edge === a.at.edge && a.goal.dir === a.at.dir ? Math.max(a.stop, a.s) : null, d = Math.min(left, (goal ?? l.len) - a.s); a.s += Math.max(0, d); left -= Math.max(0.01, d); if (goal !== null && a.s >= goal - 0.01) { if (bs) { a.hold = 7; this.ev.called(a, a.call); a.call = (a.call + 1) % this.stops().length; if (!this.sim.skipping) break; } else { a.goal = null; a.hold = 6; a.v = 0; this.ev.arrived(a); break; } } if (a.s >= l.len) this.roll(a, R); } this.pose(a); }
  private leave(a: Agent): void { a.away = true; a.v = 0; a.claim = false; a.turn = null; a.still = a.slip = 0; const v = this.sim.vehicles.get(a.id)!; v.pose.y = -60; v.speed = 0; }
  private enter(a: Agent): void { const R = this.roads(), n = this.rng().pick(R.ends), edge = R.junctions.get(n)!.arms[0], at: Arm = { edge, dir: R.plan.edges[edge].a === n ? 1 : -1 }, p = along(R.lane(at), 3); if (dist(p, this.sim.player.pose) < 50 || this.agents.some(o => !o.away && dist(this.sim.vehicles.get(o.id)!.pose, p) < 9)) return; Object.assign(a, { away: false, at, s: 3, turn: null, claim: false, wait: 0, v: 5, aside: 0, way: [], goal: null }); this.choose(a); this.pose(a); }
  private clash(a: Agent, o: Agent): boolean {
    if (o.at.edge === a.at.edge) return false; const R = this.roads(), bend = (x: Agent) => R.turn(x.at, x.turn ?? x.next!).bend;
    // Opposite ways through at once are fine unless one turns across the other.
    const opposite = Math.abs(turn(yawOf(R.lane(a.at)), yawOf(R.lane(o.at)))) > 2.4; if (opposite && bend(a) < 0.5 && bend(o) < 0.5 && (a.turn ?? a.next)!.edge !== (o.turn ?? o.next)!.edge) return false; return true;
  }
  /** Without lights: France gives way to the right; Korea lets the wider road, then the first to arrive, go. */
  private before(o: Agent, a: Agent): boolean { const R = this.roads(), ya = yawOf(R.lane(a.at)), yo = yawOf(R.lane(o.at)); if (R.plan.lang === 'fr') { const t = turn(ya, yo); /* coming from my right it drives towards my left */ return t > 0.6 && t < 2.5; } const wa = R.plan.edges[a.at.edge].width, wo = R.plan.edges[o.at.edge].width; return wo > wa + 0.5 || (Math.abs(wo - wa) <= 0.5 && (o.wait > a.wait || (o.wait === a.wait && o.id < a.id))); }
  /** Which way a pavement stop faces, and where a passenger stands. */
  kerb(a: Agent): Pose { const v = this.sim.vehicles.get(a.id)!, y = v.pose.yaw, o = SIZE[v.kind].w / 2 + 1; const x = v.pose.x - Math.cos(y) * o, z = v.pose.z + Math.sin(y) * o; return { x, z, y: this.sim.plan.heightAt(x, z), yaw: y }; }
  save(): Json { return { agents: this.agents, stray: this.stray, skip: this.wasSkipping } as unknown as Json; }
  load(d: Json): void { const s = d as unknown as { agents: Agent[]; stray: [VehicleId, number][]; skip: boolean }; this.agents = s.agents; this.stray = s.stray; this.wasSkipping = s.skip; }
}
