import * as THREE from 'three/webgpu';
import { dateOf, dist, isOpen, Rng, toWorld, type ViewContext } from '../../core';
import { BLOCK, heads } from './block';
import { frontOf } from './fronts';
import { isOut, makeDress, type Prop, type PropKind } from './dress';
import { FAR, FINE, TREES } from './far';
import { air, glassMaterial, glowMaterial, propMaterial } from './kit';
import { shape, type Shape } from './props';
import { fruiting, leafOf, yearPart } from './year';

const BARE = new Set(['ginkgo', 'cherry', 'plane', 'poplar', 'lime', 'persimmon', 'vine', 'bush']);
/** Leaves through the year: spring, summer, autumn. Winter has none. */
const LEAF: Record<string, [number, number, number]> = { ginkgo: [0xb4cc66, 0x7f9f48, 0xf2c22f], cherry: [0xf8d3dc, 0x7d9c55, 0xcb6a3d], plane: [0xb2c573, 0x7c9850, 0xc48f42], poplar: [0xb3c86a, 0x7a9a4e, 0xe3b83f], lime: [0xafc766, 0x6f9448, 0xdcb948], persimmon: [0xb3c86a, 0x779548, 0xcf7c3a], vine: [0xa9c25c, 0x7c9a45, 0xb9502f], bush: [0x93ad58, 0x6f8f46, 0xa8903f] };
const Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();

class Many {
  readonly mesh: THREE.InstancedMesh; private tint: THREE.InstancedBufferAttribute; n = 0;
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, readonly cap: number, shadow: boolean) {
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.tint.setUsage(THREE.DynamicDrawUsage); const g = geometry.clone(); g.setAttribute('tint', this.tint); this.mesh = new THREE.InstancedMesh(g, material, cap); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.count = 0; this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false;
  }
  clear(): void { this.n = 0; }
  add(m: THREE.Matrix4, r: number, g: number, b: number, w: number): void { if (this.n >= this.cap) return; m.toArray(this.mesh.instanceMatrix.array as unknown as number[], this.n * 16); this.tint.setXYZW(this.n++, r, g, b, w); }
  done(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; this.tint.needsUpdate = true; }
}
const flat = (x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number) => M.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, yaw), S.set(sx, sy, sz));

