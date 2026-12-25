import type { Rng } from '../../core';

/** Given names by the decade a person was born in, as they were actually given. Year 1 of the game is taken as 2026. */
export type Sex = 'f' | 'm';
type Decades = [number, string, string][];

const KO: Decades = [
  [1940, '영자 순자 정자 춘자 옥순 명자 순옥 복순 말순 경자 숙자 정순 금자', '영수 영호 영식 종수 광수 병철 춘식 만수 정식 용호 길수 상철'],
  [1950, '영숙 영희 정숙 순희 경자 현숙 정희 명숙 순덕 옥자 춘희 영순', '영수 영호 영식 성수 정호 영철 병호 종호 광수 상철 동수 기철'],
  [1960, '미숙 미경 경숙 은숙 명숙 혜숙 은희 경희 영미 정희 미자 현숙 혜경', '성호 영철 경수 상호 병호 종호 진호 성수 창호 기철 용수 영진 재호'],
  [1970, '은주 은영 미영 현주 지영 은정 현정 미정 수진 선영 은경 희정 경아 정은', '정훈 성훈 상훈 성호 지훈 성진 정호 상현 동현 재영 승현 경호 영진 태수'],
  [1980, '지혜 지영 은정 수진 혜진 지은 보람 아름 민정 유진 선영 미선 현진 유리', '지훈 성민 현우 동현 상훈 준호 민수 성훈 진우 재현 승호 태현 정민'],
  [1990, '유진 민지 수빈 지원 지현 지은 수진 예지 은지 소영 다은 혜진 하나 소희', '현우 민수 동현 준영 성민 재현 승현 민석 준혁 태영 우진 상민 진호'],
  [2000, '서연 민서 수빈 지원 지우 예은 지민 채원 은서 서현 가은 유나', '민준 현우 준서 동현 우진 건우 승민 도현 예준 시현 태민 지환'],
  [2010, '서윤 지우 서현 하윤 하은 지유 윤서 채원 다은 소율 시은 예린', '서준 예준 도윤 시우 주원 하준 지호 지후 준우 건우 은찬 도현'],
  [2020, '이서 서아 하윤 지아 아린 하린 지안 수아 유나 채이 윤슬', '이준 도윤 하준 은우 시우 이안 선우 유준 로운 태오 지안'],
];
const FR: Decades = [
  [1940, 'Monique Françoise Jacqueline Jeannine Danielle Nicole Colette Michèle Annie Christiane Josette', 'Jean Michel André Pierre Claude Jacques Bernard Roger René Gérard Daniel Guy'],
  [1950, 'Martine Chantal Françoise Catherine Brigitte Monique Annie Nicole Dominique Évelyne Sylvie', 'Patrick Alain Gérard Bernard Christian Daniel Jean-Pierre Philippe Serge Jean-Claude Dominique'],
  [1960, 'Sylvie Catherine Nathalie Isabelle Valérie Christine Corinne Véronique Patricia Laurence Florence', 'Philippe Thierry Pascal Laurent Éric Bruno Christophe Didier Frédéric Marc Olivier'],
  [1970, 'Nathalie Sandrine Stéphanie Christelle Karine Céline Virginie Delphine Séverine Laetitia Sophie', 'Christophe Stéphane David Frédéric Sébastien Nicolas Jérôme Olivier Cédric Fabrice'],
  [1980, 'Aurélie Émilie Céline Julie Élodie Audrey Virginie Marion Jennifer Vanessa Mélanie', 'Nicolas Julien Guillaume Thomas Mickaël Jérémy Romain Sébastien Benoît Vincent Mathieu'],
  [1990, 'Marine Laura Camille Pauline Manon Marie Mathilde Justine Charlotte Chloé Morgane', 'Kevin Thomas Alexandre Quentin Maxime Florian Antoine Valentin Clément Hugo Alexis'],
  [2000, 'Léa Manon Emma Chloé Camille Océane Inès Clara Sarah Lucie Jade Anaïs', 'Lucas Théo Enzo Thomas Hugo Maxime Mathis Nathan Clément Louis Antoine'],
  [2010, 'Emma Louise Jade Alice Chloé Lina Rose Mila Inès Juliette Ambre', 'Gabriel Louis Jules Raphaël Adam Arthur Léo Nathan Hugo Sacha Ethan'],
  [2020, 'Jade Louise Alba Ambre Alma Emma Romy Iris Adèle Jeanne', 'Gabriel Raphaël Léo Louis Maël Noah Jules Malo Marceau Gaspard'],
];
/** Families whose elders came from elsewhere. Children born here mostly carry names from both worlds. */
export type Origin = 'local' | 'maghreb' | 'westafrica' | 'portugal' | 'vietnam' | 'poland' | 'indonesia' | 'uzbekistan' | 'philippines';
interface Pool { fam: string; f: string; m: string; /** Names for those born in the city; empty means the local lists. */ f2?: string; m2?: string }
const FR_FROM: Partial<Record<Origin, Pool>> = {
  maghreb: { fam: 'Haddad Benali Amrani Belkacem Cherif Mansouri Bouzid Ziani Khelifi Saïdi', f: 'Fatima Khadija Malika Zohra Aïcha Naïma Samira', m: 'Mohamed Ahmed Ali Rachid Mustapha Abdelkader Hassan', f2: 'Nadia Leïla Samia Yasmine Inès Sarah Lina Myriam', m2: 'Karim Mehdi Sofiane Yanis Adam Nassim Rayan Samir' },
  westafrica: { fam: 'Diallo Traoré Koné Diop Ndiaye Coulibaly Camara Sow', f: 'Aminata Fatou Mariam Awa Kadiatou Rokhaya', m: 'Mamadou Moussa Ibrahima Ousmane Cheikh Boubacar', f2: 'Aïssatou Awa Maïmouna Inès Coumba Sarah', m2: 'Moussa Issa Adama Ibrahim Malik Noah' },
  portugal: { fam: 'Ferreira Da Silva|Pereira Fernandes Gonçalves Lopes Martins', f: 'Maria Fernanda Rosa Lurdes Teresa', m: 'Manuel António José Carlos Joaquim', f2: 'Sandra Élodie Laura Mélanie Clara', m2: 'David Anthony Hugo Paulo Lucas' },
  vietnam: { fam: 'Nguyen Tran Le Pham Hoang', f: 'Lan Mai Hoa Thu Linh', m: 'Minh Tuan Hung Long Duc', f2: 'Mai Julie Linh Émilie Anna', m2: 'Kévin Minh Thomas Alexandre Paul' },
  poland: { fam: 'Kowalski Nowak Kaczmarek Wozniak Lewandowski', f: 'Danuta Halina Irena Teresa', m: 'Stanislas Casimir Jean Édouard', f2: '', m2: '' },
};
/** [Hangul, Latin] for residents of Yunpo from abroad; the family name stays in the given name where that is how the person is called. */
const KO_FROM: Partial<Record<Origin, { f: [string, string, string][]; m: [string, string, string][] }>> = {
  vietnam: { f: [['응우옌', '티흐엉', 'Nguyen Thi Huong'], ['쩐', '티란', 'Tran Thi Lan'], ['팜', '투이', 'Pham Thuy'], ['레', '티마이', 'Le Thi Mai'], ['호앙', '린', 'Hoang Linh']], m: [['응우옌', '반민', 'Nguyen Van Minh'], ['쩐', '득', 'Tran Duc'], ['레', '꽝', 'Le Quang']] },
  indonesia: { f: [['', '시티', 'Siti'], ['', '데위', 'Dewi']], m: [['', '부디', 'Budi'], ['', '아구스', 'Agus'], ['', '리즈키', 'Rizki'], ['', '와얀', 'Wayan']] },
  uzbekistan: { f: [['', '딜노자', 'Dilnoza'], ['', '말리카', 'Malika']], m: [['', '아지즈', 'Aziz'], ['', '루스탐', 'Rustam'], ['', '티무르', 'Timur']] },
  philippines: { f: [['', '그레이스', 'Grace'], ['', '마리셀', 'Maricel'], ['', '조이', 'Joy']], m: [['', '마크', 'Mark'], ['', '조엘', 'Joel']] },
};
const FAM_KO: [string, string, number][] = [['김', 'Kim', 215], ['이', 'Lee', 147], ['박', 'Park', 84], ['최', 'Choi', 47], ['정', 'Jung', 43], ['강', 'Kang', 24], ['조', 'Cho', 21], ['윤', 'Yoon', 21], ['장', 'Jang', 20], ['임', 'Lim', 17], ['한', 'Han', 15], ['오', 'Oh', 15], ['서', 'Seo', 15], ['신', 'Shin', 15], ['권', 'Kwon', 14], ['황', 'Hwang', 14], ['안', 'Ahn', 14], ['송', 'Song', 14], ['류', 'Ryu', 13], ['전', 'Jeon', 11], ['홍', 'Hong', 11], ['고', 'Ko', 9], ['문', 'Moon', 9], ['양', 'Yang', 9], ['손', 'Son', 9], ['배', 'Bae', 8], ['백', 'Baek', 8], ['허', 'Heo', 7], ['남', 'Nam', 5], ['노', 'Noh', 5], ['하', 'Ha', 5], ['곽', 'Kwak', 4], ['주', 'Joo', 4], ['구', 'Koo', 4], ['우', 'Woo', 4], ['탁', 'Tak', 1], ['제', 'Je', 1]];
const FAM_FR = 'Martin Bernard Dubois Robert Petit Durand Leroy Moreau Simon Lefebvre Roux Fournier Girard Bonnet Lambert Fontaine Rousseau Lefèvre Faure Mercier Blanc Guérin Boyer Garnier Chevalier Legrand Gauthier Perrin Morin Roussel Masson Marchand Duval Lemaire Dufour Meunier Brun Blanchard Giraud Joly Rivière Brunet Gaillard Barbier Renard Roche Picard Colin Vidal Caron Aubert Carpentier Poirier Charpentier Moulin Tessier Perrot Besson Marty Vasseur Collet Blanchet Delorme Pasquier Jacquet Lacroix Chauvin Bouvier Prévost Marchal Tanneur'.split(' ');

