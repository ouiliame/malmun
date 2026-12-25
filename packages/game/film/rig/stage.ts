import * as THREE from 'three/webgpu';
import { DAY, HOUR, PLAYER, Sim, STEP_DT, at as when, toWorld, dist, type Module, type Person, type PersonId, type PlaceId, type Vec3, type View, type ViewContext } from '../../src/core';
import { startEngine } from '../../src/engine/app';
import { ID, type Role } from '../../src/kid/contract';
import { model as thingModel } from '../../src/kid/touch/models';
import { lens as wanted } from '../../src/input';
import { exposure } from '../../src/kid/look/lens';
import { rooms } from '../../src/kid/look/view';
import { air, noise } from '../../src/look/air';
import type { Weather } from '../../src/look/weather';
import { modules } from '../../src/modules';
import type { Face } from '../../src/people/bodies/pose';
import type { HairId } from '../../src/people/bodies/figure';
import type { Sign } from '../../src/world/streets/signs';
import { childViews, views } from '../../src/views';
import { clock } from './clock';
import { atan2, bell, clamp, cos, drift, exp, hypot, lerp, max, min, out, path, pick, PI, road, sin, smooth, span, spread, spring, TAU, type V3 } from './ease';
import { crowd, makeHeroes, type Hero, type Heroes, type Wear } from './body';
import { Label, type LabelOptions, type Style } from './letters';
import { makePress, type Press } from './press';
import { dome, lookUp, openSky } from './sky';
import '../../src/app/app.css';

export type SkyName = 'clear' | 'fair' | 'overcast' | 'rain' | 'after' | 'storm' | 'snow' | 'fog' | 'dust';
const SKY: Record<SkyName, Partial<Weather>> = { clear: {}, fair: { cloud: 0.36 }, overcast: { cloud: 0.95 }, rain: { cloud: 0.95, rain: 0.65, wet: 1, wind: 0.35, fog: 0.2 }, after: { cloud: 0.3, wet: 0.9 }, storm: { cloud: 1, rain: 1, wet: 1, wind: 0.8, fog: 0.25 }, snow: { cloud: 0.9, snow: 0.7, cover: 0.85, wet: 0.2, fog: 0.2 }, fog: { fog: 1, cloud: 0.5 }, dust: { dust: 0.8, cloud: 0.3 } };
export interface Setting {
  /** Whose life, and where. child: the family's house in Yunpo, five years old. grown: the grown-up town game. */ life?: 'child' | 'grown'; town?: 'yunpo' | 'clervanne' | 'salvane'; name?: string; sex?: 'f' | 'm'; age?: number;
  month?: number; /** 0 Monday .. 6 Sunday. */ weekday?: number; hour: number; sky?: SkyName | Partial<Weather>;
  /** Film seconds lived before the first frame, for cloth, crowds and cameras to be under way. */ before?: number; /** City minutes the town lives through before that, so that people are where they would be at this hour. */ settle?: number;
  /** Nobody in the street but the ones the shot calls. */ alone?: boolean; /** Steps of the game to a sixtieth of a second. 16 unless something very fast is close. */ ticks?: number;
}
export interface Lens { eye: V3; aim: V3; /** Focal length on a 36 mm frame. */ mm?: number; /** Metres to what is sharp; left out, the aim is. */ focus?: number | V3; /** f-number; 0 or none: everything sharp. */ f?: number; roll?: number; /** Degrees of handheld unrest, about 0.2 to 1. */ hand?: number }
export interface Shot { id: string; /** What the viewer should get from it. */ idea: string; seconds: number; setting: Setting; /** Part of a frame the shutter is open. 0.5 is film. */ shutter?: number; play(s: Stage): void | Promise<void> }
export const shot = (s: Shot): Shot => s;
/** The upright picture in the terms of the wide one: its middle (-1 to 1) and its height (1 is that of the wide picture). */
export interface Crop { x: number; y: number; k: number }
const WIDE = 16 / 9;
export interface SoundEvent { t: number; id: string; at?: V3; gain?: number; seconds?: number; text?: string; who?: string; more?: unknown }

type Spot = { p: V3; yaw: number; tip?: number; roll?: number };
export interface Thing { group: THREE.Group; way: ((t: number) => Spot) | null; at(p: V3, yaw?: number): Thing; /** Where it is at any time. */ move(f: (t: number) => Spot): Thing; /** In somebody's hand from now on. */ hand(who: Performer, side?: 'L' | 'R', up?: number): Thing; /** From where it is to somewhere else, starting at t0: a hand that takes it, a table. */ from(t0: number, seconds: number, next: (t: number) => Spot): Thing }
/** What the game does only to find its own camera a place, or to write on the screen. */
const LENS = new Set(['kid.look/1', 'kid.look/2', 'kid.look/30', 'look/20', 'streets/96']);
const ROLES = Object.keys(ID) as Role[], v3 = (p: Vec3): V3 => [p.x, p.y, p.z], SENSOR = 20.25;
export const fov = (mm: number) => (2 * Math.atan(SENSOR / 2 / mm) * 180) / PI;

