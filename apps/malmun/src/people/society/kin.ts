import type { Bond, BondKind, LocalText, Person, PersonId } from '../../core';
import { closed } from './names';
import { roleOf } from './jobs';
import type { Kin } from './types';

const BACK: Record<BondKind, BondKind> = { spouse: 'spouse', partner: 'partner', parent: 'child', child: 'parent', sibling: 'sibling', grandparent: 'grandchild', grandchild: 'grandparent', friend: 'friend', colleague: 'colleague', boss: 'employee', employee: 'boss', neighbour: 'neighbour', classmate: 'classmate', ex: 'ex' };
export const keyOf = (a: PersonId, b: PersonId, k: BondKind) => `${a}|${b}|${k}`;
/** All bonds, both directions, indexed by person. bonds.of(me) gives what I am to others: kind 'parent' means the other is my child. */
export class Bonds {
  private m = new Map<PersonId, Map<string, Bond>>(); private base = new Set<string>(); private live = false;
  added = new Map<string, Bond>(); removed = new Set<string>();
  private sorted = new Map<PersonId, Bond[]>();
  /** In a fixed order, so a loaded game goes on exactly like the one that was saved. */
  private list(who: PersonId): Bond[] { let l = this.sorted.get(who); if (!l) { l = [...(this.m.get(who) ?? [])].sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(x => x[1]); this.sorted.set(who, l); } return l; }
  of(who: PersonId): Bond[] { return [...this.list(who)]; }
  has(a: PersonId, b: PersonId, k: BondKind): boolean { return !!this.m.get(a)?.has(keyOf(a, b, k)); }
  /** Whom this person is `kind` to: who(me, 'parent') are my children. */
  who(a: PersonId, k: BondKind): PersonId[] { const out: PersonId[] = []; for (const b of this.list(a)) if (b.kind === k) out.push(b.b); return out; }
  private put(b: Bond): boolean { const k = keyOf(b.a, b.b, b.kind); let m = this.m.get(b.a); if (!m) this.m.set(b.a, (m = new Map())); if (m.has(k)) return false; m.set(k, b); this.sorted.delete(b.a); if (!this.live) this.base.add(k); else { this.added.set(k, b); this.removed.delete(k); } return true; }
  private cut(a: PersonId, b: PersonId, k: BondKind): boolean { const key = keyOf(a, b, k); if (!this.m.get(a)?.delete(key)) return false; this.sorted.delete(a); if (this.live) { this.added.delete(key); if (this.base.has(key)) this.removed.add(key); } return true; }
  /** Stores both directions; false when it was there already. */
  tie(a: PersonId, b: PersonId, kind: BondKind, since: number): boolean { if (a === b) return false; const x = this.put({ a, b, kind, since }); this.put({ a: b, b: a, kind: BACK[kind], since }); return x; }
  untie(a: PersonId, b: PersonId, kind: BondKind): boolean { const x = this.cut(a, b, kind); this.cut(b, a, BACK[kind]); return x; }
  /** From here on, changes are remembered as differences from the generated town. */
  settle(): void { this.live = true; }
  save() { return { added: [...this.added].sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(x => x[1]), removed: [...this.removed].sort() }; }
  load(added: Bond[], removed: string[]): void {
    this.sorted.clear();
    for (const [k, b] of this.added) this.m.get(b.a)?.delete(k); this.added.clear(); this.removed.clear();
    for (const k of removed) { const a = k.slice(0, k.indexOf('|')) as PersonId; this.m.get(a)?.delete(k); this.removed.add(k); }
    for (const b of added) { const k = keyOf(b.a, b.b, b.kind); let m = this.m.get(b.a); if (!m) this.m.set(b.a, (m = new Map())); m.set(k, b); this.added.set(k, b); }
  }
}

