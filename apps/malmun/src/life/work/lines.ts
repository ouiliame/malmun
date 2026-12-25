import type { CityId, ItemType, LocalText, Money } from '../../core';
import type { Mode, Want } from './types';
import { wordOf } from './goods';

/** Short sentences heard at work, built from words and numbers. Conversation proper belongs to src/lang; these are the orders shouted over a counter. */
const NATIVE = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'], SINO = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const FR_N = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'], FR_T = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
const EN_N = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const enN = (n: number) => EN_N[n] ?? `${n}`;
export const koCount = (n: number, counter: string) => (counter === '인분' || counter === '킬로' ? `${sino(n)} ${counter}` : `${NATIVE[n] ?? n} ${counter}`);
/** 14,500 is 만 사천오백. */
export function sino(n: number): string {
  const four = (v: number) => { let s = ''; for (const [d, u] of [[1000, '천'], [100, '백'], [10, '십'], [1, '']] as const) { const k = Math.floor(v / d) % 10; if (k) s += (k === 1 && u ? '' : SINO[k]) + u; } return s; };
  const man = Math.floor(n / 10000), rest = n % 10000; return [man ? (man === 1 ? '만' : `${four(man)}만`) : '', four(rest)].filter(Boolean).join(' ') || '영';
}
export function frNumber(n: number): string {
  if (n < 17) return FR_N[n]; if (n < 20) return `dix-${FR_N[n - 10]}`; if (n < 70) { const t = Math.floor(n / 10), u = n % 10; return u === 0 ? FR_T[t] : u === 1 ? `${FR_T[t]} et un` : `${FR_T[t]}-${FR_N[u]}`; }
  if (n < 80) return n === 71 ? 'soixante et onze' : `soixante-${frNumber(n - 60)}`; if (n < 100) return n === 80 ? 'quatre-vingts' : `quatre-vingt-${frNumber(n - 80)}`; if (n < 1000) { const c = Math.floor(n / 100), r = n % 100; return `${c === 1 ? 'cent' : `${FR_N[c]} cent${r ? '' : 's'}`}${r ? ` ${frNumber(r)}` : ''}`; } return `${n}`;
}
export const sumText = (city: CityId, m: Money): string => { if (city === 'yunpo') return `${sino(m)} 원`; const e = Math.floor(m / 100), c = m % 100; return `${e ? `${frNumber(e)} euro${e > 1 ? 's' : ''}` : ''}${c ? `${e ? ' ' : ''}${frNumber(c)}${e ? '' : ` centime${c > 1 ? 's' : ''}`}` : ''}`; };
export const sumEn = (city: CityId, m: Money) => (city === 'yunpo' ? `₩${m.toLocaleString('en-US')}` : `€${(m / 100).toFixed(2)}`);
const lastSound = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 ? c % 28 > 0 : false; };
/** 두 개요, 두 잔이요. */
const iyo = (w: string) => (lastSound(w) ? '이요' : '요');
export const eunNeun = (w: string) => w + (lastSound(w) ? '은' : '는');
const MASS = /^(squid|mackerel|milk|pork|beef|rice|kimchi|tofu|pasta|semolina|butter|mustard|cheese|soju|beer|water)$|(milk|cheese|oil|medicine|paste|sauce|noodles)$/;
/** "two gimbap rolls", "two portions of spicy rice cakes", "two bottles of soju". */
const enPlural = (en: string, n: number, t?: ItemType) => {
  const pack = t?.unit === 'portion' ? 'portion' : t?.unit === 'bottle' && !/bottle|litre/.test(en) ? 'bottle' : null, x = pack && !/^(bowl|bag|bunch|box|wedge|dozen|net|slice)/.test(en) ? `${pack} of ${pack === 'bottle' ? en.replace(/^bottled /, '') : en}` : en; if (n === 1) return `one ${x}`;
  const m = /^(.+?)( (?:of|with|in|on|for|and) .+)$/.exec(x); return `${enN(n)} ${m ? plural(m[1]) + m[2] : plural(x)}`;
};
const plural = (w: string) => (MASS.test(w) || /[^s]s$/.test(w) ? w : /(ss|ch|x|sh|tomato|potato)$/.test(w) ? `${w}es` : /[^aeiou]y$/.test(w) ? w.replace(/y$/, 'ies') : /loaf$/.test(w) ? w.replace(/loaf$/, 'loaves') : `${w}s`);
/** "소금빵 두 개", "deux croissants". */
export type Known = (id: string) => ItemType | undefined;
export function qty(city: CityId, id: string, n: number, of?: Known): LocalText { const w = wordOf(city, id, of?.(id)); return { text: city === 'yunpo' ? `${w.one} ${koCount(n, w.counter!)}` : n === 1 ? w.one : `${frNumber(n)} ${w.many}`, en: enPlural(w.en, n, of?.(id)) }; }
const join = (city: CityId, want: Want[], of?: Known) => { const p = want.map(w => qty(city, w.type, w.qty, of)); return { text: p.map(x => x.text).join(city === 'yunpo' ? '하고 ' : ' et '), en: p.map(x => x.en).join(' and ') }; };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function orderLine(city: CityId, want: Want[], v: number, phone: boolean, of?: Known): LocalText {
  const w = join(city, want, of), e = cap(w.en);
  if (city === 'yunpo') return phone ? { text: `여보세요, ${w.text} 포장해 주세요. 금방 갈게요.`, en: `Hello, please pack ${w.en}. I’ll be right there.` } : [{ text: `${w.text} 주세요.`, en: `${e}, please.` }, { text: `저기요, ${w.text} 주시겠어요?`, en: `Excuse me, could I have ${w.en}?` }, { text: `${w.text}${iyo(w.text)}.`, en: `${e}.` }][v % 3];
  return phone ? { text: `Allô, bonjour. Vous pouvez me mettre de côté ${w.text}, s’il vous plaît ?`, en: `Hello. Could you put aside ${w.en} for me, please?` } : [{ text: `Bonjour, je voudrais ${w.text}, s’il vous plaît.`, en: `Hello, I’d like ${w.en}, please.` }, { text: `Bonjour ! ${cap(w.text)}, s’il vous plaît.`, en: `Hello! ${e}, please.` }, { text: `Bonjour, je vais prendre ${w.text}.`, en: `Hello, I’ll take ${w.en}.` }][v % 3];
}
export function wrongLine(city: CityId, want: Want[], of?: Known): LocalText { const w = join(city, want, of); return city === 'yunpo' ? { text: `아니요, ${w.text}${iyo(w.text)}.`, en: `No, ${w.en}.` } : { text: `Non, j’ai dit ${w.text}.`, en: `No, I said ${w.en}.` }; }
export const cashLine = (city: CityId, given: Money): LocalText => (city === 'yunpo' ? { text: `여기 ${sumText(city, given)}이요.`, en: `Here’s ${sumEn(city, given)}.` } : { text: `Tenez, ${sumText(city, given)}.`, en: `Here you are, ${sumEn(city, given)}.` });
export function whereLine(city: CityId, id: string, of?: Known): LocalText { const w = wordOf(city, id, of?.(id)); return city === 'yunpo' ? { text: `저기요, ${w.one} 어디 있어요?`, en: `Excuse me, where can I find the ${w.en}?` } : { text: `Excusez-moi, où sont les ${w.many} ?`, en: `Excuse me, where can I find the ${w.en}?` }; }

