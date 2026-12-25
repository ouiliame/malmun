import { describe, expect, it } from 'vitest';
import { nextAt, PLAYER } from '../../src/core';
import { idOf, KIDS } from '../../src/kid/kindergarten/people';
import { Life } from '../kid/life';

function school(hour: number, x = 8, z = 0.4, name = '하루') { const l = new Life({ name }), { sim } = l, c = sim.service('acorns').class; sim.skipTo(nextAt(sim.now, hour)); while (sim.skipping) sim.step(); l.up(); const at = (x: number, z: number) => { Object.assign(sim.player.pose, c.s.rooms.pose({ x, z, yaw: 0 })); sim.player.place = c.s.rooms.inside({ x, z }) ? c.s.rooms.id : null; sim.player.doing = { act: 'stand', since: sim.now }; }; at(x, z); return { l, sim, c, at, words: () => l.said.map(s => s.text).join(' | '), until: (ok: () => boolean, s = 60) => { for (let i = 0; i < s * 4 && !ok(); i++) l.live(0.25); return ok(); } }; }

describe('where one belongs', () => {
  it('at the circle everybody sits down round the teacher', () => { const s = school(9.1); s.sim.run?.(420); for (let i = 0; i < 160 && s.c.phase !== 'circle'; i++) s.l.live(1); s.l.live(14); expect(s.words()).toMatch(/도토리반, 모여라/); expect(KIDS.filter(k => s.c.s.p(k).doing.act === 'floorplay').length).toBeGreaterThan(8); expect(Math.abs(s.c.s.at('teacher').z + 4.75)).toBeLessThan(0.4); });
  it('in the yard hour A leads out to the yard, from the nap room and from the street', () => { for (const [x, z] of [[-2, -1], [8, 11]] as const) { const s = school(14.03, x, z), H = s.sim.service('hands'); s.l.live(1); const t = H.near().find(t => /마당으로/.test(JSON.stringify(t.as ?? {})))!; expect(t).toBeTruthy(); expect(H.do(t.verbs[0], t.id)).toBe(true); expect(s.until(() => s.c.inYard, 60)).toBe(true); } });
  it('응 to Yuna is a hand to hold, all the way out', () => { const s = school(14.0, -2, -1); expect(s.until(() => s.c.s.ask?.by === 'yuna', 60)).toBe(true); expect(s.l.say('응!').join(' ')).toMatch(/따뜻하다. 가자/); let near = 99; expect(s.until(() => { if (s.c.s.me().x > 12) near = Math.min(near, s.c.s.gap('yuna')); return s.c.inYard; }, 60)).toBe(true); expect(near).toBeLessThan(2.5); });
  it('and somebody comes for a child who is left behind', () => { const s = school(14.03, -2, -1); expect(s.until(() => s.c.inYard, 110)).toBe(true); expect(s.words()).toMatch(/뒷마당/); });
  it('a child who comes late is met with joy, and nobody asks where they are going', () => { const s = school(14.4, 19.4, -7); expect(s.until(() => /기다렸어요!/.test(s.words()), 20)).toBe(true); expect(s.words()).not.toMatch(/어디 가요/); expect(s.until(() => s.c.s.ask?.by === 'jiho', 20)).toBe(true); expect(s.l.say('엄마랑 놀았어').join(' ')).toMatch(/데려가지/); expect(s.until(() => s.c.inYard, 40)).toBe(true); const m = school(9.4, 8.2, 9); m.l.live(6); m.at(8.3, 4.6); m.l.live(5); expect(m.words()).not.toMatch(/어디 가요|돌아왔구나/); });
});
describe('a need comes before a question', () => {
  it('at roll call, where it is not taken for "here"', () => { const s = school(9.15, 8.4, -1); expect(s.until(() => s.c.s.ask?.by === 'teacher' && /문하루!/.test(s.words()), 90)).toBe(true); const back = s.l.say('선생님 화장실 가고 싶어요').join(' '); expect(back).toMatch(/얼른 가요/); expect(back).not.toMatch(/대답/); });
  it('a hungry child gets something that can be eaten', () => { const s = school(10.02, 9.4, 0.4); s.until(() => !s.c.s.busy(), 40); s.l.beside(idOf('teacher')); s.l.say('선생님, 배고파요'); const i = s.sim.carried(PLAYER).find(x => x.type === 'kid.biscuit')!; expect(i).toBeTruthy(); expect(s.sim.service('hands').do('eat', i.id)).toBe(true); });
  it('in the nap room too, softly', () => { const s = school(12.9, -2, -1); s.until(() => !s.c.s.ask && !s.l.sim.service('hearing').busy(), 40); expect(s.l.say('엄마 언제 와요').join(' ')).toMatch(/세 시/); });
});
describe('one thing at a time', () => {
  it('a game with rules is not interrupted by Doyun', () => { const s = school(10.12, 5.2, 1.6); s.c.start('hide', true, ['jiho', 'minseo', 'rina', 'haon']); s.l.live(60); expect(['idle', 'left']).toContain(s.c.doyun.state); expect(s.words()).not.toMatch(/내놔/); });
  it('what the others say among themselves is heard twice in a day at most', () => { const s = school(10.05, 5, 1.6), n = new Map<string, number>(); s.sim.bus.on('kid.said', q => { if (q.by !== PLAYER && q.to && q.to !== PLAYER) n.set(q.text, (n.get(q.text) ?? 0) + 1); }); s.l.live(420); expect([...n].filter(x => x[1] > 2)).toEqual([]); }, 240_000);
});
