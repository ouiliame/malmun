import { bell, curve, lerp, shot, sin, smooth, smoother, type V3 } from '../rig';
import { beats, MORNING } from './_film';
import { blink, breath, later, lean, stare } from './_later';
/** The one whose words they were. She hears them, and her lips go through the last of them without a sound. The woman she had them from is on the dresser behind her. */
export default shot({ id: '15b-mother', idea: 'she hears herself', seconds: beats(3) + 0.1, setting: { ...MORNING, before: 2 }, play(s) {
  const { T, her, mum, dad, bro, small } = later(s, 'table', [-2.06, 3.76]), Q = T.seat('grandmother'), f: V3 = [Math.sin(Q.yaw), 0, Math.cos(Q.yaw)], r: V3 = [-Math.cos(Q.yaw), 0, Math.sin(Q.yaw)], /* Before her, to the left of the picture, up from her cushion. */ at = (ahead: number, side: number, up: number): V3 => [Q.x + f[0] * ahead + r[0] * side, Q.y + up, Q.z + f[2] * ahead + r[2] * side];
  dad.hide(); bro.hide(); small.hide(); her.hide();
  const KNOWS = 0.32, LIPS = 0.74, SMILE = 1.02, daughter = at(1.3, -0.12, 0.7), child = at(0.9, 0.3, 0.45);
  mum.look(() => daughter).look(() => child, 1.3).feel({ smile: 0.25, lift: 0.3, eyes: 0.8 }, -9, 9 + KNOWS).feel({ smile: 0.2, lift: 1, eyes: 1 }, KNOWS, SMILE - KNOWS).feel({ smile: 1, joy: 0.55, lift: 0.75, blush: 0.35 }, SMILE, 9); stare(mum, -1, 1.2); blink(mum, 1.24);
  /* 빵, and nobody hears it: lips shut, open wide, and nearly shut again. */ const lips = curve([[-9, 0.1], [0.3, 0.1], [0.5, 0.16], [LIPS - 0.09, 0.02], [LIPS, 0], [LIPS + 0.1, 0.62], [LIPS + 0.2, 0.55], [LIPS + 0.32, 0.12], [LIPS + 0.5, 0.18], [9, 0.18]]); mum.h.faces.push((q, t) => { q.open = lips(t); });
  breath(mum, 0.28, 0.68, 1.5, 1.2); lean(mum, t => ({ spine: [0.03 + 0.05 * smooth(0.2, 0.7, t), 0, 0.02 * smooth(1, 1.7, t)], head: [-0.05 * smooth(0.25, 0.5, t) + 0.07 * bell(LIPS, LIPS + 0.1, LIPS + 0.14, LIPS + 0.34, t) + 0.05 * smooth(1.1, 1.6, t) + 0.012 * sin(t * 11) * smooth(1.1, 1.4, t), 0, 0.17 * smoother(0.95, 1.7, t)] }));
  // The window is behind her; what lights her face comes from the table and from in front.
  s.lamp(at(0.55, -0.5, 0.95), 0xffdcae, t => 0.34 + 0.12 * smooth(0.9, 1.5, t), 1.8); s.lamp(at(-0.28, 0.5, 1.05), 0xffe9c8, 0.22, 1.3); s.gain = () => 1.16; T.day.shade.value = 0.8; T.day.motes({ at: at(-0.4, 0.4, 0.8), size: [1.6, 1.2, 1.6], n: 90 });
  s.camera(t => { const k = smoother(-0.4, 2.4, t); return { eye: at(lerp(1.52, 1.4, k), 0.06, 0.76), aim: at(0, lerp(0.255, 0.235, k), 0.785), mm: 55, f: 2, focus: mum.eyes, hand: 0.12 }; });
} });
