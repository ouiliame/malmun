/** What the folders of the childhood promise each other. Types and declarations only; nothing here runs.
 *  Every service below exists only in a life that began as a child (sim.child). Ask with sim.service('hearing'). */
import type { Furniture, GameTime, ItemId, LocalText, Meaning, Module, Person, PersonId, PlaceId, Pose, Sim, Vec3, View } from '../core';

/** A module or a view of the childhood: nothing happens in a life that began at the station. */
export const kidModule = (m: Module): Module => ({ id: m.id, setup(reg) { if (reg.sim.child) m.setup(reg); } });
export const kidView = (w: View): View => ({ id: w.id, setup(v) { if (v.sim.child) return w.setup(v); } });

// ---------- who ----------
/** The people written by hand. Everybody else in Yunpo is the town's own. */
export type Role = 'mother' | 'father' | 'sibling' | 'grandmother' | 'teacher' | 'jiho' | 'seoa' | 'yuna' | 'doyun' | 'neighbour' | 'shopkeeper';
export const ID: Record<Role, PersonId> = { mother: 'p:kid.mother', father: 'p:kid.father', sibling: 'p:kid.sibling', grandmother: 'p:kid.grandmother', teacher: 'p:kid.teacher', jiho: 'p:kid.jiho', seoa: 'p:kid.seoa', yuna: 'p:kid.yuna', doyun: 'p:kid.doyun', neighbour: 'p:kid.neighbour', shopkeeper: 'p:kid.shopkeeper' };
export type PetId = `pet:${string}`;
/** Anything with ears. */
export type Ear = PersonId | PetId;

// ---------- hearing: src/kid/hearing ----------
export type Loud = 'whisper' | 'talk' | 'shout';
/** Metres in the open. Up to `clear` every word arrives; from there to `faint` only that somebody spoke. A wall or a shut door halves both. */
export const REACH: Record<Loud, { clear: number; faint: number }> = { whisper: { clear: 1.6, faint: 3 }, talk: { clear: 7, faint: 12 }, shout: { clear: 24, faint: 50 } };

/** What a child means, whatever the grammar. */
export type GistKind =
  | 'greet' | 'bye' | 'call' | 'yes' | 'no' | 'thank' | 'sorry' | 'love'
  | 'want' | 'refuse' | 'give' | 'show' | 'help' | 'permission' | 'play' | 'go' | 'stop'
  | 'need' | 'feel' | 'tell' | 'tattle' | 'praise' | 'mean'
  | 'ask_what' | 'ask_where' | 'ask_who' | 'ask_why' | 'ask_when' | 'ask'
  | 'command' | 'sound' | 'unclear';
