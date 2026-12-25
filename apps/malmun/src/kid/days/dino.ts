import { has, idea, kind, type Drama, type Stage } from './story';
import { ID } from '../contract';

const DINO = /공룡|초록이|티라노|dino/i, WHERE = /어디|봤어|못\s?봤|누가|누구|where|who|seen|gone/i;
const mine = (s: Stage) => s.sim.carried(ID.doyun).find(i => i.type === 'kid.dino'), back = (s: Stage) => { const i = mine(s) ?? s.lies('kid.dino'); if (i) s.sim.items.delete(i.id); s.give('kid.dino'); };
/** 초록이: a green dinosaur goes to kindergarten and is not where it was. Somebody has it who has never had one. */
export const dino: Drama = {
  id: 'dino', wants: s => (s.school && s.today >= 2 ? 0.8 + (s.today >= 3 ? 0.1 : 0) : 0),
  step(s) {
    if (s.beat === 'start' && s.at('kindergarten') && s.hour > 9.3) { s.to('here'); if (!s.carried('kid.dino') && s.once('bag') && s.near('teacher', 12)) s.tell('teacher', [['어머, 가방에 공룡이 있네요! 초록이도 유치원 왔어요?', 'Oh, there’s a dinosaur in your bag! Has Greeny come to kindergarten too?', 'laugh']]); }
    if (s.beat === 'here' && s.at('kindergarten') && s.hour > 10.35 && !s.air.busy()) { const i = s.carried('kid.dino') ?? s.lies('kid.dino'); if (i) s.sim.items.delete(i.id); s.sim.make('kid.dino', 1, s.me.id, { in: 'person', id: ID.doyun }); s.to('gone'); const f = s.nearest(['jiho', 'yuna', 'seoa'], 14); if (f) s.tell(f, [[`어? ${s.n}, 초록이 어디 갔어?`, `Huh? ${s.given}, where’s Greeny gone?`, 'point']]); s.page(0.55, '초록이가 없어졌다. 많이 찾았다.', 'Greeny disappeared. I looked everywhere.', { sky: 'room', who: ['me'], what: ['dino', 'question'], mood: 'sad' }, 'dino.gone'); }
    if (s.beat === 'told' && !s.telling && s.once('teacher')) { s.hold('teacher', { follow: 'player', act: 'stand' }); s.tell('teacher', [['도윤아, 그 공룡 누구 거예요?', 'Doyun, whose dinosaur is that?', 'point', { to: ID.doyun }]]); s.tell('doyun', [[`…${s.s} 거예요.`, `…It’s ${s.given}’s.`, undefined, { wait: 0.9 }], ['미안해. 자, 여기.', 'Sorry. Here.', 'give']], () => { back(s); done(s, 'told'); }); }
    // Going home without having found it: he takes it home, and cannot sleep.
    if (s.beat === 'gone' && s.hour > 15.2) { s.to('overnight'); s.data.night = s.today; }
    if (s.beat === 'overnight' && s.today > Number(s.data.night) && s.near('doyun', 7) && !s.air.busy() && s.once('back')) s.tell('doyun', [[`${s.n}. …이거.`, `Hey, ${s.given}. …Here.`, 'give'], ['초록이 우리 집에서 잤어. 밤에 울까 봐 내가 안아 줬어.', 'Greeny slept at mine. I hugged him so he wouldn’t cry in the night.']], () => { back(s); done(s, 'returned'); });
  },
  hear(h, who, s) {
    if (!who || !['gone', 'overnight'].includes(s.beat)) return null; const about = has(h, DINO);
    if (who === 'doyun') {
      if (kind(h, 'play', 'give') || has(h, /같이|빌려|나눠|together|borrow/i)) return s.answer([['…진짜? 나도 해도 돼?', '…Really? Can I play too?'], ['그럼 내가 티라노 할게. 크아앙!', 'Then I’ll be the T-rex. Raaar!', 'cheer']], () => { back(s); done(s, 'shared'); });
      if (kind(h, 'ask_why') || has(h, /왜|why/i)) return s.answer([['…멋있어서.', '…Because it’s cool.'], ['난 공룡 없단 말이야.', 'I haven’t got a dinosaur.']], () => { s.data.why = 1; });
      if (kind(h, 'mean')) return s.answer([['너도 바보거든? 안 줘!', 'You’re the silly one! Not giving it!', 'headshake']]);
      if (kind(h, 'stop', 'want', 'tattle') || about || has(h, /내\s?거|돌려|mine|give.*back/i)) { const n = (s.data.asks = Number(s.data.asks ?? 0) + 1); if (n > 1 || h.said.loud === 'shout' || s.data.saw) return s.answer([[h.said.loud === 'shout' ? '아, 깜짝이야! 알았어, 알았다고.' : '치, 알았어.', h.said.loud === 'shout' ? 'Whoa, you made me jump! All right, all right.' : 'Tch. Fine.'], ['자. 그냥 잠깐 본 거야.', 'Here. I was only looking.', 'give']], () => { back(s); done(s, 'asked'); }); return s.answer([['뭐? 나 몰라. 내가 먼저 봤거든?', 'What? Dunno. I saw it first, all right?', 'headshake']], () => { s.data.saw = 0; }); }
      return null;
    }
    if (s.beat === 'overnight') return about && (who === 'mother' || who === 'father' || who === 'grandmother') ? s.answer([['초록이가 없어졌어? 속상하겠다.', 'Greeny’s gone? You must be upset.', 'pat'], ['내일 친구들한테 물어보자. 꼭 찾을 거야.', 'Let’s ask your friends tomorrow. We’ll find him.']]) : null;
    const other = h.said.gist.thing && h.said.gist.thing !== 'item.dinosaur' || has(h, /우산|화장실|엄마|할머니/), asks = about || (!other && (kind(h, 'ask_where', 'ask_who', 'tattle') || has(h, WHERE))); if (!asks) return null;
    if (who === 'teacher') return kind(h, 'tattle') || has(h, /도윤|가져|taken|took/i) ? s.answer([['도윤이가 가져갔어요? 속상했겠다.', 'Doyun took it? That must have hurt.', 'pat'], ['선생님이랑 같이 가서 말해 봐요.', 'Let’s go and talk to him together.', 'nod']], () => s.to('told')) : s.answer([['초록이가 없어졌어요? 친구들한테 같이 물어볼까요?', 'Greeny’s missing? Shall we ask your friends together?', 'nod']]);
    if (who === 'yuna') { s.data.saw = 1; return s.answer([['…도윤이가. 등 뒤에 있어.', '…Doyun has it. Behind his back.', undefined, { loud: 'whisper' }], ['내가 말했다고 하지 마.', 'Don’t say I told you.', undefined, { loud: 'whisper' }]]); }
    if (who === 'jiho') return s.answer([['몰라. 아까 도윤이가 만졌는데?', 'Dunno. Doyun was touching it before.', 'shrug']], () => { s.data.saw = 1; }); if (who === 'seoa') return s.answer([['도윤이한테 물어봐. 자기 장난감은 이름 써야 돼.', 'Ask Doyun. You have to write your name on your toys.', 'point']]);
    return null;
  },
  ideas(s) {
    if (s.beat !== 'gone') return []; const d = s.near('doyun', 3.5), f = s.nearest(['jiho', 'yuna', 'seoa'], 4), t = s.near('teacher', 4);
    return [...(d ? [idea('내 공룡이야. 돌려줘', 'That’s my dinosaur. Give it back', 0.98, 'stop', 'doyun'), idea('같이 놀래?', 'Do you want to play together?', 0.97, 'play', 'doyun'), idea('왜 가져갔어?', 'Why did you take it?', 0.9, 'ask_why', 'doyun')] : []), ...(f ? [idea('내 공룡 봤어?', 'Have you seen my dinosaur?', 0.95, 'ask_where', f)] : []), ...(t ? [idea('선생님, 도윤이가 공룡 가져갔어요', 'Miss, Doyun took my dinosaur', 0.94, 'tattle', 'teacher')] : [])];
  },
  hope: s => (s.beat === 'overnight' ? { text: '초록이는 어디서 자고 있을까?', en: 'Where is Greeny sleeping tonight?' } : null),
  after(s) {
    if (s.beat === 'shared' && s.near('doyun', 5) && !s.air.busy()) { s.tell('doyun', [[`${s.n}! 나도 가져왔어. 우리 형 거야.`, `${s.given}! I brought one too. It’s my big brother’s.`, 'wave'], ['초록이랑 싸움 붙이자! 크앙!', 'Let’s make it fight Greeny! Raar!', 'cheer']]); s.days.note('doyun.friend'); return true; }
    if (s.beat === 'told' && s.near('mother', 4) && s.hour < 9 && !s.air.busy()) { s.tell('mother', [['어제 선생님이 전화하셨어. 도윤이랑 잘 얘기했다며?', 'Your teacher rang yesterday. You talked it over with Doyun, did you?', 'pat']]); return true; }
    if (s.beat === 'asked' && s.near('doyun', 4) && !s.air.busy()) { s.tell('doyun', [['오늘은 공룡 안 가져왔어? …그냥 물어본 거야.', 'No dinosaur today? …I’m just asking.', 'shrug']]); return true; } return s.beat === 'returned';
  },
};
function done(s: Stage, how: 'shared' | 'asked' | 'told' | 'returned'): void {
  s.grow(how === 'shared' ? 0.14 : 0.1); const P = { sky: 'room' as const, what: ['dino' as const] };
  if (how === 'shared') s.page(1, '도윤이랑 공룡 놀이를 했다. 도윤이가 티라노다.', 'I played dinosaurs with Doyun. Doyun is the T-rex.', { ...P, who: ['me', 'doyun'], mood: 'glad' }, 'dino'); if (how === 'asked') s.page(0.95, '내 거라고 말했다. 초록이가 돌아왔다!', 'I said it was mine. Greeny came back!', { ...P, who: ['me', 'doyun'], mood: 'proud' }, 'dino');
  if (how === 'told') s.page(0.9, '선생님이 도와줬다. 도윤이가 미안하다고 했다.', 'My teacher helped me. Doyun said sorry.', { ...P, who: ['me', 'teacher', 'doyun'], mood: 'glad' }, 'dino'); if (how === 'returned') s.page(0.9, '초록이가 도윤이네 집에서 자고 왔다.', 'Greeny had a sleepover at Doyun’s house.', { ...P, who: ['me', 'doyun'], mood: 'glad' }, 'dino'); s.end(how);
}
