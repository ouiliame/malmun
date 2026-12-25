import type { ItemType } from '../../core';
const toy = (id: string, concept: ItemType['concept'], text: string, en: string, size: [number, number, number], more: Partial<ItemType> = {}): ItemType => ({ id, concept, name: { text, en }, price: 0, unit: 'piece', size, tags: ['kid'], ...more });
export const ITEMS: ItemType[] = [
  toy('kid.dino', 'item.dinosaur', '초록이', 'Greeny the dinosaur', [0.16, 0.14, 0.07]), toy('kid.tooth', 'item.tooth', '빠진 이', 'the tooth', [0.01, 0.01, 0.01]), toy('kid.sprouts', 'food.bean_sprouts', '콩나물', 'the bean sprouts', [0.16, 0.12, 0.1]),
  toy('kid.lunch', 'food.lunchbox', '김밥 도시락', 'the gimbap lunch box', [0.16, 0.06, 0.1], { gives: { fed: 0.5 } }), toy('kid.umbrella', 'item.umbrella', '노란 우산', 'the yellow umbrella', [0.1, 0.6, 0.1]), toy('kid.treasure', 'item.note', '보물 쪽지', 'a treasure note', [0.06, 0.01, 0.04]),
  toy('kid.milk', 'drink.milk', '우유', 'milk', [0.06, 0.1, 0.06], { gives: { fed: 0.06 } }), toy('kid.biscuit', 'food.snack', '과자', 'a biscuit', [0.07, 0.02, 0.07], { gives: { fed: 0.12, mood: 0.05 } }),
];
