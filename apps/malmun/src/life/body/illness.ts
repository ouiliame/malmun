import type { Concept, ConceptId } from '../../core';
import type { Illness, IllnessId } from './service';

export interface Kind {
  days: [number, number]; /** Passes to people in the same room. */ spreads: number; /** Days during which it cannot return. */ immune: number;
  /** Health lost per hour, tiredness and mood at full severity. */ drains: number; heavy: number; gloom: number; fever: number;
  signs: ConceptId[]; helps: ConceptId[]; /** Only a doctor can give what helps. */ doctor?: boolean;
  name: { ko: string; fr: string; en: string }; onset: { ko: [string, string]; fr: [string, string]; en: string }; aloud: { ko: string; fr: string; en: string };
}
export const ILLS: Record<IllnessId, Kind> = {
  'body.cold': { days: [2, 3.5], spreads: 1, immune: 30, drains: 0.008, heavy: 0.3, gloom: 0.14, fever: 0.3, signs: ['body.throat', 'body.cough', 'body.nose', 'body.head'], helps: ['item.cold_medicine'], name: { ko: '감기', fr: 'un rhume', en: 'a cold' }, onset: { ko: ['목이 칼칼하다. 감기인가?', 'mogi kalkalhada. gamgi-inga?'], fr: ['J’ai la gorge qui gratte. Un rhume ?', ''], en: 'My throat is scratchy. A cold?' }, aloud: { ko: '감기에 걸렸어요.', fr: 'J’ai attrapé un rhume.', en: 'I’ve caught a cold.' } },
  'body.flu': { days: [3, 5], spreads: 1.4, immune: 70, drains: 0.018, heavy: 0.6, gloom: 0.25, fever: 1, signs: ['body.fever', 'body.muscle', 'body.head', 'body.cough'], helps: ['item.flu_medicine', 'item.painkiller'], doctor: true, name: { ko: '독감', fr: 'la grippe', en: 'the flu' }, onset: { ko: ['열이 난다. 온몸이 쑤신다.', 'yeori nanda. onmomi ssusinda.'], fr: ['J’ai de la fièvre et mal partout.', ''], en: 'I have a fever and I ache all over.' }, aloud: { ko: '열이 나고 온몸이 아파요.', fr: 'J’ai de la fièvre et j’ai mal partout.', en: 'I have a fever and I hurt all over.' } },
  'body.upset_stomach': { days: [0.6, 1.4], spreads: 0, immune: 0, drains: 0.008, heavy: 0.35, gloom: 0.16, fever: 0, signs: ['body.stomach', 'body.nausea'], helps: ['item.digestive'], name: { ko: '배탈', fr: 'des maux de ventre', en: 'an upset stomach' }, onset: { ko: ['배가 살살 아프다.', 'baega salsal apeuda.'], fr: ['J’ai mal au ventre.', ''], en: 'My stomach hurts.' }, aloud: { ko: '배가 아파요.', fr: 'J’ai mal au ventre.', en: 'My stomach hurts.' } },
  'body.hangover': { days: [0.35, 0.6], spreads: 0, immune: 0, drains: 0.002, heavy: 0.35, gloom: 0.15, fever: 0, signs: ['body.head', 'body.nausea'], helps: ['item.hangover_drink', 'item.painkiller'], name: { ko: '숙취', fr: 'la gueule de bois', en: 'a hangover' }, onset: { ko: ['머리가 깨질 것 같다. 어제 너무 마셨다.', 'meoriga kkaejil geot gatda. eoje neomu masyeotda.'], fr: ['J’ai la tête dans un étau. J’ai trop bu hier.', ''], en: 'My head is splitting. I drank too much yesterday.' }, aloud: { ko: '머리가 너무 아파요.', fr: 'J’ai très mal à la tête.', en: 'My head really hurts.' } },
  'body.body_aches': { days: [1, 2], spreads: 0, immune: 5, drains: 0.006, heavy: 0.45, gloom: 0.15, fever: 0.4, signs: ['body.muscle', 'feeling.tired', 'body.fever'], helps: ['item.painkiller', 'item.pain_patch'], name: { ko: '몸살', fr: 'un gros coup de fatigue', en: 'aches from overwork' }, onset: { ko: ['몸살이 났다. 너무 무리했나 보다.', 'momsari natda. neomu murihaenna boda.'], fr: ['J’ai mal partout. J’en ai trop fait.', ''], en: 'I ache all over. I’ve been overdoing it.' }, aloud: { ko: '몸살이 났어요.', fr: 'Je suis à bout, j’ai mal partout.', en: 'I’m worn out and I ache.' } },
  'body.heatstroke': { days: [0.4, 0.9], spreads: 0, immune: 1, drains: 0.014, heavy: 0.5, gloom: 0.15, fever: 0.6, signs: ['feeling.dizzy', 'body.head', 'feeling.hot'], helps: ['drink.water'], name: { ko: '더위 먹음', fr: 'un coup de chaleur', en: 'heat exhaustion' }, onset: { ko: ['더위를 먹었나 보다. 어지럽다.', 'deowireul meogeonna boda. eojireopda.'], fr: ['J’ai pris un coup de chaleur. La tête me tourne.', ''], en: 'The heat has got to me. I’m dizzy.' }, aloud: { ko: '더위 먹은 것 같아요. 어지러워요.', fr: 'J’ai pris un coup de chaleur, j’ai la tête qui tourne.', en: 'I think it’s the heat. I’m dizzy.' } },
  'body.sprain': { days: [2, 4], spreads: 0, immune: 0, drains: 0, heavy: 0.4, gloom: 0.08, fever: 0, signs: ['body.ankle', 'body.foot', 'body.leg'], helps: ['item.pain_patch', 'item.painkiller'], name: { ko: '발목 염좌', fr: 'une entorse', en: 'a sprained ankle' }, onset: { ko: ['발목을 삐었다.', 'balmogeul ppieotda.'], fr: ['Je me suis tordu la cheville.', ''], en: 'I’ve twisted my ankle.' }, aloud: { ko: '발목을 삐었어요.', fr: 'Je me suis tordu la cheville.', en: 'I’ve twisted my ankle.' } },
};
/** 0..1 now: a quarter of the course to rise, then a hold, then a long fade. Negative or past the end is 0. */
export function severity(i: Illness, now: number): number {
  const t = (now - i.since) / 86400 + i.mended, u = t / i.days; if (u < 0 || u >= 1) return 0;
  return i.grade * (u < 0.25 ? 0.35 + 0.65 * (u / 0.25) : u < 0.5 ? 1 : (1 - u) / 0.5) * (now < i.easedUntil ? 1 - i.eased : 1);
}
export const isOver = (i: Illness, now: number) => (now - i.since) / 86400 + i.mended >= i.days;

