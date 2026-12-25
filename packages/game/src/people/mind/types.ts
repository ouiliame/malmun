import type { ConceptId, GameTime, Intent, LocalText, Memory, Meaning, Money, Person, PersonId, PlaceId, Prop, Vec3 } from '../../core';

declare module '../../core/contracts/mind' {
  interface Memory {
    /** The same story in every head it reaches: the id of the first memory of it. */
    story?: number;
    /** How many mouths it passed through. */
    hops?: number;
    /** Somebody on the way changed it. */
    twisted?: boolean;
    /** Already brought up with the person it is about. */
    said?: boolean;
  }
}
declare module '../../core/contracts/services' {
  interface ServiceMap { /** Feelings, grudges, promises and rumours, beside `mind`. */ heart: HeartService }
}
declare module '../../core/contracts/events' {
  interface EventMap {
    /** Somebody turned against somebody. */ 'mind.sore': { who: PersonId; against: PersonId; heat: number; why: ConceptId };
    'mind.forgave': { who: PersonId; whom: PersonId };
    'mind.told': { from: PersonId; to: PersonId; memory: Memory };
    'mind.quarrel': { a: PersonId; b: PersonId; about: ConceptId };
    'mind.kept': { pledge: Pledge }; 'mind.broke': { pledge: Pledge };
    /** Something was reported at the police desk. */ 'mind.case': { officer: PersonId };
    /** Two people agreed on 말 놓기 or on se tutoie. */ 'mind.speech': { a: PersonId; b: PersonId; speech: 'casual' | 'polite' | 'formal' };
  }
}

export type FeelingName = 'joy' | 'anger' | 'sad' | 'fear' | 'shame' | 'tender';
export type Feelings = Partial<Record<FeelingName, number>>;
export interface Grudge { heat: number; since: GameTime; why: ConceptId; /** How often this person did harm. */ hurts: number; /** Apologies already heard since the last harm. */ sorry: number; /** Times it came to words. After a few they avoid each other instead. */ rounds?: number; /** When it was last said to their face. After that it rests for some days. */ vented?: GameTime }
/** A promise or a debt. `by` gave it, `to` counts on it. */
export interface Pledge {
  id: number; by: PersonId; to: PersonId; kind: 'meet' | 'money' | 'do'; what: Prop;
  made: GameTime; due: GameTime; place?: PlaceId; money?: Money; paid?: Money; state: 'open' | 'kept' | 'broken'; /** Seen waiting since. */ waited?: GameTime;
}
export type GoalKind = 'confront' | 'apologize' | 'repay' | 'thank' | 'visit' | 'tell' | 'court' | 'comfort' | 'welcome' | 'invite' | 'ask_after';
export interface Goal { kind: GoalKind; who: PersonId; urge: number; since: GameTime; /** Memory or pledge behind it. */ of?: number }
/** A question this person put to somebody and still expects an answer to. */
export interface Pending { from: PersonId; kind: 'speech' | 'invite' | 'forgive' | 'guide' | 'howareyou' | 'where_from' | 'bed' | 'case' | 'place'; prop?: Prop; at: GameTime }
export interface Mind {
  mem: Memory[]; feel: Feelings; intent: Intent | null; /** When to think again. */ next: GameTime;
  /** Arrived and settled into the intent. */ set: boolean;
  sore: Record<PersonId, Grudge>; goals: Goal[]; ask: Pending | null;
  /** Last exchange with each person, to keep encounters rare. */ met: Record<PersonId, GameTime>;
  /** Questions already put to the player. */ asked?: string[];
  /** What the player told them, or what they had from somebody the player told. */ told?: Told[];
  /** What the player knows of them, in their own words. */ facts?: Record<string, LocalText>;
  /** Where the two first spoke. */ first?: { at: GameTime; place: PlaceId | null; street?: string };
  /** The place last spoken of with the player: "is it far?" means that one. */ topic?: PlaceId;
  /** Greeted the player on this day. */ hello?: number; /** Last line of speech already weighed. */ line?: number;
}
/** One thing the player said about themselves. */
export interface Told { key: string; at: GameTime; what?: string; /** Who passed it on. */ via?: PersonId; /** Brought up again already. */ back?: boolean }
export interface HeartService {
  /** What this person has told the player: work, family, tastes. For the page about them. */ facts(who: PersonId): LocalText[];
  /** What the player told them, newest first. */ told(who: PersonId): Told[];
  /** Where and when the two first spoke. */ first(who: PersonId): { at: GameTime; place: PlaceId | null; street?: string } | null;
  /** The strongest feeling now, for faces and voices; null when even. */
  feeling(who: PersonId): { name: FeelingName; strength: number } | null;
  feel(who: PersonId, what: FeelingName, by: number): void;
  grudge(who: PersonId, against: PersonId): Grudge | null;
  /** Something somebody did, noticed by everyone who could see it. value: -1 vile .. 1 noble; read from the act when left out. */
  witness(what: Prop, by: PersonId, opt?: { to?: PersonId; at?: Vec3; value?: number; weight?: number; /** Only the two of them know. */ unseen?: boolean }): void;
  /** Tell one memory (or the one most worth telling); it may change on the way. */
  tell(from: PersonId, to: PersonId, memory?: Memory): Memory | null;
  promise(p: Omit<Pledge, 'id' | 'made' | 'state'>): Pledge;
  promises(who: PersonId): Pledge[];
  /** Pairs of households at odds with each other in both directions. */
  feuds(): { a: PersonId[]; b: PersonId[]; heat: number }[];
  goals(who: PersonId): Goal[];
  /** Say something in this person's own manner towards somebody. */
  manner(who: PersonId, to: PersonId): Meaning['manner'];
  /** Who would hear and see something here, awake and near enough. */
  witnesses(at: Vec3, place: PlaceId | null, except?: PersonId[]): Person[];
}
