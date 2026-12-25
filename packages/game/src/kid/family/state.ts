import type { SceneId } from '../contract';

export type Kin = 'mother' | 'father' | 'grandmother' | 'sibling';
export const KIN: Kin[] = ['mother', 'father', 'grandmother', 'sibling'];
/** What kind of day the family is having. Nobody announces it; one hears it in how they speak, who cooks and what is on the table. */
export type Theme = 'plain' | 'tiff' | 'knee' | 'late' | 'short_night' | 'gaon_ill' | 'birthday' | 'sunday';
export interface Dish { id: string; text: string; en: string; left: number; kind: 'bowl' | 'soup' | 'plate' | 'cup'; color: number; veg?: boolean }
export interface Table { meal: 'breakfast' | 'dinner'; dishes: Dish[]; milk: number; spilt: number }
export interface Garment { id: 'yellow' | 'blue'; text: string; en: string; color: number }
/** A line waiting its turn, spoken by one of the family. */
export interface Spoken { by: Kin; text: string; en: string; loud?: 'whisper' | 'talk' | 'shout'; to?: string; wait?: number; gesture?: string }
export interface State {
  theme: Theme; day: number; mood: Record<Kin, number>; tired: Record<Kin, number>;
  table: Table | null; clothes: Garment[] | null; shoes: 'out' | 'odd' | 'on'; bath: { on: boolean; foam: number; warm: boolean } | null; story: { book: string; page: number; turn: string } | null;
  /** What the father said he would bring home. */ promise: { type: string; text: string; en: string } | null;
  /** What the child said it wanted to do tomorrow, and on which day that was said. */ wish: { text: string; day: number; plan: 'sea' | 'play' | 'friend' | 'hotteok' | 'hide'; by: 'mother' | 'father' | 'grandmother'; friend?: string } | null;
  /** Mouthfuls still being bargained over. */ deal: number; vegToday: boolean; vegHidden: boolean;
  turns: Record<string, number>; queue: Spoken[]; gapUntil: number;
  stage: { scene: SceneId | null; i: number; phase: 'start' | 'saying' | 'waiting' | 'replying'; at: number; tries: number };
  calls: number; next: number; chatted: string[]; chatAt: number; asked: number; cross: boolean; home: boolean; leaving: boolean; fatherIn: boolean; /** How often they have called; from the third time somebody comes for the child. */ called: number; /** When something was last put into the child's hands. */ gaveAt: number;
  /** Lifted up and taken there, when calling was no use. */ carry: { who: Kin; to: 'tub' | 'bed'; until: number; up?: boolean } | null; /** When she goes back to her own bowl. */ release: number; outIn: boolean; /** Out for a walk with one of them, to wherever the child leads. */ out: { who: Kin; until: number } | null; /** On the way to the toilet by the hand. */ led: { x: number; y: number; z: number; until: number } | null;
  /** What is being made on the kitchen floor: 0 dough, 1 filling, 2 a filled ball, 3 flat in the pan, 4 golden. */ dough: { x: number; y: number; z: number; step: number } | null;
  /** The zip is the child's own business. */ zip: boolean;
}
export const fresh = (): State => ({ theme: 'plain', day: 0, mood: { mother: 0.72, father: 0.7, grandmother: 0.8, sibling: 0.8 }, tired: { mother: 0.3, father: 0.3, grandmother: 0.3, sibling: 0.1 }, table: null, clothes: null, shoes: 'out', bath: null, story: null, promise: null, wish: null, deal: 0, vegToday: false, vegHidden: false, turns: {}, queue: [], gapUntil: 0, stage: { scene: null, i: 0, phase: 'start', at: 0, tries: 0 }, calls: 0, next: 0, chatted: [], chatAt: 0, asked: 0, cross: false, home: true, leaving: false, fatherIn: true, called: 0, gaveAt: -9999, carry: null, release: 0, outIn: true, out: null, led: null, dough: null, zip: false });

