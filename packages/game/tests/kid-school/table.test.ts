import { expect, it } from 'vitest';
import { Life } from '../kid/life';

it('at lunch, water and another spoonful come when asked for, whoever sits nearest and whatever was being asked', () => {
  const l = new Life(), s = l.sim, C = s.service('acorns').class, h = (s.now % 86400) / 3600; s.run((12.05 - h) * 3600); l.up(); Object.assign(s.player.pose, C.s.rooms.pose({ x: 0, z: 0, yaw: 0 })); s.player.place = s.service('house').kindergarten; l.live(12); C.settle(); l.live(20);
  expect(l.say('밥 더 주세요', 'talk', 9).join(' ')).toMatch(/밥 더 먹고 싶어요\?/); expect(l.say('물 주세요', 'talk', 9).join(' ')).toMatch(/자, 여기 물/); expect(l.say('김치 싫어요', 'talk', 9).join(' ')).not.toMatch(/김치 더/);
}, 240000);
