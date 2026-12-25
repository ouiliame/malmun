import { shot } from '../rig';
export default shot({ id: 'test-street', idea: 'nothing yet: is there a picture', seconds: 1, setting: { month: 3, weekday: 1, hour: 10.2, sky: 'clear' }, play(s) {
  const h = s.sim.service('house'), d = s.door(h.home), o = d.out(3), c = d.out(6.2, 0.4); s.me.put({ x: o.x, z: o.z, yaw: o.yaw }).wears({ pieces: ['hoodie', 'jeans', 'sneakers'], top: 0xe7b53c, bottom: 0x4a6584, shoes: 0xd8483a });
  const m = s.who('jiho'), p = d.out(3, 0.8); m.put({ x: p.x, z: p.z, yaw: p.yaw }); const t = s.who('mother'), q = d.out(2.6, -0.9); t.put({ x: q.x, z: q.z, yaw: q.yaw }); s.gain = () => 0.8;
  s.camera(() => ({ eye: [c.x, s.me.feet[1] + 1.0, c.z], aim: [o.x, s.me.feet[1] + 0.75, o.z], mm: 50, f: 0 }));
} });
