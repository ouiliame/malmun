import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Sim, type HearContext, type Meaning } from '../../src/core';
import { parse } from '../../src/lang/ko/parse';
import { modules } from '../../src/modules';
import { brief, context, world } from './brief';

/** The other tests read Korean in a town without residents or goods. Here the names of the whole town are in the word list, and nothing may change because somebody is called 하나. */
describe('Korean, heard in the town as shipped', () => {
  const ko = new Sim('yunpo', 'one', modules).service('ko');
  const run = (row: string, read: (t: string, c: HearContext) => Meaning): string => {
    const at = row.indexOf('|'), place = row.slice(0, at), c = context((place.replace('!', '') || null) as never), parts = row.slice(at + 1).split('>>').map(s => s.trim()), last = parts.pop()!; if (place.startsWith('!')) c.listener!.born = c.now - 6 * 84 * 86400;
    parts.forEach((p, i) => { const them = p.startsWith('~'), m = read(p.replace('~', ''), them ? { ...c, speaker: c.listener!, listener: c.speaker } : c); c.before.push({ id: i + 1, at: c.now, lang: 'ko', by: them ? 'p:other' : 'p:player', to: [], place: null, text: p, meaning: m, tokens: [], en: '' }); }); return brief(read(last, c));
  }, town = (row: string) => run(row, (t, c) => ko.parse(t, c));
  it('means what it means anywhere', () => {
    const odd: string[] = []; for (const l of readFileSync(new URL('./newcomer.txt', import.meta.url), 'utf8').split('\n').filter(Boolean)) { const said = l.split(' => ')[0], a = run(said, (t, c) => parse(t, c, world)), b = town(said); if (a !== b) odd.push(`${said}: ${a} / ${b}`); } expect(odd).toEqual(['bath|목욕탕 표 한 장 주세요: order item.ticket×1 / order item.bath_ticket×1']);
  });
  it('one is a number before it is a neighbour', () => {
    expect(town('restaurant|돼지국밥 두 개 주세요 >> 아니요, 하나만 주세요')).toBe('no | order [to] food.pork_soup×1'); expect(town('restaurant|하나 더 주세요')).toMatch(/^order/); expect(town('|하나 씨 어디 있어요?')).toMatch(/who=(p:|person\.person"하나")/);
  });
});
