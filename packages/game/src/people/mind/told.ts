import { DAY, dateOf, HOUR, PLAYER, type LocalText, type Person, type PersonId, type Prop, type Ref, type Sim } from '../../core';
import { josa } from '../../lang/ko/hangul';
import type { Told } from './types';

/** What the player has told somebody about their own life, kept so that it can be asked after days later. */
const word = (r?: Ref) => (r?.ref === 'kind' ? r.concept : ''), mine = (r?: Ref) => !r || r.ref === 'me';
/** Which subject a claim about oneself opens, and what it was about. */
export function topicOf(p: Prop): { key: string; what?: string } | null {
  const w = word(p.what), s = word(p.who), k = (key: string, what?: string) => ({ key, ...(what ? { what } : {}) });
  if (/^act\.(die|pass_away)$/.test(p.pred) && /^(family|person)\./.test(s || w)) return k('grief');
  if ((/friend/.test(s) || /friend/.test(w)) && p.not) return k('alone'); if (!mine(p.who)) return null;
  if (!p.not) {
    if (/^feeling\.(tired|sleepy|exhausted)$/.test(p.pred)) return k('tired'); if (/^feeling\.(sick|ill|unwell)$/.test(p.pred) || /^body\.(cold|flu|fever|pain|ill|sprain|body_aches|upset_stomach|headache)/.test(p.pred) || /^body\.(cold|flu|fever)/.test(w)) return k('sick');
    if (/^feeling\.(sad|lonely|homesick|worried|stressed|afraid)$/.test(p.pred)) return k(p.pred === 'feeling.lonely' ? 'alone' : 'low');
    if (/^act\.(lose|lose_thing)$/.test(p.pred) && w) return k('lost', w); if ((p.pred === 'act.look_for' || p.mode === 'want') && /^place\.(room|home|house|flat|apartment)/.test(w)) return k('room'); if (p.pred === 'act.look_for' && /^(job|act)\./.test(w)) return k('job');
    if (p.pred === 'act.find' && /^(job|act)\.work/.test(w)) return k('hired'); if (/^act\.(come|come_from)$/.test(p.pred) && p.where) return k('from', p.where.ref === 'kind' ? p.where.name ?? p.where.concept : p.where.ref === 'unknown' ? p.where.text : undefined);
    if (/^act\.(like|love|enjoy)$/.test(p.pred) && /^(food|drink|topic|act)\./.test(w)) return k('likes', w); if (/^act\.(study|learn)$/.test(p.pred) && /korean|french|language/.test(w)) return k('learning');
  }
  if (p.not && (p.pred === 'act.work' || /^job\./.test(w))) return k('job'); return null;
}
interface Line { ko: string; kc: string; fr: string; tu: string; en: string }
// NATIVE: what people ask about another day, ko and fr.
const L = (ko: string, kc: string, fr: string, tu: string, en: string): Line => ({ ko, kc, fr, tu, en });
/** Subjects that go round by themselves: harmless, and useful to a newcomer. */
export const OPEN = new Set(['room', 'job', 'alone', 'from', 'hired', 'lost']);

