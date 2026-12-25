import type * as THREE from 'three/webgpu';
import { Color } from 'three/webgpu';
import { clamp, PLAYER, smooth, toWorld, type PersonId, type PlaceId } from '../../core';
import { air } from '../../look/air';
import { controls, lens } from '../../input';
import { kidView } from '../contract';
import './look.css';
import { quilt } from './bed';
import { busRide } from './bus';
import { decorate } from './decor';
import { garden } from './garden';
import { exposure, place, type Put, type V } from './lens';
import { actors } from './people';
import { makePrint } from './print';
import { compose, frame, holds, inWay, open, wrap, type Head, type Room, type Shot } from './shot';
import { makeSharp } from './sharp';
import { leaves, makeSolid } from './solid';

/** The rooms as src/places/interiors keeps them. */
interface Rooms { here: THREE.Material; live: Map<PlaceId, { group: THREE.Group; body: THREE.Mesh | null; pieces: { kind: string }[]; whole?: true }>; U: { day: { value: THREE.Color }; lamp: { value: number }; sunColor: { value: THREE.Color } } }
export const rooms = (): Rooms | undefined => (globalThis as { interiorsView?: Rooms }).interiorsView;

const GOLD = new Color(0xffe2b4);
/** The world as a five-year-old sees it: from low down, larger than life, in the light one remembers. */
export default kidView({ id: 'kid.look', setup(v) {
  const { sim, camera } = v, print = makePrint(v.renderer, v.scene, camera), I = sim.service('interiors'), ground = sim.service('ground'); v.paint(print.draw, print.warm); let time = 0; const cast = actors(sim, () => time);
  (air.bounce.value as THREE.Color).setHex(0xb59f80).multiplyScalar(0.74); // The paving gets its light from above, so that it is not darker than the walls beside it.
  const quality = new URLSearchParams(location.search).get('quality'); if (quality) print.level = Number(quality);
  const building = (): PlaceId | null => { const p = sim.player.place; return p && sim.place(p).building ? p : null; };

  // ---------- the lens ----------
  let yaw = 0, pitch = 0.16, reach: number | null = null, care = 0, watch: PersonId | null = null, until = 0, tall = 1, wasIn = false, fov = 62, first = true, abed = 0, awake = -1, here: V = sim.player.pose; const lay = { eye: { x: 0, y: 0, z: 0 }, aim: { x: 0, y: 0, z: 0 }, on: false };
  sim.bus.on('kid.said', s => { const me = sim.player.pose, gap = Math.hypot(s.pose.x - me.x, s.pose.z - me.z); if (s.by !== PLAYER && s.by.startsWith('p:') && gap < 3.4) { watch = s.by as PersonId; until = time + 4 + s.text.length * 0.12; } });
  // The engine still turns the head: the way from the child to its lens is read before anybody moves it.
  v.frame(f => { time = f.time; const eye = sim.build.eye, dx = camera.position.x - f.focus.x, dy = camera.position.y - f.focus.y - eye, dz = camera.position.z - f.focus.z, flat = Math.hypot(dx, dz); if (flat + Math.abs(dy) > 0.05) { yaw = Math.atan2(dx, dz); pitch = Math.atan2(dy, flat); } }, 1);
  /** The lens never sits inside a van: whatever is parked or passing is in its way too. */
  const past = (from: V, dir: V, max: number): number => { let far = max; if (building()) return far; for (const c of sim.vehicles.values()) { if (Math.abs(c.pose.x - from.x) > 12 || Math.abs(c.pose.z - from.z) > 12 || c.kind === 'metro' || c.kind === 'boat') continue; const big = c.kind === 'bus', small = c.kind === 'scooter' || c.kind === 'bicycle', hw = big ? 1.45 : small ? 0.35 : c.kind === 'van' ? 1.05 : 0.98, hl = big ? 5.8 : small ? 0.9 : c.kind === 'van' ? 2.6 : 2.4, top = c.pose.y + (big ? 3.1 : c.kind === 'van' ? 2.1 : 1.5), s = Math.sin(c.pose.yaw), k = Math.cos(c.pose.yaw); for (let t = 0; t < far; t += 0.15) { const x = from.x + dir.x * t - c.pose.x, z = from.z + dir.z * t - c.pose.z; if (from.y + dir.y * t < top && Math.abs(x * k - z * s) < hw && Math.abs(x * s + z * k) < hl) { far = Math.max(0, t - 0.1); break; } } } return far; };
  const free = (from: V, dir: V, max: number): number => { const home = building(), far = Math.min(past(from, dir, max), ground.ray(from, dir, max), leaves(sim, from, dir, max)), y = sim.player.pose.y + 0.2; let t = 0.1; while (t < far) { const at = I.at({ x: from.x + dir.x * t, y, z: from.z + dir.z * t }); if (home ? at !== home : at && sim.place(at).building) return Math.max(0, t - (home ? 0.3 : 0.1)); t += 0.12; } return Math.min(far, max); };
  // Whoever sits with you or talks to you is in the picture, and so are you, from the front. The stick, a menu or a step takes it back.
  let shot: { s: Shot; kind: string; at: number } | null = null, before = '', since = 0, off = '', offAt = -9, cut: { eye: V; to: V; t0: number; long: number } | null = null; const out = { eye: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 0, z: 0 } }, solid = makeSolid(v);
  const hand = (): void => { offAt = time; off = shot?.kind ?? off; }; v.renderer.domElement.addEventListener('pointermove', e => { if (shot && (e.buttons || e.pointerType === 'touch') && Math.hypot(e.movementX, e.movementY) > 1.5) hand(); });
  /** Passing from one picture to another: a glide where there is a way between them, else a cut. */
  const pass = (to: V): void => { const d = Math.hypot(to.x - out.eye.x, to.y - out.eye.y, to.z - out.eye.z); cut = { eye: { ...out.eye }, to: { ...out.to }, t0: time, long: sim.settings.motion !== 'less' && d < 3.4 && open(free, out.eye, to, 0.1) ? 0.45 + d * 0.16 : 0 }; };
  const still = (): string => {
    const p = sim.player, act = p.doing.act, layer = controls.layer(); if (sim.skipping || lens.at || layer === 'menu' || layer === 'sleep' || act === 'sleep' || act === 'walk' || act === 'run' || Math.hypot(sim.intent.x, sim.intent.z) > 0.1 || sim.service('move').isMoving(PLAYER) || sim.service('move').vehicleOf(PLAYER)) return '';
    if (act === 'eat' || act === 'floorplay' || (act === 'sit' && p.doing.furniture) || /^kid_(down|sulk|hurt|cry)/.test(act)) return `with/${act}`; return watch && time < until ? 'talk' : '';
  };
  /** Hand in hand along the street, while somebody says something: from in front and a little aside, walking backwards before them, so that both faces are in the picture. */
  let stroll: { with: PersonId; a: number; yaw: number; since: number } | null = null, strolled = -99;
  const along = (dt: number): boolean => {
    const m = sim.player.pose, me = cast.head(PLAYER), drop = (): boolean => { if (stroll) { stroll = null; strolled = time; if (shot?.kind === 'walk') { shot = null; pass(follow(time, 0).eye); } } return false; };
    if (!me || building() || lens.at || controls.layer() || sim.skipping || !sim.service('move').isMoving(PLAYER) || Math.hypot(sim.intent.x, sim.intent.z) > 0.1 || Math.hypot(controls.right.x, controls.right.y) > 0.2) return drop();
    const view = (w: { a: number; yaw: number }, to: V): Shot | null => { const a = w.yaw + w.a, eye = { x: m.x + Math.sin(a) * 2.35, y: m.y + 0.78, z: m.z + Math.cos(a) * 2.35 }, heads = [{ at: me, yaw: 0, weight: 1 }, { at: to, yaw: 0, weight: 1 }]; if (sim.plan.waterAt(eye.x, eye.z) || !open(free, me, eye, 0.05) || !open(free, eye, to)) return null; return { eye, aim: frame(eye, heads, 54, camera.aspect).aim, seen: 2, score: 0 }; };
    if (stroll) { const to = cast.head(stroll.with); stroll.yaw += wrap(m.yaw - stroll.yaw) * (1 - Math.exp(-dt * 1.7)); const s = to && Math.hypot(to.x - m.x, to.z - m.z) < 2.2 ? view(stroll, to) : null; if (!s || (time > until + 1.6 && time - stroll.since > 5)) return drop(); shot = { s, kind: 'walk', at: time }; return true; }
    if (time - strolled < 7) return false; const says = watch && time < until ? watch : time - strolled > 24 ? [...sim.people.values()].find(p => p.id !== PLAYER && !p.place && Math.hypot(p.pose.x - m.x, p.pose.z - m.z) < 1.3 && sim.service('move').isMoving(p.id))?.id ?? null : null; if (!says) return false; const w = sim.person(says).pose, to = cast.head(says); if (!to || (sim.now - sim.person(says).born) / (84 * 86400) < 15 || Math.hypot(w.x - m.x, w.z - m.z) > 1.7) return false;
    // From the child's side: the grown-up is behind, not in front.
    const side = Math.sign(wrap(Math.atan2(w.x - m.x, w.z - m.z) - m.yaw)) || 1; for (const a of [-side * 0.5, -side * 0.8, -side * 0.2, side * 0.3]) { const s = view({ a, yaw: m.yaw }, to); if (s) { stroll = { with: says, a, yaw: m.yaw, since: time }; shot = { s, kind: 'walk', at: time }; cut = null; return true; } } strolled = time - 5; return false;
  };
  v.frame(f => {
    if (along(f.dt)) return; const kind = still(), me = cast.head(PLAYER), m = sim.player, home = building(); if (off && (off !== kind && kind) && time - offAt > 0.5) off = ''; if (shot && Math.hypot(controls.right.x, controls.right.y) > 0.2 && !controls.layer()) hand(); if (off && time - offAt > 9) off = '';
    if (!kind) before = ''; if (!kind || !me || off === kind) { if (shot) { shot = null; lens.yaw = null; const p = follow(time, 0); pass(p.eye); } return; }
    if (kind !== before) { before = kind; since = time; } if (time - since < 0.3) return; // Bodies first come to rest.
    const speaker = watch && time < until ? watch : null, near = [...sim.people.values()].filter(p => p.id !== PLAYER && p.place === m.place && p.doing.act !== 'gone' && Math.abs(p.pose.y - m.pose.y) < 1.2 && Math.hypot(p.pose.x - m.pose.x, p.pose.z - m.pose.z) < 4.5), at = (id: PersonId): V | null => cast.head(id);
    const head = (id: PersonId, weight: number): Head[] => { const h = at(id); return h ? [{ at: h, yaw: cast.facing(id) ?? sim.person(id).pose.yaw, weight }] : []; }, mine: Head = { at: me, yaw: m.pose.yaw, weight: kind === 'talk' ? 1.1 : 2 }, room: Room = { free, others: near.map(p => at(p.id)).filter((x): x is V => !!x), floor: m.pose.y, fov: camera.aspect < 0.8 ? 70 : 54, aspect: camera.aspect, yaw, near: 1.05, far: home ? 3.1 : 3.4, sure: home ? solid.clear : undefined, whole: kind === 'talk' };
    if (shot && shot.kind === kind && (time - shot.at < 1.6 || holds(shot.s, [mine, ...(speaker ? head(speaker, 1) : [])], room))) return;
    const with3 = kind === 'talk' ? [] : near.filter(p => p.id !== speaker && Math.hypot(p.pose.x - m.pose.x, p.pose.z - m.pose.z) < 2.3).slice(0, 4), s = compose([mine, ...(speaker ? head(speaker, 1.4) : []), ...with3.flatMap(p => head(p.id, 0.6))], room); if (!s) { if (shot) { shot = null; lens.yaw = null; pass(follow(time, 0).eye); } off = kind; offAt = time - 6; return; }
    shot = { s, kind, at: time }; pass(s.eye); lens.yaw = Math.atan2(s.eye.x - me.x, s.eye.z - me.z);
  }, 2);
  // A door, a cupboard or a back between the lens and the child: round to the nearest side from which there is a child to see.
  let blind = 0, looked = 0, from = { x: 0, y: 0, z: 0, hx: 0, hz: 0 }; v.frame(() => {
    if (time - looked < 0.35) return; looked = time; const me = cast.head(PLAYER), c = camera.position; if (me && !blind && Math.hypot(c.x - from.x, c.y - from.y, c.z - from.z) + Math.hypot(me.x - from.hx, me.z - from.hz) < 0.06) return; if (me) from = { x: c.x, y: c.y, z: c.z, hx: me.x, hz: me.z }; if (shot || !me || controls.layer() || sim.skipping || sim.player.doing.act === 'sleep') { blind = 0; return; } if (turning !== null && Math.abs(wrap(turning - yaw)) < 0.12) { turning = null; lens.yaw = null; }
    const people = [...sim.people.values()].filter(p => p.id !== PLAYER && p.place === sim.player.place && p.doing.act !== 'gone').map(p => cast.head(p.id)).filter((x): x is V => !!x), seen = (eye: V) => solid.clear(eye, me) && !people.some(b => inWay(eye, me, b)); /* Out of doors only a wall at the child's back: there the lens would look out of its own eyes for a whole street. */ if ((!building() || seen(camera.position)) && Math.hypot(camera.position.x - me.x, camera.position.y - me.y, camera.position.z - me.z) > 0.72) { blind = 0; return; } if (++blind < 2) return; blind = 0;
    for (const room of [1.3, 0.8]) for (let k = 1; k < 24; k++) { const a = yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.27, p = follow(time, 0, a); if (p.near > room && seen(p.eye)) { turning = a; lens.yaw = a; return; } }
  }, 98); let turning: number | null = null;
  // A lamp post is too thin to stop a lens and thick enough to hide a child: the lens passes it on the other side.
  let sway = 1, lean = 1; v.frame(f => {
    if (!building() && !shot) { const me = sim.player.pose, h = { x: me.x, y: me.y + 0.75, z: me.z }, post = (k: number): boolean => { const e = follow(time, 0, yaw, k).eye, d = Math.hypot(e.x - h.x, e.y - h.y, e.z - h.z), n = { x: (e.x - h.x) / d, y: (e.y - h.y) / d, z: (e.z - h.z) / d }; if (d < 0.8) return false; for (const o of [0, 0.04, 0.08]) if (ground.ray({ x: h.x + n.x * o, y: h.y + n.y * o, z: h.z + n.z * o }, n, d - 0.2) < d - 0.25) return true; return false; }; if (post(lean) && !post(-lean * 1.6)) lean = -Math.sign(lean) * 1.6; else if (Math.abs(lean) > 1 && !post(1)) lean = 1; } else lean = 1;
    sway += (lean - sway) * (1 - Math.exp(-f.dt * 6));
  }, 29);
  /** The lens at its own place, behind the child. */
  function follow(_t: number, dt: number, at = yaw, side = sway): Put { const home = building(), wide = camera.aspect < 0.8, act = sim.player.doing.act, lying = act === 'sleep'; return place({ at: dt ? here : sim.player.pose, eye: tall, yaw: at, pitch: lying ? pitch + 0.12 : pitch - 0.13, back: (lying ? 2.3 : home ? 2.15 : 2.7) * (wide ? 1.2 : 1), side: (wide ? 0.08 + 0.16 * Math.max(0, Math.abs(side) - 1) : home ? 0.26 : 0.34) * side, face: watch ? cast.head(watch) : null, care, fov }, free, dt ? (first ? null : reach) : null, dt); }
  v.frame(f => {
    const home = building(), act = sim.player.doing.act, lying = act === 'sleep', sitting = /sit|eat/.test(act) && !!sim.player.doing.furniture; if (!!home !== wasIn) { wasIn = !!home; if (reach !== null) reach = Math.min(reach, 1.1); }
    const want = lying ? 0.72 : sitting ? 0.82 : sim.build.eye * 0.94; tall += (want - tall) * (1 - Math.exp(-f.dt * 5)); const face = watch && time < until ? cast.head(watch) : null; care += ((face ? 1 : 0) - care) * (1 - Math.exp(-f.dt * 2.6)); if (!face && care < 0.01) watch = null;
    const wide = camera.aspect < 0.8, goal = shot ? (wide ? 70 : 54) : wide ? 74 : home ? 68 : 62; fov += (goal - fov) * (1 - Math.exp(-f.dt * 3)); if (first) { fov = goal; tall = want; }
    here = f.focus; const p = follow(f.time, Math.max(1e-4, f.dt)); reach = p.reach; first = false;
    // From behind the child to a photographer's place and back.
    { const eye = shot?.s.eye ?? p.eye, aim = shot?.s.aim ?? p.aim, to = { x: aim.x - eye.x, y: aim.y - eye.y, z: aim.z - eye.z }, t = cut && cut.long ? (f.time - cut.t0) / cut.long : 1, k = t >= 1 ? 1 : t * t * (3 - 2 * t); if (k >= 1 || !cut) { cut = null; Object.assign(out.eye, eye); Object.assign(out.to, to); } else for (const c of ['x', 'y', 'z'] as const) { out.eye[c] = cut.eye[c] + (eye[c] - cut.eye[c]) * k; out.to[c] = cut.to[c] + (to[c] - cut.to[c]) * k; } Object.assign(p.eye, out.eye); Object.assign(p.aim, { x: out.eye.x + out.to.x, y: out.eye.y + out.to.y, z: out.eye.z + out.to.z }); }
    // In bed: from beside your own feet, the pillow and the window in the picture. Getting up, the lens comes round behind you.
    if (lying && !lay.on) { lay.on = true; const b = sim.player.pose, h = { x: b.x - Math.sin(b.yaw) * 0.42, y: b.y + 0.72, z: b.z - Math.cos(b.yaw) * 0.42 }; let best = -9; for (const t of [0.95, -0.95, 0.7, -0.7, 0.45, -0.45, 1.25, -1.25, 0.1]) for (const up of [0.24, 0.42]) { const a = b.yaw + t, d = { x: Math.sin(a) * Math.cos(up), y: Math.sin(up), z: Math.cos(a) * Math.cos(up) }, r = Math.min(free(h, d, 1.9), 1.62) - 0.14, score = r - Math.abs(Math.abs(t) - 0.8) * 0.35; if (score > best) { best = score; lay.eye = { x: h.x + d.x * r, y: h.y + d.y * r, z: h.z + d.z * r }; lay.aim = { x: h.x + Math.sin(b.yaw) * 0.2, y: h.y + 0.02, z: h.z + Math.cos(b.yaw) * 0.2 }; } } }
    if (!lying) lay.on = false; abed = lying ? 1 : Math.max(0, abed - f.dt / 1.1); if (abed > 0 && (lying || lay.eye.y)) { const k = abed * abed * (3 - 2 * abed), mix = (a: V, b: V) => { a.x += (b.x - a.x) * k; a.y += (b.y - a.y) * k; a.z += (b.z - a.z) * k; }; mix(p.eye, lay.eye); mix(p.aim, lay.aim); }
    // The first look of the day: lids that open, close once more, and open.
    if (awake < 0) awake = sim.settings.motion === 'less' || !lying ? 9 : 0; awake = lying ? awake + f.dt : 9; const t = awake, o = (a: number, b: number) => smooth(a, b, t); print.sleepy.value = 1 - (0.12 + o(0.1, 1.2) * 0.33 - o(1.6, 2) * 0.35 + o(2.1, 3.3) * 0.9);
    // Never under the water, however low the child stands on the bank.
    if (!home) for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) { const w = sim.plan.waterAt(p.eye.x + dx, p.eye.z + dz); if (w && p.eye.y < w.level + 0.35) { const up = w.level + 0.35 - p.eye.y; p.eye.y += up; p.aim.y += up * 0.6; } }
    camera.position.set(p.eye.x, p.eye.y, p.eye.z); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(p.aim.x, p.aim.y, p.aim.z); camera.updateMatrixWorld();
  }, 30);

  /** After src/move has put its own camera behind the bus. */
  const bus = busRide(v); v.frame(f => bus.frame(camera, f.dt, f.focus), 31); v.frame(f => bus.frame(camera, 0, f.focus), 61);

  // ---------- whole rooms, with a child's things on the walls ----------
  const paper = decorate(sim); garden(v); quilt(v);
  // A grown-up's game takes walls away to look in from above. A child is inside, so every wall and the ceiling stay.
  v.frame(() => { for (const [id, l] of rooms()?.live ?? []) if (!l.whole && sim.place(id).kind !== 'stairwell') { l.whole = true; l.pieces = l.pieces.map(() => ({ kind: 'slab' })); } const r = rooms(); if (r) paper(r.live); }, 45);

  // ---------- light ----------
  let lamp = 0.5, inside = 0, light = 1.4;
  /** The lamp by the child's own bed. */
  const bedside = ((): V | null => { const h = sim.service('house').home, b = sim.plan.buildings.get(sim.place(h).building!)!, r = sim.service('house').room('mine'), l = sim.service('interiors').of(h)?.furniture ?? []; if (!r) return null; const all = l.filter(f => /lamp|nightstand|bedside/.test(f.kind)).map(f => ({ ...toWorld(b, f.x, f.z), y: r.y + 0.85 })).filter(p => sim.service('house').roomAt({ ...p, y: r.y + 0.2 }) === 'mine'); return all[0] ?? null; })();
  /** Evening at home is one lamp: over the table at dinner, by the bed for the story, and otherwise wherever the child is. */
  v.frame(f => {
    const at = print.pool.at.value as THREE.Vector3, me = sim.player.pose, home = building() === sim.service('house').home, hour = (sim.now / 3600) % 24, dusk = hour < 12 ? 1 - smooth(5.6, 6.6, hour) : smooth(17.4, 18.7, hour), room = home ? sim.service('house').roomAt(me) : null, scene = sim.service('days').scene().id, laid = home && !!sim.service('kidhome').home.st.table, story = room === 'mine' && (scene === 'bed' || scene === 'night') && !!bedside;
    const t = laid && room === 'living' ? sim.service('kidhome').home.table() : story ? { x: me.x * 0.65 + bedside!.x * 0.35, y: me.y + 0.8, z: me.z * 0.65 + bedside!.z * 0.35 } : me, to = { x: t.x, y: t.y + (story ? 0 : 0.7), z: t.z }, wide = laid && room === 'living' ? 1.75 : story ? 1.7 : 2.6, deep = !home ? 0 : dusk * (laid && room === 'living' ? 0.62 : story ? 0.72 : 0.36), k = 1 - Math.exp(-f.dt * 1.8);
    if ((print.pool.deep.value as number) < 0.02) at.set(to.x, to.y, to.z); else at.set(at.x + (to.x - at.x) * k, at.y + (to.y - at.y) * k, at.z + (to.z - at.z) * k); print.pool.wide.value += (wide - print.pool.wide.value) * k; print.pool.deep.value += (deep - print.pool.deep.value) * k;
  }, 91);
  v.frame(f => {
    const X = rooms()?.U, dark = air.dark.value as number; if (!X) return; const hour = (sim.now / 3600) % 24, home = building(), kin = home === sim.service('house').home, lit = sim.player.doing.act === 'sleep' && (hour < 6 || hour > 19) ? 0.12 : kin && sim.service('days').scene().id === 'bed' && sim.service('house').roomAt(sim.player.pose) === 'mine' ? 0.55 : kin ? (hour > 16.5 ? 1.12 : hour < 9 ? 0.85 : 0.5) : 0.42 + dark * 0.5; lamp += (lit - lamp) * (1 - Math.exp(-f.dt * 2)); X.lamp.value = Math.max(X.lamp.value, lamp);
    X.day.value.multiplyScalar(1.18); X.day.value.r *= 1.05; X.day.value.b *= 0.95; X.sunColor.value.multiplyScalar(2.1);
  }, 6);
  // The moon stays out of doors: through a window it cut a cold line down the middle of a face under the lamp.
  let moonlight: THREE.DirectionalLight | null = null; v.frame(() => { if (!building()) return; if (!moonlight) v.scene.traverse(o => { if ((o as THREE.DirectionalLight).isDirectionalLight && !moonlight) moonlight = o as THREE.DirectionalLight; }); if (moonlight) moonlight.intensity *= 1 - inside * Math.min(1, (air.dark.value as number) * 1.4); }, 95);
  v.frame(f => {
    const dark = air.dark.value as number; inside += ((building() ? 1 : 0) - inside) * (1 - Math.exp(-f.dt * 2.2)); print.inside.value = inside; light += (exposure(dark, inside, lamp, clamp(((air.sunUp.value as number) - 0.55) / 0.4)) - light) * (1 - Math.exp(-f.dt * 1.6)); print.light.value = light;
    // March is remembered in flower: the plum and the first cherry are out together.
    const early = air.early.value as number; if (early > 0.05) { air.early.value = Math.max(early, 0.9); air.cherry.value = Math.max(air.cherry.value as number, 0.75); }
    // The open sky fills the lanes with warm light by day; at night it is left alone.
    const A = air.ambient.value as THREE.Color, l = A.r * 0.3 + A.g * 0.6 + A.b * 0.1, w = 0.66 * (1 - dark), k = 1.82 - dark * 0.7; A.setRGB((A.r + (l * 1.1 - A.r) * w) * k, (A.g + (l * 1.0 - A.g) * w) * k, (A.b + (l * 0.93 - A.b) * w) * k);
    // Morning and evening air has a little gold in it, so that the end of the street is far away.
    const fog = v.scene.fog as THREE.Fog | null, low = (1 - clamp(((air.sunDir.value as THREE.Vector3).y - 0.1) / 0.45)) * (1 - dark); if (fog) { fog.near = Math.min(fog.near, 90 - low * 60); fog.far = Math.min(fog.far, 900 - low * 420); fog.color.lerp(GOLD, 0.34 * low); }
  }, 92);
  // A slow machine first draws fewer dots, then loses the halo; the colours stay as they are.
  const sharp = makeSharp(), fine = () => v.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75) * sharp.share); addEventListener('resize', () => sharp.again());
  let slow = 0, seen = 0; v.frame(f => { if (quality || document.visibilityState !== 'visible' || sim.skipping || controls.layer() === 'menu') return; if (sharp.frame(f.dt) !== null) fine(); if (print.level < 2 || sharp.share > 0.6) return; seen += f.dt; if (seen > 3) slow += (f.dt - slow) * 0.02; if (seen > 8 && slow > 1 / 40) print.level = 1; }, 93);
  v.frame(() => cast.tick(), 39);
} });
