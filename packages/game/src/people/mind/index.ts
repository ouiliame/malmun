import { clamp, DAY, defineModule, dist, HOUR, MINUTE, PLAYER, RATE, toWorld, type Intent, type Json, type Memory, type Opinion, type Person, type PersonId } from '../../core';
import { Answers } from './answer';
import { Days } from './day';
import { Meetings } from './meet';
import { Minds, refTo } from './minds';
import { notice, reckon, regulars } from './notice';
import type { Mind } from './types';
import type { HomeService } from '../../life/family/contract';
import { CONCEPTS, hash } from './values';
import { OPEN, ripe } from './told';

export type * from './types';
/** People simulated in full: those around the player and those who matter to them. Everyone else lives by the same rules, without walking every step. */
const FULL = 160;
const USES: Record<string, string[]> = { table: ['sit', 'table'], work: ['work', 'counter', 'till'], study: ['table', 'sit'], sit: ['sit'], sleep: ['sleep'], watch: ['watch', 'sit'], play: ['play'], wash: ['wash'], pray: ['pray', 'sit'], shelf: ['shelf'], eat: ['sit', 'table'], drink: ['sit'], read: ['sit'], exercise: ['play'], browse: ['shelf'], shop: ['shelf'], cook: ['cook'] };
const SHOWN: Record<string, string> = { table: 'eat', shelf: 'shop' };
/** Where each trade stands: cooks at the stove, everybody else behind the counter. */
const POST = (role: string | undefined): string[] => (/cook|baker|kitchen/.test(role ?? '') ? ['cook', 'work', 'counter', 'till'] : ['work', 'counter', 'till']);
const EATERY = new Set(['restaurant', 'cafe', 'bar']);

