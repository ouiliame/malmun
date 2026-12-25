import { dateOf, DAY, holidayOn, HOUR, type GameTime, type LocalText, type PlaceKind } from '../../core';
import type { Town } from './briefs';
const t = (text: string, en: string, check?: string): LocalText => ({ text, en, ...(check ? { check } : {}) });
export interface Festival {
  id: string; name: LocalText; /** Kept across the country, or only here. */ local: boolean;
  /** A holiday of the core calendar, or a month with its weekdays from Monday 0. */ on: { holiday: string } | { month: number; days: number[] };
  hours: [number, number]; /** Where people gather: a spot, a landmark or a quarter; absent at home. */ at?: string;
  /** What people do. */ custom: LocalText[]; /** What people say to each other. */ wish?: LocalText;
  sells: string[]; decor?: 'lanterns' | 'bunting' | 'garlands' | 'flags' | 'boughs'; /** Shops that shut for the day; 'most' leaves food, transport and emergencies. */ shut?: 'most' | 'offices'; mood: number;
}
const F = (id: string, name: LocalText, on: string | [number, number[]], hours: [number, number], o: Partial<Festival>): Festival => ({ id, name, local: typeof on !== 'string', on: typeof on === 'string' ? { holiday: on } : { month: on[0], days: on[1] }, hours, custom: [], sells: [], mood: .05, ...o });
const FR: Festival[] = [
  F('newyear', t('jour de l’An', 'New Year’s Day'), 'newyear', [10, 24], { shut: 'most', wish: t('Bonne année et bonne santé !', 'Happy New Year, and good health!'), custom: [t('On se fait la bise, même avec les voisins qu’on évite.', 'People kiss on both cheeks, even neighbours they avoid.'), t('On peut souhaiter la bonne année jusqu’à la fin du mois.', 'You can say happy New Year until the end of the month.')] }),
  F('rois', t('l’Épiphanie', 'Epiphany'), [1, [6]], [8, 20], { local: false, sells: ['galette'], custom: [t('Celui qui trouve la fève porte la couronne.', 'Whoever finds the charm in the cake wears the crown.'), t('Le plus jeune se cache sous la table et dit à qui va chaque part.', 'The youngest hides under the table and says who gets each slice.')], wish: t('C’est toi le roi !', 'You’re the king!') }),
  F('chandeleur', t('la Chandeleur', 'Candlemas'), 'chandeleur', [16, 22], { sells: ['crepe'], custom: [t('On mange des crêpes toute la soirée.', 'People eat pancakes all evening.')] }),
  F('mai', t('la fête du Travail', 'Labour Day'), 'labour', [9, 19], { shut: 'most', sells: ['muguet'], at: 'stationsquare', custom: [t('On offre un brin de muguet. Ça porte bonheur.', 'You give a sprig of lily of the valley, for luck.')], wish: t('Tiens, c’est pour toi. Ça porte bonheur.', 'Here, this is for you. It brings luck.') }),
  F('victoire', t('le 8 mai', 'Victory Day'), 'victory', [10, 12], { shut: 'offices', decor: 'flags', custom: [t('La fanfare joue devant la mairie, toujours un peu trop vite.', 'The band plays outside the town hall, always slightly too fast.')] }),
  F('musique', t('la fête de la Musique', 'Music Day'), 'musique', [17, 26], { at: 'churchsquare', decor: 'garlands', mood: .12, custom: [t('Tout le monde a le droit de jouer dehors, même mal.', 'Anyone may play outside, even badly.')] }),
  F('quatorze', t('le 14 Juillet', 'Bastille Day'), 'quatorze', [18, 26], { at: 'towpath', shut: 'most', decor: 'flags', mood: .14, custom: [t('Il y a un bal chez les pompiers et un feu d’artifice à onze heures.', 'There is a dance at the fire station and fireworks at eleven.')] }),
  F('assomption', t('le 15 Août', 'Assumption'), 'assomption', [9, 20], { shut: 'most', custom: [t('La ville est vide. Ceux qui restent se disent bonjour plus longtemps.', 'The town is empty. Those who stay greet each other for longer.')] }),
  F('rentree', t('la rentrée', 'back to school'), [9, [0]], [8, 18], { local: false, custom: [t('Les cartables sont neufs et trop grands.', 'The schoolbags are new and too big.')], wish: t('Bonne rentrée !', 'Have a good start to the year!') }),
  F('toussaint', t('la Toussaint', 'All Saints’ Day'), 'toussaint', [9, 18], { shut: 'most', sells: ['chrysantheme'], custom: [t('On porte des chrysanthèmes au cimetière. On n’en offre jamais à quelqu’un.', 'People take chrysanthemums to the cemetery. You never give them to anyone.')] }),
  F('armistice', t('le 11 Novembre', 'Armistice Day'), 'armistice', [10.5, 12], { shut: 'offices', decor: 'flags', custom: [t('Les enfants de l’école lisent les noms.', 'The schoolchildren read out the names.')] }),
  F('marchenoel', t('le marché de Noël', 'the Christmas market'), [12, [3, 4]], [11, 21], { local: false, at: 'churchsquare', sells: ['marrons', 'vinchaud'], decor: 'garlands', mood: .1, custom: [t('On boit du vin chaud et on se plaint qu’il y a trop de monde.', 'People drink mulled wine and complain that it’s crowded.')], wish: t('Bonnes fêtes !', 'Happy holidays!') }),
  F('noel', t('Noël', 'Christmas'), 'noel', [10, 24], { shut: 'most', decor: 'garlands', mood: .12, custom: [t('Le repas commence à midi et finit quand il fait nuit.', 'Lunch starts at noon and ends after dark.')], wish: t('Joyeux Noël !', 'Merry Christmas!') }),
];
export const FESTIVALS: Record<Town, Festival[]> = {
  yunpo: [
    F('newyear', t('새해 첫날', 'New Year’s Day'), 'newyear', [6, 10], { at: 'seawall', mood: .1, shut: 'offices', custom: [t('방파제에서 해돋이를 보고 소원을 빌어요.', 'People watch the sunrise from the sea wall and make a wish.')], wish: t('새해 복 많이 받으세요.', 'Happy New Year.') }),
    F('seollal', t('설날', 'Lunar New Year'), 'seollal', [7, 21], { shut: 'most', sells: ['tteokguk'], decor: 'lanterns', mood: .12, custom: [t('아침에 차례를 지내고 떡국을 먹어요.', 'In the morning families honour their ancestors and eat rice-cake soup.'), t('아이들은 어른께 세배를 하고 세뱃돈을 받아요.', 'Children bow to their elders and are given New Year money.')], wish: t('새해 복 많이 받으세요.', 'Happy New Year.') }),
    F('samiljeol', t('삼일절', 'Independence Movement Day'), 'samiljeol', [9, 18], { shut: 'offices', decor: 'flags', custom: [t('집집마다 태극기를 걸어요.', 'Homes hang out the national flag.')] }),
    F('boat', t('풍어제', 'the Big Catch rite'), [4, [5]], [9, 22], { at: 'netyard', decor: 'flags', mood: .14, sells: ['tteok', 'makgeolli'], custom: [t('배마다 오색 깃발을 달고 바다에 떡을 던져요.', 'Every boat flies five-coloured flags, and rice cakes are thrown into the sea.'), t('제일 어린 선원이 제일 먼저 술을 받아요. 여기만 그래요.', 'The youngest hand is served first. Only here.')], wish: t('만선하세요!', 'May your boat come home full!') }),
    F('children', t('어린이날', 'Children’s Day'), 'children', [10, 18], { at: 'playground', shut: 'offices', decor: 'bunting', mood: .1, custom: [t('오늘은 애들이 대장이에요.', 'Today the children are in charge.')] }),
    F('parents', t('어버이날', 'Parents’ Day'), 'parents', [8, 21], { sells: ['carnation'], custom: [t('부모님께 카네이션을 달아 드려요.', 'People pin a carnation on their parents.')], wish: t('낳아 주시고 길러 주셔서 감사합니다.', 'Thank you for having me and raising me.') }),
    F('lanterns', t('연등 행렬', 'the lantern procession'), [5, [5]], [18, 23], { local: false, at: 'pines', decor: 'lanterns', mood: .1, custom: [t('솔마루절에서 연등을 들고 천변까지 걸어요.', 'People walk with lanterns from Pine Ridge Temple to the stream.')] }),
    F('mud', t('물때 축제', 'the Low Tide festival'), [7, [5, 6]], [10, 20], { at: 'reeds', decor: 'bunting', mood: .12, sells: ['kalguksu'], custom: [t('갯벌에서 조개를 캐고, 제일 못생긴 조개가 상을 받아요.', 'People dig for clams, and the ugliest one wins a prize.')] }),
    F('liberation', t('광복절', 'Liberation Day'), 'liberation', [9, 18], { shut: 'offices', decor: 'flags' }),
    F('chuseok', t('추석', 'Chuseok, the harvest festival'), 'chuseok', [7, 24], { shut: 'most', sells: ['songpyeon'], decor: 'lanterns', mood: .14, custom: [t('가족이 모여서 송편을 빚어요.', 'Families gather and shape half-moon rice cakes.'), t('밤에는 보름달을 보고 소원을 빌어요.', 'At night they look at the full moon and make a wish.')], wish: t('추석 잘 보내세요.', 'Have a good Chuseok.') }),
    F('hangeul', t('한글날', 'Hangul Day'), 'hangeul', [9, 18], { shut: 'offices', custom: [t('한글이 태어난 걸 기념하는 날이에요.', 'The day celebrates the Korean alphabet.')] }),
    F('gimjang', t('김장철', 'kimchi-making week'), [11, [3, 4, 5]], [8, 19], { local: false, at: 'well', mood: .08, custom: [t('골목에 배추가 산처럼 쌓여요. 지나가면 붙잡혀요.', 'Cabbages are piled like hills in the lane. If you walk past, you will be put to work.')], wish: t('와서 한 입 먹어 봐요.', 'Come and taste a bite.') }),
    F('christmas', t('성탄절', 'Christmas'), 'christmas', [10, 23], { shut: 'offices', decor: 'garlands', mood: .06, custom: [t('연인들이 케이크를 사요.', 'Couples buy a cake.')], wish: t('메리 크리스마스!', 'Merry Christmas!') }),
  ],
  clervanne: [...FR,
    F('lanternes', t('la nuit des Tanneurs', 'Tanners’ Night'), [10, [5]], [18, 25], { at: 'lofts', decor: 'lanterns', mood: .14, sells: ['vinchaud'], custom: [t('On allume une lampe dans chaque séchoir et on lit les noms des anciens ouvriers.', 'A lamp is lit in every drying loft, and the names of the old workers are read out.')] }),
    F('vendanges', t('les vendanges', 'the grape harvest'), [9, [4, 5, 6]], [7, 20], { at: 'vines', mood: .12, sells: ['raisin'], decor: 'boughs', custom: [t('Toute la ville monte à la Côte, sécateur en poche.', 'The whole town goes up the Slope with clippers in their pockets.'), t('Le dernier panier est porté par le plus vieux et le plus jeune.', 'The last basket is carried by the oldest and the youngest.')] }),
    F('passeur', t('la traversée du Passeur', 'the Ferryman’s Crossing'), [6, [2]], [15, 22], { at: 'towpath', mood: .12, decor: 'bunting', custom: [t('On traverse la Mervaine dans tout ce qui flotte, sauf un bateau.', 'People cross the Mervaine in anything that floats, except a boat.')] }),
  ],
  salvane: [...FR.map(f => (f.id === 'musique' ? { ...f, at: 'nets' } : f.id === 'quatorze' ? { ...f, at: 'beach' } : f.id === 'marchenoel' ? { ...f, at: 'nets' } : f)),
    F('joutes', t('les joutes du Grand Canal', 'the Canal jousts'), [8, [5, 6]], [15, 24], { at: 'steps', mood: .16, decor: 'bunting', sells: ['tielle'], custom: [t('Deux barques, deux lances, et le perdant finit à l’eau.', 'Two boats, two lances, and the loser ends up in the water.')], wish: t('À l’eau !', 'Into the water!') }),
    F('benediction', t('la bénédiction des barques', 'the Blessing of the Boats'), [6, [6]], [10, 18], { at: 'nets', mood: .12, decor: 'flags', custom: [t('On jette une couronne de fleurs à la mer pour ceux qui n’en sont pas revenus.', 'A wreath is thrown into the sea for those who did not come back from it.')] }),
    F('sardinade', t('la grande sardinade', 'the Great Sardine Grill'), [7, [5]], [18, 25], { at: 'beach', mood: .12, sells: ['sardines'], decor: 'garlands', custom: [t('On mange avec les doigts et on rentre en sentant la fumée.', 'You eat with your fingers and go home smelling of smoke.')] }),
  ],
};
export function festivalsOn(town: Town, now: GameTime): Festival[] {
  const d = dateOf(now), h = holidayOn(now, town === 'yunpo' ? 'yunpo' : 'clervanne');
  return FESTIVALS[town].filter(f => ('holiday' in f.on ? f.on.holiday === h?.id : f.on.month === d.month && f.on.days.includes(d.weekday)));
}
/** The next festivals after now, soonest first, with the moment each begins. */
export function nextFestivals(town: Town, now: GameTime, limit = 3): { festival: Festival; at: GameTime }[] {
  const out: { festival: Festival; at: GameTime }[] = [], day = Math.floor(now / DAY) * DAY;
  for (let i = 0; i < 84 && out.length < limit; i++) for (const f of festivalsOn(town, day + i * DAY)) { const at = day + i * DAY + f.hours[0] * HOUR; if (at > now && !out.some(o => o.festival.id === f.id)) out.push({ festival: f, at }); }
  return out.sort((a, b) => a.at - b.at).slice(0, limit);
}
/** Open-air market days: the dates ending in 1 and 6 in Yunpo; Wednesday and Saturday mornings in France. */
export const marketDay = (town: Town, now: GameTime): boolean => { const d = dateOf(now); return town === 'yunpo' ? d.date % 5 === 1 : d.weekday === 2 || d.weekday === 5; };
export const FEEDS: PlaceKind[] = ['restaurant', 'bar', 'convenience', 'station', 'metro', 'hospital', 'hotel', 'bath', 'worship', 'police', 'port', 'cinema'];
