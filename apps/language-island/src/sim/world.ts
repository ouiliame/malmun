// The day on the island. No drawing here: `new World(seed)`, then `update(dt)`.
// People act; whoever is close enough sees it; what they say comes only from what they saw, heard or can tell from traces.
import { HUTS, LANDINGS, PLACES, POOLS, STREAM, WATERS, atWater, dist, land, route, step, streamDist, type ShoreId, type V2 } from "./island";
import { PEOPLE, isAnimate, isWaterRef, isWord, parse, plain, sayAll, verbKind, type Clause, type Frame, type Mood, type PersonId, type Ref, type VerbId, type WaterId } from "./language";

export const DAY = 420, SIGHT = 13, EAR = 8;
export type Who = PersonId | "bird" | "player";
export type Pose = "stand" | "sit" | "lie" | "mend" | "eat" | "drink" | "fish" | "cook" | "sing" | "laugh" | "lift" | "ride";
/** Something done by someone. `loc` and the refs are world ids: 'player', never 'me' or 'you'. */
export interface Fact { v: VerbId; abs?: Ref; erg?: Ref; loc?: Ref }
export interface Happening extends Fact { x: number; z: number; t0: number; t1?: number }
export interface Know extends Fact { asp: "now" | "done" | "will"; mood: "seen" | "told" | "guess"; t: number; from?: Who }
export interface Item { id: number; kind: Ref; x: number; z: number; by?: Who; fill?: WaterId; gone?: boolean }
export interface Utterance { id: number; who: Who; to?: Who; frames: Frame[]; text: string; t: number; ttl: number; near: boolean; at?: V2 }
export type Signal = { k: "say"; u: Utterance } | { k: "pick" | "put" | "fill" | "laugh" | "fail" | "mended" | "aboard" | "missed" | "give" | "lamp" };

type Step =
  | { go: V2; near?: number; run?: boolean }
  | { act: Fact; secs: number; pose: Pose; end?: () => void; face?: V2; need?: Item }
  | { pick: Item } | { put: Item; at?: V2 } | { call: () => void };

export interface Actor {
  id: Who; x: number; z: number; dir: number; speed: number; pose: Pose; steps: Step[]; left: number; now?: Happening;
  carry?: Item; know: Map<string, Know>; seenAt: Map<Ref, { loc?: Ref; x: number; z: number; t: number }>; attend: number; point?: { at: V2; until: number }; path?: V2[]; goal?: V2; hidden?: boolean; soon?: Fact; wet?: boolean; errand?: boolean;
  /** How they know what they just said, shown with the hands: at the brow, at the ear, or a shrug. */
  sign?: { mood: Mood; until: number };
}
interface Cue { who: PersonId; frames: () => Frame[]; at?: () => V2 | undefined; wait: number; then?: () => void }

const key = (f: Fact) => [f.v, f.abs ?? "", f.erg ?? "", f.loc ?? ""].join("|");
const C = (v: VerbId, mood: Mood, asp: Clause["asp"] = "now", r: Partial<Clause> = {}): Clause => ({ t: "clause", v, mood, asp, ...r });
const FIXED: Record<string, V2> = { boat: PLACES.beach, fire: PLACES.fire, hill: PLACES.hill, tree: PLACES.tree, "w:noa": WATERS.noa, "w:tiki": WATERS.tiki, "w:luru": PLACES.ford, "w:hasha": WATERS.hasha };
const WATERS_OF: WaterId[] = ["tiki", "noa", "hasha", "luru", "piso", "oma", "sela", "bolu"];
/** Said by newcomers who are not giving their name. */
const NOT_NAMES = new Set("hello hi hey what who huh ok okay yes yeah yep nope not nah help sorry please thanks thank you me my name is am im i a an the this that it how why where when are do does can could idk dont know understand".split(" "));
/** What went into the boat. This news is kept for the last evening. */
const MENDED: Fact[] = [{ v: "velu", abs: "pole", erg: "tam" }, { v: "velu", abs: "w:tiki", erg: "player" }, { v: "velu", abs: "rope", erg: "player" }];
export const SHORES: ShoreId[] = ["noa", "tiki", "luru", "hasha"];

export class World {
  t = 0; tod = 0.29; day = 0; rain = 0; stage = 0; name?: string;
  actors = {} as Record<Who, Actor>;
  items: Item[] = []; happenings: Happening[] = []; past: Happening[] = [];
  utterances: Utterance[] = []; signals: Signal[] = []; heard = new Map<string, number>();
  /** progress of the boat: rope, pitch, mast */
  boat = { x: PLACES.beach.x as number, z: PLACES.beach.z as number, a: 0.35, y: 0, rope: false, sealed: false, mast: false, lamp: false, away: false };
  target: ShoreId = "tiki"; wrong: ShoreId = "noa"; surge = 0; sat = 0; fade = 0; tries = 0; endT = 0;
  /** The last night: seconds of it, how far it has gone towards morning (0 to 1), the shore the visitor settled on, and seconds since. */
  vigil = 0; dark = 0; shore?: ShoreId; came = 0; private settle = 0; private last = -1;
  private cues: Cue[] = []; private cueWait = 1.2; private quiet = 3; private far = 4; private uid = 1; private slow = 0; private asked = -99; private asks = 0; private named = -99;
  private heardAt = new Map<string, number>(); private paired = -99; private until = 0; private told = 0; private gathered = 0; private reasked = 0; private handled = new Set<Ref>(); private dusk = -1;
  private pointed?: { ref: Ref; t: number }; private pinged = new Map<string, number>(); private asked_name = -1; private seed: number;

  constructor(seed = 7) {
    this.seed = (seed * 2654435761 + 12345) >>> 0; this.rnd();
    const put = (id: Who, x: number, z: number) => (this.actors[id] = { id, x, z, dir: 0, speed: 0, pose: "stand", steps: [], left: 0, know: new Map(), seenAt: new Map(), attend: 0 });
    put("player", PLACES.wake.x, PLACES.wake.z); put("pim", 4.5, 15); put("ore", PLACES.mend.x, PLACES.mend.z); put("tam", 9, 4); put("hesh", 1.6, 6.6); put("iso", -7.5, 8); put("bua", 12, 27); put("bird", -4, 18);
    this.actors.player.dir = 1.35;
    this.add("rope", PLACES.rope.x, PLACES.rope.z); this.add("pole", PLACES.pole.x, PLACES.pole.z); this.add("net", -6.4, 7.6); this.add("bowl", 2, 2.6);
    for (const [x, z] of [[-9.6, 13.6], [-12.4, 13.8], [-10.4, 18.6]]) this.add("fruit", x, z);
    this.add("stone", PLACES.dig.x, PLACES.dig.z);
    this.target = SHORES[Math.floor(this.rnd() * 4)]; this.pickWrong();
    this.past.push({ v: "velu", abs: "player", erg: "w:oma", x: PLACES.wake.x, z: PLACES.wake.z, t0: -400, t1: -60 }); // the night before
    this.surge = 0.46; // the tide that brought them is still high, and draws off as they wake
    this.intro();
  }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  private pickWrong() { const o = SHORES.filter((s) => s !== this.target); this.wrong = o[Math.floor(this.rnd() * o.length)]; }
  add(kind: Ref, x: number, z: number) { const i: Item = { id: this.uid++, kind, x, z }; this.items.push(i); return i; }
  get player() { return this.actors.player; }
  get folk() { return (Object.keys(PEOPLE) as PersonId[]).map((k) => this.actors[k]); }
  item(kind: Ref) { return this.items.find((i) => i.kind === kind && !i.gone); }
  get night() { return this.tod > 0.86 || this.tod < 0.23; }
  /** Two tides a day, and the great one on the night of the boat. */
  get rising() { return this.stage === 5 ? true : this.stage === 6 ? false : Math.cos(4 * Math.PI * (this.tod + 0.04)) > 0; }
  get sea() { return 0.5 * Math.sin(4 * Math.PI * (this.tod + 0.04)) * (1 - this.surge) + this.surge; }

  // -------------------------------------------------------------- time
  update(dt: number) {
    const p = this.player;
    this.t += dt;
    let rate = 1;
    if (this.stage <= 1) rate = Math.max(0, (0.54 - this.tod) / 0.25) * 0.5; // the first morning waits for the rope
    else if (this.night && this.stage < 4) rate = 2.2;
    if (p.pose === "sit") rate *= this.stage < 4 ? 7 : this.tries ? 20 : 12;
    if (this.stage === 4 && p.pose === "sit" && !this.night && this.tod > 0.745 && this.tod < 0.79 && this.told < 2) rate = 0; // dusk waits for the talk round the fire
    if (this.stage < 5) this.tod += (dt * rate) / DAY;
    if (this.tod >= 1) { this.tod -= 1; this.day++; }
    const w = (a: number, b: number) => this.tod > a && this.tod < b;
    const wet = this.stage > 1 && this.stage < 5 && ((this.day === 0 && w(0.56, 0.64)) || (this.day > 0 && (w(0.02, 0.09) || (this.day % 2 === 1 && w(0.42, 0.5)))));
    this.rain += ((wet ? 1 : 0) - this.rain) * Math.min(1, dt * 0.8);
    for (const a of Object.values(this.actors)) if (a.id !== "player") this.run(a, dt);
    if (p.carry) { p.carry.x = p.x; p.carry.z = p.z; }
    this.slow -= dt;
    if (this.slow < 0) { this.slow = 0.4; this.perceive(); }
    this.story(dt); this.talk(dt);
    if (this.items.length > 40) this.items = this.items.filter((i) => !i.gone);
    if (this.past.length > 400) this.past.splice(0, 200);
    if (this.utterances.length > 600) this.utterances.splice(0, 300);
  }

  movePlayer(dx: number, dz: number, dt: number, run = false) {
    const p = this.player, m = Math.hypot(dx, dz);
    if (p.pose === "ride") return;
    if (m > 0.05) {
      if (p.pose === "sit") { p.pose = "stand"; this.stop(p); }
      const wade = Math.max(0, this.sea - land(p.x, p.z)), top = (run ? 6.4 : 4.6) * (1 - Math.min(0.55, wade));
      p.speed += (top * Math.min(1, m) - p.speed) * Math.min(1, dt * 9);
      p.dir = turn(p.dir, Math.atan2(dx, dz), dt * 11);
      const q = step(p, (dx / m) * p.speed * dt, (dz / m) * p.speed * dt, this.sea);
      p.x = q.x; p.z = q.z;
    } else p.speed *= Math.exp(-dt * 12);
  }

