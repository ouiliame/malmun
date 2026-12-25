import { FR, KO, live, low, mean, start, type Habit } from './lives';
import { arrival } from './lives'; import { HOUR } from '../../src/core';
import { it } from 'vitest';
const S = (f: string[]): Habit => ({ meals: [8, 12.5, 18.5], food: f, bed: 23, work: [9, 18], talks: 0.3, wash: true, coat: true, outdoors: [18, 19], medicine: true });
const row = (n: string, l: ReturnType<typeof start>) => console.log(n.padEnd(16), ['fed', 'rested', 'health', 'mood', 'warmth'].map(k => `${k} ${mean(l, k as 'fed').toFixed(2)}`).join('  '), 'low h', low(l, 'health').toFixed(2), 'ill days', l.days.filter(d => d.ill).length, l.ills.map(x => x.slice(5)).join(','), 'faints', l.faints.map(f => ((f - arrival) / HOUR).toFixed(0)).join(' '));
it('p', () => {
  for (const s of ['a', 'b']) { row('sensible ko', live(start('yunpo', s), 84, S(KO))); row('sensible fr', live(start('clervanne', s), 84, S(FR))); }
  row('one meal', live(start('yunpo', 'a'), 28, { ...S(KO), meals: [12.5] })); row('two meals', live(start('yunpo', 'a'), 28, { ...S(KO), meals: [9, 18.5] }));
  row('docks 5h sleep', live(start('yunpo', 'a'), 28, { ...S(KO), work: [4, 15], days: [0, 1, 2, 3, 4, 5], job: 'job.dock_worker', bed: 22.5, snooze: 5 }));
  row('no food', live(start('yunpo', 'a'), 4, { ...S(KO), meals: [], work: undefined })); row('no sleep', live(start('yunpo', 'a'), 4, { ...S(KO), bed: -1, work: undefined }));
  row('streets', live(start('yunpo', 'a'), 14, { ...S(KO), meals: [12], work: undefined, coat: false, bed: -1, outdoors: [0, 24] }));
  row('drinker', live(start('yunpo', 'a'), 28, { ...S(KO), drinks: 2 })); row('alone', live(start('clervanne', 'a'), 28, { ...S(FR), talks: 0 }));
});
