import type { Json } from '../../core';
import { kidModule } from '../contract';
import { bus } from './bus';
import { finds } from './finds';
import { folk, makeFolk } from './folk';
import { concepts, items } from './goods';
import { built } from './ground';
import { Town } from './kit';
import { kin } from './kin';
import { lead } from './lead';
import { neighbour } from './neighbour';
import { plant } from './plant';
import { rides, type Moving } from './rides';
import { search } from './search';
import { road } from './road';
import { shelves } from './shelves';
import { shop } from './shop';
import { walks } from './walks';

/** The quarter from one metre up: the grandfather next door, the shop, a playground, the market, the sea, the doctor, a roof, a hole in a fence, a seed in a pot, and whoever comes looking for you. */
export default kidModule({ id: 'kid.town', setup(reg) {
  const t = new Town(reg), moving: Moving = { ride: null, swing: [0, 0], seesaw: -0.42, horse: 0, spin: 0, spinning: 0, rings: [], stone: null, ball: 0, sand: { step: 0, castles: 0, flat: 0 }, square: 0 };
  reg.items(items); reg.concepts(concepts); reg.service('outside', { moving, town: t, built: () => built(t), way: () => (t.st.way && reg.sim.now < t.st.way.until ? t.st.way : null) });
  reg.system({ id: 'kid.town', order: 443, init() { const p = built(t).platform; makeFolk(t); t.begin(); neighbour(t); plant(t); shop(t); shelves(t); folk(t, { x: p.x - Math.cos(p.yaw) * 0.55, z: p.z + Math.sin(p.yaw) * 0.55, y: p.y, yaw: p.yaw + 0.5 }); search(t); walks(t); kin(t); road(t); bus(t); rides(t, moving); finds(t); lead(t); },
    step(s) { if (s.tick % 5 === 0) t.step(); const w = t.st.way; if (w && s.tick % 40 === 0 && t.gap(w.points[w.points.length - 1]) < 8) t.st.way = null; },
    save: (): Json => t.save(), load(d) { t.load(d); moving.ride = null; } });
} });
