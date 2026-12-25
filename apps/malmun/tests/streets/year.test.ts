import { expect, it } from 'vitest';
import { at } from '../../src/core';
import { fruiting, leafOf, yearPart } from '../../src/world/streets/year';
it('keeps every tree on its own calendar', () => {
  const day = (m: number, wd = 0) => yearPart(at(1, m, wd, 12)); expect(day(3)).toBeGreaterThan(3); expect(day(3)).toBeLessThan(3.2);
  for (const k of ['ginkgo', 'plane', 'persimmon', 'vine', 'poplar', 'lime'] as const) { expect(leafOf(k, day(3)).leaf, `${k} in March`).toBe(0); expect(leafOf(k, day(1)).leaf).toBe(0); expect(leafOf(k, day(7)).leaf).toBe(1); expect(leafOf(k, day(12, 5)).leaf).toBe(0); }
  expect(leafOf('ginkgo', day(5, 6)).leaf).toBe(1); expect(leafOf('ginkgo', day(10, 6)).k).toBeGreaterThan(1.4); expect(leafOf('persimmon', day(4, 2)).leaf).toBe(0); expect(leafOf('cherry', day(4, 2)).bloom).toBe(true); expect(fruiting(day(3))).toBe(false); expect(fruiting(day(11))).toBe(true); expect(leafOf('persimmon', 12).leaf).toBe(0); expect(fruiting(12)).toBe(true); expect(leafOf('pine', day(1)).leaf).toBe(1);
});
