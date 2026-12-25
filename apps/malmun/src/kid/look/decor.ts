import type { Group, Material, Mesh } from 'three/webgpu';
import { Rng, type Interior, type PlaceId, type Sim } from '../../core';
import { Kit, shade } from '../../places/interiors/kit';
import { baker } from '../../places/interiors/shell';

/** What makes rooms a child's own: cut paper on the walls, drawings, bunting, a mobile. All of it is one mesh to a place, lit by the same lamps and windows as the room. */
type Side = 'n' | 's' | 'w' | 'e'; type Room = Interior['rooms'][number]; type P2 = [number, number];
const PAPER = 0xfff6df, INK = 0x24413f, RED = 0xd9563a, GOLD = 0xf2b53c, SEA = 0x3f8c96, LEAF = 0x6fa06a, MINT = 0xbfdcc6, PINK = 0xf0b2a6, PLUM = 0x7c5a78, SKY = 0xa9d3dc;
const YAW: Record<Side, number> = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 };

/** One wall as a sheet of paper: u runs to the right as you face it, v up from the floor. */
class Sheet {
  readonly w: number; private x: number; private z: number;
  constructor(private k: Kit, private side: Side, r: { x0: number; z0: number; x1: number; z1: number }, private gaps: [number, number][] = []) {
    const al = side === 'n' || side === 's'; this.w = al ? r.x1 - r.x0 : r.z1 - r.z0; [this.x, this.z] = side === 'n' ? [r.x0, r.z0] : side === 's' ? [r.x1, r.z1] : side === 'w' ? [r.x0, r.z1] : [r.x1, r.z0];
  }
  /** Where a coordinate of the building falls on this sheet. */
  static along(side: Side, r: { x0: number; z0: number; x1: number; z1: number }, at: number): number { return side === 'n' ? at - r.x0 : side === 's' ? r.x1 - at : side === 'w' ? r.z1 - at : at - r.z0; }
  private go(): void { this.k.at(this.x, 0, this.z, YAW[this.side], -9); }
  /** Convex, anticlockwise. */
  poly(l: P2[], col: number, layer = 1): this { this.go(); const z = 0.006 + layer * 0.004; for (let i = 1; i + 1 < l.length; i++) this.k.face([[...l[0], z], [...l[i], z], [...l[i + 1], z]], col, { lite: true }); return this; }
  rect(u: number, v: number, w: number, h: number, col: number, layer = 1, tilt = 0): this { const c = Math.cos(tilt), s = Math.sin(tilt); return this.poly(([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as P2[]).map(([a, b]): P2 => [u + a * c - b * s, v + a * s + b * c]), col, layer); }
  disc(u: number, v: number, r: number, col: number, layer = 1, flat = 1, n = 14): this { return this.poly(Array.from({ length: n }, (_, i): P2 => [u + Math.cos((i / n) * 6.2832) * r, v + Math.sin((i / n) * 6.2832) * r * flat]), col, layer); }
  star(u: number, v: number, r: number, col: number, layer = 1): this { for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i * 6.2832) / 5, p = (t: number, q: number): P2 => [u + Math.cos(t) * q, v + Math.sin(t) * q]; this.poly([[u, v], p(a - 0.628, r * 0.45), p(a, r), p(a + 0.628, r * 0.45)], col, layer); } return this; }
  line(a: P2, b: P2, t: number, col: number, layer = 1): this { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, x = (-dy / l) * t / 2, y = (dx / l) * t / 2; return this.poly([[a[0] - x, a[1] - y], [b[0] - x, b[1] - y], [b[0] + x, b[1] + y], [a[0] + x, a[1] + y]], col, layer); }
  /** A torn strip of paper along the foot of the wall, leaving out doors. */
  hills(top: (u: number) => number, col: number, layer: number, from = 0.1): this { const n = Math.max(2, Math.round(this.w / 0.14)); for (let i = 0; i < n; i++) { const a = (i / n) * this.w, b = ((i + 1) / n) * this.w, m = (a + b) / 2; if (this.gaps.some(g => m > g[0] - 0.06 && m < g[1] + 0.06)) continue; const z = 0.006 + layer * 0.004, up = [0, 0, 1]; this.go(); this.k.face([[a, from, z], [b, from, z], [b, Math.max(from, top(b)), z], [a, Math.max(from, top(a)), z]], col, {}, [up, up, up, up]); } return this; }
}