const INIT = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'], VOW = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'], FIN = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
/** Revised Romanization of a given name, syllable by syllable, as in passports. */
export function romanize(s: string): string {
  let out = ''; for (const ch of s) { const c = ch.charCodeAt(0) - 0xac00; if (c < 0 || c > 11171) { out += ch; continue; } out += INIT[Math.floor(c / 588)] + VOW[Math.floor((c % 588) / 28)] + FIN[c % 28]; }
  return out.charAt(0).toUpperCase() + out.slice(1);
}
/** Does the last syllable end in a consonant? Decides 아/야, 이/가 and the rest. */
export const closed = (s: string): boolean => { const c = s.charCodeAt(s.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 !== 0; };

const list = (s: string) => s.split(' ').filter(Boolean).map(x => x.replace('|', ' '));
export interface Named { family: string; given: string; latin: string }
export function familyName(lang: 'ko' | 'fr', origin: Origin, rng: Rng): string {
  if (lang === 'ko') return rng.weighted(FAM_KO, f => f[2])[0];
  const p = FR_FROM[origin]; return p ? rng.pick(p.fam.replace('Da Silva|', 'Da|Silva ').split(' ').filter(Boolean).map(x => x.replace('|', ' '))) : rng.pick(FAM_FR);
}
/** `avoid` holds given names already used in the family. */
export function fullName(lang: 'ko' | 'fr', sex: Sex, bornYear: number, family: string, origin: Origin, bornHere: boolean, rng: Rng, avoid: Set<string> = new Set()): Named {
  const from = lang === 'ko' && !bornHere ? KO_FROM[origin] : undefined;
  if (from) { const [f, g, l] = rng.pick(from[sex]); return { family: f, given: g, latin: l }; }
  const table = lang === 'ko' ? KO : FR, row = table[Math.max(0, Math.min(table.length - 1, Math.floor((bornYear - 1940) / 10)))];
  let pool = list(sex === 'f' ? row[1] : row[2]); const p = lang === 'fr' ? FR_FROM[origin] : undefined;
  if (p) { const own = list((bornHere ? (sex === 'f' ? p.f2 : p.m2) : sex === 'f' ? p.f : p.m) ?? ''); if (own.length && (!bornHere || rng.chance(0.75))) pool = own; }
  const free = pool.filter(n => !avoid.has(n)), given = rng.pick(free.length ? free : pool); avoid.add(given);
  return { family, given, latin: lang === 'ko' ? `${FAM_KO.find(f => f[0] === family)?.[1] ?? romanize(family)} ${romanize(given)}` : `${given} ${family}` };
}
/** Every name the city can give, for the tests. */
export const allNames = { KO, FR, FAM_KO, FAM_FR };
