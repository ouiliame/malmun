import { expect, it } from 'vitest';
import { stale, type Stand } from '../../src/look/shade';
const a: Stand = { x: 0, z: 0, sx: 0.6, sy: 0.8, sz: 0, key: 'null/40', at: 10 }, turned = (deg: number): Stand => { const r = Math.atan2(0.8, 0.6) + (deg * Math.PI) / 180; return { ...a, sx: Math.cos(r), sy: Math.sin(r) }; };
it('draws the still shadows again only when they would differ', () => { expect(stale(null, a)).toBe(true); expect(stale(a, { ...a, at: 10.5 })).toBe(false); expect(stale(a, { ...a, x: 1.5 })).toBe(false); expect(stale(a, { ...a, x: 2.5 })).toBe(true); expect(stale(a, turned(0.1))).toBe(false); expect(stale(a, turned(0.3))).toBe(true); expect(stale(a, { ...a, key: 'pl:3/40' })).toBe(true); expect(stale(a, { ...a, at: 12 })).toBe(true); });
