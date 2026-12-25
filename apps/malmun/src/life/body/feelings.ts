import { clamp, HOUR, type LocalText, type Person, type Sim } from '../../core';
import { ILLS, severity } from './illness';
import type { BodyState, Feeling } from './service';

type Line = [ko: string, say: string, fr: string, en: string];
interface Sense { key: string; thought: Line; aloud: Line }
/** French agrees with the speaker: {e} is the feminine ending. */
const S: Record<string, Sense> = {
  hungry: { key: 'hungry', thought: ['배고프다.', 'baegopeuda', 'J’ai faim.', 'I’m hungry.'], aloud: ['배고파요.', 'baegopayo', 'J’ai faim.', 'I’m hungry.'] },
  starving: { key: 'starving', thought: ['배고파서 손이 떨린다.', 'baegopaseo soni tteollinda', 'J’ai tellement faim que j’en tremble.', 'I’m so hungry my hands are shaking.'], aloud: ['하루 종일 아무것도 못 먹었어요.', 'haru jongil amugeotdo mot meogeosseoyo', 'Je n’ai rien mangé de la journée.', 'I haven’t eaten anything all day.'] },
  tired: { key: 'tired', thought: ['피곤하다.', 'pigonhada', 'Je suis fatigué{e}.', 'I’m tired.'], aloud: ['좀 피곤해요.', 'jom pigonhaeyo', 'Je suis un peu fatigué{e}.', 'I’m a bit tired.'] },
  sleepy: { key: 'sleepy', thought: ['눈이 자꾸 감긴다.', 'nuni jakku gamginda', 'Je tombe de sommeil.', 'I can’t keep my eyes open.'], aloud: ['너무 졸려요.', 'neomu jollyeoyo', 'Je tombe de sommeil.', 'I’m so sleepy.'] },
  cold: { key: 'cold', thought: ['춥다.', 'chupda', 'J’ai froid.', 'I’m cold.'], aloud: ['추워요.', 'chuwoyo', 'J’ai froid.', 'I’m cold.'] },
  frozen: { key: 'frozen', thought: ['손끝에 감각이 없다.', 'sonkkeute gamgagi eopda', 'Je ne sens plus mes doigts.', 'I can’t feel my fingertips.'], aloud: ['너무 추워요. 잠깐 들어가도 돼요?', 'neomu chuwoyo. jamkkan deureogado dwaeyo?', 'J’ai très froid. Je peux entrer un moment ?', 'I’m freezing. May I come in for a moment?'] },
  hot: { key: 'hot', thought: ['덥다. 물 마시고 싶다.', 'deopda. mul masigo sipda', 'J’ai chaud. J’ai soif.', 'I’m hot. I want some water.'], aloud: ['더워요. 물 좀 주세요.', 'deowoyo. mul jom juseyo', 'J’ai chaud. Je pourrais avoir de l’eau ?', 'I’m hot. Could I have some water?'] },
  wet: { key: 'wet', thought: ['옷이 다 젖었다.', 'osi da jeojeotda', 'Je suis trempé{e}.', 'My clothes are soaked.'], aloud: ['비를 맞았어요.', 'bireul majasseoyo', 'Je suis trempé{e}.', 'I got caught in the rain.'] },
  dirty: { key: 'dirty', thought: ['좀 씻어야겠다.', 'jom ssiseoyagetda', 'J’ai besoin d’une douche.', 'I need a wash.'], aloud: ['좀 씻고 싶어요.', 'jom ssitgo sipeoyo', 'J’aimerais prendre une douche.', 'I’d like to wash.'] },
  lonely: { key: 'lonely', thought: ['누구랑 얘기 좀 하고 싶다.', 'nugurang yaegi jom hago sipda', 'J’aimerais bien parler à quelqu’un.', 'I’d like to talk to someone.'], aloud: ['요즘 좀 외로워요.', 'yojeum jom oerowoyo', 'Je me sens un peu seul{e}.', 'I’ve been a bit lonely.'] },
  low: { key: 'low', thought: ['기분이 가라앉는다.', 'gibuni garaanneunda', 'J’ai le moral à zéro.', 'My spirits are low.'], aloud: ['요즘 기분이 별로예요.', 'yojeum gibuni byeolloyeyo', 'Je n’ai pas trop le moral.', 'I’m not in great spirits.'] },
  weak: { key: 'weak', thought: ['몸이 안 좋다.', 'momi an jota', 'Je ne me sens pas bien.', 'I don’t feel well.'], aloud: ['몸이 안 좋아요.', 'momi an joayo', 'Je ne me sens pas bien.', 'I don’t feel well.'] },
  faint: { key: 'faint', thought: ['눈앞이 핑 돈다.', 'nunapi ping donda', 'Tout tourne autour de moi.', 'Everything is spinning.'], aloud: ['어지러워요. 도와주세요.', 'eojireowoyo. dowajuseyo', 'J’ai la tête qui tourne. Aidez-moi, s’il vous plaît.', 'I’m dizzy. Please help me.'] },
  drunk: { key: 'drunk', thought: ['좀 취했다.', 'jom chwihaetda', 'J’ai un peu trop bu.', 'I’m a little drunk.'], aloud: ['좀 취했어요.', 'jom chwihaesseoyo', 'J’ai un peu trop bu.', 'I’m a little drunk.'] },
  fine: { key: 'fine', thought: ['몸이 가볍다.', 'momi gabyeopda', 'Je me sens bien.', 'I feel good.'], aloud: ['괜찮아요.', 'gwaenchanayo', 'Ça va bien.', 'I’m fine.'] },
};
export const line = (sim: Sim, p: Person, [ko, say, fr, en]: Line): LocalText => (sim.plan.lang === 'ko' ? { text: ko, say, en } : { text: fr.replaceAll('{e}', p.sex === 'f' ? 'e' : ''), en });
const ago = (h: number) => (h < 1.5 ? 'an hour ago' : h < 36 ? `${Math.round(h)} hours ago` : `${Math.round(h / 24)} days ago`);

