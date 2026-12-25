import { has, idea, kind, type Drama, type Stage } from './story';
import { LIN, LIN_ROLE as L } from './lin';
import type { Role } from '../contract';
import { ID } from '../contract';

/** What she points at, how she repeats it the first time, and what it is in her own language. */
const WORDS: [id: string, RegExp, ko: string, en: string, first: string, hers: string][] = [['ball', /공(?!룡)|\bball/i, '공', 'ball', '고…옹?', 'bóng'], ['car', /자동차|차|빵빵|\bcar\b/i, '자동차', 'car', '자… 동차?', 'ô tô'], ['doll', /인형|곰|doll|bear/i, '인형', 'doll', '이녕?', 'búp bê'], ['book', /책|book/i, '책', 'book', '채…액?', 'sách'], ['water', /물|water/i, '물', 'water', '무울?', 'nước'], ['shoe', /신발|shoe/i, '신발', 'shoes', '신… 바?', 'giày']];
const learnt = (s: Stage) => WORDS.filter(w => s.data[`w.${w[0]}`]), next = (s: Stage) => WORDS.find(w => !s.data[`w.${w[0]}`]) ?? null, here = (s: Stage) => s.near(L, 5);
/** 새 친구: a girl from Hai Phong who has fewer words than you. For once you are the one who knows what things are called. */
export const newchild: Drama = {
  id: 'lin', wants: s => (s.school && s.today >= 7 ? 1.1 : 0),
  begin(s) { s.days.plan(L, (h, w) => (w < 5 && h >= 8.9 && h < 15.2 ? { place: s.house.kindergarten, use: 'sit', act: 'sit' } : { act: 'gone', place: s.house.kindergarten })); },
  step(s) {
    if (s.beat === 'start' && s.at('kindergarten') && s.hour > 9.25 && s.near('teacher', 14) && !s.air.busy()) { s.to('met'); s.tell('teacher', [['여러분, 새 친구가 왔어요. 이름은 린이에요.', 'Everyone, we have a new friend. Her name is Linh.', 'point'], ['베트남에서 왔어요. 한국말은 지금 배우고 있어요.', 'She comes from Vietnam. She’s learning Korean just now.']]); s.tell(L, [['안녕… 하세요. 나… 린.', 'Hello. Me… Linh.', 'bow']]); s.tell('doyun', [['말이 왜 저래?', 'Why does she talk like that?', undefined, { to: ID.seoa }]]); s.page(0.7, '새 친구가 왔다. 이름은 린이다.', 'A new friend came. Her name is Linh.', { sky: 'room', who: ['me', 'lin'], what: ['question'] }, 'lin'); }
    if (s.beat === 'met' && here(s) && !s.air.busy() && !s.telling && s.mins > 8 && s.hour < 15 && s.sim.tick - Number(s.data.asked ?? -9999) > 1400) { const w = next(s); if (w) { s.data.asked = s.sim.tick; s.data.now = w[0]; s.tell(L, [[learnt(s).length ? '이거는? 이거 뭐?' : '이거… 뭐?', learnt(s).length ? 'And this? What this?' : 'This… what?', 'point']]); } }
    if (s.beat === 'met' && learnt(s).length >= 3 && !s.air.busy() && s.once('gift')) { s.tell(L, [[`${s.given}. 이거 베트남말. “반.”`, `${s.given}. This, Vietnamese. “Bạn.”`, 'point'], ['반… 친구! 너, 나, 반!', '“Bạn” is friend! You, me, friends!', 'cheer']]); s.data.now = 'ban'; }
    if (s.beat === 'met' && s.hour > 15.3) { const n = learnt(s).length; s.days.note('lin.words', n); s.end(s.data.friend || n > 1 ? 'friend' : s.data.stood ? 'stood' : 'shy'); }
  },
  hear(h, who, s) {
    if (s.beat !== 'met') return null; const near = here(s);
    if (who === 'doyun' && near && (kind(h, 'stop', 'mean') || has(h, /그러지|하지|놀리|배우|괜찮/))) return s.answer([['…그냥 궁금해서 그런 거야.', '…I was only wondering.', 'shrug'], ['야, 린! 공 할 줄 알아?', 'Hey, Linh! Can you play ball?', undefined, { to: LIN }]], () => { s.data.stood = 1; s.grow(0.1); s.page(0.93, '도윤이한테 그러지 말라고 했다. 린이 나를 봤다.', 'I told Doyun to stop. Linh looked at me.', { sky: 'room', who: ['me', 'lin', 'doyun'], what: [], mood: 'proud' }, 'lin'); });
    if ((who as string) !== 'lin' || !(h.meant || h.gap < 3.5)) return null;
    if (s.data.now === 'ban' && has(h, /반|ban|bạn|친구|friend/i)) return s.answer([['맞아! 반! 우리 반!', 'Yes! Bạn! We’re friends!', 'cheer']], () => { s.data.now = 0; s.data.friend = 1; s.grow(0.12); s.page(1, '린이 베트남말을 가르쳐 줬다. 친구는 반이다.', 'Linh taught me Vietnamese. Friend is “bạn”.', { sky: 'room', who: ['me', 'lin'], what: ['heart'], mood: 'glad' }, 'lin'); });
    const w = WORDS.find(x => x[0] === s.data.now); if (w && has(h, w[1])) return s.answer([[`${w[4]} …${w[2]}!`, `${w[3][0].toUpperCase()}…? ${w[3]}!`, 'nod'], [`베트남말은 “${w[5]}.”`, `In Vietnamese it’s “${w[5]}”.`, 'laugh']], () => { s.data[`w.${w[0]}`] = 1; s.data.now = 0; s.data.asked = s.sim.tick - 900; s.grow(0.03); s.page(0.86, `린한테 말을 가르쳐 줬다. ${learnt(s).map(x => x[2]).join(', ')}!`, `I taught Linh some words: ${learnt(s).map(x => x[3]).join(', ')}!`, { sky: 'room', who: ['me', 'lin'], what: ['ball', 'car'], mood: 'proud' }, 'lin'); });
    if (kind(h, 'greet')) return s.answer([['안녕! 너… 이름?', 'Hi! You… name?', 'wave']], () => { s.data.friend = Number(s.data.friend ?? 0); }); if (has(h, new RegExp(s.given)) || has(h, /^(나는|내 이름|난)/)) return s.answer([[`${s.given}! ${s.given}. 좋아.`, `${s.given}! ${s.given}. Good.`, 'cheer']]);
    if (kind(h, 'play', 'go')) return s.answer([['놀자? 놀자! 응, 응!', 'Play? Play! Yes, yes!', 'cheer']], () => { s.data.friend = 1; s.grow(0.05); s.page(0.9, '린이랑 놀았다. 말을 몰라도 놀 수 있다.', 'I played with Linh. You can play without words.', { sky: 'sun', who: ['me', 'lin'], what: ['swing', 'ball'], mood: 'glad' }, 'lin'); }); if (kind(h, 'ask_what')) return s.answer([['나도… 몰라!', 'Me too… don’t know!', 'laugh']]); return s.answer([['응? …천천히.', 'Hm? …Slowly.', 'nod']]);
  },
  waits: s => (s.beat === 'met' && s.data.now ? L : null),
  ideas(s) { if (s.beat !== 'met' || !here(s)) return []; const w = WORDS.find(x => x[0] === s.data.now), d = s.near('doyun', 5) && !s.data.stood; return [...(s.data.now === 'ban' ? [idea('반!', 'Bạn! Friend!', 1.02, 'tell', L)] : []), ...(w ? [idea(`${w[2]}이야`.replace(/([가-힣])이야/, (_, c: string) => ((c.charCodeAt(0) - 0xac00) % 28 ? `${c}이야` : `${c}야`)), `It’s ${w[3] === 'shoes' || w[3] === 'water' ? '' : 'a '}${w[3]}`, 1.01, 'tell', L)] : []), idea('안녕! 나랑 놀자', 'Hi! Come and play', 0.95, 'play', L), ...(d ? [idea('그러지 마. 지금 배우고 있잖아', 'Don’t. She’s still learning', 0.96, 'stop', 'doyun')] : []), idea(`나는 ${s.s}야`.replace('이야', '이야'), `I’m ${s.given}`, 0.9, 'tell', L)]; },
  hope: s => (s.beat === 'start' ? { text: '새 친구가 온다고 한다!', en: 'They say a new child is coming!' } : null),
  after(s) { if (!s.near(L, 5) || s.air.busy()) return false; const w = learnt(s)[0]; s.tell(L, w ? [[`${s.n}! ${w[2]}! 나 ${w[2]} 알아!`, `${s.given}! ${w[3][0].toUpperCase()}${w[3].slice(1)}! I know ${w[3]}!`, 'wave'], ['어제 집에서 백 번 했어.', 'I said it a hundred times at home yesterday.', 'laugh']] : [[`${s.given}… 안녕.`, `${s.given}… hello.`, 'wave']]); return true; },
};
export const kids: Role[] = ['jiho', 'seoa', 'yuna', 'doyun'];
