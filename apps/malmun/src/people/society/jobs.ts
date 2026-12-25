import type { Concept, ConceptId, LocalText, Money, Place, PlaceKind } from '../../core';

/** What a trade asks for and pays. Wages are per hour: Yunpo in won, Clervanne in cents, near the legal minimum of 2026 and up. */
export interface Role { ko: string; frM: string; frF: string; en: string; /** Years. */ from: number; to: number; /** 0 none, 1 secondary, 2 trained, 3 degree. */ school: number; won: Money; cents: Money; /** Runs the place. */ head?: boolean; /** What they are called to their face. */ call?: string; next?: ConceptId }
const r = (ko: string, frM: string, frF: string, en: string, from: number, to: number, school: number, won: number, cents: number, more: Partial<Role> = {}): Role => ({ ko, frM, frF, en, from, to, school, won, cents, ...more });
export const ROLES: Record<string, Role> = {
  'job.waiter': r('종업원', 'serveur', 'serveuse', 'server', 18, 62, 0, 10600, 1220, { next: 'job.cook' }),
  'job.butcher': r('정육점 주인', 'boucher', 'bouchère', 'butcher', 24, 70, 1, 13500, 1550, { call: '사장님' }),
  'job.greengrocer': r('채소 장수', 'primeur', 'primeur', 'greengrocer', 25, 78, 0, 12500, 1450, { call: '사장님' }),
  'job.agent': r('공인중개사', 'agent immobilier', 'agente immobilière', 'housing agent', 27, 72, 2, 15500, 1750, { head: true, call: '사장님' }),
  'job.attendant': r('목욕탕 직원', 'employé des bains', 'employée des bains', 'bathhouse attendant', 24, 74, 0, 11500, 1250),
  'job.ticket_clerk': r('매표소 직원', 'guichetier', 'guichetière', 'ticket clerk', 22, 62, 1, 15000, 1500, { next: 'job.station_master' }),
  'job.station_staff': r('역무원', 'agent de gare', 'agente de gare', 'station attendant', 22, 60, 1, 17000, 1600, { next: 'job.station_master' }),
  'job.school_cook': r('급식 조리사', 'cantinier', 'cantinière', 'school cook', 25, 65, 0, 12500, 1350, { call: '여사님' }),
  'job.headteacher': r('교장', 'directeur d’école', 'directrice d’école', 'head teacher', 44, 64, 3, 34000, 2900, { head: true, call: '교장 선생님' }),
  'job.office_clerk': r('사무원', 'employé de bureau', 'employée de bureau', 'office clerk', 22, 62, 1, 14500, 1500, { next: 'job.section_head' }),
  'job.trader': r('시장 상인', 'marchand', 'marchande', 'market trader', 25, 78, 0, 12500, 1450, { call: '사장님' }),
  'job.docker': r('부두 노동자', 'docker', 'dockeuse', 'docker', 21, 63, 0, 16000, 1600, { next: 'job.foreman' }),
  'job.shop_clerk': r('점원', 'vendeur', 'vendeuse', 'shop assistant', 18, 66, 0, 10400, 1210, { next: 'job.shopkeeper' }),
  'job.kitchen_hand': r('주방 보조', 'aide de cuisine', 'aide de cuisine', 'kitchen hand', 18, 66, 0, 10600, 1220, { next: 'job.cook' }),
  'job.courier': r('배달원', 'livreur', 'livreuse', 'courier', 18, 60, 0, 12000, 1280, { call: '기사님' }),
  'job.manager': r('매니저', 'responsable', 'responsable', 'manager', 26, 66, 1, 15500, 1650, { call: '매니저님' }),
  'job.shopkeeper': r('가게 주인', 'commerçant', 'commerçante', 'shopkeeper', 28, 74, 0, 13500, 1550, { head: true, call: '사장님' }),
  'job.clerk': r('점원', 'vendeur', 'vendeuse', 'shop assistant', 18, 66, 0, 10400, 1210, { next: 'job.shopkeeper' }),
  'job.cashier': r('계산원', 'caissier', 'caissière', 'cashier', 18, 66, 0, 10400, 1210, { next: 'job.clerk' }),
  'job.baker': r('제빵사', 'boulanger', 'boulangère', 'baker', 22, 70, 2, 13500, 1560, { head: true, call: '사장님' }),
  'job.cook': r('요리사', 'cuisinier', 'cuisinière', 'cook', 22, 72, 1, 13000, 1490),
  'job.server': r('종업원', 'serveur', 'serveuse', 'server', 18, 60, 0, 10600, 1220, { next: 'job.cook' }),
  'job.barista': r('바리스타', 'barista', 'barista', 'barista', 18, 50, 0, 10600, 1220),
  'job.bartender': r('호프집 주인', 'barman', 'barmaid', 'bar keeper', 23, 68, 0, 12500, 1400, { head: true, call: '사장님' }),
  'job.restaurateur': r('식당 주인', 'restaurateur', 'restauratrice', 'restaurant owner', 30, 74, 0, 14500, 1700, { head: true, call: '사장님' }),
  'job.grocer': r('슈퍼 주인', 'épicier', 'épicière', 'grocer', 28, 74, 0, 12800, 1480, { head: true, call: '사장님' }),
  'job.fishmonger': r('생선 장수', 'poissonnier', 'poissonnière', 'fishmonger', 25, 76, 0, 13000, 1500, { call: '사장님' }),
  'job.market_trader': r('시장 상인', 'marchand', 'marchande', 'market trader', 25, 78, 0, 12500, 1450, { call: '사장님' }),
  'job.porter': r('하역 인부', 'manutentionnaire', 'manutentionnaire', 'porter', 19, 62, 0, 13000, 1290, { next: 'job.foreman' }),
  'job.foreman': r('작업반장', 'chef d’équipe', 'cheffe d’équipe', 'foreman', 35, 66, 1, 18000, 1850, { call: '반장님' }),
  'job.pharmacist': r('약사', 'pharmacien', 'pharmacienne', 'pharmacist', 26, 70, 3, 27000, 2900, { head: true, call: '약사님' }),
  'job.hairdresser': r('미용사', 'coiffeur', 'coiffeuse', 'hairdresser', 21, 68, 2, 12500, 1330, { head: true, call: '원장님' }),
  'job.launderer': r('세탁소 주인', 'blanchisseur', 'blanchisseuse', 'launderer', 30, 74, 0, 12500, 1350, { head: true, call: '사장님' }),
  'job.mechanic': r('정비사', 'mécanicien', 'mécanicienne', 'mechanic', 21, 66, 2, 15000, 1580, { head: true, call: '사장님' }),
  'job.florist': r('플로리스트', 'fleuriste', 'fleuriste', 'florist', 22, 70, 1, 12500, 1380, { head: true, call: '사장님' }),
  'job.bookseller': r('서점 주인', 'libraire', 'libraire', 'bookseller', 25, 72, 2, 12500, 1450, { head: true, call: '사장님' }),
  'job.estate_agent': r('공인중개사', 'agent immobilier', 'agente immobilière', 'housing agent', 27, 72, 2, 15500, 1750, { head: true, call: '사장님' }),
  'job.bath_keeper': r('목욕탕 주인', 'gérant des bains', 'gérante des bains', 'bathhouse keeper', 35, 74, 0, 12500, 1400, { head: true, call: '사장님' }),
  'job.teacher': r('교사', 'enseignant', 'enseignante', 'teacher', 24, 62, 3, 24000, 2250, { call: '선생님', next: 'job.headteacher' }),
  'job.principal': r('교장', 'directeur d’école', 'directrice d’école', 'head teacher', 44, 64, 3, 34000, 2900, { head: true, call: '교장 선생님' }),
  'job.childminder': r('보육교사', 'auxiliaire de puériculture', 'auxiliaire de puériculture', 'nursery nurse', 22, 60, 2, 12500, 1420, { call: '선생님' }),
  'job.doctor': r('의사', 'médecin', 'médecin', 'doctor', 30, 70, 3, 52000, 5200, { head: true, call: '선생님' }),
  'job.nurse': r('간호사', 'infirmier', 'infirmière', 'nurse', 23, 62, 3, 21000, 2050, { call: '선생님' }),
  'job.receptionist': r('안내 직원', 'agent d’accueil', 'agente d’accueil', 'receptionist', 20, 64, 1, 12000, 1290),
  'job.cleaner': r('환경미화원', 'agent d’entretien', 'agente d’entretien', 'cleaner', 22, 70, 0, 11500, 1250, { call: '여사님' }),
  'job.civil_servant': r('공무원', 'agent municipal', 'agente municipale', 'council worker', 24, 62, 2, 19000, 1750, { next: 'job.section_head' }),
  'job.section_head': r('과장', 'chef de service', 'cheffe de service', 'section head', 40, 62, 3, 27000, 2500, { call: '과장님' }),
  'job.mayor': r('시장', 'maire', 'maire', 'mayor', 46, 72, 2, 42000, 3600, { head: true, call: '시장님' }),
  'job.police_officer': r('경찰관', 'policier', 'policière', 'police officer', 23, 59, 2, 21000, 2000, { call: '경찰관님' }),
  'job.postal_worker': r('집배원', 'facteur', 'factrice', 'postal worker', 21, 61, 1, 16500, 1500),
  'job.bank_clerk': r('은행원', 'employé de banque', 'employée de banque', 'bank clerk', 24, 60, 2, 21000, 1800),
  'job.station_master': r('역장', 'chef de gare', 'cheffe de gare', 'station master', 40, 62, 2, 26000, 2500, { head: true, call: '역장님' }),
  'job.station_attendant': r('역무원', 'agent de gare', 'agente de gare', 'station attendant', 22, 60, 1, 17000, 1600, { next: 'job.station_master' }),
  'job.driver': r('기사', 'chauffeur', 'chauffeuse', 'driver', 25, 68, 1, 14000, 1500, { call: '기사님' }),
  'job.office_worker': r('회사원', 'employé de bureau', 'employée de bureau', 'office worker', 23, 62, 2, 19000, 1800, { next: 'job.section_head' }),
  'job.librarian': r('사서', 'bibliothécaire', 'bibliothécaire', 'librarian', 25, 62, 3, 17500, 1750, { call: '선생님' }),
  'job.curator': r('학예사', 'conservateur', 'conservatrice', 'curator', 30, 64, 3, 20000, 2200, { call: '선생님' }),
  'job.trainer': r('트레이너', 'coach sportif', 'coach sportive', 'trainer', 22, 50, 1, 13500, 1450, { call: '관장님' }),
  'job.projectionist': r('영화관 직원', 'projectionniste', 'projectionniste', 'cinema worker', 19, 64, 1, 11000, 1350),
  'job.monk': r('스님', 'moine', 'moniale', 'monk', 30, 82, 1, 0, 0, { head: true, call: '스님' }),
  'job.priest': r('신부', 'prêtre', 'prêtre', 'priest', 32, 78, 3, 11000, 1250, { head: true, call: '신부님' }),
  'job.lighthouse_keeper': r('등대지기', 'gardien de phare', 'gardienne de phare', 'lighthouse keeper', 40, 66, 1, 17000, 1600, { head: true }),
  'job.caretaker': r('경비원', 'gardien', 'gardienne', 'caretaker', 40, 72, 0, 11500, 1300, { call: '선생님' }),
  'job.fisher': r('어부', 'pêcheur', 'pêcheuse', 'fisher', 22, 74, 0, 15500, 1500, { call: '선장님' }),
  'job.dock_worker': r('조선소 직원', 'ouvrier du port', 'ouvrière du port', 'dock worker', 21, 63, 1, 17000, 1600, { next: 'job.foreman' }),
  'job.factory_worker': r('공장 직원', 'ouvrier', 'ouvrière', 'factory worker', 20, 63, 0, 13500, 1420, { next: 'job.foreman' }),
  'job.gardener': r('정원사', 'jardinier', 'jardinière', 'gardener', 22, 68, 0, 13000, 1380),
  'job.winegrower': r('포도 재배 농민', 'vigneron', 'vigneronne', 'winegrower', 28, 76, 1, 14000, 1600, { head: true }),
  'job.hotelier': r('숙박업소 주인', 'hôtelier', 'hôtelière', 'hotel keeper', 30, 74, 1, 14500, 1650, { head: true, call: '사장님' }),
};
/** Used where the gazetteer has not listed staff. */
export const STAFF: Partial<Record<PlaceKind, [string, number][]>> = {
  station: [['station_master', 1], ['station_attendant', 4], ['cleaner', 1]], metro: [['station_attendant', 2]], market: [['foreman', 1], ['fishmonger', 6], ['market_trader', 6], ['porter', 5]],
  grocer: [['grocer', 1], ['clerk', 1]], convenience: [['shopkeeper', 1], ['clerk', 2]], bakery: [['baker', 1], ['clerk', 1]], cafe: [['shopkeeper', 1], ['barista', 1]], restaurant: [['restaurateur', 1], ['cook', 1], ['server', 1]], bar: [['bartender', 1], ['server', 1]],
  school: [['principal', 1], ['teacher', 10], ['cook', 2], ['caretaker', 1]], nursery: [['childminder', 4]], hospital: [['doctor', 6], ['nurse', 12], ['receptionist', 2], ['cleaner', 2], ['cook', 1]], clinic: [['doctor', 1], ['nurse', 1], ['receptionist', 1]], pharmacy: [['pharmacist', 1], ['clerk', 1]],
  cityhall: [['mayor', 1], ['section_head', 2], ['civil_servant', 7], ['receptionist', 1], ['police_officer', 4]], police: [['police_officer', 5]], post: [['postal_worker', 3], ['clerk', 1]], bank: [['bank_clerk', 3], ['section_head', 1]], agency: [['estate_agent', 1]], office: [['section_head', 1], ['office_worker', 4]], workshop: [['mechanic', 1], ['clerk', 1]],
  clothes: [['shopkeeper', 1]], hardware: [['shopkeeper', 1]], books: [['bookseller', 1]], florist: [['florist', 1]], hairdresser: [['hairdresser', 1], ['clerk', 1]], laundry: [['launderer', 1]], bath: [['bath_keeper', 1], ['cleaner', 1]], gym: [['trainer', 2]], library: [['librarian', 2]], museum: [['curator', 1], ['receptionist', 1]], cinema: [['projectionist', 2]],
  worship: [['priest', 1]], hotel: [['hotelier', 1], ['receptionist', 1], ['cleaner', 1]], factory: [['foreman', 1], ['factory_worker', 8]], port: [['foreman', 1], ['dock_worker', 6], ['fisher', 6]], garden: [['gardener', 1]],
};
/** Kinds of place that one person runs, whatever that person's trade. */
export const RUN: ReadonlySet<PlaceKind> = new Set<PlaceKind>(['restaurant', 'cafe', 'bakery', 'bar', 'grocer', 'convenience', 'pharmacy', 'hairdresser', 'laundry', 'hardware', 'agency', 'florist', 'clothes', 'books', 'bath', 'workshop', 'hotel', 'clinic', 'gym']);
export const roleOf = (id: ConceptId): Role => ROLES[id] ?? { ko: '직원', frM: 'employé', frF: 'employée', en: id.slice(4).replace(/_/g, ' '), from: 20, to: 65, school: 1, won: 12000, cents: 1350 };
export function staffOf(p: Place, lang: 'ko' | 'fr'): ConceptId[] {
  if (p.kind === 'home' || p.kind === 'stairwell' || !p.building) return p.staff.flatMap(s => Array<ConceptId>(s.count).fill(s.role));
  if (p.staff.length) return p.staff.flatMap(s => Array<ConceptId>(s.count).fill(s.role));
  if (p.kind === 'worship') return [lang === 'ko' ? 'job.monk' : 'job.priest']; if (p.kind === 'wild') return lang === 'ko' ? ['job.lighthouse_keeper'] : [];
  return (STAFF[p.kind] ?? []).flatMap(([k, n]) => Array<ConceptId>(n).fill(`job.${k}` as ConceptId));
}
export function titleOf(role: ConceptId, lang: 'ko' | 'fr', sex: 'f' | 'm'): LocalText { const o = roleOf(role); return { text: lang === 'ko' ? o.ko : sex === 'f' ? o.frF : o.frM, en: o.en }; }
export const jobConcepts: Concept[] = Object.entries(ROLES).map(([id, o]) => ({ id: id as ConceptId, en: o.en }));

