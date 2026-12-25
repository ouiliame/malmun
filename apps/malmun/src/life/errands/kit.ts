import { clamp, dateOf, DAY, dist, HOUR, isOpen, MINUTE, PLAYER, toWorld, type Act, type Action, type BondKind, type ConceptId, type GameTime, type Item, type ItemId, type LocalText, type Meaning, type Money, type Opinion, type Person, type PersonId, type Place, type PlaceId, type PlaceKind, type Response, type Rng, type Sim, type Vec3 } from '../../core';
import type { Name, Sit, Txt, Vars, Word } from './types';

const VOWEL = /^[aeiouyhàâäéèêëîïôöùûüœæ]/i;
/** Ends in a consonant? Decides 이/가, 은/는, 을/를, 과/와, 으로/로. */
export const closed = (w: string): boolean => { const c = w.charCodeAt(w.length - 1); if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 > 0; return /[013678lmnr]$/i.test(w); };
const rieul = (w: string) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 === 8; };
export function fill(t: string, v: Vars, lang: 'ko' | 'fr' | 'en'): string {
  const get = (k: string) => { const x = v[k]; return x === undefined ? `{${k}}` : typeof x === 'object' ? x[lang] : String(x); };
  return t.replace(/\{de:(\w+)\}/g, (_, k) => { const w = get(k); return VOWEL.test(w) ? `d’${w}` : `de ${w}`; })
    .replace(/\{(\w+)\|([^/}]+)\/([^}]+)\}/g, (_, k, a, b) => { const w = get(k); return w + (closed(w) && !(a === '으로' && rieul(w)) ? a : b); })
    .replace(/\{(\w+)\}/g, (_, k) => get(k));
}

/** What every situation may do to the city. */
export class Kit {
  sits: Sit[] = []; words: Word[] = []; ids = 0; rng: Rng; pinned: string | null = null;
  /** True while a situation itself moves someone it holds. */
  moving = false; held = new Set<PersonId>();
  /** English of the written lines, looked up when the line has been said. */
  readonly english = new Map<string, string>();
  private sent = new Map<PersonId, Vec3>();
  constructor(readonly sim: Sim) { this.rng = sim.rng.fork('errands'); }
  get ko() { return this.sim.plan.lang === 'ko'; }
  get me() { return this.sim.player; }
  get now() { return this.sim.now; }
  get hours() { return dateOf(this.sim.now).hours; }
  get won() { return (ko: Money, fr: Money) => (this.ko ? ko : fr); }

