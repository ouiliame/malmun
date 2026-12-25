import { PLAYER, YEAR, type Json, type PersonId } from '../core';
import { ID, kidModule, REACH, type Answer, type Ear, type Gist, type Heard, type Listener, type Said } from '../kid/contract';
import type { Ask, BrainService, Deed, Reply, Trace } from './contract';
import { arrived, deedsOf } from './deeds';
import { deedIn, fits, means, OFFER, plain, spare, tidy } from './fits';
import { factsOf } from './facts';
import { keepable, news, type Memory } from './news';
import { explained, LOST } from './plainly';
import { around, askOf } from './scene';
import { TALES } from './tales';
import { polite } from '../lang/ko/polite';

/** What a rule reads as well as anybody: short, and one thing at a time. Those are answered at once, in written lines. */
const PLAIN = new Set(['greet', 'bye', 'call', 'yes', 'no', 'thank', 'sorry', 'love', 'want', 'need', 'stop', 'play', 'help']);
/** What somebody will still know tomorrow. */
const TOLD = new Set(['tell', 'feel', 'tattle', 'show', 'refuse', 'ask_why', 'praise', 'mean', 'unclear']);
/** While somebody is still thinking: a small sound that would be made into that pause, after a question or after news. Never the same one twice running, and most often only a nod. */
const HUM: Record<'q' | 't', Record<string, [string, string][]>> = {
  q: { haeyo: [['음, 글쎄요…', 'Hmm, well…'], ['어디 볼까요…', 'Let me see…']], young: [['음…', 'Um…'], ['그러니까…', 'So…']], any: [['글쎄…', 'Well…'], ['음, 어디 보자…', 'Hm, let me see…'], ['음…', 'Hm…']] },
  t: { haeyo: [['아…', 'Ah…'], ['음…', 'Hm…']], young: [['어…', 'Uh…'], ['오…', 'Ooh…']], any: [['아…', 'Ah…'], ['응…', 'Mm…'], ['어머…', 'Oh…']] },
};
/** Those who hold a question open and take the next thing said for its answer. What a model has understood to be about something else goes past them. */
const HOLDS = new Set(['family.scene', 'town.asked', 'town.walk', 'town.search', 'story', 'story.asked', 'today', 'care', 'self.birthday', 'self.dream', 'self.feeling', 'neighbour', 'brain.news', 'brain.offer']);
/** Two places in the queue. What the rules may have misread is taken before any scene can act on it, and the scenes are asked again with the better reading. What they read well but have only a stock answer to is taken just above people's general ways. */
const FIRST = 88.5, LAST = 54;
const CALLED: [RegExp, Ear][] = [[/^엄마/, ID.mother], [/^아빠/, ID.father], [/^할머니/, ID.grandmother], [/^(선생님|쌤)/, ID.teacher], [/^지호/, ID.jiho], [/^서아/, ID.seoa], [/^유나/, ID.yuna], [/^도윤/, ID.doyun]];

/** Understanding. Rules answer what they are sure of. The rest goes to a model on this machine, if there is one: what did the child mean, who reacts, what do they do and say.
 *  Whatever comes back is checked, and when it is late or unfit the written lines answer instead. No model ever changes the simulation by itself: it picks from what is possible. */
