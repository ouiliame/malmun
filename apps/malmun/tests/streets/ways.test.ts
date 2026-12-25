import { describe, expect, it } from 'vitest';
import { dist, Sim, toWorld, type CityId } from '../../src/core';
import { modules } from '../../src/modules';
import { houseAt, throughHouse } from '../../src/world/streets/route';

describe.each([['yunpo', 'one'], ['clervanne', 'one'], ['clervanne', 'salvane~one'], ['yunpo', 'two']] as [CityId, string][])('finding the way in %s, %s', (city, seed) => {
  const sim = new Sim(city, seed, modules), { plan } = sim, route = sim.service('streets').route, me = sim.player.pose;
  /** Parts of a route in the open air that would lead through somebody's house. */
  const walls = (id: `pl:${string}`) => { const r = route(plan, me, id, 'foot')!, end = plan.places.get(id)!.building!, bad: string[] = []; for (let i = 1; i < r.points.length; i++) { const [p, q] = [r.points[i - 1], r.points[i]]; if (houseAt(plan, q.x, q.z)?.id === end && r.doors.length && dist(q, plan.doors.get(r.doors[0])!.at) > 0.05) continue; if (throughHouse(plan, p, { x: q.x + (p.x - q.x) * 0.02, z: q.z + (p.z - q.z) * 0.02 })) bad.push(`${id} ${Math.round(p.x)},${Math.round(p.z)} > ${Math.round(q.x)},${Math.round(q.z)}`); } return bad; };
  it('leads to every landmark over open ground, and the door faces it', () => {
    for (const l of plan.brief.landmarks) {
      expect(walls(`pl:${l.id}.0`), l.id).toEqual([]); const b = plan.buildings.get(`b:${l.id}`)!, wide = Math.min(l.w * 0.3, 6); for (const k of [3, 6]) for (const u of [-0.5, 0, 0.5]) { const p = toWorld(b, u * wide, b.d / 2 + k); expect(houseAt(plan, p.x, p.z), `${l.id}: a house ${k} m before the door`).toBeNull(); }
    }
  });
  it('never sends anybody through a house', () => { const l = [...plan.places.values()].filter(p => p.building && p.kind !== 'stairwell').filter((_, i) => i % 11 === 0); expect(l.flatMap(p => walls(p.id))).toEqual([]); });
  it('has as many tables as a town of a thousand can fill, in every quarter', () => {
    const eat = [...plan.places.values()].filter(p => ['restaurant', 'cafe', 'bar'].includes(p.kind)); expect(eat.length).toBeGreaterThan(24); expect(eat.length).toBeLessThan(48);
    for (const k of ['restaurant', 'cafe', 'grocer', 'bakery', 'pharmacy', 'convenience', 'hairdresser', 'agency']) if (city === 'yunpo' || k !== 'convenience') expect([...plan.places.values()].some(p => p.kind === k), k).toBe(true);
    const jobs = [...sim.people.values()].filter(p => p.job).length; console.log(plan.brief.name.text, seed, eat.length, 'to eat at', jobs, 'jobs', [...plan.places.values()].filter(p => p.sells.length && p.building).length, 'shops', new Set(eat.map(p => p.quarter)).size, 'quarters with tables'); expect(jobs).toBeGreaterThan(420);
  });
});
