import { dist, PLAYER, toWorld, turn, type Pose, type Sim, type Vec3 } from '../../core';
import { roman } from '../../lang/ko/hangul';
import { call, soft } from '../cast';
import { ID, type Answer, type DaysService, type Heard, type HearingService, type Line, type Post, type Verb } from '../contract';
import { fresh, KIN, type Kin, type Spoken, type State } from './state';

export type Say = [text: string, en: string, more?: Partial<Omit<Spoken, 'by' | 'text' | 'en'>>];
/** One turn of a scene: somebody says something, perhaps waits for the child, and goes on whatever happens. */
export interface Beat {
  who: Kin; /** Left out when this is false. */ when?: () => boolean;
  /** Real seconds of peace before it. */ pause?: number;
  /** The child must be this near, in metres; 0 is anywhere. */ near?: number;
  /** Or in this place, before anything is said. */ here?: () => boolean;
  /** An open question ("what did you do today?"): it takes news, and nothing else for news. */ open?: boolean; /** Needs that are an answer to it. */ need?: string[]; /** Takes this whatever it looks like. */ takes?: (h: Heard) => boolean; /** Still in the middle of something between two turns, as in a story. */ on?: () => boolean;
  say: () => Spoken[]; /** Real seconds to wait for a word or a deed; without it the scene goes on. */ wait?: number;
  /** `stay` keeps the question open, as in bargaining. */ hear?: (h: Heard) => (Answer & { stay?: boolean }) | null;
  did?: (verb: Verb, thing: string) => Spoken[] | null;
  /** Nobody answered: the grown-up goes on by themselves. */ lapse?: () => Spoken[]; end?: () => void;
}
/** What every part of the family works with. */
export class Home {
  st: State = fresh();
  constructor(readonly sim: Sim) {}
  get days(): DaysService { return this.sim.service('days'); }
  get air(): HearingService { return this.sim.service('hearing'); }
  get me() { return this.sim.player; }
  /** 하루야 · 하루가 · 문하루 · Haru */
  get call(): string { return call(this.me.name.given); } get soft(): string { return soft(this.me.name.given); } get full(): string { return `${this.me.name.family}${this.me.name.given}`; }
  get en(): string { const r = roman(this.me.name.given); return r ? r[0].toUpperCase() + r.slice(1) : 'sweetheart'; }
  /** What Gaon, who is a boy, calls the child. */ get elder(): string { return this.me.sex === 'f' ? '누나' : '형아'; }
  /** What a mother of thirty-four calls her child, in turn: 우리 딸, 우리 하루, 우리 애기. 우리 강아지 belongs to the grandmother, and to a real dog. */
  get dear(): string { return this.pick('dear', [this.me.sex === 'f' ? '우리 딸' : '우리 아들', `우리 ${this.soft}`, this.me.sex === 'f' ? '우리 딸' : '우리 아들', '우리 애기']); }
  get hour(): number { return ((this.sim.now % 86400) + 86400) % 86400 / 3600; }
  person(k: Kin) { return this.sim.person(ID[k]); }
  gap(k: Kin): number { const p = this.person(k); return p.place === this.me.place && p.doing.act !== 'gone' ? dist(p.pose, this.me.pose) : 99; }
  about(k: Kin): boolean { return this.person(k).place === this.house && this.person(k).doing.act !== 'gone'; }
  get house() { return this.sim.service('house').home; }
  get in(): boolean { return this.me.place === this.house; }
  room(): string | null { return this.in ? this.sim.service('house').roomAt(this.me.pose) : null; }
  /** The next of several ways to say it, so that nobody repeats themselves. */
  pick<T>(key: string, list: readonly T[]): T { const n = this.st.turns[key] ?? this.st.day; this.st.turns[key] = n + 1; return list[n % list.length]; }
  by(who: Kin, ...lines: Say[]): Spoken[] { return lines.map(([text, en, more]) => ({ by: who, text, en, to: PLAYER, ...more })); }
  answer(...lines: Say[]): Answer { return { say: lines.map(([text, en, more]) => ({ text, en, to: PLAYER, ...more }) as Line) }; }
  /** Puts lines in the family's own queue; they come out one at a time, when nobody else is speaking. */
  say(l: Spoken[]): void { this.st.queue.push(...l); }
  mood(k: Kin, by: number): void { this.st.mood[k] = Math.max(0.1, Math.min(1, this.st.mood[k] + by)); }
  hold(k: Kin, id: string, post: Post | null, rank = 60): void { this.days.hold(k, `family.${id}`, post, rank); }
  /** Out of doors: they come along behind for a while, or run ahead to be caught. */
  stroll(k: Kin, race = false): void { const m = this.me.pose, r = 16, x = m.x + Math.sin(m.yaw) * r, z = m.z + Math.cos(m.yaw) * r, wet = this.sim.plan.waterAt(x, z); this.st.out = { who: k, until: this.sim.tick + (race && !wet ? 14 : 360) * 20 }; this.hold(k, 'out', race && !wet ? { at: { x, z, y: this.sim.plan.heightAt(x, z), yaw: m.yaw + Math.PI }, act: 'laugh', run: true } : { follow: 'player', act: 'stand' }, 81); }
  /** To the bathroom, on the child's own feet; the rest goes by itself there. */
  toToilet(): void { const H = this.sim.service('house'), at = H.spot('toilet', 'bathroom')?.pose ?? H.room('bathroom'); if (!at) return; this.st.led = { x: at.x, y: at.y, z: at.z, until: this.sim.tick + 40 * 20 }; this.sim.service('move').go(PLAYER, { x: at.x, y: at.y, z: at.z }); }
  /** Time to play indoors: not on the way out of the door, and not at bedtime. */
  get canPlay(): boolean { const s = this.days.scene().id; return this.in && this.hour > 9.2 && !['dinner', 'bath', 'bed', 'night', 'wake', 'breakfast', 'dress'].includes(s) && !this.sim.service('tale').live('wish'); }
  /** Not only agreed to: whoever was asked puts their hands over their eyes and counts. */
  hideAndSeek(k: 'mother' | 'father' | 'grandmother'): void { this.sim.service('tale').start('wish', { plan: 'hide', by: k, with: k }, 'hide'); }
  /** Lifted high and carried round for a few breaths. */
  fly(): void { this.sim.service('self').ride(ID.father); const c = this.in ? this.table() : this.me.pose; this.st.out = { who: 'father', until: this.sim.tick + 7 * 20 }; this.hold('father', 'out', { at: { x: c.x + 0.8, y: c.y, z: c.z + 0.6, yaw: this.me.pose.yaw + 2 }, act: 'stand' }, 81); this.sim.service('needs').ease('lonely', 0.5, 'aeroplane'); }
  /** A dinosaur comes after you. */
  chase(k: Kin): void { this.st.out = { who: k, until: this.sim.tick + 18 * 20 }; this.hold(k, 'out', { follow: 'player', act: 'cheer', run: true }, 81); this.sim.service('needs').ease('lonely', 0.6, 'dinosaur'); }
  /** Food or anything else, from this person's hands into the child's. */
  hand(k: Kin, type: string): void { const { sim } = this; if (!sim.itemTypes.has(type)) return; sim.act(ID[k], { do: 'gesture', what: 'give', to: PLAYER }); sim.make(type, 1, PLAYER, { in: 'person', id: PLAYER, hold: true }); this.st.gaveAt = sim.tick; this.days.note(`${k}.gave.${type}`); }

