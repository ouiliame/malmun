import { clamp, dateOf, dist, PLAYER, type Json, type Person, type Rng, type Sim, type Vehicle, type VehicleId } from '../core';
import type { Roads } from './roads';
import { SAY, type Offence } from './text';
import { SIZE, type Traffic } from './traffic';

/** Hands on the wheel, set by the view or a test. throttle -1..1, steer -1 left .. 1 right. */
export interface Wheel { throttle: number; steer: number; brake: boolean; horn: boolean }
interface Spec { pull: number; stop: number; top: number; back: number; base: number; lock: number; settle: number; grip: number; slide: number; bounce: number }
const SPEC: Partial<Record<Vehicle['kind'], Spec>> = {
  car: { pull: 4.6, stop: 9.5, top: 27, back: 5, base: 2.6, lock: 0.56, settle: 13, grip: 9, slide: 1.5, bounce: 0.22 }, van: { pull: 3.4, stop: 8, top: 22, back: 4, base: 3, lock: 0.52, settle: 11, grip: 7, slide: 1.8, bounce: 0.18 }, taxi: { pull: 4.6, stop: 9.5, top: 27, back: 5, base: 2.8, lock: 0.54, settle: 13, grip: 9, slide: 1.5, bounce: 0.22 },
  scooter: { pull: 4.2, stop: 7.5, top: 15.5, back: 1.2, base: 1.3, lock: 0.5, settle: 7, grip: 10, slide: 2.4, bounce: 0.12 }, bicycle: { pull: 2.3, stop: 5.5, top: 6.4, back: 0.9, base: 1.05, lock: 0.6, settle: 5, grip: 12, slide: 3.2, bounce: 0.1 },
};
/** Fixed cameras: a point of road, the way they look at it, and the limit there. */
export interface Camera { edge: number; t: number; limit: number }
interface State { id: VehicleId | null; as: 'driver' | 'rider'; vx: number; vz: number; turned: number; since: number; paid: number; hire: boolean; joy: number; kerb: number; line: { node: number; edge: number; stopped: boolean } | null; still: number; quiet: [string, number][]; /** How far a two-wheeler leans into the bend; negative is left. */ lean: number }