const always: PlaceKind[] = ['hospital', 'police'], office: [number, number] = [9, 18];
/** Hours a place needs somebody, per weekday. */
export function staffedHours(p: Place): ([number, number] | null)[] {
  if (always.includes(p.kind)) return Array(7).fill([0, 24]);
  if (p.kind === 'station') return Array(7).fill([5.5, 24]);
  if (p.kind === 'school' || p.kind === 'nursery') return [[8, 17], [8, 17], [8, 17], [8, 17], [8, 17], null, null];
  if (p.hours) return p.hours;
  if (p.kind === 'worship' || p.kind === 'wild') return Array(7).fill([8, 18]);
  return [office, office, office, office, office, null, null];
}
/** Shifts for worker `i` of `n`, so that somebody is there whenever the place is open and everyone gets time off. */
export function shiftsFor(p: Place, i: number, n: number): ([number, number] | null)[] {
  const hours = staffedHours(p), openDays = hours.filter(Boolean).length;
  return hours.map((h, d) => {
    if (!h) return null; const [o, c] = h, len = c - o;
    if (len >= 20) { // Round the clock: a rota of three shifts, two days off in seven.
      if (n === 1) return d < 6 ? [8, 18] : null; if (n === 2) return (d + i) % 7 === 3 ? null : i % 2 ? [20, 32] : [8, 20];
      // Five share a late shop so that somebody stands there every night of the week; larger crews change over in groups of three.
      if (n === 5) { const slot = i === 0 ? (d < 5 ? 0 : null) : i === 1 ? (d > 1 ? 1 : null) : i === 2 ? (d < 4 ? 2 : null) : i === 3 ? (d < 2 ? 1 : d > 4 ? 0 : null) : d > 3 ? 2 : null; return slot === null ? null : ([[6, 14], [14, 22], [22, 30]] as const)[slot].slice() as [number, number]; }
      if (n > 5 && (d + Math.floor(i / 3) * 3) % 7 < 2) return null; if (n < 5 && i !== 2 && (d + i * 2) % 7 === 0) return null; return ([[6, 14], [14, 22], [22, 30]] as const)[i % 3].slice() as [number, number];
    }
    const free = openDays < 6 ? 0 : n >= 4 ? 2 : n >= 2 ? 1 : 0, off = (k: number) => free > 0 && (d - k * 2 + 14 * 7) % 7 < free;
    if (off(i)) return null; if (n === 1 || len <= 9) return [o, c];
    const here = Array.from({ length: n }, (_, k) => k).filter(k => !off(k)), at = here.indexOf(i); if (here.length === 1) return [o, c];
    const mid = o + len / 2; return at % 2 === 0 ? [o, Math.min(c, mid + 1)] : [Math.max(o, mid - 1), c];
  });
}