export interface Gist {
  kind: GistKind;
  /** The thing meant, as a concept: food.bread, place.kindergarten, feeling.hungry, act.sit. */ thing?: string;
  /** Its ordinary Korean and English name: 빵, bread. */ word?: LocalText;
  /** Somebody named or called: "엄마!", "콩이야". */ who?: Ear;
  not?: boolean;
  /** 0..1. A low number is no reason to correct anybody: answer the likeliest meaning. */ sure: number;
}
/** One thing said into the air by anybody. */
export interface Said {
  id: number; at: GameTime; by: Ear; text: string; en: string; loud: Loud; pose: Vec3; place: PlaceId | null;
  /** Meant for somebody in particular. Absent: said to the room. Others hear it all the same. */ to?: Ear;
  gist: Gist; /** The town's own reading of the sentence, for detail. */ meaning: Meaning;
  /** The sentence as a grown-up would say it back, only when it was put oddly. Said in passing, never as a correction. */ right?: LocalText;
}
export interface Heard {
  said: Said; /** Who is listening. */ ear: Ear; gap: number;
  /** 1: every word. 0..1: only that somebody spoke, and how. */ clear: number;
  /** Named, called, pointed at by `to`, or the only one within 3 m and faced. */ meant: boolean;
  /** Latest last, up to 12: everything this listener has heard lately, their own lines included. */ before: Said[];
}
export interface Line {
  text: string; en: string; loud?: Loud; to?: Ear;
  /** Real seconds of quiet before it. */ wait?: number;
  /** Any act of src/people/bodies/pose.ts: wave, nod, laugh, pat, hug, point. */ gesture?: string;
}
/** What a listener does. Lines are spoken in turn; `then` runs after the last one. */
export interface Answer { say?: Line[]; then?: () => void; /** Others may still answer too. */ more?: boolean }
/** Highest rank first: 90 danger and tears, 70 a scene that is waiting for this, 50 a person's own way, 20 a general answer, 0 the last resort. */
export interface Listener { id: string; ears: Ear[] | 'anyone'; rank: number; hear(h: Heard): Answer | null }
/** A sentence the child might want now. The speaking ring shows them; nobody has to use one. */
export interface Idea { text: string; en: string; kind: GistKind; /** 0..1 how pressing. */ weight: number; loud?: Loud; to?: Ear }
export interface HearingService {
  /** The player and everybody else speak through here. */
  say(by: Ear, line: Line): Said;
  listen(l: Listener): void;
  /** Called when the ring opens and twice a second while it is open. */ suggest(id: string, fn: () => Idea[]): void;
  ideas(limit?: number): Idea[];
  /** Everything said within earshot of the player, latest last, up to 60. */ log(): readonly Said[];
  /** Read a sentence without saying it. */ read(text: string): { gist: Gist; right?: LocalText };
  /** Somebody is speaking now, or has lines waiting. */ busy(who?: Ear): boolean;
  /** Drop what this one was still going to say. */ hush(who: Ear): void;
  /** A thinker outside the simulation (src/brain). Asked only when no listener above rank 20 answered; may be late, and then `answer` is called. */
  thinker: ((h: Heard) => boolean) | null;
  answer(to: Said, ear: Ear, a: Answer): void;
}

// ---------- hands: src/kid/touch ----------
export type Verb = 'take' | 'put' | 'give' | 'throw' | 'open' | 'close' | 'pour' | 'draw' | 'pet' | 'hide' | 'climb' | 'push' | 'sit' | 'lie' | 'eat' | 'drink' | 'wear' | 'wash' | 'toilet' | 'hug' | 'knock' | 'look' | 'play' | 'use';
export interface Thing {
  /** Stable while it lasts: an item id, a door id, `pl:12/bed1`, a person, a pet. */ id: string;
  name: LocalText; at: Vec3; verbs: Verb[]; /** Bigger wins when two are equally near. */ rank: number;
}
export interface HandsService {
  /** What can be reached now, the likeliest first. */ near(): Thing[];
  /** False when nothing came of it; the reason is said by somebody or shown by the body, never by an error. */
  do(verb: Verb, thing: string, to?: string): boolean;
  holding(): ItemId | null; /** Put down gently at the child's feet. */ drop(): void;
  provide(id: string, fn: (child: Person) => Thing[]): void;
  /** The first that returns true has done it. */ handle(verb: Verb, rank: number, fn: (thing: Thing, to?: string) => boolean): void;
}

// ---------- needs: src/kid/needs ----------
export type NeedId = 'hungry' | 'thirsty' | 'tired' | 'toilet' | 'cold' | 'hot' | 'ill' | 'hurt' | 'lonely' | 'dirty' | 'scared';
/** level 0 nothing .. 0.5 worth saying .. 0.8 others see it .. 1 somebody comes to help. */
export interface Need { id: NeedId; level: number; since: GameTime; /** How a five-year-old says it. */ say: LocalText }
export interface NeedsService { all(): Need[]; level(id: NeedId): number; add(id: NeedId, by: number, why: string): void; ease(id: NeedId, by: number, why: string): void; /** The one that presses most, from 0.5. */ worst(): Need | null }

