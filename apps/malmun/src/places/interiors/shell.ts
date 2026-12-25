import * as THREE from 'three/webgpu';
import { Rng, toLocal, type Building, type CityPlan, type Interior, type Place } from '../../core';
import { OUTER, piecesOf, SILL, stairPieces, type Piece } from './cut';
import { frontOf } from '../../world/streets/fronts';
import { over, Draft } from './draft';
import type { Side } from './extend';
import { PAT } from './homes';
import { Kit, shade, SURF, type Light } from './kit';
import { flightsOf } from './make';
import { drawFurniture } from './models';

type Room = Interior['rooms'][number]; interface Hole { u0: number; u1: number; y0: number; y1: number; kind: 'window' | 'door' | 'gap' }
const lin = (h: number) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
/** Light of one place, worked out once per corner: daylight from its windows, lamplight, and shade where things meet. */
export function baker(it: Interior): { room(id: string, floor?: boolean): void; light: Light } {
  const segs: number[][] = []; for (const w of it.walls) { const l = Math.hypot(w.x1 - w.x0, w.z1 - w.z0), ux = (w.x1 - w.x0) / l, uz = (w.z1 - w.z0) / l; let s = 0; for (const o of [...w.openings, { at: l + 9, w: 2, h: 0 }]) { const e = Math.min(l, o.at - o.w / 2); if (e > s) segs.push([w.x0 + ux * s, w.z0 + uz * s, w.x0 + ux * e, w.z0 + uz * e]); s = o.at + o.w / 2; } }
  const cut = (x: number, z: number, X: number, Z: number) => { for (const [a, b, c, d] of segs) { const rx = X - x, rz = Z - z, sx = c - a, sz = d - b, k = rx * sz - rz * sx; if (Math.abs(k) < 1e-9) continue; const t = ((a - x) * sz - (b - z) * sx) / k, u = ((a - x) * rz - (b - z) * rx) / k; if (t > 0.001 && t < 0.999 && u >= 0 && u <= 1) return true; } return false; };
  const box = it.box!, wins = (it.windows ?? []).map(w => { const n: [number, number] = w.side === 'n' ? [0, 1] : w.side === 's' ? [0, -1] : w.side === 'w' ? [1, 0] : [-1, 0], al = w.side === 'n' || w.side === 's'; return { x: al ? w.at : w.side === 'w' ? box.x0 : box.x1, z: al ? (w.side === 'n' ? box.z0 : box.z1) : w.at, y: (w.y0 + w.y1) / 2, n, a: w.w * (w.y1 - w.y0), room: w.room }; }), lamps = (it.lamps ?? []).map(l => ({ ...l, c: lin(l.color) }));
  const solid = it.furniture.filter(f => f.solid && f.y < 0.1).map(f => ({ ...Draft.rect(f), h: f.h })), amb = new Map<string, number>(); for (const r of it.rooms) amb.set(r.id, Math.min(0.42, 0.13 + (0.8 * wins.filter(w => w.room === r.id).reduce((s, w) => s + w.a, 0)) / Math.max(4, (r.x1 - r.x0) * (r.z1 - r.z0))));
  let cur = '', R: Room | undefined, onFloor = false;
  return {
    room(id, floor = false) { cur = id; R = it.rooms.find(r => r.id === id); onFloor = floor; },
    light(x, y, z, nx, ny, nz, out) {
      let day = amb.get(cur) ?? 0.08, r = 0, g = 0, b = 0; day *= 0.8 + 0.2 * ny;
      for (const w of wins) { const dx = w.x - x, dy = w.y - y, dz = w.z - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) || 0.01, face = -(dx * w.n[0] + dz * w.n[1]) / d; if (face <= 0.02 || d2 > 170) continue; let f = (w.a * face * (Math.max(0, (nx * dx + ny * dy + nz * dz) / d) * 0.85 + 0.13)) / (d2 + 0.8) * 1.15; if (f < 0.004) continue; if (w.room !== cur && cut(x, z, w.x, w.z)) continue;
        if (onFloor) for (const s of solid) { if (s.h < 0.3) continue; const tx0 = (s.x0 - x) / (dx || 1e-6), tx1 = (s.x1 - x) / (dx || 1e-6), tz0 = (s.z0 - z) / (dz || 1e-6), tz1 = (s.z1 - z) / (dz || 1e-6), t0 = Math.max(Math.min(tx0, tx1), Math.min(tz0, tz1), 0), t1 = Math.min(Math.max(tx0, tx1), Math.max(tz0, tz1), 1); if (t0 < t1 && y + dy * t0 < s.h) { f *= 0.28; break; } } day += f; }
      for (const l of lamps) { const dx = l.x - x, dy = Math.min(l.y, it.height * 12) - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 90) continue; const same = l.room === cur, d = Math.sqrt(d2) || 0.01, f = (l.power * (Math.max(0, (nx * dx + ny * dy + nz * dz) / d) * 0.72 + (same ? 0.3 : 0.1))) / (0.75 + d2 * 0.2); if (f < 0.006 || (!same && cut(x, z, l.x, l.z))) continue; r += f * l.c[0]; g += f * l.c[1]; b += f * l.c[2]; }
      let ao = 1; if (R && (onFloor || Math.abs(ny) < 0.5)) { const e = Math.min(onFloor ? 9 : y, 9, it.height - y + (onFloor ? 9 : 0)); const s = onFloor ? Math.min(x - R.x0, R.x1 - x, z - R.z0, R.z1 - z) : e; ao -= 0.26 * Math.exp(-Math.max(0, s) / 0.24); }
      if (onFloor) for (const s of solid) { const dx = Math.max(s.x0 - x, 0, x - s.x1), dz = Math.max(s.z0 - z, 0, z - s.z1), d = Math.sqrt(dx * dx + dz * dz); if (d < 0.7) ao *= 1 - 0.42 * Math.exp(-d / 0.17); }
      out[0] = day * ao; out[1] = r * ao; out[2] = g * ao; out[3] = b * ao;
    },
  };
}

