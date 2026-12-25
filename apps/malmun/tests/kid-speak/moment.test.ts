import { expect, test } from 'vitest';
import { PLAYER } from '../../src/core';
import { ID, type Idea } from '../../src/kid/contract';
import { arrange, askerOf, choices, facing, firstWords, formal, formalFor, hearers, moment, settle, wordless } from '../../src/ui/speak/ideas';
import { endings, wordOf } from '../../src/ui/speak/words';
import { Life } from '../kid/life';
const idea = (text: string, weight: number, kind: Idea['kind'] = 'want'): Idea => ({ text, en: text, kind, weight });
test('a sentence never moves while the wheel is up', () => { const a = arrange([], [idea('빵 줘', 0.9), idea('안녕', 0.5, 'greet'), idea('싫어', 0.4, 'refuse')], null); expect(a[0]!.text).toBe('빵 줘'); const b = arrange(a, [idea('불이야!', 1, 'help'), idea('안녕', 0.5, 'greet'), idea('싫어', 0.4, 'refuse')], 0); expect(b[0]!.text).toBe('빵 줘'); expect(b.map(i => i?.text)).toContain('불이야!'); expect(b.findIndex(i => i?.text === '안녕')).toBe(a.findIndex(i => i?.text === '안녕')); expect(arrange([], Array.from({ length: 20 }, (_, i) => idea(`x${i}`, 0.9)), null).filter(Boolean).length).toBe(3); });
test('ears, faces and answers in the house', () => {
  const l = new Life(), s = l.sim, mum = s.person(ID.mother), near = () => { Object.assign(s.player.pose, { x: mum.pose.x + 1, y: mum.pose.y, z: mum.pose.z, yaw: -Math.PI / 2 }); s.player.place = mum.place; }; l.up(); near(); expect(hearers(s, 'whisper')).toContain(ID.mother); expect(hearers(s, 'whisper').length).toBeLessThanOrEqual(hearers(s, 'shout').length); expect(formal(s, facing(s))).toBe(false); expect(formal(s, ID.teacher)).toBe(true); expect(formal(s, ID.jiho)).toBe(false); expect(formal(s, 'pet:kong')).toBe(false);
  const said = s.service('hearing').say(ID.mother, { text: '양말 신었어?', en: 'Socks on?', to: PLAYER }), now = (x = said) => moment(s, { said: x, ago: 1 }, w => w.text === '양말').map(i => i.text); expect(now()).toEqual(expect.arrayContaining(['응!', '아니.', '양말이 뭐야?'])); for (const [q, yes] of [['잘 잤어? 무슨 꿈 꿨어?', false], ['뭐 하고 놀았어? 재밌었어?', true]] as const) expect(now(s.service('hearing').say(ID.mother, { text: q, en: 'x', to: PLAYER })).includes('응!'), q).toBe(yes); mum.pose.x += 60; expect(now()).not.toContain('응!');
});
test('what the wheel builds is understood', () => {
  const l = new Life(), read = (t: string) => l.sim.service('hearing').read(t).gist; const G = (w: string, i: number) => { const b = endings(wordOf(w)!, wordOf('엄마')!)[i]!; return [b.text, read(b.text)] as const; };
  for (const [w, i, kind] of [['빵', 0, 'want'], ['빵', 1, 'want'], ['우유', 0, 'want'], ['빵', 4, 'refuse'], ['빵', 7, 'ask_what'], ['공', 1, 'ask_where'], ['놀이터', 2, 'go'], ['유치원', 4, 'refuse'], ['놀다', 2, 'play'], ['놀다', 1, 'permission'], ['지호', 0, 'call'], ['졸려', 0, 'need'], ['엄마', 7, 'help']] as const) { const [t, g] = G(w, i); expect(g.kind, t).toBe(kind); }
});
test('each sentence in the voice of whoever it is for', () => {
  const l = new Life(), s = l.sim, mum = s.person(ID.mother), old = s.person(ID.neighbour), me = s.player; l.up(); Object.assign(me.pose, { x: mum.pose.x + 1, y: mum.pose.y, z: mum.pose.z, yaw: Math.PI / 2 }); me.place = old.place = mum.place; Object.assign(old.pose, { ...me.pose, x: me.pose.x + 1.2 }); old.doing = { act: 'stand', since: s.now };
  const q = s.service('hearing').say(ID.mother, { text: '손 잡고 갈까?', en: 'Shall we hold hands?', to: PLAYER }), later = s.service('hearing').say(ID.neighbour, { text: '날씨 좋구나.', en: 'Fine weather.', to: PLAYER });
  // The old neighbour is in front, and has spoken since; the question is still the mother's.
  expect(facing(s)).toBe(ID.neighbour); const who = askerOf(s, { said: q, ago: 4 }, { said: later, ago: 1 }); expect(who).toBe(ID.mother); expect(formalFor(s, { text: '응, 손!' }, who)).toBe(false); expect(formalFor(s, { text: '응, 손!' }, null)).toBe(true);
  expect(formalFor(s, { text: '선생님, 도와줘' }, ID.mother)).toBe(true); expect(formalFor(s, { text: '지호야, 같이 가자' }, ID.teacher)).toBe(false); expect(formalFor(s, { text: '안녕!', to: ID.teacher }, ID.mother)).toBe(true); expect(moment(s, { said: q, ago: 1 }, () => false).find(i => i.text === '응!')?.to).toBe(ID.mother);
});
test('a question brings its answers, and old news goes to the back', () => {
  expect(choices('밥 먹을래, 빵 먹을래?').map(c => c[0])).toEqual(['밥 먹을래', '빵 먹을래']); expect(choices('물 마실래, 우유 마실래?').map(c => c[0])).toEqual(['물 마실래', '우유 마실래']); expect(choices('배고프지? 뭐 먹을래?').map(c => c[0])).toContain('빵 먹을래'); expect(choices('손 잡고 갈까?')).toEqual([]);
  const l: Idea[] = [{ ...idea('옳지, 잘했어!', 0.99, 'praise'), to: 'pet:kong' }, idea('빵 먹을래', 0.9), idea('나 이 빠졌어!', 0.95, 'tell')], top = (open: boolean, told: boolean) => [...settle(l, open, () => told)].sort((a, b) => b.weight - a.weight)[0].text; expect(top(true, true)).toBe('빵 먹을래'); expect(top(false, true)).toBe('옳지, 잘했어!'); expect(top(true, false)).toBe('나 이 빠졌어!');
});
test('at the first breakfast the wheel has words and no sentences, and every word of it gets something', () => {
  const l = new Life(), s = l.sim, days = s.service('days'), read = (t: string) => s.service('hearing').read(t).gist; l.up(); expect(wordless(s)).toBe(true); const w = firstWords(); expect(w.length).toBe(8); for (const i of w) if (i) expect(i.text).not.toMatch(/\s/);
  for (const [t, thing] of [['빵', 'food.bread'], ['우유', 'drink.milk'], ['국', 'food.soup'], ['밥', 'food.rice']]) { expect(read(t).kind, t).toBe('want'); expect(read(t).thing, t).toBe(thing); }
  days.note('said.word'); expect(wordless(s)).toBe(true); days.note('said.word'); expect(wordless(s)).toBe(false);
});
test('a child who has said a sentence keeps her sentences', () => { const l = new Life(); l.up(); l.sim.service('days').note('said.sentence'); expect(wordless(l.sim)).toBe(false); });
