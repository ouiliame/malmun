import type { Act, ActKind, ConceptId, Errand, GameTime, Heard, Item, ItemId, Json, LocalText, Person, PersonId, PlaceId, Response, Vec3 } from '../../core';
import type { Kit } from './kit';

/** A line in both languages. `{who}` is filled in; `{who|이/가}` picks the Korean particle; `{de:who}` elides in French.
 *  koC and frC are the casual forms, used when the two people speak that way. */
export interface Txt { ko: string; fr: string; en: string; koC?: string; frC?: string; check?: string }
/** Something worth saying here and now, with what it means. */
export interface Idea extends Txt { acts: Act[]; /** Said to a child or a friend: banmal, tu. */ casual?: boolean }
export interface Name { ko: string; fr: string; en: string }
export type Vars = Record<string, Name | string | number>;

/** One situation in progress. Plain JSON, saved whole. */
export interface Sit {
  id: string; kind: string; at: GameTime; stage: string; stageAt: GameTime;
  r: Record<string, PersonId>; p: Record<string, PlaceId>; i: Record<string, ItemId>; d: Record<string, Json>;
  /** The player knows of it, so it is written in the notebook. */
  shown: boolean; state: Errand['state']; title: LocalText; due?: GameTime;
  steps: { key: string; text: LocalText; done: boolean; place?: PlaceId; who?: PersonId; spot?: Vec3 }[];
  /** What came of it, in one line. */
  end?: LocalText;
}
/** Rules for one kind of situation. Causes come from the state of the city; nothing here waits for the player. */
export interface Kind {
  id: string;
  /** Days before another of the same kind. */ rest: number;
  /** Asked once an hour. Begin one and return true when the city gives cause. */
  find?(k: Kit): boolean;
  /** Twice a second while it lasts. */ tick?(s: Sit, k: Kit): void;
  minute?(s: Sit, k: Kit): void;
  /** Someone in it, or anyone at all, hears the player. null passes. */
  hear?(s: Sit, k: Kit, h: Heard<ActKind>): Response | null;
  /** Would `who` take this thing now? */ wants?(s: Sit, k: Kit, who: PersonId, item: Item): boolean;
  given?(s: Sit, k: Kit, who: PersonId, item: Item): void;
  /** Things to do on the spot, beyond talking. */ offers?(s: Sit, k: Kit, me: Person): { key: string; label: Txt; at: Vec3; rank?: number }[];
  did?(s: Sit, k: Kit, key: string): void;
  ideas?(s: Sit, k: Kit, who: PersonId): Idea[];
  /** People whose feet this situation holds for now. */ holds?(s: Sit): PersonId[];
}
/** Good or bad word of the player, carried from person to person. */
export interface Word { at: GameTime; to: PersonId; from: PersonId; about: string; feel: number; pred: ConceptId; told: boolean; done: boolean; name: PersonId }

declare module '../../core/contracts/services' {
  interface ErrandsService {
    /** Lines that would make sense to say to this person now, from whatever is going on. For help. */
    ideas?(who: PersonId): Idea[];
    /** Is this person tied up in a situation? Their own plans wait. */
    holds?(who: PersonId): boolean;
    /** People hoping the player will stop for them now. */
    calls?(): PersonId[];
    /** Where the errand on screen leads. */
    target?(): Vec3 | null;
    /** No metro today. */
    strike?(): boolean;
    /** Show this one on screen; null leaves the choice to the notebook. */
    pin?(id: string | null): void;
    /** Harmless trouble to be had right here; do it with { do: 'mischief', what: key }. */
    pranks?(): { key: string; label: Txt }[];
    /** What the player is running out of: rent, food, the one thing a dish still needs. */
    short?(): LocalText[];
    /** All situations, for tests and tools. */
    all?(): Sit[];
  }
}
declare module '../../core/contracts/events' {
  interface EventMap {
    'errand.opened': { id: string; kind: string }; 'errand.closed': { id: string; kind: string; how: string; good: boolean };
    'strike.called': { from: GameTime; to: GameTime }; 'strike.ended': { at: GameTime };
  }
}
