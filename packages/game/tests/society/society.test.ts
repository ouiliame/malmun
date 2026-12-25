import { beforeAll, describe, expect, it } from 'vitest';
import { DAY, HOUR, PLAYER, Sim, type CityId, type Person } from '../../src/core';
import gazetteer from '../../src/places/gazetteer/index'; import streets from '../../src/world/streets/index'; import society from '../../src/people/society/index';
import { romanize } from '../../src/people/society/names'; import { shiftsFor } from '../../src/people/society/jobs';

const mods = [gazetteer, streets, society], make = (c: CityId, seed = 'one') => new Sim(c, seed, mods);
describe.each([['yunpo', 'one'], ['clervanne', 'one'], ['clervanne', 'salvane~one']] as [CityId, string][])('%s %s', (city, seed) => {
  let sim: Sim, folk: Person[]; const T = () => sim.service('town'), S = () => sim.service('society'), age = (p: Person) => T().age(p.id);
  beforeAll(() => { sim = make(city, seed); folk = [...sim.people.values()].filter(p => p.id !== PLAYER); }, 90000);
  it('is a plausible town, the same from the same seed', () => {
    expect(folk.length).toBeGreaterThan(900); const share = (a: number, b: number) => folk.filter(p => age(p) >= a && age(p) < b).length / folk.length; expect(share(0, 19)).toBeGreaterThan(0.12); expect(share(0, 19)).toBeLessThan(0.3); expect(share(65, 120)).toBeGreaterThan(0.1); expect(share(65, 120)).toBeLessThan(0.3);
    const again = make(city, seed); expect([...again.people.values()]).toEqual([...sim.people.values()]); expect(again.save()).toEqual(sim.save()); const other = make(city, `${seed}2`); expect([...other.people.values()][5].name).not.toEqual([...sim.people.values()][5].name);
  });
  it('houses everyone, and no child alone', () => { const homes = new Set<string>(); for (const h of sim.households.values()) { expect(h.home).toBeTruthy(); expect(homes.has(h.home!)).toBe(false); homes.add(h.home!); expect(h.members.some(m => age(sim.person(m)) >= 18), JSON.stringify(h)).toBe(true); for (const m of h.members) expect(sim.person(m).household).toBe(h.id); } });
  it('keeps kinship consistent: ages, both directions, family names', () => {
    for (const p of folk) for (const b of S().bonds(p.id)) { const q = sim.person(b.b); expect(S().bonds(q.id).some(x => x.b === p.id)).toBe(true); if (b.kind === 'parent') expect(age(p) - age(q), `${p.name.latin} ${q.name.latin}`).toBeGreaterThanOrEqual(17); if (b.kind === 'spouse') { expect(age(p)).toBeGreaterThan(19); expect(p.household).toBe(q.household); } }
    if (city === 'yunpo') for (const p of folk) { const dad = S().bonds(p.id).filter(b => b.kind === 'child').map(b => sim.person(b.b)).find(q => q.sex === 'm'); if (dad && dad.name.family.length === 1) expect(p.name.family).toBe(dad.name.family); }
  });
  it('staffs the city for its opening hours', () => {
    let kept = 0, all = 0, empty = 0, closed = 0; for (const p of sim.plan.places.values()) { const crew = folk.filter(x => x.job?.place === p.id); if (!p.staff.length) continue; if (!crew.length) { empty++; continue; } for (let d = 0; d < 7; d++) { const h = p.hours?.[d]; if (!h) { closed++; continue; } for (let t = h[0] + 0.25; t < h[1]; t += 0.5) { all++; if (crew.some(c => { const s = c.job!.shifts[d], y = c.job!.shifts[(d + 6) % 7]; return (s && t >= s[0] && t < s[1]) || (y && t + 24 < y[1]); })) kept++; } } }
    if (!all) console.log({ empty, closed, staff: [...sim.plan.places.values()].filter(p => p.staff.length).length, jobs: folk.filter(p => p.job).length });
    expect(kept / all).toBeGreaterThan(0.97); expect(empty).toBeGreaterThan(3); expect(empty).toBeLessThan(40); for (const p of folk) if (p.job) { expect(age(p)).toBeGreaterThanOrEqual(18); expect(p.job.wage === 0 ? p.job.role : 'paid').toMatch(/paid|monk/); }
  });
  it('gives every day of every person an unbroken course', () => {
    const d0 = Math.floor(sim.now / DAY); for (const p of folk.filter((_, i) => i % 5 === 0)) for (const d of [d0, d0 + 3, d0 + 5]) { const l = T().agenda(p.id, d); expect(l[0].from).toBe(d * DAY); expect(l[l.length - 1].until).toBe((d + 1) * DAY); for (let i = 1; i < l.length; i++) expect(l[i].from, `${p.id} ${JSON.stringify(l)}`).toBe(l[i - 1].until); if (age(p) >= 7) { const s = l.filter(x => x.act === 'sleep').reduce((a, x) => a + x.until - x.from, 0) / HOUR; expect(s, `${p.name.latin} ${age(p)} ${JSON.stringify(p.job?.shifts)}`).toBeGreaterThan(2.5); } const j = p.job?.shifts[d % 7]; if (j && j[1] <= 24) expect(l.some(x => x.why === 'act.work' && x.place === p.job!.place)).toBe(true); }
    const pupils = folk.filter(p => age(p) > 7 && age(p) < 17), at = pupils.filter(p => T().routine(p.id, d0 * DAY + 10 * HOUR)?.act === 'study'); expect(at.length).toBe(pupils.length);
  });
  it('lives through five years without breaking', () => {
    const s = make(city, seed), t = s.service('town'), n = { born: 0, died: 0, wed: 0, hired: 0, up: 0, moved: 0 }; s.bus.on('life.born', () => n.born++); s.bus.on('life.died', () => n.died++); s.bus.on('bond.made', b => { if (b.kind === 'spouse') n.wed++; }); s.bus.on('job.hired', () => n.hired++); s.bus.on('job.promoted', () => n.up++); s.bus.on('life.moved', () => n.moved++); t.pass(420); console.log(city, JSON.stringify(n), JSON.stringify(t.news(6).map(x => `${x.text.text} / ${x.text.en}`)));
    const live = [...s.people.values()].filter(p => p.id !== PLAYER && t.here(p.id)); expect(live.length).toBeGreaterThan(850); expect(live.length).toBeLessThan(1150); for (const k of Object.values(n)) expect(k).toBeGreaterThan(5); expect(n.born).toBeGreaterThan(20); const homes = new Set<string>(); for (const h of s.households.values()) { expect(h.members.length).toBeGreaterThan(0); if (h.home) { expect(homes.has(h.home)).toBe(false); homes.add(h.home); } for (const m of h.members) { expect(s.person(m).household).toBe(h.id); expect(t.here(m)).toBe(true); } expect(h.members.some(m => t.age(m) >= 17)).toBe(true); } for (const p of live) { expect(p.household, p.name.latin).not.toBeNull(); expect(t.agenda(p.id).length).toBeGreaterThan(0); }
    const run = new Set(live.filter(p => p.job).map(p => p.job!.place)); expect([...s.plan.places.values()].filter(p => p.staff.length && !run.has(p.id)).length).toBeLessThan(60);
    const again = Sim.load(s.save(), mods), u = again.service('town'); for (const p of live) expect(new Set(again.service('society').bonds(p.id).map(b => b.kind + b.b))).toEqual(new Set(s.service('society').bonds(p.id).map(b => b.kind + b.b))); expect(u.agenda(live[9].id)).toEqual(t.agenda(live[9].id)); t.pass(40); u.pass(40); expect(again.save()).toEqual(s.save());
  }, 120000);
});
it('brings the guests to a wedding and the family to the Sunday table', () => {
  const s = make('yunpo'), t = s.service('town'); let g = t.gatherings()[0]; for (let i = 0; i < 200 && !g; i++) { t.pass(1); g = t.gatherings().filter(x => x.kind === 'wedding' && x.from > s.now)[0]; } expect(g).toBeTruthy();
  const mid = g.from + HOUR, there = g.guests.filter(x => x !== PLAYER && t.routine(x, mid)?.place === g.place); expect(there.length / g.guests.length).toBeGreaterThan(0.7); for (const x of g.for) expect(t.routine(x, mid)?.place).toBe(g.place);
  const sunday = Math.floor(s.now / DAY) - (Math.floor(s.now / DAY) % 7) + 6; let tables = 0; for (const p of s.people.values()) if (p.id !== PLAYER && t.here(p.id) && t.agenda(p.id, sunday).some(x => x.why === 'act.visit' && x.act === 'eat')) tables++; expect(tables).toBeGreaterThan(10);
}, 120000);
it('names kin and calls people as speakers would', () => {
  const sim = make('yunpo'), t = sim.service('town'), S = sim.service('society'), who = (id: `p:${string}`, name: string, sex: 'f' | 'm', age: number) => { const [family, given] = [name[0], name.slice(1)], base = [...sim.people.values()][3]; sim.people.set(id, { ...structuredClone(base), id, name: { family, given, latin: `X ${romanize(given)}` }, sex, born: sim.now - age * 84 * DAY, job: null, household: null }); return id; }, tie = (a: `p:${string}`, b: `p:${string}`, kind: 'parent' | 'sibling' | 'spouse' | 'friend') => S.bond({ a, b, kind, since: 0 });
  const mum = who('p:t1', '박미경', 'f', 60), dad = who('p:t2', '김성호', 'm', 62), son = who('p:t3', '김민준', 'm', 33), girl = who('p:t4', '김서아', 'f', 30), wife = who('p:t5', '이지은', 'f', 32), kid = who('p:t6', '김하윤', 'f', 6), aunt = who('p:t7', '박은주', 'f', 55), pal = who('p:t8', '최유진', 'f', 34);
  for (const p of [mum, dad]) for (const c of [son, girl]) tie(p, c, 'parent'); tie(mum, dad, 'spouse'); tie(son, girl, 'sibling'); tie(son, wife, 'spouse'); for (const p of [son, wife]) tie(p, kid, 'parent'); tie(mum, aunt, 'sibling'); tie(girl, pal, 'friend');
  const w = (a: `p:${string}`, b: `p:${string}`) => t.kin(a, b)?.word.text, c = (a: `p:${string}`, b: `p:${string}`) => t.address(a, b).text;
  expect([w(wife, mum), w(wife, dad), w(mum, wife), w(kid, girl), w(son, aunt), w(kid, mum), w(wife, girl), w(girl, wife), w(mum, kid)]).toEqual(['시어머니', '시아버지', '며느리', '고모', '이모', '할머니', '시누이', '새언니', '손녀']);
  expect([c(son, girl), c(girl, son), c(girl, pal), c(pal, girl), c(mum, son), c(wife, mum), c(kid, dad), c(girl, wife)]).toEqual(['서아야', '오빠', '언니', '서아야', '민준아', '어머님', '할아버지', '언니']); expect(t.kin(pal, son)).toBeNull(); expect([romanize('민준'), romanize('은우'), romanize('혜진')]).toEqual(['Minjun', 'Eunu', 'Hyejin']);
});
it('covers long hours with two and nights with three', () => { const p = { kind: 'cafe', hours: Array(7).fill([8, 22]) } as never; for (let d = 0; d < 7; d++) { const s = [0, 1].map(i => shiftsFor(p, i, 2)[d]).filter(Boolean) as [number, number][]; for (let t = 8.25; t < 22; t += 0.5) expect(s.some(x => t >= x[0] && t < x[1])).toBe(true); } });
