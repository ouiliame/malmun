import { dist, type Pose } from '../../core';
import { ID, type Role } from '../contract';
import { LIN_ROLE } from './lin';
import type { Stage } from './story';

/** A class out of doors: a piece of open ground, a place on it for each, and nobody left behind. */
export const CLASS: Role[] = ['teacher', 'jiho', 'seoa', 'yuna', 'doyun'];
/** The rest of the class, if src/kid/kindergarten has enrolled them. */
const REST = ['haon', 'soyul', 'eunchan', 'dain', 'jaei', 'rina', 'minseo'] as unknown as Role[];
export const everyone = (s: Stage): Role[] => [...crew(s), ...REST.filter(r => ID[r])];
export const crew = (s: Stage): Role[] => (s.known('lin.began') ? [...CLASS, LIN_ROLE] : CLASS);
/** Metres on the playground: x across, z along, from its middle. */
export function field(s: Stage, x: number, z: number, yaw = 0): Pose { const a = s.sim.place(s.house.playground!).area, X = (a.x0 + a.x1) / 2 + x, Z = (a.z0 + a.z1) / 2 + z; return { x: X, z: Z, y: s.sim.plan.heightAt(X, Z), yaw }; }
export const to = (s: Stage, r: Role, x: number, z: number, act: string, run = false, yaw?: number) => { const c = field(s, 0, 0), p = field(s, x, z); s.hold(r, { at: { ...p, yaw: yaw ?? Math.atan2(c.x - p.x, c.z - p.z) }, act, run }, 84); };
export const off = (s: Stage, r: Role) => { const p = s.sim.people.get(ID[r]); return p ? dist(p.pose, field(s, 0, 0)) : 99; };
/** The whole class is out: nobody at home goes looking for a child who is with it. `off` when it is over. */
export const minded = (s: Stage, on = true): void => { const t = s.sim.service('outside').town; if (on && there(s, 60)) t.st.excused = s.today; else if (t.st.excused === s.today && s.known('kindergarten.skipped')?.day !== s.today) t.st.excused = -1; };
export const there = (s: Stage, m = 16) => !s.me.place && dist(s.me.pose, field(s, 0, 0)) < m;
