import { at, DAY, dateOf, dist, holidayOn, isOpen, PLAYER, Rng, toWorld, YEAR, type BondKind, type ConceptId, type GameTime, type HouseholdId, type Money, type Person, type PersonId, type Place, type PlaceId, type PlaceKind, type Sim, type Vec3 } from '../../core';
import { Bonds, addressFr, addressKo, kinOf } from './kin';
import { roleOf, shiftsFor, staffOf } from './jobs';
import type { Origin } from './names';
import { makeDress } from '../../world/streets/dress';
import type { Away, Elsewhere, Gathering, Kin, News, Pitch, State } from './types';

/** Shops that stay open on the big family holidays. */
const ALWAYS: PlaceKind[] = ['convenience', 'hospital', 'police', 'station', 'metro', 'hotel', 'worship', 'wild', 'park', 'square', 'playground', 'cinema'];
/** Shut over lunch in Clervanne. */
const NOON: PlaceKind[] = ['grocer', 'books', 'florist', 'hardware', 'clothes', 'pharmacy', 'hairdresser', 'agency', 'post', 'bank', 'library'];
/** Shops with a key. Stations, hospitals, halls and churches stay as they are. */
const LOCKS = new Set<PlaceKind>(['restaurant', 'cafe', 'bar', 'bakery', 'grocer', 'convenience', 'clothes', 'hardware', 'books', 'florist', 'pharmacy', 'hairdresser', 'agency', 'laundry', 'bank', 'post', 'workshop', 'gym', 'bath', 'museum', 'cinema', 'library', 'office']);
/** Traders with a pitch in the street, beside those in the hall. */
const STALLS = 12;
export const FAMILY_DAYS = new Set(['seollal', 'chuseok', 'noel']);
const INSTITUTIONS: PlaceKind[] = ['school', 'nursery', 'cityhall', 'post', 'bank', 'office', 'factory', 'library'];

