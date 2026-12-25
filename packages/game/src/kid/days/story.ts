import { dateOf, dist, MINUTE, PLAYER, type GameTime, type ItemId, type Json, type PlaceId } from '../../core';
import { call, CAST, soft } from '../cast';
import { ID, roleOf, type Answer, type Ear, type Heard, type Idea, type Line, type Post, type Role, type SceneId, type Thing } from '../contract';
import type { Registry } from '../../core';
import type { Picture } from './diary';

/** Korean, English, and what the body does meanwhile. */
export type Say = [text: string, en: string, gesture?: string, more?: Partial<Line>];
export interface Run { id: string; beat: string; /** Day it began. */ day: number; since: GameTime; over: number | null; data: Record<string, number | string> }
/** A small thing that happens in a childhood. It begins because of how the town and the days stand, and ends in one of several ways. Nothing in it can be failed. */
export interface Drama {
  id: string;
  /** Asked every morning, and again at noon: 0 not now, otherwise how much today is the day for it. The heaviest begins. */ wants(s: Stage): number;
  /** Two of these may run beside each other; others keep to one a day. */ small?: boolean; /** It may happen again on another day. */ again?: boolean;
  begin?(s: Stage): void; /** Asked for by the child, here and now. */ now?(s: Stage, how: string): void; /** Twice a second while it runs. */ step?(s: Stage): void; scene?(id: SceneId, s: Stage): void;
  /** The child said something near `h.ear`. */ hear?(h: Heard, who: Role | null, s: Stage): Answer | null;
  /** Who has just asked something and is looking at the child: their ears come first, whoever else is nearer. */ waits?(s: Stage): Role | null;
  ideas?(s: Stage): Idea[]; things?(s: Stage): Thing[]; /** A new touch of its own; true when it did it. */ touch?(t: Thing, verb: string, s: Stage): boolean;
  did?(e: { verb: string; thing: string; to?: string }, s: Stage): void; used?(type: string, s: Stage): void;
  /** For the foot of tonight's page. */ hope?(s: Stage): { text: string; en: string } | null;
  /** Days after it is over: people still speak of it. Return true when there is nothing left to say. */ after?(s: Stage): boolean;
}

/** What the author of a drama works with. */
export class Stage {
  constructor(readonly reg: Registry, readonly run: Run, private readonly tellers: Script[]) {}
  get sim() { return this.reg.sim; } get days() { return this.sim.service('days'); } get air() { return this.sim.service('hearing'); } get house() { return this.sim.service('house'); } get needs() { return this.sim.service('needs'); } get diary() { return this.sim.service('diary'); }
  get me() { return this.sim.player; } get data() { return this.run.data; } get beat() { return this.run.beat; } get today() { return this.days.day(); } get hour() { return dateOf(this.sim.now).hours; } get weekday() { return dateOf(this.sim.now).weekday; } get school() { return this.weekday < 5; }
  /** 하루야, 지훈아. */ get n() { return call(this.me.name.given); } /** 하루, 지훈이: before a particle. */ get s() { return soft(this.me.name.given); } get given() { return this.me.name.given; }
  /** City minutes in this beat. */ get mins() { return (this.sim.now - this.run.since) / MINUTE; }
  to(beat: string): void { this.run.beat = beat; this.run.since = this.sim.now; }
  /** Done, and remembered as `dino.shared`. */ end(how: string): void { this.days.note(`${this.run.id}.${how}`); this.run.beat = how; this.run.over = this.today; this.run.since = this.sim.now; for (const r of Object.keys(ID) as Role[]) this.free(r); }
  known(k: string) { return this.days.known(k); } /** Days since that, or -1. */ ago(k: string) { const x = this.known(k); return x ? this.today - x.day : -1; }
  once(k: string): boolean { if (this.data[k]) return false; this.data[k] = this.today; return true; }
  pose(e: Ear) { return e.startsWith('p:') ? this.sim.people.get(e as `p:${string}`) : this.sim.service('pets').get(e as `pet:${string}`); }
  near(r: Role, gap = 5): boolean { const p = this.sim.people.get(ID[r]); return !!p && p.doing.act !== 'gone' && p.doing.act !== 'sleep' && p.place === this.me.place && dist(p.pose, this.me.pose) < gap; }
  /** The nearest of these within reach of a voice. */ nearest(rs: Role[], gap = 6): Role | null { return rs.filter(r => this.near(r, gap)).sort((a, b) => dist(this.sim.person(ID[a]).pose, this.me.pose) - dist(this.sim.person(ID[b]).pose, this.me.pose))[0] ?? null; }
  at(p: 'home' | 'kindergarten' | 'shop' | 'playground'): boolean { const id = this.house[p]; if (!id) return false; const pl = this.sim.place(id); if (pl.building) return this.me.place === id; const a = pl.area, q = this.me.pose; return q.x > a.x0 - 3 && q.x < a.x1 + 3 && q.z > a.z0 - 3 && q.z < a.z1 + 3; }
  get awake() { return this.me.doing.act !== 'sleep'; }
  hold(r: Role, post: Post, rank = 80): void { this.days.hold(r, `story.${this.run.id}`, post, rank); } free(r: Role): void { this.days.hold(r, `story.${this.run.id}`, null); }
  /** Said one after another once the air is quiet; `then` happens even if the child talks over it. */ tell(who: Role, lines: Say[], then?: () => void): void { this.tellers.push({ run: this.run.id, who: ID[who], lines: lines.map(say), then }); }
  get telling() { return this.tellers.some(t => t.run === this.run.id); }
  answer(lines: Say[], then?: () => void): Answer { return { say: lines.map(say), ...(then ? { then } : {}) }; }
  carried(type: string) { return this.sim.carried(PLAYER).find(i => i.type === type); }
  give(type: string, hold = true): ItemId { const other = this.sim.service('hands').holding(); if (hold && other) this.sim.service('hands').drop(); return this.sim.make(type, 1, PLAYER, { in: 'person', id: PLAYER, ...(hold ? { hold: true } : {}) }).id; }
  take(type: string): boolean { const i = this.carried(type); if (i) this.sim.items.delete(i.id); return !!i; }
  lies(type: string) { return [...this.sim.items.values()].find(i => i.type === type && i.at.in === 'world'); }
  /** Something for tonight's page. */ page(weight: number, text: string, en: string, pic: Picture, key = `${this.run.id}.${this.beat}`): void { this.diary.add({ key, weight, text, en, pic }); }
  grow(by: number): void { this.days.grow(this.run.id, by); }
  door(p: PlaceId, side = 0, off = 1.6) { const d = this.sim.plan.doors.get(this.sim.place(p).doors[0])!.at, x = d.x + Math.sin(d.yaw) * off + Math.cos(d.yaw) * side, z = d.z + Math.cos(d.yaw) * off - Math.sin(d.yaw) * side; return { x, z, y: this.sim.plan.heightAt(x, z), yaw: d.yaw }; }
  cry(who: Role): void { this.sim.act(ID[who], { do: 'gesture', what: 'cry' }); }
}
/** Whether one of the small dramas has the floor just now, so that a scene at home or in the class waits its turn; and the other way round. */
export interface TaleService { /** Begins one now, because somebody asked for it; false when it is already going on. */ start(id: string, data: Run['data'], how: string): boolean; live(id: string): boolean; telling(): boolean; asking(): Role | null }
declare module '../../core/contracts/services' { interface ServiceMap { tale: TaleService } }
export interface Script { /** Since when it has been waiting. */ at?: number; /** Begun. */ on?: boolean;  run: string; who: Ear; lines: Line[]; then?: () => void }
const say = ([text, en, gesture, more]: Say): Line => ({ text, en, to: PLAYER, ...(gesture ? { gesture } : {}), ...more });

