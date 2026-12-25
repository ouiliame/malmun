import type { Morph } from './lexicon';
/** 만 오천 is 15000, 스물다섯 25, 3만5천 35000, 세 (시) 반 3.5. */
export function amount(ms: Morph[]): number {
  let all = 0, part = 0, last = 0, half = 0;
  for (const m of ms) {
    const n = m.n!; if (m.q === 'half') { half = 0.5; continue; }
    if (n >= 1e4 && !/^\d/.test(m.word)) { all += (part + last || 1) * n; part = last = 0; }
    else if (n >= 10 && m.sys === 's' && !/^\d/.test(m.word)) { part += (last || 1) * n; last = 0; }
    else if (/^\d/.test(m.word) || m.sys === 'n') last += n; else last = last ? last * 10 + n : n;
  }
  return all + part + last + half;
}
const D = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'], U = ['', '십', '백', '천'];
/** 15000 as 만오천. */
export function sino(n: number): string {
  if (n === 0) return '영'; let out = '';
  for (const [v, w] of [[1e8, '억'], [1e4, '만'], [1, '']] as const) {
    const p = Math.floor(n / v) % 1e4; if (!p) continue; let s = '';
    [...String(p)].reverse().forEach((c, i) => { const d = Number(c); if (d) s = (d === 1 && i > 0 ? '' : D[d]) + U[i] + s; });
    out += (s === '일' && w === '만' && !out ? '' : s) + w;
  }
  return out;
}
const TEN = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'], ONE = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'], MOD = ['', '한', '두', '세', '네'];
/** 21 as 스물하나, or 스물한 before a counter. */
export function native(n: number, counter = false): string {
  if (n > 99 || n < 1) return sino(n); const t = Math.floor(n / 10), o = n % 10;
  if (counter && n === 20) return '스무'; return TEN[t] + (counter && o < 5 ? MOD[o] : ONE[o]);
}
/** 두 잔, 2인분, 스무 살. */
export function counted(n: number, c: { word: string; sys: 'n' | 's' }): string {
  if (n % 1 === 0.5) return n < 1 ? `반 ${c.word}` : `${counted(Math.floor(n), c)} 반`;
  return c.sys === 's' ? `${n}${c.word}` : n > 20 && !/^(살|시)$/.test(c.word) ? `${n}${c.word}` : `${native(n, true)} ${c.word}`;
}