/** What five-year-olds draw, on a sheet stuck up with tape. */
function drawing(s: Sheet, u: number, v: number, w: number, r: Rng, what = r.int(0, 5)): void {
  const h = w * 0.74, t = r.range(-0.07, 0.07), q = (a: number, b: number): P2 => [u + (a * Math.cos(t) - b * Math.sin(t)) * w, v + (a * Math.sin(t) + b * Math.cos(t)) * w], bar = (a: P2, b: P2, k: number, c: number, l = 3) => s.line(q(...a), q(...b), k * w, c, l), dot = (a: number, b: number, k: number, c: number, l = 3, f = 1) => s.disc(...q(a, b), k * w, c, l, f, 10);
  s.rect(u, v - 0.006, w + 0.012, h + 0.012, 0xcbbfa6, 1, t).rect(u, v, w, h, r.pick([PAPER, 0xfdfbf2, 0xf7efda]), 2, t); s.rect(...q(0, 0.37), w * 0.2, 0.024, r.pick([MINT, PINK, GOLD]), 6, t + 0.05);
  const sun = () => { dot(0.34, 0.22, 0.075, RED); for (let i = 0; i < 7; i++) { const a = i * 0.9; bar([0.34 + Math.cos(a) * 0.1, 0.22 + Math.sin(a) * 0.1], [0.34 + Math.cos(a) * 0.14, 0.22 + Math.sin(a) * 0.14], 0.014, RED); } }, man = (x: number, k: number, c: number) => { bar([x, -0.06 * k - 0.1], [x, 0.06 * k - 0.1], 0.1 * k, c); dot(x, 0.13 * k - 0.1, 0.07 * k, 0xf2c7a5, 4); dot(x, 0.165 * k - 0.1, 0.07 * k, INK, 3); for (const e of [-1, 1]) { bar([x + e * 0.03 * k, -0.06 * k - 0.1], [x + e * 0.045 * k, -0.18 * k - 0.1], 0.022, INK); bar([x + e * 0.04 * k, 0.03 * k - 0.1], [x + e * 0.13 * k, -0.02 * k - 0.1], 0.02, c); dot(x + e * 0.024 * k, 0.13 * k - 0.1, 0.011, INK, 5); } };
  if (what === 0) { man(-0.3, 1.35, SEA); man(-0.06, 1.25, RED); man(0.14, 0.75, GOLD); man(0.32, 1.1, PLUM); bar([-0.47, -0.32], [0.47, -0.32], 0.05, LEAF); }
  else if (what === 1) { sun(); s.poly([q(-0.3, -0.22), q(0.06, -0.22), q(0.06, 0.06), q(-0.3, 0.06)], GOLD, 3).poly([q(-0.36, 0.06), q(0.12, 0.06), q(-0.12, 0.25)], RED, 3); s.rect(...q(-0.12, -0.13), w * 0.09, w * 0.18, SEA, 4, t); bar([-0.47, -0.25], [0.47, -0.25], 0.05, LEAF); dot(0.3, -0.16, 0.05, PINK); bar([0.3, -0.24], [0.3, -0.18], 0.02, LEAF); }
  else if (what === 2) { dot(-0.02, -0.06, 0.17, GOLD, 3, 0.7); dot(0.2, 0.08, 0.1, GOLD); dot(0.17, 0.12, 0.012, INK, 5); dot(0.24, 0.12, 0.012, INK, 5); dot(0.215, 0.07, 0.02, INK, 5); for (const x of [-0.13, -0.06, 0.05, 0.12]) bar([x, -0.14], [x, -0.29], 0.035, GOLD); bar([-0.17, 0], [-0.29, 0.13], 0.03, GOLD); bar([0.13, 0.15], [0.1, 0.24], 0.04, 0xa9672c); }
  else if (what === 3) { s.poly([q(-0.5, -0.37), q(0.5, -0.37), q(0.5, -0.08), q(-0.5, -0.08)], SEA, 3).poly([q(-0.2, -0.16), q(0.16, -0.16), q(0.24, -0.02), q(-0.28, -0.02)], RED, 4).poly([q(0, 0.02), q(0.2, 0.02), q(0, 0.27)], GOLD, 4); bar([-0.02, -0.02], [-0.02, 0.28], 0.016, INK, 5); sun(); }
  else if (what === 4) { for (const [i, c] of [RED, GOLD, LEAF, SEA].entries()) for (let j = 0; j < 9; j++) { const a = 0.15 + (j / 9) * 2.84, b = 0.15 + ((j + 1) / 9) * 2.84, R = 0.38 - i * 0.055; bar([Math.cos(a) * R, Math.sin(a) * R - 0.18], [Math.cos(b) * R, Math.sin(b) * R - 0.18], 0.05, c); } dot(-0.33, -0.24, 0.08, SKY, 4, 0.7); dot(0.33, -0.24, 0.08, SKY, 4, 0.7); }
  else { dot(0, -0.02, 0.2, LEAF, 3, 0.62); dot(-0.22, 0.02, 0.07, LEAF); dot(-0.24, 0.04, 0.012, INK, 5); for (const x of [-0.1, 0.1]) dot(x, -0.13, 0.05, LEAF); for (const [x, y] of [[-0.08, 0], [0.04, 0.03], [0.1, -0.06], [-0.01, -0.07]]) dot(x, y, 0.035, GOLD, 5); }
}
/** A photograph of somebody, seen from too far down to tell whom. */
function photo(s: Sheet, u: number, v: number, w: number, h: number, r: Rng, n = 1): void { s.rect(u, v, w, h, 0x8a5a38, 1).rect(u, v, w - 0.04, h - 0.04, PAPER, 2).rect(u, v, w - 0.09, h - 0.09, r.pick([SKY, MINT, 0xe8cfa6]), 3); for (let i = 0; i < n; i++) { const x = u + (n > 1 ? (i / (n - 1) - 0.5) * (w - 0.24) : 0), k = Math.min(0.09, (h - 0.12) * 0.24), y = v - h * 0.06 + (i % 2) * 0.02; s.poly([[x - k * 1.25, v - h / 2 + 0.05], [x + k * 1.25, v - h / 2 + 0.05], [x + k * 0.8, y - k * 0.7], [x - k * 0.8, y - k * 0.7]], r.pick([RED, SEA, PLUM, 0xe9dcc3]), 4).disc(x, y + k * 0.28, k * 0.98, 0x2c2220, 4).disc(x, y, k * 0.82, 0xf0c5a4, 5); } }
const FLAGS = [RED, GOLD, SEA, PAPER, LEAF, PINK];
/** Bunting from one point to another, hanging a little. */
function bunting(k: Kit, a: number[], b: number[], n: number, sag = 0.16, big = 1): void { const at = (t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t]; k.at(0, 0, 0, 0, -9); for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n), e = 0.14, l = [p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e, p[2] + (q[2] - p[2]) * e], m = [p[0] + (q[0] - p[0]) * (1 - e), p[1] + (q[1] - p[1]) * (1 - e), p[2] + (q[2] - p[2]) * (1 - e)], d = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.15 * big, (p[2] + q[2]) / 2], c = FLAGS[i % FLAGS.length]; k.rod(p, q, 0.003, 0x8d8a80); k.face([l, d, m], c, { lite: true }); k.face([m, d, l], shade(c, 0.92), { lite: true }); } }

