import { analyze } from './analyze';
import { josa, split, tailOf } from './hangul';
import { conj, type End } from './verb';
import { lead } from './ending';

/** What somebody said, ready to be passed on: 지호랑 집 만들었어 becomes 만들었다며? 만들었다고 했지? 만들었대. */
export interface Told { /** Everything before the verb. */ head: string; /** 만들었다, 갈 거라, 놀자: what 며, 면서요 and 고 했지 follow. */ quote: string; /** 만들었대, 갈 거래, 놀재. */ says: string; past: boolean; /** A wish or a plan. */ will: boolean }
const at = (slot: End['at'], s: string, alt?: [End['at'], string]): End => ({ at: slot, s: lead(s), ...(alt ? { alt: [alt[0], lead(alt[1])] as [End['at'], string] } : {}) });
const KIN = '(엄마|아빠|할머니|할아버지|선생님|아줌마|아저씨)';
/** What stands in front of the news: 있잖아, a name called. 엄마 화났어 is about her, 엄마 나 넘어졌어 only calls her. */
const FRONT = [/^(있잖아요?|근데|그런데|그리고|그래서|응|네|아니)[,!.\s]+/, new RegExp(`^${KIN}[,!]\\s*`), new RegExp(`^${KIN}\\s+(?=(나|내가|나는|나도|저|제가|저는|오늘|어제|아까)\\s)`)];

