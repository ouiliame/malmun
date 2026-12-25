import { describe, expect, it } from 'vitest';
import { DAY, PLAYER, Sim, type CityId, type PlaceId, type System } from '../../src/core';
import gazetteer from '../../src/places/gazetteer/index'; import society from '../../src/people/society/index'; import streets from '../../src/world/streets/index'; import work from '../../src/life/work/index';
import { qty } from '../../src/life/work/lines';

/** The whole town with its real shops, goods and families. Only the money's own midnight is run, so two years take a moment. */
for (const city of ['yunpo', 'clervanne'] as CityId[]) describe(city, () => {
  const sim = new Sim(city, 'one', [gazetteer, streets, society, work]);
  it('has every kind of work and a room a newcomer can pay for', () => {
    const o = sim.service('work').openings(); expect(new Set(o.map(x => x.job.role)).size).toBe(8); for (const x of o) expect(sim.plan.places.has(x.place)).toBe(true);
    const l = sim.service('homes').listings(); expect(l.length).toBe(8); expect(l[0].rent + l[0].deposit + l[0].fee).toBeLessThan(sim.player.money); const job = o.reduce((a, b) => (b.job.wage < a.job.wage ? b : a)).job, week = job.shifts.reduce((a, s) => a + (s ? (s[1] - s[0]) * job.wage : 0), 0); expect(l[0].rent / week).toBeLessThan(0.6); console.info(city, 'cheapest', l[0], 'week', week);
  });
  it('can count every thing it sells', () => { const bad: string[] = []; for (const p of sim.plan.places.values()) for (const t of p.sells) { const w = qty(city, t, 2, id => sim.itemTypes.get(id)); if (city === 'clervanne' && /^deux (le|la|un|une) /.test(w.text)) bad.push(w.text); if (/undefined/.test(w.text + w.en) || /ses$/.test(w.en) && !/houses|glasses|dresses/.test(w.en)) bad.push(`${w.text} ${w.en}`); } expect([...new Set(bad)]).toEqual([]); });
  it('keeps its money in proportion for two years', () => {
    const town = (sim as unknown as { systems: System[] }).systems.find(s => s.id === 'work.town')!, wealth = () => { const v = [...sim.households.values()].filter(h => h.home && h.members.length).map(h => h.money + h.members.reduce((a, m) => a + sim.person(m).money, 0)).sort((a, b) => a - b); return [0, 0.1, 0.5, 0.9, 1].map(q => v[Math.floor((v.length - 1) * q)]); };
    const seen = [wealth()], t0 = Math.ceil(sim.now / DAY) * DAY; for (let d = 0; d < 168; d++) { town.day!(t0 + d * DAY); sim.bus.flush(); if (d % 42 === 41) seen.push(wealth()); } const tills = [...sim.tills.entries()].filter(([id]) => sim.place(id as PlaceId).building).map(x => x[1]).sort((a, b) => a - b); console.info(city, JSON.stringify(seen), 'tills', tills[0], tills[tills.length >> 1], tills[tills.length - 1]);
    const last = seen[4], before = seen[3], k = city === 'yunpo' ? 1 : 0.1; expect(last[0]).toBeGreaterThanOrEqual(0); expect(last[2]).toBeGreaterThan(200000 * k); expect(last[2]).toBeLessThan(6e6 * k); expect(last[4]).toBeLessThan(6e7 * k); expect(last[2] / before[2]).toBeGreaterThan(0.75); expect(last[2] / before[2]).toBeLessThan(1.25); expect(sim.player.id).toBe(PLAYER);
  });
});
