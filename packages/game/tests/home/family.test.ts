import { describe, expect, it } from 'vitest';
import { DAY, dateOf, HOUR, meaning, MINUTE, PLAYER, Sim, YEAR, type Act, type CityId, type Manner, type PersonId } from '../../src/core';
import family from '../../src/life/family/index';
import { heartOf, spark } from '../../src/life/family/heart';
import { hourWord, josa, keys, phrase } from '../../src/life/family/phrases';

/** One street, plain services, and this folder. */
function town(city: CityId = 'yunpo') {
  const sim = new Sim(city, 'family', [family]), home = sim.service('home'), you = sim.player, ids = [...sim.people.keys()].filter(i => i !== PLAYER), own = [...sim.plan.places.values()].filter(p => p.kind === 'home');
  const her = sim.person(ids[0]); her.sex = 'm'; her.born = you.born; her.temper = { warm: 0.4, calm: 0.2, formal: 0, curious: 0, proud: 0, thrifty: 0 };
  for (let k = 1; ; k++) { her.look = k; const h = heartOf(her); if (h.drawnTo === 'm' ? false : (h.drawnTo === 'f' || h.drawnTo === 'both') && h.marry > 0.7 && h.children > 0.8 && h.pace > 0.7 && h.space < 0.3 && spark(her, you) > 0.5) break; }
  const say = (act: Act | Act[], to: PersonId = her.id, manner: Partial<Manner> = {}) => { if (!sim.service('talk').current(PLAYER)) sim.service('talk').open([PLAYER, to]); const t = sim.service('talk').current(PLAYER)!, n = t.lines.length; sim.service('talk').say(PLAYER, '', { to: [to], meaning: meaning(act, manner) }); const out = t.lines.slice(n + 1).map(l => l.text).join(' '); sim.service('talk').close(t.id); sim.bus.flush(); return out; };
  const meet = (id: PersonId = her.id) => { const p = sim.person(id); sim.service('move').stop(PLAYER); you.pose = { ...p.pose }; you.place = p.place; you.floor = p.floor; };
  const fond = (n = 0.6) => sim.service('mind').sway(her.id, PLAYER, { like: n, trust: n, draw: n, known: n }, 'act.like');
  /** Live on, going wherever an agreed appointment is. */
  const live = (days: number, attend = true) => { const end = sim.now + days * DAY; while (sim.now < end) { const p = home.plans().find(p => p.agreed && sim.now >= p.from && sim.now < p.until); if (attend && p) { you.place = p.place; const host = sim.person(p.host); if (host.place === p.place) you.pose = { ...host.pose }; } sim.run(10 * MINUTE); const q = home.waitingOn(); if (attend && q && !q.what.startsWith('hurt') && q.from === her.id) say({ act: 'yes' }); } };
  return { sim, home, you, her, say, meet, fond, live, own };
}
describe('two people with wills', () => {
  it('a stranger says no, someone fond says yes and turns up', () => {
    const t = town(); t.meet(); t.say({ act: 'ask_out' }); expect(t.home.plans()).toHaveLength(0); t.fond(0.5); const line = t.say({ act: 'ask_out' }); expect(line).toMatch(/요\.$/); const p = t.home.plans()[0]; expect(p.kind).toBe('date');
    while (t.sim.now < p.from + 5 * MINUTE) t.sim.run(5 * MINUTE); expect(t.her.place).toBe(p.place);
  });
  it('takes the hour you said, not the one you meant', () => { const t = town(); t.fond(); t.meet(); const at = (Math.floor(t.sim.now / DAY) + 1) * DAY + 15 * HOUR; t.say({ act: 'ask_out', prop: { pred: 'act.meet', when: { at } } }); expect(t.home.plans()[0].from).toBe(at); });
  it('nobody under twenty and nobody already spoken for', () => { const t = town(); t.fond(1); t.meet(); t.her.born = t.sim.now - 17 * YEAR; t.say({ act: 'ask_out' }); expect(t.home.plans()).toHaveLength(0); t.her.born = t.you.born; const other = [...t.sim.people.keys()].find(i => i !== PLAYER && i !== t.her.id)!; t.sim.service('society').bond({ a: t.her.id, b: other, kind: 'spouse', since: 0 }); t.say({ act: 'ask_out' }); expect(t.home.plans()).toHaveLength(0); });
  it('remembers being stood up, wants to hear what for, and mends', () => {
    const t = town(); t.fond(); t.meet(); t.say({ act: 'ask_out' }); const p = t.home.plans()[0]; t.you.place = null; t.you.pose = { x: 70, y: 0, z: 20, yaw: 0 }; t.sim.run(p.from + 2 * HOUR - t.sim.now); expect(p.state).toBe('missed'); const tie = t.home.tie(t.her.id)!; expect(tie.hurts[0].kind).toBe('stood_up'); const before = tie.hurts[0].weight;
    expect(t.say({ act: 'apologize' })).toContain('뭐가 미안'); expect(tie.hurts[0].weight).toBe(before); t.say({ act: 'apologize', for: { pred: 'act.wait', who: { ref: 'you' } } }, t.her.id, { courtesy: 0.5 }); expect(tie.hurts[0]?.weight ?? 0).toBeLessThan(before * 0.6);
  });
});
for (const city of ['yunpo', 'clervanne'] as CityId[]) it(`${city}: courtship, wedding, a child who speaks from what is said at home`, () => {
  const t = town(city); t.sim.player.money = 5e7; t.fond(0.7); const own = t.own[2] ?? t.own[0]; own.capacity = 5; const h = t.sim.newId('h'); for (const o of [...t.sim.households.values()]) if (o.home === own.id) o.home = null; t.sim.households.set(h, { id: h, home: own.id, members: [PLAYER], rent: 0, rentTo: null, money: 0, paidUntil: 1e12 }); t.you.household = h;
  for (let i = 0; i < 5; i++) { t.meet(); t.say({ act: 'ask_out' }); t.live(3); } expect(t.home.tie(t.her.id)!.stage).toBe('dating'); t.live(18); t.fond(0.3); t.meet(); if (t.home.tie(t.her.id)!.stage === 'dating') t.say({ act: 'propose' }); expect(['engaged', 'married']).toContain(t.home.tie(t.her.id)!.stage);
  t.live(16); const tie = t.home.tie(t.her.id)!; expect(tie.stage).toBe('married'); expect(t.sim.service('family').stage(PLAYER, t.her.id)).toBe('married'); expect(tie.livesWith).toBe(true); expect(t.sim.households.get(t.you.household!)!.members).toContain(t.her.id);
  tie.hurts = []; t.live(12); tie.hurts = []; if (!t.home.expecting()) { t.meet(); t.say({ act: 'tell', prop: { pred: 'act.have_baby', who: { ref: 'me' }, mode: 'want' } }); } expect(t.home.expecting()).not.toBeNull(); t.live(30);
  const kid = t.sim.service('family').children(PLAYER)[0]; expect(kid).toBeTruthy(); const c = t.home.child(kid)!; expect(c.parents).toContain(PLAYER); t.live(9); expect(t.sim.service('family').age(kid)).toBeGreaterThanOrEqual(1); expect(Object.values(c.words).filter(w => w.said && w.text === '물').length).toBe(0);
  const p = t.sim.person(kid), word = city === 'yunpo' ? '물' : 'eau'; t.you.place = p.place; t.you.pose = { ...p.pose }; p.doing = { act: 'stand', since: t.sim.now }; for (let i = 0; i < 6; i++) { p.doing.act = 'stand'; t.sim.service('talk').say(PLAYER, word, { to: [kid], meaning: { ...meaning({ act: 'tell', prop: { pred: 'act.exist' } }), slips: [{ kind: 'word', got: 'wotter', better: word, note: '' }] } }); t.sim.bus.flush(); }
  expect(c.words[word].said).toBeGreaterThan(0); expect(c.borrowed[0].got).toBe('wotter'); expect(t.home.book().some(e => e.text.text.includes(word))).toBe(true); const saved = Sim.load(t.sim.save(), [family]); t.sim.run(6 * HOUR); saved.run(6 * HOUR); expect(saved.save()).toEqual(t.sim.save());
  t.live(150); expect(t.sim.service('family').age(kid)).toBeGreaterThanOrEqual(19);
}, 60000);
it('the one who does all the housework says so', () => { const t = town(); t.fond(0.8); const tie = t.home.tie(t.her.id) ?? (t.meet(), t.say({ act: 'greet' }), t.home.tie(t.her.id)!); tie.livesWith = true; tie.stage = 'dating'; t.home.home().done = { [PLAYER]: 0, [t.her.id]: 200 }; tie.lastSeen = t.sim.now; while (dateOf(t.sim.now).weekday !== 0 || dateOf(t.sim.now).hour !== 1) { tie.lastSeen = t.sim.now; t.home.home().done[t.her.id] = 200; t.sim.run(HOUR); } expect(tie.hurts.map(h => h.kind)).toContain('chores'); });
it('writes the same lines in both languages, with their particles', () => { expect(keys.ko.sort()).toEqual(keys.fr.sort()); for (const k of keys.ko) for (const l of ['ko', 'fr'] as const) for (const c of [true, false]) { const p = phrase(l, k, c, { day: 'd', hour: 'h', place: 'p', name: 'n', what: 'w', other: 'o', E: { day: 'D' } }); expect(p.text.length, k).toBeGreaterThan(1); expect(p.en, k).toBeTruthy(); expect(p.text + p.en).not.toContain('undefined'); } expect(josa('서연', '이', '가')).toBe('서연이'); expect(hourWord('ko', 19 * HOUR)).toBe('저녁 일곱 시'); expect(hourWord('fr', 19.5 * HOUR)).toBe('19 h 30'); });
describe('what was really said', () => {
  const pend = (city: CityId, text: string) => { const t = town(city); t.fond(0.8); t.meet(); t.say({ act: 'greet' }); const s = t.sim.save(); const f = s.systems.family as unknown as { children: Record<string, unknown>; pending: unknown; expecting: unknown }; f.expecting = { due: t.sim.now + 60, parents: [PLAYER, t.her.id], adoption: false, told: true }; const u = Sim.load(s, [family]); u.run(3 * MINUTE); const kid = u.service('family').children(PLAYER)[0]; const g = u.save(); (g.systems.family as unknown as { pending: unknown }).pending = { from: t.her.id, what: 'name', at: u.now }; const w = Sim.load(g, [family]); w.service('talk').open([PLAYER, t.her.id]); w.service('talk').say(PLAYER, text, { to: [t.her.id], meaning: meaning({ act: 'tell', prop: { pred: 'act.do' } }) }); return w.person(kid).name.given; };
  it('gives the child the name you say, in the sentence you say it', () => { expect(pend('yunpo', '하은')).toBe('하은'); expect(pend('yunpo', '이름은 지우로 해요.')).toBe('지우'); expect(pend('yunpo', '하은이 어때요?')).toBe('하은'); expect(pend('clervanne', 'On l’appelle Léon ?')).toBe('Léon'); expect(pend('clervanne', 'Margot.')).toBe('Margot'); });
});
