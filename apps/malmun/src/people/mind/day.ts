import { clamp, DAY, dateOf, dist, HOUR, holidayOn, isOpen, MINUTE, PLAYER, RATE, toWorld, type ConceptId, type GameTime, type Intent, type Person, type PersonId, type Place, type PlaceId, type PlaceKind, type Vec3 } from '../../core';
import type { Minds } from './minds';
import type { GoalKind } from './types';
import { hash } from './values';

/** What somebody could do next, and how much they want to. */
interface Wish { why: ConceptId; act: string; place: PlaceId | null; until: GameTime; rank: number; with?: PersonId[] }
interface Town { routine(who: PersonId, at?: GameTime): Intent | null; here(who: PersonId): boolean; pitch?(who: PersonId): Stand | null; browse?(who: PersonId): Stand | null }
interface Stand { x: number; y: number; z: number; yaw: number }
const WALK = 1.2 / RATE.live;

/** Decides what each person does next, from the hour, their body, their duties and what is on their mind. Nothing is planned ahead or stored. */
export class Days {
  private byKind = new Map<PlaceKind, { p: Place; at: Vec3 }[]>(); private spots = new Map<string, PlaceId[]>(); private centres = new Map<PlaceId, Vec3>();
  constructor(readonly m: Minds) {}
  build(): void { this.byKind.clear(); for (const p of this.m.sim.plan.places.values()) { const l = this.byKind.get(p.kind) ?? []; l.push({ p, at: this.centre(p.id) }); this.byKind.set(p.kind, l); } }
  centre(id: PlaceId): Vec3 { let c = this.centres.get(id); if (!c) { const s = this.m.sim, p = s.place(id), a = p.area, b = p.building && s.plan.buildings.get(p.building), x = (a.x0 + a.x1) / 2, z = (a.z0 + a.z1) / 2; c = b ? { ...toWorld(b, x, z), y: b.baseY + p.floor * b.floorH } : { x, z, y: s.plan.heightAt(x, z) }; this.centres.set(id, c); } return c; }
  home(p: Person): PlaceId | null { return (p.household && this.m.sim.households.get(p.household)?.home) ?? null; }
  /** This person's usual places of a kind: near home, but not the same for everybody. */
  usual(p: Person, kind: PlaceKind): PlaceId[] {
    const key = `${p.id}/${kind}`; let l = this.spots.get(key);
    if (!l) { const h = this.home(p), from = h ? this.centre(h) : p.pose; l = (this.byKind.get(kind) ?? []).map(x => ({ id: x.p.id, d: dist(x.at, from) * (0.55 + hash(p.id, x.p.id) * 0.9) })).sort((a, b) => a.d - b.d).slice(0, 3).map(x => x.id); if (h) this.spots.set(key, l); } return l;
  }
  /** Their home changed, and with it their usual places. */
  moved(who: PersonId): void { for (const k of [...this.spots.keys()]) if (k.startsWith(`${who}/`)) this.spots.delete(k); }
  /** The nearest or favourite one that is open. */
  open(p: Person, kinds: PlaceKind[], salt: string | number, t = this.m.sim.now): PlaceId | null { const all = kinds.flatMap(k => this.usual(p, k)).filter(id => isOpen(this.m.sim.place(id).hours, t) && isOpen(this.m.sim.place(id).hours, t + 20 * MINUTE)); return all.length ? all[Math.floor(Math.pow(hash(p.id, salt), 1.6) * all.length)] : null; }
  /** The nearest of a kind, or one a little further that is open now. */
  nearest(from: Vec3, kind: PlaceKind): PlaceId | null { let b: PlaceId | null = null, d = 1e9, o: PlaceId | null = null, od = 1e9; for (const x of this.byKind.get(kind) ?? []) { const e = dist(x.at, from); if (e < d) { d = e; b = x.p.id; } if (e < od && isOpen(this.m.sim.place(x.p.id).hours, this.m.sim.now + 5 * MINUTE)) { od = e; o = x.p.id; } } return o && od < d * 2 + 250 ? o : b; }
  /** City seconds to walk there, roughly. */
  away(p: Person, to: PlaceId): number { return p.place === to ? 0 : (dist(p.pose, this.centre(to)) * 1.35) / WALK; }
  /** The same way along real streets, with a door at each end and a minute to spare. Nobody is late for work because the map is drawn in straight lines. */
  private way(p: Person, to: PlaceId): number { return p.place === to ? 0 : (dist(p.pose, this.centre(to)) * 1.7) / WALK + 8 * MINUTE; }

