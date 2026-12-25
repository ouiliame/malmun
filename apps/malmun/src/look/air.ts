import * as THREE from 'three/webgpu';
import { cameraPosition, exp, float, Fn, fract, If, mix, normalWorld, positionWorld, smoothstep, step, texture, time, uniform, vec2, vec3, renderGroup } from 'three/tsl';
/** A value the whole picture shares. It is sent once a frame, not once for every object drawn. */
export const shared = ((v: never) => uniform(v).setGroup(renderGroup)) as unknown as typeof uniform;
import { DROP, PEAK, TOP, type Field } from './lamps';

/* eslint-disable @typescript-eslint/no-explicit-any -- node types of the shading language carry no useful checks here */
export type N = any;
/** Everything the shaders need to know about this moment. Written once a frame by view.ts. */
export const air = {
  dark: shared(0), lamps: shared(0), windows: shared(0), wet: shared(0), cover: shared(0), rain: shared(0), flash: shared(0), cloud: shared(0), haze: shared(0),
  autumn: shared(0), bare: shared(0), early: shared(0), cherry: shared(0), dry: shared(0), wind: shared(new THREE.Vector2(1, 0.4)), drift: shared(new THREE.Vector2()),
  /** The face you are talking to, and how much light to lend it. */ face: shared(new THREE.Vector4(0, -99, 0, 0)),
  sunDir: shared(new THREE.Vector3(0, 1, 0)), sunColor: shared(new THREE.Color()), sunUp: shared(1), moonDir: shared(new THREE.Vector3(0, -1, 0)), moonSide: shared(new THREE.Vector3(1, 0, 0)), phase: shared(0),
  top: shared(new THREE.Color()), mid: shared(new THREE.Color()), low: shared(new THREE.Color()), shade: shared(new THREE.Color()), /** Light from the open sky: the shade ink at the brightness of the hour. */ ambient: shared(new THREE.Color()), sky: shared(1), /** Extra light after dark where no lamp reaches, so the edge of town can be walked. */ night: shared(0), /** How much a dry street gives back of its lamps. */ gloss: shared(1), bounce: shared(new THREE.Color(0xb59f80)),
};
/** Tiling noise made once: two soft layers, plain grain, and a second soft layer to bend the first. */
function grain(): THREE.DataTexture {
  const S = 256, d = new Uint8Array(S * S * 4); let s = 90210; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const layer = (first: number, octaves: number) => { const out = new Float32Array(S * S); let amp = 1; for (let o = 0; o < octaves; o++, amp *= 0.52) { const c = first << o, g = Float32Array.from({ length: c * c }, rnd), k = c / S; for (let y = 0; y < S; y++) { const v = y * k, j = v | 0, fv = v - j, sv = fv * fv * (3 - 2 * fv), j1 = (j + 1) % c; for (let x = 0; x < S; x++) { const u = x * k, i = u | 0, fu = u - i, su = fu * fu * (3 - 2 * fu), i1 = (i + 1) % c; out[y * S + x] += amp * ((g[j * c + i] * (1 - su) + g[j * c + i1] * su) * (1 - sv) + (g[j1 * c + i] * (1 - su) + g[j1 * c + i1] * su) * sv); } } }
    // Even out, so a threshold of 0.3 covers three tenths
    const rank = Array.from(out.keys()).sort((a, b) => out[a] - out[b]), even = new Float32Array(S * S); rank.forEach((k, i) => { even[k] = i / rank.length; }); return even; };
  const a = layer(4, 5), b = layer(16, 4), c = layer(4, 4); for (let i = 0; i < S * S; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = rnd() * 255; d[i * 4 + 3] = c[i] * 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export const NOISE = grain();
export const noise = (p: N): N => texture(NOISE, p);

let map: THREE.DataTexture, origin: N, size: N;
export function useField(f: Field): void { map = new THREE.DataTexture(f.data, f.w, f.h); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true; origin = vec2(f.x0, f.z0); size = vec2(f.w * f.cell, f.h * f.cell); }
/** rgb: lamplight on the ground here. a: height of the roof overhead, or just under the ground. */
export const fieldAt = (xz: N, vertex = false): N => { const t: N = texture(map, xz.sub(origin).div(size)), s: N = vertex ? t.level(0) : t; return s; };
export const lampOf = (s: N): N => s.rgb.mul(s.rgb).mul(PEAK).mul(air.lamps);
export const heightOf = (s: N): N => s.a.mul(TOP).sub(DROP);
/** The metro is kept far above the city, out of sight; anything higher than this counts as underground. */
export const UNDER = 150;
/** 1 under the open sky, 0 indoors. */
export const openSky = (): N => step(heightOf(fieldAt(positionWorld.xz)), positionWorld.y).mul(step(positionWorld.y, UNDER));

/** Sky without clouds, by height of the view: deep at the top, pale at the rim, like ink wiped off a block. */
export const skyTone = (y: N): N => mix(mix(air.low, air.mid, smoothstep(0, 0.2, y)), (air.top as N).mul(smoothstep(0.62, 1, y).mul(-0.22).add(1)), smoothstep(0.12, 0.62, y));

/** All the light that is not the sun: sky from above, warm ground from below, street lamps from the baked map, and lamplit rooms under every roof.
 *  It is an ordinary three.js light, so every lit material in the scene receives it, whoever made it. */
export class CityLight extends THREE.Light { constructor() { super(0xffffff, 1); } }
export class CityLightNode extends THREE.AnalyticLightNode<any> {
  static get type() { return 'CityLightNode'; }
  setup(builder: N): N {
    const n: N = normalWorld, p: N = positionWorld, s: N = fieldAt(p.xz.add(n.xz.mul(0.55))).toVar(), h = heightOf(s), inside = step(p.y, h).max(step(UNDER, p.y));
    const sky = mix((air.bounce as N).mul(air.sky).mul(0.95), (air.ambient as N), n.y.mul(0.5).add(0.5)).add(vec3(0.75, 0.8, 1).mul(air.flash).mul(3));
    const pool = lampOf(s), lift = float(1).add((air.night as N).mul(smoothstep(0.3, 0.02, pool.g))), lamp = pool.mul(exp(p.y.sub(h).sub(1.6).max(0).mul(-0.24))).mul(n.y.mul(0.2).add(0.8));
    const room = mix(vec3(1.62, 1.5, 1.32).mul(float(air.sky as N).mul(0.55).add(0.35)), vec3(2.35, 1.72, 1.12), air.dark).mul(n.y.mul(0.16).add(0.84));
    const F: N = air.face, lent = vec3(1.7, 1.42, 1.16).mul(smoothstep(0.75, 0.1, p.sub(F.xyz).length())).mul(F.w);
    builder.context.irradiance.addAssign(mix(sky.mul(lift).add(lamp), room, inside).add(lent)); return null;
  }
}
(CityLight as N).registerNode(CityLightNode);

/** The nearest lamps, for streaks in wet streets. xyz and half width; colour. */
export const NEAR = 8;
export const nearAt = Array.from({ length: NEAR }, () => shared(new THREE.Vector4(0, -99, 0, 1))), nearColor = Array.from({ length: NEAR }, () => shared(new THREE.Color(0, 0, 0)));
/** What a wet street or water mirrors: open sky, the dark shapes of houses with their lights, and long smears under lamps. Looks at nothing but the city map, so it costs no second picture. */
export const mirror = Fn(([bend, spread]: N[]) => {
  const p: N = positionWorld, V = p.sub(cameraPosition).normalize().toVar(), R = vec3(V.x.add(bend.x), V.y.negate().max(0.012), V.z.add(bend.y)).normalize().toVar(), out = skyTone(R.y).toVar(), hit = float(0).toVar(), jit = noise(p.xz.mul(1.7)).b;
  for (const d of [1.6, 3.4, 6.5, 12, 22, 40]) { const q = p.add(R.mul(jit.mul(d * 0.35).add(d))), s = fieldAt(q.xz, true).toVar(), wall = smoothstep(0, 0.8, heightOf(s).sub(q.y)).mul(hit.oneMinus()); const front = lampOf(fieldAt(p.xz.add(R.xz.mul(d * 0.62)), true)); out.assign(mix(out, (air.ambient as N).mul(0.13).add(air.low.mul(0.08)).add(front.mul(0.5)), wall)); hit.assign(hit.max(wall)); }
  const flat = R.xz.normalize(), rise = R.y.div(R.xz.length().max(0.05)), streak = vec3(0).toVar();
  for (let i = 0; i < NEAR; i++) { const L: N = nearAt[i], to = L.xz.sub(p.xz), along = to.dot(flat), side = to.x.mul(flat.y).sub(to.y.mul(flat.x)), w = L.w.add(along.mul(0.022)).mul(spread), up = along.mul(rise).sub(L.y.sub(p.y)), k = float(0.7).add(along.mul(0.2)); streak.addAssign(nearColor[i].mul(exp(side.mul(side).div(w.mul(w)).negate())).mul(exp(up.mul(up).div(k.mul(k)).negate())).mul(step(0.2, along)).mul(exp(along.mul(-0.035)))); }
  return out.add(streak.mul(air.lamps).mul(2.4));
});
/** Lamps in a dry street: the same smears, wide and faint, without the houses. */
export const dryShine = Fn(() => {
  const out = vec3(0).toVar(); If((air.lamps as N).greaterThan(0.03), () => {
    const p: N = positionWorld, V = p.sub(cameraPosition).normalize(), flat = V.xz.normalize(), rough = noise(p.xz.mul(0.9)).g.mul(0.5).add(0.75);
    for (let i = 0; i < NEAR; i++) { const L: N = nearAt[i], to = L.xz.sub(p.xz), along = to.dot(flat), side = to.x.mul(flat.y).sub(to.y.mul(flat.x)), w = L.w.add(0.7).add(along.mul(0.07)); out.addAssign(nearColor[i].mul(exp(side.mul(side).div(w.mul(w)).negate())).mul(smoothstep(0, 1.5, along)).mul(exp(along.mul(-0.13)))); }
    out.assign(out.mul(rough).mul(air.lamps).mul(fresnel().mul(1.3).add(0.1)).mul(smoothstep(0.7, 0.95, normalWorld.y)).mul(openSky()).mul(float(1).sub(air.wet)));
  }); return out;
});
/** Headlights on the road ahead of the nearest vehicles. xz of the lamps and the way they point; strength. */
export const BEAMS = 5;
export const beamAt = Array.from({ length: BEAMS }, () => shared(new THREE.Vector4(0, -999, 0, 1))), beamOn = Array.from({ length: BEAMS }, () => shared(0));
export const headlights = Fn(() => {
  const out = float(0).toVar(); If((air.lamps as N).greaterThan(0.03), () => { for (let i = 0; i < BEAMS; i++) { const B: N = beamAt[i], d = (positionWorld as N).xz.sub(B.xy), on = d.dot(B.zw), side = d.x.mul(B.w).sub(d.y.mul(B.z)).abs(), w = on.mul(0.17).add(0.75); out.addAssign(smoothstep(-0.3, 1.6, on).mul(exp(on.mul(-0.16))).mul(exp(side.mul(side).div(w.mul(w)).negate())).mul(beamOn[i])); } });
  return vec3(1, 0.9, 0.72).mul(out).mul(air.lamps);
});
export const fresnel = (): N => { const c: N = cameraPosition.sub(positionWorld).normalize().y.max(0).oneMinus(); return c.mul(c).mul(c).mul(c).mul(0.9).add(0.05); };
/** What a street gives back besides daylight: the shine of rain, and on a dry night the smear of its lamps and the headlights on it. `puddle` 0..1 is where water stands. */
export const wetShine = Fn(([puddle]: N[]) => {
  const out = vec3(0).toVar(); If((air.wet as N).greaterThan(0.03), () => {
    const p: N = positionWorld, ring = noise(p.xz.mul(0.9).add(vec2(time.mul(0.37), time.mul(-0.29)))).g.sub(0.5).mul(noise(p.xz.mul(1.3).sub(vec2(time.mul(0.31), time.mul(0.41)))).g), bend = vec2(ring, ring.negate()).mul(air.rain).mul(0.16).add(noise(p.xz.mul(0.55)).ga.sub(0.5).mul(puddle.oneMinus()).mul(0.07));
    out.assign(mirror(bend, float(1.4).sub(puddle.mul(0.7))).mul(fresnel()).mul(puddle.mul(0.75).add(0.25)).mul(air.wet).mul(smoothstep(0.7, 0.95, normalWorld.y)).mul(openSky()));
  }); return out.add(dryShine().mul(air.gloss)).add(headlights().mul(0.16));
});
export { fract };
