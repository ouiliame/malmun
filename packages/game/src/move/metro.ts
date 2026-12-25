import { clamp, dateOf, dist, PLAYER, toWorld, type CityId, type Json, type LocalText, type Person, type PersonId, type PlaceId, type Rng, type Sim, type Solid, type Vec3, type VehicleId } from '../core';
import { DEEP, GATES, HALF, HALL, metroLine, onLine, PLAT, TRACK, trainAt, type Metro, type Station, type TrainAt } from './lines';
import type { Roads } from './roads';
import { announce, FARE, SAY, type Offence } from './text';
import type { Walkers } from './walk';

export const DOORS = [-13.7, -8.5, -3.3, 3.3, 8.5, 13.7], LANES = [-2.55, -0.85, 0.85, 2.55];
/** Along the platform (u, towards the stairs) and across it (w, to the right). */
interface Spot { u: number; w: number }
interface Rider { who: PersonId; from: number; to: number; dir: 1 | -1; do: 'down' | 'wait' | 'board' | 'ride' | 'up'; at: Spot; path: Spot[]; car: number; seat: Spot; goal: PlaceId | Vec3 }
export type Ticket = 'adult' | 'child' | 'card' | 'none';
interface Mine { station: number | null; ticket: Ticket | null; from: number | null; car: number | null; at: Spot; deposit: boolean; flap: [number, number, number] | null; told: string }

export class Underground {
  line!: Metro; riders: Rider[] = []; me: Mine = { station: null, ticket: null, from: null, car: null, at: { u: 0, w: 0 }, deposit: false, flap: null, told: '' };
  constructor(private sim: Sim, private roads: () => Roads, private rng: () => Rng, private walkers: Walkers, private ev: { say(t: LocalText, kind: 'metro'): void; fine(what: Offence): void; note(t: LocalText, tone?: 'plain' | 'bad' | 'good'): void }) {}
  private get city(): CityId { return this.sim.city; }
  id = (k: number): VehicleId => `v:metro${k + 1}`;
  place = (i: number): PlaceId => `pl:metro.${this.line.stations[i].id}`;
  /** Running now: not in the small hours, and not on a day of strike. */
  open(): boolean { if (this.sim.service('errands').strike?.()) return false; const h = dateOf(this.sim.now).hours, end = this.city === 'yunpo' ? 24 : 23; return h >= 5.5 && h < end; }
  world(i: number, p: Spot): Vec3 { const f = this.line.stations[i].frame, q = toWorld(f, -p.w, p.u); return { x: q.x, y: DEEP, z: q.z }; }
  local(i: number, p: Vec3): Spot { const f = this.line.stations[i].frame, s = Math.sin(f.yaw), c = Math.cos(f.yaw), dx = p.x - f.x, dz = p.z - f.z; return { u: dx * s + dz * c, w: -dx * c + dz * s }; }
  train(k: number, clock: number): TrainAt { return trainAt(this.line, k, clock); }

