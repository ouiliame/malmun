import type { ConceptId, GameTime, ItemId, LocalText, PersonId, PlaceId } from '../../core';

/** Everything this folder remembers. Plain JSON, saved whole. */
export type Stage = 'none' | 'acquainted' | 'friends' | 'dating' | 'engaged' | 'married' | 'apart';
export type HurtKind = 'stood_up' | 'chores' | 'forgot_day' | 'words' | 'absent' | 'promise' | 'lie';
/** Something that still stands between two people. It fades slowly by itself and quickly once named and put right. */
export interface Hurt { kind: HurtKind; at: GameTime; weight: number; /** They have said it aloud. */ told: boolean; /** The player has apologised for this very thing. */ sorry: boolean }
/** The player and one other person. */
export interface Tie {
  who: PersonId; stage: Stage; since: GameTime; met: GameTime;
  /** City minutes spent in the same room, ever and this week. */
  minutes: number; week: number; lastSeen: GameTime;
  hurts: Hurt[]; /** Bare apologies lately; each is worth less than the last. */ sorries: number;
  flirts: number; dates: number; livesWith: boolean;
  /** Parents of theirs who have met the player. */ parentsMet: PersonId[];
  wedding?: GameTime; /** Married at the town hall, by PACS, or before friends only. */ bond?: 'registered' | 'pacs' | 'witnessed';
  wantsChild?: boolean; /** Whose home they share. */ home?: 'mine' | 'theirs'; asked: Record<string, GameTime>;
}
export type PlanKind = 'date' | 'meal' | 'parents' | 'wedding' | 'holiday' | 'birthday' | 'funeral' | 'guest';
/** An appointment real people keep: they set off for it, wait, and remember who came. */
export interface Plan {
  id: string; kind: PlanKind; place: PlaceId; from: GameTime; until: GameTime; host: PersonId; guests: PersonId[]; title: LocalText;
  state: 'set' | 'on' | 'kept' | 'missed' | 'off'; /** When the player walked in. */ came?: GameTime; minutes: number; lines: number; gift?: ItemId; /** Rude words to an elder at the table. */ slights: number;
  asked: number; holiday?: string; /** The player said they would come. */ agreed: boolean; /** The hour-before reminder went out. */ rung?: boolean; /** They rang to ask where the player was. */ rang?: boolean; done?: number;
}
/** A question somebody put to the player and is waiting on. */
export interface Pending { from: PersonId; what: string; at: GameTime; plan?: string }
export interface HeardWord { n: number; text: string; en?: string; said?: GameTime; from: PersonId }
export interface ChildRecord {
  who: PersonId; parents: PersonId[]; adopted: boolean; named: boolean; /** Last birthday counted. */ years: number;
  words: Record<string, HeardWord>; /** How many words have been spoken near this child. */ heard: number;
  /** Mistakes picked up from the player. School clears them, and then the child corrects the player. */
  borrowed: { got: string; better: string; fixed: boolean }[];
  /** An insult overheard at home. */ rude: string[];
  /** 0..1 how well they speak, against what their age allows. */ tongue: number;
  /** 0..1 sense of being looked after. */ safe: number; upset: 'hungry' | 'scared' | 'lonely' | null; upsetSince: GameTime; waiting?: GameTime; lastSaid: GameTime;
}
export type Chore = 'dishes' | 'floor' | 'laundry' | 'rubbish';
export interface HomeState { chores: Record<Chore, number>; /** Minutes of housework per person, recent weeks weighing most. */ done: Record<PersonId, number>; suppers: number; lastSupper: GameTime }
/** A line in the family book. */
export interface Entry { at: GameTime; who: PersonId[]; text: LocalText }

export interface HomeService {
  tie(who: PersonId): Tie | null; ties(): Tie[];
  /** Appointments not yet over, soonest first. */
  plans(who?: PersonId): Plan[];
  /** Where family life needs this person now; the mind should not send them elsewhere. */
  expected(who: PersonId): { place: PlaceId; until: GameTime; why: ConceptId } | null;
  /** The next thing the player and this person have agreed on. The only record of it: the mind, the notebook and the clock all read this one. */
  meeting(who: PersonId): Plan | null;
  /** Write an appointment down. Two people never hold two at once: the one they already have comes back instead. */
  arrange(who: PersonId, what: { pred: ConceptId; place: PlaceId; at: GameTime }): Plan;
  /** What the player already has at that hour: another meeting, or work. */
  clash(at: GameTime): LocalText | null;
  /** What the player knows about somebody, a line each: how they met, their work, what each has told the other, what is owed. */
  notes(who: PersonId): LocalText[];
  /** Blood, marriage or upbringing: nobody of these is ever a date. */
  related(who: PersonId): boolean;
  child(who: PersonId): ChildRecord | null;
  home(): HomeState; book(): Entry[]; expecting(): { due: GameTime; parents: PersonId[]; adoption: boolean } | null;
  /** How things stand with someone, in one plain sentence. */
  standing(who: PersonId): LocalText; /** 어머니, ma femme, a friend: what this person is to the player. */ relation(who: PersonId): LocalText;
  waitingOn(): Pending | null;
}
declare module '../../core/contracts/services' { interface ServiceMap { /** src/life/family: the player's ties, appointments, children and home. */ home: HomeService } }
declare module '../../core/contracts/events' {
  interface EventMap {
    'family.stage': { who: PersonId; stage: Stage; was: Stage }; 'family.plan': { id: string; state: Plan['state'] };
    'family.hurt': { who: PersonId; kind: HurtKind }; 'family.mended': { who: PersonId; kind: HurtKind };
    'child.word': { who: PersonId; lemma: string; text: string }; 'child.birthday': { who: PersonId; age: number };
  }
}
