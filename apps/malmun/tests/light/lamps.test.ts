import { expect, it } from 'vitest';
import { Sim } from '../../src/core';
import { bake, brightness, lampsOf, sheltered, shinesOf, standing } from '../../src/look/lamps';
import { makeDress } from '../../src/world/streets/dress';
import { modules } from '../../src/modules';
for (const city of ['yunpo', 'clervanne'] as const) it(`lights the streets of ${city} and keeps the rain out of its houses`, () => {
  const { plan } = new Sim(city, 'one', modules), lamps = lampsOf(makeDress(plan).props), shines = shinesOf(plan), t = performance.now(), f = bake(plan, lamps, shines); console.info(city, lamps.length, 'lamps', shines.length, 'fronts, baked in', Math.round(performance.now() - t), 'ms'); expect(lamps.length).toBeGreaterThan(200); 
  const at = standing(plan); let bright = 0; for (const l of lamps) if (brightness(f, l.x, l.z) > 0.25) bright++; expect(bright / lamps.length).toBeGreaterThan(0.95);
  for (const b of [...plan.buildings.values()].filter((_, i) => i % 9 === 0)) { expect(sheltered(f, b.x, b.baseY + 1.5, b.z)).toBe(true); expect(sheltered(f, b.x, b.baseY + b.floors * b.floorH + 0.3, b.z)).toBe(false); }
  // Every open-air point of the plan, on the ground: none of them is a room. Checked on a 1.5 m grid, banks and quays included.
  const B = plan.brief.bounds; let open = 0; const dry: string[] = []; for (let x = B.x0 + 1; x < B.x1 - 1; x += 1.5) for (let z = B.z0 + 1; z < B.z1 - 1; z += 1.5) { if (at(x, z, 0.6)) continue; open++; if (sheltered(f, x, plan.heightAt(x, z) + 0.02, z)) dry.push(`${x},${z}`); } expect(open).toBeGreaterThan(100000); expect(dry.length, dry.slice(0, 6).join(' ')).toBeLessThan(open * 0.0002);
}, 240000);
