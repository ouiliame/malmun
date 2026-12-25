import * as THREE from 'three/webgpu';
import { float, mix, positionLocal, smoothstep, vec2, vec3 } from 'three/tsl';
import { air, noise, skyTone, type N } from './air';

/** The sky as three flat printings: a wiped gradient, clouds cut in two tones, and one disc. */
export function makeSky(): THREE.Mesh {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false }), d: N = (positionLocal as N).normalize(), y = d.y, day = float(1).sub(air.dark as N);
  const plane = d.xz.div(y.max(0).add(0.16)), at = plane.mul(0.05).add(air.drift), warp = noise(at.mul(0.6)).a.sub(0.5).mul(0.07), n = noise(at.add(vec2(warp, warp.mul(0.6)))).r.mul(0.74).add(noise(at.mul(2.3)).g.mul(0.26)), toSun = noise(at.add(vec2(warp, warp.mul(0.6))).add((air.sunDir as N).xz.mul(0.022))).r.mul(0.74).add(noise(at.mul(2.3)).g.mul(0.26));
  const edge = mix(0.9, 0.02, air.cloud), rim = smoothstep(0.015, 0.12, y), body = smoothstep(edge, edge.add(0.035), n).mul(rim), thick = smoothstep(edge.add(0.05), edge.add(0.3), n), lit = smoothstep(-0.015, 0.03, n.sub(toSun));
  const facing = d.dot(air.sunDir), near = smoothstep(0.55, 1, facing), white = mix(mix(air.low, vec3(1, 0.985, 0.95), 0.72), air.sunColor, near.mul(0.35)).mul((air.sunUp as N).mul(0.5).add(day.mul(0.44)).add(0.035)), under = mix((air.shade as N).mul(1.15).add((air.mid as N).mul(0.42)), air.low, 0.3).mul((air.sunUp as N).mul(0.35).add(day.mul(0.38)).add(0.14));
  const grey = smoothstep(0.7, 1, air.cloud), cloud = mix(mix(under, white, lit.mul(0.85).add(thick.oneMinus().mul(0.25)).min(1)), mix(air.mid, air.low, thick.oneMinus()).mul(0.86), grey.mul(0.85));
  const halo = smoothstep(0.86, 1, facing).pow(2).mul(0.32).add(smoothstep(0.982, 1, facing).mul(0.4)).mul(air.sunUp), disc = smoothstep(0.99925, 0.99945, facing).mul(smoothstep(-0.03, 0.01, y));
  // The moon shows the phase it should
  const R = 0.021, mx = d.dot(air.moonSide).div(R), up = (air.moonDir as N).cross(air.moonSide), my = d.dot(up).div(R), rr = mx.mul(mx).add(my.mul(my)), front = smoothstep(0.9, 0.95, d.dot(air.moonDir)), nz = rr.oneMinus().max(0).sqrt(), ph = (air.phase as N).mul(6.28318), face = smoothstep(-0.06, 0.12, mx.mul(ph.sin()).sub(nz.mul(ph.cos()))), moon = smoothstep(1.03, 0.95, rr).mul(front).mul(face).mul(smoothstep(0, 0.05, y)).mul(noise(vec2(mx, my).mul(0.09)).r.mul(0.25).add(0.82));
  const star = smoothstep(0.988, 1, noise(plane.mul(0.62)).b).mul(noise(plane.mul(0.11)).r).mul(smoothstep(0.55, 1, air.dark)).mul(smoothstep(0.05, 0.35, y)).mul((air.lamps as N).mul(-0.5).add(1.7));
  const base = skyTone(y.max(0)).add((air.sunColor as N).mul(halo)).add(vec3(0.95, 0.97, 1).mul(star)).add(vec3(1, 0.96, 0.86).mul(moon).mul(day.mul(-0.65).add(1.25))).add((air.sunColor as N).mul(disc).mul(5)), veil = mix(0.94, 0.985, grey);
  m.colorNode = mix(mix(base, cloud, body.mul(veil)), air.low, float(air.haze as N).mul(smoothstep(0.55, 0, y))).add(vec3(0.7, 0.78, 1).mul(air.flash).mul(body.mul(0.8).add(0.3)));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 40, 24), m); dome.renderOrder = -10; dome.frustumCulled = false; dome.castShadow = dome.receiveShadow = false; return dome;
}
