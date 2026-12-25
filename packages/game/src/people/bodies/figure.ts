import { clamp, dateOf, lerp, Rng, smooth, YEAR, type CityId, type GameTime, type Person, type PersonId, type Season } from '../../core';

/** What someone looks like without clothes and mood: settled by the `look` number, sex, age and, when known, the parents. */
export interface Figure {
  age: number; f: boolean; /** Metres from sole to crown. */ tall: number; /** Head size against an adult's. */ head: number;
  /** Lengths against the standard body. */ leg: number; torso: number; arm: number;
  /** Widths against the standard body. */ girth: number; hips: number; waist: number; chest: number; neck: number; limb: number;
  belly: number; bust: number; stoop: number;
  skin: number; hair: number; eye: number; hairstyle: HairId;
  face: { jaw: number; nose: number; noseW: number; eyeSize: number; eyeGap: number; eyeTilt: number; eyeY: number; brow: number; mouthY: number; mouthW: number; lip: number; freckles: number; lines: number; beard: number };
  glasses: boolean;
}
export type HairId = 'crop' | 'side' | 'fringe' | 'buzz' | 'balding' | 'bob' | 'long' | 'wavy' | 'pony' | 'bun' | 'perm' | 'coils' | 'puff' | 'braids' | 'pigtails' | 'pixie' | 'shoulder' | 'wisps';
export interface Kin { mother?: Person; father?: Person; /** Where the family's elders came from, as src/people/society tells it. */ origin?: string }

const SKIN = { ko: [0xf9dcc4, 0xf6d3b8, 0xf2cbab, 0xecc09c, 0xe3b38c], light: [0xf7d3bd, 0xf3c9ae, 0xeebf9f, 0xe6b390], olive: [0xe2b08a, 0xd6a077, 0xc68f66], brown: [0xb67c55, 0xa06a46, 0x8c5a3b], deep: [0x7d4f36, 0x68412d, 0x563526] };
const HAIR = { dark: [0x1d1817, 0x231c1a, 0x2a201c], brown: [0x3b2920, 0x53392a, 0x6b4a33], fair: [0x9a7143, 0xb98d56, 0xc9a56c], red: [0x9a4a26, 0xb25c30], grey: [0x8f8b86, 0xb4b0aa, 0xd8d5ce], tint: [0x5a3a2a, 0x7a4f35, 0x4a3038] };
const EYES = { dark: [0x2a1a14, 0x33211a, 0x3d281d], light: [0x4c6a7a, 0x5d7a5c, 0x6f7f86, 0x7a5a34] };
type Tone = keyof typeof SKIN;
/** Skin tones to draw from by where a family's elders lived. Many tones everywhere; none is a rule. */
const TONES: Record<string, Partial<Record<Tone, number>>> = { maghreb: { olive: 6, light: 2.5, brown: 2.5 }, westafrica: { deep: 7, brown: 3 }, portugal: { light: 5, olive: 5 }, vietnam: { ko: 6, olive: 2 }, poland: { light: 1 }, indonesia: { olive: 4, brown: 5 }, uzbekistan: { light: 4, olive: 4, ko: 3 }, philippines: { olive: 5, brown: 4, ko: 1 }, yunpo: { ko: 1 }, clervanne: { light: 88, olive: 9, brown: 2, deep: 1 } };
export const ageOf = (p: Person, now: GameTime) => ((p.died ?? now) - p.born) / YEAR;

const HEIGHT: [number, number][] = [[0, 0.52], [1, 0.75], [2, 0.87], [4, 1.03], [6, 1.16], [8, 1.28], [10, 1.39], [12, 1.5], [14, 1.6], [17, 1.7], [120, 1.7]];
const table = (t: [number, number][], x: number) => { let i = 1; while (i < t.length - 1 && t[i][0] < x) i++; const [a, b] = [t[i - 1], t[i]]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]))); };

