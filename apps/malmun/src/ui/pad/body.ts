import { dist, PLAYER, YEAR, type Person, type Sim } from '../../core';
import type { Loud } from '../../kid/contract';
import type { Slice } from './wheel';

/** Who the child is facing, within a few steps. */
export function faced(sim: Sim, reach = 7): Person | null { const me = sim.player, s = (p: Person) => { const dx = p.pose.x - me.pose.x, dz = p.pose.z - me.pose.z, l = Math.max(0.01, Math.hypot(dx, dz)); return l - 3 * ((dx * Math.sin(me.pose.yaw) + dz * Math.cos(me.pose.yaw)) / l); }; return [...sim.people.values()].filter(p => p.id !== PLAYER && p.place === me.place && p.doing.act !== 'gone' && dist(p.pose, me.pose) < reach).sort((a, b) => s(a) - s(b))[0] ?? null; }
type Say = [text: string, en: string, gesture: string, loud?: Loud];
/** What a child says with the whole body, and the words that go with it. To grown-ups outside the family the body bows and the words grow polite. */
export function bodyTalk(sim: Sim): Slice[] {
  const who = faced(sim), years = who ? (sim.now - who.born) / YEAR : 0, formal = !!who && years > 15 && who.household !== sim.player.household, home = !!who && who.household === sim.player.household && years > 15;
  const list: Say[] = [formal ? ['안녕하세요!', 'Hello! (to a grown-up)', 'bow'] : ['안녕!', 'Hi!', 'wave'], ['저거!', 'That one!', 'point'], formal ? ['고맙습니다.', 'Thank you. (to a grown-up)', 'bow'] : ['고마워!', 'Thanks!', 'nod'], home ? ['안아 줘!', 'Pick me up!', 'hug'] : formal ? ['저요, 저요!', 'Me, me!', 'cheer'] : ['같이 놀자!', 'Let’s play!', 'cheer'], formal ? ['안녕히 계세요!', 'Goodbye! (you are the one leaving)', 'bow'] : ['빠이빠이!', 'Bye-bye!', 'wave'], formal ? ['죄송해요.', 'I’m sorry. (to a grown-up)', 'bow'] : ['미안해.', 'Sorry.', 'nod'], ['몰라.', 'I don’t know.', 'shrug'], ['쉿!', 'Shh!', 'headshake', 'whisper']];
  if (formal) list[6] = ['몰라요.', 'I don’t know.', 'shrug'];
  return list.map(([text, en, gesture, loud]) => ({ text, en, run() { sim.service('hearing').say(PLAYER, { text, en, gesture, ...(loud ? { loud } : {}), ...(who ? { to: who.id } : {}) }); sim.act(PLAYER, { do: 'gesture', what: gesture, ...(who ? { to: who.id } : {}) }); } }));
}
