import { describe, expect, it } from 'vitest';
import { dateOf, nextAt, PLAYER, Sim } from '../../src/core';
import { handOf, losers, type DinoGame, type HideGame, type Mugunghwa } from '../../src/kid/kindergarten/games';
import { phaseAt } from '../../src/kid/kindergarten/class';
import { idOf, KIDS, whoOf } from '../../src/kid/kindergarten/people';
import { HIDES } from '../../src/kid/kindergarten/rooms';
import { modules } from '../../src/modules';
import { Life } from '../kid/life';

/** A life set down inside the kindergarten at an hour of its first day. */
function school(hour: number, x = 8, z = 0.4) { const l = new Life(), { sim } = l, c = sim.service('acorns').class; sim.skipTo(nextAt(sim.now, hour)); while (sim.skipping) sim.step(); l.up(); at(x, z); return { l, sim, c, at, words: () => l.said.map(s => s.text), until: (ok: () => boolean, seconds = 60) => { for (let i = 0; i < seconds * 4 && !ok(); i++) l.live(0.25); return ok(); } }; function at(x: number, z: number, yaw = 0) { Object.assign(sim.player.pose, c.s.rooms.pose({ x, z, yaw })); sim.player.place = c.s.rooms.inside({ x, z }) ? c.s.rooms.id : null; sim.player.doing = { act: 'stand', since: sim.now }; } }

describe('rules children know', () => {
  it('scissors cut paper, paper wraps rock, rock breaks scissors; all three or all one is a draw', () => { expect(losers([['jiho', 'scissors'], ['me', 'paper']])).toEqual(['me']); expect(losers([['jiho', 'paper'], ['me', 'rock'], ['rina', 'rock']])).toEqual(['me', 'rina']); expect(losers([['jiho', 'rock'], ['me', 'scissors']])).toEqual(['me']); expect(losers([['jiho', 'rock'], ['me', 'scissors'], ['rina', 'paper']])).toEqual([]); expect(losers([['jiho', 'rock'], ['me', 'rock']])).toEqual([]); });
  it('a hand is heard in the word, not in the rhyme around it', () => { expect(handOf('가위!')).toBe('scissors'); expect(handOf('바위')).toBe('rock'); expect(handOf('보!')).toBe('paper'); expect(handOf('가위바위보')).toBeNull(); expect(handOf('엄마 보고 싶어')).toBeNull(); });
  it('the day has its shape and the weekend is free', () => { expect(phaseAt(9.5, 0)).toBe('circle'); expect(phaseAt(13, 4)).toBe('nap'); expect(phaseAt(10, 5)).toBe('shut'); expect(phaseAt(7, 1)).toBe('shut'); });
});

describe('a morning at the Acorn class', () => {
  const s = school(8.7, 7.2, 10.5), { l, sim, c } = s;
  it('the teacher stands at the door and greets you by name', () => { expect(s.until(() => l.said.some(q => q.by === idOf('teacher') && /하루야, 안녕/.test(q.text)))).toBe(true); expect(l.say('선생님, 안녕하세요!').join(' ')).toMatch(/인사/); });
  it('all eleven come in one after another, and one cries for his mother until somebody is kind', () => { s.at(8.6, 3.6); expect(s.until(() => KIDS.every(k => c.s.here.has(k)), 200)).toBe(true); expect(s.words().join(' ')).toMatch(/엄마 보고 싶어…/); });
  it('a friend’s name with 야 on it is a name', () => { s.until(() => !c.s.busy()); const p = c.s.p('seoa').pose; Object.assign(sim.player.pose, { x: p.x + 0.8, z: p.z }); expect(l.say('서아야!').join(' ')).not.toMatch(/아프/); });
  it('at the circle your name is called, and your answer is taken as you gave it', () => { sim.skipTo(nextAt(sim.now, 9.21)); while (sim.skipping) sim.step(); s.at(8.4, -1); expect(s.until(() => c.s.ask?.by === 'teacher' && /문하루/.test(s.words().join(' ')), 60)).toBe(true); expect(l.say('네!').join(' ')).toMatch(/대답 소리/); expect(s.until(() => !!c.s.ask && /오늘 마음은/.test(s.words().join(' ')), 30)).toBe(true); expect(l.say('나 졸려').join(' ')).toMatch(/졸려요\?/); });
});

