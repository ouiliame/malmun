import { dateOf, dist, meaning, PLAYER, type LocalText, type PersonId, type PlaceId } from '../../../core';
import { DAY, HOUR, MINUTE, T, type Kit } from '../kit';
import type { Kind } from '../types';

// ---------- Something reported to the police ----------
/** Opened when an officer has written it down. A day or two later they ring: found, or not. */
// NATIVE: the police desk and the fish auction, ko and fr.
export const report: Kind = {
  id: 'report', rest: 0,
  minute(s, k) {
    if (s.stage === 'open' && s.due && k.now >= s.due && k.hours > 9 && k.hours < 19 && !k.sim.skipping) { if (k.rng.chance(0.4)) { k.stage(s, 'found'); k.step(s, 'fetch', T('경찰서에 가서 확인하기: {at}', 'Aller voir au commissariat : {at}', 'Go and look at the police station: {at}'), { at: k.placeName(s.p.police) }, { place: s.p.police }); k.notice(T('경찰서에서 전화가 왔다. 비슷한 물건이 들어왔다고 한다.', 'Le commissariat a appelé : on leur a rapporté quelque chose.', 'The police rang: something like it has been handed in.'), {}, 'good'); } else { k.finish(s, false, 'nothing', T('경찰서에서 연락이 왔다. 아직 못 찾았다고 한다', 'Le commissariat a appelé. Rien pour l’instant', 'The police rang. Nothing yet')); k.notice(T('경찰서에서 전화가 왔다. 아직 못 찾았다고 한다.', 'Le commissariat a appelé : rien pour l’instant.', 'The police rang: nothing yet.')); } }
    if (s.stage === 'found' && k.since(s) > 5 * DAY) k.finish(s, false, 'late');
  },
  hear(s, k, h) {
    if (s.stage !== 'found' || h.who.place !== s.p.police || h.act.act === 'greet') return null; const y = h.act.act === 'yes' || h.act.act === 'accept' || h.act.act === 'thank';
    if (!s.d.shown) { s.d.shown = true; return k.reply(h.who.id, T('아, 오셨네요. 이거 혹시 본인 거 맞으세요?', 'Ah, vous voilà. C’est bien à vous, ça ?', 'Ah, there you are. Is this yours?'), {}, [{ act: 'ask', prop: { pred: 'act.own', who: { ref: 'you' } } }]); }
    if (y) { k.finish(s, true, 'back', T('잃어버린 것을 찾았다', 'L’objet perdu est retrouvé', 'What was lost is found')); k.body(PLAYER, { mood: 0.12 }, 'event.found'); return k.reply(h.who.id, T('다행이네요. 여기 서명해 주시면 돼요.', 'Tant mieux ! Une petite signature ici, et c’est à vous.', 'Good. Just sign here and it’s yours.'), {}, [{ act: 'congratulate' }]); }
    if (h.act.act === 'no' || h.act.act === 'decline') { k.finish(s, false, 'other', T('내 물건이 아니었다', 'Ce n’était pas le bon', 'It wasn’t the right one')); k.sim.service('mind').sway(h.who.id, PLAYER, { trust: 0.1 }, 'act.tell'); return k.reply(h.who.id, T('아, 아니군요. 그럼 더 찾아보겠습니다.', 'Ah, non ? On continue de chercher, alors.', 'Oh, it isn’t? We’ll keep looking, then.'), {}, [{ act: 'yes' }]); } return null;
  },
};
export function filed(k: Kit, officer: PersonId): void { const at = k.sim.person(officer).place; if (!at || k.sits.some(s => s.kind === 'report' && s.state === 'open')) return; const s = k.begin('report', T('경찰 신고', 'La déclaration', 'The police report'), {}, { stage: 'open', p: { police: at }, due: k.now + k.rng.range(0.8, 2) * DAY, shown: true }); k.step(s, 'wait', T('연락 기다리기', 'Attendre un appel', 'Wait for a call')); }

