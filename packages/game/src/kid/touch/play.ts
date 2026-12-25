import { clamp, PLAYER, turn, type Sim, type Vec3 } from '../../core';
import type { Thing } from '../contract';
import { T } from './things';
import type { Mode } from './types';

/** Lets the engine know where the child is now, when something other than its feet moved it. */
export function arrive(sim: Sim): void { const p = sim.player, at = sim.service('interiors').at(p.pose); if (at === p.place) return; if (p.place) sim.bus.emit('place.left', { who: PLAYER, place: p.place }); p.place = at; p.floor = at ? sim.place(at).floor : 0; if (at) sim.bus.emit('place.entered', { who: PLAYER, place: at }); }
/** A bicycle, a box over the head, standing on the sofa: the body as a whole at play. */
export class Play {
  mode: Mode | null = null;
  constructor(private sim: Sim) {}
  set(m: Mode | null): void { const was = this.mode?.is ?? null; this.mode = m; if ((m?.is ?? null) !== was) this.sim.bus.emit('touch.mode', { is: m?.is ?? null, was }); if (!m) this.sim.player.doing = { act: 'stand', since: this.sim.now }; }
  hop(to: Vec3, then: Mode | null): void { const p = this.sim.player.pose; this.set({ is: 'hop', a: { x: p.x, y: p.y, z: p.z }, b: to, t: 0, then }); }
  /** What can be reached from where the body is, in place of what the feet could reach. */
  things(): Thing[] | null {
    const m = this.mode, at = { ...this.sim.player.pose, y: this.sim.player.pose.y + 0.7 }; if (!m) return null; if (m.is === 'hop') return [];
    if (m.is === 'ride') return [{ id: m.item, name: T('자전거', 'the bicycle'), at, verbs: ['play', 'use'], rank: 5, as: { play: T('따르릉!', 'Ring'), use: T('내리기', 'Get off') } }];
    if (m.is === 'box') return [{ id: m.item, name: T('상자', 'the box'), at, verbs: ['use', 'play'], rank: 5, as: { use: T('나오기', 'Come out'), play: T('까꿍!', 'Peekaboo') } }];
    return [{ id: m.id, name: T('위', 'up here'), at, verbs: m.soft ? ['play', 'use'] : ['use'], rank: 2.5, as: { play: T('콩콩 뛰기', 'Bounce'), use: T('내려가기', 'Get down') } }];
  }
  /** Moves the body for one step. Returns false when the feet are free. */
  step(dt: number, wish: { x: number; z: number; run: boolean }): boolean {
    const { sim } = this, m = this.mode, p = sim.player, len = Math.min(1, Math.hypot(wish.x, wish.z)), g = sim.service('ground'); if (!m) return false; const act = (a: string) => { if (p.doing.act !== a) p.doing = { act: a, since: sim.now }; };
    if (m.is === 'hop') { m.t = Math.min(1, m.t + dt / 0.36); const k = m.t, up = Math.max(m.a.y, m.b.y) - (m.a.y + (m.b.y - m.a.y) * k) + 0.22; p.pose.x = m.a.x + (m.b.x - m.a.x) * k; p.pose.z = m.a.z + (m.b.z - m.a.z) * k; p.pose.y = m.a.y + (m.b.y - m.a.y) * k + Math.sin(k * Math.PI) * Math.min(0.42, up); if (k >= 1) { this.set(m.then); arrive(sim); } return true; }
    if (m.is === 'ride') {
      if (len > 0.08) p.pose.yaw += clamp(turn(p.pose.yaw, Math.atan2(wish.x, wish.z)), -1, 1) * Math.min(0.2, 0.05 + m.v * 0.03); const want = len < 0.08 ? 0 : (wish.run ? 5.4 : 3.3) * len * Math.max(0.25, Math.cos(turn(p.pose.yaw, Math.atan2(wish.x, wish.z)))); m.v += (want - m.v) * (want > m.v ? 0.055 : 0.04);
      const s = Math.sin(p.pose.yaw), c = Math.cos(p.pose.yaw), to = g.walk(p.pose, s * m.v * dt, c * m.v * dt, 0.27, 1.1), went = Math.hypot(to.x - p.pose.x, to.z - p.pose.z), hill = (to.y - p.pose.y) / Math.max(went, 0.01); if (m.v > 0.8 && went < m.v * dt * 0.45) m.v *= 0.35; if (went > 0.01) m.v = Math.max(0, m.v - clamp(hill, -0.5, 0.5) * 1.6 * dt); p.pose.x = to.x; p.pose.y = to.y; p.pose.z = to.z; arrive(sim); act('cycle'); return true;
    }
    if (m.is === 'box') {
      if (len > 0.1) { m.still = 0; const v = 0.55 * len * dt, to = g.walk(p.pose, (wish.x / Math.hypot(wish.x, wish.z)) * v, (wish.z / Math.hypot(wish.x, wish.z)) * v, 0.3, 0.7); Object.assign(p.pose, { x: to.x, y: to.y, z: to.z }); p.pose.yaw += turn(p.pose.yaw, Math.atan2(wish.x, wish.z)) * 0.12; arrive(sim); } else m.still += dt; act('squat'); return true;
    }
    // Up on the sofa, where the rooms would rather one stood beside it. A push of the stick jumps down that way; on something soft one can bounce.
    p.pose.x = m.x; p.pose.z = m.z; if (len > 0.45) { const k = Math.hypot(wish.x, wish.z), to = { x: p.pose.x + (wish.x / k) * 0.75, z: p.pose.z + (wish.z / k) * 0.75 }; const y = g.under(to.x, to.z, m.top + 0.1); p.pose.yaw = Math.atan2(wish.x, wish.z); const wall = g.ray({ ...p.pose, y: m.top + 0.4 }, { x: wish.x / k, y: 0, z: wish.z / k }, 0.9); if (wall > 0.8) { if (Math.abs(y - m.top) < 0.04) { m.x += (wish.x / k) * 0.8 * dt; m.z += (wish.z / k) * 0.8 * dt; } else { this.hop({ ...to, y }, null); return true; } } }
    if (m.h > 0 || m.v > 0) { m.v -= 9.8 * dt; m.h += m.v * dt; if (m.h <= 0) { m.h = 0; const back = -m.v * 0.62; m.v = back > 1 ? back : 0; if (-m.v < 0) sim.bus.emit('kid.did', { verb: 'play', thing: m.id }); } } p.pose.y = m.top + m.h; act(m.h > 0.02 ? 'cheer' : 'stand'); return true;
  }
}
