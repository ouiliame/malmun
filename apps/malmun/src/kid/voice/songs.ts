import { Rng } from '../../core';
import type { SceneId } from '../contract';
import { spoken, type Syl } from './hangul';
/** One small tune goes through the whole childhood: a music box in the morning, a toy xylophone at kindergarten, a flute in the long afternoon, and at night the music box again, slower. */
export type Hand = 'box' | 'toy' | 'zither' | 'flute' | 'piano';
export interface Note { at: number; dur: number; midi: number; vol: number; hand: Hand }
const FIVE = [0, 2, 4, 7, 9], DIM = [0, 3, 5, 7, 10], deg = (scale: number[], d: number) => scale[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5);
type Line = { tune: [number, number][]; low: number[] };
/** [step of the five-note scale, beats]; and the root under each bar. */
const A: Line = { tune: [[3, 2], [2, 1], [3, 1], [4, 2], [3, 2], [2, 1], [1, 1], [2, 1], [3, 1], [1, 4]], low: [0, 9, 2, 7] }, B: Line = { tune: [[3, 2], [2, 1], [3, 1], [4, 1], [5, 1], [4, 1], [3, 1], [2, 1], [1, 1], [2, 1], [1, 1], [0, 4]], low: [0, 9, 7, 0] }, C: Line = { tune: [[4, 2], [5, 1], [4, 1], [3, 2], [2, 2], [1, 1], [2, 1], [3, 1], [2, 1], [1, 4]], low: [5, 0, 2, 7] };
export const THEME = { A, B, C };
interface Hour { hands: [Hand, Hand]; beat: number; key: number; form: string; swing: number; thin: number }
const HOURS: Record<SceneId, Hour> = {
  wake: { hands: ['box', 'zither'], beat: 0.56, key: 65, form: 'AB', swing: 0, thin: 0.1 }, breakfast: { hands: ['zither', 'zither'], beat: 0.5, key: 62, form: 'ABCB', swing: 0.04, thin: 0 }, dress: { hands: ['toy', 'zither'], beat: 0.44, key: 65, form: 'AB', swing: 0.06, thin: 0 }, walk_there: { hands: ['zither', 'piano'], beat: 0.43, key: 60, form: 'ABCB', swing: 0.07, thin: 0 }, gate: { hands: ['toy', 'piano'], beat: 0.46, key: 60, form: 'AB', swing: 0, thin: 0 }, circle: { hands: ['toy', 'piano'], beat: 0.44, key: 60, form: 'AB', swing: 0, thin: 0.1 }, play: { hands: ['toy', 'zither'], beat: 0.38, key: 67, form: 'ACB', swing: 0.05, thin: 0.1 }, lunch: { hands: ['toy', 'piano'], beat: 0.47, key: 62, form: 'AB', swing: 0.05, thin: 0.2 },
  nap: { hands: ['box', 'box'], beat: 0.86, key: 60, form: 'AB', swing: 0, thin: 0.35 }, outside: { hands: ['flute', 'zither'], beat: 0.42, key: 67, form: 'ACB', swing: 0.04, thin: 0 }, walk_home: { hands: ['flute', 'zither'], beat: 0.55, key: 62, form: 'ACB', swing: 0, thin: 0 }, free: { hands: ['flute', 'zither'], beat: 0.66, key: 60, form: 'ABCB', swing: 0, thin: 0.1 }, dinner: { hands: ['piano', 'piano'], beat: 0.62, key: 60, form: 'ABCB', swing: 0, thin: 0.05 }, bath: { hands: ['box', 'piano'], beat: 0.52, key: 65, form: 'AB', swing: 0.05, thin: 0.15 }, bed: { hands: ['box', 'piano'], beat: 0.92, key: 60, form: 'AB', swing: 0, thin: 0.25 }, night: { hands: ['box', 'box'], beat: 1.1, key: 57, form: 'B', swing: 0, thin: 0.4 },
};
/** The tune as this hour plays it. Never quite the same twice; low spirits take the thirds out of it. */
export function music(scene: SceneId, mood: number, seed: string): { notes: Note[]; seconds: number } {
  const h = HOURS[scene], r = Rng.of(`kid/${seed}`), scale = mood < 0.32 ? DIM : FIVE, notes: Note[] = [], up = h.hands[0] === 'box' ? 12 : h.hands[0] === 'toy' ? 12 : 0; let t = 0.05;
  for (const l of h.form) { const { tune, low } = THEME[l as 'A']; let q = t; tune.forEach(([d, n], i) => { const strong = n >= 2 || i === 0; if (strong || !r.chance(h.thin)) { const at = q + (n < 2 && i % 2 ? h.swing : 0) + r.range(0, 0.012); notes.push({ at, dur: n * h.beat, midi: h.key + up + deg(scale, d), vol: (strong ? 0.6 : 0.46) * r.range(0.9, 1.05), hand: h.hands[0] }); if (n === 1 && r.chance(0.12)) notes.push({ at: at - 0.09, dur: 0.1, midi: h.key + up + deg(scale, d + 1), vol: 0.25, hand: h.hands[0] }); } q += n * h.beat; });
    low.forEach((root, bar) => { const at = t + bar * 4 * h.beat, k = h.key - 12, third = [2, 9].includes(root) ? 3 : 4; notes.push({ at, dur: 2 * h.beat, midi: k + (root > 5 ? root - 12 : root), vol: 0.36, hand: h.hands[1] }); if (!r.chance(h.thin * 1.6)) notes.push({ at: at + 2 * h.beat, dur: h.beat, midi: k + root + 7 - (root > 5 ? 12 : 0), vol: 0.2, hand: h.hands[1] }); if (h.beat < 0.7) for (const [b, n] of [[1, 12], [3, 12 + (scale === DIM ? 3 : third)]]) if (r.chance(0.75 - h.thin)) notes.push({ at: at + b * h.beat + h.swing, dur: h.beat, midi: k + root + n - (root > 5 ? 12 : 0), vol: 0.14, hand: h.hands[1] }); });
    t = q + (l === 'B' ? h.beat : 0);
  }
  return { notes: notes.filter(n => n.at >= 0).sort((a, b) => a.at - b.at), seconds: t + 2.5 };
}

