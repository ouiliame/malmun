import { PLAYER, Rng, turn, type Person, type Sim } from '../../core';
import { call, soft } from '../cast';
import type { Answer, Gist, Heard, Idea, Line } from '../contract';
import { EVERYONE, FIRST, idOf, KIDS, TIES, whoOf, type Kid, type L2, type Who } from './people';
import { Rooms, type Spot } from './rooms';

/** One thing somebody says or does, in its turn. Nothing here waits for you: a beat that asks goes on by itself after a while. */
export interface Beat { by?: Who; say?: L2; loud?: Line['loud']; to?: Who | 'player'; /** Quiet afterwards, real seconds. */ rest?: number; run?: () => void; /** Left out when false. */ when?: () => boolean; ask?: Ask; /** Everybody here at once. */ all?: boolean }
export interface Ask { by: Who; /** Real seconds they wait. */ for: number; ideas?: Idea[]; got(h: Heard): Beat[] | null; none?(): Beat[] }
interface Trip { way: { x: number; z: number }[]; to: Spot; run: number; act: string; done?: () => void }
export const idea = (text: string, en: string, kind: Gist['kind'], weight = 1, loud?: Idea['loud']): Idea => ({ text, en, kind, weight, ...(loud ? { loud } : {}) });

/** The class as a company of small actors: where each one stands, what is being said, who is asking you something, who is fond of whom. */
export class Stage {
  readonly rooms: Rooms; readonly rng: Rng; readonly trips = new Map<Who, Trip>(); readonly here = new Set<Who>(); like: Record<string, number> = {}; script: Beat[] = []; ask: (Ask & { until: number }) | null = null; /** Goes on from here at once, instead of asking. */ quick: Beat[] | null = null; /** A hand shown before anybody counted. */ early: { hand: string; at: number } | null = null; private next = 0; private wait = 0; private used = new Map<string, number>();
  constructor(readonly sim: Sim) { this.rooms = new Rooms(sim); this.rng = sim.rng.fork('kindergarten'); for (const w of EVERYONE) this.like[`${w}>me`] = FIRST[w]; for (const [a, b, x, y] of TIES) { this.like[`${a}>${b}`] = x; this.like[`${b}>${a}`] = y ?? x; } }
  get air() { return this.sim.service('hearing'); }
  get days() { return this.sim.service('days'); }
  p(w: Who): Person { return this.sim.person(idOf(w)); }
  me(): { x: number; z: number } { return this.rooms.local(this.sim.player.pose); }
  at(w: Who): { x: number; z: number } { return this.rooms.local(this.p(w).pose); }
  gap(w: Who, o: Who | 'player' = 'player'): number { const a = this.p(w).pose, b = o === 'player' ? this.sim.player.pose : this.p(o).pose; return Math.hypot(a.x - b.x, a.z - b.z); }
  /** You are in the rooms or the yard. */
  present(): boolean { return this.sim.player.place === this.rooms.id || (this.sim.player.place === null && this.rooms.yard(this.sim.player.pose)); }
  near(): boolean { const p = this.sim.player.pose, b = this.rooms.b; return Math.hypot(p.x - b.x, p.z - b.z) < 42; }
  /** Fondness for you, or for another; changing it is remembered. */
  fond(w: Who, o: Who | 'me' = 'me'): number { return this.like[`${w}>${o}`] ?? 0; }
  warm(w: Who, by: number, o: Who | 'me' = 'me'): void { const k = `${w}>${o}`; this.like[k] = Math.max(-1, Math.min(1, (this.like[k] ?? 0) + by)); }
  best(l: Kid[] = KIDS): Kid { return [...l].sort((a, b) => this.fond(b) - this.fond(a))[0]; }

