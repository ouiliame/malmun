import { defineModule, type ItemType, type Json, type PersonId } from '../../core';
import { dress, figureOf, type PieceId, type Scene } from './figure';

export type Part = 'top' | 'bottom' | 'coat' | 'shoes' | 'head' | 'neck';
/** What people wear, for anyone who needs to know: the body for warmth, minds for an opinion. */
export interface WardrobeService {
  /** Clothes put on deliberately, by part. */ worn(who: PersonId): Scene['worn'];
  put(who: PersonId, part: Part, piece: PieceId | null, color?: number): void;
  /** 0 summer clothes .. 1 dressed for deep winter, as they are dressed right now. */ warmth(who: PersonId): number;
}
declare module '../../core/contracts/services' { interface ServiceMap { /** src/people/bodies */ wardrobe: WardrobeService } }

const C = (id: string, ko: string, fr: string, en: string, won: number, cents: number, piece: PieceId, part: Part, color: number) => ({ id, ko, fr, en, won, cents, piece, part, color });
/** Clothes that can be bought and worn. Shops can sell them by id. */
export const CLOTHES = [
  C('wear.tshirt', '티셔츠', 'le tee-shirt', 'T-shirt', 15000, 1290, 'tee', 'top', 0xf0ebe0), C('wear.striped_shirt', '줄무늬 티셔츠', 'la marinière', 'striped top', 24000, 2990, 'tee', 'top', 0x29405c), C('wear.shirt', '셔츠', 'la chemise', 'shirt', 32000, 3490, 'shirt', 'top', 0xb9c6d4), C('wear.sweater', '스웨터', 'le pull', 'sweater', 39000, 3990, 'knit', 'top', 0xc65b3f), C('wear.dress', '원피스', 'la robe', 'dress', 49000, 4990, 'dress', 'top', 0x3f5f4c),
  C('wear.trousers', '바지', 'le pantalon', 'trousers', 35000, 3990, 'trousers', 'bottom', 0x2c3038), C('wear.jeans', '청바지', 'le jean', 'jeans', 45000, 4990, 'jeans', 'bottom', 0x4a6584), C('wear.skirt', '치마', 'la jupe', 'skirt', 32000, 3490, 'longskirt', 'bottom', 0x8c3b3b), C('wear.shorts', '반바지', 'le short', 'shorts', 22000, 1990, 'shorts', 'bottom', 0xb59b76),
  C('wear.coat', '코트', 'le manteau', 'coat', 129000, 11900, 'coat', 'coat', 0xb99a72), C('wear.padded_jacket', '패딩', 'la doudoune', 'padded jacket', 99000, 8900, 'puffer', 'coat', 0x35506a), C('wear.jacket', '재킷', 'la veste', 'jacket', 79000, 6900, 'jacket', 'coat', 0x4a4f55), C('wear.scarf', '목도리', 'l’écharpe', 'scarf', 18000, 1590, 'scarf', 'neck', 0xc8553d), C('wear.hat', '털모자', 'le bonnet', 'woolly hat', 15000, 1290, 'beanie', 'head', 0xe7b53c), C('wear.cap', '모자', 'la casquette', 'cap', 19000, 1790, 'cap', 'head', 0x2b5f8f),
  C('wear.sneakers', '운동화', 'les baskets', 'sneakers', 59000, 5900, 'sneakers', 'shoes', 0xf1eee6), C('wear.boots', '부츠', 'les bottes', 'boots', 89000, 8500, 'boots', 'shoes', 0x5a4030),
];
export default defineModule({ id: 'bodies', setup(reg) {
  const { sim } = reg, on = new Map<PersonId, NonNullable<Scene['worn']>>(), ko = sim.city === 'yunpo';
  reg.items(CLOTHES.map((c): ItemType => ({ id: c.id, concept: `item.${c.id.slice(5)}`, name: { text: ko ? c.ko : c.fr, en: c.en }, price: ko ? c.won : c.cents, unit: 'piece', size: [0.35, 0.06, 0.28], tags: ['clothes', c.part] })));
  reg.concepts(CLOTHES.map(c => ({ id: `item.${c.id.slice(5)}` as const, en: c.en, isA: 'item.clothes' as const })));
  const service: WardrobeService = {
    worn: who => on.get(who), put(who, part, piece, color) { const w = on.get(who) ?? {}; if (piece) w[part] = { piece, color }; else delete w[part]; on.set(who, w); },
    warmth(who) { const p = sim.person(who), home = sim.households.get(p.household ?? 'h:none')?.home, inside = !!p.place && !!sim.plan.places.get(p.place)?.building; return dress(p, figureOf(p, sim.city, sim.now), { city: sim.city, now: sim.now, inside, home: !!p.place && p.place === home, act: p.doing.act, worn: on.get(who), role: p.job && p.job.place === p.place ? p.job.role : undefined }).warmth; },
  };
  reg.service('wardrobe', service);
  reg.action('wear', (p, a, next) => { const i = sim.items.get(a.item), c = i && CLOTHES.find(c => c.id === i.type); if (!i || !c) return next(); if (i.owner && i.owner !== p.id) return { ok: false, why: 'not_yours' }; service.put(p.id, c.part, c.piece, c.color); return { ok: true, note: { text: ko ? `${c.ko}: 갈아입었다.` : `Vous portez ${c.fr}.`, en: `You put on the ${c.en}.` } }; });
  reg.system({ id: 'bodies.wardrobe', order: 710, save: () => [...on] as unknown as Json, load(d) { on.clear(); for (const [k, v] of d as unknown as [PersonId, NonNullable<Scene['worn']>][]) on.set(k, v); } });
} });
