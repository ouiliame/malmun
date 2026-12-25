import { clamp, DAY, dateOf, dist, HOUR, meaning, PLAYER, YEAR, type Act, type Bond, type ConceptId, type GameTime, type Manner, type Meaning, type Memory, type Opinion, type Person, type PersonId, type PlaceId, type Prop, type Ref, type Rng, type Sim, type Vec3 } from '../../core';
import type { FeelingName, Feelings, Goal, GoalKind, Grudge, Mind, Pledge } from './types';
import { DEED, hash, WORSE } from './values';
import { goodName } from './told';
import { wording } from './wording';

export const KIN: Bond['kind'][] = ['spouse', 'partner', 'parent', 'child', 'sibling', 'grandparent', 'grandchild'];
/** Hours a feeling takes to halve. Anger outlasts joy in the proud; shame stays longest. */
const HALF: Record<FeelingName, number> = { joy: 5, anger: 4, sad: 14, fear: 2, shame: 18, tender: 12 };
const START: Partial<Record<Bond['kind'], [like: number, trust: number, known: number]>> = { spouse: [0.75, 0.8, 1], partner: [0.7, 0.65, 0.9], parent: [0.75, 0.75, 1], child: [0.7, 0.8, 1], sibling: [0.5, 0.6, 1], grandparent: [0.75, 0.75, 0.95], grandchild: [0.65, 0.75, 0.95], friend: [0.5, 0.5, 0.7], colleague: [0.15, 0.2, 0.5], boss: [0, 0.2, 0.45], employee: [0.15, 0.25, 0.45], neighbour: [0.12, 0.15, 0.4], classmate: [0.3, 0.3, 0.6], ex: [-0.25, -0.1, 1] };
export const refTo = (id: PersonId): Ref => ({ ref: 'person', id });
export const idOf = (r: Ref | undefined, me?: PersonId, you?: PersonId): PersonId | null => (r?.ref === 'person' ? r.id : r?.ref === 'me' ? me ?? null : r?.ref === 'you' ? you ?? null : null);

/** Everything in everybody's head, and the rules by which it changes. */
export class Minds {
  readonly all = new Map<PersonId, Mind>(); readonly views = new Map<PersonId, Map<PersonId, Opinion>>(); pledges: Pledge[] = [];
  /** Lines of speech already weighed. */ judged = 0; count = 0; readonly rng: Rng;
  private ties = new Map<PersonId, Map<PersonId, Bond['kind'][]>>();
  constructor(readonly sim: Sim) { this.rng = sim.rng.fork('mind'); }

  mind(who: PersonId): Mind { let m = this.all.get(who); if (!m) this.all.set(who, (m = { mem: [], feel: {}, intent: null, next: 0, set: false, sore: {}, goals: [], ask: null, met: {} })); return m; }
  /** Living in the town: neither dead nor moved away. */
  about(id: PersonId): boolean { const p = this.sim.people.get(id); return !!p && p.died === undefined && p.doing.act !== 'gone'; }
  alive(id: PersonId): boolean { const p = this.sim.people.get(id); return !!p && p.died === undefined; }
  age(p: Person): number { return (this.sim.now - p.born) / YEAR; }
  asleep(p: Person): boolean { return p.doing.act === 'sleep'; }

  // ---------- ties ----------
  bonds(who: PersonId): Map<PersonId, Bond['kind'][]> { let m = this.ties.get(who); if (!m) { m = new Map(); for (const b of this.sim.service('society').bonds(who)) m.set(b.b, [...(m.get(b.b) ?? []), b.kind]); this.ties.set(who, m); } return m; }
  forgetTies(...who: PersonId[]): void { for (const w of who) this.ties.delete(w); }
  tie(a: PersonId, b: PersonId): Bond['kind'][] { return this.bonds(a).get(b) ?? []; }
  kin(a: PersonId, b: PersonId): boolean { const h = this.sim.people.get(a)?.household; return (!!h && h === this.sim.people.get(b)?.household) || this.tie(a, b).some(k => KIN.includes(k)); }

