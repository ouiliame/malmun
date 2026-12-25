import { dist, PLAYER, toWorld, turn, type Building, type GameTime, type Json, type LocalText, type Person, type PersonId, type Place, type PlaceId, type Pose, type Registry, type Rng, type Sim, type Vec3, YEAR } from '../../core';
import { call, soft } from '../cast';
import { roleOf, type Answer, type Ear, type Heard, type Idea, type Line, type Thing } from '../contract';
import type { Led } from './lead';
import type { Plant } from './plant';
import { noWalk, type Walk } from './walks';

type Kin = 'mother' | 'father' | 'grandmother';
/** One question somebody has asked the child. The answers wait in the speaking ring until the moment has passed. */
interface Open { ear: Ear; until: number; ideas: Idea[]; hear(h: Heard): Answer | null; /** Nothing was said in time. */ quiet?: () => void }
/** A chalk line of arrows, from where somebody pointed to where the child wanted to go. */
export interface Way { points: Vec3[]; to: string; until: GameTime }
/** Everything the street keeps from one moment to the next. Plain JSON. */
export interface Kept {
  way: Way | null;
  /** How the looking is getting on: how near, since when, where they stood. */ chase: { stood: { x: number; z: number; at: number }; best: number; since: number; apart: number; began: number; open: boolean };
  /** Being looked for. */ seek: { how: 'no' | 'missed' | 'looking' | 'together'; who: Kin | null; worry: number; next: number; calls: number; asked: boolean; from: string; stay: number; /** How often they have asked you to come along. */ asks: number; /** The day somebody last looked in on you in the afternoon. */ looked: number };
  /** On the way to the kindergarten or home with somebody. */ walk: Walk;
  /** Days on which nobody expects the child at the kindergarten. */ excused: number;
  /** The errand for the grandfather next door. */ errand: { state: 'none' | 'asked' | 'go' | 'done'; what: string; day: number };
  /** Won owed at the shop. */ tab: number;
  /** When each stranger last spoke first. */ spoke: number; met: Record<string, number>;
  tastes: Record<string, number>; taken: string[]; day: number; visit: { step: number; at: number; day: number; /** What was said to hurt. */ part?: string };
  /** Who has the child by the hand, and where they are going. */ led: Led | null; /** The pot by the neighbour's door. */ plant: Plant | null; /** Somewhere a grown-up has promised to go. */ promise: { what: string; day: number } | null;
}
export const fresh = (): Kept => ({ way: null, chase: { stood: { x: 0, z: 0, at: 0 }, best: 999, since: 0, apart: 0, began: 0, open: false }, seek: { how: 'no', who: null, worry: 0, next: 0, calls: 0, asked: false, from: '', stay: 0, asks: 0, looked: -1 }, walk: noWalk(), excused: -1, errand: { state: 'none', what: 'town.tofu', day: -1 }, tab: 0, spoke: 0, met: {}, tastes: {}, taken: [], day: 0, visit: { step: 0, at: 0, day: -1 }, led: null, plant: null, promise: null });

export const L = (text: string, en: string, more: Partial<Line> = {}): Line => ({ text, en, to: PLAYER, ...more });
export const say = (...lines: Line[]): Answer => ({ say: lines });
/** Called `after` and not `then`: a module with an export named then is taken for a promise, and importing it never ends. */
export const after = (fn: () => void, ...lines: Line[]): Answer => ({ say: lines, then: fn });
export const idea = (text: string, en: string, kind: Idea['kind'], weight = 0.96, more: Partial<Idea> = {}): Idea => ({ text, en, kind, weight, ...more });

