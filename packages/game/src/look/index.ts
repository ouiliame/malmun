import { DAY, defineModule, type Concept, type GameTime } from '../core';
import { darkness, moonPhase, sunAt, sunTimes } from './sun';
import { Climate, conceptOf, type DayWeather, type Sky, type Weather } from './weather';

/** What the light and the weather are, for anyone in the simulation. Drawing is in view.ts, and the art direction in LOOK.md. */
export interface WeatherService {
  now(): Weather; at(t: GameTime): Weather; /** Always correct. day counts from today: 0 today, 1 tomorrow. */ forecast(day?: number): DayWeather;
  /** 0 full day .. 1 deep night. */ dark(t?: GameTime): number; sun(t?: GameTime): { rise: number; set: number }; /** 0 new .. 0.5 full .. 1 new. */ moon(t?: GameTime): number;
}
declare module '../core/contracts/services' { interface ServiceMap { /** src/look */ weather: WeatherService } }
declare module '../core/contracts/events' { interface EventMap { 'weather.changed': { from: Sky; to: Sky; weather: Weather } } }

const EN: Record<Sky, string> = { clear: 'clear sky', fair: 'fair weather', overcast: 'grey sky', drizzle: 'drizzle', rain: 'rain', storm: 'thunderstorm', snow: 'snow', fog: 'fog', dust: 'yellow dust' };
export default defineModule({ id: 'look', setup(reg) {
  const { sim } = reg, climate = new Climate(sim.city, sim.seed); let before: Sky | null = null;
  reg.service('weather', { now: () => climate.at(sim.now), at: t => climate.at(t), forecast: (d = 0) => climate.forecast(Math.floor(sim.now / DAY) + d), dark: (t = sim.now) => darkness(sunAt(sim.city, t).alt), sun: (t = sim.now) => sunTimes(sim.city, t), moon: (t = sim.now) => moonPhase(t) });
  reg.concepts((Object.keys(EN) as Sky[]).map((s): Concept => ({ id: conceptOf(s), en: EN[s], tags: ['weather'] })));
  reg.system({ id: 'weather', order: 110, init() { before = null; }, minute(now) { const w = climate.at(now); if (before && before !== w.sky) sim.bus.emit('weather.changed', { from: before, to: w.sky, weather: w }); before = w.sky; } });
} });