  // ---------- opinions ----------
  /** What they think, without starting a record. */
  view(of: PersonId, about: PersonId): Opinion { return this.views.get(of)?.get(about) ?? this.first(of, about); }
  opinion(of: PersonId, about: PersonId): Opinion { let m = this.views.get(of); if (!m) this.views.set(of, (m = new Map())); let o = m.get(about); if (!o) m.set(about, (o = this.first(of, about))); return o; }
  /** Before anything happened between them: ties, and whether their tempers suit. */
  private first(of: PersonId, about: PersonId): Opinion {
    const a = this.sim.people.get(of), b = this.sim.people.get(about); let like = 0, trust = 0, known = 0;
    for (const k of this.tie(of, about)) { const s = START[k]; if (s) { if (k === 'ex') like = s[0]; else like = Math.max(like, s[0]); trust = Math.max(trust, s[1]); known = Math.max(known, s[2]); } }
    if (a && b && known > 0) { const suit = 1 - (Math.abs(a.temper.warm - b.temper.warm) + Math.abs(a.temper.formal - b.temper.formal) + Math.abs(a.temper.calm - b.temper.calm)) / 3; like = clamp(like + suit * 0.12 + (hash(of, about) - 0.5) * 0.3, -1, 1); trust = clamp(trust + (hash(about, of) - 0.5) * 0.2, -1, 1); }
    const o: Opinion = { like: short(like), trust: short(trust), respect: 0, draw: 0, known: short(known), owes: 0, speech: 'polite', met: known ? this.sim.now - 20 * DAY : this.sim.now, last: known ? this.sim.now - DAY : this.sim.now };
    if (a && b) o.speech = this.custom(a, b, known); return o;
  }
  /** The level of speech custom expects from a to b. */
  custom(a: Person, b: Person, known: number): Opinion['speech'] {
    const x = this.age(a), y = this.age(b), close = this.kin(a.id, b.id), ties = this.tie(a.id, b.id);
    if (y < 13) return 'casual';
    if (this.sim.plan.lang === 'fr') return close || ties.includes('friend') || ties.includes('classmate') || (ties.includes('colleague') && known > 0.4) || (x < 19 && y < 19) ? 'casual' : a.temper.formal > 0.75 && known < 0.2 ? 'formal' : 'polite';
    if (close) return y - x > 25 && a.temper.formal > 0.3 ? 'polite' : 'casual';
    if ((ties.includes('friend') || ties.includes('classmate')) && Math.abs(x - y) < 4) return 'casual';
    if (x < 19 && y < 19 && x >= y) return 'casual';
    return y - x > 25 && a.temper.formal > 0.5 ? 'formal' : 'polite';
  }
  sway(of: PersonId, about: PersonId, by: Partial<Record<'like' | 'trust' | 'respect' | 'draw' | 'known' | 'owes', number>>): void {
    if (of === about) return; const o = this.opinion(of, about); o.last = this.sim.now;
    for (const k of Object.keys(by) as (keyof typeof by)[]) { const d = by[k] ?? 0, room = k === 'owes' || k === 'known' ? 1 : d > 0 ? 1 - Math.max(0, o[k]) * 0.75 : 1 + Math.min(0, o[k]) * 0.75; o[k] = short(clamp(o[k] + d * room, k === 'known' ? 0 : -1, 1)); }
  }
  /** How many friends somebody has, and how many they have time for. */
  friends(who: PersonId): number { let n = 0; for (const k of this.bonds(who).values()) if (k.includes('friend')) n++; return n; }
  room(who: PersonId): number { const p = this.sim.people.get(who); return p ? friendRoom(p) : 0; }

