import type { GistKind, Said } from '../contract';
import { spoken, type Syl } from './hangul';
import { LULLABY, THEME } from './songs';
import type { Voice } from './tract';

/** How a feeling changes a voice: higher, wider, slower, breathier. Multipliers, and roughness added. */
interface Colour { hz?: number; span?: number; pace?: number; breath?: number; bright?: number; rough?: number }
const KIND: Partial<Record<GistKind, Colour>> = {
  greet: { hz: 1.05, span: 1.2 }, love: { hz: 1.03, span: 1.25, breath: 1.5, pace: 0.9, bright: 0.8 }, praise: { hz: 1.1, span: 1.35, bright: 1.1 }, play: { hz: 1.07, span: 1.25, pace: 1.06, bright: 1.15 }, sorry: { hz: 0.95, span: 0.7, pace: 0.9, breath: 1.4, bright: 0.7 }, mean: { hz: 0.98, span: 1.3, pace: 1.05, bright: 1.4, breath: 0.6 }, stop: { hz: 1.06, span: 0.8, pace: 1.12, bright: 1.4, breath: 0.6 }, refuse: { hz: 1.02, span: 1.2, bright: 1.2 }, call: { hz: 1.06, span: 1.15 }, help: { hz: 1.12, span: 1.2, pace: 1.1 }, tattle: { hz: 1.08, span: 1.25, pace: 1.06 }, thank: { hz: 1.03, span: 1.15, breath: 1.2 }, ask_what: { span: 1.15 }, bye: { hz: 1.04, span: 1.2 },
};
const SOUND: [RegExp, Colour][] = [[/으앙|엉엉|흑흑|훌쩍|응애|아야/, { hz: 1.18, span: 1.7, pace: 0.75, rough: 0.35, bright: 1.2 }], [/하하|히히|헤헤|호호|까르르|키키|깔깔/, { hz: 1.16, span: 1.5, pace: 1.2, breath: 1.7 }], [/크아앙|크앙|어흥/, { hz: 0.72, span: 1.2, pace: 0.7, rough: 0.6, bright: 1.4 }], [/하암|아함|으음…|졸려/, { hz: 0.9, span: 1.1, pace: 0.7, breath: 1.7, bright: 0.6 }], [/우와|와아|만세|야호|신난다|짜잔/, { hz: 1.13, span: 1.6, bright: 1.25 }], [/무서|괜찮아|호[~,]|안아 줄/, { hz: 0.98, pace: 0.88, breath: 1.4, bright: 0.75 }], [/흥|칫|치,|삐졌/, { hz: 1.03, span: 1.4, bright: 1.3 }], [/아이고/, { span: 1.35, pace: 0.94 }]];
export function coloured(v: Voice, s: Pick<Said, 'text' | 'gist'>): Voice {
  const c: Colour = { ...(KIND[s.gist.kind] ?? {}), ...(SOUND.find(x => x[0].test(s.text))?.[1] ?? {}) }, cap = (x: number) => Math.max(0, Math.min(1, x));
  return { ...v, hz: v.hz * (c.hz ?? 1), span: v.span * (c.span ?? 1), pace: v.pace * (c.pace ?? 1), breath: cap(v.breath * (c.breath ?? 1)), bright: cap(v.bright * (c.bright ?? 1)), rough: cap(v.rough + (c.rough ?? 0)) };
}

/** Lines that are sung or chanted, never merely said: semitones from the singer's middle, and beats. */
type Notes = [number, number][];
const BIRTHDAY: Notes[] = [[[-5, 0.75], [-5, 0.25], [-3, 1], [-5, 1], [0, 1], [-1, 0.7], [-1, 1.3]], [[-5, 0.75], [-5, 0.25], [-3, 1], [-5, 1], [2, 1], [0, 0.7], [0, 1.3]], [[5, 0.75], [5, 0.25], [4, 1], [0, 1], [2, 1], [0, 0.7], [0, 1.3]]];
const CHANT = [3, 3, 0, 3, 3, 3, 0, 0];
export function tuned(text: string): { syl: Syl[]; notes: Notes; beat: number; /** Sung in C, with the music box of src/kid/self. */ inC?: boolean } | null {
  const syl = spoken(text), n = syl.length; if (!n) return null;
  if (/^자장자장/.test(text)) { const l = LULLABY.lines, all = [...l[0].notes, ...l[1].notes]; return { syl, notes: syl.map((_, i) => all[i % all.length]), beat: 0.4 }; }
  if (/생일 축하합니다/.test(text)) { // Two phrases to a breath; the name takes as many notes as it needs.
    const notes: Notes = []; let k = 0, i = 0; const dear = /사랑하는/.test(text); while (i < n) { const at = syl[i].at, rest = text.slice(at); if (rest.startsWith('생일 축하합니다')) { notes.push(...(dear ? BIRTHDAY[2] : BIRTHDAY[k++ % 2])); i += 7; } else if (rest.startsWith('사랑하는')) { notes.push([-5, 0.75], [-5, 0.25], [7, 1], [4, 1]); i += 4; } else { const left = syl.findIndex((x, j) => j >= i && text.startsWith('생일', x.at)), m = (left < 0 ? n : left) - i; for (let j = 0; j < m; j++) notes.push([j === 0 ? 0 : j === 1 ? -1 : -3, j < 2 ? 1 : 2 / (m - 2)]); i += m; } } return { syl, notes, beat: 0.47, inC: true };
  }
  if (/♪/.test(text)) { const t = [...THEME.A.tune, ...THEME.B.tune], five = [0, 2, 4, 7, 9]; return { syl, notes: syl.map((x, i) => [five[t[i % t.length][0] % 5] + (t[i % t.length][0] > 4 ? 12 : 0) - 4, x.end ? 1.8 : syl[i + 1]?.head ? 1.2 : 0.8]), beat: 0.27 }; }
  if (/^무궁화 꽃이 피었습니다!?$|^꼭꼭 숨어라|^못 찾겠다,? 꾀꼬리/.test(text)) return { syl, notes: syl.map((x, i) => [CHANT[i % 8], x.end ? 1.5 : 1]), beat: 0.24 };
  return null;
}
export const sing = (t: NonNullable<ReturnType<typeof tuned>>, tonic: number): Syl[] => t.syl.map((x, i) => ({ ...x, end: '', hz: tonic * 2 ** (t.notes[i][0] / 12), dur: t.notes[i][1] * t.beat }));
