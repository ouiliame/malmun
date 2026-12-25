import { clamp, dateOf, dist, PLAYER, type Act, type Person, type PersonId } from '../../../core';
import { DAY, HOUR, T, type Kit } from '../kit';
import type { Idea, Kind, Sit, Txt } from '../types';

/** A child crying in the street who will not say why. The reason comes from the child's own life.
 *  Trust opens it: sitting down, a kind word, a sweet, a joke, or only staying near. Pressing closes it. */
type Cause = 'lost' | 'glove' | 'broke' | 'quarrel' | 'grand' | 'hungry';
const WHY: Record<Cause, Txt> = {
  lost: T('엄마랑 왔는데… 집에 어떻게 가는지 모르겠어요.', 'J’étais avec maman et… je sais plus par où on rentre.', 'I was with Mum and… I don’t know the way home any more.'),
  glove: T('장갑 한 짝을 잃어버렸어요. 할머니가 떠 주신 건데….', 'J’ai perdu un gant. C’est mamie qui les a tricotés…', 'I lost a glove. Grandma knitted them…'),
  broke: T('엄마가 아끼는 컵을 깼어요. 집에 가면 혼나요.', 'J’ai cassé la tasse préférée de maman. Si je rentre, je vais me faire gronder.', 'I broke Mum’s favourite cup. If I go home I’ll be told off.'),
  quarrel: T('{pal|이/가} 이제 나랑 안 논대요.', '{pal} veut plus jouer avec moi.', '{pal} won’t play with me any more.'),
  grand: T('할머니가 아프세요. 아무도 말을 안 해 줘요.', 'Mamie est malade. Et personne veut rien me dire.', 'Grandma is ill. And nobody will tell me anything.'),
  hungry: T('간식 사 먹을 돈을 잃어버렸어요. 배고파요.', 'J’ai perdu mes sous pour le goûter. J’ai faim.', 'I lost my snack money. I’m hungry.'),
};
const TITLE = T('울고 있는 아이', 'Un enfant qui pleure', 'A child crying');
const child = (k: Kit, s: Sit): Person | null => k.p(s.r.child);
const idea = (ko: string, fr: string, en: string, ...acts: Act[]): Idea => ({ ko, fr, en, acts, casual: true });
const you = { ref: 'you' } as const;

function open(s: Sit, k: Kit): void {
  const cause = s.d.cause as Cause, v = { kid: k.name(s.r.child), pal: s.r.pal ? k.name(s.r.pal) : '' }; k.stage(s, 'told'); k.show(s); k.tick(s, 'why');
  const home = k.home(s.r.child);
  if (cause === 'lost') k.step(s, 'home', T('{kid|을/를} 집까지 데려다주기: {home}', 'Ramener {kid} : {home}', 'Take {kid} home: {home}'), { ...v, home: k.address(home!) }, { place: home! });
  if (cause === 'glove') { const g = k.item(s.i.glove); k.step(s, 'find', T('잃어버린 장갑 찾기', 'Retrouver le gant', 'Find the lost glove'), {}, g?.at.in === 'world' ? { spot: g.at.pose } : {}); }
  if (cause === 'broke') k.step(s, 'home', T('집에 같이 가 주기, 아니면 용기 내라고 말해 주기', 'L’accompagner à la maison, ou lui donner du courage', 'Go home with the child, or lend some courage'), v, { place: home! });
  if (cause === 'quarrel') k.step(s, 'pal', T('{pal|와/과} 이야기해 보기', 'Parler à {pal}', 'Talk to {pal}'), v, { who: s.r.pal });
  if (cause === 'grand') k.step(s, 'stay', T('곁에 있어 주기, 위로해 주기', 'Rester un peu, consoler', 'Stay a while and comfort the child'), v, { who: s.r.child });
  if (cause === 'hungry') k.step(s, 'food', T('먹을 것 나눠 주기', 'Partager quelque chose à manger', 'Share something to eat'), v, { who: s.r.child });
}
/** What there is to do changes when a parent has set out. */
function waiting(s: Sit, k: Kit): void { for (const x of s.steps) x.done = true; k.step(s, 'wait', T('{kid|이/가} 부모를 기다리는 동안 같이 있어 주기', 'Attendre avec {kid} l’arrivée d’un parent', 'Wait with {kid} until a parent comes'), { kid: k.name(s.r.child) }, { who: s.r.child }); }
const trust = (s: Sit, by: number): number => { const t = clamp((s.d.trust as number) + by); s.d.trust = t; return t; };

