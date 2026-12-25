import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, float, floor, fract, hash, materialColor, max, mix, normalWorld, positionGeometry, positionLocal, positionWorld, sin, smoothstep, step, time, uv, vec2, vec3 } from 'three/tsl';
import type { LookService, MaterialKind } from '../core';
import { air, fieldAt, fresnel, heightOf, lampOf, mirror, noise, openSky, wetShine, type N } from './air';
import { PALETTE } from './palette';

const SNOW = vec3(0.86, 0.9, 0.95);
/** Rain darkens, snow settles on what faces the sky; neither comes indoors. */
function weathered(base: N, drink = 0.3): N {
  const p: N = positionWorld, open = openSky(), up = smoothstep(0.35, 0.75, normalWorld.y), patch = noise(p.xz.mul(0.045)).r.mul(0.5).add(noise(p.xz.mul(0.4)).g.mul(0.5));
  const damp = base.mul(float(1).sub((air.wet as N).mul(open).mul(up.mul(0.7).add(0.3)).mul(drink)));
  return mix(damp, SNOW, smoothstep(patch.mul(0.75), patch.mul(0.75).add(0.16), air.cover).mul(up).mul(open).mul(smoothstep(0, 0.08, air.cover)));
}
/** Fine unevenness, like ink that took a little differently to the paper. */
const uneven = (p: N, by = 0.08): N => noise(p).g.sub(0.5).mul(by).add(1).mul(noise(p.mul(0.13)).r.sub(0.5).mul(by).add(1));
const wallUv = (): N => { const p: N = positionWorld, n: N = normalWorld; return mix(vec2(p.x.add(p.z), p.y), p.xz, step(0.7, n.y.abs())); };

