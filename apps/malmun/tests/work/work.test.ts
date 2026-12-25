import { beforeEach, describe, expect, it } from 'vitest';
import { DAY, HOUR, meaning, PLAYER, Sim, type Act, type CityId, type Line, type Meaning, type Person, type PersonId, type Place, type PlaceId, type PlaceKind, type Utterance } from '../../src/core';
import work from '../../src/life/work/index';
import { cashLine, frNumber, handsLine, orderLine, sino } from '../../src/life/work/lines';

/** The core's six-house street, with this folder on top: quick, and independent of everyone else. */
const small = (city: CityId = 'yunpo') => new Sim(city, 'one', [work]);
const put = (sim: Sim, who: PersonId, place: PlaceId) => { const b = sim.plan.buildings.get(sim.place(place).building!)!; Object.assign(sim.person(who), { place, floor: 0 }); Object.assign(sim.person(who).pose, { x: b.x, z: b.z, y: 0 }); };
const of = (sim: Sim, kind: PlaceKind): Place => [...sim.plan.places.values()].find(p => p.kind === kind)!;
let said = 0;
/** Someone behind the counter, the player in front of it. */
const face = (sim: Sim, kind: PlaceKind): { seller: Person; place: Place; say: (a: Act | Act[], m?: Partial<Meaning['manner']>) => Meaning[] } => {
  const place = of(sim, kind), seller = [...sim.people.values()].find(p => p.id !== PLAYER && (sim.now - p.born) / (84 * DAY) > 20)!; seller.job = { place: place.id, role: 'job.shop_clerk', shifts: Array(7).fill([0, 24]), wage: 10000, since: 0 }; put(sim, seller.id, place.id); put(sim, PLAYER, place.id);
  const talk = sim.service('talk').open([PLAYER, seller.id]);
  return { seller, place, say(a, m) { const line: Utterance = { id: ++said, at: sim.now, lang: sim.plan.lang, by: PLAYER, to: [seller.id], place: place.id, text: '', tokens: [], en: '', meaning: meaning(a, m) }; const r = sim.hear(line, talk).get(seller.id)!; for (const x of r.do) sim.act(seller.id, x); return r.say; } };
};
const order = (type: string, n: number, sim: Sim): Act => ({ act: 'order', lines: [{ what: { ref: 'kind', concept: sim.itemTypes.get(type)!.concept }, qty: { n }, mods: [] }] });
/** In the bag, or on the table in front of them. */
const have = (sim: Sim, type: string) => [...sim.carried(PLAYER), ...sim.service('trade').table(PLAYER)].filter(i => i.type === type).reduce((a, i) => a + i.qty, 0);

