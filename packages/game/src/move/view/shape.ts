import * as THREE from 'three/webgpu';
const C = new THREE.Color();
export type P3 = [number, number, number];
/** What a face lights up as: 1 headlamp, 2 tail lamp, 3 left and 4 right indicator, 5 always lit, 6 lit at night. */
export type Glow = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** Faces for vehicles and stations: hard or soft edges by angle, a colour each, a share of the paint colour, and lamps. Forward is +z, up +y, the driver's left +x. */
export class Shape {
  private f: { p: P3[]; c: number; t: number; g: number; k: number }[] = [];
  quad(a: P3, b: P3, c: P3, d: P3, color: number, tint = 0, glow: Glow = 0, shade = 1): this { this.f.push({ p: [a, b, c, d], c: color, t: tint, g: glow, k: shade }); return this; }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, tint = 0, glow: Glow = 0, skip = ''): this {
    const X = w / 2, Z = d / 2, a: P3 = [x - X, y, z + Z], b: P3 = [x + X, y, z + Z], c: P3 = [x + X, y + h, z + Z], e: P3 = [x - X, y + h, z + Z], A: P3 = [x - X, y, z - Z], B: P3 = [x + X, y, z - Z], D: P3 = [x + X, y + h, z - Z], E: P3 = [x - X, y + h, z - Z];
    if (!skip.includes('f')) this.quad(a, b, c, e, color, tint, glow); if (!skip.includes('b')) this.quad(B, A, E, D, color, tint, glow); if (!skip.includes('l')) this.quad(b, B, D, c, color, tint, glow); if (!skip.includes('r')) this.quad(A, a, e, E, color, tint, glow); if (!skip.includes('t')) this.quad(e, c, D, E, color, tint, glow); if (!skip.includes('d')) this.quad(A, B, b, a, color, tint, glow); return this;
  }
  tube(a: P3, b: P3, r: number, color: number, tint = 0, n = 6, glow: Glow = 0): this {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), v = d.clone().cross(u), at = (o: P3, i: number): P3 => { const t = (i / n) * Math.PI * 2, c = Math.cos(t) * r, s = Math.sin(t) * r; return [o[0] + u.x * c + v.x * s, o[1] + u.y * c + v.y * s, o[2] + u.z * c + v.z * s]; };
    for (let i = 0; i < n; i++) this.quad(at(a, i), at(a, i + 1), at(b, i + 1), at(b, i), color, tint, glow); return this;
  }
  /** Flat disc facing along x. */
  disc(x: number, y: number, z: number, r: number, color: number, face: 1 | -1, inner = 0, n = 16, glow: Glow = 0): this { for (let i = 0; i < n; i++) { const p = (q: number, k: number): P3 => { const t = (q / n) * Math.PI * 2 * -face; return [x, y + Math.sin(t) * k, z + Math.cos(t) * k]; }; this.quad(p(i, inner), p(i, r), p(i + 1, r), p(i + 1, inner), color, 0, glow); } return this; }
  wheel(x: number, y: number, z: number, r: number, w: number, rim: number, spokes = 5): this {
    const n = 18, p = (i: number, k: number, X: number): P3 => { const t = (i / n) * Math.PI * 2; return [X, y + Math.sin(t) * k, z + Math.cos(t) * k]; };
    for (let i = 0; i < n; i++) { this.quad(p(i, r, x - w / 2), p(i, r, x + w / 2), p(i + 1, r, x + w / 2), p(i + 1, r, x - w / 2), 0x1c1d1f); }
    for (const s of [1, -1] as const) { const X = x + (s * w) / 2; this.disc(X, y, z, r, 0x232427, s, r * 0.66, n); this.disc(X - s * 0.02, y, z, r * 0.67, 0x3a3d41, s, 0, n); for (let i = 0; i < spokes; i++) { const t = (i / spokes) * Math.PI * 2, a = t - 0.17, b = t + 0.17, q = (A: number, k: number): P3 => [X - s * 0.006, y + Math.sin(A) * k, z + Math.cos(A) * k]; if (s > 0) this.quad(q(b, r * 0.12), q(a, r * 0.12), q(a, r * 0.65), q(b, r * 0.65), rim); else this.quad(q(a, r * 0.12), q(b, r * 0.12), q(b, r * 0.65), q(a, r * 0.65), rim); } this.disc(X, y, z, r * 0.17, rim, s, 0, 8); } return this;
  }
  /** Skin over cross-sections from front to back. Each ring lists points from the keel up the left side to the ridge; the right side mirrors it. */
  loft(rings: P3[][], color: (i: number, j: number) => { c: number; t: number; g?: Glow } | null): this {
    for (let i = 1; i < rings.length; i++) for (let j = 1; j < rings[i].length; j++) { const k = color(i, j); if (!k) continue; const a = rings[i - 1][j - 1], b = rings[i][j - 1], c = rings[i][j], d = rings[i - 1][j], m = (p: P3): P3 => [-p[0], p[1], p[2]]; this.quad(a, b, c, d, k.c, k.t, k.g ?? 0); this.quad(m(b), m(a), m(d), m(c), k.c, k.t, k.g ?? 0); } return this;
  }
  cap(ring: P3[], front: boolean, color: number, tint: number): this { for (let j = 1; j < ring.length; j++) { const a = ring[j - 1], b = ring[j], A: P3 = [-a[0], a[1], a[2]], B: P3 = [-b[0], b[1], b[2]]; if (front) this.quad(A, a, b, B, color, tint); else this.quad(a, A, B, b, color, tint); } return this; }
  get empty() { return !this.f.length; }
  build(crease = 38): THREE.BufferGeometry {
    const key = (p: P3) => `${Math.round(p[0] * 500)},${Math.round(p[1] * 500)},${Math.round(p[2] * 500)}`, normals: THREE.Vector3[] = [], at = new Map<string, number[]>(), u = new THREE.Vector3(), v = new THREE.Vector3();
    this.f.forEach((f, i) => { const [a, b, c, d] = f.p; u.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); v.set(d[0] - b[0], d[1] - b[1], d[2] - b[2]); normals.push(u.clone().cross(v).normalize()); for (const p of f.p) { const k = key(p), l = at.get(k); if (l) l.push(i); else at.set(k, [i]); } });
    const N = this.f.length * 4, pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), tint = new Float32Array(N * 2), index: number[] = [], lim = Math.cos((crease * Math.PI) / 180); let k = 0; const n = new THREE.Vector3();
    this.f.forEach((f, i) => { const s = k; C.setHex(f.c); for (const p of f.p) { n.set(0, 0, 0); for (const o of at.get(key(p))!) if (normals[o].dot(normals[i]) > lim) n.add(normals[o]); n.normalize(); pos.set(p, k * 3); nor.set([n.x, n.y, n.z], k * 3); col.set([C.r * f.k, C.g * f.k, C.b * f.k], k * 3); tint.set([f.t, f.g], k * 2); k++; } index.push(s, s + 1, s + 2, s, s + 2, s + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('mark', new THREE.BufferAttribute(tint, 2)); g.setIndex(index); g.computeBoundingSphere(); return g;
  }
}
