import { describe, expect, it } from 'vitest';
import { dateOf } from '../../src/core';
import { ID } from '../../src/kid/contract';
import { Body } from './body';
const sleep = (l: Body) => { const { sim } = l, b = sim.service('house').spot('sleep', 'mine')!; l.hour(21); Object.assign(sim.player.pose, b.pose); sim.player.place = sim.service('house').home; sim.player.doing = { act: 'sleep', since: sim.now, furniture: b.furniture.id }; l.live(12); l.till(() => !sim.skipping && dateOf(sim.now).hours > 7 && dateOf(sim.now).hours < 12, 120); };

describe('a cold', () => {
  const l = new Body({ name: '하루' }), { sim } = l; l.live(1); l.self.catchCold(1, 'test'); sleep(l);
  it('begins with a hand on the forehead', () => { expect(l.till(() => l.self.ill()?.stage === 'asked', 40)).toBe(true); expect(l.till(() => !!l.heard(/어디가 아파\?/), 30)).toBe(true); expect(sim.service('needs').level('ill')).toBeGreaterThan(0.6); });
  it('says where it hurts, sleeps, and goes to the doctor on mother’s back', () => { expect(l.say('배고파').join(' ')).toMatch(/죽/); expect(l.self.ill()?.stage).toBe('asked'); const back = l.say('배 아파'); expect(back.join(' ')).toMatch(/배가 아파\?/); expect(l.till(() => l.self.riding() === ID.mother, 90)).toBe(true); const at = { ...sim.player.pose }; l.live(60); expect(Math.hypot(sim.player.pose.x - at.x, sim.player.pose.z - at.z)).toBeGreaterThan(20); expect(l.self.riding()).toBe(ID.mother); expect(l.till(() => sim.player.place !== null && sim.place(sim.player.place).kind === 'clinic', 320)).toBe(true); expect(sim.place(sim.player.place!).name.text).toMatch(/소아과/); });
  it('the doctor asks and looks; whatever is said, one goes home seen and praised', () => {
    expect(l.till(() => !!l.heard(/어디가 아파서 왔어요/), 90)).toBe(true); for (const t of ['배 아파요', '아아아', '싫어요!', '네', '고맙습니다', '안녕히 계세요']) { l.say(t, 'talk', 9); if (l.self.ill()?.stage === 'home') break; } expect(l.till(() => l.self.ill()?.stage === 'home', 60)).toBe(true); expect(l.till(() => !!l.heard(/정말 씩씩했어/), 30)).toBe(true);
  });
  it('medicine at home, and next morning it is gone', () => { expect(l.till(() => l.self.ill()?.stage === 'medicine' && !!l.heard(/딸기맛/), 400)).toBe(true); l.live(6); expect(l.say('아~', 'talk', 8).join(' ')).toMatch(/꿀꺽/); l.till(() => l.self.ill()?.stage === 'rest', 10); expect(l.self.ill()?.stage).toBe('rest'); sleep(l); l.up(); l.beside(ID.mother); expect(l.till(() => l.self.ill() === null, 60)).toBe(true); expect(l.till(() => !!l.heard(/열 다 내렸네/), 20)).toBe(true); expect(sim.service('needs').level('ill')).toBe(0); });
});
describe('saying nothing at all', () => { it('ends well too', () => { const l = new Body(); l.live(1); l.self.catchCold(1, 'test'); sleep(l); const seen = new Set<string>(); expect(l.till(() => { seen.add(l.self.ill()?.stage ?? 'none'); return l.self.ill()?.stage === 'rest'; }, 1500)).toBe(true); expect([...seen]).toEqual(expect.arrayContaining(['asked', 'going', 'waiting', 'home', 'medicine', 'rest'])); }); });
