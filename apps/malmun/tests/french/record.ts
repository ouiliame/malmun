/** Writes tests/french/reading.txt anew from its own sentences: npx tsx tests/french/record.ts. Read the diff before keeping it. */
import { readFileSync, writeFileSync } from 'node:fs';
import { fr, hear, read } from './kit';
const f = new URL('./reading.txt', import.meta.url), out = readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => { const [k, t] = l.split('|', 2); const s = t.split(' => ')[0].trim(); return `${k}|${s} => ${read(fr.parse(s, hear(k)))}`; });
writeFileSync(f, `${out.join('\n')}\n`); console.log(out.length);