/** Doors and windows on this side of a room, as stretches of its sheet. */
function gapsOf(it: Interior, r: Room, side: Side, tall = 0.5): [number, number][] {
  const out: [number, number][] = [], al = side === 'n' || side === 's', at = side === 'n' ? r.z0 : side === 's' ? r.z1 : side === 'w' ? r.x0 : r.x1, add = (c: number, w: number) => { const u = Sheet.along(side, r, c); out.push([u - w / 2, u + w / 2]); };
  for (const w of it.walls) { const along = Math.abs(w.x1 - w.x0) > Math.abs(w.z1 - w.z0); if (along !== al || Math.abs((al ? w.z0 : w.x0) - at) > 0.16) continue; const from = al ? w.x0 : w.z0, dir = Math.sign(al ? w.x1 - w.x0 : w.z1 - w.z0) || 1; for (const o of w.openings) add(from + dir * o.at, o.w + 0.16); }
  for (const w of it.windows ?? []) if (w.room === r.id && w.side === side && w.y0 < tall) add(w.at, w.w + 0.2); return out;
}
/** Free stretches of wall between doors, windows and tall furniture, at the height of a picture. */
export function spans(it: Interior, r: Room, side: Side, need = 0.4, from = 1.05): [number, number][] {
  const al = side === 'n' || side === 's', len = al ? r.x1 - r.x0 : r.z1 - r.z0, busy = [...gapsOf(it, r, side, 2)], at = side === 'n' ? r.z0 : side === 's' ? r.z1 : side === 'w' ? r.x0 : r.x1;
  for (const f of it.furniture) { if (f.y + f.h < from) continue; const s = Math.abs(Math.sin(f.yaw)) > 0.7, hx = (s ? f.d : f.w) / 2, hz = (s ? f.w : f.d) / 2, near = Math.abs((al ? f.z : f.x) - at) - (al ? hz : hx); if (near > 0.3 || f.x < r.x0 - 0.1 || f.x > r.x1 + 0.1 || f.z < r.z0 - 0.1 || f.z > r.z1 + 0.1) continue; const u = Sheet.along(side, r, al ? f.x : f.z), h = al ? hx : hz; busy.push([u - h - 0.06, u + h + 0.06]); }
  busy.sort((a, b) => a[0] - b[0]); const out: [number, number][] = []; let x = 0.1; for (const [a, b] of busy) { if (a - x >= need) out.push([x, a]); x = Math.max(x, b); } if (len - 0.1 - x >= need) out.push([x, len - 0.1]); return out;
}
const inside = (r: { x0: number; z0: number; x1: number; z1: number }, d = 0.02) => ({ x0: r.x0 + d, z0: r.z0 + d, x1: r.x1 - d, z1: r.z1 - d });

