import { clamp, dateOf, DAY, defineModule, HOUR, meaning, MINUTE, PLAYER, type Action, type CityPlan, type ConceptId, type GameTime, type Json, type LocalText, type Money, type PersonId, type Place, type PlaceId, type Response } from '../../core';
import { TOWNS, townOf, type Town } from './briefs';
import { FEEDS, festivalsOn, marketDay, nextFestivals, type Festival } from './calendar';
import { furnishPlan, type Furnished, type Span, type Trade, type Week } from './furnish';
import { conceptsOf, GOODS, RECIPES, type Recipe } from './goods';
import { QUARTERS, RESIDENTS, SPOTS, STORIES, type QuarterLife, type Resident, type Story } from './lore';

/** Everything the town knows about itself. Ask with sim.service('lore'). */
export interface LoreService {
  id: Town; name: LocalText;
  /** Rents, households, work and sayings of a quarter. */ quarter(id: string): QuarterLife;
  /** Named people for the society to adopt. */ residents: Resident[];
  /** Name of any street, lanes included. */ street(id: string): LocalText; address(place: PlaceId): LocalText;
  /** Restaurants have sorts, such as 'restaurant.gukbap'; elsewhere the sort is the kind. */ trade(place: PlaceId): Trade | null;
  /** True hours of the week, lunch break included. null: always open. */ week(place: PlaceId): Week | null; hoursText(place: PlaceId): LocalText;
  /** One of these at this shop now, holidays and the last half hour of the market included. */ price(type: string, place: PlaceId): Money;
  menu(place: PlaceId): { type: string; name: LocalText; price: Money }[];
  /** Homes: what the owner asks a month, and as a deposit. */ rent(home: PlaceId): { month: Money; deposit: Money };
  recipes: Recipe[]; /** Recipes this person has everything for, with what they carry and what is in the room. */ cookable(who: PersonId): Recipe[];
  today(): { festivals: Festival[]; market: boolean }; next(limit?: number): { festival: Festival; at: GameTime }[];
  stories: Story[]; /** Stories the player has found out, by id. */ found(): string[]; /** Places the player has been in or been told about. */ known(): PlaceId[];
  /** The next story this person would tell the player, or null. */ tale(who: PersonId): Story | null;
}
declare module '../../core/contracts/services' { interface ServiceMap { lore: LoreService } }
declare module '../../core/contracts/events' { interface EventMap { 'town.read': { place: PlaceId; text: LocalText }; 'town.found': { story: string; text: LocalText }; 'festival.began': { id: string; at: string | null }; 'festival.ended': { id: string } } }

