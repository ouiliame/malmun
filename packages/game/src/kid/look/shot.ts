import type { Free, V } from './lens';

/** Where a photographer would stand. While the child sits at table, is in the bath or is spoken to, the lens leaves its place behind the child
 *  and finds one from which the faces can be seen, the child's own among them. Pure numbers, so it can be tested without a picture. */
export interface Head { at: V; /** The way the face looks. */ yaw: number; /** How much this one matters; about 1. */ weight: number }
export interface Shot { eye: V; aim: V; /** How many of the faces asked for can be seen from here. */ seen: number; score: number }
export interface Room {
  free: Free; /** Everybody else's heads: they must not stand in front. */ others: V[]; floor: number;
  /** Vertical, in degrees. */ fov: number; aspect: number; /** The way from the child to the lens now; near it is better. */ yaw: number;
  /** Metres from the middle of the group. */ near: number; far: number;
  /** A last look at what is really drawn, asked only of the few best places. */ sure?: (eye: V, head: V) => boolean;
  /** Everybody stands: a bed end or a shelf that hides them from the chest down is a poor picture too. */ whole?: boolean;
}
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const TURNS = 24, UP = [0.06, 0.22, 0.4, 0.62], gap = (a: V, b: V) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** Whether a body stands on the line between a lens and a head, or in the lens itself. */
export function inWay(eye: V, to: V, body: V, wide = 0.23, over = 0.16): boolean { const dx = to.x - eye.x, dz = to.z - eye.z, l = dx * dx + dz * dz, x = body.x - eye.x, z = body.z - eye.z; if (Math.hypot(x, z) < 0.5) return true; if (l < 0.01) return false; const k = (x * dx + z * dz) / l; if (k <= 0 || k > 0.93 || Math.hypot(x - dx * k, z - dz * k) > wide) return false; /* One may look over the head of somebody small. */ return eye.y + (to.y - eye.y) * k < body.y + over; }
/** Nothing solid between two points. */
export function open(free: Free, eye: V, to: V, short = 0.28): boolean { const d = gap(eye, to); return d < short + 0.05 || free(eye, { x: (to.x - eye.x) / d, y: (to.y - eye.y) / d, z: (to.z - eye.z) / d }, d - short) >= d - short - 0.13; }

/** Points the lens so that all of them are in the picture, a little above the middle: the foot of it belongs to the buttons. How far they spill over the edge comes back as `over`. */
export function frame(eye: V, heads: Head[], fov: number, aspect: number): { aim: V; over: number; tight: number; top: number } {
  const half = (fov * Math.PI) / 360, wide = Math.atan(Math.tan(half) * aspect), yaws = heads.map(h => Math.atan2(h.at.x - eye.x, h.at.z - eye.z)), y0 = yaws[0]; let l = 0, r = 0, hi = -9, lo = 9;
  heads.forEach((h, i) => { const d = Math.max(0.35, Math.hypot(h.at.x - eye.x, h.at.z - eye.z)), pad = 0.17 / d, a = wrap(yaws[i] - y0); l = Math.min(l, a - pad); r = Math.max(r, a + pad); hi = Math.max(hi, Math.atan2(h.at.y + 0.17 - eye.y, d)); lo = Math.min(lo, Math.atan2(h.at.y - 0.34 - eye.y, d)); });
  const yaw = y0 + (l + r) / 2, pitch = (hi + lo) / 2 - half * 0.13, ex = (r - l) / 2 / (wide * 0.8), ey = (hi - lo) / 2 / (half * 0.62), c = Math.cos(pitch);
  return { aim: { x: eye.x + Math.sin(yaw) * c, y: eye.y + Math.sin(pitch), z: eye.z + Math.cos(yaw) * c }, over: Math.max(0, ex - 1) + Math.max(0, ey - 1), tight: Math.min(1, Math.max(ex, ey)), top: pitch + half };
}
/** How good a place is, apart from what stands in the way: faces turned to the lens, near enough to be read, no picture of the ceiling, no long turn. */
function worth(eye: V, heads: Head[], o: Room): { shot: Shot; f: ReturnType<typeof frame> } {
  const f = frame(eye, heads, o.fov, o.aspect), me = heads[0].at; let s = f.tight * 1.8 - f.over * 5 - Math.max(0, f.top - 0.5) * 1.3 - Math.max(0, eye.y - o.floor - 1.05) * 0.9;
  for (const h of heads) { const d = gap(eye, h.at), to = Math.cos(wrap(Math.atan2(eye.x - h.at.x, eye.z - h.at.z) - h.yaw)); if (h === heads[0] && h.weight >= 2) s -= Math.max(0, 0.35 - to) * 2.4; /* Whoever sits still wants to see their own face. */ s += h.weight * (Math.max(h === heads[0] ? -0.6 : -0.9, Math.min(0.45, to)) * 1.5 + Math.min(1, 1.75 / d) * 1.1) - Math.max(0, 0.75 - d) * 5 - Math.max(0, Math.atan2(eye.y - h.at.y, Math.max(0.1, Math.hypot(eye.x - h.at.x, eye.z - h.at.z))) - 0.3) * h.weight * 1.6; }
  return { shot: { eye, aim: f.aim, seen: 0, score: s - Math.abs(wrap(Math.atan2(eye.x - me.x, eye.z - me.z) - o.yaw)) * 0.16 }, f };
}
/** Takes away from a place whatever is hidden from it. */
function hidden(s: Shot, heads: Head[], o: Room, f = true): Shot { let seen = 0, score = s.score; for (const h of heads) { const mine = h === heads[0], ok = (!f || open(o.free, s.eye, h.at)) && !o.others.some(b => gap(b, h.at) > 0.12 && inWay(s.eye, h.at, b, mine ? 0.36 : 0.23, mine ? 0.36 : 0.16)); if (ok) seen++; else score -= h.weight * 2.6; } return { ...s, seen, score }; }

