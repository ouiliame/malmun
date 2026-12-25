import { has, idea, kind, type Drama, type Stage } from './story';

const kindly = (s: Stage, what: string, weight: number, text: string, en: string, thing: 'cup' | 'apple' | 'heart' | 'book') => { if (!s.once(`did.${what}`)) return; s.data.kind = Number(s.data.kind ?? 0) + 1; s.grow(0.06); s.page(weight, text, en, { sky: 'room', who: ['me', 'grandmother'], what: ['bed', thing], mood: 'glad' }, 'gran'); };
/** 할머니: a cold, two days after she stood in the rain with somebody else’s umbrella; or later, just because it is spring. The house is quiet, and small hands can do a great deal. */
export const gran: Drama = {
  id: 'gran', wants: s => (s.ago('gran.wet') >= 2 ? 1.2 : s.today >= 6 ? 0.7 : 0),
  begin(s) { s.hold('grandmother', { place: s.house.home, room: 'bedroom:1', use: 'sleep', act: 'sleep' }, 85); },
  step(s) {
    if (!s.awake) return; const G = s.sim.person('p:kid.grandmother'), by = s.at('home') && Math.hypot(G.pose.x - s.me.pose.x, G.pose.z - s.me.pose.z) < 3.4;
    if (s.beat === 'start' && s.at('home') && s.near('mother', 6) && !s.air.busy() && s.mins > 12) { s.to('ill'); s.tell('mother', [['쉿. 할머니가 감기 걸리셨어.', 'Shh. Grandma’s caught a cold.', undefined, { loud: 'whisper' }], [s.known('gran.wet') ? '비 맞으셔서 그런가 봐. 오늘은 조용히 하자.' : '오늘은 푹 주무셔야 돼. 조용히 하자.', s.known('gran.wet') ? 'It must be from getting wet that day. Let’s be quiet today.' : 'She needs to sleep today. Let’s be quiet.', undefined, { loud: 'whisper' }]]); s.page(0.6, '할머니가 아프다. 집이 조용하다.', 'Grandma is ill. The house is quiet.', { sky: 'room', who: ['me', 'grandmother'], what: ['bed'], mood: 'sad' }, 'gran'); }
    if (s.beat === 'ill' && by && !s.air.busy() && s.once('cough')) s.tell('grandmother', [[`콜록, 콜록. …우리 ${s.s} 왔어?`, `Cough, cough. …Is that my ${s.given}?`], ['가까이 오면 감기 옮는데.', 'You’ll catch it if you come close.']]);
    if (s.beat === 'ill' && s.hour > 18.4 || s.today > s.run.day) { const k = Number(s.data.kind ?? 0); s.free('grandmother'); s.tell('grandmother', k ? [[`아이고, 다 나았다! 우리 ${s.s}${k > 1 ? ' 손이 약손이네.' : ' 덕분이야.'}`, k > 1 ? `Well, I’m all better! ${s.given}, you’ve got healing hands.` : `Well, I’m all better! It’s thanks to ${s.given}.`, 'hug']] : [['푹 잤더니 개운하네. 밥 먹자.', 'I slept so well, I feel fresh. Let’s eat.', 'laugh']]); s.days.note('gran.kind', k); s.end(k ? 'nursed' : 'slept'); }
  },
  hear(h, who, s) {
    if (s.beat !== 'ill') return null;
    if (h.said.loud === 'shout' && who === 'mother') return s.answer([['쉿! 할머니 주무셔.', 'Shh! Grandma’s asleep.', 'headshake', { loud: 'whisper' }]]);
    if (who === 'mother' && has(h, /할머니|아파|grandma/i)) return s.answer([['걱정돼? 물 한 잔 갖다드릴까? 좋아하실 거야.', 'Are you worried? Shall we take her a glass of water? She’d like that.', 'nod', { loud: 'whisper' }]], () => { if (!s.carried('water')) s.give('water'); });
    if (who !== 'grandmother') return null;
    if (has(h, /약손|호\b|호[ ~!]|안\s?아프게/)) return s.answer([['아이고, 그건 할머니가 해 주던 건데. …정말 안 아프네.', 'Oh, that’s what I always do for you. …It really does feel better.', 'laugh']], () => kindly(s, 'hand', 0.98, '할머니 배를 문질러 드렸다. 내 손은 약손이다.', 'I rubbed Grandma’s tummy. I have healing hands.', 'heart'));
    if (kind(h, 'love', 'praise')) return s.answer([['할머니도 우리 강아지가 제일 좋아.', 'And I love you best of all, my pup.', 'pat']], () => kindly(s, 'love', 0.9, '할머니한테 사랑한다고 했다. 할머니가 웃었다.', 'I told Grandma I love her. She smiled.', 'heart'));
    if (has(h, /자장|노래|랄라|곰\s?세|반짝|sing/i)) return s.answer([['노래를 해 주는 거야? 자장, 자장… 잠이 솔솔 온다.', 'You’re singing for me? Hush, hush… I’m getting sleepy.', 'nod']], () => kindly(s, 'song', 0.96, '할머니한테 자장가를 불러 드렸다. 할머니가 먼저 잠들었다.', 'I sang Grandma a lullaby. She fell asleep before the end.', 'book'));
    if (kind(h, 'need', 'ask', 'ask_why', 'feel') || has(h, /아파|괜찮|왜/)) return s.answer([['조금. 콜록. 자고 나면 괜찮아.', 'A little. Cough. I’ll be right as rain after a sleep.'], ['우리 강아지가 물어봐 주니까 벌써 낫는 것 같네.', 'And I feel better already, now you’ve asked.', 'pat']], () => kindly(s, 'asked', 0.85, '할머니한테 괜찮냐고 물어봤다.', 'I asked Grandma if she was all right.', 'heart'));
    if (kind(h, 'give') || has(h, /드세요|마셔/)) return s.answer([['할머니 주는 거야? 고마워라.', 'Is that for me? Bless you.', 'nod']]); return null;
  },
  did(e, s) { if (s.beat !== 'ill' || !/grandmother/.test(e.to ?? e.thing)) return; if (e.verb === 'give') { s.tell('grandmother', [['아이고, 시원하다. 우리 강아지가 갖다줬네.', 'Ah, that’s good. And you brought it all by yourself.', 'laugh']]); kindly(s, 'gave', 0.97, '할머니한테 갖다드렸다. 다 드셨다.', 'I took something to Grandma. She finished it all.', 'cup'); } if (e.verb === 'hug') kindly(s, 'hug', 0.88, '할머니를 꼭 안아 드렸다. 할머니는 뜨끈뜨끈했다.', 'I hugged Grandma tight. She was hot like a stove.', 'heart'); },
  ideas(s) { if (s.beat !== 'ill' || !s.at('home')) return []; const p = s.sim.person('p:kid.grandmother').pose, by = Math.hypot(p.x - s.me.pose.x, p.z - s.me.pose.z) < 4; return by ? [idea('할머니, 많이 아파요?', 'Does it hurt a lot, Grandma?', 0.97, 'ask', 'grandmother'), idea('내 손은 약손', 'My hands are healing hands', 0.96, 'tell', 'grandmother'), idea('자장자장 우리 할머니', 'Hush-a-bye, Grandma', 0.95, 'sound', 'grandmother'), idea('할머니, 사랑해요', 'I love you, Grandma', 0.9, 'love', 'grandmother')] : s.near('mother', 5) ? [idea('할머니 아파?', 'Is Grandma ill?', 0.94, 'ask', 'mother')] : []; },
  after(s) { if (s.beat !== 'nursed' || !s.near('grandmother', 4) || s.air.busy()) return s.beat !== 'nursed'; s.tell('grandmother', [['우리 의사 선생님 왔네! 자, 이건 진찰비.', 'Here’s my little doctor! And this is your fee.', 'give']], () => s.give(s.sim.itemTypes.has('town.candy') ? 'town.candy' : 'tangerine')); return true; },
};
