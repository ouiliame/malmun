import { describe, expect, it } from 'vitest';
import { dist, PLAYER } from '../../src/core';
import { ID } from '../../src/kid/contract';
import { spoken } from '../../src/kid/days/moments';
import { Life } from '../kid/life';

const until = (l: Life, ok: () => boolean, seconds: number): boolean => { for (let i = 0; i < seconds * 2; i++) { if (ok()) return true; l.live(0.5); } return ok(); };
const jump = (l: Life, hour: number): void => { const h = (l.sim.now % 86400) / 3600; if (hour > h) l.sim.run((hour - h) * 3600); l.up(); for (const n of l.sim.service('needs').all()) l.sim.service('needs').ease(n.id, 1, 'looked after'); };
const put = (l: Life, at: { x: number; y: number; z: number }): void => { l.up(); Object.assign(l.sim.player.pose, at); l.sim.player.place = l.sim.service('interiors').at(at); };

describe('one childhood', () => {
  it('the mother walks you to the kindergarten by the hand, and says goodbye at the door', () => {
    const l = new Life(), { sim } = l, t = sim.service('outside').town; jump(l, 8.42); const d = t.door(t.house.home); put(l, t.before(d, 3, 0)); expect(until(l, () => l.said.some(s => s.by === ID.mother && /손 잡고 갈까/.test(s.text)), 40)).toBe(true); l.live(3); l.say('응, 손!', 'talk', 3); expect(sim.service('move').isMoving(PLAYER)).toBe(true);
    expect(until(l, () => l.said.some(s => s.by === ID.mother && /다 왔다/.test(s.text)), 330)).toBe(true); expect(dist(sim.person(ID.mother).pose, sim.player.pose)).toBeLessThan(5); expect(dist(sim.player.pose, t.door(t.house.kindergarten))).toBeLessThan(12); expect(sim.service('days').known('walk.mother')).not.toBeNull(); expect(l.say('엄마, 안녕!', 'talk', 5).join(' ')).toMatch(/이따 봐/);
  }, 240000);
  it('or lets you go alone when you say so', () => { const l = new Life(), t = l.sim.service('outside').town; jump(l, 8.42); put(l, t.before(t.door(t.house.home), 3, 0)); until(l, () => l.said.some(s => /손 잡고 갈까/.test(s.text)), 40); l.live(3); expect(l.say('나 혼자 갈래', 'talk', 8).join(' ')).toMatch(/혼자 갈 수 있어/); expect(t.st.walk.leg).toBe('no'); expect(l.sim.service('days').known('walk.alone')).not.toBeNull(); });
  it('a need nobody spoke of is noticed, and then seen to', () => { const l = new Life(), { sim } = l, N = sim.service('needs'); l.beside(ID.mother); l.live(12); N.ease('toilet', 1, ''); N.add('toilet', 1, 'test'); expect(until(l, () => N.level('toilet') < 0.2, 90)).toBe(true); expect(sim.service('days').known('self.wet')).toBeNull(); });
  it('and if it was too late, nobody minds', () => { const l = new Life(), { sim } = l, t = sim.service('outside').town, N = sim.service('needs'); jump(l, 16); put(l, t.before(t.door(t.house.home), 3, 0)); N.add('toilet', 1, 'test'); expect(until(l, () => !!sim.service('days').known('self.wet'), 120)).toBe(true); expect(N.level('toilet')).toBe(0); expect(l.said.map(s => s.text).join(' ')).not.toMatch(/혼나|창피/); });
  it('there is a place at the table for you, and mouthfuls in the bowl', () => {
    const l = new Life(), { sim } = l, c = sim.service('acorns').class, H = sim.service('hands'); jump(l, 12.02); put(l, c.s.rooms.pose({ x: 8.3, z: 3, yaw: 0 })); l.live(2); expect(c.phase).toBe('lunch'); expect(H.near().some(t => t.id === 'kg:mine')).toBe(true); expect(H.do('sit', 'kg:mine')).toBe(true); expect(until(l, () => c.seated(), 25)).toBe(true);
    sim.service('needs').add('hungry', 0.6, 'test'); const was = sim.service('needs').level('hungry'); expect(H.do('eat', 'kg:dish:rice')).toBe(true); expect(sim.service('needs').level('hungry')).toBeLessThan(was); expect(c.dishes().find(d => d.id === 'rice')!.left).toBe(4);
  });
  it('the stick is stronger than anybody who leads you', () => { const l = new Life(), { sim } = l, c = sim.service('acorns').class; jump(l, 12.02); put(l, c.s.rooms.pose({ x: 8.3, z: 4, yaw: 0 })); l.live(1); c.settle(); l.live(0.5); sim.intent.x = 1; l.live(0.5); sim.intent.x = 0; l.live(6); expect(c.seated()).toBe(false); });
  it('a sentence that begins with 어제 is not a yes', () => { const l = new Life(), r = (t: string) => l.sim.service('hearing').read(t).gist.kind; expect(r('어제 꿈 큰 개 나 쫓아')).toBe('tell'); expect(r('어, 좋아')).toBe('yes'); expect(r('네 먹었어요')).toBe('yes'); expect(r('아빠 어디 있어?')).toBe('ask_where'); });
  it('an English line never has a Korean name in it', () => { const l = new Life({ name: '지훈' }); l.live(8); const s = l.said.find(x => /지훈/.test(x.text))!; expect(s.en).toMatch(/Jihun|Ji/i); expect(s.en).not.toMatch(/[가-힣]/); });
  it('the diary is spoken as a child speaks', () => { expect(['콩이가 아프다', '바다가 좋다', '집을 만들었다', '아이스크림을 먹었다', '키가 크다'].map(spoken)).toEqual(['콩이가 아파', '바다가 좋아', '집을 만들었어', '아이스크림을 먹었어', '키가 커']); });
});