  init(): void {
    const { sim } = this, g = sim.service('ground'); this.line = metroLine(sim.plan, this.roads());
    for (const st of this.line.stations) {
      const box = (u: number, w: number, hu: number, hw: number, y0: number, y1: number, shape: Solid['shape'] = 'box'): Solid => { const p = this.world(st.i, { u, w }); return { shape, x: p.x, z: p.z, hx: hw, hz: hu, yaw: st.frame.yaw, y0: DEEP + y0, y1: DEEP + y1 }; }, mid = (HALL - PLAT) / 2;
      const out = [box(mid, 0, (HALL + PLAT) / 2 + 1, HALF + 0.5, 0, 0, 'floor'), box(mid, HALF + 0.1, (HALL + PLAT) / 2, 0.1, 0, 3), box(mid, -HALF - 0.1, (HALL + PLAT) / 2, 0.1, 0, 3), box(-PLAT, 0, 0.1, HALF, 0, 3), box(HALL, 0, 0.1, HALF, 0, 3)];
      for (const u of [-16, -8, 0, 8, 16]) out.push(box(u, 0, 0.28, 0.28, 0, 3)); for (const u of [-12, -4, 4, 12]) out.push(box(u, 0, 0.9, 0.24, 0, 0.45));
      for (const w of [-3.55, -1.7, 0, 1.7, 3.55]) out.push(box(GATES, w, 0.85, 0.24, 0, 1)); out.push(box(33.4, 3.35, 1.3, 0.35, 0, 2), box(32.5, -3.05, 1.6, 0.6, 0, 1.1)); g.set(`metro:${st.i}`, out);
      LANES.forEach((_, k) => this.flap(st.i, k, true));
      const m = st.mouth, side = toWorld(m, -0.9, 0), side2 = toWorld(m, 0.9, 0), end = toWorld(m, 0, -2.2); g.set(`mouth:${st.i}`, [{ shape: 'box', ...side, hx: 0.06, hz: 2.2, yaw: m.yaw, y0: m.y - 1, y1: m.y + 2.6 }, { shape: 'box', ...side2, hx: 0.06, hz: 2.2, yaw: m.yaw, y0: m.y - 1, y1: m.y + 2.6 }, { shape: 'box', ...end, hx: 0.95, hz: 0.06, yaw: m.yaw, y0: m.y - 1, y1: m.y + 2.6 }]);
      const id = this.place(st.i); sim.plan.places.set(id, { id, kind: 'metro', name: this.name(st), quarter: sim.plan.quarterAt(m.x, m.z), floor: 0, area: { x0: m.x - 1, z0: m.z - 1, x1: m.x + 1, z1: m.z + 1 }, doors: [], sells: ['ticket.metro', 'ticket.child', 'card.transit'], staff: [], capacity: 200 });
    }
    for (let k = 0; k < this.line.trains; k++) sim.vehicles.set(this.id(k), { id: this.id(k), kind: 'metro', owner: null, pose: { x: 0, y: DEEP, z: 0, yaw: 0 }, speed: 0, driver: null, riders: [], look: k, fuel: 1 });
  }
  name(st: Station): LocalText { return this.city === 'yunpo' ? { text: st.name.text.endsWith('역') ? st.name.text : `${st.name.text}역`, en: `${st.name.en.replace(/ Station$/, '')} metro station` } : { text: `station ${st.name.text}`, en: `${st.name.en} metro station` }; }
  private flap(i: number, k: number, shut: boolean): void { const key = `flap:${i}:${k}`, p = this.world(i, { u: GATES, w: LANES[k] }), g = this.sim.service('ground'); if (shut) g.set(key, [{ shape: 'box', x: p.x, z: p.z, hx: 0.62, hz: 0.05, yaw: this.line.stations[i].frame.yaw, y0: DEEP, y1: DEEP + 1.1 }]); else g.clear(key); }
  /** Station the player stands in, underground. */
  here(): number | null { return this.sim.player.pose.y > DEEP - 20 && this.me.car === null ? this.me.station : null; }

