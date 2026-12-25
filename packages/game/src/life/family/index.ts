import { defineModule, dist, MINUTE, PLAYER, type ActKind, type Concept, type ConceptId, type Heard, type Json, type Offer, type Person } from '../../core';
import type { Chore } from './contract';
import { ageAt } from './heart';
import { COUPLE, fresh, Life, type State } from './life';
import { Children } from './child';

const CONCEPTS: Concept[] = ([
  ['family.mother', 'mother'], ['family.father', 'father'], ['family.parent', 'parent'], ['family.child', 'child'], ['family.daughter', 'daughter'], ['family.son', 'son'], ['family.baby', 'baby'], ['family.wife', 'wife'], ['family.husband', 'husband'], ['family.partner', 'partner'], ['family.sibling', 'brother or sister'], ['family.grandparent', 'grandparent'],
  ['act.live_together', 'live together'], ['act.adopt', 'adopt'], ['act.wash_dishes', 'wash the dishes'], ['act.do_laundry', 'do the laundry'], ['act.clean', 'clean'], ['act.forget', 'forget'], ['act.be_late', 'be late'], ['act.play', 'play'], ['act.read', 'read'], ['act.carry', 'carry, hold'], ['act.court', 'court'],
  ['item.dishes', 'dishes'], ['item.laundry', 'laundry'], ['item.rubbish', 'rubbish'], ['item.floor', 'floor'], ['event.birthday', 'birthday'], ['event.wedding', 'wedding'], ['event.funeral', 'funeral'], ['event.anniversary', 'anniversary'], ['event.date', 'a date'], ['event.holiday', 'holiday'],
] as [ConceptId, string][]).map(([id, en]) => ({ id, en }));
const CHORES: Record<Chore, [ko: string, fr: string, en: string, use: string, minutes: number]> = { dishes: ['설거지하기', 'Faire la vaisselle', 'Wash the dishes', 'wash', 20], floor: ['청소하기', 'Faire le ménage', 'Clean the floor', 'store', 25], laundry: ['빨래하기', 'Faire la lessive', 'Do the laundry', 'wash', 35], rubbish: ['쓰레기 버리기', 'Descendre la poubelle', 'Take out the rubbish', 'store', 10] };
const TOUCH = new Set(['hug', 'kiss', 'hold_hands']);

