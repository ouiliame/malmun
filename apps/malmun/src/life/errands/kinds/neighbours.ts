import { at, dateOf, DAY, dist, HOUR, MINUTE, PLAYER, type ItemId, type PersonId } from '../../../core';
import { T, type Kit } from '../kit';
import type { Kind, Sit } from '../types';
import { idea, me, NO, says, THANKS, thing, YES, you } from './street';

// ---------- Somebody has not been seen for days ----------
/** Medicine, something hot, a doctor sent round, or only company: each helps by its own amount. */
export const sick: Kind = {
  id: 'sick', rest: 6,
  find(k) {
    const ill = k.folk(p => k.age(p.id) >= 16 && !!k.home(p.id) && (!!k.sim.service('body').ill(p.id) || p.needs.health < 0.55)), cold = ['winter', 'autumn'].includes(dateOf(k.now).season);
    let who = ill.filter(p => k.known(p.id) > 0.05 || k.gap(PLAYER, k.at(k.home(p.id)!)) < 160).sort((a, b) => k.known(b.id) - k.known(a.id))[0];
    if (!who && cold && k.rng.chance(0.12)) { const old = k.folk(p => k.age(p.id) >= 70 && !!k.home(p.id) && k.gap(PLAYER, k.at(k.home(p.id)!)) < 200); if (old.length) { who = k.rng.pick(old); k.body(who.id, { health: -0.5, warmth: -0.3 }, 'body.cold'); } }
    if (!who) return false; const tell = [...k.kin(who.id, 'neighbour', 'friend', 'child', 'parent', 'spouse'), ...k.near(k.me.pose, 90, k.adult)].find(p => p.id !== who.id && !k.busy(p.id) && k.gap(p.id) < 160 && k.age(p.id) >= 16);
    k.begin('sick', T('{who|이/가} 아프다', '{who} est malade', '{who} is ill'), { who: k.name(who.id) }, { stage: 'abed', r: { who: who.id, ...(tell ? { tell: tell.id } : {}) }, p: { home: k.home(who.id)! }, d: { care: 0 } }); return true;
  },
  holds: s => [...(s.d.told ? [] : s.r.tell ? [s.r.tell] : []), s.r.who],
  tick(s, k) {
    if (!s.d.told && s.r.tell) { if (k.now - s.at > 1.5 * HOUR) { s.d.told = true; return; } if (!k.me.place && k.gap(s.r.tell) < 160 && k.approach(s.r.tell) && k.speak(s.r.tell, T('안녕하세요. {who} 요즘 보셨어요? 며칠째 안 나오시네요. 편찮으신가 봐요.', 'Bonjour. Vous avez vu {who} ces jours-ci ? Ça fait un moment. Je m’inquiète un peu.', 'Hello. Have you seen {who} lately? It’s been days. I’m a little worried.'), { who: k.name(s.r.who) }, [{ act: 'tell', prop: { pred: 'body.ill', who: { ref: 'person', id: s.r.who } } }])) { s.d.told = true; open(s, k); } }
  },
  minute(s, k) {
    const p = k.p(s.r.who); if (!p) return k.finish(s, false, 'died'); if (p.place !== s.p.home && !s.d.bell && !k.sim.service('move').isMoving(p.id) && !k.sim.service('talk').current(p.id)) k.go(p.id, s.p.home); else if (p.place === s.p.home && p.doing.act === 'stand') p.doing = { act: 'lie', since: k.now };
    if (k.gap(p.id) < 5 && !s.shown) open(s, k); const care = s.d.care as number;
    if (care >= 1) return well(s, k); if (k.now - s.at > 3 * DAY) { if (care > 0.4) return well(s, k); const h = k.places(['hospital', 'clinic'], p.pose)[0]; if (s.shown && !s.d.met) k.sim.service('mind').sway(p.id, PLAYER, { like: -0.12 }, 'act.neglect'); k.finish(s, false, 'hospital', T('{who|이/가} 병원에 실려 갔다', '{who} est à l’hôpital', '{who} was taken to hospital'), { who: k.name(p.id) }); k.body(p.id, { health: 0.3 }, 'act.treat'); if (h) k.go(p.id, h.id); if (s.shown) k.notice(T('{who|이/가} 병원에 갔대요.', '{who} est à l’hôpital.', '{who} has been taken to hospital.'), { who: k.name(p.id) }, 'bad'); }
  },
  hear(s, k, h) {
    const a = h.act, who = s.r.who, v = { who: k.name(who) };
    if (h.who.id === s.r.tell && s.d.told && (a.act === 'offer' || a.act === 'promise' || a.act === 'yes' || (a.act === 'tell' && k.about(a, 'act.go', 'act.visit')))) return k.reply(h.who.id, T('그래 주시면 정말 고맙죠.', 'Ce serait vraiment gentil.', 'That would be so kind.'), {}, [{ act: 'thank' }]);
    if (h.who.id !== who) {
      const at = h.who.place && k.sim.place(h.who.place).kind; if (!s.shown || !(at === 'hospital' || at === 'clinic' || at === 'pharmacy') || !['report', 'request', 'tell', 'ask', 'help_me'].includes(a.act) || !k.about(a, 'body', 'person', 'act.visit', 'job.doctor', 'act.help')) return null;
      if (at === 'pharmacy') return k.reply(h.who.id, T('열이 있으면 감기약이 좋아요. 따뜻한 것도 드시게 하세요.', 'S’il y a de la fièvre, prenez quelque chose pour le rhume. Et une boisson chaude.', 'For a fever, take the cold medicine. And something hot to drink.'), {}, [{ act: 'tell', prop: { pred: 'act.take', what: thing('item.cold_medicine') } }]);
      s.d.care = 1; s.d.how = 'doctor'; s.d.met = true; return k.reply(h.who.id, T('알겠습니다. 오늘 안에 선생님이 {who} 댁에 들르실 거예요.', 'Entendu. Un médecin passera chez {who} aujourd’hui.', 'Understood. A doctor will call on {who} today.'), v, [{ act: 'promise', prop: { pred: 'act.visit' } }]);
    }
    if (!s.shown) open(s, k); s.d.met = true; k.tick(s, 'visit');
    // "Tenez, voilà le médicament": what is held out is handed over.
    if (a.act === 'give' || ((a.act === 'order' || a.act === 'call' || a.act === 'tell') && /여기요|여기 있|드릴게|드세요|가져왔|tenez|tiens|voilà|voici|apport/i.test(h.line.text))) { const i = k.mine(x => k.has(x, 'medicine') || hot(k, x.id)); if (i && k.sim.act(PLAYER, { do: 'give', item: i.id, to: who }).ok) return k.quiet; }
    if (a.act === 'greet') { if (h.all.length > 1) return k.quiet; return k.reply(who, T('아… 안녕하세요. 콜록. 이런 모습이라 미안해요.', 'Ah… bonjour. Kof. Pardon, je ne suis pas en forme.', 'Oh… hello. (cough) Sorry you see me like this.'), {}, [{ act: 'greet' }]); }
    if (a.act === 'ask') return k.reply(who, T('열이 나고 목이 아파요. 약도 다 떨어졌어요.', 'J’ai de la fièvre et mal à la gorge. Et je n’ai plus de médicaments.', 'I have a fever and a sore throat. And I’m out of medicine.'), {}, [{ act: 'tell', prop: { pred: 'body.fever', who: me } }]);
    if (a.act === 'offer' || a.act === 'promise' || (a.act === 'order' && k.about(a, 'item.medicine', 'food', 'drink')) || (a.act === 'tell' && k.about(a, 'act.buy', 'act.bring', 'act.help'))) return k.reply(who, T('정말요? 그럼 감기약 좀 부탁해도 될까요?', 'Vraiment ? Alors, un médicament pour le rhume, ce serait gentil.', 'Really? Then could you get me some cold medicine?'), {}, [{ act: 'request', prop: { pred: 'act.buy', who: you, what: thing('item.cold_medicine') } }]);
    if (['comfort', 'wish', 'condole'].includes(a.act)) { if (!s.d.kind) { s.d.kind = true; s.d.care = (s.d.care as number) + 0.25; k.body(who, { mood: 0.25, company: 0.3 }, 'act.comfort'); } return k.reply(who, T('와 주신 것만으로도 힘이 나네요.', 'Rien que votre visite, ça fait du bien.', 'Just having you here does me good.'), {}, [{ act: 'thank' }]); }
    return null;
  },
  wants: (s, k, who, i) => who === s.r.who && (k.has(i, 'medicine') || hot(k, i.id)),
  given(s, k, who, i) {
    if (who !== s.r.who) return; const med = k.has(i, 'medicine'), c = k.sim.itemTypes.get(i.type)?.concept ?? '', right = !med || /cold|flu|cough|fever|medicine$|sirop/.test(`${c} ${i.type}`), again = !med && !!s.d.fed; if (!med) s.d.fed = true; s.d.met = true; k.tick(s, 'visit'); s.d.care = (s.d.care as number) + (med ? (right ? 0.75 : 0.3) : 0.5); k.body(who, { health: med ? 0.2 : 0.08, warmth: med ? 0 : 0.3, fed: med ? 0 : 0.3 }, med ? 'act.treat' : 'act.eat'); k.sim.use(i.id, who);
    k.speak(who, med ? (right ? T('살았다…. 고마워요. 이제 좀 자면 낫겠어요.', 'Vous me sauvez. Merci. Je vais dormir un peu.', 'You’ve saved me. Thank you. I’ll sleep a little now.') : T('이건 감기약은 아니지만… 마음이 고마워요.', 'Ce n’est pas pour le rhume, mais… c’est gentil.', 'This isn’t for a cold, but… how kind of you.')) : again ? T('또 가져오셨어요? 이따가 먹을게요. 정말 고마워요.', 'Encore ? Je le garde pour ce soir. Merci, vraiment.', 'More? I’ll keep it for tonight. Thank you, truly.') : T('아, 따뜻하다. 며칠 만에 제대로 먹네요.', 'Ah, c’est chaud. Mon premier vrai repas depuis des jours.', 'Ah, it’s hot. My first proper meal in days.'), {}, [{ act: 'thank' }]);
  },
  ideas(s, k, who) { if (who === s.r.tell && s.d.told) return [idea('제가 한번 가 볼게요.', 'Je vais passer voir.', 'I’ll go and see.', { act: 'promise', prop: { pred: 'act.visit', who: me } })]; if (who === s.r.who) return [idea('어디가 아프세요?', 'Qu’est-ce que vous avez ?', 'What’s wrong?', { act: 'ask', seek: 'what', prop: { pred: 'body.ill', who: you } }), idea('약 사다 드릴까요?', 'Je vous achète des médicaments ?', 'Shall I buy you some medicine?', { act: 'offer', prop: { pred: 'act.buy', who: me, what: thing('item.medicine') } }), idea('빨리 나으세요.', 'Bon rétablissement !', 'Get well soon.', { act: 'comfort' })]; const pl = k.sim.person(who).place; return pl && s.shown && ['hospital', 'clinic'].includes(k.sim.place(pl).kind) ? [idea('아픈 이웃이 있어요. 도와주세요.', 'Mon voisin est malade. Vous pouvez l’aider ?', 'My neighbour is ill. Can you help?', { act: 'report', prop: { pred: 'body.ill', who: thing('person.neighbour') } })] : []; },
};
function open(s: Sit, k: Kit): void { k.show(s); k.step(s, 'visit', T('{who} 댁에 가 보기: {home}', 'Passer chez {who} : {home}', 'Call on {who}: {home}'), { who: k.name(s.r.who), home: k.address(s.p.home) }, { place: s.p.home }); const p = k.places(['pharmacy'], k.at(s.p.home))[0]; k.step(s, 'care', T('약이나 따뜻한 음식 가져다주기, 아니면 의사 부르기', 'Apporter un médicament ou un plat chaud, ou prévenir un médecin', 'Bring medicine or something hot, or send for a doctor'), {}, p ? { place: p.id } : {}); }
function well(s: Sit, k: Kit): void { const who = s.r.who; k.body(who, { health: 0.5, mood: 0.2 }, 'body.well'); if (s.d.met || s.d.how) k.deed(who, 'sick', 'act.care', 0.9, { like: 0.35, trust: 0.4, owes: 0.3 }, 0.95); k.finish(s, true, (s.d.how as string) ?? 'cared', T('{who|이/가} 많이 나았다', '{who} va beaucoup mieux', '{who} is much better'), { who: k.name(who) }); }
const hot = (k: Kit, id: ItemId) => { const i = k.item(id), t = i && k.sim.itemTypes.get(i.type); return !!t && !t.tags.includes('alcohol') && ((t.gives?.warmth ?? 0) >= 0.08 || (t.gives?.fed ?? 0) >= 0.3); };

