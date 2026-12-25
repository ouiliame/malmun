import { dateOf, PLAYER, toWorld, YEAR, type Person, type PersonId } from '../../core';
import { ID, roleOf, type Answer, type Heard, type Idea, type Line, type NeedId } from '../contract';
import type { Registry } from '../../core';

/** Who notices, and what they do. A need that is not spoken of is seen by somebody at 0.8, and at the top of the scale it is taken care of.
 *  Nobody scolds: everybody here has been five. */
type Voice = 'kin' | 'gran' | 'teacher' | 'other';
type Say3 = [string, string, string?];
const SEEN: Record<NeedId, Partial<Record<Voice, Say3[]>>> = {
  toilet: { kin: [['왜 자꾸 꼼지락거려? 쉬 마려워?', 'Why are you wriggling? Do you need a wee?'], ['쉬 참는 거 아니지? 참으면 안 돼.', 'You’re not holding it in, are you? You mustn’t.']], gran: [['우리 강아지, 쉬 마렵구나?', 'You need a wee, don’t you, little one?']], teacher: [['화장실 가고 싶어요? 선생님이랑 같이 갈까요?', 'Do you need the toilet? Shall we go together?']], other: [['꼬마야, 화장실 가고 싶어? 저기 가게에 물어봐.', 'Do you need the toilet, little one? Try asking in that shop.']] },
  hungry: { kin: [['배에서 꼬르륵 소리 나네. 배고파?', 'I can hear your tummy. Are you hungry?'], ['밥 먹은 지 한참 됐네. 뭐 좀 먹을까?', 'It’s a while since you ate. Shall we have something?']], gran: [['아이고, 배고프겠다. 뭐 좀 먹을래?', 'Oh, you must be hungry. Would you like something?']], teacher: [['배고파요? 간식 먹을까요?', 'Are you hungry? Shall we have a snack?']], other: [['배고파 보이네. 밥은 먹었어?', 'You look hungry. Have you eaten?']] },
  thirsty: { kin: [['목마르지? 물 마실래?', 'You must be thirsty. Some water?'], ['입술이 바짝 말랐네. 물 좀 마시자.', 'Your lips are dry. Have some water.']], gran: [['목마르지? 할미가 물 줄까?', 'Thirsty? Shall I get you some water?']], teacher: [['물 마실래요?', 'Would you like some water?']] },
  tired: { kin: [['눈이 반쯤 감겼네. 졸려?', 'Your eyes are half shut. Sleepy?']], gran: [['졸리구나. 할미 무릎에 누울래?', 'You’re sleepy. Want to lie on my lap?']], teacher: [['졸려요? 저기 누워서 쉬어도 돼요.', 'Are you sleepy? You can lie down over there.']], other: [['꼬마야, 졸려? 집이 어디야?', 'Sleepy, little one? Where do you live?']] },
  cold: { kin: [['손이 꽁꽁 얼었네! 추워?', 'Your hands are freezing! Are you cold?']], gran: [['아이고, 볼이 빨갛네. 춥지?', 'Oh, your cheeks are red. You’re cold, aren’t you?']], teacher: [['추워요? 이리 와요.', 'Are you cold? Come here.']], other: [['안 추워? 잠바 입고 다녀야지.', 'Aren’t you cold? You should have your jacket on.']] },
  hot: { kin: [['땀 좀 봐! 더워?', 'Look at you sweating! Are you hot?']], teacher: [['더워요? 물 마시고 해요.', 'Are you hot? Have some water first.']] },
  lonely: { kin: [['심심해? 엄마랑 놀까?', 'Are you bored? Shall we play?']], gran: [['심심하지? 할미랑 실뜨기할까?', 'Bored? Shall we play cat’s cradle?']], teacher: [['혼자 있어요? 친구들이랑 같이 놀까요?', 'All by yourself? Shall we find you some friends?']] },
  dirty: { kin: [['손이 새까맣네! 뭐 했어?', 'Your hands are black! What have you been up to?']], gran: [['어디서 이렇게 놀았어? 손부터 씻자.', 'Where have you been playing? Let’s wash those hands.']], teacher: [['손 씻고 올까요? 뽀득뽀득!', 'Shall we wash our hands? Squeaky clean!']] },
  scared: { kin: [['무서웠어? 엄마 여기 있어.', 'Were you scared? I’m here.', 'hug']], gran: [['무서웠구나. 할미가 있잖아.', 'You were scared. Granny’s here.', 'hug']], teacher: [['괜찮아요. 선생님이 옆에 있을게요.', 'It’s all right. I’ll stay with you.', 'hug']], other: [['어두운데 혼자 있어? 무섭지? 엄마한테 전화할까?', 'On your own in the dark? That’s scary. Shall I ring your mum?']] },
  ill: {}, hurt: {},
};
const DONE: Record<string, Partial<Record<Voice, Say3>>> = {
  toilet: { kin: ['얼른, 얼른! 같이 가자.', 'Quick, quick! I’ll come with you.'], gran: ['얼른 가자, 얼른.', 'Come along, quick.'], teacher: ['얼른 가요! 선생님이 문 앞에 있을게요.', 'Quick! I’ll wait by the door.'] },
  hungry: { kin: ['자, 이거 먹고 있어.', 'Here, have this for now.', 'give'], gran: ['자, 떡 하나 먹어. 꼭꼭 씹어서.', 'Here, have a rice cake. Chew it well.', 'give'], teacher: ['자, 여기 간식이에요. 맛있게 먹어요.', 'Here’s a snack. Enjoy it.', 'give'] },
  thirsty: { kin: ['자, 물. 꿀꺽꿀꺽!', 'Here, water. Gulp, gulp!', 'give'], gran: ['자, 물 마셔라.', 'Here, have some water.', 'give'], teacher: ['여기 물이요. 천천히 마셔요.', 'Here’s some water. Drink it slowly.', 'give'] },
  cold: { kin: ['이리 와. 꼬옥. 이제 따뜻하지?', 'Come here. Squeeze. Warm now?', 'hug'], gran: ['할미 품으로 들어와. 옳지.', 'Come into my arms. There.', 'hug'], teacher: ['담요 덮어 줄게요. 따뜻하죠?', 'I’ll put a blanket round you. Isn’t that warm?', 'pat'] },
  tired: { kin: ['가서 조금만 누워 있자. 코 자.', 'Let’s lie down for a bit. Sleep tight.', 'pat'], gran: ['할미가 토닥토닥해 줄게.', 'I’ll pat you to sleep.', 'pat'], teacher: ['조금만 쉬어요.', 'Have a little rest.', 'pat'] },
  lonely: { kin: ['좋아! 엄마가 간지럼 태워야지. 간질간질!', 'Right! I’m going to tickle you. Tickle, tickle!', 'laugh'], gran: ['자, 손 줘 봐. 쎄쎄쎄! 푸른 하늘 은하수…', 'Give me your hands. Clap, clap, clap! Blue sky, Milky Way…', 'clap'], teacher: ['지호야, 같이 놀자! 여기 와 볼래요?', 'Jiho, come and play with us!', 'wave'] },
  scared: { kin: ['꼭 안아 줄게. 이제 하나도 안 무섭지?', 'I’ll hold you tight. Not scared any more?', 'hug'], gran: ['할미 손 꼭 잡아. 옳지.', 'Hold my hand tight. There.', 'hug'], teacher: ['손 잡고 있을게요. 괜찮죠?', 'I’ll hold your hand. All right?', 'hug'] },
  hot: { kin: ['부채질해 줄게. 살랑살랑.', 'I’ll fan you. Swish, swish.', 'pat'], teacher: ['그늘에서 조금 쉬어요.', 'Let’s rest in the shade.', 'pat'] },
  dirty: { kin: ['자, 물티슈로 쓱싹쓱싹!', 'Here, a wet wipe. Rub-a-dub!', 'pat'], gran: ['할미가 닦아 줄게. 이 손, 저 손.', 'I’ll wipe them. This hand, that hand.', 'pat'], teacher: ['선생님이 닦아 줄게요. 깨끗해졌다!', 'Let me wipe them. All clean!', 'pat'] },
};
const WET: Record<Voice, Say3[]> = { kin: [['어, 쉬했어? 괜찮아, 괜찮아.', 'Oh, did you have an accident? It’s all right.', 'hug'], ['엄마도 어렸을 때 그랬어. 바지 갈아입자.', 'I did it too when I was little. Let’s get you dry trousers.']], gran: [['괜찮다, 괜찮아. 그럴 수도 있지.', 'Never mind, never mind. It happens.', 'hug'], ['네 아빠도 여섯 살까지 그랬어.', 'Your dad did it until he was six.', 'laugh']], teacher: [['괜찮아요. 누구나 그럴 수 있어요.', 'It’s all right. It can happen to anyone.', 'pat'], ['선생님이랑 바지 갈아입어요. 비밀로 할게요.', 'Let’s change your trousers. It’ll be our secret.']], other: [['괜찮아, 울지 마. 집에 가서 갈아입으면 돼.', 'It’s all right, don’t cry. You can change at home.', 'pat']] };
const SNACK: Record<Voice, string> = { kin: 'tangerine', gran: 'tteok', teacher: 'banana_milk', other: 'tangerine' };

