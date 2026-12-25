import { defineModule, dist, PLAYER, meaning, type Act, type ActKind, type Errand, type Heard, type Json, type LocalText, type Meaning, type Offer, type PersonId, type Response, type Token, type Vec3 } from '../../core';
import { DAY, Kit, T, tame } from './kit';
import { crying } from './kinds/child';
import { arrival, arrive, bags, change, guide, miscount, parcel, wallet } from './kinds/street';
import { birthday, harvest, sick, strike, striking } from './kinds/neighbours';
import { bell, boiler, caught, fine, landlord, papers, prank, pranks } from './kinds/town';
import { Auction, filed, report } from './kinds/desk';
import { happened, settling } from './kinds/settling';
import { short } from './short';
import { things } from './things';
import type { Idea, Kind, Sit, Word } from './types';

const KINDS: Kind[] = [arrival, guide, crying, bags, wallet, change, parcel, sick, birthday, harvest, strike, landlord, boiler, papers, fine, bell, settling, report];
const DATED = new Set(['settling', 'landlord', 'papers', 'harvest', 'birthday', 'boiler', 'strike']);
const ACTS: ActKind[] = ['greet', 'farewell', 'call', 'introduce', 'thank', 'apologize', 'forgive', 'yes', 'no', 'dont_know', 'repair', 'order', 'ask_price', 'haggle', 'pay', 'return_goods', 'tell', 'ask', 'request', 'offer', 'give', 'invite', 'promise', 'forbid', 'accept', 'decline', 'rent', 'report', 'help_me', 'compliment', 'complain', 'insult', 'tease', 'joke', 'comfort', 'congratulate', 'condole', 'wish', 'flirt', 'love'];
/** How many things may be happening around the player at once, whatever the city has in store. */
const AT_ONCE = 3;

/** Errands and situations: what goes wrong or right between people, and what is said about it afterwards.
 *  Each hour the city is searched for a cause (a child in tears, an old man with a bag, a neighbour out when the post comes); what begins runs by itself and ends by itself.
 *  The player may help, refuse, lie or walk past. People remember which. */