describe('buying by speaking', () => {
  it('sells what was said, not what was meant', () => {
    const sim = small(), f = face(sim, 'bakery'), before = sim.player.money, each = sim.service('trade').price(f.place.id, 'salt_bread', PLAYER);
    f.say(order('salt_bread', 4, sim)); expect(have(sim, 'salt_bread')).toBe(0); expect(sim.player.money).toBe(before);
    f.say({ act: 'pay' }); expect(have(sim, 'salt_bread')).toBe(4); expect(before - sim.player.money).toBe(4 * each); expect(sim.purse(f.place.id)).toBe(4 * each);
  });
  it('gives back the shelf when an order is cancelled or left behind', () => {
    const sim = small(), f = face(sim, 'bakery'), t = sim.service('trade'), n = t.left(f.place.id, 'loaf'); f.say(order('loaf', 2, sim)); expect(t.left(f.place.id, 'loaf')).toBe(n - 2); f.say({ act: 'cancel' }); expect(t.left(f.place.id, 'loaf')).toBe(n);
    f.say(order('loaf', 2, sim)); sim.bus.emit('place.left', { who: PLAYER, place: f.place.id }); sim.bus.flush(); expect(t.left(f.place.id, 'loaf')).toBe(n); expect(t.bill(PLAYER, f.place.id)).toBeNull();
  });
  it('serves a table first, and minds when nobody pays', () => {
    const sim = small(), f = face(sim, 'cafe'); let broken = 0; sim.bus.on('law.broken', () => void broken++); f.say(order('americano', 1, sim)); expect(have(sim, 'americano')).toBe(0); sim.service('talk').close(sim.service('talk').current(PLAYER)!.id); for (let i = 0; i < 400 && !have(sim, 'americano'); i++) { put(sim, f.seller.id, f.place.id); sim.step(); } expect(have(sim, 'americano')).toBe(1); expect(sim.carried(PLAYER).some(i => i.type === 'americano')).toBe(false);
    const like = sim.service('mind').opinion(f.seller.id, PLAYER).trust; sim.bus.emit('place.left', { who: PLAYER, place: f.place.id }); sim.bus.flush(); sim.bus.flush(); expect(broken).toBe(1); expect(sim.service('mind').opinion(f.seller.id, PLAYER).trust).toBeLessThan(like); f.say({ act: 'pay' }); expect(sim.service('trade').bill(PLAYER, f.place.id)).toBeNull();
  });
  it('changes a line instead of adding one when the order is corrected', () => {
    const sim = small(), f = face(sim, 'cafe'), t = sim.service('trade'), one = t.price(f.place.id, 'americano', PLAYER), n = t.left(f.place.id, 'americano'), bill = () => t.bill(PLAYER, f.place.id), line = (qty: number, more: Partial<Line>): Act => { const o = order('americano', qty, sim) as Extract<Act, { act: 'order' }>; return { act: 'order', lines: [{ ...o.lines[0], ...more }] }; };
    f.say(order('americano', 4, sim)); f.say([{ act: 'no' }, order('americano', 2, sim)]); expect(bill()!.total).toBe(2 * one); expect(t.left(f.place.id, 'americano')).toBe(n - 2);
    f.say(line(3, { change: 'to' })); expect(bill()!.lines[0].qty).toBe(3); f.say(line(1, { change: 'less' })); expect(bill()!.total).toBe(2 * one); const other = t.goods(f.place.id).find(g => g.type !== 'americano')!, o = order(other.type, 1, sim) as Extract<Act, { act: 'order' }>; f.say({ act: 'order', lines: [{ ...o.lines[0], instead: { ref: 'kind', concept: 'item.thing' } }] }); expect(bill()!.lines.map(l => [l.type, l.qty])).toEqual([[other.type, 2]]); expect(t.left(f.place.id, 'americano')).toBe(n);
    f.say({ act: 'cancel', lines: [{ ...o.lines[0], qty: { n: 1, vague: 'all' } }] }); expect(bill()).toBeNull();
  });
  it('packs what was meant to be eaten here, and leaves on the table what nobody took', () => { const sim = small(), f = face(sim, 'cafe'); f.say(order('americano', 2, sim)); f.say({ act: 'order', lines: [], how: 'takeaway' }); f.say({ act: 'pay' }); expect(sim.carried(PLAYER).find(i => i.type === 'americano')?.qty).toBe(2); f.say(order('americano', 1, sim)); f.say({ act: 'pay' }); expect(sim.service('trade').table(PLAYER)).toHaveLength(1); sim.bus.emit('place.left', { who: PLAYER, place: f.place.id }); sim.bus.flush(); expect([...sim.items.values()].filter(i => i.type === 'americano').map(i => i.qty)).toEqual([2]); });
  it('never sells more than is there', () => { const sim = small(), f = face(sim, 'bakery'), n = sim.service('trade').left(f.place.id, 'loaf'); f.say(order('loaf', 99, sim)); expect(sim.service('trade').bill(PLAYER, f.place.id)!.lines[0].qty).toBe(n); });
});

