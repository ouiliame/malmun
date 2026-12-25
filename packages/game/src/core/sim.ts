import type { CityId, Concept, ConceptId, DoorId, GameTime, HouseholdId, ItemId, Json, Money, PersonId, PlaceId, VehicleId } from './contracts/base';
import type { Action, ActionResult, Offer } from './contracts/action';
import type { Act, Utterance } from './contracts/meaning';
import type { Heard, Module, Registry, SaveGame, Settings, Step, System } from './contracts/module';
import type { Response, ServiceMap, ServiceName, Talk } from './contracts/services';
import type { CityPlan, Household, Item, ItemAt, ItemType, Person, Place, Vehicle } from './contracts/world';
import { EventBus } from './bus';
import { Rng } from './rng';
import { deeds } from './deeds';
import { at, DAY, HOUR, MINUTE, RATE, STEP_DT } from './time';

type AnyFn = (...a: never[]) => unknown;
export const PLAYER: PersonId = 'p:player';
/** How a life begins. arrive: a grown-up steps off a train. child: you are five and wake up at home (src/kid). */
export interface Beginning { how: 'arrive' | 'child'; name?: string; sex?: 'f' | 'm' }
/** Two modules registering the same service or system id is a mistake, except over the core's stubs. */
export class Sim {
  readonly bus = new EventBus(); readonly rng: Rng;
  /** Shared records. Read freely; change through actions, services and the methods below. */
  readonly people = new Map<PersonId, Person>(); readonly households = new Map<HouseholdId, Household>();
  readonly items = new Map<ItemId, Item>(); readonly vehicles = new Map<VehicleId, Vehicle>();
  readonly doors = new Map<DoorId, { open: boolean; locked: boolean }>(); readonly tills = new Map<PlaceId, Money>();
  readonly itemTypes = new Map<string, ItemType>(); readonly concepts = new Map<ConceptId, Concept>();
  plan!: CityPlan; now: GameTime = at(1, 3, 1, 8 + 1 / 3); tick = 0;
  settings: Settings = { help: 'full', speech: false, voice: true, motion: 'full' };
  /** What the player's hands and feet ask for: x, z in world directions, length 0..1. Written by the engine's input. */
  intent = { x: 0, z: 0, run: false };

  /** The player's own body, for walking and for the camera: metres, metres a second. src/kid makes it a child's. */
  build = { walk: 1.5, run: 4.2, radius: 0.28, tall: 1.7, eye: 1.55, far: 4.4, near: 2.6 };
  /** People whose days are written by src/kid. The town's own routines and errands leave them alone. */
  readonly cast = new Set<PersonId>();

  private services = new Map<string, unknown>(); private stubbed = new Set<string>(); private systems: System[] = [];
  private actions = new Map<string, AnyFn[]>(); private reactions = new Map<string, { rank: number; fn: AnyFn }[]>(); private offerers: ((p: Person) => Offer[])[] = [];
  private paces = new Map<string, number>(); private until: GameTime | null = null; private ids = 0;

  /** Set by tests that run a few modules alone; null in the game, where every service must be real. */
  static standIns: Module | null = null;
  constructor(readonly city: CityId, readonly seed: string, modules: Module[], readonly beginning: Beginning = { how: 'arrive' }) {
    this.rng = Rng.of(`${seed}/${city}`); if (this.child) this.now = at(1, 3, 1, 7 + 1 / 3);
    Sim.standIns?.setup(this.registry(true)); deeds.setup(this.registry(false));
    for (const m of modules) m.setup(this.registry(false));
    this.systems.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
    this.plan = this.service('streets').plan(this.service('gazetteer').brief(city), seed);
    this.service('gazetteer').furnish(this.plan, this.rng.fork('furnish'));
    for (const d of this.plan.doors.values()) this.doors.set(d.id, { open: false, locked: false });
    this.arrive();
    this.service('society').populate(this.rng.fork('people'));
    for (const s of this.systems) s.init?.();
    this.bus.flush();
  }
  get child(): boolean { return this.beginning.how === 'child'; }
  get player(): Person { return this.people.get(PLAYER)!; }
  person(id: PersonId): Person { const p = this.people.get(id); if (!p) throw new Error(`No person ${id}`); return p; }
  place(id: PlaceId): Place { const p = this.plan.places.get(id); if (!p) throw new Error(`No place ${id}`); return p; }
  service<K extends ServiceName>(name: K): ServiceMap[K] { const s = this.services.get(name); if (!s) throw new Error(`No service '${name}'`); return s as ServiceMap[K]; }
  get lang() { return this.service(this.plan.lang); }
  newId<P extends string>(prefix: P): `${P}:${string}` { return `${prefix}:n${(++this.ids).toString(36)}`; }

