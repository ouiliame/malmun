// Copies src to dist, with the data and the character font inlined so the page opens from file://.
import { readFileSync as rd, writeFileSync as wr, mkdirSync, copyFileSync } from 'node:fs';
const S = new URL('./src/', import.meta.url), O = new URL('./dist/', import.meta.url); mkdirSync(O, { recursive: true });
const d = JSON.parse(rd(new URL('data.json', S)));
// Definitions in the source were cut at 28 characters. Drop the broken last word and any dangling joiner.
const clip = (g) => {
  if (g.length < 28) return g;
  let w = g.split(' ').slice(0, -1);
  while (w.length > 1 && /^(of|or|and|the|a|an|to|in|on|for|as|with|equal|more|two|human)$/.test(w.at(-1))) w.pop();
  return w.join(' ').replace(/[,;(]+$/, '') + '…';
};
const gloss = Object.fromEntries(d.chars.map((r) => [r[0], clip(r[9])]));
const chars = d.chars.map((r) => r.slice(0, 9));
wr(new URL('data.js', O), 'const DATA=' + JSON.stringify({ chars, gloss, words: d.words, specimens: d.specimens, source: d.source }) + ';\n');
wr(new URL('font.css', O), `@font-face{font-family:Hanja;font-display:block;src:url(data:font/woff2;base64,${rd(new URL('hanja-subset.woff2', S)).toString('base64')}) format("woff2")}\n`);
for (const f of ['index.html', 'style.css', 'engine.js', 'glyphs.js', 'app.js']) copyFileSync(new URL(f, S), new URL(f, O));
