import type { LocalText } from '../core';
import type { Ear, GistKind, Said } from '../kid/contract';

/** How somebody speaks to a child: 반말 at home and among friends, 해요체 from the teacher. 'either' for strangers, who do both. */
export type Level = 'banmal' | 'haeyo' | 'either';
/** One person who heard, as the model is told about them. */
export interface Voice {
  id: Ear; /** What the model calls them: 엄마, 선생님, 지호, 생선 가게 아저씨. Unique within one Ask. */ name: string;
  /** Who they are and how they talk, in Korean. */ manner: string; level: Level; years: number; /** What they call themselves to a child: 엄마, 선생님. */ self?: string;
  gap: number; meant: boolean; /** What they are doing, in Korean. */ doing: string;
  /** The only things they can do about it now, by Korean name: "빵 주기", "안아 주기". */ deeds: string[]; /** What only this one knows. */ facts: string[];
}
/** What a model is told, as plain data: it crosses to the server and is written into a prompt there. */
export interface Ask {
  child: { name: string; age: number; sex: 'f' | 'm' }; /** Where, when, weather, what is in reach. */ scene: string[]; voices: Voice[];
  /** The last lines, "엄마: 뭐 먹을래?" */ talk: string[]; text: string; loud: Said['loud']; /** What these people remember. */ memory: string[]; needs: string[];
  /** Somebody has just asked the child this and waits: "엄마: 오늘은 누구랑 놀았어?" */ asked?: string;
  /** The child has not spoken. The first of `voices` has just said this and may add one short question of their own. */ after?: string;
}
/** What a model gives back, before anybody has checked it. */
export interface Reply { /** The child's sentence as a child who speaks well would say it. */ right: string; kind: GistKind; /** It answers what had just been asked. */ answers?: boolean; /** The child's own sentence in English. */ en?: string; say: { who: string; ko: string; do: string; en: string }[] }

/** A model on this machine: a server on localhost the player already runs. Never a paid or a distant one. */
export interface Thinker { name: string; ready(): boolean; /** Null when it is slower than `within` ms. */ think(a: Ask, within: number): Promise<Reply | null>; /** The ring is open and a sentence is on its way: read the room beforehand. */ warm?(a: Ask): void }
/** Checked before anything a model wrote is spoken. Null when it may be; otherwise the reason it may not. */
export type Fits = (line: LocalText, who: Voice, a: Ask, deed: string) => string | null;

/** Something a person could do about what the child said, offered to the model by name. */
export interface Deed { /** Short Korean name, a noun form: "빵 주기". */ name: string; do(): void }
export interface BrainService {
  /** Other folders add what their people can do and know. Asked at every sentence; keep it cheap. */
  can(id: string, fn: (who: Ear, heard: Said) => Deed[]): void; knows(id: string, fn: (who: Ear) => string[]): void;
  /** Set by the view when a server answers. Null: the written lines speak, and nothing is missing. */
  thinker: Thinker | null; /** Who is speaking, for the menu: "말: 써 둔 대사" or "말: Kanana 8B, 이 컴퓨터에서". */ voice(): LocalText;
  /** For the menu: written lines only, even when a model is there. */ off: boolean;
  /** This one was told that already, today or yesterday, by the child itself or by somebody who passed it on. */ told(ear: Ear, text: string): boolean;
  /** What happened to the last sentences given to a model, latest last, up to 40. */ trace(): readonly Trace[];
}
export interface Trace { text: string; ms: number; how: 'model' | 'rules' | 'late' | 'unfit' | 'none'; why?: string; reply?: Reply }
declare module '../core/contracts/services' { interface ServiceMap { brain: BrainService } }
declare module '../core/contracts/events' { interface EventMap { /** Somebody is thinking about what the child said, or has finished. */ 'brain.thinking': { who: Ear; on: boolean } } }
