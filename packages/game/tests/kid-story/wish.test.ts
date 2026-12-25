import { describe, expect, it } from 'vitest';
import { dist, PLAYER } from '../../src/core';
import { ID } from '../../src/kid/contract';
import { ahead, planOf, promise, type Plan, type Wish } from '../../src/kid/days/wish';
import { Days } from './days';

const until = (l: Days, ok: () => boolean, seconds = 200): boolean => { for (let i = 0; i < seconds * 2; i++) { if (ok()) return true; l.live(0.5); } return ok(); };
/** The evening before: this was said, and promised. */
const wished = (plan: Plan, day: number, more: Partial<Wish> = {}): Days => { const l = new Days(); if (day > 1) l.at(day, 20.5); l.sim.service('kidhome').home.st.wish = { text: '', day, plan, by: 'mother', ...more } as never; return l; };
const calm = (l: Days) => { for (const n of l.sim.service('needs').all()) l.sim.service('needs').ease(n.id, 1, 'looked after'); };

describe('what one would like to do tomorrow', () => {
  it('is heard for what it is', () => { expect(['바다 가고 싶어', '지호랑 놀래', '빵 만들래', '그네 탈래', '엄마랑 놀래', '친구 만나고 싶어', '달에 가고 싶어'].map(t => planOf(t)?.plan ?? null)).toEqual(['sea', 'friend', 'hotteok', 'play', 'hide', 'friend', null]); expect(planOf('유나 우리 집에 오면 좋겠어')).toEqual({ plan: 'friend', friend: 'yuna' }); });
  it('is promised with a when, and stands at the foot of the page', () => { expect(promise({ plan: 'sea' }, true)[0]).toMatch(/유치원 끝나고 바다/); expect(promise({ plan: 'sea' }, false)[0]).toMatch(/아침 먹고/); expect(ahead({ plan: 'friend', friend: 'doyun' }).text).toBe('내일 도윤이가 놀러 온다!'); expect(ahead({ plan: 'friend', friend: 'jiho' }).text).toBe('내일 지호가 놀러 온다!'); const l = wished('sea', 1); expect(l.sim.service('diary').pages().at(-1)!.next?.text).toBe('내일은 바다에 간다!'); });
});

