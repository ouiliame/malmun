import { describe, expect, it } from 'vitest';
import { around, makeOf, pressed, readPad, stick, toward, type Raw } from '../../src/input/pads';
import { PAD, rebind } from '../../src/input/prefs';
import { lens, makeRig, pace, swing } from '../../src/input/steer';
import { push, RING, thumb } from '../../src/input/glass';

const raw = (o: Partial<Raw> = {}, on: Record<number, number> = {}): Raw => ({ id: 'Xbox', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: (on[i] ?? 0) > 0.5, value: on[i] ?? 0 })), ...o });
describe('controllers', () => {
  it('reads a standard pad and the raw order Firefox gives on Linux alike', () => {
    expect(readPad(raw({ axes: [0.5, -1, 0.2, 0.3] }, { 0: 1, 7: 0.4 }))).toMatchObject({ lx: 0.5, ly: -1, rx: 0.2, ry: 0.3 });
    const p = readPad(raw({ mapping: '', axes: [0.5, -1, 1, 0.2, 0.3, -1, 0, -1] }, { 7: 1, 9: 1 }))!; expect(p).toMatchObject({ lx: 0.5, rx: 0.2, ry: 0.3 }); expect([p.b[6], p.b[7], p.b[9], p.b[10], p.b[12], p.b[13]]).toEqual([1, 0, 1, 1, 1, 0]);
  });
  it('is not fooled by things that are no controller', () => { expect(readPad(null)).toBeNull(); expect(readPad(raw({ connected: false }))).toBeNull(); expect(readPad(raw({ axes: [0], buttons: [] }))).toBeNull(); expect(readPad(raw({ axes: [NaN, 0, 0, 0] }))!.lx).toBe(0); });
  it('knows whose signs are printed on it', () => { expect(makeOf('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)')).toBe('xbox'); expect(makeOf('054c-0ce6-Wireless Controller')).toBe('playstation'); });
  it('forgives a drifting stick, keeps small pushes small and reaches full before the rim', () => { expect(stick(0.1, 0.1)).toEqual({ x: 0, y: 0 }); const half = stick(0, -0.5); expect(half.y).toBeGreaterThan(0.1); expect(half.y).toBeLessThan(0.4); expect(stick(0, -0.96).y).toBeCloseTo(1); expect(Math.hypot(...Object.values(stick(0.8, 0.8)))).toBeCloseTo(1); });
  it('does not stutter under a resting finger', () => { expect(pressed(0.45, false)).toBe(false); expect(pressed(0.45, true)).toBe(true); expect(pressed(0.3, true)).toBe(false); });
  it('points round a ring from the top, clockwise, and holds on near a border', () => { expect(around(0, 1, 8, -1)).toBe(0); expect(around(1, 0, 8, -1)).toBe(2); expect(around(0, -1, 8, -1)).toBe(4); expect(around(0, 0.1, 8, 5)).toBe(5); const a = Math.PI / 8 + 0.05; expect(around(Math.sin(a), Math.cos(a), 8, 0)).toBe(0); expect(around(Math.sin(a), Math.cos(a), 8, 2)).toBe(1); });
  it('steps to the nearest thing that way', () => { const l = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 60, y: 80 }, { x: -50, y: 0 }]; expect(toward(l[0], l, 1, 0, 0)).toBe(1); expect(toward(l[0], l, 0, 1, 0)).toBe(2); expect(toward(l[0], l, -1, 0, 0)).toBe(3); expect(toward(l[0], l, 0, -1, 0)).toBe(-1); });
  it('never loses a command when buttons change places', () => { let m = rebind<number>(PAD, 3, 'act'); expect(m[3]).toBe('act'); expect(m[0]).toBe('speak'); m = rebind<number>(m, 16, 'menu'); expect(m[9]).toBeUndefined(); expect(new Set(Object.values(m))).toEqual(new Set(Object.values(PAD))); expect(PAD[0]).toBe('act'); });
});
describe('feet', () => {
  const b = { walk: 1.55, run: 3.6 }, speed = (y: number, run: number, soft = 0) => { const m = pace({ x: 0, y, run, soft }, b); return Math.hypot(m.x, m.y) * (m.run ? b.run : b.walk); };
  it('goes at every speed from creeping to running', () => { expect(speed(0.3, 0)).toBeCloseTo(0.465); expect(speed(1, 0)).toBeCloseTo(1.55); expect(speed(1, 0.5)).toBeCloseTo(2.575); expect(speed(1, 1)).toBeCloseTo(3.6); expect(speed(1, 0, 1)).toBeLessThan(0.7); let last = 0; for (let t = 0; t <= 1; t += 0.02) { const v = speed(1, t); expect(v).toBeGreaterThanOrEqual(last); last = v; } });
  it('a thumb pushed past the ring runs, and the ring follows', () => { Object.assign(thumb, { x0: 100, y0: 100 }); push(thumb, 100, 100 - RING); expect(thumb.dy).toBeCloseTo(1); expect(thumb.run).toBe(0); push(thumb, 100, 100 - RING * 3); expect(thumb.run).toBe(1); expect(thumb.y0).toBeLessThan(100); push(thumb, 100, thumb.y0); expect(thumb.dy).toBeCloseTo(0); });
});
describe('the view', () => {
  const o = (x: Partial<Parameters<typeof swing>[1]> = {}) => ({ look: { x: 0, y: 0 }, dt: 1 / 60, going: 0, facing: 0, me: { x: 0, y: 0, z: 0 }, follow: true, inside: false, rest: 0.2, ...x }), gap = (yaw: number, to: number) => Math.abs(Math.atan2(Math.sin(yaw - to), Math.cos(yaw - to)));
  it('comes round behind somebody walking, only once the hand has let go', () => { const r = makeRig(Math.PI + 1.4, 0.2); r.idle = 0; for (let i = 0; i < 50; i++) swing(r, o({ going: 1 })); expect(gap(r.yaw, Math.PI)).toBeCloseTo(1.4); for (let i = 0; i < 300; i++) swing(r, o({ going: 1 })); expect(gap(r.yaw, Math.PI)).toBeLessThan(0.1); const s = makeRig(Math.PI + 1.4, 0.2); for (let i = 0; i < 300; i++) swing(s, o()); expect(gap(s.yaw, Math.PI)).toBeCloseTo(1.4); });
  it('leaves you alone when you walk towards it', () => { const r = makeRig(0.1, 0.2); for (let i = 0; i < 300; i++) swing(r, o({ going: 1 })); expect(gap(r.yaw, 0.1)).toBeLessThan(0.01); });
  it('looks ahead at the press of a stick', () => { const r = makeRig(0.4, 1); lens.centre = true; for (let i = 0; i < 40; i++) swing(r, o()); expect(gap(r.yaw, Math.PI)).toBeLessThan(0.05); expect(lens.centre).toBe(false); });
  it('keeps the chosen thing in the picture', () => { const r = makeRig(0, 0.2); lens.at = { x: 5, y: 0, z: 0 }; for (let i = 0; i < 200; i++) swing(r, o()); lens.at = null; expect(gap(r.yaw, -Math.PI / 2)).toBeLessThan(0.35); });
});
