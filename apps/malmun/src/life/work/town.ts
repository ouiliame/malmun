import { clamp, dateOf, DAY, dist, HOUR, isOpen, PLAYER, type Household, type HouseholdId, type Money, type Place, type PlaceId, type PlaceKind, type Registry, type Rng } from '../../core';
import type { BankService, Box, OwnShop, ShopService } from './types';
import { SELLS } from './goods';
import { MINIMUM } from './jobs';

/** Shares of what a household spends in town. */
const BASKET: [PlaceKind[], number][] = [[['grocer', 'market', 'convenience'], 0.42], [['bakery'], 0.1], [['restaurant', 'cafe', 'bar'], 0.24], [['clothes', 'hardware', 'books', 'florist', 'pharmacy', 'hairdresser', 'laundry', 'bath', 'cinema'], 0.14]];
/** Places that live by their till. Everybody else is paid from outside: the town, the state, the shipping line. */
export const COMMERCE = new Set<PlaceKind>([...BASKET.flatMap(b => b[0]), 'agency', 'workshop', 'hotel', 'gym']);

/** The money of the whole town, once a day at midnight: wages, pensions, shopping, suppliers. What leaves for the outside world comes back through
 *  the port, the factory, pensions and visitors. Spending rises with savings and tills above a cushion go to their keepers, so years later nobody is infinitely rich and no shop has died of arithmetic. */
export function setupTown(reg: Registry, box: Box, rng: Rng): void {
  const { sim } = reg, ko = sim.city === 'yunpo', unit = ko ? 1000 : 100, need = ko ? 13000 : 1250, pocket = ko ? 60000 : 6000, near = new Map<HouseholdId, PlaceId[][]>(); let shops: { id: PlaceId; kind: PlaceKind; x: number; z: number }[] | null = null;
  const at = (id: PlaceId) => sim.plan.buildings.get(sim.place(id).building!)!;
  const usual = (h: Household) => { const key = h.id, had = near.get(key); if (had && h.home) return had; const from = at(h.home!); shops ??= [...sim.plan.places.values()].filter(p => p.building && COMMERCE.has(p.kind)).map(p => ({ id: p.id, kind: p.kind, x: at(p.id).x, z: at(p.id).z })); const l = BASKET.map(([kinds]) => shops!.filter(s => kinds.includes(s.kind)).map(s => ({ s, d: dist(s, from) })).sort((a, b) => a.d - b.d || (a.s.id < b.s.id ? -1 : 1)).slice(0, 5).map(x => x.s.id)); near.set(key, l); return l; };
  reg.on('home.rented', d => void near.delete(d.household));
  reg.system({ id: 'work.town', order: 720, load() { near.clear(); }, day(now) {
    const wd = dateOf(now - 1).weekday, staff = new Map<PlaceId, { id: `p:${string}`; pay: Money }[]>(), took = new Map<PlaceId, Money>();
    for (const p of sim.people.values()) {
      if (p.id === PLAYER || p.died) continue; const age = (now - p.born) / (84 * DAY), h = p.household && sim.households.has(p.household) ? p.household : null;
      if (p.job) { const s = p.job.shifts[wd], pay = s ? Math.round((s[1] - s[0]) * p.job.wage) : 0, pl = sim.plan.places.get(p.job.place); if (pl) { const own = box.s.shop?.place === pl.id, l = staff.get(pl.id) ?? []; l.push({ id: p.id, pay: Math.round(8 * p.job.wage) }); staff.set(pl.id, l); if (pay) sim.pay(own || COMMERCE.has(pl.kind) ? pl.id : null, p.id, pay, 'act.wage'); } }
      else if (age >= 65) sim.pay(null, p.id, need * 2, 'act.pension'); else if (age >= 19 && h && (sim.households.get(h)?.money ?? 0) < need * 8) sim.pay(null, p.id, Math.round(need * 1.3), 'act.benefit');
      if (h && p.money > pocket) sim.pay(p.id, h, p.money - pocket, 'act.share');
    }
    for (const h of sim.households.values()) {
      const heads = h.members.filter(m => m !== PLAYER).length; if (!h.home || !heads) continue; const base = need * heads, spend = Math.min(h.money, base + Math.round(0.035 * Math.max(0, h.money - 10 * base))); if (spend < unit) continue; const l = usual(h); let left = spend;
      BASKET.forEach(([, share], i) => { const open = l[i]; if (!open.length) return; const to = rng.chance(0.35) ? open[0] : rng.pick(open), m = Math.round(spend * share); if (m > 0 && sim.pay(h.id, to, m, 'act.shopping')) { took.set(to, (took.get(to) ?? 0) + m); left -= m; } }); if (left > 0) sim.pay(h.id, null, Math.min(left, h.money), 'act.bills');
    }
    if (Math.floor(now / DAY) % 7 === 0) for (const h of sim.households.values()) if (h.rent > 0 && h.home && !(h.members.includes(PLAYER) && box.s.lease)) { const m = Math.min(h.money, h.rent); if (m) sim.pay(h.id, h.rentTo && sim.people.has(h.rentTo) ? h.rentTo : null, m, 'act.rent'); h.paidUntil = now + 7 * DAY; }
    for (const id of new Set([...staff.keys(), ...took.keys()])) {
      const p = sim.place(id); if (!COMMERCE.has(p.kind) || box.s.shop?.place === id) continue; const crew = staff.get(id) ?? [], wages = crew.reduce((a, c) => a + c.pay, 0), visitors = Math.round(wages * 0.35 * (dateOf(now).season === 'summer' ? 1.3 : 0.9)); if (visitors) sim.pay(null, id, visitors, 'act.shopping');
      const cost = Math.round(((took.get(id) ?? 0) + visitors) * 0.45); if (cost) sim.pay(id, null, cost, 'act.supplies'); const till = sim.purse(id), cushion = Math.max(need * 20, wages * 10); if (till < 0) { sim.pay(null, id, -till, 'act.credit'); box.s.aid += -till; } else if (till > cushion) { const over = Math.round((till - cushion) * 0.4), keep = Math.min(over, need * 5); sim.pay(id, crew[0]?.id ?? null, keep, 'act.profit'); if (over > keep) sim.pay(id, null, over - keep, 'act.tax'); }
    }
  } });
}

