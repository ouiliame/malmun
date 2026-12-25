import { DAY, YEAR, dateOf, gaps, type Act, type ActOf, type Amount, type ConceptId, type GameTime, type Line, type Manner, type Meaning, type Money, type Person, type Place, type Prop, type Ref, type SpeakContext, type When } from '../../core';
import { END, type Level } from './ending';
import { josa, tailOf } from './hangul';
import { COUNTER, COUNT_OF, SAID, VERB, WORD, type Verb } from './lexicon';
import { be, conj, type Fix } from './verb';
import { counted, sino } from './number';

/** What the city can tell about names. */
export interface Book { person(id: string): Person | null; place(id: string): Place | null; item(id: string): string | null; word(c: ConceptId): string | null; player: string; /** English of a name written in Korean. */ en?(name: string): string | null }

/** Deeds and phrases that are more than one word. */
const PHRASE: Record<string, [ko: string, frame?: string]> = {
  'act.keep_promise': ['약속을 지키다', 'x'], 'act.break_promise': ['약속을 어기다', 'x'], 'act.not_repay': ['돈을 안 갚다', 'x'], 'act.fight': ['싸우다', 'and'], 'act.quarrel': ['말다툼하다', 'and'], 'act.trespass': ['남의 집에 몰래 들어가다', 'x'], 'act.vandalize': ['망가뜨리다'], 'act.litter': ['쓰레기를 함부로 버리다', 'x'], 'act.mischief': ['장난치다', 'x'], 'act.ignore': ['무시하다'], 'act.be_rude': ['무례하게 굴다', 'h'], 'act.be_kind': ['친절하게 대해 주다', 'h'], 'act.be_fined': ['벌금을 내다', 'x'],
  'weather.overcast': ['날이 흐리다', 'a'], 'weather.fair': ['날이 맑다', 'a'], 'weather.drizzle': ['비가 조금 오다', 'x'], 'weather.storm': ['천둥이 치다', 'x'], 'weather.dust': ['황사가 심하다', 'a'],
  'act.start_job': ['일을 시작하다', 'x'], 'act.lose_job': ['일을 그만두게 되다', 'x'], 'act.show_way': ['길을 알려 주다', 'h'], 'act.court': ['마음이 있다', 'h'], 'act.save': ['구해 주다'], 'act.have_baby': ['아기를 낳다', 'x'], 'act.speak': ['하다'], 'act.top_up': ['충전하다'], 'act.start_dating': ['사귀다', 'and'], 'act.break_up': ['헤어지다', 'and'], 'act.get_married': ['결혼하다', 'and'], 'act.eat_here': ['드시고 가다', 'x'], 'act.do_homework': ['숙제하다', 'x'], 'act.lower_price': ['깎다'], 'act.kiss': ['뽀뽀하다', 'h'], 'act.disappear': ['없어지다', 'x'], 'act.get_dark': ['어두워지다', 'x'], 'act.propose': ['청혼하다', 'h'], 'act.fall_ill': ['병이 나다', 'x'],
  'weather.rain': ['비가 오다', 'x'], 'weather.snow': ['눈이 오다', 'x'], 'weather.wind': ['바람이 불다', 'x'], 'weather.fog': ['안개가 끼다', 'x'], 'weather.typhoon': ['태풍이 오다', 'x'], 'weather.sun': ['해가 나다', 'x'], 'weather.cloud': ['구름이 끼다', 'x'], 'feeling.sad': ['슬프다', 'a'], 'feeling.angry': ['화나다', 'x'], 'feeling.surprised': ['놀라다', 'x'], 'feeling.fine': ['잘 지내다', 'x'], 'feeling.love': ['사랑하다'], 'feeling.heartbroken': ['마음이 아프다', 'a'], 'quality.true': ['진짜다', 'x'], 'quality.dishonest': ['정직하지 않다', 'a'], 'event.fire': ['불이 나다', 'x'], 'act.be_closed': ['문을 닫다', 'x'], 'act.be_open': ['문을 열다', 'x'], 'act.close': ['닫다'], 'act.run_out': ['다 떨어지다', 'x'], 'act.work': ['일하다', 'x'], 'act.stop': ['세우다'], 'act.perm': ['파마하다', 'x'], 'act.exist': ['있다', 'x'], 'act.be_quiet': ['조용히 하다', 'x'],
  'act.pay': ['계산하다'], 'act.wear': ['입다'], 'act.take_time': ['걸리다', 'x'], 'act.bring': ['가져오다'], 'act.look_after': ['봐주다'], 'act.talk': ['이야기하다', 'and'], 'act.write': ['쓰다'], 'act.want': ['원하다'], 'act.happen': ['생기다', 'x'], 'act.congratulate': ['축하하다'], 'act.gossip': ['남 얘기를 하다', 'x'],
};
const COPULA = /^(family|person|job|topic|item|food|drink|place|time|number|event|body)\./;
const HON_KIN = /^family\.(mother|father|parents|grandmother|grandfather|uncle|aunt)$|^person\.(old_man|old_woman|guest)$|^job\.(teacher|doctor|boss|priest|monk)$/;
const WEEK = '월화수목금토일';

/** Two wordings, always the same one for the same reply, so that the English beside it can follow. */
export const second = (m: Meaning): boolean => JSON.stringify(m.answers ?? '').length % 2 === 1;
/** What a bare yes, no or 네, 좋아요 answers decides how it is put. Null: the plain word will do. */
export function reply(m: Meaning, a: Act, shop: boolean): [polite: string, casual: string, formal: string, en: string] | null {
  const q = m.answers?.act; if (!q) return null; const two = second(m), ask = 'prop' in m.answers! ? m.answers!.prop : undefined;
  if (a.act === 'yes') { if (q === 'thank') return ['아니에요.', '아니야, 뭘.', '아닙니다.', 'Not at all.']; if (q === 'farewell') return shop ? ['네, 또 오세요.', '응, 또 와.', '네, 또 오십시오.', 'Yes, come again.'] : ['네, 들어가세요.', '응, 들어가.', '네, 들어가십시오.', 'Yes, take care.']; if (/^(order|request|cancel|return_goods)$/.test(q)) return m.acts.length > 1 ? null : ['네, 알겠습니다.', '응, 알았어.', '네, 알겠습니다.', 'Yes, of course.']; if (q === 'ask' && ask?.mode === 'may') return ['네, 그러세요.', '응, 그래.', '네, 그러십시오.', 'Yes, go ahead.']; if (q === 'tell' && /act\.die$/.test(ask?.pred ?? '')) return ['아이고, 상심이 크시겠어요.', '아이고, 많이 힘들겠다.', '얼마나 상심이 크십니까.', 'Oh, I’m so sorry.']; if (q === 'tell' && !ask?.when) return two ? ['아, 그래요?', '아, 그래?', '그렇습니까?', 'Oh, really?'] : ['그렇군요.', '그렇구나.', '그렇군요.', 'I see.']; return null; }
  if (a.act === 'accept') { if (/^(order|request|cancel|return_goods|forbid|haggle)$/.test(q)) return shop ? two ? ['네, 그렇게 해 드릴게요.', '응, 그렇게 해 줄게.', '네, 그렇게 해 드리겠습니다.', 'Yes, I’ll do that for you.'] : ['네, 알겠습니다.', '응, 알았어.', '네, 알겠습니다.', 'Yes, certainly.'] : ['네, 그럴게요.', '응, 그럴게.', '네, 그러겠습니다.', 'Yes, I will.']; if (q === 'offer') return ['네, 고맙습니다.', '응, 고마워.', '네, 감사합니다.', 'Yes, thank you.']; if (q === 'promise') return shop ? ['네, 또 오세요.', '응, 또 와.', '네, 또 오십시오.', 'Yes, come again.'] : ['네, 그러세요.', '응, 그래.', '네, 그러십시오.', 'Yes, do.']; return null; }
  if (a.act === 'decline' && !a.why) { if (q === 'offer' || q === 'give') return ['아니요, 괜찮아요. 고맙습니다.', '아니, 괜찮아. 고마워.', '괜찮습니다. 감사합니다.', 'No, I’m fine. Thank you.']; if (/^(order|request|haggle|cancel|return_goods|ask|apply|rent)$/.test(q)) return two ? ['죄송해요, 그건 좀 어려워요.', '미안, 그건 좀 어려워.', '죄송합니다만, 그건 어렵습니다.', 'Sorry, that’s a bit difficult.'] : ['죄송하지만 안 되겠어요.', '미안, 안 되겠다.', '죄송합니다만, 안 되겠습니다.', 'I’m sorry, I can’t.']; if (/^(invite|ask_out)$/.test(q)) return ['죄송해요, 어려울 것 같아요.', '미안, 어려울 것 같아.', '죄송합니다만, 어렵겠습니다.', 'Sorry, I don’t think I can.']; }
  return null;
}
/** A price given in answer to a haggle, said the way it is said over a counter. */
export function counter(m: Meaning, money: (n: number) => string): [ko: string, kc: string, en: (won: string) => string] | null {
  if (m.answers?.act !== 'haggle' || m.acts.length !== 2) return null; const [a, b] = m.acts; if (b.act !== 'tell' || b.prop.pred !== 'act.cost' || b.prop.money === undefined) return null; const n = money(b.prop.money);
  if (a.act === 'accept') return [`네, ${n}에 드릴게요.`, `응, ${n}에 줄게.`, w => `All right, you can have it for ${w}.`]; if (a.act === 'no' && m.manner.warmth >= 0) return [`그건 좀 어렵고요, ${n}까지 해 드릴게요.`, `그건 좀 어렵고, ${n}까지 해 줄게.`, w => `That’s a bit difficult, but I can go down to ${w}.`]; return a.act === 'decline' || a.act === 'no' ? [`죄송해요, ${n} 밑으로는 안 돼요.`, `미안, ${n} 밑으로는 안 돼.`, w => `Sorry, I can’t go below ${w}.`] : null;
}

