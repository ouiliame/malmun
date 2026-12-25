import type { Json, PersonId, PlaceId, Vec3 } from '../src/core/contracts/base';
import type { Memory, Opinion } from '../src/core/contracts/mind';
import type { Meaning, Token, Utterance } from '../src/core/contracts/meaning';
import type { Module, Registry } from '../src/core/contracts/module';
import type { Errand, LanguageService, Opening, Solid, Talk } from '../src/core/contracts/services';
import type { Bond, Building, CityBrief, CityPlan, Door, Interior, Person, Place } from '../src/core/contracts/world';
import { Sim } from '../src/core/sim';
import { clamp, dist, toLocal, toWorld } from '../src/core/geo';
import { plain } from '../src/core/say';
import { DAY, dateOf, isOpen, RATE } from '../src/core/time';

/** Plain stand-ins for every service, so that a test can run one module alone. Never part of the game: Sim refuses to start there without the real ones. */
export const plainModule: Module = { id: 'plain', setup(reg) { world(reg); bodies(reg); minds(reg); speech(reg); lives(reg); } };
Sim.standIns = plainModule;

function world(reg: Registry): void {
  const { sim } = reg, made = new Map<PlaceId, Interior | null>();
  // One short street, for fast tests.
  reg.service('gazetteer', { furnish() {}, brief: (id): CityBrief => ({
    id, lang: id === 'yunpo' ? 'ko' : 'fr', name: { text: id, en: id }, bounds: { x0: -80, z0: -40, x1: 80, z1: 40 }, hills: [], waters: [],
    quarters: [{ id: 'q', name: { text: 'q', en: 'q' }, at: { x: 0, z: 0 }, pull: 1, character: '', build: { floors: [2, 3], width: [9, 12], depth: [9, 11], gap: 0.5, style: 'plain', shops: 0.5, lanes: 0 } }],
    streets: [{ id: 's', name: { text: 's', en: 's' }, kind: 'street', width: 6, points: [{ x: -70, z: 0 }, { x: 70, z: 0 }] }], landmarks: [], transit: { line: { text: '1', en: '1' }, color: '#3a6ea5', stations: [] }, arrival: { x: 0, z: 0, yaw: 0 } }) });
  reg.service('streets', {
    plan(brief, seed): CityPlan {
      const buildings = new Map<Building['id'], Building>(), places = new Map<PlaceId, Place>(), doors = new Map<Door['id'], Door>(), kinds = ['cafe', 'home', 'grocer', 'home', 'bakery', 'home'] as const;
      kinds.forEach((kind, i) => {
        const x = -50 + i * 20, b: Building = { id: `b:${i}`, x, z: -11, baseY: 0, yaw: 0, w: 12, d: 10, floors: 1, floorH: 3.2, style: 'plain', quarter: 'q', street: 's', number: i + 1, seed: i, places: [`pl:${i}`], doors: [`d:${i}`] };
        buildings.set(b.id, b); doors.set(`d:${i}`, { id: `d:${i}`, at: { x, y: 0, z: -6, yaw: 0 }, w: 1, h: 2.1, a: null, b: `pl:${i}`, kind: 'swing' });
        places.set(`pl:${i}`, { id: `pl:${i}`, kind, name: { text: kind, en: kind }, quarter: 'q', building: b.id, floor: 0, area: { x0: -5.8, z0: -4.8, x1: 5.8, z1: 4.8 }, doors: [`d:${i}`], sells: [], staff: [], capacity: 4 });
      });
      return { id: brief.id, lang: brief.lang, seed, brief, nodes: [{ id: 0, x: -70, z: 0, edges: [0] }, { id: 1, x: 70, z: 0, edges: [0] }], edges: [{ id: 0, street: 's', a: 0, b: 1, width: 6, kind: 'street', walk: 1.5, quarter: 'q' }], buildings, places, doors, heightAt: () => 0, quarterAt: () => 'q', waterAt: () => null, land: () => 0 };
    },
    route(plan, from, to) {
      const end = typeof to === 'string' ? (() => { const p = plan.places.get(to)!, d = plan.doors.get(p.doors[0]); return d ? d.at : { x: p.area.x0, y: 0, z: p.area.z0 }; })() : to;
      return { points: [from, { x: end.x, y: end.y, z: end.z }], length: dist(from, end), doors: [] };
    },
  });
  const center = (id: PlaceId): Vec3 => { const p = sim.place(id), a = p.area, x = (a.x0 + a.x1) / 2, z = (a.z0 + a.z1) / 2; const b = p.building && sim.plan.buildings.get(p.building); return b ? { ...toWorld(b, x, z), y: b.baseY + p.floor * b.floorH } : { x, z, y: sim.plan.heightAt(x, z) }; };
  reg.service('interiors', {
    of(id) {
      if (made.has(id)) return made.get(id)!;
      const p = sim.place(id), b = p.building ? sim.plan.buildings.get(p.building) : undefined, a = p.area; let r: Interior | null = null;
      if (b) r = { place: id, floorY: b.baseY + p.floor * b.floorH, height: b.floorH - 0.3, rooms: [{ id: 'main', kind: p.kind, name: p.name, ...a }], walls: [], stairs: [],
        furniture: [{ id: 'f1', kind: 'table', concept: 'item.table', x: (a.x0 + a.x1) / 2, z: a.z0 + (a.z1 - a.z0) * 0.3, y: 0, yaw: 0, w: Math.min(2, (a.x1 - a.x0) * 0.4), d: 0.8, h: 0.85, uses: p.kind === 'home' ? ['table', 'sit'] : ['counter', 'till'], solid: true }] };
      made.set(id, r); return r;
    },
    spot(id, use) { const f = sim.service('interiors').of(id)?.furniture.find(f => f.uses.includes(use)); return f ? { furniture: f.id, pose: { ...center(id), yaw: 0 } } : null; },
    at(q) {
      for (const p of sim.plan.places.values()) { const b = p.building && sim.plan.buildings.get(p.building); if (!b) continue; if (Math.abs(q.x - b.x) > 40 || Math.abs(q.z - b.z) > 40) continue; const l = toLocal(b, q.x, q.z), y = b.baseY + p.floor * b.floorH; if (l.x > p.area.x0 && l.x < p.area.x1 && l.z > p.area.z0 && l.z < p.area.z1 && q.y > y - 0.6 && q.y < y + b.floorH - 0.6) return p.id; }
      return null;
    },
  });
  const solids = new Map<string, Solid[]>();
  reg.service('ground', { set: (k, s) => void solids.set(k, s), clear: k => void solids.delete(k), under: (x, z) => sim.plan.heightAt(x, z), walk: (f, dx, dz) => ({ x: f.x + dx, y: sim.plan.heightAt(f.x + dx, f.z + dz), z: f.z + dz }), ray: (_f, _d, max) => max });

  // Walking along the streets.
  const trips = new Map<PersonId, { path: Vec3[]; i: number; run: boolean; to: PlaceId | null }>();
  const enter = (p: Person, to: PlaceId | null) => { if (p.place === to) return; if (p.place) sim.bus.emit('place.left', { who: p.id, place: p.place }); p.place = to; p.floor = to ? sim.place(to).floor : 0; if (to) sim.bus.emit('place.entered', { who: p.id, place: to }); };
  reg.service('move', {
    go(who, to, opt) { const p = sim.person(who), r = sim.service('streets').route(sim.plan, p.pose, to, 'foot'); if (!r) return false; trips.set(who, { path: typeof to === 'string' ? [...r.points, center(to)] : r.points, i: 1, run: !!opt?.run, to: typeof to === 'string' ? to : null }); enter(p, null); p.doing = { act: opt?.run ? 'run' : 'walk', since: sim.now }; return true; },
    stop(who) { if (trips.delete(who)) sim.person(who).doing = { act: 'stand', since: sim.now }; }, isMoving: who => trips.has(who), vehicleOf: () => null,
    travel(a, b) { const v = (q: PlaceId | Vec3) => (typeof q === 'string' ? center(q) : q); return ((dist(v(a), v(b)) * 1.3) / 1.35) * RATE.live; },
  });
  reg.system({ id: 'stub.move', order: 500, step(s) {
    for (const [id, t] of trips) {
      const p = sim.person(id); let left = (t.run ? 3.4 : 1.35) * (s.gdt > 5 ? s.gdt / RATE.live : s.dt);
      while (left > 0 && t.i < t.path.length) { const q = t.path[t.i], d = dist(p.pose, q); if (d > 0.01) p.pose.yaw = Math.atan2(q.x - p.pose.x, q.z - p.pose.z); if (d <= left) { p.pose.x = q.x; p.pose.z = q.z; p.pose.y = q.y; left -= d; t.i++; } else { p.pose.x += ((q.x - p.pose.x) / d) * left; p.pose.z += ((q.z - p.pose.z) / d) * left; p.pose.y = sim.plan.heightAt(p.pose.x, p.pose.z); left = 0; } }
      if (t.i >= t.path.length) { trips.delete(id); enter(p, t.to); p.doing = { act: 'stand', since: sim.now }; }
    }
  }, save: () => [...trips].map(([k, v]) => [k, v]) as unknown as Json, load(d) { trips.clear(); for (const [k, v] of d as unknown as [PersonId, never][]) trips.set(k, v); } });
}