export class Driving {
  wheel: Wheel = { throttle: 0, steer: 0, brake: false, horn: false }; me: State = { id: null, as: 'driver', vx: 0, vz: 0, turned: 0, since: 0, paid: 0, hire: false, joy: 0, kerb: 0, line: null, still: 0, quiet: [], lean: 0 }; cameras: Camera[] = [];
  constructor(private sim: Sim, private roads: () => Roads, private rng: () => Rng, private traffic: Traffic, private ev: { fine(w: Offence): void; bump(force: number, what: 'wall' | 'vehicle' | 'person'): void; startle(p: Person, hit: boolean): void; charge(money: number, why: 'act.repair' | 'act.hire'): void; rate(kind: Vehicle['kind']): [number, number]; note(k: keyof typeof SAY, tone?: 'plain' | 'bad'): void; horn(id: VehicleId): void; dodge(p: Person): void }) {}
  init(): void { const R = this.roads(), long = R.drive.filter(e => e.kind === 'avenue' && R.length(e.id) > 55).sort((a, b) => R.length(b.id) - R.length(a.id) || a.id - b.id).slice(0, 2), school = R.drive.filter(e => R.school.has(e.street)).sort((a, b) => R.length(b.id) - R.length(a.id) || a.id - b.id).slice(0, 1); this.cameras = [...long, ...school].map(e => ({ edge: e.id, t: 0.5, limit: R.limit(e.id) })); }
  spec(v: Vehicle): Spec | undefined { return SPEC[v.kind]; }
  seat(v: Vehicle, as: 'driver' | 'rider'): { x: number; y: number; z: number } { const two = v.kind === 'scooter' || v.kind === 'bicycle', side = two ? 0 : v.kind === 'bus' ? -0.6 : as === 'driver' ? -0.4 : 0.4, back = v.kind === 'scooter' ? -0.34 : two ? -0.25 : v.kind === 'bus' ? -1 : as === 'driver' ? 0.05 : -0.75, s = Math.sin(v.pose.yaw), c = Math.cos(v.pose.yaw), y = v.kind === 'bus' ? 0.75 : v.kind === 'scooter' ? 0.28 : v.kind === 'bicycle' ? 0.08 : 0.05, lean = two && this.me.id === v.id ? this.me.lean : 0, over = side + Math.sin(lean) * 0.8; return { x: v.pose.x - c * over + s * back, z: v.pose.z + s * over + c * back, y: v.pose.y + y - 0.8 * (1 - Math.cos(lean)) }; }
  start(v: Vehicle, as: 'driver' | 'rider', more: Partial<State> = {}): void { Object.assign(this.me, { id: v.id, as, vx: 0, vz: 0, turned: 0, since: this.sim.now, paid: 0, hire: false, joy: 0, kerb: 0, line: null, still: 0, lean: 0, ...more }); this.traffic.stray = this.traffic.stray.filter(s => s[0] !== v.id); if (as === 'driver') v.driver = PLAYER; else v.riders.push(PLAYER); const p = this.sim.player; p.place = null; p.doing = { act: as === 'driver' ? (v.kind === 'scooter' || v.kind === 'bicycle' ? 'ride' : 'drive') : 'sit', since: this.sim.now, vehicle: v.id }; }
  finish(): Vehicle | null {
    const v = this.me.id && this.sim.vehicles.get(this.me.id); if (!v) return null; if (v.driver === PLAYER) v.driver = null; v.riders = v.riders.filter(r => r !== PLAYER); v.speed = this.me.as === 'driver' ? 0 : v.speed; this.me.id = null; const g = this.sim.service('ground'), y = v.pose.yaw, o = SIZE[v.kind].w / 2 + 0.5; let best = { ...v.pose };
    // Out on the side with room: the left for whoever drives, the pavement for passengers.
    for (const side of this.me.as === 'driver' ? [-1, 1] : [1, -1]) { const q = g.walk({ x: v.pose.x, y: v.pose.y + 0.1, z: v.pose.z }, -Math.cos(y) * o * side, Math.sin(y) * o * side, 0.28, 1.7); best = { ...q, yaw: y }; if (dist(q, v.pose) > o * 0.8) break; }
    Object.assign(this.sim.player.pose, best); this.sim.player.doing = { act: 'stand', since: this.sim.now }; return v;
  }
  private once(k: string, clock: number, gap = 22): boolean { const q = this.me.quiet.find(x => x[0] === k); if (q && clock - q[1] < gap) return false; if (q) q[1] = clock; else this.me.quiet.push([k, clock]); return true; }