export default defineModule({ id: 'errands', setup(reg) {
  const { sim } = reg; let kit!: Kit, sale: Auction | null = null, extra: Errand[] = [], last: Record<string, number> = {}, n = 0; const by = new Map(KINDS.map(k => [k.id, k]));
  const k = () => (kit ??= new Kit(sim)), live = () => k().sits.filter(s => s.state === 'offered' || s.state === 'open');
  const holds = () => { const h = k().held; h.clear(); for (const s of live()) for (const id of by.get(s.kind)?.holds?.(s) ?? []) if (id) h.add(id); };
  things(reg);

  const asErrand = (s: Sit): Errand => ({ id: s.id, title: s.title, from: s.r.child ?? s.r.who ?? s.r.old ?? s.r.owner ?? s.r.by ?? s.r.host ?? null, steps: s.steps.map(x => ({ text: x.text, done: x.done, ...(x.place ? { place: x.place } : {}) })), ...(s.due ? { due: s.due } : {}), state: s.state });
  const ideas = (who: Sit['r'][string]): Idea[] => live().flatMap(s => by.get(s.kind)?.ideas?.(s, k(), who) ?? []).slice(0, 5);
  reg.service('errands', {
    list: () => [...k().sits.filter(s => s.shown).map(asErrand), ...extra], add: e => void extra.push(e),
    focus: () => { const s = focus(); return s ? asErrand(s) : extra.find(e => e.state === 'open') ?? null; },
    ideas, calls: () => live().filter(s => ['cry', 'come', 'asked', 'slow', 'search'].includes(s.stage) && s.kind !== 'bell').map(s => (s.kind === 'crying' ? s.r.child : by.get(s.kind)?.holds?.(s)[0])).filter((p): p is PersonId => !!p), target: () => { const f = focus(), x = f?.steps.find(y => !y.done && (y.place || y.who || y.spot)); if (!x) return null; const p = x.who && k().p(x.who); if (p && (!x.place || (p.place === null && k().gap(p.id) < 60))) return { ...p.pose }; return x.spot ?? (x.place ? k().at(x.place) : null); },
    holds: who => k().held.has(who), strike: () => striking(k().sits, sim.now), pranks: () => pranks(k()), pin: id => void (k().pinned = id), short: () => short(sim), all: () => k().sits,
  });
  const focus = (): Sit | undefined => { const open = k().sits.filter(s => s.shown && s.state === 'open'); return open.find(x => x.id === k().pinned) ?? [...open].sort((a, b) => weight(b) - weight(a))[0]; };
  /** What presses most: a person waiting now, then a date coming close, then the rest by age. */
  const weight = (s: Sit) => (s.stage === 'walk' || s.stage === 'lead' ? 5 : 0) + (s.kind === 'crying' ? 4 : 0) + (s.due ? Math.max(0, 3 - (s.due - sim.now) / DAY) : 0) + (s.kind === 'arrival' ? 0.5 : 1);

  /** Lines that fit what is going on go to the front of the conversation's own suggestions. */
  const suggest = () => {
    type Said = { id: string; en: string; text: string; tokens: Token[]; meaning: Meaning }; let d: { ideas(limit?: number): Said[] }; try { d = sim.service('dialogue' as never) as never; } catch { return; }
    const own = d.ideas.bind(d); d.ideas = (limit = 6) => { const who = sim.service('talk').current(PLAYER)?.people.find(p => p !== PLAYER), said = new Set(sim.service('talk').current(PLAYER)?.lines.filter(l => l.by === PLAYER).map(l => l.text)); const mine = who ? ideas(who).map((i, n): Said => { const t = c1().txt(i); return { id: `errand${n}`, en: t.en, text: t.text, tokens: sim.lang.tokens(t.text), meaning: meaning(i.acts, { level: i.casual ? 'casual' : 'polite', courtesy: 0.5, warmth: 0.4 }) }; }).filter(i => !said.has(i.text)) : []; return [...mine, ...own(limit).filter(o => !mine.some(m => m.text === o.text))].slice(0, limit); };
  }, c1 = k;
  reg.system({ id: 'errands', order: 800,
    init() { kit = new Kit(sim); if (sim.child) return; arrive(kit); suggest(); },
    step() {
      if (sim.child || ++n % 10) return; const c = k(); holds(); (sale ??= new Auction(c)).tick();
      for (const s of live()) by.get(s.kind)?.tick?.(s, c);
      // Word has gone round: someone who heard about you says so when you pass.
      if (n % 40 === 0 && !sim.skipping && !sim.service('talk').current(PLAYER)) for (const w of c.words) if (w.told && !w.done && w.to !== w.name && c.p(w.to) && c.gap(w.to) < 5 && !c.busy(w.to)) { w.done = true; c.bark(w.to, ...echo(w, c)); break; }
    },
    minute() { if (sim.child) return; const c = k(); holds(); for (const s of live()) by.get(s.kind)?.minute?.(s, c); c.minute(); },
    hour(now) {
      if (sim.child) return; const c = k(); holds(); const busy = live().filter(s => s.kind !== 'arrival' && s.kind !== 'change' && s.kind !== 'papers' && s.kind !== 'settling' && s.kind !== 'report' && s.stage !== 'yes' && s.stage !== 'post' && !s.d.slow).length; 
      // What has a date happens on it; the rest waits its turn.
      for (const kind of c.rng.shuffle([...KINDS]).sort((a, b) => Number(DATED.has(b.id)) - Number(DATED.has(a.id)))) if (kind.find && (DATED.has(kind.id) || (busy < AT_ONCE && !(sim.skipping && busy))) && now - (last[kind.id] ?? -1e9) > kind.rest * DAY && kind.find(c)) { last[kind.id] = now; holds(); break; }
    },
    save: () => ({ sits: k().sits, words: k().words, ids: k().ids, rng: k().rng.state, pinned: k().pinned, trail: k().trail, sale: sale?.state ?? null, extra, last, n }) as unknown as Json,
    load(d) { const s = d as unknown as { sits: Sit[]; words: Word[]; ids: number; rng: number[]; pinned: string | null; extra: Errand[]; last: Record<string, number>; n: number; trail?: Kit['trail']; sale?: Auction['state'] | null }, c = (kit = new Kit(sim)); c.sits = s.sits; c.words = s.words; c.ids = s.ids; c.rng.state = s.rng; c.pinned = s.pinned; if (s.trail) c.trail = s.trail; sale = new Auction(c); if (s.sale) sale.state = s.sale; extra = s.extra; last = s.last; n = s.n; holds(); },
  });

  for (const a of ACTS) reg.reaction(a, 60, h => {
    if (h.from.id !== PLAYER) return null;
    const heard = { ...h, act: tame(h.act as Act) } as unknown as Heard<ActKind>;
    for (const s of live()) { const r = by.get(s.kind)?.hear?.(s, k(), heard); if (r) return r as Response; }
    // "Here you are": hand over whatever this person is waiting for.
    if ((h.act as Act).act === 'give') for (const s of live()) { const i = sim.carried(PLAYER).find(x => by.get(s.kind)?.wants?.(s, k(), h.who.id, x)); if (i && sim.act(PLAYER, { do: 'give', item: i.id, to: h.who.id }).ok) return k().quiet; }
    return null;
  });
  // The English is written with the line and goes with it, so that nobody ever sees a stand-in.
  reg.action('say', (p, a, next) => { const en = p.id === PLAYER || !a.text ? undefined : k().english.get(a.text); if (en === undefined) return next(); sim.service('talk').say(p.id, a.text, { to: a.to, meaning: a.meaning }).en = en; return { ok: true }; });
  // Something that nobody ever came across may happen again soon, where it can be seen.
  reg.on('errand.closed', e => { const s = k().sits.find(x => x.id === e.id), kind = by.get(e.kind); if (s && kind && !s.shown && !e.good && kind.rest > 0.5 && kind.rest < 1000) last[kind.id] = sim.now - Math.max(0, kind.rest - 0.2) * DAY; });
  reg.on('mind.case', e => filed(k(), e.officer)); reg.on('job.shift', e => { if (e.who === PLAYER && e.paid > 0) happened(k(), 'pay'); }); reg.on('trade.sold', e => { if (e.to === PLAYER) happened(k(), 'bought'); });
  reg.on('family.plan', e => { if (e.state === 'kept') happened(k(), 'table'); }); reg.on('home.rented', d => { if (sim.tick && sim.households.get(d.household)?.members.includes(PLAYER) && !k().sits.some(s => s.kind === 'settling')) settling.find!(k()); });
  // A figure called out in the market hall while a crate is up is a bid.
  reg.on('talk.said', ({ line }) => { if (line.by !== PLAYER || !sale) return; for (const a of line.meaning.acts) { const m = a.act === 'pay' || a.act === 'rent' ? a.money : a.act === 'haggle' ? a.offer : a.act === 'tell' ? a.prop.money : undefined; if (m && sale.bid(m)) return; } });
  // People in the middle of something do not wander off to work.
  reg.action('go', (p, _a, next) => (k().held.has(p.id) && !k().moving ? { ok: false, why: 'busy' } : next()));

  reg.on('talk.said', ({ line }) => {
    const en = k().english.get(line.text); if (en && line.by !== PLAYER) line.en = en;
    if (line.by === PLAYER && line.meaning.acts.some(a => a.act === 'greet')) for (const s of live()) if (s.kind === 'arrival') k().tick(s, 'hello');
  });
  reg.on('item.moved', ({ item, by: who }) => { const i = sim.items.get(item); if (who !== PLAYER || !i || i.at.in !== 'person' || i.at.id === PLAYER) return; const to = i.at.id; for (const s of live()) if (by.get(s.kind)?.wants?.(s, k(), to, i)) { by.get(s.kind)!.given?.(s, k(), to, i); break; } });
  reg.on('money.moved', m => { if (m.from === PLAYER && m.to?.startsWith('pl:') && !/return|fine|rent/.test(m.why)) miscount(k(), m.to as `pl:${string}`, m.money); });

  reg.offers(me => {
    const c = k(), out: Offer[] = [], talk = sim.service('talk').current(PLAYER), say = (id: string, label: LocalText, action: Offer['action'], at: Vec3, rank: number) => void out.push({ id, label, action, at, rank });
    for (const s of live()) for (const o of by.get(s.kind)?.offers?.(s, c, me) ?? []) say(`${s.id}/${o.key}`, c.txt(o.label), { do: 'gesture', what: `errand:${s.id}/${o.key}` }, o.at, o.rank ?? 6);
    // Lost things lying in the street, and hands that wait for them.
    for (const s of live()) for (const id of Object.values(s.i)) { const i = sim.items.get(id); if (i?.at.in === 'world' && dist(i.at.pose, me.pose) < 2.2) say(`take/${id}`, c.txt(T('{what} 줍기', 'Ramasser : {what}', 'Pick up the {what}'), { what: what(id) }), { do: 'take', item: id }, i.at.pose, 8); }
    if (!talk || talk.people.length) { const bag = sim.carried(PLAYER); for (const s of live()) { const kind = by.get(s.kind); if (!kind?.wants) continue; for (const p of c.near2(me.pose, 3)) { /* Not through a wall, and not into the hands of somebody asleep. */ if (p.place !== me.place || p.doing.act === 'sleep') continue; const i = bag.find(x => kind.wants!(s, c, p.id, x)); if (i) { say(`give/${s.id}/${p.id}`, c.txt(T('{what} 건네기', 'Donner : {what}', 'Hand over the {what}'), { what: what(i.id) }), { do: 'give', item: i.id, to: p.id }, p.pose, 9); break; } } } }
    return out;
  });
  const what = (id: `i:${string}`) => { const t = sim.itemTypes.get(sim.items.get(id)!.type)!.name; return { ko: t.text, fr: t.text, en: t.en }; };
  reg.action('gesture', (p, a, next) => {
    if (p.id !== PLAYER || !a.what.startsWith('errand:')) return next(); const [id, key] = a.what.slice(7).split('/'), s = live().find(x => x.id === id); if (!s) return { ok: false, why: 'over' }; by.get(s.kind)?.did?.(s, k(), key); return { ok: true };
  });
  reg.action('mischief', (p, a, next) => (p.id === PLAYER && /^(sing|ring|dance|shout)$/.test(a.what) ? (prank(k(), a.what) ? { ok: true } : { ok: false, why: 'not_here' }) : next()));
  reg.action('ride', (_p, _a, next) => (striking(k().sits, sim.now) ? { ok: false, why: 'strike', note: k().txt(T('오늘은 파업이라 열차가 없습니다.', 'Grève : aucun métro aujourd’hui.', 'Strike: no trains today.')) } : next()));
  // The bell of somebody you have business with.
  reg.offers(() => {
    const c = k(), out: Offer[] = []; if (c.me.place || sim.service('talk').current(PLAYER)) return out;
    for (const s of live()) if (s.shown) for (const x of s.steps) { if (x.done || !x.place || sim.plan.places.get(x.place)?.kind !== 'home' || x.place === c.home(PLAYER)) continue; const door = c.at(x.place), who = Object.values(s.r).find(id => c.p(id)?.place === x.place); if (who && c.gap(PLAYER, door) < 3.5 && !live().some(b => b.kind === 'bell')) out.push({ id: `bell/${s.id}`, label: c.txt(T('초인종 누르기: {who}', 'Sonner chez {who}', 'Ring the bell: {who}'), { who: c.name(who) }), action: { do: 'gesture', what: `bell:${who}` }, at: door, rank: 7 }); }
    return out;
  });
  reg.action('gesture', (p, a, next) => { if (p.id !== PLAYER || !a.what.startsWith('bell:')) return next(); const c = k(), who = a.what.slice(5) as `p:${string}`, home = c.home(who); if (!home) return { ok: false, why: 'nobody' }; const s = c.begin('bell', T('초인종', 'La sonnette', 'The doorbell'), {}, { stage: 'come', r: { who }, d: { door: { ...c.at(home) } } }); holds(); void s; return { ok: true }; });
  // Traffic and fares are fined where they happen, in src/move. This is for the rest.
  reg.on('law.broken', e => { if (e.by === PLAYER && /steal|noise|unpaid/.test(e.what)) caught(k(), e.what, e.at); });
  // A lost thing may be picked up by whoever finds it, though it has an owner.
  reg.action('take', (p, a, next) => { const i = sim.items.get(a.item); if (i?.at.in === 'world' && k().sits.some(s => Object.values(s.i).includes(i.id)) && dist(i.at.pose, p.pose) < 3.5) { sim.shift(i.id, { in: 'person', id: p.id }, p.id); return { ok: true }; } return next(); });
} });