  // ---------- time ----------
  /** Ask for a pace while something lasts, e.g. pace('talk', RATE.talk); null lets go. The slowest request wins. */
  pace(id: string, rate: number | null): void { if (rate === null) this.paces.delete(id); else this.paces.set(id, rate); }
  /** Let time run fast until then: sleep, a shift, a long ride. */
  skipTo(t: GameTime): void { if (t > this.now) this.until = t; }
  wake(): void { this.until = null; }
  get skipping(): boolean { return this.until !== null; }
  get rate(): number { return this.until !== null ? RATE.skip : this.paces.size ? Math.min(...this.paces.values()) : RATE.live; }
  /** One step of 1/20 s. */
  step(): void {
    let gdt = this.rate * STEP_DT; if (this.until !== null && this.now + gdt >= this.until) { gdt = this.until - this.now; this.until = null; }
    const before = this.now; this.now += gdt; this.tick++;
    const s: Step = { tick: this.tick, now: this.now, dt: STEP_DT, gdt };
    this.bus.flush();
    for (let m = Math.floor(before / MINUTE) + 1; m * MINUTE <= this.now; m++) {
      const t = m * MINUTE, hour = t % HOUR === 0, day = t % DAY === 0;
      for (const y of this.systems) { if (day) y.day?.(t); if (hour) y.hour?.(t); y.minute?.(t); }
      this.bus.emit('time.minute', { now: t }); if (hour) this.bus.emit('time.hour', { now: t, hour: (t / HOUR) % 24 });
      if (day) { this.bus.emit('time.day', { now: t, day: t / DAY }); if ((t / DAY) % 7 === 0) this.bus.emit('time.month', { now: t, month: ((t / DAY / 7) % 12) + 1 }); }
    }
    for (const y of this.systems) { y.step?.(s); this.bus.flush(); }
  }
  /** For tests: live through this many city seconds at skipping pace. */
  run(citySeconds: number): void { const end = this.now + citySeconds; this.skipTo(end); while (this.now < end) { if (!this.skipping) this.skipTo(end); this.step(); } }

  // ---------- doing and saying ----------
  act(by: PersonId, action: Action): ActionResult {
    const p = this.person(by), chain = this.actions.get(action.do) ?? [];
    const call = (i: number): ActionResult => (i < 0 ? { ok: false, why: 'unknown_action' } : (chain[i] as unknown as (p: Person, a: Action, n: () => ActionResult) => ActionResult)(p, action, () => call(i - 1)));
    const result = call(chain.length - 1);
    this.bus.emit('action.done', { by, action, result, at: { x: p.pose.x, y: p.pose.y, z: p.pose.z }, place: p.place }); return result;
  }
  /** What each listener says and does about a line. The talk service calls this, then carries the responses out. */
  hear(line: Utterance, talk: Talk | null): Map<PersonId, Response> {
    const out = new Map<PersonId, Response>(), from = this.person(line.by);
    for (const id of line.to) {
      const who = this.person(id), r: Response = { say: [], do: [] };
      for (const act of line.meaning.acts) { const a = this.react({ who, from, act, line, talk, all: line.meaning.acts }) ?? this.service('mind').respond(id, line, act); r.say.push(...a.say); r.do.push(...a.do); }
      if (!line.meaning.acts.length) r.say.push({ acts: [{ act: 'repair', want: 'repeat' }], manner: { level: 'polite', courtesy: 0, warmth: 0 }, clarity: 1, slips: [], lost: [] });
      out.set(id, r);
    }
    return out;
  }
  private react(h: Heard<Act['act']>): Response | null { for (const r of this.reactions.get(h.act.act) ?? []) { const a = (r.fn as unknown as (h: Heard) => Response | null)(h); if (a) return a; } return null; }
  offers(): Offer[] { return this.offerers.flatMap(f => f(this.player)).sort((a, b) => b.rank - a.rank); }

  // ---------- money and things ----------
  purse(id: PersonId | PlaceId | HouseholdId): Money { return id.startsWith('p:') ? this.person(id as PersonId).money : id.startsWith('h:') ? this.households.get(id as HouseholdId)?.money ?? 0 : this.tills.get(id as PlaceId) ?? 0; }
  /** The only way money moves. null is the world outside the city. False, and nothing moves, when the payer has too little. */
  pay(from: PersonId | PlaceId | HouseholdId | null, to: PersonId | PlaceId | HouseholdId | null, money: Money, why: ConceptId): boolean {
    if (!Number.isInteger(money) || money < 0) throw new Error(`Bad sum ${money}`);
    if (from && !from.startsWith('pl:') && this.purse(from) < money) return false;
    const add = (id: PersonId | PlaceId | HouseholdId, n: number) => { if (id.startsWith('p:')) this.person(id as PersonId).money += n; else if (id.startsWith('h:')) this.households.get(id as HouseholdId)!.money += n; else this.tills.set(id as PlaceId, this.purse(id) + n); };
    if (from) add(from, -money); if (to) add(to, money); this.bus.emit('money.moved', { from, to, money, why }); return true;
  }
  make(type: string, qty: number, owner: Item['owner'], where: ItemAt, note?: string): Item {
    if (!this.itemTypes.has(type)) throw new Error(`No item type '${type}'`);
    const i: Item = { id: this.newId('i'), type, qty, owner, at: where, made: this.now, ...(note ? { note } : {}) }; this.items.set(i.id, i); return i;
  }
  /** Move all or part of a stack; returns the item now at the new spot. */
  shift(id: ItemId, where: ItemAt, by: PersonId | null, qty?: number, owner?: Item['owner']): Item {
    let i = this.items.get(id); if (!i) throw new Error(`No item ${id}`);
    if (qty !== undefined && qty < i.qty) { i.qty -= qty; i = { ...i, id: this.newId('i'), qty }; this.items.set(i.id, i); }
    i.at = where; if (owner !== undefined) i.owner = owner; this.bus.emit('item.moved', { item: i.id, by }); return i;
  }
  use(id: ItemId, by: PersonId, qty = 1): void { const i = this.items.get(id); if (!i) return; i.qty -= qty; if (i.qty <= 0) this.items.delete(id); this.bus.emit('item.used', { item: id, type: i.type, by }); }
  carried(who: PersonId): Item[] { return [...this.items.values()].filter(i => i.at.in === 'person' && i.at.id === who); }