/** The child's own room: hills, sea and weather in torn paper all the way round, stars, a mobile, last week's drawings. */
function myRoom(k: Kit, it: Interior, r: Room, rng: Rng): void {
  const R = r, sides: Side[] = ['n', 'e', 's', 'w']; let turn = 0;
  for (const side of sides) { const s = new Sheet(k, side, R, gapsOf(it, R, side)), a = turn; turn += s.w; const wave = (u: number, f: number, p: number) => Math.sin((a + u) * f + p);
    s.hills(u => 0.98 + wave(u, 1.3, 0.4) * 0.16 + wave(u, 2.9, 1) * 0.05, MINT, 0).hills(u => 0.72 + wave(u, 1.7, 2.4) * 0.15, 0x9cc6a4, 1).hills(u => 0.42 + wave(u, 2.3, 4) * 0.1, LEAF, 2);
    for (const [x0, x1] of spans(it, R, side, 0.5, 1.7)) { const w = x1 - x0, m = (x0 + x1) / 2, y = 1.95 + rng.range(-0.05, 0.15); if (w > 0.7) { for (const [dx, dy, q] of [[-0.17, 0, 0.1], [0, 0.05, 0.14], [0.17, 0, 0.11]]) s.disc(m + dx, y + dy, q, 0xffffff, 1); s.rect(m, y - 0.05, 0.4, 0.1, 0xffffff, 1); } }
  }
  // Sun over the bed, whale by the door, and a wall of drawings wherever there is room.
  for (const side of sides) for (const [a, b] of spans(it, R, side, 0.34)) { const s = new Sheet(k, side, R); let u = a + 0.22; while (u + 0.18 < b) { drawing(s, u, 1.42 + rng.range(-0.05, 0.07), 0.29, rng); u += 0.4; } }
  const cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2, H = it.height; bunting(k, [R.x0 + 0.05, H - 0.32, R.z1 - 0.06], [R.x1 - 0.05, H - 0.32, R.z0 + 0.06], 15, 0.2);
  // A mobile of paper birds and a moon.
  const mx = cx + 0.75, mz = cz - 0.35, top = H - 0.42; k.at(mx, 0, mz, 0.5, -9).rod([0, H, 0], [0, top, 0], 0.004, 0x8d8a80).rod([-0.34, top, 0], [0.34, top, 0], 0.007, 0xb98a55).rod([0, top, -0.26], [0, top, 0.26], 0.007, 0xb98a55);
  const both = (l: number[][], c: number) => { k.face(l, c, { lite: true }); k.face([...l].reverse(), shade(c, 0.86), { lite: true }); };
  for (const [x, z, l, c] of [[-0.33, 0, 0.24, RED], [0.33, 0, 0.32, SEA], [0, -0.25, 0.4, GOLD], [0, 0.25, 0.2, PINK]] as const) { const y = top - l; k.rod([x, top, z], [x, y, z], 0.002, 0x8d8a80); both([[x - 0.12, y + 0.03, z], [x, y - 0.045, z], [x + 0.1, y + 0.02, z]], c); for (const e of [1, -1]) both([[x - 0.035, y + 0.01, z], [x + 0.05, y + 0.012, z], [x - 0.01, y + 0.075, z + e * 0.12]], shade(c, 1.12)); }
}
/** Marks on the wall by a door: how tall, and when. */
function ruler(s: Sheet, u: number): void { s.rect(u, 0.86, 0.17, 1.4, GOLD, 1); for (let i = 0; i < 14; i++) s.rect(u + 0.085 - (i % 5 ? 0.02 : 0.035), 0.25 + i * 0.1, i % 5 ? 0.04 : 0.07, 0.008, INK, 2); s.disc(u, 1.62, 0.13, GOLD, 1).disc(u - 0.09, 1.72, 0.045, GOLD, 1).disc(u + 0.09, 1.72, 0.045, GOLD, 1).disc(u - 0.045, 1.64, 0.013, INK, 3).disc(u + 0.045, 1.64, 0.013, INK, 3).disc(u, 1.595, 0.035, PAPER, 2, 0.7); for (const [y, c] of [[0.74, SEA], [0.88, RED], [0.97, SEA], [1.05, RED]] as const) s.rect(u - 0.035, y, 0.09, 0.014, c, 3); }

