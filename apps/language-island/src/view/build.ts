// Everything solid: land, huts, trees, rocks, the boat, things you can carry, and the peg people. All of it is made here in code.
import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { HUTS, PLACES, POOLS, ROCKS, STREAM, TREES, WATERS, dist, land, streamDist } from "../sim/island";
import type { Actor, Item, Who, World } from "../sim/world";
import { INK, U, col, ink } from "./ink";

type G = THREE.BufferGeometry;
let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
/** Give a geometry one ink (or an ink per point), ready to merge. */
export function dye(g: G, c: string | ((p: THREE.Vector3) => string)): G {
  const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute("uv"); const p = n.attributes.position, a = new Float32Array(p.count * 3), v = new THREE.Vector3(), w = new THREE.Vector3(), k = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) { v.set(0, 0, 0); let lo = 1e9, hi = -1e9; for (let j = 0; j < 3; j++) { v.add(w.fromBufferAttribute(p, i + j)); lo = Math.min(lo, w.y); hi = Math.max(hi, w.y); } v.divideScalar(3).setY((lo + hi) / 2); k.set(typeof c === "string" ? c : c(v)); for (let j = 0; j < 3; j++) k.toArray(a, (i + j) * 3); }
  n.setAttribute("color", new THREE.BufferAttribute(a, 3)); return n;
}
const at = (g: G, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1): G => { const k = typeof s === "number" ? [s, s, s] : s; return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(k[0], k[1], k[2]))); };
const merge = (l: G[]) => mergeGeometries(l.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!["position", "normal", "color"].includes(k)) n.deleteAttribute(k); return n; }), false)!;
/** Rounded where it is round, sharp where it is cut. */
const smooth = (g: G, angle = 0.9): G => toCreasedNormals(g, angle);
const n3 = (x: number, y: number, z: number) => { const h = (a: number, b: number, c: number) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); }, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), l = (a: number, b: number, t: number) => a + (b - a) * t, q = (k: number) => l(l(h(X, Y, Z + k), h(X + 1, Y, Z + k), u), l(h(X, Y + 1, Z + k), h(X + 1, Y + 1, Z + k), u), v); return l(q(0), q(1), w) - 0.5; };
/** A lump worn into shape: pushed in and out by smooth noise, never by jitter. */
const worn = (detail: number, k: number, freq: number, id: number): G => { const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 1 + k * n3(x * freq + id * 3.1, y * freq + id, z * freq) + k * 0.4 * n3(x * freq * 2.3 + id, y * freq * 2.3, z * freq * 2.3); p.setXYZ(i, x * d, y * d, z * d); } return g; };
/** A turned body coloured in clean bands, each decided at the middle of its row. */
function turned(prof: number[][], segs: number, c: (p: THREE.Vector3) => string, step = 0.026): G {
  const pts: THREE.Vector2[] = []; for (let i = 0; i < prof.length - 1; i++) { const [x0, y0] = prof[i], [x1, y1] = prof[i + 1], n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step)); for (let k = 0; k < n; k++) pts.push(new THREE.Vector2(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n)); } pts.push(new THREE.Vector2(...(prof[prof.length - 1] as [number, number])));
  const g = new THREE.LatheGeometry(pts, segs).toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3), k = new THREE.Color(), v = new THREE.Vector3(); g.deleteAttribute("uv");
  for (let i = 0; i < p.count; i += 3) { let lo = 9, hi = -9, x = 0, z = 0; for (let j = 0; j < 3; j++) { lo = Math.min(lo, p.getY(i + j)); hi = Math.max(hi, p.getY(i + j)); x += p.getX(i + j); z += p.getZ(i + j); } const a = (Math.floor((Math.atan2(x, z) / (Math.PI * 2)) * segs + segs) + 0.5) / segs * Math.PI * 2; k.set(c(v.set(Math.sin(a), (lo + hi) / 2, Math.cos(a)))); for (let j = 0; j < 3; j++) k.toArray(col, (i + j) * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g;
}
const mesh = (g: G, m: THREE.Material, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };

function terrain() {
  const N = 116, S = 47, pos: number[] = [], cols: number[] = [], P: THREE.Vector3[] = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const fine = 0.32, x = ((i + (rnd() - 0.5) * fine) / N) * 2 * S - S, z = ((j + (rnd() - 0.5) * fine) / N) * 2 * S - S; P.push(new THREE.Vector3(x, land(x, z), z)); }
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3) => { pos.push(...a.toArray(), ...b.toArray(), ...d.toArray()); for (let k = 0; k < 9; k++) cols.push(1); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = P[j * (N + 1) + i], b = P[j * (N + 1) + i + 1], d = P[(j + 1) * (N + 1) + i], e = P[(j + 1) * (N + 1) + i + 1]; if ((i + j) % 2) { tri(a, d, b); tri(b, d, e); } else { tri(a, d, e); tri(a, e, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3)); const nor = new Float32Array(pos.length), v = new THREE.Vector3(), e = 0.45; for (let i = 0; i < pos.length; i += 3) { const x = pos[i], z = pos[i + 2]; v.set(land(x - e, z) - land(x + e, z), 2 * e, land(x, z - e) - land(x, z + e)).normalize().toArray(nor, i); } g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return mesh(g, ink({ land: true }), false);
}

