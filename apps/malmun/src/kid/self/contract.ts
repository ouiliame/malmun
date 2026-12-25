import type { LocalText, Person, PersonId, Vec3 } from '../../core';
import type { HairId } from '../../people/bodies/figure';
import type { Ear } from '../contract';

/** What a child's body does of itself. The first six are said into the air as sounds, and people answer them. */
export type Feeling = 'cry' | 'laugh' | 'sulk' | 'cheer' | 'sneeze' | 'yawn';
/** What was chosen in the mirror. */
export interface Made { hair: HairId; /** Which of the faces; hair and glasses leave it alone. */ face: number; top: number; glasses: boolean }
/** One picture of a dream: what is seen and how it is told. */
export interface DreamPart { how: 'ride' | 'rain' | 'giant' | 'said'; who?: string; whoEn?: string; pet: boolean; thing?: string; /** The same thing in English. */ thingEn?: string; /** Concept, for the drawing: food.bread. */ is?: string; line: LocalText }
export interface Dream { day: number; parts: DreamPart[] }
export type IllStage = 'brewing' | 'bedside' | 'asked' | 'sleeping' | 'going' | 'waiting' | 'doctor' | 'mouth' | 'chest' | 'promise' | 'home' | 'medicine' | 'rest';
export interface Ill { stage: IllStage; day: number; where: 'head' | 'throat' | 'tummy'; since: number; at: number; tries: number }
export interface Cake { flavour: 'strawberry' | 'chocolate' | 'sweet_potato'; candles: number; lit: number; at: Vec3 }

export interface SelfService {
  made(): Made; /** Hair a child of this sex can have here, and how many faces go with each. */ hairs(): HairId[]; faces: number;
  /** Look otherwise from now on; clothes for the day are put on when the day dresses. */ make(m: Partial<Made>): void; /** The colour of the pyjamas that go with these looks. */ pyjama(): number;
  /** Small body, big feelings. Shown by the body; people within sight answer. */ feel(f: Feeling): void;
  jump(): boolean; /** Down on the ground, wherever one is; again to get up. */ sit(): boolean; tumble(why: string): void;
  /** Sitting on the ground after a fall, or on somebody's back. */ held(): boolean;
  /** On somebody's back, until put down: anything they do carries the child along. Null gets down. */ ride(on: PersonId | null): void; riding(): PersonId | null;
  /** Tonight's or last night's dream. */ dream(): Dream | null; /** The dream is being dreamt now. */ dreaming(): boolean; /** Eyes open; the night goes on without a picture. */ endDream(): void;
  ill(): Ill | null; /** Catches it by tomorrow morning. For the town and the school: a friend who sneezed on you. */ catchCold(by: number, why: string): void;
  cake(): Cake | null; /** Heights marked on the wall: age and centimetres. */ marks(): { age: number; cm: number }[]; /** Metres from sole to crown today. */ tall(): number;
}
declare module '../../core/contracts/services' { interface ServiceMap { /** src/kid/self: the child's own body, sleep, colds and birthdays. */ self: SelfService } }
declare module '../../core/contracts/events' { interface EventMap {
  'kid.feel': { feeling: Feeling }; 'kid.fell': { why: string }; /** The child looks in a mirror. */ 'kid.mirror': Record<string, never>; /** One line of the birthday song begins. */ 'kid.song': { line: number }; 'kid.candles': { lit: number }; 'kid.dream': { dream: Dream };
  /** The picture goes dark for a moment: carried home asleep, dozing on a back. */ 'kid.dark': { words: LocalText };
} }
/** What each part of this folder gets. */
export interface Mine { api: SelfService; /** Says these one after another, then does something. */ tell(ear: Ear, lines: [text: string, en: string, gesture?: string][], then?: () => void, loud?: 'whisper' | 'talk' | 'shout'): void; age(): number; kin(): Person[] }