const cuts = (lo: number, hi: number, step: number, at: number[]) => { const n = Math.max(1, Math.ceil((hi - lo) / step)), l = [lo, hi, ...at.filter(v => v > lo && v < hi)]; for (let i = 1; i < n; i++) l.push(lo + ((hi - lo) * i) / n); l.sort((a, b) => a - b); return l.filter((v, i) => i === 0 || v - l[i - 1] > 0.004); };
/** One wall of a room with its openings left out. */
function panel(k: Kit, side: Side, r: { x0: number; z0: number; x1: number; z1: number }, H: number, holes: Hole[], wall: [number, number], dado: [number, number, number] | undefined, step: number, base: number, crown: number | null): void {
  const al = side === 'n' || side === 's', lo = al ? r.x0 : r.z0, hi = al ? r.x1 : r.z1, P = (u: number, y: number) => side === 'n' ? [u, y, r.z0] : side === 's' ? [u, y, r.z1] : side === 'w' ? [r.x0, y, u] : [r.x1, y, u], n = side === 'n' ? [0, 0, 1] : side === 's' ? [0, 0, -1] : side === 'w' ? [1, 0, 0] : [-1, 0, 0], flip = side === 's' || side === 'w';
  const us = cuts(lo, hi, step, holes.flatMap(h => [h.u0, h.u1])), ys = cuts(0, H, step * 1.2, [0.1, ...(dado ? [dado[2]] : []), ...(crown ? [H - 0.12] : []), ...holes.flatMap(h => [h.y0, h.y1])]);
  for (let i = 1; i < us.length; i++) for (let j = 1; j < ys.length; j++) { const a = us[i - 1], b = us[i], c = ys[j - 1], d = ys[j], mu = (a + b) / 2, my = (c + d) / 2; if (holes.some(h => mu > h.u0 && mu < h.u1 && my > h.y0 && my < h.y1)) continue; const low = dado && my < dado[2], skirt = my < 0.1, top = crown !== null && my > H - 0.12, [pt, col] = skirt ? [0, base] : top ? [0, crown!] : low ? [dado![0], dado![1]] : wall, q = flip ? [P(b, c), P(a, c), P(a, d), P(b, d)] : [P(a, c), P(b, c), P(b, d), P(a, d)]; k.face(q, col, { pat: pt }, [n, n, n, n], flip ? [[b, c], [a, c], [a, d], [b, d]] : [[a, c], [b, c], [b, d], [a, d]]); }
}

