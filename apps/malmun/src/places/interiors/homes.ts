import type { Building, Place } from '../../core';
import { Draft, type R, type Room } from './draft';
import type { Finish, Side, Tone } from './extend';
export type { Tone };

export const PAT = { plain: 0, planks: 1, mosaic: 2, tile: 3, jangpan: 4, paper: 5, tomette: 6, chevron: 7, checker: 8, stripe: 9, subway: 10, concrete: 11, terrazzo: 12, panel: 13, brick: 14 } as const;
const P = PAT, DOOR = { w: 0.86, h: 2.05 };
/** Colours of one household or shop; picked once per place so rooms belong together. */
const KO_TONES: Tone[] = [{ wall: 0xefe9db, wall2: 0xdfe5d8, wood: 0xb98a58, accent: 0x5f8f7f, soft: 0xd99a6c }, { wall: 0xf2eee6, wall2: 0xe7dccb, wood: 0xc9a06c, accent: 0x7f93a8, soft: 0xc9b58f }, { wall: 0xe9ecdf, wall2: 0xf0e2d2, wood: 0x8d6240, accent: 0xb9574a, soft: 0x8fa58a }, { wall: 0xf4efe2, wall2: 0xd7e2e3, wood: 0xa9764a, accent: 0x3f6f7f, soft: 0xe0b65c }];
const FR_TONES: Tone[] = [{ wall: 0xf1ead9, wall2: 0xc9d2c0, wood: 0x9a6a42, accent: 0x2f5d62, soft: 0xc46a4a }, { wall: 0xeee6da, wall2: 0xb7c4cc, wood: 0x7b5236, accent: 0x8f3f3a, soft: 0xd8b26a }, { wall: 0xf4eee0, wall2: 0xe0c3a4, wood: 0xb58756, accent: 0x54724f, soft: 0x44617f }, { wall: 0xece7dc, wall2: 0xd6b9b0, wood: 0x6a4630, accent: 0xb98a3a, soft: 0x5f7f86 }];
export const toneOf = (d: Draft): Tone => (d.tone = d.rng.pick(d.ko ? KO_TONES : FR_TONES));
const warm = 0xffd6a0, white = 0xfff1dc, cool = 0xf2f4ff;

