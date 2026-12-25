/** Import everything shared from here: import { type Meaning, defineModule } from '<path>/core'. */
export * from './contracts/base'; export * from './contracts/world'; export * from './contracts/meaning'; export * from './contracts/action';
export * from './contracts/mind'; export * from './contracts/events'; export * from './contracts/services'; export * from './contracts/module';
export type * from './contracts/view';
export * from './time'; export * from './rng'; export * from './geo'; export { Sim, PLAYER, type Beginning } from './sim'; export { lockedNote, opensAt, shutNow } from './open'; export { bare, gaps, meaning, plain, whole } from './say';
import type { Module } from './contracts/module';
export const defineModule = (m: Module): Module => m;
