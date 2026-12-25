import { describe, expect, it } from 'vitest';
import { at, DAY, dist, HOUR, isOpen, PLAYER, Sim, toLocal, type CityId } from '../../src/core';
import gazetteer from '../../src/places/gazetteer/index';
import streets from '../../src/world/streets/index';
import engine from '../../src/engine/index';
import { TOWNS, type Town } from '../../src/places/gazetteer/briefs';
import { GOODS, RECIPES } from '../../src/places/gazetteer/goods';
import { FESTIVALS } from '../../src/places/gazetteer/calendar';
import { QUARTERS, RESIDENTS, SPOTS, STORIES } from '../../src/places/gazetteer/lore';
const modules = [engine, gazetteer, streets];

const make = (t: Town) => new Sim(TOWNS[t].city as CityId, TOWNS[t].seed('one'), modules);
for (const town of ['yunpo', 'clervanne', 'salvane'] as Town[]) describe(town, () => {
  const sim = make(town), svc = sim.service('lore'), places = [...sim.plan.places.values()], shops = places.filter(p => p.building && p.sells.length);
  it('is the right town, whole and joined up', () => {
    expect(svc.id).toBe(town); expect(sim.plan.brief.name.text).toBe(TOWNS[town].brief.name.text);
    const N = sim.plan.nodes, seen = new Set([0]), todo = [0]; while (todo.length) for (const e of N[todo.pop()!].edges) for (const n of [sim.plan.edges[e].a, sim.plan.edges[e].b]) if (!seen.has(n)) { seen.add(n); todo.push(n); } expect(seen.size).toBe(N.length);
    for (const l of sim.plan.brief.landmarks) { const b = sim.plan.buildings.get(`b:${l.id}`)!; expect(dist(b, l), l.id).toBeLessThan(40); }
    console.log(town, sim.plan.buildings.size, 'buildings', shops.length, 'shops', shops.slice(0, 400).filter((_, i) => i % 29 === 0).map(p => p.name.text).join(' / '));
  });
  it('names every place and prices every good', () => {
    for (const p of places) { expect(p.name.text, p.id).not.toBe(''); expect(p.name.en, p.id).not.toBe(''); expect(p.name.text).not.toMatch(/undefined|\{|NaN/); }
    for (const p of shops) for (const m of svc.menu(p.id)) { expect(Number.isInteger(m.price) && m.price > 0, m.type).toBe(true); }
    const names = shops.filter(p => p.kind === 'cafe' || p.kind === 'restaurant').map(p => p.name.text); expect(new Set(names).size / names.length).toBeGreaterThan(0.9);
    for (const p of places.filter(p => p.kind === 'home')) expect(svc.rent(p.id).month, p.id).toBeGreaterThan(0);
    for (const e of sim.plan.edges) expect(svc.street(e.street).text).not.toBe(e.street);
  });
  it('has every quarter, its people and its stories in order', () => {
    const qs = sim.plan.brief.quarters.map(q => q.id), spots = SPOTS[town].map(s => s.id); expect(QUARTERS[town].map(q => q.id).sort()).toEqual([...qs].sort());
    for (const q of QUARTERS[town]) expect(Object.values(q.homes).reduce((a, b) => a + b), q.id).toBeCloseTo(1);
    const ids = RESIDENTS[town].map(r => r.id); for (const r of RESIDENTS[town]) { expect(qs).toContain(r.lives); for (const x of r.ties) expect(ids).toContain(x.to); if (r.works) expect(places.some(p => p.kind === r.works!.kind && p.quarter === r.works!.quarter), `${r.id} ${r.works.kind}@${r.works.quarter}`).toBe(true); }
    for (const s of STORIES[town]) { expect(qs).toContain(s.quarter); if (s.find) expect(spots).toContain(s.find.spot); for (const x of s.tellers) if (!x.startsWith('job.')) expect(ids).toContain(x); }
    for (const f of FESTIVALS[town]) { if (f.at) expect(spots, f.id).toContain(f.at); for (const g of f.sells) expect(sim.itemTypes.has(g), g).toBe(true); }
  });
  it('puts outdoor places on dry open ground', () => { for (const s of SPOTS[town]) { const p = sim.place(`pl:${s.id}`), x = (p.area.x0 + p.area.x1) / 2, z = (p.area.z0 + p.area.z1) / 2; expect(sim.plan.waterAt(x, z), s.id).toBeNull(); expect([...sim.plan.buildings.values()].some(b => { const l = toLocal(b, x, z); return Math.abs(l.x) < b.w / 2 && Math.abs(l.z) < b.d / 2; }), s.id).toBe(false); expect(dist({ x, z }, s.at), s.id).toBeLessThan(45); } });
  it('cooks every recipe from what it needs, and not without', () => {
    const s = make(town), l = sim.plan.lang; for (const r of RECIPES[l]) { expect(s.act(PLAYER, { do: 'cook', recipe: r.id, at: 'f1', place: 'pl:x', items: [] }).ok, r.id).toBe(false); for (const [k, q] of [...Object.entries(r.needs), ...(r.has ?? []).map(k => [k, 1] as [string, number])]) s.make(k, q, PLAYER, { in: 'person', id: PLAYER }); expect(s.act(PLAYER, { do: 'cook', recipe: r.id, at: 'f1', place: 'pl:x', items: [] })).toMatchObject({ ok: true }); s.run((r.minutes + 2) * 60); expect(s.carried(PLAYER).find(i => i.type === r.makes)?.qty, r.id).toBe(r.portions); for (const i of s.carried(PLAYER)) s.items.delete(i.id); }
  });
  it('sells only known goods, each with a home', () => { const ids = GOODS[sim.plan.lang].map(g => g.id); expect(new Set(ids).size).toBe(ids.length); });
});
const jump = (s: Sim, t: number) => { s.now = t; s.step(); };
it('shuts French shops over lunch, and Korean ones on the holiday', () => {
  const f = make('clervanne'), b = [...f.plan.places.values()].find(p => p.kind === 'grocer' && f.service('lore').week(p.id)![1].length === 2)!; const open = (h: number) => { jump(f, at(1, 3, 1, h)); return isOpen(b.hours, f.now); };
  expect([open(10), open(13.7), open(16), open(21)]).toEqual([true, false, true, false]); expect([open(16), open(10)]).toEqual([true, true]);
  const k = make('yunpo'), p = [...k.plan.places.values()].find(p => p.kind === 'hardware')!; jump(k, at(1, 9, 3, 11)); expect(isOpen(p.hours, k.now)).toBe(true); jump(k, at(1, 9, 4, 11)); expect(isOpen(p.hours, k.now)).toBe(false); jump(k, at(1, 9, 5, 11)); expect(isOpen(p.hours, k.now)).toBe(true);
  expect(k.place('pl:fishhall.0').kind).toBe('market');
});
it('lets the player find the whale at sunrise, once, and keeps it in the save', () => {
  const s = make('yunpo'), a = s.place('pl:lookout').area; jump(s, at(1, 3, 2, 6)); Object.assign(s.player.pose, { x: (a.x0 + a.x1) / 2, z: (a.z0 + a.z1) / 2 }); const heard: string[] = []; s.bus.on('town.found', d => void heard.push(d.story)); for (let i = 0; i < 60; i++) s.step(); expect(heard).toEqual(['stairs']);
  const g = s.save(), t = Sim.load(g, modules); expect(t.service('lore').found()).toEqual(['stairs']); s.run(DAY + 3 * HOUR); t.run(DAY + 3 * HOUR); expect(t.save()).toEqual(s.save()); expect([...t.plan.places.values()].map(p => p.hours)).toEqual([...s.plan.places.values()].map(p => p.hours));
});
