import type { CityId, Person, Sim } from '../../core';
import { dress, figureOf, type Figure, type HairId } from '../../people/bodies/figure';
import { originOf } from '../../people/bodies/origin';

/** Haircuts of five-year-olds, in the order the mirror shows them. Each has an outline of its own. */
export const HAIRS: Record<'m' | 'f', HairId[]> = { m: ['fringe', 'bob', 'buzz', 'coils'], f: ['bob', 'pigtails', 'pony', 'braids', 'long'] };
export const FACES = 5;
/** Jumpers: printed inks, one strong colour each. */
export const TOPS = [0xe7b53c, 0xcf4a22, 0x2f7a63, 0x2f6f9f, 0xe9a6a0, 0xf2e7cf];
/** What one sleeps in: plain, in the ink that reads as cloth beside skin, whatever face is chosen. */
const NIGHT = 0xb9cbd6;
/** Everything a body takes from its elders. Whoever draws the child or measures it must ask with the same ones, or gets somebody else. */
export type Kin = NonNullable<Parameters<typeof figureOf>[3]>;
export function kinOf(sim: Sim, p: Person): Kin { const up = sim.service('society').bonds(p.id).filter(b => b.kind === 'child').map(b => sim.people.get(b.b)).filter((x): x is Person => !!x), origin = originOf(sim, p.id); return { mother: up.find(x => x.sex === 'f'), father: up.find(x => x.sex === 'm'), ...(origin ? { origin } : {}) }; }
const nightOf = (me: Person, city: CityId, now: number, kin: Kin) => dress(me, figureOf(me, city, now, kin), { city, now, inside: true, home: true, act: 'sleep' });
export const nightwear = (_me: Person, _city: CityId, _now: number): number => NIGHT;

const found = new Map<string, number[]>();
/** The face is a number, from which everything about a body follows; the hair and the glasses are put on afterwards (`made`), so that a new haircut leaves the face alone.
 *  These are the numbers whose bodies are of one height, sleep in the same pyjamas and do not take after each other. */
export function numberFor(me: Person, city: CityId, now: number, face: number, kin: Kin): number {
  const key = `${me.sex}/${kin.mother?.look ?? 0}/${kin.father?.look ?? 0}`; let l = found.get(key);
  if (!l) {
    l = []; const at = (look: number) => figureOf({ ...me, look }, city, now, kin), tall = Array.from({ length: 41 }, (_, i) => at(i + 1).tall).sort((a, b) => a - b)[20], had: number[][] = [];
    for (const apart of [1.15, 0.6, 0]) for (let look = 1; look < 4000 && l.length < FACES; look++) {
      const g = at(look); if (l.includes(look) || Math.abs(g.tall / tall - 1) > 0.012) continue; const n = nightOf({ ...me, look }, city, now, kin); if (n.top !== NIGHT || n.pattern) continue;
      const f = g.face, v = [f.eyeSize * 9, f.eyeGap * 14, f.eyeTilt * 6, f.nose * 3, f.mouthW * 6, f.jaw * 8, f.brow * 2.5, ((g.skin >> 8) & 255) / 26]; if (had.some(h => Math.hypot(...h.map((x, i) => x - v[i])) < apart)) continue; had.push(v); l.push(look);
    }
    found.set(key, l);
  }
  return l[face % Math.max(1, l.length)] ?? me.look;
}
/** The chosen hair and glasses, on whatever body the number gave. */
export const wearing = (g: Figure, m: { hair: HairId; glasses: boolean }): Figure => ({ ...g, hairstyle: m.hair, glasses: m.glasses });
