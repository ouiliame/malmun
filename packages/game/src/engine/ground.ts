import type { GroundService, Sim, Solid, Vec3 } from '../core';
const CELL = 8;
type Entry = { s: Solid; key: string; r: number };
/** Solids in 8 m squares. A person is an upright cylinder pushed out of boxes; floors and ramps carry them. */
export function makeGround(sim: Sim): GroundService {
  const cells = new Map<string, Entry[]>(), keys = new Map<string, string[]>();
  const near = (x: number, z: number) => cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? [];
  const local = (s: Solid, x: number, z: number) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), dx = x - s.x, dz = z - s.z; return [dx * c - dz * n, dx * n + dz * c]; };
  const clear = (key: string) => { for (const k of keys.get(key) ?? []) { const l = cells.get(k); if (l) { const m = l.filter(e => e.key !== key); if (m.length) cells.set(k, m); else cells.delete(k); } } keys.delete(key); };
  const g: GroundService = {
    clear,
    set(key, solids) { clear(key); const used = new Set<string>(); for (const s of solids) { const c = Math.abs(Math.cos(s.yaw)), n = Math.abs(Math.sin(s.yaw)), ex = s.hx * c + s.hz * n + 0.6, ez = s.hx * n + s.hz * c + 0.6, e = { s, key, r: 0 }; for (let i = Math.floor((s.x - ex) / CELL); i <= Math.floor((s.x + ex) / CELL); i++) for (let j = Math.floor((s.z - ez) / CELL); j <= Math.floor((s.z + ez) / CELL); j++) { const k = `${i},${j}`; used.add(k); const l = cells.get(k); if (l) l.push(e); else cells.set(k, [e]); } } keys.set(key, [...used]); },
    under(x, z, y, step = 0.45) {
      let best = sim.plan.heightAt(x, z);
      for (const { s } of near(x, z)) { const [lx, lz] = local(s, x, z); if (Math.abs(lx) > s.hx || Math.abs(lz) > s.hz) continue; const top = s.shape === 'box' ? s.y1 : s.y0 + (s.y1 - s.y0) * ((lz + s.hz) / (2 * s.hz)); if (top <= y + step && top > best) best = top; }
      return best;
    },
    walk(f, dx, dz, radius, height) {
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (radius * 0.6))); let { x, y, z } = f;
      for (let i = 0; i < steps; i++) {
        const ox = x, oz = z; x += dx / steps; z += dz / steps;
        for (let pass = 0; pass < 3; pass++) for (const { s } of near(x, z)) {
          if (s.shape !== 'box' || s.y1 <= y + 0.4 || s.y0 >= y + height) continue; const [lx, lz] = local(s, x, z), qx = Math.max(-s.hx, Math.min(s.hx, lx)), qz = Math.max(-s.hz, Math.min(s.hz, lz)); let nx = lx - qx, nz = lz - qz; const d = Math.hypot(nx, nz); if (d >= radius) continue;
          let push = radius - d; if (d > 1e-6) { nx /= d; nz /= d; } else { const px = s.hx - Math.abs(lx), pz = s.hz - Math.abs(lz); if (px < pz) { nx = Math.sign(lx) || 1; nz = 0; push = px + radius; } else { nx = 0; nz = Math.sign(lz) || 1; push = pz + radius; } }
          const c = Math.cos(s.yaw), n = Math.sin(s.yaw); x += (nx * c + nz * n) * push; z += (-nx * n + nz * c) * push;
        }
        const b = sim.plan.brief.bounds, h = g.under(x, z, y), out = x < b.x0 + 1 || x > b.x1 - 1 || z < b.z0 + 1 || z > b.z1 - 1;
        if (out || (sim.plan.waterAt(x, z) && h < 0.5) || h - y > 0.75) { x = ox; z = oz; } else y = h;
      }
      return { x, y, z };
    },
    ray(f: Vec3, dir: Vec3, max: number) {
      for (let t = 0; t < max; t += 0.12) { const x = f.x + dir.x * t, y = f.y + dir.y * t, z = f.z + dir.z * t; if (y < sim.plan.heightAt(x, z) + 0.1) return t; for (const { s } of near(x, z)) { if (s.shape !== 'box' || y < s.y0 || y > s.y1) continue; const [lx, lz] = local(s, x, z); if (Math.abs(lx) < s.hx && Math.abs(lz) < s.hz) return t; } } return max;
    },
  };
  return g;
}
