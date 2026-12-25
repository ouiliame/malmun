import { clamp, PLAYER, type Json, type Registry } from '../../core';

/** How well the player speaks, 0.1 for a newcomer to about 0.95, worked out each night from what the days have shown:
 *  words they can use, lines that were understood, and slips made on the way. Everybody who listens reads it from the player. */
export function makeLevel(reg: Registry) {
  const { sim } = reg; let s = { lines: 0, clear: 0.7, slips: 0.3, praised: 0, due: false };
  reg.on('talk.said', ({ line }) => { if (line.by !== PLAYER || !line.meaning.acts.length) return; s.lines++; s.clear += (line.meaning.clarity - s.clear) * 0.03; s.slips += ((line.meaning.slips.some(x => x.kind !== 'register') ? 1 : 0) - s.slips) * 0.03; });
  const target = () => {
    const words = sim.service('words') as { used?(): number }, w = words.used?.() ?? 0;
    return clamp(0.1 + 0.5 * (1 - Math.exp(-w / 220)) + 0.35 * (1 - Math.exp(-s.lines / 700)) * clamp((s.clear - 0.4) / 0.55, 0, 1) * (1 - s.slips * 0.4), 0.1, 0.95);
  };
  reg.system({ id: 'talk.level', order: 640,
    day() { const me = sim.player.speaks, l = sim.plan.lang, was = Math.max(0.1, me[l] ?? 0.1), now = Math.round(clamp(was + clamp(target() - was, -0.004, 0.035), 0.1, 0.95) * 1000) / 1000; me[l] = now; for (const at of [0.25, 0.4, 0.55, 0.7, 0.85]) if (now >= at && s.praised < at) { s.praised = at; s.due = true; } },
    save: () => ({ ...s }) as unknown as Json, load(d) { s = { ...s, ...(d as unknown as typeof s) }; } });
  return { target, /** True once after each step up: the next person who knows the player says so. */ praise(): boolean { if (!s.due) return false; s.due = false; return true; } };
}
