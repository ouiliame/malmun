import { clamp, dist, Rng, toLocal, toWorld, type Building, type CityPlan, type Solid, type StreetEdge, type Vec2 } from '../../core';
import { frontOf, spot } from './fronts';

export type PropKind =
  | 'pole' | 'lampKo' | 'bagsKo' | 'scooter' | 'crate' | 'basin' | 'parasol' | 'stool' | 'tableKo' | 'fishbox' | 'vending' | 'donate' | 'jars' | 'potsKo' | 'barber' | 'puff' | 'stallKo' | 'cone' | 'nets' | 'buoys' | 'peppers' | 'laundry' | 'shelter'
  | 'lampFr' | 'bollard' | 'bench' | 'column' | 'kiosk' | 'planter' | 'chair' | 'table' | 'easel' | 'buckets' | 'binFr' | 'letterbox' | 'stallFr' | 'barrel' | 'fountain' | 'grate' | 'racks'
  | 'bike' | 'ginkgo' | 'cherry' | 'pine' | 'persimmon' | 'plane' | 'poplar' | 'lime' | 'vine' | 'bush' | 'reed' | 'cat';
export interface Prop { kind: PropKind; x: number; y: number; z: number; yaw: number; s: number; tint: number }
export interface Dress { props: Prop[]; /** Overhead lines, end to end. */ wires: [number, number, number, number, number, number][]; solids: Solid[]; /** Market stalls: solid only while they stand. */ stalls: Solid[]; seats: { x: number; y: number; z: number; yaw: number }[]; roosts: { x: number; y: number; z: number; r: number }[] }
/** Traders pack up. Hours at which each thing is out in the street, by city. */
const OUT: Partial<Record<PropKind, [[number, number], [number, number]]>> = { stallKo: [[4, 20], [4, 20]], stallFr: [[7, 19], [7, 14]], parasol: [[5, 20], [8, 20]], crate: [[8, 21], [8, 19.5]], basin: [[4, 20], [4, 20]], buckets: [[9, 20], [8.5, 19]], easel: [[8, 22], [8, 22]], table: [[8, 23], [8, 23]], chair: [[8, 23], [8, 23]], stool: [[9, 26], [9, 26]], tableKo: [[9, 26], [9, 26]], puff: [[11, 26], [11, 26]], peppers: [[8, 18], [8, 18]] };
export const isOut = (kind: PropKind, hour: number, ko: boolean): boolean => { const o = OUT[kind]?.[ko ? 0 : 1]; return !o || (hour >= o[0] && hour < o[1]) || hour + 24 < o[1]; };
/** Footprint of the solid ones: half width, half depth, height. */
const SOLID: Partial<Record<PropKind, [number, number, number]>> = { pole: [0.14, 0.14, 8], lampKo: [0.08, 0.08, 7], lampFr: [0.1, 0.1, 4], vending: [0.48, 0.38, 1.9], donate: [0.45, 0.4, 1.6], stallKo: [1.05, 0.55, 1], stallFr: [1.15, 0.6, 1], column: [0.62, 0.62, 3.4], kiosk: [1.35, 1, 2.8], fountain: [0.75, 0.75, 1.2], bench: [0.85, 0.24, 0.45], letterbox: [0.28, 0.22, 1.4], ginkgo: [0.14, 0.14, 3], cherry: [0.16, 0.16, 3], pine: [0.16, 0.16, 3], plane: [0.2, 0.2, 3], poplar: [0.18, 0.18, 3], lime: [0.15, 0.15, 3], persimmon: [0.13, 0.13, 3], barrel: [0.32, 0.32, 1.05], shelter: [1.6, 0.12, 2.3] };
const FRUIT = [0xd9482b, 0xe98a2a, 0x7fa23c, 0xe7c23d, 0x8c2f3a, 0xb6c65a], CLOTH = [0xc23b2e, 0x2f66a0, 0xe3b23a, 0x2f7f5c, 0xe8e2d2, 0xd9743a], BLOOM = [0xd8405a, 0xf0c94a, 0xe9e4ee, 0x9a5fb0, 0xe8823e];

