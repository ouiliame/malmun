import { dateOf, type GameTime, type LocalText, type PlaceId, type Prop, type Sim } from '../../core';
import { dayWord, hourWord } from '../../life/family/phrases';

/** An appointment is always said whole: the day, the hour and the place, so that nobody has to guess what was agreed. */
interface When { at: GameTime; place: PlaceId }
export const whenOf = (p: Prop): When | null => (p.when?.at !== undefined && p.where?.ref === 'place' ? { at: p.when.at, place: p.where.id } : null);
// NATIVE: invitations agreed, moved and called off, ko and fr.
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const parts = (sim: Sim, w: When) => { const l = sim.plan.lang, n = sim.place(w.place).name; return { d: dayWord(l, w.at, sim.now), h: hourWord(l, w.at), n: n.text, en: `${dayWord('en', w.at, sim.now)} at ${hourWord('en', w.at)}, ${n.en}`, ko: l === 'ko' }; };
/** à la gare is easy, « Le Café de Lucette » is not: the name stands by itself, as on a sign. */
export function invite(sim: Sim, p: Prop, casual: boolean): LocalText | null {
  const w = whenOf(p); if (!w) return null; const x = parts(sim, w), h = dateOf(w.at).hour, eat = p.pred === 'act.eat', kind = sim.place(w.place).kind, bar = kind === 'bar', walk = ['park', 'square', 'garden', 'wild'].includes(kind);
  const ko = eat ? (h < 16 ? ['같이 점심 먹을래?', '같이 점심 드실래요?'] : ['같이 저녁 먹을래?', '같이 저녁 드실래요?']) : walk ? ['잠깐 만날래?', '잠깐 만날까요?'] : bar ? ['한잔할래?', '한잔하실래요?'] : ['커피 한잔할래?', '커피 한잔하실래요?'];
  const fr = eat ? (h < 16 ? 'déjeuner ensemble' : 'dîner ensemble') : walk ? 'faire un tour' : bar ? 'boire un verre' : 'boire un café', en = eat ? (h < 16 ? 'have lunch together' : 'have dinner together') : walk ? 'meet for a stroll' : bar ? 'have a drink' : 'have a coffee';
  return x.ko ? { text: `${x.d} ${x.h}에 ${x.n}에서 ${ko[casual ? 0 : 1]}`, en: `Shall we ${en} ${x.en}?` } : { text: `Ça ${casual ? 'te' : 'vous'} dirait de ${fr}, ${x.d} à ${x.h} ? On se retrouve là : « ${x.n} ».`, en: `Would you like to ${en}, ${x.en}?` };
}
export function agreed(sim: Sim, w: When, casual: boolean): LocalText { const x = parts(sim, w); return x.ko ? { text: casual ? `좋아! 그럼 ${x.d} ${x.h}에 ${x.n}에서 보자.` : `네, 좋아요. 그럼 ${x.d} ${x.h}에 ${x.n}에서 봬요.`, en: `Yes, gladly. ${cap(x.en)}, then.` } : { text: `Avec plaisir ! Alors, ${x.d} à ${x.h}, « ${x.n} ».`, en: `With pleasure! ${cap(x.en)}, then.` }; }
/** "When was it again?" */
export function reminder(sim: Sim, w: When, casual: boolean): LocalText { const x = parts(sim, w); return x.ko ? { text: casual ? `${x.d} ${x.h}, ${x.n}에서 보기로 했잖아.` : `${x.d} ${x.h}에 ${x.n}에서 보기로 했어요.`, en: `We said ${x.en}.` } : { text: `On a dit ${x.d} à ${x.h}, « ${x.n} ».`, en: `We said ${x.en}.` }; }
export function already(sim: Sim, w: When, casual: boolean): LocalText { const x = parts(sim, w); return x.ko ? { text: casual ? `우리 벌써 약속했잖아. ${x.d} ${x.h}, ${x.n}!` : `우리 벌써 약속했잖아요. ${x.d} ${x.h}에 ${x.n}에서요.`, en: `But we already have a date: ${x.en}.` } : { text: `Mais on a déjà rendez-vous : ${x.d} à ${x.h}, « ${x.n} » !`, en: `But we’re already meeting: ${x.en}!` }; }
/** Busy then, free at another time. */
export function instead(sim: Sim, w: When, casual: boolean): LocalText { const x = parts(sim, w); return x.ko ? { text: casual ? `그때는 안 되는데… ${x.d} ${x.h}, ${x.n}은 어때?`.replace(/은 어때/, () => ' 어때') : `그때는 좀 어려운데요. ${x.d} ${x.h}에 ${x.n} 어떠세요?`, en: `I can’t then. How about ${x.en}?` } : { text: `Là, je ne peux pas. ${cap(x.d)} à ${x.h}, « ${x.n} », ça ${casual ? 'te' : 'vous'} va ?`, en: `I can’t then. How about ${x.en}?` }; }
