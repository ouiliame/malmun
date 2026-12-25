import { toLocal, toWorld, type Building, type CityPlan, type Place, type Vec3 } from '../../core';

/** The ground floor of a building as seen from the street, in its own frame. Signs, windows, goods and shutters all start from this. */
export interface Front { b: Building; shop: Place; /** Trades that show themselves to the street. */ open: boolean; left: number; right: number; doors: [number, number][]; /** Shop windows, from x to x. The rooms behind (src/places/interiors/make.ts) cut the same openings. */ windows: [number, number][]; y0: number; y1: number; /** Glazed bays in the back wall, for halls that look out on both sides. */ back: [number, number][]; /** Middles of the windows a ground-floor home shows the street, where its rooms have them. */ sash: number[] }
const PLAIN = new Set(['home', 'stairwell', 'station', 'school', 'hospital', 'cityhall', 'wild', 'worship']);
const cache = new WeakMap<CityPlan, Map<string, Front>>();
export function frontOf(plan: CityPlan, b: Building): Front {
  let m = cache.get(plan); if (!m) cache.set(plan, (m = new Map())); const had = m.get(b.id); if (had) return had;
  const ko = plan.lang === 'ko', shop = plan.places.get(b.places[0])!, W = b.w / 2, open = !PLAIN.has(shop.kind) && b.floors < 12 && b.w < 40, left = Math.max(-W, shop.area.x0 - 0.2) + 0.3, right = W - 0.35;
  const doors = b.doors.map(d => plan.doors.get(d)!).filter(d => d.a === null).map(d => [toLocal(b, d.at.x, d.at.z).x, d.w] as [number, number]).sort((p, q) => p[0] - q[0]), windows: [number, number][] = [];
  if (open) { const d = plan.doors.get(shop.doors[0])!, c = toLocal(b, d.at.x, d.at.z).x; for (const [a, e] of [[shop.area.x0 + 0.3, c - Math.max(0.95, d.w / 2 + 0.15)], [c + Math.max(0.95, d.w / 2 + 0.15), shop.area.x1 - 0.35]]) if (e - a > 0.7) windows.push([a, e]); }
  let y0 = 0.55, y1 = 2.35; const back: [number, number][] = [], pair = (l: [number, number][]) => { for (const [a, e] of l) if (e < W - 0.5) windows.push([a, e], [-e, -a]); };
  // Halls: the glass of a station, the bays of a fish hall, the panes between iron columns
  if (!b.number) {
    if (b.style === 'ko.station') { pair([[1.5, 4.6], [4.75, 7.85]]); y0 = 0.35; y1 = 5.6; } else if (b.style === 'fr.station') { pair([[3, 6.2], [7.2, 10.4]]); y0 = 0.35; y1 = 4.4; }
    else if (b.style === 'ko.markethall') { pair([0, 1, 2, 3, 4].map(i => [2.4 + i * 5, 5.8 + i * 5])); y0 = 0.95; y1 = 3.7; } else if (b.style === 'fr.markethall') { const s = b.w / 9; pair([0, 1, 2, 3].map(i => [(i + 0.5) * s + 0.18, (i + 1.5) * s - 0.18])); y0 = 1.1; y1 = 4.42; }
    if (b.style.endsWith('station')) for (let i = -3; i < 3; i++) back.push([i * 4.2 + 0.2, i * 4.2 + 4]);
  }
  const f: Front = { b, shop, open, left, right, doors, windows, y0, y1, back, sash: [] }; if (shop.kind === 'home' && b.number) { const step = ko ? 2.7 : 2.3, c = shop.doors[0] ? toLocal(b, plan.doors.get(shop.doors[0])!.at.x, plan.doors.get(shop.doors[0])!.at.z).x : 0; for (let i = -Math.ceil(b.w / step); i <= b.w / step; i++) { const x = i * step; if (Math.abs(x - c) > 1.4 && x - 0.66 > shop.area.x0 && x + 0.66 < shop.area.x1 && doors.every(([d, w]) => Math.abs(d - x) > w / 2 + 0.75)) f.sash.push(x); } } m.set(b.id, f); return f;
}
export const spot = (b: Building, x: number, y: number, z: number): Vec3 => { const p = toWorld(b, x, z); return { x: p.x, y: b.baseY + y, z: p.z }; };