function hut(h: { x: number; z: number; a: number }): { g: G; lamp: THREE.Vector3 } {
  const y = land(h.x, h.z) - 0.1, a = Math.atan2(PLACES.fire.x - h.x, PLACES.fire.z - h.z), L: G[] = [];
  L.push(at(dye(new THREE.CylinderGeometry(1.62, 1.75, 1.7, 28, 6), (p) => (p.y < -0.5 ? "#8a6b52" : "#f0e1c0")), 0, 0.85, 0));
  for (let i = 0; i < 9; i++) { const q = (i / 9) * Math.PI * 2 + 0.35; L.push(at(dye(new THREE.CylinderGeometry(0.07, 0.08, 1.8, 5), INK.woodd), Math.sin(q) * 1.72, 0.9, Math.cos(q) * 1.72)); }
  // thatch in four courses, each with a ragged lower edge hanging over the next
  for (let c = 0; c < 4; c++) { const r0 = 2.8 - c * 0.66, r1 = r0 - 0.98, y0 = 1.62 + c * 0.4, N = 44, P = (k: number, up: number) => { const q = (k / N) * Math.PI * 2, rag = (k % 2 ? 0.09 : 0) + n3(k * 0.7, c * 3.3, h.x) * 0.16, r = up ? Math.max(0.05, r1) : r0 + rag; return [Math.sin(q) * r, up ? y0 + 0.62 : y0 - rag * 0.7, Math.cos(q) * r]; }, pos: number[] = []; for (let k = 0; k < N; k++) { const A = P(k, 0), B = P((k + 1) % N, 0), C = P(k, 1), D = P((k + 1) % N, 1), I = [B[0] * 0.8, B[1] + 0.05, B[2] * 0.8], J = [A[0] * 0.8, A[1] + 0.05, A[2] * 0.8]; pos.push(...A, ...B, ...D, ...A, ...D, ...C, ...A, ...J, ...B, ...B, ...J, ...I); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); L.push(dye(g, c % 2 ? "#cfa552" : INK.straw)); }
  L.push(at(dye(new THREE.ConeGeometry(0.5, 0.6, 14), "#a97f3e"), 0, 3.42, 0));
  L.push(at(dye(new THREE.BoxGeometry(0.95, 1.35, 0.25), "#2a2f4d"), 0, 0.68, 1.6)); L.push(at(dye(new THREE.BoxGeometry(1.2, 0.14, 0.4), INK.woodd), 0, 1.42, 1.66));
  L.push(at(dye(new THREE.BoxGeometry(1.7, 0.06, 1), "#b9a765"), 0, 0.13, 2.75)); // mat
  const g = merge(L); at(g, h.x, y, h.z, 0, a); const lamp = new THREE.Vector3(1.25, 1.62, 2.25).applyAxisAngle(new THREE.Vector3(0, 1, 0), a).add(new THREE.Vector3(h.x, y, h.z)); return { g, lamp };
}
function tree(t: { x: number; z: number; s: number }, i: number): G {
  const y = land(t.x, t.z) - 0.1, L: G[] = [], fruit = i === 0, lean = (rnd() - 0.5) * 1.2, H = fruit ? 1.7 : 2.8 + rnd() * 1.2; let px = 0, py = 0;
  for (let k = 0; k < 4; k++) { const nx = px + lean * 0.4 * Math.sin(k * 1.4 + 0.6), ny = py + H / 4, len = Math.hypot(nx - px, ny - py), r = 0.24 - k * 0.04; L.push(at(dye(new THREE.CylinderGeometry(r * 0.82, r, len * 1.12, 12), k % 2 ? "#6d4c3c" : "#7d5a45"), (px + nx) / 2, (py + ny) / 2, 0, 0, 0, -Math.atan2(nx - px, ny - py))); px = nx; py = ny; }
  const pads = fruit ? 5 : 6;
  for (let k = 0; k < pads; k++) { const a = k * 2.4, r = fruit ? 0.9 : 1.05 - k * 0.12, w = fruit ? 1.05 : 1.35 - k * 0.13, yy = fruit ? H + (k % 2) * 0.55 : H * 0.62 + k * 0.42; L.push(at(dye(worn(3, 0.5, 1.7, i * 7 + k), (p) => (p.y > 0.3 + Math.sin(Math.atan2(p.z, p.x) * 7) * 0.09 ? (fruit ? "#7fa65a" : "#47806a") : fruit ? "#5f8a4c" : INK.pine)), px * 0.7 + Math.cos(a) * r, yy, Math.sin(a) * r, 0, a, 0, [w, fruit ? 0.7 : 0.42, w * 0.9])); }
  if (fruit) for (let k = 0; k < 11; k++) { const a = k * 1.9; L.push(at(dye(new THREE.IcosahedronGeometry(0.13, 2), INK.red), px * 0.7 + Math.cos(a) * 1.65, H + 0.05 + ((k * 7) % 5) * 0.17, Math.sin(a) * 1.6)); }
  return at(merge(L), t.x, y, t.z, 0, rnd() * 6, 0, t.s);
}
const rock = (r: { x: number; z: number; r: number; h: number }): G => at(dye(worn(5, 0.62, 1.35, r.x * 1.7 + r.z), (p) => (p.y > 0.42 + Math.sin(Math.atan2(p.z, p.x) * 5 + r.x) * 0.1 ? "#9599aa" : INK.rock)), r.x, land(r.x, r.z) + r.h * 0.32, r.z, 0, r.x * 1.3, 0, [r.r * 1.12, r.h * 0.72, r.r * 1.12]);

function hull(): G {
  const S = 18, R = 10, L = 2.5, pos: number[] = [], cols: number[] = [], k = new THREE.Color(), pt = (i: number, j: number, inset = 0) => { const u = (i / S) * 2 - 1, w = (1.05 - inset) * Math.pow(1 - Math.pow(Math.abs(u), 2.4), 0.75) + 0.02, a = (j / R) * Math.PI, sheer = 0.62 + 0.62 * Math.pow(Math.abs(u), 2.6); return [Math.cos(a) * w, -Math.sin(a) * (0.62 - inset) * (1 - 0.5 * u * u) + sheer * (1 - Math.sin(a)) - 0.05 * 0, u * L] as const; };
  const quad = (a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], ink?: string) => { pos.push(...a, ...b, ...c, ...c, ...b, ...d); const y = (a[1] + b[1] + c[1] + d[1]) / 4; k.set(ink ?? (Math.sin(y * 16) > 0 ? "#b98250" : INK.wood)); for (let i = 0; i < 6; i++) cols.push(k.r, k.g, k.b); };
  for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const strake = j < 1 || j > R - 2 ? INK.red : undefined; quad(pt(i, j), pt(i + 1, j), pt(i, j + 1), pt(i + 1, j + 1), strake); quad(pt(i, j + 1, 0.12), pt(i + 1, j + 1, 0.12), pt(i, j, 0.12), pt(i + 1, j, 0.12), "#8f6240"); }
  for (let i = 0; i < S; i++) for (const j of [0, R]) j ? quad(pt(i, j), pt(i + 1, j), pt(i, j, 0.12), pt(i + 1, j, 0.12), INK.red) : quad(pt(i, j, 0.12), pt(i + 1, j, 0.12), pt(i, j), pt(i + 1, j), INK.red);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3)); const h = g;
  const floor = Array.from({ length: 11 }, (_, i) => { const u = (i - 5) / 5.6; return at(dye(new THREE.BoxGeometry(2 * 0.93 * Math.pow(1 - Math.pow(Math.abs(u), 2.4), 0.75), 0.06, 0.43), i % 2 ? "#8a5d3e" : "#946544"), 0, 0.16 + 0.25 * Math.pow(Math.abs(u), 3), u * L); });
  return merge([h, ...floor, at(dye(new THREE.BoxGeometry(1.75, 0.08, 0.4), INK.woodd), 0, 0.42, 0.75), at(dye(new THREE.BoxGeometry(1.7, 0.08, 0.4), INK.woodd), 0, 0.42, -0.95)]);
}

