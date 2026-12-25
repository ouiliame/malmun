import type { GameTime } from './contracts/base';

/** The calendar: every month is one lived week, Monday to Sunday, so a season is 21 days and a year 84.
 *  The seven days carry real dates spread over the month, and holidays fall on their real date. */
export const STEP_HZ = 20, STEP_DT = 1 / STEP_HZ;
export const MINUTE = 60, HOUR = 3600, DAY = 86400, WEEK = 7 * DAY, MONTH = WEEK, YEAR = 84 * DAY;
/** City seconds per real second. Living: a day lasts 2 h 24 min if nothing is skipped; sleep, shifts and rides are skipped. */
export const RATE = { live: 10, talk: 1, skip: 1200 } as const;

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export interface CityDate { year: number; month: number; /** Printed date. */ date: number; /** 0 Monday .. 6 Sunday. */ weekday: number; day: number; hour: number; minute: number; hours: number; season: Season }
const DATES = [1, 6, 10, 14, 19, 23, 28];
export interface Holiday { month: number; weekday: number; date: number; id: string; ko?: string; fr?: string; en: string }
export const HOLIDAYS: Record<'yunpo' | 'clervanne', Holiday[]> = {
  yunpo: [
    { month: 1, weekday: 0, date: 1, id: 'newyear', ko: '새해 첫날', en: 'New Year’s Day' },
    { month: 2, weekday: 2, date: 10, id: 'seollal', ko: '설날', en: 'Lunar New Year' },
    { month: 3, weekday: 0, date: 1, id: 'samiljeol', ko: '삼일절', en: 'Independence Movement Day' },
    { month: 5, weekday: 1, date: 5, id: 'children', ko: '어린이날', en: 'Children’s Day' },
    { month: 5, weekday: 2, date: 8, id: 'parents', ko: '어버이날', en: 'Parents’ Day' },
    { month: 8, weekday: 3, date: 15, id: 'liberation', ko: '광복절', en: 'Liberation Day' },
    { month: 9, weekday: 4, date: 20, id: 'chuseok', ko: '추석', en: 'Chuseok, the autumn harvest festival' },
    { month: 10, weekday: 2, date: 9, id: 'hangeul', ko: '한글날', en: 'Hangul Day' },
    { month: 12, weekday: 5, date: 25, id: 'christmas', ko: '성탄절', en: 'Christmas' },
  ],
  clervanne: [
    { month: 1, weekday: 0, date: 1, id: 'newyear', fr: 'jour de l’An', en: 'New Year’s Day' },
    { month: 2, weekday: 0, date: 2, id: 'chandeleur', fr: 'la Chandeleur', en: 'Candlemas, the day for crêpes' },
    { month: 5, weekday: 0, date: 1, id: 'labour', fr: 'fête du Travail', en: 'Labour Day' },
    { month: 5, weekday: 2, date: 8, id: 'victory', fr: '8 mai 1945', en: 'Victory Day' },
    { month: 6, weekday: 5, date: 21, id: 'musique', fr: 'fête de la Musique', en: 'Music Day' },
    { month: 7, weekday: 3, date: 14, id: 'quatorze', fr: 'fête nationale', en: 'Bastille Day' },
    { month: 8, weekday: 3, date: 15, id: 'assomption', fr: 'l’Assomption', en: 'Assumption' },
    { month: 11, weekday: 0, date: 1, id: 'toussaint', fr: 'la Toussaint', en: 'All Saints’ Day' },
    { month: 11, weekday: 2, date: 11, id: 'armistice', fr: 'l’Armistice', en: 'Armistice Day' },
    { month: 12, weekday: 5, date: 25, id: 'noel', fr: 'Noël', en: 'Christmas' },
  ],
};
export function holidayOn(t: GameTime, city: 'yunpo' | 'clervanne'): Holiday | null {
  const d = Math.floor(t / DAY), wd = mod(d, 7), m = Math.floor(mod(d, 84) / 7) + 1;
  return HOLIDAYS[city].find(h => h.month === m && h.weekday === wd) ?? null;
}
export function dateOf(t: GameTime, city?: 'yunpo' | 'clervanne'): CityDate {
  const day = Math.floor(t / DAY), s = t - day * DAY, inYear = mod(day, 84), month = Math.floor(inYear / 7) + 1, weekday = inYear % 7;
  return {
    year: Math.floor(day / 84) + 1, month, weekday, day, date: (city && holidayOn(t, city)?.date) || DATES[weekday],
    hour: Math.floor(s / HOUR), minute: Math.floor((s % HOUR) / 60), hours: s / HOUR,
    season: month < 3 || month === 12 ? 'winter' : month < 6 ? 'spring' : month < 9 ? 'summer' : 'autumn',
  };
}
/** at(1, 3, 0, 8.5) is year 1, March, Monday, 08:30. */
export const at = (year: number, month: number, weekday: number, hours = 0): GameTime => ((year - 1) * 84 + (month - 1) * 7 + weekday) * DAY + hours * HOUR;
/** Next moment with this hour of the day, strictly after t. */
export function nextAt(t: GameTime, hours: number): GameTime { const d = Math.floor(t / DAY) * DAY + hours * HOUR; return d > t ? d : d + DAY; }
/** Is `t` inside weekly hours? Closing may pass midnight. */
export function isOpen(hours: ([number, number] | null)[] | undefined, t: GameTime): boolean {
  if (!hours) return true;
  const { weekday, hours: h } = dateOf(t), a = hours[weekday], y = hours[(weekday + 6) % 7];
  return !!(a && h >= a[0] && h < a[1]) || !!(y && y[1] > 24 && h < y[1] - 24);
}
const mod = (a: number, b: number) => ((a % b) + b) % b;