  // ---------- feelings ----------
  feel(who: PersonId, what: FeelingName, by: number): void {
    const p = this.sim.people.get(who); if (!p || who === PLAYER) return; const f = this.mind(who).feel; if (what === 'anger' || what === 'fear') by *= 1 - p.temper.calm * 0.4;
    f[what] = clamp((f[what] ?? 0) + by); if (what === 'joy' && by > 0) for (const k of ['sad', 'anger'] as const) if (f[k]) f[k] = clamp(f[k]! - by * 0.5);
    this.sim.service('body').change(who, { mood: by * (what === 'joy' || what === 'tender' ? 0.15 : -0.15) }, `feeling.${what}`);
  }
  feeling(who: PersonId): { name: FeelingName; strength: number } | null { let best: { name: FeelingName; strength: number } | null = null; for (const [k, v] of Object.entries(this.all.get(who)?.feel ?? {}) as [FeelingName, number][]) if (v > 0.15 && v > (best?.strength ?? 0)) best = { name: k, strength: v }; return best; }
  cool(f: Feelings, hours: number): void { for (const k of Object.keys(f) as FeelingName[]) { f[k] = f[k]! * Math.pow(0.5, hours / HALF[k]); if (f[k]! < 0.03) delete f[k]; } }

  // ---------- memory ----------
  remember(who: PersonId, m: Omit<Memory, 'id'>): Memory {
    const r: Memory = { ...m, id: ++this.count }; r.story ??= r.id; r.hops ??= 0; const list = this.mind(who).mem; list.push(r);
    if (list.length > 40) { let k = 0; for (let i = 1; i < list.length; i++) if (list[i].weight < list[k].weight) k = i; list.splice(k, 1); }
    return r;
  }
  recall(who: PersonId, about: PersonId | PlaceId | ConceptId, limit = 10): Memory[] {
    const hit = (this.all.get(who)?.mem ?? []).filter(m => m.about.includes(about as PersonId) || ('pred' in m.what && m.what.pred === about) || ('act' in m.what && `act.${m.what.act}` === about)).sort((a, b) => b.weight - a.weight || b.id - a.id).slice(0, limit);
    for (const m of hit) m.weight = clamp(m.weight + 0.03 * (1 - m.weight)); return hit;
  }
  /** One night's forgetting. What hurt or delighted stays; hearsay and small things go. */
  fade(who: PersonId): void {
    const m = this.all.get(who); if (!m) return; const p = this.sim.people.get(who)!;
    // Faces seen once are forgotten; a friend nobody has met for weeks becomes somebody one used to see.
    const seen = this.views.get(who); if (seen) { for (const [id, o] of seen) { if (!this.sim.people.has(id) || (id !== PLAYER && !this.about(id))) { seen.delete(id); continue; } if (id === PLAYER) continue; const ties = this.tie(who, id), away = (this.sim.now - o.last) / DAY; if (away < 2) continue; if (!ties.length && !m.sore[id]) { o.known = short(o.known * (away > 6 ? 0.88 : 0.94)); o.like = short(o.like * 0.985); if (o.known < 0.07 && Math.abs(o.like) < 0.2 && Math.abs(o.owes) < 0.15 && !m.goals.some(g => g.who === id)) seen.delete(id); } else if (away > 30 && ties.includes('friend') && !ties.some(k => KIN.includes(k))) { const s = this.sim.service('society'); s.unbond(who, id, 'friend'); s.unbond(id, who, 'friend'); this.forgetTies(who, id); } } if (seen.size > 90) for (const [id] of [...seen].filter(([id]) => id !== PLAYER && !this.tie(who, id).length && !m.sore[id]).sort((a, b) => a[1].known + Math.abs(a[1].like) - b[1].known - Math.abs(b[1].like)).slice(0, seen.size - 90)) seen.delete(id); }
    m.mem = m.mem.filter(x => { const days = 3 + Math.abs(x.feel) * 30 + (x.how === 'did' ? 6 : 0) - (x.how === 'told' ? 1.5 : 0); x.weight *= Math.exp(-1 / days); return x.weight > (x.how === 'told' ? 0.1 : 0.06); });
    for (const [id, g] of Object.entries(m.sore) as [PersonId, Grudge][]) { g.heat *= (0.91 + clamp(p.temper.proud * 0.07 - p.temper.warm * 0.05, -0.08, 0.08)) * ((g.rounds ?? 0) > 3 ? 0.93 : 1); if (g.heat < 0.08) delete m.sore[id]; }
    m.goals = m.goals.filter(g => this.sim.now - g.since < 9 * DAY && this.alive(g.who)); for (const g of m.goals) g.urge *= 0.9;
    for (const [id, t] of Object.entries(m.met) as [PersonId, number][]) if (this.sim.now - t > 2 * DAY) delete m.met[id];
  }