/** The child is well again and goes off. */
function mended(s: Sit, k: Kit, how: string, t: Txt, good = 1): void {
  const kid = s.r.child; k.speak(kid, t, {}, [{ act: 'thank' }]); k.body(kid, { mood: 0.5 }, 'act.comfort'); k.deed(kid, 'child', 'act.comfort', 0.8 * good, { like: 0.35 * good, trust: 0.35 * good }, 0.9);
  k.body(PLAYER, { mood: 0.08, company: 0.08 }, 'act.comfort'); k.finish(s, true, how, T('{kid|이/가} 웃으면서 갔다', '{kid} est reparti avec le sourire', '{kid} went off smiling'), { kid: k.name(kid) });
  const home = k.home(kid); if (home) k.go(kid, home);
}
function mother(s: Sit, k: Kit, who: PersonId): void {
  k.speak(who, s.d.hurt ? T('우리 애한테 뭐라고 하셨어요?', 'Qu’est-ce que vous avez dit à mon enfant ?', 'What did you say to my child?')
    : T('아이고, 우리 애랑 같이 있어 주셨어요? 정말 감사합니다.', '', 'Oh, you stayed with my child? Thank you, really.', { fr: k.sim.person(s.r.child).sex === 'f' ? 'Oh, vous êtes là avec elle ? Merci, vraiment.' : 'Oh, vous êtes là avec lui ? Merci, vraiment.' }), {}, [{ act: 'thank' }]);
}

