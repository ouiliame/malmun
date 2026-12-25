import type { Vec3 } from '../core';
/** Where the walking camera would like to look. Anybody may ask; the engine follows as far as walls allow. */
export const lens: { /** Turn towards this and keep it in the picture. */ at: Vec3 | null; /** 0..1: a closer look, as a lens does it. */ near: number; /** Come round to this side: chosen by somebody who has looked where there is room. */ yaw: number | null; /** Swing round behind the child now. */ centre: boolean } = { at: null, near: 0, yaw: null, centre: false };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export interface Rig { yaw: number; pitch: number; idle: number; turning: number }
export const makeRig = (yaw: number, pitch: number): Rig => ({ yaw, pitch, idle: 9, turning: 0 });
/** One frame of the camera. `look` is what the hand asked for; when it has asked for nothing for a while the view comes round by itself. */
export function swing(r: Rig, o: { look: { x: number; y: number }; dt: number; /** 0..1 of walking pace. */ going: number; facing: number; me: Vec3; follow: boolean; inside: boolean; rest: number }): void {
  const hand = Math.abs(o.look.x) + Math.abs(o.look.y) > 1e-5; r.yaw -= o.look.x; r.pitch = Math.max(-0.45, Math.min(1.2, r.pitch + o.look.y)); r.idle = hand ? 0 : r.idle + o.dt; const behind = o.facing + Math.PI;
  if (lens.centre) { lens.centre = false; r.turning = 0.6; } if (hand) r.turning = 0;
  if (lens.at && !hand) { const dx = o.me.x - lens.at.x, dz = o.me.z - lens.at.z; if (Math.hypot(dx, dz) > 0.35) { const k = 1 - Math.exp(-o.dt * 5), d = wrap(Math.atan2(dx, dz) - r.yaw); if (Math.abs(d) > 0.3) r.yaw += (d - Math.sign(d) * 0.3) * k; } return; }
  if (lens.yaw !== null && !hand && r.idle > 0.8) { r.yaw += wrap(lens.yaw - r.yaw) * (1 - Math.exp(-o.dt * 4.5)); r.pitch += (o.rest - r.pitch) * (1 - Math.exp(-o.dt * 2)); return; }
  if (r.turning > 0) { r.turning -= o.dt; const k = 1 - Math.exp(-o.dt * 11); r.yaw += wrap(behind - r.yaw) * k; r.pitch += (o.rest - r.pitch) * k; return; }
  // Walking towards the camera is a way of looking at yourself, so it does not swing then.
  if (!o.follow || o.going < 0.15 || r.idle < 1.1) return; const d = wrap(behind - r.yaw), ease = Math.min(1, (r.idle - 1.1) / 0.8); if (Math.abs(d) < 2.5) r.yaw += Math.sin(d) * Math.min(1, o.going) * (o.inside ? 0.75 : 1.25) * ease * o.dt; r.pitch += (o.rest - r.pitch) * ease * 0.35 * o.dt;
}
/** Grown-ups stand in the way of a small person's camera. How far back it may go before the first of them, and which way round is shorter. */
export function crowd(me: Vec3, yaw: number, reach: number, others: Vec3[]): { free: number; side: number } { const dx = Math.sin(yaw), dz = Math.cos(yaw); let free = reach, side = 0; for (const o of others) { const x = o.x - me.x, z = o.z - me.z, along = x * dx + z * dz, off = x * dz - z * dx; if (along < 0.12 || along > reach + 0.3 || Math.abs(off) > 0.36) continue; const at = along - 0.36; if (at < free) { free = at; side = off > 0 ? -1 : 1; } } return { free, side }; }
/** Back against a wall there is no room for a camera, and a child who fills the picture sees nothing. Which way round is the nearest room; 0 when here is good or nowhere is better. */
export function roomier(yaw: number, had: number, far: (yaw: number) => number): number { if (had > 0.9) return 0; for (const enough of [1.25, 0.8]) for (const d of [0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.2, 2.6, 3]) { const l = far(yaw - d), r = far(yaw + d); if (Math.max(l, r) > Math.max(enough, had + 0.35)) return r >= l ? 1 : -1; } return 0; }
/** A push of the stick and a pull of the trigger make one speed between creeping and running. */
export function pace(m: { x: number; y: number; run: number; soft: number }, build: { walk: number; run: number }): { x: number; y: number; run: boolean } { const l = Math.hypot(m.x, m.y); if (l < 1e-4) return { x: 0, y: 0, run: false }; const v = Math.min(1, l) * (build.walk + (build.run - build.walk) * Math.min(1, m.run)) * (1 - 0.62 * m.soft), run = v > build.walk * 1.12, k = v / (run ? build.run : build.walk) / l; return { x: m.x * k, y: m.y * k, run }; }
/** What the feet are told beyond x and z: stand and turn this way. Set by a view, read by src/engine. */
export interface Facing { x: number; z: number; run: boolean; face?: number }
