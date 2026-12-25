import { dateOf, dist, PLAYER, type Item, type PersonId, type PlaceId } from '../../../core';
import { josa } from '../../../lang/ko/hangul';
import { agreed } from '../../../people/mind/meeting';
import { DAY, HOUR, MINUTE, T, type Kit } from '../kit';
import type { Kind, Sit } from '../types';
import { idea, me, says, thing, you } from './street';

/** The week after the lease: a neighbour to greet, something in the cupboard, work, a first evening at somebody's table, a first wage.
 *  Nothing here waits or insists. Each line is crossed off by living, in whatever order it happens. */
const same = (k: Kit, id: PersonId): boolean => { const a = k.home(id), b = k.home(PLAYER); return !!a && !!b && a !== b && k.sim.place(a).building === k.sim.place(b).building; };
/** Somebody close by who is likely to open the door: in the same house first, then along the street. */
function neighbour(k: Kit): PersonId | null {
  const mine = k.home(PLAYER); if (!mine) return null; const at = k.at(mine); return k.folk(p => k.adult(p) && !!k.home(p.id) && k.home(p.id) !== mine && dist(k.at(k.home(p.id)!), at) < 70).map(p => ({ id: p.id, d: dist(k.at(k.home(p.id)!), at) + (same(k, p.id) ? -60 : 0) - p.temper.warm * 18 })).sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1))[0]?.id ?? null;
}
const larder = (k: Kit): number => { const h = k.home(PLAYER); return [...k.sim.items.values()].filter(i => ((i.at.in === 'person' && i.at.id === PLAYER) || (i.at.in === 'place' && i.at.id === h && i.owner === PLAYER)) && k.edible(i)).reduce((a, i) => a + i.qty, 0); };
// NATIVE: the first week among neighbours, ko and fr.
export const settling: Kind = {
  id: 'settling', rest: 1e6,
  find(k) {
    const home = k.home(PLAYER); if (!home || k.sits.some(s => s.kind === 'settling')) return false; const who = neighbour(k), s = k.begin('settling', T('첫 주', 'La première semaine', 'First week'), {}, { stage: 'week', r: {}, d: { who: who ?? '', from: k.now }, due: k.now + 7 * DAY, shown: true });
    if (who) k.step(s, 'hello', T('이웃에게 인사하기: {at}', 'Saluer les voisins : {at}', 'Say hello to a neighbour: {at}'), { at: k.address(k.home(who)!) }, { place: k.home(who)! });
    const shop = k.places(['grocer', 'market', 'convenience'], k.at(home))[0]; k.step(s, 'food', T('집에 먹을 것 채워 두기', 'Remplir le placard', 'Put something in the cupboard'), {}, shop ? { place: shop.id } : {});
    if (!k.me.job) { const o = [...k.sim.service('work').openings()].sort((a, b) => a.needs.lang - b.needs.lang)[0]; k.step(s, 'work', o ? T('일자리 구하기. {at}에 구인 광고가 붙어 있다', 'Trouver du travail. Il y a une annonce ici : {at}', 'Find work. There’s a card in the window at {at}') : T('일자리 구하기', 'Trouver du travail', 'Find work'), o ? { at: k.placeName(o.place) } : {}, o ? { place: o.place } : {}); }
    k.step(s, 'table', T('누군가와 같이 밥 먹기', 'Partager un repas avec quelqu’un', 'Share a meal with somebody')); return true;
  },
  holds: s => (s.stage === 'come' || s.stage === 'asked' ? [s.r.host] : []),
  minute(s, k) {
    if (k.me.job) { if (k.tick(s, 'work') || !s.d.job) { s.d.job = true; k.step(s, 'pay', T('첫 월급 받기', 'Toucher une première paie', 'Earn a first wage'), {}, { place: k.me.job.place }); } }
    if (!s.steps.find(x => x.key === 'food')?.done && larder(k) >= 3) k.tick(s, 'food');
    if (s.d.met) k.tick(s, 'hello');
    if (s.steps.every(x => x.done) || k.now > (s.due ?? 0)) return k.finish(s, true, 'settled', T('첫 주를 보냈다. 이제 이 동네에 산다', 'Une semaine déjà. On habite ici, maintenant', 'The first week is over. You live here now'));
    // On the second evening at the earliest somebody who has met you asks you to supper.
    if (s.stage === 'week' && !s.d.asked && k.now - s.at > 0.8 * DAY && k.hours > 10 && k.hours < 20 && !k.me.place && !k.sim.service('talk').current(PLAYER) && !k.sim.service('home').plans(PLAYER).length) {
      const who = k.near(k.me.pose, 110, p => k.adult(p) && !!k.home(p.id) && k.view(p.id).like > -0.02 && (same(k, p.id) || k.known(p.id) > 0.12) && p.temper.warm > -0.4 && !k.sim.service('home').related(p.id))[0]; if (who) { s.r.host = who.id; k.stage(s, 'come'); }
    }
  },
  tick(s, k) {
    const host = s.r.host; if (s.stage === 'come') {
      if (k.since(s) > 30 * MINUTE || k.me.place) { k.stage(s, 'week'); delete s.r.host; return; }
      const at = evening(k), mine = same(k, host); if (k.approach(host) && k.speak(host, mine ? T('안녕하세요, 새로 이사 오신 분 맞죠? {day} 저녁에 저희 집에서 같이 식사하실래요?', 'Bonjour ! C’est vous, l’appartement d’à côté ? Venez dîner chez nous, {day}. Ça vous dit ?', 'Hello, you’re the one who’s just moved in, aren’t you? Would you come to supper at ours {day}?') : T('안녕하세요! {day} 저녁에 저희 집에서 밥 먹는데, 오실래요?', 'Bonjour ! On dîne à la maison, {day}. Vous venez ?', 'Hello! We’re having supper at home {day}. Will you come?'), { day: day(k, at) }, [{ act: 'invite', prop: { pred: 'act.eat', who: { ref: 'us' }, when: { at } } }])) { s.d.asked = true; s.d.at = at; k.stage(s, 'asked'); }
    } else if (s.stage === 'asked' && k.since(s) > 8 * MINUTE && !k.sim.service('talk').current(PLAYER)) { k.stage(s, 'week'); delete s.r.host; }
  },
  hear(s, k, h) {
    const who = h.who.id, a = h.act; if (s.stage === 'asked' && who === s.r.host) {
      const y = says(a, k), back = () => { k.stage(s, 'week'); delete s.r.host; }; if (y === 'yes') { const at = s.d.at as number, home = k.home(who)!; k.sim.service('home').arrange(who, { pred: 'act.eat', place: home, at }); const l = agreed(k.sim, { at, place: home }, false), ad = k.address(home), d = day(k, at); void l; back(); return k.reply(who, T('잘됐네요! {day} 저녁 여섯 시 반이에요. 저희 집은 {at|이에요/예요}.', 'Parfait ! {day}, à sept heures et demie. C’est au {at}.', 'Wonderful! {day}, half past {h}. We’re at {at}.', { fr: `Parfait ! Alors ${d.fr}, à sept heures et demie. C’est au {at}.`, en: `Wonderful! ${d.en[0].toUpperCase()}${d.en.slice(1)} at half past ${k.ko ? 'six' : 'seven'}. We’re at {at}.` }), { day: d, at: ad }, [{ act: 'accept' }]); }
      if (y === 'no' || a.act === 'apologize') { back(); return k.reply(who, T('아, 그러세요? 그럼 다음에 꼭 오세요.', 'Ah, dommage. Une autre fois, alors !', 'Oh, I see. Another time, then!'), {}, [{ act: 'farewell' }]); } return null;
    }
    // The first good-day to somebody in the house.
    if ((a.act === 'greet' || a.act === 'introduce') && !s.d.met && (who === s.d.who || same(k, who)) && k.adult(h.who)) {
      s.d.met = true; k.tick(s, 'hello'); k.sim.service('mind').sway(who, PLAYER, { known: 0.16, like: 0.08 }, 'act.greet'); const g = (k.ko ? ['kimchi', 'tangerine', 'fruit_box', 'apple'] : ['confiture', 'miel', 'pomme', 'apple']).find(t => k.sim.itemTypes.has(t)), p = h.who;
      if (g) k.sim.make(g, g === 'pomme' ? 3 : 1, PLAYER, { in: 'person', id: PLAYER }); const what = g ? k.sim.itemTypes.get(g)!.name : null; k.body(PLAYER, { mood: 0.06, company: 0.1 }, 'act.greet');
      return k.reply(who, T('아, 새로 이사 오셨구나! 반가워요. 저는 {name|이에요/예요}.', 'Ah, vous venez d’emménager ! Enchanté. Moi, c’est {name}.', 'Oh, you’ve just moved in! Nice to meet you. I’m {name}.', { ko: `아, 새로 이사 오셨구나! 반가워요. 저는 {name|이에요/예요}.${what ? ` 이거 좀 드세요. ${josa(what.text, '이에요')}.` : ''}`, fr: `Ah, vous venez d’emménager ! Enchanté${p.sex === 'f' ? 'e' : ''}. Moi, c’est {name}.${what ? ` Tenez, pour vous souhaiter la bienvenue : ${what.text}.` : ''}`, en: `Oh, you’ve just moved in! Nice to meet you. I’m {name}.${what ? ` Here, have some of this: ${what.en}.` : ''}` }), { name: { ko: `${p.name.family}${p.name.given}`, fr: p.name.given, en: p.name.given && !k.ko ? p.name.given : p.name.latin } }, [{ act: 'greet' }, { act: 'introduce', who: me, name: k.ko ? `${p.name.family}${p.name.given}` : p.name.given }, ...(what ? [{ act: 'give' as const, what: thing(k.sim.itemTypes.get(g!)!.concept) }] : [])]);
    } return null;
  },
  ideas(s, k, who) { if (s.stage === 'asked' && who === s.r.host) return [idea('네, 좋아요. 감사합니다.', 'Avec plaisir, merci !', 'Yes, gladly. Thank you.', { act: 'yes' }, { act: 'thank' }), idea('죄송해요, 그날은 안 돼요.', 'Désolé, ce soir-là je ne peux pas.', 'Sorry, I can’t that evening.', { act: 'decline' })].map(i => ({ ...i, fr: k.me.sex === 'f' ? i.fr.replace('Désolé', 'Désolée') : i.fr })); if (!s.d.met && (who === s.d.who || same(k, who))) return [idea('안녕하세요. 새로 이사 왔어요.', 'Bonjour. Je viens d’emménager.', 'Hello. I’ve just moved in.', { act: 'greet' }, { act: 'tell', prop: { pred: 'act.move_in', who: me } })]; void you; return []; },
};
/** Tomorrow at supper time, or the day after when there is something else on. */
const evening = (k: Kit): number => { let t = (Math.floor(k.now / DAY) + 1) * DAY + (k.ko ? 18.5 : 19.5) * HOUR; for (let i = 0; i < 4 && k.sim.service('home').clash(t); i++) t += DAY; return t; };
const day = (k: Kit, t: number) => { const n = Math.floor(t / DAY) - Math.floor(k.now / DAY), w = dateOf(t).weekday, fr = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'][w], en = ['on Monday', 'on Tuesday', 'on Wednesday', 'on Thursday', 'on Friday', 'on Saturday', 'on Sunday'][w]; return n === 1 ? { ko: '내일', fr: 'demain soir', en: 'tomorrow' } : { ko: `${'월화수목금토일'[w]}요일`, fr: `${fr} soir`, en }; };
/** A shared table ticks the line; a wage ticks the other. Called from the module, which hears these events. */
export function happened(k: Kit, what: 'table' | 'pay' | 'bought'): void { for (const s of k.sits) if (s.kind === 'settling' && s.state === 'open') { if (what === 'bought') { if (larder(k) >= 2) k.tick(s, 'food'); } else k.tick(s, what); } }
export type { Item, PlaceId, Sit };
