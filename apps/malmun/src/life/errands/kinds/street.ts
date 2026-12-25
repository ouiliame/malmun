import { dateOf, isOpen, PLAYER, type Act, type PersonId, type PlaceId } from '../../../core';
import { DAY, HOUR, MINUTE, T, type Kit } from '../kit';
import type { Idea, Kind, Sit, Txt } from '../types';

const idea = (ko: string, fr: string, en: string, ...acts: Act[]): Idea => ({ ko, fr, en, acts });
const me = { ref: 'me' } as const, you = { ref: 'you' } as const, thing = (concept: `${string}.${string}`) => ({ ref: 'kind' as const, concept });
const YES = idea('네, 좋아요.', 'Oui, d’accord.', 'Yes, all right.', { act: 'yes' }), NO = idea('아니요, 괜찮아요.', 'Non merci, ça va.', 'No thank you, I’m fine.', { act: 'no' }), THANKS = idea('감사합니다.', 'Merci beaucoup.', 'Thank you very much.', { act: 'thank' });
const says = (a: Act, k: Kit): 'yes' | 'no' | null => (a.act === 'yes' || a.act === 'accept' ? 'yes' : a.act === 'no' || a.act === 'decline' ? 'no' : a.act === 'offer' || a.act === 'promise' ? 'yes' : a.act === 'tell' && k.about(a, 'quality.fine', 'quality.good') ? 'yes' : null);

// ---------- The first day ----------
const EAT = ['restaurant', 'convenience', 'bakery', 'cafe', 'market'] as const, SLEEP = ['bath', 'hotel'] as const;
export const arrival: Kind = {
  id: 'arrival', rest: 1e6,
  minute(s, k) {
    const h = k.me.household && k.sim.households.get(k.me.household)?.home, was = s.d.fed as number, fed = k.me.needs.fed;
    if (fed > was + 0.08) k.tick(s, 'eat'); s.d.fed = fed; if (h) k.tick(s, 'roof');
    if (s.steps.every(x => x.done)) return k.finish(s, true, 'settled', T('첫날을 잘 보냈다', 'Le premier jour s’est bien passé', 'The first day went well'));
    // Where to eat: whatever is open and close now.
    const eat = s.steps.find(x => x.key === 'eat'); if (eat && !eat.done) eat.place = k.places([...EAT], k.me.pose, true)[0]?.id;
    if (k.now - s.at > 3 * DAY) return k.finish(s, s.steps.filter(x => x.done).length > 1, 'over');
    // Somebody notices a stranger with a suitcase who has not moved on.
    const guided = k.sits.filter(x => x.kind === 'guide'), quiet = k.now - s.at; if (guided.some(x => x.state === 'open' || x.state === 'offered')) return;
    const late = k.hours >= 20.5 || k.hours < 1, want = late && !h ? 'sleep' : quiet > 5 * MINUTE && !guided.length ? 'way' : fed < 0.25 && !guided.some(x => x.d.want === 'food') ? 'food' : null;
    if (!want || (want === 'sleep' && guided.some(x => x.d.want === 'sleep' && k.now - x.at < 12 * HOUR)) || k.me.place || k.sim.service('talk').current(PLAYER)) return;
    const who = k.near(k.me.pose, 90, p => k.adult(p) && p.place === null && p.temper.warm > -0.2 && k.age(p.id) < 75).sort((a, b) => k.gap(a.id) - a.temper.warm * 25 - (k.gap(b.id) - b.temper.warm * 25))[0]; if (!who) return;
    k.begin('guide', T('길 안내', 'Le chemin', 'The way'), {}, { stage: 'come', r: { who: who.id }, d: { want } });
  },
};
/** Written into the notebook at the moment the train pulls out. */
export function arrive(k: Kit): void {
  const s = k.begin('arrival', T('첫날', 'Premier jour', 'First day'), {}, { stage: 'day', d: { fed: k.me.needs.fed }, shown: true }), a = k.places(['agency'])[0];
  k.step(s, 'hello', T('누구에게든 인사하기', 'Dire bonjour à quelqu’un', 'Say hello to somebody'));
  k.step(s, 'eat', T('뭐 좀 먹기', 'Manger quelque chose', 'Eat something'));
  k.step(s, 'roof', a ? T('오늘 밤 잘 곳 구하기. 부동산: {at}', 'Trouver où dormir. Agence : {at}', 'Find a place to sleep. Housing agency: {at}') : T('오늘 밤 잘 곳 구하기', 'Trouver où dormir', 'Find a place to sleep'), a ? { at: k.address(a.id) } : {}, a ? { place: a.id } : {});
}

