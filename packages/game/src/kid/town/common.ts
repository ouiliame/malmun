import { PLAYER, type Person, type PersonId } from '../../core';
import { ID, type Answer } from '../contract';
import { idea, L, say, type Town } from './kit';
import { goal, point } from './where';

const ONES = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'], TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'], DAYS = ['월', '화', '수', '목', '금', '토', '일'], DAYS_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], SINO = ['', '십', '이십', '삼십', '사십', '오십'];
/** Seventy-six as it is said of a person: 일흔여섯 살. */
export const aged = (n: number): string => (n === 20 ? '스무 살' : `${TENS[Math.floor(n / 10)] ?? ''}${n % 10 ? ONES[n % 10] : ''} 살`);
/** The time as somebody reads it off a wristwatch for a child: 네 시 이십 분, 네 시 반. */
export function clock(hour: number): [string, string] { let h = Math.floor(hour), m = Math.round(((hour - h) * 60) / 5) * 5; if (m === 60) { m = 0; h++; } const k = h % 12 || 12; return [`${ONES[k]} 시${m === 0 ? '' : m === 30 ? ' 반' : ` ${SINO[Math.floor(m / 10)]}${m % 10 ? '오' : ''} 분`}`, `${k}${m ? `:${String(m).padStart(2, '0')}` : ' o’clock'}`]; }

/** Lost, however it is said, and in either language. */
export const LOST = /길\s?(을)?\s?(잃|몰)|집(이|을)?\s?(어디(인지|였는지)?\s?몰|못\s?찾|잃)|(엄마|아빠|할머니)(가|를|랑)?\s?(없|잃|안\s?보|못\s?찾|어디)|못\s?찾겠어|\blost\b|can.?t find|where.*\b(mum|mom|mommy|mummy)\b|help me/i;

/** What anybody in the street knows: their own name and age, the day, the hour; and what to do about a child who has lost its way. */
export function common(t: Town, lost: (who: PersonId) => Answer): void {
  const { sim } = t, S = (ko: string, en: string, gesture?: string) => L(ko, en, gesture ? { gesture } : {}), own = (id: string) => /^p:kid\.(mother|father|grandmother|sibling|teacher|jiho|seoa|yuna|doyun)$/.test(id);
  const self = (p: Person): [string, string] => { const y = t.years(p), f = p.sex === 'f'; return p.id === ID.shopkeeper ? ['아줌마', 'I'] : y > 62 ? (f ? ['할머니', 'Granny'] : ['할아버지', 'Grandpa']) : y > 27 ? (f ? ['이모', 'I'] : ['아저씨', 'I']) : ['나', 'I']; };
  // Never left to chance, and never to a model: this one is always understood and always acted on.
  t.air.listen({ id: 'town.lost', ears: 'anyone', rank: 90, hear(h): Answer | null {
    if (h.said.by !== PLAYER || !h.ear.startsWith('p:') || own(h.ear) || h.clear < 0.4 || !(h.meant || h.gap < 5) || /꾀꼬리|잃어버렸대/.test(h.said.text)) return null; const p = sim.person(h.ear as PersonId), x = h.said.text; if (t.years(p) < 16 || p.doing.vehicle || !(LOST.test(x) || (h.said.gist.kind === 'help' && t.gap(t.door(t.house.home)) > 60))) return null;
    const kin = ([ID.mother, ID.father, ID.grandmother] as PersonId[]).find(id => sim.person(id).doing.act !== 'gone' && t.gap(id) < 16 && t.with(sim.person(id))); if (kin) return say(S(`${kin === ID.mother ? '엄마' : kin === ID.father ? '아빠' : '할머니'} 저기 ${kin === ID.grandmother ? '계시' : '있'}네! 저기 보이지?`, `There ${kin === ID.father ? 'he' : 'she'} is! See, over there?`, 'point')); t.halt(p);
    // The grandfather next door knows very well where you live.
    if (p.id === ID.neighbour && t.gap(t.door(t.house.home)) < 120) return { say: [S('길을 잃었어? 아이고, 괜찮아. 할아버지가 집 알지.', 'Lost? Oh my, never mind. I know where you live.', 'pat'), S('자, 손 잡고 가자. 엄마가 기다리시겠다.', 'Here, take my hand. Your mum will be waiting.', 'give')], then: () => { t.days.note('street.lost'); t.days.grow('asked_for_help', 0.05); t.take(p.id, t.before(t.door(t.house.home), 1.8, 0), 'home'); } };
    return lost(p.id);
  } });
  t.brought.set('home', () => { if (t.gap(ID.neighbour) < 6) t.speak(ID.neighbour, S('다 왔다! 여기가 네 집이지?', 'Here we are! This is your house, isn’t it?', 'point')); });

  t.air.listen({ id: 'town.common', ears: 'anyone', rank: 64, hear(h): Answer | null {
    if (h.said.by !== PLAYER || !h.ear.startsWith('p:') || own(h.ear) || h.clear < 0.4 || !(h.meant || h.gap < 3)) return null; const p = sim.person(h.ear as PersonId), y = t.years(p), x = h.said.text, [me, en] = self(p); if (y < 3.5) return null; const kid = y < 13, A = (ko: string, e: string, g?: string) => { t.halt(p); return say(S(ko, e, g)); };
    if (/몇\s?살|how old/i.test(x) && !/나\s|저\s|제가|내가/.test(x)) return kid ? A(`나? ${aged(Math.floor(y))}! 너는?`, `Me? I’m ${Math.floor(y)}! And you?`) : A(`${me}? ${aged(Math.floor(y))}이야. 많지?`, `${en === 'I' ? 'Me' : en}? I’m ${Math.floor(y)}. That’s a lot, isn’t it?`, 'laugh');
    if (/이름|name/i.test(x) && /뭐|무엇|뭔|알려|what/i.test(x) && !/이거|이게|저거/.test(x)) return A(kid ? `나는 ${p.name.given}! 너는?` : `${me} 이름? ${p.name.family}${p.name.given}. 네 이름은 뭐야?`, kid ? `I’m ${p.name.latin.split(' ').pop()}! And you?` : `My name? ${p.name.latin}. And what’s yours?`, 'wave');
    if (/요일|what day/i.test(x)) { const d = t.weekday(); return A(`오늘은 ${DAYS[d]}요일이지.`, `Today is ${DAYS_EN[d]}.`); } if (/몇\s?시|what time/i.test(x)) { const [a, b] = clock(t.hour()); return A(`어디 보자… ${a}${/시$/.test(a) ? '네' : '이네'}.`, `Let me see… it’s ${b}.`); }
    if (/뭐\s?(먹|드세)|what are you eating/i.test(x)) return A(/eat|snack/.test(p.doing.act) ? '이거? 맛있는 거! 한 입 줄까?' : `지금은 아무것도 안 먹어. 이따 밥 먹어야지.`, /eat|snack/.test(p.doing.act) ? 'This? Something nice! Want a bite?' : 'Nothing just now. I’ll have my dinner later.');
    if (/^(우와?|와+|어|이야)?[!,\s]*(저거|저기|이거)\s?(좀\s?)?(봐|보세)/.test(x) && !sim.carried(PLAYER).length) return A(...t.rng.pick([['어디, 어디? 우와, 진짜네!', 'Where, where? Oh, so it is!'], ['오, 저거? 눈도 밝네!', 'Oh, that? What sharp eyes you have!'], ['그러네! 나도 처음 봤어.', 'You’re right! I’d never noticed.']] as [string, string][]), 'point'); return null;
  } });
  void idea; void goal; void point;
}