/** Every surface of a place. Yields between rooms so a frame never waits long. */
export function* drawPlace(plan: CityPlan, p: Place, it: Interior): Generator<void, { body: Kit; ceiling: Kit; pieces: Piece[] }> {
  const b = plan.buildings.get(p.building!)!, bake = baker(it), k = new Kit(bake.light), c = new Kit(bake.light), ko = plan.lang === 'ko', T = it.tone ?? { wall: 0xeee8da, wall2: 0xdfe5d8, wood: 0xa9764a, accent: 0x5f8f7f, soft: 0xc9b58f }, H = it.height;
  if (p.kind === 'stairwell') { bake.room('stairs'); stairwell(k, plan, b, p, it, ko); return { body: k, ceiling: c, pieces: stairPieces(flightsOf(b, p.area), p.area) }; }
  const parts = piecesOf(it), front = frontOf(plan, b), glazed = p.floor === 0 && front.windows.length > 0, through = glazed && front.back.length > 0;
  const box = it.box!, area = (box.x1 - box.x0) * (box.z1 - box.z0), fine = area > 260 ? 0.62 : area > 130 ? 0.42 : 0.3, trim = ko ? shade(T.wood, 0.95) : 0xf4efe3;
  const doors = p.doors.map(id => plan.doors.get(id)!).filter(d => d.b === p.id).map(d => { const l = toLocal(b, d.at.x, d.at.z); return { side: (d.a ? 'w' : 's') as Side, at: d.a ? l.z : l.x, w: d.w, h: d.h }; });
  for (const r of it.rooms) {
    const f = it.finish![r.id], sides: Side[] = ['n', 's', 'w', 'e']; bake.room(r.id, true);
    // Floor
    const xs = cuts(r.x0, r.x1, fine, []), zs = cuts(r.z0, r.z1, fine, []), up = [0, 1, 0], turned = f.floor[0] === PAT.planks && (r.z1 - r.z0 > r.x1 - r.x0); k.at(0, 0, 0, 0, -9);
    for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) { const q = [[xs[i - 1], zs[j]], [xs[i], zs[j]], [xs[i], zs[j - 1]], [xs[i - 1], zs[j - 1]]]; k.face(q.map(([x, z]) => [x, 0.022, z]), f.floor[1], { pat: f.floor[0] }, [up, up, up, up], q.map(([x, z]) => (turned ? [z, x] : [x, z]))); }
    yield; bake.room(r.id); c.at(0, 0, 0, 0, -9); const dn = [0, -1, 0], xc = cuts(r.x0, r.x1, fine * 2, []), zc = cuts(r.z0, r.z1, fine * 2, []); for (let i = 1; i < xc.length; i++) for (let j = 1; j < zc.length; j++) c.face([[xc[i - 1], H, zc[j - 1]], [xc[i], H, zc[j - 1]], [xc[i], H, zc[j]], [xc[i - 1], H, zc[j]]], f.ceiling ?? 0xf3efe6, {}, [dn, dn, dn, dn]);
    // Walls
    for (const side of sides) {
      yield; bake.room(r.id); k.piece = 0;
      const al = side === 'n' || side === 's', at = side === 'n' ? r.z0 : side === 's' ? r.z1 : side === 'w' ? r.x0 : r.x1, lo = al ? r.x0 : r.z0, hi = al ? r.x1 : r.z1, holes: Hole[] = [];
      const edge = Math.abs(at - (side === 'n' ? box.z0 : side === 's' ? box.z1 : side === 'w' ? box.x0 : box.x1)) < 0.02; k.piece = edge ? OUTER[side] : parts.line(al, at, (lo + hi) / 2);
      for (const w of it.windows ?? []) if (edge && w.side === side && w.room === r.id) { holes.push({ u0: w.at - w.w / 2, u1: w.at + w.w / 2, y0: w.y0, y1: w.y1, kind: 'window' }); }
      if (edge) for (const d of doors) if (d.side === side && d.at > lo && d.at < hi) holes.push({ u0: d.at - d.w / 2, u1: d.at + d.w / 2, y0: 0, y1: d.h, kind: 'door' });
      for (const w of it.walls) { const along = Math.abs(w.x1 - w.x0) > Math.abs(w.z1 - w.z0); if (along !== al || Math.abs((along ? w.z0 : w.x0) - at) > w.thick / 2 + 0.03) continue; const s = along ? Math.min(w.x0, w.x1) : Math.min(w.z0, w.z1); for (const o of w.openings) if (s + o.at + o.w / 2 > lo && s + o.at - o.w / 2 < hi) holes.push({ u0: s + o.at - o.w / 2, u1: s + o.at + o.w / 2, y0: 0, y1: o.h, kind: 'gap' }); }
      for (const g of it.gaps ?? []) { const along = Math.abs(g.x1 - g.x0) > Math.abs(g.z1 - g.z0); if (along === al && Math.abs((along ? g.z0 : g.x0) - at) < 0.02) holes.push({ u0: along ? g.x0 : g.z0, u1: along ? g.x1 : g.z1, y0: 0, y1: H + 1, kind: 'gap' }); }
      k.at(0, 0, 0, 0, -9); panel(k, side, r, H, holes, f.wall, f.dado, fine * 1.25, f.wall[0] === PAT.brick || f.floor[0] === PAT.concrete ? 0x6f6a60 : ko ? shade(T.wood, 0.9) : 0xf2ecdf, !ko && r.kind !== 'bathroom' ? 0xf7f3e8 : null);
      for (const h of holes) if (h.kind !== 'gap') { const wide = h.u1 - h.u0, mid = (h.u0 + h.u1) / 2, yaw = side === 'n' ? 0 : side === 's' ? Math.PI : side === 'w' ? Math.PI / 2 : -Math.PI / 2, dp = h.kind === 'window' ? 0.1 : 0.125; k.at(al ? mid : at, 0, al ? at : mid, yaw, -9); const X = wide / 2;
        // Reveals, then the frame with its glass
        k.face([[-X, h.y0, 0], [-X, h.y0, -dp], [-X, h.y1, -dp], [-X, h.y1, 0]].reverse(), trim).face([[X, h.y0, 0], [X, h.y0, -dp], [X, h.y1, -dp], [X, h.y1, 0]], trim).face([[-X, h.y1, 0], [-X, h.y1, -dp], [X, h.y1, -dp], [X, h.y1, 0]].reverse(), trim); if (h.kind === 'window') k.face([[-X, h.y0, -dp], [-X, h.y0, 0], [X, h.y0, 0], [X, h.y0, -dp]], trim);
        for (const s of [-1, 1]) k.box(s * (X + 0.035), h.y0, 0.008, 0.07, h.y1 - h.y0 + 0.07, 0.03, trim); k.box(0, h.y1, 0.008, wide, 0.07, 0.03, trim);
        if (h.kind === 'window') { k.face([[-X, h.y0, -dp + 0.012], [X, h.y0, -dp + 0.012], [X, h.y1, -dp + 0.012], [-X, h.y1, -dp + 0.012]], 0xffffff, { pat: al ? SURF.viewZ : SURF.viewX, emit: side === 's' && glazed ? 0.5 : side === 'n' && through ? 0.8 : 0 }); k.box(0, h.y0 - 0.04, 0.03, wide + 0.18, 0.04, 0.12, trim, { r: 0.008 }); k.box(0, h.y0, -dp + 0.03, 0.045, h.y1 - h.y0, 0.03, trim); for (const s of [-1, 1]) k.box(s * (X - 0.025), h.y0, -dp + 0.03, 0.05, h.y1 - h.y0, 0.03, trim); k.box(0, h.y0, -dp + 0.03, wide, 0.05, 0.03, trim); k.box(0, h.y1 - 0.05, -dp + 0.03, wide, 0.05, 0.03, trim); if (!ko && h.y1 - h.y0 < 2) k.box(0, h.y0 + (h.y1 - h.y0) * 0.6, -dp + 0.03, wide, 0.03, 0.026, trim);
          if (p.kind === 'home' && r.kind !== 'bathroom' && r.kind !== 'kitchen' && r.kind !== 'veranda') { const cl = ko ? 0xf3ede0 : T.soft, y = h.y1 + 0.14, l = ko ? h.y1 - h.y0 + 0.3 : y - 0.12; k.rod([-X - 0.24, y, 0.09], [X + 0.24, y, 0.09], 0.012, ko ? 0xd9d4c6 : 0x4b3a2e); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(s * (X + 0.17 - i * 0.065), y - l, 0.075 + (i % 2) * 0.03, 0.07, l, 0.03, shade(cl, i % 2 ? 1 : 0.92), { pat: SURF.weave, r: 0.012 }); } } }
    }
    k.piece = 0; yield;
  }
  poche(k, it, parts, doors, H);
  // Doorways between rooms
  for (const w of it.walls) { const l = Math.hypot(w.x1 - w.x0, w.z1 - w.z0), ux = (w.x1 - w.x0) / l, uz = (w.z1 - w.z0) / l; for (const o of w.openings) { const x = w.x0 + ux * o.at, z = w.z0 + uz * o.at, r = it.rooms.find(q => x + uz * 0.2 > q.x0 && x + uz * 0.2 < q.x1 && z + ux * 0.2 > q.z0 && z + ux * 0.2 < q.z1); bake.room(r?.id ?? it.rooms[0].id); k.piece = parts.line(Math.abs(ux) > 0.5, Math.abs(ux) > 0.5 ? w.z0 : w.x0, Math.abs(ux) > 0.5 ? x : z); k.at(x, 0, z, Math.abs(ux) > 0.5 ? 0 : Math.PI / 2, -9); const t = w.thick + 0.05, col = ko ? shade(T.wood, 1) : 0xf4efe3; for (const s of [-1, 1]) k.box(s * (o.w / 2 - 0.02), 0, 0, 0.07, o.h, t, col); k.box(0, o.h - 0.05, 0, o.w + 0.03, 0.07, t, col, { bottom: true }); k.box(0, 0.012, 0, o.w, 0.022, t, shade(T.wood, 0.85)); } }
  k.piece = 0; let n = 0; for (const f of it.furniture) { const r = it.rooms.find(q => over(Draft.rect(f), q)); bake.room(r?.id ?? it.rooms[0].id); k.piece = parts.thing(f.id); drawFurniture(k, c, f, it, p, plan.lang, T, 0.022); if (++n % 2 === 0) yield; }
  // Lamps belong to the ceiling and vanish with it, except their light
  for (const l of it.lamps ?? []) { bake.room(l.room); c.at(l.x, l.y, l.z, 0, -9); const e = { emit: 1 }, q = l.color; if (l.kind === 'panel') c.box(0, 0, 0, 0.62, 0.07, 0.62, 0xe9e6dc, { bottom: true }).box(0, -0.006, 0, 0.56, 0.01, 0.56, q, { ...e, bottom: true }); else if (l.kind === 'tube') c.box(0, 0, 0, 1.25, 0.05, 0.16, 0xe3e3dc, { bottom: true }).box(0, -0.03, 0, 1.18, 0.03, 0.05, q, { ...e, bottom: true }); else { c.rod([0, 0.1, 0], [0, 0.6, 0], 0.006, 0x3a3633); if (l.kind === 'globe') c.turn(0, -0.12, 0, [[0, 0], [0.09, 0.03], [0.13, 0.12], [0.09, 0.2], [0.03, 0.23]], q, { ...e, seg: 14 }); else if (l.kind === 'lantern') { c.turn(0, -0.22, 0, [[0.08, 0], [0.16, 0.08], [0.17, 0.18], [0.09, 0.3]], [0xe06a4a, 0xe8b45a, 0x7fb08f][Math.round(Math.abs(l.x * 3)) % 3], { emit: 0.8, seg: 12 }); } else if (l.kind === 'chandelier') { c.turn(0, -0.1, 0, [[0, 0], [0.05, 0.04], [0.03, 0.12], [0.02, 0.3]], 0xc79a4b, { seg: 10 }); for (let i = 0; i < 6; i++) { const a = i * 1.047, x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3; c.rod([0, 0, 0], [x, 0.03, z], 0.009, 0xc79a4b); c.turn(x, 0.03, z, [[0.014, 0], [0.014, 0.08], [0.022, 0.1], [0, 0.17]], q, { ...e, seg: 6 }); } } else { c.turn(0, -0.08, 0, [[0.2, 0], [0.08, 0.16], [0.02, 0.2]], T.accent, { seg: 16 }); c.turn(0, -0.09, 0, [[0, 0], [0.07, 0.03], [0.05, 0.08]], q, { ...e, seg: 10 }); } } }
  void Rng; k.piece = 0; return { body: k, ceiling: c, pieces: parts.list };
}

