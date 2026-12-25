import type { Bond, ConceptId, GameTime, HouseholdId, Intent, LocalText, Money, PersonId, PlaceId, Prop } from '../../core';
import type { Origin } from './names';

/** How somebody is related to somebody: "she is my mother-in-law". */
export interface Kin { key: string; /** What the relative is, seen from the first person: 시어머니, belle-mère. */ word: LocalText; /** 1 closest. */ steps: number }
/** People come together: a wedding, a funeral, a first birthday. Guests go of their own accord. */
export interface Gathering { id: number; kind: 'wedding' | 'funeral' | 'first_birthday'; for: PersonId[]; place: PlaceId; from: GameTime; until: GameTime; guests: PersonId[] }
/** Something the town talks about, newest last. */
export interface News { id: number; at: GameTime; what: Prop; who: PersonId[]; place: PlaceId | null; text: LocalText }
/** A stall in the street: where its trader stands and which way they look. */
export interface Pitch { x: number; y: number; z: number; yaw: number }
export interface Away { to: string; since: GameTime; why: 'study' | 'work' | 'moved'; back?: GameTime; family?: PersonId[] }
/** A parent, child, brother or sister who lives in another city. Only spoken of. */
export interface Elsewhere { rel: 'parent' | 'child' | 'sibling'; sex: 'f' | 'm'; given: string; city: string }
export interface TownService {
  // ---------- days ----------
  /** The whole of one day for one person, in order and without gaps: sleep, meals, work, school, errands, friends. Pure: ask as often as you like, for any day (sim.now / DAY). */
  agenda(who: PersonId, day?: number): Intent[];
  /** What their routine has them doing at this moment. Null for the dead, the absent and the player. */
  routine(who: PersonId, at?: GameTime): Intent | null;
  /** The café, grocer, bar… this person always goes to. */
  haunt(who: PersonId, kind: string): PlaceId | null;
  /** The stall in the street this trader keeps, if they keep one. */
  pitch(who: PersonId): Pitch | null;
  /** Where a shopper stands at the street market now: in front of a stall somebody keeps. */
  browse(who: PersonId): Pitch | null;
  /** The fish auction of that day: from, until (hours), where. Null when there is none. */
  auction(day?: number): [number, number, PlaceId] | null;
  /** Opening hours, less the big family holidays, when only a few stay open. */
  open(place: PlaceId, at?: GameTime): boolean;
  // ---------- ties ----------
  /** What b is to a, by blood or marriage; null for others. */
  kin(a: PersonId, b: PersonId): Kin | null;
  /** What a calls b to their face: 언니, 사장님, 민준아, maman, madame. Pass `stranger` when a does not know b's name. */
  address(a: PersonId, b: PersonId, stranger?: boolean): LocalText;
  /** Everyone tied to this person, closest first, each once. */
  circle(who: PersonId): PersonId[];
  // ---------- facts ----------
  age(who: PersonId): number;
  /** Lives in the city now: not dead, not moved away. */
  here(who: PersonId): boolean;
  title(role: ConceptId, sex: 'f' | 'm'): LocalText;
  /** Where the family came from. For faces, names and conversation. */
  origin(who: PersonId): Origin; bornHere(who: PersonId): boolean;
  elsewhere(who: PersonId): Elsewhere[];
  /** Who runs a shop, inn, workshop or office. */
  head(place: PlaceId): PersonId | null;
  school(who: PersonId): PlaceId | null;
  /** True things this person can say about themselves, most usual first. */
  about(who: PersonId): Prop[];
  /** When a couple's child is due. */
  expecting(who: PersonId): GameTime | null;
  news(limit?: number, about?: PersonId): News[];
  gatherings(who?: PersonId): Gathering[];
  /** Posts nobody holds, longest empty first. */
  vacancies(): { place: PlaceId; role: ConceptId; since: GameTime }[];
  // ---------- changing things ----------
  /** Move people into a home together (null: they have none). Leaves the old household to those who stay. */
  settle(who: PersonId[], home: PlaceId | null, terms?: { rent: Money; rentTo: PersonId | null }): HouseholdId;
  /** Somebody new comes to live here; returns the people. */
  newcomers(n?: number): PersonId[];
  /** For tests and tools: only the slow changes of so many days, without living through them. */
  pass(days: number): void;
}
declare module '../../core/contracts/services' { interface ServiceMap { /** src/people/society: everyone's days, ties, names and news. */ town: TownService } }
declare module '../../core/contracts/events' {
  interface EventMap {
    'town.news': News; 'town.gathering': Gathering;
    'job.promoted': { who: PersonId; place: PlaceId; from: ConceptId; to: ConceptId };
    'life.moved': { who: PersonId[]; home: PlaceId | null; why: 'home' | 'arrived' | 'left' | 'returned' };
    'life.aged': { who: PersonId; age: number };
  }
}
/** What this folder saves. The starting town is made again from the seed, so only differences are kept. */
export interface State {
  added: Bond[]; removed: string[]; heads: [PlaceId, PersonId | null][]; origins: [PersonId, Origin, boolean][]; elsewhere: [PersonId, Elsewhere[]][];
  away: [PersonId, Away][]; expecting: { mother: PersonId; other: PersonId; due: GameTime }[]; gatherings: Gathering[]; news: News[]; empty: { place: PlaceId; role: ConceptId; since: GameTime }[]; n: number; ailing?: [PlaceId, number][];
}
