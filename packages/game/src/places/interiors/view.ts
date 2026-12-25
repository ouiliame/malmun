import * as THREE from 'three/webgpu';
import { clamp, isOpen, toLocal, toWorld, type Building, type Door, type DoorId, type PersonId, type Place, type PlaceId, type View } from '../../core';
import { townOf } from '../gazetteer/briefs';
import { air } from '../../look/air';
import { Kit, shade } from './kit';
import { makeBoard, MODEL } from './board';
import { heights, OUTER, SILL, WHOLE, within, type Piece } from './cut';
import { wallOf as paintOf } from '../../world/streets/walls';
import { makeLettering } from './lettering';
import { outlook } from './outlook';
import { drawPlace } from './shell';
import { FEET, roomMaterial, roomUniforms, WINDOWS, type RoomUniforms } from './shader';

interface Live { group: THREE.Group; body: THREE.Mesh | null; ceiling: THREE.Mesh | null; pieces: Piece[]; used: number }
/** The people's shared draw calls (src/people/bodies): each names, row by row, what somebody wears. */
interface Crowd { actors: Map<PersonId, { row: number }>; batches?: Map<string, { mesh: THREE.Object3D; wear(row: number, id: string): void }> }
/** How high the wall behind a hung thing still stands. */
const wallOf = (l: Piece[], f: { x: number; z: number; yaw: number }, cut: number[]): number => { const along = Math.abs(Math.cos(f.yaw)) > 0.7; let best = 0, d = 0.3; l.forEach((p, i) => { if (p.kind !== 'wall' || p.along !== along) return; const e = Math.abs(p.at - (along ? f.z : f.x)); if (e < d) { d = e; best = i; } }); return best ? cut[best] ?? WHOLE : WHOLE; };
const LIT = ['convenience', 'bakery', 'pharmacy', 'grocer', 'hospital', 'station', 'metro', 'market', 'laundry', 'clothes', 'hairdresser', 'clinic', 'bath', 'restaurant', 'cafe', 'bar', 'hardware', 'florist', 'books', 'stairwell'];
/** Draws the inside of wherever the player is or is about to go, and looks in from above when walls are in the way. */
const view: View = { id: 'interiors', setup(v) {
  const { sim, scene, camera } = v, { plan } = sim, S = sim.service('interiors'), look = v.service('look'), U = roomUniforms(), V = roomUniforms(), here = roomMaterial(U, true), there = roomMaterial(V, false), live = new Map<PlaceId, Live>(), jobs = new Map<PlaceId, ReturnType<typeof drawPlace>>(), leaves = new Map<DoorId, { mesh: THREE.Mesh; k: number }>(), board = makeBoard(scene, townOf(sim.city, sim.seed)), cut: number[] = [], goal: number[] = [], words = makeLettering(sim);
  const cells = new Map<string, DoorId[]>(); for (const d of plan.doors.values()) { const k = `${Math.floor(d.at.x / 16)},${Math.floor(d.at.z / 16)}`; cells.set(k, [...(cells.get(k) ?? []), d.id]); }
  let sun: THREE.DirectionalLight | null = null, now: PlaceId | null = null, turnOn = 1, inside = 0, reach = 4, clock = 0, up = 0.5, steady = 1.1;
  const home = (p: Place): Building => plan.buildings.get(p.building!)!;

  const finish = (id: PlaceId, k: { body: Kit; ceiling: Kit; pieces: Piece[] }) => { const p = sim.place(id), b = home(p), it = S.of(id)!, g = new THREE.Group(), body = k.body.build(id === now ? here : there), ceiling = k.ceiling.build(id === now ? here : there); if (body) g.add(body); if (ceiling) g.add(ceiling); g.position.set(b.x, it.floorY, b.z); g.rotation.y = b.yaw; words.add(b, p, it, g); scene.add(g); live.set(id, { group: g, body, ceiling, pieces: k.pieces, used: clock }); jobs.delete(id); };
  const work = (id: PlaceId, until: number) => { let j = jobs.get(id); if (!j) jobs.set(id, (j = drawPlace(plan, sim.place(id), S.of(id)!))); while (performance.now() < until) { const r = j.next(); if (r.done) { finish(id, r.value); return; } } };
  const drop = (id: PlaceId) => { const l = live.get(id)!; scene.remove(l.group); l.body?.geometry.dispose(); l.ceiling?.geometry.dispose(); words.drop(id); live.delete(id); };
  /** Windows that let the sun in, nearest room first. */
  const aim = (id: PlaceId, X: RoomUniforms) => { const it = S.of(id)!, b = home(sim.place(id)), l = toLocal(b, sim.player.pose.x, sim.player.pose.z), box = it.box!, w = [...(it.windows ?? [])].map(q => { const r = it.rooms.find(r => r.id === q.room)!; return { q, r, d: Math.hypot(Math.max(r.x0 - l.x, 0, l.x - r.x1), Math.max(r.z0 - l.z, 0, l.z - r.z1)) }; }).sort((m, n) => m.d - n.d); for (let i = 0; i < WINDOWS; i++) { const e = w[i], P = X.pane.array![i] as THREE.Vector4, Q = X.span.array![i] as THREE.Vector4, R = X.room.array![i] as THREE.Vector4; if (!e) { Q.z = 0; continue; } const { q, r } = e, z = q.side === 'n' || q.side === 's'; P.set(z ? 0 : 1, q.side === 'n' ? box.z0 : q.side === 's' ? box.z1 : q.side === 'w' ? box.x0 : box.x1, q.at, q.w / 2 - 0.05); Q.set(q.y0 + 0.05, q.y1 - 0.05, 1, q.side === 'n' || q.side === 'w' ? -1 : 1); R.set(r.x0 - 0.02, r.z0 - 0.02, r.x1 + 0.02, r.z1 + 0.02); } X.up.value = it.floorY - b.baseY + 0.4;
    (['n', 's', 'w', 'e'] as const).forEach((side, i) => { const o = outlook(plan, b, it.floorY, side), F = X.face.array![i] as THREE.Vector4, h = o.house; (X.out.array![i] as THREE.Vector4).set(o.far, o.top, o.foot, { town: 0, sea: 1, hill: 2, river: 3 }[o.beyond]); A.setHex(paintOf(h ?? b, n => look.color(n))); F.set(A.r, A.g, A.b, (h ?? b).seed % 97); }); };

  const leaf = (d: Door): THREE.Mesh => {
    const kit = new Kit((_x, _y, _z, nx, ny, nz, o) => { const s = 0.62 + 0.12 * ny + 0.08 * nx + 0.06 * nz; o[0] = 0.16; o[1] = s; o[2] = s * 0.92; o[3] = s * 0.8; }), ko = plan.lang === 'ko', to = sim.place(d.b), shop = !d.a && to.kind !== 'home' && to.kind !== 'stairwell', col = shop ? (ko ? 0x9aa3a4 : 0x3f5b52) : ko ? 0x5f7f7a : [0x7a4f36, 0x2f5d50, 0x6a3a34][home(to).seed % 3]; kit.at(0, 0, 0, 0, -9); kit.box(d.w / 2, 0.03, 0, d.w - 0.03, d.h - 0.05, 0.05, col, { pat: ko ? 17 : 15, bottom: true });
    if (shop) for (const s of [-1, 1]) kit.box(d.w / 2, 0.7, s * 0.026, d.w * 0.7, 1.2, 0.012, 0x7d9aa0); else if (!ko) for (const [y, h] of [[0.22, 0.7], [1.12, 0.78]]) for (const s of [-1, 1]) kit.box(d.w / 2, y, s * 0.026, d.w * 0.66, h, 0.012, shade(col, 0.86), { pat: 15, r: 0.004 });
    for (const s of [-1, 1]) { kit.box(d.w - 0.1, 0.98, s * 0.045, 0.05, ko ? 0.22 : 0.05, 0.035, ko ? 0x2b2d2e : 0xc79a4b, { r: 0.01 }); kit.box(d.w - 0.13, 1, s * 0.07, 0.12, 0.02, 0.02, 0xd3d8d8); } if (!shop) kit.box(d.w / 2, 1.5, 0.027, 0.02, 0.02, 0.006, 0x1b1c1d, { lite: true }); return kit.build(there)!;
  };
  const local = new THREE.Vector3(), A = new THREE.Color(), dir = new THREE.Vector3(), eye = new THREE.Vector3(), aimAt = new THREE.Vector3(), want = new THREE.Vector3(), first = { done: false };
  v.frame(f => {
    clock = f.time; const me = sim.player, id = me.place && sim.place(me.place).building ? me.place : null, night = look.night();
    if (!sun) scene.traverse(o => { if ((o as THREE.DirectionalLight).isDirectionalLight && !sun) sun = o as THREE.DirectionalLight; });
    // Which places to have ready: this one, then those behind the nearest doors
    const need: { id: PlaceId; d: number }[] = id ? [{ id, d: 0 }] : [], cx = Math.floor(f.focus.x / 16), cz = Math.floor(f.focus.z / 16); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const k of cells.get(`${cx + i},${cz + j}`) ?? []) { const d = plan.doors.get(k)!, e = Math.hypot(d.at.x - f.focus.x, (d.at.y - f.focus.y) * 2, d.at.z - f.focus.z), open = sim.doors.get(k)!.open; if (e < (open ? 14 : 4.5)) for (const q of [d.b, d.a]) if (q && !need.some(n => n.id === q)) need.push({ id: q, d: e }); }
    need.sort((a, b) => a.d - b.d); const until = performance.now() + (first.done ? 5 : 400); let busy = false; for (const n of need.slice(0, 7)) { const l = live.get(n.id); if (l) { l.used = clock; continue; } if (busy) break; if (n.id === id) { work(id, performance.now() + 1000); } else { work(n.id, until); busy = true; } } if (id) first.done = true;
    if (live.size > 10) for (const [k, l] of live) if (clock - l.used > 12) { drop(k); break; } for (const k of jobs.keys()) if (!need.some(n => n.id === k)) jobs.delete(k);
    if (id !== now) { const a = now && live.get(now), b = id && live.get(id); if (a) { if (a.body) a.body.material = there; if (a.ceiling) { a.ceiling.material = there; a.ceiling.visible = true; } } if (b) { if (b.body) b.body.material = here; if (b.ceiling) b.ceiling.material = here; } cut.length = 0; now = id; if (id) aim(id, U); }

    // Light of the hour
    const kind = id ? sim.place(id).kind : 'street', shop = LIT.includes(kind) && (!id || isOpen(sim.place(id).hours, sim.now)), asleep = me.doing.act === 'sleep', goal = asleep ? 0.03 : shop ? 0.5 + night * 0.5 : Math.max(0.2, night * 0.95); turnOn += (goal - turnOn) * (1 - Math.exp(-f.dt * 5));
    for (const X of [U, V]) { X.night.value = night; X.time.value = f.time % 1000; X.lamp.value = X === U ? turnOn : 0.3 + night * 0.65; const c = X.day.value as THREE.Color; c.setRGB(2.1, 2.04, 1.92).lerp(A.setRGB(0.07, 0.1, 0.19), night); if (sun) { (X.sunColor.value as THREE.Color).copy(sun.color).multiplyScalar(Math.min(1.25, sun.intensity * 0.38) * (1 - night)); } (X.low.value as THREE.Color).copy(air.low.value as THREE.Color); (X.top.value as THREE.Color).copy(air.top.value as THREE.Color); }
    if (id) { const p = sim.place(id), b = home(p), it = S.of(id)!, e = toLocal(b, camera.position.x, camera.position.z); local.set(e.x, camera.position.y - it.floorY, e.z); (U.eye.value as THREE.Vector3).copy(local); if (sun) { dir.copy(sun.position).sub(sun.target.position).normalize(); const c = Math.cos(b.yaw), s = Math.sin(b.yaw); (U.sun.value as THREE.Vector3).set(dir.x * c - dir.z * s, dir.y, dir.x * s + dir.z * c); }
      let n = 0; for (const q of sim.people.values()) { if (n >= FEET) break; if (q.place !== id || q.doing.act === 'sleep') continue; const o = v.service('people').object(q.id), w = q.id === me.id ? f.focus : o ? o.position : q.pose, l = toLocal(b, w.x, w.z); (U.feet.array![n++] as THREE.Vector4).set(l.x, w.y - it.floorY, l.z, 0); } for (; n < FEET; n++) (U.feet.array![n] as THREE.Vector4).y = -99; }

    // Doors turn as they are opened. The street draws its own; ours stands in for it in the model.
    for (const n of need) for (const k of sim.place(n.id).doors) { const d = plan.doors.get(k)!; if (leaves.has(k) || !live.has(n.id)) continue; const mesh = leaf(d); if (!d.a) mesh.layers.set(MODEL); scene.add(mesh); leaves.set(k, { mesh, k: sim.doors.get(k)!.open ? 1 : 0 }); }
    for (const [k, l] of leaves) { const d = plan.doors.get(k)!; if (Math.abs(d.at.x - f.focus.x) > 26 || Math.abs(d.at.z - f.focus.z) > 26) { scene.remove(l.mesh); l.mesh.geometry.dispose(); leaves.delete(k); continue; } const to = sim.doors.get(k)!.open ? 1 : 0; l.k += (to - l.k) * (1 - Math.exp(-f.dt * 7)); const p = toWorld(d.at, -d.w / 2, -0.05); l.mesh.position.set(p.x, d.at.y, p.z); l.mesh.rotation.y = d.at.yaw + l.k * 1.7; }

    // Camera: the same turn of the head, but from higher up
    inside += ((id ? 1 : 0) - inside) * (1 - Math.exp(-f.dt * (id ? 4.5 : 11))); if (inside < 0.004) { inside = id ? inside : 0; return; }
    eye.set(f.focus.x, f.focus.y + 1.55, f.focus.z); dir.copy(camera.position).sub(eye).normalize(); const pitch = Math.asin(clamp(dir.y, -1, 1)), yaw = Math.atan2(dir.x, dir.z), it = id ? S.of(id) : null; let size = 5; if (it && id) { const l = toLocal(home(sim.place(id)), f.focus.x, f.focus.z), r = it.rooms.find(r => l.x > r.x0 - 0.1 && l.x < r.x1 + 0.1 && l.z > r.z0 - 0.1 && l.z < r.z1 + 0.1); size = r ? Math.hypot(r.x1 - r.x0, r.z1 - r.z0) : 5; }
    const seat = me.doing.act === 'sit' || me.doing.act === 'sleep' ? 0.75 : 1.1; steady += (seat - steady) * (1 - Math.exp(-f.dt * 5)); up += (clamp(0.5 - clamp((size - 9) * 0.022, 0, 0.27) + pitch * 0.85, -0.05, 1.35) - up) * (1 - Math.exp(-f.dt * 14)); reach += (clamp(2.9 + size * 0.24, 3.6, 6.4) * (camera.aspect < 0.8 ? 1.3 : 1) - reach) * (1 - Math.exp(-f.dt * 3));
    want.set(f.focus.x + Math.sin(yaw) * Math.cos(up) * reach, f.focus.y + steady + Math.sin(up) * reach, f.focus.z + Math.cos(yaw) * Math.cos(up) * reach); aimAt.set(f.focus.x, f.focus.y + steady, f.focus.z);
    const k = inside * inside * (3 - 2 * inside); camera.position.lerp(want, k); eye.set(eye.x - Math.sin(yaw) * 0.6, eye.y + 0.12, eye.z - Math.cos(yaw) * 0.6).lerp(aimAt, k); camera.lookAt(eye); camera.updateMatrixWorld();
  }, 5);

  /** Once the lens has its place (a talk may have moved it): which walls are in its way, and whether the city is behind the glass or a sheet of board. */
  const mine = new THREE.Vector3(), away = new Set<number>(), asked = new WeakSet<object>(); let looked = 0;
  v.frame(f => {
    const id = now, l = id ? live.get(id) : undefined, it = id ? S.of(id) : null; if (!id || !l || !it || inside < 0.3) { if (board.on) { board.set(false, null, 0, 0, camera.position); camera.layers.set(0); away.clear(); } U.open.value = 0; if (id && l && !cut.length) for (let i = 0; i < l.pieces.length; i++) U.cut.array![i] = WHOLE; for (const q of live.values()) { q.group.visible = true; if (q.ceiling) q.ceiling.visible = true; } for (const q of leaves.values()) q.mesh.visible = true; return; }
    const p = sim.place(id), b = home(p), stairs = p.kind === 'stairwell', e = toLocal(b, camera.position.x, camera.position.z), m = toLocal(b, f.focus.x, f.focus.z), top = it.height + 0.2; local.set(e.x, camera.position.y - it.floorY, e.z); mine.set(m.x, f.focus.y - it.floorY, m.z);
    heights(l.pieces, local, mine, stairs, goal); const fresh = cut.length !== goal.length, city = within(it, local, goal, stairs, board.on ? 0.22 : 0.02), ease = 1 - Math.exp(-f.dt * 9); for (let i = 0; i < goal.length; i++) { const g = stairs ? goal[i] : Math.min(goal[i], top); if (fresh) cut[i] = stairs ? g : top; cut[i] += (g - cut[i]) * ease; U.cut.array![i] = i && (stairs || cut[i] < top - 0.02) ? cut[i] : WHOLE; }
    words.tick(id, Math.min(1.05, 0.42 + turnOn * 0.62 + (1 - look.night()) * 0.3)); for (const q of words.of(id)) { const n = l.pieces.findIndex((x, i) => i > 0 && x.kind === 'thing' && Math.abs((x.x0 + x.x1) / 2 - q.f.x) < 0.01 && Math.abs((x.z0 + x.z1) / 2 - q.f.z) < 0.01), w = n > 0 ? cut[n] : wallOf(l.pieces, q.f, cut); q.mesh.visible = w > q.f.y + q.f.h * 0.5; }
    board.set(!city, b, it.floorY, look.night(), camera.position); U.open.value = city ? 1 : 0; camera.layers.set(city ? 0 : MODEL);
    if (city) { away.clear(); for (const [q, x] of live) { x.group.visible = q === id || p.doors.some(k => { const d = plan.doors.get(k)!; return (d.a === q || d.b === q) && sim.doors.get(k)!.open; }); if (x.ceiling) x.ceiling.visible = true; } for (const q of leaves.values()) q.mesh.visible = true; return; }
    // Only this room, its doors and whoever is in it stand on the board.
    for (const [q, x] of live) { x.group.visible = q === id; if (x.body && q === id) x.body.layers.enable(MODEL); if (x.ceiling) x.ceiling.visible = q !== id; }
    for (const [k, q] of leaves) { const d = plan.doors.get(k)!, side = !d.a ? OUTER.s : d.b === id ? OUTER.w : OUTER.e; q.mesh.visible = p.doors.includes(k) && (stairs ? cut[side] > d.at.y - it.floorY + 1.2 && Math.abs(d.at.y - it.floorY - mine.y) < 1.4 : goal[side] !== SILL); if (d.a) q.mesh.layers.enable(MODEL); }
    if ((looked -= f.dt) < 0) { looked = 0.5; for (const o of scene.children) if (o.name === 'buildings') { const r = o.getObjectByName('railway'); if (r) { if (p.kind === 'station') r.layers.enable(MODEL); else r.layers.disable(MODEL); } } else if ((o as THREE.Light).isLight || (o as THREE.Sprite).isSprite) o.layers.enable(MODEL); }
    // People outside the room leave the picture with the street.
    const crowd = (globalThis as { crowd?: Crowd }).crowd; if (crowd?.batches) { away.clear(); for (const [who, a] of crowd.actors) if (sim.people.get(who)?.place !== id) away.add(a.row); for (const q of crowd.batches.values()) { if (asked.has(q)) continue; asked.add(q); q.mesh.layers.enable(MODEL); const wear = q.wear; q.wear = (row, what) => { if (!away.has(row)) wear.call(q, row, what); }; } }
  }, 46);
  Object.assign(globalThis, { interiorsView: { live, here, U, enter(place: PlaceId, use = '') { const p = sim.place(place), b = home(p), it = S.of(place)!, s = (use && S.spot(place, use)?.pose) || { ...toWorld(b, it.entry!.x, it.entry!.z), y: it.floorY, yaw: b.yaw + Math.PI }; Object.assign(sim.player.pose, s); sim.player.place = place; sim.player.floor = p.floor; } } });
} };
export default view;
