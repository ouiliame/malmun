import type { Lang, Token } from '../../core';
/** Words of a sentence as the pieces a hand can move: what stands between spaces, with punctuation kept on. */
export const split = (text: string): string[] => text.trim().split(/(?<!^[«“])\s+(?![?!:;»])/).filter(Boolean);
/** One more piece at the end. Particles and endings (role, or a leading hyphen) sit on the word before; so does anything after an apostrophe. */
export function glue(text: string, piece: string, lang: Lang, role = ''): string {
  const bare = piece.replace(/^[-~]/, ''); if (!text.trim()) return bare; const t = text.replace(/\s+$/, '');
  if (bare !== piece || /particle|ending|suffix|counter_after|punct/.test(role) || /^[.,…]/.test(bare) || (lang === 'ko' && /^[?!]/.test(bare)) || (lang === 'fr' && /['’-]$/.test(t))) return t + bare;
  return `${t} ${bare}`;
}
/** Tokens with the spaces and punctuation between them, exactly covering the line. */
export function cover(text: string, tokens: Token[]): (Token | string)[] {
  const out: (Token | string)[] = []; let at = 0;
  for (const t of tokens) { if (!t.lemma || !t.text) continue; const i = text.indexOf(t.text, at); if (i < 0) continue; if (i > at) out.push(text.slice(at, i)); out.push(t); at = i + t.text.length; }
  if (at < text.length) out.push(text.slice(at)); return out;
}
