/** The film's own time. Imported before anything of the game, so that every clock, every dice roll and every animation callback in the page answers to the film.
 *  Nothing here runs by itself: `turn(ms)` moves the clock and lets the waiting animation callbacks run once. */
let now = 1000, seed = 1, held = false, ids = 0; const waiting = new Map<number, FrameRequestCallback>(), loose = new Map<number, FrameRequestCallback>(), real = { raf: self.requestAnimationFrame.bind(self), now: performance.now.bind(performance) };
const roll = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
Math.random = roll; performance.now = () => now; Date.now = () => 1_767_225_600_000 + now;
self.requestAnimationFrame = f => { /* three.js asks in this way whether a finished picture may be fetched: that has nothing to do with the film's time. */ if (f.name === 'test') return self.setTimeout(() => f(now), 1); const id = ++ids; if (held) { waiting.set(id, f); return id; } loose.set(id, f); real.raf(() => { if (loose.delete(id)) f(now); }); return id; }; self.cancelAnimationFrame = i => { waiting.delete(i); loose.delete(i); };
// Speech and sound would start by themselves and are made later, from the sound list.
Object.defineProperty(self, 'speechSynthesis', { value: { getVoices: () => [], speak() {}, cancel() {}, addEventListener() {} }, configurable: true });
export const clock = {
  /** Milliseconds of film time since the page began. */ get now() { return now; }, /** Seconds by the wall, for telling how long a render takes. */ wall: () => real.now() / 1000,
  /** From here on callbacks wait for turn(). */ hold() { held = true; /* Those already asked for wait with the others; let run, one would come at a moment of the browser's choosing. */ for (const [i, f] of loose) waiting.set(i, f); loose.clear(); },
  /** Chance starts again from the number of the tick, so a tick is the same however it was reached. */
  turn(ms: number, tick: number) { now += ms; seed = Math.imul(tick + 7919, 2654435761) | 0; const l = [...waiting.values()]; waiting.clear(); for (const f of l) f(now); },
};
