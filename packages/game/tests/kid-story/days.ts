import { Sim, type Pose } from '../../src/core';
import { ID, type Role } from '../../src/kid/contract';
import type { Run } from '../../src/kid/days/story';

import { Life } from '../kid/life';

/** A childhood that can be opened at any hour of any day. */
export class Days extends Life {
  first = Math.floor(this.sim.now / 86400);
  at(day: number, hour: number, seconds = 1.5): this { this.up(); if (Math.floor(this.sim.now / 86400) - this.first + 1 !== day) { this.sim.now = (this.first + day - 1) * 86400 + 7.02 * 3600; this.live(1); } this.sim.now = (this.first + day - 1) * 86400 + hour * 3600; this.live(seconds); return this; }
  /** Stand there, in that room or street. */ put(p: Pose, place: Sim['player']['place']): void { Object.assign(this.sim.player.pose, p); this.sim.player.place = place; this.up(); }
  by(r: Role, gap = 1.2): void { const p = this.sim.person(ID[r]); this.put({ x: p.pose.x + Math.sin(p.pose.yaw) * gap, z: p.pose.z + Math.cos(p.pose.yaw) * gap, y: p.pose.y, yaw: p.pose.yaw + Math.PI }, p.place); }
  bring(r: Role, gap = 1.2): void { const m = this.sim.player, p = this.sim.person(ID[r]); Object.assign(p.pose, { x: m.pose.x + Math.sin(m.pose.yaw) * gap, z: m.pose.z + Math.cos(m.pose.yaw) * gap, y: m.pose.y, yaw: m.pose.yaw + Math.PI }); p.place = m.place; if (p.doing.act === 'gone') p.doing = { act: 'stand', since: this.sim.now }; }
  run(id: string): Run | undefined { return (this.sim.save().systems['kid.story'] as unknown as { runs: Run[] }).runs.find(r => r.id === id); }
  heard(): string { return this.said.map(s => s.text).join(' | '); } known(k: string) { return this.sim.service('days').known(k); } page(): string { return this.sim.service('diary').pages().at(-1)!.lines.map(l => l.text).join(' '); }
}

