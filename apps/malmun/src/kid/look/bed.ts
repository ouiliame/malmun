import * as THREE from 'three/webgpu';
import { PLAYER, smooth, type ViewContext } from '../../core';
import { crowd } from './people';

const W = 17, D = 19, PATCH = [0xe2694a, 0xf4c65a, 0xfff3da, 0x5f9f98, 0xf1b7a9, 0x86b58a, 0xf7dfae, 0x3f7f8c];
/** A patchwork quilt that lies on the child for as long as it sleeps, rising and falling with its breath. */
export function quilt(v: ViewContext): void {
  const { sim, scene } = v, n = W * D, pos = new Float32Array(n * 6 * 3), col = new Float32Array(n * 6 * 3), nor = new Float32Array(n * 6 * 3), g = new THREE.BufferGeometry(), C = new THREE.Color(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const wide = 1.12, long = 1.18, cell = (i: number, j: number) => { const a = i / 3 | 0, b = j / 3 | 0; return PATCH[(a * 3 + b * 5 + ((a * b) % 3)) % PATCH.length]; };
  const H = (u: number, w: number, b: number) => { const x = u * wide, z = w * long, ax = Math.abs(x), legs = (1 - smooth(0.12, 0.36, ax)) * (0.262 + b * 0.012 * (1 - w)) * (1 - 0.3 * Math.max(0, w - 0.45)), knee = Math.exp(-((x - 0.05) ** 2) / 0.02 - ((w - 0.52) ** 2) / 0.03) * 0.045, seam = -0.007 * (Math.abs(Math.sin(u * wide * 16.8)) < 0.16 ? 1 : 0), end = Math.min(1, (0.5 - Math.abs(u)) * 14, (1 - w) * 9); return (0.035 + legs + knee + Math.sin(x * 9 + z * 5) * 0.007) * Math.max(0.1, end) + seam; };
  let k = 0; for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { C.setHex(j < 2 ? 0xfffaf0 : cell(i, j)); for (let q = 0; q < 6; q++) { col[k++] = C.r; col[k++] = C.g; col[k++] = C.b; } }
  const m = new THREE.Mesh(g, v.service('look').material('cloth', { vertex: true }) as THREE.Material); m.name = 'people quilt'; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.visible = false; scene.add(m);
  const fill = (breath: number) => { let o = 0; const P = (i: number, j: number) => { const u = i / W - 0.5, w = j / D, e = 0.02, h = H(u, w, breath), a = (H(u + e, w, breath) - h) / (e * wide), b = (H(u, w + e, breath) - h) / (e * long), l = Math.hypot(a, 1, b); pos[o] = u * wide; pos[o + 1] = h; pos[o + 2] = w * long; nor[o] = -a / l; nor[o + 1] = 1 / l; nor[o + 2] = -b / l; o += 3; }; for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { P(i, j); P(i, j + 1); P(i + 1, j + 1); P(i, j); P(i + 1, j + 1); P(i + 1, j); } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; };
  fill(0); let off = 0;
  v.frame(f => {
    const a = crowd()?.actors.get(PLAYER), abed = sim.player.doing.act === 'sleep' && !!sim.player.doing.furniture; if (!a || (!abed && !m.visible)) return;
    // Thrown back at the foot of the bed when the child gets up, and gone once nobody looks.
    if (abed) { const q = a.solved.joint, s = Math.sin(a.yaw), c = Math.cos(a.yaw), x = q[6], z = q[8] + 0.03; off = 0; m.scale.set(1, 1, 1); m.visible = true; m.position.set(a.x + x * c + z * s, a.y + q[1] - 0.12, a.z + z * c - x * s); m.rotation.y = a.yaw; fill(Math.sin(f.time * 1.7)); }
    else if ((off += f.dt) > 0) { const t = Math.min(1, off / 0.5), e = t * t * (3 - 2 * t); m.scale.set(1, 1 - e * 0.72, 1 - e * 0.45); if (off < 0.6) m.position.addScaledVector(new THREE.Vector3(Math.sin(m.rotation.y), 0, Math.cos(m.rotation.y)), f.dt * 0.95); if (Math.hypot(f.focus.x - m.position.x, f.focus.z - m.position.z) > 9) m.visible = false; }
  }, 43);
}
