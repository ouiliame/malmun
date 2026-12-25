import type { Act, Manner, Meaning } from './contracts/meaning';
/** Shorthand for a clear thing to say: meaning({ act: 'thank' }), meaning([a, b], { level: 'casual' }). */
export const meaning = (acts: Act | Act[], manner: Partial<Manner> = {}): Meaning => ({ acts: Array.isArray(acts) ? acts : [acts], manner: { level: 'polite', courtesy: 0.3, warmth: 0.2, ...manner }, clarity: 1, slips: [], lost: [] });
/** Rough English of a meaning, for stubs, logs and tests. */
export const plain = (m: Meaning): string => m.acts.map(a => a.act.replace(/_/g, ' ')).join(', ') || '(not understood)';

/** 'a block of tofu, firm' as part of another sentence: 'block of tofu'. */
export const bare = (en: string): string => en.split(/[;,(]/)[0].replace(/^(an?|the) /, '').trim();
/** Concepts a language was asked for and has no word for. A line that hits one is said without that part, never with a hole in it. */
export const gaps = { count: 0, seen: new Map<string, number>(), miss(c: string): void { this.count++; this.seen.set(c, (this.seen.get(c) ?? 0) + 1); } };
/** Says a meaning, leaving out the acts the language has no words for. */
export function whole(m: Meaning, render: (m: Meaning) => { text: string; en: string }, vague: { text: string; en: string }, always = false): { text: string; en: string } {
  if (m.aloud) return m.aloud; const n = gaps.count, all = render(m); if (always || gaps.count === n || !m.acts.length) return all;
  const good = m.acts.filter(a => { const k = gaps.count; render({ ...m, acts: [a] }); return gaps.count === k; }); return good.length ? render({ ...m, acts: good }) : vague;
}
