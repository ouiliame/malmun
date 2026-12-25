import { DAY, Rng, YEAR, type GameTime, type Person, type Opinion } from '../../core';
import type { Tie } from './contract';

/** What a person wants from life with others. Theirs alone, fixed by who they are, never adjusted to suit the player. */
export interface Heart { drawnTo: 'f' | 'm' | 'both' | 'none'; marry: number; children: number; /** 0 slow .. 1 quick to trust. */ pace: number; space: number }
export const ageAt = (p: Person, now: GameTime): number => Math.max(0, (now - p.born) / YEAR);
export function heartOf(p: Person): Heart {
  const r = Rng.of(`heart${p.id}${p.look}`), k = r.next(), other = p.sex === 'f' ? 'm' : 'f';
  return { drawnTo: k < 0.8 ? other : k < 0.87 ? p.sex : k < 0.95 ? 'both' : 'none', marry: r.next(), children: r.next(), pace: r.next(), space: r.next() };
}
/** -0.4..1: how much these two could ever be drawn to each other. Kindness helps; it cannot make love where there is none. */
export function spark(a: Person, b: Person): number {
  const r = Rng.of(`spark${[a.id, b.id].sort().join()}${a.look}`), shared = a.likes.filter(x => b.likes.includes(x)).length;
  return Math.min(1, r.range(-0.4, 0.9) + shared * 0.08 + (1 - Math.abs(a.temper.calm - b.temper.calm)) * 0.12);
}
export const ADULT = 20;
/** Romance is between two adults of roughly one generation. */
export function couldLove(a: Person, b: Person, now: GameTime): boolean {
  const x = ageAt(a, now), y = ageAt(b, now), h = heartOf(a);
  return x >= ADULT && y >= ADULT && Math.abs(x - y) <= 6 + Math.min(x, y) * 0.22 && (h.drawnTo === 'both' || h.drawnTo === b.sex);
}
export type Answer = { yes: true } | { yes: false; why: 'young' | 'taken' | 'you_taken' | 'no_spark' | 'not_yet' | 'hurt' | 'time' | 'parents' | 'never' | 'space' | 'place' };
const no = (why: Exclude<Answer, { yes: true }>['why']): Answer => ({ yes: false, why });
export const sore = (t: Tie | null): number => t ? t.hurts.reduce((s, h) => s + h.weight, 0) : 0;

export function willDate(p: Person, you: Person, o: Opinion, t: Tie, taken: boolean, youTaken: boolean, now: GameTime): Answer {
  if (ageAt(p, now) < ADULT) return no('young'); if (taken) return no('taken'); if (youTaken) return no('you_taken');
  if (!couldLove(p, you, now) || spark(p, you) < 0.05) return no('no_spark');
  if (sore(t) > 0.4) return no('hurt'); const h = heartOf(p), need = 0.34 - h.pace * 0.18;
  return o.known >= need * 0.7 && o.like + o.draw * 0.8 >= need ? { yes: true } : no('not_yet');
}
export function willLove(p: Person, o: Opinion, t: Tie): boolean { return t.stage !== 'none' && ['dating', 'engaged', 'married'].includes(t.stage) && t.dates + t.minutes / 600 >= 2 - heartOf(p).pace && o.draw + o.like > 0.5 && sore(t) < 0.5; }
export function willMarry(p: Person, o: Opinion, t: Tie, now: GameTime, hasParents: boolean): Answer {
  const h = heartOf(p); if (t.stage !== 'dating') return no('not_yet'); if (h.marry < 0.12) return no('never'); if (sore(t) > 0.25) return no('hurt');
  if (now - t.since < (10 + (1 - h.pace) * 18) * DAY || t.dates < 3) return no('time');
  if (hasParents && !t.parentsMet.length && p.temper.formal > -0.6) return no('parents');
  return o.like + o.trust + o.draw * 0.5 > 0.95 ? { yes: true } : no('time');
}
export function willMoveIn(p: Person, o: Opinion, t: Tie, now: GameTime, romantic: boolean): Answer {
  const h = heartOf(p); if (sore(t) > 0.3) return no('hurt'); if (!romantic) return o.trust + o.like > 0.75 && h.space < 0.75 ? { yes: true } : no('space');
  return t.stage !== 'dating' || (now - t.since > (4 + h.space * 14) * DAY && o.trust + o.like > 0.55) ? { yes: true } : no('space');
}
export function willParent(p: Person, o: Opinion, t: Tie, now: GameTime): Answer {
  const h = heartOf(p); if (h.children < 0.15) return no('never'); if (!t.livesWith || sore(t) > 0.25) return no('hurt');
  if (ageAt(p, now) > 58) return no('never'); return now - t.since > (1 - h.children) * 14 * DAY && o.trust > 0.25 ? { yes: true } : no('time');
}
