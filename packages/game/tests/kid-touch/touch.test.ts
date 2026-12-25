import { describe, expect, it } from 'vitest';
import { dist, PLAYER, Sim, toWorld, type ItemId, type Pose } from '../../src/core';
import { ID } from '../../src/kid/contract';
import { modules } from '../../src/modules';
import { Life } from '../kid/life';

const start = () => { const l = new Life({ name: '하루' }), { sim } = l, hands = sim.service('hands'), touch = sim.service('touch'), house = sim.service('house'); l.live(1); l.up();
  const at = (id: ItemId) => { const i = sim.items.get(id)!; return i.at.in === 'world' ? i.at.pose : null; }, find = (type: string) => [...sim.items.values()].find(i => i.type === type)!, hold = (type: string) => { const i = sim.make(type, 1, PLAYER, { in: 'person', id: PLAYER, hold: true }); l.live(0.1); return i; };
  const stand = (x: number, z: number, to: { x: number; z: number }) => { const p = sim.player.pose; p.x = x; p.z = z; p.yaw = Math.atan2(to.x - x, to.z - z); l.live(0.1); }, furniture = (kind: string) => { const it = sim.service('interiors').of(house.home)!, b = sim.plan.buildings.get(sim.place(house.home).building!)!, f = it.furniture.find(x => x.kind === kind)!; return { f, b, id: `${house.home}/${f.id}`, at: toWorld(b, f.x, f.z), front: toWorld(b, f.x + Math.sin(f.yaw) * (f.d / 2 + 0.35), f.z + Math.cos(f.yaw) * (f.d / 2 + 0.35)) }; };
  /** Right in front of somebody, wherever they have got to. */
  const by = (id: `p:${string}`) => { const q = sim.person(id).pose, p = sim.player.pose; l.up(); Object.assign(p, { x: q.x + Math.sin(q.yaw) * 0.8, z: q.z + Math.cos(q.yaw) * 0.8, y: q.y, yaw: q.yaw + Math.PI }); sim.player.place = sim.person(id).place; };
  return { by, l, sim, hands, touch, house, at, find, hold, stand, furniture }; };

describe('things have weight', () => {
  const g = start(), { l, sim, hands, touch } = g, room = g.house.room('living')!;
  it('a thrown ball flies, bounces and comes to rest on the floor, not in a wall', () => {
    const b = g.hold('kid.ball'); g.stand(room.x, room.z, { x: room.x + 1, z: room.z }); expect(hands.holding()).toBe(b.id); const hits: number[] = []; sim.bus.on('touch.hit', e => { if (e.item === b.id) hits.push(e.hard); });
    expect(hands.do('throw', b.id)).toBe(true); let top = 0; for (let i = 0; i < 40; i++) { sim.step(); top = Math.max(top, (g.at(b.id)?.y ?? 0) - room.y); } expect(top).toBeGreaterThan(0.7); l.live(12); const p = g.at(b.id); if (p) { expect(p.y - room.y).toBeLessThan(1); expect(sim.service('interiors').at(p)).toBe(g.house.home); } expect(hits.length).toBeGreaterThan(1);
  });
  it('blocks stand on each other, and fall when the lowest is taken', () => {
    const y = room.y, at = (h: number): Pose => ({ x: room.x + 0.4, z: room.z + 1.1, y: y + h, yaw: 0 }), a = sim.make('kid.block', 1, null, { in: 'world', pose: at(0) }), b = sim.make('kid.block', 1, null, { in: 'world', pose: at(0.3) }); touch.send(b.id, at(0.3), { x: 0, y: 0, z: 0 }, null); l.live(2); expect(g.at(b.id)!.y - y).toBeCloseTo(0.09, 1);
    g.stand(room.x + 0.4, room.z + 0.6, at(0)); expect(hands.do('take', a.id)).toBe(true); l.live(1); expect(g.at(b.id)!.y - y).toBeLessThan(0.02);
  });
  it('things set down before a table stand on it', () => { const t = g.furniture('low_table'); g.stand(t.front.x, t.front.z, t.at); const c = g.hold('kid.rex'); hands.drop(); l.live(1); expect(g.at(c.id)!.y - room.y).toBeGreaterThan(0.3); });
  it('a ball rolls when a foot meets it', () => { const p = sim.player.pose, b = sim.make('kid.ball', 1, null, { in: 'world', pose: { x: room.x - 0.2, z: room.z + 0.9, y: room.y, yaw: 0 } }), from = { ...g.at(b.id)! }; p.x = room.x - 1; p.z = room.z + 0.9; for (let i = 0; i < 24; i++) { sim.intent.x = 1; sim.intent.z = 0; sim.intent.run = true; sim.step(); } sim.intent.x = 0; expect(dist(g.at(b.id)!, from)).toBeGreaterThan(0.5); });
});

