import { has, idea, no, yes, type Drama, type Stage } from './story';
import type { Role } from '../contract';

const FAMILY: Role[] = ['father', 'grandmother', 'mother'], /** "이가" is the tooth only as a word of its own: 도윤이가, 가온이가 and 고양이가 end the same way. */ WORD = /(^|[\s,!.]|내\s?|앞)(이가|이는?|이도)\s?(막\s?|자꾸\s?|또\s?|좀\s?)?(흔들|빠|아[파프]|났|움직)|이빨|앞니|^흔들|\b(tooth|teeth|wobbl)/i;
export const aboutTooth = (t: string): boolean => WORD.test(t);
/** While somebody else is asking something, or reading aloud, nobody looks into a mouth. */
const free = (s: Stage) => !s.sim.service('kidhome').stage.busy && !s.sim.service('acorns').class.s.ask;
const out = (s: Stage, how: 'thread' | 'apple' | 'own'): void => {
  s.data.how = how; s.days.note('tooth.out'); s.give('kid.tooth'); s.to('out');
  s.page(0.95, { thread: '아빠가 실로 이를 뺐다. 하나도 안 울었다.', apple: '사과를 먹다가 이가 쏙 빠졌다.', own: '이가 저절로 빠졌다. 깜짝 놀랐다.' }[how], { thread: 'Dad pulled my tooth out with a thread. I didn’t cry at all.', apple: 'I was eating an apple and my tooth popped out.', own: 'My tooth fell out by itself. What a surprise.' }[how], { sky: 'room', who: how === 'thread' ? ['me', 'father'] : ['me', 'grandmother'], what: how === 'apple' ? ['tooth', 'apple'] : ['tooth'], mood: 'proud' }, 'tooth');
};
/** 앞니: it wobbles on the first evening and is somewhere else by the end of the week. */
export const tooth: Drama = {
  id: 'tooth', small: true, wants: () => 1,
  step(s) {
    if (!s.awake) return; const at = s.at('home'), who = s.nearest(FAMILY, 5);
    if (s.beat === 'start' && at && who && !s.air.busy() && free(s) && (s.hour > 18.5 || s.today > s.run.day)) {
      s.to('loose'); s.tell(who, who === 'father' ? [[`어? ${s.n}, 아 해 봐.`, `Hm? ${s.given}, open wide.`, 'point'], ['앞니가 흔들리네! 우리 대장 다 컸다.', 'Your front tooth is loose! You’re getting big.', 'laugh']] : who === 'grandmother' ? [[`아이고, ${s.n}! 이가 흔들리네.`, `Goodness, ${s.given}! That tooth is loose.`, 'point'], ['벌써 이 갈 때가 됐구나.', 'Is it that time already?', 'pat']] : [[`${s.n}, 이 좀 보자. 어머, 앞니가 흔들려!`, `${s.given}, let me see your teeth. Oh! The front one’s loose!`, 'point'], ['자꾸 만지지 마. 저절로 빠지게 두자.', 'Don’t keep touching it. Let it come out by itself.']]);
      s.page(0.6, '앞니가 흔들흔들한다. 혀로 자꾸 만졌다.', 'My front tooth wiggles. I kept touching it with my tongue.', { sky: 'room', who: ['me'], what: ['tooth'] }, 'tooth');
    }
    if (s.beat === 'thread' && !s.telling && s.once('pulled')) s.tell('father', [['자, 실로 살짝 묶었어. 아빠 봐.', 'There, I’ve tied the thread on. Look at me.', 'give'], ['하나, 둘… 어, 저기 콩이 봐!', 'One, two… oh, look at Kong over there!', 'point', { wait: 0.8 }], ['짠! 벌써 빠졌다!', 'Ta-da! It’s already out!', 'cheer', { wait: 0.9 }]], () => out(s, 'thread'));
    // Left alone it falls out over breakfast on the third day after.
    if (s.beat === 'loose' && s.today >= s.run.day + 3 && s.hour > 7.7 && at && who && !s.air.busy()) { out(s, 'own'); s.tell(who, [['어? 이 빠졌다! 어디 봐, 어디 봐.', 'Oh! Your tooth’s out! Let me see, let me see.', 'cheer']]); }
    if (s.beat === 'out' && who && !s.telling && s.mins > 3 && s.once('magpie')) { const g: Role = s.near('grandmother', 9) ? 'grandmother' : who; s.tell(g, [['그거 지붕 위로 던져 봐. 까치가 새 이를 갖다준대.', 'Throw it up on the roof. They say a magpie brings you a new one.', 'point'], ['던지면서 말하는 거야. “까치야 까치야, 헌 이 줄게 새 이 다오!”', 'And as you throw it you say: “Magpie, magpie, I’ll give you my old tooth, give me a new one!”']]); }
    if (s.beat === 'thrown' && s.mins > 2) s.end('thrown');
    if (s.beat === 'out' && s.today > s.run.day + 5) s.end('pocket');
  },
  hear(h, who, s) {
    if (!who || who === 'sibling') return null; const kin = FAMILY.includes(who);
    if (s.beat === 'loose') {
      if (s.data.asked === who && no(h)) { s.data.asked = 0; return s.answer([['무서워? 그럼 하지 말자. 저절로 빠질 거야.', 'Scared? Then we won’t. It’ll come out by itself.', 'pat']]); }
      if (who === 'father' && (s.data.asked === 'father') && yes(h)) { s.data.asked = 0; return s.answer([['좋아, 용감하네! 금방 끝나.', 'All right, brave one! It’ll be over in no time.', 'nod']], () => s.to('thread')); }
      if (s.data.asked === 'grandmother' && who === 'grandmother' && yes(h)) { s.data.asked = 0; return s.answer([['자, 여기 사과. 앞니로 앙 깨물어 봐.', 'Here, an apple. Bite it with your front teeth, chomp.', 'give']], () => { s.give('apple'); }); }
      // Neither yes nor no is not a yes.
      if (s.data.asked === who && !has(h, WORD)) { if (['need', 'help', 'tattle'].includes(h.said.gist.kind)) return null; s.data.asked = 0; return s.answer([who === 'father' ? ['무서워? 그럼 조금만 더 기다려 보자.', 'Scared? Then let’s wait a little longer.', 'pat'] : ['그래, 천천히 생각해 봐.', 'All right, take your time.', 'pat']]); }
      if (!has(h, WORD)) return null; s.data[`told.${who}`] = 1;
      if (who === 'father') { s.data.asked = who; return s.answer([['이가 흔들려? 어디 보자.', 'Your tooth’s wobbly? Let’s have a look.', 'point'], ['아빠가 실로 빼 줄까? 하나도 안 아파.', 'Shall I pull it out with a thread? It won’t hurt a bit.']]); }
      if (who === 'grandmother') { s.data.asked = who; return s.answer([['이가 흔들려? 사과 먹으면 쏙 빠져.', 'It’s wobbly? Eat an apple and out it pops.', 'laugh'], ['사과 하나 줄까?', 'Shall I give you an apple?']]); }
      if (who === 'mother') return s.answer([['이가 자꾸 흔들려? 아빠나 할머니한테 보여 줘.', 'Still wobbling? Show Dad or Grandma.', 'pat']]);
      if (who === 'teacher') return s.answer([['이가 흔들려요? 우와, 형님 되는 거예요.', 'Your tooth is loose? Wow, that means you’re growing up.', 'clap']]);
      if (who === 'jiho') return s.answer([['진짜? 나도 빠졌어! 봐 봐, 여기. 이—', 'Really? Mine fell out too! Look, here. Eeee.', 'point'], ['하나도 안 아파. 진짜야.', 'It doesn’t hurt at all. Honest.']]);
      if (who === 'doyun') return s.answer([['난 두 개나 빠졌거든?', 'I’ve lost two already, you know.']]); if (who === 'yuna') return s.answer([['…아파?', '…Does it hurt?']]); if (who === 'seoa') return s.answer([['사탕 많이 먹으면 그래. 우리 엄마가 그랬어.', 'That’s from eating sweets. My mum said so.']]);
      return s.answer([['허허, 이가 흔들려? 다 컸네, 다 컸어.', 'Ho ho, a loose tooth? How big you’ve got.', 'laugh']]);
    }
    if (s.beat === 'out') {
      if (has(h, /까치|magpie/i)) { if (s.carried('kid.tooth')) return s.me.place ? s.answer([['밖에 나가서 던지자. 지붕 위로, 휙!', 'Let’s throw it outside. Up on the roof, whoosh!', 'point']]) : null; }
      if (kin && has(h, /무서|아파|피/)) return s.answer([['괜찮아. 물로 퉤, 하면 돼.', 'It’s all right. Rinse and spit, that’s all.', 'pat']]);
      if (has(h, WORD)) s.data[`gap.${who}`] = 1; if (has(h, WORD)) return s.answer(kin ? [['진짜 빠졌네! 안 울었어? 대단하다!', 'It’s really out! And you didn’t cry? Amazing!', 'clap']] : who === 'teacher' ? [['이가 빠졌어요? 축하해요!', 'You lost a tooth? Congratulations!', 'clap']] : who === 'doyun' ? [['앞니 빠진 중강새~ 우물가에 가지 마라~', 'Gap-tooth, gap-tooth, don’t go near the well…', 'laugh']] : [['우와, 진짜 빠졌다! 보여 줘!', 'Wow, it’s really out! Show me!', 'cheer']]);
    }
    return null;
  },
  did(e, s) {
    if (s.beat !== 'out' || e.verb !== 'throw' && e.verb !== 'give') return; const t = [...s.sim.items.values()].find(i => i.type === 'kid.tooth'); if (!t || e.thing !== t.id && t.at.in === 'person' && t.at.id === s.me.id) return;
    if (e.verb === 'throw' && !s.me.place) { s.sim.items.delete(t.id); s.to('thrown'); s.grow(0.06); s.page(1, '지붕에 이를 던졌다. 까치야, 새 이 줘!', 'I threw my tooth on the roof. Magpie, give me a new one!', { sky: 'sun', who: ['me'], what: ['house', 'magpie', 'tooth'], mood: 'glad' }, 'tooth'); const k = s.nearest(['grandmother', 'mother', 'neighbour', 'father'], 20); if (k) s.tell(k, [['깍깍! 까치가 들었나 보다.', 'Caw, caw! I think the magpie heard you.', 'laugh']]); }
    else if (e.verb === 'give' && t.at.in === 'person') { const r = FAMILY.find(f => t.at.in === 'person' && e.to === `p:kid.${f}` || e.thing === `p:kid.${f}`); s.sim.items.delete(t.id); if (r) s.tell(r, [['이거 보물 상자에 넣어 둘게.', 'I’ll keep this in the treasure box.', 'nod']]); s.page(0.96, '빠진 이를 상자에 넣었다. 우리 집 보물이다.', 'We put my tooth in a box. It is a family treasure.', { sky: 'room', who: ['me', 'mother'], what: ['tooth', 'heart'] }, 'tooth'); s.end('kept'); }
  },
  waits: s => (s.beat === 'loose' ? (s.data.asked as Role) || null : null),
  ideas: s => (s.beat === 'loose' ? (s.data.asked ? [idea('응, 해 줘', 'Yes, do it', 0.97, 'yes'), idea('싫어, 무서워', 'No, I’m scared', 0.96, 'refuse')] : s.nearest(([...FAMILY, 'jiho', 'teacher', 'neighbour'] as Role[]).filter(r => !s.data[`told.${r}`]), 5) ? [idea('이가 흔들려', 'My tooth is loose', 0.62)] : []) : s.beat === 'out' ? [...(s.nearest(([...FAMILY, 'jiho', 'yuna', 'doyun', 'seoa', 'teacher', 'neighbour', 'shopkeeper'] as Role[]).filter(r => !s.data[`gap.${r}`]), 5) ? [idea('나 이 빠졌어!', 'I lost a tooth!', 0.85)] : []), ...(s.me.place ? [] : [idea('까치야, 헌 이 줄게 새 이 다오!', 'Magpie, here’s my old tooth, give me a new one!', 0.98, 'give')])] : []),
  hope: s => (s.beat === 'loose' ? { text: '내일은 이가 빠질까?', en: 'Will my tooth come out tomorrow?' } : s.beat === 'out' ? { text: '내일 지붕에 이를 던질 거다.', en: 'Tomorrow I’ll throw my tooth on the roof.' } : null),
  after(s) {
    const d = s.nearest(['neighbour', 'doyun'], 4); if (!d || s.air.busy()) return false;
    s.tell(d, d === 'neighbour' ? [[`허허, ${s.s} 앞니 어디 갔어? 까치가 물어 갔나?`, `Ho ho, where’s your front tooth, ${s.given}? Did a magpie take it?`, 'laugh']] : [['앞니 빠진 중강새~ 메롱!', 'Gap-tooth, gap-tooth, nyah!', 'laugh']]); return true;
  },
};
