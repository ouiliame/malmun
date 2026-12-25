import { expect, it } from 'vitest';
import { HOUR, PLAYER, Sim } from '../../src/core';
import { modules } from '../../src/modules';
/** The second French city runs with every module, under Clervanne's id. */
it('lives a morning in Port-Salvane and saves it', () => {
  const s = new Sim('clervanne', 'salvane~one', modules); expect(s.plan.brief.name.text).toBe('Port-Salvane'); expect(s.people.size).toBeGreaterThan(50); s.run(2 * HOUR); expect(s.people.has(PLAYER)).toBe(true);
  const t = Sim.load(s.save(), modules); expect(t.service('lore').id).toBe('salvane'); expect(t.now).toBe(s.now);
});
