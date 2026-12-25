import type { Group, Object3D, PerspectiveCamera, Scene, WebGPURenderer } from 'three/webgpu';
import type { Material } from 'three/webgpu';
import type { PersonId, Vec3 } from './base';
import type { Person } from './world';
import type { Sim } from '../sim';

/** Every folder's view.ts default-exports one of these: drawing, sound, interface. It reads the simulation and changes it only through sim.act, sim.intent and sim.settings. */
export interface View { id: string; setup(v: ViewContext): void | Promise<void> }

export interface ViewContext {
  sim: Sim; scene: Scene; camera: PerspectiveCamera; renderer: WebGPURenderer;
  /** The program around the game: keeping the life, going back to the first screen. */
  app: AppControls;
  /** Replaces the plain draw of the scene with your own, such as one with effects. warm prepares its shaders ahead. */
  paint(fn: () => void, warm?: () => Promise<void>): void;
  /** Full-window element above the canvas. Append your own root to it. Pointer events are off unless you turn them on. */
  ui: HTMLElement;
  service<K extends keyof ViewServices>(name: K): ViewServices[K];
  provide<K extends keyof ViewServices>(name: K, impl: ViewServices[K]): void;
  /** Called every drawn frame, after the simulation. */
  frame(fn: (f: Frame) => void, order?: number): void;
  /** Geometry by 64 m square. Built when near, dropped and disposed when far; at most one build per frame. */
  chunks(p: ChunkProvider): void;
  /** While a layer holds the keys, walking stops and only the top layer hears them. */
  keys: { hold(layer: string): void; release(layer: string): void; held(): string | null; on(key: string, fn: () => void, layer?: string): void; /** What a button on the screen does in place of the key. */ press(key: string): void };
}
export interface AppControls { /** False when the browser keeps nothing. */ keep(): Promise<boolean>; leave(): void; /** Loads the page again and goes on from this moment. */ restart(): void; /** While loading: what is being done, and how much of it is behind us, 0..1. */ say(text: string, part: number): void }
export interface Frame { /** Real seconds since the last frame, at most 0.1. */ dt: number; time: number; /** 0..1 between the last two simulation steps. */ alpha: number; focus: Vec3 }
export interface ChunkProvider { id: string; /** Squares away from the player at which it exists: 1 is about 64 to 128 m. */ reach: number; build(c: { cx: number; cz: number; x0: number; z0: number; size: number }): Object3D | null }

export interface ViewServices {
  look: LookService; people: PeopleView; sound: SoundService;
}
/** Owner: src/look. Everyone takes materials from here so the city has one light and one palette. */
export interface LookService {
  /** Shared and cached; never change what you get. With `vertex`, colours come from the geometry's color attribute. */
  material(kind: MaterialKind, opt?: { color?: number; vertex?: boolean }): Material;
  /** Palette of the city by name: 'wall.lime', 'roof.tile', 'sign.red'. Unknown names give a visible fallback. */
  color(name: string): number;
  /** 0 noon .. 1 deep night. */
  night(): number;
}
export type MaterialKind = 'wall' | 'facade' | 'roof' | 'ground' | 'road' | 'stone' | 'wood' | 'metal' | 'cloth' | 'skin' | 'hair' | 'paint' | 'glass' | 'leaf' | 'water' | 'sign' | 'lamp' | 'food';
/** Owner: src/people/bodies. */
export interface PeopleView { object(who: PersonId): Group | null; portrait(p: Person, size: number): HTMLCanvasElement }
export interface SoundService { play(id: string, at?: Vec3, gain?: number): void }