  // ---------- people and places ----------
  p(id: PersonId): Person | null { const p = this.sim.people.get(id); return p && p.died === undefined ? p : null; }
  age(id: PersonId): number { return Math.floor((this.now - this.sim.person(id).born) / (84 * DAY)); }
  folk(ok: (p: Person) => boolean): Person[] { const talk = this.sim.service('talk'); return [...this.sim.people.values()].filter(p => p.id !== PLAYER && p.died === undefined && !p.doing.vehicle && !this.busy(p.id) && ok(p) && !talk.current(p.id)); }
  /** On their feet with a moment to spare: not asleep and not in the middle of a shift. */
  free = (p: Person) => !/^(sleep|drive|ride|lie)/.test(p.doing.act) && !(p.job && p.place === p.job.place);
  adult = (p: Person) => { const a = this.age(p.id); return a >= 20; };
  near(at: Vec3, r: number, ok: (p: Person) => boolean = () => true): Person[] { return this.folk(p => dist(p.pose, at) < r && !/^(sleep|drive|ride)/.test(p.doing.act) && Math.abs(p.pose.y - at.y) < 3 && ok(p)).sort((a, b) => dist(a.pose, at) - dist(b.pose, at)); }
  /** Anyone near, whether or not a situation has them. */
  near2(at: Vec3, r: number): Person[] { return [...this.sim.people.values()].filter(p => p.id !== PLAYER && p.died === undefined && dist(p.pose, at) < r && Math.abs(p.pose.y - at.y) < 3).sort((a, b) => dist(a.pose, at) - dist(b.pose, at)); }
  kin(id: PersonId, ...kinds: BondKind[]): Person[] { return this.sim.service('society').bonds(id).filter(b => kinds.includes(b.kind)).map(b => this.p(b.b)).filter((p): p is Person => !!p); }
  /** Parents of a child: whoever is bonded as parent, else the grown-ups of the household. */
  parents(id: PersonId): Person[] {
    const up = this.sim.service('society').bonds(id).filter(b => b.kind === 'child').map(b => this.p(b.b)).filter((p): p is Person => !!p); if (up.length) return up;
    const h = this.sim.person(id).household; return h ? (this.sim.households.get(h)?.members ?? []).filter(m => m !== id && m !== PLAYER).map(m => this.p(m)).filter((p): p is Person => !!p && this.age(p.id) >= 20) : [];
  }
  busy(id: PersonId): boolean { return this.held.has(id) || this.sits.some(s => s.state !== 'done' && s.state !== 'failed' && Object.values(s.r).includes(id)); }
  home(id: PersonId): PlaceId | null { const h = this.sim.person(id).household; return h ? this.sim.households.get(h)?.home ?? null : null; }
  view(id: PersonId): Opinion { return this.sim.service('mind').opinion(id, PLAYER); }
  known(id: PersonId): number { return this.view(id).known; }
  at(place: PlaceId): Vec3 {
    const { plan } = this.sim, q = plan.places.get(place)!, b = q.building ? plan.buildings.get(q.building) : undefined;
    // The street door of the house, a step outside.
    const d = q.doors.map(x => plan.doors.get(x)!).find(x => x && x.a === null) ?? b?.doors.map(x => plan.doors.get(x)!).find(x => x && x.a === null);
    if (d) return { x: d.at.x + Math.sin(d.at.yaw) * 1.3, y: d.at.y, z: d.at.z + Math.cos(d.at.yaw) * 1.3 };
    const x = (q.area.x0 + q.area.x1) / 2, z = (q.area.z0 + q.area.z1) / 2; if (!b) return { x, z, y: plan.heightAt(x, z) };
    const w = toWorld(b, x, z); return { ...w, y: b.baseY };
  }
  places(kinds: PlaceKind[], near: Vec3 = this.me.pose, open = false): Place[] { return [...this.sim.plan.places.values()].filter(p => kinds.includes(p.kind) && (!open || isOpen(p.hours, this.now))).map(p => [dist(this.at(p.id), near), p] as const).sort((a, b) => a[0] - b[0]).map(x => x[1]); }
  staff(place: PlaceId): Person | null { const on = this.sim.service('work').onDuty(place).map(i => this.p(i)).find(Boolean); return on ?? this.folk(p => p.place === place && this.adult(p))[0] ?? null; }
  /** A walkable spot this far from a point, along the streets. */
  street(from: Vec3, min: number, max: number): Vec3 {
    const { plan } = this.sim, c: Vec3[] = []; for (const e of plan.edges) { const a = plan.nodes[e.a], b = plan.nodes[e.b], len = dist(a, b); for (let t = 3; t < len - 2; t += 7) { const k = t / len, side = e.width / 2 - 0.8, nx = -(b.z - a.z) / len, nz = (b.x - a.x) / len, x = a.x + (b.x - a.x) * k + nx * side, z = a.z + (b.z - a.z) * k + nz * side, d = dist(from, { x, z }); if (d > min && d < max) c.push({ x, z, y: plan.heightAt(x, z) }); } }
    const on = c.filter(q => this.coming(q)), l = on.length ? on : c; return l.length ? this.rng.pick(l) : { ...from };
  }

  /** Where the player was and the way they were going. Saved. */ trail: { was: Vec3 | null; course: { x: number; z: number } | null } = { was: null, course: null };
  /** Which way the player has been going. Kept each city minute. */
  heed(): void { const p = this.me.pose, t = this.trail; if (t.was && dist(t.was, p) > 3) { const d = dist(t.was, p); t.course = { x: (p.x - t.was.x) / d, z: (p.z - t.was.z) / d }; } if (!t.was || dist(t.was, p) > 3) t.was = { x: p.x, y: p.y, z: p.z }; }
  /** Is this in front of the player, along the road they are walking? */
  coming(at: { x: number; z: number }): boolean { const c = this.trail.course, p = this.me.pose, d = dist(p, at); if (!c || d < 6) return true; return ((at.x - p.x) * c.x + (at.z - p.z) * c.z) / d > 0.35; }

