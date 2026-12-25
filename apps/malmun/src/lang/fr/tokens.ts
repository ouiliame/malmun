import type { Token } from '../../core';
import type { Hit, Lexicon, Noun, Verb } from './lexicon';
import { fold } from './morph';
import { respell } from './sound';

const TNAME: Record<string, string> = { impf: 'past, ongoing', fut: 'future', cond: 'would', subj: 'subjunctive', pp: 'past participle', imp: 'command' };
/** Breaks a line into words. Spaces and punctuation are kept, so joining the texts gives the line back. */
export function tokenize(lx: Lexicon, text: string): Token[] {
  const parts: { t: string; w: boolean }[] = []; for (const m of text.matchAll(/(aujourd['’]hui|quelqu['’]un)|(\p{L}+['’])(?=\p{L})|(\p{L}+)|(\d+(?:[.,]\d+)?)|([^\p{L}\d]+)/giu)) parts.push({ t: m[0], w: !!(m[1] || m[2] || m[3]) });
  const out: Token[] = []; let before: Hit | null = null, lastWord = '';
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]; if (!p.w) { out.push({ text: p.t }); if (/[.!?;:,]/.test(p.t)) { before = null; lastWord = ''; } continue; }
    // several words that mean one thing
    const idx: number[] = [], ws: string[] = []; for (let k = i; k < parts.length && ws.length < 6; k++) { if (parts[k].w) { idx.push(k); ws.push(...fold(parts[k].t).split(/(?<=')(?=.)/)); if (ws.length > idx.length) while (idx.length < ws.length) idx.push(k); } else if (!/^[ \-\u00a0\u202f]+$/.test(parts[k].t)) break; }
    const ph = lx.phrase(ws, 0); if (ph && ph.used > 1 && !(ph.hit.e.pos === 'v')) { const last = idx[ph.used - 1], t = parts.slice(i, last + 1).map(x => x.t).join(''); out.push(token(t, ph.hit)); before = ph.hit; lastWord = fold(t); i = last; continue; }
    const f = fold(p.t), hits = lx.look(f), exact = hits.filter(h => h.form.toLowerCase() === p.t.toLowerCase().replace(/'/g, '’')), pool = exact.length ? exact : hits, g = lx.grammar.get(p.t.toLowerCase().replace(/'/g, '’'));
    if (/^\p{Lu}/u.test(p.t) && lastWord && !exact.length && !g || !pool.length && !g) { out.push({ text: p.t, say: respell(p.t) }); lastWord = f; before = null; continue; }
    const h = choose(pool, lastWord, before, g !== undefined); if (!h && g !== undefined) { out.push({ text: p.t, lemma: p.t.toLowerCase().replace(/'/g, '’'), en: g, say: respell(p.t) }); lastWord = f; before = null; continue; }
    if (h) { out.push(token(p.t, h)); before = h; } lastWord = f;
  }
  return out;
}
function choose(l: Hit[], prev: string, before: Hit | null, grammar: boolean): Hit | null {
  const det = /^(un|une|le|la|l'|les|des|du|de|d'|ce|cet|cette|ces|mon|ma|mes|ton|ta|tes|son|sa|ses|votre|vos|notre|nos|leur|leurs|au|aux|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quelques)$/.test(prev), pro = /^(je|j'|tu|t'|il|elle|on|nous|vous|ils|elles|c'|ne|n'|me|m'|te|se|s'|ca|qui|y|en|lui)$/.test(prev);
  if (grammar && !(pro && l.some(h => h.e.pos === 'v') && !/^(en|y|le|la|les|l'|leur|pas|plus)$/.test(fold(l[0].form)))) { const v = l.find(h => h.e.pos === 'v'); if (!(v && pro)) return null; if (/^(vous|nous|tu|en|y|le|la|les|son|sur|dans|pas)$/.test(fold(v.form))) return null; }
  const score = (h: Hit) => { const e = h.e; return (e.pos === 'n' && det ? 4 : 0) + (e.pos === 'v' && pro ? 5 : 0) + (e.pos === 'a' && before?.e.pos === 'n' ? 3 : 0) + (e.pos === 'a' && before?.e.lemma === 'être' ? 3 : 0) + (h.t === 'pp' && (before?.e.lemma === 'avoir' || before?.e.lemma === 'être') ? 2.5 : 0) + (e.pos === 's' && e.c ? 1 : 0) + (e.pos === 'n' ? 0.6 : 0) + (e.pos === 'a' ? 0.5 : 0) + (h.t === 'pres' || h.t === 'inf' ? 0.3 : 0) + (e.lemma === 'être' ? 1 : 0) - (/familiar|slang/.test(e.en) ? 0.2 : 0); };
  return [...l].sort((a, b) => score(b) - score(a))[0] ?? null;
}
function token(text: string, h: Hit): Token {
  const e = h.e, t: Token = { text, lemma: h.fem && (e as Noun).fem ? (e as Noun).fem! : e.lemma, en: e.en, say: respell(text, e.pos === 'v' && h.who === 5) };
  if (e.pos === 'n') { t.note = `${e.fem && h.fem ? 'feminine' : e.g === 'f' ? 'feminine' : 'masculine'}${h.pl ? ', plural' : ''}`; if (e.check) t.check = e.check; } else if (e.pos === 'v' && h.t && TNAME[h.t]) t.note = `${(e as Verb).lemma}, ${TNAME[h.t]}`; return t;
}
