import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import type { Meaning, Utterance } from '../../src/core';
import { english } from '../../src/lang/ko/english';
import { parse } from '../../src/lang/ko/parse';
import type { Book } from '../../src/lang/ko/speak';
import { brief, context, world } from './brief';

const book = { player: 'p:player', person: () => null, place: () => null, item: () => null, word: () => null } as unknown as Book;
/** place|what you said before >> ~what they said >> what you say now => its meaning => its English. A ! before the place: said to a child of six. */
export function after(place: string, talk: string): Meaning {
  const young = place.startsWith('!'), c = context((place.replace('!', '') || null) as never), parts = talk.split('>>').map(s => s.trim()), last = parts.pop()!; if (young) c.listener!.born = c.now - 6 * 84 * 86400;
  parts.forEach((p, i) => { const them = p.startsWith('~'), m = parse(p.replace('~', ''), them ? { ...c, speaker: c.listener!, listener: c.speaker } : c, world); c.before.push({ id: i + 1, at: c.now, lang: 'ko', by: them ? 'p:other' : 'p:player', to: [], place: null, text: p, meaning: m, tokens: [], en: '' } as Utterance); });
  return parse(last, c, world);
}
describe('what somebody new in town says', () => {
  const rows = readFileSync(new URL('./newcomer.txt', import.meta.url), 'utf8').split('\n').filter(Boolean).map(l => l.split(' => '));
  test('there are more than 250 of them', () => expect(rows.length).toBeGreaterThan(250));
  for (const [said, means, en] of rows) test(said, () => { const [place, talk] = [said.slice(0, said.indexOf('|')), said.slice(said.indexOf('|') + 1)], m = after(place, talk); expect(brief(m)).toBe(means); expect(english(m, 'p:player', book)).toBe(en); });
});