/** What every part of the street shares: who is about, asking and being answered, and the child's own purse. */
export class Town {
  st = fresh(); rng: Rng; readonly sim: Sim; private open: Open[] = []; private stuck = 0;
  constructor(readonly reg: Registry) { this.sim = reg.sim; this.rng = this.sim.rng.fork('kid.town'); }
  get air() { return this.sim.service('hearing'); } get days() { return this.sim.service('days'); } get house() { return this.sim.service('house'); } get me() { return this.sim.player; }
  /** "하루야" */ get called() { return call(this.me.name.given); } /** "하루", "지훈이": the name inside any Korean sentence. */ get name() { return soft(this.me.name.given); } /** The bare name, for the English line. */ get en() { return this.me.name.given; }
  hour(): number { return ((this.sim.now % 86400) + 86400) % 86400 / 3600; } weekday(): number { return Math.floor(this.sim.now / 86400) % 7; }
  years(p: Person): number { return (this.sim.now - p.born) / YEAR; }
  gap(p: Vec3 | Ear): number { const q = typeof p === 'string' ? this.sim.people.get(p as PersonId)?.pose : p; return q ? Math.hypot(q.x - this.me.pose.x, (q.y - this.me.pose.y) * 2, q.z - this.me.pose.z) : 99; }
  /** Said by this one, now. Nothing if they are already speaking. */
  speak(who: Ear, ...lines: Line[]): void { this.air.answer(this.air.log()[0], who, { say: lines }); }
  /** Speaks, and then waits a while for what the child will say to it. Real seconds. */
  ask(who: Ear, lines: Line[], ideas: Idea[], hear: (h: Heard) => Answer | null, quiet?: () => void, seconds = 22): void { if (lines.length) this.speak(who, ...lines); this.await(who, ideas, hear, quiet, seconds); }
  /** Waits for an answer from this moment on, also one that comes before the question is quite finished. Spread into an Answer: { say, ...t.await(…) }. */
  await(who: Ear, ideas: Idea[], hear: Open['hear'], quiet?: () => void, seconds = 28): object { this.open = this.open.filter(o => o.ear !== who); this.open.push({ ear: who, until: this.sim.tick + seconds * 20, ideas, hear, ...(quiet ? { quiet } : {}) }); return {}; }
  /** Somebody close by is waiting for an answer. */ get waiting(): boolean { return this.open.some(o => o.ideas.length > 0 && this.gap(o.ear) < 8); }
  asked(who: Ear): boolean { return this.open.some(o => o.ear === who); } forget(who?: Ear): void { this.open = who ? this.open.filter(o => o.ear !== who) : []; }
  begin(): void {
    this.air.listen({ id: 'town.asked', ears: 'anyone', rank: 70, hear: h => { if (h.said.by !== PLAYER) return null; const o = this.open.find(x => x.ear === h.ear); if (!o || h.gap > 9 || h.clear < 0.4) return null; const a = o.hear(h); if (a) this.open = this.open.filter(x => x !== o); return a; } });
    this.air.suggest('town.asked', () => this.open.filter(o => this.gap(o.ear) < 8).flatMap(o => o.ideas));
  }
  /** Passers-by who have stopped to talk: their own errands wait until it is over. */ private kept = new Map<PersonId, number>();
  /** While the child is choosing words nobody loses patience. */
  step(): void { for (const o of this.open) if (o.ear.startsWith('p:') && (!this.sim.cast.has(o.ear as PersonId) || this.kept.has(o.ear as PersonId))) { this.sim.cast.add(o.ear as PersonId); this.kept.set(o.ear as PersonId, this.sim.tick + 80); } for (const [id, at] of this.kept) if (this.sim.tick > at) { this.kept.delete(id); if (this.lent !== id) this.sim.cast.delete(id); }
    if (this.sim.rate < 5) for (const o of this.open) o.until += 5; for (const o of [...this.open]) if (this.sim.tick > o.until || this.gap(o.ear) > 14) { this.open = this.open.filter(x => x !== o); o.quiet?.(); } }
  /** bus.ts: words on the buttons, and whether this is a stop. */ buses: { board: Thing['as']; bell: Thing['as']; off: Thing['as']; stop: () => boolean } | null = null;
  /** Gets on the bus the child is riding (rides.ts). */ aboard: ((who: PersonId) => void) | null = null;
  /** Something has grown overnight and nobody has been told yet. */ news: (() => boolean) | null = null;
  /** The grandfather's flower seeds, if today is the day for them (plant.ts). */ seeds: (() => Answer | null) | null = null;
  /** The flowerpot, for the drawing. */ potted: { at: Pose; size: () => number; wet: () => boolean } | null = null;
  // ---------- by the hand ----------
  /** What happens when somebody has brought the child somewhere, by the name of whoever asked for it. */ readonly brought = new Map<string, () => void>(); private lent: PersonId | null = null;
  /** Takes the child by the hand and sets off. The stick is always stronger; let go of it, and after a while they go on. */
  take(who: PersonId, to: PlaceId | Vec3, id: string): void { this.letGo(); if (!this.sim.cast.has(who)) { this.sim.cast.add(who); this.lent = who; } const r = roleOf(who); if (r) this.days.hold(r, 'town.lead', { act: 'stand' }, 82); this.sim.service('move').stop(who); this.sim.service('move').stop(PLAYER); this.st.led = { who, to: typeof to === 'string' ? to : { x: to.x, y: to.y, z: to.z }, id, push: 0, tugs: 0, wait: this.sim.tick + 4, off: false, say: false }; }
  letGo(): void { const l = this.st.led; if (!l) return; this.st.led = null; const r = roleOf(l.who); if (r) this.days.hold(r, 'town.lead', null); if (this.lent) { this.sim.cast.delete(this.lent); this.lent = null; } }
  /** Nobody pushes the stick, walks, rides, or is choosing words. */
  get idle(): boolean { const i = this.sim.intent; return Math.hypot(i.x, i.z) < 0.1 && this.sim.rate >= 5 && !this.sim.service('move').isMoving(PLAYER) && !this.sim.service('move').vehicleOf(PLAYER) && !this.sim.service('self').riding?.() && !this.sim.service('touch').mode() && !/^(sleep|sit|eat|hide|floorplay|draw|squat|lie|kid_)/.test(this.me.doing.act) && !this.sim.service('touch').hidden(); }
  /** Won in the child's fist. */
  coins(won: number): void { this.me.money = Math.max(0, this.me.money + won); }
  has(type: string) { return this.sim.carried(PLAYER).find(i => i.type === type); }
  hand(from: PersonId | null, type: string): void { if (!this.sim.itemTypes.has(type)) return; if (from) this.sim.act(from, { do: 'gesture', what: 'give', to: PLAYER }); const held = this.sim.carried(PLAYER).find(i => i.at.in === 'person' && i.at.hold); if (held) held.at = { in: 'person', id: PLAYER }; this.sim.make(type, 1, PLAYER, { in: 'person', id: PLAYER, hold: true }); }
  /** The family, the teacher, or whoever has come for the child. */
  minded(r = 9): boolean { return (['p:kid.mother', 'p:kid.father', 'p:kid.grandmother', 'p:kid.teacher'] as PersonId[]).some(id => this.sim.people.get(id)?.doing.act !== 'gone' && this.gap(id) < r); }
  around(r: number): Person[] { const p = this.me.pose; return [...this.sim.people.values()].filter(q => q.id !== PLAYER && q.died === undefined && q.doing.act !== 'gone' && q.doing.act !== 'sleep' && !q.doing.vehicle && Math.abs(q.pose.x - p.x) < r && this.gap(q.pose) < r && this.with(q)); }
  /** Under the same roof, or both under the sky. A playground is a place too, and has none. */
  with(p: Person): boolean { const roof = (id: PlaceId | null) => (id && this.sim.place(id).building ? id : null); return roof(p.place) === roof(this.me.place); }
  /** Nothing solid between them and the child. */ sees(p: Person): boolean { const m = this.me.pose, q = p.pose, d = Math.hypot(m.x - q.x, m.z - q.z); return d < 1.2 || this.sim.service('ground').ray({ x: q.x, y: q.y + 0.9, z: q.z }, { x: (m.x - q.x) / d, y: (m.y - q.y) / d, z: (m.z - q.z) / d }, d) > d - 0.9; }
  get outdoors(): boolean { return !this.me.place || !this.sim.place(this.me.place).building; }
  door(id: PlaceId): Pose { const p = this.sim.place(id), b = p.building && this.sim.plan.buildings.get(p.building), d = this.sim.plan.doors.get(p.doors.find(x => this.sim.plan.doors.get(x)?.a === null) ?? (b ? b.doors[0] : p.doors[0])); return d ? d.at : { x: (p.area.x0 + p.area.x1) / 2, z: (p.area.z0 + p.area.z1) / 2, y: this.sim.plan.heightAt((p.area.x0 + p.area.x1) / 2, (p.area.z0 + p.area.z1) / 2), yaw: 0 }; }
  /** A point beside a door: metres out into the street, metres to the side. */
  before(d: Pose, out: number, side: number, turn = 0): Pose { const x = d.x + Math.sin(d.yaw) * out + Math.cos(d.yaw) * side, z = d.z + Math.cos(d.yaw) * out - Math.sin(d.yaw) * side; return { x, z, y: this.sim.plan.heightAt(x, z), yaw: d.yaw + turn }; }
  of(b: Building, x: number, z: number, y = 0): Vec3 { return { ...toWorld(b, x, z), y: b.baseY + y }; }
  nearest(kind: Place['kind'], from: Vec3 = this.me.pose): Place | null { let best: Place | null = null, d = 1e9; for (const p of this.sim.plan.places.values()) if (p.kind === kind && (!p.building || p.floor === 0)) { const g = dist(this.door(p.id), from); if (g < d) { d = g; best = p; } } return best; }
  face(p: Person): void { p.pose.yaw = Math.atan2(this.me.pose.x - p.pose.x, this.me.pose.z - p.pose.z); }
  /** Whoever is walking past stops for a child. */
  halt(p: Person): void { const m = this.sim.service('move'); if (m.isMoving(p.id) && !this.sim.cast.has(p.id)) m.stop(p.id); this.face(p); }
  /** Straight over to a point, round whatever stands in between, over open ground where the streets' own routes do not reach. True once there. */
  stride(p: Person, to: Vec3, stop: number, speed: number, dt: number): boolean {
    const dx = to.x - p.pose.x, dz = to.z - p.pose.z, d = Math.hypot(dx, dz), mv = this.sim.service('move'); if (mv.isMoving(p.id)) mv.stop(p.id); const act = (a: string) => { if (p.doing.act !== a) p.doing = { act: a, since: this.sim.now }; };
    if (d <= stop) { if (/^(walk|run)$/.test(p.doing.act)) act('stand'); return true; } const v = Math.min(speed * dt, d - stop + 0.01), g = this.sim.service('ground'); let n = g.walk(p.pose, (dx / d) * v, (dz / d) * v, 0.22, 1.5);
    if (Math.hypot(n.x - p.pose.x, n.z - p.pose.z) < v * 0.4) for (const k of [1, -1]) { const q = g.walk(p.pose, ((dx * 0.3 - dz * k) / d) * v, ((dz * 0.3 + dx * k) / d) * v, 0.22, 1.5); if (Math.hypot(q.x - p.pose.x, q.z - p.pose.z) > v * 0.4) { n = q; break; } }
    // Shut in by a wall, as at the end of a street's route: the straight way it is.
    const gone = Math.hypot(n.x - p.pose.x, n.z - p.pose.z); this.stuck = gone < v * 0.4 ? this.stuck + 1 : Math.max(0, this.stuck - (this.stuck > 14 ? 0.5 : 1)); if (this.stuck > 14) { const x = p.pose.x + (dx / d) * v, z = p.pose.z + (dz / d) * v; n = { x, z, y: this.sim.service('ground').under(x, z, p.pose.y) }; }
    p.pose.yaw += turn(p.pose.yaw, Math.atan2(dx, dz)) * 0.25; p.pose.x = n.x; p.pose.y = n.y; p.pose.z = n.z; p.place = this.sim.service('interiors').at(p.pose); act(speed > 2.3 ? 'run' : 'walk'); return false;
  }
  save(): Json { return { st: this.st, rng: this.rng.state } as unknown as Json; } load(d: Json): void { const s = d as unknown as { st: Kept; rng: number[] }; const f = fresh(); this.st = { ...f, ...s.st, seek: { ...f.seek, ...s.st.seek }, walk: { ...f.walk, ...s.st.walk } }; this.rng.state = s.rng as never; this.open = []; const w = this.st.led?.who; this.lent = w && !/^p:(kid|town)\./.test(w) ? w : null; }
}
export const text = (t: string, en: string): LocalText => ({ text: t, en });