describe('milk', () => {
  const g = start(), { l, sim, hands, touch } = g, t = g.furniture('worktop');
  it('runs into the cup until somebody stops it', () => {
    g.stand(t.front.x, t.front.z, t.at); const jug = g.find('kid.water'), cup = [...sim.items.values()].filter(i => i.type === 'kid.cup').sort((a, b) => dist(g.at(a.id)!, sim.player.pose) - dist(g.at(b.id)!, sim.player.pose))[0]; expect(hands.do('take', jug.id)).toBe(true); l.live(0.2); expect(hands.near()[0].verbs[0]).toBe('pour'); expect(hands.do('pour', cup.id)).toBe(true); l.live(1.8); expect(hands.do('use', jug.id)).toBe(true); const n = touch.level(cup.id)!.n; expect(n).toBeGreaterThan(0.3); expect(n).toBeLessThan(1); expect(touch.spills()).toHaveLength(0);
    hands.drop(); expect(hands.do('drink', cup.id)).toBe(true); expect(touch.level(cup.id)!.n).toBeLessThan(0.05); hands.drop();
  });
  it('left running it spills, somebody sees, and says a kind word', () => {
    l.live(1); g.stand(t.front.x, t.front.z, t.at); const jug = g.find('kid.water'), cup = [...sim.items.values()].filter(i => i.type === 'kid.cup' && g.at(i.id)).sort((a, b) => dist(g.at(a.id)!, sim.player.pose) - dist(g.at(b.id)!, sim.player.pose))[0]; expect(hands.do('take', jug.id)).toBe(true); l.live(0.1); expect(hands.do('pour', cup.id)).toBe(true); const n = l.said.length; l.live(14); expect(sim.service('days').known('spilled.water')).not.toBeNull(); expect(l.said.slice(n).map(s => s.text).join(' ')).toMatch(/물/); expect(l.said.slice(n).map(s => s.text).join(' ')).not.toMatch(/혼나|왜 그랬/);
  });
  it('a child can wipe it up and is thanked', () => { const s = touch.spill('water', { ...sim.player.pose }, 0.5, PLAYER); l.live(0.2); expect(hands.do('wash', `spill:${s.id}`)).toBe(true); expect(touch.spills().some(x => x.id === s.id)).toBe(false); expect(sim.service('days').known('wiped')).not.toBeNull(); });
});

describe('cupboards, clothes, climbing, hiding', () => {
  const g = start(), { l, sim, hands, touch } = g;
  it('the toy box opens and a toy comes out of it', () => { const b = [...sim.items.values()].find(i => i.type === 'kid.ball' && i.at.in === 'place' && i.at.id === g.house.home)!, key = b.at.in === 'place' ? b.at.furniture! : '', it = sim.service('interiors').of(g.house.home)!, f = it.furniture.find(x => x.id === key)!, w = toWorld(sim.plan.buildings.get(sim.place(g.house.home).building!)!, f.x, f.z), r = toWorld(sim.plan.buildings.get(sim.place(g.house.home).building!)!, f.spot!.x, f.spot!.z), d = Math.hypot(r.x - w.x, r.z - w.z); g.stand(w.x + ((r.x - w.x) / d) * 0.6, w.z + ((r.z - w.z) / d) * 0.6, w); expect(hands.do('open', `${g.house.home}/${key}`)).toBe(true); expect(hands.do('take', b.id)).toBe(true); expect(sim.carried(PLAYER)[0].id).toBe(b.id); hands.drop(); expect(hands.do('close', `${g.house.home}/${key}`)).toBe(true); });
  it('one climbs on the sofa, bounces, and gets down again', () => { const s = g.furniture('sofa'); l.live(2); g.stand(s.front.x, s.front.z, s.at); expect(hands.do('climb', s.id)).toBe(true); l.live(0.6); const y = g.house.room('living')!.y; expect(sim.player.pose.y - y).toBeGreaterThan(0.3); expect(hands.do('play', `${s.id}/top`)).toBe(true); let top = 0; for (let i = 0; i < 20; i++) { sim.step(); top = Math.max(top, sim.player.pose.y - y); } expect(top).toBeGreaterThan(0.55); l.live(2); hands.drop(); l.live(0.8); expect(sim.player.pose.y - y).toBeLessThan(0.1); expect(touch.mode()).toBeNull(); });
  it('under the box nobody finds you, until you say 까꿍', () => { const r = g.house.room('living')!; g.stand(r.x, r.z + 0.6, { x: r.x + 1, z: r.z + 0.6 }); g.hold('kid.box'); const id = hands.holding()!; expect(hands.do('hide', id)).toBe(true); l.live(1.2); expect(touch.hidden()).toBe(true); l.live(2); expect(hands.do('play', id)).toBe(true); l.live(0.2); expect(touch.hidden()).toBe(false); expect(touch.mode()).toBeNull(); });
  it('a sweater goes on', () => { const i = g.hold('wear.sweater'); expect(hands.do('wear', i.id)).toBe(true); expect(sim.service('wardrobe').worn(PLAYER)?.top?.piece).toBe('knit'); expect(sim.items.has(i.id)).toBe(false); });
});

