import { at, dateOf, DAY, HOUR, MINUTE, PLAYER, Sim, type CityId, type ItemType, type Module, type PlaceId } from '../../src/core';
import body from '../../src/life/body/index';

/** A habit of living, played by a small robot. It eats what it owns, sleeps where it is told and works its hours. */
export interface Habit { meals: number[]; food: string[]; bed: number; /** Hours of work from Monday; none is a day off. */ work?: [number, number]; days?: number[]; job?: `job.${string}`; outdoors?: [number, number]; talks: number; wash: boolean; coat: boolean; heats?: boolean; drinks?: number; medicine?: boolean; snooze?: number }
export interface Log { sim: Sim; days: { fed: number; rested: number; health: number; mood: number; warmth: number; ill: boolean }[]; ills: string[]; faints: number[]; ate: number; notices: string[] }
export const HOME: PlaceId = 'pl:1', SHOP: PlaceId = 'pl:2';
export function start(city: CityId, seed: string, extra: Module[] = []): Log {
  const sim = new Sim(city, seed, [body, ...extra]), log: Log = { sim, days: [], ills: [], faints: [], ate: 0, notices: [] };
  sim.bus.on('body.ill', e => { if (e.who === PLAYER) log.ills.push(e.what); }); sim.bus.on('body.fainted', () => log.faints.push(sim.now)); sim.bus.on('notice', n => log.notices.push(n.text.en)); return log;
}
export const put = (sim: Sim, place: PlaceId | null) => { const p = sim.player; p.place = place; if (place) { const b = sim.plan.buildings.get(sim.place(place).building!)!; Object.assign(p.pose, { x: b.x, z: b.z, y: 0 }); } else Object.assign(p.pose, { x: 0, z: 0, y: 0 }); };
export function live(log: Log, days: number, h: Habit): Log {
  const { sim } = log, p = sim.player, end = sim.now + days * DAY, done = new Set<string>(); let sum = { fed: 0, rested: 0, health: 0, mood: 0, warmth: 0, ill: false, n: 0 }, day = dateOf(sim.now).day;
  if (h.coat) sim.make([...sim.itemTypes.values()].find(t => t.concept === 'item.coat')!.id, 1, PLAYER, { in: 'person', id: PLAYER });
  while (sim.now < end) {
    sim.run(10 * MINUTE); const d = dateOf(sim.now), n = p.needs, asleep = sim.service('health').sleeping();
    sum.fed += n.fed; sum.rested += n.rested; sum.health += n.health; sum.mood += n.mood; sum.warmth += n.warmth; sum.n++; sum.ill ||= (sim.service('body').ill(PLAYER) ?? 'body.hangover') !== 'body.hangover';
    if (d.day !== day) { day = d.day; const k = sum.n; log.days.push({ fed: sum.fed / k, rested: sum.rested / k, health: sum.health / k, mood: sum.mood / k, warmth: sum.warmth / k, ill: sum.ill }); sum = { fed: 0, rested: 0, health: 0, mood: 0, warmth: 0, ill: false, n: 0 }; }
    if (asleep) continue; const once = (k: string, at: number, f: () => void) => { const key = `${d.day}/${k}`; if (d.hours >= at && d.hours < at + 3 && !done.has(key)) { done.add(key); f(); } };
    const works = !!h.work && (h.days ?? [0, 1, 2, 3, 4]).includes(d.weekday) && d.hours >= h.work[0] && d.hours < h.work[1] && !(h.medicine && n.health < 0.3), out = !works && !!h.outdoors && d.hours >= h.outdoors[0] && d.hours < h.outdoors[1];
    put(sim, works ? SHOP : out ? null : HOME); if (h.job && !p.job) p.job = { place: SHOP, role: h.job, shifts: [], wage: 10000, since: sim.now }; const act = works ? 'work' : out ? 'walk' : 'sit'; if (p.doing.act !== act && !['eat', 'drink'].includes(p.doing.act)) p.doing = { act, since: sim.now };
    h.meals.forEach((m, i) => once(`meal${i}`, m, () => { const c = h.food[(d.day + i) % h.food.length], t = [...sim.itemTypes.values()].find((t: ItemType) => t.concept === c); if (!t) throw new Error(`no ${c}`); const item = sim.make(t.id, 1, PLAYER, { in: 'person', id: PLAYER }); if (sim.act(PLAYER, { do: 'consume', item: item.id }).ok) log.ate++; else sim.use(item.id, PLAYER); }));
    if (h.wash && !works) once('wash', 19, () => { n.clean = 1; }); once('talk', 18.5, () => { n.company = Math.min(1, n.company + h.talks); });
    if (h.drinks) once('drink', 21, () => { const t = [...sim.itemTypes.values()].find(t => /drink\.(soju|red_wine|wine)/.test(t.concept))!; const i = sim.make(t.id, h.drinks!, PLAYER, { in: 'person', id: PLAYER }); sim.act(PLAYER, { do: 'consume', item: i.id, qty: h.drinks }); });
    if (h.medicine && sim.service('body').ill(PLAYER) === 'body.cold') once('pill', 9, () => { const i = sim.make([...sim.itemTypes.values()].find(t => t.concept === 'item.cold_medicine')!.id, 1, PLAYER, { in: 'person', id: PLAYER }); sim.act(PLAYER, { do: 'consume', item: i.id }); });
    if (h.bed >= 0 && !works && ((d.hours >= h.bed && h.bed > 12) || (h.bed <= 12 && d.hours >= h.bed && d.hours < h.bed + 1) || (h.bed > 12 && d.hours < (h.snooze ? 0.5 : 4)))) sim.act(PLAYER, { do: 'use', place: HOME, furniture: 'f1', use: 'sleep', ...(h.snooze ? { until: Math.floor(sim.now + h.snooze * HOUR) } : {}) });
  }
  return log;
}
export const mean = (log: Log, k: 'fed' | 'rested' | 'health' | 'mood' | 'warmth', from = 0) => { const l = log.days.slice(from); return l.reduce((a, d) => a + d[k], 0) / l.length; };
export const low = (log: Log, k: 'health' | 'mood', from = 0) => Math.min(...log.days.slice(from).map(d => d[k]));
export const KO = ['food.kimchi_stew', 'food.gimbap', 'food.bibimbap', 'food.soybean_stew', 'food.knife_noodles', 'food.porridge', 'food.grilled_mackerel'], FR = ['food.dish_of_the_day', 'food.sandwich', 'food.leek_soup', 'food.omelette', 'food.tomato_pasta', 'food.roast_chicken', 'food.quiche'];
export const arrival = at(1, 3, 1, 8 + 1 / 3);
