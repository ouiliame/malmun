import { expect, it } from 'vitest';
import { PLAYER } from '../../src/core';
import { Life } from '../kid/life';

it('one button leads to the table, the bath and the bed from the other end of the house', () => {
  const l = new Life(), s = l.sim, H = s.service('hands'), h = s.service('house'), home = s.service('kidhome').home, first = () => H.near()[0]?.id;
  for (const [hour, id, room, then] of [[18.55, 'to:seat', 'mine', 'seat'], [19.45, 'to:tub', 'mine', 'tub'], [20.06, 'to:bed', 'kitchen', 'story']] as const) {
    s.run(Math.max(0, (hour - (s.now % 86400) / 3600) * 3600)); l.up(); const r = h.room(room)!; Object.assign(s.player.pose, { x: r.x, y: r.y, z: r.z }); s.player.place = h.home; for (const n of s.service('needs').all()) s.service('needs').ease(n.id, 1, 'x'); let seen = false; for (let i = 0; i < 40 && !seen; i++) { l.live(0.5); seen = H.near().some(t => t.id === id); } expect(seen, id).toBe(true); expect(first(), id).toBe(id); expect(H.do('use', id)).toBe(true); for (let i = 0; i < 30 && s.service('move').isMoving(PLAYER); i++) l.live(0.5); l.live(1); expect(H.near().map(t => t.id), id).toContain(then);
  } void home;
}, 240000);
