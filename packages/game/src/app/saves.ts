import type { SaveGame } from '../core';

/** A life weighs a few megabytes, too much for localStorage. One record per town, with a line about it kept apart so the first screen need not open it. */
export interface Note { now: number; money: number; saved: number }
const open = new Promise<IDBDatabase | null>(done => { try { const r = indexedDB.open('living-cities', 1); r.onupgradeneeded = () => { r.result.createObjectStore('life'); r.result.createObjectStore('note'); }; r.onsuccess = () => done(r.result); r.onerror = r.onblocked = () => done(null); } catch { done(null); } });
const read = async <T>(store: string, key: string): Promise<T | null> => { const db = await open; if (!db) return null; return new Promise(done => { const q = db.transaction(store).objectStore(store).get(key); q.onsuccess = () => done((q.result as T) ?? null); q.onerror = () => done(null); }); };
export const noteOf = (town: string) => read<Note>('note', town);
export const lifeOf = async (town: string): Promise<SaveGame | null> => { const g = await read<SaveGame>('life', town).catch(() => null); return g?.version === 1 ? g : null; };
/** False when the browser keeps nothing, as in some private windows. */
export async function keepLife(town: string, game: SaveGame, note: Note): Promise<boolean> {
  const db = await open; if (!db) return false;
  return new Promise(done => { try { const t = db.transaction(['life', 'note'], 'readwrite'); t.objectStore('life').put(game, town); t.objectStore('note').put(note, town); t.oncomplete = () => done(true); t.onerror = t.onabort = () => done(false); } catch { done(false); } });
}
