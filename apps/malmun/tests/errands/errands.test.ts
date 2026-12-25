import { describe, expect, it } from 'vitest';
import { PLAYER, type CityId } from '../../src/core';
import { hour, hush, lines, live, person, say, sit, street, until } from './help';
const you = { ref: 'you' } as const, me = { ref: 'me' } as const, cities: CityId[] = ['yunpo', 'clervanne'];

describe.each(cities)('a crying child in %s', city => {
  const scene = (cause: string) => { const s = street(city), mum = person(s, 36, { x: 20 }), kid = person(s, 8, { family: mum.id, x: 4 }); hour(s, 10, 1, 9.99); kid.needs.mood = 0.2; const x = until(s, 'crying'); x.d.cause = cause; s.service('move').stop(kid.id); Object.assign(kid.pose, { x: 1, z: 2 }); x.d.spot = { x: 1, y: 0, z: 2 }; live(s, 7); return { s, mum, kid, x }; };
  it('will not say why at once, says it when trusted, and is taken home', () => {
    const { s, kid, x } = scene('lost'); expect(kid.doing.act).toBe('cry');
    say(s, kid, { act: 'ask', seek: 'why', prop: { pred: 'act.cry', who: you } }); expect(x.stage).toBe('cry'); expect(lines(s, kid).at(-1)!.en).toBe('It’s nothing…');
    say(s, kid, { act: 'comfort' }, { level: 'casual', warmth: 0.6 }); say(s, kid, { act: 'offer', prop: { pred: 'act.help', who: me, to: you } }, { level: 'casual' }); expect(x.stage).toBe('told');
    expect(lines(s, kid).at(-1)!.en).toMatch(/way home/); const e = s.service('errands').focus()!; expect(e.steps.at(-1)!.text.text).toMatch(/s 2|2, s/);
    say(s, kid, { act: 'invite', prop: { pred: 'act.go', who: { ref: 'us' } } }); expect(x.stage).toBe('walk'); hush(s);
    // The child follows the player to the door.
    for (let i = 0; i < 60 && x.state === 'open'; i++) { s.player.pose.x = Math.max(-30, s.player.pose.x - 1.2); s.player.pose.z = -4; live(s, 1); } expect(x.state).toBe('done'); expect(s.service('mind').opinion(kid.id, PLAYER).trust).toBeGreaterThan(0.2);
  });
  it('closes up when pressed and runs from an insult', () => {
    const { s, kid, x } = scene('broke'), ask = { act: 'ask', seek: 'why', prop: { pred: 'act.cry', who: you } } as const; say(s, kid, ask); const t = x.d.trust as number; say(s, kid, ask); say(s, kid, ask); expect(x.d.trust as number).toBeLessThan(t);
    say(s, kid, { act: 'insult' }); expect(x.state).toBe('failed'); expect(s.service('mind').opinion(kid.id, PLAYER).like).toBeLessThan(-0.3);
  });
  it('keeps score of a broken promise', () => {
    const { s, kid, mum, x } = scene('broke'); say(s, kid, { act: 'promise', prop: { pred: 'act.tell', not: true } }); say(s, kid, { act: 'comfort' }); expect(x.stage).toBe('told'); hush(s); const before = s.service('mind').opinion(kid.id, PLAYER).trust;
    say(s, mum, { act: 'tell', prop: { pred: 'act.break', who: { ref: 'person', id: kid.id } } }); expect(s.service('mind').opinion(kid.id, PLAYER).trust).toBeLessThan(before - 0.3); expect(s.service('mind').opinion(mum.id, PLAYER).trust).toBeGreaterThan(0.2);
  });
  it('is fetched by a parent when nobody stops', () => { const { s, kid, x } = scene('grand'); s.player.pose.x = 60; s.run(4 * 3600); expect(['done', 'failed']).toContain(x.state); expect(s.service('errands').holds!(kid.id)).toBe(false); });
});

describe.each(cities)('a lost wallet in %s', city => {
  const scene = () => { const s = street(city), o = person(s, 45, { x: 20 }); hour(s, 5, 1, 9.99); const had = o.money, x = until(s, 'wallet'), i = s.items.get(x.i.wallet)!; return { s, o, had, x, i }; };
  it('goes back whole, and the money with it', () => {
    const { s, o, had, x, i } = scene(); expect(o.money).toBeLessThan(had); if (i.at.in === 'world') Object.assign(s.player.pose, i.at.pose); live(s, 0.5); const offer = s.offers().find(a => a.id.startsWith('take/'))!; expect(s.act(PLAYER, offer.action).ok).toBe(true); s.run(120); expect(x.shown).toBe(true);
    hush(s); Object.assign(o.pose, { x: s.player.pose.x + 1, z: s.player.pose.z }); say(s, o, { act: 'give', what: { ref: 'kind', concept: 'item.wallet' } }); live(s, 0.2); expect(o.money).toBe(had); expect(x.stage).toBe('reward');
    const mine = s.player.money; say(s, o, { act: 'decline' }); expect(s.player.money).toBe(mine); expect(x.state).toBe('done'); expect(s.service('mind').opinion(o.id, PLAYER).trust).toBeGreaterThan(0.4);
  });
  it('is noticed when it comes back empty', () => {
    const { s, o, had, x, i } = scene(); if (i.at.in === 'world') Object.assign(s.player.pose, i.at.pose); s.act(PLAYER, { do: 'take', item: i.id }); hush(s); Object.assign(o.pose, { x: s.player.pose.x + 30 }); const mine = s.player.money, take = s.offers().find(a => a.id.endsWith('/cash'))!; s.act(PLAYER, take.action); expect(s.player.money).toBeGreaterThan(mine);
    Object.assign(o.pose, { x: s.player.pose.x + 1, z: s.player.pose.z }); s.act(PLAYER, { do: 'give', item: i.id, to: o.id }); s.bus.flush(); expect(x.state).toBe('failed'); expect(o.money + s.player.money).toBe(had + mine); expect(s.service('mind').opinion(o.id, PLAYER).trust).toBeLessThan(-0.4);
  });
});

it.each(cities)('a stranger offers the way on the first morning in %s', city => {
  const s = street(city), g = person(s, 40, { x: 25 }); for (let i = 0; i < 200 && !lines(s, g).length; i++) live(s, 1); expect(lines(s, g)[0].en).toMatch(/looking for your way/);
  say(s, g, { act: 'tell', prop: { pred: 'feeling.hungry', who: me } }); const x = sit(s, 'guide')!; expect(x.stage).toBe('lead'); expect(s.service('errands').list()[0].steps[0].done).toBe(false);
});
it.each(cities)('goes on exactly after a save in %s', async city => {
  const s = street(city), mum = person(s, 36, { x: 20 }); person(s, 8, { family: mum.id, x: 4 }).needs.mood = 0.1; person(s, 71, { x: 10, home: 3 }); s.run(5 * 3600);
  const { Sim } = await import('../../src/core'), mod = (await import('../../src/life/errands')).default, b = Sim.load(JSON.parse(JSON.stringify(s.save())), [mod]); s.run(3 * 3600); b.run(3 * 3600); expect(b.save()).toEqual(s.save());
});
