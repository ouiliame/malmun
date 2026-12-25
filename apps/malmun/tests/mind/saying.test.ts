import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DAY, HOUR, PLAYER, Sim, type CityId, type Person } from '../../src/core';
import { modules } from '../../src/modules';

/** Two strangers in the street, one of them new in town: what is said, what is agreed, and what is remembered the day after. Real words, every module. */
let kept: typeof Sim.standIns; beforeAll(() => { kept = Sim.standIns; Sim.standIns = null; }); afterAll(() => { Sim.standIns = kept; });
class Street {
  readonly sim: Sim; readonly who: Person; heard: string[] = [];
  constructor(city: CityId, n = 0) {
    this.sim = new Sim(city, 'one', modules); this.sim.run(2 * HOUR); const { sim } = this; const l = [...sim.people.values()].filter(p => p.id !== PLAYER && p.place === null && p.pose.y < 150 && !p.doing.vehicle && (sim.now - p.born) / 84 / DAY > 26 && (sim.now - p.born) / 84 / DAY < 60 && p.temper.warm > 0).sort((a, b) => (a.id < b.id ? -1 : 1)); this.who = l[n];
    sim.bus.on('talk.said', ({ line }) => { if (line.by !== PLAYER && line.to.includes(PLAYER)) this.heard.push(line.text); });
  }
  meet(who = this.who): void { const me = this.sim.player, t = this.sim.service('talk').current(PLAYER); if (t) this.sim.service('talk').close(t.id); this.sim.service('move').stop(who.id); me.place = who.place; me.floor = who.floor; me.pose = { ...who.pose, x: who.pose.x + 1 }; }
  say(text: string, who = this.who): string { this.heard = []; this.sim.act(PLAYER, { do: 'say', text, to: [who.id] }); this.sim.bus.flush(); return this.heard.join(' '); }
  leave(): void { const t = this.sim.service('talk').current(PLAYER); if (t) this.sim.service('talk').close(t.id); }
}
describe('in Yunpo', () => {
  const s: { v?: Street } = {}, t = () => (s.v ??= new Street('yunpo'));
  it('keeps the name it is given, and nothing that is not a name', () => { const x = t(); x.meet(); x.say('안녕하세요'); x.say('저는 카밀이에요'); expect(x.sim.service('mind').recall(x.who.id, PLAYER).some(m => 'pred' in m.what && m.what.pred === 'person.name')).toBe(true); expect(x.say('저 기억하세요?')).toContain('카밀'); });
  it('answers a need with help, never with a bare yes', () => { const x = t(); for (const l of ['배가 고파요', '추워요', '길을 잃었어요', '돈이 없어요', '외로워요', '지갑을 잃어버렸어요', '이 동네에 친구가 없어요', '방을 구하고 있어요', '일자리 있어요?', '어머니가 돌아가셨어요']) { const r = x.say(l); expect(r, l).not.toMatch(/^(네|응|몰라요|네, 좋아요)\.?$/); expect(r.length, l).toBeGreaterThan(8); } });
  it('says the day, the hour and the place, writes it down once, and goes there', () => {
    const x = t(), said = x.say('같이 커피 마실래요?'); expect(said).toMatch(/시.*에서 봬요/); const p = x.sim.service('home').meeting(x.who.id)!; expect(p).toBeTruthy(); expect(said).toContain(x.sim.place(p.place).name.text); expect(x.say('언제 만날까요?')).toContain(x.sim.place(p.place).name.text); expect(x.say('내일 같이 밥 먹을까요?')).toContain('벌써'); expect(x.sim.service('home').plans(x.who.id)).toHaveLength(1); expect(x.sim.service('errands').list().filter(e => e.from === x.who.id && e.state === 'open')).toHaveLength(1); expect(x.sim.service('heart').promises(x.who.id).filter(g => g.kind === 'meet' && g.state === 'open')).toHaveLength(0);
    x.leave(); x.sim.run(p.from + 5 * 60 - x.sim.now); expect(x.who.place).toBe(p.place);
  });
  it('knows how far a named place is, and lets you call off what was agreed', () => { const x = new Street('yunpo'); x.meet(); x.say('안녕하세요'); expect(x.say('시장이 멀어요?')).toMatch(/분/); expect(x.say('뭐 하고 있어요?')).not.toMatch(/모르겠/); expect(x.say('같이 커피 마실래요?')).toMatch(/에서 봬요/); expect(x.sim.service('home').meeting(x.who.id)).toBeTruthy(); expect(x.say('못 갈 것 같아요')).not.toMatch(/^아, 그래요\?$/); expect(x.sim.service('home').meeting(x.who.id)).toBeFalsy(); });
  it('comes back to what you told them, another day', () => { const x = t(); while ((x.sim.now % DAY) / HOUR > 10 || (x.sim.now % DAY) / HOUR < 9 || x.sim.now < 2 * DAY) x.sim.run(HOUR); x.sim.run(DAY); x.meet(); if (x.who.doing.act === 'sleep') x.who.doing = { act: 'stand', since: x.sim.now }; const heard = [x.say('안녕하세요')]; x.say('네'); x.leave(); x.meet(); heard.push(x.say('안녕하세요')); x.leave(); x.meet(); heard.push(x.say('안녕하세요')); expect(heard.join(' ')).toMatch(/방은 구하셨어요|일자리는 찾으셨어요|친해지셨어요|찾으셨어요|힘드시죠/); expect(x.sim.service('home').notes(x.who.id).length).toBeGreaterThan(1); });
});
describe('in Clervanne', () => {
  const s: { v?: Street } = {}, t = () => (s.v ??= new Street('clervanne'));
  it('never tells a woman who asks leave that she is « bonne »', () => { const x = t(); x.meet(); x.say('Bonjour'); for (const l of ['Je peux payer par carte ?', 'Je peux m’asseoir ?', 'Je peux y aller en métro ?', 'Est-ce que je peux entrer ?', 'Je peux vous poser une question ?', 'Qu’est-ce que vous pensez de moi ?']) { const r = x.say(l); expect(r, l).not.toMatch(/bonne|\bbon\b/); expect(r, l).not.toBe(''); } });
  it('knows a street from a sentence with holes in it', () => { const x = t(), r = x.say('Où est la gare ?'); expect(r).toMatch(/C’est .*(minute|juste là)/); expect(r).not.toMatch(/Il y a|station .* Les/); expect(x.say('C’est loin ?')).toMatch(/minute/); });
  it('gives condolences for a death and congratulations for a job', () => { const x = t(); expect(x.say('Ma mère est morte')).toMatch(/condoléances|désolé/); expect(x.say('J’ai trouvé un travail')).toMatch(/Félicitations|Bravo/); expect(x.say('Je m’appelle Camille')).not.toMatch(/unknown/); expect(x.say('Vous vous souvenez de moi ?')).toContain('Camille'); });
  it('takes a coffee offered as a question for the invitation it is', () => { const x = t(), r = x.say('Ça vous dirait de boire un café demain ?'); expect(r).toMatch(/demain|«/); expect(x.sim.service('home').meeting(x.who.id)?.agreed).toBe(true); });
});