  // ---------- what a deed means to somebody ----------
  /** Weigh a deed for one person and change their mind accordingly. `sure` is how far they believe it. */
  weigh(who: PersonId, what: Prop, by: PersonId, to: PersonId | null, sure: number, value = DEED[what.pred]?.[0] ?? 0): number {
    const p = this.sim.people.get(who); if (!p || who === PLAYER) return value; const t = p.temper;
    if (who === by) { if (value < -0.3 && to && to !== who) { const guilt = clamp(0.25 + t.warm * 0.35 + this.view(who, to).like * 0.5 - (this.sore(who, to)?.heat ?? 0)) * -value; if (guilt > 0.12) { this.feel(who, 'shame', guilt * 0.7); this.want(who, 'apologize', to, guilt); } } return Math.max(value, 0) * 0.5; }
    if (who === to) {
      // Two who are already at odds do not hold their quarrels against each other as well.
      if (what.pred === 'act.quarrel' && this.sore(who, by)) { this.sway(who, by, { like: -0.03 }); this.feel(who, 'anger', 0.12); return value; }
      this.sway(who, by, { like: value * 0.32 * sure, trust: value * (value < 0 ? 0.35 : 0.2) * sure, respect: value * 0.1 * sure, known: 0.04, ...(value > 0.35 ? { owes: value * 0.45 * sure } : {}) });
      if (value < -0.15) { this.feel(who, 'anger', -value * sure); if (value < -0.7) this.feel(who, 'fear', 0.3 * sure); this.offend(who, by, -value * sure, what.pred); } else if (value > 0.15) { this.feel(who, 'joy', value * 0.6); if (value > 0.3) this.want(who, 'thank', by, value * 0.4); }
      return value;
    }
    // Somebody else's business: it matters as much as the one it was done to matters.
    const v = to ? this.view(who, to) : null, care = to ? clamp((this.kin(who, to) ? 0.55 : 0.12) + v!.like * 0.6, -0.6, 1) : 0.3, own = this.kin(who, by), felt = value * care * (own && value < 0 ? 0.35 : 1);
    this.sway(who, by, { like: felt * 0.28 * sure, trust: value * 0.12 * sure * (own ? 0.3 : 1), respect: value * 0.1 * sure });
    if (felt < -0.2) { this.feel(who, 'anger', -felt * 0.6 * sure); if ((to && this.kin(who, to)) || (v && v.like > 0.45)) this.offend(who, by, -felt * 0.5 * sure, what.pred); /* Others think less of it, and leave it there. */ if (to) this.want(who, 'comfort', to, -felt * 0.4 * sure); } else if (felt > 0.25) this.feel(who, 'joy', felt * 0.3);
    return clamp(felt * 1.4, -1, 1);
  }
  sore(who: PersonId, against: PersonId): Grudge | null { return this.all.get(who)?.sore[against] ?? null; }
  private offend(who: PersonId, by: PersonId, hurt: number, why: ConceptId): void {
    const p = this.sim.people.get(who)!, m = this.mind(who), g = m.sore[by], love = Math.max(0, this.view(who, by).like), add = hurt * (0.75 + p.temper.proud * 0.3 - p.temper.warm * 0.15) * (1 - love * 0.5) * (1 + Math.min(g?.hurts ?? 0, 6) * 0.14);
    if (!g && add < 0.18) return; const n: Grudge = { heat: clamp((g?.heat ?? 0) + add), since: g?.since ?? this.sim.now, why: g && g.heat > add ? g.why : why, hurts: (g?.hurts ?? 0) + 1, sorry: 0, ...(g?.vented ? { vented: g.vented } : {}), ...(g?.rounds ? { rounds: g.rounds } : {}) }; m.sore[by] = n;
    if (n.heat > 0.35 && !(g && g.heat > 0.35)) this.sim.bus.emit('mind.sore', { who, against: by, heat: n.heat, why }); if (n.heat > 0.3 && p.temper.calm < 0.7) this.want(who, 'confront', by, n.heat * (0.7 - p.temper.calm * 0.3));
  }
  /** Hear an apology. Forgiveness depends on the hurt, the temper, the affection, and on not having heard it all before. */
  apologized(who: PersonId, by: PersonId, sincerity: number): 'nothing' | 'forgiven' | 'softened' | 'refused' {
    const g = this.sore(who, by), p = this.sim.person(who); if (!g) return 'nothing'; const o = this.view(who, by);
    const cut = clamp(0.28 + sincerity * 0.3 + p.temper.warm * 0.14 - p.temper.proud * 0.14 + Math.max(0, o.like) * 0.25 - (g.hurts - 1) * 0.06, 0.03, 0.9) * Math.pow(0.35, g.sorry); g.sorry++; g.heat -= cut;
    if (g.heat < 0.2) { delete this.mind(who).sore[by]; const m = this.mind(who); m.goals = m.goals.filter(x => !(x.who === by && x.kind === 'confront')); this.sway(who, by, { like: 0.1, trust: 0.06, respect: 0.08 }); this.feel(who, 'tender', 0.2); const mem = this.recall(who, by, 6).filter(x => x.feel < 0); for (const x of mem) { x.feel *= 0.5; x.weight *= 0.7; } this.sim.bus.emit('mind.forgave', { who, whom: by }); return 'forgiven'; }
    return cut > 0.12 ? 'softened' : 'refused';
  }
  want(who: PersonId, kind: GoalKind, whom: PersonId, urge: number, of?: number): void { if (who === PLAYER || who === whom || urge < 0.12) return; const l = this.mind(who).goals, g = l.find(x => x.kind === kind && x.who === whom); if (g) { g.urge = clamp(Math.max(g.urge, urge) + 0.05); g.since = this.sim.now; if (of) g.of = of; } else { l.push({ kind, who: whom, urge: clamp(urge), since: this.sim.now, ...(of ? { of } : {}) }); if (l.length > 6) { l.sort((a, b) => b.urge - a.urge); l.length = 6; } } }
  done(who: PersonId, kind: GoalKind, whom: PersonId): void { const m = this.mind(who); m.goals = m.goals.filter(g => !(g.kind === kind && g.who === whom)); }
  urge(who: PersonId, kind: GoalKind, whom: PersonId): Goal | null { return this.all.get(who)?.goals.find(g => g.kind === kind && g.who === whom) ?? null; }

