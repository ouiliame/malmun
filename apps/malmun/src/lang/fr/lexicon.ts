import { bare as bare_, type ConceptId, type Sim } from '../../core';
import forms from './forms.txt?raw';
import { ADJECTIVES, GRAMMAR, SMALL, VERBS } from './words';
import { ALSO, FEMININE, NOUNS } from './nouns';
import { bare, feminine, fold, form, paradigm, plural, takesEtre, type Tense, type Who } from './morph';

export interface Noun { pos: 'n'; lemma: string; g: 'm' | 'f'; c: ConceptId; en: string; plural?: boolean; h?: boolean; check?: string; fem?: string }
export interface Verb { pos: 'v'; lemma: string; inf: string; reflexive: boolean; c: ConceptId; en: string; to?: boolean; bare?: boolean; etre: boolean }
export interface Adj { pos: 'a'; lemma: string; f: string; c: ConceptId; en: string; before?: boolean }
export interface Small { pos: 's'; lemma: string; en: string; c?: ConceptId }
export type Entry = Noun | Verb | Adj | Small;
/** One way of reading a written form. */
export interface Hit { e: Entry; pl?: boolean; fem?: boolean; t?: Tense | 'inf' | 'pp' | 'prp'; who?: Who; form: string }

export const slug = (en: string): string => fold(en).replace(/\(.*?\)/g, '').trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const clean = (en: string) => en.replace(/ \((familiar|slang)\)/, '');

/** 32,000 written forms of French, without accents. A word on this list is spelt right, whether or not the game knows what it means.
 *  Packed: a capital says how many letters are shared with the word before. Made from a frequency list of film subtitles (hermitdave/FrequencyWords, CC BY-SA 4.0) kept where the Dicollecte dictionary (MPL 2.0) has the word. */
let valid: Set<string> | null = null;
export function isFrench(f: string): boolean { if (!valid) { valid = new Set(); let last = ''; for (const m of forms.matchAll(/([A-Z])([a-z]*)/g)) { last = last.slice(0, m[1].charCodeAt(0) - 65) + m[2]; valid.add(last); } } return valid.has(f); }

/** All words the city knows. One per simulation: goods, places and people add theirs. */
export class Lexicon {
  readonly entries: Entry[] = []; readonly verbs = new Map<string, Verb>(); readonly nouns = new Map<string, Noun>();
  private forms = new Map<string, Hit[]>(); private multi = new Map<string, { words: string[]; hit: Hit }[]>(); private byConcept = new Map<string, Entry[]>(); private byLength = new Map<string, string[]>(); private byForm = new Map<string, Hit[]>();
  /** Words that occur inside longer entries. */
  readonly parts = new Set<string>();
  private seenItems = 0; private seenConcepts = 0; private names = new Map<string, { id: string; kind: 'person' | 'place' | 'street' }[]>(); private people = 0; private places = false; private alias = new Map<string, ConceptId[]>();
  /** Concepts of things that can be bought, services such as a haircut included. */
  readonly sold = new Set<string>();

