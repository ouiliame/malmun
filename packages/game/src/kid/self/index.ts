import { dateOf, dist, HOUR, PLAYER, Rng, toWorld, turn, YEAR, type Json, type PersonId } from '../../core';
import { figureOf } from '../../people/bodies/figure';
import { call, CAST } from '../cast';
import { ID, kidModule, near, roleOf, type Answer, type Ear, type Idea, type Role, type Said } from '../contract';
import { birthdays } from './birthday';
import type { Dream, Feeling, Made, Mine, SelfService } from './contract';
import { dreamOf, retell, type Day } from './dream';
import { colds } from './ill';
import { FACES, HAIRS, kinOf, nightwear, numberFor, TOPS } from './looks';
export type * from './contract';

/** A sound a child makes is a thing the child does. */
const SOUNDS: [RegExp, Feeling][] = [[/^(으앙|으아앙|엉엉|흑흑|훌쩍|잉+)|\bwaa+h?\b/i, 'cry'], [/^(하하|히히|헤헤|호호|키키|ㅋㅋ|ㅎㅎ|까르르)|\bha ?ha\b/i, 'laugh'], [/^(흥|칫|삐졌|삐짐|나 삐)|\bhmph\b/i, 'sulk'], [/^(야호|만세|신난다|신나|앗싸|아싸|우와|깡충|폴짝|점프)|\b(yay|jump)\b/i, 'cheer'], [/에취|\bachoo\b/i, 'sneeze'], [/^(하암|아함)/, 'yawn']];
const LASTS: Partial<Record<Feeling, number>> = { cry: 9, sulk: 14 }, SHOWN: Record<Feeling, string> = { cry: 'kid_cry', laugh: 'laugh', sulk: 'kid_sulk', cheer: 'kid_hop', sneeze: 'kid_sneeze', yawn: 'kid_yawn' };
/** How a body this old moves and how high its eyes are. */
const BODY: [number, { walk: number; run: number; radius: number; tall: number; eye: number; far: number; near: number }][] = [[5, { walk: 1.55, run: 3.6, radius: 0.19, tall: 1.05, eye: 1.02, far: 3.1, near: 2.05 }], [6, { walk: 1.68, run: 4, radius: 0.2, tall: 1.13, eye: 1.1, far: 3.25, near: 2.12 }]];