/** Everything this folder knows about the town, with the indexes the rest of it needs. */
export class Town {
  readonly ko: boolean; readonly bonds = new Bonds(); readonly byKind = new Map<PlaceKind, Place[]>(); private spots = new Map<PlaceId, Vec3>();
  /** Opening hours as they stood when the town was made. The gazetteer changes Place.hours through the day; plans need the whole week. */ readonly week = new Map<PlaceId, Place['hours']>();
  readonly posts = new Map<PlaceId, ConceptId[]>(); readonly heads = new Map<PlaceId, PersonId | null>(); private headBase = new Map<PlaceId, PersonId | null>();
  readonly origins = new Map<PersonId, [Origin, boolean]>(); private originBase = 0; readonly apart = new Map<PersonId, Elsewhere[]>(); private apartBase = new Map<PersonId, Elsewhere[]>();
  readonly away = new Map<PersonId, Away>(); expecting: State['expecting'] = []; gatherings: Gathering[] = []; news: News[] = []; empty: State['empty'] = []; n = 0;
  /** While the town is being made, ties form without announcements. */ quiet = true;
  /** Bumped whenever somebody's days may have changed. */ version = 0;
  /** Shops with nobody to run them: to let, and their shutters stay down. */ shut = new Set<PlaceId>();
  /** Shops whose whole crew is in bed or at the hospital, and the day of it: closed until tomorrow. */ ailing = new Map<PlaceId, number>();
  /** Doors as they are found: a shop is locked until somebody is inside and it is opening time, a home nobody lives in is locked for good. Nobody is ever locked in. */
  bolt(homes = false): void {
    const { sim } = this, me = sim.player, set = (id: PlaceId, locked: boolean) => { for (const d of sim.place(id).doors) { const x = sim.doors.get(d), q = sim.plan.doors.get(d); if (x && q && q.b === id && x.locked !== locked) x.locked = locked; } };
    let mine: PlaceId | undefined; try { mine = sim.service('shop').mine()?.place; } catch { mine = undefined; }
    for (const [id] of this.posts) { const p = sim.place(id); if (!p.building || !p.hours || !LOCKS.has(p.kind)) continue; const in_ = me.place === id || me.job?.place === id, crew = !in_ && this.holders(id).some(x => x.place === id); if (!in_ && !crew && !this.ailing.has(id) && id !== mine && this.open(id, sim.now)) { const { hours, weekday, day } = dateOf(sim.now), due = this.holders(id).filter(x => { const s = x.job!.shifts[weekday]; return !!s && hours >= s[0] && hours < s[1]; }); if (due.length && due.every(x => hours > x.job!.shifts[weekday]![0] + 0.5 && (x.doing.act === 'sleep' || (x.place && sim.place(x.place).kind === 'hospital')))) this.ailing.set(id, day); } set(id, !in_ && !(crew && this.open(id, sim.now))); }
    if (!homes) return; const lived = new Set([...sim.households.values()].map(h => h.home)); for (const p of this.kind('home')) if (p.building) set(p.id, !lived.has(p.id) && me.place !== p.id);
  }
  /** The gazetteer writes the hours of every shop each morning; an empty one has none. */
  /** Just loaded: the hours on the doors have to be put right before anybody reads them. */ fresh = false;
  shutters(): void { this.fresh = false; if (this.ailing.size) { const { day, weekday } = dateOf(this.sim.now); for (const [id, d] of this.ailing) { const h = this.sim.place(id).hours; if (d !== day) this.ailing.delete(id); else if (h?.[weekday]) h[weekday] = null; } } if (!this.shut.size) return; let mine: PlaceId | undefined; try { mine = this.sim.service('shop').mine()?.place; } catch { mine = undefined; } for (const id of this.shut) { const p = this.sim.place(id); if (id === mine) { if (p.hours && !p.hours.some(Boolean)) p.hours = this.week.get(id)?.map(h => h && [h[0], h[1]]); continue; } if (!p.hours || p.hours.some(Boolean)) p.hours = Array(7).fill(null); } }
  constructor(readonly sim: Sim) {
    this.ko = sim.plan.lang === 'ko';
    for (const p of sim.plan.places.values()) { let l = this.byKind.get(p.kind); if (!l) this.byKind.set(p.kind, (l = [])); l.push(p); this.week.set(p.id, p.hours?.map(h => h && [h[0], h[1]])); const s = staffOf(p, sim.plan.lang); if (p.kind === 'market') s.push(...Array<ConceptId>(STALLS).fill('job.market_trader')); if (s.length) { this.posts.set(p.id, s); if (!p.staff.length) p.staff = [...new Set(s)].map(role => ({ role, count: s.filter(x => x === role).length })); } }
  }
  kind(k: PlaceKind): Place[] { return this.byKind.get(k) ?? []; }
  spot(id: PlaceId): Vec3 {
    let v = this.spots.get(id); if (v) return v; const p = this.sim.place(id), b = p.building ? this.sim.plan.buildings.get(p.building) : undefined, x = (p.area.x0 + p.area.x1) / 2, z = (p.area.z0 + p.area.z1) / 2;
    v = b ? { ...toWorld(b, x, z), y: b.baseY + p.floor * b.floorH } : { x, z, y: this.sim.plan.heightAt(x, z) }; this.spots.set(id, v); return v;
  }
  /** Somewhere on the floor of this place, always the same for the same person. */
  standing(id: PlaceId, who: PersonId): Vec3 {
    const p = this.sim.place(id), b = p.building ? this.sim.plan.buildings.get(p.building) : undefined, r = Rng.of(`${who}${id}`), m = 0.25, x = p.area.x0 + (p.area.x1 - p.area.x0) * r.range(m, 1 - m), z = p.area.z0 + (p.area.z1 - p.area.z0) * r.range(m, 1 - m);
    return b ? { ...toWorld(b, x, z), y: b.baseY + p.floor * b.floorH } : { x, z, y: this.sim.plan.heightAt(x, z) };
  }
  /** Set while a day is being planned, so the plan is the same at whatever hour it is worked out. */ asOf: GameTime | null = null;
  age(p: Person): number { return ((this.asOf ?? this.sim.now) - p.born) / YEAR; }
  here(id: PersonId): boolean { const p = this.sim.people.get(id); return !!p && p.died === undefined && !this.away.has(id) && !this.sim.cast.has(id); }
  living(): Person[] { return [...this.sim.people.values()].filter(p => p.id !== PLAYER && this.here(p.id)); }
  homeOf(p: Person): PlaceId | null { return p.household ? this.sim.households.get(p.household)?.home ?? null : null; }
  family(p: Person): Person[] { const h = p.household && this.sim.households.get(p.household); return h ? h.members.map(m => this.sim.people.get(m)!).filter(Boolean) : [p]; }
  mate(p: PersonId): PersonId | null { return this.bonds.who(p, 'spouse')[0] ?? this.bonds.who(p, 'partner')[0] ?? null; }
  children(p: PersonId): PersonId[] { return this.bonds.who(p, 'parent'); }
  parents(p: PersonId): PersonId[] { return this.bonds.who(p, 'child'); }
  /** Open now, as somebody at the door finds it. Days are planned by `open`, the usual hours, so that a plan made again after loading is the same plan. */
  runs(id: PlaceId, t: GameTime): boolean { return !(this.ailing.has(id) && this.ailing.get(id) === dateOf(t).day) && this.open(id, t); }
  open(id: PlaceId, t: GameTime): boolean {
    const p = this.sim.place(id); if (this.shut.has(id) || !isOpen(this.week.get(id), t)) return false; if (!this.ko && NOON.includes(p.kind)) { const h = dateOf(t).hours; if (h > 12.2 && h < 14) return false; } const h = holidayOn(t, this.sim.city); if (!h) return true;
    if (FAMILY_DAYS.has(h.id)) return ALWAYS.includes(p.kind); return !INSTITUTIONS.includes(p.kind);
  }
  /** Is this person off today although the calendar of shifts says work? */
  offToday(p: Person, t: GameTime): boolean { const h = holidayOn(t, this.sim.city); if (!h || !p.job) return false; const k = this.sim.place(p.job.place).kind; return FAMILY_DAYS.has(h.id) ? !ALWAYS.includes(k) : INSTITUTIONS.includes(k); }
  kin(a: PersonId, b: PersonId): Kin | null { const k = kinOf(this.bonds, id => this.sim.person(id), a, b); if (k) return { key: k.key, word: k.word, steps: k.steps }; if (!this.bonds.has(a, b, 'partner')) return null; const f = this.sim.person(b).sex === 'f'; return { key: 'L', word: this.ko ? { text: '애인', en: f ? 'girlfriend' : 'boyfriend' } : { text: f ? 'compagne' : 'compagnon', en: 'partner' }, steps: 1 }; }
  address(a: PersonId, b: PersonId, stranger = false) { const x = this.sim.person(a), y = this.sim.person(b), k = this.kin(a, b); return (this.ko ? addressKo : addressFr)(x, y, k?.key === 'L' ? null : k, this.bonds, this.sim.now, YEAR, stranger && !k, y.job ? this.heads.get(y.job.place) === b : false); }
  /** Ties a pair and tells the world, once. */
  bond(a: PersonId, b: PersonId, kind: BondKind, since = this.sim.now): void { if (this.bonds.tie(a, b, kind, since)) { this.version++; if (!this.quiet) this.sim.bus.emit('bond.made', { a, b, kind }); } }
  unbond(a: PersonId, b: PersonId, kind: BondKind): void { if (this.bonds.untie(a, b, kind)) { this.version++; this.sim.bus.emit('bond.ended', { a, b, kind }); } }