  // -------------------------------------------------------------- acting
  private begin(a: Actor, f: Fact) { this.stop(a); a.now = { ...f, x: a.x, z: a.z, t0: this.t }; this.happenings.push(a.now); }
  private stop(a: Actor) {
    if (!a.now) return;
    a.now.t1 = this.t; a.now.x = a.x; a.now.z = a.z;
    this.happenings = this.happenings.filter((h) => h !== a.now); this.past.push(a.now);
    for (const o of Object.values(this.actors)) if (o.id !== "bird" && this.awake(o) && this.t - a.now.t0 > 1 && (o === a || (dist(o, a) < SIGHT && o.know.get(key(a.now))?.asp === "now"))) this.learn(o, a.now, "done", "seen");
    a.now = undefined;
  }
  private learn(o: Actor, f: Fact, asp: Know["asp"], mood: Know["mood"], from?: Who) {
    const k = key(f), had = o.know.get(k);
    if (had && had.mood === "seen" && mood !== "seen") return;
    o.know.set(k, { v: f.v, abs: f.abs, erg: f.erg, loc: f.loc, asp, mood, t: this.t, from });
  }
  awake(a: Actor) { return a.pose !== "lie" && !a.hidden; }
  private perceive() {
    for (const o of Object.values(this.actors)) {
      if (o.id === "bird" || !this.awake(o)) continue;
      for (const [k, v] of o.know) if (this.t - v.t > DAY * 1.2 || (v.asp === "now" && !this.happenings.some((h) => key(h) === k))) o.know.delete(k);
      for (const h of this.happenings) if (h.erg !== o.id && h.abs !== o.id && dist(o, h) < SIGHT && this.t - h.t0 > 0.6) this.learn(o, h, "now", "seen");
      for (const a of Object.values(this.actors)) if (a !== o && !a.hidden && dist(a, o) < SIGHT) o.seenAt.set(a.id, { loc: this.placeOf(a), x: a.x, z: a.z, t: this.t });
      for (const i of this.items) if (!i.gone && dist(i, o) < SIGHT) o.seenAt.set(i.kind, { loc: this.placeOf(i), x: i.x, z: i.z, t: this.t });
      // traces: bones by the fire and a bird walking about
      if (o.id !== "player" && this.items.some((i) => i.kind === "bones" && !i.gone && dist(i, o) < 6)) {
        const f: Fact = { v: "pua", abs: "fish", erg: "bird" };
        if (!o.know.has(key(f))) this.learn(o, f, "done", "guess");
      }
      if (this.rain > 0.5) { if (!o.wet) { o.wet = true; o.know.delete(key({ v: "piso" })); } }
      else if (o.wet && this.rain < 0.1) { o.wet = false; this.learn(o, { v: "piso" }, "done", "seen"); } // it has rained only once it is over
    }
  }
  placeOf(p: V2): Ref | undefined {
    let best: Ref | undefined, bd = 6.5;
    const w = atWater(p); if (w) return "w:" + w;
    for (const [r, q] of Object.entries(FIXED)) if (!r.startsWith("w:") && !(r === "boat" && this.boat.away)) { const d = dist(p, q); if (d < bd) { bd = d; best = r; } }
    for (const h of HUTS) { const d = dist(p, h); if (d < Math.min(bd, 5)) { bd = d; best = "hut"; } }
    return best;
  }
  locate(r: Ref, from?: V2): V2 | undefined {
    if (r in this.actors) return this.actors[r as Who].hidden ? undefined : this.actors[r as Who];
    if (r === "boat") return this.boat.away ? undefined : this.boat;
    if (r === "hut" && from) return [...HUTS].sort((a, b) => dist(a, from) - dist(b, from))[0];
    if (r === "w:luru" && from) return [...STREAM].sort((a, b) => dist(a, from) - dist(b, from))[0];
    if (r === "w:noa" && from) return [...POOLS].sort((a, b) => dist(a, from) - dist(b, from))[0];
    if (r in FIXED) return FIXED[r];
    if (r === "w:oma" || r === "w:sela") { const a = from ? Math.atan2(from.z, from.x) : 1.5; return { x: Math.cos(a) * 37, z: Math.sin(a) * 37 }; }
    const near = this.items.filter((i) => i.kind === r && !i.gone).sort((a, b) => (from ? dist(a, from) - dist(b, from) : 0))[0];
    return near;
  }

  /** Someone is eating this, cooking it, or on the way to. */
  taken(i: Item) { return Object.values(this.actors).some((a) => a.steps.some((s) => "act" in s && s.need === i)); }
  /** Who has this at their mouth now. */
  eater(i: Item) { return Object.values(this.actors).find((a) => { const s = a.steps[0]; return a.now?.v === "pua" && s && "act" in s && s.need === i; }); }
  private wake(a: Actor) { this.stop(a); a.pose = "stand"; a.steps = []; a.left = 0; a.attend = 12; a.errand = false; }

  private run(a: Actor, dt: number) {
    if (a.hidden) return;
    if (a.sign && a.sign.until < this.t) a.sign = undefined;
    if (a.point && a.point.until < this.t) a.point = undefined;
    a.attend -= dt;
    const listening = a.attend > 0 && a.pose !== "lie";
    if (listening) { const p = a.point?.at ?? this.player; if (dist(p, a) > 0.3) a.dir = turn(a.dir, Math.atan2(p.x - a.x, p.z - a.z), dt * 7); a.speed *= Math.exp(-dt * 10); if (a.steps[0] && "go" in a.steps[0]) return; }
    const s = a.steps[0];
    if (!s) { a.errand = false; a.speed *= Math.exp(-dt * 8); if (a.id === "bird") this.birdPlan(a); else this.plan(a); return; }
    if ("go" in s) {
      if (a.pose !== "stand") a.pose = "stand";
      const d = dist(a, s.go);
      if (d < (s.near ?? 0.5) || a.left > 45) { a.steps.shift(); a.left = 0; a.speed = 0; a.path = undefined; return; }
      a.left += dt;
      const top = a.id === "pim" ? (s.run ? 6 : 3.4) : a.id === "bird" ? 2.2 : a.id === "hesh" ? 1.7 : s.run ? 4.2 : 2.4;
      a.speed += (top - a.speed) * Math.min(1, dt * 5);
      if (!a.path || !a.goal || dist(a.goal, s.go) > 1.5) { a.goal = { x: s.go.x, z: s.go.z }; a.path = route(a, a.goal); }
      if (a.path.length > 1 && dist(a, a.path[0]) < 0.4) a.path.shift();
      const aim = a.path.length > 1 ? a.path[0] : s.go, ang = Math.atan2(aim.x - a.x, aim.z - a.z);
      a.dir = turn(a.dir, ang, dt * 7);
      const q = step(a, Math.sin(ang) * a.speed * dt, Math.cos(ang) * a.speed * dt, this.sea + 0.3);
      a.x = q.x; a.z = q.z;
      if (a.carry) { a.carry.x = a.x; a.carry.z = a.z; }
      if (a.now) { a.now.x = a.x; a.now.z = a.z; }
      return;
    }
    a.speed = 0;
    if ("act" in s) {
      if (a.left === 0 && s.need && (s.need.gone || (s.need.by && s.need.by !== a.id))) { a.steps.shift(); return; }
      if (a.left === 0) { a.pose = s.pose; this.begin(a, s.act); if (s.face) a.dir = Math.atan2(s.face.x - a.x, s.face.z - a.z); }
      a.left += dt;
      if (s.pose === "lie" && !this.night && s.secs > 60) a.left = s.secs;
      if (a.left >= s.secs) { this.stop(a); a.pose = "stand"; a.left = 0; a.steps.shift(); if (s.need && s.act.v === "pua") s.need.gone = true; s.end?.(); }
      return;
    }
    a.steps.shift(); a.left = 0;
    if ("pick" in s) { if (s.pick.by || s.pick.gone) { a.steps = []; return; } s.pick.by = a.id; a.carry = s.pick; this.begin(a, { v: "velu", abs: s.pick.kind, erg: a.id }); }
    else if ("put" in s) { this.stop(a); const i = s.put; if (a.carry === i) a.carry = undefined; i.by = undefined; i.x = s.at?.x ?? a.x + Math.sin(a.dir) * 0.8; i.z = s.at?.z ?? a.z + Math.cos(a.dir) * 0.8; }
    else s.call();
  }
  private seat(id: Who): V2 { const k = Object.keys(this.actors).indexOf(id), a = k * 0.82 + 0.4; return { x: PLACES.fire.x + Math.cos(a) * 2.7, z: PLACES.fire.z + Math.sin(a) * 2.7 }; }
  private bed(id: Who): V2 { const k = (Object.keys(PEOPLE) as Who[]).indexOf(id), h = HUTS[k % 4], n = Math.hypot(h.x, h.z - 5); return { x: h.x - (h.x / n) * 2.9 + (k > 3 ? 1.6 : 0), z: h.z - ((h.z - 5) / n) * 2.9 + (k > 3 ? 1 : 0) }; }

