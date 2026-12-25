import { clamp, dateOf, dist, PLAYER, YEAR, type PersonId, type Vec3, type ViewContext } from '../../core';
import { controls } from '../../input';
import { ID, REACH, type Ear, type Loud, type Role, type Said } from '../contract';
import type { Ears, Playing } from './ears';
import type { Syl } from './hangul';
import { realOf, voiceOf } from './mouths';
import { ACORN, CHATTER, hummed, LULLABY, sung, type Song } from './songs';
import { coloured, sing as setTo, tuned } from './tone';
import type { Voice } from './tract';
import type { VoiceMode } from './view';
import type { Words } from './written';

interface Mouth { said: Said | null; from: number; seconds: number; open: Float32Array; marks: { t: number; at: number }[]; playing: Playing | null; quiet: boolean }
/** What the drawing of people keeps of one of them; only these fields are touched. */
interface Drawn { d: number; hy: number; talk: number; feel: { f: Record<string, number>; until: number } | null }
const KEY = 'growing-up/voices';
export type Talk = ReturnType<typeof makeTalk>;
/** Every person's voice, mouth and head, and what they sing when nobody asks them to. */
export function makeTalk(v: ViewContext, ears: Ears, words: Words) {
  const { sim } = v, synth = 'speechSynthesis' in window ? window.speechSynthesis : null, mouths = new Map<Ear, Mouth>(), hearing = () => sim.service('hearing'); synth?.getVoices(); let n = 0, broken = 0, floor = 0, slow = 0.9, lineSeconds = 1, real: { by: Ear; until: number } | null = null;
  const korean = () => (synth?.getVoices() ?? []).filter(x => /^ko/i.test(x.lang)), modes = (): VoiceMode[] => (korean().length ? ['real', 'made', 'off'] : ['made', 'off']); let wish = ((): VoiceMode | null => { try { return localStorage.getItem(KEY) as VoiceMode | null; } catch { return null; } })();
  const mode = (m?: VoiceMode): VoiceMode => { if (m) { wish = m; quiet(); try { localStorage.setItem(KEY, m); } catch { /* Forgotten next time. */ } } const now = wish ?? modes()[0]; return !sim.settings.voice ? 'off' : now === 'real' && !korean().length ? 'made' : now; };
  const years = (e: Ear) => { const p = sim.people.get(e as PersonId); return p ? (sim.now - p.born) / YEAR : 3; }, tall = (e: Ear) => Math.min(1.62, 0.72 + years(e) * 0.06), voice = (e: Ear): Voice => voiceOf(sim.people.get(e as PersonId)!, years(e));
  const head = (e: Ear, over = 0) => (): Vec3 | null => { const p = e.startsWith('p:') ? sim.people.get(e as PersonId) : sim.service('pets').get(e as `pet:${string}`); return p ? { x: p.pose.x, y: p.pose.y + (e.startsWith('p:') ? tall(e) : 0.35) + over, z: p.pose.z } : null; };
  /** 0 in the same air .. 1 behind a shut door. */
  const between = (at: Vec3, place: string | null): number => { const me = sim.player; if (place !== me.place) { const inside = (place ?? me.place) as never, open = sim.place(inside).doors.some(d => sim.doors.get(d)?.open); return open ? 0.45 : 1; } const h = sim.service('house'); if (place !== h.home) return 0; const a = h.roomAt(at), b = h.roomAt(me.pose); return a && b && a !== b ? 0.42 : 0; };
  const wall = (e: Ear) => () => { const p = sim.people.get(e as PersonId) ?? sim.service('pets').get(e as `pet:${string}`); return p && e !== PLAYER ? between(p.pose, p.place) : 0; };
  const FAR: Record<Loud, number> = { whisper: 1.1, talk: 4.2, shout: 12 }, LOUD: Record<Loud, number> = { whisper: 0.42, talk: 0.95, shout: 1.35 }, gapOf = (e: Ear) => { const p = head(e)(); return p ? dist(p, sim.player.pose) + Math.abs(p.y - sim.player.pose.y - 1) * 0.5 : 99; };

  /** Lets one person make one sound with their mouth. */
  function mouth(by: Ear, what: string | Syl[], o: { said?: Said | null; loud?: Loud; seconds?: number; gain?: number; voice?: Partial<Voice>; delay?: number; quiet?: boolean; begun?: (m: Mouth) => void; browser?: boolean; /** Not anywhere in particular: heard half asleep. */ dream?: boolean; full?: Voice }) {
    if (!sim.people.has(by as PersonId)) return; const loud = o.loud ?? 'talk', who = o.full ?? { ...voice(by), ...o.voice }, off = mode() === 'off' || ears.muted(), asked = performance.now();
    ears.order({ id: `v/${++n}`, say: what, voice: who, force: loud, seconds: o.seconds, seed: n }, m => {
      const late = (performance.now() - asked) / 1000, when = Math.max(0, (o.delay ?? 0) - late), begin = () => { mouths.get(by)?.playing?.stop(0.1); const x: Mouth = { said: o.said ?? null, from: performance.now() + when * 1000, seconds: m.seconds, open: m.open!, marks: m.marks!, playing: null, quiet: !!o.quiet }; mouths.set(by, x); o.begun?.(x); return x; };
      const p = sim.people.get(by as PersonId)!, r = !off && o.browser ? realOf(korean(), p, years(by)) : null;
      const aloud = (x: Mouth, wait: number) => { if (off || !ears.on) return; x.playing = ears.start(ears.buffer(m), { at: by === PLAYER || o.dream ? () => null : head(by), reach: FAR[loud], gain: LOUD[loud] * (o.gain ?? 1) * (by === PLAYER ? 0.55 : 1), wall: o.dream ? () => 0.3 : wall(by), bus: 'voice', when: wait, echo: loud === 'shout' ? 0.9 : 0.5 }); };
      if (r && typeof what === 'string' && broken < 2) {
        const u = new SpeechSynthesisUtterance(what.replace(/[~♪“”]/g, '')), x = begin(), g = gapOf(by), mineStill = () => mouths.get(by) === x; let state: 'asked' | 'going' | 'over' = 'asked';
        u.voice = r.voice; u.lang = r.voice.lang; u.pitch = Math.min(2, r.pitch * (loud === 'shout' ? 1.08 : loud === 'whisper' ? 0.92 : 1)); u.rate = r.rate * (o.full ? clamp(o.full.pace / voice(by).pace, 0.8, 1.2) : 1); u.volume = clamp((LOUD[loud] * 0.9 * (1 - wall(by)() * 0.45)) / (1 + (g / FAR[loud] / 1.5) ** 1.7)) * ears.volume(); x.from = Infinity; const token = { by, until: performance.now() + (when + m.seconds * 1.6) * 1000 }; real = token;
        // A browser that promises a voice and then says nothing gets its line spoken by ours.
        const failed = () => { if (state !== 'asked') return; state = 'over'; broken++; if (real === token) real = null; if (!mineStill()) return; synth!.cancel(); x.from = performance.now(); aloud(x, 0); };
        u.onstart = () => { if (state !== 'asked') return; state = 'going'; broken = 0; x.from = performance.now(); }; u.onend = () => { if (state === 'over') return; state = 'over'; x.seconds = 0; if (real === token) real = null; }; u.onerror = e => { if (e.error === 'canceled' || e.error === 'interrupted') { state = 'over'; x.seconds = 0; x.from = 0; if (real === token) real = null; } else failed(); };
        setTimeout(() => { if (!mineStill()) { state = 'over'; if (real === token) real = null; return; } synth!.speak(u); setTimeout(() => { if (!synth!.speaking || state === 'asked') failed(); }, 1600); }, when * 1000); return;
      }
      aloud(begin(), when);
    }, 2500);
  }
  function quiet(but?: Ear) { for (const [e, m] of mouths) if (e !== but) { m.playing?.stop(0.22); if (m.said) mouths.delete(e); } if (real && real.by !== but) { synth?.cancel(); real = null; } }

  sim.bus.on('talk.turn', t => { lineSeconds = t.seconds; });
  sim.bus.on('kid.said', s => {
    if (sim.skipping || s.by.startsWith('pet:')) return; const me = sim.player, gap = dist(s.pose, me.pose), half = s.place === me.place ? 1 : 0.5, r = REACH[s.loud]; if (s.by !== PLAYER && gap > r.faint * half) return; const clear = s.by === PLAYER || gap <= r.clear * half;
    stopSong(s.by); if (s.by === PLAYER) quiet(PLAYER); const now = performance.now(), mine = s.by === PLAYER, talk = mine || s.to === PLAYER;
    // Nobody talks over the child's last word, and the wait is made up in the next line.
    const tune = tuned(s.text), wait = talk && !mine ? clamp((floor - now) / 1000 - 0.05, 0, slow) : 0, size = [...s.text].filter(c => c >= '가' && c <= '힣').length; if (tune) { const long = tune.notes.reduce((a, n) => a + n[1], 0) * tune.beat; if (talk) { floor = now + (wait + long) * 1000; slow = 3.5; } mouth(s.by, setTo(tune, tune.inC ? (voice(s.by).hz < 165 ? 130.8 : 261.6) : keyFor(s.by) * (s.loud === 'shout' ? 1.12 : 1)), { said: s, loud: s.loud, delay: wait, gain: 0.9 }); return; }
    const secs = mine ? Math.max(0.6, 0.3 + size * 0.13) : Math.max(0.6, lineSeconds - 0.12 - wait * 0.5); if (talk) { floor = now + (wait + secs) * 1000; slow = 0.9; }
    const busy = real && real.by !== s.by && now < real.until - 900; mouth(s.by, s.text, { said: s, loud: s.loud, seconds: secs, delay: wait, full: coloured(voice(s.by), s), browser: mode() === 'real' && clear && !busy });
  });

  // ---------- singing ----------
  let song: { s: Song; by: Ear; with: Ear[]; line: number; next: number; tonic: number; soft: number; dream?: boolean } | null = null; const sangOn = new Map<string, number>();
  const stopSong = (by: Ear) => { if (song && (song.by === by || by === PLAYER)) { song = null; words.clear(); } }, near = (r: Role, m: number) => { const p = sim.people.get(ID[r]); return p && p.doing.act !== 'gone' && p.doing.act !== 'sleep' && p.place === sim.player.place && dist(p.pose, sim.player.pose) < m ? ID[r] : null; };
  const keyFor = (by: Ear) => { const hz = voice(by).hz; return 440 * 2 ** (Math.round(12 * Math.log2((hz * 1.12) / 440)) / 12); };
  function sing(s: Song, by: Ear, choir: Ear[] = [], soft = 1) { song = { s, by, with: choir, line: 0, next: performance.now() + 300, tonic: s === ACORN ? 262 : keyFor(by), soft }; }
  function songs() {
    if (!song) return; const now = performance.now(); if (now < song.next) return; if (!song.dream && hearing().busy()) { song.next = now + 1500; return; } const l = song.s.lines[song.line]; if (!l || (!song.dream && gapOf(song.by) > 14)) { song = null; return; }
    const { s, by } = song, dur = l.notes.reduce((a, x) => a + x[1], 0) * s.beat, dream = !!song.dream; mouth(by, sung(l, s.beat, song.tonic), { dream, gain: (dream ? 0.4 : 0.72) * song.soft, voice: { breath: 0.45 }, quiet: true, begun: m => { if (!dream) words.song(l.text, l.en, head(by, 0.34), m.seconds, m.marks); } });
    song.with.forEach((e, i) => mouth(e, sung(l, s.beat, song!.tonic * (1 + ((i * 37) % 9 - 4) * 0.0022)), { gain: 0.5, quiet: true, delay: 0.02 + ((i * 29) % 7) * 0.012 })); song.next = now + (dur + (s === LULLABY ? 0.75 : 0.12)) * 1000; song.line++; song.soft *= s === LULLABY ? 0.93 : 1;
  }
  let humNext = 9, chat = 4, calm = 0;
  /** Four times a second: who would hum, sing or murmur now. */
  function idle(dt: number) {
    songs(); const busy = hearing().busy() || !!song; calm = busy || performance.now() < floor ? 0 : calm + dt; const days = sim.service('days'), scene = days.scene().id, day = days.day(), once = (k: string) => { if (sangOn.get(k) === day) return false; sangOn.set(k, day); return true; };
    if (!busy && calm > 5) {
      const still = ['sleep', 'lie', 'nap', 'sit'].includes(sim.player.doing.act) || sim.service('house').roomAt(sim.player.pose) === 'mine'; if ((scene === 'bed' || scene === 'night') && still && sim.player.place === sim.service('house').home) { const by = near('mother', 7) ?? near('grandmother', 7); if (by && once('lullaby')) return sing(LULLABY, by); }
      if (scene === 'nap' && calm > 9) { const by = near('teacher', 9); if (by && once('nap')) return sing(LULLABY, by, [], 0.8); }
      if (scene === 'circle' && calm > 6) { const by = near('teacher', 10); if (by && once('acorn')) return sing(ACORN, by, (['jiho', 'seoa', 'yuna', 'doyun'] as const).map(r => near(r, 12)).filter(e => !!e)); }
    }
    if ((humNext -= dt) < 0 && !busy && calm > 3.5) { humNext = 24 + Math.random() * 34; const act = (r: Role, a: string) => (sim.person(ID[r]).doing.act === a ? near(r, 9) : null), by = act('mother', 'cook') ?? act('grandmother', 'sit') ?? act('neighbour', 'sweep') ?? null; if (by) { const part = (['A', 'B', 'C'] as const)[Math.floor(Math.random() * 3)], slow = by === ID.mother ? 0.42 : 0.56; mouth(by, hummed(part, slow, keyFor(by)), { gain: 0.42, quiet: true, voice: { breath: 0.4, bright: 0.2 }, begun: m => words.song('흥얼흥얼', 'humming', head(by, 0.34), Math.min(4, m.seconds), [0, 1, 2, 3].map(i => ({ t: i * slow * 2, at: i })), false) }); } else humNext = 4; }
    if ((chat -= dt) < 0) { chat = 1.6 + Math.random() * 3; const p = sim.player, talking = (e: Ear) => { const m = mouths.get(e); return !!m && performance.now() < m.from + m.seconds * 1000; }, all = [...sim.people.values()].filter(q => q.id !== PLAYER && q.place === p.place && q.died === undefined && q.doing.act !== 'sleep' && q.doing.act !== 'gone' && Math.abs(q.pose.y - p.pose.y) < 3 && dist(q.pose, p.pose) < 16 && !talking(q.id));
      const kids = all.filter(q => years(q.id) < 10 && years(q.id) > 3 && dist(q.pose, p.pose) > 2.2), loud = ['play', 'lunch', 'outside'].includes(scene) || !p.place; if (kids.length > 1 && loud && calm > 0.5) { const q = kids[Math.floor(Math.random() * kids.length)], t = CHATTER.kids[Math.floor(Math.random() * CHATTER.kids.length)]; mouth(q.id, t, { gain: 0.34, quiet: true, loud: Math.random() < 0.25 ? 'shout' : 'talk' }); chat *= 0.7; return; }
      const grown = all.filter(q => years(q.id) > 14 && !(Object.values(ID) as string[]).includes(q.id)), pair = grown.find(q => dist(q.pose, p.pose) > 2.5 && grown.some(o => o !== q && dist(o.pose, q.pose) < 2)); if (pair && calm > 1) { mouth(pair.id, CHATTER.grown[Math.floor(Math.random() * CHATTER.grown.length)], { gain: 0.26, quiet: true, voice: { bright: 0.15 } }); chat += 2; } }
  }

  // ---------- lips and heads ----------
  const level = (m: Mouth) => { const t = (performance.now() - m.from) / 1000; return t < 0 || t > m.seconds ? -1 : m.open[Math.min(m.open.length - 1, Math.floor(t * 50))]; };
  v.frame(f => {
    const actors = (globalThis as unknown as { crowd?: { actors: Map<string, Drawn> } }).crowd?.actors;
    for (const [e, m] of mouths) { const t = (performance.now() - m.from) / 1000; const a = actors?.get(e); if (m.from !== Infinity && t > m.seconds) { mouths.delete(e); if (a?.feel) delete a.feel.f.open; continue; } if (!a || t < 0 || a.d > 22) continue; const open = level(m), i = m.marks.findLastIndex(x => x.t <= t), beat = i >= 0 ? t - m.marks[i].t : 1; a.feel = { f: { ...(a.feel?.f ?? {}), open: clamp(open * 0.85 + 0.03), lift: (a.feel?.f.lift ?? 0) * 0.9 + (i % 3 === 0 && beat < 0.15 ? 0.09 : 0) }, until: Math.max(a.feel?.until ?? 0, f.time + 0.12) }; if (a.d < 6) a.talk = 0; a.hy += (i % 3 === 0 && beat < 0.12 ? 0.42 : -0.05) * open * f.dt; }
  }, 39);
  let tick = 0, slept = false, started = false;
  return {
    mode, modes, mouth, head, wall, between, gapOf, sing,
    now(e: Ear) { const m = mouths.get(e); if (!m) return null; const t = (performance.now() - m.from) / 1000, open = level(m); return open < 0 ? null : { said: m.said, at: m.marks.findLast(x => x.t <= t)?.at ?? 0, open }; },
    get speaking() { const now = performance.now(); for (const m of mouths.values()) if (!m.quiet && now > m.from && now < m.from + m.seconds * 1000) return true; return !!real && now < real.until; }, get singing() { return !!song; },
    frame(dt: number) {
      // Sung to sleep: the one at the bedside goes on singing into the dark, and the day's diary turns its pages to it.
      const act = sim.player.doing.act, down = act === 'sleep'; if (down && !slept && started) { const h = dateOf(sim.now).hours, by = near('mother', 9) ?? near('grandmother', 9) ?? near('father', 9) ?? (sim.player.place === sim.service('house').home ? ID.mother : null); if (by && (h > 19 || h < 5)) { sing(LULLABY, by, [], 0.95); song!.dream = true; } } if (!down && song?.dream && controls.layer() !== 'sleep') { song = null; for (const m of mouths.values()) if (!m.said) m.playing?.stop(1.2); } slept = down; started = true;
      if (sim.skipping) { if (song?.dream) songs(); else if (mouths.size) { quiet(); mouths.clear(); song = null; } return; } if ((tick -= dt) < 0) { tick = 0.25; idle(0.25); } },
  };
}
