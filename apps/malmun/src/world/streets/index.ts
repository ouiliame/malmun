import { DAY, defineModule, dist, HOUR, MINUTE, PLAYER, toWorld, type Building, type GameTime, type Json, type Solid, type Vec3 } from '../../core';
import { isOut, makeDress } from './dress';
import { blocks } from './landmarks';
import { makePlan } from './plan';
import { route } from './route';
import { makeSigns, type Sign } from './signs';

export interface SignsService { all(): Sign[]; /** Signs within r metres, nearest first. */ near(p: Vec3, r: number): Sign[] }
declare module '../../core/contracts/services' { interface ServiceMap { /** src/world/streets: everything written in the street, with its English. */ signs: SignsService } }

/** Street doors in a building's front wall, as [centre, width] along it. */
export const frontDoors = (b: Building, doors: Map<string, { at: { x: number; z: number }; a: unknown; w: number }>) => b.doors.map(d => doors.get(d)!).filter(d => d.a === null).map(d => [(d.at.x - b.x) * Math.cos(b.yaw) - (d.at.z - b.z) * Math.sin(b.yaw), d.w] as [number, number]).sort((p, q) => p[0] - q[0]);
export const WALL = 0.2;
export default defineModule({ id: 'streets', setup(reg) {
  reg.service('streets', { plan: makePlan, route });
  // Outer walls with real gaps at the doors. The engine closes the gaps with the doors themselves; interiors add everything inside.
  reg.system({ id: 'streets', order: 10, init() {
    for (const b of reg.sim.plan.buildings.values()) {
      const y0 = b.baseY - 3, y1 = b.baseY + b.floors * b.floorH + 0.5, out: Solid[] = [], box = (x: number, z: number, w: number, d: number, lo = y0) => { const p = toWorld(b, x, z); out.push({ shape: 'box', ...p, hx: w / 2, hz: d / 2, yaw: b.yaw, y0: lo, y1 }); };
      box(-b.w / 2 + WALL / 2, 0, WALL, b.d); box(b.w / 2 - WALL / 2, 0, WALL, b.d); box(0, -b.d / 2 + WALL / 2, b.w, WALL);
      let x = -b.w / 2; for (const [c, w] of frontDoors(b, reg.sim.plan.doors)) { box((x + c - w / 2) / 2, b.d / 2 - WALL / 2, c - w / 2 - x, WALL); box(c, b.d / 2 - WALL / 2, w, WALL, b.baseY + 2.15); x = c + w / 2; } box((x + b.w / 2) / 2, b.d / 2 - WALL / 2, b.w / 2 - x, WALL);
      for (const [bx, bz, w, d, h] of b.number ? [] : blocks(b)) { const p = toWorld(b, bx, bz), y = reg.sim.plan.heightAt(p.x, p.z); out.push({ shape: 'box', ...p, hx: w / 2, hz: d / 2, yaw: b.yaw, y0: y - 1, y1: y + h }); }
      reg.sim.service('ground').set(`walls:${b.id}`, out);
    }
  } });

  // Signs are made once the city stands and the goods are known.
  const { sim } = reg; let signs: Sign[] | null = null, grid = new Map<string, Sign[]>(), read: Record<string, GameTime> = {}, seats: Vec3[] = [], stalls: Solid[] = [], standing: boolean | null = null;
  const pitch = () => { const ko = sim.plan.lang === 'ko', up = isOut(ko ? 'stallKo' : 'stallFr', (sim.now % DAY) / HOUR, ko); if (up !== standing) { standing = up; if (up) sim.service('ground').set('stalls', stalls); else sim.service('ground').clear('stalls'); } };
  const all = (): Sign[] => { if (!signs) { signs = makeSigns(sim); for (const s of signs) { const k = `${Math.floor(s.at.x / 16)},${Math.floor(s.at.z / 16)}`, l = grid.get(k); if (l) l.push(s); else grid.set(k, [s]); } } return signs; };
  const near = (p: Vec3, r: number): Sign[] => { all(); const out: Sign[] = [], i0 = Math.floor((p.x - r) / 16), j0 = Math.floor((p.z - r) / 16); for (let i = i0; i <= (p.x + r) / 16; i++) for (let j = j0; j <= (p.z + r) / 16; j++) for (const s of grid.get(`${i},${j}`) ?? []) if (dist(s.at, p) < r) out.push(s); return out.sort((a, b) => dist(a.at, p) - dist(b.at, p)); };
  reg.service('signs', { all, near });
  reg.system({
    id: 'streets.life', order: 520,
    init() { const d = makeDress(sim.plan), g = sim.service('ground'), by = new Map<string, Solid[]>(); for (const s of d.solids) { const k = `${Math.floor(s.x / 32)},${Math.floor(s.z / 32)}`, l = by.get(k); if (l) l.push(s); else by.set(k, [s]); } for (const [k, l] of by) g.set(`dress:${k}`, l); seats = d.seats; stalls = d.stalls; standing = null; pitch(); },
    hour: pitch,
    /** Walking past a sign and facing it is reading it. Each one counts once in six hours. */
    step(s) {
      if (s.tick % 20 || sim.skipping || sim.player.place) return; const p = sim.player.pose;
      for (const g of near(p, 9)) { const dx = g.at.x - p.x, dz = g.at.z - p.z, ahead = Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dz > 0, faces = Math.abs(Math.sin(g.yaw) * dx + Math.cos(g.yaw) * dz) > 0.4; if (!ahead || !faces || g.art.kind === 'number' || (read[g.id] ?? -1e12) > s.now - 6 * HOUR) continue; read[g.id] = s.now; for (const t of sim.lang.tokens(g.text.text)) if (t.lemma) sim.bus.emit('word.met', { lemma: t.lemma, text: t.text, how: 'read' }); break; }
    },
    day(now) { for (const k of Object.keys(read)) if (read[k] < now - 6 * HOUR) delete read[k]; },
    save: () => ({ read }) as Json, load(d) { read = { ...((d as { read?: Record<string, GameTime> }).read ?? {}) }; pitch(); },
  });
  // A bench is for sitting on.
  reg.offers(p => { if (p.id !== PLAYER || p.place || sim.skipping) return []; const b = seats.find(s => dist(s, p.pose) < 1.5); return b ? [{ id: 'bench', label: sim.plan.lang === 'ko' ? { text: '잠깐 앉아서 쉬기', en: 'Sit down for a while' } : { text: 'S’asseoir un moment', en: 'Sit down for a while' }, action: { do: 'wait', until: sim.now + 15 * MINUTE }, at: b, rank: 1 }] : []; });
} });
