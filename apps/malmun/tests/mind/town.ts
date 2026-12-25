import { at, defineModule, HOUR, meaning, PLAYER, Sim, type Act, type Bond, type CityId, type Manner, type Module, type Person, type PersonId } from '../../src/core';
import mind from '../../src/people/mind';

/** A street with a few people we choose, their ties known, everybody awake at the shop. */
export function town(city: CityId, who: Record<string, Partial<Omit<Person, 'temper' | 'needs'>> & { temper?: Partial<Person['temper']>; needs?: Partial<Person['needs']>; house?: string; age?: number }>, ties: [string, string, Bond['kind'], Bond['kind']][] = [], seed = 's', extra: Module[] = []) {
  let bonds: Bond[] = []; const id = (n: string) => `p:${n}` as PersonId;
  const society = defineModule({ id: 'society', setup(r) { const { sim } = r; r.service('society', {
    populate() { let i = 0; for (const [n, o] of Object.entries(who)) { const h = `h:${o.house ?? n}` as const, home = `pl:${[1, 3, 5][i++ % 3]}` as const; if (!sim.households.has(h)) sim.households.set(h, { id: h, home, members: [], rent: 0, rentTo: null, money: 0, paidUntil: 0 }); sim.households.get(h)!.members.push(id(n));
      const { temper, needs, house: _h, age, ...rest } = o; sim.people.set(id(n), { id: id(n), name: { family: '김', given: n, latin: n }, sex: 'f', born: sim.now - (age ?? 40) * 84 * 86400, look: 1, household: h, job: null, money: 300000, pose: { x: 0, y: 0, z: 0, yaw: 0 }, place: 'pl:0', floor: 0, doing: { act: 'stand', since: sim.now }, speaks: { [sim.plan.lang]: 1 }, likes: [], dislikes: [], ...rest, temper: { warm: 0, calm: 0, formal: 0, curious: 0, proud: 0, thrifty: 0, ...temper }, needs: { fed: 0.8, rested: 0.9, health: 1, mood: 0.7, warmth: 1, clean: 1, company: 0.5, ...needs } }); }
      for (const [a, b, k, l] of ties) bonds.push({ a: id(a), b: id(b), kind: k, since: 0 }, { a: id(b), b: id(a), kind: l, since: 0 }); },
    bonds: w => bonds.filter(b => b.a === w), bond(b) { bonds.push(b); sim.bus.emit('bond.made', b); }, unbond(a, b, kind) { bonds = bonds.filter(x => !(x.a === a && x.b === b && x.kind === kind)); sim.bus.emit('bond.ended', { a, b, kind }); }, gossip: () => null }); } });
  const sim = new Sim(city, seed, [society, mind, ...extra]), M = sim.service('mind'), H = sim.service('heart');
  /** Bring people into the shop and let them stand there. */
  const gather = (...n: string[]) => { for (const x of n) { const p = sim.person(id(x)); sim.service('move').stop(p.id); p.place = 'pl:0'; p.pose = { x: -50, y: 0, z: -11, yaw: 0 }; p.doing = { act: 'stand', since: sim.now }; } sim.step(); };
  const me = sim.player, enter = () => { me.place = 'pl:0'; me.pose = { x: -50, y: 0, z: -10, yaw: 0 }; };
  /** The player says this; the listener's acts come back. */
  const tell = (to: string, acts: Act | Act[], manner: Partial<Manner> = {}): Act[] => { const heard: Act[] = [], off = sim.bus.on('talk.said', e => { if (e.line.by === id(to)) heard.push(...e.line.meaning.acts); }); sim.act(PLAYER, { do: 'say', text: '…', to: [id(to)], meaning: meaning(acts, manner) }); sim.bus.flush(); off(); return heard; };
  return { sim, M, H, id, gather, enter, tell, noon: () => sim.run(Math.max(0, at(1, 3, 1, 12) - sim.now)) };
}
export { HOUR };
