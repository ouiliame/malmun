import { dist } from '../../core';
import { has, idea, kind, no, yes, type Drama, type Stage } from './story';

const SPROUTS = /콩나물|콩나무|나물|sprout/i, HINT = /노란|노랗|길쭉|긴\s?거|대가리|머리|국에|yellow|long/i, SOUP = /국|찌개|저녁|밥|soup|dinner/i, LOST = /몰라|뭐더라|까먹|잊|생각이?\s?안|기억|그거|forgot|remember|don.t know/i;
const start = (s: Stage) => { s.to('go'); s.me.money += 2000; };
/** 심부름: the first one alone, with two thousand won and one word to carry all the way to the shop. A man with a newspaper happens to be walking the same way. */
export const errand: Drama = {
  id: 'errand', wants: s => (!s.school || s.today >= 6 ? 1 : 0),
  step(s) {
    if (!s.awake) return;
    if (s.beat === 'start' && s.hour > 9.6 && s.hour < 17.5 && s.at('home') && s.near('mother', 9) && !s.air.busy()) { s.to('asked'); s.tell('mother', [[`${s.n}! 엄마 좀 도와줄래?`, `${s.given}! Will you give me a hand?`, 'wave'], ['콩나물이 똑 떨어졌네. 저녁에 국 끓여야 되는데.', 'We’re right out of bean sprouts, and I need them for tonight’s soup.'], ['가게에 혼자 갔다 올 수 있어?', 'Could you go to the shop all by yourself?']]); }
    if (s.beat === 'asked' && s.mins > 40) s.to('start');
    if (s.beat === 'go' || s.beat === 'bought') {
      // He keeps his distance, and is very interested in his newspaper.
      if (!s.me.place && s.sim.tick % 60 < 10) { const f = s.sim.person('p:kid.father'), p = s.me.pose, d = dist(f.pose, p); if (d > 15 || f.place) { const back = s.days.known('errand.spy') ? 9 : 12, x = p.x - Math.sin(p.yaw) * back, z = p.z - Math.cos(p.yaw) * back; s.hold('father', { at: { x, z, y: s.sim.plan.heightAt(x, z), yaw: p.yaw }, act: 'read' }); } }
      if (!s.me.place && s.near('neighbour', 6) && s.beat === 'go' && s.once('neighbour')) s.tell('neighbour', [[`어이구, ${s.n}. 혼자 어디 가?`, `Goodness, ${s.given}. Where are you off to all alone?`, 'wave']]);
    }
    if (s.beat === 'bought' && s.at('home') && s.near('mother', 5) && !s.air.busy()) home(s);
    if (s.beat === 'go' && s.at('shop') && s.near('shopkeeper', 7) && s.once('bell')) s.data.shop = 1;
    if (s.beat === 'together') { if (s.at('shop') && s.once('help')) s.tell('mother', [[`${s.s}가 말해 볼래? “콩나물 주세요” 하고.`, 'Do you want to be the one to ask? “Bean sprouts, please.”', 'nod']]); if (s.mins > 120) { s.free('mother'); s.to('start'); delete s.data.help; } }
    if (s.beat === 'go' && s.hour > 18.4) { s.free('father'); s.to('bought'); s.data.late = 1; }
  },
  hear(h, who, s) {
    if (s.beat === 'asked' && who === 'mother') {
      if (has(h, /같이|together|무서/i)) return s.answer([['같이 갈까? 좋아. 손 꼭 잡고 가자.', 'Shall we go together? All right. Hold my hand tight.', 'nod']], () => { start(s); s.to('together'); s.hold('mother', { follow: 'player', act: 'stand' }); });
      if (yes(h) || has(h, /혼자|내가/)) return s.answer([[`정말? 우리 ${s.s} 다 컸네! 자, 여기 이천 원.`, 'Really? How big you’ve got! Here’s two thousand won.', 'give'], ['콩나물이야, 콩나물. 가다가 까먹으면 안 돼!', 'Bean sprouts, remember. Kong-namul. Don’t forget it on the way!'], ['차 조심하고. 가게는 유치원 가는 길에 있지?', 'Mind the cars. The shop’s on the way to kindergarten, remember?', 'point']], () => start(s));
      if (no(h)) return s.answer([['싫어? 그래, 그럼 이따가 다시 물어볼게.', 'You don’t want to? All right, I’ll ask you again later.', 'pat']], () => s.to('start'));
    }
    if (who === 'father' && (s.beat === 'go' || s.beat === 'bought') && !s.me.place) { if (kind(h, 'call', 'greet', 'ask_what', 'ask_why', 'ask', 'ask_where') || h.meant) { const again = s.data.spy; s.data.spy = 1; s.days.note('errand.spy'); s.page(0.7, '심부름 가는데 이상한 아저씨가 따라왔다. 아빠 같았다.', 'A strange man followed me on my errand. He looked like Dad.', { sky: 'sun', who: ['me', 'father'], what: ['tree', 'question'], mood: 'glad' }, 'errand.spy'); return s.answer(again ? [['아빠 아니라니까요. …오른쪽이다, 가게는.', 'I told you I’m not your dad. …The shop’s on the right, by the way.', 'point', { loud: 'whisper' }]] : [['어? 아, 아빠 아닌데요? 지나가는 아저씨예요.', 'Hm? N-not your dad! Just a man passing by.', 'shrug'], ['…신문이나 읽어야겠다.', '…I’ll just read my newspaper.']]); } }
    if (who === 'neighbour' && s.beat === 'go' && (kind(h, 'go', 'tell', 'want') || has(h, /심부름|가게|혼자|콩나물|shop|errand/i))) return s.answer([['심부름? 혼자서? 허허, 기특하다, 기특해!', 'An errand? By yourself? Ho ho, what a star!', 'clap'], ['차 조심하고. 잊어버리면 할아버지한테 물어봐.', 'Mind the cars. If you forget what it was, come and ask me.']]);
    if (who === 'neighbour' && s.beat === 'go' && has(h, LOST)) return s.answer([['뭐 사는지 까먹었어? 노랗고 길쭉한 거 아니야? 콩나물!', 'Forgot what to buy? Something long and yellow? Bean sprouts!', 'laugh']]);
    if (who === 'shopkeeper' && (s.beat === 'go' || s.beat === 'together')) {
      const sell = () => { s.me.money = Math.max(0, s.me.money - 1500); s.give('kid.sprouts'); s.free('father'); s.to('bought'); s.grow(0.1); s.page(1, '혼자 심부름을 했다. 콩나물 주세요, 하고 말했다.', 'I ran an errand all alone. I said “Bean sprouts, please.”', { sky: 'sun', who: ['me', 'shopkeeper'], what: ['shop', 'coin'], mood: 'proud' }, 'errand'); }, paid: [string, string, string][] = [['자, 콩나물. 천오백 원이야. 여기 오백 원 거슬러 줄게.', 'Here, bean sprouts. That’s 1,500 won, and here’s your 500 change.', 'give']];
      if (has(h, SPROUTS)) return s.answer([[`콩나물? ${s.beat === 'together' ? '아이고, 말도 잘하네!' : '엄마 심부름 왔구나! 기특하네.'}`, `Bean sprouts? ${s.beat === 'together' ? 'How nicely you ask!' : 'An errand for your mum! What a good helper.'}`, 'clap'], ...paid], sell);
      if (has(h, HINT)) return s.answer([['노랗고 길쭉한 거? 아, 콩나물!', 'Long and yellow? Ah, bean sprouts!', 'laugh'], ...paid], sell); if (has(h, SOUP) && !has(h, /사탕|과자/)) return s.answer([['엄마가 국 끓이신대? 그럼 콩나물이겠네!', 'Your mum’s making soup? Then it’ll be bean sprouts!', 'nod'], ...paid], sell);
      if (has(h, LOST) || has(h, /심부름|errand/i)) return s.answer([['심부름 왔는데 뭐 사는지 까먹었어?', 'On an errand, and you’ve forgotten what for?', 'laugh'], ['어떻게 생겼어? 엄마가 뭐 만드신대?', 'What does it look like? What’s your mum making?']]);
    }
    return null;
  },
  waits: s => (s.beat === 'asked' ? 'mother' : null),
  ideas(s) {
    if (s.beat === 'asked' && s.near('mother', 6)) return [idea('응, 내가 갔다 올게!', 'Yes, I’ll go!', 0.99, 'yes'), idea('엄마랑 같이 갈래', 'I want to go with you', 0.98, 'go'), idea('싫어, 나중에', 'No, later', 0.9, 'refuse')];
    if ((s.beat === 'go' || s.beat === 'together') && s.at('shop')) return [idea('콩나물 주세요', 'Bean sprouts, please', 1.02, 'want', 'shopkeeper'), idea('그거요, 노랗고 길쭉한 거', 'That thing, long and yellow', 1.01, 'want', 'shopkeeper'), idea('뭐 사는지 까먹었어요', 'I forgot what to buy', 0.99, 'tell', 'shopkeeper')];
    if (s.beat === 'go' && s.near('neighbour', 6)) return [idea('심부름 가요. 혼자서!', 'I’m going on an errand. By myself!', 0.97)]; if ((s.beat === 'go' || s.beat === 'bought') && s.near('father', 16) && !s.me.place) return [idea('아빠?', 'Dad?', 0.93, 'call', 'father')]; return [];
  },
  hope: s => (s.beat === 'start' || s.beat === 'asked' ? { text: '내일은 심부름 가 볼까?', en: 'Maybe tomorrow I’ll go on an errand.' } : null),
  after(s) { if (!s.near('father', 4) || !s.data.spy || s.air.busy()) return s.today > Number(s.run.over) + 2; s.tell('father', [['어제 이상한 아저씨 봤어? 아빠는 집에 있었는데.', 'Did you see a strange man yesterday? I was home the whole time.', 'laugh']]); return true; },
};
function home(s: Stage): void {
  const got = s.take('kid.sprouts') || (() => { const i = s.lies('kid.sprouts'); if (i) s.sim.items.delete(i.id); return !!i; })();
  if (s.data.late && !got) s.tell('mother', [['괜찮아. 콩나물 없으면 계란국 먹지, 뭐.', 'Never mind. No sprouts, so we’ll have egg soup.', 'pat']]);
  else { s.tell('mother', [['어머, 혼자 사 왔어? 우와!', 'Oh my, you bought them all by yourself? Wow!', 'clap'], [`우리 ${s.s}, 진짜 다 컸다. 오늘 국은 ${s.s} 덕분이야.`, `How big you are, ${s.given}. Tonight’s soup is thanks to you.`, 'hug'], ['거스름돈은 네 용돈 해. 저금통에 넣을까?', 'Keep the change as pocket money. Shall it go in the piggy bank?']]); s.grow(0.15); } s.end(got ? 'done' : 'late');
}
