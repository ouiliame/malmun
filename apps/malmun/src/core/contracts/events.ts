import type { ConceptId, DoorId, GameTime, HouseholdId, ItemId, LocalText, Money, PersonId, PlaceId, Vec3 } from './base';
import type { Action, ActionResult } from './action';
import type { Utterance } from './meaning';
import type { BondKind, Job, Needs } from './world';

/** Facts that already happened. Add your own from your folder:
 *  declare module '<path>/core/contracts/events' { interface EventMap { 'metro.arrived': { station: string } } } */
export interface EventMap {
  'time.minute': { now: GameTime }; 'time.hour': { now: GameTime; hour: number }; 'time.day': { now: GameTime; day: number }; 'time.month': { now: GameTime; month: number };
  'action.done': { by: PersonId; action: Action; result: ActionResult; at: Vec3; place: PlaceId | null };
  'place.entered': { who: PersonId; place: PlaceId }; 'place.left': { who: PersonId; place: PlaceId };
  'door.moved': { door: DoorId; open: boolean; by: PersonId | null };
  'talk.opened': { talk: number; people: PersonId[] }; 'talk.said': { talk: number | null; line: Utterance }; 'talk.closed': { talk: number; people: PersonId[] };
  'money.moved': { from: PersonId | PlaceId | HouseholdId | null; to: PersonId | PlaceId | HouseholdId | null; money: Money; why: ConceptId };
  'item.moved': { item: ItemId; by: PersonId | null }; 'item.used': { item: ItemId; type: string; by: PersonId };
  'need.low': { who: PersonId; need: keyof Needs; value: number }; 'body.fainted': { who: PersonId }; 'body.ill': { who: PersonId; what: ConceptId }; 'body.well': { who: PersonId };
  'job.hired': { who: PersonId; job: Job }; 'job.left': { who: PersonId; place: PlaceId; why: 'quit' | 'fired' | 'ended' }; 'job.shift': { who: PersonId; place: PlaceId; hours: number; paid: Money };
  'home.rented': { household: HouseholdId; home: PlaceId }; 'home.lost': { household: HouseholdId; home: PlaceId };
  'bond.made': { a: PersonId; b: PersonId; kind: BondKind }; 'bond.ended': { a: PersonId; b: PersonId; kind: BondKind };
  'life.born': { who: PersonId; parents: PersonId[] }; 'life.died': { who: PersonId };
  'law.broken': { by: PersonId; what: ConceptId; place: PlaceId | null; at: Vec3 }; 'law.fined': { who: PersonId; money: Money; what: ConceptId };
  'word.met': { lemma: string; text: string; how: 'heard' | 'read' | 'said' };
  /** For the player: a line at the edge of the screen. Keep these few. */
  'notice': { text: LocalText; tone: 'plain' | 'good' | 'bad' };
}
export type EventName = keyof EventMap;
/** Handlers run in order after the system that emitted has finished its step. */
export interface Bus {
  emit<K extends EventName>(name: K, data: EventMap[K]): void;
  on<K extends EventName>(name: K, fn: (data: EventMap[K]) => void): () => void;
}
