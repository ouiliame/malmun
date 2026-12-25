import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { PLAYER, type PersonId } from '../../src/core';
import type { Ask, Reply } from '../../src/brain/contract';
import { ID } from '../../src/kid/contract';
import { Life } from '../kid/life';

/** With a server running: BRAIN_URL=http://127.0.0.1:4340/brain/ npx vitest run tests/kid-brain/live. Real people in the real town, a real model; read what they say. */
const at = process.env.BRAIN_URL;
it.skipIf(!at)('talks with the teacher, a friend, the boy with the car, the grandfather and somebody in the street', async () => {
  const l = new Life(), { sim } = l, brain = sim.service('brain'); l.live(4); brain.thinker = { name: 'live', ready: () => true, think: (a: Ask) => fetch(`${at}think`, { method: 'POST', body: JSON.stringify(a) }).then(r => r.json() as Promise<Reply | null>) };
  const out: string[] = [], say = async (text: string) => { const n = l.said.length, asked = brain.trace().length; sim.service('hearing').say(PLAYER, { text, en: '' }); sim.step(); for (let i = 0; i < 60 && brain.trace().length === asked; i++) await new Promise(r => setTimeout(r, 100)); l.live(9); const t = brain.trace().at(-1); out.push(`> ${text}   (${brain.trace().length > asked ? `${t!.how} ${t!.why ?? ''} → ${t!.reply?.right ?? ''} | ${t!.reply?.say.map(s => s.do).join() ?? ''}` : 'rules'})`, ...l.said.slice(n + 1).map(s => `    ${s.by}${s.to && s.to !== PLAYER ? ` to ${s.to}` : ''}: ${s.text}  /  ${s.en}`)); };
  const by = (id: PersonId) => { const p = sim.person(id), me = sim.player; l.up(); Object.assign(me.pose, { ...p.pose, x: p.pose.x + Math.sin(p.pose.yaw) * 1.1, z: p.pose.z + Math.cos(p.pose.yaw) * 1.1, yaw: p.pose.yaw + Math.PI }); me.place = p.place; out.push(`== ${id} ${p.doing.act} ${p.place}`); };
  sim.now += 1.4 * 3600; l.live(20); by(ID.neighbour); await say('할아버지 나 유치원 가다 무섭다'); await say('도윤 나 자꾸 밀어'); await say('할아버지 어렸을 때 유치원 있었어?');
  const other = [...sim.people.values()].find(p => p.id !== PLAYER && !p.id.startsWith('p:kid') && !p.place && p.died === undefined && p.doing.act !== 'gone' && (sim.now - p.born) / (84 * 86400) > 20); if (other) { by(other.id); await say('저기 나 엄마 못 찾다'); await say('아저씨 아줌마 뭐 해 일 가?'); }
  sim.now += 1.8 * 3600; l.live(40); by(ID.teacher); await say('선생님 할아버지 말했다 옛날 유치원 없어'); await say('나 오늘 그림 바다 그리다 싶다'); by(ID.doyun); await say('너 왜 맨날 나 싫어해'); await say('자동차 한 번 너 한 번 나 어때'); by(ID.jiho); await say('도윤이 말고 나랑 공룡 놀다 응?'); await say('너 꿈 뭐야 커서');
  writeFileSync(process.env.BRAIN_OUT ?? 'live.log', out.join('\n')); expect(brain.trace().some(t => t.how === 'model')).toBe(true);
}, 400000);
