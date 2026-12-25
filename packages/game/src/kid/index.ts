import { PLAYER, type PersonId } from '../core';
import { ID, kidModule, type HouseService, type Role } from './contract';
import { CAST, makeCast } from './cast';
import { findHouse } from './home';

/** The first minute of a childhood: a house, a family, a small body, asleep in its own room at twenty past seven. */
export default kidModule({ id: 'kid', setup(reg) {
  const { sim } = reg; let house!: HouseService; sim.build = { walk: 1.85, run: 3.8, radius: 0.19, tall: 1.05, eye: 1.02, far: 3.1, near: 2.05 };
  reg.service('house', { get home() { return house.home; }, get kindergarten() { return house.kindergarten; }, get playground() { return house.playground; }, get shop() { return house.shop; }, get next() { return house.next; }, room: id => house.room(id), spot: (u, r) => house.spot(u, r), roomAt: p => house.roomAt(p) });
  reg.system({ id: 'kid', order: 5, init() {
    house = findHouse(sim); makeCast(sim, house.home); const n = sim.place(house.kindergarten); n.name = { text: '도토리유치원', en: 'Acorn Kindergarten' };
    const bed = house.spot('sleep', 'mine') ?? house.spot('sleep')!, me = sim.player; Object.assign(me.pose, bed.pose); me.place = house.home; me.floor = 0; me.doing = { act: 'sleep', since: sim.now, furniture: bed.furniture.id };
    for (const d of sim.place(house.home).doors) sim.doors.set(d, { open: false, locked: false }); void CAST;
  } });
  // Nobody opens a grown-up's conversation with a child; everything said goes through the air.
  reg.on('talk.opened', d => { if (d.people.includes(PLAYER)) sim.service('talk').close(d.talk); });
  // Shoes come off at the door of a home and of the kindergarten, and are on again in the street.
  const soft = (p: string) => p === house.home || p === house.kindergarten; reg.on('place.entered', e => { if (e.who === PLAYER && soft(e.place)) sim.service('wardrobe').put(PLAYER, 'shoes', null); }); reg.on('place.left', e => { if (e.who === PLAYER && soft(e.place)) sim.service('wardrobe').put(PLAYER, 'shoes', 'sneakers', 0xd8483a); });
  reg.on('kid.birthday', () => { /* src/kid/days owns what a birthday changes; bodies grow by themselves from the date of birth. */ });
  void ID as unknown as Record<Role, PersonId>;
} });
