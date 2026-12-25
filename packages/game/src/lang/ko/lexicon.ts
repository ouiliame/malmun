import type { Act, Concept, ConceptId, Manner } from '../../core';
import alsoText from './also.txt?raw';
import nounText from './nouns.txt?raw';
import smallText from './small.txt?raw';
import verbText from './verbs.txt?raw';
import { CHAINS, stem, type Fix, type Slot } from './verb';
import { ENDINGS, type Ending } from './ending';
import { SETS } from './sets';
import { open } from './hangul';

export type Kind = 'noun' | 'pro' | 'det' | 'time' | 'num' | 'count' | 'adv' | 'conj' | 'verb' | 'end' | 'be' | 'part' | 'set' | 'sfx' | 'x';
export interface Sense { concept: ConceptId; en: string; count?: ConceptId }
/** One entry the analyser can match. `s` is decomposed and has no spaces. */
export interface Morph {
  k: Kind; s: string; word: string; lemma: string; en: string; senses: Sense[];
  slots?: Slot[]; verb?: Verb; end?: Ending; fix?: Fix; /** Particles and 이다: which form belongs after a consonant (c) or a vowel (v). */ after?: 'c' | 'v'; proper?: string;
  role?: Role; n?: number; sys?: 'n' | 's'; /** 한, 두: only before a counter. */ short?: boolean; q?: string;
  set?: { acts: Act[]; level: Manner['level']; courtesy: number; warmth: number }; id?: string; cost?: number; spaces?: boolean;
}
export type Role = 'top' | 'sub' | 'obj' | 'at' | 'in' | 'dat' | 'from' | 'by' | 'and' | 'of' | 'also' | 'only' | 'till' | 'since' | 'every' | 'than' | 'like' | 'or' | 'but_only' | 'yo' | 'about' | 'each' | 'without';
export interface Verb { dict: string; concept: ConceptId; en: string; adj: boolean; /** x no object, e goes with 에, h with 한테, i with 이/가. */ frame: string; all: string[] }

export const NOUNS: { word: string; sense: Sense; all: string[] }[] = [];
export const VERBS: Verb[] = [];
export const SMALL: { k: string; words: string[]; concept: string; en: string }[] = [];
export const CONCEPTS: Concept[] = [];
/** Most usual word for a concept. */
export const WORD = new Map<string, string>(), VERB = new Map<string, Verb>(), EN = new Map<string, string>(), COUNTER = new Map<string, { word: string; sys: 'n' | 's' }>(), COUNT_OF = new Map<string, ConceptId>();
const UNITS: Record<string, string> = { 개: 'piece', 잔: 'cup', 명: 'person', 곳: 'piece', 가지: 'kind', 번: 'time' };

const rows = (t: string) => { let head = ''; return t.split('\n').flatMap(l => { if (l[0] === '#') { head = l.slice(1).trim(); return []; } return l.trim() ? [{ head, l }] : []; }); };
for (const { head, l } of rows(nounText)) {
  const [family, unit] = head.split(' '), sp = l.indexOf(' '), id = l.slice(0, sp), [ko, en, count, isA] = l.slice(sp + 1).split('|'), concept = `${family}.${id}` as ConceptId, all = ko.split(',');
  const sense: Sense = { concept, en, count: `number.${count || UNITS[unit] || 'piece'}` as ConceptId };
  NOUNS.push({ word: all[0], sense, all }); CONCEPTS.push({ id: concept, en, ...(isA ? { isA: isA as ConceptId } : {}) });
  if (!WORD.has(concept)) WORD.set(concept, all[0]); EN.set(concept, en); COUNT_OF.set(concept, sense.count!);
}
for (const { head, l } of rows(verbText)) {
  const [ko, concept, en, frame = ''] = l.split('|'), all = ko.split(','), v: Verb = { dict: all[0], concept: concept as ConceptId, en, adj: head === 'a' || frame === 'a', frame, all };
  VERBS.push(v); if (!VERB.has(concept)) VERB.set(concept, v); if (!EN.has(concept)) { EN.set(concept, en); CONCEPTS.push({ id: v.concept, en }); }
}
for (const { head, l } of rows(smallText)) {
  const [ko, concept, en] = l.split('|'); SMALL.push({ k: head, words: ko.split(','), concept, en });
  if (head === 'time' || head === 'adv') { if (!WORD.has(concept)) WORD.set(concept, ko.split(',')[0]); if (!EN.has(concept)) { EN.set(concept, en); if (concept.includes('.')) CONCEPTS.push({ id: concept as ConceptId, en }); } }
  if (head === 'counter') { if (!COUNTER.has(concept)) COUNTER.set(concept, { word: ko, sys: en as 'n' | 's' }); const e = concept.slice(7).replace(/_/g, ' '); if (!EN.has(concept)) { EN.set(concept, e); CONCEPTS.push({ id: concept as ConceptId, en: e }); } }
}