/** Somebody the shot directs. The game still walks, breathes and blinks for them; the shot says where, when and at whom. */
export class Performer {
  readonly h: Hero; private route: { road: ReturnType<typeof road>; m: (t: number) => number; from: number; run: boolean } | null = null; private act: { at: number; act: string; furniture?: string }[] = []; private spot: { x: number; y?: number; z: number; yaw: number; place?: PlaceId | null } | null = null; private looks: { t: number; to: (() => V3 | null) | null }[] = []; private feels: { t: number; for: number; f: Partial<Face> }[] = []; private since = new Map<string, number>(); label: Label | null = null; private speech: { t: number; until: number; open: (t: number) => number }[] = []; private strides = -1;
  constructor(readonly s: Stage, readonly id: PersonId) { this.h = s.heroes.add(id); this.h.gaze.to = () => { const t = s.t; let to: (() => V3 | null) | null = null; for (const l of this.looks) if (t >= l.t) to = l.to; return to?.() ?? null; }; this.h.mouth = null; this.h.faces.push((f, t) => { for (const e of this.feels) { const k = bell(e.t, e.t + 0.16, e.t + e.for - 0.3, e.t + e.for, t); if (k > 0) for (const [n, v] of Object.entries(e.f)) f[n as keyof Face] = lerp(f[n as keyof Face], v!, k); } const sp = this.speech.find(q => t >= q.t && t < q.until); if (sp) f.open = max(f.open * 0, sp.open(t - sp.t)); }); }
  get person(): Person { return this.s.sim.person(this.id); }
  /** Stand here, facing this way. `place` keeps them in a room; left out, the game works it out. */
  put(p: { x: number; z: number; y?: number; yaw?: number; place?: PlaceId | null }): this { const yaw = p.yaw ?? this.person.pose.yaw; this.spot = { ...p, yaw }; this.route = null; this.hold(true); return this; }
  /** Along a bent line over the ground, `m(t)` metres of it at shot time t. */
  walk(points: readonly (readonly [number, number])[], m: (t: number) => number, run = false): this { this.route = { road: road(points), m, from: -1e9, run }; this.spot = null; this.hold(true); return this; }
  get way() { return this.route?.road ?? null; }
  /** Where they are on their way at any time, before or after now. For cameras that lead or trail. */
  along(t: number, ahead = 0): V3 { if (!this.route) return this.feet; const q = this.route.road.at(this.route.m(t) + ahead); return [q.x, this.s.ground(q.x, q.z, this.person.pose.y), q.z]; }
  /** Something the game's bodies can do, from pose.ts: sit, sleep, eat, laugh, wave, crouch, kid_hop. Gestures pass; others last. */
  does(act: string, t = -1e9, furniture?: string): this { if (GESTURES.has(act)) this.s.at(t, () => crowd()?.gesture(this.id, act)); else this.act.push({ at: t, act, ...(furniture ? { furniture } : {}) }); this.act.sort((a, b) => a.at - b.at); return this; }
  /** Eyes, then head, to a person, a point, or away (null). */
  looks_(to: Performer | V3 | (() => V3 | null) | null, t = -1e9): this { this.looks.push({ t, to: to === null ? null : to instanceof Performer ? () => to.h.eyes : typeof to === 'function' ? to : () => to }); this.looks.sort((a, b) => a.t - b.t); return this; }
  look = this.looks_;
  feels_(f: Partial<Face>, t = -1e9, seconds = 1e9): this { this.feels.push({ t, for: seconds, f }); return this; }
  feel = this.feels_;
  /** A hand goes to a point and holds it: in at t over `seconds`, back at `until`. */
  reach(hand: 'L' | 'R', to: V3 | (() => V3), t = -1e9, seconds = 0.45, until = 1e9, grip = 0.35): this { const p = typeof to === 'function' ? to : () => to, h = this.h.hands[hand], all = this.reaches[hand]; all.push({ p, grip, w: n => smooth(t, t + seconds, n) * (1 - smooth(until, until + seconds, n)) }); if (all.length > 1) return this;
    /* A second reach begins where the first has got to: each is laid over those before it by as much as it has come up. */ h.to = p; this.s.each(n => { let k = 0, at: V3 | null = null; const on = all.filter(r => r.w(n) > 0); if (on.length < 2) { const r = on[0]; h.k = r ? r.w(n) : 0; if (r) { h.to = r.p; h.grip = r.grip; } return; } for (const r of on) { const w = r.w(n), next = k + w * (1 - k), v = w / next, q = r.p(); at = at ? [0, 1, 2].map(i => lerp(at![i], q[i], v)) as V3 : q; h.grip = k ? lerp(h.grip, r.grip, v) : r.grip; k = next; } h.k = k; if (at) { const q = at; h.to = () => q; } }); return this; }
  private reaches: Record<'L' | 'R', { p: () => V3; grip: number; w: (n: number) => number }[]> = { L: [], R: [] };
  /** Numbers of the pose, written after the game has posed the body: see P in rig.ts. */ bend(f: Hero['layers'][number]): this { this.h.layers.push(f); return this; }
  /** Age at shot time t: the body, the face, the stride and the sound of the steps follow. */ ages(f: (t: number) => number): this { this.h.age = f; return this; }
  /** Clothes; with a time, they change then, over so many seconds, from the shoes up. */ wears(w: Wear, at = -1e9, seconds = 0.8): this { this.h.wears.push({ at, for: seconds, w }); this.h.wears.sort((a, b) => a.at - b.at); return this; }
  hair(h: HairId, at = -1e9, seconds = 1): this { this.h.hairs.push({ at, for: seconds, h }); this.h.hairs.sort((a, b) => a.at - b.at); return this; }
  hide(yes = true): this { this.h.hidden = yes; return this; }
  /** Seen through their own eyes: everything but the head is drawn. */ pov(yes = true): this { this.h.headless = yes; return this; }
  /** The middle of a closed hand, for things to be in. */ hand(side: 'L' | 'R' = 'R'): V3 { return this.h.joint(side === 'R' ? 'propR' : 'propL'); }
  get feet(): V3 { return [this.h.x, this.h.y, this.h.z]; } get eyes(): V3 { return this.h.fig ? this.h.eyes : v3(this.person.pose); }
  /** Says a line out loud: the mouth keeps time with the syllables, faces turn if the game says so, and the words appear over the head. */
  say(text: string, en: string, t: number, o: { seconds?: number; to?: Performer; loud?: 'whisper' | 'talk' | 'shout'; label?: Partial<LabelOptions> | false; hold?: number; gesture?: string; quiet?: boolean } = {}): Label | null {
    const syl = [...text].filter(c => /[\p{L}\p{N}]/u.test(c)), secs = o.seconds ?? max(0.45, (this.s.sim.plan.lang === 'ko' ? 0.155 : 0.075) * syl.length + (text.match(/[,.!?…]/g)?.length ?? 0) * 0.09), per = secs / max(1, syl.length), wide = (c: string) => { const n = c.charCodeAt(0) - 0xac00; if (n < 0 || n > 11171) return /[aeiouyéèàâêîôû]/i.test(c) ? 0.55 : 0.18; const w = [0.95, 0.75, 0.9, 0.7, 0.7, 0.55, 0.65, 0.5, 0.45, 0.8, 0.7, 0.5, 0.42, 0.3, 0.55, 0.5, 0.35, 0.3, 0.25, 0.25, 0.28][Math.floor((n % 588) / 28)]; return w; }, shut = (c: string) => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 && [16, 17, 18, 26].includes(n % 28); };
    this.speech.push({ t, until: t + secs, open: q => { const i = min(syl.length - 1, Math.floor(q / per)), k = q / per - i, a = wide(syl[i]) * (o.loud === 'shout' ? 1.15 : o.loud === 'whisper' ? 0.5 : 0.8), lips = /[ㅁㅂㅍㅃmbp]/.test(first(syl[i])) ? 0 : 0.12; return clamp(lerp(lips, a, smooth(0, 0.34, k)) * (shut(syl[i]) ? 1 - smooth(0.6, 0.95, k) : 1 - 0.45 * smooth(0.6, 1, k)), 0.01, 1); } });
    this.s.at(t, () => { if (this.s.sim.child && !o.quiet) this.s.aloud(this.id, { text, en, loud: o.loud ?? 'talk', ...(o.to ? { to: o.to.id } : {}), ...(o.gesture ? { gesture: o.gesture } : {}) }); else if (o.gesture) crowd()?.gesture(this.id, o.gesture, o.to?.id); }); this.s.sound(t, 'voice', { who: this.name, text, seconds: secs, more: { loud: o.loud ?? 'talk', syllables: syl.map((c, i) => [c, +(t + i * per).toFixed(3)]) }, from: () => this.eyes });
    if (o.label === false) return null; const shout = o.loud === 'shout', l = this.s.label({ text, style: this.id === PLAYER ? 'mine' : 'said', size: shout ? 0.15 : o.loud === 'whisper' ? 0.08 : 0.105, ...o.label }).unfold(t).leave(t + secs + (o.hold ?? 0.9)); this.s.over(l, this); return l;
  }
  get name(): string { return ROLES.find(r => ID[r] === this.id) ?? (this.id === PLAYER ? 'me' : this.id); }
  private held = false; private hold(on: boolean): void { this.held = on; }
  /** Called at every step of the simulation, after everybody else has had their say. */
  step(t: number): void {
    const p = this.person, a = this.act.filter(x => x.at <= t).at(-1); if (this.route) { const q = this.route.road.at(this.route.m(t)), b = this.route.road.at(this.route.m(t - STEP_DT)), v = hypot(q.x - b.x, q.z - b.z) / STEP_DT; p.pose.y = this.s.ground(q.x, q.z, p.pose.y); p.pose.x = q.x; p.pose.z = q.z; p.pose.yaw = q.yaw; const act = v > 0.12 ? (v > 2.4 ? 'run' : 'walk') : a?.act ?? 'stand'; if (p.doing.act !== act) p.doing = { act, since: this.s.sim.now }; p.place = this.s.inside(p.pose); }
    else if (this.spot) { p.pose.x = this.spot.x; p.pose.z = this.spot.z; p.pose.y = this.spot.y ?? this.s.ground(this.spot.x, this.spot.z, p.pose.y); p.pose.yaw = this.spot.yaw; p.place = this.spot.place !== undefined ? this.spot.place : this.s.inside(p.pose); }
    if (!this.route && a && (p.doing.act !== a.act || p.doing.furniture !== a.furniture)) p.doing = { act: a.act, since: this.s.sim.now, ...(a.furniture ? { furniture: a.furniture } : {}) }; else if (!this.route && this.held && !a && p.doing.act !== 'stand') p.doing = { act: 'stand', since: this.s.sim.now }; if (p.place) p.floor = this.s.sim.place(p.place).floor;
  }
  /** Feet that touch down between two ticks are heard. */
  steps(t: number): void { const a = crowd()?.actors.get(this.id); if (!a?.moving) return; const n = Math.floor(a.phase * 2); if (n !== this.strides) { if (this.strides >= 0) this.s.sound(t, a.speed > 2.4 ? 'step.run' : 'step', { who: this.name, at: this.feet, gain: 0.4 + a.speed * 0.12, more: { on: this.person.place ? 'floor' : 'street', age: +(this.h.fig?.age ?? 0).toFixed(1) } }); this.strides = n; } }
}
/** A sign says it in a few words. */
const short = (en: string) => { const s = en.split(/[,(:]/)[0].replace(/^(a|an|the) /i, ''); return s.length <= 24 ? s : s.split(' ').reduce((a, w) => (a.length + w.length < 24 ? `${a} ${w}`.trim() : a), ''); };
const first = (c: string) => { const n = c.charCodeAt(0) - 0xac00; return n < 0 || n > 11171 ? c.toLowerCase() : 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor(n / 588)]; };
const GESTURES = new Set('nod bow deepbow wave point shrug handshake bise hug kiss give take pickup laugh clap knock door toast stumble facepalm cheer headshake pat crouch kid_hop kid_yawn kid_sneeze kid_tumble'.split(' '));

