import { dateOf, dist, PLAYER, type Json, type PersonId, type Registry, type Vec3 } from '../../core';
import { call, soft } from '../cast';
import { roman } from '../../lang/ko/hangul';
import { ID, type Answer, type Idea, type Role } from '../contract';
import type { Cake, Mine } from './contract';

type Stage = 'dawn' | 'greeting' | 'which' | 'day' | 'song' | 'blow' | 'slice' | 'wall' | 'done';
interface Party { age: number; day: number; stage: Stage; since: number; line: number; flavour: Cake['flavour']; lit: number }
const AGE: Record<number, [string, string]> = { 5: ['다섯 살', 'five'], 6: ['여섯 살', 'six'], 8: ['여덟 살', 'eight'], 11: ['열한 살', 'eleven'], 15: ['열다섯 살', 'fifteen'], 20: ['스무 살', 'twenty'] };
const CAKE: Record<Cake['flavour'], [string, string]> = { strawberry: ['딸기', 'strawberry'], chocolate: ['초코', 'chocolate'], sweet_potato: ['고구마', 'sweet potato'] };
/** Candles one breath puts out. */
const BREATH = { whisper: 2, talk: 4, shout: 9 };
const DIG = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
/** 116 as it is said: 백십육. */
export const said = (n: number): string => { const h = Math.floor(n / 100), t = Math.floor(n / 10) % 10, o = n % 10; return `${h ? (h > 1 ? DIG[h] : '') + '백' : ''}${t ? (t > 1 ? DIG[t] : '') + '십' : ''}${DIG[o]}`; };
/** Visitors at the bed, a cake of one's own choosing on the dinner table, one breath for the candles, a new line on the wall. The family (src/kid/family) cooks the soup and sings. */
export function birthdays(reg: Registry, my: Mine) {
  const { sim } = reg, days = () => sim.service('days'), air = () => sim.service('hearing'), house = () => sim.service('house'), me = () => sim.player, name = () => me().name.given, latin = () => roman(name()).replace(/^./, c => c.toUpperCase()) || 'little one', M = ID.mother, F = ID.father, G = ID.grandmother;
  let p: Party | null = null, marks: { age: number; cm: number }[] = [], later = 0; const FAMILY: Role[] = ['mother', 'father', 'grandmother', 'sibling'];
  const go = (s: Stage) => { if (p) { p.stage = s; p.since = sim.tick; p.line = 0; } }, waited = () => (p ? (sim.tick - p.since) / 20 : 0), cm = () => Math.round(my.api.tall() * 100), free = () => { for (const r of FAMILY) days().hold(r, 'self.birthday', null); };
  /** The round dinner table of src/kid/family stands in the middle of the living room; this is its top. */
  const table = (): Vec3 | null => { const r = house().room('living'); return r && { x: r.x, y: r.y + 0.283, z: r.z }; };
  const years = () => AGE[p?.age ?? 6] ?? ['한 살 더', 'one more'];

  // Whoever sings, the tune is theirs; whoever blows, the candles hear how hard.
  reg.on('kid.said', q => { if (!p || !cake()) return; if (q.by !== PLAYER && /생일 축하합니다/.test(q.text)) { sim.bus.emit('kid.song', { line: /사랑하는/.test(q.text) ? 2 : 0 }); if (p.stage === 'song') { p.stage = 'blow'; p.since = sim.tick; p.line = 0; } } else if (q.by === PLAYER && p.stage === 'blow' && p.lit > 0 && /후|푸|휴|hoo|phoo|whoo|blow/i.test(q.text)) blow(q.loud); });
  reg.on('kid.birthday', e => { p = { age: e.age, day: days().day(), stage: 'dawn', since: sim.tick, line: 0, flavour: 'strawberry', lit: 0 }; days().note('self.birthday', e.age); });
  reg.system({ id: 'kid.self.birthday', order: 447, init() {
    marks = [{ age: 4, cm: cm() - 7 }, { age: 5, cm: cm() }];
    const L = (l: [string, string, string?][], then?: () => void): Answer => ({ say: l.map(([text, en, gesture]) => ({ text, en, to: PLAYER, ...(gesture ? { gesture } : {}) })), ...(then ? { then } : {}) });
    air().listen({ id: 'self.birthday', ears: [M, F, G], rank: 89, hear(h) {
      if (!p || h.said.by !== PLAYER) return null; const t = h.said.text;
      if ((p.stage === 'which' && h.ear === M) || (p.stage === 'day' && /케이크|케익|cake/i.test(t) && /딸기|초코|고구마|strawb|choc|sweet pot/i.test(t))) { const f = (/초코|초콜|choc/i.test(t) ? 'chocolate' : /고구마|sweet potato/i.test(t) ? 'sweet_potato' : 'strawberry') as Cake['flavour']; p.flavour = f; const [ko, en] = CAKE[f]; return L([[`${ko} 케이크 먹고 싶어? 알았어!`, `You want a ${en} cake? All right!`, 'nod'], ['아빠가 저녁에 사 오실 거야.', 'Daddy will bring it this evening.'], ['그 전에 미역국부터! 생일에는 미역국이지.', 'But first, seaweed soup! A birthday means seaweed soup.']], () => { if (p?.stage === 'which') { free(); go('day'); } }); }
      if (/후|푸|휴|hoo|phoo|whoo|blow/i.test(t) && ['blow', 'slice'].includes(p.stage) && days().known('birthday.wished')?.day === days().day()) return p.lit - BREATH[h.said.loud] > 0 ? { say: [] } : L([['와아! 다 껐다! 축하해!', 'Hooray! All out! Happy birthday!', 'clap']]);
      if (p.stage === 'slice' && h.ear !== G && /살|six|여섯|\b6\b/i.test(t)) return L([[`${years()[0]}! 우와, 다 컸네.`, `${years()[1][0].toUpperCase()}${years()[1].slice(1)}! Wow, so grown up.`, 'clap']], () => go('wall'));
      if (/고마|감사|thank/i.test(t) && (p.stage === 'which' || p.stage === 'slice')) return L([['우리한테 와 줘서 엄마가 더 고마워.'.replace('엄마', h.ear === F ? '아빠' : h.ear === G ? '할머니' : '엄마'), 'Thank you for coming to us.', 'hug']]); return null;
    } });
    air().suggest('self.birthday', (): Idea[] => { if (!p) return []; const I = (text: string, en: string, weight: number, kind: Idea['kind']): Idea => ({ text, en, weight, kind }); if (p.stage === 'which') return (Object.keys(CAKE) as Cake['flavour'][]).map((f, i) => I(`${CAKE[f][0]} 케이크!`, `${CAKE[f][1][0].toUpperCase()}${CAKE[f][1].slice(1)} cake!`, 0.99 - i * 0.005, 'want')); if (p.stage === 'blow') return [{ ...I('후~!', 'Hooo!', 0.99, 'sound'), loud: 'shout' }]; if (p.stage === 'slice') return [I(`${years()[0]}!`, `${years()[1][0].toUpperCase()}${years()[1].slice(1)}!`, 0.99, 'tell'), I('고마워!', 'Thank you!', 0.95, 'thank')]; return p.day === days().day() ? [I('오늘 내 생일이야!', 'It’s my birthday today!', 0.8, 'tell')] : []; });
    air().listen({ id: 'self.birthday.anyone', ears: 'anyone', rank: 60, hear(h) { if (!p || p.day !== days().day() || h.said.by !== PLAYER || !/생일|birthday/i.test(h.said.text) || !h.ear.startsWith('p:')) return null; const y = (sim.now - sim.person(h.ear as PersonId).born) / (84 * 86400); return y < 4 ? L([['추카해!', 'Happy bird-day!', 'clap']]) : y < 13 ? L([['진짜? 생일 축하해!', 'Really? Happy birthday!', 'clap'], [`이제 ${years()[0]}이야?`, `So you’re ${years()[1]} now?`]]) : h.ear === ID.teacher ? L([[`와, 생일 축하해요! 이제 ${years()[0]}이에요?`, `Oh, happy birthday! Are you ${years()[1]} now?`, 'clap']]) : L([['아이고, 생일이야? 축하해!', 'Oh, is it your birthday? Many happy returns!', 'clap'], ['몇 살이 됐어?', 'How old are you now?']]); } });
    sim.service('hands').provide('self.cake', c => { const k = cake(); return p && k && k.lit > 0 && p.stage === 'blow' && Math.hypot(k.at.x - c.pose.x, k.at.z - c.pose.z) < 2.2 ? [{ id: 'self:candles', name: { text: '촛불', en: 'the candles' }, at: k.at, verbs: ['use'], as: { use: { text: '촛불 끄기', en: 'Blow out the candles' } }, rank: 6 }] : []; }); sim.service('hands').handle('use', 80, t => { if (t.id !== 'self:candles') return false; air().say(PLAYER, { text: '후~!', en: 'Hooo!', loud: 'talk' }); return true; });
  },
    step(s) {
      if (!p || sim.skipping || s.tick % 5) return; const h = dateOf(sim.now).hours, home = house().home, here = me().place === home, m = sim.person(M), f = sim.person(F), room = house().room('mine');
      if (p.day !== days().day()) { if (p.stage !== 'done') { free(); note(); } p = null; return; }
      switch (p.stage) {
        case 'dawn': if (h < 7 || !room) return; if (h > 9) { go('day'); return; } { const b = me().pose, a = Math.atan2(room.x - b.x, room.z - b.z) || 0; (['grandmother', 'sibling'] as Role[]).forEach((r, i) => { const w = a + [0.3, -0.6][i], d = [1, 0.85][i]; days().hold(r, 'self.birthday', { at: { x: b.x + Math.sin(w) * d, y: b.y, z: b.z + Math.cos(w) * d, yaw: w + Math.PI }, act: 'stand', run: r === 'sibling' }, 88); }); } go('greeting'); return;
        // Grandmother and the little one are first at the bed. The mother asks about the cake once she has said good morning.
        case 'greeting': { const g = sim.person(G); if (p.line === 0 && dist(g.pose, me().pose) < 1.9 && !air().busy()) { p.line = 1; my.tell(G, [[`아이고, 우리 ${soft(name())} 벌써 ${years()[0]}이네. 생일 축하해!`, `Oh my, our ${latin()} is ${years()[1]} already. Happy birthday!`, 'clap']], () => { my.tell(ID.sibling, [['추카해! 추카해!', 'Happy bird-day! Happy bird-day!', 'clap']], free); }); }
          if (waited() > 40) free(); if (days().known('mother.good_morning')?.day === p.day && dist(m.pose, me().pose) < 3.4 && !air().busy()) { if (++p.line < 12) return; go('which'); my.tell(M, [['저녁에 케이크 먹자. 무슨 케이크 먹고 싶어?', 'We’ll have cake this evening. What kind would you like?'], ['딸기? 초코? 고구마?', 'Strawberry? Chocolate? Sweet potato?']]); } else if (h > 9.5) { free(); go('day'); } return; }
        case 'which': if (waited() > 45 && !air().busy()) { my.tell(M, [['그럼 딸기 케이크로 하자!', 'Strawberry it is, then!']]); free(); go('day'); } return;
        case 'day': if (days().scene().id === 'dinner' && here && table()) { p.lit = p.age; days().note('self.party'); go('song'); } return;
        // The song comes from the table; the candles wait for a breath after it.
        case 'song': if (days().scene().id === 'dinner' || waited() < 120) return; p.lit = 0; go('wall'); return;
        case 'blow': if (waited() > 26 && !air().busy()) { p.since = sim.tick; if (++p.line > 2) { p.lit = 0; out(); } else my.tell(ID.sibling, [['내가! 내가 후~', 'Me! Me blow! Hooo!', 'cheer']], () => { if (p && p.lit > 1) { p.lit--; sim.bus.emit('kid.candles', { lit: p.lit }); } }); } return;
        case 'slice': if (later && sim.tick > later && !air().busy()) { later = 0; if (sim.itemTypes.has('cake') && !sim.service('hands').holding()) sim.make('cake', 1, PLAYER, { in: 'person', id: PLAYER, hold: true }); my.tell(f.place === home ? F : M, [[`우리 ${soft(name())}, 이제 몇 살?`, `So how old is our ${latin()} now?`]]); } if (waited() > 40 && !air().busy()) go('wall'); return;
        case 'wall': if (p.line === 0) { p.line = 1; const w = wall(); if (w) days().hold('father', 'self.birthday', { at: { x: w.x + Math.sin(w.yaw + 0.6) * 1, y: w.y, z: w.z + Math.cos(w.yaw + 0.6) * 1, yaw: w.yaw + 0.6 + Math.PI }, act: 'stand' }, 88); for (const r of ['mother', 'grandmother', 'sibling'] as Role[]) days().hold(r, 'self.birthday', null); my.tell(F, [['밥 먹고 키 재 보자! 네 방 벽으로 와.', 'After dinner, let’s measure you! Come to the wall in your room.', 'point']]); } else { const w = wall(), by = w ? dist(w, me().pose) : 9; if ((by < 1.1 || waited() > 80) && p.line === 1 && !air().busy()) { p.line = 2; note(); const now = marks.at(-1)!, was = marks.at(-2)!; my.tell(F, [['똑바로 서 봐. 까치발은 안 돼!', 'Stand up straight. No tiptoes!'], [`백십육 센티! 일 년 동안 ${now.cm - was.cm}센티나 컸네.`.replace('백십육', said(now.cm)), `${now.cm} centimetres! You grew ${now.cm - was.cm} centimetres in a year.`, 'clap']], () => { free(); go('done'); }); } } return;
      }
    },
    save: () => ({ p, marks }) as unknown as Json, load(d) { ({ p, marks } = d as unknown as { p: Party | null; marks: typeof marks }); },
  });
  function note(): void { if (p && !marks.some(k => k.age === p!.age)) marks.push({ age: p.age, cm: cm() }); }
  function wall(): (Vec3 & { yaw: number }) | null { return wallOf(sim); }
  function cake(): Cake | null { if (!p || !['song', 'blow', 'slice'].includes(p.stage)) return null; const at = table(); return at && { flavour: p.flavour, candles: p.age, lit: p.lit, at }; }
  function blow(loud: 'whisper' | 'talk' | 'shout'): void { if (!p) return; p.since = sim.tick; p.lit = Math.max(0, p.lit - BREATH[loud]); sim.bus.emit('kid.candles', { lit: p.lit }); if (p.lit > 0) my.tell(G, [[`아이고, ${['', '하나', '두 개', '세 개', '네 개', '다섯 개'][p.lit]} 남았다! 한 번 더, 후~!`, `Oh, ${['', 'one', 'two', 'three', 'four', 'five'][p.lit]} left! Once more, hooo!`]]); else out(); }
  function out(): void { if (!p) return; go('slice'); days().grow('birthday', 0.05); for (const r of FAMILY) sim.act(ID[r], { do: 'gesture', what: 'clap' }); later = sim.tick + 130; }
  return { cake, marks: () => marks };
}
/** Where the heights are pencilled: a bare stretch of wall in the child's own room. */
export function wallOf(sim: Registry['sim']): (Vec3 & { yaw: number }) | null {
  const h = sim.service('house'), r = h.room('mine'), it = sim.service('interiors').of(h.home), b = sim.plan.buildings.get(sim.place(h.home).building!); if (!r || !it || !b) return null; const s = Math.sin(b.yaw), c = Math.cos(b.yaw), R = it.rooms.find(q => { const x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2; return Math.hypot(b.x + x * c + z * s - r.x, b.z + z * c - x * s - r.z) < 0.05; }); if (!R) return null;
  let best: { x: number; z: number; yaw: number; d: number } | null = null; const gaps = it.walls.flatMap(w => w.openings.map(o => { const l = Math.hypot(w.x1 - w.x0, w.z1 - w.z0) || 1; return { x: w.x0 + ((w.x1 - w.x0) * o.at) / l, z: w.z0 + ((w.z1 - w.z0) * o.at) / l, w: o.w }; }));
  for (const [x0, z0, x1, z1, yaw] of [[R.x0, R.z0, R.x1, R.z0, 0], [R.x0, R.z1, R.x1, R.z1, Math.PI], [R.x0, R.z0, R.x0, R.z1, Math.PI / 2], [R.x1, R.z0, R.x1, R.z1, -Math.PI / 2]] as const) for (let k = 0.12; k < 0.9; k += 0.06) { const x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k, d = Math.min(1.2, ...gaps.map(g => Math.hypot(g.x - x, g.z - z) - g.w / 2), ...it.furniture.filter(f => f.h > 0.3 || f.y > 0).map(f => Math.hypot(Math.max(0, Math.abs(f.x - x) - Math.max(f.w, f.d) / 2), Math.max(0, Math.abs(f.z - z) - Math.max(f.w, f.d) / 2)))); if (!best || d > best.d + 0.01) best = { x, z, yaw, d }; }
  if (!best) return null; const off = 0.06, lx = best.x + Math.sin(best.yaw) * off, lz = best.z + Math.cos(best.yaw) * off; return { x: b.x + lx * c + lz * s, y: r.y, z: b.z + lz * c - lx * s, yaw: b.yaw + best.yaw };
}
