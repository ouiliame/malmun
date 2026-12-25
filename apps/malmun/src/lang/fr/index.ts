import { defineModule } from '../../core';
import { french } from './service';
/** French: parsing, speaking, words, tu and vous. Runs headless. The rest of the city reaches it through sim.service('fr'). */
export default defineModule({ id: 'fr', setup(reg) { reg.service('fr', french(reg.sim)); } });
