import { describe, expect, it } from 'vitest';
import { defineModule, HOUR, meaning, PLAYER, RATE, Sim, type CityId, type Module, type PersonId } from '../../src/core';
import talk from '../../src/lang/talk';

/** The talk module on the core's stubs, with two people standing beside the player. */
function scene(city: CityId, more: Module[] = [], paced = false) {
  const sim = new Sim(city, 't', [talk, ...more]), [a, b] = [...sim.people.keys()].filter(p => p !== PLAYER).sort();
  for (const [i, id] of [a, b].entries()) { const p = sim.person(id); p.pose = { ...sim.player.pose, x: sim.player.pose.x + 1.2 + i * 0.4 }; p.place = null; p.temper = { ...p.temper, calm: 0, warm: 0, formal: 0 }; }
  if (paced) sim.settings.turns = 'paced'; return { sim, a, b, t: sim.service('talk'), d: sim.service('dialogue'), said: (who?: PersonId) => sim.service('talk').current(PLAYER)?.lines.filter(l => !who || l.by === who) ?? [] };
}
const steps = (sim: Sim, seconds: number) => { for (let i = 0; i < seconds * 20; i++) sim.step(); };
const HELLO = { yunpo: '안녕하세요', clervanne: 'Bonjour' };

for (const city of ['yunpo', 'clervanne'] as CityId[]) describe(city, () => {
  it('opens by walking up, answers at once without a view, and slows the clock', () => {
    const { sim, a, said } = scene(city); expect(sim.act(PLAYER, { do: 'say', text: '', to: [a] })).toEqual({ ok: true }); expect(sim.rate).toBe(RATE.talk);
    sim.act(PLAYER, { do: 'say', text: HELLO[city], to: [a] }); expect(said(a).at(-1)!.meaning.acts[0].act).toBe('greet');
  });
  it('takes turns when paced: a pause, then one line after another', () => {
    const chatty = defineModule({ id: 'x', setup(r) { r.reaction('thank', 90, () => ({ say: [meaning({ act: 'yes' }), meaning({ act: 'farewell' })], do: [{ do: 'gesture', what: 'point' }] })); } });
    const { sim, a, t, said } = scene(city, [chatty], true); t.open([PLAYER, a]); t.say(PLAYER, HELLO[city]); steps(sim, 6); const n = said(a).length; t.say(PLAYER, city === 'yunpo' ? '감사합니다' : 'Merci');
    expect(said(a).length).toBe(n); steps(sim, 1.6); expect(said(a).length).toBe(n + 1); steps(sim, 3); expect(said(a).length).toBe(n + 2);
  });
  it('asks again, asks about the word, then gives up kindly', () => {
    const { sim, a, t, said } = scene(city); t.open([PLAYER, a]); t.say(PLAYER, HELLO[city]); const before = said(a).length; for (let i = 0; i < 6 && t.current(PLAYER); i++) { t.say(PLAYER, 'blorp zint'); if (i === 0) expect(said(a).slice(before)[0].meaning.acts[0].act).toBe('repair'); }
    expect(t.current(PLAYER)).toBeNull(); expect(sim.service('mind').opinion(a, PLAYER).like).toBeLessThan(0);
  });
  it('repeats on request, then says it more slowly', () => {
    const { a, t, d, said } = scene(city); t.open([PLAYER, a]); t.say(PLAYER, HELLO[city]); const line = said(a).at(-1)!.text;
    t.say(PLAYER, '?', { meaning: meaning({ act: 'repair', want: 'repeat' }) }); expect(said(a).at(-1)!.text).toBe(line); expect(said(a).length).toBeGreaterThan(1);
    const w = said(a).at(-1)!.tokens.find(k => k.lemma)!.lemma!; t.say(PLAYER, '?', { meaning: meaning({ act: 'repair', want: 'meaning', of: w }) }); expect(d.explained(w)).toBe(true);
  });
  it('checks a doubtful guess, and acts on yes', () => {
    let got = 0; const fuzzy = defineModule({ id: 'x', setup(r) { r.reaction('thank', 90, () => { got++; return { say: [meaning({ act: 'yes' })], do: [] }; }); } }), { a, t, said } = scene(city, [fuzzy]); t.open([PLAYER, a]); t.say(PLAYER, HELLO[city]);
    t.say(PLAYER, 'tnk', { meaning: { ...meaning({ act: 'thank' }), clarity: 0.25 } }); expect(got).toBe(0); expect(said(a).at(-1)!.meaning.acts[0]).toMatchObject({ act: 'repair', want: 'correct' });
    t.say(PLAYER, 'y', { meaning: meaning({ act: 'yes' }) }); expect(got).toBe(1);
  });
  it('turns a finger and "this" into an order for the thing', () => {
    const { t, a, d, said } = scene(city); t.open([PLAYER, a]); d.point('food.bread'); t.say(PLAYER, 'x', { meaning: meaning({ act: 'order', lines: [{ what: { ref: 'unknown', text: 'this' }, qty: { n: 2 }, mods: [] }] }) });
    expect(said(PLAYER).at(-1)!.meaning.acts[0]).toMatchObject({ act: 'order', lines: [{ what: { concept: 'food.bread' }, qty: { n: 2 } }] }); expect(d.pointed()).toBeNull();
  });
  it('knows what "four, please" is about', () => {
    const { t, a, said } = scene(city), say = (m: Parameters<typeof meaning>[0]) => t.say(PLAYER, 'x', { meaning: meaning(m) }); t.open([PLAYER, a]); say({ act: 'ask_price', what: { ref: 'kind', concept: 'food.croissant' } }); say({ act: 'order', lines: [{ what: { ref: 'kind', concept: 'item.thing' }, qty: { n: 4 }, mods: [] }] });
    expect(said(PLAYER).at(-1)!.meaning.acts[0]).toMatchObject({ act: 'order', lines: [{ what: { concept: 'food.croissant' }, qty: { n: 4 } }] });
  });
  it('takes the name you give as yours', () => { const { sim, a, t } = scene(city); t.open([PLAYER, a]); t.say(PLAYER, 'x', { meaning: meaning({ act: 'introduce', who: { ref: 'me' }, name: 'Maya' }) }); sim.bus.flush(); expect(sim.player.name.given).toBe('Maya'); });
  it('notices when you walk off without a word, and lets you go after goodbye', () => {
    const { sim, a, t, d } = scene(city); t.open([PLAYER, a]); t.say(PLAYER, HELLO[city]); d.leave(); const like = sim.service('mind').opinion(a, PLAYER).like; expect(like).toBeLessThan(0);
    t.open([PLAYER, a]); t.say(PLAYER, HELLO[city]); t.say(PLAYER, city === 'yunpo' ? '안녕히 계세요' : 'Au revoir'); expect(t.current(PLAYER)).toBeNull(); expect(sim.service('mind').opinion(a, PLAYER).like).toBe(like); expect(sim.rate).toBe(RATE.live);
  });
  it('waits in silence, longer for someone looking for words, and leaves in the end', () => {
    const { sim, a, d, t, said } = scene(city, [], true); d.approach(a); steps(sim, 8); expect(said(a).length).toBe(0); for (let i = 0; i < 12; i++) { d.thinking(); steps(sim, 2); } expect(said(a).length).toBe(0); steps(sim, 14); expect(said(a).length).toBe(1); steps(sim, 60); expect(t.current(PLAYER)).toBeNull();
  });
  it('forgives being cut off once, minds it twice, and never minds a yes', () => {
    const long = defineModule({ id: 'x', setup(r) { r.reaction('joke', 90, () => ({ say: [meaning({ act: 'greet' }), meaning({ act: 'dont_know' }), meaning({ act: 'thank' })], do: [] })); } }), { sim, a, t, said } = scene(city, [long], true); t.open([PLAYER, a]); t.say(PLAYER, HELLO[city]); steps(sim, 5);
    const like = () => sim.service('mind').opinion(a, PLAYER).like, was = like(); t.say(PLAYER, 'x', { meaning: meaning({ act: 'joke' }) }); steps(sim, 1.4); t.say(PLAYER, 'x', { meaning: meaning({ act: 'yes' }) }); expect(like()).toBe(was); t.say(PLAYER, 'x', { meaning: meaning({ act: 'compliment', what: { ref: 'you' } }) }); expect(like()).toBe(was); t.say(PLAYER, 'x', { meaning: meaning({ act: 'joke' }) }); steps(sim, 1.4); t.say(PLAYER, 'x', { meaning: meaning({ act: 'compliment', what: { ref: 'you' } }) }); expect(like()).toBeLessThan(was);
    t.say(PLAYER, 'x', { meaning: meaning({ act: 'repair', want: 'repeat' }) }); steps(sim, 8); expect(said(a).some(l => l.meaning.acts[0].act === 'thank')).toBe(true);
  });
  it('saves in the middle of an answer and goes on the same', () => {
    const { sim, a, t } = scene(city, [], true); t.open([PLAYER, a]); t.say(PLAYER, HELLO[city]); steps(sim, 0.3); const copy = Sim.load(sim.save(), [talk]); steps(sim, 4); steps(copy, 4); expect(copy.save()).toEqual(sim.save()); expect(copy.service('talk').current(PLAYER)!.lines.length).toBe(2);
  });
});
describe('words and phrases', () => {
  it('remembers used words better than heard ones, and forgets slowly', () => {
    const { sim } = scene('yunpo'), w = sim.service('words'); w.met('바다', 'heard'); w.met('김밥', 'said'); w.met('김밥', 'said'); expect(w.strength('김밥')).toBeGreaterThan(w.strength('바다')); expect(w.strength('산')).toBe(0); const s = w.strength('김밥'); sim.run(48 * HOUR); expect(w.strength('김밥')).toBeLessThan(s); expect(w.strength('김밥')).toBeGreaterThan(0); expect(w.due(5)).toContain('김밥');
  });
  it('counts a word once whether met() or the event reports it', () => { const { sim } = scene('yunpo'), w = sim.service('words'); w.met('바다', 'read'); const k = w.strength('바다'); sim.bus.flush(); expect(w.strength('바다')).toBeCloseTo(k); sim.bus.emit('word.met', { lemma: '바다', text: '바다', how: 'read' }); sim.bus.flush(); expect(w.strength('바다')).toBeGreaterThan(k); });
  it('keeps what worked in the phrasebook, once', () => { const { sim, a, t } = scene('clervanne'), b = sim.service('phrasebook'); t.open([PLAYER, a]); t.say(PLAYER, 'Bonjour !'); t.say(PLAYER, 'bonjour'); t.say(PLAYER, 'xqz'); sim.bus.flush(); expect(b.all().map(p => [p.text, p.times])).toEqual([['Bonjour !', 2]]); });
  it('makes a French stranger say the missing bonjour', () => { const { a, t, said } = scene('clervanne'); t.open([PLAYER, a]); t.say(PLAYER, 'merci'); expect(said(a)[0].meaning.acts[0].act).toBe('greet'); });
  it('offers things to say that the city’s language can say', () => { const { sim, a, d } = scene('clervanne'); d.approach(a); const i = d.ideas(8); expect(i.map(x => x.id)).toContain('greet'); expect(i.every(x => !x.text.includes('('))).toBe(true); expect(sim.offers()).toEqual([]); });
});
describe('who can be spoken to, and how well one speaks', () => {
  it('offers no talk through a wall or a shut door, and does through an open one', () => {
    const { sim, a } = scene('yunpo'), shop = [...sim.plan.places.values()].find(p => p.kind === 'cafe')!, door = sim.plan.doors.get(shop.doors[0])!, me = sim.player, q = sim.person(a), offers = () => sim.offers().some(o => o.id === `talk:${a}`);
    Object.assign(me, { place: null }); me.pose = { x: door.at.x, y: 0, z: door.at.z + 0.6, yaw: Math.PI }; q.place = shop.id; q.pose = { x: door.at.x, y: 0, z: door.at.z - 0.6, yaw: 0 };
    sim.doors.get(door.id)!.open = false; expect(offers()).toBe(false); sim.doors.get(door.id)!.open = true; expect(offers()).toBe(true);
    q.place = null; q.pose = { ...me.pose, z: me.pose.z - 1.2 }; expect(offers()).toBe(true); const ground = sim.service('ground'), ray = ground.ray; ground.ray = () => 0.3; expect(offers()).toBe(false); ground.ray = ray;
  });
  it('lets a name be put right, and never keeps a blank one', () => { const { sim, a, t } = scene('clervanne'); t.open([PLAYER, a]); const say = (name?: string) => { t.say(PLAYER, 'x', { meaning: meaning({ act: 'introduce', who: { ref: 'me' }, ...(name ? { name } : {}) }) }); sim.bus.flush(); return sim.player.name.given; }; say(); expect(say('unknown')).toBe(''); expect(say('Camile')).toBe('Camile'); expect(say('Camille')).toBe('Camille'); });
  it('the level rises with use, slowly, and somebody who knows you says so once', () => {
    const { sim, a, t, said } = scene('yunpo'), w = sim.service('words'), lang = () => sim.player.speaks.ko ?? 0.1, first = lang(); for (let d = 0; d < 40; d++) { for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) w.met(`낱말${d}-${i}`, 'said'); for (let i = 0; i < 15; i++) { const line = { id: 9000 + d * 20 + i, at: sim.now, lang: 'ko' as const, by: PLAYER, to: [a], place: null, text: 'x', tokens: [], en: '', meaning: meaning({ act: 'thank' }) }; sim.bus.emit('talk.said', { talk: null, line }); } sim.bus.flush(); sim.run(24 * HOUR); }
    expect(lang()).toBeGreaterThan(first + 0.15); expect(lang()).toBeLessThan(0.8); sim.service('mind').sway(a, PLAYER, { known: 0.5, like: 0.4 }, 'act.greet'); const q = sim.person(a); q.pose = { ...sim.player.pose, x: sim.player.pose.x + 1 }; q.temper.warm = 0.5; t.open([PLAYER, a]); t.say(PLAYER, '안녕하세요', { meaning: meaning({ act: 'greet' }) }); t.say(PLAYER, '감사합니다', { meaning: meaning({ act: 'thank' }) }); expect(said(a).filter(l => /늘었|느셨/.test(l.text)).length).toBe(1);
  });
});
describe('the English under what you say', () => {
  it('says what the line does, not what its words are', async () => {
    const { meant } = await import('../../src/lang/talk/phrases');
    expect(meant('여기요', 'ko', true)).toBe('Here you go.'); expect(meant('여기요', 'ko', false)).toBeNull(); expect(meant('그게 다예요.', 'ko', false)).toBe('That’s all.');
    expect(meant('C’est tout, merci', 'fr', false)).toBe('That’s all, thank you.'); expect(meant('Non, c’est tout.', 'fr', false)).toBe('No, that’s all.'); expect(meant('Voilà', 'fr', true)).toBe('Here you go.'); expect(meant('Bonjour', 'fr', true)).toBeNull();
  });
});
