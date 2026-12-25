import { PLAYER, type Sim } from '../../core';
import { call } from '../../kid/cast';
import { near as gap, REACH, roleOf, type Ear, type Idea, type Loud, type Said } from '../../kid/contract';
import { josa } from '../../lang/ko/hangul';
import { wordOf, within, type Word } from './words';

/** Who would hear it if the child spoke this loudly now, nearest first. The same reckoning as src/kid/hearing. */
export function hearers(sim: Sim, loud: Loud): Ear[] {
  const me = sim.player, r = REACH[loud].clear, all = [...[...sim.people.values()].filter(p => p.id !== PLAYER && p.died === undefined && p.doing.act !== 'gone' && !(p.doing.act === 'sleep' && loud === 'whisper')).map(p => ({ id: p.id as Ear, at: p.pose, place: p.place })), ...sim.service('pets').all().map(p => ({ id: p.id as Ear, at: p.pose, place: p.place }))];
  return all.map(x => ({ id: x.id, d: gap(x.at, me.pose), wall: x.place === me.place ? 1 : 0.5 })).filter(x => x.d <= r * x.wall).sort((a, b) => a.d - b.d).map(x => x.id);
}
/** The one the child is turned to, or else the nearest within three metres. */
export function facing(sim: Sim): Ear | null {
  const me = sim.player.pose, l = hearers(sim, 'talk').filter(e => e.startsWith('p:')).map(e => sim.person(e as `p:${string}`)), front = l.find(p => gap(p.pose, me) < 5 && Math.abs(Math.atan2(Math.sin(Math.atan2(p.pose.x - me.x, p.pose.z - me.z) - me.yaw), Math.cos(Math.atan2(p.pose.x - me.x, p.pose.z - me.z) - me.yaw))) < 0.8); return front?.id ?? l.find(p => gap(p.pose, me) < 3)?.id ?? null;
}
const years = (sim: Sim, id: Ear) => (sim.now - sim.person(id as `p:${string}`).born) / (84 * 86400);
/** Grown-ups outside the family are spoken to with 요. */
export const formal = (sim: Sim, id: Ear | null): boolean => !!id?.startsWith('p:') && sim.person(id as `p:${string}`).household !== sim.player.household && years(sim, id) > 13;

/** Said by name to the family, to a friend or the dog; said by name to the teacher or somebody else's grandfather. */
const OURS = /^(엄마|아빠|할머니|콩이|[가-힣]+[아야][,!]\s)/, THEIRS = /^(선생님|옆집|할아버지|아저씨|아줌마|아주머니|이모)/;
/** The voice for one sentence: that of whoever it is said to. Who is standing in front of the child decides only when nobody has just asked and nobody is named. */
export const formalFor = (sim: Sim, i: Pick<Idea, 'text' | 'to'> & { kind?: Idea['kind'] }, asker: Ear | null): boolean => (i.to ? formal(sim, i.to) : i.kind === 'love' && hearers(sim, 'talk').some(e => e.startsWith('p:') && sim.person(e as `p:${string}`).household === sim.player.household) ? false : THEIRS.test(i.text) ? true : OURS.test(i.text) && !/^(아니야|좋아|괜찮아|있잖아|맞아|싫어)/.test(i.text) ? false : formal(sim, asker ?? facing(sim)));