  step(dt: number, clock: number): void {
    const { sim, me } = this, v = me.id ? sim.vehicles.get(me.id) : null; if (!v) return; const p = sim.player;
    if (me.as === 'rider') { Object.assign(p.pose, this.seat(v, 'rider'), { yaw: v.pose.yaw }); return; }
    const S = SPEC[v.kind]; if (!S) return; const w = this.wheel, two = v.kind === 'scooter' || v.kind === 'bicycle', g = sim.service('ground'), R = this.roads(), P = v.pose, vigour = v.kind === 'bicycle' ? sim.service('body').vigour(PLAYER) : 1, legs = v.kind === 'bicycle' && sim.intent.run ? 1.35 : 1;
    let s = Math.sin(P.yaw), c = Math.cos(P.yaw), f = me.vx * s + me.vz * c, r = -me.vx * c + me.vz * s; const dry = v.kind !== 'bicycle' && v.fuel <= 0, thr = dry ? Math.min(0, w.throttle) : w.throttle, top = S.top * vigour * legs;
    if (thr > 0) f += f < -0.2 ? S.stop * thr * dt : S.pull * thr * legs * Math.max(0, 1 - Math.max(0, f) / top) * (1 + 0.5 * (1 - Math.min(1, Math.abs(f) / 5))) * dt; else if (thr < 0) f = f > 0.25 ? Math.max(0, f + S.stop * thr * dt) : Math.max(-S.back, f + S.pull * 0.6 * thr * dt);
    const hx = sim.plan.heightAt(P.x + s * 0.9, P.z + c * 0.9), hb = sim.plan.heightAt(P.x - s * 0.9, P.z - c * 0.9), slope = clamp((hx - hb) / 1.8, -0.6, 0.6), near = R.nearest(P, true), e = R.plan.edges[near.edge], off = near.d - e.width / 2 - e.walk, rough = off > 0.6 ? 1 : 0;
    if (Math.abs(f) > 0.15 || Math.abs(slope) > 0.09) f -= 9.8 * slope * (v.kind === 'bicycle' ? 0.42 : 0.3) * dt; const drag = (thr === 0 ? (two ? 0.35 : 1.1) : 0.15) + rough * (0.9 + 0.12 * f * f) + (w.brake ? 6.5 : 0); f = Math.abs(f) < drag * dt ? 0 : f - Math.sign(f) * drag * dt;
    const want = -w.steer * S.lock / (1 + (Math.abs(f) / S.settle) ** 1.6 * 2.2); me.turned += (want - me.turned) * Math.min(1, dt * (two ? 6 : 7.5));
    const spin = (f / S.base) * Math.tan(me.turned) * (w.brake && Math.abs(f) > 4 ? 1.75 : 1); P.yaw += spin * dt; me.lean += ((two ? clamp(Math.atan((-f * spin) / 9.8), -0.42, 0.42) : 0) - me.lean) * Math.min(1, dt * 7); s = Math.sin(P.yaw); c = Math.cos(P.yaw);
    // Speed keeps its old direction; the tyres pull it round. With the hand brake on they let go.
    const vx = me.vx * 0 + Math.sin(P.yaw - spin * dt) * f - Math.cos(P.yaw - spin * dt) * r, vz = Math.cos(P.yaw - spin * dt) * f + Math.sin(P.yaw - spin * dt) * r; f = vx * s + vz * c; r = (-vx * c + vz * s) * Math.exp(-(w.brake ? S.slide : S.grip * (rough ? 0.5 : 1)) * dt); me.vx = s * f - c * r; me.vz = c * f + s * r;
    // Walls: one circle for a bicycle, two for a car.
    const size = SIZE[v.kind], rad = two ? 0.36 : size.w / 2, ends = two ? [0] : [size.l / 2 - rad, -(size.l / 2 - rad)]; let px = 0, pz = 0, turnBy = 0, fell = 1e9; const dx = me.vx * dt, dz = me.vz * dt;
    for (const o of ends) { const from = { x: P.x + s * o, z: P.z + c * o, y: P.y }, to = g.walk(from, dx, dz, rad, 1.3), ex = to.x - from.x - dx, ez = to.z - from.z - dz; px += ex / ends.length; pz += ez / ends.length; if (o) turnBy += (ex * c - ez * s) / o / ends.length; fell = Math.min(fell, to.y); }
    P.x += dx + px; P.z += dz + pz; P.yaw += clamp(turnBy, -0.05, 0.05); const push = Math.hypot(px, pz);
    if (push > 0.002) { const nx = px / push, nz = pz / push, into = -(me.vx * nx + me.vz * nz); if (into > 0) { me.vx += nx * into * (1 + S.bounce); me.vz += nz * into * (1 + S.bounce); me.vx *= 0.93; me.vz *= 0.93; if (into > 1.8 && this.once('wall', clock, 0.5)) this.ev.bump(into, 'wall'); } }
    // Other vehicles
    for (const o of sim.vehicles.values()) {
      if (o === v || o.kind === 'metro' || Math.abs(o.pose.x - P.x) > 9 || Math.abs(o.pose.z - P.z) > 9 || o.pose.y < -20) continue; const os = SIZE[o.kind], or = os.w / 2, n = os.l > 7 ? 5 : os.l > 3 ? 3 : 1;
      for (const q of ends) for (let i = 0; i < n; i++) { const k = n === 1 ? 0 : (i / (n - 1) - 0.5) * (os.l - os.w), ax = P.x + s * q, az = P.z + c * q, bx = o.pose.x + Math.sin(o.pose.yaw) * k, bz = o.pose.z + Math.cos(o.pose.yaw) * k, ddx = ax - bx, ddz = az - bz, d = Math.hypot(ddx, ddz), m = rad + or; if (d >= m || d < 1e-4) continue;
        const nx = ddx / d, nz = ddz / d, a = this.traffic.of(o.id), into = -((me.vx - Math.sin(o.pose.yaw) * o.speed) * nx + (me.vz - Math.cos(o.pose.yaw) * o.speed) * nz); P.x += nx * (m - d); P.z += nz * (m - d); if (into <= 0) continue; me.vx += nx * into * 1.25; me.vz += nz * into * 1.25;
        if (a) { a.v = 0; a.hold = Math.max(a.hold, 3); } else if (!o.driver) { const mv = Math.min(0.5, into * (o.kind === 'bicycle' || o.kind === 'scooter' ? 0.16 : 0.05)); o.pose.x -= nx * mv; o.pose.z -= nz * mv; o.pose.y = sim.plan.heightAt(o.pose.x, o.pose.z); }
        if (into > 1.5 && this.once('car', clock, 1.5)) { this.ev.bump(into, 'vehicle'); if (a) this.ev.horn(o.id); if (into > 2.5 && o.owner !== PLAYER) { const cost = sim.city === 'yunpo' ? Math.round(into * 9) * 1000 : Math.round(into * 7) * 100; this.ev.charge(cost, 'act.repair'); this.ev.note('bump', 'bad'); } } }
    }
    // People get out of the way; anyone touched is shaken, never hurt, and the vehicle stops dead.
    const speed = Math.hypot(me.vx, me.vz); for (const q of sim.people.values()) { if (q.id === PLAYER || q.place || q.doing.vehicle || Math.abs(q.pose.x - P.x) > 16 || Math.abs(q.pose.z - P.z) > 16 || Math.abs(q.pose.y - P.y) > 3) continue; const ex = q.pose.x - P.x, ez = q.pose.z - P.z, a = ex * s + ez * c, b = -ex * c + ez * s, half = size.l / 2, dir = f >= 0 ? 1 : -1, gap = a * dir - half; if (Math.abs(b) > size.w / 2 + 0.75 || gap < -size.l) continue;
      if (speed > 1.2 && gap < speed * 0.85) { const to = b >= 0 ? 1 : -1, m = 3 * dt, x = -c * to * m, z = s * to * m, w2 = g.walk(q.pose, x, z, 0.25, 1.7); q.pose.x = w2.x; q.pose.y = w2.y; q.pose.z = w2.z; this.ev.dodge(q); if (gap < 0.05 && Math.abs(b) < size.w / 2 + 0.2 && speed > 1.5) { me.vx *= 0.02; me.vz *= 0.02; if (this.once(`p${q.id}`, clock, 8)) { this.ev.bump(speed, 'person'); this.ev.startle(q, true); this.ev.fine('person'); } } else if (speed > 4 && gap < speed * 0.5 && this.once(`n${q.id}`, clock, 15)) this.ev.startle(q, false); } }
    P.y = Math.max(sim.plan.heightAt(P.x, P.z), Math.min(fell, P.y + 0.5)); f = me.vx * s + me.vz * c; v.speed = f; if (v.kind !== 'bicycle') v.fuel = Math.max(0, v.fuel - Math.abs(f) * dt * (v.kind === 'scooter' ? 1 / 30000 : 1 / 42000)); if (dry && this.once('dry', clock, 60)) this.ev.note('dry', 'bad');
    if (v.kind === 'bicycle' && thr > 0) sim.service('body').change(PLAYER, { rested: -0.00022 * dt * legs * legs, mood: 0.0003 * dt, warmth: 0.0002 * dt }, 'act.cycle');
    Object.assign(p.pose, this.seat(v, 'driver'), { yaw: P.yaw }); if (w.horn && this.once('horn', clock, 0.7)) this.ev.horn(v.id);
    this.law(v, near, f, clock, dt); this.meter(v, clock);
  }
  /** Lights, limits and pavements. A bicycle answers for red lights only. */
  private law(v: Vehicle, near: { edge: number; d: number; t: number }, f: number, clock: number, dt: number): void {
    const { me, sim } = this, R = this.roads(), P = v.pose, ko = sim.city === 'yunpo', kmh = Math.abs(f) * 3.6, e = R.plan.edges[near.edge]; let j = null as ReturnType<Roads['junctions']['get']> | null, jd = 1e9; for (const n of [e.a, e.b]) { const d = dist(P, R.plan.nodes[n]), q = R.junctions.get(n); if (q?.signal && d < jd) { jd = d; j = q; } }
    if (me.line) { const n = R.plan.nodes[me.line.node], d = dist(P, n), q = R.junctions.get(me.line.node)!; if (d > q.r + 2) { const from = R.heading(q.node, me.line.edge) + Math.PI, right = Math.sin(P.yaw - from) < -0.6; if (e.id !== me.line.edge && !(ko && right && me.line.stopped) && this.once('red', clock)) this.ev.fine('red'); me.line = null; } }
    else if (j && jd < j.r && jd > j.r - 3 && f > 0.4 && j.arms.includes(e.id) && Math.cos(P.yaw - (R.heading(j.node, e.id) + Math.PI)) > 0.5) { const l = R.light(j.node, e.id, clock); if (l?.is === 'red' && l.left < 1e9) me.line = { node: j.node, edge: e.id, stopped: me.still > 0 && clock - me.still < 6 }; }
    if (Math.abs(f) < 0.4) me.still = clock;
    if (v.kind === 'bicycle') return;
    for (const c of this.cameras) if (c.edge === e.id && Math.abs(near.t - c.t) * R.length(e.id) < 5 && kmh > c.limit * 1.1 + 2 && this.once('speed', clock)) { sim.bus.emit('camera.flash', { edge: c.edge }); this.ev.fine(R.school.has(e.street) ? 'school' : 'speed'); }
    const on = e.walk > 0 && near.d > e.width / 2 + 0.5 && near.d < e.width / 2 + e.walk + 0.5; me.kerb = on && kmh > 6 ? me.kerb + dt : 0; if (me.kerb > 2.2 && this.once('pavement', clock, 40) && this.rng().chance(0.6)) this.ev.fine('pavement');
  }
  /** Hire is charged by the city quarter-hour; a borrowed vehicle is reported after a while. */
  private meter(v: Vehicle, clock: number): void { const { me, sim } = this; if (me.hire) { const n = Math.floor((sim.now - me.since) / 900); if (n > me.paid) { const [, per] = this.ev.rate(v.kind); if (per) this.ev.charge(per * (n - me.paid), 'act.hire'); me.paid = n; } } void clock; if (me.joy) { me.joy -= 0.05; if (me.joy <= 0) { me.joy = 0; this.finish(); this.ev.note('back', 'bad'); this.ev.fine('joyride'); sim.bus.emit('vehicle.returned', { vehicle: v.id }); } } }
  night(): boolean { const h = dateOf(this.sim.now).hours; return h < 6.7 || h > 18.7; }
  save(): Json { return { me: this.me } as unknown as Json; }
  load(d: Json): void { this.me = (d as unknown as { me: State }).me; }
}
