import { expect, it } from 'vitest';
import { meaning, PLAYER, Sim, type HearContext } from '../../src/core';
import french from '../../src/lang/fr';

/** The stub city with only French added: the service is reachable, goods and names of the city become words. */
it('serves the city its own words', () => {
  const s = new Sim('clervanne', 'one', [{ id: 'goods', setup(reg) { reg.items([{ id: 'zz_tourte', concept: 'food.meat_pie', name: { text: 'tourte lorraine', en: 'Lorraine pie' }, price: 450, unit: 'piece', size: [0.1, 0.1, 0.1], tags: [] }]); } }, french]), fr = s.service('fr'); expect(s.isStub('fr')).toBe(false);
  const cafe = [...s.plan.places.values()].find(p => p.kind === 'bakery')!, who = [...s.people.values()].find(p => p.id !== PLAYER)!, ctx: HearContext = { speaker: s.player, listener: who, place: cafe, before: [], now: s.now, near: [] };
  const a = fr.parse('Deux tourtes lorraines, s’il vous plaît', ctx).acts[0]; expect(a).toMatchObject({ act: 'order', lines: [{ what: { concept: 'food.meat_pie' }, qty: { n: 2 } }] });
  const b = fr.parse(`Vous connaissez ${who.name.given} ${who.name.family} ?`, ctx).acts[0]; expect(b).toMatchObject({ act: 'ask', prop: { pred: 'act.know_person' } });
  s.service('talk').open([PLAYER, who.id]); const l = s.service('talk').say(who.id, '', { meaning: meaning({ act: 'order', lines: [{ what: { ref: 'kind', concept: 'food.meat_pie' }, qty: { n: 1 }, mods: [] }] }) }); expect(l.text.toLowerCase()).toContain('une tourte lorraine'); expect(l.en).toContain('Lorraine pie');
  const t0 = performance.now(); for (let i = 0; i < 200; i++) fr.parse('Bonjour madame, je voudrais deux croissants et un café, s’il vous plaît.', ctx); console.log(`one line read in ${((performance.now() - t0) / 200).toFixed(2)} ms`);
});
