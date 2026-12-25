import { describe, expect, it } from 'vitest';
import { dist, PLAYER, toSegment } from '../../src/core';
import { ID, type Role } from '../../src/kid/contract';
import { goal } from '../../src/kid/town/where';
import { aged, clock } from '../../src/kid/town/common';
import { size } from '../../src/kid/town/plant';
import { throughHouse } from '../../src/world/streets/route';
import { Life } from '../kid/life';

const jump = (l: Life, hour: number): void => { const h = (l.sim.now % 86400) / 3600; if (hour > h) l.sim.run((hour - h) * 3600); l.up(); for (const n of l.sim.service('needs').all()) l.sim.service('needs').ease(n.id, 1, 'looked after'); };
const put = (l: Life, at: { x: number; y: number; z: number }, yaw = 0): void => { l.up(); Object.assign(l.sim.player.pose, { x: at.x, y: at.y, z: at.z, yaw }); l.sim.player.place = l.sim.service('interiors').at(at); };
const until = (l: Life, ok: () => boolean, seconds: number): boolean => { for (let i = 0; i < seconds * 2; i++) { if (ok()) return true; l.live(0.5); } return ok(); };
const town = (l: Life) => l.sim.service('outside').town;
const front = (l: Life, id: `p:${string}`, gap = 1.2): void => { const p = l.sim.person(id).pose; put(l, { x: p.x + Math.sin(p.yaw) * gap, y: p.y, z: p.z + Math.cos(p.yaw) * gap }, p.yaw + Math.PI); l.sim.player.place = l.sim.person(id).place; };
/** In front of the house at 8:25, dressed, with the mother on her way out. */
const setOut = (more: ConstructorParameters<typeof Life>[0] = {}): Life => { const l = new Life(more), t = town(l); jump(l, 8.42); put(l, t.before(t.door(t.house.home), 1.2, 0)); until(l, () => l.said.some(s => /손 잡고 갈까/.test(s.text)), 60); l.live(2); return l; };
const said = (l: Life, r: Role) => l.said.filter(s => s.by === ID[r]).map(s => s.text);

