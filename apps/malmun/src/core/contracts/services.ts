import type { BuildingId, CityId, ConceptId, DoorId, GameTime, Lang, LocalText, Money, PersonId, PlaceId, Pose, Vec2, Vec3, VehicleId } from './base';
import type { Act, Meaning, Token, Utterance } from './meaning';
import type { Action } from './action';
import type { Intent, Memory, Opinion } from './mind';
import type { Bond, Building, CityBrief, CityPlan, Interior, Job, Needs, Person, Place } from './world';
import type { Rng } from '../rng';

/** What modules offer each other. Ask with sim.service('mind'). The core has a working stub for each; registering yours replaces it.
 *  Add a service by declaration merging, the same way as events. */
export interface ServiceMap {
  /** src/places/gazetteer */ gazetteer: GazetteerService;
  /** src/world/streets */ streets: StreetsService;
  /** src/places/interiors */ interiors: InteriorsService;
  /** src/engine */ ground: GroundService;
  /** src/move */ move: MoveService;
  /** src/life/body */ body: BodyService;
  /** src/people/mind */ mind: MindService;
  /** src/people/society */ society: SocietyService;
  /** src/lang/ko, src/lang/fr */ ko: LanguageService; fr: LanguageService;
  /** src/lang/talk */ talk: TalkService; words: WordsService;
  /** src/life/work */ work: WorkService;
  /** src/life/family */ family: FamilyService;
  /** src/life/errands */ errands: ErrandsService;
}
export type ServiceName = keyof ServiceMap;

export interface GazetteerService { brief(city: CityId): CityBrief; /** Fill in names, trades, hours, goods and staff once the buildings stand. */ furnish(plan: CityPlan, rng: Rng): void }
export interface StreetsService {
  /** Pure: same brief and seed, same plan. */
  plan(brief: CityBrief, seed: string): CityPlan;
  /** Walking or driving route over streets, through doors and up stairs. Null when there is none. */
  route(plan: CityPlan, from: Vec3, to: PlaceId | Vec3, by: 'foot' | 'car' | 'bicycle'): Route | null;
}
export interface Route { points: Vec3[]; length: number; doors: DoorId[] }
export interface InteriorsService { of(place: PlaceId): Interior | null; /** World position for a person using it. */ spot(place: PlaceId, use: string, who?: PersonId): { furniture: string; pose: Pose } | null; /** Which place contains this point. */ at(p: Vec3): PlaceId | null }

/** Solid world in the simulation. No three.js here. */
export type Solid =
  | { shape: 'box'; x: number; z: number; hx: number; hz: number; yaw: number; y0: number; y1: number }
  /** A floor or ramp to stand on; y0 at its local -z edge, y1 at its +z edge. */
  | { shape: 'floor'; x: number; z: number; hx: number; hz: number; yaw: number; y0: number; y1: number };
export interface GroundService {
  set(key: string, solids: Solid[]): void; clear(key: string): void;
  /** Highest surface not more than `step` above y. */
  under(x: number, z: number, y: number, step?: number): number;
  /** Slides a standing person of the given radius; returns where they end up. */
  walk(from: Vec3, dx: number, dz: number, radius: number, height: number): Vec3;
  /** Distance to the first solid, or max. */
  ray(from: Vec3, dir: Vec3, max: number): number;
}
export interface MoveService {
  /** Bodies of the city: walking, driving, riding, being carried. Far away, positions follow the route without collision. */
  go(who: PersonId, to: PlaceId | Vec3, opt?: { run?: boolean; by?: 'foot' | 'car' | 'bicycle' | 'transit' }): boolean;
  /** Somebody who set out this many real seconds ago: moves them along their way. */
  ahead?(who: PersonId, seconds: number): void;
  stop(who: PersonId): void; isMoving(who: PersonId): boolean;
  /** Expected game seconds. */
  travel(from: PlaceId | Vec3, to: PlaceId | Vec3, by: 'foot' | 'car' | 'bicycle' | 'transit'): number;
  /** Null when the player is on foot. */
  vehicleOf(who: PersonId): VehicleId | null;
}
export interface BodyService { change(who: PersonId, by: Partial<Needs>, why: ConceptId): void; /** 0..1: walking pace, clear speech and work quality suffer below 1. */ vigour(who: PersonId): number; ill(who: PersonId): ConceptId | null }
export interface MindService {
  remember(who: PersonId, m: Omit<Memory, 'id'>): Memory; recall(who: PersonId, about: PersonId | PlaceId | ConceptId, limit?: number): Memory[];
  opinion(of: PersonId, about: PersonId): Opinion; sway(of: PersonId, about: PersonId, by: Partial<Pick<Opinion, 'like' | 'trust' | 'respect' | 'draw' | 'known' | 'owes'>>, why: ConceptId): void;
  intent(who: PersonId): Intent | null;
  /** The person's own answer when no reaction in the registry claimed the act. */
  respond(who: PersonId, heard: Utterance, act: Act): Response;
}
/** What a listener does about something said: lines to speak, then things to do, in order. */
export interface Response { say: Meaning[]; do: Action[] }
export interface SocietyService { /** Everyone who lives here, with homes, jobs, families and bonds. */ populate(rng: Rng): void; bonds(who: PersonId): Bond[]; bond(b: Bond): void; unbond(a: PersonId, b: PersonId, kind: Bond['kind']): void; /** Tell a neighbour. */ gossip(from: PersonId, to: PersonId): Memory | null }

