import { expect, it } from 'vitest';
import { beside, choose, lens, pastBoxes, type Sight, type Talkers } from '../../src/look/shot';
const face = { x: 0, y: 1.5, z: 0 }, me = { x: 0, y: 1.6, z: 1.6 }, clear: Sight = (_a, _d, m) => m, two = (o: Partial<Talkers> = {}): Talkers => ({ face, me, gaze: 0, heads: [], ...o });
const wall = (sign: number): Sight => (a, d, m) => { const t = (sign * 0.25 - a.x) / (d.x || 1e-9); return t > 0 ? Math.min(m, t) : m; };

it('stands in front of the face, off to one side, near enough to read it', () => { const s = choose(two(), clear)!; expect(s.eye.z).toBeGreaterThan(0.5); expect(Math.abs(s.round)).toBeGreaterThan(0.2); expect(Math.abs(s.round)).toBeLessThan(0.9); expect(s.far).toBeLessThan(1.4); });
it('takes the other shoulder when a wall is in the way', () => { expect(choose(two(), wall(1))!.eye.x).toBeLessThan(0.25); expect(choose(two(), wall(-1))!.eye.x).toBeGreaterThan(-0.25); });
it('never looks through a parked car', () => {
  const car = [{ x: 1.6, y: 0, z: 0.9, yaw: 0, w: 1.8, h: 1.7, l: 4.4 }], sight: Sight = (a, d, m) => pastBoxes(car, a, d, m), s = choose(two({ me: { x: 1.2, y: 1.6, z: 1.6 } }), sight)!; expect(s).not.toBeNull(); const l = Math.hypot(face.x - s.eye.x, face.y - s.eye.y, face.z - s.eye.z); expect(pastBoxes(car, s.eye, { x: (face.x - s.eye.x) / l, y: (face.y - s.eye.y) / l, z: (face.z - s.eye.z) / l }, l)).toBeCloseTo(l);
});
it('finds the face of somebody seated with their back to you', () => { const s = choose(two({ gaze: Math.PI * 0.8 }), clear)!; expect(Math.cos(s.round - Math.PI * 0.8)).toBeGreaterThan(0.5); });
it('prefers a street behind the face to a blank wall', () => { const sight: Sight = (_a, d, m) => (d.z < 0 && d.x > 0.05 ? Math.min(m, m > 5 ? 0.6 : m) : m); expect(choose(two(), sight)!.eye.x).toBeGreaterThan(0); });
it('keeps its place unless another is clearly better, and gives up when nothing is visible', () => { const a = choose(two(), clear)!; const b = choose(two({ me: { x: 0.1, y: 1.6, z: 1.6 } }), clear, a)!; expect(b.round).toBe(a.round); expect(choose(two(), () => 0)).toBeNull(); });
it('steers round the heads of other people', () => { const s = choose(two(), clear)!, mid = { x: s.eye.x / 2, y: 1.52, z: s.eye.z / 2 }, t = choose(two({ heads: [mid] }), clear)!; expect(beside(mid, t.eye, face).gap).toBeGreaterThan(0.3); });
it('draws every face about the same size, on a wide screen and on a phone', () => { for (const far of [0.85, 1.1, 1.35]) { const high = (aspect: number) => 0.16 / (2 * far * Math.tan((lens(far, aspect) * Math.PI) / 360)); expect(high(1.78) * 810).toBeGreaterThan(190); expect(high(1.78) * 810).toBeLessThan(240); expect((high(0.46) * 844) / 390).toBeCloseTo(0.3, 1); } });
