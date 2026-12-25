import { Sim, type Beginning } from '../../src/core';
import type { Said } from '../../src/kid/contract';
import self from '../../src/kid/self';
import { modules } from '../../src/modules';
import { Life } from '../kid/life';
/** The registry with this folder in it, whether or not src/modules.ts lists it yet. */
export const all = modules.includes(self) ? modules : [...modules, self];
export class Body extends Life {
  constructor(b: Partial<Beginning> = {}) { const at = modules.includes(self) ? -1 : modules.push(self); try { super(b); } finally { if (at > 0) modules.splice(at - 1, 1); } }
  get self() { return this.sim.service('self'); }
  /** Lives on until it is true, or gives up. Real seconds. */
  till(ok: () => boolean, seconds = 60): boolean { for (let i = 0; i < seconds * 20; i++) { if (ok()) return true; this.sim.step(); } return ok(); }
  heard(re: RegExp): Said | undefined { return this.said.find(s => re.test(s.text)); }
  /** To an hour of today, without living it. */
  hour(h: number): void { this.sim.now = Math.floor(this.sim.now / 86400) * 86400 + h * 3600; this.live(1); }
}
