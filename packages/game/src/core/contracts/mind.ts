import type { ConceptId, GameTime, PersonId, PlaceId } from './base';
import type { Act, Prop } from './meaning';

/** One thing one person remembers. Gossip is a memory with `from`. */
export interface Memory {
  id: number; at: GameTime; about: (PersonId | PlaceId)[];
  /** What happened, as a claim that can be spoken in either language. */
  what: Prop | Act; by: PersonId | null; place: PlaceId | null;
  /** How it is known. */
  how: 'did' | 'saw' | 'heard' | 'told'; from?: PersonId;
  /** 0..1. Fades with time unless recalled; dropped near 0. */
  weight: number;
  /** -1 bad .. 1 good, for the one who remembers. */
  feel: number;
  /** 0..1 belief. Falls each time a story is retold. */
  sure: number;
}
/** What one person thinks of another. Not symmetric. All -1..1 except `known` 0..1. */
export interface Opinion { like: number; trust: number; respect: number; draw: number; known: number; /** Favours owed to them; negative when they owe. */ owes: number; /** The level of speech agreed between them. */ speech: 'casual' | 'polite' | 'formal'; met: GameTime; last: GameTime }
/** What a person means to do next. */
export interface Intent { why: ConceptId; act: string; place?: PlaceId; with?: PersonId[]; from: GameTime; until: GameTime; rank: number }
