import type { LocalText } from '../../core';
import { josa } from '../../lang/ko/hangul';

/** What people say they did, will do or are doing, in whole phrases somebody would really use.
 *  ko: past, future, now (해요체; 반말 is made from it). fr: infinitive, past, present. */
interface Did { ko: [past: string, next: string, now: string]; fr: [inf: string, past: string, now: string]; en: [past: string, next: string, now: string] }
const D = (ko: [string, string, string], fr: [string, string, string], en: [string, string, string]): Did => ({ ko, fr, en });
const DID: Record<string, Did> = {
  'act.sleep': D(['집에서 잤어요', '집에서 푹 잘 거예요', '자다가 깼어요'], ['dormir', 'J’ai dormi', 'Je dormais'], ['I slept', 'sleep in', 'I was asleep']),
  'act.breakfast': D(['집에서 아침 먹었어요', '집에서 아침 먹을 거예요', '아침 먹고 있어요'], ['prendre le petit déjeuner', 'J’ai pris le petit déjeuner', 'Je prends mon petit déjeuner'], ['I had breakfast', 'have breakfast', 'I’m having breakfast']),
  'act.lunch': D(['점심 먹었어요', '점심 먹을 거예요', '점심 먹고 있어요'], ['déjeuner', 'J’ai déjeuné', 'Je déjeune'], ['I had lunch', 'have lunch', 'I’m having lunch']),
  'act.supper': D(['저녁 먹었어요', '저녁 먹을 거예요', '저녁 먹고 있어요'], ['dîner', 'J’ai dîné', 'Je dîne'], ['I had dinner', 'have dinner', 'I’m having dinner']),
  'act.eat': D(['밥 먹었어요', '밥 먹을 거예요', '밥 먹고 있어요'], ['manger', 'J’ai mangé', 'Je mange'], ['I had a meal', 'eat', 'I’m eating']),
  'act.snack': D(['간식 먹었어요', '간식 먹을 거예요', '간식 먹고 있어요'], ['goûter', 'J’ai pris un goûter', 'Je prends un goûter'], ['I had a snack', 'have a snack', 'I’m having a snack']),
  'act.work': D(['일했어요', '일해요', '일하고 있어요'], ['travailler', 'J’ai travaillé', 'Je travaille'], ['I worked', 'work', 'I’m working']),
  'act.study': D(['공부했어요', '공부할 거예요', '공부하고 있어요'], ['étudier', 'J’ai étudié', 'J’étudie'], ['I studied', 'study', 'I’m studying']),
  'act.homework': D(['숙제했어요', '숙제할 거예요', '숙제하고 있어요'], ['faire mes devoirs', 'J’ai fait mes devoirs', 'Je fais mes devoirs'], ['I did my homework', 'do my homework', 'I’m doing my homework']),
  'act.play': D(['놀았어요', '놀 거예요', '놀고 있어요'], ['jouer', 'J’ai joué', 'Je joue'], ['I played', 'play', 'I’m playing']),
  'act.cook': D(['집에서 요리했어요', '집에서 요리할 거예요', '밥하고 있어요'], ['faire la cuisine', 'J’ai fait la cuisine', 'Je prépare à manger'], ['I cooked', 'cook', 'I’m cooking']),
  'act.rest': D(['그냥 집에서 쉬었어요', '그냥 집에서 쉴 거예요', '그냥 쉬고 있어요'], ['me reposer à la maison', 'Je suis resté{e} à la maison', 'Rien de spécial, je me repose'], ['I just stayed at home', 'rest at home', 'Nothing much, just resting']),
  'act.watch_tv': D(['집에서 텔레비전 봤어요', '집에서 텔레비전 볼 거예요', '텔레비전 보고 있어요'], ['regarder la télé', 'J’ai regardé la télé', 'Je regarde la télé'], ['I watched television', 'watch television', 'I’m watching television']),
  'act.watch_film': D(['영화 봤어요', '영화 볼 거예요', '영화 보고 있어요'], ['aller au cinéma', 'Je suis allé{e} au cinéma', 'Je regarde un film'], ['I saw a film', 'see a film', 'I’m watching a film']),
  'act.clean': D(['집 청소했어요', '집 청소할 거예요', '청소하고 있어요'], ['faire le ménage', 'J’ai fait le ménage', 'Je fais le ménage'], ['I cleaned the house', 'clean the house', 'I’m cleaning']),
  'act.read': D(['책 읽었어요', '책 읽을 거예요', '책 읽고 있어요'], ['lire un peu', 'J’ai lu un peu', 'Je lis'], ['I read a book', 'read a little', 'I’m reading']),
  'act.shop': D(['장 봤어요', '장 볼 거예요', '장 보고 있어요'], ['faire des courses', 'J’ai fait des courses', 'Je fais mes courses'], ['I did some shopping', 'do some shopping', 'I’m shopping']),
  'act.drink': D(['커피 마셨어요', '커피 마실 거예요', '커피 마시고 있어요'], ['prendre un café', 'J’ai pris un café', 'Je prends un café'], ['I had a coffee', 'have a coffee', 'I’m having a coffee']),
  'act.bathe': D(['목욕탕에 갔다 왔어요', '목욕탕에 갈 거예요', '목욕하고 있어요'], ['me baigner', 'Je suis allé{e} aux bains', 'Je me baigne'], ['I went to the bathhouse', 'go to the bathhouse', 'I’m having a bath']),
  'act.exercise': D(['운동했어요', '운동할 거예요', '운동하고 있어요'], ['faire du sport', 'J’ai fait du sport', 'Je fais du sport'], ['I exercised', 'exercise', 'I’m exercising']),
  'act.stroll': D(['산책했어요', '산책할 거예요', '산책하고 있어요'], ['me promener', 'Je me suis promené{e}', 'Je me promène'], ['I went for a walk', 'go for a walk', 'I’m out for a walk']),
  'act.hike': D(['산에 갔다 왔어요', '산에 갈 거예요', '산에 오르고 있어요'], ['marcher un peu dans la nature', 'Je suis allé{e} marcher', 'Je marche un peu'], ['I went hiking', 'go hiking', 'I’m hiking']),
  'act.fish': D(['낚시했어요', '낚시하러 갈 거예요', '낚시하고 있어요'], ['aller à la pêche', 'Je suis allé{e} à la pêche', 'Je pêche'], ['I went fishing', 'go fishing', 'I’m fishing']),
  'act.garden': D(['텃밭 가꿨어요', '텃밭에서 일할 거예요', '텃밭 가꾸고 있어요'], ['jardiner', 'J’ai jardiné', 'Je jardine'], ['I did some gardening', 'do some gardening', 'I’m gardening']),
  'act.look': D(['전시 봤어요', '전시 보러 갈 거예요', '전시 보고 있어요'], ['aller voir une exposition', 'J’ai vu une exposition', 'Je regarde l’exposition'], ['I saw an exhibition', 'see an exhibition', 'I’m looking at the exhibition']),
  'act.pray': D(['기도하고 왔어요', '기도하러 갈 거예요', '기도하고 있어요'], ['passer à l’église', 'Je suis passé{e} à l’église', 'Je me recueille'], ['I went to pray', 'go and pray', 'I’m praying']),
  'act.haircut': D(['머리 했어요', '머리 하러 갈 거예요', '머리 하고 있어요'], ['aller chez le coiffeur', 'Je suis allé{e} chez le coiffeur', 'J’attends le coiffeur'], ['I had my hair done', 'have my hair done', 'I’m having my hair done']),
  'act.launder': D(['빨래했어요', '빨래할 거예요', '빨래하고 있어요'], ['faire une lessive', 'J’ai fait une lessive', 'Je fais une lessive'], ['I did the laundry', 'do the laundry', 'I’m doing the laundry']),
  'act.see_doctor': D(['병원에 갔다 왔어요', '병원에 갈 거예요', '진료 기다리고 있어요'], ['aller chez le médecin', 'Je suis allé{e} chez le médecin', 'J’attends le médecin'], ['I saw the doctor', 'see the doctor', 'I’m waiting for the doctor']),
  'act.visit': D(['아는 사람 집에 갔다 왔어요', '아는 사람 집에 갈 거예요', '잠깐 놀러 왔어요'], ['passer voir quelqu’un', 'Je suis passé{e} voir quelqu’un', 'Je suis en visite'], ['I called on someone', 'call on someone', 'I’m visiting']),
  'act.host': D(['집에 가족들이 왔어요', '집에 가족들이 올 거예요', '손님이 와 있어요'], ['recevoir la famille', 'J’ai reçu la famille', 'J’ai du monde à la maison'], ['I had family over', 'have family over', 'I have people over']),
  'act.meet_friend': D(['친구 만났어요', '친구 만날 거예요', '친구 만나고 있어요'], ['voir des amis', 'J’ai vu des amis', 'Je suis avec des amis'], ['I saw a friend', 'see a friend', 'I’m with a friend']),
  'act.take_to_school': D(['아이 데려다줬어요', '아이 데려다줄 거예요', '아이 데려다주는 길이에요'], ['emmener les enfants à l’école', 'J’ai emmené les enfants à l’école', 'J’emmène les enfants à l’école'], ['I took the children to school', 'take the children to school', 'I’m taking the children to school']),
  'act.fetch_from_school': D(['아이 데리러 갔다 왔어요', '아이 데리러 갈 거예요', '아이 기다리고 있어요'], ['aller chercher les enfants à l’école', 'Je suis allé{e} chercher les enfants', 'J’attends les enfants'], ['I fetched the children', 'fetch the children', 'I’m waiting for the children']),
  'event.holiday': D(['가족들하고 같이 있었어요', '가족들 다 모여요', '가족들하고 있어요'], ['voir toute la famille', 'J’ai vu toute la famille', 'Je suis en famille'], ['I was with the family', 'be with the family', 'I’m with the family']),
  'event.wedding': D(['결혼식에 갔다 왔어요', '결혼식에 갈 거예요', '결혼식에 와 있어요'], ['aller à un mariage', 'Je suis allé{e} à un mariage', 'Je suis à un mariage'], ['I went to a wedding', 'go to a wedding', 'I’m at a wedding']),
  'event.funeral': D(['장례식에 갔다 왔어요', '장례식에 가야 해요', '조문 와 있어요'], ['aller à un enterrement', 'Je suis allé{e} à un enterrement', 'Je suis à un enterrement'], ['I went to a funeral', 'go to a funeral', 'I’m at a funeral']),
  'event.first_birthday': D(['돌잔치에 갔다 왔어요', '돌잔치에 갈 거예요', '돌잔치에 와 있어요'], ['aller à un anniversaire', 'Je suis allé{e} à un anniversaire', 'Je suis à un anniversaire'], ['I went to a first-birthday party', 'go to a first-birthday party', 'I’m at a first-birthday party']),
  'feeling.sick': D(['아파서 집에 있었어요', '몸이 안 좋아서 쉴 거예요', '몸이 안 좋아서 쉬고 있어요'], ['me reposer, je suis malade', 'J’étais malade, je suis resté{e} au lit', 'Je suis malade, je me repose'], ['I was ill and stayed at home', 'rest, I’m not well', 'I’m not well, I’m resting']),
};
const SAME: Record<string, string> = { 'act.walk': 'act.stroll', 'act.wash': 'act.bathe', 'act.watch': 'act.watch_tv', 'act.meet': 'act.meet_friend', 'act.show_way': 'act.take_to_school', 'act.talk': 'act.meet_friend', 'event.date': 'act.meet_friend', 'event.meal': 'act.meet_friend' };
/** 해요체 to 반말. */
export const plainKo = (s: string): string => s.replace(/거예요/g, '거야').replace(/(길|때문|사람)이에요/g, '$1이야').replace(/요([.!?]|$)/g, '$1');
const one = (why: string, kind: string | null): Did => { const d = DID[SAME[why] ?? why] ?? DID['act.rest'], k = SAME[why] ?? why; if (k === 'act.drink' && kind === 'bar') return D(['한잔했어요', '한잔할 거예요', '한잔하고 있어요'], ['boire un verre', 'J’ai bu un verre', 'Je bois un verre'], ['I had a drink', 'have a drink', 'I’m having a drink']); if (k === 'act.shop' && kind && !['grocer', 'market', 'convenience', 'bakery', 'home'].includes(kind)) return D(['쇼핑했어요', '쇼핑할 거예요', '구경하고 있어요'], ['faire les boutiques', 'J’ai fait les boutiques', 'Je regarde un peu'], ['I went shopping', 'go shopping', 'I’m just looking round']); return d; };
export type Tense = 'past' | 'next' | 'now';
/** One sentence about an activity. `when` goes in front: 어제, Demain. */
export function doing(why: string, kind: string | null, t: Tense, o: { ko: boolean; casual: boolean; f: boolean; when?: { ko: string; fr: string; en: string } }): LocalText {
  const d = one(why, kind), i = t === 'past' ? 0 : t === 'next' ? 1 : 2, w = o.when, low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1), e = (s: string) => s.replace(/\{e\}/g, o.f ? 'e' : '');
  const en = t === 'next' ? `${w ? `${w.en}, ` : ''}${w ? 'I’m going to' : 'I’m going to'} ${d.en[1]}.` : `${d.en[i]}${w ? ` ${low(w.en)}` : ''}.`;
  if (o.ko) { const s = `${w ? `${w.ko} ` : ''}${d.ko[i]}.`; return { text: o.casual ? plainKo(s) : s, en }; }
  const body = t === 'next' ? `Je vais ${d.fr[0]}` : e(d.fr[i]); return { text: `${w ? `${w.fr}, ${/^J’|^Je/.test(body) ? low(body) : body}` : body}.`, en };
}
/** "Reading": what somebody likes to do, as a noun would be said. */
const FOND: Record<string, [ko: string, fr: string, en: string]> = { 'act.hike': ['등산하는 거', 'marcher en montagne', 'hiking'], 'act.fish': ['낚시하는 거', 'la pêche', 'fishing'], 'act.sing': ['노래하는 거', 'chanter', 'singing'], 'act.read': ['책 읽는 거', 'lire', 'reading'], 'act.cook': ['요리하는 거', 'cuisiner', 'cooking'], 'act.swim': ['수영하는 거', 'nager', 'swimming'], 'act.garden': ['텃밭 가꾸는 거', 'jardiner', 'gardening'], 'act.draw': ['그림 그리는 거', 'dessiner', 'drawing'], 'act.cycle': ['자전거 타는 거', 'faire du vélo', 'cycling'] };
export const fond = (c: string, ko: boolean, casual: boolean): LocalText | null => { const f = FOND[c]; return f ? { text: ko ? `${f[0]} 좋아해${casual ? '' : '요'}.` : /^(la|le|les) /.test(f[1]) ? `J’aime ${f[1]}.` : `J’aime ${f[1]}.`, en: `I like ${f[2]}.` } : null; };
export { josa };
