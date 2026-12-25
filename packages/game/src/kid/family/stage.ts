import { ID, type Answer, type Heard, type SceneId, type Verb } from '../contract';
import type { Beat, Home } from './home';
import type { Spoken } from './state';

const SEC = 20, walking = (h: Home, b: Beat) => /walk|run/.test(h.person(b.who).doing.act);
/** What comes before any question. */
const first = (e: Heard, b: Beat): boolean => { const g = e.said.gist, t = e.said.text; return (g.kind === 'need' && !b.need?.includes((g.thing ?? '').slice(8))) || g.kind === 'help' && !b.did || /넘어졌|다쳤|피\s?나|무서워/.test(t) || (!!b.open && (['want', 'refuse', 'permission', 'stop', 'love', 'ask_what', 'ask_where', 'ask_who', 'ask_when', 'ask_why'].includes(g.kind))); };
/** Runs a scene as a row of turns. The child may answer, do something, wander off or say nothing; the row goes on, or waits for them to be near again. */
export class Stage {
  /** A question that was let go a moment ago; an answer still counts. */
  private late: { b: Beat; at: number } | null = null;
  /** The child is looking for words: the ring is open. */
  private thinking = -999; private thought = 0;
  constructor(readonly h: Home, private scenes: Partial<Record<SceneId, Beat[]>>) {}
  private get s() { return this.h.st.stage; }
  private get tick() { return this.h.sim.tick; }
  now(): Beat | null { return (this.s.scene && this.scenes[this.s.scene]?.[this.s.i]) || null; }
  open(scene: SceneId): void { this.h.st.stage = { scene, i: 0, phase: 'start', at: this.tick, tries: 0 }; }
  /** Something else has taken over; the rest of the scene is let go. */
  close(): void { this.h.st.stage.scene = null; }
  get idle(): boolean { return !this.now(); }
  get home(): Home { return this.h; }
  /** A question is open, and the child near enough to have heard it. */ get waiting(): boolean { const b = this.now(); return !!b?.hear && (this.s.phase === 'saying' || this.s.phase === 'waiting') && this.h.gap(b.who) < 6; }
  /** In the middle of asking, being answered, or reading aloud. */ get busy(): boolean { const b = this.now(); return !!b && (this.s.phase !== 'start' || !!b.on?.()) && this.h.gap(b.who) < 7; }
  /** Nothing asked and nothing about to be: the grown-ups may talk among themselves. */
  get quiet(): boolean { const b = this.now(); return !b || (this.s.phase === 'start' && ((!!b.near && this.h.gap(b.who) > b.near) || !!(b.here && !b.here()))); }
  private set(phase: 'start' | 'saying' | 'waiting' | 'replying'): void { if (phase === 'waiting') this.thought = 0; this.s.phase = phase; this.s.at = this.tick; }
  private next(b: Beat): void { b.end?.(); this.s.i++; this.s.tries = 0; this.set('start'); }

  /** Called whenever sentences are offered. Nobody hurries a child who is about to speak, for half a minute at least. */
  think(): void { if (this.s.phase === 'waiting') this.thinking = this.tick; }

  step(): void {
    this.speak(); const b = this.now(), { h } = this; if (!b) return; const quiet = !h.st.queue.length && !h.air.busy(), since = (this.tick - this.s.at) / SEC;
    // Somebody else has the floor: a loose tooth is looked into before the story goes on.
    const T = h.sim.service('tale'); if (T.telling() || (T.asking() && !this.waiting)) { this.s.at = Math.max(this.s.at, this.tick - 10); return; }
    switch (this.s.phase) {
      case 'start': {
        if (b.when && !b.when()) { this.next(b); return; } if (!quiet || (b.here && !b.here())) return; if (since < (b.pause ?? (this.s.i ? 2.2 : 0.3))) return; const near = b.near ?? 5; if (near && (h.gap(b.who) > near || walking(h, b))) return;
        h.st.queue.push(...b.say()); this.set('saying'); return;
      }
      case 'saying': if (quiet && since > 0.4) { if (b.wait) this.set('waiting'); else this.next(b); } return;
      case 'waiting': if (this.tick - this.thinking < 24 && this.thought < 30 * SEC) { this.thought++; this.s.at++; return; } if (h.air.busy()) { this.s.at = Math.max(this.s.at, this.tick - (b.wait! * SEC) / 2); return; } if (since > b.wait! * 1.6) { this.late = b.hear ? { b, at: this.tick } : null; const l = b.lapse?.(); if (l?.length) { h.say(l); this.set('replying'); } else this.next(b); } return;
      case 'replying': if (quiet && since > 0.5) this.next(b); return;
    }
  }
  /** A child who speaks while the grown-up is still speaking has answered too. */
  hear(e: Heard): Answer | null {
    const b = this.now(), l = this.late; if (l && this.tick - l.at < 10 * SEC && e.ear === ID[l.b.who] && !(b?.hear && (this.s.phase === 'waiting' || this.s.phase === 'saying'))) { const a = l.b.hear!(e); if (a) { this.late = null; this.h.st.queue = []; if (b) this.set(this.s.phase === 'replying' ? 'replying' : 'start'); const { stay: _s, ...rest } = a; return rest; } }
    if (!b?.hear || (this.s.phase !== 'waiting' && this.s.phase !== 'saying') || e.ear !== ID[b.who]) return null;
    // Hungry, hurt, a toilet, a glass of water: that is seen to first, and the question stays open.
    if (!b.takes?.(e) && first(e, b)) { if (this.s.phase === 'saying') this.set('waiting'); else this.s.at = Math.min(this.tick, this.s.at + 4 * SEC); return null; } const a = b.hear(e); if (!a) { this.set('waiting'); return null; }
    this.h.st.queue = []; this.s.tries++; this.set(a.stay ? 'saying' : 'replying'); const { stay: _, ...rest } = a; return rest;
  }
  /** Somebody else has just asked the child something, and this one was not spoken to by name. */
  asking(ear: string, e: Heard): boolean { const b = this.now(); return !!b?.hear && (this.s.phase === 'waiting' || this.s.phase === 'saying') && ID[b.who] !== ear && e.said.to !== ear && e.said.gist.who !== ear && this.h.gap(b.who) < 6; }
  /** A question that a deed would answer is open now. */
  get deed(): boolean { return !!this.now()?.did && (this.s.phase === 'waiting' || this.s.phase === 'saying'); }
  did(verb: Verb, thing: string): void {
    const b = this.now(); if (!b?.did || (this.s.phase !== 'waiting' && this.s.phase !== 'saying')) return; const l = b.did(verb, thing); if (!l) return; if (l.length) this.h.st.queue = [...l]; this.set('replying');
  }
  /** The family's own queue: one voice at a time, never over somebody else. */
  private speak(): void {
    const { st, air, sim } = this.h; if (!st.queue.length || sim.skipping || sim.tick < st.gapUntil || air.busy()) return; const q = st.queue.shift() as Spoken, p = sim.person(ID[q.by]); if (p.doing.act === 'gone' || (this.h.in && !this.h.about(q.by))) return; // Nobody speaks who is not home yet.
    const { by, ...l } = q; air.say(ID[by], { text: l.text, en: l.en, ...(l.loud ? { loud: l.loud } : {}), ...(l.to ? { to: l.to as `p:${string}` } : {}), ...(l.gesture ? { gesture: l.gesture } : {}) }); st.gapUntil = sim.tick + Math.round((st.queue[0]?.wait ?? 0.35) * SEC);
  }
}