// ---------- Birthdays ----------
const day = (t: number) => ((Math.floor(t / DAY) % 84) + 84) % 84;
export const birthday: Kind = {
  id: 'birthday', rest: 1,
  find(k) {
    if (k.hours < 8 || k.hours > 15) return false; const today = day(k.now), mine = day(k.me.born) === today && k.now - k.me.born > 27.5 * 84 * DAY;
    if (mine) { const f = k.folk(p => k.known(p.id) > 0.35 && k.view(p.id).like > 0.2 && k.age(p.id) > 10).sort((a, b) => k.view(b.id).like - k.view(a.id).like)[0]; if (f && !k.sits.some(s => s.kind === 'birthday' && s.d.mine && k.now - s.at < 10 * DAY)) { k.begin('birthday', T('내 생일', 'Mon anniversaire', 'My birthday'), {}, { stage: 'mine', r: { who: f.id }, d: { mine: true } }); return true; } }
    const who = k.folk(p => day(p.born) === today && k.known(p.id) > 0.2).sort((a, b) => k.known(b.id) - k.known(a.id))[0]; if (!who) return false;
    k.begin('birthday', T('{who} 생일', 'Anniversaire : {who}', '{who}’s birthday'), { who: k.name(who.id) }, { stage: 'day', r: { who: who.id } }); return true;
  },
  holds: s => (s.stage === 'mine' && !s.d.said ? [s.r.who] : []),
  tick(s, k) {
    const who = s.r.who; if (s.stage === 'mine') { if (!s.d.said && !k.me.place && k.gap(who) < 200 && k.approach(who) && k.speak(who, T('생일 축하해요! 이거, 케이크예요.', 'Joyeux anniversaire ! Tenez, c’est pour vous.', 'Happy birthday! Here, this is for you.', { koC: '생일 축하해! 이거, 케이크야.', frC: 'Joyeux anniversaire ! Tiens, c’est pour toi.' }), {}, [{ act: 'congratulate' }])) { s.d.said = true; const g = ['cake', 'eclair', 'apple'].find(t => k.sim.itemTypes.has(t)); if (g) k.sim.make(g, 1, PLAYER, { in: 'person', id: PLAYER }); k.body(PLAYER, { mood: 0.25, company: 0.2 }, 'event.birthday'); k.finish(s, true, 'mine'); } return; }
    if (!s.shown) { const near = [...k.kin(who, 'spouse', 'child', 'parent', 'friend', 'sibling', 'neighbour', 'colleague')].find(p => k.gap(p.id) < 7); if (near && k.bark(near.id, T(k.age(who) >= 60 ? '오늘 {who} 생신이에요!' : '오늘 {who} 생일이에요!', 'C’est l’anniversaire {de:who} aujourd’hui !', 'It’s {who}’s birthday today!'), { who: k.name(who) }, [{ act: 'tell', prop: { pred: 'event.birthday', who: { ref: 'person', id: who } } }])) { k.show(s); k.step(s, 'wish', T('축하 인사나 작은 선물', 'Un mot gentil ou un petit cadeau', 'A kind word or a small present'), {}, { who, ...(k.home(who) ? { place: k.home(who)! } : {}) }); } }
  },
  minute(s, k) { if (day(k.now) !== day(s.at)) { if (s.stage === 'day' && s.shown && k.known(s.r.who) > 0.45 && !s.d.wished) { k.sim.service('mind').sway(s.r.who, PLAYER, { like: -0.06 }, 'event.birthday'); return k.finish(s, false, 'forgot', T('생일이 그냥 지나갔다', 'L’anniversaire est passé sans un mot', 'The birthday passed without a word')); } k.finish(s, !!s.d.wished, 'over'); } },
  hear(s, k, h) {
    if (h.who.id !== s.r.who || s.stage !== 'day') return null; const a = h.act; if (!(a.act === 'congratulate' || (a.act === 'wish' && k.about(a, 'event.birthday', 'person.birthday', 'time.birthday', 'feeling.happy')) || (a.act === 'tell' && k.about(a, 'event.birthday', 'person.birthday', 'time.birthday')))) return null;
    k.tick(s, 'wish'); if (!s.d.wished) { s.d.wished = true; k.sim.service('mind').sway(s.r.who, PLAYER, { like: 0.18, known: 0.08 }, 'event.birthday'); k.body(s.r.who, { mood: 0.15 }, 'event.birthday'); } if (s.shown) k.finish(s, true, 'wished', T('생일을 축하했다', 'Bon anniversaire, dit de vive voix', 'Wished a happy birthday')); return k.reply(s.r.who, T('어머, 기억해 주셨어요? 고마워요!', 'Oh, vous y avez pensé ! Merci !', 'Oh, you remembered! Thank you!', { koC: '어, 기억했어? 고마워!', frC: 'Oh, tu y as pensé ! Merci !' }), {}, [{ act: 'thank' }]);
  },
  wants: (s, k, who, i) => who === s.r.who && s.stage === 'day' && k.has(i, 'gift', 'flower', 'cake', 'wine', 'eclair', 'cafe', 'baked'),
  given(s, k, who) { s.d.wished = true; k.speak(who, T('저 주시는 거예요? 정말 고마워요!', 'C’est pour moi ? Merci, il ne fallait pas !', 'For me? Thank you, you shouldn’t have!', { koC: '나 주는 거야? 진짜 고마워!', frC: 'C’est pour moi ? Merci, il ne fallait pas !' }), {}, [{ act: 'thank' }]); k.deed(who, 'birthday', 'act.give', 0.7, { like: 0.3, trust: 0.12 }); k.finish(s, true, 'gift', T('생일 선물을 드렸다', 'Un cadeau d’anniversaire', 'Gave a birthday present')); },
  ideas: (s, k, who) => (who === s.r.who && s.stage === 'day' && s.shown ? [idea(k.age(who) >= 60 ? '생신 축하드려요!' : '생일 축하해요!', 'Joyeux anniversaire !', 'Happy birthday!', { act: 'congratulate', for: { pred: 'event.birthday', who: you } })] : []),
};

