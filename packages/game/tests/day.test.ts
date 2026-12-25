import { beforeAll, describe, expect, it } from 'vitest';
import { dist, PLAYER, Sim, type CityId, type PersonId, type PlaceId, type PlaceKind } from '../src/core';
import { modules } from '../src/modules';

/** The first day, lived with every real module and typed sentences: say hello, eat, rent a room, shop, cook, sleep, wake to a town that went on. */
class Day {
  readonly sim: Sim; readonly heard: string[] = [];
  constructor(city: CityId, seed = 'one') { this.sim = new Sim(city, seed, modules); this.sim.bus.on('talk.said', ({ line }) => { if (line.by !== PLAYER && line.to.includes(PLAYER)) this.heard.push(line.text); }); }
  live(seconds: number): void { for (let i = 0; i < seconds * 20; i++) this.sim.step(); }
  quiet(): void { const t = this.sim.service('talk').current(PLAYER); if (t) this.sim.service('talk').close(t.id); }
  walk(to: PlaceId | { x: number; y: number; z: number }): void { this.quiet(); const go = () => this.sim.act(PLAYER, { do: 'go', to }), r = go(); expect(r.ok, JSON.stringify(r)).toBe(true); for (let i = 0; i < 24000 && this.sim.service('move').isMoving(PLAYER); i++) { this.sim.step(); if (this.sim.service('talk').current(PLAYER)) { this.quiet(); go(); } } }
  /** The nearest place of a kind with somebody at work in it. */
  open(kinds: PlaceKind[], sells?: string): { place: PlaceId; who: PersonId } {
    const s = this.sim, near = (id: PlaceId) => { const b = s.plan.buildings.get(s.place(id).building!)!; return dist(b, s.player.pose); }, l = [...s.plan.places.values()].filter(p => p.building && kinds.includes(p.kind) && (!sells || p.sells.includes(sells))).sort((a, b) => near(a.id) - near(b.id));
    for (let i = 0; i < 400; i++) { for (const p of l) { const [who] = s.service('work').onDuty(p.id); if (who) return { place: p.id, who }; } this.live(6); } throw new Error(`Nobody at work in any ${kinds}`);
  }
  visit(at: { place: PlaceId; who: PersonId }, ...lines: string[]): string[] {
    this.walk(at.place); at = { ...at, who: this.sim.service('work').onDuty(at.place).find(w => this.sim.person(w).place === at.place) ?? at.who }; const spot = this.sim.service('interiors').spot(at.place, 'counter', PLAYER)?.pose; if (spot && dist(spot, this.sim.person(at.who).pose) < 3) this.walk(spot); const p = this.sim.person(at.who).pose, me = this.sim.player.pose, d = dist(p, me); if (d > 2) this.walk({ x: p.x + ((me.x - p.x) / d) * 1.2, y: p.y, z: p.z + ((me.z - p.z) / d) * 1.2 });
    const from = this.heard.length; for (const l of lines) { this.sim.act(PLAYER, { do: 'say', text: l, to: [at.who] }); this.live(1); } this.quiet(); return this.heard.slice(from);
  }
  has(type: string): number { return this.sim.carried(PLAYER).filter(i => i.type === type).reduce((n, i) => n + i.qty, 0); }
  offer(en: RegExp) { const o = this.sim.offers().find(o => en.test(o.label.en)); expect(o, `${en} among ${this.sim.offers().map(o => o.label.en)}`).toBeTruthy(); return this.sim.act(PLAYER, o!.action); }
  home(): PlaceId { const l = this.sim.service('homes').lease(); expect(l).not.toBeNull(); return l!.home; }
  at(use: string): string { const s = this.sim.service('interiors').spot(this.home(), use, PLAYER)!; this.walk(s.pose); return s.furniture; }
  sleep(): void { this.at('sleep'); expect(this.offer(/Sleep until/).ok).toBe(true); while (this.sim.skipping) this.sim.step(); this.live(1); }
}
beforeAll(() => { const kept = Sim.standIns; Sim.standIns = null; return () => { Sim.standIns = kept; }; });
describe('the first day in Yunpo, in Korean', () => {
  it('is lived from the train to the next morning', () => {
    const d = new Day('yunpo'), { sim } = d, had = sim.player.money, passer = [...sim.people.values()].filter(p => p.id !== PLAYER && !p.place && p.pose.y < 150 && !p.doing.vehicle).sort((a, b) => dist(a.pose, sim.player.pose) - dist(b.pose, sim.player.pose))[0];
    Object.assign(sim.player.pose, { x: passer.pose.x + 1, z: passer.pose.z }); sim.act(PLAYER, { do: 'say', text: '안녕하세요. 부동산이 어디예요?', to: [passer.id] }); d.live(2); expect(d.heard.some(t => /부동산/.test(t))).toBe(true);
    const inn = d.visit(d.open(['restaurant'], 'gukbap'), '안녕하세요', '돼지국밥 하나 주세요', '계산할게요', '카드로 할게요'); expect(inn.some(t => /원이에요/.test(t))).toBe(true); expect(had - sim.player.money).toBeGreaterThan(8000); expect(sim.player.money).toBeLessThan(had - 8000); const hungry = sim.player.needs.fed; d.offer(/Eat/); expect(sim.player.needs.fed).toBeGreaterThan(hungry + 0.2);
    d.visit(d.open(['agency']), '안녕하세요', '방을 구하고 있어요', '좀 싸게 해 주세요', '네, 계약할게요'); const home = d.home();
    const shop = d.open(['market', 'grocer'], 'rice'); d.visit(shop, '안녕하세요', '계란 네 개 주세요', '쌀하고 간장하고 참기름 주세요', '얼마예요?', '여기요'); expect(d.has('eggs')).toBe(4); expect(d.has('rice')).toBe(1);
    d.walk(home); expect(sim.player.place).toBe(home); const at = d.at('cook'); expect(sim.act(PLAYER, { do: 'cook', recipe: 'egg_rice', at, place: home, items: [] }).ok).toBe(true); while (sim.skipping) sim.step(); d.live(1); expect(d.has('home_egg_rice')).toBe(1);
    const steps = sim.service('errands').list().find(e => e.title.en === 'First day')!.steps; expect(steps.map(s => s.done)).toEqual([true, true, true]);
    const where = [...sim.people.values()].map(p => p.place), t = sim.now; sim.player.needs.rested = Math.min(sim.player.needs.rested, 0.4); d.sleep(); expect(sim.now - t).toBeGreaterThan(3600); expect(sim.player.needs.rested).toBeGreaterThan(0.6); expect([...sim.people.values()].filter((p, i) => p.place !== where[i]).length).toBeGreaterThan(100);
  }, 240000);
});
describe('the first day in Clervanne, in French', () => {
  it('is lived from the train to the next morning', () => {
    const d = new Day('clervanne'), { sim } = d;
    const bread = d.visit(d.open(['bakery'], 'croissant'), 'Bonjour madame', 'Je voudrais quatre croissants, s’il vous plaît', 'C’est combien ?', 'Voilà', 'Vous habitez ici ?'); expect(d.has('croissant')).toBe(4); expect(bread.some(t => /€/.test(t))).toBe(true); expect(bread.some(t => /habite|connaît/.test(t))).toBe(true);
    d.visit(d.open(['agency']), 'Bonjour', 'Je cherche une chambre', 'Vous n’avez pas autre chose ?', 'D’accord, je la prends'); if (!sim.service('homes').lease()) d.visit(d.open(['agency']), 'Bonjour', 'Je cherche une chambre', 'D’accord, je la prends'); const home = d.home();
    d.visit(d.open(['grocer'], 'pates'), 'Bonjour', 'Un paquet de pâtes, trois tomates et un ail, s’il vous plaît', 'C’est tout, merci', 'Je paie par carte'); expect(d.has('tomate')).toBe(3); expect(d.has('pates')).toBe(1);
    d.walk(home); const at = d.at('cook'); expect(sim.act(PLAYER, { do: 'cook', recipe: 'pates', at, place: home, items: [] }).ok).toBe(true); while (sim.skipping) sim.step(); d.live(1); expect(d.has('home_pates')).toBe(2);
    sim.player.needs.rested = 0.3; d.sleep(); expect(sim.player.needs.rested).toBeGreaterThan(0.6); const t = Sim.load(sim.save(), modules); expect(t.service('homes').lease()?.home).toBe(home);
  }, 240000);
});
it('has a real service behind every name', () => { for (const c of ['yunpo', 'clervanne'] as const) { const s = new Sim(c, 'one', modules); for (const n of ['gazetteer', 'streets', 'interiors', 'ground', 'move', 'body', 'mind', 'society', 'ko', 'fr', 'talk', 'words', 'work', 'family', 'errands'] as const) expect(s.isStub(n), n).toBe(false); } });