  // ---------- words ----------
  fill(t: string): string { const n = this.sim.player.name.given; return t.replace(/\{n\}/g, call(n)).replace(/\{n0\}/g, soft(n)).replace(/\{언니\}/g, this.sim.player.sex === 'f' ? '언니' : '오빠').replace(/\{sister\}/g, this.sim.player.sex === 'f' ? 'big sister' : 'big brother').replace(/\{e\}/g, this.sim.player.name.given === '하루' ? 'Haru' : n); }
  line(l: L2, to: Who | 'player' = 'player', loud?: Line['loud']): Line { return { text: this.fill(l[0]), en: this.fill(l[1]), to: to === 'player' ? PLAYER : idOf(to), ...(l[2] ? { gesture: l[2] } : {}), ...(loud ? { loud } : {}) }; }
  /** The one said longest ago. */
  pick(key: string, l: L2[]): L2 { let best = 0, t = Infinity; l.forEach((_, i) => { const u = this.used.get(`${key}/${i}`) ?? -1; if (u < t) { t = u; best = i; } }); this.used.set(`${key}/${best}`, this.sim.tick); return l[best]; }
  play(beats: Beat[]): void { this.script.push(...beats); }
  /** These first, then whatever was going on. */
  cut(beats: Beat[]): void { this.script.unshift(...beats); }
  clear(): void { this.script = []; this.ask = null; }
  say(by: Who, l: L2, to: Who | 'player' | null = 'player', loud?: Line['loud']): void { const x = this.line(l, to ?? 'player', loud); if (to === null) delete x.to; if (this.near()) this.air.say(idOf(by), x); }
  busy(): boolean { return this.script.length > 0 || !!this.ask || this.air.busy(); }
  /** While you are choosing words the class holds its breath. */
  get choosing(): boolean { return this.sim.rate < 10; }
  /** A need, a fall, a cry for help: seen to before any question. Unless the question was how one feels. */
  urgent(h: Heard): boolean { const g = h.said.gist, t = h.said.text; if (/화장실|쉬\s?마려|오줌|똥|넘어졌|다쳤|피\s?나|토할/.test(t)) return true; return (g.kind === 'need' || g.kind === 'help') && !this.ask?.ideas?.some(i => i.kind === g.kind); }
  /** Somebody asked, and this is what came. */
  answered(h: Heard): boolean { const a = this.ask; if (!a) return false; if (this.urgent(h)) { a.until = Math.max(a.until, this.sim.tick + 14 * 20); return false; } const r = a.got(h); if (!r) return false; this.ask = null; this.next = this.sim.tick + 10; this.cut(r); return true; }

  step(): void {
    this.legs(); const t = this.sim.tick; if (this.choosing || this.sim.skipping) { this.next = Math.max(this.next, t + 6); if (this.ask) this.ask.until++; return; } if (this.air.busy() || this.sim.service('tale').telling()) { this.next = Math.max(this.next, t + 5); if (this.ask) this.ask.until++; return; } if (t < this.next) return;
    if (this.ask) { if (t < this.ask.until && (this.present() || this.gap(this.ask.by) < 14)) return; const a = this.ask; this.ask = null; if (a.none) this.cut(a.none()); return; }
    const b0 = this.script[0]; // Nobody asks a question of someone they have not reached yet.
    if (b0?.ask && b0.by && this.near() && this.going(b0.by) && this.gap(b0.by) > 5 && ++this.wait < 500) return; this.wait = 0; const b = this.script.shift(); if (!b) return; if (b.when && !b.when()) return; if (this.stale(b)) return; if (b.say && b.by && this.here.has(b.by)) this.say(b.by, b.say, b.all ? null : b.to ?? 'player', b.loud); b.run?.(); if (this.quick) { const q = this.quick; this.quick = null; this.cut(q); } else if (b.ask) this.ask = { ...b.ask, until: t + b.ask.for * 20 }; this.next = t + (this.near() ? (b.rest ?? 0.35) * 20 : 1);
  }

