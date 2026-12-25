import { dist, PLAYER, type Pose } from '../../core';
import { josa, roman } from '../../lang/ko/hangul';
import { makeDress } from '../../world/streets/dress';
import { call, soft } from '../cast';
import { ID, type Answer, type Heard } from '../contract';
import { idea, L, say, text, type Town } from './kit';

/** A seed in a pot by one's own front door, planted with the grandfather from next door. It has the name the child gave it, and it is a little bigger every morning. */
export interface Plant { /** Day it was planted; -1 while the seeds are still in your hand. */ day: number; name: string; /** Days on which the child watered it. */ water: number; last: number; /** Up to which size it has been marvelled at. */ seen: number; nails: boolean }
/** 0 earth, 1 a sprout, 2 four leaves, 3 a stalk, 4 buds, 5 flowers. Forgotten, it only takes its time: the grandfather has a watering can too. */
export const size = (p: Plant | null, day: number): number => { if (!p || p.day < 0) return 0; const age = day - p.day; return age < 1 ? 0 : Math.min(5, age, p.water + 1 + Math.floor(age / 2)); };
/** By the family's own door, where nothing stands yet: jars, bicycles and flower tubs keep their places. */
export const potAt = (t: Town): Pose => { const d = t.door(t.house.home), full = makeDress(t.sim.plan).props.filter(p => dist(p, d) < 7), at = [1.25, -1.25, 1.7, -1.7, 2.2, -2.3, 2.8, -2.9, 3.4].map(side => t.before(d, 0.42, side)), room = (q: Pose) => Math.min(9, ...full.map(p => dist(p, q))); return at.find(q => room(q) > 1.05) ?? at.sort((a, b) => room(b) - room(a))[0]; };
const N = ID.neighbour, NEWS: [ko: (n: string) => string, en: (n: string) => string, page: (n: string) => string, pageEn: (n: string) => string][] = [
  [() => '', () => '', () => '', () => ''],
  [n => `${josa(n, '이')} 나왔어! 얼른 와서 봐!`, n => `${n} has come up! Come and see, quick!`, n => `화분에서 ${josa(n, '이')} 나왔다. 아주 작다. 초록색이다.`, n => `${n} came up in the pot. ${n} is tiny, and green.`],
  [n => `${josa(n, '이')} 잎이 네 개야. 세어 볼래?`, n => `${n} has four leaves. Want to count them?`, n => `${n} 잎이 네 개가 됐다. 하나, 둘, 셋, 넷.`, n => `${n} has four leaves now. One, two, three, four.`],
  [n => `${josa(n, '이')} 쑥쑥 컸네! 너보다 빨리 크겠다.`, n => `${n} has shot up! Faster than you, I’d say.`, n => `${josa(n, '이')} 쑥쑥 컸다. 나도 쑥쑥 클 거다.`, n => `${n} shot up. I’m going to shoot up too.`],
  [n => `이것 봐, 꽃봉오리야. ${josa(n, '이')} 꽃을 피우려나 봐.`, n => `Look, a bud. I do believe ${n} is going to flower.`, n => `${n}한테 꽃봉오리가 생겼다. 곧 꽃이 핀다.`, n => `${n} has buds. There will be flowers soon.`],
  [n => `폈다, 폈어! ${n} 꽃 폈다!`, n => `It’s out, it’s out! ${n} is in flower!`, n => `${n} 꽃이 폈다! 분홍색이다. 내가 물을 줬다.`, n => `${n} flowered! The flowers are pink. I did the watering.`],
];