  private plan(a: Actor) {
    const id = a.id as PersonId, S = a.steps, go = (go: V2, near?: number, run?: boolean) => S.push({ go, near, run }), act = (v: VerbId, abs: Ref, secs: number, pose: Pose, face?: V2, end?: () => void, need?: Item) => {
      const tr = verbKind(v) === "tr"; a.soon = tr ? { v, abs, erg: id } : { v, abs: id };
      S.push({ act: a.soon, secs, pose, end, face, need });
    };
    const wander = (p: V2, r = 1.2): V2 => ({ x: p.x + (this.rnd() - 0.5) * r * 2, z: p.z + (this.rnd() - 0.5) * r * 2 });
    if (a.carry) { S.push({ put: a.carry }); return; }
    if (this.stage === 6) { act(id === "hesh" ? "sahi" : "lila", id, 6, id === "hesh" ? "sit" : "sing", this.boat); return; }
    if (this.stage === 5) { if (id === "hesh") { go(this.seat(id)); act("sahi", id, 20, "sit", PLACES.fire); } else if (id === "pim") { go({ x: 2.4, z: 7.6 }); act("sahi", id, 20, "sit", PLACES.fire); } else { go(this.bed(id)); act("meli", id, 90, "lie"); } return; }
    if (this.night) { if (id === "hesh") { go(this.seat(id)); act("sahi", id, 16, "sit", PLACES.fire); if (this.rnd() < 0.4) act("lila", id, 8, "sit", PLACES.fire); } else { go(this.bed(id)); act("meli", id, 999, "lie"); } return; }
    if (this.tod > 0.73) {
      go(this.seat(id)); const f = this.items.find((i) => i.kind === "fish" && !i.by && !i.gone && !this.taken(i) && dist(i, PLACES.fire) < 4), r = this.rnd();
      if (f && r < 0.4) act("pua", "fish", 7, "eat", PLACES.fire, undefined, f); else if (r < 0.75) act("lila", id, 9, "sing", PLACES.fire); else act("sahi", id, 9, "sit", PLACES.fire);
      return;
    }
    const r = this.rnd(), drink = (w: V2, k: WaterId) => { go(w, 0.7); act("suli", "w:" + k, 6, "drink", k === "luru" ? { x: w.x, z: w.z - 1 } : undefined); };
    const fruit = () => { const f = this.items.find((i) => i.kind === "fruit" && !i.by && !i.gone && !this.taken(i) && dist(i, PLACES.tree) < 4) ?? this.add("fruit", PLACES.tree.x + 1 + this.rnd(), PLACES.tree.z - 1 - this.rnd()); go(f, 0.9); act("pua", "fruit", 6, "eat", undefined, undefined, f); };
    if (id === "ore") { if (r < 0.8 || this.stage < 2) { go(PLACES.mend, 0.6); if (this.stage < 4) act("tamo", "boat", 13, "mend", this.boat); else act("sahi", id, 12, "sit", this.boat); } else if (r < 0.9) fruit(); else drink({ x: 12.4, z: -3.8 }, "luru"); }
    else if (id === "bua") {
      if (this.items.filter((i) => i.kind === "fish" && !i.gone).length < 3 && r < 0.85) {
        const spot = r < 0.4 ? { x: 11, z: 28.5 } : { x: -13, z: 29 };
        go(spot, 0.9); let f: Item | undefined; act("hopu", "fish", 12, "fish", { x: spot.x * 1.2, z: spot.z * 1.3 }, () => {
          f = this.add("fish", a.x, a.z);
          const at = { x: PLACES.fire.x + 1.1 + this.rnd() * 0.5, z: PLACES.fire.z - 0.9 + this.rnd() * 1.8 };
          a.steps.push({ pick: f }, { go: { x: 1.9, z: 4.6 }, near: 0.8 }, { put: f, at }, { act: { v: "numa", abs: "fish", erg: id }, secs: 11, pose: "cook", face: PLACES.fire, need: f });
        });
      } else drink({ x: 11.6, z: -5.8 }, "luru");
    }
    else if (id === "iso") { if (r < 0.65) { go({ x: -6, z: 6.8 }, 0.5); act("tamo", "net", 14, "mend", { x: -6.4, z: 7.6 }); } else if (r < 0.8) drink({ x: -3.6, z: -30.6 }, "tiki"); else fruit(); }
    else if (id === "tam") {
      const st = this.item("stone");
      if (r < 0.55 && st && !st.by) { const to = dist(st, PLACES.dig) < 4 ? { x: 10.6, z: 3.4 } : PLACES.dig; go(st, 0.9); S.push({ pick: st }); go(to, 0.9); S.push({ put: st, at: to }); }
      else if (r < 0.8) { go({ x: 10.8, z: 4.8 }); act("meli", id, 14, "lie"); } else drink({ x: 13.6, z: -3.6 }, "luru");
    }
    else if (id === "hesh") { if (r < 0.45) { go(this.seat(id)); act("sahi", id, 12, "sit", PLACES.fire); } else if (r < 0.7) act("lila", id, 9, "sing"); else { go(wander({ x: -24.6, z: 8.4 }, 0.8), 1); act("oki", "w:noa", 9, "stand", POOLS[0]); } }
    else if (id === "pim") {
      const p = this.player, b = this.actors.bird;
      if (this.stage === 0) return;
      if (r < 0.8 || dist(a, p) > 26) { const d = dist(a, p); if (d > 3.4) go({ x: p.x + (a.x - p.x) / d * 2.2, z: p.z + (a.z - p.z) / d * 2.2 }, 0.8, d > 6); else S.push({ act: { v: "oki", abs: "player", erg: "pim" }, secs: 2.5, pose: "stand", face: p }); }
      else if (dist(a, b) < 25) { S.push({ go: b, near: 1.6, run: true }); act("kiki", id, 3.5, "laugh", b, () => { this.signals.push({ k: "laugh" }); }); }
    }
  }
  private birdPlan(a: Actor) {
    const f = this.items.find((i) => i.kind === "fish" && !i.by && !i.gone && !this.taken(i));
    if (f && this.folk.concat(this.player).every((p) => p.hidden || dist(p, f) > 5) && this.rnd() < 0.5) {
      a.steps.push({ go: f, near: 0.6 }, { act: { v: "pua", abs: "fish", erg: "bird" }, secs: 6, pose: "eat", need: f, end: () => { this.items = this.items.filter((i) => i.kind !== "bones"); this.add("bones", f.x, f.z); } }); return;
    }
    const s = [{ x: -4, z: 18 }, { x: 5, z: 16 }, { x: 3, z: -4 }, { x: -14, z: 8 }, { x: -4, z: 24 }, { x: 1, z: 9 }][Math.floor(this.rnd() * 6)];
    a.steps.push({ go: s, near: 1 }, this.rnd() < 0.4 ? { act: { v: "lila", abs: "bird" }, secs: 4, pose: "sing" } : { act: { v: "sahi", abs: "bird" }, secs: 5, pose: "stand" });
  }

  // -------------------------------------------------------------- saying
  /** World id to the word this speaker would use to this listener. */
  ref(r: Ref | undefined, by: Who, to?: Who): Ref | undefined {
    if (!r) return;
    if (r === by) return "me"; if (r === to) return "you";
    if (r === "player") return this.name ? "n:" + this.name : "you";
    return r;
  }
  clause(k: Fact, asp: Clause["asp"], mood: Mood, by: Who, to?: Who, neg?: boolean): Clause {
    const c: Clause = { t: "clause", v: k.v, asp, mood };
    const a = this.ref(k.abs, by, to), e = this.ref(k.erg, by, to), l = this.ref(k.loc, by, to);
    if (a) c.abs = a; if (e) c.erg = e; if (l) c.loc = l; if (neg) c.neg = true;
    return c;
  }
  private back(r: Ref | undefined, by: Who, to: Who): Ref | undefined { return r === "me" ? by : r === "you" ? to : r?.startsWith("n:") ? "player" : r; }

  emit(who: Who, frames: Frame[], at?: V2, to: Who | undefined = "player") {
    const a = this.actors[who], text = sayAll(frames), near = who === "player" || this.stage === 6 || dist(a, this.player) < 15, odd = frames.some((f) => f.t === "echo");
    const u: Utterance = { id: this.uid++, who, to, frames, text, t: this.t, ttl: 2.8 + text.split(" ").length * 0.75, near, at: at && { x: at.x, z: at.z } };
    this.utterances.push(u); this.signals.push({ k: "say", u });
    if (at && who !== "player") a.point = { at, until: this.t + 3.2 };
    if (frames.some((f) => f.t === "is" && f.subj === "you" && f.pred === "what") && to === "player" && !this.name) this.asked_name = this.t;
    const how = [...frames].reverse().find((f): f is Clause => f.t === "clause");
    if (how && (how.mood === "told" || how.mood === "guess" || (how.mood === "seen" && how.asp === "done"))) a.sign = { mood: how.mood, until: this.t + u.ttl * 0.9 };
    if (who !== "player") { if (near && !odd) for (const w of plain(text).split(" ")) { if (!this.heardAt.has(w)) this.heardAt.set(w, this.t); this.heard.set(w, (this.heard.get(w) ?? 0) + 1); } if (to === "player" && dist(a, this.player) < 9) a.attend = Math.max(a.attend, a.errand ? 0 : 2.6); }
    // whoever is in earshot and did not know now has it at second hand; somebody's guess stays theirs
    for (const f of frames) if (f.t === "clause" && !f.neg && f.mood !== "ask" && f.mood !== "do" && f.mood !== "guess" && verbKind(f.v) === "tr") {
      const fact: Fact = { v: f.v, abs: this.back(f.abs, who, to ?? who), erg: this.back(f.erg, who, to ?? who), loc: this.back(f.loc, who, to ?? who) };
      if (who === "player" && !this.truth(fact, f.asp)) continue;
      if (this.told < 1 && MENDED.some((m) => key(m) === key(fact))) continue; // news of the boat goes round on the last evening
      for (const o of this.folk) if (o.id !== who && this.awake(o) && dist(o, a) < EAR && fact.erg !== o.id && !o.know.has(key(fact)) && !(f.asp === "will" && [...o.know.values()].some((k) => k.asp === "will" && k.v === fact.v && k.abs === fact.abs))) this.learn(o, fact, f.asp === "now" ? "done" : f.asp, "told", who);
    }
    if (near) this.until = this.t + u.ttl * 0.7; // nobody talks over this
    if (near) this.quiet = u.ttl * 0.62 + (this.stage < 2 ? 4.2 : 1.8) + this.rnd() * 2.2;
    return u;
  }
  private cue(who: PersonId, frames: Frame[] | (() => Frame[]), wait = 0.6, at?: () => V2 | undefined, then?: () => void) { this.cues.push({ who, frames: typeof frames === "function" ? frames : () => frames, wait, at, then }); }

  private truth(f: Fact, asp: Clause["asp"]) {
    const m = (h: Fact) => h.v === f.v && (!f.abs || h.abs === f.abs) && (!f.erg || h.erg === f.erg) && (!f.loc || h.loc === f.loc || this.placeOf(h as Happening) === f.loc);
    if (asp === "now") return this.happenings.some(m);
    if (asp === "done") return this.past.some(m);
    return Object.values(this.actors).some((a) => a.soon && m(a.soon));
  }
  waterNow(v: WaterId, p: V2): boolean {
    const shore = Math.abs(land(p.x, p.z) - this.sea) < 1.15;
    switch (v) {
      case "oma": return shore && this.rising; case "sela": return shore && !this.rising;
      case "luru": return streamDist(p.x, p.z) < 4; case "noa": return POOLS.some((q) => dist(p, q) < q.r + 3.5);
      case "tiki": return dist(p, WATERS.tiki) < 6.5; case "hasha": return dist(p, WATERS.hasha) < 8;
      case "piso": return this.rain > 0.5; case "bolu": return dist(p, PLACES.fire) < 6 && this.boiling;
    }
  }
  get boiling() { return this.happenings.some((h) => h.v === "numa") || this.tod > 0.72 || this.night; }