  private town: Town | null | undefined;
  /** The society module's knowledge of who lives how, when it is there. */
  get society(): Town | null { if (this.town === undefined) try { this.town = (this.m.sim.service as (n: string) => unknown).call(this.m.sim, 'town') as Town; } catch { this.town = null; } return this.town; }
  /** What their usual day has them doing: the present slot, or the next one when it is time to set out for it. */
  slot(p: Person, now: GameTime): { it: Intent; next: Intent | null } | null { const T = this.society; if (!T) return null; const it = T.routine(p.id, now); if (!it) return null; const next = T.routine(p.id, it.until + 1); /* Nobody walks out of a shift because supper is waiting. */ const duty = /^act\.(work|study)$/.test(it.why) && !/^act\.(work|study)$|^event\./.test(next?.why ?? ''); return next && next.place && next.from > now && !duty && now >= this.leave(p, next) ? { it: next, next: null } : { it, next }; }
  leave(p: Person, i: Intent): GameTime { return i.place && i.act !== 'sleep' ? i.from - (i.act === 'work' || i.act === 'study' ? this.way(p, i.place) : this.away(p, i.place)) - 4 * MINUTE : i.from; }

  shift(p: Person, t: GameTime): [GameTime, GameTime] | null { if (!p.job) return null; const d = Math.floor(t / DAY) * DAY, wd = dateOf(t).weekday, y = p.job.shifts[(wd + 6) % 7], s = p.job.shifts[wd]; if (y && y[1] > 24 && t < d + (y[1] - 24) * HOUR) return [d + (y[0] - 24) * HOUR, d + (y[1] - 24) * HOUR]; return s && t < d + s[1] * HOUR ? [d + s[0] * HOUR, d + s[1] * HOUR] : null; }
  /** Bedtime and waking, moved by age, habit and an early shift tomorrow. */
  night(p: Person, t: GameTime): { bed: GameTime; wake: GameTime } {
    const h = dateOf(t).hours, d = Math.floor(t / DAY) * DAY - (h < 12 ? DAY : 0), age = this.m.age(p), ko = this.m.sim.plan.lang === 'ko', late = (hash(p.id, 'owl') - 0.5) * 2.2;
    let bed = age < 7 ? 20.3 : age < 13 ? 21.5 : age > 68 ? 21.6 + late * 0.4 : (ko ? 23.6 : 22.9) + late, wake = age < 13 ? 7 : age > 68 ? 5.6 + hash(p.id, 'lark') : 7.1 + late * 0.6 + (dateOf(d + DAY).weekday > 4 ? 1 : 0);
    const next = p.job?.shifts[dateOf(d + DAY).weekday], today = p.job?.shifts[dateOf(d).weekday]; if (next) { const need = next[0] - 1.1 - (p.job ? (dist(this.centre(this.home(p) ?? p.job.place), this.centre(p.job.place)) * 1.35) / WALK / HOUR : 0); if (need < wake) { wake = need; bed = Math.min(bed, need + 24 - 7.2); } } if (today && today[1] > bed - 1) { bed = today[1] + 1.2; wake = Math.max(wake, bed + 7 - 24); }
    return { bed: d + bed * HOUR, wake: d + (24 + wake) * HOUR };
  }
  busy(p: Person, t: GameTime): boolean { const s = this.shift(p, t); return (!!s && t >= s[0] - 20 * MINUTE && t < s[1]) || this.schoolDay(p, t) !== null || (t >= this.night(p, t).bed && t < this.night(p, t).wake); }
  private schoolDay(p: Person, t: GameTime): [GameTime, GameTime] | null {
    const age = this.m.age(p); if (p.job || age < 3 || age >= 18.5) return null; const c = dateOf(t), ko = this.m.sim.plan.lang === 'ko'; if (c.weekday > 4 || holidayOn(t, this.m.sim.city) || (ko ? c.month === 1 || c.month === 8 : c.month === 7 || c.month === 8)) return null;
    const d = Math.floor(t / DAY) * DAY, a = 8.5, b = age < 6 ? 16 : ko ? (age < 13 ? 14.7 : 16.5) : c.weekday === 2 ? 11.8 : 16.5; return t < d + b * HOUR ? [d + a * HOUR, d + b * HOUR] : null;
  }

