import type { View } from '../../core';
import { makeCrowd } from './crowd';
import { drawPortrait } from './portrait';
/** People as seen: one skeleton, clothes in layers, faces drawn on the skin, everyone in the same few draw calls. */
const view: View = { id: 'bodies', setup(v) { const crowd = makeCrowd(v); v.provide('people', { object: crowd.object, portrait: (p, size) => drawPortrait(p, size, v.sim, crowd.mood(p.id)) }); Object.assign(globalThis, { crowd }); v.frame(crowd.frame, 40); } };
export default view;
