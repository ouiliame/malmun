import { describe, expect, it } from 'vitest';
import { dist, PLAYER, Sim } from '../../src/core';
import { DOG } from '../../src/kid/animals';
import { SOCK } from '../../src/kid/animals/types';
import { told } from '../../src/kid/animals/words';
import { ID } from '../../src/kid/contract';
import { modules } from '../../src/modules';
import { Life } from '../kid/life';

const setup = () => { const l = new Life({ name: '지훈' }), s = l.sim, a = s.service('animals'), k = () => a.get(DOG)!; const beside = () => { const p = k().pose, me = s.player; l.up(); Object.assign(me.pose, { ...s.service('ground').walk(p, 0.7, 0, 0.19, 1), yaw: 0 }); me.pose.yaw = Math.atan2(p.x - me.pose.x, p.z - me.pose.z); me.place = k().place; }; return { l, s, a, k, beside, house: s.service('house') }; };
/** Out of bed, everybody down on the floor. */
const awake = () => { const x = setup(); x.l.up(); x.l.live(4); x.s.service('days').hold('mother', 'test', { place: x.house.home, room: 'bathroom', act: 'stand' }, 99); x.l.live(8); return x; };

describe('how he takes a sentence', () => {
  const o = (t: string) => told(t, 'talk', '콩이').order;
  it('knows the words people say to dogs', () => {
    expect(['콩이야, 앉아!', '기다려', '손!', '콩이야 손 줘', '이리 와', '일루 와!', '안 돼!', '산책 갈까?', '엎드려', '빵야!', '물어 와!', '놔!', '먹어!', '옳지', '잘했어', '집에 가', '쉿!', '배 보여 줘', '코!', '누가 그랬어?'].map(o)).toEqual(['sit', 'wait', 'paw', 'paw', 'come', 'come', 'no', 'walk', 'down', 'dead', 'fetch', 'drop', 'eat', 'good', 'good', 'home', 'quiet', 'belly', 'nose', 'who']);
    expect(['sit!', 'Kong, come here', 'good boy', 'stay', 'wanna go for a walk?'].map(o)).toEqual(['sit', 'come', 'good', 'wait', 'walk']);
  });
  it('hears 존댓말, and does not take bread for a bang or a nap for a nose', () => { expect(told('콩이야, 앉으세요', 'talk', '콩이').tone.polite).toBe(true); expect(o('빵 먹고 싶어')).not.toBe('dead'); expect(o('코 자자')).toBe('sleep'); expect(told('콩이야 김치!', 'talk', '콩이').strange).toEqual(['김치']); });
  it('knows when he is only being talked about', () => { expect(['콩이가 아파요', '콩이는 어디 있어?', '콩이한테 밥 줄래'].map(t => told(t, 'talk', '콩이').about)).toEqual([true, true, true]); expect(['콩이야, 앉아', '콩이 이리 와', '콩이!'].map(t => told(t, 'talk', '콩이').named)).toEqual([true, true, true]); });
});