  // ---------- Riding, for the people of the city ----------
  /** Which stations to use, or null when walking is as good. */
  plan(from: Vec3, to: Vec3): { a: number; b: number } | null {
    if (!this.open()) return null; const S = this.line.stations, near = (p: Vec3) => S.reduce((q, s) => (dist(s.mouth, p) < dist(q.mouth, p) ? s : q)), a = near(from), b = near(to); if (a === b) return null;
    const walk = dist(from, to) * 1.35, ride = (dist(from, a.mouth) + dist(b.mouth, to)) * 1.35 + 60 + Math.abs(a.s - b.s) * 0.16 + 55; return ride < walk * 0.92 ? { a: a.i, b: b.i } : null;
  }
  enter(who: PersonId, a: number, b: number, goal: PlaceId | Vec3): void {
    const R = this.rng(), dir = (b > a ? 1 : -1) as 1 | -1, lane = R.pick(LANES), door = R.pick(DOORS), w = R.range(-1.4, 1.4); this.riders.push({ who, from: a, to: b, dir, do: 'down', at: { u: HALL - 1.2, w }, path: [{ u: GATES + 2, w: lane }, { u: GATES - 2, w: lane }, { u: 18, w: dir * 1.6 }, { u: door + R.range(-0.9, 0.9), w: dir * R.range(1.9, 3) }], car: -1, seat: { u: door + R.range(-2, 2), w: R.pick([-0.9, 0.9, 0, 0.4]) }, goal });
    const p = this.sim.person(who); this.sim.pay(who, null, Math.min(p.money, FARE[this.city].card), 'act.ride'); this.pose(p, this.world(a, { u: HALL - 1.2, w }), this.line.stations[a].frame.yaw + Math.PI, 'walk');
  }
  has(who: PersonId): boolean { return this.riders.some(r => r.who === who); }
  private pose(p: Person, at: Vec3, yaw: number, act: string, vehicle?: VehicleId): void { p.pose.x = at.x; p.pose.y = at.y; p.pose.z = at.z; p.pose.yaw = yaw; if (p.doing.act !== act || p.doing.vehicle !== vehicle) p.doing = { act, since: this.sim.now, ...(vehicle ? { vehicle } : {}) }; }
  private walk(at: Spot, path: Spot[], d: number): number | null { let dir: number | null = null; while (d > 0 && path.length) { const q = path[0], k = Math.hypot(q.u - at.u, q.w - at.w); if (k > 0.01) dir = Math.atan2(-(q.w - at.w), q.u - at.u); if (k <= d) { at.u = q.u; at.w = q.w; d -= k; path.shift(); } else { at.u += ((q.u - at.u) / k) * d; at.w += ((q.w - at.w) / k) * d; d = 0; } } return dir; }

  step(dt: number, clock: number): void {
    const { sim, line } = this, T = Array.from({ length: line.trains }, (_, k) => this.train(k, clock));
    T.forEach((t, k) => { const v = sim.vehicles.get(this.id(k))!, p = onLine(line, t.s, t.across * TRACK); Object.assign(v.pose, p); v.speed = t.speed; });
    const gone: Rider[] = [];
    for (const r of this.riders) {
      const p = sim.people.get(r.who); if (!p || p.died) { gone.push(r); continue; } const st = r.do === 'up' ? r.to : r.from, yaw = line.stations[st].frame.yaw;
      if (r.do === 'down') { const d = this.walk(r.at, r.path, 1.35 * dt); this.pose(p, this.world(st, r.at), d === null ? p.pose.yaw : yaw + d, 'walk'); if (!r.path.length) { r.do = 'wait'; this.pose(p, this.world(st, r.at), yaw - (r.dir * Math.PI) / 2, 'stand'); } }
      else if (r.do === 'wait') { const k = T.findIndex(t => t.dock === r.from && t.dir === r.dir && t.phase === 'dwell' && t.doors > 0.8 && t.left > 3); if (k >= 0) { const du = DOORS.reduce((a, b) => (Math.abs(b - r.at.u) < Math.abs(a - r.at.u) ? b : a)); r.car = k; r.do = 'board'; r.path = [{ u: du, w: r.dir * (HALF - 0.5) }, { u: du, w: r.dir * (TRACK - 0.4) }]; } }
      else if (r.do === 'board') { const d = this.walk(r.at, r.path, 1.6 * dt); this.pose(p, this.world(st, r.at), d === null ? p.pose.yaw : yaw + d, 'walk'); if (!r.path.length || T[r.car].doors < 0.1) { r.do = 'ride'; r.at = { u: r.at.u, w: 0 }; r.path = [{ ...r.seat }]; } }
      else if (r.do === 'ride') { const t = T[r.car], d = this.walk(r.at, r.path, 0.9 * dt), q = onLine(line, t.s + r.at.u, t.across * TRACK + r.at.w), sit = !r.path.length && Math.abs(r.seat.w) > 0.8; this.pose(p, sit ? { ...q, y: DEEP + 0.02 } : q, sit ? q.yaw + (r.seat.w > 0 ? Math.PI / 2 : -Math.PI / 2) : d === null ? q.yaw + (r.dir * Math.PI) / 2 : q.yaw + d, d !== null ? 'walk' : sit ? 'sit' : 'stand', this.id(r.car)); if (t.dock === r.to && t.phase === 'dwell' && (t.doors > 0.7 || dt > 2)) { const du = DOORS.reduce((a, b) => (Math.abs(b - r.at.u) < Math.abs(a - r.at.u) ? b : a)), lane = LANES[Math.abs(p.look) % 4]; r.do = 'up'; r.at = { u: du, w: r.dir * (TRACK - 1) }; r.path = [{ u: du, w: r.dir * 2.4 }, { u: 18, w: r.dir * 1.4 }, { u: GATES - 2, w: lane }, { u: GATES + 2, w: lane }, { u: HALL - 1, w: 0 }]; } }
      else { const d = this.walk(r.at, r.path, 1.4 * dt); this.pose(p, this.world(st, r.at), d === null ? p.pose.yaw : yaw + d, 'walk'); if (!r.path.length) { gone.push(r); const m = this.street(r.to); p.pose = { ...m, yaw: line.stations[r.to].mouth.yaw }; this.walkers.go(r.who, r.goal); } }
    }
    if (gone.length) this.riders = this.riders.filter(r => !gone.includes(r));
    this.player(dt, clock, T);
  }
  street(i: number): Vec3 { const m = this.line.stations[i].mouth, q = toWorld(m, 0, 3); return { ...q, y: this.sim.plan.heightAt(q.x, q.z) }; }

