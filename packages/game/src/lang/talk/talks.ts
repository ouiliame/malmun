import { clamp, dist, meaning as mean, plain, PLAYER, RATE, turn, type Act, type Action, type ActionResult, type ConceptId, type Doing, type HearContext, type Json, type Meaning, type Person, type PersonId, type Ref, type Registry, type Response, type SpeakContext, type Talk, type TalkService, type Token, type Utterance } from '../../core';
import type { makeLevel } from './level';
import { meant, phrase, type RepairKey } from './phrases';

/** Private to one talk, saved with it. */
interface Turns {
  /** Who is speaking, and until which tick. */
  floor: { by: PersonId; from: number; until: number } | null;
  queue: Out[];
  /** Real seconds since anybody spoke or the player touched a word. */
  quiet: number; nudged: number;
  /** Lines in a row that made no sense; how often the last line was repeated. */
  missed: number; again: number;
  slow: boolean; simple: boolean;
  /** "Do you mean …?" is open, waiting for yes or no. */
  guess: { who: PersonId; meaning: Meaning; text: string; tries: number } | null;
  /** What somebody was about to say when the player cut in. */
  unsaid: Utterance[];
  spoke: boolean; greeted: boolean; bye: PersonId[]; interrupted: boolean; cuts?: number; phone: boolean;
  point: ConceptId | null; before: [PersonId, Doing][];
}
type Out = { gap: number } & ({ line: Utterance } | { by: PersonId; action: Action } | { close: true });

const fresh = (): Turns => ({ floor: null, queue: [], quiet: 0, nudged: 0, missed: 0, again: 0, slow: false, simple: false, guess: null, unsaid: [], spoke: false, greeted: false, bye: [], interrupted: false, phone: false, point: null, before: [] });
const IDLE = new Set(['stand', 'walk', 'run', 'talk', 'listen', 'wait', 'bow', 'nod', 'shake', 'shrug', 'wave', 'point', 'lean']);
/** Acts that can be said over someone without taking the floor from them. */
const SMALL = new Set<Act['act']>(['yes', 'thank', 'greet', 'dont_know', 'apologize']);
const GESTURE: Record<'ko' | 'fr', Partial<Record<Act['act'], string>>> = {
  ko: { greet: 'bow', farewell: 'bow', thank: 'bow', apologize: 'bow', yes: 'nod', no: 'shake', dont_know: 'shrug', repair: 'lean', accept: 'nod', decline: 'shake', congratulate: 'clap' },
  fr: { greet: 'nod', farewell: 'wave', thank: 'nod', yes: 'nod', no: 'shake', dont_know: 'shrug', repair: 'lean', accept: 'nod', decline: 'shake', congratulate: 'clap' },
};

export function seconds(text: string, slow = false): number {
  const hangul = (text.match(/[가-힣]/g) ?? []).length, latin = (text.match(/[\p{Script=Latin}\d]/gu) ?? []).length;
  return Math.max(0.7, 0.35 + hangul / 5.4 + latin / 14) * (slow ? 1.7 : 1);
}

/** Steps an opinion climbs or falls by. A face changes when one is crossed, not at every kind word. */
const STEPS = [-0.5, -0.25, -0.08, 0.12, 0.28, 0.45, 0.65, 0.85], step = (like: number) => STEPS.filter(s => like >= s).length;

