import type { Loud } from '../contract';
import type { Trick } from './types';

/** Everything Kong may be told, as Koreans say it to a dog: 반말, short, often one word. English is understood too. */
export type Order = Trick | 'no' | 'walk' | 'eat' | 'good' | 'home' | 'kiss' | 'where' | 'to' | 'follow' | 'sleep' | 'who' | 'off' | 'up' | 'poorly' | 'sorry' | 'love' | 'hungry';
const ORDERS: [RegExp, Order][] = [
  [/누가\s?(그랬|했|이랬)|네가\s?그랬|니가\s?그랬|너지|who did/i, 'who'], [/안\s?[돼되]|하지\s?마|먹지\s?마|쓰읍|스읍|쓰읏|떽|지지|\bno\b|\bstop\b|\bbad\b/i, 'no'], [/조용|쉿|짖지|\bquiet\b|\bhush\b/i, 'quiet'],
  [/물어\s?와|가져\s?와|주워\s?와|\bfetch\b|get it/i, 'fetch'], [/놔|뱉어|퉤|내려\s?놓|돌려\s?줘|이리\s?줘|내\s?거|\bdrop\b|give it/i, 'drop'],
  [/기다(려|리)|기달려|가만(히)?\s?있|멈춰|\bstay\b|\bwait\b/i, 'wait'], [/엎드려|엎드리|\bdown\b/i, 'down'], [/앉|\bsit\b/i, 'sit'], [/하이\s?파이브|high five/i, 'high'], [/(^|[\s,!])(왼|오른|반대|다른)?\s?손([\s!~.,]|줘|$)|악수|\bpaw\b|shake hands/i, 'paw'],
  [/빵야|탕탕|\bbang\b/i, 'dead'], [/돌아|빙글|빙빙|\bspin\b|turn around/i, 'spin'], [/배\s?(보여|만져|긁|까)|발라당|굴러|\bbelly\b|roll over/i, 'belly'], [/(^|[\s,!])코([\s!~.]|콕|$)(?!\s?자)|\bnose\b/i, 'nose'],
  [/산책|나갈까|나가자|밖에\s?(가|나)|\bwalk\b|go out/i, 'walk'], [/집에\s?(가|있)|들어가|하우스|제자리|go home/i, 'home'], [/어디\s?(있|갔|가|에)|찾아|찾자|where|\bfind\b/i, 'where'], [/(한테|에게|께)\s?(가|갔다)|go to/i, 'to'],
  [/(이리|일루|일로|여기|나한테)\s?(와|오|온)|(^|[\s,])와(\s?봐|라)?[!~.]*$|\bcome\b|\bhere\b/i, 'come'], [/같이\s?가|따라\s?와|가자|let.?s go|follow/i, 'follow'], [/올라와|올라가|\bup\b/i, 'up'], [/내려\s?(와|가)|\boff\b/i, 'off'],
  [/아파|아프|괜찮|poorly|\bsick\b|\bhurt\b/i, 'poorly'], [/미안|sorry/i, 'sorry'], [/뽀뽀|\bkiss\b/i, 'kiss'], [/사랑해|보고\s?싶|\blove\b/i, 'love'], [/코\s?자|잘\s?자|자자|누워|\bsleep\b|good night/i, 'sleep'],
  [/잘\s?했|옳지|착하|착해|예쁘|예뻐|이뻐|귀여|귀엽|최고|굿|똑똑|\bgood\b|clever/i, 'good'], [/배고|\bhungry\b/i, 'hungry'], [/(^|[\s,!])먹(어|자|을까)|밥|맘마|간식|까까|\beat\b|\bfood\b|\btreat\b/i, 'eat'],
];
/** Said to a dog and to nobody else, even in a room full of people. */
export const DOGGISH = new Set<Order>(['sit', 'wait', 'paw', 'high', 'down', 'dead', 'spin', 'belly', 'nose', 'fetch']);
export interface Tone { loud: Loud; /** 우쭈쭈, 아이고, 우리 강아지. */ sweet: boolean; /** 야!, 쓰읍, or an order shouted. */ stern: boolean; /** -요, -세요: nobody talks to a dog like that. */ polite: boolean; asks: boolean }
export interface Told { order: Order | null; orders: Order[]; tone: Tone; /** Words he has no reason to know yet. */ strange: string[]; named: boolean; /** Said about him, to somebody else: 콩이가 아파요. */ about: boolean }
const DULL = /^(야|아|어|음|우리|너|나|이거|저거|그거|좀|빨리|얼른|지금|진짜|이제|the|a|to|my|you|please|and|아이고|우쭈쭈|멍멍|왈왈|강아지)$/;

/** One sentence, as a dog takes it: a word he knows, and how it was said. */
export function told(text: string, loud: Loud, name: string): Told {
  const about = new RegExp(`${name}(가|는|를|도|한테|랑|하고|의|만|이|\\s(밥|양말|물|어디))`).test(text) && !new RegExp(`${name}야`).test(text);
  const named = !about && (text.includes(name) || new RegExp(`${name.replace(/이$/, '')}아`).test(text) || /강아지|멍멍아|댕댕/.test(text) || /\bkong\b|doggy|\bdog\b/i.test(text)), bare = text.replace(new RegExp(`${name}(야|는|가|도|한테)?`, 'g'), ' ').replace(/\bkong\b/gi, ' ');
  const orders = ORDERS.filter(o => o[0].test(bare)).map(o => o[1]), order = orders[0] ?? null;
  const tone: Tone = { loud, sweet: /우쭈쭈|아이고|아이구|우리\s|~|예쁘|예뻐|착하|옳지/.test(text), stern: /^야[!,\s]|쓰읍|떽/.test(text) || (loud === 'shout' && order !== null && !['good', 'come', 'walk', 'fetch', 'eat', 'love'].includes(order)), polite: /(요|세요|십시오|습니다|니까)[.!?~\s]*$/.test(text), asks: /[?]|까[.!~]*$|래[.!~]*$/.test(text) };
  const strange = [...new Set(bare.split(/[\s.,!?~…]+/).map(w => w.replace(/(이야|야|아)$/, m => (w.length > m.length ? '' : m))).filter(w => w && !DULL.test(w) && !ORDERS.some(o => o[0].test(w))))].slice(0, 3);
  return { order, orders, tone, strange, named, about };
}
/** The word to offer for each trick, and its English. */
export const SAY: Record<Trick, [string, string]> = { sit: ['앉아!', 'Sit!'], wait: ['기다려!', 'Wait!'], paw: ['손!', 'Paw!'], high: ['하이파이브!', 'High five!'], come: ['이리 와!', 'Come here!'], down: ['엎드려!', 'Lie down!'], dead: ['빵야!', 'Bang!'], spin: ['돌아!', 'Spin!'], belly: ['배 보여 줘!', 'Show me your tummy!'], fetch: ['물어 와!', 'Fetch!'], drop: ['놔!', 'Drop it!'], nose: ['코!', 'Nose!'], quiet: ['쉿, 조용히!', 'Shh, quiet!'] };
