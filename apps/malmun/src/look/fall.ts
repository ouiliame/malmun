import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cross, float, fract, mix, normalize, positionGeometry, sin, smoothstep, step, time, uniform, varying, vec3 } from 'three/tsl';
import { air, fieldAt, heightOf, lampOf, UNDER, type N, shared } from './air';

/** Things that come down: a box of them moves with the camera, wraps around, and stops at the first roof. */
export type Falling = 'rain' | 'snow' | 'petal';
export function makeFall(kind: Falling, count: number, ko: boolean): { mesh: THREE.Mesh; amount: N; tint: N } {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('uv', q.getAttribute('uv')); const s = new Float32Array(count * 4); let r = 7; const rnd = () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296); for (let i = 0; i < s.length; i++) s[i] = rnd(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = count;
  const amount = shared(0), tint = shared(new THREE.Color(1, 1, 1)), seed: N = attribute('seed', 'vec4'), W: N = air.wind, cam: N = cameraPosition, c: N = positionGeometry, box = kind === 'rain' ? vec3(26, 17, 26) : kind === 'snow' ? vec3(30, 15, 30) : vec3(34, 9, 34);
  const v = kind === 'rain' ? vec3(W.x.mul(3.4), seed.w.mul(-3).sub(10.5), W.y.mul(3.4)) : kind === 'snow' ? vec3(W.x.mul(1.6), seed.w.mul(-0.5).sub(0.9), W.y.mul(1.6)) : vec3(W.x.mul(1.5).add(0.25), seed.w.mul(-0.3).sub(0.55), W.y.mul(1.5));
  const at = fract(seed.xyz.add(v.mul(time).div(box)).sub(cam.div(box))).mul(box).add(cam).sub(box.mul(0.5)), sway = kind === 'rain' ? vec3(0) : vec3(sin(time.mul(1.1).add(seed.x.mul(40))).mul(0.35), 0, sin(time.mul(0.9).add(seed.z.mul(40))).mul(0.35)), p = at.add(sway).toVar(), f = fieldAt(p.xz, true).toVar();
  const show = step(heightOf(f), p.y).mul(step(p.y, UNDER)).mul(step(seed.w, amount)), away = p.sub(cam), dir = normalize(v), side = normalize(cross(kind === 'rain' ? dir : vec3(0, 1, 0), away)), spin = time.mul(2.2).add(seed.y.mul(60));
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  if (kind === 'rain') m.positionNode = p.add(dir.mul(c.y).mul(0.62)).add(side.mul(c.x).mul(0.011)).mul(show).add(cam.mul(show.oneMinus()));
  else { const k = kind === 'snow' ? seed.y.mul(0.028).add(0.022) : float(ko ? 0.042 : 0.052), flat = kind === 'snow' ? float(1) : sin(spin).mul(0.7).add(0.3); m.positionNode = p.add(side.mul(c.x).mul(k)).add(vec3(0, 1, 0).mul(c.y).mul(k).mul(flat)).mul(show).add(cam.mul(show.oneMinus())); }
  const glow: N = varying(lampOf(f)), close: N = varying(smoothstep(kind === 'petal' ? 1.8 : 0.6, kind === 'petal' ? 4 : 2.4, away.length()).mul(smoothstep(15, 9, away.length()))), u = c.xy.length();
  m.colorNode = kind === 'rain' ? mix(air.low, vec3(0.9, 0.95, 1), 0.45).mul((air.sky as N).mul(0.55).add(0.16)).add(glow.mul(0.9)) : (tint as N).mul((air.sky as N).mul(0.5).add((air.sunUp as N).mul(0.35)).add(0.08)).add((tint as N).mul(glow).mul(0.6));
  m.opacityNode = kind === 'rain' ? close.mul(c.y.abs().mul(-1.7).add(0.95).max(0)).mul(0.42) : close.mul(smoothstep(0.5, kind === 'snow' ? 0.16 : 0.42, u)); m.fog = false;
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 20; mesh.castShadow = false; return { mesh, amount, tint };
}
