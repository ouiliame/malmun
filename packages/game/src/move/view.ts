import type { View } from '../core';
import { fleet } from './view/fleet';
import { metro } from './view/metro';
import { panel } from './view/panel';
import { street } from './view/street';
/** Vehicles, road furniture, the underground, and everything on screen while riding. */
const view: View = { id: 'move', setup(v) { const cars = fleet(v); street(v); metro(v); panel(v, cars); } };
export default view;