function echo(w: Word, c: Kit): [ReturnType<typeof T>, Record<string, ReturnType<Kit['name']>>, Act[]] {
  const v = { from: c.name(w.name) };
  if (w.feel < 0) return [T('…저 사람이 그 사람이래.', '… C’est lui, dont on m’a parlé.', '…That’s the one they told me about.', { fr: '… Tiens, voilà la personne dont on m’a parlé.' }), v, [{ act: 'insult' }]];
  const t: Record<string, ReturnType<typeof T>> = {
    child: T('안녕하세요! {from|이/가} 그러는데, 많이 도와주셨다면서요?', 'Bonjour ! {from} m’a raconté ce que vous avez fait. C’est gentil.', 'Hello! {from} told me what you did. That was kind.'),
    bags: T('{from} 짐 들어 주신 분 맞죠? 고마워요.', 'C’est vous qui avez porté le sac {de:from} ? Merci !', 'You’re the one who carried the bag for {from}, aren’t you? Thank you!'),
    wallet: T('지갑 찾아 주신 분이시죠? {from} 얘기 들었어요.', 'C’est vous, le portefeuille {de:from} ? Bravo.', 'You’re the one who returned {from}’s wallet? Well done.'),
  };
  return [t[w.about] ?? T('안녕하세요. {from|이/가} 좋은 말씀 많이 하시던데요.', 'Bonjour ! {from} m’a dit du bien de vous.', 'Hello! {from} speaks well of you.'), v, [{ act: 'greet' }, { act: 'thank' }]];
}
