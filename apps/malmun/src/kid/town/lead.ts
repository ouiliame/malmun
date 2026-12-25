import { dist, PLAYER, toSegment, turn, type Person, type PersonId, type PlaceId, type StreetEdge, type Vec3 } from '../../core';
import { ID } from '../contract';
import { L, type Town } from './kit';

/** Somebody has the child by the hand. */
export interface Led {
  who: PersonId; to: PlaceId | Vec3; /** Which part of the town asked for it. */ id: string;
  /** Ticks the stick has been pushed just now. */ push: number; /** How often the hand was really let go of. */ tugs: number;
  /** Not before this tick do they go on. */ wait: number; /** They have set off at least once. */ off: boolean; /** Going on begins with a word. */ say: boolean; /** Which hand, 1 the right, and how far round they have got. */ side?: number; blend?: number;
}
/** A thumb that comes off the ring a moment late, in ticks. Longer than this is somebody who wants to go another way. */
const SLIP = 14;
const COME: Record<'mother' | 'father' | 'grandmother' | 'teacher' | 'other', [string, string][]> = {
  mother: [['가자! 손!', 'Come on! Hand!'], ['이제 갈까? 자, 손 잡고.', 'Shall we go? Here, my hand.'], ['다 봤어? 그럼 출발!', 'Seen it all? Then off we go!'], ['하나, 둘, 셋, 가자!', 'One, two, three, let’s go!']],
  father: [['가자, 대장! 손!', 'Come on, chief! Hand!'], ['자, 아빠랑 출발!', 'Right, off we go, you and me!'], ['이제 갈까?', 'Shall we go now?']],
  grandmother: [['얼른 가자. 손 줘 봐.', 'Come along. Give me your hand.'], ['자, 할머니랑 천천히 가자.', 'Come on, nice and slowly with Granny.'], ['다 놀았어? 이제 가자.', 'All done? Let’s go, then.']],
  teacher: [['같이 갈까요? 손!', 'Shall we go together? Hand!'], ['자, 가요!', 'Off we go!']], other: [['자, 같이 가자.', 'Come on, let’s go together.'], ['이쪽이야. 천천히 와.', 'It’s this way. Take your time.']],
};
export const comeOn = (t: Town, who: PersonId): [string, string] => { const l = COME[(['mother', 'father', 'grandmother', 'teacher'] as const).find(r => ID[r] === who) ?? 'other']; return l[(t.st.led?.tugs ?? Math.floor(t.sim.tick / 200)) % l.length]; };

/** Hand in hand: the grown-up walks on the side of the traffic, close enough to hold on to, and behind where the pavement is narrow.
 *  Answering, slipping with the thumb or stopping to look ends nothing. They wait, and then they go on. */