  // ---------- the market ----------
  /** Fish is sold off the boats while it is still dark: from, until, where. Not in a town without a harbour, and not on the great holidays. */
  auction(day: number): [number, number, PlaceId] | null { const m = this.kind('market')[0]; if (!m || !this.sim.plan.brief.waters.some(w => w.kind === 'sea')) return null; const h = holidayOn(day * DAY + 1, this.sim.city); return h && FAMILY_DAYS.has(h.id) ? null : [this.ko ? 4.2 : 5.6, this.ko ? 5.2 : 6.5, m.id]; }
  private stalls: Pitch[] | null = null;
  /** Stalls along the market street, nearest the hall first. */
  private rows(): Pitch[] { if (this.stalls) return this.stalls; const m = this.kind('market')[0], c = m && this.spot(m.id); return (this.stalls = c ? makeDress(this.sim.plan).props.filter(p => p.kind === 'stallKo' || p.kind === 'stallFr').map(p => ({ x: p.x - Math.sin(p.yaw) * 0.95, z: p.z - Math.cos(p.yaw) * 0.95, y: p.y, yaw: p.yaw })).sort((a, b) => dist(a, c) - dist(b, c)) : []); }
  /** The stall this market trader stands behind; the same one every day. */
  pitch(who: PersonId): Pitch | null { const p = this.sim.people.get(who), m = this.kind('market')[0]; if (!m || p?.job?.place !== m.id || p.job.role !== 'job.market_trader') return null; const l = this.holders(m.id).filter(x => x.job!.role === 'job.market_trader').map(x => x.id).sort(), i = l.indexOf(who); return i < 0 ? null : this.rows()[i] ?? null; }

