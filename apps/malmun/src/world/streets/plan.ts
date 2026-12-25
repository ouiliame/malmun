import { yards } from './landmarks';
import { LANES_FR } from './words';
import { clamp, dist, rectsOverlap, Rng, smooth, toLocal, toSegment, toWorld, type Building, type CityBrief, type CityPlan, type Door, type Place, type PlaceId, type PlaceKind, type StreetBrief, type StreetEdge, type StreetNode, type Vec2, type Water } from '../../core';

declare module '../../core/contracts/world' { interface CityPlan { /** Ground that belongs to a landmark and stays free of everything else: rails, temple yards. */ yards?: { x: number; z: number; yaw: number; w: number; d: number }[]; /** The lie of the land without kerbs, floors or river bed. */ land(x: number, z: number): number } }
export const KERB = 0.1;
const CELL = 32, STAIRS = 2.6;
class Grid<T> { private m = new Map<string, Set<T>>(); add(t: T, x0: number, z0: number, x1: number, z1: number) { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = `${i},${j}`; let s = this.m.get(k); if (!s) this.m.set(k, (s = new Set())); s.add(t); } } at(x: number, z: number): Iterable<T> { return this.m.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []; } }
type Seg = { a: Vec2; b: Vec2; st: StreetBrief };
const segs = (l: StreetBrief[]): Seg[] => l.flatMap(st => st.points.slice(1).map((b, i) => ({ a: st.points[i], b, st })));
function cross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): { t: number; u: number } | null { const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z, k = rx * sz - rz * sx; if (Math.abs(k) < 1e-9) return null; return { t: ((c.x - a.x) * sz - (c.z - a.z) * sx) / k, u: ((c.x - a.x) * rz - (c.z - a.z) * rx) / k }; }