describe('finding work', () => {
  const setup = () => { const sim = small(), f = face(sim, 'cafe'), o = sim.service('work').openings().find(o => o.place === f.place.id)!; expect(o).toBeTruthy(); return { sim, f, o }; };
  it('hires someone polite who can come', () => { const { sim, f, o } = setup(); f.say([{ act: 'greet' }, { act: 'apply' }], { courtesy: 0.6 }); f.say({ act: 'yes' }); const r = f.say({ act: 'yes' }); expect(r[0].acts[0].act).toBe('hire'); expect(sim.player.job).toBeNull(); f.say({ act: 'accept' }); expect(sim.player.job).toMatchObject({ place: o.place, role: o.job.role }); });
  it('sends away someone rude', () => { const { sim, f } = setup(); f.say({ act: 'apply' }, { courtesy: -0.8, level: 'casual' }); f.say({ act: 'yes' }, { courtesy: -0.8, level: 'casual' }); f.say({ act: 'yes' }, { courtesy: -0.8, level: 'casual' }); f.say({ act: 'yes' }); expect(sim.player.job).toBeNull(); });
  it('fires someone who never comes', () => { const { sim, o } = setup(); sim.service('work').hire(PLAYER, o); const left: string[] = []; sim.bus.on('job.left', d => { if (d.who === PLAYER) left.push(d.why); }); sim.run(8 * DAY); expect(left).toEqual(['fired']); });
});

/** Does every moment of a shift, well or badly. */
const live = (sim: Sim, well: boolean) => {
  const shift = sim.service('shift'), seen: string[] = [];
  for (let i = 0; i < 200000 && shift.now(); i++) { sim.step(); const t = shift.now()?.task; if (!t) continue; seen.push(t.kind);
    if (!well) shift.answer({ pass: true }); else if (t.kind === 'serve') shift.answer({ tray: t.want.map(w => ({ ...w })) }); else if (t.kind === 'change') shift.answer({ change: t.given - t.total }); else if (t.kind === 'show') shift.answer({ point: t.want }); else if (t.kind === 'hands') shift.answer({ verb: t.verb, thing: t.thing, qty: t.qty }); else if (t.kind === 'teach') shift.answer({ word: t.answer[0] }); else { Object.assign(sim.player.pose, sim.plan.doors.get(t.doors[0])!.at); expect(sim.act(PLAYER, { do: 'knock', door: t.doors[0] }).ok).toBe(true); } }
  return seen;
};
const toShift = (sim: Sim, place: PlaceId) => { const s = sim.player.job!.shifts; for (let i = 0; i < 9 * 24; i++) { const h = (sim.now % DAY) / HOUR, d = s[Math.floor(sim.now / DAY) % 7]; if (d && h >= d[0] - 0.3 && h < d[0]) break; sim.run(HOUR / 4); } put(sim, PLAYER, place); };
describe('a shift', () => {
  for (const city of ['yunpo', 'clervanne'] as const) it(`is worked by hand and paid in ${city}`, () => {
    const sim = small(city), roles = new Set<string>(); let kinds: string[] = [];
    for (const o of sim.service('work').openings()) { sim.service('work').hire(PLAYER, o); toShift(sim, o.place); const before = sim.player.money; expect(sim.act(PLAYER, { do: 'work', place: o.place, until: 0 }), o.job.role).toEqual({ ok: true }); const k = live(sim, true); kinds.push(...k); roles.add(o.job.role); expect(k.length, o.job.role).toBeGreaterThan(2); expect(sim.player.money - before, o.job.role).toBeGreaterThan(city === 'yunpo' ? 15000 : 1500); }
    expect(roles.size).toBeGreaterThan(1); expect(kinds).toContain('serve');
  });
  it('raises good work and tires of bad work', () => {
    const run = (well: boolean) => { const sim = small(), o = sim.service('work').openings().find(o => o.place === of(sim, 'cafe').id)!; sim.service('work').hire(PLAYER, o); const wage = o.job.wage; let n = 0; for (; n < 12 && sim.player.job; n++) { toShift(sim, o.place); sim.act(PLAYER, { do: 'work', place: o.place, until: 0 }); live(sim, well); } return { wage, now: sim.player.job?.wage ?? 0 }; };
    const good = run(true), bad = run(false); expect(good.now).toBeGreaterThan(good.wage); expect(bad.now).toBe(0);
  });
  it('pays no more than half as much again after years of good work, unless you run the place', () => { const sim = small(), o = sim.service('work').openings().find(o => o.place === of(sim, 'cafe').id)!; sim.service('work').hire(PLAYER, o); for (let n = 0; n < 150; n++) { toShift(sim, o.place); sim.player.needs.health = 1; sim.act(PLAYER, { do: 'work', place: o.place, until: 0 }); live(sim, true); } expect(sim.player.job!.wage).toBeGreaterThan(o.job.wage); expect(sim.player.job!.wage).toBeLessThanOrEqual(o.job.wage * 2); }, 60000);
  it('remembers who was sent away', () => { const { sim, f } = (() => { const sim = small(), f = face(sim, 'cafe'); return { sim, f }; })(), o = sim.service('work').openings().find(o => o.place === f.place.id)!; sim.service('work').hire(PLAYER, o); sim.service('work').leave(PLAYER, 'fired'); sim.service('work').hire(PLAYER, { ...o, place: 'pl:2' }); sim.service('work').leave(PLAYER, 'fired'); f.say([{ act: 'greet' }, { act: 'apply' }], { courtesy: 0.6 }); f.say({ act: 'yes' }); f.say({ act: 'yes' }); f.say({ act: 'yes' }); expect(sim.player.job).toBeNull(); });
});