export class Stage {
  sim!: Sim; v!: ViewContext; heroes!: Heroes; press!: Press; /** Seconds since the first frame; negative while the shot warms up. */ t = 0; private tick = 0; private dt = 0; readonly cast = new Map<PersonId, Performer>(); readonly labels: { l: Label; place: (t: number) => void }[] = []; readonly sounds: (SoundEvent & { from?: () => V3 })[] = []; marks: Record<string, unknown>[] = [];
  private events: { t: number; fn: () => void; done?: boolean }[] = []; private loops: ((t: number, dt: number) => void)[] = []; private late: ((t: number, dt: number) => void)[] = []; private camera_: ((t: number) => Lens) | null = null; private months: ((t: number) => number) | null = null; private hours: ((t: number) => number) | null = null; private skies: ((t: number) => Partial<Weather>) | null = null; private talk = false; private light_ = 1; private inside_ = 0; private first = true;
  /** Exposure on top of what the game would choose. */ gain: (t: number) => number = () => 1.1; /** Size of the sun as shadows see it, degrees across. The real one is half a degree. */ softness = 1.2; /** Half the width of the ground that gets sharp shadows, metres; and what moves. */ shade = { still: 34, live: 12 }; grown = 0; lamps: Shade[] = []; private suns: THREE.DirectionalLight | null = null;
  constructor(readonly shot: Shot, readonly W: number, readonly H: number, readonly samples: number) { this.tall = H > W; }
  /** The film upright, for a phone. A shot is composed for 16:9 and everything in it that is said in places of the picture stays in those terms; `cropped` is the window that the upright picture opens on that plane, higher than it if need be. The eye does not move, so strokes that meet from one place still meet. film/tall.ts has one for every shot. */
  readonly tall: boolean; cropped: (t: number) => Crop = () => ({ x: 0, y: 0, k: 1.2 });
  /** Where a point of the world is in the 16:9 picture, -1 to 1, whatever is being shot. */ onto(p: THREE.Vector3): THREE.Vector3 { const c = this.v.camera, h = Math.tan((c.fov * PI) / 360); p.applyMatrix4(c.matrixWorldInverse); const d = -p.z; return p.set(p.x / d / h / WIDE, p.y / d / h, d > 0 ? 0 : 2); }

  // ---------- the timeline ----------
  /** Once, at this moment. */ at(t: number, fn: () => void): this { this.events.push({ t, fn }); return this; }
  /** At every tick, before bodies are posed. */ each(fn: (t: number, dt: number) => void): this { this.loops.push(fn); return this; }
  /** At every tick, after bodies are posed: for what hangs on them. */ after(fn: (t: number, dt: number) => void): this { this.late.push(fn); return this; }
  camera(fn: (t: number) => Lens): this { this.camera_ = fn; return this; }
  sound(t: number, id: string, o: Omit<SoundEvent, 't' | 'id'> & { from?: () => V3 } = {}): this { this.sounds.push({ t, id, ...o }); return this; }

