import { dist, turn, toWorld, type PlaceId, type Pose, type Rng, type Sim, type Vec3 } from '../../core';
import type { PetId } from '../contract';
import type { Act, Beast, Goal, Kind, Prop } from './types';

/** How the small ones get about: round furniture indoors, over open ground outside, never through a wall. */
export function makeFeet(sim: Sim) {
  const lines = new Map<string, { to: Vec3; at: number; pts: Vec3[] }>(), stuck = new Map<string, number>();
  const inside = (p: Vec3): PlaceId | null => sim.service('interiors').at(p);
  const act = (b: Beast, a: Act) => { if (b.act !== a) { b.act = a; b.since = sim.tick; } };
  const face = (b: Beast, at: { x: number; z: number }, k = 0.2) => { b.pose.yaw += turn(b.pose.yaw, Math.atan2(at.x - b.pose.x, at.z - b.pose.z)) * k; };
  /** One step towards a point. True once there. */
  function to(b: Beast, at: Vec3, speed: number, reach = 0.3, moving: Act = speed > 2.2 ? 'run' : 'walk'): boolean {
    const d = dist(b.pose, at); if (d <= reach) { b.speed = 0; stuck.delete(b.id); return true; } if (b.up) { b.up = false; b.pose.y = sim.service('ground').under(b.pose.x, b.pose.z, b.pose.y); }
    let aim: Vec3 = at, sure = b.kind === 'rabbit'; const pl = inside(b.pose);
    if (d > 0.7 && pl && pl === inside(at)) { let l = lines.get(b.id); if (!l || dist(l.to, at) > 0.6 || sim.tick - l.at > 60) { l = { to: { ...at }, at: sim.tick, pts: sim.service('interiors').path?.(pl, b.pose, at) ?? [] }; lines.set(b.id, l); } while (l.pts.length && dist(l.pts[0], b.pose) < 0.28) l.pts.shift(); aim = l.pts[0] ?? at; sure ||= l.pts.length > 0; }
    const g = dist(b.pose, aim) || 1, step = Math.min(speed / 20, g), ux = ((aim.x - b.pose.x) / g) * step, uz = ((aim.z - b.pose.z) / g) * step, n = sure ? { x: b.pose.x + ux, y: b.pose.y, z: b.pose.z + uz } : sim.service('ground').walk(b.pose, ux, uz, 0.13, 0.35), went = dist(n, b.pose);
    face(b, aim, 0.3); b.pose.x = n.x; b.pose.y = n.y; b.pose.z = n.z; b.place = inside(b.pose); b.speed = went * 20; act(b, moving);
    stuck.set(b.id, went < step * 0.25 ? (stuck.get(b.id) ?? 0) + 1 : 0); return false;
  }
  const put = (b: Beast, at: Vec3 & { yaw?: number }, up = false) => { b.pose = { x: at.x, y: at.y, z: at.z, yaw: at.yaw ?? b.pose.yaw }; b.place = inside(b.pose); b.up = up; b.speed = 0; lines.delete(b.id); stuck.delete(b.id); };
  /** Somewhere within r that can be walked to from here. */
  const about = (from: Vec3, r: number, R: Rng, min = 0.6): Pose => { for (let i = 0; i < 12; i++) { const a = R.range(0, 6.283), d = R.range(min, r), n = sim.service('ground').walk(from, Math.sin(a) * d, Math.cos(a) * d, 0.16, 0.35); if (dist(n, from) > min * 0.8 && inside(n) === inside(from)) return { ...n, yaw: a }; } return { ...from, yaw: 0 }; };
  return { to, act, face, put, about, inside, stuck: (b: Beast) => stuck.get(b.id) ?? 0 };
}
export type Feet = ReturnType<typeof makeFeet>;

export const newBeast = (id: PetId, kind: Kind, text: string, en: string, at: Pose, look: number, fond: number, goal: Goal = { k: 'idle', until: 0 }): Beast => ({ id, kind, name: { text, en }, pose: { ...at }, place: null, act: 'stand', since: 0, fond, look, goal, home: { ...at }, gaze: null, joy: 0.3, fear: 0, ill: 0, fed: 0.4, mouth: null, speed: 0, up: false });

/** Free floor beside a wall of a room, as far from the furniture as the room allows. */
export function corner(sim: Sim, place: PlaceId, room: string | null, taken: Vec3[] = [], gap = 0.42): Pose {
  const i = sim.service('interiors').of(place)!, b = sim.plan.buildings.get(sim.place(place).building!)!, r = i.rooms.find(x => x.kind === room) ?? i.rooms[0], door = i.entry ?? { x: 0, z: i.box?.z1 ?? 0 }; let best = { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }, score = -9;
  for (let x = r.x0 + gap; x <= r.x1 - gap; x += 0.2) for (let z = r.z0 + gap; z <= r.z1 - gap; z += 0.2) {
    const wall = Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z); if (wall > gap + 0.25) continue; const w = toWorld(b, x, z);
    const f = Math.min(1.1, ...i.furniture.filter(q => q.solid).map(q => { const dx = Math.abs(x - q.x) - (Math.abs(Math.cos(q.yaw)) * q.w + Math.abs(Math.sin(q.yaw)) * q.d) / 2, dz = Math.abs(z - q.z) - (Math.abs(Math.cos(q.yaw)) * q.d + Math.abs(Math.sin(q.yaw)) * q.w) / 2; return Math.max(dx, dz); }), ...taken.map(t => dist(t, w) - 0.45));
    const s = Math.min(f, 0.75) + Math.min(1.5, Math.hypot(x - door.x, z - door.z) * 0.2) * 0.3 - (taken.length ? Math.min(...taken.map(t => dist(t, w))) * 0.12 : 0); if (f > 0.12 && s > score) { score = s; best = { x, z }; }
  }
  const w = toWorld(b, best.x, best.z); return { ...w, y: i.floorY, yaw: b.yaw + Math.atan2((r.x0 + r.x1) / 2 - best.x, (r.z0 + r.z1) / 2 - best.z) };
}
export const prop = (id: string, kind: Prop['kind'], at: Pose, full = 1): Prop => ({ id, kind, at, full });
