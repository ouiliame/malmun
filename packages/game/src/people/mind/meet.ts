import { clamp, DAY, dateOf, dist, HOUR, MINUTE, PLAYER, type Act, type Person, type PersonId, type PlaceId, type Prop } from '../../core';
import { josa } from '../../lang/ko/hangul';
import type { Days } from './day';
import { refTo, type Minds } from './minds';
import type { HomeService } from '../../life/family/contract';
import { faceOf, named, tellOf } from './gossip';
import { invite } from './meeting';
import { followUp, OPEN, ripe, viaLine } from './told';
import type { Goal } from './types';

/** What happens when two people of the city run into each other, and when one of them has something to say to the player. */
export class Meetings {
  /** Family appointments, when that module runs. */ home: () => HomeService | null = () => null;
  approach: { who: PersonId; goal: Goal; until: number; /** Where the player was when they set out. */ to?: { x: number; z: number } } | null = null; quiet = 0;
  constructor(readonly m: Minds, readonly days: Days) {}
  private get poor() { return this.m.sim.plan.lang === 'ko' ? 20000 : 2000; }

  /** Is the player near enough to hear? */
  private heard(a: Person): boolean { const p = this.m.sim.player; return !this.m.sim.skipping && a.place === p.place && dist(a.pose, p.pose) < 9 && !this.m.asleep(p); }
  private aloud(a: Person, b: Person, acts: Act[]): void { if (this.heard(a)) this.m.sim.act(a.id, { do: 'say', text: '', to: [b.id], meaning: this.m.say(a.id, b.id, acts) }); }
  private face(a: Person, b: Person, minutes: number): void {
    const now = this.m.sim.now, mv = this.m.sim.service('move'); for (const [x, y] of [[a, b], [b, a]] as const) { if (x.id === PLAYER || mv.isMoving(x.id)) continue; if (x.doing.act === 'stand' || x.doing.act === 'talk') { x.pose.yaw = Math.atan2(y.pose.x - x.pose.x, y.pose.z - x.pose.z); x.doing = { act: 'talk', since: now, until: now + minutes * MINUTE, with: [y.id] }; } else x.doing.with = [y.id]; }
  }
  /** Two people of the city meet. a leads. */
  meet(a: Person, b: Person): string | null {
    const { m } = this, { sim } = m, now = sim.now, A = m.mind(a.id), B = m.mind(b.id), kin = m.kin(a.id, b.id); if (now - (A.met[b.id] ?? -1e9) < (kin ? 3 : 2) * HOUR) return null;
    const o = m.view(a.id, b.id), g = m.sore(a.id, b.id), rng = m.rng, adult = m.age(a) > 15 && m.age(b) > 15; if (o.known < 0.02 && !rng.chance(0.08 + a.temper.warm * 0.05)) return null;
    A.met[b.id] = B.met[a.id] = now; const what = this.talk(a, b, o.known, g?.heat ?? 0, kin, adult); if (what) { this.face(a, b, 4 + rng.int(0, 8)); sim.service('body').change(a.id, { company: 0.12 }, 'act.talk'); sim.service('body').change(b.id, { company: 0.12 }, 'act.talk'); } return what;
  }
  private talk(a: Person, b: Person, known: number, heat: number, kin: boolean, adult: boolean): string | null {
    const { m } = this, { sim } = m, rng = m.rng, A = m.mind(a.id), B = m.mind(b.id), o = m.view(a.id, b.id);
    // Bad blood.
    if (heat > 0.28) {
      const sore = m.sore(a.id, b.id)!, why = sore.why, rounds = sore.rounds ?? 0, rested = sim.now - (sore.vented ?? -1e9) > (2.5 + Math.max(0, rounds - 1) * 1.5) * DAY;
      // After a few rounds it has all been said. A common friend steps in, or the two learn to cross the street.
      if (adult && rounds > 3) { if (rested && rng.chance(0.3 + a.temper.warm * 0.12 + b.temper.warm * 0.12)) { this.truce(a, b); return 'truce'; } return 'cold'; }
      if (adult && rested && rng.chance(clamp(heat * (0.55 - a.temper.calm * 0.3) + (A.feel.anger ?? 0) * 0.3 + (m.urge(a.id, 'confront', b.id) ? 0.25 : 0), 0.02, 0.9))) {
        m.done(a.id, 'confront', b.id); sim.bus.emit('mind.quarrel', { a: a.id, b: b.id, about: why }); this.aloud(a, b, [{ act: 'complain', prop: { pred: why, who: { ref: 'you' }, to: { ref: 'me' }, tense: 'past' } }]);
        const guilt = (m.urge(b.id, 'apologize', a.id)?.urge ?? 0) + (B.feel.shame ?? 0) * 0.5 + b.temper.warm * 0.2 - b.temper.proud * 0.25 + m.view(b.id, a.id).like * 0.4 - (m.sore(b.id, a.id)?.heat ?? 0) * 0.6;
        if (guilt > 0.25) { this.aloud(b, a, [{ act: 'apologize', for: { pred: why, who: { ref: 'me' } } }]); this.sorry(b, a, 0.4 + guilt * 0.4); return 'made_up'; }
        sore.vented = sim.now; sore.heat *= 0.8; sore.rounds = rounds + 1; m.deed({ pred: 'act.quarrel' }, a.id, { to: b.id, value: -0.3 }); const back = m.sore(b.id, a.id); if (back) { back.vented = sim.now; back.rounds = Math.max(back.rounds ?? 0, rounds + 1); } if (rng.chance(0.45 + b.temper.proud * 0.25 - b.temper.calm * 0.2)) { m.deed({ pred: 'act.insult' }, b.id, { to: a.id }); this.aloud(b, a, [{ act: 'insult' }]); } return 'quarrel';
      }
      m.sway(b.id, a.id, { like: -0.015 }); return 'cold';
    }
    // Setting things right.
    if (m.urge(a.id, 'apologize', b.id) && m.sore(b.id, a.id) && rng.chance(0.5 + a.temper.warm * 0.3 - a.temper.proud * 0.3)) { this.aloud(a, b, [{ act: 'apologize' }]); this.sorry(a, b, 0.5 + (A.feel.shame ?? 0) * 0.5); return 'apology'; }
    if (m.sore(b.id, a.id) && (m.sore(b.id, a.id)!.heat > 0.4)) { m.sway(a.id, b.id, { like: -0.02 }); return 'cold'; }
    const debt = m.pledges.find(p => p.state === 'open' && p.kind === 'money' && p.by === a.id && p.to === b.id);
    if (debt && a.money > debt.money! * (1.3 + a.temper.thrifty * 0.3)) { this.repay(a, debt.id); this.aloud(a, b, [{ act: 'thank' }]); return 'repaid'; }
    if (m.urge(a.id, 'thank', b.id)) { m.done(a.id, 'thank', b.id); m.sway(b.id, a.id, { like: 0.05, respect: 0.03 }); m.feel(b.id, 'joy', 0.15); this.aloud(a, b, [{ act: 'thank' }]); return 'thanks'; }
    // A favour owed is remembered when the other is in trouble.
    const trouble = b.money < this.poor && m.age(b) > 18 ? 'money' : (B.feel.sad ?? 0) > 0.3 || b.needs.mood < 0.25 ? 'heart' : b.needs.health < 0.45 ? 'health' : null;
    if (trouble && adult && known > 0.2 && rng.chance(clamp(0.1 + o.owes * 0.7 + o.like * 0.35 + a.temper.warm * 0.15, 0, 0.95))) {
      if (trouble === 'money') { const sum = this.sum(a); if (sum && !m.pledges.some(p => p.state === 'open' && p.kind === 'money' && p.to === a.id && p.by === b.id) && sim.pay(a.id, b.id, sum, o.owes > 0.3 ? 'act.help' : 'act.lend')) { if (o.owes > 0.3) { m.deed({ pred: 'act.help', money: sum }, a.id, { to: b.id }); m.sway(a.id, b.id, { owes: -0.6 }); return 'favour_returned'; } this.lend(a, b, sum); return 'lent'; } }
      else { const owed = o.owes > 0.3; m.deed({ pred: trouble === 'heart' ? 'act.comfort' : 'act.help' }, a.id, { to: b.id }); m.feel(b.id, 'sad', -0.3); this.aloud(a, b, [{ act: 'comfort' }]); if (owed) { m.sway(a.id, b.id, { owes: -0.5 }); return 'favour_returned'; } return 'comfort'; }
    }
    // Asking for a loan, by whoever is short.
    if (adult && m.age(a) > 18 && m.age(b) > 18 && a.money < this.poor && known > 0.35 && !kin && !m.pledges.some(p => p.by === a.id && p.kind === 'money' && p.state === 'open') && rng.chance(0.35 - a.temper.proud * 0.25)) {
      const v = m.view(b.id, a.id), sum = this.sum(b); if (sum && v.owes > 0.3 && sim.pay(b.id, a.id, sum, 'act.help')) { m.deed({ pred: 'act.help', money: sum }, b.id, { to: a.id }); m.sway(b.id, a.id, { owes: -0.6 }); return 'favour_returned'; } if (sum && v.like * 0.6 + v.trust * 0.8 + v.owes * 0.6 + b.temper.warm * 0.25 - b.temper.thrifty * 0.35 > 0.4 && sim.pay(b.id, a.id, sum, 'act.lend')) { this.lend(b, a, sum); return 'lent'; } m.sway(a.id, b.id, { like: -0.07 }); return 'refused';
    }
    // Tempers. Hungry, tired and angry people say things.
    const edge = (A.feel.anger ?? 0) * 0.5 + Math.max(0, 0.3 - a.needs.fed) + Math.max(0, 0.25 - a.needs.rested) + Math.max(0, -o.like) * 0.4 - a.temper.calm * 0.12 - a.temper.warm * 0.08; if (adult && edge > 0 && rng.chance(edge * 0.16)) { m.deed({ pred: 'act.be_rude' }, a.id, { to: b.id }); m.want(a.id, 'apologize', b.id, 0.2 + a.temper.warm * 0.2); this.aloud(a, b, [{ act: 'complain', prop: { pred: 'quality.bad' } }]); return 'rude'; }
    // News.
    if (known > 0.15 && m.age(a) > 6 && rng.chance(0.4 + a.temper.curious * 0.2 + (m.urge(a.id, 'tell', b.id) ? 0.4 : 0))) { const best = m.juiciest(a.id, b.id); if (best) { m.done(a.id, 'tell', b.id); if ('pred' in best.what && this.heard(a)) sim.act(a.id, { do: 'say', text: '', to: [b.id], meaning: tellOf(m, best.what, a.id, b.id) }); m.tell(a.id, b.id, best); return 'gossip'; } }
    // What the newcomer told one of them is no secret.
    if (known > 0.2 && rng.chance(0.12 + a.temper.curious * 0.08)) { const t = A.told?.find(t => OPEN.has(t.key) && !t.via && !B.told?.some(u => u.key === t.key) && sim.now - t.at < 6 * DAY); if (t) { (B.told ??= []).push({ ...t, via: a.id, back: false }); m.sway(b.id, PLAYER, { known: 0.05 }); return 'gossip'; } }
    // Passing the time.
    const suit = 1 - (Math.abs(a.temper.warm - b.temper.warm) + Math.abs(a.temper.calm - b.temper.calm) + Math.abs(a.temper.formal - b.temper.formal)) / 3, shared = a.likes.filter(x => b.likes.includes(x)).length, d = (suit * 0.02 + shared * 0.015 + (a.needs.mood + b.needs.mood - 1) * 0.015 + rng.range(-0.012, 0.018)) * (kin ? 0.4 : 1);
    m.sway(a.id, b.id, { like: d, known: 0.035, trust: 0.006 }); m.sway(b.id, a.id, { like: d, known: 0.035, trust: 0.006 }); this.aloud(a, b, known < 0.5 ? [{ act: 'greet' }] : [{ act: 'greet' }, { act: 'ask', prop: { pred: 'feeling.fine', who: { ref: 'you' } } }]);
    if (!kin) this.befriend(a.id, b.id); return 'chat';
  }
  /** They shake hands on it, or at least stop. */
  private truce(a: Person, b: Person): void { const { m } = this; for (const [x, y] of [[a, b], [b, a]] as const) { delete m.mind(x.id).sore[y.id]; m.done(x.id, 'confront', y.id); m.sway(x.id, y.id, { like: 0.08, trust: 0.02 }); m.feel(x.id, 'anger', -0.3); } m.sim.bus.emit('mind.forgave', { who: a.id, whom: b.id }); this.aloud(a, b, [{ act: 'forgive' }]); }
  befriend(a: PersonId, b: PersonId): void {
    const { m } = this, s = m.sim.service('society'), x = m.view(a, b), y = m.view(b, a), are = m.tie(a, b).includes('friend');
    if (!are && x.known > 0.6 && y.known > 0.5 && x.like > 0.42 && y.like > 0.42 && m.friends(a) < m.room(a) && m.friends(b) < m.room(b)) { s.bond({ a, b, kind: 'friend', since: m.sim.now }); s.bond({ a: b, b: a, kind: 'friend', since: m.sim.now }); m.forgetTies(a, b); }
    else if (are && x.like < -0.2 && (m.sore(a, b)?.heat ?? 0) > 0.4) { s.unbond(a, b, 'friend'); s.unbond(b, a, 'friend'); m.forgetTies(a, b); }
  }
  sorry(a: Person, b: Person, sincerity: number): void { const { m } = this; m.done(a.id, 'apologize', b.id); m.deed({ pred: 'act.apologize' }, a.id, { to: b.id, unseen: true, value: 0.2 }); m.apologized(b.id, a.id, sincerity); const f = m.mind(a.id).feel; if (f.shame) f.shame *= 0.4; }
  private sum(p: Person): number { const u = m2(this.m), s = Math.floor((p.money * 0.12) / u) * u; return s >= u ? Math.min(s, u * 20) : 0; }
  lend(from: Person, to: Person, money: number): void { const { m } = this; m.deed({ pred: 'act.lend', money }, from.id, { to: to.id, unseen: true }); m.promise({ by: to.id, to: from.id, kind: 'money', what: { pred: 'act.repay', who: refTo(to.id), to: refTo(from.id), money }, money, due: m.sim.now + (5 + m.rng.int(0, 5)) * DAY }); m.want(to.id, 'repay', from.id, 0.2); }
  repay(a: Person, id: number): boolean { const { m } = this, p = m.pledges.find(x => x.id === id); if (!p || !p.money || p.state !== 'open') return false; const left = p.money - (p.paid ?? 0); if (!m.sim.pay(a.id, p.to, left, 'act.repay')) return false; p.paid = p.money; m.keep(p); m.done(a.id, 'repay', p.to); return true; }