/** A savings book and a careful loan. Money moves with the 'pay' action to the bank and one of these reasons. */
export function setupBank(reg: Registry, box: Box): BankService {
  const { sim } = reg, weekly = () => { const j = sim.player.job; return j ? j.shifts.reduce((a, s) => a + (s ? (s[1] - s[0]) * j.wage : 0), 0) : 0; };
  const svc: BankService = { balance: () => box.s.bank, debt: () => box.s.debt, limit: () => { const v = Math.round(weekly() * 3) - box.s.debt; return Math.max(0, Math.floor(v / 1000) * 1000); } };
  reg.action('pay', (p, a, next) => {
    if (p.id !== PLAYER || !['act.deposit', 'act.withdraw', 'act.borrow', 'act.repay'].includes(a.why) || !a.to.startsWith('pl:') || sim.place(a.to as PlaceId).kind !== 'bank') return next(); if (p.place !== a.to) return { ok: false, why: 'too_far' }; if (!Number.isInteger(a.money) || a.money <= 0) return { ok: false, why: 'nothing' }; const no = { ok: false as const, why: 'no_money' }, m = a.money;
    if (a.why === 'act.deposit') { if (!sim.pay(PLAYER, null, m, a.why)) return no; box.s.bank += m; } else if (a.why === 'act.withdraw') { if (box.s.bank < m) return no; box.s.bank -= m; sim.pay(null, PLAYER, m, a.why); }
    else if (a.why === 'act.borrow') { if (m > svc.limit()) return { ok: false, why: 'refused' }; box.s.debt += m; sim.pay(null, PLAYER, m, a.why); } else { const n = Math.min(m, box.s.debt); if (!n || !sim.pay(PLAYER, null, n, a.why)) return no; box.s.debt -= n; } return { ok: true };
  });
  reg.system({ id: 'work.bank', order: 730, day(now) { if (Math.floor(now / DAY) % 7) return; box.s.bank += Math.floor(box.s.bank * 0.002); if (!box.s.debt) return; box.s.debt += Math.ceil(box.s.debt * 0.008); let due = Math.min(box.s.debt, Math.ceil(box.s.debt * 0.12)); const b = Math.min(box.s.bank, due); box.s.bank -= b; box.s.debt -= b; due -= b; const n = Math.min(due, sim.player.money); if (n > 0) { sim.pay(PLAYER, null, n, 'act.repay'); box.s.debt -= n; } } });
  return svc;
}

