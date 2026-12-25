import { known, make, note } from '../../look/sound/make';
import { bar, bell, MINE } from './foley';
import type { Syl } from './hangul';
import { utter, type Force, type Voice } from './tract';
import type { Hand } from './songs';
export type Order = { id: string; name: string } | { id: string; hand: Hand; hz: number; dur: number } | { id: string; say: string | Syl[]; voice: Voice; force: Force; seconds?: number; seed: number };
export interface Made { id: string; rate: number; sound: Float32Array; seconds: number; open?: Float32Array; marks?: { t: number; at: number }[] }
const level = (a: Float32Array, to: number) => { let m = 1e-6; for (const x of a) m = Math.max(m, Math.abs(x)); for (let i = 0; i < a.length; i++) a[i] *= to / m; return a; };
export function work(o: Order): Made {
  if ('say' in o) { const u = utter(o.say, o.voice, { force: o.force, seconds: o.seconds, seed: o.seed }); return { id: o.id, rate: 24000, ...u }; }
  const a = 'name' in o ? (MINE[o.name] ? level(MINE[o.name](), 0.8) : make(known(o.name))) : o.hand === 'box' ? level(bell(o.hz), 0.7) : o.hand === 'toy' ? level(bar(o.hz), 0.7) : note(o.hand, o.hz, o.dur); return { id: o.id, rate: 32000, sound: a, seconds: a.length / 32000 };
}