  // ---------- who ----------
  get me(): Performer { return this.who(PLAYER); }
  who(id: Role | PersonId): Performer { const k = (ID as Record<string, PersonId>)[id] ?? (id as PersonId); let p = this.cast.get(k); if (!p) this.cast.set(k, (p = new Performer(this, k))); return p; }
  /** Somebody new, made by the game from a number. Lives only in this shot. */
  extra(look: number, sex: 'f' | 'm', age: number, name = `x${look}`): Performer { const id = `p:film.${name}` as PersonId, me = this.sim.player; if (!this.sim.people.has(id)) { this.sim.people.set(id, { id, name: { family: '', given: name, latin: name }, sex, born: this.sim.now - age * 84 * DAY, look, temper: { warm: 0.5, calm: 0.3, formal: 0, curious: 0.4, proud: 0, thrifty: 0 }, household: null, job: null, needs: { fed: 0.8, rested: 0.9, health: 1, mood: 0.7, warmth: 0.9, clean: 0.9, company: 0.8 }, money: 0, pose: { ...me.pose }, place: null, floor: 0, doing: { act: 'stand', since: this.sim.now }, speaks: {}, likes: [], dislikes: [] }); this.sim.cast.add(id); } return this.who(id); }
  /** The family's dog. */ dog = { put: (p: { x: number; z: number; y?: number; yaw: number; place?: PlaceId | null }, act = 'sit') => { this.beast = { ...p, act, move: null }; }, does: (act: string, t: number) => this.at(t, () => { if (this.beast) this.beast.act = act; }), run: (points: readonly (readonly [number, number])[], m: (t: number) => number) => { this.beast = { x: 0, z: 0, yaw: 0, act: 'run', move: { road: road(points), m } }; }, gaze: (who: Performer) => { this.dogs = who.id; }, joy: 0.8 };
  private beast: { x: number; z: number; y?: number; yaw: number; act: string; place?: PlaceId | null; move: { road: ReturnType<typeof road>; m: (t: number) => number } | null } | null = null; private dogs: PersonId | null = null;
  /** Metres one can see from one point towards another, up to the other: walls, furniture, houses. For finding out why a picture shows a pillar. */ free(a: V3, b: V3): number { const d = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1; return this.sim.service('ground').ray({ x: a[0], y: a[1], z: a[2] }, { x: (b[0] - a[0]) / d, y: (b[1] - a[1]) / d, z: (b[2] - a[2]) / d }, d); }
  /** Nothing on wheels within so many metres of a point, for the whole shot. */ tow(p: V3 | { x: number; z: number }, r = 8): this { const [x, z] = Array.isArray(p) ? [p[0], p[2]] : [p.x, p.z]; this.towed.push({ x, z, r }); return this; }
  private towed: { x: number; z: number; r: number }[] = [];
  ground(x: number, z: number, y: number): number { return this.sim.service('ground').under(x, z, y); }
  inside(p: Vec3): PlaceId | null { return this.sim.service('interiors').at(p); }
  aloud(by: PersonId, line: { text: string; en: string; loud?: 'whisper' | 'talk' | 'shout'; to?: PersonId; gesture?: string }): void { this.talk = true; this.sim.service('hearing').say(by, line); this.talk = false; }

  // ---------- light ----------
  /** The hour of the day at shot time t, for the light only: people keep their own clock. */ sunAt(f: (t: number) => number): this { this.hours = f; return this; }
  /** The month at shot time t, 1 to 13 and on round: trees, petals, snow, the height of the sun. */ season(f: (t: number) => number): this { this.months = f; return this; }
  weather(f: (t: number) => Partial<Weather>): this { this.skies = f; return this; }
  /** Eyelids: 0 shut, about 1.1 out of the picture. */ lids(f: (t: number) => number, o: { soft?: number; at?: number; glow?: number; /** Lashes, 0 to 1. */ lash?: number } = {}): this { this.each(t => { const U = this.press.U; U.lash.value = o.lash ?? 0; U.lid.value = f(t); U.lidSoft.value = o.soft ?? 0.07; U.lidAt.value = o.at ?? -0.06; U.lidGlow.value = o.glow ?? 0.5; }); return this; }
  /** An extra lamp where the scene wants one: a doorway, a screen, a cake. */ lamp(at: V3 | (() => V3), color: number, power: number | ((t: number) => number), reach = 3): this { const l = new THREE.PointLight(color, 0, reach, 1.6); this.v.scene.add(l); this.after(t => { l.position.set(...(typeof at === 'function' ? at() : at)); l.intensity = typeof power === 'function' ? power(t) : power; }); return this; }

  // ---------- things ----------
  /** Anything the game can put in a hand or on a table, by its item type: bread_ko, kid.cup, kid.car, hotteok, umbrella. Its middle bottom is where it stands. */
  thing(type: string, size = 1): Thing { const t = this.sim.itemTypes.get(type); if (!t) throw new Error(`No thing '${type}'`); const g = new THREE.Group(), m = thingModel({ id: 'i:film', type, qty: 1, owner: null, at: { in: 'person', id: PLAYER }, made: 0 }, t).build(this.v.service('look').material('paint', { vertex: true })); if (m) { m.castShadow = m.receiveShadow = true; m.layers.enable(1); g.add(m); } g.scale.setScalar(size); g.name = `people ${type}`; return this.prop(g); }
  /** Anything the film has made itself, held and handed about like a thing of the game. */
  prop(g: THREE.Group): Thing { this.v.scene.add(g); const o: Thing = { group: g, at: (p, yaw = 0) => { o.move(() => ({ p, yaw })); return o; }, move: f => { o.way = f; return o; }, hand: (who, side = 'R', up = 0.02) => { o.move(() => ({ p: who.h.joint(side === 'R' ? 'propR' : 'propL', up), yaw: who.h.yaw })); return o; }, way: null, from: (t0, seconds, next) => { const was = o.way; let start: { p: V3; yaw: number } | null = null; o.move(t => { if (t < t0) return was!(t); start ??= was!(t0); const q = next(t), k = smooth(t0, t0 + seconds, t); return { p: [0, 1, 2].map(i => lerp(start!.p[i], q.p[i], k) + (i === 1 ? sin(k * PI) * 0.05 : 0)) as V3, yaw: lerp(start.yaw, q.yaw, k) }; }); return o; } }; this.after(t => { const q = o.way?.(t); g.visible = !!q; if (q) { g.position.set(...q.p); g.rotation.set(q.tip ?? 0, q.yaw, q.roll ?? 0, 'YXZ'); } }); return o; }

