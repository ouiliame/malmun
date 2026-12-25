import type { BuildingId, CityId, ConceptId, DoorId, GameTime, HouseholdId, ItemId, Lang, LocalText, Money, PersonId, PlaceId, Pose, Vec2, VehicleId } from './base';

// ---------- The plan: made once from brief + seed, never saved, never changed in play ----------

/** Hand-made part of a city. Owner: src/places/gazetteer. */
export interface CityBrief {
  id: CityId; lang: Lang; name: LocalText;
  /** Walkable world, metres. */
  bounds: { x0: number; z0: number; x1: number; z1: number };
  hills: { x: number; z: number; r: number; h: number }[];
  waters: Water[];
  quarters: QuarterBrief[];
  streets: StreetBrief[];
  landmarks: LandmarkBrief[];
  transit: { line: LocalText; color: string; stations: { id: string; name: LocalText; at: Vec2 }[] };
  /** Where a new arrival stands, facing the city. */
  arrival: { x: number; z: number; yaw: number };
}
/** river: `points` is the centre line. */
export type Water =
  | { kind: 'river'; name: LocalText; points: Vec2[]; width: number; level: number }
  | { kind: 'sea'; name: LocalText; /** Everything south of this z is water. */ southOf: number; level: number };
export interface QuarterBrief {
  id: string; name: LocalText; at: Vec2; /** Larger pull claims more ground. */ pull: number;
  character: string;
  build: { floors: [number, number]; width: [number, number]; depth: [number, number]; gap: number; style: string; shops: number; lanes: number };
}
export type StreetKind = 'avenue' | 'street' | 'lane' | 'steps' | 'quay' | 'path';
export interface StreetBrief { id: string; name: LocalText; kind: StreetKind; width: number; points: Vec2[] }
export interface LandmarkBrief { id: string; kind: PlaceKind; name: LocalText; x: number; z: number; yaw: number; w: number; d: number; floors: number; style: string }

export interface StreetNode { id: number; x: number; z: number; edges: number[] }
export interface StreetEdge { id: number; street: string; a: number; b: number; width: number; kind: StreetKind; walk: number; quarter: string }

/** Local frame of a building: origin at the centre of its ground floor, +z out through the front, +x to the right of someone looking out.
 *  World = centre + local rotated by yaw. Use toWorld/toLocal in core/geo.ts. Interiors exist in place, in world space. */
export interface Building {
  id: BuildingId; x: number; z: number; baseY: number; yaw: number; w: number; d: number;
  floors: number; floorH: number; style: string; quarter: string; street: string; number: number; seed: number;
  places: PlaceId[]; doors: DoorId[];
}
export type PlaceKind =
  | 'home' | 'stairwell' | 'station' | 'metro' | 'market' | 'grocer' | 'convenience' | 'bakery' | 'cafe' | 'restaurant' | 'bar'
  | 'school' | 'nursery' | 'hospital' | 'clinic' | 'pharmacy' | 'cityhall' | 'police' | 'post' | 'bank' | 'agency' | 'office' | 'workshop'
  | 'clothes' | 'hardware' | 'books' | 'florist' | 'hairdresser' | 'laundry' | 'bath' | 'gym' | 'library' | 'museum' | 'cinema' | 'worship'
  | 'hotel' | 'factory' | 'port' | 'park' | 'square' | 'playground' | 'garden' | 'wild' | 'parking' | 'street';
/** A place is one unit someone can be in: a shop, a flat, a classroom block, a square. */
export interface Place {
  id: PlaceId; kind: PlaceKind; name: LocalText; quarter: string;
  /** Absent for outdoor places, which use `area`. */
  building?: BuildingId; floor: number;
  /** In the building's local frame, or in world x,z when outdoors. */
  area: { x0: number; z0: number; x1: number; z1: number };
  doors: DoorId[];
  /** Opening hours in hours of the day, per weekday from Monday; close may pass 24. null means closed. Absent means private or always open. */
  hours?: ([number, number] | null)[];
  /** Item types normally sold here. */
  sells: string[];
  /** Roles to staff, e.g. { role: 'job.baker', count: 2 }. */
  staff: { role: ConceptId; count: number }[];
  /** Homes: how many people fit. Elsewhere: how many can be inside. */
  capacity: number;
}
export interface Door {
  id: DoorId; at: Pose; /** Clear width and height. */ w: number; h: number;
  /** null is the open air. yaw points from b out to a. */
  a: PlaceId | null; b: PlaceId;
  kind: 'swing' | 'slide' | 'shutter' | 'gate';
}
export interface CityPlan {
  id: CityId; lang: Lang; seed: string; brief: CityBrief;
  nodes: StreetNode[]; edges: StreetEdge[];
  buildings: Map<BuildingId, Building>; places: Map<PlaceId, Place>; doors: Map<DoorId, Door>;
  heightAt(x: number, z: number): number;
  quarterAt(x: number, z: number): string;
  waterAt(x: number, z: number): Water | null;
}