/** Words for what other parts of the city talk about. Verbs of several words live in SAID. */
export const SAID = new Map<string, { ko: string; frame: string }>();
{
  const have = new Set(NOUNS.flatMap(n => n.all));
  for (const { head, l } of rows(alsoText)) {
    const sp = l.indexOf(' '), id = l.slice(0, sp) as ConceptId, [ko, en, x = ''] = l.slice(sp + 1).split('|'); if (!EN.has(id)) { EN.set(id, en); CONCEPTS.push({ id, en }); }
    if (head === 'n') { const all = ko.split(','), sense: Sense = { concept: id, en, count: `number.${x || (/^(job|person|family)/.test(id) ? 'person' : 'piece')}` as ConceptId }; if (!WORD.has(id)) WORD.set(id, all[0]); COUNT_OF.set(id, sense.count!); const fresh = all.filter(w => !have.has(w)); if (fresh.length) { NOUNS.push({ word: fresh[0], sense, all: fresh }); fresh.forEach(w => have.add(w)); } }
    else { SAID.set(id, { ko, frame: head === 'a' ? 'a' : x }); if (!ko.includes(' ') && !VERBS.some(v => v.all.includes(ko))) VERBS.push({ dict: ko, concept: id, en, adj: head === 'a', frame: x, all: [ko] }); }
  }
}

interface Node { next: Map<string, Node>; here: Morph[] }
export class Trie {
  readonly root: Node = { next: new Map(), here: [] }; size = 0;
  add(m: Morph): void { let n = this.root; for (const c of m.s) { let k = n.next.get(c); if (!k) n.next.set(c, (k = { next: new Map(), here: [] })); n = k; } n.here.push(m); this.size++; }
}
const flat = (w: string) => open(w.replace(/\s+/g, ''));
export const morph = (k: Kind, word: string, lemma: string, en: string, x: Partial<Morph> = {}): Morph => ({ k, s: flat(word), word, lemma, en, senses: [], spaces: word.includes(' '), ...x });