// ---------- Kimjang in November, the vines in September ----------
/** A day's work among neighbours. You are asked because somebody likes you, or because hands are short. */
export const harvest: Kind = {
  id: 'harvest', rest: 30,
  find(k) {
    const d = dateOf(k.now), ok = k.ko ? d.month === 11 : d.month === 9 || d.month === 10; if (!ok || d.weekday < 3 || d.weekday > 4 || k.hours < 10 || k.hours > 19 || k.me.place) return false;
    const host = k.near(k.me.pose, 170, p => k.age(p.id) >= 38 && !!k.home(p.id) && p.place === null).sort((a, b) => k.view(b.id).like + b.temper.warm * 0.3 - k.view(a.id).like - a.temper.warm * 0.3)[0]; if (!host) return false;
    const vines = k.ko ? null : k.places(['garden', 'wild']).find(p => /vign|coteau|pente/i.test(p.name.text)) ?? null, day5 = at(d.year, d.month, 5, k.ko ? 10 : 9);
    k.begin('harvest', T('김장', 'Les vendanges', k.ko ? 'Making winter kimchi' : 'The grape harvest'), {}, { stage: 'come', r: { host: host.id }, p: { at: vines?.id ?? k.home(host.id)! }, d: { from: day5 }, due: day5 }); return true;
  },
  holds: s => (s.stage === 'come' || s.stage === 'asked' || s.stage === 'day' ? [s.r.host, ...(s.stage === 'day' ? Object.values(s.r) : [])] : []),
  tick(s, k) {
    const host = s.r.host, from = s.d.from as number;
    if (s.stage === 'come') { if (k.since(s) > HOUR || k.me.place) return k.finish(s, false, 'left'); if (k.approach(host) && k.speak(host, T('토요일에 우리 집에서 김장하는데, 손이 모자라요. 와 주실래요? 수육도 삶을 거예요.', 'On vendange samedi matin, et il nous manque des bras. Ça vous dit ? Il y aura à manger.', k.ko ? 'We’re making the winter kimchi on Saturday and we’re short of hands. Will you come? There’ll be boiled pork.' : 'We pick the grapes on Saturday morning and we’re short of hands. Will you come? There’ll be food.'), {}, [{ act: 'invite', prop: { pred: 'act.help', who: you, when: { at: from } } }])) k.stage(s, 'asked'); }
    else if (s.stage === 'asked' && k.since(s) > 8 * MINUTE && !k.sim.service('talk').current(PLAYER)) k.finish(s, false, 'left');
    else if (s.stage === 'day' && !s.d.hello && k.gap(host) < 9) s.d.hello = k.speak(host, k.now > from + 1.5 * HOUR ? T('늦었네요! 괜찮아요, 아직 많이 남았어요.', 'Ah, enfin ! Ce n’est rien, il en reste.', 'There you are at last! Never mind, there’s plenty left.') : T('왔어요? 어서 와요! 장갑부터 끼세요.', 'Vous voilà ! Venez, prenez un sécateur.', k.ko ? 'You’re here! Come in, put on some gloves.' : 'Here you are! Come, take some clippers.'), {}, [{ act: 'greet' }]);
  },
  minute(s, k) {
    const from = s.d.from as number, host = s.r.host; if (s.stage === 'come' || s.stage === 'asked') return;
    if (s.stage === 'yes' && k.now > from - 0.7 * HOUR) { k.stage(s, 'day'); const more = [...k.kin(host, 'neighbour', 'friend', 'spouse', 'sibling', 'child'), ...k.near(k.at(s.p.at), 260, k.adult)].filter((p, i, a) => a.indexOf(p) === i && !k.busy(p.id) && p.id !== host && k.age(p.id) > 14).slice(0, 4); more.forEach((p, i) => (s.r[`g${i}`] = p.id)); const c = k.at(s.p.at); [host, ...more.map(p => p.id)].forEach((id, i) => k.go(id, { x: c.x + Math.cos(i * 1.3) * (i ? 1.5 : 0), y: c.y, z: c.z + Math.sin(i * 1.3) * (i ? 1.5 : 0) })); }
    if (s.stage === 'day' && k.now > from + 5 * HOUR) { k.deed(host, 'harvest', 'act.break_promise', -0.6, { trust: -0.4, like: -0.2 }); k.finish(s, false, 'missed', T('온다고 하고 가지 않았다', 'Promis, mais personne n’est venu', 'Said yes and never came')); }
  },
  hear(s, k, h) {
    const host = s.r.host; if (h.who.id !== host) return null; const y = says(h.act, k);
    if (s.stage === 'asked' && y === 'yes') { k.stage(s, 'yes'); k.show(s); k.step(s, 'go', T('토요일 {h}, {at}', 'Samedi {h}, {at}', 'Saturday {h}, {at}'), { h: clock(k, s.d.from as number), at: k.address(s.p.at) }, { place: s.p.at }); return k.reply(host, T('잘됐다! {h|이에요/예요}. 편한 옷 입고 오세요.', 'Parfait ! À {h}. Mettez de vieux vêtements.', 'Wonderful! At {h}. Wear old clothes.'), { h: clock(k, s.d.from as number) }, [{ act: 'thank' }]); }
    if (s.stage === 'asked' && y === 'no') { k.finish(s, false, 'no'); return k.reply(host, T('아쉽네요. 다음에 꼭 와요.', 'Dommage. Une autre fois !', 'What a pity. Another time!'), {}, [{ act: 'farewell' }]); }
    if (s.stage === 'yes' && (h.act.act === 'cancel' || h.act.act === 'apologize' || y === 'no')) { k.finish(s, false, 'cancelled'); k.sim.service('mind').sway(host, PLAYER, { trust: -0.05 }, 'act.cancel'); return k.reply(host, T('그래요, 미리 말해 줘서 고마워요.', 'D’accord. Merci de prévenir.', 'All right. Thank you for telling me in time.'), {}, [{ act: 'forgive' }]); }
    return null;
  },
  offers: (s, k) => (s.stage === 'day' && k.now >= (s.d.from as number) - 0.5 * HOUR && k.gap(s.r.host) < 5 ? [{ key: 'work', label: k.ko ? T('같이 김장하기', '', 'Make kimchi together') : T('', 'Vendanger avec eux', 'Pick grapes with them'), at: { ...k.sim.person(s.r.host).pose }, rank: 7 }] : []),
  did(s, k) {
    if (s.stage !== 'day') return; const host = s.r.host, all = Object.entries(s.r).filter(([r]) => r !== 'host').map(([, id]) => id); k.sim.skipTo(k.now + 3.5 * HOUR); k.body(PLAYER, { rested: -0.22, fed: 0.45, mood: 0.2, company: 0.45, clean: -0.25 }, 'act.help'); k.me.doing = { act: k.ko ? 'make_kimchi' : 'pick_grapes', since: k.now, until: k.now + 3.5 * HOUR };
    k.sim.make(k.ko ? 'kimjang_kimchi' : 'new_wine', k.ko ? 2 : 1, PLAYER, { in: 'person', id: PLAYER }); k.deed(host, 'harvest', 'act.help', 0.8, { like: 0.35, trust: 0.35 }); for (const id of all) k.sim.service('mind').sway(id, PLAYER, { known: 0.28, like: 0.16, trust: 0.12 }, 'act.help');
    k.finish(s, true, 'helped', T('배추 여든 포기를 같이 담갔다', 'Quatre rangs vendangés ensemble', k.ko ? 'Eighty heads of cabbage, done together' : 'Four rows picked together')); k.notice(T('다 같이 수육을 먹었다. 김치 두 통을 받았다.', 'On a mangé tous ensemble. Vous repartez avec une bouteille.', k.ko ? 'Everyone ate boiled pork together. You were given two tubs of kimchi.' : 'Everyone ate together. You go home with a bottle.'), {}, 'good');
  },
  ideas: (s, _k, who) => (who !== s.r.host ? [] : s.stage === 'asked' ? [YES, idea('미안해요, 그날은 안 돼요.', 'Non, samedi je ne peux pas.', 'Sorry, I can’t that day.', { act: 'decline' })] : s.stage === 'yes' ? [idea('미안해요, 못 가게 됐어요.', 'Finalement, je ne peux pas venir. Pardon.', 'I’m sorry, I can’t come after all.', { act: 'apologize' })] : []),
};
const clock = (k: Kit, t: number) => { const x = k.sim.lang.clock(t), h = Math.floor((t % DAY) / HOUR); return { ko: `${h < 12 ? '오전' : '오후'} ${['열두', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한'][h % 12]} 시`, fr: x, en: `${h % 12 || 12} ${h < 12 ? 'a.m.' : 'p.m.'}` }; };