/** Where everything that isn't a building stands. Hand rules for each trade and quarter; the same seed always dresses the city the same way. */
const dressed = new WeakMap<CityPlan, Dress>();
/** Worked out once for each plan: the streets, the light and the birds all ask. */
export function makeDress(plan: CityPlan): Dress { let d = dressed.get(plan); if (!d) dressed.set(plan, (d = dress(plan))); return d; }
function dress(plan: CityPlan): Dress {
  const ko = plan.lang === 'ko', R = Rng.of(`${plan.seed}/${plan.id}/dress`), props: Prop[] = [], wires: Dress['wires'] = [], solids: Solid[] = [], stalls: Solid[] = [], seats: Dress['seats'] = [], roosts: Dress['roosts'] = [], B = plan.brief.bounds;
  const cell = new Map<string, Building[]>(), key = (x: number, z: number) => `${Math.floor(x / 32)},${Math.floor(z / 32)}`; for (const b of plan.buildings.values()) { const r = Math.hypot(b.w, b.d) / 2 + 3; for (let i = Math.floor((b.x - r) / 32); i <= Math.floor((b.x + r) / 32); i++) for (let j = Math.floor((b.z - r) / 32); j <= Math.floor((b.z + r) / 32); j++) { const k = `${i},${j}`, l = cell.get(k); if (l) l.push(b); else cell.set(k, [b]); } }
  const inHouse = (x: number, z: number, m: number) => plan.yards?.some(y => { const l = toLocal(y, x, z); return Math.abs(l.x) < y.w / 2 + m && Math.abs(l.z) < y.d / 2 + m; }) || (cell.get(key(x, z)) ?? []).some(b => { const l = toLocal(b, x, z); return Math.abs(l.x) < b.w / 2 + m && Math.abs(l.z) < b.d / 2 + m; });
  /** Clear of front doors, so nobody walks out into a crate. */
  const atDoor = (x: number, z: number) => (cell.get(key(x, z)) ?? []).some(b => frontOf(plan, b).doors.some(([dx, w]) => { const l = toLocal(b, x, z); return Math.abs(l.x - dx) < w / 2 + 0.55 && l.z > b.d / 2 - 0.2 && l.z < b.d / 2 + 2.4; }));
  const put = (kind: PropKind, x: number, z: number, yaw: number, tint = 0xffffff, s = 1, y = plan.heightAt(x, z)) => { props.push({ kind, x, y, z, yaw, s, tint }); const q = SOLID[kind]; if (q) (kind === 'stallKo' || kind === 'stallFr' ? stalls : solids).push({ shape: 'box', x, z, hx: q[0] * s, hz: q[1] * s, yaw, y0: y - 0.3, y1: y + q[2] * s }); if (kind === 'bench') seats.push({ x, y, z, yaw }); };
  const wet = (x: number, z: number) => plan.waterAt(x, z) !== null || plan.land(x, z) - plan.heightAt(x, z) > 0.5;

  // ---------- Along the streets ----------
  let turn = 0;
  for (const e of plan.edges) {
    const a = plan.nodes[e.a], b = plan.nodes[e.b], len = dist(a, b), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len, yaw = Math.atan2(dx, dz), h = e.width / 2, q = e.quarter;
    /** t along, o across from the middle. */ const P = (t: number, o: number): Vec2 => ({ x: a.x + dx * t - dz * o, z: a.z + dz * t + dx * o }), clearEnds = h + 6;
    const every = (step: number, start: number, fn: (t: number, sd: number, i: number) => void) => { let i = 0; for (let t = clearEnds + start; t < len - clearEnds; t += step) fn(t, i % 2 ? 1 : -1, i++); };
    const kerb = (t: number, sd: number, kind: PropKind, inset = 0.32, tint?: number, s?: number) => { const p = P(t, sd * (h + inset)); if (wet(p.x, p.z) || (SOLID[kind] && atDoor(p.x, p.z))) return false; put(kind, p.x, p.z, yaw + (sd > 0 ? Math.PI / 2 : -Math.PI / 2), tint, s); return true; };
    turn++;
    if (ko) {
      if (e.kind === 'avenue') { every(26, 3, (t, sd) => { kerb(t, sd, 'lampKo'); }); every(9, 7, (t, sd, i) => { for (const s of [1, -1]) if (i % 3 !== 2) kerb(t, s, 'ginkgo', 0.45, 0xffffff, R.range(0.85, 1.12)); if (i % 7 === 4) kerb(t + 4, sd, R.chance(0.5) ? 'vending' : 'bench', 0.5); }); }
      else if (e.street === 'cheonbyeongil') every(9, 2, (t, _sd, i) => { kerb(t, 1, 'cherry', 0.5, 0xffffff, R.range(0.9, 1.2)); if (i % 3 === 1) kerb(t + 4, 1, 'bench', 0.55); if (i % 3 === 2) kerb(t + 4, -1, 'lampKo', 0.3); });
      else if (e.kind === 'quay') every(15, 2, (t, _s, i) => { kerb(t, i % 2 ? 1 : -1, 'lampKo'); kerb(t + 6, 1, i % 3 === 0 ? 'nets' : i % 3 === 1 ? 'buoys' : 'fishbox', 0.7, R.pick(CLOTH)); if (i % 4 === 0) kerb(t + 9, -1, 'bench', 0.5); });
      else if (e.kind !== 'path') {
        // Poles with their wires on one side, the way Korean back streets are drawn against the sky
        const sd = turn % 2 ? 1 : -1, off = e.walk ? h + 0.28 : h - 0.22, tops: number[][] = [];
        for (let t = Math.min(7, len * 0.3); t < len - 4; t += R.range(22, 29)) { const p = P(t, sd * off); if (atDoor(p.x, p.z) || wet(p.x, p.z)) continue; const y = plan.heightAt(p.x, p.z); put('pole', p.x, p.z, yaw, 0xffffff, 1, y); tops.push([p.x, y + 8.1, p.z]); if (R.chance(0.42)) { const g = P(t + 1.1, sd * (off - 0.1)); if (!atDoor(g.x, g.z)) put('bagsKo', g.x, g.z, R.range(0, 6)); } if (R.chance(0.14)) { const g = P(t - 1.3, sd * off); if (!atDoor(g.x, g.z)) put('donate', g.x, g.z, yaw - (sd * Math.PI) / 2); } }
        for (let i = 1; i < tops.length; i++) for (const [o, d] of [[0.55, 0], [0, 0.05], [-0.55, 0], [0.15, -1.1], [-0.1, -1.35]]) wires.push([tops[i - 1][0] - dz * o, tops[i - 1][1] + d, tops[i - 1][2] + dx * o, tops[i][0] - dz * o, tops[i][1] + d, tops[i][2] + dx * o]);
        for (const p of tops) { const near = [...plan.buildings.values()].filter(b => dist(b, { x: p[0], z: p[2] }) < 15).slice(0, 3); for (const b of near) { const f = spot(b, 0, Math.min(6.2, b.floors * b.floorH - 0.3), b.d / 2); wires.push([p[0], p[1] - 0.8, p[2], f.x, f.y, f.z]); } }
      }
      if (q === 'naru' && (e.kind === 'street' || e.kind === 'lane')) { const st = e.kind === 'street' ? 3.1 : 5; for (let t = h + 10; t < len - h - 10; t += st) for (const sd of [1, -1]) { if (!R.chance(e.kind === 'street' ? 0.72 : 0.4)) continue; const o = e.walk ? h - 0.75 : h - 0.62, p = P(t, sd * o); if (atDoor(p.x, p.z) && !e.walk) continue; if (e.kind === 'street') { put('stallKo', p.x, p.z, yaw + (sd > 0 ? -Math.PI / 2 : Math.PI / 2), R.pick(FRUIT)); if (R.chance(0.7)) { const u = P(t, sd * (o + 0.35)); put('parasol', u.x, u.z, R.range(0, 6), R.pick(CLOTH), 1.05); } } else put(R.pick(['basin', 'crate', 'fishbox'] as PropKind[]), p.x, p.z, yaw + Math.PI / 2, R.pick(FRUIT)); } }
    } else {
      if (e.kind === 'avenue') { every(24, 2, (t, sd) => { kerb(t, sd, 'lampFr', 0.34, 0xffffff, 1.35); }); every(9.5, 6, (t, _sd, i) => { for (const s of [1, -1]) { kerb(t, s, 'plane', 0.5, 0xffffff, R.range(0.9, 1.15)); const p = P(t, s * (h + 0.5)); put('grate', p.x, p.z, yaw); } if (i % 4 === 1) kerb(t + 4.6, 1, 'bench', 0.5); if (i % 5 === 2) kerb(t + 4.6, -1, 'binFr', 0.35); if (i % 6 === 3) kerb(t + 3.5, -1, 'letterbox', 0.35); if (i % 6 === 5) kerb(t + 4.6, 1, 'racks', 0.6); if (i % 9 === 4) kerb(t + 4.7, -1, 'column', 0.72); }); }
      else if (e.kind === 'quay') every(12, 1, (t, _s, i) => { const river = plan.waterAt(P(t, h + e.walk + 6).x, P(t, h + e.walk + 6).z) ? 1 : -1; kerb(t, river, i % 2 ? 'lampFr' : 'lime', 0.5, 0xffffff, i % 2 ? 1.1 : R.range(0.9, 1.15)); if (i % 3 === 1) kerb(t + 5, river, 'bench', 1.1); if (i % 5 === 3) kerb(t + 3, river, 'binFr', 0.4); });
      else if (e.walk) { every(21, 2, (t, sd) => { kerb(t, sd, 'lampFr', 0.22); }); if (e.width < 9) for (const sd of [1, -1]) for (let t = clearEnds; t < len - clearEnds; t += 2.6) if (q === 'vieilleville' || q === 'halles') { const p = P(t, sd * (h + 0.14)); if (!wet(p.x, p.z)) put('bollard', p.x, p.z, yaw); } if (R.chance(0.35) && len > 30) kerb(len / 2, 1, 'racks', 0.5); }
      else if (e.kind === 'lane') for (let t = 8; t < len - 5; t += 24) { const p = P(t, h - 0.25); if (!atDoor(p.x, p.z)) put('lampFr', p.x, p.z, yaw, 0xffffff, 0.92); }
      if (e.street === 'halles' && e.quarter === 'halles') for (let t = h + 7; t < len - h - 6; t += 3.4) { const p = P(t, -(h - 0.75)); put('stallFr', p.x, p.z, yaw + Math.PI / 2, R.pick(CLOTH)); }
    }
  }

  // ---------- In front of each door ----------
  for (const b of plan.buildings.values()) {
    const f = frontOf(plan, b), D = b.d / 2, k = f.shop.kind, steep = Math.abs(plan.heightAt(toWorld(b, -b.w / 2, D + 0.8).x, toWorld(b, -b.w / 2, D + 0.8).z) - plan.heightAt(toWorld(b, b.w / 2, D + 0.8).x, toWorld(b, b.w / 2, D + 0.8).z)) > 0.5;
    const out = (kind: PropKind, x: number, z: number, turn = 0, tint?: number, s?: number) => { const p = toWorld(b, x, D + z); if (inHouse(p.x, p.z, 0.02) || wet(p.x, p.z) || f.doors.some(([c, w]) => Math.abs(x - c) < w / 2 + 0.42)) return; put(kind, p.x, p.z, b.yaw + turn, tint, s); };
    const row = (kind: PropKind, z: number, step: number, max: number, tint: () => number) => { for (const [a, e] of f.windows) { let n = 0; for (let x = a + step / 2; x < e - step / 3 && n < max; x += step, n++) out(kind, x, z, R.range(-0.08, 0.08), tint()); } }, wide = f.windows.reduce((m, w) => (w[1] - w[0] > m[1] - m[0] ? w : m), [0, 0] as [number, number]), mid = (wide[0] + wide[1]) / 2, white = 0xffffff;
    if (f.open && b.number && !steep) {
      if (ko) {
        if (k === 'grocer' || k === 'market') row('crate', 0.42, 0.62, 6, () => R.pick(FRUIT)); else if (k === 'florist') row('buckets', 0.35, 0.55, 5, () => R.pick(BLOOM)); else if (k === 'hairdresser') out('barber', wide[0] - 0.05, 0.3);
        else if (k === 'bar' || k === 'restaurant') { if (R.chance(0.55)) out('puff', wide[1] - 0.3, 0.5, 0, R.pick(CLOTH)); if (k === 'bar' && wide[1] - wide[0] > 2) { out('tableKo', mid, 0.62, 0, white); for (const s of [-1, 1]) out('stool', mid + s * 0.62, 0.62, 0, R.pick([0xc23b2e, 0x2f66a0])); } if (R.chance(0.35)) out('scooter', wide[0] + 0.4, 0.55, Math.PI / 2 + 0.2, R.pick(CLOTH)); }
        else if (k === 'convenience') { out('parasol', mid, 0.75, 0, R.pick([0x2f66a0, 0x2f7f5c])); out('tableKo', mid, 0.75); for (const s of [-1, 1]) out('stool', mid + s * 0.62, 0.75, 0, 0x2f66a0); if (R.chance(0.6)) out('vending', wide[1] - 0.2, 0.42); } else if (k === 'hardware') { out('bagsKo', mid, 0.35); out('cone', mid + 0.8, 0.4); out('basin', mid - 0.8, 0.4, 0, 0xb23a2c); } else if (k === 'cafe' || k === 'bakery') { out('easel', wide[1] - 0.35, 0.45, 0.15); out('potsKo', wide[0] + 0.5, 0.25); }
      } else {
        if (k === 'cafe' || k === 'bar' || k === 'restaurant') { const n = k === 'restaurant' ? 1 : 3; for (const [a, e] of f.windows) { let i = 0; for (let x = a + 0.75; x < e - 0.6 && i < n; x += 1.75, i++) { out('table', x, 0.52); out('chair', x - 0.56, 0.5, Math.PI / 2, R.pick([0xb9352b, 0x2f6a56, 0xd9b45a])); out('chair', x + 0.56, 0.5, -Math.PI / 2, R.pick([0xb9352b, 0x2f6a56, 0xd9b45a])); } } out('easel', f.left + 0.1, 0.5, 0.2); if (k === 'bar') out('barrel', f.right - 0.3, 0.45); }
        else if (k === 'grocer') row('crate', 0.42, 0.62, 6, () => R.pick(FRUIT)); else if (k === 'florist') { row('buckets', 0.35, 0.55, 5, () => R.pick(BLOOM)); } else if (k === 'bakery') out('easel', wide[1] - 0.3, 0.5, -0.2); else if (k === 'books') row('crate', 0.4, 0.62, 2, () => R.pick([0xd8c8a0, 0x9c5a3a, 0x4d6a7c])); else if (R.chance(0.4)) for (const [a, e] of f.windows.slice(0, 1)) out('planter', (a + e) / 2, 0.3, 0, R.pick(BLOOM));
      }
    } else if (k === 'home' && b.number) {
      if (ko) { if (b.style === 'ko.hanok') { if (R.chance(0.5)) out('jars', b.w * 0.28, 0.3); if (R.chance(0.14)) { const p = toWorld(b, 0, -D - 2.6); if (!inHouse(p.x, p.z, 1.2)) put('persimmon', p.x, p.z, 0, white, R.range(0.8, 1)); } } else if (!steep && R.chance(0.6)) out('potsKo', -b.w * 0.24 + R.range(-0.4, 0.4), 0.24, 0, R.pick(BLOOM)); if (!steep && R.chance(0.12)) out('peppers', b.w * 0.2, 0.55); if (!steep && R.chance(0.13)) out('scooter', b.w * 0.25, 0.42, Math.PI / 2, R.pick(CLOTH)); if (R.chance(0.05)) out('cat', b.w * 0.3, 0.4, R.range(0, 6), R.pick([0xd98f4a, 0x6d6a66, 0xece6da])); }
      else { if (!steep && R.chance(0.35)) out('planter', b.w * 0.26, 0.24, 0, R.pick(BLOOM), 0.85); if (!steep && R.chance(0.18)) out('bike', -b.w * 0.2, 0.3, Math.PI / 2 + 0.06, R.pick(CLOTH)); if (R.chance(0.04)) out('cat', b.w * 0.3, 0.4, R.range(0, 6), R.pick([0xd98f4a, 0x4a4744, 0xece6da])); }
    }
    // Roofs you can see from the hill
    if (ko && b.floors < 7 && ['ko.concrete', 'ko.market'].includes(b.style)) { const top = b.baseY + b.floors * b.floorH; for (const [kind, x, z] of [['jars', b.w * 0.2, 0], ['laundry', 0, D * 0.35]] as [PropKind, number, number][]) if (R.chance(0.3)) { const p = toWorld(b, x, z); props.push({ kind, x: p.x, y: top, z: p.z, yaw: b.yaw, s: 1, tint: R.pick(CLOTH) }); } }
  }

  // ---------- Squares and corners ----------
  for (const b of plan.buildings.values()) {
    if (b.number) continue; const D = b.d / 2, at = (kind: PropKind, x: number, z: number, turn = 0, tint = 0xffffff, s = 1) => { const p = toWorld(b, x, D + z), t = off(plan, p.x, p.z); if (!inHouse(p.x, p.z, 0.4) && !atDoor(p.x, p.z) && t > 0.5 && !wet(p.x, p.z)) put(kind, p.x, p.z, b.yaw + turn, tint, s); }, st = b.style;
    if (['ko.station', 'fr.station', 'ko.civic', 'fr.civic', 'fr.church', 'ko.markethall', 'fr.markethall', 'ko.hospital', 'fr.hospital', 'ko.school', 'fr.school'].includes(st)) { const c = toWorld(b, 0, D + 7); const on = st === 'ko.station' ? 7 : st === 'ko.markethall' ? 4 : 0; roosts.push({ x: c.x, z: c.z, y: plan.heightAt(c.x, c.z), r: 6 }); for (const s of [-1, 1]) { at(ko ? 'ginkgo' : 'lime', s * b.w * 0.36, 5.5 + on); at('bench', s * b.w * 0.24, 3.2, 0); at(ko ? 'lampKo' : 'lampFr', s * b.w * 0.3, 8 + on * 0.6, 0, 0xffffff, ko ? 1 : 1.2); at(ko ? 'potsKo' : 'planter', s * b.w * 0.14, 1.1, 0, 0xd8405a); } at(ko ? 'vending' : 'racks', b.w * 0.42, 1); if (!ko) { at('kiosk', -b.w * 0.42, 6, 0.3); at('column', b.w * 0.18, 7.5); if (st !== 'fr.hospital') at('fountain', b.w * 0.26 + 3, 9.5); } else { at('shelter', -b.w * 0.4, 7); at('vending', b.w * 0.42 - 1.1, 1); } }
    if (st === 'fr.markethall' || st === 'ko.markethall') for (let x = -b.w / 2 + 2; x < b.w / 2 - 1; x += 3.2) at(ko ? 'stallKo' : 'stallFr', x, 2.6, 0, R.pick(ko ? FRUIT : CLOTH));
  }

  // ---------- Open ground ----------
  const hill = plan.brief.hills[0]; for (let x = B.x0 - 40; x < B.x1 + 40; x += 6.4) for (let z = B.z0 - 40; z < B.z1 + 40; z += 6.4) {
    const px = x + R.range(-2.8, 2.8), pz = z + R.range(-2.8, 2.8), k = R.next(), s = R.range(0.72, 1.3), out = px < B.x0 + 12 || px > B.x1 - 12 || pz < B.z0 + 12 || pz > B.z1 - 12, high = dist({ x: px, z: pz }, hill) < hill.r * 0.78, y = plan.heightAt(px, pz); if (y < 1.4 || off(plan, px, pz) < 2.6 || inHouse(px, pz, 2) || wet(px, pz)) continue; const q = plan.quarterAt(px, pz);
    if (q === 'gaetbeol' && !out) { if (k < 0.75) for (let i = 0; i < 3; i++) props.push({ kind: 'reed', x: px + i * 1.3 - 1, y, z: pz + (i % 2) * 1.4, yaw: k * 6 + i, s: s * 1.1, tint: 0xffffff }); continue; }
    if (k > (out ? 0.92 : high ? 0.72 : 0.3)) continue; const wild = ko ? (high || out ? (k < 0.08 ? 'cherry' : 'pine') : k < 0.12 ? 'persimmon' : k < 0.2 ? 'bush' : 'ginkgo') : high && !out ? 'vine' : q === 'bellevue' || k > 0.6 ? (k > 0.45 ? 'pine' : 'poplar') : k < 0.12 ? 'bush' : k < 0.2 ? 'lime' : 'poplar';
    if (wild === 'vine') for (let i = 0; i < 4; i++) props.push({ kind: 'vine', x: px + i * 1.5 - 2, y: plan.heightAt(px + i * 1.5 - 2, z), z, yaw: Math.PI / 2, s: 1, tint: 0xffffff }); else put(wild as PropKind, px, pz, k * 40, 0xffffff, s);
  }
  return { props, wires, solids, stalls, seats, roosts };
}
/** Metres from the edge of the nearest street, pavement included. */
const nearEdges = new WeakMap<CityPlan, Map<string, StreetEdge[]>>();
export function off(plan: CityPlan, x: number, z: number): number {
  let m = nearEdges.get(plan); if (!m) { nearEdges.set(plan, (m = new Map())); for (const e of plan.edges) { const a = plan.nodes[e.a], b = plan.nodes[e.b]; for (let i = Math.floor((Math.min(a.x, b.x) - 24) / 32); i <= Math.floor((Math.max(a.x, b.x) + 24) / 32); i++) for (let j = Math.floor((Math.min(a.z, b.z) - 24) / 32); j <= Math.floor((Math.max(a.z, b.z) + 24) / 32); j++) { const k = `${i},${j}`, l = m.get(k); if (l) l.push(e); else m.set(k, [e]); } } }
  let d = 24; for (const e of m.get(`${Math.floor(x / 32)},${Math.floor(z / 32)}`) ?? []) { const a = plan.nodes[e.a], b = plan.nodes[e.b], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)); d = Math.min(d, Math.hypot(x - a.x - dx * t, z - a.z - dz * t) - e.width / 2 - e.walk); } return d;
}
