import { clamp, DAY, dist, Rng, YEAR, type ConceptId, type HouseholdId, type Person, type PersonId, type Place, type PlaceId } from '../../core';
import { familyName, fullName, type Origin, type Sex } from './names';
import { roleOf, RUN } from './jobs';
import { yearOf, type Town } from './town';

/** About how many people live here. The town has far more rooms than that: some windows stay dark. */
export const PEOPLE = 1000;
interface Draft { sex: Sex; age: number; fam: string; giv: string; latin: string; origin: Origin; here: boolean; parents: Draft[]; kids: Draft[]; mate: Draft | null; wed: boolean; id: PersonId; home: number; elsewhere: { rel: 'parent' | 'child' | 'sibling'; sex: Sex; given: string }[] }

const QUARTERS: Record<'ko' | 'fr', Record<string, [string, number][]>> = {
  ko: { old: [['seongan', 4], ['solgogae', 4], ['naru', 2.5], ['saeteo', 1.5], ['gaetbeol', 0.8], ['baetmeori', 1.5]], family: [['saeteo', 6], ['naru', 1.6], ['seongan', 1.8], ['baetmeori', 1.4], ['solgogae', 1], ['yeokjeon', 0.7]], young: [['yeokjeon', 5], ['solgogae', 2], ['naru', 2], ['saeteo', 1], ['seongan', 1]] },
  fr: { old: [['vieilleville', 2.5], ['saintloup', 3], ['bellevue', 2], ['halles', 2], ['cote', 1.5], ['tanneurs', 1], ['hautport', 4], ['mont', 2], ['bains', 3], ['vieuxport', 1.5], ['pins', 1.5]], family: [['bellevue', 4], ['saintloup', 4], ['halles', 1.6], ['cote', 1.2], ['vieilleville', 1.2], ['tanneurs', 1.4], ['pins', 5], ['hautport', 2.4], ['bains', 1.8], ['vieuxport', 1.4], ['mont', 1]], young: [['gare', 4], ['tanneurs', 3], ['vieilleville', 3], ['halles', 2], ['bellevue', 1], ['vieuxport', 4], ['hautport', 2], ['bains', 1]] },
};
const CITIES = { ko: ['서울', '부산', '대구', '인천', '울산', '광주'], fr: ['Paris', 'Lyon', 'Dijon', 'Nantes', 'Lille', 'Toulouse'] };
const LIKES: Record<'ko' | 'fr', ConceptId[]> = {
  ko: ['food.kimchi_stew', 'food.gimbap', 'food.tteokbokki', 'food.raw_fish', 'food.cold_noodles', 'food.fried_chicken', 'food.rice_cake', 'food.persimmon', 'drink.coffee', 'drink.barley_tea', 'drink.beer', 'drink.makgeolli', 'act.hike', 'act.fish', 'act.sing', 'act.read', 'act.cook', 'act.swim', 'act.garden', 'act.draw', 'topic.baseball', 'topic.football', 'topic.film', 'topic.history', 'topic.music', 'topic.cats', 'topic.sea', 'topic.cars'],
  fr: ['food.cheese', 'food.croissant', 'food.couscous', 'food.pot_au_feu', 'food.apple_tart', 'food.oysters', 'food.crepe', 'food.chocolate', 'drink.coffee', 'drink.wine', 'drink.tea', 'drink.beer', 'act.hike', 'act.fish', 'act.sing', 'act.read', 'act.cook', 'act.cycle', 'act.garden', 'act.draw', 'topic.rugby', 'topic.football', 'topic.film', 'topic.history', 'topic.music', 'topic.dogs', 'topic.politics', 'topic.wine'],
};

