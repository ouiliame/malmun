import type { CityId, Concept, ConceptId, ItemType, Needs, PlaceKind } from '../../core';
import { EN_NAME, FR_FORMS, KO_COUNTER } from './forms';

/** ko: name and counter. fr: "une baguette" and "baguettes". */
export interface Word { id: string; one: string; many: string; counter?: string; en: string }
type Row = [id: string, concept: ConceptId, local: string, forms: string, en: string, price: number, gives?: Partial<Needs>, tags?: string, keeps?: number, size?: [number, number, number], unit?: ItemType['unit']];
const S: [number, number, number] = [0.12, 0.08, 0.12], P: [number, number, number] = [0.22, 0.06, 0.22], D: [number, number, number] = [0.08, 0.14, 0.08], B: [number, number, number] = [0.35, 0.25, 0.3];

// Prices in won. The fourth column is the counter that goes with the thing.
const KO: Row[] = [
  ['samgak_gimbap', 'food.triangle_gimbap', '삼각김밥', '개', 'triangle gimbap', 1400, { fed: 0.13 }, 'food', 1, S],
  ['cup_ramyeon', 'food.cup_ramyeon', '컵라면', '개', 'cup noodles', 1500, { fed: 0.2, warmth: 0.08, health: -0.01 }, 'food', 90, S],
  ['dosirak', 'food.lunchbox', '도시락', '개', 'boxed lunch', 5200, { fed: 0.4 }, 'food', 1, P],
  ['banana_milk', 'drink.banana_milk', '바나나우유', '개', 'banana milk', 1800, { fed: 0.06, mood: 0.03 }, 'drink', 7, D],
  ['water', 'drink.water', '생수', '병', 'bottled water', 1100, { health: 0.01 }, 'drink', undefined, D, 'bottle'],
  ['umbrella', 'item.umbrella', '우산', '개', 'umbrella', 7000, undefined, 'item', undefined, [0.08, 0.8, 0.08]],
  ['battery', 'item.battery', '건전지', '개', 'battery', 1500, undefined, 'item', undefined, S],
  ['tissue', 'item.tissue', '휴지', '개', 'tissue roll', 1200, undefined, 'item', undefined, S],
  ['rice', 'food.rice_raw', '쌀', '봉지', 'bag of rice', 5900, undefined, 'ingredient', 200, B],
  ['egg', 'food.egg', '달걀', '개', 'egg', 400, undefined, 'ingredient', 14, S],
  ['tofu', 'food.tofu', '두부', '모', 'block of tofu', 1900, undefined, 'ingredient', 4, S],
  ['spring_onion', 'food.spring_onion', '대파', '단', 'bunch of spring onions', 2800, undefined, 'ingredient fresh', 6, [0.1, 0.5, 0.1]],
  ['onion', 'food.onion', '양파', '개', 'onion', 700, undefined, 'ingredient fresh', 20, S],
  ['kimchi', 'food.kimchi', '김치', '봉지', 'bag of kimchi', 6500, { fed: 0.05 }, 'ingredient', 60, S],
  ['ramyeon', 'food.ramyeon', '라면', '봉지', 'packet of ramyeon', 1000, undefined, 'ingredient', 150, P],
  ['milk', 'drink.milk', '우유', '병', 'bottle of milk', 2900, { fed: 0.07 }, 'drink ingredient', 7, D, 'bottle'],
  ['soap', 'item.soap', '비누', '개', 'bar of soap', 1800, undefined, 'item', undefined, S],
  ['mackerel', 'food.mackerel', '고등어', '마리', 'mackerel', 4500, undefined, 'ingredient fresh', 2, [0.35, 0.06, 0.1]],
  ['squid', 'food.squid', '오징어', '마리', 'squid', 6000, undefined, 'ingredient fresh', 2, [0.35, 0.05, 0.12]],
  ['clams', 'food.clams', '조개', '봉지', 'bag of clams', 7000, undefined, 'ingredient fresh', 2, S],
  ['tangerine', 'food.tangerine', '귤', '개', 'tangerine', 500, { fed: 0.04, health: 0.01 }, 'food fresh', 14, S],
  ['apple', 'food.apple', '사과', '개', 'apple', 1500, { fed: 0.08, health: 0.01 }, 'food fresh', 20, S],
  ['blanket', 'item.blanket', '이불', '채', 'quilt', 32000, undefined, 'item home', undefined, B],
  ['pot', 'item.pot', '냄비', '개', 'cooking pot', 14000, undefined, 'item home cookware', undefined, P],
  ['salt_bread', 'food.salt_bread', '소금빵', '개', 'salt bread roll', 2800, { fed: 0.13, mood: 0.02 }, 'food baked', 2, S],
  ['redbean_bread', 'food.red_bean_bun', '단팥빵', '개', 'red bean bun', 2200, { fed: 0.14, mood: 0.02 }, 'food baked', 2, S],
  ['cream_bread', 'food.cream_bun', '크림빵', '개', 'cream bun', 2500, { fed: 0.14, mood: 0.02 }, 'food baked', 2, S],
  ['loaf', 'food.white_bread', '식빵', '봉지', 'sliced loaf', 4200, { fed: 0.16 }, 'food baked', 4, B],
  ['americano', 'drink.americano', '아메리카노', '잔', 'americano', 3500, { rested: 0.07, warmth: 0.05, mood: 0.02 }, 'drink cafe', 1, D],
  ['latte', 'drink.latte', '카페라테', '잔', 'café latte', 4300, { rested: 0.06, fed: 0.05, warmth: 0.05 }, 'drink cafe', 1, D],
  ['yuja_tea', 'drink.citron_tea', '유자차', '잔', 'hot citron tea', 4500, { warmth: 0.12, health: 0.01, mood: 0.02 }, 'drink cafe', 1, D],
  ['cake', 'food.cake', '케이크', '조각', 'slice of cake', 6000, { fed: 0.15, mood: 0.05 }, 'food cafe', 2, S],
  ['kimchi_stew', 'food.kimchi_stew', '김치찌개', '인분', 'kimchi stew', 9000, { fed: 0.5, warmth: 0.2, mood: 0.04 }, 'food meal', 1, P, 'portion'],
  ['doenjang_stew', 'food.soybean_stew', '된장찌개', '인분', 'soybean paste stew', 8500, { fed: 0.48, warmth: 0.2, mood: 0.03 }, 'food meal', 1, P, 'portion'],
  ['bibimbap', 'food.bibimbap', '비빔밥', '그릇', 'bibimbap', 9500, { fed: 0.52, health: 0.01, mood: 0.04 }, 'food meal', 1, P, 'portion'],
  ['kalguksu', 'food.knife_noodles', '칼국수', '그릇', 'knife-cut noodle soup', 9000, { fed: 0.48, warmth: 0.2, mood: 0.04 }, 'food meal', 1, P, 'portion'],
  ['gimbap', 'food.gimbap', '김밥', '줄', 'roll of gimbap', 3800, { fed: 0.27, mood: 0.01 }, 'food meal', 1, P, 'portion'],
  ['mulhoe', 'food.cold_raw_fish_soup', '물회', '그릇', 'cold raw fish soup', 16000, { fed: 0.5, mood: 0.08 }, 'food meal', 1, P, 'portion'],
  ['cooked_rice', 'food.cooked_rice', '공깃밥', '그릇', 'bowl of rice', 1000, { fed: 0.18 }, 'food meal', 1, S, 'portion'],
  ['beer', 'drink.beer', '맥주', '병', 'bottle of beer', 5000, { mood: 0.05, rested: -0.03 }, 'drink alcohol', undefined, D, 'bottle'],
  ['soju', 'drink.soju', '소주', '병', 'bottle of soju', 5000, { mood: 0.06, rested: -0.06, health: -0.01 }, 'drink alcohol', undefined, D, 'bottle'],
  ['pajeon', 'food.green_onion_pancake', '파전', '장', 'spring onion pancake', 13000, { fed: 0.4, mood: 0.05 }, 'food meal', 1, P, 'portion'],
  ['cold_medicine', 'item.cold_medicine', '감기약', '통', 'cold medicine', 6000, { health: 0.12 }, 'medicine', undefined, S],
  ['painkiller', 'item.painkiller', '두통약', '통', 'headache tablets', 4000, { health: 0.06 }, 'medicine', undefined, S],
  ['plaster', 'item.plaster', '반창고', '통', 'box of plasters', 3000, { health: 0.03 }, 'medicine', undefined, S],
  ['lightbulb', 'item.light_bulb', '전구', '개', 'light bulb', 3500, undefined, 'item home', undefined, S],
  ['hammer', 'item.hammer', '망치', '개', 'hammer', 11000, undefined, 'item tool', undefined, S],
  ['tshirt', 'item.shirt', '티셔츠', '장', 'T-shirt', 15000, undefined, 'clothes', undefined, P],
  ['trousers', 'item.trousers', '바지', '벌', 'pair of trousers', 34000, undefined, 'clothes', undefined, P],
  ['coat', 'item.coat', '코트', '벌', 'coat', 89000, undefined, 'clothes warm', undefined, B],
  ['scarf', 'item.scarf', '목도리', '개', 'scarf', 16000, undefined, 'clothes warm', undefined, P],
  ['rose', 'item.rose', '장미', '송이', 'rose', 3500, undefined, 'gift flower', 5, [0.05, 0.5, 0.05]],
  ['plant', 'item.plant', '화분', '개', 'potted plant', 12000, undefined, 'gift home', undefined, S],
  ['notebook', 'item.notebook', '공책', '권', 'notebook', 2000, undefined, 'item paper', undefined, P],
  ['novel', 'item.novel', '소설책', '권', 'novel', 15000, undefined, 'item paper gift', undefined, P],
];
// Prices in cents. Forms: "une baguette/baguettes".
const FR: Row[] = [
  ['baguette', 'food.baguette', 'baguette', 'une baguette/baguettes', 'baguette', 120, { fed: 0.2 }, 'food baked', 1, [0.6, 0.06, 0.08]],
  ['croissant', 'food.croissant', 'croissant', 'un croissant/croissants', 'croissant', 125, { fed: 0.12, mood: 0.02 }, 'food baked', 1, S],
  ['pain_choc', 'food.chocolate_pastry', 'pain au chocolat', 'un pain au chocolat/pains au chocolat', 'chocolate pastry', 140, { fed: 0.14, mood: 0.03 }, 'food baked', 1, S],
  ['chausson', 'food.apple_turnover', 'chausson aux pommes', 'un chausson aux pommes/chaussons aux pommes', 'apple turnover', 190, { fed: 0.15, mood: 0.03 }, 'food baked', 1, S],
  ['eclair', 'food.eclair', 'éclair au café', 'un éclair au café/éclairs au café', 'coffee éclair', 290, { fed: 0.13, mood: 0.05 }, 'food baked', 1, S],
  ['campagne', 'food.country_loaf', 'pain de campagne', 'un pain de campagne/pains de campagne', 'country loaf', 360, { fed: 0.24 }, 'food baked', 4, B],
  ['sandwich', 'food.ham_and_butter_baguette', 'jambon-beurre', 'un jambon-beurre/jambon-beurre', 'ham and butter baguette', 480, { fed: 0.36, mood: 0.02 }, 'food meal', 1, P],
  ['cafe', 'drink.coffee', 'café', 'un café/cafés', 'espresso', 160, { rested: 0.07, mood: 0.02, warmth: 0.03 }, 'drink cafe', 1, D],
  ['creme', 'drink.coffee_with_milk', 'café crème', 'un café crème/cafés crème', 'coffee with milk', 290, { rested: 0.06, fed: 0.04, warmth: 0.05 }, 'drink cafe', 1, D],
  ['the', 'drink.tea', 'thé', 'un thé/thés', 'tea', 290, { warmth: 0.1, mood: 0.02 }, 'drink cafe', 1, D],
  ['orange_pressee', 'drink.orange_juice', 'orange pressée', 'une orange pressée/oranges pressées', 'fresh orange juice', 420, { health: 0.02, fed: 0.04 }, 'drink cafe', 1, D],
  ['croque', 'food.croque_monsieur', 'croque-monsieur', 'un croque-monsieur/croque-monsieur', 'toasted ham and cheese', 780, { fed: 0.4, warmth: 0.05, mood: 0.03 }, 'food meal', 1, P, 'portion'],
  ['plat_jour', 'food.dish_of_the_day', 'plat du jour', 'un plat du jour/plats du jour', 'dish of the day', 1350, { fed: 0.55, warmth: 0.1, mood: 0.05 }, 'food meal', 1, P, 'portion'],
  ['steak_frites', 'food.steak_and_chips', 'steak-frites', 'un steak-frites/steaks-frites', 'steak and chips', 1480, { fed: 0.58, mood: 0.05 }, 'food meal', 1, P, 'portion'],
  ['soupe_oignon', 'food.onion_soup', 'soupe à l’oignon', 'une soupe à l’oignon/soupes à l’oignon', 'onion soup', 780, { fed: 0.32, warmth: 0.2, mood: 0.04 }, 'food meal', 1, P, 'portion'],
  ['omelette', 'food.omelette', 'omelette', 'une omelette/omelettes', 'omelette', 950, { fed: 0.42, mood: 0.03 }, 'food meal', 1, P, 'portion'],
  ['creme_caramel', 'food.creme_caramel', 'crème caramel', 'une crème caramel/crèmes caramel', 'crème caramel', 560, { fed: 0.14, mood: 0.06 }, 'food meal', 1, S, 'portion'],
  ['verre_vin', 'drink.wine', 'verre de vin', 'un verre de vin/verres de vin', 'glass of wine', 420, { mood: 0.05, rested: -0.02 }, 'drink alcohol', 1, D],
  ['demi', 'drink.beer', 'demi', 'un demi/demis', 'small draught beer', 340, { mood: 0.05, rested: -0.02 }, 'drink alcohol', 1, D],
  ['sirop', 'drink.cordial', 'sirop à l’eau', 'un sirop à l’eau/sirops à l’eau', 'cordial with water', 230, { mood: 0.02 }, 'drink cafe', 1, D],
  ['comte', 'food.cheese', 'morceau de comté', 'un morceau de comté/morceaux de comté', 'piece of Comté cheese', 490, { fed: 0.14, mood: 0.02 }, 'food ingredient', 20, S],
  ['saucisson', 'food.dry_sausage', 'saucisson', 'un saucisson/saucissons', 'dry sausage', 560, { fed: 0.18 }, 'food', 60, S],
  ['apple', 'food.apple', 'pomme', 'une pomme/pommes', 'apple', 50, { fed: 0.07, health: 0.01 }, 'food fresh', 20, S],
  ['tomate', 'food.tomato', 'tomate', 'une tomate/tomates', 'tomato', 60, { fed: 0.04, health: 0.01 }, 'food ingredient fresh', 7, S],
  ['poireau', 'food.leek', 'poireau', 'un poireau/poireaux', 'leek', 90, undefined, 'ingredient fresh', 8, [0.08, 0.5, 0.08]],
  ['onion', 'food.onion', 'oignon', 'un oignon/oignons', 'onion', 40, undefined, 'ingredient fresh', 25, S],
  ['potato', 'food.potato', 'pomme de terre', 'une pomme de terre/pommes de terre', 'potato', 35, undefined, 'ingredient', 40, S],
  ['egg', 'food.egg', 'œuf', 'un œuf/œufs', 'egg', 35, undefined, 'ingredient', 21, S],
  ['poulet', 'food.roast_chicken', 'poulet rôti', 'un poulet rôti/poulets rôtis', 'roast chicken', 990, { fed: 0.6, mood: 0.05 }, 'food', 2, P],
  ['miel', 'food.honey', 'pot de miel', 'un pot de miel/pots de miel', 'jar of honey', 750, undefined, 'ingredient gift', undefined, S],
  ['pasta', 'food.pasta', 'paquet de pâtes', 'un paquet de pâtes/paquets de pâtes', 'packet of pasta', 130, undefined, 'ingredient', 300, P],
  ['rice', 'food.rice_raw', 'paquet de riz', 'un paquet de riz/paquets de riz', 'packet of rice', 210, undefined, 'ingredient', 300, P],
  ['milk', 'drink.milk', 'bouteille de lait', 'une bouteille de lait/bouteilles de lait', 'bottle of milk', 125, { fed: 0.07 }, 'drink ingredient', 7, D, 'bottle'],
  ['butter', 'food.butter', 'plaquette de beurre', 'une plaquette de beurre/plaquettes de beurre', 'pack of butter', 280, undefined, 'ingredient', 30, S],
  ['water', 'drink.water', 'bouteille d’eau', 'une bouteille d’eau/bouteilles d’eau', 'bottle of water', 90, { health: 0.01 }, 'drink', undefined, D, 'bottle'],
  ['soap', 'item.soap', 'savon', 'un savon/savons', 'bar of soap', 240, undefined, 'item', undefined, S],
  ['battery', 'item.battery', 'pile', 'une pile/piles', 'battery', 150, undefined, 'item', undefined, S],
  ['cold_medicine', 'item.cold_medicine', 'sirop pour la toux', 'un sirop pour la toux/sirops pour la toux', 'cough syrup', 650, { health: 0.12 }, 'medicine', undefined, D],
  ['painkiller', 'item.painkiller', 'boîte de paracétamol', 'une boîte de paracétamol/boîtes de paracétamol', 'box of paracetamol', 220, { health: 0.06 }, 'medicine', undefined, S],
  ['plaster', 'item.plaster', 'boîte de pansements', 'une boîte de pansements/boîtes de pansements', 'box of plasters', 380, { health: 0.03 }, 'medicine', undefined, S],
  ['lightbulb', 'item.light_bulb', 'ampoule', 'une ampoule/ampoules', 'light bulb', 390, undefined, 'item home', undefined, S],
  ['hammer', 'item.hammer', 'marteau', 'un marteau/marteaux', 'hammer', 1290, undefined, 'item tool', undefined, S],
  ['umbrella', 'item.umbrella', 'parapluie', 'un parapluie/parapluies', 'umbrella', 950, undefined, 'item', undefined, [0.08, 0.8, 0.08]],
  ['pot', 'item.pot', 'casserole', 'une casserole/casseroles', 'saucepan', 1690, undefined, 'item home cookware', undefined, P],
  ['blanket', 'item.blanket', 'couverture', 'une couverture/couvertures', 'blanket', 2400, undefined, 'item home', undefined, B],
  ['tshirt', 'item.t_shirt', 'tee-shirt', 'un tee-shirt/tee-shirts', 'T-shirt', 1400, undefined, 'clothes', undefined, P],
  ['trousers', 'item.trousers', 'pantalon', 'un pantalon/pantalons', 'pair of trousers', 3500, undefined, 'clothes', undefined, P],
  ['coat', 'item.coat', 'manteau', 'un manteau/manteaux', 'coat', 8900, undefined, 'clothes warm', undefined, B],
  ['scarf', 'item.scarf', 'écharpe', 'une écharpe/écharpes', 'scarf', 1600, undefined, 'clothes warm', undefined, P],
  ['rose', 'item.rose', 'rose', 'une rose/roses', 'rose', 350, undefined, 'gift flower', 5, [0.05, 0.5, 0.05]],
  ['bouquet', 'item.bouquet', 'bouquet', 'un bouquet/bouquets', 'bunch of flowers', 1500, undefined, 'gift flower', 5, [0.2, 0.4, 0.2]],
  ['notebook', 'item.notebook', 'cahier', 'un cahier/cahiers', 'exercise book', 220, undefined, 'item paper', undefined, P],
  ['novel', 'item.novel', 'roman', 'un roman/romans', 'novel', 890, undefined, 'item paper gift', undefined, P],
  ['laundry_token', 'item.laundry_token', 'jeton de lavage', 'un jeton de lavage/jetons de lavage', 'washing token', 500, { clean: 0.1 }, 'ticket', undefined, S, 'ticket'],
];
/** Tags the body reads: what is hot, what keeps you awake, what a cook can use. */
const EXTRA: Record<string, string> = { kimchi_stew: 'hot warming protein', doenjang_stew: 'hot warming protein', kalguksu: 'hot warming', cup_ramyeon: 'hot heavy', americano: 'hot caffeine', latte: 'hot caffeine', yuja_tea: 'hot', cafe: 'hot caffeine', creme: 'hot caffeine', the: 'hot', soupe_oignon: 'hot warming', plat_jour: 'hot protein', steak_frites: 'hot protein heavy', croque: 'hot', omelette: 'hot protein', coat: 'coat', umbrella: 'umbrella', apple: 'fruit', tangerine: 'fruit', bibimbap: 'veg protein', mulhoe: 'protein', egg: 'protein', tofu: 'protein', mackerel: 'protein', squid: 'protein', clams: 'protein', tomate: 'veg raw', onion: 'veg', spring_onion: 'veg', poireau: 'veg', potato: 'veg', kimchi: 'veg', poulet: 'protein' };
/** Other names the languages may use for the same goods. */
export const ALIAS: Record<string, string[]> = { rice: ['food.rice', 'food.rice_raw'], spring_onion: ['food.green_onion'], clams: ['food.clam'], americano: ['drink.coffee', 'drink.espresso'], cafe: ['drink.espresso'], creme: ['drink.latte', 'drink.cafe_creme'], loaf: ['food.bread'], campagne: ['food.bread'], baguette: ['food.bread', 'food.baguette_tradition'], pajeon: ['food.pancake'], mulhoe: ['food.raw_fish'], tshirt: ['item.t_shirt', 'item.tee-shirt'], sandwich: ['food.sandwich'], cup_ramyeon: ['food.cup_noodles', 'food.ramyeon'], cooked_rice: ['food.rice'], steak_frites: ['food.steak', 'food.steak_and_fries'], orange_pressee: ['drink.juice', 'drink.fresh_orange_juice'], verre_vin: ['drink.wine', 'drink.glass_of_wine'], plat_jour: ['food.dish', 'food.set_menu'], notebook: ['item.exercise_book'], cold_medicine: ['item.medicine', 'item.cough_syrup'], painkiller: ['item.paracetamol'], blanket: ['item.quilt'], pot: ['item.saucepan'], novel: ['item.book'], banana_milk: ['drink.milk'], samgak_gimbap: ['food.gimbap'], saucisson: ['food.sausage'], miel: ['food.honey_jar'], poulet: ['food.chicken'] };
const ROWS: Record<CityId, Row[]> = { yunpo: KO, clervanne: FR };
export const itemTypes = (city: CityId): ItemType[] => ROWS[city].map(([id, concept, text, , en, price, gives, tags = '', keeps, size = S, unit = 'piece']) => ({ id, concept, name: { text, en }, price, unit, size, tags: [...tags.split(' '), ...(EXTRA[id] ?? '').split(' ').filter(Boolean), ...(tags.startsWith('ingredient') ? ['raw'] : [])], ...(gives ? { gives } : {}), ...(keeps ? { keeps } : {}) }));
export const goodsConcepts = (city: CityId): Concept[] => ROWS[city].map(r => ({ id: r[1], en: r[4], isA: `${r[1].split('.')[0]}.any` as ConceptId }));
const WORDS = { yunpo: new Map(KO.map(r => [r[0], { id: r[0], one: r[2], many: r[2], counter: r[3], en: r[4] }])), clervanne: new Map(FR.map(r => { const [one, many] = r[3].split('/'); return [r[0], { id: r[0], one, many, en: r[4] }]; })) } as Record<CityId, Map<string, Word>>;
/** "la chemise" on a label is "une chemise" when you ask for it, and "les bottes" come as a pair. */
function bare(label: string): { one: string; many: string } | null {
  const m = /^(le|la|les) (.+)$/.exec(label); if (!m) return null; const [, art, n] = m; if (art === 'les') return { one: `une paire de ${n}`, many: `paires de ${n}` };
  return { one: `${art === 'le' ? 'un' : 'une'} ${n}`, many: n.replace(/^\S+/, w => (/[sxz]$/.test(w) ? w : /eau$/.test(w) ? `${w}x` : `${w}s`)) };
}
/** Name, plural and counter of any goods in town, ours or the gazetteer's. The name on its own label wins. */
export function wordOf(city: CityId, id: string, t?: Pick<ItemType, 'name' | 'unit' | 'tags'>): Word {
  const mine = WORDS[city].get(id), en = EN_NAME[id] ?? (t ? t.name.en.split(/[,;]/)[0].replace(/^(an?|the) /, '') : mine?.en ?? id);
  if (city === 'yunpo') {
    const name = t?.name.text ?? mine?.one ?? id, tag = (x: string) => !!t?.tags.includes(x);
    const counter = !t ? mine?.counter ?? '개' : tag('share') && tag('sweet') ? '개' : KO_COUNTER.get(id) ?? (t.unit === 'kg' ? '킬로' : mine?.one === name ? mine.counter! : t.unit === 'bottle' ? '병' : t.unit === 'ticket' ? '장' : tag('coffee') || tag('tea') ? '잔' : /화$|부츠|양말|장갑/.test(name) ? '켤레' : /모자|목도리/.test(name) ? '개' : tag('clothes') ? '벌' : t.unit === 'portion' ? '인분' : '개');
    return { id, one: name, many: '', counter, en };
  }
  if (mine && (!t || mine.one.endsWith(t.name.text))) return { ...mine, en }; const f = FR_FORMS.get(id) ?? bare(t?.name.text ?? ''); return { id, one: f?.one ?? t?.name.text ?? mine?.one ?? id, many: f?.many ?? t?.name.text ?? mine?.many ?? id, en };
}

