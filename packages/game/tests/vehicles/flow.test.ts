import { expect, it } from 'vitest';
import { dateOf, dist, HOUR, PLAYER, RATE, Sim, STEP_DT, type CityId } from '../../src/core';
import { modules } from './kit';

/** The whole working day at its ordinary pace: nobody may stand in the road for twenty minutes of the town's time, and nobody may end up inside somebody else. */
it.each([['yunpo', 'one'], ['clervanne', 'one'], ['clervanne', 'salvane~one'], ['yunpo', 'three']] as [CityId, string][])('traffic flows all day in %s, %s', (city, seed) => {
  const s = new Sim(city, seed, modules), t = s.service('traffic'), was = new Map<string, { x: number; z: number; since: number }>(), stuck: string[] = [], tangles = new Map<string, number>(); let worst = 0, moving = 0, seen = 0;
  for (let i = 0; i < (13 * HOUR) / RATE.live / STEP_DT; i++) { s.step(); if (i % 20) continue; const live = t.agents.agents.filter(a => !a.away);
    for (const a of live) { const p = s.vehicles.get(a.id)!.pose, w = was.get(a.id); seen++; if (a.v > 0.5) moving++; if (a.hold > 0 || !w || dist(w, p) > 1.5) { was.set(a.id, { x: p.x, z: p.z, since: s.now }); continue; } const m = (s.now - w.since) / 60; worst = Math.max(worst, m); if (m > 20) { stuck.push(`${a.id} ${a.role} ${dateOf(s.now).hours.toFixed(1)} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`); w.since = s.now; } }
    for (let x = 0; x < live.length; x++) for (let y = x + 1; y < live.length; y++) { const k = `${live[x].id} ${live[y].id}`, A = s.vehicles.get(live[x].id)!.pose, B = s.vehicles.get(live[y].id)!.pose; if (dist(A, B) < 1.5) tangles.set(k, (tangles.get(k) ?? 0) + 1); else tangles.delete(k); if ((tangles.get(k) ?? 0) > 20) { stuck.push(`${k} tangled ${dateOf(s.now).hours.toFixed(1)}`); tangles.delete(k); } }
  }
  console.log(city, seed, 'longest stand', worst.toFixed(1), 'minutes; moving', ((moving / seen) * 100).toFixed(0), '%'); expect(stuck).toEqual([]); expect(moving / seen).toBeGreaterThan(0.45);
}, 600_000);
it('lets a passenger off a bus that is standing, whether or not the bell was rung', () => {
  const s = new Sim('yunpo', 'one', modules), t = s.service('traffic'), a = t.agents.agents.find(a => a.role === 'bus')!, v = s.vehicles.get(a.id)!, me = s.player; me.money = 1e6; a.hold = 5; a.v = 0; v.speed = 0; Object.assign(me.pose, t.agents.kerb(a)); expect(s.act(PLAYER, { do: 'board', vehicle: a.id, as: 'rider' }).ok).toBe(true); s.act(PLAYER, { do: 'use', place: 'pl:bus', furniture: a.id, use: 'bell' }); a.hold = 0; a.v = 0; v.speed = 0;
  const o = s.offers().find(o => o.action.do === 'alight'); expect(o).toBeTruthy(); expect(s.act(PLAYER, o!.action).ok).toBe(true); expect(s.service('move').vehicleOf(PLAYER)).toBeNull();
});