/** Families first, from the grandparents down, then marriages between them, then homes, work and friends. */
export function populate(town: Town, rng: Rng): void {
  const { sim, ko } = town, lang = sim.plan.lang, year = yearOf(sim.now), all: Draft[] = [], houses: { who: Draft[]; type: 'old' | 'family' | 'young'; near?: Draft }[] = [];
  const origins: [Origin, number][] = ko ? [['local', 94], ['vietnam', 2.6], ['indonesia', 1.4], ['uzbekistan', 0.9], ['philippines', 1.1]] : [['local', 74], ['maghreb', 11], ['westafrica', 5.5], ['portugal', 5], ['vietnam', 2], ['poland', 2.5]];
  const from = () => rng.weighted(origins, o => o[1])[0];
  const make = (sex: Sex, age: number, origin: Origin, here: boolean, o: { fam?: string; avoid?: Set<string> } = {}): Draft => { const fam = o.fam ?? familyName(lang, origin, rng), n = fullName(lang, sex, Math.floor(year - age), fam, origin, here, rng, o.avoid); const d: Draft = { sex, age, fam: n.family, giv: n.given, latin: n.latin, origin, here, parents: [], kids: [], mate: null, wed: false, id: 'p:', home: -1, elsewhere: [] }; return d; };
  const sexed = (): Sex => (rng.chance(0.5) ? 'f' : 'm'), wedChance = (a: number) => (ko ? clamp((a - 24) / 16) * 0.84 : clamp((a - 20) / 13) * 0.76);
  /** Children of a couple or of one parent; the age of the mother decides. Those grown up and gone are only spoken of. */
  const children = (mum: Draft, dad: Draft | null, count: number): Draft[] => {
    const top = Math.min(mum.age - (mum.age > 60 ? 21 : ko ? 25 : 23), mum.age), low = Math.max(0.1, mum.age - 42), out: Draft[] = []; if (top < 0.2) return out; const lead = dad ?? mum, avoid = new Set<string>(); let a = top - Math.abs(rng.normal(0, ko ? 4 : 3.5));
    for (let i = 0; i < count && a >= low; i++) { const c = make(sexed(), Math.max(0.1, a), lead.origin !== 'local' && lead.here === false ? lead.origin : lead.origin, true, { fam: lead.fam || undefined, avoid }); c.parents = dad ? [mum, dad] : [mum]; out.push(c); a -= rng.range(1.6, 4.8); } return out;
  };
  /** Children born here to foreign residents of Yunpo take Korean given names and a family name of either parent. */
  const wedChildren = (a: Draft, b: Draft, n: number) => { const mum = a.sex === 'f' ? a : b, dad = mum === a ? b : a, lead = ko && !dad.fam ? mum.fam ? mum : null : dad; const l = children(mum, dad, n); if (ko) for (const c of l) { if (lead && lead.fam.length > 1) { const x = fullName(lang, c.sex, Math.floor(year - c.age), mum.origin === 'local' ? mum.fam : familyName(lang, 'local', rng), 'local', true, rng); c.fam = x.family; c.giv = x.given; c.latin = x.latin; } } for (const p of [a, b]) p.kids = l; return l; };
  const adults: Draft[] = [];
  const keep = (d: Draft) => { if (!all.includes(d)) all.push(d); };
  const marry = (a: Draft, b: Draft) => { a.mate = b; b.mate = a; a.wed = b.wed = ko ? !rng.chance(0.04) : rng.chance(a.age > 55 ? 0.93 : 0.58); if (!ko && a.wed && a.sex !== b.sex) { const w = a.sex === 'f' ? a : b, h = w === a ? b : a; if (rng.chance(w.age > 50 ? 0.95 : 0.6)) { w.fam = h.fam; w.latin = `${w.giv} ${w.fam}`; } } };

  // Grandparents and their children
  while (all.length + adults.length < PEOPLE * 0.46) {
    const origin = from(), here = origin === 'local' && rng.chance(0.75), m = make('m', clamp(rng.normal(70, 7.5), 58, 92), origin, here), w = make('f', clamp(m.age - rng.range(-1, 6), 56, 94), ko && origin !== 'local' ? 'local' : origin, here); marry(m, w); m.wed = w.wed = true;
    const root = rng.chance(clamp((m.age - 66) / 34)) ? [w] : rng.chance(clamp((w.age - 74) / 40)) ? [m] : [m, w], kids = children(w, m, rng.weighted([1, 2, 3, 4], n => (ko ? [2, 5, 3, 1.4] : [2.4, 4.5, 3, 1.2])[n - 1])); if (root.length === 1) m.mate = w.mate = null;
    root.forEach(keep); const home: Draft[] = [...root]; for (const r of root) r.kids = [];
    for (const k of kids) {
      k.parents = root; const grown = k.age > 24; if (grown && rng.chance(0.4)) { for (const r of root) r.elsewhere.push({ rel: 'child', sex: k.sex, given: k.giv }); continue; }
      for (const r of root) r.kids.push(k); if (!grown) { keep(k); home.push(k); } else adults.push(k);
    }
    houses.push({ who: home, type: 'old' });
  }
  // Marriages, a good part of them between families of the town
  rng.shuffle(adults); const single = new Set(adults), couples: [Draft, Draft][] = [];
  for (const a of adults) {
    if (!single.has(a)) continue; single.delete(a); keep(a); if (!rng.chance(wedChance(a.age))) { single.add(a); continue; } const same = rng.chance(ko ? 0.012 : 0.04);
    const b = [...single].find(b => b !== a && (b.sex === a.sex) === same && b.fam !== a.fam && !b.parents.some(p => a.parents.includes(p)) && Math.abs(b.age - a.age - (a.sex === 'm' ? -2 : 2)) < 5 && rng.chance(0.55));
    const c = b ?? make(same ? a.sex : a.sex === 'f' ? 'm' : 'f', clamp(a.age + (a.sex === 'f' ? 2 : -2) + rng.normal(0, 2.4), 22, 70), ko ? (rng.chance(0.09) ? rng.pick(['vietnam', 'philippines', 'uzbekistan'] as Origin[]) : 'local') : rng.chance(0.65) ? a.origin : from(), rng.chance(0.4)); single.delete(c); keep(c); marry(a, c); if (same && ko) a.wed = c.wed = false; if (!b) c.elsewhere.push({ rel: 'parent', sex: 'f', given: '' }); couples.push([a, c]);
  }
  // Couples and people alone who came by themselves
  const pairs = Math.round(PEOPLE * (ko ? 0.075 : 0.07));
  for (let i = 0; i < pairs; i++) { const o = from(), a = make('m', clamp(rng.normal(40, 9), 25, 64), o, false), b = make('f', clamp(a.age - rng.range(-2, 5), 24, 62), o, false); marry(a, b); [a, b].forEach(keep); couples.push([a, b]); }
  for (const [a, b] of couples) {
    const kids = a.sex === b.sex ? [] : wedChildren(a, b, rng.weighted([0, 1, 2, 3], n => (ko ? [1.4, 3.6, 4.4, 1] : [1.2, 2.4, 4.6, 2.2])[n])), stay = kids.filter(k => k.age < (ko ? 24 : 20) || rng.chance(ko ? 0.35 : 0.12)); for (const k of kids) if (stay.includes(k)) keep(k); else for (const p of [a, b]) { p.elsewhere.push({ rel: 'child', sex: k.sex, given: k.giv }); } a.kids = b.kids = stay;
    const elder = [a, b].flatMap(x => x.parents).filter((p, _, l) => l.length && p.home === -1), alone = houses.find(h => h.type === 'old' && elder.includes(h.who[0])); // Three generations under one roof
    const together = alone && rng.chance(ko ? (alone.who.length === 1 ? 0.3 : 0.12) : alone.who.length === 1 ? 0.05 : 0.01); if (together) { alone.who.push(a, b, ...stay); alone.type = 'family'; } else houses.push({ who: [a, b, ...stay], type: stay.length || a.age > 42 ? 'family' : 'young', near: elder[0] });
  }
  for (const s of single) { const parent = houses.find(h => h.who.some(x => s.parents.includes(x))); if (parent && rng.chance(ko ? (s.age < 34 ? 0.62 : 0.3) : s.age < 27 ? 0.42 : 0.05)) parent.who.push(s); else if (s.age > 31 && rng.chance(0.24)) { const kids = s.sex === 'f' ? children(s, null, rng.int(1, 2)).filter(k => k.age < 20) : []; s.kids = kids; kids.forEach(keep); houses.push({ who: [s, ...kids], type: kids.length ? 'family' : 'young', near: s.parents[0] }); } else houses.push({ who: [s], type: 'young', near: s.parents[0] }); }
  while (all.length < PEOPLE) { const n = rng.weighted([1, 2, 3], k => [6, 2, 0.8][k - 1]), o = from(), base = rng.range(20, 45), l = Array.from({ length: n }, () => make(sexed(), clamp(base + rng.normal(0, 3), 19, 60), o, false)); l.forEach(keep); houses.push({ who: l, type: 'young' }); }

  // Records
  all.forEach((d, i) => { d.id = `p:${i + 1}`; }); const r2 = rng.fork('selves');
  for (const d of all) {
    const g = () => clamp(r2.normal(0, 0.45), -1, 1), a = d.age, likes = r2.shuffle([...LIKES[lang]]).filter(l => a > 19 || !/beer|wine|makgeolli/.test(l)), foreign = !d.here && d.origin !== 'local', en = clamp((a < 12 ? 0.05 : a < 35 ? 0.5 : a < 50 ? 0.32 : 0.12) + r2.normal(0, 0.15), 0, 0.95);
    const p: Person = { id: d.id, name: { family: d.fam, given: d.giv, latin: d.latin }, sex: d.sex, born: Math.floor(sim.now - a * YEAR), look: r2.int(1, 1e9), temper: { warm: g(), calm: clamp(g() + (a - 40) / 150, -1, 1), formal: clamp(g() + (a - 40) / 90, -1, 1), curious: clamp(g() - (a - 40) / 160, -1, 1), proud: g(), thrifty: clamp(g() + (a - 45) / 120, -1, 1) }, household: null, job: null, needs: { fed: r2.range(0.6, 0.95), rested: r2.range(0.7, 0.95), health: clamp(1 - Math.max(0, a - 55) * 0.008 - r2.next() * 0.08), mood: r2.range(0.5, 0.85), warmth: 0.9, clean: r2.range(0.7, 0.95), company: r2.range(0.5, 0.9) }, money: a < 16 ? 0 : Math.round(r2.range(0.3, 2.2) * (ko ? 90000 : 9000)), pose: { x: 0, y: 0, z: 0, yaw: r2.range(0, 6.28) }, place: null, floor: 0, doing: { act: 'stand', since: sim.now }, speaks: { [lang]: a < 6 ? clamp(a / 7, 0, 1) : foreign ? r2.range(0.45, 0.92) : 1, en }, likes: likes.slice(0, 4), dislikes: likes.slice(4, 6) };
    sim.people.set(p.id, p); town.origins.set(p.id, [d.origin, d.here]); if (d.elsewhere.length) town.apart.set(p.id, d.elsewhere.map(e => ({ rel: e.rel, sex: e.sex, given: e.given || fullName(lang, e.sex, Math.floor(year - d.age - 29), d.fam, d.origin, d.here, r2).given, city: r2.pick(CITIES[lang]) })));
  }
  // Blood and marriage
  const B = town.bonds, was = (y: number) => Math.floor(sim.now - y * YEAR);
  for (const d of all) {
    if (d.mate && d.id < d.mate.id) B.tie(d.id, d.mate.id, d.wed ? 'spouse' : 'partner', was(clamp(Math.min(d.age, d.mate.age) - 27, 0.3, 60)));
    for (const p of d.parents) if (p.id !== 'p:') { B.tie(p.id, d.id, 'parent', was(d.age)); for (const g of p.parents) if (g.id !== 'p:') B.tie(g.id, d.id, 'grandparent', was(d.age)); for (const s of p.kids) if (s !== d && s.id !== 'p:') B.tie(s.id, d.id, 'sibling', was(Math.min(s.age, d.age))); }
  }
  house(town, houses.map(h => ({ who: h.who.map(w => w.id), type: h.type, near: h.near && h.near.id !== 'p:' ? h.near.id : undefined })), rng.fork('homes')); employ(town, rng.fork('work')); befriend(town, rng.fork('friends'));
}

