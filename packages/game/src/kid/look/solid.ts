import * as THREE from 'three/webgpu';
import { toWorld, type Sim, type ViewContext } from '../../core';
import type { V } from './lens';

/** The slab of an open door as src/places/interiors and src/world/streets hang it: turned 1.7 on its hinge, gone from the solid world so that people can pass, but still in the way of a lens. Metres to the first one. */
export function leaves(sim: Sim, from: V, dir: V, max: number): number {
  let far = max; for (const id of sim.player.place ? sim.place(sim.player.place).doors : []) {
    if (!sim.doors.get(id)?.open) continue; const d = sim.plan.doors.get(id)!; if (Math.hypot(d.at.x - from.x, d.at.z - from.z) > 5) continue;
    const h = toWorld(d.at, -d.w / 2, -0.05), a = d.at.yaw + 1.7, ux = Math.cos(a), uz = -Math.sin(a), nx = uz, nz = -ux, q = (from.x - h.x) * nx + (from.z - h.z) * nz, v = dir.x * nx + dir.z * nz, thick = 0.09;
    const t = Math.abs(q) < thick ? 0 : Math.abs(v) < 1e-6 ? -1 : (Math.sign(q) * thick - q) / v; if (t < 0 || t >= far) continue; const along = (from.x + dir.x * t - h.x) * ux + (from.z + dir.z * t - h.z) * uz, y = from.y + dir.y * t - d.at.y; if (along > -0.08 && along < d.w + 0.08 && y > -0.1 && y < d.h + 0.05) far = t;
  } return far;
}
/** Asks the drawn room itself, as the solid world knows no sofa backs and no hanging things. Too slow for every frame, quick enough now and then. */
export function makeSolid(v: ViewContext): { clear(eye: V, head: V): boolean } {
  const ray = new THREE.Raycaster(), from = new THREE.Vector3(), dir = new THREE.Vector3(), rooms = () => (globalThis as { interiorsView?: { live: Map<string, { group: THREE.Group }> } }).interiorsView; ray.layers.enableAll();
  return { clear(eye, head) {
    const { sim, scene } = v, place = sim.player.place, room = place && rooms()?.live.get(place)?.group; if (!room) return true; from.set(head.x, head.y, head.z); dir.set(eye.x - head.x, eye.y - head.y, eye.z - head.z); const d = dir.length(); if (d < 0.4) return true; dir.divideScalar(d); if (leaves(sim, { ...head }, { x: dir.x, y: dir.y, z: dir.z }, d) < d - 0.02) return false;
    const all: THREE.Object3D[] = [room]; for (const n of ['acorns', 'family']) { const o = scene.getObjectByName(n); if (o?.visible) all.push(o); }
    // Both ways, for a sheet of glass or board has only one side.
    ray.near = 0.2; ray.far = d + 0.06; ray.set(from, dir); if (ray.intersectObjects(all, true).some(h => shown(h.object))) return false; from.set(eye.x, eye.y, eye.z); dir.negate(); ray.near = 0; ray.far = d - 0.2; ray.set(from, dir); return !ray.intersectObjects(all, true).some(h => shown(h.object));
  } };
}
const shown = (o: THREE.Object3D | null): boolean => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
