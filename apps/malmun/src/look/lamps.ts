import { toLocal, toWorld, type Building, type CityPlan } from '../core';

/** Every fixed light of the city. */
export interface Lamp { /** Under the bulb, not the foot of the post. */ x: number; z: number; ground: number; h: number; color: number; reach: number; power: number; /** Middle of the pool it throws: an avenue mast lights the road and the pavement alike, whichever way its arm leans. */ px: number; pz: number; /** How quickly the pool falls off: a high mast spreads its light evenly. */ fall: number }
export interface Shine { x: number; z: number; y: number; ground: number; yaw: number; w: number; color: number; power: number; /** How far it falls across the pavement. */ out: number }

const NEON = [0xff4b38, 0xfff0d8, 0x4a9dff, 0xffc23a, 0x3fe0a0, 0xff6fa8, 0x5fd8ff], WINDOW = [0xffbe74, 0xffca8c, 0xffd9a8, 0xffb35f];
const DARK = new Set(['home', 'stairwell', 'wild', 'worship', 'garden', 'parking', 'factory', 'workshop', 'office', 'school', 'nursery', 'cityhall', 'bank', 'post', 'library', 'museum']);
/** Buildings by 32 m square, for quick questions about what stands where. */
export function standing(plan: CityPlan): (x: number, z: number, margin: number) => Building | null {
  const S = 32, grid = new Map<string, Building[]>(); for (const b of plan.buildings.values()) { const r = Math.hypot(b.w, b.d) / 2 + 2; for (let i = Math.floor((b.x - r) / S); i <= Math.floor((b.x + r) / S); i++) for (let j = Math.floor((b.z - r) / S); j <= Math.floor((b.z + r) / S); j++) { const k = `${i},${j}`, l = grid.get(k); if (l) l.push(b); else grid.set(k, [b]); } }
  return (x, z, m) => { for (const b of grid.get(`${Math.floor(x / S)},${Math.floor(z / S)}`) ?? []) { const l = toLocal(b, x, z); if (Math.abs(l.x) < b.w / 2 + m && Math.abs(l.z) < b.d / 2 + m) return b; } return null; };
}
/** The posts themselves are street furniture (src/world/streets/dress.ts); this only says what light each one gives. */
export function lampsOf(props: readonly { kind: string; x: number; y: number; z: number; yaw: number; s: number }[]): Lamp[] {
  const out: Lamp[] = []; for (const p of props) { const spec = p.kind === 'lampKo' ? [0, -1.7, 7.2, 18, 1.35, 0xffe2bd, 0, 1.6] : p.kind === 'pole' ? [0, 1.05, 6.6, 10.5, 1.05, 0xffa958, 1.05, 5] : p.kind === 'lampFr' ? [0, 0, 3.4, 9.5, 1.05, 0xffb868, 0, 5] : null; if (!spec) continue; const [lx, lz, h, reach, power, color, out_, fall] = spec, q = toWorld(p, lx * p.s, lz * p.s), pool = toWorld(p, lx * p.s, out_ * p.s); out.push({ x: q.x, z: q.z, px: pool.x, pz: pool.z, fall, ground: p.y, h: h * p.s, reach: reach * Math.sqrt(p.s), power, color }); } return out;
}
/** Light that falls out of shop fronts and signs. */
export function shinesOf(plan: CityPlan): Shine[] {
  const ko = plan.lang === 'ko', out: Shine[] = [];
  for (const b of plan.buildings.values()) { const p = plan.places.get(b.places[0]); if (!p || DARK.has(p.kind) || b.w > 44) continue; const c = toWorld(b, 0, b.d / 2 + 0.5); out.push({ x: c.x, z: c.z, y: b.baseY + (ko ? 2.8 : 1.6), ground: b.baseY, yaw: b.yaw, w: b.w * 0.42, color: ko && b.seed % 5 < 4 ? NEON[b.seed % NEON.length] : WINDOW[b.seed % WINDOW.length], power: ko ? 1.5 : 0.7, out: ko ? 7 : 5 }); }
  return out;
}
/** One picture of the whole city from above. RGB is lamplight falling there, stored as a square root; A is a height:
 *  under a roof it is the height of that roof, elsewhere a little below the ground. So any point can ask "am I indoors?" and "how bright is it here?" with one lookup. */