const ASK: Record<string, Txt> = {
  way: T('저기요, 혹시 길 찾으세요?', 'Bonjour ! Vous cherchez votre chemin ?', 'Hello! Are you looking for your way?'),
  food: T('괜찮으세요? 얼굴이 창백해요. 뭐 좀 드셨어요?', 'Ça va ? Vous êtes tout pâle. Vous avez mangé quelque chose ?', 'Are you all right? You look pale. Have you eaten anything?', { fr: 'Ça va ? Vous avez l’air fatigué. Vous avez mangé ?' }),
  sleep: T('늦었는데, 오늘 밤 주무실 데는 있으세요?', 'Il est tard. Vous savez où dormir ce soir ?', 'It’s late. Do you have somewhere to sleep tonight?'),
};
export const guide: Kind = {
  id: 'guide', rest: 0,
  holds: s => [s.r.who],
  tick(s, k) {
    const who = s.r.who; if (!k.p(who)) return k.finish(s, false, 'gone');
    if (s.stage === 'come') { if (k.since(s) > 25 * MINUTE || k.me.place) return k.finish(s, false, 'left'); if (k.approach(who) && k.speak(who, ASK[s.d.want as string], {}, [{ act: 'offer', prop: { pred: 'act.help', who: me, to: you } }])) k.stage(s, 'asked'); }
    else if (s.stage === 'asked' && k.since(s) > 8 * MINUTE && !k.sim.service('talk').current(PLAYER)) k.finish(s, false, 'left');
    else if (s.stage === 'lead') {
      if (k.since(s) > 1.5 * HOUR) return k.finish(s, false, 'left');
      if (k.lead(who, k.at(s.p.to), T('이쪽이에요!', 'Par ici !', 'This way!'))) {
        const kind = k.sim.place(s.p.to).kind, open = isOpen(k.sim.place(s.p.to).hours, k.now), v = { place: k.placeName(s.p.to) };
        k.stage(s, 'there'); k.speak(who, !open ? T('여기예요. 그런데 아직 문을 안 열었네요.', 'C’est ici. Mais c’est encore fermé.', 'Here it is. But it isn’t open yet.')
          : kind === 'agency' ? T('여기예요. 들어가서 “방 있어요?” 하고 물어보세요.', 'C’est ici. Dites bonjour, puis : « Je cherche une chambre. »', 'Here it is. Say hello, then: “I’m looking for a room.”', { en: 'Here it is. Go in and ask whether they have a room.' })
          : kind === 'bath' || kind === 'hotel' ? T('여기서 하룻밤 지낼 수 있어요. 푹 쉬세요.', 'Vous pouvez passer la nuit ici. Reposez-vous bien.', 'You can spend the night here. Rest well.')
          : T('여기예요. 들어가서 “이거 하나 주세요” 하시면 돼요.', 'C’est ici. Dites bonjour, puis : « Je voudrais ça, s’il vous plaît. »', 'Here it is. Say hello, then ask for what you want.'), v, [{ act: 'farewell' }]);
      }
    } else if (s.stage === 'there' && (k.gap(who) > 9 || k.since(s) > 6 * MINUTE) && !k.sim.service('talk').current(who)) { k.sim.service('mind').sway(who, PLAYER, { known: 0.12, like: s.d.thanked ? 0.15 : -0.02 }, 'act.guide'); k.finish(s, true, 'shown'); }
  },
  hear(s, k, h) {
    if (h.who.id !== s.r.who || (s.stage !== 'asked' && s.stage !== 'lead' && s.stage !== 'there')) return null; const a = h.act, who = s.r.who;
    // Hungry, and where can I eat: one wish, one answer. Once on the way, a yes or a second where needs no new one.
    if (s.stage === 'lead' && (k.since(s) < 2 || says(a, k) === 'yes' || (a.act === 'ask' && a.seek === 'where'))) return k.since(s) < 2 || a.act !== 'ask' ? k.quiet : k.reply(who, T('거의 다 왔어요. 이쪽이에요.', 'On y est presque. C’est par ici.', 'We’re nearly there. This way.'));
    if (s.stage === 'lead' && a.act === 'thank') { if (!s.d.thanked) { s.d.thanked = true; k.sim.service('mind').sway(who, PLAYER, { like: 0.12 }, 'act.thank'); } return k.reply(who, T('아니에요. 이쪽이에요.', 'De rien. C’est par ici.', 'Not at all. This way.')); }
    if (a.act === 'thank') { if (!s.d.thanked) { s.d.thanked = true; k.sim.service('mind').sway(who, PLAYER, { like: 0.12 }, 'act.thank'); } return k.reply(who, T('별말씀을요. 조심히 가세요.', 'Je vous en prie. Bonne journée !', 'You’re welcome. Take care.'), {}, [{ act: 'farewell' }]); }
    if (s.stage !== 'asked') return null;
    const food = k.about(a, 'food', 'drink', 'place.restaurant', 'place.bakery', 'place.cafe', 'place.convenience', 'place.convenience_store', 'place.market', 'act.eat', 'feeling.hungry', 'body.hungry'), room = k.about(a, 'place.agency', 'place.housing_agency', 'place.home', 'place.room', 'place.house', 'place.flat', 'item.room', 'act.rent', 'act.live', 'act.sleep', 'place.hotel') || a.act === 'rent', none = says(a, k);
    if (none === 'no' && s.d.want === 'way') { k.finish(s, false, 'no'); return k.reply(who, T('아, 네. 좋은 하루 보내세요!', 'Ah, très bien. Bonne journée !', 'Ah, all right. Have a good day!'), {}, [{ act: 'farewell' }]); }
    const to = s.d.want === 'sleep' && !food ? k.places([...SLEEP])[0] ?? k.places(['station'])[0] : food || (s.d.want === 'food' && a.act !== 'greet') ? k.places(['restaurant'], k.me.pose, true).find(p => k.gap(PLAYER, k.at(p.id)) < 200) ?? k.places([...EAT], k.me.pose, true)[0] : room ? k.places(['agency'])[0] : null;
    if (to) { s.p.to = to.id; k.stage(s, 'lead'); return k.reply(who, T('아, 멀지 않아요. 따라오세요.', 'Ah, ce n’est pas loin. Suivez-moi.', 'Ah, it isn’t far. Follow me.'), {}, [{ act: 'offer', prop: { pred: 'act.guide', who: me, to: you } }]); }
    if (none === 'yes' || a.act === 'help_me' || a.act === 'request') return k.reply(who, T('어디 가세요? 방 구하세요, 아니면 배고프세요?', 'Vous allez où ? Vous cherchez une chambre, ou quelque chose à manger ?', 'Where are you going? Are you looking for a room, or something to eat?'), {}, [{ act: 'ask', seek: 'where', prop: { pred: 'act.go', who: you } }]);
    return null;
  },
  ideas(s, k, who) {
    if (who !== s.r.who) return []; if (s.stage === 'there' || s.stage === 'lead') return [THANKS]; if (s.stage !== 'asked') return [];
    const room = idea('방을 구하고 있어요.', 'Je cherche une chambre.', 'I’m looking for a room.', { act: 'tell', prop: { pred: 'act.look_for', who: me, what: thing('place.room') } }), hungry = idea('배고파요. 식당이 어디예요?', 'J’ai faim. Où est-ce que je peux manger ?', 'I’m hungry. Where can I eat?', { act: 'tell', prop: { pred: 'feeling.hungry', who: me } }, { act: 'ask', seek: 'where', prop: { pred: 'act.be', what: thing('place.restaurant') } });
    return s.d.want === 'way' ? [room, hungry, NO] : s.d.want === 'food' ? [hungry, NO] : [idea('아니요, 아직 없어요.', 'Non, pas encore.', 'No, not yet.', { act: 'no' }), hungry];
  },
};