export function figureOf(p: Person, city: CityId, now: GameTime, kin: Kin = {}): Figure {
  const r = Rng.of(`figure/${p.look}`), age = ageOf(p, now), f = p.sex === 'f', adult = smooth(11, 18, age), old = smooth(58, 82, age), child = 1 - smooth(3, 15, age);
  const parents = [kin.mother, kin.father].filter((x): x is Person => !!x).map(x => figureOf(x, city, now));
  const from = TONES[kin.origin && kin.origin !== 'local' ? kin.origin : city] ?? TONES[city], tone = r.weighted(Object.keys(from) as Tone[], k => from[k]!); let skin = r.pick(SKIN[tone]);
  if (parents.length) skin = mix(parents[0].skin, parents[parents.length - 1].skin, r.range(0.2, 0.8));
  const darkHair = tone === 'ko' || (kin.origin !== undefined && !['local', 'poland', 'portugal'].includes(kin.origin)) || tone === 'deep' || (tone === 'brown') || (tone === 'olive' && r.chance(0.8));
  let hair = r.pick(darkHair ? HAIR.dark : r.weighted([HAIR.brown, HAIR.fair, HAIR.red, HAIR.dark], h => (h === HAIR.brown ? 60 : h === HAIR.fair ? 22 : h === HAIR.red ? 6 : 12)));
  if (parents.length && !darkHair) hair = r.pick(parents).hair;
  if (age > 17 && age < 60 && r.chance(f ? 0.3 : 0.12)) hair = tone === 'light' ? mix(hair, 0xb98d56, 0.35) : r.pick(HAIR.tint);
  const greyAt = r.range(40, 66), dyes = r.chance(f ? 0.45 : 0.2), grey = smooth(greyAt, greyAt + 16, age) * (dyes ? 0.12 : 1); hair = mix(hair, r.pick(HAIR.grey), grey);
  const eye = tone === 'light' && r.chance(0.55) ? r.pick(EYES.light) : r.pick(EYES.dark);
  const base = f ? 0.955 : 1.03, size = 1 + r.normal(0, 0.034), tall = table(HEIGHT, age) * lerp(1, base, adult) * size * (1 - old * 0.035);
  const head = table([[0, 0.62], [1, 0.74], [2, 0.8], [5, 0.88], [9, 0.93], [14, 0.97], [18, 1], [120, 1]], age) * r.range(0.97, 1.03) * (f ? 1.055 : 1.07);
  // The trunk and legs share what the head and feet leave over. Small children are mostly head and trunk.
  const body = tall - head * 0.265, legShare = lerp(0.565, 0.606, 1 - child) + r.range(-0.012, 0.012), leg = (body * legShare) / 0.87, torso = (body * (1 - legShare)) / 0.565, heavy = r.normal(0, 1), plump = child * 0.12;
  const girth = lerp(tall / 1.7, 1, 0.12) * (1 + clamp(heavy, -1.4, 2.4) * 0.075 + plump) * (f ? 0.94 : 1.03), limb = girth * (f ? 0.95 : 1.04) * (1 + child * 0.12);
  const style = (): HairId => {
    if (age < 1.6) return 'wisps';
    const tight = tone === 'deep' || (tone === 'brown' && r.chance(0.4));
    if (!f) { if (age < 14) return tight ? r.pick(['coils', 'buzz']) : r.pick(['fringe', 'fringe', 'crop', 'side']); if (age > 45 && r.chance(smooth(40, 80, age) * (city === 'yunpo' ? 0.3 : 0.5))) return 'balding'; if (tight) return r.pick(['buzz', 'coils', 'buzz']); return city === 'yunpo' ? r.weighted(['fringe', 'side', 'crop', 'buzz'] as const, k => ({ fringe: age < 38 ? 6 : 1.5, side: 4, crop: 3.5, buzz: 0.5 })[k]) : r.weighted(['side', 'crop', 'buzz', 'shoulder', 'wavy', 'fringe'] as const, k => ({ side: 4, crop: 4, buzz: 1.4, shoulder: 0.4, wavy: 0.5, fringe: 1 })[k]); }
    if (age < 12) return tight ? r.pick(['puff', 'braids', 'pigtails']) : r.pick(['pigtails', 'bob', 'pony', 'braids', 'long']);
    if (tight) return r.pick(['coils', 'puff', 'bun', 'braids', 'coils']);
    if (age > 62) return r.weighted(['perm', 'pixie', 'bob', 'bun', 'crop'] as const, k => ({ perm: city === 'yunpo' ? 5 : 2, pixie: 3, bob: 3, bun: 1.5, crop: 1 })[k]);
    return r.weighted(['bob', 'long', 'wavy', 'pony', 'bun', 'shoulder', 'pixie', 'perm'] as const, k => ({ bob: 4, long: age < 40 ? 4 : 1, wavy: 3, pony: 3, bun: 2.4, shoulder: 3.5, pixie: age > 35 ? 2 : 1, perm: age > 48 && city === 'yunpo' ? 2 : 0.1 })[k]);
  };
  const own = { jaw: r.normal(f ? -0.05 : 0.07, 0.075), nose: r.range(0.75, 1.3), noseW: r.range(0.85, 1.2), eyeSize: r.range(0.9, 1.12), eyeGap: r.range(0.94, 1.07), eyeTilt: r.range(-0.12, 0.12), eyeY: r.range(-0.004, 0.004), brow: r.range(0.75, 1.3) * (f ? 0.78 : 1.1), mouthY: r.range(-0.003, 0.004), mouthW: r.range(0.88, 1.16), lip: f && age > 15 ? r.range(0.25, 0.9) : 0.15, freckles: tone === 'light' && r.chance(0.2) ? r.range(0.4, 1) : 0 };
  if (parents.length) for (const k of ['jaw', 'nose', 'noseW', 'eyeSize', 'eyeGap', 'eyeTilt', 'eyeY', 'mouthW'] as const) own[k] = lerp(own[k], r.pick(parents).face[k], 0.6);
  own.nose *= lerp(0.55, 1, 1 - child) * (1 + old * 0.18); own.eyeSize *= 1 + child * 0.16; own.eyeY -= child * 0.008; own.brow *= 1 - child * 0.35; own.jaw = own.jaw * (1 - child) + child * 0.06; own.mouthW *= 1 - child * 0.14;
  return {
    age, f, tall, head, leg, torso, arm: (tall / 1.7) * lerp(0.93, 1, 1 - child) * r.range(0.985, 1.02), girth, limb, neck: girth * (f ? 0.88 : 1.06) * lerp(0.86, 1, 1 - child),
    hips: girth * lerp(1, f ? 1.06 : 0.95, adult), waist: girth * lerp(1.05, f ? 0.92 : 1.02, adult) * (1 + smooth(35, 65, age) * 0.09), chest: girth * lerp(0.92, f ? 0.93 : 1.09, adult),
    belly: clamp(Math.max(0, heavy) * 0.35 + smooth(38, 62, age) * r.range(0, 0.55) + (age < 5 ? 0.35 : 0)), bust: f ? smooth(12, 17, age) * r.range(0.35, 1) : 0, stoop: old * r.range(0.2, 1),
    skin, hair, eye, hairstyle: style(), face: { ...own, lines: smooth(36, 76, age), beard: !f && age > 19 && (city === 'clervanne' ? r.chance(0.42) : r.chance(0.12)) ? r.range(0.35, 1) : !f && age > 19 ? r.range(0, 0.14) : 0 },
    glasses: r.chance(age < 7 ? 0.05 : age < 40 ? 0.24 : 0.4),
  };
}
export function mix(a: number, b: number, t: number): number { const c = (s: number) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, clamp(t))); return (c(16) << 16) | (c(8) << 8) | c(0); }