// ---------- The auction before dawn ----------
const FISH = [['고등어', 'maquereau', 'mackerel', 'mackerel', 'poisson'], ['오징어', 'encornet', 'squid', 'squid', 'poisson'], ['갈치', 'bar', 'hairtail', 'mackerel', 'poisson'], ['광어', 'dorade', 'flatfish', 'mackerel', 'poisson']] as const;
interface Lot { fish: number; price: number; by: PersonId | null; calls: number; at: number }
/** One crate after another: the caller names a price, hands go up, and the last one takes it. The numbers are real, and so is a bid of yours. */
export class Auction {
  private lot: Lot | null = null; private next = 0; private greeted = -1;
  get state(): [Lot | null, number, number] { return [this.lot, this.next, this.greeted]; }
  set state(v: [Lot | null, number, number]) { [this.lot, this.next, this.greeted] = v; }
  constructor(readonly k: Kit) {}
  private get on(): PlaceId | null { const { sim } = this.k; let a: [number, number, PlaceId] | null = null; try { a = sim.service('town').auction(); } catch { return null; } const h = dateOf(sim.now).hours; return a && h >= a[0] && h < a[1] ? a[2] : null; }
  private caller(at: PlaceId): PersonId | null { const l = this.k.sim.service('work').onDuty(at); return l.find(x => this.k.sim.person(x).job?.role === 'job.foreman') ?? l.filter(x => x !== PLAYER).sort()[0] ?? null; }
  private say(who: PersonId, t: LocalText): void { const m = meaning({ act: 'tell', prop: { pred: 'act.sell', who: { ref: 'us' } } }); m.aloud = t; const u = this.k.sim.service('talk').say(who, '', { to: [], meaning: m }); void u; }
  /** Twice a second while the player is in the hall. City time runs ten to one, so a call every eight seconds is a call every eighty. */
  tick(): void {
    const { k } = this, { sim } = k, at = this.on; if (!at || sim.player.place !== at || sim.skipping || sim.service('talk').current(PLAYER)) { this.lot = null; return; } if (sim.now < this.next) return; const c = this.caller(at); if (!c) return; const money = (n: number) => ({ text: sim.lang.money(n), en: k.ko ? `₩${n.toLocaleString('en-US')}` : `€${(n / 100).toFixed(0)}` }), step = k.won(2000, 200), day = Math.floor(sim.now / DAY), T2 = (ko: string, fr: string, en: string): LocalText => ({ text: k.ko ? ko : fr, en });
    if (this.greeted !== day) { this.greeted = day; k.notice(T('경매가 한창이다. 값을 부르면 살 수 있다: “이만 원!”', 'La criée bat son plein. Annoncez un prix pour acheter : « Vingt euros ! »', 'The auction is under way. Call out a price to buy: “{n}!”', { en: k.ko ? 'The auction is under way. Call out a price to buy: “이만 원!”' : 'The auction is under way. Call out a price to buy: « Vingt euros ! »' })); }
    if (!this.lot) { const fish = k.rng.int(0, FISH.length - 1), price = k.won(k.rng.int(7, 12) * 2000, k.rng.int(6, 11) * 200); this.lot = { fish, price, by: null, calls: 0, at: sim.now }; const f = FISH[fish], m = money(price); this.say(c, T2(`자, ${f[0]} 한 상자! ${m.text}부터!`, `Allez, une caisse de ${f[1]} ! On part à ${m.text} !`, `Right, a crate of ${f[2]}! Starting at ${m.en}!`)); this.next = sim.now + 70; return; }
    const l = this.lot, f = FISH[l.fish], buyers = [...sim.people.values()].filter(p => p.place === at && p.id !== PLAYER && p.id !== c && p.job?.place !== at && k.adult(p)).map(p => p.id);
    // Others go on bidding while it is worth it to them.
    if (buyers.length && l.calls < 5 && k.rng.chance(0.75 - l.calls * 0.14)) { const b = k.rng.pick(buyers.filter(x => x !== l.by).length ? buyers.filter(x => x !== l.by) : buyers); l.price += step; l.by = b; l.calls++; const m = money(l.price); sim.act(b, { do: 'gesture', what: 'raise_hand' }); this.say(b, T2(`${m.text}!`, `${m.text} !`, `${m.en}!`)); this.next = sim.now + 45; return; }
    const m = money(l.price); if (l.by === PLAYER) this.sold(at, c); else { this.say(c, l.by ? T2(`${m.text}! 더 없어요? 네, 나갔습니다!`, `${m.text} ! Plus personne ? Adjugé !`, `${m.en}! Anyone else? Sold!`) : T2('없어요? 그럼 다음!', 'Personne ? Au suivant !', 'Nobody? Next, then!')); if (l.by) sim.pay(l.by, at, Math.min(l.price, sim.person(l.by).money), 'act.buy'); } void f; this.lot = null; this.next = sim.now + 90;
  }
  /** A price called out by the player. True when it was a bid. */
  bid(money: number): boolean { const { k } = this, { sim } = k, l = this.lot; if (!l || !this.on || sim.player.place !== this.on) return false; const step = k.won(1000, 100); if (money <= l.price && l.by !== null || money < l.price) return false; if (sim.player.money < money) { k.notice(T('그만한 돈이 없다.', 'Pas assez d’argent.', 'You don’t have that much.'), {}, 'bad'); return true; } l.price = Math.round(money / step) * step; l.by = PLAYER; l.calls += 2; this.next = sim.now + 60; return true; }
  private sold(at: PlaceId, c: PersonId): void { const { k } = this, { sim } = k, l = this.lot!, f = FISH[l.fish], type = [k.ko ? f[3] : f[4], 'mackerel', 'poisson'].find(t => sim.itemTypes.has(t)), m = sim.lang.money(l.price); if (!sim.pay(PLAYER, at, l.price, 'act.buy')) return; if (type) sim.make(type, 8, PLAYER, { in: 'person', id: PLAYER }); this.say(c, k.ko ? { text: `${m}! 네, 저기 새로 오신 분, 낙찰!`, en: 'Sold, to the newcomer over there!' } : { text: `${m} ! Adjugé à la nouvelle tête, là-bas !`, en: 'Sold, to the new face over there!' }); for (const p of k.near(sim.player.pose, 12)) sim.service('mind').sway(p.id, PLAYER, { known: 0.05, respect: 0.05 }, 'act.buy'); k.body(PLAYER, { mood: 0.08 }, 'act.buy'); k.notice(T('생선 한 상자를 샀다. 식당이나 시장에서 다시 팔 수 있다.', 'Une caisse de poisson. Un étal vous la rachètera peut-être.', 'A crate of fish is yours. A market stall may buy some back.'), {}, 'good'); }
}
export { dist, HOUR, MINUTE };
