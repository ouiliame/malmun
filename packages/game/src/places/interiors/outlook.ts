import { dist, toWorld, type Building, type CityPlan } from '../../core';
import { houseAt } from '../../world/streets/route';
/** What is really out there, straight across from one side of a house. */
export interface Outlook { /** Metres to the house opposite; 99 when there is none. */ far: number; /** Its roof and its doorstep, above this floor. */ top: number; foot: number; house: Building | null; beyond: 'town' | 'sea' | 'hill' | 'river' }
export function outlook(plan: CityPlan, b: Building, floorY: number, side: 'n' | 's' | 'w' | 'e'): Outlook {
  const [ux, uz] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[side], at = (o: number) => toWorld(b, ux * (b.w / 2 + o), uz * (b.d / 2 + o)), low = plan.land(b.x, b.z);
  let beyond: Outlook['beyond'] = 'town'; for (const o of [30, 60, 100, 150, 210]) { const p = at(o), w = plan.waterAt(p.x, p.z); if (w) { beyond = w.kind; if (w.kind === 'sea') break; } else if (beyond === 'town' && plan.land(p.x, p.z) - low > 9) beyond = 'hill'; }
  for (let o = 1.2; o < 46; o += 1) { const p = at(o), h = houseAt(plan, p.x, p.z); if (h && h !== b && dist(h, b) > 0) return { far: Math.max(2.4, o), top: h.baseY + h.floors * h.floorH + 0.6 - floorY, foot: h.baseY - floorY, house: h, beyond }; }
  return { far: 99, top: -99, foot: plan.land(at(8).x, at(8).z) - floorY, house: null, beyond };
}