const RETAIL: PlaceKind[] = ['cafe', 'restaurant', 'bakery', 'grocer', 'florist', 'books', 'clothes', 'hardware'];
/** Customers an hour at a fair price, before the street, the hour and your name are counted. */
const DEMAND: Partial<Record<PlaceKind, number>> = { cafe: 5.5, restaurant: 3, bakery: 6, grocer: 4.2, florist: 2.4, books: 2.1, clothes: 1, hardware: 1.5 };
/** Your own shop: an empty unit, goods bought in, a price, somebody at the counter. */
export function setupShop(reg: Registry, box: Box, rng: Rng): ShopService {
  const { sim } = reg, ko = sim.city === 'yunpo', hash = (s: string) => { let h = 11; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  /** What shops of this kind carry in this town. */
  const range = (trade: PlaceKind) => { const all = new Set<string>(); for (const p of sim.plan.places.values()) if (p.kind === trade && all.size < 14) for (const t of p.sells) if (sim.itemTypes.has(t)) all.add(t); return (all.size ? [...all] : SELLS[sim.city][trade] ?? []).filter(t => sim.itemTypes.has(t)).slice(0, 14); };
  const whole = (type: string) => Math.round(sim.itemTypes.get(type)!.price * 0.55), street = (p: Place) => { const b = sim.plan.buildings.get(p.building!)!, e = sim.plan.edges.find(e => e.street === b.street); return e?.kind === 'avenue' ? 1.3 : e?.kind === 'street' || e?.kind === 'quay' ? 1.1 : 0.75; };
  const rentOf = (p: Place) => Math.round((ko ? 150000 : 15000) * street(p) / 1000) * 1000, today = (s: OwnShop) => { const day = Math.floor(sim.now / DAY); let d = s.days[s.days.length - 1]; if (d?.day !== day) { d = { day, sold: 0, took: 0, cost: 0, missed: 0 }; s.days.push(d); if (s.days.length > 28) s.days.shift(); } return d; };
  const fund = (m: Money) => { const s = box.s.shop!; if (sim.purse(s.place) >= m) return sim.pay(s.place, null, m, 'act.supplies'); const t = Math.max(0, sim.purse(s.place)); if (sim.player.money < m - t) return false; if (t) sim.pay(s.place, null, t, 'act.supplies'); return sim.pay(PLAYER, null, m - t, 'act.supplies'); };
  const svc: ShopService = {
    mine: () => box.s.shop,
    toLet() { const busy = new Set<PlaceId>([...[...sim.people.values()].flatMap(p => (p.job ? [p.job.place] : [])), ...box.s.openings.map(o => o.place)]); return [...sim.plan.places.values()].filter(p => p.building && RETAIL.includes(p.kind) && !busy.has(p.id)).sort((a, b) => hash(a.id) - hash(b.id)).slice(0, 4).map(p => ({ place: p.id, rent: rentOf(p) })); },
    open(place, trade, name) { if (box.s.shop) return 'one_is_enough'; const u = svc.toLet().find(x => x.place === place); if (!u) return 'taken'; if (!RETAIL.includes(trade)) return 'not_allowed'; if (!sim.pay(PLAYER, null, u.rent * 2, 'act.rent')) return 'no_money'; sim.tills.set(place, 0); box.s.shop = { place, trade, name: name.slice(0, 40) || (ko ? '새 가게' : 'La boutique'), rent: u.rent, margin: 1, regard: 0.35, stock: Object.fromEntries(range(trade).map(t => [t, 0])), hands: [], open: [9, 19], days: [] }; return null; },
    stock(type, qty) { const s = box.s.shop; if (!s || !(type in s.stock) || !Number.isInteger(qty) || qty < 1) return false; const m = whole(type) * qty; if (!fund(m)) return false; s.stock[type] += qty; today(s).cost += m; return true; },
    margin(m) { if (box.s.shop) box.s.shop.margin = clamp(m, 0.6, 2); },
    hire(who) { const s = box.s.shop, p = sim.people.get(who); if (!s || !p) return 'no_shop'; if (p.job) return 'has_job'; if (s.hands.length >= 3) return 'full'; if (sim.service('mind').opinion(who, PLAYER).like < -0.1) return 'refused'; sim.service('work').hire(who, { place: s.place, job: { place: s.place, role: 'job.clerk', wage: MINIMUM[sim.city], shifts: Array.from({ length: 7 }, (_, i) => (i < 6 ? [...s.open] as [number, number] : null)) }, needs: { lang: 0, note: { text: '', en: '' } } }); s.hands.push(who); return null; },
    take() { const s = box.s.shop; if (!s) return 0; const m = Math.max(0, sim.purse(s.place)); if (m) sim.pay(s.place, PLAYER, m, 'act.profit'); return m; },
    close() { const s = box.s.shop; if (!s) return; svc.take(); for (const h of s.hands) sim.service('work').leave(h, 'ended'); box.s.shop = null; },
  };
  reg.system({ id: 'work.shop', order: 740,
    hour(now) {
      const s = box.s.shop; if (!s) return; const d = dateOf(now), h = d.hours; if (h < s.open[0] || h >= s.open[1]) return; const kept = s.hands.some(w => { const x = sim.people.get(w)?.job?.shifts[d.weekday]; return x && h >= x[0] && h < x[1]; }); if (!kept && sim.player.place !== s.place) return;
      const rush = s.trade === 'restaurant' ? (h === 12 || h === 13 || h >= 18 ? 2 : 0.4) : s.trade === 'bakery' ? (h < 10 || h >= 17 ? 1.6 : 0.8) : s.trade === 'cafe' ? (h >= 13 && h < 16 ? 1.5 : 0.8) : 1, day = today(s), mean = (DEMAND[s.trade] ?? 3) * street(sim.place(s.place)) * rush * (0.5 + s.regard) * Math.exp(-2.4 * (s.margin - 1)); let n = Math.floor(mean + rng.next()); const types = Object.keys(s.stock), homes = [...sim.households.values()].filter(x => x.money > (ko ? 100000 : 10000) && !x.members.includes(PLAYER));
      while (n-- > 0) { const t = rng.pick(types), q = Math.min(rng.chance(0.3) ? 2 : 1, s.stock[t]); if (!q) { day.missed++; s.regard = clamp(s.regard - 0.004); continue; } const m = sim.service('trade').price(s.place, t) * q, by = homes.length && rng.chance(0.5) ? rng.pick(homes).id : null; if (!sim.pay(by, s.place, m, 'act.shopping')) continue; s.stock[t] -= q; day.sold += q; day.took += m; s.regard = clamp(s.regard + 0.0015 * (1.5 - s.margin)); }
    },
    day(now) { const s = box.s.shop; if (!s) return; for (const t of Object.keys(s.stock)) { const g = sim.itemTypes.get(t)!.tags; if (g.includes('baked') || g.includes('flower')) s.stock[t] = Math.floor(s.stock[t] * 0.4); } if (Math.floor(now / DAY) % 7 === 0 && !fund(s.rent)) { s.regard = clamp(s.regard - 0.15); if (s.regard <= 0.05) svc.close(); } } });
  reg.on('job.left', d => { const s = box.s.shop; if (s) s.hands = s.hands.filter(x => x !== d.who); }); void HOUR; void isOpen; return svc;
}