// ---------- names of kinship ----------
// Steps from a person outward: P to a parent, C to a child, B to a brother or sister, S to a spouse.
interface Found { key: string; path: PersonId[] }
type Look = (id: PersonId) => Person;
const MAX: Record<string, number> = { P: 1, C: 1, S: 1, B: 1.5, PP: 2, CC: 2, SP: 2, CS: 2, PB: 2.5, BC: 2.5, SB: 2.5, BS: 2.5, PBS: 3, SBC: 3, PBC: 3.5, CSP: 3.5, SPP: 3.5, SBS: 3.5 };
const T = (text: string, en: string): LocalText => ({ text, en });
export function kinOf(bonds: Bonds, who: Look, a: PersonId, b: PersonId): (Kin & { path: PersonId[] }) | null {
  if (a === b) return null; let best = null as Found | null; const starts = Object.keys(MAX);
  const near = (id: PersonId, s: string): PersonId[] => (s === 'P' ? bonds.who(id, 'child') : s === 'C' ? bonds.who(id, 'parent') : s === 'B' ? bonds.who(id, 'sibling') : bonds.who(id, 'spouse'));
  let edge: { id: PersonId; key: string; path: PersonId[] }[] = [{ id: a, key: '', path: [a] }];
  for (let depth = 0; depth < 3; depth++) {
    const next: typeof edge = [];
    for (const e of edge) for (const s of ['S', 'P', 'C', 'B']) { const key = e.key + s; if (!starts.some(k => k.startsWith(key))) continue; for (const id of near(e.id, s)) { if (e.path.includes(id)) continue; const n = { id, key, path: [...e.path, id] }; if (id === b && MAX[key] && (!best || MAX[key] < MAX[best.key])) best = n; next.push(n); } }
    if (best) break; edge = next;
  }
  if (!best) return null; const word = kinWord(best.key, best.path.map(who)); return { key: best.key, word, steps: MAX[best.key], path: best.path };
}
function kinWord(key: string, p: Person[]): LocalText { return p[0].speaks.ko !== undefined && p[0].speaks.fr === undefined ? koKin(key, p) : frKin(key, p); }
const older = (a: Person, b: Person) => a.born < b.born;
function koKin(key: string, p: Person[]): LocalText {
  const me = p[0], x = p[p.length - 1], f = x.sex === 'f', mid = p[1], her = me.sex === 'f', mum = mid?.sex === 'f';
  switch (key) {
    case 'P': return f ? T('어머니', 'mother') : T('아버지', 'father');
    case 'C': return f ? T('딸', 'daughter') : T('아들', 'son');
    case 'S': return f ? T('아내', 'wife') : T('남편', 'husband');
    case 'B': return older(x, me) ? (f ? T(her ? '언니' : '누나', 'older sister') : T(her ? '오빠' : '형', 'older brother')) : f ? T('여동생', 'younger sister') : T('남동생', 'younger brother');
    case 'PP': return mum ? (f ? T('외할머니', 'grandmother, mother’s side') : T('외할아버지', 'grandfather, mother’s side')) : f ? T('할머니', 'grandmother') : T('할아버지', 'grandfather');
    case 'CC': return mum ? (f ? T('외손녀', 'granddaughter, a daughter’s child') : T('외손자', 'grandson, a daughter’s child')) : f ? T('손녀', 'granddaughter') : T('손자', 'grandson');
    case 'SP': return her ? (f ? T('시어머니', 'mother-in-law') : T('시아버지', 'father-in-law')) : f ? T('장모님', 'mother-in-law') : T('장인어른', 'father-in-law');
    case 'CS': return f ? T('며느리', 'daughter-in-law') : T('사위', 'son-in-law');
    case 'PB': return f ? T(mum ? '이모' : '고모', mum ? 'aunt, mother’s sister' : 'aunt, father’s sister') : mum ? T('외삼촌', 'uncle, mother’s brother') : older(x, mid) ? T('큰아버지', 'uncle, father’s older brother') : T('작은아버지', 'uncle, father’s younger brother');
    case 'BC': case 'SBC': return T('조카', f ? 'niece' : 'nephew');
    case 'SB': return her ? (f ? T('시누이', 'sister-in-law') : older(x, mid) ? T('아주버님', 'brother-in-law') : T('시동생', 'brother-in-law')) : f ? (older(x, mid) ? T('처형', 'sister-in-law') : T('처제', 'sister-in-law')) : T('처남', 'brother-in-law');
    case 'BS': return f ? (her ? T(older(mid, me) ? '새언니' : '올케', 'sister-in-law') : older(mid, me) ? T('형수님', 'sister-in-law') : T('제수씨', 'sister-in-law')) : her ? T(older(mid, me) ? '형부' : '제부', 'brother-in-law') : T(older(mid, me) ? '매형' : '매제', 'brother-in-law');
    case 'PBS': { const sib = p[2]; return mum ? (f ? T('외숙모', 'aunt by marriage') : T('이모부', 'uncle by marriage')) : f ? (older(sib, mid) ? T('큰어머니', 'aunt by marriage') : T('작은어머니', 'aunt by marriage')) : T('고모부', 'uncle by marriage'); }
    case 'PBC': return T('사촌', 'cousin');
    case 'CSP': return T('사돈', 'the parent of a son- or daughter-in-law');
    case 'SPP': return f ? T(her ? '시할머니' : '처할머니', 'grandmother-in-law') : T(her ? '시할아버지' : '처할아버지', 'grandfather-in-law');
    default: return T('친척', 'relative by marriage');
  }
}
function frKin(key: string, p: Person[]): LocalText {
  const x = p[p.length - 1], f = x.sex === 'f', g = (ff: string, m: string, ef: string, em: string) => (f ? T(ff, ef) : T(m, em));
  switch (key) {
    case 'P': return g('mère', 'père', 'mother', 'father'); case 'C': return g('fille', 'fils', 'daughter', 'son'); case 'S': return g('femme', 'mari', 'wife', 'husband');
    case 'B': return g('sœur', 'frère', 'sister', 'brother'); case 'PP': return g('grand-mère', 'grand-père', 'grandmother', 'grandfather'); case 'CC': return g('petite-fille', 'petit-fils', 'granddaughter', 'grandson');
    case 'SP': return g('belle-mère', 'beau-père', 'mother-in-law', 'father-in-law'); case 'CS': return g('belle-fille', 'gendre', 'daughter-in-law', 'son-in-law'); case 'PB': case 'PBS': return g('tante', 'oncle', 'aunt', 'uncle');
    case 'BC': case 'SBC': return g('nièce', 'neveu', 'niece', 'nephew'); case 'SB': case 'BS': case 'SBS': return g('belle-sœur', 'beau-frère', 'sister-in-law', 'brother-in-law'); case 'PBC': return g('cousine', 'cousin', 'cousin', 'cousin');
    case 'CSP': return { ...g('belle-famille', 'belle-famille', 'mother of a child’s spouse', 'father of a child’s spouse'), check: 'French has no everyday word for this' }; case 'SPP': return g('grand-mère par alliance', 'grand-père par alliance', 'grandmother-in-law', 'grandfather-in-law');
    default: return T('parent par alliance', 'relative by marriage');
  }
}