describe('a room', () => {
  let sim: Sim; beforeEach(() => { sim = small(); sim.households.clear(); });
  it('is let, paid for and lost', () => {
    const homes = sim.service('homes'), l = homes.listings()[0]; sim.player.money = 1e6; expect(homes.rent(PLAYER, l.home)).toEqual({ ok: true }); expect(1e6 - sim.player.money).toBe(l.rent + l.deposit + l.fee); expect(sim.households.get(sim.player.household!)!.home).toBe(l.home);
    sim.run(15 * DAY); expect(homes.lease()!.owed).toBe(0); sim.player.money = 0; sim.households.get(sim.player.household!)!.money = 0; sim.run(29 * DAY); expect(homes.lease()).toBeNull();
  });
  it('cannot be had without the money', () => { sim.player.money = 10; expect(sim.service('homes').rent(PLAYER, sim.service('homes').listings()[0].home).why).toBe('no_money'); });
});

describe('the town’s money', () => {
  it('stays in proportion over three years', () => {
    const sim = small(), wealth = () => { const v = [...sim.households.values()].map(h => h.money + h.members.reduce((a, m) => a + sim.person(m).money, 0)).sort((a, b) => a - b); return { mid: v[v.length >> 1], top: v[v.length - 1], low: v[0] }; }; const seen = [];
    for (let y = 0; y < 3; y++) { sim.run(84 * DAY); seen.push(wealth()); } console.log(seen, [...sim.tills]); for (const w of seen) { expect(w.mid).toBeGreaterThan(50000); expect(w.mid).toBeLessThan(5e6); expect(w.top).toBeLessThan(3e7); expect(w.low).toBeGreaterThanOrEqual(0); } expect(seen[2].mid / seen[1].mid).toBeLessThan(1.5); for (const m of sim.tills.values()) expect(m).toBeLessThan(2e7);
  });
  it('lets a small shop live at a fair price and not at a greedy one', () => {
    const run = (margin: number) => { const sim = small(), shop = sim.service('shop'); sim.player.money = 3e6; for (const p of sim.people.values()) if (p.id !== PLAYER) p.job = null; const u = shop.toLet().find(u => sim.place(u.place).kind === 'cafe') ?? shop.toLet()[0]; if (!u) throw new Error('nothing to let'); expect(shop.open(u.place, 'cafe', '창가')).toBeNull(); shop.margin(margin); const before = sim.player.money; for (let d = 0; d < 21; d++) { put(sim, PLAYER, u.place); for (const [t, n] of Object.entries(shop.mine()!.stock)) if (n < 20) shop.stock(t, 20 - n); sim.run(DAY); } shop.take(); return sim.player.money - before; };
    const fair = run(1), greedy = run(1.9); console.log({ fair, greedy }); expect(fair).toBeGreaterThan(0); expect(greedy).toBeLessThan(fair);
  });
});

