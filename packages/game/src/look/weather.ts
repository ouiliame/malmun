import { at, DAY, HOUR, Rng, type CityId, type ConceptId, type GameTime } from '../core';

/** Weather is a pure function of seed, city and time: the forecast is always right, nothing needs saving, and sleep cannot change it.
 *  Yunpo: dry blue autumn, a wet monsoon from late June to mid July, typhoon rain, yellow dust in spring, a little snow.
 *  Clervanne: changeable all year, drizzle, fog off the river in autumn, thunder on summer evenings, frost and some snow. */
export type Sky = 'clear' | 'fair' | 'overcast' | 'drizzle' | 'rain' | 'storm' | 'snow' | 'fog' | 'dust';
export interface Weather {
  sky: Sky; /** All 0..1. */ cloud: number; rain: number; snow: number; fog: number; wind: number; dust: number; thunder: number;
  /** Celsius. */ temp: number; /** What bare skin feels, with wind, damp and sun. */ feels: number;
  /** How wet the open ground is, 0..1; it dries over hours. */ wet: number; /** Lying snow, 0..1; it melts. */ cover: number;
}
export interface DayWeather { sky: Sky; low: number; high: number; /** Hours of the day with rain or snow. */ wetFrom: number | null; wetTo: number | null }
export const conceptOf = (s: Sky): ConceptId => `weather.${s}`;

type DayKind = 'clear' | 'fair' | 'overcast' | 'showers' | 'rain' | 'storm' | 'fog' | 'dust';
const KINDS: DayKind[] = ['clear', 'fair', 'overcast', 'showers', 'rain', 'storm', 'fog', 'dust'];
interface Month { lo: number; hi: number; w: number[] }
const m = (lo: number, hi: number, ...w: number[]): Month => ({ lo, hi, w });
//                                clear fair over show rain storm fog dust
const CLIMATE: Record<CityId, Month[]> = {
  yunpo: [m(-4, 5, 5, 3, 2, 1, 1, 0, 0, 0), m(-2, 7, 4, 3, 2, 1, 2, 0, 0, 0), m(3, 13, 3, 4, 2, 1, 1, 0, 1, 2), m(8, 18, 4, 4, 1, 1, 1, 0, 1, 2), m(13, 23, 5, 4, 1, 1, 1, 0, 1, 0), m(18, 26, 2, 3, 2, 2, 2, 1, 1, 0), m(22, 29, 1, 2, 2, 2, 4, 2, 0, 0), m(24, 32, 3, 4, 1, 2, 1, 2, 0, 0), m(18, 27, 4, 3, 1, 1, 2, 1, 0, 0), m(11, 22, 7, 3, 1, 0, 1, 0, 1, 0), m(4, 15, 5, 3, 2, 1, 1, 0, 1, 0), m(-2, 7, 5, 3, 2, 1, 1, 0, 0, 0)],
  clervanne: [m(-2, 5, 1, 2, 4, 1, 3, 0, 2, 0), m(-2, 7, 1, 3, 3, 2, 2, 0, 1, 0), m(2, 12, 2, 3, 2, 3, 2, 0, 1, 0), m(5, 16, 2, 4, 1, 4, 1, 0, 0, 0), m(9, 20, 3, 4, 1, 3, 1, 1, 0, 0), m(13, 25, 4, 4, 1, 1, 1, 2, 0, 0), m(15, 28, 5, 4, 1, 1, 0, 2, 0, 0), m(15, 27, 5, 4, 1, 1, 0, 2, 0, 0), m(11, 22, 4, 4, 1, 2, 1, 0, 2, 0), m(7, 16, 2, 3, 2, 2, 2, 0, 3, 0), m(2, 9, 1, 1, 4, 2, 3, 0, 4, 0), m(-1, 6, 1, 2, 4, 1, 2, 0, 2, 0)],
};
interface Hour { cloud: number; fall: number; fog: number; wind: number; dust: number; thunder: number; temp: number }
const clamp = (v: number) => Math.max(0, Math.min(1, v)), lerp = (a: number, b: number, k: number) => a + (b - a) * k, FIRST = Math.floor(at(1, 3, 1) / DAY);