const INK = 0x2a3a44;
/** The cut faces of the walls, in one dark ink: a low sill where a wall has been taken off, and the tops of the walls that stand. */
function poche(k: Kit, it: Interior, parts: ReturnType<typeof piecesOf>, doors: { side: Side; at: number; w: number }[], H: number): void {
  const b = it.box!, T = 0.2, G = 0.012, o = { emit: 1.62, lite: true }, top = (x0: number, z0: number, x1: number, z1: number) => k.face([[x0, H, z1], [x1, H, z1], [x1, H, z0], [x0, H, z0]], INK, o); k.at(0, 0, 0, 0, -9);
  for (const side of ['n', 's', 'w', 'e'] as Side[]) {
    const al = side === 'n' || side === 's', at = side === 'n' ? b.z0 - T / 2 - G : side === 's' ? b.z1 + T / 2 + G : side === 'w' ? b.x0 - T / 2 - G : b.x1 + T / 2 + G, lo = al ? b.x0 - T : b.z0, hi = al ? b.x1 + T : b.z1; k.piece = OUTER[side]; let s = lo;
    for (const d of [...doors.filter(d => d.side === side).sort((p, q) => p.at - q.at), { at: hi + 1, w: 2 }]) { const e = Math.min(hi, d.at - d.w / 2); if (e > s) { const m = (s + e) / 2; k.box(al ? m : at, -0.16, al ? at : m, al ? e - s : T, 0.16 + SILL, al ? T : e - s, INK, { ...o, lite: false }); } s = d.at + d.w / 2; if (s < hi) k.box(al ? d.at : at, -0.16, al ? at : d.at, al ? d.w : T, 0.178, al ? T : d.w, shade(INK, 1.5), o); }
    if (al) top(lo, at - T / 2, hi, at + T / 2); else top(at - T / 2, lo, at + T / 2, hi);
  }
  for (const w of it.walls) { const al = Math.abs(w.x1 - w.x0) > Math.abs(w.z1 - w.z0), l = Math.hypot(w.x1 - w.x0, w.z1 - w.z0), u0 = al ? Math.min(w.x0, w.x1) : Math.min(w.z0, w.z1), at = al ? w.z0 : w.x0, t = w.thick / 2; k.piece = parts.line(al, at, u0 + l / 2); if (al) top(u0, at - t, u0 + l, at + t); else top(at - t, u0, at + t, u0 + l); let s = 0; for (const o2 of [...w.openings, { at: l + 1, w: 2, h: 0 }]) { const e = Math.min(l, o2.at - o2.w / 2); if (e > s) { const m = u0 + (s + e) / 2; k.box(al ? m : at, 0, al ? at : m, al ? e - s : w.thick - 0.004, SILL, al ? w.thick - 0.004 : e - s, INK, o); } s = o2.at + o2.w / 2; } }
  // Beyond the rooms of a hall the building is solid
  k.piece = 0; const x0 = Math.min(...it.rooms.map(r => r.x0)), x1 = Math.max(...it.rooms.map(r => r.x1)); for (const [a, e] of [[b.x0, x0], [x1, b.x1]]) if (e - a > 0.6) k.face([[a, SILL, b.z1], [e, SILL, b.z1], [e, SILL, b.z0], [a, SILL, b.z0]], INK, o);
  k.piece = 0;
}