export interface Song { id: string; beat: number; lines: { text: string; en: string; notes: [number, number][] }[] }
/** 자장가, as grandmothers have always half sung it. The words are traditional. */
export const LULLABY: Song = { id: 'lullaby', beat: 0.56, lines: [
  { text: '자장자장 우리 아기', en: 'Hush-a-bye, our little one', notes: [[0, 1], [-3, 1], [0, 1], [-3, 1], [0, 1], [2, 1], [0, 1], [-3, 2]] }, { text: '잘도 잔다 우리 아기', en: 'How soundly our little one sleeps', notes: [[2, 1], [2, 1], [0, 1], [0, 1], [-3, 1], [0, 1], [-3, 1], [-5, 2]] },
  { text: '꼬꼬닭아 우지 마라', en: 'Little hen, don’t you cry', notes: [[0, 1], [0, 1], [2, 1], [4, 1], [2, 1], [0, 1], [-3, 1], [0, 2]] }, { text: '멍멍개야 짖지 마라', en: 'Little dog, don’t you bark', notes: [[2, 1], [2, 1], [0, 1], [0, 1], [-3, 1], [0, 1], [-3, 1], [-5, 2]] }, { text: '우리 아기 잘도 잔다', en: 'Our little one sleeps so well', notes: [[0, 1], [-3, 1], [0, 1], [-3, 1], [0, 1], [0, 1], [-3, 1], [-5, 3]] },
] };
/** 도토리유치원's own morning song. */
export const ACORN: Song = { id: 'acorn', beat: 0.34, lines: [
  { text: '아침 해가 반짝', en: 'The morning sun goes twinkle', notes: [[7, 1], [4, 1], [7, 1], [4, 1], [9, 1.5], [7, 2.5]] }, { text: '도토리도 반짝', en: 'The acorns twinkle too', notes: [[4, 1], [2, 1], [4, 1], [7, 1], [4, 1.5], [2, 2.5]] }, { text: '손을 잡고 빙글', en: 'Hold hands and round we go', notes: [[7, 1], [4, 1], [7, 1], [9, 1], [12, 1.5], [9, 2.5]] }, { text: '우리 모두 방글', en: 'And all of us are smiling', notes: [[7, 1], [4, 1], [2, 1], [4, 1], [2, 1.5], [0, 2.5]] },
] };
/** Words and notes for one line, in a key that suits the singer. */
export function sung(line: Song['lines'][number], beat: number, tonic: number): Syl[] { return spoken(line.text).map((x, i) => { const [n, b] = line.notes[Math.min(i, line.notes.length - 1)]; return { ...x, end: '', hz: tonic * 2 ** (n / 12), dur: b * beat }; }); }
/** The theme through closed lips. */
export function hummed(l: 'A' | 'B' | 'C', beat: number, tonic: number): Syl[] { return THEME[l].tune.map(([d, n], i) => ({ on: i % 4 ? '' : 'h', v: 'eu', off: 'ng', head: !i, end: '', at: 0, hz: tonic * 2 ** ((deg(FIVE, d) - 7) / 12), dur: n * beat })); }
/** What children call to each other across a room. Heard as a noise, and in pieces. */
export const CHATTER = { kids: ['이거 봐!', '내 거야!', '나도 할래!', '여기 여기!', '아니야, 이렇게!', '기다려!', '빨리 와!', '우와!', '나 잡아 봐라!', '선생님!', '한 번만!', '같이 하자!', '이거 뭐야?', '내가 먼저야!', '하나, 둘, 셋!'], grown: ['아니, 그래서 어떻게 됐어?', '오늘 날씨 참 좋네요.', '그러게 말이에요.', '아이고, 웃겨 죽겠네.', '시장에 갈치 좋은 거 나왔더라고.', '네, 이따 뵐게요.', '애들은 벌써 다 컸지.', '밥은 먹었어?'] };
