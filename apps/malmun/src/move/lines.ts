import { clamp, dist, smooth, type CityId, type CityPlan, type LocalText, type Pose, type Vec2 } from '../core';
import { along, line, type Arm, type Line, type Roads } from './roads';

// ---------- The bus: one loop, one way ----------
export interface BusStop { id: string; /** Which road of the loop it stands on. */ leg: number; name: LocalText; at: Arm; s: number; /** On the pavement, facing the road. */ pose: Pose }
/** By the town's name, since two French towns share one city id. */
const STOPS: Record<string, [string, string, number, number][]> = {
  윤포: [['윤포역', 'Yunpo Station', 201, 30], ['나루시장', 'Ferry Market', 60, 167], ['윤포어시장', 'Fish Hall', 60, 269], ['뱃머리', 'Bow Quay', 240, 270], ['윤포의료원', 'Medical Centre', 325, -198], ['새터초등학교', 'New Ground Primary School', 190, -333], ['성북길 입구', 'North Wall Street', 112, -120], ['윤포시청', 'City Hall', 72, -18], ['성안 우물터', 'the Old Well', -60, 65]],
  'Port-Salvane': [['Gare', 'Station', 252, 30], ['Rue de la Poste', 'Post Street', 170, 132], ['Les Halles', 'Market Hall', -30, 94], ['Vieux-Port', 'Old Harbour', -40, 261], ['Criée', 'Fish Auction', 140, 261], ['Les Bains', 'The Baths', 320, 151], ['Cours des Platanes', 'Plane-Tree Walk', 268, -100], ['Les Pins – Hôpital', 'The Pines Hospital', 330, -203], ['École du Grand-Pin', 'Tall Pine School', 200, -332], ['Hôtel de Ville', 'Town Hall', 12, -34]],
  Clervanne: [['Gare', 'Station', 188, 164], ['Hôtel de Ville', 'Town Hall', 22, -14], ['Les Halles', 'Market Hall', 48, -170], ['Stade', 'Stadium', 230, -276], ['Rue Haute', 'Upper Street', 90, -138], ['Pont-Vieux', 'Old Bridge', -146, 90], ['École des Peupliers', 'Poplars School', -10, 296], ['Faubourg', 'Saint-Loup', 110, 176], ['Bellevue – Hôpital', 'Bellevue Hospital', 378, 94]],
};
export const BUS_NAME: Record<CityId, LocalText> = { yunpo: { text: '마을버스 1', en: 'Neighbourhood bus 1' }, clervanne: { text: 'Bus A', en: 'Bus A' } };
export function busLine(plan: CityPlan, R: Roads): { stops: BusStop[]; loop: Arm[] } {
  const stops: BusStop[] = [], loop: Arm[] = []; let at: Arm | null = null;
  const list = STOPS[plan.brief.name.text] ?? plan.brief.landmarks.filter(l => l.kind !== 'wild').map((l): [string, string, number, number] => [l.name.text, l.name.en, l.x, l.z]); for (let i = 0; i < list.length; i++) {
    const [text, en, x, z] = list[i], n = R.nearest({ x, z }), e = plan.edges[n.edge]; if (R.length(e.id) < 26) { const long = R.drive.filter(q => R.length(q.id) > 30).map(q => { const a = plan.nodes[q.a], b = plan.nodes[q.b]; return { q, d: dist({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, { x, z }) }; }).sort((a, b) => a.d - b.d)[0]; if (long) { n.edge = long.q.id; n.t = 0.5; } }
    let pick: { w: Arm[]; g: Arm; c: number } | null = null; for (const dir of [1, -1] as const) { const g: Arm = { edge: n.edge, dir }; if (!at) { if (dir === 1 || !pick) pick = { w: [], g, c: 0 }; continue; } const w = R.through(at, R.from(g)); if (!w || w[w.length - 1].edge === g.edge) continue; const c = w.reduce((k, a) => k + R.length(a.edge), 0); if (!pick || c < pick.c) pick = { w: w.slice(1), g, c }; }
    if (!pick) continue; loop.push(...pick.w, pick.g); const leg = loop.length - 1; at = pick.g; const l = R.lane(at), full = R.length(at.edge), s = clamp((at.dir > 0 ? n.t : 1 - n.t) * full - (full - l.len) / 2, Math.min(9, l.len / 2), Math.max(l.len - 7, l.len / 2)), p = along(l, s), edge = plan.edges[at.edge], o = edge.width / 2 + Math.max(edge.walk, 1) * 0.72 - R.laneOffset(edge), px = p.x - Math.cos(p.yaw) * o, pz = p.z + Math.sin(p.yaw) * o;
    stops.push({ leg, id: `stop:${i}`, name: { text, en }, at, s, pose: { x: px, z: pz, y: plan.heightAt(px, pz), yaw: p.yaw + Math.PI / 2 } });
  }
  if (at && loop.length) { const w = R.through(at, R.from(loop[0])); if (w) loop.push(...w.slice(1)); } return { stops, loop };
}

// ---------- The metro: two tracks and an island platform at each station, far from daylight ----------
/** The tunnels lie in their own layer, this many metres from the streets, so nothing above is in the way. */
export const DEEP = 300, TRACK = 5.15, HALF = 3.7, PLAT = 23, HALL = 40, GATES = 26.5, CAR = 16.6, TRAIN = 34;
export interface Station { i: number; id: string; name: LocalText; s: number; /** Centre of the platform; yaw points down the line. */ frame: Pose; /** Top of the stairs in the street. */ mouth: Pose }
export interface Metro { line: Line; stations: Station[]; phases: Phase[]; period: number; trains: number }
type Phase = { t0: number; t1: number; do: 'dwell' | 'run' | 'turn'; from: number; to: number; dir: 1 | -1 };
export const DWELL = 17, TURN = 30, TOP = 15, PULL = 1.15;
const runTime = (d: number) => { const up = (TOP * TOP) / PULL; return d > up ? (2 * TOP) / PULL + (d - up) / TOP : 2 * Math.sqrt(d / PULL); };
const runAt = (d: number, t: number) => { const T = runTime(d), up = (TOP * TOP) / PULL, ta = d > up ? TOP / PULL : T / 2; return t <= 0 ? 0 : t >= T ? d : t < ta ? 0.5 * PULL * t * t : t > T - ta ? d - 0.5 * PULL * (T - t) ** 2 : 0.5 * PULL * ta * ta + TOP * (t - ta); };
export function metroLine(plan: CityPlan, R: Roads): Metro {
  const S = plan.brief.transit.stations, n = S.length, dirs = S.map((_, i) => { const a = S[Math.max(0, i - 1)].at, b = S[Math.min(n - 1, i + 1)].at; return Math.atan2(b.x - a.x, b.z - a.z); }), pts: Vec2[] = [], marks: number[] = [], go = (p: Vec2, yaw: number, d: number) => ({ x: p.x + Math.sin(yaw) * d, z: p.z + Math.cos(yaw) * d });
  for (let i = 0; i < n; i++) {
    const p = S[i].at, y = dirs[i]; for (let d = i ? -44 : -128; d <= (i < n - 1 ? 44 : 128); d += 4) { if (d === 0) marks.push(pts.length); pts.push(go(p, y, d)); }
    if (i < n - 1) { const a = go(p, y, 44), b = go(S[i + 1].at, dirs[i + 1], -44), k = dist(a, b), m = Math.max(4, Math.ceil(k / 3)), h = k * 0.9; for (let j = 1; j < m; j++) { const t = j / m, A = 2 * t ** 3 - 3 * t * t + 1, B = t ** 3 - 2 * t * t + t, C = -2 * t ** 3 + 3 * t * t, D = t ** 3 - t * t; pts.push({ x: A * a.x + B * h * Math.sin(y) + C * b.x + D * h * Math.sin(dirs[i + 1]), z: A * a.z + B * h * Math.cos(y) + C * b.z + D * h * Math.cos(dirs[i + 1]) }); } }
  }
  const l = line(pts, 0), stations = S.map((s, i): Station => ({ i, id: s.id, name: s.name, s: l.at[marks[i]], frame: { x: s.at.x, z: s.at.z, y: DEEP, yaw: dirs[i] }, mouth: mouth(plan, R, s.at) }));
  const phases: Phase[] = []; let t = 0; const add = (d: Phase['do'], from: number, to: number, dir: 1 | -1, len: number) => { phases.push({ t0: t, t1: t + len, do: d, from, to, dir }); t += len; };
  for (let i = 0; i < n; i++) { add('dwell', i, i, 1, DWELL); if (i < n - 1) add('run', i, i + 1, 1, runTime(stations[i + 1].s - stations[i].s)); } add('turn', n - 1, n - 1, 1, TURN);
  for (let i = n - 1; i >= 0; i--) { add('dwell', i, i, -1, DWELL); if (i) add('run', i, i - 1, -1, runTime(stations[i].s - stations[i - 1].s)); } add('turn', 0, 0, -1, TURN);
  return { line: l, stations, phases, period: t, trains: Math.max(2, Math.floor(t / 82)) };
}
export interface TrainAt { s: number; /** Which way it goes, and so which track. */ dir: 1 | -1; /** 0 shut .. 1 open. */ doors: number; dock: number | null; next: number; speed: number; phase: 'dwell' | 'run' | 'turn'; /** Seconds into and left of this phase. */ in: number; left: number; across: number }
export function trainAt(m: Metro, k: number, clock: number): TrainAt {
  const u = (clock + (k * m.period) / m.trains) % m.period, p = m.phases.find(q => u < q.t1) ?? m.phases[m.phases.length - 1], i = u - p.t0, left = p.t1 - u, S = m.stations, a = S[p.from].s, next = p.do === 'run' ? p.to : clamp(p.from + p.dir, 0, S.length - 1);
  if (p.do === 'dwell') return { s: a, dir: p.dir, doors: smooth(0.8, 2, i) * smooth(0.9, 2.1, left), dock: p.from, next, speed: 0, phase: 'dwell', in: i, left, across: p.dir };
  if (p.do === 'run') { const d = Math.abs(S[p.to].s - a), x = runAt(d, i); return { s: a + p.dir * x, dir: p.dir, doors: 0, dock: null, next, speed: (runAt(d, i + 0.05) - runAt(d, i - 0.05)) * 10, phase: 'run', in: i, left, across: p.dir }; }
  const h = i / TURN, out = 78 * (h < 0.5 ? smooth(0, 0.5, h) : 1 - smooth(0.5, 1, h)); return { s: a + p.dir * out, dir: h < 0.5 ? p.dir : (-p.dir as 1 | -1), doors: 0, dock: null, next: p.from, speed: 5, phase: 'turn', in: i, left, across: p.dir * (1 - 2 * smooth(0.44, 0.56, h)) };
}
/** World pose of a point of the line, `side` metres to the right. */
export function onLine(m: Metro, s: number, side: number): Pose { const p = along(m.line, s); return { x: p.x - Math.cos(p.yaw) * side, z: p.z + Math.sin(p.yaw) * side, y: DEEP, yaw: p.yaw }; }
/** Seconds until a train stands at this station going this way. */
export function untilTrain(m: Metro, station: number, dir: 1 | -1, clock: number): number { const p = m.phases.find(q => q.do === 'dwell' && q.from === station && q.dir === dir)!; let best = Infinity; for (let k = 0; k < m.trains; k++) { const u = (clock + (k * m.period) / m.trains) % m.period, d = u >= p.t0 && u < p.t1 - 3 ? 0 : (p.t0 - u + m.period) % m.period; best = Math.min(best, d); } return best; }
/** A free stretch of pavement for the stairs, near where the line says the station is. */
function mouth(plan: CityPlan, R: Roads, at: Vec2): Pose {
  let best: Pose | null = null, cost = 1e9; const doors = [...plan.doors.values()].filter(d => d.a === null && dist(d.at, at) < 130), near = [...plan.buildings.values()].filter(b => dist(b, at) < 150);
  for (const e of plan.edges) {
    if (e.walk < 1.7) continue; const a = plan.nodes[e.a], b = plan.nodes[e.b], len = dist(a, b), yaw = Math.atan2(b.x - a.x, b.z - a.z); if (Math.min(dist(a, at), dist(b, at)) > 140) continue; const r = Math.max(R.junctions.get(a.id)?.r ?? 3, 3) + 4, r1 = Math.max(R.junctions.get(b.id)?.r ?? 3, 3) + 8;
    for (let t = r; t < len - r1; t += 1.5) for (const side of [1, -1]) {
      const o = (e.width / 2 + e.walk - 0.95) * side, x = a.x + Math.sin(yaw) * t - Math.cos(yaw) * o, z = a.z + Math.cos(yaw) * t + Math.sin(yaw) * o, d = dist({ x, z }, at); if (d >= cost) continue;
      if (doors.some(q => dist(q.at, { x, z }) < 4) || plan.waterAt(x, z)) continue; if (Math.abs(plan.heightAt(x + Math.sin(yaw) * 2.5, z + Math.cos(yaw) * 2.5) - plan.heightAt(x - Math.sin(yaw) * 2.5, z - Math.cos(yaw) * 2.5)) > 0.35) continue;
      if (near.some(q => { const c = Math.cos(q.yaw), s = Math.sin(q.yaw), dx = x - q.x, dz = z - q.z; return Math.abs(dx * c - dz * s) < q.w / 2 + 0.7 && Math.abs(dx * s + dz * c) < q.d / 2 + 0.7; })) continue;
      best = { x, z, y: plan.heightAt(x, z), yaw }; cost = d;
    }
  }
  return best ?? { x: at.x, z: at.z, y: plan.heightAt(at.x, at.z), yaw: 0 };
}

