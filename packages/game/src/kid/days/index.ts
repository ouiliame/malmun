import { dateOf, DAY, dist, HOUR, nextAt, PLAYER, YEAR, type Json, type Person, type Pose } from '../../core';
import './lin';
import diary from './diary';
import { DRAMAS, ITEMS } from './dramas';
import moments from './moments';
import { stageAll } from './story';
import { showers } from './showers';
import { ahead, type Wish } from './wish';
import { ID, kidModule, type DaysService, type Post, type Role, type Scene, type SceneId } from '../contract';

const S = (id: SceneId, from: number, until: number, text: string, en: string, place: Scene['place']): Scene => ({ id, from, until, name: { text, en }, place });
/** The shape of an ordinary weekday at five. */
export const SCENES: Scene[] = [
  S('wake', 7, 7.6, '일어날 시간', 'Time to get up', 'home'), S('breakfast', 7.6, 8.1, '아침밥', 'Breakfast', 'home'), S('dress', 8.1, 8.4, '옷 입기', 'Getting dressed', 'home'), S('walk_there', 8.4, 9, '유치원 가는 길', 'The way to kindergarten', 'street'), S('gate', 9, 9.2, '유치원 문 앞', 'At the gate', 'kindergarten'),
  S('circle', 9.2, 10, '이야기 나누기', 'Circle time', 'kindergarten'), S('play', 10, 12, '놀이 시간', 'Play', 'kindergarten'), S('lunch', 12, 12.8, '점심', 'Lunch', 'kindergarten'), S('nap', 12.8, 14, '낮잠', 'Nap', 'kindergarten'), S('outside', 14, 15, '바깥 놀이', 'Outside', 'kindergarten'),
  S('walk_home', 15, 15.6, '집에 가는 길', 'The way home', 'street'), S('free', 15.6, 18.5, '마음대로 노는 시간', 'Time of your own', 'street'), S('dinner', 18.5, 19.4, '저녁밥', 'Dinner', 'home'), S('bath', 19.4, 20, '목욕', 'Bath', 'home'), S('bed', 20, 21, '잘 시간', 'Bedtime', 'home'), S('night', 21, 31, '밤', 'Night', 'home'),
];
/** Saturday and Sunday: nobody has to be anywhere between getting dressed and dinner. */
export const REST: Scene[] = [...SCENES.slice(0, 3), S('free', 8.4, 18.5, '쉬는 날', 'A day off', 'street'), ...SCENES.filter(s => s.from >= 18.5)];
/** The ages there is a life for. The next are 8, 11, 15 and 20. */
const MADE = [6];
type Kept = { day: number; at: number; value: number; times: number };
/** Who is where, what happened, and how the child grows. */
export default kidModule({ id: 'kid.days', setup(reg) {
  const { sim } = reg, plans = new Map<Role, (h: number, w: number) => Post | null>(), first = Math.floor(sim.now / DAY); let holds: [Role, { id: string; post: Post; rank: number }[]][] = [], notes: [string, Kept][] = [], grown = 0, gained = { day: 0, by: 0 }, scene: SceneId | null = null, begun = first; const sent = new Map<Role, { key: string; tries: number; there: boolean }>();
  const scenes = (back = 0) => (dateOf(sim.now - back).weekday < 5 ? SCENES : REST);
  const hours = () => dateOf(sim.now).hours, now = (): Scene => { const h = hours(), x = h < 7 ? h + 24 : h; const l = scenes(h < 7 ? DAY : 0); return l.find(s => x >= s.from && x < s.until) ?? l[l.length - 1]; };
  const posted = (who: Role): Post | null => { const h = holds.find(x => x[0] === who)?.[1]; if (h?.length) return [...h].sort((a, b) => b.rank - a.rank)[0].post; const d = dateOf(sim.now); return plans.get(who)?.(d.hours, d.weekday) ?? null; };
  /** Where a post is on the ground. */
  const spotOf = (p: Person, post: Post): { pose: Pose; furniture?: string } | null => {
    const house = sim.service('house'); if (post.at) return { pose: post.at }; if (!post.place) return null;
    if (post.place === house.home && (post.room || post.use)) { const s = post.use ? house.spot(post.use, post.room) ?? house.spot(post.use) : null; if (s) return { pose: s.pose, furniture: s.furniture.id }; const r = post.room && house.room(post.room); if (r) return { pose: { x: r.x, y: r.y, z: r.z, yaw: r.yaw } }; }
    const s = sim.service('interiors').spot(post.place, post.use ?? 'sit', p.id); if (s && post.use) return { pose: s.pose, furniture: s.furniture }; const door = sim.plan.doors.get(sim.place(post.place).doors[0]); return s ? { pose: s.pose, furniture: s.furniture } : door ? { pose: door.at } : null;
  };
  const stand = (p: Person, at: { pose: Pose; furniture?: string }, act: string, place: Person['place']) => { Object.assign(p.pose, at.pose); p.place = place; p.floor = place ? sim.place(place).floor : 0; p.doing = { act, since: sim.now, ...(at.furniture ? { furniture: at.furniture } : {}) }; };
  /** Whoever follows and gets no nearer for five seconds comes round the next corner instead, if the child is not looking: a bus is faster than a mother, and a wall is no reason to run on the spot all day. */
  const lagging = new Map<Role, { best: number; at: number }>();
  function lag(role: Role, p: Person, g: { pose: Pose; place?: Person['place'] }, d: number): void {
    const l = lagging.get(role); if (!l || d < l.best - 1.5 || sim.tick - l.at > 1200) { lagging.set(role, { best: d, at: sim.tick }); return; } if (sim.tick - l.at < 100 || d < 14) return; lagging.delete(role); const roof = g.place && sim.place(g.place).building ? g.place : null, mv = sim.service('move');
    // Riding away in a bus, one is not caught up with until it stops.
    if (g === sim.player && mv.vehicleOf(PLAYER) && d < 60) return; if (mv.isMoving(p.id)) mv.stop(p.id);
    if (roof) { const door = sim.plan.doors.get(sim.place(roof).doors[0]); if (!door) return; Object.assign(p.pose, door.at); p.place = null; p.doing = { act: 'stand', since: sim.now }; return; }
    const back = [2.6, 2.1, 3.7, 1.4, 4.9].map(a => { const r = 17, x = g.pose.x + Math.sin(g.pose.yaw + a) * r, z = g.pose.z + Math.cos(g.pose.yaw + a) * r; return { x, z, y: sim.plan.heightAt(x, z) }; }).find(q => !sim.plan.waterAt(q.x, q.z) && !sim.service('interiors').at(q) && Math.abs(q.y - g.pose.y) < 4); const at = back ?? g.pose; Object.assign(p.pose, { x: at.x, y: at.y, z: at.z }); p.place = null; p.floor = 0; p.doing = { act: 'stand', since: sim.now };
  }
  function walk(role: Role, atOnce = false): void {
    const p = sim.people.get(ID[role]), post = posted(role), mv = sim.service('move'); if (!p || !post) return;
    if (post.follow) { const g = post.follow === 'player' ? sim.player : post.follow.startsWith('p:') ? sim.people.get(post.follow as `p:${string}`) : sim.service('pets').get(post.follow as `pet:${string}`); if (!g) return; const d = dist(p.pose, g.pose), side = { x: g.pose.x - Math.sin(g.pose.yaw) * 0.8 + Math.cos(g.pose.yaw) * 0.6, y: g.pose.y, z: g.pose.z - Math.cos(g.pose.yaw) * 0.8 - Math.sin(g.pose.yaw) * 0.6 }; if (atOnce) stand(p, { pose: { ...side, yaw: g.pose.yaw } }, post.act, g.place); else if (d > 2.6 && sim.tick % 20 === 0) { mv.go(p.id, side, { run: d > 7 || !!post.run }); lag(role, p, g, d); } else if (d < 1.5 && mv.isMoving(p.id)) mv.stop(p.id); sent.delete(role); return; }
    const key = JSON.stringify([post.place, post.room, post.use, post.at, post.act]), s = sent.get(role); if (s?.key === key && s.there && !atOnce) return; const at = spotOf(p, post); if (!at) return; const far = dist(p.pose, at.pose) + Math.abs(p.pose.y - at.pose.y) * 3;
    if (atOnce || far < 0.7) { if (mv.isMoving(p.id)) mv.stop(p.id); stand(p, at, post.act, post.place ?? sim.service('interiors').at(at.pose)); sent.set(role, { key, tries: 0, there: true }); return; }
    if (mv.isMoving(p.id) && s?.key === key) return; const tries = s?.key === key ? s.tries + 1 : 0; sent.set(role, { key, tries, there: false });
    // Out of sight a stuck walker is simply there.
    if (tries > 3 || !mv.go(p.id, at.pose, { run: !!post.run })) stand(p, at, post.act, post.place ?? null), sent.set(role, { key, tries, there: true });
  }
  const settle = () => { for (const r of Object.keys(ID) as Role[]) walk(r, true); };
  const api: DaysService = {
    scene: now, scenes: () => scenes(), day: () => Math.floor(sim.now / DAY) - begun + 1, age: () => Math.floor((sim.now - sim.player.born) / YEAR), plan: (who, fn) => void plans.set(who, fn), posted,
    hold(who, id, post, rank = 50) { let l = holds.find(x => x[0] === who); if (!l) holds.push((l = [who, []])); l[1] = l[1].filter(x => x.id !== id); if (post) l[1].push({ id, post, rank }); },
    note(key, value = 1) { const k = notes.find(n => n[0] === key), day = api.day(); if (k) Object.assign(k[1], { day, at: sim.now, value, times: k[1].times + 1 }); else notes.push([key, { day, at: sim.now, value, times: 1 }]); sim.bus.emit('kid.note', { key, value }); }, known: key => notes.find(n => n[0] === key)?.[1] ?? null,
    /* A day can only hold so much growing, however much was said in it: six comes on the fourth morning. */
    grow(why, by) { const d = api.day(); if (gained.day !== d) gained = { day: d, by: 0 }; const add = Math.max(0, Math.min(by, by >= 0.5 ? by : 0.36 - gained.by)); gained.by += add; grown = Math.min(1, grown + add); api.note(`grew.${why}`, by); }, grown: () => grown,
    pass(until) { const h = typeof until === 'number' ? until : SCENES.find(s => s.id === until)!.from; sim.skipTo(nextAt(sim.now, h % 24)); passing = true; },
  }; let passing = false;
  reg.service('days', api); reg.items(ITEMS); showers(sim); diary.setup(reg); moments.setup(reg); stageAll(reg, DRAMAS); sim.service('diary').hope('wish', () => { const w = sim.service('kidhome').home.st.wish as Wish | null; return w?.plan && w.day === api.day() ? ahead(w) : null; }); sim.service('diary').hope('years', () => (api.age() >= MADE[MADE.length - 1] && grown >= 1 ? { text: '여덟 살은 아직 안 그렸다. 여섯 살로 더 놀자.', en: 'Being eight hasn’t been drawn yet. I’ll go on being six.' } : null));
  reg.system({ id: 'kid.days', order: 450, init() { begun = Math.floor(sim.now / DAY); settle(); },
    step(s) {
      if (passing && !sim.skipping) { passing = false; settle(); } if (sim.skipping) return; if (s.tick % 10 === 0) for (const r of Object.keys(ID) as Role[]) if (!sim.service('hearing').busy(ID[r])) walk(r);
      const n = now().id; if (n !== scene) { const was = scene; scene = n; sim.bus.emit('kid.scene', { scene: n, was }); }
      // Tucked in: the night goes by, from whenever sleep comes in the evening. The day is closed first, so that its page can be drawn.
      const tucked = sim.player.doing.act === 'sleep' && (n === 'night' || n === 'bed'); if (tucked) { if (n === 'bed') { sim.bus.emit('kid.scene', { scene: 'night', was: n }); scene = 'night'; } api.pass(7 + 1 / 3); return; }
      // Still up at a quarter to eleven: small legs give out wherever they are, and a father carries them home.
      if (n === 'night' && s.tick % 40 === 0 && hours() > 22.75) { const out = sim.player.place !== sim.service('house').home, bed = sim.service('house').spot('sleep', 'mine') ?? sim.service('house').spot('sleep')!; if (out) { sim.service('diary').add({ key: 'carried', weight: 0.9, text: '밖에서 잠들었다. 아빠가 업고 왔다. 아빠 등은 따뜻하다.', en: 'I fell asleep outside. Dad carried me home. Dad’s back is warm.', pic: { sky: 'moon', who: ['father', 'me'], what: ['house'], mood: 'glad' } }); api.note('carried.home'); scene = null; } stand(sim.player, { pose: bed.pose, furniture: bed.furniture.id }, 'sleep', sim.service('house').home); }
    },
    day() { if (grown >= 1) { const next = MADE.find(a => a > api.age()); /* Being eight is not made yet; then six goes on, and the diary says so. */ if (next) { grown = 0; sim.player.born = Math.floor(sim.now - next * YEAR); sim.bus.emit('kid.birthday', { age: next }); } } },
    save: () => ({ holds, notes, grown, gained, scene, begun }) as unknown as Json, load(d) { const x = d as unknown as { holds: typeof holds; notes: typeof notes; grown: number; gained?: typeof gained; scene: SceneId; begun: number }; ({ holds, notes, grown, scene, begun } = x); gained = x.gained ?? { day: 0, by: 0 }; },
  });
  void PLAYER; void HOUR;
} });
