import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/core';
import { ID } from '../../src/kid/contract';
import { strokes } from '../../src/kid/days/hand';
import { draw } from '../../src/kid/days/crayon';
import { SCENES } from '../../src/kid/days';
import { Life } from '../kid/life';

describe('the picture diary', () => {
  it('can write every sentence it is given, stroke by stroke', () => { for (const c of '가나다라마바사아자차카타파하꿰뷁닭읽없앉괜찮쏙왜웬귀의혜얘.!?,…0123456789') expect(strokes(c).length, c).toBeGreaterThan(0); expect(strokes('가')).toHaveLength(3); expect(strokes('물')).toHaveLength(3 + 2 + 3); });
  it('draws the same day the same way, and a gap once the tooth is out', () => { const p = { sky: 'sun' as const, who: ['me' as const, 'kong' as const], what: ['house' as const], mood: 'glad' as const }, h = { gap: false, age: 5, girl: false, seed: 'a' }; expect(draw(p, h)).toEqual(draw(p, h)); expect(draw(p, { ...h, gap: true }).length).toBeGreaterThan(draw(p, h).length); });
  it('keeps what happened, and the child’s own choice comes first', () => {
    const l = new Life(), d = l.sim.service('diary'); l.live(2); l.up(); l.sim.service('needs'); l.sim.bus.emit('kid.did', { verb: 'pet', thing: 'pet:kong' }); l.sim.bus.emit('kid.did', { verb: 'hug', thing: ID.mother }); l.live(1);
    expect(d.pages().at(-1)!.lines.map(x => x.text).join(' ')).toContain('엄마를 꼭 안았다'); d.choose('pet'); expect(d.pages().at(-1)!.lines[0].text).toContain('콩이'); expect(d.pages().at(-1)!.open).toBe(true);
    l.sim.now = Math.floor(l.sim.now / 86400) * 86400 + 20.2 * 3600; l.live(1); l.sim.player.doing = { act: 'sleep', since: l.sim.now }; for (let i = 0; i < 6000 && l.sim.service('days').day() < 2; i++) l.sim.step(); for (let i = 0; i < 6000 && l.sim.skipping; i++) l.sim.step(); l.live(1);
    expect(l.sim.service('days').day()).toBe(2); expect(d.pages()).toHaveLength(2); expect(d.pages()[0].open).toBe(false); expect(d.pages()[0].lines[0].text).toContain('콩이'); expect(l.sim.service('days').scene().id).toBe('wake');
  });
  void PLAYER; void SCENES;
});
