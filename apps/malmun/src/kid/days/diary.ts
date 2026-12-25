import type { Json, LocalText } from '../../core';
import { kidModule } from '../contract';

/** What a page is a picture of. Everything in it is something the crayons know how to draw (crayon.ts). */
export type Who = 'me' | 'mother' | 'father' | 'grandmother' | 'sibling' | 'teacher' | 'jiho' | 'seoa' | 'yuna' | 'doyun' | 'lin' | 'neighbour' | 'shopkeeper' | 'kong';
export type What = 'dino' | 'tooth' | 'magpie' | 'house' | 'school' | 'shop' | 'tree' | 'swing' | 'umbrella' | 'gimbap' | 'note' | 'tofu' | 'coin' | 'bed' | 'cup' | 'apple' | 'flag' | 'rope' | 'ball' | 'car' | 'book' | 'bread' | 'bath' | 'sea' | 'flower' | 'cake' | 'heart' | 'candy' | 'puddle' | 'question';
export interface Picture { sky: 'sun' | 'cloud' | 'rain' | 'dust' | 'moon' | 'room'; who: Who[]; what: What[]; /** How everybody in it looks. */ mood?: 'glad' | 'sad' | 'cross' | 'proud' }
/** Something that happened, as a five-year-old would write it that evening. */
export interface Moment { key: string; day: number; weight: number; text: string; en: string; pic: Picture; /** The child said this was the best of the day. */ chosen?: boolean; /** Already told at home: it is no longer news. */ told?: boolean }
export interface Page { day: number; date: LocalText; sky: Picture['sky']; pic: Picture; lines: LocalText[]; /** What there is to look forward to, in pencil at the foot. */ next: LocalText | null; age: number; /** Teeth lost by then: the self-portrait has them missing. */ gap: boolean; /** The day is not over. */ open: boolean }
export interface DiaryService {
  /** Remember this for tonight. The same key on the same day is kept once, at its heaviest. */ add(m: Omit<Moment, 'day'>): void;
  today(): Moment[]; /** All pages, oldest first; today's is last and still open. */ pages(): Page[];
  /** "Playing with Jiho was the best": that becomes the picture. */ choose(key: string): void;
  /** Something tomorrow holds. Asked when the page is shown. */ hope(id: string, fn: () => LocalText | null): void;
}
declare module '../../core/contracts/services' { interface ServiceMap { /** src/kid/days: the picture diary */ diary: DiaryService } }

const WD = ['월', '화', '수', '목', '금', '토', '일'], WE = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** 그림일기: one picture and a few squares of writing for each day lived. It is made of what the simulation says happened, never of what should have. */
export default kidModule({ id: 'kid.diary', setup(reg) {
  const { sim } = reg, hopes: (() => LocalText | null)[] = []; let kept: Moment[] = [], shut: Page[] = [];
  const days = () => sim.service('days'), skyNow = (): Picture['sky'] => { const w = sim.service('weather').at(Math.floor(sim.now / 86400) * 86400 + 15 * 3600); return w.rain > 0.1 ? 'rain' : w.sky === 'dust' ? 'dust' : w.cloud > 0.7 ? 'cloud' : 'sun'; };
  const order = (l: Moment[]) => [...l].sort((a, b) => Number(!!b.chosen) - Number(!!a.chosen) || b.weight - a.weight);
  function make(day: number, open: boolean): Page {
    const l = order(kept.filter(m => m.day === day)), best = l[0], now = sim.now - (days().day() - day) * 86400, wd = Math.floor(now / 86400) % 7, sky = skyNow();
    // Two or three sentences: the best thing, and what else there was.
    const lines = l.slice(0, best && best.text.length > 26 ? 2 : 3).map(m => ({ text: m.text, en: m.en }));
    return { day, date: { text: `${WD[wd]}요일`, en: WE[wd] }, sky, age: days().age(), gap: !!days().known('tooth.out'), open, pic: best?.pic ?? { sky, who: ['me', 'kong'], what: ['house'] }, lines: lines.length ? lines : [{ text: open ? '오늘은 아직…' : '오늘은 그냥 잤다.', en: open ? 'Today is not over yet…' : 'Today I just slept.' }], next: hopes.map(f => f()).find(h => h) ?? null };
  }
  const api: DiaryService = {
    add(m) { const day = days().day(), old = kept.find(k => k.day === day && k.key === m.key); if (!old) kept.push({ ...m, day }); else if (m.weight >= old.weight) Object.assign(old, m); },
    today: () => order(kept.filter(m => m.day === days().day())), pages: () => { const d = days().day(); return shut.some(p => p.day === d) ? shut : [...shut, make(d, true)]; }, choose(key) { for (const m of kept) if (m.day === days().day()) { if (m.key === key) m.chosen = true; else delete m.chosen; } }, hope: (_id, fn) => void hopes.push(fn),
  };
  reg.service('diary', api);
  // The page is shut at the end of the evening, before the clock turns the day.
  reg.on('kid.scene', e => { if (e.scene === 'night') shut = [...shut.filter(p => p.day !== days().day()), make(days().day(), false)]; if (e.scene === 'wake') kept = kept.filter(m => m.day >= days().day() - 1); });
  reg.system({ id: 'kid.diary', order: 452, save: () => ({ kept, shut }) as unknown as Json, load(d) { ({ kept, shut } = d as unknown as { kept: Moment[]; shut: Page[] }); } });
} });