/** Stairs of an apartment house: two flights to a floor, a rail between them, a numbered door on each landing. */
function stairwell(k: Kit, plan: CityPlan, b: Building, p: Place, it: Interior, ko: boolean): void {
  const a = p.area, f = flightsOf(b, a), H = b.floorH, L = 0.02, x0 = a.x0 + L, x1 = a.x1, z1 = a.z1 - L, f0 = it.finish!.stairs, col = f0.floor[1], tread = ko ? 0xc9c5b8 : shade(0xa9764a, 0.95), under = 0xe9e3d4, up = [0, 1, 0], out = [...plan.doors.values()].filter(d => d.a === p.id);
  const slab = (X0: number, Z0: number, X1: number, Z1: number, y: number) => { k.at(0, 0, 0, 0, -9); k.piece = y > 0.5 ? 7 : 0; const xs = cuts(X0, X1, 0.6, []), zs = cuts(Z0, Z1, 0.5, []); for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) { const q = [[xs[i - 1], zs[j]], [xs[i], zs[j]], [xs[i], zs[j - 1]], [xs[i - 1], zs[j - 1]]]; k.face(q.map(([x, z]) => [x, y + 0.022, z]), col, { pat: f0.floor[0] }, [up, up, up, up], q); } if (y > 0.5) k.box((X0 + X1) / 2, y - 0.16, (Z0 + Z1) / 2, X1 - X0, 0.17, Z1 - Z0, under, { bottom: true }); };
  slab(x0, f.back, x1, z1, 0);
  for (let s = 0; s < b.floors; s++) {
    const y = s * H; if (s) slab(x0, f.z1, x1, z1, y); k.at(0, y, 0, 0, -9); const hole = out.filter(d => Math.abs(d.at.y - b.baseY - y) < 0.1).map(d => { const l = toLocal(b, d.at.x, d.at.z); return { u0: l.z - d.w / 2, u1: l.z + d.w / 2, y0: 0, y1: d.h, kind: 'door' as const }; }), r = { x0, x1, z0: f.back, z1 }, front = s ? [] : p.doors.map(id => plan.doors.get(id)!).filter(d => !d.a).map(d => { const l = toLocal(b, d.at.x, d.at.z); return { u0: l.x - d.w / 2, u1: l.x + d.w / 2, y0: 0, y1: d.h, kind: 'door' as const }; }), win: Hole[] = s ? [{ u0: f.mid - 0.42, u1: f.mid + 0.42, y0: 0.95, y1: 2.2, kind: 'window' }] : [];
    k.piece = OUTER.n; panel(k, 'n', r, H, [], f0.wall, f0.dado, 0.5, 0x7a7468, null); k.piece = OUTER.w; panel(k, 'w', r, H, [], f0.wall, f0.dado, 0.5, 0x7a7468, null); k.piece = OUTER.e; panel(k, 'e', r, H, hole, f0.wall, f0.dado, 0.5, 0x7a7468, null); k.piece = OUTER.s; panel(k, 's', r, H, [...front, ...win], f0.wall, f0.dado, 0.5, 0x7a7468, null);
    for (const w of win) { k.at((w.u0 + w.u1) / 2, y, z1, Math.PI, -9); k.face([[-0.42, w.y0, -0.01], [0.42, w.y0, -0.01], [0.42, w.y1, -0.01], [-0.42, w.y1, -0.01]], 0xffffff, { pat: SURF.viewZ }); for (const q of [-0.42, 0, 0.42]) k.box(q, w.y0, 0, 0.05, w.y1 - w.y0, 0.05, 0xf2ede0); k.box(0, w.y0 - 0.05, 0.03, 1, 0.05, 0.12, 0xf2ede0).box(0, w.y1, 0, 0.9, 0.05, 0.06, 0xf2ede0); }
    k.piece = OUTER.e; for (const h of hole) { k.at(x1, y, (h.u0 + h.u1) / 2, -Math.PI / 2, -9); const X = (h.u1 - h.u0) / 2; for (const q of [-1, 1]) k.box(q * (X + 0.03), 0, 0, 0.09, h.y1 + 0.05, 0.06, ko ? 0x6f8f88 : 0x6a4a35); k.box(0, h.y1, 0, X * 2, 0.08, 0.06, ko ? 0x6f8f88 : 0x6a4a35); k.box(X + 0.22, 1.35, 0.012, 0.13, 0.16, 0.02, 0xd9c48a); for (let i = 0; i < Math.min(s, 9); i++) k.box(X + 0.18 + (i % 5) * 0.018, 1.4 + Math.floor(i / 5) * 0.05, 0.025, 0.007, 0.036, 0.004, 0x3a3633, { lite: true }); k.box(0, 0.03, 0.42, 0.7, 0.012, 0.42, ko ? 0x7a8f6a : 0x8a6a4a, { pat: SURF.weave }); }
    k.piece = 7; k.at((a.x0 + a.x1) / 2, y + H - 0.2, z1 - 0.95, 0, -9); k.turn(0, 0, 0, [[0, 0], [0.1, 0.02], [0.14, 0.09], [0.1, 0.12]], 0xffe2b8, { emit: 1, seg: 14 });
    if (s === b.floors - 1) { k.at(0, 0, 0, 0, -9); continue; } const N = 9, run = f.z1 - f.z0, rise = H / 2 / N, w = f.mid - 0.06 - x0; k.at(0, 0, 0, 0, -9);
    for (let i = 0; i < N; i++) { const d = run / N; for (const [x, z, h] of [[x0 + w / 2, f.z1 - (i + 0.5) * d, y + i * rise], [f.mid + 0.06 + w / 2, f.z0 + (i + 0.5) * d, y + H / 2 + i * rise]]) { k.piece = x < f.mid ? 5 : 6; k.box(x, h, z, w, rise, d, under, { bottom: h > 0.4 }); k.box(x, h + rise - 0.035, z, w, 0.04, d + 0.03, tread, { pat: ko ? 12 : SURF.grain }); } }
    slab(x0, f.back, x1, f.z0, y + H / 2); for (const [ya, yb, xx] of [[y, y + H / 2, f.mid - 0.05], [y + H, y + H / 2, f.mid + 0.05]]) { k.piece = xx < f.mid ? 5 : 6; for (let i = 0; i <= 8; i++) { const t = i / 8, z = f.z1 - run * t, h = ya + (yb - ya) * t; k.rod([xx, h, z], [xx, h + 0.92, z], ko ? 0.011 : 0.008, ko ? 0x8d9698 : 0x2e3436); } k.rod([xx, ya + 0.94, f.z1], [xx, yb + 0.94, f.z0], 0.024, ko ? 0x7a4f36 : 0x5a3a28); }
  }
}
