import { DAY, dateOf, dist, holidayOn, HOUR, PLAYER, Rng, type ConceptId, type Intent, type Person, type PersonId, type Place, type PlaceId, type PlaceKind } from '../../core';
import { FAMILY_DAYS, type Town } from './town';

/** One stretch of a day, in hours. */
interface Block { a: number; b: number; why: ConceptId; act: string; place: PlaceId | null; with?: PersonId[]; rank: number }
type Free = Omit<Block, 'a' | 'b'> & { len: number; w: number };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };

/** Turns a person's life into a day. Pure: it reads the town and draws from the person and the date, so two people who mean to meet agree on when and where. */
export class Agendas {
  private made = new Map<string, Intent[]>(); private stamp = ''; private usual = new Map<string, PlaceId | null>();
  constructor(readonly town: Town) {}
  private rng(...k: (string | number)[]): Rng { return Rng.of(`${this.town.sim.seed}/${k.join('/')}`); }

  // ---------- the usual places ----------
  /** One of the four nearest, chosen once and kept: this is how people come to know a face. */
  haunt(p: Person, kind: string): PlaceId | null {
    const home = this.town.homeOf(p), key = `${p.id}|${kind}|${home}`; let r = this.usual.get(key); if (r !== undefined) return r;
    const near = [...this.nearby(kind as PlaceKind, home)].sort((a, b) => hash(`${a}!`) - hash(`${b}!`)), h = hash(key); // Some rooms are always full and some never: people go where people go.
    r = near[Math.min(near.length - 1, Math.floor((kind === 'restaurant' ? h * h * h : h * h) * 4))] ?? null; this.usual.set(key, r); return r;
  }
  private round = new Map<string, PlaceId[]>();
  /** The four nearest of a kind to a building; worked out once. */
  private nearby(kind: PlaceKind, home: PlaceId | null): PlaceId[] {
    const at = home ? this.town.sim.place(home).building ?? home : '-', key = `${kind}|${at}`; let r = this.round.get(key); if (r) return r; const l = this.town.kind(kind), o = home ? this.town.spot(home) : { x: 0, y: 0, z: 0 }, best: { id: PlaceId; d: number }[] = [];
    for (const q of l) { const s = this.town.spot(q.id), d = (s.x - o.x) ** 2 + (s.z - o.z) ** 2; if (best.length === 4 && d >= best[3].d) continue; let i = best.length; while (i > 0 && best[i - 1].d > d) i--; best.splice(i, 0, { id: q.id, d }); if (best.length > 4) best.pop(); } r = best.map(b => b.id); this.round.set(key, r); return r;
  }
  private opens(place: PlaceId | null, day: number, a: number, b: number): boolean { return !!place && this.town.open(place, day * DAY + a * HOUR) && this.town.open(place, day * DAY + (b - 0.05) * HOUR); }
  /** Shift on this weekday, if any and if it is not a holiday. */
  private shift(p: Person, day: number): [number, number] | null { const s = p.job?.shifts[((day % 7) + 7) % 7]; return s && !this.town.offToday(p, day * DAY + 1) ? s : null; }