export function makeTalks(reg: Registry, level?: ReturnType<typeof makeLevel>) {
  const { sim } = reg; let talks: Talk[] = [], turns: [number, Turns][] = [], ids = 0, lines = 0;
  const paced = () => sim.settings.turns === 'paced' && !sim.skipping;
  const of = (id: number) => { let t = turns.find(x => x[0] === id); if (!t) turns.push((t = [id, fresh()])); return t[1]; };
  const current = (who: PersonId) => talks.find(t => t.people.includes(who)) ?? null;
  const speech = (by: PersonId, to?: PersonId) => (to ? sim.service('mind').opinion(by, to).speech : 'polite');
  const placeOf = (p: Person) => (p.place ? sim.place(p.place) : null);

  function near(p: Person, t: Turns | null): ConceptId[] {
    const place = placeOf(p), list: ConceptId[] = []; if (t?.point) list.push(t.point);
    for (const id of place?.sells ?? []) { const c = sim.itemTypes.get(id)?.concept; if (c) list.push(c); }
    for (const i of sim.carried(p.id)) { const c = sim.itemTypes.get(i.type)?.concept; if (c) list.push(c); }
    for (const s of place?.staff ?? []) list.push(s.role);
    return [...new Set(list)];
  }
  const hearing = (speaker: Person, listener: Person | null, talk: Talk | null): HearContext => ({ speaker, listener, place: placeOf(speaker), before: talk?.lines ?? [], now: sim.now, near: near(speaker, talk ? of(talk.id) : null) });
  function speaking(speaker: Person, listener: Person | null, simple?: boolean): SpeakContext {
    const learner = listener?.id === PLAYER && (listener.speaks[sim.plan.lang] ?? 0) < 0.35 && speaker.temper.warm > 0.35;
    return { speaker, listener, speech: speech(speaker.id, listener?.id), now: sim.now, place: speaker.id === PLAYER ? null : placeOf(speaker), rng: sim.rng.fork(`line${lines}`), simple: simple || learner || undefined };
  }
  function utter(by: PersonId, to: PersonId[], text: string, m: Meaning, tokens: Token[], en: string): Utterance {
    return { id: ++lines, at: sim.now, lang: sim.plan.lang, by, to, place: sim.person(by).place, text, tokens, en, meaning: m };
  }
  /** A line in the city's language made from a meaning. */
  function compose(by: PersonId, to: PersonId[], m: Meaning, simple?: boolean): Utterance {
    const s = sim.lang.say(m, speaking(sim.person(by), to[0] ? sim.person(to[0]) : null, simple)); return utter(by, to, s.text, m, s.tokens, s.en || plain(m));
  }
  /** A ready line for repairing talk. */
  function ready(by: PersonId, to: PersonId[], key: RepairKey, act: Act, fill = '', fillEn = fill): Utterance {
    const f = phrase(sim.plan.lang, key, sim.person(by), speech(by, to[0]) === 'casual', fill, fillEn); return utter(by, to, f.text, mean(act), sim.lang.tokens(f.text), f.en);
  }

  /** The language module's way of saying it has no words for something is no translation. */
  const vague = (en: string) => /^(Well…|Oh, you know…)$/.test(en);
  // ---------- delivering ----------
  function gesture(line: Utterance): void {
    const p = sim.person(line.by), g = line.meaning.acts.map(a => GESTURE[sim.plan.lang][a.act]).find(Boolean); if (line.by === PLAYER && !g) return;
    if (IDLE.has(p.doing.act)) p.doing = { act: g ?? 'talk', since: sim.now, with: line.to };
    for (const id of line.to) { const q = sim.person(id); if (q.doing.act === 'talk') q.doing = { act: 'listen', since: sim.now, with: [line.by] }; }
  }
  function deliver(talk: Talk | null, line: Utterance): void {
    line.at = sim.now; const t = talk && of(talk.id);
    if (talk && t) { talk.lines.push(line); if (talk.lines.length > 60) talk.lines.splice(0, talk.lines.length - 60); const s = seconds(line.text, t.slow && line.by !== PLAYER); t.floor = { by: line.by, from: sim.tick, until: sim.tick + Math.round((line.by === PLAYER ? 0.3 : s) * 20) }; t.quiet = 0; if (line.by !== PLAYER) t.nudged = 0; gesture(line); sim.bus.emit('talk.turn', { talk: talk.id, by: line.by, line: line.id, seconds: s, slow: t.slow }); if (line.meaning.acts.some(a => a.act === 'farewell') && !t.bye.includes(line.by)) t.bye.push(line.by); }
    sim.bus.emit('talk.said', { talk: talk?.id ?? null, line });
  }
  function carry(talk: Talk | null, o: Out): void { if ('line' in o) deliver(talk, o.line); else if ('action' in o) sim.act(o.by, o.action); else if (talk) close(talk.id); }
  function put(talk: Talk | null, list: Out[]): void { if (talk && paced()) of(talk.id).queue.push(...list); else for (const o of list) carry(talk, o); }

  // ---------- opening and closing ----------
  function open(people: PersonId[]): Talk {
    const same = talks.find(t => t.people.length === people.length && people.every(p => t.people.includes(p))); if (same) return same;
    for (const p of people) { const c = current(p); if (c) close(c.id); }
    const talk: Talk = { id: ++ids, people: [...people], lines: [], opened: sim.now, state: {} }, t = of(talk.id); talks.push(talk);
    for (const id of people) { const p = sim.person(id); if (sim.service('move').isMoving(id)) sim.service('move').stop(id); t.before.push([id, p.doing]); if (IDLE.has(p.doing.act)) p.doing = { act: 'listen', since: sim.now, with: people.filter(q => q !== id) }; }
    if (people.includes(PLAYER)) sim.pace('talk', RATE.talk);
    sim.bus.emit('talk.opened', { talk: talk.id, people: talk.people }); return talk;
  }
  function close(id: number): void {
    const talk = talks.find(t => t.id === id); if (!talk) return; const t = of(id), rest = t.queue; t.queue = [];
    // Whatever was agreed still happens; words not yet spoken don't.
    for (const o of rest) if ('action' in o) sim.act(o.by, o.action);
    talks = talks.filter(x => x !== talk); turns = turns.filter(x => x[0] !== id);
    for (const [who, was] of t.before) { const p = sim.people.get(who); if (p && IDLE.has(p.doing.act) && !sim.service('move').isMoving(who)) p.doing = was.act === 'walk' || was.act === 'run' || IDLE.has(was.act) ? { act: 'stand', since: sim.now } : was; }
    if (talk.people.includes(PLAYER)) sim.pace('talk', null);
    sim.bus.emit('talk.closed', { talk: id, people: talk.people });
  }

  // ---------- pointing ----------
  /** "This one, please" with a finger on the bread is an order for the bread. */
  function aim(m: Meaning, what: ConceptId): Meaning {
    const thing: Ref = { ref: 'kind', concept: what, near: 'here' }, vague = (r: Ref) => r.ref === 'unknown' || (r.ref === 'kind' && !!r.near && !/^(food|drink)\./.test(r.concept));
    const fix = (x: unknown): unknown => Array.isArray(x) ? x.map(fix) : x && typeof x === 'object' ? ('ref' in x && vague(x as Ref) ? thing : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fix(v)]))) : x;
    const acts = (fix(m.acts) as Act[]).map(a => ((a.act === 'ask_price' || a.act === 'haggle') && !a.what ? { ...a, what: thing } : a.act === 'order' && !a.lines.length ? { ...a, lines: [{ what: thing, qty: { n: 1 }, mods: [] }] } : a));
    if (acts.some(a => a.act === 'request' || a.act === 'order' || a.act === 'ask_price' || a.act === 'haggle' || a.act === 'ask' || a.act === 'give' || a.act === 'compliment')) return { ...m, acts, clarity: Math.max(m.clarity, 0.8) };
    // A finger and "please", a number or a grunt: still an order, if a blunt one.
    return m.clarity < 0.35 || !acts.length || acts.every(a => a.act === 'greet' || a.act === 'call') ? { ...m, acts: [...acts, { act: 'order', lines: [{ what: thing, qty: { n: 1 }, mods: [] }] }], clarity: 0.8, manner: { ...m.manner, courtesy: Math.min(m.manner.courtesy, 0) } } : { ...m, acts };
  }

  /** "Four, please" after talking about croissants means croissants. */
  function recall(m: Meaning, talk: Talk): Meaning {
    const empty = (r?: Ref) => !r || r.ref === 'unknown' || (r.ref === 'kind' && r.concept === 'item.thing'); let what: ConceptId | null = null;
    const vague = (a: Act) => (a.act === 'order' && a.lines.some(l => empty(l.what))) || (a.act === 'ask_price' && empty(a.what)) || (a.act === 'tell' && a.prop.pred === 'act.want' && !!a.prop.amount && empty(a.prop.what)); if (!m.acts.some(vague)) return m;
    const goods = (r?: Ref) => { if (!what && r?.ref === 'kind' && /^(food|drink|item)\./.test(r.concept) && !/^item\.(bank_card|card|cash|money|table|menu)$/.test(r.concept) && !empty(r)) what = r.concept; };
    for (const l of [...talk.lines].reverse()) { if (what) break; for (const a of [...l.meaning.acts].reverse()) { if (a.act === 'order') a.lines.forEach(x => goods(x.what)); else if (a.act === 'ask_price' || a.act === 'haggle' || a.act === 'compliment') goods(a.what); else if (a.act === 'tell' || a.act === 'ask' || a.act === 'offer') { goods(a.prop.what); goods(a.prop.who); } } }
    if (!what) return m; const it: Ref = { ref: 'kind', concept: what };
    return { ...m, acts: m.acts.map((a): Act => (!vague(a) ? a : a.act === 'order' ? { ...a, lines: a.lines.map(l => (empty(l.what) ? { ...l, what: it } : l)) } : a.act === 'ask_price' ? { ...a, what: it } : a.act === 'tell' ? { act: 'order', lines: [{ what: it, qty: a.prop.amount!, mods: [] }] } : a)) };
  }

  // ---------- answering ----------
  const nothing = (r: Response) => !r.do.length && r.say.every(m => m.acts.every(a => a.act === 'dont_know' || (a.act === 'repair' && a.want === 'repeat')));
  /** What one listener makes of a line, before the city's people are asked about its meaning. Null: it was understood. */
  function misheard(talk: Talk, t: Turns, who: Person, line: Utterance): Out[] | null {
    const m = line.meaning, to = [line.by], say = (key: RepairKey, act: Act, fill?: string, en?: string): Out => ({ gap: 0.7, line: ready(who.id, to, key, act, fill, en) });
    if (t.guess && t.guess.who === who.id) {
      const g = t.guess, first = m.acts.find(a => a.act === 'yes' || a.act === 'accept' || a.act === 'no' || a.act === 'decline'); t.guess = null;
      if (first?.act === 'yes' || first?.act === 'accept') { line.meaning = { ...g.meaning, clarity: 1 }; t.missed = 0; return null; }
      if (first && m.acts.length === 1) return [say('not_that', { act: 'repair', want: 'repeat' })];
    }
    if (m.acts.length && m.clarity >= 0.6) { t.missed = 0; return null; }
    if (m.acts.length && m.clarity >= 0.35 && !m.lost.length) { t.missed = 0; return null; }
    if (m.acts.length && m.clarity >= 0.2 && !(m.lost.length && JSON.stringify(m.acts).includes('"unknown"'))) {
      const said = sim.lang.say(m, { ...speaking(sim.person(line.by), who), rng: sim.rng.fork('guess') }); if (said.text && !said.text.startsWith('(')) { t.guess = { who: who.id, meaning: m, text: said.text, tries: 1 }; t.missed++; return [say('guess', { act: 'repair', want: 'correct', of: said.text }, said.text, said.en)]; }
    }
    t.missed++; t.simple = true; const patience = 3 + (who.temper.calm > 0 ? 1 : 0) + (who.temper.warm > 0 ? 1 : 0) + (sim.service('mind').opinion(who.id, line.by).like > 0.3 ? 2 : 0);
    if (t.missed > patience) { sim.service('mind').sway(who.id, line.by, { like: -0.03 }, 'act.misunderstand'); return [say('give_up', { act: 'farewell' }), { gap: 1.2, close: true }]; }
    // Quoting an unknown word back tells the player which one to mend.
    const word = m.lost.find(w => w.trim().length > 1 && !/[.,!?…]/.test(w) && w.trim().split(/\s+/).length < 3);
    if (word && m.lost.length <= 2 && t.missed < 3) return [say('word', { act: 'repair', want: 'meaning', of: word.trim() }, word.trim())];
    const goods = (placeOf(who)?.sells.length ?? 0) > 0;
    return [say(t.missed === 1 ? 'what' : t.missed >= 3 && goods ? 'show' : 'lost', { act: 'repair', want: t.missed === 1 ? 'repeat' : 'slower' })];
  }
  /** Everyone addressed answers; if several could, those with nothing to say keep quiet. */
  function answer(talk: Talk | null, line: Utterance): Out[] {
    const out: Out[] = [], t = talk && of(talk.id), understood: PersonId[] = [], like = new Map(line.to.map(id => [id, sim.service('mind').opinion(id, line.by).like]));
    if (talk && t) for (const id of line.to) { const r = misheard(talk, t, sim.person(id), line); if (r) { if (!out.length) out.push(...r); } else understood.push(id); } else understood.push(...line.to);
    if (understood.length) {
      const all = [...sim.hear({ ...line, to: understood }, talk)], able = all.filter(([, r]) => !nothing(r)), speak = able.length ? able : all.slice(0, 1);
      for (const [who, r] of speak) {
        const p = sim.person(who), seen = new Set<string>(), think = 0.35 + 0.35 * clamp((p.temper.calm + 1) / 2) + (line.meaning.clarity < 0.6 ? 0.5 : 0); let first = true;
        if (t && !t.spoke && sim.plan.lang === 'fr' && !line.meaning.acts.some(a => a.act === 'greet' || a.act === 'call' || a.act === 'help_me') && sim.service('mind').opinion(who, line.by).like < 0.4 && !t.greeted && !t.phone) {
          // In France a request comes after bonjour. Without it you get one anyway, pointedly.
          out.push({ gap: 0.5, line: ready(who, [line.by], 'bonjour', { act: 'greet' }) }); sim.service('mind').sway(who, line.by, { like: -0.03, respect: -0.03 }, 'act.greet'); first = false;
        }
        const told = !!talk?.lines.some(l => l.by === who && l.meaning.acts.some(a => a.act === 'introduce' && a.who.ref === 'me'));
        const asked = [...line.meaning.acts].reverse().find(a => !/^(greet|call|yes|no|thank|apologize)$/.test(a.act)) ?? line.meaning.acts.at(-1);
        for (const s of r.say) { const kept = s.acts.filter(a => !(told && a.act === 'introduce' && a.who.ref === 'me')), m: Meaning = { ...s, ...(kept.length ? { acts: kept } : {}), ...(s.aloud || s.answers || !asked ? {} : { answers: asked }) }, u = compose(who, [line.by], m, t?.simple); if (seen.has(u.text)) continue; seen.add(u.text); out.push({ gap: first ? think : 0.25, line: u }); first = false; }
        for (const action of r.do) out.push({ gap: first ? think : 0.1, by: who, action });
        // Somebody who has known you a while notices that you speak better than you did.
        if (level && line.by === PLAYER && !t?.phone && r.say.length && p.temper.warm > -0.3 && sim.service('mind').opinion(who, PLAYER).known > 0.25 && line.meaning.clarity > 0.8 && !line.meaning.acts.some(a => a.act === 'farewell' || a.act === 'insult') && level.praise()) out.push({ gap: 0.6, line: ready(who, [line.by], 'better', { act: 'compliment', what: { ref: 'you' } }) });
      }
    }
    if (t) { t.spoke = true; if (line.meaning.acts.some(a => a.act === 'greet')) t.greeted = true; }
    for (const id of line.to) { const was = like.get(id) ?? 0, now = sim.service('mind').opinion(id, line.by).like, delta = now - was; if (Math.abs(delta) > 0.09 || (step(now) !== step(was) && Math.abs(delta) > 0.004)) sim.bus.emit('talk.felt', { talk: talk?.id ?? null, who: id, about: line.by, delta }); }
    return out;
  }

  const talk: TalkService = {
    current, open, close,
    say(by, text, opt = {}) {
      const c = current(by), to = opt.to ?? c?.people.filter(p => p !== by) ?? [], mine = c && to.every(p => c.people.includes(p)) ? c : null, me = sim.person(by), other = to[0] ? sim.person(to[0]) : null, t = mine && of(mine.id);
      if (by !== PLAYER) {
        let u: Utterance; if (opt.meaning && !text) u = compose(by, to, opt.meaning, t?.simple); else { const m = opt.meaning ?? sim.lang.parse(text, hearing(me, other, mine)); const own = opt.meaning?.aloud?.en !== undefined ? opt.meaning.aloud.en : m.clarity > 0.75 && !m.lost.length ? sim.lang.say(m, speaking(me, other)).en : ''; u = utter(by, to, text, m, sim.lang.tokens(text), vague(own) ? '' : own); }
        if (t && paced() && (t.queue.length || (t.floor && t.floor.until > sim.tick))) t.queue.push({ gap: 0.3, line: u }); else deliver(mine, u); return u;
      }
      let m = opt.meaning ?? sim.lang.parse(text, hearing(me, other, mine)); if (opt.spoken) m = { ...m, manner: { ...m.manner, spoken: true } };
      let own = m; if (t?.point) { own = m = aim(m, t.point); t.point = null; } else if (mine) { m = recall(m, mine); if (m.acts.some(a => a.act === 'order')) own = m; }
      const owes = !!me.place && (() => { try { return !!sim.service('trade').bill(PLAYER, me.place!)?.total; } catch { return false; } })(), clear = m.clarity > 0.35 || !m.lost.length;
      const said = opt.meaning && !text ? sim.lang.say(m, speaking(me, other)) : { text, tokens: sim.lang.tokens(text), en: meant(text, sim.plan.lang, owes) ?? (m.acts.length && clear ? sim.lang.say(own, speaking(me, other)).en || plain(own) : '') }, line = utter(by, to, said.text, m, said.tokens, said.en);
      if (mine && t && paced()) cutIn(mine, t, line);
      deliver(mine, line); if (line.to.length) put(mine, answer(mine, line));
      if (t && mine) { const bye = line.meaning.acts.some(a => a.act === 'farewell'); if (bye) { const answered = t.queue.some(o => 'line' in o && o.line.meaning.acts.some(a => a.act === 'farewell')) || t.bye.length > 1; if (!answered && paced()) t.queue.push({ gap: 0.5, line: ready(to[0], [by], 'bye', { act: 'farewell' }) }); put(mine, [{ gap: 0.9, close: true }]); } }
      return line;
    },
  };
  /** The player speaks while someone else is speaking or about to. */
  function cutIn(c: Talk, t: Turns, line: Utterance): void {
    const waiting = t.queue.filter((o): o is Out & { line: Utterance } => 'line' in o), f = t.floor, left = f && f.by !== line.by && f.until > sim.tick ? (f.until - sim.tick) / Math.max(1, f.until - f.from) : 0;
    if (!waiting.length && left < 0.5) { t.floor = null; return; }
    if (line.meaning.acts.length && line.meaning.acts.every(a => SMALL.has(a.act))) return;
    const act = line.meaning.acts[0]?.act, who = waiting[0]?.line.by ?? f!.by; t.unsaid = [...t.unsaid, ...waiting.map(o => o.line)].slice(-4); t.floor = null;
    const doing = t.queue; t.queue = []; for (const o of doing) if ('action' in o) sim.act(o.by, o.action);
    if (act === 'repair' || act === 'apologize' || act === 'help_me') return;
    t.cuts = (t.cuts ?? 0) + 1; /* Once is eagerness. */ if (t.cuts > 1 && !t.interrupted && sim.person(who).temper.formal > -0.3) { t.interrupted = true; sim.service('mind').sway(who, line.by, { like: -0.015, respect: -0.02 }, 'act.interrupt'); sim.bus.emit('talk.felt', { talk: c.id, who, about: line.by, delta: -0.015 }); }
  }

  // ---------- "sorry?" said by the player ----------
  reg.reaction('repair', 40, h => {
    if (!h.talk || h.from.id !== PLAYER) return null; const t = of(h.talk.id), who = h.who.id, me = [h.from.id], c = h.talk, back = h.act;
    const theirs = c.lines.filter(l => l.by === who && !l.meaning.acts.every(a => a.act === 'repair')), last = t.unsaid[0] ?? theirs.at(-1), out: Out[] = [], say = (u: Utterance) => void out.push({ gap: out.length ? 0.3 : 0.5, line: u });
    const again = (simple: boolean) => { const all = t.unsaid.length ? t.unsaid : last ? [last] : []; for (const l of all) { const plainer = simple && l.meaning.acts.length ? compose(who, me, l.meaning, true) : null; say(plainer && !plainer.text.startsWith('(') ? plainer : utter(who, me, l.text, l.meaning, l.tokens, l.en)); } t.unsaid = []; };
    if (back.want === 'correct') { const mine = c.lines.filter(l => l.by === h.from.id && l.id !== h.line.id && !l.meaning.acts.every(a => a.act === 'repair')).at(-1); if (!mine) return null; const good = mine.meaning.acts.length ? sim.lang.say(mine.meaning, { ...speaking(h.from, h.who), rng: sim.rng.fork('recast') }) : null; if (good && mine.meaning.slips.length) say(ready(who, me, 'recast', { act: 'repair', want: 'correct', of: good.text }, good.text, good.en)); else if (good) say(ready(who, me, 'fine', { act: 'yes' })); else say(ready(who, me, 'lost', { act: 'repair', want: 'slower' })); }
    else if (!last) say(ready(who, me, 'nothing', { act: 'dont_know' }));
    else if (back.want === 'meaning' && back.of) { const w = sim.lang.tokens(back.of).find(k => k.lemma); if (w?.lemma) explained.add(w.lemma); say(ready(who, me, 'mean', { act: 'repair', want: 'meaning', of: back.of }, back.of)); out.push({ gap: 0.1, by: who, action: { do: 'gesture', what: 'point', to: h.from.id } }); }
    else if (back.want === 'english') {
      if ((h.who.speaks.en ?? 0) >= 0.4 && last.en) say(utter(who, me, last.en, last.meaning, [{ text: last.en }], last.en)); else { say(ready(who, me, 'no_english', { act: 'no' })); t.slow = t.simple = true; again(true); }
    } else if (back.want === 'slower') { t.slow = true; say(ready(who, me, 'slow', { act: 'yes' })); again(false); }
    // First the same words, then plainer and slower ones, then with the hands.
    else { t.again++; if (t.again > 1) t.simple = t.slow = true; again(t.again > 1); if (t.again > 2) { for (const l of last.tokens) if (l.lemma) explained.add(l.lemma); out.push({ gap: 0.1, by: who, action: { do: 'gesture', what: 'point', to: h.from.id } }); } }
    put(c, out); return { say: [], do: [] };
  });
  const explained = new Set<string>();

  // ---------- as time passes ----------
  reg.system({ id: 'talk', order: 600,
    step(s) {
      for (const c of [...talks]) {
        const t = of(c.id), withPlayer = c.people.includes(PLAYER); if (sim.skipping && withPlayer) { close(c.id); continue; }
        // Turn to whoever is speaking, stay put, and stop when people have drifted apart.
        const [a] = c.people, pa = sim.people.get(a); let gone = !pa || !!pa.died;
        for (const id of c.people) {
          const p = sim.people.get(id); if (!p || p.died) { gone = true; continue; } if (t.phone) continue;
          const at = sim.people.get(t.floor && t.floor.by !== id ? t.floor.by : c.people.find(q => q !== id) ?? id); if (!at) continue;
          if (id !== PLAYER && sim.service('move').isMoving(id)) sim.service('move').stop(id);
          if (at !== p && IDLE.has(p.doing.act)) p.pose.yaw += turn(p.pose.yaw, Math.atan2(at.pose.x - p.pose.x, at.pose.z - p.pose.z)) * Math.min(1, s.dt * 7);
          if (IDLE.has(p.doing.act) && p.doing.act !== 'talk' && p.doing.act !== 'listen' && sim.now - p.doing.since > 1.6) p.doing = { act: t.floor?.by === id ? 'talk' : 'listen', since: sim.now, with: c.people.filter(q => q !== id) };
          if (id !== a && pa && dist(p.pose, pa.pose) > 7 && c.lines.length) gone = true;
        }
        if (gone) { close(c.id); continue; }
        if (t.floor && sim.tick < t.floor.until) continue;
        if (t.queue.length) { const o = t.queue[0], since = t.floor?.until ?? sim.tick; if (!t.floor) t.floor = { by: c.people[0], from: sim.tick, until: sim.tick }; if (sim.tick - since >= o.gap * 20 || !paced()) { t.queue.shift(); carry(c, o); if (!('line' in o) && t.floor) t.floor.until = sim.tick; } continue; }
        t.quiet += s.dt; if (t.quiet > 6) t.unsaid = [];
        if (!withPlayer) { if (t.quiet > 20) close(c.id); continue; }
        if (paced()) silence(c, t);
      }
    },
    save: () => ({ talks, turns, ids, lines, explained: [...explained] }) as unknown as Json,
    load(d) { const s = d as unknown as { talks: Talk[]; turns: typeof turns; ids: number; lines: number; explained: string[] }; ({ talks, turns, ids, lines } = s); explained.clear(); for (const w of s.explained) explained.add(w); if (talks.some(t => t.people.includes(PLAYER))) sim.pace('talk', RATE.talk); },
  });
  function silence(c: Talk, t: Turns): void {
    const who = c.people.find(p => p !== PLAYER); if (!who) return; const p = sim.person(who), staff = !!p.job && p.job.place === p.place, waits = 9 + (p.temper.calm + 1) * 3, say = (k: RepairKey, act: Act) => deliver(c, ready(who, [PLAYER], k, act));
    if (t.quiet > waits && t.nudged === 0 && !c.lines.length) { say(staff ? 'help' : 'yes', { act: 'repair', want: 'repeat' }); t.nudged = 1; }
    else if (t.quiet > waits * 1.6 && t.nudged === 0) { if (p.temper.warm > -0.2) say('time', { act: 'comfort' }); t.quiet = 0; t.nudged = 1; }
    else if (t.quiet > waits * 3.2 && t.nudged > 0) { say(staff ? 'call_me' : 'off', { act: 'farewell' }); t.queue.push({ gap: 0.8, close: true }); t.nudged = 9; }
  }

  return {
    talk, of, hearing, speaking, explained, near, paced,
    approach(who: PersonId): ActionResult {
      const p = sim.people.get(who); if (!p || p.died) return { ok: false, why: 'no_person' }; if (dist(p.pose, sim.player.pose) > 4.5) return { ok: false, why: 'too_far' }; if (p.doing.act === 'sleep') return { ok: false, why: 'asleep' };
      const c = open([PLAYER, who]); if (p.job && p.job.place === p.place && !c.lines.length) put(c, [{ gap: 0.5, line: ready(who, [PLAYER], 'bonjour', { act: 'greet' }) }]); return { ok: true };
    },
    call(who: PersonId, text: string): ActionResult {
      const p = sim.people.get(who); if (!p || p.died) return { ok: false, why: 'no_person' }; if (sim.service('mind').opinion(who, PLAYER).known < 0.1) return { ok: false, why: 'no_number' }; if (p.doing.act === 'sleep' || current(who)) return { ok: false, why: 'no_answer' };
      const c = open([PLAYER, who]), t = of(c.id); t.phone = true; if (text) talk.say(PLAYER, text); else put(c, [{ gap: 1.4, line: ready(who, [PLAYER], 'yes', { act: 'greet' }) }]); return { ok: true };
    },
    leave(): void {
      const c = current(PLAYER); if (!c) return; const t = of(c.id), who = c.people.find(p => p !== PLAYER)!;
      if (!t.bye.length && t.spoke && c.lines.some(l => l.by === who) && /* Setting off together is not leaving. */ !c.lines.slice(-3).some(l => l.by === who && l.meaning.acts.some(a => a.act === 'farewell' || (a.act === 'offer' && a.prop.pred === 'act.guide')))) { sim.service('mind').sway(who, PLAYER, { like: -0.02, respect: -0.02 }, 'act.leave'); const u = ready(who, [PLAYER], 'just_left', { act: 'farewell' }); close(c.id); deliver(null, u); sim.bus.emit('talk.felt', { talk: null, who, about: PLAYER, delta: -0.02 }); } else close(c.id);
    },
    thinking(): void { const c = current(PLAYER); if (c) { const t = of(c.id); t.quiet = Math.min(t.quiet, 4); } },
    hurry(): void { const c = current(PLAYER); if (!c) return; const t = of(c.id); if (t.floor && t.floor.by !== PLAYER) t.floor.until = Math.min(t.floor.until, sim.tick); if (t.queue[0]) t.queue[0].gap = 0; },
    point(what: ConceptId | null): void { const c = current(PLAYER); if (!c) return; of(c.id).point = what; if (what) sim.act(PLAYER, { do: 'gesture', what: 'point' }); },
    pointed(): ConceptId | null { const c = current(PLAYER); return c ? of(c.id).point : null; },
  };
}
