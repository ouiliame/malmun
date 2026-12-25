import { describe, expect, it } from 'vitest';
import { PLAYER, Sim } from '../../src/core';
import { ID } from '../../src/kid/contract';
import { modules } from '../../src/modules';
import { Life } from '../kid/life';
import { morning } from '../../src/kid/family/state';

const until = (l: Life, ok: () => boolean, seconds = 240): boolean => { for (let i = 0; i < seconds * 20; i++) { if (ok()) return true; l.sim.step(); } return ok(); };
const spoken = (l: Life, re: RegExp) => l.said.some(s => re.test(s.text)), home = (l: Life) => l.sim.service('kidhome').home, scene = (l: Life) => l.sim.service('days').scene().id;
const things = (l: Life) => l.sim.service('hands').near().map(t => t.id), at = (l: Life, id: string) => things(l).includes(id);
const to = (l: Life, p: { x: number; y: number; z: number }) => l.walk({ x: p.x, y: p.y, z: p.z }, 25);

describe('a morning at home', () => {
  const l = new Life({ name: '지훈' }), { sim } = l, h = home(l), hands = sim.service('hands');
  it('everybody sits down round the table, and there is food on it that can be eaten', () => {
    to(l, h.seat('player')); expect(until(l, () => scene(l) === 'breakfast')).toBe(true);
    expect(until(l, () => (['mother', 'father', 'grandmother'] as const).every(k => sim.person(ID[k]).doing.act === 'eat'), 40)).toBe(true);
    expect(hands.do('sit', 'seat')).toBe(true); expect(sim.player.doing.act).toBe('eat'); const was = sim.service('needs').level('hungry'); expect(hands.do('eat', 'dish:rice')).toBe(true); expect(sim.service('needs').level('hungry')).toBeLessThan(was);
  });
  it('the milk is poured by oneself, and nobody is cross if it is spilt', () => {
    expect(until(l, () => at(l, 'carton'), 60)).toBe(true); expect(hands.do('pour', 'carton')).toBe(true); l.live(9); expect(spoken(l, /쏟았네|한 방울도/)).toBe(true); expect(spoken(l, /혼나|왜 그랬/)).toBe(false); if (h.st.table!.spilt) { expect(hands.do('wash', 'spill')).toBe(true); expect(h.st.table!.spilt).toBe(0); }
  });
  it('the father asks what to bring home, and promises it', () => { expect(until(l, () => spoken(l, /뭐 사 올까/), 90)).toBe(true); l.live(2.5); expect(l.say('빵!').join(' ')).toMatch(/약속/); expect(h.st.promise?.type).toBe('soboro'); });
  it('one says which clothes, and wears them', () => {
    expect(until(l, () => scene(l) === 'dress')).toBe(true); to(l, h.bedside()); expect(until(l, () => spoken(l, /노란 옷.*파란 옷/), 40)).toBe(true); l.live(3); expect(l.say('파란 거 입을래').join(' ')).toMatch(/파란 옷 입고 싶어/); l.live(2); expect(sim.service('wardrobe').worn(PLAYER)?.top?.piece).toBe('hoodie'); expect(sim.service('days').known('wore.blue')).toBeTruthy();
  });
  it('shoes go on the wrong feet first', () => { expect(until(l, () => scene(l) === 'walk_there')).toBe(true); to(l, h.shoes()); expect(hands.do('wear', 'shoes')).toBe(true); expect(h.st.shoes).toBe('odd'); l.live(4); expect(spoken(l, /거꾸로 신었네/)).toBe(true); expect(hands.do('wear', 'shoes')).toBe(true); expect(h.st.shoes).toBe('on'); });
  it('a family saved at the door goes on the same', () => { const b = Sim.load(sim.save(), modules); expect(b.service('kidhome').home.st).toEqual(h.st); for (let i = 0; i < 600; i++) { sim.step(); b.step(); } const pick = (x: typeof h.st) => [x.theme, x.shoes, x.promise, x.stage.scene, x.stage.i]; expect(pick(b.service('kidhome').home.st)).toEqual(pick(h.st)); });
});

