import { shared } from '../../look/air';
import * as THREE from 'three/webgpu';
import { PIECES, WHOLE } from './cut';
import { abs, attribute, cos, float, floor, Fn, fract, fwidth, hash, If, Loop, max, min, mix, mod, int, Discard, varying, normalLocal, positionLocal, select, sin, smoothstep, sqrt, step, uniform, uniformArray, vec2, vec3, vec4 } from 'three/tsl';

export const WINDOWS = 10, FEET = 8;
type N = any;
/** Everything the light in a room depends on. One set for the room the player is in, one for rooms seen through doors. */
export function roomUniforms() {
  return { day: shared(new THREE.Color(1, 1, 1)), lamp: shared(1), sun: shared(new THREE.Vector3(0, 1, 0)), sunColor: shared(new THREE.Color(0, 0, 0)), top: shared(new THREE.Color(0x6fa7cb)), low: shared(new THREE.Color(0xe9dfca)), night: shared(0), up: shared(0), eye: shared(new THREE.Vector3()), time: shared(0),
    pane: uniformArray(Array.from({ length: WINDOWS }, () => new THREE.Vector4())), span: uniformArray(Array.from({ length: WINDOWS }, () => new THREE.Vector4())), room: uniformArray(Array.from({ length: WINDOWS }, () => new THREE.Vector4())), /** North, south, west, east: metres to the house across, its roof and foot above this floor, and what lies beyond (0 town, 1 sea, 2 hill, 3 river). */ out: uniformArray(Array.from({ length: 4 }, () => new THREE.Vector4(99, -9, -3, 0))), /** Its colour and its number. */ face: uniformArray(Array.from({ length: 4 }, () => new THREE.Vector4(0.6, 0.55, 0.45, 1))), /** The colour of the country outside: sea, hill. */ land: shared(new THREE.Color(0x6f8f5a)), sea: shared(new THREE.Color(0x3f8fa0)), /** 1 while the street itself is to be seen through shop windows. */ open: shared(0), /** How high each piece of the room still stands. */ cut: uniformArray(Array.from({ length: PIECES }, () => WHOLE)), feet: uniformArray(Array.from({ length: FEET }, () => new THREE.Vector4(0, -99, 0, 0))) };
}
export type RoomUniforms = ReturnType<typeof roomUniforms>;
const h2 = (a: N, b: N): N => hash(a.mul(127.1).add(b.mul(311.7)).add(1000));