// ------------------------------------------------------------------ people
interface Look { h: number; w: number; body: (p: THREE.Vector3) => string; hair: string; hat?: "straw" | "bun" | "band" | "scarf" | "leaf" | "hood" | "tuft"; pitch: number }
const near = (v: number, c: number, w: number) => Math.abs(v - c) < w;
export const LOOKS: Record<Exclude<Who, "bird">, Look> = {
  player: { h: 1, w: 1, hair: "#f6ecd4", hat: "hood", pitch: 0, body: (p) => (p.y > 0.62 ? INK.yellow : p.y < 0.17 ? "#d9ccb0" : INK.white) },
  pim: { h: 0.72, w: 0.95, hair: "#3a2b3a", hat: "leaf", pitch: 1.5, body: (p) => (Math.sin(p.y * 24) > 0.72 ? INK.white : INK.red) },
  ore: { h: 1.02, w: 1.05, hair: "#4a3a34", hat: "straw", pitch: 0.82, body: (p) => (near(p.y, 0.45, 0.06) ? "#5a3f2d" : p.y < 0.24 ? "#a8752f" : INK.ochre) },
  tam: { h: 1.26, w: 1.3, hair: "#23233a", hat: "tuft", pitch: 0.62, body: (p) => (near(p.y, 0.5, 0.05) || near(p.y, 0.34, 0.03) ? INK.white : INK.indigo) },
  hesh: { h: 0.88, w: 1, hair: "#ece7e4", hat: "bun", pitch: 0.95, body: (p) => (Math.sin(Math.atan2(p.x, p.z) * 7) > 0.35 ? "#7d6c9c" : "#93809f") },
  iso: { h: 1.08, w: 0.86, hair: "#6d3a2c", hat: "scarf", pitch: 1.18, body: (p) => (Math.sin(p.y * 26 + Math.sin(Math.atan2(p.x, p.z) * 6) * 1.8) > 0.5 ? "#e9dfc4" : INK.teal) },
  bua: { h: 0.98, w: 1.16, hair: "#30303c", hat: "band", pitch: 1.02, body: (p) => (Math.sin(p.y * 30) > 0 ? INK.white : "#4a78a8") },
};
export class Doll {
  root = new THREE.Group(); hip = new THREE.Group(); head = new THREE.Group(); arms: THREE.Group[] = []; feet: THREE.Mesh[] = []; hold = new THREE.Group(); private t = Math.random() * 9; private walk = 0; private lean = 0; talk = 0; y = 0;
  constructor(public id: Exclude<Who, "bird">, m: THREE.Material) {
    const L = LOOKS[id], W = L.w;
    const prof = [[0.02, 0], [0.31, 0.02], [0.335, 0.12], [0.3, 0.35], [0.25, 0.55], [0.17, 0.7], [0.02, 0.74]].map(([x, y]) => [x * W, y]);
    const body = [turned(prof, 28, L.body)];
    if (id === "player") body.push(at(dye(new THREE.BoxGeometry(0.13, 0.42, 0.04), INK.yellow), 0.1, 0.46, -0.3, 0.2, 0, 0.12));
    this.hip.add(mesh(smooth(merge(body), 1.2), m));
    const H: G[] = [at(dye(new THREE.IcosahedronGeometry(0.31, 5), INK.skin), 0, 0.26, 0, 0, 0, 0, [1, 0.95, 0.96])];
    for (const s of [-1, 1]) { H.push(at(dye(new THREE.IcosahedronGeometry(0.042, 1), "#1d2140"), s * 0.115, 0.27, 0.283, 0, 0, 0, [0.85, 1.35, 0.5])); H.push(at(dye(new THREE.IcosahedronGeometry(0.05, 1), "#e29a78"), s * 0.19, 0.19, 0.225, 0, 0, 0, [1, 0.6, 0.5])); }
    const cap = (r: number, c: string, y = 0.29, th = 1.75) => at(dye(new THREE.SphereGeometry(r, 26, 12, 0, Math.PI * 2, 0, th), c), 0, y, -0.035, -0.32);
    if (L.hat !== "hood") H.push(cap(0.325, L.hair, 0.28, 1.45));
    if (L.hat === "hood") { H.push(cap(0.355, L.hair, 0.27, 1.75)); H.push(at(dye(new THREE.ConeGeometry(0.14, 0.28, 7), L.hair), 0, 0.57, -0.17, -0.8)); }
    if (L.hat === "straw") H.push(at(dye(new THREE.ConeGeometry(0.62, 0.3, 26, 4), (p) => (Math.abs(p.y) < 0.035 ? "#c9a052" : INK.straw)), 0, 0.56, 0, -0.06));
    if (L.hat === "bun") H.push(at(dye(new THREE.IcosahedronGeometry(0.15, 3), L.hair), 0, 0.62, -0.1));
    if (L.hat === "band") { H.push(at(dye(new THREE.CylinderGeometry(0.33, 0.33, 0.08, 26, 1, true), INK.red), 0, 0.41, -0.01, -0.15)); H.push(at(dye(new THREE.BoxGeometry(0.06, 0.24, 0.03), INK.red), 0.05, 0.33, -0.36, 0.4)); }
    if (L.hat === "scarf") { H.push(at(dye(new THREE.CapsuleGeometry(0.12, 0.42, 5, 14), L.hair), 0, 0.02, -0.29, 0.15)); H.push(at(dye(new THREE.IcosahedronGeometry(0.06, 0), INK.yellow), 0.2, 0.46, 0.13)); }
    if (L.hat === "leaf") for (const s of [-1, 1]) H.push(at(dye(new THREE.ConeGeometry(0.075, 0.3, 5), s > 0 ? "#6f9a4a" : "#88b05a"), s * 0.07, 0.68, 0, 0, 0, -s * 0.5));
    if (L.hat === "tuft") for (let k = -1; k < 2; k++) H.push(at(dye(new THREE.ConeGeometry(0.09, 0.22, 5), L.hair), k * 0.12, 0.6, -0.04, 0, 0, -k * 0.35));
    this.head.position.y = 0.72; this.head.add(mesh(smooth(merge(H), 1), m)); this.hip.add(this.head);
    for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.235 * W, 0.6, 0); a.add(mesh(merge([at(dye(new THREE.CapsuleGeometry(0.062, 0.26, 4, 10), (p) => (p.y < -0.09 ? INK.skin : L.body(new THREE.Vector3(0, 0.3, 1)))), 0, -0.17, 0)]), m)); this.arms.push(a); this.hip.add(a); const f = mesh(dye(new THREE.IcosahedronGeometry(0.105, 2), "#4a3b46"), m); f.scale.set(0.9, 0.7, 1.35); this.feet.push(f); this.root.add(f); }
    if (id === "hesh") { this.arms[1].add(mesh(at(dye(new THREE.CylinderGeometry(0.03, 0.035, 1.25, 5), INK.woodd), 0.05, -0.3, 0.1), m)); }
    this.hold.position.set(0, 0.42, 0.42); this.hip.add(this.hold); this.root.add(this.hip); this.root.scale.setScalar(1.12 * L.h); this.root.scale.x *= 1; 
  }
  update(a: Actor, dt: number, t: number, sea: number, boatY: number) {
    this.t += dt; const g = land(a.x, a.z), ride = a.pose === "ride", y = ride ? boatY : Math.max(g, sea - 0.42), sp = Math.min(1.4, a.speed / 3), k = 1 - Math.exp(-dt * 12);
    this.y += (y - this.y) * (Math.abs(y - this.y) > 2 ? 1 : 1 - Math.exp(-dt * 16));
    this.walk += dt * (5 + a.speed * 2.1) * (a.speed > 0.15 ? 1 : 0); const w = this.walk, st = Math.sin(w), hop = Math.abs(Math.cos(w)) * 0.1 * sp;
    this.root.position.set(a.x, this.y, a.z); this.root.rotation.y = a.dir; this.root.visible = !a.hidden;
    const sit = a.pose === "sit" || a.pose === "ride" || (a.pose === "eat") || (a.pose === "mend" && a.id === "iso"), lie = a.pose === "lie", low = sit ? -0.02 : 0.1;
    const breathe = Math.sin(this.t * (lie ? 1.5 : 2.4)) * 0.012; let reach = 1, rx = sp * 0.16, rz = st * 0.12 * sp, hx = 0, hz = 0, hy = 0, L = [0.1 + st * 0.75 * sp, 0.1 - st * 0.75 * sp], O = [0.5, 0.5], bob = 0;
    const T = this.t;
    switch (a.pose) {
      case "mend": L = [-1.0 + Math.sin(T * 7) * 0.4, -1.0 - Math.sin(T * 7) * 0.4]; rx = 0.32; hx = 0.18; break;
      case "eat": L = [-1.2, -1.75 + Math.sin(T * 4) * 0.35]; hx = Math.sin(T * 8) * 0.06; O = [-0.2, -0.25]; break;
      case "drink": { const q = Math.sin(T * 1.6); L = [-1.5 - q * 0.6, -1.5 - q * 0.6]; O = [-0.35, -0.35]; rx = 0.55 - (q + 1) * 0.3; hx = -0.25 * (q + 1) * 0.5; break; }
      case "fish": L = [-1.35, -1.5 + Math.sin(T * 1.3) * 0.18]; O = [-0.15, -0.15]; rx = -0.05; break;
      case "cook": L = [-0.9, -1.1 + Math.sin(T * 3) * 0.2]; O = [0.1 + Math.cos(T * 3) * 0.2, 0.1 + Math.cos(T * 3) * 0.2]; rx = 0.22; break;
      case "sing": L = [-2.4 + Math.sin(T * 2.2) * 0.25, -2.4 - Math.sin(T * 2.2) * 0.25]; O = [0.55, 0.55]; hx = -0.3; rz = Math.sin(T * 2.2) * 0.14; bob = Math.abs(Math.sin(T * 2.2)) * 0.05; break;
      case "laugh": L = [-0.7, -0.7]; O = [-0.4, -0.4]; hx = -0.28; bob = Math.abs(Math.sin(T * 13)) * 0.06; rx = 0.12 * Math.sin(T * 13); break;
    }
    if (a.pose === "sit" && a.now?.v === "lila") { hx = -0.3; rz = Math.sin(T * 2.2) * 0.1; }
    if (a.carry) { L = [-1.35, -1.35]; O = [-0.22, -0.22]; if (a.carry.kind === "pole") { L = [-2.6, -2.6]; O = [0.1, 0.1]; } }
    if (a.point) { const d = Math.atan2(a.point.at.x - a.x, a.point.at.z - a.z) - a.dir; L[1] = -1.5; O[1] = -Math.sin(d) * 0.8; hy = Math.max(-0.7, Math.min(0.7, Math.atan2(Math.sin(d), Math.cos(d)))); }
    // how they know: a hand at the brow for what they saw, at the ear for what they were told, a shrug for a guess
    if (a.sign && !a.carry && !lie) { if (a.sign.mood === "seen") { L[0] = -2.55; O[0] = 0.02; hx += 0.06; } else if (a.sign.mood === "told") { L[0] = -0.2; O[0] = 2.98; hz = -0.26; } else { L = [-0.55, -0.55]; O = [1.15, 1.15]; hz = 0.34; bob += 0.02; } reach = a.sign.mood === "seen" ? 1.6 : 1.1; if (a.point && a.sign.mood === "guess") { L[1] = -1.5; O[1] = 0; } }
    if (this.talk > 0) { this.talk -= dt; hx += Math.sin(T * 11) * 0.055; if (!a.sign) hz = Math.sin(T * 5.3) * 0.05; if (!a.point && !a.sign && a.pose === "stand") L[0] = -0.7 + Math.sin(T * 4) * 0.3; }
    this.lean += ((lie ? 1 : 0) - this.lean) * k; const J = this.hip;
    J.position.set(0, low + hop + bob + breathe + this.lean * 0.18, 0); J.rotation.set(rx * (1 - this.lean) - this.lean * 1.52, 0, rz); this.head.rotation.x += (hx - this.head.rotation.x) * k; this.head.rotation.z += (hz - this.head.rotation.z) * k; this.head.rotation.y += (hy - this.head.rotation.y) * k;
    this.arms.forEach((q, i) => { q.rotation.x += (L[i] - q.rotation.x) * k; q.rotation.z += ((i ? 1 : -1) * O[i] - q.rotation.z) * k; q.scale.y += ((i ? 1 : reach) - q.scale.y) * k; });
    this.feet.forEach((f, i) => { const s = i ? 1 : -1; if (sit) f.position.set(s * 0.15, 0.07, 0.4); else if (lie) f.position.set(s * 0.13, 0.12, 0.12); else f.position.set(s * 0.14, 0.06 + Math.max(0, Math.sin(w + (i ? Math.PI : 0))) * 0.13 * sp, Math.cos(w + (i ? Math.PI : 0)) * 0.17 * sp); });
  }
}
class Bird {
  root = new THREE.Group(); head = new THREE.Group(); feet: THREE.Mesh[] = []; w = 0; wing: THREE.Mesh[] = [];
  constructor(m: THREE.Material) {
    const b = mesh(smooth(merge([at(dye(new THREE.IcosahedronGeometry(0.42, 5), (p) => (p.y < -0.12 ? "#d8cdb4" : INK.white)), 0, 0.5, 0, -0.15, 0, 0, [0.85, 0.82, 1.15]), at(dye(new THREE.ConeGeometry(0.2, 0.5, 5), INK.indigo), 0, 0.62, -0.55, -1.9)])), m); this.root.add(b);
    this.head.add(mesh(smooth(merge([at(dye(new THREE.CapsuleGeometry(0.1, 0.4, 4, 14), INK.white), 0, 0.16, 0), at(dye(new THREE.IcosahedronGeometry(0.17, 3), INK.white), 0, 0.43, 0.04), at(dye(new THREE.ConeGeometry(0.085, 0.36, 6), INK.ochre), 0, 0.41, 0.32, 1.75), at(dye(new THREE.IcosahedronGeometry(0.03, 0), "#1d2140"), 0.12, 0.49, 0.13), at(dye(new THREE.IcosahedronGeometry(0.03, 0), "#1d2140"), -0.12, 0.49, 0.13)])), m)); this.head.position.set(0, 0.7, 0.34); this.root.add(this.head);
    for (const s of [-1, 1]) { const f = mesh(at(dye(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 5), INK.red), 0, 0.12, 0), m); f.position.x = s * 0.14; this.feet.push(f); this.root.add(f); const g = mesh(at(dye(new THREE.IcosahedronGeometry(0.3, 3), "#c9d3da"), 0, 0, 0, 0, 0, 0, [0.22, 0.6, 1]), m); g.position.set(s * 0.35, 0.55, -0.05); this.wing.push(g); this.root.add(g); }
  }
  update(a: Actor, dt: number, t: number) { this.w += dt * (4 + a.speed * 3) * (a.speed > 0.1 ? 1 : 0); this.root.position.set(a.x, land(a.x, a.z), a.z); this.root.rotation.y = a.dir; const s = a.speed > 0.1 ? 1 : 0; this.root.rotation.z = Math.sin(this.w) * 0.1 * s; this.head.position.z = 0.34 + Math.cos(this.w * 2) * 0.06 * s; this.head.rotation.x = a.pose === "eat" ? 1.5 + Math.sin(t * 9) * 0.3 : a.pose === "sing" ? -0.5 + Math.sin(t * 14) * 0.08 : Math.sin(t * 0.9) * 0.1; this.feet.forEach((f, i) => { f.position.z = Math.sin(this.w + i * Math.PI) * 0.14 * s; }); this.wing.forEach((g, i) => { g.rotation.z = (i ? 1 : -1) * (a.pose === "sing" ? 0.5 + Math.sin(t * 14) * 0.2 : 0.05); }); }
}

