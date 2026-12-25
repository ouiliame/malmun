import * as THREE from 'three/webgpu';
import { Fn, shadow } from 'three/tsl';
import type { N } from './air';

/** The sun's shadow in two maps. Houses, trees and furniture stand still, so theirs is drawn again only when you have walked on, the sun has moved or a street has been built.
 *  People and vehicles have a small one of their own, drawn every other frame. Between them the city is not drawn twice for the sake of its shadows. */
const MOVES = 1, STANDS = 2, moving = (name: string) => /^(people|move)/.test(name);
class Lamp extends THREE.Object3D { target = new THREE.Object3D(); castShadow = true; shadow!: THREE.DirectionalLightShadow }
class TwoMaps extends THREE.ShadowBaseNode { constructor(light: THREE.Light, readonly a: N, readonly b: N) { super(light); } setup(_builder: N): N { return (Fn as N)((b: N) => { (this as N).setupShadowPosition(b); return this.a.mul(this.b); })(); } }

/** When the still map is out of date. Pure, for the tests. */
export interface Stand { x: number; z: number; sx: number; sy: number; sz: number; key: string; at: number }
export const stale = (was: Stand | null, now: Stand): boolean => !was || was.key !== now.key || Math.hypot(now.x - was.x, now.z - was.z) > 2 || was.sx * now.sx + was.sy * now.sy + was.sz * now.sz < Math.cos((0.2 * Math.PI) / 180) || now.at - was.at > 1.5;

export function sunShade(sun: THREE.DirectionalLight, scene: THREE.Scene) {
  const map = (size: number, half: number, layer: number): Lamp => { const l = new Lamp(), s = sun.shadow.clone() as THREE.DirectionalLightShadow; s.mapSize.set(size, size); const c = s.camera; c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = 460; c.layers.set(layer); s.autoUpdate = false; s.needsUpdate = true; l.shadow = s; scene.add(l, l.target); return l; };
  const still = map(2048, 70, STANDS), live = map(1024, 36, MOVES), node = new TwoMaps(sun, shadow(still as N, still.shadow), shadow(live as N, live.shadow)); (sun.shadow as N).shadowNode = node; let last: Stand | null = null, turn = 0;
  const put = (l: Lamp, x: number, y: number, z: number, d: { x: number; y: number; z: number }) => { const c = l.shadow.camera, g = (c.right - c.left) / l.shadow.mapSize.width; x = Math.round(x / g) * g; z = Math.round(z / g) * g; l.target.position.set(x, y, z); l.position.set(x + d.x * 210, y + d.y * 210, z + d.z * 210); l.updateMatrixWorld(); l.target.updateMatrixWorld(); l.shadow.needsUpdate = true; };
  return {
    /** Towards the light, a unit vector; `place` changes when a house is opened up. */
    aim(focus: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, time: number, place: string | null): void {
      const now: Stand = { x: focus.x, z: focus.z, sx: dir.x, sy: dir.y, sz: dir.z, key: `${place}/${scene.children.length}`, at: time };
      if (stale(last, now)) { last = now; for (const o of scene.children) { const l = moving(o.name) ? MOVES : STANDS; o.traverse(m => m.layers.enable(l)); } put(still, focus.x, focus.y, focus.z, dir); }
      if (turn++ % 2 === 0) put(live, focus.x, focus.y, focus.z, dir);
    },
    /** For slow machines. */ coarser(): void { for (const l of [still, live]) { l.shadow.mapSize.multiplyScalar(0.5); l.shadow.needsUpdate = true; } last = null; },
  };
}
