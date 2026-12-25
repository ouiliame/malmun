import { defineModule, PLAYER, toWorld, turn } from '../core';
import type { Facing } from '../input/steer';
import { makeGround } from './ground';
/** The player's own two feet, solid ground, and doors that block when shut. */
export default defineModule({ id: 'engine', setup(reg) {
  const { sim } = reg, ground = makeGround(sim); reg.service('ground', ground);
  const shut = (id: `d:${string}`) => { const d = sim.plan.doors.get(id)!, open = sim.doors.get(id)!.open; if (open) ground.clear(id); else { const p = toWorld({ ...d.at }, 0, -0.1); ground.set(id, [{ shape: 'box', ...p, hx: d.w / 2, hz: 0.05, yaw: d.at.yaw, y0: d.at.y, y1: d.at.y + d.h }]); } };
  reg.on('door.moved', e => shut(e.door));
  const last = { x: 0, z: 0 };
  reg.system({ id: 'engine', order: 510, init() { for (const d of sim.plan.doors.keys()) shut(d); }, load() { for (const d of sim.plan.doors.keys()) shut(d); }, save: () => null,
    step(s) {
      const p = sim.player, i = sim.intent, len = Math.min(1, Math.hypot(i.x, i.z)), move = sim.service('move');
      if (sim.skipping || move.vehicleOf(PLAYER) || (['sleep', 'sit', 'work'].includes(p.doing.act) || (p.doing.furniture && ['eat', 'drink'].includes(p.doing.act)))) { if (len > 0.1 && !sim.skipping && !move.vehicleOf(PLAYER)) p.doing = { act: 'stand', since: sim.now }; return; }
      const face = (i as Facing).face; if (face !== undefined && len < 0.05 && !move.isMoving(PLAYER)) p.pose.yaw += turn(p.pose.yaw, face) * 0.3;
      /* Led by the hand through the rooms the child walks too, without a push of the stick. */ const led = Math.hypot(p.pose.x - last.x, p.pose.z - last.z) > 0.02; last.x = p.pose.x; last.z = p.pose.z;
      if (len < 0.05) { if (!led && !move.isMoving(PLAYER) && (p.doing.act === 'walk' || p.doing.act === 'run')) p.doing = { act: 'stand', since: sim.now }; return; }
      if (move.isMoving(PLAYER)) move.stop(PLAYER);
      const v = (i.run ? sim.build.run : sim.build.walk) * (0.5 + 0.5 * sim.service('body').vigour(PLAYER)) * len * s.dt, k = Math.hypot(i.x, i.z), to = ground.walk(p.pose, (i.x / k) * v, (i.z / k) * v, sim.build.radius, sim.build.tall);
      p.pose.x = to.x; p.pose.y = to.y; p.pose.z = to.z; p.pose.yaw += turn(p.pose.yaw, Math.atan2(i.x, i.z)) * 0.35; const act = i.run ? 'run' : 'walk'; if (p.doing.act !== act) p.doing = { act, since: sim.now };
      const at = sim.service('interiors').at(p.pose); if (at !== p.place) { if (p.place) sim.bus.emit('place.left', { who: PLAYER, place: p.place }); p.place = at; p.floor = at ? sim.place(at).floor : 0; if (at) sim.bus.emit('place.entered', { who: PLAYER, place: at }); }
    } });
} });