function house(town: Town, houses: { who: PersonId[]; type: 'old' | 'family' | 'young'; near?: PersonId }[], rng: Rng): void {
  const { sim } = town, here = new Set(sim.plan.brief.quarters.map(q => q.id)), all = QUARTERS[sim.plan.lang], table = { old: all.old.filter(q => here.has(q[0])), family: all.family.filter(q => here.has(q[0])), young: all.young.filter(q => here.has(q[0])) }, free = new Map<string, Place[]>();
  // Lit houses next to each other: whole buildings fill before the next one opens.
  const buildings = rng.shuffle([...sim.plan.buildings.values()]); for (const b of buildings) for (const id of b.places) { const p = sim.place(id); if (p.kind === 'home' && !rng.chance(0.22)) { let l = free.get(p.quarter); if (!l) free.set(p.quarter, (l = [])); l.push(p); } }
  const landlords = [...sim.people.values()].filter(p => { const a = town.age(p); return a > 48 && a < 80; }).filter((_, i) => i % 9 === 0); let n = 0;
  for (const h of houses.sort((a, b) => b.who.length - a.who.length)) {
    const near = h.near && sim.people.get(h.near)?.household, close = near && rng.chance(0.4) ? sim.place(sim.households.get(near)!.home!).quarter : null; let home: Place | undefined;
    for (let k = 0; k < 14 && !home; k++) { const q = k === 0 && close ? close : rng.weighted(table[h.type as 'old' | 'family' | 'young'], x => x[1])[0], l = free.get(q); if (!l?.length) continue; const need = k > 9 ? 1 : Math.min(h.who.length, 6), i = l.findIndex(p => p.capacity >= need); if (i >= 0) home = l.splice(i, 1)[0]; }
    home ??= [...free.values()].flat()[0]; if (home) { const l = free.get(home.quarter)!, i = l.indexOf(home); if (i >= 0) l.splice(i, 1); }
    const id: HouseholdId = `h:${++n}`, owns = !home || rng.chance(h.type === 'old' ? 0.72 : h.type === 'family' ? 0.5 : 0.1), head = sim.person(h.who[0]), born = town.age(head);
    sim.households.set(id, { id, home: home?.id ?? null, members: h.who, rent: owns ? 0 : town.rentFor(home!.id), rentTo: owns ? null : rng.pick(landlords)?.id ?? null, money: Math.round(rng.range(2, 14) * (town.ko ? 100000 : 11000) * clamp(born / 40, 0.5, 1.8)), paidUntil: sim.now + rng.int(1, 6) * DAY }); for (const w of h.who) sim.person(w).household = id;
  }
}