export default defineModule({ id: 'mind', setup(reg) {
  const { sim } = reg, m = new Minds(sim), days = new Days(m), meetings = new Meetings(m, days), answers = new Answers(m, days, meetings); let full = new Set<PersonId>();
  reg.concepts(CONCEPTS);
  reg.service('mind', { remember: (w, x) => m.remember(w, x), recall: (w, a, n) => m.recall(w, a, n), opinion: (a, b) => m.opinion(a, b), sway: (a, b, by) => m.sway(a, b, by), intent: w => m.all.get(w)?.intent ?? null, respond: (w, line, act) => answers.respond(w, line, act) });
  reg.service('heart', { feeling: w => m.feeling(w), feel: (w, f, by) => m.feel(w, f, by), grudge: (a, b) => m.sore(a, b), witness: (what, by, opt) => void m.deed(what, by, opt), tell: (a, b, x) => m.tell(a, b, x), promise: p => m.promise(p), promises: w => m.pledges.filter(p => p.by === w || p.to === w), feuds: () => m.feuds(), goals: w => m.all.get(w)?.goals ?? [], manner: (a, b) => m.manner(a, b), facts: w => Object.values(m.all.get(w)?.facts ?? {}), told: w => [...(m.all.get(w)?.told ?? [])].sort((a, b) => b.at - a.at), first: w => m.all.get(w)?.first ?? null, witnesses: (at, place, not) => m.witnesses(at, place, not) });
  notice(reg, m, days, meetings, answers);

  /** Appointments kept by the family module, when it is there. */
  let house: HomeService | null | undefined; const home = () => { if (sim.isStub('family')) return null; if (house === undefined) try { house = (sim.service as (n: string) => unknown).call(sim, 'home') as HomeService; } catch { house = null; } return house; }; meetings.home = home;

  /** Moved to another city. */
  const gone = (p: Person) => { const T = days.society; return p.doing.act === 'gone' || (!!T && !T.here(p.id)); };

  // ---------- carrying a decision out ----------
  const put = (p: Person, to: `pl:${string}`) => {
    sim.service('move').stop(p.id); const a = sim.place(to).area, b = sim.place(to).building && sim.plan.buildings.get(sim.place(to).building!), u = 0.2 + hash(p.id, to, 'x') * 0.6, v = 0.2 + hash(p.id, to, 'z') * 0.6, x = a.x0 + (a.x1 - a.x0) * u, z = a.z0 + (a.z1 - a.z0) * v, w = b ? toWorld(b, x, z) : { x, z };
    if (p.place !== to) { if (p.place) sim.bus.emit('place.left', { who: p.id, place: p.place }); p.place = to; p.floor = sim.place(to).floor; sim.bus.emit('place.entered', { who: p.id, place: to }); } p.pose = { ...w, y: b ? b.baseY + p.floor * b.floorH : sim.plan.heightAt(x, z), yaw: p.pose.yaw };
  };
  /** The street market: a trader's own stall while they work, and for every other shopper a place in front of one. Kept while the intent lasts. */
  const spots = new Map<PersonId, { i: Intent; at: { x: number; y: number; z: number; yaw: number } | null }>();
  const pitch = (p: Person, i: Intent | null) => {
    if (!i?.place || sim.plan.places.get(i.place)?.kind !== 'market' || (i.act !== 'work' && i.act !== 'shop' && i.act !== 'shelf')) return null; const had = spots.get(p.id); if (had && had.i === i) return had.at;
    const T = days.society, at = i.act === 'work' ? (i.place === p.job?.place ? T?.pitch?.(p.id) ?? null : null) : hash(p.id, i.from, 'hall') < 0.3 ? null : T?.browse?.(p.id) ?? null; spots.set(p.id, { i, at }); return at;
  };
  const behind = (p: Person, at: { x: number; z: number }) => p.place === null && dist(p.pose, at) < 0.9;
  const settle = (p: Person, x: Mind) => {
    const stall = pitch(p, x.intent); if (stall && behind(p, stall)) { x.set = true; p.pose.yaw = stall.yaw; p.doing = { act: x.intent!.act === 'work' ? 'work' : 'browse', since: sim.now, until: x.intent!.until }; return; }
    x.set = true; const i = x.intent!; if (i.with?.length && p.place && ['act.visit', 'act.quarrel', 'act.apologize', 'act.thank', 'act.comfort', 'act.talk', 'act.repay'].includes(i.why)) { const q = i.with.find(id => sim.people.get(id)?.place === p.place && id !== PLAYER); if (q) { delete x.met[q]; delete m.mind(q).met[p.id]; meetings.meet(p, sim.person(q)); for (const k of ['visit', 'tell', 'thank', 'comfort'] as const) m.done(p.id, k, q); } }
    // Furniture is looked up only where the player could soon see it, because a room is worked out the first time it is asked for.
    if (full.has(p.id) && p.place && (close.has(p.id) || dist(p.pose, sim.player.pose) < (began ? 90 : 40))) for (const use of i.act === 'work' ? POST(p.job?.role) : i.act === 'play' && EATERY.has(sim.place(p.place).kind) ? ['sit'] : USES[i.act] ?? []) { const s = sim.service('interiors').spot(p.place, use, p.id); if (s && sim.act(p.id, { do: 'use', place: p.place, furniture: s.furniture, use, until: i.until }).ok) { const show = SHOWN[i.act] ?? i.act; if (p.doing.act === use && show !== 'work' && use !== i.act && !(i.act === 'play' && use === 'sit')) p.doing.act = show; return; } }
    // No chair left: people do not eat on their feet, they go home or somewhere quieter.
    if (p.place === sim.player.place && p.place && EATERY.has(sim.place(p.place).kind) && ['eat', 'table', 'drink', 'sit'].includes(i.act) && p.job?.place !== p.place && !sim.service('talk').current(p.id) && full.has(p.id)) { const h = days.home(p); if (h && h !== p.place && sim.act(p.id, { do: 'go', to: h }).ok) { x.intent = { ...i, place: h, act: 'sit', why: 'act.rest' }; x.set = false; x.next = Math.max(i.until, sim.now + days.away(p, h) + 5 * MINUTE); return; } }
    p.doing = { act: SHOWN[i.act] ?? i.act, since: sim.now, until: i.until, ...(i.with ? { with: i.with } : {}) };
  };
  /** Bodies are kept by the body module; until it does, eating and sleeping work here. */
  const live = (p: Person, x: Mind) => { const i = x.intent; if (!i || !sim.isStub('body')) return; const d = clamp((sim.now - i.from) / DAY, 0, 1), on = x.set, n = p.needs, to = (k: keyof typeof n, v: number) => { n[k] = clamp(n[k] + v); }; to('fed', on && i.act === 'table' ? 0.55 : -d * 1.7); to('rested', on && i.act === 'sleep' ? d * 3.2 : -d * 1.3); to('clean', on && (i.act === 'wash' || i.act === 'sleep') ? 0.8 : -d * 0.7); to('company', i.with?.length && on ? 0.25 : -d * 0.6); to('mood', (0.6 - n.mood) * d * 1.5 + (n.fed < 0.2 ? -0.05 : 0)); };
  const think = (p: Person, x: Mind, now: number, at = false) => {
    live(p, x); const due = home()?.expected(p.id), i: Intent = due ? { why: due.why, act: 'sit', place: due.place, from: now, until: Math.max(due.until, now + 5 * MINUTE), rank: 1 } : days.decide(p); x.intent = i; x.set = false; let next = i.until; const soon = (t: number) => { if (t > now + MINUTE && t < next) next = t; };
    const u = days.slot(p, now); if (u) { if (u.it.until > now) soon(u.it.until); if (u.next?.place) soon(days.leave(p, u.next)); } else { const s = days.shift(p, now + 2 * HOUR); if (s && p.job) soon(s[0] - days.away(p, p.job.place) - 6 * MINUTE); const night = days.night(p, now); soon(night.bed); soon(night.wake); } for (const g of m.pledges) if (g.state === 'open' && g.kind === 'meet' && g.place && (g.by === p.id || g.to === p.id)) soon(g.due - days.away(p, g.place) - 5 * MINUTE);
    const stall = pitch(p, i); if (stall) { x.next = next; if (behind(p, stall)) { settle(p, x); return; } if (at || sim.skipping || !sim.act(p.id, { do: 'go', to: { x: stall.x, y: stall.y, z: stall.z } }).ok) { sim.service('move').stop(p.id); if (p.place) { sim.bus.emit('place.left', { who: p.id, place: p.place }); p.place = null; p.floor = 0; } p.pose = { ...stall }; settle(p, x); } return; }
    if (!i.place) { x.next = next; settle(p, x); return; } if (p.place === i.place) { x.next = next; settle(p, x); return; }
    const far = at || sim.skipping; if (far || !sim.act(p.id, { do: 'go', to: i.place }).ok) put(p, i.place); x.next = Math.max(next, now + (far ? 0 : days.away(p, i.place)) + 4 * MINUTE); if (far) settle(p, x);
  };
  const choose = () => { const me = sim.player, l: { id: PersonId; d: number }[] = []; for (const p of sim.people.values()) if (p.id !== PLAYER && p.died === undefined && !gone(p)) l.push({ id: p.id, d: dist(p.pose, me.pose) - m.view(p.id, PLAYER).known * 150 - (p.household && p.household === me.household ? 1e6 : 0) }); if (l.length > FULL) l.sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1)); return new Set(l.slice(0, FULL).map(q => q.id)); };

  /** Time ran fast and everybody was simply where they were going. Now that it is ordinary again, those whose way is not over are put back on it. */
  const resume = () => {
    const now = sim.now, mv = sim.service('move'), T = days.society; if (!T) return; for (const p of sim.people.values()) {
      if (p.id === PLAYER || !now_(p) || p.doing.vehicle || mv.isMoving(p.id) || sim.service('talk').current(p.id) || sim.service('errands').holds?.(p.id) || home()?.expected(p.id)) continue; const s = days.slot(p, now); if (!s) continue;
      // Either the next thing is about to begin and they have set out for it, or this one has begun and they are a little late.
      const to = s.it, late = to.from <= now, from = T.routine(p.id, to.from - 60)?.place; if (!to.place || !from || from === to.place || pitch(p, to) || (late && now - to.from > days.away(p, to.place)) || !sim.plan.places.has(from)) continue; const x = m.mind(p.id); if (p.place !== to.place && p.place !== from) continue;
      put(p, from); const out = Math.max(0, now - days.leave(p, to)); if (out <= 0 || !mv.go(p.id, to.place, { by: 'foot' })) continue; mv.ahead?.(p.id, out / RATE.live); x.intent = { ...to }; x.set = false; x.next = Math.max(now + 4 * MINUTE, to.until);
    }
  };

  /** Lives before the player came: a few old debts, favours and quarrels, so that the town already has something to talk about. */
  const past = () => {
    const r = sim.rng.fork('mind.past'), adults = [...sim.people.values()].filter(p => p.id !== PLAYER && m.age(p) > 18); for (const p of adults) {
      const others = [...m.bonds(p.id)].filter(([id, k]) => id !== PLAYER && m.alive(id) && m.age(sim.person(id)) > 18 && !k.includes('spouse') && !k.includes('partner')); if (!others.length || !r.chance(0.16)) continue; const [q] = r.pick(others), good = r.chance(0.6), pred = good ? r.pick(['act.help', 'act.lend', 'act.comfort'] as const) : r.pick(['act.make_noise', 'act.break_promise', 'act.quarrel', 'act.not_repay', 'act.insult'] as const), at = sim.now - r.range(1, 25) * DAY, money = pred === 'act.lend' || pred === 'act.not_repay' ? r.int(3, 20) * (sim.plan.lang === 'ko' ? 10000 : 1000) : undefined;
      const what = { pred, who: refTo(q), to: refTo(p.id), tense: 'past' as const, ...(money ? { money } : {}) }, feel = m.weigh(p.id, what, q, p.id, 0.8), story = ++m.count; for (const [who, how] of [[p.id, 'saw'], [q, 'did']] as const) m.remember(who, { at, about: [q, p.id], what, by: q, place: null, how, weight: r.range(0.35, 0.75), feel: who === q ? Math.abs(feel) * 0.3 : feel, sure: 1, story, hops: 0 });
      if (pred === 'act.lend') m.promise({ by: p.id, to: q, kind: 'money', what: { pred: 'act.repay', money }, money, due: sim.now + r.range(1, 9) * DAY }); m.mind(p.id).feel = {};
    }
  };

  /** Somebody on their way to a place with the player behind them. */
  let guide: { who: PersonId; to: `pl:${string}`; since: number; ticks: number } | null = null; answers.lead = (who, to) => { guide = { who, to, since: sim.now, ticks: 0 }; };
  const guiding = () => {
    const g = guide!, p = sim.people.get(g.who), talk = sim.service('talk'), mv = sim.service('move'), me = sim.player; g.ticks++; if (!p || p.died !== undefined || sim.skipping || sim.now - g.since > 2 * HOUR) { guide = null; return; }
    const t = talk.current(g.who); if (t) { if (g.ticks > 7) talk.close(t.id); return; } const d = dist(p.pose, me.pose), c = days.centre(g.to), door = sim.plan.doors.get(sim.place(g.to).doors[0])?.at ?? c;
    if (dist(p.pose, door) < 3.5 || p.place === g.to) { mv.stop(g.who); p.pose.yaw = Math.atan2(me.pose.x - p.pose.x, me.pose.z - p.pose.z); if (d > 6) return; const ko = sim.plan.lang === 'ko', tu = m.view(g.who, PLAYER).speech === 'casual', l = m.say(g.who, PLAYER, { act: 'tell', prop: { pred: 'act.be', who: { ref: 'place', id: g.to } } }); l.aloud = ko ? { text: tu ? '여기야.' : '여기예요. 그럼 들어가세요.', en: tu ? 'Here it is.' : 'Here it is. I’ll leave you to it.' } : { text: tu ? 'Voilà, c’est là.' : 'Voilà, c’est ici. Bonne journée !', en: tu ? 'There, that’s it.' : 'Here it is. Have a good day!' }; talk.say(g.who, '', { to: [PLAYER], meaning: l }); m.deed({ pred: 'act.show_way' }, g.who, { to: PLAYER }); m.sway(g.who, PLAYER, { known: 0.05, like: 0.03 }); m.mind(g.who).next = sim.now + 2 * MINUTE; guide = null; return; }
    if (d > 9 && mv.isMoving(g.who)) { mv.stop(g.who); p.pose.yaw = Math.atan2(me.pose.x - p.pose.x, me.pose.z - p.pose.z); } else if (d < 6 && !mv.isMoving(g.who)) sim.act(g.who, { do: 'go', to: door });
  };
  // Whoever is at work or at table when you walk in is where they should be, not on the way there.
  reg.on('place.entered', d => { if (d.who !== PLAYER || !began || sim.skipping) return; for (const p of sim.people.values()) { if (p.place !== d.place || p.id === PLAYER || p.doing.furniture || sim.service('move').isMoving(p.id) || sim.service('talk').current(p.id)) continue; const x = m.all.get(p.id); if (x?.set && x.intent && x.intent.place === d.place && now_(p)) { close.add(p.id); full.add(p.id); settle(p, x); } } });
  const now_ = (p: Person) => p.died === undefined && !gone(p);
  let began = false, fast = false, close = new Set<PersonId>(), hours = 0, roll: PersonId[] = [], turn = 0, owed = 0;
  reg.system({ id: 'mind', order: 300,
    init() { days.build(); past(); m.index(); full = choose(); for (const p of sim.people.values()) if (p.id !== PLAYER && p.died === undefined && !gone(p)) { const x = m.mind(p.id), s = days.slot(p, sim.now), from = p.place, to = s && !s.next && s.it.from > sim.now ? s.it.place : undefined, gone = to ? sim.now - days.leave(p, s!.it) : 0; think(p, x, sim.now, true); if (to && from && from !== to && x.intent?.place === to) { put(p, from); if (sim.service('move').go(p.id, to, { by: 'foot' })) { sim.service('move').ahead?.(p.id, gone / RATE.live); x.set = false; } else put(p, to); } x.next = sim.now + (x.next - sim.now) * (0.3 + 0.7 * hash(p.id, 'first')); } m.index(); roll = [...sim.people.keys()]; began = true; },
    /** Everyone is looked at once a city minute, a few in each step, so no frame pays for the whole town. */
    step(s) {
      if (fast && !sim.skipping) resume(); fast = sim.skipping;
      if (s.tick % 10 === 0) { meetings.follow(); if (guide) guiding(); } if (!roll.length) return; owed = Math.min(owed + (roll.length * s.gdt) / MINUTE, roll.length); const now = s.now, mv = sim.service('move'), talk = sim.service('talk'), errands = sim.service('errands');
      for (; owed >= 1; owed--) {
        const p = sim.people.get(roll[(turn = (turn + 1) % roll.length)]); if (!p || p.id === PLAYER || p.died !== undefined || gone(p)) continue; const x = m.mind(p.id); if (now < x.next && x.set) { if (p.doing.act === 'talk' && p.doing.until !== undefined && now >= p.doing.until) p.doing = { act: 'stand', since: now }; continue; }
        if (meetings.approach?.who === p.id || guide?.who === p.id || p.doing.vehicle || talk.current(p.id) || errands.holds?.(p.id)) continue;
        if (now >= x.next) think(p, x, now); else if (x.intent && !mv.isMoving(p.id)) { const st = pitch(p, x.intent); if (st && p.place !== x.intent.place) { if (behind(p, st)) settle(p, x); else if (!sim.act(p.id, { do: 'go', to: { x: st.x, y: st.y, z: st.z } }).ok) { p.pose = { ...st }; settle(p, x); } } else if (!x.intent.place || p.place === x.intent.place) settle(p, x); else if (!sim.act(p.id, { do: 'go', to: x.intent.place }).ok) put(p, x.intent.place); }
      }
    },
    minute(now) {
      m.index(); const min = Math.round(now / MINUTE), me = sim.player, talk = sim.service('talk');
      if (min % 3 === 0) { for (const id of full) if (home()?.expected(id) && m.mind(id).intent?.rank !== 1) m.mind(id).next = now; full = choose(); }
      // Whoever comes within sight finds a real chair, bed or counter.
      for (const id of full) { const p = sim.person(id), d = dist(p.pose, me.pose); if (d < 90 && !close.has(id)) { close.add(id); const x = m.mind(id); if (x.set && x.intent?.act !== 'stand' && !p.doing.furniture) x.set = false; } } for (const id of close) { const p = sim.people.get(id); if (!p || !full.has(id) || dist(p.pose, me.pose) > 120) close.delete(id); }
      // In the same room as the player nobody goes on standing where they should be sitting.
      if (me.place && !sim.skipping) for (const id of m.here.get(me.place) ?? []) { const p = sim.person(id), x = m.all.get(id); if (id === PLAYER || !x?.set || !x.intent || p.doing.furniture || x.intent.place !== p.place || ['stand', 'show_way'].includes(x.intent.act) || sim.service('move').isMoving(id) || talk.current(id) || sim.service('errands').holds?.(id)) continue; full.add(id); close.add(id); settle(p, x); }
      roll = [...sim.people.keys()];
      // Encounters: more likely in company, likelier between people with business together.
      const mix = (l: PersonId[], k: number) => {
        if (l.length < 2) return; const n = l.length, r = m.rng; if (!r.chance(Math.min(0.45, k * n * 0.02))) return; const a = sim.person(r.pick(l)); if (a.id === PLAYER || m.asleep(a) || m.age(a) < 4 || (full.has(a.id) && talk.current(a.id))) return; const o = l.filter(id => id !== a.id && id !== PLAYER && !m.asleep(sim.person(id)) && m.age(sim.person(id)) > 3); if (!o.length) return;
        const pool = o.length > 12 ? r.shuffle([...o]).slice(0, 12) : o, goals = m.mind(a.id).goals; const b = sim.person(r.weighted(pool, id => 0.06 + m.view(a.id, id).known * 0.6 + (goals.some(g => g.who === id) ? 2 : 0) + (m.sore(a.id, id)?.heat ?? 0))); if (!full.has(b.id) || !talk.current(b.id)) meetings.meet(a, b);
      };
      for (const l of m.here.values()) mix(l, 1); for (const l of m.outdoors()) mix(l, 0.6);
      reckon(m, meetings);
      if (!sim.skipping) { const near = m.around(me.pose, 45).map(id => sim.person(id)); if (me.place) for (const id of m.here.get(me.place) ?? []) near.push(sim.person(id)); regulars(m, near); meetings.seek(near); }
    },
    hour(now) {
      hours++; const h = Math.round(now / HOUR) % 24; for (const [id, x] of m.all) { m.cool(x.feel, 1); if (x.ask && now - x.ask.at > 3 * HOUR) x.ask = null; if (sim.people.has(id) && !m.alive(id)) { if (now - (sim.person(id).died ?? now) > DAY) { m.all.delete(id); m.views.delete(id); } continue; } if (h !== Math.floor(hash(id, 'fade') * 5) || !m.alive(id)) continue; m.fade(id); for (const g of m.pledges) if (g.state === 'open' && g.kind === 'money' && g.by === id && g.due - now < 2 * DAY) m.want(id, 'repay', g.to, 0.5); }
      // Those who like the player think of asking them out for a coffee or a meal.
      if (h > 8 && h < 21) for (const id of full) { const o = m.view(id, PLAYER), p = sim.person(id); if (o.known > 0.4 && o.like > 0.3 && m.age(p) > 18 && !m.sore(id, PLAYER) && hash(id, 'ask', Math.floor(now / HOUR)) < 0.03 + o.like * 0.05 && !m.pledges.some(g => g.state === 'open' && g.kind === 'meet' && (g.by === id || g.to === id))) m.want(id, 'invite', PLAYER, 0.35 + o.like * 0.3); else if (o.known > 0.3 && p.temper.curious > 0.2 && o.like > 0 && hash(id, 'news', Math.floor(now / HOUR)) < 0.03 && m.juiciest(id, PLAYER)) m.want(id, 'tell', PLAYER, 0.4); }
      // And whoever was told something about the player's life comes back to it.
      if (h > 8 && h < 21) for (const id of full) { const x = m.all.get(id), o = m.view(id, PLAYER); if (x?.told?.some(t => ripe(sim, t) && (!t.via || OPEN.has(t.key))) && o.known > 0.06 && o.like > -0.05 && !m.sore(id, PLAYER) && hash(id, 'after', Math.floor(now / HOUR)) < 0.3 + sim.person(id).temper.warm * 0.15) m.want(id, 'ask_after', PLAYER, 0.44 + Math.min(0.3, o.known * 0.4)); }
    },
    day(now) { m.pledges = m.pledges.filter(p => p.state === 'open' || now - p.due < 3 * DAY); },
    save() { m.index(); full = choose(); roll = [...sim.people.keys()]; m.forgetTies(...m.all.keys()); return JSON.parse(JSON.stringify({ all: [...m.all], views: [...m.views].filter(v => v[1].size).map(([k, v]) => [k, [...v].map(([w, o]) => [w, ...pack(o)])]), pledges: m.pledges, count: m.count, rng: m.rng.state, approach: meetings.approach, quiet: meetings.quiet, hours, turn, owed, fast, close: [...close], guide })) as Json; },
    load(d) { const s = d as unknown as { all: [PersonId, Mind][]; views: [PersonId, (Packed | [PersonId, Opinion])[]][]; fast?: boolean; pledges: typeof m.pledges; count: number; rng: number[]; approach: typeof meetings.approach; quiet: number; hours: number; turn: number; owed: number; close?: PersonId[] }; close = new Set(s.close ?? []); guide = (d as unknown as { guide?: typeof guide }).guide ?? null; began = true; m.all.clear(); for (const [k, v] of s.all) m.all.set(k, v); m.views.clear(); for (const [k, v] of s.views) m.views.set(k, new Map(v.map(o => (o.length === 2 ? o : [o[0], unpack(o)]) as [PersonId, Opinion]))); fast = !!s.fast; m.pledges = s.pledges; m.count = s.count; m.rng.state = s.rng; meetings.approach = s.approach; meetings.quiet = s.quiet; hours = s.hours; turn = s.turn; owed = s.owed; roll = [...sim.people.keys()]; m.forgetTies(...m.all.keys()); },
    loaded() { m.forgetTies(...m.all.keys()); for (const p of sim.people.keys()) days.moved(p); m.index(); full = choose(); },
  });
} });
/** An opinion without its field names: half the size of a saved life was those. */
type Packed = [PersonId, number, number, number, number, number, number, 0 | 1 | 2, number, number];
const SPEECH = ['casual', 'polite', 'formal'] as const;
const pack = (o: Opinion): (string | number)[] => [o.like, o.trust, o.respect, o.draw, o.known, o.owes, SPEECH.indexOf(o.speech), o.met, o.last];
const unpack = (o: Packed): Opinion => ({ like: o[1], trust: o[2], respect: o[3], draw: o[4], known: o[5], owes: o[6], speech: SPEECH[o[7]], met: o[8], last: o[9] });
export type { Memory };
