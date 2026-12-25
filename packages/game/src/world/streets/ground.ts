import * as THREE from 'three/webgpu';
import { clamp, dist, lerp, toLocal, toSegment, type CityPlan, type StreetEdge, type Vec2, type ViewContext } from '../../core';
import { MeshMaker } from '../../engine/mesh';
import { blocks128, quarters } from './block';
import { off } from './dress';
import { pavingMaterial } from './kit';
import { KERB } from './plan';

type P3 = [number, number, number];
/** Block length, block width, joint, variety: read by the paving shader. */
const LAY = { asphalt: [900, 900, 0, 0], blocks: [0.22, 0.11, 0.3, 0.2], slabs: [0.6, 0.4, 0.3, 0.1], cobbles: [0.17, 0.12, 0.5, 0.36], setts: [0.36, 0.22, 0.42, 0.22], concrete: [2.6, 2.6, 0.3, 0.05], earth: [900, 900, 0, 0], paint: [900, 900, 0, 0] } as const;
interface Ends { /** Where the kerb line and the outer line of each side start and stop, along the edge. Index: [side][start|end]. */ kerb: [[number, number], [number, number]]; out: [[number, number], [number, number]] }

/** Meets kerbs and pavements of neighbouring streets at true corners, whatever their widths and angles. */
export function corners(plan: CityPlan): { ends: Ends[]; rings: Vec2[][] } {
  const ends: Ends[] = plan.edges.map(e => { const l = dist(plan.nodes[e.a], plan.nodes[e.b]); return { kerb: [[0, l], [0, l]], out: [[0, l], [0, l]] }; }), rings: Vec2[][] = [];
  /** Open ground before a landmark ends at the pavement; the street runs on past it. */
  const court = (e: StreetEdge) => e.kind === 'path' && plan.nodes[e.a].edges.length === 1 && e.width >= 3 && !plan.brief.streets.some(s => s.id === e.street && s.kind === 'path');
  for (const e of plan.edges) if (court(e)) { const n = plan.nodes[e.b], l = dist(plan.nodes[e.a], n), ux = (plan.nodes[e.a].x - n.x) / l, uz = (plan.nodes[e.a].z - n.z) / l; let gap = 0; for (const id of n.edges) { const o = plan.edges[id]; if (o === e || court(o)) continue; const m = plan.nodes[o.a === n.id ? o.b : o.a], k = dist(m, n), sin = Math.abs((ux * (m.z - n.z) - uz * (m.x - n.x)) / k); gap = Math.max(gap, (o.width / 2 + o.walk) / Math.max(0.5, sin)); } const t = l - Math.min(l * 0.7, gap) + 0.02; ends[e.id] = { kerb: [[0, t], [0, t]], out: [[0, t], [0, t]] }; }
  for (const n of plan.nodes) {
    const arms = n.edges.filter(id => !court(plan.edges[id]) || n.edges.length === 1).map(id => { const e = plan.edges[id], o = plan.nodes[e.a === n.id ? e.b : e.a], l = dist(n, o); return { e, l, dx: (o.x - n.x) / l, dz: (o.z - n.z) / l, a: Math.atan2(o.z - n.z, o.x - n.x) }; }).sort((p, q) => p.a - q.a), ring: Vec2[] = [];
    arms.forEach((p, i) => {
      const q = arms[(i + 1) % arms.length], one = arms.length === 1;
      // p's far side (left of travel out, +) meets q's near side (-). Offset direction at +o is (-dz, dx).
      const meet = (op: number, oq: number): [number, number] => { const k = p.dx * q.dz - p.dz * q.dx; if (one || Math.abs(k) < 0.08) return [0, 0]; const px = n.x - p.dz * op, pz = n.z + p.dx * op, qx = n.x + q.dz * oq, qz = n.z - q.dx * oq, tp = ((qx - px) * q.dz - (qz - pz) * q.dx) / k, tq = ((qx - px) * p.dz - (qz - pz) * p.dx) / k; return [clamp(tp, -8, p.l * 0.48), clamp(tq, -8, q.l * 0.48)]; };
      const kb = meet(p.e.width / 2, q.e.width / 2), ot = meet(p.e.width / 2 + p.e.walk, q.e.width / 2 + q.e.walk);
      const set = (arm: typeof p, plus: boolean, t: number, u: number) => { const start = arm.e.a === n.id, side = plus === start ? 1 : 0, E = ends[arm.e.id]; E.kerb[side][start ? 0 : 1] = start ? t : arm.l - t; E.out[side][start ? 0 : 1] = start ? u : arm.l - u; };
      if (!court(p.e)) { set(p, true, kb[0], ot[0]); set(q, false, kb[1], ot[1]); } const h = p.e.width / 2, g = q.e.width / 2;
      ring.push({ x: n.x + p.dx * kb[0] - p.dz * h, z: n.z + p.dz * kb[0] + p.dx * h }); if (one || Math.abs(kb[0]) + Math.abs(kb[1]) < 1e-6) ring.push({ x: n.x + q.dx * kb[1] + q.dz * g, z: n.z + q.dz * kb[1] - q.dx * g });
    }); rings.push(ring);
  }
  return { ends, rings };
}