  // ---------- names and words ----------
  name(id: PersonId): Name {
    const p = this.sim.person(id), a = this.age(id), { family: f, given: g, latin } = p.name;
    if (a < 18) return { ko: closed(g) ? `${g}이` : g, fr: g, en: latin.split(' ')[0] || g };
    return { ko: a >= 68 ? `${f}${g} ${p.sex === 'f' ? '할머니' : '할아버지'}` : `${f}${g} 씨`, fr: `${p.sex === 'f' ? 'Mme' : 'M.'} ${f}`, en: this.ko ? latin : `${p.sex === 'f' ? 'Mme' : 'M.'} ${f}` };
  }
  placeName(id: PlaceId): Name { const n = this.sim.place(id).name; return { ko: n.text, fr: n.text, en: n.en }; }
  address(id: PlaceId): Name { const b = this.sim.plan.buildings.get(this.sim.place(id).building!), st = b && this.sim.plan.brief.streets.find(x => x.id === b.street); const f = this.sim.place(id).floor; if (!b) return this.placeName(id); const s = st?.name ?? this.sim.plan.brief.quarters.find(q => q.id === b.quarter)!.name; return { ko: `${s.text} ${b.number}${f ? ` ${f + 1}층` : ''}`, fr: `${b.number}, ${s.text.charAt(0).toLowerCase()}${s.text.slice(1)}${f ? `, ${f}${f === 1 ? 'er' : 'e'} étage` : ''}`, en: `${b.number} ${s.en}${f ? `, floor ${this.ko ? f + 1 : f}` : ''}` }; }
  money(m: Money): Name { const t = this.sim.lang.money(m); return { ko: t, fr: t, en: t }; }
  txt(t: Txt, v: Vars = {}): LocalText { const l = this.ko ? 'ko' : 'fr'; return { text: fill(t[l], v, l), en: fill(t.en, v, 'en'), ...(t.check ? { check: t.check } : {}) }; }
  line(who: PersonId, t: Txt, v: Vars = {}, acts: Act[] = []): Action & { do: 'say' } {
    const p = this.p(who), casual = p && (this.view(who).speech === 'casual' || (this.age(who) < 13 && !!(t.koC || t.frC))), l = this.ko ? 'ko' : 'fr', raw = (casual && (this.ko ? t.koC : t.frC)) || t[l], text = fill(raw, v, l);
    this.english.set(text, fill(t.en, v, 'en')); if (this.english.size > 400) this.english.delete(this.english.keys().next().value!);
    const meaning: Meaning = { acts, manner: { level: casual ? 'casual' : 'polite', courtesy: 0.3, warmth: 0.3 }, clarity: 1, slips: [], lost: [] };
    return { do: 'say', text, to: [PLAYER], meaning };
  }
  /** The answer to something heard: a line, then deeds. */
  reply(who: PersonId, t: Txt, v: Vars = {}, acts: Act[] = [], then: Action[] = []): Response { return { say: [], do: [this.line(who, t, v, acts), ...then] }; }
  readonly quiet: Response = { say: [], do: [] };
  /** Turn to the player and begin to speak. False when the moment is wrong. */
  speak(who: PersonId, t: Txt, v: Vars = {}, acts: Act[] = []): boolean {
    const talk = this.sim.service('talk'), cur = talk.current(PLAYER), p = this.p(who); if (!p || this.sim.skipping || dist(p.pose, this.me.pose) > 7 || (cur && !cur.people.includes(who))) return false;
    if (!cur) { if (talk.current(who)) return false; this.halt(who); talk.open([PLAYER, who]); }
    p.pose.yaw = Math.atan2(this.me.pose.x - p.pose.x, this.me.pose.z - p.pose.z); this.sim.act(who, this.line(who, t, v, acts)); return true;
  }
  /** Say something in passing, without stopping anyone. */
  bark(who: PersonId, t: Txt, v: Vars = {}, acts: Act[] = []): boolean { const p = this.p(who); if (!p || this.sim.skipping || this.sim.service('talk').current(PLAYER) || dist(p.pose, this.me.pose) > 14) return false; this.sim.act(who, this.line(who, t, v, acts)); return true; }
  notice(t: Txt, v: Vars = {}, tone: 'plain' | 'good' | 'bad' = 'plain'): void { this.sim.bus.emit('notice', { text: this.txt(t, v), tone }); }