/** What the wall is made of, told by its colour: brick; in France dressed stone in courses, or render; in Korea concrete with the marks of its boards, or small tile. Drawn only as strongly as the distance allows. */
function walling(ko: boolean, base: N, p: N, seed: N): N {
  const far = positionWorld.sub(cameraPosition).length(), near = smoothstep(34, 9, far), mid = smoothstep(75, 25, far), tone = base.r.max(base.g).max(base.b), dull = float(1).sub(base.r.min(base.g).min(base.b).div(tone.max(0.01)));
  // One rule for all: rows of height h, pieces of length l, each row pushed on by half. Joints are lines, and every piece takes its own tone.
  const laid = (l: number, h: number, joint: number, vary: number): N => { const row = floor(p.y.div(h)), x = p.x.div(l).add(fract(row.mul(0.5))), id = hash(floor(x).mul(13.7).add(row.mul(57.1)).add(seed).add(4000)), e = fract(x).sub(0.5).abs().sub(0.5).negate().mul(l), f = fract(p.y.div(h)).sub(0.5).abs().sub(0.5).negate().mul(h), gap = smoothstep(joint, joint * 0.4, e.min(f)); return float(1).add(id.sub(0.5).mul(vary).mul(mid)).sub(gap.mul(near).mul(0.16)); };
  const brick = laid(0.24, 0.08, 0.009, 0.2), isBrick = step(base.g.mul(2.1), base.r);
  if (ko) { const board = laid(1.8, 0.9, 0.018, 0.035), tie = smoothstep(0.02, 0.011, vec2(fract(p.x.div(0.9)).sub(0.5).mul(0.9), fract(p.y.div(0.9)).sub(0.5).mul(0.9)).length()).mul(near).mul(0.15), tile = laid(0.3, 0.1, 0.007, 0.06); return mix(mix(tile, board.sub(tie), step(dull, 0.2)), brick, isBrick); }
  const stone = laid(0.78, 0.36, 0.012, 0.075), render = noise(p.mul(0.17)).g.sub(0.5).mul(0.07).mul(mid).add(1); return mix(mix(render, stone, step(base.b.mul(1.18), base.r).mul(step(0.55, tone))), brick, isBrick);
}
function facade(ko: boolean, base: N): THREE.Material {
  // uv is metres along the wall and up from the ground floor; `cell` holds floor height, window pitch, building seed, and 0 for a blank wall.
  const m = new THREE.MeshLambertNodeMaterial(), c: N = attribute('cell', 'vec4'), p: N = uv(), gx = p.x.div(c.y), gy = p.y.div(c.x), fx = fract(gx).sub(0.5).mul(c.y), fy = fract(gy).mul(c.x), id = hash(floor(gx).mul(17.3).add(floor(gy).mul(91.7)).add(c.z)), id2 = fract(id.mul(57.31)), up = step(1, gy).mul(c.w);
  const wide = ko ? 0.72 : 0.5, lo = ko ? 0.95 : 0.5, hi = ko ? 2.25 : 2.4, box = (hw: number, a: number, b: number, o = 0.03) => smoothstep(hw + o, hw, fx.abs()).mul(smoothstep(a - o, a, fy)).mul(smoothstep(b + o, b, fy)).mul(up);
  const pane = box(wide, lo, hi), frame = box(wide + 0.09, lo - 0.09, hi + 0.11), sill = box(wide + 0.17, lo - 0.19, lo - 0.08), under = box(wide + 0.12, lo - 0.34, lo - 0.19, 0.1);
  const bar = ko ? max(step(fx.abs(), 0.025), step(fy.sub(lo + 0.02).abs(), 0.03)) : max(step(fx.abs(), 0.028), max(step(fy.sub(1.35).abs(), 0.018), step(fy.sub(1.95).abs(), 0.018)));
  // Each window keeps its own hours, curtains and lamp
  const lit = step(id, (air.windows as N).mul(ko ? 0.66 : 0.52)), open = id2.mul(0.8).add(0.1).mul(wide), drawn = step(open, fx.abs()).mul(step(0.35, fract(id.mul(131)))), high = smoothstep(lo, hi, fy);
  const lampTone = ko ? mix(vec3(1, 0.93, 0.8), vec3(1, 0.68, 0.36), step(0.55, id2)) : mix(vec3(1, 0.72, 0.4), vec3(1, 0.83, 0.58), id2), tv = step(0.93, fract(id.mul(311))).mul(ko ? 1 : 0.7), flick = noise(vec2(time.mul(0.21), id)).g, glow = mix(lampTone.mul(high.mul(0.55).add(0.5)), vec3(0.35, 0.55, 1).mul(flick.mul(0.8).add(0.25)), tv).mul(mix(1, 0.62, drawn));
  const V: N = cameraPosition.sub(positionWorld).normalize(), edge = V.dot(normalWorld).max(0).oneMinus(), sky = (air.mid as N).mul(0.5).add((air.low as N).mul(0.35)), glass = mix(mix(vec3(0.05, 0.085, 0.11), vec3(0.42, 0.42, 0.38), drawn.mul(0.75)).mul(high.mul(0.4).add(0.75)), sky, edge.mul(edge).mul(0.75).add(high.mul(0.22)).add(0.08));
  const grime = smoothstep(0, 1.3, p.y).mul(0.1).add(0.9).mul(noise(p.mul(0.03)).r.mul(0.07).add(0.965)), course = float(1).sub(step(fract(gy).mul(c.x), 0.07).mul(up).mul(0.09)).sub(under.mul(0.1));
  const wall = base.mul(grime).mul(course).mul(walling(ko, base, p, c.z)), trim = ko ? vec3(0.6, 0.63, 0.62) : vec3(0.9, 0.87, 0.78);
  m.colorNode = weathered(mix(mix(wall, trim, max(frame, sill)), mix(glass, trim.mul(0.9), bar), pane), 0.2);
  m.emissiveNode = glow.mul(pane).mul(lit).mul(bar.oneMinus()).mul(air.dark).mul(ko ? 1.25 : 1.4); return m;
}

