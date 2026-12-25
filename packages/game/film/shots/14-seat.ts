import { drift, hands, lerp, perches, pick, shot, sin, smooth, spring, Strokes, type Clear, type Performer, type V3 } from '../rig';
import { beats, MORNING, POINT_LENS } from './_film';
import { blink, breath, caught, hand, later, lean, stare } from './_later';
/** Shot 03 again, to the millimetre. Everybody has moved up one seat, and does what that seat does. A very small arm goes out, and it stops. */
export default shot({ id: '14-seat', idea: 'now it is somebody else who cannot say it', seconds: beats(6) + 0.1, setting: { ...MORNING, before: 2 }, play(s) {
  const { T, her, mum, dad, bro, small } = later(s), STOP = beats(1), WORD = beats(4), bread = T.K(0.98, 0, 0.33), lens = POINT_LENS(T);

  // ---------- they talk, with the hands of 03: his chopsticks draw, the brother holds something up, whoever sits in grandmother's place pats the table ----------
  mum.look(dad, -9).look(bro, -0.3); dad.look(her, -9).look(bro, -0.5); bro.look(mum, -9); her.look(dad, -9); for (const p of [mum, dad, bro, her]) p.feel({ smile: 0.75, joy: 0.35 }, -9, 9 + STOP + 0.05);
  hand(dad, 'R', t => ({ x: 0.17 + 0.06 * sin(t * 4.4), y: 0.02 + 0.05 * sin(t * 6.1 + 1), z: 0.33 + 0.03 * sin(t * 3.2), el: 0.25, palm: 0.5, grip: 0.8 })); hand(dad, 'L', () => ({ x: 0.15, y: -0.2, z: 0.3, palm: 1, grip: 0.25 }));
  hand(bro, 'R', t => ({ x: 0.2, y: lerp(-0.1, 0.16, spring(t + 0.6, 1.6, 0.4)) + 0.02 * sin(t * 9), z: 0.32, el: 0.35, palm: 0.2, grip: 0.7 })); lean(bro, t => ({ spine: [0.04, 0, 0.04 * sin(t * 4.2)] }));
  hand(mum, 'R', t => ({ x: 0.1, y: -0.12 + 0.05 * Math.abs(sin(t * 7.8)), z: 0.36, el: 0.2, palm: 1, grip: 0.15 })); lean(mum, t => ({ spine: [0.1, 0, 0.03 * sin(t * 3.9)], head: [0.03 * sin(t * 7.8), 0, 0.05 * sin(t * 2.2)] })); lean(dad, t => ({ spine: [0.04 * sin(t * 2.4), 0.05 * sin(t * 1.9), 0] }));

  // ---------- the small one: a look from mouth to mouth, and then the only thing here that she understands ----------
  small.look(mum, -9).look(bro, -0.75).look(bread, -0.12).feel({ lift: 0.8, open: 0.12 }, 0, 9); const goal = T.K(0.98, -0.28, 0.49), H = hands(s, small, { only: 'L' }).L, more = (t: number) => smooth(1.35, 1.65, t) * (1 - 0.8 * smooth(1.9, 2.15, t));
  small.reach('L', goal, 0.06, 0.42, 99, 0.06); lean(small, t => ({ spine: [0.26 - 0.14 * smooth(-0.2, 0.08, t) + 0.05 * smooth(0.1, 0.3, t) + 0.1 * more(t), 0, 0.05 * more(t)], head: [-0.2, 0, 0] })); H.curl = (f, t) => { const k = smooth(0.14, 0.36, t); return f === 1 ? 0.35 - 0.33 * k - 0.02 * more(t) : f === 0 ? 0.3 + 0.35 * k : 0.35 + 0.5 * k; };
  /* The finger of 03. */ const lift = T.K(0, -0.3, 0), zero = T.K(0, 0, 0); H.face = t => { if (t < 0.1) return null; const h = small.hand('L'), d = [0, 1, 2].map(i => bread[i] - h[i]), l = Math.hypot(...d); return { fingers: [d[0] / l + lift[0] - zero[0], d[1] / l + 0.62, d[2] / l + lift[2] - zero[2]], palm: [0, -1, 0] }; };

  // ---------- it stops ----------
  for (const p of [dad, mum]) caught(p, STOP); caught(bro, STOP, WORD + 0.5, 0.35); her.look(small, STOP + 0.02); mum.look(small, STOP + 0.16); dad.look(small, STOP + 0.32); bro.look(small, STOP + 0.55);
  ([[her, 0.02], [mum, 0.16], [dad, 0.32], [bro, 0.55]] as const).forEach(([p, d]) => { p.feel({ smile: 0.3, joy: 0, open: 0.1 }, STOP, 9).feel({ lift: 0.95, eyes: 1, smile: 0.12, open: 0.05 }, STOP + d + 0.1, 9); stare(p, STOP, WORD + 0.12); });
  // He comes closer by a finger's width, as he did then; the brother blinks, as he did then. Her mother has been here before: she looks at her, and not at the small one.
  lean(dad, t => ({ spine: [0.11 * smooth(1.45, 2.2, t), 0, 0] })); blink(bro, 1.6); mum.look(her, 1.4).look(small, 2.05).feel({ smile: 0.6, joy: 0.45, lift: 0.5 }, 1.5, WORD - 1.4);
  // Her eyes go to the bread, and back; and she does not say it for her.
  her.look(bread, 1.22).look(small, 1.66).feel({ smile: 0.4, lift: 0.75, open: 0.1 }, 1.7, WORD - 1.6); blink(her, 1.2, WORD + 0.7); lean(her, t => ({ spine: [0.06 + 0.07 * smooth(STOP + 0.1, STOP + 0.6, t) + 0.04 * smooth(1.7, 2.4, t), 0, 0], head: [0, 0, 0.1 * smooth(1.8, 2.5, t)] }));
  breath(small, 1.98, 2.32, 2.6, 1.6); small.say('…빵.', 'Bread.', WORD, { label: false, seconds: 0.34 }); lean(small, t => ({ head: [0.14 * sin(Math.PI * Math.min(1, Math.max(0, (t - WORD) / 0.3))), 0, 0] })); // It is out. Hers is the first face to change; her mother has been waiting for it and looks at her daughter; the brother lets go of what he was holding.
  ([[her, 0.14, 0.9], [mum, 0.26, 0.8], [dad, 0.4, 1], [bro, 0.54, 1]] as const).forEach(([p, d, joy]) => { p.feel({ smile: 0.2, joy: 0, lift: 1, eyes: 1, open: 0.32 }, WORD + d, 0.42).feel({ smile: 1, joy, lift: 0.7, open: 0.3 }, WORD + d + 0.24, 9); }); mum.look(her, WORD + 0.55); lean(dad, t => { const k = smooth(WORD + 0.46, WORD + 0.72, t); return { spine: [-0.16 * k, 0, 0], head: [-0.14 * k, 0, 0] }; }); lean(bro, t => { const k = spring(t - WORD - 0.56, 2.2, 0.4); return { spine: [0.16 * k, 0, 0], head: [0.05 * k, 0, 0.1 * k] }; }); lean(mum, t => ({ head: [0.12 * smooth(WORD + 0.3, WORD + 0.6, t), 0, 0.08 * smooth(WORD + 0.5, WORD + 0.9, t)] })); small.look(her, WORD + 0.42).feel({ smile: 0.35, lift: 0.9, open: 0.1 }, WORD + 0.5, 9); her.look(small, WORD).look(() => bread, WORD + 0.82);

  // ---------- what they were saying stays where it was, lets go, and comes down like leaves ----------
  const clear: Clear[] = [{ x: -0.98, y: 0.5, r: 0.42 }, { x: -0.62, y: 0.6, r: 0.34 }, { x: 0.12, y: 0.68, r: 0.27 }, { x: 0.76, y: 0.62, r: 0.36 }, { x: -0.62, y: 0.0, r: 0.34 }, { x: 0.36, y: 0.02, r: 0.46 }, { x: -0.08, y: -0.05, r: 0.3 }, { x: 0.12, y: 0.25, r: 0.2 }, { x: 0.84, y: 0.1, r: 0.42 }];
  const said: [Performer, string, number, number, number][] = [[mum, '천천히 먹어', -1.3, 0.8, 0.23], [bro, '김치 안 먹어?', -0.6, 0.8, 0.23]], flock = said.map(([who, text, t0, secs, size]) => { who.say(text, '', t0, { label: false, seconds: secs }); return { who, t0, w: new Strokes(s, text, { size, mark: '', deep: 0.12 }).put(T.at(0, 0, 0.75), lens.eye) }; }), total = flock.reduce((a, f) => a + f.w.pieces.length, 0), floor = T.c.y;
  // Only where there is nothing under them but the floor.
  const people = [0, -1.2, -2.3, 2.45, 1.2], seats = perches(lens, total, { clear, band: [-1.02, 1.02, 0.0, 1.08], far: [0.7, 2.7], gap: 0.17, seed: 11, ok: p => { const x = p[0] - T.c.x, z = p[2] - T.c.z, d = Math.hypot(x, z), a = Math.atan2(x, z) - T.yaw; return p[1] > T.top + 0.25 && d > 0.7 && (d > 1.35 || people.every(q => Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))) * d > 0.34)); } }); let k = 0;
  for (const { who, t0, w } of flock) { const my = w.pieces.map(() => seats[(k++ * 37) % seats.length]); w.fly((p, t) => {
    const a = t - t0 - p.i * 0.022; if (a < 0 || !my[p.i]) return null; const n = p.i * 7 + w.pieces.length, q = Math.min(t, STOP) - STOP, [ex, ey, ez] = who.eyes, home = my[p.i], v = 0.16 + 0.2 * pick(n, 1), dir = pick(n, 2) * 6.283, age = Math.min(t, STOP) - t0 - p.i * 0.022, g = spring(age, 1.15, 0.3);
    const f = Math.max(0, t - STOP - 0.4 - 0.4 * pick(n, 9)), go = smooth(0, 0.45, f), sw = f * 4.4 + n, fall = 0.85 * f * go + 0.1 * go * (1 - Math.cos(sw * 2)) * 0.25, y = Math.max(floor + 0.012, home[1] + 0.05 * sin(q * 2.1 + n) - 0.05 * sin(n) - fall), down = smooth(0.18, 0, y - floor);
    const at: V3 = [home[0] + sin(dir) * v * q + drift(q * 0.8, n) * 0.03 - drift(0, n) * 0.03 + 0.09 * go * (sin(sw) - sin(n)) * (1 - down * 0.5), y, home[2] + Math.cos(dir) * v * q + 0.05 * go * Math.cos(sw)];
    return { p: [lerp(ex, at[0], g), lerp(ey - 0.06, at[1], g), lerp(ez, at[2], g)], roll: (pick(n, 3) - 0.5) * 6 + q * (pick(n, 4) - 0.5) * 7 + 0.7 * go * Math.cos(sw) * (1 - down), turn: ((pick(n, 5) - 0.5) * 1.6 + q * (pick(n, 6) - 0.5) * 5) * (1 - down), tip: lerp((pick(n, 7) - 0.5) * 1.2 + q * (pick(n, 8) - 0.5) * 4 + 0.6 * go * sin(sw), -1.45, down), size: smooth(0, 0.3, age) }; }); }

  // ---------- light: that of 03 ----------
  const still = (t: number) => smooth(STOP, STOP + 0.07, t); s.each(t => { T.day.shade.value = 0.88 - 0.24 * still(t); }); s.lamp([bread[0], bread[1] + 0.28, bread[2]], 0xffc98a, t => 0.05 + 0.34 * still(t), 0.5);
  T.day.motes({ at: T.at(-2.7, 0.8, 0.85), size: [2.2, 1.3, 2.2], n: 240 }); T.day.steam(T.at(-2.3, 0.39, 0.34), { h: 0.22, w: 0.13, k: 0.42, seed: 2 }); T.day.steam(T.at(1.2, 0.39, 0.34), { h: 0.24, w: 0.13, k: 0.4, seed: 5 }); s.gain = () => 1.22;
  s.sound(STOP, 'everything stops', { gain: 1 }); s.sound(1.98, 'breath.in', { who: 'small', gain: 0.5 });
  s.camera(t => ({ ...lens, focus: bread, hand: 0.3 * (1 - smooth(STOP - 0.25, STOP, t)) }));
} });