/** What each kind of shop sells when the gazetteer has not said. */
export const SELLS: Record<CityId, Partial<Record<PlaceKind, string[]>>> = {
  yunpo: {
    convenience: ['samgak_gimbap', 'cup_ramyeon', 'dosirak', 'banana_milk', 'water', 'umbrella', 'battery', 'tissue', 'beer'], grocer: ['rice', 'egg', 'tofu', 'spring_onion', 'onion', 'kimchi', 'ramyeon', 'milk', 'apple', 'soap'],
    market: ['mackerel', 'squid', 'clams', 'tangerine', 'apple', 'spring_onion', 'onion', 'kimchi', 'blanket', 'pot'], bakery: ['salt_bread', 'redbean_bread', 'cream_bread', 'loaf', 'milk'], cafe: ['americano', 'latte', 'yuja_tea', 'cake', 'salt_bread'],
    restaurant: ['kimchi_stew', 'doenjang_stew', 'bibimbap', 'kalguksu', 'gimbap', 'cooked_rice', 'mulhoe'], bar: ['beer', 'soju', 'pajeon', 'water'], pharmacy: ['cold_medicine', 'painkiller', 'plaster'], hardware: ['lightbulb', 'hammer', 'battery', 'pot', 'umbrella'],
    clothes: ['tshirt', 'trousers', 'coat', 'scarf'], florist: ['rose', 'plant'], books: ['notebook', 'novel'],
  },
  clervanne: {
    bakery: ['baguette', 'croissant', 'pain_choc', 'chausson', 'eclair', 'campagne', 'sandwich'], cafe: ['cafe', 'creme', 'the', 'orange_pressee', 'croissant', 'croque', 'verre_vin'], restaurant: ['plat_jour', 'steak_frites', 'soupe_oignon', 'omelette', 'creme_caramel', 'cafe', 'verre_vin'],
    bar: ['demi', 'verre_vin', 'cafe', 'sirop', 'croque'], market: ['comte', 'saucisson', 'apple', 'tomate', 'poireau', 'onion', 'potato', 'egg', 'poulet', 'miel'], grocer: ['pasta', 'rice', 'milk', 'butter', 'egg', 'apple', 'onion', 'water', 'soap'], convenience: ['water', 'pasta', 'milk', 'battery', 'soap'],
    pharmacy: ['cold_medicine', 'painkiller', 'plaster', 'soap'], hardware: ['lightbulb', 'hammer', 'battery', 'umbrella', 'pot', 'blanket'], clothes: ['tshirt', 'trousers', 'coat', 'scarf'], florist: ['rose', 'bouquet'], books: ['notebook', 'novel'], laundry: ['laundry_token'],
  },
};
/** You sit, eat, and pay before you leave. */
export const TABLE = new Set<PlaceKind>(['restaurant', 'cafe', 'bar']);
/** You take things from the shelf yourself. */
export const SHELF = new Set<PlaceKind>(['convenience', 'grocer', 'hardware', 'clothes', 'books']);
/** Prices are open to a word here. In a bakery or a chain shop they are not. */
export const SOFT = new Set<PlaceKind>(['market', 'hardware', 'clothes', 'workshop', 'florist']);
