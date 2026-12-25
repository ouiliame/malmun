import type { LocalText } from '../../core';
import type { Command } from '../../input';
/** What each command is for, in words short enough to stand beside a button. */
export const MEANS: Partial<Record<Command, LocalText>> = {
  act: { text: '하기', en: 'Do it' }, other: { text: '다른 것, 폴짝', en: 'Do the other thing, hop' }, back: { text: '내려놓기, 앉기', en: 'Put down, sit, go back' }, body: { text: '몸짓', en: 'Wave, bow, point' }, speak: { text: '말하기', en: 'Say something' }, look: { text: '둘러보기', en: 'Look round, choose' }, english: { text: '영어', en: 'English on or off' }, whisper: { text: '살금살금, 작게', en: 'Tiptoe, whisper' }, shout: { text: '달리기, 크게', en: 'Run, shout' },
  day: { text: '오늘', en: 'Your day' }, menu: { text: '메뉴', en: 'Menu' }, centre: { text: '앞 보기', en: 'Look ahead' }, yes: { text: '응!', en: 'Yes' }, no: { text: '싫어', en: 'No' }, this: { text: '이거 뭐야?', en: 'What’s this?' }, mum: { text: '엄마!', en: 'Mum!' },
};
/** Where each button is on the drawing (0..640 by 0..400), and where its words stand: side, and height. */
export const PLACE: { b: number; x: number; y: number; side: 'l' | 'r'; row: number }[] = [
  { b: 6, x: 176, y: 44, side: 'l', row: 0 }, { b: 4, x: 176, y: 78, side: 'l', row: 1 }, { b: 8, x: 283, y: 158, side: 'l', row: 2 }, { b: 10, x: 186, y: 158, side: 'l', row: 3 }, { b: 12, x: 250, y: 214, side: 'l', row: 4 }, { b: 14, x: 227, y: 238, side: 'l', row: 5 }, { b: 13, x: 250, y: 262, side: 'l', row: 6 }, { b: 15, x: 273, y: 238, side: 'l', row: 7 },
  { b: 7, x: 464, y: 44, side: 'r', row: 0 }, { b: 5, x: 464, y: 78, side: 'r', row: 1 }, { b: 9, x: 357, y: 158, side: 'r', row: 2 }, { b: 3, x: 454, y: 126, side: 'r', row: 3 }, { b: 1, x: 486, y: 158, side: 'r', row: 4 }, { b: 2, x: 422, y: 158, side: 'r', row: 5 }, { b: 0, x: 454, y: 190, side: 'r', row: 6 }, { b: 11, x: 390, y: 238, side: 'r', row: 7 },
];
/** A controller cut from the same dark paper as the words. */
export const drawing = (print: (b: number) => string): string => `<svg viewBox="96 20 448 340" aria-hidden="true"><path d="M150 66c4-22 18-34 36-34s30 8 34 20zM490 66c-4-22-18-34-36-34s-30 8-34 20z" fill="#0f2529"/><path d="M196 76c30-14 60-10 78-4h92c18-6 48-10 78 4 40 18 62 76 78 146 12 54 8 108-22 118-34 12-58-34-88-66-10-10-22-14-36-14H264c-14 0-26 4-36 14-30 32-54 78-88 66-30-10-34-64-22-118 16-70 38-128 78-146z" fill="var(--ink)"/>
  <g fill="#0f2529"><circle cx="186" cy="158" r="35"/><circle cx="390" cy="238" r="35"/><path d="M238 202h24v24h24v24h-24v24h-24v-24h-24v-24h24z"/></g><g fill="#2c5057"><circle cx="186" cy="158" r="25"/><circle cx="390" cy="238" r="25"/></g><g stroke="#fff6df" stroke-width="2" fill="none" opacity=".45"><circle cx="186" cy="158" r="17"/><circle cx="390" cy="238" r="17"/></g>
  <g font-weight="800" font-size="19" text-anchor="middle" fill="#fff6df"><circle cx="454" cy="126" r="17" fill="#e3a92b"/><circle cx="486" cy="158" r="17" fill="#b8342a"/><circle cx="422" cy="158" r="17" fill="#2a62a8"/><circle cx="454" cy="190" r="17" fill="#2f7a3d"/><text x="454" y="133" fill="#17353a">${print(3)}</text><text x="486" y="165">${print(1)}</text><text x="422" y="165">${print(2)}</text><text x="454" y="197">${print(0)}</text></g>
  <g fill="#fff6df"><circle cx="283" cy="158" r="8"/><circle cx="357" cy="158" r="8"/></g><circle data-lit visibility="hidden" r="24" fill="none" stroke="var(--persimmon)" stroke-width="6"/></svg>`;
