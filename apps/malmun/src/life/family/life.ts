import { clamp, dateOf, DAY, dist, HOUR, holidayOn, isOpen, meaning, MINUTE, nextAt, PLAYER, type Act, type BondKind, type ConceptId, type GameTime, type Heard, type Action, type Lang, type LocalText, type Manner, type Person, type PersonId, type PlaceId, type PlaceKind, type Prop, type Ref, type Registry, type Response, type Rng, type ServiceMap } from '../../core';
import type { ChildRecord, Chore, Entry, HomeState, HurtKind, Pending, Plan, PlanKind, Stage, Tie } from './contract';
import { ageAt, couldLove, heartOf, sore, spark, willDate, willLove, willMarry, willMoveIn, willParent, type Answer } from './heart';
import { agreed, already } from '../../people/mind/meeting';
import { dayWord, hourWord, phrase, type Fill } from './phrases';
import { relationWord } from './kin';

export interface Wish { who: PersonId; key: string; fill: Fill; act: Act; what?: string; plan?: string; until: GameTime; /** Rings when they are not in the same room. */ phone?: boolean }
export interface State {
  ties: Record<PersonId, Tie>; plans: Plan[]; pending: Pending | null; wishes: Wish[]; children: Record<PersonId, ChildRecord>; home: HomeState; book: Entry[];
  expecting: { due: GameTime; parents: PersonId[]; adoption: boolean; told: boolean } | null; lies: { to: PersonId; near: PersonId | null; at: GameTime; what: string }[]; n: number; gifts: { to: PersonId; at: GameTime }[]; day: number;
}
export const fresh = (): State => ({ ties: {}, plans: [], pending: null, wishes: [], children: {}, home: { chores: { dishes: 0.1, floor: 0.2, laundry: 0.2, rubbish: 0.1 }, done: {}, suppers: 0, lastSupper: 0 }, book: [], expecting: null, lies: [], n: 0, gifts: [], day: -1 });
export const COUPLE: Stage[] = ['dating', 'engaged', 'married'];
const HURT: Record<HurtKind, { pred: ConceptId; weight: number; like: string[] }> = {
  stood_up: { pred: 'act.wait', weight: 0.5, like: ['act.wait', 'act.come', 'act.arrive', 'act.meet', 'act.forget', 'act.be_late', 'quality.late'] }, chores: { pred: 'act.clean', weight: 0.35, like: ['act.clean', 'act.wash', 'act.help', 'act.do', 'act.wash_dishes', 'act.laundry'] },
  forgot_day: { pred: 'act.forget', weight: 0.4, like: ['act.forget', 'act.know', 'event.birthday', 'event.anniversary'] }, words: { pred: 'act.be_rude', weight: 0.45, like: ['act.be_rude', 'act.say', 'act.insult', 'act.shout', 'act.speak', 'act.hurt', 'quality.rude', 'feeling.angry'] },
  absent: { pred: 'act.ignore', weight: 0.35, like: ['act.ignore', 'act.come', 'act.call', 'act.meet', 'act.work', 'feeling.busy', 'act.leave'] }, promise: { pred: 'act.break_promise', weight: 0.35, like: ['act.break_promise', 'act.promise', 'act.keep_promise', 'act.forget'] }, lie: { pred: 'act.lie', weight: 0.55, like: ['act.lie', 'act.say', 'act.tell', 'quality.dishonest', 'quality.honest'] },
};

/** What an apology names, in the player's own words. */
const NAMED: Record<HurtKind, RegExp> = {
  stood_up: /늦|기다리|못 [가와]|안 [가와]|바람맞|retard|attend|venue?\b|lapin/i, chores: /설거지|청소|집안일|빨래|vaisselle|ménage|maison/i, forgot_day: /잊|까먹|깜빡|생일|기념일|oubli|anniversaire/i, words: /말|화내|화를|소리|심했|\bdit|cri[ée]|parl[ée]|énerv|mots/i,
  absent: /바빴|바빠|못 봐|못 봤|연락|occupé|absente?|pas été là|nouvelles/i, promise: /약속|promis|promesse/i, lie: /거짓말|솔직|사실|menti|vérité/i,
};
const CHORE: [Chore, RegExp][] = [['dishes', /설거지|vaisselle/i], ['laundry', /빨래|세탁기|lessive|linge/i], ['rubbish', /쓰레기|분리수거|poubelle/i], ['floor', /청소|ménage|aspirateur|balai/i]];

export class Life {
  s: State = fresh(); readonly lang: Lang; private english = new Map<string, string>();
  constructor(readonly reg: Registry, readonly rng: Rng) { this.lang = reg.sim.city === 'yunpo' ? 'ko' : 'fr'; }
  get sim() { return this.reg.sim; }
  get now() { return this.sim.now; }
  get mind() { return this.sim.service('mind'); }
  get society() { return this.sim.service('society'); }
  maybe<K extends keyof ServiceMap>(k: K): ServiceMap[K] | null { try { return this.sim.service(k); } catch { return null; } }
  L(ko: string, fr: string, en: string): LocalText { return { text: this.lang === 'ko' ? ko : fr, en }; }
  notice(t: LocalText, tone: 'plain' | 'good' | 'bad' = 'plain') { this.sim.bus.emit('notice', { text: t, tone }); }
  write(who: PersonId[], t: LocalText) { this.s.book.push({ at: this.now, who, text: t }); }
  name(id: PersonId): string { const p = this.sim.person(id); return p.name.given || p.name.family; }
  /** Given name in Latin letters: 신민서 is written Shin Minseo, Nadia Haddad the other way round. */
  en(id: PersonId): string { const n = this.sim.person(id).name, l = n.latin.split(' '); return (this.lang === 'ko' ? l.at(-1) : l[0]) || n.given; }
  alive(id: PersonId): boolean { const p = this.sim.people.get(id); return !!p && p.died === undefined; }

  // ---------- speaking ----------
  casual(who: PersonId, to: PersonId = PLAYER): boolean { return this.mind.opinion(who, to).speech === 'casual'; }
  line(who: PersonId, key: string, fill: Fill, act: Act, manner: Partial<Manner> = {}): Action {
    const me = this.sim.person(who), you = this.sim.player, c = this.casual(who) || key.startsWith('kid') || key.startsWith('teen') || key === 'grown', t = phrase(this.lang, key, c, { f: me.sex === 'f', yf: you.sex === 'f', ...fill }); return this.words(who, t, act, { level: c ? 'casual' : 'polite', warmth: 0.4, ...manner });
  }
  words(who: PersonId, t: LocalText, act: Act, manner: Partial<Manner> = {}): Action { this.english.set(`${who}|${t.text}`, t.en); return { do: 'say', text: t.text, to: [PLAYER], meaning: meaning(act, manner) }; }
  /** The English written for a line of ours; null when the line is someone else's. */
  takeEnglish(who: PersonId, text: string): string | null { const k = `${who}|${text}`, e = this.english.get(k); this.english.delete(k); return e ?? null; }
  reply(h: Pick<Heard, 'who'>, key: string, fill: Fill = {}, act: Act = { act: 'yes' }, more: Action[] = []): Response { return { say: [], do: [this.line(h.who.id, key, fill, act), ...more] }; }
  near(id: PersonId): boolean { const a = this.sim.person(id), b = this.sim.player; return dist(a.pose, b.pose) < (a.place && a.place === b.place ? 14 : 6) && Math.abs(a.pose.y - b.pose.y) < 2 && a.place === b.place; }
  awake(id: PersonId): boolean { return this.sim.person(id).doing.act !== 'sleep'; }
  wish(w: Wish) { if (!this.s.wishes.some(x => x.who === w.who && x.key === w.key)) this.s.wishes.push(w); }
  private speakUp(): void {
    const { sim, s } = this; s.wishes = s.wishes.filter(w => w.until > this.now && this.alive(w.who)); if (!s.wishes.length || sim.skipping || sim.service('talk').current(PLAYER) || !this.awake(PLAYER)) return;
    const w = s.wishes.find(w => this.near(w.who) && this.awake(w.who) && !sim.service('talk').current(w.who)), far = !w && s.wishes.find(w => w.phone && dateOf(this.now).hour >= 9 && dateOf(this.now).hour < 22);
    if (w) { s.wishes = s.wishes.filter(x => x !== w); sim.service('move').stop(w.who); const talk = sim.service('talk').open([w.who, PLAYER]); void talk; const p = sim.person(w.who), y = sim.player; p.pose.yaw = Math.atan2(y.pose.x - p.pose.x, y.pose.z - p.pose.z); sim.act(w.who, this.line(w.who, w.key, w.fill, w.act)); this.hold(w); }
    else if (far) { s.wishes = s.wishes.filter(x => x !== far); const a = this.line(far.who, far.key, far.fill, far.act) as Extract<Action, { do: 'say' }>, en = this.takeEnglish(far.who, a.text) ?? '', r = sim.act(far.who, { do: 'phone', to: PLAYER, text: a.text }); if (!r.ok) this.notice({ text: `${this.name(far.who)}: ${a.text}`, en: `${this.en(far.who)}: ${en}` }); this.hold(far); }
  }
  private hold(w: Wish) { if (w.what) this.s.pending = { from: w.who, what: w.what, at: this.now, ...(w.plan ? { plan: w.plan } : {}) }; }

