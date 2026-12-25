import * as THREE from 'three/webgpu';
import { float, mix, positionLocal, smoothstep, vec3 } from 'three/tsl';
import { shared } from '../../look/air';
import type { Building } from '../../core';

/** While a room is looked into from outside, the city makes way for a sheet of coloured board with the room standing on it like a paper model.
 *  Done with the lens's layers: the board, the room and the people in it are on a layer of their own (1 and 2 belong to the shadows, see look/shade.ts), and nobody else's drawing is touched. */
export const MODEL = 5;
type N = any;
const INKS: Record<string, [number, number]> = { yunpo: [0x4d6d72, 0x101a27], clervanne: [0x66555d, 0x17131f], salvane: [0x4a6186, 0x10182c] };
export function makeBoard(scene: THREE.Scene, town: string) {
  const [day, night] = INKS[town] ?? INKS.yunpo, D = new THREE.Color(day), M = new THREE.Color(night), ink = shared(new THREE.Color()), half = shared(new THREE.Vector2(5, 5));
  const flat = (o: object) => new THREE.MeshBasicNodeMaterial({ fog: false, depthTest: false, depthWrite: false, ...o });
  const wall = flat({ side: THREE.BackSide }); wall.colorNode = vec3(ink as N); const back = new THREE.Mesh(new THREE.BoxGeometry(400, 400, 400), wall); back.renderOrder = -30;
  // The model's own soft shadow on the board, deepest under its edge
  const pad = flat({}), P = positionLocal as N, q = P.xy.abs().sub(half as N), d = q.max(0).length().add(q.x.max(q.y).min(0)); pad.colorNode = vec3(ink as N).mul(mix(float(0.52), float(1), smoothstep(-0.4, 5.2, d).pow(0.55))); const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), pad); shade.renderOrder = -29; shade.geometry.dispose(); shade.geometry = new THREE.PlaneGeometry(90, 90); shade.rotation.order = 'YXZ';
  const all = [back, shade]; for (const m of all) { m.layers.set(MODEL); m.frustumCulled = false; m.visible = false; scene.add(m); }
  return {
    on: false,
    set(on: boolean, b: Building | null, floorY: number, dark: number, eye: THREE.Vector3): void {
      this.on = on; for (const m of all) m.visible = on; if (!on || !b) return; (ink.value as THREE.Color).copy(D).lerp(M, Math.min(1, dark * 1.25)); (half.value as THREE.Vector2).set(b.w / 2 - 0.1, b.d / 2 - 0.1); back.position.copy(eye);
      shade.position.set(b.x, floorY - 0.17, b.z); shade.rotation.set(-Math.PI / 2, b.yaw, 0);
    },
  };
}
