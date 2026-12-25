import { clamp, HOUR, type GameTime, type Json } from '../../core';
import { care } from './care';
import { kidModule, type Need, type NeedId, type NeedsService } from '../contract';

/** How each is said at five, and how fast it grows in an hour. */
const ALL: [NeedId, string, string, number][] = [['hungry', '배고파', 'I’m hungry', 0.16], ['thirsty', '목말라', 'I’m thirsty', 0.12], ['tired', '졸려', 'I’m sleepy', 0.07], ['toilet', '쉬 마려워', 'I need a wee', 0.18], ['cold', '추워', 'I’m cold', 0], ['hot', '더워', 'I’m hot', 0], ['ill', '아파', 'I feel ill', 0], ['hurt', '아야, 넘어졌어', 'Ow, I fell', -0.6], ['lonely', '심심해', 'I’m bored', 0.1], ['dirty', '손 더러워', 'My hands are dirty', 0.05], ['scared', '무서워', 'I’m scared', -1.2]];
/** Reasons to speak. Nothing here can end badly: at the top of the scale somebody comes. They grow with the hours and the weather; src/kid/needs/care.ts says who notices. */
export default kidModule({ id: 'kid.needs', setup(reg) {
  const { sim } = reg; let at: Record<NeedId, { level: number; since: GameTime }> = Object.fromEntries(ALL.map(([id]) => [id, { level: { hungry: 0.55, toilet: 0.45, thirsty: 0.35 }[id as string] ?? 0, since: sim.now }])) as never;
  const move = (id: NeedId, by: number) => { const n = at[id], was = n.level; n.level = clamp(n.level + by); for (const k of [0.5, 0.8, 1]) if (was < k && n.level >= k) { if (k === 0.5) n.since = sim.now; sim.bus.emit('kid.need', { need: id, level: n.level, up: true }); } if (was >= 0.5 && n.level < 0.5) sim.bus.emit('kid.need', { need: id, level: n.level, up: false }); };
  const api: NeedsService = { all: () => ALL.map(([id, text, en]): Need => ({ id, ...at[id], say: { text, en } })), level: id => at[id].level, add: (id, by) => move(id, by), ease: (id, by) => move(id, -by), worst: () => api.all().filter(n => n.level >= 0.5).sort((a, b) => b.level - a.level)[0] ?? null };
  reg.service('needs', api); const cared = care(reg);
  reg.on('kid.did', e => { if (e.verb === 'toilet') move('toilet', -1); if (e.verb === 'wash') move('dirty', -1); });
  reg.system({ id: 'kid.needs', order: 210, init() { sim.service('hearing').suggest('needs', () => api.all().filter(n => n.level >= 0.45).map(n => ({ text: n.say.text, en: n.say.en, kind: 'need', weight: n.level }))); },
    minute() { const asleep = sim.player.doing.act === 'sleep'; for (const [id, , , rate] of ALL) move(id, (id === 'tired' && asleep ? -0.14 : rate * (asleep ? 0.35 : 1)) / 60); /* Nobody wakes up desperate: a night leaves you ready for breakfast and no more. */ if (asleep) for (const [id, most] of [['hungry', 0.58], ['toilet', 0.52], ['thirsty', 0.38], ['lonely', 0.1], ['dirty', 0.1], ['scared', 0]] as const) at[id].level = Math.min(at[id].level, most); // The grown-up body underneath stays well: a child is looked after before it comes to that.
      const n = sim.player.needs; n.fed = Math.max(n.fed, 0.3); n.rested = Math.max(n.rested, 0.45); n.health = Math.max(n.health, 0.7); n.warmth = Math.max(n.warmth, 0.4); n.clean = Math.max(n.clean, 0.4); n.company = Math.max(n.company, 0.4); n.mood = Math.max(n.mood, 0.4); },
    save: () => ({ at, cared: cared.save() }) as unknown as Json, load(d) { const x = d as unknown as { at: typeof at; cared: unknown }; if (x.at) { at = x.at; cared.load(x.cared); } else at = d as never; } }); void HOUR;
} });
