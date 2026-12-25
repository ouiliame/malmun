import { curve, lerp, smoother } from './rig/ease';
import type { Crop } from './rig/stage';
/** The film upright. For every shot the window that a phone gets of it, in places of the wide picture: the middle (-1 to 1) and how much higher than the wide picture it is. Half the width it shows is 0.316 k.
 *  The eye stays where it is, so strokes meet where they meet and every cut lands on what it lands on; what moves here is only where one looks. Times are seconds of the shot. */
type Key = [t: number, x: number, k: number, y?: number];
const still = (x: number, k: number, y = 0) => (): Crop => ({ x, y, k });
/** From one place to the next, softly, and still in between: two keys with the same numbers are a hold. */
const pans = (...keys: Key[]) => { const X = curve(keys.map(q => [q[0], q[1]])), K = curve(keys.map(q => [q[0], q[2]])), Y = curve(keys.map(q => [q[0], q[3] ?? 0])); return (t: number): Crop => ({ x: X(t), y: Y(t), k: K(t) }); };
const from = (a: Key, b: Key) => (t: number): Crop => { const u = smoother(a[0], b[0], t); return { x: lerp(a[1], b[1], u), y: lerp(a[3] ?? 0, b[3] ?? 0, u), k: lerp(a[2], b[2], u) }; };
export const tall: Record<string, (t: number) => Crop> = {
  /* Her mother in the door, then the dog. */ '01-waking': pans([1.3, 0.12, 1.35], [1.9, 0.24, 1.35], [2.15, 0.24, 1.35], [2.6, 0.02, 1.3], [9, 0.02, 1.3]), '02-feet': still(0, 1.3),
  '03-point': still(0.03, 1.9), '14-seat': still(0.03, 1.9),
  /* Her face in the ring; the milk with the bun beside it; her face; the word, and her behind it. */ '04-bread': pans([0, -0.1, 1.5], [0.6, -0.1, 1.5], [1.02, -0.02, 2.4], [1.86, -0.02, 2.4], [2.3, -0.1, 1.5], [2.96, -0.1, 1.5], [3.72, 0.08, 2.38], [9, 0.08, 2.38]),
  /* We lean, and there is room for both lines when they meet. */ /* Her own collar is under us: the window ends above it. */ '05-answer': pans([0, -0.2, 1.5, 0.18], [0.4, -0.2, 1.5, 0.18], [1.0, -0.02, 1.75, 0.14], [1.8, 0.19, 2.5, 0.48], [9, 0.19, 2.5, 0.48]), '15-words': from([0.7, 0.02, 2.4], [2.1, 0.19, 2.55]),
  '06a-sit': still(0.11, 2.65, 0.12), '06b-milk': still(-0.05, 2.12), '06d-rain': still(0.16, 1.95),
  '07a-give': still(0.11, 2.45), '07b-please': still(0.1, 2.5), '07c-pretty': still(0.12, 2.5),
  /* All of it while she chooses; in, with the blow; and over to him when he has thought. */ '08-no': pans([0, 0.06, 2.75, 0.14], [0.82, 0.06, 2.75, 0.14], [1.08, 0.0, 2.25, 0.05], [1.9, 0.0, 2.2, 0.05], [2.5, 0.4, 2.0, 0.02], [9, 0.42, 1.98, 0.02]),
  '09-coin': still(0, 1.6), '10-town': pans([0, -0.06, 2.1], [2.25, -0.06, 2.1], [3.3, 0.0, 1.9], [4.4, -0.03, 2.0], [9, -0.03, 2.0]),
  '11-walk': pans([0, 0.13, 2.25], [1.8, 0.1, 2.25], [2.5, 0.12, 2.4], [3.9, 0.12, 2.4], [4.7, 0.1, 2.45], [6.3, 0.05, 2.45], [7.1, 0.02, 2.4], [7.9, -0.06, 2.5], [9.0, -0.06, 2.5], [9.4, 0.0, 2.05], [10.05, 0.0, 2.05], [10.45, 0.1, 2.6], [11.6, 0.1, 2.6], [12.2, 0.0, 2.6], [14, 0.0, 2.6]),
  '12a-turn': still(0, 1.6), '12f-yard': still(0.04, 1.72), '12d-ward': still(0.03, 1.92), '12e-sea': still(0, 1.65), '12g-bakery': still(0.1, 1.95),
  /* The hand, and then what it paid for. */ '13-counter': from([1.05, 0.52, 1.75], [1.72, 0.02, 1.6]),
  '14b-hers': still(0.015, 1.78, 0.02), /* The photograph is there before she is. */ '15b-mother': from([0.0, -0.03, 2.3], [0.85, 0.36, 1.75]), '16-title': still(0, 2.1),
};