describe('hand in hand', () => {
  it('a thumb that slips ends nothing, a stop ends nothing for long, and answers do not either', () => {
    const l = setOut(), { sim } = l, t = town(l), mv = sim.service('move'); l.say('유치원에 가고 싶어', 'talk', 3); expect(mv.isMoving(PLAYER)).toBe(true); expect(until(l, () => dist(sim.person(ID.mother).pose, sim.player.pose) < 0.75, 8)).toBe(true);
    sim.intent.x = 1; l.live(0.15); sim.intent.x = 0; l.live(1); expect(mv.isMoving(PLAYER)).toBe(true); l.say('목말라', 'talk', 3); expect(mv.isMoving(PLAYER)).toBe(true);
    // Let go on purpose: she waits, says a word, and they go on.
    sim.intent.z = -1; l.live(1.5); sim.intent.z = 0; l.live(2); expect(mv.isMoving(PLAYER)).toBe(false); const n = l.said.length; expect(until(l, () => mv.isMoving(PLAYER), 16)).toBe(true); expect(l.said.slice(n).some(s => s.by === ID.mother)).toBe(true); expect(t.st.led?.tugs).toBe(1);
  }, 240000);
  it('a child who says nothing at all is taken there too, and the talk about blossom waits for the walk', () => { const l = setOut(), t = town(l), home = t.door(t.house.home); expect(until(l, () => l.said.some(s => /꽃 폈다/.test(s.text)), 60)).toBe(true); expect(dist(l.sim.player.pose, home)).toBeGreaterThan(1.5); expect(until(l, () => l.said.some(s => /다 왔다/.test(s.text)), 330)).toBe(true); expect(dist(l.sim.player.pose, t.door(t.house.kindergarten))).toBeLessThan(12); }, 240000);
  it('she is on the side of the traffic, both on the pavement, close enough to hold on to', () => {
    const l = setOut(), { sim } = l; l.say('응, 손!', 'talk', 8); let off = 0, far = 0, n = 0; for (let i = 0; i < 120; i++) { l.live(1); if (!town(l).st.led) break; const m = sim.person(ID.mother).pose, c = sim.player.pose; n++; if (dist(m, c) > 0.8) far++; const near = sim.plan.edges.filter(e => e.walk).map(e => ({ e, a: toSegment(m, sim.plan.nodes[e.a], sim.plan.nodes[e.b]), b: toSegment(c, sim.plan.nodes[e.a], sim.plan.nodes[e.b]) })).sort((x, y) => x.b.d - y.b.d)[0]; if (near.a.d > near.b.d + 0.1 || near.a.d < near.e.width / 2 - 0.1) off++; }
    expect(n).toBeGreaterThan(80); expect(far / n).toBeLessThan(0.05); /* Crossings and corners. */ expect(off / n).toBeLessThan(0.3);
  }, 240000);
  it('a riddle on the way takes a right answer, a wrong one and none, and a red light is for talking', () => {
    const asked = /뭐게\?/, ride = (l: Life) => { l.say('응, 손!', 'talk', 3); expect(until(l, () => l.said.some(s => asked.test(s.text)), 200)).toBe(true); l.live(1); };
    const a = setOut(); ride(a); expect(a.say('코끼리!', 'talk', 6).join(' ')).toMatch(/딩동댕/); const b = setOut(); ride(b); expect(b.say('몰라', 'talk', 6).join(' ')).toMatch(/땡! 정답은 코끼리/); const c = setOut(); ride(c); expect(until(c, () => said(c, 'mother').some(x => /모르겠어\? 정답은/.test(x)), 40)).toBe(true);
    const l = c, t = town(l); t.letGo(); l.sim.service('move').stop(PLAYER); expect(until(l, () => { l.sim.player.doing = { act: 'wait', since: l.sim.now }; return said(l, 'mother').some(x => /무슨 색 되면/.test(x)); }, 60)).toBe(true); l.live(1); expect(l.say('초록불!', 'talk', 5).join(' ')).toMatch(/그렇지, 초록불/);
  }, 240000);
  it('the shop, asked for on the way home in whatever words, is where they go', () => { for (const words of ['가게 갈래!', '할머니 가게 가고 싶어']) { const l = new Life(), { sim } = l, t = town(l); t.days.note('kindergarten.day'); jump(l, 14.95); put(l, t.before(t.door(t.house.kindergarten), 2.4, 0)); expect(until(l, () => l.said.some(s => /어디 들렀다 갈까/.test(s.text)), 90)).toBe(true); l.live(2); let asked = 0; sim.service('brain').thinker = { name: 'stub', ready: () => true, think: async () => { asked++; return null; } }; l.say(words, 'talk', 26); expect(asked).toBe(0); expect(l.said.map(s => s.text).join(' ')).not.toMatch(/그럼 집에 가자/); expect(t.st.walk.stop).toBe('가게'); expect(t.st.led?.to).not.toBe(t.house.home); } }, 240000);
  it('a morning at the sea, asked for instead of the kindergarten: a day off, the water when they get there, and nobody who says it is time for school', () => {
    const l = new Life(), { sim } = l, t = town(l), g = goal(t, '바다')!, m = sim.person(ID.mother), at = { x: g.at.x, y: g.at.y, z: g.at.z + 24 }; jump(l, 9.3); t.st.walk.leg = 'no'; t.st.walk.done = `${t.days.day()}/there`; const y = sim.plan.heightAt(at.x, at.z); put(l, { ...at, y }); Object.assign(m.pose, { x: at.x + 1, y, z: at.z }); m.place = null; l.live(1);
    expect(l.say('바다 가자', 'talk', 8).join(' ')).toMatch(/선생님한테 전화할게.*바다\? 좋지/); const n = l.said.length; expect(until(l, () => l.said.slice(n).some(s => /바다다/.test(s.text)), 90)).toBe(true); expect(t.days.known('sea.look')?.day).toBe(t.days.day()); l.live(60); expect(l.said.slice(n).map(s => s.text).join(' ')).not.toMatch(/유치원 가자|지호가 기다릴/);
  }, 240000);
  it('from the hall already: the hand is for her even when the grandmother spoke last', () => { const l = new Life(), { sim } = l, t = town(l), H = sim.service('kidhome').home; jump(l, 8.42); put(l, H.door(1.5, 0)); H.st.shoes = 'on'; expect(until(l, () => l.said.some(s => /손 잡고 갈까/.test(s.text)), 40)).toBe(true); l.live(6); sim.act(PLAYER, { do: 'gesture', what: 'pat' }); l.say('응, 손!', 'talk', 12); expect(t.outdoors).toBe(true); expect(t.st.led?.who).toBe(ID.mother); }, 240000);
  it('nobody takes hold of a child who is going somewhere', () => { const l = new Life(), { sim } = l, t = town(l); jump(l, 7.4); put(l, t.before(t.door(t.house.home), 1.2, 0)); l.walk(t.house.kindergarten, 400); expect(sim.player.place).toBe(t.house.kindergarten); }, 240000);
  it('something promised in the morning is kept in the afternoon', () => { const l = setOut(), t = town(l); expect(l.say('바다 가자', 'talk', 8).join(' ')).toMatch(/유치원 갔다 와서.*약속/); expect(t.st.promise?.what).toBe('바다'); });
});

