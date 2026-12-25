import './rig/clock';
import { Stage } from './rig/stage';
import one from 'the-shot';
import { dome } from './rig/sky';
import { clock } from './rig/clock';
import { tall } from './tall';

/** The page the camera runs in. `film/shoot` opens it, asks for one frame after another and keeps what comes back. */
const ask = new URLSearchParams(location.search);
const api = {
  clock, dome,
  stage: null as Stage | null, times: { game: 0, wait: 0 },
  async open(): Promise<{ id: string; frames: number; idea: string }> { const s = one, st = (this.stage = new Stage(s, innerWidth, innerHeight, Number(ask.get('samples') ?? 1))); if (tall[s.id]) st.cropped = tall[s.id]; await st.open(document.getElementById('app')!); await st.ready(); return { id: s.id, frames: Math.round(s.seconds * 60), idea: s.idea }; },
  /** Plays frames a to b and sends home those that are wanted. The game has to live through the others all the same. While one frame is fetched from the card the next is already being played. */
  async run(a: number, b: number, want: number[] | null, from = 0): Promise<void> {
    const st = this.stage! as Stage & { samples: number }, n = st.samples, away: Promise<void>[] = []; for (let i = a; i < b; i++) {
      const keep = want ? want.includes(i) : i >= from, t = clock.wall(); st.samples = keep ? n : 0; st.frame(i); st.samples = n; this.times.game += clock.wall() - t; if (!keep) continue;
      away.push(st.develop(i).then(async px => { const r = await fetch(`/frame?i=${i}`, { method: 'POST', body: px as Uint16Array<ArrayBuffer> }); if (!r.ok) throw new Error(`frame ${i}: ${r.status}`); })); const u = clock.wall(); if (away.length > 3) await away.shift(); this.times.wait += clock.wall() - u;
    } const u = clock.wall(); await Promise.all(away); this.times.wait += clock.wall() - u;
  },
  log() { return { sounds: this.stage!.log(), marks: this.stage!.marks }; },
};
Object.assign(window, { film: api });
