import { expect, it } from 'vitest';
import { PLAYER } from '../../src/core';
import { ID } from '../../src/kid/contract';
import { Life } from '../kid/life';

it('a hungry child who keeps the tangerine in a pocket is given a bite, and nobody asks the same thing over and over', () => {
  const l = new Life(), s = l.sim, N = s.service('needs'); s.run(3600 * 3.2); l.up(); const m = s.person(ID.mother).pose; s.player.place = s.person(ID.mother).place; Object.assign(s.player.pose, { x: m.x + 1, y: m.y, z: m.z }); s.make('tangerine', 1, PLAYER, { in: 'person', id: PLAYER }); const n = l.said.length;
  for (const x of N.all()) N.ease(x.id, 1, 'x'); N.add('hungry', 1, 'x'); let fed = false; for (let i = 0; i < 400 && !fed; i++) { const p = s.person(ID.mother).pose; Object.assign(s.player.pose, { x: p.x + 1, y: p.y, z: p.z }); s.player.place = s.person(ID.mother).place; l.live(1); if (N.level('hungry') < 0.7) fed = true; }
  expect(fed).toBe(true); expect(l.said.slice(n).some(q => /한 입만/.test(q.text))).toBe(true);
  const k = new Life(), t = k.sim, M = t.service('needs'); t.run(3600 * 3.2); k.up(); const c = k.said.length; for (let i = 0; i < 700; i++) { const p = t.person(ID.mother).pose; Object.assign(t.player.pose, { x: p.x + 1, y: p.y, z: p.z }); t.player.place = t.person(ID.mother).place; if (M.level('hungry') < 0.85) M.add('hungry', 1, 'x'); M.ease('hungry', 0.02, 'x'); k.live(1); } const asks = new Map<string, number>(); for (const q of k.said.slice(c)) if (/배고파\?|뭐 좀 먹을까/.test(q.text)) asks.set(q.text, (asks.get(q.text) ?? 0) + 1); expect(Math.max(0, ...asks.values())).toBeLessThanOrEqual(2);
}, 240000);

it('a drink forgotten in the pocket is put into the hand', () => { const l = new Life(), s = l.sim; s.run(3600 * 3.2); l.up(); const p = s.person(ID.mother).pose, i = s.make('banana_milk', 1, PLAYER, { in: 'person', id: PLAYER }); Object.assign(s.player.pose, { x: p.x + 1, y: p.y, z: p.z, yaw: -Math.PI / 2 }); s.player.place = s.person(ID.mother).place; s.service('needs').add('thirsty', 0.8, 'x'); expect(l.say('엄마 목말라', 'talk', 6).join(' ')).toMatch(/주머니에 바나나우유 있잖아/); expect(s.service('hands').holding()).toBe(i.id); });

it('"엄마, 나 아파" is about the child, "엄마 아파?" about her', () => { const by = (t: string, ill: boolean) => { const l = new Life(), s = l.sim; s.run(3600 * 3.2); l.up(); const p = s.person(ID.mother).pose; Object.assign(s.player.pose, { x: p.x + 1, y: p.y, z: p.z, yaw: -Math.PI / 2 }); s.player.place = s.person(ID.mother).place; if (ill) s.service('needs').add('ill', 0.7, 'x'); return l.say(t, 'talk', 7).join(' '); }; expect(by('엄마 나 아파', true)).not.toMatch(/엄마 괜찮아/); expect(by('엄마 아파?', false)).toMatch(/엄마 괜찮아|다 나았어/); });
