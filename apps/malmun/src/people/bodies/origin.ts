import type { PersonId, Sim } from '../../core';
/** Where someone's elders came from, when the society module is there to say. */
export function originOf(sim: Sim, who: PersonId): string | undefined { try { return (sim.service('town' as never) as { origin(w: PersonId): string }).origin(who); } catch { return undefined; } }