  /** How useful a sentence is to someone still learning: one new word at a time, and each word three times before the next few. */
  private novelty(fs: Frame[]) {
    const said = plain(sayAll(fs)), early = this.stage < 3; let fresh = 0, green = 0;
    for (const w of said.split(" ")) { const n = this.heard.get(w) ?? 0; if (!n) fresh++; else if (n < 3) green++; }
    let open = 0; for (const [w, n] of this.heard) if (n < 3 && this.t - (this.heardAt.get(w) ?? 0) < 45) open++;
    const s = fresh > 2 ? 0.02 : early && fresh === 2 ? (open ? 0.05 : 1.2) : fresh ? (early && open > 2 ? 0.15 : 1.7 / fresh) : green ? 2.6 : 0.8;
    return s / (1 + (this.pinged.get(said) ?? 0) * (early ? 0.7 : 1.4));
  }
  /** What is talked about grows with the story: first what is in view, then what is over, then what was heard or guessed. */
  private ripe(f: Clause) { return f.asp === "now" && f.mood === "seen" ? true : this.stage === 2 ? f.mood === "seen" && f.asp === "done" : this.stage > 2; }
  /** Someone who has the same news another way says so: the same words with another ending. */
  private echoes(a: Actor, f: Frame[]) {
    const c = f[0]; if (this.stage < 3 || this.stage > 4 || c.t !== "clause" || c.asp !== "done" || this.t - this.paired < 20) return;
    const k = [...a.know.values()].find((k) => k.v === c.v && k.asp === "done" && this.ref(k.abs, a.id, "player") === c.abs && this.ref(k.erg, a.id, "player") === c.erg); if (!k) return;
    for (const o of this.folk) { const q = o.know.get(key(k)); if (o !== a && q && q.asp === "done" && q.mood !== k.mood && this.awake(o) && dist(o, this.player) < 10) { this.paired = this.t; this.cueWait = 1.4 + sayAll(f).length * 0.09; this.cue(o.id as PersonId, [this.clause(q, "done", q.mood, o.id, "player")], 0, () => this.teller(q, o)); return; } }
  }
  /** Where the person is who told them, to be pointed at while saying so. */
  private teller(k: Know, a: Actor): V2 | undefined { const o = k.mood === "told" && k.from && this.actors[k.from]; return o && !o.hidden && dist(o, a) < SIGHT ? o : undefined; }
  /** The last evening. The same news goes round the fire: one worked it out, one saw it, one was told. All of it is so. */
  private news(dt: number) {
    const here = this.folk.filter((a) => this.awake(a) && dist(a, PLACES.fire) < 4.5); this.gathered += dt;
    if (this.told === 1) { if (!this.cues.length && this.cueWait < 0) this.told = 2; return; }
    if (here.length < 4 && this.gathered < 16) return;
    this.told = 1; this.cues = []; this.cueWait = 0.8;
    const line = (a: Actor, f: Fact) => this.cue(a.id as PersonId, () => { const k = a.know.get(key(f)); return [k ? this.clause(k, "done", k.mood, a.id, "player") : C("oki", "seen", "done", { erg: "me", neg: true })]; }, 0.9, () => { const k = a.know.get(key(f)); return k && this.teller(k, a); });
    const known = new Map<string, Fact>(MENDED.map((f) => [key(f), f]));
    for (const a of here) for (const k of a.know.values()) if (k.asp === "done" && k.mood === "seen" && verbKind(k.v) === "tr" && k.v !== "oki") known.set(key(k), k);
    const used = new Set<Actor>(), free = (f: Fact) => here.filter((a) => a.id !== f.erg && !used.has(a)), has = (a: Actor, f: Fact) => a.know.get(key(f))?.mood;
    const saw = (f: Fact) => here.find((a) => has(a, f) === "seen" && a.id !== f.erg) ?? here.find((a) => a.id === f.erg), blank = (f: Fact) => free(f).filter((a) => !a.know.has(key(f)));
    // what the boat itself gives away can be worked out by someone who was not there: the mast is up, the rope is in it, the hole is shut
    const worked = MENDED.find((f) => saw(f) && blank(f).length > 1) ?? MENDED.find((f) => saw(f) && blank(f).length);
    if (worked) { const [g, h = free(worked).find((a) => a !== g && has(a, worked) === "told")] = blank(worked).sort((a, b) => +(b.id === "pim") - +(a.id === "pim")); this.learn(g, worked, "done", "guess"); used.add(g); line(g, worked); line(saw(worked)!, worked); if (h) { used.add(h); line(h, worked); } }
    const heard = [...known.values()].filter((f) => f !== worked && saw(f) && blank(f).length).sort((a, b) => blank(b).length - blank(a).length).slice(0, worked ? 1 : 2);
    for (const f of heard) { const h = blank(f)[0]; if (!h) continue; used.add(h); line(saw(f)!, f); line(h, f); }
  }
  private talk(dt: number) {
    this.cueWait -= dt; this.quiet -= dt; this.far -= dt;
    const p = this.player;
    if (this.cues.length) {
      const c = this.cues[0];
      if (this.cueWait <= 0) {
        const a = this.actors[c.who];
        if (!this.awake(a)) this.cues.shift(); else if (this.stage === 6 || dist(a, p) < 13) { this.cues.shift(); const at = c.at?.(); const u = this.emit(c.who, c.frames(), at); this.cueWait = u.ttl * 0.75 + (this.cues[0]?.wait ?? 0); c.then?.(); }
        else if (this.cueWait < -9) this.cues.shift();
      }
      return;
    }
    if (this.stage === 0 || this.stage === 6 || this.fade > 0) return;
    if (this.quiet <= 0) {
      let best: { a: Actor; f: Frame[]; at?: V2; s: number } | undefined;
      for (const a of this.folk) {
        if (!this.awake(a) || dist(a, p) > 11) continue;
        const offer = (f: Frame[], w: number, at?: V2) => { const s = w * this.novelty(f) * (0.75 + this.rnd() * 0.5); if (!best || s > best.s) best = { a, f, at, s }; };
        for (const [f, w, at] of this.thoughts(a)) if (f[0].t !== "clause" || this.ripe(f[0])) offer(f, w, at);
      }
      if (best && best.s > 0.22) { const k = plain(sayAll(best.f)); this.pinged.set(k, (this.pinged.get(k) ?? 0) + 1); this.emit(best.a.id, best.f, best.at); this.echoes(best.a, best.f); }
      else this.quiet = 1.5;
    }
    if (this.far <= 0) { // the others gossip out of the player's sight too
      this.far = 5;
      const who = this.folk.filter((a) => this.awake(a) && dist(a, p) > 15);
      for (const a of who) {
        const b = who.find((o) => o !== a && dist(o, a) < 5); if (!b) continue;
        const k = [...a.know.values()].find((k) => k.abs !== b.id && k.erg !== b.id && !b.know.has(key(k)) && k.asp !== "now"); if (!k) continue;
        this.emit(a.id, [this.clause(k, k.asp, k.mood, a.id, b.id)], undefined, b.id); break;
      }
    }
  }
  /** Everything this person could truthfully say now, with a weight. */
  private thoughts(a: Actor): [Frame[], number, V2 | undefined][] {
    const out: [Frame[], number, V2 | undefined][] = [], id = a.id;
    if (a.now && a.now.t0 < this.t - 0.8) out.push([[this.clause(a.now, "now", "seen", id, "player")], 1.1, a.now.abs && a.now.abs !== id ? this.locate(a.now.abs, a) : undefined]);
    for (const k of a.know.values()) {
      if ((k.abs === "player" && k.v === "oki") || (k.asp === "now" && !this.happenings.some((h) => key(h) === key(k)))) continue;
      if (k.asp === "done" && this.stage > 2 && this.told < 2 && MENDED.some((f) => key(f) === key(k))) continue;
      const w = this.stage === 5 && k.asp === "will" ? 4 : k.asp === "now" ? 1 : this.stage < 3 ? 0.35 : k.mood === "seen" ? 0.7 : k.mood === "told" ? 0.9 : 1.1, who = k.erg ?? k.abs;
      if (k.asp === "now" && who && who in this.actors && dist(this.actors[who as Who], this.player) > 11) continue; // out of the visitor's sight
      out.push([[this.clause(k, k.asp, k.mood, id, "player")], w, k.asp === "now" && who ? this.locate(who, a) : this.teller(k, a)]);
    }
    for (const v of ["oma", "sela", "luru", "noa", "tiki", "hasha", "piso", "bolu"] as WaterId[]) if (this.waterNow(v, a) && dist(a, this.player) < 8) {
      const at = v === "piso" ? undefined : v === "bolu" ? PLACES.fire : this.locate("w:" + v, this.player);
      out.push([[C(v, "seen")], 1.2, at]);
      if (v !== "piso" && v !== "bolu") out.push([[{ t: "is", subj: "this", pred: "w:" + v }], 0.7, at]);
    }
    if (id === "pim") for (const r of ["boat", "fish", "rope", "pole", "fire", "fruit", "bird", "hut", "net", "stone", "tree", "bowl"]) { const q = this.locate(r, a); if (q && dist(q, this.player) < (this.stage < 2 && (r === "boat" || r === "rope") ? 12 : 6)) out.push([[{ t: "is", subj: "this", pred: r }], this.stage < 2 ? 1.2 : 0.8, q]); }
    return out;
  }

  // -------------------------------------------------------------- the player's three verbs: point, use, speak
  nearest(max = EAR, awake = true) { return this.folk.filter((a) => !a.hidden && (!awake || this.awake(a)) && dist(a, this.player) < max).sort((a, b) => dist(a, this.player) - dist(b, this.player))[0]; }
  /** Point at something; whoever is near says what it is, or what it is doing. */
  point(r: Ref, at: V2) {
    this.pointed = { ref: r, t: this.t }; this.player.point = { at, until: this.t + 2.5 };
    if (this.stage === 0) this.intro_skip();
    const a = this.folk.filter((q) => this.awake(q) && dist(q, this.player) < 10 && (q.id !== r || this.stage === 5)).sort((x, y) => (y.id === r ? 1 : 0) - (x.id === r ? 1 : 0) || dist(x, this.player) - dist(y, this.player))[0] ?? (r in PEOPLE && dist(this.actors[r as Who], this.player) < 10 && this.awake(this.actors[r as Who]) ? this.actors[r as Who] : undefined);
    const asleep = r in PEOPLE && this.actors[r as Who].pose === "lie" ? this.actors[r as Who] : undefined;
    if (!a && asleep && dist(asleep, this.player) < 12) { this.wake(asleep); this.reply(asleep, [{ t: "bit", ref: "what", kase: "abs" }]); return; }
    if (!a || this.stage === 6) return;
    this.cues = this.cues.filter((c) => c.then); this.cueWait = Math.max(this.cueWait, 2.5);
    this.emit(a.id, this.tell(a, r, at), at);
  }
  private tell(a: Actor, r: Ref, at: V2): Frame[] {
    const n = this.pinged.get("@" + r) ?? 0; this.pinged.set("@" + r, n + 1);
    if (r === "player") { const p = this.player.now; return p ? [this.clause(p, "now", "seen", a.id, "player")] : [{ t: "is", subj: "you", pred: this.name ? "n:" + this.name : "what" }]; }
    if (this.stage === 5 && (r === "pim" || r === "hesh" || r === "boat")) { const b = r === "boat" ? a : this.actors[r as Who], k = [...b.know.values()].find((k) => k.v === "velu" && k.abs === "boat" && k.asp === "will"); if (k && b === a) return [this.clause(k, k.asp, k.mood, a.id, "player")]; }
    if (isWaterRef(r)) { const v = r.slice(2) as WaterId; return n % 2 === 0 ? [C(v, "seen")] : [{ t: "is", subj: "this", pred: r }]; }
    const who = this.actors[r as Who], doing = this.happenings.find((h) => h.erg === r || h.abs === r);
    if (doing && (n % 2 === 1 || who?.pose === "lie")) return [this.clause(doing, "now", "seen", a.id, "player")];
    return [{ t: "is", subj: r === a.id ? "me" : "this", pred: r }];
  }