function build(): Trie {
  const t = new Trie(), nouns = new Map<string, Morph>();
  for (const { word, sense, all } of NOUNS) for (const w of all) {
    const old = nouns.get(w); if (old) { old.senses.push(sense); continue; }
    const m = morph('noun', w, w === all[0] ? word : w, sense.en, { senses: [sense], ...(w === '못' ? { cost: 2.5 } : w === '잘못' ? { cost: 0.7 } : w === '해' ? { cost: 0.8 } : {}) }); nouns.set(w, m); t.add(m);
  }
  for (const v of VERBS) for (const d of v.all) {
    const st = stem(d.replace(/\s+/g, '')), by = new Map<string, Slot[]>();
    for (const [slot, s] of Object.entries(st) as [Slot, string][]) if (s !== undefined) by.set(s, [...(by.get(s) ?? []), slot]);
    if (/오다$|보다$/.test(d) && d !== '오다') { const u = open(d.replace(/\s+/g, '').replace(/다$/, '') + '아'); if (d.endsWith('보다')) by.set(u, ['A']); }
    for (const [s, slots] of by) t.add({ ...morph('verb', d, d, v.en, { verb: { ...v, dict: d }, slots, senses: [{ concept: v.concept, en: v.en }] }), s });
    if (/되다$/.test(d)) t.add({ ...morph('verb', d, d, v.en, { verb: { ...v, dict: d }, slots: ['A'], senses: [{ concept: v.concept, en: v.en }], cost: 0.4, proper: '돼' }), s: open(d.replace(/\s+/g, '').replace(/다$/, '')) });
    if (/(드|계|주무|말씀하|돌아가|편찮으|잡수)시다$/.test(d)) t.add({ ...morph('verb', d, d, v.en, { verb: { ...v, dict: d }, slots: ['A'], senses: [{ concept: v.concept, en: v.en }] }), s: open(d.replace(/\s+/g, '').replace(/시다$/, '세')) });
    if (d === '말다') t.add({ ...morph('verb', d, d, v.en, { verb: v, slots: ['A'], senses: [{ concept: v.concept, en: v.en }] }), s: open('마') });
    if (d === '아니다') for (const [s, p] of [['아니에', ''], ['아니예', '아니에요']] as const) t.add({ ...morph('verb', d, d, v.en, { verb: v, slots: ['A'], senses: [{ concept: v.concept, en: v.en }], ...(p ? { proper: p, cost: 0.3 } : {}) }), s: open(s) });
  }
  for (const e of ENDINGS) {
    const put = (s: string, at: Slot, fix: Fix) => t.add({ k: 'end', s, word: s, lemma: '', en: '', senses: [], slots: [at], end: e, fix: e.hon ? { ...fix, hon: true } : fix, ...(e.fix ? { proper: e.fix, cost: 0.3 } : e.id === 'm' ? { cost: 1.8 } : {}) });
    put(e.s, e.at, {});
    for (const c of CHAINS) { if (e.hon && c.f.hon) continue; const f = c.forms[e.at]; if (f !== undefined) put(f + e.s, c.at, c.f); }
  }
  bes(t);
  const P: [string, Role, string, ('c' | 'v')?, string?][] = [['은', 'top', 'topic', 'c', '는'], ['는', 'top', 'topic', 'v', '은'], ['이', 'sub', 'subject', 'c', '가'], ['가', 'sub', 'subject', 'v', '이'], ['께서', 'sub', 'subject, respectful'], ['을', 'obj', 'object', 'c', '를'], ['를', 'obj', 'object', 'v', '을'], ['에', 'at', 'at, to'], ['에서', 'in', 'at, from'], ['서', 'in', 'at, from'], ['한테', 'dat', 'to someone'], ['에게', 'dat', 'to someone'], ['께', 'dat', 'to someone, respectful'], ['한테서', 'from', 'from someone'], ['에게서', 'from', 'from someone'], ['으로', 'by', 'towards, by', 'c', '로'], ['로', 'by', 'towards, by', 'v', '으로'], ['과', 'and', 'and, with', 'c', '와'], ['와', 'and', 'and, with', 'v', '과'], ['이랑', 'and', 'and, with', 'c', '랑'], ['랑', 'and', 'and, with', 'v', '이랑'], ['하고', 'and', 'and, with'], ['의', 'of', 'of'], ['도', 'also', 'too'], ['만', 'only', 'only'], ['까지', 'till', 'until, as far as'], ['부터', 'since', 'from'], ['마다', 'every', 'every'], ['보다', 'than', 'than'], ['처럼', 'like', 'like'], ['이나', 'or', 'or', 'c', '나'], ['나', 'or', 'or', 'v', '이나'], ['밖에', 'but_only', 'only'], ['요', 'yo', 'polite'], ['이요', 'yo', 'polite'], ['쯤', 'about', 'about'], ['정도', 'about', 'about'], ['씩', 'each', 'each'], ['짜리', 'each', 'worth'], ['에요', 'yo', 'polite'], ['없이', 'without', 'without'], ['말고', 'without', 'not this but'], ['여', 'yo', 'polite']];
  for (const [w, role, en, after, proper] of P) t.add(morph('part', w, w, en, { role, after, proper, ...(w === '에요' || w === '여' ? { cost: 1.5 } : w === '서' ? { cost: 1.2 } : w === '하고' ? { cost: 0.4 } : {}) }));
  for (const [w, en] of [['님', 'respectful'], ['씨', 'Mr, Ms'], ['들', 'plural'], ['네', 'household of']] as const) t.add(morph('sfx', w, w, en, w === '네' ? { cost: 2.5 } : {}));
  for (const { k, words, concept, en } of SMALL) for (const w of words) {
    const senses: Sense[] = concept.includes('.') && !/^(q|dep)\./.test(concept) ? [{ concept: concept as ConceptId, en }] : [];
    if (k === 'counter') t.add(morph('count', w, w, EN.get(concept)!, { senses, sys: en as 'n' | 's', ...(w === '세' || w === '매' ? { cost: 1 } : {}) }));
    else t.add(morph((k === 'dep' ? 'noun' : k) as Kind, w, words[0], en, { senses, q: concept, ...(k === 'dep' ? { cost: 0.6 } : {}) }));
  }
  const sino = '영공일이삼사오육칠팔구', val = [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  [...sino].forEach((c, i) => t.add(morph('num', c, c, String(val[i]), { n: val[i], sys: 's', ...(i < 2 ? { cost: 1.8 } : {}) }))); t.add(morph('num', '륙', '육', '6', { n: 6, sys: 's', cost: 0.5 }));
  for (const [c, n] of [['십', 10], ['백', 100], ['천', 1000], ['만', 1e4], ['억', 1e8]] as const) t.add(morph('num', c, c, String(n), { n, sys: 's' }));
  for (const [c, n, short] of [['하나', 1], ['둘', 2], ['셋', 3], ['넷', 4], ['다섯', 5], ['여섯', 6], ['일곱', 7], ['여덟', 8], ['여덜', 8], ['아홉', 9], ['열', 10], ['스물', 20], ['서른', 30], ['마흔', 40], ['쉰', 50], ['예순', 60], ['일흔', 70], ['여든', 80], ['아흔', 90], ['한', 1, 1], ['두', 2, 1], ['세', 3, 1], ['네', 4, 1], ['석', 3, 1], ['넉', 4, 1], ['스무', 20, 1], ['반', 0.5]] as [string, number, number?][]) t.add(morph('num', c, c, String(n), { n, sys: 'n', short: !!short, ...(c === '반' ? { q: 'half' } : {}) }));
  for (const [forms, acts, level, courtesy, warmth, en] of SETS) { const [first] = forms.split(','); for (const f of forms.split(',')) t.add(morph('set', f, first, en, { set: { acts, level, courtesy, warmth } })); }
  return t;
}
/** 이다 joined to every ending it takes. */
function bes(t: Trie): void {
  const put = (s: string, after: 'c' | 'v' | undefined, end: Ending, fix: Fix, proper?: string) => t.add({ k: 'be', s, word: s, lemma: '이다', en: 'be', senses: [], end, fix, after, ...(proper ? { proper, cost: 0.4 } : {}) });
  const E = (id: string, level?: string) => ENDINGS.find(e => e.id === id && (!level || e.level === level))!;
  put(open('이에요'), 'c', E('yo'), {}); put(open('예요'), 'v', E('yo'), {}); put(open('이예요'), 'c', E('yo'), {}, '이에요'); put(open('에요'), 'v', E('yo'), {}, '예요'); put(open('이여요'), 'c', E('yo'), {}, '이에요');
  put(open('이야'), 'c', E('a'), {}); put(open('야'), 'v', E('a'), {}); put(open('이라서'), 'c', E('seo'), {}); put(open('라서'), 'v', E('seo'), {}); put(open('이라고'), 'c', E('quote'), {}); put(open('라고'), 'v', E('quote'), {});
  put(open('이다'), 'c', E('da'), {}); put(open('다'), 'v', E('da'), {});
  const ok = new Set(['jyo', 'neyo', 'nayo', 'lkkayo', 'ndeyo', 'geodeunyo', 'gunyo', 'ji', 'ne', 'ni', 'lkka', 'geodeun', 'guna', 'nida', 'nikka', 'go', 'goyo', 'if', 'nikka_', 'nde', 'but', 'or', 'did', 'will_', 'seyo', 'whether']);
  for (const e of ENDINGS) {
    if (!ok.has(e.id) || e.at === 'T' || e.fix) continue; if (e.at === 'N' && !['neyo', 'ne', 'ni'].includes(e.id)) continue;
    put(open('이') + e.s, 'c', e, e.hon ? { hon: true } : {}); put(e.s, 'v', e, e.hon ? { hon: true } : {});
  }
  for (const e of ENDINGS) for (const c of CHAINS) {
    if (e.fix || (!ok.has(e.id) && e.id !== 'yo' && e.id !== 'a' && e.id !== 'da') || e.hon) continue; const f = c.forms[e.at]; if (f === undefined) continue;
    if (c.f.past && !c.f.hon) { const rest = f.slice(1); put(open('이었') + rest + e.s, 'c', e, c.f); put(open('였') + rest + e.s, 'v', e, c.f); } else if (c.f.hon) { put(open('이') + f + e.s, 'c', e, c.f); put(f + e.s, 'v', e, c.f); }
  }
}
export const TRIE: Trie = build();
