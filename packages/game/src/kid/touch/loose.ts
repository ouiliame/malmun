import { PLAYER, type Item, type ItemId, type Pose, type Sim, type Vec3 } from '../../core';
import { bodyOf, type Body } from './things';

export interface Flight { x: number; y: number; z: number; /** Who sent it. */ by: string | null; /** Steps since it was let go. */ age: number }
declare module '../../core/contracts/events' { interface EventMap {
  /** Something loose struck the floor, a wall or somebody. hard: metres a second. */ 'touch.hit': { item: ItemId; at: Vec3; hard: number; sound: Body['sound']; who?: string; by: string | null };
  /** A thrown or kicked thing has come to rest. */ 'touch.rest': { item: ItemId; at: Vec3; by: string | null } } }

const G = 9.8, SUB = 2, AROUND = Array.from({ length: 8 }, (_, i) => [Math.sin((i / 8) * Math.PI * 2), Math.cos((i / 8) * Math.PI * 2)]);
/** Things that fall, bounce, roll and stack. Only what moves is worked out; the rest lies still and costs nothing. */
export class Loose {
  readonly moving = new Map<ItemId, Flight>();
  constructor(private sim: Sim) {}
  body(i: Item): Body { return bodyOf(this.sim.itemTypes.get(i.type)!); }
  /** Is this point inside a wall, a cupboard, a shut door? */
  private solid(x: number, y: number, z: number): boolean { const h = this.sim.plan.heightAt(x, z) + 0.12; return this.sim.service('ground').ray({ x, y: Math.max(y, h), z }, { x: 0, y: 0, z: 0 }, 0.01) === 0; }
  /** The highest thing under this point, loose boxes included. */
  floor(x: number, z: number, y: number, r: number, self?: ItemId): number {
    let top = this.sim.service('ground').under(x, z, y, 0.07); const w = this.sim.plan.waterAt(x, z); if (w && top < w.level) top = w.level;
    for (const o of this.around(x, z, 0.5)) { if (o.id === self || this.moving.has(o.id)) continue; const b = this.body(o); if (b.shape === 'ball' || b.shape === 'soft' || b.shape === 'car') continue; const p = (o.at as { pose: Pose }).pose, gap = Math.max(Math.abs(p.x - x), Math.abs(p.z - z)); if (gap < b.r * 0.9 + Math.min(r, 0.05) * 0.4 && p.y + b.h <= y + 0.07 && p.y + b.h > top) top = p.y + b.h; }
    return top;
  }
  around(x: number, z: number, m: number): Item[] { return this.lying.filter(i => i.at.in === 'world' && Math.abs(i.at.pose.x - x) < m && Math.abs(i.at.pose.z - z) < m); }
  /** Everything that lies about, looked up once a step. */
  lying: Item[] = [];
  look(): void { this.lying = [...this.sim.items.values()].filter(i => i.at.in === 'world'); }

  /** Lets go of a thing at this point with this speed. */
  send(id: ItemId, from: Pose, v: Vec3, by: string | null): void { const i = this.sim.items.get(id); if (!i) return; this.wake(i); this.sim.shift(id, { in: 'world', pose: { ...from } }, by?.startsWith('p:') ? (by as `p:${string}`) : null); this.moving.set(id, { ...v, by, age: 0 }); if (!this.lying.includes(i)) this.lying.push(i); }
  /** What stood on this now has nothing under it. */
  wake(i: Item): void { if (i.at.in !== 'world') return; const p = i.at.pose; for (const o of this.around(p.x, p.z, 0.4)) if (o.id !== i.id && (o.at as { pose: Pose }).pose.y > p.y + 0.02 && !this.moving.has(o.id)) this.moving.set(o.id, { x: 0, y: 0, z: 0, by: null, age: 0 }); }