  /** What the use key would do here. */
  usable(): "pick" | "fill" | "put" | "sit" | "stand" | undefined {
    const p = this.player; if (this.stage === 0 && this.t < 2) return; if (this.stage === 6) return;
    if (p.pose === "sit") return "stand";
    const w = atWater(p) ?? (Math.abs(land(p.x, p.z) - this.sea) < 0.3 ? (this.rising ? "oma" : "sela") : undefined);
    if (p.carry?.kind === "bowl" && w && p.carry.fill !== w) return "fill";
    if (!p.carry && this.reach()) return "pick";
    if (dist(p, PLACES.fire) < 4.2) return "sit";
    if (p.carry) return "put";
  }
  private reach() { return this.items.filter((i) => !i.gone && !i.by && i.kind !== "bones" && i.kind !== "net" && !this.eater(i) && dist(i, this.player) < 1.9).sort((a, b) => dist(a, this.player) - dist(b, this.player))[0]; }
  use() {
    const p = this.player, u = this.usable();
    if (u === "stand") { p.pose = "stand"; this.stop(p); }
    else if (u === "sit") { p.pose = "sit"; p.speed = 0; const s = this.seat("player"); p.x = s.x; p.z = s.z; p.dir = Math.atan2(-p.x, PLACES.fire.z - p.z); this.begin(p, { v: "sahi", abs: "player" }); }
    else if (u === "fill") { p.carry!.fill = atWater(p) ?? (this.rising ? "oma" : "sela"); this.signals.push({ k: "fill" }); const a = this.nearest(9); if (a) this.cue(a.id as PersonId, [{ t: "is", subj: "this", pred: "w:" + p.carry!.fill }], 0.5, () => p); }
    else if (u === "put") { const i = p.carry!; p.carry = undefined; i.by = undefined; i.x = p.x + Math.sin(p.dir) * 0.8; i.z = p.z + Math.cos(p.dir) * 0.8; this.stop(p); this.signals.push({ k: "put" }); }
    else if (u === "pick") {
      const i = this.reach()!;
      if (i.kind === "pole") {
        this.signals.push({ k: "fail" }); p.point = undefined;
        const a = this.nearest(11); if (a && this.t - this.named > 5) { this.named = this.t; this.cue(a.id as PersonId, [{ t: "bit", ref: "you", kase: "erg", neg: true }, { t: "bit", ref: "tam", kase: "erg" }], 0.4); this.cueWait = 0.5; }
        return u;
      }
      p.carry = i; i.by = "player"; this.begin(p, { v: "velu", abs: i.kind, erg: "player" }); this.signals.push({ k: "pick" });
      const a = this.nearest(13); if (a && !this.handled.has(i.kind)) { this.handled.add(i.kind); this.cues = this.cues.filter((c) => c.then); this.cueWait = 0.5; this.cue(a.id as PersonId, [{ t: "is", subj: "this", pred: i.kind }], 0, () => p); }
    }
    return u;
  }

  /** Say something in the language. The nearest person answers what was actually said. */
  speak(text: string): Utterance | undefined {
    const name = this.nameIn(text);
    if (name) {
      this.name = name; this.asked_name = -1; const u = this.emit("player", [{ t: "is", subj: "me", pred: "n:" + name }]); u.text = text.trim();
      const a = this.nearest(12); if (a && this.stage < 6) { this.cues = this.cues.filter((c) => c.then && !this.wantsName); this.reply(a, [{ t: "is", subj: "you", pred: "n:" + name }, { t: "yes" }]); }
      return u;
    }
    const ps = parse(text, this.name); if (!ps.length) return;
    const frames: Frame[] = ps.map((p) => p.trouble && !p.frame ? { t: "echo", word: p.words?.[0] ?? "an" } : p.frame!);
    const u = this.emit("player", frames); u.text = text.trim();
    this.signals = this.signals.filter((s) => s.k !== "say" || s.u !== u); this.signals.push({ k: "say", u });
        // a sleeper hears only "wake"
    const wake = ps.find((p) => p.frame?.t === "clause" && p.frame.v === "toru" && p.frame.mood === "do")?.frame as Clause | undefined;
    if (wake) { const s = this.folk.filter((a) => a.pose === "lie" && !a.hidden && dist(a, this.player) < 9 && (!wake.abs || wake.abs === a.id || wake.abs === "you")).sort((a, b) => dist(a, this.player) - dist(b, this.player))[0]; if (s) { this.wake(s); this.reply(s, [{ t: "bit", ref: "what", kase: "abs" }]); return u; } }
    const called = ps.length === 1 && ps[0].frame?.t === "bit" && ps[0].frame.ref in PEOPLE ? this.actors[ps[0].frame.ref as Who] : undefined;
    if (called?.pose === "lie" && !called.hidden && dist(called, this.player) < 12) { this.wake(called); this.reply(called, [{ t: "bit", ref: "what", kase: "abs" }]); return u; }
    const named = ps.map((p) => p.frame).find((f) => f?.t === "bit" && f.ref in PEOPLE && f.kase === "abs") as { ref: Ref } | undefined;
    const a = (ps.length > 1 && named && dist(this.actors[named.ref as Who], this.player) < 14 && this.awake(this.actors[named.ref as Who]) ? this.actors[named.ref as Who] : undefined) ?? this.nearest(9);
    if (!a || this.stage === 6) return u;
    this.cues = this.cues.filter((c) => c.then);
    const rest = named && ps.length > 1 ? ps.filter((p) => p.frame !== (named as unknown as Frame)) : ps;
    const answer = () => rest.slice(0, 2).flatMap((p) => this.respond(a, p)).slice(0, 3), out = answer();
    // a request is acted on once; anything else is judged again at the moment they open their mouth, because things move
    if (out.length) this.reply(a, rest.some((p) => p.frame?.t === "clause" && p.frame.mood === "do") ? out : () => { const now = answer(); return now.length ? now : out; });
    return u;
  }
  /** The name in this sentence, if it gives one. "No Mara" always does; one word is enough when somebody has just asked. */
  private nameIn(text: string): string | undefined {
    const w = plain(text).split(" "), x = w[w.length - 1], asked = this.asked_name >= 0 && this.t - this.asked_name < 90 && !this.name;
    if (!x || x.length < 2 || x in PEOPLE || ["me", "an", "ba", "ta", "si", "no"].includes(x)) return;
    const strange = !isWord(x) && !NOT_NAMES.has(x);
    if (w.length === 2 && w[0] === "no" && (strange || (asked && !["na", "e"].includes(x)))) return cap(x);
    if (!asked) return;
    if (w.length === 1 && (strange || (isWord(x) && /^\p{Lu}/u.test(text.trim())))) return cap(x);
    if (strange && w.length < 7 && w.slice(0, -1).some((q) => ["name", "names", "im", "am", "me", "called"].includes(q))) return cap(x);
  }
  private sees(a: Actor, r?: Ref) { const o = r && r in this.actors ? this.actors[r as Who] : undefined; return !!o && !o.hidden && (o === a || dist(o, a) < SIGHT); }
  private reply(a: Actor, f: Frame[] | (() => Frame[]), at?: V2) { a.attend = a.errand ? 1.5 : 5; /* sent on an errand, they answer and go */ this.cues.unshift({ who: a.id as PersonId, frames: typeof f === "function" ? f : () => f, wait: 0, at: at ? () => at : undefined }); this.cueWait = 0.75; }

