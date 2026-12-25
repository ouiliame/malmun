import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/core';
import { Days } from './days';

describe('the wobbly tooth', () => {
  it('is found at dinner, pulled by a father with a thread, thrown on the roof, and talked of the next day', () => {
    const l = new Days(); l.at(1, 18.8); l.by('father'); l.live(9); expect(l.heard()).toMatch(/이가 흔들리네|앞니가 흔들/); l.by('father'); l.say('아빠, 이가 흔들려'); expect(l.said.at(-1)!.text).toMatch(/실로 빼 줄까/); l.say('응, 해 줘', 'talk', 16);
    expect(l.known('tooth.out')).not.toBeNull(); expect(l.sim.carried(PLAYER).some(i => i.type === 'kid.tooth')).toBe(true); expect(l.page()).toContain('아빠가 실로 이를 뺐다'); expect(l.sim.service('diary').pages().at(-1)!.gap).toBe(true);
    const d = l.sim.plan.doors.get(l.sim.place(l.sim.service('house').home).doors[0])!.at; l.put({ ...d, x: d.x + Math.sin(d.yaw) * 2, z: d.z + Math.cos(d.yaw) * 2 }, null); const t = l.sim.carried(PLAYER).find(i => i.type === 'kid.tooth')!; for (const i of l.sim.carried(PLAYER)) if (i !== t) l.sim.items.delete(i.id); expect(l.sim.service('hands').do('throw', t.id)).toBe(true); l.live(20); expect(l.run('tooth')!.beat).toBe('thrown'); expect(l.page()).toContain('지붕에 이를 던졌다');
  });
  it('falls out by itself for a child who tells nobody', () => { const l = new Days(); l.at(1, 18.8); l.by('mother'); l.live(9); l.at(4, 7.8); l.by('mother'); l.live(6); expect(l.known('tooth.out')).not.toBeNull(); });
});
describe('the dinosaur', () => {
  const lost = () => { const l = new Days(); l.at(2, 9.5, 3); l.by('teacher'); l.live(5); l.at(2, 10.4, 1); l.by('jiho'); l.live(8); expect(l.run('dino')!.beat).toBe('gone'); return l; };
  it('comes back shared when the boy who took it is asked to play', () => { const l = lost(); l.by('doyun'); l.say('같이 놀래?', 'talk', 9); expect(l.run('dino')!.beat).toBe('shared'); expect(l.sim.carried(PLAYER).some(i => i.type === 'kid.dino')).toBe(true); expect(l.page()).toContain('도윤이가 티라노다'); l.at(3, 9.5); l.by('doyun'); l.live(8); expect(l.known('doyun.friend')).not.toBeNull(); });
  it('or for a child who says twice that it is theirs', () => { const l = lost(); l.by('doyun'); l.say('내 거야'); expect(l.run('dino')!.beat).toBe('gone'); l.by('doyun'); l.say('돌려줘', 'talk', 8); expect(l.run('dino')!.beat).toBe('asked'); });
  it('or through the teacher', () => { const l = lost(); l.by('teacher'); l.bring('doyun', 2); l.say('선생님, 도윤이가 공룡 가져갔어요', 'talk', 20); expect(l.run('dino')!.beat).toBe('told'); });
  it('or the next morning, after a night at his house, if nobody says a word', () => { const l = lost(); l.at(2, 15.4); l.at(3, 9.4); l.by('doyun'); l.live(10); expect(l.run('dino')!.beat).toBe('returned'); expect(l.heard()).toMatch(/우리 집에서 잤어/); });
});