/** The first week is told in this order; afterwards by chance, and never the same twice running. */
const FIRST: Theme[] = ['plain', 'tiff', 'knee', 'late'], LATER: Theme[] = ['plain', 'short_night', 'tiff', 'knee', 'late', 'gaon_ill', 'plain'];
export function themeOf(day: number, weekday: number, birthday: boolean, was: Theme, roll: number): Theme {
  if (birthday) return 'birthday'; if (weekday > 4) return 'sunday'; if (day <= FIRST.length) return FIRST[day - 1];
  const l = LATER.filter(t => t !== was); return l[Math.floor(roll * l.length) % l.length];
}
/** How everybody got up that morning. Yesterday's mood is carried over by half. */
export function morning(s: State, theme: Theme): void {
  const M: Record<Theme, Partial<Record<Kin, [number, number]>>> = { plain: {}, sunday: { father: [0.85, 0.15], mother: [0.8, 0.2] }, birthday: { mother: [0.9, 0.2], father: [0.85, 0.2], grandmother: [0.95, 0.2] }, tiff: { mother: [0.42, 0.45], father: [0.45, 0.35] }, knee: { grandmother: [0.48, 0.7] }, late: { mother: [0.5, 0.5], father: [0.55, 0.5] }, short_night: { mother: [0.38, 0.9], father: [0.55, 0.65], sibling: [0.5, 0.5] }, gaon_ill: { mother: [0.42, 0.7], sibling: [0.3, 0.9], grandmother: [0.55, 0.4] } };
  for (const k of KIN) { const [m, t] = M[theme][k] ?? [0.72, 0.28]; s.mood[k] = s.mood[k] * 0.35 + m * 0.65; s.tired[k] = t; }
}
const D = (id: string, text: string, en: string, kind: Dish['kind'], color: number, veg = false): Dish => ({ id, text, en, left: 1, kind, color, ...(veg ? { veg } : {}) });
const RICE = () => D('rice', '밥', 'rice', 'bowl', 0xfbf6e9), KIMCHI = () => D('kimchi', '김치', 'kimchi', 'plate', 0xc8452c, true), EGG = () => D('egg', '계란말이', 'rolled omelette', 'plate', 0xf0c14b);
export const VEG: [string, string, string, number][] = [['spinach', '시금치', 'spinach', 0x3f7a45], ['carrot', '당근', 'carrot', 0xe07b2f], ['beans', '콩', 'beans', 0x5a4632], ['bean_sprouts', '콩나물', 'bean sprouts', 0xe9dfa8], ['mushroom', '버섯', 'mushrooms', 0x9c8468]];
export const vegOf = (day: number): Dish => { const [i, t, e, c] = VEG[(day - 1) % VEG.length]; return D(i, t, e, 'plate', c, true); };
export function lay(meal: Table['meal'], theme: Theme, day: number, hidden: boolean): Table {
  if (meal === 'breakfast') {
    const soup = theme === 'birthday' ? D('soup', '미역국', 'seaweed soup', 'soup', 0x3d5a44) : theme === 'gaon_ill' ? D('porridge', '죽', 'rice porridge', 'bowl', 0xf4ecd6) : D('soup', '계란국', 'egg soup', 'soup', 0xe8cf86);
    const main = theme === 'late' ? [D('rolls', '김에 싼 밥', 'rice in seaweed', 'plate', 0x2b3a33)] : theme === 'short_night' ? [D('toast', '탄 토스트', 'burnt toast', 'plate', 0x6b4a2c), D('egg', '계란프라이', 'fried egg', 'plate', 0xf6d873)] : [RICE(), soup, EGG(), KIMCHI()];
    return { meal, dishes: main, milk: 0, spilt: 0 };
  }
  const stew = day % 2 ? D('stew', '된장찌개', 'soybean stew', 'soup', 0xa8733a) : D('fish', '생선', 'fish', 'plate', 0xc9a27a), veg = hidden ? { ...D('egg', '계란말이', 'rolled omelette', 'plate', 0xe6b94c, true) } : vegOf(day);
  return { meal, dishes: [RICE(), stew, veg, KIMCHI(), ...(theme === 'birthday' ? [D('cake', '케이크', 'cake', 'plate', 0xf4d9d4)] : [])], milk: 0, spilt: 0 };
}
