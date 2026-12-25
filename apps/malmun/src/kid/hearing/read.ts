import type { LocalText, Meaning } from '../../core';
import { ID, type Ear, type Gist, type Role } from '../contract';
import { KINDS, NEEDS, THINGS } from './words';

const CALLED: [RegExp, Role][] = [[/엄마/, 'mother'], [/아빠/, 'father'], [/할머니/, 'grandmother'], [/할아버지/, 'neighbour'], [/가온/, 'sibling'], [/선생님|쌤/, 'teacher'], [/아줌마|아주머니|이모/, 'shopkeeper'], [/지호/, 'jiho'], [/서아/, 'seoa'], [/유나/, 'yuna'], [/도윤/, 'doyun']];
/** English for a child who has no Korean yet: the sentence is understood just as well. */
const ENGLISH: [RegExp, string][] = [[/bread|toast/i, '빵'], [/milk/i, '우유'], [/water/i, '물'], [/rice|food|breakfast/i, '밥'], [/juice/i, '주스'], [/hungry/i, '배고파'], [/thirsty/i, '목말라'], [/toilet|pee|bathroom/i, '쉬 마려워'], [/tired|sleepy/i, '졸려'], [/cold/i, '추워'], [/hurts?|sick/i, '아파'], [/play/i, '놀자'], [/hello|\bhi\b|morning/i, '안녕'], [/bye/i, '갈게'], [/thank/i, '고마워'], [/sorry/i, '미안해'], [/love/i, '사랑해'], [/\bwhy\b/i, '왜'], [/\bwhat\b/i, '뭐야'], [/\bwhere\b/i, '어디'], [/don.t want|hate/i, '싫어'], [/\bwant\b|please|give/i, '줘'], [/mum|mom|mummy/i, '엄마'], [/dad|daddy/i, '아빠'], [/\byes\b/i, '응'], [/\bno\b/i, '아니']];

/** What a child meant. Never fails: at worst it is a sound somebody made. */
export function read(raw: string, meaning: Meaning, dog: { id: Ear; name: string } | null): { gist: Gist; right?: LocalText } {
  const foreign = !/[가-힣]/.test(raw), text = foreign ? ENGLISH.filter(e => e[0].test(raw)).map(e => e[1]).join(' ') || raw : raw;
  const t = THINGS.find(x => x[0].test(text)), need = NEEDS.find(x => x[0].test(text)), called = CALLED.find(c => c[0].test(text)), who: Ear | undefined = dog && text.includes(dog.name) ? dog.id : called && ID[called[1]]; let kind = KINDS.find(k => k[0].test(text))?.[1];
  const g: Gist = { kind: kind ?? 'unclear', sure: 0.9 }; if (who) g.who = who; if (t) { g.thing = t[1]; g.word = { text: t[2], en: t[3] }; }
  if (need && !(t && /^(food|drink)/.test(t[1]) && kind === 'want') && !['ask_why', 'ask_what', 'ask_where', 'refuse', 'tattle', 'permission'].includes(kind ?? '')) { kind = g.kind = 'need'; g.thing = `feeling.${need[1]}`; }
  if (!kind) {
    // One word on its own is a wish when it can be eaten, a call when it is a name.
    if (t && /^(food|drink|item)/.test(t[1])) { g.kind = 'want'; g.sure = 0.7; } else if (t) { g.kind = 'go'; g.sure = 0.6; } else if (who && text.replace(/[\s!~?.,]/g, '').length <= 5) g.kind = 'call';
    else { const a = meaning.acts[0]?.act; g.kind = a === 'ask' ? 'ask' : a === 'tell' ? 'tell' : a === 'greet' ? 'greet' : /\?$/.test(text) ? 'ask' : 'unclear'; g.sure = g.kind === 'unclear' ? 0.1 : 0.5; }
  }
  // Odd: a foreign sentence, a bare noun, or 주다 and 먹다 without a wish in them.
  const fine = /(주세요|줘요?|고\s?싶어요?|을래요?|ㄹ래|할래)[!.~?\s]*$/.test(text), eat = t && (t[1].startsWith('drink') ? '마시고' : '먹고');
  const right = g.kind === 'want' && t && (foreign || !fine) ? { text: /^(food|drink)/.test(t[1]) ? `${t[2]} ${eat} 싶어` : `${t[2]} 갖고 싶어`, en: `I want ${t[3]}` } : undefined;
  return right ? { gist: g, right } : { gist: g };
}
