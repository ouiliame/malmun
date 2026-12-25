import { LIKE, close, open, tailOf } from './hangul';
import { TRIE, morph, type Morph, type Trie } from './lexicon';
import type { Slip } from '../../core';

/** One matched piece of the line. from and to count letters of the spaceless, decomposed text. */
export interface Piece { m: Morph; from: number; to: number; text: string; /** What a careful speller would have written, when it differs. */ slips: Slip[]; comma: boolean }
interface Hit { m: Morph; to: number; bent: number; cost: number }

const isTail = (c: string | undefined) => c !== undefined && c >= '\u11a8' && c <= '\u11ff', isLead = (c: string | undefined) => c === undefined || !(c >= '\u1161' && c <= '\u11ff');
const BASE: Record<string, number> = { noun: 2, pro: 1.7, det: 1.4, time: 1.6, num: 1, count: 0.8, adv: 1.7, conj: 1.6, verb: 2, end: 0.3, be: 0.6, part: 0.3, set: 1.7, sfx: 0.8, x: 0 };
const AUX = /^(주다|드리다|보다|있다|계시다|싶다|않다|못하다|말다|버리다|놓다|두다|하다|되다|가다|오다|지다|괜찮다|좋다)$/;
/** Cost of b after a. Infinity forbids it. */
function link(a: Morph | null, b: Morph, gap: boolean, comma: boolean): number {
  if (!a || (comma && b.k !== 'end' && b.k !== 'be' && b.k !== 'part')) { if (a?.k === 'verb') return Infinity; if (a && (a.k === 'det' || a.short)) return 3; return b.k === 'end' ? Infinity : b.k === 'be' ? 7 : b.k === 'part' || b.k === 'sfx' ? 6 : b.k === 'count' ? 3 : b.verb?.concept.startsWith('aux.') ? 4 : 0; }
  if (b.k === 'end') return a.k === 'verb' && b.slots!.some(s => a.slots!.includes(s)) ? (gap ? 2 : 0) + (a.verb!.adj && /^(now|da)$/.test(b.end!.id) && b.end!.at !== 'C' ? 0.6 : 0) : Infinity;
  if (a.k === 'verb') return Infinity;
  const nominal = 'noun pro time num count sfx x'.includes(a.k);
  if (b.k === 'be') {
    const odd = (a.short ? 3 : 0) + (a.k === 'num' && a.sys === 's' && !/^\d/.test(a.word) ? 1.8 : 0) + (b.end!.id === 'seyo' ? 1.2 : 0);
    if (!(nominal || (a.k === 'part' && /till|since|in|dat|at|of/.test(a.role!)) || a.k === 'adv' || a.end?.use === 'noun')) return Infinity;
    if (isTail(b.s[0]) && tailOf(a.word)) return Infinity;
    return (gap ? 1.4 : 0) + (b.after && (b.after === 'c') !== !!tailOf(a.word) ? (b.after === 'v' ? 2.4 : 1.2) : 0) + (a.k === 'adv' ? 1 : 0) + odd;
  }
  if (b.k === 'part') {
    if (a.role === 'or' && b.role === 'yo') return 2.4; if (b.role === 'yo' && /^(나|너)$/.test(a.word)) return 2;
    const okay = nominal || (a.k === 'part' && a.role !== 'yo' && !/sub|obj/.test(a.role!)) || (a.k === 'adv' && /yo|also|top|only/.test(b.role!)) || a.end?.use === 'noun' || (a.end?.use === 'link' && /top|also|only/.test(b.role!));
    if (!okay) return Infinity;
    const rieul = tailOf(a.word) === 'ㄹ' && b.word === '로';
    return (gap ? (/^[와과가이나도]$/.test(b.word) ? 2.6 : 1.2) : 0) + (a.k === 'num' && /sub|obj|top|or|only/.test(b.role!) ? 1.8 : 0) + (b.after && (b.after === 'c') !== !!tailOf(a.word) && !rieul ? 0.9 : 0) + (a.k === 'num' && a.short ? 4 : 0) + (a.k === 'num' && a.sys === 's' && !a.en.match(/\d\d/) ? 2.2 : 0);
  }
  if (b.k === 'sfx') return nominal && !gap ? 0 : nominal && b.word === '씨' ? 0.3 : Infinity;
  if (b.k === 'count' && a.k !== 'num' && a.k !== 'det') return a.k === 'count' ? 3 : 4.5;
  if (b.k === 'verb' && b.verb!.concept.startsWith('aux.') && b.verb!.dict !== '못하다' && a.k !== 'end') return 4;
  const near = gap ? 0 : 0.6;
  if (a.k === 'end') {
    if (a.end!.id === 'to' && b.verb && /^(주다|드리다|보다)$/.test(b.verb.dict)) return 4; // 불러 주세요 is 부르다, not 불다.
    const u = a.end!.use;
    if (u === 'link' || a.end!.id === 'a' || a.end!.id === 'ji') { if (b.k === 'verb' && AUX.test(b.verb!.dict)) return 0; if (u === 'link') return near; }
    if (u === 'of' && b.q?.startsWith('dep.')) return -0.8;
    if (u === 'of' && /^(얼마|어디|뭐|무엇|누구)$/.test(b.word)) return 3; // 쌀 얼마: rice, not "cheap".
    if (u === 'of') return b.k === 'noun' || b.k === 'x' || b.k === 'pro' || b.k === 'time' ? near * 0.5 : b.k === 'num' || b.k === 'count' || b.k === 'det' ? 0.8 : 1.4;
    if (u === 'noun') return b.k === 'verb' ? near * 0.5 : 0.8;
    return gap ? 0.7 : 1.8;
  }
  if (a.k === 'be') return a.end!.use === 'link' || a.end!.use === 'of' ? near : gap ? 0.7 : 1.8;
  if (a.k === 'set') return gap ? 0.4 : 1.3;
  if (a.k === 'det') return a.q === 'how_many' ? (b.k === 'count' ? 0 : 2) : b.k === 'num' ? 2.4 : 'noun x pro time'.includes(b.k) ? near * 0.4 : b.k === 'verb' && b.verb!.adj ? 0.6 : 2.6;
  if (b.k === 'count') return a.k === 'num' ? (/^(하나|둘|셋|넷|스물)$/.test(a.word) ? 1.7 : 0) + (a.q === 'half' ? 1.5 : 0) + (a.sys && b.sys && a.sys !== b.sys && !/^\d/.test(a.word) ? (/^(개|잔|병|명|마리|권|시|살|층|인분|분)$/.test(b.word) ? 0.7 : 1.6) : 0) : a.k === 'count' ? 3 : 4.5;
  if (a.k === 'num') { if (b.k === 'num') return b.q === 'half' ? 1 : a.sys && b.sys && a.sys !== b.sys && !/^\d/.test(a.word) ? 2 : 0; return a.short ? 3.4 : a.sys === 's' && !/^\d/.test(a.word) ? 2 : 0.5 + near; }
  if (b.k === 'num' && b.q === 'half') return a.k === 'count' ? 0 : 0.8;
  if (a.k === 'adv' && (a.q === 'not' || a.q === 'cannot')) return b.k === 'verb' ? 0 : b.k === 'adv' ? 0.6 : 2.6;
  if (a.k === 'noun' && b.k === 'verb' && b.verb!.dict === '하다') return 0;
  if (b.q?.startsWith('dep.') && a.k !== 'noun' && a.k !== 'time' && a.k !== 'count') return 2;
  if (nominal && 'noun pro time x'.includes(b.k)) return gap ? 0.2 : 0.45;
  return near;
}

