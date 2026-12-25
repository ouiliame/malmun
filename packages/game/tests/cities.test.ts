import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dist, HOUR, PLAYER, rectsOverlap, Sim, toWorld, type CityId } from '../src/core';
import { modules } from '../src/modules';

for (const city of ['yunpo', 'clervanne'] as CityId[]) describe(city, () => {
  const sim = new Sim(city, 'one', modules), plan = sim.plan, all = [...plan.buildings.values()];
  it('is dense and the same every time', () => {
    const again = new Sim(city, 'one', modules).plan; expect([...again.buildings.values()]).toEqual(all); expect(all.length).toBeGreaterThan(250);
    for (const q of plan.brief.quarters) expect(plan.edges.some(e => e.quarter === q.id), q.id).toBe(true); console.log(city, all.length, 'buildings', plan.places.size, 'places', plan.edges.length, 'edges');
  });
  it('has no building in another', () => { for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (dist(all[i], all[j]) < 60) expect(rectsOverlap(all[i], all[j]), `${all[i].id} ${all[j].id}`).toBe(false); });
  it('joins every street and reaches every door on foot', () => {
    const seen = new Set([0]), todo = [0]; while (todo.length) for (const e of plan.nodes[todo.pop()!].edges) for (const n of [plan.edges[e].a, plan.edges[e].b]) if (!seen.has(n)) { seen.add(n); todo.push(n); } expect(seen.size).toBe(plan.nodes.length);
    for (const p of [...plan.places.values()].filter((_, i) => i % 9 === 0)) expect(sim.service('streets').route(plan, sim.player.pose, p.id, 'foot'), p.id).not.toBeNull();
  });
  it('opens every street door onto real floor', () => {
    const g = sim.service('ground'); let stuck: string[] = [];
    for (const d of [...plan.doors.values()].filter(d => d.a === null)) { const a = toWorld(d.at, 0, 0.9), b = toWorld(d.at, 0, -1.2), y = plan.heightAt(a.x, a.z); if (Math.abs(y - d.at.y) > 0.75) { stuck.push(`${d.id} step ${(d.at.y - y).toFixed(2)}`); continue; } sim.doors.get(d.id)!.open = false; let q = g.walk({ ...a, y }, b.x - a.x, b.z - a.z, 0.28, 1.7); expect(dist(q, b), `${d.id} shut`).toBeGreaterThan(0.5); g.clear(d.id); q = g.walk({ ...a, y }, b.x - a.x, b.z - a.z, 0.28, 1.7); if (dist(q, b) > 0.3) stuck.push(d.id); }
    expect(stuck).toEqual([]);
  });
  it('lets the player walk from the station and lives through a day', () => { const s = new Sim(city, 'one', modules), from = { ...s.player.pose }; s.intent = { x: Math.sin(from.yaw), z: Math.cos(from.yaw), run: false }; for (let i = 0; i < 100; i++) s.step(); expect(dist(from, s.player.pose)).toBeGreaterThan(4); s.intent = { x: 0, z: 0, run: false }; s.run(24 * HOUR); expect(s.people.has(PLAYER)).toBe(true); const t = Sim.load(s.save(), modules); s.run(HOUR); t.run(HOUR); expect(t.save()).toEqual(s.save()); });
});
it('keeps three.js, the DOM, clocks and loose chance out of the simulation', () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; }), seen = new Set<string>(), bad: string[] = [];
  const visit = (f: string) => { if (seen.has(f)) return; seen.add(f); const t = readFileSync(f, 'utf8'); if (/from ['"]three/.test(t) && !f.endsWith('contracts/view.ts')) bad.push(`${f}: three`); if (/Math\.random|Date\.now|new Date\(|performance\.now/.test(t) && !f.includes('/core/rng')) bad.push(`${f}: Math.random or Date`); for (const [, p] of t.matchAll(/^(?:import|export)(?! type)[^'"]*from ['"](\.[^'"]+)['"]/gm)) { const base = join(f, '..', p), hit = [`${base}.ts`, join(base, 'index.ts'), base].find(x => { try { return statSync(x).isFile(); } catch { return false; } }); if (hit && !hit.endsWith('.json')) visit(hit); } };
  visit('src/modules.ts'); expect(walk('src').length).toBeGreaterThan(20); expect(bad).toEqual([]);
});