/** Null when it is not a plain statement, or its verb is not known for certain: then it is better not repeated. */
export function told(text: string): Told | null {
  let t = text.trim().replace(/[.!~…\s]+$/, ''); if (/[.!?…“”"]/.test(t) || !/^[가-힣0-9\s,]+$/.test(t)) return null; for (let i = 0; i < 2; i++) for (const f of FRONT) t = t.replace(f, ''); t = t.replace(/요$/, '');
  if (new RegExp(`^${KIN}\\s`).test(t) || /^(이|그|저)거|^(여기|저기|거기|비밀)/.test(t) || t.replace(/\s/g, '').length < 3 || t.length > 30 || /,/.test(t)) return null; const cut = t.lastIndexOf(' ') + 1, last = t.slice(cut), end = split(last.at(-2) ?? '가');
  // Past: whatever the verb, the ending is the same.
  if (/어$/.test(last) && end.t === 'ㅆ' && !/^(있어|재밌어|맛있어|멋있어)$/.test(last)) return { head: t.slice(0, cut), quote: `${last.slice(0, -1)}다`, says: `${last.slice(0, -1)}대`, past: true, will: false };
  const will = /^(.*[가-힣])\s?(거야|거예|거에)$/.exec(t); if (will && split(will[1].at(-1)!).t === 'ㄹ') { const w = will[1].lastIndexOf(' ') + 1; return { head: will[1].slice(0, w), quote: `${will[1].slice(w)} 거라`, says: `${will[1].slice(w)} 거래`, past: false, will: true }; }
  // The last verb decides, and only one the lexicon has.
  const p = analyze(t), e = p.at(-1), v = p.at(-2), from = t.length - (v && e ? tailLength(t, v.text, e.text) : 0); if (!e || !v) return null;
  if (e.m.k === 'be' && /^(a)$/.test(e.m.end?.id ?? '')) { if (/^(이|그|저|뭐|누구|어디)/.test(last)) return null; const n = last.replace(/(이야|이에|예|야)$/, ''); return n && n !== last ? { head: t.slice(0, cut), quote: `${josa(n, '이라')}`, says: `${n}${tailOf(n) ? '이래' : '래'}`, past: false, will: false } : null; }
  if (e.m.k !== 'end' || v.m.k !== 'verb' || !v.m.verb || Object.keys(e.m.fix ?? {}).length) return null; const d = v.m.verb.dict, id = e.m.end!.id, head = t.slice(0, from), adj = v.m.verb.adj || /(싶|있|없)다$/.test(d);
  if (id === 'llae' || id === 'lge') return { head, quote: conj(d, at('C', '고')) + ' 싶다', says: conj(d, at('C', '고')) + ' 싶대', past: false, will: true };
  if (id === 'ja') return { head, quote: conj(d, at('C', '자')), says: conj(d, at('C', '재')), past: false, will: true };
  if (id !== 'a' && id !== 'yo') return null; if (/^(하지|말)/.test(last) || /(주)다$/.test(d) && !/안$|못$/.test(head.trim())) return null; // 줘 asks for something.
  return adj ? { head, quote: conj(d, at('C', '다')), says: conj(d, at('C', '대')), past: false, will: /싶다$/.test(d) } : { head, quote: conj(d, at('V', 'ㄴ다', ['T', '는다'])), says: conj(d, at('V', 'ㄴ대', ['T', '는대'])), past: false, will: false };
}
/** Letters the last verb and its ending take up, blanks included. */
function tailLength(t: string, verb: string, end: string): number { const want = (verb + end).normalize('NFD').length; let n = 0, i = t.length; while (i > 0 && n < want) { const c = t[--i]; if (c !== ' ') n += c.normalize('NFD').length; } return t.length - i; }

const COPY = '(는|가|도|를|한테|랑|하고|만|보다)?';
/** The same words from somebody else's mouth. `me`: how the speaker names the child, 너 to its face or 하루, 지훈이 to others. As a subject it is left out in front, because everybody knows who is meant. */
export function turned(head: string, me: string): string {
  const own = me === '너' ? '네' : me; let t = ` ${head}`; t = t.replace(/^ (나는|난|내가|나|저는|전|제가|저) /, ' ').replace(/ 저 /g, ' 나 ');
  t = t.replace(new RegExp(` (나|저)${COPY}(?= )`, 'g'), (_, _n: string, j?: string) => ` ${j === '를' || j === undefined ? (me === '너' ? '너' : me) + (j ? '를' : '') : j === '가' ? (me === '너' ? '네가' : `${me}가`) : me + j}`).replace(/ (내가|제가)(?= )/g, me === '너' ? ' 네가' : ` ${me}가`).replace(/ (내|제)(?= )/g, ` ${own}`).replace(/ 날(?= )/g, me === '너' ? ' 널' : ` ${me}를`); return t.slice(1);
}
/** 어제 said yesterday is the day before; 오늘 said yesterday is 어제. */
export function dated(head: string, ago: number, past = true): string {
  if (!ago) return head; const w = /^(오늘|어제|아까|방금|지금|내일|이따)(은|는)?\s/.exec(head), rest = w ? head.slice(w[0].length) : head; return w?.[1] === '어제' || w?.[1] === '내일' ? rest : ago === 1 && past ? `어제 ${rest}` : rest;
}
/** Told to a third person: 하루가 그림 그렸대. When the news has a subject of its own: 하루가 그러는데, 도윤이가 안 준대. */
export const reported = (q: Told, who: string, ago = 0): string => { const head = dated(turned(q.head, '자기'), ago, q.past); return `${`${who}가`}${/[가-힣](이|가|은|는) /.test(head.replace(/(같이|많이|높이|멀리|제일|거기) /g, '')) ? ' 그러는데,' : ''} ${head}${q.says}`; };
/** English from the listener's side: I built it with my friend, you built it with your friend. */
export const youEn = (en: string): string => { const M: Record<string, string> = { "i'm": 'you’re', 'i’m': 'you’re', 'i’ve': 'you’ve', "i've": 'you’ve', 'i’ll': 'you’ll', "i'll": 'you’ll', i: 'you', me: 'you', my: 'your', mine: 'yours', myself: 'yourself' }; return en.trim().replace(/[.!~…]+$/, '').replace(/\b(\w+) and I\b/g, 'you and $1').replace(/\b[Ii] (am|was)\b/g, (_, v: string) => `you ${v === 'am' ? 'are' : 'were'}`).replace(/\b(I['’](?:m|ve|ll)|I|[Mm]e|[Mm]y|[Mm]ine|[Mm]yself)(?![\w’'])/g, w => M[w.toLowerCase()] ?? w); };
