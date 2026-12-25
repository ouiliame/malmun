import { describe, expect, it } from 'vitest';
import { PLAYER, Sim, type CityId, type PlaceKind } from '../../src/core';
import gazetteer from '../../src/places/gazetteer/index'; import society from '../../src/people/society/index'; import streets from '../../src/world/streets/index'; import ko from '../../src/lang/ko/index'; import fr from '../../src/lang/fr/index'; import work from '../../src/life/work/index';

/** Real sentences, parsed by the real languages, across real counters. */
const open = (city: CityId, kind: PlaceKind, sells?: string) => {
  const sim = new Sim(city, 'one', [gazetteer, streets, society, ko, fr, work]), place = [...sim.plan.places.values()].find(p => p.kind === kind && (!sells || p.sells.includes(sells)) && [...sim.people.values()].some(x => x.job?.place === p.id))!, who = [...sim.people.values()].find(x => x.job?.place === place.id)!;
  for (const id of [who.id, PLAYER] as const) { sim.person(id).place = place.id; Object.assign(sim.person(id).pose, sim.plan.doors.get(place.doors[0])!.at); } const talk = sim.service('talk').open([PLAYER, who.id]); const log: string[] = [];
  return { sim, place, who, log, say(text: string) { const n = talk.lines.length; sim.service('talk').say(PLAYER, text); log.push(`> ${text}`, ...talk.lines.slice(n + 1).map(l => `  ${l.text}   [${l.en}]`)); return log[log.length - 1]; } };
};
const have = (sim: Sim, type: string) => [...sim.carried(PLAYER), ...sim.service('trade').table(PLAYER)].filter(i => i.type === type).reduce((a, i) => a + i.qty, 0);
const speak = (city: CityId, kind: PlaceKind, lines: string[], sells?: string) => { const t = open(city, kind, sells); for (const l of lines) t.say(l); return t; };
describe('in Korean', () => {
  it('buys four coffees by asking for four', () => { const { sim } = speak('yunpo', 'cafe', ['안녕하세요', '아메리카노 네 잔 주세요', '얼마예요?', '카드로 할게요'], 'americano'); expect(have(sim, 'americano')).toBe(4); expect(sim.player.money).toBeLessThan(420000); });
  it('gets a job', () => { const t = open('yunpo', 'cafe'), o = t.sim.service('work').openings().find(o => o.job.role === 'job.server')!; const p = t.sim.place(o.place); const w = [...t.sim.people.values()].find(x => x.job?.place === p.id)!; w.place = p.id; t.sim.player.place = p.id; t.sim.service('talk').close(1); const talk = t.sim.service('talk').open([PLAYER, w.id]); for (const l of ['안녕하세요. 여기서 일하고 싶어요', '네, 올 수 있어요', '네, 해 봤어요']) t.sim.service('talk').say(PLAYER, l); expect(t.sim.player.job).toBeNull(); t.sim.service('talk').say(PLAYER, '네, 좋아요'); console.info(talk.lines.map(l => `${l.by === PLAYER ? '>' : ' '} ${l.text}  [${l.en}]`).join('\n')); expect(t.sim.player.job?.place).toBe(o.place); });
  it('rents a room', () => { const { sim } = speak('yunpo', 'agency', ['안녕하세요, 방을 구하고 있어요', '좀 깎아 주세요', '네, 좋아요']); expect(sim.service('homes').lease(), 'a yes is not a signature').toBeNull(); sim.service('talk').say(PLAYER, '네, 계약할게요'); expect(sim.service('homes').lease()).not.toBeNull(); });
  it('corrects an order the way people do', () => { const { sim, place } = speak('yunpo', 'cafe', ['안녕하세요', '아메리카노 네 잔 주세요', '아니요, 네 잔 말고 두 잔 주세요'], 'americano'), b = () => sim.service('trade').bill(PLAYER, place.id); expect(b()!.lines).toMatchObject([{ type: 'americano', qty: 2 }]); sim.service('talk').say(PLAYER, '한 잔은 빼 주세요'); expect(b()!.lines[0].qty).toBe(1); sim.service('talk').say(PLAYER, '아메리카노는 취소할게요'); expect(b()).toBeNull(); });
});
describe('in French', () => {
  it('buys two croissants', () => { const { sim } = speak('clervanne', 'bakery', ['Bonjour', 'Je voudrais deux croissants, s’il vous plaît', 'Je paie par carte'], 'croissant'); expect(have(sim, 'croissant')).toBe(2); });
  it('gives water from the tap for nothing', () => { const { sim, place } = speak('clervanne', 'cafe', ['Bonjour', 'Une carafe d’eau, s’il vous plaît']); expect(sim.service('trade').bill(PLAYER, place.id)).toBeNull(); });
  it('rents a room', () => { const { sim } = speak('clervanne', 'agency', ['Bonjour, je cherche un appartement', 'Non, c’est trop cher', 'D’accord, je le prends']); expect(sim.service('homes').lease()).not.toBeNull(); });
});
