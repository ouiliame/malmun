import { analyze } from './analyze';
import { END } from './ending';
import { isHangul, josa, split } from './hangul';
import { conj } from './verb';

const WHOLE: Record<string, string> = { 안녕: '안녕하세요', 응: '네', 어: '네', 아니: '아니요', 아니야: '아니에요', 고마워: '고맙습니다', 미안해: '죄송해요', '잘 자': '안녕히 주무세요', 몰라: '몰라요', '잘 가': '안녕히 가세요', '잘 있어': '안녕히 계세요' };
const CALLED = /^(엄마|아빠|선생님|할머니|할아버지|아줌마|아저씨|아주머니|이모|삼촌)$/;
/** Whoever is called with 아 or 야 is a friend, a little brother or an animal, and is spoken to in 반말. */
const NAMED = /^(?!(아니야|좋아|괜찮아|있잖아|맞아|알아|싫어)[,!. ])[가-힣]+[아야][,!…]\s/, FIRST: Record<string, string> = { 있잖아: '있잖아요', 응: '네', 아니: '아니요', 아니야: '아니에요', 좋아: '좋아요', 싫어: '싫어요', 괜찮아: '괜찮아요', 맞아: '맞아요' };
/** Things children talk about that the town's lexicon does not list. */
const TOYS = /(공룡|티라노|로봇|인형|블록|미끄럼틀|떡볶이|크레파스|팽이|풍선|스티커|[가-힣]색|탑|로켓)$/;
/** Nouns whose own last letter is the 이 of 고양이야. */
const ENDS_IN_I = /(고양이|호랑이|원숭이|멍멍이|지렁이|달팽이|거북이|부엉이|팽이|종이|놀이|아이|뽑기|먹이)$/;
/** Endings that take 요 as they are: 싫어, 갈래, 할게, 맞지, 크네, 큰데, 갈까, 맛있거든, 같아서. */
const TAKES = new Set(['a', 'ji', 'ne', 'lge', 'llae', 'lkka', 'geodeun', 'seo', 'nde', 'go', 'nikka_', 'dae']);

/** The same thing to a teacher, a shopkeeper, somebody else's grandfather. A sentence whose 요 form is not certain is left as it is: 반말 from a five-year-old hurts nobody, 하자요 would teach something nobody says. */
export function polite(text: string): string {
  if (NAMED.test(text)) return text; const m = /^(.*?)([.!?~…]*)$/s.exec(text.trim())!, end = m[2]; let head = '', s = m[1]; if (!s || /^네$/.test(s)) return text;
  const cut = Math.max(...[', ', '. ', '? ', '! ', '~ '].map(x => s.lastIndexOf(x))); if (cut >= 0) { const before = s.slice(0, cut + 1), mark = s[cut]; s = s.slice(cut + 2); head = mark === ',' ? before.replace(/(^|\s)([가-힣]+),$/, (x, a: string, w: string) => (FIRST[w] ? `${a}${FIRST[w]},` : x)) : polite(before); head += ' '; }
  if (!s || !isHangul(s.at(-1)!)) return text; const same = head + s + end; if (/(요|니다|니까|세요)$/.test(s)) return same; if (s === '안녕' && /[.!] $/.test(head)) return `${head}안녕히 계세요${end}`; if (WHOLE[s]) return head + WHOLE[s] + end; if (CALLED.test(s)) return same;
  const me = s.replace(/^너도 /, '').replace(/^나도 /, '저도 ').replace(/^(내가|나는|난|나) /, (_, x: string) => ({ 내가: '제가 ', 나는: '저는 ', 난: '전 ', 나: '저 ' })[x]!).replace(/(^| )내 /g, '$1제 ').replace(/(^| )나(한테|랑|도|만) /g, '$1저$2 '), out = clause(me); return out === null ? same : head + out + end;
}
function clause(s: string): string | null {
  const last = s.slice(s.lastIndexOf(' ') + 1), swap = (n: number, t: string) => s.slice(0, s.length - n) + t;
  if (/^콩이야$|^자장|^(.)\1+$|^응애$/.test(s)) return null; if (/(안|못) (줘|춰)$|잖아$|그래$|(신|화|짜증|냄새|눈물|열|생각) ?나$/.test(s)) return `${s}요`; if (CALLED.test(last)) return null; if (s.endsWith('줘')) return swap(1, '주세요'); if (/봐 봐$/.test(s)) return swap(3, '보세요'); if (/이리 와$/.test(s)) return swap(1, '오세요'); if (/지\s?마$/.test(s)) return swap(1, '마세요'); if (/하자$/.test(s)) return swap(2, '해요');
  if (/(뭐|어디|누구|언제|거)야$/.test(s)) return swap(1, '예요'); if (/(뭐|어디|누구|언제)$/.test(last)) return `${s}요`;
  if (/^(진짜|정말)야$/.test(s) || (/야$/.test(last) && /(^| )(내|제|네|무슨|어느|우리|이거|저거|그거|이건|저건|그건) \S+$/.test(s))) { const n = last.slice(0, -1), own = !n.endsWith('이') || ENDS_IN_I.test(n) || !split(n.at(-2) ?? '가').t; return own ? swap(1, '예요') : swap(2, '이에요'); }
  const p = analyze(s), e = p.at(-1), v = p.at(-2); if (!e) return null;
  // 비밀이야, 진짜야; but 지호야 is a call.
  if (e.m.k === 'be') { const n = last.replace(/(이야|야)$/, ''); return e.m.end?.id !== 'a' || n === last || (v?.m.k !== 'noun' && !/이야$/.test(last)) ? null : swap(last.length - n.length, split(n.at(-1)!).t ? '이에요' : '예요'); }
  if (e.m.k === 'end') { const id = e.m.end!.id, verb = v?.m.verb?.dict; if (TAKES.has(id)) return id === 'ji' ? swap(1, '죠') : `${s}요`; if (/^(ja|da|ra)$/.test(id) && verb && !Object.keys(e.m.fix ?? {}).length) { const plain = verb.slice(0, -1) + (id === 'ja' ? '자' : ''); if (id === 'ja' && s.endsWith(plain)) return swap(plain.length, conj(verb, END.yo)); } return null; }
  if ((/ㅆ/.test(split(last.at(-2) ?? '가').t) && /어$/.test(last)) || (split(last.at(-2) ?? '가').t === 'ㄹ' && /[래게까]$/.test(last))) return `${s}요`; // Any verb at all in the past.
  if (e.m.k === 'noun' || e.m.k === 'count' || TOYS.test(last)) return josa(s, '이요'); if (e.m.k === 'set') return /[어아해워여려]$/.test(last) ? `${s}요` : null; if (e.m.k === 'part') return /(은|는|이|가|을|를|도|만|랑|한테|에|에서|까지|부터)$/.test(last) ? `${s}요` : null;
  if (e.m.k === 'x' && last.length > 1 && last.endsWith('자') && !/^(혼자|의자|모자|부자|피자|과자|감자|상자|여자|남자|그림자)$/.test(last)) return swap(last.length, conj(`${last.slice(0, -1)}다`, END.yo));
  // A verb the lexicon does not have: the shape of 해, 려, 워 and their like is enough.
  return e.m.k === 'x' && last.length > 1 && /[해려워져켜겨봐쳐러퍼빠파]$/.test(last) ? `${s}요` : null;
}
/** Back to how one talks at home is not computed: the first sentence is kept beside the polite one. */
export const isPolite = (t: string): boolean => /(요|니다|세요)[.!?~]*$/.test(t);
