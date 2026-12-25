import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Sim, type HearContext, type Meaning, type Utterance } from '../../src/core';
import { modules } from '../../src/modules';
import { fr, hear, line, read } from './kit';

/** The same sentences in the two French towns as shipped, with all their residents, streets and goods in the word list. Only sentences that name somebody may come out differently. */
it.each(['one', 'salvane~one'])('French means in the whole town what it means in the test square: %s', seed => {
  const town = new Sim('clervanne', seed, modules).service('fr'), odd: string[] = [];
  const run = (row: string, parse: (t: string, c: HearContext) => Meaning) => { const at = row.indexOf('|'), place = row.slice(0, at), parts = row.slice(at + 1).split('>>').map(s => s.trim()), last = parts.pop()!, before: Utterance[] = []; for (const p of parts) { const them = p.startsWith('~'), c = hear(place, before); before.push(line(them ? 'p:1' : 'p:player', parse(p.replace('~', ''), them ? { ...c, speaker: c.listener!, listener: c.speaker } : c), p)); } return read(parse(last, hear(place, before))); };
  for (const f of ['newcomer.txt', 'reading.txt']) for (const l of readFileSync(new URL(`./${f}`, import.meta.url), 'utf8').split('\n').filter(Boolean)) { const said = l.split(' => ')[0]; if (/Karim|Hélène|Hugo|Anna/.test(said)) continue; const a = run(said, (t, c) => fr.parse(t, c)), b = run(said, (t, c) => town.parse(t, c)); if (a !== b) odd.push(said); }
  expect(odd).toEqual(['cafe|un steak-frites et un verre de rouge', '|une boule de glace à la fraise et une au chocolat']); // both sold by the glass and the scoop there
});