export class Climate {
  private days = new Map<number, { kind: DayKind; hours: Hour[]; lo: number; hi: number }>(); private ground = new Map<number, { wet: number; cover: number }>();
  constructor(readonly city: CityId, readonly seed: string) {}
  private kind(day: number, r: Rng): DayKind {
    const month = Math.floor((((day % 84) + 84) % 84) / 7), wd = ((day % 7) + 7) % 7; if (day === FIRST) return 'fair';
    if (this.city === 'yunpo' && ((month === 5 && wd >= 4) || (month === 6 && wd <= 3))) return r.weighted<DayKind>(['rain', 'storm', 'showers', 'overcast'], k => ({ rain: 5, storm: 2, showers: 2, overcast: 1 })[k as 'rain']);
    const w = CLIMATE[this.city][month].w; return r.weighted(KINDS, k => w[KINDS.indexOf(k)]);
  }
  private dayOf(day: number) {
    let d = this.days.get(day); if (d) return d; if (this.days.size > 400) this.days.clear();
    const r = Rng.of(`${this.seed}/${this.city}/weather/${day}`), kind = this.kind(day, r), n = ((day % 84) + 84) % 84, a = CLIMATE[this.city][Math.floor(n / 7)], b = CLIMATE[this.city][(Math.floor(n / 7) + 1) % 12], k = (n % 7) / 7, drift = r.normal(0, 2.2);
    const grey = kind === 'rain' || kind === 'overcast' ? 1 : 0, lo = lerp(a.lo, b.lo, k) + drift + grey * 1.5, hi = Math.max(lo + 2, lerp(a.hi, b.hi, k) + drift - grey * 3.5), hours: Hour[] = [], phase = r.range(0, 6), breeze = r.range(0.1, 0.32);
    const spells: [number, number, number][] = kind === 'showers' ? [r.range(6, 11), r.range(13, 20)].map(s => [s, s + r.range(0.8, 2), r.range(0.35, 0.7)]) : kind === 'rain' ? [((s: number): [number, number, number] => [s, s + r.range(8, 15), r.range(0.3, 0.75)])(r.range(1, 10))] : kind === 'storm' ? [((s: number): [number, number, number] => [s, s + r.range(2, 4.5), r.range(0.85, 1)])(r.range(14, 19))] : kind === 'overcast' && r.chance(0.5) ? [((s: number): [number, number, number] => [s, s + r.range(2, 6), 0.14])(r.range(6, 16))] : [];
    for (let h = 0; h < 24; h++) {
      const wob = Math.sin(h * 0.55 + phase) * 0.5 + Math.sin(h * 1.3 + phase * 2) * 0.25, on = Math.max(0, ...spells.map(([s, e, p]) => (h >= s - 0.6 && h <= e ? p * (0.82 + 0.18 * wob) : 0))), nigh = Math.max(0, ...spells.map(([s, e]) => 1 - Math.max(0, s - h, h - e) / 3));
      const base = { clear: 0.06, fair: 0.34, overcast: 0.95, showers: 0.5, rain: 0.92, storm: 0.38, fog: 0.42, dust: 0.3 }[kind], heat = Math.sin(((h - 9) / 24) * 2 * Math.PI) * 0.5 + 0.5;
      hours.push({ cloud: clamp(Math.max(base + wob * 0.12, nigh * (kind === 'storm' ? 1 : 0.9))), fall: on, fog: kind === 'fog' ? clamp(1.15 - Math.abs(h - 6) / 5) : on > 0.5 ? 0.18 : grey * 0.08, wind: clamp(breeze + (kind === 'storm' ? nigh * 0.55 : on * 0.2) + wob * 0.06), dust: kind === 'dust' ? clamp(0.75 + wob * 0.2) : 0, thunder: kind === 'storm' && on > 0 ? 1 : 0, temp: lerp(lo, hi, heat) - on * 2.2 });
    }
    this.days.set(day, (d = { kind, hours, lo, hi })); return d;
  }
  private hour(h: number): Hour { const d = Math.floor(h / 24); return this.dayOf(d).hours[h - d * 24]; }
  /** Rain soaks the ground and dries by warmth and wind; snow builds below one degree and melts above it. */
  private groundAt(h: number): { wet: number; cover: number } {
    let g = this.ground.get(h); if (g) return g; if (this.ground.size > 600) this.ground.clear(); let wet = 0, cover = 0;
    for (let i = h - 144; i < h; i++) { const x = this.hour(i), icy = x.temp < 1.2; if (icy) cover = clamp(cover + x.fall * 0.34); else cover = clamp(cover - 0.03 - x.temp * 0.012 - x.fall * 0.12); wet = icy ? Math.max(wet - 0.03, cover * 0.25) : clamp(Math.max(x.fall > 0 ? Math.min(1, wet + 0.3 + x.fall) : wet - 0.05 - Math.max(0, x.temp) * 0.007 - x.wind * 0.08 + x.cloud * 0.03, cover * 0.7)); }
    this.ground.set(h, (g = { wet: Math.max(0, wet), cover })); return g;
  }
  at(t: GameTime): Weather {
    const h = Math.floor(t / HOUR), k = t / HOUR - h, a = this.hour(h), b = this.hour(h + 1), g0 = this.groundAt(h), g1 = this.groundAt(h + 1), L = (f: keyof Hour) => lerp(a[f], b[f], k), temp = L('temp'), fall = L('fall') < 0.05 ? 0 : L('fall'), snow = temp < 1.2 ? fall : 0, rain = snow ? 0 : fall, cloud = L('cloud'), fog = L('fog'), wind = L('wind'), dust = L('dust'), thunder = rain > 0.4 ? Math.max(a.thunder, b.thunder) : 0;
    const sky: Sky = snow ? 'snow' : thunder ? 'storm' : rain > 0.22 ? 'rain' : rain ? 'drizzle' : fog > 0.45 ? 'fog' : dust > 0.35 ? 'dust' : cloud > 0.72 ? 'overcast' : cloud > 0.22 ? 'fair' : 'clear', noon = Math.max(0, Math.sin((((t / HOUR) % 24) - 6) / 12 * Math.PI));
    return { sky, cloud, rain, snow, fog, wind, dust, thunder, temp, feels: temp - wind * 6 - (rain + snow) * 3 + noon * (1 - cloud) * 3.5, wet: Math.max(lerp(g0.wet, g1.wet, k), rain ? 0.5 : 0), cover: lerp(g0.cover, g1.cover, k) };
  }
  forecast(day: number): DayWeather {
    const d = this.dayOf(day), wet = d.hours.map((h, i) => (h.fall > 0.05 ? i : -1)).filter(i => i >= 0), counts = new Map<Sky, number>(); for (let h = 7; h < 22; h++) { const s = this.at(day * DAY + h * HOUR).sky; counts.set(s, (counts.get(s) ?? 0) + (['rain', 'storm', 'snow'].includes(s) ? 4 : 1)); }
    return { sky: [...counts].sort((a, b) => b[1] - a[1])[0][0], low: Math.round(d.lo), high: Math.round(d.hi), wetFrom: wet[0] ?? null, wetTo: wet.length ? wet.at(-1)! + 1 : null };
  }
}
