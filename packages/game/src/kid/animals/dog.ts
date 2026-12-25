import { clamp, dateOf, dist, PLAYER, toWorld, type Json, type PersonId, type Pose, type Rng, type Sim, type Vec3 } from '../../core';
import { call, CAST, soft } from '../cast';
import { ID, near, type Ear, type Idea, type PetId, type Said } from '../contract';
import { corner, newBeast, prop, type Feet } from './feet';
import { BALL, SOCK, type Act, type Beast, type Prop, type Trick } from './types';
import { SAY, told, type Order, type Told } from './words';

export const DOG: PetId = 'pet:kong';
const S = 20, POSE: Partial<Record<Trick, [Act, number]>> = { sit: ['sit', 9], paw: ['paw', 4.5], high: ['high', 3], down: ['lie', 10], dead: ['dead', 6], spin: ['spin', 1.6], belly: ['roll', 6], nose: ['nose', 2.4] };
const START: Record<Trick, number> = { sit: 0.92, wait: 0.6, paw: 0.7, high: 0.05, come: 0.85, down: 0.5, dead: 0.1, spin: 0.25, belly: 0.55, fetch: 0.5, drop: 0.3, nose: 0.15, quiet: 0.45 };

/** 콩이. He knows some words, wants most things, and learns by what happens next. */
export function makeDog(sim: Sim, feet: Feet, R: Rng, cry: (b: Beast, what: string) => void, others: () => Beast[]) {
  let dog!: Beast, skill = { ...START }, ties: [string, Trick, number][] = [], names: [string, Ear, number][] = [], last: { trick: Trick; words: string[]; at: number; done: boolean } | null = null, called = -999, nag = 0, bowl = 0, out = false, stole = 0, trip = 90, away = 0, told1 = 0, days = 0, bark = 0;
  const props: Prop[] = [], trail: Vec3[] = [], air = () => sim.service('hearing'), D = () => sim.service('days'), house = () => sim.service('house'), me = () => sim.player, T = (sec: number) => sim.tick + Math.round(sec * S);
  const go = (k: string, sec = 9999, more: Partial<Beast['goal']> = {}) => { dog.goal = { k, until: T(sec), n: 0, ...more }; }, follow = () => go('follow'), pose = (a: Act, sec: number) => go('pose', sec, { act: a });
  let loud = 0; /* He tells the pigeons once, not all morning. */
  const speak = (text: string, en: string) => { if (sim.tick < bark || (text === '멍! 멍멍!' && sim.tick < loud)) return; bark = T(1.4); if (text === '멍! 멍멍!') loud = T(120); air().say(DOG, { text, en }); };
  const kin = () => [ID.mother, ID.father, ID.grandmother].map(i => sim.people.get(i)!).filter(p => p && p.doing.act !== 'sleep' && p.doing.act !== 'gone' && p.place === dog.place).sort((a, b) => dist(a.pose, dog.pose) - dist(b.pose, dog.pose))[0];
  /** A grown-up of the house says something about it, when nobody else is speaking. */
  const aside = (key: string, text: string, en: string, to: Ear = PLAYER, gesture?: string, once = 1): boolean => { const k = kin(); if (!k || near(k.pose, me().pose) > 9 || air().busy() || (D().known(`kong.${key}`)?.day === D().day() && once)) return false; D().note(`kong.${key}`); air().say(k.id, { text, en, to, ...(gesture ? { gesture } : {}) }); return true; };
  const boy = () => sim.player.name.given;

  /** Where the feet of whoever sleeps in the child's bed are, on top of the cover. */
  const foot = (down = D().scene().id === 'wake' ? -0.1 : 0.31): Pose | null => { const s = house().spot('sleep', 'mine') ?? house().spot('sleep'); if (!s) return null; const f = s.furniture, b = sim.plan.buildings.get(sim.place(house().home).building!)!, c = toWorld(b, f.x, f.z), q = toWorld({ ...c, yaw: b.yaw + f.yaw }, f.w * 0.24, f.d * down); return { ...q, y: s.pose.y + (f.rest ?? 0.5) + 0.03, yaw: b.yaw + f.yaw + (down < 0 ? 0.35 : 2.5) }; };
  const door = (): Pose => { const d = sim.plan.doors.get(sim.place(house().home).doors[0])!.at, i = { x: d.x - Math.sin(d.yaw) * 0.75, z: d.z - Math.cos(d.yaw) * 0.75 }; return { ...i, y: d.y, yaw: d.yaw }; };
  const at = (k: Prop['kind']) => props.find(p => p.kind === k)!, home = () => dog.place === house().home, outing = () => { const s = D().scene().id; return out || s === 'free' || s === 'walk_home'; };

  // ---------- learning ----------
  /** What came just before the kindness is what he remembers. */
  function reward(by: number): void { dog.joy = clamp(dog.joy + 0.35); dog.fond = clamp(dog.fond + 0.02); if (!last || sim.tick > last.at + 10 * S || !last.done) return; skill[last.trick] = clamp(skill[last.trick] + by * (1.1 - skill[last.trick])); for (const w of last.words) { const t = ties.find(x => x[0] === w && x[1] === last!.trick); if (t) { t[2] = clamp(t[2] + 0.34); if (t[2] > 0.65 && t[2] < 1) { D().note(`kong.learned.${last.trick}`); D().grow('teaching', 0.04); } } else ties.push([w, last.trick, 0.34]); } last = null; }
  const adhoc = (): Trick | null => ({ sit: 'sit', lie: 'down', roll: 'belly', dead: 'dead', spin: 'spin', paw: 'paw' } as Partial<Record<Act, Trick>>)[dog.act] ?? null;
  function trick(t: Trick, y: Told, by: Ear): boolean {
    const far = near(dog.pose, me().pose) > 2.6, busy = ['steal', 'chase', 'eat', 'bring'].includes(dog.goal.k) ? 0.3 : 0, chance = skill[t] + (y.named || sim.tick - called < 5 * S ? 0.12 : 0) + dog.fond * 0.12 - busy - dog.ill * 0.6 - (y.tone.polite ? 0.1 : 0) - (y.tone.loud === 'shout' && t !== 'come' ? 0.1 : 0) - nag * 0.04, done = R.chance(chance);
    nag = last?.trick === t && sim.tick - last.at < 6 * S ? nag + 1 : 0; last = { trick: t, words: y.strange, at: sim.tick, done }; sim.bus.emit('kid.trick', { trick: t, done, word: y.strange[0] ?? '' }); dog.gaze = by;
    // Half learnt, he offers the thing he knows best.
    if (!done) { if (t === 'high' || t === 'nose') return pose('paw', 3), false; if (t === 'dead') return pose('lie', 3), false; if (t === 'wait') return go('drool', 2.2), false; pose('tilt', 2.4); return false; }
    if (t === 'come') { if (dog.goal.k === 'steal') go('tease', 5); else go('come', 9); return true; } if (t === 'wait') { go('wait', 7 + skill.wait * 26, { to: { ...dog.pose } }); return true; } if (t === 'drop') { letGo(); return true; } if (t === 'quiet') { bark = T(25); pose('sit', 5); return true; }
    if (t === 'fetch') { const i = thrown(); if (i) go('fetch', 14, { item: i.id }); else pose('tilt', 3); return !!i; }
    if (dog.goal.k === 'wait' || dog.goal.k === 'drool') { if (t === 'sit') return true; } const [a, sec] = POSE[t]!; if (far && by === PLAYER) go('come', 8, { act: a, n: sec }); else pose(a, sec); return true;
  }
  /** A spot before you, a little to the right, where the lens has room: a dog wants to be seen. */
  const before = (m: number, side: number): Pose => { const p = me().pose, x = Math.sin(p.yaw) * m + Math.cos(p.yaw) * side, z = Math.cos(p.yaw) * m - Math.sin(p.yaw) * side, n = sim.service('ground').walk(p, x, z, 0.16, 0.35); return { ...n, yaw: p.yaw + Math.PI }; };
  const thrown = () => [...sim.items.values()].filter(i => i.at.in === 'world' && (i.type === BALL || i.type === SOCK || /ball|stick|frisbee/.test(i.type)) && dist(i.at.pose, dog.pose) < 25).sort((a, b) => b.made - a.made)[0];
  const letGo = () => { if (!dog.mouth) { pose('tilt', 2); return; } const i = [...sim.items.values()].find(x => x.type === dog.mouth && x.at.in === 'place' && x.at.furniture === 'kong'), p = dog.pose; if (i) sim.shift(i.id, { in: 'world', pose: { x: p.x + Math.sin(p.yaw) * 0.3, y: p.y, z: p.z + Math.cos(p.yaw) * 0.3, yaw: p.yaw } }, null); if (dog.mouth === SOCK) { stole = 0; D().note('kong.gave_back'); } dog.mouth = null; pose('sit', 5); dog.joy = 0.8; };
  const grab = (id: string) => { const i = sim.items.get(id as `i:${string}`); if (!i || i.at.in !== 'world') return false; sim.shift(i.id, { in: 'place', id: dog.place ?? house().home, furniture: 'kong' }, null); dog.mouth = i.type; return true; };

  // ---------- being spoken to ----------
  /** Everything said near him, by anybody. Returns whether it was for him and he took it in. */
  function heard(s: Said, clear: number, meant: boolean): boolean {
    if (!dog || s.by === DOG) return false; const y = told(s.text, s.loud, dog.name.text); if (y.named) called = sim.tick; if (clear < 0.4) { if (y.named || s.loud === 'shout') { dog.gaze = s.by; if (dog.goal.k === 'nap') pose('listen', 2); } return false; }
    // Names, by hearing them: somebody is called, and somebody is there.
    if (s.by.startsWith('p:')) for (const p of sim.people.values()) if (p.name.given.length > 1 && s.text.includes(p.name.given) && dist(p.pose, dog.pose) < 10) { const n = names.find(x => x[0] === p.name.given); if (n) n[2]++; else names.push([p.name.given, p.id, 1]); }
    if (y.about && s.to !== DOG) { dog.gaze = s.by; if (dog.goal.k === 'follow') pose('listen', 1.6); return false; }
    if (!y.named && !meant && !(sim.tick - called < 6 * S && y.order)) return false; if (dog.goal.k === 'sick' && y.order !== 'poorly' && y.order !== 'good' && y.order !== 'love') { dog.gaze = s.by; pose('sick', 4); return true; }
    dog.gaze = s.by; if (dog.act === 'sleep' && s.loud === 'whisper' && !y.named) return false;
    if (y.tone.polite && y.order && s.by === PLAYER) aside('polite', '하하, 콩이한테는 “앉아” 하면 돼. 콩이는 네 동생이잖아.', 'Ha ha, with Kong you just say “앉아”. He’s your little brother, after all.', PLAYER, 'laugh');
    if (y.tone.stern && y.order !== 'no' && y.order !== 'drop') { dog.fear = clamp(dog.fear + 0.35); dog.fond = clamp(dog.fond - 0.01); } else if (y.tone.sweet) { dog.joy = clamp(dog.joy + 0.25); dog.fear = 0; }
    // A word you taught him yourself.
    if (!y.order || (y.order === 'come' && !y.strange.length)) for (const w of y.strange) { const t = ties.filter(x => x[0] === w).sort((a, b) => b[2] - a[2])[0]; if (t && t[2] > 0.6) return trick(t[1], { ...y, strange: [] }, s.by), true; }
    if (y.order && y.order in skill) { trick(y.order as Trick, y, s.by); return true; }
    if (y.order) { order(y.order, y, s); return true; }
    if (!y.named && s.to !== DOG) { if (dog.goal.k === 'follow') pose('tilt', 1.6); return false; }
    // A new word while he happens to be doing something: praise him now and he will put the two together.
    if (y.strange.length) { const t = last && sim.tick - last.at < 6 * S && last.done ? last.trick : adhoc(); if (t) last = { trick: t, words: y.strange, at: sim.tick, done: true }; if (dog.goal.k === 'follow' || dog.goal.k === 'nap') pose('tilt', 2.6); else dog.gaze = s.by; if (R.chance(0.4)) { const k = SAY.sit; aside('teach', `콩이는 그 말 몰라. “${k[0].replace('!', '')}” 해 봐.`, `Kong doesn’t know that word. Try “${k[0].replace('!', '')}”.`); } return true; }
    if (y.named) { if (dog.goal.k === 'wait' || dog.goal.k === 'drool') return true; if (dog.goal.k === 'steal') { go('tease', 5); return true; } if (near(dog.pose, where(s.by)) > 2.2) go('come', 8, { who: s.by }); else pose('wag', 2.4); }
    return y.named;
  }
  const where = (e: Ear | null | undefined): Pose => (e?.startsWith('p:') ? sim.people.get(e as PersonId)?.pose : others().find(o => o.id === e)?.pose) ?? me().pose;
  function order(o: Order, y: Told, s: Said): void {
    const k = dog.goal.k;
    if (o === 'eat') { if (k === 'wait' || k === 'drool') { if (bowl > 0) { if (k === 'wait') { last = { trick: 'wait', words: [], at: sim.tick, done: true }; reward(0.14); D().grow('feeding Kong', 0.03); aside('waited', `우와, 콩이가 ${soft(boy())} 말을 잘 듣네!`, 'Wow, Kong really listens to you!', PLAYER, 'clap'); } go('eat', 7); return; } } if (bowl > 0) go('tobowl', 12); else go('ask', 6, { to: at('bowl').at }); return; }
    if (o === 'hungry') { go('ask', 7, { to: at('bowl').at }); return; } if (o === 'good') { if (y.tone.asks) return; if (k === 'eat') return; reward(0.08); if (k !== 'wait' && k !== 'drool') pose(['sit', 'paw', 'lie', 'dead', 'roll'].includes(dog.act) ? dog.act : 'wag', 3); return; }
    if (o === 'love' || o === 'kiss') { reward(0.03); go('come', 7, { act: 'lick', n: 2.4, who: s.by }); return; } if (o === 'sorry') { dog.fear = 0; go('come', 6, { act: 'lick', n: 2 }); return; }
    if (o === 'who') { pose('guilty', stole || k === 'steal' || D().known('kong.sock')?.day === D().day() ? 6 : 3.4); return; }
    if (o === 'no') { if (k === 'steal' || dog.mouth) { if (R.chance(skill.drop + 0.35)) { last = { trick: 'drop', words: [], at: sim.tick, done: true }; letGo(); pose('guilty', 3.5); } else go('tease', 4); return; } if (k === 'drool' || k === 'tobowl') { trick('wait', y, s.by); return; } dog.fear = clamp(dog.fear + 0.3); pose('guilty', 3.2); return; }
    if (o === 'walk') { dog.joy = 1; if (home()) { out = true; go('door', 40); speak('멍! 멍멍!', 'Woof! Woof woof!'); } else { out = true; pose('bow', 2); } return; } if (o === 'follow') { out = true; pose('wag', 1.2); return; }
    if (o === 'home') { out = false; if (home()) go('nap', 90); else go('homeward', 60); return; } if (o === 'sleep') { go(D().scene().id === 'bed' || me().doing.act === 'sleep' ? 'feet' : 'nap', 120); return; } if (o === 'up') { go('feet', 60); return; } if (o === 'off') { if (dog.up) hopOff(); return; }
    if (o === 'poorly') { if (dog.ill > 0.3) { dog.ill = clamp(dog.ill - 0.04); D().note('kong.comforted'); } else pose('tilt', 2); return; }
    if (o === 'where' || o === 'to') { const w = whom(s.text); if (w) go('lead', 30, { who: w }); else pose('tilt', 2.6); return; }
  }
  /** Whose name he heard, if he knows it. */
  const whom = (t: string): Ear | null => { for (const r of Object.keys(CAST) as (keyof typeof CAST)[]) if (t.includes(CAST[r].call[0].replace(/이$/, '')) && (['mother', 'father', 'grandmother', 'sibling'].includes(r) || names.some(n => n[1] === ID[r] && n[2] > 1))) return ID[r]; return names.find(n => n[2] > 1 && t.includes(n[0]))?.[1] ?? null; };
  const hopOff = () => { const n = feet.about({ ...dog.pose, y: (house().room('mine') ?? me().pose).y }, 1.3, R, 0.7), b = house().spot('sleep', 'mine'); feet.put(dog, b && dist(n, b.pose) > 2.4 ? b.pose : n); };

  // ---------- one twentieth of a second ----------
  /** Trotting ahead of you he does not trot out of the front door: without leave he stops at it. */
  function step(): void {
    const was = home() && !outing() ? { x: dog.pose.x, y: dog.pose.y, z: dog.pose.z } : null; live(); if (was && !home() && !outing() && dog.place === null) { const yaw = dog.pose.yaw; feet.put(dog, { ...dog.pose, ...was, yaw }, dog.up); dog.place = house().home; feet.act(dog, 'stand'); }
  }
  function live(): void {
    const p = me(), asleep = p.doing.act === 'sleep', g = dog.goal, d = near(dog.pose, p.pose), over = sim.tick >= g.until, scene = D().scene().id, n = trail.at(-1);
    if (!n || dist(n, p.pose) > 0.45) { trail.push({ x: p.pose.x, y: p.pose.y, z: p.pose.z }); if (trail.length > 160) trail.shift(); } dog.speed = 0; dog.fear = Math.max(0, dog.fear - 0.004); dog.joy = Math.max(asleep ? 0.05 : 0.18, dog.joy - 0.0012);
    if (want && sim.tick >= want && !asleep && ['follow', 'nap'].includes(g.k) || (want && sim.tick >= want && g.k === 'pose')) return theft();
    if (dog.gaze === null || sim.tick % 200 === 0) dog.gaze = PLAYER; const rest = (a: Act) => feet.act(dog, a);
    switch (g.k) {
      case 'feet': { const f = foot(); if (!f) return follow(); if (!dog.up) { if (dist(dog.pose, f) > 1.7 && feet.stuck(dog) < 30) { feet.to(dog, { ...f, y: dog.pose.y }, 1.6, 1.6); return; } feet.put(dog, f, true); rest('jump'); return; }
        if (sim.tick - dog.since < 12 && dog.act === 'jump') return; if (asleep) { const late = scene === 'wake' && sim.tick > 18 * S; if (late && dog.act !== 'lick') { const b = house().spot('sleep', 'mine')!; dog.pose.x += (b.pose.x - dog.pose.x) * 0.45; dog.pose.z += (b.pose.z - dog.pose.z) * 0.45; dog.pose.yaw = Math.atan2(b.pose.x - dog.pose.x, b.pose.z - dog.pose.z); rest('lick'); cry(dog, 'yip'); } else if (!late) rest(sim.tick < 34 && scene === 'wake' ? 'sleep' : scene === 'wake' ? (sim.tick < 64 ? 'listen' : 'wag') : 'sleep'); return; }
        if (scene === 'bed' || scene === 'night') { rest('sleep'); if (dist(dog.pose, p.pose) > 4) { hopOff(); follow(); } return; } hopOff(); pose('stretch', 1.8); return; }
      case 'pose': rest(g.act!); if (!['sleep', 'roll', 'dead', 'spin', 'stretch', 'guilty', 'scratch', 'sniff', 'pee', 'bow'].includes(g.act!)) feet.face(dog, where(dog.gaze), 0.14); if (over) { if (g.act === 'spin') pose('wag', 1.5); else if (dog.ill > 0.35) go('sick'); else follow(); } return;
      case 'come': { const you = !g.who || g.who === PLAYER, w = you && me().place === dog.place ? before(1.05, -0.6) : where(g.who); if (over || feet.stuck(dog) > 50) return follow(); if (feet.to(dog, w, dist(dog.pose, w) > 1.6 ? 3.9 : 1.6, you ? 0.22 : 0.75)) { if (g.act) pose(g.act, g.n || 3); else pose('wag', 2.6); dog.joy = clamp(dog.joy + 0.2); } return; }
      case 'wait': rest(sim.tick - dog.since < 60 && dog.act === 'sit' ? 'sit' : 'tremble'); if (dog.act !== 'tremble' && dog.act !== 'sit') rest('sit'); feet.face(dog, bowl > 0 ? at('bowl').at : p.pose, 0.1); if (over) { if (bowl > 0 && near(dog.pose, at('bowl').at) < 1.4) go('eat', 7); else follow(); } return;
      case 'tobowl': if (over || feet.stuck(dog) > 60) return follow(); if (feet.to(dog, lip(), 3.6, 0.16)) go('drool', 3.6); return;
      case 'drool': rest('beg'); feet.face(dog, sim.tick % 60 < 34 ? p.pose : at('bowl').at, 0.12); if (over) { if (bowl > 0 && dist(dog.pose, at('bowl').at) < 1) go('eat', 7); else follow(); } return;
      case 'eat': if (dist(dog.pose, lip()) > 0.2 && feet.stuck(dog) < 20) { feet.to(dog, lip(), 1.2, 0.14); return; } feet.face(dog, at('bowl').at, 0.3); rest('eat'); if (sim.tick % 14 === 0) cry(dog, 'kibble'); bowl = Math.max(0, bowl - 1 / (6 * S)); at('bowl').full = bowl; dog.fed = clamp(dog.fed + 0.006); if (bowl <= 0 || over) { bowl = at('bowl').full = 0; dog.joy = 1; D().note('kong.fed'); pose('wag', 3); } return;
      case 'ask': if (dog.act !== 'beg' && !feet.to(dog, lip(), 3, 0.2) && feet.stuck(dog) < 60) return; rest('beg'); feet.face(dog, p.pose, 0.2); if (over) follow(); return;
      case 'fetch': { const i = g.item && sim.items.get(g.item); if (!i || i.at.in !== 'world' || over || feet.stuck(dog) > 40) return follow(); if (feet.to(dog, i.at.pose, 4.6, 0.32)) { grab(i.id); go('bring', 12); } return; }
      case 'bring': if (over) { letGo(); return; } if (d < 1.1) { if (R.chance(skill.drop + 0.25)) { last = { trick: 'fetch', words: [], at: sim.tick, done: true }; letGo(); pose('bow', 2.5); } else go('tease', 5); return; } feet.to(dog, p.pose, 3.4, 0.9); return;
      // Something of yours in his mouth, and the best game there is.
      case 'steal': { const i = g.item && sim.items.get(g.item); if (!dog.mouth) { if (!i || i.at.in !== 'world' || over) return follow(); if (feet.to(dog, i.at.pose, 3, 0.3)) { grab(i.id); stole = 3; D().note('kong.sock'); go('tease', 14, { to: ahead(1.7) }); } return; } go('tease', 9); return; }
      case 'tease': if (!dog.mouth) return follow(); if (over && stole <= 0) { letGo(); return; } if (g.to) { if (feet.to(dog, g.to, 4, 0.35) || feet.stuck(dog) > 12) { delete g.to; rest('bow'); } return; } rest('bow'); feet.face(dog, p.pose, 0.25); if (d < 1.25) { if (--stole <= 0) { letGo(); return; } g.to = feet.about(dog.pose, 3.2, R, 1.5); g.until = T(9); cry(dog, 'yip'); } else if (over) { stole--; g.until = T(6); } return;
      case 'door': { if (!home() || me().place !== dog.place) return follow(); const q = door(); if ((g.n ?? 0) < 1) { rest('spin'); if (sim.tick - dog.since > 1.5 * S) g.n = 1; return; } if (dist(dog.pose, q) > 0.5 && feet.stuck(dog) < 50) { feet.to(dog, q, 3.6, 0.45); return; } feet.face(dog, sim.tick % 90 < 50 ? p.pose : toWorld(q, 0, 3), 0.2); rest(sim.tick % 160 < 50 ? 'jump' : 'whine'); if (sim.tick % 160 === 0) cry(dog, 'whine'); if (over) follow(); return; }
      case 'lead': { const w = sim.people.get(g.who as PersonId); if (!w || over || feet.stuck(dog) > 60) return follow(); if (dist(dog.pose, w.pose) < 1.1) { speak('멍!', 'Woof!'); pose('wag', 4); dog.gaze = w.id; D().note('kong.found'); return; } if (d > 3.5) { rest('stand'); feet.face(dog, p.pose, 0.3); return; } if (feet.inside(w.pose) !== dog.place && !dog.place) { const l = sim.service('streets').route(sim.plan, dog.pose, w.pose, 'foot')?.points.find(q => dist(q, dog.pose) > 0.6); feet.to(dog, l ?? w.pose, 2, 0.3); return; } if (feet.inside(w.pose) !== dog.place) { go('door', 8, { n: 1 }); return; } feet.to(dog, w.pose, 1.9, 1); return; }
      case 'chase': { const o = others().find(x => x.id === g.who); if (!o || over || dist(o.pose, dog.pose) > 16) { pose('wag', 2); return; } if (dog.act !== 'run' && sim.tick % 40 === 0) speak('멍! 멍멍!', 'Woof! Woof woof!'); if (feet.to(dog, o.pose, 4.2, 1.2) || feet.stuck(dog) > 15) pose(o.kind === 'cat' ? 'bow' : 'wag', 2.5); return; }
      case 'nap': { const c = at('cushion').at; if (dog.place === house().home && dist(dog.pose, c) > 0.25 && feet.stuck(dog) < 50) { feet.to(dog, c, 1.3, 0.2); return; } rest(sim.tick - dog.since < 40 && dog.act !== 'sleep' ? 'lie' : 'sleep'); if (over || (d < 1.6 && !asleep && R.chance(0.004))) pose('stretch', 1.8); return; }
      case 'sick': { const c = at('cushion').at; if (home() && dist(dog.pose, c) > 0.25 && feet.stuck(dog) < 50) feet.to(dog, c, 0.7, 0.2); else rest('sick'); if (dog.ill < 0.2) { pose('stretch', 2); D().note('kong.better'); } else if (d < 4 && sim.tick % 340 === 0) { speak('끼잉…', '(a small whine)'); } return; }
      case 'homeward': if (home() || over || d > 26) { feet.put(dog, at('cushion').at); go('nap', 60); return; } feet.to(dog, sim.service('streets').route(sim.plan, dog.pose, house().home, 'foot')?.points.find(q => dist(q, dog.pose) > 0.6) ?? door(), 2.4, 0.3); return;
      default: with_you(d, asleep, scene);
    }
  }
  const lip = (): Pose => { const b = at('bowl').at; return { ...b, x: b.x + Math.sin(b.yaw) * 0.3, z: b.z + Math.cos(b.yaw) * 0.3 }; };
  /** Nothing in particular: near you if he may, and up to something. */
  function with_you(d: number, asleep: boolean, scene: string): void {
    const p = me(), same = p.place === dog.place; if (dog.ill > 0.35) return go('sick'); if (asleep && home()) return go('feet'); if (bowl > 0 && home() && dog.fed < 0.95) return go('tobowl', 12);
    if (!same) {
      // You went out. With leave he is at your heels; without, he sits behind the door.
      if (home() && !outing()) { if (away === 0) away = sim.tick; const q = door(); if (sim.tick - away > 25 * S) return go('nap', 400); if (dist(dog.pose, q) > 0.5 && feet.stuck(dog) < 40) feet.to(dog, q, 2, 0.45); else { feet.act(dog, 'whine'); feet.face(dog, toWorld(q, 0, 3), 0.2); if (sim.tick % 150 === 0) cry(dog, 'whine'); } return; }
      // The door has fallen to: he noses it open.
      if (home() && p.place === null) { const q = door(); if (dist(dog.pose, q) > 0.6 && feet.stuck(dog) < 40) feet.to(dog, q, 3.8, 0.5); else { const o = toWorld(q, 0, 1.6); feet.put(dog, { ...o, y: sim.service('ground').under(o.x, o.z, q.y + 0.5), yaw: q.yaw }); dog.joy = 1; } return; }
      if (dog.place === null && p.place === house().home && feet.stuck(dog) > 6 && dist(dog.pose, door()) < 2.6) { feet.put(dog, door()); return; }
      if (dog.place === null && p.place !== null && p.place !== house().home) { feet.act(dog, 'sit'); feet.face(dog, p.pose, 0.05); if (d > 40) feet.put(dog, at('cushion').at); return; } // He waits outside.
    } else away = 0;
    if (d > 24) { if (home()) return; const b = trail.at(-14); if (b && outing()) feet.put(dog, b); else feet.put(dog, at('cushion').at); return; }
    // On the move together he trots ahead and looks round for you.
    const going = dist(was, p.pose) > 0.02; was = { x: p.pose.x, y: p.pose.y, z: p.pose.z }; pace = clamp(pace + (going ? 0.12 : -0.05)); if (same && d < 6 && pace > 0.3 && feet.stuck(dog) < 10) { const a = before(dog.place ? 1.2 : 2, dog.place ? -0.6 : -1), l = dist(dog.pose, a); if (l > 0.3) { feet.to(dog, a, l > 1.6 ? 4.3 : l > 0.7 ? 2.6 : 1.5, 0.25); return; } feet.act(dog, 'stand'); feet.face(dog, p.pose, 0.15); return; }
    if (d > 2.3 || !same) { dog.gaze = PLAYER; let to: Vec3 = p.pose; if (!same || d > 6 || feet.stuck(dog) > 8) { let i = trail.length - 1, best = i, bd = 9; for (; i >= 0; i--) { const q = dist(trail[i], dog.pose); if (q < bd) { bd = q; best = i; } } to = trail[Math.min(trail.length - 1, best + 2)] ?? to; } feet.to(dog, to, d > 5 ? 4.3 : d > 2.6 ? 2.7 : 1.35, 0.4); if (feet.stuck(dog) > 70) { const b = trail.at(-3); if (b) feet.put(dog, b); } trip--; return; }
    // Beside you. He sits, looks up, and every so often something occurs to him.
    if (dog.act === 'walk' || dog.act === 'run' || dog.act === 'stand') feet.act(dog, sim.player.doing.act === 'eat' || scene === 'breakfast' || scene === 'dinner' ? 'beg' : 'sit'); feet.face(dog, where(dog.gaze), 0.1); if (--trip > 0) return; trip = Math.round(R.range(5, 13) * S);
    const cat = others().find(o => o.kind === 'cat' && dist(o.pose, dog.pose) < 7), birds = others().find(o => o.kind === 'pigeon' && dist(o.pose, dog.pose) < 8 && o.act !== 'fly'); if (!dog.place && (cat || birds) && R.chance(0.7)) { speak('멍! 멍멍!', 'Woof! Woof woof!'); go('chase', 6, { who: (birds ?? cat)!.id }); return; }
    const i = R.next(); if (!dog.place) pose(i < 0.45 ? 'sniff' : i < 0.6 ? 'pee' : i < 0.8 ? 'wag' : 'shake', i < 0.6 ? 2.6 : 1.8); else if (i < 0.2) pose('scratch', 2.2); else if (i < 0.36) pose('lie', 12); else if (i < 0.5) pose('roll', 5); else if (i < 0.62) pose('bow', 2); else if (i < 0.72 && !dog.mouth) { const b = thrown(); if (b?.type === BALL) go('fetch', 9, { item: b.id }); else pose('sniff', 2.6); } else pose(i < 0.86 ? 'paw' : 'tilt', 2.6);
  }

  // ---------- what the day brings him ----------
  function scene(s: string): void {
    if (s === 'dress' && (D().day() === 1 || D().day() % 3 === 0)) want = T(1.5); // Not every single morning.
    if (s === 'bed' && home()) go('feet'); if (s === 'gate' || s === 'circle') out = false; if (s === 'walk_home') bowlTime = false; if (s === 'dinner' || s === 'breakfast') bowlTime = true;
  }
  /** On the floor where you are looking. */
  const ahead = (m: number): Pose => { const p = me().pose; return { ...sim.service('ground').walk(p, Math.sin(p.yaw) * m, Math.cos(p.yaw) * m, 0.12, 0.35), yaw: p.yaw + 1 }; };
  /** Your sock, the moment you need it. */
  function theft(): void { want = 0; if (dog.ill < 0.3 && D().scene().id !== 'night') { const m = house().room('mine') ?? me().pose, sock = [...sim.items.values()].find(i => i.type === SOCK) ?? sim.make(SOCK, 1, PLAYER, { in: 'world', pose: { x: m.x, y: m.y, z: m.z, yaw: 1 } }); if (sock.at.in !== 'person') { sim.shift(sock.id, { in: 'world', pose: ahead(1.35) }, null); if (home() && me().place === dog.place) { hopOffIf(); go('steal', 20, { item: sock.id }); } } } }
  let bowlTime = false, want = 0, pace = 0, was: Vec3 = { x: 0, y: 0, z: 0 }; const hopOffIf = () => { if (dog.up) hopOff(); };
  return {
    get dog() { return dog; }, props, heard, step, scene, reward, go, letGo, near: () => near(dog.pose, me().pose),
    init(): void {
      const h = house().home, c = corner(sim, h, 'living'), b = corner(sim, h, 'living', [c], 0.3); props.push(prop('kong:cushion', 'cushion', c), prop('kong:bowl', 'bowl', b, 0));
      dog = newBeast(DOG, 'dog', '콩이', 'Kong', foot() ?? c, 1, 0.75, { k: 'feet', until: 1e9 }); dog.home = { ...c }; dog.up = true; dog.act = 'sleep'; dog.place = h; dog.joy = 0.1;
      const m = feet.about(c, 1.2, R); sim.make(BALL, 1, PLAYER, { in: 'world', pose: m });
    },
    /** Once a city minute: hunger, illness, and what people of the house say about him. */
    minute(): void {
      dog.fed = clamp(dog.fed - 0.0009); if (dog.ill > 0) { const was = dog.ill; dog.ill = clamp(dog.ill - (me().doing.act === 'sleep' ? 0.0016 : 0.0005)); if (was >= 0.2 && dog.ill < 0.2) D().note('kong.better'); } if (sim.skipping) return; const h = dateOf(sim.now).hours, together = home() && me().place === dog.place && me().doing.act !== 'sleep';
      if (!together || air().busy()) return; const s = D().scene().id;
      if (dog.mouth === SOCK) aside('sock_seen', '어? 콩이가 또 양말 물고 갔네! “놔!” 해 봐.', 'Oh? Kong’s run off with a sock again! Try saying “놔!”'); else if (dog.ill > 0.4) aside('ill_seen', '콩이가 밥도 안 먹고 누워만 있네. 어디 아픈가 봐. 살살 쓰다듬어 줘.', 'Kong won’t eat, he just lies there. I think he’s poorly. Stroke him gently.');
      else if (D().known('kong.better')?.day === D().day() && (D().known('kong.ill')?.day ?? 99) < D().day() + 1) aside('well', '콩이 이제 다 나았나 봐! 꼬리 흔드는 것 좀 봐.', 'I think Kong’s all better! Look at that tail go.'); else if (bowlTime && bowl <= 0 && dog.fed < 0.6 && s !== 'wake') { if (aside('feed', `${call(boy())}, 콩이 밥 좀 줄래? 배고픈가 봐.`, 'Would you give Kong his food? I think he’s hungry.')) go('ask', 9, { to: at('bowl').at }); } else if (bowl > 0 && dog.goal.k === 'drool') aside('wait_word', '“기다려!” 하고, “먹어!” 하는 거야.', 'First you say “wait!”, and then “eat!”');
      else if (h > 18.6 && h < 21) { const k = kin(); if (k && near(k.pose, dog.pose) < 4 && aside('kin', '콩이야, 손! 옳지, 잘한다.', 'Kong, paw! There’s a good boy.', DOG)) { dog.gaze = k.id; pose('paw', 5); } }
      if (dog.act === 'whine') void h;
    },
    day(): void { days++; if (days === 2 && !D().known('kong.ill')) this.sicken(0.7, 'grass'); dog.fed = Math.min(dog.fed, 0.4); stole = 0; },
    sicken(by: number, why: string): void { dog.ill = clamp(dog.ill + by); if (dog.ill > 0.35) { D().note('kong.ill'); D().note(`kong.ill.${why}`); if (dog.goal.k !== 'feet') go('sick'); } },
    /** The child has come home after a long time. */
    greet(): void { if (dog.ill > 0.35) return; dog.joy = 1; hopOffIf(); go('come', 8, { act: 'jump', n: 3.2 }); speak('멍멍! 멍!', 'Woof woof! Woof!'); aside('home', '콩이가 하루 종일 기다렸어.', 'Kong has been waiting for you all day.'); },
    pour(): boolean { if (bowl > 0.5) return false; bowl = at('bowl').full = 1; if (dog.ill > 0.35) return true; if (home()) { hopOffIf(); go('tobowl', 14); } return true; }, bowl: () => bowl,
    /** Food from the hand. */
    feed(concept: string): void { if (/chocolate|onion|grape|garlic|coffee|alcohol/.test(concept)) { if (!aside('chocolate', '안 돼! 콩이는 그거 먹으면 배 아파.', 'No! That gives Kong a bad tummy.', PLAYER, undefined, 0)) void 0; D().note('kong.bad_food'); this.sicken(0.5, 'food'); return; } dog.fed = clamp(dog.fed + 0.2); reward(0.16); pose('eat', 2.4); D().note('kong.treat'); },
    pet(): void { const lying = dog.act === 'roll' || dog.act === 'lie' || dog.act === 'sleep'; if (dog.ill > 0.2) { dog.ill = clamp(dog.ill - 0.05); D().note('kong.comforted'); dog.joy = 0.5; return; } if (dog.up && dog.act === 'sleep') { pose('wag', 2); dog.up = true; go('feet'); return; } reward(0.05); if (dog.goal.k === 'wait' || dog.goal.k === 'drool' || dog.goal.k === 'eat') return; pose(lying || (dog.fond > 0.8 && R.chance(0.35)) ? 'roll' : 'wag', 4); if (R.chance(0.3)) cry(dog, 'pant'); },
    ideas(): Idea[] {
      const d = near(dog.pose, me().pose), N = dog.name.text, I = (text: string, en: string, weight: number, kind: Idea['kind'] = 'command'): Idea => ({ text, en, kind, weight, to: DOG }); if (d > (dog.place === me().place ? 9 : 5) || me().doing.act === 'sleep') return []; const k = dog.goal.k, T1 = (t: Trick, w: number, call = false) => I(call ? `${N}야, ${SAY[t][0]}` : SAY[t][0], call ? `Kong, ${SAY[t][1][0].toLowerCase()}${SAY[t][1].slice(1)}` : SAY[t][1], w);
      if (k === 'drool' || k === 'tobowl') return [T1('wait', 0.97), I('먹어!', 'Go on, eat!', 0.8)]; if (k === 'wait') return [I(bowl > 0 ? '먹어!' : '이리 와!', bowl > 0 ? 'Go on, eat!' : 'Come here!', 0.98), I('옳지, 기다려…', 'Good boy, wait…', 0.8)]; if (dog.mouth) return [T1('drop', 0.96), I('안 돼, 콩이야!', 'No, Kong!', 0.86), T1('come', 0.6)];
      if (dog.ill > 0.35) return [I('콩이야, 아파?', 'Kong, are you poorly?', 0.9), I('콩이야, 사랑해.', 'I love you, Kong.', 0.7, 'love')]; if (last?.done && sim.tick - last.at < 9 * S) return [I('옳지, 잘했어!', 'Good boy, well done!', 0.93, 'praise'), T1('paw', 0.5)]; if (k === 'pose' && dog.act === 'guilty') return [I('괜찮아, 이리 와.', 'It’s all right, come here.', 0.85), I('누가 그랬어?', 'Who did this?', 0.6)];
      const tricks = (['sit', 'paw', 'belly', 'spin', 'dead', 'high', 'nose', 'down'] as Trick[]), next = tricks[Math.floor(sim.tick / 400) % tricks.length], b = thrown(); return d > 2.6 ? [T1('come', 0.62, true), ...(b && b.type === BALL ? [T1('fetch', 0.5)] : [])] : [T1('sit', 0.52, true), T1(next === 'sit' ? 'paw' : next, 0.46), ...(home() && !outing() ? [I('산책 갈까?', 'Shall we go for a walk?', 0.44)] : [T1('come', 0.35, true)])];
    },
    out(yes?: boolean): boolean { if (yes !== undefined) out = yes; return outing(); },
    learnt: () => ({ tricks: { ...skill }, words: ties.map(([word, t, sure]) => ({ word, trick: t, sure })), names: [...['엄마', '아빠', '할머니', '가온'], ...names.filter(n => n[2] > 1).map(n => n[0])] }), hurry: () => { trip = 0; },
    save: () => ({ dog, skill, ties, names, last, called, nag, bowl, out, stole, trip, days, bowlTime, want }) as unknown as Json,
    load(x: Json): void { const s = x as unknown as { dog: Beast; skill: typeof skill; ties: typeof ties; names: typeof names; last: typeof last; called: number; nag: number; bowl: number; out: boolean; stole: number; trip: number; days: number; bowlTime: boolean; want: number }; ({ dog, skill, ties, names, last, called, nag, bowl, out, stole, trip, days, bowlTime, want } = s); at('bowl').full = bowl; },
  };
  void told1;
}
export type Dog = ReturnType<typeof makeDog>;