describe('Doyun takes the red car', () => {
  const taken = () => { const s = school(10.12, 5.2, 1.6); expect(s.until(() => s.c.doyun.state === 'took', 70)).toBe(true); s.l.live(3); expect(s.c.doyun.holder()).toBe(idOf('doyun')); return s; };
  it('says no twice and gets it back, with a friend’s support', () => { const s = taken(); s.l.say('하지 마!'); s.l.say('돌려줘!'); expect(s.until(() => s.c.doyun.holder() === PLAYER, 12)).toBe(true); expect(s.sim.service('days').known('doyun.gave_back')).toBeTruthy(); });
  it('offers him a turn, and he does not know what to do with that', () => { const s = taken(), was = s.c.s.fond('doyun'); expect(s.l.say('같이 하자').join(' ')).toMatch(/진짜\? 화 안 났어/); s.l.say('응, 괜찮아'); expect(s.until(() => !!s.sim.service('days').known('doyun.made_up'), 12)).toBe(true); expect(s.c.s.fond('doyun')).toBeGreaterThan(was + 0.2); });
  it('tells the teacher, who hears both of them', () => { const s = taken(); s.l.say('선생님! 도윤이가 뺏었어요!'); expect(s.until(() => /도윤이 얘기도 듣고 싶어요/.test(s.words().join(' ')), 40)).toBe(true); expect(s.until(() => s.c.s.ask?.by === 'teacher', 25)).toBe(true); expect(s.l.say('아직 속상해').join(' ')).toMatch(/말해 줘서 고마워요/); expect(s.sim.service('days').known('doyun.not_yet')).toBeTruthy(); });
  it('walks away, and somebody comes after you', () => { const s = taken(); s.at(14, -1.5); expect(s.until(() => !!s.sim.service('days').known('doyun.walked_off'), 20)).toBe(true); expect(s.until(() => /우리 딴 거 하자/.test(s.words().join(' ')), 20)).toBe(true); });
});