  // ---------- seeing ----------
  here = new Map<PlaceId, PersonId[]>(); private cells = new Map<number, PersonId[]>();
  /** Who is where, renewed every city minute. */
  private seen = -1;
  index(): void { this.seen = this.sim.now; this.here.clear(); this.cells.clear(); for (const p of this.sim.people.values()) { if (p.died !== undefined) continue; if (p.place) { const l = this.here.get(p.place); if (l) l.push(p.id); else this.here.set(p.place, [p.id]); } else { const k = Math.floor(p.pose.x / 16) * 4096 + Math.floor(p.pose.z / 16), l = this.cells.get(k); if (l) l.push(p.id); else this.cells.set(k, [p.id]); } } }
  around(at: Vec3, r: number): PersonId[] { const out: PersonId[] = []; for (let x = Math.floor((at.x - r) / 16); x <= Math.floor((at.x + r) / 16); x++) for (let z = Math.floor((at.z - r) / 16); z <= Math.floor((at.z + r) / 16); z++) for (const id of this.cells.get(x * 4096 + z) ?? []) if (dist(this.sim.person(id).pose, at) <= r) out.push(id); return out; }
  *outdoors(): Iterable<PersonId[]> { yield* this.cells.values(); }
  witnesses(at: Vec3, place: PlaceId | null, except: PersonId[] = []): Person[] { if (this.seen !== this.sim.now) this.index(); return (place ? this.here.get(place) ?? [] : this.around(at, 14)).filter(id => !except.includes(id) && id !== PLAYER).map(id => this.sim.person(id)).filter(p => p.place === place && !this.asleep(p) && this.age(p) > 3); }
  /** A deed is done: whoever did it, suffered it or saw it carries it away. */
  deed(what: Prop, by: PersonId, opt: { to?: PersonId; at?: Vec3; place?: PlaceId | null; value?: number; weight?: number; unseen?: boolean } = {}): number {
    const [v, news] = DEED[what.pred] ?? [0, 0.3], value = opt.value ?? v, weight = opt.weight ?? 0.35 + news * 0.6, doer = this.sim.person(by), place = opt.place !== undefined ? opt.place : doer.place, to = opt.to ?? null, story = ++this.count;
    const full: Prop = { tense: 'past', ...what, who: refTo(by), ...(to ? { to: refTo(to) } : {}), ...(place && !what.where ? { where: { ref: 'place', id: place } } : {}) }, about = [by, ...(to ? [to] : []), ...(place ? [place] : [])];
    const keep = (who: PersonId, how: Memory['how'], w: number) => { if (!this.alive(who) || (who === PLAYER && how === 'saw')) return; const feel = this.weigh(who, full, by, to, 1, value); this.remember(who, { at: this.sim.now, about, what: full, by, place, how, weight: clamp(w), feel, sure: 1, story, hops: 0 }); };
    keep(by, 'did', weight * 0.8); if (to) keep(to, 'saw', weight + 0.1);
    if (!opt.unseen) for (const p of this.witnesses(opt.at ?? doer.pose, place, [by, ...(to ? [to] : [])])) keep(p.id, 'saw', weight * 0.75);
    return story;
  }

