import type { Person } from '../../core';
import type { Voice } from './tract';
const spread = (look: number, k: number) => (((Math.imul(look + 17, 2654435761 + k * 40503) >>> 0) % 1000) / 1000) * 2 - 1;
const between = (x: number, p: [number, number][]) => { if (x <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (x < p[i][0]) { const k = (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k; } return p[p.length - 1][1]; };
/** Everybody keeps one voice for good. It comes from their age, their sex, their temper and the number their face comes from, and it grows with them. */
export function voiceOf(p: Pick<Person, 'sex' | 'look' | 'temper'>, years: number): Voice {
  const f = p.sex === 'f', t = p.temper, kid = years < 13;
  const hz = f ? between(years, [[2, 345], [5, 300], [9, 265], [14, 226], [30, 212], [55, 192], [75, 178]]) : between(years, [[2, 338], [5, 288], [9, 250], [12.5, 228], [15, 138], [30, 118], [55, 112], [76, 128]]);
  const size = f ? between(years, [[2, 1.52], [5, 1.4], [9, 1.29], [15, 1.18], [30, 1.16]]) : between(years, [[2, 1.5], [5, 1.38], [9, 1.26], [12.5, 1.16], [16, 1.02], [30, 1]]);
  return {
    hz: hz * (1 + spread(p.look, 1) * (kid ? 0.09 : 0.12)), size: size * (1 + spread(p.look, 2) * 0.045), span: (kid ? 1.35 : f ? 1.15 : 0.95) * (1 + (t.warm ?? 0) * 0.15 - (t.calm ?? 0) * 0.12 + spread(p.look, 3) * 0.12),
    breath: Math.max(0.05, Math.min(0.9, (f ? 0.32 : 0.18) + (years > 65 ? 0.18 : 0) - (t.proud ?? 0) * 0.08 + spread(p.look, 4) * 0.12)), rough: Math.max(0, between(years, [[3, 0.12], [8, 0.05], [50, 0.04], [68, 0.16], [80, 0.32]]) + spread(p.look, 5) * 0.03), bright: Math.max(0.1, Math.min(1, (kid ? 0.62 : 0.5) + (t.proud ?? 0) * 0.15 + spread(p.look, 6) * 0.15)), pace: (years > 65 ? 0.86 : kid ? 0.95 : 1) * (1 - (t.calm ?? 0) * 0.05),
  };
}
/** Names that browsers give their Korean voices. An unknown one counts as a woman's, as nearly all are. */
const MEN = /injoon|in-joon|eddy|reed|rocko|grandpa|bongjin|gookmin|hyunsu|minsu|male(?!.*fe)|남/i, OLD = /grandma|grandpa/i, TOYS = /bells|bubbles|organ|zarvox|whisper|cellos/i;
export interface Real { voice: SpeechSynthesisVoice; pitch: number; rate: number }
/** The browser's own Korean voice for this person, bent towards their age. Null where there is none. */
export function realOf(all: readonly SpeechSynthesisVoice[], p: Pick<Person, 'sex' | 'look' | 'temper'>, years: number): Real | null {
  const ko = all.filter(v => /^ko/i.test(v.lang) && !TOYS.test(v.name)); if (!ko.length) return null; const man = p.sex === 'm' && years >= 13, old = years > 62, right = ko.filter(v => MEN.test(v.name) === man), pool = right.length ? right : ko, aged = pool.filter(v => OLD.test(v.name) === old), l = aged.length ? aged : pool, best = l.filter(v => /natural|online|premium|enhanced|yuna|google/i.test(v.name)), from = best.length && years < 62 && best.length > 1 ? best : l;
  const voice = from[Math.abs(p.look) % from.length], bent = man && !right.length ? 0.55 : 1, v = voiceOf(p, years), usual = man ? 118 : 205;
  return { voice, pitch: Math.max(0.4, Math.min(1.9, (years < 13 ? 1 + (v.hz / usual - 1) * 1.25 : v.hz / usual) * bent)), rate: (years < 13 ? 0.95 : old ? 0.84 : 0.9) * (0.97 + spread(p.look, 7) * 0.04) };
}
