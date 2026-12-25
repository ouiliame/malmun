import { describe, expect, it } from 'vitest';
import { at, DAY, dateOf, defineModule, HOUR, isOpen, meaning, nextAt, PLAYER, rectsOverlap, Rng, Sim, toLocal, toWorld } from '..';

describe('time', () => {
  it('gives each month one week and holidays their real date', () => {
    expect(dateOf(at(1, 7, 3, 9.5), 'clervanne')).toMatchObject({ year: 1, month: 7, weekday: 3, date: 14, hour: 9, minute: 30, season: 'summer' });
    expect(dateOf(at(2, 1, 0))).toMatchObject({ year: 2, month: 1, weekday: 0, date: 1, season: 'winter' });
    expect(at(2, 1, 0) - at(1, 1, 0)).toBe(84 * DAY); expect(nextAt(at(1, 1, 0, 8), 7)).toBe(at(1, 1, 1, 7));
  });
  it('knows opening hours past midnight', () => { const h: [number, number][] = Array(7).fill([18, 26]); expect(isOpen(h, at(1, 1, 1, 1.5))).toBe(true); expect(isOpen(h, at(1, 1, 1, 3))).toBe(false); });
});
describe('rng', () => {
  it('repeats, forks independently and restores', () => {
    const a = Rng.of('x'), b = Rng.of('x'); expect([a.next(), a.next()]).toEqual([b.next(), b.next()]); const f = a.fork('m').next(); a.next(); expect(a.fork('m').next()).toBe(f);
    const s = a.state, v = a.next(); a.state = s; expect(a.next()).toBe(v); let m = 0; for (let i = 0; i < 4000; i++) m += a.next(); expect(m / 4000).toBeCloseTo(0.5, 1);
  });
});
describe('geometry', () => { it('turns frames both ways', () => { const b = { x: 3, z: -2, yaw: 0.7 }, w = toWorld(b, 1, 2), l = toLocal(b, w.x, w.z); expect(l.x).toBeCloseTo(1); expect(l.z).toBeCloseTo(2); expect(toWorld({ x: 0, z: 0, yaw: Math.PI / 2 }, 0, 1).x).toBeCloseTo(1); expect(rectsOverlap({ x: 0, z: 0, yaw: 0, w: 2, d: 2 }, { x: 1.9, z: 0, yaw: 0.3, w: 2, d: 2 })).toBe(true); expect(rectsOverlap({ x: 0, z: 0, yaw: 0, w: 2, d: 2 }, { x: 4, z: 0, yaw: 0.3, w: 2, d: 2 })).toBe(false); }); });
describe('sim', () => {
  it('runs on stubs alone and lives the same life twice', () => { const a = new Sim('yunpo', 's', []), b = new Sim('yunpo', 's', []); a.run(6 * HOUR); b.run(6 * HOUR); expect(a.save()).toEqual(b.save()); expect(a.now).toBe(at(1, 3, 1, 14 + 1 / 3)); expect(a.player.needs.fed).toBeLessThan(0.6); });
  it('saves, loads and goes on as if nothing happened', () => { const a = new Sim('clervanne', 's', []); a.run(3 * HOUR); const b = Sim.load(JSON.parse(JSON.stringify(a.save())), []); a.run(2 * HOUR); b.run(2 * HOUR); expect(b.save()).toEqual(a.save()); });
  it('lets one module claim speech and another replace a service', () => {
    const m = defineModule({ id: 't', setup(r) { r.reaction('thank', 1, () => ({ say: [meaning({ act: 'joke' })], do: [] })); r.reaction('thank', 5, h => (h.from.id === PLAYER ? { say: [], do: [{ do: 'gesture', what: 'bow', to: PLAYER }] } : null)); r.service('body', { change() {}, vigour: () => 1, ill: () => 'body.cold' }); } });
    const s = new Sim('yunpo', 's', [m]), [other] = [...s.people.keys()].filter(p => p !== PLAYER); s.act(PLAYER, { do: 'say', text: '감사합니다', to: [other] }); expect(s.person(other).doing.act).toBe('bow'); expect(s.service('body').ill(PLAYER)).toBe('body.cold'); expect(s.isStub('body')).toBe(false);
    expect(() => new Sim('yunpo', 's', [m, m])).toThrow(/twice/);
  });
  it('moves money whole or not at all, and splits stacks', () => { const s = new Sim('yunpo', 's', []); const had = s.player.money; expect(s.pay(PLAYER, 'pl:0', had + 1, 'act.buy')).toBe(false); expect(s.pay(PLAYER, 'pl:0', 1000, 'act.buy')).toBe(true); expect(s.player.money + s.purse('pl:0')).toBe(had); const i = s.make('suitcase', 3, null, { in: 'place', id: 'pl:0' }); s.shift(i.id, { in: 'person', id: PLAYER }, PLAYER, 1); expect(i.qty).toBe(2); expect(s.carried(PLAYER)).toHaveLength(2); });
});