  // ---------- words ----------
  /** A strip of paper in the scene. Say where it is with over(), stick() or place(). */
  label(o: LabelOptions): Label { const l = new Label(o); this.v.scene.add(l.group); this.labels.push({ l, place: () => {} }); return l; }
  private setPlace(l: Label, f: (t: number) => void): Label { const e = this.labels.find(x => x.l === l); if (e) e.place = f; else this.labels.push({ l, place: f }); return l; }
  /** Above somebody's head, following a little late, turned to the lens. `side` metres to the right of the picture, `up` above the crown. */
  over(l: Label, who: Performer, o: { up?: number; side?: number; lag?: number; face?: number } = {}): Label {
    const p: V3 = [0, 0, 0], vel: V3 = [0, 0, 0]; let set = false; const lag = o.lag ?? 0.12; let before = 0; l.at = [0, 0, 0]; return this.setPlace(l, t => { const c = who.h.crown, cam = this.v.camera, yaw = atan2(cam.position.x - c[0], cam.position.z - c[2]), r = o.side ?? 0, to: V3 = [c[0] + cos(yaw) * r, c[1] + (o.up ?? 0.15) + l.size * l.scale * 0.7, c[2] - sin(yaw) * r], dt = set ? t - before : 0; before = t; if (!set || hypot(to[0] - p[0], to[1] - p[1], to[2] - p[2]) > 2) { p[0] = to[0]; p[1] = to[1]; p[2] = to[2]; vel[0] = vel[1] = vel[2] = 0; set = true; } else if (dt > 0) { const w = 1 / lag; for (let i = 0; i < 3; i++) { const n = max(1, Math.ceil(dt / 0.004)); for (let q = 0; q < n; q++) { const h = dt / n, acc = (to[i] - p[i]) * w * w - vel[i] * 1.5 * w; vel[i] += acc * h; p[i] += vel[i] * h; } } } l.at = [p[0], p[1], p[2]]; const side = vel[0] * cos(yaw) - vel[2] * sin(yaw); l.yaw = yaw * 1 - clamp(side * 0.12, -0.35, 0.35); l.roll = clamp(-side * 0.05, -0.16, 0.16) + drift(t * 0.5, l.seed) * 0.012 * 1; l.pitch = -0.06; });
  }
  /** Stays at a point of the world, facing `yaw`, or the lens. */ stick(l: Label, at: V3 | ((t: number) => V3), yaw: number | 'lens' = 'lens', roll = 0): Label { return this.setPlace(l, t => { l.at = typeof at === 'function' ? at(t) : at; const c = this.v.camera.position; l.yaw = yaw === 'lens' ? atan2(c.x - l.at[0], c.z - l.at[2]) : yaw; l.roll = roll; }); }
  /** Pinned to the picture: x, y from -1 to 1, so many metres from the lens. For titles, and for words that carry over a cut. */
  pin(l: Label, f: (t: number) => { x: number; y: number; far?: number; /** Height of the type as a part of the picture. */ h?: number; roll?: number }): Label { return this.setPlace(l, t => { const q = f(t), c = this.v.camera, far = q.far ?? 2, half = Math.tan((c.fov * PI) / 360) * far, V = new THREE.Vector3(q.x * half * c.aspect, q.y * half, -far).applyQuaternion(c.quaternion).add(c.position); l.at = [V.x, V.y, V.z]; const e = new THREE.Euler().setFromQuaternion(c.quaternion, 'YXZ'); l.yaw = e.y; l.pitch = e.x; l.roll = e.z + (q.roll ?? 0); if (q.h) l.scale = (q.h * half * 2) / l.size; }); }
  readonly signs = {
    all: (): Sign[] => this.sim.service('signs').all(), near: (p: V3, r: number): Sign[] => this.sim.service('signs').near({ x: p[0], y: p[1], z: p[2] }, r),
    /** The meaning of a sign swings down from under it, as the game's own reader would put it, with a knock when it stops. */
    read: (g: Sign, t: number, o: { size?: number; text?: string; style?: Style; until?: number; still?: boolean } = {}): Label => { const text = o.text ?? short(g.text.en), size = o.size ?? clamp(g.h * 0.55, 0.16, 0.42), l = this.label({ text, style: o.style ?? 'english', size, own: 0.3 }).hang(t).wind(0.18); if (o.until !== undefined) l.leave(o.until); l.still = o.still ?? false; l.seed = Math.abs(Math.round(g.at.x * 7 + g.at.z * 3)); this.sound(t, 'paper.unfold', { at: v3(g.at), gain: 0.5, text }); this.sound(t + 0.2, 'paper.knock', { at: v3(g.at), gain: 0.35 }); const n = 0.05; this.setPlace(l, () => { const c = this.v.camera.position, back = g.both && sin(g.yaw) * (c.x - g.at.x) + cos(g.yaw) * (c.z - g.at.z) < 0, yaw = g.yaw + (back ? PI : 0); l.at = [g.at.x + sin(yaw) * n, g.at.y - g.h / 2 - 0.01, g.at.z + cos(yaw) * n]; l.yaw = yaw; }); return l; },
  };

  // ---------- places ----------
  /** A place in its building's own terms: x to the right as you look out of the front, z towards the street, y above its floor; furniture and rooms as src/places/interiors has them. */
  within(place: PlaceId) { const b = this.sim.plan.buildings.get(this.sim.place(place).building!)!, I = this.sim.service('interiors').of(place)!; return { at: (x: number, y: number, z: number): V3 => { const p = toWorld(b, x, z); return [p.x, I.floorY + y, p.z]; }, put: (x: number, z: number, yaw = 0) => { const p = toWorld(b, x, z); return { x: p.x, z: p.z, y: I.floorY, yaw: b.yaw + yaw, place }; }, yaw: (a: number) => b.yaw + a, floor: I.floorY, rooms: I.rooms, furniture: I.furniture, find: (kind: string, n = 0) => I.furniture.filter(f => f.kind === kind)[n] }; }
  place(kind: string): PlaceId { return [...this.sim.plan.places.values()].find(p => p.kind === kind && p.building)!.id; }
  /** A door of a place: its middle, the way out, and points so many metres out of it. */
  door(place: PlaceId, n = 0) { const d = this.sim.plan.doors.get(this.sim.place(place).doors[n])!; return { id: d.id, at: d.at, out: (m: number, side = 0) => { const p = toWorld(d.at, side, m); return { x: p.x, z: p.z, yaw: d.at.yaw }; }, /** Opens it (or shuts it) from now on; call it at a moment with at(). */ open: (yes = true) => { const q = this.sim.doors.get(d.id)!; if (q.open === yes) return; q.open = yes; q.locked = false; this.sim.bus.emit('door.moved', { door: d.id, open: yes, by: null }); } }; }
  /** The line down the middle of a street, as points, from the end nearest `from`. */
  street(id: string, from?: V3): [number, number][] { const st = this.sim.plan.brief.streets.find(s => s.id === id); if (!st) throw new Error(`No street ${id}: ${this.sim.plan.brief.streets.map(s => s.id).join(' ')}`); const p = st.points.map(q => [q.x, q.z] as [number, number]); if (from && hypot(p[0][0] - from[0], p[0][1] - from[2]) > hypot(p.at(-1)![0] - from[0], p.at(-1)![1] - from[2])) p.reverse(); return p; }

