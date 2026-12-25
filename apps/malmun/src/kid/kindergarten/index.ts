import { dist, PLAYER, type Vec3 } from '../../core';
import type { PersonId } from '../../core';
import { kidModule, type Thing } from '../contract';
import { Class } from './class';
import { enrol, idOf, EVERYONE, LAST, whoOf } from './people';
import { HIDES, mat, PLAN } from './rooms';

declare module '../../core/contracts/services' { interface ServiceMap { /** src/kid/kindergarten: the Acorn class. */ acorns: AcornService } }
export interface AcornService { /** The running class, for its own view and for tests. */ readonly class: Class; /** Who is fond of the child, best first, -1..1. */ friends(): { who: PersonId; fond: number }[]; /** The child's present game, if any. */ playing(): string | null }

/** 도토리유치원: a teacher and eleven children, their day, their games, their quarrels. */
export default kidModule({ id: 'kid.school', setup(reg) {
  enrol(); const { sim } = reg; let c!: Class;
  reg.items([{ id: 'kg_car', concept: 'item.toy_car', name: { text: '빨간 자동차', en: 'the red car' }, price: 3000, unit: 'piece', size: [0.14, 0.07, 0.07], tags: ['toy'] }, { id: 'kg_drawing', concept: 'item.drawing', name: { text: '그림', en: 'a drawing' }, price: 0, unit: 'piece', size: [0.24, 0.01, 0.17], tags: ['paper', 'made'] }]);
  reg.service('acorns', { get class() { return c; }, friends: () => EVERYONE.filter(w => w !== 'teacher').map(w => ({ who: idOf(w), fond: c.s.fond(w) })).sort((a, b) => b.fond - a.fond), playing: () => c.game?.id ?? null });
  /** The class is out at the back, and one is somewhere else. */ const yard = () => c.phase === 'outside' && !!c.mine();
  let lately = ''; const hands0 = () => c.dishes().length > 0;
  const things = (me: Vec3): Thing[] => {
    if (!c.s.present()) return c.s.near() && c.phase !== 'shut' && c.phase !== 'home' && Math.abs(sim.player.pose.y - c.s.rooms.b.baseY) < 2 ? [{ id: 'kg:in', name: { text: '유치원', en: 'the kindergarten' }, at: { ...me }, verbs: ['use'], as: { use: yard() ? { text: '마당으로 가기', en: 'Go round to the yard' } : { text: '유치원으로 들어가기', en: 'Go into the kindergarten' } }, rank: c.s.gap('teacher') < 14 || yard() ? 4.2 : 1.2 }] : []; if (c.ride) return []; const s = c.s, out: Thing[] = [], at = (x: number, z: number, y = 0.4): Vec3 => { const p = s.rooms.pose({ x, z, yaw: 0 }); return { x: p.x, y: p.y + y, z: p.z }; }, add = (id: string, ko: string, en: string, p: Vec3, verb: Thing['verbs'], rank: number, reach: number) => { if (dist(p, me) < reach) out.push({ id, name: { text: ko, en }, at: p, verbs: verb, rank }); }, playing = c.game?.id === 'hide', awake = sim.player.doing.act !== 'squat';
    if (awake) for (const h of HIDES) if (h.out === (s.me().z < -7)) add(`kg:hide:${h.id}`, h.name[0], h.name[1], at(h.x, h.z), ['hide'], playing ? 4 : 0.9, 1.7);
    const m = c.mine(); if (m && !c.seated() && !hands0()) { const far = Math.hypot(m.at.x - s.me().x, m.at.z - s.me().z) > 0.9; const nap = m.act === 'sleep', way = { text: (far ? m.to : m.on)[0], en: (far ? m.to : m.on)[1] }; out.push({ id: nap ? 'kg:mat' : 'kg:mine', name: { text: '내 자리', en: 'my place' }, at: { ...me }, verbs: [nap ? 'lie' : 'sit'], as: nap ? { lie: way } : { sit: way }, rank: 3.2 }); }
    c.dishes().forEach((d, k) => out.push({ id: `kg:dish:${d.id}`, name: { text: d.ko, en: d.en }, at: { ...me, y: me.y + 0.3 }, verbs: ['eat'], rank: 3 - k * 0.04 - (d.id === lately ? 0.6 : 0) }));
    if (s.me().z < -7) { add('kg:slide', '미끄럼틀', 'the slide', at(PLAN.slide.x, PLAN.slide.z - 1.05), ['climb'], 2, 1.5); add('kg:swing', '그네', 'the swing', at(PLAN.swings.x, PLAN.swings.z), ['play'], 2, 1.4); } else if (c.phase !== 'nap' && sim.service('needs').level('tired') > 0.6) { const m = mat(11); add('kg:mat', '내 이불', 'my quilt', at(m.x, m.z, 0.1), ['lie'], 3.5, 1.6); } return out;
  };
  reg.system({ id: 'kid.school', order: 442, init() {
    c = new Class(sim); c.plans(); const air = sim.service('hearing'), hands = sim.service('hands'), ears = EVERYONE.map(idOf);
    air.listen({ id: 'acorns', ears, rank: 58, hear: h => c.hear(h) }); air.listen({ id: 'acorns.facts', ears, rank: 67, hear: h => { const w = whoOf(h.ear); if (!w || h.said.by !== PLAYER || !h.meant || h.clear < 0.5 || !c.s.here.has(w) || c.phase === 'nap' || /이거|저거|그거/.test(h.said.text) || ['tattle', 'need'].includes(h.said.gist.kind) || c.s.ask) return null; const f = c.facts(w, h.said.text); return f ? { say: f.map(l => c.s.line(l)) } : null; } }); air.listen({ id: 'acorns.last', ears, rank: 10, hear: h => { const w = whoOf(h.ear); if (!w || h.said.by !== PLAYER || !h.meant || !c.s.here.has(w)) return null; return { say: [c.s.line(c.s.pick(`${w}/last`, LAST[w]))] }; } }); air.suggest('acorns', () => c.ideas());
    hands.provide('acorns', p => things(p.pose));
    hands.handle('hide', 20, t => { const h = HIDES.find(x => t.id === `kg:hide:${x.id}`); if (!h) return false; Object.assign(sim.player.pose, c.s.rooms.pose(h)); sim.player.doing = { act: 'squat', since: sim.now }; return true; });
    hands.handle('use', 30, t => (t.id === 'kg:in' ? (yard() ? c.settle() : c.walkTo({ x: 8.3, z: 4.7 }), true) : false));
    hands.handle('climb', 20, t => (t.id === 'kg:slide' ? (c.rideOn('slide'), true) : false)); hands.handle('play', 20, t => (t.id === 'kg:swing' ? (c.rideOn('swing'), true) : false));
    hands.handle('lie', 20, t => { if (t.id !== 'kg:mat') return false; if (c.phase === 'nap') { c.settle(); return true; } const m = mat(11); Object.assign(sim.player.pose, c.s.rooms.pose({ ...m, yaw: Math.PI })); sim.player.doing = { act: 'sleep', since: sim.now }; return true; });
    hands.handle('sit', 60, t => { if (t.id !== 'kg:mine') return false; c.settle(); return true; }); hands.handle('eat', 60, t => { if (!t.id.startsWith('kg:dish:')) return false; lately = t.id.slice(8); return c.bite(lately); });
    hands.handle('give', 20, t => { const w = whoOf(t.id), i = hands.holding(); if (!w || !i || !c.s.here.has(w)) return false; c.given(w, i); return true; });
  }, step: () => c.step(), save: () => c.save(), load: d => c.load(d) });
  reg.system({ id: 'kid.school.hush', order: 640, step: () => { if (!sim.skipping) c.hush(); } });
} });