function home(k: Kit, it: Interior, mine: Room | null, light: ReturnType<typeof baker>, rng: Rng): void {
  for (const r of it.rooms) { light.room(r.id); const i = inside(r, 0.004), S = (side: Side) => new Sheet(k, side, i);
    if (r === mine) { myRoom(k, it, { ...r, ...i }, rng); continue; }
    if (r.kind === 'hall') { let marked = false; for (const side of ['n', 's'] as const) { const s = S(side); for (const [a, b] of spans(it, r, side, 0.36, 1.2)) { if (!marked) { ruler(s, a + 0.2); marked = true; continue; } const m = (a + b) / 2; if (b - a > 1.1) { photo(s, m - 0.32, 1.42, 0.34, 0.44, rng); photo(s, m + 0.14, 1.5, 0.46, 0.34, rng, 3); } else photo(s, m, 1.45, 0.3, 0.38, rng, 1 + rng.int(0, 1)); } } }
    else if (r.kind === 'kitchen') { for (const side of ['e', 'w', 's'] as const) { const s = S(side), l = spans(it, r, side, 0.45, 1.2); if (l[0]) { const m = (l[0][0] + l[0][1]) / 2; if (side === 'e') { // A calendar with today's page showing, and a shelf of bowls.
          s.rect(m, 1.62, 0.38, 0.5, 0xffffff, 1).rect(m, 1.81, 0.38, 0.12, RED, 2); for (let a = 0; a < 7; a++) for (let b = 0; b < 4; b++) s.rect(m - 0.147 + a * 0.049, 1.69 - b * 0.07, 0.022, 0.026, a === 0 ? RED : INK, 2); s.disc(m + 0.05, 1.62, 0.028, GOLD, 3); } else drawing(s, m, 1.32, 0.32, rng, side === 'w' ? 0 : 1); } }
      const f = it.furniture.find(f => f.kind === 'fridge' && f.x > r.x0 && f.x < r.x1 && f.z > r.z0 && f.z < r.z1); if (f) { const y = Math.abs(Math.sin(f.yaw)) > 0.7, hw = f.w / 2, hd = f.d / 2 + 0.012, door = new Sheet(k, Math.sin(f.yaw) > 0.7 ? 'w' : Math.sin(f.yaw) < -0.7 ? 'e' : 'n', y ? { x0: f.x + hd, x1: f.x - hd, z0: f.z - hw, z1: f.z + hw } : { x0: f.x - hw, x1: f.x + hw, z0: f.z + hd, z1: f.z }); drawing(door, f.w * 0.36, 1.02, 0.3, rng, 2); drawing(door, f.w * 0.62, 1.42, 0.25, rng, 4); for (const [u, v, c] of [[0.2, 0.76, RED], [0.5, 0.7, GOLD], [0.3, 1.62, SEA], [0.56, 1.14, LEAF]] as const) door.disc(u * f.w * 1.3, v, 0.026, c, 7); } }
    else if (r.kind === 'living' || r.kind === 'livingroom') { const s = S('w'); for (const [a, b] of spans(it, r, 'n', 0.6, 1.2).slice(0, 2)) { const n = S('n'), m = (a + b) / 2; photo(n, m - 0.02, 1.58, Math.min(0.9, b - a - 0.15), 0.6, rng, 5); } for (const [a, b] of spans(it, r, 'w', 0.5, 1.3).slice(0, 1)) drawing(s, (a + b) / 2, 1.5, 0.34, rng, 3); }
    else if (r.kind === 'entry') { for (const side of ['w', 'e'] as const) for (const [a, b] of spans(it, r, side, 0.9, 1.1).slice(0, 1)) { const s = S(side), m = (a + b) / 2; if (side === 'w') { drawing(s, m - 0.3, 1.5, 0.36, rng, 1); drawing(s, m + 0.22, 1.44, 0.34, rng, 3); } else photo(s, m, 1.6, 0.62, 0.46, rng, 4); } }
    else if (r.kind === 'bathroom') { for (const side of ['e', 'n', 's'] as const) for (const [a, b] of spans(it, r, side, 0.5, 1.6).slice(0, 1)) { const s = S(side), m = (a + b) / 2; s.disc(m, 1.5, 0.1, GOLD, 1).disc(m + 0.1, 1.6, 0.065, GOLD, 1).poly([[m + 0.15, 1.6], [m + 0.21, 1.585], [m + 0.15, 1.57]], RED, 2).disc(m + 0.115, 1.615, 0.01, INK, 3); for (let q = 0; q < 5; q++) s.disc(m - 0.25 + q * 0.13, 1.35 + (q % 2) * 0.03, 0.05, SKY, 1, 0.6); } } }
}
/** The kindergarten: hills right round, trees between the windows, flags overhead, everybody's drawings. */
function nursery(k: Kit, it: Interior, light: ReturnType<typeof baker>, rng: Rng): void {
  for (const r of it.rooms) { light.room(r.id); const i = { ...r, ...inside(r, 0.004) }; let turn = 0; const long = Math.max(r.x1 - r.x0, r.z1 - r.z0);
    for (const side of ['n', 'e', 's', 'w'] as Side[]) { const s = new Sheet(k, side, i, gapsOf(it, r, side)), a = turn; turn += s.w; s.hills(u => 0.5 + Math.sin((a + u) * 0.9) * 0.12 + Math.sin((a + u) * 2.3) * 0.04, MINT, 0).hills(u => 0.3 + Math.sin((a + u) * 1.4 + 2) * 0.09, 0x9cc6a4, 1);
      for (const [x0, x1] of spans(it, r, side, 0.5, 0.9)) { let u = x0 + 0.32; const w = x1 - x0; if (w > 1.6) { const m = x0 + 0.6; s.poly([[m - 0.09, 0.2], [m + 0.09, 0.2], [m + 0.05, 1.3], [m - 0.05, 1.3]], 0xa9764a, 2); for (const [dx, dy, q] of [[0, 1.75, 0.36], [-0.3, 1.5, 0.27], [0.31, 1.52, 0.26], [0.05, 1.35, 0.25]]) s.disc(m + dx, dy, q, dx > 0.2 ? 0x8fbf7a : LEAF, 3); for (let q = 0; q < 7; q++) s.disc(m + rng.range(-0.4, 0.42), rng.range(1.3, 1.95), 0.045, rng.pick([RED, GOLD, PINK]), 4); u = x0 + 1.45; } while (u + 0.25 < x1) { drawing(s, u, 1.2 + rng.range(-0.04, 0.05), 0.4, rng); if (rng.chance(0.75)) drawing(s, u + 0.02, 1.62 + rng.range(-0.04, 0.05), 0.38, rng); u += 0.52; } } }
    if (long > 5) { const H = it.height - 0.12, n = Math.max(1, Math.round(long / 4.5)), al = r.x1 - r.x0 > r.z1 - r.z0; for (let q = 0; q < n; q++) { const t = (q + 0.5) / n, x = r.x0 + (r.x1 - r.x0) * t, z = r.z0 + (r.z1 - r.z0) * t; if (al) bunting(k, [x - 1.4, H, r.z0 + 0.06], [x + 1.4, H, r.z1 - 0.06], 24, 0.34, 1.25); else bunting(k, [r.x0 + 0.06, H, z - 1.4], [r.x1 - 0.06, H, z + 1.4], 24, 0.34, 1.25); } } }
}

