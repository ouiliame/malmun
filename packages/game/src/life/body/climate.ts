import { clamp, dateOf, DAY, HOUR, Rng, smooth, type CityId, type GameTime, type Sim } from '../../core';

/** The weather as a body meets it. The city's own weather (src/look) is used once it offers one; until then this climate answers. */
export interface Air { /** °C in the shade. */ temp: number; /** 0..1 */ rain: number; snow: boolean; /** On bare skin, with wind and damp. */ feels: number; /** m/s */ wind: number; /** 0 clear .. 1 overcast */ cloud: number }

// Monthly mean temperature, chance of a wet day, and wind. A southern Korean harbour; a river town in the middle of France.
const CLIMATE: Record<CityId, { mean: number[]; wet: number[]; swing: number; wind: number }> = {
  yunpo: { mean: [3, 4.5, 8.5, 13.5, 18, 21.5, 25, 26.5, 23, 17.5, 11, 5], wet: [0.15, 0.2, 0.28, 0.3, 0.3, 0.45, 0.55, 0.42, 0.33, 0.18, 0.2, 0.14], swing: 4, wind: 3.4 },
  clervanne: { mean: [4, 5, 8, 11, 15, 18.5, 21, 21, 17, 13, 7.5, 4.5], wet: [0.42, 0.38, 0.38, 0.38, 0.4, 0.32, 0.28, 0.28, 0.3, 0.38, 0.42, 0.44], swing: 5, wind: 2.8 },
};
export function climate(city: CityId, seed: string): (t: GameTime) => Air {
  const c = CLIMATE[city], days = new Map<number, { warm: number; wet: number; from: number; long: number; wind: number }>();
  const day = (d: number) => { let v = days.get(d); if (!v) { const r = Rng.of(`${seed}/${city}/air/${d}`); v = { warm: r.normal(0, 3), wet: r.next(), from: r.range(0, 20), long: r.range(2, 11), wind: r.range(0.4, 1.8) }; if (days.size > 400) days.clear(); days.set(d, v); } return v; };
  return t => {
    const d = Math.floor(t / DAY), h = (t - d * DAY) / HOUR, a = day(d - 1), b = day(d), n = day(d + 1), { month } = dateOf(t);
    const along = (((d % 7) + h / 24) - 3.5) / 7, next = c.mean[(month - 1 + (along > 0 ? 1 : 11)) % 12], mean = c.mean[month - 1] + (next - c.mean[month - 1]) * Math.abs(along);
    const wet = b.wet < c.wet[month - 1], rain = wet ? smooth(b.from, b.from + 1, h) * (1 - smooth(b.from + b.long, b.from + b.long + 1, h)) * (0.35 + 0.65 * (b.wind / 1.8)) : 0, cloud = clamp(wet ? 0.75 + rain * 0.25 : b.wet * 0.8);
    const temp = mean + a.warm * 0.3 + b.warm * 0.5 + n.warm * 0.2 + c.swing * (1 - cloud * 0.5) * Math.cos(((h - 15) / 24) * 2 * Math.PI) - rain * 1.5;
    const wind = c.wind * b.wind; return { temp, rain, snow: rain > 0 && temp < 1.5, feels: temp - Math.max(0, wind - 1) * (temp < 18 ? 0.7 : 0.25), wind, cloud };
  };
}
/** The city's weather once src/look registers it; its wind runs 0..1. */
export function airOf(sim: Sim): (t: GameTime) => Air {
  const own = climate(sim.city, sim.seed); let city: { at(t: GameTime): { temp: number; feels: number; rain: number; snow: number; wind: number; cloud: number } } | null | undefined, last: { t: GameTime; air: Air } | null = null;
  return t => {
    if (last?.t === t) return last.air; if (city === undefined) try { city = sim.service('weather' as never); } catch { city = null; }
    let air: Air; if (city) { const w = city.at(t); air = { temp: w.temp, feels: w.feels, rain: Math.max(w.rain, w.snow), snow: w.snow > w.rain, wind: w.wind * 14, cloud: w.cloud }; } else air = own(t); last = { t, air }; return air;
  };
}
