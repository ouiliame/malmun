import type { HearContext, Meaning, Person, SpeakContext, Utterance } from '../../src/core';
import { Rng } from '../../src/core/rng';
import { french } from '../../src/lang/fr/service';

/** A small town square: four people, two places, no simulation. Fast. */
export const NOW = 60 * 86400 + 9.5 * 3600;
const P = (id: string, given: string, family: string, sex: string, age: number, job: unknown = null) => ({ id, name: { given, family, latin: given }, sex, born: NOW - age * 84 * 86400, job, temper: {} }) as unknown as Person;
export const people = new Map<string, Person>([['p:1', P('p:1', 'Hélène', 'Moreau', 'f', 48, { place: 'pl:b', role: 'job.baker' })], ['p:2', P('p:2', 'Karim', 'Haddad', 'm', 30)], ['p:player', P('p:player', 'Anna', 'Kim', 'f', 27)], ['p:t', P('p:t', 'Hugo', 'Diallo', 'm', 16)]]);
export const bakery = { id: 'pl:b', kind: 'bakery', name: { text: 'Boulangerie Moreau', en: 'Moreau’s bakery' }, sells: ['x'] };
const sim = { now: NOW, itemTypes: new Map(), items: new Map(), concepts: new Map(), people, service: () => ({ current: () => null }), plan: { lang: 'fr', brief: { streets: [{ name: { text: 'rue Haute', en: 'Upper Street' } }], quarters: [] }, places: new Map<string, unknown>([["pl:h", { id: 'pl:h', kind: 'market', name: { text: 'les Halles', en: 'the Market Hall' } }], ['pl:b', bakery]]) } };
export const fr = french(sim as never);
export const hear = (kind = '', before: Utterance[] = []): HearContext => ({ speaker: people.get('p:player')!, listener: people.get('p:1')!, place: kind ? ({ kind, sells: /home|police|agency/.test(kind) ? [] : ['x'], id: 'pl:x' } as never) : null, before, now: NOW, near: [] });
export const speak = (o: Partial<SpeakContext> = {}): SpeakContext => ({ speaker: people.get('p:2')!, listener: people.get('p:player')!, speech: 'polite', now: NOW, place: null, rng: Rng.of('x'), ...o });
export const line = (by: string, meaning: Meaning, text = ''): Utterance => ({ id: 1, at: NOW, lang: 'fr', by: by as never, to: [], place: null, text, meaning, tokens: [], en: '' });
const R = (r: Record<string, unknown>): string => r.ref === 'kind' ? `${r.concept}${r.near ? `~${r.near}` : ''}${r.of ? `<${R(r.of as never)}>` : ''}${r.name ? `:${r.name}` : ''}` : r.ref === 'unknown' ? `?${r.text}` : String(r.id ?? r.ref);
/** One readable line per meaning, for comparing. */
export const show = (o: unknown): string => Array.isArray(o) ? `[${o.map(show).join(' ')}]` : o && typeof o === 'object' ? ('ref' in o ? R(o as never) : 'n' in o && !('act' in o) ? `x${(o as { n: number }).n}${(o as { unit?: string }).unit ?? ''}${(o as { vague?: string }).vague ?? ''}` : `{${Object.entries(o).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length)).map(([k, v]) => `${k}:${show(v)}`).join(' ')}}`) : String(o);
export const read = (m: Meaning): string => `${m.acts.map(show).join(' ')} ${m.manner.level}${m.slips.length ? ` | ${m.slips.map(s => `${s.kind}:${s.got}>${s.better}`).join('; ')}` : ''}${m.lost.length ? ` | lost ${m.lost.join(' ')}` : ''}`;
