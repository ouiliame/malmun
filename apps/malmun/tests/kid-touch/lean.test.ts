import { expect, it } from 'vitest';
import { Life } from '../kid/life';

it('one’s own front door opens to a push of the stick, and only when one goes that way', () => {
  const l = new Life(), s = l.sim, t = s.service('outside').town, home = s.service('house').home, d = t.door(home), id = s.place(home).doors[0]; l.up(); s.player.place = home; s.player.floor = 0; Object.assign(s.player.pose, { x: d.x - Math.sin(d.yaw) * 0.6, y: d.y, z: d.z - Math.cos(d.yaw) * 0.6, yaw: d.yaw });
  const push = (k: number, seconds: number) => { for (let i = 0; i < seconds * 20; i++) { s.intent.x = Math.sin(d.yaw) * k; s.intent.z = Math.cos(d.yaw) * k; s.step(); } s.intent.x = s.intent.z = 0; };
  if (s.doors.get(id)!.open) s.act('p:player', { do: 'door', door: id, set: 'close' }); l.live(1); expect(s.doors.get(id)!.open).toBe(false); push(-0.2, 0.6); expect(s.doors.get(id)!.open).toBe(false); push(1, 3); expect(s.doors.get(id)!.open).toBe(true); expect(s.player.place).toBeNull();
});

it('a shell held to the ear is heard', () => { const l = new Life(), s = l.sim, H = s.service('hands'); l.up(); l.live(1); const i = s.make('town.shell', 1, 'p:player', { in: 'person', id: 'p:player', hold: true }); const t = H.near().find(x => x.id === i.id)!; expect(t.as?.use?.text).toBe('귀에 대 보기'); expect(H.do('use', i.id)).toBe(true); l.live(1); expect(l.said.some(q => /바다 소리 난다/.test(q.text))).toBe(true); });
