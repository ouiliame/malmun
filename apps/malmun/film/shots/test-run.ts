import { curve, lerp, max, shot, smooth } from '../rig';
/** A five-year-old and a dog run down a shopping street in the last sun; every sign they pass lets down its meaning. */
export default shot({ id: 'test-run', idea: 'a whole street, and it can be read', seconds: 6, setting: { month: 5, weekday: 2, hour: 17.9, sky: 'clear', before: 1.5, settle: 20 }, play(s) {
  const { me } = s, way: [number, number][] = [[122.7, 62], [123.0, 76], [123.6, 100], [124.7, 125], [126.4, 160]], v = 4.3, from = 13, m = (t: number) => from + v * t;
  me.walk(way, m, true).wears({ pieces: ['tee', 'shorts', 'sneakers', 'backpack'], top: 0xe7b53c, bottom: 0x3f5f7c, shoes: 0xd8483a, accent: 0xcf4a22 }).feel({ smile: 1, joy: 0.55, open: 0.25 });
  s.dog.run([[123.8, 62], [124.0, 76], [124.5, 100], [125.4, 125]], t => m(t) + 1.0 + 0.35 * Math.sin(t * 1.7));
  // Signs of this side of the street, each at the moment the child draws level.
  const near = s.signs.all().filter(g => g.at.x > 122 && g.at.x < 131 && g.at.z > 70 && g.at.z < 112 && /^(fascia|blade)$/.test(g.art.kind) && !(g.art.kind === 'blade' && /-1$/.test(g.id))); const zOf = (t: number) => me.along(t)[2];
  for (const g of near) { let t = -1; while (t < 7 && zOf(t) < g.at.z - 1.9) t += 1 / 60; if (t < 6.4) s.signs.read(g, max(-1, t + (g.at.y > 9 ? 0.18 : 0))); }
  const side = curve([[0, -3.0], [2.5, -4.6], [6, -5.4]]), ahead = curve([[0, -1.2], [2.2, 1.2], [6, 2.6]]), up = curve([[0, 0.5], [3, 0.62], [6, 1.0]]);
  s.camera(t => { const p = me.along(t - 0.05), a = ahead(t); return { eye: [p[0] + side(t), p[1] + up(t), p[2] + a], aim: [p[0] + lerp(1.2, 2.4, smooth(0, 3, t)), p[1] + lerp(1.15, 2.0, smooth(0, 3, t)), p[2] + a * 0.4 + 0.9], mm: lerp(26, 21, smooth(0, 4, t)), f: 1.6, focus: me.eyes, hand: 0.7, roll: 0.015 }; });
} });
