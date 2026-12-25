import type { Command } from './index';
/** Xbox pad, standard mapping, by button number. */
export const PAD: Partial<Record<number, Command>> = { 0: 'act', 1: 'back', 2: 'other', 3: 'speak', 4: 'look', 5: 'english', 6: 'whisper', 7: 'shout', 8: 'day', 9: 'menu', 10: 'body', 11: 'centre', 12: 'yes', 13: 'no', 14: 'this', 15: 'mum' };
export const KEYS: Record<string, Command> = { KeyE: 'act', KeyF: 'other', Escape: 'back', KeyT: 'speak', Enter: 'speak', KeyZ: 'yes', KeyX: 'no', KeyC: 'this', KeyV: 'mum', KeyH: 'english', KeyG: 'look', Tab: 'day', KeyP: 'menu', KeyB: 'body', KeyN: 'centre' };
/** What a player may set. Kept on this machine, apart from any life. */
export interface Prefs { pad: Partial<Record<number, Command>>; keys: Record<string, Command>; /** 0.4..2 */ speed: number; flip: boolean; rumble: boolean; /** The view swings round behind you as you walk. */ follow: boolean; /** Left stick looks, right stick walks. */ swap: boolean; dead: number; /** Words on the screen, 0.85..1.5 */ size: number }
export const plain = (): Prefs => ({ pad: { ...PAD }, keys: { ...KEYS }, speed: 1, flip: false, rumble: true, follow: true, swap: false, dead: 0.16, size: 1 });
const KEY = 'growing-up/controls';
export function readPrefs(): Prefs { const p = plain(); try { const k = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>; for (const n of Object.keys(p) as (keyof Prefs)[]) if (typeof k[n] === typeof p[n]) (p as unknown as Record<string, unknown>)[n] = k[n]; } catch { /* A private window forgets. */ } if (Object.values(p.pad).includes('run')) p.pad = plain().pad; /* From before the ring of gestures. */ return p; }
export function keepPrefs(p: Prefs): void { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* likewise */ } }
/** Gives a command to another button. Whatever was there takes the old place, so nothing is ever left without a button. */
export function rebind<K extends string | number>(map: Partial<Record<K, Command>>, to: K, cmd: Command): Partial<Record<K, Command>> { const out = { ...map } as Partial<Record<K, Command>>, from = (Object.keys(out) as K[]).find(k => out[k] === cmd), had = out[to]; if (from !== undefined) { if (had) out[from] = had; else delete out[from]; } out[to] = cmd; return out; }
