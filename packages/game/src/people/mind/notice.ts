import { clamp, DAY, dist, HOUR, isOpen, MINUTE, PLAYER, type ConceptId, type Person, type PersonId, type Registry } from '../../core';
import type { Answers } from './answer';
import type { Days } from './day';
import type { Meetings } from './meet';
import { idOf, refTo, type Minds } from './minds';
import { DEED } from './values';

const LAW: [RegExp, ConceptId][] = [[/steal|theft|shoplift/, 'act.steal'], [/litter/, 'act.litter'], [/nois|loud|night/, 'act.make_noise'], [/trespass|break_in/, 'act.trespass'], [/vandal|damage|graffiti|break/, 'act.vandalize'], [/push|hit|fight|assault/, 'act.push'], [/drunk/, 'act.get_drunk']];
const deedOf = (c: string): ConceptId => (DEED[c] ? (c as ConceptId) : LAW.find(l => l[0].test(c))?.[1] ?? 'act.mischief');

/** Turns what happens in the city into what people know. */
export function notice(reg: Registry, m: Minds, days: Days, meetings: Meetings, answers: Answers): void {
  const { sim } = reg; let last = { by: '' as string, at: -1e9 };
  const live = () => sim.tick > 0, once = (by: PersonId) => { if (last.by === by && sim.now - last.at < 20) return false; last = { by, at: sim.now }; return true; };
  /** News that goes round family and friends by itself. */
  const news = (pred: ConceptId, who: PersonId, to?: PersonId, feel = 0) => { const story = m.deed({ pred }, who, { ...(to ? { to } : {}), unseen: true, place: null, value: 0 }), what = { pred, who: refTo(who), ...(to ? { to: refTo(to) } : {}), tense: 'past' as const }; for (const [id, k] of m.bonds(who)) if (id !== to && id !== PLAYER && m.alive(id) && k.some(x => x !== 'neighbour')) m.remember(id, { at: sim.now, about: [who, ...(to ? [to] : [])], what, by: who, place: null, how: 'told', from: who, weight: 0.6, feel: feel * (0.3 + Math.max(0, m.view(id, who).like)), sure: 1, story, hops: 0 }); };
  reg.on('talk.said', ({ line }) => { for (const id of line.to) if (id !== PLAYER && m.alive(id)) answers.judge(sim.person(id), line); if (line.by === PLAYER && line.meaning.acts.some(a => a.act === 'insult')) for (const p of m.witnesses(sim.player.pose, line.place, [PLAYER, ...line.to])) m.sway(p.id, PLAYER, { like: -0.03, respect: -0.03 }); });
  reg.on('action.done', ({ by, action: a, result }) => {
    if (!result.ok) return;
    if (a.do === 'give' && a.to !== PLAYER) { const i = sim.items.get(a.item), t = i && sim.itemTypes.get(i.type), dear = t ? clamp((t.price * (a.qty ?? i.qty)) / (sim.plan.lang === 'ko' ? 40000 : 4000), 0.1, 0.8) : 0.2, him = sim.person(a.to), fond = !!t && him.likes.includes(t.concept); m.deed({ pred: 'act.give', ...(t ? { what: { ref: 'kind', concept: t.concept } } : {}) }, by, { to: a.to, value: clamp(0.25 + dear * 0.6 + (fond ? 0.25 : 0)) }); const g = m.sore(a.to, by); if (g) g.heat -= 0.1 + dear * 0.2; }
    else if (a.do === 'pay' && a.to.startsWith('p:') && by === PLAYER) { const to = a.to as PersonId, debt = m.pledges.find(p => p.state === 'open' && p.kind === 'money' && p.by === by && p.to === to); if (debt) { debt.paid = (debt.paid ?? 0) + a.money; if (debt.paid >= debt.money!) m.keep(debt); } else if (/give|help|gift/.test(a.why)) m.deed({ pred: 'act.give', money: a.money }, by, { to }); }
    else if (a.do === 'gesture' && a.to && a.to !== PLAYER) { const o = m.view(a.to, by), near = /hug|kiss|bise|handshake/.test(a.what); if (near && /hug|kiss/.test(a.what) && o.like < 0.45 && !m.kin(a.to, by)) m.deed({ pred: 'act.be_rude' }, by, { to: a.to, value: -0.35 }); else m.sway(a.to, by, { like: near ? 0.03 : 0.015, known: 0.02 }); }
    else if (a.do === 'mischief' && once(by)) m.deed({ pred: deedOf(`act.${a.what}`) }, by, a.to?.startsWith('p:') ? { to: a.to as PersonId } : {});
  });
  reg.on('law.broken', e => { if (once(e.by)) m.deed({ pred: deedOf(e.what) }, e.by, { at: e.at, place: e.place }); });
  reg.on('law.fined', e => void m.deed({ pred: 'act.be_fined', money: e.money }, e.who));
  reg.on('bond.made', b => { m.forgetTies(b.a, b.b); if (!live() || b.a > b.b) return; if (b.kind === 'spouse') news('act.get_married', b.a, b.b, 0.5); else if (b.kind === 'partner') news('act.start_dating', b.a, b.b, 0.2); });
  reg.on('bond.ended', b => { m.forgetTies(b.a, b.b); if (!live() || b.a > b.b) return; if (b.kind === 'spouse' || b.kind === 'partner') { news('act.break_up', b.a, b.b, -0.4); for (const x of [b.a, b.b]) m.feel(x, 'sad', 0.7); } });
  reg.on('life.born', e => { if (live() && e.parents[0]) { news('act.have_baby', e.parents[0], e.parents[1], 0.7); for (const p of e.parents) m.feel(p, 'joy', 0.9); } });
  reg.on('life.died', e => { m.forgetTies(e.who); if (!live()) return; for (const [id] of m.bonds(e.who)) { if (!m.alive(id) || id === PLAYER) continue; const near = Math.max(0, m.view(id, e.who).like) * (m.kin(id, e.who) ? 1 : 0.6); m.feel(id, 'sad', 0.2 + near); m.remember(id, { at: sim.now, about: [e.who], what: { pred: 'act.die', who: refTo(e.who), tense: 'past' }, by: e.who, place: null, how: 'heard', weight: 0.5 + near * 0.5, feel: -0.3 - near * 0.6, sure: 1 }); } });
  reg.on('job.hired', e => { if (live()) news('act.start_job', e.who, undefined, 0.3); });
  reg.on('job.left', e => { if (!live() || e.why !== 'fired') return; news('act.lose_job', e.who, undefined, -0.4); m.feel(e.who, 'sad', 0.5); for (const [id, k] of m.bonds(e.who)) if (k.includes('employee')) { m.weigh(e.who, { pred: 'act.lose_job' }, id, e.who, 1, -0.5); break; } });
  reg.on('body.fainted', e => { if (live()) { m.deed({ pred: 'act.faint' }, e.who); for (const p of m.witnesses(sim.person(e.who).pose, sim.person(e.who).place, [e.who])) if (p.temper.warm > -0.4) m.want(p.id, 'comfort', e.who, 0.6); } });
  reg.on('home.rented', e => { const h = sim.households.get(e.household); for (const id of h?.members ?? []) days.moved(id); if (!live() || !h?.members.includes(PLAYER)) return; const b = sim.place(e.home).building; for (const p of sim.people.values()) { const at = days.home(p); if (p.id === PLAYER || !at || sim.place(at).building !== b || p.died !== undefined) continue; m.sway(p.id, PLAYER, { known: 0.08 }); if (p.temper.warm + p.temper.curious > -0.3 && m.age(p) > 18) m.want(p.id, 'welcome', PLAYER, 0.4 + p.temper.warm * 0.3); } });
  reg.on('home.lost', e => { for (const id of sim.households.get(e.household)?.members ?? []) days.moved(id); });
  reg.on('need.low', e => { if (e.who !== PLAYER && (e.need === 'fed' || e.need === 'rested')) { const x = m.mind(e.who); if (x.intent && x.intent.rank < 0.8) x.next = Math.min(x.next, sim.now); } });
  reg.on('talk.closed', e => { for (const id of e.people) if (id !== PLAYER && m.alive(id)) { const x = m.mind(id); x.next = Math.max(sim.now + MINUTE, x.next); } });
  // Walking into somebody's home uninvited.
  reg.on('place.entered', e => {
    if (e.who !== PLAYER || !live()) return; const at = sim.place(e.place); if (at.kind !== 'home') return; const h = [...sim.households.values()].find(x => x.home === e.place); if (!h || !h.members.length || h.members.includes(PLAYER)) return;
    const welcome = h.members.some(id => { const o = m.view(id, PLAYER); return o.known > 0.45 && o.like > 0.25; }) || m.pledges.some(p => p.kind === 'meet' && p.place === e.place && (p.by === PLAYER || p.to === PLAYER) && Math.abs(p.due - sim.now) < 2 * HOUR); if (welcome) return;
    const inside = h.members.filter(id => m.alive(id) && sim.person(id).place === e.place && !m.asleep(sim.person(id)) && m.age(sim.person(id)) > 12); if (!inside.length) return; m.deed({ pred: 'act.trespass' }, PLAYER, { to: inside[0], place: e.place }); const o = sim.person(inside[0]); sim.act(o.id, { do: 'say', text: '', to: [PLAYER], meaning: m.say(o.id, PLAYER, [{ act: 'call' }, { act: 'ask', prop: { pred: 'person.name', who: { ref: 'you' } }, seek: 'who' }]) });
  });
}

