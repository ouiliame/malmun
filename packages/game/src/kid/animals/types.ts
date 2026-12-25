import type { GameTime, ItemId, LocalText, PlaceId, Pose } from '../../core';
import type { Ear, Pet, PetId } from '../contract';

export type Kind = 'dog' | 'cat' | 'rabbit' | 'pigeon' | 'crab';
/** What a body can be seen doing. The first ten are the contract's; the rest are ours, and a view that does not know one draws it standing. */
export type Act = Pet['act'] | 'tilt' | 'paw' | 'high' | 'roll' | 'dead' | 'spin' | 'bow' | 'stretch' | 'scratch' | 'shake' | 'sniff' | 'pee' | 'whine' | 'listen' | 'nose' | 'guilty' | 'lick' | 'jump' | 'tremble' | 'sick'
  | 'loaf' | 'groom' | 'arch' | 'rub' | 'knead' | 'hop' | 'flop' | 'thump' | 'nibble' | 'fly' | 'peck' | 'hide' | 'pinch';
/** What one of them is set on. Plain JSON. */
export interface Goal { k: string; /** Tick at which it lets go. */ until: number; to?: Pose; who?: Ear; item?: ItemId; n?: number; act?: Act }
export interface Beast {
  id: PetId; kind: Kind; name: LocalText; pose: Pose; place: PlaceId | null; act: Act; /** Tick the act began. */ since: number;
  fond: number; look: number; goal: Goal; home: Pose;
  /** Who it is looking at. */ gaze: Ear | null;
  /** 0..1 each. Joy wags the tail; fear lays the ears back. */ joy: number; fear: number; ill: number; fed: number;
  /** Item type in its mouth. */ mouth: string | null; /** Metres a second just now. */ speed: number;
  /** On a bed or a wall: not carried by the ground. */ up: boolean;
}
export type Trick = 'sit' | 'wait' | 'paw' | 'high' | 'come' | 'down' | 'dead' | 'spin' | 'belly' | 'fetch' | 'drop' | 'nose' | 'quiet';
export interface AnimalsService {
  all(): Beast[]; get(id: string): Beast | undefined; near(kind: Kind, at: { x: number; z: number }, within: number): Beast | undefined;
  /** What Kong has learnt: how sure he is of each trick, the words he knows for it that you taught him, and whose names he knows. */
  learnt(): { tricks: Record<Trick, number>; words: { word: string; trick: Trick; sure: number }[]; names: string[] };
  /** Kong's bowl, cushion, and the rabbit's hutch, where they stand. */ props(): Prop[];
  /** Make him poorly, or notice that he is. */ sicken(by: number, why: string): void; bowl(): number;
  /** Kong is outside with you by your leave. */ out(yes?: boolean): boolean;
}
export interface Prop { id: string; kind: 'bowl' | 'cushion' | 'hutch' | 'carrots'; at: Pose; full: number }
export const BALL = 'kid_ball', SOCK = 'kid_sock', CARROT = 'kid_carrot', CRAB = 'kid_crab';

declare module '../../core/contracts/services' { interface ServiceMap { /** src/kid/animals */ animals: AnimalsService } }
declare module '../../core/contracts/events' { interface EventMap {
  /** A sound from an animal: 'bark', 'whine', 'meow'. */ 'kid.cry': { pet: PetId; cry: string; at: GameTime };
  /** Kong did, or did not do, what he was asked. */ 'kid.trick': { trick: Trick; done: boolean; word: string };
} }
