import { expect, it } from 'vitest';
import { DAY, dateOf, HOUR, MINUTE, PLAYER, Sim, type PersonId, type PlaceId } from '../../src/core';
import type { Plan } from '../../src/life/family/contract';
import { modules } from '../../src/modules';
import { ahead, note, pressing, today } from '../../src/ui/hud/next';

const lives = new Map((['yunpo', 'clervanne'] as const).map(c => [c, new Sim(c, 'one', modules)]));
/** A plain appointment in a café across town, written into the family module's own list for the length of a test. */
const meet = (sim: Sim, hours: number, o: Partial<Plan> = {}): Plan => { const me = sim.player.pose, place = [...sim.plan.places.values()].filter(p => p.kind === 'cafe').sort((a, b) => sim.service('move').travel(me, b.id, 'foot') - sim.service('move').travel(me, a.id, 'foot'))[0].id, from = Math.floor(sim.now / DAY) * DAY + hours * HOUR, who = [...sim.people.keys()].find(p => p !== PLAYER)!; return { id: 'x', kind: 'meal', place, from, until: from + 2 * HOUR, host: who, guests: [PLAYER], title: { text: 'x', en: 'x' }, state: 'set', minutes: 0, lines: 0, slights: 0, asked: 0, agreed: true, ...o }; };
const during = (sim: Sim, plans: Plan[], hours: number, fn: () => void) => { const h = sim.service('home'), was = h.plans, now = sim.now; h.plans = () => plans; sim.now = Math.floor(now / DAY) * DAY + hours * HOUR; try { fn(); } finally { h.plans = was; sim.now = now; } };

for (const [city, sim] of lives) {
  it(`${city}: an agreed meeting is on the screen with its person, and goes from later to soon, to setting off, to late`, () => {
    const p = meet(sim, 18.5), seen = (h: number) => { let s = ''; during(sim, [p], h, () => { const d = ahead(sim)[0]; expect(d.who).toBe(p.host); expect(d.place).toBe(p.place); s = pressing(sim, d); expect(note(sim, d).text).toContain(sim.place(p.place).name.text); expect(note(sim, d).en).toContain(sim.place(p.place).name.en); }); return s; };
    expect(seen(10)).toBe('later'); let leave = 0; during(sim, [p], 10, () => { leave = ahead(sim)[0].leave; }); const walk = p.from - leave; expect(walk).toBeGreaterThan(8 * MINUTE); expect(walk).toBeLessThan(3 * HOUR); const at = (leave % DAY) / HOUR; expect(seen(at - 0.5)).toBe('soon'); expect(seen(at + 0.02)).toBe('go'); expect(seen(18.7)).toBe('late');
    during(sim, [p], 18.7, () => { const was = sim.player.place; sim.player.place = p.place; expect(pressing(sim, ahead(sim)[0])).toBe('here'); sim.player.place = was; }); during(sim, [p], 20.6, () => expect(ahead(sim).some(d => d.kind === 'meet')).toBe(false));
  });
  it(`${city}: an invitation nobody has accepted is not an appointment`, () => during(sim, [meet(sim, 18.5, { agreed: false })], 10, () => expect(ahead(sim)).toEqual([])));
  it(`${city}: tomorrow's shift shows today, and the nearest thing comes first`, () => {
    const me = sim.player, place = [...sim.plan.places.values()].find(p => p.kind === 'restaurant')!.id as PlaceId; me.job = { place, role: 'job.waiter', shifts: Array(7).fill([9, 17]), wage: 1, since: sim.now };
    try { during(sim, [], 19, () => { const d = ahead(sim)[0]; if (d.kind === 'bed') expect(ahead(sim)[1].kind).toBe('work'); const w = ahead(sim).find(x => x.kind === 'work')!; expect(dateOf(w.at).hour).toBe(9); expect(w.at - sim.now).toBeCloseTo(14 * HOUR); expect(note(sim, w).text).toMatch(/내일|demain/); }); during(sim, [meet(sim, 18.5)], 8, () => expect(ahead(sim).map(d => d.kind)).toEqual(['work', 'meet'])); } finally { me.job = null as never; }
  });
  it(`${city}: with no roof by the evening it says so, and not in the morning`, () => { during(sim, [], 9, () => expect(ahead(sim)).toEqual([])); during(sim, [], 17, () => { const d = ahead(sim)[0]; expect(d.kind).toBe('bed'); expect(note(sim, d).text.length).toBeGreaterThan(4); }); });
  it(`${city}: the day has a weekday and a season and never leaps`, () => { const now = sim.now, names: string[] = []; for (let i = 0; i < 7; i++) { sim.now = now + i * DAY; const t = today(sim); expect(t.text).not.toMatch(/\d/); names.push(t.en.split(',')[0]); } sim.now = now; expect(new Set(names).size).toBe(7); const all = new Set<string>(); for (let i = 0; i < 84; i++) { sim.now = now + i * DAY; all.add(today(sim).text); } sim.now = now; expect(all.size).toBe(84); });
}
void (0 as unknown as PersonId);
