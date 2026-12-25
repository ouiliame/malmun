import * as THREE from 'three/webgpu';
import { int, attribute, cameraPosition, float, floor, fract, hash, max, mix, normalWorld, positionLocal, positionWorld, sin, smoothstep, step, texture, time, uniform, uv, vec3, abs } from 'three/tsl';
import { MeshMaker } from '../../engine/mesh';
import { noise, wetShine, shared } from '../../look/air';

type V = [number, number, number];
/** MeshMaker with round things. For props, `cell` means: 0 takes the instance's tint, 1 shines at night, 2 sways in wind, 3 flaps. */
export class Kit extends MeshMaker {
  cell: number[] = [0, 0, 0, 0];
  /** How full the trees are: 1 in summer, 0 bare. */
  leaf = 1; fruit = false;
  /** For trees far off: a fifth of the leaves, each larger. */
  far = false;
  as(cell: Partial<Record<'tint' | 'glow' | 'sway' | 'flap', number>>): this { this.cell = [cell.tint ?? 0, cell.glow ?? 0, cell.sway ?? 0, cell.flap ?? 0]; return this; }
  override quad(a: number[], b: number[], c: number[], d: number[], color: number, at?: [number, number, number, number], cell: number[] = this.cell): this { return super.quad(a, b, c, d, color, at, cell); }
  /** Upright round post, r0 at the foot, r1 at the top. */
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, n: number, color: number, cap = true): this {
    if (this.far) n = Math.min(n, 4); const P = (i: number, r: number, t: number) => { const a = (i / n) * Math.PI * 2; return [x + Math.sin(a) * r, y + t * h, z + Math.cos(a) * r]; };
    for (let i = 0; i < n; i++) { this.quad(P(i, r0, 0), P(i + 1, r0, 0), P(i + 1, r1, 1), P(i, r1, 1), color); if (cap && r1 > 0.004) this.tri([x, y + h, z], P(i, r1, 1), P(i + 1, r1, 1), color); } return this;
  }
  /** Square bar between two points. */
  bar(a: V, b: V, r: number, color: number): this {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, f = d.map(q => q / l), up = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]], sl = Math.hypot(...s), u = s.map(q => q / sl), w = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]];
    const P = (p: V, i: number, j: number) => [0, 1, 2].map(k => p[k] + (u[k] * i + w[k] * j) * r), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let k = 0; k < 4; k++) { const [i, j] = C[k], [m, n] = C[(k + 1) % 4]; this.quad(P(a, i, j), P(a, m, n), P(b, m, n), P(b, i, j), color); } return this;
  }
  /** A ring of posts turned flat: wheels. Axis along x. */
  wheel(x: number, y: number, z: number, r: number, w: number, color: number, hub: number): this {
    const n = 12, P = (i: number, k: number, s: number) => { const a = (i / n) * Math.PI * 2; return [x + (s * w) / 2, y + Math.cos(a) * r * k, z + Math.sin(a) * r * k]; };
    for (let i = 0; i < n; i++) { this.quad(P(i, 1, 1), P(i, 1, -1), P(i + 1, 1, -1), P(i + 1, 1, 1), color); for (const s of [-1, 1]) { const a = s > 0 ? i : i + 1, b = s > 0 ? i + 1 : i; this.quad(P(a, 0.74, s), P(b, 0.74, s), P(b, 1, s), P(a, 1, s), color); if (hub >= 0) this.tri(P(0, 0, s), P(b, 0.74, s), P(a, 0.74, s), hub); } } return this;
  }
  /** Foliage as sprays of small leaves standing out from the crown, shaded as one round thing: light on top, dark beneath. Far off each spray is one larger leaf. */
  crown(x: number, y: number, z: number, rx: number, ry: number, n: number, size: number, color: number, seed: number): this {
    const spray = this.far ? 1 : 6; n = Math.round((n * this.leaf * (this.far ? 0.2 : 1)) / (this.far ? 1 : 2.3)); if (this.far) size *= 1.95; let s = seed * 9301 + 49297; const R = () => (s = (s * 9301 + 49297) % 233280) / 233280, C = new THREE.Color(), keep = this.cell;
    for (let i = 0; i < n; i++) {
      const v = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + R() * 0.5, k = Math.sqrt(1 - v * v), r = 0.66 + 0.34 * R(), c: V = [x + Math.cos(a) * k * rx * r, y + v * ry * r, z + Math.sin(a) * k * rx * r], out = [Math.cos(a) * k, v * 0.9 + 0.28, Math.sin(a) * k], ol = Math.hypot(...out), o = out.map(q => q / ol), tone = 0.56 + 0.3 * (v + 1) * 0.72 + (r - 0.66) * 0.5;
      for (let j = 0; j < spray; j++) {
        const b = R() * 6.28, w = spray > 1 ? 0.95 : 0, d = [o[0] + Math.cos(b) * w, o[1] + (R() - 0.62) * w, o[2] + Math.sin(b) * w], dl = Math.hypot(...d) || 1, f = d.map(q => q / dl), t = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], u = [f[1] * t[2] - f[2] * t[1], f[2] * t[0] - f[0] * t[2], f[0] * t[1] - f[1] * t[0]], ul = Math.hypot(...u), roll = (R() - 0.5) * 1.8, up = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]], U = u.map((q, m) => (q / ul) * Math.cos(roll) + (up[m] / ul) * Math.sin(roll)), q = size * (spray > 1 ? 0.5 + R() * 0.28 : 0.8 + R() * 0.5);
        // Lies along its own stalk, or faces outward when it stands for a whole spray.
        const L = spray > 1 ? f : [f[1] * U[2] - f[2] * U[1], f[2] * U[0] - f[0] * U[2], f[0] * U[1] - f[1] * U[0]], P = (e: number, g: number) => [0, 1, 2].map(m => c[m] + (L[m] * e + U[m] * g) * q * 1.6); C.setHex(color).multiplyScalar(tone * (0.9 + R() * 0.22)); this.quad(P(spray > 1 ? 0 : -0.62, 0), P(spray > 1 ? 0.55 : 0, 0.36), P(spray > 1 ? 1.15 : 0.62, 0), P(spray > 1 ? 0.55 : 0, -0.36), C.getHex()); const m = this.n.length - 12; for (let e = 0; e < 4; e++) for (let g = 0; g < 3; g++) this.n[m + e * 3 + g] = o[g];
      }
    }
    this.cell = keep; return this;
  }
}

