import { describe, expect, test } from 'vitest';
import { meaning, type Act, type ConceptId, type Meaning, type Person, type SpeakContext } from '../../src/core';
import { analyze } from '../../src/lang/ko/analyze';
import { END } from '../../src/lang/ko/ending';
import { fromKeys, fromRoman, josa, roman } from '../../src/lang/ko/hangul';
import { CONCEPTS, NOUNS, VERBS } from '../../src/lang/ko/lexicon';
import { native, sino } from '../../src/lang/ko/number';
import { speakKo, type Book } from '../../src/lang/ko/speak';
import { conj } from '../../src/lang/ko/verb';
import { Rng } from '../../src/core';
import { brief, context, read, world } from './brief';
import { parse } from '../../src/lang/ko/parse';

describe('conjugation', () => {
  const T: Record<string, string> = {
    먹다: '먹어요 먹습니다 먹었어요 드세요 먹으면 먹는 먹을까요', 가다: '가요 갑니다 갔어요 가세요 가면 가는 갈까요', 마시다: '마셔요 마십니다 마셨어요 드세요 마시면 마시는 마실까요', 듣다: '들어요 듣습니다 들었어요 들으세요 들으면 듣는 들을까요', 걷다: '걸어요 걷습니다 걸었어요 걸으세요 걸으면 걷는 걸을까요', 받다: '받아요 받습니다 받았어요 받으세요 받으면 받는 받을까요',
    돕다: '도와요 돕습니다 도왔어요 도우세요 도우면 돕는 도울까요', 굽다: '구워요 굽습니다 구웠어요 구우세요 구우면 굽는 구울까요', 입다: '입어요 입습니다 입었어요 입으세요 입으면 입는 입을까요', 짓다: '지어요 짓습니다 지었어요 지으세요 지으면 짓는 지을까요', 웃다: '웃어요 웃습니다 웃었어요 웃으세요 웃으면 웃는 웃을까요', 살다: '살아요 삽니다 살았어요 사세요 살면 사는 살까요', 만들다: '만들어요 만듭니다 만들었어요 만드세요 만들면 만드는 만들까요',
    부르다: '불러요 부릅니다 불렀어요 부르세요 부르면 부르는 부를까요', 모르다: '몰라요 모릅니다 몰랐어요 모르세요 모르면 모르는 모를까요', 쓰다: '써요 씁니다 썼어요 쓰세요 쓰면 쓰는 쓸까요', 하다: '해요 합니다 했어요 하세요 하면 하는 할까요', 되다: '돼요 됩니다 됐어요 되세요 되면 되는 될까요', 보다: '봐요 봅니다 봤어요 보세요 보면 보는 볼까요', 주다: '줘요 줍니다 줬어요 주세요 주면 주는 줄까요', 배우다: '배워요 배웁니다 배웠어요 배우세요 배우면 배우는 배울까요', 오다: '와요 옵니다 왔어요 오세요 오면 오는 올까요', 쉬다: '쉬어요 쉽니다 쉬었어요 쉬세요 쉬면 쉬는 쉴까요', 있다: '있어요 있습니다 있었어요 계세요 있으면 있는 있을까요', 자다: '자요 잡니다 잤어요 주무세요 자면 자는 잘까요', 내다: '내요 냅니다 냈어요 내세요 내면 내는 낼까요',
  };
  for (const [v, w] of Object.entries(T)) test(v, () => expect([conj(v, END.yo), conj(v, END.nida), conj(v, END.yo, { past: true }), conj(v, END.yo, { hon: true }), conj(v, END.if), conj(v, END.now), conj(v, END.lkkayo)].join(' ')).toBe(w));
  test('adjectives', () => expect(['춥다', '예쁘다', '빨갛다', '크다', '바쁘다', '그렇다', '하얗다', '맵다', '길다', '좋다', '어떻다', '다르다'].map(v => `${conj(v, END.yo)} ${conj(v, END.did)}`)).toEqual(['추워요 추운', '예뻐요 예쁜', '빨개요 빨간', '커요 큰', '바빠요 바쁜', '그래요 그런', '하얘요 하얀', '매워요 매운', '길어요 긴', '좋아요 좋은', '어때요 어떤', '달라요 다른']));
  test('the analyser reads back every form of every verb', () => {
    const bad: string[] = []; let n = 0;
    for (const v of VERBS) for (const d of v.all) if (!v.concept.startsWith('aux')) for (const [name, e, f] of [['yo', END.yo, {}], ['nida', END.nida, {}], ['past', END.yo, { past: true }], ['if', END.if, {}], ['go', END.go, {}], ['lkkayo', END.lkkayo, {}], ['because', END.because, {}], ['ji', END.jyo, {}]] as const) {
      n++; const w = conj(d, e, f), ps = analyze(w); if (!ps.some(p => p.m.k === 'verb') && ps[0].m.k !== 'set' || ps.some(p => p.m.k === 'x')) if (!/^(신고|사고|수고)$/.test(w)) bad.push(`${d} ${name} ${w}: ${ps.map(p => p.text + '/' + p.m.k).join(' ')}`);
    }
    expect(n).toBeGreaterThan(3000); expect(bad.length / n, bad.slice(0, 40).join('\n')).toBeLessThan(0.003);
  });
});