export function lead(t: Town): void {
  const { sim } = t, feet = () => sim.service('move'), G = () => sim.service('ground'), trail: (Vec3 & { place: PlaceId | null })[] = []; let side = 1, blend = 1, road: StreetEdge | null = null, far = 0, block = 0, was: Led | null = null, held = { x: 0, z: 0, at: 0 };
  const there = (l: Led): boolean => (typeof l.to === 'string' && sim.place(l.to).building ? t.me.place === l.to && !feet().isMoving(PLAYER) : t.gap(typeof l.to === 'string' ? t.door(l.to) : l.to) < 2.4);
  /** The road beside us, looked up now and then. */
  const nearby = (p: Vec3): StreetEdge | null => { let best: StreetEdge | null = null, d = 14; for (const e of sim.plan.edges) { const a = sim.plan.nodes[e.a], b = sim.plan.nodes[e.b]; if (Math.min(a.x, b.x) - 14 > p.x || Math.max(a.x, b.x) + 14 < p.x || Math.min(a.z, b.z) - 14 > p.z || Math.max(a.z, b.z) + 14 < p.z) continue; const s = toSegment(p, a, b), k = s.d - e.width / 2; if (k < d) { d = k; best = e; } } return best; };
  /** Which hand: the one towards the cars. In the middle of a crossing it stays as it was. */
  const choose = (): void => { const m = t.me.pose; if (sim.tick % 6 === 0) road = nearby(m); if (!road) return; const c = toSegment(m, sim.plan.nodes[road.a], sim.plan.nodes[road.b]); if (c.d < road.width / 2 - 0.4 && road.walk) return; const s = (c.x - m.x) * Math.cos(m.yaw) - (c.z - m.z) * Math.sin(m.yaw); if (Math.abs(s) > 0.5) side = s > 0 ? 1 : -1; };
  const slot = (k: number): Vec3 => { const m = t.me.pose, r = 0.58 * k, b = 0.04 + 0.5 * (1 - Math.abs(k)); return { x: m.x + Math.cos(m.yaw) * r - Math.sin(m.yaw) * b, y: m.y, z: m.z - Math.sin(m.yaw) * r - Math.cos(m.yaw) * b }; };
  const free = (p: Vec3): boolean => { const m = t.me.pose, q = G().walk(m, p.x - m.x, p.z - m.z, 0.2, 1.5); return Math.hypot(q.x - p.x, q.z - p.z) < 0.14; };
  const put = (q: Person, x: number, z: number, y: number, yaw: number, dt: number): void => { q.pose.x = x; q.pose.z = z; q.pose.y = y; q.pose.yaw += turn(q.pose.yaw, yaw) * Math.min(1, dt * 9); };
  const act = (q: Person, a: string) => { if (q.doing.act !== a) q.doing = { act: a, since: sim.now }; };

  /** Where the child has walked, others can walk too: through the same door, round the same corner. */
  function follow(q: Person, dt: number): void {
    let i = 0, d = 1e9; trail.forEach((c, k) => { const g = dist(c, q.pose) + Math.abs(c.y - q.pose.y); if (g <= d) { d = g; i = k; } }); if (!trail.length || d > 1.6) { t.stride(q, trail[i] ?? t.me.pose, 0.3, 3.2, dt); return; }
    let left = 2.6 * dt; const end = trail.length - 1; let { x, z } = q.pose, y = q.pose.y, place = q.place, yaw = q.pose.yaw; if (i < end) i++;
    while (left > 0) { const c = trail[i], g = Math.hypot(c.x - x, c.z - z); if (g > 0.02) yaw = Math.atan2(c.x - x, c.z - z); if (g > left) { x += ((c.x - x) / g) * left; z += ((c.z - z) / g) * left; y += (c.y - y) * (left / g); break; } left -= g; ({ x, z, y, place } = c); if (i >= end) break; i++; }
    if (place !== q.place) { q.place = place; q.floor = place ? sim.place(place).floor : 0; } put(q, x, z, y, yaw, dt); act(q, 'walk');
  }
  function pair(q: Person, dt: number): void {
    const m = t.me.pose, last = trail[trail.length - 1]; if (last && Math.hypot(last.x - m.x, last.z - m.z) > 2.5) trail.length = 0; if (!last || !trail.length || Math.hypot(last.x - m.x, last.z - m.z) > 0.25) { trail.push({ x: m.x, y: m.y, z: m.z, place: t.me.place }); if (trail.length > 60) trail.shift(); }
    const g = t.gap(q.pose); if (g > 2.4 || !t.with(q)) { if (g > 26) { const c = trail[Math.max(0, trail.length - 6)]; Object.assign(q.pose, { x: c.x, y: c.y, z: c.z }); q.place = c.place; return; } follow(q, dt); return; }
    choose(); const moving = feet().isMoving(PLAYER) || Math.hypot(sim.intent.x, sim.intent.z) > 0.1; if (sim.tick % 4 === 0) block = free(slot(side)) ? 0 : free(slot(-side)) ? 1 : 2; const want = block === 0 ? side : block === 1 ? -side : 0; blend += Math.max(-dt * 3.4, Math.min(dt * 3.4, want - blend));
    const s = slot(blend), dx = s.x - q.pose.x, dz = s.z - q.pose.z, d = Math.hypot(dx, dz), v = Math.max(moving ? sim.build.run : 0, 1.7) * 1.25 * dt; if (d < 0.05 && !moving) { act(q, 'stand'); t.face(q); return; }
    const k = Math.min(1, v / (d || 1)), x = q.pose.x + dx * k, z = q.pose.z + dz * k; put(q, x, z, G().under(x, z, m.y + 0.2), moving ? m.yaw : Math.atan2(dx, dz), dt); const at = sim.service('interiors').at(q.pose); if (at !== q.place) { q.place = at; q.floor = at ? sim.place(at).floor : 0; } act(q, moving ? (t.me.doing.act === 'run' ? 'run' : 'walk') : 'stand');
  }

  t.reg.system({ id: 'kid.town.lead', order: 512, step(k) {
    const l = t.st.led; if (!l) { was = null; return; } const q = sim.people.get(l.who); if (!q || sim.skipping || t.me.doing.act === 'sleep') { t.letGo(); return; }
    if (l !== was) { was = l; trail.length = 0; side = l.side ?? side; blend = l.blend ?? 0; far = 0; } l.side = side; l.blend = blend; if (sim.service('self').riding?.() || feet().vehicleOf(PLAYER)) return;
    pair(q, k.dt); far = t.gap(q.pose) > 14 ? far + 1 : 0; if (far > 160) { t.letGo(); return; } if (l.off && there(l)) { t.letGo(); t.brought.get(l.id)?.(); return; }
    // Somebody stands where they were going, at a till or in a doorway: near enough is there.
    if (l.off && feet().isMoving(PLAYER) && t.me.doing.act !== 'wait') { const m = t.me.pose; if (Math.hypot(m.x - held.x, m.z - held.z) > 0.25) { held = { x: m.x, z: m.z, at: k.tick }; } else if (k.tick - held.at > 70 && t.gap(typeof l.to === 'string' ? t.door(l.to) : l.to) < 7) { feet().stop(PLAYER); t.letGo(); t.brought.get(l.id)?.(); return; } } else held.at = k.tick;
    if (Math.hypot(sim.intent.x, sim.intent.z) > 0.1) { l.push++; return; }
    if (l.push) { const slip = l.push <= SLIP; l.push = 0; if (!slip) { l.tugs++; l.say = true; } l.wait = k.tick + (slip ? 8 : Math.min(30, 8 + 6 * (l.tugs - 1)) * 20); return; }
    if (feet().isMoving(PLAYER) || k.tick < l.wait) return; if (!t.idle) { if (sim.rate >= 5) l.wait = Math.max(l.wait, k.tick + 120); return; } if (!l.off && t.gap(q.pose) > 1.5 && k.tick < l.wait + 80) return;
    if (l.say) { if (t.air.busy()) return; l.say = false; const [ko, en] = comeOn(t, l.who); t.speak(l.who, L(ko, en, { gesture: 'wave' })); l.wait = k.tick + 24; return; }
    l.off = true; l.wait = k.tick + 20; if (!feet().go(PLAYER, l.to)) t.letGo();
  } });
  // Something in your hands or under your feet was worth stopping for.
  t.reg.on('kid.did', () => { const l = t.st.led; if (l) { l.wait = Math.max(l.wait, sim.tick + 100); } });
}
