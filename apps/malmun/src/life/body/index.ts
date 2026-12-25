import { bare, clamp, dateOf, DAY, defineModule, dist, HOUR, meaning, MINUTE, nextAt, PLAYER, smooth, type Act, type Action, type ActionResult, type ConceptId, type Furniture, type GameTime, type Item, type Json, type LocalText, type Meaning, type Money, type Needs, type Offer, type Person, type PersonId, type PlaceId, type Prop, type Response, type Sim } from '../../core';
import { airOf } from './climate';
import { feelings, line } from './feelings';
import { foods, RECIPES, USES } from './food';
import { CONCEPTS, guess, ILLS, isOver, isVague, severity, signsIn } from './illness';
import type { Bill, BodyState, HealthService, IllnessId, Recipe } from './service';
export type * from './service';

/** Everything the balance rests on. Per hour of city time unless it says otherwise. */
export const TUNE = {
  hunger: 0.047, hungerAsleep: 0.02, tire: 0.041, sleep: 0.105, dirty: 0.022, alone: 0.018,
  /** A day without food and a night, or a night and a half without sleep, ends on the pavement. */
  starve: 1 / 18, sleepless: 1 / 14, freeze: 1 / 4, recover: 1 / 3,
  heal: 0.009, moodHours: 7, catch: 0.015, seeds: { winter: 0.011, spring: 0.005, summer: 0.0015, autumn: 0.007 },
} as const;
const HARD = /builder|porter|docker|fish|cleaner|mover|farm|dock|factory|mechanic|baker|cook|gardener|courier|delivery/;
const EFFORT: Record<string, number> = { sleep: 0, sit: 0.75, lie: 0.6, watch: 0.75, eat: 0.75, pray: 0.75, walk: 1.2, run: 2.2, work: 1.2, table: 0.75, dance: 1.7, play: 1.4, stand: 1 };
const PLACES_OF_CARE = ['pharmacy', 'clinic', 'hospital'];
/** What treatment costs. Newcomers have no cover until they have worked or stayed long enough. */
const FEES = { yunpo: { emergency: [182000, 64000], doctor: [24000, 5400], stay: 21 * 2 }, clervanne: { emergency: [12400, 2300], doctor: [3000, 1100], stay: 21 } } as const;

