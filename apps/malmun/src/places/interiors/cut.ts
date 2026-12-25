import type { Interior } from '../../core';
import { Draft } from './draft';
import type { Side } from './extend';
import type { FlightLike } from './make';

/** A room is looked into the way an architect's model is: whole walls and whole cupboards on the viewer's side are taken off at one level height.
 *  Everything that can come off has a number, written into its corners; this works out how high each number still stands. */
export type Piece =
  | { kind: 'wall'; /** Runs along x. */ along: boolean; at: number; u0: number; u1: number; outer: boolean }
  | { kind: 'thing'; x0: number; z0: number; x1: number; z1: number; top: number; /** Wall it stands against, 0 when none. */ by: number }
  | { kind: 'flight'; side: 1 | -1; mid: number }
  | { kind: 'slab' };
export const PIECES = 128, SILL = 0.12, WHOLE = 1000;
/** Number of each outer wall. */
export const OUTER: Record<Side, number> = { n: 1, s: 2, w: 3, e: 4 };
/** Lower things never hide anybody. */
const TALL = 1.02;

/** Index 0 is what always stays: floors, low furniture. */
export function piecesOf(it: Interior): { list: Piece[]; line(along: boolean, at: number, u: number): number; thing(id: string): number } {
  const b = it.box!, list: Piece[] = [{ kind: 'slab' }, { kind: 'wall', along: true, at: b.z0, u0: b.x0, u1: b.x1, outer: true }, { kind: 'wall', along: true, at: b.z1, u0: b.x0, u1: b.x1, outer: true }, { kind: 'wall', along: false, at: b.x0, u0: b.z0, u1: b.z1, outer: true }, { kind: 'wall', along: false, at: b.x1, u0: b.z0, u1: b.z1, outer: true }], things = new Map<string, number>();
  // Inner walls on one line that touch are one wall.
  for (const w of it.walls) { const along = Math.abs(w.x1 - w.x0) > Math.abs(w.z1 - w.z0), at = along ? w.z0 : w.x0, u0 = along ? Math.min(w.x0, w.x1) : Math.min(w.z0, w.z1), u1 = along ? Math.max(w.x0, w.x1) : Math.max(w.z0, w.z1), had = list.find(p => p.kind === 'wall' && !p.outer && p.along === along && Math.abs(p.at - at) < 0.03 && u0 < p.u1 + 0.3 && u1 > p.u0 - 0.3); if (had?.kind === 'wall') { had.u0 = Math.min(had.u0, u0); had.u1 = Math.max(had.u1, u1); } else list.push({ kind: 'wall', along, at, u0, u1, outer: false }); }
  const line = (along: boolean, at: number, u: number): number => { let best = 0, d = 0.17; list.forEach((p, i) => { if (p.kind !== 'wall' || p.along !== along || u < p.u0 - 0.2 || u > p.u1 + 0.2) return; const e = Math.abs(p.at - at); if (e < d) { d = e; best = i; } }); return best; };
  for (const f of it.furniture) {
    const r = Draft.rect(f), top = f.y + f.h, s = Math.round(Math.sin(f.yaw)), c = Math.round(Math.cos(f.yaw)), by = line(!s, s ? (s > 0 ? r.x0 : r.x1) : c > 0 ? r.z0 : r.z1, s ? f.z : f.x);
    if (f.y > 0.25 && by) things.set(f.id, by); else if (top > TALL && list.length < PIECES) { things.set(f.id, list.length); list.push({ kind: 'thing', ...r, top, by }); }
  }
  return { list, line, thing: id => things.get(id) ?? 0 };
}
/** Stairs: four walls, the two rows of flights, the landings. */
export const stairPieces = (f: FlightLike, a: { x0: number; z0: number; x1: number; z1: number }): Piece[] => [{ kind: 'slab' }, { kind: 'wall', along: true, at: f.back, u0: a.x0, u1: a.x1, outer: true }, { kind: 'wall', along: true, at: a.z1, u0: a.x0, u1: a.x1, outer: true }, { kind: 'wall', along: false, at: a.x0, u0: f.back, u1: a.z1, outer: true }, { kind: 'wall', along: false, at: a.x1, u0: f.back, u1: a.z1, outer: true }, { kind: 'flight', side: -1, mid: f.mid }, { kind: 'flight', side: 1, mid: f.mid }, { kind: 'slab' }];

export interface At { x: number; y: number; z: number }
/** Heights at which each piece is cut when someone looks from `eye` at a person standing at `me`; WHOLE where nothing is taken away. Local frame, y above the floor. */
export function heights(list: Piece[], eye: At, me: At, stairs = false, out: number[] = []): number[] {
  const dx = eye.x - me.x, dz = eye.z - me.z, far = Math.hypot(dx, dz) || 1e-6, foot = stairs ? me.y : 0; out.length = list.length;
  list.forEach((p, i) => {
    if (p.kind === 'wall') {
      const e = (p.along ? eye.z : eye.x) - p.at, m = (p.along ? me.z : me.x) - p.at; let cut = e * m < 0 && Math.abs(e) > 0.05;
      // An inner wall comes off only where the look crosses it, with room to either side.
      if (cut && !p.outer) { const t = m / (m - e), u = p.along ? me.x + dx * t : me.z + dz * t, room = 1.4 + far * t * 0.75; if (u < p.u0 - room || u > p.u1 + room) cut = false; }
      out[i] = cut ? foot + SILL : stairs ? foot + 2.45 : WHOLE;
    } else if (p.kind === 'flight') { const here = Math.sign(me.x - p.mid) === p.side || Math.abs(me.x - p.mid) < 0.1; out[i] = here ? foot + 1.95 : Math.sign(dx) === p.side && Math.abs(dx) > 0.5 ? foot + 0.3 : foot + 1.95; }
    else if (p.kind === 'slab') out[i] = stairs ? foot + 1.95 : WHOLE;
    else out[i] = WHOLE;
  });
  list.forEach((p, i) => {
    if (p.kind !== 'thing') return; if (p.by && out[p.by] < p.top) { out[i] = 0.004; return; }
    // Is it between the two, and higher than the line of sight there?
    let t0 = 0, t1 = 1; const pad = 0.3; for (const [o, d, a, b] of [[me.x, dx, p.x0 - pad, p.x1 + pad], [me.z, dz, p.z0 - pad, p.z1 + pad]]) { if (Math.abs(d) < 1e-6) { if (o < a || o > b) { t0 = 2; break; } continue; } const q = (a - o) / d, r = (b - o) / d; t0 = Math.max(t0, Math.min(q, r)); t1 = Math.min(t1, Math.max(q, r)); }
    if (t0 <= t1 && t1 > 0.03) { const y = me.y + 0.5 + (eye.y - me.y - 0.5) * Math.max(t0, 0); if (p.top > y) out[i] = 0.004; }
    // The lens itself would be inside it.
    if (eye.x > p.x0 - 0.35 && eye.x < p.x1 + 0.35 && eye.z > p.z0 - 0.35 && eye.z < p.z1 + 0.35 && eye.y < p.top + 0.3) out[i] = 0.004;
  });
  return out;
}
/** Whether the lens is in the room itself, under its ceiling, with nothing taken away: then the street outside is really there. */
export const within = (it: Interior, eye: At, cut: number[], stairs = false, by = 0.02): boolean => { const b = it.box!; return !stairs && eye.x > b.x0 + by && eye.x < b.x1 - by && eye.z > b.z0 + by && eye.z < b.z1 - by && eye.y < it.height - 0.02 - by && eye.y > 0.05 && !cut.some((c, i) => i > 0 && c === SILL); };