export function makeLook(ko: boolean): LookService {
  const cache = new Map<string, THREE.Material>(), vertexColor: N = vec3(attribute('color', 'vec3') as N);
  const make = (kind: MaterialKind, o: { color?: number; vertex?: boolean }): THREE.Material => {
    const base: N = o.vertex ? vertexColor : materialColor, done = <T extends THREE.Material>(m: T): T => { if (!o.vertex) (m as unknown as { color: THREE.Color }).color.setHex(o.color ?? 0xffffff); return m; }, lambert = (color: N) => { const m = new THREE.MeshLambertNodeMaterial(); m.colorNode = color; return done(m); };
    const p: N = positionWorld;
    switch (kind) {
      case 'facade': return done(facade(ko, base));
      case 'ground': { const tuft = noise(p.xz.mul(0.31)).g, broad = noise(p.xz.mul(0.021)).r, green = smoothstep(0, 0.03, base.g.sub(base.r)); const earth = mix(base.mul(vec3(1.12, 1.04, 0.86)), base.mul(vec3(0.82, 0.94, 0.86)), smoothstep(0.3, 0.7, broad)).mul(tuft.mul(0.16).add(0.92)), m = lambert(weathered(mix(earth, mix(earth, vec3(0.5, 0.42, 0.24), 0.62), green.mul(air.dry)), 0.34)); m.emissiveNode = wetShine(smoothstep(0.72, 0.9, noise(p.xz.mul(0.09)).a)).mul(0.5); return m; }
      case 'road': case 'stone': { const pool = smoothstep(0.52, 0.8, noise(p.xz.mul(0.052)).a.mul(0.75).add(noise(p.xz.mul(0.31)).g.mul(0.25))), worn = noise(p.xz.mul(0.017)).r.sub(0.5).mul(0.12).add(1).mul(noise(p.xz.mul(1.1)).g.sub(0.5).mul(0.1).add(1)), m = lambert(weathered(base.mul(worn), 0.38)); m.emissiveNode = wetShine(pool).mul(smoothstep(0.55, 0.1, air.cover)); return m; }
      case 'roof': return lambert(weathered(base.mul(uneven(wallUv().mul(0.5))), 0.25));
      case 'leaf': {
        const green = step(base.b, base.r.mul(1.05)), tree = hash(floor(p.x.div(8)).mul(37).add(floor(p.z.div(8)).mul(91)).add(500)), speck = noise(p.xz.add(p.y.mul(0.73)).mul(0.21)), top = normalWorld.y.mul(0.26).add(0.92);
        const turned = ko ? mix(vec3(0.86, 0.56, 0.06), vec3(0.72, 0.17, 0.06), step(0.72, tree)) : mix(vec3(0.72, 0.42, 0.1), vec3(0.6, 0.24, 0.07), step(0.6, tree)), bloom = ko ? mix(vec3(0.95, 0.7, 0.74), vec3(0.96, 0.86, 0.86), speck.r) : mix(vec3(0.95, 0.9, 0.86), vec3(0.88, 0.62, 0.7), step(0.5, fract(tree.mul(7)))), flowering = step(tree, 0.34).mul(air.early).add(step(0.34, tree).mul(step(tree, 0.62)).mul(air.cherry)).mul(green);
        const young = mix(base, vec3(0.42, 0.52, 0.16), (air.bare as N).mul(0.6)), leafy = mix(mix(base, young, green), turned.mul(speck.g.mul(0.35).add(0.8)), green.mul(air.autumn)), m = lambert(weathered(mix(mix(leafy, vec3(0.2, 0.15, 0.11), green.mul(smoothstep(0.55, 0.95, air.bare)).mul(flowering.oneMinus())), bloom, flowering.min(1)).mul(top).mul(speck.g.mul(0.22).add(0.89)), 0.2));
        m.maskNode = noise(vec2(p.x.add(p.y.mul(0.61)), p.z.sub(p.y.mul(0.47))).mul(0.34)).g.greaterThan(green.mul(air.bare).mul(0.82).mul(flowering.min(1).mul(0.72).oneMinus())); const sway = sin(time.mul(1.7).add(p.x.mul(0.4)).add(p.z.mul(0.31))).mul(0.6).add(sin(time.mul(3.9).add(p.y.mul(1.7))).mul(0.4)); m.positionNode = positionLocal.add(vec3((air.wind as N).x, 0, (air.wind as N).y).mul(sway.mul(0.09).add(0.03))); m.side = THREE.DoubleSide; return m; }
      case 'water': {
        const m = new THREE.MeshBasicNodeMaterial(), w1 = noise(p.xz.mul(vec2(0.021, 0.034)).add(vec2(time.mul(0.008), time.mul(0.013)))).rg, w2 = noise(p.xz.mul(vec2(0.083, 0.061)).sub(vec2(time.mul(0.021), time.mul(-0.011)))).ga, far = positionWorld.sub(cameraPosition).length(), bend = w1.add(w2).sub(1).mul(smoothstep(500, 20, far).mul(0.2).add(0.04)).mul((air.wind as N).length().mul(0.9).add(0.45));
        const F = fresnel(), light = (air.sky as N).mul(0.42).add((air.sunUp as N).mul(0.34)), deep = base.mul(light).mul(w1.x.mul(0.35).add(0.82)), V: N = p.sub(cameraPosition).normalize(), R = vec3(V.x.add(bend.x.mul(1.4)), V.y.negate(), V.z.add(bend.y.mul(1.4))).normalize(), glint = smoothstep(0.985, 0.9995, R.dot(air.sunDir)).mul(air.sunUp).mul(1.6), crest = smoothstep(0.8, 0.96, w1.y.mul(0.5).add(w2.x.mul(0.5)).add((air.wind as N).length().mul(0.1)));
        const shore = smoothstep(1.3, 0.2, p.y.sub(heightOf(fieldAt(p.xz)))); m.colorNode = mix(deep, mirror(bend, float(1.2)), F.mul(0.82)).add((air.sunColor as N).mul(glint)).add(vec3(0.8, 0.9, 0.88).mul(crest).mul(light).mul(0.2)).add(vec3(0.85, 0.9, 0.86).mul(shore).mul(step(0.45, w2.x)).mul(light).mul(0.35)); return done(m); }
      case 'lamp': { const m = lambert(base); m.emissiveNode = base.mul((air.lamps as N).mul(3.2).add(0.08)); return m; }
      case 'sign': { const m = lambert(base); m.emissiveNode = base.mul((air.lamps as N).mul(ko ? 1.35 : 0.75).add(0.04)); return m; }
      case 'glass': { const m = new THREE.MeshLambertNodeMaterial({ transparent: true, depthWrite: false }), V: N = cameraPosition.sub(p).normalize(), e = V.dot(normalWorld).abs().oneMinus(); m.colorNode = base.mul(0.25); m.emissiveNode = (air.mid as N).mul(e.mul(e).mul(0.6).add(0.06)); m.opacityNode = e.mul(e).mul(0.55).add(0.2); m.side = THREE.DoubleSide; return done(m); }
      case 'metal': case 'paint': { const m = lambert(weathered(base, 0.08)), V: N = cameraPosition.sub(p).normalize(), H = V.add(air.sunDir).normalize(), e = V.dot(normalWorld).max(0).oneMinus(); m.emissiveNode = (air.sunColor as N).mul(air.sunUp).mul(H.dot(normalWorld).max(0).pow(kind === 'metal' ? 42 : 70)).mul(0.35).mul(openSky()).add((air.mid as N).mul(e.mul(e).mul(e)).mul(0.22)); return m; }
      case 'wood': { const g = wallUv(), m = lambert(weathered(base.mul(noise(vec2(g.x.mul(1.9), g.y.mul(0.11))).g.sub(0.5).mul(0.22).add(1)).mul(uneven(g.mul(0.3), 0.06)), 0.3)); return m; }
      case 'skin': { const m = lambert(base), V: N = cameraPosition.sub(p).normalize(), e = V.dot(normalWorld).max(0).oneMinus(); m.emissiveNode = base.mul(vec3(1, 0.42, 0.3)).mul(e.mul(e)).mul(0.16).mul(air.sky); return m; }
      case 'food': { const m = lambert(base.mul(uneven(positionGeometry.xz.mul(1.3), 0.14))); m.emissiveNode = base.mul(0.06); return m; }
      case 'cloth': { const m = lambert(weathered(base.mul(uneven(wallUv().mul(0.8), 0.06)), 0.12)); m.side = THREE.DoubleSide; return m; }
      case 'wall': { const m = lambert(weathered(base.mul(uneven(wallUv().mul(0.23), 0.07)), 0.24)); m.side = THREE.DoubleSide; return m; }
      default: return lambert(base);
    }
  };
  void lampOf; void mix;
  return { material(kind, o = {}) { const k = `${kind}/${o.vertex ? 'v' : (o.color ?? '')}`; let m = cache.get(k); if (!m) { m = make(kind, o); m.name = `look:${k}`; cache.set(k, m); } return m as never; }, color: n => PALETTE[n] ?? 0xff00aa, night: () => air.dark.value as number };
}
