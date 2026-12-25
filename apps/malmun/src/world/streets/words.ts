import type { LocalText, PlaceKind } from '../../core';
/** What shops, walls and streets say. Everyday Korean and French, short as signs are. `check` marks a line for a native speaker. */
const t = (text: string, en: string, check?: string): LocalText => (check ? { text, en, check } : { text, en });
type Trade = { sub: LocalText; blades: LocalText[]; glass: LocalText[]; icon?: string };
export const KO: Partial<Record<PlaceKind, Trade>> = {
  restaurant: { sub: t('백반 · 찌개 · 국수', 'set meals, stews, noodles'), blades: [t('백반', 'set meals'), t('국밥', 'soup with rice'), t('칼국수', 'knife-cut noodles'), t('냉면', 'cold noodles')], glass: [t('포장 됩니다', 'takeaway available'), t('어서 오세요', 'welcome')] },
  cafe: { sub: t('커피 · 차 · 디저트', 'coffee, tea, desserts'), blades: [t('커피', 'coffee'), t('찻집', 'tea room')], glass: [t('오늘의 커피', 'coffee of the day'), t('자리 있어요', 'seats free')] },
  bakery: { sub: t('매일 아침 굽습니다', 'baked every morning'), blades: [t('빵', 'bread')], glass: [t('갓 구운 빵', 'freshly baked bread')] },
  convenience: { sub: t('도시락 · 음료 · 생활용품', 'boxed meals, drinks, household goods'), blades: [t('편의점', 'convenience store')], glass: [t('24시간 영업', 'open 24 hours')] },
  grocer: { sub: t('과일 · 채소 · 쌀', 'fruit, vegetables, rice'), blades: [t('과일', 'fruit'), t('쌀', 'rice')], glass: [t('배달 됩니다', 'we deliver')] },
  pharmacy: { sub: t('처방 조제', 'prescriptions filled'), blades: [t('약', 'medicine')], glass: [t('처방전 받습니다', 'prescriptions accepted')] },
  hairdresser: { sub: t('커트 · 파마 · 염색', 'cuts, perms, colour'), blades: [t('미용실', 'hair salon')], glass: [t('예약 환영', 'bookings welcome')] },
  laundry: { sub: t('세탁 · 다림질 · 수선', 'cleaning, ironing, mending'), blades: [t('세탁', 'laundry')], glass: [t('옷 수선', 'clothes mended')] },
  hardware: { sub: t('공구 · 페인트 · 열쇠', 'tools, paint, keys'), blades: [t('철물', 'hardware'), t('열쇠', 'keys')], glass: [t('열쇠 복사', 'keys copied')] },
  bar: { sub: t('치킨 · 생맥주 · 안주', 'fried chicken, draught beer, snacks'), blades: [t('호프', 'beer house'), t('생맥주', 'draught beer'), t('치킨', 'fried chicken')], glass: [t('생맥주', 'draught beer')] },
  agency: { sub: t('전세 · 월세 · 매매', 'deposit leases, monthly rent, sales'), blades: [t('부동산', 'housing agency')], glass: [t('월세 방 있음', 'rooms to let by the month'), t('원룸 · 투룸', 'one room, two rooms')] },
  florist: { sub: t('꽃다발 · 화분', 'bouquets, potted plants'), blades: [t('꽃', 'flowers')], glass: [t('꽃 배달', 'flower delivery')] },
  clothes: { sub: t('여성복 · 남성복', 'women’s wear, men’s wear'), blades: [t('옷', 'clothes')], glass: [t('신상품 입고', 'new stock in')] },
  bath: { sub: t('목욕 · 사우나 · 세신', 'baths, sauna, body scrub'), blades: [t('목욕탕', 'bathhouse'), t('사우나', 'sauna')], glass: [t('온탕 · 냉탕', 'hot pool, cold pool')] },
  workshop: { sub: t('용접 · 수리', 'welding, repairs'), blades: [t('수리', 'repairs'), t('용접', 'welding')], glass: [t('고쳐 드립니다', 'we fix things')] },
  market: { sub: t('싱싱한 활어', 'fresh live fish'), blades: [t('활어', 'live fish')], glass: [] },
  hotel: { sub: t('숙박 · 온돌방', 'rooms, heated-floor rooms'), blades: [t('여관', 'inn'), t('숙박', 'lodging')], glass: [t('빈방 있음', 'vacancies')] },
  books: { sub: t('새 책 · 헌책', 'new and used books'), blades: [t('책', 'books')], glass: [t('헌책 삽니다', 'we buy used books')] },
};
export const FR: Partial<Record<PlaceKind, Trade>> = {
  restaurant: { sub: t('cuisine maison', 'home cooking'), blades: [], glass: [t('Plat du jour', 'dish of the day'), t('Fait maison', 'made here')], icon: 'fork' },
  cafe: { sub: t('café · brasserie', 'café and brasserie'), blades: [], glass: [t('Petit déjeuner', 'breakfast'), t('Bières pression', 'draught beer')], icon: 'cup' },
  bakery: { sub: t('pain · viennoiserie · pâtisserie', 'bread, morning pastries, cakes'), blades: [], glass: [t('Pain au levain', 'sourdough bread'), t('Artisan boulanger', 'craft baker')], icon: 'croissant' },
  grocer: { sub: t('fruits · légumes · vins', 'fruit, vegetables, wine'), blades: [], glass: [t('Produits de la région', 'local produce')], icon: 'pear' },
  pharmacy: { sub: t('ordonnances', 'prescriptions'), blades: [], glass: [t('Conseil et ordonnances', 'advice and prescriptions')], icon: 'cross' },
  hairdresser: { sub: t('coupe · couleur', 'cuts and colour'), blades: [], glass: [t('Avec ou sans rendez-vous', 'with or without an appointment')], icon: 'scissors' },
  laundry: { sub: t('lavage · séchage', 'washing and drying'), blades: [], glass: [t('Ouvert 7 jours sur 7', 'open seven days a week')], icon: 'shirt' },
  hardware: { sub: t('outils · peinture · clés', 'tools, paint, keys'), blades: [], glass: [t('Clés minute', 'keys cut while you wait')], icon: 'key' },
  bar: { sub: t('bar · tabac · presse', 'bar, tobacco, newspapers'), blades: [], glass: [t('Timbres · Presse', 'stamps, newspapers')], icon: 'tabac' },
  agency: { sub: t('achat · vente · location', 'buying, selling, letting'), blades: [], glass: [t('Studios à louer', 'studio flats to let'), t('Nos annonces', 'our listings')], icon: 'key' },
  florist: { sub: t('bouquets · plantes', 'bouquets and plants'), blades: [], glass: [t('Fleurs de saison', 'flowers in season')], icon: 'flower' },
  books: { sub: t('livres neufs et d’occasion', 'new and used books'), blades: [], glass: [t('Coups de cœur du libraire', 'the bookseller’s favourites')], icon: 'book' },
  clothes: { sub: t('femme · homme · enfant', 'women, men, children'), blades: [], glass: [t('Entrée libre', 'come in and look round')], icon: 'shirt' },
  workshop: { sub: t('réparation · soudure', 'repairs and welding'), blades: [], glass: [t('Devis gratuit', 'free estimate')], icon: 'wrench' },
  hotel: { sub: t('chambres', 'rooms'), blades: [], glass: [t('Chambres libres', 'rooms free')], icon: 'key' },
};
/** Paper on walls, poles and columns. */
export const POSTERS: Record<'ko' | 'fr', { a: LocalText; b?: LocalText; look: string }[]> = {
  ko: [
    { a: t('방 있음', 'room to let'), b: t('보증금 조정 가능', 'deposit negotiable'), look: 'tear' }, { a: t('주차금지', 'no parking'), look: 'ban' }, { a: t('쓰레기 투기 금지', 'no dumping rubbish'), b: t('CCTV 작동 중', 'CCTV in operation'), look: 'ban' },
    { a: t('아르바이트 구함', 'part-time help wanted'), b: t('안으로 문의하세요', 'please ask inside'), look: 'paper' }, { a: t('고양이를 찾습니다', 'looking for our cat'), b: t('치즈색, 이름은 보리', 'ginger, answers to Bori'), look: 'cat' }, { a: t('윤포 바다 축제', 'Yunpo Sea Festival'), b: t('뱃머리 부두에서', 'at Bow Quay'), look: 'wave' },
    { a: t('피아노 레슨', 'piano lessons'), b: t('초보 환영', 'beginners welcome'), look: 'tear' }, { a: t('동네 노래자랑', 'neighbourhood singing contest'), b: t('누구나 참가 가능', 'open to everyone'), look: 'loud' }, { a: t('중고 자전거 팝니다', 'used bicycle for sale'), look: 'paper' }, { a: t('금연구역', 'no-smoking area'), look: 'ban' },
  ],
  fr: [
    { a: t('Défense d’afficher', 'post no bills'), b: t('Loi du 29 juillet 1881', 'law of 29 July 1881'), look: 'stencil' }, { a: t('À louer', 'to let'), b: t('2 pièces, 3e étage', 'two rooms, third floor'), look: 'tear' }, { a: t('Perdu : chat gris', 'lost: grey cat'), b: t('Il s’appelle Biscotte', 'his name is Biscotte'), look: 'cat' },
    { a: t('Vide-grenier', 'attic sale'), b: t('dimanche, quai du Moulin', 'Sunday, Mill Quay'), look: 'loud' }, { a: t('Fête de la Musique', 'Music Day'), b: t('21 juin, partout en ville', '21 June, all over town'), look: 'wave' }, { a: t('Concert à l’église', 'concert in the church'), b: t('entrée libre', 'free admission'), look: 'night' },
    { a: t('Cours de guitare', 'guitar lessons'), b: t('débutants bienvenus', 'beginners welcome'), look: 'tear' }, { a: t('Bal du 14 Juillet', 'Bastille Day dance'), b: t('place de la mairie', 'town hall square'), look: 'loud' }, { a: t('Stationnement interdit', 'no parking'), look: 'ban' }, { a: t('Don du sang', 'blood donation'), b: t('mardi à l’hôtel de ville', 'Tuesday at the town hall'), look: 'paper' },
  ],
};
/** Cloth banners across Korean streets, and the boards of the French market. */
export const BANNERS: Record<'ko' | 'fr', LocalText[]> = {
  ko: [t('새터초등학교 입학을 축하합니다', 'Congratulations on starting at New Ground Primary'), t('꽃게가 제철입니다 · 윤포어시장', 'Blue crab is in season · Yunpo Fish Hall'), t('산불 조심', 'Beware of forest fires'), t('어르신 무료 독감 예방접종', 'Free flu vaccinations for seniors'), t('우리 동네는 우리가 깨끗하게', 'Let’s keep our own neighbourhood clean')],
  fr: [t('Marché le samedi matin', 'Market on Saturday mornings'), t('Fromages fermiers', 'Farmhouse cheeses'), t('Miel et confitures', 'Honey and jams'), t('Fruits et légumes', 'Fruit and vegetables'), t('Volailles rôties', 'Roast poultry'), t('Olives et épices', 'Olives and spices')],
};
export const STALLS = [t('생선', 'fish'), t('건어물', 'dried fish'), t('반찬', 'side dishes'), t('떡', 'rice cakes'), t('나물', 'greens'), t('어묵', 'fish cakes'), t('호떡', 'sweet filled pancakes'), t('족발', 'braised pig’s trotters')];
/** Romanized as on real blue plates (Revised Romanization). */
export const ROMAN: Record<string, string> = { yeokjeonro: 'Yeokjeon-ro', jungangro: 'Jungang-ro', hanguro: 'Hanggu-ro', seongangil: 'Seongan-gil', sijanggil: 'Sijang-gil', solgogaegil: 'Solgogae-gil', cheonbyeongil: 'Cheonbyeon-gil', saeteoro: 'Saeteo-ro', hakgyogil: 'Hakgyo-gil', yeogapgil: 'Yeogap-gil', seongbukgil: 'Seongbuk-gil', doldamgil: 'Doldam-gil', umulgil: 'Umul-gil', seomungil: 'Seomun-gil', deungdaegil: 'Deungdae-gil' };
/** Small French streets, named the way old towns name them. */
export const LANES_FR: [string, string][] = [['rue du Four', 'Oven Street'], ['ruelle des Chats', 'Cats’ Alley'], ['rue des Tonneliers', 'Coopers’ Street'], ['passage du Puits', 'Well Passage'], ['rue de la Cloche', 'Bell Street'], ['rue du Vieux-Pressoir', 'Old Press Street'], ['ruelle des Lavandières', 'Washerwomen’s Alley'], ['rue des Trois-Clefs', 'Three Keys Street'], ['rue du Cerisier', 'Cherry Tree Street'], ['passage des Relieurs', 'Bookbinders’ Passage'], ['rue de la Lanterne', 'Lantern Street'], ['rue aux Herbes', 'Herb Street'], ['ruelle du Sabotier', 'Clog-maker’s Alley'], ['rue des Noyers', 'Walnut Street'], ['rue du Pot-d’Étain', 'Pewter Pot Street'], ['passage de l’Horloge', 'Clock Passage'], ['rue des Corroyeurs', 'Curriers’ Street'], ['ruelle du Paon', 'Peacock Alley'], ['rue de la Barrière', 'Tollgate Street'], ['rue du Colombier', 'Dovecote Street'], ['rue des Jardins', 'Garden Street'], ['ruelle aux Loups', 'Wolves’ Alley'], ['rue de la Treille', 'Vine Arbour Street'], ['passage du Tilleul', 'Lime Tree Passage'], ['rue des Vanniers', 'Basket-makers’ Street'], ['rue du Bac', 'Ferry Street'], ['rue de l’Abreuvoir', 'Watering Place Street'], ['ruelle des Orfèvres', 'Goldsmiths’ Alley'], ['rue du Grenier-à-Sel', 'Salt Store Street'], ['rue Traversière', 'Cross Street'], ['rue du Verger', 'Orchard Street'], ['passage Saint-Clervan', 'Saint Clervan Passage'], ['rue des Hirondelles', 'Swallows’ Street'], ['rue du Moulinet', 'Little Mill Street'], ['ruelle de la Poterne', 'Postern Alley'], ['rue des Poiriers', 'Pear Tree Street'], ['rue Basse', 'Lower Street'], ['rue du Guichet', 'Wicket Street'], ['rue des Teinturiers', 'Dyers’ Street'], ['ruelle du Rempart', 'Rampart Alley']];