  /** Where somebody doing their shopping stands: in front of a stall that is kept at this hour, beside whoever else is there. */
  browse(who: PersonId): Pitch | null {
    const m = this.kind('market')[0], { hours, weekday, day } = dateOf(this.sim.now); if (!m) return null; const l = this.holders(m.id).filter(x => { const s = x.job!.shifts[weekday]; return x.job!.role === 'job.market_trader' && !!s && hours >= s[0] && hours < s[1]; }).map(x => this.pitch(x.id)).filter((x): x is Pitch => !!x); if (!l.length) return null;
    const r = Rng.of(`${who}/${day}/${Math.floor(hours)}`), s = r.pick(l), side = r.range(-0.75, 0.75), f = 1.95 + r.range(0, 0.35), c = Math.cos(s.yaw), n = Math.sin(s.yaw); return { x: s.x + n * f + c * side, z: s.z + c * f - n * side, y: s.y, yaw: s.yaw + Math.PI };
  }

  // ---------- homes ----------
  /** Homes nobody lives in, nearest to a point first. */
  freeHomes(size: number, near?: Vec3): Place[] {
    const taken = new Set([...this.sim.households.values()].map(h => h.home)), l = this.kind('home').filter(p => !taken.has(p.id) && p.capacity >= size);
    return near ? l.map(p => ({ p, d: dist(this.spot(p.id), near) })).sort((a, b) => a.d - b.d || (a.p.id < b.p.id ? -1 : 1)).map(x => x.p) : l;
  }
  /** Monthly rent. A month is one lived week, so this is about a quarter of a real one. */
  rentFor(home: PlaceId): Money { const p = this.sim.place(home), pull: Record<string, number> = { yeokjeon: 0.9, seongan: 1.1, naru: 0.85, baetmeori: 0.8, saeteo: 1.35, solgogae: 0.6, gaetbeol: 0.6, gare: 0.95, vieilleville: 1.15, halles: 1.2, tanneurs: 0.95, bellevue: 0.85, saintloup: 0.9, cote: 1.35, hautport: 0.9, vieuxport: 1.2, bains: 1.2, pins: 0.8, mont: 1 }, k = (pull[p.quarter] ?? 1) * (0.55 + p.capacity * 0.16); return this.ko ? Math.round((130000 * k) / 5000) * 5000 : Math.round((14500 * k) / 500) * 500; }
  settle(who: PersonId[], home: PlaceId | null, terms: { rent: Money; rentTo: PersonId | null } = { rent: 0, rentTo: null }): HouseholdId {
    const { sim } = this; let purse = 0;
    for (const id of who) { const p = sim.person(id), h = p.household && sim.households.get(p.household); if (!h) continue; const share = Math.floor(h.money / Math.max(1, h.members.length)); h.money -= share; purse += share; h.members = h.members.filter(m => m !== id); if (!h.members.length) { purse += h.money; sim.households.delete(h.id); } }
    if (home) for (const d of sim.place(home).doors) { const x = sim.doors.get(d); if (x) x.locked = false; } const id = sim.newId('h') as HouseholdId; sim.households.set(id, { id, home, members: [...who], rent: terms.rent, rentTo: terms.rentTo, money: purse, paidUntil: sim.now + 7 * DAY }); for (const w of who) sim.person(w).household = id; this.version++; return id;
  }