describe('Kong', () => {
  it('sleeps on your feet, and is the first thing you see', () => { const { s, k, l } = setup(); expect(k().up).toBe(true); expect(dist(k().pose, s.player.pose)).toBeLessThan(1.6); expect(k().pose.y).toBeGreaterThan(s.player.pose.y + 0.2); l.live(3.5); expect(['listen', 'wag']).toContain(k().act); l.up(); l.live(6); expect(k().up).toBe(false); });
  it('sits when told, does not when the word is new, and learns the new word from praise', () => {
    const { l, s, a, k, beside } = awake(); beside(); l.live(1); l.say('콩이야, 앉아!', 'talk', 1.5); expect(k().act).toBe('sit');
    let n = 0; for (let i = 0; i < 12 && !(a.learnt().words.find(w => w.word === '김치' && w.trick === 'sit')?.sure! > 0.6); i++) { beside(); l.say('콩이야, 김치 앉아!', 'talk', 1.2); l.say('옳지, 잘했어!', 'talk', 2); n++; } expect(n).toBeLessThan(12); let sat = 0; s.bus.on('kid.trick', e => { if (e.trick === 'sit' && e.done) sat++; }); for (let i = 0; i < 4; i++) { beside(); l.say('콩이야, 김치!', 'talk', 3); } expect(sat).toBeGreaterThan(0);
  });
  it('sits before his bowl: 기다려, then 먹어', () => {
    const { l, s, a, k } = awake(), b = a.props().find(p => p.kind === 'bowl')!; const front = { x: b.at.x + Math.sin(b.at.yaw) * 0.95, y: b.at.y, z: b.at.z + Math.cos(b.at.yaw) * 0.95 }; Object.assign(s.player.pose, front, { yaw: b.at.yaw + Math.PI }); s.player.place = s.service('house').home; l.live(1);
    expect(s.service('hands').near().some(t => t.id === 'kong:bowl' && t.verbs.includes('pour'))).toBe(true); expect(s.service('hands').do('pour', 'kong:bowl')).toBe(true); for (let i = 0; i < 160 && k().goal.k !== 'drool'; i++) s.step(); expect(k().goal.k).toBe('drool');
    let waited = false; for (let i = 0; i < 5 && !waited; i++) { l.say('기다려!', 'talk', 0.4); waited = k().goal.k === 'wait'; } expect(waited).toBe(true); expect(a.bowl()).toBe(1); const before = a.learnt().tricks.wait; l.say('먹어!', 'talk', 9); expect(a.bowl()).toBe(0); expect(a.learnt().tricks.wait).toBeGreaterThan(before); expect(s.service('days').known('kong.fed')).not.toBeNull();
  });
  it('steals a sock when you are dressing, and gives it back for the right word', () => {
    const { l, s, k, beside } = awake(); s.service('days').pass(8.12); l.live(6); beside(); s.bus.emit('kid.scene', { scene: 'dress', was: null }); l.live(8); expect(k().mouth).toBe(SOCK); for (let i = 0; i < 14 && k().mouth; i++) { beside(); l.say(i % 2 ? '안 돼, 콩이야!' : '놔!', 'talk', 1.5); } expect(k().mouth).toBeNull(); expect([...s.items.values()].find(i => i.type === SOCK)!.at.in).toBe('world');
  });
  it('is asked for a walk and goes mad with joy; without leave he waits behind the door; home again he greets you', () => {
    const { l, s, k, house, beside } = awake(), door = s.plan.doors.get(s.place(house.home).doors[0])!; const out = { x: door.at.x + Math.sin(door.at.yaw) * 4, y: door.at.y, z: door.at.z + Math.cos(door.at.yaw) * 4 };
    s.act(PLAYER, { do: 'door', door: door.id, set: 'open' }); l.walk(out, 40); l.live(12); expect(k().place).toBe(house.home);
    l.walk({ x: door.at.x - Math.sin(door.at.yaw), y: door.at.y, z: door.at.z - Math.cos(door.at.yaw) }, 30); beside(); l.say('콩이야, 산책 갈까?', 'talk', 1); expect(k().goal.k).toBe('door'); expect(k().joy).toBeGreaterThan(0.9); l.walk(out, 40); for (let i = 0; i < 400 && k().place !== null; i++) s.step(); k().goal = { k: 'follow', until: 1e9 }; l.live(14); expect(k().place).toBeNull(); expect(dist(k().pose, s.player.pose)).toBeLessThan(k().goal.k === 'chase' || k().goal.k === 'pose' ? 18 : 4);
  });
  it('falls ill of chocolate, is told about, stroked, and mends; he never dies of it', () => { const { l, s, a, k } = awake(); a.sicken(0.7, 'food'); l.live(10); expect(k().goal.k).toBe('sick'); s.service('days').hold('mother', 'test', null); const m = s.person(ID.mother); Object.assign(s.player.pose, m.pose); s.player.place = m.place; l.live(1); const back = l.say('엄마, 콩이가 아파', 'talk', 8); expect(back.join(' ')).toMatch(/콩이가 아파\?/); const b4 = k().ill; Object.assign(s.player.pose, k().pose, { x: k().pose.x + 0.6 }); s.player.place = k().place; for (let i = 0; i < 12; i++) { s.service('hands').do('pet', DOG); l.live(0.3); } expect(k().ill).toBeLessThan(b4); });
  it('knows whom you mean and takes you there', () => { const { l, s, k, beside } = awake(), g = s.person(ID.grandmother); beside(); l.say('콩이야, 할머니 어디 있어?', 'talk', 0.5); expect(k().goal.k).toBe('lead'); for (let i = 0; i < 14 && dist(k().pose, g.pose) > 1.4; i++) { l.walk(k().pose, 3); l.live(1); } expect(dist(k().pose, g.pose)).toBeLessThan(1.5); });
  it('smiles at 존댓말: somebody of the house shows how one talks to a dog', () => { const { l, s, beside, k } = awake(); s.service('days').hold('mother', 'test', null); const g = s.person(ID.mother); beside(); Object.assign(g.pose, { ...s.player.pose, x: s.player.pose.x + 1.2 }); g.place = k().place; g.doing = { act: 'stand', since: s.now }; l.live(0.2); s.service('hearing').hush(ID.mother); const back = l.say('콩이야, 앉으세요', 'talk', 9); expect(back.join(' ')).toMatch(/앉아/); expect(back.join(' ')).not.toMatch(/틀렸/); });
  it('is saved with everything he has learnt', () => { const { l, s, a, beside } = awake(); beside(); l.say('콩이야, 김치 앉아!', 'talk', 1); l.say('잘했어', 'talk', 2); const b = Sim.load(s.save(), modules); expect(b.service('animals').learnt()).toEqual(a.learnt()); expect(b.service('animals').get(DOG)!.pose).toEqual(a.get(DOG)!.pose); for (let i = 0; i < 100; i++) { b.step(); s.step(); } expect(b.service('animals').get(DOG)!.act).toBe(a.get(DOG)!.act); });
});
