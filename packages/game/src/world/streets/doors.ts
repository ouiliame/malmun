import * as THREE from 'three/webgpu';
import { toWorld, type Door, type DoorId, type ViewContext } from '../../core';
import { MeshMaker } from '../../engine/mesh';
/** Doors stand where the plan says and turn as the simulation opens them. The shut ones of a square are one mesh; a door that moves gets its own until it is shut again. */
interface Leaf { d: Door; tone: number; shop: boolean; k: number; own: THREE.Mesh | null; square: Square }
interface Square { g: THREE.Group; still: THREE.Mesh | null; leaves: Leaf[]; stale: boolean }
export function doors(v: ViewContext): void {
  const { sim } = v, look = v.service('look'), ko = sim.plan.lang === 'ko', col = look.color.bind(look), street = [...sim.plan.doors.values()].filter(d => d.a === null), moving = new Set<Leaf>(), squares = new Set<Square>(), leaves = new Map<DoorId, Leaf>(), paint = look.material('paint', { vertex: true }), shade = new THREE.Color();
  /** One leaf, hinged at its left side, either where it stands or at the origin. */
  const cut = (m: MeshMaker, l: Leaf, at: { x: number; y: number; z: number; yaw: number }) => { const { w, h } = l.d, s = Math.sin(at.yaw), c = Math.cos(at.yaw), box = (dx: number, y: number, bw: number, bh: number, bd: number, k: number, under = false) => m.box(at.x + dx * c, at.y + y, at.z - dx * s, bw, bh, bd, at.yaw, k, under); box(w / 2, 0.03, w - 0.04, h - 0.05, 0.06, l.tone, true); if (l.shop) box(w / 2, 0.75, w * 0.66, 1.1, 0.075, 0x4a5b60); else for (const y of [0.25, 1.15]) box(w / 2, y, w * 0.62, 0.7, 0.075, shade.setHex(l.tone).multiplyScalar(0.82).getHex()); box(w - 0.13, 1, 0.05, 0.05, 0.16, 0xd9c48a); };
  const still = (q: Square) => { q.stale = false; if (q.still) { q.g.remove(q.still); q.still.geometry.dispose(); q.still = null; } const shut = q.leaves.filter(l => !l.own); if (!shut.length) return; const m = new MeshMaker(); for (const l of shut) { const p = toWorld(l.d.at, -l.d.w / 2, -0.1); cut(m, l, { x: p.x, y: l.d.at.y, z: p.z, yaw: l.d.at.yaw }); } const o = m.build(paint)!; o.matrixAutoUpdate = false; o.updateMatrix(); q.still = o; q.g.add(o); };
  const loose = (l: Leaf) => { if (l.own) return; const m = new MeshMaker(); cut(m, l, { x: 0, y: 0, z: 0, yaw: 0 }); l.own = m.build(paint)!; l.own.matrixAutoUpdate = false; l.square.g.add(l.own); l.square.stale = true; moving.add(l); place(l); };
  const place = (l: Leaf) => { const slide = l.d.kind === 'slide', p = toWorld(l.d.at, -l.d.w / 2 - (slide ? l.k * l.d.w * 0.94 : 0), -0.1 + (slide ? 0.16 * Math.min(1, l.k * 8) : 0)); l.own!.position.set(p.x, l.d.at.y, p.z); l.own!.rotation.y = l.d.at.yaw + (slide ? 0 : l.k * 1.75); l.own!.updateMatrix(); };
  v.chunks({ id: 'doors', reach: 1, build(c) {
    const q: Square = { g: new THREE.Group(), still: null, leaves: [], stale: false };
    for (const d of street) { if (d.at.x < c.x0 || d.at.x >= c.x0 + 64 || d.at.z < c.z0 || d.at.z >= c.z0 + 64) continue; const kind = sim.place(d.b).kind, shop = kind !== 'home' && kind !== 'stairwell', k = Math.abs(d.id.length * 7 + Math.round(d.at.x)), l: Leaf = { d, shop, tone: ko ? (shop ? 0x9aa3a4 : [0x3f6f63, 0x6f7a80, 0x7a5236][k % 3]) : col(['door.green', 'door.red', 'door.blue'][k % 3]), k: sim.doors.get(d.id)!.open ? 1 : 0, own: null, square: q }; q.leaves.push(l); leaves.set(d.id, l); if (l.k) loose(l); }
    if (!q.leaves.length) return null; still(q); squares.add(q); return q.g;
  } });
  sim.bus.on('door.moved', e => { const l = leaves.get(e.door); if (l) loose(l); });
  v.frame(f => {
    for (const l of moving) { const to = sim.doors.get(l.d.id)!.open ? 1 : 0; if (!l.square.g.parent) { moving.delete(l); continue; } if (l.k === to) { if (!to) { l.square.g.remove(l.own!); l.own!.geometry.dispose(); l.own = null; l.square.stale = true; moving.delete(l); } continue; } l.k += (to - l.k) * (1 - Math.exp(-f.dt * 7)); if (Math.abs(to - l.k) < 0.002) l.k = to; place(l); }
    for (const q of squares) { if (q.g.parent) { if (q.stale) still(q); } else if (f.time % 5 < 0.1) { squares.delete(q); for (const l of q.leaves) if (leaves.get(l.d.id) === l) leaves.delete(l.d.id); } }
  });
}