  /** Public so that tests can put questions directly. */
  respond(a: Actor, p: ReturnType<typeof parse>[number]): Frame[] {
    const me = a.id, YES: Frame = { t: "yes" }, NO: Frame = { t: "no" };
    const unseen: Frame = C("oki", "seen", "done", { erg: "me", neg: true });
    if (p.trouble === "unknown") return [{ t: "echo", word: p.words![0] }];
    if (p.trouble === "erg-on-intransitive") return [p.frame!.t === "clause" ? { t: "bit", ref: this.ref(this.back((p.frame as Clause).abs, "player", me), me, "player") ?? "what", kase: "abs" } : NO, ...this.respond(a, { frame: p.frame })];
    if (p.trouble && !p.frame) return [{ t: "bit", ref: "what", kase: "abs" }];
    if (p.trouble) return [{ t: "bit", ref: "what", kase: "erg" }];
    const f = p.frame!, R = (r?: Ref) => (r === "this" ? this.pointed && this.t - this.pointed.t < 20 ? this.pointed.ref : this.closest() : this.back(r, "player", me));
    if (f.t === "yes") { return []; }
    if (f.t === "no") return [];
    if (f.t === "echo") return [{ t: "bit", ref: "what", kase: "abs" }];
    if (f.t === "is") {
      const flip = f.subj === "what" ? { s: f.pred, q: "what" } : { s: f.subj, q: f.pred }, s = R(flip.s), q = flip.q;
      if (q === "what") { if (s === "player") return [{ t: "is", subj: "you", pred: this.name ? "n:" + this.name : "what" }]; return [{ t: "is", subj: s === me ? "me" : "this", pred: s ?? "what" }]; }
      const t = R(q), waters = isWaterRef(s) && isWaterRef(t), same = s === t || (waters && this.waterNow(t!.slice(2) as WaterId, this.player)) || (q.startsWith("n:") && s === "player");
      if (same !== !!f.neg) return [YES, { t: "is", subj: f.subj === "me" ? "you" : f.subj === "you" ? "me" : f.subj, pred: this.ref(t, me, undefined) ?? "what" }];
      return [NO, { t: "is", subj: f.subj === "me" ? "you" : f.subj === "you" ? "me" : "this", pred: s === "player" ? (this.name ? "n:" + this.name : "what") : s ?? "what" }];
    }
    if (f.t === "bit") {
      const r = R(f.ref)!;
      if (f.ref === "what") return a.now ? [this.clause(a.now, "now", "seen", me, "player")] : [NO];
      if (r === "player") return [this.name ? { t: "is", subj: "you", pred: "n:" + this.name } : { t: "is", subj: "you", pred: "what" }];
      if (r === me) return a.now ? [YES, this.clause(a.now, "now", "seen", me, "player")] : [YES, { t: "bit", ref: "what", kase: "abs" }];
      return this.where(a, r);
    }
    const g: Fact = { v: f.v, abs: R(f.abs), erg: R(f.erg), loc: f.loc === "what" ? "what" : R(f.loc) };
    if (f.mood === "do") return this.obey(a, f, g);
    if (f.mood === "ask") return this.answer(a, f, g);
    // a claim -----------------------------------------------------------------
    if (verbKind(f.v) === "water") {
      const v = f.v as WaterId, L = f.loc && f.loc !== "what" ? { loc: f.loc } : {};
      if (f.loc === "what") return this.where(a, "w:" + v);
      if (f.asp === "done") { const k = a.know.get(key({ v })); return !k ? [unseen] : f.neg ? [NO, C(v, "seen", "done")] : [YES, C(v, "seen", "done")]; }
      if (f.asp === "will") return [{ t: "bit", ref: "what", kase: "abs" }];
      const at = g.loc ? this.locate(g.loc, a) : this.player;
      if (!at || (v === "bolu" && dist(at, a) > SIGHT)) return [unseen]; // where the land puts water everyone knows; a pot has to be seen
      const real = this.waterNow(v, at);
      if (real !== !!f.neg) return [YES, C(v, "seen", "now", { ...L, ...(f.neg && { neg: true }) })];
      const w = real ? v : WATERS_OF.find((q) => this.waterNow(q, at) && (q !== "bolu" || dist(at, a) < SIGHT));
      return [NO, w ? C(w, "seen", "now", L) : C(v, "seen", "now", { ...L, neg: true })];
    }
    if (g.erg && !isAnimate(g.erg) && !(isWaterRef(g.erg) && f.v === "velu")) {
      this.giggle(a); // "the fish eats Bua"
      const real = this.known(a, { v: f.v, abs: g.erg, erg: g.abs }) ?? this.known(a, { v: f.v, abs: g.erg });
      return [{ t: "bit", ref: this.ref(g.erg, me, "player")!, kase: "erg", neg: true }, ...(real ? [this.clause(real, real.asp, real.mood, me, "player")] : g.abs && isAnimate(g.abs) ? [{ t: "bit", ref: this.ref(g.abs, me, "player")!, kase: "erg" } as Frame] : [])];
    }
    if (f.v === "yo") { const w = this.where(a, g.abs ?? me)[0]; const right = w.t === "clause" && this.back(w.loc, me, "player") === g.loc; return w.t === "clause" && w.v === "oki" ? [w] : right === !f.neg ? [YES, w] : [NO, w]; }
    const hit = this.known(a, g, f.asp);
    if (hit && !f.neg) {
      const you = this.known(this.player, g, f.asp), mine = g.erg === "player" || (!g.erg && g.abs === "player");
      if (f.mood === "seen" && !you && !mine && f.asp !== "will") return [C("oki", "seen", "done", { erg: "you", neg: true })]; // you did not see that
      return [YES, this.clause(hit, hit.asp, hit.mood, me, "player")];
    }
    if (hit && f.neg) return [NO, this.clause(hit, hit.asp, hit.mood, me, "player")];
    const doer = verbKind(f.v) === "tr" ? g.erg : g.abs, plainToSee = f.asp === "now" && this.sees(a, doer), doing = this.happenings.find((h) => (h.erg ?? h.abs) === doer);
    if (f.neg) return plainToSee ? [YES, this.clause(g, "now", "seen", me, "player", true)] : [unseen];
    if (plainToSee && verbKind(f.v) === "intr") return [NO, ...(doing ? [this.clause(doing, "now", "seen", me, "player")] : [])];
    const near = this.known(a, { v: g.v, abs: g.abs }) ?? (g.erg && this.known(a, { v: g.v, erg: g.erg })) ?? this.known(a, { v: g.v });
    if (near) { const swap = near.erg && near.erg !== g.erg && g.erg; return [NO, ...(swap ? [{ t: "bit", ref: this.ref(g.erg, me, "player")!, kase: "erg", neg: true } as Frame] : []), this.clause(near, near.asp, near.mood, me, "player")]; }
    return plainToSee ? [NO, ...(doing ? [this.clause(doing, "now", "seen", me, "player")] : [])] : [unseen];
  }
  private closest(): Ref | undefined {
    const p = this.player, c: [Ref, number][] = this.items.filter((i) => !i.gone && i.kind !== "bones").map((i) => [i.kind, i.by === "player" ? 0 : dist(i, p)]);
    if (!this.boat.away) c.push(["boat", dist(this.boat, p) - 1.5]); c.push(["fire", dist(PLACES.fire, p)], ["tree", dist(PLACES.tree, p)], ["bird", dist(this.actors.bird, p)]);
    const w = atWater(p); if (w) c.push(["w:" + w, 1.4]);
    return c.sort((a, b) => a[1] - b[1])[0]?.[0];
  }
  private known(a: Actor, f: Fact, asp?: Clause["asp"]): Know | undefined {
    const m = (h: Fact) => h.v === f.v && (["abs", "erg"] as const).every((k) => !f[k] || f[k] === "what" || h[k] === f[k]) && (!f.loc || f.loc === "what" || h.loc === f.loc || (!h.loc && !!this.locate(h.erg ?? h.abs ?? "", a) && this.placeOf(this.locate(h.erg ?? h.abs ?? "", a)!) === f.loc));
    const own: Know[] = a.now ? [{ ...a.now, asp: "now", mood: "seen", t: this.t }] : [];
    const live: Know[] = this.happenings.filter((h) => dist(h, a) < SIGHT).map((h) => ({ v: h.v, abs: h.abs, erg: h.erg, loc: h.loc, asp: "now", mood: "seen", t: this.t }));
    return [...own, ...live, ...[...a.know.values()].reverse()].find((k) => m(k) && (!asp || k.asp === asp));
  }
  private where(a: Actor, r: Ref): Frame[] {
    const me = a.id, plan = r === "boat" && [...a.know.values()].find((k) => k.v === "velu" && k.abs === "boat" && k.asp === "will");
    if (plan) return [this.clause(plan, plan.asp, plan.mood, me, "player")];
    const fixed = r in FIXED && !(r === "boat" && this.boat.away), seen = this.locate(r, a), s = seen && dist(seen, a) < SIGHT ? { loc: this.placeOf(seen), x: seen.x, z: seen.z, t: this.t } : a.seenAt.get(r), abs = this.ref(r, me, "player")!;
    const now = r === me ? { loc: this.placeOf(a), x: a.x, z: a.z, t: this.t } : s;
    if (fixed) { const q = this.locate(r, a)!; if (isWaterRef(r)) { const d = dist(q, a) < 6; a.point = { at: q, until: this.t + 3 }; return d ? [{ t: "is", subj: "this", pred: r }] : [C("yo", "seen", "now", { abs })]; } a.point = { at: q, until: this.t + 3 }; return dist(q, a) < 7 ? [{ t: "is", subj: "this", pred: r }] : [C("yo", "seen", "now", { abs })]; }
    if (now) { a.point = { at: { x: now.x, z: now.z }, until: this.t + 3 }; const live = this.t - now.t < 2; return [C("yo", "seen", live ? "now" : "done", { abs, ...(now.loc && now.loc !== r && { loc: now.loc }) })]; }
    const still = this.item(r); if (still && !still.by && ["rope", "pole", "bowl", "net", "fruit", "stone"].includes(r)) { const loc = this.placeOf(still); a.point = { at: { x: still.x, z: still.z }, until: this.t + 3 }; return [C("yo", "guess", "now", { abs, ...(loc && { loc }) })]; }
    return [C("oki", "seen", "done", { abs, erg: "me", neg: true })];
  }
  private answer(a: Actor, f: Clause, g: Fact): Frame[] {
    const me = a.id, wh = f.abs === "what" || f.erg === "what" || f.loc === "what";
    if (verbKind(f.v) === "water") { const v = f.v as WaterId; if (f.loc === "what") return this.where(a, "w:" + v); return this.waterNow(v, a) ? [{ t: "yes" }, C(v, "seen")] : [{ t: "no" }]; }
    if (f.loc === "what" || (f.v === "yo" && !wh)) {
      const s = f.v === "yo" || f.v === "ulu" ? this.where(a, g.abs ?? me) : undefined;
      if (s) { const w = s[0]; if (wh || w.t !== "clause") return s; return this.back(w.loc, me, "player") === g.loc ? [{ t: "yes" }, w] : [{ t: "no" }, w]; }
      const k = this.known(a, g, f.asp === "now" ? undefined : f.asp); if (k && (k.loc || k.v !== "velu")) return [this.clause({ ...k, loc: k.loc ?? this.placeOf(this.locate(k.erg ?? k.abs ?? "", a) ?? a) }, k.asp, k.mood, me, "player")];
    }
    const k = this.known(a, g, f.asp) ?? (wh ? this.known(a, g) : undefined);
    if (k) return [...(wh ? [] : [{ t: "yes" } as Frame]), this.clause(k, k.asp, k.mood, me, "player")];
    if (!wh) { const n = this.known(a, { v: g.v, abs: g.abs }) ?? (g.erg ? this.known(a, { v: g.v, erg: g.erg }) : undefined); if (n) return [{ t: "no" }, this.clause(n, n.asp, n.mood, me, "player")]; }
    return [C("oki", "seen", "done", { erg: "me", neg: true })];
  }
  private giggle(a: Actor) { if (a.now?.v === "kiki" || a.pose === "laugh") return; a.pose = "laugh"; a.steps.unshift({ act: { v: "kiki", abs: a.id }, secs: 2.6, pose: "laugh" }); this.stop(a); a.left = 0; this.signals.push({ k: "laugh" }); }
  private override(a: Actor, steps: Step[]) { this.stop(a); if (a.carry) steps.unshift({ put: a.carry }); a.pose = "stand"; a.left = 0; a.steps = steps; a.attend = 0; a.errand = true; }

