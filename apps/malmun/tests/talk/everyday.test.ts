import { expect, it } from 'vitest';
import { PLAYER, Sim, type CityId } from '../../src/core';
import { modules } from '../../src/modules';

/** Everyday sentences said to a passer-by, or at the police desk, in the whole town. What matters is the reply and the English under one's own line. */
const ASKS: [CityId, 'street' | 'police', string, english: string, reply: RegExp][] = [
  ['yunpo', 'street', '피곤해 보여요', 'You look tired.', /괜찮아요|못 잤어요/], ['yunpo', 'street', '화장실이 어디예요?', 'Where is the toilet?', /역에 있어요/], ['yunpo', 'street', '노래 잘하세요?', 'Do you sing well?', /노래방/], ['yunpo', 'street', '병원에 가야 돼요', 'I have to go to the hospital.', /아프세요/], ['yunpo', 'street', '어머니가 돌아가셨어요', 'My mother died.', /힘드시겠어요|마음/],
  ['yunpo', 'street', '바다가 어디예요?', 'Where is the sea?', /방파제/], ['yunpo', 'street', '등대가 어디예요?', 'Where is the lighthouse?', /끝섬등대/], ['yunpo', 'street', '절이 어디예요?', 'Where is the temple?', /솔마루절/], ['yunpo', 'street', '버스 정류장이 어디예요?', 'Where is the bus stop?', /앞이에요/],
  ['clervanne', 'street', 'Où est la mer ?', 'Where is the sea?', /rivière/], ['clervanne', 'street', 'Où est le château ?', 'Where is the castle?', /rue du Château/], ['clervanne', 'street', 'Où est la poste ?', 'Where is the post office?', /Bureau de poste/],
  ['yunpo', 'police', '길을 잃었어요', 'I’m lost.', /어디로 가시는데요/], ['yunpo', 'police', '지갑을 잃어버렸어요', 'I lost my wallet.', /신고 접수/],
  ['clervanne', 'street', 'Vous avez l’air fatigué', 'You look tired.', /ça va|mal dormi/], ['clervanne', 'street', 'Je peux prendre une photo ?', 'May I take a picture?', /allez-y/], ['clervanne', 'street', 'Je suis américain', 'I am American.', /de loin/], ['clervanne', 'street', 'Où sont les toilettes ?', 'Where are the toilets?', /à la gare/], ['clervanne', 'street', 'Ma mère est morte', 'My mother died.', /désolé|condoléances/],
  ['clervanne', 'police', 'Je suis perdu', 'I am lost.', /allez où/], ['clervanne', 'police', 'On m’a volé mon portefeuille', 'Someone stole my wallet from me.', /déclaration/],
];
it.each(['yunpo', 'clervanne'] as CityId[])('people in %s answer what was said', city => {
  const s = new Sim(city, 'one', modules), age = (b: number) => (s.now - b) / (84 * 86400); s.now += 2.5 * 3600; for (let i = 0; i < 60; i++) s.step();
  for (const where of ['street', 'police'] as const) {
    const who = where === 'street' ? [...s.people.values()].find(p => p.id !== PLAYER && !p.place && age(p.born) > 30 && p.doing.act === 'walk') ?? [...s.people.values()].find(p => p.id !== PLAYER && age(p.born) > 30)! : [...s.plan.places.values()].filter(p => p.kind === 'police').flatMap(p => s.service('work').onDuty(p.id).filter(x => s.person(x).place === p.id)).map(x => s.person(x))[0];
    if (s.service('talk').current(PLAYER)) s.service('talk').close(s.service('talk').current(PLAYER)!.id); s.player.place = who.place; Object.assign(s.player.pose, { x: who.pose.x + Math.sin(who.pose.yaw) * 1.2, y: who.pose.y, z: who.pose.z + Math.cos(who.pose.yaw) * 1.2 }); s.act(PLAYER, { do: 'say', text: '', to: [who.id] });
    for (const [, , text, en, reply] of ASKS.filter(a => a[0] === city && a[1] === where)) { const n = s.service('talk').current(PLAYER)?.lines.length ?? 0; s.act(PLAYER, { do: 'say', text, to: [who.id] }); for (let i = 0; i < 160; i++) s.step(); const l = s.service('talk').current(PLAYER)!.lines.slice(n); expect(l.find(x => x.by === PLAYER)!.en, text).toBe(en); expect(l.filter(x => x.by !== PLAYER).map(x => x.text).join(' '), text).toMatch(reply); }
  }
}, 120000);