describe('nobody is left to stand', () => {
  it('out in pyjamas before breakfast: she comes with clothes within a minute or two', () => { const l = new Life(), t = town(l); jump(l, 7.55); put(l, { x: 60, y: 3, z: -185 }); expect(until(l, () => l.said.some(s => /옷이랑 신발 가져왔어/.test(s.text)), 130)).toBe(true); expect(dist(l.sim.person(ID.mother).pose, l.sim.player.pose)).toBeLessThan(3); expect(t.st.seek.how).toBe('together'); }, 240000);
  it('carried off by a bus, a child is reached before long', () => {
    const l = new Life(), { sim } = l, t = town(l), H = sim.service('hands'), T = sim.service('traffic'); jump(l, 10); const stop = [...T.buses.stops].sort((a, b) => dist(a.pose, t.door(t.house.home)) - dist(b.pose, t.door(t.house.home)))[0]; put(l, stop.pose);
    expect(until(l, () => H.near().some(x => x.id === 'town:bus'), 330)).toBe(true); expect(H.do('climb', 'town:bus')).toBe(true); expect(until(l, () => t.st.seek.how === 'together', 260)).toBe(true); expect(dist(sim.person(t.st.seek.who ? ID[t.st.seek.who] : ID.mother).pose, sim.player.pose)).toBeLessThan(4);
  }, 240000);
  it('no line is said over and over to a child who does not answer', () => { const l = new Life(), t = town(l); jump(l, 9.6); put(l, { x: 60, y: 3, z: -185 }); l.live(420); const n = new Map<string, number>(); for (const s of l.said) if (['mother', 'father', 'grandmother'].some(r => s.by === ID[r as Role])) n.set(s.text, (n.get(s.text) ?? 0) + 1); expect(Math.max(...n.values()), JSON.stringify([...n].filter(x => x[1] > 3))).toBeLessThanOrEqual(3); expect(t.st.excused).toBe(1); }, 240000);
  it('lost is always understood: a stranger rings, the grandfather next door takes you home', () => {
    const l = new Life(), { sim } = l, t = town(l); jump(l, 16); const who = [...sim.people.values()].find(p => !p.place && !/^p:(kid|town)/.test(p.id) && !p.doing.vehicle && p.doing.act !== 'sleep' && t.years(p) > 25 && dist(p.pose, t.door(t.house.home)) > 200)!; front(l, who.id); expect(l.say('엄마 못 찾겠어요', 'talk', 7).join(' ')).toMatch(/전화해 줄게/); expect(l.say('하루예요', 'talk', 8).join(' ')).toMatch(/엄마 오신대/); expect(['looking', 'together']).toContain(t.st.seek.how);
    const m = new Life(), u = town(m); jump(m, 16); m.live(20); front(m, ID.neighbour); m.live(1); for (const x of ['help']) expect(m.say(x, 'talk', 6).join(' ')).not.toMatch(/왜 불러/); expect(m.say('나 길 잃어버렸어요', 'talk', 9).join(' ')).toMatch(/집 알지/); expect(u.st.led?.who).toBe(ID.neighbour);
  }, 240000);
});

