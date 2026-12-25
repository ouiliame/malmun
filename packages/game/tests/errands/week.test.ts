import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DAY, dateOf, HOUR, MINUTE, PLAYER, Sim, type CityId } from '../../src/core';
import { modules } from '../../src/modules';

/** The whole town, real words: the week after the lease, the auction, the police desk, and a town where every open door has somebody behind it. */
let kept: typeof Sim.standIns; beforeAll(() => { kept = Sim.standIns; Sim.standIns = null; }); afterAll(() => { Sim.standIns = kept; });
const hush = (s: Sim) => { const t = s.service('talk').current(PLAYER); if (t) s.service('talk').close(t.id); };
const beside = (s: Sim, id: `p:${string}`) => { hush(s); const p = s.person(id), me = s.player; s.service('move').stop(id); if (p.doing.act === 'sleep') p.doing = { act: 'stand', since: s.now }; me.place = p.place; me.floor = p.floor; me.pose = { ...p.pose, x: p.pose.x + 1 }; };
const words = (s: Sim, id: `p:${string}`, text: string) => { const out: string[] = [], off = s.bus.on('talk.said', ({ line }) => { if (line.by === id) out.push(line.text); }); s.act(PLAYER, { do: 'say', text, to: [id] }); s.bus.flush(); if (typeof off === 'function') (off as () => void)(); return out.join(' '); };
describe.each(['yunpo', 'clervanne'] as CityId[])('a first week in %s', city => {
  it('opens with the lease, and a neighbour greeted gives a name and something to eat', () => {
    const s = new Sim(city, 'one', modules); s.run(HOUR); s.player.money = 5e6; const h = s.service('homes'), l = h.listings()[0]; expect(h.rent(PLAYER, l.home).ok).toBe(true); s.bus.flush(); const all = s.service('errands').all!, x = () => all().find(q => q.kind === 'settling')!; expect(x()).toBeTruthy(); expect(all().filter(q => q.kind === 'settling')).toHaveLength(1); expect(x().steps.map(q => q.key)).toEqual(expect.arrayContaining(['hello', 'food', 'work', 'table']));
    const who = x().d.who as `p:${string}`, had = s.carried(PLAYER).length; expect(who).toBeTruthy(); beside(s, who); const r = words(s, who, city === 'yunpo' ? '안녕하세요' : 'Bonjour'); expect(r).toMatch(city === 'yunpo' ? /이사 오셨구나.*저는/ : /emménager.*Moi, c’est/); expect(x().steps.find(q => q.key === 'hello')!.done).toBe(true); expect(s.carried(PLAYER).length).toBeGreaterThan(had); expect(s.service('mind').opinion(who, PLAYER).known).toBeGreaterThan(0.1);
  }, 60000);
  it('locks homes nobody lives in and leaves no shop unlocked with nobody in it', () => {
    const s = new Sim(city, 'one', modules); s.run(HOUR); const lived = new Set([...s.households.values()].map(h => h.home)), doors = (id: string) => s.place(id as `pl:${string}`).doors.map(d => ({ d: s.plan.doors.get(d)!, x: s.doors.get(d)! })).filter(q => q.d.b === id); const homes = [...s.plan.places.values()].filter(p => p.kind === 'home' && p.building), empty = homes.filter(p => !lived.has(p.id)); for (const p of empty) for (const q of doors(p.id)) expect(q.x.locked, p.id).toBe(true); for (const p of homes.filter(p => lived.has(p.id))) for (const q of doors(p.id)) expect(q.x.locked, p.id).toBe(false);
    if (empty.length) { s.player.money = 5e6; const h = s.service('homes'), l = h.listings()[0]; expect(h.rent(PLAYER, l.home).ok).toBe(true); s.bus.flush(); for (const q of doors(l.home)) expect(q.x.locked).toBe(false); }
    const day = Math.floor(s.now / DAY) * DAY, T = s.service('town'); for (const hour of [10.5, 15, 19]) { if (day + hour * HOUR > s.now) s.run(day + hour * HOUR - s.now); s.run(6 * MINUTE); const bad = [...s.plan.places.values()].filter(p => p.building && ['cafe', 'restaurant', 'bakery', 'pharmacy', 'grocer', 'agency'].includes(p.kind) && p.hours && T.open(p.id) && doors(p.id).some(q => !q.x.locked) && !s.service('work').onDuty(p.id).length).map(p => p.name.text); expect(bad, `${hour}`).toEqual([]); }
  }, 120000);
});
describe('before dawn in Yunpo', () => {
  it('sells a crate to whoever calls the price, and takes the money', () => {
    const s = new Sim('yunpo', 'one', modules), a = s.service('town').auction()!; expect(a).toBeTruthy(); const day = (Math.floor(s.now / DAY) + 1) * DAY; s.run(day + a[0] * HOUR + 20 * MINUTE - s.now); const me = s.player; me.money = 1e6; me.needs.fed = me.needs.rested = me.needs.warmth = 1; me.place = a[2]; Object.assign(me.pose, s.plan.doors.get(s.place(a[2]).doors[0])!.at); s.bus.emit('place.entered', { who: PLAYER, place: a[2] }); const cries: string[] = [], got: number[] = []; s.bus.on('talk.said', ({ line }) => { if (line.by !== PLAYER && /원/.test(line.text)) cries.push(line.text); }); s.bus.on('money.moved', e => { if (e.from === PLAYER && e.why === 'act.buy') got.push(e.money); });
    for (let i = 0; i < 20 * 40 && !cries.length; i++) s.step(); expect(cries[0]).toMatch(/한 상자.*원부터/); const fish = s.carried(PLAYER).length; s.act(PLAYER, { do: 'say', text: '오만 원!', to: [] }); s.bus.flush(); for (let i = 0; i < 20 * 60 && !got.length; i++) s.step(); expect(got).toEqual([50000]); expect(me.money).toBe(950000); expect(s.carried(PLAYER).length).toBeGreaterThan(fish); expect(dateOf(s.now).hours).toBeLessThan(a[1]);
  }, 60000);
});
describe('at the police desk', () => {
  it.each([['yunpo', '지갑을 잃어버렸어요', '어제 시장에서 잃어버렸어요'], ['clervanne', 'J’ai perdu mon portefeuille', 'Hier, dans le métro']] as const)('in %s takes the statement once and puts it in the notebook', (city, lost, where) => {
    const s = new Sim(city, 'one', modules); s.run(2 * HOUR); const cop = [...s.people.values()].find(p => p.job?.role === 'job.police_officer' && p.place === p.job.place)!; expect(cop).toBeTruthy(); beside(s, cop.id); words(s, cop.id, city === 'yunpo' ? '안녕하세요' : 'Bonjour'); const q = words(s, cop.id, lost); expect(q).toMatch(/언제|quand|où/); const r = words(s, cop.id, where); expect(r).not.toBe(''); expect(r).not.toBe(q); const l = s.service('errands').all!().filter(x => x.kind === 'report'); expect(l).toHaveLength(1); expect(l[0].state).toBe('open');
  }, 60000);
});