function thing(kind: string, m: THREE.Material): THREE.Group {
  const g = new THREE.Group(), add = (...l: G[]) => g.add(mesh(smooth(merge(l)), m));
  if (kind === "rope") add(...[0, 1, 2].map((i) => at(dye(new THREE.TorusGeometry(0.34 - i * 0.03, 0.07, 9, 30), i % 2 ? "#cda560" : INK.straw), 0, 0.08 + i * 0.11, 0, Math.PI / 2)));
  else if (kind === "pole") add(at(dye(new THREE.CylinderGeometry(0.13, 0.17, 4.6, 14, 12), (p) => (Math.sin(p.y * 5) > 0.93 ? "#8a5f3e" : "#c99a66")), 0, 0.17, 0, Math.PI / 2, 0, 0));
  else if (kind === "bowl") { add(at(dye(new THREE.LatheGeometry([[0.02, 0], [0.16, 0.01], [0.3, 0.16], [0.33, 0.27], [0.29, 0.26], [0.24, 0.15], [0.02, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)), 26), (p) => (p.y > 0.2 ? INK.white : "#3f6ca3")), 0, 0, 0)); const w = new THREE.Mesh(new THREE.CircleGeometry(0.29, 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#8cc3bb" })); w.position.y = 0.23; w.name = "fill"; g.add(w); }
  else if (kind === "fish") add(at(dye(new THREE.IcosahedronGeometry(0.22, 4), (p) => (p.y > 0 ? "#5d86a8" : INK.white)), 0, 0.12, 0, 0, 0, 0, [0.5, 0.55, 1.25]), at(dye(new THREE.ConeGeometry(0.14, 0.22, 4), "#5d86a8"), 0, 0.12, -0.34, Math.PI / 2, 0, 0, [0.4, 1, 1]));
  else if (kind === "fruit") add(at(dye(new THREE.IcosahedronGeometry(0.16, 3), INK.red), 0, 0.15, 0), at(dye(new THREE.ConeGeometry(0.05, 0.12, 4), "#6f9a4a"), 0.02, 0.33, 0));
  else if (kind === "stone") add(at(dye(worn(4, 0.5, 1.5, 4), "#8c90a4"), 0, 0.24, 0, 0, 0, 0, [0.38, 0.28, 0.34]));
  else if (kind === "bones") add(at(dye(new THREE.BoxGeometry(0.03, 0.03, 0.5), INK.white), 0, 0.04, 0), ...[-2, -1, 0, 1].map((i) => at(dye(new THREE.BoxGeometry(0.22 - Math.abs(i) * 0.04, 0.025, 0.025), INK.white), 0, 0.045, i * 0.09)), at(dye(new THREE.IcosahedronGeometry(0.07, 0), INK.white), 0, 0.06, 0.29));
  else if (kind === "net") { const L: G[] = [-0.95, 0.95].map((x) => at(dye(new THREE.CylinderGeometry(0.045, 0.05, 1.5, 5), INK.woodd), x, 0.7, 0)); L.push(at(dye(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 5), INK.woodd), 0, 1.38, 0, 0, 0, Math.PI / 2)); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) L.push(at(dye(new THREE.CylinderGeometry(0.012, 0.012, 1.25, 3), "#3c6c78"), -0.8 + i * 0.2, 0.82, 0, 0, 0, s * 0.42)); add(...L); }
  return g;
}

/** One drawing of a flame: a few tongues of different heights, cut with a knife. */
const SMOKE = 26;
function tongues(k: number, w: number, h: number): THREE.Shape {
  const q = (i: number) => { const v = Math.sin(k * 12.9 + i * 78.2) * 43758.5; return v - Math.floor(v); }, s = new THREE.Shape(), n = 3, tip = (i: number) => h * (i === 1 ? 0.86 + q(i) * 0.14 : 0.5 + q(i) * 0.3); s.moveTo(-w * 0.62, 0); s.quadraticCurveTo(-w * 1.15, h * 0.16, -w * 0.86, h * 0.34);
  for (let i = 0; i < n; i++) { const x0 = -w * 0.86 + (i * w * 1.72) / n, x1 = x0 + (w * 1.72) / n, lean = (q(i + 5) - 0.5) * w * 0.55, T = tip(i); s.quadraticCurveTo(x0 + w * 0.02, T * 0.7, (x0 + x1) / 2 + lean, T); s.quadraticCurveTo(x1 - w * 0.16, T * 0.62, x1, i < n - 1 ? h * (0.24 + q(i + 9) * 0.12) : h * 0.3); }
  s.quadraticCurveTo(w * 1.1, h * 0.14, w * 0.62, 0); s.closePath(); return s;
}

export class Set3D {
  dolls = {} as Record<Exclude<Who, "bird">, Doll>; bird: Bird; boat = new THREE.Group(); private mast: THREE.Group; private coil: THREE.Group; private patch: THREE.Mesh; items = new Map<number, THREE.Group>(); private fire = new THREE.Group(); private smoke: THREE.Mesh; private sparks: THREE.InstancedMesh; lampSpots: THREE.Vector3[] = []; private globes: THREE.Mesh; private glow = ink({ glow: true }); private m = ink(); private carved = ink({ cut: true }); boatLamp: THREE.Mesh; private prints: THREE.InstancedMesh; private printAt = 0; private lastPrint = new THREE.Vector3(); private lanterns: THREE.Mesh[] = [];
  constructor(public scene: THREE.Scene) {
    scene.add(terrain());
    const solid: G[] = [], globes: G[] = [];
    for (const h of HUTS) { const q = hut(h); solid.push(q.g); this.lampSpots.push(q.lamp); globes.push(at(dye(new THREE.IcosahedronGeometry(0.2, 3), INK.yellow), q.lamp.x, q.lamp.y, q.lamp.z, 0, 0, 0, [1, 1.2, 1])); }
    for (const h of this.lampSpots) solid.push(at(dye(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 4), INK.woodd), h.x, h.y + 0.4, h.z));
    TREES.forEach((t, i) => solid.push(tree(t, i))); ROCKS.forEach((r) => solid.push(rock(r)));
    // roof of the cave
    const cy = land(WATERS.tiki.x, WATERS.tiki.z); for (const [x, z, sx, sz, y] of [[-4, -29.3, 6, 4, 5.6], [-6.6, -26.4, 3.4, 3.4, 6], [-0.8, -26, 3.8, 3.8, 6.2], [-3.8, -31.8, 4.8, 1.7, 5.3]]) solid.push(at(dye(worn(5, 0.4, 1.6, x + z), (p) => (p.y > 0.3 + Math.sin(p.x * 9) * 0.1 ? "#6d8f68" : INK.rock)), x, cy + y, z, 0, 0, 0, [sx, 1.3, sz]));
    for (let i = 0; i < 6; i++) solid.push(at(dye(new THREE.ConeGeometry(0.16, 0.8, 10), "#9a9cae"), WATERS.tiki.x + Math.sin(i * 2.4) * (i ? 1.9 : 0), cy + 4.5, WATERS.tiki.z + (i ? Math.cos(i * 2.4) * 1.5 : 0), Math.PI));
    // hearth
    const fx = PLACES.fire.x, fz = PLACES.fire.z, fy = land(fx, fz); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; solid.push(at(dye(worn(2, 0.5, 1.4, i), INK.rock), fx + Math.cos(a) * 0.8, fy + 0.1, fz + Math.sin(a) * 0.8, 0, i, 0, [0.24, 0.19, 0.22])); }
    for (let i = 0; i < 4; i++) solid.push(at(dye(new THREE.CylinderGeometry(0.07, 0.08, 1, 5), INK.woodd), fx, fy + 0.14, fz, Math.PI / 2 - 0.25, i * 1.57, 0));
    for (let i = 0; i < 3; i++) { const a = i * 2.094; solid.push(at(dye(new THREE.CylinderGeometry(0.035, 0.04, 2, 4), INK.woodd), fx + Math.cos(a) * 0.4, fy + 0.95, fz + Math.sin(a) * 0.4, Math.sin(a) * -0.42, 0, Math.cos(a) * 0.42)); }
    solid.push(at(dye(new THREE.SphereGeometry(0.34, 22, 10, 0, 6.3, 1.2, 2), "#3a3f58"), fx, fy + 1.02, fz)); solid.push(at(dye(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 22), "#8cc3bb"), fx, fy + 1.1, fz));
    // stepping stones and reeds by the stream, seats round the fire, flotsam
    for (const [x, z] of [[12, -6.2], [12.8, -5.2], [13.6, -4.2], [5.8, -9.9], [6.2, -8.6]]) solid.push(at(dye(worn(3, 0.35, 1.5, x), "#a7a1a0"), x, land(x, z) + 0.12, z, 0, 0, 0, [0.48, 0.21, 0.42]));
    for (let i = 0; i < 40; i++) { const s = STREAM[1 + (i % 5)], a = rnd() * 6.3, x = s.x + Math.cos(a) * (1.8 + rnd() * 1.6), z = s.z + Math.sin(a) * (1.8 + rnd() * 1.6); if (streamDist(x, z) < 1.4) continue; for (let k = 0; k < 3; k++) solid.push(at(dye(new THREE.ConeGeometry(0.045, 0.9 + rnd() * 0.5, 4), k ? "#5c8a55" : "#a9a556"), x + rnd() * 0.4, land(x, z) + 0.45, z + rnd() * 0.4, (rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3)); }
    scene.add(mesh(smooth(merge(solid), 0.8), this.carved)); this.globes = mesh(merge(globes), this.glow, false); scene.add(this.globes);
    // grass and flowers
    const blade = merge([-1, 0, 1].map((i) => at(dye(new THREE.ConeGeometry(0.045, 0.42 + (i ? 0 : 0.16), 3), "#ffffff"), i * 0.07, 0.2, Math.abs(i) * 0.04, 0, 0, -i * 0.3))), n = 1500, grass = new THREE.InstancedMesh(blade, ink({ sway: 0.12, faint: true }), n), M = new THREE.Matrix4(); let k = 0;
    const cs = ["#8fae5a", "#6a9059", "#b6b267", "#a3b65e"].map(col); for (let i = 0; i < 9000 && k < n; i++) { const x = rnd() * 64 - 32, z = rnd() * 64 - 32, y = land(x, z); if (y < 1.75 || y > 8.5 || streamDist(x, z) < 1.8 || Math.hypot(x, z - 5) < 6.2 || HUTS.some((h) => dist(h, { x, z }) < 3.4) || Math.sin(x * 0.5) + Math.sin(z * 0.6 + x * 0.2) < 0.1) continue; const s = 0.7 + rnd() * 0.8; grass.setMatrixAt(k, M.compose(new THREE.Vector3(x, y - 0.03, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6), new THREE.Vector3(s, s, s))); grass.setColorAt(k++, cs[Math.floor(rnd() * 4)]); } grass.count = k; grass.receiveShadow = true; scene.add(grass);
    const fl = new THREE.InstancedMesh(merge([at(dye(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 3), "#5c8a55"), 0, 0.18, 0), at(dye(new THREE.IcosahedronGeometry(0.075, 0), "#ffffff"), 0, 0.38, 0)]), ink({ sway: 0.1, faint: true }), 150); k = 0; const fc = [INK.red, INK.white, "#e9a13a"].map(col); for (let i = 0; i < 3000 && k < 150; i++) { const x = rnd() * 60 - 30, z = rnd() * 60 - 30, y = land(x, z); if (y < 2 || y > 7 || streamDist(x, z) < 1.8 || Math.hypot(x, z - 5) < 6.5 || Math.sin(x * 0.7 + 2) + Math.sin(z * 0.8) < 1.1) continue; fl.setMatrixAt(k, M.makeTranslation(x, y, z)); fl.setColorAt(k++, fc[i % 3]); } fl.count = k; scene.add(fl);
    // fire
    this.fire.position.set(fx, fy + 0.1, fz); scene.add(this.fire);
    ["#dc4a2b", "#ec8f2c", "#ffd04a"].forEach((c, layer) => { const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }); for (let k = 0; k < 5; k++) { const f = new THREE.Mesh(new THREE.ShapeGeometry(tongues(k * 3 + layer, 0.46 - layer * 0.12, 0.6 - layer * 0.13), 5), m); f.position.z = 0.05 * layer; f.visible = !k; f.userData = { layer, k }; this.fire.add(f); } });
    const sm = new THREE.BufferGeometry(); sm.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SMOKE * 6), 3)); sm.setIndex(Array.from({ length: SMOKE - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat()); this.smoke = new THREE.Mesh(sm, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: "void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform vec3 uPaper,uLow; uniform float uNight; void main(){gl_FragColor=vec4(mix(uPaper,uLow*1.25,.25+uNight*.45),.1);}" })); this.smoke.frustumCulled = false; scene.add(this.smoke);
    this.sparks = new THREE.InstancedMesh(new THREE.CircleGeometry(0.028, 4), new THREE.MeshBasicMaterial({ color: "#ffc93a", side: THREE.DoubleSide }), 9); this.sparks.frustumCulled = false; scene.add(this.sparks);
    // people
    for (const id of Object.keys(LOOKS) as Exclude<Who, "bird">[]) { const d = new Doll(id, this.m); this.dolls[id] = d; scene.add(d.root); } this.bird = new Bird(this.m); scene.add(this.bird.root);
    // boat
    this.boat.add(mesh(smooth(hull(), 0.7), this.carved)); this.patch = mesh(at(dye(new THREE.BoxGeometry(0.05, 0.42, 0.7), "#2a2f4d"), -0.93, 0.36, 0.2, 0, 0, 0.35), this.m); this.boat.add(this.patch);
    this.coil = thing("rope", this.m); this.coil.position.set(0, 0.35, 1.45); this.coil.scale.setScalar(0.9); this.boat.add(this.coil);
    this.mast = new THREE.Group(); const sg = new THREE.PlaneGeometry(2.3, 2.5, 12, 25), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) sp.setZ(i, 0.45 * Math.cos((sp.getX(i) / 2.3) * 3) * (1 - Math.abs(sp.getY(i)) / 3)); this.mast.add(mesh(merge([at(dye(new THREE.CylinderGeometry(0.08, 0.11, 4.4, 14), "#c99a66"), 0, 2.4, 0.1), at(dye(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 5), INK.woodd), 0, 4.1, 0.2, 0, 0, Math.PI / 2)]), this.m)); const sail = mesh(at(dye(sg, (p) => (Math.abs(p.y) < 0.3 ? INK.indigo : INK.white)), 0, 2.85, 0.22), ink({ side: THREE.DoubleSide })); this.mast.add(sail); this.boat.add(this.mast);
    this.boatLamp = new THREE.Mesh(dye(new THREE.IcosahedronGeometry(0.2, 3), INK.yellow), this.glow); this.boatLamp.position.set(0, 1.75, 2.25); this.boat.add(this.boatLamp); this.boat.add(mesh(at(dye(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 4), INK.woodd), 0, 1.45, 2.3), this.m)); scene.add(this.boat);
    for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(dye(new THREE.IcosahedronGeometry(0.15, 3), INK.yellow), this.glow); l.visible = false; this.lanterns.push(l); scene.add(l); }
    this.prints = new THREE.InstancedMesh(new THREE.CircleGeometry(0.1, 7).rotateX(-Math.PI / 2).scale(0.8, 1, 1.3), new THREE.MeshBasicMaterial({ color: "#b89562", transparent: true, opacity: 0.8 }), 90); this.prints.count = 0; this.prints.frustumCulled = false; scene.add(this.prints);
  }
  update(w: World, dt: number, t: number, eye: THREE.Vector3) {
    const b = w.boat, by = w.stage >= 5 ? w.sea - 0.12 + Math.sin(t * 1.3) * 0.07 : land(PLACES.beach.x, PLACES.beach.z) + 0.42;
    this.boat.position.set(b.x, by, b.z); this.boat.rotation.set(w.stage >= 5 ? Math.sin(t * 1.1) * 0.05 : 0, b.a, w.stage >= 5 ? Math.sin(t * 1.5) * 0.06 : 0.13); this.boat.visible = !b.away;
    this.mast.visible = b.mast; this.coil.visible = b.rope; this.patch.visible = !b.sealed; this.boatLamp.visible = b.lamp;
    for (const [id, d] of Object.entries(this.dolls)) { const a = w.actors[id as Who]; d.update(a, dt, t, w.sea, by + 0.42); if (a.pose === "ride") { d.root.position.add(new THREE.Vector3(0, 0, id === "ore" ? -0.95 : 0.75).applyAxisAngle(new THREE.Vector3(0, 1, 0), b.a)); d.root.rotation.y = id === "player" ? b.a + Math.PI * 0.85 : b.a; } }
    this.bird.update(w.actors.bird, dt, t);
    if (this.items.size > w.items.length) { const ids = new Set(w.items.map((i) => i.id)); for (const [id, g] of this.items) if (!ids.has(id)) { this.scene.remove(g); this.items.delete(id); } }
    for (const i of w.items) {
      let g = this.items.get(i.id); if (!g) { g = thing(i.kind, this.m); this.items.set(i.id, g); this.scene.add(g); if (i.kind === "pole") g.rotation.y = 0.9; if (i.kind === "net") g.rotation.y = 0.5; if (i.kind === "fish" || i.kind === "bones") g.rotation.y = i.id * 1.7; }
      g.visible = !i.gone; if (i.gone) continue;
      const by = i.by ?? w.eater(i)?.id, holder = by && by !== "bird" ? this.dolls[by] : undefined;
      if (holder) { const a = w.actors[by!]; holder.hold.updateWorldMatrix(true, false); const p = holder.hold.getWorldPosition(new THREE.Vector3()); if (i.kind === "pole") { p.set(a.x, holder.y + 1.75, a.z); g.rotation.y = a.dir; } else if (!i.by) { p.y += 0.12; p.x -= Math.sin(a.dir) * 0.08; p.z -= Math.cos(a.dir) * 0.08; g.rotation.y = a.dir + 1.5; } else { p.y -= 0.12; g.rotation.y = a.dir; } g.position.copy(p); }
      else { const y = Math.max(land(i.x, i.z), i.kind === "pole" ? -9 : w.sea - 0.05); g.position.lerp(new THREE.Vector3(i.x, y, i.z), g.position.lengthSq() ? 1 - Math.exp(-dt * 14) : 1); }
      const f = g.getObjectByName("fill"); if (f) { f.visible = !!i.fill; }
    }
    // fire: three flat pieces of paper, each swapped between five drawings; smoke is one strip that curls
    const fy = land(0, 5), big = w.tod > 0.72 || w.night ? 1 : 0.72, frame = Math.floor(t * 8), face = Math.atan2(eye.x - PLACES.fire.x, eye.z - PLACES.fire.z); this.fire.rotation.y = face; this.fire.scale.set(big * 1.08, big, 1);
    for (const f of this.fire.children) { const { layer, k } = f.userData as { layer: number; k: number }; f.visible = (frame + layer * 2 + (frame % 3)) % 5 === k; f.scale.x = (frame + layer) % 2 ? 1 : -1; }
    this.smoke.visible = w.boiling; if (this.smoke.visible) { const q = this.smoke.geometry.attributes.position as THREE.BufferAttribute, cx = Math.cos(face), cz = -Math.sin(face); for (let i = 0; i < SMOKE; i++) { const u = i / (SMOKE - 1), curl = u * u * 0.75, X = Math.sin(u * 7 - t * 1.5) * (0.05 + curl * 0.5) + curl * 0.5, Y = fy + 1.18 + u * 2.7 + Math.cos(u * 7 - t * 1.5) * curl * 0.3, W = 0.13 * Math.sin(Math.PI * Math.min(1, u * 1.02 + 0.03)) * (0.45 + u) * (1 + 0.35 * Math.sin(u * 17 - t * 2.1)), dx = Math.cos(u * 7 - t * 1.5) * (0.35 + curl), n = Math.hypot(1, dx); for (const s of [-1, 1]) { const ax = X + (s * W) / n, ay = Y - (s * W * dx) / n; q.setXYZ(i * 2 + (s + 1) / 2, PLACES.fire.x + ax * cx, ay, PLACES.fire.z + ax * cz); } } q.needsUpdate = true; }
    this.sparks.visible = w.night || w.tod > 0.76; if (this.sparks.visible) { for (let i = 0; i < 9; i++) { const u = (t * 0.42 + i * 0.37) % 1, sway = Math.sin(t * 2 + i * 4) * 0.25 * u + Math.sin(i * 9) * 0.35 * (0.4 + u); this.sparks.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(PLACES.fire.x + sway, fy + 0.6 + u * 2.4, PLACES.fire.z + Math.cos(i * 5) * 0.3), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, face, t * 3 + i)), new THREE.Vector3().setScalar(1.2 * (1 - u * u)))); } this.sparks.instanceMatrix.needsUpdate = true; }
    // lamps, brightest first: fire, boat, huts, and what people carry at the end
    const L = U.uLamp.value; L[0].set(PLACES.fire.x, fy + 0.6, PLACES.fire.z, 5.6 + Math.sin(t * 7) * 0.12); L[1].set(b.x, by + 1.6, b.z, b.lamp && !b.away ? 5 : 0); this.lampSpots.forEach((p, i) => L[2 + i].set(p.x, p.y, p.z, 2.9));
    const end = w.stage === 6, folk = w.folk.filter((a) => a.id !== "ore"); this.lanterns.forEach((l, i) => { l.visible = end; const a = folk[i]; if (end) l.position.set(a.x + Math.sin(a.dir + 1) * 0.55, land(a.x, a.z) + 1 + Math.sin(t * 2 + i) * 0.04, a.z + Math.cos(a.dir + 1) * 0.55); });
    const l5 = this.lanterns[0]; if (w.stage === 5) l5.visible = !w.player.carry;
    if (end) L[6].set(folk[2].x, land(folk[2].x, folk[2].z) + 1, folk[2].z, 5.5); else if (w.stage === 5) { const p = w.player, q = this.dolls.player.hold.getWorldPosition(new THREE.Vector3()); L[6].set(q.x, q.y, q.z, 3.3); void p; l5.position.copy(q); } else L[6].w = 0;
    // footprints on sand
    const p = w.player, pv = new THREE.Vector3(p.x, 0, p.z), y = land(p.x, p.z); if (pv.distanceTo(this.lastPrint) > 0.55 && p.speed > 0.4 && y < 1.55 && y > w.sea + 0.03) { this.lastPrint.copy(pv); const i = this.printAt++ % 90, s = this.printAt % 2 ? 1 : -1; this.prints.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(p.x + Math.cos(p.dir) * 0.14 * s, y + 0.035, p.z - Math.sin(p.dir) * 0.14 * s), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.dir), new THREE.Vector3(1, 1, 1))); this.prints.count = Math.min(90, this.printAt); this.prints.instanceMatrix.needsUpdate = true; }
  }
}
/** Marks scratched in the sand where the player wakes. */
export function sandMarks(scene: THREE.Scene, touch: boolean) {
  const c = document.createElement("canvas"); c.width = 1152; c.height = 384; const x = c.getContext("2d")!; x.strokeStyle = "#8f6d3e"; x.fillStyle = "#8f6d3e"; x.lineCap = x.lineJoin = "round";
  const line = (pts: number[][], w = 11) => { x.lineWidth = w; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
  if (touch) { x.lineWidth = 11; x.beginPath(); x.arc(250, 190, 92, 0, 7); x.stroke(); x.beginPath(); x.arc(286, 150, 36, 0, 7); x.fill(); line([[400, 190], [560, 190]]); line([[520, 150], [560, 190], [520, 230]]); }
  else { const key = (ch: number[][][], X: number, Y: number) => { line([[X, Y], [X + 112, Y + 4], [X + 108, Y + 112], [X - 2, Y + 108], [X, Y]], 9); ch.forEach((l) => line(l.map(([a, b]) => [X + a, Y + b]))); }; key([[[28, 32], [42, 80], [55, 46], [70, 80], [84, 32]]], 300, 40); key([[[28, 82], [55, 30], [82, 82]], [[40, 64], [70, 64]]], 170, 175); key([[[80, 36], [50, 28], [32, 44], [56, 58], [80, 70], [62, 86], [30, 78]]], 300, 178); key([[[34, 30], [34, 82], [62, 78], [82, 56], [62, 34], [34, 30]]], 430, 175); }
  // point at things: the same ring that appears round them, and what makes it
  x.lineWidth = 9; x.beginPath(); x.ellipse(860, 180, 112, 104, 0.2, 0.35, 6.55); x.stroke();
  if (touch) { x.beginPath(); x.arc(860, 180, 34, 0, 7); x.fill(); } else { x.beginPath(); [[830, 118], [830, 232], [858, 206], [880, 250], [902, 240], [880, 196], [918, 194]].forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); }
  const t = new THREE.CanvasTexture(c), k = touch ? 0.5 : 0.86, g = new THREE.PlaneGeometry(6.9 * k, 2.3 * k, 36, 12); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })), px = touch ? -3.6 : -5.9, pz = touch ? 31.7 : 30.9;
  m.renderOrder = 1; const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, land(p.getX(i) + px, p.getZ(i) + pz) + 0.05); m.position.set(px, 0, pz); scene.add(m); return m;
}
