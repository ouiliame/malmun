import './contract';
import { dateOf, PLAYER, type Act, type ConceptId, type LocalText, type Manner, type Meaning, type Person, type Place, type Ref, type Registry } from '../../core';
import type { HomeService } from '../../life/family/contract';
import '../../life/work/types';
import { meaning } from '../../core';
import type { Idea } from './contract';
import { PROMPTS, type Prompt, type PromptKey } from './prompts';
import type { makeTalks } from './talks';

interface Draft { id: string; en: string; acts?: Act[]; prompt?: Prompt; rank: number; manner?: Partial<Manner>; vary?: { qty?: number; max?: number; what?: ConceptId; name?: string } }
const kind = (concept: ConceptId, near?: 'here'): Ref => (near ? { ref: 'kind', concept, near } : { ref: 'kind', concept });
const order = (what: ConceptId, n: number): Act => ({ act: 'order', lines: [{ what: kind(what), qty: { n }, mods: [] }] });
/** Shops where people sit down to eat or drink. */
const TABLES = new Set(['restaurant', 'cafe', 'bar']);

/** What a person in the player's place might well say next: first an answer to what was just said, then what they need today, then small talk. */
export function makeIdeas(reg: Registry, talks: ReturnType<typeof makeTalks>) {
  const { sim } = reg;
  const goods = (place: Place | null): { concept: ConceptId; name: LocalText; ticket: boolean }[] => (place?.sells ?? []).flatMap(id => { const t = sim.itemTypes.get(id); return t ? [{ concept: t.concept, name: t.name, ticket: t.unit === 'ticket' }] : []; });
  const name = (c: ConceptId): { text: string; en: string } => { const w = sim.lang.words(c)[0]; const t = [...sim.itemTypes.values()].find(i => i.concept === c); return { text: t?.name.text ?? w?.lemma ?? '', en: t?.name.en ?? w?.en ?? c.split('.')[1].replace(/_/g, ' ') }; };
  /** The family module keeps every appointment; a test may run without it. */
  const home = (): Partial<HomeService> => { try { return sim.service('home'); } catch { return {}; } };

  function drafts(who: Person): Draft[] {
    const c = talks.talk.current(PLAYER), lines = c?.lines ?? [], theirs = lines.filter(l => l.by === who.id), mine = lines.filter(l => l.by === PLAYER), last = theirs.at(-1), asked = last?.meaning.acts ?? [], out: Draft[] = [];
    const ko = sim.plan.lang === 'ko', well: ConceptId = ko ? 'feeling.well' : 'feeling.fine', ask: Act = { act: 'ask', prop: { pred: well, who: { ref: 'you' } }, ...(ko ? {} : { seek: 'how' as const }) };
    const me = sim.player, place = who.place ? sim.place(who.place) : null, staff = !!who.job && !!place && who.job.place === who.place, o = sim.service('mind').opinion(who.id, PLAYER), known = o.known > 0.2, close = o.like > 0.35 && known, phone = !!c && talks.of(c.id).phone, child = sim.service('family').age(who.id) < 14;
    const bed = !!me.household && !!sim.households.get(me.household)?.home, hungry = me.needs.fed < 0.4, ill = sim.service('body').ill(PLAYER), here = !phone && !!place && place.id === me.place;
    const did = (...kinds: Act['act'][]) => mine.some(l => l.meaning.acts.some(a => kinds.includes(a.act))), said = (re: RegExp) => mine.some(l => re.test(JSON.stringify(l.meaning.acts)));
    const add = (id: string, en: string, acts: Act | Act[], rank: number, more: Partial<Draft> = {}) => out.push({ id, en, acts: Array.isArray(acts) ? acts : [acts], rank, ...more });
    const line = (key: PromptKey, rank: number) => { const p = PROMPTS[sim.plan.lang][key] as Prompt; out.push({ id: key, en: p[2], prompt: p, rank }); };
    const greeted = did('greet'), point = talks.pointed();
    if (!greeted) { if (phone) line('allo', 100); else add('greet', 'Say hello', { act: 'greet' }, 100); }

    // ---------- answers to what was just said ----------
    for (const a of asked) {
      if (a.act === 'ask' && /^feeling\.(well|fine|good)$/.test(a.prop.pred)) { add('fine', 'Fine, and you?', [{ act: 'tell', prop: { pred: well, who: { ref: 'me' } } }, ...(said(/"act":"ask","prop":\{"pred":"feeling/) ? [] : [ask])], 98); continue; }
      if (a.act === 'ask' && a.seek) {
        if (/act\.come(_from)?$/.test(a.prop.pred) && a.seek === 'where') line('arrived', 97); else if (/act\.work|^job\./.test(a.prop.pred) && a.seek === 'what') line(me.job ? 'new_here' : 'no_job', 97); else if (a.prop.pred === 'person.name') add('name', 'Give your name', { act: 'introduce', who: { ref: 'me' }, name: me.name.given || 'Alex' }, 98, me.name.given ? {} : { vary: { name: 'Alex' } });
        else if (/act\.happen/.test(a.prop.pred) && place?.kind !== 'police') { if (ill) line('ill', 98); if (!bed) line('room', 96); line('lost', 95); } else if (a.seek === 'when' && a.prop.who?.ref === 'us') add('tomorrow', 'Tomorrow evening', { act: 'tell', prop: { pred: 'act.meet', who: { ref: 'us' }, when: { concept: 'time.tomorrow' } } }, 90);
        add('dont_know', 'Say you don’t know', { act: 'dont_know' }, 78);
      }
      if (a.act === 'ask' && !a.seek) { add('yes', 'Yes', { act: 'yes' }, 98); add('no', 'No', { act: 'no' }, 97); if (/act\.eat_here|act\.eat$/.test(a.prop.pred) && staff) { line('here', 96); line('away', 95); } }
      if (a.act === 'repair' && a.want === 'correct') { add('yes', 'Yes, that’s it', { act: 'yes' }, 99); add('no', 'No', { act: 'no' }, 98); }
      if (a.act === 'rent') { line('take_room', 99); line('see_room', 97); line('other_room', 96); if (!said(/haggle/)) line('rent_less', 93); line('cheap_room', 94); line('total', 95); line('think', 80); }
      if (a.act === 'offer' || a.act === 'invite' || a.act === 'ask_out' || a.act === 'request' || a.act === 'propose' || a.act === 'hire') { add('accept', 'Accept', { act: 'accept' }, 98); add('decline', 'Decline politely', { act: 'decline' }, 97, { manner: { courtesy: 0.7 } }); }
      if (a.act === 'congratulate' || a.act === 'compliment' || a.act === 'give' || a.act === 'wish' || a.act === 'comfort') add('thank', 'Say thank you', { act: 'thank' }, 96);
      if (a.act === 'complain' || a.act === 'insult') add('sorry', 'Apologize', { act: 'apologize' }, 98);
      if (a.act === 'tell' && /sad|sick|ill$|lonely|die|tired|pain/.test(a.prop.pred) && a.prop.who?.ref !== 'you') { add('comfort', 'Say something kind', { act: 'comfort' }, 93, { manner: { warmth: 0.8 } }); line('help', 91); }
      if (a.act === 'tell' && /^act\.(exist|be)$/.test(a.prop.pred) && a.prop.where) { add('thank', 'Say thank you', { act: 'thank' }, 95); if (!staff || !place?.sells.length) line('take_me', 94); line('far', 90); }
    }
    // An agreement is only half made while the hour or the place is open.
    if (did('invite') && asked.some(a => a.act === 'accept' || a.act === 'ask') && !home().meeting?.(who.id)) { line('when_free', 92); line('where_meet', 88); }

    // ---------- at their work ----------
    if (place && staff && here) {
      const things = goods(place), ticket = things.find(t => t.ticket && !/token/.test(t.concept)), first = point ?? (ticket && /^(bath|cinema|museum|station|metro|gym)$/.test(place.kind) ? ticket.concept : things[0]?.concept), ordered = did('order'), bill = (() => { try { return sim.service('trade').bill(PLAYER, place.id); } catch { return undefined; } })(), owing = bill !== undefined ? !!bill : ordered || asked.some(a => a.act === 'tell' && a.prop.pred === 'act.cost');
      if (things.length) {
        if (first) { add('order', first === ticket?.concept ? 'Ask for a ticket' : 'Order something', order(first, 1), ordered ? 84 : 92, { vary: { qty: 1, max: 9, what: first } }); add('price', 'Ask what it costs', { act: 'ask_price', what: kind(first) }, 80, { vary: { what: first } }); }
        if (owing) { line('card', 90); line('cash', 87); add('bill', 'Ask for the bill', { act: 'ask_bill' }, 85); const n = mine.flatMap(l => l.meaning.acts).filter(a => a.act === 'order').at(-1); if (n?.act === 'order' && (n.lines.at(-1)?.qty.n ?? 1) > 1) line('only_one', 83); line('cancel', 60); }
        else if (TABLES.has(place.kind)) { line('good', 86); line('menu', 82); } else line('look', 50);
        if (place.kind === 'market' || (o.like > 0.3 && !TABLES.has(place.kind) && owing)) add('haggle', 'Ask for a better price', { act: 'haggle', less: true }, 88, { manner: { courtesy: 0.6 } });
      }
      if (place.kind === 'agency' && !asked.some(a => a.act === 'rent')) line('room', 95);
      if (ill && /^(clinic|hospital|pharmacy)$/.test(place.kind)) { const f = (() => { try { return sim.service('health').feelings(PLAYER)[0]; } catch { return undefined; } })(); if (f && sim.lang.parse(f.aloud.text, talks.hearing(me, who, c)).clarity > 0.7) out.push({ id: 'ill', en: 'Say what is wrong', prompt: [f.aloud.text, f.aloud.text, 'Say what is wrong', 'tell'], rank: 96 }); else line('ill', 95); }
      if (place.kind === 'police') { line('wallet', 90); line('stolen', 88); line('lost', 86); }
      if (!me.job && sim.service('work').openings().some(x => x.place === place.id)) line('here_work', 79);
    }

    // ---------- what the day asks for ----------
    if (!staff && !child && !phone) {
      if (!bed && !said(/agency/)) line('agency', 89); if (hungry && !said(/restaurant|recommend/)) line('eat_where', me.needs.fed < 0.2 ? 90 : 87); if (ill) line('pharmacy', 88); if (bed && !me.job && !did('apply')) line('work', 72);
      const step = sim.service('errands').focus()?.steps.find(s => !s.done && s.place), to = step?.place ? sim.plan.places.get(step.place) : null; if (to && to.kind !== 'home' && to.id !== who.place && to.id !== me.place && !(to.kind === 'agency' && !bed)) add('way', `Ask the way to ${to.name.en}`, { act: 'ask', prop: { pred: ko ? 'act.exist' : 'act.be', who: { ref: 'place', id: to.id } }, seek: 'where' }, 83);
    }

    // ---------- the person ----------
    const met = !phone && !staff;
    if (!known && !did('introduce')) add('name', 'Give your name', { act: 'introduce', who: { ref: 'me' }, name: me.name.given || 'Alex' }, staff ? 45 : 82, me.name.given ? {} : { vary: { name: 'Alex' } });
    if (!known && !said(/person\.name/)) add('ask_name', 'Ask their name', { act: 'ask', prop: { pred: 'person.name', who: { ref: 'you' } }, seek: 'what' }, staff ? 40 : 76);
    if (met || phone) { if (!said(/feeling/) && /* 잘 지내셨어요? is for somebody you have met before. */ (known || sim.plan.lang !== 'ko')) add('how', 'Ask how they are', ask, known ? 84 : 60); if (!child) { if (bed && !known && !said(/move_in/)) line('new_here', 74); if (!said(/act\.live/)) line('long', known ? 58 : 53); if (!said(/village|neighbourhood/) && !known) line('area', 57); if (known) { line('day', 63); if (!said(/hobby/)) line('hobby', 54); line('weekend', 56); if (o.known > 0.35) line('family', 47); line('news', 51); line('eaten', 49); } else add('work', 'Ask what they do', { act: 'ask', prop: { pred: 'act.work', who: { ref: 'you' } }, seek: 'what' }, 52); } }
    const plan = home().meeting?.(who.id); if (plan) { line('when_was', phone ? 90 : 73); line('call_off', 46); } else if (known && !child && !staff && !did('invite')) line('coffee', close ? 77 : 59);
    if (close && !child && !plan) { add('invite', 'Suggest eating together', { act: 'invite', prop: { pred: 'act.eat', who: { ref: 'us' }, when: { concept: dateOf(sim.now).hour < 16 ? 'time.tonight' : 'time.tomorrow' } } }, 75); }
    const adult = (p: Person) => sim.service('family').age(p.id) >= 19, stage = adult(who) && adult(me) ? sim.service('family').stage(PLAYER, who.id) : 'none', kin = home().related?.(who.id) ?? false;
    if (stage === 'dating' || stage === 'engaged' || stage === 'married') add('love', 'Say you love them', { act: 'love' }, 60, { manner: { warmth: 1, level: 'casual' } });
    if (adult(who) && !kin && close && o.draw > 0.35 && stage !== 'married' && !plan) add('out', 'Ask them out', { act: 'ask_out' }, 58, { manner: { warmth: 0.6 } });

    // ---------- keeping the talk going ----------
    if (last) { add('again', 'Ask to hear it again', { act: 'repair', want: 'repeat' }, 66); add('slower', 'Ask for slower speech', { act: 'repair', want: 'slower' }, 42); }
    if (mine.length && !asked.some(a => a.act === 'congratulate')) add('thank', 'Say thank you', { act: 'thank' }, 64);
    if (mine.length) add('bye', 'Say goodbye', { act: 'farewell' }, mine.length > 2 ? 67 : 38);
    return out;
  }
  /** A ready sentence, taken only if this game's own reader understands it as what it stands for. */
  function read(p: Prompt, who: Person): { text: string; meaning: Meaning } | null {
    const casual = talks.speaking(sim.player, who).speech === 'casual', text = (casual ? p[1] : p[0]).replace('perdu.', sim.player.sex === 'f' ? 'perdue.' : 'perdu.'), m = sim.lang.parse(text, talks.hearing(sim.player, who, talks.talk.current(PLAYER))); return m.acts.some(a => a.act === p[3] || (a.act === 'report' && p[3] !== 'ask')) ? { text, meaning: m } : null;
  }
  function make(d: Draft, who: Person): Idea | null {
    if (d.prompt) { const r = read(d.prompt, who); return r && { id: d.id, en: d.en, text: r.text, tokens: sim.lang.tokens(r.text), meaning: r.meaning }; }
    const m = meaning(d.acts!, d.manner), me = sim.player, rng = sim.rng.fork(`idea/${d.id}`), s = sim.lang.say(m, { ...talks.speaking(me, who), rng, simple: true });
    // Whoever leaves a shop or a home says the goodbye for someone who stays.
    if (d.id === 'bye' && sim.plan.lang === 'ko' && who.place && who.place === me.place && (who.job?.place === who.place || sim.households.get(who.household!)?.home === who.place)) { s.text = sim.service('mind').opinion(PLAYER, who.id).speech === 'casual' ? '잘 있어.' : '안녕히 계세요.'; s.tokens = sim.lang.tokens(s.text); }
    if (!s.text || /[(_]/.test(s.text)) return null;
    const place = who.place ? sim.place(who.place) : null, whats = d.vary?.what ? goods(place).slice(0, 24).map(g => ({ concept: g.concept, text: g.name.text, en: g.name.en })) : undefined;
    return { id: d.id, en: d.en, text: s.text, tokens: s.tokens, meaning: m, vary: d.vary && { ...d.vary, whats } };
  }
  const other = () => { const c = talks.talk.current(PLAYER), id = c?.people.find(p => p !== PLAYER); return id ? sim.person(id) : null; };
  return {
    ideas(limit = 6): Idea[] {
      const who = other(); if (!who) return []; const seen = new Set<string>(), out: Idea[] = [];
      for (const d of drafts(who).sort((a, b) => b.rank - a.rank)) { if (seen.has(d.id)) continue; const i = make(d, who); if (!i) continue; seen.add(d.id); if (!out.some(x => x.text === i.text)) out.push(i); if (out.length >= limit) break; }
      return out;
    },
    vary(idea: Idea, change: { qty?: number; what?: ConceptId; name?: string }): Idea {
      const who = other(); if (!who || !idea.vary) return idea; const qty = change.qty ?? idea.vary.qty, what = change.what ?? idea.vary.what!, a = idea.meaning.acts[0];
      const acts: Act[] = a.act === 'order' ? [order(what, qty ?? 1)] : a.act === 'ask_price' ? [{ act: 'ask_price', what: kind(what) }] : a.act === 'introduce' ? [{ ...a, name: change.name?.trim() || a.name }] : idea.meaning.acts;
      return make({ id: idea.id, en: idea.en, acts, rank: 0, manner: idea.meaning.manner, vary: { ...idea.vary, qty, what, ...(change.name ? { name: change.name.trim() } : {}) } }, who) ?? idea;
    },
    around(): { concept: ConceptId; name: LocalText }[] {
      const who = other(), p = sim.player.place ?? who?.place ?? null, list: { concept: ConceptId; name: LocalText }[] = goods(p ? sim.place(p) : null).map(({ concept, name }) => ({ concept, name })), seen = new Set(list.map(g => g.concept));
      if (p) for (const f of sim.service('interiors').of(p)?.furniture ?? []) { if (seen.has(f.concept)) continue; seen.add(f.concept); const n = name(f.concept); if (n.text) list.push({ concept: f.concept, name: n }); }
      for (const i of sim.carried(PLAYER)) { const t = sim.itemTypes.get(i.type); if (t && !seen.has(t.concept)) { seen.add(t.concept); list.push({ concept: t.concept, name: t.name }); } }
      return list.slice(0, 40);
    },
  };
}
