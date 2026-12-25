import type { Lang, LocalText, Person } from '../../core';
import type { Stage } from './contract';

/** What to call the people of one's life. `mine` is how the player speaks of them to others. */
const T = (text: string, en: string, say?: string): LocalText => ({ text, en, ...(say ? { say } : {}) });
export function relationWord(lang: Lang, p: Person, stage: Stage, kin: string | null, age: number, you: Person): LocalText {
  const f = p.sex === 'f', ko = lang === 'ko';
  if (kin === 'child') return age < 2 ? (ko ? T('우리 아기', 'your baby') : T(f ? 'ta petite fille' : 'ton petit garçon', 'your baby')) : ko ? T(f ? '딸' : '아들', f ? 'your daughter' : 'your son') : T(f ? 'ta fille' : 'ton fils', f ? 'your daughter' : 'your son');
  if (kin === 'inlaw') return ko ? (you.sex === 'f' ? T(f ? '시어머니' : '시아버지', f ? 'your mother-in-law' : 'your father-in-law') : T(f ? '장모님' : '장인어른', f ? 'your mother-in-law' : 'your father-in-law')) : T(f ? 'ta belle-mère' : 'ton beau-père', f ? 'your mother-in-law' : 'your father-in-law');
  if (kin === 'theirs') return ko ? T(f ? '애인 어머니' : '애인 아버지', f ? 'their mother' : 'their father') : T(f ? 'sa mère' : 'son père', f ? 'their mother' : 'their father');
  switch (stage) {
    case 'married': return ko ? T(f ? '아내' : '남편', f ? 'your wife' : 'your husband') : T(f ? 'ta femme' : 'ton mari', f ? 'your wife' : 'your husband');
    case 'engaged': return ko ? T(f ? '약혼녀' : '약혼자', 'your fiancé' + (f ? 'e' : '')) : T(f ? 'ta fiancée' : 'ton fiancé', 'your fiancé' + (f ? 'e' : ''));
    case 'dating': return ko ? T(f ? '여자 친구' : '남자 친구', f ? 'your girlfriend' : 'your boyfriend') : T(f ? 'ta copine' : 'ton copain', f ? 'your girlfriend' : 'your boyfriend');
    case 'apart': return ko ? T('헤어진 사이', 'you were together once') : T(f ? 'ton ex' : 'ton ex', 'your ex');
    case 'friends': return ko ? T('친구', 'a friend') : T(f ? 'une amie' : 'un ami', 'a friend');
    case 'acquainted': return ko ? T('아는 사람', 'someone you know') : T('une connaissance', 'someone you know');
    default: return ko ? T('모르는 사람', 'a stranger') : T(f ? 'une inconnue' : 'un inconnu', 'a stranger');
  }
}
/** Given names for children born here, common for the generation and belonging to nobody in particular. */
export const GIVEN = {
  ko: { f: ['서아 Seoa', '하린 Harin', '지유 Jiyu', '윤서 Yunseo', '다은 Daeun', '수아 Sua', '채원 Chaewon', '나은 Naeun'], m: ['도윤 Doyun', '하준 Hajun', '지호 Jiho', '은우 Eunu', '시윤 Siyun', '건우 Geonu', '유찬 Yuchan', '태오 Taeo'] },
  fr: { f: ['Louise', 'Jade', 'Ambre', 'Alice', 'Inès', 'Rose', 'Romy', 'Lina'], m: ['Gabriel', 'Léo', 'Raphaël', 'Maël', 'Jules', 'Noé', 'Adam', 'Malo'] },
};