export default defineModule({ id: 'body', setup(reg) {
  const { sim } = reg, bodies = new Map<PersonId, BodyState>(), air = airOf(sim), ko = sim.city === 'yunpo', rng = sim.rng.fork('body');
  let night: { from: GameTime; until: GameTime; quality: number; ward: boolean } | null = null, alarm: GameTime | null = null, bills: Bill[] = [], fell: GameTime[] = [], shelter = 0, arrived = sim.now, skill = 0, spoke = 0, chatHour = 0;
  const said = new Map<string, GameTime>(); let saidAt = -1e9;
  const T = (kt: string, fr: string, en: string, say?: string): LocalText => (ko ? { text: kt, en, ...(say ? { say } : {}) } : { text: fr, en });
  const tell = (text: LocalText, tone: 'plain' | 'good' | 'bad' = 'plain') => sim.bus.emit('notice', { text, tone });
  const of = (who: PersonId): BodyState => { let b = bodies.get(who); if (!b) bodies.set(who, (b = { ate: sim.now - 5 * HOUR, woke: sim.now - 2 * HOUR, strain: 0, drunk: 0, peak: 0, buzz: 0, habit: 0, wet: 0, heat: 0, ills: [], immune: {}, meals: [] })); return b; };

  reg.concepts(CONCEPTS.filter(c => !sim.concepts.has(c.id)));
  /** Uses left in opened packs. */
  const opened = new Map<string, number>();
  const spend = (i: Item, by: PersonId) => { const uses = USES[sim.itemTypes.get(i.type)!.concept]; if (!uses) { sim.use(i.id, by, 1); return; } const left = (opened.get(i.id) ?? uses) - 1; if (left > 0) opened.set(i.id, left); else { opened.delete(i.id); sim.use(i.id, by, 1); } };
  /** The item type for a concept, whoever named it. */
  const typeOf = (c: ConceptId) => sim.itemTypes.get(c) ?? [...sim.itemTypes.values()].find(t => t.concept === c);
  const under = (c: ConceptId, top: ConceptId): boolean => { for (let x: ConceptId | undefined = c, i = 0; x && i < 8; i++) { if (x === top) return true; x = sim.concepts.get(x)?.isA; } return false; };
  const tagged = (i: Item, tag: string) => sim.itemTypes.get(i.type)?.tags.includes(tag) ?? false;

  // ---------- basic service ----------
  const change = (who: PersonId, by: Partial<Needs>) => { const n = sim.person(who).needs; for (const k of Object.keys(by) as (keyof Needs)[]) { const d = by[k]; if (!d) continue; const was = n[k]; n[k] = clamp(was + d); if (was >= 0.2 && n[k] < 0.2) sim.bus.emit('need.low', { who, need: k, value: n[k] }); } };
  const illness = (who: PersonId) => { const b = bodies.get(who); return b ? b.ills.reduce((a, i) => Math.max(a, severity(i, sim.now)), 0) : 0; };
  const heavy = (who: PersonId) => { const b = bodies.get(who); return b ? b.ills.reduce((a, i) => Math.max(a, severity(i, sim.now) * ILLS[i.what].heavy), 0) : 0; };
  reg.service('body', {
    change,
    vigour(who) { const n = sim.person(who).needs, b = bodies.get(who); return clamp((0.3 + 0.7 * Math.min(smooth(-0.05, 0.25, n.fed), smooth(-0.05, 0.28, n.rested), smooth(0, 0.5, n.health), smooth(-0.1, 0.3, n.warmth))) * (1 - heavy(who)) * (1 - (b?.drunk ?? 0) * 0.35) * (n.mood < 0.2 ? 0.88 : 1) * (1 - 0.3 * (b?.strain ?? 0)), 0.18, 1); },
    ill(who) { const b = bodies.get(who); let top: IllnessId | null = null, s = 0.08; for (const i of b?.ills ?? []) { const v = severity(i, sim.now); if (v > s) { s = v; top = i.what; } } return top; },
  });

  // ---------- warmth ----------
  const COOL = new Set(['workshop', 'factory', 'market', 'station', 'port', 'parking', 'stairwell', 'metro']);
  /** Carried coats count as worn: nobody should have to fiddle with sleeves. */
  const wraps = (who: PersonId) => { let clo = 0.9; for (const i of sim.items.values()) if (i.at.in === 'person' && i.at.id === who) { if (tagged(i, 'coat') || i.type === 'coat') clo = Math.max(clo, 1.9); else if (tagged(i, 'warm')) clo += 0.25; } return Math.min(clo, 2.3); };
  let coat = { at: -1, clo: 0.9, dry: false };
  const around = (p: Person): { temp: number; out: boolean } => {
    const a = air(sim.now), place = p.place ? sim.place(p.place) : null;
    if (!place?.building) return { temp: a.feels, out: true };
    const heated = a.temp < 20 ? (COOL.has(place.kind) ? 9 + a.temp * 0.55 : place.kind === 'bath' ? 29 : ko && place.kind === 'home' ? 23 : 20.5) : Math.min(a.temp, COOL.has(place.kind) || place.kind === 'home' ? 28 : 25);
    const h = p.household && sim.households.get(p.household); if (p.id === PLAYER && place.kind === 'home' && h && h.home === p.place && h.paidUntil < sim.now - 7 * DAY && a.temp < 20) return { temp: 12 + a.temp * 0.4, out: false };
    return { temp: heated, out: false };
  };
  /** Degrees below what this person would find pleasant; negative when too warm. They open and close their coat. */
  const chill = (p: Person, b: BodyState): number => {
    const { temp, out } = around(p), effort = EFFORT[p.doing.act] ?? 1, asleep = p.doing.act === 'sleep'; let max = 1.6;
    if (p.id === PLAYER) { if (coat.at !== Math.floor(sim.now / MINUTE)) coat = { at: Math.floor(sim.now / MINUTE), clo: wraps(PLAYER), dry: sim.carried(PLAYER).some(i => sim.itemTypes.get(i.type)?.concept === 'item.umbrella') }; max = coat.clo; } else max = 2.2;
    if (asleep && !out) max += 1.4; const wet = b.wet * (out ? 7 : 4), like = (clo: number) => 27.5 - 7.5 * clo - Math.max(0, effort - 0.8) * 7 + wet;
    const cold = like(max) - temp, hot = temp - like(0.35); return cold > 0 ? cold : hot > 0 ? -hot : 0;
  };

  // ---------- illness ----------
  const afflict = (who: PersonId, what: IllnessId, grade: number) => {
    const b = of(who), k = ILLS[what], old = b.ills.find(i => i.what === what); if ((b.immune[what] ?? 0) > sim.now) return;
    if (old) { old.grade = Math.max(old.grade, clamp(grade, 0.15, 1.1)); return; }
    b.ills.push({ what, since: sim.now, days: rng.range(...k.days), grade: clamp(grade, 0.15, 1.1), mended: 0, eased: 0, easedUntil: 0, told: false }); if (k.immune) b.immune[what] = sim.now + (k.immune + k.days[1]) * DAY;
    sim.bus.emit('body.ill', { who, what }); if (who === PLAYER) { said.set(what, sim.now); saidAt = sim.now; b.ills[b.ills.length - 1].told = true; tell(line(sim, sim.player, [k.onset.ko[0], k.onset.ko[1], k.onset.fr[0], k.onset.en]), 'bad'); }
  };
  const contagious = (who: PersonId) => !!bodies.get(who)?.ills.some(i => ILLS[i.what].spreads && severity(i, sim.now) > 0.1);
  const treat = (who: PersonId, medicine: ConceptId): boolean => {
    let right = false; for (const i of of(who).ills) if (ILLS[i.what].helps.includes(medicine)) { right = true; const first = i.easedUntil < sim.now; i.eased = ILLS[i.what].helps[0] === medicine ? 0.55 : 0.3; i.easedUntil = sim.now + 10 * HOUR; if (first) i.mended += i.days * (ILLS[i.what].helps[0] === medicine ? 0.14 : 0.06); }
    sim.bus.emit('body.treated', { who, with: medicine, right }); return right;
  };
  const spread = () => {
    const { season } = dateOf(sim.now), sick = new Map<PlaceId, { what: IllnessId; force: number }[]>();
    for (const [id, b] of bodies) for (const i of b.ills) { const s = severity(i, sim.now), at = sim.people.get(id)?.place; if (at && s > 0.1 && ILLS[i.what].spreads) { const l = sick.get(at) ?? []; l.push({ what: i.what, force: ILLS[i.what].spreads * (0.5 + s * 0.5) }); sick.set(at, l); } }
    const seed = TUNE.seeds[season] / 24;
    for (const p of sim.people.values()) {
      if (p.died !== undefined) continue; const n = p.needs, soft = 0.55 + 1.9 * clamp(1 - Math.min(n.rested + 0.45, n.warmth + 0.4, n.health, n.fed + 0.5)) + (p.id === PLAYER && sim.now < arrived + 2 * DAY ? -0.5 : 0);
      if (rng.chance(seed * soft)) { const flu = (season === 'winter' || season === 'spring') && rng.chance(0.25); afflict(p.id, flu ? 'body.flu' : 'body.cold', rng.range(0.35, 0.8)); }
      for (const s of (p.place && sick.get(p.place)) || []) if (!bodies.get(p.id)?.ills.some(i => i.what === s.what) && rng.chance(TUNE.catch * s.force * soft)) afflict(p.id, s.what, rng.range(0.35, 0.85));
    }
  };

  // ---------- one person through some hours ----------
  const live = (p: Person, h: number) => {
    const n = p.needs, me = p.id === PLAYER, b = me || bodies.has(p.id) ? of(p.id) : null, act = p.doing.act, hour = dateOf(sim.now).hours, place = p.place ? sim.place(p.place) : null, home = place?.kind === 'home';
    const asleep = act === 'sleep' || (!me && home && (hour >= 23.5 || hour < 6)), effort = asleep ? 0 : (EFFORT[act] ?? 1) * (act === 'work' && p.job && HARD.test(p.job.role) ? 1.45 : 1), ill = b ? illness(p.id) : 0, weigh = b ? heavy(p.id) : 0;
    const d: Partial<Needs> = {};
    d.fed = -h * (asleep ? TUNE.hungerAsleep : TUNE.hunger * (0.6 + 0.4 * effort));
    d.rested = asleep ? h * TUNE.sleep * (me ? night?.quality ?? 0.6 : 1) : -h * TUNE.tire * (0.45 + 0.55 * effort) * (0.55 + 0.45 * smooth(0, 0.4, n.rested)) * (1 + weigh * 0.8 + (b?.heat ?? 0) * 0.4) * (1 - (b?.buzz ?? 0) * 0.6);
    d.clean = -h * TUNE.dirty * (asleep ? 0.5 : 0.4 + 0.6 * effort);
    // Company: a friend in the same room counts, a crowd of strangers a little.
    const withs = p.doing.with?.length ?? 0; d.company = asleep ? 0 : withs ? h * (me ? 0.12 : 0.06) : -h * TUNE.alone * (place && ['cafe', 'bar', 'restaurant', 'market', 'bath', 'worship', 'school'].includes(place.kind) ? 0.35 : 1);
    if (act === 'wash' || act === 'bath') d.clean = h * 6; if (act === 'watch' || act === 'play' || act === 'pray' || act === 'dance') d.mood = h * 0.05; if (place?.kind === 'bath' && !asleep) { d.clean = h * 2; d.mood = (d.mood ?? 0) + h * 0.06; }
    if (!me && (act === 'table' || act === 'eat') && n.fed < 0.92) d.fed = h * 1.3;
    // Townspeople look after themselves even when nobody is watching.
    if (!me) { if (!asleep && n.fed < 0.45 && place && (home || ['restaurant', 'cafe', 'market', 'school', 'hospital', 'bakery'].includes(place.kind) || n.fed < 0.25)) d.fed = 0.45; if (home && n.clean < 0.4) d.clean = 0.55; if (home && (sim.households.get(p.household!)?.members.length ?? 1) > 1 && !asleep) d.company = h * 0.02; if (n.rested < 0.12 && !asleep) d.rested = h * 0.05; if (n.company < 0.35 && !asleep) d.company = h * 0.05; }
    // Warmth settles toward what the clothes and the air allow.
    const body = b ?? { wet: 0, heat: 0 } as BodyState, c = chill(p, body), aim = c > 0 ? clamp(1 - c / 21) : 1, quick = aim < n.warmth ? 1.1 : 0.45; d.warmth = (aim - n.warmth) * (1 - Math.exp(-h / quick));
    if (b) {
      const a = air(sim.now), out = !place?.building; b.wet = clamp(b.wet + (out && a.rain > 0.05 && !a.snow && !(me && coat.dry) ? h * a.rain * 3.2 : -h * (out ? 0.35 : 0.8))); b.heat = clamp(b.heat + (c < -7 ? (-c - 7) * h * 0.035 : -h * 0.4));
      b.drunk = Math.max(0, b.drunk - h * 0.13); b.buzz = Math.max(0, b.buzz - h * 0.16);
      // Rest, warmth and food are half the cure; working through it is not.
      const good = (asleep ? 1.1 : ['sit', 'lie', 'stand'].includes(act) && !out ? 0.35 : out ? -0.12 : 0) * (n.warmth > 0.5 ? 1 : 0) - (n.warmth < 0.25 || n.rested < 0.05 ? 0.35 : 0);
      for (const i of b.ills) { i.mended += (good * h) / 24; if (i.what === 'body.heatstroke' && b.heat < 0.15) i.mended += h / 24; if (good < -0.2) i.grade = Math.min(1.1, i.grade + h * 0.018); }
      for (const i of b.ills.filter(i => isOver(i, sim.now))) { b.ills.splice(b.ills.indexOf(i), 1); sim.bus.emit('body.well', { who: p.id }); if (me && i.what !== 'body.hangover') tell(T('이제 좀 살 것 같다.', 'Je me sens enfin mieux.', 'I finally feel better.', 'ije jom sal geot gatda'), 'good'); }
      if (me && b.heat >= 1 && !b.ills.some(i => i.what === 'body.heatstroke')) afflict(PLAYER, 'body.heatstroke', 0.6);
    }
    // Health moves slowly, over days.
    const well = Math.min(smooth(0.05, 0.4, n.fed), smooth(0.02, 0.35, n.rested), smooth(0.1, 0.5, n.warmth)); let heal = TUNE.heal * well * (n.health < 1 ? 1 : 0) * (ill > 0.15 ? 0 : 1);
    if (n.fed <= 0.02) heal -= 0.012; if (n.rested <= 0.02) heal -= 0.008; if (n.warmth < 0.12) heal -= 0.02; for (const i of b?.ills ?? []) heal -= ILLS[i.what].drains * severity(i, sim.now); d.health = heal * h;
    if (!me && n.health + d.health < 0.25) d.health = 0;
    // Mood follows the rest of the body, and forgets.
    const sun = place?.building ? 0 : (0.5 - air(sim.now).cloud) * 0.08, gloom = (b?.ills ?? []).reduce((a, i) => a + ILLS[i.what].gloom * severity(i, sim.now), 0);
    const want = 0.03 + 0.21 * smooth(0, 0.45, n.fed) + 0.17 * smooth(0, 0.4, n.rested) + 0.1 * smooth(0.05, 0.6, n.warmth) + 0.26 * smooth(0, 0.6, n.company) + 0.05 * smooth(0, 0.4, n.clean) + 0.09 * n.health + sun - gloom + (me ? 0 : p.temper.calm * 0.07 + p.temper.warm * 0.04 - 0.06) + (b ? b.drunk * 0.12 * (1 - b.habit) - b.habit * 0.26 : 0);
    d.mood = (d.mood ?? 0) + (clamp(want) - n.mood) * (1 - Math.exp(-h / TUNE.moodHours)); change(p.id, d);
  };

  // ---------- the player's day ----------
  /** An inner voice, in the language of the city. Rare: one line at a time, each at most every five hours. */
  const think = () => {
    if (sim.skipping || night || sim.service('talk').current(PLAYER)) return; const f = health.feelings(PLAYER).find(f => f.weight >= 0.3 && sim.now - (said.get(f.key) ?? -1e9) > (f.weight > 0.85 ? 2.5 : 6) * HOUR); if (!f || sim.now - saidAt < (f.weight > 0.85 ? 12 : 50) * MINUTE) return;
    said.set(f.key, sim.now); saidAt = sim.now; tell(f.thought, f.weight > 0.6 ? 'bad' : 'plain');
  };
  const bedOf = (place: PlaceId | null, id?: string): Furniture | null => (place && id && sim.service('interiors').of(place)?.furniture.find(f => f.id === id)) || null;
  const quality = (place: PlaceId | null, id?: string): number => {
    const p = sim.player, n = p.needs, b = of(PLAYER), kind = place ? sim.place(place) : null, f = bedOf(place, id), hour = dateOf(sim.now + 3 * HOUR).hours;
    let q = f && /bed|futon|mattress|bunk/.test(f.kind) ? 1 : f && /sofa|couch/.test(f.kind) ? 0.82 : kind?.kind === 'hotel' ? 1 : kind?.kind === 'home' ? 0.88 : kind?.kind === 'bath' ? 0.8 : kind?.building ? 0.6 : 0.45;
    if (chill(p, b) > 9) q *= 0.75; if (n.fed < 0.12) q *= 0.88; if (b.drunk > 0.35) q *= 0.8; if (b.buzz > 0.3) q *= 0.82; if (hour > 10 && hour < 19) q *= 0.8; if (illness(PLAYER) > 0.3) q *= 0.92; return q;
  };
  const wakes = (q: number): GameTime => {
    const natural = sim.now + clamp((0.98 - sim.player.needs.rested) / (TUNE.sleep * q), 1, 11) * HOUR, h = dateOf(sim.now).hours, morning = nextAt(sim.now, 7), j = sim.player.job; let t = natural;
    // Whoever goes to bed in the evening sleeps until morning, not until some hour in the middle of the night.
    if (h >= 19.5 || h < 4) t = clamp(natural, morning, morning + 2.5 * HOUR);
    if (j) for (let k = 0; k < 2; k++) { const d = Math.floor(sim.now / DAY) + k, s = j.shifts[((d % 7) + 7) % 7]; if (s) { const up = d * DAY + s[0] * HOUR - 70 * MINUTE; if (up > sim.now + 30 * MINUTE && up < t) t = up; } }
    if (alarm !== null && alarm > sim.now && alarm < sim.now + 14 * HOUR) t = alarm; return Math.ceil(t / MINUTE) * MINUTE;
  };
  /** What is next in the diary and should not be sat or slept through: a shift, a meeting. */
  const ahead = (): { at: GameTime; label: LocalText } | null => {
    const out: { at: GameTime; label: LocalText }[] = [], j = sim.player.job; if (j) for (let k = 0; k < 3; k++) { const d = Math.floor(sim.now / DAY) + k, s = j.shifts[((d % 7) + 7) % 7]; if (s && d * DAY + s[0] * HOUR > sim.now) { out.push({ at: d * DAY + s[0] * HOUR, label: T('일하러 갈 시간', 'l’heure du travail', 'time for work') }); break; } }
    try { const p = sim.service('home').plans().find(p => p.agreed && p.from > sim.now); if (p) out.push({ at: p.from, label: p.title }); } catch { /* no family module */ } return out.sort((a, b) => a.at - b.at)[0] ?? null;
  };
  const clockEn = (t: GameTime) => { const d = dateOf(t); return `${d.hour % 12 || 12}${d.minute ? `:${String(d.minute).padStart(2, '0')}` : ''} ${d.hour < 12 ? 'a.m.' : 'p.m.'}`; };
  const until: HealthService['until'] = (kind, place, furniture) => {
    const now = sim.now, h = dateOf(now).hours, out: { at: GameTime; label: LocalText }[] = [], q = kind === 'sleep' ? quality(place, furniture) : 1, add = (at: GameTime, k?: string, f?: string, en?: string) => { at = Math.ceil(at / (5 * MINUTE)) * 5 * MINUTE; if (at < now + 10 * MINUTE || at > now + 15 * HOUR || out.some(o => Math.abs(o.at - at) < 12 * MINUTE)) return; const c = sim.lang.clock(at); out.push({ at, label: { text: ko ? `${k ? `${k}, ` : ''}${c}까지` : `${f ? `${f}, ` : ''}jusqu’à ${c}`, en: `${en ? `${en}, ` : ''}until ${clockEn(at)}` } }); }, next = ahead();
    if (kind === 'sleep') { add(wakes(q), h >= 19.5 || h < 4 ? '푹 자고' : '', h >= 19.5 || h < 4 ? 'toute la nuit' : '', h >= 19.5 || h < 4 ? 'the whole night' : ''); if (h >= 19 || h < 4) for (const x of [5, 6, 7, 8, 9]) add(nextAt(now, x)); add(now + HOUR, '낮잠', 'une sieste', 'a nap'); add(now + 2 * HOUR); if (next && next.at - now < 16 * HOUR) add(next.at - HOUR, next.label.text, next.label.text, next.label.en === 'time for work' ? 'an hour before work' : `an hour before: ${next.label.en}`); }
    else { if (next && next.at - now < 12 * HOUR) add(next.at - 45 * MINUTE, next.label.text, next.label.text, next.label.en === 'time for work' ? 'in good time for work' : `in good time: ${next.label.en}`); add(now + 30 * MINUTE, '잠깐', 'un moment', 'a little while'); add(now + HOUR); add(now + 2 * HOUR); for (const [x, k, f, e] of [[9, '가게 문 열 때', 'l’ouverture des magasins', 'when the shops open'], [12, '점심때', 'l’heure du déjeuner', 'lunchtime'], [18, '저녁때', 'le soir', 'evening'], [22, '밤', 'la nuit', 'night']] as const) if (nextAt(now, x) - now < 9 * HOUR) add(nextAt(now, x), k, f, e); }
    const list = kind === 'wait' ? out.sort((a, b) => a.at - b.at) : [out[0], ...out.slice(1).sort((a, b) => a.at - b.at)].filter(Boolean); return list.slice(0, 7);
  };
  const rise = () => {
    if (!night) return; const s = night; night = null; const p = sim.player, b = of(PLAYER), hours = (sim.now - s.from) / HOUR; b.woke = sim.now; if (p.doing.act === 'sleep') p.doing = { act: 'stand', since: sim.now }; sim.bus.emit('body.slept', { who: PLAYER, hours, quality: s.quality });
    if (alarm !== null && alarm <= sim.now) alarm = null;
    if (b.peak > 0.62 && hours > 2) { afflict(PLAYER, 'body.hangover', b.peak * 0.8); change(PLAYER, { health: -0.05 * b.peak }); b.habit = clamp(b.habit + 0.13); b.peak = 0; if (!s.ward) return; } b.peak = b.drunk;
    if (s.ward) { discharge(); return; } if (hours < 1.5) return;
    if (p.needs.rested > 0.8 && s.quality > 0.8) { change(PLAYER, { mood: 0.03 }); tell(T('푹 잤다.', 'J’ai bien dormi.', 'I slept well.', 'puk jatda'), 'good'); } else if (s.quality < 0.65) tell(T('제대로 못 잤다. 온몸이 뻐근하다.', `J’ai mal dormi. Je suis tout${p.sex === 'f' ? 'e courbaturée' : ' courbaturé'}.`, 'I slept badly. I’m stiff all over.', 'jedaero mot jatda. onmomi ppeogeunhada'), 'bad'); else tell(T('더 자고 싶다.', 'J’aurais bien dormi plus longtemps.', 'I could have slept longer.', 'deo jago sipda'));
  };
  const hospital = () => { let best: PlaceId | null = null, far = 1e9; for (const p of sim.plan.places.values()) if (p.kind === 'hospital' && p.building) { const b = sim.plan.buildings.get(p.building)!, d = dist(b, sim.player.pose) + p.floor * 5; if (d < far) { far = d; best = p.id; } } return best; };
  const insured = (who: PersonId) => !!sim.person(who).job || (who !== PLAYER) || sim.now - arrived > FEES[sim.city].stay * DAY;
  const fee = (k: 'emergency' | 'doctor'): Money => FEES[sim.city][k][insured(PLAYER) ? 1 : 0];
  /** Falling in the street: someone calls 119 or the 15, and the evening goes on without you. */
  const collapse = () => {
    const p = sim.player, b = of(PLAYER), to = hospital(); let near: Person | null = null, far = 45; for (const q of sim.people.values()) if (q.id !== PLAYER && q.died === undefined && Math.abs(q.pose.y - p.pose.y) < 4) { const d = dist(q.pose, p.pose); if (d < far) { far = d; near = q; } }
    const t = sim.service('talk').current(PLAYER); if (t) sim.service('talk').close(t.id); sim.service('move').stop(PLAYER); if (sim.service('move').vehicleOf(PLAYER)) sim.act(PLAYER, { do: 'alight' });
    sim.bus.emit('body.fainted', { who: PLAYER }); fell.push(sim.now);
    if (near) { const m = sim.service('mind'); m.remember(near.id, { at: sim.now, about: [PLAYER], what: { pred: 'act.faint', who: { ref: 'person', id: PLAYER }, tense: 'past' }, by: PLAYER, place: p.place, how: 'saw', weight: 0.9, feel: -0.2, sure: 1 }); m.sway(near.id, PLAYER, { known: 0.12, like: 0.05, owes: -0.2 }, 'act.faint'); m.remember(PLAYER, { at: sim.now, about: [near.id], what: { pred: 'act.help', who: { ref: 'person', id: near.id }, to: { ref: 'me' }, tense: 'past' }, by: near.id, place: p.place, how: 'told', weight: 0.9, feel: 0.8, sure: 1 }); }
    if (to) { const spot = sim.service('interiors').spot(to, 'sleep', PLAYER), pl = sim.place(to), door = sim.plan.doors.get(pl.doors[0]); if (p.place && p.place !== to) sim.bus.emit('place.left', { who: PLAYER, place: p.place }); const pose = spot?.pose ?? door?.at; if (pose) Object.assign(p.pose, { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw }); const was = p.place; p.place = sim.service('interiors').at(p.pose) ?? to; p.floor = sim.place(p.place).floor; if (was !== p.place) sim.bus.emit('place.entered', { who: PLAYER, place: p.place }); }
    b.strain = 0; b.drunk = 0; b.peak = 0; b.heat = 0; b.wet = 0; for (const i of b.ills) { i.mended += i.days * 0.3; i.grade *= 0.7; }
    const until = sim.now + 9 * HOUR; night = { from: sim.now, until, quality: 0.95, ward: true }; p.doing = { act: 'sleep', since: sim.now, until }; change(PLAYER, { fed: Math.max(0, 0.55 - p.needs.fed), warmth: 1, health: Math.max(0, 0.4 - p.needs.health) }); b.ate = sim.now; sim.skipTo(until);
  };
  /** The second time within three weeks somebody from the council is sitting by the bed. */
  const helped = (): boolean => {
    fell = fell.filter(t => sim.now - t < 21 * DAY); if (fell.length < 2) return false; const owed = bills.reduce((a, b) => a + b.money, 0), to = hospital(), errands = sim.service('errands'); for (const b of bills) { const e = errands.list().find(x => x.id === `body.${b.id}`); if (e) e.state = 'done'; }
    // One debt instead of many letters, paid off as it can be.
    const step = ko ? 5000 : 500, part = Math.max(step, Math.ceil(owed / 12 / step) * step); bills = [{ id: sim.newId('bill'), to, money: owed, due: nextAt(sim.now + 7 * DAY, 18), why: 'item.medical_bill', late: 0, plan: part }]; shelter = sim.now + 7 * DAY;
    const meal = ['kimbap', 'sandwich', 'gimbap'].find(t => sim.itemTypes.has(t)); if (meal) sim.make(meal, 3, PLAYER, { in: 'person', id: PLAYER }); change(PLAYER, { mood: 0.08, fed: Math.max(0, 0.75 - sim.player.needs.fed) });
    let work: ReturnType<ReturnType<typeof sim.service<'work'>>['openings']>[number] | undefined; try { work = sim.player.job ? undefined : [...sim.service('work').openings()].sort((a, b) => a.needs.lang - b.needs.lang)[0]; } catch { work = undefined; } const bed = [...sim.plan.places.values()].find(p => p.kind === 'hotel') ?? [...sim.plan.places.values()].find(p => p.kind === 'bath');
    tell(T(`시청 복지과에서 사람이 왔다. 병원비는 이제 한 주에 ${sim.lang.money(part)}씩만 내면 된다. 도시락도 받았다.`, `Quelqu’un du service social est passé. La dette se paie maintenant ${sim.lang.money(part)} par semaine. Et il y a de quoi manger.`, `Somebody from the council came to see you. The hospital debt is now ${sim.lang.money(part)} a week, and there is food for today.`), 'good');
    errands.add({ id: `body.aid.${Math.floor(sim.now)}`, title: T('다시 일어서기', 'Se remettre debout', 'Back on your feet'), from: null, due: shelter, state: 'open', steps: [...(bed ? [{ text: T(`일주일 동안 ${bed.name.text}에서 무료로 자기`, `Dormir gratuitement une semaine : ${bed.name.text}`, `Sleep free for a week at ${bed.name.en}`), done: false, place: bed.id }] : []), ...(work ? [{ text: T(`사람 구하는 곳에 가 보기: ${sim.place(work.place).name.text}`, `Demander du travail : ${sim.place(work.place).name.text}`, `Ask for work at ${sim.place(work.place).name.en}: they know you’re coming`), done: false, place: work.place }] : [])] }); return true;
  };
  const discharge = () => {
    const to = hospital(), money = fee('emergency'), why: ConceptId = 'item.medical_bill', bill: Bill = { id: sim.newId('bill'), to, money, due: nextAt(sim.now + 7 * DAY, 18), why, late: 0 }; bills.push(bill); change(PLAYER, { mood: -0.12, fed: Math.max(0, 0.5 - sim.player.needs.fed) });
    sim.bus.emit('body.billed', { who: PLAYER, bill }); const sum = sim.lang.money(money); if (helped()) return;
    tell(T(`병원이다. 길에서 쓰러졌다고 한다. 응급실비 ${sum}.`, `L’hôpital. On m’a trouvé${sim.player.sex === 'f' ? 'e' : ''} dans la rue. Frais d’urgences : ${sum}.`, `The hospital. They say I collapsed. Emergency care: ${sum}, due within a week.`, 'byeongwonida. gireseo sseureojyeotdago handa'), 'bad');
    sim.service('errands').add({ id: `body.${bill.id}`, title: T(`응급실비 ${sum}`, `Frais d’urgences : ${sum}`, `Emergency room bill, ${sum}`), from: null, due: bill.due, state: 'open', steps: [{ text: T('병원 접수대에서 내기', 'Payer à l’accueil de l’hôpital', 'Pay at the hospital desk'), done: false, ...(to ? { place: to } : {}) }] });
  };
  const settle = () => { for (const b of [...bills]) if (b.due < sim.now) { if (b.plan) { b.due += 7 * DAY; const m = Math.min(b.plan, b.money, Math.max(0, sim.player.money - (ko ? 15000 : 1500))); if (m > 0) sim.act(PLAYER, { do: 'pay', to: b.to ?? 'pl:none', money: m, why: 'item.medical_bill' }); continue; } b.late++; b.due += 7 * DAY; if (b.late === 1) b.money = Math.round(b.money * 1.05); change(PLAYER, { mood: -0.05 }); tell(T(`병원비 ${sim.lang.money(b.money)}이 밀렸다.`, `Facture d’hôpital impayée : ${sim.lang.money(b.money)}.`, `The hospital bill is overdue: ${sim.lang.money(b.money)}.`, 'byeongwonbiga millyeotda'), 'bad'); } };

  const minute = (now: GameTime) => {
    const m = Math.floor(now / MINUTE) % 10; let i = 0; for (const p of sim.people.values()) { if (p.id === PLAYER || p.died !== undefined) continue; if (i++ % 10 === m) live(p, 10 / 60); }
    const p = sim.player, n = p.needs, b = of(PLAYER), h = 1 / 60; if (p.died !== undefined) return; live(p, h);
    // Lying down by another module's hand still counts as a night.
    if (p.doing.act === 'sleep' && !night) night = { from: now, until: p.doing.until ?? wakes(quality(p.place, p.doing.furniture)), quality: quality(p.place, p.doing.furniture), ward: false };
    if (night && (p.doing.act !== 'sleep' || now >= night.until)) rise(); else if (night && !night.ward && (n.warmth < 0.1 || b.strain > 0.8)) { sim.wake(); rise(); }
    if (p.doing.until !== undefined && p.doing.until <= now && ['eat', 'drink', 'wash', 'toilet', 'cook', 'sit', 'watch', 'play', 'pray'].includes(p.doing.act)) p.doing = { act: p.doing.act === 'watch' || p.doing.act === 'sit' || (p.doing.furniture && /^(eat|drink)$/.test(p.doing.act)) ? 'sit' : 'stand', since: now, ...(p.doing.furniture && /^(eat|drink)$/.test(p.doing.act) ? { furniture: p.doing.furniture } : {}) };
    if (night) b.strain = Math.max(0, b.strain - TUNE.recover * h); b.habit = Math.max(0, b.habit - (0.05 * h) / 24);
    if (!night) {
      let s = 0; if (n.fed <= 0.015) s += TUNE.starve; if (n.rested <= 0.015) s += TUNE.sleepless; if (n.warmth < 0.08) s += TUNE.freeze; if (b.heat >= 1) s += 0.3; if (illness(PLAYER) > 0.85 && n.health < 0.4) s += 0.12; if (n.health < 0.05) s += 0.5;
      b.strain = clamp(b.strain + (s ? s : -TUNE.recover) * h); if (b.strain >= 1) { if (sim.skipping) sim.wake(); collapse(); return; }
      // Overwork, and ankles on dark steps.
      if (n.rested < 0.06 && (p.doing.act === 'work' || p.doing.act === 'run') && rng.chance(0.0035)) afflict(PLAYER, 'body.body_aches', 0.7); if (p.doing.act === 'run' && (n.rested < 0.12 || b.drunk > 0.45) && rng.chance(0.02)) afflict(PLAYER, 'body.sprain', rng.range(0.4, 0.8));
      if (m % 2 === 0) think();
    }
  };

  // ---------- eating, medicine, cooking, lying down ----------
  const ok = (note?: LocalText): ActionResult => ({ ok: true, ...(note ? { note } : {}) }), no = (why: string, note?: LocalText): ActionResult => ({ ok: false, why, ...(note ? { note } : {}) });
  /** The chair you are in, or the nearest free one at a table: where food is served, or at home. */
  const chair = (id: PlaceId): { furniture: string; pose: Person['pose'] } | null => {
    const p = sim.player, kind = sim.place(id).kind; if (sim.skipping || (!/^(restaurant|cafe|bar)$/.test(kind) && !(kind === 'home' && sim.households.get(p.household!)?.home === id))) return null;
    try { const all = sim.service('interiors'), f = all.of(id)?.furniture.find(x => x.id === p.doing.furniture); if (f?.uses.includes('sit')) return { furniture: f.id, pose: { ...p.pose } }; return all.spot(id, 'sit', PLAYER); } catch { return null; }
  };
  const isMedicine = (c: ConceptId) => ['item.cold_medicine', 'item.flu_medicine', 'item.painkiller', 'item.digestive', 'item.pain_patch', 'item.hangover_drink'].includes(c);
  /** In the bag, or in front of them on the table. */
  const atHand = (): Item[] => { let t: Item[] = []; try { t = sim.service('trade').table(PLAYER); } catch { /* no shops */ } return [...t, ...sim.carried(PLAYER)]; };
  const spoiled = (i: Item) => { const k = sim.itemTypes.get(i.type)?.keeps; return k ? clamp(((sim.now - i.made) / DAY / k - 1) * 1.2) : 0; };
  reg.action('consume', (p, a, next) => {
    const i = sim.items.get(a.item), t = i && sim.itemTypes.get(i.type); if (!i || !t) return next(); const food = t.gives && /^(food|drink)\./.test(t.concept), qty = Math.min(a.qty ?? 1, i.qty), me = p.id === PLAYER, b = of(p.id);
    if (i.at.in === 'person' && i.at.id !== p.id) return no('not_yours'); if (i.owner !== null && i.owner !== p.id && i.at.in !== 'person') return no('not_yours');
    if (isMedicine(t.concept)) { const right = treat(p.id, t.concept); spend(i, p.id); if (me) tell(right ? T('약을 먹었다. 곧 나아질 것이다.', 'J’ai pris le médicament. Ça va aller mieux.', 'I’ve taken the medicine. It should help.', 'yageul meogeotda') : T('약을 먹었지만 별 차이가 없다.', 'J’ai pris le médicament, mais rien ne change.', 'I took the medicine, but nothing changes.', 'yageul meogeotjiman byeol chaiga eopda'), right ? 'good' : 'plain'); return ok(); }
    if (!food) return next(); const drink = t.concept.startsWith('drink.') || t.tags.includes('drink'), gives = t.gives!, fed = (gives.fed ?? 0) * qty;
    if (me && !drink && p.needs.fed > 0.93) return no('full', T('배가 불러서 더는 못 먹겠다.', 'Je n’ai plus faim du tout.', 'I’m too full to eat.', 'baega bulleoseo deoneun mot meokgetda'));
    const again = b.meals.slice(-3).filter(m => m === t.concept).length, bad = spoiled(i), by: Partial<Needs> = {}; for (const k of Object.keys(gives) as (keyof Needs)[]) by[k] = gives[k]! * qty * (bad ? 1 - bad * 0.6 : 1);
    if (!gives.warmth && (t.tags.includes('warming') || t.tags.includes('hot'))) by.warmth = (by.warmth ?? 0) + (t.tags.includes('warming') ? 0.16 : 0.06) * qty; const over = p.needs.fed + fed - 1.12;
    if (!drink) { by.mood = (by.mood ?? 0) + (again >= 2 ? -0.02 : 0) + (p.likes.includes(t.concept) ? 0.05 : p.dislikes.includes(t.concept) ? -0.04 : 0) + ((p.doing.with?.length ?? 0) > 0 ? 0.04 : 0); if (fed > 0.12) { b.ate = sim.now; b.meals.push(t.concept); if (b.meals.length > 8) b.meals.shift(); by.health = (by.health ?? 0) + (new Set(b.meals).size >= 5 ? 0.006 : 0); } }
    // Coffee holds sleep off and then hands the bill back; a drink is warm at first.
    if (/coffee|latte|espresso|energy_drink/.test(t.concept) || t.tags.includes('caffeine')) { by.rested = Math.min(by.rested ?? 0.05, 0.05) * (1 - b.buzz) ; b.buzz = clamp(b.buzz + 0.55 * qty); }
    if (t.tags.includes('alcohol') || /soju|beer|wine|makgeolli|alcohol|cider|liqueur|pastis/.test(t.concept)) { b.drunk = clamp(b.drunk + (t.tags.includes('strong') || /soju|wine|liqueur/.test(t.concept) ? 0.34 : 0.17) * qty * (p.needs.fed < 0.3 ? 1.35 : 1)); b.peak = Math.max(b.peak, b.drunk); if ((by.mood ?? 0) > 0) by.mood = by.mood! * (1 - b.habit); }
    if (drink) { b.heat = Math.max(0, b.heat - 0.4 * qty); if (t.concept === 'drink.water') { b.peak = Math.max(b.drunk, b.peak - 0.12 * qty); if (b.ills.some(i => i.what === 'body.heatstroke')) treat(p.id, 'drink.water'); } }
    // A meal is eaten sitting down, and takes the time a meal takes: minutes that go by in a few seconds.
    const seat = me && p.place && (drink || fed > 0.1) ? chair(p.place) : null; if (seat) Object.assign(p.pose, seat.pose);
    change(p.id, by); sim.use(i.id, p.id, qty); p.doing = { act: drink ? 'drink' : 'eat', since: sim.now, until: sim.now + (seat ? (drink ? 6 : 9) : drink ? 1.5 : fed > 0.2 ? 4 : 2) * MINUTE, ...(seat ? { furniture: seat.furniture } : {}), ...(p.doing.with ? { with: p.doing.with } : {}) }; sim.bus.emit('body.ate', { who: p.id, what: t.concept, again: again >= 2 });
    if (bad > 0.15 && rng.chance(bad)) { if (me) tell(T('맛이 좀 이상했다.', 'Ça avait un drôle de goût.', 'That tasted a bit off.', 'masi jom isanghaetda'), 'bad'); afflict(p.id, 'body.upset_stomach', 0.3 + bad * 0.6); } else if (over > 0.3 && rng.chance(over)) afflict(p.id, 'body.upset_stomach', 0.4);
    return ok();
  });
  const reachable = (who: PersonId, place: PlaceId | null) => [...sim.items.values()].filter(i => (i.at.in === 'person' && i.at.id === who) || (place && i.at.in === 'place' && i.at.id === place && (i.owner === null || i.owner === who || i.owner === sim.people.get(who)?.household as never)));
  const recipes: HealthService['recipes'] = (who, place) => { const have = reachable(who, place); return RECIPES[sim.city].filter(r => typeOf(r.makes)).map(recipe => { const items: string[] = [], lacks: ConceptId[] = []; for (const c of recipe.needs) { const i = have.find(i => under(sim.itemTypes.get(i.type)?.concept ?? 'item.none', c) && spoiled(i) < 0.5); if (i) items.push(i.id); else lacks.push(c); } return { recipe, items, missing: lacks }; }); };
  reg.action('cook', (p, a, next) => {
    const r = recipes(p.id, a.place).find(x => x.recipe.id === a.recipe); if (!r) return next(); if (r.missing.length) return no('no_ingredients'); if (p.id === PLAYER && of(PLAYER).ills.some(i => severity(i, sim.now) > 0.9)) return no('too_ill');
    for (const id of r.items) spend(sim.items.get(id as Item['id'])!, p.id); const chance = p.id === PLAYER ? 0.72 + skill * 0.28 - (p.needs.rested < 0.1 ? 0.2 : 0) - of(p.id).drunk * 0.3 : 0.97, good = rng.chance(chance), until = sim.now + r.recipe.minutes * MINUTE;
    p.doing = { act: 'cook', since: sim.now, until, furniture: a.at }; const type = typeOf(r.recipe.makes)!, dish = sim.make(type.id, good ? r.recipe.serves : Math.max(1, r.recipe.serves - 1), p.id, { in: 'person', id: p.id }, 'home-cooked'); dish.made = until;
    if (p.id === PLAYER) { skill = clamp(skill + 0.03); sim.skipTo(until); change(PLAYER, { mood: good ? 0.03 : -0.02 }); tell(good ? T(`${type.name.text} 완성.`, `${type.name.text[0].toUpperCase()}${type.name.text.slice(1)} : c’est prêt.`, `The ${bare(type.name.en)} is ready.`) : T('좀 태웠다. 그래도 먹을 만하다.', 'C’est un peu brûlé, mais ça se mange.', 'It’s a little burnt, but edible.', 'jom taewotda. geuraedo meogeul manhada'), good ? 'good' : 'plain'); }
    sim.bus.emit('body.cooked', { who: p.id, recipe: r.recipe.id, good }); return ok();
  });
  const lie = (until: GameTime, q: number, furniture?: string) => { const p = sim.player; night = { from: sim.now, until, quality: q, ward: false }; p.doing = { act: 'sleep', since: sim.now, until, ...(furniture ? { furniture } : {}) }; sim.skipTo(until); };
  /** On a bench or a doorstep, wherever you stand. */
  reg.action('gesture', (p, a, next) => { if (a.what === 'pass_time' && p.id === PLAYER) { if (sim.service('talk').current(PLAYER) || sim.service('move').vehicleOf(PLAYER)) return no('busy'); if (health.asks) sim.bus.emit('body.choose', { kind: 'wait', place: p.place, ...(p.doing.furniture ? { furniture: p.doing.furniture } : {}) }); else sim.act(PLAYER, { do: 'wait', until: until('wait', p.place)[0]?.at ?? sim.now + HOUR }); return ok(); } if (a.what !== 'sleep_rough' || p.id !== PLAYER) return next(); const q = quality(p.place); lie(wakes(q), q); return ok(); });
  /** A bed for the night where one pays for it. Free for a week to somebody the council has sent. */
  const nightly = (place: PlaceId | null): Money => { const k = place && sim.place(place).kind; return sim.now < shelter ? 0 : k === 'hotel' ? (ko ? 38000 : 3400) : k === 'bath' ? (ko ? 11000 : 900) : 0; };
  reg.action('wait', (p, a, next) => { if (p.id !== PLAYER) return next(); const n = ahead(), stop = n && n.at - 40 * MINUTE > sim.now && a.until > n.at - 40 * MINUTE ? n.at - 40 * MINUTE : a.until; const r = next(); if (r.ok && stop < a.until) { sim.skipTo(stop); tell(T(`곧 ${n!.label.text}.`, `Bientôt : ${n!.label.text}.`, `Soon: ${n!.label.en}.`)); } return r; });
  const LASTS: Record<string, number> = { wash: 15, toilet: 4, watch: 60, play: 40, pray: 20 };
  reg.action('use', (p, a, next) => {
    if (p.id !== PLAYER) return next();
    if (a.use === 'sleep') { if (health.asks && a.until === undefined) { sim.bus.emit('body.choose', { kind: 'sleep', place: a.place, furniture: a.furniture }); return ok(); } const q = quality(a.place, a.furniture), until = a.until ?? wakes(q), h = dateOf(sim.now).hours; if (p.needs.rested > 0.92 && a.until === undefined && h > 4 && h < 21) return no('not_tired', T('아직 안 졸리다.', 'Je n’ai pas sommeil.', 'I’m not sleepy.', 'ajik an jollida')); const cost = nightly(a.place); if (cost > p.money) return no('no_money', T(`하룻밤에 ${sim.lang.money(cost)}이다.`, `La nuit coûte ${sim.lang.money(cost)}.`, `A night costs ${sim.lang.money(cost)}.`)); const r = next(); if (!r.ok) return r; if (cost) sim.pay(PLAYER, a.place, cost, 'act.sleep'); lie(until, q, a.furniture); return r; }
    const r = next(); if (!r.ok) return r; const long = LASTS[a.use]; if (long && a.until === undefined) { const until = sim.now + long * MINUTE; p.doing = { act: a.use, since: sim.now, until, furniture: a.furniture }; sim.skipTo(until); } if (a.use === 'wash') of(PLAYER).wet = 0; return r;
  });

  // ---------- company ----------
  reg.on('talk.said', ({ line: l }) => {
    if (l.by !== PLAYER && !l.to.includes(PLAYER)) return; const other = l.by === PLAYER ? l.to[0] : l.by; if (!other || !sim.people.has(other)) return; const h = Math.floor(sim.now / HOUR); if (h !== chatHour) { chatHour = h; spoke = 0; } const o = sim.service('mind').opinion(other, PLAYER), gain = Math.min(0.35 - spoke, 0.012 + 0.03 * Math.max(0, o.like) + 0.02 * o.known); if (gain > 0) { spoke += gain; change(PLAYER, { company: gain, mood: l.by === PLAYER ? 0 : clamp(l.meaning.manner.warmth, -1, 1) * 0.008 }); }
  });
  reg.on('money.moved', e => { if (e.from !== PLAYER || !e.to || !bills.length) return; if (e.why !== 'item.medical_bill') return; let left = e.money; for (const b of bills) { const x = Math.min(left, b.money); b.money -= x; left -= x; } for (const b of bills.filter(b => b.money <= 0)) { const er = sim.service('errands').list().find(x => x.id === `body.${b.id}`); if (er) { er.state = 'done'; for (const s of er.steps) s.done = true; } } bills = bills.filter(b => b.money > 0); });

  // ---------- pharmacist and doctor: they treat what you said, not what you have ----------
  const caring = (who: Person) => { const at = who.place && sim.place(who.place); return at && PLACES_OF_CARE.includes(at.kind) && (who.job ? who.job.place === at.id : sim.isStub('work')) ? at : null; };
  const thing = (concept: ConceptId) => ({ ref: 'kind' as const, concept }), sayTo = (acts: Act[], who: Person): Meaning => meaning(acts, { level: 'polite', courtesy: 0.5, warmth: 0.3 + who.temper.warm * 0.2 });
  const advise = (who: Person, from: Person, words: unknown, talk: { state: Record<string, unknown> } | null): Response | null => {
    const at = caring(who); if (!at || from.id !== PLAYER) return null; const signs = signsIn(words); if (!signs.length) return isVague(words) ? { say: [sayTo([{ act: 'ask', prop: { pred: 'feeling.sick', who: { ref: 'you' } }, seek: 'where' }], who)], do: [] } : null; const real = of(PLAYER).ills.filter(i => severity(i, sim.now) > 0.05), doctor = at.kind !== 'pharmacy';
    let what = guess(signs)!; if (doctor) { const fever = real.find(i => ILLS[i.what].fever > 0.8), felt = real.find(i => ILLS[i.what].signs.some(s => signs.includes(s))); what = fever?.what ?? felt?.what ?? what; }
    if (!doctor && ILLS[what].doctor && ILLS[what].signs.some(s => s === 'body.fever' && signs.includes(s))) return { say: [sayTo([{ act: 'request', prop: { pred: 'act.go', who: { ref: 'you' }, to: thing('place.hospital'), because: { pred: 'body.fever', who: { ref: 'you' } } } }], who)], do: [] };
    const cure = ILLS[what].helps.find(c => c.startsWith('item.') && (doctor || !typeOf(c)?.tags.includes('prescribed')) && typeOf(c)), type = cure && typeOf(cure); if (!type) return { say: [sayTo([{ act: 'request', prop: { pred: 'act.rest', who: { ref: 'you' } } }], who)], do: [] };
    if (doctor) { const cost = fee('doctor') + type.price; if (!sim.pay(PLAYER, at.id, cost, 'act.examine')) return { say: [sayTo([{ act: 'tell', prop: { pred: 'act.cost', what: thing('act.examine'), money: cost } }], who)], do: [] }; sim.make(type.id, 2, PLAYER, { in: 'person', id: PLAYER }); for (const i of real) if (i.what === what) i.mended += i.days * 0.1; tell(T(`진료비와 약값 ${sim.lang.money(cost)}`, `Consultation et médicament : ${sim.lang.money(cost)}`, `Consultation and medicine: ${sim.lang.money(cost)}`)); return { say: [sayTo([{ act: 'tell', prop: { pred: what, who: { ref: 'you' } } }, { act: 'request', prop: { pred: 'act.take', who: { ref: 'you' }, what: thing(type.concept) } }], who)], do: [] }; }
    if (talk) talk.state['body.medicine'] = type.id; return { say: [sayTo([{ act: 'offer', prop: { pred: 'act.give', what: thing(type.concept), to: { ref: 'you' }, money: type.price } }], who)], do: [] };
  };
  for (const k of ['tell', 'report', 'help_me', 'request', 'ask', 'complain'] as const) reg.reaction(k, 45, h => advise(h.who, h.from, h.act, h.talk));
  const sell = (h: { who: Person; from: Person; talk: { state: Record<string, unknown> } | null }): Response | null => { const id = h.talk?.state['body.medicine'] as string | undefined, at = caring(h.who), t = id && sim.itemTypes.get(id); if (!t || !at || h.from.id !== PLAYER) return null; delete h.talk!.state['body.medicine']; if (!sim.pay(PLAYER, at.id, t.price, 'act.buy')) return { say: [sayTo([{ act: 'tell', prop: { pred: 'act.cost', what: thing(t.concept), money: t.price } }], h.who)], do: [] }; const i = sim.make(t.id, 2, h.who.id, { in: 'person', id: h.who.id }); sim.shift(i.id, { in: 'person', id: PLAYER }, h.who.id, undefined, PLAYER); return { say: [sayTo([{ act: 'wish', what: 'feeling.better' }], h.who)], do: [] }; };
  reg.reaction('yes', 45, sell); reg.reaction('accept', 45, sell); reg.reaction('pay', 45, sell);
  const refuse = (h: { who: Person; talk: { state: Record<string, unknown> } | null }): Response | null => { if (!h.talk?.state['body.medicine'] || !caring(h.who)) return null; delete h.talk.state['body.medicine']; return { say: [sayTo([{ act: 'yes' }], h.who)], do: [] }; };
  reg.reaction('no', 45, refuse); reg.reaction('decline', 45, refuse);

  // ---------- things to do here ----------
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  reg.offers(p => {
    if (night || sim.skipping || sim.service('move').vehicleOf(PLAYER)) return []; const n = p.needs, b = of(PLAYER), out: Offer[] = [], here = { x: p.pose.x, y: p.pose.y + 1, z: p.pose.z };
    if ((n.fed < 0.72 || atHand().some(i => i.at.in === 'place')) && n.fed < 0.93 && p.doing.act !== 'eat') { const f = atHand().map(i => ({ i, t: sim.itemTypes.get(i.type)! })).filter(x => (x.t.gives?.fed ?? 0) > 0.03 && x.t.concept.startsWith('food.')).sort((x, y) => Number(y.i.at.in === 'place') - Number(x.i.at.in === 'place') || Number(y.i.type.startsWith('home_')) - Number(x.i.type.startsWith('home_')) || x.t.keeps! - y.t.keeps! || (x.i.id < y.i.id ? -1 : 1))[0]; if (f) out.push({ id: `eat:${f.i.id}`, label: { text: ko ? `${f.t.name.text} 먹기` : `Manger : ${f.t.name.text}`, en: `Eat the ${bare(f.t.name.en)}` }, action: { do: 'consume', item: f.i.id }, at: here, rank: f.i.at.in === 'place' ? 7.5 : /* hot from the stove */ f.i.type.startsWith('home_') && sim.now - f.i.made < HOUR ? 7 : n.fed < 0.35 ? 4 : 0.6 }); }
    if (b.heat > 0.3) { const w = sim.carried(PLAYER).find(i => sim.itemTypes.get(i.type)?.concept.startsWith('drink.') && !tagged(i, 'alcohol')); if (w) out.push({ id: `drink:${w.id}`, label: { text: ko ? `${sim.itemTypes.get(w.type)!.name.text} 마시기` : `Boire : ${sim.itemTypes.get(w.type)!.name.text}`, en: `Drink the ${bare(sim.itemTypes.get(w.type)!.name.en)}` }, action: { do: 'consume', item: w.id }, at: here, rank: 3.5 }); }
    for (const i of b.ills) { if (i.easedUntil > sim.now || severity(i, sim.now) < 0.05) continue; const m = sim.carried(PLAYER).find(x => isMedicine(sim.itemTypes.get(x.type)?.concept ?? 'item.none')); if (m) { const t = sim.itemTypes.get(m.type)!; out.push({ id: `take:${m.id}`, label: { text: ko ? `${t.name.text} 먹기` : `Prendre : ${t.name.text}`, en: `Take the ${bare(t.name.en)}` }, action: { do: 'consume', item: m.id }, at: here, rank: 4.2 }); break; } }
    const at = p.place ? sim.place(p.place) : null;
    if (at && /^(cafe|bar|restaurant)$/.test(at.kind)) { const w = atHand().find(i => sim.now - i.made < 2 * HOUR && sim.itemTypes.get(i.type)?.concept.startsWith('drink.')); if (w && !out.some(o => o.id === `drink:${w.id}`)) { const t = sim.itemTypes.get(w.type)!; out.push({ id: `drink:${w.id}`, label: { text: ko ? `${t.name.text} 마시기` : `Boire : ${t.name.text}`, en: `Drink the ${bare(t.name.en)}` }, action: { do: 'consume', item: w.id }, at: here, rank: w.at.in === 'place' ? 7.4 : 3.6 }); } }
    if (at && at.kind === 'hospital' && bills.length) { const sum = Math.min(p.money, bills[0].plan ? Math.min(bills[0].plan, bills[0].money) : bills[0].money); if (sum > 0) out.push({ id: 'pay:hospital', label: T(`병원비 ${sim.lang.money(sum)} 내기`, `Payer la facture : ${sim.lang.money(sum)}`, 'Pay the hospital'), action: { do: 'pay', to: at.id, money: sum, why: 'item.medical_bill' }, at: here, rank: 6 }); }
    const inside = p.place && at?.building ? sim.service('interiors').of(p.place) : null, bl = at?.building ? sim.plan.buildings.get(at.building) : null;
    /* Through a wall nothing can be reached. */ const mine_ = inside && bl ? ((x: number, z: number) => { const s = Math.sin(bl.yaw), c = Math.cos(bl.yaw), dx = x - bl.x, dz = z - bl.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; })(p.pose.x, p.pose.z) : null, roomOf = (q: { x: number; z: number }) => inside!.rooms.find(r => q.x >= r.x0 - 0.05 && q.x <= r.x1 + 0.05 && q.z >= r.z0 - 0.05 && q.z <= r.z1 + 0.05)?.id;
    if (inside && bl) for (const f of inside.furniture) {
      if (inside.rooms.length > 1 && roomOf(mine_!) !== roomOf(f)) continue;
      const s = Math.sin(bl.yaw), c = Math.cos(bl.yaw), wx = bl.x + f.x * c + f.z * s, wz = bl.z - f.x * s + f.z * c; if (Math.hypot(wx - p.pose.x, wz - p.pose.z) > 1.3 + Math.max(f.w, f.d) / 2) continue; const spot = { x: wx, y: inside.floorY + f.y + f.h, z: wz }, mine = at!.kind !== 'home' || sim.households.get(p.household!)?.home === at!.id;
      if (f.uses.includes('sleep') && mine && at!.kind !== 'hospital' && (n.rested < 0.9 || dateOf(sim.now).hour >= 21 || dateOf(sim.now).hour < 5)) { const w = dateOf(wakes(quality(p.place, f.id))), cost = nightly(at!.id); out.push({ id: `sleep:${f.id}`, label: { text: `${ko ? '자기' : 'Dormir'}${cost ? ` (${sim.lang.money(cost)})` : ''}`, en: health.asks ? `Lie down and sleep${cost ? `, ${sim.lang.money(cost)} a night` : ''}` : `Sleep until about ${w.hour}:${String(w.minute).padStart(2, '0')}`, ...(ko ? { say: 'jagi' } : {}) }, action: { do: 'use', place: at!.id, furniture: f.id, use: 'sleep' }, at: spot, rank: n.rested < 0.35 ? 5.5 : 1.5 }); }
      if (f.uses.includes('wash') && !/^(sink|basin)$/.test(f.kind) && mine && n.clean < 0.7) out.push({ id: `wash:${f.id}`, label: { text: ko ? '씻기' : 'Se laver', en: 'Wash', ...(ko ? { say: 'ssitgi' } : {}) }, action: { do: 'use', place: at!.id, furniture: f.id, use: 'wash' }, at: spot, rank: n.clean < 0.35 ? 4 : 1.6 });
    }
    // Sitting somewhere, or at home: time can be let go by.
    if (!sim.skipping && ((p.doing.furniture && ['sit', 'eat', 'drink', 'watch'].includes(p.doing.act)) || (at && ['park', 'square', 'station', 'library'].includes(at.kind)) || (at?.kind === 'home' && sim.households.get(p.household!)?.home === at.id))) out.push({ id: 'pass', label: T('시간 보내기', 'Laisser passer le temps', 'Pass the time'), action: { do: 'gesture', what: 'pass_time' }, at: here, rank: p.doing.furniture ? 2.6 : 0.4 });
    // No bed anywhere: a doorstep will do, badly.
    if (n.rested < 0.1 && !out.some(o => o.id.startsWith('sleep:')) && (!at || !['home', 'hospital', 'bank', 'police'].includes(at.kind)) && !at?.building) out.push({ id: 'rough', label: T('아무 데서나 눈 붙이기', 'Dormir dehors', 'Sleep rough, badly', 'amu deseona nun buchigi'), action: { do: 'gesture', what: 'sleep_rough' }, at: here, rank: 0.5 });
    return out;
  });

  const health: HealthService = {
    state: of, feelings: who => { const p = sim.person(who), a = around(p); return feelings(sim, p, of(who), { feels: health.feels(who), out: a.out }); }, afflict, treat, severity: illness, contagious, air: t => air(t ?? sim.now),
    until, asks: false,
    feels: who => around(sim.person(who)).temp - (bodies.get(who)?.wet ?? 0) * 5, alarm: t => void (alarm = t), wakes: (place, f) => wakes(quality(place, f)), sleeping: () => (night ? { from: night.from, until: night.until, quality: night.quality, ward: night.ward } : null), insured, bills: () => bills, recipes,
  };
  reg.service('health', health);
  /** Follows from what the player is doing, so a loaded meal goes on at the same pace. */
  const pace = () => { const d = sim.player.doing; sim.pace('meal', d.furniture && /^(eat|drink)$/.test(d.act) && d.until !== undefined && d.until > sim.now ? 75 : null); };
  reg.system({ id: 'body', order: 200, step: pace, minute, /* Whoever closed the page asleep is still asleep, and the night goes on at the pace of a night. */ loaded() { if (night && sim.player.doing.act === 'sleep' && night.until > sim.now) sim.skipTo(night.until); }, hour: spread, day: settle, init() { const known = new Set([...sim.itemTypes.values()].flatMap(t => [t.concept, t.id])); reg.items(foods(sim.city).filter(f => !known.has(f.concept) && !known.has(f.id))); arrived = sim.now; of(PLAYER); },
    save: () => ({ bodies: [...bodies], opened: [...opened], night, alarm, bills, arrived, skill, spoke, chatHour, said: [...said], saidAt, fell, shelter, rng: rng.state }) as unknown as Json,
    load(d) { const s = d as unknown as { bodies: [PersonId, BodyState][]; opened: [string, number][]; night: typeof night; alarm: typeof alarm; bills: Bill[]; arrived: number; skill: number; spoke: number; chatHour: number; said: [string, number][]; saidAt: number; fell?: number[]; shelter?: number; rng: number[] }; fell = s.fell ?? []; shelter = s.shelter ?? 0; bodies.clear(); for (const [k, v] of s.bodies) bodies.set(k, v); opened.clear(); for (const [k, v] of s.opened) opened.set(k, v); ({ night, alarm, bills, arrived, skill, spoke, chatHour, saidAt } = s); said.clear(); for (const [k, v] of s.said) said.set(k, v); rng.state = s.rng; coat.at = -1; } });
} });
export type { Action, Prop, Recipe, Sim };