function bodies(reg: Registry): void {
  const { sim } = reg;
  const change = (who: PersonId, by: Partial<Person['needs']>) => { const n = sim.person(who).needs; for (const k of Object.keys(by) as (keyof typeof n)[]) { const was = n[k]; n[k] = clamp(was + (by[k] ?? 0)); if (was >= 0.2 && n[k] < 0.2) sim.bus.emit('need.low', { who, need: k, value: n[k] }); } };
  reg.service('body', { change, vigour: w => { const n = sim.person(w).needs; return clamp(0.4 + Math.min(n.fed, n.rested, n.health) * 1.5); }, ill: () => null });
  reg.system({ id: 'stub.body', order: 200, minute() { const m = 1 / 1440; for (const p of sim.people.values()) if (p.id === 'p:player') change(p.id, p.doing.act === 'sleep' ? { rested: m * 3, fed: -m * 0.6 } : { fed: -m * 1.8, rested: -m * 1.4, clean: -m * 0.6, company: -m * 0.5 }); } });
}

function minds(reg: Registry): void {
  const { sim } = reg; let memories: [PersonId, Memory[]][] = [], n = 0, bonds: Bond[] = []; const opinions = new Map<string, Opinion>();
  const mem = (w: PersonId) => { let m = memories.find(x => x[0] === w); if (!m) memories.push((m = [w, []])); return m[1]; };
  const op = (a: PersonId, b: PersonId): Opinion => { const k = `${a}>${b}`; let o = opinions.get(k); if (!o) opinions.set(k, (o = { like: 0, trust: 0, respect: 0, draw: 0, known: 0, owes: 0, speech: 'polite', met: sim.now, last: sim.now })); return o; };
  reg.service('mind', {
    remember(w, m) { const r = { ...m, id: ++n }; mem(w).push(r); return r; }, recall: (w, about, limit = 10) => mem(w).filter(m => m.about.includes(about as PersonId)).sort((a, b) => b.weight - a.weight).slice(0, limit),
    opinion: op, sway(a, b, by) { const o = op(a, b); for (const k of Object.keys(by) as (keyof typeof by)[]) o[k] = clamp(o[k] + (by[k] ?? 0), k === 'known' ? 0 : -1, 1); },
    intent: () => null,
    respond(_who, _line, act) { const m = (acts: Meaning['acts']) => ({ say: [{ acts, manner: { level: 'polite' as const, courtesy: 0.3, warmth: 0.2 }, clarity: 1, slips: [], lost: [] }], do: [] }); return act.act === 'greet' || act.act === 'farewell' ? m([act]) : act.act === 'thank' ? m([{ act: 'yes' }]) : m([{ act: 'dont_know' }]); },
  });
  const wander = sim.rng.fork('stub.mind'); let hour = -1, spots: Place[] = [];
  reg.system({ id: 'stub.mind', order: 300, minute() { const h = dateOf(sim.now).hour; if (h !== hour) { hour = h; spots = [...sim.plan.places.values()].filter(p => p.kind !== 'home' && p.kind !== 'stairwell' && isOpen(p.hours, sim.now)); } for (const p of sim.people.values()) { if (p.id === 'p:player' || sim.service('move').isMoving(p.id)) continue; const home = sim.households.get(p.household!)?.home; if (h >= 22 || h < 7) { if (home && p.place !== home) sim.act(p.id, { do: 'go', to: home }); } else if (spots.length && wander.chance(0.05)) sim.act(p.id, { do: 'go', to: wander.pick(spots).id }); } },
    save: () => ({ memories, n, opinions: [...opinions], rng: wander.state }) as unknown as Json, load(d) { const s = d as unknown as { memories: typeof memories; n: number; opinions: [string, Opinion][]; rng: number[] }; memories = s.memories; n = s.n; opinions.clear(); for (const [k, v] of s.opinions) opinions.set(k, v); wander.state = s.rng; hour = -1; } });
  const NAMES = { ko: { family: ['김 Kim', '이 Lee', '박 Park', '최 Choi', '정 Jung', '강 Kang', '윤 Yoon', '임 Lim', '한 Han', '오 Oh'], f: ['서연 Seoyeon', '지민 Jimin', '수진 Sujin', '미경 Migyeong', '영숙 Yeongsuk', '하은 Haeun'], m: ['민준 Minjun', '도현 Dohyeon', '성호 Seongho', '재훈 Jaehun', '영수 Yeongsu', '시우 Siu'] }, fr: { family: ['Martin', 'Garnier', 'Rousseau', 'Haddad', 'Lefèvre', 'Diallo', 'Moreau', 'Nguyen', 'Ferreira', 'Blanchet'], f: ['Camille', 'Nadia', 'Hélène', 'Manon', 'Aïssatou', 'Monique'], m: ['Julien', 'Karim', 'Étienne', 'Mamadou', 'Hugo', 'Gérard'] } };
  reg.service('society', {
    populate(rng) {
      const homes = [...sim.plan.places.values()].filter(p => p.kind === 'home'), names = NAMES[sim.plan.lang]; if (!homes.length) return;
      rng.shuffle(homes).slice(0, 90).forEach((home, i) => {
        const sex = rng.chance(0.5) ? 'f' as const : 'm' as const, id: PersonId = `p:${i}`, [fam, famL] = rng.pick(names.family).split(' '), [giv, givL] = rng.pick(names[sex]).split(' '), b = sim.plan.buildings.get(home.building!)!, a = home.area, q = toWorld(b, (a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2), h: `h:${string}` = `h:${i}`;
        sim.households.set(h, { id: h, home: home.id, members: [id], rent: 0, rentTo: null, money: 0, paidUntil: sim.now + 7 * DAY });
        sim.people.set(id, { id, name: { family: fam, given: giv, latin: `${givL ?? giv} ${famL ?? fam}` }, sex, born: sim.now - rng.int(18, 80) * 84 * DAY, look: rng.int(1, 1e9), temper: { warm: rng.range(-1, 1), calm: rng.range(-1, 1), formal: rng.range(-1, 1), curious: rng.range(-1, 1), proud: rng.range(-1, 1), thrifty: rng.range(-1, 1) },
          household: h, job: null, needs: { fed: 0.8, rested: 0.9, health: 1, mood: 0.7, warmth: 0.9, clean: 0.9, company: 0.6 }, money: 100000, pose: { ...q, y: b.baseY + home.floor * b.floorH, yaw: 0 }, place: home.id, floor: home.floor, doing: { act: 'stand', since: sim.now }, speaks: { [sim.plan.lang]: 1 }, likes: [], dislikes: [] });
      });
    },
    bonds: w => bonds.filter(b => b.a === w), bond(b) { bonds.push(b); sim.bus.emit('bond.made', b); }, unbond(a, b, kind) { bonds = bonds.filter(x => !(x.a === a && x.b === b && x.kind === kind)); sim.bus.emit('bond.ended', { a, b, kind }); }, gossip: () => null,
  });
  reg.system({ id: 'stub.society', order: 400, save: () => bonds as unknown as Json, load: d => void (bonds = d as unknown as Bond[]) });
}

function speech(reg: Registry): void {
  const { sim } = reg;
  const LINES: Record<'ko' | 'fr', Record<string, string>> = { ko: { greet: '안녕하세요.', farewell: '안녕히 가세요.', thank: '감사합니다.', yes: '네.', no: '아니요.', repair: '다시 한번 말씀해 주세요.', dont_know: '잘 모르겠어요.' }, fr: { greet: 'Bonjour.', farewell: 'Au revoir.', thank: 'Merci.', yes: 'Oui.', no: 'Non.', repair: 'Vous pouvez répéter ?', dont_know: 'Je ne sais pas.' } };
  const tokens = (t: string): Token[] => t.split(/(\s+|[.,!?])/).filter(Boolean).map(text => (/^[\s.,!?]+$/.test(text) ? { text } : { text, lemma: text.toLowerCase() }));
  for (const lang of ['ko', 'fr'] as const) {
    const s: LanguageService = { lang, tokens, words: () => [], next: () => [],
      parse(t) { const hit = /안녕히|au revoir|bonne journée/i.test(t) ? 'farewell' : /안녕|bonjour|bonsoir|salut/i.test(t) ? 'greet' : /감사|고마|merci/i.test(t) ? 'thank' : null; return { acts: hit ? [{ act: hit }] : [], manner: { level: 'polite', courtesy: 0.2, warmth: 0.2 }, clarity: hit ? 1 : 0, slips: [], lost: hit ? [] : [t] }; },
      say(m) { const text = m.acts.map(a => LINES[lang][a.act] ?? `(${a.act})`).join(' ') || LINES[lang].repair; return { text, tokens: tokens(text), en: plain(m) }; },
      money: n => (lang === 'ko' ? `${n.toLocaleString('ko-KR')}원` : `${(n / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €`),
      clock(t) { const d = dateOf(t), mm = String(d.minute).padStart(2, '0'); return lang === 'ko' ? `${d.hour < 12 ? '오전' : '오후'} ${d.hour % 12 || 12}:${mm}` : `${d.hour} h ${mm}`; },
      date(t) { const d = dateOf(t, sim.city); return lang === 'ko' ? `${d.month}월 ${d.date}일 ${'월화수목금토일'[d.weekday]}요일` : `${['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'][d.weekday]} ${d.date === 1 ? '1er' : d.date} ${['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][d.month - 1]}`; } };
    reg.service(lang, s);
  }
  let talks: Talk[] = [], n = 0, lines = 0; const seen = new Map<string, number>();
  const current = (w: PersonId) => talks.find(t => t.people.includes(w)) ?? null;
  reg.service('talk', { current,
    open(people) { const t: Talk = { id: ++n, people, lines: [], opened: sim.now, state: {} }; talks.push(t); if (people.includes('p:player')) sim.pace('talk', RATE.talk); sim.bus.emit('talk.opened', { talk: t.id, people }); return t; },
    close(id) { const t = talks.find(x => x.id === id); if (!t) return; talks = talks.filter(x => x !== t); if (t.people.includes('p:player')) sim.pace('talk', null); sim.bus.emit('talk.closed', { talk: id, people: t.people }); },
    say(by, text, opt = {}) {
      const me = sim.person(by), t = current(by), to = opt.to ?? t?.people.filter(p => p !== by) ?? [], lang = sim.lang, other = to[0] ? sim.person(to[0]) : null, place = me.place ? sim.place(me.place) : null;
      const said = opt.meaning && !text ? lang.say(opt.meaning, { speaker: me, listener: other, speech: 'polite', now: sim.now, place, rng: sim.rng.fork(`line${lines}`) }) : { text, tokens: lang.tokens(text), en: '' };
      const heard = opt.meaning ?? lang.parse(text, { speaker: me, listener: other, place, before: t?.lines ?? [], now: sim.now, near: [] }), line: Utterance = { id: ++lines, at: sim.now, lang: lang.lang, by, to, place: me.place, text: said.text, tokens: said.tokens, en: said.en || plain(heard), meaning: heard };
      t?.lines.push(line); sim.bus.emit('talk.said', { talk: t?.id ?? null, line });
      if (by === 'p:player') for (const [who, r] of sim.hear(line, t)) { for (const m of r.say) this.say(who, '', { to: [by], meaning: m }); for (const a of r.do) sim.act(who, a); }
      return line;
    } });
  reg.service('words', { strength: l => clamp((seen.get(l) ?? 0) / 12), met(l, how) { seen.set(l, (seen.get(l) ?? 0) + (how === 'said' ? 3 : 1)); }, due: k => [...seen].sort((a, b) => a[1] - b[1]).slice(0, k).map(x => x[0]) });
  reg.system({ id: 'stub.talk', order: 600, save: () => ({ talks, n, lines }) as unknown as Json, load(d) { ({ talks, n, lines } = d as unknown as { talks: Talk[]; n: number; lines: number }); } });
  reg.system({ id: 'stub.words', order: 610, save: () => [...seen], load(d) { seen.clear(); for (const [k, v] of d as [string, number][]) seen.set(k, v); } });
}

function lives(reg: Registry): void {
  const { sim } = reg; let errands: Errand[] = [];
  const leave = (who: PersonId, why: 'quit' | 'fired' | 'ended') => { const p = sim.person(who); if (p.job) { sim.bus.emit('job.left', { who, place: p.job.place, why }); p.job = null; } };
  reg.service('work', { openings: () => [], leave, hire(who, o: Opening) { const p = sim.person(who); p.job = { ...o.job, since: sim.now }; sim.bus.emit('job.hired', { who, job: p.job }); }, onDuty: place => [...sim.people.values()].filter(p => p.place === place && p.job?.place === place).map(p => p.id) });
  reg.service('family', { stage: () => 'none', children: w => sim.service('society').bonds(w).filter(b => b.kind === 'parent').map(b => b.b), age: w => Math.floor((sim.now - sim.person(w).born) / (84 * DAY)) });
  reg.service('errands', { list: () => errands, add: e => void errands.push(e), focus: () => errands.find(e => e.state === 'open') ?? null });
  reg.system({ id: 'stub.errands', order: 800, save: () => errands as unknown as Json, load: d => void (errands = d as unknown as Errand[]) });
}