describe('an evening at home', () => {
  const l = new Life({ name: '하루' }), { sim } = l, h = home(l), d = sim.service('days');
  it('the vegetable is bargained down', () => {
    h.st.promise = { type: 'tteok', text: '떡', en: 'rice cakes' }; l.up(); d.pass('dinner'); until(l, () => !sim.skipping, 200); expect(until(l, () => scene(l) === 'dinner', 60)).toBe(true); for (const n of sim.service('needs').all()) sim.service('needs').ease(n.id, 1, 'looked after'); to(l, h.seat('player'));
    expect(until(l, () => spoken(l, /떡 약속했지/), 60)).toBe(true); expect(until(l, () => sim.carried(PLAYER).some(i => i.type === 'tteok'), 30)).toBe(true);
    expect(until(l, () => h.st.deal === 3, 320)).toBe(true); l.live(3); expect(l.say('시금치 싫어').join(' ')).toMatch(/두 입만/); expect(l.say('한 입만').join(' ')).toMatch(/좋아, 한 입/);
  });
  it('bath, story and bed, and the next day comes', () => {
    expect(until(l, () => scene(l) === 'bath', 400)).toBe(true); to(l, h.tub()); expect(until(l, () => at(l, 'tub'), 30)).toBe(true); expect(sim.service('hands').do('wash', 'tub')).toBe(true); expect(until(l, () => scene(l) === 'bed', 300)).toBe(true); to(l, h.bedside());
    expect(until(l, () => spoken(l, /호랑이 이야기 해 줄까/), 60)).toBe(true); expect(sim.service('hands').do('sit', 'story')).toBe(true); expect(sim.player.doing.act).toBe('sit'); expect(d.scene().id).toBe('bed'); l.live(2.5); l.say('호랑이!'); expect(until(l, () => spoken(l, /할머니는 뭐라고/), 80)).toBe(true); l.live(2); expect(l.say('싫어 안 줘').join(' ')).toMatch(/너도 만들어/);
    expect(until(l, () => spoken(l, /내일은 뭐 하고/), 60)).toBe(true); l.live(1.5); l.say('바다 가고 싶어'); expect(h.st.wish?.text).toContain('바다'); expect(until(l, () => sim.player.doing.act === 'sleep', 120)).toBe(true); const was = d.day(); expect(until(l, () => d.day() > was && scene(l) === 'wake', 400)).toBe(true); expect(h.st.theme).toBe('tiff'); expect(h.st.day).toBe(2);
  }, 240_000);
});

describe('a child who is slow to answer', () => {
  it('is waited for while looking for words, and heard a moment too late', () => {
    const l = new Life({ name: '하루' }), { sim } = l, h = home(l), air = sim.service('hearing'); to(l, h.seat('player')); expect(until(l, () => scene(l) === 'breakfast')).toBe(true); expect(until(l, () => spoken(l, /뭐 사 올까/), 170)).toBe(true); const n = l.said.length;
    for (let i = 0; i < 25; i++) { air.ideas(8); l.live(1); } expect(l.said.slice(n).some(s => /비밀이야/.test(s.text))).toBe(false); expect(until(l, () => spoken(l, /비밀이야\? 하하/), 40)).toBe(true); l.live(3); expect(l.say('빵!').join(' ')).toMatch(/약속/); expect(h.st.promise?.type).toBe('soboro');
  }, 240_000);
});

describe('every kind of day', () => {
  const told: Record<string, string> = {}; const odd = /undefined|null|NaN|\[object/;
  for (const theme of ['tiff', 'knee', 'late', 'short_night', 'gaon_ill', 'birthday'] as const) it(`${theme}: breakfast is lived through, whatever a child answers`, () => {
    const l = new Life({ name: '서윤', sex: 'f' }), h = home(l), rng = l.sim.rng.fork(`t.${theme}`); morning(h.st, theme); h.st.theme = theme; to(l, h.seat('player')); expect(until(l, () => scene(l) === 'breakfast')).toBe(true);
    until(l, () => { if (l.sim.tick % 170 === 0) { const i = l.sim.service('hearing').ideas(8); if (i.length) l.sim.service('hearing').say(PLAYER, rng.pick(i)); } return scene(l) === 'dress'; }, 260); expect(scene(l)).toBe('dress');
    const kin = l.said.filter(s => (Object.values(ID).slice(0, 4) as string[]).includes(s.by)); expect(kin.length).toBeGreaterThan(8); for (const s of kin) { expect(s.text).not.toMatch(odd); expect(s.en).not.toMatch(odd); expect(s.en.length).toBeGreaterThan(0); expect(s.text).toMatch(/[가-힣]/); } expect(kin.some(s => /형아/.test(s.text))).toBe(false); told[theme] = kin.map(s => s.text).join('|');
  }, 240_000);
  it('and no two sound the same', () => { expect(new Set(Object.values(told)).size).toBe(6); expect(told.birthday).toMatch(/생일 축하해/); expect(told.gaon_ill).toMatch(/열이 나/); expect(told.short_night).toMatch(/아빠가 요리사/); });
});