describe('the road', () => {
  it('nobody who waits, sweeps or sits by a door does it in front of the cars', () => { const l = new Life(), t = town(l), { plan } = l.sim, home = t.door(t.house.home), g = l.sim.service('outside').built(); for (const [name, p] of Object.entries({ mother: t.before(home, 1.15, 1.1), sweeping: t.before(home, 1.1, 3.3), boards: g.platform, pot: t.potted!.at })) for (const e of plan.edges) if (e.walk) expect(toSegment(p, plan.nodes[e.a], plan.nodes[e.b]).d, name).toBeGreaterThan(e.width / 2 - 0.05); });
  it('a car without anybody named at the wheel still says something, and a child who stays is led to the pavement', () => {
    const l = new Life(), { sim } = l, t = town(l), A = sim.service('traffic').agents; jump(l, 16); l.live(2); const a = A.agents.find(x => x.role === 'car' && !x.away && !x.turn && !sim.vehicles.get(x.id)!.driver && sim.plan.edges[x.at.edge].walk > 0 && sim.plan.edges[x.at.edge].width >= 5)!, v = sim.vehicles.get(a.id)!; put(l, { x: v.pose.x + Math.sin(v.pose.yaw) * 6, y: v.pose.y, z: v.pose.z + Math.cos(v.pose.yaw) * 6 });
    expect(until(l, () => l.said.some(s => /^p:town\.driver/.test(s.by)), 12)).toBe(true); expect(until(l, () => t.st.led?.id === 'kerb', 40)).toBe(true); l.live(12); const p = sim.player.pose; expect(sim.plan.edges.every(e => !e.walk || toSegment(p, sim.plan.nodes[e.a], sim.plan.nodes[e.b]).d > e.width / 2 - 0.3)).toBe(true);
  }, 240000);
  it('the way out of the playground is a gap between the houses, not a wall', () => { const l = new Life(), { sim } = l, h = sim.service('house'), a = sim.place(h.playground!).area, r = sim.service('streets').route(sim.plan, { x: (a.x0 + a.x1) / 2, y: 3, z: (a.z0 + a.z1) / 2 }, h.kindergarten, 'foot')!.points; expect(throughHouse(sim.plan, r[0], r[1])).toBe(false); });
});

describe('what is said back', () => {
  const l = new Life(), { sim } = l, t = town(l); jump(l, 16); l.live(2);
  it('the shop sells to customers, and is kind to everybody else', () => {
    front(l, ID.shopkeeper); l.live(4); const ask = (x: string) => l.say(x, 'talk', 9).join(' '), bag = () => sim.carried(PLAYER).map(i => i.type);
    expect(ask('무릎 아파')).toMatch(/무릎 아파\? 어디 보자/); expect(bag()).not.toContain('town.scallion'); expect(ask('괜찮아요')).toMatch(/괜찮아/); expect(ask('나 물 쏟았어요')).toMatch(/쏟았어\?/); expect(bag()).not.toContain('water'); expect(ask('엄마가 두부 사 오래요')).toMatch(/두부/); expect(bag()).toContain('town.tofu');
  });
  it('names, ages, the day and the hour are answered as they are', () => { l.live(20); front(l, ID.neighbour); l.live(1); const ask = (x: string) => l.say(x, 'talk', 8).join(' '); expect(ask('할아버지 몇 살이에요?')).toMatch(/일흔여섯/); expect(ask('할아버지 이름이 뭐예요?')).toMatch(/최만복/); expect(ask('오늘 무슨 요일이에요?')).toMatch(/요일이지/); expect(ask('지금 몇 시예요?')).toMatch(/(한|두|세|네|다섯|여섯) 시/); });
  it('numbers are native ones', () => { expect([20, 34, 76, 5, 60].map(aged)).toEqual(['스무 살', '서른네 살', '일흔여섯 살', '다섯 살', '예순 살']); expect(clock(16.39)[0]).toBe('네 시 이십오 분'); expect(clock(12.5)[0]).toBe('열두 시 반'); expect(clock(8.99)[0]).toBe('아홉 시'); });
  it('a name that ends in a consonant keeps its 이', () => { const m = setOut({ name: '지훈' }), u = town(m); m.say('응, 손!', 'talk', 3); u.letGo(); u.st.walk.leg = 'no'; jump(m, 15.8); m.live(25); front(m, ID.neighbour); m.live(3); m.say('안녕하세요', 'talk', 9); jump(m, 18.9); put(m, { x: 120, y: 3, z: -230 }); m.live(200); const town_ = m.said.filter(s => /^p:(kid\.(neighbour|shopkeeper|mother|father)|town)/.test(s.by) && /지훈/.test(s.text)); expect(town_.length).toBeGreaterThan(2); for (const s of town_.filter(x => /못 보셨|왔구나/.test(x.text))) expect(s.text).toMatch(/지훈이/); }, 240000);
});