  step(dt: number): void {
    const { sim } = this; for (const [id, f] of [...this.moving]) {
      const i = sim.items.get(id); if (!i || i.at.in !== 'world') { this.moving.delete(id); continue; } const b = this.body(i), p = i.at.pose; let still = false; f.age++;
      for (let s = 0; s < SUB; s++) {
        const t = dt / SUB; f.y -= G * t; const reach = Math.min(b.r, 0.2);
        // Along the floor: pushed out of whatever is solid, and thrown back from it.
        let x = p.x + f.x * t, z = p.z + f.z * t; const mid = p.y + Math.max(0.05, b.h / 2); let nx = 0, nz = 0; for (const [ax, az] of AROUND) if (this.solid(x + ax * reach, mid, z + az * reach)) { nx -= ax; nz -= az; }
        const n = Math.hypot(nx, nz); if (n > 0.1) { nx /= n; nz /= n; const into = f.x * nx + f.z * nz; if (into < 0) { const hard = -into; f.x -= (1 + Math.max(0.25, b.bounce)) * into * nx; f.z -= (1 + Math.max(0.25, b.bounce)) * into * nz; if (hard > 0.7) sim.bus.emit('touch.hit', { item: id, at: { ...p }, hard, sound: b.sound, by: f.by }); } x = p.x + nx * 0.012; z = p.z + nz * 0.012; } else if (n > 0 || this.solid(x, mid, z)) { x = p.x; z = p.z; f.x *= -0.3; f.z *= -0.3; }
        const under = this.floor(x, z, p.y, b.r, id); let y = p.y + f.y * t, down = false;
        if (y <= under) { y = under; down = true; const hard = -f.y; if (hard > 0.9 && b.bounce > 0.05) { f.y = hard * b.bounce; if (f.y < 0.55) f.y = 0; if (hard > 1.1) sim.bus.emit('touch.hit', { item: id, at: { x, y, z }, hard, sound: b.sound, by: f.by }); f.x *= 0.86; f.z *= 0.86; } else { if (hard > 1.1) sim.bus.emit('touch.hit', { item: id, at: { x, y, z }, hard, sound: b.sound, by: f.by }); f.y = 0; } }
        if (down) {
          const k = Math.exp(-b.drag * t); f.x *= k; f.z *= k;
          // Round things find their own way down a hill.
          if ((b.shape === 'ball' || b.shape === 'car') && Math.abs(under - sim.plan.heightAt(x, z)) < 0.02) { const e = 0.35, sx = sim.plan.heightAt(x + e, z) - sim.plan.heightAt(x - e, z), sz = sim.plan.heightAt(x, z + e) - sim.plan.heightAt(x, z - e); f.x -= (sx / (2 * e)) * G * 0.55 * t; f.z -= (sz / (2 * e)) * G * 0.55 * t; }
          if (b.shape === 'ball' && b.r > 0.05 || b.shape === 'car') { const v = Math.hypot(f.x, f.z); if (b.shape === 'car' && v > 0.2) p.yaw = Math.atan2(f.x, f.z); }
        }
        p.x = x; p.y = y; p.z = z; still = down && f.y === 0 && Math.hypot(f.x, f.z) < 0.07; if (still) break;
      }
      if (still || f.age > 900) { this.moving.delete(id); sim.bus.emit('touch.rest', { item: id, at: { ...p }, by: f.by }); }
    }
  }
  /** A body that walks into a light thing sends it off. */
  nudge(who: string, at: Vec3, v: { x: number; z: number }, radius: number): void {
    const speed = Math.hypot(v.x, v.z); if (speed < 0.35) return;
    for (const i of this.around(at.x, at.z, radius + 0.35)) { const p = (i.at as { pose: Pose }).pose, b = this.body(i), dx = p.x - at.x, dz = p.z - at.z, d = Math.hypot(dx, dz); if (Math.abs(p.y - at.y) > 0.5 || d > radius + Math.min(b.r, 0.14) || dx * v.x + dz * v.z < 0) continue; if (b.kg > 0.5 || (b.shape !== 'ball' && b.shape !== 'car' && b.shape !== 'box')) continue;
      const k = (b.shape === 'ball' ? 1.75 : 0.9) * speed, old = this.moving.get(i.id); if (old && Math.hypot(old.x, old.z) > k) continue; const ox = dx / (d || 1), oz = dz / (d || 1), hx = ox * 0.45 + (v.x / speed) * 0.55, hz = oz * 0.45 + (v.z / speed) * 0.55; this.wake(i); this.moving.set(i.id, { x: hx * k, y: b.shape === 'ball' && speed > 2 ? 1.6 : 0.2, z: hz * k, by: who, age: 0 }); if (who === PLAYER && b.shape === 'ball') this.sim.bus.emit('touch.hit', { item: i.id, at: { ...p }, hard: speed, sound: b.sound, by: who }); }
  }
}