// ---------- Heavy bags ----------
export const bags: Kind = {
  id: 'bags', rest: 1.5,
  find(k) {
    if (k.hours < 8 || k.hours > 19 || k.me.place) return false;
    const old = k.near(k.me.pose, 70, p => k.age(p.id) >= 66 && p.place === null && !!k.home(p.id) && k.coming(p.pose) && k.gap(p.id, k.at(k.home(p.id)!)) > 40)[0]; if (!old || !k.rng.chance(0.85)) return false;
    k.begin('bags', T('무거운 장바구니', 'Des sacs trop lourds', 'Heavy shopping'), {}, { stage: 'slow', r: { old: old.id }, p: { home: k.home(old.id)! } }); return true;
  },
  holds: s => [s.r.old],
  tick(s, k) {
    const old = s.r.old, p = k.p(old); if (!p) return k.finish(s, false, 'gone');
    if (s.stage === 'slow') {
      if (!s.d.set) { s.d.set = true; k.halt(old); p.doing = { act: 'rest', since: k.now }; } if (k.gap(old) < 9 && !s.d.sigh) s.d.sigh = k.bark(old, T('아이고, 허리야….', 'Oh là là, mon dos…', 'Oh dear, my back…'), {}, [{ act: 'complain', prop: { pred: 'body.back' } }]);
      if (k.since(s) > 40 * MINUTE) { k.finish(s, false, 'alone'); k.go(old, s.p.home); }
    } else if (s.stage === 'lead') {
      const step = k.lead(old, k.at(s.p.home), T('천천히 와요.', 'Prenez votre temps.', 'Take your time.')); if (k.since(s) > 2 * HOUR) { k.deed(old, 'bags', 'act.leave', -0.5, { trust: -0.25, like: -0.2 }); return k.finish(s, false, 'left', T('짐을 든 채 사라졌다', 'Le sac n’est jamais arrivé', 'The bag never arrived')); }
      if (step) {
        k.speak(old, T('다 왔네. 정말 고마워요. 이거 하나 가져가요.', 'Nous y voilà. Merci mille fois. Tenez, prenez ça.', 'Here we are. Thank you so much. Take one of these.'), {}, [{ act: 'thank' }, { act: 'give', what: thing('food.fruit') }]);
        const gift = ['tangerine', 'apple'].find(t => k.sim.itemTypes.has(t)); if (gift) k.sim.make(gift, 2, PLAYER, { in: 'person', id: PLAYER }); k.body(PLAYER, { rested: -0.04, mood: 0.08 }, 'act.carry'); k.deed(old, 'bags', 'act.carry', 0.8, { like: 0.35, trust: 0.3, respect: 0.2 }, 0.85); k.finish(s, true, 'carried', T('{old} 댁까지 들어다 드렸다', 'Le sac est arrivé chez {old}', 'Carried the bag to {old}’s door'), { old: k.name(old) }); k.go(old, s.p.home);
      }
    }
  },
  hear(s, k, h) {
    if (h.who.id !== s.r.old || s.stage !== 'slow') return null; const a = h.act; if (a.act === 'greet' && h.all.length > 1) return k.quiet;
    if (a.act === 'offer' || a.act === 'promise' || (a.act === 'request' && k.about(a, 'act.give', 'act.help', 'act.carry')) || (a.act === 'ask' && (k.about(a, 'act.help', 'act.carry', 'act.lift') || h.line.meaning.manner.courtesy > 0.3)) || (a.act === 'tell' && k.about(a, 'act.help', 'act.carry'))) { take(s, k); return k.reply(s.r.old, T('아이고, 그래 줄래요? 우리 집은 {home}|이에요.', 'Oh, c’est gentil ! J’habite {home}.', 'Oh, how kind! I live at {home}.', { ko: '아이고, 그래 줄래요? 집은 {home|이에요/예요}.' }), { home: k.address(s.p.home) }, [{ act: 'accept' }]); }
    if (a.act === 'greet') return k.reply(s.r.old, T('안녕하세요. 아이고, 짐이 너무 무거워요.', 'Bonjour. Oh là là, c’est lourd, tout ça.', 'Hello. Oh dear, all this is heavy.'), {}, [{ act: 'greet' }, { act: 'complain', prop: { pred: 'quality.heavy' } }]);
    return null;
  },
  offers: (s, k) => (s.stage === 'slow' && k.gap(s.r.old) < 3 ? [{ key: 'take', label: T('짐 들어 드리기', 'Porter le sac', 'Carry the bag'), at: { ...k.sim.person(s.r.old).pose }, rank: 7 }] : []),
  did(s, k) { if (s.stage !== 'slow') return; take(s, k); k.speak(s.r.old, T('어머, 고마워요. 이쪽이에요.', 'Oh, merci. C’est par ici.', 'Oh, thank you. It’s this way.'), {}, [{ act: 'thank' }]); },
  ideas: (s, _k, who) => (who === s.r.old && s.stage === 'slow' ? [idea('제가 들어 드릴게요.', 'Je peux vous aider ?', 'Let me carry that for you.', { act: 'offer', prop: { pred: 'act.carry', who: me, to: you } })] : []),
};
function take(s: Sit, k: Kit): void { k.stage(s, 'lead'); k.show(s); k.step(s, 'walk', T('{old|을/를} 따라가기: {home}', 'Accompagner {old} : {home}', 'Walk with {old}: {home}'), { old: k.name(s.r.old), home: k.address(s.p.home) }, { place: s.p.home }); }

