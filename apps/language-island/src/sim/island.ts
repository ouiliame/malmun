// The shape of the land. Shared by walking, the tide and the drawing, so they can never disagree.
import type { WaterId } from "./language";
export type V2 = { x: number; z: number };
export const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (x: number, z: number, cx: number, cz: number, r: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));

export const STREAM: V2[] = [{ x: -5, z: -9 }, { x: 0, z: -9.5 }, { x: 7, z: -9 }, { x: 13, z: -5 }, { x: 19, z: -2 }, { x: 24, z: 4 }, { x: 29, z: 7 }, { x: 36, z: 9 }];
export const POOLS: (V2 & { r: number })[] = [{ x: -29.5, z: 8, r: 2.1 }, { x: -26.4, z: 11.6, r: 1.5 }, { x: -31, z: 12.4, r: 1.7 }, { x: -28.6, z: 4, r: 1.2 }];

/** Named only by what the water does there. */
export const WATERS: Record<"noa" | "tiki" | "luru" | "hasha", V2> = {
  noa: { x: -26.6, z: 8.8 }, tiki: { x: -4, z: -29 }, luru: { x: 28.6, z: 4.4 }, hasha: { x: 24, z: -20 },
};
export type ShoreId = keyof typeof WATERS;
/** Where a boat can come in at each of them. */
export const LANDINGS: Record<ShoreId, V2 & { a: number }> = {
  noa: { x: -36.5, z: 8.6, a: 0 }, tiki: { x: -4, z: -39, a: 1.57 }, luru: { x: 37.5, z: 5.5, a: 0 }, hasha: { x: 35, z: -15, a: 0.7 },
};
export const PLACES = {
  beach: { x: 2, z: 27 }, fire: { x: 0, z: 5 }, tree: { x: -11, z: 15 }, hill: { x: -13, z: -15 }, spring: { x: -5, z: -9 },
  ford: { x: 13, z: -5 }, pole: { x: -9, z: -6 }, wake: { x: -4.5, z: 29.5 },
  dig: { x: 21, z: -13 }, rope: { x: -7.6, z: 21.4 }, mend: { x: -0.1, z: 26.2 },
} as const;
export const HUTS = [{ x: -8.5, z: 1.5, a: 1.2 }, { x: -5.5, z: 11.5, a: 2.3 }, { x: 7, z: 11, a: -2.4 }, { x: 8.8, z: 1, a: -1.4 }];
export const TREES: (V2 & { s: number })[] = [
  { x: -11, z: 16.5, s: 1.5 }, { x: -18, z: 1, s: 1.1 }, { x: -20, z: -6, s: 1.2 }, { x: -7, z: -19, s: 1 }, { x: -17, z: -20, s: 0.9 }, { x: 4, z: -16, s: 1.15 },
  { x: 10, z: -14, s: 0.95 }, { x: 16, z: 7, s: 1.2 }, { x: 14, z: 14, s: 0.9 }, { x: -21, z: -13, s: 0.8 }, { x: 0, z: -20.5, s: 0.85 }, { x: 19, z: -9, s: 0.9 }, { x: -15, z: 9, s: 0.85 }, { x: -14, z: -5, s: 0.8 },
];
export const ROCKS: (V2 & { r: number; h: number })[] = [
  // the cave of dripping water: two jambs and a back wall; the lintel is drawn above them
  { x: -9.6, z: -30.4, r: 2.2, h: 5.2 }, { x: 0.6, z: -31, r: 2.2, h: 5.4 }, { x: 1.7, z: -24.6, r: 2, h: 5 }, { x: -2.6, z: -23.2, r: 2.4, h: 5.5 },
  // the breaking rocks
  { x: 27, z: -22.5, r: 1.8, h: 3.6 }, { x: 29.4, z: -19, r: 1.5, h: 2.6 }, { x: 24.6, z: -26, r: 1.4, h: 2.4 }, { x: 31, z: -23.6, r: 1.1, h: 1.8 }, { x: 20.5, z: -22.5, r: 1.3, h: 1.8 },
  // the shelf
  { x: -24, z: 3, r: 1.1, h: 1.2 }, { x: -32.5, z: 5.4, r: 0.9, h: 0.9 },
  { x: 15, z: 24, r: 1.3, h: 1.5 }, { x: -14, z: 26.5, r: 1, h: 1.1 },
];