  /** What two of them say to each other is worth overhearing once or twice in a day, and no more. */
  private heard = new Map<string, number>(); private mute: { by: Who; to: Who } | null = null; private stale(b: Beat): boolean { const m = this.mute; this.mute = null; if (!b.say || !b.by || b.ask || b.run || !b.to || b.to === 'player') return false; /* With the question goes its answer. */ if (m && b.by === m.to && b.to === m.by) return true; if (m === null && this.replies) { this.replies = false; return false; } const k = `${this.days.day()}/${b.say[0]}`, n = this.heard.get(k) ?? 0; if (this.heard.size > 400) this.heard.clear(); this.heard.set(k, n + 1); if (n >= 2) { this.mute = { by: b.by, to: b.to }; return true; } const next = this.script[0]; this.replies = !!next?.say && next.by === b.to && next.to === b.by; return false; }
  private replies = false;

  // ---------- feet ----------
  /** Walks there, or runs, round the furniture and out by the door. */
  go(w: Who, to: Spot, act = 'stand', run = 0, done?: () => void): void { if (!this.here.has(w)) return; const l = this.trips.get(w); if (l && l.to.x === to.x && l.to.z === to.z && l.act === act) return; this.trips.set(w, { way: this.rooms.way(this.at(w), to), to, run, act, ...(done ? { done } : {}) }); }
  still(w: Who, act = 'stand'): void { this.trips.delete(w); this.p(w).doing = { act, since: this.sim.now }; }
  going(w: Who): boolean { return this.trips.has(w); }
  set(w: Who, s: Spot, act = 'stand'): void { const p = this.p(w), i = this.rooms.inside(s); Object.assign(p.pose, this.rooms.pose(s)); p.place = i ? this.rooms.id : null; p.floor = 0; p.doing = { act, since: this.sim.now, ...(s.furniture ? { furniture: s.furniture } : {}) }; this.trips.delete(w); }
  act(w: Who, act: string, until?: number): void { this.p(w).doing = { act, since: this.sim.now, ...(until ? { until } : {}) }; }
  face(w: Who, o: Who | 'player' | { x: number; z: number }): void { const a = this.p(w).pose, b = o === 'player' ? this.sim.player.pose : typeof o === 'string' ? this.p(o).pose : { ...this.rooms.pose({ ...o, yaw: 0 }) }; a.yaw = Math.atan2(b.x - a.x, b.z - a.z); }
  private legs(): void {
    for (const [w, t] of this.trips) {
      const p = this.p(w); if (this.sim.service('move').isMoving(p.id)) this.sim.service('move').stop(p.id); let left = (t.run || (w === 'teacher' ? 1.35 : 1.25)) * 0.05; const goal = t.way[0] ?? t.to, here = this.at(w); let x = here.x, z = here.z;
      for (;;) { const q = t.way[0]; if (!q) break; const d = Math.hypot(q.x - x, q.z - z); if (d <= left) { x = q.x; z = q.z; left -= d; t.way.shift(); continue; } x += ((q.x - x) / d) * left; z += ((q.z - z) / d) * left; break; }
      const m = this.rooms.pose({ x, z, yaw: 0 }), want = Math.atan2(goal.x - here.x, goal.z - here.z) + this.rooms.b.yaw; p.pose.x = m.x; p.pose.z = m.z; p.pose.y += (m.y - p.pose.y) * 0.4; if (Math.hypot(goal.x - here.x, goal.z - here.z) > 0.02) p.pose.yaw += turn(p.pose.yaw, want) * 0.3; const inside = this.rooms.inside({ x, z }); p.place = inside ? this.rooms.id : null;
      const act = t.run > 2 ? 'run' : 'walk'; if (p.doing.act !== act) p.doing = { act, since: this.sim.now }; if (!t.way.length) { this.trips.delete(w); p.pose.yaw = this.rooms.b.yaw + t.to.yaw; p.pose.y = m.y; p.doing = { act: t.act, since: this.sim.now, ...(t.to.furniture ? { furniture: t.to.furniture } : {}) }; t.done?.(); }
    }
  }
  /** Who of mine an ear is. */
  static who = whoOf;
}
/** What came back is right for what was asked. */
export const yes = (g: Gist): boolean => ['yes', 'play', 'permission', 'praise', 'love'].includes(g.kind) || (g.kind === 'feel' && !g.not); export const no = (g: Gist): boolean => ['no', 'refuse', 'stop', 'mean'].includes(g.kind);
export type { Answer };