export function home(d: Draft, b: Building, p: Place, door: { side: Side; at: number }): void {
  const T = toneOf(d), B = d.box, W = B.x1 - B.x0, D = B.z1 - B.z0, attic = !d.ko && b.style === 'fr.haussmann' && p.floor === b.floors - 1 && p.floor > 2;
  if (attic) return garret(d, T, door);
  if (W < 6.4 || D < 6.6) return oneRoom(d, b, T, door);
  if (d.ko && door.side === 'w' && b.style !== 'ko.hanok') return hub(d, b, T);
  corridor(d, b, T, door);
}
const wetKo = (T: Tone): Finish => ({ floor: [P.mosaic, 0x9fb3b0], wall: [P.subway, 0xeef0ea], dado: [P.subway, T.wall2, 1.1] }), wetFr = (T: Tone): Finish => ({ floor: [P.checker, 0x4d5a5c], wall: [P.plain, 0xf3efe6], dado: [P.subway, T.wall2, 1.35] });
/** Cut the plan down to a rectangle around the door; what lies beyond belongs to the neighbours. */
function cut(d: Draft, w: number, l: number, door: { side: Side; at: number }): R {
  const B = d.box, W = Math.min(w, B.x1 - B.x0), D = Math.min(l, B.z1 - B.z0), x0 = door.side === 'w' ? B.x0 : Math.max(B.x0, Math.min(B.x1 - W, door.at - W * 0.45)), r = { x0, x1: x0 + W, z0: B.z1 - D, z1: B.z1 };
  if (r.x0 > B.x0 + 0.1) d.wall(r.x0 - 0.05, r.z0, r.x0 - 0.05, r.z1); if (r.x1 < B.x1 - 0.1) d.wall(r.x1 + 0.05, r.z0, r.x1 + 0.05, r.z1); if (r.z0 > B.z0 + 0.1) d.wall(r.x0, r.z0 - 0.05, r.x1, r.z0 - 0.05);
  return { x0: r.x0 > B.x0 + 0.1 ? r.x0 : B.x0, x1: r.x1, z0: r.z0, z1: r.z1 };
}
/** 원룸 or studio: washroom in the far corner, a kitchen strip, and the rest to live in. */
function oneRoom(d: Draft, b: Building, T: Tone, door: { side: Side; at: number }): void {
  const r = cut(d, 6.2, 8, door), ko = d.ko, hanok = b.style === 'ko.hanok' || b.style === 'ko.hillside', bw = Math.min(1.75, (r.x1 - r.x0) * 0.36), bd = Math.min(2.1, (r.z1 - r.z0) * 0.38), xb = r.x0 + bw, zb = r.z0 + bd;
  d.wall(xb + 0.05, r.z0, xb + 0.05, zb + 0.1); d.wall(r.x0, zb + 0.05, xb + 0.1, zb + 0.05, [{ at: bw * 0.62, w: 0.84, h: 2.02 }]);
  const live: Finish = ko ? { floor: [P.jangpan, hanok ? 0xd8b06a : 0xc99f68], wall: [P.paper, T.wall] } : { floor: b.style === 'fr.modern' ? [P.tile, 0xcdbfa8] : [P.tomette, 0xb0603f], wall: [P.plain, T.wall] };
  const bath = d.room('bath', 'bathroom', ['화장실', 'bathroom', 'salle d’eau'], { x0: r.x0, x1: xb, z0: r.z0, z1: zb }, ko ? wetKo(T) : wetFr(T)), kit = d.room('kitchen', 'kitchen', ['부엌', 'kitchen', 'coin cuisine'], { x0: r.x0, x1: xb + 0.1, z0: zb + 0.1, z1: r.z1 }, { ...live, floor: ko ? [P.tile, 0xd9d2c2] : live.floor }), main = d.room('main', ko ? 'bedroom' : 'living', ['방', 'room', 'pièce principale'], { x0: xb + 0.1, x1: r.x1, z0: r.z0, z1: r.z1 }, live);
  d.gaps.push({ x0: xb + 0.1, x1: xb + 0.1, z0: zb + 0.1, z1: r.z1 });
  bathroom(d, bath, false); const len = kit.z1 - kit.z0;
  if (len > 2.2) { d.run(kit, 'w', len > 3.4 ? ['fridge', 'worktop', 'sink', 'stove'] : ['fridge', 'sink', 'stove'], 0.05); } else { d.on(main, 'n', 'sink', 0); d.on(main, 'n', 'stove', 0.2); d.on(main, 'n', 'fridge', 0.4); }
  if (!d.furniture.some(f => f.kind === 'stove')) d.any(main, ['n', 'e', 'w'], 'stove', 0.1); if (!d.furniture.some(f => f.kind === 'sink')) d.any(main, ['n', 'e', 'w'], 'sink', 0.1);
  if (ko) { d.any(kit, ['s', 'w', 'e'], 'shoe_shelf', door.side === 'w' ? 0.9 : 0); if (hanok) { d.any(main, ['n', 'e'], 'janglong', 0.9) ?? d.any(main, ['n', 'e'], 'wardrobe', 0.9); floorBed(d, main); d.set(main, (main.x0 + main.x1) / 2, (main.z0 + main.z1) / 2 + 0.6, 0, 'soban', 'cushion', 2); } else { bedIn(d, main, 'bed'); d.any(main, ['n', 'e', 'w'], 'wardrobe', 0.1); desk(d, main); d.set(main, (main.x0 + main.x1) / 2, (main.z0 + main.z1) / 2 + 0.3, 0, 'low_table', 'cushion', 2); } d.any(main, ['e', 's', 'n'], 'drying_rack', 0.9); d.any(main, ['s', 'e'], 'plant', 1); }
  else { bedIn(d, main, main.x1 - main.x0 > 3.2 ? 'bed_double' : 'bed'); d.any(main, ['n', 'e', 'w'], 'wardrobe', 0); d.any(main, ['e', 'n', 'w'], 'bookshelf', 0.7); d.set(main, main.x0 + 1, main.z1 - 1.5, 0, 'bistro', 'chair', 2); d.any(main, ['e', 'w', 's'], 'armchair', 0.8); d.any(main, ['s', 'e'], 'plant', 1); d.any(main, ['w', 'n', 'e'], 'picture', 0.5, { look: d.rng.int(0, 5) }); d.any(kit, ['s', 'w'], 'coat_rack', 1); }
  d.light(main, ko ? 'panel' : 'globe', ko ? white : warm); d.light(bath, ko ? 'panel' : 'globe', white, 0.7); d.light(kit, ko ? 'panel' : 'globe', ko ? white : warm, 0.8);
}
/** Chambre de bonne: under the roof, sixth floor, everything within reach of the bed. */
function garret(d: Draft, T: Tone, door: { side: Side; at: number }): void {
  const r = cut(d, 4.1, 4.6, door), f: Finish = { floor: [P.tomette, 0xa5583a], wall: [P.stripe, 0xeadfc6] }, zb = r.z0 + 1.45; d.wall(r.x0, zb + 0.05, r.x0 + 1.5, zb + 0.05, [{ at: 0.95, w: 0.84, h: 2.02 }]); d.wall(r.x0 + 1.55, r.z0, r.x0 + 1.55, zb + 0.1);
  const wc = d.room('wc', 'bathroom', ['화장실', 'washroom', 'cabinet de toilette'], { x0: r.x0, x1: r.x0 + 1.5, z0: r.z0, z1: zb }, wetFr(T)), hall = d.room('nook', 'entry', ['입구', 'entrance', 'entrée'], { x0: r.x0, x1: r.x0 + 1.6, z0: zb + 0.1, z1: r.z1 }, f), m = d.room('main', 'bedroom', ['방', 'maid’s room', 'chambre de bonne'], { x0: r.x0 + 1.6, x1: r.x1, z0: r.z0, z1: r.z1 }, f); d.gaps.push({ x0: r.x0 + 1.6, x1: r.x0 + 1.6, z0: zb + 0.1, z1: r.z1 });
  d.on(wc, 'n', 'toilet', 0.1); d.any(wc, ['e', 'n'], 'shower', 0); d.on(m, 'e', 'bed', 0) ?? d.on(m, 'n', 'bed', 1); d.on(hall, 'n', 'sink', 0) ?? d.on(m, 'n', 'sink', 0); d.any(m, ['n', 'w', 's'], 'stove', 0); d.any(m, ['s', 'e'], 'desk', 0.4); const q = d.furniture.find(f => f.kind === 'desk'); if (q?.spot) d.put(m, 'chair', q.spot.x, q.spot.z, q.yaw + Math.PI); d.any(m, ['w', 'n', 'e'], 'bookshelf', 1); d.any(hall, ['s', 'w'], 'coat_rack', 1); d.any(m, ['n', 'w', 'e'], 'picture', 0.5, { look: 2 });
  d.light(m, 'shade', warm, 0.9); d.light(hall, 'globe', warm, 0.5); d.light(wc, 'globe', white, 0.6);
}
/** Korean flat: you step out of your shoes into the living room and every other room opens off it. */
function hub(d: Draft, b: Building, T: Tone): void {
  const B = d.box, W = Math.min(10.4, B.x1 - B.x0), apt = b.style === 'ko.apartment', r: R = { ...B, x1: B.x0 + W }; if (W < B.x1 - B.x0 - 0.1) d.wall(r.x1 + 0.05, r.z0, r.x1 + 0.05, r.z1);
  const D = r.z1 - r.z0, back = Math.min(3.5, D * 0.42), zm = r.z0 + back, ew = 1.45, xe = r.x0 + ew, floor: Finish = { floor: [P.planks, 0xc79f6e], wall: [P.paper, T.wall] }, bed: Finish = { floor: [P.jangpan, 0xcfa568], wall: [P.paper, T.wall2] }, ver = apt && D > 9 ? 1.25 : 0, zf = r.z1 - (ver ? ver + 0.1 : 0), side = W > 8.6 ? 3.1 : 0, xr = r.x1 - (side ? side + 0.1 : 0);
  // The back strip: washroom, kitchen open to the living room, bedrooms
  const kitchen = 2.7, bw = 1.8, rest = W - bw - kitchen - 0.2, x1 = r.x0 + bw, x2 = x1 + 0.1 + kitchen, beds = rest > 5 ? 2 : rest > 2.2 ? 1 : 0, xk = beds ? x2 : r.x1;
  const ops = [{ at: bw * 0.55, w: 0.84, h: 2.02 }, { at: bw + 0.1 + (xk - x1 - 0.1) / 2, w: xk - x1 - 0.3, h: 2.3 }]; if (beds) { const bwid = (r.x1 - x2 - 0.1 * beds) / beds; for (let i = 0; i < beds; i++) ops.push({ at: x2 - r.x0 + 0.1 + i * (bwid + 0.1) + (i ? bwid - 0.7 : 0.62), ...DOOR }); }
  d.wall(r.x0, zm + 0.05, r.x1, zm + 0.05, ops); d.wall(x1 + 0.05, r.z0, x1 + 0.05, zm); if (beds) d.wall(x2 + 0.05, r.z0, x2 + 0.05, zm); if (beds === 2) d.wall((x2 + r.x1) / 2 + 0.05, r.z0, (x2 + r.x1) / 2 + 0.05, zm);
  const ze = r.z1 - (ver ? 2.75 : 2.15); d.wall(r.x0, ze + 0.05, xe, ze + 0.05); if (ver) d.wall(xe + 0.05, zf + 0.05, r.x1, zf + 0.05, [{ at: (xr - xe) / 2, w: Math.max(1.6, (xr - xe) * 0.72), h: 2.25 }]);
  if (side) d.wall(xr + 0.05, zm + 0.1, xr + 0.05, zf, [{ at: 0.75, ...DOOR }]);
  if (ver) d.wall(xe + 0.05, zf + 0.1, xe + 0.05, r.z1);
  const entry = d.room('entry', 'entry', ['현관', 'entrance', 'entrée'], { x0: r.x0, x1: xe, z0: ze + 0.1, z1: r.z1 }, { floor: [P.tile, 0x9d978b], wall: [P.paper, T.wall] }), nook = d.room('nook', 'hall', ['복도', 'hallway', 'couloir'], { x0: r.x0, x1: xe, z0: zm + 0.1, z1: ze }, floor), living = d.room('living', 'living', ['거실', 'living room', 'séjour'], { x0: xe, x1: xr, z0: zm + 0.1, z1: ver ? zf : r.z1 }, floor); d.gaps.push({ x0: xe, x1: xe, z0: zm + 0.1, z1: ver ? zf : r.z1 });
  const bath = d.room('bath', 'bathroom', ['화장실', 'bathroom', 'salle de bains'], { x0: r.x0, x1, z0: r.z0, z1: zm }, wetKo(T)), kit = d.room('kitchen', 'kitchen', ['부엌', 'kitchen', 'cuisine'], { x0: x1 + 0.1, x1: xk, z0: r.z0, z1: zm }, { floor: [P.planks, 0xc79f6e], wall: [P.paper, T.wall], dado: [P.subway, 0xe4ece6, 1.5] });
  bathroom(d, bath, true); d.run(kit, 'n', ['sink', 'worktop', 'stove'], 0); d.any(kit, ['w', 'e'], 'fridge', 0); d.set(kit, (kit.x0 + kit.x1) / 2, kit.z1 - 0.75, 0, 'table', 'chair', 4) || d.set(living, living.x0 + 1.6, living.z0 + 1.1, 0, 'table', 'chair', 4);
  d.on(entry, 's', 'shoe_shelf', 0.6); d.any(nook, ['w', 'n'], 'bookshelf', 0.5); d.any(entry, ['e', 'n'], 'mirror', 0.5); lounge(d, living, T, true);
  const sleep: Room[] = []; for (let i = 0; i < beds; i++) { const bwid = (r.x1 - x2 - 0.1 * beds) / beds, x = x2 + 0.1 + i * (bwid + 0.1); sleep.push(d.room(`bed${i + 1}`, 'bedroom', ['작은방', 'small bedroom', 'petite chambre'], { x0: x, x1: x + bwid, z0: r.z0, z1: zm }, bed)); } if (side) sleep.unshift(d.room('master', 'bedroom', ['안방', 'main bedroom', 'grande chambre'], { x0: xr + 0.1, x1: r.x1, z0: zm + 0.1, z1: zf }, bed));
  sleep.forEach((s, i) => bedroom(d, s, i, i === 0)); if (!sleep.length) floorBed(d, living);
  if (ver) { const v = d.room('veranda', 'veranda', ['베란다', 'enclosed balcony', 'loggia'], { x0: xe + 0.1, x1: r.x1, z0: zf + 0.1, z1: r.z1 }, { floor: [P.mosaic, 0xa9a79c], wall: [P.plain, 0xe9e8e0] }); d.on(v, 'e', 'washer', 0); d.on(v, 'e', 'onggi', 1); d.on(v, 'n', 'drying_rack', 0.05); d.on(v, 'w', 'plant', 0.9); }
  for (const q of d.rooms) d.light(q, 'panel', white, q.kind === 'living' ? 1.1 : 0.85, 4.6);
}
/** Rooms on both sides of a passage: French flats and houses, and Korean houses with a wooden hall in the middle. */
function corridor(d: Draft, b: Building, T: Tone, door: { side: Side; at: number }): void {
  const ko = d.ko, B = d.box, W = Math.min(door.side === 'w' ? 11.6 : 13, B.x1 - B.x0), xs = door.side === 'w' ? B.x0 : Math.max(B.x0, Math.min(B.x1 - W, door.at - W / 2)), D0 = B.z1 - B.z0, D = Math.min(D0, 11.5), r: R = { x0: xs, x1: xs + W, z0: B.z1 - D, z1: B.z1 };
  if (r.x0 > B.x0 + 0.05) d.wall(r.x0 - 0.05, r.z0, r.x0 - 0.05, r.z1); if (r.x1 < B.x1 - 0.05) d.wall(r.x1 + 0.05, r.z0, r.x1 + 0.05, r.z1); if (r.z0 > B.z0 + 0.05) d.wall(r.x0, r.z0 - 0.05, r.x1, r.z0 - 0.05);
  const hall = 1.15, front = (D - hall - 0.2) * 0.56, zc1 = r.z1 - front - 0.1, zc0 = zc1 - hall, fine = b.style === 'fr.haussmann', old = fine || b.style === 'fr.stone' || b.style === 'fr.timber';
  const parq: Finish = ko ? { floor: [P.planks, 0x9b6c42], wall: [P.paper, 0xf1ead8] } : { floor: fine ? [P.chevron, 0xa9794c] : old ? [P.planks, 0x9c6e47] : b.style === 'fr.modern' ? [P.terrazzo, 0xcfc5b2] : [P.tomette, 0xad5f40], wall: [P.plain, T.wall], ...(fine ? { dado: [P.panel, 0xf4efe4, 0.95] as [number, number, number] } : {}) }, sleepF: Finish = ko ? { floor: [P.jangpan, 0xd6ad66], wall: [P.paper, T.wall] } : { ...parq, floor: b.style === 'fr.modern' ? [P.planks, 0xb58c60] : parq.floor, wall: [b.seed % 2 ? P.stripe : P.plain, T.wall2] };
  // Entrance
  let e0: number, e1: number; if (door.side === 'w') { e0 = r.x0; e1 = r.x0 + 1.55; } else { e0 = Math.max(r.x0, door.at - 0.85); e1 = Math.min(r.x1, door.at + 0.85); if (e0 - r.x0 < 2.3) e0 = r.x0; if (r.x1 - e1 < 2.3) e1 = r.x1; if (e1 - e0 > 3.2) { if (door.at - e0 > e1 - door.at) e0 = Math.max(e0, door.at - 1.6); else e1 = Math.min(e1, door.at + 1.6); } }
  const fronts: R[] = []; if (e0 - r.x0 > 0.3) fronts.push({ x0: r.x0, x1: e0 - 0.1, z0: zc1 + 0.1, z1: r.z1 }); if (r.x1 - e1 > 0.3) fronts.push({ x0: e1 + 0.1, x1: r.x1, z0: zc1 + 0.1, z1: r.z1 });
  fronts.sort((a, c) => c.x1 - c.x0 - (a.x1 - a.x0)); if (fronts.length === 1 && fronts[0].x1 - fronts[0].x0 > 7.4) { const f = fronts[0], c = f.x0 + (f.x1 - f.x0) * 0.6; fronts.push({ ...f, x0: c + 0.1 }); f.x1 = c; d.wall(c + 0.05, f.z0, c + 0.05, f.z1); }
  const foyer = d.room('entry', 'entry', ['현관', 'entrance', 'entrée'], { x0: e0, x1: e1, z0: zc1 + 0.1, z1: r.z1 }, ko ? { floor: [P.tile, 0x8f8b80], wall: [P.paper, 0xf1ead8] } : { ...parq, floor: [P.checker, 0x5a4a40] }), pass = d.room('hall', 'hall', [ko ? '마루' : '복도', 'hall', 'couloir'], { x0: r.x0, x1: r.x1, z0: zc0, z1: zc1 }, parq);
  const cutF: { at: number; w: number; h: number }[] = [{ at: (e0 + e1) / 2 - r.x0, w: Math.min(1.3, e1 - e0 - 0.3), h: 2.3 }]; for (const f of fronts) cutF.push({ at: Math.min(f.x1 - 0.8, Math.max(f.x0 + 0.8, (f.x0 + f.x1) / 2)) - r.x0, w: f === fronts[0] ? 1.35 : DOOR.w, h: 2.15 }); d.wall(r.x0, zc1 + 0.05, r.x1, zc1 + 0.05, cutF);
  if (e0 - r.x0 > 0.3) d.wall(e0 - 0.05, zc1 + 0.1, e0 - 0.05, r.z1); if (r.x1 - e1 > 0.3) d.wall(e1 + 0.05, zc1 + 0.1, e1 + 0.05, r.z1);
  // Back rooms
  type Slot = [string, string, [string, string, string], number]; const wc = !ko, need = 1.9 + (wc ? 1.05 : 0) + 0.1, small = W - need < 5.2, slots: Slot[] = [['bath', 'bathroom', ['화장실', 'bathroom', 'salle de bains'], 1.85]]; if (wc) slots.push(['wc', 'wc', ['화장실', 'toilet', 'les WC'], 0.95]); slots.push(['kitchen', 'kitchen', ['부엌', 'kitchen', 'cuisine'], small ? W - need - 0.1 : 2.75]);
  if (!small) { const rest = W - need - 2.95, n = rest > 5 ? 2 : 1; for (let i = 0; i < n; i++) slots.push([`bed${i + 1}`, 'bedroom', [ko ? '방' : '작은방', 'bedroom', 'chambre'], (rest - 0.1 * (n - 1)) / n]); }
  let x = r.x0; const rooms: Room[] = [], cutB: typeof cutF = []; for (const [id, kind, name, w] of slots) { const e = id === slots.at(-1)![0] ? r.x1 : x + w; rooms.push(d.room(id, kind, name, { x0: x, x1: e, z0: r.z0, z1: zc0 - 0.1 }, kind === 'bathroom' || kind === 'wc' ? (ko ? wetKo(T) : wetFr(T)) : kind === 'kitchen' ? (ko ? { floor: [P.tile, 0xcfc3a8], wall: [P.paper, 0xf1ead8], dado: [P.subway, 0xdfe8dc, 1.4] } : { floor: [P.checker, 0x7a6a58], wall: [P.plain, T.wall], dado: [P.subway, T.wall2, 1.45] }) : sleepF)); cutB.push({ at: (x + e) / 2 - r.x0, w: kind === 'wc' ? 0.82 : DOOR.w, h: 2.05 }); if (e < r.x1) d.wall(e + 0.05, r.z0, e + 0.05, zc0 - 0.1); x = e + 0.1; }
  d.wall(r.x0, zc0 - 0.05, r.x1, zc0 - 0.05, cutB);
  const living = d.room('living', 'living', ['거실', 'living room', 'séjour'], fronts[0] ?? pass, ko ? { ...sleepF } : parq), second = fronts[1] ? d.room('master', 'bedroom', ['안방', 'main bedroom', 'grande chambre'], fronts[1], sleepF) : null;
  for (const q of rooms) { if (q.kind === 'bathroom') bathroom(d, q, true); else if (q.kind === 'wc') d.on(q, 'n', 'toilet', 0.5); else if (q.kind === 'kitchen') { d.run(q, 'n', ['sink', 'worktop', 'stove'], 0); d.any(q, ['w', 'e'], 'fridge', 0); d.set(q, (q.x0 + q.x1) / 2, q.z1 - 1.25, 0, ko ? 'soban' : 'bistro', ko ? 'cushion' : 'chair', 2); } }
  if (second) bedroom(d, second, 0, true); rooms.filter(q => q.kind === 'bedroom').forEach((q, i) => bedroom(d, q, i + 1, !second && i === 0)); lounge(d, living, T, ko); if (!second && !rooms.some(q => q.kind === 'bedroom')) { if (ko) floorBed(d, living); else bedIn(d, living, 'bed_double'); }
  if (ko) { d.any(foyer, ['w', 'e'], 'shoe_shelf', 0.9); d.any(pass, ['w', 'e'], 'onggi', 0.5); } else { d.any(foyer, ['e', 'w'], 'coat_rack', 0.95); d.any(foyer, ['w', 'e'], 'mirror', 0.4); d.any(pass, ['n', 's'], 'picture', 0.95, { look: 3 }); }
  for (const q of d.rooms) d.light(q, ko ? 'panel' : fine && q.kind === 'living' ? 'chandelier' : q.kind === 'bedroom' ? 'shade' : 'globe', ko ? white : warm, q.kind === 'living' ? 1.1 : 0.8, 4.8);
}
function lounge(d: Draft, r: Room, T: Tone, ko: boolean): void {
  const wide = r.x1 - r.x0 > r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  if (ko) { const s = d.any(r, ['e', 'n', 'w'], 'sofa', 0.55); const o: Side = s && Math.abs(s.yaw) < 0.1 ? 's' : s && s.yaw > 0 ? 'e' : 'w'; d.any(r, [o, 'n', 's', 'w', 'e'], 'tv', 0.55); if (s) { d.put(r, 'rug', s.x + Math.sin(s.yaw) * 1.25, s.z + Math.cos(s.yaw) * 1.25, s.yaw, { look: 1 }); d.put(r, 'low_table', s.x + Math.sin(s.yaw) * 1.2, s.z + Math.cos(s.yaw) * 1.2, s.yaw); } d.any(r, ['s', 'e'], 'plant', 1); d.any(r, ['n', 'e', 'w'], 'dresser', 0.95); d.any(r, ['n', 'w', 'e'], 'clock', 0.6); d.any(r, ['e', 'w', 'n'], 'picture', 0.5, { look: 1 }); return; }
  const f = d.any(r, wide ? ['e', 'w', 'n'] : ['n', 'e', 'w'], 'fireplace', 0.5), a = f ? f.yaw : 0, fx = f ? f.x : cx, fz = f ? f.z : r.z0 + 0.4;
  d.put(r, 'rug', fx + Math.sin(a) * 1.6, fz + Math.cos(a) * 1.6, a, { look: 2 }); d.put(r, 'sofa', fx + Math.sin(a) * 2.7, fz + Math.cos(a) * 2.7, a + Math.PI) ?? d.any(r, ['n', 'w', 'e', 's'], 'sofa', 0.5); d.put(r, 'low_table', fx + Math.sin(a) * 1.65, fz + Math.cos(a) * 1.65, a);
  d.put(r, 'armchair', fx + Math.sin(a) * 1.3 + Math.cos(a) * 1.35, fz + Math.cos(a) * 1.3 - Math.sin(a) * 1.35, a - Math.PI / 2); if (f) d.put(r, 'mirror', f.x - Math.sin(a) * 0.15, f.z - Math.cos(a) * 0.15, a, { w: 1.1, h: 1.1, y: 1.3 });
  for (const [x, z] of [[r.x0 + 1.3, r.z1 - 1.4], [r.x1 - 1.3, r.z1 - 1.4], [r.x0 + 1.3, r.z0 + 1.3], [cx, cz], [r.x1 - 1.3, r.z0 + 1.3]]) if (d.set(r, x, z, 0, 'table', 'chair', 4)) break;
  d.any(r, ['w', 'e', 'n'], 'bookshelf', 0.1); d.any(r, ['w', 'e', 'n'], 'bookshelf', 0.2); d.any(r, ['s', 'e'], 'plant', 1); d.any(r, ['s', 'n', 'e'], 'floor_lamp', 0); d.any(r, ['w', 'n', 'e'], 'picture', 0.6, { look: 4 }); if (d.rng.chance(0.5)) d.any(r, ['w', 'e'], 'tv', 0.8); void T;
}
/** Places to sleep in this home: a double bed holds two, a mattress on the floor one. */
export const sleepers = (l: { uses: string[]; seats?: unknown[]; kind: string }[]): number => l.filter(f => f.uses.includes('sleep')).reduce((n, f) => n + (f.kind === 'sofa_bed' ? 2 : f.seats?.length ?? 1), 0);
/** Nobody lives here without a bed: single beds widen, bedding is unrolled, a sofa folds out, until everyone the home is let to can lie down. */
export function bedsFor(d: Draft, p: Place): void {
  const want = Math.max(p.capacity, 2), have = () => sleepers(d.furniture), rooms = [...d.rooms].filter(r => ['bedroom', 'living', 'hall', 'main'].includes(r.kind) || r.id === 'main').sort((a, b) => Number(b.kind === 'bedroom') - Number(a.kind === 'bedroom')), inside = (r: Room, f: { x: number; z: number }) => f.x > r.x0 && f.x < r.x1 && f.z > r.z0 && f.z < r.z1;
  const lay = (r: Room): boolean => { for (const yaw of [0, Math.PI / 2]) for (let z = r.z0 + (yaw ? 0.62 : 1.1); z < r.z1 - (yaw ? 0.5 : 1); z += 0.35) for (let x = r.x1 - (yaw ? 1.1 : 0.62); x > r.x0 + (yaw ? 1 : 0.5); x -= 0.35) if (d.put(r, 'bedding', x, z, yaw)) return true; return false; };
  // Beds that can grow do so where they stand.
  for (const f of d.furniture.filter(f => f.kind === 'bed')) { if (have() >= want) break; const r = d.rooms.find(q => inside(q, f)); if (!r) continue; d.drop(f); const [s, c] = [Math.sin(f.yaw), Math.cos(f.yaw)]; let ok = false; for (const o of [0, 0.25, -0.25]) if (d.put(r, 'bed_double', f.x + c * o, f.z - s * o, f.yaw)) { ok = true; break; } if (!ok) d.put(r, 'bed', f.x, f.z, f.yaw, { force: true }); }
  if (!d.ko) for (const f of d.furniture.filter(f => f.kind === 'sofa')) { if (have() >= want) break; const r = d.rooms.find(q => inside(q, f)); if (!r) continue; d.drop(f); if (!d.put(r, 'sofa_bed', f.x, f.z, f.yaw)) d.put(r, 'sofa', f.x, f.z, f.yaw, { force: true }); }
  if (!d.ko) for (const r of rooms) { if (have() >= want) break; if (r.kind === 'bedroom') bedIn(d, r, 'bed'); else if (!d.furniture.some(f => f.kind === 'sofa_bed')) d.any(r, ['n', 'e', 'w', 's'], 'sofa_bed', 0.5); }
  // Then lesser things make way.
  const spare = ['plant', 'drying_rack', 'toy_box', 'low_table', 'armchair', 'bookshelf', 'floor_lamp', 'desk', 'cushion', 'soban', 'chair'], left = (use: string, l: { id: string }[]) => d.furniture.some(f => f.uses.includes(use) && !f.uses.includes('sleep') && !l.some(q => q.id === f.id));
  for (let k = 0; k < 14 && have() < want; k++) if (!rooms.some(lay)) { const extra = spare.map(q => d.furniture.filter(f => f.kind === q)).find(l => l.length && l[0].uses.concat('floor').every(u => !['sit', 'table', 'store'].includes(u) || left(u, l))); if (!extra) break; for (const f of extra) d.drop(f); }
}
function floorBed(d: Draft, r: Room): void { for (const [x, z, y] of [[r.x1 - 0.65, r.z0 + 1.2, 0], [r.x0 + 0.65, r.z0 + 1.2, 0], [r.x1 - 1.2, r.z1 - 0.7, Math.PI / 2], [r.x1 - 0.65, r.z1 - 1.2, 0]]) if (d.put(r, 'bedding', x, z, y)) return; }
function bedIn(d: Draft, r: Room, kind: string): boolean { for (const s of ['n', 'e', 'w'] as Side[]) for (const t of [1, 0, 0.5]) if (d.on(r, s, kind, t)) return true; return kind === 'bed_double' ? bedIn(d, r, 'bed') : false; }
function desk(d: Draft, r: Room): void { const q = d.any(r, ['s', 'w', 'e', 'n'], 'desk', 0.1); if (q?.spot) d.put(r, 'chair', q.x + Math.sin(q.yaw) * 0.42, q.z + Math.cos(q.yaw) * 0.42, q.yaw + Math.PI); }
function bedroom(d: Draft, r: Room, i: number, main: boolean): void {
  const ko = d.ko, w = r.x1 - r.x0; if (main && ko && d.rng.chance(0.45)) { d.any(r, ['n', 'e', 'w'], 'janglong', 0) ?? d.any(r, ['n', 'e', 'w'], 'wardrobe', 0); floorBed(d, r); if (w > 2.9) floorBed(d, r); d.any(r, ['w', 'e', 's'], 'dresser', 0.8); d.any(r, ['w', 'e'], 'mirror', 0.5); return; }
  bedIn(d, r, main && w > 2.5 ? 'bed_double' : 'bed'); if (!d.furniture.some(f => f.uses.includes('sleep') && f.x > r.x0 && f.x < r.x1 && f.z > r.z0 && f.z < r.z1)) floorBed(d, r); d.any(r, ['n', 'w', 'e', 's'], 'nightstand', 0.5); d.any(r, ['w', 'e', 'n'], 'wardrobe', 0.95); if (!main) { desk(d, r); if (i > 0) d.any(r, ['s', 'e', 'w'], 'toy_box', 0.9); } d.any(r, ['w', 'e', 'n'], 'bookshelf', 0.4); d.any(r, ['e', 'w', 'n'], 'picture', 0.5, { look: i + 2 }); if (!ko) d.put(r, 'rug', (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2 + 0.3, 0, { w: 1.5, d: 1, look: i });
}
function bathroom(d: Draft, r: Room, washer: boolean): void {
  const n = d.furniture.length; if (d.ko) { d.on(r, 'n', 'toilet', 0.05); d.any(r, ['w', 'e', 'n'], 'basin', 0.5); d.any(r, ['n', 'e'], 'shower', 1); if (washer) d.any(r, ['w', 'e'], 'washer', 0.95); }
  else { const own = !d.rooms.some(q => q.kind === 'wc'); if (own) d.on(r, 'n', 'toilet', 0.02); if (washer) d.on(r, 'n', 'tub', 0) ?? d.any(r, ['w', 'e'], 'tub', 0); else d.any(r, ['n', 'e'], 'shower', 1); d.any(r, ['w', 'e'], 'basin', 0.7); if (washer) d.any(r, ['e', 'w'], 'washer', 0.6); }
  const last = d.furniture.slice(n).find(f => f.kind === 'basin'); if (last) d.put(r, 'mirror', last.x - Math.sin(last.yaw) * (last.d / 2 - 0.01), last.z - Math.cos(last.yaw) * (last.d / 2 - 0.01), last.yaw, { w: 0.5, h: 0.65, y: 1.2 });
}
export const LIGHT = { warm, white, cool };
