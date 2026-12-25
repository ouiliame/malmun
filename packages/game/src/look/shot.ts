import type { Vec3 } from '../core';

/** Where the camera stands while two people talk. Pure: the world is asked through `sight`, so it can be tested without a picture. */
export interface Talkers {
  /** Middle of the face you are talking to. */ face: Vec3; /** Your own head. */ me: Vec3;
  /** The way that face can look, as an angle: towards you, or as far round as somebody in a chair can turn. */ gaze: number;
  /** Heads of other people nearby. */ heads: Vec3[];
}
/** Metres you can see from one point towards another, up to `max`: walls, furniture, vehicles. */
export type Sight = (from: Vec3, dir: Vec3, max: number) => number;
export interface Shot { eye: Vec3; /** Angle round the face, and distance from it. */ round: number; far: number; score: number }

const ANGLES = [0.42, -0.42, 0.75, -0.75, 0.16, -0.16, 1.1, -1.1], REACH = [1.35, 1.1, 0.85, 0.62];
/** How near a point comes to the line between two others, and how far along it lies (0 to 1). */
export function beside(p: Vec3, a: Vec3, b: Vec3): { gap: number; along: number } {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = dx * dx + dy * dy + dz * dz || 1e-6, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / l)); return { gap: Math.hypot(a.x + dx * k - p.x, a.y + dy * k - p.y, a.z + dz * k - p.z), along: k };
}
/** Tries both shoulders, several distances and turns, and keeps the best place from which the face is really visible: near its front, nobody in the way, and with a street behind it sooner than a blank wall.
 *  `open` is a last, dearer look at what is drawn (a till, a plant, a lamp), asked only of the best few.
 *  `held` is the place in use, which is kept unless another is clearly better. */
export function choose(t: Talkers, sight: Sight, held?: Shot | null, open: (eye: Vec3) => boolean = () => true): Shot | null {
  const { face, me } = t, toMe = Math.atan2(me.x - face.x, me.z - face.z), found: Shot[] = [];
  const weigh = (round: number, far: number, bonus: number) => {
    const eye = { x: face.x + Math.sin(round) * far, y: face.y + 0.03 + far * 0.03, z: face.z + Math.cos(round) * far }, dir = { x: (eye.x - face.x) / far, y: (eye.y - face.y) / far, z: (eye.z - face.z) / far };
    // Both ways, because a shape can be entered from behind: from the face out to the lens, and from the lens back.
    if (sight(face, dir, far + 0.12) < far + 0.1 || sight(eye, { x: -dir.x, y: -dir.y, z: -dir.z }, far) < far - 0.14) return;
    const front = Math.cos(round - t.gaze), side = Math.abs(Math.atan2(Math.sin(round - toMe), Math.cos(round - toMe))), back = sight(face, { x: -dir.x, y: 0.02, z: -dir.z }, 14); let score = front * 2 + (far - 0.62) * 1.1 + Math.min(back, 14) / 14 - Math.max(0, side - 0.9) * 0.35 - (side < 0.2 ? 0.25 : 0) + bonus;
    for (const h of t.heads) { const b = beside(h, eye, face); if (b.gap < 0.3) score -= b.along > 0.9 ? 0.2 : 1.6; else if (Math.hypot(h.x - eye.x, h.z - eye.z) < 0.9) score -= 0.9; }
    found.push({ eye, round, far, score });
  };
  if (held) weigh(held.round, held.far, 0.45);
  for (const from of Math.cos(toMe - t.gaze) > 0.8 ? [toMe] : [toMe, t.gaze]) for (const a of ANGLES) for (const far of REACH) weigh(from + a, far, 0);
  found.sort((a, b) => b.score - a.score); for (let i = 0; i < Math.min(8, found.length); i++) if (open(found[i].eye)) return found[i]; return found[0] ?? null;
}
/** Lens for a face of steady size: a quarter of the height on a wide screen, a third of the width on a phone. Degrees, top to bottom. */
export const lens = (far: number, aspect: number): number => Math.min(64, (2 * Math.atan(0.16 / (2 * far * (aspect < 1 ? 0.3 * aspect : 0.235))) * 180) / Math.PI);
/** Distance to the first vehicle along a ray, each one a box. */
export function pastBoxes(boxes: readonly { x: number; y: number; z: number; yaw: number; w: number; h: number; l: number }[], from: Vec3, dir: Vec3, max: number): number {
  let near = max; for (const b of boxes) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), ox = from.x - b.x, oz = from.z - b.z, o = [ox * c - oz * s, from.y - b.y, ox * s + oz * c], d = [dir.x * c - dir.z * s, dir.y, dir.x * s + dir.z * c], lo = [-b.w / 2, 0, -b.l / 2], hi = [b.w / 2, b.h, b.l / 2]; let a = 0, z = near;
    for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) { a = 1; z = 0; break; } continue; } const p = (lo[i] - o[i]) / d[i], q = (hi[i] - o[i]) / d[i]; a = Math.max(a, Math.min(p, q)); z = Math.min(z, Math.max(p, q)); } if (a <= z) near = Math.min(near, a); }
  return near;
}