describe('games', () => {
  it('hide and seek: a whisper keeps you hidden, a voice brings the seeker', () => {
    const s = school(14.05, 8, -14), g = (s.c.start('hide', true, ['jiho', 'minseo', 'rina', 'haon']) as HideGame); expect(s.until(() => !!s.c.s.ask, 45)).toBe(true); for (let i = 0; i < 20 && g.phase === 'choose'; i++) { if (s.c.s.ask) s.l.say(['가위!', '바위!', '보!'][i % 3], 'talk', 3); else s.l.live(1); } expect(g.phase).not.toBe('choose'); g.it = 'jiho'; if (g.phase === 'count') s.until(() => g.phase === 'seek', 40);
    const h = HIDES.find(x => x.id === 'pipe')!; expect(s.c.game).toBe(g); s.at(h.x, h.z); s.sim.player.doing = { act: 'squat', since: s.sim.now }; g.found = g.found.filter(x => x !== 'me'); expect(g.hidden()?.id).toBe('pipe'); s.l.say('쉿…', 'whisper', 1); expect(g.found).not.toContain('me'); s.l.say('나 여기 있지롱!', 'shout', 1); expect(s.until(() => g.found.includes('me'), 25)).toBe(true);
  });
  it('red light, green light: whoever moves while being looked at is out', () => { const s = school(11.1, -5, 0.4), g = s.c.start('mugunghwa', true, ['eunchan', 'jiho', 'rina']) as Mugunghwa; s.c.s.clear(); (g as unknown as { ready(p: string): void }).ready('eunchan'); s.at(-5, 1.6); expect(s.until(() => g.phase === 'look', 30)).toBe(true); s.l.live(0.6); for (let i = 0; i < 16; i++) { s.at(-5 - i * 0.05, 1.6); s.l.live(0.1); } expect(g.caught).toContain('me'); expect(s.until(() => /하루 움직였다/.test(s.words().join(' ')), 8)).toBe(true); });
  it('when you are the one who calls, they creep only while you say it', () => { const s = school(11.1, -12, 0.4), g = s.c.start('mugunghwa', true, ['eunchan', 'jiho', 'rina']) as Mugunghwa; s.c.s.clear(); (g as unknown as { ready(p: string): void }).ready('me'); expect(s.until(() => g.phase === 'look' && !s.c.s.going('jiho'), 45)).toBe(true); const x = s.c.s.at('jiho').x; s.l.live(2); expect(s.c.s.at('jiho').x).toBeCloseTo(x, 2); s.l.say('무궁화 꽃이 피었습니다!', 'shout', 4); expect(s.c.s.at('jiho').x).toBeLessThan(x - 0.5); });
  it('dinosaur tag: 얼음 saves you and 땡 sets a friend free', () => { const s = school(11.1, -8, 0), g = s.c.start('dino', true, ['haon', 'jiho', 'rina', 'eunchan']) as DinoGame; expect(s.until(() => !!s.c.s.ask, 40)).toBe(true); expect(s.l.say('트리케라톱스!').join(' ')).toMatch(/뿔 세 개/); s.until(() => !s.c.s.busy(), 15); g.it = 'haon'; s.l.say('얼음!', 'shout', 0.3); expect(g.ice.has('me')).toBe(true); expect(s.until(() => !g.ice.has('me'), 25)).toBe(true); g.it = 'haon'; g.ice.add('jiho'); s.c.s.set('jiho', { ...s.c.s.me(), x: s.c.s.me().x + 0.9, yaw: 0 }); s.l.say('땡!', 'talk', 0.2); expect(g.ice.has('jiho')).toBe(false); });
});

describe('the rest of the day', () => {
  it('a need said to the teacher is met', () => { const s = school(10.02, 9.4, 0.5); s.until(() => !s.c.s.busy(), 30); s.at(9.4, 0.4, Math.PI); s.l.say('엄마 보고 싶어'); expect(s.words().join(' ')).toMatch(/안아 줄게요|보고 싶구나/); });
  it('lying down at nap time lets the afternoon come, and everyone goes out to the yard', () => { const s = school(12.85, -2.4, -0.6); s.l.live(3); expect(s.sim.service('hands').do('lie', 'kg:mat')).toBe(true); s.until(() => dateOf(s.sim.now).hours >= 14, 60); expect(dateOf(s.sim.now).hours).toBeGreaterThanOrEqual(14); expect(s.until(() => s.c.s.at('jiho').z < -9, 90)).toBe(true); });
  it('by half past four nobody is left, and the next day begins again', () => { const s = school(15.2, 20, 30); s.sim.skipTo(nextAt(s.sim.now, 16.6)); while (s.sim.skipping) s.sim.step(); s.l.live(1); expect(KIDS.filter(k => s.c.s.here.has(k))).toHaveLength(0); s.sim.skipTo(nextAt(s.sim.now, 9.5)); while (s.sim.skipping) s.sim.step(); s.l.live(1); expect(s.c.phase).toBe('circle'); expect(s.c.s.here.size).toBe(12); });
  it('is saved with its friendships', () => { const s = school(10.2, 5, 1); s.c.s.warm('yuna', 0.3); const f = s.c.s.fond('yuna'), b = Sim.load(s.sim.save(), modules), c = b.service('acorns').class; expect(c.s.fond('yuna')).toBeCloseTo(f, 5); for (let i = 0; i < 100; i++) b.step(); expect(c.phase).toBe('play'); expect(c.s.here.size).toBe(12); expect(whoOf('p:kid.yuna')).toBe('yuna'); });
});
