import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/core';
import { ID, type Role } from '../../src/kid/contract';
import { FOOD } from '../../src/kid/family/voice';
import { clock } from '../../src/kid/family/talk';
import { THINGS } from '../../src/kid/hearing/words';
import { Days } from '../kid-story/days';

/** At home at this hour, beside one of them; what they say back. */
const at = (hour: number, who: Role, name = '하루', day = 4) => { const l = new Days({ name }); l.at(day, hour, 2); l.sim.service('kidhome').stage.close(); const H = l.sim.service('house'), r = H.room('living')!; l.put({ x: r.x, y: r.y, z: r.z, yaw: 0 }, H.home); l.bring(who); const ask = (t: string) => { l.sim.service('hearing').hush(ID[who]); l.bring(who); l.sim.player.doing = { act: 'stand', since: l.sim.now }; return l.say(t, 'talk', 6).join(' '); }; return { l, ask }; };

describe('a question is answered with what is so', () => {
  const m = at(16, 'mother');
  it.each([['몇 살이야?', /서른네 살.*몇 살이지/], ['엄마 이름이 뭐야?', /서은경/], ['오늘 무슨 요일이야?', /요일/], ['지금 몇 시야?', /시/], ['아빠 언제 와?', /저녁 먹을 때/], ['엄마, 어디 가?', /어디|부엌|같이/], ['엄마 왜 울어?', /안 울어/], ['엄마 어디 있어?', /여기 있/]])('%s', (q, re) => { expect(m.ask(q)).toMatch(re); });
  it('the hour is told as people tell it', () => { expect(clock(16.38)[0]).toBe('네 시 이십오 분'); expect(clock(16.34)[0]).toBe('네 시 이십 분'); expect(clock(7.5)[0]).toBe('일곱 시 반'); expect(clock(12.99)[0]).toBe('한 시'); expect(clock(9.17)[0]).toBe('아홉 시 십 분'); });
});
describe('a feeling is seen to, not asked about', () => {
  const m = at(16, 'mother');
  it.each([['배불러', /그만 먹어|볼록/], ['눈 따가워', /비비지/], ['나 악몽 꿨어', /꿈은 다 갔어/], ['나 물 쏟았어', /닦으면 돼/], ['방에 괴물 있어', /아무도 없네/], ['안아 줘', /꼬옥/]])('%s', (q, re) => { expect(m.ask(q)).toMatch(re); });
  it('and she never asks for the rest of a story that has been told', () => { for (const t of ['나 오늘 뛰었어', '구름이 커다래', '히히 간지러워']) expect(m.ask(t)).not.toMatch(/그래서 어떻게 됐어|더 얘기해/); });
});
describe('good night is good night', () => {
  it('whoever says it, and whatever the hour', () => { const e = at(19.1, 'grandmother'); expect(e.ask('할머니, 안녕히 주무세요')).toMatch(/잘 자/); expect(e.ask('할머니, 안녕히 주무세요')).not.toMatch(/차 조심/); const f = at(19.1, 'father'); expect(f.ask('아빠, 다녀오겠습니다')).toMatch(/잘 다녀와/); expect(f.ask('안녕!')).not.toMatch(/일어났어|까치집/); });
});
describe('names', () => {
  it('that end in a consonant keep their 이', () => { const l = new Days({ name: '지훈' }); l.at(5, 7.62, 4); const h = l.sim.service('kidhome').home; expect(['우리 지훈이', '우리 아들', '우리 애기']).toContain(h.dear); for (let i = 0; i < 8; i++) expect(h.dear).not.toMatch(/강아지|지훈$/); });
});
describe('a place is gone to and food is eaten', () => {
  it('and never the other way round, with any word there is', () => {
    const g = at(16, 'grandmother'); for (const [, id, word] of THINGS) { if (!/^(food|item)/.test(id) || /물|국/.test(word)) continue; const said = g.ask(`${word} 줘`); expect(`${word}: ${said}`).not.toMatch(id.startsWith('food') ? new RegExp(`${word} 가고 싶어`) : new RegExp(`${word} (먹|마시)`)); if (id.startsWith('food') && !FOOD[id]) expect(said).toMatch(/귤/); for (const i of l_items(g.l)) g.l.sim.items.delete(i); }
  }, 240_000);
});
const l_items = (l: Days) => l.sim.carried(PLAYER).map(i => i.id);
describe('the toilet', () => {
  it('at home one is taken there', () => { const m = at(16, 'mother'), N = m.l.sim.service('needs'); N.add('toilet', 1, 'test'); m.ask('쉬 마려워'); for (let i = 0; i < 40 && N.level('toilet') > 0.3; i++) m.l.live(1); expect(N.level('toilet')).toBeLessThan(0.3); });
});
describe('a child who says nothing', () => {
  it('is not told the same thing all morning: two calls, and then somebody does something', () => {
    const l = new Days(), { sim } = l, H = sim.service('house'), m = H.room('mine')!; l.put({ x: m.x, y: m.y, z: m.z, yaw: 0 }, H.home); const n = new Map<string, number>(); sim.bus.on('kid.said', s => { if (s.by !== PLAYER && s.to === PLAYER) n.set(s.text, (n.get(s.text) ?? 0) + 1); }); for (let i = 0; i < 300 && (sim.now % 86400) / 3600 < 8.35; i++) l.live(2);
    expect([...n.entries()].filter(x => x[1] > 3)).toEqual([]); expect([...n.keys()].join(' ')).toMatch(/한 숟갈만. 아~/);
  }, 240_000);
  it('is carried to bed in the evening', () => { const l = new Days(), { sim } = l, H = sim.service('house'), r = H.room('living')!; l.at(1, 19.98, 1); l.put({ x: r.x, y: r.y, z: r.z, yaw: 0 }, H.home); let up = false; for (let i = 0; i < 240 && H.roomAt(sim.player.pose) !== 'mine'; i++) { l.live(0.5); up ||= !!sim.service('self').riding(); } expect(up).toBe(true); expect(H.roomAt(sim.player.pose)).toBe('mine'); expect(l.heard()).toMatch(/안고 간다|비행기 타고/); }, 240_000);
});
describe('a question that is open', () => {
  it('is not answered by a need, and stays open', () => {
    const l = new Days(), { sim } = l, H = sim.service('house'); l.at(1, 18.5, 2); const h = sim.service('kidhome').home; l.put({ ...h.seat('player') }, H.home); for (let i = 0; i < 400 && !/유치원에서 뭐 했어|누구랑 놀았어|제일 재밌었어/.test(l.heard()); i++) l.live(0.5); l.live(2); expect(l.say('물 줘', 'talk', 7).join(' ')).toMatch(/자, 여기 물/); expect(sim.carried(PLAYER).some(i => i.type === 'water')).toBe(true); expect(l.say('지호랑 미끄럼틀 탔어', 'talk', 7).join(' ')).toMatch(/재밌었겠다|좋았겠다/);
  }, 240_000);
  it('getting dressed: a colour, the size, and by oneself, whenever they are said', () => { const l = new Days(), { sim } = l, H = sim.service('house'); l.at(1, 8.11, 3); const m = H.room('mine')!; l.put({ x: m.x, y: m.y, z: m.z, yaw: 0 }, H.home); l.bring('mother'); expect(l.say('파란 옷 입을래', 'talk', 9).join(' ')).toMatch(/파란 옷/); expect(l.known('wore.blue')).not.toBeNull(); l.bring('mother'); expect(l.say('이거 커', 'talk', 9).join(' ')).toMatch(/커\? 그럼 노란 옷/); expect(l.known('wore.yellow')).not.toBeNull(); });
});