// ---------- A wallet on the pavement ----------
export const wallet: Kind = {
  id: 'wallet', rest: 5,
  find(k) {
    if (k.hours < 7 || k.hours > 22 || k.me.place) return false; const min = k.won(20000, 1500);
    const who = k.near(k.me.pose, 220, p => k.adult(p) && p.money >= min * 2 && p.place === null && !!k.home(p.id)); if (!who.length || !k.rng.chance(0.3)) return false; const o = who[k.rng.int(0, who.length - 1)], spot = k.street(k.me.pose, 14, 60), unit = k.won(1000, 500), cash = Math.max(min, Math.floor(Math.min(o.money * 0.3, k.won(180000, 14000)) / unit) * unit);
    if (!k.sim.pay(o.id, null, cash, 'event.lost')) return false;
    const i = k.sim.make('wallet', 1, o.id, { in: 'world', pose: { ...spot, yaw: k.rng.range(0, 6) } }, `${o.name.family}${k.ko ? '' : ' '}${o.name.given}, ${k.address(k.home(o.id)!)[k.ko ? 'ko' : 'fr']}`);
    k.begin('wallet', T('주운 지갑', 'Le portefeuille trouvé', 'The wallet in the street'), {}, { stage: 'lying', r: { owner: o.id }, i: { wallet: i.id }, d: { cash, spot: { ...spot } } }); return true;
  },
  holds: s => (s.stage === 'search' || s.stage === 'asked' ? [s.r.owner] : []),
  minute(s, k) {
    const i = k.item(s.i.wallet), o = s.r.owner; if (!k.p(o)) return k.finish(s, false, 'gone'); const mine = i?.at.in === 'person' && i.at.id === PLAYER;
    if (mine && !s.shown) { k.show(s); k.step(s, 'give', T('주인 찾아 주기: {who}, {home}', 'Rendre à {who} : {home}', 'Return it to {who}: {home}'), { who: k.name(o), home: k.address(k.home(o)!) }, { who: o, place: k.home(o)! }); const pol = k.places(['police'])[0]; if (pol) k.step(s, 'police', T('아니면 {at}에 맡기기', 'Ou le déposer : {at}', 'Or hand it in: {at}'), { at: k.placeName(pol.id) }, { place: pol.id }); }
    // The owner notices, and walks back over the same ground.
    if ((s.stage === 'lying') && k.since(s) > 50 * MINUTE && k.hours > 7 && k.hours < 22) { k.stage(s, 'search'); k.go(o, s.d.spot as never); }
    if (s.stage === 'search' && k.since(s) > 1.5 * HOUR) { if (!mine && i) { k.sim.shift(i.id, { in: 'person', id: o }, o, undefined, o); k.sim.pay(null, o, left(s), 'event.found'); s.d.cash = 0; k.finish(s, true, 'found'); } else k.stage(s, 'missing'); }
    if (s.stage === 'missing' && k.since(s) > 4 * DAY) { k.sim.service('mind').remember(o, { at: k.now, about: [], what: { pred: 'event.lost', who: { ref: 'person', id: o } }, by: null, place: null, how: 'did', weight: 0.5, feel: -0.5, sure: 1 }); k.finish(s, false, 'kept', T('지갑은 돌아가지 않았다', 'Le portefeuille n’a jamais été rendu', 'The wallet never went back')); }
  },
  tick(s, k) {
    if (s.stage !== 'search') return; const o = s.r.owner; if (k.gap(o) > 16 || k.me.place) return;
    if (k.approach(o) && k.speak(o, T('저기요, 혹시 지갑 못 보셨어요? 이 근처에서 잃어버렸어요.', 'Excusez-moi, vous n’auriez pas vu un portefeuille ? Je l’ai perdu par ici.', 'Excuse me, have you seen a wallet? I lost it around here.'), {}, [{ act: 'ask', prop: { pred: 'act.see', who: you, what: thing('item.wallet') } }])) k.stage(s, 'asked');
  },
  hear(s, k, h) {
    const a = h.act, o = s.r.owner, i = k.mine(x => x.id === s.i.wallet);
    if (h.who.id === o) {
      if (i && (a.act === 'give' || (k.about(a, 'item.wallet') && a.act !== 'ask') || (s.stage === 'asked' && says(a, k) === 'yes'))) { k.sim.act(PLAYER, { do: 'give', item: i.id, to: o }); return k.quiet; }
      if (s.stage === 'asked' && (says(a, k) === 'no' || a.act === 'dont_know' || a.act === 'tell')) { if (i) { s.d.lied = true; } k.stage(s, 'missing'); return k.reply(o, T('그래요… 고맙습니다. 혹시 보시면 연락 주세요.', 'Ah… Merci quand même. Si vous le voyez, dites-le-moi.', 'I see… Thank you anyway. If you see it, let me know.'), {}, [{ act: 'thank' }]); }
      if (s.stage === 'reward') { const y = says(a, k); if (y === 'no' || (a.act === 'tell' && k.about(a, 'quality.fine'))) { k.sim.service('mind').sway(o, PLAYER, { respect: 0.3, like: 0.15 }, 'act.decline'); done(s, k); return k.reply(o, T('요즘 이런 분이 어디 있어요. 정말 고맙습니다.', 'Des gens comme vous, il n’y en a pas beaucoup. Merci, vraiment.', 'There aren’t many like you. Thank you, really.'), {}, [{ act: 'thank' }]); } if (y === 'yes' || a.act === 'thank') { k.sim.pay(o, PLAYER, Math.min(s.d.reward as number, k.sim.person(o).money), 'act.reward'); done(s, k); return k.reply(o, T('작은 성의예요. 받아 주세요.', 'Voilà, c’est bien normal.', 'Here, it’s the least I can do.'), {}, [{ act: 'give', what: thing('item.money') }]); } }
      return null;
    }
    // Anyone may be asked whose it is.
    if (i && (a.act === 'ask' || a.act === 'tell') && k.about(a, 'item.wallet')) {
      const knows = k.kin(o, 'spouse', 'child', 'parent', 'friend', 'neighbour', 'colleague', 'sibling').some(p => p.id === h.who.id) || k.sim.person(o).household === h.who.household;
      return knows ? k.reply(h.who.id, T('어, {who} 거네요! 지금 {where}에 있을 거예요.', 'Mais c’est à {who} ! Vous le trouverez là : {where}.', 'Oh, that’s {who}’s! Try {where}.', { fr: 'Mais c’est à {who} ! Essayez ici : {where}.' }), { who: k.name(o), where: place(k, o) }, [{ act: 'tell', prop: { pred: 'act.own', who: { ref: 'person', id: o } } }])
        : k.reply(h.who.id, T('제 거 아니에요. 경찰서에 맡겨 보세요.', 'Ce n’est pas à moi. Essayez au commissariat.', 'It isn’t mine. Try the police station.'), {}, [{ act: 'no' }]);
    }
    if (i && h.who.place && k.sim.place(h.who.place).kind === 'police' && (a.act === 'give' || a.act === 'report')) { hand(s, k, h.who.id); return k.quiet; }
    return null;
  },
  wants: (s, k, who, i) => i.id === s.i.wallet && (who === s.r.owner || police(k, who)),
  given(s, k, who, i) {
    if (i.id !== s.i.wallet) return; const o = s.r.owner; if (who !== o) return hand(s, k, who);
    const all = left(s), full = all === (s.d.cash as number); k.sim.pay(null, o, all, 'event.found'); k.tick(s, 'give');
    if (!full || s.d.lied) { k.speak(o, full ? T('아까는 못 봤다고 하셨잖아요. …어쨌든 고맙습니다.', 'Tout à l’heure, vous disiez ne pas l’avoir vu. … Enfin, merci.', 'A while ago you said you hadn’t seen it. …Anyway, thank you.') : T('제 지갑이에요! 그런데… 돈이 비네요.', 'C’est le mien ! Mais… il manque de l’argent.', 'It’s mine! But… some money is missing.'), {}, [{ act: 'complain', prop: { pred: 'event.missing' } }]); k.deed(o, 'wallet', full ? 'act.lie' : 'act.steal', full ? 0.1 : -0.8, full ? { trust: -0.1 } : { trust: -0.6, like: -0.4 }); return k.finish(s, full, full ? 'late' : 'robbed'); }
    const r = Math.max(k.won(5000, 500), Math.round((all * 0.1) / k.won(1000, 100)) * k.won(1000, 100)); s.d.reward = r; k.stage(s, 'reward'); k.deed(o, 'wallet', 'act.return', 0.95, { like: 0.35, trust: 0.55, respect: 0.35, owes: 0.3 }, 0.95);
    k.speak(o, T('세상에, 제 지갑! 감사합니다. 사례라도 하고 싶어요. {sum} 받아 주세요.', 'Mon portefeuille ! Merci infiniment. Laissez-moi vous donner {sum}.', 'My wallet! Thank you so much. Please, let me give you {sum}.'), { sum: k.money(r) }, [{ act: 'thank' }, { act: 'offer', prop: { pred: 'act.give', money: r } }]);
  },
  offers(s, k) {
    const i = k.item(s.i.wallet); if (!i) return []; if (i.at.in === 'person' && i.at.id === PLAYER && left(s) > 0 && !k.sim.service('talk').current(PLAYER) && k.gap(s.r.owner) > 6) return [{ key: 'cash', label: T('지갑에서 돈 꺼내기', 'Prendre l’argent', 'Take the money out'), at: { ...k.me.pose }, rank: -3 }];
    return [];
  },
  did(s, k, key) { if (key !== 'cash') return; const m = left(s); s.d.taken = m; k.sim.pay(null, PLAYER, m, 'act.steal'); if (k.near(k.me.pose, 9, k.adult).length) k.sim.bus.emit('law.broken', { by: PLAYER, what: 'act.steal', place: k.me.place, at: { ...k.me.pose } }); },
  ideas(s, k, who) {
    const has = !!k.mine(x => x.id === s.i.wallet); if (who !== s.r.owner) return has ? [idea('이 지갑 누구 거예요?', 'À qui est ce portefeuille ?', 'Whose wallet is this?', { act: 'ask', seek: 'who', prop: { pred: 'act.own', what: thing('item.wallet') } })] : [];
    if (s.stage === 'reward') return [idea('아니에요, 괜찮아요.', 'Non, non, gardez-le.', 'No, really, it’s fine.', { act: 'decline' }), idea('감사합니다. 잘 쓸게요.', 'Merci, c’est gentil.', 'Thank you, that’s kind.', { act: 'thank' })];
    return has ? [idea('이 지갑 여기 있어요.', 'Voici votre portefeuille.', 'Here is your wallet.', { act: 'give', what: thing('item.wallet') })] : s.stage === 'asked' ? [idea('아니요, 못 봤어요.', 'Non, je ne l’ai pas vu.', 'No, I haven’t seen it.', { act: 'no' })] : [];
  },
};
const left = (s: Sit) => (s.d.cash as number) - ((s.d.taken as number) ?? 0), police = (k: Kit, who: PersonId) => { const p = k.sim.person(who); return (!!p.place && k.sim.place(p.place).kind === 'police') || p.job?.role === 'job.police' || p.job?.role === 'job.police_officer'; };
const done = (s: Sit, k: Kit) => k.finish(s, true, 'returned', T('{who} 지갑을 돌려줬다', 'Rendu à {who}', 'Returned to {who}'), { who: k.name(s.r.owner) });
const place = (k: Kit, id: PersonId) => { const p = k.sim.person(id); return p.place ? k.placeName(p.place as PlaceId) : k.address(k.home(id)!); };
function hand(s: Sit, k: Kit, officer: PersonId): void {
  const i = k.item(s.i.wallet), o = s.r.owner; if (i) k.sim.shift(i.id, { in: 'person', id: o }, officer, undefined, o); k.sim.pay(null, o, left(s), 'event.found');
  k.speak(officer, T('네, 접수했습니다. 주인에게 연락하겠습니다. 성함이 어떻게 되세요?', 'Très bien, c’est noté. Nous allons prévenir la personne. Votre nom, s’il vous plaît ?', 'Very well, it’s recorded. We’ll contact the owner. Your name, please?'), {}, [{ act: 'thank' }, { act: 'ask', seek: 'what', prop: { pred: 'person.name', who: you } }]);
  k.words.push({ at: k.now + 3 * HOUR, to: o, from: officer, about: 'wallet', feel: left(s) === s.d.cash ? 0.8 : -0.4, pred: 'act.return', told: false, done: false, name: o }); k.sim.service('mind').sway(officer, PLAYER, { trust: 0.2, known: 0.15 }, 'act.return'); k.finish(s, true, 'police', T('경찰에 맡겼다', 'Déposé au commissariat', 'Handed in to the police'));
}

