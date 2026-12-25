import * as THREE from 'three/webgpu';
import { bell, curve, daylight, drift, feet, lerp, P, shot, smooth, spring, type V3 } from '../rig';
import { along, landings, tread, treads } from '../rig/tread';
import { beats, HER, MORNING, WEARS } from './_film';
/** Two bare feet land, and are off down the hall after the dog: the first drum of the film. */
export default shot({ id: '02-feet', idea: 'hungry', seconds: beats(2) + 0.2, setting: { ticks: 48, ...MORNING, before: 1.2 }, play(s) {
  const h = s.sim.service('house').home, R = s.within(h), { me } = s, Z = -0.43, X0 = 4.35, HIT = 1 / 30, /* On the fifth step her legs go from under her, and she is down on the cushion that lay there. */ DOWN = 1.0, SLAP = 1.13; void HER;

  // ---------- light: the doors stand open on one side, and the sun lies across the hall from each ----------
  const aside = -0.42, bars = [4.32, 2.85, 1.5, 0.1, -1.4], day = daylight(s, h, { aside, up: 0.2, at: R.at(2.0, 0.3, Z), half: 2.9, panes: bars.map((x, i) => ({ at: x + 4.42 * aside, half: [0.3, 0.34, 0.3, 0.38, 0.3][i], y0: 0.1, y1: 2.6 })), warm: 0xffc988, cool: 0xd8cfd0 }); day.sun.value = 3.1; day.shade.value = 0.58; s.gain = () => 1.12; s.press.U.bloom.value = 1.4;
  day.motes({ at: R.at(1.8, 0.45, Z), size: [5, 0.9, 1.1], n: 300, r: 0.0011 });

  // ---------- she: down on both feet, a breath in the knees, then six steps, one every twelve frames ----------
  const leg = 0.5544, w = tread([[-2, 0], [0.16, 0], [0.26, 0.42], [0.4, 1], [0.6, 2], [0.8, 3], [1.0, 4], [1.2, 5], [1.4, 6], [1.6, 7]], () => 3.26, () => leg, -1.5, 2, 0), /* She slides, and stops. */ slid = (t: number) => (t < SLAP - 0.03 ? w.m(t) : w.m(SLAP - 0.03) + 0.2 * (1 - Math.exp(-(t - SLAP + 0.03) * 14))), way = (t: number) => { const p = R.put(X0 - slid(t), Z + 0.02 * Math.sin(t * 7), -Math.PI / 2); return { x: p.x, z: p.z, yaw: p.yaw }; };
  me.put({ ...R.put(X0, Z, -Math.PI / 2) }).wears({ ...WEARS.five, pieces: ['knit', 'jeans'] }).hair('bob'); s.each(t => me.put({ ...R.put(X0 - slid(t), Z, -Math.PI / 2) }));
  const fall = (t: number) => (t < HIT ? 9.8 * (HIT - t) * 0.24 + 0.5 * 9.8 * (HIT - t) ** 2 : 0), low = (t: number) => { const q = (t - DOWN) / (SLAP - DOWN); return q < 0 ? 0 : q < 1 ? q ** 1.8 : 1 - 0.05 * Math.exp(-(t - SLAP) * 16) * Math.sin((t - SLAP) * 34); };
  treads(me, w, way, { mood: () => 1, child: () => 1, sounds: false, act(p, t) {
    // The landing: heels a little apart, toes down first, the knees take it.
    const k = 1 - smooth(0.14, 0.29, t); if (k > 0) { const give = t < HIT ? 0 : spring(t - HIT, 2.6, 0.5) * (1 - 0.35 * smooth(0.12, 0.26, t)), f = fall(t), tip = t < HIT ? 0.5 : 0.5 * (1 - smooth(HIT, HIT + 0.05, t)), to = (i: number, v: number) => { p[i] = lerp(p[i], v, k); }; for (const [q, sg, z] of [[P.fL, 1, 0.05], [P.fR, -1, -0.03]] as const) { to(q, sg * 0.105); to(q + 1, 0.08 + f / leg + tip * 0.07); to(q + 2, z); to(q + 3, tip); to(q + 4, 0.26); } to(P.kL, 0.3 * give); to(P.kR, 0.3 * give); to(P.hip, 0); to(P.hip + 1, f / leg - 0.05 - 0.27 * give); to(P.hip + 2, -0.06 * give); to(P.hipR, 0.15 + 0.25 * give); to(P.hipR + 1, 0); to(P.hipR + 2, 0); to(P.spine, 0.2 + 0.2 * give); }
    // Down on both knees, soles to the lens.
    const a = low(t); if (a > 0) { const to = (i: number, v: number) => { p[i] = lerp(p[i], v, Math.min(1, a * 1.25)); }; p[P.hip + 1] -= 0.66 * a; to(P.hip + 2, -0.3); to(P.spine, 0.12); for (const [f, sg] of [[P.fL, 1], [P.fR, -1]] as const) { to(f, sg * 0.15); to(f + 1, 0.2); to(f + 2, -0.62); to(f + 3, 1.35); to(f + 4, 0.1); } to(P.kL, 0.35); to(P.kR, 0.35); }
  } });
  const F = feet(s, me, { ground: () => R.floor }); F.L.spread = F.R.spread = t => 0.7 * bell(HIT - 0.02, HIT + 0.02, HIT + 0.1, 0.3, t);
  s.sound(HIT, 'feet.land', { at: R.at(X0, 0, Z), gain: 1 }); for (const q of landings(w, 0.26, DOWN + 0.02)) s.sound(q.t, 'step.bare', { at: R.at(X0 - w.m(q.t), 0, Z), gain: 0.8, more: { on: 'floor', left: q.left } }); for (let i = 0; i < 10; i++) s.sound(0.1 + i * 0.1, 'claws', { gain: 0.3 }); s.sound(SLAP, 'cushion', { gain: 0.9 });
  // ---------- the cushion she was running for: it slides on over the boards with her ----------
  { const g = new THREE.SphereGeometry(1, 40, 20), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), l = Math.max(Math.abs(x), Math.abs(z), 1e-3), n = Math.hypot(x, z) || 1, sq = lerp(1, n / l, 0.7); q.setXYZ(i, x * sq * 0.25, y * 0.055 + 0.052, z * sq * 0.25); } g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertNodeMaterial({ color: 0x4d8d86 })), o = new THREE.Group(); o.name = 'people cushion'; m.castShadow = m.receiveShadow = true; m.layers.enable(1); o.add(m); const at0 = slid(SLAP) + 0.02; s.prop(o).move(t => { const go = t < SLAP ? at0 : at0 + slid(t) - slid(SLAP), z = t - SLAP, k = z > 0 ? 1 - 0.45 * Math.exp(-z * 6) : 1; o.scale.set(1 + (1 - k) * 0.25, k, 1 + (1 - k) * 0.25); return { p: R.at(X0 - go, 0, Z), yaw: 0.2 }; }); }

  // ---------- Kong, round the corner before she is ----------
  const dog = curve([[-2, 0.5], [0, 0.95], [0.25, 1.75], [0.6, 2.95], [1.2, 5.3], [1.6, 6.9]]); s.dog.joy = 1; s.dog.run([[R.put(X0, Z).x, R.put(X0, Z + 0.14).z], [R.put(X0 - 4, Z - 0.02).x, R.put(X0 - 4, Z + 0.2).z], [R.put(X0 - 8, Z).x, R.put(X0 - 8, Z + 0.16).z]], dog);

  // ---------- the lens runs after them on the floor, always a little late ----------
  const back = curve([[0, 0.5], [0.2, 0.46], [0.4, 0.46], [0.7, 0.54], [1.0, 0.56], [1.13, 0.62], [1.4, 0.55]]), slow = (t: number) => slid(t - 0.035);
  s.camera(t => { const jolt = t > HIT ? (1 - spring(t - HIT, 6, 0.5)) * 0.014 : 0, dip = smooth(DOWN - 0.02, SLAP + 0.02, t), slam = t > SLAP ? Math.exp(-(t - SLAP) * 16) * Math.sin((t - SLAP) * 70) * 0.007 : 0, x = X0 - slow(t) + back(t), e = R.at(x, 0.105 + jolt + slam + 0.012 * Math.sin(w.phase(t) * Math.PI * 4) - 0.02 * dip, Z + lerp(0.0, 0.05, smooth(0.3, 0.7, t)) + 0.02 * drift(t * 2, 5)), a = R.at(x - 1.5, 0.215 - 0.06 * (1 - smooth(0, 0.4, t)) - 0.12 * dip, Z - 0.02); return { eye: e as V3, aim: a, mm: 18, f: 1.8, focus: back(t) + 0.02, hand: 0.7, roll: 0.035 * Math.sin(w.phase(t) * Math.PI * 2) + 0.02 }; });
} });
