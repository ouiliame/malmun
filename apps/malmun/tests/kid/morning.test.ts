import { describe, expect, it } from 'vitest';
import { dist, PLAYER, Sim, YEAR } from '../../src/core';
import { ID } from '../../src/kid/contract';
import { modules } from '../../src/modules';
import { Life } from './life';

describe('waking up at five', () => {
  const l = new Life({ name: '지훈' }), { sim } = l, house = sim.service('house'), mum = sim.person(ID.mother);
  it('is in one’s own room, with the family about', () => {
    expect(house.roomAt(sim.player.pose)).toBe('mine'); expect(sim.player.doing.act).toBe('sleep'); expect(Math.floor((sim.now - sim.player.born) / YEAR)).toBe(5); expect(sim.carried(PLAYER)).toHaveLength(0);
    expect(house.roomAt(mum.pose)).toBe('kitchen'); expect(mum.doing.act).toBe('cook'); expect(sim.service('days').scene().id).toBe('wake');
    expect(sim.place(house.home).building && sim.plan.buildings.get(sim.place(house.home).building!)!.floors).toBeLessThan(3);
  });
  it('the mother calls by name, from the kitchen', () => { l.live(8); expect(l.said.some(s => s.by === ID.mother && s.text.includes('지훈아') && s.loud === 'shout')).toBe(true); });
  it('one walks to her, asks badly for bread, hears it said rightly, and has bread', () => {
    l.beside(mum.id); expect(dist(sim.player.pose, mum.pose)).toBeLessThan(2.4); l.live(8); const back = l.say('빵 줘요 나 먹다'); expect(back.join(' ')).toMatch(/빵 먹고 싶어\?/); expect(sim.carried(PLAYER).map(i => i.type)).toContain('bread_ko');
    const bread = sim.carried(PLAYER)[0]; expect(sim.service('hands').do('eat', bread.id)).toBe(true); expect(sim.carried(PLAYER)).toHaveLength(0);
  });
  it('a sentence in English is understood too, and answered in Korean', () => { const back = l.say('milk please'); expect(back.join(' ')).toMatch(/우유/); });
  it('nobody is cross about nonsense', () => { const back = l.say('부 바 뿌뿌'); expect(back.length).toBeGreaterThan(0); expect(back.join(' ')).not.toMatch(/틀렸|다시 말해/); });
  it('a whisper in one’s room does not reach the kitchen, a shout does', () => { const r = house.room('mine')!; l.walk({ x: r.x, y: r.y, z: r.z }); l.live(2); const n = l.said.length; l.say('엄마', 'whisper', 4); expect(l.said.slice(n + 1).filter(s => s.by === mum.id && s.to === PLAYER && /왜|응|엄마 여기/.test(s.text))).toHaveLength(0); expect(l.say('엄마!', 'shout', 6).length).toBeGreaterThan(0); });
  it('the door opens and the street is outside', () => { const d = sim.place(house.home).doors.map(x => sim.plan.doors.get(x)!)[0]; expect(sim.doors.get(d.id)!.locked).toBe(false); l.walk(house.kindergarten, 400); expect(sim.player.place).toBe(house.kindergarten); });
  it('a life is saved and goes on the same', () => { const g = sim.save(), b = Sim.load(g, modules); expect(b.child).toBe(true); expect(b.player.name.given).toBe('지훈'); for (let i = 0; i < 400; i++) { sim.step(); b.step(); } expect(b.service('days').day()).toBe(sim.service('days').day()); expect(dist(b.person(ID.mother).pose, sim.person(ID.mother).pose)).toBeLessThan(0.01); });
});
