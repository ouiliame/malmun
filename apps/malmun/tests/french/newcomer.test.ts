import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import type { Meaning, Utterance } from '../../src/core';
import { isFrench } from '../../src/lang/fr/lexicon';
import { fr, hear, line, people, read, speak } from './kit';

/** place|what you said before >> ~what they said >> what you say now => its meaning => its English. */
export function after(place: string, talk: string): Meaning {
  const parts = talk.split('>>').map(s => s.trim()), last = parts.pop()!, before: Utterance[] = [];
  for (const p of parts) { const them = p.startsWith('~'), c = hear(place, before); before.push(line(them ? 'p:1' : 'p:player', fr.parse(p.replace('~', ''), them ? { ...c, speaker: c.listener!, listener: c.speaker } : c), p)); } return fr.parse(last, hear(place, before));
}
export const gloss = (m: Meaning): string => (m.acts.length ? fr.say(m, speak({ speaker: people.get('p:player')!, listener: people.get('p:1')! })).en : '');
describe('what somebody new in town says', () => {
  const rows = readFileSync(new URL('./newcomer.txt', import.meta.url), 'utf8').split('\n').filter(Boolean).map(l => l.split(' => '));
  test('there are more than 250 of them', () => expect(rows.length).toBeGreaterThan(250));
  for (const [said, means, en] of rows) test(said, () => { const i = said.indexOf('|'), m = after(said.slice(0, i), said.slice(i + 1)); expect(read(m)).toBe(means); expect(gloss(m)).toBe(en); });
});
test('correct French is never corrected', () => {
  for (const w of 'palier virement stage terrine radin brocante marre hâte voix loup garantie emménager attention désirez viennes dommage trottoir chaussée quincaillerie dépanneur canicule rentrée brouillon éteindre chuchoter maladroit frileux pénible cerf-volant'.split(' ')) { const f = w.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); if (!/-/.test(w)) expect(isFrench(f), w).toBe(true); const m = fr.parse(`Je voudrais parler de ${w}`, hear()); expect(m.slips.filter(s => s.kind === 'spelling'), w).toEqual([]); }
  // Real slips still get their word back.
  for (const [got, better] of [['boulangrie', 'boulangerie'], ['croisant', 'croissant'], ['apartement', 'appartement'], ['pharmcie', 'pharmacie']]) expect(fr.parse(`Je cherche un ${got}`, hear()).slips.map(s => s.better), got).toContain(better);
});