export function speakKo(m: Meaning, ctx: SpeakContext, book: Book): string {
  const { speaker, listener } = ctx, r = ctx.rng, lv: Level = ctx.speech, mood = m.manner, casual = lv === 'casual', formal = lv === 'formal';
  const pick = <T,>(...x: T[]): T => (ctx.simple ? x[0] : r.pick(x)), age = (p: Person) => (ctx.now - p.born) / YEAR, by = <T,>(c: T, p: T, f: T): T => (casual ? c : formal ? f : p);
  const shop = !!speaker.job && speaker.job.place === ctx.place?.id, warm = mood.warmth > 0.45 || (mood.warmth > 0.1 && speaker.temper.warm > 0.4), cold = mood.warmth < -0.25 || mood.courtesy < -0.35, child = !!listener && age(listener) < 13;

  /** An agent names the address; everybody else says 집. */ const letting = m.acts.some(a => a.act === 'rent');
  // ---------- naming ----------
  function called(p: Person): string {
    if (p.id === book.player && !p.name.given) return casual ? '너' : shop ? '손님' : '그쪽';
    const g = p.name.given || p.name.latin.split(' ')[0], full = p.name.family + p.name.given, a = age(p), role = p.job?.role;
    if (casual && p === listener) return josa(g, '아');
    if (age(p) < 14) return tailOf(g) ? g + '이' : g;
    if (role === 'job.teacher' || role === 'job.doctor') return `${p.name.family} 선생님`; if (/job\.(boss|shopkeeper|owner)/.test(role ?? '')) return `${p.name.family} 사장님`;
    if (a > 62 && a - age(speaker) > 12) return `${full} ${p.sex === 'f' ? '할머니' : '할아버지'}`; if (casual && Math.abs(a - age(speaker)) < 12) return tailOf(g) ? g + '이' : g; return `${g || full} 씨`;
  }
  const word = (c: ConceptId): string => ({ 'food.breakfast': '아침', 'food.lunch': '점심', 'food.dinner': '저녁', 'item.trash': '쓰레기' } as Record<string, string>)[c] ?? book.word(c) ?? WORD.get(c) ?? (VERB.get(c) ? conj(VERB.get(c)!.dict, VERB.get(c)!.adj ? END.did : END.now) + ' 거' : (gaps.miss(c), c.split('.')[1].replace(/_/g, ' ')));
  const mine = (o: Ref): string => (o.ref === 'me' ? (casual ? '내' : '제') : o.ref === 'us' ? '우리' : o.ref === 'you' ? (casual ? '네' : listener?.name.given ? `${called(listener)}` : '') : `${np(o)}`);
  function np(x: Ref): string {
    switch (x.ref) {
      case 'me': return casual ? '나' : '저'; case 'us': return '우리'; case 'you': return casual ? '너' : listener ? called(listener) : '';
      case 'person': { const p = book.person(x.id); return !p ? '그 사람' : p === listener ? np({ ref: 'you' }) : p === speaker ? np({ ref: 'me' }) : called(p); }
      case 'place': { const h = book.place(x.id); return !h ? '거기' : h.kind === 'home' && !letting ? '집' : h.name.text; } case 'item': return book.item(x.id) ?? '그거'; case 'door': return '문'; case 'unknown': return x.text;
      case 'kind': {
        if (x.name) return x.concept.startsWith('person.') ? `${x.name} 씨` : x.name;
        if (x.concept === 'item.thing') return x.near === 'here' ? '이거' : x.near === 'there' ? '그거' : x.of ? `${mine(x.of)} 거` : '거'; if (x.concept === 'person.person' && x.near) return x.near === 'here' ? '이분' : casual ? '걔' : '그분';
        let w = word(x.concept); if (/^family\.(mother|father)$/.test(x.concept) && casual) w = x.concept.endsWith('mother') ? '엄마' : '아빠'; if (/^job\.(boss)$/.test(x.concept)) w = '사장님';
        if (x.concept === 'family.older_brother') w = (x.of?.ref === 'me' || !x.of ? speaker : listener ?? speaker).sex === 'f' ? '오빠' : '형'; if (x.concept === 'family.older_sister') w = (x.of?.ref === 'me' || !x.of ? speaker : listener ?? speaker).sex === 'f' ? '언니' : '누나';
        if (/^family\./.test(x.concept) && x.of?.ref === 'me' && !casual) return `저희 ${w}`; if (/^family\./.test(x.concept) && x.of?.ref === 'me') return `우리 ${w}`;
        return `${x.near === 'here' ? '이 ' : x.near === 'there' ? '그 ' : ''}${x.of ? (mine(x.of) ? mine(x.of) + ' ' : '') : ''}${w}`;
      }
    }
  }
  const J = (w: string, p: string): string => (p === '이' ? (w === '저' ? '제가' : w === '나' ? '내가' : w === '너' ? '네가' : w === '누구' ? '누가' : josa(w, '이')) : josa(w, p));
  const isPerson = (x: Ref) => x.ref === 'person' || x.ref === 'me' || x.ref === 'you' || x.ref === 'us' || (x.ref === 'kind' && /^(person|family|job)\./.test(x.concept));
  function respected(x?: Ref): boolean { if (!x) return false; if (x.ref === 'you') return !casual && !child; if (x.ref === 'person') { const p = book.person(x.id); if (p === listener) return !casual && !child; return !!p && p !== speaker && age(p) > 60 && age(p) - age(speaker) > 10; } return x.ref === 'kind' && HON_KIN.test(x.concept) && !(casual && /mother|father/.test(x.concept) && x.of?.ref === 'me'); }

  // ---------- pieces ----------
  const money = (n: Money): string => (n % 10000 === 0 && n >= 10000 ? `${n / 10000 >= 10 ? n / 10000 : ['', '', '이', '삼', '사', '오', '육', '칠', '팔', '구'][n / 10000]}만 원` : n < 10000 && n % 1000 === 0 ? `${sino(n)} 원` : `${n.toLocaleString('ko-KR')}원`);
  function hourOf(t: GameTime): string { const d = dateOf(t), h = d.hour % 12 || 12, H = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'][h]; const part = d.hour < 6 ? '새벽 ' : d.hour < 11 ? '아침 ' : d.hour < 13 ? '' : d.hour < 18 ? '오후 ' : d.hour < 21 ? '저녁 ' : '밤 '; return `${part}${H} 시${d.minute === 30 ? ' 반' : d.minute ? ` ${d.minute}분` : ''}`; }
  function moment(t: GameTime): string { const days = Math.floor(t / DAY) - Math.floor(ctx.now / DAY); return `${days === 0 ? '' : days === 1 ? '내일 ' : days === 2 ? '모레 ' : days === -1 ? '어제 ' : days > 0 && days < 7 ? WEEK[dateOf(t).weekday] + '요일 ' : `${dateOf(t).month}월 ${dateOf(t).date}일 `}${hourOf(t)}`; }
  function when(w?: When): string {
    if (!w) return ''; if (w.from !== undefined || w.to !== undefined) return [w.from !== undefined ? moment(w.from) + '부터' : '', w.to !== undefined ? moment(w.to) + '까지' : ''].filter(Boolean).join(' '); if (w.at !== undefined) return (w.concept === 'time.every_day' ? `매일 ${hourOf(w.at)}` : w.concept === 'time.weekday' ? `평일 ${hourOf(w.at)}` : w.concept === 'time.weekend' ? `주말 ${hourOf(w.at)}` : moment(w.at)) + '에'; if (!w.concept || w.concept === 'time.now') return '';
    const x = WORD.get(w.concept) ?? ''; return !x ? '' : /지금|오늘$|내일|모레|어제|그저께|매|요즘|아까|이따|나중에|올해|내년|작년|다음에|방금|벌써|곧/.test(x) ? x : x + '에';
  }
  const unit = (a: Amount, what?: Ref): { word: string; sys: 'n' | 's' } => COUNTER.get(a.unit ?? (what?.ref === 'kind' ? COUNT_OF.get(what.concept) : undefined) ?? 'number.piece') ?? { word: '개', sys: 'n' };
  const count = (a: Amount, what?: Ref): string => (a.vague === 'some' ? '조금' : a.vague === 'many' ? '많이' : a.vague === 'few' ? '조금' : a.vague === 'all' ? '다' : counted(a.n, unit(a, what)));
  const lines = (l: Line[]): string => l.map((x, i) => { const mods = x.mods.filter(q => !q.not && VERB.get(q.concept)?.adj).map(q => conj(VERB.get(q.concept)!.dict, END.did) + ' ').join(''), t = `${mods}${np(x.what)}${x.qty.n === 1 && !x.qty.unit && !x.qty.vague ? (l.length > 1 || ctx.simple ? ' ' + (/^(food|item)\./.test((x.what as { concept?: string }).concept ?? '') ? '하나' : count(x.qty, x.what)) : ' ' + (unit(x.qty, x.what).word === '개' ? '하나' : count(x.qty, x.what))) : ' ' + count(x.qty, x.what)}`; return i < l.length - 1 ? josa(t, '이랑') : t; }).join(' ');

  /** The verb of a claim, with its noun part split off so that 안 and 못 can stand before 하다. */
  interface Core { pre: string; dict: string; adj: boolean; frame: string; be?: string }
  function core(p: Prop): Core {
    const said = SAID.get(p.pred), k = PHRASE[p.pred] ?? (said && [said.ko, said.frame] as [string, string]), v: Verb | undefined = VERB.get(p.pred);
    if (p.pred === 'act.have') return { pre: '', dict: '있다', adj: false, frame: 'i' };
    if (k) { const i = k[0].lastIndexOf(' '); return { pre: i < 0 ? '' : k[0].slice(0, i + 1), dict: k[0].slice(i + 1), adj: k[1] === 'a', frame: k[1] ?? '' }; }
    if (v) return { pre: '', dict: v.dict, adj: v.adj, frame: v.frame };
    if (COPULA.test(p.pred)) return { pre: '', dict: '이다', adj: true, frame: 'x', be: word(p.pred) }; if (!/^act\.(do|be|exist)$/.test(p.pred)) gaps.miss(p.pred); return { pre: '', dict: '하다', adj: false, frame: 'x' };
  }
  type Mood = 'say' | 'ask' | 'bid' | 'forbid' | 'let' | 'will' | 'offer' | 'because' | 'since' | 'if';
  function finish(c: Core, p: Prop, how: Mood, hon: boolean): string {
    let { dict } = c, pre = c.pre; const f: Fix = { hon, past: p.tense === 'past' }, no = !!p.not;
    if (dict === '이다') return copula(c.be ?? '', f, how, no);
    if (no && p.mode !== 'can') { const swap = ({ 있다: '없다', 알다: '모르다', 맛있다: '맛없다', 재미있다: '재미없다' } as Record<string, string>)[dict]; if (swap) dict = swap; }
    const neg = no && !/^(없다|모르다|맛없다|재미없다)$/.test(dict), do_ = /^(.+)하다$/.exec(dict), split = do_ && !c.adj && (do_[1].length >= 2 || /^(일|말)$/.test(do_[1]));
    let head = pre + (neg ? (p.mode === 'can' ? (split ? `${do_![1]} 못 ` : '못 ') : split ? `${do_![1]} 안 ` : '안 ') : ''); if (neg && split) dict = '하다';
    if (p.pred === 'act.exist' && f.hon) dict = no ? '안 계시다' : '계시다'; if (dict === '안 계시다') { head += '안 '; dict = '계시다'; }
    // An honorific verb already carries 시.
    const V = (e: (typeof END)[keyof typeof END], x: Fix = f): string => head + conj(dict, e, x), aux = (stemEnd: string, next: string, e: (typeof END)[keyof typeof END], x: Fix = f): string => `${head}${stemEnd} ${conj(next, e, x)}`;
    const out = (body: string, next: string, x: Fix): string => { const say = (e: (typeof END)[keyof typeof END]) => (body ? `${body} ${conj(next, e, x)}` : V(e, x)); return closing(say, x, how, c.adj, p); };
    if (how === 'because') return p.mode === 'want' ? aux(conj(dict, END.go), '싶다', END.seo, { hon: f.hon }) : p.mode === 'must' ? aux(conj(dict, END.must), '하다', END.seo, {}) : V(END.seo, { hon: f.hon }); if (how === 'since') return p.mode === 'must' ? aux(conj(dict, END.must), '하다', END.because, {}) : V(END.because); if (how === 'if') return V(END.if);
    if (how === 'bid') return casual ? V(END.a, {}) : formal ? V(END.sipsio, {}) : V(END.yo, { hon: true });
    if (how === 'forbid') return `${head}${conj(dict, END.ji)} ${casual ? '마' : formal ? '마십시오' : '마세요'}`;
    if (how === 'let') return casual ? V(pick(END.ja, END.llae), {}) + '' : formal ? V(END.sida, {}) : V(pick(END.lkkayo, END.lkkayo, END.llaeyo), {}) + '';
    if (how === 'will') return casual ? V(END.lge, {}) : formal ? V(END.nida, { gess: true }) : V(END.lgeyo, {});
    if (p.tense === 'now' && !p.mode && !no && !c.adj && /^act\./.test(p.pred) && !/act\.(exist|not_exist|know|not_know|like|dislike|love|want|need|cost|be_right|be_wrong)$/.test(p.pred)) return out(head + conj(dict, END.go), f.hon ? '계시다' : '있다', {});
    if (p.mode === 'want') return out(head + conj(dict, END.go), '싶다', f); if (p.mode === 'must') return out(head + conj(dict, END.must), '하다', f); if (p.mode === 'may') return out(head + conj(dict, END.even), '되다', { past: f.past });
    if (p.mode === 'can' && !no) return out(`${head}${conj(dict, END.will, { hon: f.hon && !!c.dictHon })} 수`, '있다', { past: f.past, hon: false });
    if (p.tense === 'future') return how === 'ask' ? V(casual ? END.lkka : END.yo, casual ? {} : f) + '' : `${V(END.will, { hon: f.hon })} ${casual ? '거야' : formal ? '겁니다' : '거예요'}`;
    return out('', '', f);
  }
  interface Core { dictHon?: boolean }
  function closing(say: (e: (typeof END)[keyof typeof END]) => string, f: Fix, how: Mood, adj: boolean, p: Prop): string {
    if (how === 'ask') return casual ? say(pick(END.a, END.a, END.ni)) : formal ? say(END.nikka) : say(f.hon || r.chance(0.8) || ctx.simple ? END.yo : END.nayo);
    if (formal) return say(END.nida); const notice = adj && !f.past && !p.not && p.who?.ref !== 'me' && !p.mode && !!p.who && /^(quality|weather)\./.test(p.pred) && !ctx.simple;
    if (notice && r.chance(0.45)) return casual ? say(END.ne) : say(END.neyo); return casual ? say(END.a) : say(END.yo);
  }
  function copula(n: string, f: Fix, how: Mood, no: boolean): string {
    if (no) { const h = J(n, '이') + ' '; return h + (how === 'ask' ? (casual ? '아니야' : formal ? '아닙니까' : '아니에요') : f.past ? (casual ? '아니었어' : formal ? '아니었습니다' : '아니었어요') : casual ? '아니야' : formal ? '아닙니다' : '아니에요'); }
    if (how === 'because' || how === 'since') return be(n, 'because'); if (how === 'if') return be(n, 'if');
    if (f.hon) return n + (f.past ? by('이셨어', '이셨어요', '이셨습니다') : how === 'ask' && formal ? '이십니까' : by('이셔', tailOf(n) ? '이세요' : '세요', '이십니다')); if (f.past) return be(n, by('pastcasual', 'past', 'pastformal') as 'past'); return be(n, how === 'ask' && formal ? 'formalq' : by('casual', 'yo', 'formal'));
  }
  const ASKED: Record<string, string> = { who: '누구', what: '뭐', where: '어디', when: '언제', why: '왜', how: '어떻게', how_many: '얼마나', which: '어느 거', to: '어디', with: '누구' };

  /** One clause. seek leaves a slot for the question word. */
  const SAME: Record<string, ConceptId> = { 'act.be_at': 'act.exist', 'feeling.well': 'feeling.fine', 'act.marry': 'act.get_married', 'act.be_called': 'person.name', 'act.come_from': 'act.come', 'act.speak_formally': 'act.speak_politely' };
  function clause(p: Prop, how: Mood, seek?: string): string {
    if (p.pred === 'act.have' && p.tense === 'past' && p.what?.ref === 'kind' && p.what.concept === 'person.baby' && !p.not) p = { ...p, pred: 'act.have_baby', what: undefined };
    if (p.pred === 'act.be_not') p = { ...p, pred: 'act.be', not: true };
    if (p.pred === 'act.eat' && !p.what && !seek && p.tense === 'past') p = { ...p, what: { ref: 'kind', concept: casual || p.who?.ref !== 'you' ? 'food.cooked_rice' : 'food.meal' } };
    // 누구 만났어요: with a subject given, the question is about the object.
    if (seek === 'who' && p.who && p.pred !== 'act.be') { p = { ...p, what: { ref: 'unknown', text: '누구' } }; seek = undefined; }
    // 화났어요, 놀랐어요: states told in the past form.
    if (/^feeling\.(angry|surprised)$/.test(p.pred) && (!p.tense || p.tense === 'now') && !p.not) p = { ...p, tense: 'past' };
    // 감기에 걸렸어요, 소화가 안 돼요
    if (p.pred === 'feeling.sick' && p.what?.ref === 'kind' && /^body\.(cold|flu|indigestion|fever|cough|body_aches|hangover)$/.test(p.what.concept)) { const ill = p.what.concept.slice(5), s_ = p.who && p.who.ref !== 'me' && !(p.who.ref === 'you') ? J(np(p.who), '은') + ' ' : '', V = (d: string, past: boolean) => (how === 'because' ? conj(d, END.seo) : conj(d, how === 'ask' ? (casual ? END.a : formal ? END.nikka : END.yo) : casual ? END.a : formal ? END.nida : END.yo, { past, hon: p.who?.ref === 'you' && !casual })); return s_ + ({ cold: `감기에 ${V('걸리다', true)}`, flu: `독감에 ${V('걸리다', true)}`, indigestion: `소화가 안 ${V('되다', false)}`, fever: `열이 ${V('나다', false)}`, cough: `기침이 ${V('나다', false)}`, body_aches: `몸살이 ${V('나다', true)}`, hangover: `술이 덜 ${V('깨다', true)}` } as Record<string, string>)[ill]; }
    if (p.pred === 'feeling.sick' && p.where && !p.what && how === 'say') return `몸이 안 좋아서 ${np(p.where)}에 ${conj('있다', casual ? END.a : formal ? END.nida : END.yo, { past: p.tense === 'past', hon: respected(p.who) })}`;
    // 책 읽었어요, 장 봤어요: verbs that want their usual object.
    if (!p.what && !seek && how !== 'bid' && how !== 'forbid') { const at = p.where?.ref === 'place' ? book.place(p.where.id)?.kind : undefined, usual = ({ 'act.read': 'item.book', 'act.drink': at === 'bar' ? 'drink.alcohol' : 'drink.coffee', 'act.see': at === 'cinema' ? 'topic.film' : at === 'museum' ? 'event.exhibition' : '' } as Record<string, string>)[p.pred]; if (usual) p = { ...p, what: { ref: 'kind', concept: usual as ConceptId } }; }
    if (p.pred === 'act.like' && p.what?.ref === 'kind' && VERB.get(p.what.concept) && /^act\./.test(p.what.concept)) { const d = p.what.concept === 'act.read' ? '책 읽다' : VERB.get(p.what.concept)!.dict; p = { ...p, what: { ref: 'unknown', text: `${conj(d, END.now)} 거` } }; const c0 = core(p); return `${p.who && p.who.ref !== 'me' && p.who.ref !== 'you' ? J(np(p.who), '은') + ' ' : ''}${(p.what as { text: string }).text} ${finish(c0, p, how, respected(p.who) && how !== 'let')}`; }
    if (/^act\.(do|work)$/.test(p.pred) && p.what?.ref === 'kind' && p.what.concept.startsWith('job.') && !/job\.(job|work|part_time)/.test(p.what.concept)) { const w = word(p.what.concept).replace(/ (주인|직원|기사|일꾼)$/, ''); return how === 'ask' && p.tense === 'past' ? `${w} 일 해 ${by('봤어', '보셨어요', '보셨습니까')}` : clause({ ...p, pred: 'act.work', what: undefined, with: undefined }, how).replace(/일(해|합|했|하)/, `${w}${tailOf(w) && tailOf(w) !== 'ㄹ' ? '으로' : '로'} 일$1`); }
    if (p.how?.length && !p.what) p = { ...p, how: undefined };
    const kin = /^(family|person)\./.test(p.pred) && core(p).be !== undefined;
    const c = core(p), bits: string[] = [], subj = p.who, hon = respected(subj) && how !== 'let' && how !== 'will' && !/^weather/.test(p.pred);
    if (p.because) bits.push(p.because.mode === 'if' ? clause(p.because, 'if') : clause(p.because, how === 'bid' || how === 'let' || how === 'forbid' ? 'since' : 'because'));
    const w = when(p.when), Q = (k: string) => ASKED[k];
    if (w) bits.push(w); else if (seek === 'when') bits.push('언제');
    const two = p.pred === 'act.have' || c.frame === 'i';
    if (seek === 'who') bits.push(c.dict === '이다' || p.pred === 'act.be' ? '' : '누가');
    else if (subj && !(subj.ref === 'you' && (how !== 'say' || !casual)) && !(subj.ref === 'me' && (how !== 'say' || p.tense !== 'habit') && !(how === 'say' && ctx.simple && false)) && subj.ref !== 'us') bits.push(J(np(subj), how === 'say' && !two && (isPerson(subj) || subj.ref === 'place') && p.pred !== 'weather.rain' || c.dict === '이다' || p.pred === 'act.be' || (two && isPerson(subj)) ? '은' : c.adj && !isPerson(subj) && how === 'say' ? pick('이', '은') : '이'));
    else if (subj?.ref === 'us' && how === 'say') bits.push('우리는');
    if (seek === 'with') bits.push('누구랑'); else if (p.with) bits.push(p.with.ref === 'kind' && /item\.(card|cash|phone|car|bus|taxi|bicycle|subway|train)|topic\.(korean|english)/.test(p.with.concept) ? J(np(p.with), '으로') : J(np(p.with), casual || warm ? '이랑' : '과'));
    const moves = /^act\.(go|come|enter|come_in|return|come_back|go_up|go_down|attend|arrive|move_house|sit|lie_down|show_way)$/.test(p.pred);
    if (seek === 'where') bits.push(/^act\.(exist|live|be|sit|go|come)$/.test(p.pred) || c.dict === '아프다' ? (c.dict === '아프다' ? '어디가' : p.pred === 'act.come' ? '어디에서' : '어디') : '어디서'); else if (p.where) bits.push(np(p.where) + (/^act\.(exist|live|sit|have|put|stay)$/.test(p.pred) ? '에' : '에서'));
    if (seek !== 'to' && p.to && p.pred === 'act.take_time') bits.push(np(p.to) + '까지'); else if (seek === 'to') bits.push(moves ? '어디' : '누구한테'); else if (p.to && !(p.to.ref === 'me' && how === 'bid') && !(p.to.ref === 'you' && how !== 'say')) bits.push(np(p.to) + (isPerson(p.to) ? (respected(p.to) ? '께' : '한테') : how === 'bid' && /act\.go$/.test(p.pred) ? '' : '에'));
    if (seek === 'why') bits.push('왜'); if (seek === 'how') bits.push('어떻게');
    if (seek === 'what' || seek === 'which') bits.push(p.what && p.what.ref === 'kind' ? `${seek === 'which' ? '어느' : '무슨'} ${word(p.what.concept)}` : seek === 'which' ? '어느 거' : c.dict === '있다' ? '뭐가' : '뭐');
    else if (seek === 'how_many') { const u = unit(p.amount ?? { n: 1 }, p.what); if (p.what) bits.push(np(p.what)); bits.push(p.pred === 'act.take_time' ? '얼마나' : `몇 ${u.word}`); }
    else if (p.what && p.pred !== 'act.be' && !kin) {
      const how_ = p.how?.filter(q => VERB.get(q.concept)?.adj).map(q => conj(VERB.get(q.concept)!.dict, END.did) + ' ').join('') ?? '', n = how_ + np(p.what), person = isPerson(p.what);
      const part = c.frame === 'and' ? '이랑' : c.frame === 'h' && person ? '한테' : c.frame === 'x' || c.frame === 'i' || c.adj ? '이' : '을';
      const drop = !person && part === '을' && !formal && !p.amount && (how !== 'say' || r.chance(0.35)) && !ctx.simple, loc = moves && !person;
      bits.push(loc ? n + '에' : drop ? n : p.amount && !p.amount.vague ? `${part === '을' || part === '이' ? n : J(n, part)} ${count(p.amount, p.what)}` : part === '한테' ? n + (respected(p.what) ? '께' : '한테') : J(n, part)); if (p.amount?.vague) bits.push(count(p.amount));
    } else if (p.amount && c.dict !== '이다' && !/^number\./.test(p.pred)) bits.push(count(p.amount));
    if (p.money !== undefined && !/^act\.(cost)$/.test(p.pred)) bits.push(J(money(p.money), '을'));
    if (p.pred === 'act.be') { const x = seek === 'who' ? '누구' : seek === 'what' ? '' : p.money !== undefined ? '' : p.what ? np(p.what) : ''; if (seek === 'what') { bits.pop(); bits.push(how === 'ask' && formal ? '무엇입니까' : copula('뭐', { hon: false }, how, false)); } else if (seek === 'when') { bits.splice(bits.indexOf('언제'), 1); bits.push(be('언제', by('casual', 'yo', 'formalq'))); } else if (seek === 'how') { bits.splice(bits.indexOf('어떻게'), 1); bits.push(by('어때', hon ? '어떠세요' : '어때요', '어떻습니까')); } else if (x) bits.push(copula(p.amount && !p.what ? count(p.amount) : x, { hon: hon && isPerson(p.what ?? { ref: 'me' }), past: p.tense === 'past' }, how, !!p.not)); return bits.filter(Boolean).join(' '); }
    if (p.pred === 'act.exist' && seek === 'where' && subj && !isPerson(subj)) { const i = bits.indexOf('어디'); bits.splice(i, 1); return [...bits, pick(be('어디', by('casual', 'yo', 'formalq')), `어디 ${by('있어', '있어요', '있습니까')}`)].filter(Boolean).join(' '); }
    if (c.be !== undefined) { const of = p.what ? mine(p.what) : ''; c.be = p.pred.startsWith('number.') && p.amount ? counted(p.amount.n, COUNTER.get(p.pred) ?? { word: '개', sys: 'n' }) : (of ? of + ' ' : '') + word(p.pred); }
    bits.push(finish(c, p, how, hon)); return bits.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  }

  // ---------- acts ----------
  const Q = (s: string) => s + '?', S = (s: string) => s + '.', name = listener?.name.given ? called(listener) : '';
  const hello = (): string => { const h = dateOf(ctx.now).hour; if (casual) return pick('안녕.', '왔어?', name && !child ? `${name}, 안녕.` : '안녕.'); if (shop) return formal ? '어서 오십시오.' : pick('어서 오세요.', '네, 어서 오세요.', '안녕하세요, 어서 오세요.'); if (formal) return '안녕하십니까.'; return pick('안녕하세요.', '안녕하세요.', h < 10 ? '좋은 아침이에요.' : '안녕하세요.', warm && name && listener!.name.given ? `${name}, 안녕하세요.` : '안녕하세요.'); };
  /** 집, not 시장길 48 2층: nobody says an address when they mean home. */
  function act(a: Act): string {
    if (a.act === 'tell' && a.prop.pred === 'act.meet' && a.prop.who?.ref === 'us' && a.prop.when?.concept === 'time.long_ago') return by('오랜만이야!', '오랜만이에요!', '오랜만입니다.');
    if ('prop' in a && a.prop && SAME[a.prop.pred]) a = { ...a, prop: { ...a.prop, pred: SAME[a.prop.pred] } } as Act;
    if (a.act === 'invite' && a.prop.with?.ref === 'you') a = { ...a, prop: { ...a.prop, with: undefined } };
    if (a.act === 'tell' && a.prop.pred === 'number.count') return `${count({ n: a.prop.amount?.n ?? 1, unit: a.prop.amount?.unit ?? 'number.piece' })}${by('', '요', '입니다')}.`;
    if (a.act === 'tell' && a.prop.pred === 'number.person') return `${a.prop.who && !/^(us|me)$/.test(a.prop.who.ref) ? J(np(a.prop.who), '은') + ' ' : ''}${counted(a.prop.amount?.n ?? 1, { word: '명', sys: 'n' })}${by('이야', '이에요', '입니다')}.`;
    switch (a.act) {
      case 'greet': return hello(); case 'farewell': { const u = a.until?.concept, at = a.until?.at !== undefined ? moment(a.until.at) + '에 ' : ''; if (u === 'time.tomorrow' || at) return casual ? `${at || '내일 '}봐.` : `${at || '내일 '}${by('', '봐요', '뵙겠습니다')}.`; if (u) return by('또 봐.', '또 봐요.', '다음에 또 뵙겠습니다.'); return shop ? by('잘 가.', pick('안녕히 가세요.', '안녕히 가세요. 또 오세요.', '감사합니다. 또 오세요.'), '안녕히 가십시오.') : by(pick('잘 가.', '갈게, 또 봐.', '들어가.'), warm ? pick('조심히 가세요.', '안녕히 가세요.') : '안녕히 가세요.', '안녕히 가십시오.'); }
      case 'call': return by('저기.', '저기요.', '실례합니다.');
      case 'introduce': { if (a.who.ref !== 'me') return S(J(np(a.who), '은') + ' ' + be(a.name ?? word(a.job ?? 'person.friend'), by('casual', 'yo', 'formal'))); const o: string[] = []; if (a.name) o.push(by(`나는 ${be(a.name, 'casual')}`, `저는 ${josa(a.name, '이라')}고 해요`, `저는 ${josa(a.name, '이라')}고 합니다`)); if (a.from) o.push(`${WORD.get(a.from) ?? a.from}에서 ${by('왔어', '왔어요', '왔습니다')}`); if (a.job) o.push(`${a.name || a.from ? '' : by('나는 ', '저는 ', '저는 ')}${be(a.job === 'job.teacher' ? '교사' : word(a.job).replace(/님$/, ''), by('casual', 'yo', 'formal'))}`); return o.map(S).join(' '); }
      case 'thank': { const f = a.for, d = f && ({ 'act.help': '도와', 'act.comfort': '위로해', 'act.show_way': '길을 알려', 'act.compliment': '칭찬해', 'act.lend': '빌려', 'act.visit': '찾아와', 'act.save': '구해', 'act.rescue': '구해', 'act.give_back': '돌려', 'act.repay': '돈을 갚아', 'act.give': '챙겨', 'act.keep': '약속을 지켜', 'act.keep_promise': '약속을 지켜', 'act.lower_price': '깎아', 'act.wait': '기다려', 'act.invite': '초대해', 'act.come': '와', 'act.carry': '들어', 'act.look_after': '돌봐' } as Record<string, string>)[f.pred]; if (d && (!f.what || f.what.ref === 'me' || f.what.ref === 'you' || f.pred === 'act.keep')) return `${d}${/^(도와|빌려|돌려)$/.test(d) ? '' : ' '}${by('줘서 ', '주셔서 ', '주셔서 ')}${by('고마워.', pick('감사합니다.', '고마워요.', '고맙습니다.'), '감사합니다.')}`; } return (a.for ? clause({ ...a.for, tense: undefined, who: a.for.who ?? { ref: 'you' } }, 'because') + ' ' : '') + by(pick('고마워.', '고마워, 진짜.'), pick('감사합니다.', '고마워요.', '고맙습니다.'), '감사합니다.');
      case 'apologize': return (a.for ? clause({ ...a.for, tense: undefined, who: undefined }, 'because') + ' ' : '') + by('미안해.', pick('죄송해요.', '미안해요.'), '죄송합니다.');
      case 'forgive': return by(pick('괜찮아.', '됐어, 신경 쓰지 마.'), pick('괜찮아요.', '아니에요, 괜찮아요.', '괜찮아요. 신경 쓰지 마세요.'), '괜찮습니다.');
      case 'yes': return by(cold ? '어.' : pick('응.', '그래.'), '네.', '네.'); case 'no': return by('아니.', '아니요.', '아닙니다.');
      case 'dont_know': return by('글쎄, 잘 모르겠어.', pick('글쎄요, 잘 모르겠어요.', '잘 모르겠어요.', '저도 잘 모르겠네요.'), '잘 모르겠습니다.');
      case 'repair': switch (a.want) { case 'repeat': return by(pick('뭐라고?', '응? 다시 말해 줘.'), pick('네? 뭐라고요?', '죄송해요, 다시 한번 말씀해 주시겠어요?', '네? 잘 못 들었어요.'), '죄송합니다만, 다시 한번 말씀해 주시겠습니까?'); case 'slower': return by('천천히 말해 줘.', '조금 천천히 말씀해 주세요.', '조금 천천히 말씀해 주시겠습니까?'); case 'english': return by('영어로 말해 줄래?', '영어로 말씀해 주시겠어요?', '영어로 말씀해 주시겠습니까?'); case 'spelling': return by('써 줘.', '여기에 써 주세요.', '여기에 써 주십시오.'); case 'correct': return by('이거 맞아?', '이렇게 말하면 돼요?', '이렇게 말하면 됩니까?'); default: return a.of ? by(`“${a.of}”? 그게 뭐야?`, `“${a.of}”${tailOf(a.of) ? '이요' : '요'}? 그게 무슨 뜻이에요?`, `“${a.of}”${tailOf(a.of) ? '은' : '는'} 무슨 뜻입니까?`) : by('무슨 뜻이야?', '무슨 뜻이에요?', '무슨 뜻입니까?'); }
      case 'order': return (a.lines.length ? `${lines(a.lines)} ${by('줘', mood.courtesy > 0.6 ? '주시겠어요' : '주세요', '주십시오')}${mood.courtesy > 0.6 && lv === 'polite' ? '?' : '.'}` : a.how ? '' : by('주문할게.', '주문할게요.', '주문하겠습니다.')) + (a.how ? (a.lines.length ? ' ' : '') + (a.how === 'takeaway' ? by('포장해 줘.', '포장해 주세요.', '포장해 주십시오.') : a.how === 'here' ? by('먹고 갈게.', '먹고 갈게요.', '먹고 가겠습니다.') : by('배달해 줘.', '배달해 주세요.', '배달해 주십시오.')) : '');
      case 'cancel': return by('취소할게.', '취소해 주세요.', '취소하겠습니다.');
      case 'ask_price': return `${a.what ? (a.qty && a.qty.n > 1 ? np(a.what) : J(np(a.what), '이').replace(/거가$/, '거')) + ' ' : ''}${a.qty && a.qty.n > 1 ? count(a.qty, a.what) + '에 ' : ''}${by('얼마야?', '얼마예요?', '얼마입니까?')}`;
      case 'haggle': return a.offer !== undefined ? by(`${money(a.offer)}에 하자.`, pick(`${money(a.offer)}은 어때요?`.replace('원은', '원은'), `${money(a.offer)}에 드릴게요.`).replace(/에 드릴게요/, shop ? '에 드릴게요' : '에 주세요'), `${money(a.offer)}에 해 드리겠습니다.`) : by('좀 깎아 줘.', '좀 깎아 주세요.', '조금 깎아 주십시오.');
      case 'pay': return a.split ? by('따로 내자.', '따로 계산할게요.', '따로 계산하겠습니다.') : `${a.by ? { cash: '현금으로 ', card: '카드로 ', phone: '핸드폰으로 ' }[a.by] : ''}${a.money !== undefined ? money(a.money) + ' ' : ''}${by('낼게.', a.money !== undefined ? '드릴게요.' : '계산할게요.', '계산하겠습니다.')}`;
      case 'ask_bill': return by('계산해 줘.', '계산해 주세요.', '계산 부탁드립니다.');
      case 'sell': return `${lines(a.lines)} ${by('팔게.', '팔고 싶은데요.', '팔고 싶습니다.')}${a.money ? ` ${money(a.money)}${by('이야.', '이에요.', '입니다.')}` : ''}`; case 'return_goods': return `${a.lines.length ? a.lines.map(l => np(l.what)).join(', ') + ' ' : ''}${a.why?.pred === 'act.exchange' ? by('바꿔 줘.', '교환하고 싶어요.', '교환하고 싶습니다.') : by('환불해 줘.', '환불하고 싶어요.', '환불하고 싶습니다.')}`;
      case 'tell': return tell(a); case 'ask': return question(a);
      case 'request': { if (a.prop.pred === 'act.make' && a.prop.how) return a.prop.how.map(h => { const v = VERB.get(h.concept), w = word(h.concept); return v?.adj ? `${h.not ? '안 ' : ''}${conj(v.dict, { at: 'C', s: '게' })}` : `${w} ${h.not ? '빼고' : '넣어서'}`; }).join(' ') + by(' 해 줘.', ' 해 주세요.', ' 해 주십시오.'); const p = a.prop, by_ = clause({ ...p, who: undefined, mode: undefined, tense: undefined }, 'bid'); if (p.pred === 'act.wait') return by('잠깐만.', pick('잠깐만요.', '잠시만 기다려 주세요.'), '잠시만 기다려 주십시오.'); if (p.pred === 'act.give') return by_.replace(/주셔$|줘$/, casual ? '줘' : '주세요') + '.'; if (p.to?.ref === 'me' || mood.courtesy > 0.5 && !casual && !/act\.(eat|come_in|sit|take|be_careful)/.test(p.pred)) { const c = core(p), front = clause({ ...p, who: undefined, mode: undefined, tense: undefined }, 'bid'), last = finish(c, { ...p, mode: undefined, tense: undefined, not: undefined }, 'bid', false), give = c.pre + conj(c.dict, END.a).replace(/ ?줘$/, ''); return `${front.slice(0, front.length - last.length)}${give} ${by('줘', mood.courtesy > 0.5 ? '주시겠어요?' : '주세요', '주십시오')}`.replace(/([^?])$/, '$1.'); } return by_ + '.'; }
      case 'offer': return offer(a.prop); case 'give': return by(`자, ${np(a.what)}.`, pick(`여기요, ${np(a.what)}${tailOf(np(a.what)) ? '이에요' : '예요'}.`, '자, 받으세요.'), '여기 있습니다.');
      case 'invite': if (a.prop.pred === 'act.speak_casually') return casual ? '우리 말 놓자.' : '우리 말 편하게 할까요?'; return `${a.prop.with || clause(a.prop, 'let').includes('같이') ? '' : '같이 '}${clause({ ...a.prop, who: undefined }, 'let')}${casual && true ? '' : formal ? '.' : '?'}`.replace(/자$/, '자.').replace(/래$/, '래?').replace(/^같이 (내일|모레|오늘|이따가?|주말에|토요일에|일요일에|[^ ]+ 시(?: 반)?에)(.*)$/, '$1 같이$2');
      case 'promise': return S(clause({ ...a.prop, who: undefined }, 'will')); case 'forbid': return S(clause({ ...a.prop, who: undefined }, 'forbid'));
      case 'accept': return by(pick('그래, 좋아.', '좋아.', '응, 그러자.'), pick('네, 좋아요.', '좋아요.', '네, 그렇게 해요.'), '네, 알겠습니다.'); case 'decline': return `${by(a.why ? '미안, ' : pick('미안, 안 되겠다.', '아니, 괜찮아.'), a.why ? '죄송해요, ' : pick('죄송해요, 어려울 것 같아요.', '아니요, 괜찮아요.', '죄송하지만 안 되겠어요.'), a.why ? '죄송합니다만, ' : '죄송합니다만, 어렵겠습니다.')}${a.why ? S(clause(a.why, 'say')) : ''}`;
      case 'rent': return rent(a); case 'apply': return by('여기서 일하고 싶어.', '여기서 일하고 싶은데요, 사람 구하세요?', '여기서 일하고 싶습니다.'); case 'resign': return by('나 그만둘게.', '저 그만두겠습니다.', '그만두겠습니다.'); case 'hire': return `${a.wage ? `시급은 ${money(a.wage)}${by('이야', '이에요', '입니다')}. ` : ''}${by('내일부터 나와.', pick('좋아요, 내일부터 나오세요.', '그럼 내일부터 같이 일해요.'), '내일부터 출근하십시오.')}`;
      case 'report': return S(clause({ ...a.prop, tense: a.prop.tense ?? 'past' }, 'say')); case 'help_me': return by('좀 도와줘.', '저 좀 도와주세요.', '도와주십시오.') + (a.with ? ' ' + S(clause(a.with, 'say')) : '');
      case 'compliment': { const v = a.quality && VERB.get(a.quality); if (a.quality === 'quality.nice_to_meet') return by('만나서 반가워.', '만나서 반가워요.', '만나서 반갑습니다.'); if (a.quality === 'quality.tasty') return by('진짜 맛있다.', '정말 맛있어요.', '정말 맛있습니다.'); return v ? `${a.what.ref === 'you' ? '' : J(np(a.what), '이') + ' '}${by('진짜', '정말', '정말')} ${conj(v.dict, casual ? END.a : formal ? END.nida : pick(END.neyo, END.yo), { hon: a.what.ref === 'you' && !casual })}.` : `${a.what.ref === 'kind' ? word(a.what.concept) + ' ' : ''}${by('진짜 잘하네.', '정말 잘하시네요.', '정말 잘하십니다.')}`; }
      case 'complain': { const x = clause(a.prop, 'say'), too = /^quality\./.test(a.prop.pred) && !a.prop.not; if (!too) return S(x); const i = x.lastIndexOf(' ') + 1; return S(`${x.slice(0, i)}너무 ${x.slice(i)}`); }
      case 'insult': return pick('정말 너무하네.', '사람이 왜 그래?', '됐어, 말을 말자.'); case 'tease': return by(pick('아이고, 잘났다.', '에이, 거짓말.'), '에이, 설마요.', '설마요.'); case 'joke': return by('농담이야.', '농담이에요.', '농담입니다.');
      case 'comfort': return by(pick('괜찮아, 다 잘될 거야.', '울지 마. 내가 있잖아.', '힘내.'), pick('괜찮아요, 다 잘될 거예요.', '너무 걱정하지 마세요.', '힘내세요.'), '너무 걱정하지 마십시오.'); case 'congratulate': return `${a.for && WORD.get(a.for.pred) ? WORD.get(a.for.pred) + ' ' : a.for?.pred === 'act.get_married' ? '결혼 ' : a.for?.pred === 'act.have_baby' ? '출산 ' : ''}${by('축하해!', '축하해요!', '축하드립니다.')}`; case 'condole': return by('뭐라고 해야 할지 모르겠다. 많이 힘들지?', '얼마나 상심이 크세요.', '삼가 고인의 명복을 빕니다.');
      case 'wish': return ({ 'event.newyear': by('새해 복 많이 받아.', '새해 복 많이 받으세요.', '새해 복 많이 받으십시오.'), 'event.seollal': by('새해 복 많이 받아.', '새해 복 많이 받으세요.', '새해 복 많이 받으십시오.'), 'event.chuseok': by('추석 잘 보내.', '추석 잘 보내세요.', '즐거운 추석 보내십시오.'), 'event.christmas': '메리 크리스마스!', 'event.birthday': by('생일 축하해!', '생일 축하해요!', '생신 축하드립니다.'), 'act.eat': by('많이 먹어.', '맛있게 드세요.', '맛있게 드십시오.'), 'act.sleep': by('잘 자.', '안녕히 주무세요.', '안녕히 주무십시오.'), 'time.day': by('좋은 하루 보내.', '좋은 하루 보내세요.', '좋은 하루 되십시오.'), 'time.weekend': by('주말 잘 보내.', '주말 잘 보내세요.', '즐거운 주말 보내십시오.'), 'act.recover': by('빨리 나아.', '몸조리 잘하세요.', '빨리 쾌차하시기 바랍니다.'), 'drink.toast': '건배!', 'topic.luck': by('잘될 거야, 화이팅!', '잘되길 바라요.', '행운을 빕니다.') } as Record<string, string>)[a.what] ?? by('잘 지내.', '잘 지내세요.', '건강하십시오.');
      case 'flirt': return by(pick('너 좀 귀엽다.', '너랑 있으면 좋아.'), pick('오늘 좀 멋있으시네요.', '같이 있으면 시간이 빨리 가요.'), '함께 있으니 좋습니다.'); case 'love': return by('사랑해.', '사랑해요.', '사랑합니다.'); case 'ask_out': return a.prop ? `${when(a.prop.when) ? when(a.prop.when) + ' ' : ''}${by('나랑 데이트할래?', '저랑 데이트하실래요?', '저와 데이트해 주시겠습니까?')}` : by('우리 사귈래?', '저랑 만나 보실래요?', '저와 만나 주시겠습니까?'); case 'propose': return by('나랑 결혼해 줄래?', '저랑 결혼해 줄래요?', '저와 결혼해 주시겠습니까?'); case 'break_up': return by('우리 헤어지자.', '우리 그만 만나요.', '우리 그만 만납시다.');
    }
  }
  function tell(a: ActOf<'tell'>): string {
    const p = a.prop; if (p.pred === 'act.cost') return `${p.what ? J(np(p.what), '은') + ' ' : ''}${p.amount && p.amount.n > 1 ? count(p.amount, p.what) + '에 ' : ''}${p.money !== undefined ? money(p.money) : '공짜'}${by('이야', '이에요', '입니다').replace(/^이야$/, p.money !== undefined ? '이야' : '야').replace(/^이에요$/, p.money !== undefined ? '이에요' : '예요')}.`;
    if (p.pred === 'person.name') return `${p.who && p.who.ref !== 'me' ? J(np(p.who), '은') + ' ' : ''}${be(p.what ? np(p.what) : speaker.name.family + speaker.name.given, by('casual', 'yo', 'formal'))}.`; if (p.pred === 'person.age') return `${p.who && p.who.ref !== 'me' ? J(np(p.who), '은') + ' ' : ''}${counted(p.amount?.n ?? 0, { word: '살', sys: 'n' })}${by('이야', '이에요', '입니다')}.`; if (p.pred === 'time.time') return `${hourOf(p.when?.at ?? ctx.now)}${by('야', '예요', '입니다')}.`.replace(/반(야|예요)/, (_, x) => '반' + (x === '야' ? '이야' : '이에요')).replace(/분(야|예요)/, (_, x) => '분' + (x === '야' ? '이야' : '이에요'));
    if (p.pred === 'act.exist' && p.who?.ref === 'me' && !p.where) return S(by('여기 있어', '여기 있어요', '여기 있습니다')); if (p.pred === 'feeling.fine' && p.who?.ref !== 'person') return p.not ? by('별로야.', '별로 안 좋아요.', '좋지 않습니다.') : by('응, 잘 지내.', pick('네, 잘 지내요.', '저는 잘 지내요.'), '네, 잘 지내고 있습니다.');
    if (p.pred === 'act.have' && p.not && shop && p.who?.ref !== 'person' && p.what) return `${pick('', '죄송해요, ')}${(p.what.ref === 'kind' && p.what.concept === 'item.thing') ? '그건' : J(np(p.what), '은')} ${by('없어', '없어요', '없습니다')}.`.replace(/^죄송해요, (.*없습니다)/, '죄송합니다만, $1').replace(/^죄송해요, (.*없어\.)$/, '미안, $1');
    if (p.pred === 'quality.good' && p.who && p.who.ref !== 'you' && isPerson(p.who) && !p.tense) { const hi = respected(p.who); return p.not ? `${J(np(p.who), '은')} 좀 ${by('별로야', '그래요', '그렇습니다')}.` : `${J(np(p.who), '은')} 좋은 ${hi ? by('분이야', '분이세요', '분이십니다') : by('애야', '사람이에요', '사람입니다')}.`; }
    if (/^quality\.(good|okay)$/.test(p.pred) && p.who?.ref === 'you' && !p.not) return by('그래, 그렇게 해.', '네, 그러세요.', '네, 그렇게 하십시오.');
    if (p.pred === 'act.sell' && p.not && !p.what) return by('그건 안 팔아.', '그건 안 팔아요.', '그건 팔지 않습니다.');
    // 소문: what one only heard ends in 대요.
    if (m.hearsay && !formal) { const c = core(p); if (c.dict !== '이다' && !p.mode) { const full = clause(p, 'say'), hon = respected(p.who), last = finish(c, p, 'say', hon), head = full.endsWith(last) ? full.slice(0, full.length - last.length) : null; if (head !== null) { const adj = c.adj || /^(있다|없다)$/.test(c.dict) || p.tense === 'past', neg = p.not && !/^(있다|없다)$/.test(c.dict) ? '안 ' : ''; return `${head}${c.pre}${neg}${conj(p.not && c.dict === '있다' ? '없다' : c.dict, casual ? (adj ? END.daeA : END.dae) : adj ? END.daeyoA : END.daeyo, { hon, past: p.tense === 'past' })}.`; } } }
    return S(clause(p, 'say'));
  }
  function offer(p: Prop): string {
    if (p.pred === 'act.speak_casually') return by('말 편하게 해.', '말씀 편하게 하세요.', '말씀 편하게 하십시오.'); const w = p.what ? np(p.what) + ' ' + (p.amount ? count(p.amount, p.what) + ' ' : '') : '';
    if (p.pred === 'act.give') return p.money !== undefined ? `${w}${money(p.money)}에 ${by('줄게.', '드릴게요.', '드리겠습니다.')}` : `${w || '뭐 '}${by('줄까?', '드릴까요?', '드릴까요?')}`; if (p.pred === 'act.help') return by('도와줄까?', '도와드릴까요?', '도와드리겠습니다.');
    const c = core(p), front = clause({ ...p, who: undefined, to: undefined }, 'will'), last = finish(c, p, 'will', false), v = c.pre + conj(c.dict, END.a).replace(/ ?줘$/, ''); return `${front.slice(0, front.length - last.length)}${v} ${by('줄까?', '드릴까요?', '드리겠습니다.')}`;
  }
  function question(a: ActOf<'ask'>): string {
    const p = a.prop, k = a.seek, you = !p.who || p.who.ref === 'you', who = p.who && !you ? J(np(p.who), '은') + ' ' : '', t = (p.what as { concept?: string } | undefined)?.concept;
    if (/^act\.(order|want|buy)$/.test(p.pred) && k === 'what' && you) return by('뭐 줄까?', shop ? pick('뭐 드릴까요?', '주문하시겠어요?', '뭐로 드릴까요?') : '뭐 드릴까요?', '무엇을 드릴까요?'); if (p.pred === 'act.give' && k === 'how_many') return `${p.what ? np(p.what) + ' ' : ''}몇 ${unit({ n: 1 }, p.what).word} ${by('줄까', '드릴까요', '드릴까요')}?`; if (p.pred === 'act.give' && k === 'what') return by('뭐 줄까?', '뭐 드릴까요?', '무엇을 드릴까요?');
    if (/^act\.(eat_here|eat)$/.test(p.pred) && (p.pred === 'act.eat_here' || (p.where?.ref === 'kind' && p.where.concept === 'place.here')) && you) return by('먹고 갈 거야?', pick('여기서 드세요, 가져가세요?', '드시고 가세요?'), '드시고 가십니까?'); if (p.pred === 'act.help' && k === 'what') return by('뭐 도와줄까?', '뭐 도와드릴까요?', '무엇을 도와드릴까요?'); if (p.pred === 'act.look_for' && k === 'what') return by('뭐 찾아?', '뭐 찾으세요?', '무엇을 찾으십니까?'); if (p.pred === 'act.need' && k === 'what') return by('뭐 필요해?', '뭐 필요하세요?', '무엇이 필요하십니까?');
    if (p.pred === 'act.need' && p.what) return `${np(p.what)} ${by('필요해?', '필요하세요?', '필요하십니까?')}`; if (p.pred === 'act.pay' && k === 'how') return by('뭐로 낼 거야?', '카드로 하시겠어요, 현금으로 하시겠어요?', '결제는 어떻게 하시겠습니까?'); if (p.pred === 'act.want' && !k && p.what) return `${np(p.what)}${p.amount ? ' ' + count(p.amount, p.what) : ''} ${by('줄까?', '드릴까요?', '드릴까요?')}`; if (/more|else/.test(p.pred)) return by('더 필요한 거 있어?', '더 필요하신 거 있으세요?', '더 필요하신 것이 있으십니까?');
    if (p.pred === 'person.name') return who && !you ? `${np(p.who!)} 이름이 ${by('뭐야', '뭐예요', '무엇입니까')}?` : by('이름이 뭐야?', pick('성함이 어떻게 되세요?', '이름이 뭐예요?'), '성함이 어떻게 되십니까?'); if (p.pred === 'person.age') return who + by('몇 살이야?', you ? pick('나이가 어떻게 되세요?', '몇 살이에요?') : '몇 살이에요?', '연세가 어떻게 되십니까?'); if (p.pred === 'person.phone_number') return by('번호가 뭐야?', '전화번호가 어떻게 되세요?', '연락처가 어떻게 되십니까?'); if (p.pred === 'number.person' && k) return by('몇 명이야?', shop ? '몇 분이세요?' : '몇 명이에요?', '몇 분이십니까?'); if (/^(person|event)\.birthday$/.test(p.pred)) return by('생일이 언제야?', '생일이 언제예요?', '생일이 언제십니까?'); if (/^person\.(hobby|job|address|nationality)$/.test(p.pred)) return `${word(p.pred)}${tailOf(word(p.pred)) ? '이' : '가'} ${by('뭐야?', '어떻게 되세요?', '어떻게 되십니까?')}`;
    if (p.pred === 'time.time') return who ? `${np(p.who!)} 몇 ${be('시', by('casual', 'yo', 'formalq'))}?` : by('지금 몇 시야?', '지금 몇 시예요?', '지금 몇 시입니까?'); if (p.pred === 'time.day') return by('오늘 무슨 요일이야?', '오늘 무슨 요일이에요?', '오늘이 무슨 요일입니까?'); if (p.pred === 'act.work' && k === 'what') return who + by('무슨 일 해?', '무슨 일 하세요?', '무슨 일을 하십니까?'); if (p.pred === 'feeling.fine') return you ? by(pick('잘 지냈어?', '어떻게 지내?'), pick('잘 지내셨어요?', '어떻게 지내세요?', '요즘 어떠세요?'), '잘 지내셨습니까?') : `${np(p.who!)}${J('', '')} 잘 ${by('지내?', '지내요?', '지냅니까?')}`; if (p.pred === 'act.come' && k === 'where') return who + by('어디서 왔어?', '어디에서 오셨어요?', '어디에서 오셨습니까?'); if (p.pred === 'job.wage') return by('시급이 얼마야?', '시급이 얼마예요?', '급여가 어떻게 됩니까?'); if (p.pred === 'quality.true') return by('진짜?', pick('정말요?', '진짜요?'), '정말입니까?'); if (p.pred === 'act.do' && k === 'why') return by('왜?', '왜요?', '왜 그러십니까?'); if (p.pred === 'act.happen' && k === 'what') return by('무슨 일이야?', '무슨 일이세요?', '무슨 일이십니까?'); if (p.pred === 'act.have' && t === 'time.time') return `${when(p.when) ? when(p.when) + ' ' : ''}시간 ${by('있어?', '있으세요?', '있으십니까?')}`; if (p.pred === 'quality.okay') return by('괜찮아?', '괜찮으세요?', '괜찮으십니까?');
    if (p.pred === 'act.have' && you && !k && p.what) return `${p.how ? '' : ''}${np(p.what)} ${by('있어?', '있으세요?', '있으십니까?')}`; return Q(clause(p, 'ask', k));
  }
  function rent(a: ActOf<'rent'>): string { const o: string[] = []; if (a.deposit !== undefined) o.push(`보증금 ${money(a.deposit)}`); if (a.money !== undefined) o.push(`월세 ${money(a.money)}`); const what = a.what ? np(a.what) : '방'; if (!shop) return o.length ? `${what === '방' ? '' : what + ', '}${o.join('에 ')}${by('에 하자.', '으로 해 주세요.', '으로 하고 싶습니다.')}`.replace('원에 하자', '원에 하자') : `${what} ${a.months ? count({ n: a.months, unit: 'number.month' }) + ' ' : ''}${by('구하고 있어.', '구하고 있어요.', '구하고 있습니다.')}`; return `${what}${o.length ? tailOf(what) ? '은 ' : '는 ' : ' '}${o.length ? o.join('에 ') + by('이야', '이에요', '입니다') : by('있어', '있어요', '있습니다')}.`; }

  const deal = counter(m, money), said = (a: Act): string => { const r = reply(m, a, shop); return r ? by(r[1], r[0], r[2]) : act(a); };
  let text = deal ? (casual ? deal[1] : deal[0]) : m.acts.map(said).filter(Boolean).join(' ').replace(/\s+/g, ' ').replace(/\.\.+/g, '.').trim();
  if (!text) text = by('응.', '네.', '네.');
  if (warm && !formal && !ctx.simple && r.chance(0.12)) text = text.replace(/요\.$/, '요~').replace(/([^요])\.$/, '$1~');
  return text;
}
declare module '../../core/contracts/meaning' {
  /** hearsay: the speaker was told this and did not see it. Korean marks it (왔대요). */
  interface Meaning { hearsay?: boolean }
}
export type Voice = Manner;
