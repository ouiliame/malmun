import { describe, expect, it } from 'vitest';
import { spoken, written, type Syl } from '../../src/kid/voice/hangul';
import { melody, RATE, utter, type Voice } from '../../src/kid/voice/tract';
import { realOf, voiceOf } from '../../src/kid/voice/mouths';
import { ACORN, CHATTER, hummed, LULLABY, music, sung } from '../../src/kid/voice/songs';
import { MINE, WORDS, has } from '../../src/kid/voice/foley';
import { coloured, sing as setTo, tuned } from '../../src/kid/voice/tone';
import { work } from '../../src/kid/voice/work';
import { SCENES } from '../../src/kid/days/index';

const say = (t: string) => written(spoken(t)), MAN: Voice = { hz: 120, span: 0, size: 1, breath: 0.1, rough: 0, bright: 0.5, pace: 1 };
/** How strong one frequency is in the middle of a sound. */
const power = (a: Float32Array, hz: number, n = 4096) => { const o = Math.floor((a.length - n) / 2); let x = 0, y = 0; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), p = (2 * Math.PI * hz * i) / RATE; x += a[o + i] * w * Math.cos(p); y += a[o + i] * w * Math.sin(p); } return 20 * Math.log10(Math.hypot(x, y) + 1e-9); };
const peak = (a: Float32Array, lo: number, hi: number, f0: number) => { let best = lo, m = -999; for (let h = Math.ceil(lo / f0); h * f0 < hi; h++) { const p = Math.max(power(a, h * f0), power(a, h * f0 * 1.004), power(a, h * f0 * 0.996)); if (p > m) { m = p; best = h * f0; } } return best; };
const vowel = (v: string, voice = MAN) => utter([{ on: '', v, off: '', head: true, end: '', at: 0, hz: voice.hz, dur: 0.8 } as Syl], voice).sound;