  // ---------- agreements between people ----------
  /** The household this one eats with today, when they go to see the grandparents. */
  visits(hid: string, day: number): PlaceId | null {
    const { town } = this, h = town.sim.households.get(hid as `h:${string}`); if (!h?.home || h.members.includes(PLAYER)) return null; const t = day * DAY + 12 * HOUR, wd = dateOf(t).weekday, feast = holidayOn(t, town.sim.city), big = !!feast && FAMILY_DAYS.has(feast.id); if (!big && wd !== 6) return null;
    const r = this.rng('visit', hid, day); if (!big && !r.chance(town.ko ? 0.28 : 0.38)) return null;
    const hosts = h.members.filter(m => town.age(town.sim.person(m)) > 20).flatMap(m => town.parents(m)).map(id => town.sim.people.get(id)!).filter(e => e && town.here(e.id) && e.household && e.household !== hid && e.id !== PLAYER); if (!hosts.length) return null;
    return town.homeOf(hosts[big && town.ko ? 0 : Math.floor(r.next() * hosts.length)]);
  }
  /** Do these two see each other tonight? The same answer whoever asks. */
  meets(a: PersonId, b: PersonId, day: number): { from: number; until: number; place: PlaceId } | null {
    if (a > b) [a, b] = [b, a]; const wd = ((day % 7) + 7) % 7, r = this.rng('meet', a, b, day), { sim } = this.town, p = sim.person(a), q = sim.person(b), age = Math.min(this.town.age(p), this.town.age(q)), late = wd === 4 || wd === 5; if (!r.chance(late || wd === 6 ? 0.2 : 0.07) || age < 8) return null;
    const noon = wd > 4 && r.chance(0.6), from = noon ? r.pick([14.5, 15, 15.5]) : this.town.ko ? r.pick([19.5, 20]) : r.pick([18.5, 19, 20.5]), until = from + (noon ? 1.75 : age < 18 ? 1 : late ? 3 : 2); if (!noon && age < 14) return null;
    for (const x of [p, q]) for (const [d, off] of [[day, 0], [day - 1, 24]] as const) { const s = this.shift(x, d); if (s && s[0] - off < until + 0.5 && s[1] - off > from - 0.5) return null; }
    const kinds: PlaceKind[] = age < 18 ? ['playground', 'park', 'convenience', 'library', 'cafe'] : noon ? ['cafe', 'park', 'cinema', 'museum', 'cafe'] : ['bar', 'restaurant', 'bar', 'cafe'], place = r.shuffle(kinds).map(k => this.haunt(p, k)).find(x => this.opens(x, day, from, until)); return place ? { from, until, place } : null;
  }