export default kidModule({ id: 'kid.self', setup(reg) {
  const { sim } = reg, air = () => sim.service('hearing'), days = () => sim.service('days'), needs = () => sim.service('needs'), me = () => sim.player, name = () => call(me().name.given);
  let made: Made = { hair: HAIRS.m[0], face: 0, top: TOPS[0], glasses: false }, feeling: { f: Feeling; until: number } | null = null, height = 0, rise = 0, until = 0, ran = 0, faced = 0, lastFall = -99999, on: PersonId | null = null, push = 0;
  let dream: Dream | null = null, dreaming = false, lay = 0, quiet = 0, asked = 0, words: Day['words'] = [], who: Day['who'] = [], lines: Day['lines'] = [], helper: { ear: PersonId; since: number; at: 'coming' | 'asked' | 'answering' } | null = null;
  const age = () => Math.floor((sim.now - me().born) / YEAR), act = (a: string) => { me().doing = { act: a, since: sim.now }; }, fit = () => { sim.build = { ...(BODY.find(b => b[0] === age()) ?? BODY[age() < 5 ? 0 : 1])[1] }; };
  const looks = () => { if (!HAIRS[me().sex].includes(made.hair)) made.hair = HAIRS[me().sex][0]; me().look = numberFor(me(), sim.city, sim.now, made.face, kinOf(sim, me())); };
  const bedclothes = () => { const w = sim.service('wardrobe'); if (w.worn(PLAYER)?.top?.piece === 'pyjama') { const c = nightwear(me(), sim.city, sim.now); w.put(PLAYER, 'top', 'pyjama', c); w.put(PLAYER, 'bottom', 'wide', c); } };
  const api: SelfService = {
    made: () => ({ ...made }), hairs: () => HAIRS[me().sex], faces: FACES, make(m) { made = { ...made, ...m }; looks(); bedclothes(); const w = sim.service('wardrobe'), top = w.worn(PLAYER)?.top; if (m.top !== undefined && top && top.piece !== 'pyjama') w.put(PLAYER, 'top', top.piece, made.top); }, pyjama: () => nightwear(me(), sim.city, sim.now),
    feel(f) { feeling = { f, until: sim.tick + (LASTS[f] ?? 2.4) * 20 }; if (f === 'cheer') { api.jump(); } else if (LASTS[f]) { if (f === 'sulk') { const o = close(4)[0]; if (o) me().pose.yaw = Math.atan2(me().pose.x - o.pose.x, me().pose.z - o.pose.z); } act(SHOWN[f]); } else sim.act(PLAYER, { do: 'gesture', what: SHOWN[f] }); sim.bus.emit('kid.feel', { feeling: f }); },
    jump() { if (height > 0 || on || me().doing.act === 'sleep' || sim.tick < until) return false; if (/^(kid_|sit)/.test(me().doing.act)) act('stand'); rise = 2.35; height = 0.001; sim.act(PLAYER, { do: 'gesture', what: 'kid_hop' }); return true; },
    sit() { if (on) { api.ride(null); return true; } if (/^kid_(down|sulk|hurt)|^sit$/.test(me().doing.act)) { act('stand'); return true; } if (height > 0 || sim.tick < until || me().doing.act === 'sleep' || sim.service('move').vehicleOf(PLAYER)) return false; act('kid_down'); return true; },
    tumble(why) { if (on || height > 0) return; lastFall = sim.tick; until = sim.tick + 32; act('kid_tumble'); needs().add('hurt', 0.72 - needs().level('hurt'), why); days().note('self.fell'); sim.bus.emit('kid.fell', { why }); comes(); },
    held: () => sim.tick < until || !!on, ride(p) { if (p) { on = p; act('kid_ride'); push = 0; } else if (on) { const c = sim.person(on).pose, to = sim.service('ground').walk(c, -Math.sin(c.yaw) * 0.5, -Math.cos(c.yaw) * 0.5, 0.19, 1); Object.assign(me().pose, to); on = null; act('stand'); } }, riding: () => on,
    dream: () => dream, dreaming: () => dreaming, endDream() { dreaming = false; }, tall: () => figureOf(me(), sim.city, sim.now, kinOf(sim, me())).tall,
    ill: () => cold.now(), catchCold: (by, why) => cold.chill(by, why), cake: () => party.cake(), marks: () => party.marks(),
  };
  reg.service('self', api);
  const close = (m: number) => [...sim.people.values()].filter(p => p.id !== PLAYER && p.died === undefined && !['gone', 'sleep'].includes(p.doing.act) && p.place === me().place && dist(p.pose, me().pose) < m && Math.abs(p.pose.y - me().pose.y) < 1.5).sort((a, b) => dist(a.pose, me().pose) - dist(b.pose, me().pose)), grown = (p: { born: number }) => (sim.now - p.born) / YEAR > 15;
  const mine: Mine = { api, age, kin: () => (['mother', 'father', 'grandmother', 'sibling'] as Role[]).map(r => sim.person(ID[r])), tell(ear, l, then, loud) { air().answer(air().log().at(-1) ?? ({} as Said), ear, { say: l.map(([text, en, gesture]) => ({ text, en, to: PLAYER, ...(gesture ? { gesture } : {}), ...(loud ? { loud } : {}) })), ...(then ? { then } : {}) }); } };
  const cold = colds(reg, mine), party = birthdays(reg, mine);

  // ---------- how one body speaks to another ----------
  type Say = [string, string, string?]; const L = (l: Say[]): Answer => ({ say: l.map(([text, en, gesture]) => ({ text, en, to: PLAYER, ...(gesture ? { gesture } : {}) })) });
  const kind = (id: Ear): 'mother' | 'father' | 'gran' | 'teacher' | 'child' | 'baby' | 'other' => { const r = roleOf(id), p = sim.people.get(id as PersonId)!; if (r === 'mother' || r === 'father' || r === 'teacher') return r; if (r === 'grandmother') return 'gran'; const y = (sim.now - p.born) / YEAR; return y < 4 ? 'baby' : y < 13 ? 'child' : 'other'; };
  const ANSWER: Partial<Record<Feeling, Record<ReturnType<typeof kind>, Say[]>>> = {
    cry: { mother: [['아이고, 왜 울어?', 'Oh dear, why are you crying?', 'comfort'], ['이리 와, 엄마가 안아 줄게.', 'Come here, I’ll hold you.', 'hug']], father: [['어, 왜 울어? 아빠한테 말해 봐.', 'Hey, why are you crying? Tell Daddy.', 'comfort'], ['괜찮아, 괜찮아.', 'It’s all right, it’s all right.', 'hug']], gran: [['아이고, 내 새끼 왜 울어.', 'Oh, my baby, why the tears?', 'comfort'], ['할머니가 안아 줄게. 뚝!', 'Granny’s got you. There, stop now!', 'hug']], teacher: [['왜 울어요? 속상했어요?', 'Why are you crying? Were you upset?', 'comfort'], ['선생님한테 천천히 말해 줄래요?', 'Will you tell me slowly?', 'pat']], child: [['울지 마.', 'Don’t cry.', 'pat'], ['이거 볼래? 메롱!', 'Look at this! Bleh!']], baby: [['아야? 아야 했어?', 'Ouchie? Got an ouchie?']], other: [['아이고, 왜 울어? 엄마 어디 계셔?', 'Oh dear, why are you crying? Where’s your mum?', 'comfort']] },
    sulk: { mother: [['어머, 우리 애기 삐졌어?', 'Oh, is my little one sulking?', 'comfort'], ['뭐가 속상했을까? 엄마한테 말해 줘.', 'What upset you, I wonder? Tell me.']], father: [['어? 삐졌네, 삐졌어.', 'Uh-oh, somebody’s sulking.', 'laugh'], ['간지럼 태운다! 간질간질.', 'I’m going to tickle you! Tickle, tickle.']], gran: [['누가 우리 강아지를 삐지게 했어?', 'Who made my little one sulk?', 'comfort'], ['할머니가 혼내 줄게.', 'Granny will have a word with them.']], teacher: [['속상한 일이 있었어요?', 'Did something upset you?', 'comfort'], ['말하고 싶을 때 말해 줘요. 기다릴게요.', 'Tell me when you want to. I’ll wait.']], child: [['삐졌어?', 'Are you sulking?'], ['미안. 같이 놀자.', 'Sorry. Let’s play together.']], baby: [['흥!', 'Hmph!']], other: [['왜 그래? 속상한 일 있어?', 'What’s the matter? Did something upset you?']] },
    laugh: { mother: [['뭐가 그렇게 재밌어?', 'What’s so funny?', 'laugh']], father: [['하하, 왜 웃어? 아빠도 알려 줘.', 'Haha, what is it? Tell me too.', 'laugh']], gran: [['아이고, 웃는 것도 예뻐라.', 'Even your laugh is lovely.', 'laugh']], teacher: [['뭐가 그렇게 재밌어요?', 'What’s so funny?', 'laugh']], child: [['히히! 왜? 왜?', 'Hee hee! What? What?', 'laugh']], baby: [['까르르!', 'Hee hee hee!', 'laugh']], other: [['기분이 좋은가 보네.', 'Ha, somebody’s happy.', 'laugh']] },
    cheer: { mother: [['우와, 높이도 뛰네!', 'Wow, what a high jump!', 'clap']], father: [['이야, 잘 뛴다!', 'Hey, good jumping!', 'clap']], gran: [['아이고, 넘어질라. 살살.', 'Careful, you’ll fall. Gently.']], teacher: [['신났네요!', 'Somebody’s excited!', 'clap']], child: [['나도! 나도 뛸래!', 'Me too! I want to jump!', 'cheer']], baby: [['깡충!', 'Hop!', 'cheer']], other: [['우와, 힘이 넘치네.', 'Ha, full of beans.']] },
    sneeze: { mother: [['감기 걸렸나? 이리 와, 코 풀자.', 'Are you catching a cold? Come and blow your nose.', 'comfort'], ['흥, 해 봐. 흥!', 'Blow. Hard!']], father: [['어이쿠, 크게도 한다.', 'Whoa, that was a big one.', 'laugh']], gran: [['춥게 입어서 그래. 따뜻하게 입어.', 'You’re not dressed warmly enough. Wrap up.']], teacher: [['팔로 이렇게 가려 볼까요?', 'Shall we cover it with our arm, like this?']], child: [['으, 침 튀었어!', 'Eww, you spat on me!', 'laugh']], baby: [['에치!', 'Choo!']], other: [['아이고, 감기 조심해.', 'Mind you don’t catch cold.']] },
    yawn: { mother: [['졸리지? 조금만 더 있다가 자자.', 'Sleepy? Bed in a little while.', 'pat']], father: [['하품하네. 아빠도 졸리다.', 'A yawn. Now I’m sleepy too.', 'kid_yawn']], gran: [['졸리면 할머니 무릎 베고 누워.', 'If you’re sleepy, lay your head on Granny’s lap.']], teacher: [['졸려요? 조금 있다 낮잠 자요.', 'Sleepy? Nap time soon.']], child: [['하암… 나도 졸려.', 'Yaaawn… now I’m sleepy too.', 'kid_yawn']], baby: [['하아…', 'Haaa…', 'kid_yawn']], other: [['졸린가 보구나.', 'You look sleepy.']] },
  };
  const soundOf = (t: string) => SOUNDS.find(s => s[0].test(t.trim()))?.[1];
  reg.on('kid.said', s => {
    remember(s); quiet = sim.tick; if (s.by !== PLAYER || sim.tick < until) return; const f = soundOf(s.text); if (f) api.feel(f);
  });

  // ---------- after a fall ----------
  /** The nearest grown-up who saw it comes over; a friend will do. */
  function comes(): void { const l = close(16), p = l.find(grown) ?? l[0]; if (!p) return; helper = { ear: p.id, since: sim.tick, at: 'coming' }; const r = roleOf(p.id), q = me().pose, a = Math.atan2(p.pose.x - q.x, p.pose.z - q.z); if (r && dist(p.pose, q) > 1.2) days().hold(r, 'self.fell', { at: { x: q.x + Math.sin(a) * 0.75, y: q.y, z: q.z + Math.cos(a) * 0.75, yaw: a + Math.PI }, act: 'comfort', run: true }, 91); }
  const better = (h: PersonId) => { const r = roleOf(h); if (r) days().hold(r, 'self.fell', null); helper = null; needs().ease('hurt', 1, 'blown on'); if (/^kid_(hurt|tumble|cry)/.test(me().doing.act)) act('stand'); };
  const FELL: Record<ReturnType<typeof kind>, [Say, Say, Say]> = { mother: [['어머! 괜찮아? 어디 봐.', 'Oh! Are you all right? Let me see.', 'comfort'], ['엄마가 호 해 줄게. 호~', 'Mummy will blow it better. Hooo.', 'comfort'], ['우와, 씩씩하네! 툭툭 털자.', 'So brave! Let’s dust you off.', 'clap']], father: [['어이쿠! 안 다쳤어?', 'Whoops! Are you hurt?', 'comfort'], ['어디, 아빠가 호~ 해 줄게.', 'Here, Daddy will blow on it. Hooo.', 'comfort'], ['역시! 자, 일어나자. 영차!', 'That’s it! Up we get. Heave-ho!', 'clap']], gran: [['아이고, 이를 어째! 안 다쳤어?', 'Oh my, oh my! Are you hurt?', 'comfort'], ['할머니 손은 약손. 호~', 'Granny’s hand is medicine. Hooo.', 'comfort'], ['아이고, 장하다 우리 강아지.', 'What a brave little one.', 'pat']], teacher: [['괜찮아요? 어디 아파요?', 'Are you all right? Where does it hurt?', 'comfort'], ['선생님이 호~ 해 줄게요.', 'I’ll blow on it for you. Hooo.', 'comfort'], ['정말 씩씩해요! 툭툭 털어 볼까요?', 'So brave! Shall we dust it off?', 'clap']], child: [['괜찮아? 아파?', 'Are you OK? Does it hurt?', 'comfort'], ['호~ 해 줄게. 호~', 'I’ll blow on it. Hooo.', 'comfort'], ['일어나! 같이 가자.', 'Get up! Let’s go together.']], baby: [['아야?', 'Ouchie?'], ['호!', 'Hoo!'], ['헤헤.', 'Heh.']], other: [['아이고, 괜찮니? 안 다쳤어?', 'Oh dear, are you all right? Not hurt?', 'comfort'], ['어디 보자. 호~ 이제 괜찮지?', 'Let’s see. Hooo. Better now?', 'comfort'], ['씩씩하네. 천천히 다녀.', 'Brave little one. Take it slowly.', 'nod']] };
  reg.system({ id: 'kid.self.ears', order: 442, init() {
    air().listen({ id: 'self.fell', ears: 'anyone', rank: 91, hear(h) { if (helper?.ear !== h.ear || helper.at === 'answering' || h.said.by !== PLAYER) return null; const F = FELL[kind(h.ear)], e = h.ear as PersonId; helper.at = 'answering'; const brave = /안\s?아(파|프|팠)|괜찮|not? hurt|fine|okay/i.test(h.said.text) || h.said.gist.kind === 'no'; days().grow(brave ? 'brave' : 'told', brave ? 0.05 : 0.04); return { ...L([brave ? F[2] : F[1]]), then: () => better(e) }; } });
    air().listen({ id: 'self.feeling', ears: 'anyone', rank: 75, hear(h) { if (h.said.by !== PLAYER || !h.ear.startsWith('p:') || h.gap > 9) return null; const f = soundOf(h.said.text), a = f && ANSWER[f]?.[kind(h.ear)]; if (!f || !a || (f === 'laugh' && h.gap > 5) || h.said.text.replace(/[^가-힣]/g, '').length > 4) return null; /* "우와, 예쁘다!" says something; "야호!" is only a sound. */ return { ...L(a), ...(f === 'cry' || f === 'sulk' ? { then: () => { if (feeling?.f === f) { feeling = null; if (me().doing.act === SHOWN[f]) act('stand'); } needs().ease('lonely', 0.5, 'comforted'); } } : {}) }; } });
    // Up on a back, at any time: mother, father, grandmother.
    air().listen({ id: 'self.ride', ears: [ID.mother, ID.father, ID.grandmother], rank: 74, hear(h) { if (h.said.by !== PLAYER) return null; const e = h.ear as PersonId; if (on === e && /내려|내릴|걸을래|걸어|\bdown\b/i.test(h.said.text)) return { ...L([['그래, 걸어가자. 영차.', 'All right, you walk. Down we go.']]), then: () => api.ride(null) }; if (on || !/업어|업힐|어부바|piggy ?back|carry me/i.test(h.said.text)) return null; if (h.gap > 3.5) return L([['업어 줘? 이리 와.', 'You want a piggyback? Come here.']]); return { ...L([[e === ID.grandmother ? '아이고 허리야. 그래, 어부바!' : '업어 줘? 자, 어부바!', e === ID.grandmother ? 'Oh, my back. All right, up you come!' : 'A piggyback? Here, hop on!']]), then: () => { api.ride(e); days().note('self.rode'); } }; } });
    // "무슨 꿈 꿨어?" and what comes of telling it.
    air().listen({ id: 'self.dream', ears: 'anyone', rank: 72, hear(h) { const p = dream?.parts.find(p => (p.thing && h.said.text.includes(p.thing) && /(탔|타고|내렸|왔|갔|작아)/.test(h.said.text)) || (p.how === 'said' && h.said.text.includes(p.who!) && /웃었/.test(h.said.text))); if (h.said.by !== PLAYER || !dream || dream.day !== days().day() - 1 || !(p || /꿈|dream/i.test(h.said.text)) || !h.ear.startsWith('p:') || (!h.meant && h.gap > 5)) return null; const k = kind(h.ear), q = p ?? dream.parts[0], yo = k === 'teacher' || k === 'other', back = retell(q); days().grow('dream', 0.03); days().note('self.told_dream');
      if (k === 'baby') return L([['꿈! 꿈!', 'Dream! Dream!']]); if (k === 'child') return L([['진짜? 나도 그 꿈 꿀래!', 'Really? I want that dream too!']]); return { say: [{ text: q.how === 'said' ? `꿈에 ${q.who}도 나왔어${yo ? '요' : ''}?` : `꿈에서 ${back.text.replace(/!$/, '')}${yo ? '요' : ''}?`, en: q.how === 'said' ? `${q.whoEn![0].toUpperCase()}${q.whoEn!.slice(1)} was in it too?` : `In your dream? ${back.en}`, to: PLAYER, gesture: 'laugh' }, { text: yo ? '우와, 정말 재밌는 꿈이네요.' : '우와, 재밌었겠다! 엄마도 데려가지.'.replace('엄마', k === 'father' ? '아빠' : k === 'gran' ? '할머니' : '엄마'), en: yo ? 'What a funny dream.' : 'That sounds fun! You should have taken me along.', to: PLAYER }] }; } });
    // Any mirror in the house shows who that is, and lets it be somebody a little different.
    const h = sim.service('house').home, b = sim.plan.buildings.get(sim.place(h).building!)!, glass = (sim.service('interiors').of(h)?.furniture ?? []).filter(f => /mirror/.test(f.kind)).map(f => ({ ...toWorld(b, f.x, f.z), y: me().pose.y + 1 }));
    sim.service('hands').provide('self.mirror', c => (c.place !== h ? [] : glass.filter(g => Math.hypot(g.x - c.pose.x, g.z - c.pose.z) < 1.1).slice(0, 1).map(at => ({ id: 'self:mirror', name: { text: '거울', en: 'the mirror' }, at, verbs: ['use' as const], as: { use: { text: '거울 보기', en: 'Look in the mirror' } }, rank: 1.3 })))); sim.service('hands').handle('use', 70, t => { if (t.id !== 'self:mirror') return false; sim.bus.emit('kid.mirror', {}); return true; });
    air().suggest('self', (): Idea[] => {
      const n = (id: 'hurt' | 'tired') => needs().level(id), out: Idea[] = [], h = helper; if (h || n('hurt') > 0.5) out.push({ text: '아야! 무릎 아파', en: 'Ow! My knee hurts', kind: 'need', weight: 0.97 }, { text: '하나도 안 아파!', en: 'It doesn’t hurt a bit!', kind: 'feel', weight: 0.95 }, { text: '으앙', en: 'Waaah', kind: 'sound', weight: 0.9 });
      if (on) return [{ text: '내려 줘', en: 'Put me down', kind: 'want', weight: 0.9 }, { text: '더 빨리!', en: 'Faster!', kind: 'command', weight: 0.6 }, ...out]; const kin = close(4).some(p => [ID.mother, ID.father, ID.grandmother].includes(p.id)); if (kin) out.push({ text: '업어 줘', en: 'Give me a piggyback', kind: 'want', weight: 0.42 + n('tired') * 0.4 });
      if (dream && dream.day === days().day() - 1 && dateOf(sim.now).hours < 11 && days().known('self.told_dream')?.day !== days().day() && close(5).length) out.push(...dream.parts.slice(0, 2).map((p, i): Idea => ({ ...retell(p), kind: 'tell', weight: (asked === days().day() ? 0.93 : 0.62) - i * 0.03 }))); if (close(6).length) out.push({ text: '히히', en: 'Hee hee', kind: 'sound', weight: 0.2 }, { text: '흥!', en: 'Hmph!', kind: 'sound', weight: 0.18 }); return out;
    });
  } });

  // ---------- the night ----------
  function remember(s: Said): void {
    if (dreaming || sim.skipping) return; const kid = s.by === PLAYER, r = s.by.startsWith('p:') ? roleOf(s.by) : null, near0 = near(s.pose, me().pose) < 12; if (!kid && !near0) return; const g = s.gist;
    if (g.thing && g.word && /^(food|drink|item)\./.test(g.thing)) { const w = words.find(x => x.thing === g.thing); if (w) w[kid ? 'mine' : 'heard']++; else words.push({ thing: g.thing, word: g.word, mine: +kid, heard: +!kid }); }
    if (kid) return; const c = r ? CAST[r].call : null, pet = s.by.startsWith('pet:') ? sim.service('pets').get(s.by as `pet:${string}`)?.name : null; const n = c ? { name: c[0], en: c[1] } : pet ? { name: pet.text, en: pet.en } : null; if (!n) return; const w = who.find(x => x.name === n.name); if (w) w.n++; else who.push({ ...n, pet: !!pet, n: 1 });
    if (c && s.text.length > 4 && s.text.length < 17 && !/\?/.test(s.text)) { lines.push({ name: n.name, en: n.en, text: s.text.replace(/[.!~]+$/, ''), textEn: s.en.replace(/[.!]+$/, '') }); if (lines.length > 24) lines.shift(); }
  }
  reg.on('kid.did', e => { if (e.thing.startsWith('pet:')) { const p = sim.service('pets').get(e.thing as `pet:${string}`); if (!p) return; const w = who.find(x => x.name === p.name.text); if (w) w.n += 2; else who.push({ name: p.name.text, en: p.name.en, pet: true, n: 2 }); } });
  const fall = () => { const r = Rng.of(`dream/${sim.seed}/${days().day()}`), pet = sim.service('pets').all()[0]; if (pet && !who.some(w => w.pet)) who.push({ name: pet.name.text, en: pet.name.en, pet: true, n: 0 }); dream = dreamOf(dateOf(sim.now).hours < 12 ? days().day() - 1 : days().day(), { words, who, lines }, n => r.int(0, n - 1)); dreaming = true; sim.service('hands').drop(); words = []; who = []; lines = []; sim.bus.emit('kid.dream', { dream }); };

  // ---------- the body itself ----------
  reg.system({ id: 'kid.self.before', order: 505, step() { const p = me(); if (height > 0) p.pose.y -= height; if (sim.tick < until || on) { if (on) push = Math.hypot(sim.intent.x, sim.intent.z) > 0.6 ? push + 1 : 0; sim.intent.x = sim.intent.z = 0; } } });
  reg.system({ id: 'kid.self', order: 520,
    init() { looks(); fit(); bedclothes(); lastFall = sim.tick; },
    step(s) {
      const p = me(), i = sim.intent, len = Math.hypot(i.x, i.z); if (sim.skipping) { height = 0; if (p.doing.act !== 'sleep') return; }
      if (height > 0) { height += rise * s.dt; rise -= 9.4 * s.dt; if (height <= 0) height = 0; else p.pose.y += height; }
      if (on) { const c = sim.people.get(on); if (!c || c.doing.act === 'sleep') api.ride(null); else if (push > 24) api.ride(null); else { const t = c.pose; Object.assign(p.pose, { x: t.x - Math.sin(t.yaw) * 0.2, y: t.y + 0.56, z: t.z - Math.cos(t.yaw) * 0.2, yaw: t.yaw }); p.place = c.place; p.floor = c.floor; if (p.doing.act !== 'kid_ride') act('kid_ride'); } }
      if (feeling && sim.tick > feeling.until) { if (p.doing.act === SHOWN[feeling.f]) act('stand'); feeling = null; }
      // Small legs, big hurry: a sharp turn or a kerb at full speed, now and then.
      const fast = p.doing.act === 'run' && len > 0.7 && !height; ran = fast ? ran + 1 : 0; if (fast) { const w = Math.atan2(i.x, i.z), sharp = Math.abs(turn(faced, w)); faced = ran < 2 ? w : faced + turn(faced, w) * 0.2; if (ran > 60 && sim.tick - lastFall > 2600) { const wet = sim.service('weather').now().rain > 0.2 && !p.place, r = Rng.of(`trip/${sim.seed}/${sim.tick}`); if (r.chance((sharp > 1.1 ? 0.12 : 0) + (wet ? 0.004 : 0.0006))) api.tumble(sharp > 1.1 ? 'turned too fast' : 'ran too fast'); } }
      if (helper) {
        const h = helper, q = sim.people.get(h.ear), k = kind(h.ear), since = sim.tick - h.since;
        if (!q || (h.at === 'coming' && since > 900)) { const r = roleOf(h.ear); if (r) days().hold(r, 'self.fell', null); helper = null; }
        else if (h.at === 'coming' && since > 26 && dist(q.pose, p.pose) < (roleOf(h.ear) ? 1.8 : 16)) { helper = { ear: h.ear, since: sim.tick, at: 'asked' }; mine.tell(h.ear, [FELL[k][0]]); }
        else if (h.at === 'asked' && since > 220 && !air().busy()) { h.at = 'answering'; mine.tell(h.ear, [FELL[k][1]], () => better(h.ear)); }
      }
      if (needs().level('hurt') > 0 && sim.tick - lastFall > 900 && !helper) needs().ease('hurt', 0.002, 'time');
      // The days module lets the night pass; what is dreamt meanwhile is made here, and lasts until somebody calls.
      const h = dateOf(sim.now).hours, night = h >= 19.4 || h < 6.4; if (p.doing.act !== 'sleep') { if (dreaming && !sim.skipping && ++lay > 440) dreaming = false; return; } if (sim.skipping) { lay = 0; if (night && dream?.day !== (h < 12 ? days().day() - 1 : days().day())) fall(); } else if (++lay > 440) dreaming = false;
    },
    minute() { const h = dateOf(sim.now).hours; if (sim.service('wardrobe').worn(PLAYER)?.top?.color === 0x4f8fb0) bedclothes(); if (!sim.skipping && (h > 19.8 || h < 6) && me().doing.act !== 'sleep' && needs().level('tired') > 0.6 && !air().busy() && Rng.of(`yawn/${sim.now}`).chance(0.05)) api.feel('yawn'); },
    save: () => ({ made, height, on, dream, dreaming, words, who, lines, asked, quiet: sim.tick - quiet, fell: sim.tick - lastFall }) as unknown as Json,
    load(d) { const x = d as unknown as { made: Made; height: number; on: PersonId | null; dream: Dream | null; dreaming: boolean; words: Day['words']; who: Day['who']; lines: Day['lines']; asked: number; quiet: number; fell: number }; ({ made, height, on, dream, dreaming, words, who, lines, asked } = x); quiet = sim.tick - x.quiet; lastFall = sim.tick - x.fell; }, loaded() { fit(); looks(); },
  });
  // Before breakfast whoever is near asks what the night was like.
  reg.system({ id: 'kid.self.asks', order: 443, step(s) {
    if (s.tick % 20 || sim.skipping || air().busy() || !dream || asked === days().day() || dream.day !== days().day() - 1 || cold.now() || days().scene().id !== 'wake' || sim.tick - quiet < 90 || days().known('self.told_dream')?.day === days().day()) return; const p = [ID.grandmother, ID.father, ID.mother].find(id => { const q = sim.person(id); return q.place === me().place && !['sleep', 'gone'].includes(q.doing.act) && dist(q.pose, me().pose) < 3; }); if (!p) return; asked = days().day();
    mine.tell(p, p === ID.grandmother ? [['우리 강아지, 간밤에 무슨 꿈 꿨어?', 'What did you dream about last night, my little one?']] : [['잘 잤어? 무슨 꿈 꿨어?', 'Did you sleep well? What did you dream about?']]);
  } });
  reg.on('kid.birthday', () => { fit(); looks(); });
  // Clothes chosen in the mirror, wherever the day would otherwise put on its own.
  reg.on('kid.scene', e => { const w = sim.service('wardrobe'), t = w.worn(PLAYER)?.top; if (t?.piece === 'hoodie' && t.color === 0xe7b53c) w.put(PLAYER, 'top', 'hoodie', made.top); void e; });
  void HOUR; void name;
} });
