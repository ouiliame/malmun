import { describe, expect, it } from 'vitest';
import { at, DAY, defineModule, HOUR, PLAYER, type CityId, type ItemType } from '../../src/core';
import { T, fill } from '../../src/life/errands/kit';
import { hour, hush, lines, live, person, say, sit, street, until } from './help';
const you = { ref: 'you' } as const, me = { ref: 'me' } as const, cities: CityId[] = ['yunpo', 'clervanne'];
const lease = { rent: 100000, owed: 0, heating: 0 };
/** A cupboard of goods and a lease, as the other folders would supply them. */
const goods = defineModule({ id: 'goods', setup(r) {
  const i = (id: string, concept: ItemType['concept'], tags: string[], gives?: ItemType['gives']): ItemType => ({ id, concept, name: { text: id, en: id }, price: 1, unit: 'piece', size: [0.1, 0.1, 0.1], tags, gives });
  r.items([i('cold_medicine', 'item.cold_medicine', ['medicine'], { health: 0.1 }), i('soup', 'food.soup', ['food'], { fed: 0.4, warmth: 0.2 }), i('rose', 'item.rose', ['gift', 'flower']), i('apple', 'food.apple', ['food'], { fed: 0.1 })]); r.service('homes' as never, { lease: () => lease } as never);
} });
const settle = (s: ReturnType<typeof street>, lord?: string) => { s.households.set('h:me', { id: 'h:me', home: 'pl:5', members: [PLAYER], rent: 100000, rentTo: (lord ?? null) as never, money: 0, paidUntil: 0 }); s.player.household = 'h:me'; Object.assign(s.player.pose, { x: 50, z: -3 }); s.player.money = 500000; };

