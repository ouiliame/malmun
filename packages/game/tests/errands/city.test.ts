import { describe, expect, it } from 'vitest';
import { DAY, PLAYER, Sim, type CityId } from '../../src/core';
import { modules } from '../../src/modules';

/** The whole city as shipped: things happen in it, for reasons. */
describe.each(['yunpo', 'clervanne'] as CityId[])('%s as shipped', city => {
  it('gives rise to situations, from the first morning', () => {
    const s = new Sim(city, 'one', modules), all = s.service('errands').all!;
    // The first morning, standing where the train left you: somebody comes over.
    let asked = ''; for (let i = 0; i < 20 * 150 && !asked; i++) { s.step(); const c = s.service('talk').current(PLAYER), l = c?.lines.find(x => x.by !== PLAYER); if (l) asked = l.en; } s.service('talk').current(PLAYER) && s.service('talk').close(s.service('talk').current(PLAYER)!.id);
    // Then the rest of the day out and about, on a new corner every hour.
    for (let h = 0; h < 14; h++) {
      const n = s.plan.nodes[s.plan.edges[(h * 37) % s.plan.edges.length].a], clock = (s.now % DAY) / 3600; if (clock > 7 && clock < 22) { Object.assign(s.player.pose, { x: n.x, z: n.z, y: s.plan.heightAt(n.x, n.z) }); s.player.place = null; } Object.assign(s.player.needs, { fed: 0.7, rested: 0.7, health: 1, warmth: 0.8 });
      for (let i = 0; i < 90; i++) s.step(); const t = s.service('talk').current(PLAYER); if (t) s.service('talk').close(t.id); s.run(3600 - (s.now % 3600) + 1);
    }
    console.log(city, JSON.stringify(asked), all().map(x => `${x.kind}:${x.stage}`).join(' ')); expect(asked).not.toBe(''); expect(new Set(all().map(x => x.kind)).size).toBeGreaterThan(2); expect(all().every(x => !x.steps.some(y => !y.text.text || /[{}]/.test(y.text.text + y.text.en)))).toBe(true);
  }, 400000);
});
