import { clamp, Rng, type Furniture, type Interior, type Lang, type LocalText } from '../../core';
import { KINDS } from './catalog';
import type { Finish, Lamp, Side, Tone, Window } from './extend';
export interface R { x0: number; z0: number; x1: number; z1: number }
export interface Room extends R { id: string; kind: string; name: LocalText }
type Put = { w?: number; d?: number; h?: number; y?: number; look?: number; force?: boolean; uses?: string[] };
export const over = (a: R, b: R, pad = 0.004) => a.x0 < b.x1 - pad && a.x1 > b.x0 + pad && a.z0 < b.z1 - pad && a.z1 > b.z0 + pad;
/** Yaw of a thing standing against a wall and looking into the room. */
export const FACE: Record<Side, number> = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 };
const BODY = 0.24;

/** Floor plan under construction. Nothing solid is accepted if it would cut anyone off from a door, a seat or a counter. */
export class Draft {
  rooms: Room[] = []; walls: Interior['walls'] = []; furniture: Furniture[] = []; finish: Record<string, Finish> = {}; lamps: Lamp[] = []; gaps: R[] = []; windows: Window[] = []; keep: R[] = []; tone?: Tone;
  readonly cell: number; readonly nx: number; readonly nz: number; private block: Uint8Array; private seen: Uint8Array; private queue: Int32Array; private n = 0;
  constructor(readonly box: R, readonly lang: Lang, readonly rng: Rng, readonly height: number, readonly entry: { x: number; z: number }) {
    const w = box.x1 - box.x0, d = box.z1 - box.z0; this.cell = w * d > 220 ? 0.3 : 0.18; this.nx = Math.ceil(w / this.cell); this.nz = Math.ceil(d / this.cell); const N = this.nx * this.nz; this.block = new Uint8Array(N); this.seen = new Uint8Array(N); this.queue = new Int32Array(N);
  }
  get ko() { return this.lang === 'ko'; }
  room(id: string, kind: string, name: [string, string, string], r: R, finish: Finish): Room { const o: Room = { id, kind, name: { text: this.ko ? name[0] : name[2], en: name[1] }, x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1 }; this.rooms.push(o); this.finish[id] = finish; return o; }
  /** A wall along x or z with doorways; `at` is measured from its first end. */
  wall(x0: number, z0: number, x1: number, z1: number, openings: { at: number; w: number; h: number }[] = [], thick = 0.1): void {
    const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, ops = openings.filter(o => o.at - o.w / 2 > -0.01 && o.at + o.w / 2 < l + 0.01).sort((a, b) => a.at - b.at); this.walls.push({ x0, z0, x1, z1, thick, openings: ops });
    let s = 0; for (const o of [...ops, { at: l + 1, w: 2, h: 0 }]) { const e = Math.min(l, o.at - o.w / 2); if (e > s) this.mark(this.span(x0 + ux * s, z0 + uz * s, x0 + ux * e, z0 + uz * e, thick / 2), 1); s = o.at + o.w / 2; }
    for (const o of ops) { const cx = x0 + ux * o.at, cz = z0 + uz * o.at, t = o.w / 2, k = 0.55; this.keep.push(ux > 0.5 ? { x0: cx - t, x1: cx + t, z0: cz - k, z1: cz + k } : { x0: cx - k, x1: cx + k, z0: cz - t, z1: cz + t }); }
  }
  private span(x0: number, z0: number, x1: number, z1: number, p: number): R { return { x0: Math.min(x0, x1) - p, z0: Math.min(z0, z1) - p, x1: Math.max(x0, x1) + p, z1: Math.max(z0, z1) + p }; }
  private mark(r: R, by: number): void {
    const b = this.box, c = this.cell, i0 = Math.max(0, Math.ceil((r.x0 - BODY - b.x0) / c - 0.5)), i1 = Math.min(this.nx - 1, Math.floor((r.x1 + BODY - b.x0) / c - 0.5)), j0 = Math.max(0, Math.ceil((r.z0 - BODY - b.z0) / c - 0.5)), j1 = Math.min(this.nz - 1, Math.floor((r.z1 + BODY - b.z0) / c - 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.block[j * this.nx + i] += by;
  }
  private flood(): void {
    const { nx, nz, seen, queue, block } = this; seen.fill(0); const s = this.near(this.entry.x, this.entry.z, 0.9, false); if (s < 0) return; let a = 0, e = 0; queue[e++] = s; seen[s] = 1;
    while (a < e) { const q = queue[a++], i = q % nx, j = (q - i) / nx; if (i > 0 && !seen[q - 1] && !block[q - 1]) { seen[q - 1] = 1; queue[e++] = q - 1; } if (i < nx - 1 && !seen[q + 1] && !block[q + 1]) { seen[q + 1] = 1; queue[e++] = q + 1; } if (j > 0 && !seen[q - nx] && !block[q - nx]) { seen[q - nx] = 1; queue[e++] = q - nx; } if (j < nz - 1 && !seen[q + nx] && !block[q + nx]) { seen[q + nx] = 1; queue[e++] = q + nx; } }
  }
  /** Nearest open (and, if asked, reached) square within `max` metres; -1 when none. */
  near(x: number, z: number, max: number, reached: boolean): number {
    const c = this.cell, ci = (x - this.box.x0) / c - 0.5, cj = (z - this.box.z0) / c - 0.5, k = Math.ceil(max / c); let best = -1, d = max * max;
    for (let j = Math.max(0, Math.floor(cj) - k); j <= Math.min(this.nz - 1, Math.ceil(cj) + k); j++) for (let i = Math.max(0, Math.floor(ci) - k); i <= Math.min(this.nx - 1, Math.ceil(ci) + k); i++) { const q = j * this.nx + i; if (this.block[q] || (reached && !this.seen[q])) continue; const e = ((i - ci) ** 2 + (j - cj) ** 2) * c * c; if (e < d) { d = e; best = q; } }
    return best;
  }
  /** The nearest clear square one can really get out from, at most 3 m away, that passes a test. */
  standing(x: number, z: number, ok: (q: { x: number; z: number }) => boolean): { x: number; z: number } | null {
    this.flood(); const c = this.cell, l: { x: number; z: number; d: number }[] = []; for (let q = 0; q < this.block.length; q++) { if (this.block[q] || !this.seen[q]) continue; const i = q % this.nx, X = this.box.x0 + (i + 0.5) * c, Z = this.box.z0 + (Math.floor(q / this.nx) + 0.5) * c, d = Math.hypot(X - x, Z - z); if (d < 3) l.push({ x: X, z: Z, d }); }
    l.sort((a, b) => a.d - b.d); for (const q of l) if (ok(q)) return { x: q.x, z: q.z }; return l[0] ? { x: l[0].x, z: l[0].z } : null;
  }
  static rect(f: { x: number; z: number; yaw: number; w: number; d: number }): R { const t = Math.abs(Math.sin(f.yaw)) > 0.7, hx = (t ? f.d : f.w) / 2, hz = (t ? f.w : f.d) / 2; return { x0: f.x - hx, x1: f.x + hx, z0: f.z - hz, z1: f.z + hz }; }
  reaches(f: Furniture): boolean { const far = f.uses.includes('sit') || f.uses.includes('sleep'); return (!f.spot || (f.seats ?? [f.spot]).some(s => this.near(s.x, s.z, far ? 1.1 : 0.42, true) >= 0)) && (!f.behind || this.near(f.behind.x, f.behind.z, 0.42, true) >= 0); }
  put(room: R, kind: string, x: number, z: number, yaw: number, o: Put = {}): Furniture | null {
    const k = KINDS[kind]; if (!k) throw new Error(`No furniture '${kind}'`);
    const w = o.w ?? k.w, d = o.d ?? k.d, h = o.h ?? k.h, solid = k.flags.includes('s'), hangs = k.flags.includes('h'), flat = k.flags.includes('f'), s = Math.sin(yaw), c = Math.cos(yaw), P = (a: number, b: number) => ({ x: x + a * c + b * s, z: z - a * s + b * c });
    const f: Furniture = { id: `f${++this.n}`, kind, concept: k.concept, x, z, y: o.y ?? (hangs ? 1.5 - h / 2 + 0.1 : 0), yaw, w, d, h, uses: o.uses ?? k.uses, solid }, r = Draft.rect(f); if (o.look !== undefined) f.look = o.look; if (k.rest) f.rest = k.rest;
    if (r.x0 < room.x0 - 0.01 || r.x1 > room.x1 + 0.01 || r.z0 < room.z0 - 0.01 || r.z1 > room.z1 + 0.01) return null;
    if (!flat && !o.force) for (const e of this.furniture) {
      const e2 = KINDS[e.kind].flags; if (e2.includes('f')) continue; if (hangs !== e2.includes('h')) { if (hangs ? e.y + e.h > f.y && over(r, Draft.rect(e)) : f.y + h > e.y && over(r, Draft.rect(e))) return null; continue; }
      if (over(r, Draft.rect(e)) && !(!solid && e2.includes('t')) && !(solid && k.flags.includes('t') && !e.solid)) return null;
    }
    if (solid) for (const q of this.keep) if (over(r, q)) return null;
    if (hangs && this.walls.some(w => w.openings.length && over(this.span(w.x0, w.z0, w.x1, w.z1, 0.12), r) && w.openings.some(op => { const l = Math.hypot(w.x1 - w.x0, w.z1 - w.z0), cx = w.x0 + ((w.x1 - w.x0) / l) * op.at, cz = w.z0 + ((w.z1 - w.z0) / l) * op.at; return over(this.span(cx, cz, cx, cz, op.w / 2 + 0.05), r); }))) return null;
    if (f.uses.length) {
      if (k.flags.includes('c')) f.spot = { x, z, yaw };
      else if (k.flags.includes('m')) { const bed = f.uses.includes('sleep'), n = bed ? (w > 1.3 ? 2 : 1) : kind === 'pool' ? 4 : Math.max(1, Math.floor(w / 0.55)); f.seats = Array.from({ length: n }, (_, i) => kind === 'pool' ? { ...P((i % 2 ? 1 : -1) * w * 0.25, (i > 1 ? 1 : -1) * d * 0.22), yaw: yaw + (i > 1 ? Math.PI : 0) } : { ...P(((i + 0.5) / n - 0.5) * w, bed ? 0 : 0.04), yaw }); f.spot = f.seats[0]; }
      else f.spot = { ...P(0, d / 2 + 0.34), yaw: yaw + Math.PI };
      if (f.uses.includes('counter') && f.uses.includes('work')) f.behind = { ...P(0, -d / 2 - 0.34), yaw };
    }
    this.furniture.push(f); if (solid && !o.force) { this.mark(r, 1); this.flood(); if (!this.furniture.every(e => this.reaches(e))) { this.mark(r, -1); this.furniture.pop(); return null; } } else if (solid) this.mark(r, 1); else if (f.spot && !hangs) { if (!this.n || this.furniture.length === 1) this.flood(); else this.flood(); if (!this.reaches(f)) { this.furniture.pop(); return null; } }
    return f;
  }
  /** Stand something against a wall near position t (0..1 along it), sliding until it fits. Tall things leave windows free. */
  on(room: R, side: Side, kind: string, t = 0.5, o: Put & { off?: number } = {}): Furniture | null {
    const k = KINDS[kind], w = o.w ?? k.w, d = o.d ?? k.d, h = (o.h ?? k.h) + (o.y ?? 0), along = side === 'n' || side === 's', a = (along ? room.x0 : room.z0) + w / 2, b = (along ? room.x1 : room.z1) - w / 2, off = d / 2 + (o.off ?? 0) + (k.flags.includes('h') ? 0.01 : 0.02); if (b < a - 0.01) return null; const want = a + (b - a) * t;
    for (let i = 0; i < 60; i++) {
      const u = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.17; if (u < a - 0.001 || u > b + 0.001) { if (Math.ceil(i / 2) * 0.17 > b - a) return null; const c = clamp(u, a, b); if (Math.abs(c - u) > 0.17) continue; }
      const v = clamp(u, a, b), tall = (h > 1.05 || k.flags.includes('h')) && !o.force; if (tall && this.windows.some(q => q.side === side && Math.abs((along ? (side === 'n' ? room.z0 - this.box.z0 : room.z1 - this.box.z1) : side === 'w' ? room.x0 - this.box.x0 : room.x1 - this.box.x1)) < 0.05 && Math.abs(q.at - v) < (q.w + w) / 2 + 0.03)) continue;
      const f = this.put(room, kind, along ? v : side === 'w' ? room.x0 + off : room.x1 - off, along ? (side === 'n' ? room.z0 + off : room.z1 - off) : v, FACE[side], o); if (f) return f;
    }
    return null;
  }
  any(room: R, sides: Side[], kind: string, t = 0.5, o: Put & { off?: number } = {}): Furniture | null { for (const s of sides) { const f = this.on(room, s, kind, t, o); if (f) return f; } return null; }
  /** Things side by side without gaps, like a kitchen run. */
  run(room: R, side: Side, kinds: string[], from = 0): (Furniture | null)[] { const along = side === 'n' || side === 's', l = along ? room.x1 - room.x0 : room.z1 - room.z0; let u = from; return kinds.map(q => { const w = KINDS[q].w, f = u + w <= l + 0.01 ? this.on(room, side, q, l - w > 0.01 ? u / (l - w) : 0) : null; u += w; return f; }); }
  /** A table and chairs on its long sides. */
  set(room: R, x: number, z: number, yaw: number, table: string, chairs: string, n = 4, o: Put = {}): boolean {
    const t = this.put(room, table, x, z, yaw, o); if (!t) return false; const per = n <= 2 ? 1 : Math.ceil(n / 2), s = Math.sin(yaw), c = Math.cos(yaw), k = KINDS[chairs], gap = t.d / 2 + k.d / 2 - (k.flags.includes('c') && chairs !== 'cushion' ? 0.1 : -0.05);
    for (let i = 0; i < n; i++) { const sd = i % 2 ? 1 : -1, a = ((Math.floor(i / 2) + 0.5) / per - 0.5) * t.w, b = sd * gap; this.put(room, chairs, x + a * c + b * s, z - a * s + b * c, yaw + (sd > 0 ? Math.PI : 0)); } return true;
  }
  light(room: Room, kind: Lamp['kind'], color: number, power = 1, every = 4.2): void { const w = room.x1 - room.x0, d = room.z1 - room.z0, i = Math.max(1, Math.round(w / every)), j = Math.max(1, Math.round(d / every)); for (let a = 0; a < i; a++) for (let b = 0; b < j; b++) this.lamps.push({ x: room.x0 + ((a + 0.5) * w) / i, z: room.z0 + ((b + 0.5) * d) / j, y: this.height - (kind === 'panel' || kind === 'tube' ? 0.08 : 0.55), kind, color, power, room: room.id }); }
  drop(f: Furniture): void { const i = this.furniture.indexOf(f); if (i < 0) return; this.furniture.splice(i, 1); if (f.solid) this.mark(Draft.rect(f), -1); }
  /** Something this place cannot do without: tried along every wall, then again as the extras make room. */
  ensure(use: string, kinds: string[], rooms: Room[], o: Put & { off?: number } = {}): void {
    if (this.furniture.some(f => f.uses.includes(use))) return;
    const go = () => { for (const kind of kinds) for (const r of rooms) for (const s of ['n', 'w', 'e', 's'] as Side[]) for (const t of [0, 1, 0.5]) if (this.on(r, s, kind, t, o)) return true; return false; }; if (go()) return;
    for (const extra of ['plant', 'toy_box', 'bookshelf', 'armchair', 'floor_lamp', 'nightstand', 'dresser', 'drying_rack', 'bench', 'chair', 'desk', 'tv', 'low_table', 'sofa', 'wardrobe', 'shoe_shelf', 'coat_rack', 'washer', 'tub', 'worktop', 'mirror_station', 'barber_chair']) { const l = this.furniture.filter(f => f.kind === extra && !(this.furniture.filter(g => g.uses.includes('sit')).length <= 1 && f.uses.includes('sit'))); if (!l.length) continue; for (const f of l) this.drop(f); if (go()) return; }
  }
  /** Walking line between two points, straightened. */
  path(from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number }[] | null {
    this.flood(); const a = this.near(from.x, from.z, 2.6, true), b = this.near(to.x, to.z, 2.6, true); if (a < 0 || b < 0) return null; const { nx, nz, block } = this, prev = new Int32Array(nx * nz).fill(-1); this.queue[0] = b; prev[b] = b; let s = 0, e = 1;
    while (s < e && prev[a] < 0) { const q = this.queue[s++], i = q % nx, j = (q - i) / nx; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const u = i + di, v = j + dj, m = v * nx + u; if (u < 0 || v < 0 || u >= nx || v >= nz || prev[m] >= 0 || block[m] || (di && dj && (block[j * nx + u] || block[v * nx + i]))) continue; prev[m] = q; this.queue[e++] = m; } }
    if (prev[a] < 0) return null; const at = (q: number) => ({ x: this.box.x0 + ((q % nx) + 0.5) * this.cell, z: this.box.z0 + (Math.floor(q / nx) + 0.5) * this.cell }), all = [at(a)]; for (let q = a; q !== b; ) { q = prev[q]; all.push(at(q)); }
    const free = (p: { x: number; z: number }, q: { x: number; z: number }) => { const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / (this.cell * 0.5)); for (let i = 0; i <= n; i++) { const x = p.x + ((q.x - p.x) * i) / (n || 1), z = p.z + ((q.z - p.z) * i) / (n || 1), c = Math.floor((z - this.box.z0) / this.cell) * nx + Math.floor((x - this.box.x0) / this.cell); if (block[c]) return false; } return true; };
    const out = [{ x: from.x, z: from.z }]; let i = 0; while (i < all.length - 1) { let j = all.length - 1; while (j > i + 1 && !free(all[i], all[j])) j--; out.push(all[j]); i = j; } out.push({ x: to.x, z: to.z }); return out;
  }
}