  // ---------- a whole day ----------
  day(who: PersonId, day: number): Intent[] {
    const stamp = `${this.town.version}`; if (stamp !== this.stamp || this.made.size > 6000) { this.made.clear(); this.stamp = stamp; if (this.usual.size > 20000) this.usual.clear(); } const p = this.town.sim.person(who), key = `${who}|${day}|${p.job?.place ?? ''}|${p.household ?? ''}`; let r = this.made.get(key); if (!r) { const was = this.town.asOf; this.town.asOf = day * DAY + 12 * HOUR; try { this.made.set(key, (r = this.make(p, day))); } finally { this.town.asOf = was; } } return r;
  }
  /** Who was poorly when their day was planned. Kept in the save: their health has changed since, the plan has not. */
  private poorly = new Map<string, boolean>();
  private unwell(p: Person, day: number): boolean { const k = `${p.id}|${day}`; let u = this.poorly.get(k); if (u === undefined) this.poorly.set(k, (u = p.needs.health < 0.55)); return u; }
  save(): string[] { const today = Math.floor(this.town.sim.now / DAY), out: string[] = []; for (const [k, u] of this.poorly) { const [id, d] = k.split('|'), p = this.town.sim.people.get(id as PersonId); if (!p || +d < today - 1) { this.poorly.delete(k); continue; } if (u !== p.needs.health < 0.55) out.push(`${k}|${u ? 1 : 0}`); } return out; }
  load(l: string[]): void { this.poorly.clear(); this.made.clear(); for (const x of l) { const i = x.lastIndexOf('|'); this.poorly.set(x.slice(0, i), x.endsWith('1')); } }
  private carer(p: Person): Person | null { const l = this.town.family(p).filter(x => x !== p && this.town.age(x) >= 17); return l.find(x => !x.job) ?? l.sort((a, b) => (a.job!.shifts.filter(Boolean).length - b.job!.shifts.filter(Boolean).length) || (a.id < b.id ? -1 : 1))[0] ?? null; }
  private make(p: Person, day: number): Intent[] {
    const { town } = this, { ko, sim } = town, home = town.homeOf(p), age = town.age(p), r = this.rng(p.id, day), wd = ((day % 7) + 7) % 7, noonT = day * DAY + 12 * HOUR, feast = holidayOn(noonT, sim.city), big = !!feast && FAMILY_DAYS.has(feast.id), family = town.family(p), fixed: Block[] = [];
    // Small children live the day of whoever looks after them.
    const nursery = age < 5 ? town.school(p) : null, carer = age < 7 ? this.carer(p) : null, schoolDay = wd < 5 && !feast;
    const add = (a: number, b: number, why: ConceptId, act: string, place: PlaceId | null, rank: number, w?: PersonId[]) => { for (const f of fixed) if (a < f.b && b > f.a) { if (f.a - a >= b - f.b) b = Math.min(b, f.a); else a = Math.max(a, f.b); } if (b - a > 0.2) fixed.push({ a, b, why, act, place, rank, ...(w?.length ? { with: w } : {}) }); };

    // What cannot move: ceremonies, work, school
    for (const g of town.gatherings) if (g.guests.includes(p.id) || g.for.includes(p.id)) { const a = g.from / HOUR - day * 24, b = g.until / HOUR - day * 24; if (a >= 0 && a < 24) add(a, Math.min(24, b), g.kind === 'funeral' ? 'event.funeral' : g.kind === 'wedding' ? 'event.wedding' : 'event.first_birthday', g.kind === 'funeral' ? 'mourn' : 'celebrate', g.place, 0.98, g.for.filter(x => x !== p.id && town.here(x))); }
    const today = this.shift(p, day), before = this.shift(p, day - 1), after = this.shift(p, day + 1), job = p.job?.place ?? null; let workEnd = 0, firstWork = 99;
    if (before && before[1] > 24) { add(0, before[1] - 24, 'act.work', 'work', job, 0.9); }
    if (today) {
      const [a, z] = today, b = Math.min(24, z); firstWork = a; workEnd = b;
      // Colleagues take lunch in turns, and whoever is by themselves at the counter eats there.
      const crew = town.holders(job!).filter(x => x.id !== PLAYER).sort((x, y) => (x.id < y.id ? -1 : 1)), len = ko ? 0.9 : 1.2, shifts = crew.map(x => (x === p ? today : this.shift(x, day))), on = crew.filter((_, i) => { const s = shifts[i]; return !!s && s[0] < 12.5 && s[1] > (ko ? 13.9 : 14); }), turn = on.indexOf(p), at = (ko ? 12 : 12.1) + (turn % 2 ? len : 0), alone = on.length < 2, long = b - a >= 6 && a < 11.6;
      if (long && !alone && b > at + 1) { const nearHome = home && dist(town.spot(home), town.spot(job!)) < 260, inn = this.haunt(p, r.chance(0.7) ? 'restaurant' : 'cafe'), where = nearHome && r.chance(ko ? 0.2 : 0.45) ? home : r.chance(ko ? 0.92 : 0.7) && this.opens(inn, day, at, at + len) ? inn : job; add(a, at, 'act.work', 'work', job, 0.9); add(at, at + len, 'act.lunch', 'eat', where, 0.6); add(at + len, b, 'act.work', 'work', job, 0.9); }
      else add(a, b, 'act.work', 'work', job, 0.9);
    }
    const school = age >= 0.5 && age < 18.6 ? town.school(p) : null; let schoolEnd = 0;
    if (school && schoolDay && !(p.job && today)) { const s = nursery ? [9, 16] : ko ? (age < 9 ? [8.8, 13.6] : age < 12.5 ? [8.8, 14.8] : [8.5, 16.3]) : age < 11 ? (wd === 2 ? null : [8.5, 16.5]) : wd === 2 ? [8.2, 12.2] : [8.2, 16.6]; if (s) { schoolEnd = s[1]; firstWork = Math.min(firstWork, s[0]); add(s[0], s[1], 'act.study', 'study', school, 0.9); } }
    const lessons = fixed.find(f => f.why === 'act.study'); // None on Wednesdays, on feast days, or when a wedding takes the hours.
    if (carer && !lessons) { const c = this.day(carer.id, day); return c.map(x => ({ ...x, why: x.why === 'act.work' ? 'act.play' as ConceptId : x.why, act: x.act === 'work' || x.act === 'drink' ? 'play' : x.act, with: [carer.id] })); }
    if (carer && school && lessons) { // The day of the carer with school cut into it
      const s = lessons, c = this.day(carer.id, day), out: Intent[] = []; const A = day * DAY + s.a * HOUR, Z = day * DAY + s.b * HOUR; for (const x of c) { const y = { ...x, act: x.act === 'work' || x.act === 'drink' ? 'play' : x.act, why: x.why === 'act.work' ? 'act.play' as ConceptId : x.why, with: [carer.id] }; if (x.from < A) out.push({ ...y, until: Math.min(x.until, A) }); if (x.until > Z) out.push({ ...y, from: Math.max(x.from, Z) }); } out.push({ why: 'act.study', act: 'play', place: school, from: A, until: Z, rank: 0.9 }); return out.sort((x, y) => x.from - y.from);
    }

    // Sleep
    const early = age > 62 ? 0.9 : 0, lazy = wd > 4 && !today ? (age < 30 ? 1.8 : 0.8) : 0, late = hash(`${p.id}s`) * 0.9; let wake = (age < 13 ? 7 : ko ? 6.6 : 6.7) - early + lazy + late * 0.6 + r.range(-0.15, 0.15); const way = (to: PlaceId | null) => (home && to ? (dist(town.spot(home), town.spot(to)) * 1.7) / 0.12 / 3600 : 0), trip = today ? way(job) : schoolEnd && school ? way(school) : 0; if (firstWork < 99) wake = Math.min(wake, firstWork - Math.max(ko ? 1.1 : 1.2, trip + 0.45)); wake = Math.max(0.5, wake); if (before && before[1] > 24) wake = Math.max(wake, before[1] - 24 + 7.5);
    const next = after ? after[0] : 99, asleep = (age < 9 ? 20.8 : age < 13 ? 21.7 : age < 19 ? (ko ? 23.4 : 22.6) : age > 65 ? (ko ? 21.8 : 22.4) : ko ? 23.2 : 22.8) + late * (age < 13 ? 0.3 : 0.8) + (wd === 4 || wd === 5 ? 0.6 : 0); let bed = Math.min(asleep, 23.9); if (next < 99) bed = Math.min(bed, Math.max(19.5, next + 24 - 7.4 - Math.max(1.2, way(job) + 0.45))); if (today && today[1] > bed - 0.7) bed = Math.min(24, today[1] + 0.8);
    const night = before && before[1] > 24 ? before[1] - 24 + 0.4 : 0; if (wake > night) add(night, wake, 'act.sleep', 'sleep', home, 0.95); if (bed < 24) add(bed, 24, 'act.sleep', 'sleep', home, 0.95);
    add(wake, Math.min(wake + (ko ? 0.55 : 0.6), firstWork - 0.25), 'act.breakfast', 'eat', home, 0.5);

    // Before dawn those who cook and sell fish go down to the auction.
    const sale = town.auction(day); if (sale && age > 24 && age < 72 && p.job && !(today && today[0] < sale[1] + 0.6) && /restaurateur|cook|grocer|fishmonger|shopkeeper/.test(p.job.role) && job !== sale[2] && r.chance(0.55)) { const w = fixed.find(f => f.why === 'act.sleep' && f.a < 1); if (w) { w.b = Math.min(w.b, sale[0] - 0.3); add(sale[0], sale[1], 'act.bid', 'browse', sale[2], 0.8); } }
    if (today && today[0] < 5.5 && workEnd < 15) add(workEnd + 1.2, workEnd + 3, 'act.sleep', 'sleep', home, 0.7); // Those who rise for the market lie down after lunch.

    // The family: school run, Sunday table, supper
    const small = family.filter(c => { const a = town.age(c); return a >= 0.5 && a < 9 && c !== p; }).filter(c => this.carer(c) === p), kids = small.filter(c => town.school(c));
    if (age >= 17 && kids.length && schoolDay && !(wd === 2 && !ko)) { const s = town.school(kids[0])!, out = ko ? (town.age(kids[0]) < 5 ? 16 : 13.6) : 16.5; add(8.2, 8.7, 'act.take_to_school', 'walk', s, 0.8, kids.map(k => k.id)); add(out - 0.25, out + 0.2, 'act.fetch_from_school', 'wait', s, 0.85); add(out + 0.2, out + 1.2, 'act.play', 'watch', this.haunt(kids[0], 'playground') ?? this.haunt(kids[0], 'park') ?? home, 0.5, kids.map(k => k.id)); }
    const table = p.household ? this.visits(p.household, day) : null, host = home && [...town.sim.households.values()].length ? this.hosts(home, day) : false;
    if (table) add(big ? 10.5 : 11.8, big ? 16.5 : 15, big ? 'event.holiday' : 'act.visit', 'eat', table, 0.8, family.filter(f => f !== p).map(f => f.id)); else if (host) { add(9.5, 11.8, 'act.cook', 'cook', home, 0.7); add(11.8, big ? 16.5 : 15, big ? 'event.holiday' : 'act.host', 'eat', home, 0.8); }
    for (const b of town.bonds.who(p.id, 'friend').sort()) { if (b === PLAYER || !town.here(b)) continue; const m = this.meets(p.id, b, day); if (m && !fixed.some(f => f.a < m.until && f.b > m.from)) { add(m.from, m.until, 'act.meet_friend', this.actAt(m.place), m.place, 0.7, [b]); } }
    const sup = ko ? 18.6 : 19.6, hh = hash(p.household ?? p.id) * 0.6, cook = family.filter(f => town.age(f) > 17).sort((a, b) => hash(a.id + wd) - hash(b.id + wd))[0], inn = this.haunt(p, 'restaurant'), treat = this.rng('dine', p.household ?? p.id, day), eve = wd === 4 || wd === 5, goes = treat.chance(family.length < 2 ? (ko ? 0.42 : 0.24) : eve ? 0.3 : ko ? 0.15 : 0.12), table2 = family.length < 2 ? inn : this.haunt(family.reduce((x, y) => (x.id < y.id ? x : y)), 'restaurant'), out = goes && this.opens(table2, day, sup + hh, sup + hh + 0.8) ? table2 : null; if (cook === p && !out) add(sup + hh - 0.7, sup + hh, 'act.cook', 'cook', home, 0.55); add(sup + hh, sup + hh + (ko ? 0.7 : 1), 'act.supper', 'eat', out ?? home, 0.65, family.filter(f => f !== p).map(f => f.id)); if (!today && !schoolEnd) add(ko ? 12.2 : 12.4, ko ? 13 : 13.5, 'act.lunch', 'eat', r.chance(age > 60 ? 0.45 : 0.32) && this.opens(inn, day, 12.2, 13.5) ? inn : home, 0.5);

    // Everything between
    fixed.sort((x, y) => x.a - y.a); const blocks: Block[] = []; let t = 0; for (const f of [...fixed, { a: 24, b: 24 } as Block]) { let guard = 0; while (f.a - t > 0.01 && guard++ < 12) { const gap = f.a - t, x = gap < 0.7 ? { why: 'act.rest' as ConceptId, act: 'sit', place: home, rank: 0.2, len: gap, w: 1 } : this.pastime(p, day, t, gap, r, blocks, { age, wd, today: !!today || !!schoolEnd, family, home, feast: !!feast }); const b = gap - x.len < 0.5 ? f.a : t + x.len; blocks.push({ a: t, b, why: x.why, act: x.act, place: x.place, rank: x.rank, ...(x.with?.length ? { with: x.with } : {}) }); t = b; } if (f.b > f.a) blocks.push(f); t = Math.max(t, f.b); } void workEnd;
    const list: Intent[] = []; for (const b of blocks) { const last = list[list.length - 1], from = last ? last.until : day * DAY, until = day * DAY + Math.round(b.b * HOUR); if (last && last.why === b.why && last.place === (b.place ?? undefined)) { last.until = until; continue; } if (until <= from) continue; list.push({ why: b.why, act: b.act, ...(b.place ? { place: b.place } : {}), ...(b.with ? { with: b.with } : {}), from, until, rank: b.rank }); } return list;
  }
  private hostDays = new Map<number, Set<PlaceId>>(); private hostStamp = -1;
  private hosts(home: PlaceId, day: number): boolean { if (this.hostStamp !== this.town.version) { this.hostDays.clear(); this.hostStamp = this.town.version; } let s = this.hostDays.get(day); if (!s) { s = new Set(); for (const h of this.town.sim.households.keys()) { const v = this.visits(h, day); if (v) s.add(v); } this.hostDays.set(day, s); if (this.hostDays.size > 9) this.hostDays.delete(this.hostDays.keys().next().value!); } return s.has(home); }
  private actAt(id: PlaceId): string { const k = this.town.sim.place(id).kind; return k === 'bar' || k === 'cafe' ? 'drink' : k === 'restaurant' ? 'eat' : k === 'cinema' || k === 'museum' ? 'watch' : k === 'library' ? 'read' : k === 'playground' ? 'play' : 'stroll'; }

