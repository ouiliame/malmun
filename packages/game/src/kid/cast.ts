import { DAY, PLAYER, YEAR, type Person, type PersonId, type Sim } from '../core';
import { ID, type Role } from './contract';

interface Part { family: string; given: string; latin: string; sex: 'f' | 'm'; age: number; look: number; temper: Partial<Person['temper']>; /** How the child calls them, and in English. */ call: [string, string] }
/** Everyone with lines of their own. Invented; nobody here is anybody. */
export const CAST: Record<Role, Part> = {
  mother: { family: '서', given: '은경', latin: 'Seo Eungyeong', sex: 'f', age: 34, look: 418, temper: { warm: 0.8, calm: 0.4 }, call: ['엄마', 'Mum'] },
  father: { family: '문', given: '태식', latin: 'Moon Taesik', sex: 'm', age: 37, look: 1207, temper: { warm: 0.7, calm: 0.7 }, call: ['아빠', 'Dad'] },
  sibling: { family: '문', given: '가온', latin: 'Moon Gaon', sex: 'm', age: 2.7, look: 77, temper: { warm: 0.9, curious: 1 }, call: ['가온이', 'Gaon'] },
  grandmother: { family: '박', given: '순례', latin: 'Park Sullye', sex: 'f', age: 68, look: 3021, temper: { warm: 0.9, calm: 0.5 }, call: ['할머니', 'Grandma'] },
  teacher: { family: '정', given: '다운', latin: 'Jeong Daun', sex: 'f', age: 28, look: 905, temper: { warm: 0.8, calm: 0.8, formal: 0.4 }, call: ['선생님', 'teacher'] },
  jiho: { family: '배', given: '지호', latin: 'Bae Jiho', sex: 'm', age: 5.3, look: 52, temper: { warm: 0.7, curious: 0.8 }, call: ['지호', 'Jiho'] },
  seoa: { family: '윤', given: '서아', latin: 'Yoon Seoa', sex: 'f', age: 5.6, look: 610, temper: { warm: 0.5, proud: 0.5 }, call: ['서아', 'Seoa'] },
  yuna: { family: '하', given: '유나', latin: 'Ha Yuna', sex: 'f', age: 4.9, look: 233, temper: { warm: 0.6, calm: -0.4 }, call: ['유나', 'Yuna'] },
  doyun: { family: '강', given: '도윤', latin: 'Kang Doyun', sex: 'm', age: 5.9, look: 1410, temper: { warm: -0.5, proud: 0.9, calm: -0.5 }, call: ['도윤이', 'Doyun'] },
  neighbour: { family: '최', given: '만복', latin: 'Choi Manbok', sex: 'm', age: 76, look: 2888, temper: { warm: 0.9, calm: 0.8 }, call: ['옆집 할아버지', 'the grandfather next door'] },
  shopkeeper: { family: '오', given: '금자', latin: 'Oh Geumja', sex: 'f', age: 58, look: 1733, temper: { warm: 0.6, curious: 0.7 }, call: ['가게 아주머니', 'the lady at the shop'] },
};
/** "하루야", "지훈아": the name as it is called out. */
export const call = (name: string): string => { const c = name.charCodeAt(name.length - 1) - 0xac00; return c < 0 || c > 11171 ? name : `${name}${c % 28 ? '아' : '야'}`; };
/** "하루가", "지훈이가": the name inside a sentence, before a particle. */
export const soft = (name: string): string => { const c = name.charCodeAt(name.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 ? `${name}이` : name; };
export const FAMILY = ['mother', 'father', 'sibling', 'grandmother'] as const satisfies Role[];

/** Puts the family, the friends and the neighbours into the town. Called once, before anybody has moved. */
export function makeCast(sim: Sim, home: `pl:${string}`): void {
  const me = sim.player, B = sim.service('society');
  Object.assign(me, { name: { family: '문', given: sim.beginning.name || '하루', latin: '' }, sex: sim.beginning.sex ?? 'm', born: Math.floor(sim.now - 5.05 * YEAR), look: (sim.beginning.sex ?? 'm') === 'f' ? 11 : 9, money: 0, household: 'h:kid', speaks: { ko: 0.15, en: 1 }, needs: { fed: 0.42, rested: 0.95, health: 1, mood: 0.75, warmth: 0.9, clean: 0.8, company: 0.6 } });
  for (const i of sim.carried(PLAYER)) sim.items.delete(i.id);
  // In pyjamas, until somebody helps with the buttons.
  const W = sim.service('wardrobe'); W.put(PLAYER, 'top', 'pyjama', 0x4f8fb0); W.put(PLAYER, 'bottom', 'wide', 0x4f8fb0);
  for (const role of Object.keys(CAST) as Role[]) {
    const c = CAST[role], id = ID[role], kin = (FAMILY as readonly Role[]).includes(role);
    sim.people.set(id, { id, name: { family: c.family, given: c.given, latin: c.latin }, sex: c.sex, born: Math.floor(sim.now - c.age * YEAR), look: c.look, temper: { warm: 0, calm: 0, formal: 0, curious: 0, proud: 0, thrifty: 0, ...c.temper }, household: kin ? 'h:kid' : null, job: null, needs: { fed: 0.8, rested: 0.9, health: 1, mood: 0.8, warmth: 0.9, clean: 0.9, company: 0.8 }, money: 0, pose: { ...me.pose }, place: null, floor: 0, doing: { act: 'stand', since: sim.now }, speaks: { ko: 1 }, likes: [], dislikes: [] });
    sim.cast.add(id);
  }
  sim.households.set('h:kid', { id: 'h:kid', home, members: [PLAYER, ...FAMILY.map(r => ID[r])], rent: 0, rentTo: null, money: 2_400_000, paidUntil: sim.now + 1000 * DAY });
  const tie = (a: PersonId, b: PersonId, kind: Parameters<typeof B.bond>[0]['kind'], years: number) => B.bond({ a, b, kind, since: Math.floor(sim.now - years * YEAR) });
  for (const p of ['mother', 'father'] as const) { tie(ID[p], PLAYER, 'parent', 5); tie(ID[p], ID.sibling, 'parent', 2.7); } tie(ID.mother, ID.father, 'spouse', 8); tie(ID.sibling, PLAYER, 'sibling', 2.7); tie(ID.grandmother, PLAYER, 'grandparent', 5); tie(ID.grandmother, ID.father, 'parent', 37); tie(ID.grandmother, ID.sibling, 'grandparent', 2.7);
  for (const f of ['jiho', 'seoa', 'yuna', 'doyun'] as const) tie(ID[f], PLAYER, 'classmate', 0.1); tie(ID.neighbour, PLAYER, 'neighbour', 5);
}
