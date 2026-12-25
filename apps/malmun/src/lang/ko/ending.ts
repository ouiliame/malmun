import { TAIL, open } from './hangul';
import type { End, Slot } from './verb';

/** What an ending does. say: states or asks, by tone. ask, bid (command), let (let's), will (I'll), wish (want to? shall we?), link (joins clauses), of (before a noun), noun. */
export type Use = 'say' | 'ask' | 'bid' | 'let' | 'will' | 'wish' | 'link' | 'of' | 'noun';
export type Level = 'casual' | 'polite' | 'formal';
export interface Ending { id: string; use: Use; level?: Level; hon?: boolean; at: Slot; s: string; /** The proper spelling when this one is a common slip. */ fix?: string }
/** A leading ㄴ ㄹ ㅂ ㅆ in the lists closes the syllable before it. */
export const lead = (s: string): string => (/^[ㄱ-ㅎ]/.test(s) ? String.fromCharCode(0x11a7 + TAIL.indexOf(s[0])) + open(s.slice(1)) : open(s));

const L: Ending[] = [];
const add = (id: string, use: Use, level: Level | undefined, forms: string, x: Partial<Ending> = {}) => { for (const f of forms.split(' ')) { const [at, s = '', fix] = f.split(':'); L.push({ id, use, level, at: at as Slot, s: lead(s), ...(fix ? { fix } : {}), ...x }); } };
// Polite
add('yo', 'say', 'polite', 'A:요 A:여:요 A:욤:요 A:용:요');
add('seyo', 'say', 'polite', 'D:세요 D:셔요 D:세여:세요 D:새요:세요 D:시요:세요', { hon: true });
add('jyo', 'say', 'polite', 'C:죠 C:지요'); add('neyo', 'say', 'polite', 'N:네요'); add('nayo', 'ask', 'polite', 'N:나요 D:ㄴ가요 N:는가요');
add('lgeyo', 'will', 'polite', 'D:ㄹ게요 D:ㄹ께요:ㄹ게요 D:ㄹ개요:ㄹ게요'); add('llaeyo', 'wish', 'polite', 'D:ㄹ래요 D:ㄹ레요:ㄹ래요'); add('lkkayo', 'wish', 'polite', 'D:ㄹ까요');
add('ndeyo', 'say', 'polite', 'N:는데요 D:ㄴ데요 N:는대요:는데요'); add('geodeunyo', 'say', 'polite', 'C:거든요'); add('gunyo', 'say', 'polite', 'C:군요 N:는군요'); add('deoragoyo', 'say', 'polite', 'C:더라고요 C:더라구요');
add('daeyo', 'say', 'polite', 'V:ㄴ대요 T:는대요 C:대요');
// Casual
add('a', 'say', 'casual', 'A:'); add('ji', 'say', 'casual', 'C:지'); add('ne', 'say', 'casual', 'N:네'); add('ni', 'ask', 'casual', 'N:니 N:냐 D:니 N:나'); add('ja', 'let', 'casual', 'C:자'); add('ra', 'bid', 'casual', 'A:라');
add('lge', 'will', 'casual', 'D:ㄹ게 D:ㄹ께:ㄹ게'); add('llae', 'wish', 'casual', 'D:ㄹ래'); add('lkka', 'wish', 'casual', 'D:ㄹ까'); add('da', 'say', 'casual', 'V:ㄴ다 T:는다 C:다'); add('geodeun', 'say', 'casual', 'C:거든'); add('guna', 'say', 'casual', 'C:구나 N:는구나 C:군'); add('deora', 'say', 'casual', 'C:더라'); add('ryeom', 'bid', 'casual', 'U:렴');
add('dae', 'say', 'casual', 'V:ㄴ대 T:는대 C:대');
// Formal
add('nida', 'say', 'formal', 'V:ㅂ니다 T:습니다 V:ㅂ니당:ㅂ니다 T:습니당:습니다 T:읍니다:습니다'); add('nikka', 'ask', 'formal', 'V:ㅂ니까 T:습니까'); add('sipsio', 'bid', 'formal', 'D:십시오 D:십시요:십시오 D:시오', { hon: true }); add('sida', 'let', 'formal', 'V:ㅂ시다 T:읍시다');
// Joining clauses
add('go', 'link', undefined, 'C:고'); add('goyo', 'link', 'polite', 'C:고요 C:구요'); add('if', 'link', undefined, 'U:면'); add('nikka_', 'link', undefined, 'D:니까'); add('nikka_', 'link', 'polite', 'D:니까요'); add('seo', 'link', undefined, 'A:서'); add('seo', 'link', 'polite', 'A:서요'); add('nde', 'link', undefined, 'N:는데 D:ㄴ데'); add('but', 'link', undefined, 'C:지만');
add('to', 'link', undefined, 'U:러 U:려고 U:ㄹ려고:려고'); add('to', 'link', 'polite', 'U:러요 U:려고요 U:려구요'); add('iftry', 'link', undefined, 'U:려면'); add('or', 'link', undefined, 'C:거나'); add('while', 'link', undefined, 'U:면서'); add('so', 'link', undefined, 'C:도록'); add('daga', 'link', undefined, 'C:다가'); add('soon', 'link', undefined, 'C:자마자'); add('neura', 'link', undefined, 'C:느라고');
add('whether', 'link', undefined, 'N:는지 D:ㄴ지'); add('even', 'link', undefined, 'A:도'); add('must', 'link', undefined, 'A:야'); add('adv', 'link', undefined, 'C:게'); add('quote', 'link', undefined, 'V:ㄴ다고 T:는다고 C:다고 C:냐고 C:자고 U:라고');
add('now', 'of', undefined, 'N:는'); add('did', 'of', undefined, 'D:ㄴ'); add('will_', 'of', undefined, 'D:ㄹ'); add('used', 'of', undefined, 'C:던'); add('gi', 'noun', undefined, 'C:기'); L.push({ id: 'm', use: 'noun', at: 'D', s: lead('ㅁ') });
export const ENDINGS: readonly Ending[] = L;