export const has = (h: Heard, r: RegExp) => r.test(h.said.text), agree = (t: string): 'yes' | 'no' | null => (/(^|[\s,!])(안(?![녕아마에경내])|못)\s?[가-힣]|싫|아니|하지\s?마|무서|지\s?않|\b(no|nope|not|don.?t|won.?t|never)\b/i.test(t) ? 'no' : /^(응+|네+|예|어|그래|좋아)요?(?=[\s,.!~]|$)/.test(t.trim()) || /(할|갈|올|볼|먹을|해\s?볼)(게|래)요?[!.~\s]*$|좋아|해\s?(줘|주세요)/.test(t) || /^(yes|yeah|ok|okay|sure)\b/i.test(t.trim()) ? 'yes' : null),
  /** A refusal is looked for first: "안 할래" ends like a yes. What is neither is neither. */ no = (h: Heard) => agree(h.said.text) === 'no' || (agree(h.said.text) === null && ['no', 'refuse'].includes(h.said.gist.kind)), yes = (h: Heard) => agree(h.said.text) === 'yes';
export const kind = (h: Heard, ...k: string[]) => k.includes(h.said.gist.kind);
export const idea = (text: string, en: string, weight: number, kindOf: Idea['kind'] = 'tell', to?: Role): Idea => ({ text, en, kind: kindOf, weight, ...(to ? { to: ID[to] } : {}) });
/** "지호가", "린이": the friend with a subject particle. */
export const who = (r: Role) => CAST[r].call[0];

