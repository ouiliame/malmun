import type { ConceptId, GameTime, LocalText, Money, PersonId, PlaceId } from '../../core';
import type { Air } from './climate';

export type IllnessId = 'body.cold' | 'body.flu' | 'body.upset_stomach' | 'body.hangover' | 'body.body_aches' | 'body.heatstroke' | 'body.sprain';
/** One illness in one person. `grade` is how bad this case is; the course rises, holds and fades over `days`. */
export interface Illness { what: IllnessId; since: GameTime; days: number; grade: number; /** Extra progress from rest and the right medicine, in days. */ mended: number; eased: number; easedUntil: GameTime; told: boolean }
export interface Bill { id: string; to: PlaceId | null; money: Money; due: GameTime; why: ConceptId; late: number; /** Paid off a little each week, by arrangement. */ plan?: Money }
/** An hour somebody could sleep or sit until. */
export interface Until { at: GameTime; label: LocalText }
/** What a person notices about their own body, worst first. `thought` is the inner voice; `aloud` is what you would say to someone. */
export interface Feeling { key: string; /** 0..1 */ weight: number; thought: LocalText; aloud: LocalText; /** Plain English cause. */ why: string }
export interface BodyState {
  ate: GameTime; woke: GameTime; /** 0..1, at 1 the person collapses. */ strain: number; drunk: number; peak: number; buzz: number; /** 0..1: drinking most nights stops cheering anyone up. */ habit: number; wet: number; heat: number;
  ills: Illness[]; /** Cannot catch it again before then. */ immune: Partial<Record<IllnessId, GameTime>>; meals: ConceptId[];
}
/** More of the body than the basic service: sim.service('health'). */
export interface HealthService {
  state(who: PersonId): Readonly<BodyState>;
  feelings(who: PersonId): Feeling[];
  /** Hurt someone: a fall, a scooter, bad oysters. grade 0..1. */
  afflict(who: PersonId, what: IllnessId, grade: number): void;
  /** Give a medicine by concept, e.g. 'item.cold_medicine'. True when it was the right one. */
  treat(who: PersonId, medicine: ConceptId): boolean;
  /** 0..1 how badly ill right now. */
  severity(who: PersonId): number;
  contagious(who: PersonId): boolean;
  air(t?: GameTime): Air;
  /** °C as this person feels it here, clothes and wind included, 20 being pleasant. */
  feels(who: PersonId): number;
  /** Wake the player then; null lets the body decide. Work shifts wake them anyway. */
  alarm(t: GameTime | null): void;
  /** Hours worth choosing: for bed, from a nap to a long lie-in; for a seat, from half an hour to whatever comes next. The first is the likeliest. */
  until(kind: 'sleep' | 'wait', place: PlaceId | null, furniture?: string): Until[];
  /** Set by the interface: lying down then asks how long first ('body.choose'), and sleeps only when told. */
  asks: boolean;
  /** When the player would wake if they lay down now on this. */
  wakes(place: PlaceId | null, furniture?: string): GameTime;
  sleeping(): { from: GameTime; until: GameTime; quality: number; ward: boolean } | null;
  insured(who: PersonId): boolean;
  bills(): readonly Bill[];
  recipes(who: PersonId, place: PlaceId): { recipe: Recipe; items: string[]; missing: ConceptId[] }[];
}
export interface Recipe { id: string; makes: ConceptId; needs: ConceptId[]; minutes: number; serves: number }

declare module '../../core/contracts/services' { interface ServiceMap { /** src/life/body */ health: HealthService } }
declare module '../../core/contracts/events' {
  interface EventMap {
    /** The player is about to let time pass and should say until when. */ 'body.choose': { kind: 'sleep' | 'wait'; place: PlaceId | null; furniture?: string };
    'body.slept': { who: PersonId; hours: number; quality: number }; 'body.treated': { who: PersonId; with: ConceptId; right: boolean };
    'body.ate': { who: PersonId; what: ConceptId; again: boolean }; 'body.cooked': { who: PersonId; recipe: string; good: boolean }; 'body.billed': { who: PersonId; bill: Bill };
  }
}
