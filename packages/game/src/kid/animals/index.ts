import { dist, PLAYER, type ItemType, type Json, type PersonId } from '../../core';
import { ID, kidModule, REACH, type Answer, type Heard, type Pet, type PetId, type PetsService, type Said, type Thing } from '../contract';
import { DOG, makeDog } from './dog';
import { makeFeet } from './feet';
import { BALL, CARROT, CRAB, SOCK, type Act, type Beast } from './types';
import { makeWild } from './wild';
import { DOGGISH, told } from './words';

export { DOG } from './dog';
export type { Act, Beast, Prop, Trick, AnimalsService } from './types';
const toy = (id: string, concept: ItemType['concept'], text: string, en: string, size: [number, number, number], tags: string[] = []): ItemType => ({ id, concept, name: { text, en }, price: 500, unit: 'piece', size, tags });

/** 콩이 the family's dog, the cats of the street, pigeons, the kindergarten's rabbit, and crabs. Serves both `pets` and `animals`. */
export default kidModule({ id: 'kid.animals', setup(reg) {
  const { sim } = reg, feet = makeFeet(sim), R = sim.rng.fork('kid/animals'), cry = (b: Beast, what: string) => { sim.bus.emit('kid.cry', { pet: b.id, cry: what, at: sim.now }); };
  const wild = makeWild(sim, feet, R, cry, () => dog.dog), dog = makeDog(sim, feet, R, cry, () => wild.all()), all = (): Beast[] => (dog.dog ? [dog.dog, ...wild.all()] : []), get = (id: string) => all().find(b => b.id === id);
  reg.items([toy(BALL, 'item.ball', '공', 'the ball', [0.09, 0.09, 0.09], ['toy']), toy(SOCK, 'item.socks', '양말', 'the sock', [0.09, 0.03, 0.14], ['clothes']), toy(CARROT, 'food.carrot', '당근', 'a carrot', [0.03, 0.03, 0.14]), toy(CRAB, 'animal.crab', '게', 'the crab', [0.1, 0.05, 0.08])]);
  reg.concepts([{ id: 'animal.crab', en: 'crab' }, { id: 'food.carrot', en: 'carrot' }]);

  const pets: PetsService = {
    // Those that can be stroked. Pigeons and crabs are in `animals`.
    all: () => all().filter(b => b.kind !== 'pigeon' && b.kind !== 'crab') as unknown as Pet[], get: id => get(id) as unknown as Pet | undefined,
    go(id, to, run = false) { const b = get(id); if (!b) return; if (id === DOG) { if (to === PLAYER) dog.go('follow'); else if (typeof to === 'string') dog.go('come', 20, { who: to }); else dog.go('fetch', 0); } if (typeof to !== 'string') b.goal = { k: 'told', until: sim.tick + 400, to: { ...to, yaw: 0 }, n: run ? 1 : 0 }; },
    does(id, act, seconds = 3) { const b = get(id); if (!b) return; b.goal = { k: 'pose', until: sim.tick + seconds * 20, act }; feet.act(b, act); sim.bus.emit('kid.pet', { pet: id, act }); },
  };
  reg.service('pets', pets);
  reg.service('animals', { all, get, near: (k, at, r) => all().filter(b => b.kind === k && dist(b.pose, at) < r).sort((a, b) => dist(a.pose, at) - dist(b.pose, at))[0], learnt: dog.learnt, props: () => [...dog.props, ...wild.props], sicken: (by, why) => dog.sicken(by, why), bowl: dog.bowl, out: dog.out });

  // ---------- hearing: once for every sentence, however it reached us ----------
  let done = -1; const clear = (s: Said, b: Beast) => { const gap = Math.hypot(dist(s.pose, b.pose), (s.pose.y - b.pose.y) * 2), r = REACH[s.loud], w = s.place === b.place ? 1 : 0.5; return gap <= r.clear * w ? 1 : Math.max(0, 1 - (gap - r.clear * w) / ((r.faint - r.clear) * w)); };
  const take = (s: Said, meant: boolean): boolean => { if (s.id <= done) return false; done = s.id; wild.heard(s, b => clear(s, b)); const y = told(s.text, s.loud, dog.dog.name.text), other = s.to && s.to !== DOG; if (other && !y.named) return false; if (y.about && s.to !== DOG) return dog.heard(s, clear(s, dog.dog), false); const close = dog.near() < 3.2 && s.by === PLAYER && !!y.order && (DOGGISH.has(y.order) || !!dog.dog.mouth || ['wait', 'drool', 'tobowl', 'door'].includes(dog.dog.goal.k)); return dog.heard(s, clear(s, dog.dog), meant || close || s.to === DOG); };
  reg.on('kid.said', s => { if (dog.dog) take(s, false); });
  const bark = (): Answer => { const d = dog.dog, k = d.goal; return k.k === 'wait' || k.k === 'drool' || k.act === 'dead' || k.k === 'nap' || R.chance(0.45) ? {} : { say: [k.act === 'tilt' ? { text: '끙?', en: '(hm?)' } : k.k === 'sick' ? { text: '끼잉…', en: '(a small whine)' } : k.k === 'tease' ? { text: '으르릉, 멍!', en: 'Grrr, woof!' } : d.joy > 0.7 ? { text: '멍멍!', en: 'Woof woof!' } : { text: '멍!', en: 'Woof!' }] }; };

  reg.system({ id: 'kid.pets', order: 530,
    init() {
      dog.init(); wild.init(); const air = sim.service('hearing'), hands = sim.service('hands'), days = sim.service('days');
      // Words for a dog go to the dog, even across a room of people. Anything said to him by name does too.
      air.listen({ id: 'kong.orders', ears: [DOG], rank: 78, hear(h: Heard) { if (h.said.by !== PLAYER) return null; const y = told(h.said.text, h.said.loud, dog.dog.name.text); if (y.about && h.said.to !== DOG) return null; const his = y.named || h.said.to === DOG || (dog.near() < 3.2 && !!y.order && (DOGGISH.has(y.order) || !!dog.dog.mouth || ['wait', 'drool', 'tobowl', 'door'].includes(dog.dog.goal.k))); if (!his) return null; take(h.said, true); return bark(); } });
      air.listen({ id: 'kong', ears: [DOG], rank: 30, hear(h: Heard) { if (h.said.by !== PLAYER || !h.meant || told(h.said.text, h.said.loud, dog.dog.name.text).about) return null; return take(h.said, true) ? bark() : null; } });
      // Said to nobody else and nothing he knows: he puts his head on one side, so that no child speaks to the air for nothing.
      air.listen({ id: 'kong.puzzled', ears: [DOG], rank: 21, hear(h: Heard) { const d = dog.dog; if (h.said.by !== PLAYER || !h.meant || h.gap > 3.2 || !['follow', 'pose', 'nap'].includes(d.goal.k)) return null; dog.go('pose', 2.4, { act: 'tilt' }); return { say: [{ text: '끙?', en: '(hm?)' }] }; } });
      air.listen({ id: 'animals', ears: wild.all().filter(b => b.kind === 'cat' || b.kind === 'rabbit').map(b => b.id), rank: 30, hear: h => { if (h.said.by !== PLAYER || !h.meant) return null; take(h.said, false); return {}; } });
      /* While somebody is waiting for an answer, words for the dog stand behind it. */ const asked_ = () => sim.service('kidhome').stage.waiting || !!sim.service('tale').asking() || !!sim.service('acorns').class.s.ask; air.suggest('kong', () => dog.ideas().map(i => (asked_() ? { ...i, weight: i.weight * 0.7 } : i))); air.suggest('animals', wild.ideas);
      // What the family knows about him, when the child tells them.
      const L = (text: string, en: string, gesture?: string): Answer => ({ say: [{ text, en, to: PLAYER, ...(gesture ? { gesture } : {}) }] });
      air.listen({ id: 'about.kong', ears: [ID.mother, ID.father, ID.grandmother], rank: 66, hear(h: Heard) {
        const t = h.said.text, d = dog.dog; if (h.said.by !== PLAYER || h.said.to?.startsWith('pet:') || h.clear < 0.6 || !/콩이|강아지|kong|\bdog\b/i.test(t) || /^콩이(야|,)/.test(t)) return null; const gran = h.ear === ID.grandmother;
        if (/아파|아프|이상|토했|안\s?먹|sick|\bill\b/i.test(t)) { if (d.ill > 0.25) { days.note('kong.told'); days.grow('telling about Kong', 0.05); d.ill = Math.max(0.21, d.ill - 0.15); return L(gran ? '콩이가 아파? 아이고, 어디 보자. 따뜻하게 해 주면 나을 거야.' : '콩이가 아파? 어디 보자. 정말이네. 오늘은 푹 쉬게 해 주자. 말해 줘서 고마워.', gran ? 'Kong’s poorly? Oh dear, let me see. Keep him warm and he’ll mend.' : 'Kong’s poorly? Let me see. So he is. Let’s let him rest today. Thank you for telling me.', 'pat'); } return L('콩이가 아파? 음, 꼬리 흔드는 거 보니까 괜찮은 것 같은데?', 'Kong’s poorly? Hm, with his tail going like that I think he’s fine.'); }
        if (/양말|가져갔|물고|뺏|훔/.test(t)) return L('콩이가 양말 가져갔어? “놔!” 해 봐. 쫓아가면 더 신나서 도망가.', 'Kong took the sock? Say “놔!” to him. If you chase him he only thinks it’s a game.'); if (/산책|walk/i.test(t)) return L('콩이랑 산책 가고 싶어? 콩이한테 “산책 갈까?” 해 봐. 난리 날걸!', 'You want to take Kong for a walk? Say “산책 갈까?” to him. He’ll go wild!'); if (/밥|배고|먹/.test(t)) return L('콩이 밥 주고 싶어? 밥그릇에 부어 줘. “기다려” 하는 거 잊지 말고.', 'You want to feed Kong? Pour it in his bowl. And don’t forget to say “wait”.');
        if (/말\s?안\s?들|안\s?들어|안\s?해|not listen/i.test(t)) return L('잘했을 때 바로 “옳지!” 해 줘. 그러면 금방 배워.', 'Say “good boy!” the moment he gets it right. He’ll learn quickly.'); if (/귀여|예뻐|좋아/.test(t)) return L('그치? 콩이도 너 정말 좋아해.', 'Isn’t he? He’s very fond of you too.'); if (/어디/.test(t)) return L(d.place === sim.player.place ? '콩이? 저기 있잖아. “콩이야!” 하고 불러 봐.' : '콩이? 밖에 있나 보다. 크게 불러 봐.', d.place === sim.player.place ? 'Kong? He’s right there. Call him, “콩이야!”' : 'Kong? He must be outside. Call him nice and loud.'); return null; } });
      // The lost cat of the posters.
      air.listen({ id: 'about.bori', ears: 'anyone', rank: 58, hear: h => (h.said.by === PLAYER && /보리/.test(h.said.text) && !/보리(차|야)/.test(h.said.text) && h.ear.startsWith('p:') && h.gap < 4 && (sim.now - sim.person(h.ear as PersonId).born) / (84 * 86400) > 15 ? (days.known('bori.found') ? (days.note('bori.told'), days.grow('telling about Bori', 0.06), L('보리를 찾았어? 전단지에 있던 그 고양이? 아이고, 장하다! 주인한테 꼭 말해 줄게.', 'You found Bori? The cat on the poster? Well, aren’t you something! I’ll be sure to tell the owner.', 'clap')) : L('보리? 아, 전단지에 있는 고양이. 아직 못 찾았대.', 'Bori? Ah, the cat on the poster. They still haven’t found him, I hear.')) : null) });
      // A stranger stops for a dog. Everybody does.
      air.listen({ id: 'passer', ears: 'anyone', rank: 74, hear: h => { if (h.said.by !== PLAYER || !asked || asked.who !== h.ear || sim.tick > asked.until || h.gap > 6) return null; const y = /콩/.test(h.said.text); asked = null; days.grow('answering a stranger', 0.02); return L(y ? '콩이? 이름도 예쁘네. 콩이야, 안녕!' : '그래? 아이고, 귀여워라. 잘 가, 강아지야!', y ? 'Kong? What a pretty name, too. Hello, Kong!' : 'Is that so? What a darling. Bye-bye, doggy!', 'wave'); } }); air.suggest('passer', () => (asked && sim.tick < asked.until ? [{ text: '콩이예요!', en: 'He’s called Kong!', kind: 'tell', weight: 0.98 }, { text: '안 물어요. 착해요.', en: 'He doesn’t bite. He’s good.', kind: 'tell', weight: 0.9 }] : []));

      hands.provide('animals', me => {
        const o: Thing[] = [], held = hands.holding(), item = held ? sim.items.get(held) : null, food = item && /^(food|drink)\./.test(sim.itemTypes.get(item.type)!.concept); for (const p of [...dog.props, ...wild.props]) { if (dist(p.at, me.pose) > 1.35 || (p.kind !== 'bowl' && p.kind !== 'carrots')) continue; o.push(p.kind === 'bowl' ? { id: p.id, name: { text: '콩이 밥그릇', en: 'Kong’s bowl' }, at: p.at, verbs: p.full > 0.5 ? ['look'] : ['pour'], rank: p.full > 0.5 ? 0 : 2 } : { id: p.id, name: { text: '당근', en: 'a carrot' }, at: { ...p.at, y: p.at.y + 0.2 }, verbs: ['take'], rank: 1.9 }); }
        for (const b of all()) { if (Math.abs(b.pose.x - me.pose.x) > 1.5 || dist(b.pose, me.pose) > (b.kind === 'dog' ? 1.45 : 1.25) || Math.abs(b.pose.y - me.pose.y) > 1 || b.act === 'fly' || b.goal.k === 'held') continue; if (b.kind === 'crab') { if (b.act !== 'hide') o.push({ id: b.id, name: b.name, at: b.pose, verbs: ['take'], rank: 2.1 }); continue; } if (b.kind === 'pigeon') { if (food) o.push({ id: b.id, name: b.name, at: b.pose, verbs: ['give'], rank: 1.7 }); continue; } o.push({ id: b.id, name: b.name, at: { ...b.pose, y: b.pose.y + 0.3 }, verbs: food ? ['give', 'pet'] : ['pet'], rank: food ? 2.4 : b.kind === 'dog' ? 1.8 : 2 }); }
        return o;
      });
      hands.handle('pet', 40, t => { const b = get(t.id); if (!b) return false; sim.act(PLAYER, { do: 'gesture', what: 'pat' }); sim.service('needs').ease('lonely', 0.25, 'pet'); if (b.kind === 'dog') { dog.pet(); return true; } return wild.pet(b); });
      hands.handle('give', 40, t => { const b = get(t.id), id = hands.holding(), i = id && sim.items.get(id); if (!b || !i) return false; const c = sim.itemTypes.get(i.type)!.concept; sim.act(PLAYER, { do: 'gesture', what: 'give' }); if (b.kind === 'dog') { if (!/^(food|drink)\./.test(c)) return false; sim.use(i.id, PLAYER); dog.feed(c); return true; } if (!wild.feed(b, c)) return false; sim.use(i.id, PLAYER); return true; });
      hands.handle('pour', 40, t => { if (t.id !== 'kong:bowl') return false; sim.act(PLAYER, { do: 'gesture', what: 'pickup' }); sim.bus.emit('kid.cry', { pet: DOG, cry: 'kibble', at: sim.now }); return dog.pour(); });
      hands.handle('take', 40, t => { if (t.id === 'nursery:carrots') { hands.drop(); sim.make(wild.greens(), 1, PLAYER, { in: 'person', id: PLAYER, hold: true }); sim.act(PLAYER, { do: 'gesture', what: 'pickup' }); return true; } const b = get(t.id); if (b?.kind !== 'crab' || !wild.catch(b)) return false; hands.drop(); sim.make(CRAB, 1, PLAYER, { in: 'person', id: PLAYER, hold: true }); sim.act(PLAYER, { do: 'gesture', what: 'pickup' }); return true; });
    },
    step() { const g = dog.dog.goal; if (g.k === 'told' && g.to) { if (sim.tick > g.until || feet.to(dog.dog, g.to, g.n ? 3.8 : 1.6, 0.3) || feet.stuck(dog.dog) > 40) dog.go('follow'); } else if (!sim.skipping) dog.step(); if (!sim.skipping) { wild.step(); if (sim.tick % 40 === 0) passer(); } },
    minute() { dog.minute(); }, day() { dog.day(); wild.free(); for (const p of wild.props) p.full = 1; },
    save: () => ({ dog: dog.save(), wild: wild.save(), rng: R.state, done, asked, left }) as unknown as Json, load(d) { const x = d as unknown as { dog: Json; wild: Json; rng: number[]; done: number; asked: typeof asked; left: number | null }; dog.load(x.dog); wild.load(x.wild); R.state = x.rng; done = x.done; asked = x.asked; left = x.left; },
  });
  let asked: { who: PersonId; until: number } | null = null, stopped = -9999;
  function passer(): void { const d = dog.dog, me = sim.player; if (d.place || me.place || sim.tick - stopped < 3000 || dog.near() > 3 || sim.service('hearing').busy()) return; const w = [...sim.people.values()].find(p => p.id !== PLAYER && !sim.cast.has(p.id) && p.place === null && dist(p.pose, me.pose) < 3.6 && (sim.now - p.born) / (84 * 86400) > 18 && p.doing.act !== 'gone' && !p.doing.vehicle); if (!w) return; stopped = sim.tick; asked = { who: w.id, until: sim.tick + 260 }; const old = (sim.now - w.born) / (84 * 86400) > 60; sim.service('hearing').say(w.id, { text: old ? '아이고, 강아지 예쁘다. 이름이 뭐야?' : '어머, 귀여워! 강아지 이름이 뭐야?', en: old ? 'My, what a pretty dog. What’s his name?' : 'Oh, how cute! What’s your dog called?', to: PLAYER, gesture: 'wave' }); d.gaze = w.id; dog.go('pose', 5, { act: 'wag' }); }

  // ---------- the rest of the world ----------
  let left: number | null = null; reg.on('place.left', e => { if (e.who === PLAYER && e.place === sim.service('house').home) left = sim.now; }); reg.on('place.entered', e => { if (e.who !== PLAYER || e.place !== sim.service('house').home) return; const long = left !== null && sim.now - left > 2400 && dog.dog.place === e.place; left = null; if (long) dog.greet(); });
  reg.on('kid.scene', e => dog.scene(e.scene)); reg.on('kid.did', e => { if (e.verb !== 'throw') return; const i = sim.items.get(e.thing as `i:${string}`); if (!i || i.at.in !== 'world') return; const d = dog.dog; if (/^(food)\./.test(sim.itemTypes.get(i.type)?.concept ?? '')) { return; } if (dog.near() < 7 && d.act !== 'sleep' && d.ill < 0.3 && d.goal.k !== 'wait') dog.go('fetch', 14, { item: i.id }); });
  void (0 as unknown as Act | PetId);
} });
