import { clamp, dateOf, DAY, type Heard, HOUR, isOpen, meaning, MINUTE, PLAYER, type Act, type ConceptId, type Money, type Opening, type PersonId, type Place, type PlaceId, type PlaceKind, type Registry, type Response, type Rng, type WorkService } from '../../core';
import { dayWord, hourWord } from '../family/phrases';
import type { Box, JobView, Mode } from './types';
import { say, sumEn } from './lines';

interface Post { kind: PlaceKind[]; role: ConceptId; mode: Mode; hours: [number, number]; /** Days worked, Monday first. */ days: string; pay: number; lang: number; title: [string, string]; card: [string, string] }
const P = (kind: string, role: ConceptId, mode: Mode, from: number, to: number, days: string, pay: number, lang: number, title: [string, string], card: [string, string]): Post => ({ kind: kind.split(' ') as PlaceKind[], role, mode, hours: [from, to], days, pay, lang, title, card });
/** The cards in shop windows. Pay is a multiple of the legal minimum. */
const POSTS: Record<'yunpo' | 'clervanne', Post[]> = {
  yunpo: [
    P('market port', 'job.porter', 'dock', 4, 8, '1111110', 1.3, 0.05, ['상하차', 'loading hand'], ['새벽 4시. 힘쓸 분 구함. 당일 지급.', '4 a.m. Strong hands wanted. Paid the same day.']),
    P('convenience', 'job.clerk', 'counter', 18, 23, '1111100', 1, 0.25, ['편의점 직원', 'convenience store clerk'], ['저녁 근무자 구함. 초보 가능.', 'Evening staff wanted. No experience needed.']),
    P('restaurant', 'job.kitchen_hand', 'kitchen', 10, 15, '1111110', 1.1, 0.15, ['주방 보조', 'kitchen hand'], ['주방 보조 구함. 식사 제공.', 'Kitchen hand wanted. Meals included.']),
    P('bakery', 'job.baker', 'dawn', 5, 10, '1111110', 1.2, 0.2, ['제빵 보조', 'baker’s assistant'], ['새벽 5시 출근 가능한 분.', 'For someone who can start at 5 a.m.']),
    P('cafe', 'job.server', 'counter', 11, 16, '0111111', 1, 0.35, ['카페 직원', 'café server'], ['카페 직원 구함. 친절한 분 환영.', 'Café staff wanted. Friendly people welcome.']),
    P('restaurant market', 'job.courier', 'courier', 17, 21, '1111111', 1.15, 0.2, ['배달원', 'delivery rider'], ['배달하실 분. 걸어서 가능.', 'Deliveries. On foot is fine.']),
    P('school library books', 'job.tutor', 'tutor', 16, 19, '1010100', 2, 0.4, ['영어 과외', 'English tutor'], ['초등학생 영어 과외 선생님 구함.', 'English tutor wanted for a primary school child.']),
    P('office agency cityhall', 'job.office_worker', 'office', 9, 15, '1111100', 1.3, 0.55, ['사무 보조', 'office assistant'], ['사무 보조 모집. 꼼꼼한 분.', 'Office assistant. For someone careful.']),
  ],
  clervanne: [
    P('market', 'job.porter', 'dock', 5, 9, '0111110', 1.2, 0.05, ['manutention', 'market porter'], ['Cherche quelqu’un pour décharger, 5 h. Payé le jour même.', 'Someone needed to unload, 5 a.m. Paid the same day.']),
    P('bakery', 'job.baker', 'dawn', 5, 10, '0111111', 1.15, 0.2, ['aide en boulangerie', 'baker’s assistant'], ['Cherche aide en boulangerie, 5 h du matin.', 'Bakery help wanted, 5 a.m.']),
    P('cafe bar', 'job.server', 'counter', 10, 15, '1111110', 1, 0.35, ['service en salle', 'café server'], ['Recherche serveur ou serveuse. Débutants acceptés.', 'Waiter or waitress wanted. Beginners accepted.']),
    P('restaurant', 'job.kitchen_hand', 'kitchen', 17, 22, '0111110', 1.05, 0.15, ['aide de cuisine', 'kitchen hand'], ['Cherche aide de cuisine, le soir. Repas compris.', 'Kitchen hand wanted, evenings. Meal included.']),
    P('grocer', 'job.clerk', 'counter', 14, 19, '1111110', 1, 0.25, ['vente en épicerie', 'grocery clerk'], ['Recherche vendeur ou vendeuse, l’après-midi.', 'Sales assistant wanted, afternoons.']),
    P('restaurant florist', 'job.courier', 'courier', 17, 20, '1111110', 1.1, 0.2, ['livraisons', 'delivery person'], ['Livraisons dans le quartier. À pied, c’est possible.', 'Local deliveries. On foot is possible.']),
    P('school library books', 'job.tutor', 'tutor', 16, 18, '1101100', 2, 0.4, ['cours d’anglais', 'English tutor'], ['Cherche cours d’anglais pour enfant de dix ans.', 'English lessons wanted for a ten-year-old.']),
    P('office agency cityhall', 'job.office_worker', 'office', 9, 15, '1111100', 1.25, 0.55, ['assistance administrative', 'office assistant'], ['Recherche assistant ou assistante de bureau.', 'Office assistant wanted.']),
  ],
};
/** Hourly: the legal minimum, take-home. */
export const MINIMUM = { yunpo: 10300, clervanne: 960 } as const;
/** Usual work of each kind of place, for townspeople the society has not given a job. */
const CREW: Partial<Record<PlaceKind, [ConceptId, number]>> = { convenience: ['job.clerk', 2], grocer: ['job.clerk', 2], market: ['job.trader', 3], bakery: ['job.baker', 2], cafe: ['job.server', 2], restaurant: ['job.cook', 3], bar: ['job.server', 2], pharmacy: ['job.pharmacist', 1], hardware: ['job.clerk', 1], clothes: ['job.clerk', 1], florist: ['job.florist', 1], books: ['job.bookseller', 1], agency: ['job.agent', 1], hairdresser: ['job.hairdresser', 1], bank: ['job.bank_clerk', 2], school: ['job.teacher', 4], hospital: ['job.nurse', 6], cityhall: ['job.office_worker', 3], police: ['job.police_officer', 2], post: ['job.postal_worker', 2], office: ['job.office_worker', 3], factory: ['job.factory_worker', 6], port: ['job.docker', 5], workshop: ['job.mechanic', 2], station: ['job.station_staff', 2], library: ['job.librarian', 1], bath: ['job.attendant', 1], laundry: ['job.launderer', 1] };