  // ---------- The player ----------
  private player(dt: number, clock: number, T: TrainAt[]): void {
    const { sim, me, line } = this, p = sim.player, i = sim.intent, push = Math.hypot(i.x, i.z), n = line.stations.length;
    if (me.flap && clock > me.flap[2]) { this.flap(me.flap[0], me.flap[1], true); me.flap = null; }
    if (me.car !== null) {
      const t = T[me.car], yaw = p.pose.yaw, base = onLine(line, t.s + me.at.u, t.across * TRACK), s = Math.sin(base.yaw), c = Math.cos(base.yaw), f = push > 0.05 ? i.x * s + i.z * c : 0, r = push > 0.05 ? -i.x * c + i.z * s : 0, v = 1.35 * dt / Math.max(1, push);
      me.at.u = clamp(me.at.u + f * v, -15.9, 15.9); me.at.w = clamp(me.at.w + r * v, -1.02, 1.02); const q = onLine(line, t.s + me.at.u, t.across * TRACK + me.at.w); Object.assign(p.pose, q); p.pose.yaw = push > 0.05 ? Math.atan2(i.x, i.z) : yaw;
      const act = push > 0.05 ? 'walk' : 'stand'; if (p.doing.act !== act || p.doing.vehicle !== this.id(me.car)) p.doing = { act, since: sim.now, vehicle: this.id(me.car) };
      if (t.dock !== null && t.doors > 0.6 && me.at.w * -t.across > 0.95 && r * -t.across > 0.3 && DOORS.some(d => Math.abs(d - me.at.u) < 0.8)) { this.alight(t.dock, t); return; }
      const last = t.next === t.dock || (t.dir > 0 ? t.next === n - 1 : t.next === 0), S = line.stations;
      if (t.phase === 'run') { const a = `next${t.next}`, b = `at${t.next}`; if (t.in > 3 && t.left > 9 && me.told !== a) { me.told = a; this.ev.say(announce(this.city, 'next', S[t.next].name), 'metro'); } else if (t.left < 6 && me.told !== b) { me.told = b; this.ev.say(announce(this.city, 'arrive', S[t.next].name, { last }), 'metro'); } }
      else if (t.phase === 'dwell' && t.left < 3.4 && me.told !== 'closing') { me.told = 'closing'; if (!(t.dir > 0 ? t.dock === n - 1 : t.dock === 0)) this.ev.say(announce(this.city, 'closing', S[t.dock!].name), 'metro'); else this.alight(t.dock!, t); }
      return;
    }
    if (me.station === null) { // Walking into the stairs takes you down.
      if (p.pose.y < 200 && !p.place && push > 0.1) for (const st of line.stations) { const m = st.mouth, dx = p.pose.x - m.x, dz = p.pose.z - m.z, l = dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw), w = dx * Math.cos(m.yaw) - dz * Math.sin(m.yaw); if (Math.abs(w) < 0.85 && l < 0.6 && l > -2.2) { this.down(st.i); break; } } return;
    }
    if (p.pose.y < 200) { me.station = null; return; }
    const at = this.local(me.station, p.pose), yaw = line.stations[me.station].frame.yaw, r = push > 0.05 ? -i.x * Math.cos(yaw) + i.z * Math.sin(yaw) : 0, f = push > 0.05 ? i.x * Math.sin(yaw) + i.z * Math.cos(yaw) : 0;
    if (at.u > HALL - 0.9 && f > 0.3) { this.up(); return; }
    if (!this.open() && dateOf(sim.now).hours > (this.city === 'yunpo' ? 0.4 : 23.4) && dateOf(sim.now).hours !== 24) { const h = dateOf(sim.now).hours; if (h < 5.5 || h >= 23.4) { this.ev.note(SAY.clear[this.city]); this.up(); return; } }
    // French gates open by themselves for people leaving.
    if (this.city === 'clervanne' && !me.flap && at.u < GATES && at.u > GATES - 1.6 && me.from !== null && f > 0.2) this.pass(LANES.reduce((a, b, k) => (Math.abs(b - at.w) < Math.abs(LANES[a] - at.w) ? k : a), 0), clock);
    for (let k = 0; k < T.length; k++) { const t = T[k]; if (t.dock !== me.station) { if (t.phase === 'run' && t.next === me.station && t.left < 9 && me.told !== `in${k}` && at.u < GATES) { me.told = `in${k}`; const S = line.stations, end = t.next === (t.dir > 0 ? n - 1 : 0); this.ev.say(announce(this.city, 'coming', S[me.station].name, { to: S[end ? (t.dir > 0 ? 0 : n - 1) : t.dir > 0 ? n - 1 : 0].name }), 'metro'); } continue; }
      if (t.doors > 0.6 && at.w * t.across > HALF - 0.55 && r * t.across > 0.3 && DOORS.some(d => Math.abs(d - at.u) < 0.85)) { me.car = k; me.at = { u: at.u, w: -t.across * 0.8 }; me.told = ''; sim.vehicles.get(this.id(k))!.riders.push(PLAYER); me.station = null; return; } }
  }
  private alight(station: number, t: TrainAt): void { const { me, sim } = this, v = sim.vehicles.get(this.id(me.car!))!; v.riders = v.riders.filter(r => r !== PLAYER); const u = DOORS.reduce((a, b) => (Math.abs(b - me.at.u) < Math.abs(a - me.at.u) ? b : a)), p = this.world(station, { u, w: t.across * (HALF - 0.6) }); me.car = null; me.station = station; me.told = ''; Object.assign(sim.player.pose, p); sim.player.doing = { act: 'stand', since: sim.now }; }
  down(i: number): boolean { const { me, sim } = this; if (!this.open()) { if (me.told !== 'shut') this.ev.note(SAY.closed[this.city]); me.told = 'shut'; return false; } this.walkers.stop(PLAYER); me.station = i; me.ticket = null; me.from = null; me.told = ''; const yaw = this.line.stations[i].frame.yaw; Object.assign(sim.player.pose, this.world(i, { u: HALL - 1.6, w: 0 }), { yaw: yaw + Math.PI }); sim.player.place = null; sim.player.doing = { act: 'stand', since: sim.now }; return true; }
  up(): void { const { me, sim } = this; const i = me.station!; me.station = null; me.from = null; me.ticket = null; me.told = ''; Object.assign(sim.player.pose, this.street(i), { yaw: this.line.stations[i].mouth.yaw }); sim.player.doing = { act: 'stand', since: sim.now }; }
  private pass(k: number, clock: number): void { const { me } = this; if (me.flap) this.flap(me.flap[0], me.flap[1], true); this.flap(me.station!, k, false); me.flap = [me.station!, k, clock + 3.2]; }
  /** At the gate, in either direction. Uses the best thing in the pockets: a card with credit, else a paper ticket. */
  gate(clock: number): { ok: boolean; note: LocalText } {
    const { me, sim } = this, c = this.city, F = FARE[c], at = this.local(me.station!, sim.player.pose), k = LANES.reduce((a, b, j) => (Math.abs(b - at.w) < Math.abs(LANES[a] - at.w) ? j : a), 0), mine = sim.carried(PLAYER);
    if (at.u > GATES) {
      const card = mine.find(i => i.type === 'card.transit' && Number(i.note ?? 0) >= F.card), paper = mine.find(i => i.type === 'ticket.metro'), child = mine.find(i => i.type === 'ticket.child');
      if (card) { card.note = String(Number(card.note) - F.card); me.ticket = 'card'; } else if (paper) { sim.use(paper.id, PLAYER); me.ticket = 'adult'; } else if (child) { sim.use(child.id, PLAYER); me.ticket = 'child'; } else return { ok: false, note: mine.some(i => i.type === 'card.transit') ? SAY.lowCard[c] : SAY.noTicket[c] };
      me.from = me.station; this.pass(k, clock); return { ok: true, note: me.ticket === 'child' ? SAY.child[c] : SAY.beep[c] };
    }
    this.pass(k, clock); if (c === 'yunpo' && (me.ticket === 'adult' || me.ticket === 'child')) me.deposit = true; this.inspect(0.45); return { ok: true, note: SAY.beep[c] };
  }
  private inspect(p: number): void { const t = this.me.ticket; if ((t === 'child' || t === 'none') && this.rng().chance(p)) this.ev.fine(t === 'child' ? 'child' : 'fare'); this.me.ticket = null; }
  jump(clock: number): void { const { me, sim } = this, at = this.local(me.station!, sim.player.pose), k = LANES.reduce((a, b, j) => (Math.abs(b - at.w) < Math.abs(LANES[a] - at.w) ? j : a), 0), going = at.u > GATES; Object.assign(sim.player.pose, this.world(me.station!, { u: GATES + (going ? -1.3 : 1.3), w: LANES[k] })); void clock; sim.bus.emit('law.broken', { by: PLAYER, what: 'act.ride_without_ticket', place: this.place(me.station!), at: { ...sim.player.pose } }); if (going) { me.from = me.station; me.ticket = 'none'; if (this.rng().chance(0.3)) { this.ev.fine('fare'); me.ticket = 'adult'; } } }
  buy(what: 'adult' | 'child' | 'card' | 'top', n: number): { ok: boolean; note: LocalText } {
    const { sim } = this, c = this.city, F = FARE[c], cost = what === 'adult' ? (F.single + F.deposit) * n : what === 'child' ? (F.child + F.deposit) * n : what === 'card' ? F.blank : n, place = this.place(this.me.station ?? 0); const card = sim.carried(PLAYER).find(i => i.type === 'card.transit'); if (what === 'top' && !card) return { ok: false, note: SAY.noTicket[c] };
    if (!sim.pay(PLAYER, place, cost, what === 'top' ? 'act.top_up' : 'act.buy')) return { ok: false, note: SAY.noMoney[c] };
    if (what === 'top') card!.note = String(Number(card!.note ?? 0) + n); else sim.make(what === 'card' ? 'card.transit' : what === 'child' ? 'ticket.child' : 'ticket.metro', what === 'card' ? 1 : n, PLAYER, { in: 'person', id: PLAYER }, what === 'card' ? '0' : undefined); return { ok: true, note: SAY.beep[c] };
  }
  refund(): boolean { if (!this.me.deposit) return false; this.me.deposit = false; return this.sim.pay(null, PLAYER, FARE[this.city].deposit, 'act.refund'); }
  save(): Json { return { riders: this.riders, me: this.me } as unknown as Json; }
  load(d: Json): void { const s = d as unknown as { riders: Rider[]; me: Mine }; this.riders = s.riders; this.me = s.me; if (this.me.flap) this.flap(this.me.flap[0], this.me.flap[1], false); }
}
