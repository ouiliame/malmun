import { describe, expect, it } from 'vitest';
import { DAY, HOUR, PLAYER, type Prop } from '../../src/core';
import { town } from './town';

const by = (p: `p:${string}`, to?: `p:${string}`, pred: Prop['pred'] = 'act.help'): Prop => ({ pred, who: { ref: 'person', id: p }, ...(to ? { to: { ref: 'person', id: to } } : {}), tense: 'past' });

describe('memory', () => {
  it('fades by the night, slower for what hurt, and keeps what is recalled', () => {
    const { sim, M, id } = town('yunpo', { a: {} }), keep = (feel: number, about: `pl:${string}`) => M.remember(id('a'), { at: sim.now, about: [about], what: by(id('a')), by: id('a'), place: null, how: 'saw', weight: 0.5, feel, sure: 1 });
    const dull = keep(0, 'pl:1'), sharp = keep(-0.9, 'pl:2'); sim.run(6 * DAY); expect(sharp.weight).toBeGreaterThan(dull.weight * 2); sim.run(20 * DAY); expect(M.recall(id('a'), 'pl:1')).toHaveLength(0); expect(M.recall(id('a'), 'pl:2')).toHaveLength(1);
  });
});
describe('a favour returned', () => {
  it('helps the one who once helped, and not a stranger in the same trouble', () => {
    const run = (helped: boolean) => { const t = town('yunpo', { giver: { money: 0 }, owing: { money: 900000, temper: { warm: 0.1 } } }, [['giver', 'owing', 'neighbour', 'neighbour']]), { sim, H, M, id } = t; if (helped) for (let i = 0; i < 2; i++) H.witness(by(id('giver'), id('owing')), id('giver'), { to: id('owing') }); const before = M.opinion(id('owing'), id('giver')).owes; let paid = 0; sim.bus.on('money.moved', e => { if (e.from === id('owing') && e.to === id('giver') && e.why === 'act.help') paid += e.money; }); for (let h = 0; h < 40; h++) { t.gather('giver', 'owing'); sim.run(HOUR); } return { paid, before }; };
    const yes = run(true), no = run(false); expect(yes.before).toBeGreaterThan(0.3); expect(yes.paid).toBeGreaterThan(0); expect(no.paid).toBe(0);
  });
});
describe('a feud', () => {
  it('grows out of one insult between proud households, draws in the families, and does not start between gentle ones', () => {
    const run = (proud: number, calm: number, warm: number) => {
      const T = { temper: { proud, calm, warm } }, t = town('yunpo', { kim: { ...T, house: 'k' }, kimSon: { ...T, house: 'k', age: 24 }, park: { ...T, house: 'p' }, parkWife: { ...T, house: 'p' } }, [['kim', 'kimSon', 'parent', 'child'], ['park', 'parkWife', 'spouse', 'spouse'], ['kim', 'park', 'neighbour', 'neighbour']]), { sim, H, M, id } = t; let quarrels = 0; sim.bus.on('mind.quarrel', () => void quarrels++);
      H.witness(by(id('kim'), id('park'), 'act.insult'), id('kim'), { to: id('park') }); for (let h = 0; h < 432; h++) { t.gather('kim', 'kimSon', 'park', 'parkWife'); sim.run(HOUR / 6); } return { quarrels, feuds: H.feuds(), son: M.opinion(id('kimSon'), id('park')).like, wife: M.opinion(id('parkWife'), id('kim')).like };
    };
    const hot = run(0.9, -0.8, -0.6), mild = run(-0.8, 0.8, 0.8); expect(hot.quarrels).toBeGreaterThan(1); expect(hot.feuds).toHaveLength(1); expect(hot.wife).toBeLessThan(-0.1); expect(mild.feuds).toHaveLength(0); expect(mild.quarrels).toBeLessThan(hot.quarrels);
  });
});
describe('a rumour', () => {
  const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], ring = names.map((n, i) => [n, names[(i + 1) % 8], 'friend', 'friend'] as [string, string, 'friend', 'friend']);
  it('travels from mouth to mouth, is believed less each time, and is changed on the way in some towns', () => {
    let reached = 0, twisted = 0; for (let s = 0; s < 16; s++) {
      const t = town('clervanne', Object.fromEntries(names.map(n => [n, { temper: { curious: 0.8 } }])), ring, `r${s}`), { sim, H, M, id } = t; t.gather(...names); H.witness(by(id('b'), id('c'), 'act.steal'), id('b'), { to: id('c'), unseen: true }); const start = M.recall(id('c'), id('b')).find(m => 'pred' in m.what && m.what.pred === 'act.steal')!;
      for (let h = 0; h < 48; h++) { t.gather(...names); sim.run(HOUR); } for (const n of names) for (const p of [...names].map(id)) for (const m of M.recall(id(n), p, 40)) if (m.story === start.story && m.how === 'told') { reached++; expect(m.sure).toBeLessThan(1); expect(m.hops).toBeGreaterThan(0); if (m.twisted) twisted++; }
    }
    expect(reached).toBeGreaterThan(12); expect(twisted).toBeGreaterThan(0);
  });
  it('turns people against somebody who did nothing in front of them, and a trusted denial undoes it', () => {
    const t = town('clervanne', { witness: { temper: { calm: 1 } }, victim: {}, friend: {}, thief: {} }, [['witness', 'friend', 'friend', 'friend'], ['victim', 'friend', 'sibling', 'sibling']]), { sim, H, M, id } = t; t.enter(); t.gather('witness', 'victim', 'thief'); sim.person(id('friend')).place = 'pl:1';
    H.witness(by(id('thief'), id('victim'), 'act.steal'), id('thief'), { to: id('victim') }); const before = M.opinion(id('friend'), id('thief')).like; H.tell(id('witness'), id('friend')); const after = M.opinion(id('friend'), id('thief')).like; expect(after).toBeLessThan(before);
    M.sway(id('friend'), PLAYER, { trust: 1, like: 1 }, 'act.help'); t.gather('friend'); const told = M.recall(id('friend'), id('thief'))[0], pred = (told.what as Prop).pred; t.tell('friend', { act: 'tell', prop: { ...by(told.by!, undefined, pred), not: true } }); expect(told.sure).toBeLessThan(0.3); expect(M.opinion(id('friend'), id('thief')).like).toBeGreaterThan(after);
  });
});
describe('what the player says and does', () => {
  it('forgives a real apology, and hears the third one for the same hurt with less patience', () => {
    const { H, id, tell, enter, gather, sim } = town('yunpo', { ajumma: { temper: { proud: 0.3 } } }); enter(); gather('ajumma'); tell('ajumma', { act: 'insult' }); const heat = H.grudge(id('ajumma'), PLAYER)!.heat; expect(heat).toBeGreaterThan(0.3); const said = tell('ajumma', { act: 'apologize', for: { pred: 'act.insult' } }, { courtesy: 0.9 }); expect((H.grudge(id('ajumma'), PLAYER)?.heat ?? 0)).toBeLessThan(heat); expect(said.length).toBeGreaterThan(0);
    for (let i = 0; i < 4; i++) tell('ajumma', { act: 'insult' }); const a = H.grudge(id('ajumma'), PLAYER)!.heat; tell('ajumma', { act: 'apologize' }, { courtesy: 0 }); const b = H.grudge(id('ajumma'), PLAYER)!.heat; tell('ajumma', { act: 'apologize' }, { courtesy: 0 }); const c = H.grudge(id('ajumma'), PLAYER)!.heat; expect(a - b).toBeGreaterThan(b - c); expect(sim.now).toBeGreaterThan(0);
  });
  it('minds tu and 반말 from a stranger who should know better, and agrees on it with a friend', () => {
    for (const city of ['yunpo', 'clervanne'] as const) { const run = (level: 'casual' | 'polite') => { const t = town(city, { neighbour: { age: 58, temper: { formal: 0.5 } } }); t.enter(); t.gather('neighbour'); t.sim.player.speaks[t.sim.plan.lang] = 0.8; for (let i = 0; i < 4; i++) t.tell('neighbour', { act: 'greet' }, { level }); return t.M.opinion(t.id('neighbour'), PLAYER).like; }; expect(run('casual'), city).toBeLessThan(0); expect(run('polite'), city).toBeGreaterThan(0); }
    const t = town('clervanne', { amie: { age: 28 } }); t.enter(); t.gather('amie'); t.M.sway(t.id('amie'), PLAYER, { like: 0.6, known: 0.6 }, 'act.talk'); expect(t.tell('amie', { act: 'greet' }).some(a => a.act === 'invite' && a.prop.pred === 'act.say_tu')).toBe(true); t.tell('amie', { act: 'yes' }); expect(t.M.opinion(t.id('amie'), PLAYER).speech).toBe('casual');
  });
  it('keeps an appointment, waits, and holds it against you when you don’t come', () => {
    const t = town('clervanne', { ami: { temper: { warm: 0.6 } } }), { sim, M, id } = t; t.enter(); t.gather('ami'); M.sway(id('ami'), PLAYER, { like: 0.7, known: 0.7, trust: 0.4 }, 'act.talk'); const yes = t.tell('ami', { act: 'invite', prop: { pred: 'act.drink', where: { ref: 'place', id: 'pl:4' }, when: { at: sim.now + 5 * HOUR } } }); expect(yes.some(a => a.act === 'accept')).toBe(true);
    const trust = M.opinion(id('ami'), PLAYER).trust; sim.player.place = null; sim.player.pose = { x: 70, y: 0, z: 30, yaw: 0 }; sim.run(5 * HOUR + 20 * 60); expect(sim.person(id('ami')).place).toBe('pl:4'); sim.run(HOUR); expect(M.opinion(id('ami'), PLAYER).trust).toBeLessThan(trust); expect(M.recall(id('ami'), PLAYER).some(m => 'pred' in m.what && m.what.pred === 'act.break_promise')).toBe(true);
  });
  it('brings somebody over to thank you, and somebody else to have it out with you', () => {
    const run = (pred: Prop['pred']) => { const t = town('yunpo', { a: { temper: { warm: 0.4, calm: -0.5, proud: 0.4 } } }), { sim, H, id } = t; t.enter(); t.gather('a'); sim.person(id('a')).pose.x = -46; H.witness(by(PLAYER, id('a'), pred), PLAYER, { to: id('a') }); const said: string[] = []; sim.bus.on('talk.said', e => { if (e.line.by === id('a') && e.line.to.includes(PLAYER)) said.push(...e.line.meaning.acts.map(x => x.act)); }); for (let i = 0; i < 1200 && !said.length; i++) sim.step(); return said; };
    expect(run('act.save')).toContain('thank'); expect(run('act.steal')).toContain('complain');
  });
  it('catches a lie told to somebody who was there', () => {
    const t = town('yunpo', { seer: {}, one: {}, two: {} }), { H, M, id } = t; t.enter(); t.gather('seer', 'one', 'two'); H.witness(by(id('one'), id('two'), 'act.steal'), id('one'), { to: id('two') }); const was = M.opinion(id('seer'), PLAYER).trust; const said = t.tell('seer', { act: 'tell', prop: { ...by(id('seer'), id('two'), 'act.steal'), who: { ref: 'me' } } }); expect(said[0].act).toBe('no'); expect(M.opinion(id('seer'), PLAYER).trust).toBeLessThan(was);
  });
});
describe('a whole street', () => {
  it('goes to bed, gets up, and lives the same life after a save', async () => {
    const { Sim } = await import('../../src/core'), mind = (await import('../../src/people/mind')).default, a = new Sim('yunpo', 'x', [mind]); a.run(17 * HOUR + 40 * 60); const p = [...a.people.values()].filter(q => q.id !== PLAYER); expect(p.filter(q => q.doing.act === 'sleep').length / p.length).toBeGreaterThan(0.7); const b = Sim.load(a.save(), [mind]); a.run(9 * HOUR); b.run(9 * HOUR); expect(b.save()).toEqual(a.save()); expect(p.filter(q => q.doing.act === 'sleep').length / p.length).toBeLessThan(0.2);
  });
});