// ---------- pets: src/kid/pets ----------
export interface Pet { id: PetId; name: LocalText; kind: 'dog' | 'cat' | 'chick' | 'fish'; pose: Pose; place: PlaceId | null; act: 'stand' | 'walk' | 'run' | 'sit' | 'lie' | 'sleep' | 'eat' | 'bark' | 'wag' | 'beg'; /** 0..1 */ fond: number; look: number }
export interface PetsService { all(): Pet[]; get(id: PetId): Pet | undefined; go(id: PetId, to: Vec3 | PersonId, run?: boolean): void; does(id: PetId, act: Pet['act'], seconds?: number): void }

// ---------- days: src/kid/days ----------
export type SceneId = 'wake' | 'breakfast' | 'dress' | 'walk_there' | 'gate' | 'circle' | 'play' | 'lunch' | 'nap' | 'outside' | 'walk_home' | 'free' | 'dinner' | 'bath' | 'bed' | 'night';
export interface Scene { id: SceneId; from: number; until: number; name: LocalText; /** Where it is expected to happen. */ place: 'home' | 'kindergarten' | 'street'; }
/** Where one of the cast is and what they are at. */
export interface Post { place?: PlaceId; /** A room by kind, `bedroom:0`. */ room?: string; /** Furniture with this use. */ use?: string; at?: Pose; /** Walk beside or behind this one instead. */ follow?: Ear | 'player'; act: string; run?: boolean }
export interface DaysService {
  scene(): Scene; scenes(): Scene[]; /** Days lived, from 1. */ day(): number; age(): number;
  /** The timetable of one of the cast. Set by whoever owns them; the days module walks them there. */
  plan(who: Role, fn: (hour: number, weekday: number) => Post | null): void;
  /** Something more pressing than the timetable; null gives them back to it. The highest rank holds. */
  hold(who: Role, id: string, post: Post | null, rank?: number): void;
  posted(who: Role): Post | null;
  /** What happened, kept for good: note('doyun.took_car'), then tomorrow known('doyun.took_car'). */
  note(key: string, value?: number): void; known(key: string): { day: number; at: GameTime; value: number; times: number } | null;
  /** Handling something oneself: asking, sharing, saying no, finding the way. 1 in all brings the next birthday, on the following morning. */
  grow(why: string, by: number): void; grown(): number;
  /** Let the clock run on to the next scene or this hour, as at nap time and in the night. */ pass(until: SceneId | number): void;
}

// ---------- the house and the way: src/kid/home.ts, made by the lead ----------
export interface HouseService {
  home: PlaceId; kindergarten: PlaceId; playground: PlaceId | null; shop: PlaceId; next: PlaceId | null;
  /** Rooms by kind, the child's own as 'mine'. */ room(id: string): { x: number; z: number; y: number; w: number; d: number; yaw: number } | null;
  /** Furniture of the house with this use, in this room if given. */ spot(use: string, room?: string): { furniture: Furniture; pose: Pose } | null;
  /** Room kind under a point of the house, 'mine' for the child's own. */ roomAt(p: Vec3): string | null;
}

declare module '../core/contracts/services' { interface ServiceMap { hearing: HearingService; hands: HandsService; needs: NeedsService; pets: PetsService; days: DaysService; house: HouseService } }
declare module '../core/contracts/events' { interface EventMap {
  /** Anything spoken, by anybody, wherever they are. */ 'kid.said': Said;
  /** A need crossed 0.5, 0.8 or 1 going up, or fell under 0.5. */ 'kid.need': { need: NeedId; level: number; up: boolean };
  'kid.did': { verb: Verb; thing: string; to?: string }; 'kid.scene': { scene: SceneId; was: SceneId | null }; 'kid.note': { key: string; value: number }; 'kid.birthday': { age: number }; 'kid.pet': { pet: PetId; act: Pet['act'] };
} }
/** The child as the player drives it; short for the people who write scenes. */
export const near = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, (a.y - b.y) * 2, a.z - b.z);
export const roleOf = (id: string): Role | null => (Object.keys(ID) as Role[]).find(r => ID[r] === id) ?? null;
export type { Sim };
