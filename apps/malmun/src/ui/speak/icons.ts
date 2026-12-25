/** Line drawings for the eight kinds of word, on a 48 square, and an ear on a 24 square. Drawn with the needs' own pen. */
const L = (d: string) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`, S = (d: string) => `<path d="${d}" fill="currentColor"/>`;
export const ICONS: Record<string, string> = {
  food: S('M9 23h30c0 9-5 15-15 15S9 32 9 23z') + L('M18 17c-2-3 2-4 0-8M26 17c-2-3 2-4 0-8'), thing: L('M24 9a15 15 0 1 0 0 30 15 15 0 0 0 0-30zM10 20c9 5 19 5 28 0M24 9c-5 9-5 21 0 30'), place: L('M8 23 24 10l16 13M13 21v17h22V21') + S('M21 28h7v10h-7z'),
  heard: L('M16 20a9 9 0 1 1 17 4c-2 4-6 5-6 10 0 6-8 6-9 1M22 21a3.500 3.500 0 1 1 6 2') , do: L('M27 17l-6 9 7 5-2 9M21 26l-8 11M26 18l-9 1-4 6M28 19l5 5 6-1') + S('M30 7a4.400 4.400 0 1 1 0 8.800A4.400 4.400 0 0 1 30 7z'), ask: L('M16 18a8 8 0 1 1 12 7c-3 2-4 3-4 7') + S('M24 36.500a2.600 2.600 0 1 1 0 5.200 2.600 2.600 0 0 1 0-5.200z'),
  person: S('M17 11a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM33 19a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9zM6 39c0-8 4-13 11-13s11 5 11 13zM30 39c0-3-.6-5.500-1.600-7.600A9 9 0 0 1 33 30c5 0 8 3.500 8 9z'), me: L('M24 9a15 15 0 1 0 0 30 15 15 0 0 0 0-30zM17 28c4 5 10 5 14 0M18.500 19.500v1.500M29.500 19.500v1.500'),
  ear: '<path d="M7.500 10a4.700 4.700 0 1 1 8.800 2.300c-1 1.900-3 2.500-3 5 0 3.100-4 3.200-4.600.6M10.500 10.600a1.800 1.800 0 1 1 3.100 1.100" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
};