describe('with people', () => {
  const g = start(), { l, sim, hands, touch } = g;
  it('somebody says what a thing is called', () => { l.beside(ID.mother); l.live(9); g.hold('kid.rex'); const back = l.say('이거 뭐야?'); expect(back.join(' ')).toMatch(/공룡이야/); hands.drop(); });
  it('a ball given comes flying back', () => { const b = g.hold('kid.ball'); g.by(ID.mother); expect(hands.do('give', ID.mother)).toBe(true); expect(sim.carried(PLAYER)).toHaveLength(0); l.live(6); const i = sim.items.get(b.id)!; expect(i.at.in === 'person' ? i.at.id : 'world').not.toBe(ID.mother); });
  it('a drawing is asked about, named, and hung on the fridge', () => {
    if (hands.holding()) hands.drop(); const k = g.hold('kid.sketchbook'); expect(hands.do('draw', k.id)).toBe(true); expect(touch.sheet()?.on).toBe(k.id); touch.drawn([{ c: 1, w: 12, p: [100, 100, 500, 600, 800, 300] }]); const d = sim.items.get(hands.holding()!)!; expect(d.type).toBe('kid.drawing');
    l.live(4); g.by(ID.mother); const n = l.said.length; expect(hands.do('give', ID.mother)).toBe(true); l.live(6); expect(l.said.slice(n).map(s => s.text).join(' ')).toMatch(/뭐야\?/); const back = l.say('공룡이야!'); expect(back.join(' ')).toMatch(/공룡이구나/); expect(touch.picture(d.id)?.of?.text).toBe('공룡'); l.live(8); expect(touch.hung()).toContain(d.id);
  }, 30000);
  it('a life with things in the air is saved and goes on the same', () => { const b = g.hold('kid.ball'); hands.do('throw', b.id); l.live(0.3); const s = sim.save(), o = Sim.load(s, modules); for (let i = 0; i < 200; i++) { sim.step(); o.step(); } expect(o.items.get(b.id)!.at).toEqual(sim.items.get(b.id)!.at); });
});

describe('outside', () => {
  const g = start(), { l, sim, hands, touch } = g;
  it('the bicycle carries you faster than your feet, and stays where you leave it', () => {
    const bike = g.find('kid.bike'), p = g.at(bike.id)!; Object.assign(sim.player.pose, { x: p.x + 0.3, z: p.z + 0.3, y: p.y }); sim.player.place = null; l.live(0.1); expect(hands.do('use', bike.id)).toBe(true); expect(touch.mode()?.is).toBe('ride'); const from = { ...sim.player.pose }, yaw = sim.plan.doors.get(sim.place(g.house.home).doors[0])!.at.yaw + Math.PI / 2; let far = 0;
    for (let i = 0; i < 100; i++) { sim.intent.x = Math.sin(yaw); sim.intent.z = Math.cos(yaw); sim.intent.run = true; sim.step(); far = Math.max(far, dist(from, sim.player.pose)); } expect(far).toBeGreaterThan(5); sim.intent.x = sim.intent.z = 0; hands.drop(); expect(touch.mode()).toBeNull(); expect(dist(g.at(bike.id)!, sim.player.pose)).toBeLessThan(1);
  });
  it('a kite climbs while one runs', () => { const k = g.hold('kid.kite'); const pg = sim.place(g.house.playground!); Object.assign(sim.player.pose, { x: pg.area.x0 - 3, z: pg.area.z1 + 2, y: sim.plan.heightAt(pg.area.x0 - 3, pg.area.z1 + 2) }); sim.player.place = null; l.live(0.1); expect(hands.do('use', k.id)).toBe(true); for (let i = 0; i < 160; i++) { sim.intent.x = Math.sin(i / 20); sim.intent.z = Math.cos(i / 20); sim.intent.run = true; sim.step(); } sim.intent.x = sim.intent.z = 0; expect(touch.kite()!.up).toBeGreaterThan(0.4); });
});
