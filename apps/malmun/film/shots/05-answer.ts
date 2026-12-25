import { curve, hands, lerp, shot, sin, smooth, smoother, spring, Strokes, type Stroke, type V3 } from '../rig';
import { Matrix4, Vector3 } from 'three/webgpu';
import { bareWall, beats, family, HOUSE_SUN, MORNING, MUM, READ_LENS, spot, table } from './_film';
import { blink, hand, lean, stare } from './_act';
/** She answers, and it is in pieces. The child leans for the bread, and from there it was a sentence all along. */
export default shot({ id: '05-answer', idea: 'you understand by getting to where somebody is', seconds: beats(5), setting: { ...MORNING, ticks: 48 }, play(s) {
  const T = table(s), { me, mum, dad, gran, bro } = family(s, T), end = READ_LENS(T), ARRIVE = beats(3.25); dad.hide(); gran.hide(); bareWall(s); s.sunAt(() => HOUSE_SUN); s.gain = () => 1.22; { const p = T.seat('player'), q = T.K(0.3, 0.0, 0); me.ages(() => 4).put({ ...p, x: q[0], z: q[2], y: p.y + 0.12, place: undefined }).pov(); }
  /** Where 빵 was in the last picture of 04, and how far off this one has to be to be as big. */ const LAST = { x: -0.02, y: -0.02, far: 0.322 };
  const start = { eye: T.at(0.62, 0.7, 1.06), aim: T.at(-1.42, 0.8, 0.74) };

  // ---------- she leans ----------
  // The weight of a body: she sways back a little, goes, gets there a hair too far, comes back. The last fifth of the way is slow: that is where the pieces are nearly a sentence.
  const go = curve([[0, 0], [0.42, -0.02], [0.68, -0.05], [0.98, 0.17], [1.25, 0.56], [1.5, 0.86], [1.7, 0.975], [1.84, 1.01], [ARRIVE, 1], [3, 1]]), sway = (t: number) => 0.02 * sin(smooth(0.6, 1.7, t) * Math.PI);
  const eye = (): V3 => s.v.camera.position.toArray() as V3;

  bro.put({ ...T.seat('sibling'), x: T.at(-2.62, 1.12)[0], z: T.at(-2.62, 1.12)[2], place: undefined });

  // ---------- mother ----------
  const give = spot(end, 0.04, -0.43, 0.52), take = T.K(0.98, 0, 0.35), b = T.bun!, HOLD = 0.34, reachTo = (t: number): V3 => { const k = smoother(HOLD, 1.35, t), up = sin(k * Math.PI) * 0.1; return [0, 1, 2].map(i => lerp(take[i], give[i], k) + (i === 1 ? up : 0)) as V3; };
  mum.reach('R', () => reachTo(s.t), -0.25, 0.42, 9, 0.35); const M = hands(s, mum, { only: 'R' }).R; M.curl = (f, t) => lerp(0.12, f === 0 ? 0.3 : 0.42, smooth(HOLD - 0.12, HOLD + 0.08, t)) - 0.12 * smooth(ARRIVE - 0.05, ARRIVE + 0.35, t); M.fan = () => 1.5;
  b.from(HOLD, 0.06, () => { const p = M.palm(0.03); return { p: [p[0], p[1] - 0.045, p[2]], yaw: 0.4, tip: 0.12 }; });
  /* She is still full of what she has just heard: at the child, down at the bun with the eyes more than the head, up again before the bread arrives. */ const down = (): V3 => { const p = b.group.position, e = eye(); return [lerp(p.x, e[0], 0.6), lerp(p.y, e[1], 0.42), lerp(p.z, e[2], 0.6)]; }; mum.look(eye).look(down, 0.16).look(eye, 0.62); mum.say(MUM[0], 'Want some bread?', 0.02, { label: false, seconds: 0.72 }); mum.say(MUM[1], 'Here, bread.', 0.86, { label: false, seconds: 0.78 });
  lean(mum, t => ({ spine: [0.1 * smooth(0, 0.5, t), 0, 0.04 * smooth(0.2, 0.9, t)], head: [-0.07 * smooth(0.45, 0.72, t) + 0.1 * smooth(0.86, 1.0, t) * (1 - smooth(1.05, 1.3, t)), 0, 0.17 * smooth(0.4, 0.85, t) - 0.05 * smooth(2.0, 2.6, t)] }));
  mum.feel({ smile: 1, joy: 0.45, lift: 0.9 }, -9, 9.9).feel({ smile: 0.95, joy: 0.35, lift: 0.35 }, 0.95, 1.0).feel({ smile: 1, joy: 0.75, lift: 0.5 }, 1.95, 9); blink(mum, 0.42, 2.36); stare(mum, 0.6, 2.3);
  bro.look(() => b.group.position.toArray() as V3).look(eye, 1.5).look(mum, 2.45); bro.feel({ smile: 0.8, joy: 0.3, lift: 0.4 }); blink(bro, 1.2, 2.72); stare(bro, 1.35, 2.6); hand(bro, 'R', () => ({ x: 0.03, y: 0.0, z: 0.26, palm: 0.2, roll: -0.3, el: 0.25, grip: 0.1 })); hand(bro, 'L', () => ({ x: 0.03, y: 0.0, z: 0.26, palm: 0.2, roll: -0.3, el: 0.25, grip: 0.1 }));

  // ---------- her own hand comes into the picture ----------
  const mine = hands(s, me); for (const [side, x, late] of [['R', 0.2, 0], ['L', -0.2, 0.07]] as const) { const grab = spot(end, 0.04 + x, -0.62, 0.47), from5 = spot(end, x * 1.7, -2.4, 0.3); me.reach(side, () => { const k = smoother(ARRIVE - 0.7 + late, ARRIVE + late, s.t); return [0, 1, 2].map(i => lerp(from5[i], grab[i], k)) as V3; }, 0.6, 0.3, 9, 0.4); { const o = spot(end, 0, 0, 0.5), fw = spot(end, 0, 0, 1.5), rt = spot(end, 1, 0, 0.5), m = side === 'R' ? -1 : 1, F = [0, 1, 2].map(i => (fw[i] - o[i]) * 0.75 + (i === 1 ? 0.55 : 0) + (rt[i] - o[i]) * 0.9 * m) as V3, Q = [0, 1, 2].map(i => (rt[i] - o[i]) * 2.5 * m + (i === 1 ? 0.35 : 0)) as V3; mine[side].face = () => ({ fingers: F, palm: Q }); } mine[side].curl = (f, t) => lerp(0.1, f === 0 ? 0.28 : 0.42, smooth(ARRIVE - 0.12 + late, ARRIVE + 0.1 + late, t)); }

  // ---------- the sentence ----------
  // The word she has just built is still where it stood over the table. Her mother takes it up and begins her sentence with it.
  /* Five of its strokes hang an arm's length from her, as big as doors. When she leans they come through the picture; the small ones hardly move. */ const parted: Strokes[] = [], say = [0.04, 0.88], first = spot(start, LAST.x, LAST.y, LAST.far); MUM.forEach((text, i) => { const w = new Strokes(s, text, { size: 0.128, mark: '빵', deep: 0.1 }).readFrom(end, { x: 0.02, y: i ? 0.3 : 0.64, far: 1.02, left: true }).scatter(0.4, 1.55, i ? 8 : 4); if (!i) w.carried(0, first, t => 1 - smoother(0.05, 0.52, t), -0.5); { const big = w.pieces.filter(p => !p.marked).map(p => { p.mesh.geometry.computeBoundingBox(); const b = p.mesh.geometry.boundingBox!; return { p, k: Math.max(b.max.x - b.min.x, b.max.y - b.min.y) }; }).sort((a, b) => b.k - a.k).slice(0, i ? 2 : 3).map(q => q.p); big.forEach((p, n) => { p.depth = [0.15, 0.2, 0.27][n] + 0.03 * i; }); /* They come over her mother's head and not across her eyes. */ w.move((p, t) => (big.includes(p) ? { y: (0.085 * Math.pow(Math.max(0, 1 - go(t)), 0.75) * smooth(0.6, 0.9, t)) / p.depth } : null)); } parted.push(w); w.spoken(mum, say[i], 0.016, 0.34, p => !!i || p.at > 0).paper(ARRIVE + 0.03 + i * 0.1); });

  /* Nothing crosses her mother's face: what would is behind her hair until it is past. */ { const e = new Vector3(), v = new Vector3(), c = s.v.camera, M = new Matrix4(); s.after(() => { const [x, y, z] = mum.eyes; s.onto(e.set(x, y - 0.03, z)); const far = v.set(x, y, z).distanceTo(c.position), R = 0.135 / far / Math.tan((c.fov * Math.PI) / 360); for (const w of parted) for (const p of w.pieces) { if (p.marked || !p.mesh.visible) continue; s.onto(v.set(...p.mid).applyMatrix4(M.copy(p.home).invert()).applyMatrix4(M.multiplyMatrices(w.group.matrixWorld, p.mesh.matrix))); const d = Math.hypot((v.x - e.x) * 16 / 9, (v.y - e.y) * 0.85), k = smooth(R, R * 1.25, d); if (k < 0.02) p.mesh.visible = false; else if (k < 1) p.mesh.matrix.multiply(M.makeTranslation(...mid(p))).multiply(M.makeScale(k, k, k)).multiply(M.makeTranslation(...mid(p, -1))); } }); }

  // ---------- light, dust, sound ----------
  s.each(t => { T.bounce.value = smooth(0.08, 0.6, t); T.day.sun.value = lerp(1.35, 2, smooth(0.0, 0.5, t)); });
  T.day.motes({ at: T.at(-1.0, 0.3, 0.8), size: [2.4, 1.2, 2.4], n: 220 });
  s.lamp(spot(end, -0.55, 0.25, 0.35), 0xffdcb0, t => 0.13 * smooth(0.4, 1.0, t), 1.5);
  s.sound(HOLD, 'bun.lift', { at: take, gain: 0.3 }); s.sound(ARRIVE, 'bread.crust', { at: give, gain: 0.8 }); s.sound(ARRIVE + 0.03, 'paper.slap', { gain: 0.8 }); s.sound(ARRIVE + 0.13, 'paper.slap', { gain: 0.6 }); s.sound(0.6, 'cloth.lean', { who: 'me', gain: 0.25, seconds: 1 });
  s.camera(t => { const k = go(t); return { eye: [0, 1, 2].map(i => lerp(start.eye[i], end.eye[i], k) - (i === 1 ? sway(t) : 0)) as V3, aim: [0, 1, 2].map(i => lerp(start.aim[i], end.aim[i], k)) as V3, roll: -0.04 * sin(smooth(0.55, 1.75, t) * Math.PI), mm: 22.7, /* An eye that has got where it wanted to be sees everything. */ f: 1.8 * Math.pow(8, smooth(1.35, ARRIVE - 0.03, t)), focus: lerp(lerp(LAST.far, 1.2, smooth(0.06, 0.45, t)), 1.0, smooth(0.9, 1.7, t)), hand: 0.25 * (1 - smooth(1.2, ARRIVE - 0.1, t)) }; }); void spring;
} });
/** The middle of a stroke in the measure it is cut in. */ const mid = (p: Stroke, k = 1): V3 => { p.mesh.geometry.computeBoundingBox(); const b = p.mesh.geometry.boundingBox!; return [k * (b.min.x + b.max.x) / 2, k * (b.min.y + b.max.y) / 2, 0]; };
