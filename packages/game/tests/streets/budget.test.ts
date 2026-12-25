import { expect, it } from 'vitest';
import { dist, Sim, type CityId } from '../../src/core';
import { modules } from '../../src/modules';
import { makeDress } from '../../src/world/streets/dress';
import { FAR, FINE, TREES } from '../../src/world/streets/far';
import { shape } from '../../src/world/streets/props';
it.each(['yunpo', 'clervanne'] as CityId[])('keeps the things of %s within the frame budget', city => {
  const { plan } = new Sim(city, 'one', modules), { props } = makeDress(plan), tris = new Map<string, number>(); let worst = 0, what: [string, number][] = [];
  for (const n of plan.nodes) { const by = new Map<string, number>(); for (const p of props) if (dist(p, n) < (FAR[p.kind] ?? 85)) { const rough = TREES.has(p.kind) && dist(p, n) > FINE, k = `${p.kind}${rough}`; let t = tris.get(k); if (t === undefined) tris.set(k, (t = shape(p.kind, 1, rough).i.length / 3)); by.set(p.kind, (by.get(p.kind) ?? 0) + t); } const sum = [...by.values()].reduce((a, b) => a + b, 0); if (sum > worst) { worst = sum; what = [...by].sort((a, b) => b[1] - a[1]).slice(0, 5); } }
  expect(worst, `${worst} triangles: ${JSON.stringify(what)}`).toBeLessThan(450_000);
}, 120_000);