// ---------- No metro today ----------
export const strike: Kind = {
  id: 'strike', rest: 24,
  find(k) {
    const d = dateOf(k.now); if (k.hours < 17 || k.hours > 19 || d.weekday > 3 || k.now < 5 * DAY + (k.sits[0]?.at ?? 0) || !k.rng.chance(0.12)) return false; const day0 = Math.floor(k.now / DAY) + 1, from = day0 * DAY + 5 * HOUR, to = day0 * DAY + 23 * HOUR;
    k.begin('strike', T('지하철 파업', 'Grève du métro', 'Metro strike'), {}, { stage: 'called', d: { from, to, slow: true } }); k.sim.bus.emit('strike.called', { from, to }); k.notice(T('내일 도시철도 파업. 열차가 다니지 않습니다.', 'Grève demain : aucun métro ne circulera.', 'Strike tomorrow: no metro trains will run.'), {}, 'bad'); return true;
  },
  holds: s => (s.r.lost && s.stage !== 'called' && s.stage !== 'on' ? [s.r.lost] : []),
  minute(s, k) {
    if (s.stage === 'called' && k.now >= (s.d.from as number)) k.stage(s, 'on'); if (k.now > (s.d.to as number)) { k.sim.bus.emit('strike.ended', { at: k.now }); return k.finish(s, true, 'over'); }
    // Somebody at the shut gate has to be somewhere.
    if (s.stage === 'on' && !s.r.lost && k.hours > 7 && k.hours < 20 && !k.me.place) { const st = k.sim.plan.brief.transit.stations.find(x => dist(x.at, k.me.pose) < 130), who = st && k.near(k.me.pose, 110, p => k.adult(p) && p.place === null)[0]; if (!who) return; const to = k.places(['hospital', 'cityhall', 'school', 'station', 'post'], who.pose).filter(p => k.gap(who.id, k.at(p.id)) > 140)[0]; if (!to) return; s.r.lost = who.id; s.p.to = to.id; k.stage(s, 'come'); }
    if (s.stage === 'walk' && k.since(s) > 2 * HOUR) { k.deed(s.r.lost, 'strike', 'act.leave', -0.4, { trust: -0.2 }); s.shown = false; k.stage(s, 'on'); }
  },
  tick(s, k) {
    const who = s.r.lost; if (!who) return; const to = s.p.to;
    if (s.stage === 'come') { if (k.since(s) > 40 * MINUTE || k.me.place) return k.stage(s, 'on'); if (k.approach(who) && k.speak(who, T('저기요, 지하철이 안 다니네요. {to}까지 걸어갈 수 있어요? 늦으면 안 되는데….', 'Excusez-moi, il n’y a pas de métro. On peut y aller à pied, à {to} ? Je ne dois pas être en retard…', 'Excuse me, there’s no metro. Can one walk to {to}? I mustn’t be late…', { fr: 'Excusez-moi, il n’y a pas de métro. Vous savez y aller à pied ? {to}. Je suis en retard…' }), { to: k.placeName(to) }, [{ act: 'ask', seek: 'how', prop: { pred: 'act.go', where: { ref: 'place', id: to } } }])) k.stage(s, 'asked'); }
    else if (s.stage === 'asked' && k.since(s) > 8 * MINUTE && !k.sim.service('talk').current(PLAYER)) k.stage(s, 'on');
    else if (s.stage === 'walk') { if (k.gap(who) > 3) k.approach(who, 1.5); if (k.gap(who, k.at(to)) < 12 && k.gap(PLAYER, k.at(to)) < 12) { k.speak(who, T('덕분에 안 늦었어요. 정말 고맙습니다!', 'Je suis à l’heure, grâce à vous. Merci mille fois !', 'I’m on time, thanks to you. Thank you so much!'), {}, [{ act: 'thank' }]); k.deed(who, 'strike', 'act.guide', 0.7, { like: 0.3, trust: 0.3 }); k.tick(s, 'walk'); s.end = k.txt(T('{to}까지 함께 걸었다', 'Marché ensemble jusqu’ici : {to}', 'Walked together to {to}'), { to: k.placeName(to) }); k.stage(s, 'on'); k.go(who, to); } }
  },
  hear(s, k, h) {
    if (h.who.id !== s.r.lost || s.stage !== 'asked') return null; const a = h.act, y = says(a, k), who = s.r.lost;
    if (y === 'yes' || a.act === 'invite' || (a.act === 'tell' && a.prop.who?.ref === 'me' && !a.prop.not && k.about(a, 'act.come', 'act.go', 'act.accompany', 'act.walk')) || (a.act === 'request' && k.about(a, 'act.follow', 'act.come'))) { k.stage(s, 'walk'); k.show(s); k.step(s, 'walk', T('{who|을/를} {to}까지 데려다주기', 'Accompagner {who} : {to}', 'Walk {who} to {to}'), { who: k.name(who), to: k.placeName(s.p.to) }, { place: s.p.to }); return k.reply(who, T('같이 가 주시는 거예요? 감사합니다!', 'Vous venez avec moi ? Merci !', 'You’ll come with me? Thank you!'), {}, [{ act: 'thank' }]); }
    if (a.act === 'tell' || a.act === 'request') { k.sim.service('mind').sway(who, PLAYER, { like: 0.12, known: 0.1 }, 'act.tell'); k.stage(s, 'on'); k.go(who, s.p.to, true); return k.reply(who, T('아, 그쪽이군요. 감사합니다!', 'Ah, par là. Merci beaucoup !', 'Ah, that way. Thank you very much!'), {}, [{ act: 'thank' }]); }
    if (y === 'no' || a.act === 'dont_know' || a.act === 'apologize') { k.stage(s, 'on'); return k.reply(who, T('네, 다른 분께 여쭤볼게요.', 'Pas grave, je vais demander à quelqu’un d’autre.', 'All right, I’ll ask someone else.'), {}, [{ act: 'farewell' }]); }
    return null;
  },
  ideas: (s, _k, who) => (who === s.r.lost && s.stage === 'asked' ? [idea('같이 가요.', 'Je viens avec vous.', 'I’ll go with you.', { act: 'invite', prop: { pred: 'act.go', who: { ref: 'us' } } }), idea('이쪽으로 쭉 가세요.', 'C’est tout droit, par là.', 'Go straight on, that way.', { act: 'tell', prop: { pred: 'act.go', who: you } }), idea('저도 잘 몰라요.', 'Je ne sais pas, pardon.', 'I don’t know either.', { act: 'dont_know' })] : []),
};
export const striking = (sits: Sit[], now: number): boolean => sits.some(s => s.kind === 'strike' && s.state !== 'done' && now >= (s.d.from as number) && now < (s.d.to as number));
export type { PersonId }; export { NO, THANKS };
