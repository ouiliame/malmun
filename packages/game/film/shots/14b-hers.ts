import { hands, lerp, shot, sin, smooth, smoother, wheel, type Lens, type V3 } from '../rig';
import * as THREE from 'three/webgpu';
import { beats, MORNING } from './_film';
import { blink, breath, later, lean, stare } from './_later';
/** The game's own wheel once more, and this time it opens round her. At three it had seven bare words on it; now it has sentences. Whoever has watched for a minute can read one syllable of all this, and it is on one strip only: they find it before the tooth does. */
export default shot({ id: '14b-hers', idea: 'now it is her turn to choose, and I know which one it is', seconds: beats(4) + 0.1, setting: { ...MORNING, before: 2 }, play(s) {
  const { T, her, mum, dad, bro, small } = later(s), SAY = beats(3), bread = T.K(0.98, 0, 0.33); mum.hide(); dad.hide(); bro.hide();

  // ---------- the lens: across the table from her, as it was across from the child in 04 ----------
  const lens = (t: number): Lens => { const k = smoother(-0.3, SAY, t); return { eye: T.at(1.78, lerp(0.9, 0.82, k), 0.66), aim: T.at(-1.13, 0.62, lerp(0.632, 0.6, smooth(0.3, SAY, t))), mm: 33, f: 2.2, focus: her.eyes, hand: 0.14 }; };
  const depth = () => { const e = her.eyes, c = s.v.camera, d = new THREE.Vector3(); c.getWorldDirection(d); return new THREE.Vector3(...e).sub(c.position).dot(d); }, eyes = new THREE.Vector3(), face = () => { const e = her.eyes; s.onto(eyes.set(e[0], e[1] - 0.035, e[2])); return { x: eyes.x, y: eyes.y }; };

  // ---------- what she could say. 우유 is where it stood the first time, and it is wrong again ----------
  wheel(s, { words: ['밥부터 먹자', '뭐라고?', '우유 줄까?', '이리 와', '', '조금만 기다려', '빵 먹고 싶어?', '잘했어!'], at: face, r: 0.53, rx: 0.42, ry: 0.72, h: 0.07, far: depth, button: { x: 0, y: -0.76 }, mouth: { x: 0, y: -0.12 }, open: 0.02, say: SAY, points: [[0.02, 0], [0.3, 1], [0.5, 2], [0.98, 3], [1.12, 5], [1.28, 6]] });

  // ---------- she knows it before we do ----------
  small.reach('L', T.K(0.98, -0.28, 0.49), -9, 0.4, 99, 0.06); small.look(her, -9).feel({ lift: 0.9, open: 0.12, smile: 0.2 }, -9, 99); lean(small, () => ({ spine: [0.2, 0, 0], head: [-0.16, 0, 0] })); { const H = hands(s, small, { only: 'L' }).L; H.curl = f => (f === 1 ? 0.03 : f === 0 ? 0.65 : 0.85); }
  const kid = (): V3 => small.eyes; her.look(kid, -9).look(bread, 0.86).look(kid, 1.36).feel({ smile: 0.5, lift: 0.85, eyes: 1 }, -9, 9.9).feel({ smile: 0.85, joy: 0.35, lift: 0.9 }, 1.28, 9); stare(her, -1, 2.4); blink(her, 0.88, 1.34);
  /* One hand on the edge of the table, one in her lap; and before she has said it the first is on its way to the bread. */ const rest = T.at(-1.02, 0.4, 0.31), lap = T.at(-1.42, 0.66, 0.2), go = (t: number) => smoother(SAY + 0.12, SAY + 0.8, t); her.reach('R', () => [0, 1, 2].map(i => lerp(rest[i], bread[i], 0.4 * go(s.t)) + (i === 1 ? 0.09 * go(s.t) : 0)) as V3, -9, 0.3, 99, 0.3); her.reach('L', lap, -9, 0.3, 99, 0.3);
  breath(her, SAY - 0.02, SAY + 0.42, 3.4, 1.5); lean(her, t => ({ spine: [0.05 + 0.09 * smooth(0.9, SAY, t), 0, 0], head: [0.02 * sin(t * 2.2), 0, 0.1 * smooth(0.2, 0.8, t) - 0.16 * smooth(1.26, 1.6, t)] })); her.h.faces.push((f, t) => { f.open = 0.1 + 0.22 * smooth(SAY + 0.1, SAY + 0.42, t); });
  T.day.motes({ at: T.at(-1.6, 0.6, 0.8), size: [2.2, 1.3, 2.2], n: 160 }); T.day.steam(T.at(-1.35, 0.39, 0.34), { h: 0.2, w: 0.12, k: 0.35, seed: 3 }); s.gain = () => 1.22; /* The light the wood gives back is for faces; her sleeve is nearer to it. */ T.bounce.value = 0.3; T.day.sun.value = 1.0; { const M = hands(s, her, { only: 'R' }).R; M.curl = (f, t) => (f ? 0.3 : 0.2) - 0.12 * go(t); }
  s.sound(SAY + 0.06, 'breath.in', { who: 'me', gain: 0.4 }); s.camera(lens);
} });
