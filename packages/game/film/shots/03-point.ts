import { basis, drift, hands, lerp, perches, pick, shot, sin, smooth, spring, Strokes, type Clear, type Performer, type V3 } from '../rig';
import { beats, family, HOUSE_SUN, MORNING, POINT_LENS, table } from './_film';
import { blink, breath, caught, hand, lean, stare } from './_act';
import { utensil } from './_table';
/** Four people talking over one bun. A hand goes out. Everything stops, even the words. */
export default shot({ id: '03-point', idea: 'everybody can talk but me', seconds: beats(6), setting: { ticks: 48, ...MORNING, before: 2 }, play(s) {
  const T = table(s), { me, mum, dad, gran, bro } = family(s, T), STOP = beats(3), BREATH = 3.16, bread = T.K(0.98, 0, 0.33), lens = POINT_LENS(T); s.sunAt(() => HOUSE_SUN);

  // ---------- they talk ----------
  mum.look(dad, -9).look(bro, 0.55).look(dad, 1.15); dad.look(mum, -9).look(gran, 0.35).look(mum, 1.3); gran.look(dad, -9).look(bro, 0.75); bro.look(gran, -9);
  for (const p of [mum, dad, gran, bro]) p.feel({ smile: 0.75, joy: 0.35 }, -9, 9 + STOP + 0.05);
  // Father's chopsticks draw in the air what he is telling; the brother holds up what his grandmother has to see; grandmother pats the table with every word.
  hand(dad, 'R', t => ({ x: 0.17 + 0.06 * sin(t * 4.4), y: 0.02 + 0.05 * sin(t * 6.1 + 1), z: 0.33 + 0.03 * sin(t * 3.2), el: 0.25, palm: 0.5, grip: 0.8 })); hand(dad, 'L', () => ({ x: 0.15, y: -0.2, z: 0.3, palm: 1, grip: 0.25 }));
  hand(bro, 'R', t => ({ x: 0.2, y: lerp(-0.1, 0.26, spring(t - 0.2, 1.6, 0.4)) + 0.02 * sin(t * 11), z: 0.3, el: 0.35, palm: 0.2, grip: 0.7 })); lean(bro, t => ({ spine: [-0.08 * smooth(0.2, 0.5, t), 0, 0.09 * sin(t * 5.2) * smooth(0, 0.4, t)] }));
  hand(gran, 'R', t => ({ x: 0.1, y: -0.12 + 0.05 * Math.abs(sin(t * 7.8)), z: 0.36, el: 0.2, palm: 1, grip: 0.15 })); lean(gran, t => ({ spine: [0.1, 0, 0.03 * sin(t * 3.9)], head: [0.03 * sin(t * 7.8), 0, 0.05 * sin(t * 2.2)] })); lean(dad, t => ({ spine: [0.04 * sin(t * 2.4), 0.05 * sin(t * 1.9), 0] })); lean(mum, t => ({ spine: [0.05, 0, 0], head: [0.05 * sin(t * 6), 0, 0.06] }));

  utensil(s, 'spoon').hand(dad, 'R', 0.03); utensil(s, 'sticks').hand(gran, 'R', 0.03); utensil(s, 'spoon').hand(bro, 'R', 0.02);

  // ---------- she looks from mouth to mouth, and then at the only thing here that she understands ----------
  me.look(gran, -9).look(dad, -0.15).look(mum, 0.42).look(bread, 0.98); lean(me, t => ({ spine: [-0.1 * smooth(1.05, 1.3, t) + 0.1 * smooth(1.32, 1.5, t), 0, 0] }));
  // A small drawing back, then the arm, all of it, with one finger at the end; and it is not enough. Later the finger tries for another inch.
  const goal = T.K(0.98, -0.28, 0.49), H = hands(s, me, { only: 'L' }).L; me.reach('L', goal, 1.34, 0.42, 99, 0.06).feel({ open: 0.12, lift: 0.8 }, STOP, 9); /* She stretches until it shakes, gains a finger's breadth, and it sinks. */ const more = (t: number) => smooth(2.62, 2.9, t) * (1 - 1.5 * smooth(3.12, 3.45, t)), shake = (t: number) => sin(t * 71) * 0.02 * smooth(2.7, 2.92, t) * (1 - smooth(3.1, 3.2, t));
  lean(me, t => ({ spine: [0.26 - 0.14 * smooth(1.05, 1.3, t) + 0.05 * smooth(1.32, 1.5, t) + 0.14 * more(t), shake(t) * 0.5, 0.05 * more(t)], head: [-0.2, 0, 0], hip: [0, 0, 0] })); me.bend((p, t) => { p[1] += 0.05 * (1 - spring(t + 0.06, 3.2, 0.35)); }); H.curl = (f, t) => { const k = smooth(1.4, 1.62, t); return f === 1 ? 0.35 - 0.33 * k - 0.02 * more(t) : f === 0 ? 0.3 + 0.35 * k : 0.35 + 0.5 * k; }; /* The finger lifts out of the sleeve, a little up and to the side, so that it can be seen from behind. */ const lift = T.K(0, -0.3, 0), zero = T.K(0, 0, 0); H.face = t => { if (t < 1.4) return null; const h = me.hand('L'), d = [0, 1, 2].map(i => bread[i] - h[i]), l = Math.hypot(...d); return { fingers: [d[0] / l + lift[0] - zero[0], d[1] / l + 0.62 - 0.35 * more(t) + shake(t) * 3 + 0.1 * sin(t * 2) * (t < STOP ? 1 : 0), d[2] / l + lift[2] - zero[2]], palm: [0, -1, 0.0] }; };

  // ---------- it stops ----------
  for (const p of [dad, gran, mum]) caught(p, STOP); caught(bro, STOP, STOP + 0.9, 0.6);
  mum.look(me, STOP + 0.06); gran.look(me, STOP + 0.2); dad.look(me, STOP + 0.34); bro.look(me, STOP + 0.6);
  ([[mum, 0.06], [gran, 0.2], [dad, 0.34], [bro, 0.6]] as const).forEach(([p, d]) => { p.feel({ smile: 0.3, joy: 0, open: 0.1 }, STOP, 9).feel({ lift: 0.95, eyes: 1, smile: 0.12, open: 0.05 }, STOP + d + 0.1, 9); stare(p, STOP, 9); });
  // Two seconds of nothing. She looks at her mother: did you see? Nobody helps. Father comes closer by a finger's width; the brother blinks.
  me.look(mum, STOP + 0.4).look(bread, STOP + 0.82); lean(dad, t => ({ spine: [0.11 * smooth(2.55, 3.2, t), 0, 0] })); blink(bro, 2.86); blink(gran, 3.2); breath(me, BREATH, 3.55, 5, 1.3);

  // ---------- what they say ----------
  // Middle and radius of every face in this lens, of the bun, and of her head and arm: nothing hangs there when it stops.
  const clear: Clear[] = [{ x: -1.0, y: 0.62, r: 0.36 }, { x: -0.62, y: 0.32, r: 0.3 }, { x: 0.12, y: 0.68, r: 0.27 }, { x: 0.76, y: 0.52, r: 0.36 }, { x: -0.62, y: -0.2, r: 0.34 }, { x: 0.32, y: 0.1, r: 0.6 }, { x: -0.08, y: -0.05, r: 0.3 }, { x: 0.12, y: 0.25, r: 0.2 }, { x: 0.85, y: -0.1, r: 0.4 }, { x: -0.3, y: 0.0, r: 0.2 }];
  const said: [Performer, string, number, number, number][] = [[gran, '천천히 먹어', -1.35, 1.0, 0.2], [dad, '간장 좀 줘요', -0.55, 0.7, 0.21], [mum, '유치원 갈 거지?', 0.0, 0.85, 0.2], [bro, '할머니, 이거 봐', 0.5, 0.75, 0.18], [gran, '아이고, 내 새끼', 0.95, 0.85, 0.2]];
  /** The talk parts round a face: what would pass in front of one goes by beside it. */
  const L0 = basis(lens), inv = L0.q.clone().invert(), half = 20.25 / 2 / lens.mm!, faces: Clear[] = [{ x: 0.1, y: 0.68, r: 0.34 }, { x: -0.66, y: 0.3, r: 0.36 }]; const part = (p: V3): V3 => { const v = L0.eye.clone().set(...p).sub(L0.eye).applyQuaternion(inv), far = -v.z; if (far < 0.2) return p; for (const f of faces) { const dx = v.x / (half * far) - f.x * (16 / 9), dy = v.y / (half * far) - f.y, d = Math.hypot(dx, dy) || 1e-3, k = Math.max(0, f.r - d) ** 2 / f.r; if (k > 0) { v.x += (dx / d) * k * half * far; v.y += (dy / d) * k * half * far; } } v.applyQuaternion(L0.q).add(L0.eye); return [v.x, v.y, v.z]; };
  const flock = said.map(([who, text, t0, secs, size]) => { who.say(text, '', t0, { label: false, seconds: secs }); return { who, t0, w: new Strokes(s, text === '할머니, 이거 봐' ? '이거 봐' : text === '아이고, 내 새끼' ? '내 새끼' : text, { size, mark: '', deep: 0.12 }).put(T.at(0, 0, 0.75), lens.eye) }; }), total = flock.reduce((a, f) => a + f.w.pieces.length, 0);
  const seats = perches(lens, total, { clear, band: [-1.02, 1.02, -0.12, 1.08], far: [0.6, 2.3], gap: 0.165, seed: 5, ok: p => p[1] > T.top + 0.1 }); let k = 0; const used = new Set<V3>();
  for (const { who, t0, w } of flock) { /* A stroke for which there is no room is not there. */ const my = w.pieces.map(() => seats[(k++ * 61) % 211 % Math.max(total, seats.length)] as V3 | undefined).map((q, i, l) => (l.indexOf(q) === i && q && !used.has(q) ? (used.add(q), q) : undefined)); w.fly((p, t) => {
    const a = t - t0 - p.i * 0.022; if (a < 0 || !my[p.i]) return null; const q = Math.min(t, STOP) - STOP, n = p.i * 7 + w.pieces.length, [ex, ey, ez] = who.eyes, home = my[p.i]!, v = 0.75 + 0.6 * pick(n, 1), dir = Math.atan2(home[2] - T.c.z, home[0] - T.c.x) * -1 + (pick(n, 2) - 0.5) * 1.1, gone = (1 - Math.exp(q * 2.2)) / 2.2;
    // The talk goes round the table like water round a plughole. Every stroke gets to its place at the very moment everything stops, at full speed.
    const at: V3 = [home[0] - sin(dir) * v * gone, home[1] + 0.05 * sin(q * 2.1 + n) - 0.05 * sin(n) - 0.12 * gone * (pick(n, 9) - 0.5), home[2] - Math.cos(dir) * v * gone], age = Math.min(t, STOP) - t0 - p.i * 0.022, g = spring(age, 1.15, 0.3), arc = 0.22 * sin(Math.PI * Math.min(1, age / 0.6)) * (1 - smooth(0.4, 0.8, age));
    const p0: V3 = [lerp(ex, at[0], g), lerp(ey - 0.06, at[1], g) + arc, lerp(ez, at[2], g)], p1 = part(p0), far0 = smooth(0.25, 0.6, age); return { p: [0, 1, 2].map(i => lerp(p0[i], p1[i], far0)) as V3, roll: (pick(n, 3) - 0.5) * 6 + q * (pick(n, 4) - 0.5) * 15, turn: (pick(n, 5) - 0.5) * 1.6 + q * (pick(n, 6) - 0.5) * 11, tip: (pick(n, 7) - 0.5) * 1.2 + q * (pick(n, 8) - 0.5) * 9, size: smooth(0, 0.3, age) }; }); }

  // ---------- light ----------
  /* The room goes down by a third in one frame; then, while nobody moves, it goes on sinking and the bread comes up out of it. It is the only thing that changes, so that is where one looks. */ const still = (t: number) => smooth(STOP, STOP + 0.07, t), rise = (t: number) => smooth(STOP + 0.25, STOP + 1.55, t); s.each(t => { T.day.shade.value = 0.88 - 0.24 * still(t) - 0.2 * rise(t); T.day.sun.value = 2 - 0.85 * rise(t); }); s.lamp([bread[0], bread[1] + 0.24, bread[2]], 0xffc98a, t => 0.05 + 0.3 * still(t) + 0.75 * rise(t), 0.42);
  T.day.motes({ at: T.at(-2.7, 0.8, 0.85), size: [2.2, 1.3, 2.2], n: 240 }); T.day.steam(T.at(-2.3, 0.39, 0.34), { h: 0.22, w: 0.13, k: 0.42, seed: 2 }); T.day.steam(T.at(1.2, 0.39, 0.34), { h: 0.24, w: 0.13, k: 0.4, seed: 5 }); s.gain = () => 1.22;
  s.sound(STOP, 'everything stops', { gain: 1 }); s.sound(BREATH, 'breath.in', { who: 'me', gain: 0.5 });
  // The lens breathes while they talk, and holds its breath with them. Then it cannot help it: it goes where she is going, so slowly that nobody sees it start.
  const go = (t: number) => { const k = Math.max(0, (t - STOP - 0.3) / 1.5); return k * k * (1.5 - 0.5 * k); }; s.camera(t => ({ ...lens, mm: lens.mm! * (1 + 0.1 * go(t)), aim: [0, 1, 2].map(i => lerp(lens.aim[i], bread[i] + (i === 1 ? 0.06 : 0), 0.16 * go(t))) as V3, eye: [lens.eye[0], lens.eye[1] + 0.05 * (1 - spring(t + 0.04, 1.9, 0.12)), lens.eye[2]], focus: bread, hand: 0.3 * (1 - smooth(STOP - 0.25, STOP, t)) }));
} });
