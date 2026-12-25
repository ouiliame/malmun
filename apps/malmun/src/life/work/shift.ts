import { clamp, dateOf, DAY, dist, HOUR, meaning, MINUTE, PLAYER, RATE, type LocalText, type Meaning, type Money, type Person, type PersonId, type PlaceId, type Registry, type Rng } from '../../core';
import type { Answer, Box, Mode, PaySlip, Shift, ShiftService, Task, Want } from './types';
import { cashLine, CRAFT, handsLine, LESSON, orderLine, say, SAY, sumText, teachLine, whereLine, wrongLine } from './lines';
import { TABLE } from './goods';
import { COMMERCE } from './town';
import { loreOf } from './types';

const MOMENTS: Record<Mode, number> = { counter: 7, kitchen: 8, dawn: 8, dock: 7, office: 7, courier: 3, tutor: 6 };
/** A shift is a handful of busy minutes with the quiet hours between them passed quickly.
 *  Somebody tells you something in the language of the city; your hands show what you understood. */
export function setupShift(reg: Registry, box: Box, rng: Rng): ShiftService {
  const { sim } = reg, city = sim.city, ko = city === 'yunpo', trade = () => sim.service('trade'), known = (id: string) => sim.itemTypes.get(id);
  const notice = (text: LocalText, tone: 'plain' | 'good' | 'bad') => sim.bus.emit('notice', { text, tone });
  const here = (id: PlaceId) => [...sim.people.values()].filter(p => p.id !== PLAYER && p.place === id);
  const adult = (p: Person) => (sim.now - p.born) / (84 * DAY) >= 16;
  const boss = (id: PlaceId): Person | null => here(id).find(p => p.job?.place === id) ?? null;
  const shiftNow = (): [number, number] | null => { const j = box.s.job; return j?.shifts[dateOf(sim.now).weekday] ?? null; };
  const casual = (from: PersonId | null) => !!from && sim.service('mind').opinion(from, PLAYER).speech === 'casual';
  const grade = (good: boolean, k: number) => { const s = box.s.shift!; s.done++; if (good) s.good++; if (box.s.job?.place === s.place) box.s.standing = clamp(box.s.standing + (good ? 0.018 : -0.03) * k); if (box.s.shop?.place === s.place) box.s.shop.regard = clamp(box.s.shop.regard + (good ? 0.02 : -0.03)); };
  /** The English is written with the line, so it is there the moment the line is. */
  const speak = (by: PersonId | null, line: LocalText, m: Meaning) => { if (by) sim.service('talk').say(by, line.text, { to: [PLAYER], meaning: m }).en = line.en; };

  // ---------- making moments ----------
  const wants = (id: PlaceId, on: string[]): Want[] => { const g = trade().goods(id).filter(x => x.left > 3 && on.includes(x.type)), deep = box.s.shifts, n = g.length > 1 && rng.chance(0.35 + Math.min(0.4, deep * 0.05)) ? 2 : 1; return rng.shuffle([...g]).slice(0, n).map(x => ({ type: x.type, qty: rng.int(1, TABLE.has(sim.place(id).kind) ? 3 : Math.min(x.left, 3 + Math.min(4, deep))) })); };
  const lines = (w: Want[]) => w.map(x => ({ what: { ref: 'kind' as const, concept: sim.itemTypes.get(x.type)!.concept }, qty: { n: x.qty }, mods: [] }));
  const patience = (base: number) => base * (sim.settings.help === 'none' ? 1.3 : 1);
  function make(s: Shift): { task: Task; said: Meaning } | null {
    const at = sim.now, guest = rng.shuffle(here(s.place).filter(p => p.job?.place !== s.place && adult(p)))[0]?.id ?? null;
    if (s.mode === 'counter') {
      const goods = trade().goods(s.place).filter(g => g.left > 3 && s.shelf.includes(g.type)); if (!goods.length) return null;
      if (rng.chance(0.18)) { const g = rng.pick(goods); return { task: { kind: 'show', line: whereLine(city, g.type, known), from: guest, want: g.type, until: at + patience(30) }, said: meaning({ act: 'ask', prop: { pred: 'act.be', what: { ref: 'kind', concept: sim.itemTypes.get(g.type)!.concept } }, seek: 'where' }) }; }
      const want = wants(s.place, s.shelf), total = want.reduce((a, w) => a + w.qty * trade().price(s.place, w.type), 0);
      return { task: { kind: 'serve', line: orderLine(city, want, rng.int(0, 2), !guest, known), from: guest, want, total, until: at + patience(50), second: false }, said: meaning({ act: 'order', lines: lines(want) }) };
    }
    if (s.mode === 'tutor') { const w = rng.pick(LESSON[city]), child = here(s.place).find(p => !adult(p))?.id ?? null; return { task: { kind: 'teach', line: teachLine(city, w[0]), from: child, answer: w.slice(1), until: at + patience(45) }, said: meaning({ act: 'ask', prop: { pred: 'act.say', who: { ref: 'us' }, what: { ref: 'unknown', text: w[0] } }, seek: 'how' }) }; }
    if (s.mode === 'courier') return deliver(s);
    const c = CRAFT[city][s.mode]!, th = rng.pick(c.things), verb = rng.pick(th.verbs), qty = rng.int(1, Math.min(th.max, 3 + box.s.shifts * 2)), b = boss(s.place)?.id ?? null;
    return { task: { kind: 'hands', line: handsLine(city, s.mode, verb, th.id, qty, casual(b)), from: b, verb, thing: th.id, qty, verbs: c.verbs.map(v => v.id), things: c.things.map(t => t.id), until: at + patience(35) }, said: meaning({ act: 'request', prop: { pred: `act.${verb}`, who: { ref: 'you' }, what: { ref: 'kind', concept: `item.${th.id}` }, amount: { n: qty } } }) };
  }
  function deliver(s: Shift): { task: Task; said: Meaning } | null {
    const me = sim.player.pose, near = [...sim.households.values()].filter(h => h.home && h.members.length && !h.members.includes(PLAYER)).map(h => ({ h, p: sim.place(h.home!), b: sim.plan.buildings.get(sim.place(h.home!).building!)! })).filter(x => x.b && x.b.doors.length).map(x => ({ ...x, d: dist(x.b, me) })).filter(x => x.d > 25).sort((a, b) => a.d - b.d || (a.h.id < b.h.id ? -1 : 1)).slice(0, 25); if (!near.length) return null;
    const { h, p, b, d } = rng.pick(near), who = sim.person(h.members[0]), food = trade().goods(s.place).filter(g => g.left > 0), type = food.length ? rng.pick(food).type : [...sim.itemTypes.values()].find(t => t.tags.includes('meal'))!.id, st = loreOf(sim)?.street(b.street) ?? sim.plan.brief.streets.find(x => x.id === b.street)?.name ?? sim.plan.brief.quarters.find(x => x.id === b.quarter)!.name;
    const up = p.floor, address: LocalText = ko ? { text: `${st.text} ${b.number}, ${up + 1}층, ${who.name.family}${who.name.given} 님`, en: `${b.number} ${st.en}, floor ${up + 1}, ${who.name.latin}` } : { text: `${b.number}, ${st.text}, ${up ? `${up === 1 ? '1er' : `${up}e`} étage` : 'rez-de-chaussée'}, chez ${who.name.family}`, en: `${b.number} ${st.en}, ${up ? `floor ${up}` : 'ground floor'}, ${who.name.latin}` };
    if (food.length) trade().sold(s.place, type, 1, who.id, 0); const item = sim.make(type, 1, s.place, { in: 'person', id: PLAYER, hold: true }, address.text), front = new Set([...b.doors, ...p.doors]);
    const line: LocalText = ko ? { text: `이거 배달 부탁해요. ${st.text} ${b.number}입니다.`, en: `Please deliver to ${b.number} ${st.en}.` } : { text: `C’est pour le ${b.number}, ${st.text}.`, en: `It’s for ${b.number} ${st.en}.` };
    return { task: { kind: 'deliver', line, from: null, home: p.id, doors: [...front], address, parcel: item.id, until: sim.now + (d * 1.5 / 1.3 + 90) * RATE.live }, said: meaning({ act: 'request', prop: { pred: 'act.deliver', to: { ref: 'place', id: p.id } } }) };
  }
  const start = (s: Shift) => { const m = make(s); if (!m) { stop(); return; } s.task = m.task; rouse(s); speak(m.task.from, m.task.line, m.said); sim.bus.emit('shift.task', { place: s.place, task: m.task }); };
  /** The moment is over; quiet time until the next. Somebody nearby may come in meanwhile. */
  const close = (s: Shift, good: boolean, note: LocalText, k = 1) => {
    grade(good, k); s.task = null; s.last = note; sim.bus.emit('shift.judged', { good, note }); const left = s.until - sim.now, gap = s.mode === 'courier' ? 20 : Math.max(60, left / (s.of - s.done + 1)); s.next = sim.now + gap * rng.range(0.7, 1.1);
    if (s.done >= s.of) { stop(); return; }
    if (s.mode === 'counter') { const at = sim.player.pose, c = [...sim.people.values()].filter(p => p.id !== PLAYER && !p.place && adult(p) && !p.doing.vehicle && dist(p.pose, at) < 70); if (c.length) sim.act(rng.pick(c).id, { do: 'go', to: s.place }); }
  };

  // ---------- judging hands ----------
  const same = (a: Want[], b: Want[]) => a.length === b.length && a.every(x => b.some(y => y.type === x.type && y.qty === x.qty));
  const paid = (s: Shift, t: { from: PersonId | null }, total: Money, want: Want[]) => { const who = t.from && sim.person(t.from).money >= total ? t.from : null; sim.pay(who, s.place, total, 'act.buy'); for (const w of want) trade().sold(s.place, w.type, w.qty, who, trade().price(s.place, w.type) * w.qty); if (!ko && total > 500 && rng.chance(0.3) && TABLE.has(sim.place(s.place).kind)) { const tip = rng.pick([20, 50, 100]); sim.pay(null, PLAYER, tip, 'act.tip'); s.tips += tip; } };
  function answer(a: Answer): boolean {
    const s = box.s.shift, t = s?.task; if (!s || !t) return false; const none = say(city, 'walkout');
    if ('pass' in a) { if (t.kind === 'deliver') sim.items.delete(t.parcel); close(s, false, none); return false; }
    if (t.kind === 'serve' && 'tray' in a) {
      if (!same(t.want, a.tray)) { if (t.second) { close(s, false, none); return false; } t.second = true; t.until = Math.max(t.until, sim.now + 25); t.line = wrongLine(city, t.want, known); speak(t.from, t.line, meaning([{ act: 'no' }, { act: 'order', lines: lines(t.want) }], { warmth: -0.2 })); sim.bus.emit('shift.judged', { good: false, note: t.line }); return false; }
      paid(s, t, t.total, t.want); const notes = ko ? [1000, 5000, 10000, 50000] : [500, 1000, 2000, 5000], given = notes.find(n => n > t.total);
      if (given && rng.chance(0.45)) { const line = cashLine(city, given); s.task = { kind: 'change', line, from: t.from, total: t.total, given, until: sim.now + patience(45) }; speak(t.from, line, meaning({ act: 'pay', by: 'cash', money: given })); sim.bus.emit('shift.task', { place: s.place, task: s.task }); return true; }
      close(s, true, say(city, 'pleased')); return true;
    }
    if (t.kind === 'change' && 'change' in a) { const due = t.given - t.total, over = a.change - due; if (over > 0) sim.pay(s.place, t.from, over, 'act.change'); close(s, over === 0, over ? say(city, over < 0 ? 'change' : 'pleased') : say(city, 'pleased'), over > 0 ? 1.5 : 1); return over === 0; }
    let good: boolean; if (t.kind === 'show' && 'point' in a) good = a.point === t.want; else if (t.kind === 'hands' && 'verb' in a) good = a.verb === t.verb && a.thing === t.thing && a.qty === t.qty; else if (t.kind === 'teach' && 'word' in a) good = t.answer.includes(a.word.toLowerCase().trim().replace(/^(an?|the) /, '')); else return false;
    close(s, good, good ? say(city, 'good', rng.int(0, SAY.good.length - 1)) : t.kind === 'teach' ? { text: ko ? `아, ‘${t.answer[0]}’…` : `Ah, « ${t.answer[0]} »…`, en: `It was “${t.answer[0]}”.` } : say(city, 'bad')); return good;
  }

  function begin(): string | null {
    const p = sim.player, own = box.s.shop && p.place === box.s.shop.place, j = box.s.job; if (box.s.shift) return 'working'; if (!own && (!j || p.place !== j.place)) return 'not_here';
    let from = sim.now, until = sim.now + 3 * HOUR; if (!own) { const h = shiftNow(), t = dateOf(sim.now), day = Math.floor(sim.now / DAY); if (!h || t.hours < h[0] - 0.75 || t.hours > h[1] - 0.5) return 'not_now'; if (box.s.attended >= day) return 'done_today'; box.s.attended = day; from = day * DAY + h[0] * HOUR; until = day * DAY + h[1] * HOUR; if (sim.now > from + 10 * MINUTE) box.s.standing = clamp(box.s.standing - 0.06); }
    const mode = own ? 'counter' : j!.mode; if (mode === 'counter' && !trade().goods(p.place!).length) return 'no_goods';
    box.s.shift = { place: p.place!, mode, from, until, began: sim.now, done: 0, good: 0, of: own ? 5 : MOMENTS[mode], tips: 0, task: null, next: Math.max(sim.now + 5, from), away: 0, last: null, shelf: mode === 'counter' ? rng.shuffle(trade().goods(p.place!).filter(g => g.left > 3 && !known(g.type)!.tags.includes('service'))).slice(0, 9).map(g => g.type) : [] }; p.doing = { act: 'work', since: sim.now, until }; sim.bus.emit('shift.began', { place: p.place! }); return null;
  }
  /** Lets go of the fast hours this shift asked for, and of no others: a night in hospital is not the shift's to end. */
  const rouse = (s: Shift) => { if (s.skip && sim.skipping) sim.wake(); delete s.skip; }, hurry = (s: Shift, t: number) => { s.skip = t; sim.skipTo(t); };
  function stop(): void {
    const s = box.s.shift; if (!s) return; if (s.task?.kind === 'deliver') sim.items.delete(s.task.parcel); box.s.shift = null; sim.pace('shift', null); rouse(s); const own = box.s.shop?.place === s.place, j = box.s.job, p = sim.player; if (p.doing.act === 'work') p.doing = { act: 'stand', since: sim.now };
    if (own || !j) return; const finished = s.done >= s.of, end = finished ? s.until : sim.now; if (finished && s.mode !== 'courier' && sim.now < s.until && !sim.skipping) sim.skipTo(s.until);
    const hours = Math.max(0, Math.round(((end - Math.max(s.began, s.from)) / HOUR) * 4) / 4), pay = Math.round(hours * j.wage), share = s.of ? s.good / s.of : 0; if (pay) sim.pay(COMMERCE.has(sim.place(s.place).kind) ? s.place : null, PLAYER, pay, 'act.wage');
    box.s.experience[s.mode] = (box.s.experience[s.mode] ?? 0) + 1; box.s.shifts++; if (!finished) box.s.standing = clamp(box.s.standing - 0.12); const b = boss(s.place) ?? [...sim.people.values()].find(x => x.id !== PLAYER && x.job?.place === s.place) ?? null;
    if (b) sim.service('mind').sway(b.id, PLAYER, { known: 0.08, respect: (share - 0.55) * 0.12, like: (share - 0.5) * 0.06, trust: box.s.claimed === s.mode && share < 0.5 ? -0.25 : 0.02 }, 'act.work'); box.s.claimed = null;
    sim.service('body').change(PLAYER, { rested: -0.02 * hours, clean: -0.02 * hours, company: 0.1, mood: (share - 0.5) * 0.1, ...(s.mode === 'kitchen' ? { fed: 0.35 } : {}) }, 'act.work');
    let says = say(city, share > 0.75 ? 'dayGood' : share > 0.45 ? 'dayFair' : 'dayBad');
    // A raise at most once a season, up to half as much again as the card said; somebody who runs the place, up to double.
    const day = Math.floor(sim.now / DAY), base = (j.base ??= j.wage), boss_ = j.role.endsWith('manager'), top = Math.round((base * (boss_ ? 2 : 1.5)) / 10) * 10, rise = (k: number) => Math.min(top, Math.round((j.wage * k) / 10) * 10);
    if (box.s.standing > 0.72 && box.s.shifts >= 5 && box.s.shifts % 5 === 0 && day - (j.raised ?? -99) >= 21 && (j.wage < top || (box.s.shifts >= 15 && !boss_))) { const up = box.s.shifts >= 15 && !boss_; j.raised = day; j.wage = up ? Math.min(Math.round(base * 0.2) * 10, Math.round((j.wage * 1.15) / 10) * 10) : rise(1.05); if (up) { j.role = 'job.manager'; j.title = ko ? { text: '매니저', en: 'manager' } : { text: 'responsable', en: 'manager' }; } says = say(city, up ? 'promoted' : 'raise'); p.job = { ...p.job!, wage: j.wage, role: j.role }; }
    const slip: PaySlip = { place: s.place, title: j.title, hours, wage: j.wage, paid: pay, tips: s.tips, good: s.good, of: s.of, says }; sim.bus.emit('job.shift', { who: PLAYER, place: s.place, hours, paid: pay }); sim.bus.emit('shift.ended', { slip });
    if (box.s.standing < 0.12) { notice(say(city, 'fired'), 'bad'); sim.service('work').leave(PLAYER, 'fired'); }
  }

  reg.system({ id: 'work.shift', order: 705, step(st) {
    const s = box.s.shift; if (!s) return; const p = sim.player, talking = !!sim.service('talk').current(PLAYER);
    if (s.mode !== 'courier' && p.place !== s.place) { s.away += st.gdt; if (s.away > 15 * MINUTE) { stop(); return; } } else s.away = 0;
    sim.pace('shift', s.task && s.task.kind !== 'deliver' ? RATE.talk : null);
    if (s.task) { if (sim.now > s.task.until) { const t = s.task; if (t.kind === 'deliver') sim.items.delete(t.parcel); close(s, false, say(city, 'slow')); } return; }
    if (sim.now >= s.until - 60 && s.mode !== 'courier') { s.of = Math.max(1, s.done); stop(); return; }
    if (sim.now >= s.next) { if (!talking && (s.mode === 'courier' || p.place === s.place)) start(s); } else if (!sim.skipping && !talking && s.next - sim.now > 30 && s.mode !== 'courier' && p.place === s.place) hurry(s, s.next);
  } });
  // Whoever collapses at work is carried out of it; the hours in the ward go by on their own.
  reg.on('body.fainted', e => { if (e.who === PLAYER && box.s.shift) { delete box.s.shift.skip; stop(); } });
  reg.action('work', (p, a, next) => { if (p.id !== PLAYER) { p.doing = { act: 'work', since: sim.now, until: a.until }; return p.job?.place === a.place ? { ok: true } : next(); } const why = begin(); return why ? { ok: false, why } : { ok: true }; });
  reg.action('knock', (p, a, next) => {
    const s = box.s.shift, t = s?.task, d = sim.plan.doors.get(a.door); if (p.id !== PLAYER || !s || t?.kind !== 'deliver' || !d) { const r = next(); return r.ok || r.why !== 'unknown_action' ? r : d ? { ok: true } : { ok: false, why: 'no_door' }; } if (dist(p.pose, d.at) > 4) return { ok: false, why: 'too_far' };
    if (!t.doors.includes(a.door)) { notice(say(city, 'wrongDoor'), 'bad'); box.s.standing = clamp(box.s.standing - 0.01); return { ok: false, why: 'wrong_door', note: say(city, 'wrongDoor') }; }
    const who = sim.households.size ? [...sim.households.values()].find(h => h.home === t.home)?.members[0] ?? null : null; if (sim.items.has(t.parcel)) { sim.shift(t.parcel, { in: 'place', id: t.home }, PLAYER, undefined, who); sim.items.delete(t.parcel); }
    if (who) sim.service('mind').sway(who, PLAYER, { known: 0.05, like: 0.04 }, 'act.deliver'); notice(say(city, 'delivered'), 'good'); close(s, true, say(city, 'delivered'), 1.5); return { ok: true };
  });
  /** "Sorry, once more?" buys time; a price said aloud is the price paid. */
  reg.reaction('repair', 65, h => { const t = box.s.shift?.task; if (!t || t.from !== h.who.id) return null; t.until += 15; speak(h.who.id, t.line, meaning({ act: 'yes' })); return { say: [], do: [] }; });
  reg.reaction('tell', 65, h => { const t = box.s.shift?.task; if (!t || t.kind !== 'serve' || t.from !== h.who.id || h.act.prop.money === undefined) return null; const m = h.act.prop.money; if (m > t.total * 1.2) return { say: [meaning([{ act: 'complain', prop: { pred: 'quality.expensive' } }])], do: [] }; if (m !== t.total) box.s.standing = clamp(box.s.standing - 0.02); t.total = Math.max(0, Math.round(m)); return { say: [meaning({ act: 'yes' })], do: [] }; });
  const named = (k: 'verbs' | 'things') => Object.fromEntries((Object.entries(CRAFT[city]) as [Mode, NonNullable<(typeof CRAFT)['yunpo']['kitchen']>][]).flatMap(([m, c]) => c[k].map(x => [`${m}.${x.id}`, { text: x.name, en: k === 'verbs' ? x.en.replace(/ ?\{x\} ?/, ' ').trim() : x.en }])));
  void sumText;
  return { now: () => box.s.shift, job: () => box.s.job, standing: () => box.s.standing, begin, answer, stop, verbs: () => named('verbs'), things: () => named('things') };
}
