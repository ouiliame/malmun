import { DAY, HOUR, YEAR, dateOf, type Act, type Amount, type ConceptId, type GameTime, type HearContext, type Line, type Manner, type Meaning, type PlaceKind, type Prop, type Ref, type Slip, type When } from '../../core';
import { analyze, type Piece } from './analyze';
import { apart, fromKeys, fromRoman } from './hangul';
import { COUNTER, COUNT_OF, NOUNS, type Morph, type Role, type Sense, type Trie, type Verb } from './lexicon';
import type { Level } from './ending';
import { amount } from './number';

declare module '../../core/contracts/meaning' {
  /** how: qualities of the thing asked for: a bigger size, a room with a window. */
  interface Prop { how?: Line['mods'] }
  interface Meaning { /** The same for acts without a prop, such as rent: cheap, with a window. */ wants?: Line['mods'] }
}

/** Names known in this city, found by the service: places, people, goods. */
export interface World { trie?: Trie; ref(m: Morph, ctx: HearContext): Ref | null; casualIsFine(ctx: HearContext): boolean }
interface Arg {
  ref: Ref; senses: Sense[]; m: Morph | null; roles: Role[]; qty?: Amount; mods: Line['mods']; when?: When; money?: number; q?: string; verbal?: ConceptId; from: number; text: string; num?: number; unit?: ConceptId; comma: boolean; poss?: Ref; rel?: string; /** 네 잔 말고 두 잔; 유자차 말고 커피. */ change?: Line['change']; instead?: Ref; /** 시장 가는 길: the way there. */ way?: Ref;
}
interface Pred { v: Verb | null; concept: ConceptId; not: boolean; cannot: boolean; can: boolean; want: boolean; ben: boolean; humble: boolean; try_: boolean; must: boolean; may: boolean; dont: boolean; future: boolean; hon: boolean; past: boolean; use: string; end: string; level?: Level; quote?: boolean; when?: boolean; prog?: boolean; /** 주시면 안 돼요?: a careful request. */ plea?: boolean; /** 피곤해 보여요 */ seem?: boolean; /** 비가 올 것 같아요 */ guess?: boolean }
interface Clause { /** On foot. */ foot?: boolean; args: Arg[]; adv: string[]; pred: Pred | null; be: boolean; link: string | null; q: boolean; yo: boolean; conj?: string }

const SELLS: PlaceKind[] = ['market', 'grocer', 'convenience', 'bakery', 'cafe', 'restaurant', 'bar', 'pharmacy', 'clothes', 'hardware', 'books', 'florist', 'hairdresser', 'laundry', 'bath', 'cinema', 'hotel', 'station', 'metro', 'post', 'gym', 'museum'];
const GOODS = /^(food|drink|item)\./, HERE: Record<string, 'here' | 'there'> = { this: 'here', here: 'here', that: 'there', there: 'there', yonder: 'there' };
const VERBAL = new Map<string, ConceptId>();
{ for (const [n, c] of Object.entries({ 주문: 'act.order', 계산: 'act.pay', 결제: 'act.pay', 배달: 'act.deliver', 포장: 'act.pack', 교환: 'act.exchange', 환불: 'act.refund', 공부: 'act.study', 일: 'act.work', 산책: 'act.walk', 청소: 'act.clean', 쇼핑: 'act.shop', 전화: 'act.phone', 대화: 'act.talk', 얘기: 'act.talk', 이야기: 'act.talk', 휴식: 'act.rest', 사과: 'act.apologize', 초대: 'act.invite', 인사: 'act.greet', 이사: 'act.move_house', 수리: 'act.repair', 신고: 'act.report', 연습: 'act.practise', 운전: 'act.drive', 수영: 'act.swim', 운동: 'act.exercise', 요리: 'act.cook', 게임: 'act.play_game', 결혼: 'act.get_married', 사랑: 'act.love', 약속: 'act.promise', 예약: 'act.reserve', 여행: 'act.travel', 데이트: 'act.date', 빨래: 'act.do_laundry', 설거지: 'act.wash_dishes', 거짓말: 'act.lie', 기침: 'act.cough', 추천: 'act.recommend', 포함: 'act.include', 사귐: 'act.start_dating', 환승: 'act.change_line', 세탁: 'act.do_laundry', 낮잠: 'act.sleep', 커트: 'act.cut', 염색: 'act.dye', 파마: 'act.perm', 등록: 'act.apply', 연락: 'act.phone', 도착: 'act.arrive', 출발: 'act.leave', 퇴근: 'act.finish_work', 출근: 'act.go_to_work', 숙제: 'act.do_homework', 식사: 'act.eat', 샤워: 'act.shower', 목욕: 'act.bathe', 영업: 'act.be_open', 등산: 'act.hike', 낚시: 'act.fish', 축구: 'act.play_football', 노래: 'act.sing', 걱정: 'feeling.worried', 도움: 'act.help', 취소: 'act.cancel', 취직: 'act.start_job', 입원: 'act.be_hospitalized', 할인: 'act.lower_price', 충전: 'act.top_up', 계약: 'act.sign_lease', 신청: 'act.apply', 아르바이트: 'act.work', 알바: 'act.work', 부탁: 'act.request', 농담: 'act.joke', 생각: 'act.think', 질문: 'act.ask', 대답: 'act.answer', 준비: 'act.prepare', 소개: 'act.introduce' })) VERBAL.set(n, c as ConceptId); }
const kind = (concept: ConceptId, x: Partial<Extract<Ref, { ref: 'kind' }>> = {}): Ref => ({ ref: 'kind', concept, ...x });
const conceptOf = (a?: Arg): string => (a?.ref.ref === 'kind' ? a.ref.concept : '');
export const isRef = (r: Ref | undefined, k: Ref['ref']): boolean => r?.ref === k;

/** The sense of 배, 차, 눈 and other homonyms that fits the verb, the counter and the place. */
function sense(a: Arg, verb: string | undefined, ctx: HearContext): Sense | undefined {
  const s = a.senses; if (s.length < 2) return s[0];
  const fam = (f: string) => s.find(x => x.concept.startsWith(f));
  const by = verb ?? '';
  if (a.unit) { const c = s.find(x => x.count === a.unit); if (c) return c; }
  if (/feeling\.(sick|hungry|full|thirsty)|act\.(be_hurt|break_bone)/.test(by)) return fam('body.') ?? s[0];
  if (/act\.(drink)/.test(by)) return fam('drink.') ?? s[0]; if (/act\.(eat|cook|slice)/.test(by)) return fam('food.') ?? s[0];
  if (/act\.(ride|drive|stop|get_off|repair)/.test(by)) return fam('item.') ?? s[0];
  if (/be_blocked/.test(by)) return s.find(x => x.concept === 'item.car') ?? s[0]; if (/act\.come$/.test(by)) return fam('weather.') ?? s[0]; if (/act\.live|act\.go|act\.cross/.test(by)) return fam('place.') ?? s[0];
  if (/act\.(look_for|apply)/.test(by)) return fam('job.') ?? s[0];
  const k = ctx.place?.kind; if (k === 'hospital' || k === 'clinic' || k === 'pharmacy') return fam('body.') ?? s[0]; if (k === 'cafe') return fam('drink.') ?? s[0]; if (k && SELLS.includes(k)) return fam('food.') ?? fam('drink.') ?? s[0];
  for (const n of ctx.near) { const x = s.find(y => y.concept === n); if (x) return x; } return s[0];
}

const near5 = (h: number) => (h < 8 ? h + 12 : h);
function clockTime(ms: { h: number; m: number }, w: string[], now: GameTime): GameTime {
  let { h } = ms; const pm = w.some(x => /pm|evening|night|noon|daytime|tonight|this_evening/.test(x)), am = w.some(x => /am$|morning|dawn/.test(x));
  if (pm && h < 12) h += 12; else if (am && h === 12) h = 0; else if (!pm && !am && h < 12) h = near5(h);
  const day = w.includes('time.tomorrow') ? 1 : w.includes('time.day_after_tomorrow') ? 2 : w.includes('time.yesterday') ? -1 : 0, wd = w.map(x => ['time.monday', 'time.tuesday', 'time.wednesday', 'time.thursday', 'time.friday', 'time.saturday', 'time.sunday'].indexOf(x)).find(x => x >= 0);
  let t = Math.floor(now / DAY) * DAY + day * DAY + h * HOUR + ms.m * 60; if (wd !== undefined) t += ((wd - dateOf(now).weekday + 7) % 7) * DAY;
  if (!day && t < now) t += !pm && !am && t + 12 * HOUR > now && h < 12 ? 12 * HOUR : wd !== undefined ? 7 * DAY : DAY; return t;
}