describe('sound and writing', () => {
  test('romanization follows the sound', () => expect(['감사합니다', '같이', '안녕하세요', '좋아요', '맛있어요', '괜찮아요', '읽어요', '십만 원', '한국말', '설날', '독립문', '앉아요'].map(roman)).toEqual(['gamsahamnida', 'gachi', 'annyeonghaseyo', 'joayo', 'masisseoyo', 'gwaenchanayo', 'ilgeoyo', 'simman won', 'hangungmal', 'seollal', 'dongnimmun', 'anjayo']));
  test('a keyboard left in English', () => expect([fromKeys('dkssudgktpdy'), fromKeys('rkatkgkqslek'), fromKeys('Rkrdk')]).toEqual(['안녕하세요', '감사합니다', '깍아']));
  test('romanized input', () => expect(['annyeonghaseyo', 'juseyo', 'gimbap', 'yeongeo'].map(w => fromRoman(w))).toEqual(['안녕하세요', '주세요', '김밥', '영어']));
  test('particles', () => expect([josa('커피', '을'), josa('빵', '을'), josa('서울', '으로'), josa('집', '으로'), josa('버스', '으로'), josa('친구', '과'), josa('물', '이랑'), josa('10', '이'), josa('2', '이')]).toEqual(['커피를', '빵을', '서울로', '집으로', '버스로', '친구와', '물이랑', '10이', '2가']));
  test('numbers', () => expect([sino(12500), sino(10000), sino(420000), sino(305), native(1, true), native(20, true), native(21, true), native(3)]).toEqual(['만이천오백', '만', '사십이만', '삼백오', '한', '스무', '스물한', '셋']));
});

test('the vocabulary is large and every noun reads as itself', () => {
  const words = new Set([...NOUNS.flatMap(n => n.all), ...VERBS.flatMap(v => v.all)]); expect(words.size).toBeGreaterThan(1500); expect(new Set(CONCEPTS.map(c => c.id)).size).toBeGreaterThan(1200);
  const bad = NOUNS.flatMap(n => n.all).filter(w => w.length > 1).filter(w => { const p = analyze(w + '에서'); return p.some(x => x.m.k === 'x') || p[0].text.replace(/ /g, '') !== w.replace(/ /g, ''); }); expect(bad.length / words.size, bad.join(' ')).toBeLessThan(0.02);
});

