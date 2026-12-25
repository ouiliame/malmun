import { describe, expect, it } from 'vitest';
import { dateOf } from '../../src/core';
import { ID } from '../../src/kid/contract';
import { wallOf } from '../../src/kid/self/birthday';
import { Body } from './body';

describe('turning six', () => {
  const l = new Body({ name: '하루' }), { sim } = l; l.live(1); sim.service('days').grow('test', 1);
  const b = sim.service('house').spot('sleep', 'mine')!; l.hour(21); Object.assign(sim.player.pose, b.pose); sim.player.place = sim.service('house').home; sim.player.doing = { act: 'sleep', since: sim.now, furniture: b.furniture.id }; const five = l.self.tall(); l.live(12); l.till(() => !sim.skipping && dateOf(sim.now).hours < 12, 120);
  it('grandmother and the little one come to the bed; the mother asks which cake', () => { expect(sim.service('days').age()).toBe(6); expect(l.till(() => !!l.heard(/벌써 여섯 살이네/), 60)).toBe(true); expect(l.heard(/벌써 여섯 살이네/)?.by).toBe(ID.grandmother); l.live(8); l.up(); l.walk({ ...sim.person(ID.mother).pose }, 15); expect(l.till(() => !!l.heard(/딸기\? 초코\? 고구마\?/), 90)).toBe(true); expect(l.say('고구마 케이크!', 'talk', 9).join(' ')).toMatch(/고구마 케이크 먹고 싶어/); });
  it('the cake is on the dinner table: a song, six candles, two breaths', () => {
    l.hour(18.45); l.walk(sim.service('house').room('living')!, 60); l.hour(18.52); const at = () => l.self.cake(); expect(l.till(() => !!at(), 30)).toBe(true); expect(at()).toMatchObject({ flavour: 'sweet_potato', candles: 6, lit: 6 }); expect(l.till(() => !!l.heard(/생일 축하합니다/), 150)).toBe(true); l.live(1);
    l.say('후~', 'whisper', 5); expect(at()!.lit).toBe(4); l.say('후~!', 'shout', 2); expect(at()!.lit).toBe(0); expect(l.till(() => !!l.heard(/이제 몇 살\?/), 40)).toBe(true); l.live(3); expect(l.say('여섯 살!', 'talk', 8).join(' ')).toMatch(/여섯 살! 우와/);
  });
  it('a new line on the wall', () => { const w = wallOf(sim)!; expect(sim.service('house').roomAt(w)).toBe('mine'); l.walk({ x: w.x + Math.sin(w.yaw) * 0.5, y: w.y, z: w.z + Math.cos(w.yaw) * 0.5 }, 60); expect(l.till(() => l.self.marks().length === 3, 120)).toBe(true); const m = l.self.marks(); expect(m[2]).toMatchObject({ age: 6 }); expect(m[2].cm).toBeGreaterThan(Math.round(five * 100) + 2); expect(l.till(() => !!l.heard(/센티나 컸네/), 20)).toBe(true); });
});