/** Inside of a place, made on demand and always the same for the same place. Owner: src/places/interiors. */
export interface Interior {
  place: PlaceId; floorY: number; height: number;
  rooms: { id: string; kind: string; name: LocalText; x0: number; z0: number; x1: number; z1: number }[];
  /** Inner walls and stairs in the building's local frame. Outer walls belong to the building. */
  walls: { x0: number; z0: number; x1: number; z1: number; thick: number; openings: { at: number; w: number; h: number }[] }[];
  stairs: { x0: number; z0: number; x1: number; z1: number; /** Direction of climb. */ up: '+x' | '-x' | '+z' | '-z'; toFloor: number }[];
  furniture: Furniture[];
}
export interface Furniture {
  id: string; kind: string; concept: ConceptId; x: number; z: number; y: number; yaw: number; w: number; d: number; h: number;
  /** What a person can do with it: sit sleep cook wash toilet store shelf counter till table work play watch pray call. */
  uses: string[];
  /** Where a user stands or sits, in the local frame. */
  spot?: { x: number; z: number; yaw: number };
  solid: boolean;
}

// ---------- What changes in play. Plain JSON: saved whole by the core. ----------

/** All 0 (dire) to 1 (fine). Changed through the body service. */
export interface Needs { fed: number; rested: number; health: number; mood: number; warmth: number; clean: number; company: number }
export interface Person {
  id: PersonId; name: { family: string; given: string; /** Latin letters. */ latin: string };
  sex: 'f' | 'm'; born: GameTime; /** Dead people keep their record. */ died?: GameTime;
  /** Drives the drawn body, face and clothes. */
  look: number;
  /** -1..1 each. */
  temper: { warm: number; calm: number; formal: number; curious: number; proud: number; thrifty: number };
  household: HouseholdId | null; job: Job | null;
  needs: Needs; money: Money;
  pose: Pose; /** null outdoors. */ place: PlaceId | null; floor: number;
  /** What the body is doing now; drives animation and what others see. */
  doing: Doing;
  /** Languages and level 0..1. Foreign accents and simple speech follow from it. */
  speaks: Partial<Record<Lang | 'en', number>>;
  likes: ConceptId[]; dislikes: ConceptId[];
}
export interface Doing { act: string; since: GameTime; until?: GameTime; with?: PersonId[]; item?: ItemId; furniture?: string; vehicle?: VehicleId }
export interface Job { place: PlaceId; role: ConceptId; /** Per weekday from Monday, hours of the day. */ shifts: ([number, number] | null)[]; /** Per hour. */ wage: Money; since: GameTime }
export interface Household { id: HouseholdId; home: PlaceId | null; members: PersonId[]; rent: Money; rentTo: PersonId | null; /** Shared purse. */ money: Money; paidUntil: GameTime }
export type BondKind = 'spouse' | 'partner' | 'parent' | 'child' | 'sibling' | 'grandparent' | 'grandchild' | 'friend' | 'colleague' | 'boss' | 'employee' | 'neighbour' | 'classmate' | 'ex';
/** `a` has this bond to `b`: a is b's parent. Both directions are stored. */
export interface Bond { a: PersonId; b: PersonId; kind: BondKind; since: GameTime }

export interface ItemType {
  id: string; concept: ConceptId; name: LocalText; price: Money; unit: 'piece' | 'portion' | 'kg' | 'bottle' | 'ticket';
  /** Metres. */ size: [number, number, number]; tags: string[];
  /** Added to needs when eaten, drunk or used up. */
  gives?: Partial<Needs>; /** Days until spoiled. */ keeps?: number;
}
export interface Item { id: ItemId; type: string; qty: number; owner: PersonId | PlaceId | null; at: ItemAt; made: GameTime; note?: string }
export type ItemAt = { in: 'person'; id: PersonId; hold?: boolean } | { in: 'place'; id: PlaceId; furniture?: string } | { in: 'world'; pose: Pose };
export interface Vehicle { id: VehicleId; kind: 'car' | 'van' | 'taxi' | 'bus' | 'scooter' | 'bicycle' | 'metro' | 'boat'; owner: PersonId | PlaceId | null; pose: Pose; speed: number; driver: PersonId | null; riders: PersonId[]; look: number; fuel: number }
