/** What this folder adds to the shared contracts. All optional, so the core's stub still fits. */
import type { LocalText, PlaceId, Vec3 } from '../../core';
export type Side = 'n' | 's' | 'e' | 'w';
/** A window in an outer wall; `at` runs along x for n and s, along z for e and w. Heights are above the floor. */
export interface Window { side: Side; at: number; w: number; y0: number; y1: number; room: string }
export interface Lamp { x: number; y: number; z: number; kind: 'panel' | 'globe' | 'tube' | 'shade' | 'lantern' | 'chandelier'; color: number; power: number; room: string }
/** [pattern, colour] for floor and walls; see PAT in kit.ts. */
export interface Finish { floor: [number, number]; wall: [number, number]; dado?: [number, number, number]; ceiling?: number }
/** Colours of one household or shop, picked once so its rooms belong together. */
export interface Tone { wall: number; wall2: number; wood: number; accent: number; soft: number }
declare module '../../core/contracts/world' {
  interface Interior { windows?: Window[]; lamps?: Lamp[]; finish?: Record<string, Finish>; /** Edges where two rooms meet without a wall. */ gaps?: { x0: number; z0: number; x1: number; z1: number }[]; /** Clear inner rectangle, inside the lining. */ box?: { x0: number; z0: number; x1: number; z1: number }; /** Where one comes in, local frame. */ entry?: { x: number; z: number }; seed?: number; tone?: Tone }
  interface Furniture { /** Several people can use it: seats of a sofa, sides of a double bed. */ seats?: { x: number; z: number; yaw: number }[]; /** Where staff stand to serve. */ behind?: { x: number; z: number; yaw: number }; /** Seat or mattress height. */ rest?: number; look?: number }
}
declare module '../../core/contracts/services' {
  interface InteriorsService { /** Nothing but open doorways between two points of one place. */ sees?(place: PlaceId, a: Vec3, b: Vec3): boolean; /** Walking line inside one place, around the furniture. Null when there is none. */ path?(place: PlaceId, from: Vec3, to: Vec3): Vec3[] | null; /** What a piece of furniture is called here. */ name?(kind: string): LocalText }
}
