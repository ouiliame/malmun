import type { CityBrief, LandmarkBrief, PlaceKind, QuarterBrief, StreetBrief, StreetKind } from '../../core';
const st = (id: string, text: string, en: string, kind: StreetKind, width: number, ...p: [number, number][]): StreetBrief => ({ id, name: { text, en }, kind, width, points: p.map(([x, z]) => ({ x, z })) });
const lm = (id: string, kind: PlaceKind, text: string, en: string, x: number, z: number, yaw: number, w: number, d: number, floors: number, style: string): LandmarkBrief => ({ id, kind, name: { text, en }, x, z, yaw, w, d, floors, style });
const q = (id: string, text: string, en: string, x: number, z: number, pull: number, character: string, build: QuarterBrief['build']): QuarterBrief => ({ id, name: { text, en }, at: { x, z }, pull, character, build });
const { PI } = Math;

/** Names were searched in OpenStreetMap and on the web on December 23, 2026. No town, commune or village is called 윤포, Clervanne or Port-Salvane. */
export const yunpo: CityBrief = {
  id: 'yunpo', lang: 'ko', name: { text: '윤포', en: 'Yunpo', say: 'yun-po' },
  bounds: { x0: -430, z0: -400, x1: 430, z1: 400 },
  hills: [{ x: -270, z: -230, r: 230, h: 56 }, { x: -385, z: 215, r: 90, h: 16 }, { x: 400, z: -390, r: 170, h: 18 }],
  waters: [{ kind: 'sea', name: { text: '윤포 앞바다', en: 'the sea off Yunpo' }, southOf: 292, level: 0 },
    { kind: 'river', name: { text: '윤천', en: 'Yuncheon stream' }, width: 15, level: 0.4, points: [[70, -420], [52, -220], [40, -60], [20, 80], [10, 200], [14, 330]].map(([x, z]) => ({ x, z })) }],
  quarters: [
    q('yeokjeon', '역전동', 'Station front', 190, 20, 1, 'Neon, motels, boarding rooms and noodle counters for people between trains.', { floors: [3, 6], width: [9, 15], depth: [10, 14], gap: 0.4, style: 'ko.concrete', shops: 0.85, lanes: 0.8 }),
    q('seongan', '성안동', 'Inside the Wall', -90, -50, 1.1, 'Tiled houses with courtyards, a broken fortress wall, tea rooms, a slow well.', { floors: [1, 2], width: [9, 14], depth: [8, 11], gap: 1.2, style: 'ko.hanok', shops: 0.35, lanes: 1 }),
    q('naru', '나루동', 'Ferry Market', -30, 160, 1, 'The covered market that starts at four in the morning and argues until dusk.', { floors: [2, 4], width: [7, 11], depth: [9, 12], gap: 0.2, style: 'ko.market', shops: 0.95, lanes: 1 }),
    q('baetmeori', '뱃머리', 'Bow Quay', 240, 230, 1, 'Net lofts, ice houses, boat repair, raw fish by the plate, gulls.', { floors: [1, 3], width: [10, 18], depth: [10, 14], gap: 1, style: 'ko.port', shops: 0.5, lanes: 0.5 }),
    q('saeteo', '새터동', 'New Ground', 260, -250, 1.3, 'Apartment slabs with numbers on their sides, academies, a school, the hospital.', { floors: [8, 14], width: [20, 34], depth: [12, 13], gap: 9, style: 'ko.apartment', shops: 0.25, lanes: 0.25 }),
    q('solgogae', '솔고개', 'Pine Pass', -240, -150, 1.2, 'Painted houses stacked up the hill, stairs for streets, the best view and the cheapest rent.', { floors: [1, 2], width: [7, 10], depth: [7, 9], gap: 0.8, style: 'ko.hillside', shops: 0.15, lanes: 1 }),
    q('gaetbeol', '끝섬 갯벌', 'Land’s End flats', -340, 220, 0.9, 'Reeds, mud flats, a lighthouse, herons. Nobody asks where you have been.', { floors: [1, 1], width: [7, 9], depth: [7, 8], gap: 14, style: 'ko.port', shops: 0.1, lanes: 0 }),
  ],
  streets: [
    st('yeokjeonro', '역전로', 'Station Road', 'avenue', 13, [204, -20], [112, -20], [40, -16], [-120, -10], [-250, 20]),
    st('jungangro', '중앙로', 'Central Road', 'avenue', 13, [110, -385], [112, -200], [112, -20], [116, 62], [120, 166], [122, 268]),
    st('hanguro', '항구로', 'Harbour Road', 'quay', 10, [-330, 258], [-150, 268], [14, 270], [122, 268], [300, 270], [405, 264]),
    st('seongangil', '성안길', 'Fortress Street', 'street', 7, [-120, -160], [-118, -60], [-120, -10], [-116, 62], [-118, 176], [-150, 268]),
    st('sijanggil', '시장길', 'Market Street', 'street', 8, [-118, 176], [-30, 172], [14, 168], [120, 166], [240, 170], [300, 270]),
    st('solgogaegil', '솔고개길', 'Pine Pass Street', 'street', 6, [-120, -10], [-185, -66], [-250, -106], [-312, -165], [-280, -235]),
    st('cheonbyeongil', '천변길', 'Streamside Path', 'street', 6, [46, -385], [28, -220], [14, -60], [-6, 80], [-14, 170], [-10, 270]),
    st('saeteoro', '새터로', 'New Ground Road', 'avenue', 11, [112, -200], [250, -205], [395, -190]),
    st('hakgyogil', '학교길', 'School Street', 'street', 8, [250, -205], [255, -335], [110, -330]),
    st('yeogapgil', '역앞길', 'Before-the-Station Street', 'street', 8, [250, -205], [206, -115], [198, -20], [204, 80], [240, 170]),
    st('seongbukgil', '성북길', 'North Wall Street', 'street', 6, [-250, -106], [-190, -140], [-120, -160], [-30, -172], [31, -184], [112, -200]),
    st('doldamgil', '돌담길', 'Stone Wall Lane', 'lane', 4.5, [-118, -60], [-50, -66], [14, -60]),
    st('umulgil', '우물길', 'Well Street', 'street', 6, [-235, 105], [-116, 62], [-4, 68], [116, 62], [204, 80]),
    st('seomungil', '서문길', 'West Gate Street', 'street', 6, [-250, 20], [-235, 105], [-250, 262]),
    st('deungdaegil', '등대길', 'Lighthouse Path', 'path', 3, [-330, 258], [-368, 240], [-392, 214]),
  ],
  landmarks: [
    lm('station', 'station', '윤포역', 'Yunpo Station', 238, -20, -PI / 2, 58, 20, 2, 'ko.station'),
    lm('school', 'school', '새터초등학교', 'New Ground Primary School', 180, -290, PI, 52, 14, 4, 'ko.school'),
    lm('hospital', 'hospital', '윤포의료원', 'Yunpo Medical Centre', 325, -168, PI, 44, 20, 6, 'ko.hospital'),
    lm('cityhall', 'cityhall', '윤포시청', 'Yunpo City Hall', 78, 6, PI, 32, 18, 4, 'ko.civic'),
    lm('fishhall', 'market', '윤포어시장', 'Yunpo Fish Hall', 66, 246, 0, 56, 20, 1, 'ko.markethall'),
    lm('temple', 'worship', '솔마루절', 'Pine Ridge Temple', -262, -262, 0, 18, 11, 1, 'ko.temple'),
    lm('lighthouse', 'wild', '끝섬등대', 'Land’s End Lighthouse', -404, 200, PI / 2, 7, 7, 1, 'ko.lighthouse'),
  ],
  transit: { line: { text: '윤포 도시철도', en: 'Yunpo Metro' }, color: '#1f7a6d', stations: [
    { id: 'm1', name: { text: '새터', en: 'New Ground' }, at: { x: 236, z: -218 } }, { id: 'm2', name: { text: '윤포역', en: 'Yunpo Station' }, at: { x: 184, z: -34 } },
    { id: 'm3', name: { text: '성안', en: 'Inside the Wall' }, at: { x: -106, z: 6 } }, { id: 'm4', name: { text: '나루시장', en: 'Ferry Market' }, at: { x: -34, z: 188 } }] },
  arrival: { x: 214, z: -20, yaw: -PI / 2 },
};