  // ---------- work ----------
  private crews = new Map<PlaceId, Person[]>(); private crewStamp = -1;
  /** Bumped whenever somebody starts or leaves a job. */ staffing = 0;
  /** Everyone with a job at a place. */
  holders(place: PlaceId): Person[] { if (this.crewStamp !== this.staffing) { this.crewStamp = this.staffing; this.crews.clear(); for (const p of this.sim.people.values()) if (p.job && p.died === undefined) { const l = this.crews.get(p.job.place); if (l) l.push(p); else this.crews.set(p.job.place, [p]); } } return [...(this.crews.get(place) ?? [])]; }
  crew(place: PlaceId): number { return this.holders(place).length; }
  /** Gives or takes a job and forgets what was worked out from the old one. */
  employ(p: Person, job: Person['job']): void { p.job = job; this.version++; this.staffing++; }
  /** Puts everybody at a place on a rota that covers its hours. The player's shifts are left alone. */
  rota(place: PlaceId): void { const p = this.sim.place(place), l = this.holders(place).filter(x => x.id !== PLAYER).sort((a, b) => Number(!!roleOf(b.job!.role).head) - Number(!!roleOf(a.job!.role).head) || (a.id < b.id ? -1 : 1)); l.forEach((x, i) => { x.job!.shifts = shiftsFor({ ...p, hours: this.week.get(place) }, i, l.length); }); this.version++; }
  wage(role: ConceptId): Money { const r = roleOf(role); return this.ko ? r.won : r.cents; }
  school(p: Person): PlaceId | null {
    const a = this.age(p); if (a >= 18.6 || a < 0) return null; if (a < (this.ko ? 5 : 3)) return a >= 0.5 ? this.kind('nursery')[0]?.id ?? null : null;
    const l = this.kind('school'); if (l.length < 2) return l[0]?.id ?? null; const upper = l.find(s => /중|고등|collège|lycée/i.test(s.name.text)); const lower = l.find(s => s !== upper) ?? l[0]; return a >= (this.ko ? 12.5 : 11) && upper ? upper.id : lower.id;
  }

  // ---------- saving ----------
  settled(): void { this.quiet = false; this.shutters(); this.bonds.settle(); this.headBase = new Map(this.heads); this.originBase = this.origins.size; this.apartBase = new Map(this.apart); }
  save(): State {
    return { ...this.bonds.save(), heads: [...this.heads].filter(([k, v]) => this.headBase.get(k) !== v), origins: [...this.origins].slice(this.originBase).map(([k, v]) => [k, v[0], v[1]]), elsewhere: [...this.apart].filter(([k, v]) => this.apartBase.get(k) !== v), away: [...this.away], expecting: this.expecting, gatherings: this.gatherings, news: this.news, empty: this.empty, n: this.n, ...(this.ailing.size ? { ailing: [...this.ailing] } : {}) };
  }
  load(s: State): void {
    this.ailing = new Map(s.ailing ?? []); this.fresh = true;
    this.bonds.load(s.added, s.removed); for (const [k, v] of s.heads) this.heads.set(k, v); for (const [k, o, b] of s.origins) this.origins.set(k, [o, b]); for (const [k, v] of s.elsewhere) this.apart.set(k, v);
    this.away.clear(); for (const [k, v] of s.away) this.away.set(k, v); this.expecting = s.expecting; this.gatherings = s.gatherings; this.news = s.news; this.empty = s.empty; this.n = s.n; this.version++; this.staffing++;
  }
}
export const START = at(1, 3, 1);
export const yearOf = (now: GameTime) => 2025 + dateOf(now).year;