/** How well a person suits a post; negative rules them out. */
export function fit(town: Town, p: Person, place: PlaceId, role: ConceptId, rng: Rng): number {
  const r = roleOf(role), a = town.age(p); if (a < r.from || a > r.to) return -1; const bright = schooling(p); if (bright < r.school) return -1; const [, here] = town.origins.get(p.id) ?? ['local', true];
  let s = 1 + rng.next() * 0.5 + bright * (r.school === bright ? 0.5 : -0.25) - dist(town.spot(place), town.spot(town.homeOf(p) ?? place)) / 700; if (town.homeOf(p) && sim(town).place(town.homeOf(p)!).building === sim(town).place(place).building) s += 1; if (r.head) s += clamp((a - 35) / 40) * 0.5; if ((role === 'job.mayor' || role === 'job.principal' || role === 'job.monk') && !here) s -= 0.7; return s;
}
const sim = (t: Town) => t.sim;
/** 0 none .. 3 degree; fixed for a person, whatever they later do. */
export function schooling(p: Person): number { const x = (Math.imul(p.look, 2654435761) >>> 0) / 4294967296; return x < 0.2 ? 0 : x < 0.5 ? 1 : x < 0.72 ? 2 : 3; }

function employ(town: Town, rng: Rng): void {
  const { sim } = town, posts = [...town.posts].flatMap(([place, roles]) => { const head = roles.findIndex(r => roleOf(r).head), k = head < 0 ? 0 : head, big = ['school', 'hospital', 'station', 'cityhall', 'market', 'port', 'factory', 'nursery', 'police'].includes(sim.place(place).kind); return roles.map((role, i) => ({ place, role, rank: i === k ? 0 : big ? 1 + i * 0.01 : 2 + i, head: i === k && (!!roleOf(role).head || RUN.has(sim.place(place).kind)) })); });
  // A handful of shopfronts stand empty: somebody could open something there.
  const shut = new Set(rng.shuffle([...town.posts.keys()].filter(id => ['cafe', 'restaurant', 'bakery', 'grocer', 'florist', 'books', 'clothes', 'hardware'].includes(sim.place(id).kind))).slice(0, 7)); town.shut = shut;
  rng.shuffle(posts).sort((a, b) => a.rank - b.rank); const seekers = rng.shuffle([...sim.people.values()].filter(p => { const a = town.age(p); if (p.id === 'p:player' || a < 18.6 || a > 78) return false; const baby = town.children(p.id).some(c => town.age(sim.person(c)) < 1.2); return rng.chance(a < 23 ? 0.5 : a < 60 ? (baby && p.sex === 'f' ? 0.4 : 0.86) : a < 66 ? 0.6 : 0.22); })), free = new Set(seekers);
  const wagePlus = () => rng.range(0.98, 1.12), round = (n: number) => (town.ko ? Math.round(n / 100) * 100 : Math.round(n / 5) * 5);
  const take = (p: Person, place: PlaceId, role: ConceptId) => { free.delete(p); const r = roleOf(role); town.staffing++; p.job = { place, role, shifts: [], wage: Math.max(town.ko && r.won ? 10320 : 0, round(town.wage(role) * wagePlus())), since: Math.floor(sim.now - rng.next() * clamp(town.age(p) - r.from, 0.2, 25) * YEAR) }; };
  for (const q of posts) {
    if (!free.size) break; if (shut.has(q.place)) continue; const owner = town.heads.get(q.place); let best: Person | null = null, top = 0; if (q.rank > 0 && rng.chance(0.05)) continue; // A few posts stay empty: somebody may want them.
    if (owner && q.rank >= 2) for (const k of [town.mate(owner), ...town.children(owner)]) { const p = k && sim.people.get(k); if (p && free.has(p) && roleOf(q.role).from <= town.age(p) && rng.chance(0.55)) { best = p; break; } }
    if (!best) { const list = [...free]; for (let i = 0; i < 40; i++) { const p = list[(i * 7 + Math.floor(rng.next() * list.length)) % list.length], s = fit(town, p, q.place, q.role, rng); if (s > top) { top = s; best = p; } } if (!best) for (const p of list) { const s = fit(town, p, q.place, q.role, rng); if (s > top) { top = s; best = p; } } }
    if (best) { take(best, q.place, q.role); if (q.head) town.heads.set(q.place, best.id); }
  }
  for (const place of town.posts.keys()) { const l = town.holders(place), head = town.heads.get(place); town.rota(place); workTies(town, l, head ?? null, rng); const want = [...town.posts.get(place)!]; for (const p of l) { const i = want.indexOf(p.job!.role); if (i >= 0) want.splice(i, 1); } for (const role of want) if (l.length) town.empty.push({ place, role, since: sim.now - rng.int(0, 9) * DAY }); }
}
/** Colleagues who really share the work; in a large house, not everybody knows everybody. */
export function workTies(town: Town, l: Person[], head: PersonId | null, rng: Rng, only?: PersonId): void {
  const kin = (a: PersonId, b: PersonId) => town.bonds.of(a).some(x => x.b === b && ['spouse', 'partner', 'parent', 'child', 'sibling'].includes(x.kind));
  l.forEach((a, i) => l.forEach((b, j) => { if (j <= i || kin(a.id, b.id) || (only && a.id !== only && b.id !== only)) return; if (head === a.id || head === b.id) town.bond(head, head === a.id ? b.id : a.id, 'boss', Math.max(a.job?.since ?? 0, b.job?.since ?? 0)); else if (l.length <= 6 || a.job?.role === b.job?.role && rng.chance(0.6) || rng.chance(0.18)) town.bond(a.id, b.id, 'colleague', Math.max(a.job?.since ?? 0, b.job?.since ?? 0)); }));
}
interface Lit { id: HouseholdId; building?: string; at: { x: number; z: number }; adults: PersonId[] }
const lit = (town: Town): Lit[] => [...town.sim.households.values()].flatMap(o => (o.home ? [{ id: o.id, building: town.sim.place(o.home).building, at: town.spot(o.home), adults: o.members.slice(0, 2).filter(m => town.age(town.sim.person(m)) >= 16) }] : []));
/** Ties someone to the grown-ups next door: the same building, and up to two houses within a few steps. */
export function neighbours(town: Town, id: PersonId, homes = lit(town)): void {
  const p = town.sim.person(id), h = town.homeOf(p); if (!h || (id !== 'p:player' && town.age(p) < 16)) return;
  const b = town.sim.place(h).building, at = town.spot(h), known = new Set(town.bonds.of(id).map(x => x.b)); let far = 0;
  // The stairwell, then the two nearest doors; for the player, who needs somebody next door, a little further if the street is empty.
  const reach = id === 'p:player' ? 48 : 16, near = homes.filter(o => o.id !== p.household).map(o => ({ o, same: o.building === b, d: Math.abs(o.at.x - at.x) > reach || Math.abs(o.at.z - at.z) > reach ? 1e9 : dist(o.at, at) })).filter(x => x.same || x.d <= reach); if (id === 'p:player') near.sort((x, y) => x.d - y.d || (x.o.id < y.o.id ? -1 : 1));
  for (const { o, same } of near) {
    if (!same && far > 1) continue; if (!same) far++;
    for (const m of o.adults) if (!known.has(m)) { known.add(m); town.bond(id, m, 'neighbour'); }
  }
}

