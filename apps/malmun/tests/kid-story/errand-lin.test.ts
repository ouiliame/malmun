import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/core';
import { type Role } from '../../src/kid/contract';
import { Days } from './days';

describe('the first errand', () => {
  it('can be done with the wrong word, by saying what the thing looks like', () => {
    const l = new Days(); l.at(6, 10.2); l.by('mother'); l.live(14); l.by('mother'); l.say('응, 내가 갔다 올게!', 'talk', 12); expect(l.sim.player.money).toBeGreaterThanOrEqual(2000); const m = l.sim.player.money; l.sim.service('days'); l.by('shopkeeper'); l.live(6); l.say('그거요… 까먹었어요', 'talk', 8); l.by('shopkeeper'); l.say('노랗고 길쭉한 거', 'talk', 10);
    expect(l.sim.carried(PLAYER).some(i => i.type === 'kid.sprouts')).toBe(true); expect(l.sim.player.money).toBe(m - 1500); l.by('mother'); l.live(9); expect(l.run('errand')!.beat).toBe('done'); expect(l.page()).toContain('혼자 심부름을 했다');
  });
});
describe('the new child', () => {
  it('learns the words you give her and remembers them tomorrow', () => {
    const l = new Days(); l.at(7, 9.4); l.by('teacher'); l.live(16); expect(l.run('lin')!.beat).toBe('met'); for (const w of ['공이야', '자동차', '인형이야']) { l.at(7, 11, 0); l.bring('lin' as Role); for (let i = 0; i < 90 && !(l.run('lin')!.data.now); i++) { l.bring('lin' as Role); l.live(1); } l.bring('lin' as Role); l.say(w, 'talk', 9); } expect(l.run('lin')!.data['w.ball']).toBe(1); expect(l.run('lin')!.data['w.doll']).toBe(1); l.live(10); l.bring('lin' as Role); l.say('반!', 'talk', 8); expect(l.run('lin')!.data.friend).toBe(1);
    l.at(7, 15.4); l.at(8, 9.6); l.by('lin' as Role); l.live(8); expect(l.said.map(s => s.text).join()).toMatch(/나 공 알아/);
  });
});