export function ground(v: ViewContext): void {
  const { sim } = v, { plan } = sim, look = v.service('look'), ko = plan.lang === 'ko', col = look.color.bind(look), river = plan.brief.waters.find(w => w.kind === 'river'), sea = plan.brief.waters.find(w => w.kind === 'sea'), paving = pavingMaterial(), { ends, rings } = corners(plan), B = plan.brief.bounds, squares = [...plan.buildings.values()].filter(b => !b.number && !/temple|ruin|lighthouse/.test(b.style));
  const inRiver = (x: number, z: number, m = 0) => { if (river?.kind !== 'river') return false; for (let i = 1; i < river.points.length; i++) if (toSegment({ x, z }, river.points[i - 1], river.points[i]).d < river.width / 2 + m) return true; return false; };
  const near = new Map<string, typeof plan.edges>(); for (const e of plan.edges) { const a = plan.nodes[e.a], b = plan.nodes[e.b], k = `${Math.floor((a.x + b.x) / 128)},${Math.floor((a.z + b.z) / 128)}`, l = near.get(k); if (l) l.push(e); else near.set(k, [e]); }
  const road = (e: StreetEdge): [number, readonly number[]] => e.street === 'hakgyogil' ? [0x9c5148, LAY.asphalt] : e.kind === 'avenue' ? [0x64676b, LAY.asphalt] : e.kind === 'path' ? (e.width > 3 ? [ko ? 0xbdb3a4 : 0xc6baa2, LAY.slabs] : [0xb39d78, LAY.earth]) : ko ? (e.kind === 'steps' ? [0xb3aea2, LAY.concrete] : e.quarter === 'seongan' ? [0xa79f90, LAY.setts] : e.kind === 'lane' ? [0x9b978d, LAY.concrete] : [0x74767a, LAY.asphalt]) : e.kind === 'quay' ? [0xa89c86, LAY.setts] : e.quarter === 'vieilleville' || e.quarter === 'halles' || e.quarter === 'tanneurs' ? [0x9d917f, LAY.cobbles] : e.kind === 'lane' || e.kind === 'steps' ? [0xa79c88, LAY.setts] : [0x83817d, LAY.asphalt];
  const walk = (e: StreetEdge): [number, readonly number[]] => ko ? (e.kind === 'avenue' ? [0xb9aea3, LAY.blocks] : e.kind === 'quay' ? [0xbdb7a9, LAY.slabs] : [0xb5b1a6, LAY.blocks]) : e.kind === 'avenue' ? [0xc3b9a6, LAY.slabs] : [0xb8ae9b, e.quarter === 'bellevue' || e.quarter === 'gare' ? LAY.slabs : LAY.setts];

  blocks128(v, 'ground', 6, function* (c) { const m = new MeshMaker(); for (const q of quarters(c)) { yield* square(q, m); yield; } const o = m.build(paving); if (!o) return []; o.castShadow = false; return [o]; });
  function* square(c: { x0: number; z0: number }, m: MeshMaker): Generator<void> {
    if (c.x0 > B.x1 + 260 || c.z0 > B.z1 + 260 || c.x0 + 64 < B.x0 - 200 || c.z0 + 64 < B.z0 - 200) return;
    const here = (p: Vec2) => p.x >= c.x0 && p.x < c.x0 + 64 && p.z >= c.z0 && p.z < c.z0 + 64;
    const q3 = (a: P3, b: P3, d: P3, e: P3, k: number, lay: readonly number[], uv: number[][]) => { m.quad(a, b, d, e, k, [0, 0, 1, 1], lay as number[]); const n = m.u.length - 8; uv.forEach((p, i) => { m.u[n + i * 2] = p[0]; m.u[n + i * 2 + 1] = p[1]; }); };
    // Open land, sunk a little below streets and floors
    const by = [...plan.buildings.values()].filter(b => Math.abs(b.x - c.x0 - 32) < 75 && Math.abs(b.z - c.z0 - 32) < 75), beside = (x: number, z: number, r: number) => by.find(b => { const l = toLocal(b, x, z); return Math.abs(l.x) < b.w / 2 + r && Math.abs(l.z) < b.d / 2 + r; }), sq = squares.filter(b => Math.abs(b.x - c.x0 - 32) < 110 && Math.abs(b.z - c.z0 - 32) < 110);
    const N = 26, s = 64 / N, H: number[][] = [], K: number[][] = [], L: (readonly number[])[][] = [], plaza = (x: number, z: number) => dist({ x, z }, plan.brief.arrival) < 17 || sq.some(b => { const l = toLocal(b, x, z); return Math.abs(l.x) < b.w / 2 + 6 && l.z > 0 && l.z < b.d / 2 + 30; });
    for (let i = 0; i <= N; i++) { if (i % 6 === 5) yield; H.push([]); K.push([]); L.push([]); for (let j = 0; j <= N; j++) {
      const x = c.x0 + i * s, z = c.z0 + j * s, o = off(plan, x, z), wet = inRiver(x, z, 1), square = o < 24 && plaza(x, z), q = plan.quarterAt(x, z), wild = ['solgogae', 'cote', 'saintloup', 'saeteo', 'bellevue'].includes(q); let y = plan.heightAt(x, z); if (wet) y = -2; else if (o < 0.3) y = plan.land(x, z) - KERB - 0.06; const b = beside(x, z, 0.4); if (b) y = Math.min(y, b.baseY - 0.2);
      H[i].push(y); K[i].push(wet ? col('mud') : square ? (ko ? 0xc3bcae : 0xcabfa8) : q === 'gaetbeol' ? col(y < 4 ? 'mud' : 'dry') : o > 26 || wild ? col('grass') : ko ? 0xa9a597 : 0xb3a78e); L[i].push(square ? LAY.slabs : LAY.earth);
    } }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = c.x0 + i * s, z = c.z0 + j * s, l = L[i][j]; q3([x, H[i][j + 1], z + s], [x + s, H[i + 1][j + 1], z + s], [x + s, H[i + 1][j], z], [x, H[i][j], z], K[i][j], l, [[x, z + s], [x + s, z + s], [x + s, z], [x, z]]); }
    yield; // Junctions
    for (const n of plan.nodes) { if (!here(n) || !n.edges.length || rings[n.id].length < 3 || (n.edges.length === 1 && plan.edges[n.edges[0]].kind === 'path')) continue; const best = n.edges.map(i => plan.edges[i]).sort((p, q) => Number(p.kind === 'path') - Number(q.kind === 'path') || q.width - p.width)[0], [k, lay] = road(best), dy = (best.walk ? -KERB : 0) + 0.012, ring = rings[n.id], y = plan.land(n.x, n.z) + dy, A = (p: Vec2): P3 => [p.x, plan.land(p.x, p.z) + dy, p.z]; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; q3([n.x, y, n.z], A(q), A(p), A(p), k, lay, [[n.x, n.z], [q.x, q.z], [p.x, p.z], [p.x, p.z]]); }); }
    // Streets belong to the square that holds their middle
    const cx = Math.floor((c.x0 + 32) / 64), cz = Math.floor((c.z0 + 32) / 64); for (const e of near.get(`${cx},${cz}`) ?? []) { yield;
      const a = plan.nodes[e.a], b = plan.nodes[e.b], len = dist(a, b), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len, h = e.width / 2, E = ends[e.id], sink = e.walk ? KERB : 0, [rk, rl] = road(e), [wk, wl] = walk(e);
      const P = (t: number, o: number, up: number): P3 => { const x = a.x + dx * t - dz * o, z = a.z + dz * t + dx * o; return [x, plan.land(x, z) + up, z]; }, U = (t: number, o: number) => [o + 40, t];
      const strip = (t0: number, t1: number, o0: number, o1: number, up: number, k: number, lay: readonly number[] = LAY.paint) => q3(P(t0, o0, up), P(t0, o1, up), P(t1, o1, up), P(t1, o0, up), k, lay, [U(t0, o0), U(t0, o1), U(t1, o1), U(t1, o0)]);
      const kl = E.kerb[0], kr = E.kerb[1], up = 0.012 - sink, n = Math.max(1, Math.ceil(len / 3)), T = (r: [number, number], i: number) => lerp(r[0], r[1], i / n);
      if (e.kind === 'steps') { const r = Math.max(2, Math.round(len / 0.42)); for (let i = 0; i < r; i++) { const t0 = (i / r) * len, t1 = ((i + 1) / r) * len, y0 = plan.land(a.x + dx * t0, a.z + dz * t0), y1 = plan.land(a.x + dx * t1, a.z + dz * t1), y = (y0 + y1) / 2 + 0.03, next = y + (y1 - y0), f = (t: number, o: number, y: number): P3 => [a.x + dx * t - dz * o, y, a.z + dz * t + dx * o], tone = i % 2 ? rk : 0xa9a498; q3(f(t0, -h, y), f(t0, h, y), f(t1, h, y), f(t1, -h, y), tone, rl, [U(t0, -h), U(t0, h), U(t1, h), U(t1, -h)]); const [lo, hi] = next > y ? [y, next] : [next, y], fwd = next > y; q3(f(t1, fwd ? -h : h, lo), f(t1, fwd ? h : -h, lo), f(t1, fwd ? h : -h, hi), f(t1, fwd ? -h : h, hi), 0x8f8a7e, LAY.paint, [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
      else for (let i = 0; i < n; i++) q3(P(T(kl, i), -h, up), P(T(kr, i), h, up), P(T(kr, i + 1), h, up), P(T(kl, i + 1), -h, up), rk, rl, [U(T(kl, i), -h), U(T(kr, i), h), U(T(kr, i + 1), h), U(T(kl, i + 1), -h)]);
      for (const sd of [0, 1]) {
        const sg = sd ? 1 : -1, K0 = E.kerb[sd], O0 = E.out[sd], w = h + e.walk + 0.17, wide = ko ? 0.14 : 0.24;
        for (let i = 0; i < n; i++) {
          const k0 = T(K0, i), k1 = T(K0, i + 1), o0 = T(O0, i), o1 = T(O0, i + 1), top = 0.012, face = (p: P3, q: P3, r: P3, s2: P3, k: number, lay: readonly number[], uv: number[][]) => (sd ? q3(p, q, r, s2, k, lay, uv) : q3(q, p, s2, r, k, lay, [uv[1], uv[0], uv[3], uv[2]]));
          if (e.walk) { const m0 = lerp(k0, o0, wide / e.walk), m1 = lerp(k1, o1, wide / e.walk); face(P(m0, sg * (h + wide), top), P(o0, sg * w, top), P(o1, sg * w, top), P(m1, sg * (h + wide), top), wk, wl, [U(m0, h), U(o0, w), U(o1, w), U(m1, h)]); face(P(k0, sg * h, top), P(m0, sg * (h + wide), top), P(m1, sg * (h + wide), top), P(k1, sg * h, top), ko ? 0xcfcbc0 : 0xd8cfbd, LAY.paint, [U(k0, 0), U(m0, 1), U(m1, 1), U(k1, 0)]); face(P(k0, sg * h, up), P(k0, sg * h, top), P(k1, sg * h, top), P(k1, sg * h, up), ko ? 0xaaa69b : 0xb8ad99, LAY.paint, [U(k0, 0), U(k0, 1), U(k1, 1), U(k1, 0)]); }
          const mid = P((o0 + o1) / 2, sg * w, 0), over = inRiver(mid[0], mid[2], 2), dn = over ? 1.1 : 0.5, tp = e.walk ? top : up; face(P(o0, sg * w, tp), P(o0, sg * w, tp - dn), P(o1, sg * w, tp - dn), P(o1, sg * w, tp), 0xa79d8b, LAY.setts, [[0, 0], [dn, 0], [dn, 3], [0, 3]]);
          if (over) { const r = P((o0 + o1) / 2, sg * (w - 0.12), 0), yaw = Math.atan2(dx, dz), L2 = Math.abs(o1 - o0) + 0.05; if (ko) { m.box(r[0], r[1] + 0.85, r[2], 0.1, 0.1, L2, yaw, 0x5f8f86, true); for (let j = 0; j < 3; j++) { const p = P(lerp(o0, o1, (j + 0.5) / 3), sg * (w - 0.12), 0); m.box(p[0], p[1], p[2], 0.08, 0.9, 0.08, yaw, 0x5f8f86); } } else { m.box(r[0], r[1], r[2], 0.32, 0.85, L2, yaw, 0xcabfa1).box(r[0], r[1] + 0.85, r[2], 0.42, 0.12, L2, yaw, 0xd9cfb6, true); } }
        }
      }
      paint(e, len, h, up + 0.008, strip, P);
    }
  }
  /** Lines, zebras, and the yellow guiding strips on Korean pavements. */
  function paint(e: StreetEdge, len: number, h: number, up: number, strip: (t0: number, t1: number, o0: number, o1: number, up: number, k: number, lay?: readonly number[]) => void, _P: unknown): void {
    if (!e.walk || (e.kind !== 'avenue' && e.kind !== 'street')) return; const E = ends[e.id], t0 = Math.max(...E.kerb.map(k => k[0]), 0) + 0.7, t1 = Math.min(...E.kerb.map(k => k[1]), len) - 0.7, crosses: [number, number][] = [], old = !ko && ['vieilleville', 'tanneurs'].includes(e.quarter);
    if (t1 - t0 > 14 && !old) for (const [n, t, d] of [[e.a, t0, 1], [e.b, t1, -1]]) if (plan.nodes[n].edges.filter(i => plan.edges[i].walk).length >= 3) crosses.push([t, d]);
    const L = 3.2, from = t0 + (crosses.some(c => c[1] === 1) ? L + 1.6 : 0), to = t1 - (crosses.some(c => c[1] === -1) ? L + 1.6 : 0), long = (a: number, b: number, o0: number, o1: number, k: number, gap = 0, dash = 6) => { for (let t = a; t < b - 0.2; t += dash + gap) for (let u = t; u < Math.min(b, t + dash); u += 3) strip(u, Math.min(b, t + dash, u + 3), o0, o1, up, k); };
    for (const [t, d] of crosses) { const a = d > 0 ? t : t - L; for (let o = -h + 0.45; o < h - 0.5; o += ko ? 0.95 : 1) strip(a, a + L, o, o + (ko ? 0.52 : 0.5), up, 0xf0eee6); if (ko) { const s = d > 0 ? a + L + 1 : a - 1.35; strip(s, s + 0.35, d > 0 ? -h + 0.2 : 0.2, d > 0 ? -0.2 : h - 0.2, up, 0xf0eee6); for (const sd of [-1, 1]) strip(a + 0.2, a + L - 0.2, sd > 0 ? h + 0.2 : -h - 0.8, sd > 0 ? h + 0.8 : -h - 0.2, 0.02, 0xe3b02f, [0.3, 0.3, 0.45, 0.08]); } }
    if (from > to - 6) return;
    if (ko) { if (e.kind === 'avenue') { for (const o of [-0.2, 0.08]) long(from, to, o, o + 0.12, 0xe2ae2c); for (const sd of [-1, 1]) { long(from, to, sd * (h - 0.35) - 0.05, sd * (h - 0.35) + 0.05, 0xe9e6dc); long(from, to, sd * (h + 1.62) - 0.15, sd * (h + 1.62) + 0.15, 0xe3b02f); } } else if (e.width >= 7) long(from, to, -0.06, 0.06, 0xe2ae2c, 3, 3); }
    else if (e.kind === 'avenue') { long(from, to, -0.06, 0.06, 0xefece2, 4.5, 3); for (const sd of [-1, 1]) long(from, to, sd * (h - 1.9) - 0.05, sd * (h - 1.9) + 0.05, 0xefece2, 0.9, 0.6); } else if (e.width >= 8 && !old) long(from, to, -0.05, 0.05, 0xefece2, 4.5, 3);
  }
  if (sea?.kind === 'sea') { const m = new THREE.Mesh(new THREE.PlaneGeometry(2600, 1300), look.material('water', { color: col('sea') })); m.rotation.x = -Math.PI / 2; m.position.set(0, sea.level, sea.southOf + 645); m.receiveShadow = true; v.scene.add(m); }
  if (river?.kind === 'river') { const m = new MeshMaker(), P = river.points, side = (i: number, k: number) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = dist(a, b), w = river.width / 2 + 3; return [P[i].x + ((b.z - a.z) / l) * k * w, river.level, P[i].z - ((b.x - a.x) / l) * k * w]; }; for (let i = 1; i < P.length; i++) m.quad(side(i - 1, -1), side(i - 1, 1), side(i, 1), side(i, -1), 0xffffff); const w = m.build(look.material('water', { color: col('river') }), false); if (w) v.scene.add(w); }
}
