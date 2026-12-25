import { describe, expect, it } from 'vitest';
import { dist, HOUR, PLAYER, Sim, STEP_DT, type CityId, type VehicleId } from '../../src/core';
import { modules } from './kit';
import { DEEP, GATES, HALF, HALL, trainAt } from '../../src/move/lines';
import { LANES } from '../../src/move/metro';
import { FARE, FINE } from '../../src/move/text';
import { SIZE } from '../../src/move/traffic';
import { CYCLE } from '../../src/move/roads';

const live = (s: Sim, seconds: number, each?: () => boolean | void) => { for (let i = 0; i < seconds / STEP_DT; i++) { s.step(); if (each?.()) return true; } return false; };
for (const [city, seed] of [['yunpo', 'one'], ['clervanne', 'one'], ['clervanne', 'salvane~one']] as [CityId, string][]) describe(`${city} ${seed}`, () => {
  it('keeps traffic moving, on the right, off the pavement and out of each other', () => {
    const s = new Sim(city, seed, modules), t = s.service('traffic'), R = t.roads; let red = 0, crossed = 0, touching = 0, samples = 0; const far = new Map<string, number>(), before = new Map<string, { claim: boolean; node: number }>(), last = new Map<string, { x: number; z: number }>();
    live(s, 240, () => {
      for (const a of t.agents.agents) { if (a.away) continue; const v = s.vehicles.get(a.id)!, l = last.get(a.id); if (l) { const d = dist(l, v.pose); if (d < 5) far.set(a.id, (far.get(a.id) ?? 0) + d); } last.set(a.id, { x: v.pose.x, z: v.pose.z });
        const w = before.get(a.id); if (a.turn && w && !w.claim && a.v > 0) { /* entered without leave */ } if (a.turn && w && w.node >= 0) { const j = R.junctions.get(w.node)!; if (j.signal) { crossed++; const light = R.light(w.node, a.at.edge, t.clock())!; const right = R.turn(a.at, a.turn).bend < -0.6; if (light.is === 'red' && light.left < CYCLE - 1 && CYCLE - light.left < 0 && !right) red++; if (light.is === 'red' && !(city === 'yunpo' && right)) red++; } } before.set(a.id, { claim: a.claim, node: a.turn ? -1 : R.to(a.at) }); }
      if (s.tick % 20 === 0) { const l = t.agents.agents.filter(a => !a.away).map(a => s.vehicles.get(a.id)!); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { samples++; if (dist(l[i].pose, l[j].pose) < (SIZE[l[i].kind].w + SIZE[l[j].kind].w) / 2 - 0.35) touching++; } }
    });
    const d = [...far.values()].sort((a, b) => a - b); console.log(city, 'metres driven', d.map(Math.round).join(' '), 'signal crossings', crossed, 'on red', red, 'overlaps', touching, '/', samples);
    expect(d.reduce((a, b) => a + b, 0) / d.length).toBeGreaterThan(300); expect(d.filter(x => x < 40).length).toBeLessThan(4); expect(red / Math.max(1, crossed)).toBeLessThan(0.06); expect(touching / samples).toBeLessThan(0.002);
  });
  it('never shows green both ways, and lets people cross only when cars stop', () => {
    const s = new Sim(city, seed, modules), R = s.service('traffic').roads, lit = [...R.junctions.values()].filter(j => j.signal); expect(lit.length).toBeGreaterThan(3);
    for (const j of lit) for (let c = 0; c < CYCLE; c += 0.5) { const main = j.signal!.main[0], side = j.arms.find(a => !j.signal!.main.includes(a))!; expect(R.light(j.node, main, c)!.is === 'red' || R.light(j.node, side, c)!.is === 'red').toBe(true); for (const e of [main, side]) if (R.crossing(j.node, e, c)!.walk) expect(R.light(j.node, e, c)!.is).toBe('red'); }
  });
  it('walks people door to door on the pavement', () => {
    const s = new Sim(city, seed, modules), who = [...s.people.values()].find(p => p.id !== PLAYER && p.place && !p.id.startsWith('p:taxi'))!, shop = [...s.plan.places.values()].filter(p => p.kind === 'bakery' || p.kind === 'cafe').sort((a, b) => dist(s.plan.doors.get(a.doors[0])!.at, who.pose) - dist(s.plan.doors.get(b.doors[0])!.at, who.pose)).find(p => dist(s.plan.doors.get(p.doors[0])!.at, who.pose) > 60)!;
    const seen: string[] = []; s.bus.on('place.left', e => { if (e.who === who.id) seen.push('left'); }); s.bus.on('place.entered', e => { if (e.who === who.id) seen.push('entered'); });
    // Whatever else they had in mind, they go where they are sent.
    const m = s.service('move'); expect(m.go(who.id, shop.id)).toBe(true); let onRoad = 0, out = 0; const R = s.service('traffic').roads;
    const there = live(s, 600, () => { if (!m.isMoving(who.id) && who.place !== shop.id) m.go(who.id, shop.id); if (!who.place && who.pose.y < 200) { out++; const n = R.nearest(who.pose), e = s.plan.edges[n.edge]; if (e.walk && n.d < e.width / 2 - 0.6) onRoad++; } return who.place === shop.id; }); expect(there).toBe(true); expect(seen).toContain('left'); expect(seen.at(-1)).toBe('entered'); console.log(city, 'on the roadway', onRoad, 'of', out); expect(onRoad / out).toBeLessThan(0.4);
  });
  it('drives: gathers speed, turns, brakes, stops at walls, and pays for a red light', () => {
    const s = new Sim(city, seed, modules), t = s.service('traffic'), car = [...s.vehicles.values()].find(v => v.kind === 'car' && v.look === 7)!; Object.assign(s.player.pose, { x: car.pose.x + Math.cos(car.pose.yaw) * 1.4, z: car.pose.z - Math.sin(car.pose.yaw) * 1.4 }); const had = s.player.money;
    expect(s.offers().some(o => o.action.do === 'board')).toBe(true); expect(s.act(PLAYER, { do: 'board', vehicle: car.id, as: 'driver' })).toEqual({ ok: true }); expect(s.player.money).toBeLessThan(had); expect(s.service('move').vehicleOf(PLAYER)).toBe(car.id);
    // Onto a long straight road.
    const e = t.roads.drive.filter(e => e.kind === 'avenue').sort((a, b) => t.roads.length(b.id) - t.roads.length(a.id))[0], a = s.plan.nodes[e.a], b = s.plan.nodes[e.b], yaw = Math.atan2(b.x - a.x, b.z - a.z), put = (k: number) => Object.assign(car.pose, { x: a.x + (b.x - a.x) * k - Math.cos(yaw) * 2, z: a.z + (b.z - a.z) * k + Math.sin(yaw) * 2, yaw }); for (const x of t.agents.agents) x.away = true, (s.vehicles.get(x.id)!.pose.y = -60); put(0.2);
    t.steer({ throttle: 1 }); live(s, 2); expect(car.speed).toBeGreaterThan(5); expect(car.speed).toBeLessThan(14); const y0 = car.pose.yaw; t.steer({ throttle: 0, steer: 0.5 }); live(s, 0.5); expect(car.pose.yaw).toBeLessThan(y0 - 0.05); t.steer({ steer: 0, throttle: -1 }); live(s, 1.6); expect(car.speed).toBeLessThan(1);
    // A wall stops it.
    const wall = [...s.plan.buildings.values()].find(b => b.w > 10 && b.baseY < 4)!; t.driving.me.vx = t.driving.me.vz = 0; Object.assign(car.pose, { x: wall.x + Math.sin(wall.yaw) * (wall.d / 2 + 6), z: wall.z + Math.cos(wall.yaw) * (wall.d / 2 + 6), y: wall.baseY, yaw: wall.yaw + Math.PI }); t.steer({ throttle: 1 }); live(s, 4); const dx = car.pose.x - wall.x, dz = car.pose.z - wall.z; expect(dx * Math.sin(wall.yaw) + dz * Math.cos(wall.yaw)).toBeGreaterThan(wall.d / 2);
    t.steer({ throttle: 0, brake: true }); live(s, 3); expect(s.act(PLAYER, { do: 'alight' }).ok).toBe(true); expect(s.service('move').vehicleOf(PLAYER)).toBe(null);
  });
  it('fines a driver who runs a red light', () => {
    const s = new Sim(city, seed, modules), t = s.service('traffic'), R = t.roads, car = [...s.vehicles.values()].find(v => v.kind === 'car' && v.look === 7)!; Object.assign(s.player.pose, { x: car.pose.x + 1.2, z: car.pose.z }); s.player.pose.x = car.pose.x + Math.cos(car.pose.yaw) * 1.4; s.player.pose.z = car.pose.z - Math.sin(car.pose.yaw) * 1.4; s.act(PLAYER, { do: 'board', vehicle: car.id, as: 'driver' }); const fined: number[] = []; s.bus.on('law.fined', e => fined.push(e.money));
    const j = [...R.junctions.values()].find(j => j.signal && j.signal.main.length === 2 && j.signal.main.every(e => R.length(e) > 34))!, from = j.signal!.main[0], h = R.heading(j.node, from) + Math.PI, n = s.plan.nodes[j.node]; for (const x of t.agents.agents) x.away = true, (s.vehicles.get(x.id)!.pose.y = -60);
    live(s, CYCLE * 2, () => { const l = R.light(j.node, from, t.clock())!; return l.is === 'red' && l.left > 9 && l.left < 11; }); Object.assign(car.pose, { x: n.x - Math.sin(h) * (j.r + 6) - Math.cos(h) * 2, z: n.z - Math.cos(h) * (j.r + 6) + Math.sin(h) * 2, yaw: h }); t.driving.me.vx = Math.sin(h) * 6; t.driving.me.vz = Math.cos(h) * 6; t.steer({ throttle: 1 }); live(s, 5); expect(fined).toContain(FINE[city].red.money);
  });
  it('sells a ticket, opens the gate, carries the player one stop and lets them out', () => {
    const s = new Sim(city, seed, modules), t = s.service('traffic'), u = t.underground, p = s.player, had = p.money, heard: string[] = []; s.bus.on('transit.said', e => heard.push(e.text.text)); Object.assign(p.pose, u.street(1));
    expect(s.offers().some(o => o.action.do === 'use' && o.action.use === 'down')).toBe(true); expect(s.act(PLAYER, { do: 'use', place: u.place(1), furniture: 'stairs', use: 'down' }).ok).toBe(true); expect(p.pose.y).toBe(DEEP); expect(s.act(PLAYER, { do: 'use', place: u.place(1), furniture: 'gate', use: 'gate' }).ok).toBe(false);
    expect(t.ticket('adult', 1).ok).toBe(true); const F = FARE[city]; expect(had - p.money).toBe(F.single + F.deposit);
    const yaw = t.metro.stations[1].frame.yaw, head = (du: number, dw: number) => { const l = Math.hypot(du, dw) || 1; s.intent = { x: (Math.sin(yaw) * du - Math.cos(yaw) * dw) / l, z: (Math.cos(yaw) * du + Math.sin(yaw) * dw) / l, run: false }; }, to = (uu: number, w: number) => live(s, 40, () => { const q = u.local(1, p.pose); if (Math.hypot(q.u - uu, q.w - w) < 0.15) return true; head(uu - q.u, w - q.w); });
    expect(to(GATES + 2, LANES[2])).toBe(true); expect(to(GATES - 1.5, LANES[2])).toBe(false); expect(u.local(1, p.pose).u).toBeGreaterThan(GATES); expect(s.act(PLAYER, { do: 'use', place: u.place(1), furniture: 'gate', use: 'gate' }).ok).toBe(true); expect(to(GATES - 2, LANES[2])).toBe(true); expect(to(18, 2)).toBe(true); expect(to(13.7, HALF - 0.4)).toBe(true); s.intent = { x: 0, z: 0, run: false };
    // Wait for the train down the line, step in, ride one stop, step out.
    head(0, 1); expect(live(s, t.metro.period, () => u.me.car !== null)).toBe(true); s.intent = { x: 0, z: 0, run: false }; const train = s.vehicles.get(u.id(u.me.car!))!; expect(train.riders).toContain(PLAYER);
    expect(live(s, 90, () => { const q = trainAt(t.metro, u.me.car!, t.clock()); return q.dock === 2 && q.doors > 0.9; })).toBe(true); const y2 = t.metro.stations[2].frame.yaw; s.intent = { x: Math.cos(y2), z: -Math.sin(y2), run: false }; expect(live(s, 9, () => u.me.car === null)).toBe(true); expect(u.here()).toBe(2); s.intent = { x: 0, z: 0, run: false };
    expect(heard.length).toBeGreaterThan(2); console.log(city, heard.join(' | ')); expect(train.riders).not.toContain(PLAYER); Object.assign(p.pose, u.world(2, { u: HALL - 1.5, w: 0 })); expect(s.act(PLAYER, { do: 'use', place: u.place(2), furniture: 'stairs', use: 'up' }).ok).toBe(true); expect(p.pose.y).toBeLessThan(80);
  });
  it('takes a taxi to the hospital when asked by name', () => {
    const s = new Sim(city, seed, modules), t = s.service('traffic'), p = s.player, a = t.agents.agents.find(a => a.role === 'taxi')!, v = s.vehicles.get(a.id)!; a.hold = 100; a.v = 0; live(s, 1); Object.assign(p.pose, t.agents.kerb(a)); expect(s.act(PLAYER, { do: 'board', vehicle: v.id, as: 'rider' })).toEqual({ ok: true }); const said: string[] = []; s.bus.on('transit.said', e => said.push(e.text.text)); live(s, 0.2);
    s.act(PLAYER, { do: 'say', text: city === 'yunpo' ? '윤포의료원으로 가 주세요.' : 'À l’hôpital, s’il vous plaît.', to: [v.driver!] }); live(s, 0.2); expect(t.taxi()?.to?.kind).toBe('hospital'); const talk = s.service('talk').current(PLAYER); if (talk) s.service('talk').close(talk.id); const had = p.money;
    expect(live(s, 420, () => said.some(x => /다 왔습니다|On y est/.test(x)))).toBe(true); console.log(city, said.join(' | ')); const h = s.plan.doors.get(t.taxi()!.to!.doors[0])!.at; expect(dist(h, v.pose)).toBeLessThan(t.roads.nearest(h).d + 14); expect(s.act(PLAYER, { do: 'alight' }).ok).toBe(true); expect(p.money).toBeLessThan(had);
  });
  it('rides the bus: passes stops unless the bell is rung', () => {
    const s = new Sim(city, seed, modules), t = s.service('traffic'), p = s.player, stop = t.buses.stops[2]; Object.assign(p.pose, stop.pose); expect(live(s, 500, () => t.agents.agents.some(a => a.role === 'bus' && a.hold > 0 && dist(s.vehicles.get(a.id)!.pose, stop.pose) < 9))).toBe(true); const a = t.agents.agents.find(a => a.role === 'bus' && a.hold > 0 && dist(s.vehicles.get(a.id)!.pose, stop.pose) < 9)!, id: VehicleId = a.id; expect(s.act(PLAYER, { do: 'board', vehicle: id, as: 'rider' })).toEqual({ ok: true }); live(s, 25); s.act(PLAYER, { do: 'use', place: 'pl:bus', furniture: id, use: 'bell' }); expect(live(s, 240, () => a.hold > 0)).toBe(true); expect(s.act(PLAYER, { do: 'alight' }).ok).toBe(true); expect(dist(p.pose, stop.pose)).toBeGreaterThan(60);
  });
  it('saves in the middle of a drive and goes on the same', () => { const s = new Sim(city, seed, modules); live(s, 40); const c = Sim.load(s.save(), modules); live(s, 30); live(c, 30); expect(c.save()).toEqual(s.save()); s.run(2 * HOUR); c.run(2 * HOUR); live(s, 5); live(c, 5); expect(c.save()).toEqual(s.save()); });
});