// ---------- clothes ----------
/** A dressed person as a list of modelled pieces and the colours they share. */
export interface Outfit { pieces: PieceId[]; top: number; top2: number; bottom: number; shoes: number; accent: number; /** 0 plain 1 fine stripe 2 broad stripe 3 check 4 dots 5 flowers. */ pattern: number; bottomPattern: number; /** 0 summer cloth .. 1 deep winter. */ warmth: number }
export type PieceId = 'tee' | 'shirt' | 'knit' | 'hoodie' | 'blouse' | 'vest' | 'jacket' | 'coat' | 'puffer' | 'dress' | 'pyjama' | 'jeogori' | 'chima' | 'scrubs' | 'trousers' | 'wide' | 'jeans' | 'shorts' | 'skirt' | 'longskirt' | 'tights'
  | 'sneakers' | 'leather' | 'boots' | 'slippers' | 'socks' | 'rubber' | 'apron' | 'scarf' | 'cap' | 'beanie' | 'sunhat' | 'cook' | 'helmet' | 'backpack' | 'tote' | 'satchel' | 'collar';
export interface Scene { city: CityId; now: GameTime; /** Under a roof. */ inside: boolean; /** In their own home. */ home: boolean; act: string; /** The role they are working in right now. */ role?: string; season?: Season; /** Pieces chosen on purpose; they replace the wardrobe's own. */ worn?: Partial<Record<'top' | 'bottom' | 'coat' | 'shoes' | 'head' | 'neck', { piece: PieceId; color?: number }>> }

