import { lerp, shot, smooth } from '../rig';
/** The other town, after dark: the same rig in the grown-up game. */
export default shot({ id: 'test-town', idea: 'it exists in French too', seconds: 3, setting: { life: 'grown', town: 'clervanne', month: 10, weekday: 4, hour: 19.4, sky: 'after', age: 29, sex: 'f', before: 1, settle: 30 }, play(s) {
  const { me } = s, cafe = s.place('cafe'), d = s.door(cafe), a = d.out(2.2, -1.3), b = d.out(2.3, -2.3), friend = s.extra(4107, 'm', 34, 'friend'); me.put({ x: a.x, z: a.z, yaw: a.yaw - 1.2 }).look(friend); friend.put({ x: b.x, z: b.z, yaw: b.yaw + 1.2 }).look(me); friend.feel({ smile: 0.8, joy: 0.4 }); me.feel({ smile: 0.7 });
  me.wears({ pieces: ['shirt', 'coat', 'jeans', 'boots', 'scarf'], top: 0xf4efe2, top2: 0xb78d5c, bottom: 0x2a3648, shoes: 0x5a4030, accent: 0xb8402f }); me.say('On se tutoie ?', 'Shall we say tu?', 0.3, { to: friend }); friend.say('Avec plaisir.', 'With pleasure.', 1.7, { to: me });
  const e = d.out(5.9, -1.1), y = d.at.y; s.tow(e, 9); s.camera(t => ({ eye: [e.x, y + 1.45, e.z], aim: [lerp(a.x, b.x, 0.5), y + 1.5, lerp(a.z, b.z, 0.5)], mm: lerp(40, 44, smooth(0, 3, t)), f: 1.2, hand: 0.3 }));
} });