/** Other names a sentence may use for the same sign, so that each language can stay natural. */
const SAME: Record<string, ConceptId> = {
  'body.headache': 'body.head', 'body.migraine': 'body.head', 'body.sore_throat': 'body.throat', 'body.neck': 'body.throat', 'body.upset_stomach_ache': 'body.stomach', 'body.knee': 'body.leg', 'body.coughing': 'body.cough', 'act.cough': 'body.cough', 'body.runny_nose': 'body.nose', 'act.sneeze': 'body.nose', 'body.sneeze': 'body.nose', 'feeling.feverish': 'body.fever', 'body.temperature': 'body.fever',
  'body.belly': 'body.stomach', 'body.stomach_ache': 'body.stomach', 'body.stomachache': 'body.stomach', 'body.indigestion': 'body.stomach', 'body.diarrhoea': 'body.stomach', 'body.diarrhea': 'body.stomach', 'act.vomit': 'body.nausea', 'feeling.nauseous': 'body.nausea', 'body.whole_body': 'body.muscle', 'body.back': 'body.muscle', 'body.shoulder': 'body.muscle', 'body.arm': 'body.muscle', 'body.ache': 'body.muscle', 'feeling.exhausted': 'feeling.tired', 'body.dizzy': 'feeling.dizzy', 'body.dizziness': 'feeling.dizzy', 'body.ankles': 'body.ankle',
};
const SIGNS = new Set<string>(Object.values(ILLS).flatMap(k => k.signs));
/** Every sign or illness named anywhere in something said. */
export function signsIn(x: unknown, out: ConceptId[] = []): ConceptId[] {
  if (typeof x === 'string') { const c = SAME[x] ?? (x as ConceptId); if ((SIGNS.has(c) || c in ILLS) && !out.includes(c)) out.push(c); }
  else if (x && typeof x === 'object') { if ('not' in x && x.not) return out; for (const v of Object.values(x)) signsIn(v, out); }
  return out;
}
/** What a listener would make of these signs: the most common illness that fits. Told "stomach" for a cold, they treat a stomach. */
export function guess(signs: ConceptId[]): IllnessId | null {
  let best: IllnessId | null = null, top = 0;
  for (const [id, k] of Object.entries(ILLS) as [IllnessId, Kind][]) { const n = signs.includes(id) ? 9 : signs.reduce((a, s) => { const at = k.signs.indexOf(s); return a + (at < 0 ? 0 : 1 - at * 0.1); }, 0) / Math.sqrt(k.signs.length); if (n > top) { top = n; best = id; } }
  return best;
}
export const CONCEPTS: Concept[] = [
  ...(Object.entries(ILLS) as [IllnessId, Kind][]).map(([id, k]) => ({ id, en: k.name.en, isA: 'body.illness' as ConceptId })),
  ...([['body.illness', 'illness'], ['body.head', 'head'], ['body.throat', 'throat'], ['body.cough', 'cough'], ['body.nose', 'nose'], ['body.fever', 'fever'], ['body.muscle', 'muscles, whole body'], ['body.stomach', 'stomach'], ['body.nausea', 'nausea'], ['body.ankle', 'ankle'], ['body.foot', 'foot'], ['body.leg', 'leg'], ['feeling.dizzy', 'dizzy'], ['feeling.tired', 'tired'], ['feeling.hungry', 'hungry'], ['feeling.sleepy', 'sleepy'], ['feeling.cold', 'cold'], ['feeling.hot', 'hot'], ['feeling.lonely', 'lonely'], ['feeling.sad', 'low, sad'], ['act.hurt', 'to hurt'], ['act.sleep', 'to sleep'], ['act.eat', 'to eat'], ['act.wash', 'to wash'], ['act.cook', 'to cook'], ['act.examine', 'to examine'], ['act.faint', 'to faint'], ['item.medicine', 'medicine'], ['item.medical_bill', 'medical bill'], ['item.prescription', 'prescription']] as [ConceptId, string][]).map(([id, en]) => ({ id, en })),
];
/** "I'm ill", "it hurts": worth a question back. */
export const isVague = (x: unknown): boolean => /"(feeling\.(sick|ill|unwell|hurt|pain)|body\.(pain|illness|body|symptom)|act\.hurt)"/.test(JSON.stringify(x));