  private obey(asked: Actor, f: Clause, g: Fact): Frame[] {
    let a = asked; const doer = verbKind(f.v) === "tr" ? g.erg : g.abs;
    if (doer && doer in PEOPLE && doer !== a.id) { a = this.actors[doer as Who]; if (a.pose === "lie" && dist(a, asked) < SIGHT) return [{ t: "no" }, C("meli", "seen", "now", { abs: a.id })]; if (dist(a, asked) > 14 || !this.awake(a)) return [{ t: "no" }, ...this.where(asked, a.id)]; }
    if (doer === "player") return [{ t: "bit", ref: "me", kase: verbKind(f.v) === "tr" ? "erg" : "abs", neg: true }];
    if (doer && !isAnimate(doer)) { this.giggle(asked); return [{ t: "bit", ref: doer, kase: verbKind(f.v) === "tr" ? "erg" : "abs", neg: true }]; }
    if (f.neg) return [{ t: "yes" }];
    const p = this.player, self = a.id, will = (x: Fact): Frame[] => [{ t: "yes" }, this.clause(x, "will", "seen", asked.id, "player")], to = g.loc && g.loc !== "what" ? this.locate(g.loc, a) : undefined;
    const thenDo = (v: VerbId, pose: Pose, secs = 9): Frame[] => { a.soon = { v, abs: self }; this.override(a, [...(to ? [{ go: to, near: 1.8 } as Step] : []), { act: a.soon, secs, pose }]); return will(g.loc && to ? { ...a.soon, loc: g.loc } : a.soon); };
    switch (f.v) {
      case "lila": return thenDo("lila", "sing"); case "sahi": return thenDo("sahi", "sit"); case "kiki": return thenDo("kiki", "laugh", 4);
      case "meli": return this.night ? thenDo("meli", "lie", 60) : [{ t: "no" }, C("meli", "seen", "now", { abs: "me", neg: true })];
      case "ulu": { this.override(a, to ? [{ go: to, near: 1.8 }] : Array.from({ length: 5 }, () => ({ go: p as V2, near: 2, run: true }) as Step).flatMap((s) => [s, { act: { v: "oki", abs: "player", erg: self }, secs: 2, pose: "stand", face: p } as Step])); return will({ v: "ulu", abs: self, ...(g.loc && to && { loc: g.loc }) }); }
      case "velu": {
        if (!g.abs || g.abs === "what") return [{ t: "bit", ref: "what", kase: "abs" }];
        if (g.abs === "pole") {
          if (self !== "tam") return [{ t: "bit", ref: "me", kase: "erg", neg: true }, { t: "bit", ref: "tam", kase: "erg" }];
          if (this.stage < 3) return [{ t: "no" }];
          this.fetchPole(); return will({ v: "velu", abs: "pole", erg: "tam", loc: "boat" });
        }
        const i = this.items.filter((i) => i.kind === g.abs && !i.gone && !i.by).sort((x, y) => dist(x, a) - dist(y, a))[0];
        if (!i || g.abs === "net") return this.where(a, g.abs)[0].t === "clause" ? [{ t: "no" }, ...this.where(a, g.abs)] : [{ t: "no" }];
        if (i.kind === "rope" && this.stage === 1) return [{ t: "no" }, { t: "bit", ref: "you", kase: "erg" }];
        a.soon = { v: "velu", abs: i.kind, erg: self };
        this.override(a, [{ go: i, near: 0.9 }, { pick: i }, { go: to ?? p, near: 1.7 }, { put: i }]); return will({ ...a.soon, ...(to && { loc: g.loc }) });
      }
      case "pua": case "suli": case "numa": case "tamo": {
        if (!g.abs) return [{ t: "bit", ref: "what", kase: "abs" }];
        const food = f.v === "pua" ? ["fish", "fruit"].includes(g.abs) : f.v === "suli" ? ["w:luru", "w:tiki", "w:piso"].includes(g.abs) : f.v === "numa" ? g.abs === "fish" : ["boat", "net"].includes(g.abs);
        if (!food) { this.giggle(asked); return [{ t: "bit", ref: this.ref(g.abs, asked.id, "player")!, kase: "abs", neg: true }]; }
        const q = this.locate(g.abs, a); if (!q) return [{ t: "no" }];
        a.soon = { v: f.v, abs: g.abs, erg: self };
        const it = f.v === "pua" || f.v === "numa" ? this.items.filter((i) => i.kind === g.abs && !i.gone && !i.by && !this.taken(i)).sort((x, y) => dist(x, a) - dist(y, a))[0] : undefined;
        if ((f.v === "pua" || f.v === "numa") && !it) { a.soon = undefined; return [{ t: "no" }]; }
        this.override(a, [{ go: it ?? q, near: g.abs === "boat" ? 2.3 : 1.2 }, { act: a.soon, secs: 6, pose: f.v === "pua" ? "eat" : f.v === "suli" ? "drink" : f.v === "numa" ? "cook" : "mend", face: it ?? q, need: it }]); return will(a.soon);
      }
      case "toru": return [{ t: "no" }];
      default: return [{ t: "bit", ref: "what", kase: "abs" }];
    }
  }

  // -------------------------------------------------------------- the story
  private intro() {
    const pim = this.actors.pim; pim.steps = [{ go: { x: -2.6, z: 28.2 }, near: 0.5, run: true }, { act: { v: "oki", abs: "player", erg: "pim" }, secs: 60, pose: "stand", face: PLACES.wake }];
    const P = () => this.player; this.cueWait = 3.4;
    this.cue("pim", [C("velu", "guess", "done", { abs: "you", erg: "w:oma" })], 0, () => ({ x: this.player.x - 1, z: 38 }));
    this.cue("pim", [{ t: "is", subj: "me", pred: "pim" }], 0.7, () => pim);
    this.cue("pim", [{ t: "is", subj: "you", pred: "what" }], 0.7, P, () => {});
  }
  /** Somebody has just asked who the visitor is. */
  get wantsName() { return this.asked_name >= 0 && this.t - this.asked_name < 40 && !this.name; }
  private intro_skip() { if (this.t > 14) this.toStage(1); }
  forgetCues() { this.cues = []; }
  toStage(n: number) {
    this.stage = n; if (n > 1) this.surge = 0; this.asked = -99; this.asks = 0;
    if (n === 1) {
      const pim = this.actors.pim; this.stop(pim); pim.pose = "stand"; pim.steps = [{ go: { x: -2.4, z: 25.4 }, near: 0.6, run: true }]; pim.left = 0;
      this.asked = this.t; // Ore speaks after Pim has named him
      this.cue("pim", [C("ulu", "do")], 0.4, () => this.boat); this.cue("pim", [{ t: "is", subj: "this", pred: "boat" }], 1, () => this.boat); this.cue("pim", [{ t: "is", subj: "this", pred: "ore" }], 0.6, () => this.actors.ore, () => (this.asked = this.t - 9));
    }
    if (n === 2) { const b = this.item("bowl"); if (b && !b.by) { b.x = 1.3; b.z = 24.1; } }
    if (n === 4) { this.sat = this.told = this.gathered = 0; this.signals.push({ k: "mended" }); }
  }
  private fetchPole() { const pole = this.item("pole"), t = this.actors.tam; if (!pole || pole.by || t.steps.some((s) => "pick" in s && s.pick === pole)) return; t.soon = { v: "velu", abs: "pole", erg: "tam" }; this.override(t, [{ go: pole, near: 1.2, run: true }, { pick: pole }, { go: { x: -7.4, z: 5.4 }, near: 1.4, run: true }, { go: { x: -1.5, z: 14 }, near: 1.4, run: true }, { go: { x: 1, z: 24.2 }, near: 1.2, run: true }, { put: pole }]); }

  private story(dt: number) {
    const p = this.player, ore = this.actors.ore, up = this.awake(ore), close = dist(p, ore), near = up && close < 11, A = (w = 13) => this.t - this.asked > w && !this.cues.length && this.t > this.until;
    const ask = (at: V2 | undefined, ...f: Frame[]) => { this.asked = this.t; this.asks++; ore.attend = 5; this.emit("ore", f, at); };
    const take = (i: Item) => { p.carry = undefined; this.stop(p); i.gone = true; i.by = undefined; this.signals.push({ k: "give" }); };
    const hands = (ok: (i: Item) => boolean): Item | undefined => { // held out to him; he wakes for the thing he asked for
      if (!p.carry || ore.hidden || close > 5.5 || !ok(p.carry)) return; if (!up) { if (close < 3) this.wake(ore); return; } return p.carry; };
    if (this.stage < 2) this.surge = Math.max(0, this.surge - dt * 0.011);
    if (this.stage === 0) {
      const since = this.asked_name >= 0 ? this.t - this.asked_name : 0;
      if (since > 11 && !this.reasked) { this.reasked = 1; this.cueWait = 0; this.cue("pim", [{ t: "is", subj: "me", pred: "pim" }], 0, () => this.actors.pim); this.cue("pim", [{ t: "is", subj: "you", pred: "what" }], 0.7, () => p); }
      else if (since > 16) this.toStage(1);
      else if (this.name && !this.cues.length) this.toStage(1);
      else if (close < 5 && this.t > 8) this.toStage(1);
      return;
    }
    // still nameless: Pim tries again now and then
    if (!this.name && this.stage < 4 && this.reasked < 5 && this.t - this.asked_name > 80 && !this.cues.length && this.awake(this.actors.pim) && dist(this.actors.pim, p) < 5) { this.reasked++; this.asked_name = this.t; this.cue("pim", [{ t: "is", subj: "me", pred: "pim" }], 0, () => this.actors.pim); this.cue("pim", [{ t: "is", subj: "you", pred: "what" }], 0.5, () => p); }
    if (this.stage > 1 && this.stage < 5) this.evening(A);
    if (this.stage === 1) {
      const rope = hands((i) => i.kind === "rope"), lies = this.item("rope");
      if (rope) {
        take(rope); this.boat.rope = true; this.toStage(2); this.asked = this.t; this.cues = []; this.cueWait = 0.3;
        this.cue("ore", [{ t: "yes" }, { t: "is", subj: "this", pred: "rope" }], 0.2, () => this.boat); this.cue("ore", [C("velu", "seen", "done", { abs: "rope", erg: "you" })], 0.6, () => p);
        this.cue("ore", [{ t: "is", subj: "this", pred: "bowl" }], 0.8, () => this.item("bowl")); this.cue("ore", [C("velu", "do", "now", { abs: "w:tiki" })], 0.6, () => WATERS.tiki, () => (this.asked = this.t));
      }
      else if (near && close < 6 && p.carry && p.carry.kind !== "rope" && A(6)) ask(p, { t: "is", subj: "this", pred: p.carry.kind }, { t: "bit", ref: p.carry.kind, kase: "abs", neg: true }, { t: "bit", ref: "rope", kase: "abs" });
      else if (near && lies && !lies.by && A(this.asks < 2 ? 8 : this.asks < 5 ? 14 : 21)) { const loc = this.placeOf(lies); this.asks % 3 === 2 && loc ? ask(lies, C("yo", "seen", "now", { abs: "rope", loc })) : ask(lies, C("velu", "do", "now", { abs: "rope" })); }
    } else if (this.stage === 2) {
      const c = p.carry, full = hands((i) => i.kind === "bowl" && i.fill === "tiki"), stop = this.asks ? WATERS.tiki : undefined;
      if (full) {
        take(full); this.boat.sealed = true; this.toStage(3); this.asked = this.t; this.cues = []; this.cueWait = 0.3;
        this.cue("ore", [{ t: "yes" }, { t: "is", subj: "this", pred: "w:tiki" }], 0.2, () => p); this.cue("ore", [C("velu", "seen", "done", { abs: "w:tiki", erg: "you" })], 0.5, () => p);
        this.cue("ore", [C("velu", "do", "now", { abs: "pole", erg: "tam" })], 1, undefined, () => (this.asked = this.t)); this.add("bowl", 5.6, 25.2);
      }
      else if (near && close < 6 && c?.kind === "bowl" && c.fill && A(6)) { const w = "w:" + c.fill; c.fill = undefined; ask(stop, { t: "is", subj: "this", pred: w }, { t: "bit", ref: w, kase: "abs", neg: true }, C("velu", "do", "now", { abs: "w:tiki" })); }
      else if (near && A()) this.asks % 3 === 2 && !c ? ask(this.item("bowl"), { t: "is", subj: "this", pred: "bowl" }) : ask(stop, C("velu", "do", "now", { abs: "w:tiki" }));
      else if (this.asks > 1 && !near && A(24)) { const pim = this.actors.pim; if (this.awake(pim) && dist(pim, p) < 7) { this.asked = this.t; this.emit("pim", this.waterNow("tiki", p) ? [C("tiki", "seen")] : [C("yo", "seen", "now", { abs: "w:tiki" })], WATERS.tiki); } }
    } else if (this.stage === 3) {
      const pole = this.item("pole"), tam = this.actors.tam;
      if (pole && dist(pole, this.boat) < 5 && !pole.by && (!up || dist(ore, this.boat) > 5)) { if (up && !this.night && A(9)) { this.asked = this.t; this.override(ore, [{ go: PLACES.mend, near: 0.6, run: true }, { act: { v: "tamo", abs: "boat", erg: "ore" }, secs: 13, pose: "mend", face: this.boat }]); } }
      else if (pole && dist(pole, this.boat) < 5 && !pole.by) {
        const saw = ore.know.get(key({ v: "velu", abs: "pole", erg: "tam" }))?.mood ?? "guess"; // if he was away he works it out from the pole lying there
        pole.gone = true; this.boat.mast = true; this.toStage(4); this.cue("ore", [{ t: "yes" }, C("velu", saw, "done", { abs: "pole", erg: "tam" })], 0.2, () => tam); this.cue("ore", [C("tamo", "seen", "done", { abs: "boat", erg: "me" })], 0.6, () => this.boat);
        this.cue("pim", [C("ulu", "do", "now", { loc: "fire" })], 0.8, () => PLACES.fire, () => (this.asked = this.t));
      }
      else if (near && A(15)) {
        this.asks % 3 === 1 ? ask(p, { t: "bit", ref: "you", kase: "erg", neg: true }, { t: "bit", ref: "tam", kase: "erg" }) : ask(dist(tam, ore) < 30 && this.awake(tam) ? tam : undefined, C("velu", "do", "now", { abs: "pole", erg: "tam" }));
        if (dist(tam, ore) < 9 && this.awake(tam) && !pole?.by) this.fetchPole();
      }
    } else if (this.stage === 4) {
      if (p.pose === "sit") { this.sat += dt; if (this.tod > 0.745 && this.tod < 0.79 && this.told < 2) this.news(dt); if ((this.tod > 0.78 || this.night) && this.sat > 9) { this.fade += dt * 0.5; if (this.fade > 1.2) this.toNight(); } }
      else this.fade = Math.max(0, this.fade - dt);
    } else if (this.stage === 5) this.vigilNight(dt);
    else if (this.stage === 6) this.ending(dt);
  }
  /** The fire is where dark hours go by. Someone says so before the others go to sleep, and Hesh says it all night. */
  private evening(A: (w?: number) => boolean) {
    const p = this.player, h = this.actors.hesh, pim = this.actors.pim, far = dist(p, PLACES.fire); if (p.pose === "sit") return;
    if (far < 8 && this.awake(h) && (this.night || this.stage === 4) && dist(h, p) < 9 && A(12)) { this.asked = this.t; this.emit("hesh", [C("sahi", "do", "now", { loc: "fire" })], PLACES.fire); }
    else if (far >= 8 && this.awake(pim) && dist(pim, p) < 9 && !this.cues.length && (this.stage === 4 ? A(34) : this.tod > 0.79 && this.tod < 0.86 && this.dusk !== this.day)) { this.dusk = this.day; if (this.stage === 4) this.asked = this.t; this.emit("pim", [C("ulu", "do", "now", { loc: "fire" })], PLACES.fire); }
  }

