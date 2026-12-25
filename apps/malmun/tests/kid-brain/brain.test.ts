import { describe, expect, it } from 'vitest';
import { PLAYER, Sim } from '../../src/core';
import { modules } from '../../src/modules';
import type { Ask, Reply, Voice } from '../../src/brain/contract';
import { deedIn, fits, means, plain, spare, tidy } from '../../src/brain/fits';
import { explained, LOST } from '../../src/brain/plainly';
import { polite } from '../../src/lang/ko/polite';
import { PEOPLE } from '../../src/brain/people';
import { grammar, prompt, readReply } from '../../src/brain/prompt';
import { ID, type Gist, type Role } from '../../src/kid/contract';
import { Life } from '../kid/life';

const voice = (r: Role, years: number): Voice => ({ id: ID[r], ...PEOPLE[r], years, gap: 1, meant: true, doing: '서 있다', deeds: ['빵 주기', '안아 주기'], facts: [] });
const ask = (text = '빵 줘', name = '지훈'): Ask => ({ child: { name, age: 5, sex: 'm' }, scene: ['집 부엌.'], voices: [voice('mother', 34)], talk: ['엄마: 뭐 먹을래?'], text, loud: 'talk', memory: [], needs: [] });
const ok = (r: Role, years: number, text: string, deed = '') => fits({ text, en: 'Something.' }, voice(r, years), ask(), deed);

