import errands from '../../src/life/errands';
import type { Idea, Sit } from '../../src/life/errands/types';
import { at, DAY, meaning, PLAYER, Sim, type Act, type CityId, type Manner, type Module, type Person, type PersonId } from '../../src/core';

/** One street, and only the people a test asks for. They stay where they are put. */
export function street(city: CityId, more: Module[] = [], seed = 'errands'): Sim {
  const s = new Sim(city, seed, [errands, ...more]); for (const id of [...s.people.keys()]) if (id !== PLAYER) s.people.delete(id); return s;
}
let n = 0;
export function person(s: Sim, age: number, o: Partial<Person> & { home?: number; x?: number; z?: number; family?: PersonId } = {}): Person {
  const id: PersonId = `p:t${++n}`, ko = s.city === 'yunpo', home = `pl:${o.home ?? 1}` as const, fam = o.family ? s.person(o.family) : null, h = fam?.household ?? (`h:t${n}` as const);
  if (!fam) s.households.set(h, { id: h, home, members: [], rent: 0, rentTo: null, money: 0, paidUntil: 0 }); s.households.get(h)!.members.push(id);
  const p: Person = { id, name: ko ? { family: '정', given: age < 18 ? '하준' : '미경', latin: age < 18 ? 'Hajun Jung' : 'Migyeong Jung' } : { family: 'Garnier', given: age < 18 ? 'Hugo' : 'Hélène', latin: age < 18 ? 'Hugo Garnier' : 'Hélène Garnier' }, sex: age < 18 ? 'm' : 'f', born: s.now - (age + 0.5) * 84 * DAY, look: n, temper: { warm: 0.5, calm: 0, formal: 0, curious: 0, proud: 0, thrifty: 0 }, household: h, job: null,
    needs: { fed: 0.8, rested: 0.9, health: 1, mood: 0.7, warmth: 0.9, clean: 0.9, company: 0.6 }, money: 1000000, pose: { x: o.x ?? 0, y: 0, z: o.z ?? 3, yaw: 0 }, place: null, floor: 0, doing: { act: 'stand', since: s.now }, speaks: { [s.plan.lang]: 1 }, likes: [], dislikes: [], ...o };
  s.people.set(id, p); return p;
}
export const say = (s: Sim, to: Person, acts: Act | Act[], manner: Partial<Manner> = {}) => { const t = s.service('talk'); if (!t.current(PLAYER)) t.open([PLAYER, to.id]); t.say(PLAYER, '…', { to: [to.id], meaning: meaning(acts, manner) }); s.bus.flush(); };
export const lines = (s: Sim, who: Person) => s.service('talk').current(PLAYER)?.lines.filter(l => l.by === who.id) ?? [];
export const hush = (s: Sim) => { const t = s.service('talk').current(PLAYER); if (t) s.service('talk').close(t.id); };
export const live = (s: Sim, sec: number) => { for (let i = 0; i < sec * 20; i++) s.step(); };
export const sit = (s: Sim, kind: string): Sit | undefined => s.service('errands').all!().filter(x => x.kind === kind).at(-1);
export const ideas = (s: Sim, who: Person): Idea[] => s.service('errands').ideas!(who.id);
export const hour = (s: Sim, month: number, weekday: number, h: number) => void (s.now = at(1, month, weekday, h));
/** Let hours turn, keeping people out in the street, until this kind of thing begins. */
export function until(s: Sim, kind: string, tries = 400): Sit { for (let i = 0; i < tries; i++) { const h = (Math.floor(s.now / 3600) + 1) * 3600 - 0.2; s.now = h; s.step(); const x = sit(s, kind); if (x && x.kind === kind && x.state !== 'done' && x.state !== 'failed') return x; if ((s.now % DAY) / 3600 > 18) s.now += 14 * 3600; } throw new Error(`no ${kind}`); }