const T = (s: string) => lead(s), e = (at: Slot, s: string, alt?: [Slot, string]): End => ({ at, s: T(s), ...(alt ? { alt: [alt[0], T(alt[1])] as [Slot, string] } : {}) });
/** For making sentences: conj(verb, END.yo). */
export const END = {
  yo: e('A', '요'), a: e('A', ''), nida: e('V', 'ㅂ니다', ['T', '습니다']), nikka: e('V', 'ㅂ니까', ['T', '습니까']), sida: e('V', 'ㅂ시다', ['T', '읍시다']), da: e('V', 'ㄴ다', ['T', '는다']), plain: e('C', '다'),
  jyo: e('C', '죠'), ji: e('C', '지'), neyo: e('N', '네요'), ne: e('N', '네'), nayo: e('N', '나요'), gayo: e('D', 'ㄴ가요'), ni: e('N', '니'), lgeyo: e('D', 'ㄹ게요'), lge: e('D', 'ㄹ게'), llaeyo: e('D', 'ㄹ래요'), llae: e('D', 'ㄹ래'), lkkayo: e('D', 'ㄹ까요'), lkka: e('D', 'ㄹ까'), ja: e('C', '자'), ra: e('A', '라'),
  sipsio: e('D', '십시오'), go: e('C', '고'), if: e('U', '면'), because: e('D', '니까'), seo: e('A', '서'), nde: e('N', '는데'), ndeA: e('D', 'ㄴ데'), but: e('C', '지만'), to: e('U', '러'), even: e('A', '도'), must: e('A', '야'), gi: e('C', '기'), now: e('N', '는'), did: e('D', 'ㄴ'), will: e('D', 'ㄹ'), aux: e('A', ''),
  daeyo: e('V', 'ㄴ대요', ['T', '는대요']), daeyoA: e('C', '대요'), dae: e('V', 'ㄴ대', ['T', '는대']), daeA: e('C', '대'), geodeunyo: e('C', '거든요'), geodeun: e('C', '거든'),
} as const;
