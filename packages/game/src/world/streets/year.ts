import { DAY, type GameTime } from '../../core';
import type { PropKind } from './dress';
/** Months since January with the part of the month gone: 1 is the first of January, 4.33 the tenth of April. A month is a week of play. */
export const yearPart = (t: GameTime): number => 1 + ((((t / DAY) % 84) + 84) % 84) / 7;
/** When buds open, when the crown is full, when it turns, when the last leaf is down. Every kind keeps its own time. */
const DATES: Partial<Record<PropKind, [number, number, number, number]>> = { ginkgo: [4.33, 5.5, 10.6, 11.9], plane: [4.35, 5.5, 10.2, 12.3], poplar: [4.1, 5.2, 10, 11.6], lime: [4.2, 5.2, 9.9, 11.4], persimmon: [4.75, 5.7, 10, 11.4], vine: [4.5, 5.8, 9.9, 11.3], bush: [3.6, 4.8, 10.4, 12.2], cherry: [4.5, 5, 10, 11.3] };
/** How full a crown is (0 bare, 0.3 buds, 0.6 half, 1 full) and its colour: 0 spring, 1 summer, 2 autumn. Cherries flower on bare wood before their leaves. */
export function leafOf(kind: PropKind, m: number): { leaf: number; k: number; bloom?: true } {
  const d = DATES[kind]; if (!d) return { leaf: 1, k: 1 }; if (kind === 'cherry' && m >= 3.95 && m < d[0]) return { leaf: 1, k: 0, bloom: true };
  const [open, full, turn, down] = d; if (m < open || m >= down) return { leaf: 0, k: 0 }; if (m < full) { const t = (m - open) / (full - open); return { leaf: t < 0.34 ? 0.3 : t < 0.7 ? 0.6 : 1, k: kind === 'cherry' ? 0.8 : t * 0.45 }; }
  if (m < turn - 0.8) return { leaf: 1, k: Math.min(1, 0.45 + (m - full) * 0.6) }; const t = (m - turn + 0.8) / (down - turn + 0.8); return { leaf: t < 0.72 ? 1 : t < 0.88 ? 0.6 : 0.3, k: 1 + Math.min(1, t * 1.5) };
}
/** Persimmons hang from October into December, at the end on bare branches. */
export const fruiting = (m: number): boolean => m >= 10 && m < 12.75;