describe('what may be spoken', () => {
  it('lets natural lines through', () => {
    for (const [r, y, t, d] of [['mother', 34, '빵 먹고 싶어? 자, 여기 빵.', '빵 주기'], ['teacher', 28, '화장실 가고 싶구나? 선생님이랑 같이 가요.', ''], ['teacher', 28, '고마워요, 지훈아.', ''], ['grandmother', 68, '아이고, 내 새끼. 할미가 안아 줄게.', '안아 주기'], ['jiho', 5, '좋아! 내가 술래 할게!', ''], ['doyun', 5, '메롱! 이거 내 거라니까?', '']] as const) expect([t, ok(r, y, t, d)]).toEqual([t, null]);
  });
  it('stops what nobody would say to a child', () => {
    expect(ok('mother', 34, '틀렸어. 다시 말해 봐.')).toBeTruthy(); expect(ok('mother', 34, '밥 드세요.')).toBe('too polite'); expect(ok('teacher', 28, '이리 와. 앉아.')).toBe('too familiar'); expect(ok('mother', 34, '자, 여기 빵.')).toBe('gives what is not given'); expect(ok('mother', 34, 'bread 먹어')).toBe('not Korean only'); expect(ok('mother', 34, '내가 해 줄게.')).toContain('says I'); expect(ok('doyun', 5, '미안해, 도윤아.')).toBe('calls themselves'); expect(ok('mother', 34, '뭐 먹을래?')).toBe('said just now'); expect(ok('doyun', 5, '너 못생겼어.')).toBeTruthy(); expect(ok('neighbour', 76, '뭐가 무섭어?')).toBe('not how it is said'); expect(ok('mother', 34, '엄마가 입어 볼게.')).toBeNull(); expect(ok('father', 37, '아빠, 밥 먹자.')).toBeTruthy();
    expect(fits({ text: '그래.', en: '' }, voice('mother', 34), ask(), '')).toBe('no English');
  });
  it('calls a child a child in English, and a dog a dog', () => { expect(plain('I’ll play with our puppy at home.', '우리 강아지랑 집에서 놀 거야.')).toBe('I’ll play with my little one at home.'); expect(plain('Our puppy Kong is asleep.', '우리 강아지 콩이 잔다.')).toBe('Our puppy Kong is asleep.'); expect(plain('Oh, my son, that must have been scary.', '아이고, 우리 아들 무서웠겠다.')).toBe('Oh, sweetheart, that must have been scary.'); });
  it('calls the child as Koreans call a name', () => { const v = voice('mother', 34); expect(tidy('지훈야, 이리 와', ask(), v)).toBe('지훈아, 이리 와.'); expect(tidy('하루아 내가 해 줄게.', ask('응', '하루'), v)).toBe('하루야 엄마가 해 줄게.'); expect(plain('Yes. No. Yes. No. Yes.')).toBe('Yes. No. Yes.'); });
});
describe('a deed goes with its words', () => { it('neither a price nor an offer nor a refusal is a gift', () => { expect(means('사탕은 하나에 오백 원이야.', '사탕 주기')).toBe(false); expect(means('빵 먹을래?', '빵 주기')).toBe(false); expect(means('싫은데? 이거 내 거거든.', '같이 놀기')).toBe(false); expect(means('자, 여기 빵.', '빵 주기')).toBe(true); expect(means('무서웠겠다.', '안아 주기')).toBe(true); }); });
describe('between the game and a model', () => {
  it('reads an answer as it comes', () => { const t = '아이 | 빵 먹고 싶어 | want\n엄마 | 빵 주기 | 빵 먹고 싶어? | You want bread?'; expect(readReply(t)).toEqual({ right: '빵 먹고 싶어', kind: 'want', say: [{ who: '엄마', do: '빵 주기', ko: '빵 먹고 싶어?', en: 'You want bread?' }] }); expect(readReply(t.slice(0, 12), false)).toBeNull(); expect(readReply('아이 | 달이 왜 따라와? | ask_what\n')!.kind).toBe('ask_why'); expect(readReply('nonsense')).toBeNull(); });
  it('offers each person only what they can do, and puts the sentence last', () => { const g = grammar(ask()); expect(g).toContain('do0 ::= "없음" | "빵 주기" | "안아 주기"'); expect(g).toContain('ans ::= "없음"'); expect(grammar({ ...ask(), asked: '엄마: 뭐 먹을래?' })).toContain('ans ::= "답" | "딴말"'); expect(grammar({ ...ask(), after: '어제 집 만들었다며?' })).toMatch(/^root ::= s0\n/); expect(prompt(ask('나 빵 "먹다')).user.endsWith('"나 빵  먹다"')).toBe(true); });
});
describe('which sentences the rules may keep', () => {
  const g = (kind: Gist['kind'], word?: string, thing?: string): Gist => ({ kind, sure: 0.9, ...(word ? { word: { text: word, en: '' }, thing } : {}) });
  it('only those with no word left over', () => {
    for (const [t, x] of [['물 줘', g('want', '물', 'drink.water')], ['엄마, 빵 하나만 주세요', g('want', '빵', 'food.bread')], ['맘마', g('want', '밥', 'food.rice')], ['나 쉬 마려워', g('need')], ['선생님 화장실 가고 싶어요', g('need')], ['엄마!', g('call')], ['아빠 어디 있어?', { ...g('ask_where'), who: ID.father }], ['같이 놀자!', g('play')], ['I want bread', g('want', '빵', 'food.bread')]] as [string, Gist][]) expect(explained(t, x), t).toBe(true);
    for (const [t, x] of [['물 뜨거워', g('want', '물', 'drink.water')], ['괴물 있어', g('want', '물', 'drink.water')], ['김치 안 매워?', g('want', '김치', 'food.kimchi')], ['나는 공룡이다 크앙', g('want', '공룡', 'item.dinosaur')], ['엄마도 먹어', g('call')], ['아빠 회사 가?', g('call')], ['할머니 다리 아파?', g('need')], ['안 졸려', g('need')], ['no kimchi', g('no')], ['우유 엎질렀어', g('want', '우유', 'drink.milk')], ['도윤이 때려', g('call')]] as [string, Gist][]) expect(explained(t, x), t).toBe(false);
  });
  it('and a lost child is never a matter of conversation', () => { for (const t of ['나 길 잃어버렸어요', '엄마 못 찾겠어요', '엄마 없어요', '길 몰라요', 'I lost my mom', '집이 어디인지 몰라요']) expect(LOST.test(t), t).toBe(true); for (const t of ['길 건너자', '엄마 있어?', '돈 없어요']) expect(LOST.test(t), t).toBe(false); });
});
describe('words and deeds', () => {
  it('no empty promises', () => {
    expect(ok('mother', 34, '빵 먹고 싶어? 지금은 밥 먹어야지. 빵은 이따가 먹자.', '빵 주기')).toBe('gives and puts off'); expect(ok('teacher', 28, '선생님이 조금 더 줄게요.')).toContain('promises'); expect(ok('father', 37, '목마 태워 줄까? 자, 타라!', '안아 주기')).toContain('promises'); expect(ok('grandmother', 68, '할머니가 재미있는 이야기 해 줄게.')).toContain('promises'); expect(ok('grandmother', 68, '할머니가 재미있는 이야기 해 줄게.', '이야기해 주기')).toBeNull(); expect(ok('mother', 34, '엄마가 도와줄게.')).toBeNull(); expect(ok('mother', 34, '빵 먹고 싶어? 그럼 엄마가 빵 줄게.', '빵 주기')).toBeNull();
    expect(deedIn('자, 업혀!', ['빵 주기', '업어 주기'], '웃기')).toBe('업어 주기'); expect(deedIn('자, 여기 빵.', ['빵 주기', '안아 주기'], '웃기')).toBe('빵 주기'); expect(deedIn('화장실 가고 싶구나. 선생님이랑 같이 가요.', ['화장실 데려가기'], '쓰다듬기')).toBe('화장실 데려가기'); expect(deedIn('놀이터는 이따가 가자.', ['놀이터 데려가기'], '웃기')).toBe('웃기');
  });
  it('no invented houses, no old plays, and 그대로 is not 그대', () => { expect(ok('neighbour', 76, '저기 골목 끝에 있는 파란 집이란다.', '가리키기')).toContain('makes up a place'); expect(ok('neighbour', 76, '할아버지는 이름이 없단다.')).toBe('has no name'); expect(ok('grandmother', 68, '아이고, 잘 잤냐?')).toBe('out of an old play'); expect(ok('mother', 34, '그럼 옷 갈아입지 말고 그대로 가자.')).toBeNull(); expect(fits({ text: '아빠가 바보야? 하하!', en: 'Me, silly?' }, voice('father', 37), ask('아빠 바보'), '')).toBeNull(); expect(fits({ text: '네가 바보야.', en: 'You are.' }, voice('father', 37), ask('아빠 바보'), '')).toBeTruthy(); });
  it('puts right what is certain', () => { const t = voice('teacher', 28), m = voice('mother', 34); expect(tidy('자동차 갖고 싶구나? 도윤이랑 같이 놀래?', ask(), t, polite)).toBe('자동차 갖고 싶구나? 도윤이랑 같이 놀래요?'); expect(tidy('우리 강아지, 잘했네', ask(), m)).toBe('우리 지훈이, 잘했네.'); expect(tidy('우리 지훈 왔어?', ask(), m)).toBe('우리 지훈이 왔어?'); expect(spare('우리 아들, 빵 먹을래?', ['p:kid.mother 우리 아들, 잘 잤어?'])).toBe('빵 먹을래?'); expect(spare('우리 아들, 빵 먹을래?', [])).toBe('우리 아들, 빵 먹을래?'); });
});
describe('a childhood with somebody thinking', () => {
  const begin = (reply: (a: Ask) => Reply | null) => { const l = new Life(), asked: Ask[] = []; l.live(5); l.beside(ID.mother); l.live(14); l.sim.service('brain').thinker = { name: 'stub', ready: () => true, think: async a => { asked.push(a); return reply(a); } }; return { l, asked }; };
  const say = async (l: Life, text: string) => { const n = l.said.length; l.sim.service('hearing').say(PLAYER, { text, en: '' }); l.sim.step(); await new Promise(r => setTimeout(r)); l.live(9); return l.said.slice(n + 1).filter(s => s.by !== PLAYER).map(s => s.text); };
  const mum = (right: string, kind: Reply['kind'], ko: string, d = '없음'): Reply => ({ right, kind, say: [{ who: '엄마', ko, do: d, en: 'All right then.' }] });
  it('hears what was meant, answers it, and does it', async () => {
    const { l, asked } = begin(() => mum('어제 꿈에 개가 나를 쫓아왔어', 'tell', '개가 쫓아왔어? 많이 무서웠겠다.', '안아 주기')), back = await say(l, '어제 꿈 큰 개 나 쫓아'); expect(asked[0].voices[0].name).toBe('엄마'); expect(asked[0].voices[0].deeds).toContain('빵 주기'); expect(back).toContain('개가 쫓아왔어? 많이 무서웠겠다.');
    // She remembers it, and so it is in what she is told the next time.
    await say(l, '나 그 개 또 오면 어떡해 엄마'); expect(asked.at(-1)!.memory.join()).toContain('어제 꿈에 개가 나를 쫓아왔어');
  });
  it('gives real bread, not the word', async () => { const { l } = begin(() => mum('저거 냄새 좋아', 'praise', '냄새 좋지? 자, 여기 빵.', '빵 주기')), n = l.sim.carried(PLAYER).length; await say(l, '나 저거 노란 거 냄새 좋은 거 냠냠'); expect([l.sim.carried(PLAYER).length > n, l.sim.service('brain').trace().at(-1)?.why]).toEqual([true, undefined]); });
  it('falls back on the written lines when the answer is unfit, late or missing', async () => { for (const r of [mum('배고파', 'need', '틀렸어. 다시 말해.'), null]) { const { l } = begin(() => r), back = await say(l, '배 안에 소리 꾸르륵 나 이상해'); if (!back.length) console.log(l.said.map(s => `${s.by} ${s.text}`).join('\n'), l.sim.service('brain').trace()); expect(back.length).toBeGreaterThan(0); expect(back.join()).not.toContain('틀렸어'); expect(['unfit', 'late', 'rules']).toContain(l.sim.service('brain').trace().at(-1)!.how); } });
  it('is not asked about what is plain, nor when it is switched off', async () => { const { l, asked } = begin(() => null); await say(l, '우유 줘'); expect(asked).toHaveLength(0); l.sim.service('brain').off = true; await say(l, '어제 꿈 큰 개 나 쫓아'); expect(asked).toHaveLength(0); expect(l.sim.service('brain').voice().en).toBe('Written lines'); });
  it('takes a pressing need out of the middle of a question, and an answer as an answer', async () => {
    const { l } = begin(a => ({ right: '지금 배가 너무 아파', kind: 'tell', answers: false, en: 'My tummy hurts.', say: [{ who: a.voices[0].name, ko: '배가 아파? 어디 보자.', do: '안아 주기', en: 'Your tummy hurts? Let me see.' }] })); l.sim.service('hearing').say(ID.mother, { text: '오늘은 누구랑 놀 거야?', en: 'Who will you play with?', to: PLAYER }); l.live(3); expect(await say(l, '배가 막 이상해 꾸룩꾸룩')).toContain('배가 아파? 어디 보자.'); expect(l.said.findLast(s => s.by === PLAYER)!.right).toEqual({ text: '지금 배가 너무 아파', en: 'My tummy hurts.' });
  });
  it('gives bread that was asked for, whatever a model would rather', async () => { const { l } = begin(() => mum('빵 먹고 싶어', 'want', '빵 먹고 싶어? 지금은 밥부터 먹자.')), n = l.sim.carried(PLAYER).length; const back = await say(l, '엄마 나 저기 있는 빵 먹고 싶은데'); expect(l.sim.carried(PLAYER).length).toBeGreaterThan(n); expect(back.join()).toContain('빵'); expect(back.join()).not.toContain('지금은'); });
});
describe('an offer', () => { it('is kept when the child says yes', async () => { const l = new Life(); l.live(5); l.beside(ID.mother); l.live(14); let n = 0; l.sim.service('brain').thinker = { name: 'stub', ready: () => true, think: async () => (n++, { right: '나 뭔가 먹고 싶어', kind: 'tell', say: [{ who: '엄마', ko: '입이 심심해? 귤 먹을래?', do: '귤 주기', en: 'Peckish? Would you like a tangerine?' }] }) }; const H = l.sim.service('hearing'), had = () => l.sim.carried(PLAYER).filter(i => i.type === 'tangerine').length; H.say(PLAYER, { text: '입이 막 심심해 뭐 없나', en: '' }); l.sim.step(); await new Promise(r => setTimeout(r)); l.live(5); expect([n, had()]).toEqual([1, 0]); const back = l.say('응!'); expect([back.some(t => /여기 귤/.test(t)), had()]).toEqual([true, 1]); }); });
describe('what a child says travels', () => {
  const house = () => { const l = new Life(); l.live(5); l.beside(ID.mother); l.live(8); return l; }, brain = (l: Life) => l.sim.service('brain');
  it('to whoever heard it, and not a secret', () => { const l = house(), H = l.sim.service('hearing'); H.say(PLAYER, { text: '나 지호랑 로켓 만들었어', en: 'I built a rocket with Jiho' }); l.live(6); expect(brain(l).told(ID.mother, '나 지호랑 로켓 만들었어.')).toBe(true); expect(brain(l).told(ID.teacher, '나 지호랑 로켓 만들었어.')).toBe(false); l.sim.bus.emit('kid.scene', { scene: 'bed', was: 'bath' }); expect(brain(l).told(ID.father, '나 지호랑 로켓 만들었어')).toBe(true); });
  it('is still known after the game has been closed', () => { const l = house(); l.sim.service('hearing').say(PLAYER, { text: '나 지호랑 로켓 만들었어', en: 'I built a rocket with Jiho' }); l.live(3); const b = Sim.load(l.sim.save(), modules); expect(b.service('brain').told(ID.mother, '나 지호랑 로켓 만들었어')).toBe(true); });
  it('one tells another in the child’s hearing; next morning somebody brings it up, and says who told them', () => {
    const l = house(), H = l.sim.service('hearing'), dad = l.sim.person(ID.father), at = dad.place; dad.place = null; H.say(PLAYER, { text: '나 지호랑 로켓 만들었어', en: 'I built a rocket with Jiho' }); l.sim.step(); dad.place = at; expect(brain(l).told(ID.father, '나 지호랑 로켓 만들었어')).toBe(false); for (let i = 0; i < 60 && !l.said.some(x => /만들었대/.test(x.text)); i++) l.live(1); expect(l.said.find(x => /만들었대/.test(x.text))?.text).toMatch(/^(여보, 하루가 지호랑 로켓 만들었대|(어머니|엄마), 하루가 지호랑 로켓 만들었대요)\.$/); l.live(4); l.sim.bus.emit('kid.scene', { scene: 'bed', was: 'bath' }); l.sim.now += 86400; const has = () => l.said.find(s => s.to === PLAYER && /로켓 만들었다/.test(s.text));
    for (let i = 0; i < 400 && !has(); i++) { if (dad.doing.act !== 'gone') l.beside(ID.father); l.live(1); } const asked = has()!, told = asked.by === ID.father; expect(asked.text).toMatch(told ? /^(엄마|할머니)한테 들었어\. 어제 지호랑 로켓 만들었다며\?$/ : /^하루야, 어제 지호랑 로켓 만들었다고 했지\?$/); expect(asked.en).toMatch(/you built a rocket with Jiho/);
    l.live(5); expect(l.said.slice(l.said.indexOf(asked) + 1).filter(s => s.by === asked.by).map(s => s.text).join()).toMatch(/재밌었/); l.beside(asked.by as `p:${string}`); expect(l.say('누가 그래?')).toContain(told ? `${asked.text.split('한테')[0]}가 그랬지!` : '네가 그랬잖아!');
  });
});
it('the same thing told twice is one piece of news, and yesterday’s is called yesterday’s', () => {
  const l = new Life(); l.live(5); l.beside(ID.mother); l.live(14); l.say('오늘 도윤이가 내 자동차 뺏었어', 'talk', 9); l.say('도윤이가 내 자동차 뺏었어', 'talk', 9); const B = l.sim.service('brain') as unknown as { told?(): { text: string }[] }, saved = JSON.stringify((l.sim.save() as unknown as Record<string, unknown>)); expect((saved.match(/"raw":"[^"]*자동차 뺏었어"/g) ?? []).length).toBe(1); void B;
}, 240000);
