import { DAY, defineModule, PLAYER, YEAR, type Json, type Person, type PersonId, type Prop, type Rng } from '../../core';
import { Agendas, concepts } from './agenda';
import { jobConcepts, titleOf } from './jobs';
import { Life } from './life';
import { neighbours, populate } from './populate';
import { Town } from './town';
import type { State } from './types';
import './types';

const CLOSE: Record<string, number> = { spouse: 0, partner: 0, parent: 1, child: 1, sibling: 2, friend: 3, grandparent: 3, grandchild: 3, boss: 4, employee: 4, colleague: 5, ex: 6, neighbour: 7, classmate: 8 };
/** Who lives here: families, homes, jobs, names, whom they know, how their days go, and how the town changes over the years. */
export default defineModule({ id: 'society', setup(reg) {
  const { sim } = reg; let town!: Town, days!: Agendas, life!: Life; reg.concepts([...jobConcepts, ...concepts]);
  const slot = (id: PersonId, t: number) => { if (id === PLAYER || !town.here(id)) return null; const l = days.day(id, Math.floor(t / DAY)); return l.find(i => t >= i.from && t < i.until) ?? l[l.length - 1] ?? null; };
  const heart = () => { try { return sim.service('heart'); } catch { return null; } };
  reg.service('society', {
    populate(rng: Rng) {
      town = new Town(sim); days = new Agendas(town); life = new Life(town); populate(town, rng); town.settled();
      for (const p of town.living()) { const s = slot(p.id, sim.now), at = s?.place ?? town.homeOf(p); if (at) { life.stand(p, at); p.doing = { act: s?.act ?? 'stand', since: s?.from ?? sim.now, ...(s?.until ? { until: s.until } : {}) }; } }
    },
    bonds: who => town.bonds.of(who), bond: b => town.bond(b.a, b.b, b.kind, b.since), unbond: (a, b, k) => town.unbond(a, b, k),
    gossip(from, to) {
      const h = heart(); if (h) return h.tell(from, to); const mind = sim.service('mind'), about = [PLAYER, ...town.bonds.of(from).map(b => b.b)].filter(x => x !== to); let best = null as ReturnType<typeof mind.recall>[number] | null, top = 0.12;
      for (const a of about) for (const m of mind.recall(from, a, 3)) { const known = mind.recall(to, a, 12).some(x => JSON.stringify(x.what) === JSON.stringify(m.what) && x.by === m.by), v = known || m.sure < 0.25 ? 0 : m.weight * (0.3 + Math.abs(m.feel)); if (v > top) { top = v; best = m; } }
      if (!best) return null; const { id: _id, ...rest } = best; if (best.by && best.by !== to) mind.sway(to, best.by, { like: best.feel * 0.12 * best.sure }, 'act.gossip'); return mind.remember(to, { ...rest, how: 'told', from, sure: best.sure * 0.8, weight: best.weight * 0.75 });
    },
  });
  reg.service('town', {
    agenda: (w, d = Math.floor(sim.now / DAY)) => (w === PLAYER || !town.here(w) ? [] : days.day(w, d)), routine: (w, t = sim.now) => slot(w, t), haunt: (w, k) => days.haunt(sim.person(w), k), open: (p, t = sim.now) => town.runs(p, t), pitch: w => town.pitch(w), browse: w => town.browse(w), auction: (d = Math.floor(sim.now / DAY)) => town.auction(d),
    kin: (a, b) => town.kin(a, b), address: (a, b, s) => town.address(a, b, s), circle: w => [...new Set(town.bonds.of(w).sort((x, y) => CLOSE[x.kind] - CLOSE[y.kind] || (x.b < y.b ? -1 : 1)).map(b => b.b))].filter(x => town.here(x) || x === PLAYER),
    age: w => Math.floor((sim.now - sim.person(w).born) / YEAR), here: w => town.here(w), title: (r, s) => titleOf(r, sim.plan.lang, s), origin: w => town.origins.get(w)?.[0] ?? 'local', bornHere: w => town.origins.get(w)?.[1] ?? false, elsewhere: w => town.apart.get(w) ?? [], head: p => town.heads.get(p) ?? null, school: w => town.school(sim.person(w)),
    about: w => about(town, sim.person(w)), expecting: w => town.expecting.find(e => e.mother === w || e.other === w)?.due ?? null, news: (n = 20, w) => town.news.filter(x => !w || x.who.includes(w)).slice(-n), gatherings: w => town.gatherings.filter(g => !w || g.guests.includes(w) || g.for.includes(w)), vacancies: () => [...town.empty].sort((a, b) => a.since - b.since),
    settle: (who, home, terms) => { const h = town.settle(who, home, terms); for (const w of who) neighbours(town, w); return h; }, pass(n) { for (let i = 0; i < n; i++) { sim.now += DAY; life.daily(sim.now); sim.bus.flush(); } }, newcomers: (n = 1) => life.arrive(n, sim.rng.fork(`arrive${++town.n}`)),
  });
  const changed = () => { if (town) { town.version++; town.staffing++; } }; for (const e of ['job.hired', 'job.left', 'home.lost'] as const) reg.on(e, changed);
  // The family module writes its own births and deaths.
  reg.on('life.died', d => { if (d.who !== PLAYER) life.gone(d.who); }); reg.on('life.born', d => { changed(); if (!town.origins.has(d.who)) town.origins.set(d.who, [town.origins.get(d.parents.find(p => p !== PLAYER) ?? PLAYER)?.[0] ?? 'local', true]); });
  // A new address or a new job brings the player people to know.
  reg.on('home.lost', d => { if (sim.player.place !== d.home && ![...sim.households.values()].some(h => h.home === d.home)) for (const x of sim.place(d.home).doors) { const s = sim.doors.get(x); if (s) s.locked = true; } });
  reg.on('home.rented', d => { changed(); if (sim.households.get(d.household)?.members.includes(PLAYER)) neighbours(town, PLAYER); });
  reg.on('job.hired', d => { if (d.who !== PLAYER) return; const boss = town.heads.get(d.job.place); for (const p of town.holders(d.job.place).slice(0, 8)) if (p.id !== PLAYER) town.bond(p.id, PLAYER, p.id === boss ? 'boss' : 'colleague'); town.empty = town.empty.filter((v, i, l) => l.findIndex(x => x.place === d.job.place && x.role === d.job.role) !== i); });
  reg.on('job.left', d => { if (d.who === PLAYER) for (const b of town.bonds.of(PLAYER)) if (b.kind === 'employee') town.unbond(PLAYER, b.b, 'employee'); });
  /** Moves people through their day while no mind is installed. */
  const lead = (budget: number) => { if (!sim.isStub('mind')) return; const list = town.living(), n = list.length, move = sim.service('move'); let sent = 0; for (let k = 0; k < Math.min(n, budget * 12) && sent < budget; k++) { const p = list[(turn = (turn + 1) % n)], s = slot(p.id, sim.now); if (!s?.place || move.isMoving(p.id)) continue; if (p.place !== s.place) { sent++; sim.act(p.id, { do: 'go', to: s.place }); } else if (p.doing.act !== s.act) p.doing = { act: s.act, since: sim.now, until: s.until }; } }; let turn = 0;
  reg.system({ id: 'society', order: 400, init() { town.bolt(true); }, minute(now) { if (Math.round(now / 60) % 5 === 0) town.bolt(); }, day: now => { if (Math.floor(now / DAY) > 0) life.daily(now); }, step: s => { if (s.tick % 20 === 0 || sim.skipping || town.fresh) town.shutters(); lead(sim.skipping ? 30 : 2); }, save: () => ({ ...town.save(), turn, poorly: days.save() }) as unknown as Json, load(d) { const s = d as unknown as State & { turn: number; poorly?: string[] }; town.load(s); days.load(s.poorly ?? []); turn = s.turn; } });
} });