/** What this person would notice, worst first. Everything is fine when the list would be empty. */
export function feelings(sim: Sim, p: Person, b: BodyState, warm: { feels: number; out: boolean }): Feeling[] {
  const n = p.needs, now = sim.now, out: Feeling[] = [], add = (k: string, weight: number, why: string) => out.push({ key: k, weight: clamp(weight), thought: line(sim, p, S[k].thought), aloud: line(sim, p, S[k].aloud), why });
  const fed = `You last ate ${ago((now - b.ate) / HOUR)}.`, up = `You have been awake for ${Math.max(1, Math.round((now - b.woke) / HOUR))} hour${(now - b.woke) / HOUR < 1.5 ? '' : 's'}.`;
  if (b.strain > 0.55) add('faint', 0.6 + b.strain * 0.4, 'You will collapse if this goes on.');
  if (n.fed < 0.08) add('starving', 0.95 - n.fed, fed); else if (n.fed < 0.32) add('hungry', 0.75 - n.fed, fed);
  if (n.rested < 0.08) add('sleepy', 0.93 - n.rested, up); else if (n.rested < 0.25) add('tired', 0.6 - n.rested, up);
  for (const i of b.ills) { const s = severity(i, now); if (s > 0.05) { const k = ILLS[i.what]; out.push({ key: i.what, weight: 0.35 + s * 0.6, thought: line(sim, p, [k.onset.ko[0], k.onset.ko[1], k.onset.fr[0], k.onset.en]), aloud: line(sim, p, [k.aloud.ko, '', k.aloud.fr, k.aloud.en]), why: `You have ${k.name.en}. Rest, warmth and the right medicine shorten it.` }); } }
  const why = `It feels like ${Math.round(warm.feels)}° ${warm.out ? 'out here' : 'in here'}.`;
  if (n.warmth < 0.18) add('frozen', 0.9 - n.warmth, why); else if (n.warmth < 0.4) add('cold', 0.65 - n.warmth * 0.5, why);
  if (b.heat > 0.35) add('hot', 0.35 + b.heat * 0.5, why); if (b.wet > 0.5) add('wet', 0.4, 'Wet clothes let the cold in. Change, or dry off indoors.');
  if (b.drunk > 0.3) add('drunk', 0.3 + b.drunk * 0.4, 'It wears off in a few hours. Water helps.');
  if (n.health < 0.4) add('weak', 0.8 - n.health * 0.6, 'Your health recovers with food, sleep and warmth, over days.');
  if (n.clean < 0.22) add('dirty', 0.35, 'People stand a little further away.'); if (n.company < 0.15) add('lonely', 0.38, 'It has been a while since a real conversation.'); if (n.mood < 0.25) add('low', 0.45, 'Mood follows food, sleep, warmth and company.');
  if (!out.length) add('fine', 0, 'You have eaten, slept and kept warm.');
  return out.sort((a, b) => b.weight - a.weight);
}