export interface HearContext { speaker: Person; listener: Person | null; place: Place | null; /** Most recent last. */ before: Utterance[]; now: GameTime; /** Goods and people likely to be meant. */ near: ConceptId[] }
export interface SpeakContext { speaker: Person; listener: Person | null; speech: 'casual' | 'polite' | 'formal'; now: GameTime; place: Place | null; rng: Rng; /** Set for the player: shape the line for a learner. */ simple?: boolean }
export interface LanguageService {
  lang: Lang;
  /** Never throws; unknown words end in `lost`. */
  parse(text: string, ctx: HearContext): Meaning;
  say(m: Meaning, ctx: SpeakContext): { text: string; tokens: Token[]; en: string };
  tokens(text: string): Token[];
  /** Words for a concept, most usual first. */
  words(c: ConceptId): { lemma: string; en: string; say?: string; check?: string }[];
  /** Next pieces that keep a half-built line grammatical, for assembling speech from known words. */
  next(partial: string[], ctx: HearContext, known: (lemma: string) => boolean): { piece: string; en: string; role: string }[];
  money(m: Money): string; clock(t: GameTime): string; date(t: GameTime): string;
}
export interface Talk { id: number; people: PersonId[]; lines: Utterance[]; opened: GameTime; /** Free for the reactions that run the talk, such as an open order. Plain JSON. */ state: Record<string, unknown> }
export interface TalkService { open(people: PersonId[]): Talk; say(by: PersonId, text: string, opt?: { to?: PersonId[]; spoken?: boolean; meaning?: Meaning }): Utterance; close(id: number): void; current(who: PersonId): Talk | null }
export interface WordsService { /** 0 never met .. 1 used freely. */ strength(lemma: string): number; met(lemma: string, how: 'heard' | 'read' | 'said'): void; due(limit: number): string[] }

export interface Opening { place: PlaceId; job: Omit<Job, 'since'>; needs: { lang: number; note: LocalText } }
export interface WorkService { openings(): Opening[]; hire(who: PersonId, o: Opening): void; leave(who: PersonId, why: 'quit' | 'fired' | 'ended'): void; /** Who is on duty now. */ onDuty(place: PlaceId, role?: ConceptId): PersonId[] }
export interface FamilyService { stage(a: PersonId, b: PersonId): 'none' | 'acquainted' | 'friends' | 'dating' | 'engaged' | 'married' | 'apart'; children(of: PersonId): PersonId[]; age(who: PersonId): number }
export interface Errand { id: string; title: LocalText; from: PersonId | null; steps: { text: LocalText; done: boolean; place?: PlaceId }[]; due?: GameTime; state: 'offered' | 'open' | 'done' | 'failed' }
export interface ErrandsService { list(): Errand[]; add(e: Errand): void; /** The one shown on screen. */ focus(): Errand | null }
export type { Building, BuildingId, Vec2 };