/** Home, love and family. Runs headless. Others ask sim.service('family') and sim.service('home'). */
export default defineModule({ id: 'family', setup(reg) {
  const { sim } = reg, f = new Life(reg, sim.rng.fork('family')), kids = new Children(f); reg.concepts(CONCEPTS);
  reg.service('family', {
    stage(a, b) { const other = a === PLAYER ? b : b === PLAYER ? a : null; if (other) return f.s.ties[other]?.stage ?? 'none'; const k = f.society.bonds(a).filter(x => x.b === b).map(x => x.kind); return k.includes('spouse') ? 'married' : k.includes('partner') ? 'dating' : k.includes('ex') ? 'apart' : k.includes('friend') ? 'friends' : k.length ? 'acquainted' : 'none'; },
    children: w => f.society.bonds(w).filter(b => b.kind === 'parent').map(b => b.b), age: w => Math.floor(ageAt(sim.person(w), sim.now)),
  });
  reg.service('home', { tie: w => f.s.ties[w] ?? null, ties: () => f.ties(), plans: w => f.plans(w), meeting: w => f.meeting(w), arrange: (w, x) => f.arrange(w, x), clash: t => f.clash(t), notes: w => f.notes(w), related: w => f.related(w), expected: w => f.expected(w), child: w => f.s.children[w] ?? null, home: () => f.s.home, book: () => f.s.book, expecting: () => f.s.expecting && { due: f.s.expecting.due, parents: f.s.expecting.parents, adoption: f.s.expecting.adoption }, standing: w => f.standing(w), relation: w => f.relation(w), waitingOn: () => f.s.pending });
  reg.system({ id: 'family', order: 700, minute(now) { f.minute(now); kids.minute(now); }, hour: now => f.hour(now), day(now) { f.day(now); kids.day(now); },
    save: () => ({ ...f.s, rng: f.rng.state }) as unknown as Json, load(d) { const { rng, ...s } = d as unknown as State & { rng: number[] }; f.s = { ...fresh(), ...s }; f.rng.state = rng; } });

  // Speech. Ranks: 90 an answer somebody waits for, 80 a child, 60 matters of the heart, 40 what may also be trade.
  const any = (h: unknown) => h as Heard; // read as speech in general
  const mine = <K extends ActKind>(kind: K, rank: number, fn: (h: Heard<K>) => ReturnType<Life['answer']>) => reg.reaction(kind, rank, h => (h.from.id === PLAYER ? fn(h) : null));
  for (const k of ['yes', 'no', 'accept', 'decline', 'tell', 'dont_know', 'introduce', 'compliment', 'thank', 'promise', 'love', 'request', 'offer', 'invite', 'ask', 'call', 'flirt'] as const) mine(k, 90, h => f.answer(any(h)));
  for (const k of ['greet', 'yes', 'no', 'accept', 'decline', 'tell', 'ask', 'comfort', 'love', 'apologize', 'compliment', 'insult', 'invite', 'offer', 'request', 'forbid', 'thank', 'call', 'tease', 'joke', 'congratulate'] as const) mine(k, 80, h => kids.answer(any(h)));
  mine('ask_out', 60, h => f.askOut(h)); mine('flirt', 60, h => f.flirt(h)); mine('love', 60, h => f.love(h)); mine('propose', 60, h => f.propose(h)); mine('break_up', 60, h => f.breakUp(h)); mine('apologize', 60, h => f.apologize(h)); mine('invite', 40, h => f.want(any(h), h.act.prop) ?? f.invite(h));
  mine('request', 40, h => f.want(any(h), h.act.prop)); mine('offer', 40, h => f.want(any(h), h.act.prop)); mine('tell', 40, h => { const p = h.act.prop; /* "I can’t come" calls off what was agreed. */ if (p.not && p.mode === 'can' && /^act\.(come|go|meet|see)$/.test(p.pred) && (!p.who || p.who.ref === 'me' || p.who.ref === 'us') && (!p.where || (p.where.ref === 'place' && p.where.id === f.meeting(h.who.id)?.place))) return f.cancel(any(h)); return p.mode === 'want' || p.mode === 'like' ? f.want(any(h), p) : null; }); mine('ask', 40, h => (h.act.prop.mode && h.act.prop.who?.ref !== 'me' && !h.act.seek ? f.want(any(h), h.act.prop) : null)); mine('cancel', 40, h => f.cancel(any(h)));

  reg.on('talk.said', ({ line }) => {
    kids.hear(line); if (line.by !== PLAYER) { if (line.to.includes(PLAYER)) f.tie(line.by).lastSeen = sim.now; return; } const m = line.meaning, insult = m.acts.some(a => a.act === 'insult') || m.manner.courtesy < -0.6;
    for (const id of line.to) { const t = f.tie(id), p = f.plans(id).find(p => p.state === 'on'); t.lastSeen = sim.now; if (t.stage === 'none' && m.acts.length && f.mind.opinion(id, PLAYER).known > 0.04) f.stage(t, 'acquainted'); if (p) p.lines++; if (insult && !f.s.children[id] && (COUPLE.includes(t.stage) || t.stage === 'friends' || t.livesWith)) f.hurt(id, 'words'); if (p?.kind === 'parents' && id !== p.host && m.manner.level === 'casual' && m.acts.length) { p.slights++; if (p.slights === 1) f.wish({ who: id, key: 'elder_banmal', fill: {}, act: { act: 'complain', prop: { pred: 'act.speak_casually', who: { ref: 'you' } } }, until: sim.now + 10 * MINUTE }); } }
  });
  reg.on('action.done', d => { if (d.by === PLAYER && d.action.do === 'give' && d.result.ok) f.gift(d.action.to, d.action.item); });
  reg.on('mind.broke', d => { if (d.pledge.by === PLAYER && d.pledge.kind === 'do') f.hurt(d.pledge.to, 'promise'); }); reg.on('mind.kept', d => { if (d.pledge.by === PLAYER) { const t = f.s.ties[d.pledge.to]; if (t) f.mend(t, 'promise', 0.4); } });
  reg.on('life.died', d => f.died(d.who)); reg.on('town.gathering', g => f.gathering(g));

  // Lines written here carry their own English.
  reg.action('say', (by, a, next) => { const en = by.id === PLAYER ? null : f.takeEnglish(by.id, a.text); if (en === null) return next(); const u = sim.service('talk').say(by.id, a.text, { to: a.to, meaning: a.meaning }); u.en = en; return { ok: true }; });
  reg.action('go', (by, a, next) => (kids.mayGo(by, typeof a.to === 'string' ? a.to : null) ? next() : { ok: false, why: 'too_small' }));
  reg.action('use', (by, a, next) => { const what = (Object.keys(CHORES) as Chore[]).find(c => a.use === `chore.${c}`); if (!what) return next(); if (!f.members().includes(by.id) || a.place !== f.homeOf(by.id)) return { ok: false, why: 'not_yours' }; const r = next(); by.doing = { act: 'clean', since: sim.now, until: a.until }; f.chore(by.id, what); return r.ok ? r : (by.id === PLAYER && a.until && sim.skipTo(a.until), { ok: true }); });
  // Affection needs two. Someone who doesn't want it steps back, and remembers.
  reg.action('gesture', (by, a, next) => {
    if (!a.to || (by.id !== PLAYER && a.to !== PLAYER) || !['hug', 'kiss', 'hold_hands', 'carry_child', 'play', 'feed'].includes(a.what)) return next(); const other = sim.person(a.to); if (dist(by.pose, other.pose) > 3.5) return { ok: false, why: 'too_far' }; const c = f.s.children[a.to];
    if (c && by.id === PLAYER) { const age = kids.age(a.to); if (a.what === 'feed') kids.feed(c); else if (a.what === 'play') kids.play(c); else { if (a.what === 'carry_child' && age > 7) return { ok: false, why: 'too_big' }; if (a.what === 'kiss' && age > 11) return { ok: false, why: 'not_wanted' }; kids.soothe(c, 0.7); f.mind.sway(a.to, PLAYER, { like: 0.02, trust: 0.02 }, 'act.comfort'); } return next(); }
    if (a.what === 'carry_child' || a.what === 'play' || a.what === 'feed') return next(); if (by.id !== PLAYER) return next();
    const t = f.tie(a.to), o = f.mind.opinion(a.to, PLAYER), couple = COUPLE.includes(t.stage) && !f.related(a.to), sore = t.hurts.some(h => h.weight > 0.3), ok = couple ? !sore : a.what === 'hug' && ageAt(other, sim.now) >= 18 && o.like > 0.45 && o.known > 0.4; if (!ok) { if (!couple) f.mind.sway(a.to, PLAYER, { like: -0.12, trust: -0.12 }, 'act.court'); return { ok: false, why: 'not_wanted', note: f.L('한 걸음 물러선다.', 'Un pas en arrière.', 'Takes a step back.') }; }
    f.mind.sway(a.to, PLAYER, couple ? { draw: 0.01, like: 0.01 } : { like: 0.01 }, 'act.like'); sim.service('body').change(PLAYER, { mood: 0.03, company: 0.05 }, 'act.like'); return next();
  });

  reg.offers(p => {
    const out: Offer[] = [], home = f.homeOf(PLAYER), L = f.L.bind(f), mine = f.members(); if (sim.service('talk').current(PLAYER)) return out;
    if (home && p.place === home) { const c = f.s.home.chores; for (const k of Object.keys(CHORES) as Chore[]) { const [ko, fr, en, use, min] = CHORES[k]; if (c[k] < 0.3) continue; const s = sim.service('interiors').spot(home, use, PLAYER), at = s?.pose ?? p.pose; if (s && dist(at, p.pose) > 2.6) continue; out.push({ id: `chore.${k}`, label: L(ko, fr, en), action: { do: 'use', place: home, furniture: s?.furniture ?? '', use: `chore.${k}`, until: sim.now + min * MINUTE }, at, rank: 2 + c[k] }); } }
    for (const id of new Set([...mine, ...f.ties().filter(t => COUPLE.includes(t.stage)).map(t => t.who)])) { if (id === PLAYER) continue; const q: Person = sim.person(id); if (dist(q.pose, p.pose) > 1.8 || q.place !== p.place) continue; const c = f.s.children[id], at = q.pose, act = (key: string, l: ReturnType<typeof L>, rank: number) => out.push({ id: `${key}.${id}`, label: l, action: { do: 'gesture', what: key, to: id }, at, rank });
      if (c) { const age = kids.age(id); if (c.upset === 'hungry') act('feed', L('밥 먹이기', 'Donner à manger', 'Feed'), 9); else if (c.upset || age < 1) { if (age < 7) act('carry_child', L('안아 주기', 'Prendre dans les bras', 'Pick up and hold'), c.upset ? 9 : 3); } else if (age < 12) act('play', L('같이 놀기', 'Jouer ensemble', 'Play together'), 3); } else if (COUPLE.includes(f.tie(id).stage)) act('hug', L('안아 주기', 'Prendre dans ses bras', 'Hold close'), 1.5); }
    return out;
  });
} });
