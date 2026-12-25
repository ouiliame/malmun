import type { Concept, ConceptId } from '../../core';

/** What people make of a deed done to somebody: -1 vile .. 1 noble, and how much it is worth talking about, 0..1. */
export const DEED: Record<string, [value: number, news: number, en: string]> = {
  'act.help': [0.6, 0.45, 'help'], 'act.save': [1, 0.95, 'save, rescue'], 'act.give': [0.5, 0.35, 'give'], 'act.lend': [0.5, 0.4, 'lend'], 'act.repay': [0.4, 0.3, 'pay back'],
  'act.keep_promise': [0.35, 0.2, 'keep a promise'], 'act.break_promise': [-0.6, 0.55, 'break a promise'], 'act.not_repay': [-0.7, 0.65, 'fail to pay back'],
  'act.comfort': [0.5, 0.3, 'comfort'], 'act.apologize': [0.35, 0.3, 'apologize'], 'act.compliment': [0.3, 0.1, 'compliment'], 'act.thank': [0.2, 0.05, 'thank'], 'act.visit': [0.2, 0.2, 'visit'],
  'act.insult': [-0.65, 0.6, 'insult'], 'act.quarrel': [-0.35, 0.6, 'quarrel'], 'act.shout': [-0.35, 0.4, 'shout'], 'act.fight': [-0.8, 0.9, 'fight'], 'act.push': [-0.6, 0.6, 'push'],
  'act.lie': [-0.6, 0.6, 'lie'], 'act.steal': [-0.85, 0.95, 'steal'], 'act.trespass': [-0.6, 0.7, 'walk into someone’s home'], 'act.vandalize': [-0.6, 0.7, 'damage'], 'act.litter': [-0.2, 0.2, 'litter'],
  'act.make_noise': [-0.4, 0.4, 'make noise'], 'act.mischief': [-0.3, 0.55, 'play a trick'], 'act.ignore': [-0.25, 0.15, 'ignore'], 'act.be_rude': [-0.35, 0.35, 'be rude'], 'act.be_kind': [0.35, 0.25, 'be kind'],
  'act.be_fined': [-0.2, 0.6, 'be fined'], 'act.get_drunk': [-0.25, 0.6, 'get drunk'], 'act.faint': [0, 0.8, 'faint'], 'act.break_up': [-0.5, 0.85, 'break up'],
  'act.get_married': [0.4, 0.95, 'get married'], 'act.start_dating': [0.2, 0.85, 'start going out together'], 'act.have_baby': [0.5, 0.95, 'have a baby'], 'act.die': [0, 1, 'die'],
  'act.start_job': [0.2, 0.5, 'start a job'], 'act.lose_job': [0, 0.6, 'lose a job'], 'act.move_in': [0.1, 0.6, 'move in'], 'act.meet': [0.1, 0.15, 'meet'], 'act.arrive': [0, 0.3, 'arrive'], 'act.show_way': [0.4, 0.2, 'show the way'],
};
/** What a story turns into when it is told for effect. */
export const WORSE: Record<string, ConceptId> = {
  'act.quarrel': 'act.fight', 'act.shout': 'act.insult', 'act.insult': 'act.fight', 'act.not_repay': 'act.steal', 'act.make_noise': 'act.quarrel', 'act.help': 'act.save', 'act.visit': 'act.start_dating', 'act.meet': 'act.start_dating',
  'act.trespass': 'act.steal', 'act.mischief': 'act.vandalize', 'act.litter': 'act.vandalize', 'act.be_rude': 'act.insult', 'act.ignore': 'act.be_rude', 'act.break_promise': 'act.lie', 'act.lend': 'act.give', 'act.start_dating': 'act.get_married', 'act.faint': 'act.get_drunk', 'act.be_fined': 'act.steal',
};
const more: [string, string][] = [
  ['feeling.happy', 'happy'], ['feeling.sad', 'sad'], ['feeling.angry', 'angry'], ['feeling.afraid', 'afraid'], ['feeling.ashamed', 'ashamed'], ['feeling.lonely', 'lonely'], ['feeling.fine', 'fine, well'], ['feeling.tired', 'tired'], ['feeling.hungry', 'hungry'], ['feeling.cold', 'cold'], ['feeling.sick', 'ill'], ['feeling.busy', 'busy'],
  ['act.eat', 'eat'], ['act.drink', 'drink'], ['act.walk', 'take a walk'], ['act.sleep', 'sleep'], ['act.work', 'work'], ['act.go', 'go'], ['act.come', 'come'], ['act.wait', 'wait'], ['act.live', 'live'], ['act.like', 'like'], ['act.know', 'know'], ['act.happen', 'happen'], ['act.speak_casually', 'speak casually, say tu'], ['act.exist', 'be somewhere'], ['act.study', 'study'], ['act.shop', 'shop'], ['act.rest', 'rest'], ['act.talk', 'talk'], ['act.court', 'court'], ['act.sell', 'sell'], ['act.pay', 'pay'],
  ['quality.kind', 'kind'], ['quality.rude', 'rude'], ['quality.honest', 'honest'], ['quality.dishonest', 'dishonest'], ['quality.strange', 'strange'], ['quality.good', 'good'], ['quality.bad', 'bad'],
  ['person.name', 'name'], ['person.age', 'age'], ['person.newcomer', 'newcomer'], ['number.year', 'year of age'], ['event.news', 'news'], ['time.now', 'now'], ['time.tonight', 'tonight'], ['time.tomorrow', 'tomorrow'], ['time.weekend', 'the weekend'], ['time.later', 'later'],
];
export const CONCEPTS: Concept[] = [...Object.entries(DEED).map(([id, d]) => ({ id: id as ConceptId, en: d[2] })), ...more.map(([id, en]) => ({ id: id as ConceptId, en }))];

/** A stable number 0..1 from names: a person's habits, which never need saving. */
export function hash(...parts: (string | number)[]): number {
  let h = 2166136261; for (const p of parts) { const s = String(p); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ 31, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
