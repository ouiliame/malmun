/** Units: metres, seconds, whole won or euro cents. x is east, z is south, y is up.
 *  yaw 0 faces south (+z); a thing with yaw a faces (sin a, cos a) in (x, z). Same for people, doors and buildings. */
export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export type Lang = 'ko' | 'fr';
export type CityId = 'yunpo' | 'clervanne';

export type PersonId = `p:${string}`;
export type PlaceId = `pl:${string}`;
export type BuildingId = `b:${string}`;
export type DoorId = `d:${string}`;
export type ItemId = `i:${string}`;
export type VehicleId = `v:${string}`;
export type HouseholdId = `h:${string}`;
export type EntityId = PersonId | PlaceId | BuildingId | DoorId | ItemId | VehicleId | HouseholdId;

/** Seconds since 1 January of year 1, 00:00, on the city clock. See core/time.ts. */
export type GameTime = number;
/** Whole units: won in Yunpo, cents in Clervanne. Never a float. */
export type Money = number;

export interface Vec2 { x: number; z: number }
export interface Vec3 extends Vec2 { y: number }
export interface Pose extends Vec3 { yaw: number }

/** Any words of the city that a player can see or hear. */
export interface LocalText {
  text: string;
  en: string;
  /** Pronunciation aid, shown only when help is on. */
  say?: string;
  /** Why a native speaker should check this. Leave out when sure. */
  check?: string;
}

/** Language-independent name of a thing, quality, activity or feeling, e.g. 'food.kimchi_stew'.
 *  The first segment is the family: food drink item place job family person body feeling quality act event time weather topic number. */
export type ConceptId = `${string}.${string}`;
export interface Concept { id: ConceptId; en: string; /** Broader concept: food.kimchi_stew is a food.stew. */ isA?: ConceptId; tags?: string[] }