/** Hand-made streets, then lanes shot across the blocks, then buildings along every street. Same brief and seed, same city. */
export function makePlan(brief: CityBrief, seed: string): CityPlan {
  const rng = Rng.of(`${seed}/${brief.id}/plan`), B = brief.bounds;
  const river = brief.waters.find((w): w is Extract<Water, { kind: 'river' }> => w.kind === 'river'), sea = brief.waters.find((w): w is Extract<Water, { kind: 'sea' }> => w.kind === 'sea');
  const toRiver = (x: number, z: number) => { let d = 1e9; if (river) for (let i = 1; i < river.points.length; i++) d = Math.min(d, toSegment({ x, z }, river.points[i - 1], river.points[i]).d); return d; };
  /** Land as it was before digging the river. Streets and bridges keep to it. */
  const land = (x: number, z: number) => { let y = 3; for (const h of brief.hills) { const t = clamp(1 - dist({ x, z }, h) / h.r); y += h.h * t * t * (3 - 2 * t); } return y; };
  const quarterAt = (x: number, z: number) => { let best = '', d = 1e9; for (const q of brief.quarters) { const e = dist({ x, z }, q.at) / q.pull; if (e < d) { d = e; best = q.id; } } return best; };
  const quarter = (id: string) => brief.quarters.find(q => q.id === id)!;

  // Lanes
  const streets = brief.streets.map(s => ({ ...s, points: s.points.map(p => ({ ...p })) })), marks = brief.landmarks;
  const wet = (x: number, z: number, m = 0) => (sea ? z > sea.southOf - m : false) || (river ? toRiver(x, z) < river.width / 2 + m : false);
  for (let i = 0; i < 1400; i++) {
    const all = segs(streets), s = rng.pick(all), len = dist(s.a, s.b), t = rng.range(0.15, 0.85), side = rng.chance(0.5) ? 1 : -1, bend = rng.normal(0, 0.09), roll = rng.next();
    if (len < 40 || s.st.kind === 'path') continue;
    const p = { x: s.a.x + (s.b.x - s.a.x) * t, z: s.a.z + (s.b.z - s.a.z) * t }, a = Math.atan2(s.b.x - s.a.x, s.b.z - s.a.z) + (side * Math.PI) / 2 + bend, q = { x: p.x + Math.sin(a) * 135, z: p.z + Math.cos(a) * 135 };
    if (roll > quarter(quarterAt(p.x, p.z)).build.lanes) continue;
    let near = 2, hit: Seg | null = null; for (const o of all) { if (o === s) continue; const c = cross(p, q, o.a, o.b); if (c && c.t > 0.02 && c.t < near && c.u > 0.02 && c.u < 0.98) { near = c.t; hit = o; } }
    if (!hit || near > 1 || near * 135 < 44 || hit.st.kind === 'path') continue;
    const e = { x: p.x + (q.x - p.x) * near, z: p.z + (q.z - p.z) * near }; let ok = true;
    for (let k = 0; k <= 10 && ok; k++) { const m = { x: p.x + (e.x - p.x) * (k / 10), z: p.z + (e.z - p.z) * (k / 10) }, fromEnd = Math.min(dist(m, p), dist(m, e)); if (wet(m.x, m.z, 6)) ok = false; for (const l of marks) { const u = toLocal(l, m.x, m.z); if (Math.abs(u.x) < l.w / 2 + 5 && Math.abs(u.z) < l.d / 2 + 5) ok = false; } if (fromEnd > 18) for (const o of all) if (o !== s && o !== hit && toSegment(m, o.a, o.b).d < 27) ok = false; }
    for (const end of [p, e]) for (const o of all) if (o !== s && o !== hit && toSegment(end, o.a, o.b).d < 22) ok = false;
    if (!ok) continue;
    const steep = Math.abs(land(p.x, p.z) - land(e.x, e.z)) / dist(p, e) > 0.2, n = streets.length - brief.streets.length + 1;
    streets.push({ id: `lane${n}`, name: brief.lang === 'ko' ? { text: `${s.st.name.text} ${n}번길`, en: `${s.st.name.en}, lane ${n}` } : ((): { text: string; en: string } => { const [text, en] = LANES_FR[(n - 1) % LANES_FR.length], k = Math.floor((n - 1) / LANES_FR.length); return k ? { text: `petite ${text}`, en: `Little ${en}` } : { text, en }; })(), kind: steep ? 'steps' : 'lane', width: rng.range(3.6, 4.8), points: [p, e] });
  }

  // Crossings become nodes
  const nodes: StreetNode[] = [], edges: StreetEdge[] = [], node = (p: Vec2) => { let n = nodes.find(n => dist(n, p) < 2.5); if (!n) nodes.push((n = { id: nodes.length, x: p.x, z: p.z, edges: [] })); return n; };
  const all = segs(streets);
  for (const s of all) {
    const cuts = [0, 1], len = dist(s.a, s.b);
    for (const o of all) if (o !== s) { const c = cross(s.a, s.b, o.a, o.b), e = 1.5 / len, f = 1.5 / dist(o.a, o.b); if (c && c.t > -e && c.t < 1 + e && c.u > -f && c.u < 1 + f) cuts.push(clamp(c.t)); for (const end of [o.a, o.b]) { const g = toSegment(end, s.a, s.b); if (g.d < 1.5) cuts.push(g.t); } }
    const ids = cuts.sort((a, b) => a - b).map(t => node({ x: s.a.x + (s.b.x - s.a.x) * t, z: s.a.z + (s.b.z - s.a.z) * t }));
    for (let i = 1; i < ids.length; i++) { const a = ids[i - 1], b = ids[i]; if (a === b || edges.some(e => (e.a === a.id && e.b === b.id) || (e.a === b.id && e.b === a.id))) continue; const wide = s.st.width; const e: StreetEdge = { id: edges.length, street: s.st.id, a: a.id, b: b.id, width: wide, kind: s.st.kind, walk: s.st.kind === 'avenue' ? 3 : s.st.kind === 'street' || s.st.kind === 'quay' ? 1.8 : 0, quarter: quarterAt((a.x + b.x) / 2, (a.z + b.z) / 2) }; edges.push(e); a.edges.push(e.id); b.edges.push(e.id); }
  }
  const roads = new Grid<StreetEdge>(), pave = (e: StreetEdge) => { const a = nodes[e.a], b = nodes[e.b], m = 24; roads.add(e, Math.min(a.x, b.x) - m, Math.min(a.z, b.z) - m, Math.max(a.x, b.x) + m, Math.max(a.z, b.z) + m); }; for (const e of edges) pave(e);
  /** Metres outside the pavement of the nearest street; negative on it. */
  const offStreet = (x: number, z: number) => { let d = 24; for (const e of roads.at(x, z)) d = Math.min(d, toSegment({ x, z }, nodes[e.a], nodes[e.b]).d - e.width / 2 - e.walk); return d; };

  // Buildings
  const buildings = new Map<Building['id'], Building>(), places = new Map<PlaceId, Place>(), doors = new Map<Door['id'], Door>(), stand = new Grid<Building>();
  const kept: NonNullable<CityPlan['yards']> = [];
  const clear = (r: { x: number; z: number; yaw: number; w: number; d: number }, gap: number) => {
    const n = Math.max(2, Math.ceil(r.w / 4)), m = Math.max(2, Math.ceil(r.d / 4));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const p = toWorld(r, (i / n - 0.5) * r.w, (j / m - 0.5) * r.d); if (offStreet(p.x, p.z) < 0.02 || wet(p.x, p.z, 1.5) || p.x < B.x0 + 4 || p.x > B.x1 - 4 || p.z < B.z0 + 4 || p.z > B.z1 - 4) return false; }
    const R = Math.hypot(r.w, r.d) / 2, seen = new Set<Building>(); for (const [ox, oz] of [[-R, -R], [0, -R], [R, -R], [-R, 0], [0, 0], [R, 0], [-R, R], [0, R], [R, R]]) for (const o of stand.at(r.x + ox, r.z + oz)) seen.add(o);
    for (const o of seen) if (rectsOverlap(r, o, gap)) return false; return !kept.some(k => rectsOverlap(r, k, 0.2));
  };
  const text = { text: '', en: '' };
  /** One door per building where the street is steep; there the whole house is one place. Elsewhere the ground floor has its own door and the stairs another. */
  const raise = (r: { x: number; z: number; yaw: number; w: number; d: number }, floors: number, floorH: number, style: string, street: string, ground: PlaceKind, name = text, id = `${buildings.size + 1}`, whole = false) => {
    const front = toWorld(r, 0, r.d / 2 + 1), b: Building = { id: `b:${id}`, ...r, baseY: land(front.x, front.z) + 0.06, floors, floorH, style, quarter: quarterAt(r.x, r.z), street, number: 0, seed: rng.int(1, 1e9), places: [], doors: [] };
    const w = r.w / 2 - 0.2, d = r.d / 2 - 0.2, lie = Math.abs(land(toWorld(r, -r.w / 2, r.d / 2 + 1).x, toWorld(r, -r.w / 2, r.d / 2 + 1).z) - land(toWorld(r, r.w / 2, r.d / 2 + 1).x, toWorld(r, r.w / 2, r.d / 2 + 1).z)) > 0.7, split = !whole && !lie && floors > 1 && r.w >= 7, left = split ? -w + STAIRS : -w;
    const put = (k: string, kind: PlaceKind, floor: number, area: Place['area'], nm = text) => { const p: Place = { id: `pl:${id}.${k}`, kind, name: { ...nm }, quarter: b.quarter, building: b.id, floor, area, doors: [], sells: [], staff: [], capacity: kind === 'home' && style === 'fr.haussmann' && floor > 2 && floor === floors - 1 ? 2 : kind === 'home' ? clamp(Math.round(((area.x1 - area.x0) * (area.z1 - area.z0)) / 22), 1, 6) : 30 }; places.set(p.id, p); b.places.push(p.id); return p; };
    const door = (k: string, x: number, z: number, yaw: number, floor: number, from: Place | null, to: Place, wide: number) => { const q = toWorld(b, x, z), o: Door = { id: `d:${id}.${k}`, at: { x: q.x, z: q.z, y: b.baseY + floor * floorH, yaw: r.yaw + yaw }, w: wide, h: 2.15, a: from?.id ?? null, b: to.id, kind: wide > 1.5 ? 'slide' : 'swing' }; doors.set(o.id, o); b.doors.push(o.id); to.doors.push(o.id); from?.doors.push(o.id); };
    const g = put('0', ground, 0, { x0: left + (split ? 0.1 : 0), z0: -d, x1: w, z1: d }, name); door('0', (left + w) / 2 + (whole || lie ? 0 : (w - left) * 0.2), r.d / 2, 0, 0, null, g, whole ? 2.4 : ground === 'home' ? 1 : 1.3);
    if (split) { const s = put('s', 'stairwell', 0, { x0: -w, z0: -d, x1: left, z1: d }); door('s', -w + STAIRS / 2, r.d / 2, 0, 0, null, s, 1); for (let f = 1; f < floors; f++) { const h = put(`${f}`, 'home', f, { x0: left + 0.1, z0: -d, x1: w, z1: d }); door(`${f}`, left + 0.05, d - 1.3, -Math.PI / 2, f, s, h, 0.95); } }
    buildings.set(b.id, b); const R = Math.hypot(r.w, r.d) / 2; stand.add(b, r.x - R, r.z - R, r.x + R, r.z + R); return b;
  };
  for (const l of marks) {
    let r = { x: l.x, z: l.z, yaw: l.yaw, w: l.w, d: l.d }; for (let k = 0; k < 240 && !clear(r, 1); k++) { const a = k * 2.4, s = k * 0.16; r = { ...r, x: l.x + Math.sin(a) * s, z: l.z + Math.cos(a) * s }; }
    let near = edges[0], d = 1e9; const f = toWorld(r, 0, r.d / 2); for (const e of edges) { const q = toSegment(f, nodes[e.a], nodes[e.b]).d; if (q < d) { d = q; near = e; } }
    const hall = { station: 7.8, market: 6.4, worship: brief.lang === 'ko' ? 6 : 8 }[l.kind as string]; raise(r, hall ? 1 : l.floors, hall ?? (l.floors === 1 ? 6 : 3.8), l.style, near.street, l.kind, l.name, l.id, true); for (const [x, z, w, d2] of yards(l.style, l.w, l.d)) kept.push({ ...toWorld(r, x, z), yaw: r.yaw, w, d: d2 });
  }
  // Every landmark has open ground before its door, joined to the street: nobody builds there, and the way in is the way you see.
  const crosses = (p: Vec2, q: Vec2, pad: number) => { const n = Math.ceil(dist(p, q) / 1.5); for (let i = 0; i <= n; i++) { const x = p.x + ((q.x - p.x) * i) / n, z = p.z + ((q.z - p.z) * i) / n; if (wet(x, z, 1)) return true; for (const b of stand.at(x, z)) { const l = toLocal(b, x, z); if (Math.abs(l.x) < b.w / 2 + pad && Math.abs(l.z) < b.d / 2 + pad) return true; } } return false; };
  for (const l of marks) {
    const b = buildings.get(`b:${l.id}`)!, out = { x: Math.sin(b.yaw), z: Math.cos(b.yaw) }, step = toWorld(b, 0, b.d / 2 + 0.9), wide = clamp(l.w * 0.42, 3, 20); let best: { e: StreetEdge; x: number; z: number; t: number; c: number } | null = null;
    for (const e of edges) { const A = nodes[e.a], Z = nodes[e.b], n = Math.max(2, Math.ceil(dist(A, Z) / 3)); for (let i = 0; i <= n; i++) { const t = i / n, x = A.x + (Z.x - A.x) * t, z = A.z + (Z.z - A.z) * t, d = dist({ x, z }, step); if (d < 1 || d > 170) continue; const face = ((x - step.x) * out.x + (z - step.z) * out.z) / d; if (face < 0.25) continue; const c = d + (1 - face) * 40; if (best && c >= best.c) continue; if (crosses({ x: step.x + out.x * 0.4, z: step.z + out.z * 0.4 }, { x, z }, 0.6)) continue; best = { e, x, z, t, c }; } }
    if (!best) continue; const { e } = best, A = nodes[e.a], Z = nodes[e.b], long = dist(A, Z); let meet: StreetNode;
    // Beside a crossing it runs to the crossing itself: a stub of road a car's length long helps nobody.
    const clearTo = (n: StreetNode) => !crosses({ x: step.x + out.x * 0.4, z: step.z + out.z * 0.4 }, n, 0.6); if (best.t * long < 3 || (best.t * long < 12 && clearTo(A))) meet = A; else if ((1 - best.t) * long < 3 || ((1 - best.t) * long < 12 && clearTo(Z))) meet = Z; else {
      meet = { id: nodes.length, x: best.x, z: best.z, edges: [e.id] }; nodes.push(meet); const rest: StreetEdge = { ...e, id: edges.length, a: meet.id, b: Z.id }; edges.push(rest); Z.edges = Z.edges.map(i => (i === e.id ? rest.id : i)); meet.edges.push(rest.id); e.b = meet.id; pave(rest);
    }
    const foot: StreetNode = { id: nodes.length, x: step.x, z: step.z, edges: [] }; nodes.push(foot); const way: StreetEdge = { id: edges.length, street: e.street, a: foot.id, b: meet.id, width: wide, kind: 'path', walk: 0, quarter: b.quarter }; edges.push(way); foot.edges.push(way.id); meet.edges.push(way.id); pave(way); b.street = e.street;
  }
  /** What a town this size can feed: weight, how many at most, and how far the next one of its kind stays away. */
  const TRADES: [PlaceKind, number, number, number][] = brief.lang === 'ko' ? [['restaurant', 9, 21, 26], ['cafe', 5, 9, 60], ['convenience', 3, 8, 90], ['grocer', 3, 10, 70], ['bakery', 2, 6, 90], ['pharmacy', 2, 5, 110], ['hairdresser', 3, 9, 60], ['laundry', 2, 6, 90], ['hardware', 2, 6, 90], ['bar', 3, 8, 50], ['agency', 2, 5, 90], ['florist', 1, 5, 90], ['clothes', 3, 14, 24], ['bath', 1, 2, 200], ['workshop', 2, 12, 50]] : [['cafe', 6, 13, 50], ['restaurant', 6, 17, 30], ['bakery', 5, 9, 80], ['grocer', 4, 11, 60], ['pharmacy', 2, 5, 120], ['hairdresser', 3, 9, 60], ['laundry', 1, 4, 120], ['hardware', 1, 4, 100], ['bar', 3, 8, 60], ['agency', 2, 5, 90], ['florist', 2, 5, 90], ['books', 2, 6, 70], ['clothes', 3, 14, 24], ['workshop', 2, 12, 50]];
  const shops = new Map<PlaceKind, Vec2[]>(), trade = (at: Vec2): PlaceKind => { const l = TRADES.filter(([k, , most, gap]) => { const have = shops.get(k) ?? []; return have.length < most && !have.some(q => dist(q, at) < gap); }); if (!l.length) { rng.next(); return 'home'; } const k = rng.weighted(l, x => x[1])[0]; shops.set(k, [...(shops.get(k) ?? []), { x: at.x, z: at.z }]); return k; };
  const count = new Map<string, number>(), rank = { avenue: 0, street: 1, quay: 1, lane: 2, steps: 3, path: 4 };
  for (const e of [...edges].sort((x, y) => rank[x.kind] - rank[y.kind] || x.id - y.id)) {
    if (e.kind === 'path') continue; const a = nodes[e.a], b = nodes[e.b], len = dist(a, b), dir = Math.atan2(b.x - a.x, b.z - a.z);
    for (const side of [1, -1]) {
      let t = 1; while (t < len - 5) {
        const px = a.x + Math.sin(dir) * t, pz = a.z + Math.cos(dir) * t, q = quarter(quarterAt(px, pz)), k = q.build, floors = rng.int(...k.floors), w = Math.min(rng.range(...k.width), len - t), d0 = rng.range(...k.depth); let done = false;
        for (const [ws, ds] of [[1, 1], [0.8, 0.85], [0.65, 0.75]]) {
          const W = Math.max(6, w * ws), D = Math.max(6.5, d0 * ds); if (W > len - t) continue; const n = dir + (side * Math.PI) / 2, off = e.width / 2 + e.walk + 0.15 + D / 2, m = t + W / 2;
          const r = { x: a.x + Math.sin(dir) * m + Math.sin(n) * off, z: a.z + Math.cos(dir) * m + Math.cos(n) * off, yaw: n + Math.PI, w: W, d: D };
          if (!clear(r, 0.05)) continue; const shop = rng.chance(e.kind === 'lane' || e.kind === 'steps' ? k.shops * 0.4 : k.shops), bd = raise(r, ws < 1 ? Math.min(floors, 4) : floors, 3.1, k.style, e.street, shop ? trade(r) : 'home');
          /* Odd numbers on one side of a street, even ones on the other, in Korea as in France. */ const row = `${e.street}/${side}`, nth = (count.get(row) ?? 0) + 1; count.set(row, nth); bd.number = side > 0 ? nth * 2 - 1 : nth * 2; t += W + k.gap * rng.range(0.6, 1.4) + 0.06; done = true; break;
        }
        if (!done) t += 2.5;
      }
    }
  }
  /** Carriageways lie a kerb lower than the pavement beside them. */
  const sunk = (x: number, z: number) => { let k = 0; for (const e of roads.at(x, z)) if (e.walk) k = Math.max(k, 1 - smooth(-0.04, 0.04, toSegment({ x, z }, nodes[e.a], nodes[e.b]).d - e.width / 2)); return k * KERB; };
  const on = (x: number, z: number) => { for (const b of stand.at(x, z)) { const l = toLocal(b, x, z); if (Math.abs(l.x) < b.w / 2 && Math.abs(l.z) < b.d / 2) return b; } return null; };
  const shore = (x: number, z: number) => sea ? smooth(sea.southOf - 5, sea.southOf + 1, z) : 0;
  return {
    id: brief.id, lang: brief.lang, seed, brief: { ...brief, streets }, land, yards: kept, nodes, edges, buildings, places, doors, quarterAt,
    heightAt(x, z) { const b = on(x, z); if (b) return b.baseY; let y = land(x, z); if (offStreet(x, z) <= 0.3) return y - sunk(x, z); if (river) y -= (1 - smooth(river.width / 2 - 1, river.width / 2 + 3, toRiver(x, z))) * (y - river.level + 2.2); if (sea) y += (sea.level - 3 - y) * shore(x, z); return y; },
    waterAt(x, z) { if (offStreet(x, z) <= 0.3) return null; if (river && toRiver(x, z) < river.width / 2) return river; return sea && z > sea.southOf ? sea : null; },
  };
}