// ---------- what to call someone ----------
/** 민준 → 민준아, 서아 → 서아야. Names from abroad stay as they are. */
export const calling = (p: Person): string => (p.name.family && p.name.given.length <= 2 && !/[^가-힣]/.test(p.name.given) ? p.name.given + (closed(p.name.given) ? '아' : '야') : p.name.given);
export function addressKo(a: Person, b: Person, kin: Kin | null, bonds: Bonds, now: number, year: number, stranger: boolean, runs: boolean): LocalText {
  const x = (now - a.born) / year, y = (now - b.born) / year, f = b.sex === 'f', her = a.sex === 'f', first = b.name.latin.split(' ').slice(-1)[0], name = T(calling(b), first), ssi = T(`${b.name.given} 씨`, first), call = b.job ? roleOf(b.job.role).call ?? (runs ? '사장님' : undefined) : undefined;
  if (kin) switch (kin.key) {
    case 'P': return f ? T(x < 30 || her ? '엄마' : '어머니', 'Mum') : T(x < 30 || her ? '아빠' : '아버지', 'Dad');
    case 'PP': case 'SPP': return f ? T('할머니', 'Grandma') : T('할아버지', 'Grandpa');
    case 'S': return x >= 40 ? T('여보', 'dear') : T('자기야', 'darling');
    case 'B': return b.born < a.born ? (f ? T(her ? '언니' : '누나', 'big sister') : T(her ? '오빠' : '형', 'big brother')) : name;
    case 'C': case 'CC': case 'BC': case 'SBC': return y > 45 ? T(b.name.given, first) : name;
    case 'SP': return f ? T(her ? '어머님' : '장모님', 'Mother') : T(her ? '아버님' : '장인어른', 'Father');
    case 'CS': return f ? { text: '아가', en: 'dear', check: 'traditional; younger families use the name' } : T('김이박'.includes(b.name.family) ? `${b.name.family} 서방` : `${b.name.family || b.name.given} 서방`, 'son');
    case 'PBC': return b.born < a.born ? (f ? T(her ? '언니' : '누나', 'big cousin') : T(her ? '오빠' : '형', 'big cousin')) : name;
    case 'CSP': return f ? T('사부인', 'madam') : T('사돈어른', 'sir');
    case 'SB': if (her) return f ? (b.born < a.born ? T('형님', 'sister') : T('아가씨', 'sister')) : kin.word.text === '아주버님' ? T('아주버님', 'brother') : T('도련님', 'brother'); return f ? kin.word : T('처남', 'brother');
    case 'BS': return kin.word.text === '새언니' ? T('언니', 'sister') : kin.word;
    default: return kin.word;
  }
  if (bonds.has(a.id, b.id, 'partner')) return T('자기야', 'darling');
  if (y < 13) return stranger ? (x < 13 ? T('야', 'hey') : T('꼬마야', 'little one')) : name;
  if (y < 19) return stranger ? (x < 13 ? (f ? T(her ? '언니' : '누나', 'big sister') : T(her ? '오빠' : '형', 'big brother')) : T('학생', 'student')) : x < 19 && b.born < a.born - year ? (f ? T(her ? '언니' : '누나', 'big sister') : T(her ? '오빠' : '형', 'big brother')) : name;
  if (x < 13) return call && bonds.has(b.id, a.id, 'boss') ? T(call, 'sir') : b.job?.role === 'job.teacher' ? T('선생님', 'teacher') : y > 64 ? (f ? T('할머니', 'Grandma') : T('할아버지', 'Grandpa')) : y > 32 ? (f ? T('아주머니', 'ma’am') : T('아저씨', 'mister')) : f ? T(her ? '언니' : '누나', 'big sister') : T(her ? '오빠' : '형', 'big brother');
  if (!stranger && (bonds.has(a.id, b.id, 'friend') || bonds.has(a.id, b.id, 'classmate'))) return Math.abs(x - y) < 1.5 || y < x ? name : y - x < 15 ? (f ? T(her ? '언니' : '누나', 'big sister') : T(her ? '오빠' : '형', 'big brother')) : f ? T('이모님', 'auntie') : T('형님', 'elder brother');
  if (call) return T(call, call === '사장님' ? 'boss' : call === '선생님' ? 'sir or madam' : roleOf(b.job!.role).en);
  if (y >= 70 && x < 60) return T('어르신', 'sir or madam'); if (stranger) return y < 35 ? T('저기요', 'excuse me') : T('선생님', 'sir or madam');
  return y > x + 15 ? T(`${b.name.given} 선생님`, first) : ssi;
}
export function addressFr(a: Person, b: Person, kin: Kin | null, bonds: Bonds, now: number, year: number, stranger: boolean, _runs: boolean): LocalText {
  const x = (now - a.born) / year, y = (now - b.born) / year, f = b.sex === 'f', name = T(b.name.given, b.name.given), m = f ? T('madame', 'madam') : T('monsieur', 'sir');
  if (kin) switch (kin.key) {
    case 'P': return f ? T('maman', 'Mum') : T('papa', 'Dad'); case 'PP': return f ? T('mamie', 'Grandma') : T('papi', 'Grandpa');
    case 'S': return x > 30 ? (f ? T('chérie', 'darling') : T('chéri', 'darling')) : T('mon cœur', 'sweetheart'); case 'PB': return x < 14 ? (f ? T(`tata ${b.name.given}`, `Auntie ${b.name.given}`) : T(`tonton ${b.name.given}`, `Uncle ${b.name.given}`)) : name;
    case 'CC': return f ? T('ma puce', 'sweetie') : T('mon grand', 'big boy'); default: return name;
  }
  if (bonds.has(a.id, b.id, 'partner')) return f ? T('ma chérie', 'darling') : T('mon chéri', 'darling');
  if (y < 13) return stranger ? (x < 13 ? T('hé', 'hey') : f ? T('ma petite', 'little one') : T('mon petit', 'little one')) : name;
  if (y < 18) return stranger ? (f ? T('mademoiselle', 'miss') : T('jeune homme', 'young man')) : name;
  if (b.job?.role === 'job.doctor') return T('docteur', 'doctor'); if (b.job?.role === 'job.priest') return T('mon père', 'Father'); if (x < 11 && b.job?.role === 'job.teacher') return f ? T('maîtresse', 'miss') : T('maître', 'sir');
  if (b.job?.role === 'job.mayor' && !bonds.has(a.id, b.id, 'friend')) return f ? T('madame la maire', 'madam mayor') : T('monsieur le maire', 'mister mayor');
  if (stranger) return m; if (['friend', 'classmate', 'colleague', 'ex'].some(k => bonds.has(a.id, b.id, k as BondKind))) return name;
  return T(`${m.text} ${b.name.family}`, `${f ? 'Mrs' : 'Mr'} ${b.name.family}`);
}