/** Promises falling due: kept by being there, broken by staying away. */
export function reckon(m: Minds, meetings: Meetings): void {
  const { sim } = m, now = sim.now, there = (id: PersonId, p: { place?: `pl:${string}` }) => { const q = sim.people.get(id); return !!q && !!p.place && q.place === p.place; };
  for (const p of m.pledges) {
    if (p.state !== 'open' || now < p.due - 30 * MINUTE) continue; if (!m.alive(p.by) || !m.alive(p.to)) { p.state = 'kept'; continue; }
    if (p.kind === 'meet') { if (!p.place) { if (now > p.due + DAY) p.state = 'kept'; continue; } const a = there(p.by, p), b = there(p.to, p); if (a && b) { m.keep(p); if (p.by !== PLAYER) m.sway(p.by, p.to, { known: 0.06, like: 0.04 }); m.feel(p.by, 'joy', 0.2); sim.service('body').change(p.by, { company: 0.3 }, 'act.meet'); continue; } if (b) p.waited ??= now; if (now > p.due + 50 * MINUTE) { if (p.waited !== undefined && !a) m.breakIt(p); else p.state = 'kept'; } }
    else if (p.kind === 'money') { if (now < p.due) continue; const q = sim.person(p.by); if (p.by !== PLAYER && q.money > p.money! * 1.1 && (q.temper.warm + m.view(p.by, p.to).like > -0.4) && meetings.repay(q, p.id)) continue; if (now > p.due + DAY) m.breakIt(p); }
    else if (now > p.due + DAY) { if (idOf(p.what.who) === null && p.by === PLAYER) p.state = 'kept'; else m.breakIt(p); }
  }
}
export function regulars(m: Minds, near: Person[]): void { const p = m.sim.player; for (const q of near) { if (q.id === PLAYER || q.place !== p.place || dist(q.pose, p.pose) > 9 || m.asleep(q)) continue; const x = m.mind(q.id); if (m.sim.now - (x.met[PLAYER] ?? -1e9) < HOUR) continue; x.met[PLAYER] = m.sim.now; m.sway(q.id, PLAYER, { known: p.place ? 0.025 : 0.01, ...(p.needs.clean < 0.15 && p.place ? { like: -0.02 } : {}) }); } }
export { isOpen };
