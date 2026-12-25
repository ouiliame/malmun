import { clamp, dateOf, DAY, dist, HOUR, MINUTE, PLAYER, toWorld, YEAR, type Act, type GameTime, type Heard, type LocalText, type Person, type PersonId, type PlaceId, type PlaceKind, type Response, type Utterance } from '../../core';
import type { ChildRecord, Tie } from './contract';
import { ageAt, heartOf } from './heart';
import { CHILD_PACE, type Life } from './life';
import { GIVEN } from './kin';
import { josa } from './phrases';

/** A child of the player's. A month for you is a year for a child, so childhood lasts eighteen lived weeks.
 *  Words come from what is really said near them: yours, your partner's, the neighbour's. Mistakes and insults too. */
export class Children {
  private nouns: Set<string> | null = null;
  constructor(readonly f: Life) { f.onExpect = t => this.expect(t); f.onName = n => this.rename(n); }
  get list(): ChildRecord[] { return Object.values(this.f.s.children).filter(c => this.f.alive(c.who)); }
  age(id: PersonId): number { return ageAt(this.f.sim.person(id), this.f.now); }

  // ---------- arriving ----------
  expect(t: Tie | null) {
    const { f } = this, { sim, s } = f; if (s.expecting) return; const you = sim.player, p = t && sim.person(t.who), mother = p && (you.sex === 'f' ? you : p), birth = !!p && you.sex !== p.sex && ageAt(mother!, f.now) < 43 && Math.abs(heartOf(p).children) >= 0; s.expecting = { due: f.now + (birth ? 21 : 28) * DAY, parents: t ? [PLAYER, t.who] : [PLAYER], adoption: !birth, told: false };
    if (t) f.wish({ who: t.who, key: birth ? 'child_news' : 'child_adopt', fill: {}, act: { act: 'tell', prop: { pred: 'act.have_baby', who: { ref: 'us' }, tense: 'future' } }, until: f.now + 6 * DAY }); else f.notice(f.L('입양 신청서를 냈다.', 'Le dossier d’adoption est déposé.', 'Your adoption papers are in.'));
  }
  arrive(): PersonId {
    const { f } = this, { sim, s } = f, e = s.expecting!; s.expecting = null; const parents = e.parents.filter(id => f.alive(id)), you = sim.player, sex = f.rng.chance(0.5) ? 'f' as const : 'm' as const, id = sim.newId('p'), names = GIVEN[f.lang][sex], used = new Set(this.list.map(c => sim.person(c.who).name.given)), pick = f.rng.pick(names.filter(n => !used.has(n.split(' ')[0]))), [given, latin] = pick.split(' ');
    const other = parents.find(p => p !== PLAYER), o = other ? sim.person(other) : null, family = (o && (o.sex === 'm' || !you.name.family) ? o.name.family : you.name.family) || o?.name.family || (f.lang === 'ko' ? '한' : 'Martin'), famLatin = (f.lang === 'ko' ? o?.name.latin.split(' ')[0] : o?.name.family) ?? 'Han', years = e.adoption ? f.rng.int(1, 4) : 0, mix = (k: keyof Person['temper']) => clamp(((you.temper[k] + (o?.temper[k] ?? 0)) / 2) * 0.6 + f.rng.range(-0.6, 0.6), -1, 1), home = f.homeOf(PLAYER), h = f.household();
    const at = sim.player.pose, child: Person = { id, name: { family, given, latin: f.lang === 'ko' ? `${famLatin} ${latin ?? given}` : `${given} ${family}` }, sex, born: f.now - Math.round(years * YEAR), look: f.rng.int(1, 1e9), temper: { warm: mix('warm'), calm: mix('calm'), formal: mix('formal'), curious: clamp(mix('curious') + 0.3, -1, 1), proud: mix('proud'), thrifty: mix('thrifty') }, household: h.id, job: null, needs: { fed: 0.8, rested: 0.8, health: 1, mood: 0.8, warmth: 0.9, clean: 0.9, company: 0.9 }, money: 0, pose: { ...at }, place: you.place, floor: you.floor, doing: { act: 'sleep', since: f.now }, speaks: { [f.lang]: 0 }, likes: [], dislikes: [] };
    sim.people.set(id, child); h.members.push(id); s.children[id] = { who: id, parents, adopted: e.adoption, named: false, years, words: {}, heard: 0, borrowed: [], rude: [], tongue: 0, safe: e.adoption ? 0.35 : 0.7, upset: null, upsetSince: f.now, lastSaid: f.now }; if (home) this.carry(child, home);
    for (const p of parents) { f.bond(p, id, 'parent', 'child'); f.mind.sway(id, p, { like: 0.5, trust: 0.5, known: 0.6 }, 'act.have_baby'); f.mind.opinion(id, p).speech = f.mind.opinion(p, id).speech = 'casual'; if (p !== PLAYER) f.mind.sway(p, id, { like: 0.8, known: 0.6 }, 'act.have_baby'); }
    for (const c of this.list) if (c.who !== id) f.bond(id, c.who, 'sibling'); if (other) for (const g of f.parentsOf(other)) f.bond(g, id, 'grandparent', 'grandchild');
    sim.bus.emit('life.born', { who: id, parents }); sim.service('body').change(PLAYER, { mood: 0.5, rested: -0.2 }, 'act.have_baby'); f.write([id], e.adoption ? f.L(`${josa(given, '이', '가')} 우리 집에 왔다.`, `${given} arrive à la maison.`, `${latin ?? given} came home.`) : f.L(`${josa(given, '이', '가')} 태어났다.`, `Naissance de ${given}.`, `${latin ?? given} was born.`)); f.notice(e.adoption ? f.L('아이가 집에 왔다!', 'L’enfant est à la maison !', 'Your child has come home!') : f.L(sex === 'f' ? '딸이에요!' : '아들이에요!', sex === 'f' ? 'C’est une fille !' : 'C’est un garçon !', sex === 'f' ? 'It’s a girl!' : 'It’s a boy!'), 'good');
    if (other && !e.adoption) f.wish({ who: other, key: 'ask_name', fill: {}, act: { act: 'ask', prop: { pred: 'person.name' }, seek: 'what' }, until: f.now + 2 * DAY, what: 'name' }); return id;
  }
  /** The name the player says is the name the child gets. Later than two days, the first idea has stuck. */
  rename(n: string) { const c = this.list.filter(c => !c.named && !c.adopted).at(-1); if (!c) return; const p = this.f.sim.person(c.who); c.named = true; p.name.given = n; p.name.latin = this.f.lang === 'ko' ? `${p.name.latin.split(' ')[0]} ${n}` : `${n} ${p.name.family}`; this.f.write([c.who], this.f.L(`이름은 ${n}.`, `Son nom : ${n}.`, `The name is ${n}.`)); }
  /** Small children go where they are carried. */
  carry(p: Person, to: PlaceId) { const { sim } = this.f; if (p.place === to) return; const spot = sim.service('interiors').spot(to, 'sleep', p.id) ?? sim.service('interiors').spot(to, 'sit', p.id), pl = sim.place(to), b = pl.building ? sim.plan.buildings.get(pl.building) : null, x = (pl.area.x0 + pl.area.x1) / 2, z = (pl.area.z0 + pl.area.z1) / 2, q = b ? toWorld(b, x, z) : { x, z }; if (p.place) sim.bus.emit('place.left', { who: p.id, place: p.place }); p.pose = spot ? { ...spot.pose } : { ...q, y: b ? b.baseY + pl.floor * b.floorH : sim.plan.heightAt(q.x, q.z), yaw: 0 }; p.place = to; p.floor = pl.floor; sim.bus.emit('place.entered', { who: p.id, place: to }); }