/** Everything that stands in the street in numbers: one draw call for each kind of thing, refilled as you walk. */
export function herd(v: ViewContext): void {
  const { sim, scene } = v, { plan } = sim, look = v.service('look'), ko = plan.lang === 'ko', dress = makeDress(plan), material = propMaterial(), lists = new Map<PropKind, Prop[]>(), many = new Map<string, Many>(); for (const p of dress.props) { const l = lists.get(p.kind); if (l) l.push(p); else lists.set(p.kind, [p]); }
  /** More than a thousand slots, so three keeps the matrices in a vertex buffer on both backends. */
  const get = (kind: Shape, leaf: number, n: number, rough = false): Many => { const k = `${kind}/${leaf}/${rough ? 'far' : ''}`; let m = many.get(k); if (!m) { const src = shape(kind, leaf, rough), mesh = src.build(material)!; mesh.geometry.deleteAttribute('uv'); many.set(k, (m = new Many(mesh.geometry, material, Math.max(1024, n), !['grate', 'peppers', 'cat', 'bird', 'pigeon', 'shutter', 'reed'].includes(kind)))); scene.add(m.mesh); } return m; };
  const season = (kind: PropKind) => leafOf(kind, yearPart(sim.now));
  const quad = new THREE.PlaneGeometry(1, 1), glass = new Many(quad, glassMaterial(), 2200, false), halos = new Many(quad, glowMaterial(), 1024, false), closed = get('shutter', 1, 2200); for (const m of [glass, halos]) { m.mesh.receiveShadow = false; m.mesh.renderOrder = m === glass ? 2 : 3; scene.add(m.mesh); }
  const shops = [...plan.buildings.values()].map(b => ({ b, f: frontOf(plan, b) })).filter(s => s.f.windows.length), lamps = dress.props.filter(p => p.kind === 'lampKo' || p.kind === 'lampFr' || p.kind === 'pole');
  let at = { x: 1e9, z: 0 }, state = -1, lit: Prop[] = [], leafKey = '';

  const things = (x: number, z: number) => {
    const hour = dateOf(sim.now).hours; for (const m of many.values()) if (m !== closed) m.clear();
    for (const [kind, list] of lists) { if (!isOut(kind, hour, ko)) continue; const far = FAR[kind] ?? 85, tree = BARE.has(kind), s = season(kind), full = tree ? s.leaf + (kind === 'persimmon' && fruiting(yearPart(sim.now)) ? 2 : 0) : 1, m = get(kind, full, Math.min(list.length, 5000)), rough = TREES.has(kind) ? get(kind, full, Math.min(list.length, 5000), true) : m, leaf = LEAF[kind], early = s.k; const plum = kind === 'cherry' && yearPart(sim.now) >= 2.9 && yearPart(sim.now) < 3.95 ? get(kind, 1, list.length) : null; for (const p of list) { const d2 = (p.x - x) ** 2 + (p.z - z) ** 2; if (d2 > far * far) continue; if (leaf && tree) { const own = ((p.x * 7.3 + p.z * 3.1) % 1 + 1) % 1, k = Math.min(2, Math.max(0, early + (early > 0 && early < 2 ? (own - 0.5) * 0.3 : 0))), i = Math.min(1, Math.floor(k)); C.setHex(leaf[i]).lerp(new THREE.Color(leaf[i + 1]), k - i).multiplyScalar(0.9 + own * 0.2); } else C.setHex(p.tint); if (plum && Math.abs(Math.round(p.x * 3 + p.z)) % 6 === 0) { C.setHex(0xf6dfe6); plum.add(flat(p.x, p.y, p.z, p.yaw, p.s * 0.82, p.s * 0.82, p.s * 0.82), C.r, C.g, C.b, 0); continue; } (d2 > FINE * FINE ? rough : m).add(flat(p.x, p.y, p.z, p.yaw, p.s, p.s, p.s), C.r, C.g, C.b, 0); } }
    for (const m of many.values()) if (m !== closed) m.done(); lit = lamps.filter(p => dist(p, { x, z }) < 120).slice(0, 900);
  };
  /** Which shops are open decides the glass, the shutters and the light on the pavement. */
  const hours = () => {
    glass.clear(); closed.clear();
    for (const { b, f } of shops) { const on = isOpen(f.shop.hours, sim.now); const shut = !on && f.open && (ko ? b.seed % 5 < 3 : b.seed % 5 < 2); for (const [a, e] of f.windows) { const p = toWorld(b, (a + e) / 2, b.d / 2 - 0.05); glass.add(flat(p.x, b.baseY + (f.y0 + f.y1) / 2, p.z, b.yaw, e - a, f.y1 - f.y0, 1), on ? 1 : 0, 0, 0, 0); if (shut) { const q = toWorld(b, (a + e) / 2, b.d / 2 + 0.05), tone = ko ? [0.68, 0.7, 0.7] : [0.5, 0.53, 0.52]; closed.add(flat(q.x, b.baseY + 0.02, q.z, b.yaw, e - a + 0.08, f.y1 - 0.02, 1), tone[0], tone[1], tone[2], 0); } }
}
    glass.done(); closed.done();
  };

  // ---------- Birds: pigeons on French squares and Korean station forecourts, gulls by the water ----------
  const R = Rng.of(`${plan.seed}/birds`), sea = plan.brief.waters.find(w => w.kind === 'sea'), birds = Array.from({ length: 46 }, (_, i) => { const gull = ko && i % 2 === 0 && !!sea, home = dress.roosts[i % Math.max(1, dress.roosts.length)]; return { gull, home, x: 0, y: 0, z: 0, yaw: R.range(0, 6), fly: 0, from: [0, 0, 0], to: [0, 0, 0], peck: R.range(0, 9), r: R.next(), a: R.range(0, 6.3) }; }), pigeons = get('pigeon', 1, 64), gulls = get('bird', 1, 64);
  const settle = (b: (typeof birds)[number]) => { const h = b.home; if (!h) return [0, -50, 0]; const a = R.range(0, 6.3), r = Math.sqrt(R.next()) * h.r, x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r; return [x, plan.heightAt(x, z), z]; }; for (const b of birds) [b.x, b.y, b.z] = settle(b);
  const fly = (dt: number, time: number, me: { x: number; z: number }) => {
    pigeons.clear(); gulls.clear(); for (const b of birds) {
      if (b.gull) { const cx = me.x + Math.sin(b.a * 3) * 60, cz = sea!.kind === 'sea' ? Math.max(me.z, sea!.southOf) + 10 : 0, a = time * (0.16 + b.r * 0.1) + b.a, r = 16 + b.r * 34, x = cx * 0.2 + b.a * 40 - 120 + Math.cos(a) * r + me.x * 0.6, y = 11 + b.r * 12 + Math.sin(time * 0.4 + b.a) * 2; M.compose(V.set(x, y, cz + Math.sin(a) * r), Q.setFromAxisAngle(UP, -a), S.setScalar(2.4)); gulls.add(M, 1, 1, 1, Math.sin(time * 0.3 + b.a * 5) > 0.2 ? 0.45 : 0.05); continue; }
      if (dist(b, me) > 130) continue; if (!b.fly && dist(b, me) < 2.6) { b.fly = 0.001; b.from = [b.x, b.y, b.z]; b.to = settle(b); b.yaw = Math.atan2(b.to[0] - b.x, b.to[2] - b.z); }
      if (b.fly) { b.fly = Math.min(1, b.fly + dt / 2.6); const k = b.fly, e = k * k * (3 - 2 * k); b.x = b.from[0] + (b.to[0] - b.from[0]) * e; b.z = b.from[2] + (b.to[2] - b.from[2]) * e; b.y = b.from[1] + (b.to[1] - b.from[1]) * e + Math.sin(Math.PI * k) * (3 + b.r * 2.5); if (k >= 1) b.fly = 0; }
      else if (Math.sin(time * 0.7 + b.peck * 9) > 0.93) { b.yaw += dt * 2.4 * (b.r > 0.5 ? 1 : -1); b.x += Math.sin(b.yaw) * dt * 0.4; b.z += Math.cos(b.yaw) * dt * 0.4; }
      const nod = b.fly ? 0 : Math.max(0, Math.sin(time * 5 + b.peck)) * (Math.sin(time * 0.6 + b.peck) > 0 ? 0.5 : 0); M.compose(V.set(b.x, b.y, b.z), Q.setFromAxisAngle(UP, b.yaw).multiply(TIP.setFromAxisAngle(X, nod)), S.setScalar(1.15)); pigeons.add(M, 1, 1, 1, b.fly ? 1 : 0);
    } pigeons.done(); gulls.done();
  };
  const TIP = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);

  v.frame(f => {
    const h = dateOf(sim.now).hours; air.night.value = look.night(); air.hour.value = h < 5 ? h + 24 : h; try { const w = sim.service('weather' as never) as { now(): { wet: number; cover: number; wind: number } }, n = w.now(); air.wet.value = n.wet; air.snow.value = n.cover; air.wind.value = n.wind; } catch { /* No weather in this build. */ }
    const key = `${Math.floor(yearPart(sim.now) * 4)}/${Math.floor(h * 2)}`, moved = dist(at, f.focus) > 12, slot = Math.floor(sim.now / 600); if (moved || key !== leafKey) { at = { x: f.focus.x, z: f.focus.z }; leafKey = key; things(at.x, at.z); } if (moved || slot !== state) { state = slot; hours(); }
    fly(f.dt, f.time, sim.player.pose);
    halos.clear(); if (air.night.value as number > 0.05) { Q.copy(v.camera.quaternion); for (const p of lit) { if (dist(p, f.focus) > 85) continue; const l = p.kind === 'lampKo' ? [-1.9, 7.25, 2.2] : p.kind === 'pole' ? [1.05, 6.66, 1.8] : [0, 3.4, 2], q = toWorld(p, 0, l[0] * p.s); M.compose(V.set(q.x, p.y + l[1] * p.s, q.z), Q, S.setScalar(l[2] * p.s)); C.setHex(p.kind === 'lampKo' ? 0xdfe6ff : 0xffc27a); halos.add(M, C.r, C.g, C.b, 0.5); } } halos.done();
  }, 60);

  // Wires against the sky
  if (dress.wires.length) { const line = new THREE.LineBasicNodeMaterial({ color: 0x23272a }); v.chunks({ id: 'wires', reach: 3, build(c) { if (!heads(c)) return null; const p: number[] = []; for (const [x0, y0, z0, x1, y1, z1] of dress.wires) { const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; if (mx < c.x0 || mx >= c.x0 + BLOCK || mz < c.z0 || mz >= c.z0 + BLOCK) continue; const sag = Math.hypot(x1 - x0, z1 - z0) * 0.028, n = 8, A = (t: number) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t), z0 + (z1 - z0) * t]; for (let i = 0; i < n; i++) p.push(...A(i / n), ...A((i + 1) / n)); } if (!p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeBoundingSphere(); return new THREE.LineSegments(g, line); } }); }
}