  // ---------- feet ----------
  go(who: PersonId, to: PlaceId | Vec3, run = false): boolean { this.moving = true; try { return this.sim.act(who, { do: 'go', to, run }).ok; } finally { this.moving = false; } }
  halt(who: PersonId): void { this.sent.delete(who); this.moving = true; try { this.sim.act(who, { do: 'stop' }); } finally { this.moving = false; } }
  gap(who: PersonId, to: Vec3 = this.me.pose): number { const p = this.sim.person(who).pose; return Math.hypot(p.x - to.x, p.z - to.z) + Math.max(0, Math.abs(p.y - to.y) - 2) * 2; }
  /** Walk up to the player; true once close. */
  approach(who: PersonId, stop = 2.2): boolean {
    const d = this.gap(who); if (d < stop + 0.6) { if (this.sent.has(who)) this.halt(who); return true; }
    const last = this.sent.get(who), me = this.me.pose; if (!last || dist(last, me) > 2.5 || !this.sim.service('move').isMoving(who)) { const h = this.sim.person(who).pose, k = Math.max(0, 1 - stop / Math.max(d, 0.01)), to = d < 10 ? { x: h.x + (me.x - h.x) * k, y: me.y, z: h.z + (me.z - h.z) * k } : { x: me.x, y: me.y, z: me.z }; this.sent.set(who, { x: me.x, y: me.y, z: me.z }); this.go(who, to, d > 40); }
    return false;
  }
  /** Lead the player somewhere, waiting when they fall behind. True on arrival. */
  lead(who: PersonId, to: Vec3, wait?: Txt): boolean {
    if (this.gap(who, to) < 3.2) { if (this.sent.has(who)) this.halt(who); return this.gap(who) < 9; }
    const moving = this.sim.service('move').isMoving(who), d = this.gap(who);
    if (d > 13 && moving) { this.halt(who); const p = this.sim.person(who); p.pose.yaw = Math.atan2(this.me.pose.x - p.pose.x, this.me.pose.z - p.pose.z); if (wait) this.bark(who, wait); } else if (d < 9 && !moving) { this.sent.set(who, to); this.go(who, to); }
    return false;
  }

  // ---------- situations ----------
  begin(kind: string, title: Txt, v: Vars, init: Partial<Pick<Sit, 'stage' | 'r' | 'p' | 'i' | 'd' | 'due' | 'shown'>> = {}): Sit {
    const s: Sit = { id: `e:${(++this.ids).toString(36)}`, kind, at: this.now, stage: 'start', stageAt: this.now, r: {}, p: {}, i: {}, d: {}, shown: false, state: 'offered', title: this.txt(title, v), steps: [], ...init };
    this.sits.push(s); if (s.shown) this.show(s); return s;
  }
  stage(s: Sit, stage: string): void { s.stage = stage; s.stageAt = this.now; }
  since(s: Sit): number { return this.now - s.stageAt; }
  show(s: Sit): void { if (s.shown && s.state === 'open') return; s.shown = true; s.state = 'open'; this.sim.bus.emit('errand.opened', { id: s.id, kind: s.kind }); }
  step(s: Sit, key: string, t: Txt, v: Vars = {}, where: { place?: PlaceId; who?: PersonId; spot?: Vec3 } = {}): void { const x = { key, text: this.txt(t, v), done: false, ...where }, i = s.steps.findIndex(y => y.key === key); if (i >= 0) s.steps[i] = { ...x, done: s.steps[i].done }; else s.steps.push(x); }
  tick(s: Sit, key: string): boolean { const x = s.steps.find(y => y.key === key); if (!x || x.done) return false; return (x.done = true); }
  finish(s: Sit, good: boolean, how: string, end?: Txt, v: Vars = {}): void {
    if (s.state === 'done' || s.state === 'failed') return; s.state = good ? 'done' : 'failed'; this.stage(s, how); if (end) s.end = this.txt(end, v); if (good) for (const x of s.steps) x.done = true;
    for (const id of Object.values(s.r)) this.sent.delete(id); if (this.pinned === s.id) this.pinned = null; this.sim.bus.emit('errand.closed', { id: s.id, kind: s.kind, how, good });
  }

