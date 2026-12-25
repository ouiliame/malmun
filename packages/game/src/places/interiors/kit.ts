import * as THREE from 'three/webgpu';
/** Light reaching a point with a given normal: daylight, then lamplight as red, green, blue. */
export type Light = (x: number, y: number, z: number, nx: number, ny: number, nz: number, out: number[]) => void;
/** Surface patterns the room shader adds to the ones floors and walls use (see PAT in homes.ts). */
export const SURF = { grain: 15, weave: 16, steel: 17, viewZ: 20, viewX: 21, screen: 22, water: 23, text: 24 } as const;
export interface Opt { pat?: number; r?: number; emit?: number; yaw?: number; bottom?: boolean; lite?: boolean; tilt?: number; /** Of a light box, the far side is the one that is seen: goods on the other face of a shelf. */ far?: boolean }
const C = new THREE.Color(), tones = new Map<number, [number, number, number]>();
const rgb = (hex: number) => { let t = tones.get(hex); if (!t) { C.setHex(hex); tones.set(hex, (t = [C.r, C.g, C.b])); } return t; };
export const shade = (hex: number, k: number) => { const f = (s: number) => Math.max(0, Math.min(255, Math.round(((hex >> s) & 255) * k))); return (f(16) << 16) | (f(8) << 8) | f(0); };
/** Builds furniture from soft-edged boxes, turned legs and tubes, and stores baked light in every corner. */
export class Kit {
  p: number[] = []; n: number[] = []; c: number[] = []; s: number[] = []; l: number[] = []; i: number[] = []; q: number[] = [];
  /** Which part of the room this belongs to, for taking walls away; see cut.ts. */ piece = 0;
  private fx = 0; private fy = 0; private fz = 0; private fs = 0; private fc = 1; private o = [0, 0, 0, 0]; private low = 0;
  /** Hung on a wall: nothing is drawn behind, so a wall that is cut away leaves no floating backs. */
  hung = false;
  constructor(public light: Light) {}
  at(x: number, y: number, z: number, yaw: number, low = 0): this { this.fx = x; this.fy = y; this.fz = z; this.fs = Math.sin(yaw); this.fc = Math.cos(yaw); this.low = low; return this; }
  private vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, col: [number, number, number], u: number, v: number, pat: number, emit: number, o: number[], ao: number): number {
    const { p } = this, k = p.length / 3; p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); this.s.push(u, v, pat, emit); this.l.push(o[0] * ao, o[1] * ao, o[2] * ao, o[3] * ao); this.q.push(this.piece); return k;
  }
  /** Four corners in the current frame, anticlockwise from the front; normals may differ per corner. */
  face(q: number[][], col: number, o: Opt = {}, ns?: number[][], uv?: number[][]): this {
    const { fx, fy, fz, fs, fc } = this, w = q.map(a => [fx + a[0] * fc + a[2] * fs, fy + a[1], fz - a[0] * fs + a[2] * fc]), t = rgb(col); let N: number[][];
    if (ns) N = ns.map(a => [a[0] * fc + a[2] * fs, a[1], -a[0] * fs + a[2] * fc]); else { const [a, b, , d] = w, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], e = w[3] ?? w[2], vx = (d ?? e)[0] - a[0], vy = (d ?? e)[1] - a[1], vz = (d ?? e)[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1; const m = [nx / l, ny / l, nz / l]; N = [m, m, m, m]; }
    const big = !o.lite && ( Math.hypot(w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]) > 0.7 || (ns !== undefined && Math.hypot(w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]) > 0.09)), id: number[] = []; if (!big) { const m = w.reduce((a, b) => [a[0] + b[0] / w.length, a[1] + b[1] / w.length, a[2] + b[2] / w.length], [0, 0, 0]); this.light(m[0] + N[0][0] * 0.02, m[1], m[2] + N[0][2] * 0.02, N[0][0], N[0][1], N[0][2], this.o); }
    for (let k = 0; k < w.length; k++) { const a = w[k], n = N[k]; if (big) this.light(a[0], a[1], a[2], n[0], n[1], n[2], this.o); const h = a[1] - this.low, ao = n[1] > 0.6 ? 1 : 0.62 + 0.38 * Math.min(1, h / 0.55); id.push(this.vert(a[0], a[1], a[2], n[0], n[1], n[2], t, uv ? uv[k][0] : q[k][0] + q[k][2], uv ? uv[k][1] : Math.abs(n[1]) > 0.6 ? q[k][2] : q[k][1], o.pat ?? 0, o.emit ?? 0, this.o, ao)); }
    this.i.push(id[0], id[1], id[2]); if (id.length > 3) this.i.push(id[0], id[2], id[3]); return this;
  }
  /** A box standing at y, centred on x and z; r softens its edges. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, o: Opt = {}): this {
    const s = Math.sin(o.yaw ?? 0), c = Math.cos(o.yaw ?? 0), ts = Math.sin(o.tilt ?? 0), tc = Math.cos(o.tilt ?? 0), r = this.hung ? 0 : Math.min(o.r ?? 0, w * 0.45, h * 0.45, d * 0.45), X = w / 2, Y = h / 2, Z = d / 2, T = (a: number, b: number, e: number) => { const y1 = b * tc - e * ts, z1 = b * ts + e * tc; return [x + a * c + z1 * s, y + Y + y1, z - a * s + z1 * c]; }, D = (a: number, b: number, e: number) => { const y1 = b * tc - e * ts, z1 = b * ts + e * tc; return [a * c + z1 * s, y1, -a * s + z1 * c]; };
    const sides: [number, number][] = o.bottom ? [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]] : o.lite ? [[0, 1], [0, -1], [1, 1], [2, o.far ? -1 : 1]] : [[0, 1], [0, -1], [1, 1], [2, 1], [2, -1]], H = [X, Y, Z];
    for (const [ax, sg] of sides) { if (this.hung && ax === 2 && sg < 0) continue; const u = (ax + 1) % 3, v = (ax + 2) % 3, P = (i: number, j: number) => { const q = [0, 0, 0]; q[ax] = sg * H[ax]; q[u] = i * (H[u] - r); q[v] = j * (H[v] - r); return T(q[0], q[1], q[2]); }, uv = (i: number, j: number) => { const a = i * H[u], b = j * H[v]; return ax === 1 ? (w > d ? [b, a] : [a, b]) : ax === 0 ? (o.pat === SURF.grain && h > d ? [a, b] : [b, a]) : (o.pat === SURF.grain && h > w ? [b, a] : [a, b]); }; const l = sg > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[-1, -1], [-1, 1], [1, 1], [1, -1]]; this.face(l.map(([i, j]) => P(i, j)), col, o, undefined, l.map(([i, j]) => uv(i, j))); }
    if (r > 0 && !this.hung) {
      const ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      for (let a = 0; a < 3; a++) for (const su of [-1, 1]) for (const sv of [-1, 1]) { const u = (a + 1) % 3, v = (a + 2) % 3; if (u === 1 && su < 0 && !o.bottom && y < 0.01) continue; if (v === 1 && sv < 0 && !o.bottom && y < 0.01) continue; const P = (e: number, on: number) => { const q = [0, 0, 0]; q[a] = e * (H[a] - r); q[u] = su * (on === u ? H[u] : H[u] - r); q[v] = sv * (on === v ? H[v] : H[v] - r); return T(q[0], q[1], q[2]); }, nu = D(ax[u][0] * su, ax[u][1] * su, ax[u][2] * su), nv = D(ax[v][0] * sv, ax[v][1] * sv, ax[v][2] * sv), l = [P(-1, u), P(1, u), P(1, v), P(-1, v)], m = [nu, nu, nv, nv]; if (su * sv < 0) this.face(l, col, o, m); else this.face([l[3], l[2], l[1], l[0]], col, o, [m[3], m[2], m[1], m[0]]); }
      for (const i of [-1, 1]) for (const k of [-1, 1]) { const A = T(i * X, Y - r, k * (Z - r)), B = T(i * (X - r), Y, k * (Z - r)), E = T(i * (X - r), Y - r, k * Z), n = [D(i, 0, 0), D(0, 1, 0), D(0, 0, k)]; if (i * k > 0) this.face([A, B, E], col, o, n); else this.face([E, B, A], col, o, [n[2], n[1], n[0]]); }
    }
    return this;
  }
  /** Turned shape: [radius, height] pairs from the bottom up. */
  turn(x: number, y: number, z: number, prof: [number, number][], col: number, o: Opt & { seg?: number; flat?: boolean } = {}): this {
    const N = o.seg ?? 10; for (let j = 0; j < prof.length - 1; j++) { const [r0, h0] = prof[j], [r1, h1] = prof[j + 1]; if (Math.abs(r0 - r1) < 1e-5 && Math.abs(h0 - h1) < 1e-5) continue; const l = Math.hypot(h1 - h0, r0 - r1) || 1, ny = (r0 - r1) / l, nr = (h1 - h0) / l; for (let i = 0; i < N; i++) { const a = (i / N) * 6.28318, b = ((i + 1) / N) * 6.28318, P = (t: number, r: number, h: number) => [x + Math.cos(t) * r, y + h, z - Math.sin(t) * r], M = (t: number) => [Math.cos(t) * nr, ny, -Math.sin(t) * nr]; this.face([P(a, r0, h0), P(b, r0, h0), P(b, r1, h1), P(a, r1, h1)], col, o, [M(a), M(b), M(b), M(a)], /* A flat top is one slab, not a fan. */ Math.abs(h1 - h0) < 1e-4 ? [[a, r0], [b, r0], [b, r1], [a, r1]].map(([t, r]) => [x + Math.cos(t) * r, z + Math.sin(t) * r]) : [[a * 0.2, h0], [b * 0.2, h0], [b * 0.2, h1], [a * 0.2, h1]]); } } return this;
  }
  tube(x: number, y: number, z: number, r: number, h: number, col: number, o: Opt & { seg?: number; r1?: number } = {}): this { const q = o.r1 ?? r; return this.turn(x, y, z, [[r, 0], [q, h], [0, h]], col, o); }
  /** Thin rod between two points. */
  rod(a: number[], b: number[], t: number, col: number, o: Opt = {}): this { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1, u = Math.abs(dy) / l > 0.9 ? [1, 0, 0] : [0, 1, 0], sx = (dy * u[2] - dz * u[1]) / l, sy = (dz * u[0] - dx * u[2]) / l, sz = (dx * u[1] - dy * u[0]) / l, m = Math.hypot(sx, sy, sz), e = [(sx / m) * t, (sy / m) * t, (sz / m) * t], f = [((dy * e[2] - dz * e[1]) / l), ((dz * e[0] - dx * e[2]) / l), ((dx * e[1] - dy * e[0]) / l)], P = (q: number[], i: number, j: number) => [q[0] + e[0] * i + f[0] * j, q[1] + e[1] * i + f[1] * j, q[2] + e[2] * i + f[2] * j]; for (const [i, j, k, n] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) this.face([P(a, i, j), P(b, i, j), P(b, k, n), P(a, k, n)], col, { ...o, lite: true }); return this; }
  build(m: THREE.Material): THREE.Mesh | null { if (!this.i.length) return null; const g = new THREE.BufferGeometry(), f = (a: number[], k: number) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('surf', f(this.s, 4)); g.setAttribute('glow', f(this.l, 4)); g.setAttribute('piece', f(this.q, 1)); g.setIndex(this.i); g.computeBoundingSphere(); return new THREE.Mesh(g, m); }
}