// ---------- said, then heard: the meaning must survive ----------
const book: Book = { player: 'p:player', person: () => null, place: () => null, item: () => null, word: () => null };
const cx = context('cafe'), at = (speech: SpeakContext['speech'], speaker: Person, listener: Person, seed: string): SpeakContext => ({ speaker, listener, speech, now: cx.now, place: cx.place, rng: Rng.of(seed), simple: true });
const me = { ref: 'me' } as const, you = { ref: 'you' } as const, us = { ref: 'us' } as const, k = (concept: string) => ({ ref: 'kind' as const, concept: concept as ConceptId });
function survives(a: Act, speech: SpeakContext['speech'], before: Meaning | null = null): string | null {
  const text = speakKo(meaning(a), at(speech, cx.speaker, cx.listener!, JSON.stringify(a)), book), heard = parse(text, context('cafe', before), world), want = brief(meaning(a)), got = brief(heard); return want === got ? null : `${text}\n    said  ${want}\n    heard ${got}`;
}
describe('said, then heard', () => {
  const food = NOUNS.filter(n => /^(food|drink|item)\./.test(n.sense.concept) && !/item\.(money|cash|card|change|thing|phone|receipt|coin)|food\.extra/.test(n.sense.concept)), first = new Set<string>(), goods = food.filter(f => { const c = f.sense.concept; if (first.has(c) || [...first].length > 1e6) return false; first.add(c); return true; });
  const rate = (list: Act[], max: number, levels: SpeakContext['speech'][] = ['polite', 'formal', 'casual']) => { const bad = levels.flatMap(l => list.map(a => survives(a, l)).filter(Boolean)); expect(bad.length / (list.length * levels.length), bad.slice(0, 25).join('\n')).toBeLessThanOrEqual(max); };
  test('ordering anything, any number', () => rate(goods.flatMap((g, i) => [{ act: 'order', lines: [{ what: k(g.sense.concept), qty: { n: 1 + (i % 6) }, mods: [] }] } satisfies Act]), 0.05));
  test('prices', () => rate(goods.map(g => ({ act: 'ask_price', what: k(g.sense.concept) })), 0.05));
  test('where things are', () => rate(NOUNS.filter(n => /^place\./.test(n.sense.concept) && !/place\.(here|there|yonder|front|back|side|inside|outside|top|below|between|near|across|middle|left|right|straight|room|.*_room|exit)$/.test(n.sense.concept)).filter((n, i, l) => l.findIndex(x => x.sense.concept === n.sense.concept) === i).map(p => ({ act: 'ask', prop: { pred: 'act.exist', who: k(p.sense.concept) }, seek: 'where' })), 0.05));
  test('likes', () => rate(goods.slice(0, 120).map(g => ({ act: 'tell', prop: { pred: 'act.like', who: me, what: k(g.sense.concept) } })), 0.06));
  test('money', () => rate([1000, 3500, 10000, 12500, 15000, 20000, 99000, 400000].map(n => ({ act: 'haggle', offer: n })), 0.13, ['polite']));
  test('everyday acts', () => rate([
    { act: 'greet' }, { act: 'farewell' }, { act: 'thank' }, { act: 'apologize' }, { act: 'call' }, { act: 'yes' }, { act: 'no' }, { act: 'dont_know' }, { act: 'repair', want: 'repeat' }, { act: 'repair', want: 'slower' }, { act: 'repair', want: 'english' }, { act: 'ask_bill' }, { act: 'pay', by: 'card' }, { act: 'haggle', less: true }, { act: 'cancel' }, { act: 'apply', at: you }, { act: 'resign' }, { act: 'help_me' }, { act: 'love' }, { act: 'propose' }, { act: 'break_up' }, { act: 'comfort' }, { act: 'congratulate' }, { act: 'joke' }, { act: 'ask_out' },
    { act: 'ask', prop: { pred: 'person.name', who: you }, seek: 'what' }, { act: 'ask', prop: { pred: 'person.age', who: you }, seek: 'how_many' }, { act: 'ask', prop: { pred: 'act.live', who: you }, seek: 'where' }, { act: 'ask', prop: { pred: 'act.work', who: you }, seek: 'what' }, { act: 'ask', prop: { pred: 'act.go', who: you }, seek: 'to' }, { act: 'ask', prop: { pred: 'act.cry', who: you }, seek: 'why' }, { act: 'ask', prop: { pred: 'time.time' , when: { concept: 'time.now' } }, seek: 'what' }, { act: 'ask', prop: { pred: 'act.exist', who: k('place.pharmacy') }, seek: 'where' },
    { act: 'tell', prop: { pred: 'feeling.sick', who: me, what: k('body.head') } }, { act: 'tell', prop: { pred: 'feeling.hungry', who: me } }, { act: 'tell', prop: { pred: 'feeling.tired', who: me } }, { act: 'tell', prop: { pred: 'act.eat', who: me, what: k('food.pork'), not: true, mode: 'can' } }, { act: 'tell', prop: { pred: 'act.go', who: me, to: k('place.hospital'), mode: 'must' } }, { act: 'tell', prop: { pred: 'act.learn', who: me, what: k('topic.korean') } }, { act: 'tell', prop: { pred: 'act.meet', who: me, what: k('person.friend'), tense: 'past' } }, { act: 'tell', prop: { pred: 'weather.rain' } }, { act: 'tell', prop: { pred: 'act.have', who: me, what: k('item.money'), not: true } }, { act: 'tell', prop: { pred: 'act.go', who: me, not: true, mode: 'can', because: { pred: 'feeling.busy', who: me } } },
    { act: 'invite', prop: { pred: 'act.eat', who: us, what: k('food.dinner') } }, { act: 'invite', prop: { pred: 'act.speak_casually', who: us } }, { act: 'forbid', prop: { pred: 'act.smoke', who: you, what: k('item.cigarette') } }, { act: 'request', prop: { pred: 'act.repair', who: you, what: k('item.heater'), to: me } }, { act: 'request', prop: { pred: 'act.open', who: you, what: k('item.door'), to: me } }, { act: 'offer', prop: { pred: 'act.help', who: me, to: you } },
  ], 0.12));
  test('three speech levels are three levels', () => { for (const [l, re] of [['polite', /요[.?!~]?$/], ['formal', /(다|까|오)[.?]$/], ['casual', /[^요다][.?!~]?$/]] as const) for (const a of [{ act: 'tell', prop: { pred: 'act.go', who: me, to: k('place.market') } }, { act: 'ask', prop: { pred: 'act.eat', who: you, tense: 'past' } }, { act: 'cancel' }] as Act[]) expect(speakKo(meaning(a), at(l, cx.speaker, cx.listener!, l), book)).toMatch(re); });
});

test('any text is safe, and quick', () => {
  const r = Rng.of('garbage'), bits = ['커피', '주', '세요', '을', '가', '안', '못', '?', ' ', ',', '하나', '열', '이', '고', '면', '거', '예요', 'ㅋㅋ', 'a', '9', '.', '뭐', '어디', '저', '나', '네', '한', '원', '만', '시', '는', '습니다', '해', '\n', '!', '👋']; let most = 0;
  for (let i = 0; i < 600; i++) { let s = ''; for (let j = r.int(1, 14); j > 0; j--) s += r.pick(bits); const t = performance.now(), m = read(s, r.pick([null, 'cafe', 'agency', 'police'] as const)); most += performance.now() - t; expect(m.clarity).toBeGreaterThanOrEqual(0); expect(m.clarity).toBeLessThanOrEqual(1); }
  expect(most / 600).toBeLessThan(25);
});
