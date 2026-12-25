import { dist, PLAYER, toSegment, type PersonId, type StreetEdge, type Vec3, type Vehicle } from '../../core';
import { ID } from '../contract';
import { L, type Town } from './kit';

/** Whoever sits at a wheel that has nobody at it. They lean out while a child is in the way, and drive on. */
export const DRIVERS: PersonId[] = ['p:town.driver1', 'p:town.driver2'];
const WARN: [string, string][] = [['빵빵! 아가, 위험해! 얼른 인도로 올라가!', 'Beep beep! Careful, little one! Quick, back on the pavement!'], ['어이쿠, 깜짝이야! 찻길에서 놀면 안 돼.', 'Goodness, you gave me a fright! You mustn’t play in the road.'], ['얘, 차 좀 지나가게 해 줄래? 조심조심.', 'Will you let me past, sweetheart? Careful now.']];
const AGAIN: [string, string][] = [['저기 봐, 인도는 저쪽이야. 옳지, 천천히.', 'Look, the pavement’s over there. That’s it, slowly.'], ['뒤에 차가 줄 섰네! 비켜 줄래?', 'There’s a whole queue behind me! Will you let us by?']];

/** A child on the road. Cars stop, and say so; then somebody comes and leads the child to the side by the hand. Nobody is cross. */
export function road(t: Town): void {
  const { sim } = t; let next = 0, n = 0, on = 0, still = 0, spoke = -1e9, rider: { who: PersonId; car: Vehicle['id']; until: number } | null = null, wet = 0, last = { x: 0, z: 0 }, back: { who: PersonId; at: number } | null = null;
  /** The carriageway under one's feet, not the crossing at its end. */
  const lane = (p: Vec3): { e: StreetEdge; d: number; x: number; z: number } | null => { for (const e of sim.plan.edges) { if (!e.walk || e.width < 5) continue; const a = sim.plan.nodes[e.a], b = sim.plan.nodes[e.b], s = toSegment(p, a, b); if (s.d < e.width / 2 - 0.35 && s.t > 0.002 && s.t < 0.998) return { e, ...s }; } return null; };
  /** The nearest bit of pavement. */
  const side = (p: Vec3): Vec3 | null => { const l = lane(p); if (!l) return null; const a = sim.plan.nodes[l.e.a], b = sim.plan.nodes[l.e.b], len = dist(a, b) || 1, nx = -(b.z - a.z) / len, nz = (b.x - a.x) / len, s = (p.x - l.x) * nx + (p.z - l.z) * nz < 0 ? -1 : 1, o = (l.e.width / 2 + l.e.walk * 0.55) * s; const x = l.x + nx * o, z = l.z + nz * o; return { x, z, y: sim.plan.heightAt(x, z) }; };
  const ahead = (v: Vehicle): boolean => { const me = t.me.pose; if (v.driver === PLAYER || v.kind === 'metro' || v.speed > 0.8 || Math.abs(v.pose.x - me.x) > 12 || Math.abs(v.pose.z - me.z) > 12 || !sim.service('traffic').agents.of(v.id)) return false; const dx = me.x - v.pose.x, dz = me.z - v.pose.z, s = Math.sin(v.pose.yaw), c = Math.cos(v.pose.yaw), f = dx * s + dz * c; return f > 0.5 && f < (v.kind === 'bus' ? 10 : 7.5) && Math.abs(dx * c - dz * s) < 1.7; };
  /** Somebody to speak through the window. */
  const wheel = (v: Vehicle): PersonId => { if (v.driver && sim.people.has(v.driver)) return v.driver; if (rider?.car === v.id) { rider.until = sim.tick + 15 * 20; return rider.who; } if (rider && rider.who !== back?.who) sim.person(rider.who).doing = { act: 'gone', since: sim.now }; const who = DRIVERS.find(d => d !== back?.who && d !== rider?.who) ?? DRIVERS[0]; rider = { who, car: v.id, until: sim.tick + 15 * 20 }; const p = sim.person(who); p.place = null; p.floor = 0; p.doing = { act: 'sit', since: sim.now, vehicle: v.id }; Object.assign(p.pose, sim.service('traffic').driving.seat(v, 'driver'), { yaw: v.pose.yaw }); return who; };
  const helper = (): PersonId | null => { const own = ([ID.mother, ID.grandmother, ID.father] as PersonId[]).find(id => sim.person(id).doing.act !== 'gone' && t.gap(id) < 30 && !sim.person(id).place); if (own) return own; const c = t.hour(); if (t.weekday() < 5 && c > 9 && c < 15 && sim.person(ID.teacher).doing.act !== 'gone' && t.gap(ID.teacher) < 45) return ID.teacher; return t.around(26).filter(p => t.years(p) > 17 && !p.place && !/p:town\.driver/.test(p.id)).sort((a, b) => t.gap(a.pose) - t.gap(b.pose))[0]?.id ?? null; };
  t.brought.set('kerb', () => { on = 0; const k = helper(); if (k && t.gap(k) < 4 && !t.air.busy()) t.speak(k, k === ID.teacher ? L('됐다! 여기는 안전해요. 같이 들어갈까요?', 'There! It’s safe here. Shall we go in together?', { gesture: 'pat' }) : L('됐다! 여기로 걸어야 안전해.', 'There! It’s safe if you walk here.', { gesture: 'pat' })); });

  t.reg.system({ id: 'kid.town.road', order: 449, step(k) {
    if (back && (k.tick > back.at || (!t.st.led && t.gap(back.who) > 12))) { sim.person(back.who).doing = { act: 'gone', since: sim.now }; back = null; }
    if (rider) { const p = sim.person(rider.who), v = sim.vehicles.get(rider.car); if (!v || k.tick > rider.until || sim.skipping) { p.doing = { act: 'gone', since: sim.now }; rider = null; } else Object.assign(p.pose, sim.service('traffic').driving.seat(v, 'driver'), { yaw: v.pose.yaw }); }
    if (k.tick % 10 || sim.skipping || !t.outdoors || sim.service('move').vehicleOf(PLAYER)) { if (!t.outdoors) on = 0; return; } const me = t.me.pose, busy = t.air.busy(), here = lane(me);
    // Feet in the water: nothing happens but wet shoes, and somebody calls.
    const w = sim.plan.waterAt(me.x, me.z) ?? sim.plan.waterAt(me.x + 1.2, me.z) ?? sim.plan.waterAt(me.x - 1.2, me.z) ?? sim.plan.waterAt(me.x, me.z + 1.2) ?? sim.plan.waterAt(me.x, me.z - 1.2); if (w && w.level - me.y > 0.06) { sim.service('needs').add('cold', 0.006, 'water'); if (k.tick > wet) { wet = k.tick + 26 * 20; const p = helper() ?? t.around(26).find(p => t.years(p) > 12)?.id; t.days.note('wet.feet'); if (p && !busy) t.speak(p, L('깊은 데는 안 돼! 이리 와, 발만 담그자.', 'Not where it’s deep! Come here, just your feet.', { loud: 'shout', gesture: 'wave' })); } }
    /* The stalls of the market stand on the edge of the street, and so does whoever is being given a rice cake. */ if (!here || t.st.led || t.around(3.5).some(p => /^p:town\.(ricecake|fishcake|fruit)$/.test(p.id)) || sim.service('move').isMoving(PLAYER) /* On the way across, by the shortest line. */) { on = still = 0; last = { x: me.x, z: me.z }; return; } on += 0.5; still = Math.hypot(me.x - last.x, me.z - last.z) < 0.5 ? still + 0.5 : 0; last = { x: me.x, z: me.z };
    let car: Vehicle | null = null; for (const v of sim.vehicles.values()) if (ahead(v)) { car = v; break; }
    if (car && k.tick >= next && !busy && (still >= 2 || on >= 11) && !(still > 8 && spoke > k.tick - 60 * 20)) { const first = k.tick > spoke + 40 * 20, line = first ? WARN[n % WARN.length] : AGAIN[n % AGAIN.length], who = wheel(car); n++; next = k.tick + (first ? 7 : 12) * 20; spoke = k.tick; sim.bus.emit('vehicle.horn', { vehicle: car.id }); t.speak(who, L(...line, { loud: 'shout' })); t.days.note('road.stopped'); return; }
    // Not crossing, but staying there: a word first, then a hand.
    if (still < 4 && on < 14) return; if (busy || k.tick < next) return; const to = side(me); let p = helper(); if (!to) return;
    // Nobody about but the one in the car: they get out.
    if (!p && car && still > 8) { p = wheel(car); if (rider?.who === p) rider = null; const d = sim.person(p), y = car.pose.yaw; if (!d.job) Object.assign(d.pose, { x: car.pose.x + Math.cos(y) * 1.4, z: car.pose.z - Math.sin(y) * 1.4, y: car.pose.y, yaw: y }); d.doing = { act: 'stand', since: sim.now }; back = { who: p, at: k.tick + 40 * 20 }; }
    if (!p) return;
    if (on < 12 && t.gap(p) > 3 && still < 8) { next = k.tick + 5 * 20; on = Math.max(on, 8); t.speak(p, p === ID.teacher ? L(`${t.called}! 거기는 찻길이에요! 이쪽으로 와요!`, `${t.en}! That’s the road! Come over here!`, { loud: 'shout', gesture: 'wave' }) : L(p.startsWith('p:kid') ? `${t.called}! 이리 와, 차 온다!` : '아가, 거기 찻길이야! 이쪽으로 와!', p.startsWith('p:kid') ? `${t.en}! Come here, there’s a car!` : 'That’s the road, sweetheart! Come this way!', { loud: 'shout', gesture: 'wave' })); return; }
    if (still < 3) { next = k.tick + 6 * 20; return; } /* Nobody is caught hold of in the middle of a run. */ next = k.tick + 25 * 20; t.speak(p, p === ID.teacher ? L('선생님 손 잡아요. 인도로 가요.', 'Take my hand. Let’s get on the pavement.', { gesture: 'give' }) : L('자, 손 잡자. 여기는 차 다니는 길이야.', 'Here, take my hand. This is where the cars go.', { gesture: 'give' })); t.take(p, to, 'kerb');
  } });
}