export const clervanne: CityBrief = {
  id: 'clervanne', lang: 'fr', name: { text: 'Clervanne', en: 'Clervanne', say: 'klair-VAN' },
  bounds: { x0: -430, z0: -400, x1: 430, z1: 400 },
  hills: [{ x: -250, z: -235, r: 230, h: 50 }, { x: 390, z: 60, r: 170, h: 14 }],
  waters: [{ kind: 'river', name: { text: 'la Mervaine', en: 'the Mervaine' }, width: 36, level: 0.2, points: [[450, -262], [250, -130], [120, -20], [20, 90], [-110, 190], [-260, 250], [-450, 300]].map(([x, z]) => ({ x, z })) }],
  quarters: [
    q('gare', 'La Gare', 'Station quarter', 210, 170, 1, 'Hotels with one star, a brasserie that never quite closes, bicycles chained to everything.', { floors: [3, 5], width: [11, 16], depth: [11, 13], gap: 0, style: 'fr.haussmann', shops: 0.6, lanes: 0.6 }),
    q('vieilleville', 'La Vieille Ville', 'Old Town', -70, -20, 1.2, 'Timber fronts leaning over the paving, a church that tells everyone the time.', { floors: [2, 4], width: [6, 10], depth: [9, 12], gap: 0, style: 'fr.timber', shops: 0.65, lanes: 1 }),
    q('halles', 'Les Halles', 'Market quarter', 90, -160, 1, 'The iron market hall, cheese, flowers, Saturday, and everyone’s opinions.', { floors: [3, 4], width: [8, 13], depth: [10, 12], gap: 0, style: 'fr.stone', shops: 0.8, lanes: 0.9 }),
    q('tanneurs', 'Les Tanneurs', 'Tanners’ bank', -260, 130, 1, 'Drying lofts turned into workshops and studios, washing over the water.', { floors: [2, 3], width: [8, 12], depth: [9, 11], gap: 0.3, style: 'fr.brick', shops: 0.35, lanes: 0.8 }),
    q('bellevue', 'Bellevue', 'Bellevue', 330, 60, 1.2, 'Long white blocks from 1968 among pines, the hospital, football until dark.', { floors: [5, 9], width: [22, 36], depth: [11, 12], gap: 10, style: 'fr.modern', shops: 0.2, lanes: 0.2 }),
    q('saintloup', 'Faubourg Saint-Loup', 'Saint-Loup', 10, 300, 1.1, 'Low houses with gardens behind, a garage, a couscous on Fridays, a school.', { floors: [1, 3], width: [7, 11], depth: [9, 11], gap: 0.5, style: 'fr.faubourg', shops: 0.3, lanes: 0.8 }),
    q('cote', 'La Côte', 'The Slope', -270, -190, 1.1, 'Vines, dry walls and the ruined castle. Lovers and dog walkers.', { floors: [1, 2], width: [9, 13], depth: [8, 10], gap: 9, style: 'fr.vigneron', shops: 0.08, lanes: 0.3 }),
  ],
  streets: [
    st('avgare', 'avenue de la Gare', 'Station Avenue', 'avenue', 13, [228, 212], [150, 120], [90, 57], [51, 15], [0, -40]),
    st('halles', 'rue des Halles', 'Market Street', 'street', 9, [0, -40], [40, -130], [60, -235], [40, -385]),
    st('grandrue', 'Grand-Rue', 'High Street', 'street', 7, [0, -40], [-80, -20], [-160, 40], [-235, 104], [-330, 160], [-415, 180]),
    st('quaitanneurs', 'quai des Tanneurs', 'Tanners’ Quay', 'quay', 9, [405, -272], [232, -157], [102, -45], [51, 15], [-2, 68], [-128, 160], [-268, 216], [-415, 250]),
    st('quaimoulin', 'quai du Moulin', 'Mill Quay', 'quay', 8, [262, -96], [140, 6], [90, 57], [42, 114], [-90, 220], [-250, 282]),
    st('republique', 'boulevard de la République', 'Republic Boulevard', 'avenue', 13, [150, 120], [250, 40], [336, -60], [398, -170]),
    st('faubourg', 'rue du Faubourg', 'Faubourg Street', 'street', 9, [150, 120], [92, 200], [60, 290], [50, 385]),
    st('saintloup', 'rue Saint-Loup', 'Saint-Loup Street', 'street', 8, [228, 212], [150, 250], [60, 290], [-80, 300], [-250, 282]),
    st('chateau', 'rue du Château', 'Castle Street', 'street', 6, [-80, -20], [-118, -96], [-178, -156], [-222, -192]),
    st('vignes', 'chemin des Vignes', 'Vineyard Way', 'lane', 5, [-178, -156], [-262, -120], [-330, -50], [-330, 160]),
    st('haute', 'rue Haute', 'Upper Street', 'street', 7, [-118, -96], [-30, -126], [40, -130], [140, -146], [232, -157]),
    st('lavoir', 'rue du Lavoir', 'Washhouse Street', 'lane', 5, [60, -235], [-60, -240], [-118, -96]),
    st('stade', 'rue du Stade', 'Stadium Street', 'street', 8, [60, -235], [180, -258], [300, -300], [405, -272]),
    st('pontvieux', 'rue du Pont-Vieux', 'Old Bridge Street', 'street', 7, [-160, 40], [-128, 160], [-90, 220], [-80, 300], [-90, 385]),
    st('moulin', 'rue du Moulin', 'Mill Street', 'street', 7, [250, 40], [262, -96]),
    st('bellevue', 'avenue de Bellevue', 'Bellevue Avenue', 'avenue', 11, [336, -60], [392, 40], [362, 150], [228, 212]),
    st('iles', 'chemin des Îles', 'Islands Path', 'path', 3, [-250, 282], [-330, 340], [-405, 360]),
  ],
  landmarks: [
    lm('station', 'station', 'Gare de Clervanne', 'Clervanne Station', 262, 256, Math.atan2(-0.62, -0.78), 56, 18, 2, 'fr.station'),
    lm('church', 'worship', 'église Saint-Clervan', 'Church of Saint Clervan', -58, -72, 0, 18, 36, 1, 'fr.church'),
    lm('market', 'market', 'les Halles', 'the Market Hall', 92, -108, PI, 38, 24, 1, 'fr.markethall'),
    lm('mairie', 'cityhall', 'hôtel de ville', 'Town Hall', -36, 2, PI, 26, 15, 3, 'fr.civic'),
    lm('hospital', 'hospital', 'centre hospitalier de Clervanne', 'Clervanne Hospital', 318, 96, 0, 48, 20, 5, 'fr.hospital'),
    lm('school', 'school', 'école des Peupliers', 'Poplars Primary School', -10, 330, PI, 40, 13, 2, 'fr.school'),
    lm('castle', 'wild', 'château de Clervanne', 'Clervanne Castle', -252, -222, PI / 4, 30, 26, 1, 'fr.ruin'),
  ],
  transit: { line: { text: 'métro de Clervanne', en: 'Clervanne Metro' }, color: '#c8502d', stations: [
    { id: 'm1', name: { text: 'Bellevue – Hôpital', en: 'Bellevue Hospital' }, at: { x: 348, z: 138 } }, { id: 'm2', name: { text: 'Gare', en: 'Station' }, at: { x: 206, z: 206 } },
    { id: 'm3', name: { text: 'Hôtel de Ville', en: 'Town Hall' }, at: { x: 12, z: -46 } }, { id: 'm4', name: { text: 'Tanneurs', en: 'Tanners' }, at: { x: -226, z: 116 } }] },
  arrival: { x: 238, z: 226, yaw: Math.atan2(-0.62, -0.78) },
};

