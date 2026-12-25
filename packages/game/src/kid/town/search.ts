import { dist, PLAYER, type PersonId, type PlaceId, type Vec3 } from '../../core';
import { ID, type Answer } from '../contract';
import { dressUp, inPyjamas } from '../family/scenes';
import { idea, L, say, after, type Town } from './kit';
import { NO, YES } from './neighbour';

type Kin = 'mother' | 'father' | 'grandmother';
interface Due { at: PlaceId; ko: string; en: string; /** Real seconds before anybody goes to look. */ patience: number; /** Only looking in on you: nobody has to come home. */ soft?: true }
const LATE = 18.6, SELF: Record<Kin, [string, string]> = { mother: ['엄마', 'Mum'], father: ['아빠', 'Dad'], grandmother: ['할머니', 'Grandma'] };

/** Nobody is ever in trouble here. Somebody notices, asks about, comes, calls, finds you, and is glad.
 *  missed: noticed. looking: on the way. together: found; they walk with you for as long as you like. */
export function search(t: Town): void {
  const { sim } = t, H = 'town.search', near = (id: PlaceId | null, r: number) => !!id && (t.me.place === id || t.gap(t.door(id)) < r), KIN: Kin[] = ['mother', 'father', 'grandmother'], h = () => sim.service('kidhome').home, bus = () => { const v = sim.service('move').vehicleOf(PLAYER); return v?.startsWith('v:bus') ? sim.vehicles.get(v) : undefined; };
  /** Where somebody is expecting the child now, if anywhere. */
  const due = (): Due | null => {
    const c = t.hour(), day = t.days.day(), busy = t.st.seek.how === 'looking' || t.st.seek.how === 'together', home = { at: t.house.home, ko: '집', en: 'home' }, school = t.weekday() < 5 && t.st.excused !== day, went = t.days.known('kindergarten.day')?.day === day;
    if (c > LATE || c < 6.5) return { ...home, patience: 75 }; if (c < 8.4) return { ...home, patience: 38 };
    if (school && c < 9 && !busy) return t.st.walk.done.startsWith(`${day}/`) ? null : { ...home, patience: 38 };
    // Sent off in time, still not there: they look. Nobody is sent to kindergarten in the afternoon.
    if (school && c < (went ? 14.8 : 14)) return t.me.place === t.house.home && !went && c < 11.5 ? null /* At home still: the walk begins from there. */ : { at: t.house.kindergarten, ko: '유치원', en: 'kindergarten', patience: 55 };
    return c > 10 && c < 18.2 && !(c < 16.4 && t.st.walk.leg === 'home') && (t.st.seek.looked !== day || busy) && (busy || t.gap(t.door(t.house.home)) > 90) ? { ...home, patience: 190, soft: true } : null;
  };
  const there = (d: Due) => near(d.at, d.soft ? 60 : d.at === t.house.home ? 16 : 26), who = (): PersonId => ID[t.st.seek.who ?? 'mother'], S = (text: string, en: string, more = {}) => L(text, en, more), self = () => SELF[t.st.seek.who ?? 'mother'];
  const leave = () => { for (const r of KIN) t.days.hold(r, H, null); if (t.st.led?.id === 'search') t.letGo(); t.st.seek = { ...t.st.seek, how: 'no', who: null, worry: 0, calls: 0, asked: false, stay: 0, asks: 0, from: '' }; };
  /** Whoever is at home and on their feet. The father of an evening, the grandmother of an afternoon. */
  const pick = (d: Due | null): Kin => { const order: Kin[] = d?.soft ? ['grandmother', 'mother', 'father'] : d?.at === t.house.home && t.hour() > 12 ? ['father', 'mother', 'grandmother'] : ['mother', 'grandmother', 'father']; return order.find(r => !['gone', 'sleep'].includes(sim.person(ID[r]).doing.act) && t.days.posted(r)?.act !== 'gone') ?? 'mother'; };
  /** Somewhere round a corner, on a street, about this far away: people cover ground when nobody is looking. */
  const corner = (away: number): Vec3 | null => {
    const me = t.me.pose, ok = sim.plan.nodes.filter(n => Math.abs(dist(n, me) - away) < 22 && !sim.plan.waterAt(n.x, n.z)); if (ok.length) { const n = ok[Math.floor(t.rng.next() * ok.length)]; return { x: n.x, z: n.z, y: sim.plan.heightAt(n.x, n.z) }; }
    /* Long blocks have no corner at that distance: somewhere along the way from home, then. */ const w = sim.service('streets').route(sim.plan, me, t.house.home, 'foot')?.points ?? []; let gone = 0; for (let i = 1; i < w.length; i++) { const d = dist(w[i - 1], w[i]); if (gone + d >= away) { const k = (away - gone) / d, x = w[i - 1].x + (w[i].x - w[i - 1].x) * k, z = w[i - 1].z + (w[i].z - w[i - 1].z) * k; return { x, z, y: sim.plan.heightAt(x, z) }; } gone += d; } return null;
  };
  const appear = (away: number): void => { const p = sim.person(who()), c = corner(away); if (!c) return; sim.service('move').stop(p.id); Object.assign(p.pose, c); p.place = null; p.floor = 0; p.doing = { act: 'stand', since: sim.now }; };
  const come = () => { const p = sim.person(who()), q = t.me.pose; if (t.gap(p.pose) > 90 && t.me.place !== t.house.home) appear(62); t.days.hold(t.st.seek.who!, H, { at: { x: q.x, y: q.y, z: q.z, yaw: q.yaw }, act: 'stand', run: true }, 80); };
  const begin = (d: Due | null, r = pick(d)) => { const s = t.st.seek; if (t.st.walk.leg !== 'no') { t.st.walk.leg = 'no'; for (const q of KIN) t.days.hold(q, 'town.walk', null); if (t.st.led?.id === 'walk') t.letGo(); } s.how = 'looking'; s.who = r; s.next = 0; s.calls = 0; R().best = 999; R().since = sim.tick; if (d?.soft) s.looked = t.days.day(); t.days.note('search.began'); come(); };
  /** The nearest they have been, and since when. Somebody who gets no nearer is stuck on something, and comes another way. */
  /* Kept with the rest, so that a life goes on the same after it has been put away. */ const R = () => t.st.chase;
  const unstick = (g: number, p: PersonId): void => {
    const o = sim.person(p).pose; if (Math.hypot(o.x - R().stood.x, o.z - R().stood.z) > 1) R().stood = { x: o.x, z: o.z, at: sim.tick }; if (g < R().best - 1.5) { R().best = g; R().since = sim.tick; return; } if ((sim.tick - R().stood.at < 4 * 20 && sim.tick - R().since < 14 * 20) || bus()) return; R().since = R().stood.at = sim.tick; R().best = 999;
    if (g > 22) { appear(45); come(); return; } const q = sim.person(p), at = t.me.place, d = at && sim.place(at).building ? t.door(at) : null, to = d ? t.before(d, -0.7, 0) : null; sim.service('move').stop(p); if (to) { Object.assign(q.pose, { ...to, y: t.me.pose.y }); q.place = at; q.floor = sim.place(at!).floor; } else { q.place = null; q.floor = 0; q.pose.y = sim.plan.heightAt(q.pose.x, q.pose.z); }
  };

  const go = (d: Due) => { t.days.note('search.went_along'); t.take(who(), d.at, 'search'); };
  const home = (d: Due): Answer => ({ say: [S('자, 손 꼭 잡고. 차 조심!', 'Here, hold my hand. Mind the cars!')], then: () => go(d) });
  const ask = (d: Due): void => { const s = t.st.seek; s.asked = true; s.next = sim.tick + 50 * 20;
    t.await(who(), [idea('응, 가자!', 'Yes, let’s go!', 'yes', 0.99), idea('조금만 더 놀래', 'I want to play a bit more', 'refuse', 0.97), idea(d.at === t.house.kindergarten ? '유치원 가기 싫어' : '집에 가기 싫어', `I don’t want to go ${d.at === t.house.home ? '' : 'to '}${d.en}`, 'refuse', 0.95), idea('안아 줘', 'Pick me up', 'love', 0.9), idea('미안해', 'I’m sorry', 'sorry', 0.85)], q => {
      const x = q.said.text, k = q.said.gist.kind; if (k === 'sorry') return { say: [S('괜찮아. 안 다쳤으면 됐어.', 'It’s all right. As long as you’re not hurt.', { gesture: 'hug' }), S(`이제 ${d.ko}${d.at === t.house.home ? '에' : ''} 갈까?`, `Shall we go ${d.at === t.house.home ? '' : 'to '}${d.en} now?`)], then: () => ask(d) };
      if (k === 'love') return { say: [S('이리 와. 꼬옥! 많이 컸네, 무거워!', 'Come here. Squeeze! You’ve got so heavy!', { gesture: 'hug' })], then: () => { sim.service('needs').ease('lonely', 1, 'hug'); sim.service('needs').ease('scared', 1, 'hug'); ask(d); } };
      if (/조금만|더\s?놀|이따|more|later/i.test(x)) { s.stay++; if (s.stay > 1) return day(d); s.next = sim.tick + 70 * 20; s.asked = false; s.asks = 0; return say(S('조금만 더? 그래, 딱 조금만이다.', 'A bit more? All right, but only a bit.')); }
      if (NO.test(x) || k === 'refuse') return day(d); if (YES.test(x) || k === 'yes' || k === 'go') return home(d); return null;
    }, () => { s.asked = false; }, 22); };
  /** A day off, then. The grown-ups arrange it among themselves. */
  const day = (d: Due): Answer => (d.at === t.house.kindergarten ? after(() => { t.st.excused = t.days.day(); t.days.note('kindergarten.skipped'); t.st.seek.next = sim.tick + 60 * 20; }, S('유치원 가기 싫어? 오늘은 좀 쉬고 싶구나.', 'You don’t want to go? You’d like a rest today, then.'), S('그래, 그럼 선생님한테 전화할게. 오늘은 같이 놀자.', 'All right, I’ll ring your teacher. Let’s spend the day together.', { gesture: 'pat' })) : { say: [S('집에 가기 싫어? 그런데 이제 깜깜해.', 'You don’t want to go home? But it’s dark now.'), S('집에 가서 맛있는 거 먹자. 응?', 'Let’s go home and have something nice to eat. All right?')], then: () => ask(d) });
  /** Asked twice and no answer: a grown-up stops asking and does something. */
  const settle = (d: Due): void => { const s = t.st.seek; s.asks = 0; s.next = sim.tick + 60 * 20;
    if (d.at === t.house.kindergarten) { t.st.excused = t.days.day(); t.days.note('kindergarten.skipped'); t.speak(who(), S('오늘은 가기 싫은가 보다. 괜찮아.', 'You don’t feel like it today, do you? That’s all right.', { gesture: 'pat' }), S(`여보세요, 선생님? 오늘은 ${t.name} 쉴게요.`, `Hello, is that the teacher? ${t.en} is staying off today.`, { to: undefined }), S(`자, 오늘은 ${self()[0]}랑 뭐 하고 놀까?`, 'There. So what shall we do, you and me?')); return; }
    t.speak(who(), S(t.hour() > 19 || t.hour() < 6 ? '졸리지? 자, 손. 집에 가서 자자.' : '배고프지? 자, 손. 집에 가자.', t.hour() > 19 || t.hour() < 6 ? 'You’re sleepy, aren’t you? Here, my hand. Home to bed.' : 'You must be hungry. Here, my hand. Let’s go home.', { gesture: 'give' })); go(d); };
  t.brought.set('search', () => { const s = t.st.seek; s.asked = false; });

  /** The first words, once they have you. */
  const greet = (d: Due | null, hidden: boolean): void => {
    const s = t.st.seek, [ko] = self(), cold = inPyjamas(h()), early = t.hour() < 8.4, soft = !!d?.soft; t.days.note('search.found'); t.air.hush(who()); sim.service('needs').ease('scared', 1, 'found'); sim.service('needs').ease('lonely', 0.6, 'found'); s.next = sim.tick + 14 * 20;
    const first = S(hidden ? '찾았다! 여기 숨어 있었네!' : `${t.called}! 여기 있었구나.`, hidden ? 'Found you! So this is where you were!' : `${t.en}! Here you are.`, { gesture: 'hug' });
    if (cold) { dressUp(h(), 'yellow'); h().st.shoes = 'on'; sim.service('wardrobe').put(PLAYER, 'shoes', 'sneakers', 0xd8483a); sim.service('needs').ease('cold', 0.8, 'dressed'); t.speak(who(), first, S('잠옷만 입고 나왔어? 춥겠다! 자, 옷이랑 신발 가져왔어.', 'Out in nothing but pyjamas? You must be cold! Here, I’ve brought clothes and shoes.'), S(early ? '밥도 안 먹었잖아. 집에 가서 밥 먹을까?' : '이제 됐다! 따뜻하지?', early ? 'And no breakfast. Shall we go home and eat?' : 'There! Warm now?')); }
    else if (soft) t.speak(who(), S(`${t.called}! 여기서 놀고 있었구나.`, `${t.en}! So this is where you’re playing.`, { gesture: 'wave' }), S('배 안 고파? 자, 귤 하나 먹어.', 'Aren’t you hungry? Here, have a tangerine.', { gesture: 'give' }));
    else t.speak(who(), first, S(`${ko}가 얼마나 찾았는데. 다음엔 말하고 가. 알았지?`, 'I looked everywhere for you. Tell me next time, all right?'));
    if (soft) { t.hand(who(), 'tangerine'); t.await(who(), [idea('집에 갈래', 'I want to go home', 'go', 0.99), idea('더 놀래!', 'I want to play some more!', 'refuse', 0.98), idea('같이 놀자', 'Play with me', 'play', 0.97)], q => (/더|싫|안\s?가|more/i.test(q.said.text) ? { say: [S('그래, 실컷 놀아. 해 지기 전에는 와야 돼!', 'All right, play as long as you like. But be home before dark!', { gesture: 'wave' })], then: leave } : /집|home/i.test(q.said.text) || q.said.gist.kind === 'go' ? home(d!) : /같이|놀|play/i.test(q.said.text) ? after(() => { s.next = sim.tick + 200 * 20; }, S('그래, 같이 다니자. 어디 갈까?', 'All right, I’ll come with you. Where shall we go?')) : null), leave, 30); }
    else if (d) ask(d);
  };

  // Answering back when one hears one's name.
  t.air.listen({ id: 'town.search', ears: KIN.map(k => ID[k]), rank: 72, hear(q) { const s = t.st.seek; if (q.said.by !== PLAYER || s.how !== 'looking' || q.ear !== who() || t.gap(q.ear) < 4) return null; s.next = sim.tick + 200; return say(S('거기 있었구나! 거기 가만히 있어. 갈게!', 'There you are! Stay right there, I’m coming!', { loud: 'shout', gesture: 'wave' })); } });
  t.air.listen({ id: 'town.search.go', ears: KIN.map(k => ID[k]), rank: 76, hear(q) { const s = t.st.seek, d = due(), x = q.said.text; if (q.said.by !== PLAYER || s.how !== 'together' || q.ear !== who() || !d || t.st.led || t.asked(q.ear) || /싫|안\s?(가|갈)|더|어디|바다|놀이터|가게|\?/.test(x) || !(/가자|갈래|갈게|손|let.?s go|hand/i.test(x) || x.includes(d.ko))) return null; return home(d); } });
  t.air.suggest('town.search.go', () => { const s = t.st.seek, d = s.how === 'together' && !t.st.led && !t.asked(who()) && t.gap(who()) < 5 ? due() : null; return d ? [idea(d.at === t.house.home ? '집에 가자' : '유치원 갈래!', d.at === t.house.home ? 'Let’s go home' : 'I want to go to kindergarten!', 'go', 0.98)] : []; });
  t.air.suggest('town.search', () => (t.st.seek.how === 'looking' && t.gap(who()) < 55 ? [idea(`${self()[0]}! 나 여기 있어!`, `${self()[1]}! I’m here!`, 'call', 0.98, { loud: 'shout' }), idea('쉿, 숨자', 'Shh, let’s hide', 'tell', 0.7, { loud: 'whisper' })] : []));

  /** The last stretch, and walking beside you, are done on foot here; a post that names no spot leaves the walking to me. */
  const clear = (p: Parameters<Town['sees']>[0]): boolean => (sim.tick % 5 === 0 ? (R().open = t.sees(p)) : R().open);
  const beside = (dt: number): void => { const s = t.st.seek; if ((s.how !== 'looking' && s.how !== 'together') || !s.who || t.st.led || bus()) return; const p = sim.person(who()), g = t.gap(p.pose); if (g > 17 || !t.with(p) || !clear(p)) return; const post = t.days.posted(s.who); if (!post || post.follow || post.at) { t.days.hold(s.who, H, { act: 'stand' }, 80); return; }
    if (t.asked(p.id) && g < 3) { t.face(p); return; } if (s.how === 'together' && g < 2.4 && !/^(walk|run)$/.test(p.doing.act)) return; const m = t.me.pose; t.stride(p, s.how === 'looking' ? m : { x: m.x + Math.cos(m.yaw) * 0.7, y: m.y, z: m.z - Math.sin(m.yaw) * 0.7 }, s.how === 'looking' ? 1.1 : 0.45, s.how === 'looking' ? 2.7 : g > 4 ? 3.8 : 1.9, dt); };
  t.reg.system({ id: 'kid.town.search', order: 447, step(k) {
    if (!sim.skipping) beside(k.dt); if (k.tick % 10) return; const s = t.st.seek; if (sim.skipping || t.me.doing.act === 'sleep') { if (s.how !== 'no') leave(); return; } const d = due();
    if (s.how === 'no' || s.how === 'missed') {
      if (!d || there(d) || t.minded(7) && s.from !== 'call') {
        // Somebody of the family who comes upon you out alone does not simply walk past.
        const f = d && !there(d) && t.outdoors && t.st.walk.leg === 'no' && t.hour() < 9 && KIN.find(r => t.gap(ID[r]) < 6 && sim.person(ID[r]).doing.act !== 'gone' && t.with(sim.person(ID[r]))); if (f && !t.air.busy() && (s.worry += 0.12) > 0.5) { begin(d, f); return; }
        if (!f) s.worry = Math.max(0, s.worry - 0.02); if (!s.worry) s.how = 'no'; return;
      }
      // The teacher sees you slip off and calls after you.
      if (d.at === t.house.kindergarten && s.how === 'no' && t.gap(ID.teacher) < 45 && sim.person(ID.teacher).doing.act !== 'gone' && !t.air.busy()) t.speak(ID.teacher, S(`${t.called}! 어디 가요? 이리 와요!`, `${t.en}! Where are you going? Come back!`, { loud: 'shout', gesture: 'wave' }));
      s.how = 'missed'; s.worry += 0.5 / d.patience; if (s.worry < 1) return; begin(d); R().began = k.tick; return;
    }
    // Rung up by a stranger: whoever is free.
    if (!s.who) s.who = pick(d); const p = sim.person(who()), g = t.gap(p.pose), v = bus(), indoors = t.me.place === t.house.home; if (p.doing.act === 'gone') { p.doing = { act: 'stand', since: sim.now }; appear(62); }
    if (s.how === 'looking') {
      if (!R().began) R().began = k.tick; if (d && there(d) && s.from !== 'call') { leave(); return; }
      // On the bus: at the next stop somebody gets on.
      if (v) { if (k.tick - R().began > 40 * 20 && Math.abs(v.speed) < 0.4) { t.aboard?.(p.id); s.how = 'together'; R().began = 0; s.next = k.tick + 200; t.days.note('search.found'); t.speak(p.id, S(`${t.called}! 버스 타고 어디 가?`, `${t.en}! Where are you off to on a bus?`, { gesture: 'wave' }), S('깜짝 놀랐잖아. 같이 가자!', 'You gave me such a fright. I’m coming with you!', { gesture: 'laugh' })); } return; }
      const post = t.days.posted(s.who!), aim = post?.at; if (g > 17 || !t.with(p) || !R().open) { if (!aim || dist(aim, t.me.pose) > 9 || k.tick % 400 === 0) come(); unstick(g, p.id); } else { R().best = 999; R().since = k.tick; } const hidden = t.me.doing.act === 'hide' || sim.service('touch').hidden();
      if (g < 2.4 && Math.abs(p.pose.y - t.me.pose.y) < 2) {
        if (hidden && s.calls < 40) { if (t.air.busy() || k.tick < s.next) return; s.next = k.tick + 90; s.calls += 14; t.speak(p.id, S(...([['어디 숨었지?', 'Now where’s that child hiding?'], [`여기 있나? 아니네.`, 'In here? No.'], ['못 찾겠다, 꾀꼬리!', 'I give up! Come out, come out!']] as [string, string][])[Math.floor(s.calls / 14) % 3])); return; }
        s.how = 'together'; R().began = 0; s.stay = 0; s.asks = 0; t.days.hold(s.who!, H, { act: 'stand' }, 80); greet(d, hidden); return;
      }
      if (k.tick > s.next && !t.air.busy() && g < 60 && s.calls < 9) { s.next = k.tick + 210; const [ko] = self(), age = t.days.age(), c = indoors ? ([[`${t.called}! 어디 있어?`, `${t.en}! Where are you?`], [`${t.called}, 방에 있어?`, `${t.en}, are you in your room?`]] as [string, string][])[s.calls % 2] : ([[`${t.called}! 어디 있어?`, `${t.en}! Where are you?`], [`${t.called}! ${ko} 왔어!`, `${t.en}! I’m here!`], [`우리 ${t.name} 못 보셨어요? ${age > 5 ? '여섯' : '다섯'} 살이고요, ${t.days.known('wore.blue')?.day === t.days.day() ? '파란' : inPyjamas(h()) ? '하늘색 잠' : '노란'}${inPyjamas(h()) ? '' : ' '}옷 입었어요.`, `Have you seen our ${t.en}? ${age > 5 ? 'Six' : 'Five'} years old, in ${t.days.known('wore.blue')?.day === t.days.day() ? 'blue' : inPyjamas(h()) ? 'blue pyjamas' : 'yellow'}.`], [`${t.called}!`, `${t.en}!`]] as [string, string][])[s.calls % 4]; s.calls++; t.air.say(p.id, { text: c[0], en: c[1], loud: 'shout' }); }
      return;
    }
    // Lost again: a bus, a wall, a fast bicycle.
    if (v) { R().apart = 0; return; } R().apart = g > 60 ? R().apart + 10 : 0; if (R().apart > 20 * 20) { R().apart = 0; if (t.st.led?.id === 'search') t.letGo(); begin(d, s.who!); R().began = k.tick; return; }
    if (!t.st.led && (g > 17 || !t.with(p) || !R().open)) { const a = t.days.posted(s.who!)?.at; if (!a || dist(a, t.me.pose) > 6) come(); unstick(g, p.id); } else { R().best = 999; R().since = k.tick; }
    // Side by side. Going where one is expected ends it, and so does the evening at home.
    if ((d && there(d) && !d.soft) || (t.me.place === t.house.kindergarten && t.hour() > 7.4 && t.hour() < 14.8) || (!d && s.next < k.tick && (t.st.excused !== t.days.day() || near(t.house.home, 14)))) { if (g < 12 && d?.at === t.house.kindergarten) t.speak(p.id, S('자, 다 왔다. 재밌게 놀고, 이따 봐!', 'Here we are. Have fun, and see you later!', { gesture: 'wave' })); if (d?.at === t.house.kindergarten) t.days.note('kindergarten.late'); leave(); return; }
    // Dressed and on the road by now: the walk to the kindergarten has its own way of going on.
    if (d && !d.soft && !s.asked && !t.st.led && k.tick > s.next && !t.air.busy() && g < 6) { /* On one's own two feet and going somewhere: they come along, and keep their thoughts to themselves. */ if (s.asks > 1 && !t.idle) { s.next = k.tick + 200; return; } if (s.asks++ > 1) { settle(d); return; } const again = s.asks > 1; t.speak(p.id, d.at === t.house.home ? S(again ? '집에 콩이도 기다리는데. 갈까?' : t.hour() < 9 ? '집에 가서 밥 먹자. 배고프지?' : '이제 집에 가자. 밥 먹어야지.', again ? 'Kong’s waiting at home, you know. Shall we?' : t.hour() < 9 ? 'Let’s go home for breakfast. Hungry?' : 'Let’s go home now. It’s time to eat.') : S(again ? '지호가 기다릴 텐데. 가 볼까?' : `이제 ${d.ko} 가자. 친구들이 기다려.`, again ? 'Jiho will be waiting. Shall we go and see?' : 'Let’s go to kindergarten. Your friends are waiting.')); ask(d); }
  } });
}