/** Break the pieces of one sentence into clauses: things with their roles, then what is said of them. */
function clauses(ps: Piece[], ctx: HearContext, world: World, question: boolean): { out: (Clause | { set: Morph })[]; lost: string[] } {
  const out: (Clause | { set: Morph })[] = [], lost: string[] = []; let c: Clause = fresh(), det: string | null = null, neg: 'not' | 'cannot' | null = null, conj: string | undefined;
  function fresh(): Clause { return { args: [], adv: [], pred: null, be: false, link: null, q: false, yo: false }; }
  const shut = (link: string | null) => { if (c.args.length || c.pred || c.adv.length || det || c.yo) { if (det && !c.pred) c.args.push(arg(null, kind('item.thing', HERE[det] ? { near: HERE[det] } : {}), 0, '')); c.link = link; c.conj = conj; c.q = question; out.push(c); } c = fresh(); det = null; neg = null; conj = undefined; };
  function arg(m: Morph | null, ref: Ref, from: number, text: string): Arg { return { ref, senses: m?.senses ?? [], m, roles: [], mods: [], from, text, comma: false }; }
  let mods: Line['mods'] = [], poss: Ref | undefined, rather: Arg | null = null, way: Ref | null = null;
  const add = (a: Arg) => {
    a.mods.push(...(/^item\..*(medicine|killer|patch)/.test(conceptOf(a)) ? mods.filter(x => !/^act\./.test(x.concept)) : mods)); mods = []; if (way && /^(place\.street|topic\.way)$/.test(conceptOf(a))) { a.way = way; a.mods = []; } way = null;
    if (a.ref.ref === 'kind' && a.ref.concept === 'item.thing' && a.mods.some(x => x.concept === 'act.order')) { a.ref = kind('act.order'); a.mods = []; }
    if (rather) { const r = rather, bare = a.num !== undefined && a.num > 0; rather = null; if (bare) { a.change = 'to'; if (GOODS.test(conceptOf(r)) && conceptOf(r) !== 'item.thing') { a.ref = r.ref; a.senses = r.senses; a.m = r.m; } } else a.instead = r.num !== undefined || r.ref.ref === 'unknown' ? undefined : r.ref; }
    if (det) { const d: string = det; det = null; if (/^(this|here)$/.test(d) || d === 'that' || d === 'there' || d === 'yonder') { if (a.ref.ref === 'kind') a.ref = { ...a.ref, near: HERE[d] }; } else if (d === 'me' || d === 'us' || d === 'you') a.poss = { ref: d }; else if (/^(what|which|how_many)$/.test(d)) a.q = d; else if (d.startsWith('quality.')) a.mods.push({ concept: d as ConceptId }); else if (d === 'other') a.mods.push({ concept: 'quality.other' }); }
    if (poss) { a.poss = poss; poss = undefined; }
    if (a.poss && a.ref.ref === 'kind') a.ref = { ...a.ref, of: a.poss };
    c.args.push(a);
  };
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i], m = p.m, last = c.args[c.args.length - 1], next = ps[i + 1]?.m;
    if (m.k === 'set') {
      // 제가 죄송해요, 커피 됐어요: what stands before a set phrase belongs with it.
      if (/^됐(어요|습니다|어)$/.test(m.word) && c.args.length) { c.pred = { ...blank(null, 'act.become'), past: true, level: m.set!.level as Level }; shut(null); continue; }
      if (/^(아니에요|아니야|아냐|아녜요|아닙니다|아니요)$/.test(m.word) && c.args.length && !c.pred && !p.comma && (last!.roles.includes('sub') || m.word !== '아니요' && !last!.roles.length && last!.ref.ref === 'kind')) { c.pred = { ...blank(null, 'act.be_not'), level: m.set!.level as Level }; shut(null); continue; }
      const args = c.args, a0 = args[args.length - 1], act0 = m.set!.acts[0], put = (x: Partial<Act>) => { c = fresh(); det = null; mods = []; out.push({ set: { ...m, set: { ...m.set!, acts: [{ ...act0, ...x } as Act, ...m.set!.acts.slice(1)] } } }); };
      if (a0 && !c.pred) {
        if (act0.act === 'congratulate') { const k = conceptOf(a0).replace('person.birthday', 'event.birthday'); put({ for: { pred: (k === 'topic.marriage' ? 'act.get_married' : /^(event|act)\./.test(k) ? k : 'act.happen') as ConceptId, who: { ref: 'you' } } }); continue; }
        if (act0.act === 'repair' && act0.want === 'meaning') { put({ of: a0.text }); continue; }
        if (args.every(a => a.when) && act0.act !== 'apologize') { const w = { concept: a0.when!.concept }; if (act0.act === 'ask_out') put({ prop: { pred: 'act.date', who: { ref: 'us' }, when: w } }); else if (act0.act === 'farewell') put({ until: w }); else put({}); continue; }
        if (act0.act === 'order' && !act0.lines.length && args.some(a => GOODS.test(conceptOf(a)))) { put({ lines: args.filter(a => GOODS.test(conceptOf(a))).map(a => ({ what: a.ref, qty: a.qty ?? { n: 1 }, mods: a.mods })) }); continue; }
        if (act0.act === 'order' && act0.how && args.every(a => /^place\.|item\.thing/.test(conceptOf(a)))) { put({}); continue; }
        if (act0.act === 'cancel') { put({ lines: args.filter(a => GOODS.test(conceptOf(a))).map(a => ({ what: a.ref, qty: a.qty ?? { n: 1, vague: 'all' as const }, mods: a.mods })) }); continue; }
        if (act0.act === 'dont_know' || act0.act === 'love' || act0.act === 'forgive' || (act0.act === 'apologize' && !c.adv.length) || act0.act === 'thank' || (act0.act === 'help_me' && isRef(a0.ref, 'me'))) { put({}); continue; }
      }
      shut(null); if (args.length && m.set!.acts[0]?.act === 'haggle' && args.some(a => a.money !== undefined)) { out.pop(); out.push({ set: { ...m, set: { ...m.set!, acts: [{ act: 'haggle', offer: args.find(a => a.money !== undefined)!.money, less: true }] } } }); } else out.push({ set: m }); continue;
    }
    if (m.k === 'conj') { if (/if|because/.test(m.q!)) { conj = m.q; continue; } shut(null); conj = m.q; continue; }
    if (m.k === 'det') { if (det === null || m.q !== 'how_many') det = m.q!; if (next?.k === 'count') { i++; const u = next.senses[0].concept; const a = arg(null, kind(u), p.from, m.word + next.word); a.q = 'how_many'; a.unit = u; det = null; if (last && !last.roles.includes('at') && !last.qty && GOODS.test(last.senses[0]?.concept ?? '')) { last.q = 'how_many'; last.unit = u; } else c.args.push(a); } continue; }
    if (m.k === 'adv') { if (m.q === 'not' || m.q === 'cannot') neg = m.q; else c.adv.push(m.q!); continue; }
    if (m.k === 'num') {
      const run = [m]; while (ps[i + 1]?.m.k === 'num' && (ps[i + 1].m.q !== 'half')) run.push(ps[++i].m);
      let n = amount(run); let u = ps[i + 1]?.m; const text = run.map(x => x.word).join('');
      if (u?.k === 'count') { i++; if (ps[i + 1]?.m.q === 'half') { i++; n += 0.5; } } else u = undefined as unknown as Morph;
      const unit = u?.senses[0].concept, mixed = u && u.sys && run[run.length - 1].sys && !/^\d/.test(run[0].word) && u.sys !== run[run.length - 1].sys;
      if (unit === 'number.won') { const a = arg(u, kind('item.money'), p.from, text + '원'); a.money = Math.round(n); add(a); continue; }
      // Which 분: minutes with 이십, people with 두.
      const real: ConceptId | undefined = u?.word === '분' ? (run[run.length - 1].sys === 's' || /^\d/.test(run[0].word) && n > 9 || last?.when ? 'number.minute' : 'number.person') : unit;
      if (real === 'number.oclock' || (real === 'number.minute' && last?.when && !last.roles.length)) {
        if (real === 'number.minute') { const h = last!.when as When & { h?: number; m?: number }; h.m = n; continue; }
        const a = arg(u, kind('number.oclock'), p.from, text + '시'); a.when = { h: Math.floor(n), m: n % 1 ? 30 : 0 } as When; add(a); continue;
      }
      if (real && /number\.(month_of_year|day|hour|minute|month|week|year|night|second|time|years_old|floor|unit|line|school_year)$/.test(real)) { const a = arg(u!, kind(real), p.from, text + u!.word); a.qty = { n, unit: real }; a.num = n; a.unit = real; add(a); continue; }
      const q: Amount = { n, ...(real ? { unit: real } : {}) };
      if (mixed && real) slips.push({ kind: 'number', got: `${text} ${u!.word}`, better: `${u!.sys === 'n' ? '' : ''}${(u!.sys === 'n' ? NATIVE[n] : SINO[n]) ?? n} ${u!.word}`, note: `${u!.word} counts with ${u!.sys === 'n' ? '하나, 둘, 셋' : '일, 이, 삼'}.` });
      else if (u && /^(하나|둘|셋|넷|스물)$/.test(run[run.length - 1].word)) slips.push({ kind: 'number', got: `${text} ${u.word}`, better: `${NATIVE[n] ?? n} ${u.word}`, note: 'Before a counter: 한, 두, 세, 네, 스무.' });
      if (last && !last.roles.some(r => !/only|obj|sub|top|also|by/.test(r)) && (!last.roles.length || !/^(me|you|us)$/.test(last.ref.ref) && !/^place\./.test(conceptOf(last))) && !last.q && !last.qty && !last.when && last.money === undefined && !det) { last.qty = q; last.unit = real; if (real) checkCounter(last, u!, n); }
      else if (ps[i + 1]?.m.k === 'noun' && !ps[i + 1].comma && real) { const a = arg(null, kind('item.thing'), p.from, text); a.qty = q; a.unit = real; a.num = -1; add(a); }
      else { const a = arg(null, real === 'number.person' ? kind('person.person') : kind('item.thing'), p.from, text + (u?.word ?? '')); a.qty = q; a.num = n; a.unit = real; add(a); }
      continue;
    }
    if (m.k === 'time') {
      // 머리 아플 때 먹는 약
      if (/time\.when$/.test(m.senses[0].concept) && /^feeling\./.test(mods[mods.length - 1]?.concept ?? '') && last && /^body\./.test(conceptOf(last))) { mods.pop(); c.args.pop(); mods.push({ concept: conceptOf(last) as ConceptId }); continue; }
      const span = ({ 이틀: 2, 사흘: 3, 나흘: 4, 일주일: 7 } as Record<string, number>)[m.word]; if (span) { const a = arg(m, kind('number.day'), p.from, p.text); a.qty = { n: span, unit: 'number.day' }; a.num = span; a.unit = 'number.day'; add(a); continue; }
      const a = arg(m, kind(m.senses[0].concept), p.from, p.text); if (/time\.(time|when)$/.test(m.senses[0].concept)) { if (det === 'how_many') { a.q = 'how_many'; det = null; } add(a); continue; } a.when = { concept: m.senses[0].concept }; if (det === 'how_many' || det === 'what' || det === 'which') { a.q = det; a.when = undefined; det = null; } add(a); continue;
    }
    if (m.k === 'noun' || m.k === 'x' || m.k === 'pro' || m.k === 'count') {
      if (m.q?.startsWith('dep.')) { if (/before|after|during|for/.test(m.q) && last) { last.rel = m.q; last.when = { concept: m.q.replace('dep', 'time') as ConceptId }; } continue; }
      if (m.senses[0]?.concept === 'item.thing' && mods.length === 0 && det === null && last && !last.roles.length && /^(me|us|you)$/.test(last.ref.ref)) { last.poss = last.ref; last.ref = kind('item.thing', { of: last.poss }); continue; }
      let ref: Ref = m.k === 'pro' && m.q === 'me' ? { ref: 'me' } : m.q === 'you' ? { ref: 'you' } : m.k === 'pro' && m.q === 'us' ? { ref: 'us' } : m.k === 'pro' && HERE[m.q!] ? kind('item.thing', { near: HERE[m.q!] }) : m.k === 'pro' && m.q === 'them' ? kind('person.person', { near: 'there' }) : m.k === 'pro' ? { ref: 'unknown', text: m.word } : world.ref(m, ctx) ?? (m.senses[0] ? kind(m.senses[0].concept) : { ref: 'unknown', text: m.word });
      if (m.k === 'x' && ref.ref === 'unknown') {
        const w = english(m.word) ?? guess(m.word);
        if (w) { ref = kind(w.sense.concept); slips.push({ kind: w.en ? 'word' : 'spelling', got: m.word, better: w.word, note: w.en ? `In Korean, ${w.word}.` : `Did you mean ${w.word}?` }); blur += w.en ? 0.25 : 0.12; const a = arg({ ...m, senses: [w.sense], word: w.word }, ref, p.from, p.text); add(a); continue; }
        // Followed by 씨 or 님, or in "I am X", an unknown word is a name.
        if (next?.k !== 'sfx' && next?.k !== 'be' && !/이라고|라고/.test(ps[i + 1]?.text ?? '')) lost.push(m.word);
      }
      if (m.k === 'pro' && m.word === '저' && ps[i + 1]?.m.verb?.adj && ps[i + 2]?.m.end?.use === 'of') { det = 'yonder'; continue; }
      if (/food\.extra|quality\.large/.test(m.senses[0]?.concept ?? '') && last && GOODS.test(conceptOf(last))) { last.mods.push({ concept: 'quality.large' }); if (next?.k === 'part') i++; continue; }
      const a = arg(m, ref, p.from, p.text); a.comma = p.comma; if (m.k === 'pro' && m.q!.startsWith('q.')) a.q = m.q!.slice(2);
      // 제가, 이게, 난, 뭘: pronouns with their particle inside.
      if (m.k === 'pro') { const r = /^(제가|내가|네가|니가|이게|그게|저게|누가)$/.test(m.word) ? 'sub' : /^(난|전|넌|이건|그건|저건)$/.test(m.word) ? 'top' : /^뭘$/.test(m.word) ? 'obj' : null; if (r) a.roles.push(r); }
      const con = m.senses[0]?.concept ?? '';
      // 학교 앞, 약국 옆: a side of something.
      if (last && !last.roles.length && !p.comma && /^place\.(front|back|side|inside|outside|top|below|between|near|across|middle|left|right)$/.test(con) && !GOODS.test(conceptOf(last))) { last.rel = con; continue; }
      if (last && !last.roles.length && !p.comma && last.ref.ref !== 'unknown' && (/^(me|you|us)$/.test(last.ref.ref) || (/^(family|person)\./.test(conceptOf(last)) && /^(family|person|topic|item)\./.test(con)))) { c.args.pop(); a.poss = last.ref; }
      const pend = c.args[c.args.length - 1]; if (pend?.num === -1) { c.args.pop(); a.qty = pend.qty; a.unit = pend.unit; }
      if (last && !last.roles.length && /^place\.(korea|usa|uk|france|japan|china|italy|india|vietnam|germany|spain|mexico)$/.test(conceptOf(last)) && /^(food|topic|drink)\./.test(con)) { c.args.pop(); a.poss = last.ref; }
      const v = VERBAL.get(m.word); if (v) a.verbal = v; add(a);
      if (con === 'place.exit' && a.num === undefined && c.args[c.args.length - 2]?.num) { a.qty = c.args[c.args.length - 2].qty; c.args.splice(-2, 1); }
      continue;
    }
    if (m.k === 'sfx') { if (last && m.word !== '들') { last.m = { ...last.m!, word: last.text + (m.word === '님' ? '님' : '') }; if (last.ref.ref === 'unknown') last.ref = kind('person.person', { name: last.text }); } continue; }
    if (m.k === 'part') {
      if (m.role === 'yo') { c.yo = true; if (!next || ps[i + 1].comma) { } continue; }
      if (!last) { if (c.adv.length || c.pred) continue; continue; }
      if (m.role === 'without' && m.word === '말고') { c.args.pop(); rather = last; continue; }
      if (m.role === 'without') { c.args.pop(); const host = c.args[c.args.length - 1], q = { concept: (last.senses[0]?.concept ?? 'item.thing') as ConceptId, not: true }; if (host) host.mods.push(q); else mods.push(q); continue; }
      if (m.role === 'of') { c.args.pop(); poss = last.ref.ref === 'kind' || last.ref.ref === 'unknown' ? last.ref : last.ref; continue; }
      last.roles.push(m.role!); if (m.role === 'about' && last.qty) { last.qty.vague = undefined; last.roles.pop(); } continue;
    }
    if (m.k === 'be') {
      const e = m.end!; c.be = true; c.pred = { ...blank(null, 'act.be'), not: false, hon: !!m.fix?.hon, past: !!m.fix?.past, use: e.use, end: e.id, level: e.level };
      if (e.use === 'of') { const a = c.args.pop(); if (a) mods.push({ concept: a.senses[0]?.concept ?? 'quality.so' }); c.pred = null; c.be = false; continue; }
      // ㄹ 거예요 after a verb is folded below; a bare 거예요 is "it is a thing".
      shut(e.use === 'link' ? e.id : null); continue;
    }
    if (m.k === 'verb') {
      const f = fold(ps, i, neg); i = f.i; neg = null; let v = f.p;
      // 공부를 해요, 전화 좀 해 주세요
      if (v.concept === 'aux.cannot') { v = { ...v, concept: 'act.do', cannot: true }; }
      const talked = c.args.find(a => /topic\.(korean|english|french|language)/.test(conceptOf(a))); if (talked && /^act\.(do|do_well)$/.test(v.concept) && !(v.concept === 'act.do_well' && v.end === 'neyo')) v = { ...v, concept: 'act.speak', v: { ...v.v!, frame: 'n' } };
      if (/^(하다|못하다)$/.test(v.v?.dict ?? '') && v.concept === 'act.do') { const a = c.args[c.args.length - 1]; if (a?.verbal && !a.q && (a.roles.every(r => /obj|only|also|top/.test(r)))) { c.args.pop(); v = { ...v, concept: a.verbal, v: { ...v.v!, frame: 'n' } }; } }
      if (f.of) {
        if (ps[i + 1]?.m.q === 'dep.since') { i++; while (ps[i + 1]?.m.k === 'part') i++; c.pred = { ...v, use: 'link', past: true }; shut('since'); continue; }
        // A clause before a noun: 안 매운 거, 창문 있는 방, 어제 산 옷
        if (/^act\.(go|come|ride)$/.test(v.concept)) { const at = c.args.findIndex(a => /^place\./.test(conceptOf(a)) || a.ref.ref === 'place'); if (at >= 0) { way = c.args[at].ref; c.args.splice(at, 1); } }
        if (v.concept === 'act.enter' && c.args.length && GOODS.test(conceptOf(c.args[c.args.length - 1]))) { const a = c.args.pop()!; mods.push({ concept: conceptOf(a) as ConceptId, ...(v.not || v.cannot ? { not: true } : {}) }); if (!ps[i + 1]) add(arg(null, kind('item.thing'), p.from, p.text)); continue; }
        const inner = c.args.filter(a => a.roles.includes('sub') || (/^act\.(exist|not_exist)$/.test(v.concept) && (a.roles.includes('at') || a.rel) && /^place\./.test(conceptOf(a))) || (v.v && /act\.(exist|not_exist)/.test(v.concept) && !a.roles.length && !a.when)); c.args = c.args.filter(a => !inner.includes(a));
        if (/act\.(exist|not_exist)/.test(v.concept) && inner.length) for (const a of inner) if (a.ref.ref === 'place' || (a.ref.ref === 'kind' && a.ref.name)) poss = a.ref; else mods.push({ concept: (a.senses[0]?.concept ?? 'item.thing'), ...(v.concept === 'act.not_exist' || v.not ? { not: true } : {}) });
        else { const less = c.adv.indexOf('degree.less'); if (less >= 0) c.adv.splice(less, 1); mods.push({ concept: v.concept, ...(v.not || v.cannot || less >= 0 ? { not: true } : {}) }); } 
        if (/^act\.(leave_out|put_in)$/.test(v.concept)) { const a = c.args.pop(); if (a) { mods.pop(); mods.push({ concept: a.senses[0]?.concept ?? 'item.thing', ...(v.concept === 'act.leave_out' || v.not ? { not: true } : {}) }); } }
        if (!ps[i + 1]) { add(arg(null, kind('item.thing'), p.from, p.text)); } continue;
      }
      if (/^act\.leave_out$/.test(v.concept) && v.end === 'go' && c.args.length) {
        const out_ = c.args.pop()!, host = c.args[c.args.length - 1], q = { concept: (out_.senses[0]?.concept ?? 'item.thing') as ConceptId, not: true }; if (host) host.mods.push(q); else { const before = out[out.length - 1]; void before; mods.push(q); } continue;
      }
      if (v.end === 'adv' && v.v?.adj) { const less = c.adv.indexOf('degree.less'); if (less >= 0) c.adv.splice(less, 1); c.adv.push((v.not || less >= 0 ? '-' : '') + v.concept); continue; }
      if (mods.length && !c.args.length && /act\.(give|do|make)/.test(v.concept)) add(arg(null, kind('item.thing', { near: 'there' }), p.from, ''));
      c.pred = v; shut(v.use === 'link' ? v.end : null); continue;
    }
  }
  if (mods.length && !c.args.length) add(arg(null, kind('item.thing'), 0, '')); if (rather) c.args.push(rather);
  shut(null); return { out, lost };
}
const NATIVE: Record<number, string> = { 1: '한', 2: '두', 3: '세', 4: '네', 5: '다섯', 6: '여섯', 7: '일곱', 8: '여덟', 9: '아홉', 10: '열', 20: '스무' }, SINO: Record<number, string> = { 1: '일', 2: '이', 3: '삼', 4: '사', 5: '오', 6: '육', 7: '칠', 8: '팔', 9: '구', 10: '십' };
let slips: Slip[] = [], blur = 0, wants: Line['mods'] = [];
/** 책 두 마리: understood, but a book is 권. 개 is what people say at any counter, so it only stands out for people, animals and things with a counter everybody uses. */
function checkCounter(a: Arg, u: Morph, n: number): void {
  const s = a.senses[0], want = s?.count, got = u.senses[0].concept; if (!s || !want || got === want || !GOODS.test(s.concept) && !/^(person|family|job)\./.test(s.concept)) return; const w = COUNTER.get(want); if (!w) return;
  if (/^(person|family|job)\./.test(s.concept)) { if (got === 'number.person') return; } else if (got === 'number.piece') { if (!/number\.(person|animal|book|garment|pair|vehicle)$/.test(want)) return; }
  else if (/number\.(box|pack|bag|kg|gram|kind|portion|cup|bottle|can|bowl|litre|plate|board|slice|bunch|geun|head|time)$/.test(got) || (got === 'number.sheet' && /pancake|seaweed|bread|toast|ham|cheese|pizza|towel|blanket|bedding|paper/.test(s.concept + want))) return;
  slips.push({ kind: 'counter', got: u.word, better: w.word, note: `${a.m?.word ?? s.en} is counted in ${w.word}: ${w.sys === 'n' ? NATIVE[n] ?? n : n} ${w.word}.` });
}
const ENG = new Map<string, { word: string; sense: Sense }>();
for (const n of NOUNS) for (const w of n.sense.en.toLowerCase().split(/, /)) if (!ENG.has(w)) ENG.set(w, { word: n.word, sense: n.sense });
const english = (w: string): { word: string; sense: Sense; en: true } | null => { const k = w.toLowerCase(), h = ENG.get(k) ?? ENG.get(k.replace(/s$/, '')); return h ? { ...h, en: true } : null; };
const guess = (w: string): { word: string; sense: Sense; en: false } | null => {
  if (!/^[가-힣]{2,}$/.test(w)) return null; let best: (typeof NOUNS)[number] | null = null, word = '', d = w.length > 3 ? 1.7 : 1.05;
  for (const n of NOUNS) for (const a of n.all) { if (a.length < 2 || Math.abs(a.length - w.length) > 1) continue; const x = apart(a, w, 2); if (x < d) { d = x; best = n; word = a; } }
  return best && { word, sense: best.sense, en: false };
};