  constructor(private sim?: Sim) {
    for (const [family, list] of Object.entries(NOUNS)) for (const line of list.split(';')) {
      const [lemma, g, en, c] = line.trim().split(','), check = en.endsWith('?') ? 'Is this the usual word?' : undefined;
      this.noun({ pos: 'n', lemma, g: g[0] as 'm' | 'f', c: `${family}.${c ?? slug(clean(en))}`, en: en.replace(/\?$/, ''), plural: g.includes('p') || undefined, h: g.includes('*') || undefined, check, fem: family === 'job' || family === 'person' || family === 'family' ? FEMININE[lemma] : undefined });
    }
    for (const line of VERBS.split(';')) { const [lemma, c, en, fr = ''] = line.trim().split(','), v: Verb = { pos: 'v', lemma, inf: bare(lemma), reflexive: /^s(e |’)/.test(lemma), c: `act.${c}`, en: clean(en), to: fr.includes('d') || undefined, bare: fr.includes('i') || undefined, etre: takesEtre(lemma) }; this.verb(v); }
    for (const [family, list] of Object.entries(ADJECTIVES)) for (const line of list.split(';')) {
      const [w, en, c] = line.trim().split(','), before = w.endsWith('^'), [m, f] = w.replace(/[\^*]$/, '').split('/'); this.adj({ pos: 'a', lemma: m, f: f ?? feminine(m), c: `${family}.${c ?? slug(clean(en))}`, en: en.replace(/ \(.*\)/, ''), before: before || undefined });
    }
    for (const [c, lemma] of Object.entries(ALSO)) { const e = this.entries.find(x => x.lemma === lemma); if (e && !this.byConcept.has(c)) this.link(c, e); }
    for (const line of SMALL.split(';')) { const [lemma, en, c] = line.trim().split('|'); const e: Small = { pos: 's', lemma, en, c: c as ConceptId }; this.entries.push(e); this.link(e.c!, e); this.add(lemma, { e, form: lemma }); }
    for (const line of GRAMMAR.split(';')) { const i = line.indexOf('|'), lemma = line.slice(0, i).trim(); this.add(lemma, { e: { pos: 's', lemma, en: line.slice(i + 1) }, form: lemma }); this.grammar.set(lemma, line.slice(i + 1)); }
  }
  readonly grammar = new Map<string, string>();
  get size(): number { return new Set(this.entries.map(e => e.lemma)).size + this.grammar.size; }
  private link(c: string, e: Entry) { const l = this.byConcept.get(c); if (l) l.push(e); else this.byConcept.set(c, [e]); }
  private add(text: string, hit: Hit): void {
    const f = fold(text), words = f.split(/[ -]+|(?<=')/); if (words.length > 1) { const l = this.multi.get(words[0]) ?? []; l.push({ words, hit }); l.sort((a, b) => b.words.length - a.words.length); this.multi.set(words[0], l); for (const w of words) this.parts.add(w); }
    const l = this.forms.get(f); if (l) l.push(hit); else { this.forms.set(f, [hit]); if (!f.includes(' ')) { const k = f[0] + f.length; const s = this.byLength.get(k); if (s) s.push(f); else this.byLength.set(k, [f]); } }
    const k = text.toLowerCase().replace(/'/g, '’'), b = this.byForm.get(k); if (b) b.push(hit); else this.byForm.set(k, [hit]);
  }
  private noun(n: Noun): void {
    this.entries.push(n); this.link(n.c, n); if (!this.nouns.has(n.lemma)) this.nouns.set(n.lemma, n);
    if (n.plural) this.add(n.lemma, { e: n, pl: true, form: n.lemma }); else { this.add(n.lemma, { e: n, form: n.lemma }); const p = plural(n.lemma); if (p !== n.lemma) this.add(p, { e: n, pl: true, form: p }); }
    if (n.fem && n.fem !== n.lemma) { this.add(n.fem, { e: n, fem: true, form: n.fem }); this.add(plural(n.fem), { e: n, fem: true, pl: true, form: plural(n.fem) }); }
  }
  private verb(v: Verb): void {
    this.entries.push(v); this.link(v.c, v); this.verbs.set(v.lemma, v); const tail = v.reflexive ? '' : v.lemma.slice(v.inf.length); if (tail) { this.add(v.lemma, { e: v, t: 'inf', form: v.lemma }); return; }
    if (v.reflexive && this.verbs.has(v.inf)) return; // laver covers se laver; the parser looks for the pronoun
    this.add(v.inf, { e: v, t: 'inf', form: v.inf }); const p = paradigm(v.inf); this.add(p.prp, { e: v, t: 'prp', form: p.prp });
    for (const x of new Set([p.pp, feminine(p.pp), plural(p.pp), plural(feminine(p.pp))])) this.add(x === 'dûe' ? 'due' : x, { e: v, t: 'pp', form: x });
    for (const t of ['pres', 'imp', 'impf', 'fut', 'cond', 'subj'] as Tense[]) for (const w of [0, 1, 2, 3, 4, 5] as Who[]) { const x = form(v.inf, t, w); if (x) this.add(x, { e: v, t, who: w, form: x }); }
  }
  private adj(a: Adj): void {
    this.entries.push(a); this.link(a.c, a); this.add(a.lemma, { e: a, form: a.lemma }); const alt: Record<string, string> = { beau: 'bel', nouveau: 'nouvel', vieux: 'vieil' }; if (alt[a.lemma]) this.add(alt[a.lemma], { e: a, form: alt[a.lemma] });
    if (a.f !== a.lemma) this.add(a.f, { e: a, fem: true, form: a.f }); if (/ /.test(a.lemma)) return;
    const pm = plural(a.lemma), pf = plural(a.f); if (pm !== a.lemma) this.add(pm, { e: a, pl: true, form: pm }); if (pf !== pm) this.add(pf, { e: a, fem: true, pl: true, form: pf });
  }

  /** Goods and concepts other modules registered become words too, under their own French names. */
  refresh(): void {
    const s = this.sim; if (!s) return;
    if (s.itemTypes.size !== this.seenItems) {
      this.seenItems = s.itemTypes.size;
      for (const t of s.itemTypes.values()) this.sold.add(t.concept);
      if (s.plan?.lang === 'fr') for (const t of s.itemTypes.values()) {
        const name = t.name.text.trim().replace(/^(un|une|le|la|les|du|des|de la|l’|l')\s*/i, ''), key = fold(name); if (!name || !/[a-z]/.test(key)) continue;
        const same = (this.forms.get(key) ?? []).filter(h => h.e.pos === 'n'), known = (same.find(h => h.form.toLowerCase() === name.toLowerCase()) ?? (same.some(h => fold(h.form) !== h.form.toLowerCase()) || name.toLowerCase() !== key ? undefined : same[0]))?.e as Noun | undefined; // pâtes is not the plural of pâté
        if (known) { if (known.c !== t.concept) { const l = this.alias.get(known.c) ?? []; if (!l.includes(t.concept)) l.push(t.concept); this.alias.set(known.c, l); const w = this.byConcept.get(t.concept)?.filter(e => e !== known) ?? []; this.byConcept.set(t.concept, [known, ...w]); } }
        else { const head = (this.forms.get(fold(name.split(' ')[0])) ?? []).find(h => h.e.pos === 'n'), had = (this.byConcept.get(t.concept) ?? []).some(e => e.pos === 'n'), n: Noun = { pos: 'n', lemma: name, g: (head?.e as Noun)?.g ?? guess(name), c: t.concept, en: bare_(t.name.en), plural: head?.pl, check: t.name.check };
          this.noun(n); if (had) { const l = this.byConcept.get(t.concept)!; l.splice(l.indexOf(n), 1); l.unshift(n); } }
      }
    }
    if (s.concepts.size !== this.seenConcepts) { this.seenConcepts = s.concepts.size; for (const c of s.concepts.values()) if (!this.byConcept.has(c.id)) { const fam = c.id.split('.')[0], k = slug(c.en); const e = this.byConcept.get(`${fam}.${k}`)?.[0] ?? this.entries.find(x => x.pos !== 's' && slug(x.en) === k && x.c?.startsWith(`${fam}.`)) ?? this.entries.find(x => x.pos !== 's' && (x.c?.split('.')[1] === c.id.split('.')[1] || slug(x.en) === k)); if (e) this.link(c.id, e); } }
    if (s.people.size !== this.people) { this.people = s.people.size; for (const [k, l] of this.names) this.names.set(k, l.filter(x => x.kind === 'place')); for (const p of s.people.values()) for (const n of new Set([p.name.given, p.name.family, `${p.name.given} ${p.name.family}`])) if (n) this.name(n, p.id, 'person'); }
    if (!this.places && s.plan) { this.places = true; for (const p of s.plan.places.values()) if (p.name.text && !['home', 'stairwell'].includes(p.kind)) this.name(p.name.text.replace(/^(le|la|les|l’|l')\s*/i, ''), p.id, 'place'); const b = s.plan.brief; for (const x of b?.streets ?? []) this.name(x.name.text, 'place.street', 'street'); for (const x of b?.quarters ?? []) this.name(x.name.text.replace(/^(le|la|les) /i, ''), 'place.neighbourhood', 'street'); }
  }
  private name(n: string, id: string, kind: 'person' | 'place' | 'street') { const k = fold(n).replace(/-/g, ' ').replace(/'(?=\S)/g, "' "), l = this.names.get(k) ?? []; l.push({ id, kind }); this.names.set(k, l); for (const w of k.split(' ')) this.parts.add(w); }
  /** Longest proper name starting at i. */
  named(w: string[], i: number): { used: number; hits: { id: string; kind: 'person' | 'place' | 'street' }[] } | null { for (let n = Math.min(5, w.length - i); n > 0; n--) { const h = this.names.get(w.slice(i, i + n).join(' ')); if (h?.length && /* à côté de is not a street on the Côte */ !(n === 1 && w[i] === 'cote' && w[i - 1] === 'a')) return { used: n, hits: h }; } return null; }

  look(f: string): Hit[] { return this.forms.get(f) ?? []; }
  exact(text: string): Hit[] { return this.byForm.get(text.toLowerCase().replace(/'/g, '’')) ?? []; }
  /** Longest entry of several words starting at i. */
  phrase(w: string[], i: number): { used: number; hit: Hit; hits: Hit[] } | null { let best: { used: number; hit: Hit; hits: Hit[] } | null = null; for (const m of this.multi.get(w[i]) ?? []) { if (best && m.words.length < best.used) break; if (m.words.every((x, k) => w[i + k] === x)) { if (best) best.hits.push(m.hit); else best = { used: m.words.length, hit: m.hit, hits: [m.hit] }; } } return best; }
  /** The word a misspelt one was meant to be, or null. A correct French word is never misspelt, only unknown here. One slip up to eight letters, two beyond, and no guess when two different words are as near. */
  near(f: string): string | null {
    if (f.length < 4) return null; if (isFrench(f)) { const flat = (s: string) => s.replace(/(.)\1+/g, '$1'); for (const d of [1, -1]) for (const c of this.byLength.get(f[0] + (f.length + d)) ?? []) if (flat(c) === flat(f)) return c; return null; } /* un croisant: a word, but not that one */ const max = f.length > 8 ? 2 : 1; let best: string[] = [], bd = max + 1;
    for (let d = -max; d <= max; d++) for (const c of this.byLength.get(f[0] + (f.length + d)) ?? []) { if (c.length < 4) continue; const e = distance(f, c, bd + 1); if (e < bd) { bd = e; best = [c]; } else if (e === bd && e <= max) best.push(c); }
    if (best.length < 2) return best[0] ?? null; const roots = new Set(best.map(b => this.look(b)[0]?.e)); if (roots.size > 1) return best.find(b => b.replace(/(.)\1/g, '$1') === f.replace(/(.)\1/g, '$1')) ?? null; return best.find(b => b.length === f.length) ?? best[0];
  }
  /** A concept as the rest of the city names it. */
  settle(c: ConceptId, sells: string[] = []): ConceptId { const l = this.alias.get(c); if (!l) return c; const here = sells.map(id => this.sim?.itemTypes.get(id)?.concept); return [c, ...l].find(x => here.includes(x)) ?? (this.sold.has(c) ? c : l[0]); }
  words(c: ConceptId): Entry[] {
    const l = this.byConcept.get(c); if (l) return l; const tail = c.split('.')[1], bits = this.byTail(tail); if (bits.length) return bits;
    const up = this.sim?.concepts.get(c)?.isA; return up ? this.words(up) : [];
  }
  private tails?: Map<string, Entry[]>;
  private byTail(t: string): Entry[] { if (!this.tails) { this.tails = new Map(); for (const [c, l] of this.byConcept) { const k = c.split('.')[1]; if (!this.tails.has(k)) this.tails.set(k, l); } } return this.tails.get(t) ?? []; }
  noun1(c: ConceptId): Noun | undefined { return this.words(c).find((e): e is Noun => e.pos === 'n'); }
  adj1(c: ConceptId): Adj | undefined { return this.words(c).find((e): e is Adj => e.pos === 'a'); }
  verb1(c: ConceptId): Verb | undefined { return this.words(c).find((e): e is Verb => e.pos === 'v'); }
}
/** Gender of an unknown noun from its ending. */
export const guess = (w: string): 'm' | 'f' => { const h = w.split(' ')[0]; return /(tion|sion|té|ée|eur)$/.test(h) || (/e$/.test(h) && !/(age|isme|ège|ble|cle|tre|phone|ème|gramme|aire|oire|one)$/.test(h)) ? 'f' : 'm'; };
function distance(a: string, b: string, cap: number): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i), pp: number[] = [];
  for (let i = 1; i <= a.length; i++) { const cur = [i]; let lo = i; for (let j = 1; j <= b.length; j++) { let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + 1); cur.push(v); if (v < lo) lo = v; } if (lo >= cap) return cap; pp = prev; prev = cur; }
  return prev[b.length];
}
