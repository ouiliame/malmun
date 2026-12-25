import { describe, expect, it } from 'vitest';
import { DAY, HOUR, meaning, MINUTE, PLAYER, Sim, YEAR, type Act, type CityId, type PersonId } from '../../src/core';
import family from '../../src/life/family/index';
import { heartOf } from '../../src/life/family/heart';
import { keys, phrase } from '../../src/life/family/phrases';
import work from '../../src/life/work/index';

/** One street and one couple on it: what happens to leases, purses, weddings and grown children. */
function couple(city: CityId) {
  const sim = new Sim(city, 'one', [work, family]), home = sim.service('home'), you = sim.player, M = sim.service('mind'), S = sim.service('society'), homes_ = [...sim.plan.places.values()].filter(p => p.kind === 'home');
  const [her, ...rest] = [...sim.people.values()].filter(p => p.id !== PLAYER); sim.households.clear(); for (const p of rest) p.household = null; const theirs = homes_[0].id; homes_[0].capacity = 3; for (const h of homes_.slice(1)) h.capacity = 1; her.born = you.born; her.look = 1; her.temper = { warm: 0.4, calm: 0.2, formal: 0, curious: 0, proud: 0, thrifty: 0 }; sim.households.set('h:her', { id: 'h:her', home: theirs, members: [her.id], rent: 0, rentTo: null, money: 0, paidUntil: 1e12 }); her.household = 'h:her';
  for (let k = 1; ; k++) { her.look = k; const h = heartOf(her); if (h.marry > 0.7 && h.pace > 0.7 && h.space < 0.3 && h.drawnTo === 'both') break; }
  const say = (act: Act | Act[], to: PersonId = her.id) => { const p = sim.person(to); you.place = p.place; you.pose = { ...p.pose }; if (p.doing.act === 'sleep') p.doing = { act: 'stand', since: sim.now }; const t = sim.service('talk').open([PLAYER, to]); sim.service('talk').say(PLAYER, '', { to: [to], meaning: meaning(act, { courtesy: 0.6 }) }); const out = t.lines.filter(l => l.by === to).map(l => l.text).join(' '); sim.service('talk').close(t.id); sim.bus.flush(); return out; };
  M.sway(her.id, PLAYER, { like: 0.9, trust: 0.9, draw: 0.9, known: 0.9 }, 'act.like'); say({ act: 'greet' }); const tie = home.tie(her.id)!; tie.stage = 'dating'; tie.since = sim.now - 60 * DAY; tie.dates = 6; tie.parentsMet = ['p:1']; tie.minutes = 3000; S.bond({ a: PLAYER, b: her.id, kind: 'partner', since: sim.now }); S.bond({ a: her.id, b: PLAYER, kind: 'partner', since: sim.now });
  return { sim, home, you, her, theirs, say, M, tie, S };
}
const purse = (sim: Sim) => sim.households.get(sim.player.household!)!;
describe('one roof', () => {
  it('ends the old lease and brings the things along; parting gives back a share and no phantom rent', () => {
    const { sim, her, theirs, home, say, you, tie } = couple('yunpo'), homes = sim.service('homes'); you.money = 3e6; expect(homes.rent(PLAYER, homes.listings()[0].home).ok).toBe(true); const old = homes.lease()!, bag = sim.make('blanket', 1, PLAYER, { in: 'place', id: old.home });
    const before = you.money; say({ act: 'request', prop: { pred: 'act.live_together', who: { ref: 'us' } } }); expect(tie.livesWith).toBe(true); expect(homes.lease()).toBeNull(); expect(purse(sim).home).toBe(theirs); expect(you.money).toBe(before + old.deposit); expect(sim.items.get(bag.id)!.at).toMatchObject({ in: 'place', id: theirs });
    // Rent day comes and goes without a room nobody lives in.
    const paid: string[] = []; sim.bus.on('money.moved', e => { if (e.from === PLAYER && e.why === 'act.rent') paid.push(e.why); }); you.needs.fed = you.needs.rested = 1; sim.run(6 * DAY); expect(paid).toHaveLength(0); expect(sim.households.get(her.household!)!.home).toBe(theirs);
    you.money = 0; purse(sim).money = 500000; sim.run(DAY); expect(you.money, 'nobody starves beside a full purse').toBeGreaterThan(20000); say({ act: 'break_up' }); expect(home.tie(her.id)!.livesWith).toBe(false); expect(sim.households.get(her.household!)!.home).toBe(theirs); expect(you.household).not.toBe(her.household); expect(you.money).toBeGreaterThan(100000);
  }, 120000);
});
describe('a wedding', () => {
  it('can be called off and talked about again, and three minutes in the room are enough to be married', () => {
    const { sim, home, her, say, tie, you, M } = couple('clervanne'); you.money = 3e6; say({ act: 'propose' }); expect(tie.stage).toBe('engaged'); say({ act: 'cancel' }); expect(tie.stage).toBe('dating'); expect(home.plans(her.id).some(p => p.kind === 'wedding')).toBe(false); expect(tie.hurts.length).toBeGreaterThan(0); tie.hurts = []; M.sway(her.id, PLAYER, { like: 0.5, trust: 0.5 }, 'act.like'); say({ act: 'propose' }); expect(tie.stage).toBe('engaged');
    const p = home.plans(her.id).find(p => p.kind === 'wedding')!; while (sim.now < p.from - 60) { you.needs.fed = you.needs.rested = you.needs.health = 1; tie.lastSeen = sim.now; tie.hurts = []; sim.run(Math.min(6 * HOUR, p.from - 60 - sim.now)); } you.place = p.place; for (let i = 0; i < 6 && tie.stage !== 'married'; i++) { you.place = p.place; sim.run(MINUTE); } expect(tie.stage).toBe('married');
  }, 120000);
});
it('ends an English sentence with one full stop, also after p.m.', () => { const E = { day: 'tomorrow', hour: '7 p.m.', place: 'home', name: 'Sua', what: 'soup', other: 'Jun' }, fill = { day: '내일', hour: '일곱 시', place: '집', name: '수아', what: '국', other: '준', E }; for (const lang of ['ko', 'fr'] as const) for (const key of keys[lang]) expect(phrase(lang, key as never, false, fill).en, `${lang}.${key}`).not.toMatch(/\.m\.\./); });
describe('kin', () => {
  it.each([['child', 'parent'], ['parent', 'child'], ['sibling', 'sibling'], ['grandchild', 'grandparent'], ['grandparent', 'grandchild']] as const)('a %s is never a date, whatever they feel', (theirs, mine) => {
    const { sim, home, S, M, say, her } = couple('yunpo'), p = [...sim.people.values()].find(p => p.id !== PLAYER && p.id !== her.id)!; p.born = sim.now - 27 * YEAR;
    S.bond({ a: p.id, b: PLAYER, kind: theirs, since: 0 }); S.bond({ a: PLAYER, b: p.id, kind: mine, since: 0 }); M.sway(p.id, PLAYER, { like: 1, trust: 1, draw: 1, known: 1 }, 'act.like'); expect(home.related(p.id)).toBe(true); for (const act of ['ask_out', 'flirt', 'propose', 'love'] as const) say({ act }, p.id); expect(home.plans(p.id)).toHaveLength(0); expect(['dating', 'engaged', 'married']).not.toContain(home.tie(p.id)!.stage);
  });
});
