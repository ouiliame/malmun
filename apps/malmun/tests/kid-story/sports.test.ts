import { describe, expect, it } from 'vitest';
import { Sim } from '../../src/core';
import { ID, type Role } from '../../src/kid/contract';
import { field } from '../../src/kid/days/outing';
import { modules } from '../../src/modules';
import { Days } from './days';

describe('sports day', () => {
  it('has a father in it if he was asked, and two who come in last together', () => {
    const l = new Days(); l.at(9, 18.6); l.by('father'); l.live(10); l.by('father'); l.say('아빠, 꼭 와!', 'talk', 8); expect(l.known('father.promised_sports')).not.toBeNull(); l.at(10, 10); const s = { sim: l.sim, house: l.sim.service('house') } as never, P = (x: number, z: number) => l.put(field(s, x, z), null); for (const r of ['teacher', 'jiho', 'yuna', 'seoa', 'doyun'] as Role[]) Object.assign(l.sim.person(ID[r]), { place: null, pose: field(s, 0, -6) });
    P(2, -6); l.live(12); P(5, -8.5); l.live(10); expect(l.run('sports')!.beat).toBe('race'); l.live(4); l.bring('yuna'); l.say('괜찮아? 같이 뛰자', 'talk', 7); expect(l.run('sports')!.data.helped).toBe(1); P(5, 8.4); l.live(3); expect(l.run('sports')!.data.how).toBe('together'); l.live(90); expect(l.run('sports')!.beat).toBe('rope'); P(0, 2); for (let i = 0; i < 5; i++) l.say('영차!', 'shout', 2); l.live(66); expect(l.run('sports')!.over).toBe(10); expect(l.sim.service('diary').today().map(m => m.text).join()).toMatch(/손잡고 같이 뛰었다.*이겼다|이겼다.*손잡고/);
  });
});
it('a life in the middle of a drama is saved and goes on', () => { const l = new Days(); l.at(2, 9.5, 3); l.at(2, 10.4); const b = Sim.load(l.sim.save(), modules); for (let i = 0; i < 200; i++) { b.step(); l.sim.step(); } expect(JSON.stringify(b.save().systems['kid.story'])).toBe(JSON.stringify(l.sim.save().systems['kid.story'])); expect(b.service('diary').pages().length).toBe(l.sim.service('diary').pages().length); });
