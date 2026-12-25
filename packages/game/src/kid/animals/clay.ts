import * as THREE from 'three/webgpu';

type V = [number, number, number];
/** A colour, or a colour that depends on where on the body one is: x, y, z in -1..1 of the shape. */
export type Hue = number | ((x: number, y: number, z: number) => number);
const C = new THREE.Color(), hue = (h: Hue, x: number, y: number, z: number) => (typeof h === 'number' ? h : h(x, y, z));
/** Two colours running into each other, so a white chest has a soft edge. */
export const blend = (a: number, b: number, t: number): number => new THREE.Color(a).lerp(C.setHex(b), t < 0 ? 0 : t > 1 ? 1 : t).getHex();

/** Round soft shapes with painted colours, merged into one mesh. For animals: everything that has a pulse. */
export class Clay {
  private p: number[] = []; private n: number[] = []; private c: number[] = []; private i: number[] = [];
  /** An egg. `shape` may push the surface about; turn it with rx, ry, rz. */
  egg(at: V, r: V, h: Hue, o: { rx?: number; ry?: number; rz?: number; seg?: number; shape?: (x: number, y: number, z: number) => V } = {}): this {
    const S = o.seg ?? 18, T = Math.max(6, Math.round(S * 0.7)), base = this.p.length / 3, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), v = new THREE.Vector3();
    for (let j = 0; j <= T; j++) for (let i = 0; i <= S; i++) { const a = (j / T) * Math.PI, b = (i / S) * Math.PI * 2, x = Math.sin(a) * Math.sin(b), y = Math.cos(a), z = Math.sin(a) * Math.cos(b), s = o.shape?.(x, y, z) ?? [1, 1, 1]; v.set(x * r[0] * s[0], y * r[1] * s[1], z * r[2] * s[2]).applyQuaternion(q); this.p.push(v.x + at[0], v.y + at[1], v.z + at[2]); v.set(x / r[0], y / r[1], z / r[2]).normalize().applyQuaternion(q); this.n.push(v.x, v.y, v.z); C.setHex(hue(h, x, y, z)); this.c.push(C.r, C.g, C.b); }
    for (let j = 0; j < T; j++) for (let i = 0; i < S; i++) { const k = base + j * (S + 1) + i; this.i.push(k, k + S + 1, k + 1, k + 1, k + S + 1, k + S + 2); } return this;
  }
  /** A limb through points, with its own thickness at each, round at both ends. */
  limb(pts: V[], rs: number[], h: number | number[], seg = 12): this {
    const at = (k: number) => new THREE.Vector3(...pts[k]);
    for (let k = 0; k < pts.length; k++) { const c = Array.isArray(h) ? h[k] : h; this.egg(pts[k], [rs[k], rs[k], rs[k]], c, { seg }); if (!k) continue; const a = at(k - 1), b = at(k), d = b.clone().sub(a), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), base = this.p.length / 3, v = new THREE.Vector3(), c0 = Array.isArray(h) ? h[k - 1] : h; for (let e = 0; e < 2; e++) for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2; v.set(Math.sin(t), 0, Math.cos(t)).applyQuaternion(q); this.n.push(v.x, v.y, v.z); const o = e ? b : a, r = rs[k - 1 + e]; this.p.push(o.x + v.x * r, o.y + v.y * r, o.z + v.z * r); C.setHex(e ? c : c0); this.c.push(C.r, C.g, C.b); } for (let i = 0; i < seg; i++) this.i.push(base + i, base + i + 1, base + seg + 1 + i, base + i + 1, base + seg + 2 + i, base + seg + 1 + i); }
    return this;
  }
  /** Upright round thing, for bowls and posts. */
  drum(x: number, y: number, z: number, r0: number, r1: number, h: number, color: number, seg = 24, lid = true): this {
    const base = this.p.length / 3, slope = (r0 - r1) / (h || 1), l = Math.hypot(1, slope); C.setHex(color); for (let e = 0; e < 2; e++) for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2, r = e ? r1 : r0; this.p.push(x + Math.sin(t) * r, y + e * h, z + Math.cos(t) * r); this.n.push(Math.sin(t) / l, slope / l, Math.cos(t) / l); this.c.push(C.r, C.g, C.b); } for (let i = 0; i < seg; i++) this.i.push(base + i, base + i + 1, base + seg + 1 + i, base + i + 1, base + seg + 2 + i, base + seg + 1 + i);
    if (lid) { const m = this.p.length / 3; this.p.push(x, y + h, z); this.n.push(0, 1, 0); this.c.push(C.r, C.g, C.b); for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2; this.p.push(x + Math.sin(t) * r1, y + h, z + Math.cos(t) * r1); this.n.push(0, 1, 0); this.c.push(C.r, C.g, C.b); } for (let i = 0; i < seg; i++) this.i.push(m, m + 1 + i, m + 2 + i); } return this;
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, yaw = 0): this {
    const s = Math.sin(yaw), c = Math.cos(yaw); C.setHex(color); const F: [V, V, V][] = [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]];
    for (const [n, u, v] of F) { const base = this.p.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lx = ((n[0] + u[0] * i + v[0] * j) * w) / 2, ly = ((n[1] + u[1] * i + v[1] * j) * h) / 2 + h / 2, lz = ((n[2] + u[2] * i + v[2] * j) * d) / 2; this.p.push(x + lx * c + lz * s, y + ly, z - lx * s + lz * c); this.n.push(n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c); this.c.push(C.r, C.g, C.b); } this.i.push(base, base + 1, base + 2, base, base + 2, base + 3); } return this;
  }
  mesh(m: THREE.Material): THREE.Mesh { const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.Float32BufferAttribute(a, n), k = this.p.length / 3; g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(new Array(k * 2).fill(0), 2)); g.setAttribute('cell', f(new Array(k * 4).fill(0), 4)); g.setIndex(this.i); g.computeBoundingSphere(); const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o; }
}
export type Paint = THREE.Material;
/** A joint: a group at a place, with something modelled on it. */
export function joint(into: THREE.Object3D, at: V, paint: Paint, make?: (c: Clay) => void): THREE.Group { const g = new THREE.Group(); g.position.set(...at); if (make) { const c = new Clay(); make(c); g.add(c.mesh(paint)); } into.add(g); return g; }