const blank = (v: Verb | null, concept: ConceptId): Pred => ({ v, concept, not: false, cannot: false, can: false, want: false, ben: false, humble: false, try_: false, must: false, may: false, dont: false, future: false, hon: false, past: false, use: 'say', end: 'yo' });
/** Verb, ending and the helpers after it: 먹어 보고 싶어요, 안 가도 돼요, 도와줄 수 있어요. */
function fold(ps: Piece[], i: number, neg: 'not' | 'cannot' | null): { p: Pred; i: number; of: boolean } {
  const m = ps[i].m, p = blank(m.verb!, m.verb!.concept); if (neg === 'not') p.not = true; if (neg === 'cannot') p.cannot = true;
  if (/^(들다|듣다|들어가다)$/.test(m.verb!.dict) && ps[i + 1]?.m.end?.id === 'a' && ps[i + 2]?.m.verb?.dict === '있다') { p.concept = 'act.be_in'; p.v = { ...m.verb!, concept: 'act.be_in', adj: false, frame: 'x' }; }
  // Verbs written alike: 싸다 (cheap, wrap), 드세요 (eat, hold), 들어 드리다 (carry, hear).
  const e0 = ps[i + 1]?.m.end, d0 = m.verb!.dict, be0 = (concept: ConceptId, adj = false) => { p.concept = concept; p.v = { ...m.verb!, concept, adj, frame: adj ? 'a' : '' }; };
  if (d0 === '싸다' && !(e0?.id === 'a' && /^(주다|가다)$/.test(ps[i + 2]?.m.verb?.dict ?? ''))) be0('quality.cheap', true); if (/^(들다|듣다)$/.test(d0) && (e0?.id === 'seyo' || ps[i + 1]?.m.fix?.hon) && !ps.slice(0, i).some(q => /^(item\.(bag|luggage|box|suitcase)|topic\.(music|story|news|class))/.test(q.m.senses[0]?.concept ?? ''))) be0('act.eat'); if (d0 === '돌아가다' && ps[i + 1]?.m.fix?.hon && ps[i + 1]?.m.fix?.past && !ps.slice(0, i).some(q => q.m.role === 'at' || q.m.role === 'by')) be0('act.die'); if (/^(들다|듣다)$/.test(d0) && /^(주다|드리다)$/.test(ps[i + 2]?.m.verb?.dict ?? '')) be0('act.carry');
  if (d0 === '쓰다' && ps.slice(0, i).some(q => /^(food|drink|item\.medicine)/.test(q.m.senses[0]?.concept ?? '')) && e0?.id !== 'a') be0('quality.bitter', true); if (d0 === '부르다' && ps[i - 1] && ps.slice(0, i).some(q => /^배$/.test(q.m.word))) be0('feeling.full', true); if (d0 === '없다' && e0?.id === 'a' && ps[i + 2]?.m.verb?.dict === '지다') be0('act.disappear');
  if (/드리다$/.test(m.verb!.dict)) p.humble = true; if (/..(주다|드리다)$/.test(m.verb!.dict)) p.ben = true; if (/..주다$/.test(m.verb!.dict)) p.ben = true; if (/드시|주무시|말씀하시|계시|돌아가시|잡수/.test(m.verb!.dict)) p.hon = true;
  let e = ps[i + 1]?.m; i++; const take = (e: Morph | undefined) => { if (!e?.end) return; p.use = e.end.use; p.end = e.end.id; if (e.end.level) p.level = e.end.level; if (e.fix?.hon) p.hon = true; if (e.fix?.past) p.past = true; if (e.fix?.gess) p.future = true; }; take(e);
  for (;;) {
    const a = ps[i + 1]?.m, id = e?.end?.id; if (!a || !e?.end) break;
    // 만나기로 했어요: what was agreed.
    if (id === 'gi' && a.role === 'by' && ps[i + 2]?.m.verb?.dict === '하다') { i += 3; e = ps[i]?.m; take(e); p.past = false; p.future = true; continue; }
    if (a.k === 'verb') {
      const d = a.verb!.dict; let hit = true;
      if (id === 'a' && /^(주다|드리다)$/.test(d)) { p.ben = true; if (d === '드리다') p.humble = true; } else if (id === 'a' && d === '보다') p.try_ = true; else if (id === 'a' && d === '보이다') p.seem = true; else if (id === 'a' && /^(버리다|놓다|두다|있다|계시다|지다)$/.test(d) && !/^(가다|오다)$/.test(m.verb!.dict)) { }
      else if (id === 'go' && d === '싶다') p.want = true; else if (id === 'go' && /^(있다|계시다)$/.test(d) && !m.verb!.adj) { p.prog = true; }
      else if (id === 'ji' && d === '않다') p.not = true; else if (id === 'ji' && d === '못하다') p.cannot = true; else if (id === 'ji' && d === '말다') p.dont = true;
      else if (id === 'must' && /^(하다|되다)$/.test(d)) p.must = true; else if (id === 'even' && /^(되다|괜찮다|좋다)$/.test(d)) p.may = true;
      else if (id === 'if' && d === '되다') { if (ps[i].m === e && negBefore(ps, i)) p.dont = true; else p.may = true; } else if (id === 'if' && d === '좋다') p.want = true;
      else if (id === 'to' && d === '하다') p.future = true; else hit = false;
      if (!hit) break; i++; e = ps[i + 1]?.m; i++; take(e); continue;
    }
    if (id === 'even' && a.k === 'set' && /괜찮/.test(a.word)) { p.may = true; p.use = 'say'; p.level = a.set!.level as Level; i++; break; }
    if (id === 'if' && a.k === 'adv' && a.q === 'not' && ps[i + 2]?.m.verb?.dict === '되다') { p.dont = true; i += 3; e = ps[i]?.m; take(e); continue; }
    if (e.end.use === 'of') {
      const b = ps[i + 2]?.m, part = b?.k === 'part' ? 1 : 0, v = ps[i + 2 + part]?.m;
      if (a.q === 'dep.can' && v?.verb && /^(있다|없다)$/.test(v.verb.dict)) { if (v.verb.dict === '있다') p.can = true; else p.cannot = true; i += 3 + part; e = ps[i]?.m; take(e); continue; }
      if (a.q === 'dep.knowhow' && v?.verb && /^(알다|모르다)$/.test(v.verb.dict)) { if (v.verb.dict === '알다') p.can = true; else p.cannot = true; i += 3 + part; e = ps[i]?.m; take(e); continue; }
      if (a.q === 'dep.once' && v?.verb && /^(있다|없다)$/.test(v.verb.dict)) { p.past = true; if (v.verb.dict === '없다') p.not = true; i += 3 + part; e = ps[i]?.m; take(e); p.past = true; continue; }
      if (a.senses[0]?.concept === 'item.thing' && b?.k === 'be' && /^(will_|now|did)$/.test(id ?? '') && !p.v?.adj) { if (id === 'will_') p.future = true; if (id === 'did') p.past = true; i += 2; e = b; const was = p.past; take(b); p.past = was; break; }
      if (a.senses[0]?.concept === 'item.thing' && b?.verb?.concept === 'quality.same') { p.past ||= id === 'did' && !p.v?.adj; const soon = id === 'will_'; if (soon) p.guess = true; i += 3; e = ps[i]?.m; const was = p.past; take(e); p.past = was; continue; }
    }
    break;
  }
  return { p, i, of: p.use === 'of' };
}
const negBefore = (ps: Piece[], i: number) => ps[i + 1]?.m.q === 'not';

// ---------- From clauses to acts ----------
interface Mood { level: Manner['level']; hon: boolean; courtesy: number; warmth: number; address?: string }

/** The few English words everybody knows, said alone. */
const ENGLISH: Record<string, string> = { hello: '안녕하세요', hi: '안녕하세요', hey: '안녕하세요', 'good morning': '안녕하세요', 'good evening': '안녕하세요', 'thank you': '감사합니다', thanks: '감사합니다', 'thank you very much': '감사합니다', sorry: '미안합니다', 'excuse me': '저기요', yes: '네', no: '아니요', bye: '안녕히 계세요', goodbye: '안녕히 계세요', help: '도와주세요' };
export function parse(text: string, ctx: HearContext, world: World): Meaning {
  slips = []; blur = 0; wants = [];
  const acts: Act[] = [], lost: string[] = [], levels: Level[] = []; let courtesy = 0, warmth = 0, address: string | undefined, sets = false;
  let t = text.trim().replace(/[“”"‘’']/g, '').replace(/…/g, '. ');
  if (/[ㅋㅎ]{2,}|\^\^|:\)|♡|♥/.test(t)) warmth += 0.2; if (/ㅠ|ㅜ/.test(t)) warmth += 0.05; t = t.replace(/[ㅋㅎㅠㅜ]{2,}|\^\^|:\)|[♡♥]/g, ' ').trim();
  { const w = t.toLowerCase().replace(/[.?!,~]+/g, ' ').replace(/ +/g, ' ').trim(), k = ENGLISH[w]; if (k) { slips.push({ kind: 'word', got: text.trim(), better: k, note: `In Korean, “${k}”.` }); t = k; } }
  if (/[a-z]/i.test(t) && !/[가-힣]/.test(t)) t = latin(t, world, slips);
  t = t.replace(/^\s*(?:(?:아+|자|음+|어+|에이|오|와|우와|헐|엄|저)\s*[,…]+\s*)+/, '').replace(/([.?!]\s*)(?:(?:아+|자|음+|어+)\s*,\s*)+/g, '$1');
  const sentences = t.split(/(?<=[.?!~])\s*|\n+/).map(s => s.trim()).filter(s => /[\p{L}\p{N}]/u.test(s) || /^\?+$/.test(s));
  for (const s of sentences) {
    const question = /\?\s*$/.test(s), body = s.replace(/[.?!~]+/g, ' ').trim(); if (!body) continue;
    const ps = analyze(body, world.trie); for (const p of ps) slips.push(...p.slips);
    const r = clauses(ps, ctx, world, question); lost.push(...r.lost);
    const list = r.out, had = acts.length; let because: Prop | undefined, goal: Prop | undefined, ifs: Prop | undefined;
    // 걸어서 얼마나 걸려요, 시장에 가려면 어떻게 가야 돼요: the first half only says how or where to.
    for (let i = 0; i < list.length - 1; i++) { const a = list[i], b = list[i + 1]; if ('set' in a || 'set' in b || !a.pred || !b.pred) continue;
      if (a.link === 'seo' && /^act\.(walk|run)$/.test(a.pred.concept) && b.args.some(x => x.q)) { b.args.unshift(...a.args); b.foot = true; list.splice(i--, 1); }
      else if (a.link === 'iftry' && /^act\.(go|come|arrive|enter)$/.test(a.pred.concept) && b.args.some(x => x.q === 'how' || x.q === 'where') && /^act\.(go|do|ride|become)$/.test(b.pred.concept)) { b.args.unshift(...a.args.filter(x => !x.q)); if (b.args.some(x => x.q === 'how')) b.pred = { ...b.pred, v: a.pred.v, concept: 'act.go', must: false, may: false }; list.splice(i--, 1); }
      else if (/^(since|whether)$/.test(a.link ?? '') && /^(act\.(become|pass)|quality\.old)$/.test(b.pred.concept)) { if (b.pred.concept === 'quality.old') b.adv.push('time.long'); b.args.unshift(...a.args); b.pred = { ...a.pred, use: b.pred.use, end: b.pred.end, level: b.pred.level, hon: b.pred.hon, past: true }; list.splice(i--, 1); }
      else if (/^act\.die$/.test(b.pred.concept) && b.pred.future && !b.args.length && /^(feeling|quality)\./.test(a.pred.concept)) { a.pred.level = b.pred.level; a.link = null; list.splice(i + 1, 1); }
      else if (a.link === 'whether' && !a.args.some(x => x.q) && /^act\.(know|not_know|inform|say)$/.test(b.pred.concept)) a.q = true;
    }
    let skip = -1, visit: Ref | null = null;
    list.forEach((c, i) => {
      if (i === skip) { if ('set' in c) { courtesy += c.set.set!.courtesy; if (c.set.set!.level !== 'unmarked') levels.push(c.set.set!.level); } else if (c.pred?.level) { levels.push(c.pred.level); if (c.pred.hon || c.pred.ben) courtesy += 0.25; } return; }
      if ('set' in c) {
        const set = c.set.set!; sets = true; if (set.level !== 'unmarked') levels.push(set.level); courtesy += set.courtesy; warmth += set.warmth;
        const made = setActs(c.set, set.acts, ctx, question, acts, because); because = undefined; for (const a of made) push(a); return;
      }
      // 마이클이라고 해요: the name was said in the clause before.
      const was = list[i - 1]; if (was && !('set' in was) && was.link === 'quote' && c.pred && !c.args.length && /^act\.(do|say|call)$/.test(c.pred.concept)) { if (c.pred.level) levels.push(c.pred.level); return; }
      if (c.pred?.level) levels.push(c.pred.level); else if (c.yo) levels.push('polite');
      if (c.pred?.hon) courtesy += 0.2; if (c.adv.includes('degree.little') && !c.link) courtesy += 0.15; if (c.adv.includes('perhaps')) courtesy += 0.15; if (c.adv.includes('please')) courtesy += 0.1; if (c.pred?.humble) courtesy += 0.15;
      if (c.pred?.ben) courtesy += 0.1; if (c.pred?.future && c.pred.hon) courtesy += 0.2;
      for (const a of c.args) { const w = a.m?.word ?? ''; if (a.ref.ref === 'you' && !a.roles.includes('of')) { address = w; if (/^(너|네|니|넌|네가|니가)$/.test(w)) levels.push('casual'); if (w === '당신') { courtesy -= 0.3; slips.push({ kind: 'register', got: '당신', better: '', note: '당신 sounds confrontational. Use a name with 씨, a title, or nothing.' }); } } if (a.m?.k === 'pro' && a.m.q === 'me' && /^(나|내가|난)$/.test(w) && levels.length === 0 && !c.pred?.level) levels.push('casual'); if (/^(사장님|선생님|기사님|이모|언니|오빠|형|누나|아저씨|아주머니|할머니|할아버지|어머님|아버님)$/.test(w) && !a.roles.length && !a.verbal && i === 0 && (c.args.length > 1 || c.pred || !question)) address = w; }
      const nextC = list[i + 1], after = nextC && 'set' in nextC ? nextC.set.set!.acts[0]?.act : nextC && nextC.pred?.concept === 'act.thank' ? 'thank' : nextC && nextC.pred?.concept === 'act.apologize' ? 'apologize' : null;
      // 어디 있는지 아세요?, 몇 시인지 몰라요: the question sits inside.
      const inner = c.link === 'whether' && (!nextC || 'set' in nextC && /dont_know|repair/.test(after ?? '') || !('set' in nextC) && /^act\.(know|not_know|inform|say|ask|show|see)$/.test(nextC.pred?.concept ?? '')); if (inner) skip = i + 1;
      const ends = !nextC || c.args.some(a => a.q) || !('set' in nextC) && nextC.conj === 'or', made = interpret(c, ctx, slips, inner || question && ends, acts, address, /^(seo|nikka_|neura)$/.test(c.link ?? '') && /^(thank|apologize)$/.test(after ?? ''));
      if (c.link && nextC && !('set' in nextC) || c.link && /seo|nikka_|neura/.test(c.link) && nextC) {
        const prop = made.map(a => ('prop' in a && a.prop ? a.prop : null)).find(Boolean) ?? undefined;
        if (/^(seo|nikka_|neura)$/.test(c.link!) && prop && !/act\.(go|come)$/.test(prop.pred)) { because = prop; return; }
        // 신고하러 왔어요, 진료 받으러 왔어요: what one came for.
        if (c.link === 'to' && 'pred' in nextC && nextC.pred && nextC.pred.concept === 'act.come' && nextC.pred.past) { if (JSON.stringify(made).includes('body.checkup')) { push({ act: 'tell', prop: { pred: 'feeling.sick', who: { ref: 'me' } } }); skip = i + 1; return; } if (made.some(a => a.act !== 'tell' && a.act !== 'ask')) { made.forEach(push); skip = i + 1; return; } }
        // 놀러 오세요: come and see us.
        if (c.link === 'to' && /^act\.(play|see|eat|look_around)$/.test(c.pred?.concept ?? '') && 'pred' in nextC && nextC.pred?.concept === 'act.come' && (nextC.pred.end === 'seyo' || nextC.pred.end === 'a' && nextC.pred.level === 'casual') && !nextC.pred.past) { visit = c.args.find(a => /^place\./.test(conceptOf(a)) || a.ref.ref === 'place')?.ref ?? kind('place.home', { of: { ref: 'me' } }); return; }
        if (c.link === 'to' && prop && 'pred' in nextC && nextC.pred && /^act\.(go|come)$/.test(nextC.pred.concept)) { goal = prop; return; }
        if (c.link === 'if' && prop) { ifs = { ...prop, mode: 'if' }; return; }
        if (c.link === 'seo' && prop && /act\.(go|come)$/.test(prop.pred)) { because = prop; return; }
        if (c.link === 'go' && prop && c.pred && !c.args.length && !GOODS.test(prop.pred) && made[0].act === 'tell' && /act\.(eat|drink|ride)/.test(prop.pred)) return;
      }
      if (visit) { const at = made.map(a => ('prop' in a ? a.prop?.to ?? a.prop?.where : undefined)).find(Boolean), when_ = made.map(a => ('prop' in a ? a.prop?.when : undefined)).find(Boolean); push({ act: 'invite', prop: { pred: 'act.come', who: { ref: 'you' }, to: at ?? visit, ...(when_ ? { when: when_ } : {}) } }); visit = null; return; }
      if (goal) { for (const a of made) if ('prop' in a && a.prop) { const { who, tense, mode, when, not, to } = a.prop; a.prop = { ...goal, ...(who ? { who } : {}), ...(tense ? { tense } : {}), ...(mode ? { mode } : {}), ...(when ? { when } : {}), ...(not ? { not } : {}), ...(to ? { where: to } : {}) }; } goal = undefined; }
      for (const a of made) { if ('prop' in a && a.prop && because && !a.prop.because) { a.prop = { ...a.prop, because }; because = undefined; } else if ('prop' in a && a.prop && ifs) { a.prop = { ...a.prop, because: ifs }; ifs = undefined; } else if ((a.act === 'apologize' || a.act === 'thank') && because) { a.for = because; because = undefined; } else if (a.act === 'decline' && because) { a.why = because; because = undefined; } push(a); }
    });
    if (because) push({ act: 'tell', prop: because }); if (ifs) push({ act: 'tell', prop: ifs });
    if (acts.length === had && question && /^(네|예|응|어)$/.test(body)) push({ act: 'repair', want: 'repeat' });
  }
  if (/^\s*(네|예|응|어)\s*\?+\s*$/.test(text)) { acts.length = 0; acts.push({ act: 'repair', want: 'repeat' }); }
  function push(a: Act): void {
    const p = acts[acts.length - 1]; if (a.act === 'apply' && p?.act === 'apply') return;
    if (a.act === 'order' && p?.act === 'order') { p.lines.push(...a.lines); if (a.how) p.how = a.how; return; }
    if (a.act === 'pay' && p?.act === 'pay') { Object.assign(p, a); return; } if (a.act === 'pay' && p?.act === 'ask_bill') { acts[acts.length - 1] = a; return; } if (a.act === 'ask_bill' && p?.act === 'pay') return;
    // 네, 네. and 아니요, 괜찮아요. stay two acts only when they differ.
    if (p && JSON.stringify(p) === JSON.stringify(a)) return; if (a.act === 'call' && acts.some(x => x.act === 'call')) return; acts.push(a);
  }
  // 두 병 더 주세요, 얼마예요?: what was left out is the last thing talked about.
  for (const a of acts) {
    if (a.act === 'order') for (const l of a.lines) if (l.what.ref === 'kind' && l.what.concept === 'item.thing' && !l.what.near && !l.what.of && !l.mods.some(m => m.concept !== 'quality.more')) { const g = lastGoods(ctx, false); if (g && (!l.qty.unit || /number\.(cup|bottle|can|bowl|plate|portion|pack|bag|box|kg)$/.test(l.qty.unit) && /^(food|drink)\./.test((g as { concept?: string }).concept ?? '') || l.qty.unit === 'number.piece' || COUNT_OF.get((g as { concept?: ConceptId }).concept ?? 'item.thing') === l.qty.unit)) l.what = g; }
    if (a.act === 'ask_price' && !a.what) { const g = lastGoods(ctx, true); if (g) a.what = g; }
  }
  const real = acts.filter(a => a.act !== 'call'), rude = acts.some(a => a.act === 'insult');
  const casual = levels.filter(l => l === 'casual').length, high = levels.length - casual;
  const level: Manner['level'] = !levels.length ? 'unmarked' : casual > high ? 'casual' : levels.filter(l => l === 'formal').length > high / 2 ? 'formal' : 'polite';
  if (level === 'casual' && real.some(a => a.act === 'order' || a.act === 'request')) courtesy -= 0.3;
  if (level === 'casual' && ctx.listener && !world.casualIsFine(ctx)) { const e = levelFix(text); if (e) slips.push({ kind: 'register', got: text.trim(), better: e, note: 'Said to a stranger or an elder, this sounds curt. End it in 요.' }); }
  const words = Math.max(1, t.split(/\s+/).length), missed = lost.length / words;
  let clarity = acts.length ? 1 - missed * 0.8 - blur - slips.filter(s => s.kind === 'spelling').length * 0.05 - slips.filter(s => s.kind === 'number' || s.kind === 'particle' || s.kind === 'counter').length * 0.03 : 0;
  if (acts.length && acts.every(a => a.act === 'tell' && a.prop.pred === 'act.be' && isRef(a.prop.what, 'unknown'))) clarity = Math.min(clarity, 0.3);
  if (!sets && lost.length && acts.every(a => a.act === 'tell')) clarity = Math.min(clarity, 0.5);
  const clamp = (n: number, a = -1) => Math.round(Math.max(a, Math.min(1, n)) * 100) / 100;
  return { acts: clarity <= 0.05 ? [] : acts, manner: { level, courtesy: clamp(rude ? -1 : courtesy), warmth: clamp(warmth), ...(address ? { address } : {}) }, clarity: clamp(clarity, 0), slips: slips.filter((s, i) => slips.findIndex(x => x.got === s.got && x.better === s.better) === i), lost, ...(wants.length && acts.some(a => a.act === 'rent' || a.act === 'ask_price') ? { wants } : {}) };
}
/** The thing last named: by anyone, or only by the other person when it was offered and not yet ordered. */
function lastGoods(ctx: HearContext, offered: boolean): Ref | null {
  for (let i = ctx.before.length - 1; i >= 0; i--) {
    const u = ctx.before[i], mine = u.by === ctx.speaker.id; for (const a of [...u.meaning.acts].reverse()) {
      if (offered && mine && a.act === 'order') return null;
      const r = a.act === 'order' ? a.lines[a.lines.length - 1]?.what : a.act === 'ask_price' ? a.what : (a.act === 'offer' || a.act === 'tell' || a.act === 'ask') ? a.prop.what : undefined;
      if (r?.ref === 'item' || (r?.ref === 'kind' && GOODS.test(r.concept) && r.concept !== 'item.thing')) return offered && mine ? null : r;
    }
  }
  return null;
}
function levelFix(text: string): string | null {
  const s = text.trim().replace(/[.!~]+$/, ''); if (/(요|니다|니까|세요)$/.test(s.replace(/\?$/, ''))) return null;
  if (/안녕\??$/.test(s)) return s.replace(/안녕(\??)$/, '안녕하세요$1'); if (/고마워$|미안해$|사랑해$|좋아$|싫어$|줘$|해$|[어아와워여봐]$|[ᆯㄹ]?래$|지$|네$|게$|까$/.test(s.replace(/\?$/, ''))) return s.replace(/(\??)$/, '요$1').replace(/줘요$/, '주세요'); if (/야$/.test(s)) return s.replace(/야$/, '예요'); return null;
}
/** Text typed in Latin letters: a Korean keyboard left in English, or romanized Korean. */
function latin(t: string, world: World, slips: Slip[]): string {
  const score = (s: string) => { let n = 0, bad = 0; for (const part of s.split(/[.?!~]+/)) if (part.trim()) for (const p of analyze(part, world.trie)) { n += p.to - p.from; if (p.m.k === 'x') bad += p.to - p.from; if (p.slips.length) bad += 0.6; } return bad / Math.max(1, n); };
  const keys = fromKeys(t), rom = t.replace(/[a-z]+/gi, w => { const l = w.toLowerCase(), other = /ng[aeiouwy]/.test(l) ? fromRoman(w, true) : null; if (!ROMAN[l] && fits(other, world) && !fits(fromRoman(w), world)) return other!; return ROMAN[l] ?? (english(l) && !fits(fromRoman(w), world) ? w : fromRoman(w) ?? w); });
  const a = /[ㄱ-ㅎㅏ-ㅣ]/.test(keys) ? 9 : score(keys), b = score(rom), best = Math.min(a, b);
  if (best > 0.65) return t; const out = a < b ? keys : rom; if (a >= b) slips.push({ kind: 'spelling', got: t, better: out, note: 'In Hangul.' }); return out;
}
const fits = (w: string | null, world: World) => !!w && !analyze(w, world.trie).some(p => p.m.k === 'x');
const ROMAN: Record<string, string> = { kimbap: '김밥', gimbap: '김밥', kimchi: '김치', bibimbap: '비빔밥', bulgogi: '불고기', soju: '소주', ne: '네', nae: '네', ye: '예', ani: '아니', aniyo: '아니요', anio: '아니요', annyeong: '안녕', annyong: '안녕', annyonghaseyo: '안녕하세요', anyoung: '안녕', anyeonghaseyo: '안녕하세요', annyeonghaseyo: '안녕하세요', kamsahamnida: '감사합니다', gamsahamnida: '감사합니다', kamsamnida: '감사합니다', gomawo: '고마워', gomawoyo: '고마워요', mianhae: '미안해', mianhaeyo: '미안해요', joesonghamnida: '죄송합니다', chuseyo: '주세요', juseyo: '주세요', hana: '하나', dul: '둘', set: '셋', net: '넷', eolmayeyo: '얼마예요', olmayeyo: '얼마예요', saranghae: '사랑해', saranghaeyo: '사랑해요', jeogiyo: '저기요', yeogiyo: '여기요', mul: '물', keopi: '커피', kopi: '커피', maekju: '맥주', mekju: '맥주', hangugeo: '한국어', jal: '잘', oppa: '오빠', unni: '언니', eonni: '언니' };

