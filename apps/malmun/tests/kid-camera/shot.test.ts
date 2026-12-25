import { describe, expect, it } from 'vitest';
import type { Free, V } from '../../src/kid/look/lens';
import { compose, frame, holds, inWay, wrap, type Head, type Room } from '../../src/kid/look/shot';

const open: Free = (_f, _d, m) => m, H = (x: number, z: number, yaw: number, y = 1, weight = 1): Head => ({ at: { x, y, z }, yaw, weight });
/** A box of a room: how far to its walls. */
const room = (x0: number, z0: number, x1: number, z1: number, h = 2.4): Free => (f, d, m) => { let t = m; for (const [p, q, a, b] of [[f.x, d.x, x0, x1], [f.y, d.y, 0, h], [f.z, d.z, z0, z1]]) { if (q > 1e-9) t = Math.min(t, (b - p) / q); if (q < -1e-9) t = Math.min(t, (a - p) / q); } return Math.max(0, t); };
const R = (o: Partial<Room> = {}): Room => ({ free: open, others: [], floor: 0, fov: 54, aspect: 16 / 9, yaw: 0, near: 1.05, far: 3.1, ...o });
const where = (eye: V, aim: V, p: V, fov = 54, aspect = 16 / 9) => { const f = { x: aim.x - eye.x, z: aim.z - eye.z }, d = Math.hypot(p.x - eye.x, p.z - eye.z), half = (fov * Math.PI) / 360; return { x: wrap(Math.atan2(p.x - eye.x, p.z - eye.z) - Math.atan2(f.x, f.z)) / Math.atan(Math.tan(half) * aspect), y: (Math.atan2(p.y - eye.y, d) - Math.asin(aim.y - eye.y)) / half }; };
const turned = (eye: V, h: Head) => Math.cos(wrap(Math.atan2(eye.x - h.at.x, eye.z - h.at.z) - h.yaw));

describe('where the photographer stands', () => {
  // The child on the floor at the end of a table, the family round it, as src/kid/family seats them.
  const table = (turn = 0): Head[] => [0, 1.2, 2.3, -1.2, -2.45].map((a, i) => H(Math.sin(a + turn) * 0.9, Math.cos(a + turn) * 0.9, a + turn + Math.PI, [0.62, 0.85, 0.5, 0.82, 0.9][i], i ? 0.6 : 2));
  it('sees the child’s own face at table, whichever way the table stands, with at least three faces and nobody’s back before the child', () => {
    for (let k = 0; k < 8; k++) { const l = table(k * 0.8), o = R({ free: room(-2.1, -2.4, 2.1, 2.4), others: l.slice(1).map(h => h.at), yaw: k }), s = compose(l, o)!; expect(s).not.toBeNull(); expect(turned(s.eye, l[0])).toBeGreaterThan(0.2); expect(s.seen).toBeGreaterThanOrEqual(3); for (const h of l.slice(1)) expect(inWay(s.eye, l[0].at, h.at, 0.36, 0.36)).toBe(false); const p = where(s.eye, s.aim, l[0].at); expect(Math.abs(p.x)).toBeLessThan(0.95); expect(p.y).toBeGreaterThan(-0.72); expect(p.y).toBeLessThan(0.8); }
  });
  it('takes two who talk from the side, so that neither is only a back', () => { const l = [H(0, 0, 0, 0.95), H(0, 1.1, Math.PI, 1.2, 1.4)], s = compose(l, R({ others: [l[1].at], yaw: Math.PI }))!; for (const h of l) expect(turned(s.eye, h)).toBeGreaterThan(-0.45); expect(s.seen).toBe(2); });
  it('never stands in a wall, nor in anybody', () => { for (let k = 0; k < 20; k++) { const x = -0.8 + (k % 5) * 0.4, z = -0.7 + Math.floor(k / 5) * 0.4, l = [H(x, z, k, 0.95), H(x + 0.5, z, k + 2, 1.5)], s = compose(l, R({ free: room(-1.3, -1.2, 1.4, 1.2), others: [l[1].at] })); if (!s) continue; expect(s.eye.x).toBeGreaterThan(-1.3); expect(s.eye.x).toBeLessThan(1.4); expect(s.eye.z).toBeGreaterThan(-1.2); expect(s.eye.z).toBeLessThan(1.2); expect(s.eye.y).toBeLessThan(2.4); for (const h of l) expect(Math.hypot(s.eye.x - h.at.x, s.eye.z - h.at.z)).toBeGreaterThan(0.4); } });
  it('asks what is really drawn, and does without a picture rather than show a door', () => { const l = [H(0, 0, 0, 0.95), H(0, 1.1, Math.PI, 1.2)]; expect(compose(l, R({ sure: () => false }))).toBeNull(); const s = compose(l, R({ sure: eye => eye.x < 0 }))!; expect(s.eye.x).toBeLessThan(0); });
  it('does not look over a bed end at two who stand', () => { const l = [H(0, 0, 0, 0.95), H(0, 1.1, Math.PI, 1.2)], board = (eye: V, p: V) => !(eye.x < 0 && p.y < 0.85); const s = compose(l, R({ sure: board, whole: true }))!; expect(s.eye.x).toBeGreaterThan(0); });
  it('keeps the feet of the picture for the buttons, and everybody inside it on a phone too', () => { for (const aspect of [16 / 9, 0.46]) { const l = [H(0, 0, 0, 0.95), H(0.3, 1, Math.PI, 1.3)], s = compose(l, R({ aspect, fov: aspect < 1 ? 70 : 54, others: [l[1].at] }))!; for (const h of l) { const p = where(s.eye, s.aim, h.at, aspect < 1 ? 70 : 54, aspect); expect(Math.abs(p.x)).toBeLessThan(1); expect(p.y).toBeGreaterThan(-0.6); expect(p.y).toBeLessThan(1); } } });
  it('stays with a picture that still shows them, and lets go of one that does not', () => { const l = [H(0, 0, 0, 0.95), H(0, 1.1, Math.PI, 1.2)], o = R({ others: [l[1].at] }), s = compose(l, o)!; expect(holds(s, l, o)).toBe(true); expect(holds(s, [{ ...l[0], at: { x: 6, y: 1, z: 6 } }, l[1]], o)).toBe(false); const m = { x: (s.eye.x + l[0].at.x) / 2, y: 1.6, z: (s.eye.z + l[0].at.z) / 2 }; expect(holds(s, l, R({ others: [l[1].at, m] }))).toBe(false); });
  it('points between them', () => { const f = frame({ x: 0, y: 1, z: -2 }, [H(-0.5, 0, 0), H(0.5, 0, 0)], 54, 16 / 9); expect(f.aim.x).toBeCloseTo(0, 5); expect(f.over).toBe(0); });
});