export function care(reg: Registry): { save(): unknown; load(d: unknown): void } {
  const { sim } = reg; let told: Record<string, number> = {}, asked: { who: PersonId; need: NeedId; until: number } | null = null, late = 0, heard = -1e9, led: { x: number; y: number; z: number; until: number } | null = null; const rng = sim.rng.fork('kid.care');
  const N = () => sim.service('needs'), air = () => sim.service('hearing'), days = () => sim.service('days'), me = () => sim.player, L = (s: Say3, to = PLAYER): Line => ({ text: s[0], en: s[1], to, ...(s[2] ? { gesture: s[2] } : {}) });
  const voice = (p: Person): Voice => { const r = roleOf(p.id); return r === 'grandmother' ? 'gran' : r === 'mother' || r === 'father' ? 'kin' : r === 'teacher' ? 'teacher' : 'other'; };
  /** The father is not the mother. */
  const own = (p: Person, s: Say3): Say3 => (p.id === ID.father ? [s[0].replaceAll('엄마', '아빠'), s[1], s[2]] : s);
  const grown = (r: number): Person | null => [...sim.people.values()].filter(p => p.id !== PLAYER && p.died === undefined && !['gone', 'sleep'].includes(p.doing.act) && !p.doing.vehicle && p.place === me().place && sim.now - p.born > 18 * YEAR && Math.hypot(p.pose.x - me().pose.x, (p.pose.y - me().pose.y) * 2, p.pose.z - me().pose.z) < r).sort((a, b) => rank(a) - rank(b))[0] ?? null, rank = (p: Person) => ({ kin: 0, gran: 0, teacher: 0, other: 20 })[voice(p)] + Math.hypot(p.pose.x - me().pose.x, p.pose.z - me().pose.z);
  const toilet = () => { const at = me().place, I = sim.service('interiors'); if (!at || !sim.place(at).building) return null; const f = I.of(at)?.furniture.find(x => x.uses.includes('toilet')); if (!f) return null; const q = f.spot ?? f, b = sim.plan.buildings.get(sim.place(at).building!)!; return { local: { x: q.x, z: q.z }, pose: { ...toWorld(b, q.x, q.z), y: me().pose.y } }; };
  /** What a grown-up does about it, now. */
  function help(p: Person, id: NeedId): Answer {
    const v = voice(p), d = DONE[id]?.[v]; if (id === 'toilet') { const at = toilet(); return { say: d && at ? [L(d)] : [], then: () => { if (!at) return; led = { ...at.pose, until: sim.tick + 45 * 20 }; if (me().place === sim.service('house').kindergarten) sim.service('acorns').class.walkTo(at.local); else sim.service('move').go(PLAYER, at.pose); } }; }
    return { say: d ? [L(own(p, d))] : [], then: () => {
      if (id === 'hungry' || id === 'thirsty') { sim.act(p.id, { do: 'gesture', what: 'give', to: PLAYER }); const held = sim.carried(PLAYER).find(i => i.at.in === 'person' && i.at.hold); if (held) held.at = { in: 'person', id: PLAYER }; sim.make(id === 'hungry' ? SNACK[v] : 'water', 1, PLAYER, { in: 'person', id: PLAYER, hold: true }); return; }
      if (id === 'tired') { const H = sim.service('house'), b = me().place === H.home ? H.spot('sleep', 'mine')?.pose : null; if (b) sim.service('move').go(PLAYER, b); else N().ease('tired', 0.25, 'rest'); return; }
      N().ease(id, id === 'dirty' ? 0.8 : 0.6, p.id);
    } };
  }
  const ideas = (): Idea[] => { if (!asked || sim.tick > asked.until) return []; const t = voice(sim.person(asked.who)) === 'teacher', y = (a: string) => (t ? `${a}요` : a); return [{ text: t ? '네!' : '응!', en: 'Yes!', kind: 'yes', weight: 0.99 }, { text: y('괜찮아'), en: 'I’m all right', kind: 'no', weight: 0.97 }]; };
  reg.system({ id: 'kid.care', order: 455, init() {
    air().suggest('care', ideas);
    air().listen({ id: 'care', ears: 'anyone', rank: 69, hear(h: Heard) { if (h.said.by !== PLAYER || !asked || h.ear !== asked.who || sim.tick > asked.until || h.clear < 0.4) return null; const k = h.said.gist.kind, id = asked.need, p = sim.person(asked.who); if (['no', 'refuse'].includes(k) || /괜찮/.test(h.said.text)) { asked = null; const t = voice(p) === 'teacher'; return { say: [L(t ? ['알았어요. 필요하면 말해요.', 'All right. Tell me if you need to.', 'nod'] : ['그래? 알았어. 그럼 이따 말해.', 'No? All right. Tell me later, then.', 'nod'])] }; } if (k === 'yes' || k === 'need' || k === 'want' || k === 'love') { asked = null; days().grow('saying what one needs', 0.02); return help(p, id); } return null; } });
    // Said out loud, away from the kitchen: they do not only ask, they see to it.
    air().listen({ id: 'care.said', ears: [ID.mother, ID.father, ID.grandmother], rank: 56, hear(h: Heard) { if (h.said.by !== PLAYER || h.said.gist.kind !== 'need' || h.gap > 6 || h.clear < 0.4 || (me().place === sim.service('house').home && !air().log().slice(-7).some(l => l.by === h.ear && /물 마실래|밥 먹을래|물 줄까|먹을래\?/.test(l.text)))) return null; const id = (h.said.gist.thing ?? '').slice(8) as NeedId; if (!['thirsty', 'hungry', 'cold', 'dirty'].includes(id) || N().level(id) < 0.3) return null; days().grow('saying what one needs', 0.02); return help(sim.person(h.ear as PersonId), id); } });
  }, step(s) {
    // Taken there by the hand, the rest goes by itself.
    if (led && s.tick % 5 === 0) { const p = me().pose; if (Math.hypot(p.x - led.x, p.z - led.z) < 0.9) { led = null; sim.service('move').stop(PLAYER); me().doing = { act: 'stand', since: sim.now }; sim.bus.emit('kid.did', { verb: 'toilet', thing: 'led' }); } else if (s.tick > led.until) led = null; }
    if (sim.skipping) { heard = s.tick; return; } if (s.tick % 20 || sim.skipping || s.tick - heard < 100 || sim.service('outside').town.waiting || me().doing.act === 'sleep' || air().busy() || sim.rate < 5) return; if (asked && s.tick > asked.until) asked = null; if (asked) return;
    const l = N().all().filter(n => n.level >= 0.8 && SEEN[n.id] && !(n.id === 'tired' && ['bath', 'bed', 'night'].includes(days().scene().id)) && !((n.id === 'hungry' || n.id === 'thirsty') && n.level < 1 && ['breakfast', 'dinner'].includes(days().scene().id) && me().place === sim.service('house').home)).sort((a, b) => b.level - a.level); if (!l.length) { late = 0; return; } const n = l.find(x => !((x.id === 'thirsty' || x.id === 'hungry') && sim.carried(PLAYER).some(i => (sim.itemTypes.get(i.type)?.concept ?? '').startsWith(x.id === 'thirsty' ? 'drink' : 'food')))); if (!n) {
      // Something to eat in the hand or the pocket, and too busy to eat it: a spoonful, then, or a bite.
      const food = sim.carried(PLAYER).find(i => (sim.itemTypes.get(i.type)?.concept ?? '').startsWith('food')), p = food && l.some(x => x.id === 'hungry' && x.level >= 0.97) && s.tick - (told.bite ?? -1e9) > 120 * 20 && s.tick - (told.any ?? -1e9) > 45 * 20 ? grown(6) : null; if (!p || !food || voice(p) === 'other') return; told.bite = told.any = s.tick; const t = voice(p) === 'teacher';
      air().answer(air().log()[0], p.id, { say: [L(t ? ['아껴 먹는 거예요? 한 입만 먹어 볼까요? 아~', 'Saving it? Shall we try just one bite? Open wide.', 'give'] : ['아껴 먹는 거야? 자, 한 입만. 아~ 옳지!', 'Saving it for later? Just a bite, then. Open wide. There!', 'give'])], then: () => { sim.act(PLAYER, { do: 'gesture', what: 'snack' }); if (sim.items.has(food.id)) sim.items.delete(food.id); N().ease('hungry', 0.6, 'a bite'); } }); return;
    }
    // It could not wait. That is all right too.
    if (n.id === 'toilet' && n.level >= 1) { if (++late > 45) { late = 0; accident(); return; } } else late = 0;
    const p = grown(n.level >= 1 ? 9 : 5); if (!p) { const dog = sim.service('pets').all().find(x => x.kind === 'dog' && x.place === me().place); if (dog && n.id === 'lonely' && n.level >= 1 && s.tick - (told.kong ?? -1e9) > 1800) { told.kong = s.tick; sim.service('pets').go(dog.id, PLAYER, true); } return; }
    const v = voice(p), key = `${n.id}/${n.level >= 1 ? 1 : 0}`; const tries = told[`${n.id}/n`] ?? 0; if (s.tick - (told[key] ?? -1e9) < (tries ? 200 : 100) * 20 || s.tick - (told.any ?? -1e9) < 25 * 20) return; const say = SEEN[n.id][v] ?? (v === 'gran' ? SEEN[n.id].kin : undefined); if (!say?.length) return; told[key] = told.any = s.tick; const line = L(own(p, say[tries % say.length])); told[`${n.id}/n`] = tries + 1;
    // At the top nobody asks any more: they do it.
    if ((n.level >= 1 || tries > 1) && DONE[n.id]?.[v]) { told[`${n.id}/n`] = 0; const a = help(p, n.id); air().answer(air().log()[0], p.id, { say: [line, ...(a.say ?? [])], ...(a.then ? { then: a.then } : {}) }); return; }
    air().answer(air().log()[0], p.id, { say: [line], then: () => { asked = { who: p.id, need: n.id, until: sim.tick + 14 * 20 }; } });
  }, minute() {
    if (sim.skipping) return; const w = sim.service('weather').now(), roof = me().place && sim.place(me().place!).building, warm = sim.service('wardrobe').warmth(PLAYER), n = N(), h = dateOf(sim.now).hours, dark = h > 19.3 || h < 5.8, kin = [ID.mother, ID.father, ID.grandmother, ID.teacher].some(id => { const p = sim.person(id); return p.doing.act !== 'gone' && Math.hypot(p.pose.x - me().pose.x, p.pose.z - me().pose.z) < 8; });
    if (roof) { n.ease('cold', 0.035, 'indoors'); n.ease('hot', 0.04, 'indoors'); } else { const chill = Math.max(0, (13 - w.temp) / 13 - warm) * 0.03 + w.rain * 0.02; if (chill > 0) n.add('cold', chill, 'weather'); else n.ease('cold', 0.01, 'sun'); if (w.temp > 27) n.add('hot', (w.temp - 26) * 0.003, 'sun'); if (/run|play|sit/.test(me().doing.act)) n.add('dirty', 0.006, 'outside'); }
    if (dark && !roof && !kin) n.add('scared', 0.03, 'dark'); if (kin) n.ease('scared', 0.08, 'company');
  } });
  // Being talked to is company.
  reg.on('kid.said', s => { heard = sim.tick; if (s.to === PLAYER && s.by !== PLAYER) N().ease('lonely', 0.04, 'talk'); });
  function accident(): void {
    N().ease('toilet', 1, 'accident'); N().add('dirty', 0.4, 'accident'); days().note('self.wet'); sim.service('self').feel?.('cry'); const p = grown(14); if (!p) return; const v = voice(p); air().answer(air().log()[0], p.id, { say: WET[v].map(s => L(own(p, s))), then: () => { if (v !== 'other') { sim.service('wardrobe').put(PLAYER, 'bottom', 'jeans', 0x6d8a5c); N().ease('dirty', 0.6, 'change'); } } });
  }
  return { save: () => ({ told, late, rng: rng.state }), load(d) { const x = d as { told: typeof told; late: number; rng: number[] } | undefined; if (x?.rng) rng.state = x.rng as never; told = x?.told ?? {}; late = x?.late ?? 0; asked = null; } };
}