const NOBODY: ReadonlySet<string> = new Set();
export default kidModule({ id: 'brain', setup(reg) {
  const { sim } = reg, air = sim.service('hearing'), others: Listener[] = [], can: ((e: Ear, s: Said) => Deed[])[] = [], knows: ((e: Ear) => string[])[] = [], trace: Trace[] = [], spoken: string[] = [], heard = new Map<string, number>(); let latest = 0, /** "귤 줄까?": what a yes will bring. */ offer: { ear: Ear; until: number; deed: Deed } | null = null, waiting: { said: number; ear: Ear; at: number } | null = null, warmed = { key: '', at: -999 }, told: Memory[] = [], hums = { last: '', at: -9999 }, lets: { role: Parameters<ReturnType<typeof days>['hold']>[0]; at: number }[] = [];
  const days = () => sim.service('days'), note = (t: Trace) => { trace.push(t); if (trace.length > 40) trace.shift(); };
  const api: BrainService = { can: (_, fn) => void can.push(fn), knows: (_, fn) => void knows.push(fn), thinker: null, off: false, trace: () => trace, told: (e, t) => heard_.knows(e, t), voice: () => (api.thinker?.ready() && !api.off ? api.thinker.name === 'Claude' ? { text: 'Claude', en: 'Claude' } : { text: `${api.thinker.name}, 이 컴퓨터에서`, en: `${api.thinker.name}, on this computer` } : { text: '써 둔 대사', en: 'Written lines' }) };
  reg.service('brain', api);
  // The written answers are kept at hand, to fall back on.
  const listen = air.listen; air.listen = l => { if (l.id !== 'brain') others.push(l); listen(l); };
  let by = ''; // Which written answer it was, for the trace.
  const written = (h: Heard, from: number, below: number, skip: ReadonlySet<string> = NOBODY): boolean => { const l = others.filter(o => !skip.has(o.id) && o.rank < below && o.rank >= from && (o.ears === 'anyone' || o.ears.includes(h.ear))).sort((a, b) => b.rank - a.rank); for (const o of l) { const a = o.hear(h); if (a) { by = `${o.id}${a.say?.length ? '' : ', without a word'}`; air.answer(h.said, h.ear, a); return true; } } return false; };
  const rules = (h: Heard, skip: ReadonlySet<string> = NOBODY): void => {
    if (written(h, 1, FIRST, skip)) return;
    if (!h.meant && h.gap > 5) return; const p = sim.people.get(h.ear as PersonId), young = !!p && (sim.now - p.born) / YEAR < 13; air.answer(h.said, h.ear, { say: [h.ear === ID.teacher ? { text: '아, 그랬군요.', en: 'Oh, I see.', to: PLAYER, gesture: 'nod' } : young ? { text: '응!', en: 'Yeah!', to: PLAYER, gesture: 'nod' } : { text: '응, 그랬구나.', en: 'Oh, I see.', to: PLAYER, gesture: 'nod' }] });
  };
  const hold = (role: (typeof lets)[number]['role'], post: Parameters<ReturnType<typeof days>['hold']>[2], seconds: number) => { days().hold(role, 'brain', post, 40); lets = [...lets.filter(x => x.role !== role), { role, at: sim.tick + seconds * 20 }]; };
  const tale = (e: Ear, t: (typeof TALES)[number]): void => { days().note('brain.tale'); air.answer(air.log().at(-1)!, e, { say: t.lines.map(([text, en, gesture], i) => ({ text, en, to: PLAYER, wait: i ? 0.5 : 0.7, ...(gesture ? { gesture } : {}) })), then: () => sim.service('needs').ease('lonely', 0.4, 'story') }); };
  const deeds = (e: Ear, s: Said): Deed[] => { const seen = new Set<string>(); return [...can.flatMap(f => f(e, s)), ...deedsOf(sim, e, s, hold, tale)].filter(d => !seen.has(d.name) && seen.add(d.name)).slice(0, 22); };
  const memory = (ears: Ear[]): string[] => { const today = days().day(); return told.filter(m => m.ears.some(e => ears.includes(e)) && m.said !== air.log().at(-1)?.id).slice(-4).map(m => `${m.day === today ? '오늘' : m.day === today - 1 ? '어제' : `${today - m.day}일 전`} ${sim.player.name.given}: "${m.text}"`); };

  const asking = (h: Heard): { a: Ask; own: Map<string, Deed[]> } => {
    const all = around(sim, Math.min(12, REACH[h.said.loud].clear), h.ear), own = new Map<string, Deed[]>(), by = new Map<Ear, Deed[]>(); if (all[0]?.ear !== h.ear) all.unshift({ ear: h.ear, gap: h.gap });
    const a = askOf(sim, h, all, e => { const l = deeds(e, h.said); by.set(e, l); return l.map(d => d.name); }, e => [...factsOf(sim, e), ...knows.flatMap(f => f(e))].slice(0, 6), memory); for (const v of a.voices) own.set(v.name, by.get(v.id) ?? []); return { a, own };
  };
  const wordy = (t: string) => (t.match(/[가-힣a-z]/gi)?.length ?? 0) > 1, /** Orders and praise for the dog are the dog's. */ forDog = (s: Said) => (s.gist.kind === 'command' || /good (dog|boy|girl)|착하지|^콩이?[야아]?[\s,!]/i.test(s.text)) && sim.service('pets').all().some(p => p.kind === 'dog' && Math.hypot(p.pose.x - sim.player.pose.x, p.pose.z - sim.player.pose.z) < (s.loud === 'shout' ? 24 : 8)) && !CALLED.some(c => c[0].test(s.text)),
    /** In the shop a customer does not answer for the woman behind the counter. */ notHers = (h: Heard) => sim.player.place === sim.service('house').shop && h.ear !== ID.shopkeeper && !h.said.to && h.said.gist.who !== h.ear && sim.person(ID.shopkeeper).place === sim.player.place && sim.person(ID.shopkeeper).doing.act !== 'gone';
  /** On the way home, where to is settled by the one who has you by the hand, and she goes there. */
  const onTheWay = (h: Heard) => sim.service('outside').town.st.walk.leg === 'home' && (h.ear === ID.mother || h.ear === ID.grandmother) && /(가게|놀이터|바다|시장|공원|다른\s?길)(에|로|으로)?\s?(좀\s?)?(가|갈|들르|들렀)/.test(h.said.text) && !/싫|안\s?(가|갈)|않|어디/.test(h.said.text);
  const first = (h: Heard) => CALLED.find(c => c[0].test(h.said.text.trim()))?.[1];
  /** One of the sentences this very moment offered: whoever wrote it is waiting for it. */
  let offered = { said: -1, is: false }; const bare = (t: string) => t.replace(/[\s.,!?~…]/g, ''), scripted = (s: Said): boolean => { if (offered.said !== s.id) { const t = bare(s.text); offered = { said: s.id, is: air.ideas(60).some(i => bare(i.text) === t || bare(polite(i.text)) === t) }; } return offered.is; };
  /** The rules may have it wrong: a word is left over that they did not use, or somebody is called who is not the one they found. */
  const doubtful = (h: Heard): boolean => { const g = h.said.gist, t = h.said.text, c = first(h); return wordy(t) && !scripted(h.said) && ((!!c && !!g.who && c !== g.who && c === h.ear) || !explained(t, g)); };
  /** Is this one for a model? Not when it is short and plain, unless this person has already given their written answer to it today. Needs and the way are never left to one: they are answered with deeds and with the map. */
  function deep(h: Heard): boolean {
    const g = h.said.gist, clear = explained(h.said.text, g) || scripted(h.said), key = `${h.ear}/${g.kind}/${g.thing ?? ''}`, again = (heard.get(key) ?? -1) === days().day(); if (clear && (g.kind === 'need' || g.kind === 'ask_where')) return false;
    if (clear && PLAIN.has(g.kind) && (g.kind !== 'want' || !!g.thing) && (!again || g.kind === 'want')) { heard.set(key, days().day()); return false; } return wordy(h.said.text);
  }
  function settle(h: Heard, a: Ask, r: Reply | null, ms: number, own: Map<string, Deed[]>, doubt: boolean): void {
    const s = h.said, was = { ...s.gist }, aside = !!a.asked && r?.answers === false, T = (how: Trace['how'], why?: string) => note({ text: s.text, ms: Math.round(ms), how, ...(why ? { why } : {}), ...(r ? { reply: r } : {}) });
    if (!r) { rules(h); T('late', by); return; }
    // What was meant, in the words the rest of the town reads. The rules answer the better sentence if the model's own line is no good.
    const right = r.right.trim(), same = right.replace(/[^가-힣]/g, '') === s.text.replace(/[^가-힣]/g, ''), en = plain(r.en ?? '');
    if (/^[가-힣\s.,!?~]+$/.test(right) && !/뜻이|물어봐|달라고 해$/.test(right)) { const g: Gist = { ...air.read(right).gist, kind: r.kind, sure: 0.8 }; if (h.ear.startsWith('p:') && first(h) === h.ear) g.who = h.ear; else if (s.gist.who) g.who = s.gist.who; if (r.kind === 'want') { const w = /([가-힣]+?)(?:을|를|이|도|만)?\s?(?:(?:더|좀|하나|많이)\s)*(?:주세요|줘|줄래|먹고 싶|마시고 싶|먹을래|마실래)/.exec(right)?.[1], x = w ? air.read(`${w} 줘`).gist : null; if (w && x?.word?.text === w) { g.word = x.word; g.thing = x.thing; } else if (!explained(right, g)) { delete g.word; delete g.thing; } } if (s.gist.sure < 0.8 || g.kind !== s.gist.kind || !explained(s.text, s.gist)) s.gist = g; if (en && !s.en) s.en = en; if (!same) s.right = { text: right, en: en || (s.right?.en ?? '') }; const m = told.find(x => x.said === s.id); if (m) { m.text = right; m.en = en || m.en; } else if (TOLD.has(r.kind)) keep(s, right, en); }
    const skip = new Set<string>(aside ? HOLDS : []); if (r.kind === 'ask_what' && (/무슨|이름|뭐\s?(해|하|먹|만들|했)/.test(right) || !/(이|저|그)(거|게|건)|이름/.test(right))) skip.add('touch.name');
    // The class has deeds for a quarrel, a game or an errand; for a feeling or a question it has only a phrase that fits everything, and what was made for this sentence is better.
    if (['feel', 'praise', 'ask_what', 'ask_why', 'ask'].includes(r.kind) && r.answers !== true || (aside && ['need', 'help', 'tell', 'ask_when', 'ask_where'].includes(r.kind))) skip.add('acorns');
    if (doubt && written(h, LAST + 1, FIRST, skip)) { T('rules', by); return; }
    // An errand told as news, "엄마가 두부 사 오래요": the shop heard the tofu in it before the model did.
    if (doubt && was.thing && r.kind !== was.kind && ['shop'].some(id => others.some(o => o.id === id && (o.ears === 'anyone' || o.ears.includes(h.ear)))) && /사\s?(오|와|다)/.test(right)) { const now = s.gist; s.gist = { ...was, kind: 'want' }; if (written(h, 59, 61)) { T('rules', by); return; } s.gist = now; }
    const out: { ear: Ear; answer: Answer }[] = []; let why = 'nobody spoke'; const place = s.gist.kind === 'go' || r.kind === 'go' ? /(집|놀이터|가게|바다|유치원)/.exec(right)?.[1] : '', given = s.gist.kind === 'want' && s.gist.word ? `${s.gist.word.text} 주기` : place && !/싫|안 |말고/.test(right) ? `${place} 데려가기` : '';
    for (const [i, x] of r.say.entries()) {
      const v = a.voices.find(y => y.name === x.who); if (!v || out.some(o => o.ear === v.id)) continue; const mine = own.get(v.name) ?? [], text = spare(tidy(x.ko, a, v, polite), spoken.filter(l => l.startsWith(`${v.id} `)).slice(-4)), can0 = !i && mine.some(d => d.name === given), named = deedIn(text, mine.map(d => d.name), x.do), name = can0 && place && !/이따|나중|지금은|다음에|못 가|안 돼|주말/.test(text) ? given : named, deed = mine.find(d => d.name === name), e = plain(x.en, text), can = can0;
      const bad = fits({ text, en: e }, v, a, deed?.name ?? '') ?? (can && (deed?.name !== given || !means(text, given)) ? 'puts off what could be given' : text.length > 8 && spoken.includes(`${v.id} ${text}`) ? 'said before' : null); if (bad) { if (!i) { why = `${bad}: ${text}`; break; } continue; }
      out.push({ ear: v.id, answer: { say: [{ text, en: e, to: PLAYER, wait: i ? 0.5 : 0.05, ...(v.gap > 6 ? { loud: 'shout' as const } : {}) }], ...(deed && (/데려가기$/.test(deed.name) && !/^화장실/.test(deed.name) ? !OFFER.test(text) : means(text, deed.name)) ? { then: deed.do } : {}) } }); if (!i) offer = deed && OFFER.test(text) && !/^(끄덕|웃|가리|손 흔|박수|쓰다|고개|신나|가까이)/.test(deed.name) ? { ear: v.id, until: sim.tick + 22 * 20, deed } : null; spoken.push(`${v.id} ${text}`); if (spoken.length > 60) spoken.shift();
    }
    // They could go there now, and the model said not today.
    if (!out.length && place && why.startsWith('puts off')) { const v = a.voices[0], d = own.get(v.name)?.find(q => q.name === given); if (d) out.push({ ear: v.id, answer: { say: [{ text: `${place}? 좋아, 같이 가자. 손!`, en: `${{ 집: 'Home', 놀이터: 'The playground', 가게: 'The shop', 바다: 'The sea', 유치원: 'Kindergarten' }[place]}? All right, let’s go together. Hand!`, to: PLAYER, gesture: 'nod' }], then: d.do } }); }
    if (!out.length) { if (h.meant || r.say.length) { rules(h, skip); T('unfit', `${why}; ${by}`); } else T('none'); return; } T('model'); for (const o of out) air.answer(s, o.ear, o.answer);
  }
  const keep = (s: Said, text: string, en = s.en) => { if (told.some(m => m.said === s.id)) return; /* Told to one and then to another it is still one piece of news. */ const bare = (t: string) => t.replace(/오늘|어제|아까|방금|^(엄마|아빠|할머니|선생님)[,\s]/g, '').replace(/[^가-힣]/g, ''), same = told.find(m => m.day === days().day() && bare(m.text) === bare(text)); if (same) { for (const x of around(sim, REACH[s.loud].clear)) if (!same.ears.includes(x.ear)) same.ears.push(x.ear); return; } told.push({ said: s.id, day: days().day(), text: text.slice(0, 60), raw: s.text.slice(0, 60), en, ears: around(sim, REACH[s.loud].clear).map(x => x.ear), from: {}, secret: s.loud === 'whisper' || /비밀|말하지 ?마|secret/i.test(s.text), back: [], on: 0, aired: false, sore: s.gist.kind === 'tattle' }); if (told.length > 80) told = told.slice(-80); };
  /** A short question of their own, after what they have brought up. */
  const heard_ = news(reg, () => told, (e, after) => { const t = api.thinker, p = sim.player; if (!t?.ready() || api.off) return null; const said: Said = { id: -1, at: sim.now, by: PLAYER, text: '', en: '', loud: 'talk', pose: p.pose, place: p.place, gist: { kind: 'unclear', sure: 0 }, meaning: { acts: [], manner: { level: 'unmarked', courtesy: 0, warmth: 0 }, clarity: 0, slips: [], lost: [] } }; try { return t.think({ ...asking({ said, ear: e, gap: 1.5, clear: 1, meant: true, before: [] }).a, after }, 3000); } catch { return null; } },
    (r, e) => { const x = r.say[0]; if (!x) return null; const v = askOf(sim, { said: air.log().at(-1)!, ear: e, gap: 1, clear: 1, meant: true, before: [] }, [{ ear: e, gap: 1 }], () => [], () => [], () => []), text = tidy(x.ko, v, v.voices[0], polite).split(/(?<=[.!?~…])\s+/).at(-1)!, en = plain(x.en, x.ko).split(/(?<=[.!?])\s+/).at(-1)!; return /\?$/.test(text) && en.endsWith('?') && text.length < 26 && !/제목|이름이|했지|다며|라며/.test(text) && !fits({ text, en }, v.voices[0], v, '') ? { text, en, to: PLAYER, wait: 0.15 } : null; });

  reg.system({ id: 'brain', order: 438, init() {
    const take = (h: Heard, doubt: boolean): Answer | null => {
      const t = api.thinker; if (h.said.by !== PLAYER || LOST.test(h.said.text) || forDog(h.said) || notHers(h) || onTheWay(h) || !t?.ready() || api.off || h.clear < 0.6 || sim.skipping || !(doubt ? doubtful(h) : deep(h))) return null; const p = sim.people.get(h.ear as PersonId); if (!p) return null;
      let ready: ReturnType<typeof asking>; try { ready = asking(h); } catch (e) { note({ text: h.said.text, ms: 0, how: 'none', why: String(e) }); return null; } // A gap in what is known is no reason for silence.
      const { a, own } = ready, me = sim.player.pose, from = sim.tick; latest = h.said.id;
      // At once, before a word: they turn round and look.
      if (h.meant) { p.pose.yaw = Math.atan2(me.x - p.pose.x, me.z - p.pose.z); if (h.gap < 4 && ['stand', 'cook', 'sweep'].includes(p.doing.act)) sim.act(p.id, { do: 'gesture', what: 'nod', to: PLAYER }); }
      sim.bus.emit('brain.thinking', { who: h.ear, on: true }); waiting = h.meant ? { said: h.said.id, ear: h.ear, at: sim.tick + 46 } : null;
      void t.think(a, 4500).catch(() => null).then(r => { sim.bus.emit('brain.thinking', { who: h.ear, on: false }); if (waiting?.said === h.said.id) waiting = null; if (latest === h.said.id) settle(h, a, r, (sim.tick - from) * 50, own, doubt); }); return {};
    };
    air.listen({ id: 'brain', ears: 'anyone', rank: 140, hear: h => (first(h) === h.ear && h.said.gist.who !== h.ear ? take({ ...h, meant: true }, true) : null) });
    air.listen({ id: 'brain', ears: 'anyone', rank: FIRST, hear: h => take(h, true) }); air.listen({ id: 'brain', ears: 'anyone', rank: LAST, hear: h => take(h, false) });
    air.listen({ id: 'brain.news', ears: 'anyone', rank: 71.5, hear: h => heard_.hear(h) }); air.suggest('brain.news', () => heard_.ideas());
    // "귤 줄까?" "응!" and there is the tangerine.
    air.listen({ id: 'brain.offer', ears: 'anyone', rank: 71.4, hear(h) { const o = offer; if (!o || o.ear !== h.ear || h.said.by !== PLAYER || sim.tick > o.until || h.clear < 0.4) return null; if (h.said.gist.kind !== 'yes') { if (['no', 'refuse'].includes(h.said.gist.kind)) offer = null; return null; } offer = null; const yo = h.ear === ID.teacher, item = /주기$/.test(o.deed.name) && !/(안아|업어|태워|닦아|이야기해|불러|밀어|읽어) 주기$/.test(o.deed.name), [text, en] = item ? [`자, 여기 ${o.deed.name.slice(0, -3)}${yo ? '이에요' : ''}.`.replace(/([^ㄱ-ㅎ])이에요/, (x, c: string) => ((c.charCodeAt(0) - 0xac00) % 28 ? x : `${c}예요`)), 'Here you are.'] : yo ? ['좋아요, 그래요!', 'All right, let’s!'] : ['그래, 좋아!', 'All right, then!']; return { say: [{ text, en, to: PLAYER, gesture: item ? 'give' : 'nod' }], then: o.deed.do }; } });
    // A story, wherever one is asked for: on the sofa, at the table, on the way.
    air.listen({ id: 'brain.tale', ears: [ID.mother, ID.father, ID.grandmother], rank: 57, hear(h) { const e = h.ear as PersonId, r = e === ID.father ? '아빠' : e === ID.mother ? '엄마' : '할머니'; if (h.said.by !== PLAYER || !(h.meant || h.gap < 3) || h.clear < 0.6 || !/(이야기|얘기).{0,6}(해|들려)\s?(줘|주세요)|옛날\s?(이야기|얘기)|tell me a story/i.test(h.said.text)) return null; return { say: [{ text: `옛날이야기? 좋아, ${r}가 하나 해 줄게.`, en: 'A story? All right, I’ll tell you one.', to: PLAYER, gesture: 'nod' }], then: () => tale(e, TALES[(days().known('brain.tale')?.times ?? 0) % TALES.length]) }; } });
    // While the child is choosing words, the model reads who is there.
    air.suggest('brain', () => { const t = api.thinker; if (!t?.warm || !t.ready() || api.off || sim.tick - warmed.at < 50) return []; const near = around(sim, 7)[0]; if (!near) return []; const p = sim.player, said: Said = { id: -1, at: sim.now, by: PLAYER, text: '', en: '', loud: 'talk', pose: p.pose, place: p.place, gist: { kind: 'unclear', sure: 0 }, meaning: { acts: [], manner: { level: 'unmarked', courtesy: 0, warmth: 0 }, clarity: 0, slips: [], lost: [] } }; const { a } = asking({ said, ear: near.ear, gap: near.gap, clear: 1, meant: near.gap < 3.2, before: air.log().slice(-12) }), key = JSON.stringify(a); if (key !== warmed.key) t.warm(a); warmed = { key, at: sim.tick }; return []; });
  },
    step(s) { heard_.step(); arrived(sim); if (waiting && s.tick >= waiting.at) { const w = waiting, p = sim.people.get(w.ear as PersonId); waiting = null; if (p && w.said === latest && !air.busy()) { const y = (sim.now - p.born) / YEAR, q = air.log().find(x => x.id === w.said), l = HUM[/\?|^ask/.test(`${q?.gist.kind} ${q?.text}`) ? 'q' : 't'][w.ear === ID.teacher ? 'haeyo' : y < 13 ? 'young' : 'any'].filter(x => x[0] !== hums.last && !(x[0] === '어머…' && p.sex === 'm')); sim.act(p.id, { do: 'gesture', what: 'nod', to: PLAYER }); if (s.tick - hums.at > 50 * 20) { const [text, en] = l[s.tick % l.length]; hums = { last: text, at: s.tick }; air.say(w.ear, { text, en, to: PLAYER }); } } }
      if (s.tick % 20) return; for (const l of lets.filter(x => s.tick >= x.at)) days().hold(l.role, 'brain', null); lets = lets.filter(x => s.tick < x.at); },
    save: () => ({ told, lets, hums, news: heard_.save() }) as unknown as Json, load(d) { const x = d as unknown as { told?: Memory[]; lets?: typeof lets; hums?: typeof hums; news?: Parameters<typeof heard_.load>[0] }; told = (x?.told ?? []).map(m => ({ ...m, raw: m.raw ?? m.text, en: m.en ?? '', from: typeof m.from === 'object' ? m.from : {}, secret: !!m.secret, back: m.back ?? [], on: m.on ?? 0, aired: !!m.aired })); lets = x?.lets ?? []; hums = x?.hums ?? hums; offer = null; heard_.load(x?.news); } });
  reg.on('kid.said', s => { if (s.by !== PLAYER) return; latest = Math.max(latest, s.id); if ((TOLD.has(s.gist.kind) || s.gist.kind === 'need') && s.gist.kind !== 'unclear' && s.text.length > 3 && keepable(s)) keep(s, s.right?.text ?? s.text); });
  // What the teacher heard, she tells whoever comes to the gate. What was told at home has gone round the house by bedtime, if nobody has said it aloud before. A secret goes nowhere.
  reg.on('kid.scene', e => { if (e.scene === 'walk_home') heard_.pass(ID.teacher, [ID.mother, ID.grandmother]); if (e.scene === 'bed') { heard_.pass(ID.mother, [ID.father, ID.grandmother]); heard_.pass(ID.father, [ID.mother]); heard_.pass(ID.grandmother, [ID.mother, ID.father]); } });
} });
