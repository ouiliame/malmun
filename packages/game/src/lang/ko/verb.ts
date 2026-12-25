import { close, open, split, tailOf } from './hangul';

/** The shapes a stem takes before endings, decomposed.
 *  C plain (먹고) · N before ㄴ (사는) · U with 으 (먹으면, 살면) · D with 으, ㄹ dropped (먹을, 사세요) · A with 아/어 (먹어, 살아)
 *  V only stems open or in ㄹ, ㄹ dropped (갑니다, 삽니다) · T only stems closed otherwise (먹습니다) */
export interface Stem { C: string; N: string; U: string; D: string; A: string; V?: string; T?: string }
export type Slot = keyof Stem;

const REG_B = /[입잡씹뽑접좁집업꼽넓밟짧얇떫]$/, IRR_D = /^(듣|걷|묻|싣|깨닫|알아듣|못 알아듣|긷)$/, REG_S = /(씻|벗|웃|빗|솟|빼앗|뺏)$/, IRR_H = /(렇|떻|빨갛|파랗|노랗|하얗|까맣|커다랗|동그랗|뿌옇)$/, EU = /(따르|들르|치르|다다르)$/;
const cache = new Map<string, Stem>();
/** 먹다 and its family. Give the dictionary form. */
export function stem(dict: string): Stem {
  const hit = cache.get(dict); if (hit) return hit;
  const s = dict.replace(/다$/, ''), last = split(s[s.length - 1]), head = s.slice(0, -1), t = last.t, v = last.v, bare = head + close(open(s[s.length - 1]).slice(0, 2));
  const bright = (w: string): boolean => /[ㅏㅗㅑ]/.test(split(w[w.length - 1]).v), o = open;
  let r: Stem;
  const closed = (A: string, U = s + '으'): Stem => ({ C: o(s), N: o(s), U: o(U), D: o(U), A: o(A), T: o(s) });
  if (t === 'ㄹ') { const d = o(bare); r = { C: o(s), N: d, U: o(s), D: d, A: o(s + (bright(s) ? '아' : '어')), V: d }; }
  else if (t === 'ㅂ' && !REG_B.test(s)) r = closed(bare + (/^(돕|곱)$/.test(s) ? '와' : '워'), bare + '우');
  else if (t === 'ㄷ' && IRR_D.test(s)) { const x = close(o(bare) + '\u11af'); r = closed(x + (bright(s) ? '아' : '어'), x + '으'); }
  else if (t === 'ㅅ' && !REG_S.test(s)) r = closed(bare + (bright(s) ? '아' : '어'), bare + '으');
  else if (t === 'ㅎ' && IRR_H.test(s)) { const a = split(bare[bare.length - 1]); r = { ...closed(head + close(o(bare[bare.length - 1])[0] + (a.v === 'ㅑ' ? 'ᅤ' : a.v === 'ㅓ' && !/^(그렇|이렇|저렇|어떻)$/.test(s) ? 'ᅦ' : 'ᅢ'))), U: o(bare), D: o(bare) }; }
  else if (t) r = closed(s + (bright(s) ? '아' : '어'));
  else {
    let A: string; const L = o(s[s.length - 1])[0], w = (vowel: string, tail = '') => head + close(L + vowel + tail);
    if (/하$/.test(s)) A = head + '해';
    else if (/르$/.test(s) && !EU.test(s) && !/푸르$/.test(s)) A = close(o(head) + '\u11af') + (bright(head) ? '라' : '러');
    else if (/푸르$/.test(s)) A = s + '러';
    else if (v === 'ㅡ') A = w(head && bright(head) ? 'ᅡ' : 'ᅥ');
    else if (v === 'ㅗ') A = w('ᅪ'); else if (v === 'ㅜ') A = s === '푸' ? '퍼' : w('ᅯ'); else if (v === 'ㅣ') A = /^[삐피]$/.test(s) ? s + '어' : w('ᅧ'); else if (v === 'ㅚ') A = w('ᅫ');
    else if (/[ㅏㅓㅐㅔㅕㅑ]/.test(v)) A = s; else A = s + '어';
    r = { C: o(s), N: o(s), U: o(s), D: o(s), A: o(A), V: o(s) };
  }
  cache.set(dict, r); return r;
}

