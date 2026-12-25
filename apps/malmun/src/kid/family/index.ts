import { dateOf, dist, PLAYER, turn, type Json, type Vec3 } from '../../core';
import { ID, kidModule, type GistKind, type Idea, type Post, type SceneId, type Thing } from '../contract';
import { chat } from './chat';
import { Home, type Kin, type Say } from './home';
import { dressUp, inPyjamas, JUMPERS, scenes, tuck, undress, wearing } from './scenes';
import { Stage } from './stage';
import { fresh, KIN, lay, morning, themeOf, type State } from './state';
import { facts } from './talk';
import { reply } from './voice';

declare module '../../core/contracts/services' { interface ServiceMap { /** src/kid/family: moods, the table, what is laid out; the view reads it. */ kidhome: FamilyHome } }
export interface FamilyHome { home: Home; stage: Stage }

/** Home. Four people with a night behind them and a day ahead, who feed, dress, bathe, scold, comfort and sing, and who also talk to each other. */
export default kidModule({ id: 'kid.family', setup(reg) {
  const { sim } = reg, h = new Home(sim), stage = new Stage(h, scenes(h));
  reg.service('kidhome', { home: h, stage });
  const scene = () => h.days.scene().id, solid = (on: boolean) => { const g = sim.service('ground'), c = h.table(); if (on) g.set('family.table', [{ shape: 'box', x: c.x, z: c.z, hx: 0.36, hz: 0.36, yaw: 0, y0: c.y, y1: c.y + 0.3 }]); else g.clear('family.table'); };
  /** The tub is solid, also for a dog who would sit in the middle of it. */
  const tubbed = (on: boolean) => { const g = sim.service('ground'), t = h.tub(); if (!on) { g.clear('family.tub'); return; } g.set('family.tub', [{ shape: 'box', x: t.x, z: t.z, hx: 0.3, hz: 0.3, yaw: 0, y0: t.y, y1: t.y + 0.26 }]); const dog = sim.service('pets').get('pet:kong'); if (dog && dog.place === h.house && dist(dog.pose, t) < 0.8) { const m = h.person('mother').pose, a = Math.atan2(t.x - m.x, t.z - m.z) + 1.2; Object.assign(dog.pose, { x: t.x + Math.sin(a) * 0.85, z: t.z + Math.cos(a) * 0.85 }); } };
  let tub = false;

  // ---------- where they are when nothing special is happening ----------
  reg.system({ id: 'kid.family', order: 440, init() {
    const d = h.days, home = h.house, at = (room: string, use: string | undefined, act: string): Post => ({ place: home, room, ...(use ? { use } : {}), act }), gate = sim.plan.brief.arrival, away: Post = { act: 'gone', at: { x: gate.x, y: sim.plan.heightAt(gate.x, gate.z), z: gate.z, yaw: 0 } }, th = () => h.st.theme;
    d.plan('mother', x => (x < 6.5 || x > 23 ? at('bedroom:0', 'sleep', 'sleep') : th() === 'short_night' && x < 8.4 ? at('living', 'sit', 'sit') : x < 8.5 || (x > 17.2 && x < 19) ? at('kitchen', 'cook', 'cook') : x < 11 ? at('bathroom', 'laundry', 'wash') : x < 13 ? at('living', 'sit', 'read') : x > 20 ? at('living', 'sit', 'sit') : at('living', 'sit', 'sit')));
    d.plan('father', (x, w) => (x < 6.8 || x > 23 ? at('bedroom:0', 'sleep', 'sleep') : w > 4 ? (x < 8.5 ? at('living', 'sit', 'read') : x > 19.4 ? at('living', 'sit', 'sit') : x < 12 ? at('living', undefined, 'floorplay') : at('living', 'sit', 'sleep')) : th() === 'short_night' && x < 7.6 ? at('kitchen', 'cook', 'cook') : x < 7.55 ? at('bathroom', 'wash', 'wash') : x < 8.2 && !h.st.leaving ? at('living', 'sit', 'sit') : x > (th() === 'gaon_ill' ? 16.6 : 17.75) ? at('living', 'sit', 'sit') : away)); // It is forty minutes from the harbour, and he is there for dinner.
    d.plan('grandmother', x => (x < 5.5 || x > 21.5 ? at('bedroom:1', 'sleep', 'sleep') : th() === 'knee' ? at('living', 'sit', 'sit') : x > 9 && x < 10.5 ? at('kitchen', 'cook', 'chop') : x > 13 && x < 14 ? at('bedroom:1', 'sleep', 'sleep') : at('living', 'sit', 'sit')));
    d.plan('sibling', x => (x < 7.4 || x > 20.5 || (x > 13 && x < 14.6) || (th() === 'gaon_ill' && x < 18.4) ? at('bedroom:0', 'sleep', 'sleep') : at('living', undefined, 'floorplay')));
    wake(); listeners(); things();
  } });
  /** A new day: how they slept, what kind of day it is. */
  function wake(birthday = false): void { const d = dateOf(sim.now), st = h.st, day = h.days.day(); if (st.day === day) return; const theme = themeOf(day, d.weekday, birthday, st.theme, sim.rng.fork(`family.${day}`).next()); st.day = day; st.vegHidden = day > 1 && h.days.known('veg.refused')?.day === day - 1; Object.assign(st, { calls: 0, next: 0, chatted: [], leaving: false, cross: false, clothes: null, shoes: 'out', bath: null, story: null, table: null, asked: 0 }); st.chatAt = sim.tick + 300; morning(st, theme); st.theme = theme; }

  // Whoever is sitting, eating or cooking stays at it while they laugh, point or clap.
  reg.action('gesture', (p, a, next) => (KIN.some(k => ID[k] === p.id) && /^(eat|sit|read|floorplay|cook|chop|wash|sleep|squat)$/.test(p.doing.act) && h.days.posted(KIN.find(k => ID[k] === p.id)!)?.act === p.doing.act ? { ok: true } : next()));

  // ---------- the scenes ----------
  const seat = (who: Kin, act = 'eat'): Post => ({ place: h.house, at: h.seat(who), act });
  function enter(s: SceneId): void {
    const st = h.st; st.called = 0; st.next = 0; if (st.carry) { sim.service('self').ride(null); st.carry = null; } if (s !== 'dress') st.zip = false; for (const k of KIN) h.hold(k, 'scene', null); if (st.table && s !== 'breakfast' && s !== 'dinner') { st.table = null; solid(false); if (h.me.doing.act === 'eat' && h.in) h.me.doing = { act: 'stand', since: sim.now }; } if (s !== 'dress') st.clothes = null; if (s !== 'bath') st.bath = null; stage.open(s);
    if (s === 'breakfast' || s === 'dinner') { st.table = lay(s, st.theme, st.day, st.vegHidden && s === 'dinner'); solid(true); h.clear(); for (const k of KIN) if (h.about(k) && !(k === 'sibling' && st.theme === 'gaon_ill')) h.hold(k, 'scene', seat(k)); }
    if (s === 'dress') { st.clothes = inPyjamas(h) ? [...JUMPERS] : null; h.hold('mother', 'scene', { place: h.house, room: 'mine', act: 'stand' }); }
    if (s === 'walk_there') { if (inPyjamas(h) && h.gap('mother') < 6) { dressUp(h, 'yellow'); h.say(h.by('mother', ['늦었다, 늦었어! 엄마가 입혀 줄게. 만세!', 'We’re late, we’re late! I’ll dress you. Arms up!'])); } if (dateOf(sim.now).weekday < 5) { const k: Kin = st.theme === 'gaon_ill' ? 'grandmother' : 'mother'; h.hold(k, 'scene', { place: h.house, at: h.door(1.5, 0.45), act: 'stand' }); } else stage.close(); }
    if (s === 'bath') { st.bath = { on: true, foam: 1, warm: true }; station(s); }
    if (s === 'bed') { station(s); if (inPyjamas(h) === false && h.in && h.gap('mother') < 12) undress(h); }
  }
  /** Where whoever washes or reads belongs in that scene. */
  function station(s: SceneId): void {
    if (s === 'bath') { const t = h.tub(), r = sim.service('house').room('living')!, a = Math.atan2(r.x - t.x, r.z - t.z); h.hold('mother', 'scene', { place: h.house, at: { x: t.x + Math.sin(a) * 0.75, y: t.y, z: t.z + Math.cos(a) * 0.75, yaw: a + Math.PI }, act: 'squat' }); }
    if (s === 'bed') { const b = sim.service('house').spot('sleep', 'mine'), who: Kin = h.st.day % 3 === 0 ? 'grandmother' : h.st.day % 3 === 1 ? 'father' : 'mother', near = (k: 0 | 1): Post => ({ place: h.house, at: h.round(k), act: k ? 'stand' : 'floorplay' }); if (b) { h.hold('mother', 'scene', near(who === 'mother' ? 0 : 1)); if (who !== 'mother') h.hold(who, 'scene', near(0)); } }
  }
  reg.on('kid.scene', e => enter(e.scene)); reg.on('kid.birthday', () => { h.st.day = 0; wake(true); });
  reg.on('kid.did', e => { stage.did(e.verb, e.thing); });

  // ---------- what goes on by itself ----------
  reg.system({ id: 'kid.family.home', order: 441, step(s) {
    if (sim.skipping) return; const st = h.st; stage.step(); if (s.tick % 10) return; const sc = scene(); under(s.tick); if (!!st.bath !== tub) tubbed((tub = !!st.bath));
    // Shoes on the wrong feet are put right before anybody gets far in them.
    if (st.shoes === 'odd' && dist(h.shoes(), h.me.pose) > 2.6) { st.shoes = 'on'; if (h.gap('mother') < 6) h.say(h.by('mother', ['잠깐, 신발! 바꿔 신자. 이쪽, 저쪽. 됐다!', 'Wait, your shoes! Let’s swap them. This one, that one. There!', { gesture: 'laugh' }])); }
    if (sc === 'wake') calling(s.tick);
    // Back to the bowl after turning to somebody.
    if (st.table) for (const k of KIN) { const at = h.days.posted(k)?.at, p = h.person(k); if (at && p.doing.act === 'eat' && !h.air.busy(ID[k])) p.pose.yaw += turn(p.pose.yaw, at.yaw) * 0.3; }
    // Coming home is an event for everybody who was there without you.
    if (h.in !== st.home) { st.home = h.in; if (h.in) st.shoes = 'out'; const hr = dateOf(sim.now).hours; if (h.in && hr > 14 && hr < 20) back(); if (!h.in && inPyjamas(h) && h.about('mother') && hr > 7 && hr < 9) h.say(h.by('mother', [`${h.full}! 잠옷 바람으로 어디 가!`, `Moon ${h.en}! Where are you off to in your pyjamas!`, { loud: 'shout' }])); }
    if (st.leaving && h.about('father') && stage.now()?.who !== 'father') h.hold('father', 'scene', null);
    if (h.about('father') !== st.fatherIn) { st.fatherIn = h.about('father'); const hr = dateOf(sim.now).hours; if (st.fatherIn && hr > 15 && h.in) { h.say([...h.by('father', ['아빠 왔다!', 'I’m home!', { loud: 'shout' }]), ...(h.about('sibling') && h.person('sibling').doing.act !== 'sleep' ? h.by('sibling', ['아빠! 아빠!', 'Daddy! Daddy!', { to: ID.father, gesture: 'cheer' }]) : [])]); } if (st.fatherIn && st.table) h.hold('father', 'scene', seat('father')); }
    // Somebody at home and not in bed by the middle of the night is carried there.
    if (sc === 'night' && h.in && h.me.doing.act !== 'sleep' && stage.idle) { if (!st.next || st.next < s.tick - 4000) { st.next = s.tick + 500; h.say(h.by('mother', ['아직 안 자? 이리 와, 엄마가 재워 줄게.', 'Still up? Come here, I’ll put you to bed.', { loud: 'whisper' }])); h.hold('mother', 'scene', { follow: 'player', act: 'stand' }); } else if (s.tick > st.next) { tuck(h); h.hold('mother', 'scene', null); st.next = 0; } }
    if (!stage.quiet) return; if (!stage.idle) come(s.tick); chat(h);
  }, minute() {
    // Faces show it; a quiet hour mends it.
    for (const k of KIN) { const st = h.st, p = h.person(k); st.mood[k] += (0.7 - st.mood[k]) * 0.004; p.needs.mood = st.mood[k]; p.needs.rested = 1 - st.tired[k] * 0.7; } }, day() { h.st.day = Math.min(h.st.day, h.days.day() - 1); wake(); },
    save: () => h.st as unknown as Json, load(d) { h.st = { ...fresh(), ...(d as unknown as State) }; if (h.st.table) solid(true); } });

  /** The mother calls from the kitchen until somebody comes; the fourth time she comes herself, and tickles. */
  function calling(tick: number): void {
    const st = h.st, d = h.days, k = 'mother.good_morning', met = d.known(k)?.day === d.day(); if (tick < 50 || h.air.busy() || st.queue.length || met) return; const near = h.gap('mother') < 3.4;
    if (near) { const asleep = h.me.doing.act === 'sleep'; if (asleep) h.me.doing = { act: 'stand', since: sim.now }; d.note(k); h.hold('mother', 'scene', null); const low = st.mood.mother < 0.45; if (asleep) h.say(h.by('mother', ['간질간질간질! 일어나라, 일어나!', 'Tickle, tickle, tickle! Up you get!', { gesture: 'laugh' }])); h.say(st.theme === 'birthday' ? h.by('mother', [`${h.call}! 생일 축하해!`, `${h.en}! Happy birthday!`, { gesture: 'hug' }]) : h.by('mother', low ? ['응, 일어났어? 엄마가 좀 피곤해. 하암…', 'Oh, you’re up. I’m a bit tired. Yawn…', { gesture: 'pat' }] : [h.pick('w.slept', [`${h.dear}, 잘 잤어?`, `어, 우리 ${h.soft} 일어났네! 잘 잤어?`]), h.pick('w.slept.en', ['Did my little one sleep well?', 'Look who’s up! Did you sleep well?']), { gesture: 'pat' }], ['배고프지? 뭐 먹을래? 밥 있고, 빵도 있어.', 'You must be hungry. What would you like? There’s rice, and there’s bread.'])); return; }
    if (tick < st.next || st.calls > 4) return; st.next = tick + 260; const c = st.calls++, late = st.theme === 'late';
    if (c === 3) h.hold('mother', 'scene', { follow: 'player', act: 'stand' }); if (c === 4) { sim.player.doing = { act: 'stand', since: sim.now }; }
    h.say(h.by('mother', ...[[late ? [`${h.call}! 늦었어! 빨리 일어나!`, `${h.en}! We’re late! Up, quick!`, { loud: 'shout' }] : [`${h.call}! 일어났어?`, `${h.en}! Are you awake?`, { loud: 'shout' }]], [[`${h.call}, 엄마 부엌에 있어. 이리 와.`, 'I’m in the kitchen, sweetheart. Come here.', { loud: 'shout' }]], [['밥 다 됐다! 식기 전에 먹자.', 'Breakfast’s ready! Let’s eat before it gets cold.', { loud: 'shout' }]], [['아직 자? 엄마가 간다!', 'Still asleep? Here I come!', { loud: 'shout' }]], [['간질간질간질! 일어나라, 일어나!', 'Tickle, tickle, tickle! Up you get!', { gesture: 'laugh' }]]][c] as never[]));
  }
  /** Called to the table, to the bath, to bed; each time from a little nearer, and then fetched by the hand. */
  function come(tick: number): void {
    const st = h.st, b = stage.now()!, sc = scene(); if (!h.in || tick < st.next || st.queue.length || h.air.busy() || h.gap(b.who) > 20) return; if (tick - st.stage.at < 160 || st.called > 2 || st.carry) return; st.next = tick + 420; if (++st.called === 2 && b.here) h.hold(b.who, 'scene', { follow: 'player', act: 'stand' }); if (st.called === 3) return act(sc); const C: Partial<Record<SceneId, [string, string][]>> = { breakfast: [[`${h.call}, 밥 식는다!`, 'Your food’s getting cold!'], ['얼른 와서 한 숟갈만 먹자.', 'Come and have just one spoonful.']], dinner: [[`${h.call}, 밥 먹자!`, 'Come and eat!'], ['식구들 다 기다린다. 얼른 와.', 'Everybody’s waiting. Come along.']], dress: [[`${h.call}, 옷 입어야지! 어디 갔어?`, 'You need to get dressed! Where have you got to?'], ['엄마가 찾으러 간다. 하나, 둘…', 'I’m coming to find you. One, two…']], bath: [['물 다 식는다! 얼른 와.', 'The water’s getting cold! Quick.'], ['오리가 심심하대.', 'Duck says he’s bored.']], bed: [['이제 진짜 잘 시간이야. 이리 와.', 'It really is bedtime now. Come here.'], ['눈이 반쯤 감겼네. 얼른 누워.', 'Your eyes are half shut. Lie down, quick.']], walk_there: [['신발 신고 나가자!', 'Shoes on, and out we go!'], ['유치원 늦겠다. 얼른!', 'We’ll be late for kindergarten. Quick!']] };
    const l = C[sc]; if (l) { const [t, e] = l[Math.max(0, st.called - 1) % l.length]; h.say(h.by(b.who, [t, e, { loud: 'shout' }])); }
  }
  /** Two calls are enough. After that somebody comes with a spoon, lifts the child up and carries it there, or lets it be; nobody says the same thing all morning. */
  function act(sc: SceneId): void {
    const near = (k: Kin): void => h.hold(k, 'scene', { follow: 'player', act: 'stand' }), lift = (k: Kin, to: 'tub' | 'bed', l: Say): void => { near(k); h.st.carry = { who: k, to, until: sim.tick + 24 * 20 }; h.say(h.by(k, l)); }, strong: Kin = h.about('father') && h.gap('father') < 20 ? 'father' : 'mother';
    if (sc === 'breakfast' || sc === 'dinner') { near('mother'); h.say(h.by('mother', ['배 안 고파? 그럼 한 숟갈만. 아~', 'Not hungry? Just one spoonful, then. Aah.', { gesture: 'give' }])); sim.service('needs').ease('hungry', 0.25, 'spoon'); h.st.release = sim.tick + 14 * 20; }
    if (sc === 'bath') lift('mother', 'tub', ['영차, 엄마가 안고 간다. 물놀이하러 가자!', 'Up you come, I’ll carry you. Off to play in the water!', { gesture: 'laugh' }]); if (sc === 'bed') lift(strong, 'bed', strong === 'father' ? ['영차! 아빠 비행기 타고 침대까지, 슝!', 'Heave-ho! Dad’s aeroplane to bed, whoosh!', { gesture: 'laugh' }] : ['영차, 엄마가 안고 간다. 아이, 무거워졌네.', 'Up you come, I’ll carry you. My, you’ve got heavy.', { gesture: 'laugh' }]);
  }
  /** What was begun a moment ago: somebody being carried, taken to the toilet, or walked with. */
  function under(tick: number): void {
    const st = h.st, S = sim.service('self'), me = h.me; if (st.release && tick > st.release) { st.release = 0; if (st.table) h.hold('mother', 'scene', seat('mother')); }
    if (st.led) { if (Math.hypot(me.pose.x - st.led.x, me.pose.z - st.led.z) < 0.9) { st.led = null; sim.service('move').stop(PLAYER); sim.bus.emit('kid.did', { verb: 'toilet', thing: 'led' }); if (h.gap('mother') < 14) h.say(h.by('mother', ['쉬 다 했어? 물 내리고, 손 씻고!', 'All done? Flush, and wash your hands!'])); } else if (tick > st.led.until || Math.hypot(sim.intent.x, sim.intent.z) > 0.5) st.led = null; }
    if (st.out && (tick > st.out.until || (h.in !== st.outIn && h.in))) { const k = st.out.who; if (S.riding?.() === ID[k]) S.ride(null); st.out = null; h.hold(k, 'out', null); } st.outIn = h.in;
    const c = st.carry; if (!c) return; const p = h.person(c.who), to = c.to === 'tub' ? h.tub() : h.bedside(), up = S.riding?.() === ID[c.who];
    if (!up) { if (p.place === me.place && dist(p.pose, me.pose) < 2.2 && !h.air.busy()) { if (c.up) { st.carry = null; h.hold(c.who, 'scene', null); return; /* They slid down again: then not. */ } c.up = true; S.ride(ID[c.who]); h.hold(c.who, 'scene', { place: h.house, at: { x: to.x, y: to.y, z: to.z, yaw: p.pose.yaw }, act: 'stand' }); } else if (tick > c.until) st.carry = null; return; }
    if (dist(p.pose, to) < 1.3 || tick > c.until + 300) { S.ride(null); const b = c.to === 'bed' ? h.bedside() : { x: to.x + 0.7, y: to.y, z: to.z }; const q = sim.service('ground').walk({ x: to.x, y: to.y, z: to.z }, b.x - to.x, b.z - to.z, 0.2, 1.2); Object.assign(me.pose, { x: q.x, y: to.y, z: q.z }); me.doing = { act: 'stand', since: sim.now }; st.carry = null; station(scene()); }
  }
  function back(): void {
    const who: Kin = h.about('mother') ? 'mother' : 'grandmother'; if (!h.about(who) || h.gap(who) > 14) return; h.mood(who, 0.05);
    h.say([...h.by(who, who === 'mother' ? [`왔어? ${h.dear}! 손부터 씻자.`, 'You’re home, little one! Hands first.', { gesture: 'wave' }] : ['아이고, 내 새끼 왔어? 배고프지?', 'There’s my own little one! Are you hungry?', { gesture: 'wave' }]), ...(h.about('sibling') && h.person('sibling').doing.act !== 'sleep' ? h.by('sibling', [`${h.elder} 와따!`, 'You’s home!', { gesture: 'cheer' }]) : [])]);
  }

  // ---------- ears ----------
  function listeners(): void {
    h.air.listen({ id: 'family.scene', ears: KIN.map(k => ID[k]), rank: 70, hear: e => (e.said.by === PLAYER && e.clear > 0.35 ? stage.hear(e) ?? (e.ear === ID.mother && h.in && e.gap < 7 && (scene() === 'dress' || scene() === 'walk_there') ? wearing(h, e) : null) : null) });
    // A whisper to the father, about the vegetable. He owes nobody an explanation.
    h.air.listen({ id: 'family.secret', ears: [ID.father], rank: 88, hear(e) { const v = h.st.table?.dishes.find(d => d.veg && d.id !== 'kimchi'); if (e.said.by !== PLAYER || e.said.loud !== 'whisper' || !h.st.deal || !v || e.clear < 0.5) return null; h.st.queue = []; h.days.note('father.ate_veg'); h.days.grow('a_secret', 0.03); return { say: [{ text: '쉿. 아빠가 먹어 줄게. 냠.', en: 'Shh. I’ll eat it for you. Yum.', to: PLAYER, loud: 'whisper' }], then: () => { v.left = Math.max(0, v.left - 0.6); h.st.vegToday = true; h.st.deal = 0; h.st.stage.i++; h.st.stage.phase = 'start'; h.say([{ by: 'mother', text: '여보, 다 보여.', en: 'Darling, I can see you.', to: ID.father }, { by: 'father', text: '뭐? 나 아무것도 안 했는데?', en: 'What? I didn’t do anything.', to: ID.mother, gesture: 'shrug' }]); } }; } });
    // A question about themselves, the day or the hour is not a question about whatever lies nearest.
    for (const k of ['mother', 'father', 'grandmother'] as const) h.air.listen({ id: `${k}.facts`, ears: [ID[k]], rank: 67, hear: e => { if (e.said.by !== PLAYER || e.clear < 0.4 || /이거|저거|그거/.test(e.said.text) || ['tattle', 'need'].includes(e.said.gist.kind) || ['sleep', 'gone'].includes(h.person(k).doing.act) || stage.asking(ID[k], e)) return null; const f = facts(h, k, e.said.text); return f ? h.answer(...f) : null; } });
    for (const k of KIN) h.air.listen({ id: k, ears: [ID[k]], rank: 50, hear: e => (e.said.by === PLAYER && h.person(k).doing.act !== 'gone' && !stage.asking(ID[k], e) ? (h.person(k).doing.act === 'sleep' && e.said.loud !== 'shout' ? h.answer(k === 'sibling' ? ['쌔근쌔근…', 'Zzz…', { loud: 'whisper' }] : ['으음… 조금만 더…', 'Mmm… just a little longer…', { loud: 'whisper' }]) : (e.said.gist.kind === 'want' && (h.st.queue = h.st.queue.filter(q => !/뭐 먹을래/.test(q.text))), reply(h, k, e))) : null) });
    h.air.suggest('home', () => { stage.think(); return ideas(); });
  }
  /** What one might want to say just now: first an answer to whatever was asked, then the everyday things. */
  function ideas(): Idea[] {
    const near = KIN.filter(k => h.gap(k) < 9); if (!near.length) return []; const has = sim.carried(PLAYER).length > 0, b = stage.now(), st = h.st, asked = b && (st.stage.phase === 'waiting' || st.stage.phase === 'saying') && b.hear, q = asked ? [...h.air.log()].reverse().find(l => l.by === ID[b.who])?.text ?? '' : '', out: Idea[] = [], add = (weight: number, text: string, en: string, kind: GistKind, more: object = {}) => out.push({ text, en, kind, weight, ...more });
    if (asked) {
      if (/호떡 만들까/.test(q)) { add(1, '호떡!', 'Pancakes!', 'want'); add(0.99, '숨바꼭질!', 'Hide and seek!', 'play'); add(0.97, '혼자 놀래', 'I’ll play by myself', 'refuse'); } else if (/어디 갈까/.test(q)) { add(1, '바다!', 'The sea!', 'go'); add(0.99, '놀이터!', 'The playground!', 'go'); add(0.98, '집에서 놀래', 'I want to play at home', 'refuse'); }
      else if (/노란.*파란/.test(q)) { add(1, '노란 거!', 'The yellow one!', 'want'); add(0.98, '파란 거!', 'The blue one!', 'want'); add(0.96, '내가 할래', 'I’ll do it', 'want'); add(0.8, '잠옷 입을래', 'I want my pyjamas', 'refuse'); }
      else if (st.deal) { add(1, '싫어, 안 먹어', 'No, I won’t eat it', 'refuse'); add(0.99, '한 입만', 'Just one bite', 'want'); add(0.97, '왜 먹어야 돼?', 'Why do I have to?', 'ask_why'); if (near.includes('father')) add(0.98, '아빠가 먹어', 'You eat it, Dad', 'command', { loud: 'whisper', to: ID.father }); }
      else if (/뭐 사 올까/.test(q)) { add(1, '빵 사 와!', 'Bring some bread!', 'want', { to: ID.father }); add(0.98, '아이스크림!', 'Ice cream!', 'want', { to: ID.father }); add(0.97, '아빠, 다녀오세요', 'Have a good day, Dad', 'bye', { to: ID.father }); }
      else if (/이야기 해 줄까/.test(q)) { const b = /^(.+?) 이야기/.exec(q)?.[1] ?? '호랑이'; add(1, `${b}!`, { 호랑이: 'The tiger!', '커다란 무': 'The enormous radish!', '토끼랑 거북이': 'The rabbit and the tortoise!', 금도끼: 'The golden axe!' }[b] ?? 'That one!', 'want'); add(0.99, '내 이야기!', 'The one about me!', 'want'); }
      else if (/할머니는 뭐라고/.test(q)) { add(1, '자, 여기 떡', 'Here’s a rice cake', 'give'); add(0.99, '싫어, 안 줘!', 'No, you can’t have it!', 'refuse'); } else if (/나무꾼은 뭐라고/.test(q)) { add(1, '아니에요, 제 거 아니에요', 'No, it isn’t mine', 'no'); add(0.99, '네, 제 거예요!', 'Yes, it’s mine!', 'yes'); } else if (/토끼는 어떻게/.test(q)) { add(1, '쿨쿨 잤어!', 'It fell asleep!', 'tell'); add(0.99, '거북이를 기다렸어', 'It waited for the tortoise', 'tell'); } else if (/누가 도와/.test(q)) { add(1, '할머니!', 'Grandma!', 'tell'); add(0.99, '강아지!', 'A dog!', 'tell'); add(0.98, '도윤이!', 'Doyun!', 'tell'); } else if (/누가 나타/.test(q)) { add(1, '고양이!', 'A cat!', 'tell'); add(0.99, '공룡!', 'A dinosaur!', 'tell'); add(0.98, '할머니!', 'Grandma!', 'tell'); }
      else if (/뭐 했어|누구랑|재밌었어/.test(q)) { add(1, '친구랑 놀았어', 'I played with my friends', 'tell'); add(0.98, '미끄럼틀 탔어', 'I went on the slide', 'tell'); add(0.96, '비밀이야', 'It’s a secret', 'tell'); if (h.days.known('doyun.took_car')?.day === h.days.day()) add(0.99, '도윤이가 자동차 뺏었어', 'Doyun took my car', 'tattle'); }
      else if (/내일은 뭐/.test(q)) { const L: [string, string, GistKind, string][] = [['바다 가고 싶어', 'I want to go to the sea', 'go', 'sea'], ['지호랑 우리 집에서 놀래', 'I want Jiho to come and play', 'play', 'friend'], ['호떡 만들래', 'I want to make sweet pancakes', 'want', 'hotteok'], ['놀이터 가고 싶어', 'I want to go to the playground', 'go', 'play'], ['숨바꼭질할래', 'I want to play hide and seek', 'play', 'hide']]; /* What has not been done yet comes first. */ L.sort((a, c) => (h.days.known(`wish.${a[3]}`)?.day ?? 0) - (h.days.known(`wish.${c[3]}`)?.day ?? 0)).forEach((l, i) => add(1 - i * 0.01, l[0], l[1], l[2])); }
      else if (/무슨 날인지/.test(q) || /(가는|오는|만드는) 날!/.test(q)) { add(1, '신난다!', 'Hooray!', 'feel'); add(0.99, '빨리 가고 싶어!', 'I can’t wait!', 'want'); }
      else if (/밖에 추워/.test(q)) { add(1, '혼자 할래!', 'I’ll do it myself!', 'want'); add(0.98, '안 추워!', 'I’m not cold!', 'refuse'); add(0.97, '엄마가 해 줘', 'You do it, Mum', 'want'); }
      else if (/치카/.test(q)) { add(1, '응, 했어!', 'Yes, I did!', 'yes'); add(0.98, '안 했어', 'No, I didn’t', 'no'); } else if (/잘 먹겠습니다/.test(q)) add(1, '잘 먹겠습니다!', 'Thank you for the food!', 'thank'); else if (/다 먹었어/.test(q)) { add(1, '잘 먹었습니다!', 'Thank you, I’m full!', 'thank'); add(0.98, '내가 도와줄게', 'I’ll help', 'help'); } else if (/우유 줄까|따라 볼래/.test(q)) { add(1, '내가 할래!', 'I’ll do it!', 'want'); add(0.98, '엄마가 해 줘', 'You do it, Mum', 'want'); } else if (/아빠한테 국/.test(q)) add(1, '아빠, 국 더 먹을 거야?', 'Dad, do you want more soup?', 'ask', { to: ID.father }); else if (/오리는/.test(q)) { add(1, '꽥꽥!', 'Quack quack!', 'sound'); add(0.98, '멍멍!', 'Woof woof!', 'sound'); } else if (/목욕/.test(q)) { add(1, '조금만 이따가', 'In a little while', 'refuse'); add(0.97, '응, 갈게!', 'Yes, coming!', 'yes'); } else if (/뜨거워/.test(q)) { add(1, '뜨거워!', 'It’s hot!', 'feel'); add(0.98, '딱 좋아', 'It’s just right', 'feel'); } else if (/마려워/.test(q)) { add(1, '쉬 마려워', 'I need a wee', 'need'); add(0.98, '안 마려워', 'I don’t need one', 'no'); }
    }
    if (near.includes('mother')) { add(has ? 0.3 : st.table ? 0.5 : sim.service('needs').level('hungry') > 0.45 ? 0.86 : 0.28, '빵 먹고 싶어', 'I want bread', 'want'); add(sim.service('needs').level('thirsty') > 0.4 ? 0.7 : 0.3, '우유 주세요', 'Milk, please', 'want'); if (scene() === 'walk_there' && h.in && !h.air.log().slice(-25).some(l => l.by === PLAYER && /다녀오/.test(l.text))) add(0.995, '다녀오겠습니다!', 'I’m off! See you later!', 'bye'); if (scene() === 'wake' || scene() === 'breakfast') add(0.62, '잘 잤어요', 'I slept well', 'greet'); add(0.5, '안아 줘', 'Give me a hug', 'love'); add(0.42, '나 놀러 갈래', 'I’m going out to play', 'go'); add(st.mood.mother < 0.5 ? 0.88 : 0.2, '엄마, 힘들어?', 'Are you tired, Mum?', 'ask'); } if (st.cross) add(0.9, '미안해요', 'I’m sorry', 'sorry'); add(sim.tick - st.gaveAt < 500 ? 0.93 : 0.1, '고마워', 'Thank you', 'thank');
    if (near.includes('father')) add(0.45, '아빠, 비행기!', 'Aeroplane, Dad!', 'play', { to: ID.father }); if (near.includes('grandmother')) add(st.theme === 'knee' ? 0.87 : 0.4, '할머니, 안마해 줄까?', 'Shall I rub your shoulders, Grandma?', 'give', { to: ID.grandmother }); if (near.includes('sibling')) add(0.38, '가온아, 까꿍!', 'Peekaboo, Gaon!', 'play', { to: ID.sibling }); return out;
  }

  /** Somebody has come to read, and the light is still on. */
  const story = (): boolean => scene() === 'bed' && !stage.idle && (['mother', 'father', 'grandmother'] as const).some(k => h.gap(k) < 4);

  // ---------- hands ----------
  function things(): void {
    const hands = sim.service('hands'), T = (text: string, en: string) => ({ text, en }), at = (v: Vec3, y = 0) => ({ x: v.x, y: v.y + y, z: v.z }), near = (v: Vec3, r = 1.7) => h.in && dist(v, h.me.pose) < r;
    hands.provide('family', () => {
      const st = h.st, out: Thing[] = [], c = h.table(); if (!h.in) return out;
      // What has just been asked for comes first on A, from anywhere in the house; and it leads there.
      const q = stage.waiting && stage.now()?.did ? h.days.scene().id : null, here = { ...h.me.pose, y: h.me.pose.y + 0.2 }; if (q === 'walk_there' && st.shoes === 'out' && !inPyjamas(h) && !near(h.shoes(), 1.5)) out.push({ id: 'to:shoes', name: T('신발', 'your shoes'), at: here, verbs: ['use'], as: { use: T('신발 신으러 가기', 'Go and put your shoes on') }, rank: 6 }); if (q === 'dress' && st.clothes && !near(h.laid(0), 1.7)) out.push({ id: 'to:clothes', name: T('옷', 'your clothes'), at: here, verbs: ['use'], as: { use: T('옷 입으러 가기', 'Go and get dressed') }, rank: 6 }); if (st.zip) out.push({ id: 'zip', name: T('지퍼', 'the zip'), at: { ...here, y: here.y + 0.4 }, verbs: ['wear'], as: { wear: T('지퍼 올리기', 'Zip it up') }, rank: 6 });
      const sc = scene(), free = !stage.idle && !/^(eat|floorplay|sit|sleep)$/.test(h.me.doing.act) && !st.carry && !sim.service('move').isMoving(PLAYER), to = (id: string, ko: string, en: string) => out.push({ id: `to:${id}`, name: T(ko.split(' ')[0], en), at: here, verbs: ['use'], as: { use: T(ko, en) }, rank: 3.1 });
      if (free && st.table && !near(c)) to('seat', '밥 먹으러 가기', 'Go to the table'); if (free && sc === 'bath' && st.bath && !near(h.tub(), 1.5)) to('tub', '목욕하러 가기', 'Go and have your bath'); if (free && sc === 'bed' && !near(h.bedside(), 1.8)) to('bed', '자러 가기', 'Go to bed');
      if (st.table && near(c)) { const seated = h.me.doing.act === 'eat'; if (!seated) out.push({ id: 'seat', name: T('내 자리', 'your place'), at: at(h.seat('player'), 0.2), verbs: ['sit'], as: { sit: T('자리에 앉기', 'Sit in your place') }, rank: 5 }); st.table.dishes.forEach((d, i) => { if (d.left > 0.02) out.push({ id: `dish:${d.id}`, name: T(d.text, d.en), at: at(h.dishAt(i), 0.34), verbs: ['eat', 'look'], rank: 2.6 - (d.id === lastBite ? 0.9 : 0) - i * 0.05 }); }); if (st.table.milk > 0) out.push({ id: 'cup', name: T('우유', 'milk'), at: at(h.cupAt(), 0.34), verbs: ['drink'], rank: 2.2 }); else if (stage.now()?.did && st.table.meal === 'breakfast') out.push({ id: 'carton', name: T('우유', 'the milk'), at: at(h.cupAt(), 0.36), verbs: ['pour'], as: { pour: T('우유 따르기', 'Pour the milk') }, rank: stage.deed ? 6 : 3.4 }); if (st.table.spilt) out.push({ id: 'spill', name: T('쏟은 우유', 'spilt milk'), at: at(h.cupAt(), 0.3), verbs: ['wash'], as: { wash: T('닦기', 'Wipe it up') }, rank: 3 }); }
      st.clothes?.forEach((g, i) => { if (near(h.laid(i), 1.7)) out.push({ id: `wear:${g.id}`, name: T(g.text, g.en), at: at(h.laid(i), 0.08), verbs: ['wear'], rank: 2.6 }); });
      if (st.shoes === 'out' && !inPyjamas(h) && near(h.shoes(), 1.5)) out.push({ id: 'shoes', name: T('신발', 'your shoes'), at: at(h.shoes(), 0.1), verbs: ['wear'], as: { wear: T('신발 신기', 'Put your shoes on') }, rank: 4.2 }); if (st.shoes === 'odd') out.push({ id: 'shoes', name: T('신발', 'your shoes'), at: at(h.me.pose, 0.1), verbs: ['wear'], as: { wear: T('신발 바꿔 신기', 'Swap your shoes round') }, rank: 6 });
      if (story() && h.me.doing.act !== 'sit' && near(h.bedside(), 1.8)) out.push({ id: 'story', name: T('침대', 'your bed'), at: at(h.laid(0), 0.1), verbs: ['sit'], as: { sit: T('이불 속에 들어가기', 'Get under the covers') }, rank: 3.4 });
      if (st.bath && near(h.tub(), 1.5)) out.push(h.me.doing.act === 'floorplay' ? { id: 'duck', name: T('오리', 'the duck'), at: at(h.tub(), 0.4), verbs: ['play'], as: { play: T('오리랑 놀기', 'Play with the duck') }, rank: 2.8 } : { id: 'tub', name: T('목욕물', 'the bath'), at: at(h.tub(), 0.3), verbs: ['wash'], as: { wash: T('물에 들어가기', 'Get in the bath') }, rank: 3 }); return out;
    });
    const sit = () => { sim.service('move').stop(PLAYER); Object.assign(h.me.pose, h.seat('player')); h.me.doing = { act: 'eat', since: sim.now }; };
    hands.handle('use', 40, t => { const p = t.id === 'to:shoes' ? h.shoes() : t.id === 'to:clothes' || t.id === 'to:bed' ? h.bedside() : t.id === 'to:tub' ? h.tub() : t.id === 'to:seat' ? h.seat('player') : null; if (!p) return false; sim.service('move').go(PLAYER, { x: p.x, y: p.y, z: p.z }); return true; });
    hands.handle('wear', 40, t => { if (t.id !== 'zip') return false; h.st.zip = false; h.days.grow('by_myself', 0.03); return true; });
    hands.handle('sit', 30, t => { if (t.id !== 'seat') return false; sit(); return true; });
    // Up on the bed for the story, facing whoever reads; lying down on it before the end comes to the same. Whoever lies down again is really sleepy.
    const listen = (): boolean => { const f = sim.service('house').spot('sleep', 'mine'); if (!f || !story() || h.me.doing.act === 'sit') return false; const p = h.laid(0), q = h.laid(1), r = h.round(0), r1 = h.round(1), x = (p.x + q.x) / 2, z = (p.z + q.z) / 2; sim.service('move').stop(PLAYER); Object.assign(h.me.pose, { x, y: h.table().y, z, yaw: Math.atan2(r.x * 0.35 + r1.x * 0.65 - x, r.z * 0.35 + r1.z * 0.65 - z) }); h.me.doing = { act: 'sit', since: sim.now, furniture: f.furniture.id }; const b = h.bedside(), dog = sim.service('pets').get('pet:kong'); if (dog && dog.place === h.house && dist(dog.pose, b) < 5) { Object.assign(dog.pose, { x: b.x, y: b.y, z: b.z }); sim.service('pets').does('pet:kong', 'lie', 90); } return true; };
    hands.handle('sit', 40, t => t.id === 'story' && listen()); hands.handle('lie', 40, t => t.id.endsWith(`/${sim.service('house').spot('sleep', 'mine')?.furniture.id}`) && listen());
    hands.handle('eat', 30, t => { const d = t.id.startsWith('dish:') && h.st.table?.dishes.find(x => `dish:${x.id}` === t.id); if (!d) return false; if (h.me.doing.act !== 'eat') sit(); d.left = Math.max(0, d.left - 0.25); lastBite = d.id; sim.service('needs').ease('hungry', 0.13, d.id); if (d.veg) { h.st.vegToday = true; h.days.grow('trying_food', 0.01); } if (stage.now()?.did && d.veg && h.st.deal) return true; bite(d); return true; });
    hands.handle('drink', 30, t => { if (t.id !== 'cup' || !h.st.table) return false; h.st.table.milk = Math.max(0, h.st.table.milk - 0.34); if (h.st.table.milk < 0.05) h.st.table.milk = 0.01; sim.service('needs').ease('thirsty', 0.3, 'milk'); return true; });
    // Small hands and a full carton. It goes well about half the time, and nobody minds.
    hands.handle('pour', 30, t => { if (t.id !== 'carton' || !h.st.table) return false; h.st.table.milk = 1; if (sim.rng.chance(h.days.known('poured.milk') ? 0.25 : 0.6)) { h.st.table.spilt = 1; h.say([...h.by('mother', ['어머, 쏟았네. 괜찮아, 닦으면 되지.', 'Oops, it’s spilt. Never mind, we’ll wipe it up.', { gesture: 'pat' }]), ...(h.gap('sibling') < 5 ? h.by('sibling', ['어푸! 우유 바다!', 'Splash! Milk sea!', { gesture: 'cheer' }]) : [])]); } else { h.days.note('poured.milk'); h.days.grow('pouring', 0.03); h.say(h.by('mother', ['우와, 한 방울도 안 흘렸네!', 'Wow, not a drop spilt!', { gesture: 'clap' }])); } return true; });
    hands.handle('wash', 30, t => {
      if (t.id === 'spill' && h.st.table) { h.st.table.spilt = 0; h.days.grow('wiping_up', 0.03); h.mood('mother', 0.06); h.say(h.by('mother', ['네가 닦았어? 고마워라.', 'You wiped it up? How kind.'])); return true; }
      if (t.id !== 'tub' || !h.st.bath) return false; const b = h.tub(); sim.service('move').stop(PLAYER); Object.assign(h.me.pose, { x: b.x, y: b.y, z: b.z, yaw: h.person('mother').pose.yaw + Math.PI }); const w = sim.service('wardrobe'); w.put(PLAYER, 'top', 'tee', 0xf3efe4); w.put(PLAYER, 'bottom', 'shorts', 0x5b8fb0); w.put(PLAYER, 'coat', null); h.me.doing = { act: 'floorplay', since: sim.now }; sim.service('needs').ease('dirty', 0.6, 'bath'); sim.service('needs').ease('cold', 0.6, 'bath'); return true;
    });
    let ducked = -1e9; hands.handle('play', 30, t => { if (t.id !== 'duck') return false; /* One remark to a good deal of splashing, so that the hair gets washed as well. */ if (sim.tick - ducked < 9 * 20 && ducked <= sim.tick) return true; ducked = sim.tick; h.say(h.pick('duck', [h.by('mother', ['꽥꽥! 오리가 헤엄치네.', 'Quack quack! Duck’s swimming.']), h.by('mother', ['첨벙첨벙! 엄마 다 젖었다!', 'Splish splash! You’ve soaked me!', { gesture: 'laugh' }]), h.by('mother', ['오리가 잠수한다! 뽀그르르…', 'Duck’s diving! Blub, blub, blub…']), h.by('mother', ['오리야, 어디 가? 이리 와!', 'Duck, where are you off to? Come back!']), h.by('mother', ['삑삑! 배를 누르니까 소리 나네.', 'Squeak, squeak! He squeaks when you press his tummy.', { gesture: 'laugh' }])])); sim.service('needs').ease('lonely', 0.2, 'duck'); return true; });
    hands.handle('wear', 30, t => {
      if (t.id.startsWith('wear:')) { dressUp(h, t.id.slice(5) as 'yellow'); h.days.grow('dressing', 0.04); if (!stage.deed && h.about('mother')) h.say(h.by('mother', ['벌써 혼자 입었어? 우와, 다 컸네!', 'Dressed already, all by yourself? How grown up!', { gesture: 'clap' }])); return true; } if (t.id !== 'shoes') return false; const w = sim.service('wardrobe');
      if (h.st.shoes === 'odd' || h.days.known('shoes.right')) { h.st.shoes = 'on'; w.put(PLAYER, 'shoes', 'sneakers', 0xd8483a); if (!h.days.known('shoes.right') && h.gap('mother') < 6) h.say(h.by('mother', ['옳지! 이제 맞네. 다 컸다, 다 컸어.', 'That’s it! Now they’re right. How grown up.', { gesture: 'clap' }])); h.days.note('shoes.right'); h.days.grow('shoes', 0.03); return true; }
      h.st.shoes = 'odd'; w.put(PLAYER, 'shoes', 'sneakers', 0xd8483a); if (h.gap('mother') < 6) h.say(h.by('mother', ['어? 거꾸로 신었네! 이쪽 발은 저쪽, 저쪽 발은 이쪽.', 'Oh? They’re on the wrong feet! This one there, and that one here.', { gesture: 'laugh' }])); return true;
    });
  }
  let lastBite = '';
  function bite(d: { id: string; text: string; en: string; veg?: boolean; left: number }): void {
    if (h.air.busy() || h.st.queue.length || stage.now()?.wait && h.st.stage.phase === 'waiting') return; const n = (h.st.turns.bite = (h.st.turns.bite ?? 0) + 1); if (n % 3 !== 1 && !d.veg) return;
    if (d.id === 'kimchi') { h.say([...h.by('father', ['오, 김치 먹었어? 안 매워?', 'Oh, you ate kimchi? Isn’t it hot?']), ...h.by('grandmother', ['자, 물 마셔, 물.', 'Here, drink some water.'])].filter(l => h.about(l.by))); return; }
    h.say(h.by(h.pick('bite.by', ['mother', 'grandmother'] as const), ...h.pick('bite', [[['꼭꼭 씹어 먹어.', 'Chew it well.']], [['아이, 잘 먹네.', 'What a good eater you are.']], [[`${d.text} 맛있어?`, `Is the ${d.en} good?`]], [['뜨거워, 후후 불어서.', 'It’s hot. Blow on it, foo, foo.']]] as [string, string][][])));
  }
} });
