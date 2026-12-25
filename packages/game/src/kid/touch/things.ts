import type { ItemType, LocalText } from '../../core';

export const T = (text: string, en: string): LocalText => ({ text, en });
/** How a thing falls, rolls and sounds. Sizes in metres, half extents. */
export interface Body { shape: 'ball' | 'box' | 'flat' | 'car' | 'soft'; r: number; h: number; /** Share of the speed kept by a bounce. */ bounce: number; /** Speed lost per second on the floor. */ drag: number; /** Kilograms, about. */ kg: number; sound: 'soft' | 'wood' | 'hollow' | 'paper' | 'glass' }
type Row = [id: string, concept: ItemType['concept'], text: string, en: string, body: Body, tags?: string[]];
const B = (shape: Body['shape'], r: number, h: number, bounce: number, drag: number, kg: number, sound: Body['sound']): Body => ({ shape, r, h, bounce, drag, kg, sound });

/** The things of a childhood that the town's shops do not sell. */
const ROWS: Row[] = [
  ['kid.ball', 'item.ball', '공', 'the ball', B('ball', 0.11, 0.22, 0.74, 0.55, 0.25, 'hollow'), ['toy', 'round']],
  ['kid.block', 'item.block', '블록', 'the block', B('box', 0.045, 0.09, 0.18, 7, 0.1, 'wood'), ['toy']],
  ['kid.rex', 'item.dinosaur', '공룡', 'the dinosaur', B('box', 0.09, 0.2, 0.25, 6, 0.3, 'wood'), ['toy']],
  ['kid.car', 'item.toy_car', '자동차', 'the toy car', B('car', 0.09, 0.1, 0.15, 0.8, 0.3, 'wood'), ['toy']],
  ['kid.bear', 'item.doll', '곰 인형', 'the teddy bear', B('soft', 0.12, 0.3, 0.1, 9, 0.2, 'soft'), ['toy']],
  ['kid.book', 'item.book', '그림책', 'the picture book', B('flat', 0.13, 0.025, 0.05, 8, 0.4, 'paper'), ['book']],
  ['kid.sketchbook', 'item.sketchbook', '스케치북', 'the sketchbook', B('flat', 0.17, 0.02, 0.05, 8, 0.4, 'paper'), ['draw']],
  ['kid.crayons', 'item.crayon', '크레용', 'the crayons', B('flat', 0.08, 0.03, 0.05, 8, 0.2, 'paper'), ['draw']],
  ['kid.drawing', 'item.drawing', '그림', 'the drawing', B('flat', 0.13, 0.004, 0, 9, 0.02, 'paper'), ['paper']],
  ['kid.cup', 'item.cup', '컵', 'the cup', B('box', 0.04, 0.09, 0.2, 4, 0.1, 'glass'), ['cup']],
  ['kid.milk', 'drink.milk', '우유', 'the milk', B('box', 0.045, 0.2, 0.1, 7, 0.9, 'paper'), ['jug']],
  ['kid.water', 'drink.water', '물통', 'the water jug', B('box', 0.05, 0.22, 0.1, 6, 0.9, 'hollow'), ['jug']],
  ['kid.box', 'item.box', '종이 상자', 'the cardboard box', B('box', 0.33, 0.74, 0.02, 9, 0.8, 'paper'), ['big']],
  ['kid.kite', 'item.kite', '연', 'the kite', B('flat', 0.3, 0.02, 0, 8, 0.1, 'paper'), ['toy', 'kite']],
  ['kid.bike', 'item.bicycle', '자전거', 'the bicycle', B('box', 0.3, 0.62, 0, 9, 9, 'wood'), ['big', 'ride']],
  ['kid.acorn', 'item.acorn', '도토리', 'an acorn', B('ball', 0.018, 0.03, 0.3, 3, 0.01, 'wood'), ['found']],
  ['kid.stone', 'item.stone', '돌멩이', 'a pebble', B('ball', 0.03, 0.045, 0.2, 5, 0.1, 'wood'), ['found']],
  ['kid.stick', 'item.stick', '나뭇가지', 'a stick', B('flat', 0.17, 0.02, 0.1, 7, 0.1, 'wood'), ['found']],
  ['kid.dandelion', 'item.flower', '민들레', 'a dandelion', B('flat', 0.05, 0.02, 0, 9, 0.01, 'soft'), ['found', 'flower']],
];
const BODY = new Map(ROWS.map(r => [r[0], r[4]]));
export const TYPES: ItemType[] = ROWS.map(([id, concept, text, en, b, tags = []]) => ({ id, concept, name: T(text, en), price: 0, unit: 'piece', size: [b.r * 2, b.h, b.r * 2], tags: ['kid', ...tags] }));
/** Anything else falls as the small box its size says it is. */
export const bodyOf = (t: ItemType): Body => BODY.get(t.id) ?? (/orange|tangerine|apple|egg|persimmon|onion|potato/.test(t.concept) ? B('ball', 0.035, 0.07, 0.25, 2.5, 0.15, 'soft') : /^wear\./.test(t.id) ? B('flat', 0.15, 0.05, 0, 9, 0.3, 'soft') : B('box', Math.min(0.16, t.size[0] / 2), Math.min(0.24, t.size[1]), 0.12, 7, 0.3, t.concept.startsWith('drink') ? 'glass' : 'soft'));
export const BLOCKS = ['red', 'yellow', 'blue', 'green', 'wood'] as const;
/** What can be in a cup, and how one says it. */
export const DRINKS: Record<string, LocalText & { color: number }> = { milk: { ...T('우유', 'milk'), color: 0xfbf7ea }, water: { ...T('물', 'water'), color: 0xa9d4dc } };

// ---------- the little words behind a noun ----------
const last = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 ? c % 28 : 0; };
export const eul = (w: string) => `${w}${last(w) ? '을' : '를'}`, iga = (w: string) => `${w}${last(w) ? '이' : '가'}`, iya = (w: string) => `${w}${last(w) ? '이야' : '야'}`, ieyo = (w: string) => `${w}${last(w) ? '이에요' : '예요'}`, iji = (w: string) => `${w}${last(w) ? '이지' : '지'}`, ijana = (w: string) => `${w}${last(w) ? '이잖아' : '잖아'}`, guna = (w: string) => `${w}${last(w) ? '이구나' : '구나'}`;
export const bare = (en: string) => en.replace(/^(the|an?) /, '');