  // ---------- ties ----------
  tie(who: PersonId): Tie { return (this.s.ties[who] ??= { who, stage: 'none', since: this.now, met: this.now, minutes: 0, week: 0, lastSeen: this.now, hurts: [], sorries: 0, flirts: 0, dates: 0, livesWith: false, parentsMet: [], asked: {} }); }
  ties(): Tie[] { return Object.values(this.s.ties).filter(t => this.alive(t.who)); }
  partner(): Tie | null { return this.ties().find(t => COUPLE.includes(t.stage)) ?? null; }
  /** Parents, children, brothers and sisters, grandparents, those who came with a partner, and whoever the town counts as kin. */
  related(who: PersonId): boolean {
    if (this.s.children[who]) return true; const near = ['parent', 'child', 'sibling', 'grandparent', 'grandchild'], b = this.society.bonds(PLAYER).filter(x => near.includes(x.kind)); if (b.some(x => x.b === who) || this.society.bonds(who).some(x => x.b === PLAYER && near.includes(x.kind))) return true;
    const mate = this.partner()?.who; if (mate && mate !== who && this.society.bonds(mate).some(x => x.b === who && near.includes(x.kind))) return true; const k = this.maybe('town')?.kin(PLAYER, who); return !!k && k.key !== 'L' && mate !== who && this.s.ties[who]?.stage !== 'apart' && !this.society.bonds(PLAYER).some(x => x.b === who && ['spouse', 'partner', 'ex'].includes(x.kind));
  }
  taken(who: PersonId, but: PersonId): boolean { return this.society.bonds(who).some(b => (b.kind === 'spouse' || b.kind === 'partner') && b.b !== but && this.alive(b.b)); }
  /** Two-way bond, whatever each is to the other. */
  bond(a: PersonId, b: PersonId, ab: BondKind, ba: BondKind = ab) { const has = (x: PersonId, y: PersonId, k: BondKind) => this.society.bonds(x).some(z => z.b === y && z.kind === k); if (!has(a, b, ab)) this.society.bond({ a, b, kind: ab, since: this.now }); if (!has(b, a, ba)) this.society.bond({ a: b, b: a, kind: ba, since: this.now }); }
  unbond(a: PersonId, b: PersonId, kind: BondKind) { if (this.society.bonds(a).some(z => z.b === b && z.kind === kind)) this.society.unbond(a, b, kind); if (this.society.bonds(b).some(z => z.b === a && z.kind === kind)) this.society.unbond(b, a, kind); }
  stage(t: Tie, to: Stage) { if (t.stage === to) return; const was = t.stage; t.stage = to; t.since = this.now; this.sim.bus.emit('family.stage', { who: t.who, stage: to, was }); }
  private parentsBefore(who: PersonId, id: PersonId): boolean { return this.society.bonds(who).some(b => b.kind === 'child' && b.b === id); }
  parentsOf(who: PersonId): PersonId[] { return this.society.bonds(who).filter(b => b.kind === 'child' && this.alive(b.b)).map(b => b.b); }
  news(pred: ConceptId, who: PersonId) { this.maybe('heart')?.witness({ pred, who: { ref: 'me' }, with: { ref: 'person', id: who }, tense: 'past' }, PLAYER); }
  hurt(who: PersonId, kind: HurtKind, scale = 1) {
    const t = this.tie(who), had = t.hurts.find(h => h.kind === kind), w = HURT[kind].weight * scale * (1 + this.sim.person(who).temper.proud * 0.25); if (had) { had.weight = Math.min(1.2, had.weight + w * 0.7); had.sorry = false; had.told = false; had.at = this.now; } else t.hurts.push({ kind, at: this.now, weight: w, told: false, sorry: false });
    this.mind.sway(who, PLAYER, { like: -w * 0.2, trust: -w * 0.25 }, HURT[kind].pred); this.sim.bus.emit('family.hurt', { who, kind });
    if (COUPLE.includes(t.stage) || t.livesWith || t.stage === 'friends') this.wish({ who, key: `hurt_${kind}`, fill: {}, act: { act: 'complain', prop: { pred: HURT[kind].pred, who: { ref: 'you' } } }, until: this.now + 5 * DAY, what: `hurt:${kind}` });
  }
  mend(t: Tie, kind: HurtKind, by: number) {
    const h = t.hurts.find(h => h.kind === kind); if (!h) return; h.weight -= by; if (h.weight > 0.08) return; t.hurts = t.hurts.filter(x => x !== h); this.mind.sway(t.who, PLAYER, { like: 0.05, trust: 0.06 }, 'act.keep_promise'); this.sim.bus.emit('family.mended', { who: t.who, kind });
    this.s.wishes = this.s.wishes.filter(w => w.what !== `hurt:${kind}` || w.who !== t.who); if (!t.hurts.length && h.told && COUPLE.includes(t.stage)) this.wish({ who: t.who, key: 'made_up', fill: {}, act: { act: 'forgive' }, until: this.now + DAY });
  }

  // ---------- appointments ----------
  plans(who?: PersonId): Plan[] { return this.s.plans.filter(p => (p.state === 'set' || p.state === 'on') && (!who || p.host === who || p.guests.includes(who))).sort((a, b) => a.from - b.from); }
  when(t: GameTime): Fill { return { day: dayWord(this.lang, t, this.now), hour: hourWord(this.lang, t), E: { day: dayWord('en', t, this.now), hour: hourWord('en', t) } }; }
  at(place: PlaceId): Fill { const n = this.sim.place(place).name; return { place: n.text, E: { place: n.en } }; }
  fill(p: Plan): Fill { const a = this.when(p.from), b = this.at(p.place); return { ...a, ...b, E: { ...a.E, ...b.E } }; }
  plan(kind: PlanKind, place: PlaceId, from: GameTime, hours: number, host: PersonId, title: LocalText, opt: Partial<Plan> = {}): Plan {
    const p: Plan = { id: `plan${++this.s.n}`, kind, place, from, until: from + hours * HOUR, host, guests: [], title, state: 'set', minutes: 0, lines: 0, slights: 0, asked: 0, agreed: true, ...opt }; this.s.plans.push(p); if (p.agreed) this.jot(p); return p;
  }
  /** The player said yes: it goes in the notebook. */
  jot(p: Plan) {
    const over = this.clash(p.from, p.id); if (over) this.notice(this.L(`${over.text}. 시간이 겹친다.`, `${over.text} : c’est à la même heure.`, `That clashes with something: ${over.en}.`), 'bad');
    p.agreed = true; const id = `family.${p.id}`, list = this.sim.service('errands'); if (list.list().some(e => e.id === id)) return; const w = this.when(p.from), n = this.sim.place(p.place).name;
    list.add({ id, title: p.title, from: p.host, due: p.until, state: 'open', steps: [{ text: { text: `${w.day} ${w.hour}, ${n.text}`, en: `${w.E!.day}, ${w.E!.hour}, ${n.en}` }, done: false, place: p.place }] });
  }
  end(p: Plan, state: Plan['state']) { p.state = state; const e = this.sim.service('errands').list().find(e => e.id === `family.${p.id}`); if (e) { e.state = state === 'kept' ? 'done' : 'failed'; if (state === 'kept') e.steps.forEach(s => (s.done = true)); } this.sim.bus.emit('family.plan', { id: p.id, state }); if (this.s.plans.length > 60) this.s.plans = this.s.plans.filter(x => x.state === 'set' || x.state === 'on' || x.from > this.now - 90 * DAY); }
  /** Somewhere open at that hour, close to both. */
  spot(kinds: PlaceKind[], t: GameTime, by: Person): PlaceId | null {
    let best: PlaceId | null = null, least = Infinity;
    for (const p of this.sim.plan.places.values()) { if (!kinds.includes(p.kind) || !isOpen(p.hours, t) || !isOpen(p.hours, t + HOUR)) continue; const d = p.doors.length ? this.sim.plan.doors.get(p.doors[0])!.at : { x: p.area.x0, y: 0, z: p.area.z0 }, q = dist(d, by.pose) + kinds.indexOf(p.kind) * 40; if (q < least) { least = q; best = p.id; } }
    return best;
  }
  free(t: GameTime): boolean { return !this.clash(t); }
  meeting(who: PersonId): Plan | null { return this.plans(who).find(p => p.agreed && p.kind !== 'funeral') ?? null; }
  clash(t: GameTime, but?: string): LocalText | null {
    const p = this.plans().find(p => p.id !== but && p.agreed && Math.abs(p.from - t) < 2.5 * HOUR); if (p) return p.title; const j = this.sim.player.job, d = dateOf(t), s = j?.shifts[d.weekday], late = j?.shifts[(d.weekday + 6) % 7]; if (!j) return null;
    return (s && d.hours > s[0] - 1 && d.hours < s[1] + 0.4) || (late && late[1] > 24 && d.hours < late[1] - 23.6) ? this.L(`근무 시간: ${this.sim.place(j.place).name.text}`, `Travail : ${this.sim.place(j.place).name.text}`, `work at ${this.sim.place(j.place).name.en}`) : null;
  }
  arrange(who: PersonId, w: { pred: ConceptId; place: PlaceId; at: GameTime }): Plan {
    const had = this.meeting(who); if (had) return had; const eat = w.pred === 'act.eat', n = this.name(who); return this.plan('meal', w.place, w.at, eat ? 1.75 : 1.25, who, eat ? this.L(`${n} 씨하고 식사`, `Repas avec ${n}`, `A meal with ${this.en(who)}`) : this.L(`${n} 씨 만나기`, `Rendez-vous avec ${n}`, `Meet ${this.en(who)}`));
  }
  /** Next evening with nothing in it. */
  evening(from: GameTime, hour = 19): GameTime { let t = nextAt(from + 3 * HOUR, hour); while (!this.free(t)) t += DAY; return t; }
  /** What the player proposed counts, mistakes included: 세 시 is three o'clock. */
  read(prop: Prop | undefined): { at?: GameTime; place?: PlaceId } {
    let at = prop?.when?.at ?? prop?.when?.from; if (at !== undefined && prop!.when!.at === undefined && dateOf(at).hours === 0) at += (/lunch|breakfast/.test(prop!.pred) ? 12.5 : 19) * HOUR; // only a day was named
    if (at === undefined && prop?.when?.concept) { const c = prop.when.concept, d = Math.floor(this.now / DAY) * DAY; at = c === 'time.tomorrow' ? d + DAY + 19 * HOUR : c === 'time.tonight' || c === 'time.today' ? d + 19 * HOUR : c === 'time.weekend' ? d + ((5 - dateOf(this.now).weekday + 7) % 7) * DAY + 14 * HOUR : undefined; }
    if (at !== undefined && at < this.now + 10 * MINUTE) at = undefined; const w = [prop?.where, prop?.to, prop?.what].find(r => r && (r.ref === 'place' || (r.ref === 'kind' && r.concept.startsWith('place.')))) as Ref | undefined;
    const place = w?.ref === 'place' ? w.id : w?.ref === 'kind' ? this.spot([w.concept.split('.')[1] as PlaceKind], at ?? this.evening(this.now), this.sim.player) ?? undefined : undefined; return { ...(at !== undefined ? { at } : {}), ...(place ? { place } : {}) };
  }
  makeDate(who: PersonId, prop?: Prop, agreed = true): Plan | null {
    const r = this.read(prop), at = r.at ?? this.evening(this.now), h = dateOf(at).hour, place = r.place ?? this.spot(h >= 18 ? ['restaurant', 'cinema', 'cafe', 'bar'] : ['cafe', 'park', 'museum', 'restaurant'], at, this.sim.person(who)) ?? this.spot(['park', 'square', 'cafe'], at, this.sim.person(who)); if (!place) return null;
    return this.plan('date', place, at, 2, who, this.L(`${this.name(who)} 만나기`, `Rendez-vous avec ${this.name(who)}`, `Meet ${this.en(who)}`), { agreed });
  }
  homeOf(who: PersonId): PlaceId | null { const h = this.sim.person(who).household; return h ? this.sim.households.get(h)?.home ?? null : null; }
  /** Where people of this family are due now. */
  expected(who: PersonId): { place: PlaceId; until: GameTime; why: ConceptId } | null { const p = this.plans(who).find(p => this.now >= p.from - 25 * MINUTE && this.now < p.until); return p && who !== PLAYER ? { place: p.place, until: p.until, why: `event.${p.kind}` } : null; }

