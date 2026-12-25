import { PLAYER, Sim, type Beginning } from '../../src/core';
import type { Loud, Said } from '../../src/kid/contract';
import { modules } from '../../src/modules';

/** A childhood without a screen. Every folder's tests can start from here: new Life(), then live, walk, say. */
export class Life {
  readonly sim: Sim; readonly said: Said[] = [];
  constructor(b: Partial<Beginning> = {}) { const kept = Sim.standIns; Sim.standIns = null; this.sim = new Sim('yunpo', 'one', modules, { how: 'child', ...b }); Sim.standIns = kept; this.sim.bus.on('kid.said', s => { this.said.push(s); }); }
  /** Real seconds. */ live(seconds: number): void { for (let i = 0; i < seconds * 20; i++) this.sim.step(); }
  up(): void { this.sim.player.doing = { act: 'stand', since: this.sim.now }; }
  walk(to: { x: number; y: number; z: number } | `pl:${string}`, seconds = 120): void { this.up(); this.sim.service('move').go(PLAYER, to); for (let i = 0; i < seconds * 20 && this.sim.service('move').isMoving(PLAYER); i++) this.sim.step(); }
  /** Says it and returns what was said back in the next few seconds. */
  say(text: string, loud: Loud = 'talk', wait = 7): string[] { const n = this.said.length; this.sim.service('hearing').say(PLAYER, { text, en: '', loud }); this.live(wait); return this.said.slice(n + 1).map(s => s.text); }
  /** Walks up to somebody who may themselves be moving. */
  beside(id: `p:${string}`, gap = 1.1): void { const p = this.sim.person(id).pose; this.up(); for (let k = 0; k < 60 && Math.hypot(p.x - this.sim.player.pose.x, p.z - this.sim.player.pose.z) > gap + 0.25; k++) { this.sim.service('move').go(PLAYER, { ...p }); for (let i = 0; i < 20 && Math.hypot(p.x - this.sim.player.pose.x, p.z - this.sim.player.pose.z) > gap; i++) this.sim.step(); } this.sim.service('move').stop(PLAYER); const me = this.sim.player.pose; me.yaw = Math.atan2(p.x - me.x, p.z - me.z); }
}