/** Paint, floors and tiles drawn from metres along the surface; fades to plain colour before it can shimmer. */
const pattern = Fn(([uv0, id, base]: N[]) => {
  const uv = uv0.toVar(), u = uv.x, v = uv.y, fw = max(fwidth(u), fwidth(v)).toVar(), c = vec3(base).toVar(), near = float(1).sub(smoothstep(0.012, 0.05, fw)).toVar(), mid = float(1).sub(smoothstep(0.05, 0.2, fw)).toVar();
  const line = (x: N, cell: number, t: number): N => { const f = abs(fract(x.div(cell)).sub(0.5)).mul(cell); return smoothstep(float(cell / 2 - t).sub(fw), float(cell / 2 - t).add(fw.mul(0.5)), f); };
  const planks = (a: N, b: N, wide: number, long: number): N => { const r = floor(b.div(wide)), k = a.add(hash(r.add(500)).mul(long)), j = floor(k.div(long)), g = max(line(b, wide, 0.0025), line(k, long, 0.002)), tone = h2(r, j).sub(0.5).mul(0.2), fibre = sin(b.mul(210).add(sin(a.mul(5).add(r.mul(3))).mul(2.4)).add(h2(j, r).mul(40))).mul(0.03).mul(near); return tone.add(fibre).mul(mid).add(1).mul(float(1).sub(g.mul(0.42).mul(mid))); };
  If(id.equal(1), () => { c.mulAssign(planks(u, v, 0.115, 1.35)); })
    .ElseIf(id.equal(2), () => { const t = h2(floor(u.div(0.05)), floor(v.div(0.05))); c.mulAssign(t.sub(0.5).mul(0.24).mul(mid).add(1)); c.assign(mix(c, vec3(0.8, 0.79, 0.74), max(line(u, 0.05, 0.003), line(v, 0.05, 0.003)).mul(near).mul(0.55))); })
    .ElseIf(id.equal(3), () => { const t = h2(floor(u.div(0.4)), floor(v.div(0.4))); c.mulAssign(t.sub(0.5).mul(0.07).mul(mid).add(1)); c.mulAssign(float(1).sub(max(line(u, 0.4, 0.004), line(v, 0.4, 0.004)).mul(0.28).mul(mid))); })
    .ElseIf(id.equal(4), () => { const w = sin(u.mul(3.1).add(sin(v.mul(2.3)).mul(1.7))).mul(sin(v.mul(4.3).add(u))); c.mulAssign(w.mul(0.03).add(1)); c.mulAssign(float(1).sub(max(line(u, 0.92, 0.004), line(v, 1.8, 0.004)).mul(0.16).mul(mid))); })
    .ElseIf(id.equal(5), () => { const a = fract(u.div(0.12)).sub(0.5), b = fract(v.div(0.12).add(floor(u.div(0.12)).mul(0.5))).sub(0.5), m = smoothstep(0.17, 0.12, abs(a).add(abs(b))); c.mulAssign(m.mul(-0.045).mul(near).add(1)); })
    .ElseIf(id.equal(6), () => { const s = float(0.17), q = vec2(u.div(s), v.div(s.mul(1.732))), a = fract(q).sub(0.5), b = fract(q.add(0.5)).sub(0.5), ay = a.y.mul(1.732), by = b.y.mul(1.732), inA = a.x.mul(a.x).add(ay.mul(ay)).lessThan(b.x.mul(b.x).add(by.mul(by))), px = abs(select(inA, a.x, b.x)), py = abs(select(inA, ay, by)), cell = select(inA, floor(q), floor(q.add(0.5)).add(40)), e = max(px, px.mul(0.5).add(py.mul(0.866))); c.mulAssign(h2((cell as N).x, (cell as N).y).sub(0.5).mul(0.24).mul(mid).add(1)); c.mulAssign(float(1).sub(smoothstep(0.465, 0.49, e).mul(0.4).mul(mid))); })
    .ElseIf(id.equal(7), () => { const col = floor(u.div(0.42)), s = mod(col, 2).mul(2).sub(1), w = v.add(u.sub(col.mul(0.42)).mul(s).mul(0.9)).add(s.mul(0.19).add(0.19)), r = floor(w.div(0.085)); c.mulAssign(h2(r, col).sub(0.5).mul(0.22).mul(mid).add(1)); c.mulAssign(sin(w.mul(260)).mul(0.02).mul(near).add(1)); c.mulAssign(float(1).sub(max(line(w, 0.085, 0.0022), line(u, 0.42, 0.003)).mul(0.36).mul(near))); c.mulAssign(s.mul(0.045).add(1)); })
    .ElseIf(id.equal(8), () => { const k = mod(floor(u.div(0.3)).add(floor(v.div(0.3))), 2); c.assign(mix(c, vec3(0.8, 0.76, 0.66), k.mul(mid.mul(0.6).add(0.4)))); c.mulAssign(h2(floor(u.div(0.3)), floor(v.div(0.3))).sub(0.5).mul(0.08).add(1)); c.mulAssign(float(1).sub(max(line(u, 0.3, 0.003), line(v, 0.3, 0.003)).mul(0.25).mul(near))); })
    .ElseIf(id.equal(9), () => { const k = smoothstep(0.2, 0.25, abs(fract(u.div(0.16)).sub(0.5))); c.mulAssign(k.mul(0.09).mul(mid).add(0.95)); })
    .ElseIf(id.equal(10), () => { const r = floor(v.div(0.1)), a = u.add(mod(r, 2).mul(0.1)), g = max(line(a, 0.2, 0.0035), line(v, 0.1, 0.0035)); c.mulAssign(h2(floor(a.div(0.2)), r).sub(0.5).mul(0.07).mul(mid).add(1)); c.mulAssign(float(1).sub(g.mul(0.24).mul(near))); c.addAssign(smoothstep(0.7, 0.95, fract(v.div(0.1))).mul(0.035).mul(near)); })
    .ElseIf(id.equal(11), () => { const a = sin(u.mul(2.7).add(sin(v.mul(1.9)).mul(2))).mul(sin(v.mul(3.3).add(sin(u.mul(1.3)).mul(2)))); c.mulAssign(a.mul(0.05).add(1)); c.mulAssign(h2(floor(u.mul(60)), floor(v.mul(60))).sub(0.5).mul(0.05).mul(near).add(1)); c.mulAssign(float(1).sub(max(line(u, 3, 0.006), line(v, 3, 0.006)).mul(0.25).mul(mid))); })
    .ElseIf(id.equal(12), () => { const k = h2(floor(u.mul(42).add(sin(v.mul(31)))), floor(v.mul(42).add(sin(u.mul(29))))); c.mulAssign(step(0.86, k).mul(-0.28).add(step(k, float(0.1)).mul(0.14)).mul(near).add(1)); c.mulAssign(float(1).sub(max(line(u, 1.2, 0.004), line(v, 1.2, 0.004)).mul(0.2).mul(mid))); })
    .ElseIf(id.equal(13), () => { const a = abs(fract(u.div(0.62)).sub(0.5)).mul(0.62), k = smoothstep(0.232, 0.226, a).mul(smoothstep(0.14, 0.146, v)), k2 = smoothstep(0.212, 0.206, a).mul(smoothstep(0.16, 0.166, v)); c.mulAssign(k.sub(k2).mul(-0.3).mul(near).add(1)); c.mulAssign(smoothstep(0.09, 0.1, v).mul(0.1).add(0.9)); })
    .ElseIf(id.equal(14), () => { const r = floor(v.div(0.075)), a = u.add(mod(r, 2).mul(0.115)), g = max(line(a, 0.23, 0.005), line(v, 0.075, 0.005)); c.mulAssign(h2(floor(a.div(0.23)), r).sub(0.5).mul(0.3).mul(mid).add(1)); c.assign(mix(c, vec3(0.72, 0.67, 0.58), g.mul(0.7).mul(near))); })
    .ElseIf(id.equal(15), () => { const f = sin(v.mul(95).add(sin(u.mul(3.7)).mul(3)).add(sin(v.mul(17)).mul(2))); c.mulAssign(f.mul(0.045).mul(near).add(sin(v.mul(23).add(sin(u.mul(1.9)).mul(2))).mul(0.035)).add(1)); })
    .ElseIf(id.equal(16), () => { c.mulAssign(sin(u.mul(700)).mul(sin(v.mul(700))).mul(0.07).mul(near).add(1)); c.mulAssign(h2(floor(u.mul(90)), floor(v.mul(90))).sub(0.5).mul(0.08).mul(near).add(1)); })
    .ElseIf(id.equal(17), () => { c.mulAssign(sin(v.mul(31).add(u.mul(3))).mul(0.015).add(sin(u.mul(400)).mul(0.02).mul(near)).add(1)); });
  return c;
});