/** Set phrases whose sense depends on what came just before. */
function setActs(m: Morph, acts: Act[], ctx: HearContext, question: boolean, sofar: Act[], because?: Prop): Act[] {
  const prev = lastFrom(ctx), w = m.word, copy = structuredClone(acts);
  if (question && /^(네|예|응|어)$/.test(w)) return [{ act: 'repair', want: 'repeat' }]; if (question && copy[0]?.act === 'accept') return [];
  if (w === '괜찮습니다' && prev?.act === 'apologize') return [{ act: 'forgive' }];
  if (/^아니에요$/.test(w) && (prev?.act === 'thank' || prev?.act === 'apologize' || prev?.act === 'compliment')) return [{ act: prev.act === 'apologize' ? 'forgive' : 'accept' }];
  if (copy[0]?.act === 'apologize' && because) return [{ act: 'apologize', for: because }]; if (copy[0]?.act === 'thank' && because) return [{ act: 'thank', for: because }];
  if (copy[0]?.act === 'congratulate' && sofar.length === 0 && because) return [{ act: 'congratulate', for: because }];
  // 잘 지내요. is an answer; 잘 지내요? asks.
  if (/^(잘 지내|잘 지내요|별일 없어요|잘 지냈어요|잘 지냈어)$/.test(w) && !question && prev?.act === 'ask' && /^feeling\.|^act\.get_along/.test(prev.prop.pred)) return [{ act: 'tell', prop: { pred: 'feeling.fine', who: { ref: 'me' } } }];
  if (copy[0]?.act === 'ask_bill' && ctx.place?.kind === 'agency') return [{ act: 'ask_price' }]; if (copy[0]?.act === 'ask' && /^(진짜|정말)$/.test(w) && !question) return sofar.length ? [] : [{ act: 'yes' }];
  void sofar; return copy;
}
const lastFrom = (ctx: HearContext): Act | null => { for (let i = ctx.before.length - 1; i >= 0; i--) if (ctx.before[i].by !== ctx.speaker.id) { const a = ctx.before[i].meaning.acts; return a[a.length - 1] ?? null; } return null; };