/** Work with the hands: {x} is the counted thing. ko: polite, casual; fr: vous, tu. */
interface Verb { id: string; en: string; name: string; a: string; b: string }
interface Craft { verbs: Verb[]; things: { id: string; name: string; many: string; counter?: string; en: string; verbs: string[]; max: number }[] }
const kv = (id: string, en: string, name: string, stem: string): Verb => ({ id, en, name, a: `{x} ${stem} 주세요.`, b: `{x} ${stem} 줘.` });
const fv = (id: string, en: string, name: string, vous: string, tu: string): Verb => ({ id, en, name, a: `${vous}, s’il vous plaît.`, b: `${tu}, s’il te plaît.` });
const t = (id: string, name: string, many: string, en: string, verbs: string, max: number) => ({ id, name, en, verbs: verbs.split(' '), max, many: many.startsWith('#') ? name : many, ...(many.startsWith('#') ? { counter: many.slice(1) } : {}) });
export const CRAFT: Record<CityId, Partial<Record<Mode, Craft>>> = {
  yunpo: {
    kitchen: { verbs: [kv('cut', 'chop {x}', '썰다', '썰어'), kv('wash', 'wash {x}', '씻다', '씻어'), kv('fry', 'stir-fry {x}', '볶다', '볶아'), kv('grill', 'grill {x}', '굽다', '구워'), kv('boil', 'boil {x}', '삶다', '삶아')],
      things: [t('onion', '양파', '#개', 'onion', 'cut wash fry', 4), t('potato', '감자', '#개', 'potato', 'cut wash boil', 5), t('tofu', '두부', '#모', 'block of tofu', 'cut grill', 3), t('mackerel', '고등어', '#마리', 'mackerel', 'grill wash', 3), t('egg', '달걀', '#개', 'egg', 'boil', 6), t('carrot', '당근', '#개', 'carrot', 'cut wash fry', 4), t('squid', '오징어', '#마리', 'squid', 'cut wash boil', 3)] },
    dawn: { verbs: [kv('in', 'put {x} in the oven', '오븐에 넣다', '오븐에 넣어'), kv('out', 'take {x} out of the oven', '오븐에서 꺼내다', '오븐에서 꺼내'), kv('shelf', 'set out {x}', '진열하다', '진열해'), kv('wrap', 'wrap {x}', '포장하다', '포장해')],
      things: [t('salt_bread', '소금빵', '#개', 'salt bread roll', 'in out shelf wrap', 12), t('redbean_bread', '단팥빵', '#개', 'red bean bun', 'in out shelf wrap', 12), t('cream_bread', '크림빵', '#개', 'cream bun', 'in out shelf wrap', 12), t('tray', '식빵', '#판', 'tray of loaves', 'in out', 4)] },
    dock: { verbs: [kv('truck', 'load {x} onto the truck', '트럭에 싣다', '트럭에 실어'), kv('freeze', 'put {x} in the freezer', '냉동고에 넣다', '냉동고에 넣어'), kv('move', 'carry {x} over there', '저쪽으로 옮기다', '저쪽으로 옮겨')],
      things: [t('mackerel', '고등어', '#상자', 'crate of mackerel', 'truck freeze move', 8), t('squid', '오징어', '#상자', 'crate of squid', 'truck freeze move', 8), t('clams', '조개', '#자루', 'sack of clams', 'truck move', 5), t('ice', '얼음', '#포대', 'bag of ice', 'truck move', 6)] },
    office: { verbs: [kv('copy', 'copy {x}', '복사하다', '복사해'), kv('scan', 'scan {x}', '스캔하다', '스캔해'), kv('post', 'send {x} by post', '우편으로 보내다', '우편으로 보내'), kv('shred', 'shred {x}', '파쇄하다', '파쇄해')],
      things: [t('contract', '계약서', '#부', 'contract', 'copy scan post', 6), t('receipt', '영수증', '#장', 'receipt', 'copy scan shred', 9), t('letter', '안내문', '#장', 'notice', 'copy post shred', 12), t('resume', '이력서', '#부', 'CV', 'copy scan shred', 5)] },
  },
  clervanne: {
    kitchen: { verbs: [fv('cut', 'cut up {x}', 'couper', 'Coupez {x}', 'Coupe {x}'), fv('peel', 'peel {x}', 'éplucher', 'Épluchez {x}', 'Épluche {x}'), fv('wash', 'wash {x}', 'laver', 'Lavez {x}', 'Lave {x}'), fv('cook', 'cook {x}', 'faire cuire', 'Faites cuire {x}', 'Fais cuire {x}'), fv('break', 'break {x}', 'casser', 'Cassez {x}', 'Casse {x}')],
      things: [t('onion', 'un oignon', 'oignons', 'onion', 'cut peel', 6), t('potato', 'une pomme de terre', 'pommes de terre', 'potato', 'cut peel wash cook', 10), t('carrot', 'une carotte', 'carottes', 'carrot', 'cut peel wash cook', 8), t('leek', 'un poireau', 'poireaux', 'leek', 'cut wash cook', 5), t('egg', 'un œuf', 'œufs', 'egg', 'break cook', 8), t('steak', 'un steak', 'steaks', 'steak', 'cook', 4), t('tomato', 'une tomate', 'tomates', 'tomato', 'cut wash', 8)] },
    dawn: { verbs: [fv('in', 'put {x} in the oven', 'mettre au four', 'Mettez {x} au four', 'Mets {x} au four'), fv('out', 'take {x} out of the oven', 'sortir du four', 'Sortez {x} du four', 'Sors {x} du four'), fv('shelf', 'put {x} in the window', 'mettre en vitrine', 'Mettez {x} en vitrine', 'Mets {x} en vitrine'), fv('wrap', 'wrap {x}', 'emballer', 'Emballez {x}', 'Emballe {x}')],
      things: [t('baguette', 'une baguette', 'baguettes', 'baguette', 'in out shelf wrap', 16), t('croissant', 'un croissant', 'croissants', 'croissant', 'in out shelf wrap', 16), t('pain_choc', 'un pain au chocolat', 'pains au chocolat', 'chocolate pastry', 'in out shelf wrap', 16), t('tart', 'une tarte', 'tartes', 'tart', 'in out shelf wrap', 5)] },
    dock: { verbs: [fv('unload', 'unload {x} from the lorry', 'décharger du camion', 'Déchargez {x} du camion', 'Décharge {x} du camion'), fv('carry', 'carry {x} to the stall', 'porter à l’étal', 'Portez {x} à l’étal', 'Porte {x} à l’étal'), fv('weigh', 'weigh {x}', 'peser', 'Pesez {x}', 'Pèse {x}')],
      things: [t('apples', 'une caisse de pommes', 'caisses de pommes', 'crate of apples', 'unload carry weigh', 8), t('potatoes', 'un sac de pommes de terre', 'sacs de pommes de terre', 'sack of potatoes', 'unload carry weigh', 6), t('salads', 'un cageot de salades', 'cageots de salades', 'crate of lettuces', 'unload carry', 9), t('eggs', 'un carton d’œufs', 'cartons d’œufs', 'box of eggs', 'unload carry', 6)] },
    office: { verbs: [fv('copy', 'photocopy {x}', 'photocopier', 'Photocopiez {x}', 'Photocopie {x}'), fv('scan', 'scan {x}', 'scanner', 'Scannez {x}', 'Scanne {x}'), fv('post', 'send {x} by post', 'envoyer par la poste', 'Envoyez {x} par la poste', 'Envoie {x} par la poste'), fv('file', 'file {x}', 'classer', 'Classez {x}', 'Classe {x}')],
      things: [t('contract', 'un contrat', 'contrats', 'contract', 'copy scan post file', 6), t('invoice', 'une facture', 'factures', 'invoice', 'copy scan post file', 12), t('letter', 'une lettre', 'lettres', 'letter', 'copy post file', 9), t('folder', 'un dossier', 'dossiers', 'file', 'scan post file', 5)] },
  },
};
export function handsLine(city: CityId, mode: Mode, verb: string, thing: string, n: number, casual: boolean): LocalText {
  const c = CRAFT[city][mode]!, v = c.verbs.find(x => x.id === verb)!, th = c.things.find(x => x.id === thing)!, x = city === 'yunpo' ? `${th.name} ${koCount(n, th.counter!)}` : n === 1 ? th.name : `${frNumber(n)} ${th.many}`;
  return { text: (casual ? v.b : v.a).replace('{x}', x), en: `${cap(v.en.replace('{x}', enPlural(th.en, n)))}, please.` };
}
/** Words a child brings home from English class. */
export const LESSON: Record<CityId, [string, ...string[]][]> = {
  yunpo: [['사과', 'apple'], ['바다', 'sea', 'ocean'], ['친구', 'friend'], ['비', 'rain'], ['겨울', 'winter'], ['고양이', 'cat'], ['학교', 'school'], ['선물', 'present', 'gift'], ['배고프다', 'hungry', 'to be hungry'], ['창문', 'window'], ['할머니', 'grandmother', 'grandma'], ['구름', 'cloud'], ['생일', 'birthday'], ['다리', 'leg', 'bridge'], ['열쇠', 'key'], ['거짓말', 'lie'], ['약속', 'promise', 'appointment'], ['무지개', 'rainbow'], ['춥다', 'cold', 'to be cold'], ['꿈', 'dream']],
  clervanne: [['pomme', 'apple'], ['mer', 'sea'], ['ami', 'friend'], ['pluie', 'rain'], ['hiver', 'winter'], ['chat', 'cat'], ['école', 'school'], ['cadeau', 'present', 'gift'], ['avoir faim', 'to be hungry', 'hungry'], ['fenêtre', 'window'], ['grand-mère', 'grandmother', 'grandma'], ['nuage', 'cloud'], ['anniversaire', 'birthday'], ['pont', 'bridge'], ['clé', 'key'], ['mensonge', 'lie'], ['promesse', 'promise'], ['arc-en-ciel', 'rainbow'], ['avoir froid', 'to be cold', 'cold'], ['rêve', 'dream']],
};
export const teachLine = (city: CityId, w: string): LocalText => (city === 'yunpo' ? { text: `선생님, ‘${w}’${eunNeun(w).slice(w.length)} 영어로 뭐예요?`, en: `Teacher, what is “${w}” in English?` } : { text: `Comment on dit « ${w} » en anglais ?`, en: `How do you say “${w}” in English?` });
const L = (ko: string, fr: string, en: string) => ({ ko, fr, en });
/** Short set lines, checked by hand. */
export const SAY = {
  good: [L('네, 잘했어요.', 'Très bien.', 'Well done.'), L('맞아요, 고마워요.', 'C’est ça, merci.', 'That’s right, thank you.'), L('좋아요.', 'Parfait.', 'Good.')],
  bad: [L('아니, 그거 아니에요.', 'Non, ce n’est pas ça.', 'No, not that.'), L('다시 한번 잘 들어 보세요.', 'Écoutez bien, la prochaine fois.', 'Listen carefully next time.')],
  slow: [L('너무 늦었어요.', 'C’est trop tard.', 'Too late.')], pleased: [L('감사합니다. 수고하세요.', 'Merci, bonne journée !', 'Thank you. Have a good day.')], walkout: [L('됐어요. 그냥 갈게요.', 'Laissez tomber.', 'Never mind.')],
  change: [L('거스름돈이 안 맞는데요.', 'Il y a une erreur dans la monnaie.', 'The change isn’t right.')],
  dayGood: [L('오늘 수고 많았어요. 내일도 부탁해요.', 'Beau travail aujourd’hui. À la prochaine !', 'Good work today. See you next time.')], dayFair: [L('수고했어요.', 'Merci pour aujourd’hui.', 'Thanks for today.')], dayBad: [L('내일은 좀 더 신경 써 주세요.', 'Il faudra faire plus attention la prochaine fois.', 'You’ll need to take more care next time.')],
  missed: [L('오늘 왜 안 왔어요? 한 번만 더 그러면 곤란해요.', 'On vous attendait aujourd’hui. Encore une fois et ça n’ira plus.', 'Why didn’t you come today? Once more and we have a problem.')], fired: [L('미안하지만 이제 그만 나오세요.', 'Je regrette, mais on va s’arrêter là.', 'I’m sorry, but don’t come in any more.')],
  raise: [L('일을 잘해서 시급을 올려 줄게요.', 'Vous travaillez bien. Je vous augmente.', 'You work well. I’m raising your pay.')], promoted: [L('이제 매니저를 맡아 주세요.', 'Je voudrais vous confier plus de responsabilités.', 'I’d like you to take charge.')],
  delivered: [L('감사합니다! 맛있게 먹을게요.', 'Merci beaucoup, bonne soirée !', 'Thank you very much!')], wrongDoor: [L('저희 집 아닌데요. 주소 다시 보세요.', 'Ce n’est pas ici. Regardez bien l’adresse.', 'It’s not here. Check the address.')],
  rentDue: [L('이번 달 월세 부탁드려요.', 'N’oubliez pas le loyer, s’il vous plaît.', 'This month’s rent, please.')], evicted: [L('월세가 두 달 밀렸어요. 방을 비워 주세요.', 'Il y a deux mois de loyer impayés. Vous devez quitter le logement.', 'Two months’ rent is unpaid. You must leave the room.')],
  unpaid: [L('손님, 계산 안 하셨어요!', 'Hé ! Vous n’avez pas payé !', 'Hey, you haven’t paid!')], start: [L('일 시작하기', 'Commencer le travail', 'Start work')], stop: [L('일 그만두고 나가기', 'Quitter le poste', 'Leave the shift')],
  shelf: [L('물건 보기', 'Regarder les rayons', 'Look at the shelves')], cards: [L('구인 광고 보기', 'Lire les annonces d’emploi', 'Read the job cards')], homes: [L('방 보기', 'Regarder les annonces', 'Look at the rooms to let')], ledger: [L('장부 보기', 'Ouvrir le livre de comptes', 'Open the shop’s book')], bank: [L('창구로 가기', 'Aller au guichet', 'Go to the counter')], bell: [L('초인종 누르기', 'Sonner', 'Ring the bell')], bill: [L('계산하기', 'Régler l’addition', 'Pay the bill')],
};
export const say = (city: CityId, k: keyof typeof SAY, i = 0): LocalText => { const l = SAY[k][i % SAY[k].length]; return { text: city === 'yunpo' ? l.ko : l.fr, en: l.en }; };
