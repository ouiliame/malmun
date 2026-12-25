/** Hangul as letters. In decomposed form (NFD) an ending such as "ᆸ니다" can be written straight after "가" to give "갑니다". */
export const open = (s: string): string => s.normalize('NFD');
export const close = (s: string): string => s.normalize('NFC');
const BASE = 0xac00;
export const LEAD = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', VOWEL = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
export const TAIL = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
export interface Syllable { l: string; v: string; t: string }
export const isHangul = (c: string): boolean => c >= '가' && c <= '힣';
export function split(c: string): Syllable { const n = c.charCodeAt(0) - BASE; return { l: LEAD[Math.floor(n / 588)], v: VOWEL[Math.floor((n % 588) / 28)], t: TAIL[n % 28] }; }
export const join = (s: Syllable): string => String.fromCharCode(BASE + LEAD.indexOf(s.l) * 588 + VOWEL.indexOf(s.v) * 28 + Math.max(0, TAIL.indexOf(s.t)));

const DIGIT_TAIL: Record<string, string> = { 0: 'ㅇ', 1: 'ㄹ', 2: '', 3: 'ㅁ', 4: '', 5: '', 6: 'ㄱ', 7: 'ㄹ', 8: 'ㄹ', 9: '' };
/** Final consonant of a word as it is read aloud; '' after a vowel. */
export function tailOf(word: string): string {
  const w = word.replace(/[\s)\]”"’'.,!?~]+$/, ''), c = w[w.length - 1] ?? '';
  if (isHangul(c)) return split(c).t;
  if (c in DIGIT_TAIL) return DIGIT_TAIL[c];
  return /[lmnrLMNR]/.test(c) ? (/[lrLR]/.test(c) ? 'ㄹ' : 'ㄴ') : '';
}
const PAIRS: Record<string, [string, string]> = { 은: ['은', '는'], 이: ['이', '가'], 을: ['을', '를'], 과: ['과', '와'], 으로: ['으로', '로'], 이랑: ['이랑', '랑'], 아: ['아', '야'], 이나: ['이나', '나'], 이에요: ['이에요', '예요'], 이요: ['이요', '요'], 이라: ['이라', '라'], 이야: ['이야', '야'] };
/** josa('커피', '을') is 커피를. Particles with one form pass through. */
export function josa(word: string, p: string): string {
  const pair = PAIRS[p]; if (!pair) return word + p;
  const t = tailOf(word); return word + (t && !(p === '으로' && t === 'ㄹ') ? pair[0] : pair[1]);
}

// ---------- Sound ----------
const REP: Record<string, string> = { ㄲ: 'ㄱ', ㅋ: 'ㄱ', ㄳ: 'ㄱ', ㄺ: 'ㄱ', ㅅ: 'ㄷ', ㅆ: 'ㄷ', ㅈ: 'ㄷ', ㅊ: 'ㄷ', ㅌ: 'ㄷ', ㅎ: 'ㄷ', ㅍ: 'ㅂ', ㅄ: 'ㅂ', ㄿ: 'ㅂ', ㄵ: 'ㄴ', ㄶ: 'ㄴ', ㄼ: 'ㄹ', ㄽ: 'ㄹ', ㄾ: 'ㄹ', ㅀ: 'ㄹ', ㄻ: 'ㅁ' };
const PAIR: Record<string, [string, string]> = { ㄳ: ['ㄱ', 'ㅅ'], ㄵ: ['ㄴ', 'ㅈ'], ㄶ: ['ㄴ', 'ㅎ'], ㄺ: ['ㄹ', 'ㄱ'], ㄻ: ['ㄹ', 'ㅁ'], ㄼ: ['ㄹ', 'ㅂ'], ㄽ: ['ㄹ', 'ㅅ'], ㄾ: ['ㄹ', 'ㅌ'], ㄿ: ['ㄹ', 'ㅍ'], ㅀ: ['ㄹ', 'ㅎ'], ㅄ: ['ㅂ', 'ㅅ'] };
const ASP: Record<string, string> = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅂ: 'ㅍ', ㅈ: 'ㅊ' };
/** Words whose sound the rules below would get wrong. */
const SAID: [RegExp, string][] = [[/맛있/g, '마싰'], [/맛없/g, '마덦'], [/멋있/g, '머싰'], [/^몇 ?월/, '며둴']];
/** Standard pronunciation, one word at a time: 같이 becomes 가치, 합니다 함니다. */
export function sound(word: string): Syllable[] {
  for (const [a, b] of SAID) word = word.replace(a, b);
  const s = [...word].filter(isHangul).map(split);
  for (let i = 0; i < s.length; i++) {
    const a = s[i], b = s[i + 1]; if (!a.t) continue;
    if (!b) { a.t = REP[a.t] ?? a.t; continue; }
    if (b.l === 'ㅇ' && a.t !== 'ㅇ') {
      let [stay, go] = PAIR[a.t] ?? ['', a.t];
      if (go === 'ㅎ') { go = stay; stay = ''; }
      if (b.v === 'ㅣ' && go === 'ㄷ') go = 'ㅈ'; else if (b.v === 'ㅣ' && go === 'ㅌ') go = 'ㅊ';
      a.t = stay; if (go) b.l = go; continue;
    }
    if (/[ㅎㄶㅀ]/.test(a.t) && ASP[b.l]) { b.l = ASP[b.l]; a.t = a.t === 'ㅎ' ? '' : PAIR[a.t][0]; continue; }
    let t = REP[a.t] ?? a.t;
    if (b.l === 'ㅎ' && ASP[t]) { b.l = a.t === 'ㅈ' || a.t === 'ㄵ' ? 'ㅊ' : ASP[t]; a.t = a.t === 'ㄵ' ? 'ㄴ' : ''; continue; }
    if (b.l === 'ㄴ' || b.l === 'ㅁ') t = ({ ㄱ: 'ㅇ', ㄷ: 'ㄴ', ㅂ: 'ㅁ' } as Record<string, string>)[t] ?? t;
    if (b.l === 'ㄹ' && t !== 'ㄹ') { if (t === 'ㄴ') t = 'ㄹ'; else { b.l = 'ㄴ'; t = ({ ㄱ: 'ㅇ', ㄷ: 'ㄴ', ㅂ: 'ㅁ' } as Record<string, string>)[t] ?? t; } }
    else if (b.l === 'ㄴ' && t === 'ㄹ') b.l = 'ㄹ';
    a.t = t;
  }
  return s;
}
const RL = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'], RV = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
const RT: Record<string, string> = { ㄱ: 'k', ㄴ: 'n', ㄷ: 't', ㄹ: 'l', ㅁ: 'm', ㅂ: 'p', ㅇ: 'ng' };
/** Revised Romanization of how it sounds: 감사합니다 is gamsahamnida. */
export function roman(text: string): string {
  return text.split(/(\s+)/).map(w => {
    if (!/[가-힣]/.test(w)) return w;
    const s = sound(w); return s.map((x, i) => (x.l === 'ㄹ' && s[i - 1]?.t === 'ㄹ' ? 'l' : RL[LEAD.indexOf(x.l)]) + RV[VOWEL.indexOf(x.v)] + (RT[x.t] ?? '')).join('');
  }).join('');
}