  /** The night of the boat. It comes in at one shore, where Ore said it would; staying at a shore is the answer. */
  private vigilNight(dt: number) {
    const p = this.player, ore = this.actors.ore, L = LANDINGS[this.target]; this.vigil += dt; this.fade = Math.max(0, this.fade - dt * 0.6);
    if (!this.shore) {
      const s = SHORES.find((s) => dist(p, WATERS[s]) < 8);
      this.settle = s ? this.settle + dt : 0; if (s && this.settle > 2.6) { this.shore = s; this.came = 0; if (s === this.target) this.signals.push({ k: "lamp" }); }
      else if (this.vigil > 170) { this.shore = this.wrong; this.came = 0; }
      this.dark = Math.min(0.72, this.dark + dt / 150);
    } else { this.came += dt; this.dark = Math.min(1, this.dark + dt * 0.035); }
    this.tod = (0.93 + this.dark * 0.265) % 1; this.surge += ((this.shore ? 1.2 : -0.55 + 1.2 * this.dark) - this.surge) * Math.min(1, dt * 0.3);
    const out = this.target === "tiki" ? { x: 0, z: -1 } : this.target === "hasha" ? { x: 0.92, z: -0.39 } : { x: Math.cos(L.a) * (this.target === "noa" ? -1 : 1), z: 0 }, right = this.shore === this.target;
    const k = right ? 1 - ease(this.came / 9.4) : 1; this.boat.x = L.x + out.x * 40 * k; this.boat.z = L.z + out.z * 40 * k; this.boat.a = Math.atan2(-out.x, -out.z); this.boat.lamp = true; this.boat.away = !right;
    ore.hidden = true; ore.x = this.boat.x; ore.z = this.boat.z;
    if (right) { if (this.came > 9.5 && dist(p, WATERS[this.target]) < 9.5) this.board(); else if (this.came > 40) this.missed(); }
    else if (this.shore) { this.fade = Math.max(this.fade, Math.min(1, (this.came - 6) / 3)); if (this.came > 9.5) this.missed(); }
  }
  private forgetBoat() { for (const a of Object.values(this.actors)) for (const [k, v] of a.know) if (v.v === "velu" && v.abs === "boat") a.know.delete(k); }
  private toNight() {
    this.stage = 5; this.vigil = this.dark = this.came = this.settle = 0; this.shore = undefined; this.surge = -0.55; this.fade = 1; this.cues = []; this.day++; const p = this.player; this.stop(p); p.pose = "stand";
    for (const a of this.folk) { this.stop(a); a.steps = []; a.left = 0; a.pose = "stand"; if (a.id !== "ore") { const b = a.id === "hesh" ? this.seat("hesh") : a.id === "pim" ? { x: 2.4, z: 7.6 } : this.bed(a.id); a.x = b.x; a.z = b.z; } }
    const f = (s: ShoreId): Fact => ({ v: "velu", abs: "boat", erg: "ore", loc: "w:" + s });
    this.forgetBoat(); this.learn(this.actors.hesh, f(this.target), "will", "told", "ore"); this.actors.ore.soon = f(this.target);
    this.learn(this.actors.pim, f(this.wrong), "will", "guess");
    this.boat.away = true;
    this.cueWait = 2.6;
    this.cue("pim", [this.clause(f(this.wrong), "will", "guess", "pim", "player")], 0);
    this.cue("hesh", [this.clause(f(this.target), "will", "told", "hesh", "player")], 1.2);
    this.cue("hesh", [C("ulu", "do")], 1.4);
  }
  /** Nobody was at the right shore. It is morning, the boat is back on the beach, and last night's plan is over. */
  private missed() {
    this.tries++; this.signals.push({ k: "missed" }); this.stage = 4; this.told = 2; this.surge = 0; this.sat = 0; this.tod = 0.27; this.boat = { ...this.boat, ...PLACES.beach, a: 0.35, lamp: false, away: false };
    this.forgetBoat(); const went: Fact = { v: "velu", abs: "boat", erg: "ore", loc: "w:" + this.target }, L = LANDINGS[this.target];
    this.past.push({ ...went, x: L.x, z: L.z, t0: this.t - 12, t1: this.t - 1 });
    const ore = this.actors.ore, pim = this.actors.pim, p = this.player; ore.hidden = false; ore.soon = undefined; p.x = -0.6; p.z = 23.4; p.dir = 0.9;
    for (const a of this.folk) { this.stop(a); a.steps = []; a.pose = "stand"; a.left = 0; }
    ore.x = 3.2; ore.z = 24.4; ore.attend = 14; pim.x = -2.4; pim.z = 24.6; pim.attend = 14;
    this.target = SHORES.filter((s) => s !== this.target)[Math.floor(this.rnd() * 3)]; this.pickWrong(); this.asked = this.t; this.cues = []; this.cueWait = 1.6;
    this.cue("ore", [this.clause(went, "done", "seen", "ore", "player")], 0, () => this.boat); this.cue("ore", [C("velu", "seen", "done", { abs: "you", erg: "me", neg: true })], 0.8, () => p);
    this.cue("pim", [C("ulu", "do", "now", { loc: "fire" })], 1, () => PLACES.fire);
  }
  private board() {
    const p = this.player; this.stage = 6; this.endT = 0; this.last = -1; this.cues = []; if (p.carry) { p.carry.by = undefined; p.carry = undefined; } this.stop(p); p.pose = "ride"; this.signals.push({ k: "aboard" });
    const W = WATERS[this.target], c = Math.atan2(W.z, W.x); this.actors.ore.hidden = false; this.actors.ore.pose = "ride"; this.actors.ore.steps = [{ act: { v: "sahi", abs: "ore" }, secs: 999, pose: "ride" }]; this.actors.ore.left = 0;
    this.folk.filter((a) => a.id !== "ore").forEach((a, i) => { this.stop(a); a.steps = []; a.left = 0; a.pose = "stand"; const an = c + (i - 2) * 0.07, r = 29.5; let q = { x: Math.cos(an) * r, z: Math.sin(an) * r }; while (land(q.x, q.z) < 1.25) q = { x: q.x * 0.97, z: q.z * 0.97 }; a.x = q.x; a.z = q.z; a.dir = Math.atan2(W.x, W.z); });
    const you = () => this.player; this.cueWait = 3;
    this.cue("tam", [C("velu", "seen", "done", { abs: "pole", erg: "me" })], 0);
    this.cue("iso", [C("velu", "told", "done", { abs: "rope", erg: "you" })], 0.8, you);
    this.cue("bua", [C("ulu", "seen", "now", { abs: "you" })], 0.8, you);
    this.cue("pim", [C("ulu", "ask", "will", { abs: "you", loc: "what" })], 1, you);
    this.cue("hesh", [C("velu", "seen", "now", { abs: "you", erg: "w:sela" })], 2.6, you, () => (this.last = this.t));
  }
  private ending(dt: number) {
    this.endT += dt; this.fade = 0; const p = this.player, L = LANDINGS[this.target], m = Math.hypot(L.x, L.z), k = Math.max(0, this.endT - 2.5), d = Math.min(150, k * 1.05);
    this.boat.away = false; this.boat.x = L.x + (L.x / m) * d; this.boat.z = L.z + (L.z / m) * d; this.boat.a = turn(this.boat.a, Math.atan2(L.x, L.z), dt * 0.7);
    this.surge = Math.max(0.1, this.surge - dt * 0.014); const day = this.last < 0 ? 0.262 : 0.29, left = this.last < 0 ? Math.max(3, 24 - this.endT) : Math.max(2, 9 - this.after); if (this.tod > 0.5) this.tod -= 1; this.tod += (Math.max(0, day - this.tod) / left) * dt; // it is getting light by the time the last thing is said
    p.x = this.boat.x; p.z = this.boat.z; const o = this.actors.ore; o.x = p.x; o.z = p.z;
  }
  /** Seconds since the last sentence was said, or -1. */
  get after() { return this.stage === 6 && this.last >= 0 ? this.t - this.last : -1; }
  /** After the end: the island goes on, or starts over. */
  get done() { return this.after > 11; }
}
export function turn(a: number, b: number, k: number) { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * Math.min(1, k); }
const ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const cap = (s: string) => (s[0].toUpperCase() + s.slice(1)).slice(0, 12);