export interface Field { data: Uint8Array; w: number; h: number; x0: number; z0: number; cell: number }
const BETWEEN = [[0.5, 0.5], [0.5, 0], [0, 0.5], [0.5, 1], [1, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]] as const;
export const TOP = 127.5, DROP = 8, PEAK = 5;
export function bake(plan: CityPlan, lamps: Lamp[], shines: Shine[], cell = 0.5): Field {
  const B = plan.brief.bounds, x0 = B.x0 - 26, z0 = B.z0 - 26, w = Math.round((B.x1 - B.x0 + 52) / cell), h = Math.round((B.z1 - B.z0 + 52) / cell), light = new Float32Array(w * h * 3), data = new Uint8Array(w * h * 4), code = (y: number) => Math.max(0, Math.min(255, Math.round((y + DROP) * 255 / TOP)));
  // Ground height, from a coarse grid. Where the land drops (stream banks, quays, stairs) the lowest point nearby counts, or the foot of the slope would pass for a room.
  const G = 8, gw = Math.ceil(w / G) + 2, gh = Math.ceil(h / G) + 2, g = new Float32Array(gw * gh); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) g[j * gw + i] = plan.heightAt(x0 + i * G * cell, z0 + j * G * cell);
  const steep = new Uint8Array(gw * gh); for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) { const k = j * gw + i, a = g[k], b = g[k + 1], c = g[k + gw], d = g[k + gw + 1]; for (const [u, v] of BETWEEN) if ((a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v - plan.heightAt(x0 + (i + u) * G * cell, z0 + (j + v) * G * cell) > 0.35) { steep[k] = 1; break; } }
  // A square with an edge in it takes the lowest height within one square, and hands that on to its corners. Even slopes stay as they are.
  const flat = g.slice(); for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) { const k = j * gw + i; if (!steep[k]) continue; let low = 1e9; for (let b = Math.max(0, j - 1); b < Math.min(gh, j + 3); b++) for (let a = Math.max(0, i - 1); a < Math.min(gw, i + 3); a++) low = Math.min(low, flat[b * gw + a]); for (const c of [k, k + 1, k + gw, k + gw + 1]) g[c] = Math.min(g[c], low); }
  for (let j = 0; j < h; j++) { const v = j / G, j0 = v | 0, fv = v - j0; for (let i = 0; i < w; i++) { const u = i / G, i0 = u | 0, fu = u - i0, k = j0 * gw + i0, a = g[k], b = g[k + 1], c = g[k + gw], d = g[k + gw + 1], low = Math.min(a, b, c, d); data[(j * w + i) * 4 + 3] = code((steep[k] ? low : (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv) - 0.9); } }
  const box = (x: number, z: number, r: number): [number, number, number, number] => [Math.max(0, Math.floor((x - r - x0) / cell)), Math.min(w - 1, Math.ceil((x + r - x0) / cell)), Math.max(0, Math.floor((z - r - z0) / cell)), Math.min(h - 1, Math.ceil((z + r - z0) / cell))];
  // Sums are made in linear light; the colour of a source is worked out once, not once a point
  let r = 0, gr = 0, bl = 0; const ink = (c: number) => { r = ((c >> 16) / 255) ** 2.2; gr = (((c >> 8) & 255) / 255) ** 2.2; bl = ((c & 255) / 255) ** 2.2; }, add = (i: number, k: number) => { light[i * 3] += r * k; light[i * 3 + 1] += gr * k; light[i * 3 + 2] += bl * k; };
  for (const l of lamps) { ink(l.color); const cx = l.px, cz = l.pz, [i0, i1, j0, j1] = box(cx, cz, l.reach); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.sqrt((x0 + (i + 0.5) * cell - cx) ** 2 + (z0 + (j + 0.5) * cell - cz) ** 2) / l.reach; if (d < 1) add(j * w + i, ((1 - d * d) ** 2 / (1 + d * d * l.fall)) * l.power * 2.1); } }
  for (const s of shines) { ink(s.color); const [i0, i1, j0, j1] = box(s.x, s.z, s.w + s.out), fx = Math.sin(s.yaw), fz = Math.cos(s.yaw); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = x0 + (i + 0.5) * cell - s.x, dz = z0 + (j + 0.5) * cell - s.z, out = dx * fx + dz * fz, side = Math.max(0, Math.abs(dx * fz - dz * fx) - s.w * 0.8); if (out < -0.8) continue; const k = (1 - out / s.out) * (1 - side / 3); if (k > 0 && side < 3 && out < s.out) add(j * w + i, k * k * s.power * 1.15); } }
  // Roofs last: they shelter. Drawn a little small, because reading between points spreads them again
  for (const b of plan.buildings.values()) { const top = b.baseY + b.floors * b.floorH - 0.35, [i0, i1, j0, j1] = box(b.x, b.z, Math.hypot(b.w, b.d) / 2), sn = Math.sin(b.yaw), cs = Math.cos(b.yaw), high = code(top); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = x0 + (i + 0.5) * cell - b.x, dz = z0 + (j + 0.5) * cell - b.z; if (Math.abs(dx * cs - dz * sn) < b.w / 2 - 0.62 && Math.abs(dx * sn + dz * cs) < b.d / 2 - 0.62) data[(j * w + i) * 4 + 3] = high; } }
  for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.min(255, Math.round(Math.sqrt(light[i * 3 + c] / PEAK) * 255));
  return { data, w, h, x0, z0, cell };
}
/** The same lookup on the processor, for sound and tests. */
export function sheltered(f: Field, x: number, y: number, z: number): boolean { const i = Math.floor((x - f.x0) / f.cell), j = Math.floor((z - f.z0) / f.cell); return i >= 0 && j >= 0 && i < f.w && j < f.h && y < (f.data[(j * f.w + i) * 4 + 3] * TOP) / 255 - DROP; }
export function brightness(f: Field, x: number, z: number): number { const i = Math.floor((x - f.x0) / f.cell), j = Math.floor((z - f.z0) / f.cell); return i >= 0 && j >= 0 && i < f.w && j < f.h ? (f.data[(j * f.w + i) * 4] / 255) ** 2 * PEAK : 0; }
