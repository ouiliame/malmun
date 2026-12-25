import { describe, expect, it } from 'vitest';
import { ID } from '../../src/kid/contract';
import { crowd, roomier } from '../../src/input/steer';
import { bodyTalk, faced } from '../../src/ui/pad/body';
import type { Facing } from '../../src/input/steer';
import { Life } from '../kid/life';

describe('a grown-up between you and the lens', () => { const me = { x: 0, y: 0, z: 0 };
  it('is gone round by the shorter way', () => { const a = crowd(me, 0, 2, [{ x: 0.1, y: 0, z: 1 }]), b = crowd(me, 0, 2, [{ x: -0.1, y: 0, z: 1 }]); expect(a.free).toBeCloseTo(0.64); expect(a.side).toBe(-b.side); let yaw = 0; for (let i = 0; i < 200 && crowd(me, yaw, 2, [{ x: 0.1, y: 0, z: 1 }]).side; i++) yaw += crowd(me, yaw, 2, [{ x: 0.1, y: 0, z: 1 }]).side * 0.02; expect(Math.abs(yaw)).toBeLessThan(0.5); expect(crowd(me, yaw, 2, [{ x: 0.1, y: 0, z: 1 }]).side).toBe(0); });
  it('does not matter in front, beside or far off', () => { expect(crowd(me, 0, 2, [{ x: 0, y: 0, z: -1 }, { x: 1, y: 0, z: 1 }, { x: 0, y: 0, z: 4 }])).toEqual({ free: 2, side: 0 }); });
});
describe('a back against the wall', () => { const wall = (a: number) => (Math.cos(a) > 0.1 ? 0.3 / Math.cos(a) : 3);
  it('turns the view until there is room, and then stops', () => { let yaw = 0.2; for (let i = 0; i < 400; i++) yaw += roomier(yaw, wall(yaw), wall) * 0.02; expect(wall(yaw)).toBeGreaterThan(0.9); expect(yaw).toBeLessThan(1.6); expect(roomier(yaw, wall(yaw), wall)).toBe(0); expect(roomier(0, 0.4, () => 0.5)).toBe(0); });
});
describe('what the body says', () => {
  const l = new Life(); l.live(1); l.up();
  it('turns the child to what was chosen', () => { const f = l.sim.intent as Facing; f.face = 1; l.live(1.5); expect(Math.sin(l.sim.player.pose.yaw - 1)).toBeCloseTo(0, 1); f.face = undefined; });
  it('is plain at home', () => { l.beside(ID.mother); expect(faced(l.sim)?.id).toBe(ID.mother); const s = bodyTalk(l.sim); expect(s.map(x => x.text)).toContain('안아 줘!'); expect(s.some(x => /요|니다/.test(x.text))).toBe(false); s[0].run(); expect(l.sim.player.doing.act).toBe('wave'); l.live(1); expect(l.said.filter(x => x.by === 'p:player').at(-1)?.text).toBe('안녕!'); });
  it('is polite to a neighbour, with a bow', () => { const p = l.sim.person(ID.neighbour); Object.assign(l.sim.player.pose, { x: p.pose.x + Math.sin(p.pose.yaw), y: p.pose.y, z: p.pose.z + Math.cos(p.pose.yaw), yaw: p.pose.yaw + Math.PI }); l.sim.player.place = p.place; const s = bodyTalk(l.sim); expect(s[0].text).toBe('안녕하세요!'); s[0].run(); expect(l.sim.player.doing.act).toBe('bow'); });
});
