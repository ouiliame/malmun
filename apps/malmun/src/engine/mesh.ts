import * as THREE from 'three/webgpu';
const C = new THREE.Color();
/** Collects coloured faces into one geometry. Colours are plain hex; uv and cell are for the facade material. */
export class MeshMaker {
  p: number[] = []; n: number[] = []; c: number[] = []; u: number[] = []; w: number[] = []; i: number[] = [];
  /** Corners anticlockwise seen from the front. uv in metres. */
  quad(a: number[], b: number[], c: number[], d: number[], color: number, uv?: [number, number, number, number], cell: number[] = [3, 3, 0, 0]): this {
    const k = this.p.length / 3, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; C.setHex(color);
    for (const q of [a, b, c, d]) { this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.c.push(C.r, C.g, C.b); this.w.push(cell[0], cell[1], cell[2], cell[3]); }
    const [u0, v0, u1, v1] = uv ?? [0, 0, 1, 1]; this.u.push(u0, v0, u1, v0, u1, v1, u0, v1); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); return this;
  }
  tri(a: number[], b: number[], c: number[], color: number): this { return this.quad(a, b, c, c, color); }
  /** Box standing at y, turned by yaw. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, color: number, bottom = false): this {
    const s = Math.sin(yaw), c = Math.cos(yaw), P = (i: number, j: number, k: number) => [x + i * (w / 2) * c + k * (d / 2) * s, y + j * h, z - i * (w / 2) * s + k * (d / 2) * c];
    this.quad(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), color).quad(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), color).quad(P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), color).quad(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), color).quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), color);
    if (bottom) this.quad(P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1), color); return this;
  }
  /** Faceted blob for crowns and bushes. */
  blob(x: number, y: number, z: number, r: number, squash: number, color: number, seed = 0): this { const N = 6, R = [[0, -1], [0.8, -0.45], [1, 0.12], [0.68, 0.7], [0, 1]], at = (i: number, j: number) => { const a = ((i % N) / N) * 6.2832 + j * 0.4 + seed, k = 1 + 0.16 * Math.sin(i * 2.3 + j * 3.1 + seed * 7); return [x + Math.cos(a) * R[j][0] * r * k, y + R[j][1] * r * squash, z - Math.sin(a) * R[j][0] * r * k]; }; for (let j = 0; j < 4; j++) for (let i = 0; i < N; i++) this.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), color); return this; }
  build(material: THREE.Material, shadow = true): THREE.Mesh | null {
    if (!this.i.length) return null; const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('cell', f(this.w, 4)); g.setIndex(this.i); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material); m.castShadow = shadow; m.receiveShadow = true; return m;
  }
}