interface Live { group: Group; body: Mesh | null }
/** Hangs the paper in the family's house and the kindergarten when they are drawn. */
export function decorate(sim: Sim): (live: Map<PlaceId, Live>) => void {
  const H = sim.service('house'), hung = new WeakMap<Group, Mesh>();
  return live => { for (const id of [H.home, H.kindergarten]) { const l = live.get(id); if (!l?.body) continue; let m = hung.get(l.group); if (!m) { const it = sim.service('interiors').of(id)!, light = baker(it), k = new Kit(light.light), rng = Rng.of(`paper/${id}`), mid = H.room('mine'), mine = mid && id === H.home ? it.rooms.find(r => { const c = H.roomAt({ ...worldOf(sim, id, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2), y: it.floorY + 0.5 }); return c === 'mine'; }) ?? null : null; if (id === H.home) home(k, it, mine, light, rng); else nursery(k, it, light, rng); const made = k.build(l.body.material as Material); if (!made) continue; m = made; m.name = 'paper'; m.layers.mask = l.body.layers.mask; l.group.add(m); hung.set(l.group, m); } m.material = l.body.material; m.layers.mask = l.body.layers.mask; } };
}
const worldOf = (sim: Sim, id: PlaceId, x: number, z: number) => { const b = sim.plan.buildings.get(sim.place(id).building!)!, c = Math.cos(b.yaw), s = Math.sin(b.yaw); return { x: b.x + x * c + z * s, z: b.z - x * s + z * c }; };
