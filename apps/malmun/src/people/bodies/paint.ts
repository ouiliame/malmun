import { shared } from '../../look/air';
import * as THREE from 'three/webgpu';
import { abs, attribute, batchIndirectIndex, cameraPosition, clamp, cos, dot, float, floor, Fn, fract, fwidth, hash, int, ivec2, length, max, min, mix, normalize, normalLocal, normalWorld, positionGeometry, positionWorld, sin, smoothstep, step, textureLoad, uint, uniform, uv, vec2, varyingProperty, vec3, vec4 } from 'three/tsl';
import { EACH } from './batch';
import { JOINTS } from './rig';
import { DETAIL, SLOT } from './shape';

/** One row of numbers per person: bones, place in the world, colours, face. */
export const ROW = { root: JOINTS * 3, shape: JOINTS * 3 + 1, slot: JOINTS * 3 + 2, faceA: JOINTS * 3 + 10, faceB: JOINTS * 3 + 11, faceC: JOINTS * 3 + 12, faceD: JOINTS * 3 + 13, faceE: JOINTS * 3 + 14, eye: JOINTS * 3 + 15, width: JOINTS * 3 + 16 } as const;
type N = any; // Shader graph nodes; their static types do not survive arithmetic between kinds.

export interface Paint { material(kind: 'face' | 'cloth' | 'hair'): THREE.Material; night: { value: number } }
export function makePaint(table: THREE.DataTexture): Paint {
  const row: N = (batchIndirectIndex as N).div(uint(EACH)), at = (i: N): N => textureLoad(table, ivec2(int(i), int(row))), kind: N = attribute('kind', 'vec3'), night = shared(0);
  // Read once per vertex and handed on; a texture read inside varying() comes out empty in WebGL 2.
  const V = (n: string, t = 'vec4'): N => varyingProperty(t as 'vec4', `vPerson${n}`), vBind = V('Bind', 'vec3'), vKind = V('Kind', 'vec3'), vBase = V('Base', 'vec3'), vHair = V('Hair', 'vec3'), vPat = V('Pat', 'vec2'), vA = V('A'), vB = V('B'), vC = V('C'), vD = V('D'), vE = V('E'), vI = V('I');
  const fixed = (s: number, hex: number, c: N) => { const k = new THREE.Color(hex); return mix(c, vec3(k.r, k.g, k.b), step(abs(kind.x.sub(s)), 0.25)); };
  const colour = (): N => { let c: N = at(min(kind.x, 7).add(ROW.slot)).xyz; c = fixed(SLOT.white, 0xf3efe5, c); c = fixed(SLOT.dark, 0x25262a, c); c = fixed(SLOT.glassy, 0x9cc4d6, c); c = fixed(SLOT.wood, 0xc79a5b, c); c = fixed(SLOT.metal, 0xb9bdbf, c); return fixed(SLOT.leaf, 0x55784a, c); };
  const place = (k: 'face' | 'cloth' | 'hair') => Fn(() => {
    vBind.assign(positionGeometry); vKind.assign(kind); vBase.assign(colour());
    if (k === 'cloth') vPat.assign(vec2(at(ROW.slot + SLOT.top).w, at(ROW.slot + SLOT.bottom).w));
    if (k === 'face') { vHair.assign(at(ROW.slot + SLOT.hair).xyz); vA.assign(at(ROW.faceA)); vB.assign(at(ROW.faceB)); vC.assign(at(ROW.faceC)); vD.assign(at(ROW.faceD)); vE.assign(at(ROW.faceE)); vI.assign(at(ROW.eye)); }
    const bi: N = attribute('bi', 'vec4'), bw: N = attribute('bw', 'vec4'), sh: N = attribute('shape', 'vec4'), body: N = at(ROW.shape), p: N = vec3(positionGeometry).toVar(), n0: N = attribute('normal', 'vec3');
    p.addAssign(vec3(0, -0.18, 1).mul(sh.x.mul(body.x).mul(0.085))); p.addAssign(vec3(0, -0.12, 1).mul(sh.w.mul(body.w).mul(0.05))); p.z.addAssign(sh.y.mul(body.y.sub(1)).mul(0.019)); p.x.mulAssign(sh.z.mul(body.z).add(1));
    const v = vec4(p, 1), q: N = vec3(0).toVar(); let n: N = vec3(0); // The normal is one expression: its own += lines get lost in the position sub-build of r188.
   
    for (const k of ['x', 'y', 'z', 'w']) { const b = int(bi[k].add(0.5)).mul(3), w = bw[k], a: N = at(b), c: N = at(b.add(1)), d: N = at(b.add(2)); q.addAssign(vec3(dot(a, v), dot(c, v), dot(d, v)).mul(w)); n = n.add(vec3(dot(a.xyz, n0), dot(c.xyz, n0), dot(d.xyz, n0)).mul(w)); }
    const root: N = at(ROW.root), s = sin(root.w), c = cos(root.w), turn = (a: N) => vec3(a.x.mul(c).add(a.z.mul(s)), a.y, a.z.mul(c).sub(a.x.mul(s)));
    (normalLocal as N).assign(normalize(turn(n))); return turn(q).add(root.xyz);
  });
  const bind = vBind, detail: N = vKind.y, ao: N = vKind.z, base = vBase, patTop: N = vPat.x, patLow: N = vPat.y;
  const is = (d: number) => step(abs(detail.sub(d)), 0.3), line = (d: N, w: N): N => { const e = fwidth(d).mul(0.75).add(0.00005); return smoothstep(w.add(e), w.sub(e), d); }, L = (d: N, w: number): N => line(d, float(w));
  const rim = (c: N): N => { const v = normalize(cameraPosition.sub(positionWorld)), f = float(1).sub(clamp(dot(v, normalWorld as N), 0, 1)); return c.mul(f.mul(f).mul(f).mul(0.35).add(1)); };

  const cloth = (): N => {
    const x = bind.x, y = bind.y, z = bind.z, front = step(0, z), tone = max(max(base.x, base.y), base.z), ink: N = mix(base.mul(2.1).add(0.12), base.mul(0.42), step(0.32, tone));
    const white = mix(vec3(0.9, 0.87, 0.78), vec3(0.05, 0.09, 0.17), step(0.45, tone)), pattern = (p: N): N => {
      const pick = (n: number) => step(abs(p.sub(n)), 0.3), fine = L(abs(fract(y.mul(27)).sub(0.5)).div(27), 0.0062), broad = L(abs(fract(y.mul(8.5)).sub(0.5)).div(8.5), 0.027), g = 17, ax = L(abs(fract(x.mul(g)).sub(0.5)).div(g), 0.0145), ay = L(abs(fract(y.mul(g)).sub(0.5)).div(g), 0.0145);
      const cell = vec2(x.mul(20).add(step(0.5, fract(y.mul(10))).mul(0.5)), y.mul(20)), f = fract(cell).sub(0.5), dots = line(length(f).div(20), float(0.0085)), id = hash(floor(cell.x).add(floor(cell.y).mul(57)).add(step(0, z).mul(311))), ang = length(f.sub(vec2(id.sub(0.5).mul(0.3), fract(id.mul(7)).sub(0.5).mul(0.3)))), flower = line(ang.div(20), float(0.0115)).mul(step(0.35, id)), heart = line(ang.div(20), float(0.0042)).mul(step(0.35, id));
      return mix(mix(mix(mix(mix(base, white, fine.mul(pick(1))), ink, broad.mul(pick(2))), mix(base, white, 0.75), ax.add(ay).mul(0.5).mul(pick(3))), white, dots.mul(pick(4))), mix(mix(vec3(0.8, 0.28, 0.2), vec3(0.86, 0.75, 0.6), step(0.68, id)), vec3(0.85, 0.6, 0.12), heart), flower.mul(pick(5))); };
    let c: N = mix(base, pattern(patTop), max(is(DETAIL.pattern), is(DETAIL.placket))); c = mix(c, pattern(patLow), is(DETAIL.bottomPattern));
    const by = fract(y.mul(12)).sub(0.5).div(12), button = L(length(vec2(x.sub(0.004), by)), 0.0055), edge = L(abs(x.sub(0.017)), 0.0014); c = mix(c, c.mul(0.68), edge.mul(front).mul(max(is(DETAIL.placket), is(DETAIL.coat)))); c = mix(c, mix(vec3(0.9, 0.88, 0.8), vec3(0.08, 0.07, 0.06), is(DETAIL.coat)), button.mul(front).mul(max(is(DETAIL.placket), is(DETAIL.coat).mul(step(0.5, fract(y.mul(6))))))); 
    const rib = sin(x.mul(330)).mul(sin(y.mul(260).add(abs(sin(x.mul(330))).mul(1.5)))).mul(smoothstep(0.004, 0.0012, fwidth(x).add(fwidth(y)))); c = mix(c, c.mul(rib.mul(0.11).add(0.97)), is(DETAIL.knit)); const cuff = max(smoothstep(0.925, 0.905, y), 0).mul(step(0, sin(x.add(z.mul(0.9)).mul(420)))).mul(0.12); c = c.mul(float(1).sub(cuff.mul(is(DETAIL.knit))));
    c = mix(c, c.mul(mix(vec3(1), vec3(1.16, 1.12, 1.08), smoothstep(0.03, 0.0, abs(abs(x).sub(0.088))).mul(front)).mul(sin(x.add(y).mul(900)).mul(0.03).add(1))), is(DETAIL.denim)); return c;
  };
  const strands = (): N => { const q = uv(), lk = sin(q.x.mul(190)).mul(0.5).add(sin(q.x.mul(83).add(1)).mul(0.5)), v = normalize(cameraPosition.sub(positionWorld)), n = normalWorld as N, h = normalize(v.add(vec3(0.2, 0.9, 0.3))), band = smoothstep(0.62, 0.97, dot(n, h)).mul(lk.mul(0.35).add(0.65)), /* Curls lie beside each other, none in a row: a grid of them is a tablecloth. */ curl = sin(bind.x.mul(118).add(sin(bind.y.mul(83).add(bind.z.mul(41))).mul(2.1))).mul(sin(bind.y.mul(126).add(sin(bind.z.mul(97).sub(bind.x.mul(52))).mul(2.1)))).mul(0.2).add(sin(bind.z.mul(131).add(sin(bind.x.mul(71).add(bind.y.mul(64))).mul(2.4))).mul(0.09)), soft = mix(lk.mul(0.1), curl, is(DETAIL.curl)); return base.mul(soft.add(1)).add(base.mul(0.9).add(0.03).mul(band).mul(float(1).sub(is(DETAIL.curl).mul(0.6)))); };

  /** The face is drawn, not modelled: a few lines on the skin that move. */
  const features = (): N => {
    const on = is(DETAIL.face).mul(step(0.035, bind.z)), x = bind.x, y = bind.y.sub(1.475), A = vA, B = vB, C = vC, D = vD, E = vE, I = vI, skin = base;
    const s = mix(float(-1), float(1), step(0, x)), ax = abs(x), ex = ax.sub(C.y.mul(0.0405)), ey = y.sub(E.x), tilt = C.z, px = ex, py = ey.sub(ex.mul(tilt)), size = C.x;
    // Eyelids: how far each opens; joy lifts the lower lid into a crescent.
    const open = A.x, joy = I.w, hw = size.mul(0.0168), hh = size.mul(0.0152), k = clamp(px.div(hw), -1, 1), arc = float(1).sub(k.mul(k)), up = hh.mul(arc).mul(open).add(arc.mul(joy).mul(0.004)), lo = hh.mul(-0.86).mul(arc.sqrt()).mul(open).mul(float(1).sub(joy.mul(1.55))).sub(float(1).sub(open).mul(arc).mul(0.0035).mul(float(1).sub(joy))), inside = L(py.sub(up).negate().min(py.sub(lo)).negate(), 0).mul(L(abs(px), 0.03)).mul(step(abs(px), hw)).mul(smoothstep(0.04, 0.16, open));
    const gx = px.sub(A.y.mul(0.006).mul(s)), gy = py.sub(A.z.mul(0.005)).add(0.0004), r = length(vec2(gx, gy.mul(0.9))), iris = L(r, 0.0112), pupil = L(r, 0.0058), glint = L(length(vec2(gx.mul(s).sub(0.0036), gy.sub(0.0045))), 0.0026), glint2 = L(length(vec2(gx.mul(s).add(0.004), gy.add(0.0045))), 0.0013);
    let eye: N = mix(vec3(0.93, 0.9, 0.86), I.xyz, iris); eye = mix(eye, I.xyz.mul(0.28), pupil); eye = mix(eye, I.xyz.mul(2.2).add(0.05), iris.mul(float(1).sub(pupil)).mul(smoothstep(0, -0.009, gy)).mul(0.5)); eye = eye.mul(mix(float(0.62), float(1), smoothstep(0, 0.007, up.sub(py)))); eye = mix(eye, vec3(1), max(glint, glint2.mul(0.7)));
    const lash = mix(I.xyz.mul(0.35), skin.mul(0.25), 0.35), lid = L(abs(py.sub(mix(lo, up, smoothstep(0, 0.12, open.add(joy.mul(0.3)))))), 0.00165).mul(step(abs(px), hw.mul(1.06))), outer = smoothstep(-0.3, 1, px.div(hw)).mul(0.0011), lashes = L(abs(py.sub(up)), 0.0012).add(line(abs(py.sub(up).sub(outer)), outer.add(0.0003))).min(1).mul(step(abs(px), hw.mul(1.1))), fold = L(abs(py.sub(up).sub(0.0052)), 0.0006).mul(step(abs(px), hw.mul(0.85))).mul(open).mul(0.35);
    const by = E.x.add(0.0305).add(A.w.mul(0.0075)), bk = ax.sub(C.y.mul(0.042)).div(0.021), bl = by.add(float(1).sub(bk.mul(bk)).mul(0.0045)).add(bk.mul(B.x).mul(-0.0065)).sub(y), brow = line(abs(bl), C.w.mul(0.0027).mul(smoothstep(1.05, 0.2, abs(bk))).mul(mix(float(1.15), float(0.75), step(0, bk)))).mul(step(abs(bk), 1.05));
    // Mouth.
    const mw = E.z.mul(0.0205).mul(B.y.mul(0.16).add(1)).mul(float(1).sub(B.z.mul(0.22))), m = clamp(x.div(mw), -1.15, 1.15), curve = E.y.add(m.mul(m).sub(0.45).mul(B.y).mul(0.0115)), gap = float(1).sub(m.mul(m)).max(0), my = y.sub(curve), openUp = gap.mul(B.z).mul(0.0065), openLo = gap.mul(B.z).mul(-0.021), hole = step(my, openUp).mul(step(openLo, my)).mul(step(abs(m), 1)).mul(smoothstep(0.03, 0.09, B.z)), teeth = step(openUp.sub(0.0055), my), tongue = step(my, openLo.mul(0.55));
    const lipC = mix(skin.mul(vec3(0.72, 0.46, 0.44)), vec3(0.52, 0.09, 0.09), D.z.mul(0.55)), seam = max(L(abs(my.sub(openUp)), 0.00125), L(abs(my.sub(openLo)), 0.0011).mul(smoothstep(0.03, 0.09, B.z))).mul(step(abs(m), 1.04)), lips = smoothstep(openUp.add(gap.mul(0.0058)).add(0.0006), openUp.add(gap.mul(0.0058)).sub(0.0006), my).mul(smoothstep(openLo.sub(gap.mul(0.0078)).sub(0.0006), openLo.sub(gap.mul(0.0078)).add(0.0006), my)).mul(step(abs(m), 1)).mul(D.z.mul(0.62).add(0.2));
    // Skin: warmth in the cheeks, freckles, years, beard.
    const cheek = smoothstep(0.03, 0.004, length(vec2(ax.sub(0.054), y.sub(E.x.sub(0.034))))), under = smoothstep(0.012, 0, length(vec2(x, y.sub(0.046)).mul(vec2(0.7, 1.6)))).mul(0.16), fr = vec2(x, y).mul(190), fid = hash(floor(fr.x).add(floor(fr.y).mul(71)).add(400)), freck = step(0.72, fid).mul(smoothstep(0.4, 0.2, length(fract(fr).sub(0.5)))).mul(smoothstep(0.05, 0.02, abs(y.sub(0.052)))).mul(smoothstep(0.075, 0.05, ax)).mul(D.w).mul(0.35);
    const foldL = L(abs(ax.sub(0.026).sub(float(0.05).sub(y).mul(0.32))), 0.0007).mul(smoothstep(0.052, 0.042, y)).mul(smoothstep(0.012, 0.024, y)), bag = L(abs(py.sub(lo).add(0.006)), 0.0006).mul(step(abs(px), hw.mul(0.7))), crow = L(abs(abs(py.add(0.001)).sub(px.sub(hw).mul(0.55))), 0.0006).mul(smoothstep(0.003, 0.006, px.sub(hw))).mul(smoothstep(0.014, 0.01, px.sub(hw))), frown = L(abs(abs(y.sub(0.148)).sub(0.007)), 0.0005).mul(smoothstep(0.045, 0.02, ax)), years = max(max(foldL, bag.mul(0.8)), max(crow, frown.mul(0.7))).mul(D.x).mul(0.4);
    const hairC = vHair, jawline = max(smoothstep(0.03, 0.008, y.sub(ax.mul(0.55)).add(0.004)), smoothstep(0.074, 0.088, ax).mul(smoothstep(0.075, 0.05, y))), mous = smoothstep(0.0105, 0.0085, abs(y.sub(0.0335).add(ax.mul(0.22)))).mul(smoothstep(0.034, 0.028, ax)), beard = max(jawline, mous).mul(D.y);
    let c: N = skin.mul(float(1).sub(under)); c = mix(c, c.mul(vec3(1.02, 0.7, 0.64)), cheek.mul(B.w.mul(0.75).add(0.3))); c = c.mul(float(1).sub(freck)); c = mix(c, mix(hairC, skin, 0.12), beard.mul(0.88)); c = mix(c, skin.mul(vec3(0.62, 0.42, 0.36)), years); c = mix(c, lipC, lips); c = mix(c, mix(mix(vec3(0.16, 0.03, 0.035), vec3(0.62, 0.2, 0.18), tongue), vec3(0.94, 0.92, 0.87), teeth), hole); c = mix(c, skin.mul(vec3(0.33, 0.13, 0.12)), seam);
    c = mix(c, skin.mul(vec3(0.6, 0.4, 0.35)), fold); c = mix(c, eye, inside); c = mix(c, lash, max(lid, lashes.mul(smoothstep(0.08, 0.2, open)))); c = mix(c, mix(hairC, skin, 0.14).mul(0.85), brow); return mix(skin, c, on);
  };
  const made = new Map<string, THREE.Material>();
  return { night: night as unknown as { value: number }, material(k) {
    let m = made.get(k) as THREE.MeshLambertNodeMaterial | undefined; if (m) return m; m = new THREE.MeshLambertNodeMaterial(); m.positionNode = place(k)(); const c: N = k === 'face' ? features() : k === 'hair' ? strands() : cloth();
    m.colorNode = rim(c.mul(mix(vec3(0.62, 0.6, 0.68), vec3(1), ao))); if (k === 'face') m.emissiveNode = base.mul(vec3(0.075, 0.03, 0.02)).mul(float(1).sub(night.mul(0.8))); if (k === 'cloth') m.side = THREE.DoubleSide; made.set(k, m); return m;
  } };
}
