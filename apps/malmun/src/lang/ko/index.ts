import { YEAR, dateOf, defineModule, whole as sayWhole, type ConceptId, type HearContext, type LanguageService, type Meaning, type PlaceId, type Sim, type SpeakContext, type Token } from '../../core';
import { analyze } from './analyze';
import { english } from './english';
import { roman } from './hangul';
import { COUNT_OF, CONCEPTS, EN, NOUNS, SMALL, Trie, VERBS, WORD, morph, type Morph, TRIE } from './lexicon';
import { next } from './next';
import { parse, type World } from './parse';
import { speakKo, type Book } from './speak';

/** Korean: what the player types becomes a Meaning, and a Meaning becomes what people say. */
export default defineModule({ id: 'ko', setup(reg) {
  const { sim } = reg; if (sim.city === 'yunpo') reg.concepts(CONCEPTS);
  reg.service('ko', korean(sim));
} });

/** Is this spelling already a word of its own, whoever is called by it? */
const isWord = (w: string): boolean => { let n: typeof TRIE.root | undefined = TRIE.root; for (const c of morph('noun', w, w, '').s) if (!(n = n.next.get(c))) return false; return n.here.length > 0; };
export function korean(sim: Sim): LanguageService {
  // ---------- names of this city: people, places, goods. Rebuilt when someone is born or arrives. ----------
  let trie: Trie | null = null, size = -1; const people = new Map<string, `p:${string}`[]>(), places = new Map<string, PlaceId[]>(), goods = new Map<ConceptId, string>(), inEnglish = new Map<string, string>();
  function names(): Trie {
    const n = sim.people.size + sim.itemTypes.size * 100000; if (trie && n === size) return trie; size = n; trie = new Trie(); people.clear(); places.clear(); goods.clear();
    const known = new Set(NOUNS.flatMap(x => x.all)), seen = new Set<string>(); const put = (w: string, en: string, id: string, concept: ConceptId, cost: number) => { const k = id + w; if (!w || seen.has(k)) return; seen.add(k); if (!inEnglish.has(w)) inEnglish.set(w, en); if (w.length < 2) return; trie!.add(morph('noun', w, w, en, { id, senses: [{ concept, en, count: id === 'g' ? (COUNT_OF.get(concept) ?? 'number.piece') : undefined }], cost })); };
    if (sim.plan?.lang !== 'ko') return trie;
    for (const t of sim.itemTypes.values()) { goods.set(t.concept, t.name.text); if (!known.has(t.name.text)) put(t.name.text, t.name.en, 'g', t.concept, -0.3); }
    for (const p of sim.plan.places.values()) { const w = p.name.text; if (!w || known.has(w)) continue; const l = places.get(w); if (l) l.push(p.id); else places.set(w, [p.id]); put(w, p.name.en, 'pl', `place.${p.kind}`, 0); }
    for (const x of [...sim.plan.brief.quarters, ...sim.plan.brief.streets, ...sim.plan.brief.waters]) put(x.name.text, x.name.en, 'n', 'place.village', 0); for (const s of sim.plan.brief.transit.stations) { put(s.name.text.replace(/역$/, '') + '역', s.name.en + ' station', 'n', 'place.metro', 0); put(s.name.text, s.name.en, 'n', 'place.metro', 0.3); } put(sim.plan.brief.name.text, sim.plan.brief.name.en, 'n', 'place.city', 0);
    for (const p of sim.people.values()) if (!p.died) for (const w of [p.name.given, p.name.family + p.name.given]) if (w && !known.has(w)) { const l = people.get(w); if (l) l.push(p.id); else people.set(w, [p.id]); put(w, p.name.latin, 'p', 'person.person', w !== p.name.given ? 0 : /* 하나 is a name and also one. */ isWord(w) ? 3 : 0.4); if (w === p.name.given && isWord(w)) trie.add({ ...morph('noun', `${w} 씨`, w, p.name.latin, { id: 'p', senses: [{ concept: 'person.person', en: p.name.latin, count: 'number.piece' }], cost: -0.5 }), word: w }); }
    return trie;
  }
  const world: World = {
    get trie() { return names(); },
    ref(m: Morph, ctx: HearContext) {
      if (m.id === 'g') return { ref: 'kind', concept: m.senses[0].concept };
      if (m.id === 'p') { const l = people.get(m.word) ?? []; if (l.length === 1) return { ref: 'person', id: l[0] }; const op = ctx.listener && l.find(id => id === ctx.listener!.id); if (op) return { ref: 'person', id: op }; const mine = l.map(id => ({ id, k: ctx.speaker.id === id ? -1 : sim.service('mind').opinion(ctx.speaker.id, id).known })).sort((a, b) => b.k - a.k); const top = mine[0]; if (top && top.k > 0 && top.k > Math.max(0, ...mine.slice(1, 2).map(x => x.k))) return { ref: 'person', id: top.id }; return { ref: 'kind', concept: 'person.person', name: m.word }; }
      if (m.id === 'pl') { const l = places.get(m.word) ?? []; if (l.length === 1) return { ref: 'place', id: l[0] }; return { ref: 'kind', concept: m.senses[0].concept, name: m.word }; }
      if (m.id === 'n') return { ref: 'kind', concept: m.senses[0].concept, name: m.word }; return null;
    },
    casualIsFine(ctx) { const l = ctx.listener!; if ((sim.now - l.born) / YEAR < 15 || ctx.speaker.id !== sim.player?.id) return true; if (sim.service('society').bonds(l.id).some(b => b.b === ctx.speaker.id && /spouse|partner|child|sibling|friend/.test(b.kind))) return true; return sim.service('mind').opinion(l.id, ctx.speaker.id).speech === 'casual'; },
  };
  const book: Book = {
    player: 'p:player', en(name) { names(); return inEnglish.get(name) ?? null; }, person: id => sim.people.get(id as `p:${string}`) ?? null, place: id => sim.plan.places.get(id as PlaceId) ?? null, item(id) { const i = sim.items.get(id as `i:${string}`); return i ? sim.itemTypes.get(i.type)?.name.text ?? null : null; },
    word(c) { names(); if (WORD.has(c)) return null; const g = goods.get(c); if (g) return g; let k = sim.concepts.get(c); for (let i = 0; k?.isA && i < 4; i++) { const w = goods.get(k.isA) ?? WORD.get(k.isA); if (w) return w; k = sim.concepts.get(k.isA); } return null; },
  };

  // ---------- words on screen ----------
  const cache = new Map<string, Token[]>(), NOTE: Record<string, string> = { top: 'topic', sub: 'subject', obj: 'object', at: 'at, to', in: 'at, from', dat: 'to', from: 'from', by: 'by, towards', and: 'and, with', of: 'of', also: 'too', only: 'only', till: 'until', since: 'from', than: 'than', like: 'like', or: 'or' };
  const HOW: Record<string, string> = { seyo: 'polite request, or respect', lgeyo: 'I will', lge: 'I will', llaeyo: 'would you like to', llae: 'want to', lkkayo: 'shall we', lkka: 'shall we', neyo: 'just noticed', ne: 'just noticed', ja: 'let’s', if: 'if', go: 'and', but: 'but', nikka_: 'since', seo: 'so, because', nde: 'background', must: 'must', even: 'even if', to: 'in order to', nida: 'formal', nikka: 'formal question', sipsio: 'formal request', daeyo: 'they say', dae: 'they say', did: 'before a noun', now: 'before a noun', will_: 'before a noun, yet to be' };
  function tokens(text: string): Token[] {
    names(); const key = `${size}|${text}`, hit = cache.get(key); if (hit) return hit.map(t => ({ ...t })); const out: Token[] = [];
    for (const part of text.split(/([\s.,!?~…“”"'‘’()·:;]+)/)) {
      if (!part) continue; if (!/[가-힣A-Za-z0-9]/.test(part)) { out.push({ text: part }); continue; }
      const ps = analyze(part, trie ?? undefined); let i = 0;
      while (i < ps.length) {
        // One token per word: a stem with its endings, a noun with its particles.
        let j = i + 1; while (j < ps.length && ('end be part sfx'.includes(ps[j].m.k) || (ps[i].m.k === 'num' && 'num count'.includes(ps[j].m.k)) || (ps[j - 1].m.k === 'end' && /^(주다|보다|있다|드리다)$/.test(ps[j].m.verb?.dict ?? '')))) j++;
        const g = ps.slice(i, j), m = g[0].m, raw = whole(g.map(p => p.text)), notes: string[] = [];
        for (const p of g.slice(1)) { if (p.m.role && NOTE[p.m.role]) notes.push(NOTE[p.m.role]); if (p.m.fix?.past) notes.push('past'); if (p.m.fix?.hon && p.m.end?.id !== 'seyo') notes.push('respect'); const h = p.m.end && HOW[p.m.end.id]; if (h) notes.push(h); }
        const num = m.k === 'num', name = m.id === 'p' || m.k === 'x', u = num ? g.find(p => p.m.k === 'count') : undefined;
        out.push({ text: raw, ...(name && m.id !== 'p' ? {} : { lemma: num && u ? u.m.word : m.lemma || m.word }), ...(name && m.id !== 'p' ? {} : { en: num ? g.filter(p => p.m.k === 'num' || p.m.k === 'count').map(p => p.m.en).join(' ') : m.en }), say: roman(raw), ...(notes.length ? { note: notes.join(', ') } : {}) }); i = j;
      }
    }
    if (cache.size > 4000) cache.clear(); cache.set(key, out); return out.map(t => ({ ...t }));
  }
  /** Letters split between stem and ending, back to syllables. */
  const whole = (parts: string[]): string => parts.map(p => p.normalize('NFD')).join('').normalize('NFC');

  const service: LanguageService = {
    lang: 'ko',
    parse(text, ctx) { try { return parse(/* '계란 있으면 열 개 주세요': if there are any. */ text.replace(/(?:이|가)?\s*(?:혹시\s*)?있으[면시면]+\s+(?=.*(?:주세요|줘|주실래요|주시겠어요|주십시오))/, ' '), ctx, world); } catch (e) { if (typeof process !== 'undefined' && process.env?.VITEST) throw e; return { acts: [], manner: { level: 'unmarked', courtesy: 0, warmth: 0 }, clarity: 0, slips: [], lost: [text] }; } },
    say(m: Meaning, ctx: SpeakContext) { const { text, en } = sayWhole(m, x => ({ text: speakKo(x, ctx, book), en: english(x, ctx.speaker.id, book) }), ctx.speech === 'casual' ? { text: '글쎄.', en: 'Well…' } : { text: '글쎄요.', en: 'Well…' }, ctx.speaker.id === 'p:player'); return { text, tokens: tokens(text), en }; },
    tokens,
    words(c) { const o: { lemma: string; en: string; say?: string }[] = []; const add = (w: string, en: string) => { if (!o.some(x => x.lemma === w)) o.push({ lemma: w, en, say: roman(w) }); }; for (const n of NOUNS) if (n.sense.concept === c) n.all.forEach(w => add(w, n.sense.en)); for (const v of VERBS) if (v.concept === c) v.all.forEach(w => add(w, v.en)); for (const s of SMALL) if (s.concept === c) s.words.forEach(w => add(w, s.k === 'counter' ? EN.get(c)! : s.en)); names(); const g = goods.get(c); if (g) add(g, sim.concepts.get(c)?.en ?? EN.get(c) ?? g); return o; },
    next: (partial, ctx, known) => next(partial, ctx, known, book),
    money: n => `${n.toLocaleString('ko-KR')}원`,
    clock(t) { const d = dateOf(t); return `${d.hour < 12 ? '오전' : '오후'} ${d.hour % 12 || 12}:${String(d.minute).padStart(2, '0')}`; },
    date(t) { const d = dateOf(t, sim.city); return `${d.month}월 ${d.date}일 ${'월화수목금토일'[d.weekday]}요일`; },
  };
  return service;
}