  // ---------- what follows from it ----------
  /** The player did something that someone will remember, witnesses saw, and a family will hear about. */
  deed(to: PersonId, about: string, pred: ConceptId, feel: number, by: Partial<Pick<Opinion, 'like' | 'trust' | 'respect' | 'draw' | 'owes'>> = {}, weight = 0.7): void {
    const mind = this.sim.service('mind'), what = { pred, who: { ref: 'person' as const, id: PLAYER }, to: { ref: 'person' as const, id: to }, tense: 'past' as const }, place = this.me.place;
    mind.sway(to, PLAYER, { known: 0.22, ...by }, pred); mind.remember(to, { at: this.now, about: [PLAYER], what, by: PLAYER, place, how: 'saw', weight, feel, sure: 1 });
    for (const w of this.near(this.me.pose, 11, p => p.id !== to).slice(0, 4)) { mind.remember(w.id, { at: this.now, about: [PLAYER, to], what, by: PLAYER, place, how: 'saw', weight: weight * 0.5, feel: feel * 0.6, sure: 1 }); mind.sway(w.id, PLAYER, { like: feel * 0.08, known: 0.06 }, pred); }
    const kin = [...this.parents(to), ...this.kin(to, 'spouse', 'sibling', 'friend', 'parent')].filter((p, i, a) => p.id !== PLAYER && a.indexOf(p) === i && this.age(p.id) >= 14).slice(0, 3);
    // They hear of it when the day lets them, within a few hours.
    for (const w of kin) this.words.push({ at: this.now + this.rng.range(1, 7) * HOUR, to: w.id, from: to, about, feel, pred, told: false, done: false, name: to });
  }
  minute(): void {
    this.heed();
    for (const w of this.words) if (!w.told && this.now >= w.at) { w.told = true; const what = { pred: w.pred, who: { ref: 'person' as const, id: PLAYER }, to: { ref: 'person' as const, id: w.name }, tense: 'past' as const }, m = this.sim.service('mind'); if (!this.p(w.to)) { w.done = true; continue; } m.remember(w.to, { at: this.now, about: [PLAYER, w.name], what, by: PLAYER, place: null, how: 'told', from: w.from, weight: 0.5, feel: w.feel * 0.7, sure: 0.85 }); m.sway(w.to, PLAYER, { like: w.feel * 0.16, trust: w.feel * 0.14, known: 0.12 }, w.pred); }
    if (this.words.length > 60) this.words = this.words.filter(w => !w.done && this.now - w.at < 14 * DAY);
    for (const [k, s] of this.sits.entries()) if ((s.state === 'done' || s.state === 'failed') && this.now - s.stageAt > (s.shown ? 21 : 2) * DAY && this.sits.length > 30) { this.sits.splice(k, 1); break; }
  }
  body(who: PersonId, by: Partial<Person['needs']>, why: ConceptId): void { this.sim.service('body').change(who, by, why); }
  item(id: ItemId | undefined): Item | null { return id ? this.sim.items.get(id) ?? null : null; }
  mine(ok: (i: Item) => boolean): Item | null { return this.sim.carried(PLAYER).find(ok) ?? null; }
  has(i: Item, ...tags: string[]): boolean { const t = this.sim.itemTypes.get(i.type); return !!t && tags.some(x => t.tags.includes(x) || this.isA(t.concept, x) || t.concept.split(/[._]/).includes(x)); }
  edible(i: Item): boolean { const t = this.sim.itemTypes.get(i.type); return !!t && ((t.gives?.fed ?? 0) > 0 || /^(food|drink)\./.test(t.concept)); }
  isA(c: string, family: string): boolean { for (let x: string | undefined = c, n = 0; x && n < 8; n++) { if (x === family || x.startsWith(`${family}.`) || x.startsWith(`${family}_`)) return true; x = this.sim.concepts.get(x as ConceptId)?.isA; } return false; }
  /** Every concept named anywhere in an act. */
  concepts(act: unknown): string[] { const out: string[] = [], go = (v: unknown) => { if (typeof v === 'string') { if (/^[a-z]+\.[a-z_]+$/i.test(v)) out.push(v); } else if (v && typeof v === 'object') for (const x of Object.values(v)) go(x); }; go(act); return out; }
  about(act: unknown, ...families: string[]): boolean { return this.concepts(act).some(c => families.some(f => this.isA(c, f))); }
  /** Good manners towards this listener, -1..1. */
  grace(m: Meaning): number { return clamp(m.manner.courtesy * 0.6 + m.manner.warmth * 0.4 + (m.manner.level === 'formal' ? 0.2 : m.manner.level === 'casual' ? -0.2 : 0), -1, 1); }
}
/** The same intention comes in several grammars. "I'll drop by" and "I won't say anything" are promises; "I'm paying now" is paying. */
export function tame(a: Act): Act {
  if (a.act !== 'tell' || a.prop.who?.ref !== 'me' && a.prop.who) return a; const p = a.prop; if (p.pred === 'act.pay' && !p.not && p.tense !== 'past' && p.mode !== 'can') return { act: 'pay', ...(p.money ? { money: p.money } : {}) };
  return p.tense === 'future' && p.who?.ref === 'me' ? { act: 'promise', prop: p } : a;
}
export const T = (ko: string, fr: string, en: string, o: Partial<Txt> = {}): Txt => ({ ko, fr, en, ...o });
export { DAY, HOUR, MINUTE };
export type { GameTime };
