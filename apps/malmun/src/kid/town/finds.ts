import { dist, PLAYER, type ItemId, type Vec3 } from '../../core';
import { FINDS } from './goods';
import { idea, L, type Town } from './kit';
import { shore } from './where';

/** Things on the ground worth crouching for. They lie where such things lie, and a few new ones turn up every night. */
export function finds(t: Town): void {
  const { sim } = t, plan = sim.plan, home = t.door(t.house.home), school = t.door(t.house.kindergarten);
  const lay = (type: string, x: number, z: number, y = plan.heightAt(x, z)) => { if (!plan.waterAt(x, z) || y > 0.6) sim.make(type, 1, null, { in: 'world', pose: { x, z, y: y + 0.01, yaw: t.rng.range(0, 6.28) } }, 'town.find'); };
  /** By the wall or the kerb, on the edge of a street. */
  const edge = (want: (e: (typeof plan.edges)[number], mid: Vec3) => boolean): { x: number; z: number } | null => { const l = plan.edges.filter(e => { const a = plan.nodes[e.a], b = plan.nodes[e.b]; return dist(a, b) > 14 && want(e, { x: (a.x + b.x) / 2, y: 0, z: (a.z + b.z) / 2 }); }); if (!l.length) return null; const e = t.rng.pick(l), a = plan.nodes[e.a], b = plan.nodes[e.b], len = dist(a, b), k = t.rng.range(0.15, 0.85), o = (e.width / 2 + Math.max(0, e.walk) * 0.7 - (e.walk ? 0 : 0.5)) * (t.rng.chance(0.5) ? 1 : -1); return { x: a.x + (b.x - a.x) * k - ((b.z - a.z) / len) * o, z: a.z + (b.z - a.z) * k + ((b.x - a.x) / len) * o }; };
  const scatter = (n: number, near: number) => { for (let i = 0; i < n; i++) { const type = t.rng.pick(['town.marble', 'town.button', 'town.feather', 'town.pebble', 'town.snail'] as const), p = edge((e, m) => (FINDS[type].where === 'stream' ? e.street === 'cheonbyeongil' : e.kind !== 'quay' && e.kind !== 'steps') && (dist(m, home) < near || dist(m, school) < near)); if (p) lay(type, p.x, p.z); } for (let i = 0; i < n / 3; i++) { const h = edge((_e, m) => plan.heightAt(m.x, m.z) > 14); if (h) lay('town.pinecone', h.x, h.z); const s = shore(t); lay(t.rng.chance(0.75) ? 'town.shell' : 'town.conch', s.x + t.rng.range(-26, 26), s.z + t.rng.range(-3, 5)); } };
  const count = () => [...sim.items.values()].filter(i => i.note === 'town.find' && i.at.in === 'world').length;
  // The first few lie on the way to kindergarten, where a first walk will meet them.
  const way = sim.service('streets').route(plan, home, t.house.kindergarten, 'foot')?.points ?? []; let gone = 0, next = 34, k = 0; for (let i = 1; i < way.length; i++) { const a = way[i - 1], b = way[i], d = dist(a, b); while (gone + d > next && k < 6) { const u = (next - gone) / d, side = (k % 2 ? 1 : -1) * 1.2; lay(['town.marble', 'town.snail', 'town.feather', 'town.pebble', 'town.button', 'town.marble'][k++], a.x + (b.x - a.x) * u - ((b.z - a.z) / d) * side, a.z + (b.z - a.z) * u + ((b.x - a.x) / d) * side); next += 40; } gone += d; } scatter(18, 230);
  t.reg.system({ id: 'kid.town.finds', order: 448, day() { if (count() < 40) scatter(6, 230); } });
  t.reg.on('item.moved', e => { const i = sim.items.get(e.item as ItemId); if (!i || e.by !== PLAYER || !FINDS[i.type] || i.at.in !== 'person' || t.st.taken.includes(i.id)) return; t.st.taken.push(i.id); if (t.st.taken.filter(x => x === i.id).length === 1) t.days.note(`found.${i.type}`); });
  // Coins under the drinks machines, which only somebody of this height can see. One a day from each.
  t.air.suggest('finds', () => { const i = sim.carried(PLAYER).find(x => FINDS[x.type]); return i && t.around(6).length ? [idea('이거 봐!', 'Look at this!', 'show', 0.78), idea('이거 뭐야?', 'What’s this?', 'ask_what', 0.6)] : []; }); void L;
}
