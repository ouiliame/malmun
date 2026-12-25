import * as THREE from 'three/webgpu';
import { exp, float, Fn, mix, normalWorld, positionWorld, select, shadow, smoothstep, step, uniform, vec3 } from 'three/tsl';
import { air, CityLight, CityLightNode, fieldAt, heightOf, lampOf, UNDER, type N } from '../../src/look/air';

/** The open sky as a lamp the size of the sky. The game gives every street the same light from above; here each picture of a frame asks whether one direction of the sky, another for every picture, is free or has a roof, a tree or a person in the way.
 *  Sixty-four answers later there is soft shade under eaves, in lanes, under chins and round the soles of shoes. */
class Lamp extends THREE.Object3D { target = new THREE.Object3D(); castShadow = true; shadow!: THREE.DirectionalLightShadow }
class OneMap extends THREE.ShadowBaseNode { constructor(light: THREE.Light, readonly a: N) { super(light); } setup(_b: N): N { return (Fn as N)((b: N) => { (this as N).setupShadowPosition(b); return this.a; })(); } }
export const dome = { lamp: null as Lamp | null, node: null as N, /** Where this picture looks up to. */ way: uniform(new THREE.Vector3(0, 1, 0)) as N, /** 0 as in the game .. 1. */ depth: uniform(0.85) as N, half: 30 };
/** What window.ts puts in the place of the light of a room, and what it wants done for every picture; it may say where the dome is to look. */
export const indoor = { light: null as ((room: N, n: N, p: N, m: { name?: string }) => N) | null, aim: null as ((a: number, b: number) => [number, number, number]) | null };

/** src/look/air.ts CityLightNode, with the sky's part held back where the sky is hidden. */
class FilmSkyNode extends CityLightNode {
  static get type() { return 'FilmSkyNode'; }
  setup(builder: N): N {
    const n: N = normalWorld, p: N = positionWorld, s: N = fieldAt(p.xz.add(n.xz.mul(0.55))).toVar(), h = heightOf(s), inside = step(p.y, h).max(step(UNDER, p.y)), up: N = n.dot(dome.way), seen: N = dome.node ? select(up.lessThan(0.08), float(1), dome.node) : float(1), free = mix(float(1), seen, (dome.depth as N).mul(smoothstep(-0.1, 0.5, n.y.mul(0.5).add(0.5))));
    const sky = float(1).add((dome.depth as N).mul(0.28)).mul(mix((air.bounce as N).mul(air.sky).mul(0.95).mul(mix(float(1), free, 0.5)), (air.ambient as N).mul(free), n.y.mul(0.5).add(0.5))).add(vec3(0.75, 0.8, 1).mul(air.flash).mul(3));
    const pool = lampOf(s), lift = float(1).add((air.night as N).mul(smoothstep(0.3, 0.02, pool.g))), lamp = pool.mul(exp(p.y.sub(h).sub(1.6).max(0).mul(-0.24))).mul(n.y.mul(0.2).add(0.8));
    const room = mix(vec3(1.62, 1.5, 1.32).mul(float(air.sky as N).mul(0.55).add(0.35)), vec3(2.35, 1.72, 1.12), air.dark).mul(n.y.mul(0.16).add(0.84));
    const F: N = air.face, lent = vec3(1.7, 1.42, 1.16).mul(smoothstep(0.75, 0.1, p.sub(F.xyz).length())).mul(F.w);
    builder.context.irradiance.addAssign(mix(sky.mul(lift).add(lamp), indoor.light ? indoor.light(room, n, p, builder.material) : room, inside).add(lent)); return null;
  }
}
export function openSky(scene: THREE.Scene, size = 2048): void {
  const l = new Lamp(), s = new THREE.DirectionalLight().shadow as THREE.DirectionalLightShadow; s.mapSize.set(size, size); const c = s.camera, h = dome.half; c.left = c.bottom = -h; c.right = c.top = h; c.near = 1; c.far = 420; c.layers.set(1); c.layers.enable(2); s.autoUpdate = false; s.needsUpdate = true; s.bias = -0.0006; s.normalBias = 0.05; s.radius = 1; l.shadow = s; l.name = 'sky lamp'; scene.add(l, l.target); dome.lamp = l; dome.node = new OneMap(l as never, shadow(l as never, s)); (CityLight as N).registerNode(FilmSkyNode);
}
/** Points the sky's lamp for one picture: `a`, `b` 0..1. More directions near the top, as light falls. */
export function lookUp(at: { x: number; y: number; z: number }, a: number, b: number): void { const l = dome.lamp; if (!l) return; const spot = indoor.aim?.(a, b); if (spot) at = { x: spot[0], y: spot[1], z: spot[2] }; const r = Math.sqrt(a * 0.94), q = b * Math.PI * 2, d = dome.way.value as THREE.Vector3; d.set(Math.cos(q) * r, Math.sqrt(1 - r * r), Math.sin(q) * r); l.target.position.set(at.x, at.y, at.z); l.position.set(at.x + d.x * 180, at.y + d.y * 180, at.z + d.z * 180); l.updateMatrixWorld(); l.target.updateMatrixWorld(); l.shadow.needsUpdate = true; }
