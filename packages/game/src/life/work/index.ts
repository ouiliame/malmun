import { defineModule, PLAYER, RATE, type Offer, type Registry } from '../../core';
import { goodsConcepts, itemTypes, SHELF, SELLS } from './goods';
import { setupHomes } from './homes';
import { setupJobs } from './jobs';
import { say } from './lines';
import { setupShift } from './shift';
import { setupBank, setupShop, setupTown } from './town';
import { setupTrade } from './trade';
import { asJson, type Box, type State } from './types';
export type * from './types';

/** Work and money: shops with stock, jobs done by hand and by ear, rooms to let, the bank, your own shop, and the town's daily round of wages and shopping. Headless. */
export default defineModule({ id: 'work', setup(reg: Registry) {
  const { sim } = reg, city = sim.city, rng = sim.rng.fork('work'), box: Box = { s: { stock: {}, bills: {}, regulars: {}, banned: {}, lease: null, openings: [], job: null, standing: 0.5, shifts: 0, missed: 0, warned: 0, attended: -1, experience: {}, claimed: null, shift: null, bank: 0, debt: 0, shop: null, rng: [], aid: 0, n: 0 } };
  // The gazetteer's goods are the town's goods. Ours serve when that folder is not running.
  if (sim.itemTypes.size < 25) reg.items(itemTypes(city).filter(t => !sim.itemTypes.has(t.id))); reg.concepts(goodsConcepts(city).filter(c => !sim.concepts.has(c.id)));
  reg.service('trade', setupTrade(reg, box)); reg.service('work', setupJobs(reg, box, rng)); reg.service('shift', setupShift(reg, box, rng)); reg.service('homes', setupHomes(reg, box, rng)); setupTown(reg, box, rng); reg.service('bank', setupBank(reg, box)); reg.service('shop', setupShop(reg, box, rng));
  // Clothes, and what the chemist and the late shop keep under the counter, come from the modules that wear and take them.
  reg.system({ id: 'work.shelves', order: 210, init() { const all = [...sim.itemTypes.keys()], wear = all.filter(t => t.startsWith('wear.')), cure = ['item.digestive', 'item.pain_patch', 'item.cold_medicine', 'item.painkiller'].filter(t => sim.itemTypes.has(t)); for (const p of sim.plan.places.values()) { const more = p.kind === 'clothes' ? wear : p.kind === 'pharmacy' ? cure : p.kind === 'convenience' ? ['item.hangover_drink', 'item.umbrella'].filter(t => sim.itemTypes.has(t)) : []; for (const t of more) if (!p.sells.includes(t)) p.sells.push(t); } } });
  reg.system({ id: 'work', order: 760, save: () => { box.s.rng = rng.state; return asJson(box.s); }, load(d) { box.s = d as unknown as State; rng.state = box.s.rng; const h = box.s.shift; sim.pace('shift', h?.task && h.task.kind !== 'deliver' ? RATE.talk : null); if (h && !h.task && h.mode !== 'courier' && h.next - sim.now > 30) { h.skip = h.next; sim.skipTo(h.next); } } });

  // "Yes, I can come" is one answer, though it is two acts: once a question is answered, the rest of that line is not a second answer.
  for (const k of ['yes', 'accept', 'no', 'decline', 'dont_know', 'tell', 'promise', 'rent', 'complain', 'order'] as const) reg.reaction(k, 95, h => (h.talk && h.talk.state.answered === h.line.id ? { say: [], do: [] } : null));

  /** Papers to look at: shelves, job cards, rooms to let, the shop's book. The view opens them on 'work.paper'. */
  const PAPER = { shelf: 'shelf', cards: 'cards', homes: 'homes', ledger: 'ledger', bank: 'bank' } as const;
  reg.action('use', (p, a, next) => { if (!(a.use in PAPER)) return next(); if (p.id === PLAYER) sim.bus.emit('work.paper', { paper: a.use as keyof typeof PAPER, place: a.place }); return { ok: true }; });
  reg.offers(p => {
    const o: Offer[] = [], at = p.pose, paper = (use: keyof typeof PAPER, rank: number) => o.push({ id: `work.${use}`, label: say(city, use), action: { do: 'use', place: p.place!, furniture: '', use }, at, rank }), shift = box.s.shift;
    if (shift?.task?.kind === 'deliver') for (const d of sim.plan.doors.values()) if (d.a === null && Math.hypot(d.at.x - at.x, d.at.z - at.z) < 2.6) o.push({ id: `bell.${d.id}`, label: say(city, 'bell'), action: { do: 'knock', door: d.id }, at: d.at, rank: 8 });
    if (!p.place || shift) return o; const pl = sim.place(p.place), job = box.s.job;
    if (box.s.shop?.place === pl.id) { paper('ledger', 7); o.push({ id: 'work.start', label: say(city, 'start'), action: { do: 'work', place: pl.id, until: sim.now + 3 * 3600 }, at, rank: 6 }); return o; }
    if (job?.place === pl.id) { const s = job.shifts[Math.floor(sim.now / 86400) % 7], h = (sim.now % 86400) / 3600; if (s && h >= s[0] - 0.75 && h <= s[1] - 0.5 && box.s.attended < Math.floor(sim.now / 86400)) o.push({ id: 'work.start', label: say(city, 'start'), action: { do: 'work', place: pl.id, until: sim.now }, at, rank: 9 }); }
    if (sim.service('trade').bill(PLAYER, pl.id)) o.push({ id: 'work.bill', label: say(city, 'bill'), action: { do: 'pay', to: pl.id, money: 0, why: 'act.buy' }, at, rank: 4 });
    if (box.s.openings.some(x => x.place === pl.id)) paper('cards', 3.5); if (pl.kind === 'agency') paper('homes', 6); if (pl.kind === 'bank') paper('bank', 6); if (SHELF.has(pl.kind) && (pl.sells.length || SELLS[city][pl.kind])) paper('shelf', 3.8); return o;
  });
} });
