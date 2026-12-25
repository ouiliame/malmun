import { clamp, dist, PLAYER, toLocal, toWorld, turn, type Json, type PlaceId, type Pose, type Rng, type Sim, type Vec3 } from '../../core';
import { ID, near, type Idea, type PetId, type Said } from '../contract';
import { corner, newBeast, prop, type Feet } from './feet';
import { CARROT, CRAB, type Act, type Beast, type Prop } from './types';

const S = 20;
/** Whose they are: the street's. A cat gives you its trust in its own time; pigeons want crumbs; the rabbit wants quiet; a crab wants to be left alone. */
export function makeWild(sim: Sim, feet: Feet, R: Rng, cry: (b: Beast, what: string) => void, dog: () => Beast) {
  let hissed = -999, all: Beast[] = [], crumbs: { at: Vec3; left: number }[] = [], was: Vec3 = { x: 0, y: 0, z: 0 }, pace = 0; const props: Prop[] = [];
  const air = () => sim.service('hearing'), D = () => sim.service('days'), me = () => sim.player, T = (sec: number) => sim.tick + Math.round(sec * S), of = (k: Beast['kind']) => all.filter(b => b.kind === k);
  const go = (b: Beast, k: string, sec = 9999, more: Partial<Beast['goal']> = {}) => { b.goal = { k, until: T(sec), ...more }; }, pose = (b: Beast, act: Act, sec: number) => go(b, 'pose', sec, { act });
  const speak = (b: Beast, text: string, en: string) => { if (near(b.pose, me().pose) < 12) air().say(b.id, { text, en }); };
  const outside = (place: PlaceId | null, side: number, out: number): Pose | null => { const d = place && sim.plan.doors.get(sim.place(place).doors[0]); if (!d) return null; const G = sim.service('ground'), from = { ...toWorld(d.at, 0, 1.4), y: d.at.y }, q = toWorld(d.at, side, out), n = G.walk({ ...from, y: G.under(from.x, from.z, d.at.y + 0.5) }, q.x - from.x, q.z - from.z, 0.3, 1); return { ...open(n), yaw: d.at.yaw }; };
  /** The nearest open ground: never inside a house, a wall or the sea. */
  const open = (p: { x: number; z: number; y: number }): Vec3 => { const taken = (x: number, z: number) => !!sim.plan.waterAt(x, z) || [...sim.plan.buildings.values()].some(b => { if (Math.abs(b.x - x) > 60 || Math.abs(b.z - z) > 60) return false; const l = toLocal(b, x, z); return Math.abs(l.x) < b.w / 2 + 0.35 && Math.abs(l.z) < b.d / 2 + 0.35; }); for (let r = 0; r < 12; r += 0.4) for (let a = 0; a < 6.28; a += 0.5) { const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (!taken(x, z)) return { x, z, y: sim.service('ground').under(x, z, p.y + 0.5) }; } return p; };

  const solid = (c: Pose) => sim.service('ground').set('kid.hutch', [{ shape: 'box', x: c.x, z: c.z, hx: 0.45, hz: 0.31, yaw: c.yaw, y0: c.y, y1: c.y + 0.55 }]);

  function init(): void {
    const h = sim.service('house'), cat = (id: string, text: string, en: string, at: Pose | null, look: number, fond: number) => { if (at) all.push(newBeast(`pet:${id}`, 'cat', text, en, at, look, fond, { k: 'idle', until: 0 })); };
    cat('bori', '치즈 고양이', 'the ginger cat', outside(h.shop, 1.9, 1.1), 1, 0.45); cat('kkami', '까만 고양이', 'the black cat', outside(h.next, -1.8, 1), 2, 0.2); cat('godeungeo', '고등어 고양이', 'the tabby cat', outside(h.home, -3.4, 1.3), 3, 0.32);
    const n = h.kindergarten, B = sim.plan.buildings.get(sim.place(n).building!)!, acorn = sim.service('interiors').of(n)!.rooms.some(r => r.id === 'gym'), c = acorn ? { ...toWorld(B, 5.05, 5.36), y: B.baseY, yaw: B.yaw + Math.PI } : corner(sim, n, null, [], 0.75); solid(c); props.push(prop('nursery:hutch', 'hutch', c), prop('nursery:carrots', 'carrots', { ...c, ...toWorld(c, 0.95, 0.05) })); const r = newBeast('pet:tosuni', 'rabbit', '토순이', 'Tosuni the rabbit', c, 1, 0.4); r.place = n; all.push(r);
    const flock = (at: Pose | null, k: string, many: number) => { if (!at) return; for (let i = 0; i < many; i++) { const a = R.range(0, 6.28), d = R.range(0.3, 2.2), q = { x: at.x + Math.cos(a) * d, z: at.z + Math.sin(a) * d }, p = newBeast(`pet:${k}${i}`, 'pigeon', '비둘기', 'a pigeon', { ...q, y: sim.service('ground').under(q.x, q.z, at.y + 0.5), yaw: a }, i % 4, 0.2); p.home = { ...at }; all.push(p); } };
    flock(outside(h.home, 6, 5.5), 'gugu', 6); const g = h.playground && sim.place(h.playground).area; flock(g ? { x: (g.x0 + g.x1) / 2, z: g.z1 + 1.5, y: sim.plan.heightAt((g.x0 + g.x1) / 2, g.z1 + 1.5), yaw: 0 } : outside(n, 5, 6), 'bidul', 7);
    // Crabs come up on the quay stones by the sea wall, and out of the mud of the flats.
    for (let i = 0; i < 11; i++) { const mud = i > 4, x = (mud ? -285 : 178) + R.range(-5, 5), z = mud ? 277 + R.range(-6, 6) : 281.5 + R.range(-2.5, 2); all.push(newBeast(`pet:crab${i}`, 'crab', '게', 'a crab', { ...open({ x, z, y: sim.plan.heightAt(x, z) }), yaw: R.range(0, 6.28) }, i % 3, 0)); }
  }

  // ---------- being spoken to ----------
  function heard(s: Said, reach: (b: Beast) => number): void {
    const t = s.text, from = s.by === PLAYER ? me().pose : s.pose;
    for (const b of all) {
      if (b.id === s.by || near(b.pose, from) > 14) continue; // Small ears are better than ours: a whisper carries further to them.
      const c = s.loud === 'whisper' && (b.kind === 'cat' || b.kind === 'rabbit') && b.place === s.place && dist(b.pose, from) < 6 ? 1 : reach(b); if (c < 0.5) continue; const d = dist(b.pose, from), loud = s.loud === 'shout' && s.place === b.place; if (s.by !== PLAYER && s.to !== b.id && !loud) continue;
      if (b.kind === 'pigeon') { if (loud && d < 7) fly(b); else if (/구\s?구/.test(t) && d < 9) { go(b, 'crumb', 9, { to: { ...from, yaw: 0 }, n: 1 }); } continue; }
      if (b.kind === 'crab') { if (loud) go(b, 'hide', 6); continue; }
      if (b.kind === 'rabbit') { if (b.place !== me().place) continue; if (loud) { b.fear = 1; go(b, 'hide', 9); b.fond = clamp(b.fond - 0.02); cry(b, 'thump'); const w = sim.people.get(ID.teacher); if (s.by === PLAYER && w && w.place === b.place && D().known('tosuni.shouted')?.day !== D().day()) { D().note('tosuni.shouted'); air().say(w.id, { text: '토순이가 깜짝 놀랐어요. 작은 소리로 불러 볼까요?', en: 'Tosuni had a fright. Shall we call her in a small voice?', to: PLAYER }); } } else if (/토순|이리\s?와|당근|깡[총충]|bunny|rabbit|carrot/i.test(t)) { b.fond = clamp(b.fond + (s.loud === 'whisper' ? 0.05 : 0.02)); go(b, 'come', 10); } continue; }
      // Cats. They know they are meant; whether they come is another matter.
      if (loud) { b.fear = 1; b.fond = clamp(b.fond - 0.03); flee(b); continue; } const bori = b.id === 'pet:bori' && /보리|bori/i.test(t); if (bori) { if (s.by === PLAYER && !D().known('bori.found')) { D().note('bori.found'); D().grow('finding Bori', 0.08); b.name = { text: '보리', en: 'Bori' }; } b.fond = clamp(b.fond + 0.3); b.gaze = s.by; go(b, 'come', 12); speak(b, '냐아아!', 'Miaow!'); continue; }
      if (!/나비|야옹|냐[아옹]|고양|이리\s?와|쯧|치즈|까미|고등어|kitty|cat|meow|come/i.test(t) && s.gist.who !== b.id && s.to !== b.id) continue; b.gaze = s.by; if (/싫|저리\s?가|바보|안\s?돼/.test(t)) { b.fond = clamp(b.fond - 0.03); flee(b); continue; } b.fond = clamp(b.fond + (s.loud === 'whisper' ? 0.045 : 0.025));
      if (R.chance(b.fond + 0.15)) go(b, 'come', 12); else pose(b, 'listen', 3); if (/야옹|냐|meow/i.test(t) || R.chance(0.45)) { speak(b, R.pick(['야옹.', '냐아.', '미야옹?']), R.pick(['Miaow.', 'Mew.', 'Miaow?'])); }
    }
  }
  const flee = (b: Beast) => { const p = me().pose, a = Math.atan2(b.pose.x - p.x, b.pose.z - p.z) + R.range(-0.6, 0.6), n = sim.service('ground').walk(b.pose, Math.sin(a) * 5, Math.cos(a) * 5, 0.16, 0.35); go(b, 'flee', 4, { to: { ...n, yaw: a } }); };
  const fly = (b: Beast) => { if (b.act === 'fly') return; const a = R.range(0, 6.28), r = R.range(3, 9), x = b.home.x + Math.cos(a) * r, z = b.home.z + Math.sin(a) * r; feet.act(b, 'fly'); go(b, 'fly', R.range(3, 5.5), { to: { x, z, y: sim.service('ground').under(x, z, b.home.y + 0.5), yaw: a } }); b.up = true; cry(b, 'flap'); };

  // ---------- one twentieth of a second ----------
  function step(): void {
    const p = me(), k = dog(); pace = pace * 0.85 + Math.min(6, dist(was, p.pose) * S) * 0.15; was = { x: p.pose.x, y: p.pose.y, z: p.pose.z };
    if (sim.tick % 20 === 0) for (const i of sim.items.values()) if (i.at.in === 'world' && i.at.pose && dist(i.at.pose, p.pose) < 30) { if (i.type === CRAB) { const c = of('crab').find(x => x.goal.k === 'held') ?? of('crab')[0]; feet.put(c, i.at.pose); go(c, 'hide', 7); sim.items.delete(i.id); } else if (/bread|cookie|biscuit|snack|rice|samgak|tteok/.test(i.type) && p.place === null && of('pigeon').some(b => dist(b.pose, (i.at as { pose: Vec3 }).pose) < 9)) { crumbs.push({ at: { ...i.at.pose }, left: 14 }); sim.items.delete(i.id); } }
    for (const b of all) { if (Math.abs(b.pose.x - p.pose.x) > 45 || Math.abs(b.pose.z - p.pose.z) > 45) continue; b.fear = Math.max(0, b.fear - 0.003); b.speed = 0; const d = near(b.pose, p.pose), over = sim.tick >= b.goal.until, scared = dist(k.pose, b.pose) < (b.kind === 'cat' ? 2.6 : 2) && k.place === b.place && k.act !== 'sleep' ? k : null;
      if (b.kind === 'cat') cat(b, d, over, !!scared); else if (b.kind === 'pigeon') bird(b, d, over, !!scared); else if (b.kind === 'rabbit') rabbit(b, d, over); else crab(b, d, over); }
  }
  function cat(b: Beast, d: number, over: boolean, dogNear: boolean): void {
    const p = me(), g = b.goal; if (dogNear && g.k !== 'flee' && b.act !== 'arch') { if (sim.tick - hissed > 500) { hissed = sim.tick; pose(b, 'arch', 2.2); speak(b, '하악!', 'Hsss!'); } else flee(b); return; }
    if (d < 2.6 && pace > 2.4 && g.k !== 'flee' && b.fond < 0.75) { b.fond = clamp(b.fond - 0.01); flee(b); return; }
    switch (g.k) {
      case 'flee': if (over || !g.to || feet.to(b, g.to, 4.6, 0.3) || feet.stuck(b) > 8) pose(b, 'listen', 5); return;
      case 'come': if (over || feet.stuck(b) > 30) { pose(b, 'sit', 6); return; } if (feet.to(b, p.pose, 1.15, b.fond > 0.5 ? 0.42 : 1.3)) { if (b.fond > 0.5) { pose(b, 'rub', 5); cry(b, 'purr'); D().note('cat.friend'); } else pose(b, 'sit', 7); } return;
      case 'pose': if (g.act === 'rub') { const a = (sim.tick - b.since) * 0.045 + b.look, x = p.pose.x + Math.cos(a) * 0.36, z = p.pose.z + Math.sin(a) * 0.36; if (d < 0.9) { b.pose.x += (x - b.pose.x) * 0.2; b.pose.z += (z - b.pose.z) * 0.2; b.pose.yaw = -a; } } feet.act(b, g.act!); if (['sit', 'listen'].includes(g.act!)) feet.face(b, p.pose, 0.12); if (over) { if (b.fond > 0.62 && d < 5 && R.chance(0.5)) go(b, 'come', 10); else go(b, 'idle', R.range(6, 14)); } return;
      default: if (dist(b.pose, b.home) > 3 && d > 4) { feet.to(b, b.home, 0.9, 0.4); if (feet.stuck(b) > 40) b.home = { ...b.pose }; return; } if (b.act === 'walk' || b.act === 'run' || b.act === 'stand' || over) { feet.act(b, R.pick(['loaf', 'groom', 'sit', 'sleep', 'stretch', 'knead'] as Act[])); go(b, 'idle', R.range(7, 16)); } if (d < 3.2 && b.act === 'sleep' && R.chance(0.01)) feet.act(b, 'listen');
    }
  }
  function bird(b: Beast, d: number, over: boolean, dogNear: boolean): void {
    const g = b.goal; if (g.k === 'fly' && g.to) { const l = dist(b.pose, g.to), t = clamp((g.until - sim.tick) / S / 2); b.pose.yaw += turn(b.pose.yaw, Math.atan2(g.to.x - b.pose.x, g.to.z - b.pose.z)) * 0.2; const v = Math.min(l, 0.28); if (l > 0.02) { b.pose.x += ((g.to.x - b.pose.x) / l) * v; b.pose.z += ((g.to.z - b.pose.z) / l) * v; } const high = g.to.y + Math.min(3.4, (sim.tick - b.since) * 0.09) * t; b.pose.y += (high - b.pose.y) * 0.22; feet.act(b, 'fly'); if (over) { b.up = false; b.pose.y = g.to.y; go(b, 'idle', 3); feet.act(b, 'stand'); } return; }
    if ((d < 2 && pace > 2.1) || d < 0.55 || dogNear) { for (const o of of('pigeon')) if (dist(o.pose, b.pose) < 4 && o.act !== 'fly' && R.chance(0.75)) fly(o); fly(b); if (pace > 2.1 && d < 2) D().note('pigeons.chased'); return; }
    const c = crumbs.find(x => x.left > 0 && dist(x.at, b.pose) < 9), aim = c ? c.at : g.k === 'crumb' && g.to && !over ? g.to : null;
    if (aim) { if (dist(b.pose, aim) < (c ? 0.35 + (b.look % 4) * 0.12 : 0.95)) { feet.act(b, 'peck'); feet.face(b, aim, 0.3); if (c) { c.left -= 0.04; if (c.left <= 0) { crumbs = crumbs.filter(x => x !== c); D().note('pigeons.fed'); } } } else feet.to(b, aim, 1, 0.3); return; }
    if (over) { if (R.chance(0.55)) { feet.act(b, 'peck'); go(b, 'idle', R.range(1, 3.5)); } else { const a = R.range(0, 6.28), r = R.range(0.3, 2.6); go(b, 'stroll', 4, { to: { x: b.home.x + Math.cos(a) * r, z: b.home.z + Math.sin(a) * r, y: b.pose.y, yaw: a } }); } return; }
    if (g.k === 'stroll' && g.to) { if (feet.to(b, g.to, 0.55, 0.12) || feet.stuck(b) > 6) go(b, 'idle', R.range(1, 3)); } else if (b.act === 'walk') feet.act(b, 'stand');
  }
  function rabbit(b: Beast, d: number, over: boolean): void {
    const g = b.goal, p = me(), h = props[0].at, front = toWorld(h, 0, 0.75);
    if (d < 1.8 && pace > 2.4 && g.k !== 'hide') { b.fear = 1; go(b, 'hide', 6); cry(b, 'thump'); return; }
    switch (g.k) {
      case 'hide': if (dist(b.pose, h) > 0.2 && feet.stuck(b) < 14) { feet.to(b, h, 3, 0.15, 'hop'); return; } if (dist(b.pose, h) > 0.2) feet.put(b, h); feet.act(b, sim.tick % 50 < 12 ? 'thump' : 'hide'); if (over) go(b, 'out', 6); return;
      case 'come': if (over || feet.stuck(b) > 30) { go(b, 'idle', 5); return; } if (feet.to(b, p.pose, 1.3, 0.55, 'hop')) pose(b, b.fond > 0.7 ? 'flop' : 'listen', 6); return;
      case 'pose': feet.act(b, g.act!); if (g.act !== 'flop') feet.face(b, p.pose, 0.1); if (over) go(b, 'idle', 5); return;
      case 'out': if (over || feet.to(b, { ...front, y: h.y }, 1.1, 0.3, 'hop')) go(b, 'idle', 5); return;
      default: if (over) { const n = R.next(); if (n < 0.5) { feet.act(b, 'nibble'); go(b, 'idle', R.range(3, 7)); } else if (n < 0.75) { feet.act(b, 'groom'); go(b, 'idle', 3); } else go(b, 'roam', 5, { to: feet.about({ ...front, y: h.y }, 1.6, R, 0.4) }); } else if (g.k === 'roam' && g.to) { if (feet.to(b, g.to, 1.1, 0.25, 'hop') || feet.stuck(b) > 8) go(b, 'idle', 1); }
    }
  }
  function crab(b: Beast, d: number, over: boolean): void {
    const g = b.goal, p = me().pose; if (g.k === 'held') return; if (g.k !== 'hide' && ((d < 2.4 && pace > 1.9) || (d < 0.8 && pace > 0.9))) { const a = Math.atan2(b.pose.x - p.x, b.pose.z - p.z), n = sim.service('ground').walk(b.pose, Math.sin(a) * 1.4, Math.cos(a) * 1.4, 0.08, 0.2); go(b, 'hide', R.range(6, 11), { to: { ...n, yaw: 0 } }); }
    // Sideways, always.
    const side = (to: Vec3, v: number) => { const l = dist(b.pose, to); if (l < 0.06) return true; const n = sim.service('ground').walk(b.pose, ((to.x - b.pose.x) / l) * Math.min(l, v / S), ((to.z - b.pose.z) / l) * Math.min(l, v / S), 0.06, 0.2); b.pose.yaw += turn(b.pose.yaw, Math.atan2(to.x - b.pose.x, to.z - b.pose.z) + Math.PI / 2) * 0.4; b.speed = dist(n, b.pose) * S; b.pose.x = n.x; b.pose.z = n.z; b.pose.y = n.y; feet.act(b, 'walk'); return b.speed < 0.01; };
    if (g.k === 'hide') { if (g.to && !side(g.to, 2.2)) return; delete g.to; feet.act(b, 'hide'); if (over && d > 1.2) go(b, 'idle', 2); return; } if (g.k === 'pose') { feet.act(b, g.act!); if (over) go(b, 'idle', 2); return; }
    if (g.k === 'stroll' && g.to) { if (side(g.to, 0.5) || over) go(b, 'idle', R.range(1, 4)); return; } feet.act(b, 'stand'); if (over) { if (R.chance(0.3)) pose(b, 'pinch', 1.6); else { const a = R.range(0, 6.28), r = R.range(0.4, 2); go(b, 'stroll', 5, { to: { x: b.home.x + Math.cos(a) * r, z: b.home.z + Math.sin(a) * r, y: b.pose.y, yaw: 0 } }); } }
  }

  return {
    all: () => all, props, init, heard, step,
    /** A hand laid on one of them. */
    pet(b: Beast): boolean {
      b.gaze = PLAYER; if (b.kind === 'pigeon') { fly(b); return true; } if (b.kind === 'crab') { pose(b, 'pinch', 1.6); return true; } if (b.kind === 'rabbit') { b.fond = clamp(b.fond + 0.06); D().note('tosuni.petted'); pose(b, b.fond > 0.6 ? 'flop' : 'listen', 5); return true; }
      if (b.fond < 0.38) { b.fond = clamp(b.fond + 0.02); if (R.chance(0.5)) { flee(b); return true; } pose(b, 'arch', 1.4); return true; } b.fond = clamp(b.fond + 0.05); pose(b, b.fond > 0.6 ? 'flop' : 'rub', 5); D().note(`cat.petted.${b.id.slice(4)}`); speak(b, '골골골…', '(purring)'); return true;
    },
    feed(b: Beast, concept: string): boolean { if (b.kind === 'crab') return false; if (b.kind === 'rabbit') { const good = /carrot|cabbage|lettuce|apple|vegetable/.test(concept); if (!good) { pose(b, 'listen', 2); return false; } b.fond = clamp(b.fond + 0.18); pose(b, 'nibble', 6); D().note('tosuni.fed'); D().grow('feeding the rabbit', 0.02); return true; } if (b.kind === 'pigeon') { crumbs.push({ at: { ...b.pose }, left: 10 }); return true; } b.fond = clamp(b.fond + (/fish|mackerel|squid|anchovy|chicken|egg|clam/.test(concept) ? 0.3 : 0.14)); pose(b, 'eat', 4); D().note(`cat.fed.${b.id.slice(4)}`); return true; },
    /** Quick and gentle, or it is down its hole. */
    catch(b: Beast): boolean { if (b.goal.k === 'hide' && b.act === 'hide') return false; go(b, 'held'); D().note('crab.caught'); return true; }, free(): void { for (const b of of('crab')) if (b.goal.k === 'held' && ![...sim.items.values()].some(i => i.type === CRAB)) go(b, 'hide', 5); },
    greens: () => { props[1].full = Math.max(0, props[1].full - 0.1); return CARROT; },
    ideas(): Idea[] {
      const p = me(), by = (k: Beast['kind'], r: number) => all.filter(b => b.kind === k && b.place === p.place && dist(b.pose, p.pose) < r).sort((a, b) => dist(a.pose, p.pose) - dist(b.pose, p.pose))[0], o: Idea[] = [], c = by('cat', 7), b = by('pigeon', 7), r = by('rabbit', 6), k = by('crab', 5);
      if (c) { o.push({ text: '나비야, 이리 와…', en: 'Here, puss…', kind: 'command', weight: 0.7, loud: 'whisper', to: c.id }, { text: '야옹!', en: 'Miaow!', kind: 'sound', weight: 0.5, to: c.id }); if (c.id === 'pet:bori' && !D().known('bori.found')) o.push({ text: '혹시 너, 보리야?', en: 'Are you Bori, by any chance?', kind: 'ask', weight: 0.58, loud: 'whisper', to: c.id }); }
      if (b) o.push({ text: '구구구!', en: 'Coo, coo, coo!', kind: 'sound', weight: 0.42 }); if (r) o.push({ text: '토순아, 이리 와…', en: 'Come here, Tosuni…', kind: 'command', weight: 0.66, loud: 'whisper', to: r.id }, { text: '토순아, 당근 먹을래?', en: 'Tosuni, would you like a carrot?', kind: 'give', weight: 0.6, to: r.id }); if (k && k.act !== 'hide') o.push({ text: '우와, 게다!', en: 'Wow, a crab!', kind: 'show', weight: 0.6 }); return o;
    },
    save: () => ({ all, crumbs }) as unknown as Json, load(x: Json): void { ({ all, crumbs } = x as unknown as { all: Beast[]; crumbs: typeof crumbs }); },
  };
}
export type Wild = ReturnType<typeof makeWild>;
export const isWild = (id: PetId): boolean => id !== 'pet:kong';