/** Begins the dramas, one a day, and lets them hear, speak and touch. */
export function stageAll(reg: Registry, dramas: Drama[]): void {
  const { sim } = reg, scripts: Script[] = [], /** When the child last spoke with each: a conversation that is going on is not made to wait. */ heard = new Map<string, number>(); let runs: Run[] = [], begun: Record<string, number> = {}, chosen = 0;
  const of = (r: Run) => dramas.find(d => d.id === r.id)!, stage = (r: Run) => new Stage(reg, r, scripts), live = () => runs.filter(r => r.over === null), all = <T>(f: (d: Drama, s: Stage) => T): T[] => live().map(r => f(of(r), stage(r)));
  function choose(): void {
    const day = sim.service('days').day(), blank = (id: string): Run => ({ id, beat: 'start', day, since: sim.now, over: null, data: {} }), open = dramas.filter(d => !runs.some(r => r.id === d.id && (!d.again || r.over === null || r.over === day && r.day === day))).map(d => ({ d, w: d.wants(stage(blank(d.id))) })).filter(x => x.w > 0).sort((a, b) => b.w - a.w);
    const start = (d: Drama) => { const r = blank(d.id); runs = runs.filter(x => x.id !== d.id); runs.push(r); begun[d.id] = day; d.begin?.(stage(r)); sim.service('days').note(`${d.id}.began`); };
    for (const { d } of open.filter(x => x.d.small)) start(d); const big = open.find(x => !x.d.small); if (big && !dramas.some(d => !d.small && begun[d.id] === day)) start(big.d);
  }
  reg.service('tale', { live: id => live().some(r => r.id === id), start(id, data, how) { if (live().some(r => r.id === id)) return false; const r: Run = { id, beat: 'asked', day: sim.service('days').day(), since: sim.now, over: null, data: { ...data } }; runs = runs.filter(x => x.id !== id); runs.push(r); of(r).now?.(stage(r), how); return true; }, /* A question that is already open is answered first; what has begun is finished. */ telling: () => scripts.length > 0 && (!!scripts[0].on || !taken() || talking(scripts[0])), asking: () => { for (const r of live()) { const w = of(r).waits?.(stage(r)); if (w && stage(r).near(w, 8)) return w; } return null; } });
  /** Somebody at home or in the class has just asked the child something and is waiting. */
  const talking = (c: Script) => sim.tick - (heard.get(c.run) ?? -1e9) < 30 * 20, taken = (): boolean => { const h = sim.service('kidhome').stage, c = sim.service('acorns').class.s; return (h.waiting && h.home.in) || (!!c.ask && c.present()); };
  reg.on('kid.scene', e => { const day = sim.service('days').day(); if (e.scene !== 'night' && (chosen !== day || (e.scene === 'free' && e.was !== 'dress'))) { chosen = day; choose(); } for (const r of [...live()]) of(r).scene?.(e.scene, stage(r)); });
  reg.on('kid.did', e => { for (const r of [...live()]) of(r).did?.(e, stage(r)); }); reg.on('item.used', e => { if (e.by === PLAYER) for (const r of [...live()]) of(r).used?.(e.type, stage(r)); });
  reg.system({ id: 'kid.story', order: 451, init() {
    const air = sim.service('hearing'), hands = sim.service('hands');
    air.listen({ id: 'story', ears: 'anyone', rank: 72, hear(h) { if (h.said.by !== PLAYER || h.clear < 0.5 || !(h.meant || h.gap < 5 || h.said.loud === 'shout')) return null; const role = roleOf(h.ear); for (const r of [...live()].reverse()) { const a = of(r).hear?.(h, role, stage(r)); if (a) { heard.set(r.id, sim.tick); for (let i = scripts.length - 1; i >= 0; i--) if (scripts[i].run === r.id) scripts.splice(i, 1)[0].then?.(); return a; } } return null; } });
    air.listen({ id: 'story.asked', ears: 'anyone', rank: 130, hear(h) { const role = roleOf(h.ear), named = h.said.gist.who; if (h.said.by !== PLAYER || !role || h.clear < 0.5 || h.gap > 8 || (named && named !== h.ear)) return null; for (const r of live()) { const d = of(r), s = stage(r); if (d.waits?.(s) !== role) continue; const a = d.hear?.(h, role, s); if (a) { heard.set(r.id, sim.tick); return a; } } return null; } });
    air.suggest('story', () => all((d, s) => d.ideas?.(s) ?? []).flat().map(i => ({ ...i, weight: Math.min(1, i.weight) }))); hands.provide('story', () => all((d, s) => d.things?.(s) ?? []).flat());
    for (const v of ['take', 'look', 'use', 'push', 'open'] as const) hands.handle(v, 60, t => live().some(r => !!of(r).touch?.(t, v, stage(r))));
    sim.service('diary').hope('story', () => all((d, s) => d.hope?.(s) ?? null).find(x => x) ?? null);
  },
  step(t) {
    if (sim.skipping) return; const air = sim.service('hearing');
    if (scripts.length) scripts[0].at ??= t.tick; if (scripts.length && !air.busy() && (!taken() || talking(scripts[0]) || t.tick - scripts[0].at! > 800)) { const c = scripts[0], l = c.lines.shift(); c.on = true; if (l) air.say(c.who, l); if (!c.lines.length) { scripts.shift(); c.then?.(); } }
    if (t.tick % 10 === 3) for (const r of [...runs]) { const d = of(r), s = stage(r); if (r.over === null) d.step?.(s); else if (d.after && r.over < s.today && !r.data.told && s.awake && d.after(s)) r.data.told = 1; }
  },
  save: () => ({ runs, begun, chosen }) as unknown as Json, load(d) { ({ runs, begun, chosen } = d as unknown as { runs: Run[]; begun: Record<string, number>; chosen: number }); scripts.length = 0; } });
}