  // ---------- coming up to the player ----------
  /** Someone near the player with something on their mind sets out. Every city minute. */
  seek(near: Person[]): void {
    const { m } = this, { sim } = m, p = sim.player, now = sim.now; if (sim.child || this.approach || now < this.quiet || sim.skipping || m.asleep(p) || sim.service('talk').current(PLAYER) || p.doing.vehicle) return; let best: { who: PersonId; goal: Goal; until: number } | null = null, top = 0.3;
    for (const q of near) { if (q.id === PLAYER || m.asleep(q) || sim.service('talk').current(q.id) || sim.service('errands').holds?.(q.id)) continue; const d = dist(q.pose, p.pose); if (d > 45 || m.age(q) < 7 || (p.place && sim.place(p.place).kind === 'home' && q.place !== p.place && sim.households.get(p.household!)?.home !== p.place)) continue;
      const duty = q.job && q.place === q.job.place && q.place !== p.place; if (duty) continue; for (const g of m.mind(q.id).goals) if (g.who === PLAYER) { const u = g.urge * (1.15 - d / 90); if (u > top) { top = u; best = { who: q.id, goal: g, until: now + 25 * MINUTE }; } } }
    this.approach = best;
  }
  /** Walk up, then speak. Twice a second. */
  follow(): void {
    const a = this.approach; if (!a) return; const { m } = this, { sim } = m, q = sim.people.get(a.who), p = sim.player; if (!q || q.died !== undefined || sim.now > a.until || sim.skipping || m.asleep(q) || sim.service('talk').current(PLAYER)) { this.approach = null; this.quiet = sim.now + 10 * MINUTE; return; }
    const d = dist(q.pose, p.pose), moving = sim.service('move').isMoving(q.id), beside = d <= 2.4 && Math.abs(q.pose.y - p.pose.y) < 1.2 && (q.place === p.place || !moving);
    if (!beside) { if (!moving || !a.to || dist(a.to, p.pose) > 2.5) { a.to = { x: p.pose.x, z: p.pose.z }; sim.act(q.id, { do: 'go', to: q.place !== p.place && p.place ? p.place : { ...p.pose } }); } return; }
    this.approach = null; this.quiet = sim.now + 50 * MINUTE; sim.act(q.id, { do: 'stop' }); q.pose.yaw = Math.atan2(p.pose.x - q.pose.x, p.pose.z - q.pose.z); m.mind(q.id).next = sim.now + 6 * MINUTE; this.speak(q, a.goal);
  }
  private speak(q: Person, g: Goal): void {
    const { m } = this, { sim } = m, you = { ref: 'you' } as const, me = { ref: 'me' } as const, mind = m.mind(q.id), acts: Act[] = [], known = m.view(q.id, PLAYER).known; m.done(q.id, g.kind, PLAYER); if (mind.hello !== dateOf(sim.now).day && g.kind !== 'confront') { acts.push({ act: 'greet' }); mind.hello = dateOf(sim.now).day; }
    const about = m.recall(q.id, PLAYER, 8), of = (sign: number) => about.find(x => 'pred' in x.what && x.by === PLAYER && x.feel * sign > 0.1)?.what as Prop | undefined;
    switch (g.kind) {
      case 'confront': { mind.ask = { from: PLAYER, kind: 'forgive', at: sim.now }; sim.act(q.id, { do: 'say', text: '', to: [PLAYER], meaning: faceOf(m, of(-1) ?? { pred: m.sore(q.id, PLAYER)?.why ?? 'act.be_rude', who: you, tense: 'past' }, q.id, false) }); return; }
      case 'thank': { const x = of(1); if (x) { if (acts.length) sim.act(q.id, { do: 'say', text: '', to: [PLAYER], meaning: m.say(q.id, PLAYER, acts) }); sim.act(q.id, { do: 'say', text: '', to: [PLAYER], meaning: faceOf(m, x, q.id, true) }); return; } acts.push({ act: 'thank' }); break; }
      case 'apologize': acts.push({ act: 'apologize' }); mind.ask = { from: PLAYER, kind: 'forgive', at: sim.now }; break;
      case 'comfort': acts.push({ act: 'comfort' }); break;
      case 'repay': { const d = m.pledges.find(x => x.state === 'open' && x.by === q.id && x.to === PLAYER && x.kind === 'money'); if (d && this.repay(q, d.id)) acts.push({ act: 'thank', for: { pred: 'act.lend', who: you, to: me, money: d.money } }); break; }
      case 'ask_after': { const t = mind.told?.find(t => ripe(sim, t)); if (!t) return; const l = this.after(q, t); if (!l) return; this.say(q, l); return; }
      case 'invite': case 'court': { const w = this.home()?.meeting(q.id) ? null : this.invitation(q), l = w && invite(sim, w, m.view(q.id, PLAYER).speech === 'casual'); if (w && l) { mind.ask = { from: PLAYER, kind: 'invite', prop: w, at: sim.now }; const x = m.say(q.id, PLAYER, { act: 'invite', prop: w }); x.aloud = l; if (acts.length) sim.act(q.id, { do: 'say', text: '', to: [PLAYER], meaning: m.say(q.id, PLAYER, acts) }); sim.act(q.id, { do: 'say', text: '', to: [PLAYER], meaning: x }); return; } if (w) { acts.push({ act: 'invite', prop: w }); mind.ask = { from: PLAYER, kind: 'invite', prop: w, at: sim.now }; } break; }
      case 'tell': { const best = m.juiciest(q.id, PLAYER); if (best && 'pred' in best.what) { const x = tellOf(m, best.what, q.id, PLAYER); m.tell(q.id, PLAYER, best); if (acts.length) sim.act(q.id, { do: 'say', text: '', to: [PLAYER], meaning: m.say(q.id, PLAYER, acts) }); sim.act(q.id, { do: 'say', text: '', to: [PLAYER], meaning: x }); return; } break; }
      case 'welcome': { const l = this.greeting(q); if (l) { mind.ask = { from: PLAYER, kind: 'howareyou', at: sim.now }; m.sway(q.id, PLAYER, { known: 0.14, like: 0.03 }); const x = m.say(q.id, PLAYER, [{ act: 'greet' }, { act: 'introduce', who: me, name: sim.lang.lang === 'ko' ? q.name.family + q.name.given : q.name.given }]); x.aloud = l; sim.act(q.id, { do: 'say', text: '', to: [PLAYER], meaning: x }); return; } }
      default: if (known < 0.3) acts.push({ act: 'introduce', who: me, name: sim.lang.lang === 'ko' ? q.name.family + q.name.given : q.name.given }); acts.push({ act: 'ask', prop: { pred: 'act.live', who: you }, seek: 'where' }); mind.ask = { from: PLAYER, kind: 'where_from', at: sim.now }; m.sway(q.id, PLAYER, { known: 0.1 });
    }
    if (acts.length) sim.act(q.id, { do: 'say', text: '', to: [PLAYER], meaning: m.say(q.id, PLAYER, acts) });
  }
  /** A neighbour who has seen the suitcase go up the stairs. */
  private greeting(q: Person): { text: string; en: string } | null {
    const { sim } = this.m, mine = sim.player.household && sim.households.get(sim.player.household)?.home, his = this.days.home(q); if (!mine || !his || sim.place(mine).building !== sim.place(his).building) return null; const a = sim.place(mine).floor, b = sim.place(his).floor, n = named(sim, q.id);
    if (sim.plan.lang === 'ko') { const w = b > a ? ['위층', 'upstairs'] : b < a ? ['아래층', 'downstairs'] : ['옆집', 'next door']; return { text: `안녕하세요, 새로 이사 오셨죠? 저 ${w[0]} 사는 ${q.name.family}${josa(q.name.given, '이에요')}. 필요한 거 있으면 말씀하세요.`, en: `Hello, you’ve just moved in, haven’t you? I’m ${n.en}, from ${w[1]}. Tell me if you need anything.` }; }
    const w = b > a ? ['au-dessus', 'just above'] : b < a ? ['en dessous', 'just below'] : ['à côté', 'next door']; return { text: `Bonjour ! C’est vous qui venez d’emménager ? Moi, c’est ${q.name.given}, j’habite ${w[0]}. Si vous avez besoin de quelque chose, dites-le-moi.`, en: `Hello! Are you the one who’s just moved in? I’m ${q.name.given}, I live ${w[1]}. If you need anything, let me know.` };
  }
  /** The question about something the player said days ago, marked as asked. */
  after(q: Person, t: NonNullable<ReturnType<Minds['mind']>['told']>[number]): { text: string; en: string } | null {
    const { m } = this, { sim } = m, l = followUp(sim, q, t, c => this.sells(q, c)), tu = m.view(q.id, PLAYER).speech === 'casual', ko = sim.plan.lang === 'ko'; t.back = true; if (!l) return null; const via = t.via && m.alive(t.via) ? viaLine(sim, t.via, tu) : null, s = { text: ko ? (tu ? l.kc : l.ko) : tu ? l.tu : l.fr, en: l.en }; if (!s.text) return null;
    m.mind(q.id).ask = { from: PLAYER, kind: 'howareyou', at: sim.now }; m.sway(q.id, PLAYER, { known: 0.05, like: 0.02 }); return via ? (ko ? { text: `${via.text} ${s.text}`, en: `${via.en} ${s.en}` } : { text: `${s.text} ${via.text}`, en: `${s.en} ${via.en}` }) : s;
  }
  /** One of this person's own places that sells the thing. */
  private sells(q: Person, concept: string): { text: string; en: string } | null { const { sim } = this.m, id = this.days.usual(q, 'restaurant').concat(this.days.usual(q, 'cafe'), this.days.usual(q, 'bakery'), this.days.usual(q, 'market')).find(p => sim.place(p).sells.some(t => sim.itemTypes.get(t)?.concept === concept)); return id ? sim.place(id).name : null; }
  /** Hello with the name if they know it, then this. */
  private say(q: Person, l: { text: string; en: string }): void { const { m } = this, { sim } = m, x = m.say(q.id, PLAYER, { act: 'ask', prop: { pred: 'feeling.fine', who: { ref: 'you' } } }), h = m.hello(q.id); x.aloud = { text: `${h.text} ${l.text}`, en: `${h.en} ${l.en}` }; sim.act(q.id, { do: 'say', text: '', to: [PLAYER], meaning: x }); }
  /** A time and a place that suit this person. */
  invitation(q: Person, pred?: Prop['pred'], where?: PlaceId, when?: number, on?: number): Prop | null {
    const { m, days } = this, now = m.sim.now, h = dateOf(now).hours, day = Math.floor(now / DAY), eat0 = pred === 'act.eat', hours = eat0 ? [18.5, 12.5, 19.5] : pred === 'act.drink' ? [15.5, 18.5, 10.5, 19.5] : [18.5, 12.5, 15.5, 10.5];
    /** What suits the hour: coffee by day, a glass or supper in the evening, a walk whenever nothing is open. */
    const spot = (t: number): { place: PlaceId; eat: boolean } | null => { if (where) return { place: where, eat: eat0 }; const x = dateOf(t).hours, eat = eat0 || (!pred && x > 17), p = days.open(q, eat ? ['restaurant'] : x > 17 ? ['cafe', 'bar'] : ['cafe'], 'invite', t) ?? days.open(q, eat ? ['cafe', 'bar'] : ['bakery', 'park', 'square'], 'invite', t); return p ? { place: p, eat } : null; };
    const slots: number[] = when !== undefined ? [when] : []; if (when === undefined) for (const d of on !== undefined ? [on - day] : [0, 1, 2]) for (const x of hours) if (d > 0 || x > h + 1) slots.push((day + d) * DAY + x * HOUR);
    for (const at of slots) { if (when === undefined && (days.busy(q, at) || this.home()?.clash(at))) continue; const s = spot(at); if (s) return { pred: pred ?? (s.eat ? 'act.eat' : 'act.drink'), who: { ref: 'us' }, where: { ref: 'place', id: s.place }, when: { at }, tense: 'future' }; } return null;
  }
}
const m2 = (m: Minds) => (m.sim.plan.lang === 'ko' ? 10000 : 1000);
export type { PlaceId };