/** Best reading of a stretch without sentence punctuation. */
export function analyze(text: string, extra?: Trie): Piece[] {
  let s = ''; const gaps = new Set<number>(), commas = new Set<number>(), digits = new Map<number, [number, number]>();
  for (const w of text.replace(/(\d),(?=\d{3})/g, '$1').split(/(\s+|,|、|·)/)) { if (!w) continue; if (/^\s+$/.test(w)) gaps.add(s.length); else if (/^[,、·]$/.test(w)) { gaps.add(s.length); commas.add(s.length); } else { for (const d of w.matchAll(/\d+(\.\d+)?/g)) { const at = s.length + open(w.slice(0, d.index)).length; digits.set(at, [at + d[0].length, Number(d[0])]); } s += open(w); } }
  const N = s.length; if (!N) return [];
  const gapsIn = (a: number, b: number) => { let n = 0; for (const g of gaps) if (g > a && g < b) n++; return n; };
  const hits = (at: number): Hit[] => {
    const out: Hit[] = [];
    const walk = (n: Trie['root'], i: number, bent: number) => {
      for (const m of n.here) {
        const long = m.s.length, close_ = i >= N || !isTail(s[i]) || 'noun pro num count x'.includes(m.k) || m.k === 'verb';
        if (bent >= 0 && (long < (m.k === 'set' ? 9 : 5) || (m.k === 'end' && long < 6) || m.k === 'part' || m.k === 'num')) continue;
        if (close_ && !(i < N && s[i] >= '\u1161' && s[i] <= '\u11a7')) out.push({ m, to: i, bent, cost: BASE[m.k] + (m.cost ?? 0) + gapsIn(at, i) * (m.spaces ? 0.15 : 1.2) + (bent >= 0 ? 1.9 : 0) + (m.k === 'noun' && m.s.length <= 3 ? 0.5 : 0) - Math.min(1, m.s.length * (m.k === 'set' ? 0.05 : 0.015)) });
      }
      if (i >= N) return;
      const c = s[i], k = n.next.get(c); if (k) walk(k, i + 1, bent);
      if (bent < 0) {
        for (const alt of LIKE.get(c) ?? []) { const q = n.next.get(alt); if (q) walk(q, i + 1, i); }
      }
    };
    walk(TRIE.root, at, -1); if (extra) walk(extra.root, at, -1);
    const d = digits.get(at); if (d) out.push({ m: morph('num', s.slice(at, d[0]), s.slice(at, d[0]), String(d[1]), { n: d[1] }), to: d[0], bent: -1, cost: 0.6 });
    if (isLead(s[at]) && !d) { let syl = 0; for (let i = at + 1; i <= N && syl < 8; i++) if (isLead(s[i])) { syl++; const w = close(s.slice(at, i)); out.push({ m: morph('x', w, w, w), to: i, bent: -1, cost: 4.2 + syl * 1.3 + gapsIn(at, i) * 3 + (/^[ㄱ-ㅎㅏ-ㅣ]+$/.test(w) ? -3 : 0) }); if (gaps.has(i)) break; } }
    return out;
  };
  const SILENT = TRIE.root.here;
  interface State { h: Hit; from: number; cost: number; prev: State | null }
  const ends: State[][] = Array.from({ length: N + 1 }, () => []);
  for (let p = 0; p <= N; p++) {
    if (p && !ends[p].length) continue; const gap = gaps.has(p), comma = commas.has(p);
    // An ending can be silent (가 in 가 주세요), so those come first and what follows can build on them.
    for (const h of p < N ? hits(p).sort((a, b) => (a.to === p ? 0 : 1) - (b.to === p ? 0 : 1)) : SILENT.map(m => ({ m, to: N, bent: -1, cost: BASE.end }))) {
      let best: State | null = null;
      if (!p) { const c = link(null, h.m, true, false); if (c < Infinity) best = { h, from: 0, cost: c + h.cost, prev: null }; }
      else for (const a of ends[p]) { const c = a.cost + link(a.h.m, h.m, gap && h.to !== p, comma && h.to !== p) + h.cost; if (c < (best?.cost ?? Infinity)) best = { h, from: p, cost: c, prev: a }; }
      if (best) ends[h.to].push(best);
    }
  }
  let last: State | null = null; for (const e of ends[N]) if (e.h.m.k !== 'verb') { const c = e.cost + (e.h.m.k === 'num' && e.h.m.short ? 2 : 0) + (e.h.m.end?.use === 'of' ? 2 : 0) + (e.h.m.k === 'det' ? 1.5 : 0); if (!last || c < last.cost) last = { ...e, cost: c }; }
  if (!last) return [{ m: morph('x', text, text, text), from: 0, to: N, text, slips: [], comma: false }];
  const out: Piece[] = [];
  for (let e: State | null = last; e; e = e.prev) {
    const m = e.h.m, t = close(s.slice(e.from, e.h.to)), slips: Slip[] = [];
    if (e.h.bent >= 0) slips.push({ kind: 'spelling', got: t, better: close(m.s), note: `Spelled ${m.k === 'end' ? close(m.s) : m.word}.` });
    else if (m.proper && (m.k === 'end' || m.k === 'be' || m.k === 'verb')) slips.push({ kind: 'spelling', got: t, better: m.proper, note: `Written ${m.proper}.` });
    out.unshift({ m, from: e.from, to: e.h.to, text: t, slips, comma: commas.has(e.from) });
  }
  out.forEach((p, i) => { const a = out[i - 1]; if (a && p.m.after && p.m.proper && p.m.k === 'part' && (p.m.after === 'c') !== !!tailOf(a.m.word) && !(p.m.word === '로' && tailOf(a.m.word) === 'ㄹ')) p.slips.push({ kind: 'particle', got: a.text + p.text, better: a.text + p.m.proper, note: `${p.m.proper} follows a ${tailOf(a.m.word) ? 'consonant' : 'vowel'}.` }); });
  return out;
}
