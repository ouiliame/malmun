import type { Act, ActionResult, ConceptId, GameTime, LocalText, Meaning, PersonId, PlaceId, Token, Utterance } from '../../core';

/** Additions to the shared contracts, by declaration merging. Import nothing from here: sim.service('dialogue') and sim.service('phrasebook') are typed everywhere. */
declare module '../../core/contracts/services' {
  interface ServiceMap { dialogue: DialogueService; phrasebook: PhrasebookService }
}
declare module '../../core/contracts/events' {
  interface EventMap {
    /** Someone starts speaking in a talk; the mouth moves for this many real seconds. */
    'talk.turn': { talk: number; by: PersonId; line: number; seconds: number; slow: boolean };
    /** What was just said changed how the listener feels about the speaker. */
    'talk.felt': { talk: number | null; who: PersonId; about: PersonId; delta: number };
    'phrase.kept': { id: number };
  }
}
declare module '../../core/contracts/module' {
  /** paced: answers wait their turn and take time to say. Absent: answers come at once, as headless tests expect. The talk view turns it on. */
  interface Settings { turns?: 'paced' }
}

declare module '../../core/contracts/meaning' {
  /** An order that corrects an earlier one. Absent: a new line, added to the bill.
   *  'to': the line on the bill for this thing becomes this many ("아니요, 두 잔만", "deux, pas quatre"). 'less': this many are taken off ("두 개는 빼 주세요").
   *  `instead`: this comes in place of that, keeping the number unless one is said ("커피로 바꿔 주세요", "plutôt un thé"). A thing left open is 'item.thing': the last line on the bill.
   *  In a 'cancel' act, a line with qty.vague 'all' takes the whole line off. */
  interface Line { change?: 'to' | 'less'; instead?: Ref }
  /** Set by the talk on every reply: the act it replies to. A yes to an order, to an offer and to a piece of news are three different sentences in both languages. */
  interface Meaning { answers?: Act }
}

/** One thing the player might want to say now, with its sentence. */
export interface Idea {
  id: string; en: string; text: string; tokens: Token[]; meaning: Meaning;
  /** What can be swapped inside the sentence without breaking it. */
  vary?: { /** The player's own name, still to be filled in. */ name?: string; qty?: number; max?: number; what?: ConceptId; whats?: { concept: ConceptId; text: string; en: string }[] };
}
export interface DialogueService {
  /** Walk up to someone and catch their eye. Nobody has said anything yet. */
  approach(who: PersonId): ActionResult;
  /** The player walks off. Without a goodbye, people notice. */
  leave(): void;
  /** The player is typing or choosing words: the listener waits longer. */
  thinking(): void;
  /** Point at something; the next line's "this" means it. Null lowers the hand. */
  point(what: ConceptId | null): void;
  pointed(): ConceptId | null;
  /** Finish the line being spoken and go to the next one. */
  hurry(): void;
  /** Things that could be pointed at here, most useful first. */
  around(): { concept: ConceptId; name: LocalText }[];
  ideas(limit?: number): Idea[];
  /** The same idea with another number, another thing, or the player's real name. */
  vary(idea: Idea, change: { qty?: number; what?: ConceptId; name?: string }): Idea;
  /** A name if the player has learned it, otherwise what anyone can see: "the baker", "a woman". */
  called(who: PersonId): LocalText & { known: boolean };
  /** True once somebody has explained the word in person; then its English shows at every level of help. */
  explained(lemma: string): boolean;
  /** Seconds this line takes to say. */
  seconds(line: { text: string }, slow?: boolean): number;
}
export interface Phrase {
  id: number; kind: 'said' | 'heard' | 'word'; text: string; en: string; tokens: Token[];
  /** The way a native speaker would put it, when it differed. */
  better?: string; at: GameTime; with: PersonId | null; place: PlaceId | null; times: number; last: GameTime;
}
export interface PhrasebookService {
  all(): Phrase[];
  /** Keep a line somebody said, or one word of it. */
  keep(line: Utterance, word?: Token): Phrase;
  drop(id: number): void; has(text: string): boolean;
}