  /** The one decision: every wish is weighed, the strongest wins. */
  decide(p: Person): Intent {
    const { m } = this, { sim } = m, now = sim.now, c = dateOf(now), h = c.hours, day = c.day, ko = sim.plan.lang === 'ko', age = m.age(p), home = this.home(p), t = p.temper, n = p.needs, w: Wish[] = [], day0 = day * DAY, off = c.weekday > 4 || !!holidayOn(now, sim.city), mind = m.mind(p.id);
    const r = (k: string) => hash(p.id, day, k), mins = (x: number) => now + x * MINUTE, add = (why: ConceptId, act: string, place: PlaceId | null, until: GameTime, rank: number, others?: PersonId[]) => { if (place || !home) w.push({ why, act, place, until: Math.max(until, now + 5 * MINUTE), rank, ...(others ? { with: others } : {}) }); };
    const night = this.night(p, now), shift = this.shift(p, now), school = this.schoolDay(p, now), ill = sim.service('body').ill(p.id), house = p.household ? sim.households.get(p.household)?.members ?? [] : [];
    const usual = this.slot(p, now)?.it;
    // Rest at home is always possible.
    add('act.rest', age < 12 ? 'play' : r(`tv${Math.floor(h)}`) < 0.5 ? 'watch' : 'sit', home, mins(25 + r(`r${Math.floor(h)}`) * 40), 0.25 + (1 - n.rested) * 0.2);
    // Sleep, and naps for the very old and very young.
    if (!usual && now >= night.bed && now < night.wake) add('act.sleep', 'sleep', home, night.wake, 0.86 + (1 - n.rested) * 0.1); else if (n.rested < 0.12) add('act.sleep', 'sleep', home, mins(180), 0.9); else if (!usual && (age < 4 || age > 74) && h > 13 && h < 14.5) add('act.sleep', 'sleep', home, day0 + 14.7 * HOUR, 0.5);
    if (ill) { add('feeling.sick', 'sleep', home, mins(150), 0.93); if (h > 9 && h < 18 && r('doc') < 0.5) add('feeling.sick', 'sit', this.open(p, ['clinic', 'pharmacy', 'hospital'], 'doc'), mins(30), r(`d${Math.floor(h)}`) < 0.25 ? 0.95 : 0); }
    if (usual) { const u = usual.why, duty = /work|study|sleep|school/.test(u) || /wedding|funeral|birthday|ceremony/.test(u) || usual.rank > 0.85; if (!(ill && /work|study/.test(u))) w.push({ why: u, act: usual.act, place: usual.place ?? null, until: usual.until, rank: duty ? 0.85 : u === 'act.eat' ? 0.73 : 0.5, ...(usual.with ? { with: usual.with } : {}) }); }
    if (age < 3) return this.pick(p, w);
    // Duties.
    if (!usual && shift && !ill) {
      const [a, b] = shift, food = ['restaurant', 'cafe', 'bakery', 'bar', 'convenience'].includes(sim.place(p.job!.place).kind), lunch = day0 + (ko ? 12 : 12.3 + r('l') * 0.5) * HOUR;
      if (now >= a - this.away(p, p.job!.place) - 8 * MINUTE) { const until = !food && lunch > now + 10 * MINUTE && lunch < b - 1.5 * HOUR ? lunch : b; add('act.work', 'work', p.job!.place, until, 0.82); }
      if (!food && now >= lunch - 5 * MINUTE && now < lunch + 50 * MINUTE && b - a > 6 * HOUR) add('act.eat', 'table', p.money > 0 && r('pack') < 0.6 ? this.open(p, ['restaurant', 'cafe', 'bakery'], `lunch${c.weekday}`) ?? p.job!.place : p.job!.place, lunch + 55 * MINUTE, 0.9);
    }
    if (usual) { /* their day already has school in it */ } else if (school) { const s = age < 6 ? this.usual(p, 'nursery')[0] ?? this.usual(p, 'school')[0] : this.usual(p, 'school')[0]; if (s && now >= school[0] - this.away(p, s) - 6 * MINUTE) add('act.study', 'study', s, school[1], 0.84); }
    else if (age >= 7 && age < 18 && !off && h > 14 && h < (age > 13 ? 21 : 18) && ko && r('hagwon') < 0.6) add('act.study', 'study', this.open(p, ['library', 'school'], 'hagwon') ?? home, day0 + (age > 13 ? 20.5 : 17.5) * HOUR, 0.6);
    // Walking a small child there and back.
    const small = !usual && age > 18 && !shift && home ? house.map(k => sim.people.get(k)).find(q => !!q && q.died === undefined && m.age(q) >= 3 && m.age(q) < 8 && !!this.schoolDay(q, now)) : undefined;
    if (small) { const kid = small, s = this.schoolDay(kid, now)!, at = m.age(kid) < 6 ? this.usual(kid, 'nursery')[0] ?? this.usual(kid, 'school')[0] : this.usual(kid, 'school')[0], first = house.find(x => { const q = sim.people.get(x); return !!q && x !== PLAYER && m.age(q) > 18 && !this.shift(q, now); }); if (at && first === p.id) { const go = this.away(p, at) + 6 * MINUTE; if (now >= s[0] - go && now < s[0]) add('act.show_way', 'stand', at, s[0] + 6 * MINUTE, 0.83, [kid.id]); else if (now >= s[1] - go) add('act.show_way', 'stand', at, s[1] + 5 * MINUTE, 0.83, [kid.id]); } }
    // Promises to meet.
    for (const g of m.pledges) if (g.state === 'open' && g.kind === 'meet' && g.place && (g.by === p.id || g.to === p.id) && now < g.due + HOUR && now >= g.due - this.away(p, g.place) - 6 * MINUTE) { const o = g.by === p.id ? g.to : g.by; add(g.what.pred, g.what.pred === 'act.eat' || g.what.pred === 'act.drink' ? 'table' : 'stand', g.place, now < g.due ? g.due + 5 * MINUTE : g.due + HOUR, 0.88, [o]); }
    // Meals. A household sits down together.
    const table = day0 + ((ko ? 18.4 : 19.4) + hash(p.household ?? p.id, 'dinner') * 0.9) * HOUR;
    if (!usual && h > 5 && h < 10 && now >= night.wake && now < night.wake + 45 * MINUTE) add('act.eat', 'table', !ko && house[0] === p.id && r('bread') < 0.6 ? this.open(p, ['bakery'], 'bread') ?? home : home, now + 22 * MINUTE, 0.62 + (1 - n.fed) * 0.25);
    if (!usual && !shift && !school && h > (ko ? 11.8 : 12.2) && h < 13.8) add('act.eat', 'table', off && r('out') < 0.3 ? this.open(p, ['restaurant', 'cafe'], `sun${day}`) ?? home : home, mins(45), 0.6 + (1 - n.fed) * 0.25);
    if (!usual && now >= table - 5 * MINUTE && now < table + 50 * MINUTE) { const out = age > 18 && r('dine') < (off ? 0.22 : 0.1) && p.money > 0; add('act.eat', 'table', out ? this.open(p, ['restaurant', 'cafe'], `eat${day}`) ?? home : home, table + 55 * MINUTE, 0.74, house.filter(x => x !== p.id)); }
    if (n.fed < 0.25) add('act.eat', 'table', h > 8 && h < 21 && p.place !== home ? this.open(p, ['convenience', 'bakery', 'restaurant', 'cafe'], `h${Math.floor(h)}`) ?? home : home, mins(25), 0.78 + (0.25 - n.fed));
    // What is on their mind.
    if (h > 7.5 && h < 21.5 && age > 6) for (const g of mind.goals) { const q = sim.people.get(g.who); if (!q || q.died !== undefined || (g.kind === 'tell' && age < 12)) continue; const at = q.id === PLAYER || q.place === null ? null : q.place, asleep = m.asleep(q); if (asleep || (at && at !== p.place && sim.place(at).kind === 'home' && m.view(p.id, q.id).known < 0.35)) continue; const why = GOAL[g.kind]; if (at) add(why, 'stand', at, now + this.away(p, at) + 20 * MINUTE, 0.42 + g.urge * 0.36 + n.company * -0.05, [q.id]); }
    // Free time, by temper, body and season. The choice holds for the hour.
    if (!usual && h > 5.5 && h < 24 && age >= 6 && (age > 14 || h < 19)) {
      const slot = Math.floor(h / 1.5), z = (k: string) => 0.2 + r(`${k}${slot}`) * 0.4, warm = c.season === 'summer' || c.season === 'spring', dark = h > 19.5 || h < 6, lonely = (1 - n.company) * 0.16, grown = age > 19, span = mins(35 + r(`s${slot}`) * 60), rich = p.money > (ko ? 30000 : 3000) ? 0 : -0.15;
      const go = (why: ConceptId, act: string, kinds: PlaceKind[], rank: number) => { if (rank > 0.3) add(why, act, this.open(p, kinds, `${slot}${day}`), span, rank); };
      if (!dark) go('act.walk', 'stand', ['park', 'square', 'wild', 'garden'], z('walk') + (warm ? 0.05 : -0.1) + (age > 60 && h < 9 && ko ? 0.2 : 0) + (off ? 0.05 : 0));
      if (age < 14) go('act.play', 'play', ['playground', 'park', 'square'], z('play') + 0.22);
      if (grown) { go('act.drink', 'sit', ['cafe'], z('cafe') + lonely + rich + (!ko && h < 10 ? 0.08 : 0) - (h > 20 ? 0.3 : 0)); if (h > 17.5) go('act.drink', 'sit', ['bar'], z('bar') + lonely + rich - t.formal * 0.05 + (c.weekday === 4 || c.weekday === 5 ? 0.12 : 0) - (age > 70 ? 0.15 : 0)); if (h > 8 && h < 20) go('act.shop', 'shelf', ['grocer', 'market', 'convenience'], (hash(p.household ?? p.id, day, 'shop') < 0.45 && house.filter(x => x !== PLAYER)[Math.floor(hash(p.household ?? p.id, day) * house.length)] === p.id && hash(p.id, day, 'shopat') * 12 + 8 < h ? 0.62 : z('shop') - 0.08) + (c.weekday === 5 ? 0.06 : 0)); }
      go('act.wash', 'wash', ['bath'], z('bath') + (1 - n.clean) * 0.25 - 0.06 + (c.weekday === 6 ? 0.1 : 0)); go('act.exercise', 'play', ['gym'], z('gym') - 0.12 - (age > 65 ? 0.2 : 0)); go('act.read', 'sit', ['library', 'books'], z('read') - 0.1 + t.calm * 0.06 + t.curious * 0.06); if (h > 17 || off) go('act.watch', 'watch', ['cinema', 'museum'], z('film') - 0.12 + rich);
      if (c.weekday === 6 && h > 9 && h < 12) go('act.pray', 'pray', ['worship'], hash(p.id, 'faith') < (ko ? 0.28 : 0.12) + (age > 65 ? 0.2 : 0) ? 0.75 : 0);
      // Company: call on somebody they like, best when both are free.
      if (h > 10 && h < 20 && n.company < 0.75) { const friends = [...m.bonds(p.id)].filter(([id, k]) => id !== PLAYER && m.alive(id) && !house.includes(id) && k.some(x => x !== 'ex' && x !== 'neighbour' && x !== 'boss') && !m.sore(p.id, id)); if (friends.length) { const [f] = friends[Math.floor(r(`f${slot}`) * friends.length)], q = sim.person(f); if (q.place && !m.asleep(q) && !this.busy(q, now)) add('act.visit', 'sit', q.place, span, z('visit') + 0.1 + lonely + m.view(p.id, f).like * 0.1, [f]); } }
    }
    return this.pick(p, w);
  }
  private pick(p: Person, w: Wish[]): Intent {
    const now = this.m.sim.now, sore = this.m.mind(p.id).sore, foes = new Set<PlaceId>(); for (const [id, g] of Object.entries(sore) as [PersonId, { heat: number }][]) { const at = this.m.sim.people.get(id)?.place; if (at && g.heat > 0.3) foes.add(at); }
    let b = w[0]; for (const x of w) { if (x.place && foes.has(x.place) && x.rank < 0.7 && !x.with?.length) x.rank -= 0.25; if (x.rank > b.rank) b = x; }
    if (!b) b = { why: 'act.rest', act: 'stand', place: p.place, until: now + 30 * MINUTE, rank: 0 };
    return { why: b.why, act: b.act, from: now, until: b.until, rank: clamp(b.rank), ...(b.place ? { place: b.place } : {}), ...(b.with ? { with: b.with } : {}) };
  }
}
export const GOAL: Record<GoalKind, ConceptId> = { confront: 'act.quarrel', apologize: 'act.apologize', repay: 'act.repay', thank: 'act.thank', visit: 'act.visit', tell: 'act.talk', court: 'act.court', comfort: 'act.comfort', welcome: 'act.visit', invite: 'act.invite', ask_after: 'act.visit' };
