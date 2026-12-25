import { DAY, dateOf, HOUR, holidayOn, isOpen, MINUTE, nextAt, PLAYER, type GameTime, type LocalText, type Money, type PersonId, type PlaceId, type Sim } from '../../core';
import { dayWord } from '../../life/family/phrases';

/** What the clock on the screen says about the hours ahead. Pure reading of the simulation; nothing here is saved. */
export interface Due {
  id: string; kind: 'meet' | 'work' | 'rent' | 'bed'; at: GameTime; until: GameTime; title: LocalText; /** Who is waiting. */ who?: PersonId; place?: PlaceId; sum?: Money;
  /** When to set off on foot from here to be there in time. */ leave: GameTime;
}
export type Pressing = 'later' | 'soon' | 'go' | 'late' | 'here';

const EARLY = 5 * MINUTE;
/** Everything with an hour to it in the next day and a half, soonest first: people you have promised to meet, your shift, the rent, and a bed if you have none. */
export function ahead(sim: Sim, span = 36 * HOUR): Due[] {
  const me = sim.player, now = sim.now, ko = sim.plan.lang === 'ko', out: Due[] = [], L = (k: string, f: string, en: string): LocalText => ({ text: ko ? k : f, en }), move = sim.service('move'), leave = (at: GameTime, place?: PlaceId) => (!place || me.place === place ? at : at - move.travel(me.pose, place, 'foot') - EARLY);
  for (const p of sim.service('home').plans(PLAYER)) { if (!p.agreed && p.host !== PLAYER) continue; const other = [p.host, ...p.guests].find(x => x !== PLAYER); out.push({ id: p.id, kind: 'meet', at: p.from, until: p.until, title: p.title, who: other, place: p.place, leave: leave(p.from, p.place) }); }
  const job = me.job; if (job && !sim.service('shift').now()) for (let d = -1; d < 2; d++) { const day = Math.floor(now / DAY) + d, h = job.shifts[dateOf(day * DAY).weekday]; if (!h) continue; const at = day * DAY + h[0] * HOUR, until = day * DAY + h[1] * HOUR; if (until <= now || (now > at + 2 * HOUR)) continue; out.push({ id: `work:${day}`, kind: 'work', at, until, title: L('출근', 'Au travail', 'Work'), place: job.place, leave: leave(at, job.place) }); break; }
  const lease = sim.service('homes').lease(); if (lease && (lease.owed > 0 || lease.due - now < span)) out.push({ id: 'rent', kind: 'rent', at: lease.owed > 0 ? now : lease.due, until: lease.due + DAY, title: lease.owed > 0 ? L('밀린 월세', 'Loyer en retard', 'Rent you owe') : L('월세 내는 날', 'Jour du loyer', 'Rent day'), sum: lease.owed || lease.rent, leave: lease.due });
  const roof = sim.households.get(me.household ?? 'h:none')?.home, h = dateOf(now).hours; if (!roof && (h >= 15 || h < 4)) { const at = h < 4 ? now : nextAt(now, 23); out.push({ id: 'bed', kind: 'bed', at, until: at + 6 * HOUR, title: L('오늘 밤 잘 곳이 없어요', 'Nulle part où dormir ce soir', 'Nowhere to sleep tonight'), leave: at }); }
  return out.filter(x => x.until > now && x.at - now < span).sort((a, b) => a.leave - b.leave || a.at - b.at);
}
export function pressing(sim: Sim, d: Due): Pressing { const now = sim.now; if (!d.place) return 'later'; if (sim.player.place === d.place) return 'here'; return now > d.at ? 'late' : now >= d.leave ? 'go' : d.leave - now < 90 * MINUTE ? 'soon' : 'later'; }
const BARE = new Set(['home', 'station', 'metro', 'park', 'square', 'garden', 'wild', 'playground', 'street', 'cityhall', 'school', 'hospital']);
/** Names of shops go in quotation marks, since one may well be called "Two in the Afternoon". */
const called = (sim: Sim, id: PlaceId): LocalText => { const p = sim.place(id), n = p.name; return BARE.has(p.kind) ? n : { text: sim.plan.lang === 'ko' ? `‘${n.text}’` : `« ${n.text} »`, en: `“${n.en}”` }; };
const clockEn = (t: GameTime): string => { const { hour: h, minute: m } = dateOf(t); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
/** One short line under the title: when and where, or what to do about it now. */
export function note(sim: Sim, d: Due): LocalText {
  const l = sim.plan.lang, ko = l === 'ko', p = pressing(sim, d), off = Math.floor(d.leave / (5 * MINUTE)) * 5 * MINUTE, at = d.place ? called(sim, d.place) : null, today = Math.floor(d.at / DAY) === Math.floor(sim.now / DAY), day = (x: typeof l | 'en') => (today ? '' : `${dayWord(x, d.at, sim.now)} `), hour = sim.lang.clock(d.at), en = clockEn(d.at);
  if (d.kind === 'rent') return d.at <= sim.now ? { text: sim.lang.money(d.sum!), en: sim.lang.money(d.sum!) } : { text: `${dayWord(l, d.at, sim.now)}, ${sim.lang.money(d.sum!)}`, en: `${dayWord('en', d.at, sim.now)}, ${sim.lang.money(d.sum!)}` };
  if (d.kind === 'bed') { const open = [...sim.plan.places.values()].some(x => x.kind === 'agency' && isOpen(x.hours, sim.now)); return open ? { text: ko ? '부동산은 아직 열려 있어요' : 'L’agence est encore ouverte', en: 'The housing agency is still open' } : { text: ko ? '부동산은 내일 열어요' : 'L’agence rouvre demain', en: 'The housing agency opens again tomorrow' }; }
  const where = at ? `, ${at.text}` : '', whereEn = at ? `, ${at.en}` : '';
  if (p === 'late') return d.kind === 'work' ? { text: ko ? `${hour}부터예요${where}` : `Depuis ${hour}${where}`, en: `You were due at ${en}${whereEn}` } : { text: ko ? `기다리고 있어요${where}` : `On vous attend${where}`, en: `Somebody is waiting${whereEn}` };
  if (p === 'go') return { text: ko ? `지금 나서야 해요${where}` : `Il faut partir${where}`, en: `Time to set off${whereEn}` };
  if (p === 'soon') return { text: ko ? `${sim.lang.clock(off)}에 나서면 돼요${where}` : `Partez vers ${sim.lang.clock(off)}${where}`, en: `Leave at ${clockEn(off)}${whereEn}` };
  return { text: `${day(l)}${hour}${where}`, en: `${day('en')}${en}${whereEn}` };
}
// NATIVE: dates, reminders and warnings beside the clock, ko and fr.
const SEASONS: [string, string, string][] = [['한겨울', 'au cœur de l’hiver', 'midwinter'], ['늦겨울', 'fin de l’hiver', 'late winter'], ['이른 봄', 'début du printemps', 'early spring'], ['봄', 'printemps', 'spring'], ['늦봄', 'fin du printemps', 'late spring'], ['초여름', 'début de l’été', 'early summer'], ['한여름', 'plein été', 'midsummer'], ['늦여름', 'fin de l’été', 'late summer'], ['초가을', 'début de l’automne', 'early autumn'], ['가을', 'automne', 'autumn'], ['늦가을', 'fin de l’automne', 'late autumn'], ['초겨울', 'début de l’hiver', 'early winter']];
const DAYS: [string, string, string][] = [['월요일', 'lundi', 'Monday'], ['화요일', 'mardi', 'Tuesday'], ['수요일', 'mercredi', 'Wednesday'], ['목요일', 'jeudi', 'Thursday'], ['금요일', 'vendredi', 'Friday'], ['토요일', 'samedi', 'Saturday'], ['일요일', 'dimanche', 'Sunday']];
/** Weekday and time of year, which run on without gaps, in place of a printed date that would leap four days a night. A holiday is called by its name. */
export function today(sim: Sim): LocalText { const d = dateOf(sim.now), i = sim.plan.lang === 'ko' ? 0 : 1, h = holidayOn(sim.now, sim.city), w = DAYS[d.weekday], s = SEASONS[d.month - 1]; return { text: `${w[i]}, ${(h && (i ? h.fr : h.ko)) || s[i]}`, en: `${w[2]}, ${h?.en ?? s[2]}` }; }