  /** What someone does with an hour of their own: depends on age, temper, what they like, what is open. */
  private pastime(p: Person, day: number, t: number, gap: number, r: Rng, done: Block[], c: { age: number; wd: number; today: boolean; family: Person[]; home: PlaceId | null; feast: boolean }): Free {
    const { town } = this, { ko, sim } = town, T = p.temper, l: Free[] = [], spring = dateOf(day * DAY).season, mild = spring === 'winter' ? 0.4 : spring === 'summer' ? 1.4 : 1, likes = (x: string) => (p.likes.includes(x as ConceptId) ? 2.5 : 1), kidsHere = c.family.filter(f => f !== p && town.age(f) < 12 && town.age(f) > 5).map(f => f.id);
    const go = (kind: string, why: ConceptId, act: string, len: number, w: number, w2?: PersonId[]) => { const n = Math.min(len, gap), place = this.haunt(p, kind); if (w <= 0 || !place || done.some(d => d.why === why) || !this.opens(place, day, t, t + n)) return; l.push({ why, act, place, len: n, w, rank: 0.35, ...(w2?.length ? { with: w2 } : {}) }); };
    const stay = (why: ConceptId, act: string, len: number, w: number) => l.push({ why, act, place: c.home, len: Math.min(len, gap), w, rank: 0.25 }); const dayTime = t > 7 && t < 19.5, eve = t >= 18;
    if (c.age < 13) { go('playground', 'act.play', 'play', 1.5, dayTime ? 4 * mild : 0); go('park', 'act.play', 'play', 1.5, dayTime ? 2.5 * mild : 0); go('library', 'act.read', 'read', 1, dayTime ? 1 * likes('act.read') : 0); go('square', 'act.play', 'play', 1.2, dayTime ? 1.5 * mild : 0); go('convenience', 'act.snack', 'eat', 0.4, ko && dayTime && c.age > 8 ? 1.2 : 0); stay('act.homework', 'read', 1, c.today ? 2 : 0.6); stay('act.play', 'play', 1.3, 2.5); }
    else if (c.age < 19) { go('library', 'act.study', 'read', ko ? 2.2 : 1.3, ko ? (c.wd < 5 ? 4 : 2) : 1.2); go('convenience', 'act.snack', 'eat', 0.5, 1.6); go('cafe', 'act.drink', 'drink', 1, 1.2); go('park', 'act.stroll', 'stroll', 1, 1.8 * mild); go('gym', 'act.exercise', 'exercise', 1.3, 1); go('square', 'act.stroll', 'stroll', 1, 1.2 * mild); go('books', 'act.shop', 'browse', 0.5, 0.6 * likes('act.read')); stay('act.homework', 'read', 1.3, c.today ? 3 : 1); stay('act.rest', 'sit', 1, 2.2); }
    else {
      const old = c.age > 64, busy = kidsHere.length && !eve ? kidsHere : undefined, buyer = hash(p.id + c.wd) < 0.5;
      go('grocer', 'act.shop', 'shop', 0.5, buyer ? 1.8 : 0.4); const rush = (t > 9 && t < 12.2) || (t > 16.2 && t < 19) ? 2.6 : 0.8; go('market', 'act.shop', 'shop', 0.8, (c.wd === 5 ? 5 : old ? 4 : 2) * (dayTime ? rush : 0) * likes('act.cook'), busy); go('bakery', 'act.shop', 'shop', 0.3, ko ? 0.4 : t < 12.5 || (t > 16.5 && t < 19.5) ? 2.6 : 0.6); go('convenience', 'act.shop', 'shop', 0.25, 0.7);
      go('cafe', 'act.drink', 'drink', 0.9, 1.3 + T.warm * 0.5 + (old ? 0.6 : 0)); go('bar', 'act.drink', 'drink', 1.6, t > 17.5 && c.age < 74 ? 0.9 + T.warm * 0.4 - T.calm * 0.3 + (c.wd === 4 || c.wd === 5 ? 1 : 0) - (kidsHere.length ? 0.6 : 0) : 0); go('bath', 'act.bathe', 'wash', 1.4, ko ? (old ? 0.9 : 0.35) : 0); go('gym', 'act.exercise', 'exercise', 1.2, c.age < 60 ? 0.8 : 0.1);
      go('park', 'act.stroll', 'stroll', 0.9, (dayTime ? 1.7 : 0.4) * mild * (old ? 1.5 : 1), busy); go('garden', 'act.garden', 'tend', 1.4, dayTime ? 0.5 * mild * likes('act.garden') * (old ? 1.6 : 1) : 0); go('square', 'act.stroll', 'sit', 0.8, dayTime ? (old ? 2.2 : 0.8) * mild : 0.3); go('wild', 'act.hike', 'stroll', 1.6, dayTime && c.wd > 4 ? 0.9 * mild * likes('act.hike') : dayTime && old ? 0.4 * mild : 0, busy); go('port', 'act.fish', 'fish', 2, dayTime ? 0.25 * likes('act.fish') * (likes('act.fish') > 1 ? 3 : 0) : 0);
      go('library', 'act.read', 'read', 1.2, 0.35 * likes('act.read') * (1 + T.curious * 0.4)); go('books', 'act.shop', 'browse', 0.5, 0.25 * likes('act.read')); go('museum', 'act.look', 'watch', 1.2, c.wd > 4 ? 0.5 + T.curious * 0.4 : 0.1); go('cinema', 'act.watch_film', 'watch', 2, eve && t < 21 ? 0.35 * likes('topic.film') : 0.1); go('worship', 'act.pray', 'pray', 1, c.wd === 6 && t < 12 ? (old ? 2.2 : 0.4) : 0.08); go('hairdresser', 'act.haircut', 'sit', 0.8, 0.12); go('laundry', 'act.launder', 'wait', 0.7, 0.2); go('clothes', 'act.shop', 'browse', 0.5, c.wd > 4 ? 0.5 : 0.12); go('florist', 'act.shop', 'browse', 0.3, ko ? 0.08 : c.wd === 6 ? 0.8 : 0.2); go('pharmacy', 'act.shop', 'shop', 0.3, old ? 0.5 : 0.1); go('hospital', 'act.see_doctor', 'wait', 1, this.unwell(p, day) && dayTime ? 1.4 : old && dayTime ? 0.12 : 0);
      const lonely = town.bonds.of(p.id).filter(b => (b.kind === 'friend' || b.kind === 'sibling' || (b.kind === 'parent' && c.age > 60)) && b.b !== PLAYER && town.here(b.b)); if (lonely.length && gap > 1) { const b = r.pick(lonely).b, h = town.homeOf(sim.person(b)); if (h && h !== c.home && t > 9 && t < 21 && !done.some(d => d.why === 'act.visit')) l.push({ why: 'act.visit', act: 'talk', place: h, with: [b], len: Math.min(1.4, gap), w: 0.5 + T.warm * 0.35 + (old ? 0.4 : 0), rank: 0.4 }); }
      stay('act.rest', 'sit', 1, eve ? 3 : 1.3); stay('act.watch_tv', 'watch', 1.4, eve ? 3 : old ? 1.6 : 0.5); stay('act.clean', 'clean', 0.7, dayTime && !done.some(d => d.why === 'act.clean') ? 1.4 : 0.1); stay('act.read', 'read', 0.9, 0.6 * likes('act.read')); if (kidsHere.length) stay('act.play', 'play', 0.8, 1.4);
    }
    return r.weighted(l, x => x.w);
  }
}
export const concepts = (['act.sleep:sleep', 'act.breakfast:have breakfast', 'act.lunch:have lunch', 'act.supper:have supper', 'act.work:work', 'act.study:study', 'act.homework:do homework', 'act.play:play', 'act.cook:cook', 'act.rest:rest', 'act.watch_tv:watch television', 'act.watch_film:see a film', 'act.clean:clean the house', 'act.read:read', 'act.shop:shop', 'act.bid:bid at the fish auction', 'act.snack:have a snack', 'act.drink:have a drink', 'act.bathe:bathe', 'act.exercise:exercise', 'act.stroll:take a walk', 'act.hike:hike', 'act.fish:fish', 'act.garden:garden', 'act.look:look around', 'act.pray:pray', 'act.haircut:have a haircut', 'act.launder:do the laundry', 'act.see_doctor:see a doctor', 'act.visit:visit', 'act.host:have family over', 'act.meet_friend:meet a friend', 'act.take_to_school:take the children to school', 'act.fetch_from_school:fetch the children from school', 'act.live:live', 'act.marry:marry', 'act.die:die', 'act.move:move house', 'act.arrive:come to live here', 'act.leave_town:leave town', 'act.start_work:start a job', 'act.retire:retire', 'act.promote:be promoted', 'act.expect_child:expect a child', 'act.separate:separate', 'act.finish_school:finish school', 'act.take_over:take over the shop', 'event.birth:birth', 'event.wedding:wedding', 'event.funeral:funeral', 'event.first_birthday:first birthday', 'event.holiday:holiday with the family', 'quality.age:age', 'family.parent:parent', 'family.child:child', 'family.sibling:brother or sister', 'family.spouse:husband or wife', 'family.partner:partner'] as const).map(x => { const [id, en] = x.split(':'); return { id: id as ConceptId, en }; });
export type { Place };