  // ---------- running it ----------
  private get kidLife(): boolean { return (this.shot.setting.life ?? 'child') === 'child'; }
  async open(root: HTMLElement): Promise<void> {
    const S = this.shot.setting, city = S.town === 'clervanne' || S.town === 'salvane' ? 'clervanne' : 'yunpo', seed = S.town === 'salvane' ? 'salvane~one' : 'one', stage = this, film: Module = { id: 'film', setup(reg) { reg.system({ id: 'film', order: 9999, step: () => stage.step() }); } };
    document.documentElement.lang = city === 'yunpo' ? 'ko' : 'fr'; const sim = (this.sim = new Sim(city, seed, [...modules, film], this.kidLife ? { how: 'child', name: S.name ?? '하루', sex: S.sex ?? 'm' } : undefined)); (globalThis as unknown as { stage: Stage }).stage = this;
    const now = when(1, Math.floor(S.month ?? 4), S.weekday ?? 2, S.hour), settle = S.settle ?? 0; sim.now = now - settle * 60; sim.player.born = sim.now - (S.age ?? (this.kidLife ? 5.05 : 27)) * 84 * DAY; if (settle) { sim.run(settle * 60); sim.now = now; } if (!this.kidLife) for (const i of sim.carried(PLAYER)) sim.items.delete(i.id);
    if (this.kidLife) { const air = sim.service('hearing'), say = air.say.bind(air); air.say = (by, line) => { if (this.talk) return say(by, line); return { id: -1, at: sim.now, by, text: line.text, en: line.en, loud: 'talk', pose: { ...sim.player.pose }, place: null, gist: { kind: 'unclear', sure: 0 }, meaning: { acts: [], manner: { level: 'unmarked', courtesy: 0, warmth: 0 }, clarity: 0, slips: [], lost: [] } } as never; }; }
    try { localStorage.setItem('growing-up/english', ''); } catch { /* no matter */ }
    const list = this.kidLife ? childViews : views, drop = new Set(['kid.voice', 'speak', 'child', 'brain', 'talk', 'hud', 'things', 'errands', 'work', 'body', 'family', 'kid.needs', 'kid.days']), order = list.filter(x => !drop.has(x.id)), all: View[] = [{ id: 'film.first', setup: v => { this.hook(v); openSky(v.scene); } }, ...order.map((x): View => ({ id: x.id, setup: v => { this.setting_ = x.id; return x.setup(v); } })), { id: 'film', setup: v => this.dress(v) }];
    const engine = await startEngine(sim, root, all); void engine; clock.hold(); (this.v.ui as HTMLElement).style.display = 'none';
  }
  /** Which view is being set up, so that its hold on the camera can be taken away. */
  /** Doors still to be stood at before the first frame: the game furnishes a shop when somebody comes within a few steps, and in a film nobody may see that happen. */ private tour: Vec3[] = [];
  private visit(): void { const near = new Map<string, { at: Vec3; d: number }>(), S = this.shot.seconds; for (let t = 0; t <= S; t += S / 24) { const e = this.camera_?.(t).eye; if (!e) break; for (const d of this.sim.plan.doors.values()) if (!d.a) { const r = hypot(d.at.x - e[0], (d.at.y - e[1]) * 2, d.at.z - e[2]); if (r < 22 && r < (near.get(d.id)?.d ?? 99)) near.set(d.id, { at: d.at, d: r }); } } /* It keeps ten rooms at once. */ for (const { at } of [...near.values()].sort((p, q) => p.d - q.d).slice(0, 9)) for (let i = 0; i < 2; i++) this.tour.push({ x: at.x, y: at.y, z: at.z }); }
  private setting_ = ''; /** Milliseconds each view of the game has cost, when asked for: stage.costs = new Map(). */ costs: Map<string, number> | null = null;
  private hook(v: ViewContext): void {
    this.v = v; const frame = v.frame.bind(v), paint = v.paint.bind(v); let n = 0; const cam = v.camera; v.provide('voice' as never, { mode: () => 'off', modes: () => [], now: () => null, written: () => false } as never);
    /** The game's views believe the lens is where the film has put it, whatever the one before them did. */
    v.frame = (fn, order = 50) => { n++; const who = `${this.setting_}/${order}`; if (LENS.has(who)) return; frame(f => { this.aim(false); if (who === "interiors/5" && this.tour.length) f = { ...f, focus: this.tour.shift()! }; if (!this.costs) { fn(f); return; } const a = clock.wall(); fn(f); this.costs.set(who, (this.costs.get(who) ?? 0) + (clock.wall() - a) * 1000); }, order); }; v.paint = () => {}; void paint; void n; void cam;
    // The first thing in every frame: the film's own events, loops and lens.
    frame(f => { this.dt = f.dt; this.before(f.dt); }, -1000); this.real = { frame, paint };
  }
  private real!: { frame: ViewContext['frame']; paint: ViewContext['paint'] };
  private dress(v: ViewContext): void {
    const { sim } = this, B = sim.service('society'), kin = (p: Person) => { const up = B.bonds(p.id).filter(b => b.kind === 'child').map(b => sim.people.get(b.b)).filter((x): x is Person => !!x); return { mother: up.find(x => x.sex === 'f'), father: up.find(x => x.sex === 'm') }; };
    this.heroes = makeHeroes(sim, v.scene, kin, 2, () => v.service('look').night()); this.press = makePress(v.renderer, v.scene, v.camera, this.W, this.H); this.real.paint(() => {}, async () => {}); const W = sim.service('weather'), real = W.now.bind(W), S = this.shot.setting, held = typeof S.sky === 'string' ? SKY[S.sky] : S.sky; W.now = () => ({ ...real(), thunder: 0, dust: 0, fog: 0.04, rain: 0, snow: 0, wind: 0.2, wet: 0, cover: 0, cloud: 0.15, ...held, ...this.skies?.(this.t) });
    this.real.frame(() => { /* The grown-up game takes walls away to look in from above; the film stands in the room. */ for (const [id, l] of rooms()?.live ?? []) if (!l.whole && sim.place(id).kind !== 'stairwell') { l.whole = true; l.pieces = l.pieces.map(() => ({ kind: 'slab' })); } }, 45); this.real.frame(() => this.heroes.grow(this.t), 39.5); this.real.frame(f => { this.aim(false); this.heroes.take(); this.heroes.pose(this.t, f.dt, this.tick); for (const p of this.cast.values()) p.steps(this.t); for (const fn of this.late) fn(this.t, f.dt); this.words(); }, 40.5); this.real.frame(() => this.calendar(true), 89.5); this.real.frame(() => this.calendar(false), 92.5); this.real.frame(f => this.finish(f.dt), 200);
  }
  /** Runs the shot up to its first frame. */
  async ready(): Promise<void> {
    await document.fonts.ready; if (this.shot.setting.alone) this.lonely(); this.quiet(); await this.shot.play(this); this.t = -(this.shot.setting.before ?? 1.5); this.events.sort((a, b) => a.t - b.t); this.first = true;
    // Everything the lens will meet is built now: a few pictures nobody sees, along the whole of the shot's camera.
    this.sun(); this.turn(1, 0); this.visit(); for (let i = 0; i < 40 || this.tour.length; i++) this.turn(1000 / 60 / 4, 0); const steps = Math.round(-this.t * 60) * this.ticks; for (let i = 0; i < steps; i++) this.turn(1000 / 60 / this.ticks, 1 / 60 / this.ticks); this.t = 0;
  }
  get ticks(): number { return this.fine || (this.shot.setting.ticks ?? 16); } /** Steps to a frame for this run whatever the shot says, from ?ticks=. */ fine = Number(new URLSearchParams(location.search).get('ticks') ?? 0);
  /** People the shot has not called are not at home. */
  private quiet(): void { if (this.kidLife) this.sim.bus.on('kid.scene', () => {}); }
  private empty = false; private lonely(): void { this.empty = true; }
  private turn(ms: number, dt: number): void { this.t += dt; clock.turn(ms, ++this.tick); }
  private before(dt: number): void { void dt; /* The engine's own lens would search the room for a better place at every tick. */ const q = this.sim.player.pose; wanted.at = { x: q.x, y: q.y, z: q.z }; for (const e of this.events) if (!e.done && this.t >= e.t - 1e-6) { e.done = true; e.fn(); } for (const f of this.loops) f(this.t, this.dt); /* The dog is held at every tick, not only at every step of the town, so that it runs evenly. */ const b = this.beast, d = b && this.kidLife ? this.sim.service('animals').all()[0] : null; if (b?.move && d) { const q = b.move.road.at(b.move.m(this.t)); Object.assign(d.pose, { x: q.x, z: q.z, yaw: q.yaw }); } this.aim(true); }
  /** After every step of the simulation the shot has the last word on where its people are. */
  private step(): void {
    const { sim } = this; if (this.towed.length) for (const v of sim.vehicles.values()) if (v.kind !== 'metro' && this.towed.some(q => hypot(v.pose.x - q.x, v.pose.z - q.z) < q.r)) { v.pose.x += 4000; v.speed = 0; } for (const p of this.cast.values()) p.step(this.t + STEP_DT); if (this.kidLife) { for (const r of ROLES) if (!this.cast.has(ID[r])) { const p = sim.people.get(ID[r]); if (p) p.doing = { act: 'gone', since: 0 }; } const d = sim.service('animals').all()[0]; if (d) { const b = this.beast; if (!b) { d.goal = { k: 'held', until: 1e12 }; } else { d.goal = { k: 'pose', until: 1e12, act: b.act as never }; d.act = b.act as never; const q = b.move ? b.move.road.at(b.move.m(this.t)) : b; Object.assign(d.pose, { x: q.x, z: q.z, yaw: q.yaw, y: b.y ?? this.ground(q.x, q.z, d.pose.y) }); d.place = b.place ?? this.inside(d.pose); d.joy = this.dog.joy; d.gaze = this.dogs; } } }
    if (this.empty) for (const p of sim.people.values()) if (!this.cast.has(p.id)) p.doing = { act: 'gone', since: 0 };
  }
  private kept = 0; /** The light has a calendar of its own. */
  private calendar(on: boolean): void {
    const { sim } = this; if (on) { this.kept = sim.now; if (!this.months && !this.hours) return; const d = Math.floor(sim.now / DAY), h = this.hours ? this.hours(this.t) : (sim.now % DAY) / HOUR, m = this.months ? this.months(this.t) : null, day = m === null ? d : Math.floor(d / 84) * 84 + (m - 1) * 7; sim.now = Math.floor(day) * DAY + h * HOUR; return; }
    sim.now = this.kept; if (!this.months) return; const m = ((this.months(this.t) - 1) % 12) + 1, r = (a: number, b: number) => clamp((m - a) / (b - a)), hump = (a: number, b: number, c: number, d: number) => min(r(a, b), 1 - r(c, d)); air.autumn.value = hump(10.1, 10.9, 12.6, 12.9); air.bare.value = m > 6 ? r(11.2, 12) : 1 - r(2.8, 4.1); air.dry.value = max(hump(10.6, 11.8, 14, 15), 1 - r(2.6, 3.7)) * 0.75; if (!this.kidLife) { air.early.value = hump(2.7, 3.05, 3.8, 4.15); air.cherry.value = hump(3.95, 4.15, 4.5, 4.75); }
  }
  // ---------- lens ----------
  private now_: Lens = { eye: [0, 2, 0], aim: [0, 1, 5] }; private put(l: Lens, t: number): void {
    const c = this.v.camera, mm = l.mm ?? 35, h = (l.hand ?? 0) * 0.012 * min(1.4, 50 / mm), a = l.aim, e = l.eye; c.fov = fov(mm); c.aspect = WIDE; c.near = 0.05; c.position.set(e[0] + drift(t * 0.9, 31) * h * 1.6, e[1] + drift(t * 1.1, 47) * h * 1.6, e[2] + drift(t * 0.8, 59) * h * 1.6); const far = hypot(a[0] - e[0], a[1] - e[1], a[2] - e[2]) || 1; c.up.set(0, 1, 0); c.lookAt(a[0], a[1], a[2]); const k = h * 0.9; c.rotateY(drift(t * 1.15, 3) * k + drift(t * 5.5, 5) * k * 0.09); c.rotateX(drift(t * 1.3, 11) * k + drift(t * 6.1, 13) * k * 0.09); c.rotateZ((l.roll ?? 0) + drift(t * 0.7, 17) * k * 0.6); c.updateProjectionMatrix(); let k9 = 1; if (this.tall) { const q = this.cropped(t), E = c.projectionMatrix.elements, H0 = Math.tan((c.fov * PI) / 360); k9 = q.k; E[5] = 1 / (H0 * q.k); E[0] = (E[5] * this.H) / this.W; E[8] = E[0] * q.x * H0 * WIDE; E[9] = E[5] * q.y * H0; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); } c.updateMatrixWorld(true); const foc = l.focus === undefined ? far : typeof l.focus === 'number' ? l.focus : this.depthOf(l.focus); this.press.U.focus.value = max(0.05, foc); this.press.U.hole.value = l.f ? mm / 1000 / l.f / 2 : 0; this.press.U.focal.value = this.H / 2 / Math.tan((c.fov * PI) / 360) / k9;
  }
  /** The middle of what gets fine shadows: where the player is, unless the shot says otherwise. */ centre: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 };
  private depthOf(p: V3): number { const c = this.v.camera, d = new THREE.Vector3(); c.getWorldDirection(d); return (p[0] - c.position.x) * d.x + (p[1] - c.position.y) * d.y + (p[2] - c.position.z) * d.z; }
  private aim(ask: boolean): void { if (!this.press) return; const c = this.v.camera, k = this.set_; if (ask || !k.on) { if (this.camera_) this.now_ = this.camera_(this.t); this.put(this.now_, this.t); k.on = true; k.p.copy(c.position); k.q.copy(c.quaternion); k.m.copy(c.projectionMatrix); k.w.copy(c.matrixWorld); k.fov = c.fov; return; } c.position.copy(k.p); c.quaternion.copy(k.q); c.projectionMatrix.copy(k.m); c.matrixWorld.copy(k.w); c.matrixWorldInverse.copy(k.w).invert(); c.projectionMatrixInverse.copy(k.m).invert(); c.fov = k.fov; c.near = 0.05; }
  private set_ = { on: false, p: new THREE.Vector3(), q: new THREE.Quaternion(), m: new THREE.Matrix4(), w: new THREE.Matrix4(), fov: 50 };
  /** Every strip is held at every tick; only those of a tick that is photographed are drawn. */ private seen = true;
  /** Whether this tick is photographed: what is costly to shape can wait for one that is. */ get watched(): boolean { return this.seen && this.t > -0.005; }
  private words(): void { for (const { l, place } of this.labels) { place(this.t); if (this.seen) l.set(this.t); } }
  private finish(dt: number): void {
    // Exposure and room light as the game sets them, but settled from the first frame.
    const { sim } = this, U = this.press.U, home = sim.player.place && sim.place(sim.player.place).building ? 1 : 0, dark = air.dark.value as number, e = this.first ? 1 : 1 - exp(-dt * 2.2), kin = this.kidLife; this.inside_ += (home - this.inside_) * e; const lamp = 0.6, want = kin ? exposure(dark, this.inside_, lamp, clamp(((air.sunUp.value as number) - 0.55) / 0.4)) : 1; this.light_ += (want - this.light_) * (this.first ? 1 : 1 - exp(-dt * 1.6)); if (this.t >= 0) this.first = false; U.light.value = this.light_ * this.gain(this.t); U.inside.value = this.inside_; U.grown.value = kin ? this.grown : 1; this.sun(); const p = sim.player.pose; this.centre = { x: p.x, y: p.y, z: p.z }; this.aim(true);
  }
  /** Bigger, sharper maps than the game has room for. */
  private sun(): void { if (!this.suns) this.v.scene.traverse(o => { if ((o as THREE.DirectionalLight).isDirectionalLight) this.suns ??= o as THREE.DirectionalLight; }); this.lamps = this.v.scene.children.filter(o => (o as Shade).shadow && !(o as THREE.Light).isLight && o !== dome.lamp) as Shade[]; this.lamps.forEach((l, i) => { const s = l.shadow, half = i ? this.shade.live : this.shade.still, size = 4096; s.normalBias = min(0.05, (half * 2 / size) * 1.6); s.bias = -0.00012; if (s.mapSize.width !== size || s.camera.right !== half) { s.mapSize.set(size, size); s.camera.left = s.camera.bottom = -half; s.camera.right = s.camera.top = half; s.camera.updateProjectionMatrix(); } s.radius = 1; s.needsUpdate = true; }); }
  /** Exposes one frame. The game moves on by its ticks; the pictures are spread over the part of them the shutter is open. */
  frame(i: number): void {
    const T = this.ticks, N = this.samples, open = (this.shot.shutter ?? 0.5) / 60, t0 = i / 60, c = this.v.camera, U = this.press.U, P = new THREE.Matrix4(), base = this.tick; void base; this.press.clear(); U.fill.value = N === 1 ? 1 : min(1, 1.7 / Math.sqrt(N)); const at = Array.from({ length: N }, (_, s) => ({ s, t: t0 + ((s + 0.5) / N) * open })); let next = 0;
    for (let k = 0; k < T; k++) {
      const end = t0 + (k + 1) / 60 / T; this.seen = next < N && at[next].t < end + 1e-9; if (k > 0 || i > 0) this.turn(1000 / 60 / T, 1 / 60 / T); this.t = t0 + k / 60 / T; if (k === 0 && i === 0) this.turn(0, 0);
      let fresh = true; while (next < N && at[next].t < end + 1e-9) {
        const { s, t } = at[next++]; if (this.camera_) this.now_ = this.camera_(t); this.put(this.now_, t); const j = N === 1 ? [0.5, 0.5] : [spread(s, 0), spread(s, 1)], a = spread(s, 3) * TAU, r = N === 1 ? 0 : Math.sqrt(spread(s, 2)) * (U.hole.value as number), dx = cos(a) * r, dy = sin(a) * r, e = c.projectionMatrix.elements, F = U.focus.value as number;
        // Another point of the lens: the eye moves aside and the frustum leans back, so that whatever is in focus stays put.
        if (r) { const m = c.matrixWorld.elements; c.position.set(c.position.x + m[0] * dx + m[4] * dy, c.position.y + m[1] * dx + m[5] * dy, c.position.z + m[2] * dx + m[6] * dy); c.updateMatrixWorld(true); } e[8] += -(e[0] * dx) / F + ((j[0] - 0.5) * 2) / this.W; e[9] += -(e[5] * dy) / F + ((j[1] - 0.5) * 2) / this.H; c.projectionMatrixInverse.copy(P.copy(c.projectionMatrix).invert());
        // Another point of the sun.
        const q = spread(s, 5) * TAU, w = N === 1 ? 0 : Math.sqrt(spread(s, 4)) * (this.softness * PI) / 360, back = this.lamps.map(l => l.position.clone()); for (const l of this.lamps) { const d = l.position.clone().sub(l.target.position), n = d.length(), u = new THREE.Vector3(-d.z, 0, d.x).normalize(), o = new THREE.Vector3().crossVectors(d, u).normalize(); l.position.addScaledVector(u, cos(q) * w * n).addScaledVector(o, sin(q) * w * n); l.updateMatrixWorld(); l.shadow.needsUpdate = true; }
        dome.depth.value = N < 6 ? 0 : N < 12 ? 0.6 : 0.9; lookUp(this.centre, spread(s, 6), spread(s, 7)); /* Between two ticks nothing has moved but the lens and the lamps. */ this.v.scene.matrixWorldAutoUpdate = fresh; fresh = false; this.press.add(1 / N); this.v.scene.matrixWorldAutoUpdate = true; this.lamps.forEach((l, n) => l.position.copy(back[n]));
      }
    }
    this.mark(i);
  }
  /** Where everything stood in the picture, for the cut that follows. */
  private mark(i: number): void { const c = this.v.camera, V = new THREE.Vector3(), on = (p: V3) => { V.set(...p).project(c); return V.z < 1 ? [+V.x.toFixed(4), +V.y.toFixed(4)] : null; }, half = (d: number, size: number) => +((size * 2) / (2 * Math.tan((c.fov * PI) / 360) * max(0.1, d))).toFixed(4); this.marks.push({ i, eye: v3(c.position).map(n => +n.toFixed(3)), fov: +c.fov.toFixed(2), people: Object.fromEntries([...this.cast.values()].filter(p => p.h.fig && !p.h.hidden).map(p => [p.name, { head: on(p.eyes), h: half(this.depthOf(p.eyes), 0.24 * p.h.fig.head) }])), labels: this.labels.filter(x => x.l.group.visible).map(x => ({ text: x.l.line.words.map(w => w.text).join(' '), at: on(x.l.at), h: half(this.depthOf(x.l.at), x.l.size * x.l.scale) })) }); }
  async develop(i: number): Promise<Uint16Array> { return this.press.develop(i); }
  log(): SoundEvent[] { return this.sounds.map(({ from, ...s }) => ({ ...s, t: +s.t.toFixed(4), ...(from && !s.at ? { at: from().map(n => +n.toFixed(2)) as V3 } : {}) })).sort((a, b) => a.t - b.t); }
}
type Shade = THREE.Object3D & { shadow: THREE.DirectionalLightShadow; target: THREE.Object3D };

export { v3 };
