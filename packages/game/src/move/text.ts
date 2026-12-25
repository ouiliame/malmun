import type { CityId, LocalText } from '../core';
/** Everything transport says or prints. ko and fr side by side, so neither is a translation of the other. */
const T = (ko: string, koEn: string, fr: string, frEn: string) => ({ yunpo: { text: ko, en: koEn } as LocalText, clervanne: { text: fr, en: frEn } as LocalText });
export const SAY = {
  drive: T('운전하기', 'Drive', 'Prendre le volant', 'Drive'), hireCar: T('차 빌리기', 'Hire this car', 'Louer la voiture', 'Hire this car'), hireScooter: T('스쿠터 빌리기', 'Hire this scooter', 'Louer le scooter', 'Hire this scooter'), hireBike: T('자전거 빌리기', 'Hire this bicycle', 'Louer le vélo', 'Hire this bicycle'),
  ride: T('타기', 'Get on', 'Monter', 'Get on'), out: T('내리기', 'Get out', 'Descendre', 'Get out'), take: T('몰래 타기', 'Take it without asking', 'L’emprunter sans demander', 'Take it without asking'), locked: T('잠겨 있어요', 'It’s locked', 'C’est fermé à clé', 'It’s locked'),
  taxi: T('택시 타기', 'Get in the taxi', 'Monter dans le taxi', 'Get in the taxi'), hail: T('택시 부르기', 'Wave down the taxi', 'Appeler le taxi', 'Wave down the taxi'), skip: T('창밖 보기', 'Look out of the window until you arrive', 'Regarder par la fenêtre', 'Look out of the window until you arrive'), talkDriver: T('기사님께 말하기', 'Speak to the driver', 'Parler au chauffeur', 'Speak to the driver'),
  bus: T('버스 타기', 'Get on the bus', 'Monter dans le bus', 'Get on the bus'), bell: T('하차벨 누르기', 'Press the bell to get off', 'Demander l’arrêt', 'Press the bell to get off'), belled: T('이번에 내립니다', 'Stopping at the next stop', 'Arrêt demandé', 'Stop requested'),
  down: T('지하철역으로 내려가기', 'Go down to the metro', 'Descendre dans le métro', 'Go down to the metro'), up: T('밖으로 나가기', 'Go up to the street', 'Remonter dans la rue', 'Go up to the street'), machine: T('승차권 사기', 'Buy a ticket', 'Acheter un ticket', 'Buy a ticket'), gateIn: T('개찰구 지나가기', 'Go through the gate', 'Passer le portillon', 'Go through the gate'), refund: T('보증금 돌려받기', 'Get your deposit back', 'Consigne', 'Deposit'),
  jump: T('개찰구 뛰어넘기', 'Jump the gate', 'Sauter le portillon', 'Jump the gate'), closed: T('운행이 끝났습니다. 첫차는 오전 5시 30분입니다.', 'Service has ended. The first train is at 5:30.', 'Le métro est fermé. Premier train à 5 h 30.', 'The metro is closed. First train at 5:30.'), clear: T('운행이 끝나 역을 닫습니다.', 'Service is over and the station is closing.', 'La station ferme, vous remontez dans la rue.', 'The station is closing, so you go back up to the street.'),
  noTicket: T('승차권이 필요합니다.', 'You need a ticket.', 'Il faut un ticket.', 'You need a ticket.'), lowCard: T('잔액이 부족합니다.', 'Not enough credit on the card.', 'Crédit insuffisant.', 'Not enough credit.'), noMoney: T('돈이 모자라요.', 'You don’t have enough money.', 'Vous n’avez pas assez d’argent.', 'You don’t have enough money.'),
  beep: T('감사합니다.', 'Thank you. (the card reader)', 'Validé.', 'Accepted.'), child: T('어린이 승차권입니다.', 'This is a child’s ticket.', 'C’est un ticket enfant.', 'This is a child’s ticket.'),
  bump: T('범퍼가 긁혔어요. 수리비를 물어 줬어요.', 'You scratched a bumper and paid for the repair.', 'Tôle froissée. Vous réglez les réparations.', 'You dented the bodywork and pay for the repair.'),
  towed: T('차가 견인됐어요.', 'Your vehicle was towed away.', 'Le véhicule est parti à la fourrière.', 'The vehicle was towed to the pound.'), dry: T('기름이 떨어졌어요.', 'You’re out of fuel.', 'Panne d’essence.', 'You’ve run out of petrol.'), back: T('주인이 신고했어요. 경찰이 탈것을 돌려줬어요.', 'The owner reported it. The police returned the vehicle.', 'Le propriétaire a porté plainte. La police a rendu le véhicule.', 'The owner reported it. The police gave it back.'),
  fill: T('기름 넣기', 'Fill the tank', 'Faire le plein', 'Fill the tank'),
} satisfies Record<string, Record<CityId, LocalText>>;