  private keep(): void {
    const { sim, now } = this, five = Math.floor(now / MINUTE) % 5 === 0;
    for (const p of this.plans()) {
      const crowd = [p.host, ...p.guests].filter(id => id !== PLAYER && this.alive(id));
      if (!p.rung && p.agreed && now >= p.from - HOUR) { p.rung = true; const f = this.fill(p); this.notice({ text: `${p.title.text} · ${f.hour} · ${f.place}`, en: `${p.title.en}, ${f.E!.hour}, ${f.E!.place}` });
        // Somebody in bed with a fever says so, instead of leaving you waiting.
        if (['date', 'meal'].includes(p.kind) && p.host !== PLAYER && !p.guests.length && this.sim.service('body').ill(p.host) && this.sim.person(p.host).needs.health < 0.8) { this.end(p, 'off'); this.wish({ who: p.host, key: 'sick_off', fill: {}, act: { act: 'cancel' }, until: now + 3 * HOUR, phone: true }); continue; } }
      if (now >= p.from - 25 * MINUTE && five) for (const id of crowd) { const q = sim.person(id); if (q.place !== p.place && !sim.service('move').isMoving(id)) sim.act(id, { do: 'go', to: p.place }); }
      if (p.state === 'set' && now >= p.from) { p.state = 'on'; for (const d of sim.place(p.place).doors) { const s = sim.doors.get(d); if (s) s.locked = false; } sim.bus.emit('family.plan', { id: p.id, state: 'on' }); }
      if (p.state !== 'on') continue; const here = this.there(p);
      if (!here && p.came === undefined && p.agreed && !p.rang && p.host !== PLAYER && ['date', 'meal'].includes(p.kind) && now > p.from + 12 * MINUTE && this.sim.person(p.host).place === p.place) { p.rang = true; this.wish({ who: p.host, key: 'where_are_you', fill: {}, act: { act: 'ask', prop: { pred: 'act.exist', who: { ref: 'you' } }, seek: 'where' }, until: p.until, phone: true }); }
      if (here) { p.minutes++; if (p.came === undefined) { p.came = now; this.welcome(p); } }
      if (p.came === undefined && now > Math.min(p.until, p.from + (p.kind === 'date' ? 50 * MINUTE : 2 * HOUR))) { this.missed(p); continue; }
      if (p.kind === 'parents' && here && p.asked < 4 && p.minutes >= 6 + p.asked * 12 && !this.s.pending) this.elderAsks(p);
      if (p.kind === 'wedding' && here && p.minutes === 3) this.wed(p);
      if (now >= p.until) this.kept(p);
    }
  }
  there(p: Plan): boolean { const you = this.sim.player, pl = this.sim.place(p.place); if (you.place === p.place) return true; const host = this.sim.people.get(p.host); if (host && host.id !== PLAYER && dist(host.pose, you.pose) < 5) return true; return !pl.building && you.pose.x > pl.area.x0 - 6 && you.pose.x < pl.area.x1 + 6 && you.pose.z > pl.area.z0 - 6 && you.pose.z < pl.area.z1 + 6; }
  private welcome(p: Plan) { const late = this.now - p.from > 15 * MINUTE; if (p.host === PLAYER) return; const key = p.kind === 'date' ? (late ? 'date_late' : 'date_greet') : p.kind === 'parents' ? 'elder_welcome' : p.kind === 'funeral' || p.kind === 'guest' ? 'mourn_thanks' : 'host_welcome'; const by = p.kind === 'parents' ? p.guests.find(g => g !== PLAYER) ?? p.host : p.host; this.wish({ who: by, key, fill: {}, act: { act: 'greet' }, until: this.now + 20 * MINUTE }); }
  private elderAsks(p: Plan) { const elder = p.guests.find(g => g !== PLAYER && this.alive(g)); if (!elder) return; const q = (['job', 'home', 'met', 'food'] as const)[p.asked++], pred = ({ job: 'act.work', home: 'act.live', met: 'act.meet', food: 'act.eat' } as const)[q]; this.wish({ who: elder, key: `elder_${q}`, fill: {}, act: { act: 'ask', prop: { pred, who: { ref: 'you' } }, ...(q === 'food' ? {} : { seek: q === 'home' ? 'where' as const : q === 'job' ? 'what' as const : 'how' as const }) }, until: this.now + 15 * MINUTE, what: `elder:${q}`, plan: p.id }); }
  private missed(p: Plan) { this.end(p, 'missed'); if (!p.agreed) return; if (p.kind === 'wedding') { const t = this.tie(p.host); this.hurt(p.host, 'stood_up', 2.2); this.stage(t, 'dating'); this.write([p.host], this.L('결혼식에 가지 않았다.', 'Absente du mariage, le tien.', 'You did not come to your own wedding.')); return; } this.hurt(p.host, 'stood_up', p.kind === 'parents' ? 1.5 : 1); if (p.kind === 'parents') for (const g of p.guests) if (g !== PLAYER) this.mind.sway(g, PLAYER, { respect: -0.3, like: -0.15 }, 'act.ignore'); }
  private kept(p: Plan) {
    if (p.came === undefined) return this.missed(p); if (p.kind === 'wedding' && this.tie(p.host).stage === 'engaged') this.wed(p); this.end(p, 'kept'); const t = this.tie(p.host), stay = clamp(p.minutes / ((p.until - p.from) / MINUTE)), talk = clamp(p.lines / 6), good = 0.3 + stay * 0.35 + talk * 0.35 + (p.gift ? 0.15 : 0), late = p.came - p.from > 15 * MINUTE ? 0.04 : 0; const body = this.sim.service('body'); body.change(PLAYER, { mood: 0.12 * good, company: 0.35 * good }, 'act.meet');
    if (p.kind === 'date') { t.dates++; const s = spark(this.sim.person(p.host), this.sim.player); this.mind.sway(p.host, PLAYER, { like: 0.12 * good - late, draw: 0.2 * good * Math.max(-0.2, s), known: 0.1, trust: 0.06 * good }, 'act.meet'); if (t.dates === 1) this.write([p.host], this.L(`${this.sim.place(p.place).name.text}에서 처음 둘이 만났다.`, `Premier rendez-vous : ${this.sim.place(p.place).name.text}.`, `First evening together, at ${this.sim.place(p.place).name.en}.`)); if (t.stage !== 'dating' && !COUPLE.includes(t.stage) && t.dates >= 2 && this.mind.opinion(p.host, PLAYER).draw > 0.2 && !this.partner()) this.together(t); }
    else if (p.kind === 'parents') { for (const g of p.guests) { if (g === PLAYER || !this.alive(g)) continue; const n = (p.done ?? 0) * 0.08 + stay * 0.1 + (p.gift ? 0.15 : -0.04) - p.slights * 0.15; this.mind.sway(g, PLAYER, { like: n, respect: n * 1.2, trust: n * 0.8, known: 0.25 }, 'act.visit'); if (!t.parentsMet.includes(g)) t.parentsMet.push(g); const ok = this.mind.opinion(g, PLAYER).respect > 0; this.wish({ who: g, key: ok ? 'elder_bless' : 'elder_wait', fill: { name: this.name(p.host), E: { name: this.en(p.host) } }, act: ok ? { act: 'accept' } : { act: 'dont_know' }, until: this.now + 20 * MINUTE }); } this.write([p.host, ...p.guests.filter(g => g !== PLAYER)], this.L(`${this.name(p.host)}의 부모님을 만났다.`, `Dîner chez les parents de ${this.name(p.host)}.`, `Dinner with ${this.en(p.host)}’s parents.`)); }
    else { for (const g of [p.host, ...p.guests]) if (g !== PLAYER && this.alive(g)) this.mind.sway(g, PLAYER, { like: 0.07 * good, known: 0.06, trust: 0.03 }, 'act.visit'); if (p.kind === 'holiday' || p.kind === 'funeral' || p.kind === 'guest') this.write([p.host], p.title); if (p.kind === 'funeral') this.mind.sway(p.host, PLAYER, { trust: 0.15, like: 0.08 }, 'act.comfort'); }
  }

  // ---------- turning points ----------
  together(t: Tie) { if (this.related(t.who)) return; this.stage(t, 'dating'); this.bond(PLAYER, t.who, 'partner'); if (this.lang === 'fr') this.mind.opinion(t.who, PLAYER).speech = this.mind.opinion(PLAYER, t.who).speech = 'casual'; this.news('act.start_dating', t.who); this.write([t.who], this.L(`${this.name(t.who)}, 우리 사귄다.`, `Avec ${this.name(t.who)}, on est ensemble.`, `You and ${this.en(t.who)} are together.`)); }
  engage(t: Tie) {
    this.stage(t, 'engaged'); this.write([t.who], this.L('결혼하기로 했다.', 'On va se marier.', 'You decided to marry.')); let at = Math.floor(this.now / DAY) * DAY + (((5 - dateOf(this.now).weekday + 7) % 7) + 7) * DAY + 11 * HOUR; while (!this.free(at)) at += DAY;
    const place = this.lang === 'fr' ? this.spot(['cityhall', 'worship', 'hotel', 'square'], at, this.sim.player) ?? this.first(['cityhall', 'square', 'park']) : this.spot(['hotel', 'worship', 'cityhall', 'square'], at, this.sim.player) ?? this.first(['hotel', 'cityhall', 'park']); t.wedding = at; const guests = this.guests(t.who);
    this.plan('wedding', place ?? this.homeOf(t.who) ?? [...this.sim.plan.places.keys()][0], at, 3, t.who, this.L(`결혼식`, `Ton mariage`, 'Your wedding'), { guests }); const w = this.when(at); this.notice(this.L(`결혼식은 ${w.day} ${w.hour}.`, `Le mariage : ${w.day}, ${w.hour}.`, `The wedding is on ${w.E!.day} at ${w.E!.hour}.`), 'good');
  }
  first(kinds: PlaceKind[]): PlaceId | null { for (const k of kinds) for (const p of this.sim.plan.places.values()) if (p.kind === k) return p.id; return null; }
  /** Those who would really come: people who like the player, and the other's family. */
  guests(who: PersonId): PersonId[] { const kin = this.society.bonds(who).filter(b => b.kind !== 'ex' && b.b !== PLAYER).map(b => b.b), mine = this.ties().filter(t => t.who !== who && t.stage !== 'apart' && this.mind.opinion(t.who, PLAYER).like > 0.15).map(t => t.who); return [...new Set([...kin, ...mine])].filter(id => this.alive(id)).slice(0, 30); }
  private wed(p: Plan) {
    const t = this.tie(p.host), here = p.guests.filter(g => this.alive(g) && this.sim.person(g).place === p.place), ko = this.lang === 'ko', me = this.sim.person(p.host), same = me.sex === this.sim.player.sex; let gifts = 0;
    for (const g of here) { const o = this.mind.opinion(g, PLAYER), sum = ko ? (o.like > 0.45 ? 100000 : 50000) : o.like > 0.45 ? 5000 : 2000; if (this.sim.pay(g, PLAYER, sum, 'event.wedding')) gifts += sum; }
    const meal = here.length * (ko ? 45000 : 3000); if (meal && !this.sim.pay(PLAYER, p.place, meal, 'food.meal')) this.sim.pay(PLAYER, p.place, Math.max(0, Math.min(this.sim.player.money, meal)), 'food.meal');
    this.stage(t, 'married'); t.bond = same && ko ? 'witnessed' : 'registered'; this.unbond(PLAYER, p.host, 'partner'); this.bond(PLAYER, p.host, 'spouse'); this.news('act.get_married', p.host); if (!t.livesWith) this.moveIn(t);
    this.write([p.host, ...here], this.L(`${this.name(p.host)}, 우리 결혼했다. 손님 ${here.length}명.`, `Mariage avec ${this.name(p.host)}. ${here.length} invité${here.length > 1 ? 's' : ''}.`, `You married ${this.en(p.host)}. ${here.length} guest${here.length === 1 ? '' : 's'} came.`)); this.notice(gifts ? this.L(`결혼했다! 축의금 ${this.sim.lang.money(gifts)}`, `Mariés ! La cagnotte : ${this.sim.lang.money(gifts)}`, `Married! Your guests gave ${this.sim.lang.money(gifts)}.`) : this.L('결혼했다!', 'Mariés !', 'Married!'), 'good'); this.sim.service('body').change(PLAYER, { mood: 0.4, company: 0.5 }, 'act.get_married');
  }
  part(t: Tie, byThem: boolean) {
    const was = t.stage; for (const p of this.plans(t.who)) if (p.kind !== 'funeral') this.end(p, 'off'); this.stage(t, 'apart'); this.unbond(PLAYER, t.who, was === 'married' ? 'spouse' : 'partner'); this.bond(PLAYER, t.who, 'ex'); if (t.livesWith) this.moveOut(t); delete t.wedding; delete t.bond; t.hurts = []; this.s.wishes = this.s.wishes.filter(w => w.who !== t.who); this.news('act.break_up', t.who);
    this.mind.sway(t.who, PLAYER, byThem ? { draw: -0.3 } : { like: -0.25, draw: -0.2, trust: -0.2 }, 'act.break_up'); this.sim.service('body').change(PLAYER, { mood: was === 'married' ? -0.45 : -0.25 }, 'act.break_up'); this.write([t.who], this.L(`${this.name(t.who)}, 헤어졌다.`, `Séparation d’avec ${this.name(t.who)}.`, `You and ${this.en(t.who)} parted.`));
  }

