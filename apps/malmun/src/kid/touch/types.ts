import type { Item, ItemId, LocalText, Pose, Vec3 } from '../../core';
import type { Thing, Verb } from '../contract';

/** A line drawn with a crayon: colour number, thickness, then x, y, x, y in thousandths of the sheet. */
export interface Stroke { c: number; w: number; p: number[] }
export interface Picture { strokes: Stroke[]; /** What the child said it was. */ of?: LocalText }
export interface Spill { id: number; what: string; at: Vec3; /** 0..1.4 */ size: number; by: string; since: number; /** Who has remarked on it. */ seen: string[] }
/** What the child's whole body is busy with, when it is more than walking. */
export type Mode =
  | { is: 'ride'; item: ItemId; v: number }
  | { is: 'box'; item: ItemId; still: number }
  | { is: 'perch'; x: number; z: number; top: number; soft: boolean; h: number; v: number; from: number; id: string }
  | { is: 'hop'; a: Vec3; b: Vec3; t: number; then: Mode | null };
export interface TouchService {
  spills(): readonly Spill[]; /** Pours a puddle out, as when a cup falls over. */ spill(what: string, at: Vec3, size: number, by: string): Spill; wipe(id: number, by: string): void;
  /** What is in a cup or a jug: 0 empty .. 1 full. */ level(item: ItemId): { what: string; n: number } | null; fill(item: ItemId, what: string, n: number): void;
  pouring(): { from: ItemId; into: ItemId; since: number } | null;
  /** Cupboards standing open, `pl:12/f3`. */ open(): readonly string[]; shut(id: string): void; inside(id: string): Item[];
  picture(id: string): Picture | null; walls(): readonly { id: string; at: Pose }[]; /** Drawings hung on the fridge. */ hung(): readonly ItemId[];
  /** Asked by the paper on the screen. on: an item id, or `wall`. */ sheet(): { on: string; at?: Pose } | null; drawn(strokes: Stroke[] | null): void;
  mode(): Mode | null; /** Cannot be seen: under a box and keeping still. */ hidden(): boolean; /** Ends what the body is at. */ leave(): void;
  kite(): { up: number; at: Vec3 } | null;
  /** Lets go of a thing anywhere, with a speed; it falls, bounces and rolls. */ send(item: ItemId, from: Pose, v: Vec3, by: string | null): void;
}
declare module '../../core/contracts/services' { interface ServiceMap { touch: TouchService } }
declare module '../../core/contracts/events' { interface EventMap {
  'touch.spilled': { id: number; what: string; at: Vec3; by: string }; 'touch.wiped': { id: number; by: string }; 'touch.poured': { into: ItemId; what: string; n: number; over: boolean };
  'touch.opened': { id: string; open: boolean }; 'touch.drew': { on: string }; 'touch.thrown': { item: ItemId; by: string }; 'touch.caught': { item: ItemId; by: string }; 'touch.mode': { is: Mode['is'] | null; was: Mode['is'] | null };
} }
declare module '../contract' {
  /** as: what to print instead of the verb's usual word, `타기` for getting on a bicycle. */
  interface Thing { as?: Partial<Record<Verb, LocalText>> }
  interface HandsService { /** What the child is looking at or holding up: the answer to "이거 뭐야?" */ pointing(): Thing | null }
}