// ---------- Too much change ----------
export const change: Kind = {
  id: 'change', rest: 6,
  minute(s, k) { if (k.now - s.at > 1.2 * DAY) { const who = k.staff(s.p.shop); if (who) k.words.push({ at: k.now, to: who.id, from: who.id, about: 'change', feel: -0.35, pred: 'act.keep', told: false, done: false, name: who.id }); k.finish(s, false, 'kept', T('거스름돈을 그냥 가졌다', 'La monnaie est restée dans la poche', 'The extra change stayed in the pocket')); } },
  hear(s, k, h) {
    if (h.who.place !== s.p.shop || k.me.place !== s.p.shop) return null; const a = h.act; if (!(a.act === 'give' || a.act === 'return_goods' || a.act === 'complain' || a.act === 'report' || ((a.act === 'tell' || a.act === 'pay') && k.about(a, 'item.change', 'item.money', 'quality.wrong', 'quality.many', 'event.mistake', 'act.return')))) return null;
    back(s, k, h.who.id); return k.reply(h.who.id, T('어머, 제가 잘못 드렸네요. 정직하시네요. 고맙습니다!', 'Ah, je me suis trompé ! C’est honnête, merci.', 'Oh, I gave you the wrong change. How honest. Thank you!', { fr: `Ah, c’est mon erreur ! Vous êtes honnête, merci.` }), {}, [{ act: 'thank' }]);
  },
  offers: (s, k) => { const who = k.me.place === s.p.shop ? k.staff(s.p.shop) : null; return who && k.gap(who.id) < 5 ? [{ key: 'back', label: T('거스름돈 돌려주기', 'Rendre le trop-perçu', 'Give back the extra change'), at: { ...who.pose }, rank: 4 }] : []; },
  did(s, k) { const who = k.staff(s.p.shop); if (who) { back(s, k, who.id); k.speak(who.id, T('어머, 제가 잘못 드렸네요. 고맙습니다!', 'Ah, c’est mon erreur ! Merci beaucoup.', 'Oh, my mistake! Thank you very much.'), {}, [{ act: 'thank' }]); } },
  ideas: (s, k, who) => (k.sim.person(who).place === s.p.shop && k.me.place === s.p.shop ? [idea('거스름돈을 너무 많이 주셨어요.', 'Vous m’avez rendu trop de monnaie.', 'You gave me too much change.', { act: 'tell', prop: { pred: 'act.give', who: you, to: me, what: thing('item.change'), amount: { n: 1, vague: 'many' } } })] : []),
};
function back(s: Sit, k: Kit, who: PersonId): void { k.sim.pay(PLAYER, s.p.shop, Math.min(s.d.sum as number, k.me.money), 'act.return'); k.deed(who, 'change', 'act.return', 0.7, { trust: 0.4, like: 0.25, respect: 0.2 }); k.finish(s, true, 'back', T('거스름돈을 돌려줬다', 'La monnaie est rendue', 'Gave the change back')); }
/** Called when money goes over a counter: now and then a tired hand gives back a note too many. */
export function miscount(k: Kit, shop: PlaceId, paid: number): void {
  if (k.sits.some(s => s.kind === 'change' && k.now - s.at < 6 * DAY) || k.now < k.sits[0]?.at + 5 * HOUR || !k.rng.chance(0.1)) return; const sum = k.won(1000, 100) * k.rng.pick([1, 2, 5]); if (paid < sum || k.sim.purse(shop) < sum || !k.staff(shop)) return;
  k.sim.pay(shop, PLAYER, sum, 'item.change'); const s = k.begin('change', T('거스름돈', 'La monnaie', 'The change'), {}, { stage: 'has', p: { shop }, d: { sum }, shown: true });
  k.step(s, 'back', T('{sum} 더 받았다. {shop}에 돌려주기', '{sum} de trop. À rendre : {shop}', '{sum} too much. Give it back at {shop}'), { sum: k.money(sum), shop: k.placeName(shop) }, { place: shop });
}

