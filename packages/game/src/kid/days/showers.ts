import { DAY, HOUR, type GameTime, type Sim } from '../../core';
/** The town's weather is what it is; a childhood adds one shower in its first week, on the third afternoon, when the morning looked dry and nobody took an umbrella.
 *  It is laid over the weather service, so the sky, the wet streets, the light and what people say about it all agree. */
export function showers(sim: Sim): void {
  let w; try { w = sim.service('weather'); } catch { return; } const base = w.at.bind(w), first = Math.floor(sim.now / DAY), spells: [number, number][] = [[2, 14.55]];
  w.at = (t: GameTime) => { const x = base(t), d = Math.floor(t / DAY) - first, h = (t % DAY) / HOUR, s = spells.find(q => q[0] === d); if (!s || h < s[1] - 1.2 || h > s[1] + 5) return x; const up = Math.min(1, Math.max(0, (h - s[1]) / 0.25)), off = Math.min(1, Math.max(0, (s[1] + 2.6 - h) / 0.4)), rain = Math.max(x.rain, 0.55 * up * off), near = Math.min(1, Math.max(0, (h - s[1] + 1.2) / 1.1)), cloud = Math.max(x.cloud, 0.92 * near * Math.min(1, Math.max(0.3, (s[1] + 4 - h) / 1.4))), wet = Math.max(x.wet, Math.min(0.9, up) * Math.min(1, (s[1] + 5 - h) / 2)); return { ...x, rain, cloud, wet, dust: x.dust * (1 - up), sky: rain > 0.05 ? 'rain' : cloud > 0.7 ? 'overcast' : x.sky, feels: x.feels - rain * 4 }; };
  w.now = () => w.at(sim.now);
}