/** What comes between stem and last ending: respect to the subject, past, a guess or intention. */
export interface Fix { hon?: boolean; past?: boolean; gess?: boolean }
const PRE: { f: Fix; at: Slot; s: string; next: Partial<Stem> }[] = [
  { f: { hon: true }, at: 'D', s: '시', next: { C: '시', N: '시', U: '시', D: '시', V: '시', A: '셔' } },
  { f: { past: true }, at: 'A', s: '', next: { C: '\u11bb', N: '\u11bb', T: '\u11bb', U: '\u11bb으', D: '\u11bb으', A: '\u11bb어' } },
  { f: { gess: true }, at: 'C', s: '겠', next: { C: '겠', N: '겠', T: '겠', U: '겠으', D: '겠으', A: '겠어' } },
];
/** Every run of 시, 았 and 겠, as [slot of the stem it follows, text to the next ending per slot]. */
export const CHAINS: { f: Fix; at: Slot; forms: Partial<Stem> }[] = [];
for (let m = 1; m < 8; m++) {
  let at: Slot | null = null, forms: Partial<Stem> = {}; const f: Fix = {};
  PRE.forEach((p, i) => { if (!(m >> i & 1)) return; Object.assign(f, p.f); if (!at) { at = p.at; forms = { ...p.next }; } else { const before = forms[p.at]!; forms = Object.fromEntries(Object.entries(p.next).map(([k, x]) => [k, before + x])); } });
  CHAINS.push({ f, at: at!, forms: Object.fromEntries(Object.entries(forms).map(([k, x]) => [k, open(x!)])) });
}
const YO = open('요');
const HIDDEN: Record<string, Partial<Record<string, string>>> = {
  먹다: { hon: '드시다' }, 마시다: { hon: '드시다' }, 자다: { hon: '주무시다' }, 있다: { hon: '계시다' }, 말하다: { hon: '말씀하시다' }, 아프다: { hon: '편찮으시다' }, 죽다: { hon: '돌아가시다' },
};
/** An ending with the slot it follows: '요' after A. Two forms for V and T: ᆸ니다 / 습니다. */
export interface End { at: Slot; s: string; alt?: [Slot, string] }
/** conj('먹다', END.yo, { past: true }) is 먹었어요. */
export function conj(dict: string, e: End, f: Fix = {}): string {
  let d = dict;
  if (f.hon) { const h = HIDDEN[d]?.hon; if (h) { d = h; f = { ...f, hon: false }; } else if (/시다$/.test(d) && /^(드|계|주무|말씀하|돌아가|편찮으)시다$/.test(d)) f = { ...f, hon: false }; }
  const x = stem(d), sih = /(드|계|무|하|가|으)시다$/.test(d) && /^(드|계|주무|말씀하|돌아가|편찮으)시다$/.test(d);
  const put = (forms: Partial<Stem>, head: string): string => {
    if (e.at === 'A' && e.s === YO && f.hon && !f.past && !f.gess) return close(x.D + open('세요'));
    const a = forms[e.at]; if (a !== undefined) return close(head + a + open(e.s));
    if (e.alt) { const b = forms[e.alt[0]]; if (b !== undefined) return close(head + b + open(e.alt[1])); }
    throw new Error(`No form of ${dict} for ${e.s}`);
  };
  if (sih && !f.past && !f.gess && e.at === 'A' && e.s === YO) return close(open(d.replace(/시다$/, '세요')));
  if (!f.hon && !f.past && !f.gess) return put(x, '');
  const c = CHAINS.find(c => !!c.f.hon === !!f.hon && !!c.f.past === !!f.past && !!c.f.gess === !!f.gess)!;
  return put(c.forms, x[c.at]!);
}
/** 이다 after a noun. */
export function be(noun: string, how: 'yo' | 'casual' | 'formal' | 'formalq' | 'past' | 'pastcasual' | 'pastformal' | 'nde' | 'if' | 'go' | 'because' | 'adn' | 'neyo' | 'ne' | 'maybe' | 'q' | 'jyo' | 'ji'): string {
  const c = !!tailOf(noun), F: Record<string, [string, string]> = { yo: ['이에요', '예요'], casual: ['이야', '야'], formal: ['입니다', '입니다'], formalq: ['입니까', '입니까'], past: ['이었어요', '였어요'], pastcasual: ['이었어', '였어'], pastformal: ['이었습니다', '였습니다'], nde: ['인데', '인데'], if: ['이면', '면'], go: ['이고', '고'], because: ['이라서', '라서'], adn: ['인', '인'], neyo: ['이네요', '네요'], ne: ['이네', '네'], maybe: ['일 거예요', '일 거예요'], q: ['인가요', '인가요'], jyo: ['이죠', '죠'], ji: ['이지', '지'] };
  return noun + F[how][c ? 0 : 1];
}