export function roomMaterial(U: RoomUniforms, sunny: boolean): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.FrontSide, fog: false }), P = positionLocal as N, NL = normalLocal as N, surf = attribute('surf', 'vec4') as N, glow = attribute('glow', 'vec4') as N, base = attribute('color', 'vec3') as N, id = floor(surf.z.add(0.5)), stands = varying((U.cut as N).element(int((attribute('piece', 'float') as N).add(0.5)))) as N;
  m.colorNode = Fn(() => {
    if (sunny) { Discard(P.y.greaterThan(stands)); Discard(id.greaterThanEqual(20).and(id.lessThanEqual(21)).and(surf.w.greaterThan(float(1).sub((U.open as N).mul(0.6)).sub(0.3)))); }
    const out = vec3(0).toVar(), paint = (pattern as N)(surf.xy, id, base).toVar();
    // Sunlight: follow the ray from here towards the sun and see whether it leaves through a window of this room.
    const beam = float(0).toVar();
    if (sunny) Loop(WINDOWS, ({ i }: N) => {
      const pane = U.pane.element(i) as N, span = U.span.element(i) as N, rm = U.room.element(i) as N, S = U.sun as N, alongZ = pane.x.lessThan(0.5), Sn = select(alongZ, S.z, S.x), Pn = select(alongZ, P.z, P.x), Pt = select(alongZ, P.x, P.z), St = select(alongZ, S.x, S.z), t = pane.y.sub(Pn).div(select(abs(Sn).lessThan(0.001), float(0.001), Sn));
      const x = Pt.add(St.mul(t)).sub(pane.z), y = P.y.add(S.y.mul(t)), soft = t.mul(0.008).add(0.006), hw = pane.w, inX = smoothstep(hw.add(soft), hw.sub(soft), abs(x)), inY = smoothstep(span.x.sub(soft), span.x.add(soft), y).mul(smoothstep(span.y.add(soft), span.y.sub(soft), y)), bar = smoothstep(float(0.018).sub(soft), float(0.018).add(soft), abs(x)), here = step(rm.x, P.x).mul(step(P.x, rm.z)).mul(step(rm.y, P.z)).mul(step(P.z, rm.w));
      beam.addAssign(inX.mul(inY).mul(bar).mul(here).mul(step(0.02, t)).mul(span.z).mul(step(0.05, Sn.mul(span.w))));
    });
    const lit = min(beam, 1).mul(max(NL.dot(U.sun as N), 0)), contact = float(1).toVar();
    Loop(FEET, ({ i }: N) => { const f = U.feet.element(i) as N, d = P.sub(f.xyz), q = d.x.mul(d.x).add(d.z.mul(d.z)).add(d.y.mul(d.y).mul(6)); contact.mulAssign(float(1).sub(q.mul(-9).exp().mul(0.5).mul(max(NL.y, 0)))); });
    const L = vec3(U.day as N).mul(glow.x).add(glow.yzw.mul(U.lamp)).add(vec3(U.sunColor as N).mul(lit)).add(vec3(0.028, 0.032, 0.042));
    const soft = vec3(1).sub(L.mul(-1.05).exp()).mul(1.1); out.assign(paint.mul(soft).mul(contact)); const e = surf.w;
    out.addAssign(base.mul(select(e.greaterThan(1), e.sub(1), e.mul(U.lamp))));
    // Out of the window: sky, roofs with depth behind the glass, lights after dark
    If(id.greaterThanEqual(20).and(id.lessThanEqual(21)), () => {
      const zed = id.equal(20), D = P.sub(U.eye as N), dn = max(abs(select(zed, D.z, D.x)), 0.05), dt = select(zed, D.x, D.z), at = select(zed, P.x, P.z), nite = U.night as N, sky = mix(U.low as N, U.top as N, smoothstep(0, 0.9, D.y.div(dn).mul(1.2).add(0.12))), far = vec3(sky).toVar();
      const k = int(select(zed, step(0, D.z), step(0, D.x).add(2))), O = (U.out as N).element(k), F = (U.face as N).element(k), dim = mix(float(1), float(0.12), nite), street = mix(vec3(0.36, 0.36, 0.35), vec3(0.14, 0.13, 0.13), nite), rise = D.y.div(dn), run = dt.div(dn);
      // Far off: roofs of the town in its own colour, or the sea to its line, or the hill
      const fx = at.add(run.mul(70)).add(210), fy = P.y.add(rise.mul(70)).add(U.up as N), fk = floor(fx.div(11)), roofs = hash(fk.add(720).add(F.w)).mul(9).add(5), hillTop = sin(fx.mul(0.021).add(F.w)).mul(7).add(sin(fx.mul(0.053)).mul(3)).add(24), tone = mix(vec3(F.x, F.y, F.z), vec3(0.62, 0.5, 0.42), hash(fk.add(71)).mul(0.6)), fw = step(abs(fract(fx.div(2.2)).sub(0.5)), 0.2).mul(step(0.3, fract(fy.div(3.1)))).mul(step(fract(fy.div(3.1)), 0.74)), flit = step(h2(floor(fx.div(2.2)), floor(fy.div(3.1))), float(0.4)).mul(nite);
      const haze = (c: N, a: number): N => mix(c, U.low as N, a), town = haze(mix(mix(tone.mul(0.8), tone.mul(0.42), fw).mul(dim), vec3(1, 0.72, 0.4), fw.mul(flit)), 0.34), hill = haze(vec3(U.land as N).mul(hash(floor(fx.mul(0.9)).add(floor(fy.mul(0.9)).mul(57))).mul(0.18).add(0.8)).mul(dim), 0.3), sea = mix(vec3(U.sea as N).mul(dim), U.low as N, smoothstep(-22, 0, fy).mul(0.55)).mul(sin(fx.mul(0.7).add(fy.mul(3.1)).add((U.time as N).mul(0.6))).mul(0.035).add(1));
      const isSea = O.w.equal(1), isHill = O.w.equal(2), wet = O.w.equal(3); If(isSea, () => { far.assign(mix(far, sea, smoothstep(0.3, -0.3, fy.sub(U.up as N)))); }).ElseIf(isHill, () => { far.assign(mix(far, hill, smoothstep(0.4, -0.4, fy.sub(hillTop)))); far.assign(mix(far, town, smoothstep(0.1, -0.1, fy.sub(roofs)))); }).Else(() => { far.assign(mix(far, town, smoothstep(0.1, -0.1, fy.sub(roofs)))); }); far.assign(mix(far, mix(street, sea, select(wet, 0.8, float(0))), step(fy, 0).mul(select(isSea, float(0), float(1)))));
      // Across the street: the house that stands there, its own height, paint and windows
      If(O.x.lessThan(60), () => {
        const x = at.add(run.mul(O.x)), y = P.y.add(rise.mul(O.x)), up = y.sub(O.z), wx = fract(x.div(2.5).add(F.w.mul(0.13))).sub(0.5), wy = fract(up.div(3.1)), hole = step(abs(wx), 0.23).mul(step(0.28, wy)).mul(step(wy, 0.78)).mul(step(3.1, up)), rim = step(abs(wx), 0.265).mul(step(0.24, wy)).mul(step(wy, 0.82)).mul(step(3.1, up)), on = step(h2(floor(x.div(2.5).add(F.w.mul(0.13))), floor(up.div(3.1)).add(F.w)), float(0.42)).mul(nite), cur = step(0.55, h2(floor(x.div(2.5)), floor(up.div(3.1)).add(9))).mul(step(abs(wx), 0.23)).mul(step(0.1, abs(wx))), wall = vec3(F.x, F.y, F.z).mul(mix(float(0.82), float(0.13), nite)).mul(step(fract(up.div(3.1)), 0.03).mul(-0.16).add(1)), shop = step(up, 2.6).mul(step(0.4, up)).mul(step(abs(fract(x.div(5.3)).sub(0.5)), 0.36));
        const pane = mix(mix(vec3(0.16, 0.2, 0.22), sky.mul(0.55), 0.45).mul(dim), vec3(0.7, 0.68, 0.6).mul(dim), cur), c = mix(mix(mix(wall, wall.mul(1.22), rim), mix(pane, vec3(1, 0.76, 0.45), on.mul(0.95)), hole), mix(vec3(0.3, 0.34, 0.34).mul(dim), vec3(0.95, 0.72, 0.42), nite.mul(0.7)), shop.mul(step(4, O.y))); far.assign(mix(far, mix(street, c, step(0, up)), smoothstep(0.05, -0.05, y.sub(O.y))));
      }).Else(() => { far.assign(mix(far, street, step(P.y.add(rise.mul(14)).sub(O.z), 0).mul(select(isSea, float(0.35), float(1))))); });
      const slant = dt.div(dn), glint = smoothstep(0.94, 1, sin(at.add(P.y.mul(0.6)).mul(1.4))).mul(0.05); out.assign(far.add(glint).add(vec3(1, 0.8, 0.55).mul(U.night as N).mul(U.lamp as N).mul(0.035)).mul(abs(slant).mul(-0.04).add(1).max(0.7)));
    });
    If(id.equal(22), () => { const q = surf.xy, r = floor(q.y.mul(16)), k = h2(r, floor((U.time as N).mul(0.12))); out.assign(base.mul(0.75).add(step(fract(q.y.mul(16)), 0.55).mul(step(q.x, k.mul(0.5).add(0.12))).mul(step(k, 0.8)).mul(0.55)).mul(sin(q.y.mul(900)).mul(0.03).add(1))); });
    If(id.equal(23), () => { const a = sin(P.x.mul(9).add(sin(P.z.mul(7).add(U.time as N)).mul(1.4)).add((U.time as N).mul(1.1))).mul(sin(P.z.mul(11).sub((U.time as N).mul(0.8)))); out.addAssign(vec3(0.5, 0.62, 0.6).mul(smoothstep(0.55, 1, a)).mul(L).mul(0.35)); });
    return vec4(out, 1);
  })();
  return m;
}
void cos; void sqrt;