const OFFICES = ['school', 'cityhall', 'post', 'bank', 'library', 'agency', 'office'], t = (text: string, en: string): LocalText => ({ text, en });
export default defineModule({ id: 'gazetteer', setup(reg) {
  const { sim } = reg, town = townOf(sim.city, sim.seed), brief = TOWNS[town].brief, ko = brief.lang === 'ko', goods = GOODS[brief.lang], recipes = RECIPES[brief.lang], stories = STORIES[town], life = new Map(QUARTERS[town].map(q => [q.id, q]));
  let made!: Furnished, plan!: CityPlan; const base = new Map<PlaceId, { hours: ([number, number] | null)[] | undefined; sells: string[] }>();
  reg.items(goods.map(({ where: _w, ...g }) => g)); reg.concepts(conceptsOf(goods));

  reg.service('gazetteer', { brief: c => TOWNS[townOf(c, sim.seed)].brief, furnish(p, rng) { plan = p; made = furnishPlan(p, town, rng); for (const x of p.places.values()) if (made.trades.has(x.id) || !x.building) base.set(x.id, { hours: x.hours?.map(h => h && [h[0], h[1]]), sells: x.sells }); } });

  // ---------- What is open and on sale today ----------
  const shut = (p: Place, f: Festival) => (f.shut === 'most' ? !FEEDS.includes(p.kind) : f.shut === 'offices' ? OFFICES.includes(p.kind) : false);
  let slot = -1, today: Festival[] = [], running = new Set<string>();
  const stalls = (f: Festival) => (f.at && SPOTS[town].some(s => s.id === f.at) ? `pl:${f.at}` : null);
  /** Shops keep two halves of a day; Place.hours shows the half that counts now, so isOpen() is right at any moment. */
  const sync = (now: GameTime) => {
    const k = Math.floor(now / 1800); if (k === slot) return; const day = Math.floor(now / DAY), turned = Math.floor(slot / 48) !== day; slot = k; const { weekday, hours } = dateOf(now);
    if (turned) today = festivalsOn(town, now);
    for (const [id, tr] of made.trades) {
      const p = plan.places.get(id)!, b = base.get(id)!; if (turned) { if (b.hours) p.hours = b.hours.map(h => h && [h[0], h[1]]); p.sells = b.sells; for (const f of today) { if (p.hours && shut(p, f)) p.hours[weekday] = null; const more = f.sells.filter(s => { const g = sim.itemTypes.get(s); return g && !b.sells.includes(s) && (p.kind === 'market' || (p.kind === 'florist' && s.match(/muguet|chrys|carnation/)) || (p.kind === 'bakery' && s === 'galette')); }); if (more.length) p.sells = [...p.sells, ...more]; } }
      const w = tr.week?.[weekday]; if (p.hours?.[weekday] && w && w.length > 1) { const s = w.find(s => s[1] > hours + 1e-6) ?? w[w.length - 1]; p.hours[weekday] = [s[0], s[1]]; }
    }
    if (turned) for (const s of SPOTS[town]) { const p = plan.places.get(`pl:${s.id}`)!; p.sells = today.filter(f => f.at === s.id).flatMap(f => f.sells); }
    const on = new Set(today.filter(f => hours >= f.hours[0] && hours < f.hours[1]).map(f => f.id)); for (const f of festivalsOn(town, now - DAY)) if (f.hours[1] > 24 && hours < f.hours[1] - 24) on.add(f.id);
    for (const id of on) if (!running.has(id)) sim.bus.emit('festival.began', { id, at: today.find(f => f.id === id)?.at ?? null }); for (const id of running) if (!on.has(id)) sim.bus.emit('festival.ended', { id }); running = on;
  };

  // ---------- Prices ----------
  const price = (type: string, id: PlaceId): Money => {
    const g = sim.itemTypes.get(type); if (!g) return 0; const p = plan.places.get(id), k = made.markup.get(id) ?? 1, serve = p && ['restaurant', 'bar'].includes(p.kind) && g.unit === 'bottle' ? 2.4 : 1, { hours, month } = dateOf(sim.now), h = p?.hours?.[dateOf(sim.now).weekday];
    const late = p?.kind === 'market' && h && hours > h[1] - 1 && g.tags.includes('ingredient') ? 0.7 : 1, dear = month === 9 && ko && g.tags.includes('gift') ? 1.15 : 1, step = ko ? 100 : g.price < 100 ? 5 : 10;
    return Math.max(step, Math.round((g.price * k * serve * late * dear) / step) * step);
  };
  const clock = (h: number) => { const x = h % 24, m = Math.round((x % 1) * 60), H = Math.floor(x); return ko ? `${H}시${m ? ` ${m}분` : ''}` : `${H} h${m ? ` ${String(m).padStart(2, '0')}` : ''}`; }, clockEn = (h: number) => `${Math.floor(h % 24)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  const DAYS = ko ? '월화수목금토일'.split('').map(d => `${d}요일`) : ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], DAYS_EN = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
  const hoursText = (id: PlaceId): LocalText => {
    const tr = made.trades.get(id); if (!tr) return t('', ''); if (!tr.week) return ko ? t('24시간 영업', 'open 24 hours') : t('ouvert jour et nuit', 'open day and night');
    const { weekday } = dateOf(sim.now), d = plan.places.get(id)!.hours?.[weekday] ? tr.week[weekday] : [], off = tr.week.flatMap((x, i) => (x.length ? [] : [i])), show = (f: (h: number) => string) => d.map((s: Span) => `${f(s[0])}–${f(s[1])}`).join(', ');
    return d.length ? t(`${show(clock)}${off.length ? (ko ? ` · ${off.map(i => DAYS[i]).join(', ')} 휴무` : ` · fermé le ${off.map(i => DAYS[i]).join(', le ')}`) : ''}`, `${show(clockEn)}${off.length ? `, closed ${off.map(i => DAYS_EN[i]).join(' and ')}` : ''}`) : ko ? t('오늘은 쉽니다', 'closed today') : t('fermé aujourd’hui', 'closed today');
  };
  const street = (id: string) => made.streets.get(id) ?? t(id, id);

  // ---------- The kitchen ----------
  let pans: { who: PersonId; recipe: string; done: GameTime }[] = [], found: string[] = [], told: string[] = [];
  const larder = (who: PersonId) => { const p = sim.person(who), home = sim.households.get(p.household!)?.home; return [...sim.items.values()].filter(i => (i.at.in === 'person' && i.at.id === who) || (i.at.in === 'place' && i.at.id === p.place && (i.owner === who || home === p.place))); };
  const has = (r: Recipe, l: ReturnType<typeof larder>) => { const n = (ty: string) => l.reduce((s, i) => s + (i.type === ty ? i.qty : 0), 0); return [...Object.entries(r.needs).filter(([k, q]) => n(k) < q).map(x => x[0]), ...(r.has ?? []).filter(k => n(k) < 1)]; };
  reg.action('cook', (p, a, next) => {
    const r = recipes.find(x => x.id === a.recipe); if (!r) return next(); if (pans.some(x => x.who === p.id)) return { ok: false, why: 'busy' };
    const l = larder(p.id), miss = has(r, l); if (miss.length) { const n = sim.itemTypes.get(miss[0])!.name; return { ok: false, why: 'no_ingredients', note: ko ? t(`재료가 부족해요: ${n.text}`, `Not enough: ${n.en}`) : t(`Il manque : ${n.text}`, `Missing: ${n.en}`) }; }
    for (const [ty, q] of Object.entries(r.needs)) { let left = q; for (const i of l) if (i.type === ty && left > 0) { const u = Math.min(left, i.qty); sim.use(i.id, p.id, u); left -= u; } }
    const done = sim.now + r.minutes * MINUTE; pans.push({ who: p.id, recipe: r.id, done }); p.doing = { act: 'cook', since: sim.now, until: done, furniture: a.at }; if (p.id === PLAYER) sim.skipTo(done); return { ok: true, note: r.steps[0] };
  });

  // ---------- Signs, tales, things to find ----------
  const signs = SPOTS[town].filter(s => s.sign), post = (id: string) => { const a = plan.places.get(`pl:${id}`)!.area; return { x: a.x0 + 0.6, z: a.z1 - 0.4 }; };
  reg.offers(p => p.place && plan.places.get(p.place)?.building ? [] : signs.flatMap(s => { const q = post(s.id); if (Math.hypot(q.x - p.pose.x, q.z - p.pose.z) > 3) return []; const id: PlaceId = `pl:${s.id}`; return [{ id: `read.${s.id}`, label: ko ? t('표지판 읽기', 'Read the sign') : t('Lire la plaque', 'Read the plaque'), action: { do: 'use', place: id, furniture: 'sign', use: 'read' } as Action, at: { ...q, y: plan.heightAt(q.x, q.z) + 1.2 }, rank: 3 }]; }));
  reg.action('use', (_p, a, next) => { const s = a.furniture === 'sign' && signs.find(s => `pl:${s.id}` === a.place); if (!s) return next(); if (_p.id === PLAYER) { for (const w of sim.lang.tokens(s.sign!.text)) if (w.lemma) sim.service('words').met(w.lemma, 'read'); sim.bus.emit('town.read', { place: a.place, text: s.sign! }); } return { ok: true, note: s.sign! }; });
  const tale = (who: PersonId): Story | null => { const p = sim.people.get(who); if (!p) return null; const like = sim.service('mind').opinion(who, PLAYER), warm = clamp((like.like + like.trust) / 2 + like.known * 0.3); return stories.find(s => !told.includes(`${who}/${s.id}`) && warm >= s.trust && s.tellers.some(x => x === p.job?.role || who === `p:${x}` || (x === 'job.pensioner' && sim.now - p.born > 65 * 84 * DAY))) ?? null; };
  const TOPIC = /story|legend|history|secret|rumou?r|tale/; // News of people is for the people to tell.
  const answer = (who: PersonId, about: (string | undefined)[]): Response | null => { if (!about.some(x => x && TOPIC.test(x))) return null; const s = tale(who); if (!s) return null; told.push(`${who}/${s.id}`); const close = ko && sim.service('mind').opinion(who, PLAYER).speech === 'casual', open = ko ? t(close ? '우리 동네에 이런 얘기가 있어.' : '이 동네에 이런 얘기가 있어요.', 'There is a story about this place.') : t('On raconte une histoire, par ici.', 'There is a story they tell here.');
    return { say: [], do: [open, t(s.told.map(l => (close && l.close) || l.text).join(' '), s.told.map(l => l.en).join(' '))].map((l): Action => ({ do: 'say', text: l.text, to: [PLAYER], meaning: meaning([{ act: 'tell', prop: { pred: 'topic.story', what: { ref: 'unknown', text: l.en } } }]) })) }; };
  const topics = (p: { pred: ConceptId; what?: unknown }) => [p.pred, (p.what as { concept?: string } | undefined)?.concept];
  reg.reaction('ask', 5, h => (h.from.id === PLAYER ? answer(h.who.id, topics(h.act.prop)) : null)); reg.reaction('request', 5, h => (h.from.id === PLAYER ? answer(h.who.id, topics(h.act.prop)) : null));
  const seek = () => {
    const p = sim.player, d = dateOf(sim.now); if (p.place && plan.places.get(p.place)?.building) return;
    for (const s of stories) { const f = s.find; if (!f || found.includes(s.id)) continue; const a = plan.places.get(`pl:${f.spot}`)!.area, x = clamp(p.pose.x, a.x0, a.x1), z = clamp(p.pose.z, a.z0, a.z1); if (Math.hypot(p.pose.x - x, p.pose.z - z) > 5) continue; const on = (d.hours >= f.from && d.hours < f.to) || d.hours + 24 < f.to; if (!on || (f.season && f.season !== d.season)) continue; found.push(s.id); sim.service('body').change(PLAYER, f.gives, 'event.discovery'); sim.bus.emit('notice', { text: f.see, tone: 'good' }); sim.bus.emit('town.found', { story: s.id, text: f.see }); }
  };
  let cheer = ''; const known = new Set<PlaceId>(), know = (id: PlaceId | null | undefined) => { const p = id && plan.places.get(id); if (p && p.building && p.kind !== 'home' && p.kind !== 'stairwell') known.add(p.id); };
  reg.on('place.entered', e => { if (e.who === PLAYER) know(e.place); });
  // A place somebody names to you goes on your map.
  reg.on('talk.said', ({ line }) => { if (line.by === PLAYER || !line.to.includes(PLAYER)) return; for (const m of JSON.stringify(line.meaning.acts).matchAll(/"ref":"place","id":"(pl:[^"]+)"/g)) know(m[1] as PlaceId); });
  /** A dish is on the table as soon as it is done. */
  const ready = (now: number) => { if (pans.length) { for (const x of pans) if (x.done <= now) { const r = recipes.find(r => r.id === x.recipe)!, p = sim.person(x.who); sim.make(r.makes, r.portions, x.who, { in: 'person', id: x.who }); if (p.doing.act === 'cook') p.doing = { act: 'stand', since: now }; if (x.who === PLAYER) sim.bus.emit('notice', { text: ko ? t(`${r.name.text}, 다 됐어요.`, `${r.name.en}: ready.`) : t(`${r.name.text} : c’est prêt.`, `${r.name.en}: ready.`), tone: 'good' }); } pans = pans.filter(x => x.done > now); } };
  reg.system({ id: 'gazetteer', order: 90,
    init() { slot = -1; running = new Set(); sync(sim.now); },
    step(s) { sync(s.now); ready(s.now); if (s.tick % 20 === 0) seek(); }, minute(now) { ready(now); },
    hour(now) {
      sync(now); const h = dateOf(now).hour; if (h === 8) for (const f of today) sim.bus.emit('notice', { text: ko ? t(`오늘은 ${f.name.text}입니다.`, `Today is ${f.name.en}.`) : t(`Aujourd’hui : ${f.name.text}.`, `Today: ${f.name.en}.`), tone: 'good' });
      for (const f of today) if (running.has(f.id)) { const key = `${Math.floor(now / DAY)}/${f.id}`, a = stalls(f), p = sim.player, ar = a && plan.places.get(a as PlaceId)?.area; if (cheer !== key && (!ar || Math.hypot(p.pose.x - (ar.x0 + ar.x1) / 2, p.pose.z - (ar.z0 + ar.z1) / 2) < 45)) { cheer = key; sim.service('body').change(PLAYER, { mood: f.mood, company: ar ? f.mood : 0 }, 'event.festival'); } }
    },
    save: () => ({ pans, found, told, cheer, known: [...known] }) as unknown as Json, load(d) { const s = d as unknown as { pans: typeof pans; found: string[]; told: string[]; cheer: string }; ({ pans, found, told, cheer } = s); known.clear(); for (const id of (d as unknown as { known?: PlaceId[] }).known ?? []) known.add(id); slot = -1; running = new Set(); today = festivalsOn(town, sim.now); const { hours } = dateOf(sim.now); for (const f of today) if (hours >= f.hours[0] && hours < f.hours[1]) running.add(f.id); sync(sim.now); },
  });

  reg.service('lore', {
    id: town, name: brief.name, quarter: id => life.get(id)!, residents: RESIDENTS[town], street, trade: id => made.trades.get(id) ?? null, week: id => made.trades.get(id)?.week ?? null, hoursText, price,
    address(id) { const p = plan.places.get(id)!, b = p.building && plan.buildings.get(p.building), q = brief.quarters.find(q => q.id === p.quarter)!.name; if (!b) return q; const s = street(b.street); return b.number ? (ko ? t(`${s.text} ${b.number}`, `${s.en} ${b.number}`) : t(`${b.number}, ${s.text}`, `${b.number} ${s.en}`)) : s; },
    menu: id => plan.places.get(id)!.sells.map(type => ({ type, name: sim.itemTypes.get(type)!.name, price: price(type, id) })),
    rent(id) { const month = made.rents.get(id) ?? 0; return { month, deposit: month * (life.get(plan.places.get(id)!.quarter)?.deposit ?? 1) }; },
    recipes, cookable: who => { const l = larder(who); return recipes.filter(r => !has(r, l).length); }, today: () => ({ festivals: today, market: marketDay(town, sim.now) }), next: (n = 3) => nextFestivals(town, sim.now, n), stories, found: () => [...found], known: () => [...known], tale,
  });
} });
export type { Festival, QuarterLife, Recipe, Resident, Story, Town, Trade, Week };