it('writes both languages properly', () => {
  const v = { a: { ko: '하준', fr: 'Hugo', en: 'x' }, b: { ko: '미나', fr: 'Manon', en: 'y' }, c: { ko: '서울', fr: 'Aïssatou', en: 'z' } };
  expect(fill('{a|이/가} {b|이/가} {a|을/를} {b|와/과}', v, 'ko')).toBe('하준이 미나가 하준을 미나과'); expect(fill('{c|으로/로} {a|으로/로}', v, 'ko')).toBe('서울로 하준으로'); expect(fill('le sac {de:a}, {de:b}, {de:c}', v, 'fr')).toBe('le sac d’Hugo, de Manon, d’Aïssatou'); void T;
});
describe.each(cities)('in %s', city => {
  it('a sick neighbour gets well by medicine, or soup and a kind word', () => {
    for (const way of ['medicine', 'soup'] as const) {
      const s = street(city, [goods]), p = person(s, 74, { home: 3, x: 10, z: -11 }); p.place = 'pl:3'; person(s, 50, { x: 6 }); hour(s, 11, 1, 9.99); p.needs.health = 0.3; const x = until(s, 'sick'); live(s, 30); expect(x.shown).toBe(true); hush(s);
      Object.assign(s.player.pose, { x: p.pose.x + 1, z: p.pose.z }); const g = s.make(way === 'medicine' ? 'cold_medicine' : 'soup', 2, PLAYER, { in: 'person', id: PLAYER }); say(s, p, { act: 'ask', seek: 'what', prop: { pred: 'body.ill', who: you } }); expect(lines(s, p).at(-1)!.en).toMatch(/fever/);
      s.act(PLAYER, { do: 'give', item: g.id, to: p.id, qty: 1 }); live(s, 0.2); say(s, p, { act: 'comfort' }); hush(s); if (way === 'soup') { const g2 = s.carried(PLAYER).find(i => i.type === 'soup')!; s.act(PLAYER, { do: 'give', item: g2.id, to: p.id }); } s.bus.flush(); hush(s); live(s, 15); expect([way, x.d, x.state]).toEqual([way, x.d, 'done']); expect(p.needs.health).toBeGreaterThan(0.7); expect(s.service('mind').opinion(p.id, PLAYER).trust).toBeGreaterThan(0.3);
    }
  });
  it('the landlord waits for a civil word and not for a rude one', () => {
    const run = (level: 'formal' | 'casual', courtesy: number) => { const s = street(city, [goods]), l = person(s, 60, { x: 40 }); settle(s, l.id); lease.owed = 100000; hour(s, 5, 1, 9.99); const x = until(s, 'landlord'); for (let i = 0; i < 40 && x.stage === 'come'; i++) live(s, 1); expect(x.stage).toBe('asked'); say(s, l, { act: 'request', prop: { pred: 'act.wait', who: you } }, { level, courtesy }); return { s, l, x }; };
    expect(run('formal', 0.8).x.stage).toBe('wait'); const { s, l, x } = run('casual', -0.2); expect(x.stage).toBe('asked'); const had = s.player.money; say(s, l, { act: 'pay', money: 40000 }); expect(lease.owed).toBe(60000); expect(s.player.money).toBe(had - 40000); say(s, l, { act: 'yes' }); live(s, 1); expect(x.state).toBe('done');
  });
  it('a hand is promised for the winter kimchi or the vines, and given', () => {
    const s = street(city, [goods]), h = person(s, 58, { x: 20 }); person(s, 30, { x: 30, home: 3 }); hour(s, city === 'yunpo' ? 11 : 9, 3, 9.99); const x = until(s, 'harvest', 9); for (let i = 0; i < 60 && x.stage === 'come'; i++) live(s, 1); say(s, h, { act: 'yes' }); expect(x.stage).toBe('yes'); hush(s);
    s.run(x.due! - s.now); Object.assign(s.player.pose, s.person(h.id).pose); live(s, 1); hush(s); live(s, 0.6); const o = s.offers().find(q => q.id.endsWith('/work'))!; expect(o).toBeTruthy(); const t = s.now; s.act(PLAYER, o.action); live(s, 15); expect(s.now - t).toBeGreaterThan(3 * HOUR); expect(x.state).toBe('done'); expect(s.carried(PLAYER).some(i => /kimchi|wine/.test(i.type))).toBe(true);
  });
  it('and a hand promised and not given is remembered', () => { const s = street(city, [goods]), h = person(s, 58, { x: 20 }); hour(s, city === 'yunpo' ? 11 : 9, 3, 9.99); const x = until(s, 'harvest', 9); for (let i = 0; i < 60 && x.stage === 'come'; i++) live(s, 1); say(s, h, { act: 'yes' }); hush(s); s.player.pose.x = 70; s.run(3 * DAY); expect(x.state).toBe('failed'); expect(s.service('mind').opinion(h.id, PLAYER).trust).toBeLessThan(-0.2); });
  it('singing at night costs money, or an apology', () => {
    for (const sorry of [true, false]) { const s = street(city, [goods]), c = person(s, 40, { x: 5, job: { place: 'pl:0', role: 'job.police_officer', shifts: [], wage: 1, since: 0 } }); s.now = at(1, 5, 2, 23); s.step(); s.act(PLAYER, { do: 'mischief', what: 'sing' }); live(s, 12); const x = sit(s, 'fine')!; expect(x.stage).toBe('asked'); const had = s.player.money; say(s, c, sorry ? [{ act: 'apologize' }, { act: 'promise', prop: { pred: 'act.do', not: true } }] : { act: 'pay' }, { level: 'formal', courtesy: 0.8 }); expect(x.stage).toBe(sorry ? 'warned' : 'paid'); expect(s.player.money).toBe(sorry ? had : had - (city === 'yunpo' ? 30000 : 6800)); }
  });
  it('no metro runs in a strike', () => { const s = street(city, [goods]); s.service('errands').all!().push({ id: 'e:x', kind: 'strike', at: s.now, stage: 'on', stageAt: s.now, r: {}, p: {}, i: {}, d: { from: s.now - 1, to: s.now + HOUR }, shown: false, state: 'offered', title: { text: '', en: '' }, steps: [] }); expect(s.act(PLAYER, { do: 'ride', from: 'm1', to: 'm2' })).toMatchObject({ ok: false, why: 'strike' }); expect(s.service('errands').strike!()).toBe(true); });
});