/** What the street's own materials share. The view sets these each frame from the clock and the weather. */
export const air = { night: shared(0), hour: shared(12), wet: shared(0), snow: shared(0), wind: shared(0.2) };
const vc = () => vec3(attribute('color', 'vec3') as never), away = () => positionWorld.sub(cameraPosition).length();
const snowed = (c: unknown, k = 1) => mix(c as ReturnType<typeof vec3>, vec3(0.86, 0.89, 0.93), smoothstep(0.45, 0.8, normalWorld.y).mul(air.snow).mul(k));

/** All instanced props share one material, so the shader compiles once. tint.w is the flapping of wings. */
export function propMaterial(): THREE.Material {
  const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }), cell = attribute('cell', 'vec4'), tint = attribute('tint', 'vec4'), base = vc().mul(mix(vec3(1, 1, 1), tint.xyz, cell.x));
  m.colorNode = snowed(base as never); m.emissiveNode = base.mul(cell.y).mul(air.night);
  const ph = positionLocal.x.mul(0.7).add(positionLocal.z.mul(0.9)); m.positionNode = positionLocal.add(vec3(sin(time.mul(1.7).add(ph)).mul(cell.z).mul(air.wind.add(0.12)).mul(0.5), sin(time.mul(24)).mul(cell.w).mul(tint.w).mul(0.2), sin(time.mul(1.3).add(ph.mul(1.4))).mul(cell.z).mul(air.wind.add(0.12)).mul(0.4)));
  return m;
}
/** The same meaning of `cell` for things baked into a square: rooms, awnings, frames. */
export function bakedMaterial(): THREE.Material { const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }), cell = attribute('cell', 'vec4'); m.colorNode = snowed(vc()); m.emissiveNode = vc().mul(cell.y).mul(air.night); return m; }

