import type { Concept, GameTime, Json, PersonId } from './base';
import type { Action, ActionKind, ActionOf, ActionResult, Offer } from './action';
import type { Act, ActKind, ActOf, Utterance } from './meaning';
import type { EventMap, EventName } from './events';
import type { Response, ServiceMap, ServiceName, Talk } from './services';
import type { ItemType, Person } from './world';
import type { Beginning, Sim } from '../sim';

/** Every folder's index.ts default-exports one of these. No DOM and no three.js may be imported from it. */
export interface Module { id: string; setup(reg: Registry): void }

export interface Registry {
  sim: Sim;
  service<K extends ServiceName>(name: K, impl: ServiceMap[K]): void;
  system(s: System): void;
  concepts(list: Concept[]): void;
  items(list: ItemType[]): void;
  /** One handler per kind of action. A later one receives the earlier as `next` and may defer to it. */
  action<K extends ActionKind>(kind: K, fn: (by: Person, a: ActionOf<K>, next: () => ActionResult) => ActionResult): void;
  /** Claims an act of speech: a baker claims 'order' at her counter. Return null to pass. Highest rank is asked first; the mind answers what nobody claims. */
  reaction<K extends ActKind>(kind: K, rank: number, fn: (h: Heard<K>) => Response | null): void;
  /** Things the player could do at this moment. Called about four times a second. */
  offers(fn: (player: Person) => Offer[]): void;
  on<K extends EventName>(name: K, fn: (d: EventMap[K]) => void): void;
}
export interface Heard<K extends ActKind = ActKind> { who: Person; from: Person; act: ActOf<K>; line: Utterance; talk: Talk | null; /** Other acts in the same line. */ all: Act[] }

export interface Step {
  tick: number; now: GameTime;
  /** Seconds of motion: always 1/20. Use for walking, driving, animation state. */
  dt: number;
  /** Seconds of city time in this step: 0.5 while living, 0.05 while talking, up to 60 while time is skipped. Use for hunger, wages, growth. */
  gdt: number;
}
/** Runs in ascending `order`: 100 clock, 200 body, 300 mind, 400 society, 500 move, 600 talk, 700 life, 800 errands. */
export interface System {
  id: string; order: number;
  /** Once, after the city is built and settled, and also before load. */
  init?(): void;
  step?(s: Step): void;
  /** On the turn of each city minute, hour, day; prefer these. Catch-up is exact when time is skipped. */
  minute?(now: GameTime): void; hour?(now: GameTime): void; day?(now: GameTime): void;
  /** Private state as plain JSON. Shared records are saved by the core. */
  save?(): Json; load?(data: Json): void;
  /** After every system has loaded: work out again whatever was read from another module meanwhile. */
  loaded?(): void;
}

export interface Settings { help: 'full' | 'hint' | 'none'; speech: boolean; voice: boolean; motion: 'full' | 'less' }
export interface SaveGame { version: 1; seed: string; city: 'yunpo' | 'clervanne'; beginning?: Beginning; tick: number; now: GameTime; player: PersonId; settings: Settings; world: Json; systems: Record<string, Json>; rng: Json }
export type { Action };