/** The second French city, on the Mediterranean. The core knows two city ids, so this one runs under Clervanne's:
 *  `new Sim('clervanne', 'salvane~one', modules)` or `?city=clervanne&seed=salvane~one`. */
export const salvane: CityBrief = {
  id: 'clervanne', lang: 'fr', name: { text: 'Port-Salvane', en: 'Port-Salvane', say: 'por sal-VAN' },
  bounds: { x0: -430, z0: -400, x1: 430, z1: 400 },
  hills: [{ x: -255, z: -90, r: 215, h: 46 }, { x: -385, z: 190, r: 90, h: 15 }, { x: 410, z: -380, r: 170, h: 12 }],
  waters: [{ kind: 'sea', name: { text: 'la Méditerranée', en: 'the Mediterranean' }, southOf: 288, level: 0 },
    { kind: 'river', name: { text: 'le Grand Canal', en: 'the Grand Canal' }, width: 24, level: 0.3, points: [[120, -420], [110, -200], [70, -40], [60, 100], [64, 330]].map(([x, z]) => ({ x, z })) }],
  quarters: [
    q('gare', 'La Gare', 'Station quarter', 250, -90, 1, 'Wine warehouses turned into workshops, two hotels, plane trees, the smell of hot rails.', { floors: [3, 5], width: [10, 15], depth: [11, 13], gap: 0, style: 'fr.haussmann', shops: 0.6, lanes: 0.7 }),
    q('hautport', 'Le Haut-Port', 'Upper Harbour', -80, 0, 1.2, 'Tall salmon and ochre houses, washing from window to window, everybody’s radio.', { floors: [2, 4], width: [6, 9], depth: [9, 11], gap: 0, style: 'fr.timber', shops: 0.6, lanes: 1 }),
    q('vieuxport', 'Le Vieux-Port', 'Old Harbour', 50, 190, 1.1, 'Two canal quays, the fish auction, small boats, men mending nets and disagreeing.', { floors: [3, 4], width: [8, 12], depth: [10, 12], gap: 0, style: 'fr.stone', shops: 0.85, lanes: 0.8 }),
    q('bains', 'Les Bains', 'The Baths', 300, 190, 1.1, 'Bathing cabins, faded villas, an ice-cream counter that outlives every winter.', { floors: [2, 3], width: [10, 15], depth: [9, 12], gap: 2.5, style: 'fr.faubourg', shops: 0.35, lanes: 0.6 }),
    q('pins', 'Les Pins', 'The Pines', 250, -290, 1.2, 'White blocks from 1964, the hospital, a school, the best couscous in town, according to four families.', { floors: [5, 9], width: [22, 34], depth: [11, 12], gap: 10, style: 'fr.modern', shops: 0.25, lanes: 0.2 }),
    q('mont', 'Le Mont', 'The Hill', -260, -110, 1.1, 'Dry-stone terraces, cabins, a sailors’ cemetery with the finest view, and wind.', { floors: [1, 2], width: [8, 12], depth: [8, 10], gap: 7, style: 'fr.vigneron', shops: 0.08, lanes: 0.4 }),
    q('pointe', 'La Pointe', 'The Point', -330, 230, 0.9, 'Tar-black huts, oyster ropes, a lighthouse. People here say they are going “to town”.', { floors: [1, 1], width: [7, 10], depth: [7, 9], gap: 9, style: 'fr.vigneron', shops: 0.12, lanes: 0.2 }),
  ],
  streets: [
    st('avgare', 'avenue de la Gare', 'Station Avenue', 'avenue', 13, [262, -60], [160, -50], [94, -40], [46, -40], [-20, -30], [-90, 0]),
    st('corniche', 'corniche des Sardiniers', 'Sardine-Fishers’ Corniche', 'quay', 10, [-330, 248], [-130, 260], [40, 262], [88, 262], [200, 260], [405, 256]),
    st('daurade', 'quai de la Daurade', 'Sea-Bream Quay', 'quay', 8, [94, -385], [86, -200], [46, -40], [34, 100], [40, 262]),
    st('levant', 'quai du Levant', 'East Quay', 'quay', 8, [144, -385], [134, -200], [94, -40], [84, 100], [88, 262]),
    st('droite', 'rue Droite', 'Straight Street', 'street', 7, [-90, 0], [-70, 90], [-60, 180], [-130, 260]),
    st('four', 'rue du Four', 'Oven Street', 'street', 7, [34, 100], [-70, 90], [-180, 110], [-250, 170], [-330, 248]),
    st('haute', 'rue Haute', 'Upper Street', 'street', 6, [-20, -30], [-30, -120], [-40, -210]),
    st('salins', 'route des Salins', 'Salt Road', 'street', 7, [86, -200], [-40, -210], [-180, -250], [-300, -300]),
    st('capucins', 'montée des Capucins', 'Capuchins’ Climb', 'street', 6, [-90, 0], [-160, -40], [-225, -80], [-270, -150], [-180, -250]),
    st('citerne', 'chemin de la Citerne', 'Cistern Way', 'lane', 5, [-160, -40], [-180, 110]),
    st('pins', 'boulevard des Pins', 'Pines Boulevard', 'avenue', 12, [134, -200], [250, -210], [395, -196]),
    st('ecole', 'rue de l’École', 'School Street', 'street', 8, [250, -210], [255, -335], [142, -330]),
    st('platanes', 'cours des Platanes', 'Plane-Tree Walk', 'avenue', 12, [250, -210], [274, -130], [262, -60], [250, 60], [240, 160], [200, 260]),
    st('bains', 'rue des Bains', 'Baths Street', 'street', 8, [240, 160], [330, 150], [405, 256]),
    st('poste', 'rue de la Poste', 'Post Street', 'street', 8, [84, 100], [240, 160]),
    st('pointe', 'sentier de la Pointe', 'Point Path', 'path', 3, [-330, 248], [-370, 232], [-396, 206]),
  ],
  landmarks: [
    lm('station', 'station', 'Gare de Port-Salvane', 'Port-Salvane Station', 296, -60, -PI / 2, 54, 18, 2, 'fr.station'),
    lm('school', 'school', 'école du Grand-Pin', 'Tall Pine Primary School', 200, -296, PI, 44, 13, 2, 'fr.school'),
    lm('hospital', 'hospital', 'hôpital des Pins', 'The Pines Hospital', 330, -172, PI, 46, 20, 5, 'fr.hospital'),
    lm('mairie', 'cityhall', 'hôtel de ville', 'Town Hall', 6, -8, PI, 26, 15, 3, 'fr.civic'),
    lm('church', 'worship', 'église Notre-Dame-des-Filets', 'Our Lady of the Nets', -62, -64, 0, 16, 32, 1, 'fr.church'),
    lm('market', 'market', 'les Halles', 'the Market Hall', -14, 122, PI, 36, 20, 1, 'fr.markethall'),
    lm('criee', 'market', 'la criée', 'the Fish Auction', 146, 236, 0, 46, 18, 1, 'fr.markethall'),
    lm('lighthouse', 'wild', 'phare de la Pointe', 'Point Lighthouse', -408, 192, PI / 2, 7, 7, 1, 'fr.lighthouse'),
  ],
  transit: { line: { text: 'métro de Port-Salvane', en: 'Port-Salvane Metro' }, color: '#1d6fa3', stations: [
    { id: 'm1', name: { text: 'Les Pins – Hôpital', en: 'The Pines Hospital' }, at: { x: 268, z: -224 } }, { id: 'm2', name: { text: 'Gare', en: 'Station' }, at: { x: 246, z: -44 } },
    { id: 'm3', name: { text: 'Hôtel de Ville', en: 'Town Hall' }, at: { x: 24, z: -52 } }, { id: 'm4', name: { text: 'Les Bains', en: 'The Baths' }, at: { x: 226, z: 176 } }] },
  arrival: { x: 270, z: -60, yaw: -PI / 2 },
};
/** The three towns a player can choose. `seed` turns a plain seed into the one that builds this town. */
export type Town = 'yunpo' | 'clervanne' | 'salvane';
export const TOWNS: Record<Town, { brief: CityBrief; city: CityBrief['id']; seed(s: string): string }> = {
  yunpo: { brief: yunpo, city: 'yunpo', seed: s => s }, clervanne: { brief: clervanne, city: 'clervanne', seed: s => s }, salvane: { brief: salvane, city: 'clervanne', seed: s => (s.startsWith('salvane~') ? s : `salvane~${s}`) },
};
export const townOf = (city: CityBrief['id'], seed: string): Town => (city === 'yunpo' ? 'yunpo' : seed.startsWith('salvane~') ? 'salvane' : 'clervanne');