  // ---------- telling ----------
  /** The memory most worth telling this listener: news about people both know, not yet known to them. */
  juiciest(from: PersonId, to: PersonId): Memory | null {
    const p = this.sim.person(from), theirs = new Set((this.all.get(to)?.mem ?? []).map(m => m.story)); let best: Memory | null = null, top = 0.2;
    for (const m of this.all.get(from)?.mem ?? []) {
      if (!('pred' in m.what) || theirs.has(m.story)) continue; const doer = m.by, victim = idOf(m.what.to); if (doer === to || (victim === to && m.how !== 'told')) continue;
      if (doer === from && (DEED[m.what.pred]?.[0] ?? 0) < 0) continue; const news = DEED[m.what.pred]?.[1] ?? 0.15;
      let w = news * m.weight * (0.5 + Math.abs(m.feel)) * (0.4 + Math.max(doer ? this.view(to, doer).known : 0, victim ? this.view(to, victim).known : 0) + (doer === PLAYER ? 0.4 : 0)); if (doer && this.kin(from, doer) && m.feel < 0) w *= 0.15; if (doer && this.sore(from, doer)) w *= 1.6; w *= 1 + p.temper.curious * 0.4;
      if (w > top) { top = w; best = m; }
    }
    return best;
  }
  /** Passing it on. Each mouth believes a little less, and sometimes tells it better than it was. */
  tell(from: PersonId, to: PersonId, m: Memory | null = this.juiciest(from, to)): Memory | null {
    if (!m || !('pred' in m.what) || !this.alive(to)) return null; const teller = this.sim.person(from), mind = this.mind(to), had = mind.mem.find(x => x.story === m.story); let what: Prop = m.what, by = m.by, twisted = m.twisted ?? false;
    if (had) {
      // Someone who was there knows better, and says so.
      if (had.how !== 'told' && 'pred' in had.what && (had.what.pred !== what.pred || had.by !== by)) { m.what = had.what; m.by = had.by; m.about = had.about; m.sure = clamp(m.sure + 0.2); m.twisted = false; }
      else if (had.how === 'told' && had.from !== from) had.sure = clamp(had.sure + 0.15 * m.sure); return null;
    }
    const grudge = by ? this.sore(from, by)?.heat ?? 0 : 0;
    if (from !== PLAYER && this.rng.chance(0.07 + (1 - m.sure) * 0.2 + grudge * 0.25 + (m.hops ?? 0) * 0.04 - teller.temper.calm * 0.04)) {
      const roll = this.rng.next(), worse = WORSE[what.pred];
      if (what.money && roll < 0.4) { what = { ...what, money: Math.round(what.money * this.rng.pick([1.5, 2, 3])) }; twisted = true; }
      else if (worse && roll < 0.75) { what = { ...what, pred: worse }; twisted = true; }
      else if (by && by !== PLAYER) { const other = [...this.bonds(by).keys()].filter(x => x !== to && x !== from && x !== idOf(what.to) && this.alive(x)); if (other.length) { by = this.rng.pick(other); what = { ...what, who: refTo(by) }; twisted = true; } }
    }
    const trust = this.view(to, from).trust, sure = clamp(m.sure * (0.68 + trust * 0.27) * (twisted ? 0.95 : 1), 0.05, 0.97), victim = idOf(what.to), value = DEED[what.pred]?.[0] ?? m.feel;
    if (by && this.kin(to, by) && value < 0) { this.sway(to, from, { like: -0.05, trust: -0.04 }); }
    const feel = by ? this.weigh(to, what, by, victim, sure * 0.75, value) : value * 0.3;
    const got = this.remember(to, { at: m.at, about: [...(by ? [by] : []), ...(victim ? [victim] : []), ...m.about.filter(a => a.startsWith('pl:'))], what, by, place: m.place, how: 'told', from, weight: clamp(m.weight * 0.85), feel, sure, story: m.story, hops: (m.hops ?? 0) + 1, ...(twisted ? { twisted } : {}) });
    this.sway(to, from, { known: 0.02, like: 0.01 }); this.sim.bus.emit('mind.told', { from, to, memory: got }); return got;
  }

