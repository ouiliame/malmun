import type { LocalText } from '../../core';
import { josa } from '../../lang/ko/hangul';
import type { Dream, DreamPart } from './contract';

/** What was left of a day: words the child said or heard, who was about, and one line that stayed. */
export interface Day { words: { thing: string; word: LocalText; mine: number; heard: number }[]; who: { name: string; en: string; pet: boolean; n: number }[]; lines: { name: string; en: string; text: string; textEn: string }[] }
const strip = (en: string) => en.replace(/^(the|a|an) /, ''), plural = (en: string) => { const w = strip(en); return /(food|bread|milk|juice|rice|soup|water|kimchi|gimbap|chocolate|clothes|shoes|socks|sweets|strawberries|cream)$/.test(w) ? w : w === 'snack' ? 'snacks' : w === 'rice cake' ? 'rice cakes' : `${w}s`; }, cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const the = (en: string) => (/^(the|a|an) /.test(en) ? `the ${strip(en)}` : en);
/** Three short pictures, told the way a five-year-old tells them. Every word in it was in the air that day. */
export function dreamOf(day: number, d: Day, pick: (n: number) => number): Dream {
  const things = d.words.filter(w => /^(food|drink|item)\./.test(w.thing)).sort((a, b) => b.mine * 3 + b.heard - a.mine * 3 - a.heard).slice(0, 4), who = [...d.who].sort((a, b) => +b.pet * 2 + b.n - +a.pet * 2 - a.n), parts: DreamPart[] = [];
  const moon = { thing: 'sky.moon', word: { text: '달', en: 'the moon' } }, a = things[0] ?? moon, b = things[1], c = things[2], hero = who[0] ?? { name: '콩이', en: 'Kong', pet: true }, other = who.find(w => w !== hero) ?? hero;
  const sea = pick(2) ? { text: '바다', en: 'the sea' } : { text: '하늘', en: 'the sky' };
  parts.push({ how: 'ride', who: hero.name, whoEn: hero.en, pet: hero.pet, thing: a.word.text, thingEn: a.word.en, is: a.thing, line: { text: `${josa(hero.name, '이')} 커다란 ${josa(a.word.text, '을')} 타고 ${sea.text}에 갔어.`, en: `${cap(hero.en)} went to ${sea.en} on ${a.thing.startsWith('sky') ? '' : a.word.en.startsWith('the') || a.word.en.startsWith('a') ? 'an enormous ' : 'enormous '}${a.thing.startsWith('sky') ? 'the enormous moon' : strip(a.word.en)}.` } });
  if (b) parts.push({ how: 'rain', pet: false, thing: b.word.text, thingEn: b.word.en, is: b.thing, line: { text: `하늘에서 ${josa(b.word.text, '이')} 비처럼 내렸어.`, en: `${cap(plural(b.word.en))} came down like rain.` } });
  const l = d.lines[pick(Math.max(1, d.lines.length))]; if (l) parts.push({ how: 'said', who: l.name, whoEn: l.en, pet: false, line: { text: `${josa(l.name, '이')} “${l.text}” 하고 웃었어.`, en: `${cap(l.en)} said “${l.textEn}” and laughed.` } });
  if (parts.length < 3) { const g = c ?? a; parts.push({ how: 'giant', who: other.name, whoEn: other.en, pet: other.pet, thing: g.word.text, thingEn: g.word.en, is: g.thing, line: { text: `${josa(other.name, '은')} ${g.word.text}보다 작아졌어.`, en: `${cap(other.en)} got smaller than ${the(g.word.en)}.` } }); }
  return { day, parts };
}
/** The dream told in one breath in the morning, as a child would. */
export function retell(p: DreamPart): LocalText {
  const it = p.thingEn; if (!it || (p.how !== 'ride' && p.how !== 'rain')) return p.how === 'ride' ? { text: `${josa(p.who!, '이')} ${josa(p.thing!, '을')} 탔어!`, en: `${cap(p.whoEn!)} went for a ride on it!` } : p.line;
  return p.how === 'ride' ? { text: `${josa(p.who!, '이')} ${josa(p.thing!, '을')} 탔어!`, en: `${cap(p.whoEn!)} rode on ${p.is?.startsWith('sky') ? 'the moon' : /^(the|a|an) /.test(it) ? the(it) : `some ${it}`}!` } : { text: `하늘에서 ${josa(p.thing!, '이')} 내렸어!`, en: `It rained ${plural(it)} from the sky!` };
}
