import { describe, expect, it } from 'vitest';
import { makeSharp } from '../../src/kid/look/sharp';
/** A machine whose frame takes `fixed` milliseconds and `dots` more at full resolution. */
const run = (fixed: number, dots: number, frames = 4000) => { const s = makeSharp(), seen: number[] = []; for (let i = 0; i < frames; i++) { const c = s.frame(Math.max(16.7, fixed + dots * s.share ** 2) / 1000); if (c !== null) seen.push(c); } return { s, seen }; };
describe('a slow machine', () => {
  it('that keeps up is left alone', () => { expect(run(4, 9).seen).toEqual([]); });
  it('draws fewer dots until it keeps up, and no fewer', () => { const { s } = run(4, 28); expect(s.share).toBeLessThan(0.85); expect(s.share).toBeGreaterThan(0.6); expect(4 + 28 * s.share ** 2).toBeLessThan(19); });
  it('gets its dots back when they were not the reason', () => { const { s, seen } = run(34, 0.1); expect(s.share).toBe(1); expect(seen.length).toBeLessThan(6); });
  it('never goes below what can still be read, and one long pause means nothing', () => { expect(run(10, 200).s.share).toBeGreaterThanOrEqual(0.55); const s = makeSharp(); for (let i = 0; i < 900; i++) expect(s.frame(i % 90 ? 0.0167 : 0.2)).toBeNull(); });
});
