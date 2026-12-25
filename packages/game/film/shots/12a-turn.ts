import * as THREE from 'three/webgpu';
import { beam, lerp, smooth, smoother } from '../rig';
import { beats } from './_film';
import { paint, put, turn, passer, unred } from './_turn';
/** The crossing at the end of the day. Everybody goes home round her; she waits on the island in the middle of the road, and 빵 has the sun behind it. */
export default turn('12a-turn', { seconds: beats(1.5), sounds: [[0, 'bowl.note', 6, 0.8], [0, 'room.crossing', 1.2, 0.6]], setting: { ticks: 48, month: 4, weekday: 4, hour: 18.26, alone: true }, gain: 1.3, spot: { x: 106.3, z: -19, yaw: Math.PI / 2 - 0.044 }, come: t => 0.05 * smooth(0.3, 1, t),
  word: { turned: () => 0, own: 0.92, take: 0.15 }, look: t => { const k = smoother(-0.6, 1.5, t); return { round: 0, off: lerp(4.0, 3.55, k), eye: 1.6, to: [0, 1.5], mm: 25.5, f: 1.6 }; }, play(s, h) {
  s.tow(h.p, 75); s.season(() => 4.02); unred(s, { to: c => { c.h = 0.06; c.s *= 0.3; c.l = Math.min(0.6, c.l * 1.05); } });
  s.me.look(() => h.from(0, 12, 1.9)).look(() => h.from(6, 6, 1.6), 0.35);
  /* The sun stands in the street behind them: it runs along the asphalt towards the lens, and there is a line of it round everybody. */ const low = beam(s, { from: h.from(5, 60, 13), to: h.from(0, 2, 0), wide: 60, color: 0xffb46a, power: 5.5, soft: 0.5, reach: 140 }); low.light.shadow.camera.near = 34; low.light.shadow.bias = -0.0008; low.light.shadow.mapSize.set(4096, 4096); low.catches({ at: h.from(0, 16, 0.02), out: [0, 1, 0], w: 90, h: 90, color: 0x8d8792 }); for (const [r, k] of [[0.85, 5], [-0.75, 3]]) s.lamp(h.from(r, 0.45, 1.5), 0xff9a50, k, 1.5);
  // The island: a kerb, paving, a row of yellow studs, two posts.
  const top = paint(0xa79f95), edge = paint(0xd8d2c6), yellow = paint(0xd8a93a), [cx, , cz] = h.from(0, -2.3), y = h.p.y; put(s, new THREE.BoxGeometry(9, 0.1, 5.4), top, [cx, y - 0.02, cz], h.face); { const [x, , z] = h.from(0, 0.47); put(s, new THREE.BoxGeometry(9.1, 0.12, 0.16), edge, [x, y - 0.022, z], h.face); } for (let i = -15; i <= 15; i++) for (const a of [0.1, 0.24]) { const [x, , z] = h.from(i * 0.15, a); put(s, new THREE.CylinderGeometry(0.036, 0.044, 0.012, 14), yellow, [x, y + 0.035, z]); }
  for (const r of [-1.55, 1.55]) { const [x, , z] = h.from(r, 0.2); put(s, new THREE.CylinderGeometry(0.055, 0.06, 0.78, 20), paint(0x4a5158), [x, y + 0.39, z]); put(s, new THREE.CylinderGeometry(0.058, 0.058, 0.09, 20), paint(0xf0e6cf), [x, y + 0.66, z]); }
  // [from the right, away, to, metres a second]
  const go: [number, number, number, number][] = [[-5.4, 1.9, 9, 1.35], [-2.6, 1.4, 9, 1.2], [3.4, 1.2, -9, 1.3], [2.3, 2.3, -9, 1.15], [6.6, 1.7, -9, 1.45], [-1.5, 2.7, 9, 1.25], [4.9, 2.8, -9, 1.35], [-7.5, 2.5, 9, 1.5], [8.6, 1.4, -9, 1.5]];
  go.forEach(([x, a, to, v], i) => { const f = h.from(x, a), e = h.from(to, a + 0.2); passer(s, i, [f[0], f[2]], [e[0], e[2]], v); });
} });
