import { clamp, DAY, defineModule, dist, meaning, PLAYER, RATE, type LocalText, type Meaning, type Money, type Offer, type Person, type PersonId, type Place, type PlaceId, type Ref, type Response, type Rng, type Vec3, type Vehicle, type VehicleId } from '../core';
import { Driving, type Wheel } from './drive';
import { BUS_NAME, busLine, type BusStop, type Metro, untilTrain } from './lines';
import { Underground } from './metro';
import { along, Roads } from './roads';
import { announce, arrived, DRIVER, FARE, FINE, goingTo, SAY, type Offence } from './text';
import { SIZE, Traffic, type Agent } from './traffic';
import { BIKE, PACE, Walkers } from './walk';

declare module '../core/contracts/events' { interface EventMap {
  /** An announcement or a driver's words that the player can hear. */ 'transit.said': { text: LocalText; kind: 'metro' | 'bus' | 'taxi' };
  'vehicle.horn': { vehicle: VehicleId }; 'vehicle.bump': { force: number; what: 'wall' | 'vehicle' | 'person' }; 'vehicle.returned': { vehicle: VehicleId }; 'camera.flash': { edge: number };
  'ride.started': { who: PersonId; vehicle: VehicleId; as: 'driver' | 'rider' }; 'ride.ended': { who: PersonId; vehicle: VehicleId };
} }
declare module '../core/contracts/services' { interface ServiceMap { /** src/move: roads, lights, lines and the vehicle the player is in. */ traffic: TrafficService } }
export interface TrafficService {
  roads: Roads; metro: Metro; buses: { name: LocalText; stops: BusStop[] }; underground: Underground; agents: Traffic; driving: Driving;
  /** Seconds of motion so far. Lights and trains run on this, so they keep an ordinary pace while the city clock runs ten times faster. */ clock(): number;
  /** Hands on the wheel. */ steer(w: Partial<Wheel>): void;
  /** Where the taxi the player sits in is going. */ taxi(): { vehicle: VehicleId; to: Place | null; meter: Money } | null;
  /** Ask the taxi the player sits in to go somewhere. */ goTo(to: PlaceId): boolean;
  /** Buy from the machine in the station. */ ticket(what: 'adult' | 'child' | 'card' | 'top', n: number): { ok: boolean; note: LocalText };
  cameras(): { x: number; z: number; yaw: number; limit: number }[];
  /** Where a vehicle was one step ago, for drawing between steps. */ before(id: VehicleId): { x: number; y: number; z: number; yaw: number } | null;
  /** City minutes until the next train each way. */ board(station: number): { to: LocalText; minutes: number }[];
}

