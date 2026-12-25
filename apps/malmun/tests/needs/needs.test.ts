import { describe, expect, it } from 'vitest';
import { at, dateOf, DAY, HOUR, meaning, MINUTE, PLAYER, Sim, type Act, type ConceptId, type PersonId } from '../../src/core';
import body from '../../src/life/body/index';
import { climate } from '../../src/life/body/climate';
import { foods, RECIPES } from '../../src/life/body/food';
import { guess, ILLS, isVague, signsIn } from '../../src/life/body/illness';
import { arrival, FR, HOME, KO, live, low, mean, put, SHOP, start, type Habit } from './lives';

const plain = (food: string[]): Habit => ({ meals: [8, 12.5, 18.5], food, bed: 23, work: [9, 18], outdoors: [18, 19], talks: 0.3, wash: true, coat: true });
const give = (s: Sim, c: ConceptId, qty = 1) => s.make([...s.itemTypes.values()].find(t => t.concept === c)!.id, qty, PLAYER, { in: 'person', id: PLAYER });
const eat = (s: Sim, c: ConceptId, qty = 1) => s.act(PLAYER, { do: 'consume', item: give(s, c, qty).id, qty });

describe('simulated lives', () => {
  for (const [city, food] of [['yunpo', KO], ['clervanne', FR]] as const) it(`an ordinary year in ${city} is a good one`, () => {
    const l = live(start(city, 'a'), 84, plain(food)); expect(l.faints).toEqual([]); expect(mean(l, 'health')).toBeGreaterThan(0.85); expect(mean(l, 'mood')).toBeGreaterThan(0.6); expect(l.days.filter(d => d.ill).length).toBeLessThan(18); expect(mean(l, 'fed')).toBeGreaterThan(0.55); expect(mean(l, 'rested')).toBeGreaterThan(0.45);
  });
  it('two meals will do, one a day wears you down', () => {
    const two = live(start('yunpo', 'a'), 14, { ...plain(KO), meals: [9, 18.5] }), one = live(start('yunpo', 'a'), 14, { ...plain(KO), meals: [12.5] });
    expect(two.faints).toEqual([]); expect(mean(two, 'health')).toBeGreaterThan(0.9); expect(low(one, 'health')).toBeLessThan(0.6); expect(mean(one, 'mood')).toBeLessThan(mean(two, 'mood') - 0.05); expect(one.faints.length).toBeLessThan(4);
  });
  it('no food ends on the pavement in one to three days, and no sleep too', () => {
    const f = live(start('yunpo', 'a'), 4, { ...plain(KO), meals: [], work: undefined }), s = live(start('yunpo', 'a'), 4, { ...plain(KO), bed: -1, work: undefined }); for (const l of [f, s]) { const h = (l.faints[0] - arrival) / HOUR; expect(h).toBeGreaterThan(24); expect(h).toBeLessThan(72); }
  });
  it('hard work on five hours of sleep costs health and mood but seldom the hospital', () => { const l = live(start('yunpo', 'a'), 28, { ...plain(KO), work: [4, 15], days: [0, 1, 2, 3, 4, 5], job: 'job.dock_worker', bed: 22.5, snooze: 5 }); expect(mean(l, 'rested')).toBeLessThan(0.45); expect(l.faints.length).toBeLessThan(4); expect(l.ills).toContain('body.body_aches'); });
  it('drinking every night stops being fun', () => { const sober = live(start('yunpo', 'a'), 21, plain(KO)), l = live(start('yunpo', 'a'), 21, { ...plain(KO), drinks: 2 }); expect(l.ills.filter(x => x === 'body.hangover').length).toBeGreaterThan(10); expect(mean(l, 'mood', 10)).toBeLessThan(mean(sober, 'mood', 10)); });
  it('nobody to talk to weighs on the mood', () => { const a = live(start('clervanne', 'a'), 14, plain(FR)), b = live(start('clervanne', 'a'), 14, { ...plain(FR), talks: 0 }); expect(mean(b, 'mood', 5)).toBeLessThan(mean(a, 'mood', 5) - 0.05); });
});
describe('warmth', () => {
  const outside = (month: number, coat: boolean) => { const { sim } = start('yunpo', 'w'); sim.now = at(1, month, 2, 9); if (coat) give(sim, 'item.coat'); put(sim, null); sim.run(4 * HOUR); return sim.player.needs.warmth; };
  it('asks for a coat in January and not in June', () => { expect(outside(1, false)).toBeLessThan(0.35); expect(outside(1, true)).toBeGreaterThan(outside(1, false) + 0.2); expect(outside(6, false)).toBeGreaterThan(0.6); });
  it('follows a believable year', () => { for (const c of ['yunpo', 'clervanne'] as const) { const f = climate(c, 'x'), m = (month: number) => { let s = 0; for (let i = 0; i < 168; i++) s += f(at(1, month, 0, i)).temp; return s / 168; }; expect(m(1)).toBeLessThan(8); expect(m(8)).toBeGreaterThan(17); expect(m(8)).toBeLessThan(31); } });
});
describe('nights', () => {
  it('wake you rested, or in time for the shift', () => {
    const { sim } = start('yunpo', 'n'); sim.now = at(1, 3, 2, 23); put(sim, HOME); sim.player.needs.rested = 0.15; let woke = 0; sim.bus.on('body.slept', () => (woke = sim.now)); sim.act(PLAYER, { do: 'use', place: HOME, furniture: 'f1', use: 'sleep' }); sim.run(14 * HOUR); expect(dateOf(woke).hours).toBeGreaterThan(5.5); expect(dateOf(woke).hours).toBeLessThan(10); 
    sim.now = at(1, 3, 3, 22); put(sim, HOME); sim.player.needs.rested = 0.15; sim.player.job = { place: SHOP, role: 'job.fishmonger', shifts: Array(7).fill([4, 12]), wage: 1, since: 0 }; sim.act(PLAYER, { do: 'use', place: HOME, furniture: 'f1', use: 'sleep' }); sim.run(8 * HOUR); expect(dateOf(woke).hours).toBeCloseTo(4 - 70 / 60, 1);
  });
});
describe('illness', () => {
  const ill = (what: 'body.cold' | 'body.upset_stomach') => { const { sim } = start('yunpo', 'i'); put(sim, HOME); sim.run(DAY * 2 + HOUR); for (const p of sim.people.values()) p.needs.fed = 0.9; sim.service('health').afflict(PLAYER, what, 0.8); sim.player.doing = { act: 'sit', since: sim.now }; return sim; }, days = (sim: Sim) => { const t = sim.now; while (sim.service('body').ill(PLAYER) && sim.now < t + 9 * DAY) { sim.run(HOUR); sim.player.needs.fed = 0.8; sim.player.needs.rested = 0.8; } return (sim.now - t) / DAY; };
  it('slows you down, passes, and passes sooner with the right medicine', () => { const a = ill('body.cold'), v = a.service('body').vigour(PLAYER); a.run(18 * HOUR); a.player.needs.rested = a.player.needs.fed = 0.9; expect(a.service('body').vigour(PLAYER)).toBeLessThan(v); const plainly = days(ill('body.cold')), b = ill('body.cold'); b.run(6 * HOUR); expect(b.service('health').treat(PLAYER, 'item.digestive')).toBe(false); expect(b.service('health').treat(PLAYER, 'item.cold_medicine')).toBe(true); expect(days(b) + 0.25).toBeLessThan(plainly); });
  it('reads signs from what was said', () => {
    expect(guess(signsIn({ act: 'tell', prop: { pred: 'feeling.sick', who: { ref: 'kind', concept: 'body.throat', of: { ref: 'me' } } } }))).toBe('body.cold'); expect(guess(signsIn({ pred: 'feeling.sick', what: { ref: 'kind', concept: 'body.belly' } }))).toBe('body.upset_stomach'); expect(guess(['body.ankle'])).toBe('body.sprain'); expect(guess(signsIn({ pred: 'body.fever' }))).toBe('body.flu'); expect(signsIn({ pred: 'feeling.sick', not: true, who: { concept: 'body.head' } })).toEqual([]); expect(isVague({ pred: 'feeling.sick' })).toBe(true);
  });
  it('gets the medicine you asked for, not the one you need', () => {
    const sim = ill('body.cold'), who = [...sim.people.keys()].find(p => p !== PLAYER)! as PersonId; sim.place(SHOP).kind = 'pharmacy'; put(sim, SHOP); const w = sim.person(who); w.place = SHOP; w.pose = { ...sim.player.pose }; w.job = { place: SHOP, role: 'job.pharmacist', shifts: [], wage: 1, since: 0 };
    const talk = sim.service('talk').open([PLAYER, who]), say = (...a: Act[]) => sim.service('talk').say(PLAYER, '', { to: [who], meaning: meaning(a) }), had = sim.player.money;
    say({ act: 'tell', prop: { pred: 'feeling.sick', who: { ref: 'me' } } }); expect(talk.lines.at(-1)!.meaning.acts[0].act).toBe('ask');
    say({ act: 'tell', prop: { pred: 'feeling.sick', what: { ref: 'kind', concept: 'body.stomach' }, who: { ref: 'me' } } }); expect(talk.lines.at(-1)!.meaning.acts[0].act).toBe('offer'); say({ act: 'yes' });
    const got = sim.carried(PLAYER).find(i => sim.itemTypes.get(i.type)!.concept === 'item.digestive'); expect(got).toBeTruthy(); expect(sim.player.money).toBeLessThan(had); expect(sim.service('health').treat(PLAYER, 'item.digestive')).toBe(false);
  });
  it('sends a bill that can be paid at the desk', () => {
    const { sim } = start('clervanne', 'b'); sim.place(SHOP).kind = 'hospital'; put(sim, null); const b = sim.service('health').state(PLAYER) as { strain: number }; sim.player.needs.fed = 0; b.strain = 0.9999; let bill = 0; sim.bus.on('body.billed', e => (bill = e.bill.money)); sim.run(12 * HOUR);
    expect(sim.player.place).toBe(SHOP); expect(bill).toBeGreaterThan(5000); expect(sim.player.needs.fed).toBeGreaterThan(0.3); const o = sim.offers().find(o => o.id === 'pay:hospital')!; expect(o).toBeTruthy(); expect(sim.act(PLAYER, o.action).ok).toBe(true); sim.step(); expect(sim.service('health').bills()).toHaveLength(0); expect(sim.service('errands').list()[0].state).toBe('done');
  });
});
describe('food', () => {
  it('fills, warms, bores and spoils', () => {
    const { sim } = start('yunpo', 'f'), n = sim.player.needs; n.fed = 0.2; n.warmth = 0.3; expect(eat(sim, 'food.kimchi_stew').ok).toBe(true); expect(n.fed).toBeCloseTo(0.7, 1); expect(n.warmth).toBeGreaterThan(0.4); n.fed = 0.97; expect(eat(sim, 'food.gimbap')).toMatchObject({ ok: false, why: 'full' });
    const old = give(sim, 'food.gimbap', 4); old.made = sim.now - 5 * DAY; n.fed = 0.1; sim.act(PLAYER, { do: 'consume', item: old.id }); expect(sim.service('health').state(PLAYER).ills.map(i => i.what)).toContain('body.upset_stomach');
  });
  it('is cooked from what the shops sell, and a bag of rice lasts', () => {
    const { sim } = start('yunpo', 'c'); sim.player.household = 'h:x'; sim.households.set('h:x', { id: 'h:x', home: HOME, members: [PLAYER], rent: 0, rentTo: null, money: 0, paidUntil: sim.now + DAY }); put(sim, HOME); give(sim, 'food.rice_raw'); give(sim, 'food.egg', 2);
    const r = sim.service('health').recipes(PLAYER, HOME).find(r => r.recipe.id === 'food.egg_rice')!; expect(r.missing).toEqual([]); const t = sim.now; expect(sim.act(PLAYER, { do: 'cook', recipe: r.recipe.id, at: 'f1', place: HOME, items: r.items as never })).toMatchObject({ ok: true }); sim.run(HOUR); expect(sim.now).toBeGreaterThan(t); const has = sim.carried(PLAYER).map(i => sim.itemTypes.get(i.type)!.concept); expect(has).toContain('food.egg_rice'); expect(has).toContain('food.rice_raw'); expect(sim.carried(PLAYER).find(i => sim.itemTypes.get(i.type)!.concept === 'food.egg')!.qty).toBe(1);
  });
  it('names every dish and ingredient in both kitchens', () => { for (const c of ['yunpo', 'clervanne'] as const) { const known = new Set(foods(c).map(f => f.concept)); for (const r of RECIPES[c]) for (const x of [r.makes, ...r.needs]) expect(known.has(x), `${c} ${x}`).toBe(true); for (const k of Object.values(ILLS)) for (const h of k.helps) if (h !== 'item.hangover_drink' || c === 'yunpo') expect(known.has(h), `${c} ${h}`).toBe(true); } });
});
it('speaks for the body, agreeing with the speaker in French', () => { const { sim } = start('clervanne', 'a'); sim.player.needs.rested = 0.15; const s = () => sim.service('health').feelings(PLAYER).find(f => f.key === 'tired')!.aloud.text; sim.player.sex = 'f'; expect(s()).toBe('Je suis un peu fatiguée.'); sim.player.sex = 'm'; expect(s()).toBe('Je suis un peu fatigué.'); });
it('goes on after loading as if nothing happened', () => { const { sim } = start('yunpo', 's'); put(sim, HOME); sim.service('health').afflict(PLAYER, 'body.flu', 0.7); sim.player.needs.rested = 0.1; sim.act(PLAYER, { do: 'use', place: HOME, furniture: 'f1', use: 'sleep' }); sim.run(3 * HOUR); const t = Sim.load(sim.save(), [body]); sim.run(20 * HOUR); t.run(20 * HOUR); expect(t.save()).toEqual(sim.save()); });