export const crying: Kind = {
  id: 'crying', rest: 3,
  find(k) {
    const h = k.hours; if (h < 8.5 || h > 18.5) return false;
    // Near enough that the player may pass by; a child of the city with a home to go to.
    const kids = k.folk(p => { const a = k.age(p.id); return a >= 5 && a <= 11 && !!k.home(p.id) && k.free(p) && (!p.place || ['home', 'playground', 'park', 'square', 'garden', 'street'].includes(k.sim.place(p.place).kind)) && !k.sits.some(s => s.kind === 'crying' && s.r.child === p.id && k.now - s.at < 40 * DAY); }); if (!kids.length) return false;
    const low = kids.filter(p => p.needs.mood < 0.45), kid = low[0] ?? (k.rng.chance(0.3) ? k.rng.pick(kids) : null); if (!kid) return false;
    const pals = k.kin(kid.id, 'classmate', 'friend', 'sibling').filter(p => k.age(p.id) < 14 && !k.busy(p.id)), old = k.kin(kid.id, 'grandchild').concat(k.kin(kid.id, 'grandparent')).filter(p => k.age(p.id) > 50 && (p.needs.health < 0.6 || !!k.sim.service('body').ill(p.id)));
    const cold = dateOf(k.now).season !== 'summer', home = k.at(k.home(kid.id)!), spot = k.street(k.me.pose, 28, 95);
    const causes: [Cause, number][] = [['lost', dist(home, spot) > 180 ? 2 : 0.2], ['glove', cold ? 2 : 0], ['broke', 1.5], ['quarrel', pals.length ? 2 : 0], ['grand', old.length ? 6 : 0], ['hungry', kid.needs.fed < 0.45 ? 5 : 0.8]];
    const cause = k.rng.weighted(causes, c => c[1])[0], v = k.view(kid.id);
    const s = k.begin('crying', TITLE, {}, { stage: 'cry', r: { child: kid.id, ...(cause === 'quarrel' ? { pal: k.rng.pick(pals).id } : {}) }, d: { cause, trust: clamp(0.12 + v.known * 0.4 + v.like * 0.3), pressed: 0, spot: { x: spot.x, y: spot.y, z: spot.z } } });
    k.step(s, 'why', T('왜 우는지 알아보기', 'Comprendre ce qui ne va pas', 'Find out what is wrong'), {}, { who: kid.id });
    if (cause === 'glove') { const at = k.street(spot, 18, 60); s.i.glove = k.sim.make('glove', 1, kid.id, { in: 'world', pose: { ...at, yaw: k.rng.range(0, 6) } }).id; }
    return true;
  },
  holds: s => (s.stage === 'done' ? [] : [s.r.child]),
  minute(s, k) {
    const kid = child(k, s); if (!kid) return k.finish(s, false, 'gone'); const spot = s.d.spot as unknown as { x: number; y: number; z: number };
    if (s.stage === 'cry') {
      if (k.gap(kid.id, spot) > 3) { if (!k.sim.service('move').isMoving(kid.id)) k.go(kid.id, spot); } else if (kid.doing.act !== 'cry') { k.halt(kid.id); kid.doing = { act: 'cry', since: k.now }; k.body(kid.id, { mood: -0.2 }, 'feeling.sad'); }
      // Staying near and saying nothing also counts.
      if (k.gap(kid.id) < 3.5 && !k.sim.skipping) { trust(s, 0.02); if (!s.shown && kid.doing.act === 'cry') k.show(s); }
      if (k.gap(kid.id) < 12 && !s.d.sob && kid.doing.act === 'cry') s.d.sob = k.bark(kid.id, T('흑… 흐윽….', 'Snif… snif…', '(sobbing)'));
    }
    if (k.since(s) > (s.stage === 'cry' ? 1.6 : 4) * HOUR && s.stage !== 'fetch' && !(s.stage === 'walk' && k.gap(kid.id) < 14)) {
      const up = k.parents(kid.id)[0]; if (!up) { k.finish(s, false, 'home'); return void k.go(kid.id, k.home(kid.id)!); }
      s.r.parent = up.id; k.stage(s, 'fetch'); waiting(s, k); k.go(up.id, spot);
    }
    if (s.stage === 'fetch') {
      const up = s.r.parent; if (k.gap(up, kid.pose) < 5 || k.since(s) > HOUR) { if (k.gap(up) < 7 && (s.d.kind || s.d.hurt)) { mother(s, k, up); k.deed(up, 'child', s.d.hurt ? 'act.insult' : 'act.comfort', s.d.hurt ? -0.8 : 0.5, s.d.hurt ? { like: -0.4, trust: -0.4 } : { like: 0.2, trust: 0.2 }); } const h = k.home(kid.id)!; k.finish(s, !!s.d.kind && !s.d.hurt, 'fetched', T('부모가 와서 데려갔다', 'Un parent est venu chercher l’enfant', 'A parent came and took the child home')); k.go(kid.id, h); k.go(up, h); }
      else if (!k.sim.service('move').isMoving(up)) k.go(up, kid.pose);
    }
  },
  tick(s, k) {
    settle(s, k); const kid = child(k, s); if (!kid || s.stage !== 'walk') return; const home = k.home(kid.id)!, door = k.at(home);
    if (k.gap(kid.id) > 3.2) k.approach(kid.id, 1.4);
    if (k.gap(kid.id, door) < 9 && k.gap(PLAYER, door) < 9) {
      const up = k.parents(kid.id)[0];
      if (s.d.cause === 'broke') { k.stage(s, 'told'); return mended(s, k, 'home', T('같이 와 주셔서 고마워요. 이제 말할 수 있어요.', 'Merci d’être là. Je vais lui dire.', 'Thank you for coming with me. I can tell her now.')); }
      mended(s, k, 'home', T('우리 집이다! 고맙습니다!', 'C’est chez moi ! Merci !', 'That’s my house! Thank you!')); if (up) k.deed(up.id, 'child', 'act.bring_home', 0.9, { like: 0.35, trust: 0.45, owes: 0.3 }, 0.95);
    }
  },
  hear(s, k, h) {
    const a = h.act, kid = s.r.child, m = h.line.meaning, soft = m.manner.level === 'casual' ? 0.05 : m.manner.level === 'formal' ? -0.03 : 0, cause = s.d.cause as Cause;
    // Somebody is on the way. Until they come this is still a crying child, who answers as one.
    if (s.stage === 'fetch') {
      if (h.who.id !== kid) return null; if (['comfort', 'offer', 'promise', 'joke', 'compliment', 'love', 'wish'].includes(a.act)) { s.d.kind = true; k.body(kid, { mood: 0.1 }, 'act.comfort'); return k.reply(kid, T('…네. 같이 기다려 주세요.', '… Oui. Vous restez avec moi ?', '…Yes. Will you wait with me?'), {}, [{ act: 'yes' }]); }
      if (a.act === 'insult') { s.d.hurt = true; return k.reply(kid, T('으앙!', 'Ouin !', '(crying louder)')); } if (a.act === 'farewell') return k.reply(kid, T('…가지 마세요.', '… Partez pas.', '…Don’t go.')); if (a.act === 'greet') return h.all.length > 1 ? k.quiet : k.reply(kid, T('…안녕하세요.', '… Bonjour.', '…Hello.'));
      const why = a.act === 'ask' || a.act === 'repair' || a.act === 'help_me'; if (why && (trust(s, 0.12) > 0.4 || s.d.why)) { s.d.why = true; const w = WHY[cause]; return k.reply(kid, { ...w, ko: `${w.ko} …엄마 기다려요.`, fr: `${w.fr} … J’attends maman.`, en: `${w.en} …I’m waiting for Mum.` }, { pal: s.r.pal ? k.name(s.r.pal) : '' }, [{ act: 'tell', prop: { pred: 'act.wait', who: { ref: 'me' } } }]); }
      return k.reply(kid, T('…엄마 기다려요.', '… J’attends maman.', '…I’m waiting for Mum.'), {}, [{ act: 'tell', prop: { pred: 'act.wait', who: { ref: 'me' } } }]);
    }
    // The other child of a quarrel.
    if (h.who.id === s.r.pal && s.stage === 'told') {
      if (['request', 'ask', 'tell', 'comfort', 'offer', 'invite', 'report'].includes(a.act)) { if (k.grace(m) < -0.35) return k.reply(h.who.id, T('싫어요!', 'Non !', 'No!'), {}, [{ act: 'no' }]); k.stage(s, 'mend'); return k.reply(h.who.id, T('…알았어요. 저도 좀 미안해요. 같이 가요.', '… D’accord. Moi aussi, j’ai pas été sympa. On y va.', '…All right. I’m a bit sorry too. Let’s go.'), {}, [{ act: 'apologize' }]); }
      return null;
    }
    // A parent told about it.
    const ups = k.parents(kid); if (ups.some(p => p.id === h.who.id) && s.stage === 'told' && (a.act === 'tell' || a.act === 'report' || a.act === 'request' || a.act === 'ask')) {
      if (s.d.secret) { k.sim.service('mind').sway(kid, PLAYER, { trust: -0.5, like: -0.2 }, 'act.betray'); s.d.told = true; }
      k.deed(h.who.id, 'child', 'act.tell', 0.6, { trust: 0.3, like: 0.2 }); const r = k.reply(h.who.id, T('그랬어요? 말씀해 주셔서 감사해요. 제가 가 볼게요.', 'Ah bon ? Merci de me l’avoir dit. J’y vais.', 'Really? Thank you for telling me. I’ll go to the child.'), {}, [{ act: 'thank' }]);
      s.r.parent = h.who.id; s.d.kind = true; k.stage(s, 'fetch'); waiting(s, k); return r;
    }
    if (h.who.id !== kid) return null; k.show(s);
    if (a.act === 'insult' || (a.act === 'complain' && k.grace(m) < 0)) { s.d.hurt = true; k.deed(kid, 'child', 'act.insult', -0.9, { like: -0.5, trust: -0.5 }, 0.9); k.finish(s, false, 'ran', T('아이가 달아났다', 'L’enfant s’est enfui', 'The child ran away')); k.go(kid, k.home(kid)!, true); return k.quiet; }
    if (s.stage === 'cry') {
      s.d.kind = true; let gain = 0, answer: Txt = T('…….', '…', '…');
      const kindly = a.act === 'ask' && a.seek !== 'why' && k.about(a, 'feeling.fine', 'feeling.well', 'quality.fine', 'quality.okay', 'feeling.good', 'feeling.okay'), why = !kindly && ((a.act === 'ask' && (a.seek === 'why' || a.seek === 'what' || k.about(a, 'act.cry', 'feeling', 'event'))) || (a.act === 'repair' && a.want === 'meaning'));
      if (why) { const n = (s.d.pressed = (s.d.pressed as number) + 1); gain = n === 1 ? 0.06 : -0.07; answer = n === 1 ? T('아무것도 아니에요….', 'C’est rien…', 'It’s nothing…') : T('말하기 싫어요.', 'J’ai pas envie d’en parler.', 'I don’t want to talk about it.'); }
      else if (a.act === 'comfort' || a.act === 'love' || a.act === 'wish' || kindly) { gain = 0.24; answer = T('…네.', '… Oui.', '…Yes.'); }
      else if (a.act === 'joke' || a.act === 'compliment') { gain = 0.2; answer = T('…히.', '… Hi hi.', '(a small laugh)'); }
      else if (a.act === 'offer' || a.act === 'invite') { gain = 0.16; answer = T('…정말요?', '… C’est vrai ?', '…Really?'); }
      else if (a.act === 'promise' || a.act === 'forbid') { gain = 0.28; s.d.secret = true; answer = T('…엄마한테 말 안 할 거죠?', '… Vous direz rien à maman ?', '…You won’t tell Mum?'); }
      else if (a.act === 'introduce') { gain = 0.14; answer = T('저는 {kid|이에요/예요}.', 'Moi, c’est {kid}.', 'I’m {kid}.'); }
      else if (a.act === 'greet') { if (h.all.length > 1) return k.quiet; gain = s.d.greeted ? 0 : 0.08; s.d.greeted = true; answer = T('…안녕하세요.', '… Bonjour.', '…Hello.'); }
      else if (a.act === 'tell') { gain = 0.12; answer = T('…저도요.', '… Moi aussi.', '…Me too.'); }
      else if (a.act === 'tease') { gain = -0.15; answer = T('하지 마세요.', 'Arrêtez.', 'Stop it.'); }
      else if (a.act === 'farewell') return k.reply(kid, T('…가지 마세요.', '… Partez pas.', '…Don’t go.'), {}, []);
      else if (a.act === 'ask') { gain = 0.05; answer = T('…몰라요.', '… Je sais pas.', '…I don’t know.'); }
      gain += gain > 0 ? soft + m.manner.warmth * 0.06 : 0; trust(s, gain);
      if ((s.d.trust as number) >= 0.6) { open(s, k); return k.reply(kid, WHY[cause], { pal: s.r.pal ? k.name(s.r.pal) : '' }, [{ act: 'tell', prop: { pred: 'act.cry', who: { ref: 'me' } } }]); }
      return k.reply(kid, answer, { kid: k.name(kid) });
    }
    if (s.stage === 'told') {
      const goHome = ['offer', 'invite', 'request', 'promise', 'tell'].includes(a.act) && k.about(a, 'act.go', 'act.walk', 'act.bring_home', 'act.accompany', 'place.home', 'act.come', 'act.return', 'act.take');
      if ((cause === 'lost' || cause === 'broke') && (goHome || (a.act === 'offer' || a.act === 'invite'))) { k.stage(s, 'walk'); return k.reply(kid, T('네, 같이 가요. 저쪽이에요.', 'Oui, on y va ensemble. C’est par là.', 'Yes, let’s go together. It’s that way.'), {}, [{ act: 'accept' }]); }
      if (cause === 'broke' && (a.act === 'request' || a.act === 'promise' || a.act === 'comfort' || a.act === 'tell' || a.act === 'joke')) { if (k.about(a, 'act.apologize', 'act.tell', 'act.say', 'feeling.brave', 'quality.fine') || trust(s, 0.12) > 0.72) { s.d.mend = 'courage'; k.stage(s, 'mended'); return k.reply(kid, T('…네. 솔직하게 말할게요.', '… Oui. Je vais lui dire la vérité.', '…Yes. I’ll tell her the truth.'), {}, [{ act: 'promise', prop: { pred: 'act.tell' } }]); } return k.reply(kid, T('그래도 무서워요.', 'J’ai quand même peur.', 'I’m still scared.')); }
      if (cause === 'grand' && ['comfort', 'tell', 'offer', 'invite', 'wish', 'love', 'condole', 'promise'].includes(a.act)) { const n = (s.d.held = ((s.d.held as number) ?? 0) + 1); if (n >= 2) { s.d.mend = 'stayed'; k.stage(s, 'mended'); return k.reply(kid, T('이따가 할머니한테 그림 그려 드릴래요.', 'Je vais lui faire un dessin.', 'I’m going to draw her a picture.')); } return k.reply(kid, T('할머니 괜찮아지실까요?', 'Elle va aller mieux, mamie ?', 'Will Grandma get better?'), {}, [{ act: 'ask', prop: { pred: 'quality.fine' } }]); }
      if (cause === 'glove' && a.act === 'ask' && (a.seek === 'where' || a.seek === 'what' || a.seek === 'when')) return k.reply(kid, T('저쪽에서 뛰어왔는데… 거기 떨어졌나 봐요. 빨간색이에요.', 'J’ai couru par là-bas… il a dû tomber. Il est rouge.', 'I ran from over there… it must have dropped. It’s red.'));
      if (cause === 'lost' && a.act === 'ask') return k.reply(kid, T('집은 {home|이에요/예요}.', 'J’habite {home}.', 'I live at {home}.'), { home: k.address(k.home(kid)!) });
      if (cause === 'quarrel' && a.act === 'ask') return k.reply(kid, T('놀이하다가 싸웠어요.', 'On s’est disputés en jouant.', 'We fought during a game.'));
      if (a.act === 'comfort' || a.act === 'joke' || a.act === 'offer') return k.reply(kid, T('…고맙습니다.', '… Merci.', '…Thank you.'), {}, [{ act: 'thank' }]);
    }
    return null;
  },
  wants: (s, k, who, i) => who === s.r.child && s.stage !== 'fetch' && s.stage !== 'done' && (k.item(s.i.glove)?.id === i.id || i.type === 'glove' || (k.edible(i) && !k.has(i, 'alcohol'))),
  given(s, k, who, i) {
    if (who !== s.r.child) return; s.d.kind = true;
    if (i.type === 'glove') return mended(s, k, 'glove', T('제 장갑! 어디서 찾았어요? 고맙습니다!', 'Mon gant ! Il était où ? Merci !', 'My glove! Where was it? Thank you!'));
    if (s.d.cause === 'hungry' && s.stage === 'told') return mended(s, k, 'fed', T('맛있겠다! 잘 먹겠습니다!', 'Oh, merci ! Ça a l’air bon !', 'That looks good! Thank you!'));
    if (!s.d.treat) { s.d.treat = true; trust(s, 0.26); k.speak(who, T('…저 먹어도 돼요? 고맙습니다.', '… C’est pour moi ? Merci.', '…Is it for me? Thank you.'), {}, [{ act: 'thank' }]); k.show(s); }
  },
  offers(s, k) {
    const kid = child(k, s); if (!kid || k.gap(kid.id) > 3.4 || s.stage === 'fetch') return []; const at = { ...kid.pose };
    return [...(s.stage === 'cry' && !s.d.sat ? [{ key: 'sit', label: T('옆에 앉기', 'S’asseoir à côté', 'Sit down beside the child'), at, rank: 7 }] : [])];
  },
  did(s, k, key) { if (key === 'sit') { s.d.sat = true; s.d.kind = true; trust(s, 0.2); k.show(s); k.sim.act(PLAYER, { do: 'gesture', what: 'sit_beside', to: s.r.child }); } },
  ideas(s, k, who) {
    if (who === s.r.pal && s.stage === 'told') return [idea('{kid|이랑/랑} 다시 놀아 줄래?', 'Tu veux bien rejouer avec {kid} ?', 'Will you play with {kid} again?', { act: 'request', prop: { pred: 'act.play', who: you } })].map(i => ({ ...i, ...named(i, k, s) }));
    if (who !== s.r.child) return [];
    if (s.stage === 'cry') return [idea('괜찮아?', 'Ça va ?', 'Are you all right?', { act: 'comfort' }), idea('왜 울어?', 'Pourquoi tu pleures ?', 'Why are you crying?', { act: 'ask', seek: 'why', prop: { pred: 'act.cry', who: you } }), idea('내가 도와줄게.', 'Je vais t’aider.', 'I’ll help you.', { act: 'offer', prop: { pred: 'act.help', who: { ref: 'me' }, to: you } }), idea('아무한테도 말 안 할게.', 'Je ne dirai rien à personne.', 'I won’t tell anyone.', { act: 'promise', prop: { pred: 'act.tell', who: { ref: 'me' }, not: true } })];
    if (s.stage !== 'told') return []; const c = s.d.cause as Cause;
    if (c === 'lost' || c === 'broke') return [idea('같이 집에 가자.', 'On rentre ensemble ?', 'Let’s go home together.', { act: 'invite', prop: { pred: 'act.go', who: { ref: 'us' }, where: { ref: 'kind', concept: 'place.home' } } }), ...(c === 'broke' ? [idea('솔직하게 말해 봐.', 'Dis-lui la vérité.', 'Tell her the truth.', { act: 'request', prop: { pred: 'act.tell', who: you } })] : [])];
    if (c === 'glove') return [idea('어디서 잃어버렸어?', 'Tu l’as perdu où ?', 'Where did you lose it?', { act: 'ask', seek: 'where', prop: { pred: 'act.lose', who: you } })];
    if (c === 'grand') return [idea('괜찮을 거야.', 'Ça va aller.', 'It will be all right.', { act: 'comfort' })];
    return [];
  },
};
const named = (i: Idea, k: Kit, s: Sit): Idea => { const n = k.name(s.r.child); return { ...i, ko: i.ko.replace('{kid|이랑/랑}', n.ko + (/[가-힣]$/.test(n.ko) && (n.ko.charCodeAt(n.ko.length - 1) - 0xac00) % 28 ? '이랑' : '랑')), fr: i.fr.replace('{kid}', n.fr), en: i.en.replace('{kid}', n.en) }; };
/** Things that settle a moment after the last words. */
function settle(s: Sit, k: Kit): void {
  if (s.stage === 'mended' && k.since(s) > 4) { if (s.d.mend === 'courage') mended(s, k, 'courage', T('고맙습니다. 안녕히 계세요!', 'Merci. Au revoir !', 'Thank you. Goodbye!')); else mended(s, k, 'stayed', T('같이 있어 주셔서 고맙습니다.', 'Merci d’être là.', 'Thank you for staying.')); }
  if (s.stage === 'mend') { const pal = s.r.pal, kid = s.r.child; if (k.gap(pal, k.sim.person(kid).pose) > 3) { if (!k.sim.service('move').isMoving(pal) && k.since(s) % 20 < 6) k.go(pal, k.sim.person(kid).pose); if (k.since(s) > HOUR) k.finish(s, true, 'mend'); } else { k.bark(pal, T('미안해. 같이 놀자.', 'Pardon. On joue ?', 'Sorry. Shall we play?')); mended(s, k, 'friends', T('고맙습니다! 우리 이제 놀아요!', 'Merci ! On va jouer !', 'Thank you! We’re going to play!')); } }
}
