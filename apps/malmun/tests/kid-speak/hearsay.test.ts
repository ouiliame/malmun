import { expect, test } from 'vitest';
import { moodOf } from '../../src/brain/news';
import { dated, reported, told, turned, youEn } from '../../src/lang/ko/hearsay';

const ask = (t: string, me = '너', ago = 1) => { const q = told(t); return q && `${dated(turned(q.head, me), ago, q.past)}${q.quote}며?`; }, say = (t: string, who = '하루', ago = 0) => { const q = told(t); return q && reported(q, who, ago); };
test('a sentence comes back from somebody else’s mouth', () => {
  const P: [string, string][] = [['지호랑 집을 만들었어', '어제 지호랑 집을 만들었다며?'], ['어제 꿈에 개가 나를 쫓아왔어', '꿈에 개가 너를 쫓아왔다며?'], ['오늘 그림 그렸어', '어제 그림 그렸다며?'], ['유치원 가기 싫어', '유치원 가기 싫다며?'], ['커서 우주에 갈 거야', '커서 우주에 갈 거라며?'], ['바다 가고 싶어', '바다 가고 싶다며?'], ['미끄럼틀 탈래', '미끄럼틀 타고 싶다며?'], ['도윤이가 무서워', '도윤이가 무섭다며?'], ['엄마, 나 이 빠졌어', '어제 이 빠졌다며?'], ['지호가 나한테 돌 줬어', '어제 지호가 너한테 돌 줬다며?'], ['콩이가 내 양말 물고 갔어', '어제 콩이가 네 양말 물고 갔다며?'], ['그네 탔어요', '어제 그네 탔다며?'], ['나 다섯 살이야', '다섯 살이라며?'], ['내가 제일 잘 그려', '제일 잘 그린다며?']];
  for (const [a, b] of P) expect(ask(a)).toBe(b);
});
test('and is told on, with the subject it had', () => {
  const P: [string, string][] = [['지호랑 집을 만들었어', '하루가 지호랑 집을 만들었대'], ['도윤이가 나 놀렸어', '하루가 그러는데, 도윤이가 자기 놀렸대'], ['당근 싫어', '하루가 당근 싫대'], ['커서 의사 될 거야', '하루가 커서 의사 될 거래'], ['도윤이가 자동차를 안 줘', '하루가 그러는데, 도윤이가 자동차를 안 준대']];
  for (const [a, b] of P) expect(say(a)).toBe(b); expect(say('오늘 그림 그렸어', '지훈이', 1)).toBe('지훈이가 어제 그림 그렸대');
});
test('what cannot be passed on for certain is not', () => { for (const t of ['빵 줘', '까꿍', '이거 내 거야', '비밀이야', '엄마 화났어', '할머니 다리 아파', '뭐 해?', '배고파. 빵 줘', 'I want bread', '다섯 살']) expect(told(t), t).toBeNull(); });
test('English from the other side', () => { expect(youEn('Jiho and I built it.')).toBe('you and Jiho built it'); expect(youEn('I was scared of my dog')).toBe('you were scared of your dog'); expect(youEn('Doyun took my car')).toBe('Doyun took your car'); expect(youEn('I’m going to space')).toBe('you’re going to space'); });
test('and how it was for the child is not lost on the way', () => { for (const [t, m] of [['도윤이가 내 자동차 가져갔어', 'sad'], ['어제 꿈에 개가 나를 쫓아왔어', 'sad'], ['나 커서 우주 갈 거야', 'will'], ['당근 싫어', 'no'], ['나 지호랑 로켓 만들었어', 'glad']] as const) expect(moodOf({ text: t }, told(t)!), t).toBe(m); expect(moodOf({ text: '도윤이가 자동차 가지고 갔어', sore: true }, told('도윤이가 자동차 가지고 갔어')!)).toBe('sad'); });