export type Offence = 'red' | 'speed' | 'school' | 'pavement' | 'fare' | 'child' | 'joyride' | 'person' | 'towed';
/** Fines as an ordinary driver would meet them, whole won and cents. */
export const FINE: Record<CityId, Record<Offence, { money: number; text: string; en: string; check?: string }>> = {
  yunpo: { red: { money: 60000, text: '신호 위반 범칙금', en: 'Fine for running a red light' }, speed: { money: 30000, text: '속도위반 범칙금', en: 'Speeding fine' }, school: { money: 60000, text: '어린이 보호구역 속도위반 범칙금', en: 'Fine for speeding in a school zone' }, pavement: { money: 40000, text: '보도 주행 범칙금', en: 'Fine for driving on the pavement' }, fare: { money: 46500, text: '부정 승차 부가금', en: 'Penalty for riding without a ticket' }, child: { money: 46500, text: '부정 승차 부가금: 어린이 승차권 사용', en: 'Penalty for using a child’s ticket' }, joyride: { money: 150000, text: '무단 사용 벌금', en: 'Fine for taking someone’s vehicle' }, person: { money: 50000, text: '보행자 보호 의무 위반 범칙금', en: 'Fine for not giving way to someone on foot' }, towed: { money: 60000, text: '견인료', en: 'Towing charge' } },
  clervanne: { red: { money: 13500, text: 'amende pour feu rouge grillé', en: 'Fine for running a red light' }, speed: { money: 13500, text: 'amende pour excès de vitesse', en: 'Speeding fine' }, school: { money: 13500, text: 'excès de vitesse devant l’école', en: 'Fine for speeding outside a school' }, pavement: { money: 13500, text: 'amende pour circulation sur le trottoir', en: 'Fine for driving on the pavement' }, fare: { money: 5000, text: 'amende : voyage sans ticket', en: 'Fine for travelling without a ticket' }, child: { money: 3500, text: 'amende : tarif enfant non justifié', en: 'Fine for using a child’s ticket' }, joyride: { money: 20000, text: 'amende pour emprunt de véhicule', en: 'Fine for taking someone’s vehicle' }, person: { money: 13500, text: 'amende : priorité au piéton', en: 'Fine for not giving way to someone on foot' }, towed: { money: 12000, text: 'frais de fourrière', en: 'Pound charge' } },
};
/** The fares of both cities. */
export const FARE: Record<CityId, { single: number; child: number; card: number; deposit: number; blank: number; top: number[]; bus: number; taxi: [number, number]; car: [number, number]; scooter: [number, number]; bicycle: [number, number] }> = {
  yunpo: { single: 1650, child: 650, card: 1550, deposit: 500, blank: 3000, top: [5000, 10000, 20000], bus: 1500, taxi: [4800, 763], car: [3000, 300], scooter: [1200, 150], bicycle: [1000, 0] },
  clervanne: { single: 180, child: 90, card: 160, deposit: 0, blank: 200, top: [500, 1000, 2000], bus: 180, taxi: [450, 60], car: [300, 35], scooter: [150, 20], bicycle: [100, 0] },
};
const ko역 = (n: string) => (n.endsWith('역') ? n : `${n}역`);
/** Announcements. `last` is set at the end of the line. */
export function announce(city: CityId, what: 'next' | 'arrive' | 'coming' | 'closing' | 'busStop' | 'busNext', name: LocalText, more?: { to?: LocalText; last?: boolean }): LocalText {
  const n = name.text, e = name.en, to = more?.to;
  if (city === 'yunpo') switch (what) {
    case 'next': return { text: `다음 역은 ${n}, ${ko역(n)}입니다. 내리실 문은 왼쪽입니다.`, en: `The next station is ${e}. The doors are on your left.` };
    case 'arrive': return more?.last ? { text: `이번 역은 이 열차의 종착역인 ${ko역(n)}입니다. 모두 내려 주시기 바랍니다.`, en: `This is ${e}, the last stop of this train. Everyone please get off.` } : { text: `이번 역은 ${n}, ${ko역(n)}입니다.`, en: `This station is ${e}.` };
    case 'coming': return { text: `지금 ${to!.text}행 열차가 들어오고 있습니다. 한 걸음 물러서 주시기 바랍니다.`, en: `The train for ${to!.en} is now arriving. Please take one step back.` };
    case 'closing': return { text: '출입문 닫습니다.', en: 'The doors are closing.' };
    case 'busStop': return { text: `이번 정류장은 ${n}입니다.${to ? ` 다음 정류장은 ${to.text}입니다.` : ''}`, en: `This stop is ${e}.${to ? ` The next stop is ${to.en}.` : ''}` };
    case 'busNext': return { text: `다음 정류장은 ${n}입니다.`, en: `The next stop is ${e}.` };
  }
  switch (what) {
    case 'next': return { text: `Prochaine station : ${n}.`, en: `Next station: ${e}.` };
    case 'arrive': return more?.last ? { text: `${n}. Terminus. Tous les voyageurs sont invités à descendre.`, en: `${e}. End of the line. All passengers are asked to get off.` } : { text: `${n}.`, en: `${e}.` };
    case 'coming': return { text: `Le train à destination de ${to!.text} entre en station. Éloignez-vous de la bordure du quai, s’il vous plaît.`, en: `The train for ${to!.en} is arriving. Please keep away from the edge of the platform.` };
    case 'closing': return { text: 'Attention à la fermeture des portes.', en: 'Mind the closing doors.' };
    case 'busStop': return { text: `${n}.`, en: `${e}.` };
    case 'busNext': return { text: `Prochain arrêt : ${n}.`, en: `Next stop: ${e}.` };
  }
}
export const DRIVER = {
  where: T('어서 오세요. 어디로 가세요?', 'Welcome. Where are you going?', 'Bonjour ! Je vous emmène où ?', 'Hello! Where can I take you?'), again: T('네? 어디라고요?', 'Sorry? Where did you say?', 'Pardon, où ça ?', 'Sorry, where?'), noRoad: T('거기는 차가 못 들어가요.', 'Cars can’t get in there.', 'On n’y accède pas en voiture.', 'You can’t get there by car.'),
  angry: T('아이고, 앞 좀 보고 다니세요!', 'Goodness, look where you’re going!', 'Eh, faites un peu attention !', 'Hey, watch where you’re going!'),
};
export const goingTo = (city: CityId, p: LocalText): LocalText => (city === 'yunpo' ? { text: `네, ${p.text}${ro(p.text)} 가겠습니다.`, en: `All right, going to ${p.en}.` } : { text: `D’accord, ${p.text}, c’est parti.`, en: `All right, ${p.en}, here we go.` });
export const arrived = (city: CityId, sum: string): LocalText => (city === 'yunpo' ? { text: `다 왔습니다. ${sum}입니다.`, en: `Here we are. That’s ${sum}.` } : { text: `On y est. Ça fait ${sum}.`, en: `Here we are. That’s ${sum}.` });
/** 로 after a vowel or ㄹ, 으로 after any other final consonant. */
const ro = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; if (c < 0 || c > 11171) return '로'; const f = c % 28; return f === 0 || f === 8 ? '로' : '으로'; };