  // ---------- one roof ----------
  household() { const p = this.sim.player; if (p.household && this.sim.households.has(p.household)) return this.sim.households.get(p.household)!; const id = this.sim.newId('h'), h = { id, home: null, members: [PLAYER], rent: 0, rentTo: null, money: 0, paidUntil: this.now }; this.sim.households.set(id, h); p.household = id; return h; }
  members(): PersonId[] { const h = this.sim.player.household; return h ? (this.sim.households.get(h)?.members ?? []).filter(id => this.alive(id)) : []; }
  private leave(id: PersonId) { const h = this.sim.person(id).household; if (!h) return; const o = this.sim.households.get(h); if (o) { /* Everybody takes their part of the common purse. */ const grown = o.members.filter(m => m === PLAYER || ageAt(this.sim.person(m), this.now) >= 19).length, part = ageAt(this.sim.person(id), this.now) >= 19 || id === PLAYER ? Math.floor(o.money / Math.max(1, grown)) : 0; if (part > 0) this.sim.pay(o.id, id, part, 'act.share'); o.members = o.members.filter(m => m !== id); if (!o.members.length) { if (o.money > 0) this.sim.pay(o.id, id, o.money, 'act.share'); this.sim.households.delete(h); } } this.sim.person(id).household = null; }
  /** Which home could hold everyone, theirs or the player's. */
  roof(who: PersonId): 'mine' | 'theirs' | null { const kids = this.minors(who).length, mine = this.homeOf(PLAYER), theirs = this.homeOf(who), n = this.members().length || 1, room = (h: PlaceId | null, k: number) => !!h && this.sim.place(h).capacity >= k, shared = this.sim.households.get(this.sim.person(who).household!)?.members.filter(m => m !== who && !this.minors(who).includes(m)).length ?? 0; if (room(mine, n + 1 + kids)) return 'mine'; if (!shared && room(theirs, n + 1 + kids)) return 'theirs'; return mine ? (room(mine, 2) ? 'mine' : null) : null; }
  minors(who: PersonId): PersonId[] { return this.society.bonds(who).filter(b => b.kind === 'parent' && this.alive(b.b) && ageAt(this.sim.person(b.b), this.now) < 19).map(b => b.b); }
  moveIn(t: Tie): boolean {
    const where = this.roof(t.who); if (!where) return false; const kids = this.minors(t.who).filter(k => this.sim.person(k).household === this.sim.person(t.who).household); t.home = where; t.livesWith = true; const old = this.homeOf(PLAYER);
    // One roof, one rent: the old room is given up, the deposit comes back and the things come along.
    if (where === 'theirs') { this.maybe('homes')?.leave(); const to = this.homeOf(t.who); if (old && to) for (const i of [...this.sim.items.values()]) if (i.owner === PLAYER && i.at.in === 'place' && i.at.id === old) this.sim.shift(i.id, { in: 'place', id: to }, PLAYER); }
    if (where === 'mine') { const h = this.household(); for (const id of [t.who, ...kids]) { this.leave(id); this.sim.person(id).household = h.id; if (!h.members.includes(id)) h.members.push(id); } } else { const h = this.sim.households.get(this.sim.person(t.who).household!)!, mine = this.members(); for (const id of mine.length ? mine : [PLAYER]) { this.leave(id); this.sim.person(id).household = h.id; if (!h.members.includes(id)) h.members.push(id); } }
    for (const id of [PLAYER, t.who]) this.s.home.done[id] = 0; const under = this.sim.households.get(this.sim.player.household!)!; if (under.home) this.sim.bus.emit('home.rented', { household: under.id, home: under.home }); this.write([t.who], this.L(`${this.name(t.who)}, 같이 살기 시작했다.`, `${this.name(t.who)} et toi, sous le même toit.`, `You and ${this.en(t.who)} share a home.`)); return true;
  }
  moveOut(t: Tie) {
    const go = t.home === 'theirs' ? [PLAYER] : [t.who, ...this.minors(t.who).filter(k => !this.s.children[k]?.parents.includes(PLAYER))], used = new Set([...this.sim.households.values()].map(h => h.home)), empty = [...this.sim.plan.places.values()].find(p => p.kind === 'home' && !used.has(p.id)); t.livesWith = false; delete t.home; delete this.s.home.done[t.who];
    for (const id of go) this.leave(id); if (go[0] === PLAYER) { const h = this.household(), l = this.maybe('homes')?.lease(); if (l) { h.home = l.home; h.rent = l.rent; } else this.notice(this.L('살 곳을 다시 구해야 한다.', 'Il faut retrouver un logement.', 'You need somewhere to live.'), 'bad'); return; }
    const id = this.sim.newId('h'); this.sim.households.set(id, { id, home: empty?.id ?? null, members: go, rent: 0, rentTo: null, money: 0, paidUntil: this.now + 7 * DAY }); for (const g of go) this.sim.person(g).household = id;
  }
  chore(who: PersonId, what: Chore) { const c = this.s.home.chores, mins = { dishes: 20, floor: 25, laundry: 35, rubbish: 10 }[what]; c[what] = 0; this.s.home.done[who] = (this.s.home.done[who] ?? 0) + mins; if (who === PLAYER) for (const t of this.ties()) if (t.livesWith) this.mend(t, 'chores', 0.14); }
  private housework() {
    const h = this.s.home, all = this.members().filter(id => id !== PLAYER && ageAt(this.sim.person(id), this.now) >= 8); const home = this.homeOf(PLAYER); if (!home) return;
    for (const id of all) { const p = this.sim.person(id); if (p.place !== home || !this.awake(id)) continue; const worst = (Object.keys(h.chores) as Chore[]).sort((a, b) => h.chores[b] - h.chores[a])[0], grown = ageAt(p, this.now) >= 19, will = (grown ? 0.35 : 0.1) + p.temper.formal * 0.12 + (this.s.ties[id]?.asked.chores ? 0.15 : 0); if (h.chores[worst] > 0.35 && this.rng.chance(will)) { p.doing = { act: 'clean', since: this.now, until: this.now + 25 * MINUTE }; this.chore(id, worst); } }
  }