// ---------- A parcel for next door ----------
export const parcel: Kind = {
  id: 'parcel', rest: 4,
  find(k) {
    const { weekday } = dateOf(k.now); if (k.hours < 10 || k.hours > 18 || weekday === 6 || k.me.place) return false; const home = k.home(PLAYER); if (!home) return false; const door = k.at(home); if (k.gap(PLAYER, door) > 60) return false;
    const next = k.folk(p => k.adult(p) && !!k.home(p.id) && k.home(p.id) !== home && p.place !== k.home(p.id) && k.gap(PLAYER, k.at(k.home(p.id)!)) < 90)[0], by = k.near(k.me.pose, 120, p => k.adult(p) && p.id !== next?.id && k.age(p.id) < 62 && p.place === null)[0]; if (!next || !by) return false;
    k.begin('parcel', T('옆집 택배', 'Le colis du voisin', 'The neighbour’s parcel'), {}, { stage: 'come', r: { by: by.id, next: next.id }, p: { home: k.home(next.id)! } }); return true;
  },
  holds: s => (s.stage === 'come' || s.stage === 'asked' ? [s.r.by] : s.stage === 'fetch' ? [s.r.next] : []),
  tick(s, k) {
    if (s.stage === 'come') { if (k.since(s) > 30 * MINUTE || k.me.place) return k.finish(s, false, 'left'); if (k.approach(s.r.by) && k.speak(s.r.by, T('택배인데요, {next} 댁에 아무도 안 계세요. 잠깐 맡아 주실 수 있어요?', 'Bonjour, j’ai un colis pour {next}, mais il n’y a personne. Vous pouvez le prendre ?', 'Hello, I have a parcel for {next}, but nobody’s in. Could you take it?'), { next: k.name(s.r.next) }, [{ act: 'request', prop: { pred: 'act.keep', who: you, what: thing('item.parcel') } }])) k.stage(s, 'asked'); }
    else if (s.stage === 'asked' && k.since(s) > 6 * MINUTE && !k.sim.service('talk').current(PLAYER)) k.finish(s, false, 'left');
    else if (s.stage === 'fetch' && k.gap(s.r.next) < 18 && !k.me.place && k.approach(s.r.next) && k.speak(s.r.next, T('안녕하세요, 혹시 제 택배 가지고 계세요?', 'Bonjour, c’est vous qui avez mon colis ?', 'Hello, are you the one who has my parcel?'), {}, [{ act: 'greet' }, { act: 'ask', prop: { pred: 'act.have', who: you, what: thing('item.parcel') } }])) k.stage(s, 'keep');
  },
  minute(s, k) { if (s.stage === 'keep' && !s.d.came && k.since(s) > 6 * HOUR && k.hours > 17 && k.hours < 21.5) { s.d.came = true; k.stage(s, 'fetch'); k.go(s.r.next, k.me.pose); } if (s.stage === 'fetch' && k.since(s) > HOUR) k.stage(s, 'keep'); if (s.stage === 'keep' && k.now - s.at > 4 * DAY) { k.deed(s.r.next, 'parcel', 'act.keep', -0.7, { trust: -0.4, like: -0.3 }); k.finish(s, false, 'kept', T('택배를 돌려주지 않았다', 'Le colis n’a pas été remis', 'The parcel was never handed over')); } },
  hear(s, k, h) {
    if (h.who.id === s.r.by && s.stage === 'asked') { const y = says(h.act, k); if (y === 'yes') { const i = k.sim.make('parcel', 1, s.r.next, { in: 'person', id: PLAYER }, k.name(s.r.next)[k.ko ? 'ko' : 'fr']); s.i.parcel = i.id; k.stage(s, 'keep'); k.show(s); k.step(s, 'give', T('{next} 드리기: {home}', 'À remettre à {next} : {home}', 'Give it to {next}: {home}', { ko: '{next}께 전해 드리기: {home}' }), { next: k.name(s.r.next), home: k.address(s.p.home) }, { who: s.r.next, place: s.p.home }); return k.reply(s.r.by, T('감사합니다! 문자 남겨 놓을게요.', 'Merci ! Je laisse un avis dans la boîte.', 'Thank you! I’ll leave a note.'), {}, [{ act: 'thank' }, { act: 'farewell' }]); }
      if (y === 'no') { k.finish(s, false, 'no'); return k.reply(s.r.by, T('네, 알겠습니다. 수고하세요.', 'Pas de souci. Bonne journée !', 'No problem. Have a good day.'), {}, [{ act: 'farewell' }]); } }
    const i = k.mine(x => x.id === s.i.parcel); if (h.who.id === s.r.next && i && (h.act.act === 'give' || k.about(h.act, 'item.parcel') || (h.act.act === 'yes' && !!s.d.came))) { k.sim.act(PLAYER, { do: 'give', item: i.id, to: s.r.next }); return k.quiet; } return null;
  },
  wants: (s, _k, who, i) => who === s.r.next && i.id === s.i.parcel,
  given(s, k, who) {
    if (who !== s.r.next) return; const late = k.now - s.at > 2.5 * DAY; k.speak(who, late ? T('아, 한참 기다렸어요. 아무튼 고맙습니다.', 'Ah, je l’attendais. Enfin, merci.', 'Ah, I’d been waiting for it. Anyway, thank you.') : T('아, 맡아 주셨군요! 고맙습니다. 이거 좀 드세요.', 'Ah, c’est vous qui l’avez gardé ! Merci. Tenez, c’est pour vous.', 'Ah, you kept it for me! Thank you. Here, have some of this.', { fr: 'Ah, il était chez vous ! Merci. Tenez, c’est pour vous.' }), {}, [{ act: 'thank' }]);
    if (!late) { const g = ['tangerine', 'miel', 'apple'].find(t => k.sim.itemTypes.has(t)); if (g) k.sim.make(g, g === 'tangerine' ? 4 : 1, PLAYER, { in: 'person', id: PLAYER }); } k.deed(who, 'parcel', 'act.keep_safe', late ? 0.2 : 0.7, { like: late ? 0.05 : 0.25, trust: late ? 0.05 : 0.35 }); k.finish(s, true, 'given', T('{next}께 전해 드렸다', 'Remis à {next}', 'Handed to {next}'), { next: k.name(who) });
  },
  ideas: (s, k, who) => (who === s.r.by && s.stage === 'asked' ? [idea('네, 제가 맡을게요.', 'Oui, je peux le garder.', 'Yes, I can keep it.', { act: 'yes' }), idea('죄송해요, 안 돼요.', 'Non, pardon, je ne peux pas.', 'Sorry, I can’t.', { act: 'no' })] : who === s.r.next && k.mine(x => x.id === s.i.parcel) ? [idea('택배 여기 있어요.', 'Voici votre colis.', 'Here is your parcel.', { act: 'give', what: thing('item.parcel') })] : []),
};
export { YES, NO, THANKS, idea, says, me, you, thing };