/** The best place to see these people from; the first of them is the child. Null when there is none from which the child can be seen. */
export function compose(heads: Head[], o: Room): Shot | null {
  const w = heads.reduce((n, h) => n + h.weight, 0), mid = heads.reduce((q, h) => ({ x: q.x + (h.at.x * h.weight) / w, y: q.y + (h.at.y * h.weight) / w, z: q.z + (h.at.z * h.weight) / w }), { x: 0, y: 0, z: 0 }), all: Shot[] = [];
  for (let i = 0; i < TURNS; i++) for (const up of UP) {
    const a = o.yaw + (i / TURNS) * Math.PI * 2, dir = { x: Math.sin(a) * Math.cos(up), y: Math.sin(up), z: Math.cos(a) * Math.cos(up) }, room = o.free(mid, dir, o.far + 0.22) - 0.22; if (room < Math.min(o.near, 0.9)) continue;
    for (const k of [1, 0.75, 0.5]) { const r = Math.max(Math.min(o.near, room), Math.min(room, o.far) * k), eye = { x: mid.x + dir.x * r, y: mid.y + dir.y * r, z: mid.z + dir.z * r }; if (eye.y < o.floor + 0.35 || eye.y > o.floor + 2.15) continue; all.push(worth(eye, heads, o).shot); if (r >= Math.min(room, o.far) || r <= o.near) if (k < 1) break; }
  }
  all.sort((a, b) => b.score - a.score); let best: Shot | null = null, asked = 0;
  for (const s of all.slice(0, 90)) { if (best && s.score <= best.score) break; const q = hidden(s, heads, o); if (best && q.score <= best.score) continue; if (!hidden({ ...s, score: 0 }, heads.slice(0, 1), o).seen) continue; if (o.sure) { if (asked++ > 10) break; if (!o.sure(q.eye, heads[0].at)) continue; for (const h of heads.slice(1)) if (!o.sure(q.eye, h.at)) { q.score -= h.weight * 2.6; q.seen--; } if (o.whole) for (const h of heads.slice(0, 2)) if (!o.sure(q.eye, { x: h.at.x, y: h.at.y - 0.42, z: h.at.z })) q.score -= 1.3; if (best && q.score <= best.score) continue; } best = q; }
  return best;
}
/** Whether a picture taken a while ago still shows them all. */
export function holds(s: Shot, heads: Head[], o: Room): boolean {
  const half = (o.fov * Math.PI) / 360, wide = Math.atan(Math.tan(half) * o.aspect), yaw = Math.atan2(s.aim.x - s.eye.x, s.aim.z - s.eye.z), pitch = Math.asin(Math.max(-1, Math.min(1, s.aim.y - s.eye.y)));
  return heads.every(h => { const d = Math.hypot(h.at.x - s.eye.x, h.at.z - s.eye.z), dy = Math.atan2(h.at.y - s.eye.y, d) - pitch; return d > 0.5 && d < o.far + 0.9 && Math.abs(wrap(Math.atan2(h.at.x - s.eye.x, h.at.z - s.eye.z) - yaw)) < wide * 0.88 && dy < half * 0.9 && dy > -half * 0.7; }) && hidden({ ...s, score: 0 }, heads, o).seen >= Math.min(s.seen, heads.length);
}
