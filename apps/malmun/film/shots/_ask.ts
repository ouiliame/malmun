import * as THREE from 'three/webgpu';
import { basis, cos, hands, P, shot, sin, Strokes, type Hand, type Lens, type Performer, type Setting, type Stage, type Stroke, type V3 } from '../rig';
import { WEARS } from './_film';
import { eyes, whole } from './_little';
/** One outstretched palm, three people, three ways to ask. The palm lies in the same place of the picture in all three, lit from the same side, so the cuts are on the hand and everybody round it is changed. */
export interface Ask { s: Stage; /** Metres in front of her feet, to her right (towards the lens), up. */ P: (ahead: number, right: number, up: number) => V3; me: Performer; other: Performer; mine: { L: Hand; R: Hand }; theirs: { L: Hand; R: Hand }; f: V3; r: V3; palm: V3; dir: (ahead: number, right: number, up: number) => V3 }
/** Middle of the palm and the lens, in those terms. 06d ends and 08 begins on it. */
/** Where a point stands in the picture of a lens (-1..1, and metres in front of it), and the other way round. */
export const seen = (l: Lens, p: V3): V3 => { const { eye, q } = basis(l), v = new THREE.Vector3(...p).sub(eye).applyQuaternion(q.invert()), h = 20.25 / 2 / (l.mm ?? 35); return [v.x / (-v.z * h * (16 / 9)), v.y / (-v.z * h), -v.z]; };
export const placed = (l: Lens, x: number, y: number, far: number): V3 => { const { eye, q } = basis(l), h = (20.25 / 2 / (l.mm ?? 35)) * far; return new THREE.Vector3(x * h * (16 / 9), y * h, -far).applyQuaternion(q).add(eye).toArray() as V3; };
export const PALM: V3 = [0.44, 0.3, 0.6], ASK = { eye: [0.84, 1.5, 0.84] as V3, aim: [0.37, 0, 0.8] as V3, mm: 36 };
/** The palm as every one of the three sees it. */ export const PALM_SEEN = seen({ eye: [-ASK.eye[1], ASK.eye[2], ASK.eye[0]], aim: [-ASK.aim[1], ASK.aim[2], ASK.aim[0]], mm: ASK.mm }, [-PALM[1], PALM[2], PALM[0]]);
export function ask(id: string, o: { text: string; seconds: number; setting: Setting; size?: number; /** Where the word stands in the picture. */ x?: number; y?: number; cast: (s: Stage) => { me: { x: number; y?: number; z: number; yaw: number }; other: Performer }; /** How far each of them is turned to the lens. */ cheat?: [number, number]; /** What each letter does; it moves as one piece. */ word: (p: Stroke, t: number, n: number) => Parameters<ReturnType<typeof whole>>[1] | null; blinks?: [number[], number[]]; play: (a: Ask) => void; f?: number }) {
  return shot({ id, idea: 'who you ask decides how you ask', seconds: o.seconds, setting: { before: 1, ...o.setting }, play(s) {
    const q = o.cast(s), { me } = s, { other } = q, yaw = q.me.yaw, f: V3 = [sin(yaw), 0, cos(yaw)], r: V3 = [-f[2], 0, f[0]], y = q.me.y ?? s.ground(q.me.x, q.me.z, 60), at = (a: number, b: number, h: number): V3 => [q.me.x + f[0] * a + r[0] * b, y + h, q.me.z + f[2] * a + r[2] * b], dir = (a: number, b: number, u: number): V3 => [f[0] * a + r[0] * b, u, f[2] * a + r[2] * b], [c0, c1] = o.cheat ?? [0.55, 0.3];
    me.put({ ...q.me, yaw: yaw - c0 }).wears(WEARS.five).hair('bob').look(other); other.look(me); other.h.yaw += 0; void c1;
    // Faces a little to the lens while the eyes stay on the other: as on a stage.
    me.bend(p => { p[P.head + 1] -= 0.3; }); const mine = hands(s, me), theirs = hands(s, other), palm = at(...PALM), point = dir(0.95, 0.3, 0.06), up = dir(0.05, 0.42, 0.9);
    mine.R.face = () => ({ fingers: point, palm: up }); mine.R.curl = i => (i ? 0.1 : 0.05);
    s.lamp(at(0.95, 0.95, 1.05), 0xffe0c0, 2.8, 2.2); eyes(s, me, o.blinks?.[0]); eyes(s, other, o.blinks?.[1]); const a: Ask = { s, P: at, me, other, mine, theirs, f, r, palm, dir }; me.reach('R', () => mine.R.wrist(palm, point), -0.9, 0.3, 99, 0.1); o.play(a);
    me.say(o.text, '', 0.06, { label: false, quiet: true }); const lens = { eye: at(...ASK.eye), aim: at(...ASK.aim), mm: ASK.mm }, n = [...o.text].length; const W = new Strokes(s, o.text, { size: o.size ?? 0.2, deep: 0.13 }).readFrom(lens, { x: o.x ?? 0.02, y: o.y ?? 0.62, far: 1.7 }); const as = whole(W); W.move((p, t) => { const q = o.word(p, t, n); return q ? as(p, q) : { hide: true }; });
    s.camera(() => ({ ...lens, f: o.f ?? 1.8, focus: 1.4, hand: 0.1 }));
  } });
}