/** Every kind of paving from one shader. uv in metres; cell holds block length, block width, joint darkness and how much blocks differ. */
export function pavingMaterial(): THREE.Material {
  const m = new THREE.MeshLambertNodeMaterial(), c = attribute('cell', 'vec4'), p = uv(), row = floor(p.x.div(c.y)), gy = p.y.div(c.x).add(fract(row.mul(0.5))), id = hash(floor(gy).mul(37.7).add(row.mul(113.1)).add(5000)), near = smoothstep(46, 7, away());
  const ex = fract(p.x.div(c.y)).sub(0.5).abs().mul(-1).add(0.5).mul(c.y), ey = fract(gy).sub(0.5).abs().mul(-1).add(0.5).mul(c.x), joint = max(smoothstep(0.018, 0.004, ex), smoothstep(0.018, 0.004, ey)).mul(c.z).mul(near);
  const w = positionWorld, fine = hash(floor(w.x.mul(28)).mul(71).add(floor(w.z.mul(28))).add(90000)).sub(0.5).mul(0.09).mul(near), patch = sin(w.x.mul(0.31).add(sin(w.z.mul(0.23)).mul(2))).mul(sin(w.z.mul(0.27).add(sin(w.x.mul(0.19)).mul(2)))).mul(0.045);
  const dry = vc().mul(id.sub(0.5).mul(c.w).mul(mix(float(0.4), float(1), near)).add(1).add(fine).add(patch)).mul(float(1).sub(joint)); m.colorNode = snowed(dry.mul(float(1).sub(air.wet.mul(0.42))), 0.85);
  const pool = smoothstep(0.52, 0.8, noise(w.xz.mul(0.052)).a.mul(0.75).add(noise(w.xz.mul(0.31)).g.mul(0.25))); m.emissiveNode = wetShine(pool).mul(float(1).sub(joint)).mul(float(1).sub(air.snow)); return m;
}
/** Printed things: signs, posters, chalkboards. cell: shine, hour it goes dark, flicker, sheet. */
export function signMaterial(map: THREE.Texture): THREE.Material {
  const m = new THREE.MeshLambertNodeMaterial({ alphaTest: 0.5 }), c = attribute('cell', 'vec4'), t = texture(map).depth(int(c.w.add(0.5))), on = step(air.hour, c.y).mul(c.x).mul(air.night), blink = mix(float(1), step(0.22, hash(floor(time.mul(9)).add(c.z.mul(100)))), step(0.965, c.z));
  m.colorNode = t.rgb; m.opacityNode = t.a; m.emissiveNode = t.rgb.mul(on).mul(blink); m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; return m;
}
/** Shop windows. Clear close by, reflecting further off and at a slant; at night the lit ones carry the room's warmth. tint.x is 1 when the shop is lit. */
export function glassMaterial(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), lit = attribute('tint', 'vec4').x, v = cameraPosition.sub(positionWorld).normalize(), f = float(1).sub(abs(v.dot(normalWorld))), slant = f.mul(f).mul(f), far = smoothstep(12, 48, away()), g = fract(positionLocal.y.add(0.5)), day = float(1).sub(air.night);
  const sky = mix(vec3(0.2, 0.26, 0.28), vec3(0.6, 0.7, 0.74), g.mul(0.55).add(slant.mul(0.6))).mul(day.mul(0.85).add(0.1)), warm = vec3(1, 0.7, 0.38).mul(g.mul(0.35).add(0.75)); m.colorNode = mix(sky, warm, lit.mul(air.night).mul(0.92));
  m.opacityNode = mix(slant.mul(0.6).add(0.2), float(0.94), far).mul(mix(float(1), mix(float(0.5), float(1), far), lit.mul(air.night))); return m;
}
/** Light lying on the ground, and the halo round a lamp. tint.xyz is its colour, tint.w its strength; all of it only after dark. */
export function glowMaterial(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), t = attribute('tint', 'vec4'), r = uv().sub(0.5).length().mul(2), k = smoothstep(1, 0, r); m.colorNode = t.xyz.mul(k.mul(k)).mul(t.w).mul(air.night).mul(smoothstep(230, 60, away())); return m;
}