  /** Turn a remembered claim into one said by `by` to `to`. */
  spoken(p: Prop, by: PersonId, to: PersonId): Prop { const f = (r?: Ref): Ref | undefined => (r?.ref === 'person' ? (r.id === by ? { ref: 'me' } : r.id === to ? { ref: 'you' } : r) : r); return { ...p, ...(p.who ? { who: f(p.who) } : {}), ...(p.to ? { to: f(p.to) } : {}), ...(p.what ? { what: f(p.what) } : {}) }; }

  // ---------- promises ----------
  promise(p: Omit<Pledge, 'id' | 'made' | 'state'>): Pledge { const r: Pledge = { ...p, id: ++this.count, made: this.sim.now, state: 'open' }; this.pledges.push(r); return r; }
  keep(p: Pledge): void { if (p.state !== 'open') return; p.state = 'kept'; const debt = p.kind === 'money'; this.sway(p.to, p.by, { trust: 0.12, like: 0.05 }); this.remember(p.to, { at: this.sim.now, about: [p.by, p.to], what: { pred: debt ? 'act.repay' : 'act.keep_promise', who: refTo(p.by), to: refTo(p.to), tense: 'past', ...(p.money ? { money: p.money } : {}) }, by: p.by, place: null, how: 'saw', weight: 0.35, feel: 0.3, sure: 1 }); this.sim.bus.emit('mind.kept', { pledge: p }); }
  breakIt(p: Pledge): void {
    if (p.state !== 'open') return; p.state = 'broken'; const pred: ConceptId = p.kind === 'money' ? 'act.not_repay' : 'act.break_promise', value = DEED[pred][0] * (p.kind === 'do' ? 0.6 : 1);
    this.deed({ pred, ...(p.money ? { money: p.money } : {}) }, p.by, { to: p.to, value, unseen: true, place: null }); this.sim.bus.emit('mind.broke', { pledge: p });
  }

