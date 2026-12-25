import { DAY, HOUR, type CityId, type GameTime } from '../core';

/** Where the sun and moon stand. Pure, so the simulation, the sky and the birds agree.
 *  Yunpo keeps Korean time (UTC+9) at 35° north; Clervanne keeps French time, with summer time from April to October, at 47°. */
const SITE: Record<CityId, { lat: number; noon: number; summer: number }> = { yunpo: { lat: 35.1, noon: 12.45, summer: 0 }, clervanne: { lat: 47.2, noon: 12.75, summer: 1 } };
const RAD = Math.PI / 180;
export interface Body { /** Degrees above the horizon. */ alt: number; /** Unit vector towards it: x east, y up, z south. */ x: number; y: number; z: number }
/** Printed day of the year, 0..365, moving smoothly though a month is only a week long. */
export const yearDay = (t: GameTime): number => { const d = ((t / DAY) % 84 + 84) % 84; return (d / 84) * 365; };
function place(city: CityId, t: GameTime, lateBy: number, decl: number): Body {
  const s = SITE[city], day = Math.floor(t / DAY), month = Math.floor((((day % 84) + 84) % 84) / 7) + 1, h = (t - day * DAY) / HOUR, noon = s.noon + (month >= 4 && month <= 10 ? s.summer : 0);
  const H = ((h - noon - lateBy) * 15) * RAD, f = s.lat * RAD, d = decl * RAD, y = Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H);
  return { alt: Math.asin(Math.max(-1, Math.min(1, y))) / RAD, x: -Math.cos(d) * Math.sin(H), y, z: Math.sin(f) * Math.cos(d) * Math.cos(H) - Math.cos(f) * Math.sin(d) };
}
const tilt = (day: number) => -23.4 * Math.cos(((day + 10) / 365) * 2 * Math.PI);
export const sunAt = (city: CityId, t: GameTime): Body => place(city, t, 0, tilt(yearDay(t)));
/** 0 new .. 0.5 full .. 1 new. Lunar New Year falls on a new moon and Chuseok on a full one, as they must. */
export const moonPhase = (t: GameTime): number => { const p = (yearDay(Math.floor(t / DAY) * DAY) - 39.6) / 29.53; return ((p % 1) + 1) % 1; };
export const moonAt = (city: CityId, t: GameTime): Body => place(city, t, moonPhase(t) * 24, tilt(yearDay(t) + moonPhase(t) * 365));
/** 0 full day .. 1 deep night, from the sun's height. */
export const darkness = (alt: number): number => { const k = Math.max(0, Math.min(1, (5 - alt) / 12)); return k * k * (3 - 2 * k); };
/** Hours of the day at which the sun crosses the horizon. */
export function sunTimes(city: CityId, t: GameTime): { rise: number; set: number } {
  const d = Math.floor(t / DAY) * DAY; let rise = 6, set = 19; for (let h = 2; h < 23.9; h += 1 / 30) { const a = sunAt(city, d + h * HOUR).alt, b = sunAt(city, d + (h + 1 / 30) * HOUR).alt; if (a < -0.8 && b >= -0.8) rise = h; if (a >= -0.8 && b < -0.8) set = h; } return { rise, set };
}
