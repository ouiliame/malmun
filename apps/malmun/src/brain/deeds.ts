import { dist, PLAYER, toWorld, YEAR, type PersonId, type Sim } from '../core';
import { ID, near, roleOf, type Ear, type Post, type Role, type Said } from '../kid/contract';
import { goal } from '../kid/town/where';
import { TALES, type Tale } from './tales';
import type { Deed } from './contract';

/** What the kitchen at home can really hand over. */
const FOOD: [string, string][] = [['빵', 'bread_ko'], ['우유', 'banana_milk'], ['계란', 'boiled_eggs'], ['귤', 'tangerine'], ['김밥', 'kimbap'], ['주먹밥', 'samgak'], ['물', 'water'], ['떡', 'tteok']];
/** Things a body can do about a sentence, by a name a model can choose. Only what is possible now is in the list. */
export function deedsOf(sim: Sim, who: Ear, said: Said, hold: (role: Role, post: Post, seconds: number) => void, tell: (who: Ear, t: Tale) => void = () => {}): Deed[] {
  const p = sim.people.get(who as PersonId); if (!p) return []; const me = sim.player, role = roleOf(who), years = (sim.now - p.born) / YEAR, gap = dist(p.pose, me.pose), kin = p.household === me.household, house = sim.service('house'), needs = sim.service('needs'), home = p.place === house.home, l: Deed[] = [];
  const act = (what: string) => sim.act(p.id, { do: 'gesture', what, to: PLAYER }), add = (name: string, fn: () => void) => void l.push({ name, do: fn }), room = sim.carried(PLAYER).length < 2;
  if (role && home && kin && years > 12 && room) for (const [ko, type] of FOOD) if (sim.itemTypes.has(type)) add(`${ko} 주기`, () => { act('give'); sim.make(type, 1, PLAYER, { in: 'person', id: PLAYER, hold: true }); sim.service('days').note(`${role}.gave.${type}`); });
  // What they carry they can give.
  if (room) for (const i of sim.carried(p.id).slice(0, 3)) { const t = sim.itemTypes.get(i.type); if (t && !/^(money|phone|key|document)/.test(t.concept)) add(`${t.name.text} 주기`, () => { act('give'); sim.shift(i.id, { in: 'person', id: PLAYER, hold: true }, p.id); }); }
  if ((kin || role === 'teacher') && years > 12) add('안아 주기', () => { if (near(p.pose, me.pose) < 2) act('hug'); else if (role) hold(role, { follow: 'player', act: 'stand' }, 12); needs.ease('lonely', 0.5, 'hug'); needs.ease('scared', 0.6, 'hug'); });
  if (role && role !== 'sibling' && years > 12 && gap > 1.8 && said.place === p.place) add('가까이 가기', () => hold(role, { follow: 'player', act: 'stand' }, 15));
  if (role && role !== 'sibling' && gap < 8) add(years < 13 ? '같이 놀기' : '같이 가기', () => { hold(role, { follow: 'player', act: 'stand', run: years < 13 }, years < 13 ? 90 : 60); needs.ease('lonely', 0.4, 'company'); });
  // A story is told, a ride is a ride, and whoever says "come on, the toilet" goes there with the child.
  if (kin && years > 16 && gap < 4) { if (/이야기|얘기|책|읽|동화|한 번 더|story|read|book/i.test(said.text)) add('이야기해 주기', () => tell(who, TALES[(sim.service('days').known('brain.tale')?.times ?? 0) % TALES.length])); if (role !== 'grandmother' && gap < 2.6 && !sim.service('self').riding()) for (const n of role === 'father' ? ['목말 태워 주기', '업어 주기'] : ['업어 주기']) add(n, () => { sim.service('self').ride(p.id); sim.service('days').note('self.rode'); }); }
  if ((kin || role === 'teacher') && years > 16 && gap < 8 && needs.level('toilet') > 0.12) add('화장실 데려가기', () => toToilet(sim, p.id));
  if (kin && years > 16 && gap < 6 && (!me.place || ['free', 'walk_home'].includes(sim.service('days').scene().id))) for (const [ko, at] of [['집', house.home], ['놀이터', house.playground], ['가게', house.shop], ['바다', '바다'], ...(sim.service('days').scene().id === 'walk_there' ? [['유치원', house.kindergarten]] : [])] as [string, string | null][]) if (at && at !== me.place) add(`${ko} 데려가기`, () => lead(sim, p.id, ko));
  if (gap < 5 && sim.service('days').scene().id === 'outside' && sim.service('acorns').class.s.present()) add('그네 밀어 주기', () => sim.service('acorns').class.rideOn('swing')); const toy = sim.service('outside').moving; if (gap < 7 && toy.ride?.kind === 'swing') add('그네 밀어 주기', () => { if (toy.ride?.kind === 'swing') toy.ride.amp = Math.min(1.02, toy.ride.amp + 0.4); });
  if (!kin && years > 16 && !sim.player.place) add('엄마 불러 주기', () => { sim.service('days').note('called.mother'); hold('mother', { follow: 'player', act: 'stand', run: true }, 150); });
  if (years < 13) { add('고개 젓기', () => act('headshake')); add('신나 하기', () => act('cheer')); } else { add('쓰다듬기', () => act('pat')); add('닦아 주기', () => { act('comfort'); needs.ease('dirty', 0.4, 'wiped'); }); }
  add('끄덕이기', () => act('nod')); add('웃기', () => act('laugh')); add('손 흔들기', () => act('wave')); add('가리키기', () => act('point')); add('박수 치기', () => act('clap')); void ID; return l;
}

const lead = (sim: Sim, who: PersonId, ko: string): void => { const t = sim.service('outside').town, g = goal(t, ko); if (g) t.take(who, g.to, 'brain'); };
/** Indoors to the door of it, outdoors by the hand to the nearest one. */
function toToilet(sim: Sim, who: PersonId): void {
  const at = sim.player.place, f = at && sim.place(at).building ? sim.service('interiors').of(at)?.furniture.find(x => x.uses.includes('toilet')) : undefined; if (!f) { if (!at) lead(sim, who, '화장실'); return; }
  const q = f.spot ?? f, b = sim.plan.buildings.get(sim.place(at!).building!)!, to = { ...toWorld(b, q.x, q.z), y: sim.player.pose.y }; if (at === sim.service('house').kindergarten) sim.service('acorns').class.walkTo({ x: q.x, z: q.z }); else sim.service('move').go(PLAYER, to); walks.set(sim, { x: to.x, z: to.z, until: sim.tick + 45 * 20 });
}
const walks = new WeakMap<Sim, { x: number; z: number; until: number }>();
/** Once there, the rest goes by itself. */
export function arrived(sim: Sim): void { const w = walks.get(sim), p = sim.player.pose; if (!w) return; if (sim.tick > w.until) walks.delete(sim); else if (Math.hypot(p.x - w.x, p.z - w.z) < 0.9) { walks.delete(sim); sim.service('move').stop(PLAYER); sim.player.doing = { act: 'stand', since: sim.now }; sim.bus.emit('kid.did', { verb: 'toilet', thing: 'led' }); } }
