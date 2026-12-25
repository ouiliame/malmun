import type { PropKind } from './dress';
/** Metres at which each thing is still drawn; 85 when absent. */
export const FAR: Partial<Record<PropKind, number>> = { pole: 190, lampKo: 230, lampFr: 170, ginkgo: 300, cherry: 300, pine: 230, plane: 300, poplar: 320, lime: 300, persimmon: 130, vine: 120, bush: 130, column: 170, kiosk: 170, parasol: 140, stallKo: 130, stallFr: 140, fountain: 160, shelter: 160, puff: 120, vending: 120, bollard: 70, reed: 90, laundry: 130 };
/** Trees nearer than this have every leaf. */
export const FINE = 28;
export const TREES = new Set<PropKind>(['ginkgo', 'cherry', 'plane', 'poplar', 'lime', 'persimmon', 'pine', 'vine', 'bush']);