/** Painted straight on a bare wall, years ago, for things made in towns like this one. None of these makers exists. */
// NATIVE: painted advertisements of invented makers, ko and fr.
export const ADS: Record<'ko' | 'fr', { a: LocalText; b: LocalText; look: string }[]> = {
  ko: [{ a: { text: '파도표 간장', en: 'Wave soy sauce' }, b: { text: '어머니 손맛 그대로', en: 'just as Mother makes it' }, look: 'wave' }, { a: { text: '등대 성냥', en: 'Lighthouse matches' }, b: { text: '비 오는 날에도', en: 'even on a rainy day' }, look: 'beam' }, { a: { text: '솔밭 사이다', en: 'Pine Grove soda' }, b: { text: '속까지 시원하게', en: 'cool all the way down' }, look: 'disc' }, { a: { text: '갈매기 세탁비누', en: 'Seagull laundry soap' }, b: { text: '바다처럼 깨끗하게', en: 'clean as the sea' }, look: 'stripe' }, { a: { text: '윤포 돌미역', en: 'Yunpo rock seaweed' }, b: { text: '생일에는 미역국', en: 'seaweed soup on your birthday' }, look: 'wave' }, { a: { text: '보름달 연탄', en: 'Full Moon briquettes' }, b: { text: '밤새 따뜻합니다', en: 'warm all night' }, look: 'disc' }],
  fr: [{ a: { text: 'Savon du Lavoir', en: 'Washhouse Soap' }, b: { text: 'lave tout, sauf les remords', en: 'washes everything but regrets' }, look: 'stripe' }, { a: { text: 'Quinquina Vaudrin', en: 'Vaudrin tonic wine' }, b: { text: 'ouvre l’appétit', en: 'gives you an appetite' }, look: 'rays' }, { a: { text: 'Chocolat Pruvot', en: 'Pruvot Chocolate' }, b: { text: 'le goût de quatre heures', en: 'the taste of teatime' }, look: 'disc' }, { a: { text: 'Biscuits Lantier', en: 'Lantier Biscuits' }, b: { text: 'croquent sous la pluie', en: 'crisp in the rain' }, look: 'stripe' }, { a: { text: 'Cirage du Passeur', en: 'Ferryman Shoe Polish' }, b: { text: 'brille et protège', en: 'shines and protects' }, look: 'disc' }, { a: { text: 'Eau de Mélisse Aubrac', en: 'Aubrac Balm Water' }, b: { text: 'pour les nerfs', en: 'for the nerves' }, look: 'rays' }],
};