describe('hands in the shop', () => {
  const l = new Life(), { sim } = l, t = town(l), H = sim.service('hands'); jump(l, 16); const id = t.house.shop, it_ = sim.service('interiors').of(id)!, b = sim.plan.buildings.get(sim.place(id).building!)!, W = (x: number, z: number) => ({ x: b.x + x * Math.cos(b.yaw) + z * Math.sin(b.yaw), z: b.z - x * Math.sin(b.yaw) + z * Math.cos(b.yaw), y: it_.floorY }), at = (want: (f: (typeof it_.furniture)[number]) => boolean) => { const f = it_.furniture.find(want)!, p = W(f.spot!.x, f.spot!.z), q = W(f.x, f.z); put(l, p, Math.atan2(q.x - p.x, q.z - p.z)); l.live(0.3); };
  it('a thing is taken from a shelf by its name, and paid for at the counter', () => { t.me.money = 2000; at(f => f.kind === 'gondola'); const g = H.near().find(x => x.id.startsWith('shelf:'))!; expect(g).toBeTruthy(); expect(l.say('이거 뭐예요?', 'talk', 4).join(' ')).toContain(H.pointing()!.name.text); expect(H.do('take', g.id)).toBe(true); const type = sim.carried(PLAYER)[0].type; at(f => f.uses.includes('till')); expect(H.near()[0].id).toBe('shelf:till'); expect(H.do('give', 'shelf:till')).toBe(true); l.live(9); expect(t.me.money).toBeLessThan(2000); expect(sim.carried(PLAYER).map(i => i.type)).toContain(type); });
  it('out of the door with it unpaid: somebody calls, nobody scolds, the mother settles it', () => { at(f => f.kind === 'gondola'); H.do('take', H.near().find(x => x.id.startsWith('shelf:'))!.id); const n = l.said.length, was = t.st.tab, d = t.door(id); put(l, t.before(d, -1, 0)); l.live(0.2); l.walk(t.before(d, 2, 0), 10); l.live(22); const s = l.said.slice(n).map(x => x.text).join(' '); expect(s).toMatch(/계산하고 가야지/); expect(s).not.toMatch(/도둑|혼나|경찰/); expect(t.st.tab).toBeGreaterThan(was); });
  it('eating moves nobody', () => { const h = sim.service('house'); for (const room of ['kitchen', 'living', 'mine', 'bathroom']) { const r = h.room(room)!; put(l, { x: r.x, y: r.y, z: r.z }); l.live(0.3); sim.player.needs.fed = 0.3; const p = { ...sim.player.pose }, i = sim.make('bread_ko', 1, PLAYER, { in: 'person', id: PLAYER, hold: true }); l.live(0.2); expect(H.do('eat', i.id)).toBe(true); l.live(0.5); expect(dist(p, sim.player.pose), room).toBeLessThan(0.3); expect(h.roomAt(sim.player.pose), room).toBe(h.roomAt(p)); } });
});

describe('a seed', () => {
  it('is planted, has the name it was given, and is bigger in the morning', () => {
    const l = new Life(), { sim } = l, t = town(l), H = sim.service('hands'); jump(l, 15.8); l.live(25); front(l, ID.neighbour); l.live(4); l.say('안녕하세요', 'talk', 9); expect(l.say('네 먹었어요', 'talk', 10).join(' ')).toMatch(/꽃씨/); l.say('네, 심을래요!', 'talk', 32); expect(t.gap(t.potted!.at)).toBeLessThan(1.6); expect(H.do('use', 'town:pot')).toBe(true); l.live(9); expect(l.say('콩콩이요', 'talk', 9).join(' ')).toMatch(/콩콩이\?/); expect(t.st.plant?.name).toBe('콩콩이'); expect(t.potted!.size()).toBe(0); expect(sim.service('diary').today().some(x => x.text.includes('이름은 콩콩이'))).toBe(true); expect(sim.service('diary').pages().at(-1)!.next?.text).toMatch(/콩콩이가 나올까/);
    sim.run(86400 - 7.4 * 3600); expect(t.potted!.size()).toBe(1); put(l, t.before(t.door(t.house.home), 1.2, 0)); expect(until(l, () => l.said.some(s => /콩콩이가 나왔어/.test(s.text)), 60)).toBe(true);
  }, 240000);
  it('comes up by itself if it is forgotten, and flowers sooner if it is watered', () => { const p = (water: number) => ({ day: 1, name: '별이', water, last: 0, seen: 0, nails: false }); expect([1, 2, 3, 4, 6].map(d => size(p(d - 1), d))).toEqual([0, 1, 2, 3, 5]); expect(size(p(0), 3)).toBe(2); expect(size(p(0), 9)).toBe(5); });
});
