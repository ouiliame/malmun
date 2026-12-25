import type { Act, HearContext, Line, Meaning, Person, Place, PlaceKind, Prop, Ref, Utterance } from '../../src/core';
import { parse, type World } from '../../src/lang/ko/parse';

const ref = (r?: Ref): string => !r ? '' : r.ref === 'kind' ? `${r.near ? (r.near === 'here' ? 'this ' : 'that ') : ''}${r.concept}${r.name ? `"${r.name}"` : ''}${r.of ? ` of ${ref(r.of)}` : ''}` : r.ref === 'unknown' ? `?${r.text}` : 'id' in r ? r.id : r.ref;
const line = (l: Line) => `${l.change ? `[${l.change}] ` : ''}${ref(l.what)}×${l.qty.vague === 'all' ? 'all' : l.qty.n}${l.instead ? ` instead of ${ref(l.instead)}` : ''}${l.mods.map(m => (m.not ? ' -' : ' +') + m.concept).join('')}`;
export const prop = (p?: Prop): string => !p ? '' : [p.not ? '!' : '', p.pred, p.mode ? `(${p.mode})` : '', p.tense && p.tense !== 'now' ? `[${p.tense}]` : '', ...(['who', 'what', 'to', 'where', 'with'] as const).map(k => (p[k] ? ` ${k}=${ref(p[k])}` : '')), p.amount ? ` n=${p.amount.n}` : '', p.money !== undefined ? ` ₩${p.money}` : '', p.when ? ` when=${p.when.concept ?? ''}${p.when.at !== undefined ? `@${(p.when.at / 3600) % 24}` : ''}` : '', p.how ? ` how=${p.how.map(h => (h.not ? '-' : '') + h.concept)}` : '', p.because ? ` because(${prop(p.because)})` : ''].join('');
/** One line that shows everything a test should pin. */
export const brief = (m: Meaning): string => m.acts.map((a: Act) => {
  const x = a as unknown as Record<string, never> & { lines?: Line[]; prop?: Prop; what?: Ref | string; for?: Prop; at?: Ref; who?: Ref; why?: Prop };
  return a.act + (x.lines ? ` ${x.lines.map(line).join(', ')}` : '') + (x.how ? ` ${x.how}` : '') + (x.time ? ` ${x.time}` : '') + (x.seek ? ` ${x.seek}?` : '') + (x.want ? ` ${x.want}` : '') + (x.of ? ` "${x.of}"` : '') + (x.prop ? ` ${prop(x.prop)}` : '') + (typeof x.what === 'object' ? ` ${ref(x.what)}` : x.what ? ` ${x.what}` : '') + (x.quality ? ` ${x.quality}` : '') + (x.offer !== undefined ? ` ₩${x.offer}` : '') + (x.money !== undefined ? ` ₩${x.money}` : '') + (x.deposit !== undefined ? ` deposit ₩${x.deposit}` : '') + (x.months ? ` ${x.months}mo` : '') + (x.by ? ` ${x.by}` : '') + (x.less ? ' less' : '') + (x.split ? ' split' : '') + (x.name ? ` "${x.name}"` : '') + (x.from ? ` from ${x.from}` : '') + (x.job ? ` ${x.job}` : '') + (x.for ? ` for ${prop(x.for)}` : '') + (x.why ? ` why ${prop(x.why)}` : '') + (x.until ? ` until ${(x.until as { concept?: string }).concept}` : '');
}).join(' | ') || '(nothing)';

const NOW = 8 * 86400 + 10 * 3600;
const person = (id: `p:${string}`, x: Partial<Person> = {}): Person => ({ id, name: { family: '김', given: '수진', latin: 'Sujin Kim' }, sex: 'f', born: NOW - 45 * 84 * 86400, look: 1, temper: { warm: 0, calm: 0, formal: 0, curious: 0, proud: 0, thrifty: 0 }, household: null, job: null, needs: { fed: 1, rested: 1, health: 1, mood: 1, warmth: 1, clean: 1, company: 1 }, money: 0, pose: { x: 0, y: 0, z: 0, yaw: 0 }, place: null, floor: 0, doing: { act: 'stand', since: 0 }, speaks: { ko: 1 }, likes: [], dislikes: [], ...x });
const SELLS: PlaceKind[] = ['cafe', 'restaurant', 'market', 'bakery', 'pharmacy', 'convenience', 'grocer', 'clothes', 'bar'];
export function context(kind: PlaceKind | null = null, before: Meaning | null = null): HearContext {
  const place = kind ? ({ id: 'pl:1', kind, name: { text: '가게', en: 'shop' }, quarter: 'q', floor: 0, area: { x0: 0, z0: 0, x1: 1, z1: 1 }, doors: [], sells: SELLS.includes(kind) ? ['x'] : [], staff: [], capacity: 9 } as Place) : null;
  const other = person('p:other', kind && kind !== 'home' ? { job: { place: 'pl:1', role: kind === 'police' ? 'job.police_officer' : 'job.employee', shifts: [], wage: 0, since: 0 } } : {});
  return { speaker: person('p:player'), listener: other, place, now: NOW, near: [], before: before ? [{ id: 1, at: NOW, lang: 'ko', by: 'p:other', to: ['p:player'], place: null, text: '', meaning: before, tokens: [], en: '' } as Utterance] : [] };
}
export const world: World = { ref: () => null, casualIsFine: () => true };
export const read = (text: string, kind: PlaceKind | null = null, before: Meaning | null = null, w = world): Meaning => parse(text, context(kind, before), w);
