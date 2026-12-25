import { dist, toLocal, toWorld, type Interior, type Place, type PlaceId, type Sim, type Vec3 } from '../core';
import type { HouseService } from './contract';

/** Finds the family a house: low, old, with a room for a child, empty, and the shortest walk from the kindergarten. */
export function findHouse(sim: Sim): HouseService {
  const { plan } = sim, all = [...plan.places.values()], taken = new Set([...sim.households.values()].map(h => h.home)), of = (p: Place): Vec3 => { const b = p.building && plan.buildings.get(p.building); return b ? { x: b.x, y: b.baseY, z: b.z } : { x: (p.area.x0 + p.area.x1) / 2, y: 0, z: (p.area.z0 + p.area.z1) / 2 }; };
  const nursery = all.find(p => p.kind === 'nursery') ?? all.find(p => p.kind === 'school')!, school = of(nursery), low = (p: Place) => plan.buildings.get(p.building!)!;
  const homes = all.filter(p => p.kind === 'home' && p.floor === 0 && !taken.has(p.id) && low(p).floors < 3 && p.capacity >= 5).sort((a, b) => dist(of(a), school) - dist(of(b), school));
  const inside = (id: PlaceId) => sim.service('interiors').of(id)!, beds = (i: Interior) => i.rooms.filter(r => r.kind === 'bedroom').length, home = homes.find(p => beds(inside(p.id)) >= 3) ?? homes[0], it = inside(home.id), b = low(home), here = of(home);
  // The child's own room is the smallest one with something to sleep on; its parents have the largest.
  const has = (r: Interior['rooms'][number], use: string) => it.furniture.some(f => f.uses.includes(use) && f.x > r.x0 && f.x < r.x1 && f.z > r.z0 && f.z < r.z1), size = (r: Interior['rooms'][number]) => (r.x1 - r.x0) * (r.z1 - r.z0), bedrooms = it.rooms.filter(r => r.kind === 'bedroom').sort((a, c) => size(a) - size(c)), mine = bedrooms.find(r => has(r, 'sleep')) ?? bedrooms[0] ?? it.rooms[0];
  const names = new Map(it.rooms.map(r => [r, r === mine ? 'mine' : r.kind] as const)); bedrooms.filter(r => r !== mine).reverse().forEach((r, i) => names.set(r, `bedroom:${i}`));
  const roomOf = (id: string) => it.rooms.find(r => names.get(r) === id) ?? it.rooms.find(r => r.kind === id) ?? null, under = (x: number, z: number) => it.rooms.find(r => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
  const shops = all.filter(p => (p.kind === 'convenience' || p.kind === 'grocer') && p.floor === 0 && p.building).sort((p, q) => dist(of(p), here) + dist(of(p), school) - dist(of(q), here) - dist(of(q), school)), grounds = all.filter(p => p.kind === 'playground').sort((p, q) => dist(of(p), school) - dist(of(q), school)), beside = homes.filter(p => p !== home && p.building !== home.building).sort((p, q) => dist(of(p), here) - dist(of(q), here));
  return {
    home: home.id, kindergarten: nursery.id, playground: grounds[0]?.id ?? null, shop: shops[0].id, next: beside[0]?.id ?? null,
    room(id) { const r = roomOf(id); if (!r) return null; const c = toWorld(b, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2); return { ...c, y: it.floorY, w: r.x1 - r.x0, d: r.z1 - r.z0, yaw: b.yaw }; },
    spot(use, room) { const r = room ? roomOf(room) : null; if (room && !r) return null; const f = it.furniture.find(f => f.uses.includes(use) && f.spot && (!r || under(f.x, f.z) === r)); if (!f) return null; const s = (f.seats?.[0] ?? f.spot)!; return { furniture: f, pose: { ...toWorld(b, s.x, s.z), y: it.floorY, yaw: b.yaw + s.yaw } }; },
    roomAt(p) { const l = toLocal(b, p.x, p.z), r = under(l.x, l.z); return r ? names.get(r)! : null; },
  };
}