  // ---------- language ----------
  /** Everything said within earshot of a waking child goes in. */
  hear(line: Utterance) {
    const { f } = this, by = f.sim.people.get(line.by); if (!by || f.s.children[line.by] && this.age(line.by) < 6) return;
    for (const c of this.list) {
      const p = f.sim.person(c.who); if (c.who === line.by || p.doing.act === 'sleep' || this.age(c.who) > 19 || p.place !== by.place || dist(p.pose, by.pose) > 12) continue; const slips = line.by === PLAYER ? line.meaning.slips : [];
      for (const t of line.tokens) { if (!t.lemma || !/\p{L}/u.test(t.text)) continue; c.heard++; const w = (c.words[t.lemma] ??= { n: 0, text: t.text.replace(/[^\p{L}’' -]/gu, ''), from: line.by, ...(t.en ? { en: t.en } : {}) }); w.n += line.to.includes(c.who) ? 2 : 1; if (t.en && !w.en) w.en = t.en; }
      for (const s of slips) if (s.got && s.better && s.got !== s.better && !c.borrowed.some(b => b.got === s.got)) c.borrowed.push({ got: s.got, better: s.better, fixed: false }); if (c.borrowed.length > 12) c.borrowed.shift();
      if (line.meaning.acts.some(a => a.act === 'insult') && line.by === PLAYER) { if (!c.rude.includes(line.text)) c.rude.push(line.text); c.safe = clamp(c.safe - (line.to.includes(c.who) ? 0.2 : 0.06)); }
      this.learn(c);
    }
  }
  private isNoun(lemma: string): boolean { const { sim } = this.f; if (!this.nouns) { this.nouns = new Set(); for (const c of sim.concepts.keys()) if (/^(food|drink|item|person|place)\./.test(c)) { const w = sim.lang.words(c)[0]; if (w) this.nouns.add(w.lemma); } } return this.nouns.has(lemma); }
  /** A word is said once it has been heard often enough for the child's age. */
  private learn(c: ChildRecord) {
    const age = this.age(c.who); if (age < 0.8) return; const need = Math.max(1, Math.round(7 - age * 1.6)); for (const [lemma, w] of Object.entries(c.words)) { if (w.said || w.n < need || w.text.length > (this.f.lang === 'ko' ? 1 + age * 1.5 : 4 + age * 2.5)) continue; w.said = this.f.now; const said = Object.values(c.words).filter(x => x.said).length; this.f.sim.bus.emit('child.word', { who: c.who, lemma, text: w.text });
      if (said === 1) { const n = this.f.name(c.who); this.f.write([c.who], this.f.L(`첫말: “${w.text}”`, `Premier mot : « ${w.text} »`, `First word: “${w.text}”${w.en ? ` (${w.en})` : ''}`)); this.f.notice(this.f.L(`${n}의 첫말, “${w.text}”`, `Le premier mot de ${n} : « ${w.text} »`, `${this.f.en(c.who)}’s first word: “${w.text}”`), 'good'); } break; }
    this.speech(c);
  }
  /** How well they speak: age sets the ceiling, words heard decide how near they get to it. */
  private speech(c: ChildRecord) { const age = this.age(c.who), ceiling = clamp((age - 0.7) / 9), known = Object.keys(c.words).length, due = 20 + age * 45; c.tongue = ceiling * clamp(0.35 + 0.65 * (known / due)); this.f.sim.person(c.who).speaks[this.f.lang] = Math.max(this.f.sim.person(c.who).speaks[this.f.lang] ?? 0, c.tongue); }
  private put(c: ChildRecord, t: LocalText, act: Act) { this.f.sim.act(c.who, this.f.words(c.who, t, act, { level: 'casual', warmth: 0.5 })); c.lastSaid = this.f.now; }
  private key(c: ChildRecord, key: string, act: Act, fill = {}) { this.f.sim.act(c.who, this.f.line(c.who, key, fill, act)); c.lastSaid = this.f.now; }
  /** Something a child of this age would come out with, made of what this child has heard. */
  say(c: ChildRecord) {
    const { f } = this, { rng } = f, age = this.age(c.who), ko = f.lang === 'ko', said = Object.entries(c.words).filter(([, w]) => w.said), mum = f.sim.player.sex === 'f', me: LocalText = ko ? { text: mum ? '엄마' : '아빠', en: mum ? 'Mummy' : 'Daddy' } : { text: mum ? 'maman' : 'papa', en: mum ? 'Mummy' : 'Daddy' }, up = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), tell: Act = { act: 'tell', prop: { pred: 'act.exist' } };
    if (age < 0.8) { this.put(c, ko ? rng.pick([{ text: '응애…', en: '(crying)' }, { text: '아부부.', en: '(babble)' }, { text: '까르르!', en: '(laughing)' }]) : rng.pick([{ text: 'Ouin…', en: '(crying)' }, { text: 'Areu.', en: '(babble)' }, { text: 'Bababa !', en: '(babble)' }]), { act: 'call' }); return; }
    if (c.rude.length && age >= 2 && this.company(c) && rng.chance(0.5)) { const r = c.rude.shift()!; this.put(c, { text: r, en: 'What you said in anger, word for word.' }, { act: 'insult' }); f.notice(f.L('아이가 네 말을 그대로 따라 했다.', 'Ton enfant répète tes mots, devant tout le monde.', 'Your child repeats your words, in front of everyone.'), 'bad'); for (const id of this.company(c)!) f.mind.sway(id, PLAYER, { respect: -0.1 }, 'act.be_rude'); return; }
    if (age >= 6) { const b = c.borrowed.find(b => !b.fixed); if (b && rng.chance(0.4)) { b.fixed = true; this.key(c, 'kid_correct', { act: 'repair', want: 'correct', of: b.better }, { what: b.better, other: b.got }); f.sim.service('words').met(b.better, 'heard'); f.write([c.who], f.L(`나한테 가르쳐 줬다: “${b.better}”`, `M’a corrigé${mum ? 'e' : ''} : « ${b.better} »`, `Corrected you: “${b.better}”, not “${b.got}”`)); return; } }
    if (age < 1.8 || !said.length) { const w = said.length && rng.chance(0.75) ? rng.pick(said)[1] : { text: me.text, en: me.en }; this.put(c, { text: `${up(w.text)}${ko ? '!' : ' !'}`, en: up(w.en ?? w.text) + '!' }, { act: 'call' }); return; }
    if (age < 3.2) { const nouns = said.filter(([l]) => this.isNoun(l)), b = age > 2 ? c.borrowed.at(-1) : undefined, w = (nouns.length ? rng.pick(nouns) : rng.pick(said))[1]; if (b && rng.chance(0.3)) { this.put(c, { text: up(b.got) + (ko ? '!' : ' !'), en: `“${b.better}”, said the way you say it` }, tell); return; } const g = nouns.length ? (ko ? rng.pick([[`${w.text} 줘!`, 'Give me'], [`${w.text} 또!`, 'More'], [`${me.text}, ${w.text}!`, `${me.en},`]]) : rng.pick([[`Encore ${w.text} !`, 'More'], [`${up(me.text)}, ${w.text} !`, `${me.en},`], [`Veux ${w.text} !`, 'Want']])) : [`${up(me.text)}, ${w.text}${ko ? '!' : ' !'}`, `${me.en},`]; this.put(c, { text: g[0], en: `${g[1]} ${w.en ?? w.text}!` }, { act: 'request', prop: { pred: 'act.give' } }); return; }
    if (age >= 13) { this.key(c, c.safe > 0.55 && rng.chance(0.3) ? 'teen_real' : rng.chance(0.5) ? 'teen_room' : 'teen_fine', { act: 'yes' }); return; }
    if (age >= 6 && rng.chance(0.35)) { const l = f.sim.service('words').due(6).concat(said.map(x => x[1].text)); if (l.length) { this.key(c, 'kid_school', { act: 'tell', prop: { pred: 'act.study' } }, { what: ko ? `‘${rng.pick(l)}’` : rng.pick(l) }); return; } }
    const k = rng.pick(['kid_what', 'kid_why', 'kid_play', 'kid_hold'].slice(0, age > 8 ? 3 : 4)); if (k === 'kid_play') f.s.pending = { from: c.who, what: 'play', at: f.now }; this.key(c, k, k === 'kid_what' || k === 'kid_why' ? { act: 'ask', prop: { pred: 'act.exist' }, seek: k === 'kid_why' ? 'why' : 'what' } : { act: 'request', prop: { pred: k === 'kid_play' ? 'act.play' : 'act.carry' } });
  }
  private company(c: ChildRecord): PersonId[] | null { const p = this.f.sim.person(c.who); if (!p.place) return null; const l = [...this.f.sim.people.values()].filter(q => q.place === p.place && q.id !== c.who && !c.parents.includes(q.id) && !this.f.s.children[q.id]).map(q => q.id); return l.length ? l : null; }

  // ---------- being spoken to ----------
  answer(h: Heard): Response | null {
    const { f } = this, c = f.s.children[h.who.id]; if (!c || h.from.id !== PLAYER) return null; const age = this.age(c.who), a = h.act, warm = h.line.meaning.manner.warmth; if (age >= 19 && a.act !== 'love') return null; c.safe = clamp(c.safe + 0.01 + warm * 0.02);
    if (c.upset && a.act !== 'insult' && a.act !== 'forbid') { const kind = /괜찮|울지|뚝|쉬|안아|여기|사랑|ça va|pleure|là|calme|chut|doucement|cœur/i.test(h.line.text); this.soothe(c, kind ? 0.8 : 0.35); if (!c.upset && age >= 0.8) return f.reply(h, 'kid_better', {}, { act: 'yes' }); }
    if (age < 0.8) { return { say: [], do: [f.words(c.who, f.lang === 'ko' ? { text: '아부.', en: '(babble)' } : { text: 'Areu.', en: '(babble)' }, { act: 'yes' })] }; }
    if (f.s.pending?.from === c.who && f.s.pending.what === 'play') { if (a.act === 'yes' || a.act === 'accept') { f.s.pending = null; this.play(c); return f.reply(h, 'kid_yay', {}, { act: 'yes' }); } if (a.act === 'no' || a.act === 'decline') { f.s.pending = null; c.safe = clamp(c.safe - 0.03); return f.reply(h, age > 9 ? 'teen_fine' : 'kid_why', {}, { act: 'ask', prop: { pred: 'act.play' }, seek: 'why' }); } }
    if (a.act === 'comfort' || a.act === 'love' || a.act === 'apologize' || a.act === 'compliment') { const was = c.upset; this.soothe(c, a.act === 'comfort' ? 0.8 : 0.4); c.safe = clamp(c.safe + 0.05); f.mind.sway(c.who, PLAYER, { like: 0.02, trust: 0.02 }, 'act.comfort'); return was && !c.upset ? f.reply(h, 'kid_better', {}, { act: 'yes' }) : age < 13 ? f.reply(h, a.act === 'love' ? 'love_yes' : 'kid_yay', {}, { act: 'love' }) : f.reply(h, 'teen_fine'); }
    if (a.act === 'insult') { f.mind.sway(c.who, PLAYER, { like: -0.12, trust: -0.15 }, 'act.insult'); return f.reply(h, 'kid_scared', {}, { act: 'tell', prop: { pred: 'feeling.afraid' } }); }
    if (a.act === 'invite' || a.act === 'offer') { if ([a.prop.pred, a.prop.what?.ref === 'kind' ? a.prop.what.concept : ''].some(x => x === 'act.play' || x === 'act.read')) this.play(c); return f.reply(h, age < 13 ? 'kid_yay' : 'teen_fine', {}, { act: 'accept' }); }
    if (a.act === 'request' && age >= 5) return f.want(h, a.prop) ?? f.reply(h, age >= 13 ? 'teen_fine' : c.safe > 0.4 ? 'kid_yay' : 'kid_why', {}, { act: 'accept' }); if (a.act === 'forbid') return f.reply(h, age >= 13 ? 'teen_fine' : 'kid_why', {}, { act: 'ask', prop: { pred: 'act.exist' }, seek: 'why' });
    if (age < 4) { this.say(c); return { say: [], do: [] }; } return null;
  }
  soothe(c: ChildRecord, by: number) { const quick = 1 - Math.min(0.5, (this.f.now - c.upsetSince) / (4 * HOUR)); if (c.upset === 'hungry' && this.f.sim.person(c.who).needs.fed < 0.4) return; if (this.f.rng.chance(by * (0.5 + quick * 0.5) + 0.2)) { c.upset = null; c.safe = clamp(c.safe + 0.04); } }
  play(c: ChildRecord) { const { f } = this; c.safe = clamp(c.safe + 0.08); if (c.upset === 'lonely') c.upset = null; f.mind.sway(c.who, PLAYER, { like: 0.05, trust: 0.03 }, 'act.play'); f.sim.service('body').change(c.who, { mood: 0.2, company: 0.3 }, 'act.play'); f.sim.service('body').change(PLAYER, { mood: 0.08, company: 0.15, rested: -0.03 }, 'act.play'); f.sim.person(c.who).doing = { act: 'play', since: f.now, until: f.now + 30 * MINUTE, with: [PLAYER] }; }
  feed(c: ChildRecord) { const { f } = this; f.sim.service('body').change(c.who, { fed: 0.6 }, 'act.eat'); if (c.upset === 'hungry') c.upset = null; c.safe = clamp(c.safe + 0.03); }

  // ---------- growing ----------
  /** Where a child belongs at this hour. */
  due(c: ChildRecord): PlaceId | null {
    const { f } = this, age = this.age(c.who), d = dateOf(f.now), home = f.homeOf(c.who), week = d.weekday < 5, kinds: PlaceKind[] | null = age >= (f.lang === 'fr' ? 3 : 6) && age < 19 ? ['school'] : age >= 0.6 && c.parents.every(p => !f.alive(p) || f.sim.person(p).job) ? ['nursery', 'school'] : null; if (week && kinds && d.hours >= 8.6 && d.hours < 16.5) return (kinds[0] === 'school' ? f.maybe('town')?.school(c.who) : null) ?? f.first(kinds) ?? home;
    return c.waiting ? f.sim.person(c.who).place : age >= 13 && week && d.hours >= 16.5 && d.hours < 19 ? null : home;
  }
  minute(now: GameTime) {
    const { f } = this, { sim } = f, m = Math.floor(now / MINUTE); if (f.s.expecting && now >= f.s.expecting.due && !sim.skipping) this.arrive();
    for (const c of this.list) {
      const p = sim.person(c.who), age = this.age(c.who); if (age >= 19) continue; const here = p.place === sim.player.place && dist(p.pose, sim.player.pose) < 14;
      if (m % 5 === 0) this.route(c, p, age, now);
      if (m % 10 === 0) { sim.service('body').change(c.who, { fed: age < 1.5 ? -0.05 : -0.02 }, 'time.hour'); if (p.needs.fed < 0.3) { const other = f.members().find(id => id !== PLAYER && id !== c.who && this.grown(id) && sim.person(id).place === p.place); if (other && f.rng.chance(0.5)) this.feed(c); else if (age >= 9 || p.place !== f.homeOf(c.who)) this.feed(c); else if (!c.upset) { c.upset = 'hungry'; c.upsetSince = now; if (sim.player.place === p.place) this.cry(c, age); } } }
      const h = dateOf(now).hours, night = h >= 21 || h < 6.5; if (night && !c.upset && p.doing.act !== 'sleep') p.doing = { act: 'sleep', since: now }; else if (!night && p.doing.act === 'sleep' && age > 0.8) p.doing = { act: 'stand', since: now };
      if (h < 5 && m % 30 === 0 && !c.upset && age < 5 && sim.player.place === p.place && f.rng.chance((age < 1 ? 0.16 : 0.03) * (1.3 - c.safe))) { c.upset = age < 1 && f.rng.chance(0.6) ? 'hungry' : 'scared'; if (c.upset === 'hungry') p.needs.fed = Math.min(p.needs.fed, 0.35); c.upsetSince = now; this.cry(c, age); }
      if (c.upset && now - c.upsetSince > 90 * MINUTE) { c.safe = clamp(c.safe - 0.1); c.upsetSince = now; const other = f.members().find(id => id !== PLAYER && this.grown(id) && sim.person(id).place === p.place); if (other) { if (c.upset === 'hungry') this.feed(c); c.upset = null; f.s.home.done[other] = (f.s.home.done[other] ?? 0) + 30; } }
      if (here && !sim.skipping && !night && !sim.service('talk').current(PLAYER) && !sim.service('talk').current(c.who) && now - c.lastSaid > (age < 4 ? 18 : 35) * MINUTE && f.rng.chance(0.25)) { if (c.upset === 'hungry' && age > 2) this.key(c, 'kid_hungry', { act: 'tell', prop: { pred: 'feeling.hungry', who: { ref: 'me' } } }); else this.say(c); }
      if (here && m % 60 === 0) c.safe = clamp(c.safe + 0.004);
    }
  }
  private grown(id: PersonId) { return ageAt(this.f.sim.person(id), this.f.now) >= 17; }
  /** Crying wakes whoever is asleep in the room. */
  private cry(c: ChildRecord, age: number) { const { sim } = this.f; if (sim.person(c.who).doing.act === 'sleep') sim.person(c.who).doing = { act: 'cry', since: this.f.now }; if (sim.skipping) sim.wake(); if (sim.player.doing.act === 'sleep') sim.player.doing = { act: 'stand', since: this.f.now }; if (age < 2) this.put(c, this.f.lang === 'ko' ? { text: '응애, 응애!', en: '(crying)' } : { text: 'Ouin, ouin !', en: '(crying)' }, { act: 'call' }); else this.key(c, c.upset === 'hungry' ? 'kid_hungry' : 'kid_scared', { act: 'tell', prop: { pred: c.upset === 'hungry' ? 'feeling.hungry' : 'feeling.afraid', who: { ref: 'me' } } }); }
  private route(c: ChildRecord, p: Person, age: number, now: GameTime) {
    const { f } = this, { sim } = f, d = dateOf(now), at = p.place ? sim.place(p.place).kind : null, away = at === 'school' || at === 'nursery';
    if (away && d.hours >= 16.5 && age < 9 && c.waiting === undefined) { const free = f.members().find(id => id !== PLAYER && this.grown(id) && !sim.person(id).job); if (free) { sim.act(free, { do: 'go', to: p.place! }); } else f.notice(f.L(`${f.name(c.who)} 데리러 갈 시간.`, `C’est l’heure d’aller chercher ${f.name(c.who)}.`, `Time to fetch ${f.en(c.who)}.`)); c.waiting = now; return; }
    if (c.waiting !== undefined) {
      const who = [PLAYER, ...f.members()].find(id => id !== c.who && this.grown(id) && sim.person(id).place === p.place && p.place), late = now - c.waiting; if (who) { delete c.waiting; c.safe = clamp(c.safe + (late < 30 * MINUTE ? 0.03 : -0.05)); if (who === PLAYER && late > 60 * MINUTE && age > 3) this.key(c, 'kid_late', { act: 'complain', prop: { pred: 'act.wait', who: { ref: 'you' } } }); c.lastSaid = now; }
      else if (late > 2 * HOUR) { delete c.waiting; c.safe = clamp(c.safe - 0.15); f.notice(f.L(`선생님이 ${josa(f.name(c.who), '을', '를')} 집에 데려다줬다.`, `La maîtresse a raccompagné ${f.name(c.who)}.`, `A teacher walked ${f.en(c.who)} home.`), 'bad'); const t = f.partner(); if (t?.livesWith) f.hurt(t.who, 'promise', 0.8); const home = f.homeOf(c.who); if (home) this.carry(p, home); } return;
    }
    const to = this.due(c); if (!to || p.place === to || f.expected(c.who)) return; if (age < 3) { const by = c.parents.find(id => f.alive(id) && sim.person(id).place === p.place); void by; this.carry(p, to); } else if (!sim.service('move').isMoving(c.who)) sim.act(c.who, { do: 'go', to });
  }
  day(now: GameTime) {
    this.flown(now);
    const { f } = this, { sim } = f; for (const c of this.list) {
      const p = sim.person(c.who); if (ageAt(p, now) < 19) p.born -= (CHILD_PACE - 1) * DAY; const age = ageAt(p, now), years = Math.floor(age); this.speech(c); if (age >= (f.lang === 'fr' ? 3 : 6) && age < 19 && dateOf(now).weekday < 5) for (const w of Object.values(c.words)) if (f.rng.chance(0.2)) w.n++; this.learn(c);
      if (!f.near(c.who) && f.homeOf(c.who) !== sim.player.place && sim.player.place) c.safe = clamp(c.safe - 0.02); if (c.safe < 0.25) sim.service('body').change(c.who, { mood: -0.1 }, 'feeling.lonely');
      if (years > c.years) { if (c === this.list.filter(x => this.age(x.who) < 19.9)[0]) this.together(); c.years = years; sim.bus.emit('child.birthday', { who: c.who, age: years }); f.notice(f.lang === 'ko' ? { text: `${f.name(c.who)}, 오늘 만 ${years}살!`, en: `${f.en(c.who)} is ${years} today!` } : { text: `${f.name(c.who)} a ${years} an${years > 1 ? 's' : ''} aujourd’hui !`, en: `${f.en(c.who)} is ${years} today!` }, 'good'); if (years === 19) this.grownUp(c, p); else if ([1, 6, 13].includes(years)) f.write([c.who], f.lang === 'ko' ? { text: ({ 1: '돌잔치.', 6: '초등학교에 들어갔다.', 13: '중학생이 됐다.' } as Record<number, string>)[years], en: ({ 1: 'First birthday.', 6: 'Started school.', 13: 'Started middle school.' } as Record<number, string>)[years] } : { text: ({ 1: 'Première bougie.', 6: 'Entrée au CP.', 13: 'Premier « tu comprends pas ».' } as Record<number, string>)[years], en: ({ 1: 'First candle.', 6: 'Started primary school.', 13: 'First “you don’t understand”.' } as Record<number, string>)[years] }); }
    }
  }
  /** A year of a child's is a year of the family's. Those who raise a child grow older with it. */
  private together() { const { f } = this, mate = f.partner(); for (const id of [PLAYER, ...(mate?.livesWith ? [mate.who] : [])]) { const p = f.sim.person(id); if (ageAt(p, f.now) < 72) p.born -= YEAR; } }
  /** A few days after coming of age they find a place of their own. The town gives them work, friends and the rest. */
  private flown(now: GameTime) {
    const { f } = this, town = f.maybe('town'); if (!town || f.lang === undefined) return; for (const c of this.list) { const p = f.sim.person(c.who); if (ageAt(p, now) < 19.03 || !f.members().includes(c.who)) continue; const used = new Set([...f.sim.households.values()].map(h => h.home)), at = f.homeOf(PLAYER), from = at && f.sim.place(at).building ? f.sim.plan.buildings.get(f.sim.place(at).building!)! : f.sim.player.pose, l = [...f.sim.plan.places.values()].filter(q => q.kind === 'home' && q.building && !used.has(q.id)).map(q => ({ q, d: dist(f.sim.plan.buildings.get(q.building!)!, from) + (q.capacity - 1) * 60 })).sort((a, b) => a.d - b.d)[0]?.q; if (!l) continue;
      f.sim.pay(null, c.who, f.lang === 'ko' ? 300000 : 30000, 'act.share'); town.settle([c.who], l.id, { rent: f.lang === 'ko' ? 80000 : 9000, rentTo: null }); for (const d of l.doors) { const s = f.sim.doors.get(d); if (s) s.locked = false; } f.sim.bus.emit('home.rented', { household: p.household!, home: l.id }); f.write([c.who], f.L(`${f.name(c.who)}, 독립했다.`, `${f.name(c.who)} a pris son envol.`, `${f.en(c.who)} moved out into a home of their own.`)); f.notice(f.L(`${f.name(c.who)}, 이사 나갔다.`, `${f.name(c.who)} a son propre logement, maintenant.`, `${f.en(c.who)} has a home of their own now.`)); break; }
  }
  private grownUp(c: ChildRecord, p: Person) { const { f } = this; p.speaks[f.lang] = 1; if (c.safe > 0.5) f.wish({ who: c.who, key: 'grown', fill: {}, act: { act: 'thank' }, until: f.now + 3 * DAY, phone: true }); const n = f.name(c.who); f.write([c.who], f.L('어른이 됐다.', 'Majeur' + (p.sex === 'f' ? 'e' : '') + ', et prêt' + (p.sex === 'f' ? 'e' : '') + ' à partir.', `${f.en(c.who)} is grown up.`)); void n; }
  /** The very small can't walk; the small don't wander off alone. */
  mayGo(p: Person, to: PlaceId | null): boolean { const c = this.f.s.children[p.id]; if (!c) return true; const age = this.age(p.id); if (age >= 13) return true; if (age < 1.2) return false; const e = this.f.expected(p.id); return !!to && (to === this.f.homeOf(p.id) || to === this.due(c) || e?.place === to); }
  spoken(id: PersonId): { text: string; en?: string }[] { return Object.values(this.f.s.children[id]?.words ?? {}).filter(w => w.said).sort((a, b) => b.said! - a.said!).map(w => ({ text: w.text, ...(w.en ? { en: w.en } : {}) })); }
}
