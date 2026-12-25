import { describe, expect, it } from 'vitest';
import { dist, PLAYER, Sim, toWorld, type CityId, type Module, type Place, type PlaceId } from '../../src/core';
import engine from '../../src/engine/index';
import gazetteer from '../../src/places/gazetteer/index';
import streets from '../../src/world/streets/index';
import interiors from '../../src/places/interiors/index';
import { makeInterior } from '../../src/places/interiors/make';

const modules: Module[] = [engine, gazetteer, streets, interiors];
for (const city of ['yunpo', 'clervanne'] as CityId[]) describe(`interiors of ${city}`, () => {
  const sim = new Sim(city, 'one', modules), all = [...sim.plan.places.values()].filter(p => p.building), S = sim.service('interiors'), kinds = new Map<string, Place[]>(); for (const p of all) kinds.set(p.kind, [...(kinds.get(p.kind) ?? []), p]);
  const sample = [...kinds.values()].flatMap(l => l.filter((_, i) => i % Math.max(1, Math.floor(l.length / 60)) === 0));
  it('furnishes every kind of place, the same way every time', () => {
    const t = performance.now(), short: string[] = []; for (const p of sample) { const i = S.of(p.id)!; expect(i, p.id).toBeTruthy(); if (p.kind !== 'stairwell' && i.furniture.length < 4) short.push(`${p.id} ${p.kind} ${i.furniture.length}`); } console.log(city, sample.length, 'interiors', ((performance.now() - t) / sample.length).toFixed(2), 'ms each', [...kinds].map(([k, l]) => `${k} ${(l.slice(0, 40).reduce((a, p) => a + S.of(p.id)!.furniture.length, 0) / Math.min(40, l.length)).toFixed(0)}`).join(', ')); expect(short).toEqual([]);
    for (const p of sample.slice(0, 40)) expect(JSON.parse(JSON.stringify(makeInterior(sim.plan, p)!.interior))).toEqual(JSON.parse(JSON.stringify(S.of(p.id))));
  });
  it('gives a home everything a day needs and a shop someone to order from', () => {
    const bad: string[] = []; for (const p of sample) { const uses = new Set(S.of(p.id)!.furniture.flatMap(f => f.uses)), need = p.kind === 'home' ? ['sleep', 'cook', 'wash', 'toilet', 'table', 'store', 'sit'] : ['restaurant', 'cafe', 'bakery', 'grocer', 'convenience', 'bar', 'pharmacy', 'clothes', 'books', 'hardware', 'hairdresser', 'florist', 'agency', 'market', 'bath'].includes(p.kind) ? ['counter', 'work'] : []; for (const n of need) if (!uses.has(n)) bad.push(`${p.id} ${p.kind} ${(p.area.x1 - p.area.x0).toFixed(1)}x${(p.area.z1 - p.area.z0).toFixed(1)} no ${n}`); } expect(bad).toEqual([]);
  });
  it('lets nobody stand in a cupboard: all furniture is inside, apart, and reachable from the door', () => {
    const bad: string[] = []; for (const p of sample) { const m = makeInterior(sim.plan, p)!; if (!m.draft) continue; const { box } = m.draft; for (const f of m.interior.furniture) { if (f.x < box.x0 || f.x > box.x1 || f.z < box.z0 || f.z > box.z1) bad.push(`${p.id} ${f.kind} outside`); if (f.spot && !(f.seats ?? [f.spot]).some(s => m.draft!.path(m.draft!.entry, s))) bad.push(`${p.id} ${p.kind} ${f.kind} no way`); } } expect(bad.slice(0, 20)).toEqual([]);
  });
  it('can really be walked, from the street door to a counter and up the stairs to bed', () => {
    const g = sim.service('ground'), me = sim.player, bad: string[] = []; let tried = 0;
    const walk = (to: { x: number; z: number }) => { for (let k = 0; k < 400 && dist(me.pose, to) > 0.12; k++) { const d = dist(me.pose, to), q = g.walk(me.pose, ((to.x - me.pose.x) / d) * Math.min(d, 0.1), ((to.z - me.pose.z) / d) * Math.min(d, 0.1), 0.24, 1.7); if (dist(q, me.pose) < 0.002 && Math.abs(q.y - me.pose.y) < 0.001) break; Object.assign(me.pose, q); if (k % 12 === 0) { for (let n = 0; n < 6; n++) sim.step(); } } return dist(me.pose, to) < 0.45; };
    const place = (p: Place) => { const d = sim.plan.doors.get(p.doors[0])!, a = toWorld(d.at, 0, 0.8); Object.assign(me.pose, { ...a, y: d.at.y }); sim.doors.get(d.id)!.open = true; g.clear(d.id); for (let n = 0; n < 6; n++) sim.step(); return toWorld(d.at, 0, -0.6); };
    for (const k of ['cafe', 'restaurant', 'bakery', 'market', 'hospital', 'school', 'bath', 'station']) for (const p of (kinds.get(k) ?? []).slice(0, 2)) { tried++; const inside = place(p); if (!walk(inside)) { bad.push(`${p.id} door`); continue; } const use = ['counter', 'wash', 'table', 'sit'].find(u => S.of(p.id)!.furniture.some(f => f.uses.includes(u)))!, s = S.spot(p.id, use)!, way = S.path!(p.id, me.pose, s.pose); if (!way || !way.every(q => walk(q))) bad.push(`${p.id} ${k} ${use}`); if (S.at(me.pose) !== p.id) bad.push(`${p.id} at ${S.at(me.pose)}`); }
    const stairs = (kinds.get('stairwell') ?? []).filter(p => sim.plan.buildings.get(p.building!)!.floors >= 3).slice(0, 6);
    for (const p of stairs) { tried++; const b = sim.plan.buildings.get(p.building!)!, a = p.area, go = (x: number, z: number) => walk(toWorld(b, x, z)), l = a.x0 + 0.6, r = a.x1 - 0.6, f = S.of(p.id)!.stairs[0]; walk(place(p)); let ok = true; for (let k = 0; k < 2; k++) for (const [x, z] of [[l, f.z1 + 0.5], [l, f.z0 - 0.45], [r, f.z0 - 0.45], [r, f.z1 + 0.5]]) ok = go(x, z) && ok; if (!ok || Math.abs(me.pose.y - b.baseY - 2 * b.floorH) > 0.1) { bad.push(`${p.id} climb ${(me.pose.y - b.baseY).toFixed(2)}`); continue; }
      const d = [...sim.plan.doors.values()].find(d => d.a === p.id && Math.abs(d.at.y - me.pose.y) < 0.2)!, flat = d.b as PlaceId; sim.doors.get(d.id)!.open = true; g.clear(d.id); walk(toWorld(d.at, 0, 0.5)); if (!walk(toWorld(d.at, 0, -0.7))) { bad.push(`${flat} flat door`); continue; } const s = S.spot(flat, 'cook')!, way = S.path!(flat, me.pose, s.pose); if (!way || !way.every(q => walk(q))) bad.push(`${flat} kitchen`); if (S.at(me.pose) !== flat) bad.push(`${flat} at ${S.at(me.pose)}`); }
    expect(tried).toBeGreaterThan(12); expect(bad).toEqual([]);
  });
  it('offers what is within reach, and using it puts you there', () => {
    const p = kinds.get('cafe')![0], s = S.spot(p.id, 'sit', PLAYER)!, me = sim.player; Object.assign(me.pose, s.pose); me.place = p.id; const o = sim.offers().find(o => o.action.do === 'use' && o.action.use === 'sit')!; expect(o.label.text.length).toBeGreaterThan(2); expect(sim.act(PLAYER, o.action).ok).toBe(true); expect(me.doing.act).toBe('sit'); const free = S.spot(p.id, 'sit', 'p:0')!; expect(dist(free.pose, me.pose)).toBeGreaterThan(0.3); me.doing = { act: 'stand', since: sim.now };
  });
});
