/** From what is written to what is said: 먹고 싶어 is spoken 먹꼬 시퍼. Pure. */
const L = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const V = ['a', 'e', 'ya', 'ye', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'we', 'we', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
/** Final consonants as one or two letters, before anything happens to them. */
const T = ['', 'g', 'kk', 'g+s', 'n', 'n+j', 'n+h', 'd', 'r', 'r+g', 'r+m', 'r+b', 'r+s', 'r+t', 'r+p', 'r+h', 'm', 'b', 'b+s', 's', 'ss', 'ng', 'j', 'ch', 'k', 't', 'p', 'h'];
export interface Syl {
  /** Beginning, vowel, end. The end is one of n m ng l k t p or nothing. */ on: string; v: string; off: string;
  /** First of its word. */ head: boolean; /** What follows it: a comma, a full stop, a question. */ end: '' | ',' | '.' | '?' | '!' | '~';
  /** Where it stands in the written line. */ at: number; /** For singing: the note, and seconds. */ hz?: number; dur?: number;
}
const HARD: Record<string, string> = { g: 'kk', d: 'tt', b: 'pp', s: 'ss', j: 'jj' }, AIR: Record<string, string> = { g: 'k', d: 't', b: 'p', j: 'ch' };
const STOP: Record<string, string> = { g: 'k', kk: 'k', k: 'k', d: 't', t: 't', s: 't', ss: 't', j: 't', ch: 't', h: 't', b: 'p', p: 'p', n: 'n', m: 'm', ng: 'ng', r: 'l' }, NOSE: Record<string, string> = { k: 'ng', t: 'n', p: 'm' };
const DIGITS = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];

export function spoken(text: string): Syl[] {
  const s = [...text.replace(/[0-9]/g, d => DIGITS[+d])], raw: { on: string; v: string; end2: string[]; head: boolean; end: Syl['end']; at: number; ch: string }[] = []; let gap = true;
  s.forEach((ch, at) => {
    const c = ch.charCodeAt(0) - 0xac00, last = raw[raw.length - 1];
    if (c >= 0 && c < 11172) { raw.push({ on: L[Math.floor(c / 588)], v: V[Math.floor((c % 588) / 28)], end2: T[c % 28] ? T[c % 28].split('+') : [], head: gap, end: '', at, ch }); gap = false; return; }
    if (/\s/.test(ch)) gap = true; else if (last) { if (/[.…]/.test(ch) && !last.end) last.end = '.'; else if (/[,·—:]/.test(ch) && !last.end) last.end = ','; else if (ch === '?' || ch === '!') { if (last.end !== '?') last.end = ch; } else if (ch === '~') last.end ||= '~'; if (last.end) gap = true; }
  });
  if (raw.length && !raw[raw.length - 1].end) raw[raw.length - 1].end = '.';
  // ㅢ is only itself at the head of a word; 의 between nouns is 에.
  for (const r of raw) if (r.v === 'ui' && (r.on || !r.head)) r.v = r.on || r.end2.length ? 'i' : 'e'; else if (r.v === 'ye' && r.on && r.on !== 'r') r.v = 'e'; else if (r.v === 'yeo' && ['j', 'jj', 'ch'].includes(r.on)) r.v = 'eo';
  const out: Syl[] = raw.map(r => ({ on: r.on, v: r.v, off: '', head: r.head, end: r.end, at: r.at }));
  raw.forEach((r, i) => {
    const me = out[i], n = raw[i + 1], next = out[i + 1], joined = !!n && !n.head && !r.end, near = !!n && !r.end; let e = [...r.end2]; if (!e.length) return;
    if (joined && next.on === '' && e[e.length - 1] !== 'ng') {
      let go = e.pop()!; if (go === 'h') { if (!e.length) return; go = e.pop()!; } // 좋아, 많이
      if (e.length && go === 's') go = 'ss'; if ((go === 'd' || go === 't') && n.v === 'i') go = go === 'd' ? 'j' : 'ch'; next.on = go; me.off = e.length ? STOP[e[0]] : ''; if (go === 'r' && me.off === 'l') me.off = ''; return;
    }
    if (joined && e[e.length - 1] === 'h' && AIR[next.on]) { next.on = AIR[next.on]; e.pop(); me.off = e.length ? STOP[e[0]] : ''; return; }
    if (joined && e[e.length - 1] === 'h' && next.on === 's') { next.on = 'ss'; e.pop(); me.off = e.length ? STOP[e[0]] : ''; return; }
    if (joined && next.on === 'h') { const last = e[e.length - 1], air = AIR[last] ?? (['s', 'ss', 'ch', 't'].includes(last) ? 't' : last === 'kk' || last === 'k' ? 'k' : last === 'p' ? 'p' : ''); if (air) { next.on = n.v === 'i' && last === 'd' ? 'ch' : air; e.pop(); me.off = e.length ? STOP[e[0]] : ''; return; } }
    if (e.length === 2) { if (e[1] === 'h') e = [e[0]]; else if (e[0] === 'r') e = e[1] === 'g' && !(joined && next.on === 'g') || e[1] === 'm' || e[1] === 'p' || r.ch === '밟' ? [e[1]] : ['r']; else e = [e[0]]; }
    me.off = STOP[e[0]]; const was = r.end2; if (!near) return;
    if ('ktp'.includes(me.off)) { if (next.on === 'n' || next.on === 'm') me.off = NOSE[me.off]; else if (next.on === 'r' && joined) { me.off = NOSE[me.off]; next.on = 'n'; } else if (HARD[next.on] && joined) next.on = HARD[next.on]; }
    else if (me.off === 'n' && next.on === 'r' && joined) { me.off = 'l'; next.on = 'l'; } else if (me.off === 'l' && (next.on === 'n' || next.on === 'r') && joined) next.on = 'l'; else if ((me.off === 'm' || me.off === 'ng') && next.on === 'r' && joined) next.on = 'n';
    // 할게, 갈 거야; 앉자, 닮고
    if (me.off === 'l' && next.on === 'g' && /^[게거걸]/.test(n.ch)) next.on = 'kk'; else if (was.length === 2 && was[1] !== 'h' && joined && HARD[next.on]) next.on = HARD[next.on];
    if (me.off === 't' && next.on === 'ss') me.off = '';
  });
  return out;
}
const LB: Record<string, string> = { g: 'ㄱ', kk: 'ㄲ', n: 'ㄴ', d: 'ㄷ', tt: 'ㄸ', r: 'ㄹ', l: 'ㄹ', m: 'ㅁ', b: 'ㅂ', pp: 'ㅃ', s: 'ㅅ', ss: 'ㅆ', '': 'ㅇ', j: 'ㅈ', jj: 'ㅉ', ch: 'ㅊ', k: 'ㅋ', t: 'ㅌ', p: 'ㅍ', h: 'ㅎ' }, LI = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', TI: Record<string, number> = { '': 0, k: 1, n: 4, t: 7, l: 8, m: 16, p: 17, ng: 21 };
/** The pronunciation written out again, for tests: 같이 gives 가치. */
export const written = (s: Syl[]): string => s.map((x, i) => (x.head && i ? ' ' : '') + String.fromCharCode(0xac00 + LI.indexOf(LB[x.on]) * 588 + V.indexOf(x.v) * 28 + TI[x.off])).join('');
