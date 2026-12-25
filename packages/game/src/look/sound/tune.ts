import { Rng, type CityId } from '../../core';
/** Small music, composed as it is needed. Yunpo: a plucked zither in five notes with a bamboo flute. Clervanne: a felt piano in three, sometimes with a reed.
 *  A tune is one idea, said, said again with a turn, answered, and brought home. */
export type Voice = 'zither' | 'flute' | 'piano' | 'reed' | 'bass';
export interface Note { at: number; dur: number; midi: number; vol: number; voice: Voice; /** Slide or shake, in semitones. */ bend?: number }
export const SCALES = { bright: [0, 2, 5, 7, 9], plain: [0, 3, 5, 7, 10], major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
export interface Tune { notes: Note[]; length: number; tonic: number; scale: number[] }
const degree = (scale: number[], tonic: number, d: number) => tonic + scale[((d % scale.length) + scale.length) % scale.length] + 12 * Math.floor(d / scale.length);
/** mood 0 low .. 1 glad; dark 0 day .. 1 night. */
export function compose(city: CityId, seed: string, mood: number, dark: number): Tune { return (city === 'yunpo' ? sanjo : waltz)(Rng.of(`tune/${seed}`), mood, dark); }
type Cell = { d: number; len: number }[];
function idea(r: Rng, beats: number, lens: number[], from: number, reach: number): Cell { const out: Cell = []; let left = beats, d = from; while (left > 0.01) { const len = Math.min(left, r.pick(lens)); out.push({ d, len }); left -= len; d += r.weighted([-2, -1, 1, 2, 3, 0], s => (Math.abs(d + s - from) > reach ? 0.02 : { '-2': 1.2, '-1': 3, '1': 3, '2': 1.6, '3': 0.5, '0': 0.6 }[`${s}` as '0'])); } return out; }
const home = (c: Cell, to: number): Cell => { const k = c.map(n => ({ ...n })); k[k.length - 1] = { d: to, len: k[k.length - 1].len }; if (k.length > 1) k[k.length - 2].d = to + 1; return k; };
function sanjo(r: Rng, mood: number, dark: number): Tune {
  const scale = mood - dark * 0.25 > 0.42 ? SCALES.bright : SCALES.plain, tonic = r.pick([50, 52, 53, 55]), beat = 0.62 + (1 - mood) * 0.22 + dark * 0.12, a = idea(r, 6, [1, 1.5, 0.5, 1, 2], r.int(3, 5), 4), b = idea(r, 6, [1, 0.5, 0.5, 1.5], r.int(6, 8), 4), lines = [a, home(a, 5), b, home(a, 0), idea(r, 6, [2, 1.5, 1], 5, 3), home(b, 5), a, home(a, 0)], notes: Note[] = []; let t = 0;
  lines.forEach((line, k) => { let q = t; notes.push({ at: t, dur: 5, midi: tonic - 12, vol: 0.34, voice: 'zither' }); if (k % 2) notes.push({ at: t + 3 * beat, dur: 4, midi: tonic - 5, vol: 0.24, voice: 'zither' }); const flute = k === 4 || k === 5; for (const n of line) { const long = n.len >= 1.5, midi = degree(scale, tonic, n.d); notes.push({ at: q + r.range(0, 0.02), dur: flute ? n.len * beat * 1.02 : Math.max(1.6, n.len * beat * 2), midi: flute ? midi + (midi < 66 ? 12 : 0) : midi, vol: (long ? 0.62 : 0.48) * r.range(0.88, 1.08) * (flute ? 0.5 : 1), voice: flute ? 'flute' : 'zither', bend: long ? (r.chance(0.5) ? 0.35 : -1) : 0 }); q += n.len * beat; } t += 6 * beat + (k % 2 ? beat * 1.2 : 0.1); });
  return { notes, length: t + 4, tonic, scale };
}
function waltz(r: Rng, mood: number, dark: number): Tune {
  const glad = mood - dark * 0.3 > 0.4, scale = glad ? SCALES.major : SCALES.minor, tonic = r.pick([57, 59, 60, 62, 64]), beat = 0.44 + (1 - mood) * 0.13 + dark * 0.1, chords = glad ? r.pick([[0, 5, 1, 4], [0, 2, 3, 4], [0, 3, 1, 4]]) : r.pick([[0, 3, 0, 4], [0, 5, 3, 4], [0, 2, 5, 4]]), notes: Note[] = [], reed = r.chance(0.35 + mood * 0.3);
  const a = idea(r, 12, [1, 2, 1, 3, 0.5, 0.5], r.pick([4, 7, 9]), 4), b = idea(r, 12, [1, 1, 0.5, 0.5, 2], r.pick([9, 11]), 4), lines = [a, home(a, 8), b, home(a, 7)]; let bar = 0;
  for (const [k, line] of lines.entries()) {
    for (let i = 0; i < 4; i++, bar++) { const c = k === 3 && i === 3 ? 0 : chords[i], t = bar * 3 * beat; notes.push({ at: t, dur: 3 * beat, midi: degree(scale, tonic - 24, c), vol: 0.42, voice: 'piano' }); for (const n of [1, 2]) for (const x of [2, 4]) notes.push({ at: t + n * beat + r.range(0, 0.015), dur: beat * 1.1, midi: degree(scale, tonic - 12, c + x), vol: 0.2, voice: 'piano' }); }
    // On strong beats the tune leans to a note of the chord
    let q = 0; for (const n of line) { let d = n.d; const c = chords[Math.min(3, Math.floor(q / 3))]; if (q % 3 === 0 && ![0, 2, 4].includes((((d - c) % 7) + 7) % 7)) d += 1; if (![0, 2, 4].includes((((d - c) % 7) + 7) % 7) && q % 3 === 0) d -= 2; notes.push({ at: (k * 12 + q) * beat + r.range(0, 0.012), dur: n.len * beat * 1.05, midi: degree(scale, tonic, d), vol: 0.5 * r.range(0.9, 1.06) * (reed && k === 2 ? 0.5 : 1), voice: reed && k === 2 ? 'reed' : 'piano' }); q += n.len; }
  }
  return { notes, length: bar * 3 * beat + 3, tonic, scale };
}