export function plant(t: Town): void {
  const { sim } = t, at = potAt(t), M = (ko: string, en: string, gesture?: string) => L(ko, en, gesture ? { gesture } : {}), p = () => t.st.plant, now = () => size(p(), t.days.day()), here = (r = 7) => sim.person(N).doing.act !== 'gone' && t.gap(N) < r && t.with(sim.person(N)), latin = (n: string) => { const r = roman(n); return r[0].toUpperCase() + r.slice(1); };
  const page = (key: string, ko: string, en: string, weight = 0.72) => sim.service('diary').add({ key: `plant.${key}`, weight, text: ko, en, pic: { sky: 'sun', who: ['me', 'neighbour'], what: ['flower'], mood: 'proud' } });
  let offered = -1, told = -1, stays = false;

  // ---------- planting it ----------
  const WANT = () => [idea('네, 심을래요!', 'Yes, let’s plant them!', 'yes', 1), idea('꽃씨가 뭐예요?', 'What are flower seeds?', 'ask_what', 0.98), idea('다음에요', 'Another time', 'refuse', 0.9)];
  /** Asked once a day at most, and before he thinks of any errand. */
  const offer = (): Answer | null => { if (p() || offered === t.days.day() || t.hour() < 9.2 && t.weekday() < 5) return null; offered = t.days.day(); return { say: [M(`${t.called}, 이거 봐라. 할아버지랑 꽃씨 심을래?`, `${t.en}, look at this. Shall we plant some flower seeds?`, 'wave')], ...t.await(N, WANT(), answer, undefined, 30) }; };
  const spot = () => t.before(at, 0.75, 0); t.seeds = offer; t.news = () => !!p()?.name && now() > p()!.seen && told !== t.days.day();
  const answer = (h: Heard): Answer | null => {
    if (h.said.gist.kind === 'ask_what' || /뭐|what/i.test(h.said.text)) return { say: [M('이 까만 거 보이지? 요 안에 꽃이 자고 있어.', 'See this little black thing? There’s a flower asleep in there.', 'give'), M('흙에 심으면 쏙 나온단다. 심어 볼까?', 'Put it in the earth and up it comes. Shall we plant it?')], ...t.await(N, WANT().filter(i => i.kind !== 'ask_what'), answer, undefined, 30) };
    if (/싫|다음|나중|안\s?(할|심)|later|\bno\b/i.test(h.said.text) || h.said.gist.kind === 'refuse' || h.said.gist.kind === 'no') return say(M('그래, 그럼 다음에 심자. 씨는 안 도망가.', 'All right, another time. Seeds don’t run away.', 'laugh'));
    return h.said.gist.kind === 'yes' || /심|네|응|좋|yes|plant|ok/i.test(h.said.text) ? { say: [M('자, 여기 꽃씨. 너희 집 앞 화분에 심자.', 'Here are the seeds. Let’s put them in the pot by your door.', 'give'), M('그래야 매일 아침에 보지!', 'That way you’ll see it every morning!')], then: () => { t.st.plant = { day: -1, name: '', water: 0, last: -1, seen: 0, nails: false }; t.hand(N, 'town.seeds'); if (t.gap(at) > 2) t.take(N, spot(), 'pot'); } } : null;
  };
  const sow = (): void => { const i = t.has('town.seeds'); if (i) sim.items.delete(i.id); t.st.plant = { day: t.days.day(), name: '', water: 0, last: t.days.day(), seen: 0, nails: false }; sim.act(PLAYER, { do: 'gesture', what: 'pickup' }); t.days.note('plant.sown'); t.days.grow('sowing', 0.04);
    if (here(12)) t.ask(N, [M('옳지, 쏙쏙! 흙 이불도 덮어 주고.', 'That’s it, pop, pop! And a blanket of earth on top.', 'clap'), M('이름을 지어 줘야지. 뭐라고 부를까?', 'It needs a name. What shall we call it?')], [idea('별이!', 'Byeol, like a star!', 'tell', 1), idea('새싹이!', 'Saessak, the little sprout!', 'tell', 0.99), idea('꼬물이!', 'Kkomul, the wriggler!', 'tell', 0.98), idea('분홍이!', 'Bunhong, the pink one!', 'tell', 0.97)], h => christen(named(h.said.text)), () => { if (p() && !p()!.name) t.speak(N, ...christen('별이').say!); }, 40); else christen('별이'); };
  /** Whatever word is said is the name. */
  const named = (x: string): string => { const w = x.replace(/[!?.~,…"“”]/g, ' ').trim().split(/\s+/).filter(q => !/^(이름은|이름|음|어|나는|난|그냥|불러|할래|하자|부르자|call|it|him|her|name|is|the)$/i.test(q)).pop() ?? ''; const k = w.replace(/(이라고|라고|으로|로|이에요|예요|이야|야|요)$/, ''); return (/^[가-힣]{1,5}$/.test(k) ? soft(k) : /^[a-z]{2,10}$/i.test(k) ? k[0].toUpperCase() + k.slice(1).toLowerCase() : '') || '별이'; };
  const christen = (n: string): Answer => { const x = p(); if (x) x.name = n; page('sown', `옆집 할아버지랑 꽃씨를 심었다. 이름은 ${n}.`, `I planted a seed with the grandfather next door. Its name is ${latin(n)}.`, 0.8); return say(M(`${n}? 아이고, 예쁜 이름이네.`, `${latin(n)}? What a lovely name.`, 'laugh'), M(`${/[가-힣]$/.test(n) ? call(n) : n}, 잘 자라라! 내일 아침에 또 보자.`, `Grow well, ${latin(n)}! We’ll look again in the morning.`, 'wave')); };

  // A name is a name, even when it sounds like somebody else's.
  t.air.listen({ id: 'town.pot.name', ears: [N], rank: 230, hear: h => { const x = p(); if (h.said.by !== PLAYER || !x || x.day < 0 || x.name || !t.asked(N) || h.gap > 9 || h.clear < 0.4) return null; t.forget(N); return christen(named(h.said.text)); } });

  // ---------- looking after it ----------
  const water = (): void => { const x = p()!, n = x.name || '별이', first = x.last !== t.days.day(); sim.act(PLAYER, { do: 'gesture', what: 'give' }); pouring.at = sim.tick; if (first) { x.last = t.days.day(); x.water++; t.days.note('plant.watered'); t.days.grow('watering', 0.03); } if (t.air.busy()) return; if (here()) t.speak(N, first ? M(`꿀꺽꿀꺽! ${josa(n, '이')} 잘 마시네.`, `Glug, glug! ${latin(n)} is thirsty.`, 'laugh') : M('배부르대. 내일 또 주자.', 'It says it’s full. More tomorrow.', 'laugh')); };
  const marvel = (): void => { const x = p(); if (!x || !x.name || now() <= x.seen) return; const k = (x.seen = now()), n = x.name; page(`size${k}`, NEWS[k][2](n), NEWS[k][3](latin(n)), 0.62 + k * 0.03); t.days.note(`plant.size${k}`); sim.service('needs').ease('lonely', 0.3, 'plant');
    if (k === 5 && here()) t.ask(N, [M('이게 봉숭아꽃이야. 손톱에 물들여 줄까?', 'It’s a balsam. Shall I dye your nails pink with it?')], [idea('네, 해 주세요!', 'Yes, please!', 'yes', 1), idea('안 아파요?', 'Does it hurt?', 'ask', 0.98), idea('싫어요, 꽃 아파요', 'No, it’ll hurt the flower', 'refuse', 0.97)], h => { if (/아파요?\?|hurt\?/i.test(h.said.text) || h.said.gist.kind === 'ask') return { say: [M('하나도 안 아파. 간질간질하기만 해.', 'Not a bit. It only tickles.', 'laugh')], then: dye }; if (h.said.gist.kind === 'refuse' || h.said.gist.kind === 'no' || /싫|안\s?할/.test(h.said.text)) return say(M('꽃이 아플까 봐? 마음이 참 곱다. 그럼 보기만 하자.', 'In case it hurts the flower? What a kind heart. We’ll just look, then.', 'pat')); return { say: [M('콩콩 찧어서, 손톱에 올리고, 꽁꽁 묶고…', 'Pound it, lay it on your nails, tie it up tight…')], then: dye }; }); };
  const dye = (): void => { const x = p(); if (!x || x.nails) return; x.nails = true; t.days.note('nails.pink'); page('nails', `${n5()} 꽃으로 손톱에 물을 들였다. 손톱이 분홍색이다.`, 'We dyed my nails with the flowers. They’re pink.', 0.9); t.speak(N, M('다 됐다! 첫눈 올 때까지 안 지워지면 좋은 일이 생긴대.', 'All done! If it lasts until the first snow, something good will happen, they say.', 'clap')); }, n5 = () => p()?.name || '별이';

  const pouring = { at: -1e9 }; t.potted = { at, size: now, wet: () => sim.tick - pouring.at < 34 };
  sim.service('hands').provide('town.pot', () => { if (!t.outdoors || t.gap(at) > 1.6) return []; const x = p(), n = x?.name, thing = { id: 'town:pot', name: n ? text(n, latin(n)) : text('화분', 'the flowerpot'), at: { ...at, y: at.y + 0.35 }, rank: 2.5 }; if (!x) return [{ ...thing, verbs: ['look' as const] }]; if (x.day < 0) return t.has('town.seeds') ? [{ ...thing, rank: 4, verbs: ['use' as const], as: { use: text('꽃씨 심기', 'Plant the seeds') } }] : [{ ...thing, verbs: ['look' as const] }]; const wet = x.last === t.days.day() && x.day !== t.days.day(); return [{ ...thing, rank: wet ? 1 : 2.7, verbs: wet ? ['look' as const, 'pour' as const] : ['pour' as const, 'look' as const], as: { pour: text(n ? `${n}한테 물 주기` : '화분에 물 주기', `Water ${n ? latin(n) : 'it'}`), look: text(`${n || '화분'} 들여다보기`, `Have a look at ${n ? latin(n) : 'it'}`) } }]; });
  const H = sim.service('hands'); H.handle('use', 40, q => q.id === 'town:pot' && p()?.day === -1 ? (sow(), true) : false); H.handle('pour', 40, q => { if (q.id !== 'town:pot' || !p() || p()!.day < 0) return false; water(); marvel(); return true; });
  H.handle('look', 40, q => { if (q.id !== 'town:pot') return false; sim.act(PLAYER, { do: 'gesture', what: 'pickup' }); const o = !p() && here() ? offer() : null; if (o) t.air.answer(t.air.log()[0], N, o); else marvel(); return true; });

  t.reg.system({ id: 'kid.town.plant', order: 446, step(s) {
    // While there is planting to do he stays by the pot.
    if (s.tick % 20 === 9) { const x = p(), want = !!x && !x.name && !t.st.led && t.gap(at) < 14 && t.hour() < 19 && t.gap(N) < 12; if (want !== stays) { stays = want; t.days.hold('neighbour', 'town.pot', want ? { at: { ...t.before(at, 0.55, 0.95), yaw: at.yaw + 2.4 }, act: 'stand' } : null, 70); } }
    if (s.tick % 20 !== 9 || sim.skipping || !t.outdoors || t.air.busy() || t.waiting || t.asked(N) || t.me.doing.act === 'sleep') return; const x = p(), day = t.days.day(); if (!x && t.st.led) return;
    if (!x) { if (offered !== day && t.hour() > 12 && t.hour() < 18.2 && here(4.5) && t.st.errand.state !== 'go' && t.days.known('neighbour.greeted')?.day === day) { const o = offer(); if (o) t.air.answer(t.air.log()[0], N, o); } return; }
    if (x.day < 0) { if (!t.has('town.seeds')) { t.st.plant = null; offered = day; } return; }
    // He has seen it first, and cannot keep it to himself.
    if (x.name && now() > x.seen && here(9) && told !== day) { told = day; const n = x.name, k = now(); t.ask(N, [L(`${t.called}! ${NEWS[k][0](n)}`, `${t.en}! ${NEWS[k][1](latin(n))}`, { loud: 'shout', gesture: 'wave' })], [idea('진짜요? 볼래요!', 'Really? Let me see!', 'want', 1), idea(`${call(n)}, 안녕!`, `Hello, ${latin(n)}!`, 'greet', 0.99), idea('물 줄래요!', 'I want to water it!', 'want', 0.98)], () => ({ say: [M('살살 만져야 돼. 아직 아기야.', 'Touch it gently. It’s still a baby.', 'point')], then: () => { if (t.gap(at) < 1.6) return; if (t.st.led) t.st.led.wait = sim.tick + 14 * 20; sim.service('move').go(PLAYER, spot()); } })); }
    if (x.name && now() > x.seen && t.gap(at) < 1.3 && t.idle) marvel();
  } });
  // Things one says to a plant.
  t.air.suggest('town.pot', () => { const x = p(); return x?.name && x.day >= 0 && t.outdoors && t.gap(at) < 2.5 ? [idea(`${call(x.name)}, 안녕!`, `Hello, ${latin(x.name)}!`, 'greet', 0.86), idea(`${call(x.name)}, 쑥쑥 커라!`, `Grow big, ${latin(x.name)}!`, 'command', 0.84)] : []; });
  t.air.listen({ id: 'town.pot', ears: [N], rank: 71, hear: h => { const x = p(); return h.said.by === PLAYER && x?.name && t.gap(at) < 3 && h.said.text.includes(x.name) && !t.asked(N) ? say(M(...t.rng.pick([[`허허, ${josa(x.name, '이')} 듣고 있네.`, `Ho ho, ${latin(x.name)} is listening.`], ['식물도 다 알아들어. 예쁘게 말하면 잘 커.', 'Plants understand every word. Speak kindly and they grow.']] as [string, string][]), 'laugh')) : null; } });
  sim.service('diary').hope('plant', () => { const x = p(); if (!x?.name || x.day < 0) return null; const k = now(), n = x.name; return k >= 5 ? null : x.day === t.days.day() ? { text: `내일 ${josa(n, '이')} 나올까?`, en: `Will ${latin(n)} come up tomorrow?` } : k === 4 ? { text: '내일은 꽃이 필까?', en: 'Will there be flowers tomorrow?' } : { text: `내일도 ${n}한테 물 줘야지.`, en: `I’ll water ${latin(n)} again tomorrow.` }; });
}
