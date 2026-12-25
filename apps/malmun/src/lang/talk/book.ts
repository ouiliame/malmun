import './contract';
import { PLAYER, type Json, type PersonId, type Registry, type Token, type Utterance } from '../../core';
import type { Phrase, PhrasebookService } from './contract';

/** A phrasebook nobody wrote in advance: lines that worked, lines worth keeping, words looked up, each with where it happened. */
export function makeBook(reg: Registry): PhrasebookService {
  const { sim } = reg; let list: Phrase[] = [], n = 0;
  const key = (s: string) => s.toLowerCase().replace(/[\s.,!?…“”«»"]+/g, ' ').trim();
  const add = (kind: Phrase['kind'], text: string, en: string, tokens: Token[], who: PersonId | null, place: Phrase['place'], better?: string): Phrase => {
    const old = list.find(p => key(p.text) === key(text)); if (old) { old.times++; old.last = sim.now; if (better) old.better = better; else delete old.better; return old; }
    const p: Phrase = { id: ++n, kind, text, en, tokens, at: sim.now, last: sim.now, with: who, place, times: 1, ...(better ? { better } : {}) }; list.unshift(p); if (list.length > 500) list.pop(); sim.bus.emit('phrase.kept', { id: p.id }); return p;
  };
  reg.on('talk.said', ({ line }) => {
    if (line.by !== PLAYER || !line.meaning.acts.length || line.meaning.clarity < 0.5 || !line.text.trim()) return;
    const good = line.meaning.slips.length ? sim.lang.say(line.meaning, { speaker: sim.player, listener: line.to[0] ? sim.person(line.to[0]) : null, speech: 'polite', now: sim.now, place: line.place ? sim.place(line.place) : null, rng: sim.rng.fork('book') }).text : undefined;
    add('said', line.text.trim(), line.en, line.tokens, line.to[0] ?? null, line.place, good && !good.startsWith('(') && key(good) !== key(line.text) ? good : undefined);
  });
  reg.system({ id: 'phrasebook', order: 620, save: () => ({ list, n }) as unknown as Json, load(d) { ({ list, n } = d as unknown as { list: Phrase[]; n: number }); } });
  return {
    all: () => list, has: t => list.some(p => key(p.text) === key(t)), drop(id) { list = list.filter(p => p.id !== id); },
    keep: (line: Utterance, word?: Token) => (word ? add('word', word.lemma ?? word.text, word.en ?? '', [word], line.by, line.place) : add('heard', line.text, line.en, line.tokens, line.by, line.place)),
  };
}