/** Everyone's walking, vehicles, buses, taxis and the metro. */
export default defineModule({ id: 'move', setup(reg) {
  const { sim } = reg, city = sim.city, ko = city === 'yunpo', ok = { ok: true } as const, no = (why: string, note?: LocalText) => ({ ok: false as const, why, ...(note ? { note } : {}) });
  let roads: Roads | null = null, rng: Rng, clock = 0, bus: { stops: BusStop[]; loop: { edge: number; dir: 1 | -1 }[] } = { stops: [], loop: [] };
  /** What the player owes, hire marks, the open taxi ride, the bell. */
  let st = { owed: [] as { money: Money; what: string }[], hire: [] as VehicleId[], taxi: null as { id: VehicleId; to: PlaceId | null; from: number; asked: number; dest: string } | null, bell: false, busAt: '' , home: [] as [VehicleId, Vec3 & { yaw: number }][] };
  const old = new Map<VehicleId, { x: number; y: number; z: number; yaw: number }>();
  const R = () => (roads ??= new Roads(sim.plan)), say = (text: LocalText, kind: 'metro' | 'bus' | 'taxi') => { sim.bus.emit('transit.said', { text, kind }); for (const t of sim.lang.tokens(text.text)) if (t.lemma) sim.bus.emit('word.met', { lemma: t.lemma, text: t.text, how: 'heard' }); }, note = (text: LocalText, tone: 'plain' | 'good' | 'bad' = 'plain') => sim.bus.emit('notice', { text, tone });
  const settle = () => { while (st.owed.length && sim.player.money >= st.owed[0].money) { const o = st.owed.shift()!; sim.pay(PLAYER, null, o.money, 'act.pay_fine'); } };
  const fine = (what: Offence) => { const f = FINE[city][what], p = sim.player; st.owed.push({ money: f.money, what }); settle(); note({ text: `${f.text} ${sim.lang.money(f.money)}`, en: `${f.en}, ${sim.lang.money(f.money)}` }, 'bad'); sim.bus.emit('law.broken', { by: PLAYER, what: `act.${what}`, place: p.place, at: { x: p.pose.x, y: p.pose.y, z: p.pose.z } }); sim.bus.emit('law.fined', { who: PLAYER, money: f.money, what: `act.${what}` }); };
  const charge = (money: number, why: 'act.repair' | 'act.hire') => { if (!sim.pay(PLAYER, null, money, why)) st.owed.push({ money, what: why }); };

  const walkers = new Walkers(sim, R, (who, a, b, goal) => metro.enter(who, a, b, goal)), metro = new Underground(sim, R, () => rng, walkers, { say, fine, note });
  const aboard = (id: VehicleId): boolean => drive.me.id === id;
  const traffic: Traffic = new Traffic(sim, R, () => rng, () => bus.stops, {
    honk: id => sim.bus.emit('vehicle.horn', { vehicle: id }),
    bus: a => { const s = bus.stops[a.call], v = sim.vehicles.get(a.id)!; return !!s && ((aboard(a.id) && st.bell) || a.hold > 0 || (!aboard(a.id) && !sim.player.place && dist(sim.player.pose, s.pose) < 7) || [...sim.people.values()].some(p => p.doing.act === 'wait_bus' && dist(p.pose, s.pose) < 6) || (!aboard(a.id) && (Math.floor(v.pose.x) + a.call) % 3 === 0 && dist(v.pose, sim.player.pose) > 60)); },
    called: (a, i) => { if (!aboard(a.id)) return; st.bell = false; if (sim.skipping) sim.wake(); const s = bus.stops[i], n = bus.stops[(i + 1) % bus.stops.length]; say(announce(city, 'busStop', s.name, ko ? { to: n.name } : {}), 'bus'); st.busAt = s.id; },
    arrived: a => { if (st.taxi?.id !== a.id || !aboard(a.id)) return; if (sim.skipping) sim.wake(); say(arrived(city, sim.lang.money(fareNow())), 'taxi'); st.taxi.asked = -1; a.hold = 1e6; },
  });
  const drive: Driving = new Driving(sim, R, () => rng, traffic, {
    fine, charge, note: (k, tone = 'plain') => note(SAY[k][city], tone), rate: k => (k === 'bicycle' ? FARE[city].bicycle : k === 'scooter' ? FARE[city].scooter : FARE[city].car), horn: id => sim.bus.emit('vehicle.horn', { vehicle: id }), bump: (force, what) => sim.bus.emit('vehicle.bump', { force, what }),
    dodge: p => { if (p.doing.act !== 'dodge') p.doing = { act: 'dodge', since: sim.now }; },
    startle: (p, hit) => { sim.service('mind').sway(p.id, PLAYER, { like: hit ? -0.35 : -0.08, trust: hit ? -0.3 : -0.05 }, 'act.drive_badly'); sim.service('mind').remember(p.id, { at: sim.now, about: [PLAYER], what: { pred: 'act.drive_badly', who: { ref: 'person', id: PLAYER } }, by: PLAYER, place: null, how: 'saw', weight: hit ? 0.8 : 0.3, feel: hit ? -0.8 : -0.3, sure: 1 }); if (hit) sim.service('talk').say(p.id, DRIVER.angry[city].text, { to: [PLAYER], meaning: meaning({ act: 'complain', prop: { pred: 'act.drive_badly', who: { ref: 'you' } } }, { courtesy: -0.4, warmth: -0.6 }) }); },
  });
  const fareNow = (): Money => { const t = st.taxi; if (!t) return 0; const [flag, km] = FARE[city].taxi, d = t.from; return ko ? Math.round((flag + (d / 1000) * km * 4) / 100) * 100 : Math.round((flag + (d / 1000) * km * 4) / 10) * 10; };

  // ---------- The fleet ----------
  const make = (id: VehicleId, kind: Vehicle['kind'], pose: Vehicle['pose'], look: number, owner: Vehicle['owner'] = null): Vehicle => { const v: Vehicle = { id, kind, owner, pose, speed: 0, driver: null, riders: [], look, fuel: 0.8 }; sim.vehicles.set(id, v); return v; };
  const fleet = () => {
    const r = R(), plan = sim.plan, lanes = r.drive.filter(e => r.length(e.id) > 30), g = sim.rng.fork('fleet'), taken: { x: number; z: number }[] = [], put = (p: { x: number; z: number }, gap: number) => !taken.some(q => dist(p, q) < gap) && !!taken.push(p);
    for (let i = 0, n = 0; n < 22 && i < 400; i++) { const e = g.pick(lanes), at = { edge: e.id, dir: g.chance(0.5) ? 1 as const : -1 as const }, l = r.lane(at), s = g.range(5, l.len - 5), p = along(l, s); if (l.len < 14 || !put(p, 16)) continue; const van = g.chance(0.22), v = make(`v:car${++n}`, van ? 'van' : 'car', { ...p, y: plan.heightAt(p.x, p.z) }, g.int(1, 1e9)); traffic.add(v.id, 'car', at, s); }
    bus = busLine(plan, r); const fleetSize = clamp(Math.round(bus.loop.reduce((n, q) => n + r.length(q.edge), 0) / 900), 3, 6); if (bus.loop.length > 4) for (let k = 0; k < fleetSize; k++) { const i = Math.floor((k * bus.stops.length) / fleetSize), s = bus.stops[i], v = make(`v:bus${k + 1}`, 'bus', { ...along(r.lane(s.at), 0), y: 0 }, k), a = traffic.add(v.id, 'bus', s.at, Math.max(5, s.s - 10)); a.call = i; a.leg = s.leg; keepLoop(a); }
    // Taxis start at the station.
    const near = lanes.filter(e => e.kind === 'avenue').map(e => ({ e, d: dist(along(r.lane({ edge: e.id, dir: 1 }), 12), plan.brief.arrival) })).filter(q => r.length(q.e.id) > 30).sort((a, b) => a.d - b.d)[0]; for (let k = 0; k < 3; k++) { const at = { edge: near.e.id, dir: k % 2 ? 1 as const : -1 as const }, l = r.lane(at), v = make(`v:taxi${k + 1}`, 'taxi', { ...along(l, 0), y: 0 }, k), a = traffic.add(v.id, 'taxi', at, k === 0 ? Math.min(l.len - 4, 14) : 5); a.hold = k === 0 ? 240 : 0; chauffeur(v, k, g); }
    // Parked: residents' cars on the avenues, and things to hire near stations and squares.
    const edgeSpots = (kinds: string[], off: (e: (typeof plan.edges)[number]) => number, step: number) => plan.edges.filter(e => kinds.includes(e.kind)).flatMap(e => { const a = plan.nodes[e.a], b = plan.nodes[e.b], len = dist(a, b), yaw = Math.atan2(b.x - a.x, b.z - a.z), out: { x: number; z: number; yaw: number }[] = [], m = (r.junctions.get(e.a)?.r ?? 6) + 5, m1 = (r.junctions.get(e.b)?.r ?? 6) + 5; for (let t = m; t < len - m1; t += step) for (const side of [1, -1]) { const o = off(e) * side; out.push({ x: a.x + Math.sin(yaw) * t - Math.cos(yaw) * o, z: a.z + Math.cos(yaw) * t + Math.sin(yaw) * o, yaw: side > 0 ? yaw : yaw + Math.PI }); } return out; });
    const rank = along(r.lane({ edge: near.e.id, dir: -1 }), Math.min(r.lane({ edge: near.e.id, dir: -1 }).len - 4, 14)), clear = (p: { x: number; z: number }) => dist(rank, p) > 11 && !bus.stops.some(s => dist(s.pose, p) < 13) && !metro.line.stations.some(s => dist(s.mouth, p) < 7.5) && !plan.waterAt(p.x, p.z);
    let n = 0; for (const p of g.shuffle(edgeSpots(['avenue'], e => e.width / 2 - 1.05, 6.4))) if (n < 46 && clear(p) && put(p, 5.6)) make(`v:park${++n}`, g.chance(0.15) ? 'van' : 'car', { ...p, y: plan.heightAt(p.x, p.z) }, g.int(1, 1e9));
    const steps = [...plan.doors.values()].filter(d => d.a === null).map(d => d.at), walks = g.shuffle(edgeSpots(['avenue', 'street', 'quay'], e => e.width / 2 + 0.45, 1.6)).filter(p => clear(p) && !steps.some(d => Math.abs(d.x - p.x) < 2.2 && Math.abs(d.z - p.z) < 2.2 && dist(d, p) < 2.2)); n = 0; for (const p of walks) if (n < 26 && put(p, 2.2)) make(`v:two${++n}`, g.chance(ko ? 0.65 : 0.35) ? 'scooter' : 'bicycle', { x: p.x, z: p.z, yaw: p.yaw + 0.25, y: plan.heightAt(p.x, p.z) }, g.int(1, 1e9));
    const hubs = [plan.brief.arrival, ...metro.line.stations.map(s => s.mouth)]; hubs.forEach((h, i) => { const two = walks.filter(p => dist(p, h) < 60).sort((a, b) => dist(a, h) - dist(b, h)); let k = 0; for (const p of two) if (k < (i ? 3 : 4) && put(p, 1.5)) { k++; const v = make(`v:hire${i}.${k}`, k % 3 === 0 ? 'scooter' : 'bicycle', { x: p.x, z: p.z, yaw: p.yaw + 0.25, y: plan.heightAt(p.x, p.z) }, 7); v.fuel = 1; st.hire.push(v.id); } });
    [...sim.vehicles.values()].filter(v => v.id.startsWith('v:park') && v.kind === 'car').sort((a, b) => dist(a.pose, plan.brief.arrival) - dist(b.pose, plan.brief.arrival)).filter((_, i) => i === 0 || i === 7 || i === 15 || i === 24).forEach(v => { v.look = 7; v.fuel = 1; st.hire.push(v.id); });
    for (const v of sim.vehicles.values()) if (!traffic.of(v.id) && v.kind !== 'metro') st.home.push([v.id, { ...v.pose }]);
  };
  const keepLoop = (a: Agent) => { if (a.way.length > 3) return; const L = bus.loop; if (a.leg === undefined) { const i = L.findIndex(q => q.edge === a.at.edge && q.dir === a.at.dir); if (i < 0) return; a.leg = i; a.way = []; } if (!a.way.length && !a.turn) { a.leg = (a.leg + 1) % L.length; a.next = L[a.leg]; } for (let k = 0; k < 8; k++) { a.leg = (a.leg + 1) % L.length; a.way.push(L[a.leg]); } };
  const NAMES = ko ? [['오', '병국', 'Oh Byeongguk'], ['남', '정숙', 'Nam Jeongsuk'], ['표', '대진', 'Pyo Daejin']] : [['Lacaze', 'Bernard', 'Bernard Lacaze'], ['Mendy', 'Awa', 'Awa Mendy'], ['Roussel', 'Patrice', 'Patrice Roussel']];
  const chauffeur = (v: Vehicle, k: number, g: Rng) => { const id: PersonId = `p:taxi${k + 1}`, n = NAMES[k]; sim.people.set(id, { id, name: { family: n[0], given: n[1], latin: n[2] }, sex: k === 1 ? 'f' : 'm', born: sim.now - g.int(44, 62) * 84 * DAY, look: g.int(1, 1e9), temper: { warm: g.range(0, 0.8), calm: g.range(0, 0.9), formal: 0.3, curious: 0.6, proud: 0, thrifty: 0.2 }, household: null, job: { place: 'pl:station.0', role: 'job.taxi_driver', shifts: Array(7).fill([0, 24]), wage: 0, since: sim.now }, needs: { fed: 0.9, rested: 0.9, health: 1, mood: 0.7, warmth: 0.9, clean: 0.9, company: 0.6 }, money: ko ? 80000 : 6000, pose: { ...v.pose }, place: null, floor: 0, doing: { act: 'drive', since: sim.now, vehicle: v.id }, speaks: { [sim.plan.lang]: 1 }, likes: [], dislikes: [] }); v.driver = id; };

  // ---------- Services ----------
  const driving = (id: PersonId) => id.startsWith('p:taxi') && sim.people.get(id)?.doing.vehicle, bikes = (p: Person) => [...sim.vehicles.values()].find(v => v.owner === p.id && v.kind === 'bicycle');
  reg.service('move', {
    go(who, to, opt) {
      if (driving(who) || (who === PLAYER && (drive.me.id || metro.me.car !== null))) return false; const p = sim.person(who), r = metro.riders.find(r => r.who === who); if (r) { r.goal = to; return true; } if (p.pose.y > 200) return false;
      const end = typeof to === 'string' ? walkers.center(to) : to; if (who !== PLAYER && (opt?.by === 'transit' || (!opt?.by && dist(p.pose, end) > (sim.player.pose.y > 200 ? 170 : 290)))) { const v = metro.plan(p.pose, end); if (v) { const m = metro.street(v.a); return walkers.go(who, m, { via: { ...v, goal: to } }); } }
      return walkers.go(who, to, { run: opt?.run });
    },
    ahead: (who, seconds) => walkers.ahead(who, seconds), stop: who => walkers.stop(who), isMoving: who => walkers.trips.has(who) || metro.has(who) || !!driving(who),
    travel(a, b, by) { if (by === 'transit') { const c = (q: PlaceId | Vec3) => (typeof q === 'string' ? walkers.center(q) : q), v = metro.plan(c(a), c(b)); if (v) { const S = metro.line.stations; return walkers.travel(c(a), S[v.a].mouth, PACE) + walkers.travel(S[v.b].mouth, c(b), PACE) + (75 + Math.abs(S[v.a].s - S[v.b].s) / 9) * RATE.live; } } return walkers.travel(a, b, by === 'car' ? 7 : by === 'bicycle' ? BIKE : PACE); },
    vehicleOf: who => (who === PLAYER ? drive.me.id ?? (metro.me.car !== null ? metro.id(metro.me.car) : null) : sim.people.get(who)?.doing.vehicle ?? null),
  });
  void bikes;
  const service: TrafficService = {
    get roads() { return R(); }, get metro() { return metro.line; }, get buses() { return { name: BUS_NAME[city], stops: bus.stops }; }, underground: metro, agents: traffic, driving: drive, clock: () => clock, steer: w => void Object.assign(drive.wheel, w), before: id => old.get(id) ?? null,
    taxi: () => (st.taxi && aboard(st.taxi.id) ? { vehicle: st.taxi.id, to: st.taxi.to ? sim.place(st.taxi.to) : null, meter: fareNow() } : null),
    goTo(to) { const t = st.taxi, a = t && traffic.of(t.id); if (!t || !a || !aboard(t.id)) return false; const p = sim.place(to), d = sim.plan.doors.get(p.doors[0]), at = d?.at ?? walkers.center(to); a.hold = 0; if (!traffic.send(a, at)) { say(DRIVER.noRoad[city], 'taxi'); return false; } t.to = to; t.asked = 1; say(goingTo(city, p.name.text ? p.name : { text: '거기', en: 'there' }), 'taxi'); return true; },
    ticket: (w, n) => metro.buy(w, n), cameras: () => drive.cameras.map(c => { const e = sim.plan.edges[c.edge], a = sim.plan.nodes[e.a], b = sim.plan.nodes[e.b], yaw = Math.atan2(b.x - a.x, b.z - a.z), o = e.width / 2 + 0.4; return { x: a.x + (b.x - a.x) * c.t - Math.cos(yaw) * o, z: a.z + (b.z - a.z) * c.t + Math.sin(yaw) * o, yaw, limit: c.limit }; }),
    board: i => { const S = metro.line.stations, l: { to: LocalText; minutes: number }[] = []; for (const d of [1, -1] as const) { const end = d > 0 ? S.length - 1 : 0; if (i !== end) l.push({ to: S[end].name, minutes: Math.round((untilTrain(metro.line, i, d, clock) * RATE.live) / 60) }); } return l; },
  };
  reg.service('traffic', service);

  // ---------- Time ----------
  reg.system({ id: 'move', order: 500,
    init() { rng = sim.rng.fork('move'); roads = null; clock = 0; st = { owed: [], hire: [], taxi: null, bell: false, busAt: '', home: [] }; traffic.agents = []; traffic.stray = []; metro.init(); drive.init(); fleet(); },
    step(s) {
      const dt = s.gdt > 5 ? s.gdt / RATE.live : s.dt, was = drive.me.id && sim.vehicles.get(drive.me.id), x = was ? was.pose.x : 0, z = was ? was.pose.z : 0; clock += dt; for (const v of sim.vehicles.values()) { let o = old.get(v.id); if (!o) old.set(v.id, (o = { ...v.pose })); if (Math.abs(o.x - v.pose.x) + Math.abs(o.z - v.pose.z) < 1e-9 && o.yaw === v.pose.yaw && o.y === v.pose.y) continue; o.x = v.pose.x; o.y = v.pose.y; o.z = v.pose.z; o.yaw = v.pose.yaw; } walkers.step(dt, clock, sim.player.pose); traffic.step(dt, clock); for (const a of traffic.agents) if (a.role === 'bus') keepLoop(a);
      drive.step(dt, clock); metro.step(dt, clock); if (st.taxi && was && was.id === st.taxi.id) st.taxi.from += Math.hypot(was.pose.x - x, was.pose.z - z);
      for (const v of sim.vehicles.values()) if (v.kind === 'taxi' && v.driver && v.driver !== PLAYER) { const p = sim.people.get(v.driver); if (p) { Object.assign(p.pose, drive.seat(v, 'driver'), { yaw: v.pose.yaw }); p.place = null; if (p.doing.act !== 'drive') p.doing = { act: 'drive', since: sim.now, vehicle: v.id }; } }
      if (st.taxi && aboard(st.taxi.id) && st.taxi.asked === 0 && clock > 0) { st.taxi.asked = 1; say(DRIVER.where[city], 'taxi'); }
    },
    minute() { settle(); for (const s of [...traffic.stray]) if (s[1] > 55 && dist(sim.vehicles.get(s[0])!.pose, sim.player.pose) > 14) { traffic.stray = traffic.stray.filter(q => q !== s); home(s[0]); note(SAY.towed[city], 'bad'); fine('towed'); } },
    save: () => ({ clock, st, rng: rng.state, walk: walkers.save(), traffic: traffic.save(), drive: drive.save(), metro: metro.save() }) as never,
    load(d) { const s = d as unknown as { clock: number; st: typeof st; rng: number[]; walk: never; traffic: never; drive: never; metro: never }; clock = s.clock; st = s.st; rng.state = s.rng; walkers.load(s.walk); traffic.load(s.traffic); drive.load(s.drive); metro.load(s.metro); },
  });
  const home = (id: VehicleId) => { const h = st.home.find(q => q[0] === id), v = sim.vehicles.get(id); if (h && v) { Object.assign(v.pose, h[1]); v.speed = 0; } };
  reg.on('vehicle.returned', e => home(e.vehicle));

  // ---------- Doing ----------
  reg.concepts([{ id: 'act.drive_badly', en: 'drive dangerously' }, { id: 'act.ride', en: 'take the bus or metro' }, { id: 'act.top_up', en: 'top up a travel card' }, { id: 'act.pay_fine', en: 'pay a fine' }, { id: 'act.repair', en: 'pay for a repair' }, { id: 'act.hire', en: 'hire' }, { id: 'act.refund', en: 'get money back' }, { id: 'act.cycle', en: 'cycle' }, { id: 'act.ride_without_ticket', en: 'travel without a ticket' }, { id: 'job.taxi_driver', en: 'taxi driver' }, { id: 'item.ticket', en: 'ticket' }, { id: 'item.travel_card', en: 'travel card', isA: 'item.ticket' }, ...(Object.keys(FINE.yunpo) as Offence[]).map(k => ({ id: `act.${k}` as const, en: FINE.yunpo[k].en }))]);
  const F = FARE[city]; reg.items([{ id: 'ticket.metro', concept: 'item.ticket', name: ko ? { text: '1회용 승차권', en: 'single ticket' } : { text: 'ticket', en: 'single ticket' }, price: F.single + F.deposit, unit: 'ticket', size: [0.085, 0.001, 0.054], tags: ['transit'] }, { id: 'ticket.child', concept: 'item.ticket', name: ko ? { text: '어린이 승차권', en: 'child’s ticket' } : { text: 'ticket enfant', en: 'child’s ticket' }, price: F.child + F.deposit, unit: 'ticket', size: [0.085, 0.001, 0.054], tags: ['transit'] }, { id: 'card.transit', concept: 'item.travel_card', name: ko ? { text: '교통카드', en: 'travel card' } : { text: 'carte de transport', en: 'travel card' }, price: F.blank, unit: 'piece', size: [0.085, 0.001, 0.054], tags: ['transit'] }]);

  const gap = (v: Vehicle, p: Vec3) => { const s = Math.sin(v.pose.yaw), c = Math.cos(v.pose.yaw), dx = p.x - v.pose.x, dz = p.z - v.pose.z, k = SIZE[v.kind]; return Math.hypot(Math.max(0, Math.abs(dx * s + dz * c) - k.l / 2), Math.max(0, Math.abs(dx * c - dz * s) - k.w / 2)); };
  const loose = (v: Vehicle) => v.owner === PLAYER || st.hire.includes(v.id), unlocked = (v: Vehicle) => (v.kind === 'bicycle' ? v.look % 3 === 0 : v.look % 4 === 0);
  const fareBus = (): boolean => { const card = sim.carried(PLAYER).find(i => i.type === 'card.transit' && Number(i.note ?? 0) >= F.bus); if (card) { card.note = String(Number(card.note) - F.bus); return true; } return sim.pay(PLAYER, null, F.bus, 'act.ride'); };
  reg.action('board', (p, a, next) => {
    const v = sim.vehicles.get(a.vehicle); if (!v) return next(); if (p.id !== PLAYER) return no('not_yours'); if (drive.me.id) return no('busy'); if (gap(v, p.pose) > 2.4) return no('too_far'); const ag = traffic.of(v.id); walkers.stop(PLAYER);
    if (a.as === 'rider') { if (!ag || Math.abs(ag.v) > 0.6) return no('moving'); if (ag.role === 'bus') { if (!fareBus()) return no('no_money', SAY.noMoney[city]); drive.start(v, 'rider'); st.bell = false; note(SAY.beep[city]); ag.hold = Math.max(ag.hold, 2.5); } else if (ag.role === 'taxi') { if (st.taxi && aboard(st.taxi.id)) return no('busy'); drive.start(v, 'rider'); ag.hold = 1e6; ag.goal = null; ag.way = []; st.taxi = { id: v.id, to: null, from: 0, asked: 0, dest: '' }; } else return no('not_yours'); sim.bus.emit('ride.started', { who: p.id, vehicle: v.id, as: 'rider' }); return ok; }
    if (ag || v.driver || !drive.spec(v)) return no('not_yours'); let hire = false, joy = 0;
    if (v.owner !== PLAYER) { if (st.hire.includes(v.id)) { const [start] = v.kind === 'bicycle' ? F.bicycle : v.kind === 'scooter' ? F.scooter : F.car; if (!sim.pay(PLAYER, null, start, 'act.hire')) return no('no_money', SAY.noMoney[city]); hire = true; } else if (!unlocked(v)) return no('locked', SAY.locked[city]); else { joy = 70 + rng.range(0, 60); sim.bus.emit('law.broken', { by: PLAYER, what: 'act.joyride', place: null, at: { ...p.pose } }); } }
    drive.start(v, 'driver', { hire, joy }); sim.bus.emit('ride.started', { who: p.id, vehicle: v.id, as: 'driver' }); return ok;
  });
  reg.action('alight', (p, _a, next) => {
    if (p.id !== PLAYER) return next(); if (metro.me.car !== null) return no('moving'); const id = drive.me.id, v = id && sim.vehicles.get(id); if (!id || !v) return no('on_foot'); if (Math.abs(v.speed) > 2.2) return no('moving'); const ag = traffic.of(id);
    if (st.taxi?.id === id) { const m = st.taxi.from > 4 || st.taxi.to ? fareNow() : 0; if (m && !sim.pay(PLAYER, v.driver, m, 'act.ride')) { st.owed.push({ money: m, what: 'act.ride' }); note(SAY.noMoney[city], 'bad'); } st.taxi = null; if (ag) { ag.hold = 5; ag.goal = null; } } else if (ag?.role === 'bus') ag.hold = Math.max(ag.hold, 1.5);
    const as = drive.me.as; drive.finish(); if (as === 'driver') { const n = R().nearest(v.pose), e = sim.plan.edges[n.edge]; if (n.d < e.width / 2 - 1.6 && v.kind !== 'bicycle') traffic.stray.push([id, 0]); st.home = st.home.map(h => (h[0] === id && n.d >= e.width / 2 - 1.6 && (loose(v)) ? [id, { ...v.pose }] : h)); } sim.bus.emit('ride.ended', { who: p.id, vehicle: id }); return ok;
  });
  reg.action('use', (p, a, next) => {
    if (p.id !== PLAYER) return next();
    if (a.use === 'bell') { if (!drive.me.id?.startsWith('v:bus')) return no('not_here'); st.bell = true; sim.bus.emit('transit.said', { text: SAY.belled[city], kind: 'bus' }); return ok; }
    if (a.use === 'fill') { const v = sim.vehicles.get(a.furniture as VehicleId), cost = v ? Math.round((1 - v.fuel) * (ko ? 60 : 55)) * (ko ? 1000 : 100) : 0; if (!v) return no('no_item'); if (!sim.pay(PLAYER, a.place, cost, 'act.buy')) return no('no_money', SAY.noMoney[city]); v.fuel = 1; return ok; }
    if (!a.place.startsWith('pl:metro.')) return next(); const i = metro.line.stations.findIndex(s => metro.place(s.i) === a.place);
    if (a.use === 'down') return metro.down(i) ? ok : no('closed', SAY.closed[city]); if (metro.here() === null) return no('too_far'); if (a.use === 'up') { metro.up(); return ok; } if (a.use === 'gate') { const g = metro.gate(clock); say(g.note, 'metro'); return g.ok ? ok : no('no_ticket', g.note); } if (a.use === 'refund') return metro.refund() ? ok : no('nothing'); if (a.use === 'machine') return ok; return next();
  });
  reg.action('mischief', (p, a, next) => { if (p.id !== PLAYER || a.what !== 'gate_jump') return next(); if (metro.here() === null) return no('too_far'); metro.jump(clock); return ok; });
  reg.action('gesture', (p, a, next) => { if (p.id === PLAYER && (a.what === 'hail' || a.what === 'wave')) { const t = freeTaxi(70); if (t) { traffic.send(t, p.pose); if (t.goal) t.stop = clamp(t.stop, 4, 1e4); } } return a.what === 'hail' ? ((p.doing = { act: 'wave', since: sim.now }), ok) : next(); });
  /** ride: from one station to another, all at once, for whoever would rather not watch. */
  reg.action('ride', (p, a, next) => { const S = metro.line.stations, i = S.findIndex(s => s.id === a.from), j = S.findIndex(s => s.id === a.to); if (i < 0 || j < 0) return next(); if (!metro.open()) return no('closed', SAY.closed[city]); if (dist(p.pose, S[i].mouth) > 12 && metro.here() !== i) return no('too_far'); if (!sim.pay(p.id, null, F.single, 'act.ride')) return no('no_money', SAY.noMoney[city]); const q = metro.street(j); Object.assign(p.pose, q, { yaw: S[j].mouth.yaw }); metro.me.station = null; if (p.id === PLAYER) sim.skipTo(sim.now + (60 + Math.abs(S[i].s - S[j].s) / 9) * RATE.live); return ok; });
  const freeTaxi = (r: number) => traffic.agents.filter(a => a.role === 'taxi' && !sim.vehicles.get(a.id)!.riders.length && dist(sim.vehicles.get(a.id)!.pose, sim.player.pose) < r).sort((a, b) => dist(sim.vehicles.get(a.id)!.pose, sim.player.pose) - dist(sim.vehicles.get(b.id)!.pose, sim.player.pose))[0];

  reg.offers(p => {
    const out: Offer[] = [], at = { x: p.pose.x, y: p.pose.y, z: p.pose.z }, offer = (id: string, k: keyof typeof SAY, action: Offer['action'], rank: number, where: Vec3 = at) => out.push({ id: `move.${id}`, label: SAY[k][city], action, at: where, rank });
    const cur = drive.me.id && sim.vehicles.get(drive.me.id);
    if (cur) {
      const ag = traffic.of(cur.id), slow = Math.abs(cur.speed) < 1.2; if (ag?.role === 'bus') { if (slow) offer('out', 'out', { do: 'alight' }, ag.hold > 0 ? 9 : 7.5); if (!st.bell && !(ag.hold > 0)) offer('bell', 'bell', { do: 'use', place: 'pl:bus', furniture: cur.id, use: 'bell' }, 7); }
      else if (ag?.role === 'taxi') { if (st.taxi?.to && st.taxi.asked === 1) offer('skip', 'skip', { do: 'wait', until: sim.now + 3 * 3600 }, 8); if (slow && (st.taxi?.asked === -1 || !st.taxi?.to)) offer('out', 'out', { do: 'alight' }, st.taxi?.asked === -1 ? 9 : 3); }
      else if (slow) { offer('out', 'out', { do: 'alight' }, 6); if (cur.fuel < 0.6) { const w = [...sim.plan.places.values()].find(q => q.kind === 'workshop' && q.doors[0] && dist(sim.plan.doors.get(q.doors[0])!.at, cur.pose) < 12); if (w) offer('fill', 'fill', { do: 'use', place: w.id, furniture: cur.id, use: 'fill' }, 7); } } return out;
    }
    const s = metro.here(); if (s !== null) {
      const q = metro.local(s, p.pose), pl = metro.place(s), pt = (u: number, w: number) => metro.world(s, { u, w }); if (Math.abs(q.u - 26.5) < 2.3) { if (!metro.me.flap) { offer('gate', 'gateIn', { do: 'use', place: pl, furniture: 'gate', use: 'gate' }, 7, pt(26.5, q.w)); if (q.u > 26.5) offer('jump', 'jump', { do: 'mischief', what: 'gate_jump', to: pl }, 0.5, pt(26.5, q.w)); } } if (Math.hypot(q.u - 33.4, q.w - 3) < 2.2) offer('machine', 'machine', { do: 'use', place: pl, furniture: 'machine', use: 'machine' }, 8, pt(33.4, 3)); if (metro.me.deposit && q.u > 27 && q.u < 34 && q.w < 0) offer('refund', 'refund', { do: 'use', place: pl, furniture: 'refund', use: 'refund' }, 8); if (q.u > 36.5) offer('up', 'up', { do: 'use', place: pl, furniture: 'stairs', use: 'up' }, 5); return out;
    }
    if (p.pose.y > 200 || p.place) return out; for (const m of metro.line.stations) if (dist(p.pose, m.mouth) < 3.6) offer(`down${m.i}`, 'down', { do: 'use', place: metro.place(m.i), furniture: 'stairs', use: 'down' }, 6, m.mouth);
    let best: Vehicle | null = null, d = 1.5; for (const v of sim.vehicles.values()) { if (v.kind === 'metro' || v.driver === PLAYER || Math.abs(v.pose.x - p.pose.x) > 8 || Math.abs(v.pose.z - p.pose.z) > 8) continue; const a = traffic.of(v.id), g = gap(v, p.pose) - (a && a.role !== 'car' ? 1 : 0); if (a?.role === 'car' || g > d) continue; d = g; best = v; }
    if (best) { const v = best, a = traffic.of(v.id); if (a) { if (Math.abs(a.v) < 0.5) offer('get', a.role === 'bus' ? 'bus' : 'taxi', { do: 'board', vehicle: v.id, as: 'rider' }, 8, v.pose); } else offer('get', v.owner === PLAYER ? (v.kind === 'car' || v.kind === 'van' ? 'drive' : 'ride') : st.hire.includes(v.id) ? (v.kind === 'bicycle' ? 'hireBike' : v.kind === 'scooter' ? 'hireScooter' : 'hireCar') : 'take', { do: 'board', vehicle: v.id, as: 'driver' }, loose(v) ? 4 : 0.4, v.pose); }
    else { const t = freeTaxi(32); if (t && t.v > 0.5) offer('hail', 'hail', { do: 'gesture', what: 'hail' }, 1.5, sim.vehicles.get(t.id)!.pose); } return out;
  });

  // ---------- Saying where to ----------
  const reply = (m: Meaning[] = []): Response => ({ say: m, do: [] });
  /** The place someone means: named, of a kind (the nearest), or spelled out in the sentence. */
  const find = (text: string, refs: Ref[]): Place | null => {
    const me = sim.player.pose, near = (l: Place[]) => l.sort((a, b) => dist(walkers.center(a.id), me) - dist(walkers.center(b.id), me))[0] ?? null, all = [...sim.plan.places.values()].filter(p => p.kind !== 'stairwell'), t = text.toLowerCase().replace(/[\s'’\-–]/g, '');
    for (const r of refs) { if (r.ref === 'place') return sim.place(r.id); if (r.ref === 'kind' && r.concept.startsWith('place.')) { const k = r.concept.slice(6), n = near(all.filter(p => p.kind === k)); if (n) return n; } }
    let best: Place | null = null, len = 1; for (const l of sim.plan.brief.landmarks) { const n = l.name.text.toLowerCase().replace(/^(le |la |les |l’|gare de )/, '').replace(/[\s'’\-–]/g, ''); if (n.length > len && t.includes(n)) { const p = all.find(p => p.name.text === l.name.text); if (p) { best = p; len = n.length; } } }
    for (const s of metro.line.stations) { const n = s.name.text.toLowerCase().replace(/[\s'’\-–]/g, ''); if (n.length > len && t.includes(n)) { best = sim.place(metro.place(s.i)); len = n.length; } }
    for (const p of all) { const n = p.kind === 'home' ? '' : p.name.text.toLowerCase().replace(/[\s'’\-–]/g, ''); if (n.length > len && t.includes(n)) { best = p; len = n.length; } } if (best) return best;
    const words: [RegExp, Place['kind']][] = ko ? [[/병원|의료원/, 'hospital'], [/역/, 'station'], [/시장/, 'market'], [/시청/, 'cityhall'], [/학교/, 'school'], [/약국/, 'pharmacy'], [/절/, 'worship'], [/등대/, 'wild']] : [[/h[oô]pital/, 'hospital'], [/gare/, 'station'], [/march[ée]|halles/, 'market'], [/mairie|h[oô]teldeville/, 'cityhall'], [/[ée]cole/, 'school'], [/pharmacie/, 'pharmacy'], [/[ée]glise/, 'worship'], [/ch[âa]teau/, 'wild']];
    for (const [re, k] of words) if (re.test(t)) { const n = near(all.filter(p => p.kind === k)); if (n) return n; } return null;
  };
  const refsIn = (x: unknown, out: Ref[] = []): Ref[] => { if (x && typeof x === 'object') { if ('ref' in x) out.push(x as Ref); for (const v of Object.values(x)) refsIn(v, out); } return out; };
  for (const kind of ['request', 'tell', 'ask', 'order'] as const) reg.reaction(kind, 90, h => { if (!st.taxi || h.from.id !== PLAYER || sim.vehicles.get(st.taxi.id)?.driver !== h.who.id || !aboard(st.taxi.id)) return null; if (st.taxi.dest === `${h.line.id}`) return reply(); const p = find(h.line.text, refsIn(h.act)); if (!p) return null; st.taxi.dest = `${h.line.id}`; service.goTo(p.id); return reply(); });
  /** The driver listens for a place name even when the rest of the sentence was lost. */
  reg.on('talk.said', ({ line }) => { const t = st.taxi; if (!t || line.by !== PLAYER || !aboard(t.id) || t.dest === `${line.id}`) return; const d = sim.vehicles.get(t.id)!.driver; if (!d || !line.to.includes(d)) return; t.dest = `${line.id}`; const p = find(line.text, refsIn(line.meaning)); if (p) service.goTo(p.id); else if (!t.to && line.meaning.acts.every(a => a.act !== 'greet' && a.act !== 'thank')) say(DRIVER.again[city], 'taxi'); });
} });