/** The question somebody comes back with. Null: it is no longer worth asking. */
export function followUp(sim: Sim, who: Person, t: Told, place: (concept: string) => LocalText | null): Line | null {
  const me = sim.player, days = Math.floor(sim.now / DAY) - Math.floor(t.at / DAY), e = me.sex === 'f' ? 'e' : '', ko = sim.plan.lang === 'ko', home = !!me.household && !!sim.households.get(me.household)?.home, work = !!me.job;
  const w = days <= 1 ? { ko: '어제', fr: 'hier', en: 'yesterday' } : { ko: '지난번에', fr: 'l’autre jour', en: 'the other day' }, name = (c?: string) => (c ? sim.lang.words(c as `${string}.${string}`)[0]?.lemma ?? null : null), en = (c?: string) => (c ? (sim.lang.words(c as `${string}.${string}`)[0]?.en ?? '').split(/[;,(]/)[0].trim() : '');
  switch (t.key) {
    case 'tired': return L(`${w.ko} 많이 피곤하다고 하셨죠? 좀 쉬셨어요?`, `${w.ko} 많이 피곤하다더니, 좀 쉬었어?`, `Vous étiez fatigué${e}, ${w.fr}. Vous avez pu vous reposer ?`, `T’étais fatigué${e}, ${w.fr}. T’as pu te reposer ?`, `You were tired ${w.en}. Did you get some rest?`);
    case 'sick': return L('몸은 좀 괜찮으세요? 계속 걱정했어요.', '몸은 좀 괜찮아? 계속 걱정했어.', 'Vous allez mieux ? J’ai pensé à vous.', 'Tu vas mieux ? J’ai pensé à toi.', 'Are you feeling better? I’ve been thinking about you.');
    case 'low': return L('요즘은 마음이 좀 어떠세요?', '요즘은 마음이 좀 어때?', 'Et le moral, ça va mieux ?', 'Et le moral, ça va mieux ?', 'And how are your spirits these days?');
    case 'alone': return L('여기 사람들하고 좀 친해지셨어요? 심심하면 언제든지 오세요.', '여기 사람들하고 좀 친해졌어? 심심하면 언제든지 와.', 'Vous commencez à connaître du monde ? Passez me voir, si vous vous ennuyez.', 'Tu commences à connaître du monde ? Passe me voir, si tu t’ennuies.', 'Are you getting to know people? Come by whenever you’re bored.');
    case 'room': return home ? L('방 구하셨다면서요? 잘됐네요. 새집은 어때요?', '방 구했다며? 잘됐다. 새집은 어때?', 'Alors, vous avez trouvé un logement ! C’est comment ?', 'Alors, t’as trouvé un logement ! C’est comment ?', 'So you’ve found a place! What’s it like?') : L('방은 구하셨어요?', '방은 구했어?', 'Vous avez trouvé une chambre, finalement ?', 'T’as trouvé une chambre, finalement ?', 'Did you find a room?');
    case 'job': return work ? L('일 시작하셨다면서요? 할 만해요?', '일 시작했다며? 할 만해?', 'Il paraît que vous travaillez, maintenant ! Ça se passe bien ?', 'Il paraît que tu travailles, maintenant ! Ça se passe bien ?', 'I hear you’ve started work! Is it going well?') : L('일자리는 찾으셨어요?', '일자리는 찾았어?', 'Et le travail, vous avez trouvé quelque chose ?', 'Et le travail, t’as trouvé quelque chose ?', 'And work, have you found anything?');
    case 'hired': return L('새로 시작한 일은 어때요?', '새로 시작한 일은 어때?', 'Et ce nouveau travail, ça vous plaît ?', 'Et ce nouveau travail, ça te plaît ?', 'And the new job, do you like it?');
    case 'lost': { const n = name(t.what); return n && ko ? L(`잃어버렸다고 하신 ${josa(n, '은')} 찾으셨어요?`, `잃어버렸다던 ${josa(n, '은')} 찾았어?`, '', '', `Did you find the ${en(t.what)} you lost?`) : L('잃어버린 건 찾으셨어요?', '잃어버린 건 찾았어?', 'Vous avez retrouvé ce que vous aviez perdu ?', 'T’as retrouvé ce que t’avais perdu ?', 'Did you find what you had lost?'); }
    case 'grief': return L('많이 힘드시죠? 밥은 꼭 챙겨 드세요.', '많이 힘들지? 밥은 꼭 챙겨 먹어.', 'Vous tenez le coup ? Je pense bien à vous.', 'Tu tiens le coup ? Je pense bien à toi.', 'Are you holding up? You’re in my thoughts.');
    case 'learning': return L('한국말이 많이 느셨네요!', '한국말 많이 늘었네!', 'Vous avez fait des progrès en français !', 'T’as fait des progrès en français !', ko ? 'Your Korean has come on a lot!' : 'Your French has improved!');
    case 'from': return L('고향은 안 그리우세요? 여기는 좀 익숙해지셨어요?', '고향 안 그리워? 여기는 좀 익숙해졌어?', 'Ce n’est pas trop dur, si loin de chez vous ?', 'C’est pas trop dur, si loin de chez toi ?', 'It isn’t too hard, being so far from home?');
    case 'likes': { const n = name(t.what), at = t.what && /^(food|drink)\./.test(t.what) ? place(t.what) : null; if (!n || n.length < 2) return null; if (at) return L(`${n} 좋아하신다고 하셨죠? ${at.text}에 한번 가 보세요.`, `${n} 좋아한다고 했지? ${at.text}에 한번 가 봐.`, `Vous m’avez dit que vous aimiez ça : ${n}. Essayez « ${at.text} ».`, `Tu m’as dit que t’aimais ça : ${n}. Essaie « ${at.text} ».`, `You told me you like ${en(t.what)}. Try ${at.en}.`); return ko ? L(`${n} 좋아하신다고 하셨죠? 그 얘기 듣고 저도 생각났어요.`, `${n} 좋아한다고 했지? 나도 생각나더라.`, '', '', `You said you like ${en(t.what)}, didn’t you? It made me think of it too.`) : null; }
    default: return null;
  }
}
/** Said by somebody who had it from another: "Minseo told me." */
export const viaLine = (sim: Sim, id: PersonId, casual: boolean): LocalText => { const p = sim.person(id), n = p.name; return sim.plan.lang === 'ko' ? { text: `${n.family}${n.given} 씨한테 들었${casual ? '는데' : '는데요'},`, en: `${n.latin} told me.` } : { text: `C’est ${n.given} qui m’en a parlé.`, en: `${n.given} told me about it.` }; };
/** The same day it was said nobody asks again; after two weeks it has passed. */
export const ripe = (sim: Sim, t: Told): boolean => !t.back && sim.now - t.at > 9 * HOUR && (dateOf(sim.now).day !== dateOf(t.at).day || sim.now - t.at > 11 * HOUR) && sim.now - t.at < 15 * DAY;
/** A name fit to be said aloud. Something nobody could read is no name. */
export const goodName = (s: string | undefined): string | null => { const t = (s ?? '').trim(); return !t || t.length > 24 || /^(unknown|undefined|null|inconnue?)$/i.test(t) || !/\p{L}/u.test(t) || t.startsWith('p:') ? null : t; };
/** The name as it stands in the sentence, when the parser could not say whose it is. */
export function nameIn(text: string): string | null { const m = text.match(/(?:m[’']appelle|moi[, ]+c[’']est|je suis|mon (?:pré)?nom[, ]+c[’']est|mon (?:pré)?nom est)\s+(\p{Lu}[\p{L}’'-]+)/iu) ?? text.match(/(?:제 이름은|이름은|저는|전)\s*([\p{L}]+?)(?:이에요|예요|입니다|이라고|라고)/u); const n = m?.[1]; return n && /^\p{Lu}|^[가-힣]/u.test(n) ? goodName(n) : null; }
export { PLAYER };
