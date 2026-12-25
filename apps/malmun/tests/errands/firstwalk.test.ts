import { describe, expect, it } from 'vitest';
import { dist, isOpen, PLAYER, Sim, type CityId } from '../../src/core';
import { modules } from '../../src/modules';

const SAY = { yunpo: ['배고파요. 식당이 어디예요?', '네, 좋아요. 감사합니다.'], clervanne: ['Bonjour ! J’ai faim. Où est-ce que je peux manger ?', 'Oui, merci beaucoup.'] };
/** The passer-by who offers the way: one sentence gets one answer, they really walk there, and it is open. */
describe.each(['yunpo', 'clervanne'] as CityId[])('the first stranger in %s', city => {
  it('takes a hungry newcomer to somewhere open', () => {
    const s = new Sim(city, 'one', modules), talk = s.service('talk'), live = (n: number) => { for (let i = 0; i < n * 20; i++) s.step(); }, now = () => talk.current(PLAYER);
    for (let i = 0; i < 200 && !now(); i++) live(1); const who = now()!.people.find(p => p !== PLAYER)!; live(3);
    const answers = (text: string) => { const n = now()!.lines.length; s.act(PLAYER, { do: 'say', text, to: [who] }); live(5); const l = s.service('talk').current(PLAYER)?.lines.slice(n + 1) ?? []; return l.filter(x => x.by === who).map(x => x.text); };
    const first = answers(SAY[city][0]); expect(first.filter(t => !/^(안녕|Bonjour)/.test(t)), first.join(' | ')).toHaveLength(1); if (now()) { const second = answers(SAY[city][1]); expect(second.length, second.join(' | ')).toBeLessThanOrEqual(1); expect(second.join()).not.toMatch(/가세요|Bonne journée/); }
    if (now()) talk.close(now()!.id); const x = s.service('errands').all!().find(e => e.kind === 'guide')!; expect(x.stage).toBe('lead'); const to = x.p.to; expect(isOpen(s.place(to).hours, s.now), to).toBe(true);
    for (let i = 0; i < 900 && x.stage === 'lead'; i++) { const g = s.person(who).pose; if (dist(g, s.player.pose) > 4 && !s.service('move').isMoving(PLAYER)) s.act(PLAYER, { do: 'go', to: { x: g.x, y: g.y, z: g.z } }); live(1); }
    expect(x.stage).toBe('there');
  }, 240000);
  it('says why a door does not open', () => {
    const s = new Sim(city, 'one', modules); for (let i = 0; i < 40; i++) s.step(); const shut = [...s.plan.places.values()].filter(p => p.hours && p.building && p.doors.some(d => s.doors.get(d)!.locked)); expect(shut.length).toBeGreaterThan(3);
    for (const p of shut) { const d = s.plan.doors.get(p.doors.find(d => s.doors.get(d)!.locked)!)!; Object.assign(s.player.pose, d.at); const r = s.act(PLAYER, { do: 'door', door: d.id, set: 'open' }); expect(r.ok).toBe(false); if (!r.ok) { expect(r.note?.text, p.id).toBeTruthy(); expect(r.note!.en).toMatch(/opens|Back in a moment|closed down|nobody there|locked/); } }
  });
});
