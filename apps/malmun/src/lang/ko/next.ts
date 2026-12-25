import type { ConceptId, HearContext } from '../../core';
import { analyze } from './analyze';
import { END } from './ending';
import { josa } from './hangul';
import { COUNTER, COUNT_OF, EN, NOUNS, VERBS, WORD, type Verb } from './lexicon';
import { native } from './number';
import type { Book } from './speak';
import { conj } from './verb';

type Piece = { piece: string; en: string; role: string };
/** Pieces of role 'particle' or 'ending' join the word before them; all others take a space. */
export const assemble = (pieces: string[]): string => pieces.reduce((a, p) => a + (!a || /^[~]/.test(p) ? '' : ' ') + p.replace(/^~/, ''), '');
const EAT: [ConceptId, RegExp][] = [['act.eat', /^food\./], ['act.drink', /^drink\./], ['act.buy', /^(item|food|drink)\./], ['act.go', /^place\./], ['act.look_for', /^(item|place|person)\./], ['act.see', /^(topic|item|person|place)\./], ['act.meet', /^(person|family)\./], ['act.like', /./], ['feeling.sick', /^body\./]];
const V = (c: string) => VERBS.find(v => v.concept === c)!;
/** What can come next in a half-built line. A particle begins with ~ because it is written onto the word before it. */
export function next(partial: string[], ctx: HearContext, known: (lemma: string) => boolean, book: Book): Piece[] {
  const text = assemble(partial).trim(), casual = !!ctx.listener && (ctx.now - ctx.listener.born) / (84 * 86400) < 13, out: Piece[] = [], put = (piece: string, en: string, role: string) => { if (!out.some(o => o.piece === piece)) out.push({ piece, en, role }); };
  const end = (v: Verb, past = false) => conj(v.dict, casual ? END.a : END.yo, { past }), nouns = (n: number, re: RegExp) => { for (const c of ctx.near) if (re.test(c)) { const w = WORD.get(c) ?? book.word(c); if (w) put(w, EN.get(c) ?? w, 'noun'); } for (const x of NOUNS) { if (out.length >= n) break; if (known(x.word) && re.test(x.sense.concept)) put(x.word, x.sense.en, 'noun'); } };
  if (!text) {
    if (!ctx.before.length) { put(casual ? '안녕' : '안녕하세요', 'Hello', 'phrase'); put('저기요', 'Excuse me', 'phrase'); }
    else for (const [p, e] of [['네', 'Yes'], ['아니요', 'No'], ['다시 말해 주세요', 'Please say that again'], ['감사합니다', 'Thank you']] as const) put(p, e, 'phrase');
    put('이거', 'this', 'noun'); put('저는', 'I', 'subject'); nouns(18, /^(food|drink|item|place|topic|person|family|body)\./); for (const [p, e] of [['뭐', 'what'], ['어디', 'where'], ['얼마예요?', 'How much is it?'], ['언제', 'when']] as const) put(p, e, 'question'); return out;
  }
  const ps = analyze(text.replace(/[.?!]+$/, '')), last = ps[ps.length - 1]?.m; if (!last) return out; const noun = [...ps].reverse().find(p => p.m.k === 'noun' || p.m.k === 'pro')?.m, c = noun?.senses[0]?.concept ?? '', topic = (ps.length ? ps.map(p => p.text) : []).join('');
  void topic; const shop = !!ctx.place?.sells.length || /^(food|drink|item)\./.test(c);
  const verbs = () => { for (const [p, re] of EAT) if (re.test(c) && known(V(p).dict)) { put(end(V(p)), V(p).en, 'verb'); if (p !== 'feeling.sick' && p !== 'act.like') put(conj(V(p).dict, END.go) + ' 싶어요', `want to ${V(p).en}`, 'verb'); put(end(V(p), true), `${V(p).en} (past)`, 'verb'); } };
  if (last.k === 'noun' || last.k === 'x' || (last.k === 'pro' && !last.q!.startsWith('q.'))) {
    const w = last.word;
    if (/^(food|drink|item)\./.test(c)) { const u = COUNTER.get(COUNT_OF.get(c as ConceptId) ?? 'number.piece')!; for (const n of [1, 2, 3, 4]) put(u.word === '개' && n < 5 ? native(n) : `${u.sys === 's' ? n + u.word : native(n, true) + ' ' + u.word}`, String(n), 'amount'); }
    if (shop) { put('주세요', 'please give me', 'verb'); put('얼마예요?', 'how much is it?', 'verb'); } if (/^(place|person)\./.test(c)) put('어디예요?', 'where is it?', 'verb'); put('있어요?', 'do you have, is there', 'verb');
    for (const [p, e] of [['을', 'object'], ['이', 'subject'], ['은', 'as for'], ['이랑', 'and']] as const) put('~' + josa(w, p).slice(w.length), e, 'particle'); if (/^place\./.test(c)) { put('~에', 'to, at', 'particle'); put('~에서', 'at, from', 'particle'); } put('~도', 'too', 'particle'); verbs(); return out;
  }
  if (last.k === 'num' || last.k === 'count') { put('주세요', 'please give me', 'verb'); put('~이랑', 'and', 'particle'); put('얼마예요?', 'how much?', 'verb'); return out; }
  if (last.k === 'part') { if (last.role === 'and') { nouns(14, /^(food|drink|item|person|family)\./); return out; } if (last.role === 'yo') return out; if (last.role === 'top' || last.role === 'sub') { nouns(10, /^(food|drink|item|place|person|job|topic)\./); for (const v of VERBS) { if (out.length > 22) break; if (v.adj && known(v.dict)) put(end(v), v.en, 'verb'); } put('뭐예요?', 'what is it?', 'verb'); put('어디예요?', 'where is it?', 'verb'); return out; } verbs(); if (last.role === 'at') { put('가요', 'go', 'verb'); put('있어요', 'be there', 'verb'); } if (last.role === 'obj') { put('주세요', 'please give me', 'verb'); put('찾고 있어요', 'am looking for', 'verb'); } return out; }
  if (last.k === 'pro') { if (last.q === 'q.where') { put('있어요?', 'is it?', 'verb'); put('가요?', 'are you going?', 'verb'); put('살아요?', 'do you live?', 'verb'); } else if (last.q === 'q.what') { put('있어요?', 'is there?', 'verb'); put('해요?', 'are you doing?', 'verb'); put('먹어요?', 'are you eating?', 'verb'); } else { put('가요?', 'go?', 'verb'); put('와요?', 'come?', 'verb'); put('열어요?', 'open?', 'verb'); } return out; }
  if (last.k === 'time') { put('~에', 'at, on', 'particle'); put('시간 있어요?', 'are you free?', 'verb'); put('만나요', 'let’s meet', 'verb'); nouns(12, /^(food|drink|place|topic)\./); return out; }
  if (last.k === 'det' || last.end?.use === 'of') { nouns(14, /^(food|drink|item|place|person)\./); put('거', 'one, thing', 'noun'); return out; }
  if (last.k === 'adv') { nouns(8, /^(food|drink|item)\./); for (const v of VERBS) { if (out.length > 20) break; if (known(v.dict)) put(end(v), v.en, 'verb'); } return out; }
  return out;
}