  /** The round table stands on the open floor of the living room and goes back behind the door after the meal. */
  table(): Vec3 { const r = this.sim.service('house').room('living')!; return { x: r.x, y: r.y, z: r.z }; }
  /** The child sits at the end of the long way of the room, so that everybody and the whole room are in front of them; the mother next to them, on the kitchen's side. */
  seat(who: Kin | 'player'): Pose {
    const H = this.sim.service('house'), c = this.table(), r = H.room('living')!, k = H.room('kitchen') ?? c, low = H.spot('table', 'living')?.pose, ax = r.w >= r.d ? { x: Math.cos(r.yaw), z: -Math.sin(r.yaw) } : { x: Math.sin(r.yaw), z: Math.cos(r.yaw) }, far = low && (low.x - c.x) * ax.x + (low.z - c.z) * ax.z > 0 ? -1 : 1;
    const a0 = Math.atan2(ax.x * far, ax.z * far), s = turn(a0, Math.atan2(k.x - c.x, k.z - c.z)) >= 0 ? 1 : -1, a = a0 + s * { player: 0, mother: 1.2, sibling: 2.3, grandmother: -1.2, father: -2.45 }[who], q = who === 'player' ? 0.8 : who === 'sibling' ? 0.86 : 0.98; return { x: c.x + Math.sin(a) * q, y: c.y, z: c.z + Math.cos(a) * q, yaw: a + Math.PI };
  }
  /** Before a meal somebody pushes what lies about over to the window. */
  clear(): void {
    const r = this.sim.service('house').room('living')!, c = this.table(), p = this.seat('player'), f = { x: (p.x - c.x) / 0.8, z: (p.z - c.z) / 0.8 }, k = this.seat('mother'), w = { x: -f.z, z: f.x }, s = (k.x - c.x) * w.x + (k.z - c.z) * w.z > 0 ? -1 : 1, off = Math.min(r.w, r.d) / 2 - 0.5; let n = 0;
    for (const i of this.sim.items.values()) if (i.at.in === 'world' && Math.abs(i.at.pose.y - c.y) < 0.3 && dist(i.at.pose, c) < 1.75) { this.sim.shift(i.id, { in: 'world', pose: { x: c.x + f.x * (0.4 - n * 0.55) + w.x * s * off, y: c.y, z: c.z + f.z * (0.4 - n * 0.55) + w.z * s * off, yaw: i.at.pose.yaw } }, ID.mother); n++; }
  }
  /** Bowls stand in a ring, the first in front of the child. */
  dishAt(i: number): Vec3 { const c = this.table(), p = this.seat('player'), a = Math.atan2(p.x - c.x, p.z - c.z) + [0.28, -0.42, 1.5, -1.7, 3.1][i % 5], r = i < 2 ? 0.33 : 0.2; return { x: c.x + Math.sin(a) * r, y: c.y, z: c.z + Math.cos(a) * r }; }
  cupAt(): Vec3 { const c = this.table(), p = this.seat('player'), a = Math.atan2(p.x - c.x, p.z - c.z) + 0.85; return { x: c.x + Math.sin(a) * 0.36, y: c.y, z: c.z + Math.cos(a) * 0.36 }; }
  shoes(): Vec3 { return this.door(1.25, -0.4); }
  /** A tub on the bathroom floor. */
  tub(): Vec3 { const r = this.sim.service('house').room('bathroom')!; return { x: r.x, y: r.y, z: r.z }; }
  /** Clothes are laid out along the near edge of the child's bed. */
  laid(i: number): Vec3 {
    const S = this.sim, r = S.service('house').room('mine')!, b = S.plan.buildings.get(S.place(this.house).building!)!, f = S.service('house').spot('sleep', 'mine')?.furniture; if (!f) return { x: r.x + (i - 0.5) * 0.5, y: r.y, z: r.z };
    const c = toWorld(b, f.x, f.z), dx = r.x - c.x, dz = r.z - c.z, along = b.yaw + f.yaw, s = Math.sin(along), k = Math.cos(along), long = f.d >= f.w, L = Math.max(f.d, f.w), W = Math.min(f.d, f.w), u = long ? [s, k] : [k, -s], v = long ? [k, -s] : [s, k], side = Math.sign(dx * v[0] + dz * v[1]) || 1, at = Math.max(-L / 2 + 0.6, Math.min(L / 2 - 0.6, dx * u[0] + dz * u[1])) + (i - 0.5) * 0.52;
    return { x: c.x + v[0] * side * (W / 2 - 0.26) + u[0] * at, y: r.y + Math.min(f.h, (f as { rest?: number }).rest ?? 0.5), z: c.z + v[1] * side * (W / 2 - 0.26) + u[1] * at };
  }
  /** On the floor in front of them. */
  bedside(): Vec3 { const a = this.laid(0), b = this.laid(1), r = this.sim.service('house').room('mine')!, x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, d = Math.hypot(r.x - x, r.z - z) || 1; return { x: x + ((r.x - x) / d) * 0.62, y: r.y, z: z + ((r.z - z) / d) * 0.62 }; }
  /** Two places on the floor by the bed that leave the child's own free: beside it to read from, and a step back. */
  round(k: 0 | 1): Pose {
    const c = this.bedside(), a = this.laid(0), b = this.laid(1), L = Math.hypot(b.x - a.x, b.z - a.z) || 1, u = { x: (b.x - a.x) / L, z: (b.z - a.z) / L }, v = { x: (c.x - (a.x + b.x) / 2) / 0.62, z: (c.z - (a.z + b.z) / 2) / 0.62 }, G = this.sim.service('ground');
    const go = (s: number) => { const h = G.walk({ x: c.x, y: c.y, z: c.z }, u.x * s * 0.8, u.z * s * 0.8, 0.24, 1.4); return { ...h, far: dist(h, c) }; }, l = go(-1), r = go(1), best = l.far > r.far ? l : r, other = best === l ? r : l, step = (from: Vec3, m: number) => G.walk({ x: from.x, y: c.y, z: from.z }, v.x * m, v.z * m, 0.24, 1.6);
    const at = k ? step(other.far > 0.5 ? other : c, 0.7) : step(best, 0.35); return { x: at.x, y: c.y, z: at.z, yaw: Math.atan2((a.x + b.x) / 2 - at.x, (a.z + b.z) / 2 - at.z) };
  }
  door(inside: number, side = 0): Pose { const d = this.sim.plan.doors.get(this.sim.place(this.house).doors[0])!.at; return { x: d.x - Math.sin(d.yaw) * inside + Math.cos(d.yaw) * side, y: d.y, z: d.z - Math.cos(d.yaw) * inside - Math.sin(d.yaw) * side, yaw: d.yaw + Math.PI }; }
}
export { KIN, type Kin, type Spoken };
/** 한 입, two, 세 숟가락: the number a child bargains with. */
export const count = (t: string): number | null => { const m: [RegExp, number][] = [[/하나|한\s?(입|개|숟|번)|\b1|one/, 1], [/둘|두\s?(입|개|숟|번)|\b2|two/, 2], [/셋|세\s?(입|개|숟|번)|\b3|three/, 3], [/넷|네\s?(입|개|숟|번)|\b4|four/, 4], [/다섯|\b5|five/, 5]]; return m.find(x => x[0].test(t))?.[1] ?? null; };
export const NUM = ['', '한', '두', '세', '네', '다섯'], NUMEN = ['', 'one', 'two', 'three', 'four', 'five'];
