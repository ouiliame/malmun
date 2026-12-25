import { describe, expect, it } from 'vitest';
import { dist, PLAYER } from '../../src/core';
import { ID } from '../../src/kid/contract';
import { spoken } from '../../src/kid/days/moments';
import { agree } from '../../src/kid/days/story';
import { aboutTooth } from '../../src/kid/days/tooth';
import { Days } from './days';

describe('yes and no', () => {
  it('are told apart, and what is neither is neither', () => { for (const t of ['응', '응, 해 줘', '네!', '좋아', '할래!', '내가 갔다 올게', 'yes please']) expect(`${t} ${agree(t)}`).toBe(`${t} yes`); for (const t of ['안 할래', '안 갈래', '싫어, 무서워', '못 해', '아니야', 'no', '하지 마']) expect(`${t} ${agree(t)}`).toBe(`${t} no`); for (const t of ['예뻐', '예쁘다!', '네가 해', '안녕', '어제 봤어', '그림 그렸어']) expect(`${t} ${agree(t)}`).toBe(`${t} null`); });
  it('a tooth is a tooth, and 도윤이가 is a boy', () => { for (const t of ['이가 흔들려', '아빠, 이가 흔들려', '내 이가 아파', '앞니가 이상해', 'my tooth is loose']) expect(`${t} ${aboutTooth(t)}`).toBe(`${t} true`); for (const t of ['도윤이가 나 놀렸어', '가온이가 아파', '고양이가 빠졌어', '강아지 이름이 뭐야', '떡볶이가 났어']) expect(`${t} ${aboutTooth(t)}`).toBe(`${t} false`); });
});
describe('the thread', () => {
  const asked = () => { const l = new Days(); l.at(1, 18.8); l.by('father'); l.live(9); l.by('father'); l.say('아빠, 이가 흔들려'); return l; };
  it.each(['안 할래', '예뻐', '네가 해'])('is not pulled after "%s"', t => { const l = asked(); l.by('father'); l.say(t, 'talk', 18); expect(l.known('tooth.out')).toBeNull(); expect(l.heard()).not.toMatch(/벌써 빠졌다/); });
  it('and Doyun’s teasing is heard for what it is', () => { const l = asked(); l.by('father'); l.say('싫어'); l.by('father'); expect(l.say('도윤이가 나 놀렸어').join(' ')).not.toMatch(/흔들려|실로/); });
});
describe('whoever follows', () => {
  it('is never left running on the spot: ride away, and somebody is beside the child within three minutes', () => {
    const l = new Days(), { sim } = l, D = sim.service('days'); l.at(1, 12.5, 1); const away = sim.plan.doors.get(sim.place([...sim.plan.places.values()].find(p => p.kind === 'market' || p.kind === 'station')!.id).doors[0])?.at ?? { x: 0, y: 3, z: 0, yaw: 0 }, x = away.x + Math.sin(away.yaw) * 5, z = away.z + Math.cos(away.yaw) * 5; D.hold('mother', 'test', { follow: 'player', act: 'stand' }, 99); const m = sim.person(ID.mother); l.put({ x, z, y: sim.plan.heightAt(x, z), yaw: 0 }, null); expect(dist(m.pose, sim.player.pose)).toBeGreaterThan(60); let s = 0; for (; s < 180 && dist(m.pose, sim.player.pose) > 6; s++) l.live(1); expect(s).toBeLessThan(180); expect(sim.person(ID.mother).place).toBe(sim.player.place);
  }, 240_000);
});
describe('what is told', () => {
  it('is said back to the child as you, and is no longer news', () => { const l = new Days(); l.at(1, 18.7); l.sim.service('diary').add({ key: 'built', weight: 0.8, text: '지호랑 집을 만들었다. 멋지다.', en: 'Jiho and I built a house. It was wonderful.', pic: { sky: 'room', who: ['me', 'jiho'], what: ['house'] } }); l.sim.service('kidhome').stage.close(); l.by('mother'); const news = spoken('지호랑 집을 만들었다'); expect(l.sim.service('hearing').ideas(8).map(i => i.text)).toContain(news); l.say(news, 'talk', 9); expect(l.said.filter(s => s.by === ID.mother).map(s => s.en).join(' ')).toMatch(/You and Jiho built a house\?/); expect(l.sim.service('hearing').ideas(12).map(i => i.text)).not.toContain(news); void PLAYER; });
});