/** Facts a person would give about themselves, as claims either language can speak. */
function about(town: Town, p: Person): Prop[] {
  const me = { ref: 'me' } as const, { sim } = town, out: Prop[] = [{ pred: 'quality.age', who: me, amount: { n: Math.floor(town.age(p)), unit: 'number.year' }, tense: 'now' }], home = town.homeOf(p), one = (id: PersonId) => ({ ref: 'person', id }) as const;
  if (p.job) out.push({ pred: 'act.work', who: me, what: { ref: 'kind', concept: p.job.role }, where: { ref: 'place', id: p.job.place }, tense: 'habit' }); else if (town.school(p)) out.push({ pred: 'act.study', who: me, where: { ref: 'place', id: town.school(p)! }, tense: 'habit' }); else if (town.age(p) > 62) out.push({ pred: 'act.retire', who: me, tense: 'past' });
  if (home) out.push({ pred: 'act.live', who: me, where: { ref: 'unknown', text: sim.plan.brief.quarters.find(q => q.id === sim.place(home).quarter)?.name.text ?? '' }, tense: 'now' });
  const mate = town.bonds.who(p.id, 'spouse')[0], pal = town.bonds.who(p.id, 'partner')[0]; if (mate) out.push({ pred: 'family.spouse', who: me, what: one(mate) }); else if (pal) out.push({ pred: 'family.partner', who: me, what: one(pal) }); for (const c of town.children(p.id)) if (town.here(c)) out.push({ pred: 'family.parent', who: me, what: one(c) }); for (const s of town.bonds.who(p.id, 'sibling').slice(0, 2)) out.push({ pred: 'family.sibling', who: me, what: one(s) });
  for (const l of p.likes.slice(0, 2)) out.push({ pred: l.startsWith('act.') ? l : 'feeling.like', who: me, ...(l.startsWith('act.') ? { mode: 'like' as const } : { what: { ref: 'kind' as const, concept: l } }) }); return out;
}