const outline = (a: number) => 34 + 2.6 * Math.sin(2 * a + 0.7) + 2 * Math.sin(3 * a + 2.1) + 1.1 * Math.sin(5 * a + 0.4);
export function streamDist(x: number, z: number): number {
  let best = 1e9;
  for (let i = 0; i < STREAM.length - 1; i++) {
    const a = STREAM[i], b = STREAM[i + 1], dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - a.x - t * dx, z - a.z - t * dz));
  }
  return best;
}
export function land(x: number, z: number): number {
  const r = Math.hypot(x, z), d = outline(Math.atan2(z, x)) - r;
  let h = d < 0 ? Math.max(-4.5, d * 0.2) : d < 9 ? d * 0.17 : 1.53 + 1.3 * smooth(9, 17, d);
  const inland = smooth(2, 12, d);
  h += inland * (7.5 * bump(x, z, -13, -16, 9.5) + 2.2 * bump(x, z, 3, -18, 8) + 0.9 * bump(x, z, 17, 10, 7));
  h += 0.18 * Math.sin(x * 0.55 + 1) * Math.sin(z * 0.48) * inland;
  // village terrace
  const v = 1 - smooth(8, 14, Math.hypot(x, z - 5)); h = h * (1 - v) + 2.8 * v;
  // rock shelf that holds the pools
  const s = 1 - smooth(5.5, 8, Math.hypot(x + 29, z - 8.5)); h = h * (1 - s) + 0.72 * s;
  if (s > 0) for (const p of POOLS) h -= 0.5 * (1 - smooth(p.r * 0.5, p.r * 1.05, Math.hypot(x - p.x, z - p.z)));
  // floor of the cave, headland
  const c = 1 - smooth(4, 7, Math.hypot(x + 3.8, z + 29)); h = h * (1 - c) + 0.95 * c;
  const k = 1 - smooth(3.5, 6.5, Math.hypot(x - 23, z + 19)); h = h * (1 - k) + 1.35 * k;
  // the stream cuts its bed
  if (x > -8 && z > -13 && z < 13) h -= 0.55 * (1 - smooth(0.7, 2.1, streamDist(x, z))) * smooth(-3, 3, d);
  return h;
}
const SOLID = [...ROCKS.map((r) => ({ x: r.x, z: r.z, r: r.r * 0.95 })), ...HUTS.map((h) => ({ x: h.x, z: h.z, r: 1.9 })), ...TREES.map((t) => ({ x: t.x, z: t.z, r: 0.35 * t.s })), { x: PLACES.fire.x, z: PLACES.fire.z, r: 0.75 }];
/** Move, sliding along whatever is in the way. Returns the new position. */
export function step(p: V2, dx: number, dz: number, sea: number, body = 0.35): V2 {
  let x = p.x + dx, z = p.z + dz;
  for (let k = 0; k < 2; k++) for (const c of SOLID) {
    const ex = x - c.x, ez = z - c.z, d = Math.hypot(ex, ez), m = c.r + body;
    if (d < m && d > 1e-6) { x = c.x + (ex / d) * m; z = c.z + (ez / d) * m; }
  }
  const deep = (qx: number, qz: number) => land(qx, qz) < sea - 0.55 && land(qx, qz) < land(p.x, p.z);
  if (deep(x, z)) { if (!deep(p.x, z)) x = p.x; else if (!deep(x, p.z)) z = p.z; else { x = p.x; z = p.z; } }
  return { x, z };
}
export const atWater = (p: V2): WaterId | undefined => {
  if (dist(p, WATERS.tiki) < 4.6) return "tiki";
  if (POOLS.some((q) => dist(p, q) < q.r + 1.3)) return "noa";
  if (dist(p, WATERS.hasha) < 5.2) return "hasha";
  if (streamDist(p.x, p.z) < 2.3) return "luru";
};

// ---- walking routes: A* over one-metre cells, then the corners are pulled straight
const N = 88, H = N / 2, cell = (p: V2) => (Math.floor(p.z + H)) * N + Math.floor(p.x + H);
const mid = (c: number): V2 => ({ x: (c % N) - H + 0.5, z: Math.floor(c / N) - H + 0.5 });
const open = new Uint8Array(N * N);
for (let c = 0; c < N * N; c++) { const p = mid(c); open[c] = land(p.x, p.z) > -0.05 && SOLID.every((s) => dist(p, s) > s.r + 0.6) ? 1 : 0; }
const clear = (a: V2, b: V2) => { const n = Math.ceil(dist(a, b) / 0.45); for (let i = 1; i < n; i++) if (!open[cell({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n })]) return false; return true; };
const snap = (p: V2): number => { const c = cell(p); if (open[c]) return c; let best = c, bd = 1e9; for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) { const q = c + dx + dz * N; if (open[q]) { const d = dist(mid(q), p); if (d < bd) { bd = d; best = q; } } } return best; };
export function route(a: V2, b: V2): V2[] {
  if (clear(a, b)) return [b];
  const s = snap(a), g = snap(b), G = mid(g), cost = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1);
  const heap: [number, number][] = [[0, s]]; cost[s] = 0;
  while (heap.length) {
    const top = heap[0], last = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= last[0]) break; heap[i] = heap[k]; i = k; } heap[i] = last; }
    const c = top[1]; if (c === g) break;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const q = c + dx + dz * N; if (q === c || !open[q] || (dx && dz && (!open[c + dx] || !open[c + dz * N]))) continue;
      const w = cost[c] + Math.hypot(dx, dz); if (w >= cost[q]) continue;
      cost[q] = w; from[q] = c; const e: [number, number] = [w + dist(mid(q), G), q]; let i = heap.push(e) - 1; while (i) { const k = (i - 1) >> 1; if (heap[k][0] <= e[0]) break; heap[i] = heap[k]; i = k; } heap[i] = e;
    }
  }
  if (from[g] < 0) return [b];
  const path: V2[] = [b]; for (let c = g; c !== s && c >= 0; c = from[c]) path.unshift(mid(c));
  const out: V2[] = []; let at = a; for (let i = 0; i < path.length; ) { let j = path.length - 1; while (j > i && !clear(at, path[j])) j--; out.push(path[j]); at = path[j]; i = j + 1; }
  return out;
}