/** The last thing said to the child, and what it asks for. */
export interface Last { said: Said; ago: number }
/** Whose question is still open: a question outlives the remarks that follow it. */
export function askerOf(sim: Sim, asked: Last | null, last: Last | null): Ear | null { const near = hearers(sim, 'talk'); for (const l of [asked, last]) if (l && l.ago < (l === asked ? 20 : 12) && l.said.to === PLAYER && near.includes(l.said.by)) return l.said.by; return null; }
/** "밥 먹을래, 빵 먹을래?" offers two answers; so does anything ending in 뭐 먹을래. */
export function choices(q: string): [string, string][] {
  const m = /([가-힣]+) ([가-힣]*[가-힣](?:래|까))요?,\s*([가-힣]+) \2요?\?/.exec(q); if (m) { const v = m[2].replace(/까$/, '래'); return [m[1], m[3]].map(n => { const w = wordOf(n); return [`${n} ${v}`, w ? cap(w.en) : 'That one']; }); }
  const what = /뭐\s?(?:좀\s?)?(먹|마시|드)/.exec(q); return what ? ['빵', '밥', '우유'].map(n => wordOf(n)!).map(w => [`${w.text} ${w.kind === 'drink' ? '마실래' : '먹을래'}`, `I’ll have ${w.en}`]) : [];
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** What has already been told to the one who is listening is old news, and what is said to the dog waits while somebody has asked something. */
export function settle(list: Idea[], open: boolean, old: (i: Idea) => boolean): Idea[] { return list.map(i => (i.to?.startsWith('pet:') && open ? { ...i, weight: Math.min(i.weight, 0.45) } : ['tell', 'show', 'tattle', 'feel'].includes(i.kind) && old(i) ? { ...i, weight: i.weight * 0.3 } : i)); }

/** What this very moment puts in a child's mouth: an answer to what was just asked, the thing in front of one's nose, somebody to play with. */
export function moment(sim: Sim, last: Last | null, isNew: (w: Word) => boolean): Idea[] {
  const out: Idea[] = [], add = (text: string, en: string, kind: Idea['kind'], weight: number, x: Partial<Idea> = {}) => out.push({ text, en, kind, weight, ...x }), who = facing(sim), near = hearers(sim, 'talk'), kin = near.find(e => e.startsWith('p:') && sim.person(e as `p:${string}`).household === sim.player.household && years(sim, e) > 13);
  if (last && last.ago < 20 && hearers(sim, last.said.loud).includes(last.said.by)) { // Somebody who has walked off is not waiting for an answer.
    const { said } = last, me = !said.to || said.to === PLAYER, ask = me && /\?/.test(said.text), open = /뭐|뭘|무슨|어디|누구|누가|누굴|왜|언제|몇|어떤|어느|어떻게|어땠|얼마/.test((said.text.match(/[^.!?~]*\?/g) ?? [said.text]).at(-1)!), to = said.by.startsWith('p:') ? { to: said.by } : {}, two = ask ? choices(said.text) : [];
    // Answers go to whoever asked, in the voice one uses with them, whoever else is standing there.
    two.forEach(([t, en], i) => add(`${t}.`, `${en}.`, 'want', 0.945 - i * 0.003, to)); if (ask && !open && !two.length) { add('응!', 'Yes!', 'yes', 0.94, to); add('아니.', 'No.', 'no', 0.92, to); } else if (ask && !two.length) add('몰라.', 'I don’t know.', 'tell', 0.62, to); else if (!ask && /자\.?$|야지|해|와/.test(said.text) && said.to === PLAYER) { add('응, 알았어.', 'OK.', 'yes', 0.6, to); add('조금만 이따가.', 'In a minute.', 'refuse', 0.52, to); }
    const w = within(said.text).find(isNew); if (w) add(`${josa(w.text, '이')} 뭐야?`, `What does “${w.text}” mean?`, 'ask_what', 0.66);
  }
  if (who) { const role = roleOf(who), p = sim.person(who as `p:${string}`), age = years(sim, who); if (age > 3.5 && age < 13) { add('같이 놀자!', 'Let’s play together!', 'play', 0.5, { to: who }); add('뭐 해?', 'What are you doing?', 'ask_what', 0.42, { to: who }); add(`${call(p.name.given)}!`, `${p.name.latin.split(' ').at(-1)}!`, 'call', role ? 0.3 : 0); } else if (p.household !== sim.player.household) { add('안녕!', 'Hello!', 'greet', 0.5, { to: who }); add('뭐 해?', 'What are you doing?', 'ask_what', 0.4, { to: who }); } }
  const things = sim.service('hands').near().filter(t => !t.id.startsWith('p:') && !t.id.startsWith('pet:')).map(t => wordOf(t.name.text)).filter((w): w is Word => !!w && (w.kind === 'food' || w.kind === 'drink' || !!w.toy)); if (kin && things[0]) add(`${things[0].text} 줘.`, `Can I have the ${things[0].en}?`, 'want', 0.46);
  add('이거 뭐야?', 'What’s this?', 'ask_what', 0.34); if (kin) { add('엄마, 안아 줘.'.replace('엄마', { mother: '엄마', father: '아빠', grandmother: '할머니' }[roleOf(kin) as string] ?? '엄마'), 'Cuddle me.', 'love', 0.33); add('놀아 줘.', 'Play with me.', 'play', 0.32); add('이거 봐 봐!', 'Look at this!', 'show', 0.28); add('밖에 나가자.', 'Let’s go outside.', 'go', 0.26); } if (!near.some(e => e.startsWith('p:'))) { add('엄마, 어디 있어?', 'Mum, where are you?', 'ask_where', 0.55, { loud: 'shout' }); add('나 여기 있어!', 'I’m here!', 'tell', 0.3, { loud: 'shout' }); }
  add('도와줘!', 'Help me!', 'help', 0.24); add('싫어.', 'I don’t want to.', 'refuse', 0.22); return out.filter(i => i.weight > 0);
}
/** Keeps what is already on the wheel where it is, so a sentence never moves away from under a thumb. */
export function arrange(old: (Idea | null)[], now: Idea[], keep: number | null): (Idea | null)[] {
  const best: Idea[] = [], kinds = new Map<string, number>(); for (const i of [...now].sort((a, b) => b.weight - a.weight)) { const n = kinds.get(i.kind) ?? 0; if (n >= 3 || best.some(b => b.text.replace(/[.!?~]/g, '') === i.text.replace(/[.!?~]/g, ''))) continue; kinds.set(i.kind, n + 1); best.push(i); if (best.length === 16) break; }
  const top = best.slice(0, 8), out: (Idea | null)[] = Array.from({ length: 8 }, (_, i) => (old[i] && (i === keep || top.some(t => t.text === old[i]!.text)) ? old[i] : null)); const rest = top.filter(t => !out.some(o => o?.text === t.text)); for (const i of [0, 2, 6, 1, 7, 3, 5, 4]) if (!out[i]) out[i] = rest.shift() ?? null; return out;
}
/** The very first wheel, at the first breakfast: a child who has not asked for anything yet has words and no sentences. Every one of them is said at once, and every one of them gets something, the right thing or another. */
const FIRST: ([string, string, Idea['kind']] | null)[] = [['엄마', 'Mum', 'call'], ['응', 'Yes', 'yes'], ['우유', 'milk', 'want'], ['이거', 'this', 'want'], null, ['국', 'soup', 'want'], ['빵', 'bread', 'want'], ['밥', 'rice', 'want']];
export const firstWords = (): (Idea | null)[] => FIRST.map(w => w && { text: w[0], en: w[1], kind: w[2], weight: 1 });
/** Until she has said two of them, or the meal is over. After that her mother has given her a sentence for it, and the wheel has sentences. */
export const wordless = (sim: Sim): boolean => { const d = sim.service('days'); return d.day() === 1 && ['wake', 'breakfast'].includes(d.scene().id) && (d.known('said.word')?.times ?? 0) < 2 && !d.known('said.sentence'); };
