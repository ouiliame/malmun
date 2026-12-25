import { describe, expect, it } from 'vitest';
import { exposure, place, SKIN, type Free, type Want } from '../../src/kid/look/lens';
import { drawnChild } from '../../src/kid/look/people';
import type { Figure } from '../../src/people/bodies/figure';

const want = (o: Partial<Want> = {}): Want => ({ at: { x: 0, y: 0, z: 0 }, eye: 0.95, yaw: 0, pitch: 0, back: 2.6, side: 0.3, fov: 62, ...o }), open: Free = (_f, _d, m) => m;
/** An empty room: how far to the wall. */
const room = (x0: number, z0: number, x1: number, z1: number, h = 2.4): Free => (f, d, m) => { let t = m; for (const [p, q, a, b] of [[f.x, d.x, x0, x1], [f.y, d.y, 0, h], [f.z, d.z, z0, z1]]) { if (q > 1e-9) t = Math.min(t, (b - p) / q); if (q < -1e-9) t = Math.min(t, (a - p) / q); } return Math.max(0, t); };

describe('the lens of a five-year-old', () => {
  it('hangs at the height of a child, so a grown-up stands above it', () => { const p = place(want(), open, null, 0.016); expect(p.eye.y).toBeGreaterThan(0.7); expect(p.eye.y).toBeLessThan(1.15); expect(p.aim.y).toBeGreaterThan(p.eye.y); });
  it('stays inside the room whatever way it is turned', () => { const f = room(-1.1, -0.9, 1.4, 1.2); for (let i = 0; i < 48; i++) for (const pitch of [-0.4, 0, 0.5, 1.1]) for (const [x, z] of [[0, 0], [-0.85, -0.7], [1.15, 1]]) { const p = place(want({ at: { x, y: 0, z }, yaw: (i / 48) * 6.283, pitch }), f, null, 0.016).eye; expect(p.x).toBeGreaterThan(-1.1); expect(p.x).toBeLessThan(1.4); expect(p.z).toBeGreaterThan(-0.9); expect(p.z).toBeLessThan(1.2); expect(p.y).toBeGreaterThan(0); expect(p.y).toBeLessThan(2.4); } });
  it('jumps in at once when something comes between, and drifts back slowly', () => { const near = place(want(), room(-3, -3, 3, 1), 2.6, 0.016); expect(near.reach).toBeLessThanOrEqual(1 - SKIN + 0.01); const back = place(want(), open, 0.8, 0.016); expect(back.reach).toBeGreaterThan(0.8); expect(back.reach).toBeLessThan(1); });
  it('hangs on either side', () => { const a = place(want({ side: 0.3 }), open, null, 0.016).eye, b = place(want({ side: -0.3 }), open, null, 0.016).eye; expect(a.x).toBeCloseTo(-b.x, 5); expect(Math.abs(a.x)).toBeCloseTo(0.3, 5); });
  it('lifts the look to a tall face near by, and leaves a low one alone', () => { const tilt = (y: number) => { const p = place(want({ face: { x: 0, y, z: -0.9 }, care: 1, back: 1 }), open, null, 0.016); return p.aim.y - p.eye.y; }, rest = (() => { const p = place(want({ back: 1 }), open, null, 0.016); return p.aim.y - p.eye.y; })(); expect(tilt(1.9)).toBeGreaterThan(rest + 0.05); expect(tilt(0.9)).toBeCloseTo(rest, 5); });
});
describe('how it is drawn', () => {
  it('gives a child a bigger head without making it taller', () => { const g = { age: 5, f: false, tall: 1.09, head: 0.94, leg: 0.52, torso: 0.6, arm: 0.6, limb: 0.7, neck: 0.6, belly: 0, face: { eyeSize: 1, eyeGap: 1, eyeY: 0, nose: 0.8, mouthY: 0, lip: 0.15 } } as unknown as Figure, tall = (q: Figure) => q.leg * 0.87 + q.torso * 0.565 + q.head * 0.265, d = drawnChild(g); expect(d.head).toBeGreaterThan(g.head * 1.2); expect(tall(d) / tall(g)).toBeGreaterThan(0.93); expect(tall(d) / tall(g)).toBeLessThan(1.07); const grown = drawnChild({ ...g, age: 30 }); expect(grown.head).toBeCloseTo(g.head, 6); });
  it('keeps the night dark out of doors, the shaded morning street bright, and the evening room as warm as noon', () => { expect(exposure(1, 0, 0, 0)).toBeLessThan(exposure(0, 0, 0, 1)); expect(exposure(0, 0, 0, 0)).toBeGreaterThan(exposure(0, 0, 0, 1) + 0.2); expect(exposure(1, 1, 1)).toBeGreaterThan(exposure(0, 1, 0.5)); });
});
