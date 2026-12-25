import { bare as brief, clamp, dateOf, DAY, HOUR, isOpen, meaning, PLAYER, type Act, type ConceptId, type Heard, type Line, type Meaning, type Money, type Person, type PersonId, type Place, type PlaceId, type Ref, type Registry, type Response, type Talk, type Utterance } from '../../core';
import { loreOf, type Box, type Good, type Sale, type TradeService } from './types';
import { ALIAS, SELLS, SOFT, TABLE } from './goods';
import { qty as counted, say } from './lines';

/** Shops with stock. Things run out, bread is cheaper at the end of the day, a market trader gives way to someone who comes back. */
export function setupTrade(reg: Registry, box: Box): TradeService {
  const { sim } = reg, city = sim.city, step = city === 'yunpo' ? 100 : 5, round = (v: number) => Math.max(step, Math.round(v / step) * step);
  const sells = (p: Place) => (p.sells.length ? p.sells : p.building ? SELLS[city][p.kind] ?? [] : []).filter(t => sim.itemTypes.has(t));
  const wobble = (day: number, s: string) => { let h = day * 2654435761; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 1000) / 500 - 1; };
  const full = (type: string) => { const t = sim.itemTypes.get(type)!; return t.unit === 'ticket' ? 99 : t.tags.includes('meal') ? 24 : t.price > (city === 'yunpo' ? 12000 : 1200) ? 5 : 30; };
  const shelf = (id: PlaceId) => { let s = box.s.stock[id]; if (!s) { s = box.s.stock[id] = {}; for (const t of sells(sim.place(id))) s[t] = full(t); } return s; };
  const own = (id: PlaceId) => (box.s.shop?.place === id ? box.s.shop : null);
  const list = (id: PlaceId) => (own(id) ? Object.keys(own(id)!.stock) : sells(sim.place(id)));
  const key = (who: PersonId, place: PlaceId) => `${who}@${place}`;
  const svc: TradeService = {
    haggles: id => SOFT.has(sim.place(id).kind),
    price(id, type, who) {
      const t = sim.itemTypes.get(type); if (!t) return 0; const p = sim.place(id), d = dateOf(sim.now), tags = t.tags; let k = own(id) ? own(id)!.margin : p.kind === 'convenience' ? 1.1 : p.kind === 'market' ? 0.92 : 1;
      if (own(id)) return round(t.price * k); const said = loreOf(sim)?.price(type, id); if (said) return round(said * (tags.includes('fruit') || tags.includes('vegetable') || tags.includes('fish') ? 1 + 0.08 * wobble(d.day, type) : 1) * (who && SOFT.has(p.kind) ? 1 - Math.min(0.1, (box.s.regulars[key(who, id)] ?? 0) * 0.012) : 1));
      if (tags.includes('fresh')) k *= 1 + 0.1 * wobble(d.day, type) + (d.season === 'winter' ? 0.12 : d.season === 'summer' ? -0.06 : 0);
      const h = p.hours?.[d.weekday]; if (h && d.hours > h[1] - 1 && (tags.includes('fresh') || tags.includes('baked'))) k *= 0.7;
      if (who && SOFT.has(p.kind)) k *= 1 - Math.min(0.1, (box.s.regulars[key(who, id)] ?? 0) * 0.012);
      return round(t.price * k);
    },
    left: (id, type) => { if (own(id)) return own(id)!.stock[type] ?? 0; const s = shelf(id); return (s[type] ??= sells(sim.place(id)).includes(type) ? full(type) : 0); },
    goods: id => list(id).map((type): Good => ({ type, name: sim.itemTypes.get(type)!.name, price: svc.price(id, type, PLAYER), left: svc.left(id, type) })),
    find(id, what) {
      const l = list(id);
      if (what.ref === 'item') { const i = sim.items.get(what.id); return i && l.includes(i.type) ? i.type : null; }
      if (what.ref === 'unknown') { const q = what.text.toLowerCase().trim(); return q ? l.find(t => sim.itemTypes.get(t)!.name.text.toLowerCase() === q) ?? null : null; }
      if (what.ref !== 'kind') return null;
      // The languages and the shops may name one thing differently; the word on the label settles it.
      const said = sim.lang.words(what.concept).map(w => w.lemma.toLowerCase()), name = (t: string) => sim.itemTypes.get(t)!.name.text.toLowerCase();
      const near = (c: ConceptId | undefined, n = 0): boolean => !!c && n < 6 && (c === what.concept || near(sim.concepts.get(c)?.isA, n + 1));
      return l.find(t => sim.itemTypes.get(t)!.concept === what.concept) ?? l.find(t => t === what.concept.split('.')[1]) ?? l.find(t => ALIAS[t]?.includes(what.concept)) ?? l.find(t => said.some(w => name(t) === w)) ?? l.find(t => near(sim.concepts.get(sim.itemTypes.get(t)!.concept)?.isA)) ?? l.find(t => said.some(w => w.length > 1 && name(t).includes(w))) ?? null;
    },
    bill: (who, id) => box.s.bills[key(who, id)] ?? null,
    table: who => { const p = sim.person(who).place; return p && TABLE.has(sim.place(p).kind) ? [...sim.items.values()].filter(i => i.owner === who && i.at.in === 'place' && i.at.id === p) : []; },
    order(who, id, type, qty) {
      const n = Math.min(Math.max(0, Math.floor(qty)), svc.left(id, type)); if (!n) return 0;
      const k = key(who, id), served = TABLE.has(sim.place(id).kind), each = svc.price(id, type, who), b: Sale = box.s.bills[k] ?? { place: id, lines: [], total: 0, served, tries: 0, since: sim.now }; b.last = sim.now;
      const l = b.lines.find(x => x.type === type); if (l) l.qty += n; else b.lines.push({ type, qty: n, each }); b.total += each * n; box.s.bills[k] = b; take(id, type, n); return n;
    },
    sold(id, type, qty, to, money) { take(id, type, Math.min(qty, svc.left(id, type))); sim.bus.emit('trade.sold', { place: id, type, qty, money, to }); },
    settle(who, id) {
      const k = key(who, id), b = box.s.bills[k]; if (!b || !sim.pay(who, id, b.total, 'act.buy')) return false;
      if (b.served) bring(who, b); else for (const l of b.lines) sim.make(l.type, l.qty, who, { in: 'person', id: who });
      for (const l of b.lines) sim.bus.emit('trade.sold', { place: id, type: l.type, qty: l.qty, money: l.qty * l.each, to: who });
      delete box.s.bills[k]; box.s.regulars[k] = (box.s.regulars[k] ?? 0) + 1; return true;
    },
  };
  const take = (id: PlaceId, type: string, n: number) => { const s = own(id)?.stock ?? shelf(id); s[type] = (s[type] ?? 0) - n; };
  /** Plates and cups come to where the customer sits, or to the nearest table. */
  const bring = (who: PersonId, b: Sale): boolean => {
    let any = false; const p = sim.person(who), f = p.doing.furniture ?? sim.service('interiors').of(b.place)?.furniture.find(f => f.uses.includes('table'))?.id; for (const l of b.lines) { const n = l.qty - (l.came ?? 0); if (n <= 0) continue; l.came = l.qty; any = true; const had = svc.table(who).find(i => i.type === l.type && sim.now - i.made < HOUR); if (had) had.qty += n; else sim.make(l.type, n, who, { in: 'place', id: b.place, ...(f ? { furniture: f } : {}) }); } return any;
  };
  const undo = (who: PersonId, id: PlaceId) => { const k = key(who, id), b = box.s.bills[k]; if (!b || b.lines.some(l => l.came)) return false; for (const l of b.lines) take(id, l.type, -l.qty); delete box.s.bills[k]; return true; };

  // ---------- speech across the counter ----------
  const out = (m: Meaning | Meaning[], act: Response['do'] = []): Response => ({ say: Array.isArray(m) ? m : [m], do: act });
  const thing = (type: string): Ref => ({ ref: 'kind', concept: sim.itemTypes.get(type)!.concept });
  /** "That's 9,000 won": the claim every price uses. */
  const costs = (money: Money, what?: Ref): Act => ({ act: 'tell', prop: { pred: 'act.cost', ...(what ? { what } : {}), money } });
  /** The place where this person sells, if she is at work in it. */
  const counter = (w: Person): Place | null => { const p = w.place ? sim.place(w.place) : w.job && w.doing.act === 'work' && sim.place(w.job.place).kind === 'market' ? sim.place(w.job.place) : null; /* A trader at a stall in the street sells what the hall sells. */ return p && list(p.id).length && (w.job?.place === p.id || own(p.id)?.hands.includes(w.id)) ? p : null; };
  const packet = (l: Line) => { const t = l.what.ref === 'kind' ? [...sim.itemTypes.values()].find(t => t.concept === (l.what as { concept: string }).concept) : undefined; return !!t && t.unit !== 'piece'; }, count = (l: Line) => (l.qty.vague === 'many' ? 5 : l.qty.vague ? (packet(l) ? 1 : 2) : clamp(Math.round(l.qty.n), 0, 99));
  /** Words of the shop's own, where a claim put together from parts would sound odd. */
  const ko = city === 'yunpo', spoken = (k: string, f: string, en: string, act: Act | Act[] = { act: 'yes' }): Response => { const m = meaning(act, { warmth: 0.3 }); m.aloud = { text: ko ? k : f, en }; return out(m); }, cash = (n: Money) => sim.lang.money(n),  won = (n: Money) => (ko ? `₩${n.toLocaleString('en-US')}` : `€${(n / 100).toFixed(2)}`);
  const menu = (id: PlaceId): Response => { const l = svc.goods(id).filter(g => g.left > 0), n = l.slice(0, 5); if (!n.length) return spoken('오늘은 다 나갔어요.', 'Il ne reste plus rien, aujourd’hui.', 'Everything is gone for today.'); return spoken(`${n.map(g => `${g.name.text} ${cash(g.price)}`).join(', ')}${l.length > n.length ? ', 그리고 더 있어요.' : ' 있어요.'}`, `Alors… ${n.map(g => `${g.name.text}, ${cash(g.price)}`).join(' ; ')}${l.length > n.length ? '. Et il y a encore d’autres choses.' : '.'}`, `${n.map(g => `${brief(g.name.en)} ${won(g.price)}`).join(', ')}${l.length > n.length ? ', and there’s more.' : '.'}`); };
  const has = (p: Place, what: Ref): Response | null => {
    if (what.ref !== 'kind' || /^(person|family|time|topic|job|place|feeling)\./.test(what.concept)) return null; if (/item\.(thing|menu|card)$|food\.food$|quality\.other/.test(what.concept)) return menu(p.id);
    const type = svc.find(p.id, what); if (type) { const n = svc.price(p.id, type, PLAYER); return svc.left(p.id, type) > 0 ? ((t, same) => spoken(`네, 있어요. ${same ? '' : `${t.name.text} `}${cash(n)}이에요.`, `Oui, bien sûr. ${same ? '' : `${t.name.text[0].toUpperCase()}${t.name.text.slice(1)}, `}${cash(n)}.`, `Yes, we do. ${same ? '' : `${brief(t.name.en)}, `}${won(n)}.`))(sim.itemTypes.get(type)!, sim.itemTypes.get(type)!.concept === what.concept) : spoken('어떡하죠, 다 나갔어요.', 'Ah, il n’y en a plus.', 'Oh dear, it’s sold out.'); }
    const other = [...sim.plan.places.values()].filter(q => q.id !== p.id && q.sells.length && q.building && isOpen(q.hours, sim.now) && svc.find(q.id, what)).map(q => { const b = sim.plan.buildings.get(q.building!)!, d = sim.plan.buildings.get(p.building!) ?? sim.player.pose; return { q, d: Math.hypot(b.x - d.x, b.z - d.z) }; }).sort((a, b) => a.d - b.d)[0]?.q;
    return other ? spoken(`저희는 없어요. ${other.name.text}에 가 보세요.`, `Ah non, pas ici. Essayez là : ${other.name.text}.`, `Not here. Try ${other.name.en}.`) : spoken('그건 없어요.', 'Ah non, on n’en a pas.', 'No, we don’t have that.');
  };
  const named = (h: { line: { text: string } }, type: string): boolean => { const t = sim.itemTypes.get(type)!, s = h.line.text.toLowerCase(); return [t.name.text, ...sim.lang.words(t.concept).map(w => w.lemma)].some(w => s.includes(w.toLowerCase())); };
  reg.reaction('ask', 60, h => {
    const p = counter(h.who); if (!p) return null; const { prop: q, seek } = h.act; if (TABLE.has(p.kind) && [q.who, q.what].some(r => r?.ref === 'kind' && /place\.(seat|table)$|item\.table$/.test(r.concept)) && !seek) return seat(p); const w = q.what ?? (q.who?.ref === 'kind' ? q.who : undefined), c = w?.ref === 'kind' ? w.concept : '';
    if (/^act\.(have|exist)$/.test(q.pred)) { if (seek === 'what' && (!w || !/^(person|family|time|topic|job|place|feeling)\./.test(c))) return menu(p.id); if (seek || !w || (q.who?.ref !== 'you' && q.who?.ref !== 'us' && q.who !== w && q.who)) return null; return has(p, w); }
    if (q.pred === 'act.sell') return w ? has(p, w) : menu(p.id); if (q.pred === 'act.be' && /item\.(menu|card)/.test(c)) return menu(p.id); return null;
  });
  const water = (): Response => spoken('네, 물 여기 있어요.', 'Bien sûr, voilà une carafe.', 'Of course, here’s some water.');
  /** Tap water costs nothing in either country. Only a bottle is sold. */
  const tap = (p: Place, c: string, unit?: string) => c === 'drink.water' && TABLE.has(p.kind) && !/bottle/.test(unit ?? '');
  const known = (id: string) => sim.itemTypes.get(id), item = (type: string, n: number) => counted(city, type, n, known), iyo = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return `${w}${c >= 0 && c < 11172 && c % 28 ? '이요' : '요'}`; };
  /** The whole order said back, with what it comes to, so that a slip is heard before it is paid for. */
  const back = (b: Sale, lead: [ko: string, fr: string, en: string] = ['네, ', '', '']): Response => {
    const l = b.lines.map(x => item(x.type, x.qty)), ask = b.served && b.how === undefined && sim.place(b.place).kind === 'cafe' && !b.lines.some(x => x.came), list = l.map(x => x.text), t = ko ? list.join(', ') : list.length > 1 ? `${list.slice(0, -1).join(', ')} et ${list.at(-1)}` : list[0], en = l.map(x => x.en).join(', '), one = l.length === 1 && b.lines[0].qty === 1;
    return spoken(`${lead[0]}${iyo(t)}. ${one ? '' : '모두 '}${cash(b.total)}이에요.${ask ? ' 드시고 가세요?' : ''}`, `${lead[1]}${lead[1] ? t : `${t[0].toUpperCase()}${t.slice(1)}`}. Ça fait ${cash(b.total)}.${ask ? ' Sur place ou à emporter ?' : ''}`, `${lead[2]}${lead[2] ? en : `${en[0]?.toUpperCase()}${en.slice(1)}`}. That’s ${won(b.total)}.${ask ? ' For here, or to take away?' : ''}`, [{ act: 'yes' }, costs(b.total)]);
  };
  /** Which line of the bill the words mean; with nothing named, the last one. */
  const lineOf = (p: Place, b: Sale, what: Ref | undefined) => { if (!what || what.ref === 'unknown' || (what.ref === 'kind' && /^item\.thing$/.test(what.concept))) return b.lines.at(-1); const t = svc.find(p.id, what); return b.lines.find(l => l.type === t); };
  /** Puts a line at a new number. False when it is already on the table. */
  const reset = (who: PersonId, p: Place, b: Sale, l: Sale['lines'][number], n: number): boolean => { const want = Math.max(l.came ?? 0, Math.min(n, l.qty + svc.left(p.id, l.type))); if (want === l.qty) return n === l.qty; take(p.id, l.type, want - l.qty); b.total = Math.max(0, b.total + (want - l.qty) * l.each); l.qty = want; if (!l.qty) b.lines.splice(b.lines.indexOf(l), 1); b.last = sim.now; if (!b.lines.length) delete box.s.bills[key(who, p.id)]; return want === n; };
  const out_ = () => spoken('그건 벌써 나왔어요.', 'Ah, c’est déjà servi.', 'Oh, that’s already been served.', { act: 'no' }), none = () => spoken('네, 다 빼 드릴게요. 더 필요한 거 있으세요?', 'D’accord, j’enlève tout. Autre chose ?', 'All right, I’ve taken everything off. Anything else?');
  /** Corrections: "두 잔만", "deux, pas quatre", "커피로 바꿔 주세요". Null when the line is simply another order. */
  const amend = (who: PersonId, p: Place, b: Sale | null, lines: Line[], no: boolean): Response | null => {
    if (!b) return null; let done = false, late = false; const more: Line[] = [];
    for (const l of lines) {
      if (l.instead) { const old = lineOf(p, b, l.instead), type = svc.find(p.id, l.what); if (!old || !type) { more.push(l); continue; } const n = l.qty.n > 0 && !l.qty.vague && l.change ? count(l) : old.qty; if (old.came) { late = true; continue; } reset(who, p, b, old, 0); if (!box.s.bills[key(who, p.id)]) box.s.bills[key(who, p.id)] = b; svc.order(who, p.id, type, n); done = true; continue; }
      const same = lineOf(p, b, l.what), crossed = l.mods.some(m => m.not && (m.concept === 'item.thing' || m.concept === (l.what.ref === 'kind' ? l.what.concept : ''))), to = l.change === 'to' || crossed || (no && !!same && l.what.ref === 'kind' && !l.change);
      if (l.change === 'less') { const it = same ?? b.lines.at(-1)!, ok = reset(who, p, b, it, it.qty - count(l)); done ||= ok; late ||= !ok; } else if (to && same) { const ok = reset(who, p, b, same, count(l)); done ||= ok; late ||= !ok; } else more.push(l);
    }
    if (more.length) return done ? null : more.length === lines.length ? null : back(b); if (late && !done) return out_(); if (!done) return null; return b.lines.length ? back(b, ['네, 그럼 ', 'D’accord : ', 'All right: ']) : none();
  };
  /** "여기서 먹고 갈게요", "à emporter": at the counter this decides between a plate and a bag. */
  const HERE = /여기서 (먹|마시)|먹고 (갈|가)|마시고 (갈|가)|sur place|(manger|boire|prendre) ici/i, AWAY = /포장|싸 ?(주|줘|갈)|가져가|가지고 갈|테이크아웃|emporter/i;
  const wherever = (who: PersonId, p: Place, how: 'here' | 'takeaway'): Response | null => {
    if (!TABLE.has(p.kind)) return null; const b = svc.bill(who, p.id), left = svc.table(who); if (how === 'takeaway' && left.length) { for (const i of left) sim.shift(i.id, { in: 'person', id: who }, who); if (b) { b.how = how; for (const l of b.lines) l.came = l.qty; } return spoken('네, 싸 드릴게요.', 'Bien sûr, je vous emballe ça.', 'Of course, I’ll wrap that up for you.'); } if (!b) return null; b.how = how; b.served = how === 'here'; b.last = sim.now; if (b.served) b.sent = sim.now;
    return how === 'here' ? spoken('네, 편한 데 앉으세요. 갖다 드릴게요.', 'Très bien, installez-vous. Je vous apporte ça.', 'Fine, sit wherever you like. I’ll bring it over.') : spoken(`네, 포장해 드릴게요. ${cash(b.total)}이에요.`, `Très bien. Ça fait ${cash(b.total)}.`, `To take away, then. That’s ${won(b.total)}.`, [{ act: 'yes' }, costs(b.total)]);
  };
  const seat = (p: Place): Response => { const f = sim.service('interiors').spot(p.id, 'sit', PLAYER); return f || !sim.service('interiors').of(p.id) ? spoken('네, 편한 데 앉으세요. 메뉴는 저기 있어요.', 'Bien sûr, installez-vous où vous voulez. La carte est au mur.', 'Of course, sit wherever you like. The menu is on the wall.') : spoken('지금 자리가 없어요. 조금만 기다려 주시겠어요?', 'Tout est pris, là. Vous pouvez patienter un peu ?', 'We’re full at the moment. Could you wait a little?', { act: 'no' }); };
  /** Wishes for the kitchen and small services: less spicy, sliced, wrapped. */
  reg.reaction('request', 62, h => {
    const p = counter(h.who), q = h.act.prop; if (!p) return null; const b = svc.bill(h.from.id, p.id), t = h.line.text; if (AWAY.test(t)) return wherever(h.from.id, p, 'takeaway'); if (HERE.test(t)) return wherever(h.from.id, p, 'here');
    // "두 개는 빼 주세요" without a word for what: off the last line.
    if (b && /빼 ?(주|줘)|retir|enlev/i.test(t) && !/^act\.(give|show|bring)$/.test(q.pred)) { const n = q.amount && !q.amount.vague ? Math.round(q.amount.n) : numberIn(t), l = lineOf(p, b, q.what); if (l) return reset(h.from.id, p, b, l, n ? l.qty - n : 0) ? (b.lines.length ? back(b, ['네, 그럼 ', 'D’accord : ', 'All right: ']) : none()) : out_(); }
    if (/^act\.(cut|slice)$/.test(q.pred) || /썰어|잘라|tranch/i.test(t)) return spoken('네, 잘라 드릴게요.', 'Bien sûr, je vous la tranche.', 'Of course, I’ll slice it for you.');
    if (/^act\.(wrap|pack)$/.test(q.pred) || /emball|cadeau/i.test(t)) return spoken('네, 포장해 드릴게요.', 'Oui, je vous fais un paquet.', 'Yes, I’ll wrap it for you.');
    if (/^act\.(make|do|cook|prepare|put)$/.test(q.pred) && TABLE.has(p.kind)) { const w = (q as { how?: { concept: string; not?: boolean }[] }).how?.find(x => /^quality\./.test(x.concept)); if (b && w) (b.wishes ??= []).push(`${w.not ? 'not ' : ''}${w.concept}`); return spoken('네, 그렇게 해 드릴게요.', 'Très bien, je le note.', 'Certainly, I’ll see to it.'); } return null;
  });
  const NUM: [RegExp, number][] = [[/하나|한 /, 1], [/둘|두 /, 2], [/셋|세 /, 3], [/넷|네 (?=개|잔|그릇|병|인)/, 4], [/다섯/, 5], [/\bune?\b/i, 1], [/\bdeux\b/i, 2], [/\btrois\b/i, 3], [/\bquatre\b/i, 4], [/\bcinq\b/i, 5]], numberIn = (t: string): number | null => { const d = t.match(/\d+/); return d ? +d[0] : NUM.find(([re]) => re.test(t))?.[1] ?? null; };
  /** Cold coffee, salty soup: once, it is put right. */
  reg.reaction('complain', 60, h => {
    const p = counter(h.who), q = h.act.prop; if (!p || !TABLE.has(p.kind) || q.who?.ref === 'you' || !/^quality\./.test(q.pred) || /expensive|fair/.test(q.pred)) return null; const mine = svc.table(h.from.id), w = q.who?.ref === 'kind' ? q.who : q.what, hit = mine.find(i => w && svc.find(p.id, w) === i.type) ?? (mine.length === 1 ? mine[0] : undefined), b = svc.bill(h.from.id, p.id);
    if (!hit) return spoken('그래요? 죄송해요. 주방에 말해 둘게요.', 'Ah, je suis désolé, je le dis en cuisine.'.replace('désolé', h.who.sex === 'f' ? 'désolée' : 'désolé'), 'Oh, I’m sorry. I’ll tell the kitchen.', { act: 'apologize' }); if (b?.mended) return spoken('아까 새로 해 드렸는데요…', 'Je vous l’ai déjà changé…', 'I’ve already replaced it once…', { act: 'decline' }); if (b) b.mended = true; hit.made = sim.now; return spoken('아이고, 죄송합니다. 바로 새로 해 드릴게요.', 'Oh, pardon ! Je vous en refais un tout de suite.', 'Oh, I’m so sorry! I’ll make you a new one right away.', [{ act: 'apologize' }, { act: 'promise', prop: { pred: 'act.make' } }]);
  });
  reg.reaction('request', 60, h => {
    const p = counter(h.who), q = h.act.prop, w = q.what; if (!p || !/^act\.(give|show|bring)$/.test(q.pred) || w?.ref !== 'kind') return null; if (/item\.(menu|card)$/.test(w.concept)) return menu(p.id);
    if (tap(p, w.concept, q.amount?.unit)) return water(); const type = svc.find(p.id, w); if (type) { const n = Math.max(1, q.amount && !q.amount.vague ? Math.round(q.amount.n) : 1), got = svc.order(h.from.id, p.id, type, n); if (!got) return spoken('어떡하죠, 다 나갔어요.', 'Ah, il n’y en a plus.', 'Oh dear, it’s sold out.'); return back(svc.bill(h.from.id, p.id)!); }
    if (/bag|receipt/.test(w.concept)) return spoken('네, 여기 있어요.', 'Voilà.', 'Here you are.'); return null;
  });
  /** Holding out the money without a word for it: 여기요, voilà. */
  const handed = (h: { who: Person; from: Person }): Response | null => { const p = counter(h.who), b = p && svc.bill(h.from.id, p.id); if (!p || !b) return null; return svc.settle(h.from.id, p.id) ? out(meaning({ act: 'thank' }, { warmth: 0.4 })) : out(meaning([costs(b.total), { act: 'tell', prop: { pred: 'act.have', who: { ref: 'you' }, what: { ref: 'kind', concept: 'item.money' }, not: true } }], { warmth: -0.1 })); };
  reg.reaction('call', 60, h => { const last = [...(h.talk?.lines ?? [])].reverse().find(l => l.by === h.who.id); return last?.meaning.acts.some(a => a.act === 'tell' && a.prop.pred === 'act.cost') ? handed(h) : null; });
  reg.reaction('give', 60, h => handed(h));
  reg.reaction('promise', 60, h => (h.act.prop.with?.ref === 'kind' && /cash|card/.test(h.act.prop.with.concept) ? handed(h) : null));
  /** The goods last spoken of, for "j’en voudrais trois" with nothing named. */
  const lately = (p: Place, talk: Talk | null): string | null => { for (const l of [...(talk?.lines ?? [])].reverse()) for (const m of JSON.stringify(l.meaning.acts).matchAll(/"((?:food|drink|item)\.[a-z_]+)"/g)) { if (m[1] === 'item.thing') continue; const t = svc.find(p.id, { ref: 'kind', concept: m[1] as ConceptId }); if (t) return t; } return null; };
  /** A yes to what was read back settles the order: sit down, it is coming, and the conversation is over. */
  const settled = (h: { who: Person; from: Person; all: readonly Act[] }): Response | null => {
    const p = counter(h.who), b = p && svc.bill(h.from.id, p.id); if (!p || !b || !TABLE.has(p.kind) || b.lines.every(l => l.came === l.qty) || h.all.some(a => !/^(yes|accept|thank|greet)$/.test(a.act))) return null;
    if (b.how !== 'takeaway') { b.how = 'here'; b.served = true; } b.last = b.sent = sim.now; const m = meaning({ act: 'yes' }, { warmth: 0.3 });
    m.aloud = b.served ? (ko ? { text: '네, 편한 데 앉으세요. 금방 갖다 드릴게요.', en: 'Sit wherever you like. I’ll bring it right over.' } : { text: 'Parfait. Installez-vous, je vous apporte ça.', en: 'Perfect. Take a seat, I’ll bring it over.' }) : ko ? { text: '네, 잠시만 기다려 주세요.', en: 'One moment, please.' } : { text: 'Très bien, un petit instant.', en: 'Very good, just a moment.' };
    return { say: [], do: [{ do: 'say', text: m.aloud.text, to: [h.from.id], meaning: m }] };
  };
  /** "That's all, thank you": the sum once more, or off to the kitchen. */
  const ALL = /c['’]est tout|ce sera tout|ça sera tout|(그게|이게) (다|전부)|(그거|이거)면 (돼|됐|되)/i, enough = (h: { who: Person; from: Person; all: readonly Act[]; act: Act; line: Utterance }): Response | null => {
    if (!ALL.test(h.line.text) || h.all.some(a => /^(order|pay|cancel)$/.test(a.act))) return null; const p = counter(h.who), b = p && svc.bill(h.from.id, p.id); if (!p || !b) return null; if (h.all[0] !== h.act) return { say: [], do: [] };
    return b.served ? settled({ ...h, all: [{ act: 'yes' }] }) : spoken(`네, 모두 ${cash(b.total)}입니다.`, `Alors, ${cash(b.total)}, s’il vous plaît.`, `That’s ${won(b.total)}, please.`, costs(b.total));
  };
  for (const k of ['thank', 'tell', 'yes', 'no'] as const) reg.reaction(k, 63, enough);
  // NATIVE: freshness, tasting, only looking, and the lines that close an order, ko and fr.
  /** What everybody says in a shop without buying anything yet: is it fresh, may I taste, I'm only looking. */
  const CHAT: [RegExp, k: string, f: string, en: string, food?: true][] = [
    [/신선|싱싱|(est|sont|c['’]est).*(frais|fraîche)s?\b.*\?|\b(frais|fraîche)s?\s*\?/i, '그럼요, 오늘 아침에 들어온 거예요.', 'Bien sûr, c’est arrivé ce matin.', 'Of course, it came in this morning.', true],
    [/맛 ?(좀 )?(봐도|볼 수|봐 봐도)|먹어 ?봐도|(goûter|goûte).*\?/i, '네, 드셔 보세요.', 'Oui, allez-y, goûtez.', 'Yes, go ahead, try some.', true],
    [/(그냥|좀) ?(구경|둘러)|구경만|je (ne fais que |fais que )?regarde\b|je jette un œil/i, '네, 천천히 보세요.', 'Je vous en prie, prenez votre temps.', 'Of course, take your time.'],
  ];
  for (const k of ['ask', 'request', 'tell', 'promise', 'apologize', 'thank', 'no', 'decline', 'yes'] as const) reg.reaction(k, 64, h => {
    const p = counter(h.who); if (!p || h.all.some(a => a.act === 'order')) return null; const x = CHAT.find(c => c[0].test(h.line.text) && (!c[4] || p.sells.some(s => /food|ingredient|baked|meal|fruit|vegetable|fish/.test(sim.itemTypes.get(s)?.tags.join() ?? '')))); if (!x) return null; return h.all[0] === h.act ? spoken(x[1], x[2], x[3]) : { say: [], do: [] };
  });
  reg.reaction('yes', 60, settled); reg.reaction('accept', 60, settled);
  reg.reaction('tell', 62, h => {
    const p = counter(h.who), q = h.act.prop; if (!p || !q.amount || q.amount.vague || q.not || !/^act\.(want|take|give|have)$/.test(q.pred) || (q.what && !(q.what.ref === 'unknown' || (q.what.ref === 'kind' && q.what.concept === 'item.thing')))) return null; const b = svc.bill(h.from.id, p.id), type = b?.lines.at(-1)?.type ?? lately(p, h.talk); if (!type) return null;
    const l = b?.lines.find(x => x.type === type); if (b && l) return reset(h.from.id, p, b, l, Math.round(q.amount.n)) ? back(b) : out_(); return svc.order(h.from.id, p.id, type, Math.round(q.amount.n)) ? back(svc.bill(h.from.id, p.id)!) : null;
  });
  reg.reaction('order', 60, h => {
    const p = counter(h.who); if (!p) return null; const more = svc.bill(h.from.id, p.id); if (more && h.act.lines.length === 1 && h.act.lines[0].what.ref === 'kind' && h.act.lines[0].what.concept === 'item.thing' && /de plus|en plus/i.test(h.line.text)) { svc.order(h.from.id, p.id, more.lines.at(-1)!.type, numberIn(h.line.text) ?? 1); return back(more); }
    const ls = h.act.lines, only = ls.length === 1 && ls[0].what.ref === 'kind' ? ls[0].what.concept : ''; if (/item\.(menu|card)$/.test(only)) return menu(p.id); if (/item\.table$|place\.(seat|table)$/.test(only) && TABLE.has(p.kind)) return seat(p); if (only && tap(p, only, ls[0].qty.unit)) return water();
    const how = h.act.how === 'delivery' ? undefined : h.act.how ?? (AWAY.test(h.line.text) ? 'takeaway' : HERE.test(h.line.text) ? 'here' : undefined); if (!ls.length) return how ? wherever(h.from.id, p, how) : null;
    if ((box.s.banned[key(h.from.id, p.id)] ?? 0) > sim.now) return spoken('지난번에 계산 안 하고 가셨잖아요. 죄송하지만 안 되겠어요.', 'Vous êtes parti sans payer, la dernière fois. Alors non, désolé.'.replace('parti', h.from.sex === 'f' ? 'partie' : 'parti').replace('désolé', h.who.sex === 'f' ? 'désolée' : 'désolé'), 'You left without paying last time. So no, I’m sorry.', { act: 'decline' });
    const had = svc.bill(h.from.id, p.id), fixed = amend(h.from.id, p, had, ls, h.all.some(a => a.act === 'no')); if (fixed) return fixed;
    const acts: Act[] = [], miss: Meaning[] = []; let got = 0;
    for (const l of ls) {
      if (l.change === 'less' || (had && l.instead)) continue; const free = l.what.ref === 'kind' && tap(p, l.what.concept, l.qty.unit); if (free) { miss.push(...water().say); continue; }
      const type = svc.find(p.id, l.what), n = count(l); if (!type) { acts.push(l.what.ref === 'unknown' ? { act: 'repair', want: 'repeat', of: l.what.text } : { act: 'tell', prop: { pred: 'act.have', who: { ref: 'us' }, what: l.what, not: true } }); continue; }
      const g = svc.order(h.from.id, p.id, type, n); got += g; const it = item(type, Math.max(1, g)); if (!g) miss.push(...spoken(`${sim.itemTypes.get(type)!.name.text}, 다 떨어졌어요. 죄송해요.`, `${sim.itemTypes.get(type)!.name.text[0].toUpperCase()}${sim.itemTypes.get(type)!.name.text.slice(1)} : il n’y en a plus, pardon.`, `We’re out of ${brief(sim.itemTypes.get(type)!.name.en)}, sorry.`, { act: 'no' }).say); else if (g < n) miss.push(...spoken(`${it.text}밖에 안 남았어요.`, `Il n’en reste pas plus : ${it.text}.`, `That’s all we have left: ${it.en}.`, { act: 'tell', prop: { pred: 'act.have', what: thing(type), amount: { n: g } } }).say);
    }
    const b = svc.bill(h.from.id, p.id); if (how && b) { b.how = how; b.served = how === 'here' && TABLE.has(p.kind); }
    if (got && b) { sim.service('mind').sway(h.who.id, h.from.id, { known: 0.02, like: 0.01 + h.line.meaning.manner.courtesy * 0.02 }, 'act.buy'); return out([...back(b).say, ...miss, ...(acts.length ? [meaning(acts)] : [])]); }
    return out([...miss, ...(acts.length ? [meaning(acts)] : [])]);
  });
  reg.reaction('ask_price', 60, h => {
    const p = counter(h.who); if (!p) return null; const b = svc.bill(h.from.id, p.id), type = h.act.what ? svc.find(p.id, h.act.what) : null;
    if (b && type && !named(h, type) && h.act.what?.ref === 'kind' && !h.act.what.near) return out(meaning(costs(b.total))); // A bare "how much?" with goods on the counter means all of them.
    if (type) return out(meaning(costs(svc.price(p.id, type, h.from.id) * Math.max(1, h.act.qty?.n ?? 1), thing(type)))); if (b) return out(meaning(costs(b.total))); return h.act.what ? out(meaning({ act: 'repair', want: 'repeat' })) : null;
  });
  reg.reaction('ask_bill', 60, h => { const p = counter(h.who), b = p && svc.bill(h.from.id, p.id); return b ? out(meaning(costs(b.total))) : null; });
  reg.reaction('pay', 60, h => {
    const p = counter(h.who), b = p && svc.bill(h.from.id, p.id); if (!p || !b) return null;
    if (h.act.money !== undefined && h.act.money < b.total) return out(meaning([{ act: 'no' }, costs(b.total)])); if (!svc.settle(h.from.id, p.id)) return out(meaning([costs(b.total), { act: 'tell', prop: { pred: 'act.have', who: { ref: 'you' }, what: { ref: 'kind', concept: 'item.money' }, not: true } }], { warmth: -0.1 }));
    return out(meaning({ act: 'thank' }, { warmth: 0.4 }));
  });
  reg.reaction('cancel', 60, h => {
    const p = counter(h.who), b = p && svc.bill(h.from.id, p.id); if (!p || !b) return null; const ls = h.act.lines ?? []; if (!ls.length || ls.every(l => l.qty.vague === 'all' && l.what.ref === 'kind' && l.what.concept === 'item.thing')) return undo(h.from.id, p.id) ? none() : out_();
    // Taken off: the whole line, or as many as were named.
    let done = false, late = false; for (const l of ls) { const x = lineOf(p, b, l.what); if (!x) continue; const n = l.qty.vague || l.qty.n >= x.qty || (l.qty.n === 1 && !l.qty.unit && numberIn(h.line.text) === null) ? 0 : x.qty - count(l), ok = reset(h.from.id, p, b, x, n); done ||= ok; late ||= !ok; }
    return done ? (b.lines.length ? back(b, ['네, 뺐어요. ', 'C’est enlevé. Il reste ', 'Taken off. That leaves ']) : none()) : late ? out_() : spoken('그건 안 시키셨는데요.', 'Ça, vous ne l’aviez pas commandé.', 'You hadn’t ordered that.', { act: 'no' });
  });
  /** "Trop cher !" is where bargaining begins, or where it is told there is none. */
  const dear = (h: Heard<'complain'> | Heard<'tell'>): Response | null => { const p = counter(h.who); if (!p || h.act.prop.pred !== 'quality.expensive' || h.act.prop.not) return null; const b = svc.bill(h.from.id, p.id); if (b) return haggle({ ...h, act: { act: 'haggle', less: true } } as Heard<'haggle'>); return svc.haggles(p.id) ? spoken('에이, 이 정도면 싼 거예요. 골라 보세요, 잘해 드릴게요.', 'Mais non, regardez cette qualité ! Choisissez, on s’arrangera.', 'Not at all, look at the quality! Pick something and we’ll come to terms.') : spoken('요즘 다 이래요.', 'Tout augmente, vous savez.', 'Everything’s going up, you know.'); };
  reg.reaction('complain', 61, dear); reg.reaction('tell', 61, dear);
  const haggle = (h: Heard<'haggle'>): Response | null => {
    const p = counter(h.who); if (!p) return null; const b = svc.bill(h.from.id, p.id); if (!b) return null; if (!svc.haggles(p.id) || b.served) return spoken(`죄송해요, 저희는 정가예요. ${cash(b.total)}입니다.`, `Ah non, ici c’est le prix affiché : ${cash(b.total)}.`, `Sorry, our prices are fixed. It’s ${won(b.total)}.`, [{ act: 'apologize' }, { act: 'decline' }, costs(b.total)]);
    const o = sim.service('mind').opinion(h.who.id, h.from.id), m = h.line.meaning.manner, list = b.lines.reduce((a, l) => a + l.qty * l.each, 0); b.tries++;
    // How far she will go: her temper, what she thinks of you, how you asked, and that you did not ask three times.
    const give = clamp(0.06 + 0.06 * h.who.temper.warm - 0.05 * h.who.temper.thrifty + 0.1 * o.like + 0.05 * m.courtesy + (m.level === 'casual' && o.speech !== 'casual' ? -0.06 : 0) + Math.min(0.05, list / (city === 'yunpo' ? 1e6 : 1e5)), 0, 0.22), floor = round(list * (1 - give)), offer = h.act.offer ?? round(b.total * 0.93);
    if (offer < list * 0.5 || b.tries > 3) { sim.service('mind').sway(h.who.id, h.from.id, { like: -0.05, respect: -0.04 }, 'act.haggle'); return spoken(`에이, 그렇게는 못 팔아요. ${cash(b.total)}이에요.`, `Ah non, là, vous exagérez. C’est ${cash(b.total)}.`, `Come on, I can’t sell at that. It’s ${won(b.total)}.`, [{ act: 'no' }, costs(b.total)]); }
    if (offer >= floor) { b.total = Math.min(b.total, Math.max(offer, floor)); return spoken(`네, 그럼 ${cash(b.total)}만 주세요.`, `Bon, allez, ${cash(b.total)}.`, `All right, then: ${won(b.total)}.`, [{ act: 'accept' }, costs(b.total)]); }
    if (floor < b.total) { b.total = floor; return spoken(`그건 좀 어렵고요, ${cash(floor)}까지 해 드릴게요.`, `Ça, je ne peux pas. Mais je vous le fais à ${cash(floor)}.`, `I can’t do that, but I’ll let you have it for ${won(floor)}.`, [{ act: 'no' }, costs(floor)]); } return spoken(`더는 안 돼요. ${cash(b.total)}이에요.`, `Je ne peux pas faire mieux : ${cash(b.total)}.`, `I can’t go any lower: ${won(b.total)}.`, [{ act: 'decline' }, costs(b.total)]);
  };
  reg.reaction('haggle', 60, haggle);
  reg.reaction('sell', 60, h => {
    const p = counter(h.who); if (!p) return null; if (!SOFT.has(p.kind)) return out(meaning({ act: 'decline' })); let sum = 0;
    for (const l of h.act.lines) { const w = l.what; let n = count(l); for (const i of sim.carried(h.from.id)) { const t = sim.itemTypes.get(i.type)!; if (n && t.price && !t.tags.includes('meal') && ((w.ref === 'kind' && w.concept === t.concept) || (w.ref === 'item' && w.id === i.id))) { const k = Math.min(n, i.qty), m = round(t.price * 0.35) * k; if (!sim.pay(p.id, h.from.id, m, 'act.sell')) break; sum += m; n -= k; sim.shift(i.id, { in: 'place', id: p.id }, h.from.id, k, p.id); } } }
    return out(meaning(sum ? [{ act: 'accept' }, costs(sum)] : { act: 'decline' }));
  });
  reg.reaction('return_goods', 60, h => {
    const p = counter(h.who); if (!p) return null; let sum = 0;
    for (const l of h.act.lines) { const type = svc.find(p.id, l.what), i = type && sim.carried(h.from.id).find(i => i.type === type && sim.now - i.made < 2 * DAY && !sim.itemTypes.get(type)!.tags.includes('meal')); if (i && type && h.line.meaning.manner.courtesy > -0.2) { const n = Math.min(count(l), i.qty), m = svc.price(p.id, type) * n; sim.pay(p.id, h.from.id, m, 'act.return'); sim.shift(i.id, { in: 'place', id: p.id }, h.from.id, n, p.id); const back = [...sim.items.values()].find(x => x.type === type && x.at.in === 'place' && x.at.id === p.id && x.owner === p.id); if (back) sim.items.delete(back.id); take(p.id, type, -n); sum += m; } }
    return out(meaning(sum ? [{ act: 'accept' }, costs(sum)] : [{ act: 'apologize' }, { act: 'decline' }]));
  });

  // ---------- things done with the hands ----------
  reg.action('buy', (p, a) => {
    const pl = sim.plan.places.get(a.from), qty = Math.floor(a.qty); if (!pl || !list(a.from).includes(a.type)) return { ok: false, why: 'not_sold' }; if (qty < 1) return { ok: false, why: 'nothing' }; if (!own(a.from) && !isOpen(pl.hours, sim.now)) return { ok: false, why: 'closed' };
    if (svc.left(a.from, a.type) < qty) return { ok: false, why: 'sold_out' }; const ask = svc.price(a.from, a.type, p.id) * qty; if (a.price < ask * (svc.haggles(a.from) ? 0.7 : 1)) return { ok: false, why: 'price' };
    if (!sim.pay(p.id, a.from, a.price, 'act.buy')) return { ok: false, why: 'no_money' }; take(a.from, a.type, qty); sim.make(a.type, qty, p.id, { in: 'person', id: p.id }); sim.bus.emit('trade.sold', { place: a.from, type: a.type, qty, money: a.price, to: p.id });
    const k = key(p.id, a.from); box.s.regulars[k] = (box.s.regulars[k] ?? 0) + 1; return { ok: true };
  });
  reg.action('pay', (p, a, next) => (a.why === 'act.buy' && a.to.startsWith('pl:') && svc.bill(p.id, a.to as PlaceId) ? (svc.settle(p.id, a.to as PlaceId) ? { ok: true } : { ok: false, why: 'no_money' }) : next()));
  reg.on('place.left', d => {
    // What is left on the table stays there.
    if (TABLE.has(sim.place(d.place).kind)) for (const i of [...sim.items.values()]) if (i.owner === d.who && i.at.in === 'place' && i.at.id === d.place) sim.items.delete(i.id);
    const b = svc.bill(d.who, d.place); if (!b) return; if (undo(d.who, d.place)) return;
    const who = sim.person(d.who), staff = sim.service('work').onDuty(d.place); sim.bus.emit('trade.unpaid', { who: d.who, place: d.place, money: b.total }); sim.bus.emit('law.broken', { by: d.who, what: 'event.unpaid_bill', place: d.place, at: who.pose });
    for (const s of staff) { sim.service('mind').sway(s, d.who, { like: -0.25, trust: -0.4 }, 'event.unpaid_bill'); sim.service('mind').remember(s, { at: sim.now, about: [d.who], what: { pred: 'act.pay', who: { ref: 'person', id: d.who }, not: true, tense: 'past' }, by: d.who, place: d.place, how: 'saw', weight: 0.8, feel: -0.7, sure: 1 }); }
    if (d.who === PLAYER) sim.bus.emit('notice', { text: say(city, 'unpaid'), tone: 'bad' }); box.s.banned[key(d.who, d.place)] = sim.now + 3 * DAY;
  });
  reg.on('place.entered', d => { if (d.who === PLAYER && svc.bill(d.who, d.place)?.served) delete box.s.banned[key(d.who, d.place)]; });
  /** The van comes before opening: what sold is replaced, what was baked yesterday is not kept. The till pays in town.ts. */
  reg.system({ id: 'work.stock', order: 702, day() { for (const [id, s] of Object.entries(box.s.stock)) for (const t of Object.keys(s)) { const f = full(t); s[t] = sim.itemTypes.get(t)!.tags.some(x => x === 'baked' || x === 'meal') ? f : Math.min(f, s[t] + Math.ceil(f * 0.5)); void id; } } });
  /** A minute or so after the last word about it, the order comes. */
  reg.system({ id: 'work.kitchen', order: 703, step(st) {
    if (st.tick % 10) return; for (const [k, b] of Object.entries(box.s.bills)) { const who = k.split('@')[0] as PersonId;
      // Once it is settled they turn to the kitchen, unless you say something more.
      if (b.sent && sim.now - b.sent > 4.5) { const c = sim.service('talk').current(who); if (c && c.lines.at(-1)?.by !== who && sim.now - b.sent < 60) sim.service('talk').close(c.id); delete b.sent; }
      if (!b.served || !sim.people.has(who) || sim.person(who).place !== b.place || b.lines.every(l => l.came === l.qty)) continue; if (sim.now - (b.last ?? b.since) < (sim.service('talk').current(who) ? 25 : 100) || !bring(who, b)) continue;
      const s = who === PLAYER && !sim.skipping ? sim.service('work').onDuty(b.place)[0] : undefined; if (s && !sim.service('talk').current(s)) { const m = meaning({ act: 'wish', what: 'act.eat' }, { warmth: 0.4 }); m.aloud = ko ? { text: '주문하신 거 나왔습니다. 맛있게 드세요.', en: 'Here’s your order. Enjoy your meal.' } : { text: 'Et voilà ! Bon appétit.', en: 'Here you are! Enjoy your meal.' }; sim.service('talk').say(s, '', { to: [PLAYER], meaning: m }); } }
  } });
  return svc;
}
