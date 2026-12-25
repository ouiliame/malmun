import { expect, it } from 'vitest';
import { ID } from '../../src/kid/contract';
import { Life } from '../kid/life';

/** At dinner, facing little Gaon across the table. */
const across = (text: string): string[] => { const l = new Life(), s = l.sim, h = (s.now % 86400) / 3600; s.run((18.6 - h) * 3600); l.up(); const p = s.person(ID.sibling).pose; Object.assign(s.player.pose, { x: p.x + 0.9, y: p.y, z: p.z, yaw: -Math.PI / 2 }); s.player.place = s.service('house').home; l.live(31); const f = s.person(ID.sibling).pose, m = s.player.pose, n = l.said.length; m.yaw = Math.atan2(f.x - m.x, f.z - m.z); l.say(text, 'talk', 5); return l.said.slice(n + 1).map(q => q.by); };
it('news at table is for a parent and not for the baby, and peekaboo is for the baby', () => { const told = across('오늘 도윤이가 내 자동차 뺏었어'); expect(told[0]).toBe(ID.mother); expect(told).not.toContain(ID.sibling); expect(across('가온아, 까꿍!')[0]).toBe(ID.sibling); }, 240000);
