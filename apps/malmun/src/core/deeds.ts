import type { Module, Registry } from './contracts/module';
import { dist } from './geo';
import { lockedNote } from './open';
import { isOpen } from './time';

/** What anyone can do with their hands and feet, before a module adds to it. Later handlers reach these through next(). */
export const deeds: Module = { id: 'deeds', setup(reg) { actions(reg); } };

function actions(reg: Registry): void {
  const { sim } = reg, ok = { ok: true } as const, no = (why: string) => ({ ok: false as const, why });
  reg.items([{ id: 'suitcase', concept: 'item.suitcase', name: { text: sim.city === 'yunpo' ? '여행 가방' : 'valise', en: 'suitcase' }, price: 0, unit: 'piece', size: [0.45, 0.65, 0.25], tags: ['luggage'] }]);
  reg.action('go', (p, a) => (sim.service('move').go(p.id, a.to, { run: a.run }) ? ok : no('no_way'))); reg.action('stop', p => (sim.service('move').stop(p.id), ok));
  reg.action('door', (p, a) => { const d = sim.plan.doors.get(a.door), s = sim.doors.get(a.door); if (!d || !s) return no('no_door'); if (dist(p.pose, d.at) > 3.5) return no('too_far'); if (a.set === 'lock' || a.set === 'unlock') { s.locked = a.set === 'lock'; return ok; } if (a.set === 'open' && s.locked) return { ok: false as const, why: 'locked', note: lockedNote(sim, d.b) }; s.open = a.set === 'open'; sim.bus.emit('door.moved', { door: d.id, open: s.open, by: p.id }); return ok; });
  reg.action('say', (p, a) => (sim.service('talk').say(p.id, a.text, { to: a.to, meaning: a.meaning }), ok));
  reg.action('take', (p, a) => { const i = sim.items.get(a.item); if (!i) return no('no_item'); if (i.owner && i.owner !== p.id) return no('not_yours'); sim.shift(i.id, { in: 'person', id: p.id }, p.id, a.qty, p.id); return ok; });
  reg.action('drop', (p, a) => (sim.items.has(a.item) ? (sim.shift(a.item, { in: 'world', pose: { ...p.pose } }, p.id, a.qty), ok) : no('no_item')));
  reg.action('put', (p, a) => (sim.items.has(a.item) ? (sim.shift(a.item, { in: 'place', id: a.place, furniture: a.furniture }, p.id), ok) : no('no_item')));
  reg.action('give', (p, a) => { const i = sim.items.get(a.item); if (!i || i.at.in !== 'person' || i.at.id !== p.id) return no('no_item'); if (dist(p.pose, sim.person(a.to).pose) > 4) return no('too_far'); sim.shift(i.id, { in: 'person', id: a.to }, p.id, a.qty, a.to); return ok; });
  reg.action('buy', (p, a) => { if (!sim.place(a.from).sells.includes(a.type)) return no('not_sold'); if (!isOpen(sim.place(a.from).hours, sim.now)) return no('closed'); if (!sim.pay(p.id, a.from, a.price, 'act.buy')) return no('no_money'); sim.make(a.type, a.qty, p.id, { in: 'person', id: p.id }); return ok; });
  reg.action('pay', (p, a) => (sim.pay(p.id, a.to, a.money, a.why) ? ok : no('no_money')));
  reg.action('consume', (p, a) => { const i = sim.items.get(a.item), g = i && sim.itemTypes.get(i.type)?.gives; if (!i || !g) return no('not_food'); sim.service('body').change(p.id, g, 'act.eat'); sim.use(i.id, p.id, a.qty); return ok; });
  reg.action('use', (p, a) => { p.doing = { act: a.use, since: sim.now, until: a.until, furniture: a.furniture }; if (p.id === 'p:player' && a.until) sim.skipTo(a.until); return ok; });
  reg.action('wait', (p, a) => { if (p.id === 'p:player') sim.skipTo(a.until); return ok; });
  reg.action('gesture', (p, a) => { p.doing = { act: a.what, since: sim.now, with: a.to ? [a.to] : undefined }; return ok; });
  reg.offers(p => {
    const near = [...sim.plan.doors.values()].filter(d => dist(p.pose, d.at) < 2.2 && Math.abs(p.pose.y - d.at.y) < 1.5).map(d => { const open = sim.doors.get(d.id)!.open; return { id: d.id, label: { text: sim.plan.lang === 'ko' ? (open ? '문 닫기' : '문 열기') : open ? 'Fermer la porte' : 'Ouvrir la porte', en: open ? 'Close the door' : 'Open the door' }, action: { do: 'door' as const, door: d.id, set: open ? 'close' as const : 'open' as const }, at: d.at, rank: open ? 1 : 5 }; });
    return near;
  });
}
