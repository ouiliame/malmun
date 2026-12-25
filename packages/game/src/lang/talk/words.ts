import { DAY, HOUR, MINUTE, clamp, type EventMap, type Json, type Registry, type WordsService } from '../../core';

/** What the player's memory holds of one word. `k` is strength when last met; it fades from there, slower for words met often. */
interface Known { k: number; last: number; first: number; heard: number; read: number; said: number }
const GAIN = { heard: 0.06, read: 0.05, said: 0.16 };

export function makeWords(reg: Registry): WordsService & { /** Words the player has used themselves and still has at hand. */ used(): number } {
  const { sim } = reg, seen = new Map<string, Known>(), mine = new WeakSet<object>();
  const now = (w: Known) => w.k * Math.exp(-(sim.now - w.last) / DAY / (2 + 14 * w.k + 0.35 * (w.heard + w.read + w.said)));
  const record = (lemma: string, how: 'heard' | 'read' | 'said') => {
    let w = seen.get(lemma); if (!w) seen.set(lemma, (w = { k: 0, last: sim.now - DAY, first: sim.now, heard: 0, read: 0, said: 0 }));
    // Meeting a word again after a while teaches more than ten times in one minute.
    const gap = sim.now - w.last, spacing = gap < 10 * MINUTE ? 0.35 : gap > 6 * HOUR ? 1.8 : 1, k = now(w);
    w.k = clamp(k + GAIN[how] * spacing * (1 - k * 0.6)); w.last = sim.now; w[how]++;
  };
  // Others may call met() or only emit the event; either way a word is counted once.
  reg.on('word.met', (d: EventMap['word.met']) => { if (!mine.has(d)) record(d.lemma, d.how); });
  const words = {
    used: () => { let n = 0; for (const w of seen.values()) if (w.said > 0 && now(w) > 0.12) n++; return n; },
    strength: (l: string) => { const w = seen.get(l); return w ? now(w) : 0; },
    met(lemma: string, how: 'heard' | 'read' | 'said') { record(lemma, how); const d = { lemma, text: lemma, how }; mine.add(d); sim.bus.emit('word.met', d); },
    /** Words that were known better than they are now, most faded first. */
    due: (n: number) => [...seen].filter(([, w]) => w.heard + w.read + w.said > 1).map(([l, w]) => [l, now(w) / Math.max(w.k, 0.01), now(w)] as const).filter(x => x[2] < 0.7).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n).map(x => x[0]),
  };
  reg.system({ id: 'words', order: 610, save: () => [...seen] as unknown as Json, load(d) { seen.clear(); for (const [l, w] of d as unknown as [string, Known][]) seen.set(l, w); } });
  return words;
}