// ---------- Input without a Korean keyboard ----------
const KEYS: Record<string, string> = { r: 'ㄱ', R: 'ㄲ', s: 'ㄴ', e: 'ㄷ', E: 'ㄸ', f: 'ㄹ', a: 'ㅁ', q: 'ㅂ', Q: 'ㅃ', t: 'ㅅ', T: 'ㅆ', d: 'ㅇ', w: 'ㅈ', W: 'ㅉ', c: 'ㅊ', z: 'ㅋ', x: 'ㅌ', v: 'ㅍ', g: 'ㅎ', k: 'ㅏ', o: 'ㅐ', i: 'ㅑ', O: 'ㅒ', j: 'ㅓ', p: 'ㅔ', u: 'ㅕ', P: 'ㅖ', h: 'ㅗ', y: 'ㅛ', n: 'ㅜ', b: 'ㅠ', m: 'ㅡ', l: 'ㅣ' };
const VV: Record<string, string> = { ㅗㅏ: 'ㅘ', ㅗㅐ: 'ㅙ', ㅗㅣ: 'ㅚ', ㅜㅓ: 'ㅝ', ㅜㅔ: 'ㅞ', ㅜㅣ: 'ㅟ', ㅡㅣ: 'ㅢ' }, TT: Record<string, string> = Object.fromEntries(Object.entries(PAIR).map(([k, [a, b]]) => [a + b, k]));
/** Loose letters to syllables: ㅇㅏㄴ to 안. Also mends half-composed input. */
export function compose(j: string): string {
  let out = '', l = '', v = '', t = '';
  const flush = () => { if (l && v) out += join({ l, v, t }); else out += l + v; l = v = t = ''; };
  for (const c of j) {
    if (VOWEL.includes(c)) {
      if (t) { const p = PAIR[t], go = p ? p[1] : t; t = p ? p[0] : ''; flush(); l = go; v = c; }
      else if (v && VV[v + c]) v = VV[v + c]; else if (v) { flush(); l = ''; out += c; } else v = c;
    } else if (LEAD.includes(c) || TAIL.includes(c)) {
      if (!l) l = c; else if (!v) { flush(); l = c; } else if (!t && TAIL.includes(c)) t = c; else if (TT[t + c]) t = TT[t + c]; else { flush(); l = c; }
    } else { flush(); out += c; }
  }
  flush(); return out;
}
/** Korean typed with the keyboard still in English: dkssud is 안녕. */
export const fromKeys = (s: string): string => compose([...s].map(c => KEYS[c] ?? KEYS[c.toLowerCase()] ?? c).join(''));

