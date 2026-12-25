import { describe, expect, test } from 'vitest';
import type { PlaceKind } from '../../src/core';
import { PROMPTS, type Prompt } from '../../src/lang/talk/prompts';
import { fr, hear, line } from '../french/kit';
import { context, read, world } from '../korean/brief';
import { parse } from '../../src/lang/ko/parse';

/** Where each sentence is offered, when that decides how it is read, and what was ordered before it. */
const AT: Record<string, PlaceKind> = { take_room: 'agency', other_room: 'agency', cheap_room: 'agency', total: 'agency', see_room: 'agency', rent_less: 'agency', think: 'agency', room: 'agency', good: 'restaurant', menu: 'restaurant', here: 'cafe', away: 'cafe', cash: 'market', card: 'market', only_one: 'market', cancel: 'market', here_work: 'restaurant', look: 'clothes', wallet: 'police', stolen: 'police', lost: 'police', ill: 'pharmacy' };
describe('every sentence the game suggests is one it understands', () => {
  for (const [key, p] of Object.entries(PROMPTS.ko) as [string, Prompt][]) for (const text of new Set([p[0], p[1]])) test(`ko ${key}: ${text}`, () => {
    const c = context(AT[key] ?? null); if (key === 'only_one') c.before.push({ id: 1, at: 0, lang: 'ko', by: 'p:player', to: [], place: null, text: '', en: '', tokens: [], meaning: read('사과 네 개 주세요', 'market') }); const m = parse(text, c, world);
    expect(m.acts.map(a => (a.act === 'report' && key === 'lost' ? 'help_me' : a.act))).toContain(p[3]); expect(m.clarity).toBeGreaterThan(0.8); expect(m.slips.filter(s => s.kind !== 'register')).toEqual([]); if (key === 'only_one') expect(m.acts.at(-1)).toMatchObject({ lines: [{ change: 'to', qty: { n: 1 } }] });
  });
  for (const [key, p] of Object.entries(PROMPTS.fr) as [string, Prompt][]) for (const text of new Set([p[0], p[1]])) test(`fr ${key}: ${text}`, () => {
    const m = fr.parse(text, hear(AT[key] ?? '', key === 'only_one' ? [line('p:player', fr.parse('Quatre croissants', hear('market')))] : []));
    expect(m.acts.map(a => a.act)).toContain(p[3]); expect(m.clarity).toBeGreaterThan(0.8); expect(m.slips).toEqual([]); if (key === 'only_one') expect(m.acts.at(-1)).toMatchObject({ lines: [{ change: 'to', qty: { n: 1 } }] });
  });
});