describe('how written Korean is said', () => {
  const pairs: [string, string][] = [['먹고 싶어', '먹꼬 시퍼'], ['같이', '가치'], ['좋아', '조아'], ['못해', '모태'], ['앉아', '안자'], ['괜찮아', '괜차나'], ['막내', '망내'], ['설날', '설랄'], ['읽어', '일거'], ['독립', '동닙'], ['신라', '실라'], ['입학', '이팍'], ['많이', '마니'], ['굳이', '구지']];
  it.each(pairs)('%s is said %s', (a, b) => expect(say(a)).toBe(b));
  it('keeps where each syllable stands, and the end of the sentence', () => { const s = spoken('빵 먹을래?'); expect(s.map(x => x.at)).toEqual([0, 2, 3, 4]); expect(s.at(-1)!.end).toBe('?'); expect(spoken('응').at(-1)!.end).toBe('.'); expect(spoken('hello ...')).toEqual([]); });
});
describe('a mouth', () => {
  it('puts the resonances of the vowels where a Korean ear expects them', () => {
    const a = vowel('a'), i = vowel('i'), u = vowel('u'); expect(peak(a, 500, 1000, 120)).toBeGreaterThan(650); expect(peak(i, 120, 1000, 120)).toBeLessThan(420); expect(peak(u, 120, 1000, 120)).toBeLessThan(480); expect(peak(i, 1500, 2700, 120)).toBeGreaterThan(1950); expect(peak(a, 1080, 2000, 120)).toBeLessThan(1500);
    expect(power(i, 2280) - power(u, 2280)).toBeGreaterThan(6);
  });
  it('sings the note it was given', () => { const u = vowel('a', { ...MAN, hz: 220 }); expect(power(u, 220)).toBeGreaterThan(power(u, 330) + 15); expect(power(u, 440)).toBeGreaterThan(power(u, 550) + 15); });
  it('lifts a question and lets a statement fall', () => { const q = melody(spoken('빵 먹을래?')).at(-1)!, s = melody(spoken('빵 먹을래.')).at(-1)!; expect(q[1] - q[0]).toBeGreaterThan(4); expect(s[1] - s[0]).toBeLessThan(-2); });
  it('fills the time a line has', () => { for (const sec of [1.4, 2, 2.6]) expect(utter('하루야, 밥 먹자. 이리 와.', MAN, { seconds: sec }).seconds).toBeCloseTo(sec, 0); });
  it('is finite and never clips, whispered, spoken or shouted, whatever the line', () => { for (const t of ['쉬!', 'ㅋㅋㅋ', '', '우와!!!', '쟤가 내 자동차 뺏었어… 돌려줘!', '3시야?']) for (const force of ['whisper', 'talk', 'shout'] as const) { const u = utter(t, { ...MAN, hz: 300, size: 1.4 }, { force }); expect(u.sound.every(x => Number.isFinite(x) && Math.abs(x) <= 1)).toBe(true); } });
  it('whispers without a voice', () => { const w = utter('아', MAN, { force: 'whisper', seconds: 1 }).sound, t = utter('아', MAN, { seconds: 1 }).sound, tone = (a: Float32Array) => { let up = 0; for (let i = 1; i < a.length; i++) if (a[i] >= 0 && a[i - 1] < 0) up++; return up / (a.length / RATE); }; expect(tone(w)).toBeGreaterThan(tone(t) * 1.3); });
  it('opens wide for 아 and shuts for 음', () => { const wide = Math.max(...utter('아', MAN).open), shut = utter([{ on: 'm', v: 'eu', off: 'm', head: true, end: '', at: 0 }], MAN).open; expect(wide).toBeGreaterThan(0.75); expect(Math.min(...shut.slice(2, -6))).toBeLessThan(0.12); });
});
describe('whose voice', () => {
  const p = (sex: 'f' | 'm', look: number) => ({ sex, look, temper: { warm: 0, calm: 0, formal: 0, curious: 0, proud: 0, thrifty: 0 } });
  it('is high in a small child, breaks in a boy, and roughens with age', () => { const at = (y: number) => voiceOf(p('m', 9), y); expect(at(5).hz).toBeGreaterThan(250); expect(at(20).hz).toBeLessThan(150); expect(at(5).size).toBeGreaterThan(at(20).size * 1.2); expect(at(76).rough).toBeGreaterThan(at(30).rough + 0.1); });
  it('differs from one person to the next and stays the same for each', () => { expect(voiceOf(p('f', 418), 34)).toEqual(voiceOf(p('f', 418), 34)); expect(Math.abs(voiceOf(p('f', 418), 34).hz - voiceOf(p('f', 905), 34).hz)).toBeGreaterThan(3); });
  it('takes a fitting Korean voice from the browser, or none', () => {
    const V = (name: string, lang = 'ko-KR') => ({ name, lang }) as SpeechSynthesisVoice, all = [V('Samantha', 'en-US'), V('Yuna'), V('Grandma (Korean (South Korea))'), V('Grandpa (Korean (South Korea))'), V('Reed (Korean (South Korea))')];
    expect(realOf(all, p('f', 3), 34)!.voice.name).toBe('Yuna'); expect(realOf(all, p('f', 3), 70)!.voice.name).toMatch(/Grandma/); expect(realOf(all, p('m', 3), 76)!.voice.name).toMatch(/Grandpa/); expect(realOf(all, p('m', 3), 37)!.voice.name).toMatch(/Reed/); expect(realOf(all, p('m', 3), 5)!.pitch).toBeGreaterThan(1.2); expect(realOf([V('Samantha', 'en-US')], p('f', 1), 30)).toBeNull();
  });
});
describe('songs and sounds', () => {
  it('has a note for every syllable', () => { for (const s of [LULLABY, ACORN]) for (const l of s.lines) { expect(spoken(l.text)).toHaveLength(l.notes.length); expect(l.en).not.toBe(''); expect(utter(sung(l, s.beat, 220), MAN).seconds).toBeCloseTo(l.notes.reduce((a, n) => a + n[1], 0) * s.beat, 0); } expect(hummed('A', 0.4, 200).every(x => x.hz! > 90 && x.hz! < 480)).toBe(true); });
  it('plays each hour its own way, in the range of its instruments', () => { const seen = new Set<string>(); for (const s of SCENES) { const m = music(s.id, 0.7, 'a'); expect(m.notes.length).toBeGreaterThan(8); expect(m.notes.every(n => n.midi > 34 && n.midi < 100 && n.at < m.seconds)).toBe(true); seen.add(m.notes.slice(0, 6).map(n => `${n.hand}${n.midi}${n.dur}`).join()); } expect(seen.size).toBeGreaterThan(12); expect(music('wake', 0.7, 'a')).toEqual(music('wake', 0.7, 'a')); expect(music('wake', 0.1, 'a').notes).not.toEqual(music('wake', 0.7, 'a').notes); });
  it('makes every sound it knows a name for', () => { for (const id of Object.keys(MINE)) { const m = work({ id, name: id }); expect(m.sound.every(Number.isFinite), id).toBe(true); expect(Math.max(...m.sound.slice(0, 90000)), id).toBeGreaterThan(0.2); } for (const id of Object.keys(WORDS)) if (!['rain', 'drizzle', 'cicada', 'cricket'].includes(id)) expect(has(id), id).toBe(true); });
  it('writes sounds in Korean with English beside them', () => { for (const w of Object.values(WORDS)) { expect(w.text).toMatch(/^[가-힣 !]+$/); expect(w.en).toMatch(/^[\x20-\x7e’]+$/); } for (const t of [...CHATTER.kids, ...CHATTER.grown]) expect(t).toMatch(/[가-힣]/); });
});
describe('lines that are sung', () => {
  it('sings what is sung and says the rest', () => {
    for (const t of ['자장자장, 우리 아가. 잘도 잔다, 우리 아가.', '생일 축하합니다, 생일 축하합니다…', '사랑하는 우리 하루, 생일 축하합니다!', '안녕, 안녕, 안녕하세요~ ♪', '무궁화 꽃이 피었습니다!', '꼭꼭 숨어라, 머리카락 보일라!', '못 찾겠다, 꾀꼬리!']) { const u = tuned(t)!; expect(u, t).not.toBeNull(); expect(u.notes, t).toHaveLength(u.syl.length); expect(setTo(u, 220).every(x => x.hz! > 80 && x.dur! > 0.05)).toBe(true); }
    for (const t of ['무궁화 꽃이 피었습니다 하자!', '생일 축하해!', '빵 먹고 싶어?', '']) expect(tuned(t)).toBeNull();
  });
  it('colours a voice by what is meant', () => { const s = (text: string, kind: 'mean' | 'sorry' | 'tell') => ({ text, gist: { kind, sure: 1 } }), v = coloured(MAN, s('너랑 안 놀아.', 'mean')); expect(v.bright).toBeGreaterThan(MAN.bright); expect(coloured(MAN, s('미안해.', 'sorry')).pace).toBeLessThan(1); expect(coloured(MAN, s('응, 그랬어.', 'tell'))).toEqual(MAN); expect(coloured({ ...MAN, hz: 300 }, s('으앙!', 'tell')).rough).toBeGreaterThan(0.3); });
});