  // ---------- names ----------
  /** The player's name as this person heard it. Never a word nobody could read. */
  called(who: PersonId): string | null { for (const x of [...(this.all.get(who)?.mem ?? [])].reverse()) if ('pred' in x.what && x.what.pred === 'person.name' && x.by === PLAYER && x.what.what?.ref === 'unknown') { const n = goodName(x.what.what.text); if (n) return n; } return null; }
  /** Good day, by name to somebody whose name is known. */
  hello(who: PersonId): { text: string; en: string } { const n = this.called(who), tu = this.view(who, PLAYER).speech === 'casual', ko = this.sim.plan.lang === 'ko', night = !ko && dateOf(this.sim.now).hour >= 18; if (ko) return tu ? { text: n ? `${n}, 안녕!` : '안녕!', en: n ? `Hi, ${n}!` : 'Hi!' } : { text: n ? `안녕하세요, ${n} 씨.` : '안녕하세요.', en: n ? `Hello, ${n}.` : 'Hello.' }; const w = tu ? 'Salut' : night ? 'Bonsoir' : 'Bonjour'; return { text: n ? `${w}, ${n}${tu ? ' !' : '.'}` : `${w}${tu ? ' !' : '.'}`, en: `${tu ? 'Hi' : night ? 'Good evening' : 'Hello'}${n ? `, ${n}` : ''}.` }; }

  // ---------- manner ----------
  manner(who: PersonId, to: PersonId): Manner {
    const p = this.sim.person(who), o = this.view(who, to), g = this.sore(who, to)?.heat ?? 0, f = this.all.get(who)?.feel ?? {};
    return { level: o.speech, courtesy: clamp(0.3 + p.temper.formal * 0.3 + o.respect * 0.3 - g * 0.9 - (f.anger ?? 0) * 0.3, -1, 1), warmth: clamp(0.1 + p.temper.warm * 0.35 + o.like * 0.6 + (f.joy ?? 0) * 0.2 - g * 1.1 - (f.sad ?? 0) * 0.15, -1, 1) };
  }
  say(who: PersonId, to: PersonId, acts: Act | Act[]): Meaning { return meaning((Array.isArray(acts) ? acts : [acts]).map(a => wording(a, this.sim.plan.lang)), this.manner(who, to)); }
  /** Households at odds in both directions. */
  feuds(): { a: PersonId[]; b: PersonId[]; heat: number }[] {
    const heat = new Map<string, number>(), house = (id: PersonId) => this.sim.people.get(id)?.household ?? id; for (const [id, m] of this.all) for (const [to, g] of Object.entries(m.sore) as [PersonId, Grudge][]) { const a = house(id), b = house(to); if (a !== b && g.heat > 0.2) heat.set(`${a}|${b}`, Math.max(heat.get(`${a}|${b}`) ?? 0, g.heat)); }
    const who = (h: string) => (h.startsWith('h:') ? this.sim.households.get(h as `h:${string}`)?.members ?? [] : [h as PersonId]), out = []; for (const [k, v] of heat) { const [a, b] = k.split('|'), w = heat.get(`${b}|${a}`); if (w && a < b) out.push({ a: who(a), b: who(b), heat: Math.min(v, w) }); } return out.sort((x, y) => y.heat - x.heat);
  }
}
/** Four decimals are more than anybody's feelings need, and keep a saved life small. */
const short = (v: number): number => Math.round(v * 1e4) / 1e4;
/** Friends a person has time for: two for the reserved, up to seven for the warm. */
export const friendRoom = (p: Person): number => Math.round(4.5 + p.temper.warm * 2.5);
export { HOUR };
export type { GameTime };
