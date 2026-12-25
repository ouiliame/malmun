import type { ConceptId, DoorId, GameTime, Item, ItemId, Json, LocalText, Money, PersonId, PlaceId, PlaceKind, Ref } from '../../core';

/** What this folder adds to the contracts. Money stays whole won or euro cents.
 *  A month is one lived week, so rents and other monthly sums are about a quarter of a real month's; hourly wages and prices are real. */
declare module '../../core/contracts/services' {
  interface ServiceMap { trade: TradeService; homes: HomesService; bank: BankService; shift: ShiftService; shop: ShopService }
}
declare module '../../core/contracts/events' {
  interface EventMap {
    'trade.sold': { place: PlaceId; type: string; qty: number; money: Money; to: PersonId | null };
    /** Someone left without paying. */ 'trade.unpaid': { who: PersonId; place: PlaceId; money: Money };
    'shift.began': { place: PlaceId }; 'shift.task': { place: PlaceId; task: Task }; 'shift.judged': { good: boolean; note: LocalText }; 'shift.ended': { slip: PaySlip };
    /** A paper the view should lay on the screen. */ 'work.paper': { paper: 'shelf' | 'cards' | 'homes' | 'ledger' | 'bank'; place: PlaceId };
  }
}

export interface Good { type: string; name: LocalText; price: Money; left: number }
export interface Sale {
  place: PlaceId; lines: { type: string; qty: number; each: Money; /** How many of these have been brought. */ came?: number }[]; total: Money;
  /** Eaten here: brought to the table, paid before leaving. Otherwise paid first and then handed over. */ served: boolean; tries: number; since: GameTime;
  /** Said by the customer. Absent: not asked or not answered yet. */ how?: 'here' | 'takeaway'; /** Last word about the order. */ last?: GameTime; /** When it was settled and sent to the kitchen. */ sent?: GameTime; /** Wishes for the kitchen: not spicy, well done. */ wishes?: string[]; /** Something was replaced after a complaint. */ mended?: boolean;
}
export interface TradeService {
  /** Goods on sale now with today's price. */ goods(place: PlaceId): Good[];
  price(place: PlaceId, type: string, who?: PersonId): Money; left(place: PlaceId, type: string): number;
  /** What the words point at, among this shop's goods. */ find(place: PlaceId, what: Ref): string | null;
  /** The open bill of this person here. */ bill(who: PersonId, place: PlaceId): Sale | null;
  order(who: PersonId, place: PlaceId, type: string, qty: number): number; settle(who: PersonId, place: PlaceId): boolean;
  /** Goods sold by someone else's hands: the player at work. */ sold(place: PlaceId, type: string, qty: number, to: PersonId | null, money: Money): void;
  /** Can a price be argued here? */ haggles(place: PlaceId): boolean;
  /** What stands in front of somebody who is eating here: theirs until they leave the room. */ table(who: PersonId): Item[];
}
export interface Listing { home: PlaceId; rent: Money; deposit: Money; fee: Money; note: LocalText; address: string; addressEn: string }
export interface HomesService { listings(): Listing[]; lease(): Lease | null; rent(who: PersonId, home: PlaceId): { ok: boolean; why?: string }; leave(): void }
export interface Lease { home: PlaceId; rent: Money; deposit: Money; since: GameTime; due: GameTime; owed: Money; heating: Money }
export interface BankService { balance(): Money; debt(): Money; limit(): Money }
export interface JobView { id: string; place: PlaceId; role: ConceptId; title: LocalText; card: LocalText; mode: Mode; wage: Money; /** What the card offered. Raises go no further than half as much again. */ base?: Money; /** Day of the last raise. */ raised?: number; shifts: ([number, number] | null)[]; lang: number }
export type Mode = 'counter' | 'kitchen' | 'dawn' | 'dock' | 'office' | 'courier' | 'tutor';
export interface Want { type: string; qty: number }
/** One moment of work. `line` is what somebody said to you; the answer is what your hands do. */
export type Task =
  | { kind: 'serve'; line: LocalText; from: PersonId | null; want: Want[]; total: Money; until: GameTime; second: boolean }
  | { kind: 'change'; line: LocalText; from: PersonId | null; total: Money; given: Money; until: GameTime }
  | { kind: 'show'; line: LocalText; from: PersonId | null; want: string; until: GameTime }
  | { kind: 'hands'; line: LocalText; from: PersonId | null; verb: string; thing: string; qty: number; verbs: string[]; things: string[]; until: GameTime }
  | { kind: 'deliver'; line: LocalText; from: PersonId | null; home: PlaceId; doors: DoorId[]; address: LocalText; parcel: ItemId; until: GameTime }
  | { kind: 'teach'; line: LocalText; from: PersonId | null; answer: string[]; until: GameTime };
export type Answer = { tray: Want[] } | { change: Money } | { point: string } | { verb: string; thing: string; qty: number } | { word: string } | { pass: true };
export interface Shift { place: PlaceId; mode: Mode; from: GameTime; until: GameTime; began: GameTime; done: number; good: number; of: number; tips: Money; task: Task | null; next: GameTime; away: number; last: LocalText | null; /** Until when this shift asked for time to run fast. */ skip?: GameTime; /** The goods within reach at a counter this shift. */ shelf: string[] }
export interface PaySlip { place: PlaceId; title: LocalText; hours: number; wage: Money; paid: Money; tips: Money; good: number; of: number; says: LocalText }
export interface ShiftService { now(): Shift | null; job(): JobView | null; /** 0..1: what the boss thinks of the work. */ standing(): number; begin(): string | null; answer(a: Answer): boolean; stop(): void; verbs(): Record<string, LocalText>; things(): Record<string, LocalText> }
export interface OwnShop { place: PlaceId; trade: PlaceKind; name: string; rent: Money; margin: number; regard: number; stock: Record<string, number>; hands: PersonId[]; open: [number, number]; days: { day: number; sold: number; took: Money; cost: Money; missed: number }[] }
export interface ShopService { toLet(): { place: PlaceId; rent: Money }[]; mine(): OwnShop | null; open(place: PlaceId, trade: PlaceKind, name: string): string | null; stock(type: string, qty: number): boolean; margin(m: number): void; hire(who: PersonId): string | null; take(): Money; close(): void }

/** Everything this folder must save. */
export interface State {
  stock: Record<string, Record<string, number>>; bills: Record<string, Sale>; regulars: Record<string, number>; banned: Record<string, GameTime>;
  lease: Lease | null; openings: JobView[]; job: JobView | null; standing: number; shifts: number; missed: number; warned: number; attended: number; experience: Partial<Record<Mode, number>>; claimed: Mode | null;
  shift: Shift | null; bank: Money; debt: Money; shop: OwnShop | null; rng: number[]; aid: Money; n: number; /** Places the player was sent away from. */ fired?: { place: PlaceId; at: GameTime }[]; /** Homes the agent has opened for a look. */ shown?: PlaceId[];
}
export type Box = { s: State };
export const asJson = (s: State) => s as unknown as Json;

/** The gazetteer's knowledge of the town, when that folder is running. Only what this folder reads. */
interface Lore { price(type: string, place: PlaceId): Money; rent(home: PlaceId): { month: Money; deposit: Money }; street(id: string): LocalText; address(place: PlaceId): LocalText }
export const loreOf = (sim: { service(name: never): unknown }): Lore | null => { try { return sim.service('lore' as never) as Lore; } catch { return null; } };
