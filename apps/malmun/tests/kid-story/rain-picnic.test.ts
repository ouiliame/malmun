import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/core';
import { ID, type Role } from '../../src/kid/contract';
import { field } from '../../src/kid/days/outing';
import { Days } from './days';

describe('rain at home time', () => {
  const wet = () => { const l = new Days(); l.at(3, 14.95); l.by('teacher'); l.live(8); expect(l.sim.service('weather').now().rain).toBeGreaterThan(0.2); expect(l.run('rain')!.beat).toBe('pouring'); return l; };
  it('brings a grandmother, who gets wet, and is ill two days later', () => {
    const l = wet(); l.by('teacher'); l.say('우산 없어요', 'talk', 8); l.live(50); expect(l.run('rain')!.beat).toBe('gran'); l.bring('grandmother'); l.live(9); expect(l.sim.carried(PLAYER).some(i => i.type === 'kid.umbrella')).toBe(true); l.at(3, 17); const b = l.sim.service('house').room('living')!; l.put(b, l.sim.service('house').home); l.live(3); expect(l.known('gran.wet')).not.toBeNull();
    l.at(5, 9); l.by('mother'); for (let i = 0; i < 40 && !/비 맞으셔서/.test(l.heard()); i++) { l.live(1); if (i % 8 === 7) l.by('mother'); } expect(l.run('gran')!.beat).toBe('ill'); expect(l.heard()).toMatch(/비 맞으셔서/); l.by('grandmother', 1.4); l.live(8); l.by('grandmother', 1.4); l.say('내 손은 약손', 'talk', 8); expect(l.page()).toContain('약손'); l.at(5, 18.6, 6); expect(l.run('gran')!.beat).toBe('nursed');
  });
  it('or two under one umbrella', () => { const l = wet(); l.bring('jiho'); l.say('우산 같이 쓰자', 'talk', 8); expect(l.run('rain')!.beat).toBe('jiho'); expect(l.page()).toContain('지호랑 우산을'); });
});
describe('the picnic', () => {
  it('begins the evening before with what goes in the gimbap, and somebody drops theirs', () => {
    const l = new Days(); l.at(3, 17); l.by('mother'); l.live(9); l.by('mother'); l.say('참치 넣어 주세요', 'talk', 8); expect(l.sim.service('diary').pages().at(-1)!.next!.text).toContain('참치 김밥'); l.at(4, 7.8); l.by('mother'); /* She finishes what she has asked first. */ l.live(28); expect(l.sim.carried(PLAYER).some(i => i.type === 'kid.lunch')).toBe(true);
    l.at(4, 10); const s = { sim: l.sim, house: l.sim.service('house') } as never; l.put(field(s, 0, 2), null); for (const r of ['teacher', 'jiho', 'yuna', 'seoa', 'doyun'] as Role[]) Object.assign(l.sim.person(ID[r]), { place: null, pose: field(s, Math.random() * 3, 1) }); l.live(9); expect(l.run('picnic')!.beat).toBe('hunt');
    l.put(field(s, 8.5, -8), null); const n = l.sim.service('hands').near().find(t => t.id.startsWith('treasure'))!; expect(l.sim.service('hands').do('take', n.id)).toBe(true); l.at(4, 11.9); l.put(field(s, 0, 0.5), null); l.live(16); l.at(4, 12.3); l.put(field(s, 0, 0.5), null); l.live(12); expect(l.heard()).toMatch(/내 김밥/); l.bring('yuna'); l.say('유나야, 내 거 먹어', 'talk', 8); expect(l.known('yuna.friend')).not.toBeNull(); l.at(4, 13.1); expect(l.run('picnic')!.beat).toBe('went'); expect(l.page()).toContain('내 거를 나눠 줬다');
  });
});
