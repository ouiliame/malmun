import type { ConceptId, DoorId, GameTime, ItemId, LocalText, Money, PersonId, PlaceId, Vec3, VehicleId } from './base';
import type { Meaning } from './meaning';

/** Everything a person does, player or not, goes through sim.act(). Handlers check it, change the world and return a result. */
export type Action =
  | { do: 'go'; to: PlaceId | Vec3; run?: boolean } | { do: 'stop' }
  | { do: 'door'; door: DoorId; set: 'open' | 'close' | 'lock' | 'unlock' } | { do: 'knock'; door: DoorId }
  | { do: 'say'; text: string; to: PersonId[]; /** Set when a person of the city speaks; the player's is parsed. */ meaning?: Meaning }
  | { do: 'take'; item: ItemId; qty?: number } | { do: 'drop'; item: ItemId; qty?: number } | { do: 'put'; item: ItemId; place: PlaceId; furniture: string }
  | { do: 'give'; item: ItemId; to: PersonId; qty?: number } | { do: 'buy'; type: string; qty: number; from: PlaceId; /** Agreed price of all. */ price: Money }
  | { do: 'pay'; to: PersonId | PlaceId; money: Money; why: ConceptId }
  | { do: 'consume'; item: ItemId; qty?: number } | { do: 'cook'; recipe: string; at: string; place: PlaceId; items: ItemId[] }
  /** Sit, sleep, wash, toilet, work, watch, play: any `uses` of a piece of furniture. */
  | { do: 'use'; place: PlaceId; furniture: string; use: string; until?: GameTime }
  | { do: 'board'; vehicle: VehicleId; as: 'driver' | 'rider' } | { do: 'alight' } | { do: 'ride'; from: string; to: string }
  | { do: 'work'; place: PlaceId; until: GameTime } | { do: 'study'; topic: ConceptId; until: GameTime } | { do: 'wait'; until: GameTime }
  /** Wave, bow, handshake, bise, hug, kiss, point, shrug, dance, carry_child. */
  | { do: 'gesture'; what: string; to?: PersonId }
  | { do: 'wear'; item: ItemId } | { do: 'phone'; to: PersonId; text: string }
  | { do: 'mischief'; what: string; to?: PersonId | PlaceId | VehicleId };
export type ActionKind = Action['do'];
export type ActionOf<K extends ActionKind> = Extract<Action, { do: K }>;

export type ActionResult = { ok: true; note?: LocalText } | { ok: false; /** Stable code such as 'closed', 'no_money', 'too_far', 'locked', 'not_yours'. */ why: string; note?: LocalText };

/** Something the player could do right here. Shown as a prompt; the nearest with the highest rank is on the E key. */
export interface Offer { id: string; label: LocalText; action: Action; at: Vec3; rank: number }