  // ---------- save games ----------
  save(): SaveGame {
    const systems: Record<string, Json> = {}; for (const s of this.systems) if (s.save) systems[s.id] = s.save();
    const world = { people: [...this.people], households: [...this.households], items: [...this.items], vehicles: [...this.vehicles], doors: [...this.doors], tills: [...this.tills], ids: this.ids };
    return JSON.parse(JSON.stringify({ version: 1, seed: this.seed, city: this.city, beginning: this.beginning, tick: this.tick, now: this.now, player: PLAYER, settings: this.settings, world, systems, rng: this.rng.state }));
  }
  static load(g: SaveGame, modules: Module[]): Sim {
    if (g.version !== 1) throw new Error(`Save version ${g.version} is not known`);
    const s = new Sim(g.city, g.seed, modules, g.beginning), w = structuredClone(g.world) as Record<string, [string, unknown][]> & { ids: number };
    for (const k of ['people', 'households', 'items', 'vehicles', 'doors', 'tills'] as const) { const m = s[k] as Map<string, unknown>; m.clear(); for (const [id, v] of w[k]) m.set(id, v); }
    s.ids = w.ids; s.now = g.now; s.tick = g.tick; s.settings = { ...g.settings }; s.rng.state = g.rng as number[];
    for (const y of s.systems) if (y.load && g.systems[y.id] !== undefined) y.load(structuredClone(g.systems[y.id]));
    for (const y of s.systems) y.loaded?.();
    return s;
  }

  // ---------- setting up ----------
  private registry(core: boolean): Registry {
    return {
      sim: this,
      service: (name, impl) => { if (this.services.has(name) && !this.stubbed.has(name)) throw new Error(`Service '${name}' registered twice`); this.services.set(name, impl); if (core) this.stubbed.add(name); else { this.stubbed.delete(name); this.systems = this.systems.filter(s => s.id !== `stub.${name}`); } },
      system: s => { if (this.systems.some(x => x.id === s.id)) throw new Error(`System '${s.id}' registered twice`); this.systems.push(s); },
      concepts: l => { for (const c of l) this.concepts.set(c.id, { ...this.concepts.get(c.id), ...c }); },
      items: l => { for (const i of l) this.itemTypes.set(i.id, i); },
      action: (kind, fn) => { const l = this.actions.get(kind) ?? []; l.push(fn as unknown as AnyFn); this.actions.set(kind, l); },
      reaction: (kind, rank, fn) => { const l = this.reactions.get(kind) ?? []; l.push({ rank, fn: fn as unknown as AnyFn }); l.sort((a, b) => b.rank - a.rank); this.reactions.set(kind, l); },
      offers: fn => void this.offerers.push(fn),
      on: (n, fn) => void this.bus.on(n, fn),
    };
  }
  /** A stub answers this service: for tests and the module list. */
  isStub(name: ServiceName): boolean { return this.stubbed.has(name); }
  private arrive(): void {
    const a = this.plan.brief.arrival;
    this.people.set(PLAYER, {
      id: PLAYER, name: { family: '', given: '', latin: '' }, sex: 'f', born: this.now - 27 * 84 * DAY, look: 1, temper: { warm: 0, calm: 0, formal: 0, curious: 0.5, proud: 0, thrifty: 0 },
      household: null, job: null, needs: { fed: 0.6, rested: 0.7, health: 1, mood: 0.6, warmth: 0.8, clean: 0.7, company: 0.3 }, money: this.city === 'yunpo' ? 420000 : 31000,
      pose: { x: a.x, z: a.z, y: this.plan.heightAt(a.x, a.z), yaw: a.yaw }, place: null, floor: 0, doing: { act: 'stand', since: this.now }, speaks: { en: 1, [this.plan.lang]: 0.1 }, likes: [], dislikes: [],
    });
    this.make('suitcase', 1, PLAYER, { in: 'person', id: PLAYER, hold: true });
  }
}