const WEAR = {
  yunpo: { top: [0xf0ebe0, 0xf6f3ec, 0x3a4250, 0x9fb9a8, 0xc9b7a2, 0xb9c6d4, 0xd98a72, 0x5d6a5a, 0x2c2e33, 0xe2c9c4, 0x7c8ea3, 0xe0b85c], bottom: [0x2c3038, 0x3d4654, 0x8c8172, 0x54606e, 0xcfc5b2, 0x1f2226, 0x6b6a5c], coat: [0x2b2f36, 0x4a4f55, 0xb99a72, 0x35506a, 0x6a7a68, 0xe6dfd2, 0x8a3f3a], accent: [0xc8553d, 0xd9a93c, 0x3c7a68, 0x2b5f8f, 0xe9e2d0, 0x8a4b32, 0x4a4448, 0x8f7a62] },
  clervanne: { top: [0xf4efe2, 0x29405c, 0xc65b3f, 0xd9a441, 0x3f5f4c, 0xe9dcc3, 0x7f9bb0, 0x8c3b3b, 0x2a2c30, 0xb7a68c, 0xe6b9a2, 0x5c6b86], bottom: [0x2a3648, 0x46607c, 0xb59b76, 0x2c2d30, 0x6c5a47, 0x59614a, 0xd8cdb6], coat: [0x24344a, 0xb78d5c, 0x5b4636, 0x3f4f43, 0x2b2b2e, 0x8a4a34, 0xcdbb9a], accent: [0xb8402f, 0xd09a30, 0x2f6b5a, 0x2f5a86, 0xe8dcc4, 0x7a4a2c, 0x9a6a42, 0x3a3436] },
};
const DENIM = [0x4a6584, 0x35495f, 0x7f97ad], SHOE = [0xf1eee6, 0x2a2a2d, 0x5a4030, 0xc9c3b6, 0x7a2f2a, 0x33475c];
const UNIFORM: [RegExp, (o: Outfit, r: Rng) => void][] = [
  [/doctor|physician|pharmac|dentist|vet/, o => { o.pieces = ['shirt', 'trousers', 'leather', 'coat']; o.top = 0xb9cfd8; o.top2 = 0xf6f5f0; o.bottom = 0x3d4654; }], [/nurse|midwife|care/, o => { o.pieces = ['scrubs', 'trousers', 'sneakers']; o.top = o.bottom = 0x6fa3a6; o.shoes = 0xf4f2ec; }],
  [/police|officer|guard/, o => { o.pieces = ['shirt', 'vest', 'trousers', 'boots', 'cap']; o.top = 0x9db6cf; o.top2 = o.accent = o.bottom = 0x22304a; o.shoes = 0x1c1d20; }], [/baker|pastry/, o => { o.pieces = ['tee', 'trousers', 'apron', 'sneakers', 'cook']; o.top = 0xf5f2e9; o.accent = 0xf3efe4; o.bottom = 0x8b98a3; }],
  [/cook|chef|kitchen/, (o, r) => { o.pieces = ['shirt', 'trousers', 'apron', 'leather']; o.top = 0xf4f1e8; o.accent = r.pick([0x34566f, 0x3c4a3e, 0x9c3b2e]); o.bottom = 0x2c2d30; }], [/fish|dock|port|ship|crane/, (o, r) => { o.pieces = ['knit', 'trousers', 'apron', 'rubber', 'beanie']; o.top = r.pick([0x35506a, 0x6a5a48, 0x7f2f2a]); o.accent = 0xd98a2f; o.shoes = 0x2f5d50; o.bottom = 0x3d4654; }],
  [/wait|barista|serv|cafe|bar(tender|man)?$/, (o, r) => { o.pieces = ['shirt', 'trousers', 'apron', 'leather']; o.top = r.pick([0xf4f1e8, 0x2a2c30, 0xe6dfd2]); o.accent = r.pick([0x2f4a3e, 0x23262c, 0x7a4a2c]); o.bottom = 0x2c2d30; }], [/grocer|vendor|market|butcher|florist|seller|shop/, (o, r) => { o.pieces = [r.pick(['knit', 'shirt', 'tee']), 'jeans', 'apron', 'sneakers']; o.accent = r.pick([0x2f6b5a, 0xb8432f, 0x2b5f8f, 0xd9a441]); }],
  [/teacher|clerk|agent|bank|lawyer|office|mayor|professor|librar/, (o, r) => { o.pieces = [r.pick(['shirt', 'blouse', 'knit']), r.pick(['trousers', 'wide']), 'leather']; if (r.chance(0.5)) o.pieces.push('jacket', 'collar'); }], [/driver|post|courier|mechanic|repair|cleaner|worker|builder|smith|factory/, (o, r) => { o.pieces = ['tee', 'jacket', 'trousers', 'boots']; o.top2 = o.bottom = r.pick([0x34566f, 0x4a5a52, 0x6a6255]); if (r.chance(0.5)) o.pieces.push('cap'); }],
];
const HANBOK = [[0xf3e4c4, 0xb8433a], [0xcfe0d2, 0x34566f], [0xf5ead8, 0x2f6b5a], [0xf0c9c6, 0x4a4f7a], [0xe8d9a8, 0x8c3b3b]];