export function setupJobs(reg: Registry, box: Box, rng: Rng): WorkService {
  const { sim } = reg, city = sim.city, round = (v: number) => Math.round(v / 10) * 10, dayOf = (t: number) => Math.floor(t / DAY);
  const crewOf = (p: Place): [ConceptId, number][] => (p.staff.length ? p.staff.map(s => [s.role, s.count]) : p.building && CREW[p.kind] ? [CREW[p.kind]!] : []);
  const card = (v: JobView): Opening => ({ place: v.place, job: { place: v.place, role: v.role, shifts: v.shifts, wage: v.wage }, needs: { lang: v.lang, note: v.card } });
  const viewOf = (o: Opening) => box.s.openings.find(v => v.place === o.place && v.role === o.job.role) ?? null;
  /** Keep every kind of work on offer somewhere, near the arrival first. */
  const post = () => {
    const from = sim.plan.brief.arrival, at = (p: Place) => { const b = p.building && sim.plan.buildings.get(p.building); return b ? Math.hypot(b.x - from.x, b.z - from.z) : 999; }; const used = new Set(box.s.openings.map(o => o.place)); if (box.s.job) used.add(box.s.job.place); if (box.s.shop) used.add(box.s.shop.place);
    for (const x of POSTS[city]) {
      if (box.s.openings.some(o => o.role === x.role) || box.s.job?.role === x.role) continue; const c = [...sim.plan.places.values()].filter(p => p.building && x.kind.includes(p.kind) && !used.has(p.id)).sort((a, b) => at(a) - at(b) || (a.id < b.id ? -1 : 1)).slice(0, 5); if (!c.length) continue;
      const p = rng.pick(c); used.add(p.id); box.s.openings.push({ id: `job${++box.s.n}`, place: p.id, role: x.role, mode: x.mode, title: { text: x.title[0], en: x.title[1] }, card: { text: x.card[0], en: x.card[1] }, wage: round(MINIMUM[city] * x.pay), lang: x.lang, shifts: [...x.days].map(d => (d === '1' ? x.hours : null)) });
    }
  };
  const svc: WorkService = {
    openings: () => box.s.openings.map(card),
    hire(who, o) {
      const p = sim.person(who); if (p.job) svc.leave(who, 'quit'); p.job = { ...o.job, since: sim.now };
      if (who === PLAYER) { const v = viewOf(o); box.s.job = v ? { ...v, wage: o.job.wage, shifts: o.job.shifts } : { id: `job${++box.s.n}`, place: o.place, role: o.job.role, mode: 'counter', title: { text: '', en: o.job.role.slice(4) }, card: o.needs.note, wage: o.job.wage, shifts: o.job.shifts, lang: o.needs.lang }; box.s.openings = box.s.openings.filter(x => x !== v); box.s.standing = 0.5; box.s.shifts = box.s.missed = box.s.warned = 0; box.s.attended = dayOf(sim.now) - (startsLater() ? 1 : 0); }
      sim.bus.emit('job.hired', { who, job: p.job });
    },
    leave(who, why) { const p = sim.person(who); if (!p.job) return; const place = p.job.place; p.job = null; if (who === PLAYER) { if (why === 'fired') { (box.s.fired ??= []).push({ place, at: sim.now }); if (box.s.fired.length > 12) box.s.fired.shift(); } box.s.job = null; box.s.shift = null; } sim.bus.emit('job.left', { who, place, why }); },
    onDuty: (place, role) => [...sim.people.values()].filter(p => p.place === place && ((p.job?.place === place && (!role || p.job.role === role)) || (box.s.shop?.place === place && box.s.shop.hands.includes(p.id)))).map(p => p.id),
  };
  /** Is today's shift still to come? Then it counts; otherwise the first one is tomorrow's. */
  const startsLater = () => { const s = box.s.job?.shifts[dateOf(sim.now).weekday]; return !!s && dateOf(sim.now).hours < s[0] + 0.25; };

  // ---------- the interview: whoever works there asks two questions ----------
  interface Talked { id: string; step: number; score: number; wage: Money; asked: boolean; /** They know why the last place let you go. */ past?: number }
  /** Sackings within the last two seasons. Word gets round, and the same house does not forget. */
  const past = (place: PlaceId): number => (box.s.fired ?? []).reduce((a, f) => a + (sim.now - f.at < 42 * DAY ? (f.place === place ? 3 : 1) : 0), 0);
  const own = (k: string, f: string, en: string, acts: Act | Act[] = { act: 'yes' }): Response => { const m = meaning(acts, { warmth: 0.2 }); m.aloud = { text: city === 'yunpo' ? k : f, en: en.replace(/\.m\.\./g, '.m.') }; return { say: [m], do: [] }; };
  const DAYS_KO = '월화수목금토일', DAYS_FR = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], DAYS_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  /** Days, hours and pay in one breath: what anybody asks before saying yes. */
  const terms = (v: JobView, wage: Money): Response => { const on = v.shifts.flatMap((s, i) => (s ? [i] : [])), s = v.shifts[on[0]]!, off = [0, 1, 2, 3, 4, 5, 6].filter(i => !on.includes(i)), h = (x: number) => (city === 'yunpo' ? `${x < 6 ? '새벽 ' : x < 12 ? '오전 ' : x < 18 ? '오후 ' : '저녁 '}${x % 12 || 12}시` : `${x} h`), hen = (x: number) => `${x % 12 || 12} ${x < 12 ? 'a.m.' : 'p.m.'}`; return own(`시급은 ${sim.lang.money(wage)}이에요. ${h(s[0])}부터 ${h(s[1])}까지고, ${off.length ? `${off.map(i => DAYS_KO[i]).join(', ')}요일은 쉬어요.` : '매일 있어요.'}`, `${sim.lang.money(wage)} de l’heure, de ${h(s[0])} à ${h(s[1])}. ${off.length ? `Repos le ${off.map(i => DAYS_FR[i]).join(', le ')}.` : 'Tous les jours.'}`, `${sumEn(city, wage)} an hour, from ${hen(s[0])} to ${hen(s[1])}. ${off.length ? `Off on ${off.map(i => DAYS_EN[i]).join(', ')}.` : 'Every day.'}`, { act: 'tell', prop: { pred: 'job.wage', money: wage } }); };
  reg.reaction('ask', 70, h => { const v = has(h), t = open(h); if (!v || h.from.id !== PLAYER || !(/wage|salary|pay/.test(h.act.prop.pred) || (h.act.prop.what?.ref === 'kind' && /wage|salary|hours/.test(h.act.prop.what.concept)) || (t && (h.act.seek === 'when' || h.act.seek === 'how_many' || /월급|시급|급여|몇 시|언제|salaire|payé|horaires|quelle heure|combien/i.test(h.line.text))))) return null; const x = terms(v, t?.wage ?? v.wage), last = t && (t.step === 1 ? q1(v) : t.step === 2 ? q2(v) : null); return last ? { say: [...x.say, meaning(last)], do: [] } : x; });
  reg.reaction('ask_price', 70, h => { const t = open(h), v = has(h); return t && v ? terms(v, t.wage) : null; });
  const out = (acts: Act | Act[], warmth = 0.2): Response => ({ say: [meaning(acts, { warmth })], do: [] });
  const has = (h: { who: { place: PlaceId | null; job: { place: PlaceId } | null } }) => box.s.openings.find(o => o.place === (h.who.job?.place ?? h.who.place));
  const open = (h: { talk: { state: Record<string, unknown> } | null }) => h.talk?.state.interview as Talked | undefined;
  const when = (v: JobView) => { const s = v.shifts.find(Boolean)!; return dayOf(sim.now) * DAY + s[0] * HOUR + (dateOf(sim.now).hours > s[0] ? DAY : 0); };
  /** The first day they are really expected. */
  const firstShift = (v: JobView): number => { for (let i = 0; i < 9; i++) { const d = dayOf(sim.now) + i, h = v.shifts[((d % 7) + 7) % 7]; if (h && d * DAY + (h[0] + 0.25) * HOUR > sim.now) return d * DAY + h[0] * HOUR; } return when(v); };
  const offer = (v: JobView, wage: Money): Response => { const f = firstShift(v), l = sim.plan.lang, d = dayWord(l, f, sim.now), hr = hourWord(l, f); return own(`좋아요. 시급은 ${sim.lang.money(wage)}이고, ${d} ${hr}부터 나오시면 돼요. 하시겠어요?`, `Bon, ça me va. ${sim.lang.money(wage)} de l’heure, et vous commencez ${d}, à ${hr}. D’accord ?`, `That’s fine by me. ${sumEn(city, wage)} an hour, starting ${dayWord('en', f, sim.now)} at ${hourWord('en', f)}. All right?`, { act: 'hire', job: v.role, wage }); };
  const q1 = (v: JobView): Act => ({ act: 'ask', prop: { pred: 'act.come', who: { ref: 'you' }, when: { at: when(v), concept: 'time.every_day' }, mode: 'can' } }), q2 = (v: JobView): Act => ({ act: 'ask', prop: { pred: 'act.work', who: { ref: 'you' }, where: { ref: 'kind', concept: `place.${sim.place(v.place).kind}` }, tense: 'past' } });
  reg.reaction('apply', 70, h => {
    const v = has(h); if (!v || h.from.id !== PLAYER) return null; if (box.s.job?.place === v.place) return out({ act: 'yes' }); const m = h.line.meaning, o = sim.service('mind').opinion(h.who.id, PLAYER), known = past(v.place); if (known >= 3) return own('죄송하지만… 전에 있던 데 얘기를 좀 들었어요. 이번엔 어렵겠어요.', 'Je préfère être franc : j’ai eu votre ancien patron au téléphone. Ce ne sera pas possible.'.replace('franc', h.who.sex === 'f' ? 'franche' : 'franc'), 'I’m sorry… I’ve heard about how things went at your last place. It won’t be possible.', { act: 'decline' });
    if (!h.talk) return out(q1(v)); h.talk.state.interview = { id: v.id, step: 1, wage: v.wage, asked: false, score: m.clarity * 0.3 + m.manner.courtesy * 0.25 + (m.manner.level === 'casual' ? -0.3 : 0.1) + o.like * 0.4 + o.trust * 0.2 + (h.from.needs.clean > 0.35 ? 0.05 : -0.15) - m.slips.length * v.lang * 0.05 } satisfies Talked; if (known) { const t = h.talk.state.interview as Talked; t.past = known; t.score -= known * 0.18; const x = own('전에 일하던 데서는 그만두셨다고 들었는데… 뭐, 한번 얘기해 봐요.', 'On m’a dit que ça s’était mal fini, votre dernier travail… Enfin, parlons-en.', 'I hear your last job ended badly… Well, let’s talk.'); return { say: [...x.say, meaning(q1(v))], do: [] }; }
    return out([{ act: 'yes' }, q1(v)]);
  });
  const answer = (h: Pick<Heard, 'who' | 'from' | 'line' | 'talk'>, yes: boolean | null): Response | null => {
    const t = open(h), v = t && box.s.openings.find(o => o.id === t.id); if (!t || !v || h.from.id !== PLAYER) return null; h.talk!.state.answered = h.line.id; const m = h.line.meaning; t.score += m.manner.courtesy * 0.1 + (m.clarity - 0.5) * 0.2 - (m.manner.level === 'casual' ? 0.15 : 0);
    if (yes === null) return out([{ act: 'repair', want: 'repeat' }, t.step === 1 ? q1(v) : q2(v)]);
    if (t.step === 1) { if (!yes) { delete h.talk!.state.interview; return out([{ act: 'apologize' }, { act: 'decline' }]); } t.step = 2; return out(q2(v)); }
    if (t.step === 2) {
      const known = box.s.experience[v.mode] ?? 0; box.s.claimed = yes && !known ? v.mode : null; t.score += yes ? 0.2 : 0.02; const need = v.lang - 0.1;
      if (t.score + (sim.person(PLAYER).speaks[sim.plan.lang] ?? 0) * 0.3 < need) { delete h.talk!.state.interview; return out([{ act: 'apologize' }, { act: 'decline' }]); }
      t.step = 3; return offer(v, t.wage);
    }
    delete h.talk!.state.interview; if (!yes) return out({ act: 'accept' }); svc.hire(PLAYER, { ...card(v), job: { place: v.place, role: v.role, shifts: v.shifts, wage: t.wage } }); const first = firstShift(v), l = sim.plan.lang, d = dayWord(l, first, sim.now), hr = hourWord(l, first); return own(`좋아요, 같이 일해 봐요. ${d} ${hr}까지 오세요.`, `Parfait, je vous prends. On se voit ${d} à ${hr}.`, `Good, you’ve got the job. Come ${dayWord('en', first, sim.now)} at ${hourWord('en', first)}.`, [{ act: 'thank' }, { act: 'request', prop: { pred: 'act.come', who: { ref: 'you' }, when: { at: first } } }]);
  };
  reg.reaction('yes', 70, h => answer(h, true)); reg.reaction('accept', 70, h => answer(h, true)); reg.reaction('no', 70, h => answer(h, false)); reg.reaction('decline', 70, h => answer(h, false)); reg.reaction('dont_know', 70, h => answer(h, null));
  reg.reaction('tell', 70, h => (open(h) ? answer(h, !h.act.prop.not) : null)); reg.reaction('promise', 70, h => (open(h) ? answer(h, true) : null));
  reg.reaction('haggle', 70, h => { const t = open(h); if (!t || t.step !== 3) return null; const v = box.s.openings.find(o => o.id === t.id)!; if (t.asked || t.score < v.lang + 0.15) return own(`죄송해요, 처음에는 ${sim.lang.money(t.wage)}밖에 못 드려요. 괜찮으세요?`, `Je ne peux pas faire plus de ${sim.lang.money(t.wage)} pour commencer. Ça vous va ?`, `I can’t go above ${sumEn(city, t.wage)} to start with. Is that all right?`, [{ act: 'apologize' }, { act: 'hire', job: v.role, wage: t.wage }]); t.asked = true; const top = round(v.wage * 1.08); t.wage = h.act.offer ? clamp(h.act.offer, t.wage, top) : top; return own(`그럼 시급 ${sim.lang.money(t.wage)}으로 해요. 됐죠?`, `Allez, ${sim.lang.money(t.wage)} de l’heure. On est d’accord ?`, `All right, ${sumEn(city, t.wage)} an hour. Agreed?`, { act: 'hire', job: v.role, wage: t.wage }); });
  reg.reaction('resign', 70, h => (h.from.job && h.from.job.place === h.who.job?.place ? (svc.leave(h.from.id, 'quit'), out([{ act: 'accept' }, { act: 'thank' }])) : null));

  // ---------- the boss ----------
  const note = (k: Parameters<typeof say>[1], tone: 'good' | 'bad' | 'plain') => sim.bus.emit('notice', { text: say(city, k), tone });
  const boss = (): PersonId | null => [...sim.people.values()].find(p => p.job && p.id !== PLAYER && p.job.place === box.s.job?.place)?.id ?? null;
  reg.system({ id: 'work.jobs', order: 700,
    init() {
      const free = [...sim.people.values()].filter(p => p.id !== PLAYER && !p.job && age(p) >= 19 && age(p) < 67); if (free.length && ![...sim.people.values()].some(p => p.job)) {
        // Nobody has work yet: fill the shops around the station first.
        const a = sim.plan.brief.arrival, places = [...sim.plan.places.values()].filter(p => p.building && crewOf(p).length).sort((p, q) => d(p, a) - d(q, a) || (p.id < q.id ? -1 : 1));
        for (let round = 0; round < 6 && free.length; round++) for (const p of places) { const c = crewOf(p)[round]; const role = c?.[0] ?? (round < (crewOf(p)[0]?.[1] ?? 0) ? crewOf(p)[0][0] : null); if (!role || !free.length) continue; const w = free.pop()!; w.job = { place: p.id, role, wage: round10(MINIMUM[city] * (1 + 0.5 * rng.next())), since: sim.now - 30 * DAY, shifts: Array.from({ length: 7 }, (_, i) => { const h = p.hours?.[i]; return p.hours ? (h && (i + round) % 6 !== 5 ? [h[0], Math.min(h[1], h[0] + 9)] as [number, number] : null) : i < 5 ? [9, 18] as [number, number] : null; }) }; }
      }
      box.s.openings = []; post();
    },
    minute(now) {
      if (sim.isStub('mind') && now % (10 * MINUTE) === 0) { const h = dateOf(now); for (const p of sim.people.values()) { const s = p.job?.shifts[h.weekday]; if (p.id !== PLAYER && s && h.hours >= s[0] - 0.2 && h.hours < s[1] && p.place !== p.job!.place && !sim.service('move').isMoving(p.id)) sim.act(p.id, { do: 'go', to: p.job!.place }); } }
      const v = box.s.job, s = v?.shifts[dateOf(now).weekday]; if (!v || !s || box.s.shift || box.s.attended >= dayOf(now) || dateOf(now).hours < s[0] + 1) return;
      box.s.attended = dayOf(now); box.s.missed++; box.s.standing = clamp(box.s.standing - 0.2); const b = boss(); if (b) sim.service('mind').sway(b, PLAYER, { trust: -0.15, respect: -0.1 }, 'event.missed_work');
      if (box.s.missed >= 3 || box.s.standing < 0.12) { note('fired', 'bad'); svc.leave(PLAYER, 'fired'); } else note('missed', 'bad');
    },
    day(now) { if (dayOf(now) % 7 === 0) { box.s.missed = Math.max(0, box.s.missed - 1); if (box.s.openings.length > 3 && rng.chance(0.5)) box.s.openings.splice(rng.int(0, box.s.openings.length - 1), 1); } post(); },
  });
  const age = (p: { born: number }) => (sim.now - p.born) / (84 * DAY), round10 = round, d = (p: Place, a: { x: number; z: number }) => { const b = sim.plan.buildings.get(p.building!)!; return Math.hypot(b.x - a.x, b.z - a.z); };
  void isOpen; void sumEn; return svc;
}