function befriend(town: Town, rng: Rng): void {
  const { sim } = town, l = town.living(), T = sim.now, at = new Map(l.map(p => [p.id, town.spot(town.homeOf(p) ?? sim.plan.places.keys().next().value!)]));
  const homes = lit(town); for (const p of l) neighbours(town, p.id, homes);
  const pupils = l.filter(p => town.age(p) >= 5 && town.age(p) < 18.6); for (const p of pupils) for (const q of pupils) if (p.id < q.id && Math.abs(town.age(p) - town.age(q)) < 0.7 && rng.chance(0.45)) town.bond(p.id, q.id, 'classmate', Math.floor(T - rng.range(0.3, 3) * YEAR));
  const natives = l.filter(p => town.age(p) >= 18.6 && town.origins.get(p.id)![1]); for (const p of natives) { const y = natives.filter(q => q !== p && Math.abs(town.age(p) - town.age(q)) < 0.8); for (const q of rng.shuffle(y).slice(0, 2)) if (!town.bonds.of(p.id).some(b => b.b === q.id)) town.bond(p.id, q.id, 'classmate', Math.floor(T - (town.age(p) - 10) * YEAR)); }
  for (const p of l) {
    const a = town.age(p); if (a < 6) continue; const want = a < 18 ? 2 : rng.weighted([0, 1, 2, 3, 4], n => [0.5, 2, 3, 2, 1][n] * (1 + p.temper.warm * (n - 2) * 0.2)); let have = town.bonds.who(p.id, 'friend').length; const known = new Map(town.bonds.of(p.id).map(b => [b.b, b.kind])), close = ['spouse', 'partner', 'parent', 'child', 'sibling'], span = Math.max(1.5, a * 0.16) * YEAR, score = l.filter(q => q !== p && Math.abs(q.born - p.born) < span && !close.includes(known.get(q.id) ?? ''));
    const rated = score.map(q => ({ q, s: q.likes.filter(x => p.likes.includes(x)).length * 0.5 + (known.has(q.id) ? 1.6 : 0) - dist(at.get(p.id)!, at.get(q.id)!) / 400 + rng.next() * 1.3 })).sort((x, y) => y.s - x.s); for (const { q } of rated.slice(0, Math.max(0, want - have))) { town.bond(p.id, q.id, 'friend', Math.floor(T - rng.range(0.2, clamp(a / 3, 1, 20)) * YEAR)); have++; }
  }
  // A few who used to be together, and still meet at the market.
  const free = l.filter(p => { const a = town.age(p); return a > 24 && a < 60 && !town.mate(p.id); }); for (let i = 0; i + 1 < free.length && i < 24; i += 2) { const [a, b] = [free[i], free.find(q => q.sex !== free[i].sex && q !== free[i] && Math.abs(town.age(q) - town.age(free[i])) < 6 && !town.bonds.of(free[i].id).some(x => x.b === q.id))]; if (b) town.bond(a.id, b.id, 'ex', Math.floor(T - rng.range(1, 6) * YEAR)); }
}
