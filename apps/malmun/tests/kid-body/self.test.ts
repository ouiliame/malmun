import { describe, expect, it } from 'vitest';
import { dateOf, dist, PLAYER, Sim, YEAR } from '../../src/core';
import { figureOf } from '../../src/people/bodies/figure';
import { ID } from '../../src/kid/contract';
import { dreamOf, retell } from '../../src/kid/self/dream';
import { said } from '../../src/kid/self/birthday';
import { kinOf, wearing } from '../../src/kid/self/looks';
import { all, Body } from './body';

describe('a small body', () => {
  const l = new Body({ name: '지훈' }), { sim } = l; l.live(1); l.up();
  /** What is really drawn: with both parents, as src/people/bodies asks for it. */
  const drawn = () => wearing(figureOf(sim.player, 'yunpo', sim.now, kinOf(sim, sim.player)), l.self.made());
  it('looks as the mirror says, and a row changes only what it names', () => {
    for (const hair of l.self.hairs()) for (const glasses of [true, false]) { l.self.make({ hair, glasses }); expect(drawn()).toMatchObject({ hairstyle: hair, glasses }); }
    const face = () => JSON.stringify([drawn().face, drawn().skin]), first = (l.self.make({ face: 0 }), face()); l.self.make({ hair: l.self.hairs()[1], glasses: true, top: 0x2f7a63 }); expect(face()).toBe(first); l.self.make({ glasses: false });
    const all = new Set<string>(), tall: number[] = []; for (let f = 0; f < l.self.faces; f++) { l.self.make({ face: f }); all.add(face()); tall.push(l.self.tall()); expect(l.self.pyjama()).toBe(0xb9cbd6); } expect(all.size).toBe(l.self.faces); expect(Math.max(...tall) - Math.min(...tall)).toBeLessThan(0.03); l.self.make({ face: 0 });
  });
  it('jumps and comes down where it was', () => { const y = sim.player.pose.y; expect(l.self.jump()).toBe(true); let top = y; for (let i = 0; i < 30; i++) { sim.step(); top = Math.max(top, sim.player.pose.y); } expect(top - y).toBeGreaterThan(0.2); expect(sim.player.pose.y).toBeCloseTo(y, 1); });
  it('sits down on the floor and gets up again', () => { expect(l.self.sit()).toBe(true); expect(sim.player.doing.act).toBe('kid_down'); l.self.sit(); expect(sim.player.doing.act).toBe('stand'); });
  it('a sound is a deed: crying is seen and answered', () => { l.beside(ID.mother); const back = l.say('으앙'); expect(sim.player.doing.act === 'kid_cry' || back.length > 0).toBe(true); expect(back.join(' ')).toMatch(/왜 울어/); l.live(6); expect(sim.player.doing.act).not.toBe('kid_cry'); });
  it('sulking turns away and is coaxed', () => { const back = l.say('흥!'); expect(back.join(' ')).toMatch(/삐졌/); l.live(12); });
  it('a fall brings somebody, and saying it does not hurt is enough', () => { l.live(3); l.self.tumble('test'); expect(sim.service('needs').level('hurt')).toBeGreaterThan(0.5); sim.intent.x = 1; const x = sim.player.pose.x; l.live(1); expect(sim.player.pose.x).toBeCloseTo(x, 3); sim.intent.x = 0; expect(l.till(() => !!l.heard(/괜찮|안 다쳤/), 20)).toBe(true); l.live(2); const back = l.say('하나도 안 아파!'); expect(back.join(' ')).toMatch(/씩씩|역시|장하/); l.live(3); expect(sim.service('needs').level('hurt')).toBe(0); expect(sim.player.doing.act).not.toMatch(/kid_/); });
  it('rides on mother’s back, sees from higher up, and gets down', () => { l.beside(ID.mother); const back = l.say('업어 줘'); expect(back.join(' ')).toMatch(/어부바/); expect(l.self.riding()).toBe(ID.mother); expect(sim.player.pose.y - sim.person(ID.mother).pose.y).toBeGreaterThan(0.4); l.say('내려 줘'); l.live(3); expect(l.self.riding()).toBeNull(); expect(Math.abs(sim.player.pose.y - sim.person(ID.mother).pose.y)).toBeLessThan(0.1); });
  it('goes on the same after a save', () => { const g = JSON.parse(JSON.stringify(sim.save())), b = Sim.load(g, all); expect(b.service('self').made()).toEqual(l.self.made()); for (let i = 0; i < 200; i++) { sim.step(); b.step(); } expect(dist(b.player.pose, sim.player.pose)).toBeLessThan(0.01); });
});
describe('a night', () => {
  const l = new Body({ name: '하루' }), { sim } = l; l.beside(ID.mother); l.say('빵 먹고 싶어'); l.say('우유 주세요'); l.hour(20.2);
  it('falls asleep in bed and dreams of the day', () => { const b = sim.service('house').spot('sleep', 'mine')!; Object.assign(sim.player.pose, b.pose); sim.player.doing = { act: 'sleep', since: sim.now, furniture: b.furniture.id }; expect(l.till(() => l.self.dreaming(), 90)).toBe(true); const d = l.self.dream()!; expect(d.parts).toHaveLength(3); expect(d.parts.map(p => p.line.text).join(' ')).toMatch(/빵|우유/); expect(l.till(() => !sim.skipping, 200)).toBe(true); expect(dateOf(sim.now).hours).toBeCloseTo(7.33, 0); expect(sim.service('days').day()).toBe(2); });
  it('the dream can be told', () => { l.up(); l.beside(ID.mother); l.live(5); const back = l.say(l.self.dream()!.parts[0].line.text); expect(back.join(' ')).toMatch(/꿈/); });
  it('who stays out is carried home', () => { l.hour(22); sim.player.pose.x += 0.01; l.walk(sim.service('house').kindergarten, 200); l.up(); l.hour(23.45); expect(l.till(() => sim.player.place === sim.service('house').home && sim.player.doing.act === 'sleep', 90)).toBe(true); });
});
describe('words', () => {
  it('a dream uses the right particles', () => { const d = dreamOf(1, { words: [{ thing: 'food.bread', word: { text: '빵', en: 'bread' }, mine: 3, heard: 0 }, { thing: 'drink.milk', word: { text: '우유', en: 'milk' }, mine: 1, heard: 1 }], who: [{ name: '콩이', en: 'Kong', pet: true, n: 1 }], lines: [{ name: '할머니', en: 'Grandma', text: '많이 먹어', textEn: 'Eat up' }] }, n => Math.min(1, n - 1)); expect(d.parts.map(p => p.line.text)).toEqual(['콩이가 커다란 빵을 타고 바다에 갔어.', '하늘에서 우유가 비처럼 내렸어.', '할머니가 “많이 먹어” 하고 웃었어.']); });
  it('a dream is told in English without a Korean word in it', () => { const w = (thing: string, text: string, en: string) => ({ thing, word: { text, en }, mine: 1, heard: 1 }); for (const [a, b] of [[w('food.rice', '밥', 'rice'), w('food.egg', '계란', 'an egg')], [w('food.egg', '계란', 'an egg'), w('food.bread', '빵', 'bread')]]) for (const p of dreamOf(1, { words: [a, b], who: [{ name: '엄마', en: 'Mum', pet: false, n: 3 }], lines: [] }, () => 0).parts) for (const t of [p.line, retell(p)]) { expect(t.en).not.toMatch(/[가-힣]/); expect(t.text).toMatch(/[가-힣]/); } const [ride, rain] = dreamOf(1, { words: [w('food.rice', '밥', 'rice'), w('food.egg', '계란', 'an egg')], who: [{ name: '엄마', en: 'Mum', pet: false, n: 3 }], lines: [] }, () => 0).parts; expect(retell(ride).en).toBe('Mum rode on some rice!'); expect(retell(rain).en).toBe('It rained eggs from the sky!'); });
  it('heights are read aloud', () => { expect(said(116)).toBe('백십육'); expect(said(109)).toBe('백구'); expect(said(120)).toBe('백이십'); });
  it('six is taller than five', () => { const l = new Body(), a = l.self.tall(), e = l.sim.build.eye; l.sim.player.born = Math.floor(l.sim.now - 6 * YEAR); l.sim.bus.emit('kid.birthday', { age: 6 }); l.live(1); expect(l.self.tall()).toBeGreaterThan(a + 0.03); expect(l.sim.build.eye).toBeGreaterThan(e); void PLAYER; });
});