  // ---------- being heard ----------
  answer(h: Heard): Response | null {
    const q = this.s.pending; if (!q || q.from !== h.who.id || h.from.id !== PLAYER) return null; const yes = h.act.act === 'yes' || h.act.act === 'accept' || h.act.act === 'promise' || h.act.act === 'love', no = h.act.act === 'no' || h.act.act === 'decline', plan = q.plan ? this.s.plans.find(p => p.id === q.plan) : undefined, t = this.tie(h.who.id), [topic, detail] = q.what.split(':');
    const done = () => { this.s.pending = null; };
    if (topic === 'elder' && plan) { if (['greet', 'farewell', 'repair', 'order', 'call'].includes(h.act.act)) return null; done(); let good = h.act.act !== 'dont_know' && h.act.act !== 'insult' && h.line.meaning.manner.level !== 'casual'; if (detail === 'job' && h.act.act === 'tell') { const said = [h.act.prop.pred, h.act.prop.what?.ref === 'kind' ? h.act.prop.what.concept : ''].find(c => c.startsWith('job.')), real = this.sim.player.job?.role; const spot = h.act.prop.pred === 'act.work' && h.act.prop.where?.ref === 'kind' ? h.act.prop.where.concept.split('.')[1] : null, job = this.sim.player.job; if ((said && !h.act.prop.not && said !== real) || (spot && !h.act.prop.not && !h.act.prop.mode && h.act.prop.tense !== 'past' && h.act.prop.tense !== 'future' && (!job || this.sim.place(job.place).kind !== spot))) this.s.lies.push({ to: h.who.id, near: plan.host, at: this.now, what: said ?? `place.${spot}` }); } if (detail === 'food' && h.act.act === 'no') good = false; if (good) plan.done = (plan.done ?? 0) + 1; return this.reply(h, good ? 'elder_good' : 'elder_hm', {}, good ? { act: 'yes' } : { act: 'dont_know' }); }
    if (topic === 'name') { const n = this.nameSaid(h); if (!n) return null; done(); this.onName?.(n); return this.reply(h, 'name_ok', { name: n, E: { name: n } }, { act: 'accept' }); }
    if (!yes && !no) return null;
    switch (topic) {
      case 'date': case 'meal': case 'parents': case 'holiday': case 'guest': { if (!plan) return null; done(); if (yes) { this.jot(plan); this.mind.sway(h.who.id, PLAYER, { like: 0.03 }, 'act.meet'); return this.reply(h, 'see_you', this.fill(plan), { act: 'accept' }); } this.end(plan, 'off'); return this.reply(h, 'too_bad', {}, { act: 'dont_know' }); }
      case 'marry': done(); if (yes) { this.engage(t); return this.reply(h, 'marry_yes', {}, { act: 'love' }); } this.mind.sway(h.who.id, PLAYER, { draw: -0.05 }, 'act.get_married'); return this.reply(h, 'too_bad', {}, { act: 'dont_know' });
      case 'child': done(); t.wantsChild = yes; if (yes) { this.expect(t); return this.reply(h, 'child_yes', {}, { act: 'love' }); } return this.reply(h, 'child_time', {}, { act: 'dont_know' });
      case 'love': done(); if (yes) { this.mind.sway(h.who.id, PLAYER, { draw: 0.08, trust: 0.05 }, 'act.like'); if (t.stage === 'friends' || t.stage === 'acquainted') this.together(t); return this.reply(h, 'love_yes', {}, { act: 'love' }); } return this.reply(h, 'too_bad', {}, { act: 'dont_know' });
      default: return null;
    }
  }
  onName?: (n: string) => void; onExpect?: (t: Tie) => void;
  expect(t: Tie) { this.onExpect?.(t); }
  /** A name in whatever sentence carries it: "지우 어때?", "이름은 지우로 해요", "On l’appelle Léon". */
  private nameSaid(h: Heard): string | null {
    if (['yes', 'no', 'thank', 'greet', 'farewell', 'repair', 'dont_know', 'love', 'apologize'].includes(h.act.act)) return null; const t = h.line.text.replace(/[“”"«».!?…,]/g, ' ').replace(/\s+/g, ' ').trim(); if (!t) return null;
    if (this.lang === 'ko') { if (/^[가-힣]{1,4}$/.test(t)) return /^(글쎄|저기요?|여보|자기야?|잠깐만?|아직)$/.test(t) ? null : t; return t.match(/([가-힣]{2,4}?)(?:이?라고|으?로|이?는|은|이)?\s*(?:어때요?|어떨까요?|하자|해요|할까요?|합시다|좋아요?|좋겠어요?|좋겠다|지어요|짓자|부르자|불러요)$/)?.[1] ?? null; }
    const w = t.split(' '), names = w.filter((x, i) => /^\p{Lu}\p{Ll}+(-\p{Lu}\p{Ll}+)?$/u.test(x) && (i > 0 || w.length === 1)); return names.at(-1) ?? null;
  }

  /** Said to family, words of love are only a misunderstanding. */
  private kin(h: Pick<Heard, 'who'>): Response | null { return this.related(h.who.id) ? this.reply(h, 'date_family', {}, { act: 'decline' }) : null; }
  askOut(h: Heard<'ask_out'>): Response {
    const no = this.kin(h); if (no) return no; const had = this.meeting(h.who.id); if (had) return { say: [], do: [this.words(h.who.id, already(this.sim, { at: had.from, place: had.place }, this.casual(h.who.id)), { act: 'yes' })] };
    const w = h.who, t = this.tie(w.id), o = this.mind.opinion(w.id, PLAYER), a: Answer = COUPLE.includes(t.stage) ? (sore(t) > 0.6 ? { yes: false, why: 'hurt' } : { yes: true }) : willDate(w, h.from, o, t, this.taken(w.id, PLAYER), !!this.partner() && this.partner()!.who !== w.id, this.now);
    if (a.yes) { const p = this.makeDate(w.id, h.act.prop); if (!p) return this.reply(h, 'date_not_yet', {}, { act: 'dont_know' }); this.mind.sway(w.id, PLAYER, { draw: 0.05 }, 'act.court'); return this.reply(h, 'date_yes', this.fill(p), { act: 'accept' }); }
    const key = ({ young: 'date_young', taken: 'date_taken', you_taken: 'date_you_taken', no_spark: 'date_no_spark', hurt: 'date_hurt' } as Record<string, string>)[a.why] ?? 'date_not_yet'; this.mind.sway(w.id, PLAYER, a.why === 'young' ? { like: -0.4, respect: -0.5 } : a.why === 'you_taken' ? { respect: -0.12, trust: -0.1 } : a.why === 'not_yet' ? {} : { draw: -0.03 }, 'act.court'); if (a.why === 'you_taken') this.betrayed(w.id);
    return this.reply(h, key, {}, { act: 'decline' });
  }
  /** Asking someone else out travels home. */
  private betrayed(other: PersonId) { const t = this.partner(); if (t && t.who !== other && (this.near(t.who) || this.society.bonds(t.who).some(b => b.b === other) || this.rng.chance(0.3))) this.hurt(t.who, 'lie', 1.4); }
  flirt(h: Heard<'flirt'>): Response {
    const no = this.kin(h); if (no) return no;
    if (/좋아해|좋아합니다|좋아하고/.test(h.line.text) && this.tie(h.who.id).stage !== 'married') return this.love({ ...h, act: { act: 'love' } } as Heard<'love'>) ?? this.reply(h, 'flirt_flat', {}, { act: 'thank' }); // 좋아해요 is a confession
    const w = h.who, t = this.tie(w.id), couple = COUPLE.includes(t.stage), ok = couldLove(w, h.from, this.now) && couldLove(h.from, h.from, this.now) !== undefined; if (ageAt(w, this.now) < 20) { this.mind.sway(w.id, PLAYER, { like: -0.4, respect: -0.5 }, 'act.court'); return this.reply(h, 'date_young', {}, { act: 'farewell' }); }
    t.flirts++; const s = spark(w, h.from), o = this.mind.opinion(w.id, PLAYER); if (this.partner() && !couple) this.betrayed(w.id); if (!couple && (!ok || s < 0.05 || t.flirts > 3 || this.taken(w.id, PLAYER))) { const stop = t.flirts > 2 || o.like < -0.05; this.mind.sway(w.id, PLAYER, { like: stop ? -0.08 : -0.01, draw: -0.02 }, 'act.court'); return this.reply(h, stop ? 'flirt_stop' : 'flirt_flat', {}, stop ? { act: 'forbid', prop: { pred: 'act.court' } } : { act: 'thank' }); }
    const kind = clamp(0.5 + h.line.meaning.manner.courtesy * 0.4 + h.line.meaning.manner.warmth * 0.3); this.mind.sway(w.id, PLAYER, { draw: 0.07 * kind * (0.4 + Math.max(0, s)), known: 0.02 }, 'act.court'); return this.reply(h, 'flirt_back', {}, { act: 'tease' });
  }
  love(h: Heard<'love'>): Response | null {
    const w = h.who, t = this.tie(w.id); if (this.s.children[w.id]) return null; if (this.related(w.id)) return this.reply(h, 'like_yes', {}, { act: 'thank' }); const o = this.mind.opinion(w.id, PLAYER); if (willLove(w, o, t)) { this.mind.sway(w.id, PLAYER, { draw: 0.04, trust: 0.03 }, 'act.like'); this.sim.service('body').change(PLAYER, { mood: 0.06 }, 'act.like'); if (!t.asked.love) { t.asked.love = this.now; this.write([w.id], this.L('사랑한다고 말했다. 대답도 들었다.', 'Les mots ont été dits, et rendus.', 'You said you loved each other.')); } return this.reply(h, 'love_yes', {}, { act: 'love' }); }
    if (COUPLE.includes(t.stage)) return this.reply(h, 'love_soon', {}, { act: 'thank' }); const a = willDate(w, h.from, o, t, this.taken(w.id, PLAYER), !!this.partner(), this.now); if (a.yes) { this.together(t); return this.reply(h, 'like_yes', {}, { act: 'love' }); } return this.reply(h, a.why === 'young' ? 'date_young' : a.why === 'taken' ? 'date_taken' : a.why === 'no_spark' ? 'date_no_spark' : 'date_not_yet', {}, { act: 'decline' });
  }
  propose(h: Heard<'propose'>): Response {
    const no = this.kin(h); if (no) return no; const t = this.tie(h.who.id); if (t.stage === 'engaged' && !this.plans(t.who).some(p => p.kind === 'wedding')) { this.engage(t); return this.reply(h, 'marry_yes', {}, { act: 'accept' }); } if (t.stage === 'married' || t.stage === 'engaged') return this.reply(h, 'love_yes', {}, { act: 'love' }); const a = willMarry(h.who, this.mind.opinion(h.who.id, PLAYER), t, this.now, this.parentsOf(h.who.id).length > 0); if (a.yes) { this.engage(t); return this.reply(h, 'marry_yes', {}, { act: 'accept' }); }
    if (a.why === 'parents' && !this.plans(h.who.id).some(p => p.kind === 'parents')) this.inviteParents(t); return this.reply(h, a.why === 'parents' ? 'marry_parents' : a.why === 'hurt' ? 'marry_hurt' : a.why === 'never' ? 'marry_never' : a.why === 'not_yet' ? 'marry_not_yet' : 'marry_time', {}, { act: 'decline' });
  }
  breakUp(h: Heard<'break_up'>): Response | null { const t = this.s.ties[h.who.id]; if (!t || !COUPLE.includes(t.stage)) return null; this.part(t, false); return this.reply(h, 'end_hear', {}, { act: 'farewell' }); }
  apologize(h: Heard<'apologize'>): Response | null {
    const t = this.s.ties[h.who.id]; if (!t || !t.hurts.length || h.from.id !== PLAYER) return null; const open = [...t.hurts].sort((a, b) => b.weight - a.weight), f = h.act.for, text = h.line.text, named = open.find(x => NAMED[x.kind].test(text) || (f && (HURT[x.kind].like.includes(f.pred) || f.pred === HURT[x.kind].pred))), talked = this.s.pending?.from === h.who.id && this.s.pending.what.startsWith('hurt:') ? open.find(x => `hurt:${x.kind}` === this.s.pending!.what) : undefined, x = named ?? talked;
    if (!x) return this.reply(h, 'sorry_what', {}, { act: 'ask', prop: { pred: 'act.apologize', who: { ref: 'you' } }, seek: 'what' }); const worth = (named ? 0.3 : 0.18) * Math.pow(0.6, t.sorries) * (1 + h.line.meaning.manner.courtesy * 0.4); t.sorries++; this.s.pending = null; if (x.sorry || worth < 0.08) return this.reply(h, 'sorry_show', {}, { act: 'dont_know' }); x.sorry = x.told = true; this.mend(t, x.kind, worth); return this.reply(h, 'sorry_ok', {}, { act: 'forgive' });
  }
  /** Moving in, having a child, the washing-up: asked for in many shapes, understood by what they are about. */
  want(h: Heard, prop: Prop): Response | null {
    const w = h.who, t = this.s.ties[w.id] ?? this.tie(w.id), about = new Set([prop.pred, prop.what?.ref === 'kind' ? prop.what.concept : '']), has = (...c: string[]) => c.some(x => about.has(x as ConceptId)), o = this.mind.opinion(w.id, PLAYER); let couple = COUPLE.includes(t.stage);
    if (has('act.live_together', 'act.move_in') || (prop.pred === 'act.live' && (prop.with || prop.who?.ref === 'us'))) { if (t.livesWith) return this.reply(h, 'love_yes'); if (this.related(w.id) && !this.s.children[w.id]) couple = false; const a = willMoveIn(w, o, t, this.now, couple); if (!a.yes) return this.reply(h, 'live_space', {}, { act: 'decline' }); if (!this.roof(w.id)) return this.reply(h, 'live_place', {}, { act: 'dont_know' }); this.moveIn(t); return this.reply(h, couple ? 'live_yes' : 'live_share', {}, { act: 'accept' }); }
    if (couple && (has('act.have_baby', 'act.adopt', 'family.child', 'family.baby', 'person.baby', 'person.child'))) { const a = willParent(w, o, t, this.now); if (a.yes) { t.wantsChild = true; this.expect(t); return this.reply(h, 'child_yes', {}, { act: 'love' }); } return this.reply(h, a.why === 'never' ? 'child_never' : 'child_time', {}, { act: 'decline' }); }
    if (has('act.get_married', 'act.marry')) return this.propose(h as Heard<'propose'>); if (has('act.break_up')) return this.breakUp(h as Heard<'break_up'>);
    const chore: Chore | null = CHORE.find(([, re]) => re.test(h.line.text))?.[0] ?? (has('act.wash_dishes', 'item.dishes', 'item.dish', 'item.plate') ? 'dishes' : has('act.laundry', 'act.do_laundry', 'item.laundry', 'item.clothes') ? 'laundry' : has('item.rubbish', 'item.trash', 'item.bin') ? 'rubbish' : has('act.clean', 'item.floor', 'act.sweep') ? 'floor' : null);
    if (chore && this.members().includes(w.id)) { const d = this.s.home.done, mine = d[PLAYER] ?? 0, theirs = d[w.id] ?? 0, age = ageAt(w, this.now); if (age < 5) return this.reply(h, 'kid_why'); if (theirs > mine * 2 + 40 && h.line.meaning.manner.courtesy < 0.6) return this.reply(h, 'chore_no', {}, { act: 'decline' }); t.asked.chores = this.now; this.chore(w.id, chore); return this.reply(h, age < 19 ? 'teen_fine' : 'chore_ok', {}, { act: 'accept' }, [{ do: 'gesture', what: 'clean' }]); }
    return null;
  }
  invite(h: Heard<'invite'>): Response | null {
    const t = this.tie(h.who.id), o = this.mind.opinion(h.who.id, PLAYER), couple = COUPLE.includes(t.stage); if (couple) return this.askOut({ ...h, act: { act: 'ask_out', prop: h.act.prop } } as Heard<'ask_out'>); if (!(h.act.prop.where?.ref === 'kind' && h.act.prop.where.concept === 'place.home') || o.like < 0.12 || t.stage === 'none') return null; const had = this.meeting(h.who.id); if (had) return { say: [], do: [this.words(h.who.id, already(this.sim, { at: had.from, place: had.place }, this.casual(h.who.id)), { act: 'yes' })] }; const r = this.read(h.act.prop), at = r.at ?? this.evening(this.now), home = this.homeOf(PLAYER), place = r.place ?? ((h.act.prop.where?.ref === 'kind' && h.act.prop.where.concept === 'place.home') ? home : null) ?? this.spot(['restaurant', 'cafe', 'bar', 'park'], at, h.who); if (!place) return null;
    const p = this.plan('meal', place, at, 2, h.who.id, this.L(`${this.name(h.who.id)} 만나기`, `Repas avec ${this.name(h.who.id)}`, `A meal with ${this.en(h.who.id)}`)); return { say: [], do: [this.words(h.who.id, agreed(this.sim, { at: p.from, place: p.place }, this.casual(h.who.id)), { act: 'accept' })] };
  }
  cancel(h: Heard): Response | null { const p = this.plans(h.who.id).find(p => p.agreed && p.state === 'set'); if (!p) return null; this.end(p, 'off'); if (p.kind === 'wedding') { const t = this.tie(p.host); this.stage(t, 'dating'); t.since = this.now - 28 * DAY; /* They have not only just met: what stands between them is the hurt. */ delete t.wedding; this.hurt(p.host, 'promise', 1.4); this.write([p.host], this.L('결혼식을 취소했다.', 'Le mariage est annulé.', 'The wedding was called off.')); return this.reply(h, 'wedding_off', {}, { act: 'dont_know' }); } this.mind.sway(h.who.id, PLAYER, { trust: -0.02 }, 'act.meet'); return this.reply(h, 'too_bad', {}, { act: 'yes' }); }
  inviteParents(t: Tie, wait = 1): Plan | null { const ps = this.parentsOf(t.who); if (!ps.length) return null; const place = this.homeOf(ps[0]) ?? this.homeOf(t.who); if (!place) return null; const at = this.evening(this.now + wait * DAY, this.lang === 'ko' ? 18 : 20), p = this.plan('parents', place, at, 2, t.who, this.L(`${this.name(t.who)} 부모님 댁`, `Chez les parents de ${this.name(t.who)}`, `Dinner at ${this.en(t.who)}’s parents’`), { guests: ps, agreed: false }); this.wish({ who: t.who, key: 'parents_come', fill: this.fill(p), act: { act: 'invite', prop: { pred: 'act.visit', what: { ref: 'kind', concept: 'family.parent' } } }, what: 'parents', plan: p.id, until: p.from, phone: true }); return p; }
  offerPlan(kind: 'date' | 'meal' | 'holiday', who: PersonId, at: GameTime, place: PlaceId, key: string, title: LocalText, extra: Fill = {}, opt: Partial<Plan> = {}) { const p = this.plan(kind, place, at, kind === 'holiday' ? 3 : 2, who, title, { agreed: false, ...opt }), f = this.fill(p); this.wish({ who, key, fill: { ...f, ...extra, E: { ...f.E, ...extra.E } }, act: { act: 'invite', prop: { pred: 'act.meet', where: { ref: 'place', id: place }, when: { at } } }, what: kind, plan: p.id, until: at, phone: true }); return p; }

  gift(to: PersonId, item: `i:${string}`) {
    const t = this.tie(to), p = this.plans().find(p => p.state === 'on' && (p.host === to || p.guests.includes(to))), type = this.sim.itemTypes.get(this.sim.items.get(item)?.type ?? ''), liked = type && this.sim.person(to).likes.includes(type.concept); this.s.gifts.push({ to, at: this.now }); this.s.gifts = this.s.gifts.filter(g => this.now - g.at < 8 * DAY); if (p) p.gift = item;
    const again = this.s.gifts.filter(g => g.to === to).length; if (again <= 2) this.mind.sway(to, PLAYER, { like: (liked ? 0.1 : 0.05) / again }, 'act.give'); for (const h of [...t.hurts]) if (h.sorry) this.mend(t, h.kind, 0.15); if (!this.s.children[to] && this.near(to)) this.sim.act(to, this.line(to, 'gift', {}, { act: 'thank' }));
  }

  // ---------- time passing ----------
  minute(now: GameTime) {
    const you = this.sim.player; if (this.s.pending && now - this.s.pending.at > 40 * MINUTE) this.s.pending = null;
    for (const t of this.ties()) { const p = this.sim.person(t.who); if (dist(p.pose, you.pose) < 10 && p.place === you.place && (you.place || dist(p.pose, you.pose) < 4)) { t.minutes++; t.week++; t.lastSeen = now; if (t.stage !== 'none' && t.minutes % 60 === 0) this.mind.sway(t.who, PLAYER, { known: 0.015, like: sore(t) > 0.4 ? 0 : 0.006 }, 'act.meet'); } }
    this.keep(); this.speakUp(); const d = dateOf(now); if (d.hour === 19 && d.minute === 30) this.supper();
  }
  private supper() { const home = this.homeOf(PLAYER); if (!home || this.sim.player.place !== home || this.sim.player.doing.act === 'sleep') return; const at = this.members().filter(id => id !== PLAYER && this.sim.person(id).place === home); if (!at.length) return; this.s.home.suppers++; this.s.home.lastSupper = this.now; for (const id of at) { this.mind.sway(id, PLAYER, { like: 0.015, trust: 0.01 }, 'act.eat'); const t = this.s.ties[id]; if (t) this.mend(t, 'absent', 0.12); const c = this.s.children[id]; if (c) c.safe = clamp(c.safe + 0.05); } this.sim.service('body').change(PLAYER, { company: 0.2, mood: 0.05 }, 'act.eat'); }
  hour(now: GameTime) { const h = dateOf(now).hour; if (h >= 18 && h <= 21) this.housework(); if (h === 17) { this.wills(now); this.kidsCall(now); } for (const l of [...this.s.lies]) if (now - l.at > 2 * DAY) { this.s.lies = this.s.lies.filter(x => x !== l); if (this.sim.player.job?.role === l.what) continue; this.mind.sway(l.to, PLAYER, { trust: -0.3, respect: -0.2 }, 'act.lie'); if (l.near && this.alive(l.near)) this.hurt(l.near, 'lie'); } }
  day(now: GameTime) {
    const c = this.s.home.chores, n = Math.max(1, this.members().length), d = dateOf(now); c.dishes = clamp(c.dishes + 0.16 * n); c.floor = clamp(c.floor + 0.08 * n); c.laundry = clamp(c.laundry + 0.09 * n); c.rubbish = clamp(c.rubbish + 0.12 * n); const mess = (c.dishes + c.floor + c.laundry + c.rubbish) / 4; if (this.homeOf(PLAYER)) this.sim.service('body').change(PLAYER, { mood: mess > 0.7 ? -0.05 : mess < 0.25 ? 0.03 : 0 }, 'act.clean');
    for (const t of this.ties()) {
      t.flirts = Math.max(0, t.flirts - 2); if (d.weekday % 3 === 0) t.sorries = Math.max(0, t.sorries - 1); for (const h of [...t.hurts]) { h.weight *= h.told ? 0.9 : 0.96; if (h.weight < 0.06) t.hurts = t.hurts.filter(x => x !== h); }
      const o = this.mind.opinion(t.who, PLAYER); if (t.stage === 'none' && o.known > 0.1) this.stage(t, 'acquainted'); if (t.stage === 'acquainted' && o.like > 0.3 && o.known > 0.25 && t.minutes > 40) { this.stage(t, 'friends'); this.bond(PLAYER, t.who, 'friend'); this.write([t.who], this.L(`${this.name(t.who)}, 친구가 됐다.`, `${this.name(t.who)}, un${this.sim.person(t.who).sex === 'f' ? 'e amie' : ' ami'}.`, `${this.en(t.who)} became a friend.`)); }
      if (t.stage === 'friends' && now - t.lastSeen > 35 * DAY) { this.stage(t, 'acquainted'); this.unbond(PLAYER, t.who, 'friend'); }
      const away = now - t.lastSeen, patience = t.stage === 'dating' ? 5 : t.stage === 'engaged' || t.stage === 'married' ? 3 : 99; if (away > patience * DAY && !t.hurts.some(h => h.kind === 'absent')) this.hurt(t.who, 'absent');
      if (d.weekday === 0) { t.week = 0; if (t.livesWith) { const mine = this.s.home.done[PLAYER] ?? 0, theirs = this.s.home.done[t.who] ?? 0; if (theirs > 60 && mine < theirs * 0.35) this.hurt(t.who, 'chores'); } }
      if (COUPLE.includes(t.stage)) { const past = Math.floor((now - t.since) / DAY); if (past > 0 && past % 84 === 1 && !this.s.gifts.some(g => g.to === t.who && now - g.at < 2 * DAY)) this.hurt(t.who, 'forgot_day'); this.born(t.who, now); }
    }
    if (d.weekday === 0) for (const k of Object.keys(this.s.home.done) as PersonId[]) this.s.home.done[k] *= 0.6; this.elders(now); this.holidays(now); this.others(); this.keepHouse(now);
  }
  /** One purse for the house: it pays the shopping, and nobody goes hungry beside it. */
  private keepHouse(now: GameTime) {
    const t = this.ties().find(t => t.livesWith), you = this.sim.player, h = you.household && this.sim.households.get(you.household); if (!t || !h) return;
    const ko = this.lang === 'ko', low = ko ? 60000 : 6000; if (COUPLE.includes(t.stage) && you.money < low && h.money > 0) { const m = Math.min(h.money, low - you.money); if (this.sim.pay(h.id, PLAYER, m, 'act.share')) this.notice(this.L(`생활비 ${this.sim.lang.money(m)}, 같이 쓰는 돈에서.`, `${this.sim.lang.money(m)} pour les courses, sur l’argent du ménage.`, `${this.sim.lang.money(m)} for the housekeeping, from the money you share.`)); }
    const home = h.home && this.sim.place(h.home); if (home && COUPLE.includes(t.stage) && h.members.length > home.capacity && now - (t.asked.space ?? -1e9) > 12 * DAY) { t.asked.space = now; this.wish({ who: t.who, key: 'home_small', fill: {}, act: { act: 'tell', prop: { pred: 'quality.small', what: { ref: 'kind', concept: 'place.home' } } }, until: now + 4 * DAY }); }
  }
  private born(who: PersonId, now: GameTime) { const p = this.sim.person(who), since = Math.floor((now - p.born) / DAY) % 84; if (since === 1 && !this.s.gifts.some(g => g.to === who && now - g.at < 2 * DAY)) this.hurt(who, 'forgot_day'); if (since === 82) this.notice(this.L(`모레는 ${this.name(who)} 생일.`, `Après-demain, c’est l’anniversaire de ${this.name(who)}.`, `${this.en(who)}’s birthday is the day after tomorrow.`)); }
  /** What the others want, on their own account. */
  private wills(now: GameTime) {
    const you = this.sim.player, mine = this.partner();
    for (const t of this.ties()) {
      const p = this.sim.person(t.who), h = heartOf(p), o = this.mind.opinion(t.who, PLAYER), bad = sore(t), busy = this.plans(t.who).length > 0, asked = (k: string, days: number) => now - (t.asked[k] ?? -1e9) < days * DAY;
      if (COUPLE.includes(t.stage)) {
        if (bad > (t.stage === 'dating' ? 0.95 : 1.5) && now - Math.min(...t.hurts.map(x => x.at)) > 3 * DAY && !asked('end', 6)) { t.asked.end = now; this.part(t, true); this.s.wishes.push({ who: t.who, key: 'end_say', fill: {}, act: { act: 'break_up' }, until: now + DAY, phone: true }); return; }
        if (busy || bad > 0.3) continue;
        if (t.stage === 'dating' && !t.asked.love && willLove(p, o, t) && this.rng.chance(0.4)) { t.asked.love = now; this.wish({ who: t.who, key: 'love_say', fill: {}, act: { act: 'love' }, until: now + 3 * DAY, what: 'love' }); }
        else if (t.stage === 'dating' && !t.parentsMet.length && now - t.since > 7 * DAY && !asked('parents', 7) && o.trust > 0.1) { t.asked.parents = now; this.inviteParents(t); }
        else if (t.stage === 'dating' && h.marry > 0.55 && !asked('marry', 14) && willMarry(p, o, t, now, this.parentsOf(t.who).length > 0).yes && this.rng.chance(0.25)) { t.asked.marry = now; this.wish({ who: t.who, key: 'ask_marry', fill: {}, act: { act: 'propose' }, until: now + 4 * DAY, what: 'marry' }); }
        else if (t.livesWith && t.stage === 'married' && h.children > 0.55 && t.wantsChild === undefined && !this.s.expecting && !asked('child', 14) && willParent(p, o, t, now).yes && this.rng.chance(0.2)) { t.asked.child = now; this.wish({ who: t.who, key: 'ask_child', fill: {}, act: { act: 'invite', prop: { pred: 'act.have_baby', who: { ref: 'us' } } }, until: now + 4 * DAY, what: 'child' }); }
        else if (!t.livesWith && !asked('date', 3) && this.rng.chance(0.5)) this.asksOut(t, now);
      } else if (!busy && t.stage !== 'apart' && !mine && !this.related(t.who) && couldLove(p, you, now) && spark(p, you) > 0.3 && o.draw > 0.15 && !this.taken(t.who, PLAYER) && willDate(p, you, o, t, false, false, now).yes && !asked('date', 6) && this.rng.chance(0.2 + h.pace * 0.3)) this.asksOut(t, now);
      else if (!busy && t.stage === 'friends' && bad < 0.2 && !asked('meal', 6) && this.rng.chance(0.14 + p.temper.warm * 0.08)) { const home = this.homeOf(t.who); if (home) { t.asked.meal = now; this.offerPlan('meal', t.who, this.evening(now + DAY), home, 'ask_meal', this.L(`${this.name(t.who)} 집에서 저녁`, `Dîner chez ${this.name(t.who)}`, `Supper at ${this.en(t.who)}’s`)); } }
    }
  }
  /** Grown children come back for supper, or have you over. */
  kidsCall(now: GameTime) { for (const c of Object.values(this.s.children)) { if (!this.alive(c.who) || ageAt(this.sim.person(c.who), now) < 19 || this.members().includes(c.who) || this.plans(c.who).length) continue; const t = this.tie(c.who); if (now - (t.asked.meal ?? -1e9) < 9 * DAY || !this.rng.chance(0.3 + c.safe * 0.3)) continue; const place = this.homeOf(this.rng.chance(0.6) ? PLAYER : c.who) ?? this.homeOf(PLAYER); if (!place) continue; t.asked.meal = now; this.offerPlan('meal', c.who, this.evening(now + DAY), place, place === this.homeOf(PLAYER) ? 'kid_home' : 'ask_meal', this.L(`${this.name(c.who)}하고 저녁`, `Dîner avec ${this.name(c.who)}`, `Supper with ${this.en(c.who)}`)); } }
  private asksOut(t: Tie, now: GameTime) { t.asked.date = now; const p = this.makeDate(t.who, undefined, false); if (p) this.wish({ who: t.who, key: 'ask_date', fill: this.fill(p), act: { act: 'ask_out', prop: { pred: 'act.meet', where: { ref: 'place', id: p.place }, when: { at: p.from } } }, what: 'date', plan: p.id, until: p.from, phone: true }); }
  /** Two days ahead, somebody thinks of you. Family first; otherwise a friend who knows you'd be alone. */
  private holidays(now: GameTime) {
    const h = holidayOn(now + 2 * DAY, this.sim.city); if (!h || !['seollal', 'chuseok', 'newyear', 'noel', 'christmas', 'musique', 'quatorze'].includes(h.id) || (this.lang === 'ko' && h.id === 'christmas')) return; const mine = this.partner(), at = Math.floor(now / DAY) * DAY + 2 * DAY + (this.lang === 'ko' ? 11 : 12.5) * HOUR, what = (this.lang === 'ko' ? h.ko : h.fr)!, title = this.L(`${what}, 다 같이`, `${what.charAt(0).toUpperCase()}${what.slice(1)} en famille`, `${h.en} with the family`), x: Fill = { what, E: { what: h.en } };
    if (mine && mine.stage !== 'dating') { const ps = this.parentsOf(mine.who), place = ps.length ? this.homeOf(ps[0]) : this.homeOf(PLAYER); if (place) this.offerPlan('holiday', mine.who, at, place, 'family_holiday', title, x, { guests: [...ps, ...Object.keys(this.s.children) as PersonId[]], holiday: h.id }); return; }
    const host = this.ties().filter(t => (t.stage === 'friends' || t.stage === 'dating') && sore(t) < 0.3 && this.homeOf(t.who)).sort((a, b) => this.mind.opinion(b.who, PLAYER).like - this.mind.opinion(a.who, PLAYER).like)[0]; if (host) this.offerPlan('holiday', host.who, at, this.homeOf(host.who)!, 'ask_holiday', this.L(`${what}, ${this.name(host.who)} 집`, `${what.charAt(0).toUpperCase()}${what.slice(1)} chez ${this.name(host.who)}`, `${h.en} at ${this.en(host.who)}’s`), x, { holiday: h.id });
  }
  /** Parents grow old. Weakness is seen coming; there is time to visit. */
  private elders(now: GameTime) {
    for (const t of this.ties()) if (COUPLE.includes(t.stage) || t.stage === 'friends') for (const id of this.parentsOf(t.who)) {
      const p = this.sim.person(id), age = ageAt(p, now); if (age < 76) continue; const word = this.lang === 'ko' ? (p.sex === 'f' ? '어머니' : '아버지') : p.sex === 'f' ? 'ma mère' : 'mon père', E = { other: p.sex === 'f' ? 'my mother' : 'my father' }, fill: Fill = { other: this.lang === 'fr' ? word.charAt(0).toUpperCase() + word.slice(1) : word, what: p.sex, E };
      const weak = `weak:${id}`; if (!t.asked[weak]) { if (this.rng.chance((age - 74) * 0.0012)) { t.asked[weak] = now; this.sim.service('body').change(id, { health: -0.45 }, 'body.illness'); this.wish({ who: t.who, key: 'parent_weak', fill, act: { act: 'tell', prop: { pred: 'body.illness', who: { ref: 'person', id } } }, until: now + 6 * DAY, phone: COUPLE.includes(t.stage) }); } }
      else if (!this.maybe('town') && now - t.asked[weak] > 10 * DAY && this.rng.chance(0.03)) { p.died = now; this.sim.bus.emit('life.died', { who: id }); }
    }
  }
  /** The town marries and buries people itself; those close to the player ask them along. */
  gathering(g: { kind: string; for: PersonId[]; place: PlaceId; from: GameTime; until: GameTime }) {
    const near = this.ties().filter(t => t.stage === 'friends' || COUPLE.includes(t.stage)), hours = Math.max(1, (g.until - g.from) / HOUR);
    if (g.kind === 'wedding') { const t = near.find(t => g.for.includes(t.who)), other = t && g.for.find(x => x !== t.who); if (!t || !this.free(g.from)) return; const names = `${this.name(t.who)}${other ? `, ${this.name(other)}` : ''}`, p = this.plan('guest', g.place, g.from, hours, t.who, this.L(`${names} 결혼식`, `Mariage de ${this.name(t.who)}`, `${this.en(t.who)}’s wedding`), { agreed: false }); this.wish({ who: t.who, key: 'ask_wedding', fill: this.fill(p), act: { act: 'invite', prop: { pred: 'act.get_married', when: { at: p.from }, where: { ref: 'place', id: g.place } } }, what: 'guest', plan: p.id, until: p.from, phone: true }); }
    else if (g.kind === 'funeral') { const t = near.find(t => this.society.bonds(t.who).some(b => g.for.includes(b.b) && ['child', 'spouse', 'sibling', 'parent', 'grandchild'].includes(b.kind))); if (t) this.plan('funeral', g.place, g.from, hours, t.who, this.L('조문', 'Obsèques', 'Paying respects')); }
  }
  /** Someone has died. People close to them gather, and those who come are remembered. */
  died(id: PersonId) {
    for (const t of this.ties()) { if (t.who === id) { if (COUPLE.includes(t.stage) || t.stage === 'friends') { this.write([id], this.L(`${this.name(id)}, 세상을 떠났다.`, `${this.name(id)} nous a quittés.`, `${this.en(id)} died.`)); this.sim.service('body').change(PLAYER, { mood: -0.5 }, 'act.die'); } continue; } if (!['friends', ...COUPLE].includes(t.stage) || !this.society.bonds(t.who).some(b => b.b === id && ['child', 'spouse', 'sibling', 'parent'].includes(b.kind))) continue; const p = this.sim.person(id), word = this.lang === 'ko' ? (p.sex === 'f' ? '어머니' : '아버지') : p.sex === 'f' ? 'Ma mère' : 'Mon père'; if (this.parentsBefore(t.who, id)) this.wish({ who: t.who, key: 'parent_gone', fill: { other: word, what: p.sex, E: { other: p.sex === 'f' ? 'my mother' : 'my father' } }, act: { act: 'tell', prop: { pred: 'act.die', who: { ref: 'person', id }, tense: 'past' } }, until: this.now + 3 * DAY, phone: true }); if (this.maybe('town')) continue; const ko = this.lang === 'ko', place = this.first(ko ? ['hospital', 'worship'] : ['worship', 'cityhall']); if (!place) continue; this.plan('funeral', place, nextAt(this.now + (ko ? 10 : 48) * HOUR, ko ? 19 : 15), 2, t.who, this.L('조문', 'Obsèques', 'Paying respects'), { guests: this.society.bonds(id).map(b => b.b).filter(b => b !== t.who && b !== PLAYER && this.alive(b)) }); }
  }
  /** Couples who don't need the player: they marry, too. */
  private others() { if (this.maybe('town') || dateOf(this.now).weekday !== 5) return; for (const p of this.sim.people.values()) { if (p.id === PLAYER || p.died !== undefined) continue; const b = this.society.bonds(p.id).find(b => b.kind === 'partner' && b.b !== PLAYER); if (!b || b.b < p.id || !this.alive(b.b) || this.now - b.since < 21 * DAY || !this.rng.chance((heartOf(p).marry + heartOf(this.sim.person(b.b)).marry) * 0.08)) continue; this.unbond(p.id, b.b, 'partner'); this.bond(p.id, b.b, 'spouse'); this.maybe('heart')?.witness({ pred: 'act.get_married', who: { ref: 'person', id: p.id }, with: { ref: 'person', id: b.b }, tense: 'past' }, p.id); if (this.s.ties[p.id]?.stage === 'friends' || this.s.ties[b.b]?.stage === 'friends') this.notice(this.L(`${this.name(p.id)}, ${this.name(b.b)}, 결혼했다.`, `${this.name(p.id)} et ${this.name(b.b)} se sont mariés.`, `${this.en(p.id)} and ${this.en(b.b)} got married.`), 'good'); } }

  // ---------- in words ----------
  notes(who: PersonId): LocalText[] {
    const { sim } = this, out: LocalText[] = [], heart = this.maybe('heart'), p = sim.people.get(who); if (!p || who === PLAYER) return out; const f = heart?.first(who), en = this.en(who), day = f && dayPast(this.lang, f.at, this.now), at = f?.place ? sim.place(f.place).name : f?.street ? sim.plan.brief.quarters.find(q => q.id === f.street)?.name ?? null : null;
    if (f) out.push(at ? this.L(`${day![0]} 처음 이야기했다: ${at.text}.`, `Première conversation ${day![0]} : ${at.text}.`, `You first spoke ${day![1]}: ${at.en}.`) : this.L(`${day![0]} 처음 이야기했다.`, `Première conversation ${day![0]}.`, `You first spoke ${day![1]}.`));
    const own = heart?.facts(who) ?? []; if (p.job && f?.place === p.job.place && !own.length) { const n = sim.place(p.job.place).name; out.push(this.L(`${n.text}에서 일한다.`, `Travaille ici : ${n.text}.`, `Works at ${n.en}.`)); } for (const t of own) out.push(this.lang === 'ko' ? { text: `“${t.text}”`, en: `“${t.en}”` } : { text: `« ${t.text} »`, en: `“${t.en}”` });
    const told = (heart?.told(who) ?? []).filter(t => !t.via).slice(0, 3).map(t => TOLD[t.key]).filter(Boolean); if (told.length) out.push(this.L(`내가 한 말: ${told.map(t => t[0]).join(', ')}.`, `Ce que je lui ai dit : ${told.map(t => t[1]).join(', ')}.`, `You told ${en}: ${told.map(t => t[2]).join(', ')}.`));
    for (const g of heart?.promises(who) ?? []) if (g.state === 'open' && g.kind === 'money' && g.money && (g.by === PLAYER || g.to === PLAYER)) { const m = sim.lang.money(g.money - (g.paid ?? 0)); out.push(g.by === PLAYER ? this.L(`갚을 돈: ${m}.`, `Je lui dois ${m}.`, `You owe ${en} ${m}.`) : this.L(`받을 돈: ${m}.`, `Me doit ${m}.`, `${en} owes you ${m}.`)); }
    return out;
  }
  relation(who: PersonId): LocalText { const t = this.s.ties[who], p = this.sim.person(who), mine = this.partner(), kin = this.s.children[who] ? 'child' : mine && this.parentsOf(mine.who).includes(who) ? (mine.stage === 'married' ? 'inlaw' : 'theirs') : null, r = relationWord(this.lang, p, t?.stage ?? 'none', kin, ageAt(p, this.now), this.sim.player); return t?.livesWith && !COUPLE.includes(t.stage) && !kin ? this.L('같이 사는 친구', 'ton coloc', 'your housemate') : r; }
  standing(who: PersonId): LocalText {
    const t = this.s.ties[who], c = this.s.children[who]; if (c) { if (c.upset) return c.upset === 'hungry' ? this.L('배가 고프다.', 'A faim.', 'Hungry.') : c.upset === 'scared' ? this.L('무서워한다.', 'A peur.', 'Frightened.') : this.L('같이 있고 싶어 한다.', 'Voudrait de la compagnie.', 'Wants company.'); return c.safe > 0.6 ? this.L('마음 놓고 지낸다.', 'Se sent bien ici.', 'Feels safe at home.') : c.safe > 0.3 ? this.L('조금 불안해한다.', 'Un peu sur ses gardes.', 'A little unsure of you.') : this.L('말이 없어졌다.', 'Ne dit plus grand-chose.', 'Has gone quiet.'); }
    if (!t) return this.L('아직 잘 모른다.', 'Vous ne vous connaissez pas.', 'You don’t know each other.'); const h = [...t.hurts].sort((a, b) => b.weight - a.weight)[0], day = h && dayPast(this.lang, h.at, this.now);
    if (h && h.weight > 0.15) return ({ stood_up: this.L(`${day![0]} 약속에 오지 않아서 서운해한다.`, `T’a attendu${this.sim.player.sex === 'f' ? 'e' : ''} pour rien ${day![0]}.`, `Waited for you in vain ${day![1]}.`), chores: this.L('집안일을 혼자 한다고 느낀다.', 'Trouve que tout repose sur ses épaules.', 'Feels left alone with the housework.'), forgot_day: this.L('중요한 날을 잊어서 서운해한다.', 'N’a pas digéré la date oubliée.', 'Minds that you forgot the day.'), words: this.L('그때 한 말이 아직 아프다.', 'Tes mots font encore mal.', 'Still hurt by what you said.'), absent: this.L('요즘 못 봐서 서운해한다.', 'Trouve que tu te fais rare.', 'Feels you are never around.'), promise: this.L('지키지 않은 약속을 기억한다.', 'N’a pas oublié ta promesse.', 'Remembers your broken promise.'), lie: this.L('네 말을 믿지 못한다.', 'Ne te croit plus tout à fait.', 'No longer quite believes you.') } as Record<HurtKind, LocalText>)[h.kind];
    const p = this.plans(who).find(p => p.agreed); if (p) { const f = this.fill(p); return this.L(`${f.day} ${f.hour}, ${f.place}.`, `${f.day!.charAt(0).toUpperCase()}${f.day!.slice(1)}, ${f.hour}, ${f.place}.`, `${f.E!.day!.charAt(0).toUpperCase()}${f.E!.day!.slice(1)}, ${f.E!.hour}, ${f.E!.place}.`); }
    const o = this.mind.opinion(who, PLAYER); return o.like > 0.6 ? this.L('너를 아주 아낀다.', 'Tient beaucoup à toi.', 'Is very fond of you.') : o.like > 0.3 ? this.L('너를 좋아한다.', 'T’aime bien.', 'Likes you.') : o.like > 0.05 ? this.L('너를 괜찮게 본다.', 'Te trouve sympathique.', 'Thinks you’re all right.') : o.like > -0.1 ? this.L('아직 서로 잘 모른다.', 'Vous vous connaissez encore peu.', 'You hardly know each other yet.') : this.L('너를 별로 좋아하지 않는다.', 'Ne t’apprécie pas trop.', 'Doesn’t much like you.');
  }
}
function dayPast(lang: Lang, t: GameTime, now: GameTime): [string, string] { const n = Math.floor(now / DAY) - Math.floor(t / DAY), e = n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 7 ? `on ${dayWord('en', t, now)}` : 'the other week'; return [lang === 'ko' ? (n <= 0 ? '오늘' : n === 1 ? '어제' : n < 7 ? dayWord('ko', t, now) : '지난번') : n <= 0 ? 'aujourd’hui' : n === 1 ? 'hier' : n < 7 ? dayWord('fr', t, now) : 'l’autre semaine', e]; }
/** Subjects the player has spoken of, for the page about somebody. */
const TOLD: Record<string, [ko: string, fr: string, en: string]> = { tired: ['피곤하다고', 'ma fatigue', 'you were tired'], sick: ['아프다고', 'que j’étais mal en point', 'you were ill'], low: ['마음이 힘들다고', 'que le moral était bas', 'you were feeling low'], alone: ['아는 사람이 없다고', 'que je ne connais personne', 'you know nobody here'], room: ['방을 구한다고', 'que je cherche un logement', 'you were looking for a room'], job: ['일을 구한다고', 'que je cherche du travail', 'you were looking for work'], hired: ['일을 구했다고', 'mon nouveau travail', 'about your new job'], lost: ['뭘 잃어버렸다고', 'que j’ai perdu quelque chose', 'you had lost something'], grief: ['가족을 잃었다고', 'mon deuil', 'about your loss'], learning: ['말을 배운다고', 'que j’apprends la langue', 'you’re learning the language'], from: ['어디서 왔는지', 'd’où je viens', 'where you come from'], likes: ['뭘 좋아하는지', 'ce que j’aime', 'what you like'] };
/** Days a child of the player's ages in one day: a month for you is a year for a child. */
export const CHILD_PACE = 12;