/** plain: only what is claimed, as in 깎아 주셔서 (감사합니다). */
function interpret(c: Clause, ctx: HearContext, slips: Slip[], question: boolean, sofar: Act[], address?: string, claimed = false): Act[] {
  if (c.pred) homonym(c, c.pred);
  // 주시면 안 돼요?, 해 주시면 안 될까요?: asked with a no, meant as please. 앉으면 안 돼요?: may I.
  if (c.pred?.dont && (question || /^(ask|wish)$/.test(c.pred.use))) { c.pred.dont = false; c.pred.may = true; if (c.pred.ben || c.pred.concept === 'act.give') c.pred.plea = true; }
  const p = c.pred, prev = lastFrom(ctx), shop = !!ctx.place && (ctx.place.sells.length > 0 || SELLS.includes(ctx.place.kind)), staff = !!ctx.listener?.job && ctx.listener.job.place === ctx.place?.id, trade = shop || staff || (!ctx.place && !!ctx.listener?.job && SELLS.length > 0 && !!prev && /ask_price|order/.test(prev.act)) || (!ctx.listener && !ctx.place);
  const home = ctx.place?.kind === 'agency' || (!!prev && prev.act === 'rent');
  // Settle homonyms and questions first.
  for (const a of c.args) { if (a.ref.ref === 'kind' && a.senses.length > 1) { const s = sense(a, p?.concept, ctx); if (s) a.ref = { ...a.ref, concept: s.concept }; } }
  for (const a of c.args) if (/^event\./.test(conceptOf(a)) && a.roles.includes('at')) a.when = { concept: conceptOf(a) as ConceptId };
  if (!question && p && !p.use.startsWith('ask')) for (const a of c.args) if (a.q === 'which' && a.senses.length) a.q = undefined;
  const args = c.args.filter(a => !(address && a.m?.word === address && !a.roles.length && (c.args.length > 1 || p) && /^(person|family|job)\./.test(conceptOf(a)))), has = (...r: Role[]) => args.find(a => a.roles.some(x => r.includes(x))), qa = args.find(a => a.q);
  const bare = args.filter(a => !a.roles.length || a.roles.every(r => r === 'only' || r === 'also' || r === 'top'));
  // ---- when, where, with whom
  const when: When = {}; const times = args.filter(a => a.when); const words = times.flatMap(a => (a.when!.concept ? [a.when!.concept] : [])), clock = times.find(a => (a.when as { h?: number }).h !== undefined)?.when as { h: number; m: number } | undefined;
  if (clock) { when.at = clockTime(clock, words, ctx.now); const day = words.find(w => /every|weekend|weekday/.test(w)); if (day) when.concept = day; } else if (words.length) when.concept = words.find(w => /tomorrow|yesterday|week|month|day$/.test(w) && words.length > 1 && !/evening|night|morning/.test(w)) ?? words[0];
  const span = args.find(a => a.unit && /number\.(hour|minute|day|month|week|year|night)$/.test(a.unit) && a.qty && !a.when);
  const isWhen = clock || words.length ? when : undefined;
  const used = new Set<Arg>(times); const pick = (f: (a: Arg) => boolean): Arg | undefined => { const a = args.find(a => !used.has(a) && f(a)); if (a) used.add(a); return a; };
  const goods = (a: Arg) => GOODS.test(conceptOf(a)) || a.ref.ref === 'unknown' && !a.q || a.ref.ref === 'item' || (conceptOf(a) === 'item.thing');
  // Correcting an order: a no, 말고, or 만 after something was already asked for.
  const mine = [...sofar, ...ctx.before.filter(u => u.by === ctx.speaker.id).flatMap(u => u.meaning.acts)].flatMap(a => (a.act === 'order' ? a.lines : [])), had = (a: Arg) => mine.length > 0 && (conceptOf(a) === 'item.thing' && !a.instead || mine.some(l => l.what.ref === 'kind' && l.what.concept === conceptOf(a))), nay = sofar.some(a => a.act === 'no' || a.act === 'apologize');
  const line = (a: Arg): Line => {
    let q = a.qty ?? { n: 1 }; if (a.unit === 'number.board' && conceptOf(a) === 'food.egg') q = { n: q.n * 30, unit: 'number.piece' };
    const change = a.instead ? undefined : a.change && mine.length ? a.change : a.qty && (nay || a.roles.includes('only')) && had(a) ? 'to' as const : undefined; return { what: a.ref, qty: q, mods: a.mods, ...(change ? { change } : {}), ...(a.instead ? { instead: a.instead } : {}) };
  };
  const whole = (a: Arg): Line => ({ what: a.ref, qty: a.qty ?? { n: 1, vague: 'all' }, mods: a.mods });

  // ---------- nothing but things: "커피 두 잔이요" ----------
  if (!p) {
    if (!args.length) { if (c.adv.includes('time.again')) return [{ act: 'repair', want: 'repeat' }]; if (c.adv.includes('quality.fast')) return [{ act: 'request', prop: { pred: 'act.hurry', who: { ref: 'you' } } }]; if (c.adv.includes('not_really') || c.adv.includes('degree.not_really')) return [{ act: 'no' }]; return []; }
    const a = args[0];
    if (qa) return ask(qa, null);
    if (args.length > 1 && args.every(x => /^person\./.test(conceptOf(x)) && x.qty)) return [{ act: 'tell', prop: { pred: 'number.person', who: { ref: 'us' }, amount: { n: args.reduce((n, x) => n + x.qty!.n, 0), unit: 'number.person' } } }];
    if (args.length === 1 && a.when) return [question ? { act: 'ask', prop: { pred: 'act.be', what: a.ref, when: isWhen } } : { act: 'tell', prop: { pred: 'act.be', what: a.ref, when: isWhen } }];
    if (args.length === 1 && a.qty && /^person\.(adult|child|person|student)$/.test(conceptOf(a)) && /^(bath|cinema|museum|station|metro|gym)$/.test(ctx.place?.kind ?? '') && !question) return [{ act: 'order', lines: [{ what: kind('item.ticket'), qty: { n: a.qty.n }, mods: conceptOf(a) === 'person.child' ? [{ concept: 'person.child' }] : [] }] }];
    const paying = args.find(x => /item\.(card|cash|phone)$/.test(conceptOf(x)) && (x.roles.includes('by') || (trade && args.length === 1))); if (paying) return [{ act: 'pay', by: conceptOf(paying) === 'item.card' ? 'card' : conceptOf(paying) === 'item.cash' ? 'cash' : 'phone' }];
    if (trade && args.length === 1 && conceptOf(a) === 'place.here' && c.yo) return prev?.act === 'ask' && prev.seek === 'where' ? [{ act: 'tell', prop: { pred: 'act.exist', where: a.ref } }] : [{ act: 'order', lines: [], how: 'here' }];
    if (args.length === 1 && a.money !== undefined) return [trade || home ? { act: 'haggle', offer: a.money } : { act: 'tell', prop: { pred: 'act.cost', money: a.money } }];
    if (/^(person|family|job)\./.test(conceptOf(a)) && !a.qty && args.length === 1 && !question && !(prev?.act === 'ask' && /who|with|what/.test(prev.seek ?? ''))) return [{ act: 'call' }];
    if (question) { const x = args[args.length - 1]; if (trade && goods(x)) return [{ act: 'ask', prop: { pred: 'act.have', who: { ref: 'you' }, what: x.ref } }]; return [{ act: 'ask', prop: { pred: 'act.be', ...(args.length > 1 ? { who: a.ref } : {}), what: x.ref } }]; }
    if (!trade && !question && args.some(x => GOODS.test(conceptOf(x)) && x.qty)) return [{ act: 'order', lines: args.filter(x => GOODS.test(conceptOf(x))).map(line) }];
    const buy = args.filter(x => goods(x) || (x.num !== undefined && x.num > 0));
    if (buy.length && (trade || prev?.act === 'offer') && !(prev?.act === 'ask' && prev.seek && /place|person|topic/.test(prev.prop.pred))) { if (args.length === 1 && a.qty && a.unit === 'number.person') return [{ act: 'tell', prop: { pred: 'number.person', who: { ref: 'us' }, amount: a.qty } }]; if (known(buy)) return [{ act: 'order', lines: buy.map(line) }]; }
    if (args.length === 1 && (/^place\./.test(conceptOf(a)) || a.ref.ref === 'place')) return [{ act: 'tell', prop: { pred: prev?.act === 'ask' && prev.seek === 'to' ? 'act.go' : 'act.exist', who: { ref: 'me' }, [prev?.act === 'ask' && prev.seek === 'to' ? 'to' : 'where']: a.ref, ...(a.roles.includes('from') || a.roles.includes('in') ? {} : {}) } as Prop }];
    if (args.length === 2 && a.roles.includes('top') && !question) return [be(a, args[1], false)];
    return [{ act: 'tell', prop: { pred: 'act.be', what: a.ref, ...(a.qty ? { amount: a.qty } : {}), ...(a.when ? { when: isWhen } : {}) } }];
  }

  // ---------- 이다 ----------
  if (c.be && p.concept === 'act.be') {
    const what = args[args.length - 1], who = args.length > 1 ? args[0] : undefined; const asks = p.use === 'ask' || question;
    if (!what) return [];
    if (p.end === 'quote') return named(what, who);
    if (qa && conceptOf(what) === 'place.exit' && what.unit === 'number.time') return [{ act: 'ask', prop: { pred: 'act.be', what: kind('place.exit') }, seek: 'which' }];
    if (qa) return ask(qa, p);
    if (what.money !== undefined) return [asks ? { act: 'ask', prop: { pred: 'act.cost', what: who?.ref, money: what.money } } : trade && !staffSpeaks(ctx) ? { act: 'haggle', what: who?.ref, offer: what.money } : { act: 'tell', prop: { pred: 'act.cost', what: who?.ref, money: what.money } }];
    if (what.unit === 'number.person') return [{ act: asks ? 'ask' : 'tell', prop: { pred: 'number.person', who: who?.ref ?? { ref: 'us' }, amount: what.qty } } as Act];
    if (what.unit === 'number.years_old') return [{ act: asks ? 'ask' : 'tell', prop: { pred: 'person.age', who: who?.ref ?? { ref: asks ? 'you' : 'me' }, amount: what.qty } } as Act];
    if (what.when) return [{ act: asks ? 'ask' : 'tell', prop: { pred: who ? 'act.be' : 'time.time', who: who?.ref, when: isWhen } } as Act];
    if (/item\.gift/.test(conceptOf(what)) && !asks) return [{ act: 'give', what: who?.ref ?? kind('item.gift') }];
    if (/topic\.(mistake|fault)/.test(conceptOf(what)) && isMe(what.poss)) return [{ act: 'apologize' }]; if (/topic\.joke/.test(conceptOf(what))) return [{ act: 'joke' }];
    if (!asks && !who && trade && !staffSpeaks(ctx) && prev && goods(what) && known([what]) && conceptOf(what) !== 'item.thing' && !what.poss) return [{ act: 'order', lines: args.filter(goods).map(line) }];
    if (!asks && !who && (/^(job)\./.test(conceptOf(what)) || /person\.(student|foreigner|tourist|american|newcomer)/.test(conceptOf(what)) || conceptOf(what) === 'person.person' && args.length === 1)) { if (conceptOf(what) === 'person.person' && what.ref.ref === 'kind' && what.ref.name) return [{ act: 'introduce', who: { ref: 'me' }, name: what.ref.name }]; return [{ act: 'introduce', who: { ref: 'me' }, job: conceptOf(what) as ConceptId }]; }
    if (!asks && who && (isMe(who.ref) || conceptOf(who) === 'person.name' && isMe(who.poss))) {
      if (what.ref.ref === 'unknown' || what.m?.k === 'x' || conceptOf(who) === 'person.name') return named(what, who);
      if (/^(job)\./.test(conceptOf(what)) || /person\.(student|foreigner|tourist|american|newcomer)/.test(conceptOf(what))) return [{ act: 'introduce', who: { ref: 'me' }, job: conceptOf(what) as ConceptId }];
      if (conceptOf(what) === 'person.person') { const land = args.length > 2 ? args[1] : undefined; if (land) return [{ act: 'introduce', who: { ref: 'me' }, from: conceptOf(land) || land.text }]; }
    }
    if (!asks && conceptOf(what) === 'person.person' && who && /^place\./.test(conceptOf(who)) && !who.roles.length) return [{ act: 'introduce', who: { ref: 'me' }, from: conceptOf(who) }];
    const b = be(who, what, asks); if ('prop' in b && b.prop) { if (p.past) b.prop.tense = 'past'; } return [b];
  }
  if (p.concept === 'act.be_not') { const what = args[args.length - 1], who = args.length > 1 ? args[0] : undefined; if (!what) return [{ act: 'no' }]; const land = args.length > 2 || (args.length === 2 && /^place\./.test(conceptOf(args[0]))) ? args[args.length - 2] : undefined; if (land && conceptOf(what) === 'person.person' && what.ref.ref === 'kind') { what.ref = { ...what.ref, of: land.ref }; return [{ act: question ? 'ask' : 'tell', prop: { pred: 'act.be', who: who && who !== land ? who.ref : { ref: question ? 'you' : 'me' }, what: what.ref, not: true } } as Act]; } const b = be(who, what, question || p.use === 'ask'); if ('prop' in b && b.prop) b.prop.not = true; return [b]; }

  // ---------- verbs ----------
  const v = p.concept, asks = question || p.use === 'ask' || (!!qa && !(ctx.place?.kind === 'police' && qa.q === 'who') && !(p.ben && p.end === 'seyo')), tells = !asks, imper = !asks && (p.end === 'seyo' && !p.v?.adj && !mentions(args, 'sub', 'top') || p.use === 'bid' || (p.ben && p.use === 'say' && !p.past && !p.future && !p.not)), chain = p.use === 'link' && /^goy?o?$/.test(p.end) && !p.past && (p.ben || v === 'act.give') && !p.humble && !!c.link, polite_q = !!p.plea || chain || asks && p.ben && !p.end.startsWith('lkka') && (p.future || p.use === 'wish' || p.can || p.hon || p.may) || asks && v === 'act.give' && !p.humble && /^llae/.test(p.end);
  if (claimed) return [{ act: 'tell', prop: prop() }];
  // To a child or a friend: 밥 먹어, 빨리 일어나. A bare verb with nobody named is for the listener, unless it answers a question.
  const young = !!ctx.listener && (ctx.now - ctx.listener.born) / YEAR < 14, STATE = /^act\.(know|not_know|like|dislike|love|exist|not_exist|have|live|become|need|want|happen|take_time|end|be_\w+|cost|work|understand|remember|like_this|suit|get_married|meet|miss|start_job|get_indigestion|sprain|lose|get_lost|die)$/;
  if (!asks && p.end === 'a' && p.level === 'casual' && p.v && !p.v.adj && /^act\./.test(v) && !STATE.test(v) && !p.past && !p.future && !p.prog && !p.want && !p.must && !p.may && !p.can && !p.cannot && !p.not && !p.ben && !p.humble && !p.dont && !mentions(args, 'sub', 'top') && !args.some(a => /^(me|us)$/.test(a.ref.ref)) && !(prev?.act === 'ask' && !young) && !(/^act\.(go|come|eat|sleep|return)$/.test(v) && !young && isWhen) && v !== 'act.give' && !(c.adv.includes('with') && !young)) return [{ act: 'request', prop: prop({ who: { ref: 'you' } }) }];
  // name: 민수라고 해요, 민수라고 불러 주세요
  const called = /^act\.(do|call|say)$/.test(v) && c.args.length && sofar.length === 0 ? null : null; void called;
  const inPolice = ctx.place?.kind === 'police' || ctx.listener?.job?.role === 'job.police_officer';
  if (/act\.(open|close)$/.test(v) && asks) { const d = args.findIndex(a => conceptOf(a) === 'item.door'); if (d >= 0) args.splice(d, 1); }
  if (qa && !imper && !(v === 'act.give' && /what|how_many|which|price/.test(qa.q!) && !p.hon && !asks) && !(inPolice && !question && qa.q === 'who')) return ask(qa, p);

  if (v === 'act.not_need' || v === 'act.need' && p.not) return trade ? [{ act: 'decline' }] : [{ act: 'tell', prop: { ...prop(), pred: 'act.need', not: true } }];
  if (v === 'act.not_exist' && tells && trade && conceptOf(args[0]) === 'topic.need') return [{ act: 'decline' }];
  if (/act\.(do|become)$/.test(v) && tells && trade && !p.past && args.length === 1 && /item\.(card|cash|phone)$/.test(conceptOf(args[0])) && args[0].roles.includes('by')) return [{ act: 'pay', by: conceptOf(args[0]) === 'item.card' ? 'card' : conceptOf(args[0]) === 'item.cash' ? 'cash' : 'phone' }];
  if (v === 'act.do' && asks && qa && args.some(a => /^place\./.test(conceptOf(a)) && a !== qa && !a.roles.includes('in'))) p.concept = 'act.be_open';
  if (/act\.(open|close)$/.test(v) && asks) { const d = args.findIndex(a => conceptOf(a) === 'item.door'); if (d >= 0) args.splice(d, 1); }
  if (v === 'act.do' && c.adv.includes('quality.quiet')) p.concept = 'act.be_quiet'; if (v === 'act.do' && imper && c.adv.includes('quality.fast')) p.concept = 'act.hurry';
  if (v === 'quality.how' && args.length && args.some(a => /^(drink|food)\./.test(conceptOf(a)) && a.qty) && !staff) return [{ act: 'invite', prop: { pred: /^drink/.test(conceptOf(args.find(a => /^(drink|food)\./.test(conceptOf(a))))) ? 'act.drink' : 'act.eat', who: { ref: 'us' }, what: args.find(a => /^(drink|food)\./.test(conceptOf(a)))!.ref, ...(isWhen ? { when: isWhen } : {}) } }];
  if (v === 'quality.how' && !args.some(a => a.money !== undefined) && args.length) return args.every(a => a.when) ? [{ act: 'invite', prop: { pred: 'act.meet', who: { ref: 'us' }, when: isWhen } }] : [{ act: 'ask', prop: { pred: 'act.be', who: args[0].ref }, seek: 'how' }];
  if (v === 'quality.how' && args.some(a => a.money !== undefined)) return [{ act: 'haggle', offer: args.find(a => a.money !== undefined)!.money }];
  if (v === 'act.request' && tells && args.some(goods)) return trade ? [{ act: 'order', lines: args.filter(goods).map(line) }] : [{ act: 'request', prop: { pred: 'act.give', who: { ref: 'you' }, what: args.find(goods)!.ref, to: { ref: 'me' } } }];
  if (v === 'act.add' && (imper || p.use === 'will')) return [{ act: 'order', lines: args.filter(goods).map(line) }];
  if (v === 'quality.good' && args.length === 1 && isRef(args[0].ref, 'you') && tells && !p.not) return [{ act: 'flirt' }];
  if (v === 'act.be_right' && conceptOf(args[0]) === 'body.injection') p.concept = 'act.receive';
  // giving and ordering
  if (v === 'act.give' && !p.humble && (imper || polite_q || p.use === 'say' && !p.past && (p.want || p.may || p.use === 'say')) && !mentions(args, 'sub') ) {
    const dat = has('dat'), mine = args.filter(a => a !== dat && !a.when), m = mine.find(a => a.money !== undefined);
    if (mine.some(a => /topic\.(bill)|item\.receipt/.test(conceptOf(a))) && conceptOf(mine[0]) === 'topic.bill') return [{ act: 'ask_bill' }];
    if (/act\.love/.test(mine[0]?.verbal ?? '')) return [{ act: 'love' }];
    if (m && mine.some(goods) && mine.length > 1 && m.roles.includes('by')) return [{ act: 'haggle', what: mine.find(a => a !== m)!.ref, offer: m.money }];
    if (m && trade && m.roles.some(r => r === 'at' || r === 'by') && mine.some(a => a !== m)) { const g = mine.find(a => a !== m && GOODS.test(conceptOf(a)) && conceptOf(a) !== 'item.thing'); return [{ act: 'haggle', ...(g ? { what: g.ref } : {}), offer: m.money }]; }
    if (m && !mine.some(a => a !== m)) return trade ? [{ act: 'haggle', offer: m.money }] : [{ act: 'request', prop: { pred: 'act.give', who: { ref: 'you' }, what: m.ref, to: { ref: 'me' }, money: m.money } }];
    const want = mine.filter(a => goods(a) || a.num !== undefined || a.mods.length); const with_: ConceptId[] = c.adv.filter(x => /^quality\./.test(x) && !/fast|slow|many|quiet/.test(x)) as ConceptId[];
    if (!mine.length && prev && !p.ben) return [{ act: 'accept' }];
    if (mine.some(a => /^(topic|person)\./.test(conceptOf(a)) && conceptOf(a) !== 'topic.haircut') && !want.length) return [{ act: 'request', prop: { pred: 'act.give', who: { ref: 'you' }, what: mine[0].ref, to: { ref: 'me' } } }];
    if (want.length) {
      const lines = want.map(line); if (c.adv.includes('quality.many')) lines.forEach(l => (l.qty = { ...l.qty, vague: 'many' })); for (const m of with_) lines[lines.length - 1].mods.push({ concept: m });
      if (c.adv.includes('degree.more') && want.length === 1 && !want[0].qty) lines[0].mods.push({ concept: 'quality.more' });
      if (dat && !isMe(dat.ref)) return [{ act: 'request', prop: { pred: 'act.give', who: { ref: 'you' }, what: want[0].ref, to: dat.ref, amount: want[0].qty } }];
      if (trade && !p.dont) return [{ act: 'order', lines, ...(c.adv.includes('packing') ? { how: 'takeaway' as const } : {}) }];
      return [{ act: 'request', prop: { pred: 'act.give', who: { ref: 'you' }, what: want[0].ref, to: { ref: 'me' }, amount: want[0].qty ?? (c.adv.includes('degree.little') ? { n: 1, vague: 'some' } : undefined) } }];
    }
  }
  if (v === 'act.give' && (p.humble || p.use === 'will' || p.use === 'wish') && !p.ben) {
    const m = args.find(a => a.money !== undefined), g = args.find(a => goods(a) && a !== m); if (staffSpeaks(ctx) || asks) return [{ act: 'offer', prop: { pred: 'act.give', who: { ref: 'me' }, to: { ref: 'you' }, what: g?.ref, amount: g?.qty, money: m?.money } }];
    if (m) return [trade && !p.past ? { act: 'haggle', what: g?.ref, offer: m.money } : { act: 'pay', money: m.money }]; if (g) return [{ act: 'give', what: g.ref, qty: g.qty }];
  }
  // shaping an order: 빼 주세요, 넣지 마세요, 맵지 않게 해 주세요
  if (v === 'act.leave_out' && (imper || polite_q || p.use === 'will') && mine.length && !p.dont) { const g = args.filter(goods); if (g.length && g.every(a => a.qty || had(a) && conceptOf(a) !== 'item.thing')) return g.some(a => a.qty) ? [{ act: 'order', lines: g.map(a => ({ what: a.ref, qty: a.qty ?? { n: 1, vague: 'all' as const }, mods: [], change: 'less' as const })) }] : [{ act: 'cancel', lines: g.map(whole) }]; }
  if (/act\.(leave_out|put_in)/.test(v) && (imper || polite_q || p.dont || p.use === 'link')) { const out_ = v === 'act.leave_out' ? !p.dont : p.dont || p.not, prevOrder = [...sofar].reverse().find(a => a.act === 'order') as Extract<Act, { act: 'order' }> | undefined; const mods = args.filter(a => a.ref.ref === 'kind').map(a => ({ concept: conceptOf(a) as ConceptId, ...(out_ ? { not: true } : {}) })); if (prevOrder?.lines.length) { prevOrder.lines[prevOrder.lines.length - 1].mods.push(...mods); return []; } return [{ act: 'request', prop: { pred: 'act.make', who: { ref: 'you' }, what: kind('item.thing', { near: 'there' }), how: mods } }]; }
  if (v === 'act.do' && imper && c.adv.some(a => /^-?quality\.(spicy|hot|cold|salty|sweet|bland|warm)/.test(a))) { const mods = c.adv.filter(a => /^-?quality\./.test(a)).map(a => ({ concept: a.replace('-', '') as ConceptId, ...(a[0] === '-' ? { not: true } : {}) })), o = [...sofar].reverse().find(a => a.act === 'order') as Extract<Act, { act: 'order' }> | undefined; if (o?.lines.length && !args.length) { o.lines[o.lines.length - 1].mods.push(...mods); return []; } if (!args.some(a => GOODS.test(conceptOf(a)))) return [{ act: 'request', prop: { pred: 'act.make', who: { ref: 'you' }, what: kind('item.thing', { near: 'there' }), how: mods } }]; return [{ act: 'order', lines: [{ what: args[0]?.ref ?? kind('item.thing', { near: 'there' }), qty: args[0]?.qty ?? { n: 1 }, mods }] }]; }
  // money
  if (home || args.some(a => /topic\.(rent|deposit|lease)|place\.(room|rooftop_room|basement_room|apartment|boarding_house)$/.test(conceptOf(a)))) { const r = renting(); if (r) return [r]; }
  if (v === 'act.lower_price' || (/act\.(do)/.test(v) && (imper || polite_q) && args.some(a => a.money !== undefined && /by|at/.test(a.roles.join())))) { const m = args.find(a => a.money !== undefined); return [m && v !== 'act.lower_price' ? { act: 'haggle', offer: m.money } : m ? { act: 'haggle', offer: m.money, less: true } : { act: 'haggle', less: true }]; }
  if (v === 'act.pay') { const by = has('by'), m = args.find(a => a.money !== undefined), k = conceptOf(by), t = args.find(a => /item\.(card|cash|phone)$/.test(conceptOf(a))); if (!asks && !p.past) return imper && !by && !m && !t ? [{ act: 'ask_bill' }] : [{ act: 'pay', ...(k || t ? { by: (k || conceptOf(t)) === 'item.card' ? 'card' as const : (k || conceptOf(t)) === 'item.cash' ? 'cash' as const : 'phone' as const } : {}), ...(m ? { money: m.money } : {}) }]; }
  if (/act\.(be_possible|become)|quality\.possible/.test(v) && asks && args.some(a => /item\.(card|cash|phone)/.test(conceptOf(a)))) return [{ act: 'ask', prop: { pred: 'act.pay', with: args[0].ref, mode: 'may' } }];
  if (v === 'act.become' && args.length === 0) return p.not || p.dont ? [asks ? { act: 'ask', prop: { pred: 'quality.okay' } } : { act: 'decline' }] : asks ? [{ act: 'ask', prop: { pred: 'quality.okay' } }] : [{ act: 'accept' }];
  if (/act\.(refund|exchange)/.test(v)) { if (!asks || p.can || p.may) return [{ act: 'return_goods', lines: args.filter(goods).map(line), why: { pred: v } }]; }
  if (/^act\.(change|do)$/.test(v) && (imper || polite_q || p.want || p.use === 'will') && trade && mine.length) { const to = args.find(a => a.roles.includes('by') && GOODS.test(conceptOf(a)) && conceptOf(a) !== 'item.thing' && a.money === undefined && !/item\.(card|cash|phone)/.test(conceptOf(a))), from = args.find(a => a !== to && GOODS.test(conceptOf(a))); if (to && (v === 'act.change' || from)) return [{ act: 'order', lines: [{ what: to.ref, qty: to.qty ?? from?.qty ?? { n: 1 }, mods: to.mods, instead: from?.ref ?? to.instead ?? kind('item.thing') }] }]; }
  if (v === 'act.change' && (imper || polite_q || p.want)) return trade ? [{ act: 'return_goods', lines: args.filter(goods).slice(0, 1).map(line), why: { pred: 'act.exchange' } }] : generic();
  if (v === 'act.cancel' && !p.past && !p.not) return [{ act: 'cancel', ...(args.some(goods) ? { lines: args.filter(goods).map(whole) } : {}) }];
  if (v === 'act.pack' && (imper || p.use === 'will')) { const g = args.filter(goods); return [{ act: 'order', lines: g.map(line), how: 'takeaway' }]; }
  if (v === 'act.deliver' && imper) return [{ act: 'order', lines: args.filter(goods).map(line), how: 'delivery' }];
  if (/act\.(buy|order|do|eat|drink|receive|choose|try_out)$/.test(v) && trade && tells && !p.past && !p.cannot && !p.not && !p.dont && (p.use === 'will' || p.use === 'wish' || p.want || p.future || imper && v !== 'act.eat' && v !== 'act.drink') && args.some(goods) && !(p.use === 'link')) return [{ act: 'order', lines: args.filter(a => goods(a) && !a.when).map(line), ...(has('in') && /act\.(eat|drink)/.test(v) ? { how: 'here' as const } : {}) }];
  if (/act\.need$/.test(v) && trade && tells && args.some(goods)) return p.not ? [{ act: 'decline' }] : [{ act: 'order', lines: args.filter(goods).map(line) }];
  if (ctx.place?.kind === 'bath' && v === 'act.bathe' && (p.want || p.use === 'will') && tells) return [{ act: 'order', lines: [{ what: kind('item.ticket'), qty: { n: 1 }, mods: [] }] }];
  if (v === 'act.sell' && tells && (p.want || p.use === 'will')) return [{ act: 'sell', lines: args.filter(goods).map(line), ...(args.find(a => a.money) ? { money: args.find(a => a.money)!.money } : {}) }];

  // 길 좀 알려 주세요, 시장 가는 길 아세요?, 시장까지 데려다 주세요
  const ways = args.find(a => a.way); if (ways && (imper || polite_q || asks || /^act\.(not_know|know)$/.test(v)) && /^act\.(inform|show|say|teach|know|not_know|ask|be)$/.test(v)) return [{ act: 'ask', prop: { pred: 'act.exist', who: ways.way! }, seek: 'where' }];
  if (v === 'act.ask' && args.some(a => conceptOf(a) === 'place.street')) return [{ act: 'call' }];
  if (v === 'act.go' && p.end === 'ndeyo' && p.want) { const r = prop(); if (r.to) return [{ act: 'ask', prop: { pred: 'act.go', who: { ref: 'you' }, to: r.to }, seek: 'how' }]; }
  // talk about talk
  if (v === 'act.say' || v === 'act.talk' || v === 'act.do' && args.some(a => /topic\.(english|korean)/.test(conceptOf(a)))) {
    const by = args.find(a => conceptOf(a) === 'topic.english'); if (by && (imper || polite_q || asks && (p.can || p.hon))) return [{ act: 'repair', want: 'english' }]; if (c.adv.includes('in_english')) return [{ act: 'repair', want: 'english' }];
    if (imper || polite_q) { if (c.adv.includes('time.again')) return [{ act: 'repair', want: 'repeat' }]; if (c.adv.includes('quality.slow')) return [{ act: 'repair', want: 'slower' }]; }
  }
  if (v === 'act.understand' && (p.cannot || p.not) && tells) return [{ act: 'repair', want: 'repeat' }];
  if (v === 'act.write' && (imper || polite_q) && !args.length) return [{ act: 'repair', want: 'spelling' }];
  if (/act\.(know|not_know)/.test(v) && tells && (v === 'act.not_know' ? !p.not : p.not) && !args.length) return [{ act: 'dont_know' }];
  // work, lodging, police
  if (v === 'act.quit' && tells && !p.past) return [{ act: 'resign' }];
  const jobWord = args.find(a => /^job\./.test(conceptOf(a)));
  if (v === 'act.look_for' && !p.past && jobWord && !/job\.boss|teacher|employee/.test(conceptOf(jobWord)) && tells) return [{ act: 'apply', ...(conceptOf(jobWord) !== 'job.job' && conceptOf(jobWord) !== 'job.part_time' ? { job: conceptOf(jobWord) as ConceptId } : {}), at: { ref: 'you' } }];
  if (v === 'act.work' && (tells && p.want || asks && (p.can || p.may) && !mentions(args, 'sub'))) return [{ act: 'apply', at: has('in') ? has('in')!.ref : { ref: 'you' } }];
  if (v === 'act.look_for' && asks && p.end !== 'quote' && !qa && args.some(a => /^person\.person$|^job\.(employee|part_time|worker)/.test(conceptOf(a)))) return [{ act: 'apply', at: { ref: 'you' } }]; if (/^act\.(look_for|find)$/.test(v) && jobWord && p.past) return [{ act: 'tell', prop: { pred: 'act.start_job', who: { ref: 'me' }, tense: 'past' } }];
  if (v === 'act.apply' && tells && args.some(a => /^job\./.test(conceptOf(a)))) return [{ act: 'apply', at: { ref: 'you' } }];
  if (v === 'act.exist' && asks && jobWord && /job\.(job|part_time)/.test(conceptOf(jobWord))) return [{ act: 'apply', at: { ref: 'you' } }];
  if (v === 'act.work' && p.use === 'wish' && asks && has('in')) return [{ act: 'hire', job: 'job.job' }];
  const police = ctx.place?.kind === 'police' || ctx.listener?.job?.role === 'job.police_officer';
  if (police && tells && p.past && v === 'act.pick_up') return [{ act: 'report', prop: prop() }];
  if (v === 'act.report' && tells) return [{ act: 'report', prop: { pred: args[0] && conceptOf(args[0]) ? 'act.happen' : 'act.happen', what: args[0]?.ref } }];
  if (police && question === false && qa?.q === 'who') { const r = without(qa); r.who = kind('person.thief'); return [{ act: 'report', prop: r }]; }
  if (police && tells && (p.past || /steal|lose|robbed|accident|happen/.test(v)) && /act\.(lose|steal|be_robbed|hit|happen|quarrel|see|get_lost|disappear)/.test(v)) return [{ act: 'report', prop: prop() }];
  if (v === 'act.get_lost' && tells) return [{ act: 'help_me', with: prop() }];
  if (v === 'act.help' && !p.humble && (imper || polite_q)) { const x = args.find(a => a.roles.includes('obj') || !a.roles.length); return [x && !isMe(x.ref) ? { act: 'request', prop: prop({ who: { ref: 'you' } }) } : { act: 'help_me' }]; }
  if (v === 'act.see' && (p.can || p.may || imper && p.ben) && asks && !mentions(args, 'sub')) { const r = prop({ who: { ref: 'you' }, mode: undefined }); if (r.what) return [{ act: 'request', prop: { ...r, pred: 'act.show', to: { ref: 'me' } } }]; }
  if (v === 'quality.good' && conceptOf(args[0]) === 'topic.feelings') return [{ act: asks ? 'ask' : 'tell', prop: { pred: 'feeling.good', who: { ref: asks ? 'you' : 'me' }, ...(p.not ? { not: true } : {}) } }];
  // hearts
  if (v === 'act.love' && tells && !p.past && !mentions(args, 'obj') ) return [{ act: 'love' }];
  if (v === 'act.like' && tells && !p.not && (!args.some(a => !isMe(a.ref) && a.ref.ref !== 'you'))) return [{ act: 'flirt' }];
  if (/act\.(get_married)/.test(v) && tells && (imper || p.use === 'let' || p.want && has('and')) || v === 'act.get_married' && p.use === 'wish') return [{ act: 'propose' }];
  if (v === 'act.see' && tells && !p.past && !p.not && /^(yo|a|ja|sida|jyo)$/.test(p.end) && !args.some(a => a.roles.includes('obj')) && !mentions(args, 'sub', 'top') && (isWhen || args.some(a => a.roles.includes('in'))) && !args.some(a => !a.roles.length && !a.when)) { p.concept = 'act.meet'; return [{ act: 'invite', prop: { ...prop({ who: { ref: 'us' } }), pred: 'act.meet' } }]; }
  if (v === 'act.start_dating' && (imper || p.use === 'let' || p.use === 'wish' || p.want)) return [{ act: 'ask_out' }];
  if (v === 'act.date' && !p.past && (asks || p.use === 'let' || p.want)) return [{ act: 'ask_out', prop: { pred: 'act.date', who: { ref: 'us' }, when: isWhen } }];
  if (v === 'act.break_up' && tells && !p.past && (p.use === 'let' || p.use === 'say')) return [{ act: 'break_up' }];
  if (v === 'act.congratulate') { const a = args.find(a => !isMe(a.ref)); return [{ act: 'congratulate', ...(a ? { for: { pred: (/^event|topic|act/.test(conceptOf(a)) ? conceptOf(a) : 'act.happen') as ConceptId, who: { ref: 'you' } } } : {}) }]; }
  if (v === 'act.thank' && tells) return [{ act: 'thank' }]; if (v === 'act.apologize' && tells) return [{ act: 'apologize' }]; if (v === 'act.forgive') return [imper ? { act: 'apologize' } : { act: 'forgive' }];
  if (v === 'act.cry' && p.dont || v === 'feeling.worried' && p.dont || v === 'act.cheer_up' && imper) return [{ act: 'comfort' }];
  if (v === 'act.speak_casually') return [asks || p.use === 'let' || p.want ? { act: 'invite', prop: { pred: v, who: { ref: 'us' } } } : { act: 'offer', prop: { pred: v, who: { ref: 'you' }, mode: 'may' } }];
  if (v === 'act.introduce' && imper) return generic();
  if (v === 'act.come' && tells && p.past) { const from = has('in', 'from', 'since'); if (from && !mentions(args, 'sub')) return [{ act: 'introduce', who: { ref: 'me' }, from: conceptOf(from) || from.text }]; }
  if (v === 'act.go' && p.use === 'will' && p.try_ && c.adv.includes('once')) return [{ act: 'promise', prop: { pred: 'act.visit', who: { ref: 'me' }, tense: 'future' } }];
  if (v === 'act.go' && p.use === 'will' && !args.some(a => !isMe(a.ref) && !a.when)) return [{ act: 'farewell' }];
  if (v === 'act.meet' && !p.past && tells && (p.end === 'yo' || p.use === 'let') && !args.some(a => !a.when) && when.concept) return /tomorrow|later|next$/.test(when.concept) && when.at === undefined ? [{ act: 'farewell', until: when }] : [{ act: 'invite', prop: prop({ who: { ref: 'us' } }) }];
  if (v === 'act.meet' && !p.past && tells && isWhen && p.end === 'yo' && !mentions(args, 'sub', 'obj')) return [{ act: 'invite', prop: prop({ who: { ref: 'us' } }) }];
  // short verdicts whose sense hangs on the last thing said
  if (/quality\.(okay)/.test(v) && !args.length) { if (asks) return [{ act: 'ask', prop: { pred: 'feeling.fine', who: { ref: 'you' } }, seek: 'how' }]; if (prev?.act === 'apologize') return [{ act: 'forgive' }]; if (prev && (/offer|invite/.test(prev.act) || prev.act === 'ask' && /want|give|need|order|more|receipt/.test(prev.prop.pred + JSON.stringify(prev.prop.what ?? '')))) return [{ act: 'decline' }]; if (prev?.act === 'thank') return [{ act: 'accept' }]; if (sofar.some(a => a.act === 'no')) return [{ act: 'decline' }]; return [{ act: 'tell', prop: { pred: 'feeling.fine', who: { ref: 'me' }, tense: 'now' } }]; }
  if (v === 'quality.good' && !args.length && tells) { if (prev && /offer|invite|ask|ask_out|propose|tell/.test(prev.act) && !p.not) return [{ act: 'accept' }]; if (p.not) return [{ act: 'decline' }]; return [{ act: 'yes' }]; }
  if (v === 'act.dislike' && !args.length && tells) return [{ act: 'decline' }];
  if (v === 'quality.so' && tells && !args.length) return [{ act: 'yes' }]; if (v === 'act.be_right' && !args.length) return [asks ? { act: 'repair', want: 'correct' } : { act: 'yes' }]; if (v === 'act.be_wrong' && !args.length && tells) return [{ act: 'no' }];
  if (v === 'act.exist' && !args.some(a => !a.when) && tells) return prev?.act === 'ask' ? [{ act: 'yes' }] : generic(); if (v === 'act.not_exist' && !args.length && tells) return [{ act: 'no' }];
  // praise and complaint
  const praise = /quality\.(tasty|pretty|beautiful|cute|stylish|handsome|good_hearted|kind|smart|fun|hardworking|healthy|fresh|refreshing|slim)$/;
  if (v === 'act.do_well' && tells && !(args[0] && isMe(args[0].ref)) && !p.want && !p.not) return [{ act: 'compliment', what: args[0]?.ref.ref === 'kind' ? { ...args[0].ref, of: { ref: 'you' } } : { ref: 'you' } }];
  if (v === 'act.do' && p.end === 'neyo' && c.adv.includes('well') || v === 'act.do' && p.hon && c.adv.includes('well') && tells) return [{ act: 'compliment', what: args[0]?.ref ?? { ref: 'you' } }];
  if (praise.test(v) && tells && !p.not && !p.guess && !(args[0] && isMe(args[0].ref)) && !(args[0] && conceptOf(args[0]).startsWith('person.') && !/person\.child|baby/.test(conceptOf(args[0])) && args[0].poss === undefined && false)) { const s = has('sub', 'top') ?? args[0]; return [{ act: 'compliment', what: s?.ref ?? (/tasty|fresh|refreshing|fun/.test(v) ? kind(/fun/.test(v) ? 'item.thing' : 'food.meal', { near: 'here' }) : { ref: 'you' }), quality: v }]; }
  if (tells && v === 'act.become' && (p.not || p.dont) && args.length && !args.some(a => a.money !== undefined) && /^item\.(?!card|cash|phone$)/.test(conceptOf(args[0]))) return [{ act: 'complain', prop: { pred: 'act.break_down', who: args[0].ref, tense: 'past' } }];
  if (tells && p.concept === 'act.be_in' && trade) return [{ act: 'complain', prop: prop() }]; if (tells && v === 'act.come_out' && (p.not || p.cannot) && !mentions(args, 'obj') && args[0] && !isMe(args[0].ref)) return [{ act: 'complain', prop: prop() }];
  if (tells && v === 'quality.cold' && p.past && args[0] && GOODS.test(conceptOf(args[0]))) return [{ act: 'complain', prop: { ...prop(), tense: undefined } }];
  if (tells && !p.not && (/quality\.(not_tasty|spoiled|dirty|noisy|slow|strange|uncomfortable|rude|bland|bad)$|act\.(break_down|leak|be_blocked)$/.test(v) || c.adv.includes('degree.too') && /quality\./.test(v)) && !(args[0] && isMe(args[0].ref))) return [{ act: 'complain', prop: prop() }];

  // orders, wishes, invitations
  const together = c.adv.includes('with') || !!args.find(a => isRef(a.ref, 'us')) || !!args.find(a => a.roles.includes('and') && isMe(a.ref));
  if (p.dont && !asks) return [{ act: 'forbid', prop: prop({ who: { ref: 'you' } }) }];
  if (p.use === 'let') return [{ act: 'invite', prop: prop({ who: { ref: 'us' } }) }];
  if (p.ben && p.end.startsWith('lkka') && !p.plea) return [{ act: 'offer', prop: prop({ who: { ref: 'me' }, to: { ref: 'you' } }) }];
  if (p.use === 'wish' && !p.ben) { if (p.end.startsWith('lkka')) return [p.can || p.may ? { act: 'ask', prop: prop({ who: { ref: 'me' }, mode: p.may ? 'may' : 'can' }) } : together ? { act: 'invite', prop: prop({ who: { ref: 'us' } }) } : p.v?.adj || mentions(args, 'sub') || p.past ? { act: 'ask', prop: prop() } : p.humble || /act\.help/.test(v) ? { act: 'offer', prop: prop({ who: { ref: 'me' }, to: { ref: 'you' } }) } : { act: 'invite', prop: prop({ who: { ref: 'us' } }) }]; return asks || together ? [{ act: 'invite', prop: prop({ who: { ref: 'us' } }) }] : [{ act: 'tell', prop: prop({ who: { ref: 'me' }, mode: 'want' }) }]; }
  if (asks && together && !p.past && (p.hon || p.not || /yo|a|seyo/.test(p.end))) return [{ act: 'invite', prop: prop({ who: { ref: 'us' }, not: undefined }) }];
  if (together && !p.past && tells && !mentions(args, 'sub') && /act\./.test(v) && (p.end === 'yo' || p.end === 'a') && !p.want && !p.must) return [{ act: 'invite', prop: prop({ who: { ref: 'us' } }) }];
  if (p.ben && p.humble) return [p.use === 'will' || p.use === 'say' ? { act: p.past ? 'tell' : 'offer', prop: prop({ who: { ref: 'me' }, to: { ref: 'you' } }) } as Act : { act: 'offer', prop: prop({ who: { ref: 'me' }, to: { ref: 'you' } }) }];
  if (imper || polite_q || p.ben && (p.want || p.may)) return [{ act: 'request', prop: forMe(prop({ who: { ref: 'you' }, mode: undefined, tense: undefined })) }];
  if (p.use === 'will') return [{ act: p.ben ? 'offer' : 'promise', prop: prop({ who: { ref: 'me' }, tense: 'future' }) }];
  return generic();

  // ---------- helpers ----------
  function generic(): Act[] { return [asks ? { act: 'ask', prop: prop() } : { act: 'tell', prop: prop() }]; }
  function forMe(r: Prop): Prop { return p!.ben && !r.to ? { ...r, to: { ref: 'me' } } : r; }
  function known(list: Arg[]): boolean { return list.some(a => a.ref.ref !== 'unknown'); }
  function named(what: Arg, _who?: Arg): Act[] { const name = what.ref.ref === 'kind' && what.ref.name ? what.ref.name : what.text; const i = ctx_lost(name); void i; return [{ act: 'introduce', who: { ref: 'me' }, name }]; }
  function ctx_lost(_: string): void { }
  function be(who: Arg | undefined, what: Arg, asks: boolean): Act {
    const k = conceptOf(what), rel = /^(family|person)\.(?!person|name|age|birthday|student|foreigner|tourist|man|woman|adult|child|baby|vegetarian|newcomer|american|thief)/.test(k);
    if (rel && what.ref.ref === 'kind') return { act: asks ? 'ask' : 'tell', prop: { pred: k as ConceptId, who: who?.ref ?? kind('person.person', { near: 'here' }), what: what.ref.of ?? { ref: asks ? 'you' : 'me' } } };
    if (/^quality\.true|topic\.truth/.test(k)) return asks ? { act: 'ask', prop: { pred: 'quality.true', who: who?.ref } } : { act: 'yes' };
    return { act: asks ? 'ask' : 'tell', prop: { pred: 'act.be', who: who?.ref ?? (asks ? { ref: 'you' } : /^(job|person)\.(?!person|name|age|birthday|everyone|nobody|thief|ghost)/.test(k) && !what.poss ? { ref: 'me' } : undefined), what: what.ref, ...(what.qty ? { amount: what.qty } : {}) } };
  }
  function renting(): Act | null {
    const say = (re: RegExp) => args.findIndex(a => re.test(conceptOf(a))), sum = (i: number): number | undefined => { const a = args[i]; if (!a) return undefined; const n = a.money ?? (a.qty && (!a.unit) ? a.qty.n : undefined) ?? (args[i + 1]?.money ?? (args[i + 1]?.num !== undefined && !args[i + 1].unit ? args[i + 1].num : undefined)); return n === undefined ? undefined : n < 10000 ? n * 10000 : n; };
    const d = say(/topic\.(deposit|lease)/), m = say(/topic\.rent/), room = args.find(a => /place\.(room|rooftop_room|basement_room|apartment|boarding_house|home|house)$/.test(conceptOf(a))), dep = d >= 0 ? sum(d) : undefined, rent = m >= 0 ? sum(m) : undefined, months = args.find(a => /number\.(month|year)$/.test(a.unit ?? '')), n = months?.qty ? months.qty.n * (months.unit === 'number.year' ? 12 : 1) : undefined;
    if (room?.mods.length) wants = room.mods; const parts = { ...(room ? { what: room.mods.length ? room.ref : room.ref } : {}), ...(n ? { months: n } : {}), ...(rent !== undefined ? { money: rent } : {}), ...(dep !== undefined ? { deposit: dep } : {}) };
    if (asks && (p!.use === 'say' || p!.use === 'ask') && v === 'act.exist' && room) return { act: 'rent', ...parts };
    if (tells && (v === 'act.look_for' || v === 'act.sign_lease' || p!.want || v === 'act.borrow' || (v === 'act.see' && p!.use !== 'say') || rent !== undefined || dep !== undefined) && (room || rent !== undefined || dep !== undefined)) return { act: 'rent', ...parts };
    if (v === 'act.sign_lease' && tells) return { act: 'rent', ...parts };
    if (tells && home && p!.use === 'will' && /act\.(do|sign_lease)/.test(v)) return { act: 'rent', what: args[0]?.ref ?? kind('place.room', { near: 'here' }), ...(n ? { months: n } : {}) }; return null;
  }
  function prop(x: Partial<Prop> = {}): Prop {
    used.clear(); times.forEach(a => used.add(a)); if (span) used.add(span);
    const frame = p!.v?.frame ?? '', r: Prop = { pred: p!.concept };
    const place = (a: Arg) => /^place\./.test(conceptOf(a)) || a.ref.ref === 'place';
    const withWhom = pick(a => a.roles.includes('and')), to = pick(a => a.roles.includes('dat') || (a.roles.includes('at') || a.roles.includes('by') || a.roles.includes('till')) && /act\.(go|come|ride|enter|come_in|return|come_back|go_up|go_down|attend|arrive|move_house|send|sit|stop|put|put_in|move_in|take_along)/.test(v)), where = pick(a => a.roles.includes('in') || (a.roles.includes('at') && (place(a) || !!a.rel))), by = pick(a => a.roles.includes('by'));
    let who = pick(a => /^(me|you|us)$/.test(a.ref.ref) && !a.roles.some(r => /obj|dat|and|than/.test(r)) && args.length > 1 && !/act\.(exist|not_exist)/.test(v)) ?? pick(a => a.roles.includes('sub') && !(frame === 'i' && args.filter(b => !used.has(b)).length > 1 && !/^(me|you|us)$/.test(a.ref.ref)));
    if (!who) who = pick(a => a.roles.includes('top') && (/^(me|you|us)$/.test(a.ref.ref) || /^(person|family|job)\./.test(conceptOf(a)) || a.ref.ref === 'person' || !!p!.v?.adj || frame === 'x' || args.some(b => b.roles.includes('obj'))));
    // 이 버스 시청 가요, 여기 살아요: a bare place is where to, or where.
    const going = /^act\.(go|come|enter|return|attend|go_up|go_down|arrive|take_along)$/.test(v), spot = to || where ? undefined : pick(a => place(a) && !a.roles.length && (going || /^act\.(live|work|sit|rest|play|stop|sleep|eat|wait)$/.test(v)));
    let what = pick(a => a.roles.includes('obj')) ?? pick(a => a.roles.includes('top')) ?? pick(a => !a.roles.length || a.roles.every(r => r === 'only' || r === 'also'));
    if (!what && who && /^(me|you|us)$/.test(who.ref.ref)) what = pick(a => a.roles.includes('sub'));
    // 시청 어디예요, 학교 가요: a bare place with a verb of motion is where to.
    let goal = to ?? (going ? spot : undefined); if (!goal && what && place(what) && /^act\.(go|come|enter|return|attend|go_up|go_down|arrive|take_along)$/.test(v)) { goal = what; what = undefined; }
    if (!who && what && going) { who = what; what = undefined; }
    if (v === 'feeling.sick' && what && /^place\.(here|there|yonder)$/.test(conceptOf(what)) || v === 'feeling.sick' && who && /^place\.(here|there|yonder)$/.test(conceptOf(who))) { r.where = (what && /^place\./.test(conceptOf(what)) ? what : who!).ref; what = undefined; who = undefined; }
    if (/^(act\.die|feeling\.sick)$/.test(v)) for (const a of [who, what]) if (a?.ref.ref === 'kind' && !a.ref.of && /^person\.old_(wo)?man$/.test(a.ref.concept)) a.ref = kind(a.ref.concept === 'person.old_woman' ? 'family.grandmother' : 'family.grandfather');
    if (/^feeling\.(hungry|thirsty|full)$/.test(v)) { if (what && /^body\.|food\.pear|item\.ship/.test(conceptOf(what))) what = undefined; if (who && /^body\.|food\.pear|item\.ship/.test(conceptOf(who))) who = undefined; }
    if (!who && what && (p!.v?.adj || frame === 'x')) { who = what; what = pick(() => true); }
    // 머리가 아파요, 나는 방이 있어요, 돈이 없어요: the thing is what one has or feels.
    if (/^feeling\./.test(v) && who && conceptOf(who).startsWith('body.')) { what = who; who = undefined; }
    if (/act\.(exist|not_exist)/.test(v)) {
      const thing = who && !/^(me|you|us)$/.test(who.ref.ref) ? who : what, owner = who && thing !== who ? who : pick(a => /^(me|you|us)$/.test(a.ref.ref));
      if (thing && conceptOf(thing) === 'item.thing' && thing.mods.length && thing.ref.ref === 'kind' && !thing.ref.near && !thing.mods.some(m => m.not)) thing.ref = kind(thing.mods.pop()!.concept);
      const own = !!thing && tells && /^(person\.(friend|boyfriend|girlfriend|partner|best_friend)|family\.)/.test(conceptOf(thing)); const having = thing && (!where || own) && (!place(thing) || /room|kitchen/.test(conceptOf(thing))) && (thing.ref.ref !== 'person') && conceptOf(thing) !== 'person.nobody' && !/^(this|that)$/.test(thing.ref.ref === 'kind' ? thing.ref.near ?? '' : '');
      if (having) { r.pred = 'act.have'; r.who = owner?.ref ?? { ref: asks ? 'you' : 'me' }; r.what = thing!.ref; if (thing!.qty) r.amount = thing!.qty; if (thing!.mods.length) r.how = thing!.mods; if (own && where) r.where = where.ref; const heads = args.find(a => a.unit === 'number.person' && a !== thing); if (heads) r.amount = heads.qty; } else { r.pred = 'act.exist'; r.who = thing?.ref ?? owner?.ref ?? (asks ? undefined : { ref: 'me' }); if (thing?.mods.length) r.how = thing.mods; const heads = args.find(a => a.unit === 'number.person' && a !== thing); if (heads) r.amount = heads.qty; else if (thing?.unit === 'number.person') r.amount = thing.qty; if (where) r.where = where.ref; }
      if (v === 'act.not_exist') r.not = !p!.not || undefined; if (r.not === undefined) delete r.not; if (asks) delete r.not; if (p!.past) r.tense = 'past'; if (isWhen) r.when = isWhen; if (withWhom) r.with = withWhom.ref; if (!r.who) delete r.who; return { ...r, ...x };
    }
    if (who) r.who = who.ref; else if (p!.seem) r.who = { ref: 'you' }; else if (p!.humble) r.who = { ref: 'me' }; else if (p!.ben && p!.use === 'link') r.who = { ref: 'you' }; else if (p!.hon && p!.use === 'link') r.who = { ref: 'you' }; else if (!/^weather\.|act\.(take_time|be_open|end|begin|rain|let_up|be_blocked|break_down|leak)/.test(r.pred) && !(p!.v?.adj && !/^feeling\./.test(r.pred)) && !(what && /^weather\./.test(conceptOf(what)))) r.who = { ref: asks && !p!.may ? 'you' : 'me' };
    if (/^act\.(take_time|be_blocked)$/.test(v)) { const ill = args.find(a => /^body\.(cold|flu|upset_stomach|fever|allergy)/.test(conceptOf(a))); if (ill) { r.pred = 'feeling.sick'; r.what = ill.ref; r.who = { ref: asks ? 'you' : 'me' }; if (isWhen) r.when = isWhen; return { ...r, ...x }; } }
    if (r.pred === 'act.get_indigestion' || conceptOf(what ?? who) === 'body.indigestion' && (p!.not || p!.cannot)) return { pred: 'feeling.sick', who: { ref: asks ? 'you' : 'me' }, what: kind('body.indigestion'), ...(isWhen ? { when: isWhen } : {}), ...x };
    if (what && /act\.(cut|dye|perm)$/.test(v) && conceptOf(what) === 'body.head') what.ref = kind('body.hair', { of: { ref: 'me' } });
    if (what) { r.what = what.ref; if (what.qty) r.amount = what.qty; if (what.money !== undefined) { r.money = what.money; } } if (goal) r.to = goal.ref; if (where) r.where = where.ref; else if (spot && !going) r.where = spot.ref; if (withWhom) r.with = withWhom.ref; if (by && !r.with) r.with = by.ref;
    const m = args.find(a => a.money !== undefined); if (m) { r.money = m.money; if (r.what === m.ref) delete r.what; }
    if (isWhen) r.when = isWhen; if (span?.qty && !r.amount) r.amount = span.qty; if (/^weather\./.test(conceptOf(who)) && /act\.(come|blow|let_up)/.test(v)) { if (v !== 'act.let_up') { r.pred = conceptOf(who) as ConceptId; delete r.who; } }
    if (p!.not || p!.cannot) r.not = true; if (p!.past) r.tense = 'past'; else if (p!.future || p!.guess || p!.use === 'will') r.tense = 'future'; if (r.tense === 'past' && /^feeling\.(angry|surprised)$/.test(r.pred) && !isWhen) delete r.tense; else if (p!.prog) r.tense = 'now'; if (c.adv.some(a => /every|always|often|usually/.test(a)) || /every/.test(when.concept ?? '')) r.tense = 'habit';
    if (p!.want) r.mode = 'want'; else if (p!.must) r.mode = 'must'; else if (p!.may) r.mode = 'may'; else if (p!.can || p!.cannot) r.mode = 'can';
    if (c.adv.includes('alone') && !r.with && /^act\./.test(r.pred)) r.with = kind('person.nobody');
    // 저녁 먹다, 점심 먹다: a time of day is the meal.
    if (/act\.(eat|cook|make)$/.test(v) && !r.what) { const t = times.find(a => !a.roles.length || a.roles.includes('obj')), meal = ({ 'time.morning': 'food.breakfast', 'time.noon': 'food.lunch', 'time.evening': 'food.dinner' } as Record<string, ConceptId>)[t?.when?.concept ?? '']; if (meal) { r.what = kind(meal); if (times.length === 1) delete r.when; else if (r.when && r.when.at === undefined) r.when = { concept: times.find(a => a !== t)!.when!.concept }; } }
    if (what && what.mods.length && conceptOf(what) !== 'item.thing') r.how = what.mods;
    // 매운 거 좋아해요: the quality carries the thing.
    if (what?.mods.length && conceptOf(what) === 'item.thing') r.what = kind(what.mods[0].concept);
    if (r.pred === 'feeling.miss' && !r.what) r.what = { ref: 'you' };
    const o = { ...r, ...x }; for (const k of Object.keys(o) as (keyof Prop)[]) if (o[k] === undefined) delete o[k];
    checkFrame(what, frame); return o;
  }
  function checkFrame(what: Arg | undefined, frame: string): void {
    if (!what) return; const w = what.m?.word ?? what.text;
    if (/act\.(like|dislike)$/.test(v) && /하다$/.test(p!.v!.dict) && args.some(a => a.roles.includes('sub') && !isMe(a.ref) && a !== what) && false) slips.push({ kind: 'particle', got: w, better: w, note: '' });
    if (/quality\.good$/.test(v) && what.roles.includes('obj')) slips.push({ kind: 'particle', got: `${w}${what.m ? '을/를' : ''} 좋다`, better: `${w}이/가 좋다`, note: '좋다 describes, so the thing takes 이/가. With 을/를 say 좋아하다.' }); void frame;
  }
  /** Questions with a question word. */
  function ask(q: Arg, p: Pred | null): Act[] {
    const others = args.filter(a => a !== q && !a.when), topic = others.find(a => a.roles.includes('top')) ?? others.find(a => a.roles.includes('sub')) ?? others.find(a => !a.roles.length || a.roles.includes('also')), tk = conceptOf(topic), pred = p && !c.be ? p.concept : null, of = topic?.ref.ref === 'kind' ? topic.ref.of : undefined;
    const A = (prop: Prop, seek?: Extract<Act, { act: 'ask' }>['seek']): Act[] => { for (const k of Object.keys(prop) as (keyof Prop)[]) if (prop[k] === undefined) delete prop[k]; if (p?.past) prop.tense = 'past'; else if (p?.future) prop.tense = 'future'; if (p?.use === 'wish' && prop.who?.ref === 'you' && !args.some(a => a.ref.ref === 'you')) { if (p.end.startsWith('lkka')) prop.who = { ref: 'us' }; else prop.mode = 'want'; } if (p?.can && !p.hon && prop.who?.ref === 'you' && !args.some(a => a.ref.ref === 'you') && /^act\.(enter|move_in|use|get|buy|see|begin|go|ride|find|eat|pay|receive)$/.test(prop.pred)) prop.who = { ref: 'me' }; if (/^act\.meet$/.test(prop.pred) && prop.who?.ref === 'you' && !args.some(a => a.roles.includes('and'))) prop.who = { ref: 'us' }; if (isWhen && !prop.when) prop.when = isWhen; return [{ act: 'ask', prop, ...(seek ? { seek } : {}) }]; };
    if (q.q === 'price' || q.q === 'how_many' && !q.unit && !pred && !q.senses.length) {
      if (/job\.wage/.test(tk)) return A({ pred: 'job.wage', who: { ref: 'you' } }, 'how_many'); if (pred === 'act.take_time') return A({ pred: 'act.take_time', to: args.find(a => a.roles.includes('till'))?.ref }, 'how_many');
      if (args.some(a => /number\.(month)/.test(a.unit ?? ''))) return [{ act: 'ask_price', what: topic?.ref }];
      const g = topic ?? others.find(goods); if (g?.mods.length) wants = g.mods; return [{ act: 'ask_price', ...(g ? { what: g.ref } : {}), ...(g?.qty ? { qty: g.qty } : {}) }];
    }
    if (q.unit === 'number.years_old' || tk === 'person.age') return A({ pred: 'person.age', who: of ?? (topic && tk !== 'person.age' ? topic.ref : { ref: 'you' }) }, 'how_many');
    if (/^topic\.(side|direction)$|^place\.(spot|near)$/.test(conceptOf(q)) && /which|what/.test(q.q ?? '') && topic && conceptOf(q) !== 'place.spot' && (!p || c.be)) return A({ pred: 'act.exist', who: topic.ref }, 'where');
    if (/^place\.(spot|village|city|neighbourhood)$/.test(conceptOf(q)) && topic && (!p || c.be)) return A({ pred: 'act.be', who: topic.ref }, 'how');
    if (/^place\.(home|hometown)$/.test(tk) && q.q === 'where' && !of && (!p || c.be) && topic?.ref.ref === 'kind' && !topic.ref.near) return tk === 'place.home' ? A({ pred: 'act.live', who: { ref: 'you' } }, 'where') : A({ pred: 'act.exist', who: { ...topic.ref, of: { ref: 'you' } } }, 'where');
    if (q.unit === 'number.time' && others.some(a => /item\.(bus|train)/.test(conceptOf(a)))) return A({ pred: 'act.ride', who: { ref: 'me' }, what: others.find(a => /item\.(bus|train)/.test(conceptOf(a)))!.ref }, 'which');
    if (tk === 'person.name' || (q.q === 'how' && tk === 'person.name')) return A({ pred: 'person.name', who: of ?? { ref: 'you' } }, 'what');
    if (/person\.(address|phone_number|birthday|hobby|job|nationality)|event\.birthday/.test(tk)) return A({ pred: tk as ConceptId, who: of ?? { ref: 'you' } }, tk.includes('birthday') ? 'when' : 'what');
    if (q.unit === 'number.oclock' && q.roles.includes('till') && pred && /^act\.(do|be_open|open)$/.test(pred)) return A({ pred: 'act.close', who: { ref: 'you' } }, 'when');
    if (q.unit === 'number.oclock' || q.q === 'what' && /number\.oclock/.test(conceptOf(q))) return pred ? A({ ...without(q), when: undefined }, 'when') : A({ pred: 'time.time', who: topic?.ref }, topic ? 'when' : 'what');
    if (/^time\.|topic\.weekday/.test(conceptOf(q)) && q.q === 'what') return A({ pred: 'time.day' }, 'what');
    if (q.q === 'when') return pred ? A({ ...without(q), when: undefined }, 'when') : A({ pred: 'act.be', who: topic?.ref }, 'when');
    if (q.q === 'where') {
      if (!pred || pred === 'act.exist') return A({ pred: 'act.exist', who: topic?.ref ?? { ref: 'you' } }, 'where'); if (pred === 'act.come' && (p!.past || q.roles.includes('in'))) return A({ pred: 'act.come', who: topic?.ref ?? { ref: 'you' } }, 'where');
      if (/act\.(sick)|feeling\.sick/.test(pred)) return A({ pred: 'feeling.sick', who: { ref: 'you' } }, 'where'); return A(without(q), /act\.(go|come|enter|return|move_house|attend)$/.test(pred) ? 'to' : 'where');
    }
    if (q.q === 'why') { if (!pred) return A({ pred: 'act.do', who: { ref: 'you' } }, 'why'); return A(without(q), 'why'); }
    if (q.q === 'how') { if (!pred || pred === 'act.become') return A({ pred: 'act.be', who: topic?.ref }, 'how'); if (pred === 'act.get_along') return A({ pred: 'feeling.fine', who: { ref: 'you' }, tense: 'now' }, 'how'); if (pred === 'act.do' && !others.length) return A({ pred: 'act.do', who: { ref: 'me' }, mode: 'must' }, 'how'); return A(without(q), 'how'); }
    if (q.q === 'who' && !pred) { const own = others.some(a => conceptOf(a) === 'item.thing' && a.ref.ref === 'kind' && !a.ref.near), thing = others.find(a => GOODS.test(conceptOf(a)) && !(conceptOf(a) === 'item.thing' && a.ref.ref === 'kind' && !a.ref.near)); if (own || (thing && others.some(a => conceptOf(a) === 'person.owner'))) return A({ pred: 'act.own', what: thing?.ref ?? kind('item.thing', { near: 'here' }) }, 'who'); }
    if (q.q === 'who') { if (q.roles.includes('and')) return A(without(q), 'with'); if (!pred) return A({ pred: 'act.be', who: topic?.ref }, 'who'); const r = without(q); if (q.roles.includes('sub') || !q.roles.length) delete r.who; return A(r, q.roles.includes('dat') ? 'to' : 'who'); }
    if (q.q === 'how_many' || q.unit) { if (q.unit === 'number.person' && !pred) return A({ pred: 'number.person', who: topic?.ref ?? { ref: 'you' } }, 'how_many'); if (GOODS.test(conceptOf(q)) && pred) return A({ ...without(q), what: q.ref }, 'how_many'); if (pred === 'act.take_time') return A({ pred: 'act.take_time', to: args.find(a => a.roles.includes('till'))?.ref ?? args.find(a => /^place\.(?!here)/.test(conceptOf(a)))?.ref, with: c.foot ? kind('act.walk') : args.find(a => a.roles.includes('by'))?.ref }, 'how_many'); return A(pred ? without(q) : { pred: q.unit ?? 'act.be', who: topic?.ref }, 'how_many'); }
    // what, which: "뭐 있어요", "무슨 일 하세요", "이거 뭐예요", "추천"
    if (q.q === 'what' || q.q === 'which') {
      if (!pred) { if (tk === 'topic.meaning') return [{ act: 'repair', want: 'meaning', ...(others.find(a => a !== topic) ? { of: others.find(a => a !== topic)!.text } : {}) }]; if (topic?.ref.ref === 'unknown') return [{ act: 'repair', want: 'meaning', of: topic.text }]; const h = heardJustNow(topic?.text) || (topic?.m?.k === 'noun' && topic.ref.ref === 'kind' && !topic.ref.near && !topic.ref.of && !topic.mods.length && !/^(person|family|job|time)\.(?!regular)|topic\.(menu|price|reason|problem|wifi|password|address|kind|bill|weekday|meaning|menu_of_day|recommendation|dream|plan)|item\.(menu|password|wifi|thing|gift|size)/.test(tk)); if (h) return [{ act: 'repair', want: 'meaning', of: topic!.text }]; if (q.senses.length) return A({ pred: 'act.be', who: topic?.ref, what: q.ref }, q.q === 'which' ? 'which' : 'what'); return A({ pred: 'act.be', who: topic?.ref ?? kind('item.thing', { near: 'here' }) }, 'what'); }
      if (pred === 'act.do' && conceptOf(q) === 'job.job') return A({ pred: 'act.work', who: topic?.ref ?? { ref: 'you' } }, 'what'); if (pred === 'act.exist' && others.some(a => a.mods.some(x => x.concept === 'act.need'))) return A({ pred: 'act.need', who: { ref: 'you' } }, 'what'); if (pred === 'act.exist') return A({ pred: 'act.have', who: { ref: 'you' }, ...(q.senses.length ? { what: q.ref } : {}), where: args.find(a => a.roles.includes('at'))?.ref }, 'what');
      return A({ ...without(q), ...(q.senses.length ? { what: q.ref } : {}) }, q.q === 'which' ? 'which' : 'what');
    }
    return A(p ? prop() : { pred: 'act.be', what: q.ref });
  }
  function without(q: Arg): Prop { const i = args.indexOf(q); args.splice(i, 1); const r = prop(); args.splice(i, 0, q); return r; }
  function heardJustNow(w?: string): boolean { return !!w && ctx.before.slice(-2).some(u => u.by !== ctx.speaker.id && u.text.includes(w)); }
}
const isMe = (r?: Ref) => r?.ref === 'me';
/** Verbs that sound alike once conjugated: 살게요 (buy, live), 써요 (use, write, wear), 불러요 (call, sing). */
function homonym(c: Clause, p: Pred): void {
  const has = (re: RegExp) => c.args.some(a => a.senses.some(s => re.test(s.concept)) || re.test(conceptOf(a)));
  if (p.concept === 'act.live' && /^(lge|lgeyo|llae|llaeyo|seyo|did|will_)$/.test(p.end) && !(has(/^place\./) || c.adv.some(a => /with|alone|time\.long/.test(a)) || c.args.some(a => a.roles.some(r => /^(in|at|and)$/.test(r)) || a.rel)) && (/^lge/.test(p.end) || c.args.some(a => GOODS.test(conceptOf(a))))) p.concept = 'act.buy';
  if (p.concept === 'act.write') { if (has(/^item\.(hat|glasses|mask|helmet)/)) p.concept = 'act.wear'; else if (c.args.some(a => a.ref.ref === 'kind' && conceptOf(a) === 'act.phone_call' && !!(a.ref = { ref: 'kind', concept: 'item.phone' })) || c.args.some(a => /^place\.(?!here|there|yonder)|^item\.(?!letter|paper|form|document|notebook|pen|pencil|certificate|contract|papers|thing)|phone_call|topic\.(wifi|electricity|speech|polite_speech)|^act\./.test(conceptOf(a)) && !a.roles.some(r => /^(in|at|by)$/.test(r)))) p.concept = 'act.use'; }
  if (/^act\.(call|blow)$/.test(p.concept) && has(/^topic\.(music|song|lullaby)/)) p.concept = 'act.sing';
  // 잠을 자다, 꿈을 꾸다: the noun repeats the verb. 사진을 찍다 is one thing to do.
  if (p.concept === 'act.sleep') c.args = c.args.filter(a => conceptOf(a) !== 'act.sleep'); if (p.concept === 'act.photograph') c.args = c.args.filter(a => conceptOf(a) !== 'item.photo');
}
const mentions = (args: Arg[], ...r: Role[]) => args.some(a => a.roles.some(x => r.includes(x)) && !/^(me|you|us)$/.test(a.ref.ref));
const staffSpeaks = (ctx: HearContext) => !!ctx.speaker.job && ctx.speaker.job.place === ctx.place?.id;