const LAT_L: [string, string][] = [['kk', 'ㄲ'], ['gg', 'ㄲ'], ['tt', 'ㄸ'], ['dd', 'ㄸ'], ['pp', 'ㅃ'], ['bb', 'ㅃ'], ['ss', 'ㅆ'], ['jj', 'ㅉ'], ['ch', 'ㅊ'], ['sh', 'ㅅ'], ['g', 'ㄱ'], ['k', 'ㅋ'], ['n', 'ㄴ'], ['d', 'ㄷ'], ['t', 'ㅌ'], ['r', 'ㄹ'], ['l', 'ㄹ'], ['m', 'ㅁ'], ['b', 'ㅂ'], ['p', 'ㅍ'], ['s', 'ㅅ'], ['j', 'ㅈ'], ['h', 'ㅎ'], ['c', 'ㅋ'], ['f', 'ㅍ'], ['v', 'ㅂ'], ['z', 'ㅈ']];
const LAT_V: [string, string][] = [['yeo', 'ㅕ'], ['yae', 'ㅒ'], ['wae', 'ㅙ'], ['ya', 'ㅑ'], ['ye', 'ㅖ'], ['yo', 'ㅛ'], ['yu', 'ㅠ'], ['wa', 'ㅘ'], ['wo', 'ㅝ'], ['we', 'ㅞ'], ['wi', 'ㅟ'], ['oe', 'ㅚ'], ['ui', 'ㅢ'], ['eu', 'ㅡ'], ['eo', 'ㅓ'], ['ae', 'ㅐ'], ['oo', 'ㅜ'], ['ee', 'ㅣ'], ['ou', 'ㅗ'], ['a', 'ㅏ'], ['e', 'ㅔ'], ['i', 'ㅣ'], ['o', 'ㅗ'], ['u', 'ㅜ']];
const LAT_T: [string, string][] = [['ng', 'ㅇ'], ['k', 'ㄱ'], ['g', 'ㄱ'], ['n', 'ㄴ'], ['t', 'ㄷ'], ['d', 'ㄷ'], ['l', 'ㄹ'], ['r', 'ㄹ'], ['m', 'ㅁ'], ['p', 'ㅂ'], ['b', 'ㅂ'], ['s', 'ㅅ']];
/** Romanized Korean to syllables as they sound; null when it does not read as Korean at all. */
export function fromRoman(word: string, apart_ = false): string | null {
  const w = word.toLowerCase(); let i = 0, out = '';
  const at = (t: [string, string][], k: number) => t.find(([a]) => w.startsWith(a, k));
  while (i < w.length) {
    const l = at(LAT_L, i), a = i + (l?.[0].length ?? 0), v = at(LAT_V, a); if (!v) return null;
    let k = a + v[0].length, t = '';
    const tail = at(LAT_T, k);
    if (tail) {
      const after = k + tail[0].length, vowelNext = !!at(LAT_V, after), doubled = !!at(LAT_L, k) && at(LAT_L, k)![0].length === 2 && !!at(LAT_V, k + 2);
      // A consonant before a vowel opens the next syllable, except ng.
      // hangugeo is 한국어 but yeongeo is 영어: ng before a vowel can go either way.
      if (tail[0] === 'ng' && vowelNext && apart_) { t = 'ㄴ'; k += 1; } else if (tail[0] === 'ng' ? true : !vowelNext && !doubled) { t = tail[1]; k = after; }
    }
    out += join({ l: l?.[1] ?? 'ㅇ', v: v[1], t }); i = k;
  }
  return out;
}

/** Edit distance over letters; sounds that learners confuse cost half. */
export function apart(a: string, b: string, max = 3): number {
  const x = open(a), y = open(b); if (Math.abs(x.length - y.length) > max) return max + 1;
  let p = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) { const q = [i]; for (let j = 1; j <= y.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (x[i - 1] === y[j - 1] ? 0 : LIKE.get(x[i - 1])?.includes(y[j - 1]) ? 0.5 : 1.2)); p = q; }
  return p[y.length];
}
/** Letters learners take for each other, in decomposed form. */
export const LIKE = new Map<string, string[]>();
{
  const L = (c: string) => String.fromCharCode(0x1100 + LEAD.indexOf(c)), V = (c: string) => String.fromCharCode(0x1161 + VOWEL.indexOf(c)), T = (c: string) => String.fromCharCode(0x11a7 + TAIL.indexOf(c));
  const set = (f: (c: string) => string, ...groups: string[]) => { for (const g of groups) for (const a of g) LIKE.set(f(a), [...(LIKE.get(f(a)) ?? []), ...[...g].filter(b => b !== a).map(f)]); };
  set(L, 'ㄱㄲㅋ', 'ㄷㄸㅌ', 'ㅂㅃㅍ', 'ㅅㅆ', 'ㅈㅉㅊ'); set(V, 'ㅐㅔ', 'ㅒㅖ', 'ㅚㅙㅞ', 'ㅓㅗ', 'ㅡㅜ', 'ㅕㅛ', 'ㅢㅣ', 'ㅖㅔ');
  set(T, 'ㅅㅆㄷㅈㅌㅊ', 'ㄴㄶㄵ', 'ㄹㅀㄼ', 'ㅂㅍㅄ', 'ㄱㄲㅋㄺ', 'ㅁㄻ', 'ㄴㅇ');
}
