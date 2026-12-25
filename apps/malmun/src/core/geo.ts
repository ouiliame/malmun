import type { Vec2, Vec3 } from './contracts/base';
import type { Building } from './contracts/world';
type Frame = Pick<Building, 'x' | 'z' | 'yaw'>;
/** From a building's local frame to the world. */
export function toWorld(b: Frame, x: number, z: number): Vec2 { const s = Math.sin(b.yaw), c = Math.cos(b.yaw); return { x: b.x + x * c + z * s, z: b.z - x * s + z * c }; }
export function toLocal(b: Frame, x: number, z: number): Vec2 { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), dx = x - b.x, dz = z - b.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; }
export const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Shortest signed turn from a to b. */
export const turn = (a: number, b: number) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
/** Nearest point on segment ab: distance and position 0..1. */
export function toSegment(p: Vec2, a: Vec2, b: Vec2): { d: number; t: number; x: number; z: number } {
  const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)), x = a.x + dx * t, z = a.z + dz * t;
  return { d: Math.hypot(p.x - x, p.z - z), t, x, z };
}
/** Do two turned rectangles overlap, each grown by pad? */
export function rectsOverlap(a: Frame & { w: number; d: number }, b: Frame & { w: number; d: number }, pad = 0): boolean {
  const c = (r: typeof a) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => toWorld(r, i * (r.w / 2 + pad / 2), j * (r.d / 2 + pad / 2)));
  const A = c(a), B = c(b);
  for (const yaw of [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2]) {
    const nx = Math.sin(yaw), nz = Math.cos(yaw), pr = (q: Vec2[]) => { const v = q.map(p => p.x * nx + p.z * nz); return [Math.min(...v), Math.max(...v)]; };
    const [a0, a1] = pr(A), [b0, b1] = pr(B); if (a1 <= b0 || b1 <= a0) return false;
  }
  return true;
}
export const v3 = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
