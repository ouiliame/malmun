import { clamp } from '../../core';

/** Where the child's lens goes. Pure numbers, so it can be tested without a picture.
 *  It hangs at the height of a five-year-old's eyes, a little to one side, and tilts up at grown-ups instead of looking down on everybody. */
export interface V { x: number; y: number; z: number }
/** How far one can see from a point in a direction, up to `max`. Whatever is in the way counts: walls, cupboards, the outside of the house. */
export type Free = (from: V, dir: V, max: number) => number;
export interface Want {
  /** The child's feet. */ at: V; /** Height of the child's eyes above them. */ eye: number;
  /** Way from the child to the lens. */ yaw: number; /** What the stick asks for: up is positive. */ pitch: number;
  /** Metres behind when nothing is in the way. */ back: number; /** Metres to the side; below zero is the other side. */ side: number;
  /** A head to keep in the picture: whoever is speaking or being spoken to. */ face?: V | null; /** 0..1 how much that face matters. */ care?: number;
  /** Vertical field of view, degrees. */ fov: number;
}
export interface Put { eye: V; aim: V; reach: number; /** Metres from the lens to the child's head. */ near: number }
/** Kept between the lens and anything solid. */
export const SKIN = 0.2;

export function place(w: Want, free: Free, had: number | null, dt: number): Put {
  const head = { x: w.at.x, y: w.at.y + w.eye, z: w.at.z }, sy = Math.sin(w.yaw), cy = Math.cos(w.yaw);
  // At rest the lens is level with the eyes; pushing the stick still goes over the head or down to the ground.
  const p = clamp(w.pitch, -0.42, 1.15), cp = Math.cos(p), dir = { x: sy * cp, y: Math.sin(p), z: cy * cp };
  // First out to the side, as far as there is room, then back from there.
  const way = w.side < 0 ? -1 : 1, off = Math.abs(w.side), out = { x: cy * way, y: 0, z: -sy * way }, side = Math.max(0, Math.min(off, free(head, out, off + SKIN) - SKIN)), from = { x: head.x + out.x * side, y: head.y, z: head.z + out.z * side };
  // Five looks instead of one, so that a corner or a door frame never slides across the picture.
  let open = free(from, dir, w.back + SKIN); for (const [a, b] of [[0.13, 0], [-0.13, 0], [0, 0.12], [0, -0.1]]) { const q = { x: from.x + out.x * a, y: from.y + b, z: from.z + out.z * a }; open = Math.min(open, free(q, dir, w.back + SKIN)); }
  // In a corner there is no room for a head in front of the lens: then you look out of the child's own eyes.
  const room = open - SKIN, eyes = room < (had !== null && had < 0.3 ? 1.02 : 0.82), goal = eyes ? Math.min(0.1, open * 0.5) : room, reach = had === null || goal < had ? goal : had + (goal - had) * (1 - Math.exp(-dt * 3.2));
  const eye = { x: from.x + dir.x * reach, y: Math.max(w.at.y + 0.16, from.y + dir.y * reach), z: from.z + dir.z * reach };
  // Look past the child, a little upwards, because the world is up there. A face near by lifts the look until it is inside the picture.
  let up = -p * 0.82 + 0.1; if (w.face && w.care) { const dx = w.face.x - eye.x, dz = w.face.z - eye.z, flat = Math.max(0.3, Math.hypot(dx, dz)), rise = Math.atan2(w.face.y - eye.y, flat), half = (w.fov * Math.PI) / 360, need = rise - half * 0.52; up += Math.max(0, need - up) * w.care; }
  up = clamp(up, -1.2, 0.72); const aim = { x: eye.x - sy * Math.cos(up), y: eye.y + Math.sin(up), z: eye.z - cy * Math.cos(up) };
  return { eye, aim, reach, near: Math.hypot(eye.x - head.x, eye.y - head.y, eye.z - head.z) };
}

/** How bright the picture is made for each hour: a child's morning is never gloomy, even before the sun is over the roofs, and the night stays night. `sun` 0..1 is how much of it reaches the street. */
export const exposure = (dark: number, inside: number, lamp: number, sun = 1): number => { const out = 1.3 + (1 - sun) * (1 - dark) * 0.28 - dark * 0.04, room = 1.12 + lamp * 0.05 + dark * 0.2; return out + (room - out) * inside; };