describe('and the next day it happens', () => {
  it('the sea: by the hand from the kindergarten, a shell, one more, and home', () => {
    const l = wished('sea', 1), { sim } = l, t = sim.service('outside').town; l.at(2, 15.05, 0.5); const d = sim.plan.doors.get(sim.place(sim.service('house').kindergarten).doors[0])!.at; l.put({ ...d, x: d.x + Math.sin(d.yaw) * 4, z: d.z + Math.cos(d.yaw) * 4 }, null); calm(l);
    expect(until(l, () => /바다 가는 날! 가자/.test(l.heard()), 90)).toBe(true); l.live(3); l.say('응, 가자!', 'talk', 5); expect(until(l, () => l.run('wish')!.beat === 'go', 12)).toBe(true); l.live(1); expect(t.st.led?.id).toBe('wish');
    expect(until(l, () => { calm(l); return /업어 줄까/.test(l.heard()); }, 120)).toBe(true); l.live(2); l.say('업어 줘!', 'talk', 5); expect(until(l, () => /끝말잇기/.test(l.heard()) || l.run('wish')!.beat === 'sea', 60)).toBe(true); expect(until(l, () => { calm(l); return l.run('wish')!.beat === 'sea'; }, 200)).toBe(true); expect(l.known('promise.kept')).not.toBeNull(); expect(l.page()).toMatch(/바다에 갔다/); l.live(12); const shell = [...sim.items.values()].filter(i => i.type === 'town.shell' && i.at.in === 'world').sort((a, b) => dist((a.at as never as { pose: never }).pose, sim.player.pose) - dist((b.at as never as { pose: never }).pose, sim.player.pose))[0]; expect(dist((shell.at as never as { pose: never }).pose, sim.player.pose)).toBeLessThan(16);
    sim.shift(shell.id, { in: 'person', id: PLAYER, hold: true }, PLAYER); if (!until(l, () => /귀에 대 봐/.test(l.heard()), 60)) throw new Error(JSON.stringify(l.run('wish')) + JSON.stringify(sim.carried(PLAYER)) + l.said.slice(-12).map(s => s.by + s.text).join('\n')); l.live(2); expect(l.say('바다 소리!').join(' ')).toMatch(/조개 속에/); expect(l.page()).toMatch(/조개를 주웠다/);
    l.say('이제 집에 가자', 'talk', 4); expect(until(l, () => l.run('wish')!.beat === 'back', 10)).toBe(true);
  }, 240_000);
  it('a word chain on the way: any word that fits is taken, a slip is only funny, and the child can win', () => {
    const l = wished('sea', 1), { sim } = l; l.at(2, 15.05, 0.5); const d = sim.plan.doors.get(sim.place(sim.service('house').kindergarten).doors[0])!.at; l.put({ ...d, x: d.x + Math.sin(d.yaw) * 4, z: d.z + Math.cos(d.yaw) * 4 }, null); calm(l); expect(until(l, () => /바다 가는 날! 가자/.test(l.heard()), 90)).toBe(true); l.live(3); l.say('응, 가자!'); expect(until(l, () => /업어 줄까/.test(l.heard()), 120)).toBe(true); l.live(2); l.say('안 아파!'); expect(until(l, () => { calm(l); return /끝말잇기/.test(l.heard()); }, 90)).toBe(true); l.live(3);
    const say = (t: string) => l.say(t, 'talk', 7).join(' '); expect(say('토끼!')).toMatch(/나비.*비…/); expect(sim.service('hearing').ideas(8).map(i => i.text)).toContain('비누'); expect(say('비누!')).toMatch(/비누! 누나!/); expect(say('나무')).toMatch(/나무! 무지개!/); expect(say('개학')).toMatch(/학.*없다.*졌다/); expect(l.run('wish')!.data.q).toBe('');
  }, 240_000);
  it('a friend at the door, who has to be home by six and speaks of it the day after', () => {
    const l = wished('friend', 1, { friend: 'jiho' }), { sim } = l, H = sim.service('house'), r = H.room('living')!; l.at(2, 15.6, 0.5); l.put({ x: r.x, y: r.y, z: r.z, yaw: 0 }, H.home); calm(l); l.bring('mother'); expect(until(l, () => /지호 놀러 오는 날/.test(l.heard()), 60)).toBe(true); l.live(2); l.say('신난다!', 'talk', 5);
    expect(until(l, () => /노올자/.test(l.heard()), 40)).toBe(true); expect(sim.person(ID.jiho).place).toBe(H.home); l.live(8); const m = H.room('mine')!; l.put({ x: m.x, y: m.y, z: m.z, yaw: 0 }, H.home); expect(until(l, () => /여기가 네 방이야/.test(l.heard()), 60)).toBe(true);
    l.at(2, 17.8, 2); l.put({ x: r.x, y: r.y, z: r.z, yaw: 0 }, H.home); expect(until(l, () => l.run('wish')!.over !== null, 90)).toBe(true); expect(l.heard()).toMatch(/여섯 시까지 오래/); l.at(3, 9.5); l.by('jiho'); expect(until(l, () => /어제 너희 집/.test(l.heard()), 40)).toBe(true);
  }, 240_000);
  it('sweet pancakes, made with one’s own hands, whether one says much or nothing', () => {
    for (const talks of [true, false]) { const l = wished('hotteok', 1), { sim } = l, H = sim.service('house'), r = H.room('kitchen')!; l.at(2, 15.6, 0.5); l.put({ x: r.x, y: r.y, z: r.z, yaw: 0 }, H.home); calm(l); l.bring('mother'); expect(until(l, () => { if (talks && sim.tick % 60 === 0) { const i = sim.service('hearing').ideas(8).find(x => x.weight > 0.99); if (i) sim.service('hearing').say(PLAYER, i); } return sim.carried(PLAYER).some(i => i.type === 'hotteok'); }, 260)).toBe(true); expect(until(l, () => l.run('wish')!.over !== null, 60)).toBe(true); expect(l.page()).toMatch(/호떡을 만들었다/); expect(l.heard()).toMatch(/뒤집어/); }
  }, 240_000);
  it('and hands do as well as words', () => { const l = wished('hotteok', 1), { sim } = l, H = sim.service('house'), r = H.room('kitchen')!; l.at(2, 15.6, 0.5); l.put({ x: r.x, y: r.y, z: r.z, yaw: 0 }, H.home); calm(l); l.bring('mother'); expect(until(l, () => l.run('wish')!.data.q === 'go', 60)).toBe(true); l.live(3); l.say('응, 좋아!'); let done = 0; expect(until(l, () => { const t = sim.service('hands').near().find(t => t.id.startsWith('dough:')); if (t && sim.service('hands').do('push', t.id)) done++; return sim.carried(PLAYER).some(i => i.type === 'hotteok'); }, 160)).toBe(true); expect(done).toBe(4); }, 240_000);
  it('hide and seek at home: she looks through the rooms, and a giggle brings her', () => {
    const l = new Days(), { sim } = l, H = sim.service('house'), r = H.room('living')!; l.at(6, 10); l.put({ x: r.x, y: r.y, z: r.z, yaw: 0 }, H.home); calm(l); l.bring('mother'); expect(sim.service('kidhome').home.canPlay).toBe(true); expect(l.say('엄마, 놀자!', 'talk', 4).join(' ')).toMatch(/숨어/); const m = H.room('mine')!; l.put({ x: m.x, y: m.y, z: m.z, yaw: 0 }, H.home); sim.player.doing = { act: 'squat', since: sim.now };
    expect(until(l, () => /찾는다/.test(l.heard()), 40)).toBe(true); l.live(9); expect(l.heard()).toMatch(/부엌에 있나/); sim.service('hearing').say(PLAYER, { text: '히히히', en: '' }); expect(until(l, () => /찾았다/.test(l.heard()), 60)).toBe(true);
  }, 240_000);
  it('rain, and it is pancakes instead; a day missed, and it is still promised', () => { const l = wished('play', 1); l.at(2, 18.3, 3); l.up(); const w = l.sim.service('kidhome').home.st.wish as Wish; expect(l.run('wish')!.over).toBe(2); expect(w.plan).toBe('play'); expect(w.day).toBe(2); });
});