/** Cloth close enough to somebody's skin to be taken for it: much the same hue and no great difference in light. */
export function fleshy(cloth: number, skin: number): boolean {
  const c = [16, 8, 0].map(s => ((cloth >> s) & 255) / 255), k = [16, 8, 0].map(s => ((skin >> s) & 255) / 255), lum = (q: number[]) => q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11, hue = (q: number[]) => Math.atan2(1.732 * (q[1] - q[2]), 2 * q[0] - q[1] - q[2]), sat = (q: number[]) => (Math.max(...q) - Math.min(...q)) / Math.max(...q);
  return sat(c) > 0.07 && sat(c) < 0.6 && Math.abs(hue(c) - hue(k)) < 0.55 && Math.abs(lum(c) - lum(k)) < 0.24;
}
/** What this person has on. The same person keeps a small wardrobe and changes with the day, the weather, the door they walk through and the work they do. */
export function dress(p: Person, g: Figure, s: Scene): Outfit {
  const d = dateOf(s.now, s.city), r = Rng.of(`wardrobe/${p.look}`), today = Rng.of(`wardrobe/${p.look}/${d.day}`), w = WEAR[s.city], season = s.season ?? d.season, cold = season === 'winter' ? 1 : season === 'summer' ? 0 : 0.5, { age, f } = g, kid = age < 13;
  const pal = [r.pick(w.top), r.pick(w.top), r.pick(w.top)], o: Outfit = { pieces: [], top: today.pick(pal), top2: r.pick(w.coat), bottom: r.pick(w.bottom), shoes: r.pick(SHOE), accent: r.pick(w.accent), pattern: 0, bottomPattern: 0, warmth: 0 };
  if (kid) { o.top = today.pick([0xe7b53c, 0xc8553d, 0x7fa9b8, 0xf0ebe0, 0x7aa07a, 0xe5a5a0]); o.top2 = r.pick([0xc8402f, 0x2b5f8f, 0xe0a92e, 0x3c7a68]); }
  if (p.id === 'p:player') { o.top2 = s.city === 'yunpo' ? 0xd2613f : 0xd9a02f; o.accent = 0x2f6b5a; }
  const old = age > 62, skirts = f && today.chance(kid ? 0.4 : old ? 0.25 : 0.42), denim = !old && today.chance(0.42);
  if (s.act === 'sleep' || (s.home && s.inside && (d.hours > 22.5 || d.hours < 6.2))) { o.pieces = ['pyjama', 'wide']; o.top = o.bottom = r.pick([0xb9cbd6, 0xe6d3c6, 0xcfd8c4, 0xd8cfe0, 0xeee6d2]); o.pattern = o.bottomPattern = r.pick([0, 1, 3, 4]); o.warmth = 0.45; return o; }
  const uniform = s.role && UNIFORM.find(u => u[0].test(s.role!));
  if (age < 1.8) { o.pieces = ['pyjama', 'wide', 'socks']; o.bottom = o.top; o.shoes = 0xf3efe4; if (cold > 0.4 && !s.inside) { o.pieces.push('beanie'); o.accent = o.top2; } }
  else if (uniform) uniform[1](o, r);
  else {
    const festive = s.city === 'yunpo' && ((d.month === 2 && d.weekday === 2) || (d.month === 9 && d.weekday === 4)) && r.chance(kid || old ? 0.6 : 0.3);
    if (festive) { const [a, b] = r.pick(HANBOK); o.pieces = f ? ['jeogori', 'chima', 'leather'] : ['jeogori', 'wide', 'leather']; o.top = a; o.bottom = b; o.accent = b; o.shoes = 0xe9dcc3; }
    else {
      if (f && skirts && season !== 'winter' && today.chance(0.5)) { o.pieces.push('dress'); o.pattern = today.weighted([0, 5, 4, 1, 3], k => [5, 4, 2, 2, 1][k === 0 ? 0 : k === 5 ? 1 : k === 4 ? 2 : k === 1 ? 3 : 4]); o.bottom = o.top; o.bottomPattern = o.pattern; }
      else {
        const top = season === 'summer' ? today.pick(f ? ['tee', 'tee', 'blouse'] as const : ['tee', 'tee', 'shirt'] as const) : season === 'winter' ? today.pick(['knit', 'knit', 'hoodie'] as const) : today.pick(old ? ['shirt', 'knit', 'blouse'] as const : f ? ['blouse', 'knit', 'tee', 'shirt', 'hoodie'] as const : ['shirt', 'knit', 'hoodie', 'tee', 'shirt'] as const);
        o.pieces.push(top); o.pattern = top === 'hoodie' ? 0 : today.weighted([0, 1, 2, 3, 4, 5], k => (k === 0 ? 9 : k === 1 ? (s.city === 'clervanne' ? 4 : 2) : k === 3 ? (top === 'shirt' ? 5 : 0.3) : k === 5 ? (f && (top === 'blouse') ? 4 : 0) : k === 4 ? (f ? 1 : 0) : kid ? 3 : 1));
        if (skirts) { o.pieces.push(today.chance(0.5) ? 'skirt' : 'longskirt'); if (cold && !o.pieces.includes('longskirt')) o.pieces.push('tights'); if (today.chance(0.25)) o.bottomPattern = 3; }
        else if (season === 'summer' && today.chance(kid ? 0.8 : old ? 0.12 : 0.4)) { o.pieces.push('shorts'); if (denim) o.bottom = r.pick(DENIM); }
        else if (denim) { o.pieces.push('jeans'); o.bottom = r.pick(DENIM); } else o.pieces.push(today.chance(f || s.city === 'yunpo' ? 0.45 : 0.2) ? 'wide' : 'trousers');
      }
      o.pieces.push(season === 'winter' ? today.pick(['boots', 'leather', 'sneakers'] as const) : season === 'summer' ? today.pick(['sneakers', 'sneakers', 'slippers'] as const) : old ? 'leather' : today.pick(['sneakers', 'sneakers', 'leather'] as const));
      if (!old && r.chance(0.12)) o.pieces.push('cap'); else if (old && !f && r.chance(0.5)) o.pieces.push('cap');
      if (kid && age > 6 && d.weekday < 5 && d.hours < 18 && !s.inside) o.pieces.push('backpack'); else if (!s.inside && !kid && today.chance(f ? 0.55 : 0.22)) o.pieces.push(today.pick(f ? ['tote', 'satchel', 'satchel'] as const : ['backpack', 'satchel'] as const));
    }
    if (!s.inside && cold) {
      if (cold === 1) { o.pieces.push(today.chance(s.city === 'yunpo' ? 0.6 : 0.3) || kid ? 'puffer' : 'coat'); if (r.chance(0.6)) o.pieces.push('scarf'); if (r.chance(kid ? 0.7 : 0.25) && !o.pieces.includes('cap')) o.pieces.push('beanie'); }
      else if (today.chance(0.62)) o.pieces.push(old && s.city === 'yunpo' && r.chance(0.5) ? 'vest' : today.chance(0.35) && !kid ? 'coat' : 'jacket');
      if (cold === 0.5 && s.city === 'clervanne' && r.chance(0.22)) o.pieces.push('scarf');
    } else if (season === 'summer' && !s.inside && (old || f) && r.chance(0.25) && !o.pieces.includes('cap')) o.pieces.push('sunhat');
  }
  if (s.home && s.inside) { // Shoes stay by the door in Yunpo; in Clervanne slippers are common, not a rule.
    const shoes: PieceId[] = ['sneakers', 'leather', 'boots', 'rubber', 'slippers']; if (s.city === 'yunpo' || r.chance(0.5)) { o.pieces = o.pieces.filter(x => !shoes.includes(x)); o.pieces.push(s.city === 'yunpo' ? 'socks' : 'slippers'); o.shoes = s.city === 'yunpo' ? 0xeee9dd : r.pick([0x7a5a4a, 0x5b6b7a]); }
  }
  if (s.inside) o.pieces = o.pieces.filter(x => !['cap', 'sunhat', 'beanie', 'scarf', 'backpack', 'tote', 'satchel'].includes(x) || (uniform && (x === 'cap')));
  if (s.inside && s.act === 'cook' && !o.pieces.includes('apron') && r.chance(0.7)) o.pieces.push('apron');
  const TOPS: PieceId[] = ['tee', 'shirt', 'knit', 'hoodie', 'blouse', 'dress', 'pyjama', 'jeogori', 'scrubs'], BOTTOMS: PieceId[] = ['trousers', 'wide', 'jeans', 'shorts', 'skirt', 'longskirt', 'tights', 'chima'], COATS: PieceId[] = ['jacket', 'coat', 'puffer', 'vest'], SHOES: PieceId[] = ['sneakers', 'leather', 'boots', 'slippers', 'socks', 'rubber'], HATS: PieceId[] = ['cap', 'beanie', 'sunhat', 'cook', 'helmet'];
  const swap = (set: PieceId[], x: { piece: PieceId; color?: number } | undefined, color?: 'top' | 'top2' | 'bottom' | 'shoes' | 'accent') => { if (!x) return; o.pieces = o.pieces.filter(k => !set.includes(k)); o.pieces.push(x.piece); if (x.color !== undefined && color) o[color] = x.color; };
  if (s.worn && !uniform) { const c = s.worn; swap(TOPS, c.top, 'top'); if (c.top?.piece !== 'dress') swap(BOTTOMS, c.bottom, 'bottom'); if (!s.inside) { swap(COATS, c.coat, 'top2'); swap(HATS, c.head, 'accent'); swap(['scarf'], c.neck, 'accent'); } if (!(s.home && s.inside && s.city === 'yunpo')) swap(SHOES, c.shoes, 'shoes'); if (o.pieces.includes('dress')) o.pieces = o.pieces.filter(k => !['trousers', 'wide', 'jeans', 'shorts', 'skirt', 'longskirt'].includes(k)); else if (!o.pieces.some(k => BOTTOMS.includes(k) && k !== 'tights')) o.pieces.push('trousers'); }
  if (!o.pieces.includes('dress') && o.pieces.some(k => k === 'coat' || k === 'jacket') && o.pieces.includes('shirt') && !o.pieces.includes('collar')) o.pieces.push('collar');
  const W: Partial<Record<PieceId, number>> = { tee: 0.12, blouse: 0.16, shirt: 0.18, knit: 0.34, hoodie: 0.34, dress: 0.16, pyjama: 0.2, vest: 0.2, jacket: 0.24, coat: 0.36, puffer: 0.46, scarf: 0.1, beanie: 0.08, trousers: 0.1, jeans: 0.1, wide: 0.1, tights: 0.08, longskirt: 0.08, boots: 0.06, jeogori: 0.22, chima: 0.16 };
  // Nobody wears a colour that looks like nothing at all.
  if (!o.pieces.includes('jeogori')) { const safe = [0x7f9bb0, 0x5f7f6c, 0xf4efe2, 0x35506a, 0x8c3b3b].filter(c => !fleshy(c, g.skin)); if (fleshy(o.top, g.skin)) { const c = r.pick(safe); if (o.bottom === o.top) o.bottom = c; o.top = c; } if (fleshy(o.bottom, g.skin) && o.pieces.some(k => k === 'dress' || k === 'shorts' || k === 'skirt')) o.bottom = r.pick([0x46607c, 0x59614a, 0x2c2d30]); }
  o.pieces = [...new Set(o.pieces)]; o.warmth = clamp(o.pieces.reduce((a, k) => a + (W[k] ?? 0), 0)); return o;
}
export type { PersonId };
