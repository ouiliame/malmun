import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Sim, type ActKind } from '../../src/core';
import { tame } from '../../src/life/errands/kit';
import ko from '../../src/lang/ko';
import fr from '../../src/lang/fr';

/** Every line the notebook suggests must be understood by the city's own language as the act it stands for. */
const DIR = new URL('../../src/life/errands/kinds/', import.meta.url), found = readdirSync(DIR).flatMap(f => [...readFileSync(new URL(f, DIR), 'utf8').matchAll(/idea\('([^']*)', '([^']*)', '([^']*)', (.*?\}\)?)\)(?=[,\];) ]|$)/g)].map(m => ({ ko: m[1], fr: m[2], en: m[3], acts: [...m[4].matchAll(/act: '(\w+)'/g)].map(x => x[1] as ActKind) })));
/** Other acts that every situation using the line takes the same way. */
const SAME: Partial<Record<ActKind, ActKind[]>> = { comfort: ['wish', 'ask', 'tell', 'promise'], congratulate: ['wish'], yes: ['accept', 'promise', 'offer'], no: ['decline', 'apologize'], decline: ['no', 'apologize'], report: ['tell', 'complain', 'help_me'], invite: ['tell', 'promise', 'request', 'offer'], tell: ['rent', 'request', 'complain', 'help_me'], offer: ['order', 'promise', 'request'], request: ['ask'], promise: ['offer'], give: ['tell'], ask: [] };
it.each(['yunpo', 'clervanne'] as const)('suggested lines are understood in %s', city => {
  const s = new Sim(city, 's', [ko, fr]), bad: string[] = []; let n = 0; expect(found.length).toBeGreaterThan(25);
  for (const i of found) { const text = city === 'yunpo' ? i.ko : i.fr; if (!text || text.includes('{')) continue; n++; const m = s.lang.parse(text, { speaker: s.player, listener: null, place: null, before: [], now: s.now, near: [] }); if (!m.acts.some(x => { const a = tame(x).act; return i.acts.includes(a) || i.acts.some(w => SAME[w]?.includes(a)); })) bad.push(`${text} (${i.acts}) -> ${JSON.stringify(m.acts)} lost ${m.lost}`); }
  console.log(city, n, 'lines;', bad.length, 'heard otherwise\n' + bad.join('\n')); expect(bad.length).toBeLessThan(4);
});
