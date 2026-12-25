import { describe, expect, it } from 'vitest';
import { dist, PLAYER, Sim, toLocal, toWorld, type CityId, type Module, type PlaceId } from '../../src/core';
import engine from '../../src/engine/index';
import gazetteer from '../../src/places/gazetteer/index';
import streets from '../../src/world/streets/index';
import interiors from '../../src/places/interiors/index';
import { heights, OUTER, piecesOf, SILL, WHOLE, within } from '../../src/places/interiors/cut';
import { sleepers } from '../../src/places/interiors/homes';
import { backed } from '../../src/places/interiors/make';

const modules: Module[] = [engine, gazetteer, streets, interiors];
describe.each(['yunpo', 'clervanne'] as CityId[])('rooms of %s', city => {
  const sim = new Sim(city, 'one', modules), S = sim.service('interiors'), homes = [...sim.plan.places.values()].filter(p => p.kind === 'home').filter((_, i) => i % 23 === 0), me = sim.player, B = (id: PlaceId) => sim.plan.buildings.get(sim.place(id).building!)!;
  const settle = () => { for (let i = 0; i < 7; i++) sim.step(); };
  it('gives everybody a home is let to somewhere to sleep', () => { const bad = homes.filter(p => sleepers(S.of(p.id)!.furniture) < Math.max(2, p.capacity)).map(p => `${p.id} for ${p.capacity}: ${sleepers(S.of(p.id)!.furniture)}`); expect(bad).toEqual([]); });
  it('lets you get up from every bed and seat without leaving the flat', () => {
    const bad: string[] = []; for (const p of homes.slice(0, 40)) { const it = S.of(p.id)!, b = B(p.id); for (const f of it.furniture.filter(f => f.uses.includes('sleep') || f.uses.includes('sit')).slice(0, 5)) for (const s of f.seats ?? [f.spot!]) for (let a = 0; a < 8; a += 2) {
      const q = toWorld(b, s.x, s.z); Object.assign(me.pose, { ...q, y: it.floorY, yaw: 0 }); me.place = p.id; me.doing = { act: f.uses.includes('sleep') ? 'sleep' : 'sit', since: sim.now, furniture: f.id }; settle(); sim.intent = { x: Math.sin((a * Math.PI) / 4), z: Math.cos((a * Math.PI) / 4), run: false }; for (let i = 0; i < 30; i++) sim.step(); sim.intent = { x: 0, z: 0, run: false }; if (me.place !== p.id || Math.abs(me.pose.y - it.floorY) > 0.3) { bad.push(`${p.id} ${f.kind} ${a}: ${me.place} ${(me.pose.y - it.floorY).toFixed(1)}`); break; } } } expect(bad).toEqual([]);
  });
  it('offers and allows nothing through a wall', () => {
    let tried = 0; const bad: string[] = []; for (const p of homes.slice(0, 40)) { const it = S.of(p.id)!, b = B(p.id); me.household ??= 'h:me'; sim.households.set('h:me', { id: 'h:me', home: p.id, members: [PLAYER], rent: 0, rentTo: null, money: 0, paidUntil: sim.now });
      for (const f of it.furniture) { if (!f.spot) continue; Object.assign(me.pose, { ...toWorld(b, f.spot.x, f.spot.z), y: it.floorY, yaw: 0 }); me.place = p.id; me.doing = { act: 'stand', since: sim.now }; for (const o of sim.offers()) if (o.action.do === 'use') { const g = it.furniture.find(q => q.id === (o.action as { furniture: string }).furniture); if (!g) continue; tried++; if (![g.spot, ...(g.seats ?? []), g].some(s => s && S.sees!(p.id, me.pose, { ...toWorld(b, s.x, s.z), y: 0 }))) bad.push(`${p.id} ${f.kind} > ${g.kind}`); }
        const far = it.furniture.find(g => g.uses.includes('sleep') && dist(toWorld(b, g.x, g.z), me.pose) < 2.2 && ![...(g.seats ?? []), g].some(s => S.sees!(p.id, me.pose, { ...toWorld(b, s.x, s.z), y: 0 }))); if (far) expect(sim.act(PLAYER, { do: 'use', place: p.id, furniture: far.id, use: 'sleep' }).ok, `${p.id} bed behind a wall`).toBe(false); } } expect(tried).toBeGreaterThan(50); expect(bad).toEqual([]);
  });
  it('puts what you face first', () => { const p = homes.find(p => S.of(p.id)!.furniture.some(f => f.kind === 'stove'))!, it = S.of(p.id)!, b = B(p.id), f = it.furniture.find(f => f.uses.includes('cook'))!; sim.households.get('h:me')!.home = p.id; Object.assign(me.pose, { ...toWorld(b, f.spot!.x, f.spot!.z), y: it.floorY, yaw: b.yaw + f.spot!.yaw }); me.place = p.id; me.doing = { act: 'stand', since: sim.now }; const o = sim.offers().filter(o => o.action.do === 'use')[0]; expect((o.action as { use: string }).use).toBe('cook'); });
  it('knows a stairwell from the sky above it and the metro below the town', () => { const b = [...sim.plan.buildings.values()].find(b => b.places.some(p => sim.place(p).kind === 'stairwell'))!, w = sim.place(b.places.find(p => sim.place(p).kind === 'stairwell')!), q = toWorld(b, (w.area.x0 + w.area.x1) / 2, w.area.z1 - 1); expect(S.at({ ...q, y: b.baseY + 0.1 })).toBe(w.id); expect(S.at({ ...q, y: 300 })).toBeNull(); });
  it('takes off whole walls between the eye and the person, and only those', () => {
    for (const p of [...homes.slice(0, 20), ...[...sim.plan.places.values()].filter(p => ['restaurant', 'station', 'hospital'].includes(p.kind)).slice(0, 8)]) { const it = S.of(p.id)!, { list } = piecesOf(it), b = it.box!, mine = { x: (b.x0 + b.x1) / 2, y: 0, z: (b.z0 + b.z1) / 2 };
      for (const [side, x, z] of [['s', mine.x, b.z1 + 3], ['n', mine.x, b.z0 - 3], ['e', b.x1 + 3, mine.z], ['w', b.x0 - 3, mine.z]] as const) { const cut = heights(list, { x, y: 3, z }, mine); expect(cut[OUTER[side]]).toBe(SILL); for (const o of ['n', 's', 'e', 'w'] as const) if (o !== side) expect(cut[OUTER[o]]).toBe(WHOLE); expect(cut[0]).toBe(WHOLE); expect(new Set(cut).size).toBeLessThanOrEqual(3); expect(within(it, { x, y: 3, z }, cut)).toBe(false); } }
  });
  it('never hides somebody behind a cupboard', () => { const p = homes.find(p => S.of(p.id)!.furniture.some(f => f.kind === 'fridge'))!, it = S.of(p.id)!, { list, thing } = piecesOf(it), f = it.furniture.find(f => f.kind === 'fridge')!, dx = Math.sin(f.yaw), dz = Math.cos(f.yaw), cut = heights(list, { x: f.x - dx * 1.4, y: 1.6, z: f.z - dz * 1.4 }, { x: f.x + dx, y: 0, z: f.z + dz }); expect(cut[thing(f.id)]).toBeLessThan(0.1); });
  void toLocal;
});

it.each([['yunpo', 'one'], ['clervanne', 'one'], ['clervanne', 'salvane~one']] as const)('no picture or mirror hangs where there is no wall: %s %s', (city, seed) => {
  const s = new Sim(city, seed, modules), I = s.service('interiors'); let seen = 0; for (const p of s.plan.places.values()) { const it = I.of(p.id); const box = it?.box; if (!it || !box) continue; for (const f of it.furniture) if (f.kind === 'picture' || f.kind === 'mirror') { seen++; expect(backed({ walls: it.walls, box }, f), `${p.id} ${f.kind}`).toBe(true); } } expect(seen).toBeGreaterThan(500);
}, 120000);
