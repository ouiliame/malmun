import { isHangul, join, split, LEAD, TAIL } from '../../lang/ko/hangul';

/** 한글 from very few keys: 천지인 for a thumb (ㅣ ㆍ ㅡ and seven consonant keys), and two sticks for a pad. The text is kept as single letters and put together afresh each time. */
export type Key = 'ㅣ' | 'ㆍ' | 'ㅡ' | 'ㄱ' | 'ㄴ' | 'ㄷ' | 'ㅂ' | 'ㅅ' | 'ㅈ' | 'ㅇ' | ' ' | '.';
/** What one key gives when pressed again at once. */
export const TURNS: Record<string, string> = { ㄱ: 'ㄱㅋㄲ', ㄴ: 'ㄴㄹ', ㄷ: 'ㄷㅌㄸ', ㅂ: 'ㅂㅍㅃ', ㅅ: 'ㅅㅎㅆ', ㅈ: 'ㅈㅊㅉ', ㅇ: 'ㅇㅁ', '.': '.?!~' };
/** Vowels grow by strokes: ㅣ+ㆍ is ㅏ, one more ㆍ is ㅑ. '‥' is two dots still waiting for their line. */
const STROKE: Record<string, string> = { 'ㅣㆍ': 'ㅏ', 'ㅏㆍ': 'ㅑ', 'ㅑㆍ': 'ㅏ', 'ㅏㅣ': 'ㅐ', 'ㅑㅣ': 'ㅒ', 'ㆍㅣ': 'ㅓ', 'ㆍㅡ': 'ㅗ', 'ㆍㆍ': '‥', '‥ㅣ': 'ㅕ', '‥ㅡ': 'ㅛ', '‥ㆍ': 'ㆍ', 'ㅓㅣ': 'ㅔ', 'ㅕㅣ': 'ㅖ', 'ㅗㅣ': 'ㅚ', 'ㅚㆍ': 'ㅘ', 'ㅘㅣ': 'ㅙ', 'ㅡㆍ': 'ㅜ', 'ㅜㆍ': 'ㅠ', 'ㅠㆍ': 'ㅜ', 'ㅜㅣ': 'ㅟ', 'ㅠㅣ': 'ㅝ', 'ㅝㅣ': 'ㅞ', 'ㅡㅣ': 'ㅢ' };
/** On the right stick a vowel is the way its short stroke points: ㅏ right, ㅓ left, ㅗ up, ㅜ down; the same way again doubles it. */
const PUSH: Record<string, string> = { 'ㅏㅏ': 'ㅑ', 'ㅓㅓ': 'ㅕ', 'ㅗㅗ': 'ㅛ', 'ㅜㅜ': 'ㅠ', 'ㅗㅏ': 'ㅘ', 'ㅜㅓ': 'ㅝ', 'ㅏㅣ': 'ㅐ', 'ㅑㅣ': 'ㅒ', 'ㅓㅣ': 'ㅔ', 'ㅕㅣ': 'ㅖ', 'ㅗㅣ': 'ㅚ', 'ㅘㅣ': 'ㅙ', 'ㅜㅣ': 'ㅟ', 'ㅝㅣ': 'ㅞ', 'ㅡㅣ': 'ㅢ' };
const PAIR: Record<string, string> = { ㄱㅅ: 'ㄳ', ㄴㅈ: 'ㄵ', ㄴㅎ: 'ㄶ', ㄹㄱ: 'ㄺ', ㄹㅁ: 'ㄻ', ㄹㅂ: 'ㄼ', ㄹㅅ: 'ㄽ', ㄹㅌ: 'ㄾ', ㄹㅍ: 'ㄿ', ㄹㅎ: 'ㅀ', ㅂㅅ: 'ㅄ' }, APART = Object.fromEntries(Object.entries(PAIR).map(([a, b]) => [b, a]));
const isC = (c?: string) => !!c && LEAD.includes(c), isV = (c?: string) => !!c && /[ㅏ-ㅣ]/.test(c);
/** The eight ways of the left stick, from the top, clockwise. */
export const ROSE: string[] = ['ㄱ', 'ㄴ', 'ㄷ', 'ㅂ', 'ㅅ', 'ㅈ', 'ㅇ', ' '];
/** The eight ways of the right stick. */
export const VOWELS: string[] = ['ㅗ', 'ㅣ', 'ㅏ', 'ㅡ', 'ㅜ', '', 'ㅓ', ''];

export class Letters {
  private a: string[] = []; private last = ''; private at = -1e9;
  get empty(): boolean { return !this.a.length; }
  set(text: string): void { this.a = [...text].flatMap(c => { if (!isHangul(c)) return [c]; const s = split(c); return [s.l, s.v, ...(s.t ? [...(APART[s.t] ?? s.t)] : [])]; }); this.last = ''; }
  clear(): void { this.a = []; this.last = ''; }
  back(): void { this.a.pop(); this.last = ''; }
  /** A key of the thumb pad, or a consonant of the left stick. The same consonant within a moment turns into its neighbour. */
  key(k: string, now: number): void {
    const end = this.a.at(-1) ?? '', again = this.last === k && now - this.at < 700; this.last = k; this.at = now;
    if (TURNS[k]) { const t = TURNS[k]; if (again && t.includes(end)) this.a[this.a.length - 1] = t[(t.indexOf(end) + 1) % t.length]; else this.a.push(k); return; }
    const grown = STROKE[end + k]; if (grown) this.a[this.a.length - 1] = grown; else this.a.push(k);
  }
  vowel(v: string): void { const end = this.a.at(-1) ?? '', grown = PUSH[end + v]; this.last = ''; if (grown) this.a[this.a.length - 1] = grown; else this.a.push(v); }
  /** Finish this letter now, so the same key can start another. */ settle(): void { this.last = ''; }
  get text(): string {
    const a = this.a, out: string[] = []; for (let i = 0; i < a.length;) {
      if (!isC(a[i]) || !isV(a[i + 1])) { out.push(a[i] === '‥' ? 'ㆍㆍ' : a[i]); i++; continue; }
      const s = { l: a[i], v: a[i + 1], t: '' }; i += 2;
      if (isC(a[i]) && TAIL.includes(a[i]) && !this.starts(i)) { s.t = a[i++]; if (isC(a[i]) && PAIR[s.t + a[i]] && !this.starts(i)) s.t = PAIR[s.t + a[i++]]; } out.push(join(s));
    } return out.join('');
  }
  /** This consonant opens the next syllable: a vowel, or a stroke of one, follows it. */
  private starts(i: number): boolean { const n = this.a[i + 1]; return isV(n) || n === 'ㆍ' || n === '‥'; }
}
/** Letters one by one, for finding words by their beginning: 빠 begins 빵. */
export const spell = (t: string): string => [...t].map(c => { if (!isHangul(c)) return c; const s = split(c); return s.l + s.v + (APART[s.t] ?? s.t); }).join('');