it('continues a saved shift exactly', () => { const sim = small(), o = sim.service('work').openings()[0]; sim.service('work').hire(PLAYER, o); toShift(sim, o.place); sim.act(PLAYER, { do: 'work', place: o.place, until: 0 }); for (let i = 0; i < 100; i++) sim.step(); const again = Sim.load(sim.save(), [work]); for (let i = 0; i < 400; i++) { sim.step(); again.step(); } expect(again.save()).toEqual(sim.save()); });
it('speaks numbers properly', () => {
  expect([14500, 10000, 35600, 110000, 1100].map(sino)).toEqual(['만 사천오백', '만', '삼만 오천육백', '십일만', '천백']); expect([21, 71, 80, 81, 99, 200, 250].map(frNumber)).toEqual(['vingt et un', 'soixante et onze', 'quatre-vingts', 'quatre-vingt-un', 'quatre-vingt-dix-neuf', 'deux cents', 'deux cent cinquante']);
  expect(orderLine('yunpo', [{ type: 'salt_bread', qty: 2 }, { type: 'americano', qty: 1 }], 0, false).text).toBe('소금빵 두 개하고 아메리카노 한 잔 주세요.'); expect(orderLine('clervanne', [{ type: 'croissant', qty: 2 }, { type: 'baguette', qty: 1 }], 0, false).text).toBe('Bonjour, je voudrais deux croissants et une baguette, s’il vous plaît.');
  expect(handsLine('yunpo', 'kitchen', 'cut', 'onion', 3, true).text).toBe('양파 세 개 썰어 줘.'); expect(handsLine('clervanne', 'dawn', 'out', 'baguette', 12, false).text).toBe('Sortez douze baguettes du four, s’il vous plaît.'); expect(cashLine('clervanne', 2000).text).toBe('Tenez, vingt euros.');
});
describe('getting it wrong at work', () => {
  const until = (sim: Sim, kind: string) => { const shift = sim.service('shift'); for (let i = 0; i < 100000 && shift.now(); i++) { const t = shift.now()!.task; if (t?.kind === kind) return t; if (t) shift.answer(t.kind === 'serve' ? { tray: t.want.map(w => ({ ...w })) } : { pass: true }); else sim.step(); } throw new Error(`no ${kind}`); };
  const atCafe = () => { const sim = small(), o = sim.service('work').openings().find(o => o.place === of(sim, 'cafe').id)!; sim.service('work').hire(PLAYER, o); toShift(sim, o.place); expect(sim.act(PLAYER, { do: 'work', place: o.place, until: 0 }).ok).toBe(true); return { sim, shift: sim.service('shift'), place: o.place }; };
  it('gets one correction, then the customer goes, and nothing is sold', () => { const { sim, shift, place } = atCafe(), t = until(sim, 'serve'); if (t.kind !== 'serve') throw new Error(); const wrong = t.want.map(w => ({ ...w, qty: w.qty + 1 })), till = sim.purse(place), done = shift.now()!.done; expect(shift.answer({ tray: wrong })).toBe(false); expect(shift.now()!.task).toBe(t); expect(t.line.text).toMatch(/^아니요/); shift.answer({ tray: wrong }); expect(shift.now()!.task).toBeNull(); expect(shift.now()!.done).toBe(done + 1); expect(shift.now()!.good).toBe(0); expect(sim.purse(place)).toBe(till); });
  it('loses the difference when too much change is given', () => { const { sim, shift, place } = atCafe(); let t; try { t = until(sim, 'change'); } catch { return expect.unreachable('no cash all shift'); } if (t.kind !== 'change') throw new Error(); const till = sim.purse(place); shift.answer({ change: t.given - t.total + 1000 }); expect(sim.purse(place)).toBe(till - 1000); });
});
